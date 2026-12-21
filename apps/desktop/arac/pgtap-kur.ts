// pgTAP dosyalarını depodan gömülü PostgreSQL'in uzantı klasörüne koyar (Y8-7 kartı A2):
//
//   node arac/pgtap-kur.ts      (ya da npm run pgtap-kur)
//
// Kaynak `tests/pgtap` (depoda duran iki dosya ve lisans metni), hedef `.bin/postgresql/share/extension`. pgTAP saf
// SQL'dir (DLL yok): dosyaları koymak yeter, sunucu CREATE EXTENSION ile okur. Dosyaların klasörde durması uzantıyı
// KURMAZ; pgTAP yalnız arac/pgtap-kos.ts'in kendi tek kullanımlık kümesine kurulur, ürün kümesine kurulmaz (Y6-8:
// pgtap* dosyaları pakete girmez).
//
// Önce denetlenir, sonra yazılır: iki kaynağın satır sonu LF'ye çevrilmiş içeriğinin SHA-256 özeti aşağıdaki sabitlere,
// `pgtap.control` `default_version` değeri 1.3.3'e eşit olmalıdır. Biri tutmazsa hedefe hiçbir şey yazılmaz. Geçince
// hedefteki eski `pgtap*` dosyaları silinir ve iki dosya kopyalanır (`LISANS.txt` kopyalanmaz). Yinelenen koşu aynı
// sonucu verir. Son satır `PGTAP_KUR_OK dosya=2 surum=1.3.3` (çıkış 0) ya da `PGTAP_KUR_HATA <neden>` (çıkış 1);
// nedenler `kaynak-yok`, `hedef-yok`, `surum-uyusmuyor`, `ozet-uyusmuyor <dosya adı>`.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const KOK = path.resolve(import.meta.dirname, '..');
const KAYNAK_DIZINI = path.join(KOK, 'tests', 'pgtap');
const UZANTI_DIZINI = path.join(KOK, '.bin', 'postgresql', 'share', 'extension');
const SURUM = '1.3.3';
const KONTROL = 'pgtap.control';

// pgTAP 1.3.3 dosyalarının LF'ye çevrilmiş içerik özetleri (Y8-7 kartı "Kanıt" tablosu).
const OZETLER: Record<string, string> = {
  [`pgtap--${SURUM}.sql`]: '39271af1e7720279d92d311979f0c2080bc33bb7f0eb9c5d087dc04df180f772',
  [KONTROL]: '5f48bd23600a9a57bc90fb701b99265643aab1a2247ad4c888d05cc049efd681',
};

function lfOzeti(icerik: Buffer): string {
  return crypto
    .createHash('sha256')
    .update(icerik.filter((b) => b !== 0x0d))
    .digest('hex');
}

function dosyaVar(yol: string): boolean {
  return fs.statSync(yol, { throwIfNoEntry: false })?.isFile() ?? false;
}

function dizinVar(yol: string): boolean {
  return fs.statSync(yol, { throwIfNoEntry: false })?.isDirectory() ?? false;
}

export function pgtapKur(kaynakDizini: string, hedefDizini: string): { dosya: number; surum: string } {
  const adlar = Object.keys(OZETLER);
  if (!adlar.every((ad) => dosyaVar(path.join(kaynakDizini, ad)))) throw new Error('kaynak-yok');
  if (!dizinVar(hedefDizini)) throw new Error('hedef-yok');

  const icerikler = new Map(adlar.map((ad) => [ad, fs.readFileSync(path.join(kaynakDizini, ad))]));
  const kontrol = icerikler.get(KONTROL)?.toString('utf8') ?? '';
  const surum = /default_version\s*=\s*'([^']+)'/.exec(kontrol)?.[1];
  if (surum !== SURUM) throw new Error('surum-uyusmuyor');
  for (const ad of adlar) {
    const icerik = icerikler.get(ad);
    if (icerik === undefined || lfOzeti(icerik) !== OZETLER[ad]) throw new Error(`ozet-uyusmuyor ${ad}`);
  }

  // Eski araçla konmuş kopyalar salt okunur (0444) olabilir: silmeden önce yazma izni açılır.
  for (const ad of fs.readdirSync(hedefDizini)) {
    const yol = path.join(hedefDizini, ad);
    if (!ad.startsWith('pgtap') || !dosyaVar(yol)) continue;
    fs.chmodSync(yol, 0o644);
    fs.rmSync(yol);
  }
  for (const [ad, icerik] of icerikler) fs.writeFileSync(path.join(hedefDizini, ad), icerik);
  return { dosya: adlar.length, surum };
}

if (import.meta.main) {
  try {
    const { dosya, surum } = pgtapKur(KAYNAK_DIZINI, UZANTI_DIZINI);
    console.log(`PGTAP_KUR_OK dosya=${dosya} surum=${surum}`);
  } catch (hata) {
    const neden = hata instanceof Error ? hata.message : String(hata);
    if (neden === 'hedef-yok') console.log('PostgreSQL klasörü yok: önce npm run indir');
    console.log(`PGTAP_KUR_HATA ${neden}`);
    process.exitCode = 1;
  }
}
