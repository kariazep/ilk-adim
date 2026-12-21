// Gömülü PostgreSQL kümesinin süreç denetçisi (Y6-2 kartı A4, G3, G5, G6, G7).
//
// Denemedeki ölçülmüş davranış taşındı (spike/yerel-windows/arac/pg-ortak.mjs, uygulama/veritabani.mjs):
//   - Yalnız <pgKoku>\bin altındaki araçlar tam yoluyla çağrılır; PATH'teki başka PostgreSQL kurulumu görünmez.
//   - Sunucu yalnız pg_ctl ile başlar ve yalnız "pg_ctl stop -m fast" ile durur; taskkill yoktur. pg_ctl çıktısı
//     <gunlukDizini>\pg_ctl.log dosyasına, sunucu günlüğü <gunlukDizini>\pg.log dosyasına gider (boru yok).
//   - SQL psql'e yalnız standart girdiden verilir (-f -, PGCLIENTENCODING=UTF8): komut satırı ANSI kod sayfasında
//     Türkçe harfi bozar. Parola yalnız çocuk sürecin PGPASSWORD değişkeninde yaşar; çıktılar maskelenir.
//   - initdb paylaşılan dizin yolunu SQL metnine gömer: <pgKoku>\share ASCII değilse <calisma>\pgshare altına
//     kopyalanır, -L ile verilir ve initdb biter bitmez silinir.
//   - Parola initdb'ye yalnız --pwfile ile verilebilir (G3 istisnası): dosya <calisma> altında yaratılır, initdb
//     biter bitmez (hata olsa da) silinir.
//   - G16: log_min_error_statement = panic ve log_error_verbosity = terse; hata veren ifadenin metni (STATEMENT) ve
//     PL/pgSQL bağlamı (CONTEXT) içindeki sır pg.log'a, yani diske yazılmaz.
//   - Y6-4 kartı A6: pg_ctl start sonrası portu dinleyen süreç postmaster.pid ilk satırındaki numara olmalıdır;
//     değilse sunucu durdurulur ve SurecHatasi.
// Örnek kilidi (G5): kumeKur, kumeyiSil ve baslat'tan ilk çağrılanı alır, durdur bırakır. psql ve durum kilit almaz.
// İçe aktarmak yan etki üretmez.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { maskele, type VeritabaniSirlari } from '../vt-sirlari.ts';
import type { Yollar } from '../yollar.ts';
import {
  bosPortSec,
  calistir,
  calistirAkis,
  calistirDosyaya,
  calistirSessiz,
  dinleyenSurec,
  dosyaKuyrugu,
  HOST,
  ornekKilidiAl,
  pidOku,
  SurecHatasi,
  VeriKokuKullanimdaHatasi,
} from './ortak.ts';

export type KumeDurumu = 'yok' | 'durmus' | 'calisiyor'; // pg_ctl status 4 / 3 / 0

export interface PsqlSonucu {
  cikisKodu: number;
  stdout: string;
  stderr: string;
}

export interface PostgresDenetcisi {
  durum(): Promise<KumeDurumu>;
  kumeKur(): Promise<void>;
  kumeyiSil(): Promise<void>;
  baslat(): Promise<number>;
  durdur(): Promise<void>;
  psql(sql: string, secenek?: { tekIslem?: boolean; zamanAsimiMs?: number }): Promise<PsqlSonucu>;
  // Y8-2 kartı A1, G12. pg_dump -Fc -C -Z zstd:3 ikili akışı; her parçada `yaz` beklenir (geri basınç). `yaz` hata
  // verirse süreç sonlandırılır ve o hata fırlar; çıkış 0 değilse SurecHatasi (yalnız adım ve çıkış kodu).
  dokumAl(yaz: (parca: Buffer) => Promise<void>): Promise<void>;
  // pg_restore -d template1 -C --clean --if-exists --exit-on-error; döküm standart girdiden. Hata kuralı dokumAl'ınki.
  dokumYukle(kaynak: AsyncIterable<Uint8Array>): Promise<void>;
}

const KULLANICI = 'postgres';
const VERITABANI = 'postgres';
const INITDB_SURESI_MS = 300_000;
const PG_CTL_SURESI_MS = 90_000;
const DURUM_SURESI_MS = 30_000;
const PSQL_SURESI_MS = 120_000;
const DOKUM_SURESI_MS = 1_800_000;
const GUNLUK_KUYRUGU = 1000;
const SILME = { recursive: true, force: true, maxRetries: 20, retryDelay: 250 } as const;

function asciiMi(metin: string): boolean {
  return /^[\x20-\x7e]*$/.test(metin);
}

export function postgresDenetcisi(girdi: {
  yollar: Yollar;
  sirlar: VeritabaniSirlari;
  dinleyenSurec?: typeof dinleyenSurec; // yalnız sınamada sahtesi verilir
}): PostgresDenetcisi {
  const { yollar, sirlar } = girdi;
  const portSahibi = girdi.dinleyenSurec ?? dinleyenSurec;
  const bin = path.join(yollar.pgKoku, 'bin');
  const initdb = path.join(bin, 'initdb.exe');
  const pgCtl = path.join(bin, 'pg_ctl.exe');
  const psqlExe = path.join(bin, 'psql.exe');
  const pgDump = path.join(bin, 'pg_dump.exe');
  const pgRestore = path.join(bin, 'pg_restore.exe');
  const sunucuGunlugu = path.join(yollar.gunlukDizini, 'pg.log');
  const pgCtlGunlugu = path.join(yollar.gunlukDizini, 'pg_ctl.log');

  let kilit: Promise<() => Promise<void>> | null = null;
  let kendiPortu: number | null = null;

  const maskeli = (metin: string): string => maskele(metin.replace(/\r\n/g, '\n'), sirlar);

  function kilitAl(): Promise<() => Promise<void>> {
    if (kilit === null) {
      const alinan = ornekKilidiAl(yollar.veriKoku);
      kilit = alinan;
      alinan.catch(() => {
        if (kilit === alinan) kilit = null;
      });
    }
    return kilit;
  }

  async function kilidiBirak(): Promise<void> {
    const elde = kilit;
    kilit = null;
    if (elde === null) return;
    try {
      await (await elde)();
    } catch {
      // kilit hiç alınamamıştı
    }
  }

  function ikilileriDenetle(adim: string): void {
    for (const exe of [initdb, pgCtl, psqlExe]) {
      if (!fs.existsSync(exe)) throw new SurecHatasi(adim, `PostgreSQL ikilisi yok: ${exe}`);
    }
  }

  function gunlukAyrintisi(): string {
    return maskeli(`${dosyaKuyrugu(pgCtlGunlugu, GUNLUK_KUYRUGU, 'ansi')}\n${dosyaKuyrugu(sunucuGunlugu, GUNLUK_KUYRUGU, 'utf8')}`);
  }

  // postmaster.pid dördüncü satırı dinlenen porttur; dosya yoksa sunucu çalışmıyordur.
  function pidDosyasindakiPort(): number | null {
    try {
      const satirlar = fs.readFileSync(path.join(yollar.pgKumesi, 'postmaster.pid'), 'utf8').split(/\r?\n/);
      const port = Number(satirlar[3]?.trim());
      return Number.isInteger(port) && port > 0 ? port : null;
    } catch {
      return null;
    }
  }

  async function durum(): Promise<KumeDurumu> {
    const kod = await calistirSessiz(pgCtl, ['-D', yollar.pgKumesi, 'status'], {
      adim: 'durum',
      zamanAsimiMs: DURUM_SURESI_MS,
    });
    if (kod === 0) return 'calisiyor';
    if (kod === 3) return 'durmus';
    if (kod === 4) return 'yok';
    throw new SurecHatasi('durum', 'pg_ctl status beklenmeyen kod döndürdü', { cikisKodu: kod });
  }

  async function pgCtlDurdur(adim: string): Promise<void> {
    const kod = await calistirDosyaya(pgCtl, ['-D', yollar.pgKumesi, '-m', 'fast', '-w', '-t', '60', 'stop'], {
      adim,
      zamanAsimiMs: PG_CTL_SURESI_MS,
      dosya: pgCtlGunlugu,
    });
    if (kod !== 0) {
      throw new SurecHatasi(adim, 'pg_ctl stop başarısız', { cikisKodu: kod, ayrinti: gunlukAyrintisi() });
    }
  }

  async function initdbKos(): Promise<void> {
    const paylasilan = path.join(yollar.pgKoku, 'share');
    const kopyaGerekli = !asciiMi(paylasilan);
    if (kopyaGerekli && !asciiMi(yollar.paylasilanKopya)) {
      throw new SurecHatasi('kumeKur', 'PostgreSQL paylaşılan dizini de veri kökü de ASCII değil');
    }
    fs.mkdirSync(yollar.calismaDizini, { recursive: true });
    const parolaDosyasi = path.join(yollar.calismaDizini, `initdb-${crypto.randomBytes(8).toString('hex')}.tmp`);
    try {
      if (kopyaGerekli) {
        await fs.promises.rm(yollar.paylasilanKopya, SILME);
        await fs.promises.cp(paylasilan, yollar.paylasilanKopya, { recursive: true });
      }
      fs.writeFileSync(parolaDosyasi, sirlar.postgresParolasi, { encoding: 'utf8', flag: 'wx' });
      const sonuc = await calistir(
        initdb,
        [
          '-D',
          yollar.pgKumesi,
          ...(kopyaGerekli ? ['-L', yollar.paylasilanKopya] : []),
          '--encoding=UTF8',
          '--locale-provider=icu',
          '--icu-locale=en-US',
          '--locale=en-US',
          `--username=${KULLANICI}`,
          `--pwfile=${parolaDosyasi}`,
          '--auth-host=scram-sha-256',
          '--auth-local=scram-sha-256',
        ],
        { adim: 'kumeKur', zamanAsimiMs: INITDB_SURESI_MS, kodlama: 'ansi' },
      );
      if (sonuc.cikisKodu !== 0) {
        throw new SurecHatasi('kumeKur', 'initdb başarısız', {
          cikisKodu: sonuc.cikisKodu,
          ayrinti: maskeli(`${sonuc.stdout}\n${sonuc.stderr}`),
        });
      }
    } finally {
      fs.rmSync(parolaDosyasi, { force: true });
      if (kopyaGerekli) await fs.promises.rm(yollar.paylasilanKopya, SILME);
    }
  }

  return {
    durum,

    async kumeKur() {
      await kilitAl();
      if (fs.existsSync(yollar.pgKumesi) && fs.readdirSync(yollar.pgKumesi).length > 0) {
        throw new SurecHatasi('kumeKur', `küme klasörü boş değil, dokunulmadı: ${yollar.pgKumesi}`);
      }
      ikilileriDenetle('kumeKur');
      await initdbKos();
      // Port kümeye yazılmaz: her başlatmada seçilip komut satırından verilir.
      const ayarDosyasi = path.join(yollar.pgKumesi, 'postgresql.conf');
      const mevcut = fs.readFileSync(ayarDosyasi, 'utf8');
      const ek = [
        `listen_addresses = '${HOST}'`,
        "timezone = 'UTC'",
        "log_timezone = 'UTC'",
        'log_min_error_statement = panic',
        'log_error_verbosity = terse',
      ];
      fs.appendFileSync(ayarDosyasi, `${mevcut.endsWith('\n') ? '' : '\n'}${ek.join('\n')}\n`, 'utf8');
    },

    // G7: yalnız kurulumu hiç tamamlanmamış (işaretsiz) küme silinir; yol <veriKoku>\pg olmalıdır.
    async kumeyiSil() {
      const kume = path.resolve(yollar.pgKumesi);
      const dogruYer =
        path.dirname(kume).toLowerCase() === path.resolve(yollar.veriKoku).toLowerCase() &&
        path.basename(kume).toLowerCase() === 'pg';
      if (!dogruYer) throw new SurecHatasi('kumeyiSil', `yalnız <veri kökü>\\pg silinebilir: ${yollar.pgKumesi}`);
      await kilitAl();
      if (fs.existsSync(yollar.kurulumIsareti)) {
        throw new SurecHatasi('kumeyiSil', 'kurulumu tamamlanmış küme silinmez (kurulum işareti var)');
      }
      if (!fs.existsSync(kume)) return;
      if ((await durum()) === 'calisiyor') await pgCtlDurdur('kumeyiSil');
      kendiPortu = null;
      // Yetim süreçler kapanırken dosyalar kısa süre meşgul kalır: silme yeniden dener.
      await fs.promises.rm(kume, SILME);
    },

    async baslat() {
      await kilitAl();
      ikilileriDenetle('baslat');
      const simdiki = await durum();
      if (simdiki === 'yok') throw new SurecHatasi('baslat', `küme kurulu değil: ${yollar.pgKumesi}`);
      if (simdiki === 'calisiyor') {
        // Bu denetçinin başlattığı sunucu ise olduğu gibi kalır; değilse sahipsiz (yetim) sunucudur ve durdurulur (G6).
        if (kendiPortu !== null && pidDosyasindakiPort() === kendiPortu) return kendiPortu;
        await pgCtlDurdur('baslat');
      }
      const port = await bosPortSec(yollar.portlar.pg);
      fs.mkdirSync(yollar.gunlukDizini, { recursive: true });
      const kod = await calistirDosyaya(
        pgCtl,
        ['-D', yollar.pgKumesi, '-l', sunucuGunlugu, '-o', `-p ${port}`, '-w', '-t', '60', 'start'],
        { adim: 'baslat', zamanAsimiMs: PG_CTL_SURESI_MS, dosya: pgCtlGunlugu },
      );
      if (kod !== 0) {
        throw new SurecHatasi('baslat', 'pg_ctl start başarısız', { cikisKodu: kod, ayrinti: gunlukAyrintisi() });
      }
      // Güvenlik girdisi 3 (A6): portu dinleyen süreç postmaster.pid'deki sunucu olmalı.
      const postmaster = pidOku(path.join(yollar.pgKumesi, 'postmaster.pid'));
      const sahip = await portSahibi(port).catch(() => undefined);
      if (postmaster === null || sahip !== postmaster) {
        await pgCtlDurdur('baslat');
        throw new SurecHatasi(
          'baslat',
          `port ${port} PostgreSQL sunucusu tarafından dinlenmiyor (${sahip === undefined ? 'okunamadı' : String(sahip)})`,
        );
      }
      kendiPortu = port;
      return port;
    },

    // Kilidi başka bir örnek tutuyorsa onun sunucusuna dokunulmaz.
    async durdur() {
      try {
        await kilitAl();
      } catch (hata) {
        if (hata instanceof VeriKokuKullanimdaHatasi) return;
        throw hata;
      }
      try {
        if ((await durum()) === 'calisiyor') await pgCtlDurdur('durdur');
      } finally {
        kendiPortu = null;
        await kilidiBirak();
      }
    },

    async psql(sql, secenek = {}) {
      const port = pidDosyasindakiPort();
      if (port === null) throw new SurecHatasi('psql', 'sunucu çalışmıyor');
      const argumanlar = ['-h', HOST, '-p', String(port), '-U', KULLANICI, '-d', VERITABANI, '-X', '-At'];
      argumanlar.push('-v', 'ON_ERROR_STOP=1');
      if (secenek.tekIslem === true) argumanlar.push('--single-transaction');
      argumanlar.push('-f', '-');
      const sonuc = await calistir(psqlExe, argumanlar, {
        adim: 'psql',
        zamanAsimiMs: secenek.zamanAsimiMs ?? PSQL_SURESI_MS,
        girdi: sql.endsWith('\n') ? sql : `${sql}\n`,
        ortam: { PGPASSWORD: sirlar.postgresParolasi, PGCLIENTENCODING: 'UTF8', PGCONNECT_TIMEOUT: '15' },
      });
      return { cikisKodu: sonuc.cikisKodu ?? -1, stdout: maskeli(sonuc.stdout), stderr: maskeli(sonuc.stderr) };
    },

    async dokumAl(yaz) {
      await dokumAraci('dokumAl', pgDump, ['-d', VERITABANI, '-Fc', '-C', '-Z', 'zstd:3'], { cikti: yaz });
    },

    async dokumYukle(kaynak) {
      await dokumAraci('dokumYukle', pgRestore, ['-d', 'template1', '-C', '--clean', '--if-exists', '--exit-on-error'], {
        girdi: kaynak,
      });
    },
  };

  // G12: aracın çıktısı hiçbir yere yazılmaz; hata yalnız adımı ve çıkış kodunu taşır.
  async function dokumAraci(
    adim: string,
    exe: string,
    argumanlar: string[],
    akis: { cikti?: (parca: Buffer) => Promise<void>; girdi?: AsyncIterable<Uint8Array> },
  ): Promise<void> {
    if (!fs.existsSync(exe)) throw new SurecHatasi(adim, `PostgreSQL ikilisi yok: ${path.basename(exe)}`);
    const port = pidDosyasindakiPort();
    if (port === null) throw new SurecHatasi(adim, 'sunucu çalışmıyor');
    const kod = await calistirAkis(exe, ['-h', HOST, '-p', String(port), '-U', KULLANICI, '-w', ...argumanlar], {
      adim,
      zamanAsimiMs: DOKUM_SURESI_MS,
      ortam: { PGPASSWORD: sirlar.postgresParolasi, PGCLIENTENCODING: 'UTF8', PGCONNECT_TIMEOUT: '15' },
      ...akis,
    });
    if (kod !== 0) throw new SurecHatasi(adim, `${path.basename(exe)} başarısız`, { cikisKodu: kod });
  }
}
