import { RELATIONS } from '@shared/children-sabitler';
import type { Relation } from '@shared/children-sabitler';
import { CHILDREN_METIN } from '../children/messages';
import { CONTACTS_METIN } from '../contacts/messages';

// features/guardians/messages.ts — G68 Dalga B Görev 1 (Sonnet-A; spec
// docs/superpowers/specs/2026-09-18-g68-veliler-ekrani-design.md §3, PLAN
// Dalga B GÖREV 1). `/guardians` ekranının (Veliler + Diğer kişiler
// sekmeleri) TÜM kullanıcıya görünen metinleri burada — Dalga C (ekran
// bileşenleri) yeni metin YAZMAZ, yalnız bu sözlüğü tüketir.
//
// G68 Dalga F1 — yaprak kuralı: `@shared` DEĞER importu yalnız
// `*-sabitler` modüllerinden (zod zinciri ithal edilmez).
//
// Kopyalama YASAĞI — üç somut karar (görev kartı adım 2):
// (a) İlişki etiketleri YENİDEN KULLANILIR: `CHILDREN_METIN.yakinlik`
//     (children/messages.ts) — kendi haritamız YOK. Seçenek kümesi
//     `RELATIONS` (@shared/children: anne/baba/anneanne/babaanne/dede/vasi/
//     diger) — DB enum'u burada DEĞİŞTİRİLMEZ (CLAUDE.md).
// (b) Kişi durum etiketleri YENİDEN KULLANILIR: `CONTACTS_METIN.durum`
//     (contacts/messages.ts: pending/approved/rejected) — kendi haritamız
//     YOK.
// (c) KVKK silme metinleri KENDİ metnini alır: privacy/messages.ts'teki
//     `veliSilBaslik`/`veliSilAciklama`/`veliSilindi` (KVKK talep akışının
//     dialog/toast metinleri) KVKK-talep AKIŞINA özgüdür — "Şimdi talebi
//     işlendi olarak işaretleyebilirsiniz" cümlesi buraya (bağımsız
//     /guardians ekranından tetiklenen soft_delete_guardian çağrısına)
//     UYMAZ, o metin BİR KVKK TALEP SATIRININ bağlamına aittir. `kvkkSilOnay`
//     aşağıda kendi metnini taşır.

// cocukBagla + detay bölümlerinin AYNI nesneyi paylaştığı bayrak etiketleri
// (görev kartı adım 1: "bayraklar detay.bayraklar ile AYNI nesne yeniden
// kullanılır") — tek yerden tanımlanır, iki grupta da REFERANS edilir.
const BAYRAK_ETIKETLERI = {
  birincil: 'Birincil veli',
  yasalTemsilci: 'Yasal temsilci',
  teslimAlabilir: 'Teslim alabilir',
  acilKisi: 'Acil durum kişisi',
  bildirim: 'Bildirim alır',
} as const;

// cocukBagla.iliski.secenekler — RELATIONS'tan (@shared/children) türetilir,
// etiketler CHILDREN_METIN.yakinlik'ten (yeniden kullanım, kopya YOK).
const ILISKI_SECENEKLERI = RELATIONS.map((deger) => ({
  deger,
  etiket: CHILDREN_METIN.yakinlik[deger],
}));

export const GUARDIANS_METIN = {
  baslik: 'Veliler',
  // G93-D-1 (Sonnet-B) — plan A1 tablosuyla birebir; sayfa açıklaması ≤ 80 karakter.
  aciklama: 'Veli kayıtları ve çocuk bağlantıları.',
  sekmeler: {
    veliler: 'Veliler',
    kisiler: 'Diğer kişiler',
    // G68 Dalga F1 — sekme sayaçları (C2'de kaldırılmıştı, F2'de geri
    // gelir): `(${n})` — badge/rozet DEĞİL, sekme başlığının yanına eklenen
    // düz metin eki.
    sayi: (n: number) => `(${n})`,
  },
  arama: {
    placeholder: 'Ad, telefon ya da e-posta ara',
  },
  suzgecler: {
    sinif: {
      etiket: 'Sınıf',
      tumu: 'Tüm sınıflar',
    },
    cokCocuk: 'Birden çok çocuğu olanlar',
  },
  tablo: {
    sutunlar: {
      ad: 'Ad Soyad',
      telefon: 'Telefon',
      eposta: 'E-posta',
      cocuklar: 'Çocuklar',
      eylem: 'İşlem',
    },
    ac: 'Aç',
    dahaFazla: (n: number) => `+${n}`,
  },
  detay: {
    iletisim: 'İletişim',
    cocuklar: 'Çocuklar',
    evraklar: 'Evraklar',
    duzenle: 'Düzenle',
    kvkkSil: 'Veli kaydını sil',
    bayraklar: BAYRAK_ETIKETLERI,
    iliski: (r: Relation) => CHILDREN_METIN.yakinlik[r],
    bagiKaldir: 'Bağı kaldır',
    cocukBagla: 'Çocuk bağla',
    bosCocuk: 'Bu veliye bağlı çocuk yok.',
    // G68-D-1 F-1 — "Evraklar" bölümündeki link artık "Çocuklar" bölümüyle
    // AYNI ("Elif Demir") DEĞİL: hedefi de (?sekme=evrak) metni de farklı,
    // kullanıcı iki bölümü ayırt edebilsin.
    evrakLink: (cocukAd: string) => `${cocukAd} — Evraklar`,
  },
  duzenle: {
    baslik: 'Veliyi düzenle',
    // G68-D-1 F-2 — dialog başlığıyla ilk alan arasına DialogDescription.
    aciklama: 'Velinin iletişim bilgilerini güncelleyin.',
    alanlar: {
      adSoyad: { etiket: 'Ad Soyad', placeholder: 'Ad Soyad girin' },
      telefon: { etiket: 'Telefon', placeholder: '05xx xxx xx xx' },
      eposta: { etiket: 'E-posta', placeholder: 'ornek@eposta.com' },
      adres: { etiket: 'Adres', placeholder: 'Adres girin' },
    },
    dogrulama: {
      adKisa: 'Ad Soyad en az 2 karakter olmalı.',
      telefonBicim: 'Geçerli bir telefon numarası girin.',
      epostaBicim: 'Geçerli bir e-posta adresi girin.',
      adresUzun: 'Adres en fazla 500 karakter olabilir.',
    },
    kaydet: 'Kaydet',
    vazgec: 'Vazgeç',
    kaydedildi: 'Veli bilgileri güncellendi.',
  },
  cocukBagla: {
    baslik: 'Çocuk bağla',
    // G68-D-1 F-2 — dialog başlığıyla ilk alan arasına DialogDescription.
    aciklama: 'Bu veliye bağlanacak öğrenciyi seçin ve yakınlığını belirtin.',
    cocukSec: 'Çocuk seç',
    cocukAra: 'Öğrenci ara',
    // G68-D-1 F-3 — "Çocuk seç" bloğunun üçüncü durumu: sonuç boş VE arama
    // boş (henüz hiç aranmadı ama okulda başka bağlanabilir öğrenci de yok).
    // `bosDurum.aramaSonucYok` bu durumda YANLIŞ mesaj verirdi (kullanıcı
    // hiçbir şey aramadı).
    bosAday: 'Bağlanabilecek başka öğrenci yok.',
    iliski: {
      etiket: 'Yakınlık',
      secenekler: ILISKI_SECENEKLERI,
    },
    bayraklar: BAYRAK_ETIKETLERI,
    bagla: 'Bağla',
    baglandi: 'Çocuk bağlandı.',
  },
  bagiKaldirOnay: {
    baslik: 'Bağı kaldır',
    aciklama: (cocukAd: string) => `${cocukAd} adlı öğrenciyle olan bağ kaldırılsın mı? Bu işlem geri alınamaz.`,
    onayla: 'Bağı kaldır',
    kaldirildi: 'Bağ kaldırıldı.',
  },
  // (c) — dosya başı yorumu: privacy/messages.ts'teki KVKK-talep akışı
  // metinleri KOPYALANMAZ, kendi metnimiz.
  kvkkSilOnay: {
    baslik: 'Veli kaydı silinsin mi?',
    aciklama: 'Bu veli kaydı silinecek. Bu işlem geri alınamaz. Velinin bir öğrenciye bağı varsa önce öğrenci kartından bağı kaldırın.',
    onayla: 'Evet, sil',
    silindi: 'Veli kaydı silindi.',
  },
  kisiler: {
    // G68-D-1 F-6 (Sonnet-B tüketir) — "Diğer kişiler" sekmesinin arama
    // kutusu yalnız ad + telefonda arar (api.ts); üstteki `arama.placeholder`
    // ("… e-posta ara") bu sekme için YANLIŞ vaat ediyordu — kendi metni.
    aramaPlaceholder: 'Ad ya da telefon ara',
    sutunlar: {
      ad: 'Ad Soyad',
      cocuk: 'Öğrenci',
      iliski: 'Yakınlık',
      telefon: 'Telefon',
      teslim: 'Teslim Alabilir',
      durum: 'Durum',
      talepEden: 'Talep eden',
      eylem: 'İşlem',
    },
    // (b) — dosya başı yorumu: contacts/messages.ts'teki durum etiketleri
    // YENİDEN KULLANILIR, kopya YOK.
    durum: CONTACTS_METIN.durum,
    // Dalga B Opus bulgusu (2) — DEĞERLER artık CONTACTS_METIN.durum
    // REFERANSI (kopya literal YOK; "Onaylı" ≠ "Onaylandı" tutarsızlığı
    // buradan doğmuştu). `tumu` bu süzgeçte AYNEN kalır (durum sözlüğünde
    // karşılığı yok).
    suzgec: {
      tumu: 'Tümü',
      bekleyen: CONTACTS_METIN.durum.pending,
      onayli: CONTACTS_METIN.durum.approved,
      reddedilen: CONTACTS_METIN.durum.rejected,
    },
    // Dalga B Opus bulgusu (1) — requested_by null → 'personel' (şema yorumu
    // AYNEN, api.ts:toContactRow).
    talepEden: {
      veli: 'Veli',
      personel: 'Personel',
    },
    onayla: 'Onayla',
    reddet: 'Reddet',
    duzenle: 'Düzenle',
    sil: 'Sil',
    // Reddedilmiş (terminal) satırın eylem hücresi — ne onay/red ne düzenle/
    // sil (kisiler-bolumu.tsx'teki `KisiSatiri`'nın "Ortak satır" başlık yorumuyla AYNI ilke: "ne düzenlenir ne resolve
    // edilir").
    islemYok: 'İşlem yok',
    retDialog: {
      baslik: 'Kişi talebini reddet',
      notEtiket: 'Red notu',
      notZorunlu: 'Reddetmek için bir not girin.',
      gonder: 'Reddet',
    },
    silOnay: {
      baslik: 'Kişiyi sil',
      aciklama: 'Bu kişi kaydı silinecek. Bu işlem geri alınamaz.',
      onayla: 'Sil',
    },
    cozuldu: (durum: 'approved' | 'rejected') => (durum === 'approved' ? 'Talep onaylandı.' : 'Talep reddedildi.'),
    guncellendi: 'Kişi bilgileri güncellendi.',
    silindi: 'Kişi kaydı silindi.',
    bos: 'Kayıt bulunamadı.',
  },
  hatalar: {
    yetkisiz: 'Bu işlem için yetkiniz yok.',
    gecersiz_girdi: 'Girilen bilgileri kontrol edin.',
    bulunamadi: 'Kayıt bulunamadı.',
    telefon_kullanimda: 'Bu telefon numarası okulda başka bir veliye ait.',
    // `link_guardian_child` (Çocuk Bağla dialogu) fırlatır.
    zaten_bagli: 'Bu çocuk zaten bu veliye bağlı.',
    son_temsilci: 'Bu bağ kaldırılırsa öğrencinin birincil velisi ya da yasal temsilcisi kalmaz. Önce başka bir veliyi birincil/yasal temsilci yapın.',
    gecersiz_durum: 'Bu işlem kaydın güncel durumuyla uyumlu değil. Uygulamayı kapatıp yeniden açın ve tekrar deneyin.',
    // soft_delete_guardian'ın 3. hata kodu (privacy/api.ts:softDeleteGuardian)
    // — KVKK silme bu ekrandan da çağrılır. privacy/messages.ts:
    // PRIVACY_HATA_MESAJLARI.veli_bagli'nin AYNI anlamdaki metni — o sabit
    // EXPORT EDİLMEDİĞİNDEN (yalnız mapPrivacyError dışa açık) buraya
    // import EDİLEMEZ, bu yüzden KENDİ literalimiz (escapeOrFilterValue
    // İLE AYNI "tek tüketicili küçük parça paylaşılan modüle taşınmaz"
    // gerekçesi — burada "taşınamaz", çünkü kaynak zaten private).
    veli_bagli: 'Bu velinin bir öğrenciye bağı var. Önce öğrenci kartından bağı kaldırın, sonra tekrar deneyin.',
    bilinmeyen: 'Bir şeyler ters gitti. Lütfen tekrar deneyin.',
  },
  bosDurum: {
    veliYok: 'Henüz veli kaydı yok.',
    kisiYok: 'Henüz kişi kaydı yok.',
    aramaSonucYok: 'Arama sonucu bulunamadı.',
    // veli-listesi.tsx boş+süzgeç-aktif dalının sıfırlama düğmesi.
    sifirla: 'Filtreleri sıfırla',
  },
  hataDurumu: {
    baslik: 'Bilgiler yüklenemedi',
    aciklama: 'Tekrar deneyin. Sorun sürerse uygulamayı kapatıp yeniden açın.',
    tekrarDene: 'Tekrar dene',
  },
  yukleniyor: 'Yükleniyor…',
  sayfalama: {
    dahaFazla: 'Daha fazla yükle',
    hepsiYuklendi: 'Tüm kayıtlar yüklendi.',
  },
  // G109 T16 — "Dışa aktar" menüsünün (Excel / CSV / PDF raporu) veli listesi tanımı
  // (features/guardians/disa-aktarim.ts tüketir). `kolonlar` anahtar sırası sütun sırasıdır.
  // Telefon, e-posta ve adres BİLİNÇLİ olarak dosyadadır: menü yalnız kurucuya açıktır ve her
  // çıktıdan önce dışa aktarma kaydı (log_organization_export) yazılır.
  disaAktar: {
    belgeAdi: 'Veli Listesi',
    dosyaAdiGovdesi: 'veli-listesi',
    kolonlar: {
      adSoyad: 'Ad Soyad',
      telefon: 'Telefon',
      eposta: 'E-posta',
      adres: 'Adres',
      cocuklar: 'Çocuklar',
      kayitTarihi: 'Kayıt Tarihi',
    },
    filtre: {
      arama: 'Arama',
      sinif: 'Sınıf',
      cokCocuk: 'Çok çocuklu',
      evet: 'Evet',
    },
    ozet: {
      toplam: 'Toplam veli',
    },
  },
} as const;

// RPC/istemci hata kodu → metin eşlemesi (distribution/messages.ts:
// mapDistributionError / academic-year/messages.ts:mapRolloverError İLE
// AYNI kalıp: `Record<string, string>` + `error.message in KAYIT`, DEĞİL
// `.includes()` zinciri — GUARDIANS_METIN `as const` olduğundan alt nesnesi
// genel index imzası taşımaz, `error.message in obj` sonrası `obj[…]`
// indekslemesi için `Record<string, string>` GEREKİR).
const GUARDIAN_HATA_MESAJLARI: Record<string, string> = {
  yetkisiz: GUARDIANS_METIN.hatalar.yetkisiz,
  gecersiz_girdi: GUARDIANS_METIN.hatalar.gecersiz_girdi,
  bulunamadi: GUARDIANS_METIN.hatalar.bulunamadi,
  telefon_kullanimda: GUARDIANS_METIN.hatalar.telefon_kullanimda,
  zaten_bagli: GUARDIANS_METIN.hatalar.zaten_bagli,
  son_temsilci: GUARDIANS_METIN.hatalar.son_temsilci,
  gecersiz_durum: GUARDIANS_METIN.hatalar.gecersiz_durum,
  veli_bagli: GUARDIANS_METIN.hatalar.veli_bagli,
  // Dalga B Opus bulgusu (5) — hook'un kişi mutasyonları (deleteChildContact/
  // resolveChildContact/updateChildContact) bu kodu da fırlatabilir;
  // CONTACTS_METIN'den YENİDEN KULLANILIR (kendi ev sahibi zaten bu kodu
  // tanımlıyor).
  kayit_referansli: CONTACTS_METIN.hatalar.kayit_referansli,
};

// distribution/academic-year/messages.ts İLE AYNI kalıp (tam kod eşlemesi).
export function mapGuardianError(error: unknown): string {
  if (error instanceof Error && error.message in GUARDIAN_HATA_MESAJLARI) {
    return GUARDIAN_HATA_MESAJLARI[error.message];
  }
  return GUARDIANS_METIN.hatalar.bilinmeyen;
}
