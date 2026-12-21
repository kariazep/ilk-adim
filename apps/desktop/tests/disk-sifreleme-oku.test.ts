// Disk şifrelemesi okuyucusu (Y6-7 kartı A1, G1). Sahte süreç başlatıcısıyla her dal; sonda bu bilgisayarda bir kez
// gerçek okuma (P1-3). Gerçek okuma yalnız durum OKUR: hiçbir Windows ayarını değiştirmez, yönetici yetkisi istemez.
import { execFile, spawn, type ChildProcess } from 'node:child_process';
import { EventEmitter } from 'node:events';
import path from 'node:path';
import { PassThrough } from 'node:stream';
import { describe, expect, it, vi } from 'vitest';
import { diskOkuyucu, surucuHarfi, type SurecBaslatici } from '../src/cekirdek/disk-sifreleme/oku.ts';

const SISTEM = 'C:\\Windows';
const POWERSHELL = path.win32.join(SISTEM, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');

interface Cagri {
  exe: string;
  argumanlar: readonly string[];
  secenek: Parameters<SurecBaslatici>[2];
}

// Sahte çocuk süreç: stdout'a verilen metni yazar ve verilen kodla kapanır; `kapanma: false` ise hiç kapanmaz
// (zaman aşımı dalı). kill() kaydedilir ve süreç kapanır.
function sahteBaslatici(davranis: { cikti?: string; kod?: number | null; kapanma?: boolean; hata?: Error; firlat?: Error }): {
  baslat: SurecBaslatici;
  cagrilar: Cagri[];
  oldurulen: () => number;
} {
  const cagrilar: Cagri[] = [];
  let oldurme = 0;
  const baslat: SurecBaslatici = (exe, argumanlar, secenek) => {
    cagrilar.push({ exe, argumanlar, secenek });
    if (davranis.firlat) throw davranis.firlat;
    const cocuk = new EventEmitter() as EventEmitter & { stdout: PassThrough; kill: () => boolean };
    cocuk.stdout = new PassThrough();
    const kapan = (kod: number | null): void => {
      cocuk.stdout.end();
      setImmediate(() => cocuk.emit('close', kod, null));
    };
    cocuk.kill = () => {
      oldurme += 1;
      kapan(null);
      return true;
    };
    setImmediate(() => {
      if (davranis.hata) {
        cocuk.emit('error', davranis.hata);
        return;
      }
      if (davranis.cikti !== undefined) cocuk.stdout.write(davranis.cikti);
      if (davranis.kapanma !== false) kapan(davranis.kod === undefined ? 0 : davranis.kod);
    });
    return cocuk as unknown as ChildProcess;
  };
  return { baslat, cagrilar, oldurulen: () => oldurme };
}

function okuyucu(baslat: SurecBaslatici, veriKoku = 'C:\\ProgramData\\IlkAdim', zamanAsimiMs?: number) {
  return diskOkuyucu({ veriKoku, sistemKoku: SISTEM, zamanAsimiMs }, baslat);
}

describe('surucuHarfi (G1)', () => {
  it('yerel yoldan büyük harf sürücü harfi', () => {
    expect(surucuHarfi('C:\\ProgramData\\IlkAdim')).toBe('C');
    expect(surucuHarfi('e:\\Proje\\veri')).toBe('E');
    expect(surucuHarfi('D:/veri')).toBe('D');
    expect(surucuHarfi('Z:\\')).toBe('Z');
  });

  it('ağ yolu, uzun yol öneki, göreli yol, boş ve bozuk girdi → null', () => {
    for (const yol of [
      '\\\\sunucu\\paylasim\\IlkAdim',
      '//sunucu/paylasim',
      '\\\\?\\C:\\ProgramData\\IlkAdim',
      '\\\\.\\C:\\x',
      'veri\\IlkAdim',
      '\\ProgramData',
      '',
      'C:',
      'C:veri',
      'CC:\\x',
      '1:\\x',
      'Ç:\\x',
    ]) {
      expect(surucuHarfi(yol), yol).toBeNull();
    }
  });

  it('yolun geri kalanı betiğe girmez: yalnız tek harf döner', () => {
    expect(surucuHarfi("C:\\x'); Remove-Item ('")).toBe('C');
  });
});

describe('diskOkuyucu — sahte süreçle (G1)', () => {
  it('sayı çıktısı: ham sayı, hata null; tam yollu powershell, sabit bayraklar, kısıtlı ortam, gizli pencere', async () => {
    const s = sahteBaslatici({ cikti: '2\r\n' });
    const sonuc = await okuyucu(s.baslat)();
    expect(sonuc.ham).toBe(2);
    expect(sonuc.hata).toBeNull();
    expect(sonuc.sureMs).toBeGreaterThanOrEqual(0);
    expect(s.cagrilar).toHaveLength(1);
    const [c] = s.cagrilar;
    expect(c.exe).toBe(POWERSHELL);
    expect(c.argumanlar.slice(0, 3)).toEqual(['-NoProfile', '-NonInteractive', '-Command']);
    expect(c.argumanlar).toHaveLength(4);
    expect(c.argumanlar[3]).toContain("NameSpace('C:')");
    expect(c.argumanlar[3]).toContain("ExtendedProperty('System.Volume.BitLockerProtection')");
    expect(c.argumanlar[3]).toContain('Shell.Application');
    expect(c.argumanlar[3]).not.toMatch(/Win32_EncryptableVolume|Get-CimInstance|Get-WmiObject|manage-bde|BitLockerVolume/i);
    expect(c.secenek.env).toEqual({ SystemRoot: SISTEM, PATH: path.win32.join(SISTEM, 'System32') });
    expect(c.secenek.windowsHide).toBe(true);
    expect(c.secenek.stdio).toEqual(['ignore', 'pipe', 'ignore']);
  });

  it('betik sürücü harfi dışında sabittir: iki farklı kökte yalnız harf değişir', async () => {
    const a = sahteBaslatici({ cikti: '1' });
    const b = sahteBaslatici({ cikti: '1' });
    await okuyucu(a.baslat, 'C:\\ProgramData\\IlkAdim')();
    await okuyucu(b.baslat, 'e:\\baska\\yer')();
    expect(b.cagrilar[0].argumanlar[3]).toBe(a.cagrilar[0].argumanlar[3].replace("NameSpace('C:')", "NameSpace('E:')"));
  });

  it('1 ve negatif sayı okunur', async () => {
    expect((await okuyucu(sahteBaslatici({ cikti: '1' }).baslat)()).ham).toBe(1);
    expect((await okuyucu(sahteBaslatici({ cikti: '-1\n' }).baslat)()).ham).toBe(-1);
  });

  it('boş çıktı → ham null, hata cikti', async () => {
    for (const cikti of ['', '\r\n', '   ']) {
      expect(await okuyucu(sahteBaslatici({ cikti }).baslat)(), JSON.stringify(cikti)).toMatchObject({
        ham: null,
        hata: 'cikti',
      });
    }
  });

  it('sayı olmayan çıktı → ham null, hata cikti', async () => {
    for (const cikti of ['abc', '1.0', '1,0', '1 2', '2\r\n3', '0x1', '+1', '1e0', 'True', '１']) {
      expect(await okuyucu(sahteBaslatici({ cikti }).baslat)(), JSON.stringify(cikti)).toMatchObject({
        ham: null,
        hata: 'cikti',
      });
    }
  });

  it('çıkış kodu ≠ 0 → ham null, hata surec (çıktı sayı olsa bile)', async () => {
    expect(await okuyucu(sahteBaslatici({ cikti: '1', kod: 1 }).baslat)()).toMatchObject({ ham: null, hata: 'surec' });
    expect(await okuyucu(sahteBaslatici({ cikti: '1', kod: null }).baslat)()).toMatchObject({ ham: null, hata: 'surec' });
  });

  it('süreç başlatılamaz (error olayı ya da eşzamanlı fırlatma) → ham null, hata surec', async () => {
    const hata = Object.assign(new Error('spawn ENOENT'), { code: 'ENOENT' });
    expect(await okuyucu(sahteBaslatici({ hata }).baslat)()).toMatchObject({ ham: null, hata: 'surec' });
    expect(await okuyucu(sahteBaslatici({ firlat: hata }).baslat)()).toMatchObject({ ham: null, hata: 'surec' });
  });

  it('zaman aşımı → süreç öldürülür, ham null, hata zaman-asimi (çıktı sayı olsa bile)', async () => {
    const s = sahteBaslatici({ cikti: '1', kapanma: false });
    const bas = Date.now();
    const sonuc = await okuyucu(s.baslat, 'C:\\ProgramData\\IlkAdim', 50)();
    expect(sonuc).toMatchObject({ ham: null, hata: 'zaman-asimi' });
    expect(s.oldurulen()).toBe(1);
    expect(Date.now() - bas).toBeLessThan(2000);
  });

  it('varsayılan zaman aşımı 10 sn', async () => {
    vi.useFakeTimers();
    try {
      const s = sahteBaslatici({ kapanma: false });
      let bitti = false;
      const sonuc = okuyucu(s.baslat)().then((o) => {
        bitti = true;
        return o;
      });
      await vi.advanceTimersByTimeAsync(9_999);
      expect(bitti).toBe(false);
      expect(s.oldurulen()).toBe(0);
      await vi.advanceTimersByTimeAsync(1);
      expect(await sonuc).toMatchObject({ ham: null, hata: 'zaman-asimi' });
      expect(s.oldurulen()).toBe(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it('ağ yolu ve harfsiz kök → süreç HİÇ başlamaz, ham null, hata surucu', async () => {
    for (const kok of ['\\\\sunucu\\paylasim\\IlkAdim', 'goreli\\yol', '\\\\?\\C:\\x']) {
      const s = sahteBaslatici({ cikti: '1' });
      expect(await okuyucu(s.baslat, kok)(), kok).toEqual({ ham: null, sureMs: 0, hata: 'surucu' });
      expect(s.cagrilar).toEqual([]);
    }
  });

  it('her çağrı yeni bir okuma yapar', async () => {
    const s = sahteBaslatici({ cikti: '2' });
    const oku = okuyucu(s.baslat);
    await oku();
    await oku();
    expect(s.cagrilar).toHaveLength(2);
  });
});

// Verilen süreç numarası tasklist'te var mı (yalnız Windows'un kendi tasklist aracıyla okunur). Bu bilgisayarda
// başka oturumlar da powershell.exe başlattığı için yalnız bu testin başlattığı sürecin numarası izlenir.
function surecVarMi(pid: number): Promise<boolean> {
  const sistem = process.env.SystemRoot ?? SISTEM;
  return new Promise((coz, reddet) => {
    execFile(
      path.join(sistem, 'System32', 'tasklist.exe'),
      ['/FI', `PID eq ${pid}`, '/FO', 'CSV', '/NH'],
      { windowsHide: true, timeout: 30_000 },
      (hata, cikti) => {
        if (hata) reddet(hata);
        else coz(String(cikti).split(/\r?\n/).some((satir) => satir.includes(`"${pid}"`)));
      },
    );
  });
}

describe('diskOkuyucu — bu bilgisayarda gerçek okuma (P1-3)', () => {
  it('ham tam sayıdır, sureMs < 10000; başlatılan powershell.exe geride kalmaz', async () => {
    const sistemKoku = process.env.SystemRoot ?? SISTEM;
    const pidler: number[] = [];
    const izleyenBaslatici: SurecBaslatici = (exe, argumanlar, secenek) => {
      const cocuk = spawn(exe, [...argumanlar], secenek);
      if (cocuk.pid !== undefined) pidler.push(cocuk.pid);
      return cocuk;
    };
    const sonuc = await diskOkuyucu({ veriKoku: 'C:\\ProgramData\\IlkAdim', sistemKoku }, izleyenBaslatici)();
    // console.log DEĞİL: vitest ajan ortamında geçen testlerin konsol çıktısını gizler.
    process.stdout.write(
      `DISK_OKUMA ham=${String(sonuc.ham)} sureMs=${sonuc.sureMs} hata=${String(sonuc.hata)} pid=${pidler.join(',')}\n`,
    );
    // GitHub'ın Windows koşucusu bu bilgisayardan yavaştır; orada okuma 10 sn içinde bitmeyebilir (Y8-7b bulgu 3). Okuma
    // iddiaları yalnız `CI` değişkeni varken VE sonuç zaman aşımıyken atlanır; süreç iddiaları her durumda koşar.
    const kosucudaZamanAsimi = Boolean(process.env.CI) && sonuc.hata === 'zaman-asimi';
    if (kosucudaZamanAsimi) {
      process.stdout.write('DISK_OKUMA CI koşucusunda zaman aşımı: okuma iddiaları atlandı, süreç iddiaları koşuyor\n');
    } else {
      expect(sonuc.hata).toBeNull();
      expect(Number.isInteger(sonuc.ham)).toBe(true);
      expect(sonuc.sureMs).toBeLessThan(10_000);
    }
    expect(pidler).toHaveLength(1);
    expect(await surecVarMi(pidler[0])).toBe(false);
  }, 30_000);
});
