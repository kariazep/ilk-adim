// apps/web/tests/features/guardians/kisi-listesi.test.tsx — G68-C1 Görev 1
// (Sonnet-A). `KisiListesi` SAF bir bileşendir (üç dialogun state'i İÇİNDE
// yaşar, mutasyon/hook YOK) — provider gerekmez. Kalıp: veli-listesi.test.tsx
// İLE AYNI (Radix Select/Dialog jsdom polyfill bloğu dahil).
//
// G80 K8 (Sonnet-B) — telefon hücresi artık `MaskeliDeger` üzerinden
// (`log_pii_view` DEFINER RPC'si, entity 'child' + field 'contact_phone')
// gösterilir; `veli-listesi.test.tsx`teki AYNI `lib/supabase` mock kalıbı.
import { describe, it, expect, vi } from 'vitest';
import { render, screen, within, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { formatPhoneTR } from '@shared/children-sabitler';
import { maskeleTelefon } from '@shared/mask';

vi.mock('../../../src/lib/supabase', () => ({ supabase: { rpc: vi.fn() } }));

import { supabase } from '../../../src/lib/supabase';
import { KisiListesi, type KisiListesiProps } from '../../../src/features/guardians/components/kisi-listesi';
import { GUARDIANS_METIN } from '../../../src/features/guardians/messages';
import { CONTACTS_METIN } from '../../../src/features/contacts/messages';
import { MASKELEME_METIN } from '../../../src/features/privacy/reveal-messages';
import { Toaster } from '../../../src/components/ui/toast';
import type { ContactFilters, ContactRow } from '../../../src/features/guardians/api';

const mockedRpc = vi.mocked(supabase.rpc);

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

function bosSuzgec(overrides: Partial<ContactFilters> = {}): ContactFilters {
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

function baseProps(overrides: Partial<KisiListesiProps> = {}): KisiListesiProps {
  return {
    satirlar: [kisi()],
    yukleniyor: false,
    hata: false,
    onTekrarDene: vi.fn(),
    suzgecler: bosSuzgec(),
    onSuzgec: vi.fn(),
    dahaVar: false,
    dahaFazlaYukleniyor: false,
    onDahaFazla: vi.fn(),
    onOnayla: vi.fn(),
    // G68-C2 Opus bulgusu (1) — bileşen artık dönüş değerinin `.then()`ini
    // çağırır (kisi-listesi.tsx); Promise DÖNMEYEN bir mock burada TypeError
    // fırlatır (undefined.then).
    onReddet: vi.fn().mockResolvedValue(undefined),
    onGuncelle: vi.fn().mockResolvedValue(undefined),
    onSil: vi.fn().mockResolvedValue(undefined),
    islemde: false,
    orgId: 'org-1',
    ...overrides,
  };
}

describe('KisiListesi', () => {
  it('1) pending satırda Onayla + Reddet VAR, Düzenle/Sil YOK; Onayla → onOnayla(row)', async () => {
    const user = userEvent.setup();
    const onOnayla = vi.fn();
    const bekleyen = kisi({ status: 'pending' });
    render(<KisiListesi {...baseProps({ satirlar: [bekleyen], onOnayla })} />);
    const satir = screen.getByRole('row', { name: new RegExp(bekleyen.name) });
    expect(within(satir).getByRole('button', { name: G.kisiler.onayla })).toBeInTheDocument();
    expect(within(satir).getByRole('button', { name: G.kisiler.reddet })).toBeInTheDocument();
    expect(within(satir).queryByRole('button', { name: G.kisiler.duzenle })).not.toBeInTheDocument();
    expect(within(satir).queryByRole('button', { name: G.kisiler.sil })).not.toBeInTheDocument();
    await user.click(within(satir).getByRole('button', { name: G.kisiler.onayla }));
    expect(onOnayla).toHaveBeenCalledWith(bekleyen);
  });

  // G93-B-2 C2 — eylem hiyerarşisi: Onayla artık primary (variant kaldırıldı,
  // bg-natural-sage), Reddet BİLİNÇLİ ghost KALIR (plan listesinde yok).
  it('1b) Onayla düğmesi primary (bg-natural-sage) sınıfı taşır', () => {
    const bekleyen = kisi({ status: 'pending' });
    render(<KisiListesi {...baseProps({ satirlar: [bekleyen] })} />);
    const satir = screen.getByRole('row', { name: new RegExp(bekleyen.name) });
    expect(within(satir).getByRole('button', { name: G.kisiler.onayla }).className).toContain('bg-natural-sage');
  });

  it('2) approved satırda Düzenle + Sil VAR, Onayla/Reddet YOK', () => {
    const onayli = kisi({ status: 'approved' });
    render(<KisiListesi {...baseProps({ satirlar: [onayli] })} />);
    const satir = screen.getByRole('row', { name: new RegExp(onayli.name) });
    expect(within(satir).getByRole('button', { name: G.kisiler.duzenle })).toBeInTheDocument();
    expect(within(satir).getByRole('button', { name: G.kisiler.sil })).toBeInTheDocument();
    expect(within(satir).queryByRole('button', { name: G.kisiler.onayla })).not.toBeInTheDocument();
    expect(within(satir).queryByRole('button', { name: G.kisiler.reddet })).not.toBeInTheDocument();
  });

  it('3) rejected satırda kisiler.islemYok metni, İşlem sütununda HİÇBİR eylem butonu YOK', () => {
    const reddedilen = kisi({ status: 'rejected' });
    render(<KisiListesi {...baseProps({ satirlar: [reddedilen] })} />);
    const satir = screen.getByRole('row', { name: new RegExp(reddedilen.name) });
    expect(within(satir).getByText(G.kisiler.islemYok)).toBeInTheDocument();
    // G80 K8 — satır artık telefon sütununda DAİMA bir "Göster" reveal düğmesi
    // taşır (durum makinesinden BAĞIMSIZ); bu test yalnız SON ("İşlem") hücreyi
    // ölçer — onayla/reddet/duzenle/sil eylem düğmelerinin YOKLUĞUNU kanıtlar.
    const hucreler = within(satir).getAllByRole('cell');
    const islemHucresi = hucreler[hucreler.length - 1]!;
    expect(within(islemHucresi).queryByRole('button')).not.toBeInTheDocument();
  });

  it('4) Reddet → ret dialogu açılır; boş notla gönder → notZorunlu hatası ve onReddet ÇAĞRILMAZ; not yazıp gönder → onReddet(row, not)', async () => {
    const user = userEvent.setup();
    const onReddet = vi.fn().mockResolvedValue(undefined);
    const bekleyen = kisi({ status: 'pending', name: 'Mehmet Öz' });
    render(<KisiListesi {...baseProps({ satirlar: [bekleyen], onReddet })} />);
    const satir = screen.getByRole('row', { name: new RegExp(bekleyen.name) });
    await user.click(within(satir).getByRole('button', { name: G.kisiler.reddet }));

    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText(CONTACTS_METIN.bolum.redDialog.aciklama)).toBeInTheDocument();
    expect(within(dialog).getByText(bekleyen.name)).toBeInTheDocument();

    await user.click(within(dialog).getByRole('button', { name: G.kisiler.retDialog.gonder }));
    expect(within(dialog).getByText(G.kisiler.retDialog.notZorunlu)).toBeInTheDocument();
    expect(onReddet).not.toHaveBeenCalled();

    await user.type(within(dialog).getByLabelText(G.kisiler.retDialog.notEtiket, { exact: false }), 'Yanlış kişi');
    await user.click(within(dialog).getByRole('button', { name: G.kisiler.retDialog.gonder }));
    expect(onReddet).toHaveBeenCalledWith(bekleyen, 'Yanlış kişi');
  });

  it('5) Düzenle → dialog kişinin değerleriyle prefill, kaydet → onGuncelle çağrılır', async () => {
    const user = userEvent.setup();
    const onGuncelle = vi.fn().mockResolvedValue(undefined);
    const onayli = kisi({ status: 'approved', id: 'c-42', childId: 'child-7', name: 'Fatma Demir', relationship: 'Hala', phone: '05551112233', canPickup: false });
    render(<KisiListesi {...baseProps({ satirlar: [onayli], onGuncelle, orgId: 'org-7' })} />);
    const satir = screen.getByRole('row', { name: new RegExp(onayli.name) });
    await user.click(within(satir).getByRole('button', { name: G.kisiler.duzenle }));

    const dialog = await screen.findByRole('dialog', { name: CONTACTS_METIN.bolum.duzenleBasligi });
    expect(within(dialog).getByLabelText('Ad Soyad', { exact: false })).toHaveValue('Fatma Demir');
    expect(within(dialog).getByLabelText('Yakınlık', { exact: false })).toHaveValue('Hala');
    expect(within(dialog).getByLabelText('Telefon', { exact: false })).toHaveValue('05551112233');
    expect(
      within(dialog).getByRole('checkbox', { name: CONTACTS_METIN.alanlar.canPickup.etiket }),
    ).not.toBeChecked();

    await user.click(within(dialog).getByRole('button', { name: G.duzenle.kaydet }));
    await waitFor(() =>
      expect(onGuncelle).toHaveBeenCalledWith({
        organizationId: 'org-7',
        contactId: 'c-42',
        childId: 'child-7',
        name: 'Fatma Demir',
        relationship: 'Hala',
        phone: '05551112233',
        canPickup: false,
      }),
    );
  });

  it('6) Sil → ConfirmDialog, onayla → onSil(row)', async () => {
    const user = userEvent.setup();
    const onSil = vi.fn().mockResolvedValue(undefined);
    const onayli = kisi({ status: 'approved', name: 'Can Aydın' });
    render(<KisiListesi {...baseProps({ satirlar: [onayli], onSil })} />);
    const satir = screen.getByRole('row', { name: new RegExp(onayli.name) });
    await user.click(within(satir).getByRole('button', { name: G.kisiler.sil }));

    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText(G.kisiler.silOnay.baslik)).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: G.kisiler.silOnay.onayla }));
    expect(onSil).toHaveBeenCalledWith(onayli);
  });

  it('7) talepEden sütunu kisiler.talepEden.veli / .personel etiketlerini gösterir', () => {
    render(
      <KisiListesi
        {...baseProps({
          satirlar: [kisi({ id: 'c1', name: 'Veli Talepli', talepEden: 'veli' }), kisi({ id: 'c2', name: 'Personel Talepli', talepEden: 'personel' })],
        })}
      />,
    );
    const satirVeli = screen.getByRole('row', { name: /Veli Talepli/ });
    const satirPersonel = screen.getByRole('row', { name: /Personel Talepli/ });
    expect(within(satirVeli).getByText(G.kisiler.talepEden.veli)).toBeInTheDocument();
    expect(within(satirPersonel).getByText(G.kisiler.talepEden.personel)).toBeInTheDocument();
  });

  // G80 K8 — telefon varsayılan MASKELİ (routes/children/index.tsx'teki birincil veli telefonu `MaskeliDeger`
  // deseni AYNEN); ham/formatlı tam değer reveal ÖNCESİ DOM'da YOK.
  it('7b) telefon varsayılan MASKELİ gösterilir, formatlı tam değer ilk render\'da DOM\'da yok', () => {
    const bekleyen = kisi({ phone: '05551114455' });
    render(<KisiListesi {...baseProps({ satirlar: [bekleyen] })} />);
    const satir = screen.getByRole('row', { name: new RegExp(bekleyen.name) });
    expect(within(satir).getByText(maskeleTelefon('05551114455'))).toBeInTheDocument();
    expect(within(satir).queryByText(formatPhoneTR('05551114455'))).not.toBeInTheDocument();
  });

  // G80 K8 — "Göster" → log_pii_view('child','contact_phone') çocuğun
  // kimliğiyle (row.childId) çağrılır + formatPhoneTR biçimli tam değer görünür.
  it('7c) telefon "Göster" → log_pii_view(child,contact_phone) çağrılır + tam numara görünür', async () => {
    mockedRpc.mockResolvedValue({ data: null, error: null } as never);
    const user = userEvent.setup();
    const bekleyen = kisi({ id: 'c-9', childId: 'child-9', name: 'Elif Su', phone: '05551114455' });
    render(<KisiListesi {...baseProps({ satirlar: [bekleyen], orgId: 'org-9' })} />);
    const satir = screen.getByRole('row', { name: new RegExp(bekleyen.name) });

    await user.click(
      within(satir).getByRole('button', {
        name: MASKELEME_METIN.gosterAria(GUARDIANS_METIN.duzenle.alanlar.telefon.etiket, 'Elif Su'),
      }),
    );

    await waitFor(() =>
      expect(mockedRpc).toHaveBeenCalledWith('log_pii_view', {
        p_org: 'org-9',
        p_entity_type: 'child',
        p_entity_id: 'child-9',
        p_field: 'contact_phone',
      }),
    );
    expect(await within(satir).findByText(formatPhoneTR('05551114455'))).toBeInTheDocument();
  });

  // G80 K8 — fail-closed: rpc reddedilirse tam telefon DOM'a GİRMEZ, maskeli
  // kalır, MASKELEME_METIN.hata toast'ı görünür.
  it('7d) log_pii_view reddedilirse telefon MASKELİ kalır ve hata toast\'ı görünür', async () => {
    mockedRpc.mockResolvedValue({ data: null, error: { message: 'yetkisiz' } } as never);
    const user = userEvent.setup();
    const bekleyen = kisi({ name: 'Deniz Ak', phone: '05551114455' });
    render(
      <>
        <Toaster />
        <KisiListesi {...baseProps({ satirlar: [bekleyen] })} />
      </>,
    );
    const satir = screen.getByRole('row', { name: new RegExp(bekleyen.name) });

    await user.click(
      within(satir).getByRole('button', {
        name: MASKELEME_METIN.gosterAria(GUARDIANS_METIN.duzenle.alanlar.telefon.etiket, 'Deniz Ak'),
      }),
    );

    expect(await screen.findByText(MASKELEME_METIN.hata, {}, { timeout: 3000 })).toBeInTheDocument();
    expect(within(satir).queryByText(formatPhoneTR('05551114455'))).not.toBeInTheDocument();
    expect(within(satir).getByText(maskeleTelefon('05551114455'))).toBeInTheDocument();
  });

  it('8a) boş liste + süzgeç aktif → kisiler.bos; boş + süzgeç kapalı → bosDurum.kisiYok', () => {
    const { rerender } = render(<KisiListesi {...baseProps({ satirlar: [], suzgecler: bosSuzgec({ status: 'approved' }) })} />);
    expect(screen.getByText(G.kisiler.bos)).toBeInTheDocument();

    rerender(<KisiListesi {...baseProps({ satirlar: [], suzgecler: bosSuzgec() })} />);
    expect(screen.getByText(G.bosDurum.kisiYok)).toBeInTheDocument();
  });

  it('8b) hata=true iken hataDurumu metni + Tekrar dene tıklaması onTekrarDene çağırır', async () => {
    const user = userEvent.setup();
    const onTekrarDene = vi.fn();
    render(<KisiListesi {...baseProps({ hata: true, onTekrarDene })} />);
    expect(screen.getByText(G.hataDurumu.baslik)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: G.hataDurumu.tekrarDene }));
    expect(onTekrarDene).toHaveBeenCalledTimes(1);
  });

  // G68-C2 Opus bulgusu (1) — ret dialogu artık mutasyon Promise'inin
  // sonucunu bekler: reddedilince AÇIK kalır (not korunur), çözülünce KAPANIR.
  it('9) onReddet reddedilen Promise döndürürse ret dialogu AÇIK kalır ve not korunur', async () => {
    const user = userEvent.setup();
    const onReddet = vi.fn().mockRejectedValue(new Error('ağ hatası'));
    const bekleyen = kisi({ status: 'pending', name: 'Ayşe Er' });
    render(<KisiListesi {...baseProps({ satirlar: [bekleyen], onReddet })} />);
    const satir = screen.getByRole('row', { name: new RegExp(bekleyen.name) });
    await user.click(within(satir).getByRole('button', { name: G.kisiler.reddet }));

    const dialog = await screen.findByRole('dialog');
    await user.type(within(dialog).getByLabelText(G.kisiler.retDialog.notEtiket, { exact: false }), 'Sebep var');
    await user.click(within(dialog).getByRole('button', { name: G.kisiler.retDialog.gonder }));

    await waitFor(() => expect(onReddet).toHaveBeenCalledWith(bekleyen, 'Sebep var'));
    // Dialog HÂLÂ açık, not kaybolmadı.
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(
      within(screen.getByRole('dialog')).getByLabelText(G.kisiler.retDialog.notEtiket, { exact: false }),
    ).toHaveValue('Sebep var');
  });

  it('10) onReddet çözülen Promise döndürünce ret dialogu KAPANIR', async () => {
    const user = userEvent.setup();
    const onReddet = vi.fn().mockResolvedValue(undefined);
    const bekleyen = kisi({ status: 'pending', name: 'Cem Yıldız' });
    render(<KisiListesi {...baseProps({ satirlar: [bekleyen], onReddet })} />);
    const satir = screen.getByRole('row', { name: new RegExp(bekleyen.name) });
    await user.click(within(satir).getByRole('button', { name: G.kisiler.reddet }));

    const dialog = await screen.findByRole('dialog');
    await user.type(within(dialog).getByLabelText(G.kisiler.retDialog.notEtiket, { exact: false }), 'Tamamdır');
    await user.click(within(dialog).getByRole('button', { name: G.kisiler.retDialog.gonder }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  // G68-D-1 F-6 (Sonnet-B, görsel tur) — arama alanının etiketi/placeholder'ı
  // `kisiler.aramaPlaceholder` ('Ad ya da telefon ara'); üstteki genel
  // `arama.placeholder` ('… e-posta ara') bu sekmede artık KULLANILMAZ (bu
  // sekme yalnız ad + telefonda arar).
  it('11) süzgeç şeridinde kisiler.aramaPlaceholder etiketli arama alanı var, yazınca onSuzgec({ search }) çağrılır', async () => {
    const user = userEvent.setup();
    const onSuzgec = vi.fn();
    render(<KisiListesi {...baseProps({ onSuzgec })} />);
    const arama = screen.getByLabelText(G.kisiler.aramaPlaceholder, { exact: false });
    await user.type(arama, 'a');
    expect(onSuzgec).toHaveBeenCalledWith({ search: 'a' });
  });
});
