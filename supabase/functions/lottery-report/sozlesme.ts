// supabase/functions/lottery-report/sozlesme.ts — G41 Kura v2 Görev 13.
// `index.ts`'in SAF (yan etkisiz) metin/eşleme mantığı buraya çıkarıldı:
// katman ifadeleri (v1 iki anahtar + v2 dört anahtar), doğrudan yerleştirme
// dayanak cümlesi, havuz-dışı sınıf eşlemesi (KVKK: sağlık kodu ASLA
// tutanağa yazılmaz), "çekildi" işareti, aile_bolundu iki-sebep niteleme
// metni, drand doğrulama bağlantısı üretimi + Türkçe etiket sözlükleri
// (öncelik gerekçe kodu, karşılanamayan istek türü, kilit-açma/erteleme
// sebep kodu, yerleştirme olayı türü, beacon/salon yöntemi).
//
// ⚠ DENO'SUZ SAF TS (`manage-lottery/sozlesme.ts` İLE AYNI ilke) —
// `Deno.*`/`npm:` HİÇ KULLANILMAZ; bu yüzden `index.ts` (Deno runtime)
// KADAR vitest (Node/jsdom) de bu dosyayı DOĞRUDAN İTHAL EDİP saf-fonksiyon
// testi yazabilir (apps/web/tests/features/lottery-report-metin.test.ts).
//
// ⚠ SIFIR YEREL İÇE AKTARMA (BİLEREK, `manage-lottery/sozlesme.ts`nin AYNI
// gerekçesi) — bu dosya `_shared/beacon.ts`den `DRAND_CHAIN_HASH`'i İTHAL
// ETMEZ: Deno'nun göreli import'larda ZORUNLU tuttuğu `.ts` uzantısı,
// apps/web'in tsconfig'inde `allowImportingTsExtensions` AÇIK OLMADIĞI için
// bu dosya vitest üzerinden apps/web'e pulled-in olduğunda `tsc --noEmit`i
// BAŞARISIZ kılardı — sabit küçük bir hex dizesi burada YEREL kopyalanır.
// `lottery-report-metin.test.ts`teki bir parite testi bu kopyanın
// `_shared/beacon.ts`nin KENDİSİYLE (o dosya SIFIR import taşıdığından
// vitest'e DOĞRUDAN, uzantısız İTHAL EDİLEBİLİR — `beaconRelayUrls`)
// üretilen URL'le AYNI kaldığını doğrular — sürüklenme koruması.
//
// ⚠ PRIORITY_FLAG_KEYS_V2 KOPYASI — `packages/shared/src/lottery.ts`nin
// AYNI adlı sabitiyle (dört anahtar: deferred_first_grade/in_catchment/
// sibling/staff_child) `lottery-report-metin.test.ts`te PARİTE testiyle
// karşılaştırılır (o dosya zod taşıdığından/`@shared/*` alias'ıyla vitest'e
// SORUNSUZ ithal edilebilir — bu yüzden BURADA yeniden yazılan yalnız
// anahtar KÜMESİdir, zod şeması DEĞİL).

const DRAND_CHAIN_HASH_KOPYA = '52db9ba70e0cc0f6eaf7803dd07447a1f5477735fd3f661792ba94600c84e971';

/** §5.5/§8 md.9 — drand doğrulama bağlantısı (v2 ile chain'i AYNI, `_shared/
 * beacon.ts:beaconRelayUrls`'in ilk elemanıyla PARİTE testli). `round` yoksa
 * (teorik olarak drawn/approved bir kurada HER ZAMAN dolu — kilitte pinlenir)
 * `null` — tutanak yazıcısı bunu '—' ile karşılar. */
export function drandRoundUrl(round: number | string | null | undefined): string | null {
  if (round === null || round === undefined || round === '') return null;
  return `https://api.drand.sh/v2/chains/${DRAND_CHAIN_HASH_KOPYA}/rounds/${round}`;
}

// ════════════════════════════════════════════════════════════════════
// Katman ifadeleri — v1 (iki anahtar, Görev 12'den DEVİR, DEĞİŞMEDİ) + v2
// (dört anahtar, görev kartı AYNEN). `tierDescription`/`buildTierLines`
// artık bir `phrases` haritası ALIR (v1/v2 arasında PAYLAŞILAN tek mantık;
// `lottery_lock`/`lottery_lock_draw`'ın örtük "tanımlı katmanların HİÇBİRİ
// boş dizi DEĞİLSE otomatik bir 'kalan herkes' katmanı eklenir" davranışını
// YANSITIR).
// ════════════════════════════════════════════════════════════════════
export const TIER_KEY_PHRASES_V1: Record<'sibling' | 'staff_child', string> = {
  sibling: 'kardeşi olanlar',
  staff_child: 'personel çocuğu olanlar',
};

// Görev 13 görev kartı AYNEN — dört anahtarın Türkçe ifadesi.
export const PRIORITY_FLAG_KEYS_V2_KOPYA = ['deferred_first_grade', 'in_catchment', 'sibling', 'staff_child'] as const;
export type PriorityFlagKeyV2Kopya = (typeof PRIORITY_FLAG_KEYS_V2_KOPYA)[number];

export const TIER_KEY_PHRASES_V2: Record<PriorityFlagKeyV2Kopya, string> = {
  deferred_first_grade: 'İlkokulu ertelenmiş (69-71 ay)',
  in_catchment: 'Kayıt alanında ikamet',
  sibling: 'Kardeşi okulda kayıtlı olanlar',
  staff_child: 'Personel çocuğu',
};

// Erişim `key as PriorityFlagKeyV2Kopya` DEĞİL — tier anahtarları ÇALIŞMA
// ZAMANINDA DB'den (lotteries.criteria.priority_tiers) gelir, birleşimle
// garantili eş-güncel DEĞİLDİR (yeni bir öncelik anahtarı eklenirse hem
// `packages/shared/src/lottery.ts:PRIORITY_FLAG_KEYS_V2` hem bu dosyanın
// İKİ sabiti güncellenir — parite testi bunu sürüklenmeye karşı korur).
export function tierDescription(tierKeys: readonly string[], phrases: Record<string, string>): string {
  if (tierKeys.length === 0) return 'Kalan herkes';
  const joined = tierKeys.map((key) => phrases[key] ?? key).join(' ve ');
  return joined.charAt(0).toLocaleUpperCase('tr') + joined.slice(1);
}

export function buildTierLines(tiers: readonly (readonly string[])[], phrases: Record<string, string>): string[] {
  const lines = tiers.map((tier, index) => `Öncelik ${index + 1}: ${tierDescription(tier, phrases)}`);
  const hasExplicitCatchAll = tiers.some((tier) => tier.length === 0);
  if (!hasExplicitCatchAll) {
    lines.push(`Öncelik ${tiers.length + 1}: ${tierDescription([], phrases)}`);
  }
  return lines;
}

// ════════════════════════════════════════════════════════════════════
// Doğrudan yerleştirme — §8 md.5 AYNEN: KİŞİ BAZLI gerekçe kodu YOK, yalnız
// GENEL mevzuat dayanağı cümlesi (tutanakta bir kez, listenin başında).
// ════════════════════════════════════════════════════════════════════
export const DOGRUDAN_DAYANAK_CUMLESI =
  'Mevzuat dayanağı: OÖEİKY md.11(4)/12(5)/12(7) kapsamında doğrudan yerleştirilmiştir; kişi bazlı gerekçe kodu bu tutanakta yer almaz (denetim ekinde yer alır).';

// ════════════════════════════════════════════════════════════════════
// Havuz dışı — §8 md.6: yalnız ÜÇ sınıf ("okul kararı/yaş/belge"). KVKK
// (E2, spec §7): sağlık/kaynaştırma kodu (`ozel_egitim`) tutanağa ASLA
// literal yazılmaz — `havuz_disi` reason_code kümesinde zaten YOK (CHECK
// `('yas_disi','belge_eksik','okul_karari','diger')`), ama bu fonksiyon
// SAVUNMACI kalır: tanınmayan/eksik/`ozel_egitim` her kod "Okul kararı"
// sınıfına düşer (fail-closed — hiçbir zaman ham kodu YA DA sağlıkla
// ilişkilendirilebilecek bir ifadeyi yazdırmaz).
// ════════════════════════════════════════════════════════════════════
export type HavuzDisiSinifi = 'Yaş aralığı dışı' | 'Belge eksik' | 'Okul kararı';

export function havuzDisiSinifi(reasonCode: string | null | undefined): HavuzDisiSinifi {
  if (reasonCode === 'yas_disi') return 'Yaş aralığı dışı';
  if (reasonCode === 'belge_eksik') return 'Belge eksik';
  return 'Okul kararı';
}

// ════════════════════════════════════════════════════════════════════
// Denetim eki — KİŞİ BAZLI gerekçe kodu etiketleri (tutanakta YASAK, yalnız
// `…/{id}-ek.pdf`de). `applications.position_reason_code` CHECK'inin
// (20260829100000_g41_basvuru_sema.sql) YEDİ (dogrudan) + DÖRT (havuz_disi)
// kodunun BİRLEŞİMİ (okul_karari/diger iki kümede de var — TEK sözlük).
// ════════════════════════════════════════════════════════════════════
export const POSITION_REASON_LABELS: Record<string, string> = {
  sehit_gazi: 'Şehit/gazi çocuğu',
  ozel_egitim: 'Özel eğitim (kaynaştırma)',
  personel_cocugu: 'Personel çocuğu',
  koruma_altinda: 'Koruma altında',
  milli_sporcu: 'Milli sporcu',
  yas_disi: 'Yaş aralığı dışı',
  belge_eksik: 'Belge eksik',
  okul_karari: 'Okul kararı',
  diger: 'Diğer',
};

export function positionReasonLabel(code: string | null | undefined): string {
  if (!code) return '—';
  return POSITION_REASON_LABELS[code] ?? code;
}

// ════════════════════════════════════════════════════════════════════
// "Çekildi" işareti — §8 md.7 + KONTROLÖR EKİ: garantili kaynak
// `applications.withdrawn_after_lock` bayrağıdır (§5.7).
// ════════════════════════════════════════════════════════════════════
export function cekildiIsareti(withdrawnAfterLock: boolean): string {
  return withdrawnAfterLock ? ' (çekildi)' : '';
}

// ════════════════════════════════════════════════════════════════════
// aile_bolundu niteleme — KONTROLÖR EKİ (task-13-brief.md sonu): unmet
// `aile_bolundu` iki SEBEP taşır (personel onaylı bölme ‖ kilit sonrası
// vazgeçen üyenin elenmesi) — TEK kind altında toplanır (spec'in kapalı
// listesinde ayrı bir kod YOK, 20260829170000_g41_kayit_rpc.sql F2 yorumu).
// Ayrım `lottery_placement_events.note` metnine bakılarak yapılır: `note`
// `'family_shrunk'` alt dizesini TAŞIYORSA (v_split_note'un İKİ dalı da bunu
// içerir — kısmi terfi VE küçülme dalları) "üye çekildi" nitelemesi eklenir;
// aksi hâlde (yalnız `v_split`, `family_shrunk` YOK) düz bölünme notu.
// `notes` — aynı aileye ait TÜM `reserve_promoted` satırlarının `note`
// alanı (index.ts bunları `family_group_no` üzerinden ilişkilendirip
// geçirir); boş dizi (hiç terfi olayı bulunamadı — savunmacı düşüş) düz
// bölünme metnine düşer.
// ════════════════════════════════════════════════════════════════════
export function aileBolunduNiteligi(notes: readonly (string | null | undefined)[]): string {
  const uyeCekildi = notes.some((n) => typeof n === 'string' && n.includes('family_shrunk'));
  return uyeCekildi
    ? ' — kilit sonrası vazgeçen üye(ler) elendiği için bilet küçüldü (üye çekildi)'
    : ' — personel onayıyla kısmi terfi edildi (aile bileti bölündü)';
}

// ════════════════════════════════════════════════════════════════════
// Karşılanamayan istek türleri — §8 md.8 (`lottery_unmet_requests.kind`
// CHECK'i, 20260829110000_g41_kura_sema.sql) + gevşetilen kısıt kuralları
// (`lottery_events{kind:'constraint_relaxed'}.payload.rule`,
// 20260829130000_g41_motor_dagitim.sql).
// ════════════════════════════════════════════════════════════════════
export const UNMET_KIND_LABELS: Record<string, string> = {
  ayni: 'Aynı sınıf isteği karşılanamadı',
  ayri: 'Ayrı sınıf isteği karşılanamadı',
  aile_ayri: 'Aile "ayrı sınıf" isteği karşılanamadı',
  aile_gruplar_arasi: 'Farklı yaş gruplarındaki kardeşler aynı sınıfa yerleştirilemedi',
  aile_bolundu: 'Aile bileti bölündü/küçüldü',
  tercih_sinif: 'Sınıf tercihi karşılanamadı',
  kaynastirma_tavani: 'Kaynaştırma tavanı gevşetildi',
  kapasite_bolme: 'Kapasite nedeniyle aile bileti bölündü',
};

export function unmetKindLabel(kind: string): string {
  return UNMET_KIND_LABELS[kind] ?? kind;
}

export const CONSTRAINT_RULE_LABELS: Record<string, string> = {
  kaynastirma_tavani: 'Kaynaştırma tavanı',
  aile_ayri: 'Aile "ayrı sınıf" isteği',
  kapasite_bolme: 'Kapasite (bölme)',
};

export function constraintRuleLabel(rule: string): string {
  return CONSTRAINT_RULE_LABELS[rule] ?? rule;
}

// ════════════════════════════════════════════════════════════════════
// Kilit-açma / erteleme sebep kodları — §5.6/§3 CHECK'leri (lottery_unlock/
// lottery_reschedule, 20260829150000_g41_kilit_rpc.sql).
// ════════════════════════════════════════════════════════════════════
export const UNLOCK_REASON_LABELS: Record<string, string> = {
  gec_basvuru: 'Geç başvuru',
  geri_cekme: 'Geri çekme',
  veri_duzeltme: 'Veri düzeltme',
  kural_duzeltme: 'Kural düzeltme',
  diger: 'Diğer',
};

export const RESCHEDULE_REASON_LABELS: Record<string, string> = {
  salon_gecikmesi: 'Salon gecikmesi',
  teknik_ariza: 'Teknik arıza',
  okul_karari: 'Okul kararı',
  diger: 'Diğer',
};

export function unlockReasonLabel(code: string | null | undefined): string {
  if (!code) return '—';
  return UNLOCK_REASON_LABELS[code] ?? code;
}

export function rescheduleReasonLabel(code: string | null | undefined): string {
  if (!code) return '—';
  return RESCHEDULE_REASON_LABELS[code] ?? code;
}

// ════════════════════════════════════════════════════════════════════
// Yerleştirme olayı türü (denetim eki "sapmalar") — `lottery_placement_
// events.kind` CHECK'i.
// ════════════════════════════════════════════════════════════════════
export const PLACEMENT_EVENT_KIND_LABELS: Record<'vacated' | 'reserve_promoted', string> = {
  vacated: 'Boşalma',
  reserve_promoted: 'Yedekten terfi',
};

export function placementEventKindLabel(kind: string): string {
  return (PLACEMENT_EVENT_KIND_LABELS as Record<string, string>)[kind] ?? kind;
}

// ════════════════════════════════════════════════════════════════════
// Beacon/salon yöntem etiketleri — `lotteries.beacon_mode`/`salon_entropy_
// method` CHECK'leri.
// ════════════════════════════════════════════════════════════════════
export const BEACON_MODE_LABELS: Record<string, string> = {
  drand: 'Drand (çevrimiçi rastgelelik ışını)',
  salon: 'Salon (yedek yöntem)',
};

export const SALON_ENTROPY_METHOD_LABELS: Record<string, string> = {
  veli_secimi: 'Veli seçimi',
  zar: 'Zar',
  diger: 'Diğer',
};

export function beaconModeLabel(mode: string | null | undefined): string {
  if (!mode) return '—';
  return BEACON_MODE_LABELS[mode] ?? mode;
}

export function salonEntropyMethodLabel(method: string | null | undefined): string {
  if (!method) return '—';
  return SALON_ENTROPY_METHOD_LABELS[method] ?? method;
}

// ════════════════════════════════════════════════════════════════════
// Şablon etiketleri — `criteria.template` (LOTTERY_TEMPLATE_KEYS: ozel/resmi).
// ════════════════════════════════════════════════════════════════════
export const TEMPLATE_LABELS: Record<string, string> = {
  ozel: 'Özel öğretim kurumu şablonu (ÖÖKY)',
  resmi: 'Resmî okul şablonu (OÖEİKY)',
};

export function templateLabel(template: string | null | undefined): string {
  if (!template) return '—';
  return TEMPLATE_LABELS[template] ?? template;
}

// ════════════════════════════════════════════════════════════════════
// Sabit açıklama metinleri — §8 md.2 ("aile+kova kuralı", "kader bağlama
// cümlesi" AYNEN spec §8'den).
// ════════════════════════════════════════════════════════════════════
export const KOVA_KURALI_ACIKLAMA =
  'Kova kuralı: aile birlikte çekiliyorsa ve bilet yedek kontenjanına sığmazsa TÜM üyeler yedek listesine yazılır; iki bilet birden sığmazsa ilk giren (FIFO — sıraya ilk giren önce çıkar) öncelik alır.';

export const KADER_BAGLAMA_CUMLESI = 'Kardeş bağı önce çekilen gruba göre; birliktelik kontenjana bağlıdır.';

export const MIX_SEED_FORMULU =
  'Karma tohum = SHA-256(okul tohumu ‖ beacon randomness ‖ salon entropisi) — SHA-256 (Secure Hash Algorithm 256), girdilerin art arda eklenip tek yönlü özetlenmesiyle üretilen sabit uzunlukta bir bütünlük parmak izidir.';

// ════════════════════════════════════════════════════════════════════
// Tarih biçimleme — `ceremony_notes` alanları DÜZ takvim günü (YYYY-MM-DD,
// saat dilimi TAŞIMAZ — 20260829140000_g41_tanim_rpc.sql regex kapısı);
// `formatIstanbul` (index.ts, Görev 12'den DEVİR) `timestamptz` alanları
// (locked_at/drawn_at/ceremony_at) İÇİNDİR — İKİSİ AYRI fonksiyon, farklı
// girdi biçimleri karıştırılırsa (ör. bir timestamptz'i BURADAN geçirmek)
// SESSİZCE yanlış (Istanbul dönüşümsüz) sonuç üretirdi.
// ════════════════════════════════════════════════════════════════════
export function formatCalendarDate(value: string | null | undefined): string {
  if (!value) return '—';
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!m) return value;
  return `${m[3]}.${m[2]}.${m[1]}`;
}

// Uzun kesintisiz hex dizesini (64 hane hash/tohum) "kelime"lere böler —
// pdf-lib drawText OTOMATİK satır kaydırma yapmaz (index.ts'teki `chunkHex`,
// Görev 12'den DEVİR — buraya taşındı, v1/v2 render'ın İKİSİ de kullanır).
export function chunkHex(hex: string): string {
  return (hex.match(/.{1,8}/g) ?? [hex]).join(' ');
}

// ════════════════════════════════════════════════════════════════════
// G41 Kura v2 Görev 13 düzeltme turu 1 (kontrolör incelemesi) — üç bölüm
// üreticisi buraya SAF fonksiyon olarak çıkarıldı (madde 6): index.ts'in
// `w.text(...)` çağrılarına GEÇMEDEN ÖNCE çağrılan, `string[]`/`string|null`
// dönen, ağ/DB'siz test edilebilir mantık. `lottery-report-metin.test.ts`
// bunları DOĞRUDAN ithal edip bekçi testleri yazar.
// ════════════════════════════════════════════════════════════════════

// Tutanağın 10 sabit bölüm başlığı, spec §8 md.1-10 SIRASIYLA AYNEN
// (madde 6 — "bölüm sırası/varlığı" bekçisi). `index.ts`teki
// `buildReportPdfV2` HER `w.heading(...)` çağrısında bu diziye
// İNDEKSLER — literal başlık metni YAZMAZ; bir bölüm silinir/yeniden
// sıralanırsa index.ts'in KENDİSİ bu diziden okuduğundan, buradaki
// sıra/uzunluk testi index.ts'in gerçek davranışıyla MEKANİK olarak
// bağlı kalır (yalnız paralel bir yorum/DUPLIKE liste DEĞİL).
export const TUTANAK_SECTION_HEADINGS = [
  'Komisyon ve Onay',
  'Kurallar',
  'Kilit Kanıtları',
  'Tören Kanıtları',
  'Doğrudan Yerleştirme',
  'Havuz Dışı Bırakılanlar',
  'Grup Başına Sonuçlar',
  'Karşılanamayan İstekler ve Gevşetilen Kısıtlar',
  'Doğrulama',
  'İmzalar',
] as const;

export interface KilitGrupSayilari {
  key: string;
  count: number;
  direct: number;
  se_count: number;
}

// Düzeltme turu 1 (madde 2, YÜKSEK) — `lottery_events{kind:'locked'}`ın
// `groups[].count` alanı HAVUZ DEĞİL, o grubun TOPLAM aday sayısıdır
// (havuz+doğrudan): `g41_kilit_dogrula`, 20260829150000_g41_kilit_rpc.sql
// — `count(*) ... from g41_kilit_havuz(...)` HİÇBİR `position` filtresi
// TAŞIMAZ (yalnız `direct`/`se_count` ayrı filtrelerle sayılır). Önceki
// "Havuz: N" etiketi bu sayıyı YANLIŞ tanıtıyordu (gerçek havuz-yalnız
// sayısı `count-direct` olurdu, GÖSTERİLEN değil); etiket "Toplam:" olarak
// düzeltildi (davranışsal SEÇİM — sayı DEĞİŞMEDİ, adı doğrulandı).
export function kilitGrupSatiri(groupLabel: string, g: KilitGrupSayilari | undefined): string {
  return `  ${groupLabel} — Toplam: ${g?.count ?? '—'}, Doğrudan: ${g?.direct ?? '—'}, Kaynaştırma: ${g?.se_count ?? '—'}`;
}

// Düzeltme turu 1 (madde 3, YÜKSEK) — `salon_entropy` §5.0/§4.1 gereği
// MODDAN BAĞIMSIZ `mix_seed`e girer ("entropi verilmişse yalnız ek girdi
// olarak geçer" — drand modunda BİLE `salon_entropy` dolu olabilir).
// Önceki tören-kanıtları kodu bu satırı YALNIZ `beacon_mode==='salon'`
// iken basıyordu — drand+entropi kombinasyonunu SESSİZCE gizliyordu.
// `null` dönüşü "hiç entropi girilmedi" (her iki modda da olası) — çağıran
// bu durumda satırı hiç basmaz.
export function salonEntropiSatiri(salonEntropy: string | null, salonEntropyMethod: string | null): string | null {
  if (!salonEntropy) return null;
  return `Salon entropisi: ${salonEntropy} — Yöntem: ${salonEntropyMethodLabel(salonEntropyMethod)}`;
}

export interface UnmetLineRow {
  age_group_key: string;
  candidate_no: number;
  other_candidate_no: number | null;
  kind: string;
}

export interface KarsilanamayanlarInput {
  unmet: readonly UnmetLineRow[];
  groupOrder: readonly string[];
  groupLabels: Readonly<Record<string, string>>;
  /** `lottery_events{kind:'unmet_summary'}`in grup başına `kaynastirma_tavani`
   * SAYISI — kişi bazlı `lottery_unmet_requests` satırları YERİNE bu
   * KANONİK toplam kullanılır (motor çıktısının kendisi). */
  kaynastirmaCountByGroup: Readonly<Record<string, number>>;
  /** `aile_bolundu` niteleme İÇİN yalnız o kind'e ait adayların
   * `lottery_placement_events.note` metinleri (aday no → notlar). */
  aileBolunduNotesByCandidateNo: Readonly<Record<number, readonly string[]>>;
}

// Düzeltme turu 1 (madde 1, BLOKER — KVKK) — `kaynastirma_tavani` unmet
// satırları TUTANAKTA (bu fonksiyonun çıktısında) KİŞİ BAZLI OLAMAZ: aynı
// belgede "Aday No X" ile "kaynaştırma/kaynastirma_tavani" YAN YANA geçmesi,
// X numaralı adayın kaynaştırma/özel eğitim durumunu (ÖZEL NİTELİKLİ SAĞLIK
// VERİSİ, KVKK md.6) isimli/numaralı olarak İFŞA eder — E2'nin "sağlık
// bayrağı YOK" ilkesiyle AYNI mantık, yalnız bu kez KAMU DEĞİL PERSONEL
// tutanağı için de geçerli (tutanak İMZALANIP saklanan resmî bir belge,
// erişimi genişleyebilir). Bu yüzden `kind==='kaynastirma_tavani'` satırları
// döngünün TAMAMEN DIŞINDA tutulur — HİÇBİR KOŞULDA candidate_no'larıyla
// birlikte YAZILMAZ; yalnız grup TOPLAMI ("N aday") basılır. Kişi bazlı
// karşılık YALNIZ denetim ekinde (`buildAuditAnnexPdf` →
// `position_reason_code==='ozel_egitim'` doğrudan listesi, PERSONEL-ONLY).
export function buildKarsilanamayanlarLines(input: KarsilanamayanlarInput): string[] {
  const { unmet, groupOrder, groupLabels, kaynastirmaCountByGroup, aileBolunduNotesByCandidateNo } = input;
  const label = (key: string) => groupLabels[key] ?? key;
  const lines: string[] = [];

  for (const u of unmet) {
    if (u.kind === 'kaynastirma_tavani') continue; // BLOKER fix — bkz. üst yorum.
    const ekNitelik =
      u.kind === 'aile_bolundu' ? aileBolunduNiteligi(aileBolunduNotesByCandidateNo[u.candidate_no] ?? []) : '';
    const other = u.other_candidate_no !== null ? ` / Aday No ${u.other_candidate_no}` : '';
    lines.push(
      `${label(u.age_group_key)} — ${unmetKindLabel(u.kind)} — Aday No ${u.candidate_no}${other}${ekNitelik}`,
    );
  }

  for (const key of groupOrder) {
    const n = kaynastirmaCountByGroup[key] ?? 0;
    if (n > 0) {
      lines.push(`${label(key)} — Kaynaştırma tavanı gevşetmesi: ${n} aday`);
    }
  }

  if (lines.length === 0) lines.push('Karşılanamayan istek yok.');
  return lines;
}

export interface KisiBazliUnmetInput {
  unmet: readonly UnmetLineRow[];
  groupLabels: Readonly<Record<string, string>>;
  /** Aday no → "Ad Soyad" (denetim eki KİŞİ BAZLI olduğundan isim GEREKLİ —
   * tutanağın (`buildKarsilanamayanlarLines`) tersine). */
  candidateNames: Readonly<Record<number, string>>;
}

// Düzeltme turu 2 (madde 1, ÖNEMLİ — kontrolör incelemesi) — denetim eki
// İÇİN kişi bazlı karşılık: TÜM `lottery_unmet_requests` kind'leri
// (kaynastirma_tavani DAHİL) aday no + ad-soyad + kind etiketi + varsa
// karşı aday no ile TEK SATIRDA basılır — bu, "kaynaştırma tavanı
// gevşetilen çocuklar İÇİN denetim izi" gereğidir (personel-only belge,
// KVKK md.6 kapsamındaki ÖZEL NİTELİKLİ VERİ burada MEŞRU — tıpkı
// `positionReasonLabel('ozel_egitim')`in AYNI belgede zaten yer aldığı
// gibi). `buildKarsilanamayanlarLines` (tutanak, YUKARIDA) kaynastirma_
// tavani'yi BİLEREK kişi bazlı YAZMAZ — bu ikisi TAMAMLAYICIDIR, AYNI
// veri iki farklı erişim sınıfına (kamu/imzalı-tutanak vs. personel-only
// ek) göre iki farklı granülaritede sunulur.
export function buildKisiBazliKarsilanamayanlarLines(input: KisiBazliUnmetInput): string[] {
  const { unmet, groupLabels, candidateNames } = input;
  if (unmet.length === 0) return ['Karşılanamayan istek yok.'];
  const label = (key: string) => groupLabels[key] ?? key;
  return unmet.map((u) => {
    const name = candidateNames[u.candidate_no] ?? '—';
    const other = u.other_candidate_no !== null ? ` / Aday No ${u.other_candidate_no}` : '';
    return `${label(u.age_group_key)} — ${unmetKindLabel(u.kind)} — Aday No ${u.candidate_no} — ${name}${other}`;
  });
}
