// G116 K5 — sonner toast izolasyonu gerileme testi (D-G116-5; plan Review Focus 2). sonner 2.0.8
// `Observer.subscribe` etkin toast'ları yeni aboneye yeniden oynatır; testler arası sızıntıyı
// `tests/setup.ts`'teki `afterEach` kimlikli kapatma döngüsü önler. İki test SIRAYLA koşar: ilki toast
// basar, ikincisi yeni bir Toaster mount eder ve ilk testin metninin GELMEDİĞİNİ ölçer.
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Toaster, toast } from 'sonner';

const SONDA = 'G116 sızıntı sondası';

describe('sonner toast izolasyonu (G116 K5)', () => {
  it('ilk test: Toaster ile toast görünür', async () => {
    render(<Toaster />);
    toast(SONDA);
    expect(await screen.findByText(SONDA)).toBeInTheDocument();
  });

  it('ikinci test: önceki testin toast’ı yeniden oynatılmaz', async () => {
    render(<Toaster />);
    await new Promise((r) => setTimeout(r, 100));
    expect(screen.queryByText(SONDA)).toBeNull();
  });
});
