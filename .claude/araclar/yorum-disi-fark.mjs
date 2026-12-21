#!/usr/bin/env node
// .claude/araclar/yorum-disi-fark.mjs — Y5-7 lider aracı (salt okunur).
//
// "Bu dosyada YALNIZ yorum değişti" iddiasını ölçer: dosyanın HEAD'deki ve çalışma ağacındaki hâli yorumlarından
// arındırılır (kalıntı bekçilerinin ortak yardımcısı `apps/web/tests/kalinti-tarama.ts` `yorumAyikla`), satır sonu
// boşlukları ve boş satırlar atılır, kalan metin karşılaştırılır. Fark varsa dosyada kod satırı da değişmiştir.
//
// Kullanım (depo kökünde; Node 24 `.ts` dosyasını doğrudan içe aktarır):
//   node .claude/araclar/yorum-disi-fark.mjs <dosya> [<dosya> …]   → verilen dosyalar
//   node .claude/araclar/yorum-disi-fark.mjs --degisen [<önek> …]  → `git diff --name-only HEAD` içinden, önekle süzülmüş
// Çıktı: dosya başına `ayni` / `FARK` / `yeni` / `silindi` / `atlandi` (desteklenmeyen uzantı) ve son satırda özet.
// Çıkış kodu: `FARK`, `yeni` ya da `silindi` varsa 1, yoksa 0.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const KOK = process.cwd();
const { yorumAyikla } = await import(pathToFileURL(path.join(KOK, 'apps/web/tests/kalinti-tarama.ts')).href);

// `yorumAyikla` uzantıya göre dallanır; `.mjs` / `.js` için `.ts` kuralları geçerlidir.
const DESTEKLENEN = new Set(['.ts', '.tsx', '.mjs', '.js', '.sql', '.yml', '.yaml', '.toml']);
function ayiklamaYolu(yol) {
  const uz = path.extname(yol);
  return uz === '.mjs' || uz === '.js' ? `${yol}.ts` : yol;
}

function sade(yol, icerik) {
  return yorumAyikla(ayiklamaYolu(yol), icerik)
    .split(/\r?\n/)
    .map((s) => s.trimEnd())
    .filter((s) => s.trim() !== '')
    .join('\n');
}

function headIcerik(yol) {
  try {
    return execFileSync('git', ['show', `HEAD:${yol}`], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] });
  } catch {
    return null;
  }
}

const argv = process.argv.slice(2);
let dosyalar;
if (argv[0] === '--degisen') {
  const onekler = argv.slice(1);
  const cikti = execFileSync('git', ['-c', 'core.quotepath=off', 'diff', '--name-only', 'HEAD'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
  dosyalar = cikti.split(/\r?\n/).filter(Boolean).filter((d) => onekler.length === 0 || onekler.some((o) => d.startsWith(o)));
} else {
  dosyalar = argv.map((d) => d.split(path.sep).join('/'));
}

const sayim = { ayni: 0, FARK: 0, yeni: 0, silindi: 0, atlandi: 0 };
for (const yol of dosyalar) {
  let durum;
  if (!DESTEKLENEN.has(path.extname(yol))) {
    durum = 'atlandi';
  } else {
    const once = headIcerik(yol);
    const tam = path.join(KOK, yol);
    const sonra = fs.existsSync(tam) ? fs.readFileSync(tam, 'utf8') : null;
    if (once === null && sonra === null) durum = 'atlandi';
    else if (once === null) durum = 'yeni';
    else if (sonra === null) durum = 'silindi';
    else durum = sade(yol, once) === sade(yol, sonra) ? 'ayni' : 'FARK';
  }
  sayim[durum]++;
  if (durum !== 'ayni') console.log(`${durum}\t${yol}`);
}
console.log(`dosya ${dosyalar.length} · ayni ${sayim.ayni} · FARK ${sayim.FARK} · yeni ${sayim.yeni} · silindi ${sayim.silindi} · atlandi ${sayim.atlandi}`);
process.exit(sayim.FARK + sayim.yeni + sayim.silindi > 0 ? 1 : 0);
