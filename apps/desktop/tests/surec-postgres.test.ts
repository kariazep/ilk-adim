// PostgreSQL süreç denetçisi — gerçek ikililerle bütünleşik testler (Y6-2 kartı A4, G5, G6, G7, G12).
// Her kök os.tmpdir() altında tek kullanımlıktır; her test kendi sunucusunu durdurur, kök sonunda silinir.
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { postgresDenetcisi, type PostgresDenetcisi } from '../src/cekirdek/surec/postgres.ts';
import { dinleyenSurec, SurecHatasi, VeriKokuKullanimdaHatasi, surecCanliMi } from '../src/cekirdek/surec/ortak.ts';
import type { Yollar } from '../src/cekirdek/yollar.ts';
import type { VeritabaniSirlari } from '../src/cekirdek/vt-sirlari.ts';
import {
  dinle,
  geciciKok,
  kapat,
  kimlikCanliMi,
  metinGecenDosyalar,
  portAcikMi,
  surecKimligi,
  yerelAdresler,
} from './yardimci/gecici-kok.ts';

type Kok = Awaited<ReturnType<typeof geciciKok>>;

const UZUN = 180_000;

// Sistemin ANSI kod sayfası, kayıt defterinden (`HKLM\SYSTEM\CurrentControlSet\Control\Nls\CodePage`, değer `ACP`);
// okunamazsa null. Türkçe harfli program yolu testi yalnız 1254'te koşar: GitHub'ın koşucusunda (kod sayfası büyük
// olasılıkla 1254 değil) initdb bu yolda düştü (Y8-7b bulgu 6). Bu bilgisayar 1254'tür; test burada atlanmaz.
function sistemKodSayfasi(): string | null {
  const reg = path.join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'reg.exe');
  const sonuc = spawnSync(reg, ['query', 'HKLM\\SYSTEM\\CurrentControlSet\\Control\\Nls\\CodePage', '/v', 'ACP'], {
    encoding: 'latin1',
    windowsHide: true,
    timeout: 30_000,
  });
  const eslesme = /\bACP\s+REG_SZ\s+(\d+)/.exec(sonuc.stdout ?? '');
  return eslesme ? eslesme[1] : null;
}

const KOD_SAYFASI = sistemKodSayfasi();
const TURKCE_KOD_SAYFASI = KOD_SAYFASI === '1254';
const TURKCE_YOL_BASLIGI =
  'Türkçe program yolu (bağlantı klasörü "Öğrenci Şube İı") → kumeKur, baslat, select 1, durdur başarır' +
  (TURKCE_KOD_SAYFASI ? '' : ` — ATLANDI: sistemin kod sayfası ${KOD_SAYFASI ?? 'okunamadı'}, 1254 değil`);

function sirDegerleri(sirlar: VeritabaniSirlari): string[] {
  return [sirlar.postgresParolasi, sirlar.authenticatorParolasi, sirlar.jwtGizlisi];
}

function postmasterPidOku(yollar: Yollar): number | null {
  try {
    const ilk = fs.readFileSync(path.join(yollar.pgKumesi, 'postmaster.pid'), 'utf8').split(/\r?\n/)[0].trim();
    return /^\d+$/.test(ilk) ? Number(ilk) : null;
  } catch {
    return null;
  }
}

async function yakala(is: () => Promise<unknown>): Promise<unknown> {
  try {
    await is();
  } catch (hata) {
    return hata;
  }
  return null;
}

describe('postgresDenetcisi — tek küme üzerinde yaşam döngüsü ve sorgular', () => {
  let kok: Kok;
  let denetci: PostgresDenetcisi;

  beforeAll(async () => {
    kok = await geciciKok();
    denetci = postgresDenetcisi({ yollar: kok.yollar, sirlar: kok.sirlar });
  });

  afterAll(async () => {
    await denetci?.durdur();
    await kok?.temizle();
  }, UZUN);

  it('durum yok → kumeKur → durmus → baslat → calisiyor → durdur → durmus; select 1 döner; sır diske yazılmaz', async () => {
    expect(await denetci.durum()).toBe('yok');
    await denetci.kumeKur();
    const calisma = fs.existsSync(kok.yollar.calismaDizini) ? fs.readdirSync(kok.yollar.calismaDizini) : [];
    expect(calisma).toEqual([]);
    expect(await denetci.durum()).toBe('durmus');

    const port = await denetci.baslat();
    expect(await denetci.durum()).toBe('calisiyor');
    const sonuc = await denetci.psql('select 1');
    expect(sonuc.cikisKodu).toBe(0);
    expect(sonuc.stdout.trim()).toBe('1');

    await denetci.durdur();
    expect(await denetci.durum()).toBe('durmus');
    expect(await portAcikMi(port)).toBe(false);

    const sirlar = sirDegerleri(kok.sirlar);
    for (const klasor of [kok.yollar.pgKumesi, kok.yollar.calismaDizini, kok.yollar.gunlukDizini]) {
      expect(metinGecenDosyalar(klasor, sirlar)).toEqual([]);
    }
  }, UZUN);

  it('dinleme yalnız 127.0.0.1; kodlama UTF8; saat dilimi UTC', async () => {
    const port = await denetci.baslat();
    const sonuc = await denetci.psql('show listen_addresses; show server_encoding; show timezone;');
    expect(sonuc.cikisKodu).toBe(0);
    expect(sonuc.stdout.trim().split('\n')).toEqual(['127.0.0.1', 'UTF8', 'UTC']);
    const adresler = await yerelAdresler(port);
    expect(adresler.length).toBeGreaterThan(0);
    expect(new Set(adresler)).toEqual(new Set([`127.0.0.1:${port}`]));
  }, UZUN);

  it('yanlış parolalı ikinci denetçinin psql çağrısı 0 dışı çıkış verir (parolasız giriş yok)', async () => {
    await denetci.baslat();
    const yanlis = postgresDenetcisi({
      yollar: kok.yollar,
      sirlar: { ...kok.sirlar, postgresParolasi: `${kok.sirlar.postgresParolasi.slice(1)}X` },
    });
    const sonuc = await yanlis.psql('select 1');
    expect(sonuc.cikisKodu).not.toBe(0);
    expect(sonuc.stdout.trim()).not.toBe('1');
  }, UZUN);

  it('Türkçe metin bozulmadan gidip döner', async () => {
    await denetci.baslat();
    const sonuc = await denetci.psql("select 'ğüşiöçİı'");
    expect(sonuc.cikisKodu).toBe(0);
    expect(sonuc.stdout.trim()).toBe('ğüşiöçİı');
  }, UZUN);

  it('SQL hatasında cikisKodu 3 döner, fırlatmaz; stderr içinde parola geçmez', async () => {
    await denetci.baslat();
    const sonuc = await denetci.psql(`selec '${kok.sirlar.postgresParolasi}'`);
    expect(sonuc.cikisKodu).toBe(3);
    expect(sonuc.stderr).toContain('syntax error');
    expect(sonuc.stderr).toContain('***');
    for (const deger of sirDegerleri(kok.sirlar)) {
      expect(sonuc.stderr.includes(deger)).toBe(false);
      expect(sonuc.stdout.includes(deger)).toBe(false);
    }
  }, UZUN);

  it('hata veren ifade ve do bloğu sırrı sunucu günlüğüne yazdırmaz; log_min_error_statement panic, log_error_verbosity terse', async () => {
    await denetci.baslat();
    const sirlar = sirDegerleri(kok.sirlar);
    // (a) içinde sır geçen, hata veren düz ifade: ifade metni günlüğe STATEMENT satırıyla yazılabilir.
    const duz = await denetci.psql(
      `select '${kok.sirlar.jwtGizlisi}', '${kok.sirlar.postgresParolasi}' from olmayan_tablo_g16`,
    );
    // (b) gövdesindeki SQL ifadesi hata veren do bloğu: bağlam günlüğe CONTEXT satırıyla yazılabilir.
    const blok = await denetci.psql(
      `do $$ begin create role postgres login password '${kok.sirlar.authenticatorParolasi}'; end $$;`,
    );
    expect(duz.cikisKodu).toBe(3);
    expect(blok.cikisKodu).toBe(3);
    for (const sonuc of [duz, blok]) {
      for (const deger of sirlar) {
        expect.soft(sonuc.stderr.includes(deger), 'psql stderr maskelenmemiş').toBe(false);
        expect.soft(sonuc.stdout.includes(deger), 'psql stdout maskelenmemiş').toBe(false);
      }
    }
    for (const klasor of [kok.yollar.pgKumesi, kok.yollar.calismaDizini, kok.yollar.gunlukDizini]) {
      expect.soft(metinGecenDosyalar(klasor, sirlar), `sır geçen dosyalar: ${path.basename(klasor)}`).toEqual([]);
    }
    const ayarlar = await denetci.psql('show log_min_error_statement; show log_error_verbosity;');
    expect.soft(ayarlar.stdout.trim().split('\n')).toEqual(['panic', 'terse']);
  }, UZUN);

  it('süre sınırı aşılınca SurecHatasi', async () => {
    await denetci.baslat();
    const hata = await yakala(() => denetci.psql('select pg_sleep(5)', { zamanAsimiMs: 500 }));
    expect(hata).toBeInstanceOf(SurecHatasi);
  }, UZUN);

  it('aynı kökte ikinci denetçinin baslat çağrısı VeriKokuKullanimdaHatasi; ilk sunucu yanıt vermeyi sürdürür', async () => {
    await denetci.baslat();
    const ikinci = postgresDenetcisi({ yollar: kok.yollar, sirlar: kok.sirlar });
    const hata = await yakala(() => ikinci.baslat());
    expect(hata).toBeInstanceOf(VeriKokuKullanimdaHatasi);
    const sonuc = await denetci.psql('select 1');
    expect(sonuc.stdout.trim()).toBe('1');
  }, UZUN);

  it('tercih edilen port doluyken baslat başka portla başarır', async () => {
    await denetci.durdur();
    const dolu = await dinle();
    const tercih = (dolu.address() as { port: number }).port;
    const ozel = postgresDenetcisi({ yollar: { ...kok.yollar, portlar: { pg: tercih, postgrest: 0 } }, sirlar: kok.sirlar });
    try {
      const port = await ozel.baslat();
      expect(port).not.toBe(tercih);
      expect((await ozel.psql('select 1')).stdout.trim()).toBe('1');
    } finally {
      await ozel.durdur();
      await kapat(dolu);
    }
  }, UZUN);

  it('sunucu çalışmıyorken psql SurecHatasi verir', async () => {
    await denetci.durdur();
    const hata = await yakala(() => denetci.psql('select 1'));
    expect(hata).toBeInstanceOf(SurecHatasi);
  }, UZUN);

  it('durdur sonrası port kapalı ve postmaster.pid yok', async () => {
    const port = await denetci.baslat();
    expect(await portAcikMi(port)).toBe(true);
    await denetci.durdur();
    expect(await portAcikMi(port)).toBe(false);
    expect(fs.existsSync(path.join(kok.yollar.pgKumesi, 'postmaster.pid'))).toBe(false);
  }, UZUN);
});

describe('postgresDenetcisi — kurtarma ve silme', () => {
  // Kurulmuş ve durdurulmuş şablon küme; her test kopyasıyla çalışır (initdb bir kez koşar).
  let sablon: Kok;

  beforeAll(async () => {
    sablon = await geciciKok();
    const d = postgresDenetcisi({ yollar: sablon.yollar, sirlar: sablon.sirlar });
    try {
      await d.kumeKur();
    } finally {
      await d.durdur();
    }
  }, UZUN);

  afterAll(async () => {
    await sablon?.temizle();
  }, UZUN);

  async function kopyaKok(): Promise<Kok> {
    const kok = await geciciKok();
    fs.cpSync(sablon.yollar.pgKumesi, kok.yollar.pgKumesi, { recursive: true });
    // Kopya şablonun sırlarıyla açılır (küme o parolayla kuruldu).
    return { ...kok, sirlar: sablon.sirlar };
  }

  async function bayatPidIleBaslat(bayatPid: number): Promise<void> {
    const kok = await kopyaKok();
    const d = postgresDenetcisi({ yollar: kok.yollar, sirlar: kok.sirlar });
    try {
      const icerik = [String(bayatPid), kok.yollar.pgKumesi, '1700000000', '54321', '', '127.0.0.1', '', 'ready', ''];
      fs.writeFileSync(path.join(kok.yollar.pgKumesi, 'postmaster.pid'), icerik.join('\n'));
      expect(await d.durum()).toBe('durmus');
      const port = await d.baslat();
      expect(await d.durum()).toBe('calisiyor');
      expect((await d.psql('select 1')).stdout.trim()).toBe('1');
      expect(postmasterPidOku(kok.yollar)).not.toBe(bayatPid);
      await d.durdur();
      expect(await portAcikMi(port)).toBe(false);
    } finally {
      await d.durdur();
      await kok.temizle();
    }
  }

  // Çıkmış bir çocuğun numarası boş kalmaz: Windows onu paralel koşan başka bir sürece (ör. başka bir testin
  // PostgreSQL'ine) yeniden verebilir. Windows süreç numaraları 4'ün katıdır; 4'e bölünmeyen bir sayı hiçbir
  // sürecin numarası olamaz.
  it('bayat postmaster.pid (ölü süreç numarası) → baslat başarır', async () => {
    const pid = 4_000_001;
    expect(pid % 4).not.toBe(0);
    expect(surecCanliMi(pid)).toBe(false);
    await bayatPidIleBaslat(pid);
  }, UZUN);

  it('port sahibi (A6): portu postmaster dışında bir süreç dinliyorsa baslat SurecHatasi verir, sunucu durur', async () => {
    const kok = await kopyaKok();
    const gorulen: Array<{ port: number; postmaster: number | null }> = [];
    const d = postgresDenetcisi({
      yollar: kok.yollar,
      sirlar: kok.sirlar,
      dinleyenSurec: async (port) => {
        const postmaster = postmasterPidOku(kok.yollar);
        gorulen.push({ port, postmaster });
        return (postmaster ?? 0) + 4;
      },
    });
    try {
      const hata = await yakala(() => d.baslat());
      expect(hata).toBeInstanceOf(SurecHatasi);
      expect(gorulen).toHaveLength(1);
      const { port, postmaster } = gorulen[0];
      expect(postmaster).not.toBeNull();
      expect(surecCanliMi(postmaster as number)).toBe(false);
      expect(await portAcikMi(port)).toBe(false);
      expect(await d.durum()).toBe('durmus');
      expect(fs.existsSync(path.join(kok.yollar.pgKumesi, 'postmaster.pid'))).toBe(false);

      // Dinleyen bulunamazsa (null) da başlatma reddedilir.
      const bos = postgresDenetcisi({ yollar: kok.yollar, sirlar: kok.sirlar, dinleyenSurec: async () => null });
      await d.durdur();
      try {
        expect(await yakala(() => bos.baslat())).toBeInstanceOf(SurecHatasi);
        expect(await bos.durum()).toBe('durmus');
      } finally {
        await bos.durdur();
      }
    } finally {
      await d.durdur();
      await kok.temizle();
    }
  }, UZUN);

  it('port sahibi (A6): gerçek dinleyenSurec postmaster.pid ilk satırındaki numarayı bulur', async () => {
    const kok = await kopyaKok();
    let olculen: number | null = null;
    const d = postgresDenetcisi({
      yollar: kok.yollar,
      sirlar: kok.sirlar,
      dinleyenSurec: async (port) => (olculen = await dinleyenSurec(port)),
    });
    try {
      await d.baslat();
      expect(olculen).not.toBeNull();
      expect(olculen).toBe(postmasterPidOku(kok.yollar));
    } finally {
      await d.durdur();
      await kok.temizle();
    }
  }, UZUN);

  it('bayat postmaster.pid (test sürecinin kendi numarası) → baslat başarır', async () => {
    await bayatPidIleBaslat(process.pid);
  }, UZUN);

  it('yetim sunucu (önceki süreç durdurmadan çıktı) → yeni denetçinin baslat çağrısı başarır, eski postmaster ölür', async () => {
    const kok = await kopyaKok();
    const d = postgresDenetcisi({ yollar: kok.yollar, sirlar: kok.sirlar });
    try {
      const fikstur = path.join(import.meta.dirname, 'fikstur', 'yetim-baslat.ts');
      const cocuk = spawn(process.execPath, [fikstur], { windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] });
      let cikti = '';
      let hataCiktisi = '';
      cocuk.stdout.on('data', (p: Buffer) => (cikti += p.toString('utf8')));
      cocuk.stderr.on('data', (p: Buffer) => (hataCiktisi += p.toString('utf8')));
      const cikis = new Promise<number | null>((coz) => cocuk.once('exit', coz));
      cocuk.stdin.end(JSON.stringify({ yollar: kok.yollar, sirlar: kok.sirlar }));
      const kod = await cikis;
      expect(kod, hataCiktisi.slice(-1500)).toBe(0);
      // 'exit' 'data'dan önce gelebilir: satır gelene dek kısa süre beklenir.
      for (let i = 0; i < 50 && !cikti.includes('\n'); i += 1) await new Promise((coz) => setTimeout(coz, 100));
      const eski = JSON.parse(cikti.trim()) as { port: number; pid: number };
      expect(surecCanliMi(eski.pid)).toBe(true);
      // Ölüm numara + başlangıç anıyla sınanır: eski numara yeni bir sürece verilmiş olabilir (surecKimligi yorumu).
      const eskiKimlik = await surecKimligi(eski.pid);
      expect(await kimlikCanliMi(eskiKimlik)).toBe(true);
      expect(await d.durum()).toBe('calisiyor');

      const port = await d.baslat();
      expect((await d.psql('select 1')).stdout.trim()).toBe('1');
      expect(await kimlikCanliMi(eskiKimlik)).toBe(false);
      expect(postmasterPidOku(kok.yollar)).not.toBe(eski.pid);
      await d.durdur();
      expect(await portAcikMi(port)).toBe(false);
      expect(await portAcikMi(eski.port)).toBe(false);
    } finally {
      await d.durdur();
      await kok.temizle();
    }
  }, UZUN);

  it('kumeyiSil: işaret dosyası olan kümede SurecHatasi, klasör yerinde', async () => {
    const kok = await kopyaKok();
    const d = postgresDenetcisi({ yollar: kok.yollar, sirlar: kok.sirlar });
    try {
      fs.writeFileSync(kok.yollar.kurulumIsareti, '{}\n');
      const hata = await yakala(() => d.kumeyiSil());
      expect(hata).toBeInstanceOf(SurecHatasi);
      expect(fs.existsSync(path.join(kok.yollar.pgKumesi, 'PG_VERSION'))).toBe(true);
      expect(fs.existsSync(kok.yollar.kurulumIsareti)).toBe(true);
    } finally {
      await d.durdur();
      await kok.temizle();
    }
  }, UZUN);

  it('kumeyiSil: işaretsiz ÇALIŞAN kümeyi durdurur ve siler', async () => {
    const kok = await kopyaKok();
    const d = postgresDenetcisi({ yollar: kok.yollar, sirlar: kok.sirlar });
    try {
      const port = await d.baslat();
      await d.kumeyiSil();
      expect(await d.durum()).toBe('yok');
      expect(fs.existsSync(kok.yollar.pgKumesi)).toBe(false);
      expect(await portAcikMi(port)).toBe(false);
    } finally {
      await d.durdur();
      await kok.temizle();
    }
  }, UZUN);

  it('kumeyiSil: yol veri kökünün doğrudan altındaki pg değilse SurecHatasi, klasör yerinde', async () => {
    const kok = await kopyaKok();
    const baska = path.join(kok.yollar.veriKoku, 'baska');
    fs.renameSync(kok.yollar.pgKumesi, baska);
    const d = postgresDenetcisi({ yollar: { ...kok.yollar, pgKumesi: baska }, sirlar: kok.sirlar });
    try {
      const hata = await yakala(() => d.kumeyiSil());
      expect(hata).toBeInstanceOf(SurecHatasi);
      expect(fs.existsSync(path.join(baska, 'PG_VERSION'))).toBe(true);
    } finally {
      await d.durdur();
      await kok.temizle();
    }
  }, UZUN);

  it('dolu klasöre kumeKur → SurecHatasi, klasördeki dosya yerinde', async () => {
    const kok = await geciciKok();
    const d = postgresDenetcisi({ yollar: kok.yollar, sirlar: kok.sirlar });
    try {
      fs.mkdirSync(kok.yollar.pgKumesi, { recursive: true });
      const dosya = path.join(kok.yollar.pgKumesi, 'kullanici-dosyasi.txt');
      fs.writeFileSync(dosya, 'dokunma');
      const hata = await yakala(() => d.kumeKur());
      expect(hata).toBeInstanceOf(SurecHatasi);
      expect(fs.readFileSync(dosya, 'utf8')).toBe('dokunma');
      expect(fs.readdirSync(kok.yollar.pgKumesi)).toEqual(['kullanici-dosyasi.txt']);
    } finally {
      await d.durdur();
      await kok.temizle();
    }
  }, UZUN);

  it.skipIf(!TURKCE_KOD_SAYFASI)(TURKCE_YOL_BASLIGI, async () => {
    const kok = await geciciKok();
    const gercek = kok.yollar.pgKoku;
    const baglanti = path.join(kok.yollar.veriKoku, 'Öğrenci Şube İı');
    fs.symlinkSync(gercek, baglanti, 'junction');
    const d = postgresDenetcisi({ yollar: { ...kok.yollar, pgKoku: baglanti }, sirlar: kok.sirlar });
    try {
      expect(fs.existsSync(path.join(baglanti, 'bin', 'pg_ctl.exe'))).toBe(true);
      await d.kumeKur();
      const port = await d.baslat();
      expect((await d.psql('select 1')).stdout.trim()).toBe('1');
      await d.durdur();
      expect(await portAcikMi(port)).toBe(false);
    } finally {
      await d.durdur();
      // Bağlantı klasörü hedefe dokunmadan kaldırılır; sonra kök silinir.
      fs.unlinkSync(baglanti);
      expect(fs.existsSync(path.join(gercek, 'bin', 'pg_ctl.exe'))).toBe(true);
      await kok.temizle();
    }
  }, UZUN);
});
