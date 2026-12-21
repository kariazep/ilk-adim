// apps/web/tests/features/data-export/personel-veri-paketi-eylemi.test.tsx —
// G69-C/B Görev 2(f) (Sonnet-B). SAF bileşen (ConfirmDialog sarmalayıcısı) —
// hook/provider GEREKMEZ.
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { PersonelVeriPaketiEylemi } from '../../../src/features/data-export/components/personel-veri-paketi-eylemi';
import { DATA_EXPORT_METIN } from '../../../src/features/data-export/messages';
import { UI_METIN } from '../../../src/components/ui/messages';

const { eylem, onay } = DATA_EXPORT_METIN.personelPaketi;
const PERSONEL = { id: 'staff-1', name: 'Ayşe Yılmaz' };

describe('PersonelVeriPaketiEylemi', () => {
  it('eylem düğmesine tıklanınca onay diyaloğu açılır; onaylanınca onIndir(id, ad, "xlsx") çağrılır', async () => {
    const onIndir = vi.fn();
    const user = userEvent.setup();
    render(<PersonelVeriPaketiEylemi personel={PERSONEL} onIndir={onIndir} indiriliyor={false} />);

    await user.click(screen.getByRole('button', { name: eylem }));
    await screen.findByRole('dialog');
    expect(screen.getByText(onay.baslik)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: onay.onayla }));

    expect(onIndir).toHaveBeenCalledWith('staff-1', 'Ayşe Yılmaz', 'xlsx');
  });

  it('vazgeç → onIndir ÇAĞRILMAZ', async () => {
    const onIndir = vi.fn();
    const user = userEvent.setup();
    render(<PersonelVeriPaketiEylemi personel={PERSONEL} onIndir={onIndir} indiriliyor={false} />);

    await user.click(screen.getByRole('button', { name: eylem }));
    await screen.findByRole('dialog');
    await user.click(screen.getByRole('button', { name: UI_METIN.confirmDialog.vazgec }));

    expect(onIndir).not.toHaveBeenCalled();
  });

  it('indiriliyor=true iken onay düğmesi loading (devre dışı) gösterir', async () => {
    const user = userEvent.setup();
    render(<PersonelVeriPaketiEylemi personel={PERSONEL} onIndir={vi.fn()} indiriliyor />);

    await user.click(screen.getByRole('button', { name: eylem }));
    await screen.findByRole('dialog');

    // ConfirmDialog: onay düğmesi title metniyle AYNI görünen metni taşır
    // (onay.onayla) — loading iken disabled olur (button.test.tsx İLE AYNI ders).
    const onayDugmeleri = screen.getAllByRole('button', { name: new RegExp(onay.onayla) });
    expect(onayDugmeleri.at(-1)).toBeDisabled();
  });
});
