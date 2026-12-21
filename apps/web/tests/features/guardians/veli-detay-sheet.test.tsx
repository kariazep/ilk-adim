// apps/web/tests/features/guardians/veli-detay-sheet.test.tsx — G68-C1
// Görev 2 (Sonnet-B). `VeliDetaySheet` SAF bir bileşendir (mutasyonları
// KENDİSİ çağırmaz, yalnız prop callback'leri) — provider gerekmez, yalnız
// `MemoryRouter` (bileşen `react-router`'ın `Link`'ini kullanıyor —
// `/children/:childId` bağlantıları).
//
// G80 K8 (Sonnet-B) — telefon/e-posta artık `MaskeliDeger` üzerinden
// (`log_pii_view` DEFINER RPC'si) gösterilir; `veli-listesi.test.tsx`teki
// AYNI `lib/supabase` module-seviyesi mock kalıbı.
import { describe, it, expect, vi } from 'vitest';
import { render, screen, within, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { formatPhoneTR } from '@shared/children-sabitler';
import { maskeleTelefon, maskeleEposta } from '@shared/mask';

vi.mock('../../../src/lib/supabase', () => ({ supabase: { rpc: vi.fn() } }));

import { supabase } from '../../../src/lib/supabase';
import { VeliDetaySheet, type VeliDetaySheetProps } from '../../../src/features/guardians/components/veli-detay-sheet';
import { GUARDIANS_METIN } from '../../../src/features/guardians/messages';
import { MASKELEME_METIN } from '../../../src/features/privacy/reveal-messages';
import { Toaster } from '../../../src/components/ui/toast';
import type { GuardianRow, GuardianChildLink } from '../../../src/features/guardians/api';

const mockedRpc = vi.mocked(supabase.rpc);

// kapsam-adimi.test.tsx İLE AYNI polyfill — jsdom Radix Dialog/Sheet
// primitive'lerinin bazı Pointer Events API'lerini tanımaz.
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

function guardianRow(overrides: Partial<GuardianRow> = {}): GuardianRow {
  return {
    id: 'g1',
    fullName: 'Ayşe Yılmaz',
    phone: '05551234567',
    email: null,
    address: null,
    cocuklar: [],
    createdAt: '2026-01-01T00:00:00Z',
    ...overrides,
  };
}

function cocukSabit(overrides: Partial<GuardianChildLink> = {}): GuardianChildLink {
  return {
    childId: 'child-1',
    ad: 'Elif Demir',
    sinifAd: 'Kelebekler',
    status: 'active',
    relation: 'anne',
    isPrimary: true,
    isLegal: false,
    canPickup: true,
    isEmergency: false,
    receivesNotifications: false,
    ...overrides,
  };
}

function baseProps(overrides: Partial<VeliDetaySheetProps> = {}): VeliDetaySheetProps {
  return {
    open: true,
    onOpenChange: vi.fn(),
    veli: guardianRow(),
    yukleniyor: false,
    hata: false,
    onTekrarDene: vi.fn(),
    onDuzenle: vi.fn(),
    onKvkkSil: vi.fn(),
    kvkkSiliniyor: false,
    onCocukBagla: vi.fn(),
    onBagiKaldir: vi.fn(),
    bagiKaldiriliyor: false,
    orgId: 'org-1',
    ...overrides,
  };
}

// `toasterli` — yalnız hata-toast'ı doğrulayan testler `<Toaster/>`
// mount eder (diğer testler ihtiyaç duymaz, gereksiz DOM gürültüsü YOK).
function renderSheet(overrides: Partial<VeliDetaySheetProps> = {}, toasterli = false) {
  const props = baseProps(overrides);
  render(
    <MemoryRouter>
      {toasterli ? <Toaster /> : null}
      <VeliDetaySheet {...props} />
    </MemoryRouter>,
  );
  return props;
}

describe('VeliDetaySheet — yükleniyor/hata/bulunamadı', () => {
  it('yükleniyor: iskelet gösterilir, içerik (Düzenle butonu) render edilmez', () => {
    renderSheet({ yukleniyor: true });
    expect(screen.getByTestId('veli-detay-iskelet')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: GUARDIANS_METIN.detay.duzenle })).not.toBeInTheDocument();
    expect(screen.queryByText('Ayşe Yılmaz')).not.toBeInTheDocument();
  });

  it('hata: hataDurumu metni gösterilir, tekrar dene → onTekrarDene', async () => {
    const user = userEvent.setup();
    const props = renderSheet({ hata: true });
    expect(screen.getByText(GUARDIANS_METIN.hataDurumu.baslik)).toBeInTheDocument();
    expect(screen.getByText(GUARDIANS_METIN.hataDurumu.aciklama)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: GUARDIANS_METIN.hataDurumu.tekrarDene }));
    expect(props.onTekrarDene).toHaveBeenCalledTimes(1);
  });

  it('veli null + hata yok + yüklenmiyor: hatalar.bulunamadi gösterilir (bosDurum.veliYok DEĞİL)', () => {
    renderSheet({ veli: null });
    expect(screen.getByText(GUARDIANS_METIN.hatalar.bulunamadi)).toBeInTheDocument();
    expect(screen.queryByText(GUARDIANS_METIN.bosDurum.veliYok)).not.toBeInTheDocument();
  });
});

describe('VeliDetaySheet — dolu içerik', () => {
  // G80 K8 — telefon artık varsayılan MASKELİ (tam formatlı değer reveal
  // ÖNCESİ DOM'da YOK); eposta null ise DEĞİŞMEDEN '—'.
  it('iletişim alanları: telefon MASKELİ gösterilir — null eposta/adres "—" gösterir', () => {
    renderSheet({ veli: guardianRow({ phone: '05551112233', email: null, address: null }) });
    expect(screen.getByText(maskeleTelefon('05551112233'))).toBeInTheDocument();
    expect(screen.queryByText(formatPhoneTR('05551112233'))).not.toBeInTheDocument();
    // eposta + adres İKİSİ de null → iki "—".
    expect(screen.getAllByText('—')).toHaveLength(2);
  });

  it('telefon "Göster" tıklanınca formatPhoneTR biçimli tam değer görünür (0555 111 44 55)', async () => {
    const user = userEvent.setup();
    mockedRpc.mockResolvedValue({ data: null, error: null } as never);
    renderSheet({ veli: guardianRow({ phone: '05551114455' }) });

    await user.click(
      screen.getByRole('button', {
        name: MASKELEME_METIN.gosterAria(GUARDIANS_METIN.duzenle.alanlar.telefon.etiket, 'Ayşe Yılmaz'),
      }),
    );

    expect(await screen.findByText('0555 111 44 55')).toBeInTheDocument();
  });

  // G80 K8 — eposta da MASKELİ başlar (adres DEĞİŞMEDİ, maskelenmez).
  it('dolu iletişim alanları: eposta MASKELİ başlar, adres olduğu gibi gösterilir ("—" YOK)', () => {
    renderSheet({ veli: guardianRow({ email: 'ayse@ornek.com', address: 'Bağdat Cad. No:1' }) });
    expect(screen.getByText(maskeleEposta('ayse@ornek.com'))).toBeInTheDocument();
    expect(screen.queryByText('ayse@ornek.com')).not.toBeInTheDocument();
    expect(screen.getByText('Bağdat Cad. No:1')).toBeInTheDocument();
    expect(screen.queryByText('—')).not.toBeInTheDocument();
  });

  // G80 K8 — "Göster" → log_pii_view(guardian,phone/email) org/veli
  // kimliğiyle çağrılır + tam değer görünür.
  it('telefon/eposta "Göster" → log_pii_view(guardian,…) çağrılır + tam değer görünür', async () => {
    const user = userEvent.setup();
    mockedRpc.mockResolvedValue({ data: null, error: null } as never);
    renderSheet({ orgId: 'org-9', veli: guardianRow({ id: 'g-7', phone: '05551114455', email: 'ayse@ornek.com' }) });

    await user.click(
      screen.getByRole('button', {
        name: MASKELEME_METIN.gosterAria(GUARDIANS_METIN.duzenle.alanlar.telefon.etiket, 'Ayşe Yılmaz'),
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
    expect(await screen.findByText('0555 111 44 55')).toBeInTheDocument();

    await user.click(
      screen.getByRole('button', {
        name: MASKELEME_METIN.gosterAria(GUARDIANS_METIN.duzenle.alanlar.eposta.etiket, 'Ayşe Yılmaz'),
      }),
    );
    await waitFor(() =>
      expect(mockedRpc).toHaveBeenCalledWith('log_pii_view', {
        p_org: 'org-9',
        p_entity_type: 'guardian',
        p_entity_id: 'g-7',
        p_field: 'email',
      }),
    );
    expect(await screen.findByText('ayse@ornek.com')).toBeInTheDocument();
  });

  // G80 K8 — fail-closed: rpc reddedilirse tam telefon DOM'a GİRMEZ, maskeli
  // kalır, MASKELEME_METIN.hata toast'ı görünür.
  it('log_pii_view reddedilirse telefon MASKELİ kalır ve hata toast\'ı görünür', async () => {
    const user = userEvent.setup();
    mockedRpc.mockResolvedValue({ data: null, error: { message: 'yetkisiz' } } as never);
    renderSheet({ veli: guardianRow({ phone: '05551114455' }) }, true);

    await user.click(
      screen.getByRole('button', {
        name: MASKELEME_METIN.gosterAria(GUARDIANS_METIN.duzenle.alanlar.telefon.etiket, 'Ayşe Yılmaz'),
      }),
    );

    expect(await screen.findByText(MASKELEME_METIN.hata, {}, { timeout: 3000 })).toBeInTheDocument();
    expect(screen.queryByText(formatPhoneTR('05551114455'))).not.toBeInTheDocument();
    expect(screen.getByText(maskeleTelefon('05551114455'))).toBeInTheDocument();
  });

  it('çocuklar boş: detay.bosCocuk gösterilir', () => {
    renderSheet({ veli: guardianRow({ cocuklar: [] }) });
    expect(screen.getByText(GUARDIANS_METIN.detay.bosCocuk)).toBeInTheDocument();
  });

  it('çocuk listesi: ad, sınıf, ilişki, YALNIZ TRUE bayrak pilleri + /children/:childId link', () => {
    renderSheet({ veli: guardianRow({ cocuklar: [cocukSabit()] }) });

    const links = screen.getAllByRole('link', { name: 'Elif Demir' });
    expect(links.length).toBeGreaterThan(0);
    for (const link of links) {
      expect(link).toHaveAttribute('href', '/children/child-1');
    }
    expect(screen.getByText('Kelebekler')).toBeInTheDocument();
    expect(screen.getByText(GUARDIANS_METIN.detay.iliski('anne'))).toBeInTheDocument();
    // isPrimary=true, canPickup=true — pilleri GÖRÜNÜR.
    expect(screen.getByText(GUARDIANS_METIN.detay.bayraklar.birincil)).toBeInTheDocument();
    expect(screen.getByText(GUARDIANS_METIN.detay.bayraklar.teslimAlabilir)).toBeInTheDocument();
    // isLegal/isEmergency/receivesNotifications=false — pilleri YOK.
    expect(screen.queryByText(GUARDIANS_METIN.detay.bayraklar.yasalTemsilci)).not.toBeInTheDocument();
    expect(screen.queryByText(GUARDIANS_METIN.detay.bayraklar.acilKisi)).not.toBeInTheDocument();
    expect(screen.queryByText(GUARDIANS_METIN.detay.bayraklar.bildirim)).not.toBeInTheDocument();
  });

  it('bağı kaldır: ConfirmDialog açılır, onay onBagiKaldir(childId) çağırır', async () => {
    const user = userEvent.setup();
    const props = renderSheet({ veli: guardianRow({ cocuklar: [cocukSabit()] }) });

    await user.click(screen.getByRole('button', { name: GUARDIANS_METIN.detay.bagiKaldir }));
    const dialog = screen.getByRole('dialog', { name: GUARDIANS_METIN.bagiKaldirOnay.baslik });
    expect(within(dialog).getByText(GUARDIANS_METIN.bagiKaldirOnay.aciklama('Elif Demir'))).toBeInTheDocument();

    await user.click(within(dialog).getByRole('button', { name: GUARDIANS_METIN.bagiKaldirOnay.onayla }));
    expect(props.onBagiKaldir).toHaveBeenCalledWith('child-1');
  });

  // Y4-9c — davet ve portal durumu kalktı (metinler sözlükten silindiği için sabit dizeyle ölçülür).
  // Eylem satırının doğrudan çocukları yalnız iki düğmedir: arada boş sarmalayıcı kalmaz.
  it('davet eylemi ve portal durumu yok; eylem satırında yalnız "Düzenle" ve "Veli kaydını sil" düğmeleri var', () => {
    renderSheet();
    expect(screen.queryByRole('button', { name: 'Portala davet et' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Daveti yenile' })).not.toBeInTheDocument();
    expect(screen.queryByText(/portal|davet/i)).not.toBeInTheDocument();

    const duzenle = screen.getByRole('button', { name: GUARDIANS_METIN.detay.duzenle });
    const sil = screen.getByRole('button', { name: GUARDIANS_METIN.detay.kvkkSil });
    expect(Array.from(duzenle.parentElement!.children)).toEqual([duzenle, sil]);
  });

  it('KVKK sil: ConfirmDialog açılır, onay onKvkkSil çağırır', async () => {
    const user = userEvent.setup();
    const props = renderSheet();
    await user.click(screen.getByRole('button', { name: GUARDIANS_METIN.detay.kvkkSil }));
    const dialog = screen.getByRole('dialog', { name: GUARDIANS_METIN.kvkkSilOnay.baslik });
    await user.click(within(dialog).getByRole('button', { name: GUARDIANS_METIN.kvkkSilOnay.onayla }));
    expect(props.onKvkkSil).toHaveBeenCalledTimes(1);
  });

  it('düzenle ve çocuk bağla düğmeleri kendi callback\'lerini çağırır', async () => {
    const user = userEvent.setup();
    const props = renderSheet();
    await user.click(screen.getByRole('button', { name: GUARDIANS_METIN.detay.duzenle }));
    expect(props.onDuzenle).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: GUARDIANS_METIN.detay.cocukBagla }));
    expect(props.onCocukBagla).toHaveBeenCalledTimes(1);
  });

  // G68-D-1 F-1 — "Evraklar" bölümünün linki artık "Çocuklar" bölümündeki
  // (`/children/:id`, metin yalnız `cocuk.ad`) linkle AYNI DEĞİL: hedefi
  // `?sekme=evrak` taşır, metni `detay.evrakLink(ad)`.
  it('evraklar bölümü: her çocuk için ?sekme=evrak linki + detay.evrakLink(ad) metni', () => {
    const ikinciCocuk = cocukSabit({ childId: 'child-2', ad: 'Mert Kaya' });
    renderSheet({ veli: guardianRow({ cocuklar: [cocukSabit(), ikinciCocuk] }) });

    const link1 = screen.getByRole('link', { name: GUARDIANS_METIN.detay.evrakLink('Elif Demir') });
    expect(link1).toHaveAttribute('href', '/children/child-1?sekme=evrak');

    const link2 = screen.getByRole('link', { name: GUARDIANS_METIN.detay.evrakLink('Mert Kaya') });
    expect(link2).toHaveAttribute('href', '/children/child-2?sekme=evrak');
  });
});
