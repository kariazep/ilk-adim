// Edge Function'ları Node kabuğunda (arac/ef-kabuk.mjs) alt süreç olarak başlatır ve durdurur
// (deneme D4a). Ağ geçidi (arac/gecit.mjs) /functions/v1/<ad> isteklerini bu süreçlere iletir.
//
//   node arac/ef-kos.mjs start <ad>… | stop | durum
//
//   start <ad>…  Adları verilen Edge Function'ları kendi portlarında başlatır ve ÖN PLANDA kalır
//                (Ctrl+C ya da başka bir kabuktan `stop` ile biter). Neden ön plan: Windows'ta Node
//                (libuv), ayrık olmayan çocuk süreci ebeveynin iş nesnesine (job object) koyar;
//                ebeveyn çıkınca çocuk da ölür (arac/postgrest.mjs'deki gerekçe), bu yüzden süreç
//                arka plana bırakılmaz.
//   stop         veri/ef-<ad>.pid dosyalarındaki süreçleri durdurur: süreç adı node.exe VE port
//                açıksa öldürülür; aksi hâlde pid bayattır (numara başka bir programa geçmiş olabilir),
//                süreç öldürülmez, yalnız pid dosyası silinir.
//   durum        her Edge Function için pid ve çalışıyor / durmuş / bayat bilgisini yazar.
//
// Portlar (tek kaynak EF_PORTLARI, arac/gecit.mjs): health 54421, manage-fees 54422,
// manage-child-documents 54423; hepsi yalnız 127.0.0.1. `ef-kos start` ağ geçidini BAŞLATMAZ:
// Edge Function'ın SUPABASE_URL değeri varsayılan olarak http://127.0.0.1:54413'tür ve orada bir ağ
// geçidi örneği (arac/ef-test.mjs bunu kendisi açar) bulunmalıdır; komut satırında başka bir adres
// EF_SUPABASE_URL ortam değişkeniyle verilebilir (ör. 54403'teki ağ geçidi /rest/v1 ve
// /auth/v1/user için yeterlidir).
//
// API (arac/ef-test.mjs kullanır):
//   baslat(adlar, secenekler) -> Promise<{ efler: { <ad>: { pid, port, hazirlikMs } }, durdur(), ilkCikis }>
//     secenekler: supabaseUrl, anonAnahtar, servisAnahtar (verilmezse 24 saatlik yerel JWT'ler üretilir).
//     hazirlikMs = süreci başlatmadan portun açılmasına dek geçen süre. Hazırlık, portun bağlantı
//     kabul etmesiyle ölçülür (HTTP isteği DEĞİL: health'in GET'i rate_limits tablosuna satır yazar).
//     ilkCikis: durdur() çağrılmadan bir süreç çıkarsa { ad, kod } ile çözülen söz.
//
// Her süreç: node --import <ef-kabuk URL'si> supabase/functions/<ad>/index.ts. Gizli değerler
// (anon ve service_role anahtarları) YALNIZ çocuğun ortamındadır; komut satırına, günlüğe, hata
// iletisine yazılmaz. Çıktı veri/ef-<ad>.log dosyasına EKLENİR, pid veri/ef-<ad>.pid dosyasına yazılır.
// Çocuk erken çıkarsa günlüğün son satırları (maskeli) hata iletisine eklenir. İçe aktarmak yan
// etki üretmez; komut satırı yalnız doğrudan çalıştırmada devreye girer.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { EF_PORTLARI } from './gecit.mjs';
import * as jwt from './jwt.mjs';
import { KOK, VERI, kisitliOrtam } from './pg-ortak.mjs';
import {
  cikisBekle,
  maskele,
  portAcikMi,
  portKapanisiniBekle,
  surecAdi,
  surecCanliMi,
  uyku,
} from './postgrest.mjs';

const DEPO = path.resolve(KOK, '..', '..');
const FONKSIYON_DIZINI = path.join(DEPO, 'supabase', 'functions');
const KABUK_URL = pathToFileURL(path.join(KOK, 'arac', 'ef-kabuk.mjs')).href;
const VARSAYILAN_SUPABASE_URL = 'http://127.0.0.1:54413';
const DEPLOY_SHA = 'deneme-d4a';

const HAZIRLIK_ZAMAN_ASIMI_MS = 15000;
const HAZIRLIK_ARALIGI_MS = 50;
const CIKIS_BEKLEME_MS = 5000;
const GUNLUK_KUYRUK_KARAKTER = 1500;
const JETON_OMRU_SN = 86400;

const gunlukYolu = (ad) => path.join(VERI, `ef-${ad}.log`);
const pidYolu = (ad) => path.join(VERI, `ef-${ad}.pid`);

function dosyaBoyutu(yol) {
  try {
    return fs.statSync(yol).size;
  } catch {
    return 0;
  }
}

function pidOku(ad) {
  try {
    const pid = Number.parseInt(fs.readFileSync(pidYolu(ad), 'utf8').trim(), 10);
    return Number.isInteger(pid) && pid > 0 ? pid : null;
  } catch {
    return null;
  }
}

function pidSil(ad) {
  fs.rmSync(pidYolu(ad), { force: true });
}

// Bu başlatmadan sonra günlüğe eklenen son satırlar, gizli değerler ve jetonlar maskelenerek.
function gunlukKuyrugu(ad, baslangicBayt) {
  try {
    const tampon = fs.readFileSync(gunlukYolu(ad));
    const metin = tampon.subarray(Math.min(baslangicBayt, tampon.length)).toString('utf8');
    return maskele(metin.slice(-GUNLUK_KUYRUK_KARAKTER)).trim();
  } catch {
    return '(günlük okunamadı)';
  }
}

function adlariDenetle(adlar) {
  if (!Array.isArray(adlar) || adlar.length === 0) throw new Error('ef-kos: en az bir Edge Function adı gerekli');
  for (const ad of adlar) {
    if (typeof ad !== 'string' || !Object.hasOwn(EF_PORTLARI, ad)) {
      throw new Error(`ef-kos: bilinmeyen Edge Function: ${String(ad).slice(0, 60)} (olanlar: ${Object.keys(EF_PORTLARI).join(', ')})`);
    }
  }
  if (new Set(adlar).size !== adlar.length) throw new Error('ef-kos: aynı Edge Function adı iki kez verilmiş');
}

// Başlatmadan önce: aynı EF zaten çalışıyorsa ya da port başka bir süreçteyse hata; bayat pid silinir.
async function onKontrol(ad) {
  const port = EF_PORTLARI[ad];
  const pid = pidOku(ad);
  if (pid !== null) {
    if (surecCanliMi(pid) && surecAdi(pid) === 'node.exe' && (await portAcikMi(port))) {
      throw new Error(`${ad} zaten çalışıyor (pid ${pid}, 127.0.0.1:${port}); önce durdurulmalı`);
    }
    pidSil(ad);
  }
  if (await portAcikMi(port)) {
    throw new Error(`127.0.0.1:${port} zaten bağlantı kabul ediyor (${ad} için başka bir süreç)`);
  }
}

function ortamKur({ port, supabaseUrl, anon, servis }) {
  const ortam = kisitliOrtam({
    SUPABASE_URL: supabaseUrl,
    SUPABASE_ANON_KEY: anon,
    SUPABASE_SERVICE_ROLE_KEY: servis,
    EF_PORT: String(port),
    BEACON_MODE: 'off',
    SENTRY_DSN: '',
    DEPLOY_SHA,
  });
  delete ortam.NODE_OPTIONS;
  return ortam;
}

// Çıktı veri/ef-<ad>.log dosyasına eklenir; günlük tanıtıcısı çocukla paylaşılır, ebeveynde hemen kapatılır.
function surecBaslat(ad, { supabaseUrl, anon, servis }) {
  const port = EF_PORTLARI[ad];
  const giris = path.join(FONKSIYON_DIZINI, ad, 'index.ts');
  if (!fs.existsSync(giris)) throw new Error(`ef-kos: ${ad} için index.ts yok`);
  fs.mkdirSync(VERI, { recursive: true });
  const baslangicBayt = dosyaBoyutu(gunlukYolu(ad));
  const fd = fs.openSync(gunlukYolu(ad), 'a');
  const bas = performance.now();
  let cocuk;
  try {
    fs.writeSync(fd, `[${new Date().toISOString()}] ef-kos ${ad} baslatiliyor 127.0.0.1:${port}\n`);
    cocuk = spawn(process.execPath, ['--import', KABUK_URL, giris], {
      cwd: DEPO,
      env: ortamKur({ port, supabaseUrl, anon, servis }),
      stdio: ['ignore', fd, fd],
      windowsHide: true,
      detached: false,
    });
  } finally {
    fs.closeSync(fd);
  }
  const durum = { spawnHatasi: null, cikis: null };
  cocuk.once('error', (hata) => {
    durum.spawnHatasi = hata;
  });
  cocuk.once('exit', (kod, sinyal) => {
    durum.cikis = { kod, sinyal };
  });
  if (cocuk.pid !== undefined) fs.writeFileSync(pidYolu(ad), String(cocuk.pid), 'utf8');
  return { ad, port, cocuk, durum, baslangicBayt, bas, hazirlikMs: null };
}

// Port bağlantı kabul edene dek 50 ms aralıkla yoklar (en çok 15 sn); çocuk erken çıkarsa hata.
async function hazirBekle(k) {
  const son = Date.now() + HAZIRLIK_ZAMAN_ASIMI_MS;
  for (;;) {
    if (k.durum.spawnHatasi) {
      throw new Error(`${k.ad} başlatılamadı (${k.durum.spawnHatasi.code ?? k.durum.spawnHatasi.message})`);
    }
    if (k.durum.cikis) {
      throw new Error(
        `${k.ad} erken çıktı (kod ${k.durum.cikis.kod ?? '-'}, sinyal ${k.durum.cikis.sinyal ?? '-'})\n${gunlukKuyrugu(k.ad, k.baslangicBayt)}`,
      );
    }
    if (await portAcikMi(k.port)) {
      k.hazirlikMs = Math.round(performance.now() - k.bas);
      return;
    }
    if (Date.now() >= son) {
      throw new Error(`${k.ad} ${HAZIRLIK_ZAMAN_ASIMI_MS / 1000} sn içinde hazır olmadı\n${gunlukKuyrugu(k.ad, k.baslangicBayt)}`);
    }
    await uyku(HAZIRLIK_ARALIGI_MS);
  }
}

// Bu süreçte başlatılmış çocuğu durdurur (kendi çocuğumuz: numara başka bir programa geçmiş olamaz).
async function sureciDurdur(k) {
  const pid = k.cocuk.pid;
  if (pid !== undefined && !k.durum.cikis) {
    try {
      process.kill(pid);
    } catch {
      // Süreç zaten çıkmış.
    }
    await cikisBekle(pid, CIKIS_BEKLEME_MS);
  }
  await portKapanisiniBekle(k.port);
  pidSil(k.ad);
}

export async function baslat(adlar, secenekler = {}) {
  adlariDenetle(adlar);
  const supabaseUrl = secenekler.supabaseUrl ?? VARSAYILAN_SUPABASE_URL;
  for (const ad of adlar) await onKontrol(ad);
  const anon = secenekler.anonAnahtar ?? jwt.anon(JETON_OMRU_SN);
  const servis = secenekler.servisAnahtar ?? jwt.servis(JETON_OMRU_SN);

  const surecler = [];
  let durduruluyor = false;
  let ilkCikisCoz;
  const ilkCikis = new Promise((coz) => {
    ilkCikisCoz = coz;
  });
  const durdur = async () => {
    durduruluyor = true;
    for (const k of [...surecler].reverse()) await sureciDurdur(k);
  };

  const efler = {};
  try {
    // Sırayla: her EF'in soğuk başlangıç süresi diğerlerinin yükünden etkilenmeden ölçülür.
    for (const ad of adlar) {
      const k = surecBaslat(ad, { supabaseUrl, anon, servis });
      surecler.push(k);
      k.cocuk.once('exit', (kod) => {
        if (!durduruluyor) ilkCikisCoz({ ad, kod });
      });
      await hazirBekle(k);
      efler[ad] = { pid: k.cocuk.pid, port: k.port, hazirlikMs: k.hazirlikMs };
    }
  } catch (hata) {
    await durdur().catch(() => {});
    throw hata;
  }
  return { efler, durdur, ilkCikis };
}

// --- komut satırı --------------------------------------------------------------------------

function kullanimYaz() {
  console.error(`Kullanım: node arac/ef-kos.mjs start <ad>… | stop | durum   (adlar: ${Object.keys(EF_PORTLARI).join(', ')})`);
}

async function onPlandaBaslat(adlar) {
  const calisan = await baslat(adlar, { supabaseUrl: process.env.EF_SUPABASE_URL || undefined });
  for (const [ad, e] of Object.entries(calisan.efler)) {
    console.log(`Edge Function çalışıyor: ${ad} pid ${e.pid}, 127.0.0.1:${e.port}, hazırlık ${e.hazirlikMs} ms`);
  }
  console.log('Durdurmak için Ctrl+C ya da: node arac/ef-kos.mjs stop');
  const sinyal = new Promise((coz) => {
    process.once('SIGINT', () => coz(null));
    process.once('SIGBREAK', () => coz(null));
  });
  const sonuc = await Promise.race([sinyal, calisan.ilkCikis]);
  // Başka bir kabuktaki `stop` süreci öldürüp pid dosyasını siler; dosya 2 sn içinde kaybolmazsa çıkış beklenmedikti.
  if (sonuc !== null) {
    for (let i = 0; i < 20 && fs.existsSync(pidYolu(sonuc.ad)); i += 1) await uyku(100);
  }
  const beklenmedik = sonuc !== null && fs.existsSync(pidYolu(sonuc.ad));
  await calisan.durdur();
  if (beklenmedik) {
    console.error(`EF_HATA ${sonuc.ad} beklenmedik çıktı (kod ${sonuc.kod ?? '-'}); ayrıntı: veri/ef-${sonuc.ad}.log`);
    return 1;
  }
  console.log('Edge Function süreçleri durduruldu.');
  return 0;
}

async function durdurKomutu() {
  let kayit = 0;
  for (const ad of Object.keys(EF_PORTLARI)) {
    const pid = pidOku(ad);
    if (pid === null) continue;
    kayit += 1;
    if (!surecCanliMi(pid)) {
      pidSil(ad);
      console.log(`${ad}: zaten durmuş (bayat pid dosyası ${pid} silindi)`);
      continue;
    }
    const adi = surecAdi(pid);
    const portAcik = await portAcikMi(EF_PORTLARI[ad]);
    if (adi !== 'node.exe' || !portAcik) {
      pidSil(ad);
      console.log(
        `${ad}: pid ${pid} Edge Function süreci değil (ad ${adi ?? 'doğrulanamadı'}, port ${portAcik ? 'açık' : 'kapalı'}); öldürülmedi, bayat pid dosyası silindi`,
      );
      continue;
    }
    process.kill(pid);
    if (!(await cikisBekle(pid, CIKIS_BEKLEME_MS))) {
      throw new Error(`${ad}: pid ${pid} ${CIKIS_BEKLEME_MS / 1000} sn içinde çıkmadı`);
    }
    await portKapanisiniBekle(EF_PORTLARI[ad]);
    pidSil(ad);
    console.log(`${ad}: durduruldu (pid ${pid})`);
  }
  if (kayit === 0) console.log('Çalışan Edge Function süreci yok (pid dosyası yok)');
  return 0;
}

async function durumKomutu() {
  for (const ad of Object.keys(EF_PORTLARI)) {
    const pid = pidOku(ad);
    const port = EF_PORTLARI[ad];
    if (pid === null) {
      console.log(`${ad} port ${port}: durmuş`);
    } else if (surecCanliMi(pid) && surecAdi(pid) === 'node.exe' && (await portAcikMi(port))) {
      console.log(`${ad} port ${port}: çalışıyor ${pid}`);
    } else {
      console.log(`${ad} port ${port}: durmuş (bayat pid dosyası: ${pid})`);
    }
  }
  return 0;
}

// Çıkış kodunu döndürür.
async function main(argumanlar) {
  const [komut, ...adlar] = argumanlar;
  switch (komut) {
    case 'start':
      if (adlar.length === 0) {
        kullanimYaz();
        return 2;
      }
      return onPlandaBaslat(adlar);
    case 'stop':
      return durdurKomutu();
    case 'durum':
      return durumKomutu();
    default:
      kullanimYaz();
      return 2;
  }
}

if (import.meta.main) {
  main(process.argv.slice(2)).then(
    (kod) => {
      process.exitCode = kod;
    },
    (hata) => {
      console.error(`HATA: ${maskele(hata.message)}`);
      process.exitCode = 1;
    },
  );
}
