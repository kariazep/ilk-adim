// apps/web/tests/features/academic-year/plan-adimi.test.tsx — G67-C Görev 1
// (Sonnet-A). `PlanAdimi` (adım 1) SAF bir bileşendir (hook/context YOK) —
// provider gerekmez, yalnız prop + `vi.fn()` callback'leri.
import { describe, it, expect, vi } from 'vitest';
import { render, screen, within, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { PlanAdimi } from '../../../src/features/academic-year/components/plan-adimi';
import { ACADEMIC_YEAR_METIN } from '../../../src/features/academic-year/messages';
import type { PlanAdimiProps, PlanSatiri, PlanHatalari } from '../../../src/features/academic-year/tipler';

// oneri-adimi.test.tsx / nakil-dialog.test.tsx İLE AYNI polyfill — jsdom
// Radix Select/Pointer Events API'lerini (hasPointerCapture/setPointerCapture/
// scrollIntoView) tanımaz; userEvent.click(trigger) bunlar YOKSA fırlar.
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

const SATIR_A: PlanSatiri = {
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

const SATIR_B: PlanSatiri = {
  key: 'plan-b',
  name: 'Papatyalar',
  capacity: null,
  ageGroup: null,
  locationId: null,
  shift: null,
  color: null,
  sourceClassId: null,
  kaynakAd: null,
};

function baseProps(overrides: Partial<PlanAdimiProps> = {}): PlanAdimiProps {
  return {
    plan: [SATIR_A, SATIR_B],
    hatalar: {},
    kampusler: [
      { id: 'loc1', ad: 'Merkez' },
      { id: 'loc2', ad: 'Şube' },
    ],
    toYear: '2027-2028',
    onEkle: vi.fn(),
    onSil: vi.fn(),
    onGuncelle: vi.fn(),
    onIleri: vi.fn(),
    ileriKilitli: false,
    ...overrides,
  };
}

describe('PlanAdimi', () => {
  it('1) "Sınıf ekle" düğmesi tıklanınca onEkle çağrılır', async () => {
    const user = userEvent.setup();
    const onEkle = vi.fn();
    render(<PlanAdimi {...baseProps({ onEkle })} />);
    await user.click(screen.getByRole('button', { name: ACADEMIC_YEAR_METIN.plan.sinifEkle }));
    expect(onEkle).toHaveBeenCalledTimes(1);
  });

  it('2) satır "Sil" düğmesi tıklanınca onSil(key) çağrılır', async () => {
    const user = userEvent.setup();
    const onSil = vi.fn();
    render(<PlanAdimi {...baseProps({ onSil })} />);
    // Düğmenin görünen metni ikisinde de AYNI (M.plan.sil) ama `aria-label`
    // (M.plan.satirSilEtiketi(satirNo)) satır numarasına göre AYRIŞIR ve
    // erişilebilir adı BELİRLER (aria-label metin içeriğinin ÖNÜNE geçer) —
    // bu yüzden sorgu erişilebilir ada göre yapılır.
    expect(screen.getAllByText(ACADEMIC_YEAR_METIN.plan.sil)).toHaveLength(2);
    const ikinciSatirSil = screen.getByRole('button', { name: ACADEMIC_YEAR_METIN.plan.satirSilEtiketi(2) });
    await user.click(ikinciSatirSil);
    expect(onSil).toHaveBeenCalledWith('plan-b');
  });

  it('3) ad alanına yazınca onGuncelle(key, { name: ... }) çağrılır', () => {
    const onGuncelle = vi.fn();
    render(<PlanAdimi {...baseProps({ onGuncelle })} />);
    const input = screen.getByLabelText(ACADEMIC_YEAR_METIN.plan.alanEtiketi(ACADEMIC_YEAR_METIN.plan.sutunlar.ad, 1));
    // `PlanAdimi` tamamen kontrollü (value=satir.name) — bu test statik
    // props'la render edildiğinden `userEvent.type`'ın tuş-tuş girişi React'in
    // her commit'te DOM değerini `value` prop'una GERİ ÇEVİRMESİ yüzünden
    // birikmiyor (yalnız son tuş kalıyor); tek bir `fireEvent.change` ile
    // NİHAİ değeri doğrudan doğrulamak distribution/kapsam-adimi.test.tsx'in
    // `ozelEgitimTavanı boş bırak` testindeki `user.clear()` kalıbından
    // FARKLI ama AYNI gerekçeyle (kontrollü input + statik prop) seçildi.
    fireEvent.change(input, { target: { value: 'Yeni Ad' } });
    expect(onGuncelle).toHaveBeenLastCalledWith('plan-a', { name: 'Yeni Ad' });
  });

  it('4) hatalar[key] metinleri role="alert" ile görünür', () => {
    const hatalar: PlanHatalari = {
      'plan-b': [ACADEMIC_YEAR_METIN.plan.dogrulama.adBos, ACADEMIC_YEAR_METIN.plan.dogrulama.kapasiteAralik],
    };
    render(<PlanAdimi {...baseProps({ hatalar })} />);
    const uyarilar = screen.getAllByRole('alert');
    expect(uyarilar).toHaveLength(2);
    expect(uyarilar[0]).toHaveTextContent(ACADEMIC_YEAR_METIN.plan.dogrulama.adBos);
    expect(uyarilar[1]).toHaveTextContent(ACADEMIC_YEAR_METIN.plan.dogrulama.kapasiteAralik);
  });

  it('5) ileriKilitli=true iken "İleri" disabled VE role=status öğesinde plan.ileriKilit görünür', () => {
    render(<PlanAdimi {...baseProps({ ileriKilitli: true })} />);
    expect(screen.getByRole('button', { name: ACADEMIC_YEAR_METIN.dugmeler.ileri })).toBeDisabled();
    expect(screen.getByRole('status')).toHaveTextContent(ACADEMIC_YEAR_METIN.plan.ileriKilit);
  });

  it('ileriKilitli=false iken "İleri" tıklanınca onIleri çağrılır ve role=status uyarısı YOK', async () => {
    const user = userEvent.setup();
    const onIleri = vi.fn();
    render(<PlanAdimi {...baseProps({ ileriKilitli: false, onIleri })} />);
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: ACADEMIC_YEAR_METIN.dugmeler.ileri }));
    expect(onIleri).toHaveBeenCalledTimes(1);
  });

  it('6) plan: [] iken plan.bos metni görünür (tablo YOK)', () => {
    render(<PlanAdimi {...baseProps({ plan: [] })} />);
    expect(screen.getByText(ACADEMIC_YEAR_METIN.plan.bos)).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it('7) kampüs Select\'inde "Belirtilmedi" seçilince onGuncelle(key, { locationId: null }) çağrılır', async () => {
    const user = userEvent.setup();
    const onGuncelle = vi.fn();
    render(<PlanAdimi {...baseProps({ onGuncelle })} />);
    const tetikleyici = screen.getByRole('combobox', {
      name: ACADEMIC_YEAR_METIN.plan.alanEtiketi(ACADEMIC_YEAR_METIN.plan.sutunlar.kampus, 1),
    });
    await user.click(tetikleyici);
    const listbox = await screen.findByRole('listbox');
    await user.click(within(listbox).getByRole('option', { name: ACADEMIC_YEAR_METIN.plan.belirtilmedi }));
    expect(onGuncelle).toHaveBeenCalledWith('plan-a', { locationId: null });
  });
});
