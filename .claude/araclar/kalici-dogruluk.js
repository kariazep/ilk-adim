// kalici-dogruluk.js (v3, 2026-10-13) — kalıcı (migration) atıflarının numaraları, atfın yazıldığı commit'ten SONRA
// migration'da yapılan değişikliklerden etkilendi mi? Fable aracıdır, proje kodu değildir (G107 rapor 107 §3).
// Kullanım (depo kökünden):
//   node .claude/araclar/satir-atif-tara.js --json <envanter.json>            (yorum modu; --basliklar / --belgeler de olur)
//   node .claude/araclar/kalici-dogruluk.js <envanter.json> [cikti.json]
// Girdi: satir-atif-tara.js --json çıktısı (bulgular[].durum === 'kalici'; n1 / n2 = ÇALIŞMA KOPYASINDAKİ numaralar).
// Ölçüm (her kayıt için):
//   atıf commit'leri = `git log -L n,n:<dosya>` (yamalı) geçmişinde, '+' satırı migration DAMGASINI (14 hane) ya da
//                 damgasız ADINI (ör. g22_vasi_rpc) içeren commit'ler, en eskiden en yeniye (satırın doğumu DEĞİL, atfın
//                 yazılışı; v1 satır doğumunu alıyordu). v3.2: satır sonradan yeni numarayla YENİDEN yazılmış olabilir —
//                 her aday commit için ölçüm yapılır, biri GECERLI veriyorsa o alınır; yoksa en eski commit raporlanır.
//   orijinal    = aday commit'teki belgede aynı migration'a yazılmış numara adayları (`ad:` ⏎ `NN` bölünmüş biçim —
//                 sonraki satırın yorum ön eki `//` / `*` / `--` soyulur — dahil); v3: v2 çalışma kopyasındaki
//                 DÜZELTMEYİ görmüyordu (G107-2 denetçi bulgusu, orta). Aynı migration'a birden çok atıf olabilir:
//                 önce "kayma uygulanınca bugünkü numaraya EŞİT çıkan" aday, yoksa kayda en yakın satırdaki aday.
//   kayma       = aday commit → HEAD diff'inde (`--unified=0`) orijinal aralığın ÖNÜNDE biten hunk'ların net satır farkı;
//                 aralığa dokunan hunk (başı ≤ n2o ve sonu ≥ n1o; aralık içine saf ekleme dahil) → ICERIK. v2 her
//                 "başı ≤ n2" hunk'ı, yerinde (1/1) olsa bile ETKILENDI sayıyordu.
//   beklenen    = orijinal + kayma; bugünkü numara beklenene eşitse GECERLI (orijinalden farklıysa `duzeltilmis: true`).
//   migSon      = `git log -1 --format=%h -- <migration>`; migSon aday commit'in atası/kendisiyse hiç değişmemiştir.
//   durum: ASIYOR     → n2 > migration'ın bugünkü satır sayısı (aralık dosya sonunu aşıyor — tam adlı kalıcı atıf olsa bile
//                       bayat; G107-2 denetçisi `20260731100000_daily_reports.sql:242-280` / 276 satır ile buldu)
//          GECERLI    → numara = beklenen (migration atıftan sonra hiç değişmemiş ya da kayma doğru yansıtılmış)
//          KAYMIS     → numara ≠ beklenen (öneri: `oneri` alanı); SONRASI yok artık — n2'den sonraki hunk kayma 0 verir
//          ICERIK     → aralığa dokunan hunk var: içerik değişmiş olabilir, elle bakılır (numara kaymadıysa `kayma` 0;
//                       düzeltme içerik kanıtıyla yapıldıysa — D15 EK `attendance-alerts.ts` — bilgi notudur)
//          ORIJINAL_YOK → aday commit'lerdeki belgede bu migration'a numara bulunamadı (elle bakılır)
//          ATIF_YOK   → -L geçmişinde damga/ad ekleyen commit bulunamadı (elle bakılır)
//          BILINMIYOR → git çağrısı başarısız
'use strict';
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const [envanterYolu, ciktiYolu] = process.argv.slice(2);
if (!envanterYolu) { console.error('kullanım: node kalici-dogruluk.js <envanter.json> [cikti.json]'); process.exit(2); }
const env = JSON.parse(fs.readFileSync(envanterYolu, 'utf8'));
const kayitlar = env.bulgular.filter((b) => b.durum === 'kalici');

function git(args) {
  return execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 256 * 1024 * 1024 });
}
function tarih(h) { return git(['show', '-s', '--format=%ad', '--date=short', h]).trim(); }
function ataMi(a, b) { // a, b'nin atası ya da kendisi mi?
  try { execFileSync('git', ['merge-base', '--is-ancestor', a, b], { stdio: 'ignore' }); return true; } catch { return false; }
}
const kacir = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const YORUM_ONEKI = /^\s*(\/\/|\/\*|\{\/\*|\*|--)\s*/;
function adParcalari(migrationYolu) {
  const ad = path.basename(migrationYolu);                 // 20260814130000_g22_vasi_rpc.sql
  const damga = ad.slice(0, 14);
  const govde = ad.replace(/^\d{14}_?/, '').replace(/\.sql$/, ''); // g22_vasi_rpc ('' olabilir: 20260727223254_operations → operations)
  return { ad, damga, govde };
}

// -L geçmişini commit bloklarına böl; '+' satırlarında damga ya da ad bulunan commit'ler, EN ESKİDEN en yeniye.
function atifCommitleriBul(dosya, satir, migrationYolu) {
  const { damga, govde } = adParcalari(migrationYolu);
  const ham = git(['log', '--format=COMMIT %h', `-L${satir},${satir}:${dosya}`]);
  const bloklar = ham.split(/^COMMIT /m).filter(Boolean); // en yeni → en eski
  const adaylar = [];
  for (const b of bloklar) {
    const h = b.slice(0, 8).trim();
    const eklenen = b.split('\n').filter((l) => l.startsWith('+') && !l.startsWith('+++'));
    const damgaVar = eklenen.some((l) => l.includes(damga));
    const adVar = govde.length >= 4 && eklenen.some((l) => l.includes(govde));
    if (damgaVar || adVar) adaylar.push({ h, damgaVar });
  }
  if (!adaylar.length) return [];
  const damgali = adaylar.filter((a) => a.damgaVar);
  const kume = damgali.length ? damgali : adaylar;
  return kume.map((a) => a.h).reverse(); // en eski önce
}

// Aday commit'teki belgede aynı migration'a yazılmış TÜM numara adayları (satır, n1, n2).
// Biçimler: `20260818100000:58-66`, `20260818100000_g26_x.sql:58-66`, `g22_vasi_rpc.sql:156-164`, `ad:` ⏎ `// 79-83`,
// `ad satır 12`; aralık ayracı - ya da –.
function orijinalAdaylar(dosya, atifCommit, migrationYolu) {
  const { damga, govde } = adParcalari(migrationYolu);
  let eski; try { eski = git(['show', `${atifCommit}:${dosya}`]); } catch { return []; }
  const L = eski.split(/\r?\n/);
  const adAlt = govde.length >= 4 ? '(?:' + kacir(damga) + '|' + kacir(govde) + ')' : kacir(damga);
  const re = new RegExp(adAlt + '[A-Za-z0-9_.-]*?(?:\\.sql)?[`\'"]?,?(?:\\s*:|\\s+satır\\s+)\\s*~?(\\d+)(?:\\s*[-–]\\s*(\\d+))?', 'g');
  const adaylar = [];
  for (let i = 0; i < L.length; i++) {
    const metin = L[i] + '\n' + (L[i + 1] || '').replace(YORUM_ONEKI, '');
    for (const m of metin.matchAll(re)) {
      if (m.index >= L[i].length) continue; // eşleşme sonraki satırda başlıyorsa o satırda sayılır
      adaylar.push({ satir: i + 1, n1: Number(m[1]), n2: m[2] ? Number(m[2]) : Number(m[1]) });
    }
  }
  return adaylar;
}

// Hunk'ların [n1o, n2o] aralığına etkisi: önünde biten hunk'ların net satır farkı (kayma) ve aralığa dokunan hunk sayısı.
function kaymaHesapla(hunklar, n1o, n2o) {
  let kayma = 0, dokunan = 0;
  for (const h of hunklar) {
    if (h.eskiSay === 0) { // saf ekleme: eski eskiBas satırından SONRA
      if (h.eskiBas < n1o) kayma += h.yeniSay; else if (h.eskiBas < n2o) dokunan += 1;
      continue;
    }
    const eskiSon = h.eskiBas + h.eskiSay - 1;
    if (eskiSon < n1o) kayma += h.yeniSay - h.eskiSay;
    else if (h.eskiBas <= n2o) dokunan += 1;
  }
  return { kayma, dokunan };
}

function satirSayisi(yol) {
  const P = fs.readFileSync(yol, 'utf8').split(/\r?\n/);
  return P.length - (P[P.length - 1] === '' ? 1 : 0);
}

// Tek aday commit için ölçüm; döndürülen nesne satir'a yazılır.
function olc(k, n1, n2, atifCommit, migSon) {
  const r = { atifCommit, atifTarih: tarih(atifCommit) };
  if (ataMi(migSon, atifCommit)) { r.durum = 'GECERLI'; r.kayma = 0; return r; }
  const adaylar = orijinalAdaylar(k.dosya, atifCommit, k.hedef);
  if (!adaylar.length) { r.durum = 'ORIJINAL_YOK'; return r; }
  const diff = git(['diff', '--unified=0', atifCommit, 'HEAD', '--', k.hedef]);
  const hunklar = [...diff.matchAll(/^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/gm)]
    .map((m) => ({ eskiBas: Number(m[1]), eskiSay: m[2] === undefined ? 1 : Number(m[2]), yeniBas: Number(m[3]), yeniSay: m[4] === undefined ? 1 : Number(m[4]) }));
  r.hunk = hunklar.length;
  const degerlendirilmis = adaylar.map((a) => { const { kayma, dokunan } = kaymaHesapla(hunklar, a.n1, a.n2); return { ...a, kayma, dokunan, b1: a.n1 + kayma, b2: a.n2 + kayma }; });
  const yakinlik = (a, b) => Math.abs(a.satir - k.satir) - Math.abs(b.satir - k.satir);
  const esit = degerlendirilmis.filter((a) => a.b1 === n1 && a.b2 === n2).sort(yakinlik);
  const secilen = esit[0] || [...degerlendirilmis].sort(yakinlik)[0];
  r.orijinal = `${secilen.n1}-${secilen.n2}`; r.kayma = secilen.kayma; r.dokunanHunk = secilen.dokunan; r.beklenen = `${secilen.b1}-${secilen.b2}`;
  if (secilen.dokunan) r.durum = 'ICERIK';
  else if (esit[0]) { r.durum = 'GECERLI'; if (secilen.n1 !== n1 || secilen.n2 !== n2) r.duzeltilmis = true; }
  else { r.durum = 'KAYMIS'; r.oneri = r.beklenen; }
  return r;
}

const sonuc = [];
let i = 0;
for (const k of kayitlar) {
  i += 1;
  const n1 = k.n1, n2 = k.n2 ?? k.n1;
  const satir = { dosya: k.dosya, satir: k.satir, atif: k.atif, migration: k.hedef, n1, n2 };
  try {
    const toplamSatir = satirSayisi(path.join(process.cwd(), k.hedef));
    satir.migrationSatir = toplamSatir;
    if (n2 > toplamSatir) { satir.durum = 'ASIYOR'; sonuc.push(satir); process.stderr.write(`\r${i}/${kayitlar.length}`); continue; }
    const migSon = git(['log', '-1', '--format=%h', '--', k.hedef]).trim();
    satir.migSon = migSon; satir.migSonTarih = tarih(migSon);
    const commitler = atifCommitleriBul(k.dosya, k.satir, k.hedef);
    if (!commitler.length) { satir.durum = 'ATIF_YOK'; sonuc.push(satir); process.stderr.write(`\r${i}/${kayitlar.length}`); continue; }
    let ilk = null;
    for (const c of commitler) {
      const r = olc(k, n1, n2, c, migSon);
      if (!ilk) ilk = r;
      if (r.durum === 'GECERLI') { ilk = r; if (c !== commitler[0]) r.sonrakiCommit = true; break; }
    }
    Object.assign(satir, ilk);
  } catch (e) {
    satir.durum = 'BILINMIYOR'; satir.hata = String(e.message || e).split('\n')[0];
  }
  sonuc.push(satir);
  process.stderr.write(`\r${i}/${kayitlar.length}`);
}
process.stderr.write('\n');

const ozet = {};
for (const s of sonuc) ozet[s.durum] = (ozet[s.durum] || 0) + 1;
const duzeltilmis = sonuc.filter((s) => s.duzeltilmis).length;
console.log('ÖZET', JSON.stringify(ozet), 'toplam', sonuc.length, 'düzeltilmiş', duzeltilmis);
for (const s of sonuc.filter((x) => x.durum !== 'GECERLI' || x.duzeltilmis)) {
  const ek = s.durum === 'ASIYOR' ? `\tmigration ${s.migrationSatir} satır` : `\tatıf ${s.atifCommit || '-'} ${s.atifTarih || '-'}${s.sonrakiCommit ? ' (yeniden yazılmış)' : ''} → migration son ${s.migSon || '-'} ${s.migSonTarih || '-'}` + (s.orijinal ? `\torijinal ${s.orijinal} kayma ${s.kayma} beklenen ${s.beklenen}` : '') + (s.dokunanHunk ? ` dokunan hunk ${s.dokunanHunk}` : '') + (s.duzeltilmis ? ' (düzeltilmiş — GEÇERLİ)' : '');
  console.log(`${s.durum}\t${s.dosya}:${s.satir}\t${s.atif}${ek}`);
}
if (ciktiYolu) fs.writeFileSync(ciktiYolu, JSON.stringify({ ozet, duzeltilmis, sonuc }, null, 1));
