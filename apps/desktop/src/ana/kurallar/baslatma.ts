// Açılış kuralları (Y6-4 kartı A10, G5, G12). Saf işlevlerdir; electron'ı ithal etmez, diske dokunmaz.
//
//   tohumKarari               tohum (supabase/seed.sql) yalnız paketsiz kipte, `--tohum` argümanıyla ve dosya
//                             varsa uygulanır; paketli kipte argüman yok sayılır (G12).
//   yerelDurumdaAnahtarVarMi  Chromium'un `Local State` dosyasında şifreleme anahtarı (`os_crypt.encrypted_key`)
//                             yazılmış mı (G5: anahtar diske yazılmadan kurulum başlamaz).
//   yasakAnahtarVarMi         (Y6-8 kartı A3, K-Y6-24 (a)) paketli programın argümanlarında Chromium uzaktan hata
//                             ayıklama anahtarı (`--remote-debugging-…`) var mı. Chromium Windows'ta anahtarı `--`,
//                             `-` ya da `/` önekiyle ve büyük-küçük harf ayırmadan okur; dördü de yakalanır. Paketsiz
//                             kipte her zaman false (Playwright başlatması bu anahtarı kullanır).
import path from 'node:path';

const TOHUM_ARGUMANI = '--tohum';
const YASAK_ANAHTAR = /^(?:--|-|\/)remote-debugging-/i;

export function yasakAnahtarVarMi(girdi: { paketli: boolean; argumanlar: readonly string[] }): boolean {
  if (!girdi.paketli) return false;
  return girdi.argumanlar.some((arguman) => YASAK_ANAHTAR.test(arguman));
}

export function tohumKarari(girdi: {
  paketli: boolean;
  argumanlar: readonly string[];
  depoKoku: string;
  dosyaVarMi: (yol: string) => boolean;
}): string | null {
  if (girdi.paketli || !girdi.argumanlar.includes(TOHUM_ARGUMANI)) return null;
  const dosya = path.join(girdi.depoKoku, 'supabase', 'seed.sql');
  return girdi.dosyaVarMi(dosya) ? dosya : null;
}

export function yerelDurumdaAnahtarVarMi(metin: string | null): boolean {
  if (metin === null) return false;
  let veri: unknown;
  try {
    veri = JSON.parse(metin);
  } catch {
    return false;
  }
  if (typeof veri !== 'object' || veri === null) return false;
  const osCrypt: unknown = (veri as Record<string, unknown>).os_crypt;
  if (typeof osCrypt !== 'object' || osCrypt === null) return false;
  const anahtar: unknown = (osCrypt as Record<string, unknown>).encrypted_key;
  return typeof anahtar === 'string' && anahtar !== '';
}
