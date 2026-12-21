import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { VeriKokuHatasi, yollariCoz } from '../src/cekirdek/yollar.ts';

const MASAUSTU_KOKU = path.resolve(import.meta.dirname, '..');
const KAYNAK = 'C:\\kaynak\\apps\\desktop';
const KURULUM = 'C:\\Program Files\\IlkAdim\\resources';

describe('yollariCoz — paketsiz', () => {
  it('ILKADIM_VERI yoksa VeriKokuHatasi', () => {
    expect(() => yollariCoz({ paketli: false, kaynakKoku: KAYNAK, ortam: {} })).toThrow(VeriKokuHatasi);
  });

  it('ILKADIM_VERI boşsa VeriKokuHatasi', () => {
    expect(() => yollariCoz({ paketli: false, kaynakKoku: KAYNAK, ortam: { ILKADIM_VERI: '' } })).toThrow(
      VeriKokuHatasi,
    );
  });

  it('göreli ILKADIM_VERI reddedilir', () => {
    expect(() => yollariCoz({ paketli: false, kaynakKoku: KAYNAK, ortam: { ILKADIM_VERI: 'veri\\deneme' } })).toThrow(
      VeriKokuHatasi,
    );
  });

  it('ASCII dışı karakter içeren ILKADIM_VERI reddedilir', () => {
    expect(() =>
      yollariCoz({ paketli: false, kaynakKoku: KAYNAK, ortam: { ILKADIM_VERI: 'C:\\veri\\Öğrenci' } }),
    ).toThrow(VeriKokuHatasi);
  });

  it('geçerli girdi on bir yolu ve 54490 / 54491 portlarını verir', () => {
    const y = yollariCoz({ paketli: false, kaynakKoku: KAYNAK, ortam: { ILKADIM_VERI: 'C:\\veri\\ilkadim' } });
    expect(y).toEqual({
      veriKoku: 'C:\\veri\\ilkadim',
      pgKumesi: 'C:\\veri\\ilkadim\\pg',
      kurulumIsareti: 'C:\\veri\\ilkadim\\pg\\ilkadim-kurulum.json',
      calismaDizini: 'C:\\veri\\ilkadim\\calisma',
      paylasilanKopya: 'C:\\veri\\ilkadim\\calisma\\pgshare',
      gunlukDizini: 'C:\\veri\\ilkadim\\gunluk',
      pgKoku: 'C:\\kaynak\\apps\\desktop\\.bin\\postgresql',
      postgrestExe: 'C:\\kaynak\\apps\\desktop\\.bin\\postgrest\\postgrest.exe',
      taklitDizini: 'C:\\kaynak\\apps\\desktop\\taklit',
      gocDizini: 'C:\\kaynak\\supabase\\migrations',
      webDizini: 'C:\\kaynak\\apps\\web\\dist',
      portlar: { pg: 54490, postgrest: 54491 },
      sirDosyasi: 'C:\\veri\\ilkadim\\sirlar.bin',
      gecitPortu: 54492,
      kilitDosyasi: 'C:\\veri\\ilkadim\\kilit.json',
      dosyalarDizini: 'C:\\veri\\ilkadim\\dosyalar',
      goruntuleDizini: 'C:\\veri\\ilkadim\\calisma\\goruntule',
      nobetciExe: 'C:\\kaynak\\apps\\desktop\\.bin\\nobetci\\ilkadim-nobetci.exe',
      yedeklerDizini: 'C:\\veri\\ilkadim\\yedekler',
      yedekAyari: 'C:\\veri\\ilkadim\\yedek.json',
      kenaraAlinanDizini: 'C:\\veri\\ilkadim\\kenara-alinan',
      kopyaKapaliIsareti: 'C:\\veri\\ilkadim\\kopya-kapali.json',
    });
  });

  it('yedeklerDizini <veriKoku>\\yedekler; yedekAyari <veriKoku>\\yedek.json (Y8-3 kartı A2, G11)', () => {
    const y = yollariCoz({ paketli: false, kaynakKoku: KAYNAK, ortam: { ILKADIM_VERI: 'C:\\veri\\ilkadim' } });
    expect(y.yedeklerDizini).toBe('C:\\veri\\ilkadim\\yedekler');
    expect(y.yedekAyari).toBe('C:\\veri\\ilkadim\\yedek.json');
  });

  it('nobetciExe <kaynakKoku>\\.bin\\nobetci\\ilkadim-nobetci.exe (Y7-6 kartı A6)', () => {
    const y = yollariCoz({ paketli: false, kaynakKoku: KAYNAK, ortam: { ILKADIM_VERI: 'C:\\veri\\ilkadim' } });
    expect(y.nobetciExe).toBe('C:\\kaynak\\apps\\desktop\\.bin\\nobetci\\ilkadim-nobetci.exe');
  });

  it('dosyalarDizini <veriKoku>\\dosyalar; goruntuleDizini <veriKoku>\\calisma\\goruntule (Y7-1 kartı A1)', () => {
    const y = yollariCoz({ paketli: false, kaynakKoku: KAYNAK, ortam: { ILKADIM_VERI: 'C:\\veri\\ilkadim' } });
    expect(y.dosyalarDizini).toBe('C:\\veri\\ilkadim\\dosyalar');
    expect(y.goruntuleDizini).toBe('C:\\veri\\ilkadim\\calisma\\goruntule');
  });

  it('kilitDosyasi <veriKoku>\\kilit.json (Y6-6 kartı A1)', () => {
    const y = yollariCoz({ paketli: false, kaynakKoku: KAYNAK, ortam: { ILKADIM_VERI: 'C:\\veri\\ilkadim' } });
    expect(y.kilitDosyasi).toBe('C:\\veri\\ilkadim\\kilit.json');
  });

  it('sirDosyasi <veriKoku>\\sirlar.bin; gecitPortu 54492 (Y6-4 kartı A1)', () => {
    const y = yollariCoz({ paketli: false, kaynakKoku: KAYNAK, ortam: { ILKADIM_VERI: 'C:\\veri\\ilkadim' } });
    expect(y.sirDosyasi).toBe('C:\\veri\\ilkadim\\sirlar.bin');
    expect(y.gecitPortu).toBe(54492);
  });

  it('webDizini gerçek apps/desktop köküyle <depo>\\apps\\web\\dist olur', () => {
    const y = yollariCoz({ paketli: false, kaynakKoku: MASAUSTU_KOKU, ortam: { ILKADIM_VERI: 'C:\\veri' } });
    expect(y.webDizini).toBe(path.resolve(MASAUSTU_KOKU, '..', 'web', 'dist'));
    expect(y.webDizini.endsWith(`${path.sep}apps${path.sep}web${path.sep}dist`)).toBe(true);
  });

  it('diske dokunmaz: var olmayan veri kökü yaratılmaz', () => {
    const kok = 'C:\\ilkadim-olmayan-kok-yollar-testi';
    expect(fs.existsSync(kok)).toBe(false);
    yollariCoz({ paketli: false, kaynakKoku: MASAUSTU_KOKU, ortam: { ILKADIM_VERI: kok } });
    expect(fs.existsSync(kok)).toBe(false);
  });

  it('gerçek apps/desktop köküyle gocDizini diskte var ve migration dosyası içerir', () => {
    const y = yollariCoz({ paketli: false, kaynakKoku: MASAUSTU_KOKU, ortam: { ILKADIM_VERI: 'C:\\veri' } });
    expect(fs.statSync(y.gocDizini).isDirectory()).toBe(true);
    const migrationlar = fs.readdirSync(y.gocDizini).filter((ad) => /^\d{14}_.+\.sql$/.test(ad));
    expect(migrationlar.length).toBeGreaterThan(0);
  });
});

describe('yollariCoz — paketli', () => {
  it('veri kökü <ProgramData>\\IlkAdim; ILKADIM_VERI yok sayılır; 54480 / 54481; paketli kaynak yolları', () => {
    const y = yollariCoz({
      paketli: true,
      kaynakKoku: KURULUM,
      ortam: { ProgramData: 'C:\\ProgramData', ILKADIM_VERI: 'D:\\baska-kok' },
    });
    expect(y).toEqual({
      veriKoku: 'C:\\ProgramData\\IlkAdim',
      pgKumesi: 'C:\\ProgramData\\IlkAdim\\pg',
      kurulumIsareti: 'C:\\ProgramData\\IlkAdim\\pg\\ilkadim-kurulum.json',
      calismaDizini: 'C:\\ProgramData\\IlkAdim\\calisma',
      paylasilanKopya: 'C:\\ProgramData\\IlkAdim\\calisma\\pgshare',
      gunlukDizini: 'C:\\ProgramData\\IlkAdim\\gunluk',
      pgKoku: `${KURULUM}\\postgresql`,
      postgrestExe: `${KURULUM}\\postgrest\\postgrest.exe`,
      taklitDizini: `${KURULUM}\\taklit`,
      gocDizini: `${KURULUM}\\goc`,
      webDizini: `${KURULUM}\\web`,
      portlar: { pg: 54480, postgrest: 54481 },
      sirDosyasi: 'C:\\ProgramData\\IlkAdim\\sirlar.bin',
      gecitPortu: 54482,
      kilitDosyasi: 'C:\\ProgramData\\IlkAdim\\kilit.json',
      dosyalarDizini: 'C:\\ProgramData\\IlkAdim\\dosyalar',
      goruntuleDizini: 'C:\\ProgramData\\IlkAdim\\calisma\\goruntule',
      nobetciExe: `${KURULUM}\\nobetci\\ilkadim-nobetci.exe`,
      yedeklerDizini: 'C:\\ProgramData\\IlkAdim\\yedekler',
      yedekAyari: 'C:\\ProgramData\\IlkAdim\\yedek.json',
      kenaraAlinanDizini: 'C:\\ProgramData\\IlkAdim\\kenara-alinan',
      kopyaKapaliIsareti: 'C:\\ProgramData\\IlkAdim\\kopya-kapali.json',
    });
  });

  it('nobetciExe <kaynakKoku>\\nobetci\\ilkadim-nobetci.exe (Y7-6 kartı A6)', () => {
    const y = yollariCoz({ paketli: true, kaynakKoku: KURULUM, ortam: { ProgramData: 'C:\\ProgramData' } });
    expect(y.nobetciExe).toBe('C:\\Program Files\\IlkAdim\\resources\\nobetci\\ilkadim-nobetci.exe');
  });

  it('dosyalarDizini ve goruntuleDizini <ProgramData>\\IlkAdim altında (Y7-1 kartı A1)', () => {
    const y = yollariCoz({ paketli: true, kaynakKoku: KURULUM, ortam: { ProgramData: 'C:\\ProgramData' } });
    expect(y.dosyalarDizini).toBe('C:\\ProgramData\\IlkAdim\\dosyalar');
    expect(y.goruntuleDizini).toBe('C:\\ProgramData\\IlkAdim\\calisma\\goruntule');
  });

  it('kilitDosyasi <ProgramData>\\IlkAdim\\kilit.json (Y6-6 kartı A1)', () => {
    const y = yollariCoz({ paketli: true, kaynakKoku: KURULUM, ortam: { ProgramData: 'C:\\ProgramData' } });
    expect(y.kilitDosyasi).toBe('C:\\ProgramData\\IlkAdim\\kilit.json');
  });

  it('sirDosyasi <ProgramData>\\IlkAdim\\sirlar.bin; gecitPortu 54482 (Y6-4 kartı A1)', () => {
    const y = yollariCoz({ paketli: true, kaynakKoku: KURULUM, ortam: { ProgramData: 'C:\\ProgramData' } });
    expect(y.sirDosyasi).toBe('C:\\ProgramData\\IlkAdim\\sirlar.bin');
    expect(y.gecitPortu).toBe(54482);
  });

  it('webDizini <kaynakKoku>\\web ile biter', () => {
    const y = yollariCoz({ paketli: true, kaynakKoku: KURULUM, ortam: { ProgramData: 'C:\\ProgramData' } });
    expect(y.webDizini).toBe(path.join(KURULUM, 'web'));
  });

  it('ProgramData yoksa VeriKokuHatasi', () => {
    expect(() => yollariCoz({ paketli: true, kaynakKoku: KURULUM, ortam: { ILKADIM_VERI: 'C:\\veri' } })).toThrow(
      VeriKokuHatasi,
    );
  });
});
