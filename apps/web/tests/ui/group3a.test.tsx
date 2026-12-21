// apps/web/tests/ui/group3a.test.tsx
// Grup 3a — Skeleton · EmptyState · Stat (veri yardımcıları)
// (teknik-mimari.md §9.3/§10.3). Komponent başına ≥2 anlamlı assert.
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Skeleton } from '../../src/components/ui/skeleton';
import { EmptyState } from '../../src/components/ui/empty-state';
import { Stat, type StatTone } from '../../src/components/ui/stat';
import { Button } from '../../src/components/ui/button';

describe('Skeleton', () => {
  it('temel: animate-pulse + rounded-lg + bg-natural-border sınıfları (G17 T14)', () => {
    render(<Skeleton data-testid="iskelet" />);
    const el = screen.getByTestId('iskelet');
    expect(el.className).toContain('animate-pulse');
    expect(el.className).toContain('rounded-lg');
    // G17 T14 — border-subtle → border: koyu temada 3.02:1 görünürlük.
    expect(el.className).toContain('bg-natural-border');
  });

  it('className tüketici tarafından genişletilebilir (ölçü)', () => {
    render(<Skeleton data-testid="iskelet-satir" className="h-4 w-full" />);
    const el = screen.getByTestId('iskelet-satir');
    expect(el.className).toContain('h-4');
    expect(el.className).toContain('w-full');
    // temel sınıflar korunur (className ile ezilmez)
    expect(el.className).toContain('animate-pulse');
  });
});

describe('EmptyState', () => {
  it('§10.3 örneği: başlık + açıklama + eylem render edilir', () => {
    render(
      <EmptyState
        title="Henüz çocuk kaydı yok"
        description="Yeni bir kayıt oluşturarak başlayın."
        action={<Button size="sm">Çocuk Ekle</Button>}
      />,
    );
    expect(screen.getByText('Henüz çocuk kaydı yok')).toBeInTheDocument();
    expect(screen.getByText('Yeni bir kayıt oluşturarak başlayın.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Çocuk Ekle' })).toBeInTheDocument();
  });

  it('boş: description/action/icon yokken yalnız title render edilir, title token sınıfları doğru', () => {
    render(<EmptyState title="Kayıt bulunamadı" />);
    const title = screen.getByText('Kayıt bulunamadı');
    expect(title.className).toContain('text-subtitle');
    expect(title.className).toContain('font-semibold');
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  // G113 T3 — `tone`: ikon sarmalayıcısının rengi. Sarmalayıcı, `aria-hidden`
  // taşıyan ve doğrudan `icon` düğümünü saran div'dir.
  function ikonSarmalayici(ton?: 'default' | 'info' | 'warning'): HTMLElement {
    render(<EmptyState tone={ton} icon={<span data-testid="ikon" />} title="Başlık" />);
    return screen.getByTestId('ikon').parentElement as HTMLElement;
  }

  it('tone verilmezse ikon sarmalayıcısı text-natural-text-muted taşır (bugünkü görünüm)', () => {
    const sarmalayici = ikonSarmalayici();

    expect(sarmalayici).toHaveAttribute('aria-hidden', 'true');
    expect(sarmalayici).toHaveClass('mb-2', 'text-natural-text-muted');
  });

  it("tone='default' ikon sarmalayıcısı text-natural-text-muted taşır", () => {
    expect(ikonSarmalayici('default')).toHaveClass('text-natural-text-muted');
  });

  it("tone='warning' ikon sarmalayıcısı text-semantic-warning taşır, text-natural-text-muted taşımaz", () => {
    const sarmalayici = ikonSarmalayici('warning');

    expect(sarmalayici).toHaveClass('text-semantic-warning');
    expect(sarmalayici).not.toHaveClass('text-natural-text-muted');
  });

  it("tone='info' ikon sarmalayıcısı text-semantic-info-text taşır, text-natural-text-muted taşımaz", () => {
    const sarmalayici = ikonSarmalayici('info');

    expect(sarmalayici).toHaveClass('text-semantic-info-text');
    expect(sarmalayici).not.toHaveClass('text-natural-text-muted');
  });

  it('tone DOM niteliği olmaz; başlık sınıfları tone ile değişmez', () => {
    const { container } = render(<EmptyState tone="warning" title="Uyarı başlığı" />);

    expect(container.firstElementChild?.getAttributeNames()).not.toContain('tone');
    expect(screen.getByText('Uyarı başlığı')).toHaveClass('text-subtitle', 'font-semibold', 'text-natural-text');
  });
});

describe('Stat', () => {
  it('varsayılan (tone yok): label + value + natural-text rengi', () => {
    render(<Stat label="Toplam Çocuk" value={42} />);
    const value = screen.getByText('42');
    const label = screen.getByText('Toplam Çocuk');
    expect(value.className).toContain('text-display');
    expect(value.className).toContain('font-bold');
    expect(value.className).toContain('text-natural-text');
    expect(label.className).toContain('text-caption');
  });

  it('hint verilirse render edilir', () => {
    render(<Stat label="Bekleyen Başvuru" value={7} hint="Son 7 gün" />);
    expect(screen.getByText('Son 7 gün')).toBeInTheDocument();
  });

  const tones: { tone: StatTone; cls: string }[] = [
    { tone: 'success', cls: 'text-semantic-success' },
    { tone: 'warning', cls: 'text-semantic-warning' },
    { tone: 'danger', cls: 'text-semantic-danger' },
  ];

  it.each(tones)('tone=$tone yalnız value rengini değiştirir', ({ tone, cls }) => {
    render(<Stat label="Ödemeler" value="₺1.200" tone={tone} />);
    const value = screen.getByText('₺1.200');
    expect(value.className).toContain(cls);
  });

  // D-1 (2026-09-15, Dalga D) — action yuvası artık değer/ipucu satırının
  // ALTINDA (kart altbilgisi, sağa yaslı); etiket bu sayede HER ZAMAN tek
  // `<p>` kalır (eski `justify-between` satırı etiket+aksiyonu aynı satıra
  // sıkıştırıyordu).
  it('action verildiğinde: etiket tek <p> kalır (action içermez), action sarmalayıcısı mt-2/flex/justify-end taşır', () => {
    render(
      <Stat label="Bekleyen Talep" value={5} action={<Button type="button" variant="ghost" size="sm">Talepleri gör</Button>} />,
    );
    const label = screen.getByText('Bekleyen Talep');
    const actionEl = screen.getByRole('button', { name: 'Talepleri gör' });
    // Etiket tek satırlık bir <p> — action bu <p>'nin İÇİNDE değil.
    expect(label.tagName).toBe('P');
    expect(label.contains(actionEl)).toBe(false);
    // action sarmalayıcısı: değer/ipucu satırının ALTINDA, sağa yaslı.
    const actionWrapper = actionEl.parentElement as HTMLElement;
    expect(actionWrapper.className).toContain('mt-2');
    expect(actionWrapper.className).toContain('flex');
    expect(actionWrapper.className).toContain('justify-end');
  });

  it('action verildiğinde DOM sırası: değer <p>\'si action sarmalayıcısından ÖNCE gelir', () => {
    render(<Stat label="Açık Destek" value={3} action={<Button type="button" variant="ghost" size="sm">Destek taleplerini gör</Button>} />);
    const value = screen.getByText('3');
    const actionEl = screen.getByRole('button', { name: 'Destek taleplerini gör' });
    const actionWrapper = actionEl.parentElement as HTMLElement;
    // value, actionWrapper'dan ÖNCE geliyorsa: value.compareDocumentPosition(actionWrapper)
    // sonucu DOCUMENT_POSITION_FOLLOWING bitini taşır.
    const position = value.compareDocumentPosition(actionWrapper);
    expect(position & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('action VERİLMEDİĞİNDE fazladan sarmalayıcı render edilmez (mt-2/justify-end yok)', () => {
    const { container } = render(<Stat label="Toplam Öğrenci" value={10} />);
    expect(container.querySelector('.mt-2')).toBeNull();
    expect(container.querySelector('.justify-end')).toBeNull();
  });

  it('G93-A — değer Nunito (font-display) + tabular-nums; mono DEĞİL; sarar ve taşmaz', () => {
    render(<Stat label="Toplam gider" value="-₺11.150,50" />);
    const value = screen.getByText('-₺11.150,50');
    expect(value.className).toMatch(/\bfont-display\b/);
    expect(value.className).toMatch(/\btabular-nums\b/);
    expect(value.className).not.toMatch(/\btabular-mono\b/);
    expect(value.className).toMatch(/\bmin-w-0\b/);
    expect(value.className).toMatch(/\bbreak-words\b/);
    expect(value.className).toMatch(/\btext-title\b/);
    expect(value.className).toMatch(/\bsm:text-display\b/);
  });
});
