// G15 (bilgi mimarisi, Görev 1) — sidebar menüsü RA (bilgi mimarisi) dokümanının onayladığı ağaca göre
// kurulur. Y4-9b (F3) — uygulamaya yalnız kurucu ve yönetici girer (Y5-5b'de yönlendiricideki rol kapısı kalktı):
// öğretmen ve muhasebe ağaçları kalktı (veli ağacı Y4-9a'da), TEK yönetici ağacı kaldı. Öğe tanımı TEK
// yerde (aşağıdaki sabitler); ağaç bu nesnelerden inşa edilir. Y5-5 — öğeler izin alanı taşımaz: ağaç rol ve
// izin sormadan kurulur (nav-aktiflik.ts `navAgaciSec`).
import {
  LayoutDashboard, GraduationCap, Users, Inbox, FileText, HeartPulse,
  ClipboardCheck, NotebookPen, Wallet, BarChart3, UserCog,
  Bus, Megaphone, CalendarDays, Settings,
  CircleHelp, PhoneCall,
  Image, type LucideIcon,
} from 'lucide-react';
// G87 Dalga B — BarChart3 GELIR_GIDER öğesiyle paylaşılır; G113 T7'den beri RAPORLAR
// öğesi (aşağıda) de AYNI ikonu kullanır, yeni bir import SATIRI GEREKMEZ.
import { NAV_METIN } from './messages';
// YALNIZ tip: sekme-katalogu.ts bu dosyadan `NavItem` tipini ithal eder; değer ithali çalışma
// zamanında döngü kurardı. `grup` taşıyan öğenin `to`sunu çözen mantık nav-aktiflik.ts'tedir.
import type { SekmeGrubu } from './sekme-katalogu';

export interface NavItem {
  label: string;
  to: string;
  icon: LucideIcon;
  /** NavLink `end` — verilmezse tam eşleşme (true). */
  end?: boolean;
  /**
   * Grup aktifliği için ek yol önekleri (G113 T7): konum bu öneklerden birinin altındaysa öğe `end:false`
   * mantığıyla aktif sayılır (`/lottery/results` → Kayıt ve Kura). Önek tam eşleşir ya da ardından `/` gelir.
   */
  ekYollar?: string[];
  /**
   * Grup sayfası öğesi (G113 T7): `navAgaciSec`, öğenin `to`sunu bu grubun ilk sekmesine çözer
   * (sekme-katalogu.ts).
   */
  grup?: SekmeGrubu;
}

export interface NavKategori {
  id: string;
  baslik: string;
  items: NavItem[];
}

// ─── Öğe kataloğu (TEK tanım — ağaçlar bu nesneleri REFERANSLA kullanır) ───

const GENEL_DURUM: NavItem = { label: NAV_METIN.oge.genelDurum, to: '/', icon: LayoutDashboard };
// G96-D2 — eski yönetici-yalnız yardımcı öğe YARDIM'a dönüştü: `izin` alanı YOK (kabul ölçütü —
// nav-items-ozet.test.ts).
const YARDIM: NavItem = { label: NAV_METIN.oge.yardimMerkezi, to: '/help', icon: CircleHelp };

// Öğrenci takibi.
// G113 T7 (K-G113-11): `Yoklama`/`Aidatlar` yeniden `end:false` taşır. G15'te bu bayrak kalkmıştı çünkü
// Yoklama Geçmişi ve Aidat Planları KENDİ menü öğesine kavuşmuş, önek eşleşmesi iki öğeyi aynı anda aktif
// gösterecekti; ikisi de menüden düştü (grubun sekmesi oldu), çakışma kaynağı kalmadı. Artık alt adresler
// (/attendance/history, /fees/plans …) grup öğesini aktif tutar.
// `grup`: öğenin `to`su grubun ilk sekmesine çözülür (nav-aktiflik.ts `navAgaciSec`).
const YOKLAMA: NavItem = {
  label: NAV_METIN.oge.yoklama,
  to: '/attendance',
  icon: ClipboardCheck,
  end: false,
  grup: 'yoklama',
};
const GUNLUK_RAPOR: NavItem = { label: NAV_METIN.oge.gunlukRapor, to: '/reports/new', icon: NotebookPen };
const OGRENCILER: NavItem = { label: NAV_METIN.oge.ogrenciler, to: '/children', icon: Users, end: false };
const SINIFLAR: NavItem = { label: NAV_METIN.oge.siniflar, to: '/classes', icon: GraduationCap, end: false };
const SAGLIK: NavItem = { label: NAV_METIN.oge.saglik, to: '/health', icon: HeartPulse };
const EVRAK: NavItem = { label: NAV_METIN.oge.evrak, to: '/documents', icon: FileText };
// G113 T7 (K-G113-11): Yoklama Geçmişi ve Devamsızlık Uyarıları menü öğesi olmaktan çıktı; ikisi Yoklama
// grubunun sekmesidir (sekme-katalogu.ts `SEKME_GRUPLARI.yoklama`).

// Y4-6 — Öğretmen Odası dağıtıldı: Günlük Akış (`/daily-flow`) ve Galeri (`/gallery`) kendi sayfalarıdır;
// Öğretmen Odası'nın eski adresleri yönlenir (docs/route-redirects.md). Y4-9b — öğretmen ağacının ayrı
// Galeri / Günlük Akış öğeleri ağaçla birlikte kalktı.
const GALERI_YONETICI: NavItem = { label: NAV_METIN.oge.galeri, to: '/gallery', icon: Image };
const GUNLUK_AKIS_YONETICI: NavItem = {
  label: NAV_METIN.oge.gunlukAkis,
  to: '/daily-flow',
  icon: NotebookPen,
};

// İletişim — yönetici ağacında Mesajlar öğesi yok (Y4-8, F2; Y4-9a'dan beri `/messages` Görüşme Notları'na
// yönlenir).
const DUYURULAR: NavItem = { label: NAV_METIN.oge.duyurular, to: '/announcements', icon: Megaphone, end: false };
const TAKVIM: NavItem = { label: NAV_METIN.oge.takvim, to: '/calendar', icon: CalendarDays };
// Y4-2 — /meeting-notes (Görüşme Notları).
const GORUSME_NOTLARI: NavItem = {
  label: NAV_METIN.oge.gorusmeNotlari,
  to: '/meeting-notes',
  icon: PhoneCall,
};

// Muhasebe — 2 öğe (aşağıda MUHASEBE_KATEGORI nesnesinde).
// G113 T7 (K-G113-11): Hatırlatmalar, Aidat Planları ve Dekont Onayları menüden düştü; Aidatlar grubunun
// sekmeleridir (Faturalar · Planlar · Hatırlatmalar, sekme-katalogu.ts; Dekont onayları sekmesi Y4-4'te kalktı). Aidatlar öğesi
// `/reminders` önekini ek yol olarak taşır: /fees önekinin altında olmayan Hatırlatmalar sekmesi de öğeyi aktif tutar.
const AIDATLAR: NavItem = {
  label: NAV_METIN.oge.aidatlar,
  to: '/fees',
  icon: Wallet,
  end: false,
  ekYollar: ['/reminders'],
  grup: 'aidatlar',
};
const GELIR_GIDER: NavItem = { label: NAV_METIN.oge.gelirGider, to: '/finance/analytics', icon: BarChart3 };

// Personel & Servis.
// G113 T7 (K-G113-11): Personel ve İzinler tek "Personel" grubu öğesidir; öğe /staff'a açılır (İzinler `/leave`
// ek yoludur).
const PERSONEL: NavItem = {
  label: NAV_METIN.oge.personel,
  to: '/staff',
  icon: UserCog,
  end: false,
  ekYollar: ['/leave'],
  grup: 'personel',
};
const SERVIS: NavItem = { label: NAV_METIN.oge.servis, to: '/transport', icon: Bus };

// Kayıt ve Kura — yalnız yönetici (G113 T7, K-G113-11). Başvurular, Kura, Sonuçlar ve Şube dağıtımı
// bu grubun sekmeleridir (sekme-katalogu.ts `SEKME_GRUPLARI.kayitKura`). `/lottery` ve `/branches` ek yoldur:
// Sonuçlar, Kura ve Şube dağıtımı sayfalarında öğe aktif kalır.
const KAYIT_VE_KURA: NavItem = {
  label: NAV_METIN.oge.kayitVeKura,
  to: '/lottery/applications',
  icon: Inbox,
  end: false,
  ekYollar: ['/lottery', '/branches'],
  grup: 'kayitKura',
};
// G68-C2 — /guardians (Veliler ekranı).
const VELILER: NavItem = { label: NAV_METIN.oge.veliler, to: '/guardians', icon: Users };

// Ayarlar — G16 (07 raporu §3): eski DÖRT ayar öğesi (Sistem Ayarları /
// Hesaplar & Davetler / KVKK & Onaylar; o tarihte Abonelik de vardı) TEK "Ayarlar" öğesine
// indirildi; G55 ile beş grup rotası (/settings/<grup>), bölüm listesi
// SettingsShell içinde (SettingsTabs G55 Dalga 2'de SİLİNDİ). `/settings`
// index rotası ilk sekmeye yönlendirir (routes/settings/index.tsx);
// `end: false` tüm /settings/* alt rotalarında öğeyi aktif tutar.
const AYARLAR: NavItem = {
  label: NAV_METIN.oge.ayarlar,
  to: '/settings',
  icon: Settings,
  end: false,
};

// Raporlar — yalnız yönetici (G113 T7, K-G113-11). G30 Faz 6 (K3: Rol Özet Raporları, `summaries.view`) ve
// G87 Dalga B (analitik raporlar, `analytics.view`) birleşti: Analitik ve iki özet raporu bu grubun
// sekmeleridir (sekme-katalogu.ts `SEKME_GRUPLARI.raporlar`). `/ozet` ek yoldur: /ozet/ogretmen ve /ozet/veli'de
// öğe aktif kalır.
const RAPORLAR: NavItem = {
  label: NAV_METIN.oge.raporlar,
  to: '/reports/analytics',
  icon: BarChart3,
  end: false,
  ekYollar: ['/ozet'],
  grup: 'raporlar',
};

// ─── Muhasebe kategorisi ─────────────────────────────────────────────────
const MUHASEBE_KATEGORI: NavKategori = {
  id: 'muhasebe',
  baslik: NAV_METIN.kategori.muhasebe,
  items: [AIDATLAR, GELIR_GIDER],
};

// ─── Yönetici (owner + admin) ───────────────────────────────────────────
// G113 T7 (K-G113-11): 32 → 21 öğe (Y3-3: ön kayıt öğesi söküldü, eski sayı 31). Üst blok 2 + Öğrenci Takibi 7 +
// İletişim 4 + Muhasebe 2 + Personel & Servis 3 + Yönetim 3. Menüden düşen 12 öğenin sayfaları grup öğelerinin
// sekmeleridir (Yoklama, Aidatlar, Personel,
// Kayıt ve Kura, Raporlar — sekme-katalogu.ts); eski "Kayıt", "Okul Yönetimi" ve "Raporlar" kategorileri tek
// "Yönetim" kategorisine birleşti (son kategori).
// Y4-2 — İletişim'e Görüşme Notları eklendi: 21 → 22 öğe (İletişim 4 → 5).
// Y4-6 — Öğretmen Odası (Personel & Servis) kalktı, Galeri (İletişim) eklendi: 22 öğe (İletişim 5 → 6,
// Personel & Servis 3 → 2).
// Y4-8 (F2) — Mesajlar çıktı: 22 → 21 öğe (İletişim 6 → 5).
export const YONETICI_PORTAL_OGELERI: NavItem[] = [GENEL_DURUM, YARDIM];

export const YONETICI_KATEGORILER: NavKategori[] = [
  {
    id: 'ogrenci-takibi',
    baslik: NAV_METIN.kategori.ogrenciTakibi,
    // G68-C2 — VELILER, OGRENCILER'in HEMEN ARKASINDA (nav-items-ozet.test.ts).
    items: [YOKLAMA, GUNLUK_RAPOR, OGRENCILER, VELILER, SINIFLAR, SAGLIK, EVRAK],
  },
  {
    id: 'iletisim',
    baslik: NAV_METIN.kategori.iletisim,
    // Y4-8 (F2) — tasarım §5 sırası: Duyurular · Günlük Akış · Görüşme Notları · Galeri · Takvim.
    items: [DUYURULAR, GUNLUK_AKIS_YONETICI, GORUSME_NOTLARI, GALERI_YONETICI, TAKVIM],
  },
  MUHASEBE_KATEGORI,
  {
    id: 'personel-servis',
    baslik: NAV_METIN.kategori.personelServis,
    items: [PERSONEL, SERVIS],
  },
  {
    id: 'yonetim',
    baslik: NAV_METIN.kategori.yonetim,
    items: [KAYIT_VE_KURA, RAPORLAR, AYARLAR],
  },
];

// ─── Öğretmen, muhasebe, veli ────────────────────────────────────────────
// Y4-9a (F2) — veli portalı ve onun 13 öğelik düz listesi kalktı. Y4-9b (F3) — öğretmen (14 öğe) ve
// muhasebe (5 öğe) ağaçları kalktı; bu hesap türleri Y5'te kalktı. `navAgaciSec` rol sormaz, her oturuma
// yönetici ağacını döner.
