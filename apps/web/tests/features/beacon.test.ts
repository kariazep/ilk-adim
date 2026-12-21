// apps/web/tests/features/beacon.test.ts — G41 Kura v2 Görev 11.
// `supabase/functions/_shared/beacon.ts` BİLEREK Deno'suz saf TS'tir (yalnız
// global `fetch`/`crypto.subtle`/`AbortController` — Deno'da VE burada,
// vitest/jsdom'da AYNI şekilde çalışır) — bu yüzden gerçek EF çalışma
// zamanına (Deno) hiç ihtiyaç DUYMADAN doğrudan İTHAL EDİLİP test edilebilir
// (`packages/shared/src/lottery-engine.ts`'in WebCrypto ikizi İLE AYNI ilke).
// Ağa HİÇ ÇIKILMAZ — her testte `fetchFn` enjeksiyonuyla relay yanıtları
// sahtelenir.
import { describe, it, expect, vi } from 'vitest';
import { beaconGetir, beaconRelayUrls } from '../../../../supabase/functions/_shared/beacon';

const ROUND = 123456;
const SIG_A = 'a1'.repeat(48); // 96 hex — geçerli biçim
const SIG_B = 'b2'.repeat(48); // 96 hex — SIG_A'dan FARKLI

// `node:crypto` KULLANILMAZ: `@types/node` yalnız `tsconfig.node.json` (vite.config.ts)
// programında, ana programın `types` listesinde değil (G117). `beacon.ts`'in KENDİSİYLE
// AYNI WebCrypto kalıbı (`crypto.subtle.digest` — `packages/shared/src/
// lottery-engine.ts`'in sha256Hex ikizi).
async function randomnessOf(sigHex: string): Promise<string> {
  const bytes = new Uint8Array(sigHex.length / 2);
  for (let i = 0; i < bytes.length; i++) bytes[i] = parseInt(sigHex.slice(i * 2, i * 2 + 2), 16);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

interface RelayCevap {
  status?: number;
  body?: unknown; // JSON.stringify edilir — `undefined` ise gövde bozuk metin döner (gecersiz_yanit testleri için).
  raw?: string; // verilirse `body` yok sayılır, AYNEN gövde olarak döner.
  throwName?: string; // verilirse fetch REJECT olur (ör. 'AbortError' → timeout sınıfı, başka isim → 'dns').
  hangBody?: boolean; // verilirse fetch BAŞLIKLARLA (200) HEMEN döner ama `.json()` abort'a KADAR asılır (B7 testi).
}

// `api.drand.sh` ve `drand.cloudflare.com` isteklerini AYRI AYRI yanıtlayan
// sahte `fetch` — beaconRelayUrls(round) sırasına GÜVENMEZ, URL içeriğine bakar.
function makeFetch(apiDrand: RelayCevap, cloudflare: RelayCevap): typeof fetch {
  const cevapVer = (c: RelayCevap, signal: AbortSignal | null | undefined): Promise<Response> => {
    if (c.throwName !== undefined) {
      return Promise.reject(new DOMException('sahte hata', c.throwName));
    }
    if (c.hangBody) {
      // B7 (düzeltme turu 1) — gerçek bir `Response` DEĞİL, yalnız `.ok`/
      // `.status`/`.json()` taşıyan sahte bir nesne: `.json()` asla
      // KENDİLİĞİNDEN çözülmez, yalnız AYNI isteğin abort sinyali tetiklenince
      // reddolur — `relayCagir`in `clearTimeout`u artık `resp.json()`
      // TAMAMLANANA kadar ERTELEDİĞİNİ (finally) kanıtlar.
      const sahteYanit = {
        ok: true,
        status: 200,
        json: () =>
          new Promise((_resolve, reject) => {
            signal?.addEventListener('abort', () => reject(new DOMException('gövde askıda', 'AbortError')));
          }),
      };
      return Promise.resolve(sahteYanit as unknown as Response);
    }
    const gövde = c.raw ?? JSON.stringify(c.body ?? {});
    return Promise.resolve(new Response(gövde, { status: c.status ?? 200 }));
  };
  return vi.fn((url: string, init?: RequestInit) => {
    if (url.includes('api.drand.sh')) return cevapVer(apiDrand, init?.signal);
    if (url.includes('drand.cloudflare.com')) return cevapVer(cloudflare, init?.signal);
    throw new Error(`beklenmeyen relay URL: ${url}`);
  }) as unknown as typeof fetch;
}

describe('beaconRelayUrls', () => {
  it('quicknet chain hash + iki bilinen relay şablonu (§5.3 md.2 AYNEN)', () => {
    const [url1, url2] = beaconRelayUrls(42);
    expect(url1).toBe(
      'https://api.drand.sh/v2/chains/52db9ba70e0cc0f6eaf7803dd07447a1f5477735fd3f661792ba94600c84e971/rounds/42',
    );
    expect(url2).toBe(
      'https://drand.cloudflare.com/52db9ba70e0cc0f6eaf7803dd07447a1f5477735fd3f661792ba94600c84e971/public/42',
    );
  });
});

describe('beaconGetir — mutlu yol', () => {
  it('iki relay AYNI imza/round/randomness ile dönerse başarı (signature) döner', async () => {
    const randomness = await randomnessOf(SIG_A);
    const fetchFn = makeFetch(
      { body: { round: ROUND, signature: SIG_A, randomness } },
      { body: { round: ROUND, signature: SIG_A, randomness } },
    );

    const sonuc = await beaconGetir(ROUND, { fetchFn });

    expect(sonuc).toEqual({ signature: SIG_A });
  });

  it('imza büyük/harf-karışık + baştaki/sondaki boşlukla dönerse normalize edilir (lower/trim)', async () => {
    const randomness = await randomnessOf(SIG_A);
    const buyukHarfli = `  ${SIG_A.toUpperCase()}  `;
    const fetchFn = makeFetch(
      { body: { round: ROUND, signature: buyukHarfli, randomness } },
      { body: { round: ROUND, signature: SIG_A, randomness } },
    );

    const sonuc = await beaconGetir(ROUND, { fetchFn });

    expect(sonuc).toEqual({ signature: SIG_A });
  });

  it('relay randomness alanı TAŞIMIYORSA (opsiyonel) yalnız imza/round karşılaştırılır', async () => {
    const fetchFn = makeFetch(
      { body: { round: ROUND, signature: SIG_A } },
      { body: { round: ROUND, signature: SIG_A } },
    );

    const sonuc = await beaconGetir(ROUND, { fetchFn });

    expect(sonuc).toEqual({ signature: SIG_A });
  });

  it("iki relay'i de doğru URL'lerle (round gömülü) çağırır", async () => {
    const randomness = await randomnessOf(SIG_A);
    const fetchFn = makeFetch(
      { body: { round: ROUND, signature: SIG_A, randomness } },
      { body: { round: ROUND, signature: SIG_A, randomness } },
    );

    await beaconGetir(ROUND, { fetchFn });

    const [url1, url2] = beaconRelayUrls(ROUND);
    expect(fetchFn).toHaveBeenCalledWith(url1, expect.objectContaining({ signal: expect.anything() }));
    expect(fetchFn).toHaveBeenCalledWith(url2, expect.objectContaining({ signal: expect.anything() }));
  });
});

describe('beaconGetir — tek relay kabul edilmez (beacon_erisilemedi)', () => {
  it("bir relay HTTP 500 dönerse (öteki başarılı olsa BİLE) beacon_erisilemedi + o relay'in sınıfı", async () => {
    const randomness = await randomnessOf(SIG_A);
    const fetchFn = makeFetch({ status: 500, raw: 'sunucu hatasi' }, { body: { round: ROUND, signature: SIG_A, randomness } });

    const sonuc = await beaconGetir(ROUND, { fetchFn });

    expect(sonuc).toEqual({ hata: 'beacon_erisilemedi', siniflar: ['http_5xx'] });
  });

  it('bir relay HTTP 404 dönerse http_4xx sınıfı', async () => {
    const randomness = await randomnessOf(SIG_A);
    const fetchFn = makeFetch({ status: 404, raw: 'bulunamadi' }, { body: { round: ROUND, signature: SIG_A, randomness } });

    const sonuc = await beaconGetir(ROUND, { fetchFn });

    expect(sonuc).toEqual({ hata: 'beacon_erisilemedi', siniflar: ['http_4xx'] });
  });

  it('ikisi de başarısız olursa siniflar İKİ elemanlı (relay sırasıyla)', async () => {
    const fetchFn = makeFetch({ status: 500, raw: 'x' }, { status: 404, raw: 'y' });

    const sonuc = await beaconGetir(ROUND, { fetchFn });

    expect(sonuc).toEqual({ hata: 'beacon_erisilemedi', siniflar: ['http_5xx', 'http_4xx'] });
  });

  it('bozuk JSON gövdesi gecersiz_yanit sınıfına düşer (96-hex kapısı DOLAYLI — parse edilemeyen gövde)', async () => {
    const randomness = await randomnessOf(SIG_A);
    const fetchFn = makeFetch(
      { raw: 'bu-json-degil{{{' },
      { body: { round: ROUND, signature: SIG_A, randomness } },
    );

    const sonuc = await beaconGetir(ROUND, { fetchFn });

    expect(sonuc).toEqual({ hata: 'beacon_erisilemedi', siniflar: ['gecersiz_yanit'] });
  });

  it('96-hex KAPISI: imza yanlış uzunlukta/hex-dışı karakter taşıyorsa gecersiz_yanit', async () => {
    const randomness = await randomnessOf(SIG_A);
    const fetchFn = makeFetch(
      { body: { round: ROUND, signature: 'kisa-ve-hex-degil' } },
      { body: { round: ROUND, signature: SIG_A, randomness } },
    );

    const sonuc = await beaconGetir(ROUND, { fetchFn });

    expect(sonuc).toEqual({ hata: 'beacon_erisilemedi', siniflar: ['gecersiz_yanit'] });
  });

  it('round alanı sayı DEĞİLSE (ör. string) gecersiz_yanit', async () => {
    const randomness = await randomnessOf(SIG_A);
    const fetchFn = makeFetch(
      { body: { round: String(ROUND), signature: SIG_A } },
      { body: { round: ROUND, signature: SIG_A, randomness } },
    );

    const sonuc = await beaconGetir(ROUND, { fetchFn });

    expect(sonuc).toEqual({ hata: 'beacon_erisilemedi', siniflar: ['gecersiz_yanit'] });
  });

  it('timeout sınıfı: relay zaman aşımına uğrarsa (AbortError) HER İKİSİ timeout ise siniflar=[timeout,timeout]', async () => {
    const asilaCevapVermeyenFetch: typeof fetch = vi.fn((_url: string, init?: RequestInit) => {
      return new Promise((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => {
          reject(new DOMException('zaman asimi', 'AbortError'));
        });
      });
    }) as unknown as typeof fetch;

    const sonuc = await beaconGetir(ROUND, { fetchFn: asilaCevapVermeyenFetch, timeoutMs: 15 });

    expect(sonuc).toEqual({ hata: 'beacon_erisilemedi', siniflar: ['timeout', 'timeout'] });
  });

  it('ağ hatası (AbortError DIŞI bir reject) dns sınıfına düşer', async () => {
    const randomness = await randomnessOf(SIG_A);
    const fetchFn = makeFetch(
      { throwName: 'NetworkError' },
      { body: { round: ROUND, signature: SIG_A, randomness } },
    );

    const sonuc = await beaconGetir(ROUND, { fetchFn });

    expect(sonuc).toEqual({ hata: 'beacon_erisilemedi', siniflar: ['dns'] });
  });
});

describe('relayCagir — B7 (düzeltme turu 1): clearTimeout zamanlaması', () => {
  it('başlıklar HEMEN döner ama gövde okuması ASILI KALIRSA da timeout sınıfına düşer (clearTimeout artık gövde okunana kadar ERTELENİR)', async () => {
    const randomness = await randomnessOf(SIG_A);
    // apiDrand: 200 döner ama .json() asla kendiliğinden çözülmez (yalnız
    // abort ile reddolur) — cloudflare: normal mutlu yol. Overall sonuç TEK
    // relay'in (apiDrand) çökmesiyle beacon_erisilemedi olur — bu blok o
    // GENEL "relay başarısız" ailesinden AYRI tutulur çünkü test ettiği şey
    // relayCagir'in `finally`deki `clearTimeout` ZAMANLAMASIDIR (B7'nin
    // KENDİ regresyonu), yalnızca bir hata sınıflandırması DEĞİL.
    const fetchFn = makeFetch({ hangBody: true }, { body: { round: ROUND, signature: SIG_A, randomness } });

    const sonuc = await beaconGetir(ROUND, { fetchFn, timeoutMs: 15 });

    expect(sonuc).toEqual({ hata: 'beacon_erisilemedi', siniflar: ['timeout'] });
  });
});

describe('beaconGetir — çapraz kontrol tutarsızlığı (beacon_tutarsiz)', () => {
  // B8 (düzeltme turu 1) — imza/round/randomness AYRI sınıflara ayrıldı;
  // aşağıdaki üç test ÖNCEDEN hepsi 'imza_farki' bekliyordu, artık KENDİ
  // sınıfını bekler (siniflar birikimlidir — bir sonraki test bunu kanıtlar).
  it('imza farkı: iki relay FARKLI imza döndürürse (round/randomness kendi içinde tutarlıyken) yalnız imza_farki', async () => {
    const fetchFn = makeFetch(
      { body: { round: ROUND, signature: SIG_A, randomness: await randomnessOf(SIG_A) } },
      { body: { round: ROUND, signature: SIG_B, randomness: await randomnessOf(SIG_B) } },
    );

    const sonuc = await beaconGetir(ROUND, { fetchFn });

    expect(sonuc).toEqual({ hata: 'beacon_tutarsiz', siniflar: ['imza_farki'] });
  });

  it("round farkı: imza AYNIYKEN bir relay'in round'u istenenle EŞLEŞMEZSE yalnız round_farki", async () => {
    const randomness = await randomnessOf(SIG_A);
    const fetchFn = makeFetch(
      { body: { round: ROUND, signature: SIG_A, randomness } },
      { body: { round: ROUND + 1, signature: SIG_A, randomness } },
    );

    const sonuc = await beaconGetir(ROUND, { fetchFn });

    expect(sonuc).toEqual({ hata: 'beacon_tutarsiz', siniflar: ['round_farki'] });
  });

  it('randomness çapraz kontrolü: imza/round AYNIYKEN randomness sha256(signature) İLE EŞLEŞMEZSE yalnız randomness_farki', async () => {
    const fetchFn = makeFetch(
      { body: { round: ROUND, signature: SIG_A, randomness: await randomnessOf(SIG_A) } },
      { body: { round: ROUND, signature: SIG_A, randomness: 'ff'.repeat(32) } }, // yanlış randomness
    );

    const sonuc = await beaconGetir(ROUND, { fetchFn });

    expect(sonuc).toEqual({ hata: 'beacon_tutarsiz', siniflar: ['randomness_farki'] });
  });

  it('BİRDEN FAZLA tutarsızlık AYNI ANDA raporlanır (siniflar birikimlidir — tek-neden varsayımı YOK)', async () => {
    // İki relay HEM farklı imza HEM farklı round döndürür; her ikisinin
    // randomness'ı KENDİ imzasıyla tutarlı (randomness_farki TETİKLENMEZ).
    const fetchFn = makeFetch(
      { body: { round: ROUND, signature: SIG_A, randomness: await randomnessOf(SIG_A) } },
      { body: { round: ROUND + 1, signature: SIG_B, randomness: await randomnessOf(SIG_B) } },
    );

    const sonuc = await beaconGetir(ROUND, { fetchFn });

    expect(sonuc).toEqual({ hata: 'beacon_tutarsiz', siniflar: ['imza_farki', 'round_farki'] });
  });
});

describe('beaconGetir — BEACON_MODE=test determinizmi', () => {
  it('AĞA HİÇ ÇIKMADAN (fetchFn çağrılmadan) sahte-ama-96-hex bir imza döner', async () => {
    const fetchFn = vi.fn();

    const sonuc = await beaconGetir(999, { mode: 'test', fetchFn: fetchFn as unknown as typeof fetch });

    expect(fetchFn).not.toHaveBeenCalled();
    expect('signature' in sonuc).toBe(true);
    if ('signature' in sonuc) {
      expect(sonuc.signature).toMatch(/^[0-9a-f]{96}$/);
    }
  });

  it('AYNI round İKİ ayrı çağrıda AYNI imzayı üretir (determinizm)', async () => {
    const s1 = await beaconGetir(777, { mode: 'test' });
    const s2 = await beaconGetir(777, { mode: 'test' });

    expect(s1).toEqual(s2);
  });

  it('FARKLI round FARKLI imza üretir', async () => {
    const s1 = await beaconGetir(1, { mode: 'test' });
    const s2 = await beaconGetir(2, { mode: 'test' });

    expect(s1).not.toEqual(s2);
  });

  it("mode 'live'/tanımsız iken gerçek fetchFn çağrılır (fail-closed varsayılan)", async () => {
    const randomness = await randomnessOf(SIG_A);
    const fetchFn = makeFetch(
      { body: { round: ROUND, signature: SIG_A, randomness } },
      { body: { round: ROUND, signature: SIG_A, randomness } },
    );

    await beaconGetir(ROUND, { fetchFn }); // mode verilmedi → 'live' (varsayılan) → fetchFn ÇAĞRILIR.
    await beaconGetir(ROUND, { fetchFn, mode: 'live' });

    expect(fetchFn).toHaveBeenCalledTimes(4); // 2 çağrı × 2 relay.
  });
});
