// Boşta kilit kararı: saf işlev (Y6-6 kartı A2, G12). Etkinlik uygulamanın kullanımıdır (preload bildirir); sistemin
// boşta süresine bakılmaz. Saat 1 dakikadan çok geri alınmışsa (son etkinlik gelecekte) da kilitlenir.

export const BOSTA_SECENEKLERI = [5, 10, 15, 30] as const;
export const VARSAYILAN_BOSTA = 10;
export type BostaDakika = (typeof BOSTA_SECENEKLERI)[number];

const DAKIKA_MS = 60_000;
const SAAT_GERI_TOLERANSI_MS = 60_000;

export function bostaDakikaMi(deger: unknown): deger is BostaDakika {
  return typeof deger === 'number' && (BOSTA_SECENEKLERI as readonly number[]).includes(deger);
}

export function bostaKarari(g: { simdi: number; sonEtkinlik: number; bostaDakika: BostaDakika }): boolean {
  if (g.sonEtkinlik - g.simdi > SAAT_GERI_TOLERANSI_MS) return true;
  return g.simdi - g.sonEtkinlik >= g.bostaDakika * DAKIKA_MS;
}
