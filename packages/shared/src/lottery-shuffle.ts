// Aşama 12 Görev 5 — deterministik kura karıştırma (§7.2b "Çekiliş algoritması").
// `public.lottery_shuffle(uuid[], bytea)` (supabase/migrations/20260803120000_kura_shuffle.sql)
// ile MANTIKSAL İKİZ: bit-bit AYNI çıktıyı üretmek ZORUNDA (3 sabit vektör
// pgTAP'ta ve burada AYNI literal dizilerle assert edilir — tests/shared/lottery-shuffle.test.ts).
//
// Rastgelelik kaynağı: sayaç c=0'dan başlar; her ihtiyaçta
// `block = sha256(seed ‖ uint32be(c))` (32 bayt) üretilir; bloktan 4'er baytlık
// uint32'ler SIRAYLA (big-endian) tüketilir — blok başına 8 çekiliş; blok
// tükenince c++ ile yeni blok üretilir. Fisher–Yates GERİYE doğru (i = n-1..1);
// `draw(k)` rejection sampling ile mod-bias'ı önler
// (`limit = floor(2^32/k) * k`; değer >= limit ise atılıp yeniden çekilir).
//
// WebCrypto (`crypto.subtle.digest`) kullanılır — Deno/tarayıcı ortamında
// SubtleCrypto ASENKRON olduğundan bu fonksiyon da asenkron; `@noble/hashes`
// GEREKMEZ. Saf fonksiyon: girdi dizisi (`ids`) MUTATE edilmez, side-effect yok.

const UINT32_SPACE = 0x100000000; // 2^32

/** "a1b2..." hex metnini bayt dizisine çevirir. Tek sayıda karakter veya
 * hex-dışı karakter `Error` fırlatır (sessiz veri bozulması yerine erken hata). */
export function hexToBytes(hex: string): Uint8Array {
  if (hex.length % 2 !== 0) {
    throw new Error('hexToBytes: tek sayıda hex karakteri');
  }
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < bytes.length; i += 1) {
    const byteHex = hex.slice(i * 2, i * 2 + 2);
    if (!/^[0-9a-fA-F]{2}$/.test(byteHex)) {
      throw new Error('hexToBytes: geçersiz hex karakteri');
    }
    bytes[i] = Number.parseInt(byteHex, 16);
  }
  return bytes;
}

/** `bytes[offset..offset+3]`'ü big-endian uint32'ye çevirir (`>>> 0` işaretsiz sonuç garantisi). */
export function bytesToUint32BE(bytes: Uint8Array, offset: number): number {
  return (
    ((bytes[offset] << 24) |
      (bytes[offset + 1] << 16) |
      (bytes[offset + 2] << 8) |
      bytes[offset + 3]) >>>
    0
  );
}

function uint32ToBytesBE(value: number): Uint8Array {
  const bytes = new Uint8Array(4);
  bytes[0] = (value >>> 24) & 0xff;
  bytes[1] = (value >>> 16) & 0xff;
  bytes[2] = (value >>> 8) & 0xff;
  bytes[3] = value & 0xff;
  return bytes;
}

function concatBytes(a: Uint8Array, b: Uint8Array): Uint8Array {
  const out = new Uint8Array(a.length + b.length);
  out.set(a, 0);
  out.set(b, a.length);
  return out;
}

async function sha256(bytes: Uint8Array): Promise<Uint8Array> {
  // `new Uint8Array(bytes)` — kopyalayan overload'ı KASITLI seçer: TS 6'nın
  // tipik Uint8Array<ArrayBufferLike> ile SubtleCrypto'nun beklediği
  // Uint8Array<ArrayBuffer> (BufferSource) arasındaki genel-parametre
  // uyuşmazlığını `as`/tip zorlamasına GEREK KALMADAN, gerçek bir tazelenmiş
  // ArrayBuffer'a kopyalayarak çözer (fonksiyonel fark yok — digest zaten
  // baytları okur, referans paylaşımı gerekmez).
  const digest = await crypto.subtle.digest('SHA-256', new Uint8Array(bytes));
  return new Uint8Array(digest);
}

/**
 * `ids`'i `seedHex` tohumundan türeyen deterministik akışla Fisher–Yates
 * karıştırır. Aynı `ids` sırası + aynı `seedHex` → bit-bit aynı çıktı
 * (`public.lottery_shuffle` ile birebir). `ids` MUTATE EDİLMEZ — yeni dizi
 * döner. 0 veya 1 elemanlı girdi olduğu gibi (kopyalanarak) döner.
 */
export async function lotteryShuffle(ids: readonly string[], seedHex: string): Promise<string[]> {
  const result = [...ids];
  const n = result.length;
  if (n < 2) {
    return result;
  }

  const seedBytes = hexToBytes(seedHex);
  let counter = 0;
  let block = await sha256(concatBytes(seedBytes, uint32ToBytesBE(counter)));
  let offset = 0; // sonraki okunacak 4-baytlık ünite (0..7)

  const nextUint32 = async (): Promise<number> => {
    if (offset === 8) {
      counter += 1;
      block = await sha256(concatBytes(seedBytes, uint32ToBytesBE(counter)));
      offset = 0;
    }
    const value = bytesToUint32BE(block, offset * 4);
    offset += 1;
    return value;
  };

  const draw = async (k: number): Promise<number> => {
    const limit = Math.floor(UINT32_SPACE / k) * k;
    let value = await nextUint32();
    while (value >= limit) {
      value = await nextUint32();
    }
    return value % k;
  };

  for (let i = n - 1; i >= 1; i -= 1) {
    const j = await draw(i + 1);
    const tmp = result[i];
    result[i] = result[j];
    result[j] = tmp;
  }

  return result;
}
