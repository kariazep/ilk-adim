// apps/web/tests/features/guardians/kart.test.tsx — G93-C-1 Sonnet-B,
// Görev B2. `VeliListesi`/`KisiListesi`'nin fikstür kalıbı `veli-listesi.
// test.tsx`/`kisi-listesi.test.tsx`'ten AYNEN kopyalandı; `useKartGorunumu`
// true mock'lanır (jsdom'da matchMedia yok, kanca zaten false döner — mock
// olmadan kart hiç görünmez). Tablo yolu, `MaskeliDeger`/`logPiiView`,
// durum makinesi (pending/approved/rejected) DEĞİŞMEDİ — bu dosya yalnız
// kart DOM'unu (`role="list"`/`listitem`) sınar.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

vi.mock('../../../src/hooks/use-kart-gorunumu', () => ({ useKartGorunumu: () => true }));
vi.mock('../../../src/lib/supabase', () => ({ supabase: { rpc: vi.fn() } }));

import { supabase } from '../../../src/lib/supabase';
import { VeliListesi, type VeliListesiProps } from '../../../src/features/guardians/components/veli-listesi';
import { KisiListesi, type KisiListesiProps } from '../../../src/features/guardians/components/kisi-listesi';
import { GUARDIANS_METIN } from '../../../src/features/guardians/messages';
import { MASKELEME_METIN } from '../../../src/features/privacy/reveal-messages';
import type { GuardianFilters, GuardianRow, ContactFilters, ContactRow } from '../../../src/features/guardians/api';

if (!window.HTMLElement.prototype.hasPointerCapture) {
  window.HTMLElement.prototype.hasPointerCapture = () => false;
}
if (!window.HTMLElement.prototype.releasePointerCapture) {
  window.HTMLElement.prototype.releasePointerCapture = () => {};
}
if (!window.HTMLElement.prototype.setPointerCapture) {
  window.HTMLElement.prototype.setPointerCapture = () => {};
}
if (!window.HTMLElement.prototype.scrollIntoView) {
  window.HTMLElement.prototype.scrollIntoView = () => {};
}

const mockedRpc = vi.mocked(supabase.rpc);
const G = GUARDIANS_METIN;

function bosVeliSuzgec(overrides: Partial<GuardianFilters> = {}): GuardianFilters {
  return { search: '', classId: null, cokCocuk: false, ...overrides };
}

function veli(overrides: Partial<GuardianRow> = {}): GuardianRow {
  return {
    id: 'g1',
    fullName: 'Ayşe Yılmaz',
    phone: '05551234567',
    email: 'ayse@ornek.com',
    address: null,
    cocuklar: [],
    createdAt: '2026-09-01T10:00:00Z',
    ...overrides,
  };
}

function veliListesiProps(overrides: Partial<VeliListesiProps> = {}): VeliListesiProps {
  return {
    satirlar: [veli()],
    yukleniyor: false,
    hata: false,
    onTekrarDene: vi.fn(),
    suzgecler: bosVeliSuzgec(),
    onSuzgec: vi.fn(),
    onSifirla: vi.fn(),
    siniflar: [{ id: 'c1', name: 'Papatya' }],
    dahaVar: false,
    dahaFazlaYukleniyor: false,
    onDahaFazla: vi.fn(),
    onAc: vi.fn(),
    orgId: 'org-1',
    ...overrides,
  };
}

function bosKisiSuzgec(overrides: Partial<ContactFilters> = {}): ContactFilters {
  return { status: null, search: '', ...overrides };
}

function kisi(overrides: Partial<ContactRow> = {}): ContactRow {
  return {
    id: 'c1',
    childId: 'child-1',
    cocukAd: 'Elif Yılmaz',
    sinifAd: 'Papatya',
    name: 'Zeynep Kaya',
    relationship: 'Teyze',
    phone: '05559876543',
    canPickup: true,
    status: 'pending',
    resolutionNote: null,
    createdAt: '2026-09-01T10:00:00Z',
    talepEden: 'veli',
    ...overrides,
  };
}

function kisiListesiProps(overrides: Partial<KisiListesiProps> = {}): KisiListesiProps {
  return {
    satirlar: [kisi()],
    yukleniyor: false,
    hata: false,
    onTekrarDene: vi.fn(),
    suzgecler: bosKisiSuzgec(),
    onSuzgec: vi.fn(),
    dahaVar: false,
    dahaFazlaYukleniyor: false,
    onDahaFazla: vi.fn(),
    onOnayla: vi.fn(),
    onReddet: vi.fn().mockResolvedValue(undefined),
    onGuncelle: vi.fn().mockResolvedValue(undefined),
    onSil: vi.fn().mockResolvedValue(undefined),
    islemde: false,
    orgId: 'org-1',
    ...overrides,
  };
}

beforeEach(() => {
  vi.resetAllMocks();
});

describe('VeliListesi — kart görünümü (G93-C-1)', () => {
  it('2 satır → list ("Veliler") + 2 listitem, table YOK', () => {
    render(
      <VeliListesi
        {...veliListesiProps({
          satirlar: [veli({ id: 'g1', fullName: 'Ayşe Yılmaz' }), veli({ id: 'g2', fullName: 'Mehmet Öz' })],
        })}
      />,
    );

    const liste = screen.getByRole('list', { name: G.sekmeler.veliler });
    expect(within(liste).getAllByRole('listitem')).toHaveLength(2);
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    // Y4-9c — kartta portal / davet rozeti yok.
    expect(within(liste).queryByText(/portal|davet/i)).not.toBeInTheDocument();
  });

  it('ilk kartta telefon "Göster" tıklanınca log_pii_view çağrılır', async () => {
    mockedRpc.mockResolvedValue({ data: null, error: null } as never);
    const user = userEvent.setup();
    const kayit = veli({ id: 'g-7', fullName: 'Zeynep Er', phone: '05551114455' });
    render(<VeliListesi {...veliListesiProps({ satirlar: [kayit], orgId: 'org-9' })} />);

    await user.click(
      screen.getByRole('button', {
        name: MASKELEME_METIN.gosterAria(GUARDIANS_METIN.duzenle.alanlar.telefon.etiket, 'Zeynep Er'),
      }),
    );

    await waitFor(() =>
      expect(mockedRpc).toHaveBeenCalledWith('log_pii_view', {
        p_org: 'org-9',
        p_entity_type: 'guardian',
        p_entity_id: 'g-7',
        p_field: 'phone',
      }),
    );
  });

  it('satirlar=[] → EmptyState (bosDurum.veliYok)', () => {
    render(<VeliListesi {...veliListesiProps({ satirlar: [] })} />);
    expect(screen.getByText(G.bosDurum.veliYok)).toBeInTheDocument();
    expect(screen.queryByRole('list', { name: G.sekmeler.veliler })).not.toBeInTheDocument();
  });
});

describe('KisiListesi — kart görünümü (G93-C-1)', () => {
  it('2 satır → list + 2 listitem, table YOK; pending kartta Onayla düğmesi', () => {
    render(
      <KisiListesi
        {...kisiListesiProps({
          satirlar: [
            kisi({ id: 'c1', name: 'Zeynep Kaya', status: 'pending' }),
            kisi({ id: 'c2', name: 'Mehmet Öz', status: 'approved' }),
          ],
        })}
      />,
    );

    const liste = screen.getByRole('list', { name: G.sekmeler.kisiler });
    const kartlar = within(liste).getAllByRole('listitem');
    expect(kartlar).toHaveLength(2);
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    expect(within(kartlar[0]).getByRole('button', { name: G.kisiler.onayla })).toBeInTheDocument();
  });

  it('satirlar=[] → EmptyState (bosDurum.kisiYok)', () => {
    render(<KisiListesi {...kisiListesiProps({ satirlar: [] })} />);
    expect(screen.getByText(G.bosDurum.kisiYok)).toBeInTheDocument();
    expect(screen.queryByRole('list', { name: G.sekmeler.kisiler })).not.toBeInTheDocument();
  });
});
