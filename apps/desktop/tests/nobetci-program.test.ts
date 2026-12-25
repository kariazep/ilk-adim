// Oturum sonu yardımcısı ilkadim-nobetci.exe — gerçek program ve gerçek PostgreSQL ile (Y7-6 kartı Evre B, P3).
//
// Yardımcı her koşuda nobetciDerle ile os.tmpdir() altındaki tek kullanımlık klasöre derlenir (.bin\nobetci'ye
// bağımlı değildir). Üst süreç olarak testin kendi başlattığı atılabilir bir Node süreci verilir. Oturum sonu sorusu
// oturum kapatılmadan, yalnız oturumSonuSorusuGonder ile ve yalnız testin başlattığı yardımcının penceresine gider.
// PostgREST yerine geçen süreç, Node'un tek kullanımlık klasöre `postgrest.exe` adıyla kopyalanan ikilisidir (Y9-1c kartı
// P2); gerçek postgrest.exe çalıştırılmaz, yardımcıya yalnız testin yazdığı numara dosyası verilir.
// Testin başlattığı her süreç kendi tanıtıcısıyla (ChildProcess) ve yalnız henüz çıkmamışsa sonlandırılır; çıplak
// numara kullanılmaz, çünkü çıkmış sürecin numarasını Windows başka bir sürece verebilir. Klasörler silinir.
import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { nobetciDerle } from '../arac/nobetci-derle.ts';
import { postgresDenetcisi } from '../src/cekirdek/surec/postgres.ts';
import { geciciKok, kimlikCanliMi, MASAUSTU_KOKU, surecKimligi } from './yardimci/gecici-kok.ts';
import { oturumSonuSorusuGonder } from './yardimci/pencere-iletisi.ts';

const UZUN = 180_000;
const ZAMAN = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z /;

let dizin: string;
let exe: string;
let sahtePostgrest: string;
const baslatilanlar: ChildProcess[] = [];

function ustBaslat(ikili = process.execPath): ChildProcess {
  const ust = spawn(ikili, ['-e', 'setInterval(() => {}, 1 << 30)'], { stdio: 'ignore', windowsHide: true });
  if (ust.pid === undefined) throw new Error('üst süreç başlatılamadı');
  baslatilanlar.push(ust);
  return ust;
}

function nobetciCalistir(ustPid: number, kume: string, gunluk: string, postgrestPid = path.join(dizin, 'yok.pid')): ChildProcess {
  const yardimci = spawn(exe, [String(ustPid), kume, gunluk, postgrestPid], { stdio: 'ignore', windowsHide: true });
  if (yardimci.pid === undefined) throw new Error('yardımcı başlatılamadı');
  baslatilanlar.push(yardimci);
  return yardimci;
}

function satirlar(gunluk: string): string[] {
  if (!fs.existsSync(gunluk)) return [];
  return fs.readFileSync(gunluk, 'utf8').split(/\r?\n/).filter((s) => s !== '');
}

// Her satırın olay adı (zaman damgasından sonraki ilk sözcük).
function olaylar(gunluk: string): string[] {
  return satirlar(gunluk).map((s) => s.split(' ')[1] ?? '');
}

async function olayBekle(gunluk: string, olay: string, sureMs = 15_000): Promise<void> {
  const son = Date.now() + sureMs;
  while (Date.now() < son) {
    if (olaylar(gunluk).includes(olay)) return;
    await new Promise((coz) => setTimeout(coz, 50));
  }
  throw new Error(`${olay} olayı ${sureMs} ms içinde günlüğe düşmedi: ${satirlar(gunluk).join(' | ')}`);
}

function sonlandir(surec: ChildProcess | undefined): void {
  if (surec !== undefined && surec.exitCode === null && surec.signalCode === null) surec.kill();
}

function kumeDurumu(pgKoku: string, kume: string): string {
  const sonuc = spawnSync(path.join(pgKoku, 'bin', 'pg_controldata.exe'), ['-D', kume], {
    encoding: 'latin1',
    timeout: 30_000,
    windowsHide: true,
  });
  const eslesme = /Database cluster state:\s*([^\r\n]+)/.exec(String(sonuc.stdout));
  if (sonuc.status !== 0 || eslesme === null) throw new Error(`pg_controldata okunamadı (çıkış ${sonuc.status})`);
  return eslesme[1].trim();
}

beforeAll(() => {
  const tmp = os.tmpdir();
  if (!/^[\x20-\x7e]*$/.test(tmp)) throw new Error(`Geçici klasör ASCII değil (${tmp})`);
  dizin = fs.mkdtempSync(path.join(tmp, 'ilkadim-nobetci-'));
  exe = path.join(dizin, 'bin', 'ilkadim-nobetci.exe');
  nobetciDerle(exe);
  sahtePostgrest = path.join(dizin, 'sahte', 'postgrest.exe');
  fs.mkdirSync(path.dirname(sahtePostgrest));
  fs.copyFileSync(process.execPath, sahtePostgrest);
}, UZUN);

afterAll(async () => {
  for (const cocuk of baslatilanlar) sonlandir(cocuk);
  if (dizin !== undefined) await fs.promises.rm(dizin, { recursive: true, force: true, maxRetries: 20, retryDelay: 250 });
}, UZUN);

describe('ilkadim-nobetci — oturum sonu sorusu', () => {
  it('PostgreSQL pg_ctl ile açıkken soru gelince küme temiz durur (shut down; hızlı kapanış satırları; soru → boru-yazildi → pid-kalkti)', async () => {
    const kok = await geciciKok();
    const denetci = postgresDenetcisi({ yollar: kok.yollar, sirlar: kok.sirlar });
    let ust: ChildProcess | undefined;
    let yardimci: ChildProcess | undefined;
    try {
      await denetci.kumeKur();
      await denetci.baslat();
      expect(kumeDurumu(kok.yollar.pgKoku, kok.yollar.pgKumesi)).toBe('in production');
      const gunluk = path.join(kok.yollar.gunlukDizini, 'nobetci.log');
      ust = ustBaslat();
      yardimci = nobetciCalistir(ust.pid as number, kok.yollar.pgKumesi, gunluk);
      await olayBekle(gunluk, 'basladi');

      const { yanit } = await oturumSonuSorusuGonder(yardimci.pid as number);
      expect(yanit).not.toBe(0);

      expect(kumeDurumu(kok.yollar.pgKoku, kok.yollar.pgKumesi)).toBe('shut down');
      expect(fs.existsSync(path.join(kok.yollar.pgKumesi, 'postmaster.pid'))).toBe(false);
      const pgLog = fs.readFileSync(path.join(kok.yollar.gunlukDizini, 'pg.log'), 'utf8');
      expect(pgLog).toContain('received fast shutdown request');
      expect(pgLog).toContain('database system is shut down');
      const sira = olaylar(gunluk);
      expect(sira.indexOf('soru')).toBeGreaterThan(sira.indexOf('basladi'));
      expect(sira.indexOf('boru-yazildi')).toBeGreaterThan(sira.indexOf('soru'));
      expect(sira.indexOf('pid-kalkti')).toBeGreaterThan(sira.indexOf('boru-yazildi'));
      expect(sira).not.toContain('sure-asildi');
      for (const satir of satirlar(gunluk)) expect(satir).toMatch(ZAMAN);
    } finally {
      sonlandir(yardimci);
      sonlandir(ust);
      await denetci.durdur();
      await kok.temizle();
    }
  }, UZUN);

  // Y9-1c kartı P2: PostgREST kapanış işaretinden önce durdurulur; hiçbir sonuç işareti engellemez.
  it('postgrest.exe işaretten önce sonlandırılır (soru → postgrest-durdu → boru-yazildi); kenarlarda kimseye dokunulmaz, işaret yine gider', async () => {
    const kok = await geciciKok();
    const denetci = postgresDenetcisi({ yollar: kok.yollar, sirlar: kok.sirlar });
    const pidDosyasi = path.join(dizin, 'postgrest.pid');
    const postgrest = ustBaslat(sahtePostgrest);
    const baska = ustBaslat();
    const postgrestCikti = new Promise<string>((coz) => postgrest.once('exit', () => coz('çıktı')));
    const durumlar: { ad: string; icerik: string | null; olay: string }[] = [
      { ad: 'durdu', icerik: String(postgrest.pid), olay: 'postgrest-durdu' },
      { ad: 'dosya-yok', icerik: null, olay: 'postgrest-yok' },
      { ad: 'bos', icerik: '', olay: 'postgrest-yok' },
      { ad: 'bozuk', icerik: 'abc', olay: 'postgrest-yok' },
      { ad: 'surec-yok', icerik: '2147483644', olay: 'postgrest-yok' },
      { ad: 'baska', icerik: String(baska.pid), olay: 'postgrest-baska' },
      { ad: 'acilamaz', icerik: '4', olay: 'postgrest-hatasi' }, // Windows'un "System" süreci: sonlandırma hakkı verilmez
    ];
    try {
      const baskaKimlik = await surecKimligi(baska.pid as number);
      await denetci.kumeKur();
      for (const { ad, icerik, olay } of durumlar) {
        fs.rmSync(pidDosyasi, { force: true });
        if (icerik !== null) fs.writeFileSync(pidDosyasi, icerik, 'utf8');
        await denetci.baslat();
        const gunluk = path.join(dizin, `postgrest-${ad}.log`);
        const yardimci = nobetciCalistir(baska.pid as number, kok.yollar.pgKumesi, gunluk, pidDosyasi);
        await olayBekle(gunluk, 'basladi');
        const { yanit } = await oturumSonuSorusuGonder(yardimci.pid as number);
        sonlandir(yardimci);
        expect(yanit).not.toBe(0);
        expect({ ad, sira: olaylar(gunluk) }).toEqual({ ad, sira: ['basladi', 'soru', olay, 'boru-yazildi', 'pid-kalkti'] });
        expect(satirlar(gunluk)[2].replace(ZAMAN, '')).toMatch(/^postgrest-(durdu ms=\d+|yok|baska|hatasi kod=\d+)$/);
        expect(kumeDurumu(kok.yollar.pgKoku, kok.yollar.pgKumesi)).toBe('shut down');
        if (ad === 'durdu') {
          const sinir = new Promise<string>((coz) => setTimeout(() => coz('yaşıyor'), 1000));
          expect(await Promise.race([postgrestCikti, sinir])).toBe('çıktı');
        }
      }
      expect(await kimlikCanliMi(baskaKimlik)).toBe(true);
    } finally {
      sonlandir(postgrest);
      sonlandir(baska);
      await denetci.durdur();
      await kok.temizle();
    }
  }, UZUN);

  it('küme çalışmıyorken postgrest.exe sonlandırılmaz', async () => {
    const gunluk = path.join(dizin, 'calismiyor-postgrest.log');
    const pidDosyasi = path.join(dizin, 'calismiyor.pid');
    const postgrest = ustBaslat(sahtePostgrest);
    fs.writeFileSync(pidDosyasi, String(postgrest.pid), 'utf8');
    const yardimci = nobetciCalistir(postgrest.pid as number, path.join(dizin, 'kume-yok'), gunluk, pidDosyasi);
    try {
      const kimlik = await surecKimligi(postgrest.pid as number);
      await olayBekle(gunluk, 'basladi');
      await oturumSonuSorusuGonder(yardimci.pid as number);
      expect(olaylar(gunluk)).toEqual(['basladi', 'soru', 'kume-calismiyor']);
      expect(await kimlikCanliMi(kimlik)).toBe(true);
    } finally {
      sonlandir(yardimci);
      sonlandir(postgrest);
    }
  }, UZUN);

  it('küme çalışmıyorken yanıt 1000 ms altında gelir ve günlükte kume-calismiyor', async () => {
    const gunluk = path.join(dizin, 'calismiyor.log');
    const ust = ustBaslat();
    const yardimci = nobetciCalistir(ust.pid as number, path.join(dizin, 'kume-yok'), gunluk);
    try {
      await olayBekle(gunluk, 'basladi');
      const { yanit, ms } = await oturumSonuSorusuGonder(yardimci.pid as number);
      expect(yanit).not.toBe(0);
      expect(ms).toBeLessThan(1000);
      const sira = olaylar(gunluk);
      expect(sira).toContain('kume-calismiyor');
      expect(sira.indexOf('kume-calismiyor')).toBeGreaterThan(sira.indexOf('soru'));
      expect(sira).not.toContain('boru-yazildi');
    } finally {
      sonlandir(yardimci);
      sonlandir(ust);
    }
  }, UZUN);
});

describe('ilkadim-nobetci — yaşam döngüsü', () => {
  it('basladi satırı üst süreci ve kapanış önceliğini yazar; günlükte yol yoktur', async () => {
    const gunluk = path.join(dizin, 'basladi.log');
    const ust = ustBaslat();
    const yardimci = nobetciCalistir(ust.pid as number, path.join(dizin, 'kume-yok'), gunluk);
    try {
      await olayBekle(gunluk, 'basladi');
      const ilk = satirlar(gunluk)[0];
      expect(ilk).toMatch(ZAMAN);
      expect(ilk.split(' ').slice(1).join(' ')).toBe(`basladi ust=${ust.pid} oncelik=evet`);
      expect(fs.readFileSync(gunluk, 'utf8')).not.toContain(dizin);
    } finally {
      sonlandir(yardimci);
      sonlandir(ust);
    }
  }, UZUN);

  it('üst süreç sonlandırılınca yardımcı 5 sn içinde çıkar (çıkış 0) ve günlükte ust-cikti', async () => {
    const gunluk = path.join(dizin, 'ust.log');
    const ust = ustBaslat();
    const yardimci = nobetciCalistir(ust.pid as number, path.join(dizin, 'kume-yok'), gunluk);
    try {
      const cikis = new Promise<number | null>((coz) => yardimci.once('exit', (kod) => coz(kod)));
      await olayBekle(gunluk, 'basladi');
      const kimlik = await surecKimligi(yardimci.pid as number);
      expect(await kimlikCanliMi(kimlik)).toBe(true);

      ust.kill();
      const son = Date.now() + 5000;
      while ((await kimlikCanliMi(kimlik)) && Date.now() < son) await new Promise((coz) => setTimeout(coz, 100));
      expect(await kimlikCanliMi(kimlik)).toBe(false);
      expect(await cikis).toBe(0);
      expect(olaylar(gunluk)).toContain('ust-cikti');
    } finally {
      sonlandir(yardimci);
      sonlandir(ust);
    }
  }, UZUN);

  it('eksik, fazla ya da bozuk argümanda çıkış 2 ve günlük yazılmaz', () => {
    const gunluk = path.join(dizin, 'arguman.log');
    const kume = path.join(dizin, 'kume-yok');
    const postgrestPid = path.join(dizin, 'yok.pid');
    const durumlar: string[][] = [
      [],
      ['1', kume],
      [String(process.pid), kume, gunluk],
      [String(process.pid), kume, gunluk, postgrestPid, 'fazla'],
      ['abc', kume, gunluk, postgrestPid],
      ['12x', kume, gunluk, postgrestPid],
      ['-5', kume, gunluk, postgrestPid],
      ['0', kume, gunluk, postgrestPid],
      ['2147483644', kume, gunluk, postgrestPid], // sayı ama böyle bir süreç yok: üst süreç açılamaz
    ];
    for (const argumanlar of durumlar) {
      const sonuc = spawnSync(exe, argumanlar, { timeout: 15_000, windowsHide: true });
      expect({ argumanlar, cikis: sonuc.status }).toEqual({ argumanlar, cikis: 2 });
    }
    expect(fs.existsSync(gunluk)).toBe(false);
  }, UZUN);

  it('256 KB üstündeki günlük açılışta sıfırlanır; küçük günlük korunur', async () => {
    const buyuk = path.join(dizin, 'buyuk.log');
    const kucuk = path.join(dizin, 'kucuk.log');
    fs.writeFileSync(buyuk, 'eski-satir\r\n'.repeat(Math.ceil((256 * 1024 + 1) / 12)));
    expect(fs.statSync(buyuk).size).toBeGreaterThan(256 * 1024);
    fs.writeFileSync(kucuk, 'eski-satir\r\n'.repeat(100));
    const ust = ustBaslat();
    const yardimcilar = [
      nobetciCalistir(ust.pid as number, path.join(dizin, 'kume-yok'), buyuk),
      nobetciCalistir(ust.pid as number, path.join(dizin, 'kume-yok'), kucuk),
    ];
    try {
      await olayBekle(buyuk, 'basladi');
      await olayBekle(kucuk, 'basladi');
      expect(fs.readFileSync(buyuk, 'utf8')).not.toContain('eski-satir');
      expect(satirlar(buyuk)).toHaveLength(1);
      expect(fs.statSync(buyuk).size).toBeLessThan(1024);
      expect(satirlar(kucuk).filter((s) => s === 'eski-satir')).toHaveLength(100);
      expect(olaylar(kucuk).at(-1)).toBe('basladi');
    } finally {
      for (const y of yardimcilar) sonlandir(y);
      sonlandir(ust);
    }
  }, UZUN);
});

describe('ilkadim-nobetci — ikili ve kaynak bekçisi', () => {
  it('ikili pencere alt sistemli (PE alt sistem alanı 2) ve 64 bit (makine 0x8664, PE32+)', () => {
    const ikili = fs.readFileSync(exe);
    const pe = ikili.readUInt32LE(0x3c);
    expect(ikili.toString('latin1', pe, pe + 4)).toBe('PE\0\0');
    expect(ikili.readUInt16LE(pe + 4)).toBe(0x8664);
    const secimli = pe + 24;
    expect(ikili.readUInt16LE(secimli)).toBe(0x20b);
    expect(ikili.readUInt16LE(secimli + 68)).toBe(2);
  });

  it('kaynakta ağ, kayıt defteri, süreç başlatma ve yayın adresi yok; test yardımcısında yayın adresi yok', () => {
    const kaynak = fs.readFileSync(path.join(MASAUSTU_KOKU, 'nobetci', 'ilkadim-nobetci.cs'), 'utf8');
    for (const yasak of ['System.Net', 'Microsoft.Win32.Registry', 'Process.Start']) expect(kaynak).not.toContain(yasak);
    expect(kaynak.toLowerCase()).not.toContain('0xffff');
    const yardimci = fs.readFileSync(path.join(MASAUSTU_KOKU, 'tests', 'yardimci', 'pencere-iletisi.ts'), 'utf8');
    expect(yardimci.toLowerCase()).not.toContain('0xffff');
    expect(yardimci).not.toContain('HWND_BROADCAST');
  });
});
