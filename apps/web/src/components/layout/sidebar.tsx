import { forwardRef, useMemo, useState } from 'react';
import type * as React from 'react';
import { Link, useLocation } from 'react-router';
import { ChevronDown, FlaskConical } from 'lucide-react';
import { Avatar } from '../ui/avatar';
import { Separator } from '../ui/separator';
import { ThemeToggle } from './theme-toggle';
import { SidebarBadge } from './sidebar-badge';
import { LAYOUT_METIN } from './messages';
import { type NavItem, type NavKategori } from './nav-items';
import { useOrganization } from '../../hooks/use-organization';
import { useSession } from '../../hooks/use-session';
import { useProfile } from '../../features/auth/hooks/use-profile';
import { navAgaciSec, ogeAktifMi, tumOgeleriDuzlestir } from './nav-aktiflik';
// G113 T7 — kategori öğesi rozeti (Yoklama): `get_pending_counts` sayaçları, zil ile
// AYNI sorgu (hooks/use-bekleyen-sayaclar.ts, yaprak modül — bundle gerekçesi kancanın başlık yorumunda).
import { useBekleyenSayaclar } from '../../hooks/use-bekleyen-sayaclar';
import { cn } from '../../lib/cn';
import { URUN_ADI, URUN_ALT_BASLIK } from '../../lib/brand';
import { Logo } from '../brand/Logo';

// docs/superpowers/specs/2026-08-04-ilkadim-tasarim-donusu-design.md §0.3 —
// İlkadım'ın koyu, header'lı, iki katmanlı (portal + açılır-kapanır kategori)
// menüsüne dönüş. Aşama 4'ten beri var olan açık-zemin/düz-liste tasarım
// TAMAMEN terk edildi — bu bir token-swap DEĞİL, bileşenin baştan yazımıdır.
//
// KORUNAN dış sözleşme (topbar.tsx'in mobil Sheet kullanımı KIRILMAZ):
// `SidebarProps` (className/onNavigate/...HTMLAttributes) AYNI kaldı; her
// gerçek nav linkine tıklamada `onNavigate` çağrılır (Sheet'i kapatmak için).
//
// MENÜ AĞACI (G15 Görev 1; Y4-9b) — nav-items.ts TEK yönetici ağacını
// (`YONETICI_PORTAL_OGELERI` + `YONETICI_KATEGORILER`) dışa verir; öğretmen
// ve muhasebe ağaçları Y4-9b'de kalktı. Aşağıdaki `portalOgeleri`/
// `kategoriler`, `navAgaciSec`in (nav-aktiflik.ts) kurduğu bu ağaçtır
// (Y5-5: rol ve izin sorulmaz).
//
// Rozet (SidebarBadge) — HARİTA yaklaşımı. `NavItem` tipi DEĞİŞMEZ (nav-items.ts'e `badge`/`rozet` alanı
// EKLENMEZ) — Sidebar `item.to` → rozet sayısı haritasını (rozetYollari, aşağıda `Sidebar` içinde)
// KENDİSİ kurar ve `KategoriNavItem`'a yalnız bir `rozet?: number` prop'u olarak geçirir.
// G113 T7 — Yoklama ← mazeret + uyarı (Aidatlar ← dekont rozeti Y4-4'te dekont onay kuyruğuyla birlikte kalktı).
// Sayılar `useBekleyenSayaclar` kancasından (zil ile AYNI sorgu) gelir; süregelen sayaçlar (eksik evrak,
// geciken fatura, bayat rıza) haritaya GİRMEZ. Y4-9a — veli portalının okunmamış mesaj ve bülten rozetleri
// (üst blok öğeleri için ayrı iki sorgu) veli portalıyla birlikte kalktı.
const KAPALI_ANAHTARI = 'anaokulu_kapali_kategoriler';

// G17 T38 — components/ui/ genelindeki odak halkası deseni kenar çubuğuna da
// uygulandı; renk natural-accent DEĞİL sidebar-foreground: açık temada halka
// parlak yeşil zemin üstünde durur, accent yeşili orada görünmez (1.1:1),
// beyaz ise 3.37:1 (marka tavanı) verir.
const ODAK_HALKASI =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sidebar-foreground';
// G28 Adım 3 Kalem 2 — dokunma hedefi ≥44px: min-h-touch … lg:min-h-0 kalıbı
// KATEGORI_ITEM_BASE'den (aşağıda) birebir taklit edildi.
const PORTAL_ITEM_BASE =
  'flex min-h-touch w-full items-center gap-3 rounded-xl px-3 py-2.5 text-caption font-semibold transition-colors lg:min-h-0 ' +
  ODAK_HALKASI;
const KATEGORI_ITEM_BASE =
  'flex min-h-touch w-full items-center gap-2.5 rounded-lg px-3 py-2 text-caption font-semibold transition-colors lg:min-h-0 ' +
  ODAK_HALKASI;
// Aşama 16 Dalga 0.5 EK (Görev 8, kaynak 4ff0a4c) — canlı İlkadım'da üst
// blok (portal) ve kategori öğelerinin pasif renkleri eskiden FARKLIYDI
// (portal /80, kategori /70 + ayrı /5 hover). G17 T17 bu kademeleri /95-/90'a
// çekmişti ("tam beyaz bile bu zeminde 3.37:1" öncülüyle) — REVİZYON G30
// Faz 2 (§4.1): o öncül artık GEÇERSİZ (sidebar K1-istisna a ile `--color-
// sidebar` token'ı koyulaştı, beyaz metin ARTIK 4.60:1 — AA). Ölçüm: eski /95=4.31, /90=4.04
// hâlâ AA-ALTI; SOLID beyaz=4.60 AA. Bu yüzden opaklık kademesi TAMAMEN
// TERK EDİLDİ — nav etiketleri (portal VE kategori, ayrım YOK) solid
// `text-sidebar-foreground`. Portal/kategori ayrımı artık RENK DEĞİL ZEMİN
// ile kurulur: pasif=zeminsiz, hover=`bg-sidebar-hover` (tek kademe, eski
// portal/10 + kategori/5 ikili hover'ı TERK EDİLDİ), aktif=`bg-sidebar-
// item-active` (KategoriNavItem de PortalNavItem'la AYNI zemine kavuştu —
// aşağıda). Bilinçli sapma: rapora "iki kademeli saydamlık ayrımının
// kalkması" olarak işlenir.
const PORTAL_PASIF_ITEM = 'text-sidebar-foreground hover:bg-sidebar-hover';
const PASIF_ITEM = 'text-sidebar-foreground hover:bg-sidebar-hover';

// G113 T2 (K-G113-2, P16 KP02) — aktif öğenin zemini kenar çubuğundan yalnız RENKLE ayrışıyordu
// (1,26:1); renk tek başına ayırt etmez. Aktif öğe ayrıca 3 px sol çubuk taşır: sidebar-foreground,
// kenar çubuğuna karşı 4,60:1 (≥ 3:1 arayüz eşiği). Mevcut `aria-current="page"` aynen; görünüm
// başka değişmez. `w-0.75` Tailwind v4 aralık birimidir (0,75 × 4 px = 3 px), rastgele değer değil.
const AKTIF_CUBUK =
  'relative before:absolute before:inset-y-1 before:left-0 before:w-0.75 before:rounded-r before:bg-sidebar-foreground';

// G15 Görev 3 — aktiflik eşleşmesi artık NavLink'in KENDİ hesabına (yalnız
// pathname, `?search`/`#hash` YOK sayılır) bırakılmaz: `?sekme=`/`#çıpa`
// taşıyan o tarihteki öğretmen/veli öğeleri bu yüzden hepsi birden "aktif" görünüyordu
// (task-1-report.md not 7/8 — bilerek Görev 3'e devredilmiş ara durum).
// `ogeAktifMi` NavLink'in AYNI `end` önek algoritmasını (kaynak: react-router
// NavLink — `pathname === to || (!end && pathname.startsWith(to) && ...)`)
// KENDİ taşır, ayrıca search/hash'i de karşılaştırır; search/hash TAŞIMAYAN
// bir "ana" öğe (o tarihte Öğretmen Odası/Anasayfa) aynı pathname'i paylaşan bir
// kardeş öğe search/hash'iyle eşleşince PASİF kalır. `NavItem` tipi
// DEĞİŞMEDİ — rozet haritasıyla (ROZET_YOLLARI) AYNI "Sidebar kendi haritasını
// kurar" ilkesi.
// G30 Faz 2 (K4) — `hedefParcala`/`ogeAktifMi` BURADAN `./nav-aktiflik.ts`
// paylaşılan modülüne TAŞINDI (topbar.tsx'in görsel başlığı AYNI mantığı
// tüketir, dosya-içi kopya ÇIKARILMADI) — davranış BİREBİR korunur, yalnız
// import edilir.

function PortalNavItem({
  item,
  onNavigate,
  aktif,
}: {
  item: NavItem;
  onNavigate?: () => void;
  /** `ogeAktifMi` ile ÖNCEDEN hesaplanır (Sidebar) — NavLink'in KENDİ
   * pathname-yalnız hesabı YERİNE geçer. */
  aktif: boolean;
}) {
  return (
    <Link
      to={item.to}
      onClick={onNavigate}
      aria-current={aktif ? 'page' : undefined}
      className={cn(
        PORTAL_ITEM_BASE,
        aktif
          ? 'bg-sidebar-item-active text-sidebar-foreground shadow-md shadow-sidebar-item-active/15 ' + AKTIF_CUBUK
          : PORTAL_PASIF_ITEM,
      )}
    >
      <item.icon aria-hidden className="size-5 shrink-0" />
      {item.label}
    </Link>
  );
}

function KategoriNavItem({
  item,
  onNavigate,
  aktif,
  rozet,
}: {
  item: NavItem;
  onNavigate?: () => void;
  aktif: boolean;
  /** `get_pending_counts` sayacı (rozetYollari haritası) — Yoklama için VERİLİR.
   * `SidebarBadge` 0/negatifte zaten null döner. */
  rozet?: number;
}) {
  return (
    <Link
      to={item.to}
      onClick={onNavigate}
      aria-current={aktif ? 'page' : undefined}
      className={cn(
        KATEGORI_ITEM_BASE,
        // G30 Faz 2 (§4.3) — aktif zemin `bg-sidebar-foreground/20` (beyaz
        // üstünde 3.29:1, AA-ALTI) → `bg-sidebar-item-active` (5.79:1, AA);
        // PortalNavItem'ın aktif zeminiyle (aşağıda) ARTIK AYNI token —
        // portal/kategori aktif ayrımı da kalktı.
        aktif ? 'bg-sidebar-item-active text-sidebar-foreground shadow-xs ' + AKTIF_CUBUK : PASIF_ITEM,
      )}
    >
      <item.icon aria-hidden className="size-4 shrink-0 text-sidebar-foreground/90" />
      {item.label}
      {typeof rozet === 'number' ? <SidebarBadge sayi={rozet} /> : null}
    </Link>
  );
}

function KategoriBlok({
  kategori,
  kapali,
  onToggle,
  onNavigate,
  aktiflikHaritasi,
  rozetYollari,
}: {
  kategori: NavKategori;
  kapali: boolean;
  onToggle: () => void;
  onNavigate?: () => void;
  aktiflikHaritasi: Map<string, boolean>;
  /** `item.to` → rozet sayısı (Sidebar'ın kurduğu harita); haritada olmayan öğe rozet almaz. */
  rozetYollari: Record<string, number>;
}) {
  return (
    // G30 Faz 2 (§4.5) — ayraç `/5` → `/20` (v2 `--sbline` .22 hizası, tek
    // değere birleşti — aşağıdaki header/footer/DEV-separator ayraçlarıyla
    // AYNI token).
    <div className="space-y-1 border-t border-sidebar-foreground/20 pt-3 first:border-none first:pt-0">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={!kapali}
        className={cn(
          // G30 Faz 2 (§4.1/§4.6) — kategori başlığı da bir nav etiketi:
          // solid `text-sidebar-foreground` (opaklık kademesi terk edildi,
          // gerekçe PORTAL_PASIF_ITEM/PASIF_ITEM yorumunda).
          'flex min-h-touch w-full items-center justify-between rounded-lg px-2.5 py-1 text-caption font-semibold uppercase text-sidebar-foreground transition-colors lg:min-h-0',
          ODAK_HALKASI,
        )}
      >
        {kategori.baslik}
        <ChevronDown
          aria-hidden
          className={cn('size-3 shrink-0 transition-transform duration-200', kapali && '-rotate-90')}
        />
      </button>
      {kapali ? null : (
        <ul className="flex flex-col gap-1">
          {kategori.items.map((item) => (
            <li key={item.to}>
              <KategoriNavItem
                item={item}
                onNavigate={onNavigate}
                aktif={aktiflikHaritasi.get(item.to) ?? false}
                rozet={rozetYollari[item.to]}
              />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export interface SidebarProps extends React.HTMLAttributes<HTMLElement> {
  /** Mobil Sheet içine gömülü kullanımda GERÇEK bir nav linkine tıklanınca
   * çağrılır (ör. Sheet'i kapatmak için) — Radix Dialog içeriğindeki sıradan
   * linkler dialog'u KENDİLİĞİNDEN kapatmıyor. Kategori aç/kapa düğmesinde
   * ÇAĞRILMAZ (navigasyon değil). Masaüstü kullanımında verilmez. */
  onNavigate?: () => void;
}

/** AppShell'in TooltipProvider'ı altında kullanılmalı (kalıp korunur — başka
 * bileşenler tooltip context'ine güveniyor olabilir). */
export const Sidebar = forwardRef<HTMLElement, SidebarProps>(
  ({ className, onNavigate, ...props }, ref) => {
    const { organization } = useOrganization();
    const { session } = useSession();
    const { fullName } = useProfile();

    const okulAdi = organization?.organization.name || URUN_ADI;
    const logoUrl = organization?.organization.logoUrl ?? null;

    // G113 T7 — menü öğesi rozetleri `get_pending_counts` sayaçlarından (zil ile AYNI sorgu; kanca yaprak
    // modüldür). Eski `/attendance/alerts` rozeti (ayrı bekleyen uyarı sorgusu) kalktı: devamsızlık uyarıları
    // artık Yoklama grubunun sekmesidir ve sayısı Yoklama rozetine (mazeret + uyarı) dahildir.
    const bekleyenSayaclar = useBekleyenSayaclar();

    const rozetYollari = useMemo(() => {
      const harita: Record<string, number> = {};
      // Y4-6 — öğretmenin okunmamış mesaj rozeti Öğretmen Odası öğesiyle birlikte kalktı; Y4-9a — veli rozetleri
      // veli portalıyla birlikte kalktı.
      // G113 T7 — harita `item.to`yu anahtar alır, yalnız ağaçta bulunan öğeler okur. Süregelen sayaçlar
      // (eksik_evrak, geciken_fatura, bayat_riza) BİLEREK haritada yok.
      harita['/attendance'] = (bekleyenSayaclar?.mazeret ?? 0) + (bekleyenSayaclar?.uyari ?? 0);
      return harita;
    }, [bekleyenSayaclar]);

    const rawName = fullName || session?.user.email || '';
    const displayName = rawName || 'Kullanıcı';
    // NOT: topbar.tsx'teki `basHarfler` (ad-soyad → iki baş harf) buradan
    // İTHAL EDİLMEZ, KOPYALANMAZ da — footer kartı küçük (size="sm") tek
    // harfle yeterli, ayrı ve daha basit bir türetim.
    const baslangicHarfi = (displayName.trim().charAt(0) || 'K').toUpperCase();

    const [kapaliIdler, setKapaliIdler] = useState<string[]>(() => {
      try {
        const kayit = localStorage.getItem(KAPALI_ANAHTARI);
        const cozulen: unknown = kayit ? JSON.parse(kayit) : [];
        return Array.isArray(cozulen) ? cozulen.filter((x): x is string => typeof x === 'string') : [];
      } catch {
        return [];
      }
    });

    function kategoriDegistir(id: string) {
      setKapaliIdler((onceki) => {
        const sonraki = onceki.includes(id) ? onceki.filter((x) => x !== id) : [...onceki, id];
        try {
          localStorage.setItem(KAPALI_ANAHTARI, JSON.stringify(sonraki));
        } catch {
          // Yazılamazsa yalnız bu oturumda geçerli olur.
        }
        return sonraki;
      });
    }

    // G15 Görev 1 — TEK yönetici ağacı (nav-items.ts başlık yorumu).
    // G30 Faz 2 (K4) — seçim mantığı `./nav-aktiflik.ts`'teki `navAgaciSec`e
    // TAŞINDI (topbar.tsx AYNI fonksiyonu K4 görsel başlığı için tüketir) —
    // davranış BİREBİR korunur.
    const { portalOgeleri, kategoriler } = navAgaciSec();

    // G15 Görev 3 — aktiflik haritası: TÜM görünür öğeler (üst blok +
    // kategoriler) tek seferde düzleştirilir, her biri için `ogeAktifMi`
    // hesaplanır. `to` değeri her öğede TEKİL olduğundan (katalogda mükerrer
    // tanım yasağı, nav-items.ts başlık yorumu) Map anahtarı güvenle `item.to`.
    const location = useLocation();
    const tumOgeler = useMemo(
      () => tumOgeleriDuzlestir({ portalOgeleri, kategoriler }),
      [portalOgeleri, kategoriler],
    );
    const aktiflikHaritasi = useMemo(() => {
      const harita = new Map<string, boolean>();
      for (const item of tumOgeler) {
        harita.set(item.to, ogeAktifMi(item, tumOgeler, location));
      }
      return harita;
      // eslint kuralı yok (proje react-hooks eklentisi taşımıyor) — `location`
      // her navigasyonda YENİ bir nesne olduğundan tek başına yeterli.
    }, [tumOgeler, location]);

    // G52 (2026-09-05, kullanıcı kararı) — sol panel giriş ekranının sol marka
    // paneliyle AYNI doku ailesine geçti: iki radyal marka lekesi + grain +
    // yaprak deseni + sağ-altta küçültülmüş dekoratif filiz.
    // G52 düzeltme turu 1 (Seçenek B, kullanıcı kararı 2026-09-05) — açık
    // temada giriş ekranının BEYAZ katmanları sidebar zeminini açıp menü metnini AA
    // altına (en kötü 3.68:1) düşürüyordu; bu yüzden sidebar'lar o
    // dokuyu DEĞİL, app.css'teki AA-güvenli kardeş utility'yi kullanır
    // (açık temada mürekkep tonlu yaprak + grain ve YARIM güçte ışıma → en
    // kötü 4.54:1). Y7-7 — giriş ekranı ve onun doku utility'si kalktı; `marka-doku-yan` kalır.
    // Doku YALNIZ background-image EKLER: `bg-sidebar` zemini, menü öğesi
    // sınıfları, aktif/hover zeminleri, rozetler, ayraçlar ve `w-64`
    // genişliği DEĞİŞMEDİ.
    return (
      <nav
        ref={ref}
        aria-label={LAYOUT_METIN.menu.anaMenu}
        data-print-hidden
        className={cn(
          'marka-doku-yan relative flex h-full w-64 flex-col justify-between overflow-hidden bg-sidebar text-sidebar-foreground',
          className,
        )}
        {...props}
      >
        {/* G52 (2026-09-05, kullanıcı kararı) — giriş ekranının sol panelindeki dev
            dekoratif filizin sidebar ölçeği (emsal: Y7-7'de silinen giriş ekranının
            `MarkaPaneli`'ndeki dev filiz — orada -right-20 / -bottom-16 / opacity-15 + size 440).
            `Logo` içsel olarak role="img" + aria-label taşıdığından gizleme
            DIŞ sarmalayıcıda yapılır (bkz. components/brand/Logo.tsx).
            Filiz nav'ın İLK çocuğu; içerik blokları `relative` ile ÜSTÜNDE
            boyanır, nav'ın `overflow-hidden`'ı taşan kısmı kırpar.
            G52 düzeltme turu 1 — opaklık ARTIK bileşende değil, app.css'teki
            kardeş filiz utility'sinde: açık temada siyah siluet (zemini
            koyulaştırır, alt bloktaki kullanıcı kartı metnini AÇMAZ), koyu
            temada renkli logo. */}
        <div
          aria-hidden
          className="filiz-yan pointer-events-none absolute -right-16 -bottom-12 -rotate-6"
        >
          <Logo size={260} />
        </div>

        {/* G30 Faz 2 (§4.5) — ayraç `/15` → `/20` (v2 --sbline .22 hizası). */}
        <div className="relative flex items-center gap-3 border-b border-sidebar-foreground/20 p-6">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-natural-surface-raised p-0.5">
            {logoUrl ? (
              <img src={logoUrl} alt="" className="size-full rounded-full object-cover" />
            ) : (
              // G13 — okulun kendi logosu yoksa marka logosu (kullanıcı tasarımı)
              <Logo size={28} />
            )}
          </span>
          <div className="min-w-0">
            {/* G13 — header artık okul adı değil ürün markasını taşır (kart:
                ana satır ürün adı, alt satır alt başlık; lib/brand.ts tek
                kaynak). Okul adı footer telif bloğunda (`telif.mudurluk`)
                görünmeye devam eder.
                G28 Adım 3 Kalem 1 — REVİZYON: `<h1>` → `<p>`; belge başlık
                hiyerarşisinde seviye-1 başlık SAYFAYA aittir (PageHeader),
                kabuğun marka satırına değil — eskiden her sayfada iki `<h1>`
                doğuyordu. */}
            <p className="truncate text-caption font-semibold uppercase tracking-widest">{URUN_ADI}</p>
            {/* G30 Faz 2 düzeltme turu (KÜÇÜK-1) — `/70` (3.06:1, AA-altı)
                solid `text-sidebar-foreground`e çekildi: giriş ekranının (Y7-7'de silindi) sol
                panelindeki BİREBİR AYNI marka alt başlığı Faz 1 düzeltme
                turunda zaten solid yapılmıştı (ÖNEMLİ-2) — K1-istisna (a)
                kararının (sidebar `--color-sidebar` token'ı → 4.60:1 AA)
                doğal devamı, iki ekran arasında tutarlılık. */}
            <p className="mt-0.5 truncate font-mono text-caption text-sidebar-foreground">
              {URUN_ALT_BASLIK}
            </p>
          </div>
        </div>

        <div className="relative flex-1 space-y-3 overflow-y-auto p-4">
          <ul className="flex flex-col gap-1">
            {portalOgeleri.map((item) => (
              <li key={item.to}>
                <PortalNavItem
                  item={item}
                  onNavigate={onNavigate}
                  aktif={aktiflikHaritasi.get(item.to) ?? false}
                />
              </li>
            ))}
          </ul>

          {kategoriler.map((kategori) => (
            <KategoriBlok
              key={kategori.id}
              kategori={kategori}
              kapali={kapaliIdler.includes(kategori.id)}
              onToggle={() => kategoriDegistir(kategori.id)}
              onNavigate={onNavigate}
              aktiflikHaritasi={aktiflikHaritasi}
              rozetYollari={rozetYollari}
            />
          ))}

          {/* Yalnız geliştirmede — /dev/showcase gerçek (ayrı, top-level) bir
              rota olduğundan burada gerçek <Link> kullanılır (teknik-mimari.md
              §9.5). Prod build'de import.meta.env.DEV=false → gizli. */}
          {import.meta.env.DEV ? (
            <div className="flex flex-col gap-1 pt-2">
              {/* G30 Faz 2 (§4.5) — ayraç `/15` → `/20`. */}
              <Separator className="bg-sidebar-foreground/20" />
              <Link
                to="/dev/showcase"
                onClick={onNavigate}
                className={cn(
                  // G28 Adım 3 Kalem 2 — odak halkası eklendi (ODAK_HALKASI,
                  // natural-accent DEĞİL — zemin sidebar, halka sidebar-foreground).
                  'mt-2 flex min-h-touch items-center gap-3 rounded-lg px-3 py-2 text-caption font-semibold lg:min-h-0',
                  ODAK_HALKASI,
                  PASIF_ITEM,
                )}
              >
                <FlaskConical aria-hidden className="size-4 shrink-0" />
                Showcase (dev)
              </Link>
            </div>
          ) : null}
        </div>

        {/* G30 Faz 2 (§4.5) — ayraç `/15` → `/20`. */}
        <div className="relative space-y-3 border-t border-sidebar-foreground/20 p-4">
          {/* G113 T2 (K-G113-2, P16 KP01) — profil kartı plakası şeffaf beyaz katman (4,23:1) yerine
              aktif öğe plakası (5,79:1); kenarlık aynen. */}
          <div className="flex items-center gap-3 rounded-xl border border-sidebar-foreground/10 bg-sidebar-item-active p-3">
            <Avatar alt={displayName} fallback={baslangicHarfi} size="sm" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-caption font-semibold text-sidebar-foreground">{displayName}</p>
            </div>
          </div>
          <ThemeToggle />
          {/* Aşama 16 Dalga 0.5 Görev 5 — İlkadım footer telif bloğu:
              okul müdürlüğü / portal adı / yıl. `telif.portal` anahtarı
              yalnız BURADA (footer'da) kullanılır; G15 Görev 4'ten beri
              DEĞERİ header'daki `URUN_ALT_BASLIK` ile bilerek aynı metni
              taşır (03 rapor Bulgu #4 — tek ürün adı standardı).
              G30 Faz 2 düzeltme turu (KÜÇÜK-1) — sarmalayıcının `/60`
              (2.64:1, AA-altı) rengi solid `text-sidebar-foreground`e
              çekildi (`telif.portal`/`telif.yil` bu sarmalayıcıdan miras
              alır; `telif.mudurluk` zaten kendi satırında solid'ti) —
              header alt başlığıyla AYNI gerekçe (yukarıdaki KÜÇÜK-1 notu). */}
          <div className="space-y-0.5 text-caption text-sidebar-foreground">
            {/* G30 Faz 2 (§4.7) — okul adı artık `line-clamp-2` (`truncate`
                DEĞİL) + `font-display` (Nunito): uzun okul adları tek satırda
                kırpılmak yerine iki satıra sarar. Header'ın "marka `<p>`,
                h1 DEĞİL" kararı (yukarıdaki yorum) BURAYI etkilemez — bu
                ayrı, footer'daki telif satırı. */}
            <p className="line-clamp-2 font-display font-semibold text-sidebar-foreground">
              {LAYOUT_METIN.telif.mudurluk(okulAdi)}
            </p>
            <p>{LAYOUT_METIN.telif.portal}</p>
            <p>{LAYOUT_METIN.telif.yil}</p>
          </div>
        </div>
      </nav>
    );
  },
);
Sidebar.displayName = 'Sidebar';
