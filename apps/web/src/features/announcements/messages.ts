// features/announcements/messages.ts
// §10.7: kullanıcıya görünen tüm metinler burada, JSX'e gömülmez. Görev 6
// (Aşama 10) bu dosyayı ekransız üretmişti (attendance/reports/messages.ts
// kalıbı); Görev 9 (/announcements + /announcements/new) artık gerçek
// ekranları tüketmesiyle liste/form/sil/hedef sözlükleri eklendi.
// Görev 13 — İlkadım şablonu (4ff0a4c AnnouncementsPanel): sekme sözlükleri +
// şablon-kütüphanesi (Görev 12'nin DB+statik omurgası) metinleri eklendi.
// Y4-5a — Analitik ve Toplu İletişim sekmeleri (ve sözlükleri) kalktı; 3
// sekme (Pano/Oluştur/İncele). Bu dosya
// (Dalga B'nin `features/analytics/messages.ts`in AKSİNE) zod'lu bir modül
// İTHAL ETMEZ (web e2e ağacı ve onun ithal zinciri bekçisi Y7-7'de kalktı).
import { format, isSameMonth } from 'date-fns';
import type { Audience } from '@shared/announcements';
import { turkishSearchVariants } from '@shared/turkish-search';

const HATA_GENEL = 'Bir şeyler ters gitti. Lütfen tekrar deneyin.';

export const ANNOUNCEMENTS_METIN = {
  liste: {
    baslik: 'Duyurular',
    // G93-D-1 Görev A1 — /announcements PageContainer description'ı (Dalga
    // E'de bağlanır; bu koşuda route dosyasına DOKUNULMAZ).
    aciklama: 'Okul duyuruları: hazırlama ve yazdırma.',
    yeniDuyuru: 'Yeni Duyuru',
    // classes/detail.tsx'teki `CLASSES_METIN.detay.sinifiSil` düğmesi + `ConfirmDialog` ikilisiyle AYNI gerekçe: tetikleyici
    // metni ConfirmDialog'un onay butonuyla ("Sil" — sil.onayla) ÇAKIŞMASIN
    // diye tam ifade ("Sınıfı Sil" emsali).
    silSatir: 'Duyuruyu Sil',
    bos: {
      baslik: 'Henüz duyuru yok',
      aciklama: 'İlk duyuruyu eklediğinizde burada görünür.',
    },
  },
  // §9.4 KATEGORİ etiketi (hedef kitle) — semantic Badge YASAK, çağıran taraf
  // (routes/announcements/index.tsx) accent-pill ile render eder; bu sözlük
  // yalnız görünen metni taşır.
  hedef: {
    all: 'Herkes',
    classes: 'Sınıflar',
    staff: 'Personel',
  } as Record<Audience, string>,
  form: {
    baslik: 'Yeni Duyuru',
    alanlar: {
      title: { etiket: 'Başlık' },
      body: { etiket: 'İçerik' },
      audience: { etiket: 'Hedef kitle' },
      classIds: { etiket: 'Sınıflar' },
    },
    kaydet: 'Kaydet',
    basarili: 'Duyuru kaydedildi.',
    // G9 (4-durum taraması, SMALL bulgu) — classesQuery kendi durumunu
    // BLOKLAMAZ (dosya başı yorumu AYNEN kalır — sınıf seçenekleri boş
    // gelirse form yine kullanılabilir), ama fetch GERÇEKTEN hata verirse
    // ÖNCEDEN hiçbir görsel işaret YOKTU: hedef="Sınıflar" seçiliyken liste
    // sessizce boş açılıyordu — zod'un "En az bir sınıf seç" hatasından
    // AYIRT EDİLEMİYORDU (kullanıcı seçenek YOK sanıp pes ediyordu, oysa
    // asıl sorun geçici bir bağlantı hatasıydı). Bu satır o boşluğu kapatır.
    siniflarHata: 'Sınıf listesi yüklenemedi.',
    siniflarTekrarDene: 'Tekrar dene',
  },
  sil: {
    baslik: 'Duyuruyu sil',
    aciklama: 'Bu duyuru silinsin mi? Duyuru arşivlenir ve listede görünmez.',
    onayla: 'Sil',
    basarili: 'Duyuru silindi.',
  },
  // Ekran-seviyesi sorgu hatası (durumlar: yükleniyor/boş/hata) —
  // ATTENDANCE_METIN.hata/REPORTS_METIN.hata İLE AYNI kalıp.
  hata: {
    baslik: 'Duyurular yüklenemedi',
    aciklama: 'Tekrar deneyin. Sorun sürerse uygulamayı kapatıp yeniden açın.',
    tekrarDene: 'Tekrar dene',
    genel: HATA_GENEL,
  },
  // announcements tablosuna DOĞRUDAN insert/update — attendance/reports'un
  // save_* RPC'lerinin AKSİNE burada bir SQL fonksiyonu YOK (task-6-brief
  // AYNEN: "doğrudan insert"), bu yüzden gecersiz_girdi/yetkisiz P0001
  // literalleri normalde SIZMAZ (RLS ihlali ham "new row violates row-level
  // security policy" döner). Yine de Global Kısıtlar'ın AYNEN istediği
  // mapError kalıbı (attendance/reports emsali) korunur — createAnnouncement'ın
  // kendi oturum kontrolü (api.ts) 'yetkisiz'i BİLEREK fırlatır (oturumsuz
  // çağrı), bu literal BURADAN geçer.
  hatalar: {
    yetkisiz: 'Bu işlem için yetkiniz yok.',
    gecersiz_girdi: 'Girilen bilgileri kontrol edin.',
    baglanti: 'İşlem şu anda yapılamıyor. Duyuru kaydedilmedi — tekrar deneyin; sorun sürerse uygulamayı kapatıp yeniden açın.',
    bilinmeyen: HATA_GENEL,
  },
  // Görev 13 — sekme çubuğu (features/announcements/components/sekme-cubugu.tsx).
  // Kaynak (4ff0a4c) 3 üst-sekmeydi (list/communication/analytics); list'in İÇ
  // durumları (list/create/view) burada EŞ DÜZEY sekmelere yükseltildi.
  // Y4-5a: Analitik ve Toplu İletişim sekmeleri kalktı — yalnız Pano/Oluştur/İncele.
  sekmeler: {
    pano: 'Pano',
    olustur: 'Oluştur',
    incele: 'İncele',
  },
  // Pano — 4 istatistik kartı (brief AYNEN: toplam/bu ay/hedef-genel/
  // hedef-sınıf). Kaynağın 4 kartı (statTotalAnnouncements/statDirectoryParents
  // ile kısa mesaj ve e-posta simülasyon sayaçları) MVP'de YOK — bunlar iletişim-simülasyon
  // sayaçlarıydı (Toplu İletişim Yakında'ya taşındı), yerine gerçek
  // announcements tablosundan türeyen 4 sayım kondu.
  istatistik: {
    toplam: 'Toplam Duyuru',
    buAy: 'Bu Ay',
    hedefGenel: 'Herkese Açık',
    hedefSinif: 'Sınıfa Özel',
  },
  arama: {
    etiket: 'Ara',
    ariaEtiket: 'Duyurularda ara',
    yerTutucu: 'Başlık veya içerikte ara…',
  },
  // hedef filtresi — ANNOUNCEMENTS_METIN.hedef'e (rozet/form etiketleri) EK
  // olarak yalnız Pano'nun filtre Select'inde kullanılan "Tümü" seçeneği.
  hedefFiltre: {
    tumu: 'Tümü',
  },
  bosArama: {
    baslik: 'Sonuç bulunamadı',
    aciklama: 'Farklı bir arama terimi ya da hedef kitle filtresi deneyin.',
    temizle: 'Filtreleri temizle',
  },
  panoKart: {
    incele: 'İncele / Yazdır',
  },
  // Şablon Kütüphanesi (statik HAZIR_SABLONLAR) + Kayıtlı Şablonlarım
  // (announcement_templates, Görev 12) — İKİ AYRI blok, sablon-kutuphanesi.tsx.
  sablon: {
    kutuphaneBaslik: 'Şablon Kütüphanesi',
    kutuphaneAciklama: 'Hazır bir şablonu seçin, başlık ve içerik otomatik dolsun.',
    kategoriTumu: 'Tümü',
    uygulaBtn: 'Kullan',
    uygulandi: (baslik: string) => `"${baslik}" şablonu forma uygulandı.`,
    // Kaynağın (4ff0a4c — eski uygulama, silindi —, satır 1560) "[Tarih] gibi köşeli parantezli alanları
    // doldurmayı unutma" ipucu — yer tutucuları BİREBİR koruyan
    // HAZIR_SABLONLAR (Görev 12) metinleri için hâlâ geçerli.
    yerTutucuIpucu: 'Köşeli parantez içindeki [Tarih] gibi alanları doldurmayı unutmayın.',
    uzerineYazDialog: {
      baslik: 'Formun üzerine yazılsın mı?',
      aciklama: 'Başlık veya içerik alanında zaten yazılı bir metin var. Şablonu uygularsanız bu metnin üzerine yazılır.',
      onayla: 'Üzerine yaz',
    },
    kayitliBaslik: 'Kayıtlı Şablonlarım',
    kayitliAciklama: 'Sık kullanılan duyuruları şablon olarak saklayın.',
    bosKayitli: 'Henüz kayıtlı bir şablonunuz yok.',
    kaydetBtn: 'Şablon olarak kaydet',
    kaydetBtnAciklama: 'Önce başlık ve içerik alanlarını doldurun.',
    silBtn: 'Sil',
    kaydetDialog: {
      baslik: 'Şablonu kaydet',
      aciklama: 'Bu duyurunun başlığını ve içeriğini bir şablon olarak saklayın — ileride tek tıkla yeniden kullanabilirsiniz.',
      adEtiket: 'Şablon adı',
      adYerTutucu: 'ör. Aylık Aidat Hatırlatması',
      kategoriEtiket: 'Kategori',
      kaydetBtn: 'Kaydet',
    },
    silDialog: {
      baslik: 'Şablonu sil',
      aciklama: 'Bu şablon silinsin mi? Bu işlem geri alınamaz.',
      onayla: 'Sil',
    },
    basarili: {
      kaydedildi: 'Şablon kaydedildi.',
      silindi: 'Şablon silindi.',
    },
    // 23505 (organization_id, name) unique kısıtı — api.ts createAnnouncementTemplate
    // bunu düz `Error('sablon_adi_kullanimda')` olarak fırlatır (brief AYNEN
    // "unique ihlalinde sözlük mesajı").
    hatalar: {
      ad_kullanimda: 'Bu isimde bir şablon zaten var. Farklı bir ad deneyin.',
      yukleme: 'Kayıtlı şablonlar yüklenemedi.',
      bilinmeyen: HATA_GENEL,
    },
  },
  // İncele — A4 antetli/pano önizleme + Yazdır (yazdir-onizleme.tsx).
  incele: {
    bos: {
      // Hiç duyuru yokken (Pano'da da boş) — "Oluştur"a yönlendir.
      basliktaHicYok: 'Henüz incelenecek bir duyuru yok',
      aciklamaHicYok: 'Önce bir duyuru oluşturun, sonra buradan önizleyip yazdırabilirsiniz.',
      // Duyuru var ama henüz seçilmemiş — Pano'ya yönlendir.
      basliktaSecilmedi: 'Önce bir duyuru seçin',
      aciklamaSecilmedi: 'Pano sekmesinden bir duyurunun yanındaki "İncele / Yazdır" eylemine tıklayın.',
      panoyaGit: "Pano'ya git",
      olusturaGit: "Oluştur'a git",
    },
    format: {
      etiket: 'Görünüm',
      resmi: 'Resmi Yazı',
      pano: 'Pano Duyurusu',
    },
    yazdirBtn: 'Yazdır / PDF',
    // Y4-5b (F1, F2) — başlık + metin düz yazı olarak panoya.
    kopyalaBtn: 'Metni kopyala',
    kopyalandi: 'Metin panoya kopyalandı.',
    kopyalanamadi: 'Metin kopyalanamadı. Lütfen tekrar deneyin.',
    // G19 Görev 6 (A4/B7) — PDF olarak kaydet önerisi bu addan türer
    // (lib/print.ts:belgeAdiylaYazdir).
    belgeAdi: (baslik: string) => `Duyuru — ${baslik}`,
    belgeNo: (kod: string) => `Belge No: ${kod}`,
    belgeTarihi: (tarih: string) => `Tarih: ${tarih}`,
    altBilgi: (hedefEtiketi: string) => `Bu belge yalnızca ${hedefEtiketi.toLocaleLowerCase('tr')} bilgilendirmesi amaçlıdır.`,
  },
} as const;

// publishedAt tam ISO zaman damgası (api.ts: `new Date().toISOString()`) —
// children/messages.ts'teki formatTarih'in AKSİNE (o yalnız 'YYYY-AA-GG'
// takvim string'i parse eder, saat dilimi kaymasına karşı elle böler),
// burada children/detail.tsx'teki formatSaat'in AYNI kalıbı: `new Date(iso)`
// mutlak anı tutar, date-fns `format` YEREL saat dilimini okur — dd.MM.yyyy
// (Global Kısıtlar AYNEN).
export function formatDuyuruTarihi(iso: string): string {
  return format(new Date(iso), 'dd.MM.yyyy');
}

// attendance/messages.ts'teki mapAttendanceError / reports/messages.ts'teki
// mapReportError İLE AYNI kalıp (`error.message.includes(literal)`, tam
// eşleşme DEĞİL — Global Kısıtlar AYNEN).
export function mapAnnouncementError(error: unknown): string {
  if (error instanceof Error) {
    if (error.message.includes('yetkisiz')) return ANNOUNCEMENTS_METIN.hatalar.yetkisiz;
    if (error.message.includes('gecersiz_girdi')) return ANNOUNCEMENTS_METIN.hatalar.gecersiz_girdi;
    if (error.message.includes('Failed to fetch')) return ANNOUNCEMENTS_METIN.hatalar.baglanti;
  }
  return ANNOUNCEMENTS_METIN.hatalar.bilinmeyen;
}

// api.ts createAnnouncementTemplate'in 23505'te fırlattığı 'sablon_adi_kullanimda'
// — mapAnnouncementError İLE AYNI `includes` kalıbı, AYRI bir sözlüğe
// (ANNOUNCEMENTS_METIN.sablon.hatalar) bakar çünkü şablon hataları duyuru
// hatalarıyla KARIŞMAZ (iki ayrı mutasyon, iki ayrı toast).
export function mapTemplateError(error: unknown): string {
  if (error instanceof Error) {
    if (error.message.includes('sablon_adi_kullanimda')) return ANNOUNCEMENTS_METIN.sablon.hatalar.ad_kullanimda;
    if (error.message.includes('yetkisiz')) return ANNOUNCEMENTS_METIN.hatalar.yetkisiz;
  }
  return ANNOUNCEMENTS_METIN.sablon.hatalar.bilinmeyen;
}

// Pano'nun "bu ay" istatistiği (istatistik-seridi.tsx) — publishedAt'in yerel
// takvim ayı bugünle AYNI mı. formatDuyuruTarihi İLE AYNI "mutlak an, yerel
// saat dilimi" varsayımı (dosya başı yorumu).
export function buAyMi(iso: string): boolean {
  return isSameMonth(new Date(iso), new Date());
}

// Pano arama kutusu — turkish-search.ts'teki turkishSearchVariants (SUNUCU
// ilike sorguları için tasarlanmıştı, children/lottery api.ts'teki emsal)
// burada İSTEMCİ tarafı basit bir alt-dize filtresine uygulanır (Global
// Kısıtlar: "Fuse.js YASAK, basit client filtre"). `hedef` metninin İÇİNDE
// `sorgu`'nun (i/İ/ı/I varyantlarından) HERHANGİ biri geçiyorsa eşleşir.
export function duyuruAramaEslesir(hedef: string, sorgu: string): boolean {
  const q = sorgu.trim();
  if (!q) return true;
  const hedefKucuk = hedef.toLocaleLowerCase('tr');
  return turkishSearchVariants(q).some((varyant) => hedefKucuk.includes(varyant.toLocaleLowerCase('tr')));
}
