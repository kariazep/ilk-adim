// supabase/functions/_shared/beacon.ts — G41 Kura v2 Görev 11
// (docs/superpowers/specs/2026-08-27-kura-v2-design.md §5.3 md.2-4, §4.7
// `beacon_erisilemedi`/`beacon_tutarsiz`) — drand quicknet beacon yardımcısı.
// `manage-lottery`'nin `draw` aksiyonu (Görev 11 EF akışı) bunu ÇAĞIRIR.
//
// ⚠ DENO'SUZ SAF TS — bu dosyada `Deno.*` HİÇ KULLANILMAZ, yalnız global
// `fetch`/`crypto.subtle`/`AbortController` (Deno'da VE vitest/jsdom'da AYNI
// şekilde çalışır — `packages/shared/src/lottery-engine.ts`'in WebCrypto
// kalıbı AYNEN). `BEACON_MODE` ortam değişkenini OKUMA sorumluluğu EF'İN
// KENDİSİNDE (`Deno.env.get('BEACON_MODE')`) — buraya yalnız `mode`
// PARAMETRESİ olarak geçer (fail-closed kalıp: tanımsız/'live' → gerçek ağ
// çağrısı; YALNIZ AÇIKÇA 'test' iken sahte determinstik imza — unutulmuş
// bir env var sessizce gerçek beacon doğrulamasını KAPATMAMALI).
//
// İki relay HER ZAMAN paralel denenir (§5.3 md.2): `api.drand.sh` (v2) +
// `drand.cloudflare.com` (v1 public) — chain `quicknet`
// (52db9ba70e0cc0f6eaf7803dd07447a1f5477735fd3f661792ba94600c84e971). TEK
// relay KABUL EDİLMEZ — biri bile başarısız olursa (timeout/DNS/HTTP
// hata/bozuk gövde) sonuç `beacon_erisilemedi`. İkisi de başarılıysa çapraz
// kontrol: imzalar eşit + döndürülen `round` istenenle eşit + (relay
// `randomness` alanı taşıyorsa) `randomness == sha256(signature)` — aksi
// `beacon_tutarsiz`. Her relay hatası KISA, SINIFLANDIRILMIŞ bir kodla
// temsil edilir — ham exception metni/URL çağırana ASLA sızmaz (kontrolör
// eki: "ham exception metni/URL YASAK, ≤200").
//
// Düzeltme turu 1 (G41 Görev 11 kontrolör incelemesi):
//   - B7: `clearTimeout` artık `finally`de, `resp.json()` TAMAMLANDIKTAN
//     SONRA çalışır — önceden fetch() döner dönmez (gövde okumadan ÖNCE)
//     temizleniyordu; bir relay başlıkları hemen dönüp gövdeyi SONSUZA dek
//     akıtmayı bırakırsa (bağlantı askıda) `resp.json()` KORUMASIZ kalıyordu.
//     Gövde okuması SIRASINDA tetiklenen bir abort de artık 'timeout' olarak
//     sınıflandırılır (önceden 'gecersiz_yanit'e düşerdi).
//   - B8: çapraz-kontrol tutarsızlığı ARTIK TEK 'imza_farki' kodu altında
//     TOPLANMAZ — imza/round/randomness AYRI sınıflara ayrıldı
//     (`imza_farki`/`round_farki`/`randomness_farki`), BİRDEN FAZLASI AYNI
//     ANDA raporlanabilir (siniflar birikimlidir, tek-neden varsayımı YOK).

const DRAND_CHAIN_HASH = '52db9ba70e0cc0f6eaf7803dd07447a1f5477735fd3f661792ba94600c84e971';

/** İki relay'in URL'leri — §5.3 md.2 AYNEN. Sıra SABİT (index 0 = api.drand.sh). */
export function beaconRelayUrls(round: number): readonly [string, string] {
  return [
    `https://api.drand.sh/v2/chains/${DRAND_CHAIN_HASH}/rounds/${round}`,
    `https://drand.cloudflare.com/${DRAND_CHAIN_HASH}/public/${round}`,
  ];
}

/** Relay/çapraz-kontrol hata sınıfları — ham metin/URL DEĞİL, yalnız bu
 * kapalı kümeden bir kod dışarı sızar (kontrolör eki). `round_farki`/
 * `randomness_farki` düzeltme turu 1 B8 EKİ (önceden `imza_farki`ya
 * toplanıyordu). */
export type BeaconRelaySinif =
  | 'timeout'
  | 'dns'
  | 'http_4xx'
  | 'http_5xx'
  | 'gecersiz_yanit'
  | 'imza_farki'
  | 'round_farki'
  | 'randomness_farki';

export interface BeaconBasarili {
  signature: string;
}

export interface BeaconBasarisiz {
  hata: 'beacon_erisilemedi' | 'beacon_tutarsiz';
  siniflar: BeaconRelaySinif[];
}

export type BeaconSonuc = BeaconBasarili | BeaconBasarisiz;

export interface BeaconGetirSecenekleri {
  /** Relay başına zaman aşımı (ms) — varsayılan 5000 (§5.3 md.2). */
  timeoutMs?: number;
  /** Test enjeksiyonu — vitest'te gerçek ağa ÇIKMADAN relay yanıtları sahtelenir. */
  fetchFn?: typeof fetch;
  /** EF'in `Deno.env.get('BEACON_MODE')` okuyup geçirdiği HAM değer —
   * yalnız TAM OLARAK `'test'` iken sahte imza üretilir; her şey (tanımsız
   * dahil) 'live' sayılır (fail-closed). */
  mode?: string;
}

const SIG_PATTERN = /^[0-9a-f]{96}$/;
const UTF8_ENCODER = new TextEncoder();

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function hexToBytes(hex: string): Uint8Array {
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  return out;
}

async function sha256Hex(bytes: Uint8Array): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new Uint8Array(bytes));
  return bytesToHex(new Uint8Array(digest));
}

// imza lower/trim normalize + ^[0-9a-f]{96}$ kapısı (görev kartı AYNEN).
function normalizeSig(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const v = raw.toLowerCase().trim();
  return SIG_PATTERN.test(v) ? v : null;
}

interface RelayOk {
  ok: true;
  round: number;
  signature: string;
  randomness: string | null;
}
interface RelayFail {
  ok: false;
  sinif: BeaconRelaySinif;
}
type RelaySonuc = RelayOk | RelayFail;

// `instanceof Error` KULLANILMAZ — spec'e göre `DOMException` bir `Error`
// ALT SINIFI DEĞİLDİR (Deno/Node fetch'i öyle davransa da jsdom'un
// `DOMException`'ı davranmaz); ortamlar arası TUTARLI kalması için yalnız
// `.name` alanına (ördek-tipleme) bakılır.
function abortMuydu(e: unknown): boolean {
  const isim = typeof e === 'object' && e !== null && 'name' in e ? (e as { name: unknown }).name : undefined;
  return isim === 'AbortError';
}

async function relayCagir(url: string, timeoutMs: number, fetchFn: typeof fetch): Promise<RelaySonuc> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    let resp: Response;
    try {
      resp = await fetchFn(url, { signal: controller.signal });
    } catch (e) {
      // AbortController tetiklendiyse (zaman aşımı) 'timeout'; her ÖTEKİ ağ
      // hatası (bağlantı reddi/DNS çözümlenemedi/TLS vb.) — ayrım Deno/
      // tarayıcı fetch hata mesajlarında GÜVENİLİR biçimde YAPILAMAZ, bu
      // yüzden 'dns' KATALOG hatası olarak toplanır (drand'ın iki bilinen-iyi
      // HTTPS uç noktası için beklenen tek diğer arıza sınıfı budur — ham
      // mesaj/URL hiçbir koşulda dışarı sızmaz).
      return { ok: false, sinif: abortMuydu(e) ? 'timeout' : 'dns' };
    }

    if (!resp.ok) {
      return { ok: false, sinif: resp.status >= 500 ? 'http_5xx' : 'http_4xx' };
    }

    let gövde: unknown;
    try {
      gövde = await resp.json();
    } catch (e) {
      // B7 — `clearTimeout` artık bu bloğun TAMAMINI kapsayan `finally`de;
      // gövde okuması SIRASINDA tetiklenen bir abort de burada 'timeout'
      // olarak YAKALANIR (önceden 'gecersiz_yanit'e düşerdi, çünkü timer
      // fetch() döner dönmez temizleniyordu).
      return { ok: false, sinif: abortMuydu(e) ? 'timeout' : 'gecersiz_yanit' };
    }
    if (typeof gövde !== 'object' || gövde === null) return { ok: false, sinif: 'gecersiz_yanit' };
    const obj = gövde as Record<string, unknown>;

    const signature = normalizeSig(obj.signature);
    if (signature === null) return { ok: false, sinif: 'gecersiz_yanit' };
    if (typeof obj.round !== 'number' || !Number.isInteger(obj.round)) return { ok: false, sinif: 'gecersiz_yanit' };

    const randomness = typeof obj.randomness === 'string' ? obj.randomness.toLowerCase().trim() : null;

    return { ok: true, round: obj.round, signature, randomness };
  } finally {
    // B7 (düzeltme turu 1) — timer'ın iptali artık YANIT GÖVDESİ TAM
    // OKUNANA/parse EDİLENE kadar ERTELENİR (önceden fetch() döner dönmez,
    // gövde okumadan ÖNCE çağrılıyordu — bir relay başlıkları hemen dönüp
    // gövdeyi SONSUZA dek akıtmayı bırakırsa `resp.json()` HİÇBİR ZAMAN
    // aşılmayan bir zaman aşımı korumasına sahip DEĞİLDİ).
    clearTimeout(timer);
  }
}

// BEACON_MODE=test — deterministik sahte imza. Gerçek BLS G1 imzası 48 bayt
// (96 hex); tek sha256 turu 32 bayt verdiğinden İKİNCİ bir sha256 turuyla
// genişletilir (basit/SABİT, kriptografik güvenlik AMACI YOK — yalnız
// yerel/CI determinizmi): digest1 = sha256("g41-beacon-test:<round>"),
// digest2 = sha256(digest1 ‖ 0x01); imza = digest1(32B) ‖ digest2[0..16)(16B)
// = 48 bayt = 96 hex. Çıktı HER ZAMAN SIG_PATTERN'i sağlar.
async function testImzaUret(round: number): Promise<string> {
  const digest1 = hexToBytes(await sha256Hex(UTF8_ENCODER.encode(`g41-beacon-test:${round}`)));
  const digest2 = hexToBytes(await sha256Hex(new Uint8Array([...digest1, 0x01])));
  const imza = new Uint8Array(48);
  imza.set(digest1, 0);
  imza.set(digest2.slice(0, 16), 32);
  return bytesToHex(imza);
}

/** İki relay'i paralel dener (§5.3 md.2). TEK relay KABUL EDİLMEZ — ikisi de
 * başarıyla dönmeli, imzaları/round'ları/randomness'ları tutarlı olmalı.
 * `mode==='test'` iken ağa hiç çıkmadan sahte-ama-deterministik imza döner. */
export async function beaconGetir(round: number, secenekler: BeaconGetirSecenekleri = {}): Promise<BeaconSonuc> {
  if (secenekler.mode === 'test') {
    return { signature: await testImzaUret(round) };
  }

  const timeoutMs = secenekler.timeoutMs ?? 5000;
  const fetchFn = secenekler.fetchFn ?? fetch;
  const [url1, url2] = beaconRelayUrls(round);

  const [r1, r2] = await Promise.all([relayCagir(url1, timeoutMs, fetchFn), relayCagir(url2, timeoutMs, fetchFn)]);

  if (!r1.ok || !r2.ok) {
    const siniflar: BeaconRelaySinif[] = [];
    if (!r1.ok) siniflar.push(r1.sinif);
    if (!r2.ok) siniflar.push(r2.sinif);
    return { hata: 'beacon_erisilemedi', siniflar };
  }

  // Buraya kadar r1/r2 TS tarafından RelayOk'a daraltıldı (`ok` ayırt edici
  // alanı — yukarıdaki erken dönüş `!r1.ok || !r2.ok` ihtimalini ELEDİ).
  //
  // B8 (düzeltme turu 1) — imza/round/randomness AYRI sınıflara ayrıldı;
  // BİRDEN FAZLA tutarsızlık AYNI ANDA raporlanabilir (siniflar birikimlidir,
  // önceki tek-'imza_farki' varsayımı KALDIRILDI).
  const siniflar: BeaconRelaySinif[] = [];
  if (r1.signature !== r2.signature) siniflar.push('imza_farki');
  if (r1.round !== round || r2.round !== round) siniflar.push('round_farki');

  const [r1RandomnessOk, r2RandomnessOk] = await Promise.all([
    r1.randomness === null ? true : sha256Hex(hexToBytes(r1.signature)).then((h) => h === r1.randomness),
    r2.randomness === null ? true : sha256Hex(hexToBytes(r2.signature)).then((h) => h === r2.randomness),
  ]);
  if (!r1RandomnessOk || !r2RandomnessOk) siniflar.push('randomness_farki');

  if (siniflar.length > 0) {
    return { hata: 'beacon_tutarsiz', siniflar };
  }

  return { signature: r1.signature };
}
