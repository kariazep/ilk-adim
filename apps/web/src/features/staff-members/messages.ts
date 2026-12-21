import { STAFF_MEMBER_ROLES, SHIFT_VALUES, WEEKDAY_KEYS, type WeekdayKey } from '@shared/staff-members';
// G85-B — YALNIZ TİP importu (`import type`): TypeScript derlemesinde
// SİLİNİR, çalışma zamanında `@shared/staff-import`i (zod'lu) HİÇ yüklemez
// (children/messages.ts'teki AYNI tip-yalnız-import disiplini; bu disiplini
// ölçen web e2e ithal zinciri bekçisi Y7-7'de e2e ağacıyla kalktı).
// `STAFF_IMPORT_SATIR_TAVAN` (500) bu nedenle DEĞER olarak ithal EDİLMEZ,
// aşağıda yerel bir sabitle AYNEN taşınır.
import type { StaffImportAlan, StaffImportHataKodu, StaffImportSatirKodu } from '@shared/staff-import';
// features/staff-members/import/ayristir.ts'in dosya boyutu tavanını (bu
// sihirbaz için de GEÇERLİ — children/import/ayristir.ts:dosyayiTabloyaCevir
// YENİDEN KULLANILIR, kendi ayrı bir tavanı YOK) DOĞRU sayıyla göstermek için
// — `@shared/children-import-sabitler` zod'suz bir YAPRAK modüldür (bkz. o
// dosyanın başlık yorumu), DEĞER olarak ithal edilmesi zod zinciri
// taşımaz (children/messages.ts'in kendisi de aynı kaynaktan okur).
import { IMPORT_DOSYA_TAVAN_BYTE } from '@shared/children-import-sabitler';

// features/staff-members/messages.ts — §10.7: /staff ekranının tükettiği
// tüm metinler. Kaynak: git show 4ff0a4c:src/lib/i18n/translations/staff.ts
// (staff.*/shift.* anahtarları BİREBİR aktarılır — "personel" terimi
// KORUNUR, kaynakta zaten "öğrenci" ayrımı yok). Hard-delete → arşivleme
// dönüşümü nedeniyle `staff.deleteButton`/`deleteConfirm` yerine "Arşivle"
// terimi kullanılır (aşağıdaki listeAksiyon notuna bkz.).
const HATA_GENEL = 'Bir şeyler ters gitti. Lütfen tekrar deneyin.';
// G85-B — @shared/staff-import'un STAFF_IMPORT_SATIR_TAVAN'ıyla (500) AYNI
// sayı; yukarıdaki yorumdaki gerekçeyle (tip-yalnız-import disiplini) burada
// DEĞER olarak ithal EDİLMEZ, yerel bir kopya tutulur — pgTAP (124) + shared
// testler (staff-import.test.ts) sayının iki tarafta da 500 kaldığını ölçer.
const IMPORT_SATIR_TAVAN_METIN = 500;

const ROL_ETIKETLERI = Object.fromEntries(STAFF_MEMBER_ROLES.map((r) => [r.slug, r.etiket])) as Record<
  (typeof STAFF_MEMBER_ROLES)[number]['slug'],
  string
>;
const VARDIYA_ETIKETLERI = Object.fromEntries(SHIFT_VALUES.map((s) => [s.slug, s.etiket])) as Record<
  (typeof SHIFT_VALUES)[number]['slug'],
  string
>;

export function personelRolEtiket(role: keyof typeof ROL_ETIKETLERI): string {
  return ROL_ETIKETLERI[role];
}
export function vardiyaEtiket(shift: keyof typeof VARDIYA_ETIKETLERI): string {
  return VARDIYA_ETIKETLERI[shift];
}

// shift.day1..day5 (kaynak) — WEEKDAY_KEYS ('1'..'5'=Pazartesi..Cuma) sırasıyla.
export const GUN_ETIKETLERI: Record<WeekdayKey, string> = {
  '1': 'Pazartesi',
  '2': 'Salı',
  '3': 'Çarşamba',
  '4': 'Perşembe',
  '5': 'Cuma',
};
export const GUN_SIRASI: readonly WeekdayKey[] = WEEKDAY_KEYS;

export const STAFF_MEMBERS_METIN = {
  sayfa: {
    baslik: 'Personel',
    aciklama: 'Okul personeli, vardiya planı ve bugün izinli olanlar.',
  },
  hata: {
    baslik: 'Personel bilgileri yüklenemedi',
    aciklama: 'Tekrar deneyin. Sorun sürerse uygulamayı kapatıp yeniden açın.',
    tekrarDene: 'Tekrar dene',
  },
  hatalar: {
    yetkisiz: 'Bu işlem için yetkiniz yok.',
    gecersiz_girdi: 'Girilen bilgileri kontrol edin.',
    // D3 final-fix kalıbı — metin dürüst: kayıt gerçekten güncellendi (liste
    // yeniden çekiliyor), yalnız kullanıcının istediği geçiş ARTIK geçerli değil.
    gecersiz_durum: 'Bu personel kaydının durumu değişmiş. Liste güncellendi.',
    bilinmeyen: HATA_GENEL,
  },

  ekle: {
    baslik: 'Personel Ekle',
    alanlar: {
      name: { etiket: 'Ad Soyad' },
      role: { etiket: 'Görev' },
      defaultShift: { etiket: 'Varsayılan vardiya' },
      phone: { etiket: 'Telefon (isteğe bağlı)' },
      email: { etiket: 'E-posta (isteğe bağlı)' },
      // G114 Koşu D (C15 / KK17) — yalnız birden çok aktif kampüslü okulda çizilir.
      locationId: { etiket: 'Kampüs', secilmedi: 'Kampüs seçin', gerekli: 'Birden çok kampüs var; birini seçin' },
    },
    kaydet: 'Personel Ekle',
    basarili: 'Personel eklendi.',
  },

  liste: {
    baslik: 'Personel Listesi',
    aramaEtiket: 'Personel ara',
    aramaYerTutucu: 'Personel adı ile ara...',
    sayacEtiket: (count: number) => `${count} personel`,
    bos: {
      baslik: 'Henüz personel kaydı yok',
      aciklama: 'Personel eklendiğinde burada listelenir.',
    },
    aramaSonucuYok: 'Arama kriterine uyan personel bulunamadı.',
    aktifRozet: 'Aktif',
    pasifRozet: 'Pasif',
    izinliRozet: 'Bugün İzinli',
    // G26 Bölüm 2 Görev S4 (c) — MaskeliDeger'in gösterAria/gizleAria'sına
    // geçirilen kısa alan adları (`ekle.alanlar.phone/email.etiket`teki
    // "(isteğe bağlı)" eki reveal aksiyonu için gereksiz gürültü olurdu).
    alanAdi: {
      telefon: 'Telefon',
      eposta: 'E-posta',
    },
    genisletAc: (name: string) => `${name} vardiya planını düzenle`,
    genisletKapat: (name: string) => `${name} vardiya panelini kapat`,
    // Kaynak "Pasifleştir/Aktifleştir" (onaysız Power-buton) + "Sil" (onaylı,
    // GERÇEK silme) İKİ AYRI eylemdi. G2'nin RPC yüzeyinde hard-delete YOK
    // (archive_staff_member yalnız pasifleştirir, save_staff_member'ın dışında
    // "yeniden aktif et"e özel bir RPC de yok) — bu yüzden TEK bir durum-bazlı
    // eylem düğmesine BİRLEŞTİRİLDİ: aktifse "Arşivle" (ConfirmDialog, brief
    // AYNEN), pasifse "Aktif Et" (doğrudan, save_staff_member FULL-REPLACE).
    arsivle: 'Arşivle',
    aktifEt: 'Aktif Et',
    arsivleOnay: {
      baslik: 'Personeli arşivle',
      aciklama: (name: string) =>
        `${name} personel kaydı arşivlensin mi? Arşivlenen personel pasif listede kalır, vardiya/izin dökümü silinmez.`,
      onayla: 'Arşivle',
      basarili: 'Personel arşivlendi.',
    },
    aktifEtBasarili: 'Personel tekrar aktif edildi.',
  },

  vardiya: {
    gridBaslik: 'Haftalık Vardiya Planı',
    gridAciklama: 'Gün bazında vardiya atayın; tanımsız günler varsayılan vardiyayı izler.',
    kaydet: 'Vardiyayı Kaydet',
    basarili: 'Vardiya planı kaydedildi.',
  },

  izinliKarti: {
    baslik: 'Bugün İzinli Personel',
    bos: 'Bugün izinli personel yok.',
    hata: 'İzin bilgisi yüklenemedi.',
  },

  // G85-B — Excel/CSV'den personel toplu içe aktarma sihirbazı
  // (`features/staff-members/import/` tüketir). children/messages.ts'in
  // `iceAktar` sözlüğünün personel ikizi — PARTİ/GÜNCELLE metinleri BİLEREK YOK
  // (görev kartı KAPSAM DIŞI kararı); KAMPÜS metinleri G114 Koşu D (C15 / KK17)
  // ile eklendi (`kampusSecimi` + `yukle.kilit.kampus`). Anahtar şekli plan
  // (2026-09-22-g85-ice-aktarma-genisletme.md, "Dalga B — Arayüzler") ile
  // BİREBİR, kampüs anahtarları hariç.
  iceAktar: {
    baslik: "Excel'den Personel Aktar",
    dugme: 'İçe aktar',
    geri: 'Personel listesine dön',
    adimlar: {
      sablon: 'Şablonu indir',
      yukle: 'Dosyayı yükle ve önizle',
      sonuc: 'Sonuç',
    },
    sablon: {
      indir: 'Şablonu indir (.xlsx)',
      aciklama:
        "Şablonu indirip doldurun, sonra buradan yükleyin. Excel dosyasındaki \"Kurallar\" sayfasında yardımcı bilgiler var.",
      dosyaAdi: 'personel-sablonu',
      sayfa: {
        personel: 'Personel',
        kurallar: 'Kurallar',
      },
      // "Kurallar" sayfasının satırları — Excel'de doldururken yanında görünür.
      kurallar: [
        'Ad Soyad en az 2 karakter olmalı.',
        `Görev şunlardan biri olmalı: ${STAFF_MEMBER_ROLES.map((r) => r.etiket).join(', ')}.`,
        `Vardiya boş bırakılabilir (varsayılan Sabah) ya da şunlardan biri olmalı: ${SHIFT_VALUES.map((s) => s.etiket).join(', ')}.`,
        'Telefon ve e-posta isteğe bağlıdır; doldurulacaksa geçerli biçimde olmalı.',
        'Aynı ad soyad ve aynı telefon (ya da aynı e-posta) iki satırda birlikte yer alamaz.',
        `En fazla ${IMPORT_SATIR_TAVAN_METIN} satır içe aktarılabilir.`,
      ],
      // Örnek satır — gerçek kişi DEĞİL; e-posta @ornek.test ile biter.
      ornekSatir: {
        adSoyad: 'Ayşe Yılmaz',
        rol: 'Öğretmen',
        telefon: '0500 000 00 01',
        eposta: 'personel@ornek.test',
        vardiya: 'Sabah',
      } satisfies Record<StaffImportAlan, string>,
    },
    // 5 sütun başlığı — şablon üretimi VE dosya ayrıştırma TEK bu kaynağı okur.
    sutunlar: {
      adSoyad: 'Ad Soyad',
      rol: 'Görev',
      telefon: 'Telefon',
      eposta: 'E-posta',
      vardiya: 'Vardiya',
    } satisfies Record<StaffImportAlan, string>,
    csvIpucu: 'CSV (UTF-8) dosyaları da kabul edilir; ayraç noktalı virgül, virgül ya da sekme olabilir.',
    // G114 Koşu D (C15 / KK17) — kampüs seçimi yalnız birden çok aktif kampüslü okulda
    // görünür (sihirbazın üstünde, dosya seçmeden önce); seçilen kampüs önizlemeye ve
    // yazmaya `locationId` olarak gider.
    kampusSecimi: {
      etiket: 'Kampüs',
      secilmedi: 'Kampüs seçin',
      aciklama: 'İçe aktarılan personel seçtiğiniz kampüse kaydedilir.',
    },
    yukle: {
      sec: 'Dosya seç (.xlsx ya da .csv)',
      secili: (ad: string) => `Seçili dosya: ${ad}`,
      yeniDosya: 'Yeni dosya yükle',
      ozet: {
        toplam: 'Toplam',
        hazir: 'Hazır',
        hatali: 'Hatalı',
        zatenKayitli: 'Zaten kayıtlı',
        kalanKota: 'Kalan kota',
        sinirsiz: 'Sınırsız',
      },
      rozet: {
        hazir: 'Hazır',
        hata: 'Hata',
        zatenKayitli: 'Zaten kayıtlı',
      },
      kolonlar: {
        satir: 'Satır',
        adSoyad: 'Ad Soyad',
        rol: 'Görev',
        telefon: 'Telefon',
        eposta: 'E-posta',
        vardiya: 'Vardiya',
        durum: 'Durum',
      },
      iceAktar: 'İçe aktar',
      kilit: {
        hatali: 'Hatalı satırlar var; dosyayı düzeltip yeniden yükleyin.',
        bos: 'Aktarılacak yeni satır yok.',
        // G114 Koşu D — kampüs kilidi dogrula.ts:iceAktarKilidi'nin DIŞINDA hesaplanır (o işlev
        // yalnız satır özetine bakar); bu metin hook'taki `kampusEksik` için yazılır.
        kampus: 'İçe aktarmak için önce kampüs seçin.',
      },
      yenileniyor: 'Önizleme yenileniyor…',
    },
    // zod mesajları KOD'dur (@shared/staff-import) — buradaki metinler o
    // kodların KULLANICIYA GÖRÜNEN karşılığıdır.
    hatalar: {
      adBos: 'Ad Soyad en az 2 karakter olmalı.',
      adUzun: 'Ad Soyad çok uzun.',
      rolTanimsiz: 'Görev tanınmıyor; şablondaki "Kurallar" sayfasındaki bir değeri kullanın.',
      vardiyaTanimsiz: 'Vardiya tanınmıyor; şablondaki "Kurallar" sayfasındaki bir değeri kullanın.',
      telefonGecersiz: 'Geçerli bir telefon girin (en az 10 rakam).',
      epostaGecersiz: 'Geçerli bir e-posta girin.',
      dosyaIciMukerrer: 'Bu personel aynı dosyada birden fazla satırda görünüyor.',
    } satisfies Record<StaffImportHataKodu | 'dosyaIciMukerrer', string>,
    // import_staff RPC'sinin (dry_run) döndürdüğü satır kodları.
    sunucuKodlari: {
      ad_bos: 'Ad Soyad girilmemiş.',
      gecersiz_rol: 'Bu görev tanınmıyor.',
      gecersiz_vardiya: 'Bu vardiya tanınmıyor.',
      gecersiz_telefon: 'Bu telefon numarası geçersiz.',
      gecersiz_eposta: 'Bu e-posta adresi geçersiz.',
    } satisfies Record<StaffImportSatirKodu, string>,
    dosyaHatalari: {
      okunamadi: 'Dosya okunamadı. .xlsx ya da .csv uzantılı, bozulmamış bir dosya seçin.',
      sutunEksik: (eksik: string[]) => `Şablonda olması gereken sütun(lar) eksik: ${eksik.join(', ')}.`,
      tavanSatir: `En fazla ${IMPORT_SATIR_TAVAN_METIN} satır içe aktarılabilir.`,
      tavanBoyut: `Dosya en fazla ${IMPORT_DOSYA_TAVAN_BYTE / (1024 * 1024)} MB olabilir.`,
      bos: 'Dosyada içe aktarılacak satır yok.',
    },
    sonuc: {
      baslik: 'İçe aktarma tamamlandı',
      ozet: (eklenen: number, atlanan: number) => `${eklenen} personel eklendi, ${atlanan} satır atlandı.`,
      listeyeDon: 'Listeye dön',
    },
  },

  // G109 T9 — "Dışa aktar" menüsünün (Excel / CSV / PDF raporu) personel listesi tanımı
  // (features/staff-members/disa-aktarim.ts tüketir). Telefon ve e-posta sütunu BİLEREK yok
  // (kişisel veri sınırı): listede yalnız görev, vardiya ve durum bilgisi dışarı çıkar.
  disaAktar: {
    belgeAdi: 'Personel Listesi',
    dosyaAdiGovdesi: 'personel-listesi',
    kolonlar: {
      adSoyad: 'Ad Soyad',
      gorev: 'Görev',
      varsayilanVardiya: 'Varsayılan Vardiya',
      durum: 'Durum',
      kampus: 'Kampüs',
    },
    durum: {
      aktif: 'Aktif',
      arsivli: 'Arşivli',
    },
    ozet: {
      toplam: 'Toplam personel',
      bugunIzinli: 'Bugün izinli',
    },
    filtre: {
      kampus: 'Kampüs',
    },
  },
} as const;

// save_staff_member/archive_staff_member'ın fırlattığı
// düz `Error(kod)` nesneleri — documents/messages.ts:mapDocumentsError İLE AYNI
// "includes" kalıbı.
export function mapPersonelError(error: unknown): string {
  if (error instanceof Error) {
    if (error.message.includes('yetkisiz')) return STAFF_MEMBERS_METIN.hatalar.yetkisiz;
    if (error.message.includes('gecersiz_girdi')) return STAFF_MEMBERS_METIN.hatalar.gecersiz_girdi;
    if (error.message.includes('gecersiz_durum')) return STAFF_MEMBERS_METIN.hatalar.gecersiz_durum;
  }
  return STAFF_MEMBERS_METIN.hatalar.bilinmeyen;
}

// children/messages.ts:formatTarih İLE AYNI manuel y/m/d ayrıştırma (timezone
// kaymasından kaçınmak için `new Date(isoString)` KULLANILMAZ) — G4/G5'in
// staff_leaves satırları "YYYY-MM-DD" biçiminde ISO gün bekleniyor.
export function formatIzinTarihi(dateStr: string): string {
  const [year, month, day] = dateStr.split('-').map(Number);
  return `${String(day).padStart(2, '0')}.${String(month).padStart(2, '0')}.${year}`;
}

export function formatIzinTarihAraligi(startDate: string, endDate: string): string {
  const baslangic = formatIzinTarihi(startDate);
  if (startDate === endDate) return baslangic;
  return `${baslangic} – ${formatIzinTarihi(endDate)}`;
}
