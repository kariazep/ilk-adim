// apps/web/tests/features/kayit-formlari.test.tsx
// G46 Dalga C (Görev C2 Adım 2) — Ek1Form / OgrenciBilgiFormu / VeliSozlesmesi
// saf sunum bileşenleri için bileşen testleri. Bileşenler router'sız
// DOĞRUDAN render edilir (QueryClient/Toaster GEREKMEZ — saf sunum).
// Kaynak: docs/superpowers/plans/2026-09-12-g46-belge-uretimi.md
// Görev C2 Adım 2 + Görev C1 (C1'in ürettiği bileşenlerin DOM
// sözleşmesi).
//
// NOT — bu dosya `features/registration-forms/components/{ek1-form,
// ogrenci-bilgi-formu,veli-sozlesmesi}.tsx` (Sonnet-A, Görev C1) tüketir.
// Bu koşuda (2026-09-12) yalnız `form-sayfasi.tsx` hazırdı; C1 paralel
// çalıştığı için bu dosya İTHALAT AŞAMASINDA KIRMIZI kalabilir — bu BEKLENEN
// bir ara durumdur (bkz. tests/features/sozlesme-ozel-hususlar.test.tsx dosya başı NOT'u —
// aynı kalıp). Raporun kanıt bölümü bu ayrımı (bileşen yok / gerçek
// uyumsuzluk) komut çıktısıyla ayırt eder.
import { describe, it, expect } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { formatTutar } from '@shared/fees';
import { HEALTH_ALLERGIES } from '@shared/health';
import { Ek1Form } from '../../src/features/registration-forms/components/ek1-form';
import { OgrenciBilgiFormu } from '../../src/features/registration-forms/components/ogrenci-bilgi-formu';
import { VeliSozlesmesi } from '../../src/features/registration-forms/components/veli-sozlesmesi';
import {
  EK1_SURUM,
  REGISTRATION_FORMS_METIN,
  SOZLESME_KAPANIS,
  SOZLESME_SURUM,
  SOZLESME_YILDIZLI_NOT,
  formatKayitTarihi,
  formatTutarSade,
  yakinlikEtiketi,
} from '../../src/features/registration-forms/messages';
import { BOS_ELLE_ALANLAR } from '../../src/features/registration-forms/sozlesme-metin';
import { SAGLIK_GECERLI, UCRET_AYLIK, kayitFormuCocuk, kayitFormuVeli, kayitFormuVerisi } from './registration-forms-fixtures';

// Alan bileşeni etiketi `${etiket}:` biçiminde tek metin düğümü olarak
// render eder (form-sayfasi.tsx — Alan); değer span'i etiketin bir sonraki
// kardeşidir (data-bos="true" boşken, aksi halde değeri taşır).
function degerSpani(etiketMetni: string): Element | null {
  return screen.getByText(`${etiketMetni}:`).nextElementSibling;
}

// KisiBlogu (Ek1Form içi) bir BolumBasligi (h2) + Alan'ları AYNI div içinde
// render eder (plan Görev C1 Adım 2'deki `KisiBlogu`) — başlık metniyle scoped bir `within`
// döndürür.
function blokIcinde(baslikMetni: string) {
  const baslik = screen.getByText(baslikMetni);
  return within(baslik.closest('div') as HTMLElement);
}

describe('Ek1Form', () => {
  const E = REGISTRATION_FORMS_METIN.ek1;

  it('anne ve baba bloklarında ilgili velilerin adlarını gösterir', () => {
    const cocuk = kayitFormuCocuk();
    render(<Ek1Form veri={kayitFormuVerisi()} cocuk={cocuk} />);

    expect(blokIcinde(E.anne).getByText(cocuk.veliler[0].adSoyad)).toBeInTheDocument();
    expect(blokIcinde(E.baba).getByText(cocuk.veliler[1].adSoyad)).toBeInTheDocument();
  });

  it('vasi velisi anne bloğunda görünmez, üçüncü şahıs bloğunda "Vasi" yakınlık etiketiyle görünür', () => {
    const vasi = kayitFormuVeli({
      id: 'veli-vasi',
      adSoyad: 'Zeynep Vasi',
      yakinlik: 'vasi',
      birincil: false,
      yasalTemsilci: true,
      acilSira: null,
    });
    const cocuk = kayitFormuCocuk({ veliler: [...kayitFormuCocuk().veliler, vasi] });
    render(<Ek1Form veri={kayitFormuVerisi()} cocuk={cocuk} />);

    expect(blokIcinde(E.anne).queryByText(vasi.adSoyad)).not.toBeInTheDocument();
    const ucuncuBlok = blokIcinde(E.ucuncu);
    expect(ucuncuBlok.getByText(vasi.adSoyad)).toBeInTheDocument();
    expect(degerSpani(E.alanlar.yakinlikDerecesi)).toHaveTextContent(yakinlikEtiketi('vasi'));
  });

  it('anne/baba dışında veli yokken üçüncü şahıs ilk onaylı teslim yetkilisinin adını gösterir', () => {
    const cocuk = kayitFormuCocuk();
    render(<Ek1Form veri={kayitFormuVerisi()} cocuk={cocuk} />);

    const ucuncuBlok = blokIcinde(E.ucuncu);
    expect(ucuncuBlok.getByText(cocuk.teslimYetkilileri[0].ad)).toBeInTheDocument();
  });

  it('servisli çocukta Servis satırı güzergâhı, Aile satırı boşluğu gösterir', () => {
    const cocuk = kayitFormuCocuk();
    render(<Ek1Form veri={kayitFormuVerisi()} cocuk={cocuk} />);

    expect(degerSpani(E.gelis.servis)).toHaveTextContent(cocuk.servisGuzergahi as string);
    expect(degerSpani(E.gelis.aile)).toHaveAttribute('data-bos', 'true');
  });

  it('en az sekiz alan data-bos="true" ile boş görünür', () => {
    const { container } = render(<Ek1Form veri={kayitFormuVerisi()} cocuk={kayitFormuCocuk()} />);

    expect(container.querySelectorAll('[data-bos="true"]').length).toBeGreaterThanOrEqual(8);
  });

  it('imza kutusunda birincil velinin adı görünür', () => {
    const anne = kayitFormuVeli();
    render(<Ek1Form veri={kayitFormuVerisi()} cocuk={kayitFormuCocuk()} />);

    const imzaKutusu = blokIcinde(E.velininImzasi);
    expect(imzaKutusu.getByText(anne.adSoyad)).toBeInTheDocument();
  });

  it('başlığı REGISTRATION_FORMS_METIN.ek1.baslik ile gösterir', () => {
    render(<Ek1Form veri={kayitFormuVerisi()} cocuk={kayitFormuCocuk()} />);

    expect(screen.getByText(E.baslik)).toBeInTheDocument();
  });

  it('dipnotta EK1_SURUM görünür', () => {
    const { container } = render(<Ek1Form veri={kayitFormuVerisi()} cocuk={kayitFormuCocuk()} />);

    expect(container.querySelector('footer')).toHaveTextContent(EK1_SURUM);
  });
});

describe('OgrenciBilgiFormu', () => {
  const O = REGISTRATION_FORMS_METIN.obf;

  it('saglikRizaDurumu "yok" iken rıza dipnotunu gösterir, kan grubu alanı görünmez', () => {
    render(<OgrenciBilgiFormu veri={kayitFormuVerisi()} cocuk={kayitFormuCocuk({ saglikRizaDurumu: 'yok' })} />);

    expect(screen.getByTestId('obf-riza-dipnot')).toHaveTextContent(O.rizaYok);
    expect(screen.queryByText(`${O.alanlar.kanGrubu}:`)).not.toBeInTheDocument();
  });

  it('saglikRizaDurumu "bayat" iken bayat rıza dipnotunu gösterir', () => {
    render(<OgrenciBilgiFormu veri={kayitFormuVerisi()} cocuk={kayitFormuCocuk({ saglikRizaDurumu: 'bayat' })} />);

    expect(screen.getByTestId('obf-riza-dipnot')).toHaveTextContent(O.rizaBayat);
  });

  it('saglikRizaDurumu "gecerli" ve sağlık verisi doluyken kan grubunu ve alerji etiketini gösterir, dipnot görünmez', () => {
    render(<OgrenciBilgiFormu veri={kayitFormuVerisi()} cocuk={kayitFormuCocuk({ ...SAGLIK_GECERLI })} />);

    expect(degerSpani(O.alanlar.kanGrubu)).toHaveTextContent(SAGLIK_GECERLI.saglik!.kanGrubu as string);
    const fistikEtiket = HEALTH_ALLERGIES.find((a) => a.slug === 'fistik')!.etiket;
    expect(screen.getByText(fistikEtiket)).toBeInTheDocument();
    expect(screen.queryByTestId('obf-riza-dipnot')).not.toBeInTheDocument();
  });

  it('kardeş kaydı yokken O.kardesYok metnini gösterir', () => {
    render(<OgrenciBilgiFormu veri={kayitFormuVerisi()} cocuk={kayitFormuCocuk({ kardesler: [] })} />);

    expect(screen.getByText(O.kardesYok)).toBeInTheDocument();
  });

  it('yasal temsilci olan veli için yasal temsilci etiketini gösterir', () => {
    render(<OgrenciBilgiFormu veri={kayitFormuVerisi()} cocuk={kayitFormuCocuk()} />);

    expect(screen.getByText(O.alanlar.yasalTemsilci)).toBeInTheDocument();
  });
});

describe('VeliSozlesmesi', () => {
  const S = REGISTRATION_FORMS_METIN.sozlesme;

  it('özel husus tanımlı değilken 19 sözleşme maddesi render eder', () => {
    render(<VeliSozlesmesi veri={kayitFormuVerisi()} cocuk={kayitFormuCocuk()} elleAlanlar={BOS_ELLE_ALANLAR} />);

    expect(screen.getAllByTestId('sozlesme-madde')).toHaveLength(19);
  });

  it('özel husus "A\\nB" iken 21 madde render eder; 20. madde "20-A" ile başlar', () => {
    const veri = kayitFormuVerisi({
      sozlesmeOzelHususlar: { surum: 'v1', icerik: 'A\nB', yayinlandiAt: '2026-09-01T00:00:00.000Z' },
    });
    render(<VeliSozlesmesi veri={veri} cocuk={kayitFormuCocuk()} elleAlanlar={BOS_ELLE_ALANLAR} />);

    const maddeler = screen.getAllByTestId('sozlesme-madde');
    expect(maddeler).toHaveLength(21);
    expect(maddeler[19].textContent?.startsWith('20-A')).toBe(true);
  });

  it('1. madde şehri, eğitim yılını ve aylık katkı payını içerir', () => {
    const veri = kayitFormuVerisi();
    const cocuk = kayitFormuCocuk({ ucret: UCRET_AYLIK });
    render(<VeliSozlesmesi veri={veri} cocuk={cocuk} elleAlanlar={BOS_ELLE_ALANLAR} />);

    const ilkMadde = screen.getAllByTestId('sozlesme-madde')[0];
    expect(ilkMadde).toHaveTextContent(veri.okul.sehir as string);
    expect(ilkMadde).toHaveTextContent(veri.egitimYili.replace('-', '/'));
    expect(ilkMadde).toHaveTextContent(`${formatTutarSade(UCRET_AYLIK.aylik as string)} TL`);
  });

  it('ücret tanımlı değilken planYok mesajını gösterir', () => {
    render(<VeliSozlesmesi veri={kayitFormuVerisi()} cocuk={kayitFormuCocuk()} elleAlanlar={BOS_ELLE_ALANLAR} />);

    expect(screen.getByText(S.planYok)).toBeInTheDocument();
  });

  it('kapanış metni ek maddelerle birlikte toplam madde sayısını ve üretim tarihini yansıtır', () => {
    const veri = kayitFormuVerisi({
      sozlesmeOzelHususlar: { surum: 'v1', icerik: 'A\nB', yayinlandiAt: '2026-09-01T00:00:00.000Z' },
    });
    render(<VeliSozlesmesi veri={veri} cocuk={kayitFormuCocuk()} elleAlanlar={BOS_ELLE_ALANLAR} />);

    expect(screen.getByText(SOZLESME_KAPANIS(21, formatKayitTarihi(veri.uretimTarihi)))).toBeInTheDocument();
  });

  it('ödeme tablosunda taksit sayısı kadar satır ve toplam tutarı gösterir', () => {
    const cocuk = kayitFormuCocuk({ ucret: UCRET_AYLIK });
    render(<VeliSozlesmesi veri={kayitFormuVerisi()} cocuk={cocuk} elleAlanlar={BOS_ELLE_ALANLAR} />);

    const odemePlani = screen.getByTestId('sozlesme-odeme-plani');
    expect(odemePlani.querySelectorAll('tbody tr')).toHaveLength(UCRET_AYLIK.taksitler.length);
    expect(within(odemePlani).getByText(formatTutar(UCRET_AYLIK.toplam))).toBeInTheDocument();
  });

  // G89-A (K5) — elle "ek not" TEK kalan elle alan (yemekUcreti KALKTI, dosya
  // başı yorumu).
  it('elle girilen "ek not" dolu olduğunda satırını gösterir', () => {
    const elle = { ...BOS_ELLE_ALANLAR, ekNot: 'Servis notu: sabah 07:30' };
    render(<VeliSozlesmesi veri={kayitFormuVerisi()} cocuk={kayitFormuCocuk()} elleAlanlar={elle} />);

    expect(degerSpani(REGISTRATION_FORMS_METIN.sozlesme.elle.ekNot)).toHaveTextContent('Servis notu: sabah 07:30');
  });

  it('elle girilen "ek not" boşken satırı göstermez', () => {
    render(<VeliSozlesmesi veri={kayitFormuVerisi()} cocuk={kayitFormuCocuk()} elleAlanlar={BOS_ELLE_ALANLAR} />);

    expect(screen.queryByText(`${REGISTRATION_FORMS_METIN.sozlesme.elle.ekNot}:`)).not.toBeInTheDocument();
  });

  // G89-A (K5) — "Ödeme planı" artık MODELDEN dolar: plan satırının altında
  // `ucret.duzeltmeler` satırları (tür etiketi + `ad · %yüzde|₺tutar`); eski
  // indirim/yemek/servis ELLE alanlarının satırları KALKTI (NEGATİF).
  it('ucret.duzeltmeler satırlarını plan satırının altında render eder (yüzde %, tutar ₺)', () => {
    const ucret = {
      ...UCRET_AYLIK,
      duzeltmeler: [
        { tur: 'indirim' as const, ad: 'Kardeş indirimi', hesap: 'yuzde' as const, deger: '10' },
        { tur: 'ek_kalem' as const, ad: 'Yemek', hesap: 'tutar' as const, deger: '500' },
      ],
    };
    const cocuk = kayitFormuCocuk({ ucret });
    render(<VeliSozlesmesi veri={kayitFormuVerisi()} cocuk={cocuk} elleAlanlar={BOS_ELLE_ALANLAR} />);

    const S = REGISTRATION_FORMS_METIN.sozlesme;
    expect(degerSpani(S.duzeltme.tur.indirim)).toHaveTextContent(`Kardeş indirimi · %10`);
    expect(degerSpani(S.duzeltme.tur.ek_kalem)).toHaveTextContent(`Yemek · ${formatTutar('500')}`);
  });

  it('eski elle indirim/yemek/servis alanlarının satırları ARTIK YOK (kalktı — K5 kullanıcı kararı)', () => {
    render(<VeliSozlesmesi veri={kayitFormuVerisi()} cocuk={kayitFormuCocuk({ ucret: UCRET_AYLIK })} elleAlanlar={BOS_ELLE_ALANLAR} />);

    expect(screen.queryByText('İndirim açıklaması:')).not.toBeInTheDocument();
    expect(screen.queryByText('İndirim tutarı:')).not.toBeInTheDocument();
    expect(screen.queryByText('Yemek ücreti:')).not.toBeInTheDocument();
    expect(screen.queryByText('Servis ücreti:')).not.toBeInTheDocument();
  });

  it('imza sahibi velinin TCKN bilgisi varsa TCKN satırını gösterir', () => {
    const veliTcknli = kayitFormuVeli({ tckn: '12345678901' });
    const digerVeli = kayitFormuVeli({ id: 'veli-baba', adSoyad: 'Mehmet Demir', yakinlik: 'baba', birincil: false, yasalTemsilci: false });
    const cocuk = kayitFormuCocuk({ veliler: [veliTcknli, digerVeli] });
    render(<VeliSozlesmesi veri={kayitFormuVerisi()} cocuk={cocuk} elleAlanlar={BOS_ELLE_ALANLAR} />);

    // sozlesme.tckn zaten ':' ile biter, Alan bir ':' daha ekler (görev kartı notu).
    expect(screen.getByText(`${S.tckn}:`).nextElementSibling).toHaveTextContent(veliTcknli.tckn as string);
  });

  it('imza sahibi velinin TCKN bilgisi yoksa TCKN satırı görünmez', () => {
    render(<VeliSozlesmesi veri={kayitFormuVerisi()} cocuk={kayitFormuCocuk()} elleAlanlar={BOS_ELLE_ALANLAR} />);

    expect(screen.queryByText(`${S.tckn}:`)).not.toBeInTheDocument();
  });

  it('sözleşme yıldızlı notunu gösterir', () => {
    render(<VeliSozlesmesi veri={kayitFormuVerisi()} cocuk={kayitFormuCocuk()} elleAlanlar={BOS_ELLE_ALANLAR} />);

    expect(screen.getByText(SOZLESME_YILDIZLI_NOT)).toBeInTheDocument();
  });

  it('dipnotta SOZLESME_SURUM ve özel husus sürüm notunu gösterir', () => {
    const veri = kayitFormuVerisi({
      sozlesmeOzelHususlar: { surum: 'v1', icerik: 'A\nB', yayinlandiAt: '2026-09-01T00:00:00.000Z' },
    });
    const { container } = render(<VeliSozlesmesi veri={veri} cocuk={kayitFormuCocuk()} elleAlanlar={BOS_ELLE_ALANLAR} />);

    const dipnot = container.querySelector('footer');
    expect(dipnot).toHaveTextContent(SOZLESME_SURUM);
    expect(dipnot).toHaveTextContent(S.ozelHususlarSurum('v1'));
  });

  // G46 Dalga F-1 (Görev F1-2, audit 60 §4 F-2) — `Alan` (form-sayfasi.tsx)
  // etikete ':' EKLER; messages.ts'te sozlesme.adiSoyadi/imzasi/tckn literal
  // ':' ile bitiyorsa DOM'da çift iki nokta ("::") oluşur. Bu regresyon
  // bekçisi kaynağa DOKUNMADAN — Sonnet-A'nın messages.ts düzeltmesi (Görev
  // F1-1) uygulanmadan bu test KIRMIZI olabilir (bkz. rapor kanıt bölümü).
  it('imza etiketlerinde ve TCKN satırında tek iki nokta bulunur, sözleşme metninde çift iki nokta yok', () => {
    const veliTcknli = kayitFormuVeli({ tckn: '12345678901' });
    const cocuk = kayitFormuCocuk({ veliler: [veliTcknli] });
    render(<VeliSozlesmesi veri={kayitFormuVerisi()} cocuk={cocuk} elleAlanlar={BOS_ELLE_ALANLAR} />);

    expect(screen.getByTestId('sozlesme-form').textContent).not.toMatch(/::/);
    expect(screen.getAllByText(`${S.adiSoyadi}:`)).toHaveLength(2);
    expect(screen.getByText(`${S.tckn}:`)).toBeInTheDocument();
  });
});
