// apps/web/tests/features/analytics/blok-kabugu.test.tsx — G87 Dalga B
// Sonnet-A. `BlokKabugu`nun dört durumu (Opus mutasyon (b)'nin hedefi:
// "Tekrar dene" düğmesi hata dalından kaldırılırsa bu dosyadaki assert
// KIRMIZI olur), Excel düğmesinin YALNIZ "hazir"da görünmesi + `lib/excel`
// çağrı argümanları, AYRICA (görev kartı adım 13) `grafikler.tsx`in üç
// bileşeninin BlokKabugu children'ı içinde jsdom duman testi.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { Workbook } from 'exceljs';

// ResponsiveContainer ilk ölçümü — `tests/routes/finance-analytics.test.tsx`
// İLE AYNI dosya-yerel prototip yaması (ResizeObserver polyfili
// `tests/setup.ts`te ZATEN VAR, yalnız getBoundingClientRect burada eksik).
window.HTMLElement.prototype.getBoundingClientRect = () =>
  ({ width: 600, height: 280, top: 0, left: 0, right: 600, bottom: 280, x: 0, y: 0, toJSON: () => {} }) as DOMRect;

vi.mock('../../../src/lib/excel', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../src/lib/excel')>();
  return { ...actual, bosWorkbook: vi.fn(), sayfaEkle: vi.fn(), workbookIndir: vi.fn() };
});

import { bosWorkbook, sayfaEkle, workbookIndir } from '../../../src/lib/excel';
import { Toaster } from '../../../src/components/ui/toast';
import { BlokKabugu } from '../../../src/features/analytics/components/blok-kabugu';
import type { ExcelSayfa } from '../../../src/features/analytics/components/excel-aktar-dugmesi';
import { ANALYTICS_METIN } from '../../../src/features/analytics/messages';
import {
  KatilimSerisi,
  YeniKayitSerisi,
  DagilimCubugu,
} from '../../../src/features/analytics/components/grafikler';
import type { AnalyticsAttendance } from '@shared/analytics';

const mockedBosWorkbook = vi.mocked(bosWorkbook);
const mockedSayfaEkle = vi.mocked(sayfaEkle);
const mockedWorkbookIndir = vi.mocked(workbookIndir);

const FAKE_WORKBOOK = {} as Workbook;

beforeEach(() => {
  vi.resetAllMocks();
  mockedBosWorkbook.mockResolvedValue(FAKE_WORKBOOK);
  mockedWorkbookIndir.mockResolvedValue(undefined);
});

function sayfa(sayfaAdi: string): ExcelSayfa {
  return {
    sayfaAdi,
    baslikSatirlari: ['Başlık'],
    kolonlar: [{ baslik: 'Ad', deger: (s) => s.ad as string, tip: 'metin' }],
    satirlar: [{ ad: 'Örnek' }],
  };
}

describe('BlokKabugu — dört durum', () => {
  it('yukleniyor — iskelet gösterir, children RENDER EDİLMEZ', () => {
    const { container } = render(
      <BlokKabugu baslik="Yoklama" durum="yukleniyor">
        <p>İçerik</p>
      </BlokKabugu>,
    );
    expect(container.querySelector('.animate-pulse')).toBeInTheDocument();
    expect(screen.queryByText('İçerik')).not.toBeInTheDocument();
  });

  it('bos — ANALYTICS_METIN.durum.bos gösterir', () => {
    render(
      <BlokKabugu baslik="Yoklama" durum="bos">
        <p>İçerik</p>
      </BlokKabugu>,
    );
    expect(screen.getByText(ANALYTICS_METIN.durum.bos)).toBeInTheDocument();
    expect(screen.queryByText('İçerik')).not.toBeInTheDocument();
  });

  it('hata — hata metni + "Tekrar dene" düğmesi VAR; tıklayınca onTekrar çağrılır', async () => {
    const onTekrar = vi.fn();
    const user = userEvent.setup();
    render(
      <BlokKabugu baslik="Yoklama" durum="hata" onTekrar={onTekrar}>
        <p>İçerik</p>
      </BlokKabugu>,
    );
    expect(screen.getByText(ANALYTICS_METIN.durum.hata)).toBeInTheDocument();
    const dugme = screen.getByRole('button', { name: ANALYTICS_METIN.durum.tekrarDene });
    await user.click(dugme);
    expect(onTekrar).toHaveBeenCalledTimes(1);
  });

  it('hata — özel hataMetni verilirse ONU gösterir (varsayılan hata metni DEĞİL)', () => {
    render(
      <BlokKabugu baslik="Yoklama" durum="hata" hataMetni="Özel hata metni">
        <p>İçerik</p>
      </BlokKabugu>,
    );
    expect(screen.getByText('Özel hata metni')).toBeInTheDocument();
    expect(screen.queryByText(ANALYTICS_METIN.durum.hata)).not.toBeInTheDocument();
  });

  it('hazir — children gösterilir; "Tekrar dene" düğmesi YOK (Opus mutasyon (b) burayı hedefler)', () => {
    render(
      <BlokKabugu baslik="Yoklama" durum="hazir">
        <p>İçerik</p>
      </BlokKabugu>,
    );
    expect(screen.getByText('İçerik')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: ANALYTICS_METIN.durum.tekrarDene })).not.toBeInTheDocument();
  });
});

describe('BlokKabugu — Excel düğmesi', () => {
  it('yalnız durum="hazir" VE excel doluyken görünür', () => {
    const excel = { dosyaAdiGovdesi: 'yoklama-analitigi', sayfalar: [sayfa('Seri')] };
    const { rerender } = render(
      <BlokKabugu baslik="Yoklama" durum="yukleniyor" excel={excel}>
        <p>İçerik</p>
      </BlokKabugu>,
    );
    expect(screen.queryByRole('button', { name: ANALYTICS_METIN.excel.dugme })).not.toBeInTheDocument();

    rerender(
      <BlokKabugu baslik="Yoklama" durum="hazir">
        <p>İçerik</p>
      </BlokKabugu>,
    );
    expect(screen.queryByRole('button', { name: ANALYTICS_METIN.excel.dugme })).not.toBeInTheDocument();

    rerender(
      <BlokKabugu baslik="Yoklama" durum="hazir" excel={excel}>
        <p>İçerik</p>
      </BlokKabugu>,
    );
    expect(screen.getByRole('button', { name: ANALYTICS_METIN.excel.dugme })).toBeInTheDocument();
  });

  it('tıklayınca lib/excel çağrıları BEKLENEN argümanlarla yapılır (sayfa sayısı kadar sayfaEkle)', async () => {
    const excel = { dosyaAdiGovdesi: 'yoklama-analitigi', sayfalar: [sayfa('Seri'), sayfa('Sınıflar')] };
    const user = userEvent.setup();
    render(
      <BlokKabugu baslik="Yoklama" durum="hazir" excel={excel}>
        <p>İçerik</p>
      </BlokKabugu>,
    );
    await user.click(screen.getByRole('button', { name: ANALYTICS_METIN.excel.dugme }));

    expect(mockedBosWorkbook).toHaveBeenCalledTimes(1);
    expect(mockedSayfaEkle).toHaveBeenCalledTimes(2);
    expect(mockedSayfaEkle).toHaveBeenNthCalledWith(1, FAKE_WORKBOOK, excel.sayfalar[0]);
    expect(mockedSayfaEkle).toHaveBeenNthCalledWith(2, FAKE_WORKBOOK, excel.sayfalar[1]);
    expect(mockedWorkbookIndir).toHaveBeenCalledWith(FAKE_WORKBOOK, 'yoklama-analitigi');
  });

  it('bosWorkbook REDDEDERSE hata toast\'ı gösterir (sessizce yutulmaz)', async () => {
    mockedBosWorkbook.mockRejectedValue(new Error('boom'));
    const excel = { dosyaAdiGovdesi: 'yoklama-analitigi', sayfalar: [sayfa('Seri')] };
    const user = userEvent.setup();
    render(
      <>
        <Toaster />
        <BlokKabugu baslik="Yoklama" durum="hazir" excel={excel}>
          <p>İçerik</p>
        </BlokKabugu>
      </>,
    );
    await user.click(screen.getByRole('button', { name: ANALYTICS_METIN.excel.dugme }));

    expect(await screen.findByText(ANALYTICS_METIN.durum.hata)).toBeInTheDocument();
  });
});

describe('grafikler — jsdom duman testi (BlokKabugu children içinde)', () => {
  const seri: AnalyticsAttendance['seri'] = [
    { gun: '2026-09-01', present: 10, late: 1, excused: 2, absent: 1, oran: 84.6 },
  ];

  it("üç grafik bileşeni ÇÖKMEDEN render olur ve test-id'leri bulunur", () => {
    render(
      <BlokKabugu baslik="Grafikler" durum="hazir">
        <div className="flex flex-col gap-4">
          <KatilimSerisi seri={seri} />
          <YeniKayitSerisi seri={[{ ay: '2026-09', sayi: 3 }]} />
          <DagilimCubugu satirlar={[{ etiket: 'Aktif', deger: 40 }]} />
        </div>
      </BlokKabugu>,
    );

    expect(screen.getByTestId('analitik-grafik-katilim')).toBeInTheDocument();
    expect(screen.getByTestId('analitik-grafik-yeni-kayit')).toBeInTheDocument();
    expect(screen.getByTestId('analitik-grafik-dagilim')).toBeInTheDocument();
  });
});
