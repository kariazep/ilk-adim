// apps/web/tests/features/guardians/veli-listesi.test.tsx — G68-C1 Görev 1
// (Sonnet-A). `VeliListesi` SAF bir bileşendir (hook/context YOK) — provider
// gerekmez, yalnız prop + `vi.fn()` callback'leri. Kalıp: distribution/
// kapsam-adimi.test.tsx AYNEN (Radix Select jsdom polyfill bloğu dahil).
//
// G80 K8 (Sonnet-B) — telefon/e-posta artık `MaskeliDeger` üzerinden
// (`log_pii_view` DEFINER RPC'si) gösterilir; `children-list.test.tsx`teki
// AYNI `lib/supabase` module-seviyesi mock kalıbı (health-api.test.ts emsali).
import { describe, it, expect, vi } from 'vitest';
import { render, screen, within, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { formatPhoneTR } from '@shared/children-sabitler';
import { maskeleTelefon, maskeleEposta } from '@shared/mask';

vi.mock('../../../src/lib/supabase', () => ({ supabase: { rpc: vi.fn() } }));

import { supabase } from '../../../src/lib/supabase';
import { VeliListesi, type VeliListesiProps } from '../../../src/features/guardians/components/veli-listesi';
import { GUARDIANS_METIN } from '../../../src/features/guardians/messages';
import { MASKELEME_METIN } from '../../../src/features/privacy/reveal-messages';
import { Toaster } from '../../../src/components/ui/toast';
import type { GuardianFilters, GuardianRow } from '../../../src/features/guardians/api';

const mockedRpc = vi.mocked(supabase.rpc);

// nakil-dialog.test.tsx / kapsam-adimi.test.tsx İLE AYNI polyfill — jsdom
// Radix Select/Pointer Events API'lerini tanımaz; userEvent.click(trigger)
// bunlar YOKSA fırlar.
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

const G = GUARDIANS_METIN;

function bosSuzgec(overrides: Partial<GuardianFilters> = {}): GuardianFilters {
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

function baseProps(overrides: Partial<VeliListesiProps> = {}): VeliListesiProps {
  return {
    satirlar: [veli()],
    yukleniyor: false,
    hata: false,
    onTekrarDene: vi.fn(),
    suzgecler: bosSuzgec(),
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

describe('VeliListesi', () => {
  it('1) yukleniyor=true iken iskelet (Skeleton) render edilir, tablo YOK', () => {
    const { container } = render(<VeliListesi {...baseProps({ yukleniyor: true })} />);
    expect(container.querySelector('.animate-pulse')).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it('2) hata=true iken hataDurumu metni + Tekrar dene tıklaması onTekrarDene çağırır', async () => {
    const user = userEvent.setup();
    const onTekrarDene = vi.fn();
    render(<VeliListesi {...baseProps({ hata: true, onTekrarDene })} />);
    expect(screen.getByText(G.hataDurumu.baslik)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: G.hataDurumu.tekrarDene }));
    expect(onTekrarDene).toHaveBeenCalledTimes(1);
  });

  it('3a) boş liste + süzgeç kapalı → bosDurum.veliYok (sıfırla düğmesi YOK)', () => {
    render(<VeliListesi {...baseProps({ satirlar: [] })} />);
    expect(screen.getByText(G.bosDurum.veliYok)).toBeInTheDocument();
    expect(screen.queryByText(G.bosDurum.sifirla)).not.toBeInTheDocument();
  });

  it('3b) boş liste + arama dolu → bosDurum.aramaSonucYok + Sıfırla → onSifirla', async () => {
    const user = userEvent.setup();
    const onSifirla = vi.fn();
    render(<VeliListesi {...baseProps({ satirlar: [], suzgecler: bosSuzgec({ search: 'irem' }), onSifirla })} />);
    expect(screen.getByText(G.bosDurum.aramaSonucYok)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: G.bosDurum.sifirla }));
    expect(onSifirla).toHaveBeenCalledTimes(1);
  });

  it('4) sınıf Select "Tüm sınıflar" seçimi → onSuzgec({ classId: null }) (sentinel → null çevrimi)', async () => {
    const user = userEvent.setup();
    const onSuzgec = vi.fn();
    render(<VeliListesi {...baseProps({ onSuzgec, suzgecler: bosSuzgec({ classId: 'c1' }) })} />);
    const tetikleyici = screen.getByRole('combobox', { name: G.suzgecler.sinif.etiket });
    await user.click(tetikleyici);
    const listbox = await screen.findByRole('listbox');
    await user.click(within(listbox).getByRole('option', { name: G.suzgecler.sinif.tumu }));
    expect(onSuzgec).toHaveBeenCalledWith({ classId: null });
  });

  // Y4-9c — portal süzgeci, sütunu ve rozeti kalktı (metinler sözlükten silindiği için sabit dizeyle
  // ölçülür); kalan üç süzgeç birlikte çalışır, kalan sütunların sırası aynıdır.
  it('4b) portal süzgeci ve sütunu yok; arama + sınıf + "birden çok çocuk" süzgeçleri birlikte çalışır', async () => {
    const user = userEvent.setup();
    const onSuzgec = vi.fn();
    render(
      <VeliListesi
        {...baseProps({ onSuzgec, suzgecler: bosSuzgec({ search: 'ayş', classId: 'c1', cokCocuk: true }) })}
      />,
    );

    expect(screen.queryByText(/portal|davet/i)).not.toBeInTheDocument();
    expect(screen.getAllByRole('columnheader').map((baslik) => baslik.textContent)).toEqual([
      'Ad Soyad',
      'Telefon',
      'E-posta',
      'Çocuklar',
      'İşlem',
    ]);
    const satir = screen.getAllByRole('row')[1];
    expect(within(satir).getAllByRole('cell')).toHaveLength(5);

    const sinif = screen.getByRole('combobox', { name: G.suzgecler.sinif.etiket });
    expect(screen.getAllByRole('combobox')).toEqual([sinif]);
    expect(sinif).toHaveTextContent('Papatya');
    const arama = screen.getByRole('textbox', { name: G.arama.placeholder });
    expect(arama).toHaveValue('ayş');
    const cokCocuk = screen.getByRole('checkbox', { name: G.suzgecler.cokCocuk });
    expect(cokCocuk).toBeChecked();

    await user.type(arama, 'e');
    expect(onSuzgec).toHaveBeenLastCalledWith({ search: 'ayşe' });
    await user.click(cokCocuk);
    expect(onSuzgec).toHaveBeenLastCalledWith({ cokCocuk: false });
  });

  it('5) 3 çocuklu satırda ilk 2 ad + tablo.dahaFazla(1) rozeti', () => {
    const cokCocukluVeli = veli({
      cocuklar: [
        { childId: 'c1', ad: 'Elif Yılmaz', sinifAd: 'Papatya', status: 'active', relation: 'anne', isPrimary: true, isLegal: true, canPickup: true, isEmergency: false, receivesNotifications: true },
        { childId: 'c2', ad: 'Can Yılmaz', sinifAd: 'Papatya', status: 'active', relation: 'anne', isPrimary: true, isLegal: true, canPickup: true, isEmergency: false, receivesNotifications: true },
        { childId: 'c3', ad: 'Deniz Yılmaz', sinifAd: 'Papatya', status: 'active', relation: 'anne', isPrimary: true, isLegal: true, canPickup: true, isEmergency: false, receivesNotifications: true },
      ],
    });
    render(<VeliListesi {...baseProps({ satirlar: [cokCocukluVeli] })} />);
    expect(screen.getByText('Elif Yılmaz, Can Yılmaz')).toBeInTheDocument();
    expect(screen.getByText(G.tablo.dahaFazla(1))).toBeInTheDocument();
  });

  // G80 K8 — telefon/e-posta varsayılan MASKELİ: ham/formatlı tam değer
  // reveal ÖNCESİ DOM'da YOK (routes/children/index.tsx'teki birincil veli telefonu `MaskeliDeger` deseni
  // AYNEN; children-list.test.tsx'teki AYNI "ilk render maskeli" iddiası).
  it('5b) telefon ve e-posta varsayılan MASKELİ gösterilir, tam değerler ilk render\'da DOM\'da yok', () => {
    render(<VeliListesi {...baseProps({ satirlar: [veli({ phone: '05551114455', email: 'zeynep@ornek.com' })] })} />);
    expect(screen.getByText(maskeleTelefon('05551114455'))).toBeInTheDocument();
    expect(screen.queryByText(formatPhoneTR('05551114455'))).not.toBeInTheDocument();
    expect(screen.getByText(maskeleEposta('zeynep@ornek.com'))).toBeInTheDocument();
    expect(screen.queryByText('zeynep@ornek.com')).not.toBeInTheDocument();
  });

  // G80 K8 — "Göster" tıklanınca log_pii_view RPC'si org/veli kimliğiyle
  // ('guardian', 'phone'/'email') çağrılır ve tam değer görünür.
  it('5c) telefon "Göster" → log_pii_view(guardian,phone) çağrılır + tam numara görünür; e-posta "Göster" → log_pii_view(guardian,email)', async () => {
    mockedRpc.mockResolvedValue({ data: null, error: null } as never);
    const user = userEvent.setup();
    const kayit = veli({ id: 'g-7', fullName: 'Zeynep Er', phone: '05551114455', email: 'zeynep@ornek.com' });
    render(<VeliListesi {...baseProps({ satirlar: [kayit], orgId: 'org-9' })} />);

    await user.click(
      screen.getByRole('button', { name: MASKELEME_METIN.gosterAria(GUARDIANS_METIN.duzenle.alanlar.telefon.etiket, 'Zeynep Er') }),
    );
    await waitFor(() =>
      expect(mockedRpc).toHaveBeenCalledWith('log_pii_view', {
        p_org: 'org-9',
        p_entity_type: 'guardian',
        p_entity_id: 'g-7',
        p_field: 'phone',
      }),
    );
    expect(await screen.findByText(formatPhoneTR('05551114455'))).toBeInTheDocument();

    await user.click(
      screen.getByRole('button', { name: MASKELEME_METIN.gosterAria(GUARDIANS_METIN.duzenle.alanlar.eposta.etiket, 'Zeynep Er') }),
    );
    await waitFor(() =>
      expect(mockedRpc).toHaveBeenCalledWith('log_pii_view', {
        p_org: 'org-9',
        p_entity_type: 'guardian',
        p_entity_id: 'g-7',
        p_field: 'email',
      }),
    );
    expect(await screen.findByText('zeynep@ornek.com')).toBeInTheDocument();
  });

  // G80 K8 — fail-closed: log_pii_view reddedilirse tam telefon DOM'a
  // GİRMEZ, maskeli kalır, MASKELEME_METIN.hata toast'ı görünür
  // (children-list.test.tsx'teki AYNI fail-closed entegrasyon kalıbı).
  it('5d) log_pii_view reddedilirse telefon MASKELİ kalır ve hata toast\'ı görünür', async () => {
    mockedRpc.mockResolvedValue({ data: null, error: { message: 'yetkisiz' } } as never);
    const user = userEvent.setup();
    const kayit = veli({ id: 'g-8', fullName: 'Deniz Ak', phone: '05551114455' });
    render(
      <>
        <Toaster />
        <VeliListesi {...baseProps({ satirlar: [kayit] })} />
      </>,
    );

    await user.click(
      screen.getByRole('button', { name: MASKELEME_METIN.gosterAria(GUARDIANS_METIN.duzenle.alanlar.telefon.etiket, 'Deniz Ak') }),
    );

    expect(await screen.findByText(MASKELEME_METIN.hata, {}, { timeout: 3000 })).toBeInTheDocument();
    expect(screen.queryByText(formatPhoneTR('05551114455'))).not.toBeInTheDocument();
    expect(screen.getByText(maskeleTelefon('05551114455'))).toBeInTheDocument();
  });

  it('6a) "Aç" tıklaması → onAc(id)', async () => {
    const user = userEvent.setup();
    const onAc = vi.fn();
    render(<VeliListesi {...baseProps({ satirlar: [veli({ id: 'g-9' })], onAc })} />);
    await user.click(screen.getByRole('button', { name: G.tablo.ac }));
    expect(onAc).toHaveBeenCalledWith('g-9');
  });

  it('6b) dahaVar=true iken sayfalama.dahaFazla → onDahaFazla; dahaVar=false iken sayfalama.hepsiYuklendi metni', async () => {
    const user = userEvent.setup();
    const onDahaFazla = vi.fn();
    const { rerender } = render(<VeliListesi {...baseProps({ dahaVar: true, onDahaFazla })} />);
    await user.click(screen.getByRole('button', { name: G.sayfalama.dahaFazla }));
    expect(onDahaFazla).toHaveBeenCalledTimes(1);

    rerender(<VeliListesi {...baseProps({ dahaVar: false })} />);
    expect(screen.getByText(G.sayfalama.hepsiYuklendi)).toBeInTheDocument();
  });
});
