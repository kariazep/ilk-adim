// apps/web/tests/features/media/klasore-kaydet.test.ts — Y4-5b P4 (F7):
// galeri "Klasöre kaydet" saf dosya adı kuralı + kaydetme döngüsü. Klasör
// tanıtıcısı ve fetch sahte nesnedir (tarayıcının klasör seçme penceresi
// jsdom'da yoktur).
import { describe, it, expect, vi, afterEach } from 'vitest';
import { dosyaAdiUret, klasoreKaydet, type KlasorTanitici } from '../../../src/features/media/klasore-kaydet';
import { MEDIA_METIN } from '../../../src/features/media/messages';
import type { MediaItemWithUrl } from '../../../src/features/media/api';

const TARIH = '2026-11-22T09:00:00.000Z';

function oge(overrides: Partial<MediaItemWithUrl> = {}): MediaItemWithUrl {
  return {
    id: 'm-1',
    classId: 'class-1',
    uploadedBy: 'u1',
    title: 'Bahçe',
    description: null,
    targetChildId: null,
    storagePath: 'org-1/class-1/uuid.png',
    contentType: 'image',
    kvkkMasked: false,
    createdAt: TARIH,
    url: 'https://imzali/1',
    ...overrides,
  };
}

function sahteKlasor() {
  const yazilanlar: { ad: string; veri: Blob }[] = [];
  const klasor: KlasorTanitici = {
    getFileHandle: vi.fn(async (ad: string) => ({
      createWritable: async () => ({
        write: async (veri: Blob) => {
          yazilanlar.push({ ad, veri });
        },
        close: async () => {},
      }),
    })),
  };
  return { klasor, yazilanlar };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('dosyaAdiUret', () => {
  it('ad başlık-gg.aa.yyyy.uzantı biçimindedir', () => {
    expect(dosyaAdiUret('Bahçe etkinliği', TARIH, 'png', new Set())).toBe('Bahçe etkinliği-22.11.2026.png');
  });

  it('aynı ad ikinci ve üçüncü kez gelirse -2 ve -3 eklenir', () => {
    const kullanilanlar = new Set<string>();
    const birinci = dosyaAdiUret('Bahçe', TARIH, 'jpg', kullanilanlar);
    kullanilanlar.add(birinci);
    const ikinci = dosyaAdiUret('Bahçe', TARIH, 'jpg', kullanilanlar);
    kullanilanlar.add(ikinci);
    const ucuncu = dosyaAdiUret('Bahçe', TARIH, 'jpg', kullanilanlar);
    expect([birinci, ikinci, ucuncu]).toEqual(['Bahçe-22.11.2026.jpg', 'Bahçe-22.11.2026-2.jpg', 'Bahçe-22.11.2026-3.jpg']);
  });

  it('büyük / küçük harf farkı ayrı ad sayılmaz (Windows klasörü)', () => {
    expect(dosyaAdiUret('bahçe', TARIH, 'jpg', new Set(['Bahçe-22.11.2026.jpg']))).toBe('bahçe-22.11.2026-2.jpg');
  });

  it('dosya adına girmeyen karakterler ve denetim karakterleri temizlenir', () => {
    expect(dosyaAdiUret('a/b\\c:d*e?f"g<h>i|j\u0007k', TARIH, 'png', new Set())).toBe('abcdefghijk-22.11.2026.png');
  });

  it('başlık boşsa ya da yalnız yasak karakterse yedek ad kullanılır', () => {
    const yedek = MEDIA_METIN.klasoreKaydet.yedekAd;
    expect(dosyaAdiUret('   ', TARIH, 'mp4', new Set())).toBe(`${yedek}-22.11.2026.mp4`);
    expect(dosyaAdiUret('/:*?', TARIH, 'mp4', new Set())).toBe(`${yedek}-22.11.2026.mp4`);
  });
});

describe('klasoreKaydet', () => {
  it('üç öğeden biri indirilemeyince döngü sürer, sonuç 3 dosyadan 2', async () => {
    const fetchSahte = vi.fn(async (adres: string) =>
      adres === 'https://imzali/2'
        ? new Response(null, { status: 404 })
        : new Response(new Blob(['veri'], { type: 'image/png' }), { status: 200 }),
    );
    vi.stubGlobal('fetch', fetchSahte);
    const { klasor, yazilanlar } = sahteKlasor();
    const ilerleme = vi.fn();

    const sonuc = await klasoreKaydet(
      [
        oge({ id: 'm-1', url: 'https://imzali/1' }),
        oge({ id: 'm-2', url: 'https://imzali/2' }),
        oge({ id: 'm-3', url: 'https://imzali/3', title: 'Video', contentType: 'video', storagePath: 'o/c/u.webm' }),
      ],
      klasor,
      ilerleme,
    );

    expect(sonuc).toEqual({ toplam: 3, kaydedilen: 2 });
    expect(MEDIA_METIN.klasoreKaydet.sonuc(sonuc.kaydedilen, sonuc.toplam)).toBe("3 dosyadan 2'si kaydedildi.");
    expect(yazilanlar.map((y) => y.ad)).toEqual(['Bahçe-22.11.2026.png', 'Video-22.11.2026.webm']);
    expect(ilerleme.mock.calls).toEqual([
      [1, 3],
      [2, 3],
      [3, 3],
    ]);
  });

  it('imzalı adresi olmayan öğe kaydedilmez, fetch çağrılmaz', async () => {
    const fetchSahte = vi.fn();
    vi.stubGlobal('fetch', fetchSahte);
    const { klasor } = sahteKlasor();

    const sonuc = await klasoreKaydet([oge({ url: null })], klasor, () => {});

    expect(sonuc).toEqual({ toplam: 1, kaydedilen: 0 });
    expect(fetchSahte).not.toHaveBeenCalled();
  });

  it('uzantı yol uzantısı yoksa içerik türünden gelir', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(new Blob(['v']), { status: 200 })));
    const { klasor, yazilanlar } = sahteKlasor();

    await klasoreKaydet([oge({ storagePath: 'o/c/uuid', contentType: 'video' })], klasor, () => {});

    expect(yazilanlar.map((y) => y.ad)).toEqual(['Bahçe-22.11.2026.mp4']);
  });
});

describe('MEDIA_METIN.klasoreKaydet.sonuc — Türkçe sayı eki', () => {
  it.each([
    [12, 12, "12 dosyadan 12'si kaydedildi."],
    [5, 1, "5 dosyadan 1'i kaydedildi."],
    [5, 3, "5 dosyadan 3'ü kaydedildi."],
    [10, 6, "10 dosyadan 6'sı kaydedildi."],
    [10, 9, "10 dosyadan 9'u kaydedildi."],
    [10, 10, "10 dosyadan 10'u kaydedildi."],
    [40, 40, "40 dosyadan 40'ı kaydedildi."],
    [100, 100, "100 dosyadan 100'ü kaydedildi."],
    [3, 0, "3 dosyadan 0'ı kaydedildi."],
  ])('%i dosyadan %i', (toplam, kaydedilen, beklenen) => {
    expect(MEDIA_METIN.klasoreKaydet.sonuc(kaydedilen, toplam)).toBe(beklenen);
  });
});
