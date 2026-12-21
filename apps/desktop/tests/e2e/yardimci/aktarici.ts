// Rastgelelik aktarıcılarının sahtesi (Y7-4 kartı P4, G11): kura çekimi pencere testlerinde gerçek ağa çıkmadan koşar.
// Sahte, testin kendi `uygulama.evaluate` çağrısında ana sürecin `globalThis.fetch`ini sarar; ürün kodunda bunun için
// bir yüzey yoktur. `beaconGetir` (supabase/functions/_shared/beacon.ts) `fetch`i çağrı anında küresel addan çözdüğü
// için sarma, yüklenmiş sunucu programına da işler. Yalnız iki aktarıcının adına giden istek sahtelenir ve ad başına
// sayılır; öbür istekler gerçek `fetch`e geçer.
import type { ElectronApplication } from '@playwright/test';

/** `beaconRelayUrls`in iki ana bilgisayar adı. */
export const AKTARICI_ADLARI = ['api.drand.sh', 'drand.cloudflare.com'] as const;

/**
 * - `tutarli`: iki aktarıcı istenen tur için aynı imzayı verir; `randomness` imzanın SHA-256 özetidir.
 * - `dusuk`: iki aktarıcıda da ağ hatası.
 * - `tutarsiz`: yanıtlar kendi içinde geçerli, imzalar farklı.
 * - `asili`: yanıt gelmez; istek çağıranın iptaliyle biter.
 */
export type AktariciKipi = 'tutarli' | 'dusuk' | 'tutarsiz' | 'asili';

interface SahteDurum {
  kip: AktariciKipi;
  sayim: Record<string, number>;
}

/** Sahteyi kurar; kuruluysa kipini değiştirir. Her çağrı sayımı sıfırlar. */
export async function aktariciKur(uygulama: ElectronApplication, kip: AktariciKipi): Promise<void> {
  await uygulama.evaluate(
    (_electron, g) => {
      const kuresel = globalThis as unknown as { __ilkadimAktarici?: SahteDurum };
      const sayim = Object.fromEntries(g.adlar.map((ad) => [ad, 0]));
      if (kuresel.__ilkadimAktarici !== undefined) {
        kuresel.__ilkadimAktarici.kip = g.kip;
        kuresel.__ilkadimAktarici.sayim = sayim;
        return;
      }
      const durum: SahteDurum = { kip: g.kip, sayim };
      kuresel.__ilkadimAktarici = durum;

      const { createHash } = process.getBuiltinModule('node:crypto');
      const gercek = globalThis.fetch;
      globalThis.fetch = async (girdi, secenek) => {
        const adres = new URL(girdi instanceof Request ? girdi.url : String(girdi));
        if (!g.adlar.includes(adres.hostname)) return gercek(girdi, secenek);
        durum.sayim[adres.hostname] += 1;
        if (durum.kip === 'dusuk') throw new TypeError('fetch failed');
        if (durum.kip === 'asili') {
          return new Promise<Response>((_coz, reddet) => {
            secenek?.signal?.addEventListener('abort', () => reddet(new DOMException('aborted', 'AbortError')));
          });
        }
        const tur = Number(adres.pathname.split('/').pop());
        const tuz = durum.kip === 'tutarsiz' ? adres.hostname : '';
        const imza = createHash('sha384').update(`aktarici-sahtesi:${tur}:${tuz}`).digest(); // 48 bayt, 96 onaltılık
        const randomness = createHash('sha256').update(imza).digest('hex');
        return Response.json({ round: tur, signature: imza.toString('hex'), randomness });
      };
    },
    { kip, adlar: [...AKTARICI_ADLARI] as string[] },
  );
}

/** Sahtelenen isteklerin ad başına sayısı; sahte kurulmamışsa hata. */
export async function aktariciSayimi(uygulama: ElectronApplication): Promise<Record<string, number>> {
  const sayim = await uygulama.evaluate(
    () => (globalThis as unknown as { __ilkadimAktarici?: SahteDurum }).__ilkadimAktarici?.sayim ?? null,
  );
  if (sayim === null) throw new Error('aktariciKur çağrılmadan aktariciSayimi istendi');
  return sayim;
}
