// apps/web/tests/features/finance-bos-durum-eylemleri.test.tsx — G93-F-2.
// G93-F (`4cf3a12d`) "Gelir Ekle"/"Gider Ekle" formlarını sayfa gövdesinden
// ayrı `Sheet`'lere taşıdı; aynı sayfadaki GelirListesi/GiderListesi/
// FinansGrafikler boş-durum düğmeleri DOM'da artık olmayan bir form kartına
// `document.querySelector(...).scrollIntoView(...)` ile kaydırmaya çalışıyordu
// (ölü düğme, rapor 90 regresyonunun finans ikizi). Bu dosya YENİ sözleşmeyi
// doğrudan bileşen düzeyinde kanıtlar: `onGelirEkle`/`onGiderEkle` callback'i
// VERİLİRSE boş-durum düğmesi görünür ve tıklanınca callback TAM BİR KEZ
// çağrılır; VERİLMEZSE düğme HİÇ render EDİLMEZ (ölü düğme kalmaz). Mock/
// polyfill kalıbı tests/routes/finance-analytics.test.tsx'ten AYNEN
// kopyalandı (ResponsiveContainer ilk ölçümü için getBoundingClientRect
// yaması; global ResizeObserver polyfill'i tests/setup.ts'te zaten var).
import type { ReactNode } from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClientProvider } from '@tanstack/react-query';
import type { FinanceSummary } from '@shared/finance';
import { createQueryClient } from '../../src/lib/query';
import { GelirListesi } from '../../src/features/finance/components/gelir-listesi';
import { GiderListesi } from '../../src/features/finance/components/gider-listesi';
import { FinansGrafikler } from '../../src/features/finance/components/finans-grafikler';
import { FINANCE_METIN } from '../../src/features/finance/messages';

// tests/routes/finance-analytics.test.tsx dosya başı notu AYNEN — recharts'ın
// ResponsiveContainer'ı ilk ölçümü getBoundingClientRect() ile yapar (jsdom'da
// varsayılan 0x0), bu yüzden dosya-yerel olarak sabit pozitif boyuta yamanır.
window.HTMLElement.prototype.getBoundingClientRect = () =>
  ({ width: 600, height: 280, top: 0, left: 0, right: 600, bottom: 280, x: 0, y: 0, toJSON: () => {} }) as DOMRect;

function summaryFixture(overrides: Partial<FinanceSummary> = {}): FinanceSummary {
  return {
    aylik: [{ ay: '2026-08', gelir: 10000, gider: 4000 }],
    kategori_dagilimi: [{ category: 'mutfak-gida', toplam: 3000 }],
    gelir_kategori_dagilimi: [{ category: 'bagis', toplam: 4000 }],
    toplam_gelir: 22000,
    toplam_gider: 9000,
    net: 13000,
    tahsilat_orani: 80,
    ...overrides,
  };
}

function renderIle(ui: ReactNode) {
  const client = createQueryClient();
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

describe('GelirListesi — boş durum eylemi (G93-F-2)', () => {
  it('onGelirEkle verilirse düğme görünür ve tıklanınca BİR KEZ çağrılır', async () => {
    const onGelirEkle = vi.fn();
    const user = userEvent.setup();
    renderIle(<GelirListesi orgId="org-1" incomes={[]} onGelirEkle={onGelirEkle} />);

    expect(await screen.findByText(FINANCE_METIN.gelirListe.bos.baslik)).toBeInTheDocument();
    const dugme = screen.getByRole('button', { name: FINANCE_METIN.gelirEkle.baslik });
    await user.click(dugme);

    expect(onGelirEkle).toHaveBeenCalledTimes(1);
  });

  it('onGelirEkle VERİLMEZSE boş başlık görünür, düğme render edilmez', async () => {
    renderIle(<GelirListesi orgId="org-1" incomes={[]} />);

    expect(await screen.findByText(FINANCE_METIN.gelirListe.bos.baslik)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: FINANCE_METIN.gelirEkle.baslik })).toBeNull();
  });
});

describe('GiderListesi — boş durum eylemi (G93-F-2)', () => {
  it('onGiderEkle verilirse düğme görünür ve tıklanınca BİR KEZ çağrılır', async () => {
    const onGiderEkle = vi.fn();
    const user = userEvent.setup();
    renderIle(<GiderListesi orgId="org-1" expenses={[]} onGiderEkle={onGiderEkle} />);

    expect(await screen.findByText(FINANCE_METIN.liste.bos.baslik)).toBeInTheDocument();
    const dugme = screen.getByRole('button', { name: FINANCE_METIN.ekle.baslik });
    await user.click(dugme);

    expect(onGiderEkle).toHaveBeenCalledTimes(1);
  });

  it('onGiderEkle VERİLMEZSE boş başlık görünür, düğme render edilmez', async () => {
    renderIle(<GiderListesi orgId="org-1" expenses={[]} />);

    expect(await screen.findByText(FINANCE_METIN.liste.bos.baslik)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: FINANCE_METIN.ekle.baslik })).toBeNull();
  });
});

describe('FinansGrafikler — gider kategori boş durumu eylemi (G93-F-2)', () => {
  it('onGiderEkle verilirse düğme görünür ve tıklanınca BİR KEZ çağrılır', async () => {
    const onGiderEkle = vi.fn();
    const user = userEvent.setup();
    renderIle(
      <FinansGrafikler summary={summaryFixture({ kategori_dagilimi: [] })} onGiderEkle={onGiderEkle} />,
    );

    const grafikler = await screen.findByTestId('finans-grafikler-grid');
    const bosDurum = within(grafikler).getByText(FINANCE_METIN.grafik.kategoriBos.baslik).closest('div');
    expect(bosDurum).not.toBeNull();
    const dugme = within(bosDurum as HTMLElement).getByRole('button', { name: FINANCE_METIN.ekle.baslik });
    await user.click(dugme);

    expect(onGiderEkle).toHaveBeenCalledTimes(1);
  });

  it('onGiderEkle VERİLMEZSE boş başlık görünür, düğme render edilmez', async () => {
    renderIle(<FinansGrafikler summary={summaryFixture({ kategori_dagilimi: [] })} />);

    const grafikler = await screen.findByTestId('finans-grafikler-grid');
    expect(within(grafikler).getByText(FINANCE_METIN.grafik.kategoriBos.baslik)).toBeInTheDocument();
    expect(within(grafikler).queryByRole('button', { name: FINANCE_METIN.ekle.baslik })).toBeNull();
  });
});

describe('FinansGrafikler — gelir kategori boş durumu eylemi (G93-F-2)', () => {
  it('onGelirEkle verilirse düğme görünür ve tıklanınca BİR KEZ çağrılır', async () => {
    const onGelirEkle = vi.fn();
    const user = userEvent.setup();
    renderIle(
      <FinansGrafikler summary={summaryFixture({ gelir_kategori_dagilimi: [] })} onGelirEkle={onGelirEkle} />,
    );

    const grafikler = await screen.findByTestId('finans-grafikler-grid');
    const bosDurum = within(grafikler).getByText(FINANCE_METIN.grafik.gelirKategoriBos.baslik).closest('div');
    expect(bosDurum).not.toBeNull();
    const dugme = within(bosDurum as HTMLElement).getByRole('button', { name: FINANCE_METIN.gelirEkle.baslik });
    await user.click(dugme);

    expect(onGelirEkle).toHaveBeenCalledTimes(1);
  });

  it('onGelirEkle VERİLMEZSE boş başlık görünür, düğme render edilmez', async () => {
    renderIle(<FinansGrafikler summary={summaryFixture({ gelir_kategori_dagilimi: [] })} />);

    const grafikler = await screen.findByTestId('finans-grafikler-grid');
    expect(within(grafikler).getByText(FINANCE_METIN.grafik.gelirKategoriBos.baslik)).toBeInTheDocument();
    expect(within(grafikler).queryByRole('button', { name: FINANCE_METIN.gelirEkle.baslik })).toBeNull();
  });
});

describe('FinansGrafikler — iki boş durum aynı anda (kapsayıcı daraltması)', () => {
  it('hem gider hem gelir kategori boşken her düğme KENDİ kapsayıcısında bulunur ve doğru callback\'i çağırır', async () => {
    const onGiderEkle = vi.fn();
    const onGelirEkle = vi.fn();
    const user = userEvent.setup();
    renderIle(
      <FinansGrafikler
        summary={summaryFixture({ kategori_dagilimi: [], gelir_kategori_dagilimi: [] })}
        onGiderEkle={onGiderEkle}
        onGelirEkle={onGelirEkle}
      />,
    );

    const grafikler = await screen.findByTestId('finans-grafikler-grid');
    const giderBos = within(grafikler).getByText(FINANCE_METIN.grafik.kategoriBos.baslik).closest('div') as HTMLElement;
    const gelirBos = within(grafikler).getByText(FINANCE_METIN.grafik.gelirKategoriBos.baslik).closest('div') as HTMLElement;

    await user.click(within(giderBos).getByRole('button', { name: FINANCE_METIN.ekle.baslik }));
    expect(onGiderEkle).toHaveBeenCalledTimes(1);
    expect(onGelirEkle).not.toHaveBeenCalled();

    await user.click(within(gelirBos).getByRole('button', { name: FINANCE_METIN.gelirEkle.baslik }));
    expect(onGelirEkle).toHaveBeenCalledTimes(1);
    expect(onGiderEkle).toHaveBeenCalledTimes(1);
  });
});
