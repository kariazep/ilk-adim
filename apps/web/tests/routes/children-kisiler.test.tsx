// apps/web/tests/routes/children-kisiler.test.tsx
// Dalga 3 (sağlık & kayıt) Görev 18 Adım 2 — çocuk detayı "Kişiler" bölümü
// (features/children/components/kisiler-bolumu.tsx). attendance-mazeret.
// test.tsx İLE AYNI odak: bileşenin KENDİ davranışı — dört durum (iskelet/
// hata/boş/dolu) + Kişi Ekle + Düzenle/Kaldır + Onayla
// (doğrudan) + Reddet (ZORUNLU not diyaloğu).
// Bileşen orgId/childId'yi PROP olarak alır (routes/children/
// detail.tsx'in geçtiği İLE AYNı) — full sayfa mount GEREKMEZ (mazeret-
// karti.tsx'in standalone test kalıbının AYNISI, children/detail.tsx'in
// KENDİ dört durumu children-detail.test.tsx'te ZATEN kanıtlı).
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClientProvider } from '@tanstack/react-query';
import { maskeleTelefon } from '@shared/mask';
import type { ChildContact } from '../../src/features/contacts/api';

vi.mock('../../src/features/contacts/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/contacts/api')>();
  return {
    ...actual,
    fetchChildContacts: vi.fn(),
    addChildContact: vi.fn(),
    updateChildContact: vi.fn(),
    deleteChildContact: vi.fn(),
    resolveChildContact: vi.fn(),
  };
});

import {
  fetchChildContacts,
  addChildContact,
  updateChildContact,
  deleteChildContact,
  resolveChildContact,
} from '../../src/features/contacts/api';
import { CONTACTS_METIN } from '../../src/features/contacts/messages';
import { KisilerBolumu } from '../../src/features/children/components/kisiler-bolumu';
import { createQueryClient } from '../../src/lib/query';
import { Toaster } from '../../src/components/ui/toast';

const mockedFetchChildContacts = vi.mocked(fetchChildContacts);
const mockedAddChildContact = vi.mocked(addChildContact);
const mockedUpdateChildContact = vi.mocked(updateChildContact);
const mockedDeleteChildContact = vi.mocked(deleteChildContact);
const mockedResolveChildContact = vi.mocked(resolveChildContact);

function kisi(overrides: Partial<ChildContact> = {}): ChildContact {
  return {
    id: 'contact-1',
    childId: 'child-1',
    name: 'Ayşe Yılmaz',
    relationship: 'Teyze',
    phone: '+90 555 111 2233',
    canPickup: true,
    status: 'approved',
    resolutionNote: null,
    createdAt: '2026-07-30T10:00:00.000Z',
    ...overrides,
  };
}

function renderBolum(queryClient = createQueryClient()) {
  return render(
    <QueryClientProvider client={queryClient}>
      <Toaster />
      <KisilerBolumu orgId="org-1" childId="child-1" />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  vi.resetAllMocks();
  mockedFetchChildContacts.mockResolvedValue([]);
});

describe('KisilerBolumu — dört durum', () => {
  it('yüklenirken iskelet gösterir', async () => {
    mockedFetchChildContacts.mockReturnValue(new Promise(() => {}));
    renderBolum();
    expect(await screen.findByTestId('kisiler-bolumu-iskelet')).toBeInTheDocument();
  });

  it('hata verirse mesaj + "Tekrar dene" gösterir; tıklayınca yeniden dener', async () => {
    // attendance-mazeret.test.tsx'teki AYNI ders: createQueryClient()
    // retry:1 taşır — kalıcı `mockRejectedValue` + uzun timeout.
    mockedFetchChildContacts.mockRejectedValue(new Error('boom'));
    const user = userEvent.setup();
    renderBolum();

    const tekrarDene = await screen.findByRole(
      'button',
      { name: CONTACTS_METIN.hata.tekrarDene },
      { timeout: 3000 },
    );
    mockedFetchChildContacts.mockResolvedValue([]);
    await user.click(tekrarDene);

    await waitFor(() => expect(screen.queryByText(CONTACTS_METIN.hata.baslik)).not.toBeInTheDocument());
  });

  it('hiç kişi yoksa boş durum mesajı gösterir', async () => {
    renderBolum();
    expect(await screen.findByText(CONTACTS_METIN.bolum.bos.baslik)).toBeInTheDocument();
  });

  it('kişiler varsa onaylı/bekleyen/reddedilen bölümleri render eder; G17 devir kuralı #1 (status ekseni) — yalnız approved\'ta Düzenle/Kaldır, yalnız pending\'te Onayla/Reddet, reddedilen\'de HİÇ buton yok', async () => {
    mockedFetchChildContacts.mockResolvedValue([
      kisi({ id: 'c-approved' }),
      kisi({ id: 'c-pending', name: 'Bekleyen Kişi', status: 'pending', canPickup: false }),
      kisi({ id: 'c-rejected', name: 'Reddedilen Kişi', status: 'rejected', canPickup: false }),
    ]);
    renderBolum();

    const onayliBolum = await screen.findByTestId('kisiler-bolumu-onayli');
    const bekleyenBolum = screen.getByTestId('kisiler-bolumu-bekleyen');
    const reddedilenBolum = screen.getByTestId('kisiler-bolumu-reddedilen');
    expect(onayliBolum).toBeInTheDocument();
    expect(bekleyenBolum).toBeInTheDocument();
    expect(reddedilenBolum).toBeInTheDocument();
    expect(screen.getAllByTestId('kisiler-bolumu-satiri')).toHaveLength(3);

    // Durum-makinesi kuralı buton görünürlüğünü
    // KISITLAR (G17 inceleme devri ZORUNLU kural #1 AYNEN): approved satırı
    // Düzenle/Kaldır GÖSTERİR ama Onayla/Reddet GÖSTERMEZ.
    expect(within(onayliBolum).getByRole('button', { name: CONTACTS_METIN.bolum.duzenleButonu })).toBeInTheDocument();
    expect(within(onayliBolum).getByRole('button', { name: CONTACTS_METIN.bolum.silButonu })).toBeInTheDocument();
    expect(within(onayliBolum).queryByRole('button', { name: CONTACTS_METIN.bolum.onayla })).not.toBeInTheDocument();
    expect(within(onayliBolum).queryByRole('button', { name: CONTACTS_METIN.bolum.reddet })).not.toBeInTheDocument();

    // pending satırı Onayla/Reddet GÖSTERİR ama Düzenle/Kaldır GÖSTERMEZ
    // (önce resolve edilmeli — brief AYNEN "pending satırda düzenle/sil
    // butonu GÖSTERME").
    expect(within(bekleyenBolum).getByRole('button', { name: CONTACTS_METIN.bolum.onayla })).toBeInTheDocument();
    expect(within(bekleyenBolum).getByRole('button', { name: CONTACTS_METIN.bolum.reddet })).toBeInTheDocument();
    expect(within(bekleyenBolum).queryByRole('button', { name: CONTACTS_METIN.bolum.duzenleButonu })).not.toBeInTheDocument();
    expect(within(bekleyenBolum).queryByRole('button', { name: CONTACTS_METIN.bolum.silButonu })).not.toBeInTheDocument();

    // rejected satırı terminal durum — HİÇBİR aksiyon butonu yok.
    expect(within(reddedilenBolum).queryByRole('button')).not.toBeInTheDocument();
  });
});

// G26 Bölüm 2 Görev S4 (d, bulgu #17) — reddedilen kayıt TERMİNAL: telefon
// düz MASKELİ metin (reveal YOK). approved/pending DEĞİŞMEDİ (tam telefon).
describe('KisilerBolumu — reddedilen kişi telefonu maskeleme (G26 S4d)', () => {
  it('rejected satırda telefon MASKELİ (ham numara DOM\'da yok); approved/pending satırda TAM telefon görünür', async () => {
    mockedFetchChildContacts.mockResolvedValue([
      kisi({ id: 'c-approved', phone: '+90 555 111 2233' }),
      kisi({ id: 'c-pending', name: 'Bekleyen Kişi', status: 'pending', canPickup: false, phone: '+90 555 111 2233' }),
      kisi({ id: 'c-rejected', name: 'Reddedilen Kişi', status: 'rejected', canPickup: false, phone: '+90 555 111 2233' }),
    ]);
    renderBolum();

    const onayliBolum = await screen.findByTestId('kisiler-bolumu-onayli');
    const bekleyenBolum = screen.getByTestId('kisiler-bolumu-bekleyen');
    const reddedilenBolum = screen.getByTestId('kisiler-bolumu-reddedilen');

    // approved/pending — tam telefon DEĞİŞMEDİ.
    expect(within(onayliBolum).getByText('+90 555 111 2233')).toBeInTheDocument();
    expect(within(bekleyenBolum).getByText('+90 555 111 2233')).toBeInTheDocument();

    // rejected — düz maskeli metin, ham numara reddedilen bölümde YOK.
    const maskeliMetin = maskeleTelefon('+90 555 111 2233');
    expect(within(reddedilenBolum).getByText(maskeliMetin)).toBeInTheDocument();
    expect(within(reddedilenBolum).queryByText('+90 555 111 2233')).not.toBeInTheDocument();
    // rejected satırı HİÇ buton taşımaz (terminal durum, G17 devir kuralı) —
    // maskeleme bir reveal EKLEMEDİ.
    expect(within(reddedilenBolum).queryByRole('button')).not.toBeInTheDocument();
  });
});

describe('KisilerBolumu — Kişi Ekle', () => {
  it('form doldurup Kaydet\'e basınca addChildContact doğru payload ile çağrılır; başarı toast + diyalog kapanır', async () => {
    mockedAddChildContact.mockResolvedValue('contact-new');
    const user = userEvent.setup();
    renderBolum();

    await user.click(await screen.findByRole('button', { name: CONTACTS_METIN.bolum.ekleButonu }));
    const dialog = await screen.findByRole('dialog');

    await user.type(within(dialog).getByLabelText(CONTACTS_METIN.alanlar.name.etiket, { exact: false }), 'Mehmet Kaya');
    await user.type(
      within(dialog).getByLabelText(CONTACTS_METIN.alanlar.relationship.etiket, { exact: false }),
      'Amca',
    );
    await user.type(
      within(dialog).getByLabelText(CONTACTS_METIN.alanlar.phone.etiket, { exact: false }),
      '+90 555 222 3344',
    );
    await user.click(within(dialog).getByRole('button', { name: CONTACTS_METIN.bolum.ekleButonu }));

    await waitFor(() =>
      expect(mockedAddChildContact).toHaveBeenCalledWith({
        organizationId: 'org-1',
        childId: 'child-1',
        name: 'Mehmet Kaya',
        relationship: 'Amca',
        phone: '+90 555 222 3344',
        canPickup: false,
      }),
    );
    await screen.findByText(CONTACTS_METIN.bolum.ekleBasari);
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });
});

describe('KisilerBolumu — Düzenle/Kaldır (yalnız approved)', () => {
  it('Düzenle → dialog mevcut değerlerle önceden doldurulur; Kaydet → updateChildContact çağrılır', async () => {
    mockedFetchChildContacts.mockResolvedValue([kisi()]);
    mockedUpdateChildContact.mockResolvedValue(undefined);
    const user = userEvent.setup();
    renderBolum();

    await user.click(await screen.findByRole('button', { name: CONTACTS_METIN.bolum.duzenleButonu }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByDisplayValue('Ayşe Yılmaz')).toBeInTheDocument();
    expect(within(dialog).getByDisplayValue('Teyze')).toBeInTheDocument();

    await user.click(within(dialog).getByRole('button', { name: CONTACTS_METIN.bolum.kaydet }));

    await waitFor(() =>
      expect(mockedUpdateChildContact).toHaveBeenCalledWith({
        organizationId: 'org-1',
        contactId: 'contact-1',
        childId: 'child-1',
        name: 'Ayşe Yılmaz',
        relationship: 'Teyze',
        phone: '+90 555 111 2233',
        canPickup: true,
      }),
    );
    await screen.findByText(CONTACTS_METIN.bolum.duzenleBasari);
  });

  it('Kaldır → onay diyaloğu açılır; onaylayınca deleteChildContact çağrılır', async () => {
    mockedFetchChildContacts.mockResolvedValue([kisi()]);
    mockedDeleteChildContact.mockResolvedValue(undefined);
    const user = userEvent.setup();
    renderBolum();

    await user.click(await screen.findByRole('button', { name: CONTACTS_METIN.bolum.silButonu }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: CONTACTS_METIN.bolum.silOnay.onayla }));

    await waitFor(() => expect(mockedDeleteChildContact).toHaveBeenCalledWith('org-1', 'contact-1'));
    await screen.findByText(CONTACTS_METIN.bolum.silOnay.basari);
  });
});

describe('KisilerBolumu — Onayla', () => {
  it('Onayla → resolveChildContact(approve:true, note:null) doğrudan çağrılır (diyalog AÇILMAZ) + başarı toast + invalidate', async () => {
    mockedFetchChildContacts.mockResolvedValue([kisi({ status: 'pending', canPickup: false })]);
    mockedResolveChildContact.mockResolvedValue(undefined);
    const user = userEvent.setup();
    const queryClient = createQueryClient();
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');
    renderBolum(queryClient);

    await screen.findByText('Ayşe Yılmaz');
    await user.click(screen.getByRole('button', { name: CONTACTS_METIN.bolum.onayla }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    await waitFor(() =>
      expect(mockedResolveChildContact).toHaveBeenCalledWith({
        organizationId: 'org-1',
        contactId: 'contact-1',
        approve: true,
        note: null,
      }),
    );
    await screen.findByText(CONTACTS_METIN.bolum.basari.onaylandi);

    // Görev 18 orkestratör devir notu AYNEN: "invalidate contactKeys ailesi"
    // — prefix'le tek çağrıda tazelenir (bekleyen-mazeretler.tsx'teki AYNI
    // ham-dizi kalıbı).
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['org', 'org-1', 'contacts'] });
  });

  // FİX TURU (Dalga 3 final inceleme, (b)-kategorisi bulgu): gecersiz_durum
  // = kayıt başka bir pencerede zaten çözülmüş (yarış) — hata metni "liste
  // güncellendi" DİYOR, bu yüzden liste GERÇEKTEN invalidate edilmeli
  // (attendance-mazeret.test.tsx'teki AYNI invalidateSpy kalıbı).
  it('resolveChildContact gecersiz_durum hatası verirse dürüst mesaj gösterir VE liste invalidate edilir', async () => {
    mockedFetchChildContacts.mockResolvedValue([kisi({ status: 'pending', canPickup: false })]);
    mockedResolveChildContact.mockRejectedValue(new Error('gecersiz_durum'));
    const user = userEvent.setup();
    const queryClient = createQueryClient();
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');
    renderBolum(queryClient);

    await screen.findByText('Ayşe Yılmaz');
    await user.click(screen.getByRole('button', { name: CONTACTS_METIN.bolum.onayla }));

    await screen.findByText(CONTACTS_METIN.hatalar.gecersiz_durum);
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['org', 'org-1', 'contacts'] });
  });

  it("resolveChildContact yetkisiz hatası verirse liste invalidate EDİLMEZ (yalnız gecersiz_durum'a özgü)", async () => {
    mockedFetchChildContacts.mockResolvedValue([kisi({ status: 'pending', canPickup: false })]);
    mockedResolveChildContact.mockRejectedValue(new Error('yetkisiz'));
    const user = userEvent.setup();
    const queryClient = createQueryClient();
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');
    renderBolum(queryClient);

    await screen.findByText('Ayşe Yılmaz');
    await user.click(screen.getByRole('button', { name: CONTACTS_METIN.bolum.onayla }));

    await screen.findByText(CONTACTS_METIN.hatalar.yetkisiz);
    expect(invalidateSpy).not.toHaveBeenCalledWith({ queryKey: ['org', 'org-1', 'contacts'] });
  });
});

describe('KisilerBolumu — Reddet (zorunlu not)', () => {
  it('Reddet → diyalog açılır, not BOŞKEN onay butonu disabled', async () => {
    mockedFetchChildContacts.mockResolvedValue([kisi({ status: 'pending', canPickup: false })]);
    const user = userEvent.setup();
    renderBolum();

    await screen.findByText('Ayşe Yılmaz');
    await user.click(screen.getByRole('button', { name: CONTACTS_METIN.bolum.reddet }));

    const dialog = await screen.findByRole('dialog');
    expect(
      within(dialog).getByRole('button', { name: CONTACTS_METIN.bolum.redDialog.onaylaButonu }),
    ).toBeDisabled();
  });

  it('Reddet → not yazılınca resolveChildContact(approve:false, not) çağrılır + başarı toast + invalidate', async () => {
    mockedFetchChildContacts.mockResolvedValue([kisi({ status: 'pending', canPickup: false })]);
    mockedResolveChildContact.mockResolvedValue(undefined);
    const user = userEvent.setup();
    const queryClient = createQueryClient();
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');
    renderBolum(queryClient);

    await screen.findByText('Ayşe Yılmaz');
    await user.click(screen.getByRole('button', { name: CONTACTS_METIN.bolum.reddet }));

    const dialog = await screen.findByRole('dialog');
    await user.type(
      within(dialog).getByLabelText(CONTACTS_METIN.bolum.redDialog.notEtiketi, { exact: false }),
      'Kimlik doğrulanamadı.',
    );
    await user.click(within(dialog).getByRole('button', { name: CONTACTS_METIN.bolum.redDialog.onaylaButonu }));

    await waitFor(() =>
      expect(mockedResolveChildContact).toHaveBeenCalledWith({
        organizationId: 'org-1',
        contactId: 'contact-1',
        approve: false,
        note: 'Kimlik doğrulanamadı.',
      }),
    );
    await screen.findByText(CONTACTS_METIN.bolum.basari.reddedildi);
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['org', 'org-1', 'contacts'] });
  });

  it('İptal → resolveChildContact ÇAĞRILMAZ, diyalog kapanır', async () => {
    mockedFetchChildContacts.mockResolvedValue([kisi({ status: 'pending', canPickup: false })]);
    const user = userEvent.setup();
    renderBolum();

    await screen.findByText('Ayşe Yılmaz');
    await user.click(screen.getByRole('button', { name: CONTACTS_METIN.bolum.reddet }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: CONTACTS_METIN.bolum.iptal }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(mockedResolveChildContact).not.toHaveBeenCalled();
  });
});
