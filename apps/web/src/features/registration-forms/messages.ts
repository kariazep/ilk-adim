import { format } from 'date-fns';
import { CHILDREN_METIN } from '../children/messages';
import type { KayitFormuSlug } from '@shared/documents';
import type { FeeAdjustmentTur, FeePeriod } from '@shared/fees';
import type { KayitFormuVerisi } from './api';

// features/registration-forms/messages.ts — G46 Dalga B Görev B1 Adım 3.
// Arayüzde görünen HER metin buradan gelir (CLAUDE.md — i18n anahtarı
// zorunluluğu); mevzuat sabitleri (SOZLESME_*) `docs/superpowers/specs/
// 2026-09-12-g46-mevzuat-ekleri.md` §EK-2'den BİREBİR kopyadır — elle
// yeniden yazılmaz, kısaltılmaz (E11, E13).

export const EK1_SURUM = 'MEB OÖEİKY EK-1 (RG-14/10/2023-32339)';
export const SOZLESME_SURUM = 'MEB OÖEİKY EK-2 (RG-14/10/2023-32339)';
export const BOS_ALAN = '……………………………';

export const REGISTRATION_FORMS_METIN = {
  tur: {
    'acil-durum-formu': 'Acil Durumlarda Başvuru Formu',
    'ogrenci-bilgi-formu': 'Öğrenci Bilgi Formu',
    'veli-sozlesmesi': 'Okul Öncesi Veli Sözleşmesi',
  } satisfies Record<KayitFormuSlug, string>,
  turKisa: { 'acil-durum-formu': 'EK-1', 'ogrenci-bilgi-formu': 'ÖBF', 'veli-sozlesmesi': 'Sözleşme' } satisfies Record<
    KayitFormuSlug,
    string
  >,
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
    // G89-A (K5) — indirim/yemek/servis ELLE alanları KALKTI (Ödeme planı
    // artık modelden dolar, `duzeltme` grubuna bkz.); yalnız "Ek not" elle
    // kalır. `elleHata` de bu üçle birlikte KALDIRILDI (tutar doğrulaması
    // artık `feeAdjustmentSchema`/SQL CHECK'lerinde, buradaki serbest metin
    // alanının doğrulanacak bir tutarı yok).
    elle: {
      ekNot: 'Ek not',
    },
    // G89-A (K5) — sözleşmedeki "Ödeme planı" tablosunun plan satırının
    // altında listelenen çocuğa kalıcı indirim/ek kalem tanımları
    // (`veli-sozlesmesi.tsx` `OdemePlani`, `u.duzeltmeler`). Tür etiketleri
    // `@shared/fees`'in `FEE_ADJUSTMENT_TUR_LABEL`ıyla AYNI DEĞERLER —
    // burada AYRI tanımlanır (yaprak modül disiplini: `messages.ts` bir
    // `@shared` paketini DEĞER olarak import ETMEZ, yalnız tip; G88 devri
    // notu AYNEN).
    duzeltme: {
      tur: { indirim: 'İndirim', ek_kalem: 'Ek kalem' } satisfies Record<FeeAdjustmentTur, string>,
    },
    donemEtiketleri: { monthly: 'Aylık', term: 'Dönemlik', yearly: 'Yıllık' } satisfies Record<FeePeriod, string>,
    veli: 'Öğrenci Velisi',
    mudur: 'Okul Müdürü',
    adiSoyadi: 'Adı Soyadı',
    imzasi: 'İmzası',
    tckn: 'T.C. Kimlik No',
    dipnot: 'Bu sözleşme ıslak imza ile geçerlidir.',
    ozelHususlarSurum: (surum: string) => `Ek maddeler sürümü: ${surum}`,
  },
  dipnot: {
    uretim: (tarih: string) => `Üretim tarihi: ${tarih}`,
    egitimYili: (yil: string) => `Eğitim yılı: ${yil}`,
    surum: (surum: string) => `Şablon: ${surum}`,
    islakImza: 'Islak imza gerekir',
  },
  ayar: {
    baslik: 'Sözleşme Ek Maddeleri',
    aciklama:
      'Kayıt sözleşmesinin 19 resmî maddesinden sonra basılan, okulun kendi eklediği maddeler. Her satır bir madde; her yayım yeni sürüm olur, eski sürümler saklanır.',
    aktifSurum: 'Aktif sürüm',
    yayinTarihi: (t: string) => `Yayın: ${t}`,
    bos: { baslik: 'Henüz ek madde yok', aciklama: 'Sözleşme yalnız 19 resmî maddeyle basılır. İlk sürümü aşağıdan yayımla.' },
    hata: { baslik: 'Ek maddeler yüklenemedi', aciklama: 'Tekrar deneyin. Sorun sürerse uygulamayı kapatıp yeniden açın.', tekrarDene: 'Tekrar dene' },
    form: {
      surum: 'Sürüm etiketi',
      surumOrnek: 'ör. 2026-2027 v1',
      icerik: 'Ek maddeler (her satır bir madde)',
      yayimla: 'Yeni sürüm yayımla',
    },
    dogrulama: {
      surumGerekli: 'Sürüm etiketi gerekli',
      surumUzun: 'Sürüm etiketi en fazla 40 karakter olabilir',
      icerikGerekli: 'En az bir madde yazılmalı',
      icerikUzun: 'İçerik en fazla 20000 karakter olabilir',
    },
    gecmis: 'Sürüm geçmişi',
    basari: 'Yeni sürüm yayımlandı',
  },
  hatalar: {
    yetkisiz: 'Bu işlem için yetkiniz yok.',
    gecersizGirdi: 'Girilen bilgiler geçersiz.',
    bulunamadi: 'Seçilen öğrencilerden biri bulunamadı ya da görüntüleme yetkiniz yok.',
    surumMevcut: 'Bu sürüm etiketi zaten kullanılmış; farklı bir etiket yazın.',
    bilinmeyen: 'Bir şeyler ters gitti. Lütfen tekrar deneyin.',
  },
  modal: {
    baslik: (cocukAdi: string) => `Kayıt formu — ${cocukAdi}`,
    aciklama: 'Form sistem verisiyle önceden dolduruldu. Yazdırın, veliye imzalatın, imzalı kopyayı teslim alın.',
    sekmelerAria: 'Form türü',
    yazdir: 'Yazdır',
    teslim: 'İmzalı kopya teslim alındı',
    kapat: 'Kapat',
    teslimIpucu: 'Önce formu yazdırın.',
    teslimBasari: 'Belge teslim edildi olarak işaretlendi.',
    elleBaslik: 'Yazdırmadan önce (kaydedilmez)',
    belgeAdi: (turAdi: string, cocukAdi: string) => `${turAdi} — ${cocukAdi}`,
    logBaslik: (turAdi: string) => turAdi,
    logHedef: (surum: string) => `1 öğrenci — ${surum}`,
    logHata: 'Yazdırma kaydı yazılamadı (belge yine de yazdırıldı).',
    hata: { baslik: 'Form hazırlanamadı', tekrarDene: 'Tekrar dene' },
    // G89-D — sunucu tarafında PDF üretip `generated_documents`e kaydeden
    // "PDF üret ve kaydet" düğmesi (yalnız tekil form modalı; toplu baskı
    // KAPSAM DIŞI). Yazdır akışıyla KARIŞTIRILMAZ — ayrı bir mutasyon.
    pdf: {
      dugme: 'PDF üret ve kaydet',
      basarili: 'PDF üretildi ve kaydedildi.',
      indir: 'İndir',
      hata: 'PDF üretilemedi. Lütfen tekrar deneyin.',
    },
  },
  // G46 Dalga E Görev E1 — toplu baskı (filtrelenen öğrenciler için EK-1/ÖBF,
  // /documents özet şeridi); sözleşme toplu düğmesi YOK (K-G46-4).
  toplu: {
    ek1: (n: number) => `Filtrelenenler için EK-1 yazdır (${n})`,
    obf: (n: number) => `Filtrelenenler için Öğrenci Bilgi Formu yazdır (${n})`,
    ustSinir: 'En fazla 100 öğrenci; filtreyi daraltın',
    belgeAdi: (turAdi: string, okulAdi: string) => `${turAdi} — ${okulAdi}`,
    logHedef: (n: number, surum: string) => `${n} öğrenci — ${surum}`,
    hazirlaniyor: 'Formlar hazırlanıyor…',
    logHata: 'Yazdırma kaydı yazılamadı (formlar yine de yazdırıldı).',
  },
} as const;

// ── Mevzuat metinleri (EK-2) — docs/superpowers/specs/2026-09-12-g46-mevzuat-ekleri.md
// §EK-2'den BİREBİR (sözleşme metni kod bloğu). Yalnız [IL]/[EGITIM_YILI]/[AYLIK_KATKI_PAYI]
// yer tutucuları {il}/{egitimYili}/{aylikKatkiPayi} olur; kaynaktaki satır
// sarmaları TEK satıra (aralarına tek boşluk konarak) birleştirilir; noktalama,
// "1-"/"3- " numaralama biçimi ve 8. maddedeki açık-kapanmayan tırnak AYNEN
// korunur (kaynak dosyasında §EK-2 kod bloğunun altındaki 'Not:' paragrafı). Metin DEĞİŞTİRİLMEZ (E11, E13).

export const SOZLESME_GIRIS = (okulAdi: string, cocukAdi: string, veliAdi: string): string =>
  `İş bu sözleşme, ${okulAdi} okulu müdürlüğü ile ${cocukAdi}'nın velisi olan ${veliAdi}'nın arasında okul öncesi eğitim alacak çocuğun eğitimine yönelik olarak karşılıklı yükümlülükleri belirlemek amacıyla düzenlenmiştir.`;

export const SOZLESME_MADDELER: readonly string[] = [
  '1-{il} İl Millî Eğitim Müdürlüğü Tespit Komisyonu tarafından {egitimYili} eğitim-öğretim yılı için belirlenen aylık katkı payı {aylikKatkiPayi} TL dir.',
  '2-Veli belirlenen katkı payını her ayın 15 ini takip eden ilk üç iş günü içinde öder.',
  '3- Veli, okul yönetimince belirlenen eğitim şekline uymak zorundadır.',
  '4- Eylül ayı ile yarıyıl tatilinde aylık katkı payı tam olarak tahsil edilir.',
  '5-Haziran ayı ile 15 günden fazla rapora dayalı devamsızlık durumunda ise katkı payı alınmaz.',
  '6-Yönetmeliğin 7 nci maddesinde belirtilen durumlara istinaden bir seferde 15 günden fazla süre ile eğitim-öğretime ara verilmesi durumlarında, alınan katkı payı bir sonraki ayın katkı payına sayılır.',
  '7- Çocuğu okula kayıt yaptırdığı halde hiçbir hizmet almadan kayıttan vazgeçilmesi halinde alınan katkı payı iade edilir.',
  '8-Çocukların devamsızlığından okul yönetimi haberdar edilir. Bulaşıcı bir hastalık nedeniyle okula gelmeyen çocuklar, hastalık sonrasında "okula devamında sakınca olmadığına dair sağlık kuruluşlarından alınan tabip raporu getirmek zorundadır. Çocukların kullandıkları ilaçların takibi veli tarafından yapılmak zorundadır. Bu konuda okul yönetiminden ve öğretmenden talepte bulunulamaz.',
  '9- Devamsızlık yapan çocukla ilgili olarak bu Yönetmeliğin 18 inci maddesinin ikinci fıkrasının (b) bendi gereği işlem yapılır. Hizmet aldığı halde katkı payı ödemeyen veliler için, alacağın tahsiline yönelik genel hükümler çerçevesinde işlem yapılır.',
  '10-Okul Öncesi Eğitim Programı gereğince yapılması gereken ve okulun bulunduğu belediye hudutları içerisinde gerçekleştirilecek müze ziyareti, tiyatro ve benzeri sosyal etkinlikler ilgili mevzuatına göre yapılır.',
  '11-Okul yönetimince gerekli görülerek yakın çevre inceleme gezisi, tiyatro ve benzeri eğitim etkinliklerinin ücreti veli tarafından ayrıca karşılanır.',
  '12-Çocuklara maddi değeri yüksek olan kolye, küpe ve benzeri süs eşyaları takılmaz. Üzerinde isim yazılmayan çocuğa ait eşyanın ve izinsiz takılan süs eşyalarının kaybolması durumunda, öğretmen ya da okul yönetimi sorumlu değildir.',
  '13- Veli, okul yönetimi ve öğretmenin izni olmadan etkinlik sınıflarına giremez. Ancak, istekli olması durumunda önceden belirlenecek bir program doğrultusunda eğitim etkinliklerine katılabilir.',
  '14-Veli okul yönetimi ve grup öğretmenlerinin düzenlediği toplantılara katılmak zorundadır.',
  '15-Veli çocuğunu zamanında okula getirmek ve eğitim bitiminde okuldan almakla yükümlüdür.',
  '16-Okul yönetimi çocukları, sadece Yönetmeliğin ekinde yer alan EK-1 Acil Durumlarda Başvuru Formunda belirtilen kişilere teslim eder. Zorunlu hâllerde çocukların, EK-1 de belirtilen kişiler dışındaki şahıslar tarafından teslim alınması istenmesi durumunda, velinin okul yönetimine yazılı beyanda bulunması zorunludur.',
  '17-Veli, okul yönetiminin gerekli gördüğü durumlarda, çocuğunun sağlık taramasını, gerekirse tedavisini yaptırmak zorundadır.',
  '18-Bu sözleşmede belirtilmeyen hususlarda yönetmelik hükümleri uygulanır.',
  '19-Sözleşmede belirtilen hususlarla ilgili yaşanacak uyuşmazlık halinde {il} ilindeki mahkemeler yetkilidir.',
];

export const SOZLESME_KAPANIS = (maddeSayisi: number, tarih: string): string =>
  `İş bu sözleşme ${maddeSayisi} madde olup ${tarih} tarihinde iki nüsha olarak düzenlenmiş ve taraflarca imza edilmiştir.`;

export const SOZLESME_YILDIZLI_NOT =
  '* Bu sözleşmeye Yönetmelik maddelerine aykırı olmamak kaydıyla okul yönetimince gerektiğinde madde eklenebilir.';

// ── Yardımcılar ────────────────────────────────────────────────────────────

export function yakinlikEtiketi(relation: string): string {
  return (CHILDREN_METIN.yakinlik as Record<string, string>)[relation] ?? relation;
}

export function cinsiyetEtiketi(gender: string | null): string {
  if (!gender) return '';
  return (CHILDREN_METIN.form.cinsiyetSecenekleri as Record<string, string>)[gender] ?? gender;
}

export function formatKayitTarihi(iso: string): string {
  // 'YYYY-MM-DD' → 'dd.MM.yyyy'. Yerel saat kaymasına takılmaması için
  // gece yarısı UTC yerine yerel gece yarısı ayrıştırılır (istanbulBugun notu).
  return format(new Date(`${iso}T00:00:00`), 'dd.MM.yyyy');
}

export function formatTutarSade(deger: string | number): string {
  return new Intl.NumberFormat('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Number(deger));
}

export function formatYayinTarihi(iso: string): string {
  return new Intl.DateTimeFormat('tr-TR', { dateStyle: 'medium', timeZone: 'Europe/Istanbul' }).format(new Date(iso));
}

export function dipnotSatirlari(veri: KayitFormuVerisi, surum: string, ekSatirlar: string[] = []): string[] {
  const D = REGISTRATION_FORMS_METIN.dipnot;
  return [D.uretim(formatKayitTarihi(veri.uretimTarihi)), D.egitimYili(veri.egitimYili), D.surum(surum), D.islakImza, ...ekSatirlar];
}

export function mapRegistrationFormsError(error: unknown): string {
  const H = REGISTRATION_FORMS_METIN.hatalar;
  if (error instanceof Error) {
    if (error.message.includes('surum_mevcut')) return H.surumMevcut;
    if (error.message.includes('bulunamadi')) return H.bulunamadi;
    if (error.message.includes('yetkisiz')) return H.yetkisiz;
    if (error.message.includes('gecersiz_girdi')) return H.gecersizGirdi;
  }
  return H.bilinmeyen;
}
