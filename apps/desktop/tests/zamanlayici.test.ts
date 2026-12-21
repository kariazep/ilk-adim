// Zamanlayıcı çekirdeği (Y7-3 kartı A1, G3, G5, G6, G7). Sahte saat ve sahte koşu kaydıyla; gerçek veritabanı
// zamanlayici-kayit.test.ts'tedir. Sahte kayıt İstanbul gününü sabit +3 saatle kendisi hesaplar: gün sınırı iddiaları
// ürünün istanbulGunu işlevine dayanmaz.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Gunluk } from '../src/cekirdek/gunluk.ts';
import { istanbulGunu, SESSIZ_ISLER, type SessizIs } from '../src/cekirdek/zamanlayici/isler.ts';
import type { KosuKaydi } from '../src/cekirdek/zamanlayici/kosu-kaydi.ts';
import { zamanlayiciKur, type Zamanlayici } from '../src/cekirdek/zamanlayici/zamanlayici.ts';

const DAKIKA = 60_000;
const ARALIK = 15 * DAKIKA;
const SAAT = 60 * DAKIKA;
const GUN = 24 * SAAT;
const SIRA = ['mark-overdue-invoices', 'cleanup-idempotency-keys', 'scan-attendance-alerts'];
// İstanbul'da 14 Aralık 2026 saat 10:00.
const BUGUN = Date.parse('2026-12-14T07:00:00.000Z');

interface Satir {
  duzey: string;
  olay: string;
  hata?: unknown;
  ayrinti?: Record<string, unknown>;
}

function sahteGunluk(): { gunluk: Gunluk; satirlar: Satir[] } {
  const satirlar: Satir[] = [];
  return {
    satirlar,
    gunluk: {
      bilgi: (olay, ayrinti) => satirlar.push({ duzey: 'bilgi', olay, ayrinti }),
      uyari: (olay, ayrinti) => satirlar.push({ duzey: 'uyari', olay, ayrinti }),
      hata: (olay, hata, ayrinti) => satirlar.push({ duzey: 'hata', olay, hata, ayrinti }),
    },
  };
}

const gunuHesapla = (an: number): string => new Date(an + 3 * SAAT).toISOString().slice(0, 10);

// Bellekteki koşu kaydı: `satirlar` başarılı koşular (önceden doldurulabilir), `kosular` bu testte başlatılan koşular.
function sahteKayit(): {
  kayit: KosuKaydi;
  satirlar: Array<{ ad: string; an: number }>;
  kosular: Array<{ ad: SessizIs; an: number }>;
  okunanGunler: string[];
  davranis: { kos: (ad: SessizIs) => Promise<number>; oku: () => void };
} {
  const satirlar: Array<{ ad: string; an: number }> = [];
  const kosular: Array<{ ad: SessizIs; an: number }> = [];
  const okunanGunler: string[] = [];
  const davranis: { kos: (ad: SessizIs) => Promise<number>; oku: () => void } = {
    kos: () => Promise.resolve(0),
    oku: () => undefined,
  };
  return {
    satirlar,
    kosular,
    okunanGunler,
    davranis,
    kayit: {
      async kosanlar(gun) {
        okunanGunler.push(gun);
        davranis.oku();
        return new Set(satirlar.filter((s) => gunuHesapla(s.an) === gun).map((s) => s.ad));
      },
      async kos(ad, an) {
        kosular.push({ ad, an });
        const sonuc = await davranis.kos(ad);
        satirlar.push({ ad, an });
        return sonuc;
      },
    },
  };
}

const acik: Zamanlayici[] = [];
function kur(girdi: Parameters<typeof zamanlayiciKur>[0]): Zamanlayici {
  const zamanlayici = zamanlayiciKur(girdi);
  acik.push(zamanlayici);
  return zamanlayici;
}
const bekle = (ms = 0): Promise<unknown> => vi.advanceTimersByTimeAsync(ms);
const uclu = (an: number): Array<{ ad: string; an: number }> => SIRA.map((ad) => ({ ad, an }));
const adlar = (k: { kosular: Array<{ ad: string }> }): string[] => k.kosular.map((s) => s.ad);

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(BUGUN);
});
afterEach(async () => {
  while (acik.length > 0) await acik.pop()?.durdur();
  vi.useRealTimers();
});

describe('iş listesi ve İstanbul günü', () => {
  it('SESSIZ_ISLER üç işi bağlayıcı sırayla taşır', () => {
    expect(SESSIZ_ISLER.map((i) => [i.ad, i.islev])).toEqual([
      ['mark-overdue-invoices', 'mark_overdue_invoices'],
      ['cleanup-idempotency-keys', 'cleanup_idempotency_keys'],
      ['scan-attendance-alerts', 'scan_attendance_alerts'],
    ]);
  });

  it('istanbulGunu: gün UTC 21:00de döner; ay ve yıl sonu doğru; biçim YYYY-MM-DD', () => {
    expect(istanbulGunu(Date.parse('2026-12-14T20:59:59.999Z'))).toBe('2026-12-14');
    expect(istanbulGunu(Date.parse('2026-12-14T21:00:00.000Z'))).toBe('2026-12-15');
    expect(istanbulGunu(Date.parse('2026-12-31T21:00:00.000Z'))).toBe('2027-01-01');
    expect(istanbulGunu(Date.parse('2027-03-04T07:00:00.000Z'))).toBe('2027-03-04');
  });
});

describe('P1-1 — kaçırılan günler', () => {
  it('son kayıt üç gün öncesine aitse açılışta her iş tam bir kez, sırayla ve şimdiki anla koşar', async () => {
    const k = sahteKayit();
    k.satirlar.push(...uclu(BUGUN - 3 * GUN));
    k.davranis.kos = (ad) => Promise.resolve(ad === 'mark-overdue-invoices' ? 4 : 0);
    const { gunluk, satirlar } = sahteGunluk();
    kur({ kayit: k.kayit, gunluk });
    await bekle();
    expect(k.kosular).toEqual(uclu(BUGUN));
    expect(satirlar.map((s) => [s.duzey, s.olay, s.ayrinti?.is, s.ayrinti?.sonuc])).toEqual([
      ['bilgi', 'zamanlayici', 'mark-overdue-invoices', 4],
      ['bilgi', 'zamanlayici', 'cleanup-idempotency-keys', 0],
      ['bilgi', 'zamanlayici', 'scan-attendance-alerts', 0],
    ]);
    for (const s of satirlar) {
      expect(Object.keys(s.ayrinti ?? {}).sort()).toEqual(['is', 'sonuc', 'sureMs']);
      expect(typeof s.ayrinti?.sureMs).toBe('number');
    }
  });
});

describe('P1-2 — aynı gün', () => {
  it('yeniden açılışta ve aynı gün içindeki sonraki denetimlerde hiçbir iş koşmaz', async () => {
    const k = sahteKayit();
    const { gunluk } = sahteGunluk();
    const ilk = kur({ kayit: k.kayit, gunluk });
    await bekle();
    expect(adlar(k)).toEqual(SIRA);
    await bekle(4 * ARALIK);
    expect(adlar(k)).toEqual(SIRA);
    await ilk.durdur();

    kur({ kayit: k.kayit, gunluk });
    await bekle(4 * ARALIK);
    expect(adlar(k)).toEqual(SIRA);
  });

  it('üç iş bittikten sonra aynı gün kayıt da okunmaz', async () => {
    const k = sahteKayit();
    const { gunluk } = sahteGunluk();
    kur({ kayit: k.kayit, gunluk });
    await bekle(8 * ARALIK);
    expect(adlar(k)).toEqual(SIRA);
    expect(k.okunanGunler).toEqual(['2026-12-14']);
  });

  it('günün işlerinden biri zaten koşmuşsa yalnız kalanlar koşar', async () => {
    const k = sahteKayit();
    k.satirlar.push({ ad: 'cleanup-idempotency-keys', an: BUGUN - SAAT });
    const { gunluk } = sahteGunluk();
    kur({ kayit: k.kayit, gunluk });
    await bekle();
    expect(adlar(k)).toEqual(['mark-overdue-invoices', 'scan-attendance-alerts']);
  });
});

describe('P1-3 — program günlerce açık', () => {
  it('15 dakikalık adımlarla iki İstanbul gece yarısı: iş başına toplam 3 koşu', async () => {
    const k = sahteKayit();
    const { gunluk } = sahteGunluk();
    kur({ kayit: k.kayit, gunluk });
    for (let gecen = 0; gecen < 2 * GUN; gecen += ARALIK) await bekle(ARALIK);
    expect(adlar(k)).toEqual([...SIRA, ...SIRA, ...SIRA]);
    expect(k.okunanGunler).toEqual(['2026-12-14', '2026-12-15', '2026-12-16']);
  });

  it('gün sınırı UTC 21:00dir: 20:59da koşmaz, 21:00de koşar', async () => {
    vi.setSystemTime(Date.parse('2026-12-14T20:44:00.000Z'));
    const k = sahteKayit();
    const { gunluk } = sahteGunluk();
    kur({ kayit: k.kayit, gunluk, aralikMs: DAKIKA });
    await bekle(15 * DAKIKA);
    expect(new Date().toISOString()).toBe('2026-12-14T20:59:00.000Z');
    expect(adlar(k)).toEqual(SIRA);
    await bekle(DAKIKA);
    expect(adlar(k)).toEqual([...SIRA, ...SIRA]);
    expect(k.kosular.at(-1)?.an).toBe(Date.parse('2026-12-14T21:00:00.000Z'));
  });
});

describe('P1-4 — saat geri alınır', () => {
  it('aynı gün içinde geri alınırsa koşmaz (açık programda ve yeniden açılışta)', async () => {
    const k = sahteKayit();
    const { gunluk } = sahteGunluk();
    const ilk = kur({ kayit: k.kayit, gunluk });
    await bekle();
    vi.setSystemTime(BUGUN - 5 * SAAT);
    await bekle(2 * ARALIK);
    await ilk.durdur();
    kur({ kayit: k.kayit, gunluk });
    await bekle();
    expect(adlar(k)).toEqual(SIRA);
  });

  it('bir gün geri alınırsa o günün kaydı varken koşmaz; saat düzelince de koşmaz', async () => {
    const k = sahteKayit();
    k.satirlar.push(...uclu(BUGUN - GUN));
    const { gunluk } = sahteGunluk();
    kur({ kayit: k.kayit, gunluk });
    await bekle();
    expect(adlar(k)).toEqual(SIRA);
    vi.setSystemTime(BUGUN - GUN);
    await bekle(ARALIK);
    vi.setSystemTime(BUGUN + SAAT);
    await bekle(ARALIK);
    expect(k.okunanGunler).toEqual(['2026-12-14', '2026-12-13', '2026-12-14']);
    expect(adlar(k)).toEqual(SIRA);
  });

  it('yalnız gelecek tarihli kayıt varsa bugünün işi koşar', async () => {
    const k = sahteKayit();
    k.satirlar.push(...uclu(BUGUN + 5 * GUN));
    const { gunluk } = sahteGunluk();
    kur({ kayit: k.kayit, gunluk });
    await bekle();
    expect(k.kosular).toEqual(uclu(BUGUN));
  });
});

describe('P1-5 — hata', () => {
  it('bir işin hatası öbürlerini engellemez; yalnız hatalı iş yeniden denenir; günde tek satır, hata metni yok', async () => {
    const k = sahteKayit();
    const bozuk = { acik: true };
    k.davranis.kos = (ad) =>
      bozuk.acik && ad === 'cleanup-idempotency-keys' ? Promise.reject(new Error('GIZLI-HATA-METNI')) : Promise.resolve(0);
    const { gunluk, satirlar } = sahteGunluk();
    kur({ kayit: k.kayit, gunluk });
    await bekle();
    expect(adlar(k)).toEqual(SIRA);
    await bekle(2 * ARALIK);
    expect(adlar(k)).toEqual([...SIRA, 'cleanup-idempotency-keys', 'cleanup-idempotency-keys']);

    const hatalar = (): Satir[] => satirlar.filter((s) => s.olay === 'zamanlayici-hata');
    expect(hatalar()).toEqual([
      { duzey: 'hata', olay: 'zamanlayici-hata', hata: undefined, ayrinti: { is: 'cleanup-idempotency-keys' } },
    ]);
    expect(JSON.stringify(satirlar)).not.toContain('GIZLI-HATA-METNI');

    bozuk.acik = false;
    await bekle(ARALIK);
    expect(adlar(k).slice(5)).toEqual(['cleanup-idempotency-keys']);
    await bekle(ARALIK);
    expect(k.kosular).toHaveLength(6);

    bozuk.acik = true;
    await bekle(GUN);
    expect(hatalar()).toHaveLength(2);
  });

  it('kayıt okunamazsa hiçbir iş koşmaz, günde tek kayit-okuma satırı düşer; okununca işler koşar', async () => {
    const k = sahteKayit();
    k.davranis.oku = () => {
      throw new Error('GIZLI-HATA-METNI');
    };
    const { gunluk, satirlar } = sahteGunluk();
    kur({ kayit: k.kayit, gunluk });
    await bekle(2 * ARALIK);
    expect(k.okunanGunler).toHaveLength(3);
    expect(k.kosular).toEqual([]);
    expect(satirlar).toEqual([
      { duzey: 'hata', olay: 'zamanlayici-hata', hata: undefined, ayrinti: { is: 'kayit-okuma' } },
    ]);
    k.davranis.oku = () => undefined;
    await bekle(ARALIK);
    expect(adlar(k)).toEqual(SIRA);
  });
});

describe('P1-6 — başlama ve durdurma', () => {
  it('durdur süren işi bekler, sıradakini başlatmaz, zamanlayıcı bırakmaz; ikinci çağrı zararsız', async () => {
    const k = sahteKayit();
    let bitir: (n: number) => void = () => undefined;
    k.davranis.kos = () => new Promise<number>((coz) => (bitir = coz));
    const { gunluk } = sahteGunluk();
    const z = kur({ kayit: k.kayit, gunluk });
    await bekle();
    expect(adlar(k)).toEqual(['mark-overdue-invoices']);

    let durdu = false;
    const durdurma = z.durdur().then(() => {
      durdu = true;
    });
    await bekle();
    expect(durdu).toBe(false);
    bitir(1);
    await durdurma;
    expect(k.satirlar).toHaveLength(1);
    await z.durdur();
    await bekle(2 * GUN);
    expect(adlar(k)).toEqual(['mark-overdue-invoices']);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('durdur süren iş hata verse de hata fırlatmaz', async () => {
    const k = sahteKayit();
    let dusur: (hata: Error) => void = () => undefined;
    k.davranis.kos = () => new Promise<number>((_coz, reddet) => (dusur = reddet));
    const { gunluk } = sahteGunluk();
    const z = kur({ kayit: k.kayit, gunluk });
    await bekle();
    const durdurma = z.durdur();
    dusur(new Error('x'));
    await expect(durdurma).resolves.toBeUndefined();
    expect(adlar(k)).toEqual(['mark-overdue-invoices']);
  });

  it('turlar arasında durdur: bekleyen zamanlayıcı temizlenir', async () => {
    const k = sahteKayit();
    const { gunluk } = sahteGunluk();
    const z = kur({ kayit: k.kayit, gunluk });
    await bekle();
    expect(vi.getTimerCount()).toBe(1);
    await z.durdur();
    expect(vi.getTimerCount()).toBe(0);
    await bekle(2 * GUN);
    expect(adlar(k)).toEqual(SIRA);
  });

  it('once çözülene dek hiçbir iş koşmaz; çözülünce ilk tur koşar', async () => {
    const k = sahteKayit();
    const { gunluk } = sahteGunluk();
    let hazir: (deger: unknown) => void = () => undefined;
    kur({ kayit: k.kayit, gunluk, once: new Promise((coz) => (hazir = coz)) });
    await bekle(2 * ARALIK);
    expect(k.okunanGunler).toEqual([]);
    hazir(undefined);
    await bekle();
    expect(adlar(k)).toEqual(SIRA);
  });

  it('once reddedilse de ilk tur koşar', async () => {
    const k = sahteKayit();
    const { gunluk } = sahteGunluk();
    kur({ kayit: k.kayit, gunluk, once: Promise.reject(new Error('x')) });
    await bekle();
    expect(adlar(k)).toEqual(SIRA);
  });

  it('once çözülmeden durdurulursa durdur takılmaz ve sonradan çözülse de hiçbir iş koşmaz', async () => {
    const k = sahteKayit();
    const { gunluk } = sahteGunluk();
    let hazir: (deger: unknown) => void = () => undefined;
    const z = kur({ kayit: k.kayit, gunluk, once: new Promise((coz) => (hazir = coz)) });
    await z.durdur();
    hazir(undefined);
    await bekle(2 * GUN);
    expect(k.okunanGunler).toEqual([]);
    expect(k.kosular).toEqual([]);
    expect(vi.getTimerCount()).toBe(0);
  });
});
