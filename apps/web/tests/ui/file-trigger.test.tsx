// apps/web/tests/ui/file-trigger.test.tsx
// components/ui/file-trigger.tsx (Görev 10) — Button + gizli
// `<input type="file">` sarmalayıcı. ui/ Supabase/feature import ETMEZ;
// yalnız `onFileSelect(file: File)` callback'i alır (brief kararı).
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { FileTrigger } from '../../src/components/ui/file-trigger';

describe('FileTrigger', () => {
  it('buton tıklaması gizli input\'u tetikler', async () => {
    const onFileSelect = vi.fn();
    const user = userEvent.setup();
    render(<FileTrigger onFileSelect={onFileSelect}>Logo Yükle</FileTrigger>);

    const input = document.querySelector('input[type="file"]');
    expect(input).toBeInTheDocument();
    const clickSpy = vi.spyOn(input as HTMLInputElement, 'click');

    await user.click(screen.getByRole('button', { name: 'Logo Yükle' }));

    expect(clickSpy).toHaveBeenCalledTimes(1);
  });

  it('dosya seçimi callback\'e dosyayı verir', async () => {
    const onFileSelect = vi.fn();
    render(<FileTrigger onFileSelect={onFileSelect}>Logo Yükle</FileTrigger>);
    const input = document.querySelector('input[type="file"]') as HTMLInputElement;
    const file = new File(['x'], 'logo.png', { type: 'image/png' });

    await userEvent.upload(input, file);

    expect(onFileSelect).toHaveBeenCalledWith(file);
  });

  it('gizli input görsel olarak erişilebilir DEĞİL ama DOM\'da var (sr-only)', () => {
    render(<FileTrigger onFileSelect={vi.fn()}>Logo Yükle</FileTrigger>);
    const input = document.querySelector('input[type="file"]');
    expect(input).toHaveClass('sr-only');
  });

  it('accept prop gizli input\'a geçer', () => {
    render(
      <FileTrigger onFileSelect={vi.fn()} accept="image/png,image/jpeg,image/webp">
        Logo Yükle
      </FileTrigger>,
    );
    const input = document.querySelector('input[type="file"]');
    expect(input).toHaveAttribute('accept', 'image/png,image/jpeg,image/webp');
  });

  it('loading: buton disabled + aria-busy', () => {
    render(
      <FileTrigger onFileSelect={vi.fn()} loading>
        Logo Yükle
      </FileTrigger>,
    );
    const button = screen.getByRole('button', { name: /logo yükle/i });
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute('aria-busy', 'true');
  });
});
