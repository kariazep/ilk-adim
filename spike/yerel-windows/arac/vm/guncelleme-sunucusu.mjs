// Yerel güncelleme sunucusu (D5a-B; D5b-0 ile YALNIZ 127.0.0.1): electron-updater'ın generic sağlayıcısı için salt okuma statik HTTP.
//
//   node arac/vm/guncelleme-sunucusu.mjs [--port 54490] [--kok <dizin>]
//
// Kök varsayılan olarak <deneme klasörü>/dist-kurulum/guncelleme'dir (latest.yml + 0.1.1 kurucusu + .blockmap
// dosyaları + 0.1.0 .blockmap). --kok göreli verilirse process.cwd()'ye göre çözülür (depo kökünden
// spike/yerel-windows/dist-kurulum/guncelleme verilebilir).
//
// Yöntemler yalnız GET ve HEAD. Her yanıtta Accept-Ranges: bytes; electron-updater ayrımsal (blockmap) indirmede
// Range ister. Tek aralık desteklenir: bytes=a-b, bytes=a-, bytes=-n -> 206 + Content-Range; karşılanamayan ya da çoklu
// aralık -> 416. Yol kaçışı (..) ve kök dışı yollar 404 alır. MIME: .yml text/yaml, .exe ve .blockmap application/octet-stream.
//
// Dinleme: YALNIZ 127.0.0.1. Tüm arayüzlerde (0.0.0.0) ve ana makinenin ağ adreslerinde dinleme HİÇBİR koşulda yapılmaz:
// bu makinede Public güvenlik duvarı profili açık ve dinleme bildirimi etkindir, 127.0.0.1 dışındaki dinleme izin
// iletişim kutusu açar. Kurucuların gömülü besleme adresi de 127.0.0.1:54490'dır. D5b'de güncelleme dosyalarını sanal
// makinenin İÇİNDE arac/vm/misafir-guncelleme-sunucusu.ps1 aynı adresten sunar; bu sunucu yalnız ana makine sınamasıdır.
// Bilinmeyen her argüman açık hata ve çıkış 1 verir.
//
// Günlük: veri/guncelleme-sunucusu.log (zaman, yöntem, yol, durum, bayt). Hazır olunca stdout'a
//   GUNCELLEME_SUNUCUSU_OK port=<p> kok=<kök> adresler=127.0.0.1
// SIGINT / SIGBREAK / SIGTERM ile kapanır. İçe aktarmak yan etki üretmez.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';

const DENEME_KOKU = path.join(import.meta.dirname, '..', '..');
const VARSAYILAN_PORT = 54490;
const VARSAYILAN_KOK = path.join(DENEME_KOKU, 'dist-kurulum', 'guncelleme');
const GUNLUK_YOLU = path.join(DENEME_KOKU, 'veri', 'guncelleme-sunucusu.log');
const YEREL_ADRES = '127.0.0.1';

const MIME = Object.freeze({
  '.yml': 'text/yaml; charset=utf-8',
  '.exe': 'application/octet-stream',
  '.blockmap': 'application/octet-stream',
});

function argumanlariOku(argumanlar) {
  const sonuc = { port: VARSAYILAN_PORT, kok: VARSAYILAN_KOK };
  for (let i = 0; i < argumanlar.length; i += 1) {
    const arguman = argumanlar[i];
    if (arguman === '--port') {
      i += 1;
      sonuc.port = Number.parseInt(argumanlar[i] ?? '', 10);
      if (!Number.isInteger(sonuc.port) || sonuc.port < 1 || sonuc.port > 65535) throw new Error('--port 1-65535 arası tam sayı olmalı');
    } else if (arguman === '--kok') {
      i += 1;
      if (!argumanlar[i]) throw new Error('--kok bir dizin ister');
      sonuc.kok = path.resolve(process.cwd(), argumanlar[i]);
    } else {
      throw new Error(`bilinmeyen argüman: ${arguman}`);
    }
  }
  return sonuc;
}

// 'bytes=a-b' | 'bytes=a-' | 'bytes=-n' -> { baslangic, bitis } (bitis dahil); karşılanamazsa ya da çoklu aralıksa null.
function aralikCoz(baslik, boyut) {
  const eslesme = /^bytes=(\d*)-(\d*)$/.exec(String(baslik).trim());
  if (eslesme === null) return null;
  const [, a, b] = eslesme;
  if (a === '' && b === '') return null;
  let baslangic;
  let bitis;
  if (a === '') {
    const son = Number(b);
    if (son === 0) return null;
    baslangic = Math.max(0, boyut - son);
    bitis = boyut - 1;
  } else {
    baslangic = Number(a);
    bitis = b === '' ? boyut - 1 : Math.min(Number(b), boyut - 1);
  }
  if (baslangic >= boyut || baslangic > bitis) return null;
  return { baslangic, bitis };
}

function sunucuOlustur({ kok, gunluk }) {
  const kayit = (yontem, yol, durum, bayt) => {
    gunluk.write(`${new Date().toISOString()} ${yontem} ${yol.replace(/[^\x21-\x7e]/g, '?').slice(0, 200)} ${durum} ${bayt}\n`);
  };
  return http.createServer((istek, yanit) => {
    const yontem = istek.method ?? '-';
    const ham = typeof istek.url === 'string' ? istek.url : '/';
    const yol = ham.split('?')[0];
    const bitir = (durum, basliklar, govde) => {
      yanit.writeHead(durum, basliklar);
      yanit.end(govde);
      kayit(yontem, yol, durum, 0);
    };

    if (yontem !== 'GET' && yontem !== 'HEAD') {
      bitir(405, { Allow: 'GET, HEAD', 'content-length': '0' });
      return;
    }
    let cozulmus;
    try {
      cozulmus = decodeURIComponent(yol);
    } catch {
      bitir(400, { 'content-length': '0' });
      return;
    }
    if (cozulmus.includes('\0')) {
      bitir(400, { 'content-length': '0' });
      return;
    }
    const hedef = path.normalize(path.join(kok, cozulmus));
    if (hedef !== kok && !hedef.startsWith(kok + path.sep)) {
      bitir(404, { 'content-length': '0' });
      return;
    }
    let bilgi;
    try {
      bilgi = fs.statSync(hedef);
    } catch {
      bilgi = null;
    }
    if (bilgi === null || !bilgi.isFile()) {
      bitir(404, { 'content-length': '0' });
      return;
    }

    const temel = {
      'content-type': MIME[path.extname(hedef).toLowerCase()] ?? 'application/octet-stream',
      'accept-ranges': 'bytes',
      'cache-control': 'no-store',
    };
    const aralikBasligi = istek.headers.range;
    let durum = 200;
    let baslangic = 0;
    let bitis = bilgi.size - 1;
    const basliklar = { ...temel };
    if (typeof aralikBasligi === 'string') {
      const aralik = aralikCoz(aralikBasligi, bilgi.size);
      if (aralik === null) {
        bitir(416, { 'content-range': `bytes */${bilgi.size}`, 'content-length': '0' });
        return;
      }
      durum = 206;
      baslangic = aralik.baslangic;
      bitis = aralik.bitis;
      basliklar['content-range'] = `bytes ${baslangic}-${bitis}/${bilgi.size}`;
    }
    const uzunluk = bilgi.size === 0 ? 0 : bitis - baslangic + 1;
    basliklar['content-length'] = String(uzunluk);
    yanit.writeHead(durum, basliklar);
    if (yontem === 'HEAD' || uzunluk === 0) {
      yanit.end();
      kayit(yontem, yol, durum, 0);
      return;
    }
    const akis = fs.createReadStream(hedef, { start: baslangic, end: bitis });
    akis.once('error', () => yanit.destroy());
    yanit.once('close', () => {
      akis.destroy();
      kayit(yontem, yol, durum, uzunluk);
    });
    akis.pipe(yanit);
  });
}

async function main(argumanlar) {
  const ayar = argumanlariOku(argumanlar);
  if (!fs.existsSync(ayar.kok) || !fs.statSync(ayar.kok).isDirectory()) {
    console.error(`GUNCELLEME_SUNUCUSU_HATA kök dizin yok: ${ayar.kok}`);
    return 1;
  }
  const adresler = [YEREL_ADRES];

  fs.mkdirSync(path.dirname(GUNLUK_YOLU), { recursive: true });
  const gunluk = fs.createWriteStream(GUNLUK_YOLU, { flags: 'a' });
  gunluk.on('error', () => {});
  const sunucular = adresler.map(() => sunucuOlustur({ kok: ayar.kok, gunluk }));
  const kapat = async () => {
    await Promise.all(
      sunucular.map(
        (sunucu) =>
          new Promise((coz) => {
            sunucu.close(() => coz());
            sunucu.closeAllConnections();
          }),
      ),
    );
    await new Promise((coz) => {
      gunluk.end(`# ${new Date().toISOString()} sunucu durdu\n`, coz);
    });
  };

  try {
    await Promise.all(
      sunucular.map(
        (sunucu, i) =>
          new Promise((coz, reddet) => {
            sunucu.once('error', reddet);
            sunucu.listen(ayar.port, adresler[i], () => {
              sunucu.off('error', reddet);
              coz();
            });
          }),
      ),
    );
  } catch (hata) {
    await kapat();
    console.error(`GUNCELLEME_SUNUCUSU_HATA dinlenemedi (${hata.code ?? hata.message})`);
    return 1;
  }
  gunluk.write(`# ${new Date().toISOString()} sunucu basladi port=${ayar.port} kok=${ayar.kok} adresler=${adresler.join(',')}\n`);
  for (const sinyal of ['SIGINT', 'SIGBREAK', 'SIGTERM']) {
    process.once(sinyal, () => {
      kapat().finally(() => process.exit(0));
    });
  }
  console.log(`GUNCELLEME_SUNUCUSU_OK port=${ayar.port} kok=${ayar.kok} adresler=${adresler.join(',')}`);
  return 0;
}

main(process.argv.slice(2)).then(
  (kod) => {
    if (kod !== 0) process.exitCode = kod;
  },
  (hata) => {
    console.error(`GUNCELLEME_SUNUCUSU_HATA ${hata.message}`);
    process.exitCode = 1;
  },
);
