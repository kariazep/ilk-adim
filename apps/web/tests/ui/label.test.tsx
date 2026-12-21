import { describe, it, expect } from 'vitest';
import { createRef } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Label } from '../../src/components/ui/label';

describe('Label', () => {
  it('htmlFor ile eşleşen input\'a tıklandığında odak taşır (doğal Radix davranışı)', async () => {
    const user = userEvent.setup();
    render(
      <>
        <Label htmlFor="ad">Ad</Label>
        <input id="ad" />
      </>,
    );
    await user.click(screen.getByText('Ad'));
    expect(screen.getByRole('textbox')).toHaveFocus();
  });

  it('required olmadan yıldız veya "(zorunlu)" göstermez', () => {
    render(<Label htmlFor="ad">Ad</Label>);
    expect(screen.queryByText('(zorunlu)')).not.toBeInTheDocument();
  });

  it('required: görsel yıldız aria-hidden + ekran okuyucuya sr-only "(zorunlu)"', () => {
    render(
      <>
        <Label htmlFor="ad" required>
          Ad
        </Label>
        <input id="ad" />
      </>,
    );
    const label = screen.getByText('Ad', { exact: false }).closest('label');
    expect(label).not.toBeNull();

    const star = label!.querySelector('[aria-hidden="true"]');
    expect(star).not.toBeNull();
    expect(star).toHaveTextContent('*');

    const srOnly = screen.getByText('(zorunlu)');
    expect(srOnly).toHaveClass('sr-only');
    // erişilebilir isim: htmlFor ile eşleşen input üzerinden hesaplanır
    // (bir <label>'ın kendi accessible name'i değil — spec'e göre boştur);
    // yıldız aria-hidden olduğundan isme katkısı yok, yalnız "(zorunlu)" girer.
    expect(screen.getByRole('textbox')).toHaveAccessibleName('Ad (zorunlu)');
  });

  it('ref <label> elemanına ulaşır', () => {
    const ref = createRef<HTMLLabelElement>();
    render(
      <Label ref={ref} htmlFor="ad">
        Ad
      </Label>,
    );
    expect(ref.current).toBeInstanceOf(HTMLLabelElement);
  });

  // G113 K-G113-10 — etiket 15 px (text-body); 12 px (text-caption) okunaksızdı.
  // TAM sınıf token'ı (`split`).
  it('K-G113-10 — 15 px: text-body taşır, text-caption taşımaz', () => {
    render(<Label htmlFor="ad">Ad</Label>);
    const siniflar = screen.getByText('Ad').className.split(/\s+/);
    expect(siniflar).toContain('text-body');
    expect(siniflar).not.toContain('text-caption');
  });
});
