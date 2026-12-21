// Kilitleme kuralları (Y6-6 kartı A11, G11). Saf işlevdir; electron'ı ithal etmez.
//
// `donusYolu`: kilitlenirken ana pencerenin adresinden kilit açılınca dönülecek uygulama içi yol (`pathname + search +
// hash`). Yalnız uygulamanın kendi kökeni (app://ilkadim; port ve kullanıcı bilgisi yok) kabul edilir; kapı sayfası
// (`/acilis.html`) için, köken dışı ya da bozuk adreste null. Y7-7: giriş ekranı söküldü, hariç yol listesinden çıktı.

const HARIC_YOLLAR = new Set(['/acilis.html']);

export function donusYolu(url: string): string | null {
  if (typeof url !== 'string') return null;
  let ayrik: URL;
  try {
    ayrik = new URL(url);
  } catch {
    return null;
  }
  if (
    ayrik.protocol !== 'app:' ||
    ayrik.hostname !== 'ilkadim' ||
    ayrik.port !== '' ||
    ayrik.username !== '' ||
    ayrik.password !== ''
  ) {
    return null;
  }
  const yol = ayrik.pathname === '' ? '/' : ayrik.pathname;
  if (!yol.startsWith('/') || yol.startsWith('//') || HARIC_YOLLAR.has(yol)) return null;
  return `${yol}${ayrik.search}${ayrik.hash}`;
}
