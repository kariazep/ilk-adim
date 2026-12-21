// apps/web/tests/features/finance-kalem-katalog.test.tsx
// G99 Koşu D (D1/D4) — Kalemler paneli: features/finance/components/kalem-katalog-sheet.tsx
// (Sheet, gider/gelir sekmeleri, gruplu kalem listesi, Aktif anahtarı, Yeni kalem / Düzenle
// görünümü) ve kalem-formu.tsx (Radix Select + react-hook-form + financeItemSchema).
// saveFinanceItem mock'lanır (gerçek supabase istemcisine düşmesin); kalem adları KATALOG
// fikstüründen gelir (kodda sabit değildir), grup başlıkları @shared/finance etiketleridir.
//
// Sıralama fikstürü bilerek zorlayıcıdır: eşit `sira`lı iki çift vardır ve dizideki sıraları
// beklenen sıranın TERSİDİR — ikincil sıralama (etiket, Türkçe) olmadan test kırılır. 'Ihlamur'
// ile 'İçme' çifti Türkçe harf sırasını (I < İ) kök (root) karşılaştırmasından ayırır.
//
// jsdom + Radix: pointer-capture ve scrollIntoView yamaları dosya-yerel
// (tests/routes/finance-analytics.test.tsx kalıbı).
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { useState } from 'react';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClientProvider, type QueryClient } from '@tanstack/react-query';
import { INCOME_CATEGORIES, grupListesi, type FinanceItem } from '@shared/finance';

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

vi.mock('../../src/features/finance/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../src/features/finance/api')>()),
  saveFinanceItem: vi.fn(),
}));

import { saveFinanceItem, financeKeys } from '../../src/features/finance/api';
import { grupEtiketi } from '../../src/features/finance/components/kalem-secici';
import { KalemKatalogSheet } from '../../src/features/finance/components/kalem-katalog-sheet';
import { FINANCE_METIN } from '../../src/features/finance/messages';
import { createQueryClient } from '../../src/lib/query';
import { Toaster } from '../../src/components/ui/toast';
import { Button } from '../../src/components/ui/button';

const mockedSave = vi.mocked(saveFinanceItem);
const { kalemler } = FINANCE_METIN;

type Kullanici = ReturnType<typeof userEvent.setup>;

function kalem(slug: string, etiket: string, ek: Partial<FinanceItem> = {}): FinanceItem {
  return {
    slug,
    tur: 'gider',
    grup: 'mutfak-gida',
    etiket,
    aciklama: null,
    varsayilanBelgeTuru: 'fatura',
    thpKodu: null,
    sistemTuru: true,
    aktif: true,
    sira: 10,
    ...ek,
  };
}

// Sistem tohumundan kesit + okul-özel kalem + pasif kalem + gelir kalemi. Dizi sırası bilerek
// karışık: liste kendi sıralamasını (grup listesi → sira → Türkçe etiket) kurmak ZORUNDA.
const KATALOG: FinanceItem[] = [
  kalem('elektrik', 'Elektrik', { grup: 'fatura-kira', sira: 30, thpKodu: '793', aciklama: 'Aylık elektrik faturası' }),
  kalem('icme-suyu', 'İçme suyu', { sira: 20, thpKodu: '790.01' }),
  kalem('bina-kirasi', 'Bina kirası', { grup: 'fatura-kira', sira: 10, thpKodu: '770', varsayilanBelgeTuru: 'dekont' }),
  kalem('dogalgaz', 'Doğalgaz', { grup: 'fatura-kira', sira: 30, thpKodu: '793.01' }),
  kalem('ihlamur', 'Ihlamur ve bitki çayı', { sira: 20, thpKodu: '790.02' }),
  kalem('eski-kalem', 'Eski kalem', { grup: 'fatura-kira', sira: 20, thpKodu: '799', aktif: false }),
  kalem('gida-alimi', 'Gıda ve mutfak malzemesi', { sira: 10, thpKodu: '790' }),
  kalem('ozel-1', 'Okul pikniği', { grup: 'diger', sira: 10, sistemTuru: false, varsayilanBelgeTuru: 'makbuz' }),
  kalem('nakdi-bagis', 'Nakdi bağış', { tur: 'gelir', grup: 'bagis', varsayilanBelgeTuru: 'makbuz', thpKodu: '679' }),
];

const GIDER_KALEMLERI = KATALOG.filter((k) => k.tur === 'gider');

function renderSheet(
  opts: { items?: ReadonlyArray<FinanceItem>; queryClient?: QueryClient; onAcikChange?: (acik: boolean) => void } = {},
) {
  const { items = KATALOG, queryClient = createQueryClient(), onAcikChange = vi.fn() } = opts;
  return render(
    <QueryClientProvider client={queryClient}>
      <Toaster />
      <KalemKatalogSheet orgId="org-1" items={items} acik onAcikChange={onAcikChange} />
    </QueryClientProvider>,
  );
}

// Paneli kapatıp yeniden açabilen küçük kapsayıcı (sıfırlama testi için).
function KapatAcKapsayici() {
  const [acik, setAcik] = useState(true);
  return (
    <QueryClientProvider client={createQueryClient()}>
      <Button type="button" onClick={() => setAcik(true)}>
        paneli-yeniden-ac
      </Button>
      <KalemKatalogSheet orgId="org-1" items={KATALOG} acik={acik} onAcikChange={setAcik} />
    </QueryClientProvider>
  );
}

// Radix içeriği (Sheet, Select listesi) tam süit yükü altında 1 sn'lik varsayılan beklemeyi aşabilir:
// bağlanma beklenen yardımcılarda süre 3 sn (testing-library findBy üçüncü argüman).
const BAGLANMA_BEKLEMESI = { timeout: 3000 };

function panel(): Promise<HTMLElement> {
  return screen.findByTestId('kalem-katalog-sheet', {}, BAGLANMA_BEKLEMESI);
}

// Kalemin satırı: o kalemin Aktif anahtarını içeren `kalem-satiri`.
function satirBul(sheet: HTMLElement, etiket: string): HTMLElement {
  const anahtar = within(sheet).getByRole('switch', { name: kalemler.aktifAria(etiket) });
  const satir = anahtar.closest('[data-testid="kalem-satiri"]');
  if (!(satir instanceof HTMLElement)) throw new Error('kalem satırı bulunamadı');
  return satir;
}

// Grup başlığının (h3) bölümündeki kalemlerin Aktif anahtarı adları, ekran sırasıyla.
function grupAnahtarlari(sheet: HTMLElement, baslik: string): Array<string | null> {
  const bolum = within(sheet).getByRole('heading', { level: 3, name: baslik }).closest('section');
  if (!(bolum instanceof HTMLElement)) throw new Error('grup bölümü bulunamadı');
  return within(bolum)
    .getAllByRole('switch')
    .map((anahtar) => anahtar.getAttribute('aria-label'));
}

function aktifAdlari(etiketler: string[]): string[] {
  return etiketler.map((etiket) => kalemler.aktifAria(etiket));
}

function formAlani(form: HTMLElement, etiket: string): HTMLElement {
  return within(form).getByLabelText(etiket, { exact: false });
}

// Radix Select: tetiği tıkla, açılan listedeki seçeneği tıkla.
async function secenekSec(user: Kullanici, tetik: HTMLElement, secenekAdi: string) {
  await user.click(tetik);
  await user.click(await screen.findByRole('option', { name: secenekAdi }, BAGLANMA_BEKLEMESI));
}

async function yeniKalemFormunuAc(user: Kullanici, sheet: HTMLElement): Promise<HTMLElement> {
  await user.click(within(sheet).getByRole('button', { name: kalemler.yeni }));
  return screen.findByTestId('kalem-formu', {}, BAGLANMA_BEKLEMESI);
}

// Yeni kalem formunu geçerli değerlerle doldurur (belge türü varsayılan 'Fatura' kalır).
async function yeniKalemiDoldur(user: Kullanici, form: HTMLElement, ad: string) {
  await secenekSec(user, formAlani(form, kalemler.form.alanlar.grup), grupEtiketi('gider', 'diger'));
  await user.type(formAlani(form, kalemler.form.alanlar.etiket), ad);
}

beforeEach(() => {
  vi.resetAllMocks();
});

describe('KalemKatalogSheet — başlık ve görünüm', () => {
  it('panelde başlık ve açıklama görünür', async () => {
    renderSheet();
    const sheet = await panel();

    expect(within(sheet).getByRole('heading', { name: kalemler.baslik })).toBeInTheDocument();
    expect(within(sheet).getByText(kalemler.aciklama)).toBeInTheDocument();
  });

  it('varsayılan sekme gider: grup başlıkları grup listesi sırasıyla ve yalnız kalemi olan gruplar; gelir kalemi görünmez', async () => {
    renderSheet();
    const sheet = await panel();

    expect(within(sheet).getByRole('tab', { name: kalemler.sekme.gider })).toHaveAttribute('aria-selected', 'true');
    const basliklar = within(sheet)
      .getAllByRole('heading', { level: 3 })
      .map((baslik) => baslik.textContent);
    // Sabit beklenen (kırtasiye, personel vb. kalemsiz gruplar listede YOK)...
    expect(basliklar).toEqual(['Mutfak/Gıda', 'Fatura/Kira', 'Diğer']);
    // ...ve kuralın kendisi: grup listesi sırası.
    const kalemliGruplar = new Set(GIDER_KALEMLERI.map((k) => k.grup));
    expect(basliklar).toEqual(
      grupListesi('gider')
        .filter((grup) => kalemliGruplar.has(grup))
        .map((grup) => grupEtiketi('gider', grup)),
    );
    expect(within(sheet).queryByRole('switch', { name: kalemler.aktifAria('Nakdi bağış') })).not.toBeInTheDocument();
  });

  it('grup içinde sira artan, eşit sirada Türkçe etiket sırasıyla dizilir; pasif kalem de listelenir', async () => {
    renderSheet();
    const sheet = await panel();

    expect(grupAnahtarlari(sheet, 'Mutfak/Gıda')).toEqual(
      aktifAdlari(['Gıda ve mutfak malzemesi', 'Ihlamur ve bitki çayı', 'İçme suyu']),
    );
    expect(grupAnahtarlari(sheet, 'Fatura/Kira')).toEqual(
      aktifAdlari(['Bina kirası', 'Eski kalem', 'Doğalgaz', 'Elektrik']),
    );
    expect(grupAnahtarlari(sheet, 'Diğer')).toEqual(aktifAdlari(['Okul pikniği']));
  });

  it('gelir sekmesine geçince gelir kalemi görünür, gider kalemleri görünmez', async () => {
    const user = userEvent.setup();
    renderSheet();
    const sheet = await panel();

    await user.click(within(sheet).getByRole('tab', { name: kalemler.sekme.gelir }));

    expect(await within(sheet).findByRole('switch', { name: kalemler.aktifAria('Nakdi bağış') })).toBeInTheDocument();
    expect(within(sheet).queryByRole('switch', { name: kalemler.aktifAria('Elektrik') })).not.toBeInTheDocument();
    expect(
      within(sheet)
        .getAllByRole('heading', { level: 3 })
        .map((baslik) => baslik.textContent),
    ).toEqual(['Bağış']);
  });

  it('türde kalem yoksa "bu türde kalem yok" metni görünür (gelir sekmesi, yalnız gider kalemli katalog)', async () => {
    const user = userEvent.setup();
    renderSheet({ items: GIDER_KALEMLERI });
    const sheet = await panel();

    expect(within(sheet).queryByText(kalemler.bos)).not.toBeInTheDocument();
    await user.click(within(sheet).getByRole('tab', { name: kalemler.sekme.gelir }));

    expect(await within(sheet).findByText(kalemler.bos)).toBeInTheDocument();
    expect(within(sheet).queryAllByTestId('kalem-satiri')).toHaveLength(0);
  });

  it('katalog tümüyle boşsa gider sekmesi de "bu türde kalem yok" der', async () => {
    renderSheet({ items: [] });
    const sheet = await panel();

    expect(within(sheet).getByText(kalemler.bos)).toBeInTheDocument();
  });
});

describe('KalemKatalogSheet — satır içeriği', () => {
  it('sistem kaleminde Sistem pili, belge türü etiketi ve hesap kodu görünür; okul-özel kalemde pil ve hesap kodu yoktur', async () => {
    renderSheet();
    const sheet = await panel();

    const elektrik = satirBul(sheet, 'Elektrik');
    expect(within(elektrik).getByText(kalemler.sistem)).toBeInTheDocument();
    expect(within(elektrik).getByText('Fatura')).toBeInTheDocument();
    expect(within(elektrik).getByText(`${kalemler.thp} 793`)).toBeInTheDocument();
    expect(within(satirBul(sheet, 'Bina kirası')).getByText('Dekont')).toBeInTheDocument();

    const ozel = satirBul(sheet, 'Okul pikniği');
    expect(within(ozel).queryByText(kalemler.sistem)).not.toBeInTheDocument();
    expect(within(ozel).getByText('Makbuz')).toBeInTheDocument();
    expect(within(ozel).queryByText(kalemler.thp, { exact: false })).not.toBeInTheDocument();
  });

  it('her satırda görünür "Aktif" metni ve Düzenle düğmesi vardır; Düzenle düğmesi kalemin adıyla ilişkilidir', async () => {
    renderSheet();
    const sheet = await panel();

    const elektrik = satirBul(sheet, 'Elektrik');
    expect(within(elektrik).getByText(kalemler.aktif)).toBeInTheDocument();
    const duzenle = within(elektrik).getByRole('button', { name: kalemler.duzenle });
    expect(duzenle).toHaveAccessibleDescription('Elektrik');
  });
});

describe('KalemKatalogSheet — Aktif anahtarı', () => {
  it('aktif kalemde anahtar açıktır; tıklayınca TAM yükle aktif=false kaydedilir ve katalog sorgusu geçersiz kılınır', async () => {
    mockedSave.mockResolvedValue('elektrik');
    const user = userEvent.setup();
    const queryClient = createQueryClient();
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');
    renderSheet({ queryClient });
    const sheet = await panel();

    const anahtar = within(sheet).getByRole('switch', { name: kalemler.aktifAria('Elektrik') });
    expect(anahtar).toBeChecked();
    await user.click(anahtar);

    await waitFor(() => expect(mockedSave).toHaveBeenCalledTimes(1));
    expect(mockedSave).toHaveBeenCalledWith('org-1', {
      slug: 'elektrik',
      tur: 'gider',
      grup: 'fatura-kira',
      etiket: 'Elektrik',
      aciklama: 'Aylık elektrik faturası',
      varsayilanBelgeTuru: 'fatura',
      thpKodu: '793',
      aktif: false,
      sira: 30,
    });
    await waitFor(() => expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: financeKeys.items('org-1') }));
  });

  it('pasif kalemde anahtar kapalıdır; tıklayınca aktif=true kaydedilir (boş açıklama undefined gider)', async () => {
    mockedSave.mockResolvedValue('eski-kalem');
    const user = userEvent.setup();
    renderSheet();
    const sheet = await panel();

    const anahtar = within(sheet).getByRole('switch', { name: kalemler.aktifAria('Eski kalem') });
    expect(anahtar).not.toBeChecked();
    await user.click(anahtar);

    await waitFor(() => expect(mockedSave).toHaveBeenCalledTimes(1));
    expect(mockedSave).toHaveBeenCalledWith('org-1', {
      slug: 'eski-kalem',
      tur: 'gider',
      grup: 'fatura-kira',
      etiket: 'Eski kalem',
      aciklama: undefined,
      varsayilanBelgeTuru: 'fatura',
      thpKodu: '799',
      aktif: true,
      sira: 20,
    });
  });

  it('okul-özel kalemde hesap kodu null ise yükte thpKodu undefined gider', async () => {
    mockedSave.mockResolvedValue('ozel-1');
    const user = userEvent.setup();
    renderSheet();
    const sheet = await panel();

    await user.click(within(sheet).getByRole('switch', { name: kalemler.aktifAria('Okul pikniği') }));

    await waitFor(() => expect(mockedSave).toHaveBeenCalledTimes(1));
    const yuk = mockedSave.mock.calls[0][1];
    expect(yuk.thpKodu).toBeUndefined();
    expect(yuk.aciklama).toBeUndefined();
    expect(yuk).toMatchObject({ slug: 'ozel-1', grup: 'diger', varsayilanBelgeTuru: 'makbuz', aktif: false, sira: 10 });
  });

  it('kayıt sürerken o satırın anahtarı devre dışıdır, öbür satırlar etkilenmez', async () => {
    mockedSave.mockReturnValue(new Promise(() => {}));
    const user = userEvent.setup();
    renderSheet();
    const sheet = await panel();

    const anahtar = within(sheet).getByRole('switch', { name: kalemler.aktifAria('Elektrik') });
    await user.click(anahtar);

    await waitFor(() => expect(anahtar).toBeDisabled());
    expect(within(sheet).getByRole('switch', { name: kalemler.aktifAria('Doğalgaz') })).toBeEnabled();
  });

  it('anahtar kaydı başarısızsa hata metni toast olur ve katalog sorgusu geçersiz kılınmaz', async () => {
    mockedSave.mockRejectedValue(new Error('yetkisiz'));
    const user = userEvent.setup();
    const queryClient = createQueryClient();
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');
    renderSheet({ queryClient });
    const sheet = await panel();

    const anahtar = within(sheet).getByRole('switch', { name: kalemler.aktifAria('Elektrik') });
    await user.click(anahtar);

    expect(await screen.findByText(FINANCE_METIN.hatalar.yetkisiz)).toBeInTheDocument();
    expect(invalidateSpy).not.toHaveBeenCalledWith({ queryKey: financeKeys.items('org-1') });
    // Kalem değişmedi: anahtar eski hâlinde ve yeniden kullanılabilir.
    expect(anahtar).toBeChecked();
    await waitFor(() => expect(anahtar).toBeEnabled());
  });
});

describe('KalemKatalogSheet — yeni kalem', () => {
  it('"Yeni kalem" formu açar (başlık "Yeni Kalem"); doldurulup kaydedilince slug OLMADAN tek çağrı yapılır ve liste görünümüne dönülür', async () => {
    mockedSave.mockResolvedValue('ozel-2');
    const user = userEvent.setup();
    const queryClient = createQueryClient();
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');
    renderSheet({ queryClient });
    const sheet = await panel();

    const form = await yeniKalemFormunuAc(user, sheet);
    expect(within(form).getByRole('heading', { level: 3, name: kalemler.form.baslik })).toBeInTheDocument();
    // Form listenin YERİNE geçer.
    expect(within(sheet).queryAllByTestId('kalem-satiri')).toHaveLength(0);

    await secenekSec(user, formAlani(form, kalemler.form.alanlar.grup), 'Diğer');
    await user.type(formAlani(form, kalemler.form.alanlar.etiket), 'Okul gezisi');
    await secenekSec(user, formAlani(form, kalemler.form.alanlar.varsayilanBelgeTuru), 'Makbuz');
    await user.type(formAlani(form, kalemler.form.alanlar.thpKodu), '794');
    await user.click(within(form).getByRole('button', { name: kalemler.form.kaydet }));

    await waitFor(() => expect(mockedSave).toHaveBeenCalledTimes(1));
    const [orgId, yuk] = mockedSave.mock.calls[0];
    expect(orgId).toBe('org-1');
    expect(yuk.slug).toBeUndefined();
    expect(yuk).toMatchObject({
      tur: 'gider',
      grup: 'diger',
      etiket: 'Okul gezisi',
      varsayilanBelgeTuru: 'makbuz',
      thpKodu: '794',
      aktif: true,
      sira: 0,
    });
    expect(await screen.findByText(kalemler.form.basarili)).toBeInTheDocument();
    await waitFor(() => expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: financeKeys.items('org-1') }));
    // Liste görünümüne dönüldü.
    await waitFor(() => expect(screen.queryByTestId('kalem-formu')).not.toBeInTheDocument());
    expect(within(sheet).getAllByTestId('kalem-satiri').length).toBeGreaterThan(0);
  });

  it('gelir sekmesindeyken "Yeni kalem" gelir gruplarını sunar (gider grupları yok)', async () => {
    const user = userEvent.setup();
    renderSheet();
    const sheet = await panel();

    await user.click(within(sheet).getByRole('tab', { name: kalemler.sekme.gelir }));
    const form = await yeniKalemFormunuAc(user, sheet);
    await user.click(formAlani(form, kalemler.form.alanlar.grup));

    const liste = await screen.findByRole('listbox');
    expect(within(liste).getAllByRole('option').map((secenek) => secenek.textContent)).toEqual(
      INCOME_CATEGORIES.map((grup) => grup.etiket),
    );
    expect(within(liste).queryByRole('option', { name: 'Mutfak/Gıda' })).not.toBeInTheDocument();
  });

  it('boş kalem adıyla kaydetmeye çalışınca kayıt çağrısı yapılmaz ve alan hatalı işaretlenir', async () => {
    const user = userEvent.setup();
    renderSheet();
    const sheet = await panel();

    const form = await yeniKalemFormunuAc(user, sheet);
    await secenekSec(user, formAlani(form, kalemler.form.alanlar.grup), 'Diğer');
    await user.click(within(form).getByRole('button', { name: kalemler.form.kaydet }));

    await waitFor(() => expect(formAlani(form, kalemler.form.alanlar.etiket)).toHaveAttribute('aria-invalid', 'true'));
    expect(mockedSave).not.toHaveBeenCalled();
    expect(screen.getByTestId('kalem-formu')).toBeInTheDocument();
  });

  it('grup seçilmeden kaydetmeye çalışınca kayıt çağrısı yapılmaz', async () => {
    const user = userEvent.setup();
    renderSheet();
    const sheet = await panel();

    const form = await yeniKalemFormunuAc(user, sheet);
    await user.type(formAlani(form, kalemler.form.alanlar.etiket), 'Okul gezisi');
    await user.click(within(form).getByRole('button', { name: kalemler.form.kaydet }));

    await waitFor(() => expect(formAlani(form, kalemler.form.alanlar.grup)).toHaveAttribute('aria-invalid', 'true'));
    expect(mockedSave).not.toHaveBeenCalled();
  });

  it('100 özel kalem tavanı (gecersiz_durum) kalem formunun tavan metnini gösterir; form açık kalır', async () => {
    mockedSave.mockRejectedValue(new Error('gecersiz_durum'));
    const user = userEvent.setup();
    renderSheet();
    const sheet = await panel();

    const form = await yeniKalemFormunuAc(user, sheet);
    await yeniKalemiDoldur(user, form, 'Okul gezisi');
    await user.click(within(form).getByRole('button', { name: kalemler.form.kaydet }));

    expect(await screen.findByText(kalemler.form.tavan)).toBeInTheDocument();
    // Genel "durum değişmiş" metni DEĞİL, tavan metni seçilir.
    expect(screen.queryByText(FINANCE_METIN.hatalar.gecersiz_durum)).not.toBeInTheDocument();
    expect(screen.getByTestId('kalem-formu')).toBeInTheDocument();
  });

  it('başka kayıt hatası mapFinanceError metnini gösterir; form açık kalır', async () => {
    mockedSave.mockRejectedValue(new Error('yetkisiz'));
    const user = userEvent.setup();
    renderSheet();
    const sheet = await panel();

    const form = await yeniKalemFormunuAc(user, sheet);
    await yeniKalemiDoldur(user, form, 'Okul gezisi');
    await user.click(within(form).getByRole('button', { name: kalemler.form.kaydet }));

    expect(await screen.findByText(FINANCE_METIN.hatalar.yetkisiz)).toBeInTheDocument();
    expect(screen.queryByText(kalemler.form.tavan)).not.toBeInTheDocument();
    expect(screen.getByTestId('kalem-formu')).toBeInTheDocument();
  });

  it('Vazgeç listeye döner ve kayıt çağrısı yapmaz', async () => {
    const user = userEvent.setup();
    renderSheet();
    const sheet = await panel();

    const form = await yeniKalemFormunuAc(user, sheet);
    await user.type(formAlani(form, kalemler.form.alanlar.etiket), 'Yarım kalan ad');
    await user.click(within(form).getByRole('button', { name: kalemler.form.vazgec }));

    await waitFor(() => expect(screen.queryByTestId('kalem-formu')).not.toBeInTheDocument());
    expect(within(sheet).getAllByTestId('kalem-satiri').length).toBeGreaterThan(0);
    expect(mockedSave).not.toHaveBeenCalled();
  });

  it('yeni kalem formunda Grup seçicisi yer tutucuyu gösterir; seçim yapılınca yer tutucu kalkar, seçilen grup görünür', async () => {
    const user = userEvent.setup();
    renderSheet();
    const sheet = await panel();

    const form = await yeniKalemFormunuAc(user, sheet);
    expect(formAlani(form, kalemler.form.alanlar.grup)).toHaveTextContent(kalemler.form.alanlar.grupYerTutucu);

    await secenekSec(user, formAlani(form, kalemler.form.alanlar.grup), 'Diğer');

    const secilen = formAlani(form, kalemler.form.alanlar.grup);
    await waitFor(() => expect(secilen).toHaveTextContent('Diğer'));
    expect(secilen).not.toHaveTextContent(kalemler.form.alanlar.grupYerTutucu);
  });

  it('THP kodu alanı metin klavyesiyle açılır (inputmode yok): hesap kodu nokta ister, tr yerelinde ondalık klavye virgül verir', async () => {
    const user = userEvent.setup();
    renderSheet();
    const sheet = await panel();

    const form = await yeniKalemFormunuAc(user, sheet);

    expect(formAlani(form, kalemler.form.alanlar.thpKodu)).not.toHaveAttribute('inputmode');
  });
});

describe('KalemKatalogSheet — kalem düzenleme', () => {
  it('Düzenle kalemin değerleriyle dolu formu açar; grup alanı devre dışıdır; kaydedince slug ve kalemin grup/aktif/sira değerleriyle gider', async () => {
    mockedSave.mockResolvedValue('elektrik');
    const user = userEvent.setup();
    renderSheet();
    const sheet = await panel();

    await user.click(within(satirBul(sheet, 'Elektrik')).getByRole('button', { name: kalemler.duzenle }));
    const form = await screen.findByTestId('kalem-formu');

    expect(within(form).getByRole('heading', { level: 3, name: kalemler.form.duzenleBaslik })).toBeInTheDocument();
    expect(formAlani(form, kalemler.form.alanlar.etiket)).toHaveValue('Elektrik');
    expect(formAlani(form, kalemler.form.alanlar.aciklama)).toHaveValue('Aylık elektrik faturası');
    expect(formAlani(form, kalemler.form.alanlar.varsayilanBelgeTuru)).toHaveTextContent('Fatura');
    expect(formAlani(form, kalemler.form.alanlar.thpKodu)).toHaveValue('793');
    const grup = formAlani(form, kalemler.form.alanlar.grup);
    expect(grup).toBeDisabled();
    expect(grup).toHaveTextContent('Fatura/Kira');

    const ad = formAlani(form, kalemler.form.alanlar.etiket);
    await user.clear(ad);
    await user.type(ad, 'Elektrik gideri');
    await user.click(within(form).getByRole('button', { name: kalemler.form.kaydet }));

    await waitFor(() => expect(mockedSave).toHaveBeenCalledTimes(1));
    expect(mockedSave).toHaveBeenCalledWith('org-1', {
      slug: 'elektrik',
      tur: 'gider',
      grup: 'fatura-kira',
      etiket: 'Elektrik gideri',
      aciklama: 'Aylık elektrik faturası',
      varsayilanBelgeTuru: 'fatura',
      thpKodu: '793',
      aktif: true,
      sira: 30,
    });
    expect(await screen.findByText(kalemler.form.basarili)).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByTestId('kalem-formu')).not.toBeInTheDocument());
  });

  it('pasif kalem düzenlenince aktif=false ve sira korunur (tam değiştirme: gönderilmeyen alan varsayılana dönerdi)', async () => {
    mockedSave.mockResolvedValue('eski-kalem');
    const user = userEvent.setup();
    renderSheet();
    const sheet = await panel();

    await user.click(within(satirBul(sheet, 'Eski kalem')).getByRole('button', { name: kalemler.duzenle }));
    const form = await screen.findByTestId('kalem-formu');
    await secenekSec(user, formAlani(form, kalemler.form.alanlar.varsayilanBelgeTuru), 'Dekont');
    await user.click(within(form).getByRole('button', { name: kalemler.form.kaydet }));

    await waitFor(() => expect(mockedSave).toHaveBeenCalledTimes(1));
    expect(mockedSave).toHaveBeenCalledWith('org-1', {
      slug: 'eski-kalem',
      tur: 'gider',
      grup: 'fatura-kira',
      etiket: 'Eski kalem',
      aciklama: '',
      varsayilanBelgeTuru: 'dekont',
      thpKodu: '799',
      aktif: false,
      sira: 20,
    });
  });

  it('gelir kaleminin düzenleme formu gelir türüyle açılır (grup etiketi gelir listesinden)', async () => {
    const user = userEvent.setup();
    renderSheet();
    const sheet = await panel();

    await user.click(within(sheet).getByRole('tab', { name: kalemler.sekme.gelir }));
    await user.click(await within(satirBul(sheet, 'Nakdi bağış')).findByRole('button', { name: kalemler.duzenle }));
    const form = await screen.findByTestId('kalem-formu');

    const grup = formAlani(form, kalemler.form.alanlar.grup);
    expect(grup).toBeDisabled();
    expect(grup).toHaveTextContent('Bağış');
  });
});

describe('KalemKatalogSheet — kapatma', () => {
  it('panel kapatılırken onAcikChange(false) çağrılır', async () => {
    const onAcikChange = vi.fn();
    const user = userEvent.setup();
    renderSheet({ onAcikChange });
    await panel();

    await user.keyboard('{Escape}');

    expect(onAcikChange).toHaveBeenCalledWith(false);
  });

  it('form görünümündeyken kapatılıp yeniden açılan panel liste görünümüyle açılır', async () => {
    const user = userEvent.setup();
    render(<KapatAcKapsayici />);
    const sheet = await panel();

    await yeniKalemFormunuAc(user, sheet);
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByTestId('kalem-katalog-sheet')).not.toBeInTheDocument());

    await user.click(screen.getByRole('button', { name: 'paneli-yeniden-ac' }));
    const yenidenAcilan = await panel();

    expect(within(yenidenAcilan).queryByTestId('kalem-formu')).not.toBeInTheDocument();
    expect(within(yenidenAcilan).getAllByTestId('kalem-satiri').length).toBeGreaterThan(0);
  });
});
