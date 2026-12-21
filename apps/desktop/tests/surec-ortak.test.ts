import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  ansiCoz,
  bosPortSec,
  calistir,
  dinleyenSurec,
  dinleyenSureciAyristir,
  kisitliOrtam,
  ornekKilidiAl,
  SurecHatasi,
  VeriKokuKullanimdaHatasi,
} from '../src/cekirdek/surec/ortak.ts';

function dinle(port = 0): Promise<net.Server> {
  return new Promise((coz, reddet) => {
    const sunucu = net.createServer();
    sunucu.once('error', reddet);
    sunucu.listen({ host: '127.0.0.1', port }, () => coz(sunucu));
  });
}

function kapat(sunucu: net.Server): Promise<void> {
  return new Promise((coz) => sunucu.close(() => coz()));
}

function portu(sunucu: net.Server): number {
  return (sunucu.address() as net.AddressInfo).port;
}

// Kilit testleri yalnız kanal adını hesaplamak için yol kullanır; klasör yaratılmaz.
function kokAdi(ek: string): string {
  return path.join(os.tmpdir(), `ilkadim-kilit-${process.pid}-${ek}`);
}

describe('bosPortSec', () => {
  it('0 verilince işletim sisteminin seçtiği 1 024 … 65 535 aralığında bir port döner', async () => {
    const port = await bosPortSec(0);
    expect(port).toBeGreaterThanOrEqual(1024);
    expect(port).toBeLessThanOrEqual(65535);
  });

  it('dinlenen bir port tercih edilince başka port döner', async () => {
    const dolu = await dinle();
    try {
      const port = await bosPortSec(portu(dolu));
      expect(port).not.toBe(portu(dolu));
      expect(port).toBeGreaterThanOrEqual(1024);
    } finally {
      await kapat(dolu);
    }
  });

  it('boş tercih aynen döner', async () => {
    const gecici = await dinle();
    const tercih = portu(gecici);
    await kapat(gecici);
    expect(await bosPortSec(tercih)).toBe(tercih);
  });
});

describe('ornekKilidiAl', () => {
  it('aynı kökte ikinci alma VeriKokuKullanimdaHatasi verir; bırakınca yeniden alınır', async () => {
    const kok = kokAdi('a');
    const birak = await ornekKilidiAl(kok);
    try {
      await expect(ornekKilidiAl(kok)).rejects.toBeInstanceOf(VeriKokuKullanimdaHatasi);
    } finally {
      await birak();
    }
    const yeniden = await ornekKilidiAl(kok);
    await yeniden();
  });

  it('yol büyük / küçük harf farkıyla verilse de aynı kilittir', async () => {
    const kok = kokAdi('harf');
    const birak = await ornekKilidiAl(kok.toUpperCase());
    try {
      await expect(ornekKilidiAl(kok.toLowerCase())).rejects.toBeInstanceOf(VeriKokuKullanimdaHatasi);
    } finally {
      await birak();
    }
  });

  it('farklı kökler bağımsızdır', async () => {
    const birak1 = await ornekKilidiAl(kokAdi('b'));
    try {
      const birak2 = await ornekKilidiAl(kokAdi('c'));
      await birak2();
    } finally {
      await birak1();
    }
  });
});

describe('dinleyenSurec (Y6-4 kartı A6)', () => {
  it('testin açtığı dinleyicide process.pid döner', async () => {
    const sunucu = await dinle();
    try {
      expect(await dinleyenSurec(portu(sunucu))).toBe(process.pid);
    } finally {
      await kapat(sunucu);
    }
  });

  it('kullanılmayan portta null döner', async () => {
    const gecici = await dinle();
    const port = portu(gecici);
    await kapat(gecici);
    expect(await dinleyenSurec(port)).toBeNull();
  });

  // Durum sütunu Windows diline göre değişir; ayrıştırıcı ona dayanmaz (uzak adres 0.0.0.0:0 dinlemeyi gösterir).
  const ORNEK = [
    '',
    'Etkin Bağlantılar',
    '',
    '  Proto  Yerel Adres            Yabancı Adres          Durum           PID',
    '  TCP    0.0.0.0:135            0.0.0.0:0              DİNLENİYOR      1012',
    '  TCP    127.0.0.1:54321        127.0.0.1:60000        KURULDU         9999',
    '  TCP    127.0.0.1:60000        127.0.0.1:54321        KURULDU         4444',
    '  TCP    127.0.0.1:54321        0.0.0.0:0              DİNLENİYOR      5678',
    '  TCP    0.0.0.0:54400          0.0.0.0:0              DİNLENİYOR      2468',
    '  TCP    127.0.0.1:543210       0.0.0.0:0              DİNLENİYOR      1357',
    '  TCP    10.0.0.5:54500         0.0.0.0:0              DİNLENİYOR      8642',
    '',
  ].join('\r\n');

  it('Türkçe durum sözcüklü (DİNLENİYOR) örnek çıktıda doğru süreç numarası', () => {
    expect(dinleyenSureciAyristir(ORNEK, 54321)).toBe(5678);
    expect(dinleyenSureciAyristir(ORNEK, 54400)).toBe(2468);
    expect(dinleyenSureciAyristir(ORNEK, 135)).toBe(1012);
    // Yalnız bağlı soketin yerel adresi olan port dinlenmiyordur.
    expect(dinleyenSureciAyristir(ORNEK, 60000)).toBeNull();
    // Başka arayüzde dinleyen ve port eki uyuşmayan satır sayılmaz.
    expect(dinleyenSureciAyristir(ORNEK, 54500)).toBeNull();
    expect(dinleyenSureciAyristir(ORNEK, 5432)).toBeNull();
  });

  it('windows-1254 baytlarından çözülen çıktı da aynı sonucu verir; aynı portta 127.0.0.1 satırı öne geçer', () => {
    const baytlar = Buffer.from(ORNEK.replace(/İ/g, '\u0000'), 'latin1');
    for (let i = 0; i < baytlar.length; i += 1) if (baytlar[i] === 0) baytlar[i] = 0xdd;
    const cozulen = ansiCoz(baytlar);
    expect(cozulen).toContain('DİNLENİYOR');
    expect(dinleyenSureciAyristir(cozulen, 54321)).toBe(5678);
    const ikili = [
      '  TCP    0.0.0.0:54600          0.0.0.0:0              LISTENING       1111',
      '  TCP    127.0.0.1:54600        0.0.0.0:0              LISTENING       2222',
    ].join('\n');
    expect(dinleyenSureciAyristir(ikili, 54600)).toBe(2222);
  });
});

describe('paket içi yardımcılar', () => {
  it('SurecHatasi ayrıntıyı en çok 2 000 karakterde keser ve alanları taşır', () => {
    const hata = new SurecHatasi('deneme', 'olmadı', { cikisKodu: 3, ayrinti: 'x'.repeat(5000) });
    expect(hata).toBeInstanceOf(Error);
    expect(hata.adim).toBe('deneme');
    expect(hata.cikisKodu).toBe(3);
    expect(hata.ayrinti.length).toBe(2000);
  });

  it('kısıtlı ortamın PATH değeri yalnız %SystemRoot%\\System32 ve %SystemRoot%', () => {
    const ortam = kisitliOrtam({});
    const sistem = process.env.SystemRoot ?? 'C:\\Windows';
    const yolAnahtarlari = Object.keys(ortam).filter((a) => a.toUpperCase() === 'PATH');
    expect(yolAnahtarlari).toEqual(['PATH']);
    expect(ortam.PATH).toBe(`${path.join(sistem, 'System32')};${sistem}`);
  });

  it('kısıtlı ortam ek değişkenleri ekler, dışarıdan gelen PG* değişkenlerini taşımaz', () => {
    const ortam = kisitliOrtam({ PGCLIENTENCODING: 'UTF8' });
    expect(ortam.PGCLIENTENCODING).toBe('UTF8');
    const pgAnahtarlari = Object.keys(ortam).filter((a) => a.toUpperCase().startsWith('PG'));
    expect(pgAnahtarlari).toEqual(['PGCLIENTENCODING']);
  });

  it('windows-1254 çıktısı Türkçe harflerle çözülür', () => {
    expect(ansiCoz(Buffer.from([0x4b, 0x61, 0x79, 0xfd, 0x74, 0x20, 0xd0, 0xde, 0xdd]))).toBe('Kayıt ĞŞİ');
  });

  it('süre sınırını aşan süreç öldürülür ve SurecHatasi verir', async () => {
    const sistem = process.env.SystemRoot ?? 'C:\\Windows';
    const ping = path.join(sistem, 'System32', 'PING.EXE');
    await expect(
      calistir(ping, ['-n', '30', '127.0.0.1'], { adim: 'ping', zamanAsimiMs: 300 }),
    ).rejects.toBeInstanceOf(SurecHatasi);
  });
});
