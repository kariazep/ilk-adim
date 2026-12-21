// Süreç yardımcıları (D5a-B): kısıtlı ortam, zaman aşımlı çalıştırma, port sondası, süreç ömrü.
// Hepsi eşzamansızdır: Electron ana süreci uzun işler (initdb, 267 migration) sırasında olay döngüsünü
// bloklamaz. İçe aktarmak yan etki üretmez.
//
// Üç çalıştırma biçimi vardır:
//   calistir        stdout ve stderr boruyla toplanır, SQL gibi girdi stdin'den verilir (psql, initdb).
//   calistirDosyaya stdio bir DOSYA tanıtıcısına yönlendirilir, boru KULLANILMAZ (pg_ctl start / stop). pg_ctl,
//                   postgres.exe'yi tutamaç kalıtımıyla başlatır; çıktı boruya bağlanırsa torun süreç
//                   borunun tutamacını devralır ve çağıran dosya sonunu sonsuza dek bekler (D1 dersi).
//   calistirSessiz  stdio tamamen yok sayılır; yalnız çıkış kodu okunur (pg_ctl status, postgres --version).
// pg_ctl, postgres ve postgrest HİÇBİR biçimde boruya bağlanmaz.
import { execFile, spawn } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { HOST } from './yollar.mjs';

export const uyku = (ms) => new Promise((coz) => setTimeout(coz, ms));

// PATH'te sistemdeki başka PostgreSQL kurulumları olabilir (bu makinede PostgreSQL 18 var): çocuk
// süreçler yalnız Windows sistem klasörlerini görür. Git Bash 'PATH', cmd ve PowerShell 'Path' yazar;
// ikisi birlikte kalırsa hangisinin geçerli olacağı belirsizdir, bu yüzden büyük harfe çevrilince PATH
// olan her anahtar silinir. SystemRoot, COMSPEC, TEMP gibi değişkenler korunur.
export function kisitliOrtam(ek = {}) {
  const sistemKoku = process.env.SystemRoot ?? 'C:\\Windows';
  const ortam = { ...process.env };
  for (const anahtar of Object.keys(ortam)) {
    if (anahtar.toUpperCase() === 'PATH') delete ortam[anahtar];
  }
  ortam.PATH = [
    path.join(sistemKoku, 'System32'),
    sistemKoku,
    path.join(sistemKoku, 'System32', 'Wbem'),
  ].join(';');
  return { ...ortam, ...ek };
}

function sonucYolu(exe) {
  return path.basename(exe);
}

// stdout ve stderr UTF-8 çözülür (psql çıktısı PGCLIENTENCODING=UTF8 ile UTF-8'dir). girdi verilirse stdin'e
// yazılıp kapatılır. Zaman aşımında süreç öldürülür ve hata fırlatılır.
export function calistir(exe, argumanlar, { ortam, zamanAsimiMs = 120000, girdi, cwd } = {}) {
  return new Promise((coz, reddet) => {
    let bitti = false;
    const bitir = (islem) => {
      if (bitti) return;
      bitti = true;
      clearTimeout(zamanlayici);
      islem();
    };
    let cocuk;
    try {
      cocuk = spawn(exe, argumanlar, {
        cwd,
        env: kisitliOrtam(ortam),
        windowsHide: true,
        stdio: ['pipe', 'pipe', 'pipe'],
      });
    } catch (hata) {
      reddet(new Error(`${sonucYolu(exe)} başlatılamadı (${hata.code ?? hata.message})`));
      return;
    }
    const stdout = [];
    const stderr = [];
    let zamanAsimi = false;
    const zamanlayici = setTimeout(() => {
      zamanAsimi = true;
      try {
        cocuk.kill();
      } catch {
        // süreç zaten çıkmış
      }
    }, zamanAsimiMs);
    cocuk.stdout.on('data', (parca) => stdout.push(parca));
    cocuk.stderr.on('data', (parca) => stderr.push(parca));
    cocuk.stdin.on('error', () => {
      // süreç girdiyi okumadan çıkarsa EPIPE gelir; sonuç 'close' olayında değerlendirilir
    });
    cocuk.once('error', (hata) => {
      bitir(() => reddet(new Error(`${sonucYolu(exe)} çalıştırılamadı (${hata.code ?? hata.message})`)));
    });
    cocuk.once('close', (kod, sinyal) => {
      bitir(() => {
        if (zamanAsimi) {
          reddet(new Error(`${sonucYolu(exe)} zaman aşımı (${zamanAsimiMs} ms)`));
          return;
        }
        coz({
          status: kod,
          signal: sinyal,
          stdout: Buffer.concat(stdout).toString('utf8'),
          stderr: Buffer.concat(stderr).toString('utf8'),
        });
      });
    });
    if (girdi !== undefined) cocuk.stdin.end(Buffer.from(girdi, 'utf8'));
    else cocuk.stdin.end();
  });
}

// Boru kullanmayan bir çocuğun çıkışını bekler: 'exit' olayı beklenir, 'close' DEĞİL (pg_ctl çıkınca torun postgres
// süreci dosya tanıtıcısını tutmaya devam eder). Zaman aşımında süreç öldürülür ve hata fırlatılır.
function cikisiBekle(cocuk, exe, zamanAsimiMs) {
  return new Promise((coz, reddet) => {
    let bitti = false;
    const bitir = (islem) => {
      if (bitti) return;
      bitti = true;
      clearTimeout(zamanlayici);
      islem();
    };
    let zamanAsimi = false;
    const zamanlayici = setTimeout(() => {
      zamanAsimi = true;
      try {
        cocuk.kill();
      } catch {
        // süreç zaten çıkmış
      }
    }, zamanAsimiMs);
    cocuk.once('error', (hata) => {
      bitir(() => reddet(new Error(`${sonucYolu(exe)} çalıştırılamadı (${hata.code ?? hata.message})`)));
    });
    cocuk.once('exit', (kod, sinyal) => {
      bitir(() => {
        if (zamanAsimi) {
          reddet(new Error(`${sonucYolu(exe)} zaman aşımı (${zamanAsimiMs} ms)`));
          return;
        }
        coz({ status: kod, signal: sinyal });
      });
    });
  });
}

// stdout ve stderr dosyaya EKLENİR (boru yok).
export function calistirDosyaya(exe, argumanlar, { ortam, zamanAsimiMs = 90000, cwd, dosya }) {
  fs.mkdirSync(path.dirname(dosya), { recursive: true });
  const fd = fs.openSync(dosya, 'a');
  let cocuk;
  try {
    cocuk = spawn(exe, argumanlar, {
      cwd,
      env: kisitliOrtam(ortam),
      windowsHide: true,
      stdio: ['ignore', fd, fd],
    });
  } finally {
    // Tanıtıcı çocuğa devredildi; ebeveyndeki kopya hemen kapatılır.
    fs.closeSync(fd);
  }
  return cikisiBekle(cocuk, exe, zamanAsimiMs);
}

// stdio tamamen yok sayılır (boru ve dosya yok): çıkış kodundan başka bilgi gerekmeyen kısa çağrılar için
// (pg_ctl status, postgres --version).
export function calistirSessiz(exe, argumanlar, { ortam, zamanAsimiMs = 30000, cwd } = {}) {
  const cocuk = spawn(exe, argumanlar, { cwd, env: kisitliOrtam(ortam), windowsHide: true, stdio: 'ignore' });
  return cikisiBekle(cocuk, exe, zamanAsimiMs);
}

// 127.0.0.1:port bağlantı kabul ediyor mu? Her deneme zaman aşımlıdır.
export function portAcikMi(port, ms = 1000) {
  return new Promise((coz) => {
    const soket = net.connect({ host: HOST, port });
    const bitir = (acik) => {
      soket.destroy();
      coz(acik);
    };
    soket.setTimeout(ms, () => bitir(false));
    soket.once('connect', () => bitir(true));
    soket.once('error', () => bitir(false));
  });
}

// process.kill(pid, 0): Windows'ta süreç çıkış kodu STILL_ACTIVE değilse ESRCH verir.
export function surecCanliMi(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch (hata) {
    return hata.code === 'EPERM';
  }
}

// Süreç çıkana dek (ESRCH) en çok ms bekler; çıktıysa true.
export async function cikisBekle(pid, ms = 5000) {
  const son = Date.now() + ms;
  while (surecCanliMi(pid)) {
    if (Date.now() >= son) return false;
    await uyku(50);
  }
  return true;
}

// Görüntü adını (küçük harf) tasklist ile okur; bulunamazsa ya da araç çalışmazsa null.
// Çıktı CSV'dir ve ilk iki sütun (ad, pid) yerel ayardan bağımsızdır.
export function surecAdi(pid) {
  const sistemKoku = process.env.SystemRoot ?? 'C:\\Windows';
  return new Promise((coz) => {
    execFile(
      path.join(sistemKoku, 'System32', 'tasklist.exe'),
      ['/FI', `PID eq ${pid}`, '/FO', 'CSV', '/NH'],
      { timeout: 15000, windowsHide: true, encoding: 'utf8' },
      (hata, cikti) => {
        if (hata) {
          coz(null);
          return;
        }
        const eslesme = /^"([^"]+)","(\d+)"/m.exec(String(cikti));
        coz(eslesme && Number(eslesme[2]) === pid ? eslesme[1].toLowerCase() : null);
      },
    );
  });
}

export function pidOku(dosya) {
  try {
    const ilk = fs.readFileSync(dosya, 'utf8').split(/\r?\n/)[0].trim();
    const pid = Number.parseInt(ilk, 10);
    return Number.isInteger(pid) && pid > 0 ? pid : null;
  } catch {
    return null;
  }
}

// Verilen gizli değerleri (en az 8 karakter) ***'a çeviren işlev döndürür; boş değerler atlanır.
export function maskeleyiciYap(degerler) {
  const gecerli = degerler.filter((d) => typeof d === 'string' && d.length >= 8);
  return (metin) => {
    let sonuc = String(metin);
    for (const deger of gecerli) sonuc = sonuc.split(deger).join('***');
    return sonuc;
  };
}
