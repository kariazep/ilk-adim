#!/usr/bin/env node
// pgTAP dosyalarında rol dışı (teacher / parent / accounting) üyelik fikstürlerini ve o kimlikle koşan
// iddiaları sayar (Y5-4b kartı için lider aracı; veritabanına bağlanmaz, yalnız dosya okur).
//
// Nasıl sayar: (1) `('<okul>','<kullanıcı>','<rol>'` biçimli her üyelik değerini rolüne göre sayar;
// (2) dosyayı satır satır izler — `set local role …`, `reset role`, `request.jwt.claims` içindeki "sub"
// ve `pg_temp.…jwt…('<kullanıcı>')` yardımcı çağrıları o andaki kimliği belirler; (3) satır başında
// `select <pgTAP iddiası>(` gördüğünde iddiayı o kimliğe yazar. "üyeliksiz" = dosyada üyelik satırı
// olmayan kullanıcı kimliği. "öbür iddia" = rol dışı kimlikle KOŞMAYAN bütün iddialar (kurucu, yönetici,
// postgres, anon, service_role, üyeliksiz). Döngüyle iddia üreten dosyalarda (147 gibi) sayı `plan()`
// değerinden küçük çıkar; araç iddia SATIRINI sayar.
//
// Kullanım (depo kökünde):
//   node .claude/araclar/pgtap-rol-envanter.js                       (supabase/tests; dosya dosya tablo)
//   node .claude/araclar/pgtap-rol-envanter.js --ozet                (yalnız toplamlar)
//   node .claude/araclar/pgtap-rol-envanter.js --iddialar [dosya…]   (rol dışı kimlikli her iddia)
//   node .claude/araclar/pgtap-rol-envanter.js --karsilastir [dosya…] (HEAD → çalışma ağacı farkı)
//   node .claude/araclar/pgtap-rol-envanter.js supabase/tests/database/40_expenses.sql
// --karsilastir çıkış kodu: uyarı (!) taşıyan dosya varsa 1, yoksa 0. Satır sonu HEAD ile karşılaştırılmaz
// (depo LF saklar, çalışma ağacı CRLF olabilir); yalnız karışık satır sonlu dosya uyarı verir.
'use strict';
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const KOK = path.resolve(__dirname, '..', '..');
const UUID = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';
const ROLLER = ['owner', 'admin', 'teacher', 'parent', 'accounting'];
const DIS = new Set(['teacher', 'parent', 'accounting']);
const UYELIK = new RegExp(`\\(\\s*'(${UUID})'\\s*,\\s*'(${UUID})'\\s*,\\s*'(${ROLLER.join('|')})'`, 'g');
const SUB = new RegExp(`"sub"\\s*:\\s*"(${UUID})"`);
const YARDIMCI = new RegExp(`pg_temp\\.\\w*jwt\\w*\\(\\s*'(${UUID})'`);
const IDDIA = /^\s*select\s+(?:\*\s+from\s+)?(?:extensions\.|public\.)?(ok|is|isnt|results_eq|results_ne|throws_ok|throws_like|throws_matching|lives_ok|is_empty|isnt_empty|matches|doesnt_match|alike|unalike|set_eq|set_ne|bag_eq|bag_ne|cmp_ok|pass|fail|has_[a-z_]+|hasnt_[a-z_]+|col_[a-z_]+|policy_[a-z_]+|policies_are|function_[a-z_]+|is_definer|isnt_definer|volatility_is|fk_ok|index_is_[a-z_]+|table_privs_are|function_privs_are|column_privs_are|schema_privs_are|sequence_privs_are|trigger_is|triggers_are|is_strict|isnt_strict|performs_ok|row_eq|columns_are|enum_has_labels|tables_are|views_are|domain_type_is)\s*\(/;

function sqlDosyalari(yol) {
  if (!fs.existsSync(yol)) return [];
  if (fs.statSync(yol).isFile()) return [yol];
  const cikti = [];
  for (const ad of fs.readdirSync(yol, { withFileTypes: true })) {
    const tam = path.join(yol, ad.name);
    if (ad.isDirectory()) cikti.push(...sqlDosyalari(tam));
    else if (ad.name.endsWith('.sql')) cikti.push(tam);
  }
  return cikti;
}

function incele(ham, ad) {
  const crlf = (ham.match(/\r\n/g) || []).length;
  const lf = (ham.match(/\n/g) || []).length - crlf;
  const metin = ham.replace(/\r\n/g, '\n');
  // Satır başına çapalı: yorum içinde geçen `select plan(12)` anlatımı plan sayılmaz (101_g45_uyum örneği).
  const plan = (metin.match(/^\s*select\s+plan\(\s*(\d+)\s*\)/m) || [])[1] || '?';
  const harita = new Map();
  const uyelik = { owner: 0, admin: 0, teacher: 0, parent: 0, accounting: 0 };
  let m;
  UYELIK.lastIndex = 0;
  while ((m = UYELIK.exec(metin))) {
    uyelik[m[3]]++;
    if (!harita.has(m[2])) harita.set(m[2], new Set());
    harita.get(m[2]).add(m[3]);
  }
  let pgRol = 'postgres';
  let sub = null;
  const say = {};
  const iddialar = [];
  const dizi = metin.split('\n');
  dizi.forEach((satir, i) => {
    const yorumsuz = satir.replace(/--.*$/, '');
    if (/\breset\s+role\b/i.test(yorumsuz)) pgRol = 'postgres';
    const sr = yorumsuz.match(/\bset\s+(?:local\s+)?role\s+(?:to\s+)?['"]?([a-z_]+)/i);
    if (sr && !/reset/i.test(sr[0])) pgRol = sr[1].toLowerCase();
    const y = yorumsuz.match(YARDIMCI);
    if (/json_build_object\('sub',\s*uid/.test(yorumsuz)) {
      // yardımcı tanımı: kimlik değiştirmez
    } else if (y) {
      sub = y[1];
    } else if (/request\.jwt\.claims?/.test(yorumsuz)) {
      const bu = yorumsuz.match(SUB);
      const sonraki = (yorumsuz + ' ' + (dizi[i + 1] || '') + ' ' + (dizi[i + 2] || '')).match(SUB);
      if (bu) sub = bu[1];
      else if (/''\s*,\s*true|=\s*''/.test(yorumsuz) || /"role"\s*:\s*"anon"/.test(yorumsuz)) sub = null;
      else if (sonraki) sub = sonraki[1];
      else sub = 'BILINMIYOR';
    }
    const im = satir.match(IDDIA);
    if (!im) return;
    let kimlik;
    if (pgRol !== 'authenticated') kimlik = pgRol;
    else if (sub === null) kimlik = 'kimliksiz';
    else if (sub === 'BILINMIYOR') kimlik = 'bilinmiyor';
    else if (!harita.has(sub)) kimlik = 'uyeliksiz';
    else kimlik = [...harita.get(sub)].sort().join('+');
    say[kimlik] = (say[kimlik] || 0) + 1;
    if (kimlik.split('+').some((r) => DIS.has(r))) {
      iddialar.push({ satir: i + 1, kimlik, tur: im[1], metin: satir.trim().slice(0, 110) });
    }
  });
  const sayilan = Object.values(say).reduce((a, b) => a + b, 0);
  return {
    ad,
    plan,
    sonu: crlf && lf ? 'KARISIK' : crlf ? 'CRLF' : 'LF',
    uyelik,
    disUyelik: uyelik.teacher + uyelik.parent + uyelik.accounting,
    disIddia: iddialar.length,
    digerIddia: sayilan - iddialar.length,
    uyeliksiz: say.uyeliksiz || 0,
    bilinmiyor: say.bilinmiyor || 0,
    iddialar,
  };
}

const goreli = (yol) => path.relative(KOK, yol).replace(/\\/g, '/');
const sirala = (a, b) => path.basename(a).localeCompare(path.basename(b), 'en', { numeric: true });

const argv = process.argv.slice(2);
const ozet = argv.includes('--ozet');
const liste = argv.includes('--iddialar');
const karsilastir = argv.includes('--karsilastir');
let hedefler = argv.filter((a) => !a.startsWith('--')).map((h) => path.resolve(h));
if (hedefler.length === 0) hedefler = [path.join(KOK, 'supabase', 'tests')];

if (karsilastir) {
  // HEAD'deki dosya kümesi: hedef dizin / dosya altında izlenen .sql dosyaları.
  const headAdlar = new Set();
  for (const h of hedefler) {
    const cikti = execFileSync('git', ['ls-tree', '-r', '--name-only', 'HEAD', '--', goreli(h)], { cwd: KOK, encoding: 'utf8' });
    for (const ad of cikti.split('\n')) if (ad.endsWith('.sql')) headAdlar.add(ad.replace(/^"|"$/g, ''));
  }
  const agacAdlar = new Set(hedefler.flatMap(sqlDosyalari).map(goreli));
  const hepsi = [...new Set([...headAdlar, ...agacAdlar])].sort(sirala);
  let uyari = 0;
  let degisen = 0;
  const t = { plan: 0, uyelik: 0, iddia: 0, diger: 0, uyeliksiz: 0 };
  for (const ad of hepsi) {
    const once = headAdlar.has(ad)
      ? incele(execFileSync('git', ['show', `HEAD:${ad}`], { cwd: KOK, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }), ad)
      : null;
    const sonra = agacAdlar.has(ad) ? incele(fs.readFileSync(path.join(KOK, ad), 'utf8'), ad) : null;
    if (once && sonra) {
      const ayni = ['plan', 'disUyelik', 'disIddia', 'digerIddia', 'uyeliksiz'].every((k) => once[k] === sonra[k]);
      if (ayni && sonra.sonu !== 'KARISIK') continue;
    }
    degisen++;
    const o = once || { plan: 0, disUyelik: 0, disIddia: 0, digerIddia: 0, uyeliksiz: 0, sonu: '-' };
    const s = sonra || { plan: 0, disUyelik: 0, disIddia: 0, digerIddia: 0, uyeliksiz: 0, sonu: '-' };
    const isaretler = [];
    if (once && sonra && s.digerIddia < o.digerIddia) isaretler.push('öbür iddia AZALDI');
    if (s.uyeliksiz > o.uyeliksiz) isaretler.push('üyeliksiz iddia ARTTI');
    if (sonra && sonra.sonu === 'KARISIK') isaretler.push('karışık satır sonu');
    if (sonra && sonra.bilinmiyor > 0) isaretler.push('kimliği çözülemeyen iddia var');
    if (isaretler.length) uyari++;
    t.plan += (Number(s.plan) || 0) - (Number(o.plan) || 0);
    t.uyelik += s.disUyelik - o.disUyelik;
    t.iddia += s.disIddia - o.disIddia;
    t.diger += s.digerIddia - o.digerIddia;
    t.uyeliksiz += s.uyeliksiz - o.uyeliksiz;
    const durum = !once ? 'YENİ' : !sonra ? 'SİLİNDİ' : 'DEĞİŞTİ';
    console.log(`${isaretler.length ? '!' : ' '} ${durum}\t${ad}\tplan ${o.plan}→${s.plan}\trol dışı üyelik ${o.disUyelik}→${s.disUyelik}\trol dışı iddia ${o.disIddia}→${s.disIddia}\töbür iddia ${o.digerIddia}→${s.digerIddia}\tüyeliksiz ${o.uyeliksiz}→${s.uyeliksiz}${isaretler.length ? `\t[${isaretler.join('; ')}]` : ''}`);
  }
  const isaret = (n) => (n > 0 ? `+${n}` : `${n}`);
  console.log(`\nFARK değişen dosya ${degisen} · plan ${isaret(t.plan)} · rol dışı üyelik ${isaret(t.uyelik)} · rol dışı iddia ${isaret(t.iddia)} · öbür iddia ${isaret(t.diger)} · üyeliksiz ${isaret(t.uyeliksiz)} · uyarılı dosya ${uyari}`);
  process.exit(uyari === 0 ? 0 : 1);
}

const dosyalar = hedefler.flatMap(sqlDosyalari).sort(sirala);
const sonuc = dosyalar.map((d) => incele(fs.readFileSync(d, 'utf8'), goreli(d)));

if (liste) {
  for (const s of sonuc) for (const i of s.iddialar) console.log(`${s.ad}\t${i.satir}\t${i.kimlik}\t${i.tur}\t${i.metin}`);
  process.exit(0);
}
if (!ozet) {
  console.log(['dosya', 'plan', 'sonu', 'owner', 'admin', 'teacher', 'parent', 'accounting', 'rolDisiUyelik', 'rolDisiIddia', 'oburIddia', 'uyeliksizIddia'].join('\t'));
  for (const s of sonuc) {
    console.log([s.ad, s.plan, s.sonu, s.uyelik.owner, s.uyelik.admin, s.uyelik.teacher, s.uyelik.parent, s.uyelik.accounting, s.disUyelik, s.disIddia, s.digerIddia, s.uyeliksiz].join('\t'));
  }
}
const t = sonuc.reduce(
  (a, s) => ({
    dosya: a.dosya + 1,
    uyelikDosya: a.uyelikDosya + (s.disUyelik > 0 ? 1 : 0),
    uyelik: a.uyelik + s.disUyelik,
    iddiaDosya: a.iddiaDosya + (s.disIddia > 0 ? 1 : 0),
    iddia: a.iddia + s.disIddia,
    diger: a.diger + s.digerIddia,
    uyeliksiz: a.uyeliksiz + s.uyeliksiz,
    bilinmiyor: a.bilinmiyor + s.bilinmiyor,
    karisik: a.karisik + (s.sonu === 'KARISIK' ? 1 : 0),
  }),
  { dosya: 0, uyelikDosya: 0, uyelik: 0, iddiaDosya: 0, iddia: 0, diger: 0, uyeliksiz: 0, bilinmiyor: 0, karisik: 0 },
);
console.log(`\nTOPLAM dosya ${t.dosya} · rol dışı üyelik ${t.uyelik} satır / ${t.uyelikDosya} dosya · rol dışı kimlikli iddia ${t.iddia} / ${t.iddiaDosya} dosya · öbür iddia ${t.diger} · üyeliksiz kimlikli iddia ${t.uyeliksiz} · kimliği çözülemeyen iddia ${t.bilinmiyor} · karışık satır sonlu dosya ${t.karisik}`);
const kalan = sonuc.filter((s) => s.disUyelik > 0 || s.disIddia > 0).map((s) => path.basename(s.ad, '.sql'));
console.log(`ROL DIŞI TAŞIYAN (${kalan.length}): ${kalan.join(' ')}`);
