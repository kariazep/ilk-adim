// Kura tutanağı PDF'i Edge Function'ı (teknik-mimari.md §7.2b "approved: owner
// 'Onayla ve tutanağı üret' → lottery_report EF (pdf-lib) → documents bucket →
// minutes_url", §11.2 #28, Aşama 12 Görev 12 brief'i + kontrolör netleştirmesi
// #1) — bu alıntıdaki "owner onaylar" cümlesi onay AKSİYONUNA aittir, bu EF'in
// KENDİ kapısı RLS'tedir (lotteries_select: owner/admin, aşağıda "KAPILAR"
// başlığında belgeli) — tutanak ÜRETİMİ owner/admin'dir, yalnız owner DEĞİL. action'sız
// TEK iş: lottery_id alır, tutanağı (v2'de AYRICA denetim ekini) üretir,
// `documents` bucket'ına yazar, storage yolunu/yollarını döner. `approve_
// lottery` RPC'sini ÇAĞIRMAZ — routes/lottery/results.tsx "Onayla" akışı
// ÖNCE bu EF'i (path almak için) SONRA approveLottery(orgId,lotteryId,
// {minutesUrl:path}) RPC'sini çağırır (iki adımlı onay, bkz. features/
// lottery/api.ts) — G41 Görev 13'te bu akış AYNEN KORUNUR, approve_lottery
// artık `public_until` yazıyor olsa da (Görev 10) bu EF'e ek iş DÜŞMEZ.
//
// G41 KURA V2 (Görev 13) — `criteria.version===2` olan kuralarda (aşağıda
// `isV2Criteria`) bu dosya YENİ bir tutanak (`buildReportPdfV2`, spec §8
// md.1-10 AYNEN) + ayrı bir denetim eki (`buildAuditAnnexPdf`,
// `…/{lottery_id}-ek.pdf`, yalnız `lottery.manage`) üretir; `criteria.
// version` YOKSA (v1, eski kayıtlar) `buildReportPdf` (Görev 12'den DEVİR,
// DEĞİŞMEDİ) ile ESKİ davranış AYNEN çalışmaya devam eder. Metin/eşleme
// yardımcıları `./sozlesme.ts`de (Deno'suz saf TS, üstteki import bloğu).
//
// KAPILAR — RPC'DE DEĞİL, EF'TE DE DEĞİL: bu EF hiçbir kapı kontrolü
// (yetkisiz) YAPMAZ. Erişim kontrolü TAMAMEN RLS'e
// bırakılır — `lotteries` tablosunun `lotteries_select` policy'si zaten
// yalnız owner/admin'e satır döner (20260803110000_kura_sema.sql §4);
// kura zaten 'drawn'/'approved' durumuna gelebilmiş olması yetki kapısının
// `lottery_lock`/`lottery_draw` RPC'lerinde (G41 Görev 11 —
// eski tek-parça `lottery_lock_draw` v1 uyumluluk yaması SÖKÜLDÜ,
// 20260829160000_g41_cekim_rpc.sql) ÖNCEDEN geçildiğini kanıtlar — aynı
// kontrolü burada TEKRARLAMAK gereksiz karmaşıklık ekler. Kullanıcı
// JWT'li client'la okuyup satır DÖNMEZSE (üye değil / owner-admin değil /
// başka org) `kura_bulunamadi` (404) — RLS'in "bulunamadı" ile "yetkisiz"i
// AYIRT ETMEME davranışı bilgi sızdırmaz (record_payment/approve_lottery
// RPC'lerindeki AYNI ilke).
//
// FONT/TÜRKÇE KARAKTER: pdf-lib'in StandardFonts'u (Helvetica vb.) yalnız
// WinAnsi alt kümesini kapsar — ğ/ş/ı/İ/ö/ü/ç/Ğ/Ş/Ö/Ü/Ç glifleri EKSİK
// (kırık kutu/soru işareti render eder). Çözüm: `@pdf-lib/fontkit` + gömülü
// bir TTF. apps/web zaten @fontsource-variable/inter kullanıyor ama o paket
// yalnız woff2 dağıtır (Deno EF'in build-time bundlayabileceği bir TTF YOK).
// TTF'in KENDİSİ repoda TUTULMUYOR: font AÇIK LİSANSLI bir kaynaktan
// (rsms/inter GitHub deposu, v4.1 RELEASE zip'indeki
// `extras/ttf/Inter-Regular.ttf` — SIL Open Font License 1.1, tam metin
// `../_shared/Inter-OFL.txt`) türetilip `../_shared/inter-base64.ts` içinde
// base64 olarak paylaşılıyor. BİLEREK STATİK bir
// sürüm (google/fonts aynasındaki DEĞİŞKEN `Inter[opsz,wght].ttf` DEĞİL) —
// ilk denemede DEĞİŞKEN bir font (Noto Sans) kullanıldı, Node.js'te sorunsuz
// çalıştı ama CANLI Deno edge-runtime'ında `@pdf-lib/fontkit`'in TTF
// alt-kümeleme (subsetting) kodu "InvalidWorkerResponse" ile ÇÖKTÜ
// (writeUInt16BE hatası, fontkit.umd.js `TTFSubset.encode` içinde) — statik
// TTF'ye geçmek TEK BAŞINA yetmedi (AYNI çöküş), asıl çözüm `embedFont`'a
// `subset:false` vermekti (aşağıdaki `buildReportPdf` içindeki notuna bkz.)
// — canlı kanıt: task-12-report.md. Yerel doğrulama: pdftotext ile
// round-trip edildi, "Türkçe karakterler:
// ğ ş ı İ ö ü ç Ğ Ş İ Ö Ü Ç" birebir çıktı verdi (task-12-report.md).
// TTF'in KENDİSİ Deno.readFile İLE OKUNMAZ (aşağıdaki "FONT YÜKLEME" notuna
// bkz.) — canlıda "path not found" ile patladığı keşfedilen bir tuzak.
//
// STORAGE: `documents` bucket'ı (PRIVATE) + SELECT-only policy bu görevde
// eklendi (20260804100000_kura_tutanak_bucket.sql) — YAZMA yalnız bu EF'in
// service_role client'ıyla olur (RLS bypass, bilinçli — approve_lottery
// RPC'sinin `{organization_id}/` önek doğrulamasıyla uyumlu yol üretir).
// Yol: `{organization_id}/kura-tutanaklari/{lottery_id}.pdf` (v2'de AYRICA
// `…/{lottery_id}-ek.pdf` denetim eki, AYNI bucket — Görev 13); upload
// `upsert:true` — approve ÖNCESİ yeniden üretim (ör. kullanıcı "Onayla"ya
// tekrar basarsa) İDEMPOTENT, aynı yolu/yolları üzerine yazar.
// G65 K9-b — boot hafifletme; 546 hipotezi rapor 63 §5. `pdf-lib` +
// `@pdf-lib/fontkit` + `inter-base64.ts` (base64 gömülü yazı tipi) artık modül
// üst düzeyinde DEĞER olarak import EDİLMEZ (yalnız tipler, aşağıda) —
// ilk PDF üretiminde `pdfYaziciYukle()` ile TEMBEL (lazy) `await import(...)`
// ile yüklenir ve belleğe alınır (davranış AYNEN, yalnız yükleme ZAMANI/
// yeri değişir — G89 Dalga C'de `../_shared/pdf-yazici.ts`ye TAŞINDI; bkz.
// `pdfYaziciYukle` tanımı ve üç `build*Pdf` fonksiyonunun ilk satırı).
import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2.120.0';
import { corsUygula } from '../_shared/cors.ts';
// G89 Dalga C — paylaşımlı PDF yazım altyapısı `../_shared/pdf-yazici.ts`ye
// TAŞINDI (`document-pdf` EF'iyle PAYLAŞILIR). Bu dosyada KALAN her şey
// (üç `build*Pdf` fonksiyonu, `subset:false` seçimi, CORS/OPTIONS
// dalları) DEĞİŞMEDİ — yalnız isim/kaynak değişti (`ReportWriter` →
// `PdfYazici`, `pdfKitYukle` → `pdfYaziciYukle`, `tryEmbedLogo` → `logoGom`).
// Yalnız FİİLEN kullanılan bağlar ithal edilir — `MARGIN`/`PAGE_WIDTH`/
// `PAGE_HEIGHT`/`CONTENT_WIDTH`/`A4_SIZE`/`TEXT_COLOR`/`LINE_COLOR` artık
// `PdfYazici`nin İÇİNDE kullanılıyor (bu dosyanın DIŞ kodu onları hiç
// okumuyor); `MUTED_COLOR` ise üç `build*Pdf` fonksiyonunda DOĞRUDAN
// `w.text({color: MUTED_COLOR})` çağrılarında kullanılmaya devam ediyor.
import { MUTED_COLOR, PdfYazici, pdfYaziciYukle, base64ToBytes, logoGom } from '../_shared/pdf-yazici.ts';
// G41 Kura v2 Görev 13 — saf (Deno'suz) metin/eşleme mantığı `sozlesme.ts`de
// (manage-lottery/sozlesme.ts İLE AYNI ayrıştırma ilkesi — vitest'in
// doğrudan İTHAL EDİP saf-fonksiyon testi yazabilmesi İÇİN).
import {
  TIER_KEY_PHRASES_V1,
  TIER_KEY_PHRASES_V2,
  buildTierLines,
  DOGRUDAN_DAYANAK_CUMLESI,
  havuzDisiSinifi,
  type HavuzDisiSinifi,
  positionReasonLabel,
  cekildiIsareti,
  constraintRuleLabel,
  unlockReasonLabel,
  rescheduleReasonLabel,
  placementEventKindLabel,
  beaconModeLabel,
  templateLabel,
  KOVA_KURALI_ACIKLAMA,
  KADER_BAGLAMA_CUMLESI,
  MIX_SEED_FORMULU,
  formatCalendarDate,
  chunkHex,
  // G41 Kura v2 Görev 13 düzeltme turu 1 (kontrolör incelemesi) — SE
  // toplulaştırma (madde 1 BLOKER), Toplam etiketi (madde 2), salon entropi
  // moddan bağımsız (madde 3), bölüm başlığı sabiti (madde 6).
  // (`salonEntropyMethodLabel` düzeltme turu 2, madde 3'te KALDIRILDI —
  // `salonEntropiSatiri` (sozlesme.ts) onu KENDİSİ çağırır, index.ts
  // DOĞRUDAN kullanmıyordu, ölü import'tu.)
  TUTANAK_SECTION_HEADINGS,
  kilitGrupSatiri,
  salonEntropiSatiri,
  buildKarsilanamayanlarLines,
  // Düzeltme turu 2 (madde 1, ÖNEMLİ) — denetim eki için kişi bazlı
  // karşılanamayanlar (kaynastirma_tavani DAHİL TÜM kind'ler).
  buildKisiBazliKarsilanamayanlarLines,
} from './sozlesme.ts';

// FONT YÜKLEME — canlı denemede (task-12-report.md) `Deno.readFile(new
// URL('./Inter-Regular.ttf', import.meta.url))` "path not found" ile
// PATLADI: yerel `supabase start` edge-runtime'ı fonksiyonu çalıştırmadan
// önce giriş dosyasını `/var/tmp/sb-compile-edge-runtime/<fn>/` altına
// KOPYALIYOR (yalnız .ts/.js) — `import.meta.url` o geçici konumu gösteriyor,
// TTF orada YOK (asıl kaynak dizininde duruyor ama runtime oraya bakmıyor).
// Deno/eszip paketleyicisinin GERÇEKTEN izleyip pakete kattığı TEK yol bir
// STATİK ESM import'u — bu yüzden font, ayrı bir `.ts` modülünde base64
// metne kodlanmış olarak import edilir. TTF repoda tutulmuyor; base64
// modülü `../_shared/inter-base64.ts`'te iki EF'in (`lottery-report`,
// `manage-attendance-alerts`) paylaştığı TEK kaynak, lisans metni yanındaki
// `../_shared/Inter-OFL.txt`'te — üretim/doğrulama notu o dosyanın
// başlığında.
//
// G89 Dalga C — `base64ToBytes` `../_shared/pdf-yazici.ts`ye TAŞINDI (bu EF
// VE `document-pdf` EF'i PAYLAŞIR); aşağıda İTHAL EDİLİR.

// G27 DÜŞÜK turu #12 (D3 Aşama 2) — Access-Control-Allow-Origin BURADAN
// ÇIKARILDI (corsUygula ile eklenir); Access-Control-Allow-Headers BİREBİR.
const corsHeaders = {
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

function json(status: number, body: Record<string, unknown>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

// Hata kodları (frontend features/lottery/api.ts'in mapLotteryError'ıyla
// tüketilir): yetkisiz (401, Authorization eksik), gecersiz_girdi (400),
// kura_bulunamadi (404, RLS satır dönmedi), gecersiz_durum (409, draft),
// bilinmeyen (500). Manage-lottery/manage-child'ın AKSİNE burada bir RPC
// hatası SARILMADIĞINDAN paylaşılan bir ERROR_STATUS haritası + errorResult
// yardımcısı YOK — her yanıt aşağıda doğrudan `json(status, {error})` ile
// yazılır. Bu EF "Kalıp B"dir: tek kapı userClient + RLS'tir (rol okunmaz,
// `ef_rol_baglami` çağrılmaz).
// ════════════════════════════════════════════════════════════════════
// Öncelik anahtarı → insan-okur Türkçe ifade, "çekildi"/aile_bolundu
// niteleme, havuz-dışı sınıf eşlemesi, drand URL'i vb. ARTIK `./sozlesme.ts`
// (Deno'suz saf TS — Görev 13, `manage-lottery/sozlesme.ts` İLE AYNI
// ayrıştırma ilkesi, üstteki import bloğu) — vitest bu dosyayı DOĞRUDAN
// ithal edip saf-fonksiyon testi yazabiliyor (apps/web/tests/features/
// lottery-report-metin.test.ts). `TIER_KEY_PHRASES_V1` v1 dalının Görev
// 12'den DEVREDEN iki anahtarı (sibling/staff_child), `TIER_KEY_PHRASES_V2`
// Görev 13'ün dört anahtarı (deferred_first_grade/in_catchment/sibling/
// staff_child) — `@shared/lottery:PRIORITY_FLAG_KEYS_V2`'yle PARİTE testli.
// ════════════════════════════════════════════════════════════════════

// "dd.MM.yyyy HH:mm" — İstanbul saat dilimi (features/lottery/api.ts'teki
// istanbulYear İLE AYNI Intl.DateTimeFormat ihtiyatı — sunucu/yerel saat
// dilimi farkından bağımsız). null → '—' (locked_at/drawn_at teorik olarak
// hep dolu çünkü status kontrolü zaten drawn/approved'a indirger, ama
// savunmacı düşüş).
function formatIstanbul(iso: string | null): string {
  if (!iso) return '—';
  const date = new Date(iso);
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Istanbul',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(date);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  return `${get('day')}.${get('month')}.${get('year')} ${get('hour')}:${get('minute')}`;
}

// G89 Dalga C — `MARGIN`/`PAGE_WIDTH`/`PAGE_HEIGHT`/`CONTENT_WIDTH`/
// `A4_SIZE`/`TEXT_COLOR`/`MUTED_COLOR`/`LINE_COLOR` sabitleri, tembel
// `pdfKitYukle` yükleyicisi ve `ReportWriter` sınıfı (→ `PdfYazici`)
// `../_shared/pdf-yazici.ts`ye TAŞINDI (`document-pdf` EF'iyle PAYLAŞILIR,
// gövdeler BİREBİR) — yukarıda İTHAL EDİLİR. Üç `build*Pdf` fonksiyonu
// AŞAĞIDA `pdfYaziciYukle()`/`new PdfYazici(...)` çağırarak DEVAM eder,
// düzen/metin/`subset:false` seçimi DEĞİŞMEDİ.

// G41 Kura v2 Görev 13 — `LotteryRow` artık İKİ dalın (v1 + v2) SÜPER
// KÜMESİ: v1 satırlarında yeni kolonlar (ceremony_at/beacon_*/rules_hash/…)
// `null` gelir (migration'da `add column` — geriye dönük NULL'dur), `lock_no`/
// `unlock_count` `not null default 0` olduğundan HER ZAMAN sayı. `criteria`
// bilerek gevşek (`Record<string, unknown> | null`) — v1'in `{tiers}` ve
// v2'nin `{version,template,age_groups,priority_tiers,…}` şekli TEK statik
// tipte İFADE EDİLEMEZ (ayırt edici `version` alanı ÇALIŞMA ZAMANINDA
// okunur, bkz. `isV2Criteria`).
interface LotteryRow {
  id: string;
  organization_id: string;
  location_id: string;
  title: string;
  period: string;
  quota: number;
  reserve_count: number;
  criteria: Record<string, unknown> | null;
  status: string;
  seed_hash: string | null;
  seed: string | null;
  result_hash: string | null;
  locked_at: string | null;
  drawn_at: string | null;
  // ── v2 (Görev 13) — v1 satırlarında null ────────────────────────────
  ceremony_at: string | null;
  lock_no: number;
  unlock_count: number;
  beacon_chain: string | null;
  beacon_round: number | string | null;
  beacon_signature: string | null;
  beacon_randomness: string | null;
  beacon_mode: string | null;
  salon_entropy: string | null;
  salon_entropy_method: string | null;
  mix_seed: string | null;
  rules_hash: string | null;
  assignment_hash: string | null;
  commission_members: string[] | null;
  ceremony_notes: Record<string, unknown> | null;
}

interface ResultRow {
  rank: number;
  outcome: 'placed' | 'reserve';
  applications: { child_first_name: string; child_last_name: string } | null;
}

// ════════════════════════════════════════════════════════════════════
// v2 veri satırları (Görev 13) — yalnız `criteria.version === 2` dalında
// sorgulanır (§4.1-4.4 AYNEN kolon adları).
// ════════════════════════════════════════════════════════════════════
interface AgeGroupV2 {
  key: string;
  label: string;
  min_months: number;
  max_months: number;
  quota: number;
  reserve_count: number;
}

interface CriteriaV2 {
  version: number;
  template: string;
  reference_date: string;
  age_groups: AgeGroupV2[];
  priority_tiers: string[][];
  family_unit: boolean;
  balance: { gender: boolean; age: boolean };
  inclusion_max_per_class: number;
  class_capacity_max: number;
}

function isV2Criteria(criteria: Record<string, unknown> | null): boolean {
  return !!criteria && Number(criteria.version) === 2;
}

interface ApplicationBaseCols {
  child_first_name: string;
  child_last_name: string;
}

interface EntryRowV2 {
  candidate_no: number;
  application_id: string;
  age_group_key: string;
  position: 'havuz' | 'dogrudan';
  family_group_no: number | null;
  applications:
    | (ApplicationBaseCols & {
        position_reason_code: string | null;
        position_note: string | null;
        withdrawn_after_lock: boolean;
      })
    | null;
}

interface ResultRowV2 {
  rank: number;
  outcome: 'placed' | 'reserve';
  age_group_key: string;
  candidate_no: number;
  placement_kind: 'kura' | 'dogrudan';
  class_id: string | null;
  applications: (ApplicationBaseCols & { withdrawn_after_lock: boolean }) | null;
  classes: { name: string } | null;
}

interface UnmetRowV2 {
  age_group_key: string;
  candidate_no: number;
  other_candidate_no: number | null;
  kind: string;
}

interface PlacementEventRowV2 {
  kind: 'vacated' | 'reserve_promoted';
  application_id: string;
  from_candidate_no: number | null;
  to_candidate_no: number | null;
  class_id: string | null;
  split: boolean;
  note: string | null;
  created_at: string;
  applications: ApplicationBaseCols | null;
  classes: { name: string } | null;
}

interface LotteryEventRowV2 {
  seq: number;
  kind: string;
  payload: Record<string, unknown>;
  created_at: string;
}

interface HavuzDisiRowV2 {
  id: string;
  child_first_name: string;
  child_last_name: string;
  position_reason_code: string | null;
  position_note: string | null;
}

interface WithdrawnRowV2 {
  child_first_name: string;
  child_last_name: string;
}

// ════════════════════════════════════════════════════════════════════
// G41 Kura v2 Görev 13 düzeltme turu 1 (madde 4, ORTA — kontrolör kararı:
// "projeksiyon tercih") — PROJEKTE EDİLMİŞ tipler: `buildReportPdfV2`
// (KAMUYA/veliye AÇILMASA da imzalı-saklanan resmî tutanak) artık kişi
// bazlı gerekçe kodu/not (`position_reason_code`/`position_note`) TAŞIYAN
// alanları YAPISAL OLARAK HİÇ GÖREMEZ — bu bir yorum İDDİASI DEĞİL,
// derleyici garantisidir: aşağıdaki üç arayüz o alanları TANIMLAMAZ,
// `handleRequest`in v2 dalı fetch SONRASI veriyi bu dar şekle PROJEKTE
// EDER (havuz dışı için `havuzDisiSinifi` ÖNCEDEN uygulanmış hâlde — ham
// `position_reason_code` projeksiyon ADIMINDAN SONRA hiç TAŞINMAZ).
// Denetim eki (`buildAuditAnnexPdf`) TAM tipleri (`EntryRowV2`/
// `HavuzDisiRowV2`/`PlacementEventRowV2`) kullanmaya devam eder — kişi
// bazlı gerekçe kodu YALNIZ orada, personel-only.
// ════════════════════════════════════════════════════════════════════
interface TutanakEntryRow {
  candidate_no: number;
  family_group_no: number | null;
}

interface TutanakHavuzDisiRow {
  child_first_name: string;
  child_last_name: string;
  sinif: HavuzDisiSinifi;
}

interface TutanakPlacementEventRow {
  kind: 'vacated' | 'reserve_promoted';
  to_candidate_no: number | null;
  note: string | null;
}

// G89 Dalga C — okul logosu gömme yardımcısı (`tryEmbedLogo`, C4) gövdesi
// BİREBİR `../_shared/pdf-yazici.ts`ye TAŞINDI (→ `logoGom`, yukarıda
// İTHAL EDİLİR — `document-pdf` EF'iyle PAYLAŞILIR). Fail-open ilkesi
// (logo kolonu boş / indirme hatası / desteklenmeyen biçim / embed hatası
// → `null`, belge LOGOSUZ üretilir) DEĞİŞMEDİ.
async function buildReportPdf(
  lottery: LotteryRow,
  orgName: string,
  orgLogoUrl: string | null,
  payloadHash: string | null,
  results: ResultRow[],
  serviceClient: SupabaseClient,
): Promise<Uint8Array> {
  const kit = await pdfYaziciYukle();
  const fontBytes = base64ToBytes(kit.INTER_REGULAR_BASE64);

  const doc = await kit.PDFDocument.create();
  doc.registerFontkit(kit.fontkit as never);
  // subset:FALSE (BİLEREK) — canlı denemede subset:true, fontkit'in TTF
  // alt-kümeleme (subsetting) kodunu (`TTFSubset.encode`) tetikliyordu ve bu,
  // yerel Deno edge-runtime'ında `InvalidWorkerResponse` (worker çöktü,
  // writeUInt16BE içinde) ile PATLIYORDU — hem değişken (Noto Sans) hem
  // statik (Inter) TTF'lerle AYNI çöküş (canlı kanıt: task-12-report.md,
  // pdf-lib'in GitHub'ında BENZER bir subsetting hatası açık issue olarak
  // kayıtlı: Hopding/pdf-lib#1492). subset:false TAMAMEN FARKLI, çok daha
  // basit bir kod yoluna gider (fontu OLDUĞU GİBİ gömer, glyf/loca/hmtx
  // tablolarını YENİDEN İNŞA ETMEZ) — üretilen PDF birkaç KB yerine ~200 KB
  // (400 KB kaynak TTF'in embedded program biçimi) ama bu, nadir üretilen
  // (kura başına bir kez) bir tutanak PDF'i için TAMAMEN kabul edilebilir bir
  // ödünleşim; Türkçe glif desteği ETKİLENMEZ (fontun TAMAMI gömülür).
  const font = await doc.embedFont(fontBytes, { subset: false });
  const w = new PdfYazici(doc, font);

  // ── 0. Okul logosu (varsa, C4) — okul adının ÜSTÜNE, sabit ~40pt
  // yükseklik + korunan en-boy oranı; yoksa (veya embed başarısızsa) bu
  // adım sessizce ATLANIR ve düzen mevcut haliyle (logosuz) devam eder.
  const logoImage = await logoGom(doc, serviceClient, orgLogoUrl);
  if (logoImage) {
    try {
      w.image(logoImage, { height: 40, gapAfter: 8 });
    } catch {
      // logo çizimi düşerse tutanak logosuz devam eder — tutanak üretimi
      // logo yüzünden ASLA başarısız olmamalı (logoGom'un kendi
      // try/catch'iyle AYNI fail-open ilkesi, w.image çağrısını da kapsar).
    }
  }

  // ── 1. Başlık: okul adı + kura başlığı + dönem ─────────────────────
  w.text(orgName, { size: 16, gapAfter: 2 });
  w.text(lottery.title, { size: 13, gapAfter: 2 });
  w.text(`Dönem: ${lottery.period}`, { size: 10.5, color: MUTED_COLOR, gapAfter: 12 });

  // ── 2. Kontenjan/yedek ──────────────────────────────────────────────
  w.text(`Kontenjan: ${lottery.quota}    Yedek: ${lottery.reserve_count}`, { gapAfter: 12 });

  // ── 3. Katman tanımları ─────────────────────────────────────────────
  w.heading('Öncelik Katmanları');
  const tiers = ((lottery.criteria as { tiers?: string[][] } | null)?.tiers ?? []) as string[][];
  for (const line of buildTierLines(tiers, TIER_KEY_PHRASES_V1)) {
    w.text(line, { gapAfter: 2 });
  }
  w.spacer(8);

  // ── 4. Hash üçlüsü + seed ───────────────────────────────────────────
  w.heading('Bütünlük Kanıtları');
  w.text(`Havuz Özeti (payload hash): ${payloadHash ?? '—'}`, { gapAfter: 2 });
  w.text(`Tohum Özeti (seed hash): ${lottery.seed_hash ?? '—'}`, { gapAfter: 2 });
  w.text(`Tohum (seed): ${lottery.seed ? chunkHex(lottery.seed) : '—'}`, { gapAfter: 2 });
  w.text(`Sonuç Özeti (result hash): ${lottery.result_hash ?? '—'}`, { gapAfter: 2 });
  w.spacer(8);

  // ── 5. İki damga ────────────────────────────────────────────────────
  w.heading('Zaman Damgaları');
  w.text(`Kilitleme Zamanı: ${formatIstanbul(lottery.locked_at)} (İstanbul)`, { gapAfter: 2 });
  w.text(`Çekiliş Zamanı: ${formatIstanbul(lottery.drawn_at)} (İstanbul)`, { gapAfter: 2 });
  w.spacer(8);

  // ── 6. Asil + yedek listeleri ───────────────────────────────────────
  const placed = results.filter((r) => r.outcome === 'placed');
  const reserve = results.filter((r) => r.outcome === 'reserve');

  w.heading('Asil Liste');
  if (placed.length === 0) {
    w.text('—', { gapAfter: 2 });
  } else {
    for (const row of placed) {
      const name = `${row.applications?.child_first_name ?? ''} ${row.applications?.child_last_name ?? ''}`.trim();
      w.text(`${row.rank}. ${name}`, { gapAfter: 1 });
    }
  }
  w.spacer(8);

  w.heading('Yedek Liste');
  if (reserve.length === 0) {
    w.text('—', { gapAfter: 2 });
  } else {
    for (const row of reserve) {
      const name = `${row.applications?.child_first_name ?? ''} ${row.applications?.child_last_name ?? ''}`.trim();
      w.text(`${row.rank}. ${name}`, { gapAfter: 1 });
    }
  }
  w.spacer(12);

  // ── 7. Yöntem satırı (Y7-4: kod ve web adresi yazılmaz) ─────────────
  w.text(`Yöntem: ${beaconModeLabel(lottery.beacon_mode)}`, { gapAfter: 16 });

  // ── 8. 5 imza satırı (ad-unvan boşluklu) ────────────────────────────
  w.heading('İmzalar');
  for (let i = 1; i <= 5; i += 1) {
    w.signatureLine(`${i}) İmza:`);
  }

  // ── 9. Sayfa numarası (tüm sayfalar) ────────────────────────────────
  w.finishWithPageNumbers();

  return doc.save();
}

// ════════════════════════════════════════════════════════════════════
// G41 Kura v2 Görev 13 — v2 tutanağı (spec §8 md.1-10 AYNEN, 10 bölüm) +
// ayrı denetim eki. `criteria.version===2` olan kuralarda `buildReportPdf`
// (v1, YUKARIDA, DEĞİŞMEDİ) YERİNE bu ikili çağrılır (handleRequest'teki
// dallanma). Komisyon/imza/hash/beacon alanları §4.1'in AYNEN kolon
// adlarından okunur; kişi bazlı gerekçe kodu (position_reason_code) ve
// sağlık/kaynaştırma bilgisi (special_education) BU FONKSİYONA HİÇ
// PARAMETRE OLARAK GEÇMEZ (yalnız `buildAuditAnnexPdf`e) — KVKK (E2) +
// spec §8 md.5/6 "kişi bazlı gerekçe kodu YOK" kuralının yapısal garantisi.
// ════════════════════════════════════════════════════════════════════
function groupLabelMapFrom(criteriaV2: CriteriaV2): Map<string, string> {
  return new Map(criteriaV2.age_groups.map((g) => [g.key, g.label]));
}

async function buildReportPdfV2(
  lottery: LotteryRow,
  orgName: string,
  orgLogoUrl: string | null,
  snapshot: { payload_hash: string | null; lock_no: number } | null,
  results: ResultRowV2[],
  entries: TutanakEntryRow[],
  unmet: UnmetRowV2[],
  placementEvents: TutanakPlacementEventRow[],
  events: LotteryEventRowV2[],
  havuzDisiApps: TutanakHavuzDisiRow[],
  serviceClient: SupabaseClient,
): Promise<Uint8Array> {
  const criteriaV2 = lottery.criteria as unknown as CriteriaV2;
  const groupOrder = criteriaV2.age_groups.map((g) => g.key);
  const groupLabel = groupLabelMapFrom(criteriaV2);
  const groupLabelOf = (key: string) => groupLabel.get(key) ?? key;

  const kit = await pdfYaziciYukle();
  const fontBytes = base64ToBytes(kit.INTER_REGULAR_BASE64);
  const doc = await kit.PDFDocument.create();
  doc.registerFontkit(kit.fontkit as never);
  // subset:false — Görev 12'nin canlı-kanıtlı çözümü AYNEN (yukarıdaki
  // `buildReportPdf`nin BAŞLIK yorumu, tekrarlanmaz).
  const font = await doc.embedFont(fontBytes, { subset: false });
  const w = new PdfYazici(doc, font);

  // ── 0. Okul logosu ───────────────────────────────────────────────────
  const logoImage = await logoGom(doc, serviceClient, orgLogoUrl);
  if (logoImage) {
    try {
      w.image(logoImage, { height: 40, gapAfter: 8 });
    } catch {
      // fail-open — yukarıdaki `buildReportPdf`yle AYNI ilke.
    }
  }

  // ── §8 md.1: kimlik/komisyon/onaylayan ───────────────────────────────
  w.text(orgName, { size: 16, gapAfter: 2 });
  w.text(`${lottery.title} — Kura Tutanağı`, { size: 13, gapAfter: 2 });
  w.text(`Dönem: ${lottery.period}`, { size: 10.5, color: MUTED_COLOR, gapAfter: 2 });
  w.text(`Tören tarih-saati: ${formatIstanbul(lottery.ceremony_at)} (İstanbul)`, { gapAfter: 2 });
  w.text(`Durum: ${lottery.status === 'approved' ? 'Onaylandı' : 'Çekildi (onay bekliyor)'}`, { gapAfter: 8 });

  const notes = (lottery.ceremony_notes ?? {}) as Record<string, unknown>;
  const onaylayanUnvan = typeof notes.onaylayan_unvan === 'string' ? notes.onaylayan_unvan : null;
  w.heading(TUTANAK_SECTION_HEADINGS[0]);
  const members = lottery.commission_members ?? [];
  if (members.length === 0) {
    w.text('Komisyon üyesi kaydı yok.', { gapAfter: 2 });
  } else {
    for (const member of members) w.text(`• ${member}`, { gapAfter: 1 });
  }
  w.text(`Onaylayan (unvan): ${onaylayanUnvan ?? '—'}`, { gapAfter: 2 });
  w.spacer(8);

  // ── §8 md.2: kurallar ─────────────────────────────────────────────────
  w.heading(TUTANAK_SECTION_HEADINGS[1]);
  w.text(`Şablon: ${templateLabel(criteriaV2.template)}`, { gapAfter: 2 });
  w.text(`Referans tarih: ${formatCalendarDate(criteriaV2.reference_date)}`, { gapAfter: 4 });
  for (const g of criteriaV2.age_groups) {
    w.text(
      `${g.label} (${g.key}) — ${g.min_months}-${g.max_months} ay — Kontenjan: ${g.quota}, Yedek: ${g.reserve_count}`,
      { gapAfter: 1 },
    );
  }
  w.spacer(4);
  w.text('Öncelik katmanları:', { gapAfter: 2 });
  for (const line of buildTierLines(criteriaV2.priority_tiers, TIER_KEY_PHRASES_V2)) {
    w.text(line, { gapAfter: 1 });
  }
  w.spacer(4);
  w.text(`Aile birlikte çekilme: ${criteriaV2.family_unit ? 'Açık' : 'Kapalı'}`, { gapAfter: 2 });
  w.text(KOVA_KURALI_ACIKLAMA, { gapAfter: 2 });
  w.text(KADER_BAGLAMA_CUMLESI, { gapAfter: 4 });
  w.text(
    `Denge: Cinsiyet ${criteriaV2.balance?.gender ? 'açık' : 'kapalı'}, Yaş ${criteriaV2.balance?.age ? 'açık' : 'kapalı'}`,
    { gapAfter: 2 },
  );
  w.text(
    `Tavanlar: Sınıf başına kaynaştırma en fazla ${criteriaV2.inclusion_max_per_class}, sınıf kapasitesi en fazla ${criteriaV2.class_capacity_max}`,
    { gapAfter: 4 },
  );
  w.text('Takvim:', { gapAfter: 2 });
  w.text(`  Kesin kayıt başlangıç: ${formatCalendarDate(notes.kesin_kayit_baslangic as string | undefined)}`, {
    gapAfter: 1,
  });
  w.text(`  Kesin kayıt bitiş: ${formatCalendarDate(notes.kesin_kayit_bitis as string | undefined)}`, { gapAfter: 1 });
  w.text(`  Yedek çağırma bitiş: ${formatCalendarDate(notes.yedek_cagirma_bitis as string | undefined)}`, {
    gapAfter: 1,
  });
  w.text(
    `  İtiraz süresi: ${typeof notes.itiraz_suresi_gun === 'number' ? `${notes.itiraz_suresi_gun} gün` : '—'}`,
    { gapAfter: 2 },
  );
  w.spacer(8);

  // ── §8 md.3: kilit kanıtları ────────────────────────────────────────
  w.heading(TUTANAK_SECTION_HEADINGS[2]);
  w.text(`Kilitleme zamanı: ${formatIstanbul(lottery.locked_at)} (İstanbul) — Kilit no: ${lottery.lock_no}`, {
    gapAfter: 2,
  });

  const lockedEvent = [...events].reverse().find((e) => e.kind === 'locked');
  const lockedPayload = (lockedEvent?.payload ?? {}) as Record<string, unknown>;
  const lockedGroups = (lockedPayload.groups as { key: string; count: number; direct: number; se_count: number }[]) ?? [];
  w.text(`Toplam aday sayısı: ${typeof lockedPayload.entry_count === 'number' ? lockedPayload.entry_count : entries.length}`, {
    gapAfter: 2,
  });
  for (const key of groupOrder) {
    const g = lockedGroups.find((x) => x.key === key);
    w.text(kilitGrupSatiri(groupLabelOf(key), g), { gapAfter: 1 });
  }
  w.spacer(4);
  w.text(`Kural özeti (rules hash): ${lottery.rules_hash ? chunkHex(lottery.rules_hash) : '—'}`, { gapAfter: 2 });
  w.text(`Havuz özeti (payload hash): ${snapshot?.payload_hash ? chunkHex(snapshot.payload_hash) : '—'}`, {
    gapAfter: 2,
  });
  w.text(`Tohum özeti (seed hash): ${lottery.seed_hash ? chunkHex(lottery.seed_hash) : '—'}`, { gapAfter: 2 });
  w.text(`Beacon zinciri: ${lottery.beacon_chain ?? '—'} — Tur: ${lottery.beacon_round ?? '—'}`, { gapAfter: 4 });

  const lockHistory = events.filter((e) => e.kind === 'unlocked' || e.kind === 'rescheduled');
  if (lockHistory.length > 0) {
    w.text('Kilit açma / erteleme geçmişi:', { gapAfter: 2 });
    for (const e of lockHistory) {
      const p = e.payload as Record<string, unknown>;
      if (e.kind === 'unlocked') {
        w.text(
          `  Kilit açıldı (#${p.unlock_count ?? '—'}) — Sebep: ${unlockReasonLabel(p.reason_code as string | undefined)} (${p.reason_code ?? '—'})`,
          { gapAfter: 1 },
        );
      } else {
        w.text(
          `  Ertelendi — Sebep: ${rescheduleReasonLabel(p.reason_code as string | undefined)} (${p.reason_code ?? '—'}) — yeni tören: ${formatIstanbul((p.new_ceremony_at as string) ?? null)}`,
          { gapAfter: 1 },
        );
      }
    }
  }
  w.spacer(8);

  // ── §8 md.4: tören kanıtları ────────────────────────────────────────
  w.heading(TUTANAK_SECTION_HEADINGS[3]);
  w.text(`Çekiliş zamanı: ${formatIstanbul(lottery.drawn_at)} (İstanbul)`, { gapAfter: 2 });
  w.text(`Yöntem: ${beaconModeLabel(lottery.beacon_mode)}`, { gapAfter: 2 });
  // Düzeltme turu 1 (madde 3, YÜKSEK) — beacon imzası/randomness YALNIZ
  // drand modunda anlamlıdır (mod, imzanın VARLIĞINA göre TÜRETİLİR —
  // 20260829160000_g41_cekim_rpc.sql), ama salon entropisi §5.0 gereği
  // MODDAN BAĞIMSIZ mix_seed'e girebilir — `salonEntropiSatiri` bu satırı
  // yalnız `salon_entropy` doluysa (HANGİ modda olursa olsun) basar.
  if (lottery.beacon_mode === 'drand') {
    w.text(`Beacon imzası: ${lottery.beacon_signature ? chunkHex(lottery.beacon_signature) : '—'}`, { gapAfter: 2 });
    w.text(`Beacon randomness: ${lottery.beacon_randomness ? chunkHex(lottery.beacon_randomness) : '—'}`, {
      gapAfter: 2,
    });
  }
  const salonSatiri = salonEntropiSatiri(lottery.salon_entropy, lottery.salon_entropy_method);
  if (salonSatiri) {
    w.text(salonSatiri, { gapAfter: 2 });
  }
  w.text(`Okul tohumu (seed): ${lottery.seed ? chunkHex(lottery.seed) : '—'}`, { gapAfter: 2 });
  w.text(MIX_SEED_FORMULU, { gapAfter: 2 });
  w.text(`Karma tohum (mix seed): ${lottery.mix_seed ? chunkHex(lottery.mix_seed) : '—'}`, { gapAfter: 2 });
  w.text(`Sonuç özeti (result hash): ${lottery.result_hash ? chunkHex(lottery.result_hash) : '—'}`, { gapAfter: 2 });
  w.text(`Dağıtım özeti (assignment hash): ${lottery.assignment_hash ? chunkHex(lottery.assignment_hash) : '—'}`, {
    gapAfter: 2,
  });
  w.spacer(8);

  // ── §8 md.5: doğrudan yerleştirme (KİŞİ BAZLI gerekçe kodu YOK) ──────
  w.heading(TUTANAK_SECTION_HEADINGS[4]);
  w.text(DOGRUDAN_DAYANAK_CUMLESI, { gapAfter: 4 });
  const dogrudanPlaced = results.filter((r) => r.placement_kind === 'dogrudan' && r.outcome === 'placed');
  if (dogrudanPlaced.length === 0) {
    w.text('—', { gapAfter: 2 });
  } else {
    for (const r of dogrudanPlaced) {
      const name = `${r.applications?.child_first_name ?? ''} ${r.applications?.child_last_name ?? ''}`.trim();
      w.text(`${groupLabelOf(r.age_group_key)} — Sıra ${r.rank} — Aday No ${r.candidate_no} — ${name}`, {
        gapAfter: 1,
      });
    }
  }
  w.spacer(8);

  // ── §8 md.6: havuz dışı (YALNIZ üç sınıf, sağlık kodu YOK) ───────────
  w.heading(TUTANAK_SECTION_HEADINGS[5]);
  if (havuzDisiApps.length === 0) {
    w.text('—', { gapAfter: 2 });
  } else {
    havuzDisiApps.forEach((a, index) => {
      const name = `${a.child_first_name} ${a.child_last_name}`.trim();
      // Düzeltme turu 1 (madde 4, ORTA) — `a.sinif` ÖNCEDEN (handleRequest'in
      // v2 dalında, projeksiyon adımında) `havuzDisiSinifi` ile indirgenmiş;
      // ham `position_reason_code` bu fonksiyona hiç TAŞINMAZ (TutanakHavuzDisiRow).
      w.text(`Sıra ${index + 1} — ${name} — Sınıf: ${a.sinif}`, { gapAfter: 1 });
    });
  }
  w.spacer(8);

  // ── §8 md.7: grup başına Asil / Yedek ────────────────────────────────
  w.heading(TUTANAK_SECTION_HEADINGS[6]);
  for (const key of groupOrder) {
    const groupResults = results.filter((r) => r.age_group_key === key);
    const placed = groupResults.filter((r) => r.outcome === 'placed');
    const reserve = groupResults.filter((r) => r.outcome === 'reserve');

    w.text(groupLabelOf(key), { size: 11.5, gapAfter: 2 });
    w.text('Asil:', { size: 9.5, color: MUTED_COLOR, gapAfter: 1 });
    if (placed.length === 0) {
      w.text('—', { gapAfter: 1 });
    } else {
      for (const r of placed) {
        const name = `${r.applications?.child_first_name ?? ''} ${r.applications?.child_last_name ?? ''}`.trim();
        const isaret = cekildiIsareti(r.applications?.withdrawn_after_lock ?? false);
        w.text(
          `  ${r.rank}. Aday No ${r.candidate_no} — ${name}${isaret} — Sınıf: ${r.classes?.name ?? '—'}`,
          { gapAfter: 1 },
        );
      }
    }
    w.text('Yedek:', { size: 9.5, color: MUTED_COLOR, gapAfter: 1 });
    if (reserve.length === 0) {
      w.text('—', { gapAfter: 2 });
    } else {
      for (const r of reserve) {
        const name = `${r.applications?.child_first_name ?? ''} ${r.applications?.child_last_name ?? ''}`.trim();
        const isaret = cekildiIsareti(r.applications?.withdrawn_after_lock ?? false);
        w.text(`  ${r.rank}. Aday No ${r.candidate_no} — ${name}${isaret}`, { gapAfter: 1 });
      }
    }
    w.spacer(4);
  }
  w.spacer(4);

  // ── §8 md.8: karşılanamayanlar + gevşetmeler ─────────────────────────
  w.heading(TUTANAK_SECTION_HEADINGS[7]);
  // Düzeltme turu 1 (madde 1, BLOKER — KVKK): `kaynastirma_tavani` unmet
  // satırları BU FONKSİYONDA (`buildKarsilanamayanlarLines`, sozlesme.ts)
  // KİŞİ BAZLI OLARAK YAZILMAZ — yalnız grup toplamı. Toplam KANONİK
  // kaynak `lottery_events{kind:'unmet_summary'}` (motorun kendi çıktısı),
  // kişi bazlı `lottery_unmet_requests` satır SAYISI DEĞİL.
  const familyGroupByCandidate = new Map<number, number | null>();
  for (const e of entries) familyGroupByCandidate.set(e.candidate_no, e.family_group_no);
  const notesByFamilyGroup = new Map<number, string[]>();
  for (const pe of placementEvents) {
    if (pe.kind !== 'reserve_promoted' || pe.to_candidate_no === null) continue;
    const fam = familyGroupByCandidate.get(pe.to_candidate_no);
    if (fam === null || fam === undefined) continue;
    const list = notesByFamilyGroup.get(fam) ?? [];
    list.push(pe.note ?? '');
    notesByFamilyGroup.set(fam, list);
  }
  const aileBolunduNotesByCandidateNo: Record<number, readonly string[]> = {};
  for (const u of unmet) {
    if (u.kind !== 'aile_bolundu') continue;
    const fam = familyGroupByCandidate.get(u.candidate_no);
    aileBolunduNotesByCandidateNo[u.candidate_no] =
      fam !== null && fam !== undefined ? (notesByFamilyGroup.get(fam) ?? []) : [];
  }

  const kaynastirmaCountByGroup: Record<string, number> = {};
  for (const e of events) {
    if (e.kind !== 'unmet_summary') continue;
    const p = e.payload as Record<string, unknown>;
    const key = typeof p.group === 'string' ? p.group : null;
    if (key) kaynastirmaCountByGroup[key] = typeof p.kaynastirma_tavani === 'number' ? p.kaynastirma_tavani : 0;
  }

  const groupLabels: Record<string, string> = {};
  for (const key of groupOrder) groupLabels[key] = groupLabelOf(key);

  for (const line of buildKarsilanamayanlarLines({
    unmet,
    groupOrder,
    groupLabels,
    kaynastirmaCountByGroup,
    aileBolunduNotesByCandidateNo,
  })) {
    w.text(line, { gapAfter: 1 });
  }
  w.spacer(4);

  const relaxed = events.filter((e) => e.kind === 'constraint_relaxed');
  w.text('Gevşetilen kısıtlar:', { gapAfter: 2 });
  if (relaxed.length === 0) {
    w.text('—', { gapAfter: 2 });
  } else {
    for (const e of relaxed) {
      const p = e.payload as Record<string, unknown>;
      const rule = typeof p.rule === 'string' ? p.rule : '';
      const grp = typeof p.group === 'string' ? groupLabelOf(p.group) : '—';
      w.text(`  ${grp} — ${constraintRuleLabel(rule)}`, { gapAfter: 1 });
    }
  }
  w.spacer(8);

  // ── §8 md.9: rastgelelik kaynağı (Y7-4: kod ve web adresi yazılmaz) ──
  w.heading(TUTANAK_SECTION_HEADINGS[8]);
  w.text(
    lottery.beacon_mode === 'drand'
      ? `Rastgelelik kaynağı: drand ${lottery.beacon_chain ?? '—'} zinciri, tur ${lottery.beacon_round ?? '—'}.`
      : 'Rastgelelik kaynağı: salonda üretilen değer (Tören Kanıtları bölümünde yazılıdır).',
    { gapAfter: 2 },
  );
  w.text('Bu tutanaktaki özetler ve rastgelelik değeriyle çekiliş bağımsız olarak yeniden hesaplanabilir.', {
    gapAfter: 16,
  });

  // ── §8 md.10: imza satırları (komisyon öndolu + 5'e tamamla) ─────────
  w.heading(TUTANAK_SECTION_HEADINGS[9]);
  const signatureCount = Math.max(5, members.length);
  for (let i = 1; i <= signatureCount; i += 1) {
    w.signatureLine(`${i}) İmza:`, members[i - 1]);
  }

  // ── sayfa numarası ────────────────────────────────────────────────────
  w.finishWithPageNumbers();

  return doc.save();
}

// ════════════════════════════════════════════════════════════════════
// Denetim eki (`…/{id}-ek.pdf`, yalnız `lottery.manage`) — spec §8 son
// paragraf: kişi bazlı gerekçe kodları, sapmalar (placement_events),
// vazgeçmeler. Logo GÖMÜLMEZ (iç belge, veliye gösterilmez).
// ════════════════════════════════════════════════════════════════════
async function buildAuditAnnexPdf(
  lottery: LotteryRow,
  orgName: string,
  entries: EntryRowV2[],
  havuzDisiApps: HavuzDisiRowV2[],
  placementEvents: PlacementEventRowV2[],
  withdrawnApps: WithdrawnRowV2[],
  unmet: UnmetRowV2[],
): Promise<Uint8Array> {
  const criteriaV2 = lottery.criteria as unknown as CriteriaV2;
  const groupLabel = groupLabelMapFrom(criteriaV2);
  const groupLabelOf = (key: string) => groupLabel.get(key) ?? key;

  const kit = await pdfYaziciYukle();
  const fontBytes = base64ToBytes(kit.INTER_REGULAR_BASE64);
  const doc = await kit.PDFDocument.create();
  doc.registerFontkit(kit.fontkit as never);
  const font = await doc.embedFont(fontBytes, { subset: false });
  const w = new PdfYazici(doc, font);

  w.text(orgName, { size: 16, gapAfter: 2 });
  w.text(`${lottery.title} — Denetim Eki`, { size: 13, gapAfter: 2 });
  w.text(`Dönem: ${lottery.period}`, { size: 10.5, color: MUTED_COLOR, gapAfter: 4 });
  w.text('Bu belge YALNIZ personel içindir; kişi bazlı gerekçe kodları içerir, kamuya açılmaz.', {
    size: 9,
    color: MUTED_COLOR,
    gapAfter: 12,
  });

  // ── kişi bazlı gerekçe kodları — doğrudan ────────────────────────────
  w.heading('Kişi Bazlı Gerekçe Kodları — Doğrudan Yerleştirme');
  const dogrudanEntries = entries.filter((e) => e.position === 'dogrudan');
  if (dogrudanEntries.length === 0) {
    w.text('—', { gapAfter: 2 });
  } else {
    for (const e of dogrudanEntries) {
      const name = `${e.applications?.child_first_name ?? ''} ${e.applications?.child_last_name ?? ''}`.trim();
      const kod = e.applications?.position_reason_code ?? null;
      const not = e.applications?.position_note;
      w.text(
        `${groupLabelOf(e.age_group_key)} — Aday No ${e.candidate_no} — ${name} — ${positionReasonLabel(kod)}${not ? ` (${not})` : ''}`,
        { gapAfter: 1 },
      );
    }
  }
  w.spacer(8);

  // ── kişi bazlı gerekçe kodları — havuz dışı ──────────────────────────
  w.heading('Kişi Bazlı Gerekçe Kodları — Havuz Dışı');
  if (havuzDisiApps.length === 0) {
    w.text('—', { gapAfter: 2 });
  } else {
    for (const a of havuzDisiApps) {
      const name = `${a.child_first_name} ${a.child_last_name}`.trim();
      w.text(
        `${name} — ${positionReasonLabel(a.position_reason_code)}${a.position_note ? ` (${a.position_note})` : ''}`,
        { gapAfter: 1 },
      );
    }
  }
  w.spacer(8);

  // ── karşılanamayan istekler (kişi bazlı) — düzeltme turu 2, madde 1 ──
  // Tutanaktaki `buildKarsilanamayanlarLines` (index.ts:buildReportPdfV2)
  // `kaynastirma_tavani`yi BİLEREK kişi bazlı YAZMAZ (KVKK bekçisi, düzeltme
  // turu 1 madde 1) — bu satırın PERSONEL-ONLY karşılığı burada, TÜM
  // kind'lerle (kaynastirma_tavani DAHİL) verilir: kaynaştırma tavanı
  // gevşetilen çocuklar için denetim izi geri gelsin.
  w.heading('Karşılanamayan İstekler (kişi bazlı)');
  const candidateNames: Record<number, string> = {};
  for (const e of entries) {
    candidateNames[e.candidate_no] = `${e.applications?.child_first_name ?? ''} ${e.applications?.child_last_name ?? ''}`.trim();
  }
  for (const line of buildKisiBazliKarsilanamayanlarLines({
    unmet,
    groupLabels: Object.fromEntries(
      criteriaV2.age_groups.map((g) => [g.key, g.label]),
    ),
    candidateNames,
  })) {
    w.text(line, { gapAfter: 1 });
  }
  w.spacer(8);

  // ── sapmalar — placement_events (vacated/reserve_promoted) ad-soyadla ─
  w.heading('Sapmalar (Boşalma / Yedekten Terfi)');
  if (placementEvents.length === 0) {
    w.text('Kayıtlı sapma yok.', { gapAfter: 2 });
  } else {
    for (const pe of placementEvents) {
      const name = `${pe.applications?.child_first_name ?? ''} ${pe.applications?.child_last_name ?? ''}`.trim();
      const zaman = formatIstanbul(pe.created_at);
      if (pe.kind === 'vacated') {
        w.text(
          `${zaman} — ${placementEventKindLabel('vacated')} — ${name} (Aday No ${pe.from_candidate_no ?? '—'}) — Sınıf: ${pe.classes?.name ?? '—'}${pe.note ? ` — ${pe.note}` : ''}`,
          { gapAfter: 1 },
        );
      } else {
        w.text(
          `${zaman} — ${placementEventKindLabel('reserve_promoted')} — ${name} (Aday No ${pe.from_candidate_no ?? '—'} → ${pe.to_candidate_no ?? '—'}) — Sınıf: ${pe.classes?.name ?? '—'} — Bölündü: ${pe.split ? 'Evet' : 'Hayır'}${pe.note ? ` — ${pe.note}` : ''}`,
          { gapAfter: 1 },
        );
      }
    }
  }
  w.spacer(8);

  // ── vazgeçmeler — withdrawn_after_lock=true ──────────────────────────
  w.heading('Vazgeçmeler (Kilit Sonrası)');
  if (withdrawnApps.length === 0) {
    w.text('Kayıtlı vazgeçme yok.', { gapAfter: 2 });
  } else {
    for (const a of withdrawnApps) {
      w.text(`${a.child_first_name} ${a.child_last_name}`.trim(), { gapAfter: 1 });
    }
  }

  w.finishWithPageNumbers();

  return doc.save();
}

async function handleRequest(req: Request): Promise<Response> {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json(405, { error: 'bilinmeyen' });

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return json(400, { error: 'gecersiz_girdi' });
  }

  const authHeader = req.headers.get('Authorization');
  if (!authHeader) return json(401, { error: 'yetkisiz' });

  const orgId = typeof body.organization_id === 'string' ? body.organization_id : null;
  const lotteryId = typeof body.lottery_id === 'string' ? body.lottery_id : null;
  if (!orgId || !lotteryId) return json(400, { error: 'gecersiz_girdi' });

  const userClient = createClient(
    Deno.env.get('SUPABASE_URL') ?? '',
    Deno.env.get('SUPABASE_ANON_KEY') ?? '',
    { global: { headers: { Authorization: authHeader } } },
  );

  // G41 Kura v2 Görev 13 — select listesi v2 kolonlarını (§4.1 AYNEN)
  // KAPSAR; v1 satırlarında bunlar `null` gelir (migration `add column`,
  // geriye dönük NULL) — v1 dalı bu fazla alanları OKUMAZ (buildReportPdf
  // imzası DEĞİŞMEDİ), tek sorguyu ikiye BÖLMEMEK için over-fetch bilinçli.
  const { data: lottery, error: lotteryError } = await userClient
    .from('lotteries')
    .select(
      'id,organization_id,location_id,title,period,quota,reserve_count,criteria,status,seed_hash,seed,' +
        'result_hash,locked_at,drawn_at,ceremony_at,lock_no,unlock_count,beacon_chain,beacon_round,' +
        'beacon_signature,beacon_randomness,beacon_mode,salon_entropy,salon_entropy_method,mix_seed,rules_hash,' +
        'assignment_hash,commission_members,ceremony_notes',
    )
    .eq('id', lotteryId)
    .eq('organization_id', orgId)
    .maybeSingle();

  if (lotteryError) {
    console.error('lottery-report: lotteryError', JSON.stringify(lotteryError));
    return json(500, { error: 'bilinmeyen' });
  }
  if (!lottery) return json(404, { error: 'kura_bulunamadi' });

  const lotteryRow = lottery as unknown as LotteryRow;
  if (lotteryRow.status !== 'drawn' && lotteryRow.status !== 'approved') {
    return json(409, { error: 'gecersiz_durum' });
  }

  // service-role client — hem C4'ün logo indirmesi (org-logos, PUBLIC bucket
  // ama mevcut istemciyle TUTARLI) hem de aşağıdaki tutanak yüklemesi
  // (documents, PRIVATE bucket, RLS bypass ZORUNLU) için TEK istemci.
  const serviceClient = createClient(
    Deno.env.get('SUPABASE_URL') ?? '',
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
  );

  // ── v1/v2 dallanma (Görev 13 — spec "v1 dalı mevcut bölümlerle ESKİ
  //    davranışıyla çalışmaya devam eder, v2 dalları yalnız version=2'de") ─
  const isV2 = isV2Criteria(lotteryRow.criteria);

  if (!isV2) {
    // ── v1 (Görev 12'den DEVİR) — AŞAĞIDAKİ ÜÇ SORGU orijinal `Promise.all`
    //    KALIBINA AYNEN geri döndürüldü (düzeltme turu 1, madde 7, DÜŞÜK —
    //    ilk teslimde YANLIŞLIKLA üç ardışık `await`e bölünmüştü; davranış
    //    aynı sonucu üretse de paralel sorgu AVANTAJINI kaybediyordu). ─────
    const [{ data: org }, { data: snapshot }, { data: results, error: resultsError }] = await Promise.all([
      userClient.from('organizations').select('name,logo_url').eq('id', orgId).maybeSingle(),
      userClient.from('lottery_snapshots').select('payload_hash').eq('lottery_id', lotteryId).maybeSingle(),
      userClient
        .from('lottery_results')
        .select('rank,outcome,applications(child_first_name,child_last_name)')
        .eq('organization_id', orgId)
        .eq('lottery_id', lotteryId)
        .order('rank', { ascending: true }),
    ]);

    if (resultsError) {
      console.error('lottery-report: resultsError', JSON.stringify(resultsError));
      return json(500, { error: 'bilinmeyen' });
    }

    let pdfBytes: Uint8Array;
    try {
      pdfBytes = await buildReportPdf(
        lotteryRow,
        org?.name ?? '',
        org?.logo_url ?? null,
        snapshot?.payload_hash ?? null,
        (results ?? []) as unknown as ResultRow[],
        serviceClient,
      );
    } catch (e) {
      console.error('lottery-report: buildReportPdf hata', e instanceof Error ? (e.stack ?? e.message) : String(e));
      return json(500, { error: 'bilinmeyen' });
    }

    const path = `${orgId}/kura-tutanaklari/${lotteryId}.pdf`;
    const { error: uploadError } = await serviceClient.storage.from('documents').upload(path, pdfBytes, {
      contentType: 'application/pdf',
      upsert: true,
    });

    if (uploadError) {
      console.error('lottery-report: uploadError', JSON.stringify(uploadError));
      return json(500, { error: 'bilinmeyen' });
    }

    return json(200, { path });
  }

  // ── v2 (Görev 13) — tutanak (10 bölüm, §8 AYNEN) + ayrı denetim eki. ──
  const [
    { data: org },
    { data: snapshot },
    { data: results, error: resultsError },
    { data: entries, error: entriesError },
    { data: unmet, error: unmetError },
    { data: placementEvents, error: placementEventsError },
    { data: events, error: eventsError },
    { data: havuzDisiApps, error: havuzDisiError },
    { data: withdrawnApps, error: withdrawnError },
  ] = await Promise.all([
    userClient.from('organizations').select('name,logo_url').eq('id', orgId).maybeSingle(),
    userClient
      .from('lottery_snapshots')
      .select('payload_hash,lock_no')
      .eq('lottery_id', lotteryId)
      .order('lock_no', { ascending: false })
      .limit(1)
      .maybeSingle(),
    userClient
      .from('lottery_results')
      .select(
        'rank,outcome,age_group_key,candidate_no,placement_kind,class_id,' +
          'applications(child_first_name,child_last_name,withdrawn_after_lock),classes(name)',
      )
      .eq('organization_id', orgId)
      .eq('lottery_id', lotteryId)
      .order('age_group_key', { ascending: true })
      .order('rank', { ascending: true }),
    userClient
      .from('lottery_entries')
      .select(
        'candidate_no,application_id,age_group_key,position,family_group_no,' +
          'applications(child_first_name,child_last_name,position_reason_code,position_note,withdrawn_after_lock)',
      )
      .eq('organization_id', orgId)
      .eq('lottery_id', lotteryId)
      .order('candidate_no', { ascending: true }),
    userClient
      .from('lottery_unmet_requests')
      .select('age_group_key,candidate_no,other_candidate_no,kind')
      .eq('organization_id', orgId)
      .eq('lottery_id', lotteryId)
      .order('created_at', { ascending: true }),
    userClient
      .from('lottery_placement_events')
      .select(
        'kind,application_id,from_candidate_no,to_candidate_no,class_id,split,note,created_at,' +
          'applications(child_first_name,child_last_name),classes(name)',
      )
      .eq('organization_id', orgId)
      .eq('lottery_id', lotteryId)
      .order('created_at', { ascending: true }),
    userClient
      .from('lottery_events')
      .select('seq,kind,payload,created_at')
      .eq('organization_id', orgId)
      .eq('lottery_id', lotteryId)
      .order('seq', { ascending: true }),
    // havuz dışı: `lottery_entries`de HİÇ YOK (§4.2 havuz sorgusu yalnız
    // 'havuz'/'dogrudan' pozisyonlarını çeker) — dönem+lokasyon üzerinden
    // DOĞRUDAN `applications`tan okunur. Düzeltme turu 1 (madde 5, ORTA) —
    // `status='pending'` BİLİNÇLİ olarak eklendi (spec §4.2: "havuz_disi
    // pending kalır") — üçlü kapsam (org+period+location+position+status
    // pending+deleted_at null) sabit tutulur ki `upsert:true` ile bir
    // tutanağın YENİDEN üretimi (ör. "Onayla"ya tekrar basma) İÇERİĞİ
    // ZAMANLA KAYMASIN (ör. anonimleştirme cron'unun status'u
    // değiştirmesi/deleted_at yazması gibi SONRAKİ bir durum değişikliği
    // aynı tutanağı FARKLI göstermesin). Bu kapsam TAM DRİFTSİZLİK
    // GARANTİ ETMEZ (withdrawn_after_lock aşağıda AYNI ilkeyle
    // sabitlenir, ama tazeleme sonrası bayrak sıfırlanabilir) — bilinen
    // sınır, task-13-report.md'de not düşülür.
    userClient
      .from('applications')
      .select('id,child_first_name,child_last_name,position_reason_code,position_note')
      .eq('organization_id', orgId)
      .eq('period', lotteryRow.period)
      .eq('location_id', lotteryRow.location_id)
      .eq('lottery_position', 'havuz_disi')
      .eq('status', 'pending')
      .is('deleted_at', null)
      .order('child_last_name', { ascending: true }),
    // vazgeçmeler (denetim eki) — §5.7 bayrağı hâlâ AÇIK olan başvurular
    // (tazeleme sonrası bayrak sıfırlanır — bu liste "henüz uzlaştırılmamış
    // + unlock'ta sıfırlanan" vazgeçmeleri kapsar; annex "sapmalar" bölümü
    // (placement_events) bunun MEKANİK sonucudur, İKİSİ AYRI). Düzeltme
    // turu 1 (madde 5) — `deleted_at is null` eklendi (havuz-dışı
    // sorgusuyla AYNI ilke: silinmiş bir başvuru vazgeçme listesinde
    // GÖRÜNMEMELİ).
    userClient
      .from('applications')
      .select('child_first_name,child_last_name')
      .eq('organization_id', orgId)
      .eq('period', lotteryRow.period)
      .eq('location_id', lotteryRow.location_id)
      .eq('withdrawn_after_lock', true)
      .is('deleted_at', null)
      .order('child_last_name', { ascending: true }),
  ]);

  for (const [adi, hata] of [
    ['resultsError', resultsError],
    ['entriesError', entriesError],
    ['unmetError', unmetError],
    ['placementEventsError', placementEventsError],
    ['eventsError', eventsError],
    ['havuzDisiError', havuzDisiError],
    ['withdrawnError', withdrawnError],
  ] as const) {
    if (hata) {
      console.error(`lottery-report: ${adi}`, JSON.stringify(hata));
      return json(500, { error: 'bilinmeyen' });
    }
  }

  const entriesFull = (entries ?? []) as unknown as EntryRowV2[];
  const placementEventsFull = (placementEvents ?? []) as unknown as PlacementEventRowV2[];
  const havuzDisiAppsFull = (havuzDisiApps ?? []) as unknown as HavuzDisiRowV2[];

  // Düzeltme turu 1 (madde 4, ORTA) — PROJEKSİYON: tutanağa (`buildReportPdfV2`)
  // geçen üç dizi, kişi bazlı gerekçe kodu/not TAŞIMAYAN dar tiplere burada
  // (fetch SONRASI, render ÖNCESİ) İNDİRGENİR. Denetim eki TAM dizileri
  // (yukarıdaki `*Full`) kullanmaya devam eder.
  const entriesTutanak: TutanakEntryRow[] = entriesFull.map((e) => ({
    candidate_no: e.candidate_no,
    family_group_no: e.family_group_no,
  }));
  const placementEventsTutanak: TutanakPlacementEventRow[] = placementEventsFull.map((pe) => ({
    kind: pe.kind,
    to_candidate_no: pe.to_candidate_no,
    note: pe.note,
  }));
  const havuzDisiAppsTutanak: TutanakHavuzDisiRow[] = havuzDisiAppsFull.map((a) => ({
    child_first_name: a.child_first_name,
    child_last_name: a.child_last_name,
    sinif: havuzDisiSinifi(a.position_reason_code),
  }));

  let pdfBytes: Uint8Array;
  let annexBytes: Uint8Array;
  try {
    pdfBytes = await buildReportPdfV2(
      lotteryRow,
      org?.name ?? '',
      org?.logo_url ?? null,
      (snapshot as { payload_hash: string | null; lock_no: number } | null) ?? null,
      (results ?? []) as unknown as ResultRowV2[],
      entriesTutanak,
      (unmet ?? []) as unknown as UnmetRowV2[],
      placementEventsTutanak,
      (events ?? []) as unknown as LotteryEventRowV2[],
      havuzDisiAppsTutanak,
      serviceClient,
    );
    annexBytes = await buildAuditAnnexPdf(
      lotteryRow,
      org?.name ?? '',
      entriesFull,
      havuzDisiAppsFull,
      placementEventsFull,
      (withdrawnApps ?? []) as unknown as WithdrawnRowV2[],
      (unmet ?? []) as unknown as UnmetRowV2[],
    );
  } catch (e) {
    console.error('lottery-report: buildReportPdfV2/buildAuditAnnexPdf hata', e instanceof Error ? (e.stack ?? e.message) : String(e));
    return json(500, { error: 'bilinmeyen' });
  }

  const path = `${orgId}/kura-tutanaklari/${lotteryId}.pdf`;
  const annexPath = `${orgId}/kura-tutanaklari/${lotteryId}-ek.pdf`;
  const [{ error: uploadError }, { error: annexUploadError }] = await Promise.all([
    serviceClient.storage.from('documents').upload(path, pdfBytes, { contentType: 'application/pdf', upsert: true }),
    serviceClient.storage
      .from('documents')
      .upload(annexPath, annexBytes, { contentType: 'application/pdf', upsert: true }),
  ]);

  if (uploadError || annexUploadError) {
    console.error('lottery-report: uploadError', JSON.stringify(uploadError ?? annexUploadError));
    return json(500, { error: 'bilinmeyen' });
  }

  return json(200, { path, annex_path: annexPath });
}

// G27 DÜŞÜK turu #12 (D3 Aşama 2) — TEK ÇIKIŞ noktası corsUygula'dan geçer;
// handleRequest'in İÇİ HİÇ DEĞİŞMEDİ.
Deno.serve(async (req) => corsUygula(await handleRequest(req), req));
