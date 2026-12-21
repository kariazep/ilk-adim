import type { IlkadimKoprusu } from '@shared/masaustu-kopru';

// Y6-4 kartı A8 — masaüstü köprüsü dikişi. Uygulama masaüstünde (Electron) çalışırken preload sayfaya
// `window.ilkadim` köprüsünü açar. Y7-7 — ürün yalnız köprüyle çalışır; köprü yokken (tasarım sayfası, birim
// testleri) veritabanı istemcisi bağlanamayan sabit adresle kurulur (`lib/supabase.ts`). Oturum diske YAZILMAZ: depo bellektedir, oturum anahtarı ilk okunuşta köprüden istenir (G6).

export const OTURUM_ANAHTARI = 'ilkadim-oturum';

export function masaustuKoprusu(): IlkadimKoprusu | null {
  if (typeof window === 'undefined') return null;
  return window.ilkadim ?? null;
}

export function masaustuMu(): boolean {
  return masaustuKoprusu() !== null;
}

// supabase-js `auth.storage` sözleşmesine uyan bellek deposu. `removeItem` (oturum düşünce) belleği siler; sonraki
// `getItem` köprüye yeniden sorar (G9). Oturum dışındaki anahtarlar yalnız bellekte tutulur, köprüye sorulmaz.
export function masaustuOturumDeposu(kopru: IlkadimKoprusu): {
  getItem(anahtar: string): Promise<string | null>;
  setItem(anahtar: string, deger: string): Promise<void>;
  removeItem(anahtar: string): Promise<void>;
} {
  const bellek = new Map<string, string>();
  return {
    async getItem(anahtar) {
      const kayitli = bellek.get(anahtar);
      if (kayitli !== undefined) return kayitli;
      if (anahtar !== OTURUM_ANAHTARI) return null;
      const oturum = await kopru.oturumAl();
      if (oturum === null) return null;
      const metin = JSON.stringify(oturum);
      bellek.set(anahtar, metin);
      return metin;
    },
    async setItem(anahtar, deger) {
      bellek.set(anahtar, deger);
    },
    async removeItem(anahtar) {
      bellek.delete(anahtar);
    },
  };
}
