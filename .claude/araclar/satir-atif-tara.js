#!/usr/bin/env node
// satir-atif-tara.js — yorumlardaki satır numaralı dosya atıflarını bulur, hedef dosyaya çözer ve sınıflar.
// Fable aracıdır (G107, 2026-10-07; desen genişletmeleri D01 / D02 / D03 denetçi bulguları — v5; işaret listesi kanonik üçlüye
// daraltıldı, D15 denetçi bulgusu — v6, 2026-10-08; başlık modu `--basliklar` — kod satırındaki `it(` / `describe(` / `test(`
// başlık dizeleri aynı desen ve sınıflarla, G107-1 — v7, 2026-10-12; belge modu `--belgeler` — Markdown belgeleri, her satır
// yorumdur, kayıt en yakın başlıkla (`bolum`) ve belge grubuyla (`gruplar` özeti) etiketlenir, G107-2 — v8, 2026-10-13;
// kalıcı (migration) atıfta aralık > migration'ın satır sayısı → `asiyor` (işaretsiz) — kalici-dogruluk v3 `ASIYOR` bulgusu:
// `classes/api.ts` yorumunun andığı g20_lokasyon_nakil aralığı (o tarihte 170-184) 182 satırlık migration'ı aşıyordu,
// G107-3 — v8.2, 2026-10-13; başlık notu denetçi bulgusuyla yeniden yazıldı; belge modu YAML dosyalarını da tarar (`.yml` / `.yaml`;
// `.github/workflows/*.yml` canlı belgedir — G108-E2 denetçisi `.github/` kuralının fiilen zorlanmadığını buldu), G108-E3 — v8.3,
// 2026-10-14; yorum ve başlık modu `supabase/functions` ile `apps/web/scripts` dizinlerini ve `.mjs` uzantısını da tarar, Y7-2 —
// v8.5, 2026-12-14; Y7-8 web betik klasörünü listelerden çıkardı, klasör silindi — v8.6, 2026-12-16).
//
// Dosyalı biçimler: `dosya.ts:NN`, `dosya.tsx:NN-MM`, `dosya.ts ~:NN`, `dosya.ts satır NN`, `dosya.ts satır ~NN`;
//   ters tırnaklı / virgüllü ad (`donem.ts` satır 47, `Panel.tsx, satır 37+`); uzantılar ts tsx sql js mjs cjs md json css
//   yml yaml toml html txt; takma adlı modül yolu `@shared/yol:NN` (→ packages/shared/src); damga-only migration
//   `20260903180000:216` (→ kalici-kismi); satıra bölünmüş ad: `dosya.ts:` ⏎ `NN-MM`, `dosya.ts satır` ⏎ `NN`,
//   `dosya.` ⏎ `tsx:NN` (iki satır TEK kayıt).
// Dosyasız biçimler (hedef çözülemez, `dosyasiz` sınıfı): `(:NN`, `~:NN`, `` `:NN ``, `":NN` / `':NN` (v8.4, G112-B — tırnak
//   önünde kimlik karakteri yoksa; `"toplam":8823` gibi JSON anahtarları kapanış tırnağı kimlik karakterinden sonra geldiği için
//   eşleşmez), boşluk / satır başı + `:NN` (≥ 2 hane),
//   `(satır NN`, `satır NN-MM`, `satır ~NN`, tek başına `satır NN` (sıra numarası `1. satır`, eşitlik `= satır 1`,
//   ölçü `satır 3 sn` DIŞLANIR), `LNNN`, satıra bölünmüş `satır` ⏎ `NN`.
// Yorum: `//`, `*`, `/*`, `{/*`, `--` ile başlayan satır, satır içi `//` sonrası VE blok yorum (`/* … */`) devam
//   satırları (blok durumu satır satır izlenir — D03 denetçi bulgusu).
//
// Kullanım: node .claude/araclar/satir-atif-tara.js [--json <çıktı.json>] [--grup src|tests|hepsi] [--ozet]
//   --ozet                   yalnız sayıları yazar (kabul ölçütü için)
//   --dosyalar <liste.txt>   yalnız listedeki kaynak dosyaları tarar (dalga kabul ölçütü)
//   --manifest <dizin> [--dalga-boyu N]   dalga manifestleri yazar (kaynak yoluna göre sıralı; N atıf/dalga, varsayılan 55)
//   --basliklar              YORUM YERİNE test başlıklarını tarar: `it(` / `describe(` / `test(` (+ `.each` / `.skip` / `.only` /
//                            `.todo` / `.concurrent` / `.fails` / `.sequential`) çağrısının ilk dizge argümanı, tek satır; dört
//                            desen (ATIF / TAKMA / DAMGA / DOSYASIZ) + ISARET aynen; satıra bölünmüş biçimler uygulanmaz; sınıflar
//                            ve özet aynı (kabul ölçütü: `--basliklar --ozet` → isaretsiz 0). Bekçi bu modu birebir taşır
//                            (`ESIK_BASLIK = 0`, G107-1 — 2026-10-12; önceki "saymaz" notu denetçi bulgusuyla düzeltildi).
//   --belgeler               YORUM YERİNE belgeleri tarar: kök + `docs/`, `legal/`, `.github/` altındaki `*.md`, `*.yml`, `*.yaml` (v8.3);
//                            her satır yorum sayılır (dört desen + ISARET + satıra bölünmüş biçimler aynen); kayıt `bolum` (en
//                            yakın `#` başlığı; YAML'da `#` yorum satırı da başlık sayılır — yalnız etiket, sayımı etkilemez) taşır;
//                            özet `gruplar` (kök / docs/audit / docs/superpowers/plans …) ekler.
//                            `--dosyalar` ve `--json` bu modda da geçerlidir. Tarihli belge grupları (`docs/audit`,
//                            `docs/superpowers/{plans,specs,checklists}`, `docs/plans`, `docs/arsiv`, `docs/gorev-kartlari`) ve
//                            `teknik-mimari.md` §19 Karar Kaydı satırları `tarihli` sınıfıdır — o günün kaydı, numara kalır,
//                            işaret gerekmez, ÖLÇÜLMEZ (toplamda görünür, `kaynakDurum` asıl sınıfı taşır). Kabul ölçütü:
//                            `--belgeler --ozet` → isaretsiz 0 (yalnız canlı belgeler: kök *.md, docs kökü, runbooks, legal,
//                            .github workflow'ları (*.yml — v8.3), teknik-mimari.md §19 dışı).
//
// Sınıflar:
//   tarihce       satırda KANONİK işaret var (o tarihte / o sürümde / eski uygulama, silindi — plan §2 b) → ölçülmez
//   kalici        hedef supabase/migrations/ altında ve ad TAM → ölçülmez (migration dosyaları değişmez, numara sürüklenmez);
//                 aralığın sonu migration'ın satır sayısını AŞIYORSA `asiyor` (v8.2 — tam ad kalıcı sayılmayı tek başına sağlamaz)
//   kalici-kismi  hedef migration ama ad kısmi ya da damga-only → İŞARETSİZ sayılır (14 haneli TAM ada tamamlanır — plan §2 c)
//   dosya-yok     hedef dosya depoda yok (eski uygulama / kütüphane → (b) işareti; ya da kesin bayat)
//   asiyor        anılan satır hedef dosyanın satır sayısını aşıyor (kesin bayat)
//   belirsiz      çıplak ad birden çok dosyaya eşleşiyor, aynı dizinde de yok (Sonnet bağlamdan çözer)
//   dosyasiz      dosya adı yok (hedef çözülemez)
//   cozuldu       hedef bulundu ve satır aralığı dosya içinde (bayat olup olmadığı içerikle doğrulanır — manifest hedef satırı gösterir)
// "isaretsiz" = tarihce ve kalici dışındaki hepsi (kabul ölçütünün saydığı küme).
// Not (v6, 2026-10-08): v3–v5'in gevşek işaret listesi (ESKİ / eski / önceden / bugün / REVİZYON, alt dize olarak) kaldırıldı —
//   D15 denetçisi 155 tarihçe kaydının 16'sında yalnız rastlantısal sözcük buldu, üçü güncel koda giden BAYAT atıftı
//   (`G55` v5'te aynı gerekçeyle çıkarılmıştı — D03 bulgusu). Bilerek sayılmayanlar: sıra numaralı gerçek atıf ("11. satır"),
//   dosya adsız parantezli çıplak aralık ("(72-79)") — yanlış pozitif riski.
const fs = require('fs');
const path = require('path');

const args = process.argv.slice(2);
const arg = (ad, varsayilan) => { const i = args.indexOf(ad); return i >= 0 ? args[i + 1] : varsayilan; };
const OZET = args.includes('--ozet');
const JSON_YOLU = arg('--json', null);
const GRUP = arg('--grup', 'hepsi');
const DOSYA_LISTESI = arg('--dosyalar', null);
const MANIFEST_DIZINI = arg('--manifest', null);
const DALGA_BOYU = +arg('--dalga-boyu', '55');
const BASLIKLAR = args.includes('--basliklar'); // v7: başlık modu (yorum taraması yerine)
const BELGELER = args.includes('--belgeler'); // v8: belge modu (Markdown, v8.3'ten beri YAML da; her satır yorum)

const KOK = process.cwd();
const TARAMA = {
  src: ['apps/web/src', 'packages/shared', 'apps/desktop/src', 'apps/desktop/arac', 'supabase/functions'], // Y6-1: masaüstü kaynağı ve araçları; Y7-2: sunucu programları
  tests: ['apps/web/tests', 'apps/desktop/tests'], // Y7-7: web e2e ağacı kalktı
  belgeler: ['docs', 'legal', '.github'], // v8: + kök dizindeki *.md dosyaları; v8.3: *.yml / *.yaml da (kök ve dizinler aynı süzgeç)
};
const KAYNAK_UZANTISI = /\.(tsx?|mjs)$/; // yorum ve başlık modunda taranan uzantılar (v8.5, Y7-2: `.mjs` eklendi)
// v8: belge grubu — kök dosyalar `kök`; `docs/superpowers/<alt>` üç parça; diğerleri ilk iki parça (`docs/audit`, `legal` …)
const grupAdi = (r) => { const p = r.split('/'); if (p.length === 1) return 'kök'; if (p[0] === 'docs' && p[1] === 'superpowers' && p.length > 3) return p.slice(0, 3).join('/'); return p.length > 2 ? p.slice(0, 2).join('/') : p[0]; };
const basliklarByDosya = new Map(); // v8: dosya → [[satır, başlık metni]]
// v8: tarihli kayıtlar — tarihli rapor / plan / spec / kontrol listesi / kart / arşiv belgeleri ile teknik-mimari.md §19 Karar Kaydı
// satırları o günün kaydıdır: numara kalır, işaret gerekmez (G107-2 kuralı). Sınıf `tarihli`, ölçülmez; asıl sınıf `kaynakDurum`.
const TARIHLI_GRUPLAR = new Set(['docs/audit', 'docs/superpowers/plans', 'docs/superpowers/specs', 'docs/superpowers/checklists', 'docs/plans', 'docs/arsiv', 'docs/gorev-kartlari']);
const TARIHLI_BOLUMLER = [['teknik-mimari.md', /^## 19\./]];
// Çözüm indeksi: özyinelemeli dizinler + yalnız üst düzey dosyaları alınan dizinler + tek dosyalar.
const COZUM_DIZINLERI = ['apps/web/src', 'packages/shared', 'apps/desktop/src', 'apps/desktop/arac', 'supabase/functions', 'apps/web/tests', 'apps/desktop/tests', 'supabase/migrations', 'supabase/tests', 'docs', '.github'];
const COZUM_TEPE = ['.', 'apps/web', 'supabase']; // teknik-mimari.md, CLAUDE.md, tsconfig.json, config.toml … (alt dizinlere inilmez)
const COZUM_DOSYALARI = ['supabase/seed.sql'];
const MIGRATION_ONEKI = 'supabase/migrations/';
const ISARET = /o tarihte|o sürümde|eski uygulama, silindi/; // v6: yalnız kanonik üç işaret (plan §2 b)
// `routes/dogrula.tsx:24-35`, `api.ts:242-309`, `guards.tsx satır 73`, `index.tsx ~:255`, `donem.ts` satır 47, `Panel.tsx, satır 37+`,
// `date-picker.tsx satır ~130`, `docs/audit/26-maskeleme.md:230-232`, `app.css:75-76`, `apps/web/tsconfig.json:4`
const ATIF = /((?:[A-Za-z0-9_.-]+\/)*[A-Za-z0-9_.-]+\.(?:tsx?|sql|mjs|cjs|js|md|json|css|yml|yaml|toml|html|txt))[`'"]?,?(?:\s*~?:|\s+satır\s+~?)(\d+)(?:\s*[-–]\s*(\d+))?/g;
// `@shared/permissions:170` — takma adlı modül yolu (uzantısız)
const TAKMA = /(@[A-Za-z0-9_-]+\/[A-Za-z0-9_./-]+)(?:\s*~?:|\s+satır\s+~?)(\d+)(?:\s*[-–]\s*(\d+))?/g;
// `20260903180000:216`, `20260815120000:240-249`, `migration 20260914100000:117` — damga-only migration adı (uzantısız; `.sql`li ad ATIF'tedir)
const DAMGA = /(?<![A-Za-z0-9_.])(\d{14}(?:_[A-Za-z0-9_-]*)?)(?:\s*~?:|\s+satır\s+~?)(\d+)(?:\s*[-–]\s*(\d+))?/g;
// Satıra bölünmüş dosyalı atıf: yorum satırı `dosya.ts:` ya da `dosya.ts satır` ile biter, SONRAKİ yorum satırı `NN` / `NN-MM` ile başlar.
const BOLUNMUS_BAS = /((?:[A-Za-z0-9_.-]+\/)*[A-Za-z0-9_.-]+\.(?:tsx?|sql|mjs|cjs|js|md|json|css|yml|yaml|toml|html|txt))[`'"]?,?(?:\s*~?:|\s+satır\s*~?)\s*$/;
const BOLUNMUS_SON = /^~?(\d+)(?:\s*[-–]\s*(\d+))?(?![A-Za-z0-9])/;
// Noktada bölünmüş ad: `saglik-tablosu.` ⏎ `tsx:257-261`, `20260813100000_g21_sofor_sema.` ⏎ `sql:195-204`
const NOKTA_BAS = /((?:[A-Za-z0-9_.-]+\/)*[A-Za-z0-9_-]+\.)\s*$/;
const NOKTA_SON = /^(tsx?|sql|mjs|cjs|js|md|json|css|yml|yaml|toml|html|txt)[`'"]?,?(?:\s*~?:|\s+satır\s+~?)(\d+)(?:\s*[-–]\s*(\d+))?/;
// Dosyasız bölünmüş: `… satır` ⏎ `834+` (önünde dosya adı yoksa)
const SATIR_BAS = /(?:^|[^A-Za-z0-9_.])satır\s*$/;
const YORUM_ONEKI = /^\s*(\/\/|\/\*|\{\/\*|\*|--)\s*/;
// Dosyasız biçimler: `(:295-297)`, `~:346`, `` `:149 ``, ` :371-378`, `(satır 7-46)`, `satır 218-220`, `satır ~90`,
// tek başına `satır 128'deki`, `L108` — hedef çözülemez; `dosyasiz` sınıfı, işaretsiz sayılır. Tek başına `satır N`de kod dışı
// anlamlar DIŞLANIR: sıra numaralı `1. satır 18 sütun`, eşitlik `başlık = satır 1`, süre / ölçü `satır 3 sn`. Boşluk + `:NN`
// biçimi ≥ 2 hane ister (`:3) ve :4)` madde numaraları yanlış pozitifti — D03 ölçümü).
const DOSYASIZ = /(?:^|[^A-Za-z0-9_.\/-])(?:~:|\(:|`:|":|':)(\d+)(?:\s*[-–]\s*(\d+))?|(?:^|\s):(\d{2,})(?:\s*[-–]\s*(\d+))?(?![A-Za-z0-9])|(?:\(|(?:^|[^A-Za-zçğıöşüÇĞİÖŞÜ]))satır\s+~?(\d+)(?:\s*[-–]\s*(\d+))(?![A-Za-z0-9])|\(satır\s+~?(\d+)(?![A-Za-z0-9\-–])|(?:^|[^A-Za-zçğıöşüÇĞİÖŞÜ])satır\s+~(\d+)(?![A-Za-z0-9\-–])|(?<!\d\.\s{0,3})(?<!=\s{0,3})(?:^|[^A-Za-zçğıöşüÇĞİÖŞÜ])satır\s+(\d+)(?!\s*(?:sn|sütun|saniye|dk|ms)\b)(?![A-Za-z0-9\-–])|(?:^|[^A-Za-z0-9_])L(\d{2,4})(?=$|[\s"':,)\]])/g;

// Başlık modu (v7): kod satırındaki `it(` / `describe(` / `test(` çağrısının ilk dizge argümanı (' " `; `\'` gibi kaçışlar
// dizgenin parçasıdır). Kapanış tırnağı aynı satırda yoksa (çok satırlı şablon dizgesi) satır sonuna kadar olan parça alınır.
const BASLIK = /^\s*(?:it|describe|test)(?:\.(?:each|skip|only|todo|concurrent|fails|sequential))?\s*\(\s*(['"`])((?:\\.|(?!\1).)*)\1?/;

function yuru(d, out) {
  if (!fs.existsSync(d)) return;
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) { if (e.name === 'node_modules' || e.name === 'dist' || e.name === '.git') continue; yuru(p, out); }
    else out.push(p);
  }
}
const rel = (f) => path.relative(KOK, f).split(path.sep).join('/');

// Çözüm indeksi: tüm aday dosyalar + satır sayıları (= wc -l)
const tumu = []; for (const d of COZUM_DIZINLERI) yuru(path.join(KOK, d), tumu);
for (const d of COZUM_TEPE) { const p = path.join(KOK, d); if (fs.existsSync(p)) for (const e of fs.readdirSync(p, { withFileTypes: true })) if (e.isFile()) tumu.push(path.join(p, e.name)); }
for (const tek of COZUM_DOSYALARI) { const p = path.join(KOK, tek); if (fs.existsSync(p)) tumu.push(p); }
const satirSayisi = new Map(); const adIndeksi = new Map();
for (const f of tumu) {
  const r = rel(f);
  if (satirSayisi.has(r)) continue;
  let n = 0; try { const P = fs.readFileSync(f, 'utf8').split(/\r?\n/); n = P.length - (P[P.length - 1] === '' ? 1 : 0); } catch { continue; }
  satirSayisi.set(r, n);
  const base = path.basename(r);
  if (!adIndeksi.has(base)) adIndeksi.set(base, []);
  adIndeksi.get(base).push(r);
}
const migrationlar = [...satirSayisi.keys()].filter((r) => r.startsWith(MIGRATION_ONEKI));

function coz(atifYolu, kaynakRel) {
  const base = path.basename(atifYolu);
  let adaylar = adIndeksi.get(base) || [];
  if (!adaylar.length) {
    // Kısmi ad (satıra bölünmüş uzun migration adı gibi): sonek eşleşmesi
    const sonek = [...adIndeksi.keys()].filter((k) => k.endsWith(base) && k !== base).flatMap((k) => adIndeksi.get(k));
    if (sonek.length === 1) return { durum: 'cozuldu', hedef: sonek[0], kismi: true };
    if (sonek.length > 1) return { durum: 'belirsiz', hedef: sonek.length + ' sonek adayı', kismi: true };
    return { durum: 'dosya-yok', hedef: null };
  }
  if (atifYolu.includes('/')) {
    const tam = adaylar.filter((a) => a.endsWith('/' + atifYolu) || a === atifYolu);
    if (tam.length === 1) return { durum: 'cozuldu', hedef: tam[0] };
    if (tam.length > 1) return { durum: 'belirsiz', hedef: tam.join(' | ') };
    return { durum: 'dosya-yok', hedef: null };
  }
  // çıplak ad: önce aynı dizin
  const ayniDizin = path.posix.join(path.posix.dirname(kaynakRel), base);
  if (adaylar.includes(ayniDizin)) return { durum: 'cozuldu', hedef: ayniDizin };
  if (adaylar.length === 1) return { durum: 'cozuldu', hedef: adaylar[0] };
  return { durum: 'belirsiz', hedef: adaylar.length + ' aday' };
}
// `@shared/x` → packages/shared/src/x.ts | x.tsx | x/index.ts (tsconfig `@shared/*` takma adı)
function cozTakma(ad) {
  const m = /^@shared\/(.+)$/.exec(ad);
  if (m) for (const aday of ['packages/shared/src/' + m[1] + '.ts', 'packages/shared/src/' + m[1] + '.tsx', 'packages/shared/src/' + m[1] + '/index.ts']) if (satirSayisi.has(aday)) return { durum: 'cozuldu', hedef: aday };
  return { durum: 'dosya-yok', hedef: null };
}
// `20260903180000[_kismi]` → damgası aynı tek migration (ad kısmi: kalici-kismi)
function cozDamga(ad) {
  const damga = ad.slice(0, 14);
  const adaylar = migrationlar.filter((m) => path.basename(m).startsWith(damga));
  if (adaylar.length === 1) return { durum: 'cozuldu', hedef: adaylar[0], kismi: true };
  if (adaylar.length > 1) return { durum: 'belirsiz', hedef: adaylar.length + ' damga adayı', kismi: true };
  return { durum: 'dosya-yok', hedef: null };
}

const yorumMu = (s, ilk) => { const t = s.trim(); if (/^(\/\/|\*|\/\*|\{\/\*|--)/.test(t)) return true; const i = s.indexOf('//'); return i >= 0 && i < ilk; };

let taranacak = [];
if (BELGELER) {
  for (const d of TARAMA.belgeler) yuru(path.join(KOK, d), taranacak);
  for (const e of fs.readdirSync(KOK, { withFileTypes: true })) if (e.isFile() && /\.(md|ya?ml)$/.test(e.name)) taranacak.push(path.join(KOK, e.name));
} else {
  const diz = GRUP === 'hepsi' ? [...TARAMA.src, ...TARAMA.tests] : TARAMA[GRUP];
  for (const d of diz) yuru(path.join(KOK, d), taranacak);
}
if (DOSYA_LISTESI) {
  const istenen = new Set(fs.readFileSync(DOSYA_LISTESI, 'utf8').split(/\r?\n/).map((s) => s.trim()).filter(Boolean));
  taranacak = taranacak.filter((f) => istenen.has(rel(f)));
}
const bulgular = [];
// Dosyalı atıf kaydı (ATIF / TAKMA / DAMGA / bölünmüş biçimlerin ortak yolu): çözüm, kalıcı, aşıyor, hedef içeriği.
function dosyaliKayit(r, satir, atif, hedefYolu, n1, n2, metin, isaretli, cozucu) {
  const kayit = { dosya: r, satir, atif, hedefYolu, n1, n2, metin };
  if (isaretli) { kayit.durum = 'tarihce'; bulgular.push(kayit); return; }
  const c = cozucu ? cozucu(hedefYolu) : coz(hedefYolu, r);
  kayit.durum = c.durum; kayit.hedef = c.hedef;
  if (c.durum === 'cozuldu' && c.hedef.startsWith(MIGRATION_ONEKI)) {
    const nMig = satirSayisi.get(c.hedef); // v8.2: kalıcı atıfta aralık dosya sonunu aşıyorsa bayattır
    if ((n2 || n1) > nMig) { kayit.durum = 'asiyor'; kayit.hedefSatirSayisi = nMig; bulgular.push(kayit); return; }
    kayit.durum = c.kismi || path.basename(hedefYolu) !== path.basename(c.hedef) ? 'kalici-kismi' : 'kalici';
    bulgular.push(kayit); return;
  }
  if (c.durum === 'cozuldu') {
    const n = satirSayisi.get(c.hedef);
    const son = n2 || n1;
    if (son > n) { kayit.durum = 'asiyor'; kayit.hedefSatirSayisi = n; }
    else { try { kayit.hedefIcerik = fs.readFileSync(path.join(KOK, c.hedef), 'utf8').split(/\r?\n/)[n1 - 1].trim().slice(0, 100); } catch { /* yok */ } }
  }
  bulgular.push(kayit);
}
// Başlık taraması (v7): dizge gövdesine yorum taramasındaki dört desen ve ISARET aynen uygulanır (kapli dizisi, `bas` sınıfı ve
// DAMGA-içinde-ATIF atlaması yorum taramasıyla BİREBİR); satıra bölünmüş biçimler başlıkta yoktur. Kayıt: satır = başlığın satırı,
// metin = başlık gövdesi, `baslik: true`.
function basliklariTara(r, L) {
  L.forEach((s, i) => {
    const b = BASLIK.exec(s);
    if (!b) return;
    const t = b[2];
    const isaretli = ISARET.test(t);
    const metin = t.slice(0, 140);
    const kapli = [];
    for (const m of t.matchAll(ATIF)) kapli.push([m.index, m.index + m[0].length]);
    for (const m of t.matchAll(TAKMA)) if (!kapli.some(([a, c]) => m.index >= a && m.index < c)) kapli.push([m.index, m.index + m[0].length]);
    for (const m of t.matchAll(DAMGA)) if (!kapli.some(([a, c]) => m.index >= a && m.index < c)) kapli.push([m.index, m.index + m[0].length]);
    const kapliMi = (bas) => kapli.some(([a, c]) => bas >= a && bas < c);
    for (const m of t.matchAll(DOSYASIZ)) {
      const bas = m.index + (m[0].length - m[0].replace(/^[^~(sL:`]*/, '').length);
      if (kapliMi(bas)) continue;
      const g = m.slice(1).filter((x) => x !== undefined);
      bulgular.push({ dosya: r, satir: i + 1, atif: m[0].trim(), hedefYolu: null, n1: +g[0], n2: g[1] ? +g[1] : null, metin, durum: isaretli ? 'tarihce' : 'dosyasiz', baslik: true });
    }
    for (const m of t.matchAll(ATIF)) dosyaliKayit(r, i + 1, m[0], m[1], +m[2], m[3] ? +m[3] : null, metin, isaretli);
    for (const m of t.matchAll(TAKMA)) dosyaliKayit(r, i + 1, m[0], m[1], +m[2], m[3] ? +m[3] : null, metin, isaretli, cozTakma);
    for (const m of t.matchAll(DAMGA)) {
      if (kapli.some(([a, c]) => m.index >= a && m.index < c && !(a === m.index && c === m.index + m[0].length))) continue;
      dosyaliKayit(r, i + 1, m[0], m[1], +m[2], m[3] ? +m[3] : null, metin, isaretli, cozDamga);
    }
  });
}
for (const f of taranacak) {
  if (BELGELER ? !/\.(md|ya?ml)$/.test(f) : !KAYNAK_UZANTISI.test(f)) continue;
  const r = rel(f);
  const L = fs.readFileSync(f, 'utf8').split(/\r?\n/);
  if (BASLIKLAR) { basliklariTara(r, L); continue; } // v7: başlık modu — yorum taraması atlanır
  if (BELGELER) basliklarByDosya.set(r, L.map((s, i) => (/^#{1,6}\s/.test(s) ? [i + 1, s.trim().slice(0, 70)] : null)).filter(Boolean)); // v8
  let blokIcinde = false; // `/* … */` blok yorumunun ön eksiz devam satırları da yorumdur
  L.forEach((s, i) => {
    const blokBas = blokIcinde;
    const ac = s.lastIndexOf('/*'), kapa = s.lastIndexOf('*/');
    if (ac >= 0 && ac > kapa) blokIcinde = true; else if (kapa >= 0 && kapa > ac) blokIcinde = false;
    const yorum = (ilk) => BELGELER || blokBas || yorumMu(s, ilk); // v8: belgede her satır yorum
    const kapli = []; // dosyalı eşleşmelerin [bas, son) aralıkları — dosyasız desen aynı yeri ikinci kez saymasın
    for (const m of s.matchAll(ATIF)) kapli.push([m.index, m.index + m[0].length]);
    for (const m of s.matchAll(TAKMA)) if (!kapli.some(([a, b]) => m.index >= a && m.index < b)) kapli.push([m.index, m.index + m[0].length]);
    for (const m of s.matchAll(DAMGA)) if (!kapli.some(([a, b]) => m.index >= a && m.index < b)) kapli.push([m.index, m.index + m[0].length]);
    const kapliMi = (bas) => kapli.some(([a, b]) => bas >= a && bas < b);
    for (const m of s.matchAll(DOSYASIZ)) {
      const bas = m.index + (m[0].length - m[0].replace(/^[^~(sL:`]*/, '').length);
      if (kapliMi(bas)) continue;
      if (!yorum(bas)) continue;
      const g = m.slice(1).filter((x) => x !== undefined); // eşleşen alternatifin grupları: n1[, n2]
      const kayit = { dosya: r, satir: i + 1, atif: m[0].trim(), hedefYolu: null, n1: +g[0], n2: g[1] ? +g[1] : null, metin: s.trim().slice(0, 140) };
      kayit.durum = ISARET.test(s) ? 'tarihce' : 'dosyasiz';
      bulgular.push(kayit);
    }
    for (const m of s.matchAll(ATIF)) {
      if (!yorum(m.index)) continue;
      dosyaliKayit(r, i + 1, m[0], m[1], +m[2], m[3] ? +m[3] : null, s.trim().slice(0, 140), ISARET.test(s));
    }
    for (const m of s.matchAll(TAKMA)) {
      if (!yorum(m.index)) continue;
      dosyaliKayit(r, i + 1, m[0], m[1], +m[2], m[3] ? +m[3] : null, s.trim().slice(0, 140), ISARET.test(s), cozTakma);
    }
    for (const m of s.matchAll(DAMGA)) {
      if (!yorum(m.index)) continue;
      if (kapli.some(([a, b]) => m.index >= a && m.index < b && !(a === m.index && b === m.index + m[0].length))) continue; // ATIF / TAKMA içindeyse atla
      dosyaliKayit(r, i + 1, m[0], m[1], +m[2], m[3] ? +m[3] : null, s.trim().slice(0, 140), ISARET.test(s), cozDamga);
    }
    // Satıra bölünmüş biçimler: bu satır yorum, sonraki satır da yorum (ön ekli ya da blok devamı) ve numarayla başlıyor.
    if (i + 1 < L.length) {
      const sonraki = L[i + 1];
      const sonrakiYorum = BELGELER || blokIcinde || YORUM_ONEKI.test(sonraki); // v8
      const govde = sonraki.replace(YORUM_ONEKI, '').replace(/^\s*/, '');
      const isaretli = ISARET.test(s) || ISARET.test(sonraki);
      const bb = sonrakiYorum ? BOLUNMUS_BAS.exec(s) : null;
      if (bb && yorum(bb.index)) {
        const bs = BOLUNMUS_SON.exec(govde);
        if (bs) dosyaliKayit(r, i + 1, bb[1] + ':' + bs[0].replace(/^~/, '') + ' (satıra bölünmüş)', bb[1], +bs[1], bs[2] ? +bs[2] : null, (s.trim() + ' ⏎ ' + govde.trim()).slice(0, 140), isaretli);
      } else if (sonrakiYorum) {
        const nb = NOKTA_BAS.exec(s);
        const ns = nb && yorum(nb.index) ? NOKTA_SON.exec(govde) : null;
        if (ns) {
          const ad = nb[1] + ns[1];
          dosyaliKayit(r, i + 1, ad + ':' + ns[2] + (ns[3] ? '-' + ns[3] : '') + ' (noktada bölünmüş)', ad, +ns[2], ns[3] ? +ns[3] : null, (s.trim() + ' ⏎ ' + govde.trim()).slice(0, 140), isaretli);
        } else {
          const sb = SATIR_BAS.exec(s);
          if (sb && yorum(sb.index)) {
            const ss = BOLUNMUS_SON.exec(govde);
            if (ss) {
              const kayit = { dosya: r, satir: i + 1, atif: 'satır ⏎ ' + ss[0] + ' (satıra bölünmüş)', hedefYolu: null, n1: +ss[1], n2: ss[2] ? +ss[2] : null, metin: (s.trim() + ' ⏎ ' + govde.trim()).slice(0, 140) };
              kayit.durum = isaretli ? 'tarihce' : 'dosyasiz';
              bulgular.push(kayit);
            }
          }
        }
      }
    }
  });
}

if (BELGELER) for (const b of bulgular) { let h = ''; for (const [n, t] of basliklarByDosya.get(b.dosya) || []) { if (n <= b.satir) h = t; else break; } b.bolum = h; b.grup = grupAdi(b.dosya); if (TARIHLI_GRUPLAR.has(b.grup) || TARIHLI_BOLUMLER.some(([d, re]) => b.dosya === d && re.test(b.bolum))) { b.kaynakDurum = b.durum; b.durum = 'tarihli'; } } // v8
const say = (d) => bulgular.filter((b) => b.durum === d).length;
const OLCULMEZ = new Set(['tarihce', 'kalici', 'tarihli']); // v8: `tarihli` yalnız belge modunda oluşur
const isaretsizler = bulgular.filter((b) => !OLCULMEZ.has(b.durum));
const ozet = { toplam: bulgular.length, tarihce: say('tarihce'), kalici: say('kalici'), ...(BELGELER ? { tarihli: say('tarihli') } : {}), isaretsiz: isaretsizler.length, 'kalici-kismi': say('kalici-kismi'), 'dosya-yok': say('dosya-yok'), asiyor: say('asiyor'), belirsiz: say('belirsiz'), dosyasiz: say('dosyasiz'), cozuldu: say('cozuldu'), dosya: new Set(isaretsizler.map((b) => b.dosya)).size };
if (BELGELER) { const g = {}; for (const b of bulgular) { const k = b.grup; g[k] = g[k] || { toplam: 0, isaretsiz: 0, dosya: new Set() }; g[k].toplam++; if (!OLCULMEZ.has(b.durum)) { g[k].isaretsiz++; g[k].dosya.add(b.dosya); } } ozet.gruplar = Object.fromEntries(Object.entries(g).sort((a, b) => b[1].isaretsiz - a[1].isaretsiz).map(([k, v]) => [k, { toplam: v.toplam, isaretsiz: v.isaretsiz, dosya: v.dosya.size }])); } // v8
if (JSON_YOLU) fs.writeFileSync(JSON_YOLU, JSON.stringify({ ozet, bulgular }, null, 1));
console.log(JSON.stringify(ozet));
if (MANIFEST_DIZINI) {
  // Dosya bazında grupla, kaynak yoluna göre sırala, ~DALGA_BOYU atıflık dalgalara böl (dosya bölünmez).
  const dosyaGrup = new Map();
  for (const b of isaretsizler) { if (!dosyaGrup.has(b.dosya)) dosyaGrup.set(b.dosya, []); dosyaGrup.get(b.dosya).push(b); }
  const sirali = [...dosyaGrup.keys()].sort();
  const dalgalar = []; let cur = [], curN = 0;
  for (const d of sirali) { const n = dosyaGrup.get(d).length; if (curN + n > DALGA_BOYU && cur.length) { dalgalar.push(cur); cur = []; curN = 0; } cur.push(d); curN += n; }
  if (cur.length) dalgalar.push(cur);
  fs.mkdirSync(MANIFEST_DIZINI, { recursive: true });
  dalgalar.forEach((dosyalar, i) => {
    const ad = 'dalga-' + String(i + 1).padStart(2, '0');
    const md = [];
    let atifSay = 0;
    for (const d of dosyalar) {
      const Lb = dosyaGrup.get(d); atifSay += Lb.length;
      md.push('- `' + d + '` (' + (satirSayisi.get(d) || '?') + ' satır): ' + Lb.map((b) => b.satir + ' [' + b.durum + '] `' + b.atif + '`' + (b.hedef && b.durum !== 'belirsiz' ? ' → `' + b.hedef + '`' : b.hedef ? ' → ' + b.hedef : '') + (b.hedefSatirSayisi ? ' (hedef ' + b.hedefSatirSayisi + ' satır)' : '') + (b.hedefIcerik ? ' · bugün: `' + b.hedefIcerik.replace(/`/g, "'") + '`' : '')).join('; '));
    }
    fs.writeFileSync(path.join(MANIFEST_DIZINI, ad + '.md'), '# ' + ad + ' — ' + dosyalar.length + ' dosya, ' + atifSay + ' atıf\n\n' + md.join('\n') + '\n');
    fs.writeFileSync(path.join(MANIFEST_DIZINI, ad + '.dosyalar.txt'), dosyalar.join('\n') + '\n');
    console.log(ad + ': ' + dosyalar.length + ' dosya, ' + atifSay + ' atıf');
  });
}
if (!OZET) {
  for (const b of bulgular) {
    if (OLCULMEZ.has(b.durum)) continue;
    console.log(`${b.durum.padEnd(12)} ${b.dosya}:${b.satir}${b.bolum ? ' [' + b.bolum + ']' : ''} | ${b.atif}` + (b.hedef ? ` → ${b.hedef}` : '') + (b.hedefSatirSayisi ? ` (hedef ${b.hedefSatirSayisi} satır)` : '') + (b.hedefIcerik ? ` | bugün: ${b.hedefIcerik}` : ''));
  }
}
