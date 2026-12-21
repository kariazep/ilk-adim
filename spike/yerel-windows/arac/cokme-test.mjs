// Çökme kurtarma denemesi (D4b-B, deneme kapısı DK-9): gömülü PostgreSQL yazma yükü altında
// çökertildiğinde WAL kurtarmasıyla tutarlı açılıyor mu, onaylanmış (commit edilmiş) hiçbir satır
// kaybolmuyor mu ve veri yapıları sağlam mı (pg_amcheck) ölçülür.
//
//   node arac/cokme-test.mjs [--hedef ayri|ana] [--koru]
//
//   --hedef ayri  (varsayılan) veri/pg-cokme/ altında AYRI bir deneme kümesi kurulur
//                 (127.0.0.1:54431). Ana küme (veri/pg, 54401) ve onun PostgREST / ağ geçidi
//                 süreçleri etkilenmez: ana kümede yalnız pg_ctl durumu ve salt-okuma bir sayım
//                 sorgusu koşar (başta ve sonda; "dokunulmadı" kanıtı).
//   --hedef ana   ANA KÜMEYİ çökertir. YALNIZ Fable koşar (ayrı küme kanıtından sonra); ağ geçidi ve
//                 PostgREST bağlantılarını sonradan toparlamak onun işidir. Ana kümede yalnız
//                 deneme_ önekli tablo kullanılır; sonda o tablo (ve araç kurduysa amcheck
//                 uzantısı) kaldırılır, küme SİLİNMEZ.
//   --koru        deneme kümesini sonda silmez (durdurulur, klasör kalır).
//
// Senaryolar (aynı kümede arka arkaya, her biri kendi önekli satırlarını sayar):
//   immediate  yazıcı (tek psql alt süreci; stdin'e autocommit INSERT akışı) 100 onayı (stdout'ta
//              INSERT 0 1) geçince pg_ctl -m immediate ile sunucu çökertilir. Denetim noktası
//              yazılmaz: yeniden başlarken WAL kurtarması gerekir. Yazıcı çökme anında boşta
//              kalmaz (borudaki onaylanmamış ifadeler sınırlıdır ama doludur); psql akışın
//              ORTASINDA bağlantıyı yitirip hatayla biter. psql hatasız (0) bitmişse çökertme
//              boştaki yazıcıya denk gelmiştir ve senaryo geçersiz sayılıp hata verilir.
//   kill       yazıcı yeniden; 100 onayda postmaster süreci process.kill ile öldürülür (Windows'ta
//              TerminateProcess). postmaster.pid bayat kalır; taskkill KULLANILMAZ. Windows'ta
//              postmaster ölünce çocuk postgres.exe süreçleri kendileri çıkar (ölçüldü: arka uç
//              kuyruktaki ifadelerin tamamını onaylar, boşta kalınca postmaster ölümünü fark edip
//              çıkar); kalan çocuk varken yeni postmaster "pre-existing shared memory block is still
//              in use" ile başlamaz. Bu yüzden yeniden başlatmadan önce çocukların çıkması 15 sn
//              beklenir; hâlâ duranlar YALNIZ öldürülen çökme postmaster'ının çocukları
//              (ParentProcessId eşleşir, ad postgres.exe, öldürmeden ÖNCE yaratılmış) ise kapatılır.
//              Ayrıca bayat postmaster.pid "ready" durum satırını taşıdığından pg_ctl start -w yeni
//              postmaster hazır olmadan dönebilir (ölçüldü); hazırlık ilk başarılı sorguyla doğrulanır
//              ve kurtarma süresi (kurtarmaMs) bu ilk başarılı sorguya dek ölçülür.
// Her senaryoda: sunucu yeniden başlatılır (kurtarmaMs), günlükte "database system was interrupted"
// ve "redo starts at" / "redo done at" aranır (yalnız o senaryonun başladığı bayttan sonrası),
// onaylanan satır sayısı (commitEdilen) <= tabloda sayılan (sayilan) <= gönderilen olmalıdır.
// Sonra vacuum analyze ve pg_amcheck (yığın + btree) koşulur.
//
// Güvenlik: ayrı hedefte process.kill ve pg_ctl -m immediate YALNIZ deneme kümesine gider. Öldürülecek
// pid, ana kümenin postmaster pid'iyle karşılaştırılır ve süreç adının postgres.exe olduğu doğrulanır.
// Ana kümenin süreçleri ayrı hedefte hiçbir koşulda hedef alınmaz. Gizli değerler hiçbir çıktıya
// yazılmaz; PGPASSWORD yalnız alt süreç ortamındadır; psql'e SQL yalnız stdin'den verilir.
//
// Çıktı: olcum/d4-cokme.json ve stdout'ta son satır
//   COKME_OK immediate=<0|1> kill=<0|1> kayit=<sayilan>/<gonderilen> redo=<0|1> pidKalinti=<0|1> amcheck=<0|1>
// Çıkış kodu: 0 = iki senaryo tutarlı, redo ve amcheck tamam, vacuum hatasız, ana küme dokunulmamış,
// temizlik tamam; 1 = aksi ya da ölümcül hata; 2 = kullanım hatası.
import { execFile, spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { olcumYaz } from './olcum.mjs';
import {
  BIN,
  HOST,
  KULLANICI,
  KUME,
  PG_CTL_GUNLUGU,
  PORT,
  SUNUCU_GUNLUGU,
  VERI,
  VERITABANI,
  anaKumeMi,
  calistir,
  kisitliOrtam,
  kumeKur,
  parolaOku,
  pgCtlDurumu,
  postmasterPid,
  psqlKos,
  sunucuBaslat,
  sunucuDurdur,
  sunucuyuCokert,
} from './pg-ortak.mjs';
import { cikisBekle, portAcikMi, surecAdi, surecCanliMi, uyku } from './postgrest.mjs';

const KOK = path.join(import.meta.dirname, '..');
const OLCUM_ADI = 'd4-cokme.json';
const OLCUM_YOLU = path.join(KOK, 'olcum', OLCUM_ADI);

const COKME_KLASORU = path.join(VERI, 'pg-cokme');
const AYRI_PORT = 54431;
const TABLO = 'deneme_yazma';
const ESIK_COMMIT = 100;
// Yazıcı çökertme anında BOŞTA kalmamalı: onaylanmamış en çok BEKLEYEN_TAVAN ifade psql'in stdin
// borusunda bekletilir (bu boyut Windows boru tamponuna sığar: pg_ctl çağrısı olay döngüsünü
// bloke etse de psql yarım kalan bir akışı yürütmeye devam eder).
const YAZMA_PARTISI = 40;
const YAZMA_ARALIGI_MS = 2;
const BEKLEYEN_TAVAN = 800;
const GONDERILEN_TAVAN = 200000;
const YAZICI_ZAMAN_ASIMI_MS = 60000;
const YAZICI_KAPANIS_MS = 20000;
const PORT_BEKLEME_MS = 60000;
const YETIM_BEKLEME_MS = 15000;
const BASLATMA_DENEMESI = 3;
const SORGU_ZAMAN_ASIMI_MS = 120000;
const AMCHECK_ZAMAN_ASIMI_MS = 180000;
const POWERSHELL_ZAMAN_ASIMI_MS = 20000;

// G5 sayım sorgusu: ana küme tohum verisinin parmak izi.
const SAYIM_SQL =
  "select (select count(*) from public.children)||' '||(select count(*) from public.invoices)||' '||(select count(*) from public.classes)||' '||(select count(*) from auth.users)||' '||(select count(*) from public.announcement_templates)";

const POWERSHELL = path.join(
  process.env.SystemRoot ?? 'C:\\Windows',
  'System32',
  'WindowsPowerShell',
  'v1.0',
  'powershell.exe',
);

// Günlük özeti için aranan satırlar (öncelik sırası); özet en çok 6 satırdır.
const OZET_DESENLERI = [
  { desen: /received immediate shutdown request/, son: false },
  { desen: /database system was interrupted/, son: false },
  { desen: /not properly shut down; automatic recovery in progress/, son: false },
  { desen: /redo starts at/, son: false },
  { desen: /redo done at/, son: false },
  { desen: /database system is ready to accept connections/, son: true },
];

const ATIF_DESENI = /\.(mjs|cjs|js|ts|tsx|sql|md|json|html)(?::| satır )\d+/g;

// --- metin yardımcıları ---------------------------------------------------------------------

let gizliDeger = null;
try {
  const deger = parolaOku();
  if (deger.length >= 8) gizliDeger = deger;
} catch {
  // parola dosyası yoksa maskelenecek değer de yoktur
}

// Tek satır, gizli değersiz, satır atıfsız, en çok sinir karakter.
function temizMetin(deger, sinir = 240) {
  let metin = String(deger).replace(/\s+/g, ' ').trim();
  if (gizliDeger !== null) metin = metin.split(gizliDeger).join('***');
  for (;;) {
    const onceki = metin;
    metin = metin.replace(ATIF_DESENI, '.$1');
    if (metin === onceki) break;
  }
  return metin.slice(0, sinir);
}

// Sunucu günlüğü satırı: ASCII dışı baytlar (ANSI kod sayfasında yazılan yollar) '?' olur, zaman
// damgası ve süreç numarası öneki atılır.
function gunlukSatiri(satir) {
  const ascii = satir.replace(/[^\x20-\x7e]/g, '?');
  const onek = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}(?:\.\d+)? \S+ \[\d+\] /;
  return temizMetin(ascii.replace(onek, ''), 220);
}

function adim(ad, bilgi = '') {
  console.log(`COKME_ADIM ${ad}${bilgi === '' ? '' : ` ${bilgi}`}`);
}

function dosyaBoyutu(yol) {
  try {
    return fs.statSync(yol).size;
  } catch {
    return 0;
  }
}

async function bekle(kosul, ms, aralikMs = 25) {
  const son = Date.now() + ms;
  for (;;) {
    if (kosul()) return true;
    if (Date.now() >= son) return false;
    await uyku(aralikMs);
  }
}

// --- hedef -----------------------------------------------------------------------------------

function hedefCoz(ad) {
  if (ad === 'ana') {
    return {
      ad,
      ana: true,
      kume: KUME,
      port: PORT,
      bin: BIN,
      gunluk: SUNUCU_GUNLUGU,
      pgCtlGunlugu: PG_CTL_GUNLUGU,
    };
  }
  return {
    ad,
    ana: false,
    kume: path.join(COKME_KLASORU, 'kume'),
    port: AYRI_PORT,
    bin: BIN,
    gunluk: path.join(COKME_KLASORU, 'sunucu.log'),
    pgCtlGunlugu: path.join(COKME_KLASORU, 'pg_ctl.log'),
  };
}

// Hedef kümede sorgu: sonuç kırpılmış metin; çıkış kodu 0 değilse hata.
function sorgu(h, sql) {
  const sonuc = psqlKos({ sql, port: h.port, bin: h.bin, zamanAsimiMs: SORGU_ZAMAN_ASIMI_MS });
  if (sonuc.status !== 0) {
    throw new Error(`sorgu başarısız (çıkış ${sonuc.status}): ${temizMetin(sonuc.stderr, 160)}`);
  }
  return sonuc.stdout.trim();
}

// Ana kümede YALNIZ pg_ctl durumu ve salt-okuma sayım sorgusu.
function anaDurumuOku() {
  const status = pgCtlDurumu().status;
  let sayim = null;
  try {
    const sonuc = psqlKos({ sql: SAYIM_SQL });
    if (sonuc.status === 0) sayim = sonuc.stdout.trim();
  } catch {
    sayim = null;
  }
  return { status, sayim, pid: postmasterPid(KUME) };
}

// --- yazıcı (tek psql alt süreci) -----------------------------------------------------------

let aktifYazici = null;

function yaziciBaslat(h, onek) {
  const cocuk = spawn(
    path.join(h.bin, 'psql.exe'),
    ['-h', HOST, '-p', String(h.port), '-U', KULLANICI, '-d', VERITABANI, '-X', '-v', 'ON_ERROR_STOP=1', '-f', '-'],
    {
      env: kisitliOrtam({ PGPASSWORD: parolaOku(), PGCLIENTENCODING: 'UTF8' }),
      windowsHide: true,
      stdio: ['pipe', 'pipe', 'pipe'],
    },
  );
  const y = {
    cocuk,
    onek,
    gonderilen: 0,
    commitEdilen: 0,
    ilkOnayMs: null,
    baslangic: Date.now(),
    cikis: null,
    stderr: '',
    kapali: false,
    zorlaKapatildi: false,
    kapandi: null,
  };
  let kalan = '';
  cocuk.stdout.setEncoding('utf8');
  cocuk.stdout.on('data', (parca) => {
    kalan += parca;
    for (;;) {
      const i = kalan.indexOf('\n');
      if (i < 0) break;
      const satir = kalan.slice(0, i).replace(/\r$/, '');
      kalan = kalan.slice(i + 1);
      if (satir === 'INSERT 0 1') {
        y.commitEdilen += 1;
        if (y.ilkOnayMs === null) y.ilkOnayMs = Date.now() - y.baslangic;
      }
    }
  });
  cocuk.stderr.setEncoding('utf8');
  cocuk.stderr.on('data', (parca) => {
    if (y.stderr.length < 4096) y.stderr += parca;
  });
  // Sunucu çöktüğünde boru kapanır; yazma hatası beklenen bir durumdur.
  cocuk.stdin.on('error', () => {});
  y.kapandi = new Promise((coz) => {
    cocuk.once('close', (kod, sinyal) => {
      y.cikis = { kod, sinyal };
      coz();
    });
    cocuk.once('error', (hata) => {
      y.cikis = { kod: null, sinyal: null, hata: String(hata.code ?? hata.message) };
      coz();
    });
  });
  return y;
}

function yaziciYaz(y, azami = YAZMA_PARTISI) {
  if (y.kapali || y.cocuk.stdin.destroyed || !y.cocuk.stdin.writable) return;
  if (y.gonderilen >= GONDERILEN_TAVAN) return;
  const adet = Math.min(azami, BEKLEYEN_TAVAN - (y.gonderilen - y.commitEdilen));
  if (adet <= 0) return;
  let blok = '';
  for (let i = 0; i < adet; i += 1) {
    y.gonderilen += 1;
    blok += `insert into ${TABLO}(veri) values ('${y.onek}-${y.gonderilen}');\n`;
  }
  y.cocuk.stdin.write(blok);
}

// stdin'i kapatır ve psql'in çıkmasını bekler; çıkmazsa KENDİ alt sürecimiz (psql istemcisi) kapatılır.
// Çıkıştan sonra stdout tümüyle okunmuştur (close olayı), commitEdilen kesindir. Tekrar çağrılabilir.
async function yaziciBitir(y) {
  y.kapali = true;
  try {
    y.cocuk.stdin.end();
  } catch {
    // boru zaten kapalı
  }
  const bitti = await Promise.race([y.kapandi.then(() => true), uyku(YAZICI_KAPANIS_MS).then(() => false)]);
  if (!bitti) {
    y.zorlaKapatildi = true;
    y.cocuk.kill();
    await Promise.race([y.kapandi, uyku(5000)]);
  }
}

process.on('exit', () => {
  if (aktifYazici !== null && aktifYazici.cikis === null) {
    try {
      aktifYazici.cocuk.kill();
    } catch {
      // süreç zaten çıkmış
    }
  }
});

// --- sunucu günlüğü --------------------------------------------------------------------------

// Senaryonun başladığı bayttan sonrasını tarar.
function gunlukTara(h, baslangicBayt) {
  let tampon;
  try {
    tampon = fs.readFileSync(h.gunluk);
  } catch {
    tampon = Buffer.alloc(0);
  }
  const metin = tampon.subarray(Math.min(baslangicBayt, tampon.length)).toString('latin1');
  const satirlar = metin.split(/\r?\n/).filter((s) => s.trim() !== '');
  const kesinti = satirlar.some((s) => /database system was interrupted/.test(s));
  const redo = satirlar.some((s) => /redo starts at/.test(s)) && satirlar.some((s) => /redo done at/.test(s));
  const secilen = [];
  for (const { desen, son } of OZET_DESENLERI) {
    let konum = -1;
    for (let i = 0; i < satirlar.length; i += 1) {
      if (desen.test(satirlar[i])) {
        konum = i;
        if (!son) break;
      }
    }
    if (konum >= 0) secilen.push(konum);
  }
  secilen.sort((a, b) => a - b);
  const ozet = [...new Set(secilen)].slice(0, 6).map((i) => gunlukSatiri(satirlar[i]));
  return { kesinti, redo, ozet };
}

// --- süreç sorguları (PowerShell) -------------------------------------------------------------

function powershellJson(komut) {
  return new Promise((coz) => {
    execFile(
      POWERSHELL,
      ['-NoProfile', '-NonInteractive', '-Command', komut],
      { timeout: POWERSHELL_ZAMAN_ASIMI_MS, windowsHide: true, encoding: 'utf8', maxBuffer: 4 * 1024 * 1024 },
      (hata, cikti) => {
        if (hata) {
          coz({ hata: temizMetin(String(hata.message).split('\n')[0], 160) });
          return;
        }
        const metin = String(cikti).trim();
        if (metin === '') {
          coz({ satirlar: [] });
          return;
        }
        try {
          const ayristirilan = JSON.parse(metin);
          coz({ satirlar: Array.isArray(ayristirilan) ? ayristirilan : [ayristirilan] });
        } catch {
          coz({ hata: 'PowerShell çıktısı ayrıştırılamadı' });
        }
      },
    );
  });
}

// ParentProcessId'si ppid olan postgres.exe süreçleri; yalnız killMs anından ÖNCE yaratılmış olanlar
// (aynı numaranın sonradan başka bir süreçce yeniden kullanılmasına karşı). Windows'ta çocuğun
// ParentProcessId değeri ebeveyn ölse de değişmez.
async function cocukSurecleri(ppid, killMs) {
  const komut =
    `Get-CimInstance Win32_Process -Filter 'ParentProcessId=${ppid}' | Where-Object { $_.Name -eq 'postgres.exe' } | ` +
    `Select-Object ProcessId,ParentProcessId,Name,@{n='OlusturmaMs';e={[int64](([DateTimeOffset]$_.CreationDate).ToUnixTimeMilliseconds())}} | ConvertTo-Json -Compress`;
  const yanit = await powershellJson(komut);
  if (yanit.hata) return { liste: null, hata: yanit.hata };
  const liste = yanit.satirlar
    .filter(
      (s) =>
        Number(s.ParentProcessId) === ppid &&
        String(s.Name).toLowerCase() === 'postgres.exe' &&
        Number(s.OlusturmaMs) <= killMs + 50,
    )
    .map((s) => ({ pid: Number(s.ProcessId), olusturmaMs: Number(s.OlusturmaMs) }));
  return { liste, hata: null };
}

// Öldürülen çökme postmaster'ının çocuklarının çıkmasını YETIM_BEKLEME_MS bekler; hâlâ duranlar
// kapatılır. Ayrı hedefte ana kümenin postmaster'ı hiçbir koşulda ebeveyn olarak kabul edilmez.
async function yetimleriTemizle(h, ppid, killMs) {
  const sonuc = { kapatilan: 0, kalan: 0, hata: null };
  if (!h.ana && (ppid === postmasterPid(KUME) || anaKumeMi(h.kume))) {
    sonuc.hata = 'ana kümenin süreçleri hedef alınamaz';
    return sonuc;
  }
  const son = Date.now() + YETIM_BEKLEME_MS;
  let liste = [];
  for (;;) {
    const yanit = await cocukSurecleri(ppid, killMs);
    if (yanit.hata) {
      sonuc.hata = yanit.hata;
      return sonuc;
    }
    liste = yanit.liste;
    if (liste.length === 0) return sonuc;
    if (Date.now() >= son) break;
    await uyku(500);
  }
  for (const cocuk of liste) {
    try {
      process.kill(cocuk.pid);
      sonuc.kapatilan += 1;
    } catch {
      // süreç bu arada kendiliğinden çıkmış
    }
    await cikisBekle(cocuk.pid, 5000);
  }
  const yeniden = await cocukSurecleri(ppid, killMs);
  sonuc.kalan = yeniden.liste === null ? -1 : yeniden.liste.length;
  return sonuc;
}

// --- çökertme eylemleri ---------------------------------------------------------------------

async function immediateCokert(h) {
  const sonuc = sunucuyuCokert({
    kume: h.kume,
    bin: h.bin,
    pgCtlGunlugu: h.pgCtlGunlugu,
    anaKumeIzni: h.ana,
  });
  return { ms: sonuc.ms, ek: {} };
}

async function killCokert(h, y, durum) {
  if (pgCtlDurumu({ kume: h.kume, bin: h.bin }).status !== 0) {
    throw new Error('kill: sunucu çalışmıyor (pg_ctl status 0 değil)');
  }
  const pid = postmasterPid(h.kume);
  if (pid === null) throw new Error('kill: postmaster.pid okunamadı');
  if (!h.ana) {
    if (anaKumeMi(h.kume)) throw new Error('kill: hedef ana küme; öldürülmedi');
    const anaPid = postmasterPid(KUME);
    if (anaPid !== null && anaPid === pid) throw new Error('kill: pid ana kümenin postmaster pid değeriyle aynı; öldürülmedi');
  }
  const ad = surecAdi(pid);
  if (ad !== 'postgres.exe') {
    throw new Error(`kill: pid ${pid} postgres.exe değil (${ad ?? 'doğrulanamadı'}); öldürülmedi`);
  }
  const killMs = Date.now();
  const bas = performance.now();
  durum.oldurulenPid = pid;
  durum.killMs = killMs;
  process.kill(pid);
  const cikti = await cikisBekle(pid, 5000);
  const ms = Math.round((performance.now() - bas) * 10) / 10;
  if (!cikti) throw new Error(`kill: pid ${pid} 5 sn içinde çıkmadı`);
  const pidKalintisi = fs.existsSync(path.join(h.kume, 'postmaster.pid'));
  adim('kill-oldu', `pid=${pid} ms=${ms} pidKalintisi=${pidKalintisi}`);
  // Yazıcı bu noktada sonlandırılır: ölü postmaster'ın arkasındaki arka uç boşta kalıp kendini kapatsın.
  await yaziciBitir(y);
  const yetim = await yetimleriTemizle(h, pid, killMs);
  durum.yetim = yetim;
  adim('kill-yetim', `kapatilan=${yetim.kapatilan} kalan=${yetim.kalan} hata=${yetim.hata ?? '-'}`);
  return { ms, ek: { pidKalintisi } };
}

// --- yeniden başlatma -----------------------------------------------------------------------

// İlk BAŞARILI sorguya dek en çok ms bekler. erkenDondu: ilk sorgu başarısızsa true (sunucu
// pg_ctl'in hazır dediği anda hâlâ açılıyordu).
async function hazirBekle(h, ms) {
  const son = Date.now() + ms;
  let ilk = null;
  for (;;) {
    let basarili = false;
    try {
      basarili = psqlKos({ sql: 'select 1', port: h.port, bin: h.bin, zamanAsimiMs: 15000 }).status === 0;
    } catch {
      basarili = false;
    }
    if (ilk === null) ilk = basarili;
    if (basarili) return { hazir: true, erkenDondu: ilk === false };
    if (Date.now() >= son) return { hazir: false, erkenDondu: ilk === false };
    await uyku(200);
  }
}

// Sunucuyu yeniden başlatır ve ilk başarılı sorguya dek bekler; ms bu bütünün süresidir (kurtarma
// süresi). Windows'ta sert öldürmeden sonra bayat postmaster.pid eski "ready" durum satırını taşıdığı
// için pg_ctl start -w yeni postmaster hazır olmadan dönebilir; bu yüzden hazırlık sorguyla doğrulanır
// ve erken dönüş ayrıca kaydedilir.
async function yenidenBaslat(h) {
  const hatalar = [];
  for (let deneme = 1; deneme <= BASLATMA_DENEMESI; deneme += 1) {
    const bas = performance.now();
    try {
      const sonuc = sunucuBaslat({
        kume: h.kume,
        port: h.port,
        gunluk: h.gunluk,
        bin: h.bin,
        pgCtlGunlugu: h.pgCtlGunlugu,
      });
      if (sonuc.atlandi) {
        // pg_ctl sunucuyu zaten çalışıyor gördü: çökme gerçekleşmemiş, yeniden başlatma SAYILMAZ.
        hatalar.push(`deneme ${deneme}: sunucu zaten çalışıyor (yeniden başlatma sayılmaz)`);
        return { ms: null, deneme, hatalar, hazir: false, erkenDondu: false };
      }
      const hazir = await hazirBekle(h, PORT_BEKLEME_MS);
      if (!hazir.hazir) {
        hatalar.push(`deneme ${deneme}: pg_ctl döndü ama ${PORT_BEKLEME_MS / 1000} sn içinde sorgu kabul edilmedi`);
        return { ms: null, deneme, hatalar, hazir: false, erkenDondu: hazir.erkenDondu };
      }
      return {
        ms: Math.round(performance.now() - bas),
        pgCtlMs: sonuc.ms,
        deneme,
        hatalar,
        hazir: true,
        erkenDondu: hazir.erkenDondu,
      };
    } catch (hata) {
      hatalar.push(`deneme ${deneme}: ${temizMetin(hata.message, 200)}`);
      if (deneme < BASLATMA_DENEMESI) await uyku(2000);
    }
  }
  return { ms: null, deneme: BASLATMA_DENEMESI, hatalar, hazir: false, erkenDondu: false };
}

// --- senaryo --------------------------------------------------------------------------------

function bosSenaryo() {
  return {
    gonderilen: 0,
    commitEdilen: 0,
    sayilan: null,
    tutarli: false,
    cokertmeMs: null,
    kurtarmaMs: null,
    kesintiSatiri: false,
    redoSatiri: false,
    gunlukOzeti: [],
  };
}

// s nesnesi adım adım doldurulur: senaryo ortada düşse bile o ana dek ölçülenler JSON'a yazılır.
async function senaryoKos(h, ad, s, cokertEylemi, durum) {
  const pencereBaslangici = dosyaBoyutu(h.gunluk);
  const y = yaziciBaslat(h, ad);
  aktifYazici = y;
  const zamanlayici = setInterval(() => yaziciYaz(y), YAZMA_ARALIGI_MS);
  try {
    const bitti = await bekle(() => y.commitEdilen >= ESIK_COMMIT || y.cikis !== null, YAZICI_ZAMAN_ASIMI_MS);
    if (y.commitEdilen < ESIK_COMMIT) {
      throw new Error(
        `${ad}: yazıcı ${ESIK_COMMIT} onaya ulaşmadan ${bitti ? 'çıktı' : 'zaman aşımına uğradı'} ` +
          `(onay ${y.commitEdilen}, psql çıkış ${y.cikis?.kod ?? '-'}: ${temizMetin(y.stderr, 160)})`,
      );
    }
    adim(`${ad}-yazici`, `onay=${y.commitEdilen} gonderilen=${y.gonderilen} ilkOnayMs=${y.ilkOnayMs}`);
    const cokme = await cokertEylemi(h, y, durum);
    s.cokertmeMs = cokme.ms;
    Object.assign(s, cokme.ek);
  } finally {
    clearInterval(zamanlayici);
    await yaziciBitir(y);
    aktifYazici = null;
  }
  s.gonderilen = y.gonderilen;
  s.commitEdilen = y.commitEdilen;
  adim(
    `${ad}-yazici-bitti`,
    `onay=${y.commitEdilen} gonderilen=${y.gonderilen} psqlCikis=${y.cikis?.kod ?? '-'} zorla=${y.zorlaKapatildi}`,
  );
  // immediate: sunucu psql akışının ORTASINDA çökertilmiş olmalı; psql hatasız (0) bitmişse yazıcı
  // çökme anında boştaydı ve senaryo yük altında kurtarmayı kanıtlamaz.
  if (ad === 'immediate' && y.cikis?.kod === 0) {
    throw new Error('immediate: çökertme yazıcı boştayken gerçekleşti (psql çıkış 0); senaryo geçersiz');
  }

  const durumKodu = pgCtlDurumu({ kume: h.kume, bin: h.bin }).status;
  if (durumKodu !== 3) throw new Error(`${ad}: çökmeden sonra pg_ctl status ${durumKodu} (3 beklenirdi)`);

  const baslatma = await yenidenBaslat(h);
  const acik = baslatma.ms !== null && (await portAcikMi(h.port));
  s.kurtarmaMs = baslatma.ms;
  if (ad === 'kill') s.yenidenBaslatildi = baslatma.ms !== null && acik;
  if (baslatma.erkenDondu) durum.pgCtlErkenDondu = true;
  adim(
    `${ad}-yeniden`,
    `kurtarmaMs=${baslatma.ms} pgCtlMs=${baslatma.pgCtlMs ?? '-'} deneme=${baslatma.deneme} ` +
      `erkenDondu=${baslatma.erkenDondu} portAcik=${acik}`,
  );
  if (baslatma.ms === null || !acik) {
    throw new Error(`${ad}: sunucu yeniden başlatılamadı (${baslatma.hatalar.join(' | ')})`);
  }

  const gunluk = gunlukTara(h, pencereBaslangici);
  s.kesintiSatiri = gunluk.kesinti;
  s.redoSatiri = gunluk.redo;
  s.gunlukOzeti = gunluk.ozet;

  s.sayilan = Number(sorgu(h, `select count(*) from ${TABLO} where veri like '${ad}-%'`));
  s.tutarli = s.commitEdilen <= s.sayilan && s.sayilan <= s.gonderilen;
  const bosluk = Number(
    sorgu(
      h,
      `select coalesce(max(substring(veri from '[0-9]+$')::int), 0) - count(*) from ${TABLO} where veri like '${ad}-%'`,
    ),
  );
  adim(
    `${ad}-sayim`,
    `onay=${s.commitEdilen} sayilan=${s.sayilan} gonderilen=${s.gonderilen} ` +
      `fark=${s.sayilan - s.commitEdilen} bosluk=${bosluk}`,
  );
}

// --- bütünlük --------------------------------------------------------------------------------

function butunlukKos(h, butunluk) {
  const vacuum = psqlKos({ sql: 'vacuum analyze', port: h.port, bin: h.bin, zamanAsimiMs: SORGU_ZAMAN_ASIMI_MS });
  butunluk.vacuumHatasiz = vacuum.status === 0;
  adim('vacuum', `cikis=${vacuum.status}`);

  const sonuc = calistir(
    path.join(h.bin, 'pg_amcheck.exe'),
    ['-h', HOST, '-p', String(h.port), '-U', KULLANICI, '-d', VERITABANI, '--no-password', '--verbose'],
    { ortam: { PGPASSWORD: parolaOku() }, zamanAsimiMs: AMCHECK_ZAMAN_ASIMI_MS },
  );
  // Bozulma bulguları stdout'a, --verbose ilerleme satırları stderr'e yazılır.
  const bulgu = sonuc.stdout.split(/\r?\n/).filter((s) => s.trim() !== '').length;
  const ilerleme = sonuc.stderr.split(/\r?\n/).filter((s) => /checking (heap table|btree index)/.test(s));
  const tabloDenetlendi = ilerleme.some((s) => s.includes(`public.${TABLO}"`) && /heap table/.test(s));
  const indeksDenetlendi = ilerleme.some((s) => s.includes(`public.${TABLO}_pkey"`) && /btree index/.test(s));
  butunluk.amcheckHatasiz = sonuc.status === 0 && bulgu === 0;
  butunluk.amcheckOzeti = temizMetin(
    `çıkış ${sonuc.status}; ${ilerleme.length} ilişki denetlendi (${TABLO} yığın: ${tabloDenetlendi}, ` +
      `birincil anahtar btree: ${indeksDenetlendi}); bozulma bulgusu ${bulgu} satır`,
    240,
  );
  adim('amcheck', butunluk.amcheckOzeti);
}

// --- hazırlık ve temizlik ---------------------------------------------------------------------

async function hazirlik(h, durum) {
  if (h.ana) {
    if (pgCtlDurumu({ kume: h.kume, bin: h.bin }).status !== 0) {
      throw new Error('ana küme çalışmıyor; --hedef ana için önce node arac/pg.mjs start koşulmalı');
    }
    durum.amcheckBizimdi = sorgu(h, "select count(*) from pg_extension where extname = 'amcheck'") === '0';
  } else {
    if (anaKumeMi(h.kume)) throw new Error('ayrı hedefin küme yolu ana kümeyle aynı; durduruldu');
    // Önceki bir koşudan kalmış deneme kümesi varsa (yalnız KENDİ kümemiz) önce durdurulur, sonra silinir.
    if (fs.existsSync(path.join(h.kume, 'PG_VERSION')) && pgCtlDurumu({ kume: h.kume, bin: h.bin }).status === 0) {
      sunucuDurdur({ kume: h.kume, bin: h.bin, pgCtlGunlugu: h.pgCtlGunlugu });
    }
    if (await portAcikMi(h.port)) {
      throw new Error(`${HOST}:${h.port} zaten bağlantı kabul ediyor; deneme kümesi kurulmadı`);
    }
    fs.rmSync(COKME_KLASORU, { recursive: true, force: true, maxRetries: 10, retryDelay: 500 });
    fs.mkdirSync(COKME_KLASORU, { recursive: true });
    durum.kumeKuruldu = true;
    kumeKur({ kume: h.kume, port: h.port, bin: h.bin });
    sunucuBaslat({
      kume: h.kume,
      port: h.port,
      gunluk: h.gunluk,
      bin: h.bin,
      pgCtlGunlugu: h.pgCtlGunlugu,
    });
  }
  sorgu(
    h,
    `drop table if exists ${TABLO}; ` +
      `create table ${TABLO}(id bigserial primary key, t timestamptz default now(), veri text); ` +
      'create extension if not exists amcheck',
  );
  adim('hazir', `hedef=${h.ad} port=${h.port}`);
}

async function temizlikYap(h, secenek, rapor, durum) {
  if (h.ana) {
    // Fable'ın kümesi kapalı bırakılmaz: çalışmıyorsa yeniden başlatılır, sonra deneme artıkları kaldırılır.
    try {
      if (pgCtlDurumu().status !== 0) sunucuBaslat();
      sorgu(h, `drop table if exists ${TABLO}`);
      rapor.temizlik.tabloKaldirildi = true;
      if (durum.amcheckBizimdi) {
        sorgu(h, 'drop extension if exists amcheck');
        rapor.temizlik.uzantiKaldirildi = true;
      }
    } catch (hata) {
      rapor.temizlik.hata = temizMetin(hata.message, 200);
    }
    return;
  }
  if (!durum.kumeKuruldu) return;
  try {
    if (durum.oldurulenPid !== null) await yetimleriTemizle(h, durum.oldurulenPid, durum.killMs);
    if (pgCtlDurumu({ kume: h.kume, bin: h.bin }).status === 0) {
      sunucuDurdur({ kume: h.kume, bin: h.bin, pgCtlGunlugu: h.pgCtlGunlugu });
    }
  } catch (hata) {
    rapor.temizlik.hata = temizMetin(hata.message, 200);
  }
  if (secenek.koru) {
    rapor.temizlik.korundu = true;
    return;
  }
  try {
    fs.rmSync(COKME_KLASORU, { recursive: true, force: true, maxRetries: 10, retryDelay: 500 });
  } catch (hata) {
    rapor.temizlik.hata = temizMetin(hata.message, 200);
  }
  rapor.temizlik.kumeSilindi = !fs.existsSync(COKME_KLASORU);
}

// --- akış -------------------------------------------------------------------------------------

function raporBaslat(h) {
  const yol = h.ana ? 'veri/pg' : path.relative(KOK, h.kume).split(path.sep).join('/');
  return {
    hedef: h.ad,
    kume: { yol, port: h.port },
    senaryolar: {
      immediate: bosSenaryo(),
      kill: { ...bosSenaryo(), pidKalintisi: false, yenidenBaslatildi: false },
    },
    butunluk: { vacuumHatasiz: false, amcheckHatasiz: false, amcheckOzeti: null },
    anaKume: { dokunulmadi: false, sayimOnce: null, sayimSonra: null },
    temizlik: { kumeSilindi: false },
    bayraklar: {},
    hata: null,
    sureMs: null,
  };
}

async function akis(h, rapor, durum) {
  const once = anaDurumuOku();
  rapor.anaKume.sayimOnce = once.sayim;
  durum.anaOnce = once;
  adim('ana-once', `status=${once.status} pid=${once.pid} sayim=${once.sayim}`);

  await hazirlik(h, durum);

  await senaryoKos(h, 'immediate', rapor.senaryolar.immediate, immediateCokert, durum);
  await senaryoKos(h, 'kill', rapor.senaryolar.kill, killCokert, durum);

  butunlukKos(h, rapor.butunluk);
}

function bayraklariHesapla(rapor, secenek, h) {
  const s = rapor.senaryolar;
  const b = {
    immediate: s.immediate.tutarli && s.immediate.kesintiSatiri && s.immediate.redoSatiri,
    kill: s.kill.tutarli && s.kill.yenidenBaslatildi,
    redo: s.immediate.redoSatiri && s.kill.redoSatiri,
    pidKalinti: s.kill.pidKalintisi === true,
    amcheck: rapor.butunluk.amcheckHatasiz,
    vacuum: rapor.butunluk.vacuumHatasiz,
    anaKumeDokunulmadi: rapor.anaKume.dokunulmadi,
  };
  const t = rapor.temizlik;
  b.temizlik = h.ana ? t.tabloKaldirildi === true && t.hata === undefined : secenek.koru ? t.korundu === true : t.kumeSilindi === true;
  b.tamam = b.immediate && b.kill && b.redo && b.amcheck && b.vacuum && b.anaKumeDokunulmadi && b.temizlik && rapor.hata === null;
  return b;
}

function kullanimYaz(neden) {
  console.error(`KULLANIM ${neden}`);
  console.error('Kullanım: node arac/cokme-test.mjs [--hedef ayri|ana] [--koru]');
}

function argumanlariCoz(argv) {
  const secenek = { hedef: 'ayri', koru: false };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--koru') secenek.koru = true;
    else if (a === '--hedef') {
      secenek.hedef = argv[i + 1];
      i += 1;
    } else if (a.startsWith('--hedef=')) secenek.hedef = a.slice('--hedef='.length);
    else return { hata: `bilinmeyen argüman: ${a}` };
  }
  if (secenek.hedef !== 'ayri' && secenek.hedef !== 'ana') {
    return { hata: `--hedef ayri ya da ana olmalı (verilen: ${String(secenek.hedef)})` };
  }
  return { secenek };
}

async function main(argv) {
  const cozum = argumanlariCoz(argv);
  if (cozum.hata) {
    kullanimYaz(cozum.hata);
    return 2;
  }
  const { secenek } = cozum;
  const h = hedefCoz(secenek.hedef);
  const bas = Date.now();
  fs.rmSync(OLCUM_YOLU, { force: true });
  const rapor = raporBaslat(h);
  const durum = {
    anaOnce: null,
    kumeKuruldu: false,
    amcheckBizimdi: false,
    oldurulenPid: null,
    killMs: null,
    yetim: null,
    pgCtlErkenDondu: false,
  };

  try {
    await akis(h, rapor, durum);
  } catch (hata) {
    rapor.hata = temizMetin(hata.message ?? hata, 400);
    console.error(`COKME_HATA ${rapor.hata}`);
  } finally {
    await temizlikYap(h, secenek, rapor, durum).catch((hata) => {
      rapor.temizlik.hata = temizMetin(hata.message ?? hata, 200);
    });
  }

  // Ana küme sonra (temizlikten sonra: ayrı hedefte hiçbir şey ona dokunmamış olmalı).
  const sonra = anaDurumuOku();
  rapor.anaKume.sayimSonra = sonra.sayim;
  const once = durum.anaOnce;
  rapor.anaKume.dokunulmadi =
    once !== null && once.status === 0 && sonra.status === 0 && once.sayim !== null && once.sayim === sonra.sayim;
  adim('ana-sonra', `status=${sonra.status} pid=${sonra.pid} sayim=${sonra.sayim} pidAyni=${once !== null && once.pid === sonra.pid}`);

  rapor.bayraklar = bayraklariHesapla(rapor, secenek, h);
  // Ek ölçümler (sözleşmedeki alanlara EK; bayraklar açık bir kümedir): pg_ctl start -w sert öldürmeden
  // sonra bayat postmaster.pid yüzünden hazır olmadan döndü mü, kaç yetim çocuk süreç kapatıldı.
  rapor.bayraklar.pgCtlErkenDondu = durum.pgCtlErkenDondu;
  rapor.bayraklar.yetimKapatilan = durum.yetim === null ? 0 : durum.yetim.kapatilan;
  if (rapor.hata === null) delete rapor.hata;
  rapor.sureMs = Date.now() - bas;
  try {
    olcumYaz(rapor, OLCUM_ADI);
  } catch (hata) {
    console.error(`COKME_UYARI ölçüm dosyası yazılamadı: ${temizMetin(hata.message, 160)}`);
  }

  const s = rapor.senaryolar;
  const b = rapor.bayraklar;
  const sayilan = (s.immediate.sayilan ?? 0) + (s.kill.sayilan ?? 0);
  const gonderilen = s.immediate.gonderilen + s.kill.gonderilen;
  const bit = (deger) => (deger ? 1 : 0);
  console.log(
    `COKME_OK immediate=${bit(b.immediate)} kill=${bit(b.kill)} kayit=${sayilan}/${gonderilen} ` +
      `redo=${bit(b.redo)} pidKalinti=${bit(b.pidKalinti)} amcheck=${bit(b.amcheck)}`,
  );
  return b.tamam ? 0 : 1;
}

if (import.meta.main) {
  main(process.argv.slice(2)).then(
    (kod) => {
      process.exitCode = kod;
    },
    (hata) => {
      console.error(`COKME_HATA ${temizMetin(hata.message ?? hata, 300)}`);
      process.exitCode = 1;
    },
  );
}
