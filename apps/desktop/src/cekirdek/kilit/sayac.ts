// Yanlış deneme sayacı: saf işlevler (Y6-6 kartı A2, G8). Saat çağırandan gelir; bu modül diske yazmaz.
//
// Bekleme tablosu: 1 – 4. yanlış 0 · 5. → 1 dk · 6. → 2 dk · 7. → 4 dk · 8. → 8 dk · 9. ve sonrası → 15 dk.
// Bekleme `baslangic` anından sayılır. Sistem saati geri alınmışsa (simdi < sonGorulen) ve bekleme son görülen anda
// hâlâ sürüyorsa bekleme o andan YENİDEN başlar. Saati ileri almak beklemeyi bitirir (kart "açık kalanlar").

export interface SayacKaydi {
  yanlis: number;
  beklemeMs: number;
  baslangic: number;
  sonGorulen: number;
}

export const BEKLEMESIZ_YANLIS = 4;
const BEKLEME_TABLOSU_MS = [60_000, 120_000, 240_000, 480_000];
const EN_UZUN_BEKLEME_MS = 900_000;

function beklemeHesapla(yanlis: number): number {
  if (yanlis <= BEKLEMESIZ_YANLIS) return 0;
  return BEKLEME_TABLOSU_MS[yanlis - BEKLEMESIZ_YANLIS - 1] ?? EN_UZUN_BEKLEME_MS;
}

export function kalanBekleme(kayit: SayacKaydi, simdi: number): { kalanMs: number; kayit: SayacKaydi } {
  const sonGordugundeSuruyordu = kayit.sonGorulen < kayit.baslangic + kayit.beklemeMs;
  if (simdi < kayit.sonGorulen && kayit.beklemeMs > 0 && sonGordugundeSuruyordu) {
    return { kalanMs: kayit.beklemeMs, kayit: { ...kayit, baslangic: simdi, sonGorulen: simdi } };
  }
  const kalanMs = Math.max(0, kayit.baslangic + kayit.beklemeMs - simdi);
  return { kalanMs, kayit: { ...kayit, sonGorulen: Math.max(kayit.sonGorulen, simdi) } };
}

export function yanlisIsle(kayit: SayacKaydi, simdi: number): SayacKaydi {
  const yanlis = kayit.yanlis + 1;
  return { yanlis, beklemeMs: beklemeHesapla(yanlis), baslangic: simdi, sonGorulen: simdi };
}

export function sayaciSifirla(simdi: number): SayacKaydi {
  return { yanlis: 0, beklemeMs: 0, baslangic: simdi, sonGorulen: simdi };
}

// Arayüze dönen bekleme süresi tam saniyedir, yukarı yuvarlanır (kalan 1 ms de "1 saniye" gösterilir).
export function saniyeye(ms: number): number {
  return Math.ceil(ms / 1000);
}
