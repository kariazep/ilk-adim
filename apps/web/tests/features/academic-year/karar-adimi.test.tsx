// apps/web/tests/features/academic-year/karar-adimi.test.tsx — G67-C Görev 1
// (Sonnet-A). `KararAdimi` (adım 2) SAF bir bileşendir; `KararSatiri`'yi
// İÇİNDE kurar, bu yüzden onun davranışı da (Select seçenekleri, kilit
// sebebi, sentinel'ler) burada, KararAdimi üzerinden dolaylı test edilir —
// distribution/oneri-adimi.test.tsx'in SinifKarti'yi dolaylı test etme
// kalıbı AYNEN.
import { describe, it, expect, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { KararAdimi } from '../../../src/features/academic-year/components/karar-adimi';
import { ACADEMIC_YEAR_METIN } from '../../../src/features/academic-year/messages';
import type {
  KararAdimiProps,
  PlanSatiri,
  PlanSinifOzeti,
  KararGorunumu,
  KararKilidi,
} from '../../../src/features/academic-year/tipler';

// plan-adimi.test.tsx / oneri-adimi.test.tsx İLE AYNI polyfill — jsdom Radix
// Select/Pointer Events API'lerini tanımaz.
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

const PLAN_A: PlanSatiri = {
  key: 'plan-a',
  name: 'Kelebekler',
  capacity: 15,
  ageGroup: '4-5 yaş',
  locationId: 'loc1',
  shift: 'sabah',
  color: null,
  sourceClassId: 'src-1',
  kaynakAd: 'Kelebekler (2026-2027)',
};

// Papatyalar HER çocuk için "dolu" sayılır (kararKilidi fikstürü) — kilitli
// Select seçeneği testi bunun üzerinden kurulur.
const PLAN_B: PlanSatiri = {
  key: 'plan-b',
  name: 'Papatyalar',
  capacity: 0,
  ageGroup: null,
  locationId: 'loc1',
  shift: null,
  color: null,
  sourceClassId: null,
  kaynakAd: null,
};

const PLAN: PlanSatiri[] = [PLAN_A, PLAN_B];

const GORUNUM_1: KararGorunumu = {
  cocuk: {
    childId: 'child-1',
    firstName: 'Zeynep',
    lastName: 'Kara',
    birthDate: '2021-05-01',
    gender: 'female',
    specialEducation: false,
    status: 'active',
    classId: 'src-1',
    familyKey: 'fam-1',
  },
  yas: 5,
  karar: 'terfi',
  classKey: 'plan-a',
  kardes: true,
  izinli: false,
};

const SINIF_OZETLERI: PlanSinifOzeti[] = [
  { sinif: PLAN_A, satirlar: [GORUNUM_1], ozet: { sayi: 1, kiz: 1, erkek: 0, ozelEgitim: 0 } },
];

const kararKilidi: KararKilidi = (_childId, karar, classKey) => {
  if (karar === 'terfi' && classKey === 'plan-b') return 'kapasite';
  return null;
};

function baseProps(overrides: Partial<KararAdimiProps> = {}): KararAdimiProps {
  return {
    plan: PLAN,
    kurallar: { cinsiyet: true, yas: true, kardes: true, ozelEgitimTavan: null },
    onKurallar: vi.fn(),
    sinifOzetleri: SINIF_OZETLERI,
    mezunlar: [],
    ayrilanlar: [],
    sinifsizlar: [],
    oneriVar: true,
    uretiliyor: false,
    kaydediliyor: false,
    kirli: false,
    kararKilidi,
    onOneriUret: vi.fn(),
    onYenidenUret: vi.fn(),
    onKarar: vi.fn(),
    onTaslakKaydet: vi.fn(),
    onPlanaDon: vi.fn(),
    onIleri: vi.fn(),
    ...overrides,
  };
}

describe('KararAdimi', () => {
  it('1) oneriVar=false iken "Öneri üret" görünür, tıklayınca onOneriUret çağrılır', async () => {
    const user = userEvent.setup();
    const onOneriUret = vi.fn();
    render(<KararAdimi {...baseProps({ oneriVar: false, onOneriUret })} />);
    expect(screen.queryByRole('button', { name: ACADEMIC_YEAR_METIN.karar.yenidenUret })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: ACADEMIC_YEAR_METIN.karar.oneriUret }));
    expect(onOneriUret).toHaveBeenCalledTimes(1);
  });

  it('2) oneriVar=true iken "Yeniden üret" görünür, tıklayınca onYenidenUret çağrılır', async () => {
    const user = userEvent.setup();
    const onYenidenUret = vi.fn();
    render(<KararAdimi {...baseProps({ oneriVar: true, onYenidenUret })} />);
    expect(screen.queryByRole('button', { name: ACADEMIC_YEAR_METIN.karar.oneriUret })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: ACADEMIC_YEAR_METIN.karar.yenidenUret }));
    expect(onYenidenUret).toHaveBeenCalledTimes(1);
  });

  it('3) kural checkbox\'ı tıklayınca onKurallar çağrılır', async () => {
    const user = userEvent.setup();
    const onKurallar = vi.fn();
    render(<KararAdimi {...baseProps({ onKurallar, kurallar: { cinsiyet: false, yas: true, kardes: true, ozelEgitimTavan: null } })} />);
    await user.click(screen.getByRole('checkbox', { name: ACADEMIC_YEAR_METIN.kurallar.cinsiyet }));
    expect(onKurallar).toHaveBeenCalledWith({ cinsiyet: true });
  });

  it('4) sınıf kartı karar.sinifKarti.doluluk metnini gösterir', () => {
    render(<KararAdimi {...baseProps()} />);
    expect(screen.getByRole('heading', { name: PLAN_A.name })).toBeInTheDocument();
    expect(screen.getByText(ACADEMIC_YEAR_METIN.karar.sinifKarti.doluluk(1, 15))).toBeInTheDocument();
  });

  it('5) kararKilidi sebep döndüren plan seçeneği disabled ve sebep metni etikette görünür', async () => {
    const user = userEvent.setup();
    render(<KararAdimi {...baseProps()} />);
    const secici = screen.getByRole('combobox', {
      name: ACADEMIC_YEAR_METIN.karar.satir.kararEtiketi('Zeynep Kara'),
    });
    await user.click(secici);
    const listbox = await screen.findByRole('listbox');
    const secenek = within(listbox).getByRole('option', {
      name: new RegExp(`${PLAN_B.name}.*${ACADEMIC_YEAR_METIN.karar.kilit.kapasite}`),
    });
    expect(secenek).toHaveAttribute('aria-disabled', 'true');
  });

  it('6) Sınıfsız/Mezun/Ayrıldı seçimi onKarar(childId, karar, null) çağırır', async () => {
    const user = userEvent.setup();
    const onKarar = vi.fn();
    render(<KararAdimi {...baseProps({ onKarar })} />);
    const secici = screen.getByRole('combobox', {
      name: ACADEMIC_YEAR_METIN.karar.satir.kararEtiketi('Zeynep Kara'),
    });

    await user.click(secici);
    let listbox = await screen.findByRole('listbox');
    await user.click(within(listbox).getByRole('option', { name: ACADEMIC_YEAR_METIN.karar.secenekler.sinifsiz }));
    expect(onKarar).toHaveBeenLastCalledWith('child-1', 'sinifsiz', null);

    await user.click(secici);
    listbox = await screen.findByRole('listbox');
    await user.click(within(listbox).getByRole('option', { name: ACADEMIC_YEAR_METIN.karar.secenekler.mezun }));
    expect(onKarar).toHaveBeenLastCalledWith('child-1', 'mezun', null);

    await user.click(secici);
    listbox = await screen.findByRole('listbox');
    await user.click(within(listbox).getByRole('option', { name: ACADEMIC_YEAR_METIN.karar.secenekler.ayrildi }));
    expect(onKarar).toHaveBeenLastCalledWith('child-1', 'ayrildi', null);
  });

  it('7) mezun/ayrıldı/sınıfsız dizileri boşken bölüm başlıkları render EDİLMEZ, doluyken edilir', () => {
    const { rerender } = render(<KararAdimi {...baseProps({ mezunlar: [], ayrilanlar: [], sinifsizlar: [] })} />);
    expect(screen.queryByRole('heading', { name: ACADEMIC_YEAR_METIN.karar.bolumler.mezun })).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: ACADEMIC_YEAR_METIN.karar.bolumler.ayrildi })).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: ACADEMIC_YEAR_METIN.karar.bolumler.sinifsiz })).not.toBeInTheDocument();

    const dolu: KararGorunumu = { ...GORUNUM_1, cocuk: { ...GORUNUM_1.cocuk, childId: 'child-2' } };
    rerender(<KararAdimi {...baseProps({ mezunlar: [dolu], ayrilanlar: [dolu], sinifsizlar: [dolu] })} />);
    expect(screen.getByRole('heading', { name: ACADEMIC_YEAR_METIN.karar.bolumler.mezun })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: ACADEMIC_YEAR_METIN.karar.bolumler.ayrildi })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: ACADEMIC_YEAR_METIN.karar.bolumler.sinifsiz })).toBeInTheDocument();
  });

  it('8) kirli=true iken "Plana dön" onay diyaloğu açar, onayda onPlanaDon çağrılır', async () => {
    const user = userEvent.setup();
    const onPlanaDon = vi.fn();
    render(<KararAdimi {...baseProps({ kirli: true, onPlanaDon })} />);
    await user.click(screen.getByRole('button', { name: ACADEMIC_YEAR_METIN.karar.kapsamaDon }));
    expect(onPlanaDon).not.toHaveBeenCalled();
    expect(await screen.findByText(ACADEMIC_YEAR_METIN.karar.kapsamaDonOnay.aciklama)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: ACADEMIC_YEAR_METIN.karar.kapsamaDonOnay.onayla }));
    expect(onPlanaDon).toHaveBeenCalledTimes(1);
  });

  it('kirli=false iken "Plana dön" DOĞRUDAN onPlanaDon çağırır (onay diyaloğu açılmaz)', async () => {
    const user = userEvent.setup();
    const onPlanaDon = vi.fn();
    render(<KararAdimi {...baseProps({ kirli: false, onPlanaDon })} />);
    await user.click(screen.getByRole('button', { name: ACADEMIC_YEAR_METIN.karar.kapsamaDon }));
    expect(onPlanaDon).toHaveBeenCalledTimes(1);
    expect(screen.queryByText(ACADEMIC_YEAR_METIN.karar.kapsamaDonOnay.aciklama)).not.toBeInTheDocument();
  });

  it('9) oneriVar=false iken "İleri" disabled VE role=status öğesinde karar.ileriKilit görünür', () => {
    render(<KararAdimi {...baseProps({ oneriVar: false })} />);
    expect(screen.getByRole('button', { name: ACADEMIC_YEAR_METIN.dugmeler.ileri })).toBeDisabled();
    expect(screen.getByRole('status')).toHaveTextContent(ACADEMIC_YEAR_METIN.karar.ileriKilit);
  });

  it('oneriVar=true iken "İleri" tıklanınca onIleri çağrılır', async () => {
    const user = userEvent.setup();
    const onIleri = vi.fn();
    render(<KararAdimi {...baseProps({ oneriVar: true, onIleri })} />);
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: ACADEMIC_YEAR_METIN.dugmeler.ileri }));
    expect(onIleri).toHaveBeenCalledTimes(1);
  });

  it('Taslağı kaydet tıklanınca onTaslakKaydet çağrılır', async () => {
    const user = userEvent.setup();
    const onTaslakKaydet = vi.fn();
    render(<KararAdimi {...baseProps({ onTaslakKaydet })} />);
    await user.click(screen.getByRole('button', { name: ACADEMIC_YEAR_METIN.karar.taslakKaydet }));
    expect(onTaslakKaydet).toHaveBeenCalledTimes(1);
  });

  // G67-D1 (Sonnet-B; B7) — mezun/ayrıldı/sınıfsız bölümleri artık sınıf
  // kartlarıyla AYNI görsel dilde: `Card` kökü (`rounded-2xl`) altında
  // `CardTitle` (G93-B'den itibaren varsayılan h2) başlık VE satırlar (`li`)
  // AYNI kart içinde — yalnız metin varlığı DEĞİL, DOM ilişkisi doğrulanır.
  it('11) mezun/ayrıldı/sınıfsız bölümleri Card içinde render edilir (h2 kart başlığı + AYNI kart kökünde li satırları)', () => {
    const dolu: KararGorunumu = { ...GORUNUM_1, cocuk: { ...GORUNUM_1.cocuk, childId: 'child-2' } };
    render(<KararAdimi {...baseProps({ mezunlar: [dolu], ayrilanlar: [dolu], sinifsizlar: [dolu] })} />);

    for (const baslikMetni of [
      ACADEMIC_YEAR_METIN.karar.bolumler.mezun,
      ACADEMIC_YEAR_METIN.karar.bolumler.ayrildi,
      ACADEMIC_YEAR_METIN.karar.bolumler.sinifsiz,
    ]) {
      // G93-B — CardTitle varsayılanı h3'ten h2'ye değişti (teknik-mimari.md
      // §9.4 md.13); bu bekçi CardTitle KAYNAKLI olduğu için düzeltildi.
      const baslik = screen.getByRole('heading', { name: baslikMetni, level: 2 });
      const kartKoku = baslik.closest('.rounded-2xl') as HTMLElement;
      expect(kartKoku).not.toBeNull();
      // Satırlar (KararSatiri'nin `li`si) AYNI kart kökünün İÇİNDE olmalı —
      // başlık ile liste çıplak kardeş `<div>`ler DEĞİL, tek Card bileşimi.
      expect(within(kartKoku).getAllByRole('listitem').length).toBeGreaterThan(0);
    }
  });
});
