// apps/web/tests/features/distribution/oneri-adimi.test.tsx — G66 Dalga C
// Görev C (Sonnet-A). `OneriAdimi` (adım 2) SAF bir bileşendir; `SinifKarti`/
// `YerlesemediListesi`'yi İÇİNDE kurar, bu yüzden ikisinin davranışı da
// (kabul ölçütü AYNEN) burada, OneriAdimi üzerinden dolaylı test edilir.
// `yerlesemeyenler` varsayılan olarak BOŞ tutulur — sınıf kartı `Select`
// testlerinin (3-6) combobox SIRASI yerleşemedi listesindeki ek Select'lerle
// (aynı `tasiSeciciEtiket` aria-label'ı taşırlar) KARIŞMASIN diye; test 7 bu
// listeyi AYRICA doldurur.
import { describe, it, expect, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { OneriAdimi, type OneriAdimiProps } from '../../../src/features/distribution/components/oneri-adimi';
import { DISTRIBUTION_METIN } from '../../../src/features/distribution/messages';
import type { DagitimCocuk, DagitimSinif, SinifGorunumu, YerlesemediSatiri } from '../../../src/features/distribution/tipler';

// nakil-dialog.test.tsx İLE AYNI polyfill — jsdom Radix Select/Pointer
// Events API'lerini (hasPointerCapture/setPointerCapture/scrollIntoView)
// tanımaz; userEvent.click(trigger) bunlar YOKSA fırlar.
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

// Referans: 2026-2027 eğitim yılının 1 Eylül'ü (@shared/class-distribution
// referansTarihi ile AYNI kural — yasHesapla bu tarihe göre tam yıl hesaplar).
const REFERANS = '2026-09-01';

function cocuk(overrides: Partial<DagitimCocuk>): DagitimCocuk {
  return {
    childId: 'x',
    ad: 'Ad',
    soyad: 'Soyad',
    dogumTarihi: '2022-05-01',
    cinsiyet: 'unspecified',
    classId: null,
    ozelEgitim: false,
    aileAnahtari: null,
    ...overrides,
  };
}

// c1: kapasite 1, yaş kısıtı yok, ŞU AN dolu (childA) — kapasite kilidi testi.
const C1: DagitimSinif = {
  classId: 'c1',
  ad: 'Kelebekler',
  kapasite: 1,
  yasGrubu: null,
  mevcut: 1,
  academicYear: '2026-2027',
  locationId: 'loc1',
  shift: null,
};
// c2: kapasite sınırsız, yaş grubu 5-6 yaş — yaş kilidi testi.
const C2: DagitimSinif = {
  classId: 'c2',
  ad: 'Papatyalar',
  kapasite: null,
  yasGrubu: '5-6 yaş',
  mevcut: 2,
  academicYear: '2026-2027',
  locationId: 'loc1',
  shift: null,
};
// c3: boş, kısıtsız — "uygun hedef" testi.
const C3: DagitimSinif = {
  classId: 'c3',
  ad: 'Güller',
  kapasite: 10,
  yasGrubu: null,
  mevcut: 0,
  academicYear: '2026-2027',
  locationId: 'loc1',
  shift: null,
};

// childA: 4 yaş (2026-09-01 referansıyla), c1'de.
const CHILD_A = cocuk({ childId: 'childA', ad: 'Ali', soyad: 'Yılmaz', dogumTarihi: '2022-05-01', cinsiyet: 'male', classId: 'c1' });
// childB: 6 yaş, c2'de, kardeş birimi.
const CHILD_B = cocuk({
  childId: 'childB',
  ad: 'Zeynep',
  soyad: 'Kara',
  dogumTarihi: '2020-05-01',
  cinsiyet: 'female',
  classId: 'c2',
  aileAnahtari: 'fam1',
});
// childC: 6 yaş, c2'de, SABİT (Select render edilmemeli) + özel eğitim.
const CHILD_C = cocuk({
  childId: 'childC',
  ad: 'Mehmet',
  soyad: 'Demir',
  dogumTarihi: '2020-06-01',
  cinsiyet: 'male',
  classId: 'c2',
  ozelEgitim: true,
});

const GORUNUM_C1: SinifGorunumu = {
  sinif: C1,
  satirlar: [{ cocuk: CHILD_A, classId: 'c1', yas: 4, kova: '4 yaş', kardes: false, sabit: false }],
  ozet: { sayi: 1, kiz: 0, erkek: 1, ozelEgitim: 0, kovalar: { '4 yaş': 1 } },
};
const GORUNUM_C2: SinifGorunumu = {
  sinif: C2,
  satirlar: [
    { cocuk: CHILD_B, classId: 'c2', yas: 6, kova: '6 yaş', kardes: true, sabit: false },
    { cocuk: CHILD_C, classId: 'c2', yas: 6, kova: '6 yaş', kardes: false, sabit: true },
  ],
  ozet: { sayi: 2, kiz: 1, erkek: 1, ozelEgitim: 1, kovalar: { '6 yaş': 2 } },
};
const GORUNUM_C3: SinifGorunumu = {
  sinif: C3,
  satirlar: [],
  ozet: { sayi: 0, kiz: 0, erkek: 0, ozelEgitim: 0, kovalar: {} },
};

function baseProps(overrides: Partial<OneriAdimiProps> = {}): OneriAdimiProps {
  return {
    siniflar: [GORUNUM_C1, GORUNUM_C2, GORUNUM_C3],
    yerlesemeyenler: [],
    referans: REFERANS,
    taslakBaslik: '',
    yerlesenSayisi: 0,
    degisenSayisi: 0,
    kaydediliyor: false,
    uygulaniyor: false,
    kirli: false,
    kayitliSonuctanFarkli: false,
    onTasi: vi.fn(),
    onYenidenUret: vi.fn(),
    onBaslikDegis: vi.fn(),
    onKaydet: vi.fn(),
    onUygula: vi.fn(),
    onKapsamaDon: vi.fn(),
    ...overrides,
  };
}

describe('OneriAdimi', () => {
  it('1) sınıf kartı doluluk, kız/erkek/özel eğitim sayıları ve kova rozetleri görünür', () => {
    render(<OneriAdimi {...baseProps()} />);
    // Bare `getByText('Papatyalar')` İKİ eşleşme bulur: kart başlığı (h3) VE
    // childB'nin (şu an c2'de) Select'inin kapalı tetikleyicisindeki güncel
    // değer metni; "Erkek: 1" de HER İKİ kartta (c1 VE c2) görünür — bu
    // yüzden sorgu Papatyalar'ın kart kökü (`.shadow-card` — card.tsx
    // cardVariants base sınıfı) İÇİNE daraltılır.
    const baslik = screen.getByRole('heading', { name: 'Papatyalar' });
    const kart = baslik.closest('.shadow-card') as HTMLElement;
    expect(kart).not.toBeNull();
    const kartIcinde = within(kart);
    expect(kartIcinde.getByText(DISTRIBUTION_METIN.sinifKarti.doluluk(2, null))).toBeInTheDocument();
    expect(kartIcinde.getByText(`${DISTRIBUTION_METIN.sinifKarti.kiz}: 1`)).toBeInTheDocument();
    expect(kartIcinde.getByText(`${DISTRIBUTION_METIN.sinifKarti.erkek}: 1`)).toBeInTheDocument();
    expect(kartIcinde.getByText(`${DISTRIBUTION_METIN.sinifKarti.ozelEgitim}: 1`)).toBeInTheDocument();
    expect(kartIcinde.getByText(DISTRIBUTION_METIN.sinifKarti.kovaOgesi('6 yaş', 2))).toBeInTheDocument();
  });

  it('2) satır rozetleri: kardeş ve özel eğitim Badge olarak görünür', () => {
    render(<OneriAdimi {...baseProps()} />);
    expect(screen.getByText(DISTRIBUTION_METIN.satir.kardesRozeti)).toBeInTheDocument();
    expect(screen.getByText(DISTRIBUTION_METIN.satir.ozelEgitimRozeti)).toBeInTheDocument();
  });

  it("3) Select'te kapasite ihlali eden seçenek disabled ve tasimaEngeli.kapasite metnini taşır", async () => {
    const user = userEvent.setup();
    render(<OneriAdimi {...baseProps()} />);
    const seciciler = screen.getAllByRole('combobox', { name: DISTRIBUTION_METIN.satir.tasiSeciciEtiket });
    // seciciler[0] = childA (Kelebekler kartı), seciciler[1] = childB (Papatyalar kartı, childC sabit → seçici yok).
    await user.click(seciciler[1]!);
    const listbox = await screen.findByRole('listbox');
    const secenek = within(listbox).getByRole('option', {
      name: new RegExp(`${C1.ad}.*${DISTRIBUTION_METIN.tasimaEngeli.kapasite}`),
    });
    expect(secenek).toHaveAttribute('aria-disabled', 'true');
  });

  it("4) Select'te yaş grubu ihlali eden seçenek disabled ve tasimaEngeli.yas_grubu metnini taşır", async () => {
    const user = userEvent.setup();
    render(<OneriAdimi {...baseProps()} />);
    const seciciler = screen.getAllByRole('combobox', { name: DISTRIBUTION_METIN.satir.tasiSeciciEtiket });
    await user.click(seciciler[0]!);
    const listbox = await screen.findByRole('listbox');
    const secenek = within(listbox).getByRole('option', {
      name: new RegExp(`${C2.ad}.*${DISTRIBUTION_METIN.tasimaEngeli.yas_grubu}`),
    });
    expect(secenek).toHaveAttribute('aria-disabled', 'true');
  });

  it('5) uygun seçenek seçilince onTasi(childId, classId) çağrılır', async () => {
    const user = userEvent.setup();
    const onTasi = vi.fn();
    render(<OneriAdimi {...baseProps({ onTasi })} />);
    const seciciler = screen.getAllByRole('combobox', { name: DISTRIBUTION_METIN.satir.tasiSeciciEtiket });
    await user.click(seciciler[0]!); // childA
    const listbox = await screen.findByRole('listbox');
    await user.click(within(listbox).getByRole('option', { name: C3.ad }));
    expect(onTasi).toHaveBeenCalledWith('childA', 'c3');
  });

  it('6) sabit: true satırda Select render EDİLMEZ (toplam seçici sayısı 2 — yalnız childA + childB)', () => {
    render(<OneriAdimi {...baseProps()} />);
    expect(screen.getByText('Mehmet Demir')).toBeInTheDocument();
    const seciciler = screen.getAllByRole('combobox', { name: DISTRIBUTION_METIN.satir.tasiSeciciEtiket });
    expect(seciciler).toHaveLength(2);
  });

  it('7) yerleşemedi listesinde üç sebep metni görünür (kapasite/yas_grubu/kardes)', () => {
    const yerlesemeyenler: YerlesemediSatiri[] = [
      { cocuk: cocuk({ childId: 'childD', ad: 'Deniz', soyad: 'Şahin', dogumTarihi: '2022-05-01' }), sebep: 'kapasite', yas: 4 },
      { cocuk: cocuk({ childId: 'childE', ad: 'Ela', soyad: 'Aydın', dogumTarihi: '2024-05-01' }), sebep: 'yas_grubu', yas: 2 },
      {
        cocuk: cocuk({ childId: 'childF', ad: 'Kaan', soyad: 'Çelik', dogumTarihi: '2021-05-01', aileAnahtari: 'fam2' }),
        sebep: 'kardes',
        yas: 5,
      },
    ];
    render(<OneriAdimi {...baseProps({ yerlesemeyenler })} />);
    expect(screen.getByText(DISTRIBUTION_METIN.yerlesemedi.kapasite)).toBeInTheDocument();
    expect(screen.getByText(DISTRIBUTION_METIN.yerlesemedi.yas_grubu)).toBeInTheDocument();
    expect(screen.getByText(DISTRIBUTION_METIN.yerlesemedi.kardes)).toBeInTheDocument();
  });

  it("8) Uygula düğmesi ConfirmDialog açar, açıklama uygulaOnay.aciklama(n,m) ile eşleşir", async () => {
    const user = userEvent.setup();
    render(<OneriAdimi {...baseProps({ yerlesenSayisi: 7, degisenSayisi: 3 })} />);
    await user.click(screen.getByRole('button', { name: DISTRIBUTION_METIN.dugmeler.uygula }));
    expect(await screen.findByText(DISTRIBUTION_METIN.uygulaOnay.aciklama(7, 3))).toBeInTheDocument();
  });

  it("DÜZELTME TURU 1: yerleşemedi listesindeki elle yerleştirme Select'i yerlesemedi.secPlaceholder metnini GÖSTERİR (boş kutu DEĞİL)", () => {
    const yerlesemeyenler: YerlesemediSatiri[] = [
      { cocuk: cocuk({ childId: 'childD', ad: 'Deniz', soyad: 'Şahin', dogumTarihi: '2022-05-01' }), sebep: 'kapasite', yas: 4 },
    ];
    // C3 boş ve kısıtsız → childD için uygun hedef VAR, Select disabled DEĞİL.
    // seciciler[0]=childA (Kelebekler), seciciler[1]=childB (Papatyalar, childC
    // sabit → seçici yok), seciciler[2]=childD (Yerleşemedi listesi) — test 3
    // İLE AYNI sıralama gerekçesi.
    render(<OneriAdimi {...baseProps({ yerlesemeyenler })} />);
    const seciciler = screen.getAllByRole('combobox', { name: DISTRIBUTION_METIN.satir.tasiSeciciEtiket });
    expect(seciciler).toHaveLength(3);
    const yerlesemediSecici = seciciler[2]!;
    expect(yerlesemediSecici).not.toBeDisabled();
    expect(yerlesemediSecici).toHaveTextContent(DISTRIBUTION_METIN.yerlesemedi.secPlaceholder);
  });

  it('yerlesemeyenler boşken YerlesemediListesi hiçbir şey render etmez ("Yerleşemedi" başlığı yok)', () => {
    render(<OneriAdimi {...baseProps({ yerlesemeyenler: [] })} />);
    expect(screen.queryByText(DISTRIBUTION_METIN.yerlesemedi.baslik)).not.toBeInTheDocument();
  });

  it('Taslağı kaydet ve Yeniden üret düğmeleri tıklanınca ilgili callback çağrılır', async () => {
    const user = userEvent.setup();
    const onKaydet = vi.fn();
    const onYenidenUret = vi.fn();
    render(<OneriAdimi {...baseProps({ onKaydet, onYenidenUret })} />);
    await user.click(screen.getByRole('button', { name: DISTRIBUTION_METIN.dugmeler.taslagiKaydet }));
    await user.click(screen.getByRole('button', { name: DISTRIBUTION_METIN.dugmeler.yenidenUret }));
    expect(onKaydet).toHaveBeenCalledTimes(1);
    expect(onYenidenUret).toHaveBeenCalledTimes(1);
  });

  // G66 Dalga D-1 (T-2) — "Kapsama dön" düğmesi.
  it('9) kirli=false: "Kapsama dön" tıklanınca onKapsamaDon DOĞRUDAN çağrılır (onay diyaloğu açılmaz)', async () => {
    const user = userEvent.setup();
    const onKapsamaDon = vi.fn();
    render(<OneriAdimi {...baseProps({ kirli: false, onKapsamaDon })} />);
    await user.click(screen.getByRole('button', { name: DISTRIBUTION_METIN.dugmeler.kapsamaDon }));
    expect(onKapsamaDon).toHaveBeenCalledTimes(1);
    expect(screen.queryByText(DISTRIBUTION_METIN.kapsamaDonOnay.aciklama)).not.toBeInTheDocument();
  });

  it('10) kirli=true: "Kapsama dön" tıklanınca ConfirmDialog açılır, onayda onKapsamaDon çağrılır', async () => {
    const user = userEvent.setup();
    const onKapsamaDon = vi.fn();
    render(<OneriAdimi {...baseProps({ kirli: true, onKapsamaDon })} />);
    await user.click(screen.getByRole('button', { name: DISTRIBUTION_METIN.dugmeler.kapsamaDon }));
    expect(onKapsamaDon).not.toHaveBeenCalled();
    expect(await screen.findByText(DISTRIBUTION_METIN.kapsamaDonOnay.aciklama)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: DISTRIBUTION_METIN.kapsamaDonOnay.onayla }));
    expect(onKapsamaDon).toHaveBeenCalledTimes(1);
  });

  // G78 K3 (rapor 67 #4) — `kayitliSonuctanFarkli` prop'u UyariKutusu'nu
  // metnini SÖZLÜKTEN alarak gösterir/gizler.
  it('11) kayitliSonuctanFarkli=true: "Kadro değişmiş" uyarısı görünür', () => {
    render(<OneriAdimi {...baseProps({ kayitliSonuctanFarkli: true })} />);
    expect(screen.getByText(DISTRIBUTION_METIN.oneri.kayitliSonuctanFarkli.baslik)).toBeInTheDocument();
    expect(screen.getByText(DISTRIBUTION_METIN.oneri.kayitliSonuctanFarkli.aciklama)).toBeInTheDocument();
  });

  it('12) kayitliSonuctanFarkli=false: "Kadro değişmiş" uyarısı YOK', () => {
    render(<OneriAdimi {...baseProps({ kayitliSonuctanFarkli: false })} />);
    expect(screen.queryByText(DISTRIBUTION_METIN.oneri.kayitliSonuctanFarkli.baslik)).not.toBeInTheDocument();
  });
});
