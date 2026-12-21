import { describe, it, expect } from 'vitest';
import { cn } from '../src/lib/cn';

describe('cn', () => {
  it('sınıfları birleştirir ve çakışan Tailwind sınıfında sonuncuyu tutar', () => {
    expect(cn('p-2', 'p-4')).toBe('p-4');
    // eslint-disable-next-line no-constant-binary-expression -- kasıtlı: falsy değerin cn() tarafından süzüldüğünü doğrular
    expect(cn('text-body', false && 'hidden', 'font-semibold')).toBe('text-body font-semibold');
  });

  // G113 T4 devri (1a denetimi) — `text-dokunmatik` font-size grubunda tanımlı olmalı; aksi halde
  // tailwind-merge onu bilinmeyen `text-*` gibi metin RENGİ sayar: önekli bir renk sınıfı onu
  // yanlışlıkla düşürür ve gerçek font-size çakışması da çözülmez.
  it('pointer-coarse:text-dokunmatik, aynı öneki taşıyan metin RENGİ sınıfıyla çakışmaz', () => {
    const sonuc = cn(
      'text-natural-text pointer-coarse:text-dokunmatik',
      'pointer-coarse:text-natural-text-secondary',
    );
    expect(sonuc).toContain('pointer-coarse:text-dokunmatik');
    expect(sonuc).toContain('pointer-coarse:text-natural-text-secondary');
  });

  it('pointer-coarse:text-dokunmatik, aynı öneki taşıyan gerçek font-size sınıfıyla çakışır (sonuncu kazanır)', () => {
    const sonuc = cn('text-body pointer-coarse:text-dokunmatik', 'pointer-coarse:text-caption');
    expect(sonuc).toContain('pointer-coarse:text-caption');
    expect(sonuc).not.toContain('pointer-coarse:text-dokunmatik');
  });
});
