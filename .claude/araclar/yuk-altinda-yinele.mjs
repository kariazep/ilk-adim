// Lider aracı (Y9-1, 2026-12-23): bir vitest hedefini işlemci yükü altında N tur koşar; her turun çıkışını ve süresini
// yazar. Zamanlamaya bağlı düşüşleri ölçmek ve bir düzeltmenin kararlılığını göstermek içindir.
//
//   apps/desktop içinde:
//   node ../../.claude/araclar/yuk-altinda-yinele.mjs --tur <N> --yuk <K> --cikti <klasör> -- <vitest argümanları>
//   örnek: node ../../.claude/araclar/yuk-altinda-yinele.mjs --tur 20 --yuk 16 --cikti C:\gecici\y91 -- tests/yedek-yonetici.test.ts
//
// Yük: K iş parçacığı boş döngüde döner (yalnız işlemci; disk ve ağ yok); turlar bitince durur. --yuk 0 yüksüz koşar.
// Her tur: `node node_modules/vitest/vitest.mjs run <argümanlar>` (kabuk yok; argümanlar olduğu gibi gider). Turun
// çıktısı <klasör>/tur-<n>.log dosyasına yazılır; ekrana yalnız özet satırı gider. Turlar düşse de N tur tamamlanır.
// <klasör> depo dışında, yalnız ASCII harfli bir yol olmalıdır.
//
// Çıktı: her tur için `TUR <n> cikis=<kod> sureSn=<saniye>`; son satır `YINELEME tur=<N> dusen=<D> yuk=<K>`.
// Çıkış kodu: 0 (düşen 0) · 1 (en az bir tur düştü) · 2 (argüman ya da ortam hatası; son satır `YINELEME_HATA <neden>`).
//
// Uyarı (ölçüldü, 2026-12-23, 16 mantıksal işlemcili geliştirme bilgisayarı): yük, işlemci sayısının iki katına
// çıkınca (32) arka uç testleri kendi süre sınırına takılır ve geride çalışan PostgreSQL bırakır. Yük işlemci sayısını
// aşmamalıdır; koşudan sonra `postgres.exe`, `postgrest.exe` ve `ilkadim-nobetci.exe` süreçlerinin kalmadığı ölçülür.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { Worker } from 'node:worker_threads';

function hata(neden) {
  console.log(`YINELEME_HATA ${neden}`);
  process.exit(2);
}

const ham = process.argv.slice(2);
const ayrac = ham.indexOf('--');
if (ayrac === -1) hata('ayrac-yok');
const secenek = ham.slice(0, ayrac);
const hedef = ham.slice(ayrac + 1);
if (hedef.length === 0) hata('hedef-yok');

function deger(ad) {
  const sira = secenek.indexOf(ad);
  return sira === -1 ? undefined : secenek[sira + 1];
}
const tur = Number(deger('--tur'));
const yuk = Number(deger('--yuk'));
const cikti = deger('--cikti');
if (!Number.isInteger(tur) || tur < 1 || tur > 200) hata('tur');
if (!Number.isInteger(yuk) || yuk < 0 || yuk > 256) hata('yuk');
if (cikti === undefined || cikti === '') hata('cikti');

const vitest = path.resolve('node_modules', 'vitest', 'vitest.mjs');
if (!fs.existsSync(vitest)) hata('vitest-yok');
fs.mkdirSync(cikti, { recursive: true });

const isciler = [];
for (let i = 0; i < yuk; i += 1) isciler.push(new Worker('for (;;) {}', { eval: true }));

function birTur(n) {
  return new Promise((coz) => {
    const baslangic = Date.now();
    const gunluk = fs.createWriteStream(path.join(cikti, `tur-${n}.log`));
    const surec = spawn(process.execPath, [vitest, 'run', ...hedef], { stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
    surec.stdout.pipe(gunluk, { end: false });
    surec.stderr.pipe(gunluk, { end: false });
    surec.on('close', (kod) => {
      gunluk.end(() => coz({ kod: kod ?? -1, sureSn: Math.round((Date.now() - baslangic) / 1000) }));
    });
    surec.on('error', () => {
      gunluk.end(() => coz({ kod: -1, sureSn: Math.round((Date.now() - baslangic) / 1000) }));
    });
  });
}

let dusen = 0;
for (let n = 1; n <= tur; n += 1) {
  const sonuc = await birTur(n);
  if (sonuc.kod !== 0) dusen += 1;
  console.log(`TUR ${n} cikis=${sonuc.kod} sureSn=${sonuc.sureSn}`);
}
await Promise.all(isciler.map((i) => i.terminate()));
console.log(`YINELEME tur=${tur} dusen=${dusen} yuk=${yuk}`);
process.exit(dusen === 0 ? 0 : 1);
