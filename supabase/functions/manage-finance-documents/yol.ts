// supabase/functions/manage-finance-documents/yol.ts — G99 Koşu B.
// Gelir/gider kaydının kanıt belgesi için yol şeması, uzantı/mime eşlemesi ve
// dosya adı temizleme. Bu modül SAFTIR: Deno'ya özgü sözdizimi (npm:/jsr: URL,
// Deno.* çağrısı), çalışma zamanı içe aktarması ya da yan etki YOK. `index.ts`
// (Deno) ve vitest (finance-documents-yol.test.ts) bu dosyayı AYNI kaynaktan
// doğrudan okur.
//
// Yol şeması — tam DÖRT segment:
//   {organization_id}/{income|expense}/{entry_id}/{uuid}.{ext}
// finalize/sign-view/delete parametre ALMAZ; org, kayıt türü, kayıt kimliği ve
// uzantı yoldan TÜRETİLİR (`parseFinancePath`). Biçim dışına çıkan hiçbir yol
// çözülemez (null). Uzantı beyaz listesi `EXT_TO_CONTENT_TYPE` anahtarlarıdır
// ve küçük harfe DUYARLIDIR — EF uzantıyı hep küçük harfle üretir.
//
// Beyaz liste araması `Object.hasOwn` ile yapılır: düz nesne haritasında
// `constructor`/`toString`/`__proto__` gibi Object.prototype anahtarları
// `harita[anahtar]` ile "var" görünürdü; yoldaki uzantı istemciden gelen
// serbest metindir.

export const FINANCE_SCOPES = ['income', 'expense'] as const;
export type FinanceScope = (typeof FINANCE_SCOPES)[number];

// content_type beyaz listesi → dosya uzantısı. İstemci content_type'ı yalnız
// request-upload'da uzantı SEÇMEK için kullanılır; mime sonradan uzantıdan
// (EXT_TO_CONTENT_TYPE) türetilir, istemci beyanına güvenilmez.
export const CONTENT_TYPE_TO_EXT: Record<string, string> = {
  'application/pdf': 'pdf',
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

// CONTENT_TYPE_TO_EXT haritasının TERSİ (uzantı → ham mime).
export const EXT_TO_CONTENT_TYPE: Record<string, string> = Object.fromEntries(
  Object.entries(CONTENT_TYPE_TO_EXT).map(([mime, ext]) => [ext, mime]),
);

// `file_name` kolonunun CHECK sınırı (char_length 1–120) — birim KOD NOKTASIDIR.
export const MAX_FILE_NAME = 120;

export interface ParsedFinancePath {
  scope: FinanceScope;
  organizationId: string;
  entryId: string;
  ext: string;
}

// _shared/idempotency.ts'teki UUID_PATTERN ile AYNI desen (küçük/büyük harf).
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function uuidMi(value: string): boolean {
  return UUID_PATTERN.test(value);
}

export function financeScopeMu(value: unknown): value is FinanceScope {
  return typeof value === 'string' && (FINANCE_SCOPES as readonly string[]).includes(value);
}

export function tabloAdi(scope: FinanceScope): 'incomes' | 'expenses' {
  return scope === 'income' ? 'incomes' : 'expenses';
}

// DOĞRULAMASIZ saf kurucu: çağıran (request-upload) girdileri zaten doğrulamış
// ve org/kayıt kimliğini küçük harfe çevirmiş olmalıdır (DB `file_path` CHECK'i
// `organization_id::text` ve `id::text` küçük harfiyle LIKE karşılaştırır).
export function financePathOlustur(
  organizationId: string,
  scope: FinanceScope,
  entryId: string,
  dosyaUuid: string,
  ext: string,
): string {
  return `${organizationId}/${scope}/${entryId}/${dosyaUuid}.${ext}`;
}

export function parseFinancePath(path: unknown): ParsedFinancePath | null {
  if (typeof path !== 'string' || path.length === 0 || path.length > 512) return null;
  const parcalar = path.split('/');
  if (parcalar.length !== 4) return null;

  const [organizationId, scope, entryId, dosya] = parcalar;
  if (!uuidMi(organizationId) || !financeScopeMu(scope) || !uuidMi(entryId)) return null;

  // SON noktadan bölünür: öncesi uuid, sonrası beyaz listedeki uzantı.
  const nokta = dosya.lastIndexOf('.');
  if (nokta < 1) return null;
  const dosyaUuid = dosya.slice(0, nokta);
  const ext = dosya.slice(nokta + 1);
  if (!uuidMi(dosyaUuid) || !Object.hasOwn(EXT_TO_CONTENT_TYPE, ext)) return null;

  return { scope, organizationId, entryId, ext };
}

// İstemci dosya adını saklanabilir görüntüleme adına çevirir: yol ayraçları
// ('/' ve ters bölü) '_' olur, kontrol karakterleri (U+0000–U+001F, U+007F)
// silinir, baş/son boşluk kırpılır; boş kalırsa null. 120 kod noktasını
// aşarsa SON 120 kod nokta tutulur (uzantı sonda durur); vekil çift bölünmez.
// Kod noktası yineleyicisiyle gezilir (düzenli ifade kullanılmaz).
export function dosyaAdiTemizle(value: unknown): string | null {
  if (typeof value !== 'string') return null;

  let temiz = '';
  for (const karakter of value) {
    if (karakter === '/' || karakter === '\\') {
      temiz += '_';
      continue;
    }
    const kod = karakter.codePointAt(0) ?? 0;
    if (kod <= 0x1f || kod === 0x7f) continue;
    temiz += karakter;
  }

  temiz = temiz.trim();
  if (temiz.length === 0) return null;

  const noktalar = Array.from(temiz);
  if (noktalar.length > MAX_FILE_NAME) return noktalar.slice(-MAX_FILE_NAME).join('');
  return temiz;
}
