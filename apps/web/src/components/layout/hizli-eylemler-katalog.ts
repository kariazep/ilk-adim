// components/layout/hizli-eylemler-katalog.ts — G84-A/1 (plan
// docs/superpowers/plans/2026-09-22-g84-komut-kutusu-genisletme.md §0 K1,
// Arayüzler); G111'de ROL BAZLI yeniden kuruldu (plan
// docs/superpowers/plans/2026-10-17-g111-yeni-menusu.md T4, spec
// docs/superpowers/specs/2026-10-17-g111-yeni-menusu-design.md §5.2).
//
// TEK katalog, iki tüketici: `QuickActions` (topbar "Yeni" menüsü) VE
// `komut-kutusu.tsx`'in "Hızlı eylemler" bölümü (⌘K/Ctrl+K). Tek SIRALI dizi
// (yönetici) ve tek saf seçici `hizliEylemleriSec()` iki tüketiciyi de
// besler (`nav-items.ts` + `navAgaciSec` kalıbı). Y4-9b (F3) — öğretmen ve
// muhasebe dizileri kalktı (veli için dizi hiç yoktu); Y5-5 — seçici rol ve
// izin sormaz. Öğe tanımı TEK yerdedir (aşağıdaki 15 modül-içi sabit; Y4-2 ile
// 13 → 14, Y4-8 ile 14 → 15); dizi bu nesneleri REFERANSLA kullanır.
// React/JSX İTHAL ETMEZ (saf modül, komut-kutusu-mantik.ts İLE AYNI kural);
// özellik sözlüklerini de ithal etmez — AppShell paketine çekilmesinler diye
// etiketler `LAYOUT_METIN.hizliEylem`de kopya durur, ekran metniyle eşitlik
// bekçi testte kilitlidir (D5).
//
// Y4-8 (F3) — tek yöneticili uygulamada ilaç kaydını yönetici de yazar: "İlaç
// Kaydı" yönetici dizisindedir (G111 D1'in "yalnız öğretmen" sapması kalktı).
//
// `grup` YALNIZ ayraç çizimi içindir (D3): QuickActions ardışık iki öğenin
// grup'u farklıysa ve ikisi de tanımlıysa araya `DropdownMenuSeparator`
// koyar; ekranda grup BAŞLIĞI yoktur, komut kutusu grubu yok sayar.
//
// YENİ hızlı eylem = yönetici dizisine satır + `LAYOUT_METIN.hizliEylem`
// anahtarı + bekçi testteki iddia (hizli-eylemler-katalog.test.ts).
import type { LucideIcon } from 'lucide-react';
import {
  UserPlus,
  FilePlus,
  Megaphone,
  CalendarPlus,
  Receipt,
  ReceiptText,
  UserCog,
  ClipboardCheck,
  NotebookPen,
  Newspaper,
  Camera,
  Pill,
  HandCoins,
  PhoneCall,
  CalendarOff,
} from 'lucide-react';
import { LAYOUT_METIN } from './messages';

export type HizliEylemGrubu = 'ogrenci' | 'gunluk' | 'iletisim' | 'muhasebe' | 'personel';

/** Y4-8 (F4) — "Yeni" menüsünün açılışta gösterdiği eylem sayısı; fazlası "Daha fazla" satırıyla açılır.
 * Komut kutusu bu sınırı uygulamaz (tam liste). */
export const GORUNEN_EYLEM_SAYISI = 8;

export interface HizliEylem {
  etiket: string;
  to: string;
  Ikon: LucideIcon;
  /** Yalnız ayraç çizimi için (D3); ekranda başlık YOK. */
  grup?: HizliEylemGrubu;
}

const ETIKET = LAYOUT_METIN.hizliEylem;

// ─── Öğe sabitleri (TEK tanım — diziler bu nesneleri REFERANSLA kullanır) ───
// `?ekle=` hedeflerinde parametre adı tektir, değerler yalnız '1' | 'gider' |
// 'gelir'; hedef ekranın okuyucusu formu açar ve parametreyi adresten siler
// (Takvim, Gelir-Gider, Aidatlar, Personel). "Personel Ekle" için G93-F-2:
// sayfa bu parametreyi okuyunca Sheet'i doğrudan açar. "Başvuru Ekle" dönem
// TAŞIMAZ: sihirbaz dönemi okulun cari yılından kendisi çözer. "İlaç Kaydı"
// hedefindeki `sekme` değeri Sağlık ekranının sekme kimliğidir (Y4-6).
const OGRENCI_EKLE: HizliEylem = {
  etiket: ETIKET.ogrenciEkle,
  to: '/children/new',
  Ikon: UserPlus,
  grup: 'ogrenci',
};
const BASVURU_EKLE: HizliEylem = {
  etiket: ETIKET.basvuruEkle,
  to: '/lottery/applications/yeni',
  Ikon: FilePlus,
  grup: 'ogrenci',
};
const DUYURU_EKLE: HizliEylem = {
  etiket: ETIKET.duyuruEkle,
  to: '/announcements/new',
  Ikon: Megaphone,
  grup: 'iletisim',
};
const ETKINLIK_EKLE: HizliEylem = {
  etiket: ETIKET.etkinlikEkle,
  to: '/calendar?ekle=1',
  Ikon: CalendarPlus,
  grup: 'iletisim',
};
// Y4-2 — Görüşme Notları ekleme penceresi `?yeni=1` ile açık başlar (ekranın kendi parametresi).
// Y4-8 (F3) — `gunluk` grubuna geçti.
const GORUSME_NOTU_EKLE: HizliEylem = {
  etiket: ETIKET.gorusmeNotuEkle,
  to: '/meeting-notes?yeni=1',
  Ikon: PhoneCall,
  grup: 'gunluk',
};
// Y4-8 (F5) — Mazeret Kayıtları ekranı `?ekle=1` ile "Mazeret Kaydı Ekle" penceresini açık başlatır.
const MAZERET_KAYDI_EKLE: HizliEylem = {
  etiket: ETIKET.mazeretKaydiEkle,
  to: '/attendance/excuses?ekle=1',
  Ikon: CalendarOff,
  grup: 'gunluk',
};
const GIDER_EKLE: HizliEylem = {
  etiket: ETIKET.giderEkle,
  to: '/finance/analytics?ekle=gider',
  Ikon: Receipt,
  grup: 'muhasebe',
};
const FATURA_URET: HizliEylem = {
  etiket: ETIKET.faturaUret,
  to: '/fees?ekle=1',
  Ikon: ReceiptText,
  grup: 'muhasebe',
};
const PERSONEL_EKLE: HizliEylem = {
  etiket: ETIKET.personelEkle,
  to: '/staff?ekle=1',
  Ikon: UserCog,
  grup: 'personel',
};
// Günün işleri (`gunluk`, Y4-8). Günlük Akış ikonu `Newspaper` — Günlük Rapor'un `NotebookPen`inden ayrışsın diye.
const YOKLAMA_AL: HizliEylem = {
  etiket: ETIKET.yoklamaAl,
  to: '/attendance',
  Ikon: ClipboardCheck,
  grup: 'gunluk',
};
const GUNLUK_RAPOR_EKLE: HizliEylem = {
  etiket: ETIKET.gunlukRaporEkle,
  to: '/reports/new',
  Ikon: NotebookPen,
  grup: 'gunluk',
};
const GUNLUK_AKIS: HizliEylem = {
  etiket: ETIKET.gunlukAkis,
  to: '/daily-flow',
  Ikon: Newspaper,
  grup: 'gunluk',
};
const FOTOGRAF_PAYLAS: HizliEylem = {
  etiket: ETIKET.fotografPaylas,
  to: '/gallery',
  Ikon: Camera,
  grup: 'gunluk',
};
const ILAC_KAYDI: HizliEylem = {
  etiket: ETIKET.ilacKaydi,
  to: '/health?sekme=ilac',
  Ikon: Pill,
  grup: 'gunluk',
};
const GELIR_EKLE: HizliEylem = {
  etiket: ETIKET.gelirEkle,
  to: '/finance/analytics?ekle=gelir',
  Ikon: HandCoins,
  grup: 'muhasebe',
};

// ─── Yönetici dizisi (SIRA = menüde ve komut kutusunda görünen sıra) ───

// Kurucu + yönetici (Y4-8 F3, tasarım §5): beş küme — öğrenci | günlük | iletişim |
// muhasebe | personel; menüde ilk GORUNEN_EYLEM_SAYISI kadarı görünür. "Öğrenci Ekle"
// dizinin İLK öğesi KALIR (komut kutusu Enter davranışı buna bağlı).
export const YONETICI_HIZLI_EYLEMLER: readonly HizliEylem[] = [
  OGRENCI_EKLE,
  BASVURU_EKLE,
  YOKLAMA_AL,
  GUNLUK_RAPOR_EKLE,
  GUNLUK_AKIS,
  FOTOGRAF_PAYLAS,
  ILAC_KAYDI,
  MAZERET_KAYDI_EKLE,
  GORUSME_NOTU_EKLE,
  DUYURU_EKLE,
  ETKINLIK_EKLE,
  FATURA_URET,
  GIDER_EKLE,
  GELIR_EKLE,
  PERSONEL_EKLE,
];

/** Sıralı eylem dizisinin yeni bir kopyası (Y5-5: rol ve izin sorulmaz). */
export function hizliEylemleriSec(): HizliEylem[] {
  return [...YONETICI_HIZLI_EYLEMLER];
}

// komut-kutusu-mantik.ts'teki sayfalariSuz İLE AYNI kalıp (boş/yalnız-boşluk
// sorgu → tüm öğeler; `toLocaleLowerCase('tr')` — Türkçe 'İ'→'i' duyarsızlık).
export function hizliEylemleriSuz(eylemler: readonly HizliEylem[], sorgu: string): HizliEylem[] {
  const kirpilmis = sorgu.trim();
  if (kirpilmis === '') return [...eylemler];
  const q = kirpilmis.toLocaleLowerCase('tr');
  return eylemler.filter((eylem) => eylem.etiket.toLocaleLowerCase('tr').includes(q));
}
