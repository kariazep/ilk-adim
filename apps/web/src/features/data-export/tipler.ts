import type { ExcelKolon } from '../../lib/excel';

// features/data-export/tipler.ts — G69 Dalga B Görev 1 (Sonnet-A; spec
// docs/superpowers/specs/2026-09-18-g69-veri-disa-aktarma-design.md §3, PLAN
// Dalga B "GÖREV 1 (Sonnet-A)" TİP SÖZLEŞMESİ bölümü). Bu dosya TEK doğru
// kaynaktır — Sonnet-B (`paketler.ts`/`uret.ts`) buradan YALNIZ `import type`
// ile tüketir, hiçbir değer/fonksiyon burada TANIMLANMAZ (yalnız tip/arayüz).
// Ad/alan/tip düzeyinde görev kartının "arayüzler" bölümüyle BİREBİR.

// Okul veri paketinin seçilebilir on paketi (§2b paket kataloğu tablosu
// sırasıyla) — kapalı küme, `log_organization_export` RPC'sinin kabul ettiği
// on değerle BİREBİR aynı (20260918110000_g69_veri_disa_aktarma.sql KAPI 3).
export type PaketKimligi =
  | 'ogrenciler'
  | 'veliler'
  | 'siniflar'
  | 'personel'
  | 'yoklama'
  | 'mali'
  | 'servis'
  | 'kayit_kura'
  | 'iletisim'
  | 'kvkk';

// İki hassas kutu (K3, varsayılan KAPALI) — TCKN (Veliler + Şoförler)
// ve Sağlık (roster + ilaç kayıtları).
export interface HassasSecim {
  tckn: boolean;
  saglik: boolean;
}

// Okul veri paketi ekranının seçim durumu — RPC'ye AYNI şekilde gönderilir
// (`log_organization_export` p.paketler / p.hassas).
export interface OkulPaketiSecimi {
  paketler: PaketKimligi[];
  hassas: HassasSecim;
}

// Bir Excel hücresinin alabileceği değer kümesi — `lib/excel.ts:ExcelKolon.
// deger`in döndürdüğü `string | number | Date | null`den FARKLI: burada ham
// VERİ satırının (Satir) alan değeri modellenir, Excel'e YAZILIRKEN
// `PaketTanimi.sayfalar[].kolonlar[].deger` bunu okuyup gerekirse Date'e
// çevirir (tarih sütunları ISO dizeyi burada TUTAR, uret.ts'te Date'e döner).
export type HucreDegeri = string | number | boolean | null;

// Bir tablo/sayfa satırının düzleştirilmiş (flat) hâli — PostgREST gömme
// nesneleri `ust.alt` anahtarına, gömme dizileri `', '` ile birleştirilmiş
// tek bir dizeye indirgenir (api.ts:duzlestir).
export type Satir = Record<string, HucreDegeri>;

// Bir paketin TEK bir Excel sayfasının tanımı — kaynak tablo + PostgREST
// select dizesi + sıralama sütunu + Excel kolon tanımları (Sonnet-B
// `paketler.ts`te doldurur; `okuTablo` bunu TÜKETMEZ, yalnız {tablo, select,
// sira} alanlarını okur — `kolonlar`/`ad`/`id` yalnız `uret.ts` ve ekran
// tüketir).
// `silinmisSutunu` (G69 Dalga D-1, görev kartı ADIM 4) — soft-delete kolonu
// TAŞIYAN tablolarda (ör. `deleted_at`) `okuTablo`ya iletilip `.is(sütun,
// null)` filtresiyle SİLİNMİŞ satırların pakete GİRMESİNİ engeller. Tablo
// bu kolonu TAŞIMIYORSA alan tanımsız BIRAKILIR — `okuTablo` filtreyi
// YALNIZ değer verilmişse uygular (var olmayan bir kolona `.is()` çağrısı
// PostgREST 42703 üretir).
export interface SayfaTanimi {
  id: string;
  ad: string;
  tablo: string;
  select: string;
  sira: string;
  kolonlar: ExcelKolon<Satir>[];
  silinmisSutunu?: string;
}

// Bir paketin tanımı — kimlik (PaketKimligi) + ekran etiketi + sayfaları.
export interface PaketTanimi {
  kimlik: PaketKimligi;
  etiket: string;
  sayfalar: SayfaTanimi[];
}

// Okunmuş (henüz Excel'e yazılmamış) TEK bir sayfanın satırları.
export interface SayfaVerisi {
  sayfaId: string;
  satirlar: Satir[];
}

// Seçilen tüm paketlerin okunmuş verisi — `saglik` anahtarı AYRI tutulur
// (PaketKimligi kümesinde YOK, hassas.saglik bayrağıyla eklenir).
export type PaketVerisi = Partial<Record<PaketKimligi, SayfaVerisi[]>> & { saglik?: SayfaVerisi[] };

// `export_organization_pii` RPC'sinin dönüşü — `children` anahtarı YOK,
// şemada çocuk TCKN'si (`children.national_id` kolonu) yoktur; yalnız veli
// ve şoför TCKN'leri (`guardians`, `drivers`) pakete girer.
export interface PiiVerisi {
  guardians: { id: string; national_id: string | null }[];
  drivers: { id: string; national_id: string | null }[];
}

// Personel veri paketinin dört parçası (`okuPersonelVerisi` doldurur).
export interface PersonelVerisi {
  kimlik: Satir;
  vardiya: Satir[];
  izinler: Satir[];
  sinifAtamalari: Satir[];
}

// İlerleme olayının hangi ADIMDA olduğu — on paket kimliği + 'saglik' (hassas
// sağlık okuması) + 'tckn' (PII birleştirme adımı).
export type IlerlemeAdimi = PaketKimligi | 'saglik' | 'tckn';

export interface IlerlemeOlayi {
  adim: IlerlemeAdimi;
  sayfaId?: string;
  yuzde: number;
}

// "Kapak" sayfasının üretimi için gereken özet bilgi (uret.ts tüketir).
export interface KapakBilgisi {
  okulAdi: string;
  indiren: string;
  tarih: string;
  secim: OkulPaketiSecimi;
  satirSayilari: Record<string, number>;
}

// `okuTablo`nun girdisi — 1000'lik dilimlerle (PostgREST `range`) bir tabloyu
// org süzgeciyle okur; `signal` verilirse her istek `.abortSignal(signal)`
// taşır, `onDilim` her dilimden sonra O ANA KADAR okunan TOPLAM satır
// sayısıyla çağrılır (ilerleme çubuğu için).
export interface OkuTabloArgs {
  orgId: string;
  tablo: string;
  select: string;
  sira: string;
  // Verilirse `.eq('organization_id', orgId)` sonrası `.is(silinmisSutunu,
  // null)` eklenir (soft-silinmiş satırlar dışlanır); verilmezse HİÇ
  // eklenmez (SayfaTanimi yorumu AYNEN).
  silinmisSutunu?: string;
  signal?: AbortSignal;
  onDilim?: (okunan: number) => void;
  // Y4-1 (çocuk veri paketi) — verilirse her anahtar için `.eq(sütun, değer)`
  // eklenir (tek çocuğun satırları); verilmezse sorgu DEĞİŞMEZ.
  esit?: Record<string, string>;
  // Y4-1 — verilirse PostgREST `.or(...)` süzgeci olarak eklenir (Medya
  // sayfasının "sınıf ortak ya da bu çocuğa özel" koşulu).
  veya?: string;
}

// Y4-1 — çocuk veri paketinin veri sayfalarının kimliği (Kapak hariç;
// `COCUK_SAYFALARI` sırası, paketler.ts). Y4-2: `gorusmeNotlari` eklendi, 13 → 14.
export type CocukSayfaKimligi =
  | 'ogrenci'
  | 'veliler'
  | 'yoklama'
  | 'gunlukRaporlar'
  | 'faturalar'
  | 'rizalar'
  | 'kvkkTalepleri'
  | 'gorusmeNotlari'
  | 'saglik'
  | 'ilacKayitlari'
  | 'mazeretler'
  | 'evraklar'
  | 'servis'
  | 'medya';

// Çocuk veri paketinin okunmuş hâli (`okuCocukVerisi` doldurur). `saglikRizasi`
// false iken `saglik` ve `ilacKayitlari` BOŞ gelir (o tablolar hiç okunmaz).
export interface CocukVerisi {
  satirlar: Record<CocukSayfaKimligi, Satir[]>;
  saglikRizasi: boolean;
}

// `log_organization_export` RPC sarmalayıcısının girdisi.
export interface LogOrganizationExportInput {
  organizationId: string;
  paketler: PaketKimligi[];
  hassas: HassasSecim;
}

// Y4-1 — `log_data_export` RPC'sinin yönetici dalı (çocuk veri paketi) girdisi.
export interface LogCocukExportInput {
  organizationId: string;
  childId: string;
}

// `log_staff_export` RPC sarmalayıcısının girdisi.
export interface LogStaffExportInput {
  organizationId: string;
  staffId: string;
}
