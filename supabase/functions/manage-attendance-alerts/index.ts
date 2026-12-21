// G24 Faz 3 (yarı 2) — devamsızlık uyarı resmî yazı Edge Function'ı: onay
// kuyruğunun (Görev 3a'nın 3 RPC'si — iptal/ayar) tamamlayıcısı, yazı
// üretim ve indirme yolu. Yönetici "Yazıyı üret" (resmî yazı, PDF)
// dediğinde çalışır; üretilen yazının indirme bağlantısı ayrı bir eylemle
// imzalanır. Kaynak: .superpowers/sdd/24-devamsizlik-
// uyari/task-3b.md (plan: docs/plans/24-devamsizlik-uyari.md Faz 3 madde
// 2-4 + karar defteri D4/D5/D6/D10 + Oturum 1 Opus inceleme devri Ö-1/
// NOT-2). UI ekranları (Faz 4-5) bu kartın KAPSAMI DIŞINDADIR — burada
// hiçbir rota/bileşen yazılmaz.
//
// ÜÇ EMSALİN SENTEZİ (bu dosya HİÇBİRİNİN doğrudan klonu DEĞİL, üçünün
// ilgili parçalarını KENDİ bağlamına uyarlar):
//   - Kapı zinciri / userClient-serviceClient ayrımı / hata sözlüğü üslubu:
//     manage-bulletin-photos/index.ts (dosya başı yetki matrisi yorumu, `ERROR_STATUS`,
//     `requireUser` / `assertBulletinAccess` kapı yardımcıları; KLON SAPMALARI aşağıda)
//   - İnce action-yönlendirme üslubu: manage-child/index.ts (107 satır)
//   - PDF üretimi (fontkit/`subset:false`/`tryEmbedLogo`/`documents` arşivi):
//     lottery-report/index.ts `buildReportPdfV2` — desen AYNEN izlenir ama KENDİ
//     `LetterWriter`'ı bu dosyada YENİDEN yazılır (`lottery-report/**`
//     KAPSAM DIŞI, import EDİLMEZ; tek paylaşılan şey `../_shared/
//     inter-base64.ts` + `../_shared/Inter-OFL.txt` modülleridir — bkz.
//     o dosyaların başlığı — `lottery-report`'un kendi kodu DEĞİLDİR).
//
// KLON SAPMALARI (manage-bulletin-photos'tan BİLEREK farklı olan HER şey —
// self-review bu listeyle karşılaştırılır):
//   1) STORAGE YÜKLEME YOLU FARKI — bucket `documents` (PRIVATE, lottery-
//      report'un tutanak arşivi İLE AYNI bucket), `bulletin-photos` DEĞİL.
//      Yol: `{organization_id}/devamsizlik-yazilari/{alertId}.pdf`.
//   2) RIZA KAPISI YOK — bu bir İDARİ BELGEDİR (devamsızlık bildirim yazısı),
//      çocuk FOTOĞRAFI DEĞİL; `consents`/`assertClassRosterConsent` emsali
//      buraya TAŞINMAZ.
//   3) `upload_sig` / HMAC / magic-byte ZİNCİRİ YOK — istemci dosya
//      YÜKLEMİYOR, PDF'i EF'in KENDİSİ üretip `serviceClient` ile doğrudan
//      arşivliyor (manage-guardian-documents/manage-bulletin-photos'un
//      "istemci yükler, EF doğrular" modeli burada YOK).
//   4) `sign-letter-url`'DE ROL KAPISI VAR — bülten fotoğrafının rolsüz
//      `sign-view`'ından (görünürlük TAMAMEN RLS'e devredilir) BİLİNÇLİ
//      FARKI: bu idari bir belgedir (`attendance_alerts` RLS'i de yalnız
//      yönetimi okutur — çift katman).
//   5) İKİ AKSİYON DA `ROL_KUMELERI.adminler` (owner/admin) — SQL
//      `role_can('attendance.alerts')` ile birebir aynı küme. Tarihçe: bülten
//      fotoğrafının `personel` kümesi o tarihte öğretmeni de kapsardı; öğretmen
//      rolü Y5-3'te kalktı, iki küme bugün aynıdır.
//   6) DURUM CAS'I — bülten fotoğrafında YOK; burada çift-gönderim/çift-
//      üretim koruması `attendance_alerts.durum`'u `bekliyor|hata`'dan
//      `gonderildi`'ye ATOMİK ÇEKEREK yapılır (§ aşağıda — ARA "gönderiliyor"
//      DURUMU YOK, 4 değerli CHECK GENİŞLETİLMEZ).
//
// YETKİ MATRİSİ:
//   - `generate-letter` / `sign-letter-url` → İKİSİ de `ROL_KUMELERI.adminler`
//     (owner/admin). Öğretmen, muhasebe ve veli hesapları Y5'te kalktı.
//
// DURUM CAS'I VE HATA YAYILIMI (uygulayıcı kararı, aşağıda kod-içi de not
// düşülmüştür): §3.A.5 kartı `generate-letter` için CAS'ı AÇIKÇA 2. adım
// olarak numaralandırır (kanal kontrolünden HEMEN sonra, veri toplamadan
// ÖNCE) — bu TEK tutarlı okumadır: CAS erken alınmazsa, veri-toplama/PDF
// adımı validasyon hatasıyla düşen bir istek satırı `bekliyor`da BIRAKIR
// ve hata_mesaji hiç YAZILMAZ (Faz 5 "Hatalı" sekmesinin yeniden-dene UX'i
// hiç TETİKLENMEZ). Bu yüzden CAS SONRASI HER hata yolu (validasyon DAHİL)
// `durum='hata'` + `hata_mesaji` yazar — satır asla yalancı "gönderildi"
// durumunda KALMAZ.
import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2.120.0';
import { PDFDocument, PageSizes, rgb, type PDFFont, type PDFImage, type PDFPage } from 'npm:pdf-lib@^1.17.1';
import fontkit from 'npm:@pdf-lib/fontkit@^1.1.1';
import { INTER_REGULAR_BASE64 } from '../_shared/inter-base64.ts';
import { hataGunlugeYaz } from '../_shared/hata-gunlugu.ts';
import { ROL_KUMELERI, rolGecerli } from '../_shared/roller.ts';
import { resolveRole } from '../_shared/rol.ts';
import { renderSablon } from './render-sablon.ts';
import { corsUygula } from '../_shared/cors.ts';

function base64ToBytes(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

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

// §3.A.1 (bağlayıcı) — kapalı hata sözlüğü. Eşleşmeyen her şey (üst-düzey
// catch'e düşen beklenmeyen istisnalar) → 500 { error: 'bilinmeyen' }.
const ERROR_STATUS: Record<string, number> = {
  yetkisiz: 401,
  gecersiz_girdi: 400,
  bulunamadi: 404,
  gecersiz_durum: 409,
};

// err(code) — manage-bulletin-photos/index.ts `err` + `ERROR_STATUS` AYNEN.
function err(code: string): Response {
  return json(ERROR_STATUS[code] ?? 500, { error: code });
}

// manage-bulletin-photos/index.ts `UUID_PATTERN` AYNEN.
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const BUCKET = 'documents';
const SIGNED_URL_TTL_SECONDS = 3600;

// Resmî yazının SABİT (kullanıcı metni İÇERMEYEN) başlıkları — belge-govde.tsx'teki
// `BelgeGovde` bileşeninin PDF karşılığının etiketleri. Gövde metni (şablon render'ı)
// BU nesnede YOKTUR — o `attendance_alert_templates.icerik`'ten gelir.
const BELGE_METIN = {
  sayiEtiketi: 'Sayı:',
  konuEtiketi: 'Konu:',
  konuDegeri: 'Devamsızlık Bildirimi',
  tarihEtiketi: 'Tarih:',
  baslik: 'DEVAMSIZLIK BİLDİRİM YAZISI',
  devamsizlikTarihleriBaslik: 'Devamsızlık Tarihleri',
  veliImzaBaslik: 'VELİ',
  veliImzaAlt: 'İmza',
  muduerImzaBaslik: 'OKUL MÜDÜRÜ',
  muduerImzaAlt: 'İmza',
  kvkkBaslik: 'KVKK Bilgilendirmesi:',
  kvkkMetin:
    '6698 sayılı Kişisel Verilerin Korunması Kanunu uyarınca, bu belgede yer alan devamsızlık bilgileri ' +
    'yalnızca eğitim-öğretim idaresi süreçleri kapsamında işlenmekte ve güvenle saklanmaktadır. Kanuni ' +
    'haklarınız kapsamında bilgi edinmek üzere okul idaresine yazılı olarak başvurabilirsiniz.',
} as const;

interface AttendanceAlertRow {
  id: string;
  organization_id: string;
  child_id: string;
  rule_id: string;
  donem: string;
  tetiklenme_tarihi: string;
  devamsizlik_gun_sayisi: number;
  alici_guardian_id: string | null;
  kanal: string;
  durum: string;
  belge_path: string | null;
}

// ════════════════════════════════════════════════════════════════════
// Kapı yardımcıları — manage-bulletin-photos/index.ts `requireUser` AYNEN.
// ════════════════════════════════════════════════════════════════════
async function requireUser(userClient: SupabaseClient): Promise<{ id: string } | null> {
  const { data, error } = await userClient.auth.getUser();
  if (error || !data.user) return null;
  return data.user;
}

// ════════════════════════════════════════════════════════════════════
// commonGate — §3.A.2'nin ortak kapı zinciri, iki aksiyonun da PAYLAŞTIĞI
// TEK yol (adım 4-9). Doktrin: erişim kararı HER ZAMAN userClient ile
// (RLS devrede) verilir; serviceClient YALNIZ yazma/storage
// içindir — bu ayrım kodun HİÇBİR yerinde ihlal edilmez.
// ════════════════════════════════════════════════════════════════════
// G38 — `action` YENİ 2. parametredir: iki aksiyonun biri yazma sınıfı
// (`generate-letter`), öbürü (`sign-letter-url`) allow-list'tedir ve
// dispatch'te ADLANDIRILMAMIŞ fall-through'dur; kesme kararı bu yüzden
// commonGate'in İÇİNDE, aksiyon adı AÇIKÇA verilerek yapılır.
async function commonGate(
  body: Record<string, unknown>,
  action: string,
  userClient: SupabaseClient,
): Promise<{ user: { id: string }; alert: AttendanceAlertRow } | Response> {
  const organizationId = body.organization_id;
  const alertId = body.alert_id;
  if (typeof organizationId !== 'string' || !UUID_PATTERN.test(organizationId)) return err('gecersiz_girdi');
  if (typeof alertId !== 'string' || !UUID_PATTERN.test(alertId)) return err('gecersiz_girdi');

  const user = await requireUser(userClient);
  if (!user) return err('yetkisiz');

  const baglam = await resolveRole(userClient, organizationId);
  if (!rolGecerli(baglam.role, ROL_KUMELERI.adminler)) return err('yetkisiz');

  const { data: alertRow, error: alertError } = await userClient
    .from('attendance_alerts')
    .select(
      'id,organization_id,child_id,rule_id,donem,tetiklenme_tarihi,devamsizlik_gun_sayisi,alici_guardian_id,kanal,durum,belge_path',
    )
    .eq('id', alertId)
    .eq('organization_id', organizationId)
    .maybeSingle();
  if (alertError) throw alertError;
  if (!alertRow) return err('bulunamadi');

  return { user, alert: alertRow as AttendanceAlertRow };
}

// ════════════════════════════════════════════════════════════════════
// Durum CAS'ı (§3.A.3, generate-letter) — `attendance_
// alerts.durum` 4 değerlidir (bekliyor|gonderildi|hata|iptal), ARA
// "gönderiliyor" DURUMU YOK. Çift üretim koruması satırı
// bekliyor/hata'dan ATOMİK çekerek yapılır.
// ════════════════════════════════════════════════════════════════════
async function claimAlert(
  serviceClient: SupabaseClient,
  alertId: string,
  organizationId: string,
): Promise<boolean> {
  const { data: claimed, error } = await serviceClient
    .from('attendance_alerts')
    .update({
      durum: 'gonderildi',
      gonderim_tarihi: new Date().toISOString(),
      hata_mesaji: null,
    })
    .eq('id', alertId)
    .eq('organization_id', organizationId)
    .in('durum', ['bekliyor', 'hata'])
    .select('id');
  if (error) throw error;
  return Boolean(claimed && claimed.length > 0);
}

// Claim SONRASI herhangi bir adım (validasyon DAHİL — dosya başı notu)
// başarısız olursa satır buradan 'hata'ya döner; `gonderim_tarihi` null'a
// geri çekilir (yalancı "gönderildi zamanı" kalmaz).
//
// KÜÇÜK-2 (yeniden-inceleme): bu gövde KENDİ try/catch'ini taşır ve HİÇBİR
// KOŞULDA throw ETMEZ. Eskiden update'in hatası kontrol edilmiyordu; çağıran
// handler'ların (Ö-1) dış catch'inde failAlert fırlatırsa ORİJİNAL istisna
// gölgelenir ve satır CAS'ın çektiği 'gonderildi'de yalancı KALIRDI. Artık
// update hatası DAHİL her hata (ham hata nesnesi URL/kimlik İÇERMEZ — burası
// yalnız PostgREST katmanından gelir) sabit önekli bir console.error'a düşer,
// çağıran akış KESİNTİYE UĞRAMAZ.
async function failAlert(
  serviceClient: SupabaseClient,
  alertId: string,
  organizationId: string,
  hataMesaji: string,
): Promise<void> {
  try {
    const { error } = await serviceClient
      .from('attendance_alerts')
      .update({ durum: 'hata', hata_mesaji: hataMesaji, gonderim_tarihi: null })
      .eq('id', alertId)
      .eq('organization_id', organizationId);
    if (error) {
      console.error('failAlert_yazma_hatasi', error);
    }
  } catch (e) {
    console.error('failAlert_yazma_hatasi', e);
  }
}

// ════════════════════════════════════════════════════════════════════
// action: 'generate-letter' [D10] — resmî yazı PDF üretimi + arşiv.
// ════════════════════════════════════════════════════════════════════
async function resolveVeliAdi(userClient: SupabaseClient, alert: AttendanceAlertRow): Promise<string> {
  if (!alert.alici_guardian_id) return ''; // gönderim ENGELLENMEZ — resmî yazı elden teslimdir.
  const { data, error } = await userClient
    .from('guardians')
    .select('full_name')
    .eq('id', alert.alici_guardian_id)
    .eq('organization_id', alert.organization_id)
    .is('deleted_at', null)
    .maybeSingle();
  if (error) throw error;
  return (data as { full_name: string } | null)?.full_name ?? '';
}

function formatTarihGGAA(isoDate: string): string {
  const [yil, ay, gun] = isoDate.split('-');
  return `${gun}.${ay}.${yil}`;
}

// En fazla 60 tarih doğrudan basılır; fazlası "… ve N gün daha" ile
// özetlenir (§3.A.5 madde 3).
function buildDevamsizlikTarihleriStr(dates: string[]): string {
  const MAX_DOGRUDAN = 60;
  const shown = dates.slice(0, MAX_DOGRUDAN);
  const remaining = dates.length - shown.length;
  const formatted = shown.map(formatTarihGGAA).join(', ');
  return remaining > 0 ? `${formatted} ve ${remaining} gün daha` : formatted;
}

// ⚠ Tarih üretimi TAM OLARAK bu çağrı ile — ham ISO BASILMAZ (§3.A.5 madde 4).
function formatUretimTarihiIstanbul(): string {
  return new Date().toLocaleDateString('tr-TR', { timeZone: 'Europe/Istanbul' });
}

// tryEmbedLogo — `_shared/pdf-yazici.ts` `logoGom`'un (eski adı lottery-report'taki
// `tryEmbedLogo`) BİREBİR kopyası (fail-open:
// logo yüzünden belge üretimi ASLA patlamaz). `organizations.logo_url` TAM
// public URL'dir (org-logos PUBLIC bucket), yol işaretten (`/object/public/
// org-logos/`) türetilir.
async function tryEmbedLogo(
  doc: PDFDocument,
  serviceClient: SupabaseClient,
  logoUrl: string | null,
): Promise<PDFImage | null> {
  if (!logoUrl) return null;
  try {
    const marker = '/object/public/org-logos/';
    const markerIndex = logoUrl.indexOf(marker);
    if (markerIndex === -1) return null;
    let path = logoUrl.slice(markerIndex + marker.length);
    const queryIndex = path.indexOf('?');
    if (queryIndex !== -1) path = path.slice(0, queryIndex);
    path = decodeURIComponent(path);
    if (!path) return null;

    const { data: blob, error } = await serviceClient.storage.from('org-logos').download(path);
    if (error || !blob) return null;

    const bytes = new Uint8Array(await blob.arrayBuffer());
    const contentType = (blob.type || '').toLowerCase();
    const isPng = contentType.includes('png') || /\.png$/i.test(path);
    const isJpg = contentType.includes('jpeg') || contentType.includes('jpg') || /\.jpe?g$/i.test(path);

    if (isPng) return await doc.embedPng(bytes);
    if (isJpg) return await doc.embedJpg(bytes);
    return null;
  } catch (e) {
    console.error(
      'manage-attendance-alerts: logo embed hata (yutuldu, yazı logosuz üretilir)',
      e instanceof Error ? (e.stack ?? e.message) : String(e),
    );
    return null;
  }
}

// ════════════════════════════════════════════════════════════════════
// LetterWriter — `_shared/pdf-yazici.ts` `PdfYazici` (eski adı lottery-report'taki `ReportWriter`) İLE AYNI
// wrap/uzun-kelime-bölme algoritması, resmî yazının 7 bölümüne (§3.A.5
// madde 5) uyarlanmış YENİ bir yazıcı (lottery-report İTHAL EDİLMEZ, KAPSAM
// DIŞI — kod burada YENİDEN yazılır).
// ════════════════════════════════════════════════════════════════════
const MARGIN = 56;
const [PAGE_WIDTH, PAGE_HEIGHT] = PageSizes.A4;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2;
const TEXT_COLOR = rgb(0.11, 0.11, 0.11);
const MUTED_COLOR = rgb(0.4, 0.4, 0.4);
const LINE_COLOR = rgb(0.6, 0.6, 0.6);

class LetterWriter {
  doc: PDFDocument;
  font: PDFFont;
  page: PDFPage;
  y: number;

  constructor(doc: PDFDocument, font: PDFFont) {
    this.doc = doc;
    this.font = font;
    this.page = doc.addPage(PageSizes.A4);
    this.y = PAGE_HEIGHT - MARGIN;
  }

  private newPage() {
    this.page = this.doc.addPage(PageSizes.A4);
    this.y = PAGE_HEIGHT - MARGIN;
  }

  private ensureSpace(height: number) {
    if (this.y - height < MARGIN) this.newPage();
  }

  // `_shared/pdf-yazici.ts` `PdfYazici.wrap` (eski `ReportWriter.wrap`) AYNI algoritma.
  private wrap(text: string, size: number, maxWidth: number): string[] {
    const words = text.split(' ');
    const lines: string[] = [];
    let current = '';
    for (const word of words) {
      if (this.font.widthOfTextAtSize(word, size) > maxWidth) {
        if (current) {
          lines.push(current);
          current = '';
        }
        const parts = this.splitLongWord(word, size, maxWidth);
        for (let i = 0; i < parts.length - 1; i += 1) lines.push(parts[i]);
        current = parts[parts.length - 1] ?? '';
        continue;
      }
      const candidate = current ? `${current} ${word}` : word;
      if (current && this.font.widthOfTextAtSize(candidate, size) > maxWidth) {
        lines.push(current);
        current = word;
      } else {
        current = candidate;
      }
    }
    if (current) lines.push(current);
    return lines;
  }

  // `_shared/pdf-yazici.ts` `PdfYazici.splitLongWord` (eski `ReportWriter.splitLongWord`) AYNI.
  private splitLongWord(word: string, size: number, maxWidth: number): string[] {
    const chunks: string[] = [];
    let chunk = '';
    for (const ch of word) {
      const candidate = chunk + ch;
      if (chunk && this.font.widthOfTextAtSize(candidate, size) > maxWidth) {
        chunks.push(chunk);
        chunk = ch;
      } else {
        chunk = candidate;
      }
    }
    if (chunk) chunks.push(chunk);
    return chunks;
  }

  text(value: string, opts: { size?: number; color?: ReturnType<typeof rgb>; gapAfter?: number } = {}) {
    const size = opts.size ?? 10.5;
    const color = opts.color ?? TEXT_COLOR;
    const lineHeight = size * 1.35;
    for (const line of this.wrap(value, size, CONTENT_WIDTH)) {
      this.ensureSpace(lineHeight);
      this.page.drawText(line, { x: MARGIN, y: this.y - size, size, font: this.font, color });
      this.y -= lineHeight;
    }
    this.y -= opts.gapAfter ?? 0;
  }

  // Gövde/devamsızlık listesi — satır sonları (\n) KORUNUR (§3.A.5 madde 5.4):
  // her giriş satırı AYRI paragraf olarak wrap edilir, boş satırlar bir
  // satır yüksekliği kadar boşluk bırakır (paragraf arası nefes payı).
  multilineText(value: string, opts: { size?: number; color?: ReturnType<typeof rgb>; gapAfter?: number } = {}) {
    const size = opts.size ?? 10.5;
    const color = opts.color ?? TEXT_COLOR;
    const lineHeight = size * 1.35;
    for (const paragraph of value.split('\n')) {
      if (paragraph.length === 0) {
        this.ensureSpace(lineHeight);
        this.y -= lineHeight;
        continue;
      }
      for (const line of this.wrap(paragraph, size, CONTENT_WIDTH)) {
        this.ensureSpace(lineHeight);
        this.page.drawText(line, { x: MARGIN, y: this.y - size, size, font: this.font, color });
        this.y -= lineHeight;
      }
    }
    this.y -= opts.gapAfter ?? 0;
  }

  centeredText(value: string, opts: { size?: number; color?: ReturnType<typeof rgb>; gapAfter?: number } = {}) {
    const size = opts.size ?? 12;
    const color = opts.color ?? TEXT_COLOR;
    const lineHeight = size * 1.35;
    for (const line of this.wrap(value, size, CONTENT_WIDTH)) {
      this.ensureSpace(lineHeight);
      const width = this.font.widthOfTextAtSize(line, size);
      const x = MARGIN + Math.max(0, (CONTENT_WIDTH - width) / 2);
      this.page.drawText(line, { x, y: this.y - size, size, font: this.font, color });
      this.y -= lineHeight;
    }
    this.y -= opts.gapAfter ?? 0;
  }

  heading(value: string, size = 11) {
    this.ensureSpace(size * 1.35 + 6);
    this.text(value, { size, gapAfter: 4 });
  }

  // C4/lottery-report:279-294 aynası — logo antet'te YATAYDA ORTALANIR
  // (belge-govde.tsx `BelgeGovde`nin "items-center" antet düzeniyle TUTARLI).
  image(img: PDFImage, opts: { height?: number; gapAfter?: number } = {}) {
    const ratio = img.width > 0 && img.height > 0 ? img.width / img.height : 1;
    let height = opts.height ?? 40;
    let width = ratio * height;
    if (width > CONTENT_WIDTH) {
      width = CONTENT_WIDTH;
      height = width / ratio;
    }
    this.ensureSpace(height);
    const x = MARGIN + Math.max(0, (CONTENT_WIDTH - width) / 2);
    this.page.drawImage(img, { x, y: this.y - height, width, height });
    this.y -= height;
    this.y -= opts.gapAfter ?? 0;
  }

  separator(gapAfter = 10) {
    this.ensureSpace(gapAfter + 4);
    this.page.drawLine({
      start: { x: MARGIN, y: this.y },
      end: { x: MARGIN + CONTENT_WIDTH, y: this.y },
      thickness: 1,
      color: LINE_COLOR,
    });
    this.y -= gapAfter;
  }

  // Sayı/Konu (sol) + Tarih (sağ) — belge-govde.tsx'teki `B.sayiEvrakNo` / `B.konu` / `B.tarih` satırının PDF karşılığı.
  twoColumnRow(sol: string, sag: string, opts: { size?: number; gapAfter?: number } = {}) {
    const size = opts.size ?? 10;
    const lineHeight = size * 1.35;
    this.ensureSpace(lineHeight);
    this.page.drawText(sol, { x: MARGIN, y: this.y - size, size, font: this.font, color: TEXT_COLOR });
    const sagGenislik = this.font.widthOfTextAtSize(sag, size);
    this.page.drawText(sag, {
      x: MARGIN + CONTENT_WIDTH - sagGenislik,
      y: this.y - size,
      size,
      font: this.font,
      color: TEXT_COLOR,
    });
    this.y -= lineHeight;
    this.y -= opts.gapAfter ?? 0;
  }

  // İmza alanı — belge-govde.tsx'teki `B.veliImzaBaslik` bloğunun PDF karşılığı: iki kutu, sol
  // VELİ + [Veli Adı] + "İmza", sağ OKUL MÜDÜRÜ + [Müdür Adı] + "İmza".
  signatureBoxes(sol: { baslik: string; ad: string; alt: string }, sag: { baslik: string; ad: string; alt: string }) {
    const boxHeight = 74;
    this.ensureSpace(boxHeight);
    const colWidth = CONTENT_WIDTH / 2 - 12;
    const columns = [
      { x: MARGIN, veri: sol },
      { x: MARGIN + CONTENT_WIDTH / 2 + 12, veri: sag },
    ];
    const topY = this.y;
    for (const { x, veri } of columns) {
      const baslikSize = 9;
      this.page.drawText(veri.baslik, { x, y: topY - baslikSize, size: baslikSize, font: this.font, color: MUTED_COLOR });
      const cizgiY = topY - baslikSize * 1.35 - 30;
      this.page.drawLine({ start: { x, y: cizgiY }, end: { x: x + colWidth, y: cizgiY }, thickness: 0.75, color: LINE_COLOR });
      const adSize = 10;
      // Y5-6: ad boşsa ad satırı çizilmez (veli kutusunun `—` yedeği çağıranda).
      if (veri.ad) {
        this.page.drawText(veri.ad, { x, y: cizgiY - 14, size: adSize, font: this.font, color: TEXT_COLOR });
      }
      const altSize = 8.5;
      this.page.drawText(veri.alt, { x, y: cizgiY - 14 - altSize * 1.35, size: altSize, font: this.font, color: MUTED_COLOR });
    }
    this.y -= boxHeight;
  }

  // KVKK altbilgisi (§3.A.5 madde 5.7) — belge-govde.tsx'teki `B.kvkkFooter` paragrafının metin
  // muadili, kesikli bir üst çizgiyle ayrılmış tek paragraf.
  footerText(value: string, opts: { size?: number } = {}) {
    const size = opts.size ?? 8.5;
    this.ensureSpace(size * 1.35 * 3);
    this.page.drawLine({
      start: { x: MARGIN, y: this.y },
      end: { x: MARGIN + 160, y: this.y },
      thickness: 0.5,
      color: LINE_COLOR,
      dashArray: [2, 2],
    });
    this.y -= 8;
    this.multilineText(value, { size, color: MUTED_COLOR });
  }
}

interface LetterPdfParams {
  orgName: string;
  orgLogoUrl: string | null;
  kampusAdi: string;
  evrakNo: string;
  uretimTarihi: string;
  govdeMetni: string;
  devamsizlikTarihleriStr: string;
  veliAdi: string;
  muduerAdi: string;
  serviceClient: SupabaseClient;
}

async function buildOfficialLetterPdf(p: LetterPdfParams): Promise<Uint8Array> {
  const fontBytes = base64ToBytes(INTER_REGULAR_BASE64);

  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit);
  // subset:FALSE ZORUNLU — lottery-report/index.ts `buildReportPdf` (subset notu) AYNEN: subset:true
  // Deno edge-runtime'ında fontkit'in TTF alt-kümeleme kodunu tetikleyip
  // `InvalidWorkerResponse` ile PATLIYOR (canlı kanıt: task-12-report.md).
  // subset:false fontu OLDUĞU GİBİ gömer (~200 KB) — nadir üretilen (uyarı
  // başına bir kez) bir belge için TAMAMEN kabul edilebilir bir ödünleşim.
  const font = await doc.embedFont(fontBytes, { subset: false });
  const w = new LetterWriter(doc, font);

  // ── 1. Antet: logo (varsa) → org adı → kampüs adı (yalnız ÇÖZÜLEBİLDİYSE
  //    basılır — K-5, Oturum 2 Opus: eski "tek kampüslü org'da yazılmaz"
  //    sezgisi KALDIRILDI; çocuğun kampüsü RLS/veri eksikliğiyle
  //    çözülemediğinde boş bir satır basılmasın diye artık YALNIZ kampusAdi
  //    dolu olduğunda basılır) → ayraç ──
  const logoImage = await tryEmbedLogo(doc, p.serviceClient, p.orgLogoUrl);
  if (logoImage) {
    try {
      w.image(logoImage, { height: 40, gapAfter: 6 });
    } catch {
      // logo çizimi düşerse yazı logosuz devam eder (tryEmbedLogo'nun kendi
      // try/catch'iyle AYNI fail-open ilkesi).
    }
  }
  w.centeredText(p.orgName, { size: 14, gapAfter: 2 });
  if (p.kampusAdi) {
    w.centeredText(p.kampusAdi, { size: 10, color: MUTED_COLOR, gapAfter: 4 });
  }
  w.separator();

  // ── 2. Sayı/Konu (sol) + Tarih (sağ) ──
  w.twoColumnRow(`${BELGE_METIN.sayiEtiketi} ${p.evrakNo}`, `${BELGE_METIN.tarihEtiketi} ${p.uretimTarihi}`);
  w.text(`${BELGE_METIN.konuEtiketi} ${BELGE_METIN.konuDegeri}`, { size: 9.5, color: MUTED_COLOR, gapAfter: 12 });

  // ── 3. Ortalanmış başlık ──
  w.centeredText(BELGE_METIN.baslik, { size: 13, gapAfter: 16 });

  // ── 4. Gövde (satır sonları korunur, sayfa taşmasında yeni sayfa) ──
  w.multilineText(p.govdeMetni, { gapAfter: 16 });

  // ── 5. Devamsızlık tarihleri listesi ──
  w.heading(BELGE_METIN.devamsizlikTarihleriBaslik);
  w.multilineText(p.devamsizlikTarihleriStr || '—', { gapAfter: 18 });

  // ── 6. İmza alanı (iki kutu) ──
  w.signatureBoxes(
    { baslik: BELGE_METIN.veliImzaBaslik, ad: p.veliAdi || '—', alt: BELGE_METIN.veliImzaAlt },
    { baslik: BELGE_METIN.muduerImzaBaslik, ad: p.muduerAdi, alt: BELGE_METIN.muduerImzaAlt },
  );

  // ── 7. KVKK altbilgisi ──
  w.footerText(`${BELGE_METIN.kvkkBaslik} ${BELGE_METIN.kvkkMetin}`);

  return doc.save();
}

async function handleGenerateLetter(
  alert: AttendanceAlertRow,
  userClient: SupabaseClient,
  serviceClient: SupabaseClient,
): Promise<Response> {
  if (alert.kanal !== 'resmi_yazi') return err('gecersiz_durum');

  // CAS — çift üretim koruması (bekliyor/hata → gonderildi, atomik).
  const claimed = await claimAlert(serviceClient, alert.id, alert.organization_id);
  if (!claimed) return err('gecersiz_durum');

  try {
    // Dönem penceresi başlangıcı — `alert.donem` zaten "YYYY-YYYY" CHECK'inden
    // geçmiştir; `egitim_yili()` RPC'si TEKRAR ÇAĞRILMAZ (donem string'inden
    // doğrudan türetilir, 20260816110000_g24_uyari_tarama.sql `devamsizlik_sayisi`
    // işlevindeki `v_baslangic` ile AYNI 1 Eylül kuralı).
    const baslangicYili = alert.donem.slice(0, 4);
    const baslangicTarihi = `${baslangicYili}-09-01`;

    // Veri toplama — tek turda Promise.all (§3.A.5 madde 3). K-5 (Oturum 2):
    // `locations` sayım sorgusu (eski tekKampusluOrg sezgisi) KALDIRILDI —
    // kampüs satırı artık yalnız çocuğun KENDİ kampüsü userClient'la
    // çözülebildiyse basılır (aşağıdaki kampusAdi, buildOfficialLetterPdf).
    const [childRes, orgRes, templateRes, attendanceRes, veliAdi] = await Promise.all([
      userClient
        .from('children')
        .select('first_name,last_name,classes(name),locations(name)')
        .eq('id', alert.child_id)
        .eq('organization_id', alert.organization_id)
        .maybeSingle(),
      userClient.from('organizations').select('name,logo_url,principal_name').eq('id', alert.organization_id).maybeSingle(),
      userClient
        .from('attendance_alert_templates')
        .select('icerik')
        .eq('organization_id', alert.organization_id)
        .eq('tip', 'resmi_yazi')
        .maybeSingle(),
      userClient
        .from('attendance')
        .select('date')
        .eq('organization_id', alert.organization_id)
        .eq('child_id', alert.child_id)
        .eq('status', 'absent')
        .gte('date', baslangicTarihi)
        .lte('date', alert.tetiklenme_tarihi)
        .order('date', { ascending: true }),
      resolveVeliAdi(userClient, alert),
    ]);

    if (childRes.error) throw childRes.error;
    if (orgRes.error) throw orgRes.error;
    if (templateRes.error) throw templateRes.error;
    if (attendanceRes.error) throw attendanceRes.error;

    const template = templateRes.data as { icerik: string } | null;
    if (!template) {
      await failAlert(serviceClient, alert.id, alert.organization_id, 'sablon_yok');
      // K-1 (Opus Oturum 2 kararı): ERROR_STATUS'ün SABİT gecersiz_durum=409
      // eşlemesiyle TUTARLI status kullanılır — kartın "409" sayısı doğruydu,
      // önceki turda kullanılan "gecersiz_girdi" kod-adı (→400) yanlıştı.
      return err('gecersiz_durum');
    }

    const child = childRes.data as {
      first_name: string;
      last_name: string;
      classes: { name: string } | null;
      locations: { name: string } | null;
    } | null;
    const org = orgRes.data as { name: string; logo_url: string | null; principal_name: string | null } | null;

    // KR-2 (Oturum 2 — boş belge): RLS-daraltılmış bir admin çocuğu/
    // organizasyonu HİÇ GÖREMEYEBİLİR — eskiden bu null'lar `?? ''` ile
    // tolere edilip BOŞ bir resmî yazı üretiliyor, `belge_path`'e arşivlenip
    // D9+CAS'ın "iptal-sonrası yeniden üretilemez" doğası yüzünden
    // ONARILAMAZ hale geliyordu. Artık PDF üretimine HİÇ girilmeden
    // reddedilir. ([Veli Adı] boşluğu SERBEST kalır — resmî yazı elden
    // teslimdir, kart hükmü.)
    if (!child || !org) {
      await failAlert(serviceClient, alert.id, alert.organization_id, 'veri_erisilemez');
      return err('gecersiz_durum');
    }

    const absentDates = ((attendanceRes.data ?? []) as { date: string }[]).map((row) => row.date);
    // KÜÇÜK-3 (yeniden-inceleme): attendanceRes veri_erisilemez kapısının
    // (yukarıdaki child/org kontrolü) DIŞINDA kalıyordu — kampüs-kısıtlı bir
    // adminin RLS'i çocuğun devamsızlık satırlarını HİÇ GÖREMEDİĞİ (ör. nakil
    // sonrası) durumda absentDates BOŞ kalıp sıfır tarihli bir devamsızlık
    // yazısı basılabiliyordu. Yalnız SIFIR kontrolü yapılır — kısmi bir liste
    // (ör. ardışık kural bir SERİ uzunluğuna bakar, katı sayı eşitliği
    // yanlış-pozitif üretir) burada MEŞRU sayılır; sıfır ASLA değildir.
    if (absentDates.length === 0) {
      await failAlert(serviceClient, alert.id, alert.organization_id, 'veri_erisilemez');
      return err('gecersiz_durum');
    }
    // K-5: kampüs adı yalnız GERÇEKTEN çözülebildiyse dolu — çözülemiyorsa
    // boş string kalır ve buildOfficialLetterPdf satırı hiç BASMAZ.
    const kampusAdi = child.locations?.name ?? '';
    // Y5-6: müdür adı okul ayarındaki serbest metinden; boşsa imza kutusunda
    // ad satırı çizilmez, şablondaki [Müdür Adı] boş kalır.
    const muduerAdi = (org.principal_name ?? '').trim();

    const evrakNo = `DEV-${alert.donem}-${alert.id.slice(0, 8)}`; // yapısal — kişisel veri içermez.
    const uretimTarihi = formatUretimTarihiIstanbul();
    const devamsizlikTarihleriStr = buildDevamsizlikTarihleriStr(absentDates);

    // Değişkenler §3.A.5 madde 4 — [Gün Sayısı] YİNE alert kaydından (Ö-1,
    // Oturum 1). child/org artık yukarıdaki KR-2 kapısından GARANTİLİ.
    const degerler: Record<string, string> = {
      '[Öğrenci Adı]': `${child.first_name} ${child.last_name}`.trim(),
      '[Gün Sayısı]': String(alert.devamsizlik_gun_sayisi),
      '[Okul Adı]': org.name,
      '[Sınıf]': child.classes?.name ?? '',
      '[Veli Adı]': veliAdi,
      '[Devamsızlık Tarihleri]': devamsizlikTarihleriStr,
      '[Tarih]': uretimTarihi,
      '[Kampüs Adı]': kampusAdi,
      '[Müdür Adı]': muduerAdi,
    };
    const govdeMetni = renderSablon(template.icerik, degerler);

    const pdfBytes = await buildOfficialLetterPdf({
      orgName: org.name,
      orgLogoUrl: org.logo_url,
      kampusAdi,
      evrakNo,
      uretimTarihi,
      govdeMetni,
      devamsizlikTarihleriStr,
      veliAdi,
      muduerAdi,
      serviceClient,
    });

    // Arşiv — `documents` bucket, `upsert:true` (lottery-report:607-611 AYNEN).
    const path = `${alert.organization_id}/devamsizlik-yazilari/${alert.id}.pdf`;
    const { error: uploadError } = await serviceClient.storage
      .from(BUCKET)
      .upload(path, pdfBytes, { contentType: 'application/pdf', upsert: true });
    if (uploadError) {
      await failAlert(serviceClient, alert.id, alert.organization_id, 'arsivleme_hatasi');
      return err('bilinmeyen'); // §3.A.5 madde 6 — yükleme hatası → 500 bilinmeyen.
    }

    await serviceClient
      .from('attendance_alerts')
      .update({ belge_path: path })
      .eq('id', alert.id)
      .eq('organization_id', alert.organization_id);

    return json(200, { path });
  } catch (e) {
    // PDF/veri-toplama adımı beklenmedik biçimde düşerse satır 'hata'ya
    // döner, istisna dış catch'e (Deno.serve) YENİDEN fırlatılır — orası
    // yerel hata günlüğüne yazar + 500 bilinmeyen üretir (dosya başı "hata
    // yayılımı" notu).
    await failAlert(serviceClient, alert.id, alert.organization_id, 'pdf_uretim_hatasi');
    throw e;
  }
}

// ════════════════════════════════════════════════════════════════════
// action: 'sign-letter-url' — rol kapılı (KLON SAPMASI 4, dosya başı).
// ════════════════════════════════════════════════════════════════════
async function handleSignLetterUrl(alert: AttendanceAlertRow, serviceClient: SupabaseClient): Promise<Response> {
  if (!alert.belge_path) return err('bulunamadi');

  // Ad tamamen YAPISAL — `donem` zaten `^\d{4}-\d{4}$` CHECK'inden geçmiştir,
  // hiçbir kullanıcı metni ada girmez (G23 sert-varyant ilkesi + Task-4 M-3).
  const downloadName = `devamsizlik-yazisi-${alert.donem}-${alert.id.slice(0, 8)}.pdf`;
  const { data, error } = await serviceClient.storage
    .from(BUCKET)
    .createSignedUrl(alert.belge_path, SIGNED_URL_TTL_SECONDS, { download: downloadName });
  if (error || !data) return err('bilinmeyen');
  return json(200, { url: data.signedUrl });
}

async function handleRequest(req: Request): Promise<Response> {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json(405, { error: 'bilinmeyen' });

  try {
    let body: Record<string, unknown>;
    try {
      body = await req.json();
    } catch {
      return json(400, { error: 'gecersiz_girdi' });
    }

    const authHeader = req.headers.get('Authorization');
    if (!authHeader) return json(401, { error: 'yetkisiz' });

    const { action } = body;
    if (action !== 'generate-letter' && action !== 'sign-letter-url') {
      return json(400, { error: 'gecersiz_girdi' });
    }

    // Doktrin (§3.A.2 madde 3): erişim kararı HER ZAMAN userClient ile (RLS
    // devrede) verilir; serviceClient YALNIZ yazma/storage içindir — bu
    // ayrım kodun HİÇBİR yerinde ihlal edilmez.
    const userClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? '',
      { global: { headers: { Authorization: authHeader } } },
    );
    const serviceClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
    );

    const gate = await commonGate(body, action, userClient);
    if (gate instanceof Response) return gate;
    const { alert } = gate;

    if (action === 'generate-letter') return await handleGenerateLetter(alert, userClient, serviceClient);
    return await handleSignLetterUrl(alert, serviceClient);
  } catch (e) {
    hataGunlugeYaz({ function: 'manage-attendance-alerts' }, e);
    return json(500, { error: 'bilinmeyen' });
  }
}

// G27 DÜŞÜK turu #12 (D3 Aşama 2) — TEK ÇIKIŞ noktası corsUygula'dan geçer;
// handleRequest'in İÇİ HİÇ DEĞİŞMEDİ.
Deno.serve(async (req) => corsUygula(await handleRequest(req), req));
