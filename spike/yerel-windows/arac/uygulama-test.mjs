// Paketlenmiş deneme uygulamasının ana makinede kendi kendini sınaması (D5a-B). dist-kurulum/win-unpacked/IlkAdim.exe
// ölçüm kipinde İKİ KEZ koşar: (1) ilk çalıştırma (initdb + taklit + 267 migration + tohum + açılış, 180 sn sınır),
// (2) ikinci çalıştırma (yalnız başlatma, 60 sn sınır). Kurucu (IlkAdim-Kurulum-*.exe) ana makinede ÇALIŞTIRILMAZ.
//
//   node arac/uygulama-test.mjs
//
// Veri kökü os.tmpdir()/ilkadim-deneme-veri (ASCII; depo yolu 'ı' içerir). Varsa silinir; iş bitince silinir ve yokluğu
// ölçülür. Ortam: ILKADIM_VERI, ILKADIM_OLCUM=1, ILKADIM_OLCUM_DOSYA (olcum/d5-uygulama.json), ILKADIM_GUNCELLEME=kapali;
// ELECTRON_RUN_AS_NODE (büyük / küçük harf duyarsız) SİLİNİR. Uygulamanın stdout ve stderr'i DOSYAYA gider; yalnız 'exit'
// olayı beklenir. Zaman aşımında process.kill + pg_ctl stop -m fast + win-unpacked altındaki kalan süreçler için Stop-Process
// -Id (PID'ler ölçülür; ad tek başına yetmez: sistemde PostgreSQL 18 kurulu).
//
// Başlamadan: olcum/d5-uygulama.json içindeki ilkCalistirma, ikinciCalistirma ve temizlik silinir (derleme KORUNUR);
// 54480, 54481 ve 54403 portlarından biri doluysa hiçbir şey başlatılmadan çıkış 1.
// Her çalıştırmadan sonra ölçülür (JSON'da çalıştırma nesnesinin 'dis' alanı): portlar kapalı, win-unpacked altında
// IlkAdim / postgres / postgrest süreci yok, veri kökünde pg/postmaster.pid yok, gizli/ altında 3 dosya, %APPDATA%\IlkAdim ve
// %APPDATA%\Electron yok. Uygulamanın kapanis.duzgun değeri bu ölçümlerle VE'lenir.
//
// Son satır (başarısızlıkta da yazılır):
//   UYGULAMA_OK ilkMs=<a.toplamMs> ikinciMs=<b.toplamMs> panel=<0|1> kapanis=<0|1>
// Çıkış kodu 0 ⇔ iki panel, iki kapanış ve tüm temizlik true.
import { execFile, spawn } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { PORTLAR } from '../uygulama/yollar.mjs';
import { olcumOku, olcumYaz } from './olcum.mjs';

const KOK = path.join(import.meta.dirname, '..');
const OLCUM_ADI = 'd5-uygulama.json';
const OLCUM_YOLU = path.join(KOK, 'olcum', OLCUM_ADI);
const ACIK_KURULUM = path.join(KOK, 'dist-kurulum', 'win-unpacked');
const UYGULAMA_EXE = path.join(ACIK_KURULUM, 'IlkAdim.exe');
const PG_CTL = path.join(ACIK_KURULUM, 'resources', 'kaynak', 'pg', 'bin', 'pg_ctl.exe');
const VERI_KOKU = path.join(os.tmpdir(), 'ilkadim-deneme-veri');
const APPDATA = process.env.APPDATA ?? '';
const SINANAN_PORTLAR = [PORTLAR.pg, PORTLAR.postgrest, PORTLAR.gecit];

const ILK_ZAMAN_ASIMI_MS = 180000;
const IKINCI_ZAMAN_ASIMI_MS = 60000;
const SUREC_KAPANIS_BEKLEME_MS = 6000;
const POWERSHELL_ZAMAN_ASIMI_MS = 30000;
const GUNLUK_KUYRUK_KARAKTER = 2500;

const POWERSHELL = path.join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
// Yürütülebilir yolu win-unpacked altında olan HER süreç. Karşılaştırma yolun ASCII sonekiyle yapılır: PowerShell çıktısı
// UTF-8 değildir ve depo yolundaki 'ı' karşılaştırmaya girmez.
const SUREC_KOMUTU =
  "[Console]::OutputEncoding=[Text.Encoding]::UTF8; Get-CimInstance Win32_Process | Where-Object { $_.ExecutablePath -like '*\\dist-kurulum\\win-unpacked\\*' } | Select-Object ProcessId,Name | ConvertTo-Json -Compress";

const uyku = (ms) => new Promise((coz) => setTimeout(coz, ms));

// --- ölçüm yardımcıları ---------------------------------------------------------------------------

function portAcikMi(port, ms = 1000) {
  return new Promise((coz) => {
    const soket = net.connect({ host: '127.0.0.1', port });
    const bitir = (acik) => {
      soket.destroy();
      coz(acik);
    };
    soket.setTimeout(ms, () => bitir(false));
    soket.once('connect', () => bitir(true));
    soket.once('error', () => bitir(false));
  });
}

function powershellKos(komut) {
  return new Promise((coz) => {
    execFile(
      POWERSHELL,
      ['-NoProfile', '-NonInteractive', '-Command', komut],
      { timeout: POWERSHELL_ZAMAN_ASIMI_MS, windowsHide: true, encoding: 'utf8', maxBuffer: 4 * 1024 * 1024 },
      (hata, cikti) => coz(hata ? { hata: hata.message, cikti: '' } : { hata: null, cikti: String(cikti).trim() }),
    );
  });
}

// win-unpacked altında çalışan süreçler: [{ pid, ad }]. Ölçülemezse null (sessizce "yok" sayılmaz).
async function kalanSurecler() {
  const sonuc = await powershellKos(SUREC_KOMUTU);
  if (sonuc.hata !== null) return null;
  if (sonuc.cikti === '') return [];
  try {
    const ayristirilan = JSON.parse(sonuc.cikti);
    return (Array.isArray(ayristirilan) ? ayristirilan : [ayristirilan]).map((s) => ({ pid: s.ProcessId, ad: String(s.Name).toLowerCase() }));
  } catch {
    return null;
  }
}

async function surecleriOldur(surecler) {
  const pidler = surecler.map((s) => s.pid).filter((p) => Number.isInteger(p) && p !== process.pid);
  if (pidler.length === 0) return;
  await powershellKos(`Stop-Process -Id ${pidler.join(',')} -Force -ErrorAction SilentlyContinue`);
}

function yokMu(yol) {
  return yol !== '' && !fs.existsSync(yol);
}

function dosyaSayisi(dizin) {
  try {
    return fs.readdirSync(dizin).length;
  } catch {
    return 0;
  }
}

function gunlukKuyrugu(dosya) {
  try {
    return fs.readFileSync(dosya, 'utf8').slice(-GUNLUK_KUYRUK_KARAKTER).trim();
  } catch {
    return '(yok)';
  }
}

// --- uygulama koşusu -------------------------------------------------------------------------------

function uygulamaOrtami() {
  const ortam = { ...process.env };
  for (const anahtar of Object.keys(ortam)) {
    if (anahtar.toUpperCase() === 'ELECTRON_RUN_AS_NODE') delete ortam[anahtar];
  }
  ortam.ILKADIM_VERI = VERI_KOKU;
  ortam.ILKADIM_OLCUM = '1';
  ortam.ILKADIM_OLCUM_DOSYA = OLCUM_YOLU;
  ortam.ILKADIM_GUNCELLEME = 'kapali';
  return ortam;
}

// Zaman aşımı sonrası temizlik: sunucu pg_ctl ile durdurulur, kalan süreçler PID ile kapatılır.
async function zorlaDurdur() {
  if (fs.existsSync(path.join(VERI_KOKU, 'pg')) && fs.existsSync(PG_CTL)) {
    await new Promise((coz) => {
      const cocuk = spawn(PG_CTL, ['-D', path.join(VERI_KOKU, 'pg'), '-m', 'fast', '-w', '-t', '30', 'stop'], {
        stdio: 'ignore',
        windowsHide: true,
      });
      const zamanlayici = setTimeout(() => {
        try {
          cocuk.kill();
        } catch {
          // süreç zaten çıkmış
        }
        coz();
      }, 45000);
      cocuk.once('exit', () => {
        clearTimeout(zamanlayici);
        coz();
      });
      cocuk.once('error', () => {
        clearTimeout(zamanlayici);
        coz();
      });
    });
  }
  const surecler = await kalanSurecler();
  if (surecler !== null && surecler.length > 0) await surecleriOldur(surecler);
}

function uygulamaKos(sira, zamanAsimiMs) {
  const gunlukDizini = path.join(VERI_KOKU, 'gunluk');
  fs.mkdirSync(gunlukDizini, { recursive: true });
  const gunlukYolu = path.join(gunlukDizini, `test-${sira}.log`);
  const fd = fs.openSync(gunlukYolu, 'a');
  let cocuk;
  try {
    cocuk = spawn(UYGULAMA_EXE, [], { env: uygulamaOrtami(), stdio: ['ignore', fd, fd] });
  } finally {
    fs.closeSync(fd);
  }
  const bas = performance.now();
  return new Promise((coz) => {
    let zamanAsimi = false;
    // Zaman aşımı temizliği (pg_ctl stop + kalan süreçler) sürerken 'exit' olayı gelirse sonuç temizlik bitince verilir.
    let temizlikVaadi = null;
    const zamanlayici = setTimeout(() => {
      zamanAsimi = true;
      try {
        cocuk.kill();
      } catch {
        // süreç zaten çıkmış
      }
      temizlikVaadi = zorlaDurdur();
    }, zamanAsimiMs);
    cocuk.once('error', (hata) => {
      clearTimeout(zamanlayici);
      coz({ cikisKodu: null, zamanAsimi, baslatmaHatasi: hata.code ?? hata.message, sureMs: Math.round(performance.now() - bas), gunlukYolu });
    });
    cocuk.once('exit', (kod, sinyal) => {
      clearTimeout(zamanlayici);
      const sureMs = Math.round(performance.now() - bas);
      Promise.resolve(temizlikVaadi)
        .catch(() => {})
        .then(() => coz({ cikisKodu: kod ?? sinyal, zamanAsimi, baslatmaHatasi: null, sureMs, gunlukYolu }));
    });
  });
}

// Çalıştırma sonrası dış ölçüm. Portlar ve süreçler uygulama çıktıktan sonra kısa süre daha görünebilir: en çok
// SUREC_KAPANIS_BEKLEME_MS beklenir, son durum yazılır.
async function kosuSonrasiOlc() {
  const son = Date.now() + SUREC_KAPANIS_BEKLEME_MS;
  let portlarKapali = false;
  let surecler = null;
  for (;;) {
    const acik = await Promise.all(SINANAN_PORTLAR.map((p) => portAcikMi(p)));
    portlarKapali = acik.every((a) => a === false);
    surecler = await kalanSurecler();
    if ((portlarKapali && surecler !== null && surecler.length === 0) || Date.now() >= son) break;
    await uyku(500);
  }
  const gizliDizini = path.join(VERI_KOKU, 'gizli');
  return {
    portlarKapali,
    surecYok: surecler !== null && surecler.length === 0,
    kalanSurecSayisi: surecler === null ? null : surecler.length,
    pidDosyasiYok: yokMu(path.join(VERI_KOKU, 'pg', 'postmaster.pid')),
    gizliDosya: dosyaSayisi(gizliDizini),
    appDataIlkAdimYok: yokMu(path.join(APPDATA, 'IlkAdim')),
    appDataElectronYok: yokMu(path.join(APPDATA, 'Electron')),
    surecler: surecler ?? [],
  };
}

function disTamamMi(dis) {
  return (
    dis.portlarKapali === true &&
    dis.surecYok === true &&
    dis.pidDosyasiYok === true &&
    dis.gizliDosya === 3 &&
    dis.appDataIlkAdimYok === true &&
    dis.appDataElectronYok === true
  );
}

// --- akış ----------------------------------------------------------------------------------------

function satirYaz(ilk, ikinci, panel, kapanis) {
  console.log(`UYGULAMA_OK ilkMs=${ilk?.toplamMs ?? 0} ikinciMs=${ikinci?.toplamMs ?? 0} panel=${panel ? 1 : 0} kapanis=${kapanis ? 1 : 0}`);
}

function eskiAlanlariSil() {
  const mevcut = olcumOku(OLCUM_ADI);
  if (mevcut === null) return;
  for (const anahtar of ['ilkCalistirma', 'ikinciCalistirma', 'temizlik']) delete mevcut[anahtar];
  fs.writeFileSync(OLCUM_YOLU, `${JSON.stringify(mevcut, null, 2)}\n`, 'utf8');
}

async function kosuYap(sira, zamanAsimiMs) {
  const kos = await uygulamaKos(sira, zamanAsimiMs);
  const dis = await kosuSonrasiOlc();
  const anahtar = sira === 1 ? 'ilkCalistirma' : 'ikinciCalistirma';
  const calisma = olcumOku(OLCUM_ADI)?.[anahtar] ?? null;
  const panel = calisma?.panel === true;
  const kapanis = calisma?.kapanis?.duzgun === true && disTamamMi(dis);
  if (!panel || !kapanis || kos.zamanAsimi || kos.baslatmaHatasi !== null) {
    console.error(
      `UYGULAMA_UYARI ${anahtar}: panel=${panel} kapanis=${kapanis} cikis=${kos.cikisKodu} zamanAsimi=${kos.zamanAsimi} ` +
        `baslatmaHatasi=${kos.baslatmaHatasi ?? '-'} dis=${JSON.stringify({ ...dis, surecler: undefined })}`,
    );
    for (const ad of [`test-${sira}.log`, 'uygulama.log', 'postgrest.log', 'gecit.log', 'pg_ctl.log']) {
      console.error(`UYGULAMA_GUNLUK ${ad}\n${gunlukKuyrugu(path.join(VERI_KOKU, 'gunluk', ad))}`);
    }
  }
  const disKaydi = {
    cikisKodu: kos.cikisKodu,
    zamanAsimi: kos.zamanAsimi,
    duvarSuresiMs: kos.sureMs,
    portlarKapali: dis.portlarKapali,
    surecYok: dis.surecYok,
    pidDosyasiYok: dis.pidDosyasiYok,
    gizliDosya: dis.gizliDosya,
    appDataIlkAdimYok: dis.appDataIlkAdimYok,
    appDataElectronYok: dis.appDataElectronYok,
  };
  // Kalan süreçler sonraki koşuyu ve temizliği bozmasın.
  if (dis.surecler.length > 0) await surecleriOldur(dis.surecler);
  olcumYaz({ [anahtar]: { dis: disKaydi } }, OLCUM_ADI);
  return { calisma: olcumOku(OLCUM_ADI)?.[anahtar] ?? null, panel, kapanis };
}

async function main() {
  const bas = Date.now();
  if (!fs.existsSync(UYGULAMA_EXE)) {
    console.error('UYGULAMA_HATA dist-kurulum/win-unpacked/IlkAdim.exe yok; önce "node arac/paket-hazirla.mjs derle" koşulmalı');
    satirYaz(null, null, false, false);
    return 1;
  }
  eskiAlanlariSil();
  const dolu = [];
  for (const port of SINANAN_PORTLAR) if (await portAcikMi(port)) dolu.push(port);
  if (dolu.length > 0) {
    console.error(`UYGULAMA_HATA şu portlar zaten dolu, hiçbir şey başlatılmadı: ${dolu.join(', ')}`);
    satirYaz(null, null, false, false);
    return 1;
  }
  if ((await kalanSurecler())?.length > 0) {
    console.error('UYGULAMA_HATA win-unpacked altında zaten çalışan süreç var, hiçbir şey başlatılmadı');
    satirYaz(null, null, false, false);
    return 1;
  }

  fs.rmSync(VERI_KOKU, { recursive: true, force: true, maxRetries: 10, retryDelay: 500 });
  fs.mkdirSync(VERI_KOKU, { recursive: true });

  const ilk = await kosuYap(1, ILK_ZAMAN_ASIMI_MS);
  const ikinci = await kosuYap(2, IKINCI_ZAMAN_ASIMI_MS);

  // Veri kökü silinir ve yokluğu ölçülür.
  fs.rmSync(VERI_KOKU, { recursive: true, force: true, maxRetries: 10, retryDelay: 500 });
  const son = await kosuSonrasiOlc();
  const temizlik = {
    veriKokuSilindi: !fs.existsSync(VERI_KOKU),
    appDataIlkAdimYok: son.appDataIlkAdimYok,
    appDataElectronYok: son.appDataElectronYok,
    portlarKapali: son.portlarKapali,
    surecYok: son.surecYok,
  };
  olcumYaz({ tarih: new Date().toISOString(), temizlik, sureMs: Date.now() - bas }, OLCUM_ADI);

  const panel = ilk.panel && ikinci.panel;
  const kapanis = ilk.kapanis && ikinci.kapanis;
  satirYaz(ilk.calisma, ikinci.calisma, panel, kapanis);
  return panel && kapanis && Object.values(temizlik).every((deger) => deger === true) ? 0 : 1;
}

main().then(
  (kod) => {
    process.exitCode = kod;
  },
  (hata) => {
    console.error(`UYGULAMA_HATA ${hata.message}`);
    satirYaz(null, null, false, false);
    process.exitCode = 1;
  },
);
