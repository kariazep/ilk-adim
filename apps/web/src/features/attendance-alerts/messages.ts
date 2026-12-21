import type { AlertDurum, AlertKanal, SayimTipi } from '@shared/attendance-alerts';
import type { BadgeTone } from '../../components/ui/badge';

// features/attendance-alerts/messages.ts — G24 Faz 3 Görev 3b: devamsızlık
// uyarı EF'inin ("generate-letter"/"sign-letter-url") istemci tarafı
// metin/hata sözlüğü. bulletins/messages.ts kalıbı AYNEN —
// ekranda görünecek TÜM metinler burada (Faz 4-5 JSX'ine hiçbir metin
// gömülmeyecek — CLAUDE.md "arayüzde görünen hiçbir metin koda gömülmez").
//
// KANAL ETİKETİ ACCENT PILL'DİR, semantic tone ALMAZ (tasarım sistemi §9:
// kategori/kimlik etiketi asla semantic tone almaz — kanal bir DURUM değil,
// bir KİMLİK/KATEGORİ bilgisidir) → kanal için AYRI bir tone haritası
// BİLEREK YAZILMAZ, yalnız metin haritası (kanalEtiketleri) vardır.
export const ATTENDANCE_ALERT_METIN = {
  durumEtiketleri: {
    bekliyor: 'Bekliyor',
    gonderildi: 'Gönderildi',
    hata: 'Hata',
    iptal: 'İptal Edildi',
  } satisfies Record<AlertDurum, string>,
  kanalEtiketleri: {
    eposta: 'E-posta',
    resmi_yazi: 'Resmî Yazı',
    uygulama_ici: 'Uygulama İçi',
  } satisfies Record<AlertKanal, string>,
  // D10 — resmî yazı "gönderimi" elden teslimDİR, bir kanal-gönderimi
  // DEĞİL; Faz 5 listesinde `gonderildi` durumundaki `resmi_yazi` satırları
  // bu etiketle işaretlenir (durum etiketinin YERİNE değil, YANINA).
  uretildiEldenTeslim: 'Üretildi — elden teslim',
  hatalar: {
    yetkisiz: 'Bu işlem için yetkiniz yok.',
    gecersiz_girdi: 'Girilen bilgilerde bir sorun var.',
    bulunamadi: 'Uyarı kaydı bulunamadı.',
    gecersiz_durum: 'Bu işlem şu anda yapılamıyor.',
    bilinmeyen: 'Bir şeyler ters gitti. Lütfen tekrar deneyin.',
    baglanti: 'İşlem şu anda yapılamıyor. Tekrar deneyin.',
  },
  // G24 Faz 4 (Görev 4) — Ayarlar > Devamsızlık ekranının TÜM metinleri.
  // Mevcut anahtarlar/sıra DEĞİŞMEDİ (kart §3.B.5) — bu YALNIZ EKLENEN bir
  // alt nesnedir. JSX'e hiçbir metin gömülmez (CLAUDE.md i18n kuralı).
  ayarlar: {
    baslik: 'Devamsızlık',
    hata: {
      baslik: 'Bilgiler yüklenemedi',
      aciklama: 'Tekrar deneyin. Sorun sürerse uygulamayı kapatıp yeniden açın.',
      tekrarDene: 'Tekrar dene',
    },
    kurallar: {
      baslik: 'Uyarı kuralları',
      aciklama: 'Kaç gün devamsızlıkta hangi bildirimin gönderileceğini belirleyin.',
      bos: {
        baslik: 'Henüz kural yok',
        aciklama: 'Devamsızlık uyarısı üretmek için en az bir kural ekleyin.',
      },
      // Radix Select boş string kabul etmez (children/index.tsx TUMU sentinel
      // kalıbı AYNEN) — locationId=null bu değere eşlenir.
      tumKampusler: 'Tüm kampüsler',
      yakindaRozeti: 'Yakında',
      alanlar: {
        esik: { etiket: 'Eşik (gün)', aciklama: 'Bu gün sayısına ulaşınca uyarı üretilir.' },
        sayimTipi: { etiket: 'Sayım tipi' },
        kanal: { etiket: 'Kanal' },
        kampus: { etiket: 'Kampüs' },
        sablon: { etiket: 'Şablon' },
        aktif: { etiket: 'Aktif' },
      },
      sayimTipleri: {
        ardisik: 'Ardışık',
        toplam: 'Toplam',
      } satisfies Record<SayimTipi, string>,
      sayimTipiAciklamalari: {
        ardisik: 'Ardışık = üst üste devamsızlık',
        toplam: 'Toplam = dönem içindeki toplam devamsızlık',
      } satisfies Record<SayimTipi, string>,
      // uygulama_ici kanalının şablon-tipi kavramı YOKTUR (kart §3.B.3) —
      // şablon seçici bu kanalda tüm şablonları listeler.
      uygulamaIciSablonSerbestligi:
        'Bu kanal için şablon tipi kısıtı yoktur; seçim yalnız kayıt bütünlüğü içindir.',
      kampusFiltresiEtiket: 'Kampüs filtresi',
      // Ö-3 madde 4 — filtre AKTİFKEN kaldırma yapılırken gösterilen yardım metni.
      kampusFiltresiYardim:
        'Bu liste yalnız seçili kampüsü gösteriyor; kaydettiğinizde tüm kampüslerin kuralları birlikte kaydedilir.',
      kuralEkleButonu: 'Kural ekle',
      kaldirButonu: 'Kaldır',
      geriAlButonu: 'Geri al',
      kaldirilacakRozeti: 'Kaldırılacak',
      kaydetButonu: 'Kaydet',
      // KÜÇÜK-5 (Oturum 3 Opus): iki "Kaydet" butonunun (kurallar + resmî yazı
      // şablonu) GÖRÜNÜR metni AYNI kalır — ekran okuyucu ayrımı yalnız
      // aria-label ile sağlanır (aşağıdaki `sablon.kaydetAriaEtiketiResmiYazi`
      // İLE AYNI ilke).
      kaydetAriaEtiketi: 'Kuralları kaydet',
      kaydedildiBildirimi: 'Uyarı kuralları güncellendi.',
      pasifOnay: {
        baslik: 'Kuralları pasifleştir',
        onayla: 'Pasifleştir',
      },
    },
    sablon: {
      resmiYaziBaslik: 'Resmî yazı şablonu',
      resmiYaziAciklama: 'Yazdırılıp elden teslim edilecek belgenin metni.',
      degiskenlerBaslik: 'Kullanılabilecek değişkenler',
      kopyalaButonu: 'Kopyala',
      kopyalandiBildirimi: 'Panoya kopyalandı.',
      kopyalanamadiBildirimi: 'Kopyalanamadı.',
      onizlemeBaslik: 'Önizleme',
      kaydetButonu: 'Kaydet',
      // KÜÇÜK-5 (Oturum 3 Opus): sablon-duzenleyici.tsx tek şablon (resmî yazı)
      // için çizilir — GÖRÜNÜR metin "Kaydet" kurallar bölümündeki düğmeyle
      // AYNI kalır, ekran okuyucu ayrımı aria-label ile sağlanır.
      kaydetAriaEtiketiResmiYazi: 'Resmî yazı şablonunu kaydet',
      kaydedildiBildirimi: 'Şablon güncellendi.',
    },
    // D6 — her değişkenin yanında gösterilen tek cümlelik açıklama
    // (@shared/attendance-alerts:SABLON_DEGISKENLERI'nin BÜTÜN belirteçlerini
    // kapsar — resmi_yazi'nin dokuz belirteci = 9 anahtar).
    degiskenAciklamalari: {
      '[Öğrenci Adı]': 'Devamsız öğrencinin adı soyadı.',
      '[Gün Sayısı]': 'Devamsızlık gün sayısı.',
      '[Okul Adı]': 'Okulun adı.',
      '[Sınıf]': 'Öğrencinin sınıfı.',
      '[Veli Adı]': 'Velinin adı soyadı.',
      '[Devamsızlık Tarihleri]': 'Devamsız olunan tarihlerin listesi.',
      '[Tarih]': 'Yazının düzenlendiği tarih.',
      '[Kampüs Adı]': 'Öğrencinin kayıtlı olduğu kampüsün adı.',
      '[Müdür Adı]': 'Okul müdürünün adı.',
    } satisfies Record<string, string>,
  },
  // G24 Faz 5 (Görev 5) — `/attendance/alerts` yönetici uyarı ekranının TÜM
  // metinleri. `ayarlar` İLE AYNI ilke: JSX'e hiçbir metin gömülmez.
  uyariEkrani: {
    // === NAV_METIN.oge.devamsizlikUyarilari (components/layout/messages.ts) —
    // G15 sözleşmesi "H1 = menü etiketiyle BİREBİR", iki ayrı sözlükte AYNI
    // literal (attendance/messages.ts:gecmisSayfa.baslik İLE AYNI kalıp —
    // NAV_METIN.oge.yoklamaGecmisi'nin ikinci kopyası, cross-feature import YOK).
    baslik: 'Devamsızlık Uyarıları',
    // G93-D-1 Görev A1 — /attendance/alerts PageContainer description'ı.
    aciklama: 'Devamsızlık uyarıları için resmî yazı üretimi ve geçmişi.',
    hata: {
      baslik: 'Uyarılar yüklenemedi',
      aciklama: 'Tekrar deneyin. Sorun sürerse uygulamayı kapatıp yeniden açın.',
      tekrarDene: 'Tekrar dene',
    },
    sekmeler: {
      bekleyen: 'Bekleyen',
      gonderilen: 'Gönderilen',
      hatali: 'Hatalı & İptal',
    },
    bos: {
      bekleyen: {
        baslik: 'Bekleyen uyarı yok',
        aciklama: 'Devamsızlık kuralına takılan yeni bir öğrenci olduğunda burada görünür.',
      },
      gonderilen: {
        baslik: 'Gönderilmiş uyarı yok',
        aciklama: 'Yazısı üretilen uyarılar burada listelenir.',
      },
      hatali: {
        baslik: 'Hatalı veya iptal edilmiş uyarı yok',
        aciklama: 'Yazı üretimi başarısız olan ya da iptal edilen uyarılar burada listelenir.',
      },
    },
    aksiyon: {
      yaziUret: 'Yazıyı üret',
      iptal: 'İptal',
      yenidenDene: 'Yeniden dene',
      yaziIndir: 'Yazıyı indir',
    },
    kanalYakinda: {
      rozet: 'Yakında',
      aciklama: 'Bu kanal henüz aktif değil.',
    },
    basari: {
      yaziUretildi: 'Yazı üretildi.',
    },
  },
  // Öğrenci detayı (routes/children/detail.tsx) — "Devamsızlık Uyarıları" bölümü.
  cocukDetay: {
    baslik: 'Devamsızlık Uyarıları',
    toplamDevamsizGunEtiketi: 'Bu eğitim-öğretim yılında toplam devamsız gün',
    gecmisBaslik: 'Uyarı geçmişi',
    hata: {
      baslik: 'Yüklenemedi',
      aciklama: 'Tekrar deneyin. Sorun sürerse uygulamayı kapatıp yeniden açın.',
      tekrarDene: 'Tekrar dene',
    },
    bos: {
      baslik: 'Uyarı geçmişi yok',
      aciklama: 'Bu öğrenci için henüz devamsızlık uyarısı üretilmedi.',
    },
  },
  // components/iptal-dialog.tsx — bekleyen-mazeretler.tsx'in "red diyaloğu"
  // emsali AYNEN: ham Dialog, ConfirmDialog KULLANILMAZ (metin girişi barındırır).
  iptalDialog: {
    baslik: 'Uyarıyı iptal et',
    notEtiketi: 'İptal notu',
    // D9 — kalıcılık uyarısı, diyalogda AÇIKÇA gösterilir.
    kalicilikUyarisi: 'İptal kalıcıdır — bu öğrenci için bu kural, bu dönemde yeniden uyarı üretmez.',
    vazgec: 'Vazgeç',
    onayla: 'İptal Et',
  },
  // components/yazi-onizleme-dialog.tsx.
  yaziOnizleme: {
    baslik: 'Resmî yazı önizlemesi',
    aciklama: 'Üretmeden önce imzalayacağınız tam metni gözden geçirin.',
    // Oturum 3 Opus Ö3-3 — [Devamsızlık Tarihleri] VE [Müdür Adı]
    // belirteçlerinin istemcide GÖSTERİLEMEYEN gerçek değerleri yerine geçen
    // ORTAK yer-tutucu (Fable hükmü — tarih listesi RLS yüzünden, müdür adı
    // ise ikinci bir sorgu açmamak için istemcide eksik kalabilir; "en iyi
    // çaba" önizleme bu ikisini AYNI muameleyle işaretler). [Sınıf]/[Kampüs
    // Adı] bu kapsamda DEĞİL — Ö3-3 fix'i onları api.ts:ATTENDANCE_ALERT_
    // DETAY_SELECT embed'inden GERÇEK değerle doldurur (aşağıya bakınız).
    otomatikDolanYerTutucu: '(belge üretilirken otomatik doldurulur)',
    otomatikDolanAciklama:
      'Devamsızlık tarihleri listesi ve okul müdürünün adı bu önizlemede gösterilmez — belge üretilirken otomatik doldurulur.',
    vazgec: 'Vazgeç',
    uret: 'Yazıyı üret',
    sablonYok: 'Resmî yazı şablonu tanımlı değil. Önce Ayarlar > Devamsızlık ekranından bir şablon oluşturun.',
  },
} as const;

// Faz 4 (Ayarlar) — kart §3.B.3 madde 3'ün BİREBİR metni (Ö-3 onay diyaloğu:
// "N kural pasifleştirilecek. Pasif kurallar yeni uyarı üretmez; geçmiş
// uyarı kayıtları korunur.").
export function formatPasifKuralUyari(sayi: number): string {
  return `${sayi} kural pasifleştirilecek. Pasif kurallar yeni uyarı üretmez; geçmiş uyarı kayıtları korunur.`;
}

// D6 — erken (istemci-taraflı) bilinmeyen belirteç uyarısı; gerçek kapı
// `save_alert_template` RPC'sidir (@shared/attendance-alerts:bilinmeyenBelirtecler).
export function formatBilinmeyenBelirtecHatasi(belirtecler: string[]): string {
  return `Bilinmeyen belirteç kullanıldı: ${belirtecler.join(', ')}. Yalnız listedeki değişkenler kullanılabilir.`;
}

// Faz 4 canlı önizleme (sablon-duzenleyici.tsx) — UYDURMA örnek veri, GERÇEK
// öğrenci verisi ÇEKİLMEZ (kart §3.B.4 "YAPMA" kısıtı, "bugün itibarıyla"
// benzeri tazelik vaadi de burada YOK — sabit örnek tarihler).
export const ORNEK_DEGERLER: Record<string, string> = {
  '[Öğrenci Adı]': 'Ayşe Yılmaz',
  '[Gün Sayısı]': '5',
  '[Okul Adı]': 'Papatya Anaokulu',
  '[Sınıf]': 'Kelebekler Sınıfı',
  '[Veli Adı]': 'Fatma Yılmaz',
  '[Devamsızlık Tarihleri]': '3, 4 ve 5 Mart 2027',
  '[Tarih]': '10 Mart 2027',
  '[Kampüs Adı]': 'Merkez Kampüs',
  '[Müdür Adı]': 'Ahmet Demir',
};

// BULTEN_DURUM_TONE (bulletins/messages.ts'teki tanım) İLE AYNI kalıp — bu bir
// DURUM rozetidir (kategori/kimlik DEĞİL), tasarım sistemi §9'un "kategori/
// kimlik etiketi asla semantic tone almaz" kuralının DIŞINDADIR. `BadgeTone`
// TAM 5 tone'luk kapalı union'dır (components/ui/badge.tsx) — genişletilmez.
export const ALERT_DURUM_TONE = {
  bekliyor: 'warning',
  gonderildi: 'success',
  hata: 'danger',
  iptal: 'neutral',
} satisfies Record<AlertDurum, BadgeTone>;

// bulletins/messages.ts:mapBulletinError İLE AYNI kalıp (`.includes()` +
// sıralı kontrol). Bu 4 literal arasında bulletins'in bulunamadi/nesne_
// bulunamadi çifti gibi bir ALT-DİZE ÇAKIŞMASI YOK — yine de emsalin sıralı-
// kontrol disiplini korunur (gelecekte eklenecek bir literalin sessizce
// yanlış eşleşmesine karşı savunma).
export function mapAttendanceAlertError(error: unknown): string {
  if (error instanceof Error) {
    if (error.message.includes('yetkisiz')) return ATTENDANCE_ALERT_METIN.hatalar.yetkisiz;
    if (error.message.includes('gecersiz_girdi')) return ATTENDANCE_ALERT_METIN.hatalar.gecersiz_girdi;
    if (error.message.includes('bulunamadi')) return ATTENDANCE_ALERT_METIN.hatalar.bulunamadi;
    if (error.message.includes('gecersiz_durum')) return ATTENDANCE_ALERT_METIN.hatalar.gecersiz_durum;
    if (error.message.includes('Failed to fetch')) return ATTENDANCE_ALERT_METIN.hatalar.baglanti;
  }
  return ATTENDANCE_ALERT_METIN.hatalar.bilinmeyen;
}

// ════════════════════════════════════════════════════════════════════
// Görev 5 — `/attendance/alerts` yönetici uyarı ekranı + öğrenci detayı +
// veli kartı için biçimlendirme yardımcıları. `formatPasifKuralUyari`
// kalıbının AYNENİ: enterpolasyon taşıyan HER metin BURADA (JSX'te
// hardcoded template literal YOK).
// ════════════════════════════════════════════════════════════════════

// Satır kural özeti — "5 gün · Toplam". `ATTENDANCE_ALERT_METIN.ayarlar.
// kurallar.sayimTipleri` (SES ZATEN VAR — Faz 4) YENİDEN KULLANILIR, ikinci
// bir sayım-tipi etiket haritası AÇILMAZ.
export function formatKuralOzeti(esikGunSayisi: number, sayimTipi: SayimTipi): string {
  return `${esikGunSayisi} gün · ${ATTENDANCE_ALERT_METIN.ayarlar.kurallar.sayimTipleri[sayimTipi]}`;
}

export function formatIptalDialogAciklama(adSoyad: string): string {
  return `${adSoyad} için bu uyarı iptal edilecek.`;
}

// Bekleyen→Hatalı geçişi UX'te açıkça bildirilir (kart §3.4 AYNEN) — `sebep`
// `mapAttendanceAlertError`'ın döndürdüğü ZATEN Türkçe cümledir.
export function formatAlertGonderimHatasi(sebep: string): string {
  return `Yazı üretilemedi — kayıt "Hatalı & İptal" sekmesine taşındı. Sebep: ${sebep}`;
}

// `tetiklenme_tarihi` (date, "YYYY-MM-DD") — bulletins/messages.ts:
// formatBultenTarihi İLE AYNI Europe/Istanbul-çıpalı `Intl.DateTimeFormat`
// kalıbı (iki feature'ın sözlükleri birbirine bağımlı OLMASIN diye BURADA
// AYRICA tanımlanır — dosya başı "kvkk"/"kanal" ilkesiyle AYNI).
export function formatUyariTarihi(iso: string): string {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Istanbul',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).formatToParts(new Date(iso));
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  return `${get('day')}.${get('month')}.${get('year')}`;
}

// `gonderim_tarihi` (timestamptz) — medication/messages.ts:formatIlacTarihSaat
// İLE AYNI "dd.MM.yyyy HH:mm" Europe/Istanbul-çıpalı kalıp.
export function formatGonderimZamani(iso: string): string {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Istanbul',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(new Date(iso));
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  return `${get('day')}.${get('month')}.${get('year')} ${get('hour')}:${get('minute')}`;
}

// ════════════════════════════════════════════════════════════════════
// ALERT_HATA_MESAJI_METIN / mapAlertHataMesaji — EF'in `hata_mesaji`
// literallerinin (supabase/functions/manage-attendance-alerts/index.ts)
// Türkçe eşlemesi. Sunucu programı `failAlert`te yalnız dört kapalı literal
// yazar; eşleşme yoksa (eski kayıtlardaki başka bir değer dahil) ham kod ASLA
// ekrana basılmaz, genel bir metin gösterilir. `satisfies Record<...>`
// KULLANILMAZ (literal kümesi TS'te türetilmiyor — EF Deno dosyasından,
// cross-runtime bare-specifier sınırı) — `as const` sözlük + güvenli yedek dal.
//
// Ö3-2 (Oturum 3 Opus) — EXPORT edilir: tests/features/attendance-alerts-
// messages.test.ts'in kaynak-okuyan bekçisi (manage-attendance-alerts/
// index.ts'i HAM okuyup `failAlert(` çağrılarının literal argümanlarını
// regex'le çıkarır) her literalin BURADA `Object.hasOwn` ile bir anahtarı
// olduğunu doğrulamak için bu haritaya doğrudan erişir.
export const ALERT_HATA_MESAJI_METIN = {
  veri_erisilemez: 'Yazı için gereken bilgiler okunamadı.',
  sablon_yok: 'Bu kanal için şablon tanımlı değil.',
  arsivleme_hatasi: 'Belge üretildi ama arşive yüklenemedi.',
  pdf_uretim_hatasi: 'Belge oluşturulamadı.',
} as const;

// Eşleşmeyen her değer için genel yedek metin.
const ALERT_HATA_MESAJI_BILINMEYEN = 'Yazı üretilemedi. Lütfen tekrar deneyin.';

// KÜÇÜK-4 (Oturum 3 Opus): `in` operatörü PROTOTİP ZİNCİRİNİ de tarar — ham
// kod ('toString'/'constructor' gibi) `hataMesaji` olarak gelirse
// `'toString' in ALERT_HATA_MESAJI_METIN` YANLIŞLIKLA true dönerdi (Object.
// prototype'tan MİRAS), ardından `ALERT_HATA_MESAJI_METIN['toString']` bir
// STRING değil bir FONKSİYON döndürür — React bunu render ETMEYE ÇALIŞIRKEN
// çöker. `Object.hasOwn` yalnız haritanın KENDİ anahtarlarını kontrol eder.
export function mapAlertHataMesaji(hataMesaji: string | null): string {
  if (hataMesaji !== null && Object.hasOwn(ALERT_HATA_MESAJI_METIN, hataMesaji)) {
    return ALERT_HATA_MESAJI_METIN[hataMesaji as keyof typeof ALERT_HATA_MESAJI_METIN];
  }
  return ALERT_HATA_MESAJI_BILINMEYEN;
}
