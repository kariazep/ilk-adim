// apps/web/tests/ui/maskeli-deger.test.tsx
// components/ui/maskeli-deger.tsx (G26 Bölüm 2 Görev S5) — kalıp:
// tests/ui/file-trigger.test.tsx (testing-library + user-event, ui/
// bileşeni Supabase/feature İTHAL ETMEZ, saf prop sözleşmesi test edilir).
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MaskeliDeger } from '../../src/components/ui/maskeli-deger';

const ORTAK_PROPS = {
  maskeli: '*********33',
  tam: '05321112233',
  gosterEtiketi: 'Göster',
  gizleEtiketi: 'Gizle',
  gosterAriaLabel: 'Telefon bilgisini göster',
  gizleAriaLabel: 'Telefon bilgisini gizle',
};

describe('MaskeliDeger', () => {
  it("kapalı başlar: maskeli değer görünür, tam değer DOM'da yok", () => {
    render(<MaskeliDeger {...ORTAK_PROPS} />);
    expect(screen.getByText(ORTAK_PROPS.maskeli)).toBeInTheDocument();
    expect(screen.queryByText(ORTAK_PROPS.tam)).not.toBeInTheDocument();
  });

  it('Göster tıklanınca onGoster çağrılır ve tam değer gösterilir', async () => {
    const onGoster = vi.fn().mockResolvedValue(undefined);
    const user = userEvent.setup();
    render(<MaskeliDeger {...ORTAK_PROPS} onGoster={onGoster} />);

    await user.click(screen.getByRole('button', { name: ORTAK_PROPS.gosterAriaLabel }));

    expect(onGoster).toHaveBeenCalledTimes(1);
    expect(screen.getByText(ORTAK_PROPS.tam)).toBeInTheDocument();
    expect(screen.queryByText(ORTAK_PROPS.maskeli)).not.toBeInTheDocument();
  });

  it("Gizle tıklanınca tam değer DOM'dan kalkar, log/onGoster tekrar çağrılmaz", async () => {
    const onGoster = vi.fn().mockResolvedValue(undefined);
    const user = userEvent.setup();
    render(<MaskeliDeger {...ORTAK_PROPS} onGoster={onGoster} />);

    await user.click(screen.getByRole('button', { name: ORTAK_PROPS.gosterAriaLabel }));
    await user.click(screen.getByRole('button', { name: ORTAK_PROPS.gizleAriaLabel }));

    expect(onGoster).toHaveBeenCalledTimes(1);
    expect(screen.queryByText(ORTAK_PROPS.tam)).not.toBeInTheDocument();
    expect(screen.getByText(ORTAK_PROPS.maskeli)).toBeInTheDocument();
  });

  it('onGoster reddedilirse değer AÇILMAZ ve onHata çağrılır (fail-closed)', async () => {
    const onGoster = vi.fn().mockRejectedValue(new Error('yetkisiz'));
    const onHata = vi.fn();
    const user = userEvent.setup();
    render(<MaskeliDeger {...ORTAK_PROPS} onGoster={onGoster} onHata={onHata} />);

    await user.click(screen.getByRole('button', { name: ORTAK_PROPS.gosterAriaLabel }));

    expect(onGoster).toHaveBeenCalledTimes(1);
    expect(onHata).toHaveBeenCalledTimes(1);
    expect(screen.queryByText(ORTAK_PROPS.tam)).not.toBeInTheDocument();
    expect(screen.getByText(ORTAK_PROPS.maskeli)).toBeInTheDocument();
  });

  it("maskeli boş string ('') ise buton hiç render edilmez", () => {
    render(<MaskeliDeger {...ORTAK_PROPS} maskeli="" tam="" />);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('aria-label durum-duyarlı: kapalıyken göster etiketi, açıkken gizle etiketi', async () => {
    const onGoster = vi.fn().mockResolvedValue(undefined);
    const user = userEvent.setup();
    render(<MaskeliDeger {...ORTAK_PROPS} onGoster={onGoster} />);

    expect(screen.getByRole('button', { name: ORTAK_PROPS.gosterAriaLabel })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: ORTAK_PROPS.gizleAriaLabel })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: ORTAK_PROPS.gosterAriaLabel }));

    expect(screen.getByRole('button', { name: ORTAK_PROPS.gizleAriaLabel })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: ORTAK_PROPS.gosterAriaLabel })).not.toBeInTheDocument();
  });

  it("onGoster verilmediğinde buton hiç render edilmez, değer maskeli kalır (log'suz reveal YASAK)", () => {
    render(<MaskeliDeger {...ORTAK_PROPS} />);

    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    expect(screen.getByText(ORTAK_PROPS.maskeli)).toBeInTheDocument();
    expect(screen.queryByText(ORTAK_PROPS.tam)).not.toBeInTheDocument();
  });

  it('degerClassName verilmezse iç span sınıfsız kalır (ebeveyn tipografisini miras alır), verilirse uygulanır', () => {
    const { rerender } = render(<MaskeliDeger {...ORTAK_PROPS} />);
    expect(screen.getByText(ORTAK_PROPS.maskeli)).not.toHaveAttribute('class');

    rerender(<MaskeliDeger {...ORTAK_PROPS} degerClassName="text-caption text-natural-text-muted" />);
    expect(screen.getByText(ORTAK_PROPS.maskeli)).toHaveClass('text-caption', 'text-natural-text-muted');
  });
});
