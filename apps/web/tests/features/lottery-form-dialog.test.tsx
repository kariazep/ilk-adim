// apps/web/tests/features/lottery-form-dialog.test.tsx
// features/lottery/components/lottery-form-dialog.tsx (G41 Kura v2 Görev 15,
// §4.5/§6.1) — v2 "Kura Oluştur" formu: şablon önyükleme, grup düzenleyici
// (ekle/sil/sınıf çoklu-seçim), zod hataları (criteriaV2Schema — şablon
// seçilmeden submit).
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClientProvider } from '@tanstack/react-query';
import { TAM_SAYI_HATA } from '@shared/sayi';
import type { ClassSummary } from '../../src/features/classes/api';
import type { LotteryRow } from '../../src/features/lottery/api';
import type { LocationContextValue } from '../../src/hooks/use-locations';
import type { LocationRow } from '../../src/features/locations/api';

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

vi.mock('../../src/features/classes/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/classes/api')>();
  return { ...actual, fetchClasses: vi.fn() };
});
vi.mock('../../src/features/lottery/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/lottery/api')>();
  return { ...actual, saveLottery: vi.fn(), updateDraftLottery: vi.fn(), saveLotteryMeta: vi.fn() };
});
// G114 Koşu D (C15 / KK17) — LotteryFormDialog artık useLocations() tüketiyor (kampüs alanı);
// varsayılan TEK aktif kampüs (beforeEach), iki kampüs yalnız kampüs testlerinde kurulur.
vi.mock('../../src/hooks/use-locations', async (ithalAt) => ({
  ...(await ithalAt<typeof import('../../src/hooks/use-locations')>()),
  useLocations: vi.fn(),
}));

import { fetchClasses } from '../../src/features/classes/api';
import { useLocations } from '../../src/hooks/use-locations';
import { saveLottery, updateDraftLottery, saveLotteryMeta } from '../../src/features/lottery/api';
import { createQueryClient } from '../../src/lib/query';
import { Toaster } from '../../src/components/ui/toast';
import { LOTTERY_METIN } from '../../src/features/lottery/messages';
import { LotteryFormDialog } from '../../src/features/lottery/components/lottery-form-dialog';

const mockedFetchClasses = vi.mocked(fetchClasses);
const mockedUseLocations = vi.mocked(useLocations);
const mockedSaveLottery = vi.mocked(saveLottery);
const mockedUpdateDraft = vi.mocked(updateDraftLottery);
const mockedSaveMeta = vi.mocked(saveLotteryMeta);

const DONEM = '2027-2028';

function classSummary(overrides: Partial<ClassSummary> = {}): ClassSummary {
  return {
    id: '11111111-1111-1111-1111-111111111111',
    name: '5 Yaş A',
    ageGroup: '5 Yaş',
    capacity: 20,
    academicYear: DONEM,
    shift: null,
    colorIndex: 1,
    childCount: 0,
    teachers: [],
    locationId: 'loc-1',
    ...overrides,
  };
}

function kampusSatiri(id: string, name: string, isActive = true): LocationRow {
  return {
    id,
    organizationId: 'org-1',
    name,
    code: null,
    city: null,
    district: null,
    address: null,
    phone: null,
    email: null,
    capacity: null,
    isActive,
  };
}

// Varsayılan TEK aktif kampüs: kampüs alanı çizilmez, saveLottery girdisine locationId girmez.
function tekKampusDegeri(): LocationContextValue {
  return {
    status: 'ready',
    locations: [kampusSatiri('loc-1', 'Merkez')],
    activeLocationId: 'loc-1',
    canSelectAll: false,
    setActiveLocation: vi.fn(),
    refetch: vi.fn(),
  };
}

// İki aktif kampüs: oluşturma formunda kampüs alanı çizilir ve seçim zorunludur.
function ikiKampusDegeri(partial: Partial<LocationContextValue> = {}): LocationContextValue {
  return {
    ...tekKampusDegeri(),
    locations: [kampusSatiri('loc-1', 'Merkez'), kampusSatiri('loc-2', 'Kampüs 2')],
    activeLocationId: 'all',
    canSelectAll: true,
    ...partial,
  };
}

function renderDialog({ open = true, lottery }: { open?: boolean; lottery?: LotteryRow } = {}) {
  const queryClient = createQueryClient();
  const onOpenChange = vi.fn();
  const view = render(
    <QueryClientProvider client={queryClient}>
      <Toaster />
      <LotteryFormDialog open={open} onOpenChange={onOpenChange} orgId="org-1" period={DONEM} lottery={lottery} />
    </QueryClientProvider>,
  );
  return { ...view, onOpenChange };
}

// G58 A2 (D1a) — düzenleme modu fikstürü. `ceremonyAt` YEREL saatten
// üretilir (dosya başı `ceremonyToIso` ilkesi AYNEN) — sabit UTC dizesi
// YAZILMAZ, test ortamının TZ'sine göre "10:00" beklentisi doğru kalır.
function draftKura(overrides: Partial<LotteryRow> = {}): LotteryRow {
  return {
    id: 'lot-1',
    period: DONEM,
    title: 'Güz Kurası',
    quota: 20,
    reserveCount: 5,
    criteria: {
      version: 2,
      template: 'ozel',
      reference_date: '2027-09-30',
      show_initials: false,
      age_groups: [
        {
          key: 'bes_yas',
          label: '5 Yaş',
          min_months: 60,
          max_months: 72,
          quota: 20,
          reserve_count: 5,
          class_ids: ['11111111-1111-1111-1111-111111111111'],
        },
      ],
      priority_tiers: [['sibling']],
      family_unit: false,
      balance: { gender: false, age: false },
      inclusion_max_per_class: 2,
      class_capacity_max: 20,
    },
    status: 'draft',
    seedHash: null,
    seed: null,
    resultHash: null,
    verifyCode: null,
    lockedAt: null,
    drawnAt: null,
    approvedAt: null,
    minutesUrl: null,
    createdAt: '2027-01-01T00:00:00.000Z',
    plannedDate: '2027-06-01',
    ceremonyAt: new Date(2027, 5, 1, 10, 0).toISOString(),
    commissionMembers: ['Ayşe Yılmaz'],
    ceremonyNotes: { itiraz_suresi_gun: 5 },
    ...overrides,
  };
}

beforeEach(() => {
  vi.resetAllMocks();
  mockedFetchClasses.mockResolvedValue([classSummary({ id: '11111111-1111-1111-1111-111111111111', name: '5 Yaş A' })]);
  mockedUseLocations.mockReturnValue(tekKampusDegeri());
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('LotteryFormDialog v2 — şablon önyükleme', () => {
  it('"Özel Anaokulu" seçilince 4 yaş grubu (5/4/3/2 Yaş) formda belirir', async () => {
    const user = userEvent.setup();
    renderDialog();

    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: LOTTERY_METIN.cekim.form.sablon.secenekler.ozel }));

    expect(within(dialog).getByDisplayValue('5 Yaş')).toBeInTheDocument();
    expect(within(dialog).getByDisplayValue('4 Yaş')).toBeInTheDocument();
    expect(within(dialog).getByDisplayValue('3 Yaş')).toBeInTheDocument();
    expect(within(dialog).getByDisplayValue('2 Yaş')).toBeInTheDocument();
  });

  it('"Resmî Anaokulu" seçilince 3 yaş grubu belirir (2 Yaş grubu YOK)', async () => {
    const user = userEvent.setup();
    renderDialog();

    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: LOTTERY_METIN.cekim.form.sablon.secenekler.resmi }));

    expect(within(dialog).getByDisplayValue('5 Yaş')).toBeInTheDocument();
    expect(within(dialog).getByDisplayValue('4 Yaş')).toBeInTheDocument();
    expect(within(dialog).getByDisplayValue('3 Yaş')).toBeInTheDocument();
    expect(within(dialog).queryByDisplayValue('2 Yaş')).not.toBeInTheDocument();
  });
});

describe('LotteryFormDialog v2 — grup düzenleyici', () => {
  it('"Grup Ekle" yeni bir boş grup satırı ekler; "Grubu Sil" kaldırır', async () => {
    const user = userEvent.setup();
    renderDialog();

    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: LOTTERY_METIN.cekim.form.sablon.secenekler.ozel }));
    // Şablon 4 grup yükledi — "Grup Ekle" ile 5. eklenir.
    await user.click(within(dialog).getByRole('button', { name: LOTTERY_METIN.cekim.form.gruplar.grupEkle }));

    const silDugmeleri = within(dialog).getAllByRole('button', { name: LOTTERY_METIN.cekim.form.gruplar.grupSil });
    expect(silDugmeleri).toHaveLength(5);

    await user.click(silDugmeleri[4]);
    expect(within(dialog).getAllByRole('button', { name: LOTTERY_METIN.cekim.form.gruplar.grupSil })).toHaveLength(4);
  });

  it('bir grubun sınıf çoklu-seçiminde fetchClasses ile gelen sınıf işaretlenebilir', async () => {
    const user = userEvent.setup();
    renderDialog();

    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: LOTTERY_METIN.cekim.form.sablon.secenekler.ozel }));

    // Şablon 4 grup yükler, HER grup AYNI sınıf listesini gösterir — birden
    // fazla eşleşme beklenir, ilkini kullanmak yeterli (hangi grubun
    // checkbox'ı olduğu bu testin ilgisi DIŞI).
    const sinifOnayKutulari = await within(dialog).findAllByRole('checkbox', { name: '5 Yaş A' });
    const sinifOnayKutusu = sinifOnayKutulari[0];
    expect(sinifOnayKutusu).not.toBeChecked();
    await user.click(sinifOnayKutusu);
    expect(sinifOnayKutusu).toBeChecked();
  });

  it('dönem UYUŞMAYAN sınıf listede GÖRÜNMEZ (fetchClasses tüm sınıfları döner, istemci dönemle filtreler)', async () => {
    mockedFetchClasses.mockResolvedValue([
      classSummary({ id: '11111111-1111-1111-1111-111111111111', name: '5 Yaş A', academicYear: DONEM }),
      classSummary({ id: '22222222-2222-2222-2222-222222222222', name: 'Eski Dönem Sınıfı', academicYear: '2020-2021' }),
    ]);
    const user = userEvent.setup();
    renderDialog();

    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: LOTTERY_METIN.cekim.form.sablon.secenekler.ozel }));

    await within(dialog).findAllByRole('checkbox', { name: '5 Yaş A' });
    expect(within(dialog).queryByText('Eski Dönem Sınıfı')).not.toBeInTheDocument();
  });

  // Düzeltme turu 1 (B4, kontrolör kararı) — elle eklenen bir grubun
  // anahtarı ARTIK label'ın blur'unda TÜRETİLİR (ÖNCEDEN append anında
  // 'grup'/'grup_2' YAZILIYOR ve HİÇ GÜNCELLENMİYORDU).
  it('elle eklenen grubun anahtarı label yazılıp alandan çıkılınca OTOMATİK türetilir', async () => {
    const user = userEvent.setup();
    renderDialog();

    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: LOTTERY_METIN.cekim.form.sablon.secenekler.ozel }));
    await user.click(within(dialog).getByRole('button', { name: LOTTERY_METIN.cekim.form.gruplar.grupEkle }));

    // Yeni (5.) grubun "Grup Adı" alanı — şablonun 4 grubundan SONRA gelir.
    const grupAdiAlanlari = within(dialog).getAllByLabelText(LOTTERY_METIN.cekim.form.gruplar.alanlar.label.etiket, {
      exact: false,
    });
    const yeniGrupAdi = grupAdiAlanlari[4];
    await user.type(yeniGrupAdi, 'Bebek Grubu');
    await user.tab(); // blur

    expect(within(dialog).getByText(LOTTERY_METIN.cekim.form.gruplar.anahtar('bebek_grubu'))).toBeInTheDocument();
  });
});

// Düzeltme turu 1 (B2, kontrolör kararı — YÜKSEK) — `useFieldArray.append([])`
// SIFIR satır ekliyordu ("Katman Ekle" ölüydü); `append([[]])` ile düzeltildi.
describe('LotteryFormDialog v2 — katman düzenleyici (B2 regresyonu)', () => {
  it('"Katman Ekle" YENİ bir katman satırı ekler (kendi çoklu-seçim checkbox\'larıyla)', async () => {
    const user = userEvent.setup();
    renderDialog();

    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: LOTTERY_METIN.cekim.form.sablon.secenekler.ozel }));

    // Şablon 2 katman yükler (sibling, staff_child) — "1. Katman"/"2. Katman".
    expect(within(dialog).getByText(LOTTERY_METIN.cekim.form.katmanlar.katmanBaslik(1))).toBeInTheDocument();
    expect(within(dialog).getByText(LOTTERY_METIN.cekim.form.katmanlar.katmanBaslik(2))).toBeInTheDocument();
    expect(within(dialog).queryByText(LOTTERY_METIN.cekim.form.katmanlar.katmanBaslik(3))).not.toBeInTheDocument();

    await user.click(within(dialog).getByRole('button', { name: LOTTERY_METIN.cekim.form.katmanlar.katmanEkle }));

    // B2 DÜZELTİLMEDEN ÖNCE bu satır HİÇ RENDER EDİLMEZDİ (append([]) sıfır
    // eleman ekliyordu) — "3. Katman" başlığı VE kendi checkbox seti şimdi var.
    expect(within(dialog).getByText(LOTTERY_METIN.cekim.form.katmanlar.katmanBaslik(3))).toBeInTheDocument();
    const kardesKutulari = within(dialog).getAllByRole('checkbox', {
      name: LOTTERY_METIN.cekim.form.katmanlar.anahtarlar.sibling,
    });
    // 2 şablon katmanı + 1 yeni katman = 3 "Kardeş" checkbox'ı.
    expect(kardesKutulari).toHaveLength(3);
  });
});

describe('LotteryFormDialog v2 — zod hataları', () => {
  it('şablon seçilmeden Oluştur\'a basınca "Geçerli bir şablon seçin" hatası gösterilir; saveLottery ÇAĞRILMAZ', async () => {
    const user = userEvent.setup();
    renderDialog();

    const dialog = await screen.findByRole('dialog');
    await user.type(within(dialog).getByLabelText(LOTTERY_METIN.cekim.form.alanlar.title.etiket, { exact: false }), 'Kura');
    await user.click(within(dialog).getByRole('button', { name: LOTTERY_METIN.cekim.form.kaydet }));

    // Düzeltme turu 1 (B7, kontrolör kararı) — hata metni ARTIK İKİ yerde
    // görünür: alan-içi (FormField) VE form-genişi özet kutusu (dizi-kökü
    // hataları görünür kılmak için EKLENDİ) — `getAllByText` ile ikisi de
    // kabul edilir.
    await waitFor(() => expect(within(dialog).getAllByText('Geçerli bir şablon seçin').length).toBeGreaterThan(0));
    expect(within(dialog).getByText(LOTTERY_METIN.cekim.form.hataBaslik)).toBeInTheDocument();
    expect(mockedSaveLottery).not.toHaveBeenCalled();
  });

  it('başlık boşken Oluştur\'a basınca "Başlık gerekli" hatası gösterilir', async () => {
    const user = userEvent.setup();
    renderDialog();

    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: LOTTERY_METIN.cekim.form.kaydet }));

    await waitFor(() => expect(within(dialog).getAllByText('Başlık gerekli').length).toBeGreaterThan(0));
    expect(mockedSaveLottery).not.toHaveBeenCalled();
  });

  // Düzeltme turu 1 (B7, kontrolör kararı — YÜKSEK) — bazı zod hataları
  // (superRefine — yaş grubu ay aralığı ÇAKIŞMASI) TEK bir alana değil
  // DİZİ ELEMANININ KÖKÜNE bağlanır (`path:['age_groups', j]`, ageGroupV2Schema
  // superRefine (b)) — hiçbir FormField bu path'i OKUMAZ, ÖNCEDEN görünmezdi.
  // Bu test ÖZELLİKLE bu senaryoyu doğrular: "5 Yaş" grubunun alt ay
  // sınırını "4 Yaş" grubuyla ÇAKIŞACAK şekilde değiştirip submit eder.
  it('dizi-kökü hatası (yaş grubu aralık çakışması) toast + form-genişi özet kutusunda gösterilir', async () => {
    const user = userEvent.setup();
    renderDialog();

    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: LOTTERY_METIN.cekim.form.sablon.secenekler.ozel }));
    await user.type(within(dialog).getByLabelText(LOTTERY_METIN.cekim.form.alanlar.title.etiket, { exact: false }), 'Kura');

    // "5 Yaş" (ilk grup, min_months=57) → "4 Yaş"ın aralığıyla (45-56)
    // ÇAKIŞACAK şekilde 50'ye düşürülür.
    const altAySinirlari = within(dialog).getAllByLabelText(LOTTERY_METIN.cekim.form.gruplar.alanlar.minMonths.etiket, {
      exact: false,
    });
    await user.clear(altAySinirlari[0]);
    await user.type(altAySinirlari[0], '50');

    await user.click(within(dialog).getByRole('button', { name: LOTTERY_METIN.cekim.form.kaydet }));

    expect(await within(dialog).findByText(LOTTERY_METIN.cekim.form.hataBaslik)).toBeInTheDocument();
    expect(
      within(dialog).getByText('Yaş grubu ay aralıkları birbiriyle çakışamaz'),
    ).toBeInTheDocument();
    expect(mockedSaveLottery).not.toHaveBeenCalled();
  });
});

describe('LotteryFormDialog v2 — başarılı gönderim', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('şablon + başlık + tören tarihi/saati + sınıf ataması ile dolu form saveLottery(orgId,payload) çağırır', async () => {
    mockedSaveLottery.mockResolvedValue('lot-9');
    // children-form.test.tsx/lottery-draw.test.tsx (v1) İLE AYNI sabit-
    // sistem-saati kalıbı — DatePicker'ın seçilebilir gün etiketi
    // BELİRLENEBİLİR olsun diye ("find first enabled cell" KIRILGAN olurdu).
    vi.setSystemTime(new Date(2027, 6, 15)); // 15 Temmuz 2027
    const user = userEvent.setup();
    const { onOpenChange } = renderDialog();

    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: LOTTERY_METIN.cekim.form.sablon.secenekler.ozel }));

    await user.type(within(dialog).getByLabelText(LOTTERY_METIN.cekim.form.alanlar.title.etiket, { exact: false }), 'Asıl Kura');

    // Tören tarihi (DatePicker) — 4 grubun HEPSİNE sınıf atamak zorunlu
    // DEĞİL burada (yalnız EN AZ 1 sınıf işaretlenen grup submit'i geçer;
    // criteriaV2Schema class_ids min(1) HER grup için ayrı ayrı kontrol
    // eder — bu testte hepsine AYNI sınıfı atıyoruz basitlik için gerçek
    // ayrıklık ihlali TETİKLENMEZ çünkü 4 GRUP AYNI class_ids'i taşıyamaz;
    // bu yüzden yalnız TEK grup bırakılır: diğer 3'ü silinir).
    const silDugmeleri = within(dialog).getAllByRole('button', { name: LOTTERY_METIN.cekim.form.gruplar.grupSil });
    // 4 gruptan 3'ünü sil (sondan başlayarak indeksler kaymasın diye).
    await user.click(silDugmeleri[3]);
    await user.click(silDugmeleri[2]);
    await user.click(silDugmeleri[1]);

    const sinifOnayKutusu = await within(dialog).findByRole('checkbox', { name: '5 Yaş A' });
    await user.click(sinifOnayKutusu);

    const tarihTetik = within(dialog).getByLabelText(LOTTERY_METIN.cekim.form.alanlar.ceremonyDate.etiket, {
      exact: false,
    });
    await user.click(tarihTetik);
    await screen.findByRole('grid');
    await user.click(screen.getByRole('button', { name: '20 Temmuz 2027 Salı' }));
    await waitFor(() => expect(screen.queryByRole('grid')).not.toBeInTheDocument());

    await user.type(within(dialog).getByLabelText(LOTTERY_METIN.cekim.form.alanlar.ceremonyTime.etiket, { exact: false }), '09:00');

    await user.click(within(dialog).getByRole('button', { name: LOTTERY_METIN.cekim.form.kaydet }));

    await waitFor(() => expect(mockedSaveLottery).toHaveBeenCalled());
    const [orgIdArg, payload] = mockedSaveLottery.mock.calls[0];
    expect(orgIdArg).toBe('org-1');
    expect(payload.title).toBe('Asıl Kura');
    expect(payload.period).toBe(DONEM);
    expect(payload.criteria.template).toBe('ozel');
    expect(payload.criteria.age_groups).toHaveLength(1);
    expect(payload.criteria.age_groups[0].class_ids).toEqual(['11111111-1111-1111-1111-111111111111']);
    expect(payload.ceremonyAt).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/);
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});

// G58 A2 (D1a) — düzenleme modu: `lottery` prop'u verilince draft'ta tam form
// (`updateDraftLottery`), locked'ta yalnız komisyon+tören notları
// (`saveLotteryMeta`) ile kaydedilir; temel alanlar `<fieldset disabled>` ile
// salt-okunur.
describe('düzenleme modu (G58 A2)', () => {
  it('draft kura: alanlar satırdan dolar, başlık "Kurayı Düzenle", kaydet updateDraftLottery(lottery_id) çağırır', async () => {
    mockedUpdateDraft.mockResolvedValue('lot-1');
    const user = userEvent.setup();
    renderDialog({ lottery: draftKura() });

    expect(
      await screen.findByRole('heading', { name: LOTTERY_METIN.cekim.form.baslikDuzenle }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText(LOTTERY_METIN.cekim.form.alanlar.title.etiket, { exact: false })).toHaveValue(
      'Güz Kurası',
    );
    expect(
      screen.getByLabelText(LOTTERY_METIN.cekim.form.alanlar.ceremonyTime.etiket, { exact: false }),
    ).toHaveValue('10:00');

    await user.click(screen.getByRole('button', { name: LOTTERY_METIN.cekim.form.kaydetDuzenle }));

    await waitFor(() =>
      expect(mockedUpdateDraft).toHaveBeenCalledWith(
        'org-1',
        'lot-1',
        expect.objectContaining({ title: 'Güz Kurası', period: DONEM }),
      ),
    );
    expect(mockedSaveLottery).not.toHaveBeenCalled();
  });

  it('draft düzenlemede yaş grubu satırı ("5 Yaş") ekranda görünür (field-array replace kanıtı)', async () => {
    renderDialog({ lottery: draftKura() });

    expect(await screen.findByDisplayValue('5 Yaş')).toBeInTheDocument();
  });

  it('locked kura: tören tarihi/saati ve başlık disabled, kilit notu görünür; kaydet yalnız saveLotteryMeta', async () => {
    mockedSaveMeta.mockResolvedValue('lot-1');
    const user = userEvent.setup();
    renderDialog({ lottery: draftKura({ status: 'locked', lockedAt: '2027-05-01T00:00:00.000Z' }) });

    expect(await screen.findByText(LOTTERY_METIN.cekim.form.kilitliNot)).toBeInTheDocument();
    expect(
      screen.getByLabelText(LOTTERY_METIN.cekim.form.alanlar.ceremonyDate.etiket, { exact: false }),
    ).toBeDisabled();
    expect(
      screen.getByLabelText(LOTTERY_METIN.cekim.form.alanlar.ceremonyTime.etiket, { exact: false }),
    ).toBeDisabled();
    expect(screen.getByLabelText(LOTTERY_METIN.cekim.form.alanlar.title.etiket, { exact: false })).toBeDisabled();

    await user.click(screen.getByRole('button', { name: LOTTERY_METIN.cekim.form.kaydetDuzenle }));

    await waitFor(() =>
      expect(mockedSaveMeta).toHaveBeenCalledWith('org-1', 'lot-1', {
        commissionMembers: ['Ayşe Yılmaz'],
        ceremonyNotes: { itiraz_suresi_gun: 5 },
      }),
    );
    expect(mockedUpdateDraft).not.toHaveBeenCalled();
  });

  it('locked kurada sunucu gecersiz_durum dönerse katalog toast\'ı gösterilir', async () => {
    mockedSaveMeta.mockRejectedValue(new Error('gecersiz_durum'));
    const user = userEvent.setup();
    renderDialog({ lottery: draftKura({ status: 'locked' }) });

    await user.click(await screen.findByRole('button', { name: LOTTERY_METIN.cekim.form.kaydetDuzenle }));

    expect(await screen.findByText(LOTTERY_METIN.hatalar.gecersiz_durum)).toBeInTheDocument();
  });

  // G114-A2 (F3) — itiraz süresi yerel şemada Türkçe ayrıştırıcıdan geçer
  // (@shared/sayi trSayi). Kilitli kurada tören notları kilit sarmalının DIŞINDADIR;
  // notlar kapalı gelir, "Notları Göster" ile açılır.
  it('locked kura: itiraz süresi "5" yazılıp Kaydet → saveLotteryMeta itiraz_suresi_gun: 5 ile çağrılır', async () => {
    mockedSaveMeta.mockResolvedValue('lot-1');
    const user = userEvent.setup();
    renderDialog({ lottery: draftKura({ status: 'locked', ceremonyNotes: {} }) });

    await user.click(await screen.findByRole('button', { name: LOTTERY_METIN.cekim.form.torenNotlari.goster }));
    await user.type(
      screen.getByLabelText(LOTTERY_METIN.cekim.form.torenNotlari.alanlar.itirazSuresiGun.etiket, { exact: false }),
      '5',
    );
    await user.click(screen.getByRole('button', { name: LOTTERY_METIN.cekim.form.kaydetDuzenle }));

    await waitFor(() =>
      expect(mockedSaveMeta).toHaveBeenCalledWith('org-1', 'lot-1', {
        commissionMembers: ['Ayşe Yılmaz'],
        ceremonyNotes: { itiraz_suresi_gun: 5 },
      }),
    );
  });

  it('locked kura: itiraz süresi sayı değilse ("abc") Türkçe tam sayı hatası görünür; saveLotteryMeta ÇAĞRILMAZ', async () => {
    const user = userEvent.setup();
    renderDialog({ lottery: draftKura({ status: 'locked', ceremonyNotes: {} }) });

    await user.click(await screen.findByRole('button', { name: LOTTERY_METIN.cekim.form.torenNotlari.goster }));
    await user.type(
      screen.getByLabelText(LOTTERY_METIN.cekim.form.torenNotlari.alanlar.itirazSuresiGun.etiket, { exact: false }),
      'abc',
    );
    await user.click(screen.getByRole('button', { name: LOTTERY_METIN.cekim.form.kaydetDuzenle }));

    // Hata metni iki yerde görünür: alan içi (FormField) ve form-genişi özet kutusu.
    await waitFor(() => expect(screen.getAllByText(TAM_SAYI_HATA).length).toBeGreaterThan(0));
    expect(mockedSaveMeta).not.toHaveBeenCalled();
  });
});

// G114 Koşu D (C15 / KK17) — birden çok AKTİF kampüslü okulda kura OLUŞTURMA formu kampüs alanını çizer
// ve doldurulmasını ister; seçilen kampüs saveLottery girdisine `locationId` olarak girer. Düzenlemede
// (draft ya da kilitli) kampüs değişmez: alan çizilmez, updateDraftLottery/saveLotteryMeta yolları
// kampüs taşımaz. Tek aktif kampüste alan çizilmez ve girdiye locationId eklenmez.
describe('LotteryFormDialog v2 — kampüs alanı (G114 Koşu D)', () => {
  const F = LOTTERY_METIN.cekim.form;
  const KAMPUS_ALANI = new RegExp(`^${F.alanlar.locationId.etiket}`);

  afterEach(() => {
    vi.useRealTimers();
  });

  // Mevcut "başarılı gönderim" testiyle AYNI adımlar: şablon + başlık + tek grup + sınıf + tören tarihi/saati.
  // Çağıran, dialog render edilmeden ÖNCE vi.setSystemTime ile sabit tarihi kurar.
  async function gecerliFormuDoldur(user: ReturnType<typeof userEvent.setup>, dialog: HTMLElement) {
    await user.click(within(dialog).getByRole('button', { name: F.sablon.secenekler.ozel }));
    await user.type(within(dialog).getByLabelText(F.alanlar.title.etiket, { exact: false }), 'Asıl Kura');
    const silDugmeleri = within(dialog).getAllByRole('button', { name: F.gruplar.grupSil });
    await user.click(silDugmeleri[3]);
    await user.click(silDugmeleri[2]);
    await user.click(silDugmeleri[1]);
    await user.click(await within(dialog).findByRole('checkbox', { name: '5 Yaş A' }));
    await user.click(within(dialog).getByLabelText(F.alanlar.ceremonyDate.etiket, { exact: false }));
    await screen.findByRole('grid');
    await user.click(screen.getByRole('button', { name: '20 Temmuz 2027 Salı' }));
    await waitFor(() => expect(screen.queryByRole('grid')).not.toBeInTheDocument());
    await user.type(within(dialog).getByLabelText(F.alanlar.ceremonyTime.etiket, { exact: false }), '09:00');
  }

  async function kampusSec(user: ReturnType<typeof userEvent.setup>, dialog: HTMLElement, ad: string) {
    await user.click(within(dialog).getByRole('combobox', { name: KAMPUS_ALANI }));
    const listbox = await screen.findByRole('listbox');
    await user.click(within(listbox).getByRole('option', { name: ad }));
  }

  it('iki aktif kampüste oluşturma formunda kampüs alanı görünür; seçenekler yalnız aktif kampüsleri sıralar', async () => {
    mockedUseLocations.mockReturnValue(
      ikiKampusDegeri({
        locations: [kampusSatiri('loc-1', 'Merkez'), kampusSatiri('loc-2', 'Kampüs 2'), kampusSatiri('loc-3', 'Eski Bina', false)],
      }),
    );
    const user = userEvent.setup();
    renderDialog();

    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('combobox', { name: KAMPUS_ALANI }));

    const listbox = await screen.findByRole('listbox');
    expect(within(listbox).getAllByRole('option').map((o) => o.textContent)).toEqual(['Merkez', 'Kampüs 2']);
  });

  it('tek aktif kampüste oluşturma formunda kampüs alanı YOK', async () => {
    renderDialog();

    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).queryByRole('combobox', { name: KAMPUS_ALANI })).not.toBeInTheDocument();
  });

  it('draft düzenlemede iki kampüste bile kampüs alanı YOK', async () => {
    mockedUseLocations.mockReturnValue(ikiKampusDegeri());
    renderDialog({ lottery: draftKura() });

    const dialog = await screen.findByRole('dialog');
    await within(dialog).findByDisplayValue('Güz Kurası');
    expect(within(dialog).queryByRole('combobox', { name: KAMPUS_ALANI })).not.toBeInTheDocument();
  });

  it('kilitli kura düzenlemesinde iki kampüste bile kampüs alanı YOK', async () => {
    mockedUseLocations.mockReturnValue(ikiKampusDegeri());
    renderDialog({ lottery: draftKura({ status: 'locked', lockedAt: '2027-05-01T00:00:00.000Z' }) });

    const dialog = await screen.findByRole('dialog');
    await within(dialog).findByDisplayValue('Güz Kurası');
    expect(within(dialog).queryByRole('combobox', { name: KAMPUS_ALANI })).not.toBeInTheDocument();
  });

  it('geçerli form + kampüs seçilmemiş → role="alert" gerekli metni; saveLottery ÇAĞRILMAZ', async () => {
    vi.setSystemTime(new Date(2027, 6, 15));
    mockedUseLocations.mockReturnValue(ikiKampusDegeri());
    const user = userEvent.setup();
    renderDialog();

    const dialog = await screen.findByRole('dialog');
    await gecerliFormuDoldur(user, dialog);
    await user.click(within(dialog).getByRole('button', { name: F.kaydet }));

    const hata = await within(dialog).findByText(F.alanlar.locationId.gerekli);
    expect(hata).toHaveAttribute('role', 'alert');
    expect(mockedSaveLottery).not.toHaveBeenCalled();
  });

  it('gerekli hatası gösterildikten sonra kampüs seçilince hata kalkar; ikinci gönderim saveLottery\'yi çağırır', async () => {
    vi.setSystemTime(new Date(2027, 6, 15));
    mockedUseLocations.mockReturnValue(ikiKampusDegeri());
    mockedSaveLottery.mockResolvedValue('lot-9');
    const user = userEvent.setup();
    renderDialog();

    const dialog = await screen.findByRole('dialog');
    await gecerliFormuDoldur(user, dialog);
    await user.click(within(dialog).getByRole('button', { name: F.kaydet }));
    await within(dialog).findByText(F.alanlar.locationId.gerekli);

    await kampusSec(user, dialog, 'Merkez');
    await waitFor(() => expect(within(dialog).queryByText(F.alanlar.locationId.gerekli)).not.toBeInTheDocument());
    await user.click(within(dialog).getByRole('button', { name: F.kaydet }));

    await waitFor(() => expect(mockedSaveLottery).toHaveBeenCalledTimes(1));
    expect(mockedSaveLottery.mock.calls[0][1].locationId).toBe('loc-1');
  });

  it('kampüs seçilince saveLottery girdisi locationId taşır', async () => {
    vi.setSystemTime(new Date(2027, 6, 15));
    mockedUseLocations.mockReturnValue(ikiKampusDegeri());
    mockedSaveLottery.mockResolvedValue('lot-9');
    const user = userEvent.setup();
    renderDialog();

    const dialog = await screen.findByRole('dialog');
    await gecerliFormuDoldur(user, dialog);
    await kampusSec(user, dialog, 'Kampüs 2');
    await user.click(within(dialog).getByRole('button', { name: F.kaydet }));

    await waitFor(() => expect(mockedSaveLottery).toHaveBeenCalled());
    const [orgIdArg, payload] = mockedSaveLottery.mock.calls[0];
    expect(orgIdArg).toBe('org-1');
    expect(payload.title).toBe('Asıl Kura');
    expect(payload.locationId).toBe('loc-2');
  });

  it('seçili kampüs (activeLocationId) alanı ön-doldurur: seçime dokunmadan girdi o kampüsü taşır', async () => {
    vi.setSystemTime(new Date(2027, 6, 15));
    mockedUseLocations.mockReturnValue(ikiKampusDegeri({ activeLocationId: 'loc-2' }));
    mockedSaveLottery.mockResolvedValue('lot-9');
    const user = userEvent.setup();
    renderDialog();

    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByRole('combobox', { name: KAMPUS_ALANI })).toHaveTextContent('Kampüs 2');
    await gecerliFormuDoldur(user, dialog);
    await user.click(within(dialog).getByRole('button', { name: F.kaydet }));

    await waitFor(() => expect(mockedSaveLottery).toHaveBeenCalled());
    expect(mockedSaveLottery.mock.calls[0][1].locationId).toBe('loc-2');
  });

  it('tek aktif kampüste saveLottery girdisinde locationId anahtarı HİÇ yoktur', async () => {
    vi.setSystemTime(new Date(2027, 6, 15));
    mockedSaveLottery.mockResolvedValue('lot-9');
    const user = userEvent.setup();
    renderDialog();

    const dialog = await screen.findByRole('dialog');
    await gecerliFormuDoldur(user, dialog);
    await user.click(within(dialog).getByRole('button', { name: F.kaydet }));

    await waitFor(() => expect(mockedSaveLottery).toHaveBeenCalled());
    expect(mockedSaveLottery.mock.calls[0][1]).not.toHaveProperty('locationId');
  });

  it('draft düzenlemede (iki kampüslü okul) updateDraftLottery girdisinde locationId anahtarı HİÇ yoktur', async () => {
    mockedUseLocations.mockReturnValue(ikiKampusDegeri({ activeLocationId: 'loc-2' }));
    mockedUpdateDraft.mockResolvedValue('lot-1');
    const user = userEvent.setup();
    renderDialog({ lottery: draftKura() });

    await user.click(await screen.findByRole('button', { name: F.kaydetDuzenle }));

    await waitFor(() => expect(mockedUpdateDraft).toHaveBeenCalled());
    expect(mockedUpdateDraft.mock.calls[0][2]).not.toHaveProperty('locationId');
    expect(mockedSaveLottery).not.toHaveBeenCalled();
  });
});
