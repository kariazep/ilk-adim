// apps/web/tests/routes/daily-flow.test.tsx
// Y4-6 (F1) — /daily-flow (Günlük Akış) sayfası. Öğretmen Odası'nın "Günlük Akış" sekmesi kendi
// sayfasına taşındı; eski sekme testinin (teacher-portal-gunluk-akis.test.tsx, Y4-6'da silindi)
// BÜTÜN senaryoları burada yeni sayfa çizilerek koşar.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, within, waitFor, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider } from 'react-router';
import type { OrganizationContextValue, Membership } from '../../src/hooks/use-organization';
import type {
  BultenSinifRow,
  BulletinSettingsRow,
  BultenSinifCocukRow,
  BulletinRow,
  BultenFotograflariResult,
} from '../../src/features/bulletins/api';

vi.mock('../../src/hooks/use-organization', () => ({ useOrganization: vi.fn() }));
vi.mock('../../src/features/bulletins/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/bulletins/api')>();
  return {
    ...actual,
    fetchBultenSiniflari: vi.fn(),
    fetchBulletinSettings: vi.fn(),
    fetchBulletinByDate: vi.fn(),
    fetchBultenSinifCocuklari: vi.fn(),
    fetchBulletinChildNotes: vi.fn(),
    saveBulletin: vi.fn(),
    publishBulletin: vi.fn(),
    deleteBulletin: vi.fn(),
    fetchMissingPhotoConsents: vi.fn(),
    useBultenFotograflari: vi.fn(),
    yukleBultenFotografi: vi.fn(),
    silBultenFotografi: vi.fn(),
    indirBultenFotografi: vi.fn(),
  };
});

import { useOrganization } from '../../src/hooks/use-organization';
import {
  bulletinKeys,
  fetchBultenSiniflari,
  fetchBulletinSettings,
  fetchBulletinByDate,
  fetchBultenSinifCocuklari,
  fetchBulletinChildNotes,
  saveBulletin,
  publishBulletin,
  deleteBulletin,
  fetchMissingPhotoConsents,
  useBultenFotograflari,
  yukleBultenFotografi,
  silBultenFotografi,
} from '../../src/features/bulletins/api';
import { createQueryClient } from '../../src/lib/query';
import { Toaster } from '../../src/components/ui/toast';
import { BULTEN_METIN, BULTEN_DURUM_METIN, GUNCELLENDI_METIN, rizaEksikUyarisi } from '../../src/features/bulletins/messages';
import DailyFlowPage from '../../src/routes/daily-flow';

const mockedUseOrganization = vi.mocked(useOrganization);
const mockedFetchBultenSiniflari = vi.mocked(fetchBultenSiniflari);
const mockedFetchBulletinSettings = vi.mocked(fetchBulletinSettings);
const mockedFetchBulletinByDate = vi.mocked(fetchBulletinByDate);
const mockedFetchBultenSinifCocuklari = vi.mocked(fetchBultenSinifCocuklari);
const mockedFetchBulletinChildNotes = vi.mocked(fetchBulletinChildNotes);
const mockedSaveBulletin = vi.mocked(saveBulletin);
const mockedPublishBulletin = vi.mocked(publishBulletin);
const mockedDeleteBulletin = vi.mocked(deleteBulletin);
const mockedFetchMissingPhotoConsents = vi.mocked(fetchMissingPhotoConsents);
const mockedUseBultenFotograflari = vi.mocked(useBultenFotograflari);
const mockedYukleBultenFotografi = vi.mocked(yukleBultenFotografi);
const mockedSilBultenFotografi = vi.mocked(silBultenFotografi);

function membership(role: Membership['role']): Membership {
  return {
    organizationId: 'org-1',
    role,
    organization: { id: 'org-1', name: 'Papatya Anaokulu', logoUrl: null },
  };
}

function orgValue(partial: Partial<OrganizationContextValue> = {}): OrganizationContextValue {
  const m = membership('owner');
  return {
    status: 'ready',
    memberships: [m],
    organization: m,
    setActiveOrganization: vi.fn(),
    refetch: vi.fn(),
    ...partial,
  };
}

/** Rolü etkin kılar: organizasyon bağlamı o rolden çözülür. */
function rolAyarla(role: Membership['role']) {
  mockedUseOrganization.mockReturnValue(orgValue({ organization: membership(role), memberships: [membership(role)] }));
}

// zod (`bultenSchema`) sınıf/bülten/öğrenci id'lerini UUID_BICIM_REGEX ile
// doğrular ('cls-1' gibi kısa id'ler formu SESSİZCE geçersiz kılar — form
// submit edilmez, saveBulletin hiç ÇAĞRILMAZ) — bu yüzden test fixture'ları
// gerçekçi (gevşek 8-4-4-4-12 hex) UUID biçimi kullanır.
const CLS_ID = '11111111-1111-1111-1111-111111111111';
const CHILD_ID = '22222222-2222-2222-2222-222222222222';
const CHILD_ID_2 = '22222222-2222-2222-2222-222222222223';
const BULTEN_ID = '33333333-3333-3333-3333-333333333333';
const BULTEN_DUN_ID = '33333333-3333-3333-3333-333333333334';
const LOC_ID = '44444444-4444-4444-4444-444444444444';
const USER_ID = '55555555-5555-5555-5555-555555555555';

function sinif(overrides: Partial<BultenSinifRow> = {}): BultenSinifRow {
  return { id: CLS_ID, name: 'Kelebekler', ...overrides };
}

function ayar(overrides: Partial<BulletinSettingsRow> = {}): BulletinSettingsRow {
  return {
    bolumEtkinlikler: true,
    bolumBeslenme: true,
    bolumUyku: true,
    bolumRuhHali: true,
    bolumYarinNotlari: true,
    bolumFotograflar: true,
    ...overrides,
  };
}

function cocuk(overrides: Partial<BultenSinifCocukRow> = {}): BultenSinifCocukRow {
  return { id: CHILD_ID, firstName: 'Ayşe', lastName: 'Yılmaz', ...overrides };
}

function bulten(overrides: Partial<BulletinRow> = {}): BulletinRow {
  return {
    id: BULTEN_ID,
    classId: CLS_ID,
    locationId: LOC_ID,
    bulletinDate: '2026-08-06',
    status: 'draft',
    title: 'Bugünkü akış',
    content: {},
    publishedAt: null,
    createdAt: '2026-08-06T06:00:00.000Z',
    updatedAt: '2026-08-06T06:00:00.000Z',
    ...overrides,
  };
}

function fotoSonuc(overrides: Partial<BultenFotograflariResult> = {}): BultenFotograflariResult {
  return { items: [], isPending: false, isError: false, refetch: vi.fn(), ...overrides };
}

function renderPage(queryClient = createQueryClient()) {
  const router = createMemoryRouter([{ path: '/daily-flow', element: <DailyFlowPage /> }], {
    initialEntries: ['/daily-flow'],
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <Toaster />
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  vi.resetAllMocks();
  // "Bugün" Europe/Istanbul'a çıpalı hesaplanır — 12:00 UTC = 15:00 İstanbul,
  // gün sınırından güvenli uzaklıkta.
  vi.setSystemTime(new Date('2026-08-06T12:00:00.000Z'));
  rolAyarla('owner');
  mockedFetchBultenSiniflari.mockResolvedValue([sinif()]);
  mockedFetchBulletinSettings.mockResolvedValue(ayar());
  mockedFetchBulletinByDate.mockResolvedValue(null);
  mockedFetchBultenSinifCocuklari.mockResolvedValue([cocuk()]);
  mockedFetchBulletinChildNotes.mockResolvedValue([]);
  mockedFetchMissingPhotoConsents.mockResolvedValue([]);
  mockedUseBultenFotograflari.mockReturnValue(fotoSonuc());
  mockedDeleteBulletin.mockResolvedValue(undefined);
});

afterEach(() => {
  vi.useRealTimers();
});

describe('DailyFlowPage — sayfa kabuğu', () => {
  it('başlık ve açıklama görünür, Günlük Akış formu açılır', async () => {
    renderPage();
    expect(screen.getByRole('heading', { level: 1, name: BULTEN_METIN.gunlukAkisSayfasi.baslik })).toBeInTheDocument();
    expect(screen.getByText(BULTEN_METIN.gunlukAkisSayfasi.aciklama)).toBeInTheDocument();
    await screen.findByRole('combobox', { name: BULTEN_METIN.form.sinifEtiketi });
  });
});

describe('DailyFlowPage — 3 durum', () => {
  it('yüklenirken iskelet gösterir', () => {
    mockedFetchBultenSiniflari.mockReturnValue(new Promise(() => {}));
    const { container } = renderPage();
    expect(container.querySelector('.animate-pulse')).toBeInTheDocument();
  });

  it('sorgu hatasında mesaj + Tekrar dene gösterir; tıklayınca yeniden dener', async () => {
    mockedFetchBultenSiniflari.mockRejectedValue(new Error('boom'));
    const user = userEvent.setup();
    renderPage();

    const tekrarDene = await screen.findByRole('button', { name: BULTEN_METIN.hata.tekrarDene }, { timeout: 3000 });
    mockedFetchBultenSiniflari.mockResolvedValue([sinif()]);
    await user.click(tekrarDene);

    await screen.findByRole('combobox', { name: BULTEN_METIN.form.sinifEtiketi });
  });

  it('sınıf listesi boşsa boş durum gösterir', async () => {
    mockedFetchBultenSiniflari.mockResolvedValue([]);
    renderPage();
    expect(await screen.findByText(BULTEN_METIN.bos.sinif.baslik)).toBeInTheDocument();
  });
});

describe('DailyFlowPage — sınıf listesi (§3.1, Opus Ö1)', () => {
  // Sınıf listesi İSTEMCİDE role göre dallanmaz — owner ve admin AYNI çağrıyı (yalnız
  // orgId argümanıyla) atar; sayfa rol bazlı bir dal İÇERMEZ.
  it('owner rolünde ve admin rolünde `fetchBultenSiniflari` TIPATIP AYNI argümanla çağrılır', async () => {
    rolAyarla('owner');
    const r1 = renderPage();
    await screen.findByRole('combobox', { name: BULTEN_METIN.form.sinifEtiketi });
    const ownerCagri = [...mockedFetchBultenSiniflari.mock.calls];
    r1.unmount();

    mockedFetchBultenSiniflari.mockClear();
    rolAyarla('admin');
    const r2 = renderPage();
    await screen.findByRole('combobox', { name: BULTEN_METIN.form.sinifEtiketi });
    const adminCagri = [...mockedFetchBultenSiniflari.mock.calls];
    r2.unmount();

    expect(ownerCagri).toEqual([['org-1']]);
    expect(adminCagri).toEqual([['org-1']]);
    expect(ownerCagri).toEqual(adminCagri);
  });
});

describe('DailyFlowPage — rıza kapısı (§3.8 — uyar VE engelle)', () => {
  it('rıza eksikken danger uyarı bandı görünür VE yükleme tetikleyicisi disabled kalır', async () => {
    mockedFetchBulletinByDate.mockResolvedValue(bulten());
    mockedFetchMissingPhotoConsents.mockResolvedValue([CHILD_ID_2]);
    renderPage();

    const bant = await screen.findByRole('alert');
    expect(within(bant).getByText(rizaEksikUyarisi(1))).toBeInTheDocument();
    expect(screen.getByRole('button', { name: BULTEN_METIN.foto.yukleButonu })).toBeDisabled();
  });

  it('rıza sorgusu pending/error iken de FileTrigger disabled kalır (fail-closed)', async () => {
    mockedFetchBulletinByDate.mockResolvedValue(bulten());
    mockedFetchMissingPhotoConsents.mockReturnValue(new Promise(() => {}));
    renderPage();

    const yukleButonu = await screen.findByRole('button', { name: BULTEN_METIN.foto.yukleButonu });
    expect(yukleButonu).toBeDisabled();
  });

  it('rıza tamsa danger bandı YOK ve yükleme tetikleyicisi aktif', async () => {
    mockedFetchBulletinByDate.mockResolvedValue(bulten());
    mockedFetchMissingPhotoConsents.mockResolvedValue([]);
    renderPage();

    await screen.findByRole('button', { name: BULTEN_METIN.foto.yukleButonu });
    // Rıza sorgusu her zaman bir tık PENDING'ten geçer — buton önce disabled render edilir, sonra
    // etkinleşir; `waitFor` bu geçişi bekler (fail-closed başlangıç durumu §3.8'in KENDİSİ).
    await waitFor(() => expect(screen.getByRole('button', { name: BULTEN_METIN.foto.yukleButonu })).not.toBeDisabled());
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});

describe('DailyFlowPage — bolumFotograflar (§3.9)', () => {
  it('bolumFotograflar: false → foto bölümü DOM\'da YOK', async () => {
    mockedFetchBulletinByDate.mockResolvedValue(bulten());
    mockedFetchBulletinSettings.mockResolvedValue(ayar({ bolumFotograflar: false }));
    renderPage();

    await screen.findByRole('button', { name: BULTEN_METIN.form.taslakKaydetButonu });
    expect(screen.queryByText(BULTEN_METIN.foto.baslik)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: BULTEN_METIN.foto.yukleButonu })).not.toBeInTheDocument();
  });

  it('bolumFotograflar: true → foto bölümü DOM\'da VAR', async () => {
    renderPage();
    await screen.findByText(BULTEN_METIN.foto.baslik);
  });
});

// Foto eklemek / silmek de bülteni "güncellendi" yapar: iki mutasyon hem foto listesini hem
// bültenin kendi satırını (`byDate`) invalidate eder.
describe('DailyFlowPage — foto mutasyonlarında bülten invalidate', () => {
  it('foto yükleme başarılı olunca hem photos hem byDate anahtarı invalidate edilir', async () => {
    mockedFetchBulletinByDate.mockResolvedValue(bulten());
    mockedYukleBultenFotografi.mockResolvedValue('foto-yeni');
    const queryClient = createQueryClient();
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');
    renderPage(queryClient);

    await screen.findByText(BULTEN_METIN.foto.baslik);
    const dosyaInput = document.querySelector('input[type="file"]') as HTMLInputElement;
    const dosya = new File(['x'], 'foto.png', { type: 'image/png' });
    fireEvent.change(dosyaInput, { target: { files: [dosya] } });

    await waitFor(() => expect(mockedYukleBultenFotografi).toHaveBeenCalled());
    await screen.findByText(BULTEN_METIN.basari.fotoYuklendi);

    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: bulletinKeys.photos('org-1', BULTEN_ID) });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: bulletinKeys.byDate('org-1', CLS_ID, '2026-08-06') });
  });

  it('foto silme başarılı olunca hem photos hem byDate anahtarı invalidate edilir', async () => {
    mockedFetchBulletinByDate.mockResolvedValue(bulten());
    mockedUseBultenFotograflari.mockReturnValue({
      ...fotoSonuc(),
      items: [
        {
          id: 'foto-1',
          storagePath: 'a/b.jpg',
          uploadedBy: USER_ID,
          createdAt: '2026-08-06T06:00:00.000Z',
          url: 'https://cdn.test/a.jpg',
        },
      ],
    });
    mockedSilBultenFotografi.mockResolvedValue(undefined);
    const queryClient = createQueryClient();
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');
    const user = userEvent.setup();
    renderPage(queryClient);

    await user.click(await screen.findByRole('button', { name: BULTEN_METIN.foto.silButonu }));
    await user.click(await screen.findByRole('button', { name: BULTEN_METIN.foto.silOnayla }));

    await screen.findByText(BULTEN_METIN.basari.fotoSilindi);
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: bulletinKeys.photos('org-1', BULTEN_ID) });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: bulletinKeys.byDate('org-1', CLS_ID, '2026-08-06') });
  });
});

describe('DailyFlowPage — kaydetme (§3.5/§3.7)', () => {
  it('boş metin alanlarıyla kaydet: content boş nesne, childNotes roster ile HER ZAMAN dizi', async () => {
    mockedSaveBulletin.mockResolvedValue('bulten-yeni');
    const user = userEvent.setup();
    renderPage();

    await user.type(await screen.findByLabelText(BULTEN_METIN.form.baslikEtiketi, { exact: false }), 'Bugün');
    await user.click(screen.getByRole('button', { name: BULTEN_METIN.form.taslakKaydetButonu }));

    await waitFor(() => expect(mockedSaveBulletin).toHaveBeenCalled());
    const [, payload] = mockedSaveBulletin.mock.calls[0];
    expect(payload.title).toBe('Bugün');
    expect('etkinlikler' in payload.content).toBe(false);
    expect(payload.childNotes).toEqual([{ childId: CHILD_ID, note: '' }]);
    await screen.findByText(BULTEN_METIN.basari.kaydedildi);
  });

  it('uyku süresi 600\'den büyükse satır-içi hata gösterir; saveBulletin ÇAĞRILMAZ', async () => {
    const user = userEvent.setup();
    renderPage();

    await user.type(await screen.findByLabelText(BULTEN_METIN.form.baslikEtiketi, { exact: false }), 'Bugün');
    await user.click(screen.getByRole('radio', { name: BULTEN_METIN.form.uykuUyuduSecenegi }));
    await user.type(screen.getByLabelText(BULTEN_METIN.form.uykuSuresiEtiketi, { exact: false }), '700');
    await user.click(screen.getByRole('button', { name: BULTEN_METIN.form.taslakKaydetButonu }));

    expect(await screen.findByText('Süre 0-600 dakika arasında olmalı')).toBeInTheDocument();
    expect(mockedSaveBulletin).not.toHaveBeenCalled();
  });

  it('uyudu=hayır seçilince önceden girilmiş süre form state\'inden TEMİZLENİR (RPC gecersiz_girdi\'sinin istemci aynası)', async () => {
    mockedSaveBulletin.mockResolvedValue(BULTEN_ID);
    const user = userEvent.setup();
    renderPage();

    await user.type(await screen.findByLabelText(BULTEN_METIN.form.baslikEtiketi, { exact: false }), 'Bugün');
    await user.click(screen.getByRole('radio', { name: BULTEN_METIN.form.uykuUyuduSecenegi }));
    await user.type(screen.getByLabelText(BULTEN_METIN.form.uykuSuresiEtiketi, { exact: false }), '90');
    await user.click(screen.getByRole('radio', { name: BULTEN_METIN.form.uykuUyumadiSecenegi }));
    await user.click(screen.getByRole('button', { name: BULTEN_METIN.form.taslakKaydetButonu }));

    await waitFor(() => expect(mockedSaveBulletin).toHaveBeenCalled());
    const [, payload] = mockedSaveBulletin.mock.calls[0];
    expect(payload.content.uyku).toEqual({ uyudu: false });
  });

  // `fetchBulletinByDate` bilerek null'da SABİT tutulur (refetch hiç "yetişmemiş" gibi) — ikinci
  // Kaydet ilk kaydın id'sini kullanmazsa ikinci bir INSERT (mukerrer_bulten) açılırdı.
  it('ikinci Kaydet tıklaması (refetch henüz dönmeden) İLK kaydın id\'sini kullanır — YENİ INSERT açmaz', async () => {
    mockedFetchBulletinByDate.mockResolvedValue(null);
    mockedSaveBulletin.mockResolvedValue(BULTEN_ID);
    const user = userEvent.setup();
    renderPage();

    const baslikInput = await screen.findByLabelText(BULTEN_METIN.form.baslikEtiketi, { exact: false });
    await user.type(baslikInput, 'Bugün');
    await user.click(screen.getByRole('button', { name: BULTEN_METIN.form.taslakKaydetButonu }));
    await waitFor(() => expect(mockedSaveBulletin).toHaveBeenCalledTimes(1));
    expect(mockedSaveBulletin.mock.calls[0][1].id).toBeUndefined();

    await user.type(baslikInput, ' güncel');
    await user.click(screen.getByRole('button', { name: BULTEN_METIN.form.taslakKaydetButonu }));
    await waitFor(() => expect(mockedSaveBulletin).toHaveBeenCalledTimes(2));
    expect(mockedSaveBulletin.mock.calls[1][1].id).toBe(BULTEN_ID);
  });

  it('Hazır Olarak Kaydet: önce saveBulletin, ardından publishBulletin(orgId, id) ARDIŞIK çağrılır', async () => {
    mockedSaveBulletin.mockResolvedValue(BULTEN_ID);
    mockedPublishBulletin.mockResolvedValue(undefined);
    const user = userEvent.setup();
    renderPage();

    await user.type(await screen.findByLabelText(BULTEN_METIN.form.baslikEtiketi, { exact: false }), 'Bugün');
    await user.click(screen.getByRole('button', { name: BULTEN_METIN.form.yayimlaButonu }));

    await waitFor(() => expect(mockedPublishBulletin).toHaveBeenCalledWith('org-1', BULTEN_ID));
    expect(mockedSaveBulletin).toHaveBeenCalledTimes(1);
    await screen.findByText(BULTEN_METIN.basari.yayimlandi);
  });

  it('taslak sil: ConfirmDialog onaylanınca deleteBulletin çağrılır', async () => {
    mockedFetchBulletinByDate.mockResolvedValue(bulten());
    const user = userEvent.setup();
    renderPage();

    await user.click(await screen.findByRole('button', { name: BULTEN_METIN.form.taslakSilButonu }));
    await user.click(await screen.findByRole('button', { name: BULTEN_METIN.onay.silOnayla }));

    await screen.findByText(BULTEN_METIN.basari.silindi);
  });

  // `fetchBulletinByDate` bilerek SİLİNEN satırı döndürmeye DEVAM eder (refetch "yetişmemiş") —
  // silme sonrası Kaydet bayat id'yi seçseydi var olmayan bir satırı güncellemeye çalışırdı.
  it('silme sonrası Kaydet BAYAT id KULLANMAZ — yeni kayıt açar', async () => {
    mockedFetchBulletinByDate.mockResolvedValue(bulten());
    mockedSaveBulletin.mockResolvedValue('bulten-yeni-2');
    const user = userEvent.setup();
    renderPage();

    await user.click(await screen.findByRole('button', { name: BULTEN_METIN.form.taslakSilButonu }));
    await user.click(await screen.findByRole('button', { name: BULTEN_METIN.onay.silOnayla }));
    await screen.findByText(BULTEN_METIN.basari.silindi);

    const baslikInput = screen.getByLabelText(BULTEN_METIN.form.baslikEtiketi, { exact: false });
    await user.clear(baslikInput);
    await user.type(baslikInput, 'Yeni bülten');
    await user.click(screen.getByRole('button', { name: BULTEN_METIN.form.taslakKaydetButonu }));

    await waitFor(() => expect(mockedSaveBulletin).toHaveBeenCalled());
    expect(mockedSaveBulletin.mock.calls[0][1].id).toBeUndefined();
  });

  it('yayımlı bültende "Güncellendi" rozeti info tonunda görünür (updated_at > published_at)', async () => {
    mockedFetchBulletinByDate.mockResolvedValue(
      bulten({
        status: 'published',
        publishedAt: '2026-08-06T06:00:00.000Z',
        updatedAt: '2026-08-06T09:00:00.000Z',
      }),
    );
    renderPage();

    const rozet = await screen.findByText(GUNCELLENDI_METIN);
    expect(rozet.className).toContain('bg-semantic-info-bg');
  });

  it('taslak bültende "Güncellendi" rozeti GÖRÜNMEZ (henüz yayımlanmadı)', async () => {
    renderPage();
    await screen.findByRole('button', { name: BULTEN_METIN.form.taslakKaydetButonu });
    expect(screen.queryByText(GUNCELLENDI_METIN)).not.toBeInTheDocument();
  });
});

// Y4-5a (F3) — "X/Y veli okudu" sayacı kalktı; hazır bültende yalnız durum rozeti görünür.
describe('DailyFlowPage — okundu sayacı yok (Y4-5a)', () => {
  it('hazır bültende "Hazır" rozeti görünür, okundu sayacı GÖRÜNMEZ', async () => {
    mockedFetchBulletinByDate.mockResolvedValue(bulten({ status: 'published', publishedAt: '2026-08-06T06:00:00.000Z' }));
    renderPage();

    expect(await screen.findByText(BULTEN_DURUM_METIN.published)).toBeInTheDocument();
    expect(BULTEN_DURUM_METIN.published).toBe('Hazır');
    expect(screen.queryByText(/okudu/)).not.toBeInTheDocument();
  });
});

// Y4-5b (F3, F8) — çıktı düğmeleri yalnız seçili günün KAYITLI bülteni varken görünür; çıktıya
// öğrenciye özel not ve fotoğraf girmez.
describe('DailyFlowPage — çıktı (Y4-5b)', () => {
  it('kayıtlı bülten yokken "Yazdır / PDF" ve "Metni kopyala" düğmeleri YOK', async () => {
    mockedFetchBulletinByDate.mockResolvedValue(null);
    renderPage();

    await screen.findByRole('button', { name: BULTEN_METIN.form.taslakKaydetButonu });
    expect(screen.queryByRole('button', { name: BULTEN_METIN.cikti.yazdirButonu })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: BULTEN_METIN.cikti.kopyalaButonu })).not.toBeInTheDocument();
  });

  it('taslak bülten varken iki düğme görünür', async () => {
    mockedFetchBulletinByDate.mockResolvedValue(bulten());
    renderPage();

    expect(await screen.findByRole('button', { name: BULTEN_METIN.cikti.yazdirButonu })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: BULTEN_METIN.cikti.kopyalaButonu })).toBeInTheDocument();
  });

  it('çıktıda ve kopya metninde öğrenciye özel not ve fotoğraf YOK', async () => {
    mockedFetchBulletinByDate.mockResolvedValue(
      bulten({ status: 'published', publishedAt: '2026-08-06T06:00:00.000Z', content: { etkinlikler: 'Bahçe oyunu' } }),
    );
    mockedFetchBulletinChildNotes.mockResolvedValue([
      { id: 'not-1', childId: CHILD_ID, note: 'Ayşe bugün ateşlendi', createdAt: '2026-08-06T06:00:00.000Z' },
    ]);
    mockedUseBultenFotograflari.mockReturnValue({
      ...fotoSonuc(),
      items: [
        {
          id: 'foto-1',
          storagePath: 'a/b.jpg',
          uploadedBy: USER_ID,
          createdAt: '2026-08-06T06:00:00.000Z',
          url: 'https://cdn.test/a.jpg',
        },
      ],
    });
    const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {
      const area = document.querySelector('[data-print-area]') as HTMLElement | null;
      expect(area).not.toBeNull();
      expect(area?.textContent).toContain('Bahçe oyunu');
      expect(area?.textContent).not.toContain('Ayşe bugün ateşlendi');
      expect(area?.querySelectorAll('img')).toHaveLength(0);
      expect(area?.innerHTML).not.toContain('https://cdn.test/a.jpg');
    });
    const user = userEvent.setup();
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    renderPage();

    // Özel not forma yüklenene dek beklenir — sızıntı varsa çıktıya o noktada girerdi.
    await waitFor(() => expect(mockedFetchBulletinChildNotes).toHaveBeenCalled());
    await user.click(await screen.findByRole('button', { name: BULTEN_METIN.cikti.yazdirButonu }));
    await waitFor(() => expect(printSpy).toHaveBeenCalledTimes(1));
    expect(document.querySelector('[data-print-area]')).toBeNull();

    await user.click(screen.getByRole('button', { name: BULTEN_METIN.cikti.kopyalaButonu }));
    await waitFor(() => expect(writeText).toHaveBeenCalledTimes(1));
    const kopya = writeText.mock.calls[0][0] as string;
    expect(kopya).toContain('Bahçe oyunu');
    expect(kopya).not.toContain('Ayşe bugün ateşlendi');
    expect(kopya).not.toContain('https://cdn.test/a.jpg');
    printSpy.mockRestore();
  });
});

describe('DailyFlowPage — "Dünü kopyala" (karar d)', () => {
  it('önceki gün bulunursa başlık + içerik forma yazılır, çocuğa özel not KOPYALANMAZ', async () => {
    mockedFetchBulletinByDate.mockImplementation((_orgId, _classId, date) => {
      if (date === '2026-08-05') {
        return Promise.resolve(
          bulten({
            id: BULTEN_DUN_ID,
            bulletinDate: '2026-08-05',
            title: 'Dünkü başlık',
            content: { etkinlikler: 'Dünkü etkinlik' },
          }),
        );
      }
      return Promise.resolve(null);
    });
    const user = userEvent.setup();
    renderPage();

    await user.click(await screen.findByRole('button', { name: BULTEN_METIN.form.duenuKopyalaButonu }));

    await waitFor(() =>
      expect(screen.getByLabelText(BULTEN_METIN.form.baslikEtiketi, { exact: false })).toHaveValue('Dünkü başlık'),
    );
    expect(screen.getByLabelText(BULTEN_METIN.form.etkinliklerEtiketi, { exact: false })).toHaveValue('Dünkü etkinlik');
  });

  it('önceki gün bulunamazsa bilgi metni gösterilir', async () => {
    mockedFetchBulletinByDate.mockResolvedValue(null);
    const user = userEvent.setup();
    renderPage();

    await user.click(await screen.findByRole('button', { name: BULTEN_METIN.form.duenuKopyalaButonu }));
    expect(await screen.findByText(BULTEN_METIN.form.dunKopyalandiBos)).toBeInTheDocument();
  });
});
