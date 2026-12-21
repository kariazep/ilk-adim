// supabase/functions/document-pdf/metin.ts — G89 Dalga C (Sonnet-B). `document-
// pdf` EF'inin PDF çıktılarında (EK-1/ÖBF/sözleşme/makbuz) kullandığı TÜM
// Türkçe metin BURADAN gelir. BU DOSYADA İMPORT SATIRI YOKTUR (`_shared/
// rol-mantik.ts` kalıbı AYNEN — Deno sözdizimi yok, vitest doğrudan
// import eder). `EF_METIN.tur`/`turKisa`/`ek1`/`obf`/`sozlesme` grupları web
// karşılığı `apps/web/src/features/registration-forms/messages.ts`teki
// `REGISTRATION_FORMS_METIN` ile BİREBİR AYNI değerleri taşır (yalnız
// `sozlesme.ozelHususlarSurum` fonksiyonu HARİÇ — o burada bağımsız
// `ozelHususlarSurum` fonksiyonu olarak dışa aktarılır). `FEE_STATUS_LABEL`/
// `PAYMENT_METHOD_LABEL`/`INVOICE_ITEM_TUR_LABEL` `packages/shared/src/
// fees.ts` ikizleridir. `CINSIYET_LABEL`/`YAKINLIK_LABEL` `apps/web/src/
// features/children/messages.ts`teki `CHILDREN_METIN.form.cinsiyetSecenekleri`/
// `CHILDREN_METIN.yakinlik` ikizleridir; `HEALTH_ALLERGY_LABEL`/
// `HEALTH_ILLNESS_LABEL` `packages/shared/src/health.ts`teki
// `HEALTH_ALLERGIES`/`HEALTH_ILLNESSES` slug→etiket ikizleridir (DÜZELTME
// TURU 1 — Opus yüksek bulgusu: bu üç eşleme eksikti, HAM DB değeri basılıyordu).
// Parite bekçisi: `apps/web/tests/functions/document-pdf-metin-paritesi.
// test.ts` (`rol-mantik.test.ts` kalıbı) — bu dosyada bir etiket değişirse
// o test KIRMIZI olur.

export const EK1_SURUM = 'MEB OÖEİKY EK-1 (RG-14/10/2023-32339)';
export const SOZLESME_SURUM = 'MEB OÖEİKY EK-2 (RG-14/10/2023-32339)';
export const BOS_ALAN = '……………………………';
export const MAKBUZ_SURUM = 'Tahsilat Makbuzu v1';
export const MAKBUZ_DIPNOT = 'Bu makbuz sistemden üretilmiştir; ıslak imza gerektirmez.';

export const EF_METIN = {
  tur: {
    'acil-durum-formu': 'Acil Durumlarda Başvuru Formu',
    'ogrenci-bilgi-formu': 'Öğrenci Bilgi Formu',
    'veli-sozlesmesi': 'Okul Öncesi Veli Sözleşmesi',
  } as Record<'acil-durum-formu' | 'ogrenci-bilgi-formu' | 'veli-sozlesmesi', string>,
  turKisa: {
    'acil-durum-formu': 'EK-1',
    'ogrenci-bilgi-formu': 'ÖBF',
    'veli-sozlesmesi': 'Sözleşme',
  } as Record<'acil-durum-formu' | 'ogrenci-bilgi-formu' | 'veli-sozlesmesi', string>,
  ek1: {
    baslik: 'ACİL DURUMLARDA BAŞVURU FORMU',
    cocugun: 'ÇOCUĞUN',
    adi: 'Adı',
    soyadi: 'Soyadı',
    adresBaslik: 'ACİL DURUMLARDA BAŞVURULACAK ADRES VE TELEFONLAR',
    anne: 'ÇOCUĞUN ANNESİ',
    baba: 'ÇOCUĞUN BABASI',
    ucuncu: 'ANNE-BABA DIŞINDA ARANILACAK ÜÇÜNCÜ ŞAHIS',
    gelisDonus: 'ÇOCUĞUN OKULA GELİŞ VE DÖNÜŞ DURUMU',
    aciklamalar: 'AÇIKLAMALAR',
    fotograf: 'FOTOĞRAF',
    alanlar: {
      adiSoyadi: 'Adı Soyadı',
      cepTelefonu: 'Cep Telefonu',
      evAdresi: 'Ev Adresi',
      evTelefonu: 'Ev Telefonu',
      isAdresi: 'İş Adresi',
      isTelefonu: 'İş Telefonu',
      yakinlikDerecesi: 'Yakınlık Derecesi',
    },
    gelis: { aile: 'Aile', servis: 'Servis', diger: 'Diğer' },
    isaret: '✓',
    velininImzasi: 'Velinin İmzası',
    adiSoyadi: 'Adı – Soyadı',
    dipnot: 'Bu form sistem verisiyle önceden doldurulmuştur; lütfen kontrol edip imzalayın.',
  },
  obf: {
    baslik: 'ÖĞRENCİ BİLGİ FORMU',
    ogrenci: 'Öğrenci',
    veliler: 'Veliler',
    kardesler: 'Kardeşler',
    kardesYok: 'Kayıtlı kardeş yok',
    teslimYetkilileri: 'Teslim almaya yetkili kişiler',
    teslimYetkilisiYok: 'Kayıtlı yetkili yok',
    saglik: 'Sağlık beyanı',
    saglikYok: 'Sağlık kaydı girilmemiş',
    rizaYok: 'Sağlık alanları açık rıza bulunmadığından boş bırakıldı.',
    rizaBayat: 'Sağlık alanları, velinin güncel rıza metnini onaylaması beklendiğinden boş bırakıldı.',
    alanlar: {
      adSoyad: 'Adı Soyadı',
      dogumTarihi: 'Doğum tarihi',
      cinsiyet: 'Cinsiyet',
      sinif: 'Sınıf',
      kayitTarihi: 'Kayıt tarihi',
      ozelEgitim: 'Özel eğitim',
      gelisDonus: 'Okula geliş-dönüş',
      yakinlik: 'Yakınlık',
      meslek: 'Meslek',
      telefon: 'Telefon',
      eposta: 'E-posta',
      adres: 'Adres',
      yasalTemsilci: 'Yasal temsilci',
      kanGrubu: 'Kan grubu',
      alerjiler: 'Alerjiler',
      hastaliklar: 'Sürekli hastalıklar',
      ilac: 'Sürekli ilaç',
      diyet: 'Diyet',
      acilNot: 'Acil durum notu',
      ozelDurum: 'Özel durum',
    },
    gelis: { servis: 'Servis', aile: 'Aile' },
    evet: 'Evet',
    hayir: 'Hayır',
    yok: '—',
    beyan: 'Yukarıdaki bilgilerin doğru olduğunu beyan ederim.',
    veliImza: 'Veli',
    tarih: 'Tarih',
  },
  // Web `REGISTRATION_FORMS_METIN.sozlesme`nin `ozelHususlarSurum` fonksiyonu
  // HARİÇ birebir kopyası (o fonksiyon aşağıda bağımsız `ozelHususlarSurum`
  // olarak dışa aktarılır — parite testi ikisini AYRI ayrı karşılaştırır).
  sozlesme: {
    baslik: 'OKUL ÖNCESİ VELİ SÖZLEŞME ÖRNEĞİ',
    odemePlani: 'Ödeme planı',
    plan: 'Plan',
    donem: 'Dönem',
    tutar: 'Tutar',
    vade: 'Vade',
    durum: 'Durum',
    toplam: 'Toplam',
    planYok: 'Aidat planı tanımlı değil',
    elle: {
      ekNot: 'Ek not',
    },
    duzeltme: {
      tur: { indirim: 'İndirim', ek_kalem: 'Ek kalem' } as Record<'indirim' | 'ek_kalem', string>,
    },
    donemEtiketleri: { monthly: 'Aylık', term: 'Dönemlik', yearly: 'Yıllık' } as Record<
      'monthly' | 'term' | 'yearly',
      string
    >,
    veli: 'Öğrenci Velisi',
    mudur: 'Okul Müdürü',
    adiSoyadi: 'Adı Soyadı',
    imzasi: 'İmzası',
    tckn: 'T.C. Kimlik No',
    dipnot: 'Bu sözleşme ıslak imza ile geçerlidir.',
  },
  // G89-C — makbuz PDF'inin (web karşılığı YOK, yalnız sunucu üretimi) etiket
  // grubu. `dipnot` MAKBUZ_DIPNOT SABİTİNİN AYNISIDIR (tekrar tanım DEĞİL).
  makbuz: {
    baslik: 'Tahsilat Makbuzu',
    makbuzNo: 'Makbuz No',
    tarih: 'Tarih',
    ogrenci: 'Öğrenci',
    sinif: 'Sınıf',
    fatura: 'Fatura',
    plan: 'Plan',
    vade: 'Vade',
    tutar: 'Tutar',
    kalemler: 'Kalemler',
    odeme: 'Ödeme',
    yontem: 'Yöntem',
    alanKisi: 'Tahsil eden',
    kalan: 'Kalan',
    not: 'Not',
    imza: 'Yetkili İmzası',
    dipnot: MAKBUZ_DIPNOT,
  },
};

// Web `REGISTRATION_FORMS_METIN.sozlesme.ozelHususlarSurum` İLE BİREBİR AYNI.
export function ozelHususlarSurum(surum: string): string {
  return `Ek maddeler sürümü: ${surum}`;
}

// Web `kayit-formu-modal.tsx`teki `SURUMLER` sabitinin türetimiyle AYNI değerler
// (EK1_SURUM / EF_METIN.tur['ogrenci-bilgi-formu'] / SOZLESME_SURUM).
export const SURUMLER: Record<'acil-durum-formu' | 'ogrenci-bilgi-formu' | 'veli-sozlesmesi', string> = {
  'acil-durum-formu': EK1_SURUM,
  'ogrenci-bilgi-formu': EF_METIN.tur['ogrenci-bilgi-formu'],
  'veli-sozlesmesi': SOZLESME_SURUM,
};

// Web `REGISTRATION_FORMS_METIN.modal.logBaslik`/`logHedef` İLE BİREBİR AYNI.
export function logBaslik(turAdi: string): string {
  return turAdi;
}

export function logHedef(surum: string): string {
  return `1 öğrenci — ${surum}`;
}

// Web `REGISTRATION_FORMS_METIN.dipnot.uretim`/`egitimYili`/`surum` İLE
// BİREBİR AYNI (fonksiyon adları yalnız ön-ek `dipnot` ile birleştirildi —
// importsuz dosyada iç içe grup yerine düz fonksiyon adları tercih edildi).
export function dipnotUretim(tarih: string): string {
  return `Üretim tarihi: ${tarih}`;
}

export function dipnotEgitimYili(yil: string): string {
  return `Eğitim yılı: ${yil}`;
}

export function dipnotSurum(surum: string): string {
  return `Şablon: ${surum}`;
}

// Web `formatTutarSade` İLE BİREBİR AYNI (messages.ts).
export function formatTutarSade(deger: string | number): string {
  return new Intl.NumberFormat('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Number(deger));
}

// 'YYYY-MM-DD' (Postgres `date` kolonlarının JSON serileşmesi) -> 'dd.MM.yyyy',
// İstanbul saat dilimiyle (lottery-report/index.ts `formatIstanbul` İLE AYNI
// `Intl.DateTimeFormat` + `formatToParts` ihtiyatı — sunucu saat dilimi
// farkından bağımsız).
export function formatTarihTr(iso: string): string {
  const date = new Date(iso);
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Istanbul',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).formatToParts(date);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  return `${get('day')}.${get('month')}.${get('year')}`;
}

// `packages/shared/src/fees.ts` ikizleri (BİREBİR AYNI değerler).
export const FEE_STATUS_LABEL: Record<'paid' | 'overdue' | 'pending' | 'partial' | 'cancelled', string> = {
  paid: 'Ödendi',
  overdue: 'Gecikmiş',
  pending: 'Beklemede',
  partial: 'Kısmi',
  cancelled: 'İptal',
};

export const PAYMENT_METHOD_LABEL: Record<'cash' | 'transfer' | 'card', string> = {
  cash: 'Nakit',
  transfer: 'Havale',
  card: 'Kart',
};

export const INVOICE_ITEM_TUR_LABEL: Record<'aidat' | 'indirim' | 'ek_kalem', string> = {
  aidat: 'Aidat',
  indirim: 'İndirim',
  ek_kalem: 'Ek kalem',
};

// `apps/web/src/features/children/messages.ts` `CHILDREN_METIN.form.
// cinsiyetSecenekleri` ikizi (BİREBİR AYNI değerler). `children.gender`
// kolonu DB enum'udur — bu harita YALNIZ görünen etiketi üretir, enum
// DEĞİŞMEZ (CLAUDE.md "veritabanı enum değerini değiştirme" kuralı).
export const CINSIYET_LABEL: Record<'female' | 'male' | 'unspecified', string> = {
  female: 'Kız',
  male: 'Erkek',
  unspecified: 'Belirtilmemiş',
};

// `apps/web/src/features/children/messages.ts` `CHILDREN_METIN.yakinlik`
// ikizi (BİREBİR AYNI değerler). Veli/teslim yakınlık kolonu DB enum'udur —
// bu harita YALNIZ görünen etiketi üretir, enum DEĞİŞMEZ.
export const YAKINLIK_LABEL: Record<
  'anne' | 'baba' | 'anneanne' | 'babaanne' | 'dede' | 'vasi' | 'diger',
  string
> = {
  anne: 'Anne',
  baba: 'Baba',
  anneanne: 'Anneanne',
  babaanne: 'Babaanne',
  dede: 'Dede/Büyükbaba',
  vasi: 'Vasi',
  diger: 'Diğer',
};

// `packages/shared/src/health.ts` `HEALTH_ALLERGIES` slug→etiket ikizi
// (BİREBİR AYNI değerler). `child_health_profiles.allergies` dizi kolonu
// DB enum-slug listesidir — bu harita YALNIZ görünen etiketi üretir.
export const HEALTH_ALLERGY_LABEL: Record<
  'fistik' | 'gluten' | 'sut' | 'yumurta' | 'kakao' | 'cilek' | 'bal' | 'deniz_urunleri',
  string
> = {
  fistik: 'Kuruyemiş / Fıstık',
  gluten: 'Gluten / Çölyak',
  sut: 'Süt / Laktoz',
  yumurta: 'Yumurta',
  kakao: 'Kakao / Çikolata',
  cilek: 'Çilek / Meyve',
  bal: 'Bal',
  deniz_urunleri: 'Deniz Ürünleri',
};

// `packages/shared/src/health.ts` `HEALTH_ILLNESSES` slug→etiket ikizi
// (BİREBİR AYNI değerler). `child_health_profiles.illnesses` dizi kolonu
// DB enum-slug listesidir — bu harita YALNIZ görünen etiketi üretir.
export const HEALTH_ILLNESS_LABEL: Record<
  'astim' | 'diyabet' | 'epilepsi' | 'kalp' | 'g6pd' | 'gelisim',
  string
> = {
  astim: 'Astım',
  diyabet: 'Diyabet / Şeker',
  epilepsi: 'Epilepsi / Sara',
  kalp: 'Kalp Rahatsızlığı',
  g6pd: 'Favizm / G6PD',
  gelisim: 'Özel Öğrenme / Gelişim',
};
