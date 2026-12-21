// apps/web/tests/features/registration-forms-fixtures.ts
// G46 Dalga C (Görev C2 Adım 1) — Ek1Form/OgrenciBilgiFormu/VeliSozlesmesi
// bileşen testleri (kayit-formlari.test.tsx) için ortak fikstür üreticileri.
// Dalga D2/E2 de bu dosyayı tüketir — isimler ve varsayılan değerler görev
// kartı ve plan Görev C2'nin "Arayüzler — Produces" bloğu ile SABİTTİR, değiştirilmez.
//
// Kalıp: tests/features/registration-forms-secim.test.ts (dosya-içi `veli`/
// `cocukFixture` yardımcıları) — burada, birden çok Dalga'nın da
// tüketebilmesi için AYRI, dışa açık (export) bir dosyaya taşınmıştır.
import type {
  KayitFormuCocuk,
  KayitFormuUcret,
  KayitFormuVeli,
  KayitFormuVerisi,
} from '../../src/features/registration-forms/api';

export function kayitFormuVeli(o?: Partial<KayitFormuVeli>): KayitFormuVeli {
  const varsayilan: KayitFormuVeli = {
    id: 'veli-anne',
    adSoyad: 'Ayşe Demir',
    yakinlik: 'anne',
    birincil: true,
    yasalTemsilci: true,
    acilSira: 1,
    telefon: '0555 111 22 33',
    eposta: 'ayse@example.com',
    adres: 'Kadıköy, İstanbul',
    meslek: 'Öğretmen',
  };
  return { ...varsayilan, ...o };
}

export function kayitFormuCocuk(o?: Partial<KayitFormuCocuk>): KayitFormuCocuk {
  const varsayilan: KayitFormuCocuk = {
    id: 'cocuk-1',
    ad: 'Elif',
    soyad: 'Demir',
    dogumTarihi: '2021-04-05',
    cinsiyet: 'female',
    sinif: 'Papatya',
    kayitTarihi: '2026-09-01',
    gelisDonus: 'servis',
    servisGuzergahi: 'Sabah Hattı 1',
    ozelEgitim: false,
    veliler: [
      kayitFormuVeli(),
      kayitFormuVeli({
        id: 'veli-baba',
        adSoyad: 'Mehmet Demir',
        yakinlik: 'baba',
        birincil: false,
        yasalTemsilci: false,
        acilSira: 2,
      }),
    ],
    teslimYetkilileri: [{ ad: 'Fatma Yılmaz', yakinlik: 'Teyze', telefon: '0555 333 44 55' }],
    kardesler: [{ ad: 'Ali Demir', dogumYili: 2019 }],
  };
  // saglikRizaDurumu/saglik/ucret anahtarları BİLİNÇLİ olarak eklenmez
  // (api.ts: yalnız ilgili formda döner; anahtar yoksa alan HİÇ eklenmez).
  return { ...varsayilan, ...o };
}

export function kayitFormuVerisi(o?: Partial<KayitFormuVerisi>): KayitFormuVerisi {
  const varsayilan: KayitFormuVerisi = {
    form: 'acil-durum-formu',
    uretimTarihi: '2026-09-12',
    egitimYili: '2026-2027',
    okul: {
      ad: 'Demo Anaokulu',
      telefon: '0216 000 00 00',
      adres: 'Kadıköy',
      sehir: 'İstanbul',
      logoUrl: null,
    },
    cocuklar: [kayitFormuCocuk()],
    sozlesmeOzelHususlar: null,
  };
  return { ...varsayilan, ...o };
}

export const SAGLIK_GECERLI: Pick<KayitFormuCocuk, 'saglikRizaDurumu' | 'saglik'> = {
  saglikRizaDurumu: 'gecerli',
  saglik: {
    kanGrubu: 'A Rh+',
    alerjiler: ['fistik'],
    alerjiNotu: null,
    hastaliklar: ['astim'],
    diyetNotu: null,
    ilacNotu: null,
    acilNotu: null,
    ozelDurum: null,
  },
};

export const UCRET_AYLIK: KayitFormuUcret = {
  plan: { ad: 'Aylık', tutar: '5000.00', paraBirimi: 'TRY', donem: 'monthly' },
  aylik: '5000.00',
  taksitler: [
    { vade: '2026-09-15', tutar: '5000.00', durum: 'paid' },
    { vade: '2026-10-15', tutar: '5000.00', durum: 'paid' },
    { vade: '2026-11-15', tutar: '5000.00', durum: 'pending' },
  ],
  toplam: '15000.00',
  // G89-A (K5) — varsayılan fikstür tanımsız (boş) kalır; `duzeltmeler` alanlı
  // sözleşme render'ı ayrı bir olguda (`UCRET_AYLIK`i `{...duzeltmeler:[...]}`
  // ile GENİŞLETEREK) test edilir — mevcut tüketiciler (taksit tablosu vb.)
  // bu değişiklikle KIRILMAZ.
  duzeltmeler: [],
};
