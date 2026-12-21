import { useRef, useState, type ReactElement } from 'react';
import { CircleAlert, FolderCheck } from 'lucide-react';
import type { IlkadimKoprusu } from '@shared/masaustu-kopru';
import { Button } from '../../components/ui/button';
import { UyariKutusu } from '../../components/ui/uyari-kutusu';
import { KapiKarti } from './kurtarma-formu';
import { MASAUSTU_METIN } from './messages';

// features/masaustu/yedek-klasoru-adimi.tsx — Y8-3 kartı P3-1, G11, G12, G15: kapı sayfasının `yedek-klasoru` aşaması,
// ilk kurulumun son adımı (sihirbaz → parola → kurtarma anahtarı → yedek klasörü → "Okulunuz hazır.").
// · "Klasör seç" → `yedekKlasoruSec()`: Windows'un klasör penceresini ANA SÜREÇ açar; yol arayüzden gitmez. Seçilince
//   klasörün YALNIZ adı gösterilir (yol yalnız Yedekleme sayfasında görünür; ad `yedekDurumu().hedef`in son parçası,
//   okunamazsa "seçildi" metni) ve "Devam" gelir. Vazgeçilirse hiçbir şey değişmez; ret nedeni kartta yazılır.
// · "Şimdilik geç" → `yedekKlasorunuErtele()`; olmazsa hata kartta yazılır, adım geçilmez.
// · "Devam" ve başarılı "Şimdilik geç" `onBitti` çağırır: kapı durumu bir kez yeniden okur (aşamayı ana süreç verir).
// Kapı sayfasında bildirim alanı yoktur; sonuçlar kartın içinde yazılır. Bu modül sorgu önbelleği ya da veritabanı
// istemcisi ithal ETMEZ (kapı sayfası giriş paketi).

const Y = MASAUSTU_METIN.yedek;
const A = Y.adim;

type KlasorKoprusu = Pick<IlkadimKoprusu, 'yedekKlasoruSec' | 'yedekKlasorunuErtele' | 'yedekDurumu'>;

// Yolun son parçası (Windows ve POSIX ayracı; sondaki ayraç yok sayılır).
export function klasorAdi(yol: string): string {
  const parcalar = yol.split(/[\\/]+/).filter((p) => p.length > 0);
  return parcalar.at(-1) ?? yol;
}

type Secim = { durum: 'bos' } | { durum: 'secildi'; ad: string | null };

export function YedekKlasoruAdimi({ kopru, onBitti }: { kopru: KlasorKoprusu; onBitti: () => void }): ReactElement {
  const [secim, setSecim] = useState<Secim>({ durum: 'bos' });
  const [mesgul, setMesgul] = useState<'sec' | 'gec' | null>(null);
  const [hata, setHata] = useState<string | null>(null);
  const ucusta = useRef(false);

  const calistir = async (ad: 'sec' | 'gec', is: () => Promise<void>) => {
    if (ucusta.current) return;
    ucusta.current = true;
    setMesgul(ad);
    setHata(null);
    try {
      await is();
    } finally {
      ucusta.current = false;
      setMesgul(null);
    }
  };

  const sec = () =>
    calistir('sec', async () => {
      const sonuc = await kopru.yedekKlasoruSec().catch(() => ({ durum: 'hata', neden: 'bilinmeyen' }) as const);
      if (sonuc.durum === 'vazgecildi') return;
      if (sonuc.durum === 'hata') {
        setHata(Y.klasorSonuc[sonuc.neden]);
        return;
      }
      const durum = await kopru.yedekDurumu().catch(() => null);
      setSecim({ durum: 'secildi', ad: durum?.hedef ? klasorAdi(durum.hedef) : null });
    });

  const gec = () =>
    calistir('gec', async () => {
      const tamam = await kopru.yedekKlasorunuErtele().catch(() => false);
      if (tamam) onBitti();
      else setHata(Y.islemHatasi);
    });

  return (
    <KapiKarti baslik={A.baslik} aciklama={A.aciklama}>
      {secim.durum === 'secildi' ? (
        <div className="flex items-start gap-3 rounded-xl border border-semantic-success/30 bg-semantic-success-bg px-4 py-3">
          <FolderCheck aria-hidden className="mt-0.5 size-5 shrink-0 text-semantic-success" />
          <div className="flex min-w-0 flex-col gap-1">
            <span className="text-caption text-natural-text-secondary">{A.secilen}</span>
            <span className="break-all text-body font-semibold text-natural-text-strong">
              {secim.ad ?? Y.klasorSonuc.secildi}
            </span>
          </div>
        </div>
      ) : (
        <p className="rounded-xl border border-dashed border-natural-border-strong bg-natural-cream px-4 py-3 text-body text-natural-text">
          {A.oneri}
        </p>
      )}
      {hata ? (
        <UyariKutusu tone="danger" icon={<CircleAlert size={16} />}>
          {hata}
        </UyariKutusu>
      ) : null}
      {secim.durum === 'secildi' ? (
        <div className="flex flex-col gap-3">
          <Button onClick={onBitti} className="w-full">
            {A.devam}
          </Button>
          <Button variant="ghost" loading={mesgul === 'sec'} onClick={() => void sec()} className="w-full">
            {A.degistir}
          </Button>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          <Button loading={mesgul === 'sec'} disabled={mesgul === 'gec'} onClick={() => void sec()} className="w-full">
            {A.klasorSec}
          </Button>
          <Button
            variant="secondary"
            loading={mesgul === 'gec'}
            disabled={mesgul === 'sec'}
            onClick={() => void gec()}
            className="w-full"
          >
            {A.simdilikGec}
          </Button>
          <p className="text-caption text-natural-text-muted">{A.gecNotu}</p>
        </div>
      )}
    </KapiKarti>
  );
}
