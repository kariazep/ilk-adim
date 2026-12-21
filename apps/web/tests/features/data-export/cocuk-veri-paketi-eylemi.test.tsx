// apps/web/tests/features/data-export/cocuk-veri-paketi-eylemi.test.tsx — Y4-1.
// SAF bileşen (ConfirmDialog sarmalayıcısı) — hook / provider GEREKMEZ.
import { describe, it, expect, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { CocukVeriPaketiEylemi } from '../../../src/features/data-export/components/cocuk-veri-paketi-eylemi';
import { DATA_EXPORT_METIN } from '../../../src/features/data-export/messages';
import { UI_METIN } from '../../../src/components/ui/messages';
import { MASAUSTU_METIN } from '../../../src/features/masaustu/messages';

const { eylem, onay } = DATA_EXPORT_METIN.cocukPaketi;
const COCUK = { id: 'child-1', ad: 'Zeynep Aydın' };

describe('CocukVeriPaketiEylemi', () => {
  it('düğme etiketi "Veri paketi (KVKK)"', () => {
    render(<CocukVeriPaketiEylemi cocuk={COCUK} onIndir={vi.fn()} indiriliyor={false} />);
    expect(eylem).toBe('Veri paketi (KVKK)');
    expect(screen.getByRole('button', { name: eylem })).toBeInTheDocument();
  });

  it('onaydan önce indirme başlamaz; onaylanınca onIndir(id, ad) çağrılır ve pencere kapanır', async () => {
    const onIndir = vi.fn();
    const user = userEvent.setup();
    render(<CocukVeriPaketiEylemi cocuk={COCUK} onIndir={onIndir} indiriliyor={false} />);

    await user.click(screen.getByRole('button', { name: eylem }));
    await screen.findByRole('dialog');
    expect(screen.getByText(onay.baslik)).toBeInTheDocument();
    expect(onIndir).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: onay.onayla }));

    expect(onIndir).toHaveBeenCalledWith('child-1', 'Zeynep Aydın');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('vazgeç → onIndir ÇAĞRILMAZ', async () => {
    const onIndir = vi.fn();
    const user = userEvent.setup();
    render(<CocukVeriPaketiEylemi cocuk={COCUK} onIndir={onIndir} indiriliyor={false} />);

    await user.click(screen.getByRole('button', { name: eylem }));
    await screen.findByRole('dialog');
    await user.click(screen.getByRole('button', { name: UI_METIN.confirmDialog.vazgec }));

    expect(onIndir).not.toHaveBeenCalled();
  });

  it('envanter 9: saglikKilitli iken onay penceresi "sağlık bölümü eklenmedi" notunu taşır; indirme yine çalışır', async () => {
    const onIndir = vi.fn();
    const user = userEvent.setup();
    render(<CocukVeriPaketiEylemi cocuk={COCUK} onIndir={onIndir} indiriliyor={false} saglikKilitli />);

    await user.click(screen.getByRole('button', { name: eylem }));
    const pencere = await screen.findByRole('dialog');
    expect(pencere).toHaveTextContent(MASAUSTU_METIN.diskSifreleme.saglikEklenmedi);

    await user.click(screen.getByRole('button', { name: onay.onayla }));
    expect(onIndir).toHaveBeenCalledWith('child-1', 'Zeynep Aydın');
  });

  it('saglikKilitli verilmezse onay penceresinde sağlık notu yok', async () => {
    const user = userEvent.setup();
    render(<CocukVeriPaketiEylemi cocuk={COCUK} onIndir={vi.fn()} indiriliyor={false} />);

    await user.click(screen.getByRole('button', { name: eylem }));
    const pencere = await screen.findByRole('dialog');
    expect(pencere).not.toHaveTextContent(MASAUSTU_METIN.diskSifreleme.saglikEklenmedi);
  });

  it('indiriliyor=true iken düğme devre dışı (yükleniyor)', () => {
    render(<CocukVeriPaketiEylemi cocuk={COCUK} onIndir={vi.fn()} indiriliyor />);
    // Yükleniyor durumunda erişilebilir ad "Yükleniyor…" önekini de taşır.
    expect(screen.getByRole('button', { name: new RegExp(eylem.replace(/[()]/g, '\\$&')) })).toBeDisabled();
  });
});
