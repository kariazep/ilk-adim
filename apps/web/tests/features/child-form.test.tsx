// apps/web/tests/features/child-form.test.tsx
// Aşama 8 Görev 6 — ChildForm (temel + sağlık + sınıf bölümleri; veliler bu
// görevde basit YER TUTUCU — G7 GuardiansForm'u yazıp değiştirir). Component
// KENDİ RHF formunu kurar (login.tsx/classes-step.tsx kalıbı,
// zodResolver(childFormSchema)) — schema guardians DAHİL tek şema (SIRALAMA
// DEĞİŞİKLİĞİ notu, task-6-brief). Testler guardians'ı programatik
// defaultValues ile doldurur (bu görevde veli EKLEME UI'ı YOK).
//
// DatePicker etkileşimi (test "DatePicker Türkçe seçim") — tests/ui/
// date-picker.test.tsx İLE AYNI sabit tarih (2026 Temmuz, 15'i Çarşamba/20'si
// Pazartesi) ve AYNI tıklama kalıbı; burada AYRICA form değerine ('YYYY-AA-GG'
// string) doğru dönüştüğü submit sonucu üzerinden doğrulanır. Radix Select
// (sınıf/cinsiyet/durum/kan grubu) bu dosyada HİÇ açılmaz — sınıf seçimi
// defaultValues.classId ile programatik verilir (kapasite uyarısı Select
// etkileşimine değil, seçili classId + classOptions eşleşmesine bağlıdır) —
// bu yüzden children-list.test.tsx'teki pointer-capture polyfill'i BURADA
// GEREKMEZ.
//
// useOrganization mock'u (G7 EKLENDİ) — child-form.tsx artık İÇİNDE
// PhotoSection render ediyor (KVKK foto bölümü) ve o bileşen kendi
// mutasyonları için `useOrganization()`'ı DOĞRUDAN çağırıyor (okul/bilgiler.tsx
// rotasındaki AYNI self-contained kalıp, task-7-brief kararı — orgId prop'la
// GEÇİRİLMEZ). Bu dosyadaki testler <OrganizationProvider> SARMALAMADIĞI için
// (ChildForm'u YALNIZ BAŞINA render ediyorlar) gerçek hook Context bulamayıp
// fırlatırdı — children-list.test.tsx'teki AYNI mock kalıbı.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, within, type RenderResult } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClientProvider } from '@tanstack/react-query';
import type { ReactElement } from 'react';
import type { ChildFormInput, GuardianItemInput } from '@shared/children';
import type { OrganizationContextValue } from '../../src/hooks/use-organization';
import type { ConsentRow } from '../../src/features/privacy/api';
import { ChildForm, type ChildFormClassOption } from '../../src/features/children/components/child-form';
import { CHILDREN_METIN } from '../../src/features/children/messages';
import { createQueryClient } from '../../src/lib/query';

vi.mock('../../src/hooks/use-organization', () => ({ useOrganization: vi.fn() }));
// Dalga 3 Görev 3 — "Sağlık" kartı (health-card.tsx) bu iki modülü DOĞRUDAN
// useQuery/useMutation içinde çağırır (PhotoSection İLE AYNI self-contained
// kalıp) — module-seviyesinde mock burada, children-detail.test.tsx'teki
// AYNI importOriginal kısmi-mock kalıbı.
vi.mock('../../src/features/health/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/health/api')>();
  return {
    ...actual,
    fetchHealthProfile: vi.fn(),
    saveHealthProfile: vi.fn(),
  };
});
vi.mock('../../src/features/privacy/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/privacy/api')>();
  return {
    ...actual,
    fetchChildConsents: vi.fn(),
    grantConsent: vi.fn(),
    revokeConsent: vi.fn(),
    // G26 Bölüm 4 Görev 7 (M2) — health-card.tsx artık ORTAK HukukiMetinModal'ı
    // (lazy) açıyor, o da bu modülün fetchLegalTexts'ini çağırıyor.
    fetchLegalTexts: vi.fn(),
  };
});

import { useOrganization } from '../../src/hooks/use-organization';
import { fetchHealthProfile, saveHealthProfile, EMPTY_HEALTH_PROFILE } from '../../src/features/health/api';
import { HEALTH_METIN } from '../../src/features/health/messages';
import { fetchChildConsents, grantConsent, revokeConsent, fetchLegalTexts } from '../../src/features/privacy/api';
import { PRIVACY_METIN } from '../../src/features/privacy/messages';

const mockedUseOrganization = vi.mocked(useOrganization);
const mockedFetchHealthProfile = vi.mocked(fetchHealthProfile);
const mockedSaveHealthProfile = vi.mocked(saveHealthProfile);
const mockedFetchChildConsents = vi.mocked(fetchChildConsents);
const mockedGrantConsent = vi.mocked(grantConsent);
const mockedRevokeConsent = vi.mocked(revokeConsent);
const mockedFetchLegalTexts = vi.mocked(fetchLegalTexts);

beforeEach(() => {
  mockedUseOrganization.mockReturnValue({
    status: 'ready',
    memberships: [],
    organization: {
      organizationId: 'org-1',
      role: 'owner',
      organization: { id: 'org-1', name: 'Yıldız Anaokulu', logoUrl: null },
    },
    setActiveOrganization: vi.fn(),
    refetch: vi.fn(),
  } satisfies OrganizationContextValue);
});

// PhotoSection (G7 — ChildForm İÇİNDE) kendi useQuery/useMutation/
// useQueryClient'ını kurar — bu dosyanın testleri ChildForm'u YALNIZ BAŞINA
// (route/AppShell OLMADAN) render ettiğinden bir QueryClientProvider'a
// ihtiyaç var; children-list.test.tsx'teki createQueryClient() kalıbı. `render`
// çağrısının YERİNİ alır (JSX aynı kalır — yalnız Provider sarmalar).
function renderChildForm(element: ReactElement): RenderResult {
  return render(<QueryClientProvider client={createQueryClient()}>{element}</QueryClientProvider>);
}

// G22 Faz 4 — isLegalRepresentative: true (childFormSchema'nın YENİ "en az
// bir yasal temsilci" superRefine kapısını karşılamak için varsayılan
// fikstürde gerekli, aksi halde bu dosyanın "geçerli submit" testleri
// zodResolver'da sessizce reddedilirdi — onSubmit hiç çağrılmazdı).
function veli(overrides: Partial<GuardianItemInput> = {}): GuardianItemInput {
  return {
    fullName: 'Ayşe Yılmaz',
    phone: '05551234567',
    email: '',
    relation: 'anne',
    isPrimary: true,
    canPickup: true,
    isEmergencyContact: true,
    isLegalRepresentative: true,
    receivesNotifications: true,
    ...overrides,
  };
}

function gecerliDegerler(overrides: Partial<ChildFormInput> = {}): Partial<ChildFormInput> {
  return {
    firstName: 'Ali',
    lastName: 'Yılmaz',
    birthDate: '2020-05-10',
    status: 'active',
    guardians: [veli()],
    ...overrides,
  };
}

// Dalga 3 Görev 3 — "Sağlık" kartının rıza checkbox'ı (consents SELECT'i,
// privacy/api.ts kalıbı AYNEN) fixture'ı.
function consentRow(overrides: Partial<ConsentRow> = {}): ConsentRow {
  return {
    id: 'consent-1',
    consentType: 'health_data',
    granted: true,
    textVersion: 'v0-taslak',
    channel: 'panel',
    grantedAt: '2026-08-01T10:00:00.000Z',
    revokedAt: null,
    ...overrides,
  };
}

describe('ChildForm — zorunlu alanlar', () => {
  it('ad boş + veli yokken submit: şema hataları görünür, onSubmit ÇAĞRILMAZ', async () => {
    const onSubmit = vi.fn();
    const user = userEvent.setup();
    renderChildForm(<ChildForm classOptions={[]} submitLabel="Kaydet" submitting={false} onSubmit={onSubmit} />);

    await user.click(screen.getByRole('button', { name: 'Kaydet' }));

    expect(await screen.findByText('Ad en az 2 karakter olmalı')).toBeInTheDocument();
    expect(screen.getByText('En az bir veli gerekli')).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });
});

describe('ChildForm — geçerli submit', () => {
  it('geçerli değerlerle submit: onSubmit doğru ChildFormInput ile çağrılır', async () => {
    const onSubmit = vi.fn();
    const user = userEvent.setup();
    renderChildForm(
      <ChildForm
        classOptions={[]}
        submitLabel="Kaydet"
        submitting={false}
        onSubmit={onSubmit}
        defaultValues={gecerliDegerler()}
      />,
    );

    await user.click(screen.getByRole('button', { name: 'Kaydet' }));

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({
        firstName: 'Ali',
        lastName: 'Yılmaz',
        birthDate: '2020-05-10',
        status: 'active',
        guardians: [expect.objectContaining({ fullName: 'Ayşe Yılmaz', isPrimary: true })],
      }),
    );
  });
});

describe('ChildForm — kapasite uyarısı', () => {
  it('seçili sınıfta childCount >= capacity: uyarı GÖRÜNÜR ama submit ENGELLENMEZ', async () => {
    const onSubmit = vi.fn();
    const user = userEvent.setup();
    // classId zod .uuid() ile doğrulanır (@shared/children) — gerçekçi bir
    // UUID kullanılmalı, aksi halde submit sessizce gecersiz_girdi ile
    // reddedilir (bu görev turunda bulundu — "class-1" gibi kısa kimlik
    // 'Sınıf geçersiz' hatası üretiyordu).
    const CLASS_ID = 'a1b2c3d4-e5f6-4a1b-8c2d-3e4f5a6b7c8d';
    const classOptions: ChildFormClassOption[] = [
      { id: CLASS_ID, name: 'Kelebekler', childCount: 15, capacity: 15 },
    ];
    renderChildForm(
      <ChildForm
        classOptions={classOptions}
        submitLabel="Kaydet"
        submitting={false}
        onSubmit={onSubmit}
        defaultValues={gecerliDegerler({ classId: CLASS_ID })}
      />,
    );

    expect(screen.getByText(CHILDREN_METIN.form.kapasiteUyarisi)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Kaydet' }));
    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
  });

  it('seçili sınıfın capacity DEĞERİ null: uyarı YOK', () => {
    const CLASS_ID = 'b2c3d4e5-f6a7-4b2c-9d3e-4f5a6b7c8d9e';
    const classOptions: ChildFormClassOption[] = [
      { id: CLASS_ID, name: 'Arılar', childCount: 5, capacity: null },
    ];
    renderChildForm(
      <ChildForm
        classOptions={classOptions}
        submitLabel="Kaydet"
        submitting={false}
        onSubmit={vi.fn()}
        defaultValues={gecerliDegerler({ classId: CLASS_ID })}
      />,
    );

    expect(screen.queryByText(CHILDREN_METIN.form.kapasiteUyarisi)).not.toBeInTheDocument();
  });
});

describe('ChildForm — doğum tarihi', () => {
  it('gelecek doğum tarihiyle submit reddedilir', async () => {
    const onSubmit = vi.fn();
    const user = userEvent.setup();
    const gelecekYil = new Date().getFullYear() + 1;
    renderChildForm(
      <ChildForm
        classOptions={[]}
        submitLabel="Kaydet"
        submitting={false}
        onSubmit={onSubmit}
        defaultValues={gecerliDegerler({ birthDate: `${gelecekYil}-01-01` })}
      />,
    );

    await user.click(screen.getByRole('button', { name: 'Kaydet' }));

    expect(await screen.findByText('Doğum tarihi gelecekte olamaz')).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('DatePicker Türkçe seçim: gün seçilince form değeri güncellenir ve submit ile doğru string gider', async () => {
    const onSubmit = vi.fn();
    const user = userEvent.setup();
    renderChildForm(
      <ChildForm
        classOptions={[]}
        submitLabel="Kaydet"
        submitting={false}
        onSubmit={onSubmit}
        defaultValues={gecerliDegerler({ birthDate: '2026-07-15' })}
      />,
    );

    // DatePicker FormField içinde (Label htmlFor=trigger.id) — accessible ad
    // hesaplaması bu durumda LABEL metnini kullanır, tetiğin KENDİ metnini
    // (görünen tarih) DEĞİL (tests/ui/date-picker.test.tsx'teki YALNIZ
    // standalone kullanımdan FARKLI — burada bulundu, tetik getByLabelText
    // ile bulunur, seçili tarih metni toHaveTextContent ile doğrulanır).
    const trigger = screen.getByLabelText(CHILDREN_METIN.form.alanlar.birthDate.etiket, { exact: false });
    await user.click(trigger);
    expect(await screen.findByRole('grid')).toBeInTheDocument();
    expect(screen.getByText('Temmuz 2026')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: '20 Temmuz 2026 Pazartesi' }));
    await waitFor(() => expect(screen.queryByRole('grid')).not.toBeInTheDocument());
    expect(trigger).toHaveTextContent('20.07.2026');

    await user.click(screen.getByRole('button', { name: 'Kaydet' }));

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ birthDate: '2026-07-20' }));
  });
});

// Dalga 3 Görev 3 — "Sağlık" kartı (health-card.tsx, G2'nin save_health_
// profile RPC'sine + rıza-kapılı consents SELECT'ine bağlanır). Yalnız
// `childId` prop'u dolu (edit modu) İKEN aktif olur — create modunda
// (childId=null, yukarıdaki testlerin tümünde olduğu gibi) HealthCard/
// HealthConsentCheckbox sorgu ATMAZ (`enabled: Boolean(childId)`), bu
// describe bloğu BUNU çalıştırmak için AÇIKÇA childId="child-1" verir.
describe('ChildForm — Sağlık kartı (Dalga 3 Görev 3)', () => {
  beforeEach(() => {
    mockedFetchHealthProfile.mockResolvedValue(EMPTY_HEALTH_PROFILE);
  });

  it('rıza kapalıyken (health_data consent YOK) sağlık alanları disabled + açıklama metni gösterir', async () => {
    mockedFetchChildConsents.mockResolvedValue([]);
    renderChildForm(
      <ChildForm
        classOptions={[]}
        submitLabel="Kaydet"
        submitting={false}
        onSubmit={vi.fn()}
        defaultValues={gecerliDegerler()}
        childId="child-1"
      />,
    );

    // exact:true (varsayılan) BİLEREK KULLANILIR — {exact:false} burada
    // yanlış eşleşirdi (bulundu: HealthConsentCheckbox'ın uzun rıza
    // cümlesi "...alerji, kan grubu, ilaç..." İÇİNDE "Kan Grubu" alt-dizeyi
    // GEÇİYOR, exact:false o çekboxu yakalıyordu — çocuk-form.test.tsx'teki
    // DatePicker/veli alanları etiketlerinin {exact:false} kullanmasının
    // AKSİNE, burada iki alan METİNSEL OLARAK ÇAKIŞIYOR, exact:true şart).
    const kanGrubuTetik = await screen.findByLabelText(HEALTH_METIN.alanlar.bloodType.etiket);
    expect(kanGrubuTetik).toBeDisabled();
    expect(screen.getAllByText(HEALTH_METIN.riza.kapaliAciklama).length).toBeGreaterThan(0);
    expect(screen.getByRole('button', { name: HEALTH_METIN.kaydet })).toBeDisabled();

    // Alerji/hastalık çoklu-seçim checkbox'ları da disabled (fail-closed'un
    // form yüzü — alerji/hastalık, brief AYNEN).
    const fistikEtiketi = screen.getByText('Kuruyemiş / Fıstık');
    const fistikCheckbox = fistikEtiketi.closest('label')?.querySelector('button[role="checkbox"]');
    expect(fistikCheckbox).toBeDisabled();
  });

  it('rıza AÇIKKEN alerji seçilip kaydedilince saveHealthProfile doğru parametrelerle çağrılır', async () => {
    mockedFetchChildConsents.mockResolvedValue([consentRow()]);
    mockedSaveHealthProfile.mockResolvedValue(undefined);
    const user = userEvent.setup();
    renderChildForm(
      <ChildForm
        classOptions={[]}
        submitLabel="Kaydet"
        submitting={false}
        onSubmit={vi.fn()}
        defaultValues={gecerliDegerler()}
        childId="child-1"
      />,
    );

    await screen.findByRole('button', { name: HEALTH_METIN.kaydet });
    expect(screen.getByRole('button', { name: HEALTH_METIN.kaydet })).toBeEnabled();

    const fistikEtiketi = screen.getByText('Kuruyemiş / Fıstık');
    const fistikCheckbox = fistikEtiketi.closest('label')?.querySelector('button[role="checkbox"]');
    if (!fistikCheckbox) throw new Error('Fıstık checkbox bulunamadı');
    await user.click(fistikCheckbox);

    await user.click(screen.getByRole('button', { name: HEALTH_METIN.kaydet }));

    await waitFor(() => expect(mockedSaveHealthProfile).toHaveBeenCalledTimes(1));
    // Fix turu 1 (incelemeci Important #1) — TAM nesne eşleşmesi (objectContaining
    // DEĞİL): form EMPTY_HEALTH_PROFILE'dan yüklendi (describe'ın beforeEach'i),
    // yalnız "Kuruyemiş / Fıstık" işaretlendi — bu, formun HER kaydetmede
    // SaglikProfili'nin sekiz alanının TAMAMINI (dokunulmayanlar defaultValues'daki
    // '' / [] ile) ürettiğini kanıtlar; `saveHealthProfile`'ın KENDİSİ (api.ts)
    // bu tam nesneyi ayrıca `?? null` ile snake_case'e çevirir — o dönüşüm
    // health-api.test.ts'te GERÇEK fonksiyona karşı AYRICA doğrulanır.
    expect(mockedSaveHealthProfile).toHaveBeenCalledWith('org-1', 'child-1', {
      bloodType: '',
      allergies: ['fistik'],
      allergyNotes: '',
      illnesses: [],
      dietNotes: '',
      medicationNotes: '',
      emergencyNotes: '',
      specialCondition: '',
    });
  });

  // G56-D3 Task 5 — hata durumundaki EmptyState action'ı (health-card.tsx
  // ~176) HealthCard'ın dış ChildForm <form>'unun İÇİNDE yaşıyor; Button
  // varsayılan submit davranışı bu tekrar-dene tıklamasında dış formu
  // TETİKLEMESİN diye `type="button"` taşımalı (bekçi).
  it('hata: sağlık profili yüklenemezse "Tekrar dene" düğmesi type="button" taşır (dış formu tetiklemez)', async () => {
    mockedFetchHealthProfile.mockRejectedValue(new Error('boom'));
    mockedFetchChildConsents.mockResolvedValue([consentRow()]);
    renderChildForm(
      <ChildForm
        classOptions={[]}
        submitLabel="Kaydet"
        submitting={false}
        onSubmit={vi.fn()}
        defaultValues={gecerliDegerler()}
        childId="child-1"
      />,
    );

    const tekrarDeneButonu = await screen.findByRole(
      'button',
      { name: HEALTH_METIN.hata.tekrarDene },
      { timeout: 3000 },
    );
    expect(tekrarDeneButonu).toHaveAttribute('type', 'button');
  });

  it('rıza checkbox işaretlenince set_consent (grantConsent) ANINDA çağrılır — ana "Kaydet"i BEKLEMEZ', async () => {
    mockedFetchChildConsents.mockResolvedValue([]);
    mockedGrantConsent.mockResolvedValue('consent-1');
    const user = userEvent.setup();
    renderChildForm(
      <ChildForm
        classOptions={[]}
        submitLabel="Kaydet"
        submitting={false}
        onSubmit={vi.fn()}
        defaultValues={gecerliDegerler()}
        childId="child-1"
      />,
    );

    const rizaEtiketi = await screen.findByText(HEALTH_METIN.riza.etiket);
    const rizaCheckbox = rizaEtiketi.closest('label')?.querySelector('button[role="checkbox"]');
    if (!rizaCheckbox) throw new Error('Rıza checkbox bulunamadı');
    await user.click(rizaCheckbox);

    await waitFor(() =>
      expect(mockedGrantConsent).toHaveBeenCalledWith({
        organizationId: 'org-1',
        childId: 'child-1',
        consentType: 'health_data',
      }),
    );
    expect(mockedRevokeConsent).not.toHaveBeenCalled();
  });

  // G26 Bölüm 4 Görev 7 (M2) — health-card.tsx'teki rıza checkbox'ının
  // yanına eklenen "Metni Oku" bağlantısı: child-form.tsx'teki photoConsent
  // satırının BİREBİR 4. kopyası (lazy HukukiMetinModal + Suspense). ChildForm
  // AYNI ANDA photoConsent'in KENDİ "Metni Oku" butonunu da render ettiğinden
  // (KVKK kartı) iki AYNI-etiketli buton var — `within` ile rıza satırına
  // SCOPE edilir (hukuki-metin.test.tsx §D'nin ApplicationFormDialog'daki
  // TEK-buton senaryosundan FARKLI, o yüzden ayrı bir yardımcı kullanılır).
  it('rıza checkbox yanındaki "Metni Oku" bağlantısı health_data hukuki metnini gösterir (M2)', async () => {
    mockedFetchChildConsents.mockResolvedValue([]);
    mockedFetchLegalTexts.mockResolvedValue([
      {
        id: 'lt-health-1',
        consentType: 'health_data',
        surum: 'v9',
        icerik: 'Sağlık verisi rıza metninin tam içeriği burada.',
        yayinlandiAt: '2026-08-01T10:00:00.000Z',
      },
    ]);
    const user = userEvent.setup();
    renderChildForm(
      <ChildForm
        classOptions={[]}
        submitLabel="Kaydet"
        submitting={false}
        onSubmit={vi.fn()}
        defaultValues={gecerliDegerler()}
        childId="child-1"
      />,
    );

    const rizaEtiketi = await screen.findByText(HEALTH_METIN.riza.etiket);
    const rizaSatiri = rizaEtiketi.closest('label')?.parentElement;
    if (!rizaSatiri) throw new Error('Rıza satırı bulunamadı');
    const baglanti = within(rizaSatiri).getByRole('button', { name: PRIVACY_METIN.hukukiMetin.metniOkuButonu });

    await user.click(baglanti);

    expect(await screen.findByText('Sağlık verisi rıza metninin tam içeriği burada.')).toBeInTheDocument();
    // consentType doğru geçti mi — modal başlığı health_data'nın Türkçe
    // etiketiyle eşleşir (photoConsent'in "Fotoğraf" başlığıyla KARIŞMAZ).
    expect(screen.getByText(PRIVACY_METIN.turler.health_data)).toBeInTheDocument();
  });

  it('Sağlık kartı çocuk formunun içinde ikinci bir <form> açmaz (G56 — validateDOMNesting)', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    mockedFetchHealthProfile.mockResolvedValue(EMPTY_HEALTH_PROFILE);
    mockedFetchChildConsents.mockResolvedValue([]);
    renderChildForm(
      <ChildForm
        classOptions={[]}
        submitLabel="Kaydet"
        submitting={false}
        onSubmit={vi.fn()}
        defaultValues={gecerliDegerler()}
        childId="child-1"
      />,
    );
    await screen.findByLabelText(HEALTH_METIN.alanlar.bloodType.etiket); // sağlık kartı monte oldu
    expect(document.querySelectorAll('form').length).toBe(1);
    expect(consoleError.mock.calls.some((c) => String(c[0]).includes('validateDOMNesting'))).toBe(false);
    consoleError.mockRestore();
  });
});

// Final denetim (G22 final-fix Item B5) — GuardiansForm'daki Not alanının
// ALTINDA görünürlük ipucu (messages.ts:veliler.alanlar.notes.aciklama)
// FormField'ın `description` prop'uyla render edilir mi (kampus-form-
// dialog.tsx'teki AYNI kalıp). Ayrı bir describe: yalnız bu ipucunun
// GERÇEKTEN göründüğünü kanıtlar, submit akışına dokunmaz.
describe('ChildForm — GuardiansForm not alanı görünürlük ipucu (G22 final-fix Item B)', () => {
  it('Not alanının altında "tüm velileri tarafından görülebilir" ipucu görünür', () => {
    renderChildForm(
      <ChildForm
        classOptions={[]}
        submitLabel="Kaydet"
        submitting={false}
        onSubmit={vi.fn()}
        defaultValues={gecerliDegerler()}
      />,
    );

    expect(screen.getByText(CHILDREN_METIN.veliler.alanlar.notes.aciklama)).toBeInTheDocument();
  });
});
