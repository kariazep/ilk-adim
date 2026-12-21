// apps/web/tests/features/lottery/bos-basvuru-formu-modal.test.tsx
// Y4-5b F6 (K-Y4-3) — boş başvuru formu: veliye kâğıtta doldurtulan A4 form. Alan adları ekrandaki
// başvuru formuyla AYNI anahtarlardan gelir (LOTTERY_METIN.basvurular.form). Yazdırma alanı (G19 /
// F8) yalnız pencere açıkken ve "Yazdır / PDF" anında DOM'dadır — "DOM'da mı" sorusu window.print
// sahtesinin İÇİNDEN sorulur (tests/print-alanlari.test.tsx kalıbı).
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { BosBasvuruFormuModal } from '../../../src/features/lottery/components/bos-basvuru-formu-modal';
import { LOTTERY_METIN } from '../../../src/features/lottery/messages';

const M = LOTTERY_METIN.bosBasvuruFormu;
const A = LOTTERY_METIN.basvurular.form.alanlar;
const F = LOTTERY_METIN.basvurular.form;

function renderModal(open = true) {
  return render(
    <BosBasvuruFormuModal open={open} onOpenChange={vi.fn()} okulAdi="Yıldız Anaokulu" logoUrl={null} />,
  );
}

// Formun F6 bölümlerini ve alan adlarını verilen kapsamda arar. Yazdırma alanı Dialog'un kardeşidir;
// pencere açıkken Radix kardeşleri aria-hidden yapar — rol sorgusu bu yüzden `hidden: true` ile.
function formIcerigiDogrula(alan: ReturnType<typeof within>) {
  expect(alan.getByText('Yıldız Anaokulu')).toBeInTheDocument();
  expect(alan.getByRole('heading', { name: M.formBaslik, hidden: true })).toBeInTheDocument();
  for (const baslik of Object.values(M.bolumler)) {
    expect(alan.getByRole('heading', { name: baslik, hidden: true })).toBeInTheDocument();
  }
  for (const etiket of [
    A.childFirstName.etiket,
    A.childLastName.etiket,
    A.birthDate.etiket,
    A.gender.etiket,
    A.guardianPhone.etiket,
    A.guardianEmail.etiket,
    A.preferredClassIds.etiket,
    A.note.etiket,
  ]) {
    expect(alan.getByText(`${etiket}:`)).toBeInTheDocument();
  }
  // Veli adı hem veli bilgilerinde hem imza kutusunda geçer.
  expect(alan.getAllByText(`${A.guardianName.etiket}:`)).toHaveLength(2);
  expect(alan.getByText(F.cinsiyetSecenekleri.female)).toBeInTheDocument();
  expect(alan.getByText(F.cinsiyetSecenekleri.male)).toBeInTheDocument();
  expect(alan.getByText(LOTTERY_METIN.basvurular.oncelikBayraklari.sibling)).toBeInTheDocument();
  expect(alan.getByText(LOTTERY_METIN.basvurular.oncelikBayraklari.staff_child)).toBeInTheDocument();
  // Üç rıza satırı, her biri işaret kutusuyla.
  for (const riza of [A.consentKvkkAydinlatma.etiket, A.consentPhoto.etiket, A.consentHealthData.etiket]) {
    const satir = alan.getByText(riza);
    expect(satir.closest('[data-isaret-kutusu]')).not.toBeNull();
  }
  expect(alan.getByText(`${M.tarih}:`)).toBeInTheDocument();
  expect(alan.getByText(M.imza)).toBeInTheDocument();
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('BosBasvuruFormuModal', () => {
  it('önizleme F6 bölümlerini, ekrandaki form alan adlarını ve üç rıza satırını içerir', () => {
    renderModal();

    formIcerigiDogrula(within(screen.getByTestId('bos-basvuru-formu-onizleme')));
  });

  it('pencere açıkken yazdırma alanı DOM\'da yok ("Yazdır / PDF"e basılmadan)', () => {
    renderModal();

    expect(document.querySelector('[data-print-area]')).toBeNull();
  });

  it('kapalı pencerede hiçbir şey çizilmez, yazdırma alanı yok', () => {
    const { container } = renderModal(false);

    expect(container).toBeEmptyDOMElement();
    expect(document.querySelector('[data-print-area]')).toBeNull();
  });

  it('"Yazdır / PDF" window.print\'i çağırır; form yalnız o an çıktı alanındadır, sonra kalkar', async () => {
    const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {
      const area = document.querySelector('[data-print-area]');
      expect(area).not.toBeNull();
      formIcerigiDogrula(within(area as HTMLElement));
    });
    const user = userEvent.setup();
    renderModal();

    await user.click(screen.getByRole('button', { name: M.yazdir }));

    expect(printSpy).toHaveBeenCalledTimes(1);
    expect(document.querySelector('[data-print-area]')).toBeNull();
  });
});
