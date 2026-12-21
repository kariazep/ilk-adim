// Süreç denetçisinin ortak parçaları (Y6-2 kartı A3, G4, G5): hata türleri, port seçimi, örnek kilidi ve
// postgres.ts / postgrest.ts'in kullandığı paket içi yardımcılar.
//
// Denemede ölçülmüş kurallar (hafıza windows-acp-turkce-yol-tuzaklari):
//   - Çocuk süreçlerin PATH'i yalnız %SystemRoot%\System32 ve %SystemRoot%'tur: makinede sistem PostgreSQL 18'i
//     PATH'tedir ve DLL'leri yanlış ikiliye yüklenebilir. Dışarıdan gelen PG* değişkenleri de taşınmaz
//     (PGOPTIONS, PGPORT gibi bir değer bağlantıyı sessizce değiştirmesin).
//   - Her süreç çağrısı süre sınırlıdır: eksik DLL iletişim kutusu açar ve süreci askıda bırakır.
//   - initdb ve pg_ctl çıktısı ANSI (windows-1254) baytlıdır; psql çıktısı PGCLIENTENCODING=UTF8 ile UTF-8'dir.
//   - pg_ctl postgres.exe'yi tutamaç kalıtımıyla başlatır: çıktısı boruya bağlanırsa torun süreç borunun tutamacını
//     devralır ve çağıran dosya sonunu sonsuza dek bekler. Bu yüzden pg_ctl ve postgrest çıktısı DOSYAYA gider.
// İçe aktarmak yan etki üretmez.
import { execFile, spawn, type ChildProcess } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { TextDecoder } from 'node:util';

export const HOST = '127.0.0.1';
const AYRINTI_SINIRI = 2000;

export class VeriKokuKullanimdaHatasi extends Error {
  constructor(veriKoku: string) {
    super(`Bu veri kökü başka bir İLK ADIM örneği tarafından kullanılıyor: ${veriKoku}`);
    this.name = 'VeriKokuKullanimdaHatasi';
  }
}

// ayrinti çağıran tarafından maskelenmiş olarak verilir (vt-sirlari maskele); burada yalnız kesilir.
export class SurecHatasi extends Error {
  adim: string;
  cikisKodu: number | null;
  ayrinti: string;

  constructor(adim: string, mesaj: string, secenek: { cikisKodu?: number | null; ayrinti?: string } = {}) {
    super(`${adim}: ${mesaj}`);
    this.name = 'SurecHatasi';
    this.adim = adim;
    this.cikisKodu = secenek.cikisKodu ?? null;
    this.ayrinti = (secenek.ayrinti ?? '').slice(0, AYRINTI_SINIRI);
  }
}

export const uyku = (ms: number): Promise<void> => new Promise((coz) => setTimeout(coz, ms));

function sistemKoku(): string {
  return process.env.SystemRoot ?? 'C:\\Windows';
}

// 127.0.0.1:port bağlantı kabul ediyor mu? Her deneme süre sınırlıdır.
export function portAcikMi(port: number, ms = 1000): Promise<boolean> {
  return new Promise((coz) => {
    const soket = net.connect({ host: HOST, port });
    const bitir = (acik: boolean): void => {
      soket.destroy();
      coz(acik);
    };
    soket.setTimeout(ms, () => bitir(false));
    soket.once('connect', () => bitir(true));
    soket.once('error', () => bitir(false));
  });
}

// 127.0.0.1 üzerinde port açılır ve hemen kapatılır; port 0 ise işletim sisteminin verdiği döner.
function dinleyipKapat(port: number): Promise<number | null> {
  return new Promise((coz) => {
    const sunucu = net.createServer();
    sunucu.once('error', () => coz(null));
    sunucu.listen({ host: HOST, port, exclusive: true }, () => {
      const verilen = (sunucu.address() as net.AddressInfo).port;
      sunucu.close(() => coz(verilen));
    });
  });
}

// Tercih boşsa onu döner; doluysa ya da 0 ise işletim sisteminin verdiği boş portu. "Dolu": bir süreç bağlantı
// kabul ediyor ya da 127.0.0.1'de açılamıyor (başka bir süreç tüm arayüzlerde dinliyor olabilir).
export async function bosPortSec(tercih: number): Promise<number> {
  if (tercih > 0 && !(await portAcikMi(tercih))) {
    const verilen = await dinleyipKapat(tercih);
    if (verilen === tercih) return tercih;
  }
  const verilen = await dinleyipKapat(0);
  if (verilen === null) throw new SurecHatasi('port', '127.0.0.1 üzerinde boş port alınamadı');
  return verilen;
}

// G5: veri kökü başına adlandırılmış kanal. Süreç ölünce işletim sistemi kanalı kendisi bırakır; bayat kilit kalmaz.
// Windows yolları harfe duyarsızdır: özet küçük harfe çevrilmiş mutlak yoldan alınır.
function kilitKanali(veriKoku: string): string {
  const ozet = crypto.createHash('sha256').update(path.resolve(veriKoku).toLowerCase(), 'utf8').digest('hex');
  return `\\\\.\\pipe\\ilkadim-${ozet.slice(0, 16)}`;
}

export function ornekKilidiAl(veriKoku: string): Promise<() => Promise<void>> {
  const kanal = kilitKanali(veriKoku);
  return new Promise((coz, reddet) => {
    const sunucu = net.createServer((soket) => soket.destroy());
    sunucu.once('error', (hata: NodeJS.ErrnoException) => {
      if (hata.code === 'EADDRINUSE') reddet(new VeriKokuKullanimdaHatasi(veriKoku));
      else reddet(new SurecHatasi('kilit', `örnek kilidi alınamadı (${hata.code ?? hata.message})`));
    });
    sunucu.listen(kanal, () => {
      // Kilit süreci ayakta tutmaz: süreç çıkınca kanal da kapanır.
      sunucu.unref();
      let birakildi = false;
      coz(
        () =>
          new Promise<void>((bitti) => {
            if (birakildi) {
              bitti();
              return;
            }
            birakildi = true;
            sunucu.close(() => bitti());
          }),
      );
    });
  });
}

// Çocuk süreç ortamı: süreç ortamı + kısıtlı PATH + ek değişkenler. Girdi nesnesi değişmez.
export function kisitliOrtam(ek: Record<string, string>): NodeJS.ProcessEnv {
  const kok = sistemKoku();
  const ortam: NodeJS.ProcessEnv = {};
  for (const [anahtar, deger] of Object.entries(process.env)) {
    const buyuk = anahtar.toUpperCase();
    if (buyuk === 'PATH' || buyuk.startsWith('PG')) continue;
    ortam[anahtar] = deger;
  }
  ortam.PATH = [path.join(kok, 'System32'), kok].join(';');
  return { ...ortam, ...ek };
}

let ansiCozucu: TextDecoder | null = null;

export function ansiCoz(tampon: Uint8Array): string {
  ansiCozucu ??= new TextDecoder('windows-1254');
  return ansiCozucu.decode(tampon);
}

export interface CalistirSonucu {
  cikisKodu: number | null;
  stdout: string;
  stderr: string;
}

interface CalistirSecenek {
  adim: string;
  zamanAsimiMs: number;
  ortam?: Record<string, string>;
  girdi?: string;
  kodlama?: 'utf8' | 'ansi';
}

function baslatmaHatasi(adim: string, exe: string, hata: unknown): SurecHatasi {
  const kod = (hata as NodeJS.ErrnoException).code ?? (hata as Error).message;
  return new SurecHatasi(adim, `${path.basename(exe)} başlatılamadı (${kod})`);
}

// stdout ve stderr boruyla toplanır; girdi verilirse stdin'e UTF-8 yazılıp kapatılır. Torun süreç başlatan
// araçlarla (pg_ctl, postgrest) KULLANILMAZ. Süre aşılırsa süreç öldürülür ve SurecHatasi fırlatılır.
export function calistir(exe: string, argumanlar: string[], secenek: CalistirSecenek): Promise<CalistirSonucu> {
  const { adim, zamanAsimiMs, ortam = {}, girdi, kodlama = 'utf8' } = secenek;
  return new Promise((coz, reddet) => {
    let cocuk: ChildProcess;
    try {
      cocuk = spawn(exe, argumanlar, { env: kisitliOrtam(ortam), windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] });
    } catch (hata) {
      reddet(baslatmaHatasi(adim, exe, hata));
      return;
    }
    const stdout: Buffer[] = [];
    const stderr: Buffer[] = [];
    let bitti = false;
    let zamanAsimi = false;
    const zamanlayici = setTimeout(() => {
      zamanAsimi = true;
      cocuk.kill();
    }, zamanAsimiMs);
    const bitir = (is: () => void): void => {
      if (bitti) return;
      bitti = true;
      clearTimeout(zamanlayici);
      is();
    };
    const coz8 = (parcalar: Buffer[]): string => {
      const tampon = Buffer.concat(parcalar);
      return kodlama === 'ansi' ? ansiCoz(tampon) : tampon.toString('utf8');
    };
    cocuk.stdout?.on('data', (parca: Buffer) => stdout.push(parca));
    cocuk.stderr?.on('data', (parca: Buffer) => stderr.push(parca));
    // Süreç girdiyi okumadan çıkarsa EPIPE gelir; sonuç 'close' olayında değerlendirilir.
    cocuk.stdin?.on('error', () => undefined);
    cocuk.once('error', (hata) => bitir(() => reddet(baslatmaHatasi(adim, exe, hata))));
    cocuk.once('close', (kod) => {
      bitir(() => {
        if (zamanAsimi) {
          reddet(new SurecHatasi(adim, `${path.basename(exe)} süre sınırını aştı (${zamanAsimiMs} ms)`));
          return;
        }
        coz({ cikisKodu: kod, stdout: coz8(stdout), stderr: coz8(stderr) });
      });
    });
    if (girdi !== undefined) cocuk.stdin?.end(Buffer.from(girdi, 'utf8'));
    else cocuk.stdin?.end();
  });
}

// Boru kullanmayan çocuğun çıkışını bekler: 'exit' beklenir, 'close' DEĞİL (pg_ctl çıkınca torun postgres dosya
// tanıtıcısını tutmayı sürdürür).
function cikisiBekle(cocuk: ChildProcess, adim: string, exe: string, zamanAsimiMs: number): Promise<number | null> {
  return new Promise((coz, reddet) => {
    let bitti = false;
    let zamanAsimi = false;
    const zamanlayici = setTimeout(() => {
      zamanAsimi = true;
      cocuk.kill();
    }, zamanAsimiMs);
    const bitir = (is: () => void): void => {
      if (bitti) return;
      bitti = true;
      clearTimeout(zamanlayici);
      is();
    };
    cocuk.once('error', (hata) => bitir(() => reddet(baslatmaHatasi(adim, exe, hata))));
    cocuk.once('exit', (kod) => {
      bitir(() => {
        if (zamanAsimi) reddet(new SurecHatasi(adim, `${path.basename(exe)} süre sınırını aştı (${zamanAsimiMs} ms)`));
        else coz(kod);
      });
    });
  });
}

// stdout ve stderr verilen dosyaya EKLENİR (boru yok). Çıkış kodunu döner.
export function calistirDosyaya(
  exe: string,
  argumanlar: string[],
  secenek: { adim: string; zamanAsimiMs: number; dosya: string; ortam?: Record<string, string> },
): Promise<number | null> {
  fs.mkdirSync(path.dirname(secenek.dosya), { recursive: true });
  const fd = fs.openSync(secenek.dosya, 'a');
  let cocuk: ChildProcess;
  try {
    cocuk = spawn(exe, argumanlar, { env: kisitliOrtam(secenek.ortam ?? {}), windowsHide: true, stdio: ['ignore', fd, fd] });
  } catch (hata) {
    return Promise.reject(baslatmaHatasi(secenek.adim, exe, hata));
  } finally {
    // Tanıtıcı çocuğa devredildi; ebeveyndeki kopya hemen kapatılır.
    fs.closeSync(fd);
  }
  return cikisiBekle(cocuk, secenek.adim, exe, secenek.zamanAsimiMs);
}

// İkili akışlı çocuk süreç (Y8-2 kartı A1, G12): `girdi` verilirse stdin'e parça parça yazılır (boru dolunca
// beklenir), `cikti` verilirse stdout parçaları sırayla ona verilir ve her çağrı beklenir (geri basınç). stderr yok
// sayılır: aracın iletisi veritabanı satırı taşıyabilir, hiçbir yere yazılmaz. `girdi` ya da `cikti` hata verirse
// süreç sonlandırılır, çıkışı beklenir ve İLK hata olduğu gibi fırlatılır; süre aşılırsa SurecHatasi. Aksi hâlde
// çıkış kodu döner (değerlendirmesi çağıranın). Torun süreç başlatan araçlarla KULLANILMAZ.
export function calistirAkis(
  exe: string,
  argumanlar: string[],
  secenek: {
    adim: string;
    zamanAsimiMs: number;
    ortam?: Record<string, string>;
    girdi?: AsyncIterable<Uint8Array>;
    cikti?: (parca: Buffer) => Promise<void>;
  },
): Promise<number | null> {
  const { adim, zamanAsimiMs, ortam = {}, girdi, cikti } = secenek;
  let cocuk: ChildProcess;
  try {
    cocuk = spawn(exe, argumanlar, {
      env: kisitliOrtam(ortam),
      windowsHide: true,
      stdio: [girdi ? 'pipe' : 'ignore', cikti ? 'pipe' : 'ignore', 'ignore'],
    });
  } catch (hata) {
    return Promise.reject(baslatmaHatasi(adim, exe, hata));
  }
  const hatalar: unknown[] = []; // yalnız ilki fırlatılır
  let zamanAsimi = false;
  let bitti = false;
  const sonlandir = (): void => {
    if (!bitti) cocuk.kill();
  };
  const durdur = (hata: unknown): void => {
    hatalar.push(hata);
    sonlandir();
  };
  const zamanlayici = setTimeout(() => {
    zamanAsimi = true;
    sonlandir();
  }, zamanAsimiMs);
  const cikildi = new Promise<void>((coz) => cocuk.once('exit', () => coz()));
  const kapandi = new Promise<number | null>((coz) => {
    cocuk.once('error', (hata) => {
      // Başlatılamayan süreçte 'close' gelmeyebilir.
      if (cocuk.pid === undefined) {
        hatalar.push(baslatmaHatasi(adim, exe, hata));
        bitti = true;
        coz(null);
      }
    });
    cocuk.once('close', (kod) => {
      bitti = true;
      coz(kod);
    });
  });
  void cikildi.then(() => {
    bitti = true;
  });

  const okuma = (async () => {
    if (!cikti || !cocuk.stdout) return;
    try {
      for await (const parca of cocuk.stdout) await cikti(parca as Buffer);
    } catch (hata) {
      durdur(hata);
    }
  })();

  const yazma = (async () => {
    const stdin = cocuk.stdin;
    if (!girdi || !stdin) return;
    // Süreç girdiyi okumadan çıkarsa EPIPE gelir; sonuç çıkış kodunda değerlendirilir.
    stdin.on('error', () => undefined);
    try {
      for await (const parca of girdi) {
        if (bitti || stdin.destroyed) break;
        if (!stdin.write(parca)) {
          await Promise.race([new Promise<void>((coz) => stdin.once('drain', () => coz())), cikildi]);
        }
      }
      stdin.end();
    } catch (hata) {
      stdin.destroy();
      durdur(hata);
    }
  })();

  return (async () => {
    const kod = await kapandi;
    await Promise.all([okuma, yazma]);
    clearTimeout(zamanlayici);
    if (zamanAsimi) throw new SurecHatasi(adim, `${path.basename(exe)} süre sınırını aştı (${zamanAsimiMs} ms)`);
    if (hatalar.length > 0) throw hatalar[0];
    return kod;
  })();
}

// stdio tamamen yok sayılır; yalnız çıkış kodu okunur (pg_ctl status).
export function calistirSessiz(
  exe: string,
  argumanlar: string[],
  secenek: { adim: string; zamanAsimiMs: number },
): Promise<number | null> {
  let cocuk: ChildProcess;
  try {
    cocuk = spawn(exe, argumanlar, { env: kisitliOrtam({}), windowsHide: true, stdio: 'ignore' });
  } catch (hata) {
    return Promise.reject(baslatmaHatasi(secenek.adim, exe, hata));
  }
  return cikisiBekle(cocuk, secenek.adim, exe, secenek.zamanAsimiMs);
}

// process.kill(pid, 0): Windows'ta süreç yoksa ESRCH; EPERM varlığı gösterir.
export function surecCanliMi(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch (hata) {
    return (hata as NodeJS.ErrnoException).code === 'EPERM';
  }
}

// Süreç çıkana dek en çok ms bekler; çıktıysa true.
export async function cikisBekle(pid: number, ms: number): Promise<boolean> {
  const son = Date.now() + ms;
  while (surecCanliMi(pid)) {
    if (Date.now() >= son) return false;
    await uyku(50);
  }
  return true;
}

// Görüntü adı (küçük harf) tasklist ile okunur; bulunamazsa ya da araç çalışmazsa null. CSV'nin ilk iki sütunu
// (ad, pid) yerel ayardan bağımsızdır.
export function surecAdi(pid: number): Promise<string | null> {
  return new Promise((coz) => {
    execFile(
      path.join(sistemKoku(), 'System32', 'tasklist.exe'),
      ['/FI', `PID eq ${pid}`, '/FO', 'CSV', '/NH'],
      { timeout: 15000, windowsHide: true, encoding: 'latin1' },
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

// `netstat -ano -p TCP` çıktısında 127.0.0.1:<port> ya da 0.0.0.0:<port> dinleyen sürecin numarası; yoksa null.
// Dinleme satırı durum sözcüğüyle (Windows diline göre değişir) DEĞİL, uzak adresin 0.0.0.0:0 olmasıyla tanınır.
// İki satır varsa 127.0.0.1 öne geçer: 127.0.0.1'e gelen bağlantıyı daha dar bağlanan süreç karşılar.
export function dinleyenSureciAyristir(cikti: string, port: number): number | null {
  let genel: number | null = null;
  for (const satir of cikti.split(/\r?\n/)) {
    const sutunlar = satir.trim().split(/\s+/);
    if (sutunlar[0] !== 'TCP' || sutunlar.length < 4 || sutunlar[2] !== '0.0.0.0:0') continue;
    const pid = Number(sutunlar[sutunlar.length - 1]);
    if (!Number.isInteger(pid) || pid <= 0) continue;
    if (sutunlar[1] === `${HOST}:${port}`) return pid;
    if (sutunlar[1] === `0.0.0.0:${port}`) genel ??= pid;
  }
  return genel;
}

// Güvenlik girdisi 3 (Y6-4 kartı A6): portu gerçekten kimin dinlediği. netstat çalışmazsa SurecHatasi.
export function dinleyenSurec(port: number): Promise<number | null> {
  return new Promise((coz, reddet) => {
    execFile(
      path.join(sistemKoku(), 'System32', 'NETSTAT.EXE'),
      ['-ano', '-p', 'TCP'],
      { timeout: 15000, windowsHide: true, encoding: 'buffer', maxBuffer: 16 * 1024 * 1024 },
      (hata, cikti) => {
        if (hata) reddet(new SurecHatasi('port-sahibi', `netstat okunamadı (${hata.code ?? hata.message})`));
        else coz(dinleyenSureciAyristir(ansiCoz(cikti), port));
      },
    );
  });
}

// Dosyanın ilk satırındaki süreç numarası; dosya yoksa ya da bozuksa null.
export function pidOku(dosya: string): number | null {
  try {
    const ilk = fs.readFileSync(dosya, 'utf8').split(/\r?\n/)[0].trim();
    return /^\d+$/.test(ilk) && Number(ilk) > 0 ? Number(ilk) : null;
  } catch {
    return null;
  }
}

// Dosyanın son karakterleri (günlük kuyruğu); yoksa boş dize.
export function dosyaKuyrugu(dosya: string, karakter: number, kodlama: 'utf8' | 'ansi'): string {
  try {
    const tampon = fs.readFileSync(dosya);
    const metin = kodlama === 'ansi' ? ansiCoz(tampon) : tampon.toString('utf8');
    return metin.slice(-karakter);
  } catch {
    return '';
  }
}
