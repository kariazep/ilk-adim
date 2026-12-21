// apps/web/tests/features/finance-kalem-secici.test.tsx
// G99 Koşu C (C2/C7) — features/finance/components/kalem-secici.tsx: SAF grup
// kurucusu `kalemGruplari` (sık kullanılanlar, tür süzgeci, pasif kalem kuralı,
// grup sırası) ve `KalemSecici` bileşeni (Radix Select, gruplu seçenekler).
// Kalem adları KATALOG fikstüründen gelir (kodda sabit değildir); grup başlıkları
// @shared/finance'in EXPENSE_CATEGORIES / INCOME_CATEGORIES etiketleridir.
//
// jsdom + Radix Select: pointer-capture ve scrollIntoView yamaları dosya-yerel
// (tests/routes/finance-analytics.test.tsx kalıbı). Radix Select aynı değere
// sahip iki SelectItem'de seçili metni tetiğe İKİ kez basar ve
// getByRole('option', { name }) çift eşleşir — bu yüzden "her kalem listede TEK
// kez" iddiası hem saf kurucuda hem bileşende ayrıca ölçülür.
//
// G99 Koşu C-D1 — uzun kalem adı açılan listeyi 320 px görünüm alanının dışına
// taşırıyordu: liste kutusu Radix'in kullanılabilir genişlik değişkeniyle
// sınırlanır, seçenekler satır kaydırır. jsdom'da yalnız sınıf varlığı ölçülür;
// piksel ölçümü gerçek tarayıcıda (Opus kapısı) yapılır.
//
// G99 Koşu F — liste yüksekliği de Radix'in kullanılabilir yükseklik değişkeniyle
// sınırlanır (en çok 24rem); pencerenin ortasındaki tetikte liste artık taşmaz.
import { describe, it, expect, vi } from 'vitest';
import type { ComponentProps } from 'react';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  EXPENSE_CATEGORIES,
  EXPENSE_CATEGORY_SLUGS,
  INCOME_CATEGORIES,
  type FinanceItem,
} from '@shared/finance';
import { KalemSecici, kalemGruplari } from '../../src/features/finance/components/kalem-secici';
import { FINANCE_METIN } from '../../src/features/finance/messages';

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

// Sistem tohumundan (20261001100000_g99_finans_kalem_katalogu.sql) kesit; sıra
// bilerek karışık verilir (kurucunun kendi sıralaması ölçülsün).
const KATALOG: FinanceItem[] = [
  kalem('icme-suyu', 'İçme suyu', { sira: 30 }),
  kalem('gida-alimi', 'Gıda ve mutfak malzemesi', { sira: 10 }),
  kalem('su-faturasi', 'Su', { grup: 'fatura-kira', sira: 50 }),
  kalem('elektrik', 'Elektrik', { grup: 'fatura-kira', sira: 30 }),
  kalem('bina-kirasi', 'Bina kirası', { grup: 'fatura-kira', sira: 10, varsayilanBelgeTuru: 'dekont' }),
  kalem('eski-kalem', 'Eski kalem', { grup: 'fatura-kira', sira: 20, aktif: false }),
  kalem('maas-ucret', 'Maaş ve ücretler', { grup: 'personel-maas', sira: 10, varsayilanBelgeTuru: 'dekont' }),
  kalem('nakdi-bagis', 'Nakdi bağış', { tur: 'gelir', grup: 'bagis', varsayilanBelgeTuru: 'makbuz' }),
  kalem('kermes-geliri', 'Kermes geliri', { tur: 'gelir', grup: 'kermes-oab', varsayilanBelgeTuru: 'makbuz' }),
];

const GIDER_SIK = FINANCE_METIN.ekle.alanlar.kalem.sikKullanilanlar;
const GELIR_SIK = FINANCE_METIN.gelirEkle.alanlar.kalem.sikKullanilanlar;

type Gruplar = ReturnType<typeof kalemGruplari>;

function duzSlug(gruplar: Gruplar): string[] {
  return gruplar.flatMap((grup) => grup.kalemler.map((k) => k.slug));
}

function basliklar(gruplar: Gruplar): string[] {
  return gruplar.map((grup) => grup.baslik);
}

function grupKalemleri(gruplar: Gruplar, baslik: string): string[] {
  return gruplar.find((grup) => grup.baslik === baslik)?.kalemler.map((k) => k.slug) ?? [];
}

describe('kalemGruplari — sık kullanılanlar', () => {
  it('sık kullanılanlar İLK gruptur ve kalemler VERİLEN sırada gelir', () => {
    const gruplar = kalemGruplari('gider', KATALOG, ['elektrik', 'gida-alimi'], '');

    expect(gruplar[0].baslik).toBe(GIDER_SIK);
    expect(gruplar[0].kalemler.map((k) => k.slug)).toEqual(['elektrik', 'gida-alimi']);
  });

  it('yalnız AKTİF ve AYNI türden kalemler girer (pasif, başka tür ve katalogda olmayan elenir)', () => {
    const gruplar = kalemGruplari('gider', KATALOG, ['eski-kalem', 'nakdi-bagis', 'elektrik', 'katalogda-yok'], '');

    expect(grupKalemleri(gruplar, GIDER_SIK)).toEqual(['elektrik']);
  });

  it('tekrar eden sık kalem bir kez görünür', () => {
    const gruplar = kalemGruplari('gider', KATALOG, ['elektrik', 'elektrik', 'gida-alimi'], '');

    expect(grupKalemleri(gruplar, GIDER_SIK)).toEqual(['elektrik', 'gida-alimi']);
  });

  it('sık kalem kendi grubunda YİNELENMEZ — her kalem listede TEK kez', () => {
    const gruplar = kalemGruplari('gider', KATALOG, ['elektrik', 'gida-alimi'], '');
    const tum = duzSlug(gruplar);

    expect(new Set(tum).size).toBe(tum.length);
    expect(grupKalemleri(gruplar, 'Fatura/Kira')).not.toContain('elektrik');
    expect(grupKalemleri(gruplar, 'Mutfak/Gıda')).toEqual(['icme-suyu']);
  });

  it('sık liste boşsa "Sık kullanılanlar" grubu YOKTUR', () => {
    const gruplar = kalemGruplari('gider', KATALOG, [], '');

    expect(basliklar(gruplar)).not.toContain(GIDER_SIK);
    expect(gruplar[0].baslik).toBe('Mutfak/Gıda');
  });

  it('sıklığı yalnız pasif kalemlerden oluşan liste de grubu oluşturmaz', () => {
    const gruplar = kalemGruplari('gider', KATALOG, ['eski-kalem'], '');

    expect(basliklar(gruplar)).not.toContain(GIDER_SIK);
  });
});

describe('kalemGruplari — pasif kalem kuralı', () => {
  it('pasif kalem seçili DEĞİLSE listede yoktur', () => {
    const gruplar = kalemGruplari('gider', KATALOG, [], '');

    expect(duzSlug(gruplar)).not.toContain('eski-kalem');
  });

  it('pasif kalem seçiliyse KENDİ grubunda sira sırasıyla yer alır', () => {
    const gruplar = kalemGruplari('gider', KATALOG, [], 'eski-kalem');

    expect(grupKalemleri(gruplar, 'Fatura/Kira')).toEqual(['bina-kirasi', 'eski-kalem', 'elektrik', 'su-faturasi']);
  });

  it('seçili pasif kalem sık listede olsa da sık gruba GİRMEZ, kendi grubunda kalır', () => {
    const gruplar = kalemGruplari('gider', KATALOG, ['eski-kalem', 'elektrik'], 'eski-kalem');

    expect(grupKalemleri(gruplar, GIDER_SIK)).toEqual(['elektrik']);
    expect(grupKalemleri(gruplar, 'Fatura/Kira')).toContain('eski-kalem');
  });

  it('başka pasif kalem seçili olmayınca eklenmez (yalnız SEÇİLİ pasif gösterilir)', () => {
    const pasifler = [
      kalem('eski-bir', 'Eski bir', { aktif: false }),
      kalem('eski-iki', 'Eski iki', { aktif: false }),
      kalem('aktif-bir', 'Aktif bir'),
    ];
    const gruplar = kalemGruplari('gider', pasifler, [], 'eski-bir');

    expect(duzSlug(gruplar).sort()).toEqual(['aktif-bir', 'eski-bir']);
  });
});

describe('kalemGruplari — tür, grup sırası ve içerik', () => {
  it('başka türün kalemi listede yoktur (gider listesinde gelir, gelir listesinde gider)', () => {
    expect(duzSlug(kalemGruplari('gider', KATALOG, [], ''))).not.toContain('nakdi-bagis');
    expect(duzSlug(kalemGruplari('gelir', KATALOG, [], ''))).not.toContain('elektrik');
  });

  it('grup sırası EXPENSE_CATEGORY_SLUGS sırasıdır (Mutfak/Gıda, Fatura/Kira, Personel/Maaş)', () => {
    const gruplar = kalemGruplari('gider', KATALOG, [], '');
    const beklenen = EXPENSE_CATEGORY_SLUGS.filter((slug) =>
      ['mutfak-gida', 'fatura-kira', 'personel-maas'].includes(slug),
    ).map((slug) => EXPENSE_CATEGORIES.find((g) => g.slug === slug)?.etiket);

    expect(basliklar(gruplar)).toEqual(beklenen);
    expect(basliklar(gruplar).indexOf('Mutfak/Gıda')).toBeLessThan(basliklar(gruplar).indexOf('Fatura/Kira'));
  });

  it('kalemi olmayan grup atlanır (Kırtasiye/Eğitim başlığı yok)', () => {
    expect(basliklar(kalemGruplari('gider', KATALOG, [], ''))).not.toContain('Kırtasiye/Eğitim');
  });

  it('grup içinde sira ARTAN sıralanır (katalog sırası karışık verilse de)', () => {
    const gruplar = kalemGruplari('gider', KATALOG, [], '');

    expect(grupKalemleri(gruplar, 'Mutfak/Gıda')).toEqual(['gida-alimi', 'icme-suyu']);
    expect(grupKalemleri(gruplar, 'Fatura/Kira')).toEqual(['bina-kirasi', 'elektrik', 'su-faturasi']);
  });

  it('eşit sira durumunda etiket Türkçe sıralanır (Işık lambası, İpek perdeden önce)', () => {
    const katalog = [
      kalem('ipek-perde', 'İpek perde', { sira: 10 }),
      kalem('isik-lambasi', 'Işık lambası', { sira: 10 }),
      kalem('cam-silme', 'Cam silme', { sira: 5 }),
    ];

    expect(duzSlug(kalemGruplari('gider', katalog, [], ''))).toEqual(['cam-silme', 'isik-lambasi', 'ipek-perde']);
  });

  it('grubu türün grup listesinde olmayan kalem yok sayılır', () => {
    const katalog = [
      kalem('gecerli-gider', 'Geçerli gider'),
      kalem('yanlis-gider', 'Yanlış grup', { grup: 'bagis' }),
      kalem('gecerli-gelir', 'Geçerli gelir', { tur: 'gelir', grup: 'bagis' }),
      kalem('yanlis-gelir', 'Yanlış gelir', { tur: 'gelir', grup: 'mutfak-gida' }),
    ];

    expect(duzSlug(kalemGruplari('gider', katalog, [], ''))).toEqual(['gecerli-gider']);
    expect(duzSlug(kalemGruplari('gelir', katalog, [], ''))).toEqual(['gecerli-gelir']);
  });

  it('katalog boşsa grup yoktur', () => {
    expect(kalemGruplari('gider', [], ['elektrik'], '')).toEqual([]);
  });

  it('gelir türünde başlıklar INCOME_CATEGORIES etiketleridir; Aidat başlığı yoktur', () => {
    const gruplar = kalemGruplari('gelir', KATALOG, [], '');
    const gelirEtiketleri = INCOME_CATEGORIES.map((g) => g.etiket);

    expect(basliklar(gruplar)).toEqual(['Bağış', 'Kermes/OAB']);
    for (const baslik of basliklar(gruplar)) expect(gelirEtiketleri).toContain(baslik);
    expect(basliklar(gruplar).join('|')).not.toMatch(/Aidat/);
  });

  it('gelir türünde sık başlığı gelirEkle metninden gelir ve sık kalem kendi grubundan çıkar', () => {
    const gruplar = kalemGruplari('gelir', KATALOG, ['kermes-geliri'], '');

    expect(basliklar(gruplar)).toEqual([GELIR_SIK, 'Bağış']);
    expect(grupKalemleri(gruplar, GELIR_SIK)).toEqual(['kermes-geliri']);
  });
});

type SeciciProps = ComponentProps<typeof KalemSecici>;

function renderSecici(ek: Partial<SeciciProps> = {}) {
  const onChange = vi.fn();
  render(<KalemSecici tur="gider" items={KATALOG} sikKullanilanlar={[]} value="" onChange={onChange} {...ek} />);
  return { onChange, tetik: screen.getByTestId('kalem-secici') };
}

describe('KalemSecici — bileşen', () => {
  it('tetik combobox rolündedir ve değer boşken yer tutucuyu gösterir', () => {
    const { tetik } = renderSecici();

    expect(tetik).toHaveAttribute('role', 'combobox');
    expect(tetik).toHaveTextContent(FINANCE_METIN.ekle.alanlar.kalem.yerTutucu);
  });

  it('açılınca gruplu seçenekler görünür; seçenek tıklanınca onChange(slug) çağrılır', async () => {
    const user = userEvent.setup();
    const { onChange, tetik } = renderSecici();

    await user.click(tetik);
    const liste = await screen.findByRole('listbox');
    expect(within(liste).getByText('Mutfak/Gıda')).toBeInTheDocument();
    expect(within(liste).getByText('Fatura/Kira')).toBeInTheDocument();

    await user.click(within(liste).getByRole('option', { name: 'Elektrik' }));

    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith('elektrik');
  });

  it('sık kalem listede TEK seçenektir, "Sık kullanılanlar" başlığı altında ve en üsttedir', async () => {
    const user = userEvent.setup();
    const { tetik } = renderSecici({ sikKullanilanlar: ['elektrik'] });

    await user.click(tetik);
    const liste = await screen.findByRole('listbox');

    expect(within(liste).getByText(GIDER_SIK)).toBeInTheDocument();
    expect(within(liste).getAllByRole('option', { name: 'Elektrik' })).toHaveLength(1);
    expect(within(liste).getAllByRole('option')[0]).toHaveTextContent('Elektrik');
  });

  it('seçili aktif kalem tetikte adıyla görünür', async () => {
    const { tetik } = renderSecici({ value: 'elektrik' });

    await waitFor(() => expect(tetik).toHaveTextContent('Elektrik'));
    expect(tetik).not.toHaveTextContent(FINANCE_METIN.ekle.alanlar.kalem.yerTutucu);
  });

  it('seçili pasif kalem tetikte "(pasif)" ekiyle görünür', async () => {
    const pasifKatalog = KATALOG.map((k) => (k.slug === 'elektrik' ? { ...k, aktif: false } : k));
    const { tetik } = renderSecici({ items: pasifKatalog, value: 'elektrik' });

    await waitFor(() => expect(tetik).toHaveTextContent('Elektrik ' + FINANCE_METIN.ekle.alanlar.kalem.pasif));
  });

  it('pasif kalem seçili değilse açılan listede seçenek olarak YOKTUR', async () => {
    const user = userEvent.setup();
    const { tetik } = renderSecici();

    await user.click(tetik);
    const liste = await screen.findByRole('listbox');

    expect(within(liste).queryByRole('option', { name: /Eski kalem/ })).not.toBeInTheDocument();
  });

  it('pasif kalem seçiliyken açılan listede "(pasif)" ekli TEK seçenek vardır', async () => {
    const user = userEvent.setup();
    const { tetik } = renderSecici({ value: 'eski-kalem' });

    await user.click(tetik);
    const liste = await screen.findByRole('listbox');

    expect(
      within(liste).getAllByRole('option', { name: 'Eski kalem ' + FINANCE_METIN.ekle.alanlar.kalem.pasif }),
    ).toHaveLength(1);
  });

  it('gelir türünde yer tutucu, sık başlığı ve seçenekler gelir tarafındandır', async () => {
    const user = userEvent.setup();
    const { tetik } = renderSecici({ tur: 'gelir', sikKullanilanlar: ['nakdi-bagis'] });

    expect(tetik).toHaveTextContent(FINANCE_METIN.gelirEkle.alanlar.kalem.yerTutucu);
    await user.click(tetik);
    const liste = await screen.findByRole('listbox');

    expect(within(liste).getByText(GELIR_SIK)).toBeInTheDocument();
    expect(within(liste).getByRole('option', { name: 'Nakdi bağış' })).toBeInTheDocument();
    expect(within(liste).getByRole('option', { name: 'Kermes geliri' })).toBeInTheDocument();
    expect(within(liste).queryByRole('option', { name: 'Elektrik' })).not.toBeInTheDocument();
  });

  it('disabled, error, id ve aria-describedby tetiğe geçer', () => {
    const { tetik } = renderSecici({ disabled: true, error: true, id: 'kalem-alani', 'aria-describedby': 'kalem-hata' });

    expect(tetik).toBeDisabled();
    expect(tetik).toHaveAttribute('aria-invalid', 'true');
    expect(tetik).toHaveAttribute('id', 'kalem-alani');
    expect(tetik).toHaveAttribute('aria-describedby', 'kalem-hata');
  });

  it('odak tetikten çıkınca onBlur çağrılır', () => {
    const onBlur = vi.fn();
    const { tetik } = renderSecici({ onBlur });

    fireEvent.blur(tetik);

    expect(onBlur).toHaveBeenCalledTimes(1);
  });

  // G99 Koşu C-D1 (320 px taşması): liste kutusu kullanılabilir genişlikle sınırlanır
  // (alt sınır tetik genişliği) ve HER seçenek satır kaydırır — sabit h-11 yerine min-h-11.
  it('açılan liste kullanılabilir genişlikle sınırlanır ve her seçenek satır kaydırır (sabit yükseklik yok)', async () => {
    const user = userEvent.setup();
    const { tetik } = renderSecici();

    await user.click(tetik);
    const liste = await screen.findByRole('listbox');

    expect(liste).toHaveClass('max-w-[var(--radix-select-content-available-width)]');
    expect(liste).toHaveClass('min-w-[var(--radix-select-trigger-width)]');
    const secenekler = within(liste).getAllByRole('option');
    expect(secenekler).toHaveLength(duzSlug(kalemGruplari('gider', KATALOG, [], '')).length);
    for (const secenek of secenekler) {
      expect(secenek).toHaveClass('whitespace-normal');
      expect(secenek).toHaveClass('min-h-11');
      expect(secenek).not.toHaveClass('h-11');
    }
  });

  // G99 Koşu F — 1280 × 720'de tetik pencerenin ortasındayken 15 seçenekli liste
  // pencereden taşıyordu (son seçenek fareyle seçilemiyordu): eski sabit üst sınır
  // kullanılabilir yüksekliği hesaba katmıyordu. jsdom'da yalnız sınıf ölçülür;
  // piksel ölçümü gerçek tarayıcıda (Opus kapısı) yapılır.
  it('açılan liste kullanılabilir yükseklikle sınırlanır (en çok 24rem — pencereden taşmaz)', async () => {
    const user = userEvent.setup();
    const { tetik } = renderSecici();

    await user.click(tetik);
    const liste = await screen.findByRole('listbox');

    expect(liste).toHaveClass('max-h-[min(24rem,var(--radix-select-content-available-height))]');
    expect(liste).not.toHaveClass('max-h-96');
  });
});
