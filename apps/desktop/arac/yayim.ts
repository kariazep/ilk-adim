// Yayım aracı (Y8-8 kartı A2, L-1, L-3, L-7). `yayim` iş akışının iki adımı bu aracı koşar; hattın kuralı ve denetimi
// buradadır ki testle ölçülsün (`tests/yayim-araci.test.ts`, saf kurallar `arac/yayim-kurallari.ts`).
//
//   node arac/yayim.ts on-denetim  → paketlemeden önce: jeton var mı, başvuru (dal / etiket) ve sürüm uygun mu, sürüm notu
//                                    yazılmış mı, sürüm kayıtları okunuyor mu, bu sürüm zaten yayımlanmış mı.
//   node arac/yayim.ts taslak      → paketlemeden sonra: derlenen commit belli mi, `.bin/paket` içindeki üç varlık ve
//                                    `latest.yml` kurucuya uyuyor mu denetlenir, özet yazılır, aynı sürümün kaydı yoksa
//                                    TASLAK sürüm açılır ve doğrulanır.
//
// Sürüm kaydı kaynak depoda açılır (`src/cekirdek/guncelleme/depo.ts` `GUNCELLEME_DEPOSU`; Y9-1b kartı, K-Y9-24). Sürüm
// `v<sürüm>` adıyla, `İLK ADIM <sürüm>` başlığıyla açılır (L-2) ve hedefi derlenen commit'tir (`GITHUB_SHA`, K-Y9-28):
// yayımlanınca etiket kurucunun üretildiği kaynağı gösterir. Var olan kayda hiçbir koşulda dokunulmaz (L-1). `on-denetim`in
// jetonu salt okurdur ve taslakları görmez: aynı sürümün taslağı varsa hat `taslak` adımında `surum-var` ile durur
// (K-Y9-30). Yükleme `gh` ile yapılır (L-7). Jeton `GH_TOKEN` ortam değişkeninden `gh`ye kendiliğinden geçer: araç onu
// hiçbir yere yazmaz, komut satırı argümanı yapmaz; `gh`nin hata çıktısı jetonu gizlenerek ve en çok 300 karakter yazılır.
// `gh` çağrıları tek işlevden geçer (`Baglam.gh`); testler sahtesini verir.
//
// Yalnız Node'un kendi modüllerini ve depodaki `.ts` dosyalarını ithal eder: `Ön denetim` adımı `npm ci`dan önce koşar.
// Son satır: `YAYIM_DENETIM_OK surum=<s> tur=<deneme|ana>` ya da `YAYIM_OK surum=<s> taslak=true varlik=3` (çıkış 0);
// `YAYIM_HATA <neden>` (çıkış 1).
import { spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { GUNCELLEME_DEPOSU } from '../src/cekirdek/guncelleme/depo.ts';
import { gizle, hedefSurum, latestYmlCoz, surumNotu, surumVarMi, varlikAdlari } from './yayim-kurallari.ts';

const DEPO = `${GUNCELLEME_DEPOSU.sahip}/${GUNCELLEME_DEPOSU.depo}`;
const COMMIT_OZETI = /^[0-9a-f]{40}$/;
const AYRINTI_AZAMI = 300;
const GH_SURESI_MS = 30 * 60_000;

export interface GhSonucu {
  kod: number;
  cikti: string;
  hata: string;
}

export interface Baglam {
  /** `apps/desktop` klasörü (package.json, surum-notlari.md, .bin/paket). */
  kok: string;
  ortam: Readonly<Record<string, string | undefined>>;
  gh: (argumanlar: readonly string[]) => GhSonucu;
  yaz: (satir: string) => void;
}

interface Varlik {
  name: string;
  size: number;
}
interface Kayit {
  tag_name: string;
  draft: boolean;
  assets: Varlik[];
}

class YayimHatasi extends Error {
  ayrinti: string;
  constructor(neden: string, ayrinti = '') {
    super(neden);
    this.ayrinti = ayrinti;
  }
}

function hedef(b: Baglam): { surum: string; tur: 'deneme' | 'ana'; not: string } {
  const { version } = JSON.parse(fs.readFileSync(path.join(b.kok, 'package.json'), 'utf8')) as { version: string };
  const { surum, tur } = hedefSurum(b.ortam.GITHUB_REF ?? '', version);
  const notDosyasi = path.join(b.kok, 'surum-notlari.md');
  if (!fs.existsSync(notDosyasi)) throw new YayimHatasi('not-yok');
  return { surum, tur, not: surumNotu(fs.readFileSync(notDosyasi, 'utf8'), surum) };
}

/**
 * Deponun, jetonun görebildiği sürüm kayıtları (K-Y9-30): `on-denetim`in salt okur jetonu yalnız yayımlanmış sürümleri,
 * `taslak`ın yazma izinli jetonu taslakları da listeler.
 */
function surumleriOku(b: Baglam): Kayit[] {
  const sonuc = b.gh(['api', '--paginate', '--slurp', `repos/${DEPO}/releases?per_page=100`]);
  if (sonuc.kod !== 0) throw new YayimHatasi('depo-erisim', sonuc.hata);
  let sayfalar: unknown;
  try {
    sayfalar = JSON.parse(sonuc.cikti);
  } catch {
    throw new YayimHatasi('depo-erisim', 'yanit JSON degil');
  }
  if (!Array.isArray(sayfalar)) throw new YayimHatasi('depo-erisim', 'yanit dizi degil');
  const kayitlar = sayfalar.flat() as Kayit[];
  if (!kayitlar.every((k) => typeof k?.tag_name === 'string')) throw new YayimHatasi('depo-erisim', 'kayit bicimsiz');
  return kayitlar;
}

function onDenetim(b: Baglam): string {
  if (!b.ortam.GH_TOKEN) throw new YayimHatasi('jeton-yok');
  const { surum, tur } = hedef(b);
  if (surumVarMi(surumleriOku(b), surum)) throw new YayimHatasi('surum-var');
  return `YAYIM_DENETIM_OK surum=${surum} tur=${tur}`;
}

function taslak(b: Baglam): string {
  const { surum, not } = hedef(b);
  const commit = b.ortam.GITHUB_SHA ?? '';
  if (!COMMIT_OZETI.test(commit)) throw new YayimHatasi('commit-yok');
  const paket = path.join(b.kok, '.bin', 'paket');
  const adlar = varlikAdlari(surum);
  for (const ad of adlar) if (!fs.existsSync(path.join(paket, ad))) throw new YayimHatasi(`paket-eksik ${ad}`);
  const [kurucuAdi] = adlar;
  const yollar = adlar.map((ad) => path.join(paket, ad));

  const latest = latestYmlCoz(fs.readFileSync(path.join(paket, 'latest.yml'), 'utf8'));
  const kurucu = fs.readFileSync(yollar[0]);
  const sha512 = crypto.createHash('sha512').update(kurucu).digest('base64');
  if (latest.surum !== surum || latest.dosya !== kurucuAdi || latest.boyut !== kurucu.length || latest.sha512 !== sha512) {
    throw new YayimHatasi('latest-uyusmuyor');
  }
  b.yaz(`YAYIM_OZET dosya=${kurucuAdi} sha256=${crypto.createHash('sha256').update(kurucu).digest('hex')} boyut=${kurucu.length}`);

  if (surumVarMi(surumleriOku(b), surum)) throw new YayimHatasi('surum-var');

  const geciciDizin = fs.mkdtempSync(path.join(os.tmpdir(), 'ilkadim-yayim-'));
  try {
    const notDosyasi = path.join(geciciDizin, 'not.md');
    fs.writeFileSync(notDosyasi, not);
    const sonuc = b.gh([
      'release',
      'create',
      `v${surum}`,
      ...yollar,
      '--repo',
      DEPO,
      '--target',
      commit,
      '--draft',
      '--title',
      `İLK ADIM ${surum}`,
      '--notes-file',
      notDosyasi,
    ]);
    if (sonuc.kod !== 0) throw new YayimHatasi('yukleme-hatasi', sonuc.hata);
  } finally {
    fs.rmSync(geciciDizin, { recursive: true, force: true });
  }

  const kayit = surumleriOku(b).find((k) => k.tag_name === `v${surum}`);
  const beklenen = yollar.map((y) => `${path.basename(y)}:${fs.statSync(y).size}`).sort();
  const yuklenen = (kayit?.assets ?? []).map((v) => `${v.name}:${v.size}`).sort();
  if (kayit?.draft !== true || yuklenen.join('|') !== beklenen.join('|')) {
    throw new YayimHatasi('dogrulama', `taslak=${String(kayit?.draft)} varlik=${yuklenen.length}`);
  }
  return `YAYIM_OK surum=${surum} taslak=true varlik=${yuklenen.length}`;
}

/** Komutu koşar, satırları `b.yaz` ile yazar (jeton gizlenmiş), çıkış kodunu döndürür. */
export function calistir(komut: string | undefined, b: Baglam): number {
  const yaz = (satir: string): void => b.yaz(gizle(satir, b.ortam.GH_TOKEN));
  try {
    if (komut === 'on-denetim') yaz(onDenetim(b));
    else if (komut === 'taslak') yaz(taslak({ ...b, yaz }));
    else throw new YayimHatasi('komut-bilinmiyor');
    return 0;
  } catch (hata) {
    // Gizleme kesmeden önce yapılır: kesilen metinde jetonun bir parçası kalmasın.
    if (hata instanceof YayimHatasi && hata.ayrinti.trim() !== '') {
      yaz(`gh: ${gizle(hata.ayrinti, b.ortam.GH_TOKEN).replace(/\s+/g, ' ').trim().slice(0, AYRINTI_AZAMI)}`);
    }
    const neden = hata instanceof Error ? hata.message : String(hata);
    const bilinen = hata instanceof YayimHatasi || /^[a-z-]+$/.test(neden);
    yaz(`YAYIM_HATA ${(bilinen ? neden : `beklenmeyen ${neden}`).replace(/\s+/g, ' ').slice(0, AYRINTI_AZAMI)}`);
    return 1;
  }
}

function ghCalistir(argumanlar: readonly string[]): GhSonucu {
  const sonuc = spawnSync('gh', argumanlar, {
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
    timeout: GH_SURESI_MS,
    windowsHide: true,
  });
  return { kod: sonuc.status ?? 1, cikti: sonuc.stdout ?? '', hata: [sonuc.error?.message ?? '', sonuc.stderr ?? ''].join(' ') };
}

if (import.meta.main) {
  process.exitCode = calistir(process.argv[2], {
    kok: path.resolve(import.meta.dirname, '..'),
    ortam: process.env,
    gh: ghCalistir,
    yaz: (satir) => console.log(satir),
  });
}
