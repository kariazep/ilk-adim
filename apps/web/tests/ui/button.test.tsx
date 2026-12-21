import { describe, it, expect, vi } from 'vitest';
import { createRef } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Button } from '../../src/components/ui/button';

describe('Button', () => {
  it('4 varyant (primary/secondary/ghost/danger) birbirinden farklı sınıf üretir', () => {
    render(
      <>
        <Button variant="primary">Birincil</Button>
        <Button variant="secondary">İkincil</Button>
        <Button variant="ghost">Hayalet</Button>
        <Button variant="danger">Tehlike</Button>
      </>,
    );
    const classNames = ['Birincil', 'İkincil', 'Hayalet', 'Tehlike'].map(
      (name) => screen.getByRole('button', { name }).className,
    );
    expect(new Set(classNames).size).toBe(4);
  });

  it('3 boyut (sm/md/lg) birbirinden farklı sınıf üretir', () => {
    render(
      <>
        <Button size="sm">Küçük</Button>
        <Button size="md">Orta</Button>
        <Button size="lg">Büyük</Button>
      </>,
    );
    const classNames = ['Küçük', 'Orta', 'Büyük'].map(
      (name) => screen.getByRole('button', { name }).className,
    );
    expect(new Set(classNames).size).toBe(3);
  });

  it('loading: disabled + aria-busy="true" + spinner (role=status) gösterir', () => {
    render(<Button loading>Kaydet</Button>);
    const button = screen.getByRole('button', { name: /kaydet/i });
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute('aria-busy', 'true');
    expect(screen.getByRole('status')).toBeInTheDocument();
  });

  it('loading olmadan aria-busy yok', () => {
    render(<Button>Kaydet</Button>);
    expect(screen.getByRole('button', { name: 'Kaydet' })).not.toHaveAttribute('aria-busy');
  });

  it('disabled prop butonu loading olmadan da devre dışı bırakır', () => {
    render(<Button disabled>Kaydet</Button>);
    expect(screen.getByRole('button', { name: 'Kaydet' })).toBeDisabled();
  });

  it('ref <button> elemanına ulaşır', () => {
    const ref = createRef<HTMLButtonElement>();
    render(<Button ref={ref}>Gönder</Button>);
    expect(ref.current).toBeInstanceOf(HTMLButtonElement);
  });

  it('asChild ile <a> render eder (kendi elemanını dayatmaz)', () => {
    render(
      <Button asChild>
        <a href="/hedef">Git</a>
      </Button>,
    );
    const link = screen.getByRole('link', { name: 'Git' });
    expect(link.tagName).toBe('A');
    expect(link).toHaveAttribute('href', '/hedef');
  });

  it('klavye ile Enter tetikler', async () => {
    const onClick = vi.fn();
    const user = userEvent.setup();
    render(<Button onClick={onClick}>Onayla</Button>);
    screen.getByRole('button', { name: 'Onayla' }).focus();
    await user.keyboard('{Enter}');
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('klavye ile Space (boşluk) tetikler', async () => {
    const onClick = vi.fn();
    const user = userEvent.setup();
    render(<Button onClick={onClick}>Onayla</Button>);
    screen.getByRole('button', { name: 'Onayla' }).focus();
    await user.keyboard(' ');
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('loading iken klavye tetiklemez (disabled)', async () => {
    const onClick = vi.fn();
    const user = userEvent.setup();
    render(
      <Button loading onClick={onClick}>
        Kaydet
      </Button>,
    );
    const button = screen.getByRole('button', { name: /kaydet/i });
    button.focus();
    await user.keyboard('{Enter}');
    expect(onClick).not.toHaveBeenCalled();
  });

  it('G93-B/C0 — dangerSecondary: dolgusuz kırmızı TAM kenarlık/metin; danger ile farklı sınıf', () => {
    render(
      <>
        <Button variant="danger">A</Button>
        <Button variant="dangerSecondary">B</Button>
      </>,
    );
    const b = screen.getByRole('button', { name: 'B' });
    expect(b.className).toContain('text-semantic-danger');
    // C0 — kenarlık kontrastı ölçümü (kontrast.test.ts): `/40` yarı-saydam
    // kompozit açık ~1.89 / koyu ~2.32, WCAG 1.4.11 3:1 arayüz eşiğinin
    // ALTINDA — bu yüzden kenarlık TAM `border-semantic-danger`e geçti.
    // G93-E (Görev B1b) — eski regex `\b…\b` tire ile devam eden bir sınıfı
    // (ör. varsayımsal `border-semantic-danger-hover`) da eşlerdi çünkü `-`
    // kelime karakteri DEĞİL; tam class token'ı yalnız boşluk/uç sınırıyla
    // eşlenir.
    expect(b.className).toMatch(/(^|\s)border-semantic-danger(\s|$)/);
    expect(b.className).not.toContain('border-semantic-danger/40');
    expect(b.className).not.toContain('bg-semantic-danger-solid');
    expect(b.className).not.toBe(screen.getByRole('button', { name: 'A' }).className);
  });

  it('G93-B — sm dokunmatikte 44px: h-8 ve pointer-coarse:h-11 birlikte', () => {
    render(<Button size="sm">S</Button>);
    const s = screen.getByRole('button', { name: 'S' });
    expect(s.className).toMatch(/\bh-8\b/);
    expect(s.className).toMatch(/\bpointer-coarse:h-11\b/);
    expect(s.className).toMatch(/\bpointer-coarse:px-4\b/);
  });

  it('G101 — secondary kenarlığı natural-border-strong; ghost kenarlıksız', () => {
    render(
      <>
        <Button variant="secondary">İkincil</Button>
        <Button variant="ghost">Hayalet</Button>
      </>,
    );
    const ikincil = screen.getByRole('button', { name: 'İkincil' });
    const hayalet = screen.getByRole('button', { name: 'Hayalet' });
    // WCAG 1.4.11 — eski `border-natural-border` beyaz kartta 1.24:1 / koyu
    // kartta 1.20:1 idi (arayüz eşiği 3:1'in altı; kontrast.test.ts G101).
    // Tam class token'ı yalnız boşluk/uç sınırıyla eşlenir: `border-natural-
    // border`, `border-natural-border-strong`un ön ekidir — alt dize eşleşmesi
    // ya da `\b` sınırı yanıltır (yukarıdaki dangerSecondary testinin G93-E notu).
    expect(ikincil.className).toMatch(/(^|\s)border-natural-border-strong(\s|$)/);
    expect(ikincil.className).not.toMatch(/(^|\s)border-natural-border(\s|$)/);
    // ghost'un kenarlığı YOK: yalın `border` genişlik token'ı taşımaz.
    expect(hayalet.className).not.toMatch(/(^|\s)border(\s|$)/);
  });
});
