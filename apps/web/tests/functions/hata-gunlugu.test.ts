// apps/web/tests/functions/hata-gunlugu.test.ts
// Sunucu modülü `supabase/functions/_shared/hata-gunlugu.ts` — yerel hata günlüğünün sözleşme testi:
// işlev eşzamanlıdır, hiçbir koşulda fırlatmaz ve tek satır yazar; hata iletisi kişisel veri
// maskelemesinden geçer ve 500 karakterde kesilir; bağlamdan yalnız `function` ve `action` alınır;
// yığın izinin yalnız çerçeve satırları (en çok 8) yazılır; ağ çağrısı ve ortam okuması yoktur.
// Modül yalnız `./redaksiyon.ts` ithal eder (Deno'ya özgü sözdizimi yok), bu yüzden vitest'ten
// doğrudan ithal edilir; kaynak testi dosyayı `?raw` ile okur.
import { describe, expect, it, vi } from 'vitest';
import { hataGunlugeYaz, type HataBaglami } from '../../../../supabase/functions/_shared/hata-gunlugu.ts';
import hataGunluguKaynagi from '../../../../supabase/functions/_shared/hata-gunlugu.ts?raw';

const ONEK = '[hata] ';

// Tek çağrılık yardımcı: `console.error`u izler, işlevi çağırır, yazılan TEK satırı ayrıştırıp döner.
function kayitAl(baglam: HataBaglami, hata: unknown): Record<string, unknown> {
  const izci = vi.spyOn(console, 'error').mockImplementation(() => {});
  try {
    hataGunlugeYaz(baglam, hata);
    expect(izci).toHaveBeenCalledTimes(1);
    expect(izci.mock.calls[0]).toHaveLength(1);
    const satir = izci.mock.calls[0][0];
    expect(typeof satir).toBe('string');
    expect(String(satir).startsWith(ONEK)).toBe(true);
    return JSON.parse(String(satir).slice(ONEK.length)) as Record<string, unknown>;
  } finally {
    izci.mockRestore();
  }
}

describe('hataGunlugeYaz — yerel hata günlüğü', () => {
  it('tek console.error çağrısı, tek dizge argüman, [hata] öneki', () => {
    const izci = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      hataGunlugeYaz({ function: 'manage-x' }, new Error('bozuk'));
      expect(izci).toHaveBeenCalledTimes(1);
      expect(izci.mock.calls[0]).toHaveLength(1);
      const satir = izci.mock.calls[0][0];
      expect(typeof satir).toBe('string');
      expect(String(satir).startsWith(ONEK)).toBe(true);
      expect(() => JSON.parse(String(satir).slice(ONEK.length))).not.toThrow();
    } finally {
      izci.mockRestore();
    }
  });

  it('kayıt alanları: function, action, tur, mesaj, yigin', () => {
    const kayit = kayitAl({ function: 'manage-x', action: 'eylem-a' }, new TypeError('yanlış tür'));
    expect(Object.keys(kayit)).toEqual(['function', 'action', 'tur', 'mesaj', 'yigin']);
    expect(kayit.function).toBe('manage-x');
    expect(kayit.action).toBe('eylem-a');
    expect(kayit.tur).toBe('TypeError');
    expect(kayit.mesaj).toBe('yanlış tür');
    expect(Array.isArray(kayit.yigin)).toBe(true);
  });

  it('action verilmezse alan yazılmaz', () => {
    const yok = kayitAl({ function: 'manage-x' }, new Error('bozuk'));
    expect(Object.keys(yok)).toEqual(['function', 'tur', 'mesaj', 'yigin']);

    // Değeri `undefined` ya da dizge olmayan `action` da alanı doğurmaz.
    const tanimsiz = kayitAl({ function: 'manage-x', action: undefined }, new Error('bozuk'));
    expect(Object.keys(tanimsiz)).toEqual(['function', 'tur', 'mesaj', 'yigin']);
    const sayi = kayitAl({ function: 'manage-x', action: 5 } as unknown as HataBaglami, new Error('bozuk'));
    expect(Object.keys(sayi)).toEqual(['function', 'tur', 'mesaj', 'yigin']);
  });

  it('ileti maskelenir (kimlik no, telefon, e-posta)', () => {
    const kayit = kayitAl(
      { function: 'manage-x' },
      new Error('kimlik 12345678901, tel 0555 111 11 11, posta ali@ornek.com'),
    );
    expect(kayit.mesaj).toBe('kimlik [TCKN], tel [TELEFON], posta [EPOSTA]');
    const yazilan = JSON.stringify(kayit);
    expect(yazilan).not.toContain('12345678901');
    expect(yazilan).not.toContain('0555 111 11 11');
    expect(yazilan).not.toContain('ali@ornek.com');
  });

  it('ileti 500 karakterde kesilir', () => {
    const uzun = kayitAl({ function: 'manage-x' }, new Error('a'.repeat(900)));
    expect(String(uzun.mesaj)).toHaveLength(500);

    const sinirda = kayitAl({ function: 'manage-x' }, new Error('b'.repeat(500)));
    expect(String(sinirda.mesaj)).toHaveLength(500);

    const kisa = kayitAl({ function: 'manage-x' }, new Error('c'.repeat(499)));
    expect(String(kisa.mesaj)).toHaveLength(499);
  });

  it('bağlamda izinli olmayan anahtar yazılmaz', () => {
    // Fazladan anahtarlar değişken üzerinden verilir (nesne sabitinde fazlalık denetimi derlemeyi durdururdu).
    const fazlali = { function: 'manage-x', action: 'eylem-a', alertId: 'uyari-1', organizationId: 'okul-1', code: 'k' };
    const kayit = kayitAl(fazlali, new Error('bozuk'));
    expect(Object.keys(kayit)).toEqual(['function', 'action', 'tur', 'mesaj', 'yigin']);
    const yazilan = JSON.stringify(kayit);
    expect(yazilan).not.toContain('uyari-1');
    expect(yazilan).not.toContain('okul-1');

    // Bağlam hiç verilmese ya da bozuk gelse de günlük düşmez; ad `bilinmiyor` olur.
    expect(kayitAl(null as unknown as HataBaglami, new Error('bozuk')).function).toBe('bilinmiyor');
    expect(kayitAl(undefined as unknown as HataBaglami, new Error('bozuk')).function).toBe('bilinmiyor');
    expect(kayitAl({ function: 7 } as unknown as HataBaglami, new Error('bozuk')).function).toBe('bilinmiyor');
  });

  it('Error olmayan değer (dizge, sayı, null) yazılır', () => {
    const dizge = kayitAl({ function: 'manage-x' }, 'düz metin');
    expect(dizge.tur).toBe('Error');
    expect(dizge.mesaj).toBe('düz metin');
    expect(dizge.yigin).toEqual([]);

    const sayi = kayitAl({ function: 'manage-x' }, 42);
    expect(sayi.tur).toBe('Error');
    expect(sayi.mesaj).toBe('42');
    expect(sayi.yigin).toEqual([]);

    const bos = kayitAl({ function: 'manage-x' }, null);
    expect(bos.tur).toBe('Error');
    expect(bos.mesaj).toBe('null');
    expect(bos.yigin).toEqual([]);
  });

  it('yığın: yalnız çerçeve satırları, en çok 8', () => {
    const hata = new Error('bozuk');
    const cerceveler = Array.from({ length: 12 }, (_, sira) => `    at f${sira} (modul)`);
    hata.stack = ['Error: bozuk', ...cerceveler, 'ek bilgi satırı'].join('\n');
    const kayit = kayitAl({ function: 'manage-x' }, hata);
    expect(kayit.yigin).toEqual(Array.from({ length: 8 }, (_, sira) => `at f${sira} (modul)`));

    // Sekizden az çerçeve varsa hepsi yazılır; ileti satırı ve çerçeve olmayan satırlar yazılmaz.
    const az = new Error('bozuk');
    az.stack = ['Error: bozuk', '    at f0 (modul)', 'ek bilgi satırı', '    at f1 (bilinmeyen)'].join('\n');
    expect(kayitAl({ function: 'manage-x' }, az).yigin).toEqual(['at f0 (modul)', 'at f1 (bilinmeyen)']);

    // Yığın dizge değilse boş dizi yazılır.
    const yiginsiz = new Error('bozuk');
    yiginsiz.stack = undefined;
    expect(kayitAl({ function: 'manage-x' }, yiginsiz).yigin).toEqual([]);
  });

  it('fırlatan değer (toString hatası) günlüğü düşürmez — yedek satır', () => {
    const patlayan = {
      toString(): string {
        throw new Error('dizgeye çevrilemedi');
      },
    };
    const izci = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      expect(() => hataGunlugeYaz({ function: 'manage-x' }, patlayan)).not.toThrow();
      expect(izci).toHaveBeenCalledTimes(1);
      expect(izci.mock.calls[0]).toEqual(['[hata] günlüğe yazılamadı']);
    } finally {
      izci.mockRestore();
    }
  });

  it('kaynak: ağ çağrısı ve ortam okuması yok', () => {
    // Kör-tarama sigortası: kaynak gerçekten okundu (boş dize "temiz" yalanını söylemesin).
    expect(hataGunluguKaynagi.length).toBeGreaterThan(500);
    expect(hataGunluguKaynagi.includes('export function hataGunlugeYaz')).toBe(true);
    expect(hataGunluguKaynagi.includes('fetch(')).toBe(false);
    expect(hataGunluguKaynagi.includes('Deno.env')).toBe(false);
    expect(hataGunluguKaynagi.includes('await ')).toBe(false);
  });
});
