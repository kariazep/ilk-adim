// Sırların üretimi ve saklanması (Y6-4 kartı A2, G4, G5). Güvenli depo sahtedir: şifreli veri açık metinden farklı
// baytlardır, çözülemeyen veri GuvenliDepoHatasi fırlatır. Bekleme sahte işlevle anında döner.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { GuvenliDepoHatasi, type GuvenliDepo } from '../src/ana/guvenli-depo.ts';
import { SirHatasi, sirlariYaz, sirlariYukleVeyaUret } from '../src/cekirdek/sirlar.ts';
import { sirlariDogrula, type VeritabaniSirlari } from '../src/cekirdek/vt-sirlari.ts';

const ONEK = Buffer.from('SAHTE1:');

interface SahteDepo extends GuvenliDepo {
  acikMetinler: string[];
  kullanilabilir: boolean;
  yenidenSifreleIste: boolean;
  sifrelemeSayisi: number;
}

function sahteDepo(): SahteDepo {
  const depo: SahteDepo = {
    acikMetinler: [],
    kullanilabilir: true,
    yenidenSifreleIste: false,
    sifrelemeSayisi: 0,
    async kullanilabilirMi() {
      return depo.kullanilabilir;
    },
    async sifrele(metin) {
      if (!depo.kullanilabilir) throw new GuvenliDepoHatasi('Güvenli depo kullanılamıyor');
      depo.acikMetinler.push(metin);
      depo.sifrelemeSayisi += 1;
      const govde = Buffer.from(metin, 'utf8').map((b) => b ^ 0x5a);
      return Buffer.concat([ONEK, govde]);
    },
    async coz(veri) {
      if (!depo.kullanilabilir) throw new GuvenliDepoHatasi('Güvenli depo kullanılamıyor');
      if (!veri.subarray(0, ONEK.length).equals(ONEK)) throw new GuvenliDepoHatasi('Güvenli depo: şifre çözme başarısız');
      const metin = Buffer.from(veri.subarray(ONEK.length).map((b) => b ^ 0x5a)).toString('utf8');
      return { metin, yenidenSifrele: depo.yenidenSifreleIste };
    },
  };
  return depo;
}

const anindaBekle = async (): Promise<void> => {};
const hepKalici = (): boolean => true;

let kok: string;
let dosya: string;
const yakalananMesajlar: string[] = [];
const gorulenSirlar = new Set<string>();

function sirlariKaydet(sirlar: VeritabaniSirlari): void {
  for (const d of [sirlar.postgresParolasi, sirlar.authenticatorParolasi, sirlar.jwtGizlisi]) gorulenSirlar.add(d);
}

async function hataYakala(is: Promise<unknown>): Promise<SirHatasi> {
  try {
    await is;
  } catch (hata) {
    expect(hata).toBeInstanceOf(SirHatasi);
    yakalananMesajlar.push(String((hata as Error).message), String((hata as Error).stack));
    return hata as SirHatasi;
  }
  throw new Error('hata bekleniyordu');
}

function tmpYok(): void {
  expect(fs.readdirSync(kok).filter((ad) => ad.endsWith('.tmp'))).toEqual([]);
}

beforeEach(() => {
  kok = fs.mkdtempSync(path.join(os.tmpdir(), 'ilkadim-sirlar-'));
  dosya = path.join(kok, 'sirlar.bin');
});

afterEach(() => {
  tmpYok();
  fs.rmSync(kok, { recursive: true, force: true });
});

describe('sirlariYukleVeyaUret', () => {
  it('dosya yok + kurulum yok → üretir; üç sır geçerli; diskteki veri açık metni içermez', async () => {
    const depo = sahteDepo();
    const { sirlar, yeniUretildi } = await sirlariYukleVeyaUret({
      dosya,
      depo,
      kurulumTamamMi: false,
      anahtarKaliciMi: hepKalici,
      bekle: anindaBekle,
    });
    sirlariKaydet(sirlar);
    expect(yeniUretildi).toBe(true);
    expect(() => sirlariDogrula(sirlar)).not.toThrow();
    expect(sirlar.postgresParolasi).toHaveLength(32);
    expect(sirlar.authenticatorParolasi).toHaveLength(32);
    expect(sirlar.jwtGizlisi).toHaveLength(48);
    expect(new Set([sirlar.postgresParolasi, sirlar.authenticatorParolasi, sirlar.jwtGizlisi]).size).toBe(3);
    const disk = fs.readFileSync(dosya);
    for (const deger of [sirlar.postgresParolasi, sirlar.authenticatorParolasi, sirlar.jwtGizlisi]) {
      expect(disk.includes(Buffer.from(deger))).toBe(false);
    }
    expect(disk.includes(Buffer.from('postgresParolasi'))).toBe(false);
    expect(JSON.parse(depo.acikMetinler[0]) as Record<string, unknown>).toMatchObject({ s: 1 });
  });

  it('ikinci çağrı aynı sırları yeniUretildi: false ile verir ve dosyayı yeniden yazmaz', async () => {
    const depo = sahteDepo();
    const ilk = await sirlariYukleVeyaUret({ dosya, depo, kurulumTamamMi: false, anahtarKaliciMi: hepKalici, bekle: anindaBekle });
    sirlariKaydet(ilk.sirlar);
    const once = fs.readFileSync(dosya);
    const ikinci = await sirlariYukleVeyaUret({ dosya, depo, kurulumTamamMi: true, anahtarKaliciMi: hepKalici, bekle: anindaBekle });
    expect(ikinci).toEqual({ sirlar: ilk.sirlar, yeniUretildi: false, kilitKuruldu: false });
    expect(depo.sifrelemeSayisi).toBe(1);
    expect(fs.readFileSync(dosya).equals(once)).toBe(true);
  });

  it('anahtarKaliciMi hep false → kalici-degil, dosya silinmiş, 100 ms aralıkla 10 sn yoklanmış', async () => {
    const depo = sahteDepo();
    const beklemeler: number[] = [];
    let yoklama = 0;
    const hata = await hataYakala(
      sirlariYukleVeyaUret({
        dosya,
        depo,
        kurulumTamamMi: false,
        anahtarKaliciMi: () => {
          yoklama += 1;
          return false;
        },
        bekle: async (ms) => {
          beklemeler.push(ms);
        },
      }),
    );
    for (const m of depo.acikMetinler) sirlariKaydet(JSON.parse(m) as VeritabaniSirlari);
    expect(hata.tur).toBe('kalici-degil');
    expect(fs.existsSync(dosya)).toBe(false);
    expect(beklemeler.every((ms) => ms === 100)).toBe(true);
    expect(beklemeler.reduce((a, b) => a + b, 0)).toBe(10_000);
    expect(yoklama).toBe(beklemeler.length + 1);
  });

  it('iki yoklamadan sonra true → başarı', async () => {
    const depo = sahteDepo();
    const yanitlar = [false, false, true];
    let beklemeSayisi = 0;
    const { sirlar, yeniUretildi } = await sirlariYukleVeyaUret({
      dosya,
      depo,
      kurulumTamamMi: false,
      anahtarKaliciMi: () => yanitlar.shift() ?? true,
      bekle: async () => {
        beklemeSayisi += 1;
      },
    });
    sirlariKaydet(sirlar);
    expect(yeniUretildi).toBe(true);
    expect(beklemeSayisi).toBe(2);
    expect(fs.existsSync(dosya)).toBe(true);
  });

  it('dosya bozuk + kurulum yok → yeniden üretir', async () => {
    fs.writeFileSync(dosya, Buffer.from('bozuk veri'));
    const depo = sahteDepo();
    const { sirlar, yeniUretildi } = await sirlariYukleVeyaUret({
      dosya,
      depo,
      kurulumTamamMi: false,
      anahtarKaliciMi: hepKalici,
      bekle: anindaBekle,
    });
    sirlariKaydet(sirlar);
    expect(yeniUretildi).toBe(true);
    const tekrar = await sirlariYukleVeyaUret({ dosya, depo, kurulumTamamMi: true, anahtarKaliciMi: hepKalici, bekle: anindaBekle });
    expect(tekrar.sirlar).toEqual(sirlar);
  });

  it('çözülen ama içeriği geçersiz dosya + kurulum yok → yeniden üretir', async () => {
    const depo = sahteDepo();
    fs.writeFileSync(dosya, await depo.sifrele(JSON.stringify({ s: 1, postgresParolasi: 'kisa' })));
    const { yeniUretildi } = await sirlariYukleVeyaUret({
      dosya,
      depo,
      kurulumTamamMi: false,
      anahtarKaliciMi: hepKalici,
      bekle: anindaBekle,
    });
    expect(yeniUretildi).toBe(true);
  });

  it('dosya bozuk + kurulum var → cozulemedi; dosya yerinde kalır', async () => {
    fs.writeFileSync(dosya, Buffer.from('bozuk veri'));
    const hata = await hataYakala(
      sirlariYukleVeyaUret({ dosya, depo: sahteDepo(), kurulumTamamMi: true, anahtarKaliciMi: hepKalici, bekle: anindaBekle }),
    );
    expect(hata.tur).toBe('cozulemedi');
    expect(fs.readFileSync(dosya, 'utf8')).toBe('bozuk veri');
  });

  it('çözülen ama içeriği geçersiz dosya + kurulum var → cozulemedi', async () => {
    const depo = sahteDepo();
    fs.writeFileSync(dosya, await depo.sifrele('{"s":2}'));
    const hata = await hataYakala(
      sirlariYukleVeyaUret({ dosya, depo, kurulumTamamMi: true, anahtarKaliciMi: hepKalici, bekle: anindaBekle }),
    );
    expect(hata.tur).toBe('cozulemedi');
  });

  it('dosya yok + kurulum var → eksik; dosya üretilmez', async () => {
    const depo = sahteDepo();
    const hata = await hataYakala(
      sirlariYukleVeyaUret({ dosya, depo, kurulumTamamMi: true, anahtarKaliciMi: hepKalici, bekle: anindaBekle }),
    );
    expect(hata.tur).toBe('eksik');
    expect(fs.existsSync(dosya)).toBe(false);
    expect(depo.sifrelemeSayisi).toBe(0);
  });

  it('depo kullanılamıyor → depo-yok', async () => {
    const depo = sahteDepo();
    depo.kullanilabilir = false;
    const hata = await hataYakala(
      sirlariYukleVeyaUret({ dosya, depo, kurulumTamamMi: false, anahtarKaliciMi: hepKalici, bekle: anindaBekle }),
    );
    expect(hata.tur).toBe('depo-yok');
    expect(fs.existsSync(dosya)).toBe(false);
  });

  it('yenidenSifrele: true → dosya yeniden yazılır, sırlar aynı', async () => {
    const depo = sahteDepo();
    const ilk = await sirlariYukleVeyaUret({ dosya, depo, kurulumTamamMi: false, anahtarKaliciMi: hepKalici, bekle: anindaBekle });
    sirlariKaydet(ilk.sirlar);
    const eskiZaman = new Date(Date.now() - 60_000);
    fs.utimesSync(dosya, eskiZaman, eskiZaman);
    depo.yenidenSifreleIste = true;
    const ikinci = await sirlariYukleVeyaUret({ dosya, depo, kurulumTamamMi: true, anahtarKaliciMi: hepKalici, bekle: anindaBekle });
    expect(ikinci).toEqual({ sirlar: ilk.sirlar, yeniUretildi: false, kilitKuruldu: false });
    expect(depo.sifrelemeSayisi).toBe(2);
    expect(fs.statSync(dosya).mtimeMs).toBeGreaterThan(eskiZaman.getTime() + 1000);
  });

  it('veri kökü klasörü yoksa yaratılır (ilk açılış)', async () => {
    const icDosya = path.join(kok, 'yeni-kok', 'sirlar.bin');
    const { sirlar } = await sirlariYukleVeyaUret({
      dosya: icDosya,
      depo: sahteDepo(),
      kurulumTamamMi: false,
      anahtarKaliciMi: hepKalici,
      bekle: anindaBekle,
    });
    sirlariKaydet(sirlar);
    expect(fs.existsSync(icDosya)).toBe(true);
    expect(fs.readdirSync(path.dirname(icDosya))).toEqual(['sirlar.bin']);
  });

  it('önceki çalışmadan kalan .tmp artığı silinir', async () => {
    fs.writeFileSync(`${dosya}.tmp`, 'artik');
    const { sirlar } = await sirlariYukleVeyaUret({
      dosya,
      depo: sahteDepo(),
      kurulumTamamMi: false,
      anahtarKaliciMi: hepKalici,
      bekle: anindaBekle,
    });
    sirlariKaydet(sirlar);
    tmpYok();
  });

  it('fırlatılan hiçbir mesaj sır değeri, dosya adı ya da yolu içermez', () => {
    expect(yakalananMesajlar.length).toBeGreaterThanOrEqual(8);
    expect(gorulenSirlar.size).toBeGreaterThanOrEqual(9);
    for (const mesaj of yakalananMesajlar) {
      for (const sir of gorulenSirlar) expect(mesaj.includes(sir), 'mesajda sır').toBe(false);
      expect(mesaj).not.toContain('sirlar.bin');
      expect(mesaj).not.toContain('ilkadim-sirlar-');
      expect(mesaj).not.toContain('bozuk veri');
    }
  });
});

describe('kilit işareti ve sirlariYaz (Y6-6 kartı A3)', () => {
  function ornekSirlar(): VeritabaniSirlari {
    return {
      postgresParolasi: 'A'.repeat(16) + 'b'.repeat(16),
      authenticatorParolasi: 'C'.repeat(16) + 'd'.repeat(16),
      jwtGizlisi: 'E'.repeat(24) + 'f'.repeat(24),
    };
  }

  it('ilk üretim kilitKuruldu: false döner', async () => {
    const sonuc = await sirlariYukleVeyaUret({ dosya, depo: sahteDepo(), kurulumTamamMi: false, anahtarKaliciMi: hepKalici, bekle: anindaBekle });
    expect(sonuc.kilitKuruldu).toBe(false);
    expect(sonuc.yeniUretildi).toBe(true);
  });

  it('kilit alanı olmayan eski dosya kilitKuruldu: false okunur', async () => {
    const depo = sahteDepo();
    const sirlar = ornekSirlar();
    fs.writeFileSync(dosya, await depo.sifrele(JSON.stringify({ s: 1, ...sirlar })));
    const sonuc = await sirlariYukleVeyaUret({ dosya, depo, kurulumTamamMi: true, anahtarKaliciMi: hepKalici, bekle: anindaBekle });
    expect(sonuc).toEqual({ sirlar, yeniUretildi: false, kilitKuruldu: false });
  });

  it('sirlariYaz(kilitKuruldu: true) sonrası yükleme true ve AYNI üç sır; biçim { s: 1, …, kilit: true }', async () => {
    const depo = sahteDepo();
    const ilk = await sirlariYukleVeyaUret({ dosya, depo, kurulumTamamMi: false, anahtarKaliciMi: hepKalici, bekle: anindaBekle });
    await sirlariYaz({ dosya, depo, sirlar: ilk.sirlar, kilitKuruldu: true, anahtarKaliciMi: hepKalici, bekle: anindaBekle });
    expect(JSON.parse(depo.acikMetinler.at(-1) ?? '{}') as Record<string, unknown>).toEqual({ s: 1, ...ilk.sirlar, kilit: true });
    const sonra = await sirlariYukleVeyaUret({ dosya, depo, kurulumTamamMi: true, anahtarKaliciMi: hepKalici, bekle: anindaBekle });
    expect(sonra).toEqual({ sirlar: ilk.sirlar, yeniUretildi: false, kilitKuruldu: true });
  });

  it('sirlariYaz(kilitKuruldu: false) kilit alanı yazmaz', async () => {
    const depo = sahteDepo();
    const sirlar = ornekSirlar();
    await sirlariYaz({ dosya, depo, sirlar, kilitKuruldu: false, anahtarKaliciMi: hepKalici, bekle: anindaBekle });
    expect(JSON.parse(depo.acikMetinler.at(-1) ?? '{}') as Record<string, unknown>).toEqual({ s: 1, ...sirlar });
  });

  it('yeniden şifreleme kilit işaretini korur', async () => {
    const depo = sahteDepo();
    const sirlar = ornekSirlar();
    await sirlariYaz({ dosya, depo, sirlar, kilitKuruldu: true, anahtarKaliciMi: hepKalici, bekle: anindaBekle });
    depo.yenidenSifreleIste = true;
    await sirlariYukleVeyaUret({ dosya, depo, kurulumTamamMi: true, anahtarKaliciMi: hepKalici, bekle: anindaBekle });
    expect(depo.sifrelemeSayisi).toBe(2);
    depo.yenidenSifreleIste = false;
    const sonra = await sirlariYukleVeyaUret({ dosya, depo, kurulumTamamMi: true, anahtarKaliciMi: hepKalici, bekle: anindaBekle });
    expect(sonra.kilitKuruldu).toBe(true);
  });

  it('sirlariYaz var olan dosyanın yerine atomik yazar ve .tmp bırakmaz; yazılan dosya açık metni içermez', async () => {
    const depo = sahteDepo();
    fs.writeFileSync(dosya, 'eski');
    const sirlar = ornekSirlar();
    await sirlariYaz({ dosya, depo, sirlar, kilitKuruldu: true, anahtarKaliciMi: hepKalici, bekle: anindaBekle });
    const disk = fs.readFileSync(dosya);
    for (const deger of [sirlar.postgresParolasi, sirlar.authenticatorParolasi, sirlar.jwtGizlisi, 'postgresParolasi', 'kilit']) {
      expect(disk.includes(Buffer.from(deger))).toBe(false);
    }
    tmpYok();
  });

  it('sirlariYaz: anahtar 10 sn içinde kalıcılaşmazsa kalici-degil; mesajda sır ve yol yok', async () => {
    const depo = sahteDepo();
    const sirlar = ornekSirlar();
    const beklemeler: number[] = [];
    let hata: unknown;
    try {
      await sirlariYaz({
        dosya,
        depo,
        sirlar,
        kilitKuruldu: true,
        anahtarKaliciMi: () => false,
        bekle: async (ms) => {
          beklemeler.push(ms);
        },
      });
    } catch (e) {
      hata = e;
    }
    expect(hata).toBeInstanceOf(SirHatasi);
    expect((hata as SirHatasi).tur).toBe('kalici-degil');
    expect(beklemeler.reduce((a, b) => a + b, 0)).toBe(10_000);
    const mesaj = `${String((hata as Error).message)} ${String((hata as Error).stack)}`;
    for (const sir of [sirlar.postgresParolasi, sirlar.authenticatorParolasi, sirlar.jwtGizlisi, 'sirlar.bin', 'ilkadim-sirlar-']) {
      expect(mesaj.includes(sir)).toBe(false);
    }
  });

  it('sirlariYaz: depo kullanılamıyorsa depo-yok; dosya yazılmaz', async () => {
    const depo = sahteDepo();
    depo.kullanilabilir = false;
    let hata: unknown;
    try {
      await sirlariYaz({ dosya, depo, sirlar: ornekSirlar(), kilitKuruldu: true, anahtarKaliciMi: hepKalici, bekle: anindaBekle });
    } catch (e) {
      hata = e;
    }
    expect((hata as SirHatasi).tur).toBe('depo-yok');
    expect(fs.existsSync(dosya)).toBe(false);
  });
});
