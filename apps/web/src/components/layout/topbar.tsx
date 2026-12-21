import { forwardRef, lazy, Suspense, useMemo, useState } from 'react';
import type * as React from 'react';
import { CircleHelp, Menu, Moon, Search, Sun } from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router';
import { Button } from '../ui/button';
import { Avatar } from '../ui/avatar';
import { Sheet, SheetTrigger, SheetContent, SheetHeader, SheetTitle } from '../ui/sheet';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
} from '../ui/dropdown-menu';
import { Sidebar } from './sidebar';
import { NotificationBell } from './notification-bell';
import { QuickActions } from './quick-actions';
import { navAgaciSec, aktifOgeEtiketi } from './nav-aktiflik';
import { LAYOUT_METIN } from './messages';
import { sayfaRotasi } from '../../features/settings/ayar-rotalari';
import { cn } from '../../lib/cn';
import { useSession } from '../../hooks/use-session';
import { useOrganization } from '../../hooks/use-organization';
import { useLocations } from '../../hooks/use-locations';
import { useShiftCounts } from './use-shift-counts';
import { useProfile } from '../../features/auth/hooks/use-profile';
import { toast } from '../ui/toast';
import { URUN_ADI } from '../../lib/brand';
import { masaustuKoprusu } from '../../lib/masaustu';
import { MASAUSTU_METIN } from '../../features/masaustu/messages';

// G20 Faz 4A — kampüs seçicisi LAZY yüklenir (bütçe koruması, §10.4b):
// Radix Select bağımlılığını tek-kampüslü okulların topbar'ı HİÇ indirmez.
// Render kapısı Topbar'ın kendisinde (`locations.length > 1`) — lazy import
// bile bu koşulun DIŞINDA tetiklenmez.
const KampusSecici = lazy(() => import('../../features/locations/components/kampus-secici'));

// basHarfler — ekransız saf fonksiyon: ad-soyad (veya e-posta gibi tek
// kelimelik bir ad) girdisinden Avatar fallback baş harflerini üretir.
// Boş girdide sabit "K" (03 Bulgu #10 — sidebar "Kullanıcı" yedeğinin ilk
// harfiyle tutarlı; masaüstünde ikisi aynı anda görünür).
export function basHarfler(name: string): string {
  const parcalar = name.trim().split(/\s+/).filter(Boolean);
  if (parcalar.length === 0) return 'K';
  if (parcalar.length === 1) return parcalar[0]!.charAt(0).toUpperCase();
  return (parcalar[0]!.charAt(0) + parcalar[parcalar.length - 1]!.charAt(0)).toUpperCase();
}

export interface TopbarProps extends React.HTMLAttributes<HTMLElement> {
  /** Masaüstü Sidebar'ın şu an tam gizli olup olmadığı (AppShell'in
   * `useSidebar()`'ından) — YENİ masaüstü menü düğmesinin aria-label'ını ve
   * ikonunu belirler. */
  gizli: boolean;
  /** Masaüstü Sidebar görünürlüğünü değiştirir (AppShell'in `useSidebar()`'ından). */
  degistir: () => void;
  // G73-A — okul tarafı komut kutusunu (⌘K/Ctrl+K) açan düğme. AppShell
  // lazy chunk'ı hazırlayıp bu geri çağrımı geçirir; verilmezse (ör.
  // /dev/showcase'in yerel Topbar kullanımı) düğme HİÇ render edilmez.
  onAramaAc?: () => void;
}

// teknik-mimari.md §10.1/§10.6 — üst şerit: solda (<1024px (lg)) mobil menü
// butonu (Sheet içinde Sidebar navını gösterir) + aktif organizasyonun adı
// (yoksa ürün adı), sağda kullanıcı DropdownMenu'sü (Görev 13 — gerçek
// oturum/organizasyon verisi; Aşama 4'teki sabit yer tutucular kaldırıldı).
//
// Aşama 16 Dalga 0 Görev 4 — masaüstünde (≥1024px (lg)) YENİ ikinci bir menü
// düğmesi eklendi: AppShell'in Sidebar'ını tam gizler/geri getirir (İlkadım
// kalıbı). Mobil Sheet düğmesi (<1024px (lg), ayrı `mobileNavOpen` state'i) bundan
// TAMAMEN BAĞIMSIZ KORUNDU — ikisi aynı anda DOM'da değil (biri `lg:hidden`,
// diğeri `hidden lg:inline-flex`), çakışma yok. Bundle bütçesi 296 KB (G116 K10b kesin bütçe)
// (§10.4b); bu yorum yazıldığında marj dardı (2026-08), ikon kararı
// korunuyor. YENİ bir ikon (ör. ChevronLeft) EKLENMEDİ — açık/
// kapalı durumu TEK zaten-eager `Menu` ikonuyla, yalnız aria-label ile
// ayırt edilir (spec bunu zorunlu kılmıyor, bundle bütçesi zorluyor).
//
// Aşama 16 Dalga 0.5 Görev 5 — sol blokta okul-adı tekil span'ı İlkadım'ın
// MEB rozeti + `/` ayracı + okul adı üçlüsüyle değişti; sağ blokta (profil
// DropdownMenu'dan ÖNCE) Sabah/Öğle sayaçları eklendi (useShiftCounts,
// task-5-brief.md). `Sun`/`Moon` ikonları theme-toggle.tsx'te ZATEN eager
// import edildiğinden bundle'a yeni ikon maliyeti binmez. Sayaç verisi
// yokken (yükleniyor/hata — `sayaclar` undefined) blok HİÇ render edilmez —
// üst panelde iskelet/hata gürültüsü istenmiyor (kontrolör kararı).
//
// G19 Karar 1 (2026-08-11, kullanıcı kararı) — MEB rozeti + `/` ayracı
// TAMAMEN KALDIRILDI: hiçbir kiracı okul gerçek MEB kurumu değil; basılı
// tebligattan aynı gerekçeyle kaldırılan sahte kurum kimliğinin (B3, commit
// cb9e4c1) ekrandaki ikiziydi. Sol blokta artık yalnız okul adı kalır.
// NOT (brief sapması): sayaç bloğu + DropdownMenu artık ORTAK bir sağ-blok
// `<div>` içinde — header kökü `justify-between` KULLANDIĞI ve doğrudan iki
// çocuğa (sol blok / sağ blok) güvendiği için sayaçları üçüncü bir kök
// çocuk olarak eklemek üçünü eşit aralıklı yayardı (yanlış düzen); brief'in
// düz-kardeş JSX taslağı bu yüzden tek bir sağ-blok sarmalayıcıya alındı.
export const Topbar = forwardRef<HTMLElement, TopbarProps>(
  ({ className, gizli, degistir, onAramaAc, ...props }, ref) => {
    const [mobileNavOpen, setMobileNavOpen] = useState(false);
    const navigate = useNavigate();
    const { session } = useSession();
    const { organization } = useOrganization();
    const { locations, activeLocationId } = useLocations();
    const { data: sayaclar } = useShiftCounts();
    const { fullName } = useProfile();
    const location = useLocation();

    // Düzeltme (kontrolör devri, Görev 4) — sidebar.tsx'teki `okulAdi` `||`
    // kullanıyordu (boş string org adını da URUN_ADI'ya düşürür), burası
    // `??` kullanıyordu (yalnız null/undefined'ı yakalar, boş string'i
    // GÖSTERİRDİ). Spec §0.3 "boş string ASLA gösterilmez" kuralı — ikisi
    // artık TUTARLI.
    const schoolName = organization?.organization.name || URUN_ADI;
    const rawName = fullName || session?.user.email || '';
    const displayName = rawName || 'Kullanıcı';
    const initials = basHarfler(rawName);

    // G113 T2 (K-G113-13 a) — 2+ kampüslü okulda kampüs seçici sol bloğa girer (640 px ve üstü); 640 px
    // altında seçici gizli olduğundan seçili kampüs adı kırıntıda yazılır ("Tüm kampüsler" iken yazılmaz —
    // uydurma ad yok). Ad, kampüs kaydından gelen veri metnidir. K-G113-14 — sayfa adı 1280 px ve üstünde
    // her okulda kırpılmaz, 1024–1279 px'te bugünkü gibi daralabilir; iki kampüste bunu Sabah / Öğle
    // sayaçlarının 1536 px altında gizlenmesi sağlar (1a ölçümü: 1280 px'te 317 px kalan, 363 px gereken;
    // sayaç bloğu ve boşluğu ≈ 200 px).
    const kampusVar = locations.length > 1;
    const aktifKampusAdi =
      kampusVar && activeLocationId !== 'all'
        ? (locations.find((l) => l.id === activeLocationId)?.name ?? null)
        : null;

    // G30 Faz 2 (K4) — GÖRSEL başlık: aktif rotanın nav etiketi, `<h1>`
    // OLMAYAN dekoratif metin. Kaynak `sidebar.tsx`'le AYNI `ogeAktifMi`
    // eşleşmesi (`./nav-aktiflik.ts`, dosya-içi kopya ÇIKARILMADI) — eşleşme
    // yoksa `null` (uydurma başlık üretilmez). Ekran içi gerçek H1
    // (`PageContainer`) ve print sözleşmesi bundan BAĞIMSIZ AYNEN kalır;
    // aynı metnin (nav etiketi ↔ sayfa H1'i) iki kez görünmesi kullanıcı
    // kararıyla (2026-08-19) kabul edildi.
    const navBaslik = useMemo(
      () => aktifOgeEtiketi(navAgaciSec(), location),
      [location],
    );

    // Y6-6 kartı A8, G15 — masaüstünde (köprü varken) "Şimdi kilitle" durur: ana süreç kilitler ve pencereyi
    // kapı sayfasına götürür. Y7-7 (G4) — çıkış öğesi kalktı: köprü yokken menüde yalnız "Profilim" kalır.
    const kopru = masaustuKoprusu();
    const simdiKilitle = async (k: NonNullable<typeof kopru>) => {
      try {
        await k.kilitle();
      } catch {
        toast.error(MASAUSTU_METIN.ayar.hata);
      }
    };

    return (
      <header
        ref={ref}
        data-print-hidden
        className={cn(
          'flex h-16 items-center justify-between gap-3 border-b border-natural-border-subtle bg-natural-surface-raised px-4',
          className,
        )}
        {...props}
      >
        <div className="flex min-w-0 items-center gap-3">
          <Sheet open={mobileNavOpen} onOpenChange={setMobileNavOpen}>
            <SheetTrigger asChild>
              {/* G28 Adım 3 Kalem 2 — dokunma hedefi ≥44px: size="sm"→"md".
                  G96-D2c — 640 px (sm) altında menü/arama/yardım düğmeleri
                  px-2 (36 px geniş, h-11 = 44 px yükseklik korunur) ve sağ
                  blok gap-1: yardım düğmesi eklenince shrink-0 sağ blok
                  min-w-0 sol bloğun menü düğmesinin üstüne biniyordu (320
                  px'te 40 px çakışma). ≥640 px görünüm değişmez. */}
              <Button
                variant="secondary"
                size="md"
                className="px-2 sm:px-4 lg:hidden"
                aria-label={LAYOUT_METIN.menu.ac}
              >
                <Menu aria-hidden className="size-5" />
              </Button>
            </SheetTrigger>
            <SheetContent side="left">
              <SheetHeader>
                <SheetTitle>{LAYOUT_METIN.menu.anaMenu}</SheetTitle>
              </SheetHeader>
              {/* G20 Faz 4A — mobil (<640px) kampüs seçicisi: masaüstü sol
                  bloktaki AYNI koşul (yalnız 2+ kampüslü okulda), Sidebar'ın
                  ÜSTÜNDE. */}
              {kampusVar ? (
                <div className="mt-4">
                  <Suspense fallback={null}>
                    <KampusSecici />
                  </Suspense>
                </div>
              ) : null}
              {/* Düzeltme turu 1: Radix Dialog içeriğindeki sıradan linkler
                  dialog'u kendiliğinden kapatmaz — gerçek nav linkine
                  (Panel/DEV showcase) tıklanınca Sheet'i biz kapatıyoruz. */}
              {/* Düzeltme turu 1 (Görev 3 kontrolör bulgusu — Critical):
                  `bg-transparent` KALDIRILDI — eski açık-zeminli Sidebar'da
                  zararsızdı ama yeni koyu sidebar'da (`bg-sidebar`)
                  tailwind-merge zemin sınıfını SİLİYOR, beyaz metni
                  (`text-sidebar-foreground`) SheetContent'in açık zemininde
                  (`bg-natural-surface-raised`) bırakıyordu (açık temada
                  kontrast ~1:1). `border-r-0`/`p-0` artık YENİ Sidebar
                  kökünde karşılığı olmayan (kök border/padding taşımıyor,
                  o ikisi header/nav/footer alt bloklarında) zararsız
                  no-op'lar — kaldırılmadı, gelecekte kök'e border/padding
                  eklenirse aynı "kenarlıksız/dolgusuz göm" niyetini korur. */}
              <Sidebar
                className="mt-4 w-full border-r-0 p-0"
                onNavigate={() => setMobileNavOpen(false)}
              />
            </SheetContent>
          </Sheet>
          {/* G113 T2 (K-G113-13 a) — 640 px altında kampüs seçici gizli (aşağıdaki hidden sm:flex
              sarmalayıcı): seçili kampüs adı menü düğmesinin yanında yazılır; yalnız 2+ kampüslü okulda
              ve belirli bir kampüs seçiliyken. Okul adı / sayfa adı / seçici görünürlükleri aynen. */}
          {aktifKampusAdi ? (
            <span
              className="min-w-0 truncate text-caption font-semibold text-natural-text-strong sm:hidden"
              title={aktifKampusAdi}
            >
              {aktifKampusAdi}
            </span>
          ) : null}
          {/* G28 Adım 3 Kalem 2 — dokunma hedefi ≥44px: size="sm"→"md";
              className (lg:inline-flex seçicisi) AYNEN KALIR. */}
          <Button
            type="button"
            variant="secondary"
            size="md"
            onClick={degistir}
            aria-label={gizli ? LAYOUT_METIN.menu.ac : LAYOUT_METIN.menu.kapat}
            className="hidden lg:inline-flex"
          >
            <Menu aria-hidden className="size-5" />
          </Button>
          <span className="hidden min-w-0 truncate text-caption font-semibold text-natural-text-strong sm:inline">
            {schoolName}
          </span>
          {/* G30 Faz 2 (K4) — görsel başlık, okul adının HEMEN yanında;
              eşleşme yoksa (navBaslik null) HİÇ render edilmez (uydurma
              başlık YOK). */}
          {navBaslik ? (
            <span
              className={cn(
                'hidden min-w-0 items-center gap-2 truncate text-caption text-natural-text-secondary lg:flex',
                // G113 T2 (K-G113-13 a) — sol blokta TEK daralan öğe okul adıdır (min-w-0 truncate;
                // taban genişlik YOK: kısa okul adında sayfa adının yanında boşluk doğurur). K-G113-14 — sayfa
                // adı 1280 px (xl) ve üstünde her okulda kırpılmaz: tek kampüste 1280 px'te okul adına ≈ 140 px
                // kalır; iki kampüste kampüs seçiciyle sol blok, Sabah / Öğle sayaçları 1536 px (2xl) altında
                // gizli olduğu için sığar (1a ölçümü: 1280 px'te 317 px kalan, 363 px gereken; sayaç bloğu ve
                // boşluğu ≈ 200 px). 1024–1279 px'te sayfa adı bugünkü gibi daralabilir, çakışma doğmaz.
                'xl:shrink-0',
              )}
            >
              <span aria-hidden className="text-natural-text-muted">/</span>
              {navBaslik}
            </span>
          ) : null}
          {/* G20 Faz 4A — masaüstü (≥640px) kampüs seçicisi: okul adının
              kalıbını izleyen `hidden sm:flex` sarmalayıcı, yalnız 2+
              kampüslü okulda mount edilir (lazy chunk tek-kampüslü okullara
              hiç inmez). */}
          {kampusVar ? (
            <div className="hidden sm:flex">
              <Suspense fallback={null}>
                <KampusSecici />
              </Suspense>
            </div>
          ) : null}
        </div>

        <div className="flex shrink-0 items-center gap-1 sm:gap-4">
          {sayaclar ? (
            <div
              className={cn(
                // K-G113-14 — iki kampüslü okulda sayfa adı 1280 px'ten itibaren kırpılmasın diye sayaçlar
                // 1536 px altında gizlenir (sol bloğa ≈ 200 px yer açar); tek kampüste kısıt yok, 1024 px'ten
                // itibaren görünür. İki sınıf dizisi de kaynakta TAM literal yazılır — Tailwind taraması
                // dinamik birleştirmeyi görmez.
                kampusVar
                  ? 'hidden items-center gap-4 text-caption text-natural-text-muted 2xl:flex'
                  : 'hidden items-center gap-4 text-caption text-natural-text-muted lg:flex',
              )}
            >
              <span className="flex items-center gap-1.5">
                <Sun aria-hidden className="size-3" /> {LAYOUT_METIN.sayac.sabah}{' '}
                <span className="font-semibold tabular-nums text-natural-text-strong">{sayaclar.sabah}</span>
              </span>
              <span className="flex items-center gap-1.5">
                <Moon aria-hidden className="size-3" /> {LAYOUT_METIN.sayac.ogle}{' '}
                <span className="font-semibold tabular-nums text-natural-text-strong">{sayaclar.ogle}</span>
              </span>
            </div>
          ) : null}

          {/* G73-A — [Sabah/Öğle] ile [Yeni] ARASINA komut kutusu düğmesi
              (⌘K/Ctrl+K). `onAramaAc` verilmezse (ör. /dev/showcase'in yerel
              kullanımı) düğme HİÇ render edilmez. */}
          {onAramaAc ? (
            <Button
              type="button"
              variant="secondary"
              size="md"
              aria-label={LAYOUT_METIN.arama.dugmeAria}
              onClick={onAramaAc}
              className="shrink-0 px-2 sm:px-4"
            >
              <Search aria-hidden className="size-5" />
              <kbd className="hidden whitespace-nowrap rounded border border-natural-border-subtle px-1 text-caption text-natural-text-muted xl:inline">
                {LAYOUT_METIN.arama.kisayol}
              </kbd>
            </Button>
          ) : null}
          {/* G30 Faz 2 — sağ blok sırası: [Sabah/Öğle] · [Ara] · [Yeni] ·
              [Yardım] · [Zil] · [Profil] (kart §5.5, G73-A eklemesi, G96-D2
              eklemesi).
              G101 — üst çubuk düğmeleri çerçeveli (secondary), "+ Yeni" dolu yeşil (primary). */}
          <QuickActions />
          {/* G96-D2 — "Bu ekranda yardım" düğmesi: o anki ekranın konusunu
              Yardım Merkezi'nde açık getirir (spec §5.7). `/help`in
              KENDİSİNDE render edilmez (döngüsüz gezinme). */}
          {location.pathname !== '/help' ? (
            <Button
              asChild
              variant="secondary"
              size="md"
              className="shrink-0 px-2 sm:px-4"
              aria-label={LAYOUT_METIN.yardim.dugmeAria}
            >
              <Link to={`/help?ekran=${encodeURIComponent(location.pathname + location.search)}`}>
                <CircleHelp aria-hidden className="size-5" />
              </Link>
            </Button>
          ) : null}
          <NotificationBell />

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              {/* G93-B (Opus orta bulgusu, G93-A) — 640px altında adı taşıyan
                  span gizlenince erişilebilir ad Avatar'ın baş harflerine
                  düşüyordu; açık `aria-label` bunu sabitler. */}
              <Button variant="secondary" className="gap-2 px-2" aria-label={displayName}>
                <Avatar alt={displayName} fallback={initials} size="sm" />
                <span className="hidden text-body text-natural-text sm:inline">{displayName}</span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuLabel>{displayName}</DropdownMenuLabel>
              <DropdownMenuItem onSelect={() => navigate(sayfaRotasi('hesabim/profil').rota)}>
                {LAYOUT_METIN.kullaniciMenusu.profil}
              </DropdownMenuItem>
              {kopru !== null ? (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onSelect={() => void simdiKilitle(kopru)}>
                    {MASAUSTU_METIN.ayar.simdiKilitle}
                  </DropdownMenuItem>
                </>
              ) : null}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </header>
    );
  },
);
Topbar.displayName = 'Topbar';
