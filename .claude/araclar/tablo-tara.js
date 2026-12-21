// Markdown tablo taraması — salt-okunur. Bir .md dosyasındaki TÜM tabloları gezer; her satırda
// kaçışsız dikey çizgileri, kod aralığı (backtick) içindeki kaçışsız çizgileri ve hücre sayısını
// ölçer. Kod aralığındaki kaçışsız `|` satırı böler, fazla hücre görüntüde DÜŞER (içerik kaybı).
// Fable'ın aracıdır, proje kodu değildir. §19'a satır yazan her commit'ten önce koşulur.
//
// Kullanım (depo kökünden):
//   node .claude/araclar/tablo-tara.js                 → teknik-mimari.md
//   node .claude/araclar/tablo-tara.js <dosya.md>
// Çıkış kodu: 0 = içerik kaybı riski yok, 1 = FAZLA hücreli ya da kod aralığında kaçışsız çizgili satır var.
const fs = require("fs")
const path = require("path")
const dosya = process.argv[2] || path.join(__dirname, "..", "..", "teknik-mimari.md")
const L = fs.readFileSync(dosya, "utf8").split(/\r?\n/)
const s19 = L.findIndex((l) => /^## 19\. /.test(l))
const s20 = L.findIndex((l) => /^## 20\. /.test(l))

function olc(l) {
  const cizgi = [] // kaçışsız çizgi konumları
  const kodIci = [] // bunlardan kod aralığı içinde olanlar
  let kod = false
  for (let k = 0; k < l.length; k++) {
    const c = l[k]
    if (c === "`") { kod = !kod; continue }
    if (c === "|" && l[k - 1] !== "\\") { cizgi.push(k); if (kod) kodIci.push(k) }
  }
  const t = l.trimEnd()
  const bas = t.startsWith("|"), son = t.endsWith("|") && t[t.length - 2] !== "\\"
  const hucre = cizgi.length + 1 - (bas ? 1 : 0) - (son ? 1 : 0)
  return { cizgi, kodIci, hucre, son }
}

let i = 0
const rapor = { s19: { fazla: [], eksik: [], kodIci: [] }, diger: { fazla: [], eksik: [], kodIci: [] } }
let tabloSayisi = 0
let satirSayisi = 0
while (i < L.length) {
  if (L[i].startsWith("|") && i + 1 < L.length && /^:?-{3,}/.test(L[i + 1].replace(/^\|/, "").trim())) {
    tabloSayisi++
    const baslik = olc(L[i]).hucre
    let j = i + 2
    while (j < L.length && L[j].startsWith("|")) {
      satirSayisi++
      const m = olc(L[j])
      const bolge = s19 >= 0 && j > s19 && (s20 < 0 || j < s20) ? rapor.s19 : rapor.diger
      if (m.hucre > baslik) bolge.fazla.push({ satir: j + 1, hucre: m.hucre, baslik, kodIci: m.kodIci.length })
      else if (m.hucre < baslik) bolge.eksik.push({ satir: j + 1, hucre: m.hucre, baslik, son: m.son })
      if (m.kodIci.length && m.hucre <= baslik) bolge.kodIci.push({ satir: j + 1, hucre: m.hucre, baslik, kodIci: m.kodIci.length })
      j++
    }
    i = j
  } else i++
}
console.log(path.basename(dosya) + " — tablo: " + tabloSayisi + ", satır: " + satirSayisi + (s19 >= 0 ? " | §19: satır " + (s19 + 1) + "–" + (s20 >= 0 ? s20 : L.length) : ""))
let riskli = 0
for (const [ad, b] of Object.entries(rapor)) {
  riskli += b.fazla.length + b.kodIci.length
  console.log("\n== " + (ad === "s19" ? "§19" : "§19 DIŞI") + " ==")
  console.log("FAZLA hücre (içerik kaybı riski): " + b.fazla.length + (b.fazla.length ? " → " + b.fazla.map((x) => x.satir + "(" + x.hucre + "/" + x.baslik + ", kodİçi " + x.kodIci + ")").join(", ") : ""))
  console.log("EKSİK hücre (görüntü bozulmaz): " + b.eksik.length + (b.eksik.length ? " → " + b.eksik.map((x) => x.satir + "(" + x.hucre + "/" + x.baslik + (x.son ? "" : ", son çizgi yok") + ")").join(", ") : ""))
  console.log("Hücre sayısı taşmıyor ama kod aralığında kaçışsız çizgi var: " + b.kodIci.length + (b.kodIci.length ? " → " + b.kodIci.map((x) => x.satir + "(" + x.hucre + "/" + x.baslik + ", kodİçi " + x.kodIci + ")").join(", ") : ""))
}
process.exit(riskli ? 1 : 0)
