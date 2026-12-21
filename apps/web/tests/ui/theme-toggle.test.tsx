import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeToggle } from '../../src/components/layout/theme-toggle';

describe('ThemeToggle', () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.classList.remove('dark');
  });

  it('tıklayınca koyu temaya geçer ve tekrar tıklayınca döner', async () => {
    const user = userEvent.setup();
    render(<ThemeToggle />);
    const dugme = screen.getByRole('button', { name: 'Temayı değiştir' });

    await user.click(dugme);
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(screen.getByText('Gece')).toBeInTheDocument();

    await user.click(dugme);
    expect(document.documentElement.classList.contains('dark')).toBe(false);
    expect(screen.getByText('Gündüz')).toBeInTheDocument();
  });

  // G93-A kalıntısı (2026-09-24, G93-B) — kalıcı sidebar eşiği `md`→`lg`
  // taşındı (spec §1.1 R1); ThemeToggle sidebar footer'ında render edildiğinden
  // dokunma hedefi genişlemesi (44px→otomatik) AYNI eşikte olmalı, aksi halde
  // 768-1023px arası (tablet Sheet'i) dokunma hedefi erken küçülürdü.
  it('dokunma hedefi eşiği lg (min-h-touch + lg:min-h-0; md:min-h-0 YOK)', () => {
    render(<ThemeToggle />);
    const dugme = screen.getByRole('button', { name: 'Temayı değiştir' });
    expect(dugme.className).toContain('min-h-touch');
    expect(dugme.className).toContain('lg:min-h-0');
    expect(dugme.className).not.toContain('md:min-h-0');
  });

  // G113 T2 (K-G113-2, P16 KP01) — düğme zemini şeffaf beyaz katman (3,89:1) yerine kenar çubuğunun
  // aktif öğe plakası (5,79:1; koyu temada 12,28:1), hover zemini sidebar-hover. Kenarlık ve diğer
  // sınıflar aynen. jsdom stil ölçmez: TAM sınıf token'ı (alt dize eşleşmesi yanıltır).
  it('zemin bg-sidebar-item-active, hover bg-sidebar-hover; şeffaf beyaz katmanlar kalktı, kenarlık aynen', () => {
    render(<ThemeToggle />);
    const siniflar = screen.getByRole('button', { name: 'Temayı değiştir' }).className.split(/\s+/);
    expect(siniflar).toContain('bg-sidebar-item-active');
    expect(siniflar).toContain('hover:bg-sidebar-hover');
    expect(siniflar).not.toContain('bg-sidebar-foreground/10');
    expect(siniflar).not.toContain('hover:bg-sidebar-foreground/15');
    expect(siniflar).toContain('border-sidebar-foreground/10');
  });
});
