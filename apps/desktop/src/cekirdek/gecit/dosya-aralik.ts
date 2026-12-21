// Range başlığı çözümleme (Y7-1 kartı G10) — saf işlev. Yalnız tek aralık desteklenir: `bytes=a-b`, `bytes=a-`,
// `bytes=-n`. Çoklu aralık ve sözdizimi bozuk başlık yok sayılır (tam içerik, 200); sözdizimi doğru ama dosyayla
// karşılanamayan aralık (başı boyutun dışında, sıfır sonek, boş dosya) 416 içindir. Son boyutu aşarsa kırpılır.
export type AralikSonucu =
  | { tur: 'tam' }
  | { tur: 'parca'; bas: number; son: number } // son DAHİL
  | { tur: 'karsilanamaz' };

const TEK_ARALIK = /^bytes\s*=\s*(\d*)-(\d*)$/i;

export function araligiCoz(baslik: string | undefined, boyut: number): AralikSonucu {
  if (baslik === undefined) return { tur: 'tam' };
  const eslesme = TEK_ARALIK.exec(baslik.trim());
  if (eslesme === null) return { tur: 'tam' };
  const [, basMetni, sonMetni] = eslesme;
  if (basMetni === '' && sonMetni === '') return { tur: 'tam' };

  if (basMetni === '') {
    const sonek = Number(sonMetni);
    if (!Number.isSafeInteger(sonek)) return { tur: 'tam' };
    if (sonek === 0 || boyut === 0) return { tur: 'karsilanamaz' };
    return { tur: 'parca', bas: Math.max(0, boyut - sonek), son: boyut - 1 };
  }

  const bas = Number(basMetni);
  const son = sonMetni === '' ? Number.POSITIVE_INFINITY : Number(sonMetni);
  if (!Number.isSafeInteger(bas) || (sonMetni !== '' && !Number.isSafeInteger(son))) return { tur: 'tam' };
  if (bas > son) return { tur: 'tam' };
  if (bas >= boyut) return { tur: 'karsilanamaz' };
  return { tur: 'parca', bas, son: Math.min(son, boyut - 1) };
}
