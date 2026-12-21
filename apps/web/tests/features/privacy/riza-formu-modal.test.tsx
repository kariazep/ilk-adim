// apps/web/tests/features/privacy/riza-formu-modal.test.tsx — Y4-3 F4: ıslak imza için
// A4 rıza formu. Form okul adı, çocuk adı, rıza türü ve okulun yürürlükteki metnini
// taşır; yazdırma alanı yalnız "Yazdır"a basıldığı an DOM'dadır (print-alanlari KVKK
// bekçisinin kalıbı — "DOM'da mı" sorusu window.print mock'unun içinden sorulur).
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { RizaFormuModal } from '../../../src/features/privacy/components/riza-formu-modal';
import { PRIVACY_METIN, formatIstanbul } from '../../../src/features/privacy/messages';
import type { LegalTextRow } from '../../../src/features/privacy/api';

const METIN: LegalTextRow = {
  id: 'lt-photo',
  consentType: 'photo',
  surum: 'v2-foto',
  icerik: 'Çocuğumun okul etkinliklerinde çekilen fotoğraflarının kullanılmasına izin veriyorum.',
  yayinlandiAt: '2026-09-01T09:00:00.000Z',
};

function renderModal() {
  return render(
    <RizaFormuModal
      open
      onOpenChange={vi.fn()}
      okulAdi="Yıldız Anaokulu"
      cocukAdi="Zeynep Aydın"
      tur="photo"
      metin={METIN}
    />,
  );
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('RizaFormuModal — form içeriği', () => {
  it('önizleme okul adı, çocuk adı, rıza türü başlığı, metin, sürüm ve imza alanlarını taşır', () => {
    renderModal();

    const onizleme = within(screen.getByTestId('riza-formu-onizleme'));
    expect(onizleme.getByText('Yıldız Anaokulu')).toBeInTheDocument();
    expect(onizleme.getByText('Zeynep Aydın')).toBeInTheDocument();
    expect(onizleme.getByText(PRIVACY_METIN.rizaFormu.formBaslik(PRIVACY_METIN.turler.photo))).toBeInTheDocument();
    expect(onizleme.getByText(METIN.icerik)).toBeInTheDocument();
    expect(
      onizleme.getByText(PRIVACY_METIN.rizaFormu.metinSurumu('v2-foto', formatIstanbul(METIN.yayinlandiAt))),
    ).toBeInTheDocument();
    expect(onizleme.getByText(PRIVACY_METIN.rizaFormu.onayliyorum)).toBeInTheDocument();
    expect(onizleme.getByText(PRIVACY_METIN.rizaFormu.onaylamiyorum)).toBeInTheDocument();
    expect(onizleme.getByText(`${PRIVACY_METIN.rizaFormu.veliAdSoyad}:`)).toBeInTheDocument();
    expect(onizleme.getByText(PRIVACY_METIN.rizaFormu.imza)).toBeInTheDocument();
  });

  it('pencere başlığı rıza türünü adıyla söyler', () => {
    renderModal();

    expect(
      screen.getByRole('heading', { name: PRIVACY_METIN.rizaFormu.pencereBaslik(PRIVACY_METIN.turler.photo) }),
    ).toBeInTheDocument();
  });
});

describe('RizaFormuModal — yazdırma alanı eyleme koşullu (KVKK)', () => {
  it('açılışta data-print-area DOM\'da yok', () => {
    renderModal();

    expect(document.querySelector('[data-print-area]')).toBeNull();
  });

  it('Yazdır tıklanınca print alanı okul ve çocuk adıyla DOM\'a girer, window.print çağrılır, sonra alan kalkar', async () => {
    const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {
      const alan = document.querySelector('[data-print-area]');
      expect(alan).not.toBeNull();
      expect(within(alan as HTMLElement).getByText('Yıldız Anaokulu')).toBeInTheDocument();
      expect(within(alan as HTMLElement).getByText('Zeynep Aydın')).toBeInTheDocument();
    });
    const user = userEvent.setup();
    renderModal();

    await user.click(screen.getByRole('button', { name: PRIVACY_METIN.rizaFormu.yazdir }));

    expect(printSpy).toHaveBeenCalledTimes(1);
    expect(document.querySelector('[data-print-area]')).toBeNull();
  });
});
