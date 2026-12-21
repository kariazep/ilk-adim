#!/usr/bin/env node
// baglanti-tara.js — Markdown belgesindeki bağlantıları tarar ve kırık olanları sayar.
// Fable'ın aracıdır, proje kodu değildir (G119 README yenileme, 2026-10-29).
//
// Ne ölçer:
//   1. Göreli dosya bağlantıları (`[metin](docs/README.md)`, `![alt](apps/web/public/favicon.svg)`,
//      `<img src="…">`, `<a href="…">`): hedef dosya belgenin dizinine göre var mı?
//   2. Sayfa içi çıpa bağlantıları (`[metin](#bölüm)`): hedef, belgedeki bir başlığın GitHub kimliğiyle
//      eşleşiyor mu? Kimlik GitHub'ın slugger kuralıyla üretilir: küçük harf, harf / işaret / rakam /
//      alt çizgi / tire / boşluk dışındaki karakterler atılır, boşluk tireye döner, yinelenen başlık
//      `-1`, `-2` … eki alır. Türkçe büyük İ `toLowerCase()` ile "i + birleşik nokta" olur; bu yüzden
//      içindekiler listesinin bağlandığı başlıklarda "İ" kullanılmaz (kabul ölçütü ayrı grep'tir).
//      `<a id="…">` / `<a name="…">` biçimindeki elle çıpalar da kimlik kümesine eklenir.
//   3. Dosya + çıpa (`docs/README.md#bölüm`): dosya varsa ve `.md` ise çıpa o dosyanın başlıklarında aranır.
//   4. Dış bağlantılar (`http(s)://`, `mailto:`) yalnız sayılır; ağa çıkılmaz.
// Çitli kod blokları (``` … ```) ve satır içi kod aralıkları taramadan çıkarılır (örnek bağlantı
// sayılmasın diye); başlık metnindeki satır içi kod ise kimliğe DAHİLDİR (GitHub görünen metni kullanır).
//
// Kullanım (depo kökünden):
//   node .claude/araclar/baglanti-tara.js <dosya.md> [--ozet]
//   --ozet   yalnız JSON özet yazar: {"dosya":…,"toplam":N,"dis":N,"cipa":N,"gorel":N,"kirik":N}
// Çıkış kodu: 0 = kırık bağlantı yok, 1 = en az bir kırık bağlantı, 2 = kullanım hatası.
const fs = require("fs")
const path = require("path")

const argv = process.argv.slice(2)
const ozet = argv.includes("--ozet")
const dosya = argv.find((a) => !a.startsWith("--"))
if (!dosya) {
  console.error("Kullanım: node .claude/araclar/baglanti-tara.js <dosya.md> [--ozet]")
  process.exit(2)
}
const kok = path.resolve(dosya)
if (!fs.existsSync(kok)) {
  console.error(`Dosya yok: ${dosya}`)
  process.exit(2)
}

function kodsuz(metin) {
  // Çitli blokları satır sayısını koruyarak boşalt (satır numaraları raporda doğru kalsın).
  const satirlar = metin.split(/\r?\n/)
  let cit = false
  const sonuc = []
  for (const s of satirlar) {
    if (/^\s*(```|~~~)/.test(s)) { cit = !cit; sonuc.push(""); continue }
    sonuc.push(cit ? "" : s)
  }
  return sonuc
}

function gorunenBaslikMetni(ham) {
  let t = ham.replace(/\s+#+\s*$/, "").trim()
  t = t.replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1") // bağlantı → görünen metin
  t = t.replace(/<[^>]+>/g, "") // HTML etiketleri
  t = t.replace(/`([^`]*)`/g, "$1") // satır içi kod → metin
  t = t.replace(/[*_~]+/g, "") // vurgu işaretleri
  return t.trim()
}

function slug(metin) {
  return metin
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}\p{Pc}\- ]/gu, "")
    .replace(/ /g, "-")
}

function kimlikler(satirlar) {
  const sayac = new Map()
  const kume = new Set()
  for (const s of satirlar) {
    const m = /^(#{1,6})\s+(.*)$/.exec(s)
    if (m) {
      const temel = slug(gorunenBaslikMetni(m[2]))
      const n = sayac.get(temel) ?? 0
      sayac.set(temel, n + 1)
      kume.add(n === 0 ? temel : `${temel}-${n}`)
    }
    for (const a of s.matchAll(/<a\s+(?:id|name)="([^"]+)"/g)) kume.add(a[1])
  }
  return kume
}

function baglantilar(satirlar) {
  const liste = []
  satirlar.forEach((ham, i) => {
    const s = ham.replace(/`[^`]*`/g, "") // satır içi kod aralığındaki örnekler sayılmaz
    for (const m of s.matchAll(/!?\[[^\]]*\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g)) liste.push({ satir: i + 1, hedef: m[1] })
    for (const m of s.matchAll(/<(?:img|a)\s+[^>]*?(?:src|href)="([^"]+)"/g)) liste.push({ satir: i + 1, hedef: m[1] })
  })
  return liste
}

const satirlar = kodsuz(fs.readFileSync(kok, "utf8"))
const kendiKimlikler = kimlikler(satirlar)
const kirik = []
let dis = 0, cipa = 0, gorel = 0
const onbellek = new Map()

for (const b of baglantilar(satirlar)) {
  const h = b.hedef
  if (/^(https?:)?\/\//i.test(h) || /^mailto:/i.test(h)) { dis++; continue }
  if (h.startsWith("#")) {
    cipa++
    const id = decodeURIComponent(h.slice(1))
    if (!kendiKimlikler.has(id)) kirik.push({ ...b, neden: "çıpa başlığı yok" })
    continue
  }
  gorel++
  const [yol, parca] = h.split("#")
  const hedefYol = path.resolve(path.dirname(kok), decodeURIComponent(yol.split("?")[0]))
  if (!fs.existsSync(hedefYol)) { kirik.push({ ...b, neden: "dosya yok" }); continue }
  if (parca && /\.md$/i.test(hedefYol)) {
    if (!onbellek.has(hedefYol)) onbellek.set(hedefYol, kimlikler(kodsuz(fs.readFileSync(hedefYol, "utf8"))))
    if (!onbellek.get(hedefYol).has(decodeURIComponent(parca))) kirik.push({ ...b, neden: "hedef dosyada çıpa yok" })
  }
}

const toplam = dis + cipa + gorel
if (ozet) {
  console.log(JSON.stringify({ dosya: path.relative(process.cwd(), kok).replace(/\\/g, "/"), toplam, dis, cipa, gorel, kirik: kirik.length }))
} else {
  console.log(`${path.relative(process.cwd(), kok)} — bağlantı: ${toplam} (dış ${dis}, çıpa ${cipa}, göreli ${gorel}); başlık kimliği: ${kendiKimlikler.size}`)
  if (kirik.length === 0) console.log("Kırık bağlantı yok.")
  for (const k of kirik) console.log(`  KIRIK satır ${k.satir}: ${k.hedef} — ${k.neden}`)
}
process.exit(kirik.length === 0 ? 0 : 1)
