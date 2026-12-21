// apps/web/tests/components/stat-delta.test.tsx — G87 Dalga B Sonnet-A.
// StatDelta bileşeninin birim testleri: dört yön (artis/azalis/sabit/yok),
// `iyiYon` tonu (Opus mutasyon (a)'nın hedefi — ters çevrilirse bu iki assert
// KIRMIZI olur), "yok" durumunda yüzdenin HİÇ basılmaması, aria-label içeriği.
import { describe, it, expect } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { StatDelta, type DeltaMetinleri } from '../../src/components/ui/stat-delta';

const METINLER: DeltaMetinleri = {
  artis: 'artış',
  azalis: 'azalış',
  sabit: 'değişim yok',
  yok: 'karşılaştırma yok',
};

describe('StatDelta — dört yön (doğru metin + ikon)', () => {
  it('artis — yüzde + "artış" metni + ikon gösterir', () => {
    const { container } = render(
      <StatDelta
        label="Katılım oranı"
        value="%82,4"
        delta={{ yuzde: 12.5, yon: 'artis' }}
        deltaEtiketi="önceki döneme göre"
        deltaMetinleri={METINLER}
      />,
    );
    expect(screen.getByText('%12,5')).toBeInTheDocument();
    expect(screen.getByText('artış')).toBeInTheDocument();
    expect(container.querySelector('svg')).toBeInTheDocument();
  });

  it('azalis — yüzde İŞARETSİZ (mutlak değer) + "azalış" metni gösterir', () => {
    render(
      <StatDelta
        label="Katılım oranı"
        value="%70"
        delta={{ yuzde: -3, yon: 'azalis' }}
        deltaEtiketi="önceki döneme göre"
        deltaMetinleri={METINLER}
      />,
    );
    expect(screen.getByText('%3,0')).toBeInTheDocument();
    expect(screen.queryByText('%-3,0')).not.toBeInTheDocument();
    expect(screen.getByText('azalış')).toBeInTheDocument();
  });

  it('sabit — nötr "değişim yok" metni gösterir', () => {
    render(
      <StatDelta
        label="Katılım oranı"
        value="%80"
        delta={{ yuzde: 0.02, yon: 'sabit' }}
        deltaEtiketi="önceki döneme göre"
        deltaMetinleri={METINLER}
      />,
    );
    expect(screen.getByText('değişim yok')).toBeInTheDocument();
  });

  it('yok — yüzde HİÇ BASILMAZ, yalnız "karşılaştırma yok" metni', () => {
    render(
      <StatDelta
        label="Katılım oranı"
        value="%80"
        delta={{ yuzde: null, yon: 'yok' }}
        deltaEtiketi="önceki döneme göre"
        deltaMetinleri={METINLER}
      />,
    );
    expect(screen.getByText('karşılaştırma yok')).toBeInTheDocument();
    // Sayfanın kendi `value` prop'u ("%80") ile karışmasın diye arama YALNIZ
    // delta durumu (`role="status"`) İÇİNDE yapılır.
    expect(within(screen.getByRole('status')).queryByText(/%/)).not.toBeInTheDocument();
  });
});

describe('StatDelta — iyiYon tonu (Opus mutasyon (a) burayı hedefler)', () => {
  it('iyiYon="artis" iken artış BAŞARI (success) tonu taşır', () => {
    render(
      <StatDelta
        label="Katılım oranı"
        value="%82,4"
        delta={{ yuzde: 12.5, yon: 'artis' }}
        iyiYon="artis"
        deltaEtiketi="önceki döneme göre"
        deltaMetinleri={METINLER}
      />,
    );
    expect(screen.getByText('artış').closest('[role="status"]')).toHaveClass('text-semantic-success');
  });

  it('iyiYon="artis" iken azalış TEHLİKE (danger) tonu taşır', () => {
    render(
      <StatDelta
        label="Katılım oranı"
        value="%70"
        delta={{ yuzde: -3, yon: 'azalis' }}
        iyiYon="artis"
        deltaEtiketi="önceki döneme göre"
        deltaMetinleri={METINLER}
      />,
    );
    expect(screen.getByText('azalış').closest('[role="status"]')).toHaveClass('text-semantic-danger');
  });

  it('iyiYon="azalis" iken TERSİ — artış danger, azalış success', () => {
    const { rerender } = render(
      <StatDelta
        label="Gider"
        value="%82,4"
        delta={{ yuzde: 12.5, yon: 'artis' }}
        iyiYon="azalis"
        deltaEtiketi="önceki döneme göre"
        deltaMetinleri={METINLER}
      />,
    );
    expect(screen.getByText('artış').closest('[role="status"]')).toHaveClass('text-semantic-danger');

    rerender(
      <StatDelta
        label="Gider"
        value="%70"
        delta={{ yuzde: -3, yon: 'azalis' }}
        iyiYon="azalis"
        deltaEtiketi="önceki döneme göre"
        deltaMetinleri={METINLER}
      />,
    );
    expect(screen.getByText('azalış').closest('[role="status"]')).toHaveClass('text-semantic-success');
  });

  it('iyiYon VERİLMEZSE artış/azalış nötr (muted) kalır', () => {
    render(
      <StatDelta
        label="Katılım oranı"
        value="%82,4"
        delta={{ yuzde: 12.5, yon: 'artis' }}
        deltaEtiketi="önceki döneme göre"
        deltaMetinleri={METINLER}
      />,
    );
    expect(screen.getByText('artış').closest('[role="status"]')).toHaveClass('text-natural-text-muted');
  });
});

describe('StatDelta — erişilebilirlik (aria-label)', () => {
  it('aria-label deltaEtiketi + yön metni + yüzdeyi taşır', () => {
    render(
      <StatDelta
        label="Katılım oranı"
        value="%82,4"
        delta={{ yuzde: 12.5, yon: 'artis' }}
        deltaEtiketi="önceki döneme göre"
        deltaMetinleri={METINLER}
      />,
    );
    expect(screen.getByRole('status')).toHaveAttribute('aria-label', 'önceki döneme göre — artış %12,5');
  });

  it('"yok" durumunda aria-label yüzde İÇERMEZ', () => {
    render(
      <StatDelta
        label="Katılım oranı"
        value="%80"
        delta={{ yuzde: null, yon: 'yok' }}
        deltaEtiketi="önceki döneme göre"
        deltaMetinleri={METINLER}
      />,
    );
    expect(screen.getByRole('status')).toHaveAttribute('aria-label', 'önceki döneme göre — karşılaştırma yok');
  });

  it('çağıranın kendi hint metni Stat\'ın hint yuvasına DOKUNULMADAN geçer', () => {
    render(
      <StatDelta
        label="Katılım oranı"
        value="%82,4"
        hint="30 çocuk üzerinden"
        delta={{ yuzde: 12.5, yon: 'artis' }}
        deltaEtiketi="önceki döneme göre"
        deltaMetinleri={METINLER}
      />,
    );
    expect(screen.getByText('30 çocuk üzerinden')).toBeInTheDocument();
  });
});
