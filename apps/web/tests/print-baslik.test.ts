import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { IlkadimKoprusu, KaydetSonucu } from '@shared/masaustu-kopru';
import { belgeAdiylaYazdir, belgeyiPdfKaydet } from '../src/lib/print';

// Y7-2 kartı A4 — masaüstünde PDF kaydetme: köprünün `pdfKaydet` işlevi, yazdırmayla aynı belge adı kuralıyla.
describe('belgeyiPdfKaydet', () => {
  afterEach(() => {
    delete window.ilkadim;
    vi.restoreAllMocks();
  });

  it.each<KaydetSonucu>([{ durum: 'kaydedildi' }, { durum: 'vazgecildi' }, { durum: 'hata' }])(
    'köprü varken pdfKaydet bir kez, belge adı + tarih önerisiyle çağrılır; sonuç aynen döner: $durum',
    async (sonuc) => {
      const pdfKaydet = vi.fn<IlkadimKoprusu['pdfKaydet']>().mockResolvedValue(sonuc);
      window.ilkadim = { pdfKaydet } as unknown as IlkadimKoprusu;
      const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {});

      expect(await belgeyiPdfKaydet('Öğrenci Listesi')).toBe(sonuc);

      expect(pdfKaydet).toHaveBeenCalledTimes(1);
      const { onerilenAd } = pdfKaydet.mock.calls[0][0];
      expect(onerilenAd).toMatch(/^Öğrenci Listesi — \d{2}\.\d{2}\.\d{4}$/);
      expect(onerilenAd.endsWith(new Intl.DateTimeFormat('tr-TR').format(new Date()))).toBe(true);
      expect(printSpy).not.toHaveBeenCalled();
    },
  );

  it('köprü yokken hata döner', async () => {
    expect(await belgeyiPdfKaydet('Öğrenci Listesi')).toEqual({ durum: 'hata' });
  });
});

// tests/print-baslik.test.ts — Görev 6 (19-cikti-duzeltmeleri): document.title
// yardımcısının kendisi (belgeAdiylaYazdir) test edilir. Çağrı noktaları
// (7 nokta + veli popup) burada test EDİLMEZ — her feature'ın kendi mevcut
// yazdırma testleri (varsa) bu değişiklikten sonra hâlâ yeşil kalmalı, yeni
// bir ekran-testi bu görev kapsamında EKLENMEZ (brief AYNEN yalnız bu dosya).
describe('belgeAdiylaYazdir', () => {
  const orijinalBaslik = 'İLK ADIM PORTAL — Okul Yönetim Sistemi';

  beforeEach(() => {
    document.title = orijinalBaslik;
  });

  afterEach(() => {
    // Düzeltme turu 1 (Ö1) — testler arası listener sızıntısını temizle:
    // bir test afterprint dispatch ETMEDEN bittiyse (ör. yalnız print
    // sırasındaki title'ı doğrulayan ilk test) modülün bekleyen listener'ı
    // bir SONRAKİ teste sızabilir; bu dispatch varsa temizler (yoksa no-op).
    window.dispatchEvent(new Event('afterprint'));
    document.title = orijinalBaslik;
    vi.restoreAllMocks();
  });

  it('print SIRASINDA document.title belge adı + tr-TR tarihiyle başlar, print çağrılır', () => {
    let baslikYazdirmaSirasinda = '';
    const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {
      baslikYazdirmaSirasinda = document.title;
    });

    belgeAdiylaYazdir('Sağlık Kartı — Ayşe Yılmaz');

    expect(printSpy).toHaveBeenCalledTimes(1);
    expect(baslikYazdirmaSirasinda.startsWith('Sağlık Kartı — Ayşe Yılmaz — ')).toBe(true);
    const tarih = new Intl.DateTimeFormat('tr-TR').format(new Date());
    expect(baslikYazdirmaSirasinda.endsWith(tarih)).toBe(true);
  });

  it('afterprint dispatch edilince orijinal başlık geri döner', () => {
    vi.spyOn(window, 'print').mockImplementation(() => {});

    belgeAdiylaYazdir('Evrak Raporu');
    expect(document.title).not.toBe(orijinalBaslik);

    window.dispatchEvent(new Event('afterprint'));
    expect(document.title).toBe(orijinalBaslik);
  });

  // Düzeltme turu 1 (Ö1) — GERÇEK davranış test edilir: iki çağrı ARADA
  // afterprint OLMADAN yapılırsa (ör. kullanıcı hızlıca farklı bir belgeyi
  // yazdırmaya geçerse) eski listener birikmemeli VE tek afterprint sonrası
  // title EN BAŞTAKİ (ilk çağrıdan ÖNCEKİ) orijinale dönmeli — ikinci
  // çağrının GEÇİCİ başlığına (ör. "Belge A — 11.08.2026") DEĞİL.
  it('arada afterprint olmadan iki çağrı: listener birikmez, tek afterprint sonrası title EN BAŞTAKİ orijinale döner', () => {
    vi.spyOn(window, 'print').mockImplementation(() => {});

    belgeAdiylaYazdir('Belge A');
    expect(document.title.startsWith('Belge A — ')).toBe(true);

    // afterprint DISPATCH EDİLMEDEN ikinci çağrı.
    belgeAdiylaYazdir('Belge B');
    expect(document.title.startsWith('Belge B — ')).toBe(true);

    window.dispatchEvent(new Event('afterprint'));
    expect(document.title).toBe(orijinalBaslik);

    // Sızıntı olsaydı ikinci bir (hayalet) listener burada tekrar bir şey
    // değiştirirdi — kalan listener yok, title orijinalde sabit kalır.
    window.dispatchEvent(new Event('afterprint'));
    expect(document.title).toBe(orijinalBaslik);
  });

  it('iki kez üst üste çağrı (her seferinde afterprint ile): her seferinde doğru ad üretilir, geri yükleme her ikisinde de çalışır', () => {
    vi.spyOn(window, 'print').mockImplementation(() => {});

    belgeAdiylaYazdir('Belge A');
    expect(document.title.startsWith('Belge A — ')).toBe(true);
    window.dispatchEvent(new Event('afterprint'));
    expect(document.title).toBe(orijinalBaslik);

    belgeAdiylaYazdir('Belge B');
    expect(document.title.startsWith('Belge B — ')).toBe(true);
    window.dispatchEvent(new Event('afterprint'));
    expect(document.title).toBe(orijinalBaslik);
  });
});
