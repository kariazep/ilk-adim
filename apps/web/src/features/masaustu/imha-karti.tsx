import { useId, useState, type ReactElement } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router';
import type { ImhaDurumu, ImhaOnaySonucu, ImhaSayilari } from '@shared/masaustu-kopru';
import { Button } from '../../components/ui/button';
import {
  Dialog,
  DialogBody,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../../components/ui/dialog';
import { Skeleton } from '../../components/ui/skeleton';
import { toast } from '../../components/ui/toast';
import { UyariKutusu } from '../../components/ui/uyari-kutusu';
import { masaustuKoprusu } from '../../lib/masaustu';
import { privacyKeys, processPurgeQueue } from '../privacy/api';
import { IMHA_DURUMU_ANAHTARI, imhaToplami, islemKaydiListesiOneki, useImhaDurumu } from './imha-durumu';
import { MASAUSTU_METIN } from './messages';
import { YEDEKLEME_ADRESI } from './yedek-bildirimi';

// features/masaustu/imha-karti.tsx — Y7-3 kartı K-Y7-18 (a), G9, G12, G13: KVKK ayarlarındaki "Saklama ve İmha"
// bölümünün bekleyen imha kartı. Süresi dolan kayıtlar kendiliğinden silinmez; silme yalnız penceredeki "Onayla ve
// sil" ile istenir.
// · Onay, pencerede GÖRÜLEN üç sayıya verilir: pencere açılınca sayılar sabitlenir, arka planda durum yeniden okunsa
//   da değişmez. Sayılar o sırada değiştiyse ana süreç hiçbir şey silmez (`degisti`); pencere yeni sayıları çizer ve
//   yeniden onay ister.
// · Kayıtlar silinince kuyruktaki dosyalar aynı onayın parçası olarak silinir (`processPurgeQueue`). Bu adım düşerse
//   kayıtlar silinmiş kalır; bölümdeki "Bekleyen dosyaları sil" düğmesi işi tamamlar.
// · Onay sürerken pencere kapatılamaz.
// · Y8-3 kartı P3-5 (G10): ana süreç silmeden önce yedek alır; alınamazsa hiçbir şey silinmez (`yedek-alinamadi`).
//   Pencere bunu ayrı metinle söyler ve Yedekleme sayfasına bağlantı verir (bağlantı yalnız o durumda çizilir).

const D = MASAUSTU_METIN.imha;
const EN_COK_DOSYA_TURU = 50;

// Onay isteğinin pencereye dönüşü: pencere kapanır · hata yazar · yeni sayılarla yeniden sorar.
type OnayYaniti = 'kapat' | 'hata' | 'yedek-alinamadi' | { degisti: ImhaSayilari };

export function ImhaKarti({ orgId }: { orgId: string }): ReactElement | null {
  const kopru = masaustuKoprusu();
  const queryClient = useQueryClient();
  const { durum, yenile } = useImhaDurumu();
  if (kopru === null) return null;

  const onayla = async (beklenen: ImhaSayilari): Promise<OnayYaniti> => {
    const sonuc = await kopru
      .imhaOnayla(beklenen)
      .catch((): ImhaOnaySonucu => ({ tamam: false, hata: 'bilinmeyen' }));
    if (!sonuc.tamam) {
      if (sonuc.hata === 'yedek-alinamadi') return 'yedek-alinamadi';
      if (sonuc.hata !== 'degisti') return 'hata';
      await yenile();
      const yeni = queryClient.getQueryData<ImhaDurumu>(IMHA_DURUMU_ANAHTARI);
      if (yeni?.tamam) return { degisti: yeni.sayilar };
      // Yeni sayılar okunamadı: eski sayı yeniden onaylatılmaz, kart "okunamadı" durumunu gösterir.
      toast.error(D.hata);
      return 'kapat';
    }
    const dosyalarBitti = await dosyalariSil(orgId);
    void queryClient.invalidateQueries({ queryKey: privacyKeys.retentionSummary(orgId) });
    void queryClient.invalidateQueries({ queryKey: islemKaydiListesiOneki(orgId) });
    await yenile();
    toast.success(D.basari(imhaToplami(sonuc.silinen)));
    if (!dosyalarBitti) toast.error(D.dosyaKaldi);
    return 'kapat';
  };

  return <ImhaKartiGorunumu durum={durum} onTekrarDene={yenile} onOnayla={onayla} />;
}

// Kuyruk bitene dek tur tur siler; dosya kaldıysa (hata ya da tur sınırı) `false`.
async function dosyalariSil(orgId: string): Promise<boolean> {
  try {
    for (let tur = 0; tur < EN_COK_DOSYA_TURU; tur += 1) {
      const { secilen, kalan } = await processPurgeQueue(orgId);
      if (kalan === 0 || secilen === 0) return kalan === 0;
    }
  } catch {
    // Kayıtlar silindi; dosyalar kuyrukta bekliyor.
  }
  return false;
}

// Kartın görünüşü: kancadan ve köprüden bağımsız, verilen durumu çizer (`/dev/showcase` dört durumu bununla
// gösterir). `durum` null iken yükleniyordur.
export function ImhaKartiGorunumu({
  durum,
  onTekrarDene,
  onOnayla,
}: {
  durum: ImhaDurumu | null;
  onTekrarDene: () => Promise<void>;
  onOnayla: (beklenen: ImhaSayilari) => Promise<OnayYaniti>;
}): ReactElement {
  const baslikId = useId();
  return (
    <section
      aria-labelledby={baslikId}
      className="flex flex-col gap-4 rounded-xl border border-natural-border-subtle bg-natural-surface p-4"
    >
      <div className="flex flex-col gap-1">
        <h3 id={baslikId} className="text-body font-semibold text-natural-text">
          {D.kartBaslik}
        </h3>
        <p className="text-caption text-natural-text-secondary">{D.kartAciklama}</p>
      </div>
      {durum === null ? (
        <div className="flex flex-col gap-2">
          <Skeleton className="h-6 w-full" />
          <Skeleton className="h-6 w-full" />
          <Skeleton className="h-6 w-full" />
        </div>
      ) : !durum.tamam ? (
        <Okunamadi onTekrarDene={onTekrarDene} />
      ) : imhaToplami(durum.sayilar) === 0 ? (
        <p className="text-body text-natural-text">{D.bos}</p>
      ) : (
        <SayiListesi sayilar={durum.sayilar} />
      )}
      <ImhaOnayi sayilar={durum?.tamam ? durum.sayilar : null} onOnayla={onOnayla} />
    </section>
  );
}

function Okunamadi({ onTekrarDene }: { onTekrarDene: () => Promise<void> }): ReactElement {
  const [deneniyor, setDeneniyor] = useState(false);
  const dene = async () => {
    setDeneniyor(true);
    await onTekrarDene();
    setDeneniyor(false);
  };
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <p className="text-body text-natural-text">{D.okunamadi}</p>
      <Button size="sm" variant="secondary" loading={deneniyor} onClick={() => void dene()}>
        {D.tekrarDene}
      </Button>
    </div>
  );
}

function SayiListesi({ sayilar }: { sayilar: ImhaSayilari }): ReactElement {
  const satirlar = [
    [D.ayrilanCocuk, sayilar.ayrilanCocuk],
    [D.islemKaydi, sayilar.islemKaydi],
    [D.kuraBasvurusu, sayilar.kuraBasvurusu],
  ] as const;
  return (
    <dl className="divide-y divide-natural-border-subtle">
      {satirlar.map(([etiket, sayi]) => (
        <div key={etiket} className="flex items-baseline justify-between gap-4 py-2">
          <dt className="text-body text-natural-text-secondary">{etiket}</dt>
          <dd className="text-body font-semibold tabular-nums text-natural-text">{sayi}</dd>
        </div>
      ))}
    </dl>
  );
}

// "Gözden geçir ve onayla" düğmesi ve penceresi. Pencere kartın durumundan ayrı yaşar: onaydan sonra kart boş duruma
// geçse de pencere kendi kapanışını tamamlar.
function ImhaOnayi({
  sayilar,
  onOnayla,
}: {
  sayilar: ImhaSayilari | null;
  onOnayla: (beklenen: ImhaSayilari) => Promise<OnayYaniti>;
}): ReactElement {
  // Pencerede görülen ve onaylanan sayılar; null iken pencere kapalıdır.
  const [gorulen, setGorulen] = useState<ImhaSayilari | null>(null);
  const [uyari, setUyari] = useState<'degisti' | 'hata' | 'yedek-alinamadi' | null>(null);
  const [suruyor, setSuruyor] = useState(false);

  const onayla = async (beklenen: ImhaSayilari) => {
    setSuruyor(true);
    setUyari(null);
    const yanit = await onOnayla(beklenen);
    setSuruyor(false);
    if (yanit === 'kapat') {
      setGorulen(null);
    } else if (yanit === 'hata' || yanit === 'yedek-alinamadi') {
      setUyari(yanit);
    } else {
      setGorulen(yanit.degisti);
      setUyari('degisti');
    }
  };

  return (
    <>
      {sayilar !== null && imhaToplami(sayilar) > 0 ? (
        <div>
          <Button
            onClick={() => {
              setUyari(null);
              setGorulen(sayilar);
            }}
          >
            {D.onayaGec}
          </Button>
        </div>
      ) : null}
      <Dialog
        open={gorulen !== null}
        onOpenChange={(acik) => {
          if (!acik && !suruyor) setGorulen(null);
        }}
      >
        {gorulen !== null ? (
          <DialogContent kapatDugmesi={!suruyor}>
            <DialogHeader>
              <DialogTitle>{D.pencereBaslik}</DialogTitle>
              <DialogDescription>{D.pencereAciklama}</DialogDescription>
            </DialogHeader>
            <DialogBody className="flex flex-col gap-4">
              <SayiListesi sayilar={gorulen} />
              <div role="status">
                {uyari === 'degisti' ? <UyariKutusu tone="warning">{D.degisti}</UyariKutusu> : null}
              </div>
              {uyari === 'hata' ? <UyariKutusu tone="danger">{D.hata}</UyariKutusu> : null}
              {uyari === 'yedek-alinamadi' ? (
                <UyariKutusu tone="danger">
                  <span className="flex flex-col items-start gap-2">
                    <span>{D.yedekAlinamadi}</span>
                    <Link to={YEDEKLEME_ADRESI} className="font-semibold underline underline-offset-2">
                      {D.yedeklemeyeGit}
                    </Link>
                  </span>
                </UyariKutusu>
              ) : null}
            </DialogBody>
            <DialogFooter>
              <DialogClose asChild>
                <Button variant="secondary" disabled={suruyor}>
                  {D.vazgec}
                </Button>
              </DialogClose>
              <Button
                variant="danger"
                loading={suruyor}
                disabled={imhaToplami(gorulen) === 0}
                onClick={() => void onayla(gorulen)}
              >
                {D.onayla}
              </Button>
            </DialogFooter>
          </DialogContent>
        ) : null}
      </Dialog>
    </>
  );
}
