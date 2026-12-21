// Sürüm karşılaştırması (Y8-5 kartı A2, G4, L9). Yalnız `x.y.z` biçimi (üç negatif olmayan tamsayı, baştaki sıfırsız)
// sürüm sayılır; ön sürüm ya da yapı eki taşıyan, boş ya da bozuk değer hiçbir zaman "büyük" değildir. Eski sürüme
// düşürmenin ikinci kilidi budur (birincisi kütüphanenin `allowDowngrade: false` ayarı).
const SURUM = /^(0|[1-9]\d{0,8})\.(0|[1-9]\d{0,8})\.(0|[1-9]\d{0,8})$/;

/** Geçerli `x.y.z` sürümünün üç sayısı; geçersizse null. */
export function surumuCoz(deger: unknown): [number, number, number] | null {
  if (typeof deger !== 'string') return null;
  const m = SURUM.exec(deger);
  return m === null ? null : [Number(m[1]), Number(m[2]), Number(m[3])];
}

/** `aday` geçerli bir `x.y.z` ise ve `kurulu`dan büyükse true; kurulu sürüm okunamıyorsa false. */
export function surumBuyukMu(aday: string, kurulu: string): boolean {
  const a = surumuCoz(aday);
  const k = surumuCoz(kurulu);
  if (a === null || k === null) return false;
  for (let i = 0; i < 3; i += 1) {
    if (a[i] !== k[i]) return a[i] > k[i];
  }
  return false;
}
