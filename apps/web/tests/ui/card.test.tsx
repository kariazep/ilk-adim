// apps/web/tests/ui/card.test.tsx
// Aşama 16 Dalga 0 Görev 5 — yastık köşe + hover-büyüyen gölge. Card hem
// statik bilgi kartlarında (çoğunluk: Stat/form bölümleri) hem
// tıklanabilir liste öğelerinde (Link sarmalı) kullanıldığından hover-lift
// yalnız `interactive` prop'u açıkken uygulanır (brief karar notu) — burada
// HER İKİ durum da assert edilir.
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Card, CardTitle } from '../../src/components/ui/card';

describe('Card', () => {
  it('yastık köşelidir (rounded-2xl)', () => {
    const { container } = render(<Card>içerik</Card>);
    const kart = container.firstElementChild!;
    expect(kart.className).toMatch(/rounded-2xl/);
  });

  it('varsayılan (statik) kartta hover-lift YOKTUR — yanıltıcı etkileşim ipucu verilmez', () => {
    const { container } = render(<Card>içerik</Card>);
    const kart = container.firstElementChild!;
    expect(kart.className).not.toMatch(/hover-lift/);
    expect(kart.className).not.toMatch(/hover:shadow-card-hover/);
  });

  it('interactive kartta hover-lift + hover’da yükselen gölge uygulanır', () => {
    const { container } = render(<Card interactive>içerik</Card>);
    const kart = container.firstElementChild!;
    expect(kart.className).toMatch(/rounded-2xl/);
    expect(kart.className).toMatch(/hover-lift/);
    expect(kart.className).toMatch(/hover:shadow-card-hover/);
  });
});

// G93-B (spec §1.2 B1, teknik-mimari.md §9.4 md.13) — CardTitle varsayılan
// olarak h2 (sayfa başlık hiyerarşisinde kart başlıkları H1'in altında,
// H3'ten ÖNCE gelir); `as` prop ile h3/h4'e düşürülebilir.
describe('CardTitle — `as` prop (G93-B)', () => {
  it('varsayılan: h2 seviyesinde render edilir', () => {
    render(<CardTitle>Başlık</CardTitle>);
    expect(screen.getByRole('heading', { level: 2, name: 'Başlık' })).toBeInTheDocument();
  });

  it('as="h3" verilince h3 seviyesinde render edilir', () => {
    render(<CardTitle as="h3">Alt</CardTitle>);
    expect(screen.getByRole('heading', { level: 3, name: 'Alt' })).toBeInTheDocument();
  });
});
