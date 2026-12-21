// components/layout/komut-kutusu.tsx — G73-A/1 (spec
// docs/superpowers/specs/2026-09-20-g73-okul-komut-kutusu-design.md §2,
// plan "Sonnet-A adım 2"). Okul tarafı komut kutusu (⌘K/Ctrl+K) — paketsiz
// (Kilit karar 9, `cmdk` EKLENMEZ). Kalıp: Dialog+Input+300 ms debounce (ürün
// sahibi panelinin okul arama penceresi, Y3-1'de söküldü). AppShell
// bu bileşeni YALNIZ `React.lazy(() => import('./komut-kutusu'))` ile
// bağlar (giriş paketi bütçesi) — bu yüzden `export default` da taşır.
//
// G84-A/B (plan docs/superpowers/plans/2026-09-22-g84-komut-kutusu-
// genisletme.md §0 K1-K5) — sekiz bölüme genişler: Son kullanılanlar →
// Hızlı eylemler → Sayfalar → Öğrenciler → Veliler → Personel → Sınıflar →
// Duyurular (K1 sırası, `bolumleriBirlestir`in ÜRETTİĞİ sıra — bu bileşen
// yalnız `satirlar.indexOf` ile onu TAKİP eder, kendi bir sıralama YAPMAZ).
import { useEffect, useMemo, useState, type KeyboardEvent } from 'react';
import { useNavigate } from 'react-router';
import { useQuery, keepPreviousData } from '@tanstack/react-query';
import { X } from 'lucide-react';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '../ui/dialog';
import { Input } from '../ui/input';
import { Button } from '../ui/button';
import { IconButton } from '../ui/icon-button';
import { Skeleton } from '../ui/skeleton';
import { cn } from '../../lib/cn';
import { useOrganization } from '../../hooks/use-organization';
import { useSession } from '../../hooks/use-session';
import { useLocations } from '../../hooks/use-locations';
import { kampusFiltresi, kampusAnahtari } from '../../features/locations/filter';
import { navAgaciSec } from './nav-aktiflik';
import { turkishSearchVariants } from '@shared/turkish-search';
// G86-A — beş ayrı feature-api sorgusu TEK birleşik RPC'ye indi
// (`search_komut_kutusu`); `KOMUT_ARAMA_BOLUMLERI` bölüm sırasını/anahtarını,
// `BOS_KOMUT_ARAMA` sorgu henüz dönmemişken güvenli varsayılanı verir.
import { KOMUT_ARAMA_BOLUMLERI, BOS_KOMUT_ARAMA, type KomutAramaBolumu } from '@shared/komut-arama';
import { fetchKomutArama, komutAramaKeys } from './komut-arama-api';
import { hizliEylemleriSec, hizliEylemleriSuz } from './hizli-eylemler-katalog';
import { sonKullanilanlariOku, sonKullanilanEkle } from './son-kullanilanlar';
import {
  sayfalariSuz,
  sayfaKaynagi,
  bolumleriBirlestir,
  sonrakiIndex,
  ARAMA_GECIKME_MS,
  EN_KISA_SORGU,
  type KomutSatiri,
} from './komut-kutusu-mantik';
import { LAYOUT_METIN } from './messages';

const M = LAYOUT_METIN.arama;

export interface KomutKutusuProps {
  open: boolean;
  onOpenChange: (v: boolean) => void;
}

export function KomutKutusu({ open, onOpenChange }: KomutKutusuProps) {
  const navigate = useNavigate();
  const { organization } = useOrganization();
  const { session } = useSession();
  // G74 K1 — öğrenci/personel araması /children ve /staff listeleriyle AYNI
  // aktif kampüse daralır ('all' → süzgeç yok; features/locations/filter.ts).
  // Veliler kampüs BAĞIMSIZ (guardians'ta location_id yok, /guardians süzmez).
  // Y4-8 (F10) — kampüs sayısı "Ayarlar · Kampüsler" sayfasının listelenip listelenmeyeceğini belirler.
  const { activeLocationId, locations } = useLocations();
  const orgId = organization?.organizationId;
  // G84-B — son kullanılanlar anahtarı kullanıcı+org bazlıdır (son-
  // kullanilanlar.ts); `useOrganization` bir userId VERMEZ, oturum kimliği
  // `useSession` üzerinden (routes/announcements/index.tsx'teki AYNI kalıp).
  const userId = session?.user.id;

  const [sorgu, setSorgu] = useState('');
  const [gecikmeliSorgu, setGecikmeliSorgu] = useState('');
  const [aktif, setAktif] = useState(0);

  // 300 ms debounce (ürün sahibi panelinin okul arama penceresindeki kalıp AYNEN;
  // pencere Y3-1'de söküldü).
  useEffect(() => {
    const timer = setTimeout(() => setGecikmeliSorgu(sorgu.trim()), ARAMA_GECIKME_MS);
    return () => clearTimeout(timer);
  }, [sorgu]);

  useEffect(() => {
    setAktif(0);
  }, [sorgu]);

  // G113 T7 — "Sayfalar" kaynağı menü öğeleri + sekme kataloğu hedefleri + ayar sayfaları (to'ya göre
  // tekil, menü öğesi öncelikli — komut-kutusu-mantik.ts `sayfaKaynagi`).
  const agac = navAgaciSec();
  const sayfalar = sayfalariSuz(sayfaKaynagi(agac, locations.length), sorgu);

  // G84-A/B — hızlı eylemler: tek katalog (quick-actions.tsx İLE PAYLAŞILIR).
  // G111 — sıralı eylem dizisi seçiciden gelir (`hizliEylemleriSec`); kutu boşken
  // tüm eylemler, yazınca sayfa süzgeciyle AYNI Türkçe-duyarsız kalıpla süzülür.
  // Katalogdaki `grup` burada YOK SAYILIR (düz liste, ayraç yalnız "Yeni"
  // menüsünde — spec D3).
  const eylemler = hizliEylemleriSuz(hizliEylemleriSec(), sorgu);

  // G84-A/B — son kullanılanlar: yalnız boş sorguda, `sessionStorage`'dan
  // (kullanıcı+org anahtarlı, son-kullanilanlar.ts DIŞINDA erişim YOK).
  // `open` + `sorgu` bağımlı `useMemo` — YALNIZ mount'ta okusaydı (`useState`
  // başlatıcısı gibi), kutu kapanmadan aynı sekmede iki seçim art arda
  // yapıldığında (AppShell'de kutu her açılışta yeniden mount olsa da, test
  // harness'i AYNI mount'u koruyabilir) liste bayat kalırdı — her açılış/
  // sorgu temizlenişinde taze okunur.
  const sonKullanilanlar = useMemo(() => {
    if (!open || sorgu.trim() !== '' || !userId || !orgId) return [];
    return sonKullanilanlariOku(userId, orgId);
  }, [open, sorgu, userId, orgId]);

  const veriArar = gecikmeliSorgu.length >= EN_KISA_SORGU && Boolean(orgId);
  // Y4-9b — eski veli kapıları kalktı; Y5-5 — veli ve personel izin kapıları kalktı: beş veri bölümünün
  // araması yalnız sorgu uzunluğuna bağlıdır.
  const ogrenciEtkin = veriArar;
  const veliEtkin = veriArar;
  const personelEtkin = veriArar;
  // G84-A/B (T2) — sınıf/duyuru araması öğrenci bölümüyle AYNI kapı: sorgu yeterince uzun. Evrak/aidat
  // araması YAPILMAZ (plan K6, kapsam dışı).
  const sinifEtkin = veriArar;
  const duyuruEtkin = veriArar;

  // G86-A — beş ayrı feature-api sorgusu yerine TEK `search_komut_kutusu`
  // RPC'si (komut-arama-api.ts). `bolumler` sırası HER ZAMAN
  // `KOMUT_ARAMA_BOLUMLERI` sırasıdır (anahtar kararlılığı — aynı kapı kümesi
  // her zaman aynı diziyi üretir); kapılar bugünkü beş değişkenden AYNEN gelir.
  const kapilar: Record<KomutAramaBolumu, boolean> = {
    ogrenci: ogrenciEtkin,
    veli: veliEtkin,
    personel: personelEtkin,
    sinif: sinifEtkin,
    duyuru: duyuruEtkin,
  };
  const bolumler = KOMUT_ARAMA_BOLUMLERI.filter((b) => kapilar[b]);
  const varyantlar = turkishSearchVariants(gecikmeliSorgu);
  const locationId = kampusFiltresi(activeLocationId);
  const enabled = veriArar && bolumler.length > 0;

  const aramaQuery = useQuery({
    queryKey: komutAramaKeys.ara(orgId ?? 'yok', gecikmeliSorgu, kampusAnahtari(activeLocationId), bolumler.join(',')),
    queryFn: () => fetchKomutArama(orgId ?? 'yok', varyantlar, locationId, bolumler),
    enabled,
    // K3 (plan §0) — arama kutusu bayat olabilir (liste ekranı DEĞİL): bir
    // kayıt eklendikten sonra AYNI sorgu 30 sn bayat kalabilir, bu bilinçli
    // kabuldür.
    staleTime: 30_000,
    placeholderData: keepPreviousData,
  });

  const veri = aramaQuery.data ?? BOS_KOMUT_ARAMA;
  const ogrenciler = ogrenciEtkin ? veri.ogrenciler : [];
  const veliler = veliEtkin ? veri.veliler : [];
  const personel = personelEtkin ? veri.personel : [];
  const siniflar = sinifEtkin ? veri.siniflar : [];
  const duyurular = duyuruEtkin ? veri.duyurular : [];

  const satirlar = bolumleriBirlestir({
    sonKullanilanlar,
    eylemler,
    sayfalar,
    ogrenciler,
    veliler,
    personel,
    siniflar,
    duyurular,
  });

  function sec(satir: KomutSatiri) {
    // G84-A/B — seçim son-kullanılanlara YAZILIR (yalnız son-kullanilanlar.ts
    // üzerinden, sessionStorage'a doğrudan erişim BURADA YOK); userId/orgId
    // yoksa (kuramsal — RequireOrg/RequireAuth zaten korur) sessizce atlanır.
    if (userId && orgId) sonKullanilanEkle(userId, orgId, satir);
    onOpenChange(false);
    navigate(satir.hedef);
  }

  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setAktif((i) => sonrakiIndex(i, satirlar.length, 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setAktif((i) => sonrakiIndex(i, satirlar.length, -1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const satir = satirlar[aktif];
      if (satir) sec(satir);
    }
  }

  const aktifSatir = satirlar[aktif];
  // G73-A DÜZELTME TURU 1 (Opus bulgusu, düşük): eskiden `sorgu.trim().length
  // > 0` yeterliydi — 1 karakterlik sorguda (`EN_KISA_SORGU` altında) veri
  // aramaları HİÇ koşmadığı hâlde hiçbir nav sayfası eşleşmezse yanıltıcı
  // biçimde "Sonuç bulunamadı." basılıyordu. Artık veri aramalarının
  // koşabileceği eşik (`EN_KISA_SORGU`) ile hizalı.
  const sorguYeterli = sorgu.trim().length >= EN_KISA_SORGU;
  const genelYukleniyor = enabled && aramaQuery.isPending;
  const bosSonucGoster = sorguYeterli && satirlar.length === 0 && !genelYukleniyor;

  function renderSatir(satir: KomutSatiri, index: number) {
    return (
      <li key={satir.id} role="option" id={`kk-${satir.id}`} aria-selected={index === aktif}>
        <Button
          type="button"
          variant="ghost"
          className={cn(
            'w-full justify-start',
            // G73-D1 (görsel tur V-3, Opus bulgusu): `bg-natural-cream` beyaz
            // zeminde soluk kalıyordu — app.css @theme'de (açık+koyu) TANIMLI
            // accent zemin/metin token'ları + sol kenar çizgisiyle (sidebar.tsx
            // aktif link kalıbıyla hizalı) belirgin bir vurguya geçilir.
            index === aktif &&
              'bg-natural-accent-bg text-natural-accent font-semibold border-l-2 border-natural-accent',
          )}
          onClick={() => sec(satir)}
        >
          <span className="flex flex-col items-start">
            <span>{satir.etiket}</span>
            {satir.altEtiket ? <span className="text-caption text-natural-text-muted">{satir.altEtiket}</span> : null}
          </span>
        </Button>
      </li>
    );
  }

  function renderBaslik(baslik: string) {
    return (
      <li key={`baslik-${baslik}`} role="presentation" className="px-3 pt-2 text-caption text-natural-text-muted">
        {baslik}
      </li>
    );
  }

  function renderVeriBolum(
    goster: boolean,
    baslik: string,
    isPending: boolean,
    isError: boolean,
    bolumSatirlari: KomutSatiri[],
  ) {
    if (!goster) return null;
    if (isPending) {
      return (
        <>
          {renderBaslik(baslik)}
          <li className="px-3 py-1">
            <Skeleton className="h-8" />
          </li>
          <li className="px-3 py-1">
            <Skeleton className="h-8" />
          </li>
        </>
      );
    }
    if (isError) {
      return (
        <>
          {renderBaslik(baslik)}
          <li className="px-3 py-1">
            <p className="text-caption text-semantic-danger">{M.bolumHata}</p>
          </li>
        </>
      );
    }
    if (bolumSatirlari.length === 0) return null;
    return (
      <>
        {renderBaslik(baslik)}
        {bolumSatirlari.map((satir) => renderSatir(satir, satirlar.indexOf(satir)))}
      </>
    );
  }

  const sonSatirlari = satirlar.filter((s) => s.bolum === 'son');
  const eylemSatirlari = satirlar.filter((s) => s.bolum === 'eylem');
  const sayfaSatirlari = satirlar.filter((s) => s.bolum === 'sayfa');
  const ogrenciSatirlari = satirlar.filter((s) => s.bolum === 'ogrenci');
  const veliSatirlari = satirlar.filter((s) => s.bolum === 'veli');
  const personelSatirlari = satirlar.filter((s) => s.bolum === 'personel');
  const sinifSatirlari = satirlar.filter((s) => s.bolum === 'sinif');
  const duyuruSatirlari = satirlar.filter((s) => s.bolum === 'duyuru');

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg p-0 gap-0" altSayfa={false} kapatDugmesi={false}>
        {/* G113 T7 — alt sayfa dönüşümü kapalı (1b devri): üst çıpalı panel 640 px altında alta çıpalanmaz.
            Dialog'un sağ üst kapat X'i de kapalı: `top-4` ile `h-11` girdinin alt kenarına biniyordu (P16 KP06;
            girdinin eski sağ dolgu yaması da kalktı); kapatma eylemi girdi satırının sağındaki kendi düğmesidir. */}
        <DialogTitle className="sr-only">{M.baslik}</DialogTitle>
        <DialogDescription className="sr-only">{M.aciklama}</DialogDescription>
        {/* Girdi dolgulu bir satır kabında (p-3): `p-0` DialogContent kökü kaydırma kabı (güvenlik ağı)
            olduğundan panel kenarına dayalı girdinin odak çizgisi (outline 2 px + offset 2 px) kökün dolgu
            kutusunun dışına taşıp üst / sol / sağ kenarda kırpılırdı (1b-2 devri). Kapat düğmesi girdiden SONRA
            gelir: açılışta odak girdide kalır. */}
        <div className="flex items-center gap-2 p-3">
          <Input
            autoFocus
            role="combobox"
            aria-expanded
            aria-controls="komut-kutusu-liste"
            aria-activedescendant={aktifSatir ? `kk-${aktifSatir.id}` : undefined}
            aria-autocomplete="list"
            placeholder={M.yerTutucu}
            value={sorgu}
            onChange={(e) => setSorgu(e.target.value)}
            onKeyDown={onKeyDown}
            className="min-w-0 flex-1"
          />
          <IconButton aria-label={M.kapat} onClick={() => onOpenChange(false)} className="shrink-0">
            <X aria-hidden className="size-4" />
          </IconButton>
        </div>
        {/* G73-A DÜZELTME TURU 1 (Opus bulgusu, düşük): `M.yukleniyor`
            önceden hiç tüketilmiyordu (ölü sözlük anahtarı). Ekran okuyucu
            canlı bölgesi olarak kullanılır — görsel olarak Skeleton zaten
            yükleniyor durumunu gösterir, bu yalnız yardımcı teknolojiye
            duyurur. */}
        <span className="sr-only" role="status" aria-live="polite">
          {genelYukleniyor ? M.yukleniyor : ''}
        </span>
        <ul id="komut-kutusu-liste" role="listbox" className="max-h-80 overflow-y-auto">
          {sonSatirlari.length > 0 ? (
            <>
              {renderBaslik(M.bolumSonKullanilanlar)}
              {sonSatirlari.map((satir) => renderSatir(satir, satirlar.indexOf(satir)))}
            </>
          ) : null}
          {eylemSatirlari.length > 0 ? (
            <>
              {renderBaslik(M.bolumHizliEylemler)}
              {eylemSatirlari.map((satir) => renderSatir(satir, satirlar.indexOf(satir)))}
            </>
          ) : null}
          {sayfaSatirlari.length > 0 ? (
            <>
              {renderBaslik(M.bolumSayfalar)}
              {sayfaSatirlari.map((satir) => renderSatir(satir, satirlar.indexOf(satir)))}
            </>
          ) : null}
          {renderVeriBolum(ogrenciEtkin, M.bolumOgrenciler, aramaQuery.isPending, aramaQuery.isError, ogrenciSatirlari)}
          {renderVeriBolum(veliEtkin, M.bolumVeliler, aramaQuery.isPending, aramaQuery.isError, veliSatirlari)}
          {renderVeriBolum(personelEtkin, M.bolumPersonel, aramaQuery.isPending, aramaQuery.isError, personelSatirlari)}
          {renderVeriBolum(sinifEtkin, M.bolumSiniflar, aramaQuery.isPending, aramaQuery.isError, sinifSatirlari)}
          {renderVeriBolum(duyuruEtkin, M.bolumDuyurular, aramaQuery.isPending, aramaQuery.isError, duyuruSatirlari)}
          {bosSonucGoster ? (
            <li className="px-3 py-2">
              <p className="text-body text-natural-text-secondary">{M.bosSonuc}</p>
            </li>
          ) : null}
        </ul>
      </DialogContent>
    </Dialog>
  );
}

export default KomutKutusu;
