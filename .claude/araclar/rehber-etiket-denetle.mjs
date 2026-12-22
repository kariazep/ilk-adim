// Rehber etiket denetimi (lider aracı; Y8-9 kartı, L-6 kararı).
//
// docs/runbooks altındaki rehberlerde düz çift tırnak içinde yazılan her ifade programın bir etiketidir (düğme, sayfa,
// menü adı). Araç her ifadeyi ürün metinlerinde AYNEN arar; bulunmayanı listeler. Amaç: rehberin programda olmayan bir
// düğmeyi ya da yanlış yazılmış bir adı anlatmasını yakalamak.
//
// Kullanım (depo kökünden ya da herhangi bir klasörden):
//   node .claude/araclar/rehber-etiket-denetle.mjs                 -> altı rehberi denetler
//   node .claude/araclar/rehber-etiket-denetle.mjs <dosya> [...]   -> yalnız verilen dosyaları denetler
//
// Taranmayanlar: kod blokları (üç ters tırnakla açılan) ve satır içi kod aralıkları (tek ters tırnak).
// Son satır her zaman: ETIKET_DENETIM bulunmayan=<n>. Bulunmayan varsa çıkış kodu 1'dir.

import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, extname, isAbsolute, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const KOK = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');

const VARSAYILAN_REHBERLER = [
  'docs/runbooks/kvkk-2018-10-karsilik.md',
  'docs/runbooks/ihlal-olay-plani.md',
  'docs/runbooks/yillik-guvenlik-kontrolu.md',
  'docs/runbooks/yedek-ve-geri-yukleme.md',
  'docs/runbooks/acil-durum-provasi.md',
  'docs/runbooks/kurulum.md',
];

const KAYNAK_KLASORLERI = ['apps/web/src', 'apps/desktop/src', 'apps/desktop/kurucu'];
const KAYNAK_UZANTILARI = new Set(['.ts', '.tsx', '.json', '.html', '.nsh', '.txt', '.md']);
const ATLANAN_KLASORLER = new Set(['node_modules', 'dist', '.bin']);

function dosyalariTopla(klasor, birikim) {
  for (const ad of readdirSync(klasor)) {
    const yol = join(klasor, ad);
    const bilgi = statSync(yol);
    if (bilgi.isDirectory()) {
      if (!ATLANAN_KLASORLER.has(ad)) dosyalariTopla(yol, birikim);
    } else if (KAYNAK_UZANTILARI.has(extname(ad))) {
      birikim.push(yol);
    }
  }
  return birikim;
}

function kaynakMetinleriniOku() {
  const metinler = [];
  for (const klasor of KAYNAK_KLASORLERI) {
    const tam = join(KOK, klasor);
    if (!existsSync(tam)) {
      console.log('KAYNAK_YOK ' + klasor);
      continue;
    }
    for (const yol of dosyalariTopla(tam, [])) metinler.push(readFileSync(yol, 'utf8'));
  }
  return metinler;
}

// Kod bloklarını ve satır içi kod aralıklarını çıkarır; geriye düz yazı kalır.
function duzYazi(icerik) {
  const satirlar = [];
  let blokta = false;
  for (const satir of icerik.split(/\r?\n/)) {
    if (satir.trimStart().startsWith('```')) {
      blokta = !blokta;
      continue;
    }
    if (!blokta) satirlar.push(satir.replace(/`[^`]*`/g, ' '));
  }
  return satirlar.join('\n');
}

function etiketleriCikar(icerik) {
  const etiketler = new Set();
  for (const eslesme of duzYazi(icerik).matchAll(/"([^"\n]+)"/g)) etiketler.add(eslesme[1]);
  return [...etiketler];
}

const verilenler = process.argv.slice(2);
const rehberler = verilenler.length > 0 ? verilenler : VARSAYILAN_REHBERLER;
const kaynaklar = kaynakMetinleriniOku();

let toplamEtiket = 0;
let toplamBulunmayan = 0;
let okunanDosya = 0;

for (const rehber of rehberler) {
  const tam = isAbsolute(rehber) ? rehber : join(KOK, rehber);
  const gorunen = relative(KOK, tam).replaceAll('\\', '/');
  if (!existsSync(tam)) {
    console.log('DOSYA_YOK ' + gorunen);
    continue;
  }
  okunanDosya += 1;
  const etiketler = etiketleriCikar(readFileSync(tam, 'utf8'));
  const bulunmayanlar = etiketler.filter((etiket) => !kaynaklar.some((metin) => metin.includes(etiket)));
  for (const etiket of bulunmayanlar) console.log('BULUNMAYAN ' + gorunen + ' "' + etiket + '"');
  console.log('DOSYA ' + gorunen + ' etiket=' + etiketler.length + ' bulunmayan=' + bulunmayanlar.length);
  toplamEtiket += etiketler.length;
  toplamBulunmayan += bulunmayanlar.length;
}

console.log('OZET dosya=' + okunanDosya + ' etiket=' + toplamEtiket + ' kaynakDosya=' + kaynaklar.length);
console.log('ETIKET_DENETIM bulunmayan=' + toplamBulunmayan);
process.exit(toplamBulunmayan > 0 ? 1 : 0);
