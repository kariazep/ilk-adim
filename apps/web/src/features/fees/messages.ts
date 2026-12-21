// features/fees/messages.ts
// §10.7: kullanıcıya görünen tüm metinler burada, JSX'e gömülmez.
// Aidat modülünün (planlar/faturalar listesi, fatura üret dialog'u, tahsilat
// Sheet'i, çocuk detayındaki "Aidat" sekmesi — bu görevde ekranlar YOK,
// CLASSES_METIN/CHILDREN_METIN'in kendi Görev 4'lerinde ekransız üretilmesiyle
// AYNI kalıp) tükettiği sözlük. `@shared/fees` zaten kendi durum→etiket
// eşlemesini (`FEE_STATUS_LABEL`, "aidat DURUMDUR" ilkesinin tek kaynağı —
// G69 Dalga F-1, rapor 70 §5 #5'ten SONRA `components/ui/fee-status-badge.tsx`
// DEĞİL burası) taşıyor — burada TEKRAR TANIMLANMAZ; Görev 9'un durum
// filtresi VE tahsilat başarı toast'ı (`tahsilat.basarili`) bu tek kaynağı
// İTHAL EDER.
import {
  FEE_ADJUSTMENT_TUR_LABEL,
  FEE_STATUS_LABEL,
  INVOICE_ITEM_TUR_LABEL,
  PAYMENT_METHOD_LABEL,
  type FeeAdjustmentHesap,
  type FeePeriod,
  type FeeStatus,
} from '@shared/fees';
import type { ReceiptMimeType } from '@shared/receipts';

// hata.genel / hatalar.bilinmeyen İKİ AYRI yerde AYNI metni gösterir —
// reports/messages.ts'teki HATA_GENEL kalıbının AYNISI (bir obje literalinin
// İÇİNDEKİ iki alan birbirine doğrudan referans veremediği için ortak metin
// önce modül-seviyesi bir sabitte tutulur).
const HATA_GENEL = 'Bir şeyler ters gitti. Lütfen tekrar deneyin.';

export const FEES_METIN = {
  planlar: {
    baslik: 'Aidat Planları',
    // G93-D-1 (Sonnet-B) — plan A1 tablosuyla birebir; sayfa açıklaması ≤ 80 karakter.
    aciklama: 'Eğitim yılına göre aidat planları ve tutarları.',
    // Başlık eylemi VE boş-durum eylemi (bos.eylem) AYNI FeePlanDialog
    // örneğine bağlanır ama İKİSİ DE HER ZAMAN aynı anda render edilebilir
    // (classes/messages.ts'teki liste.yeniSinif 'Yeni Sınıf' ↔ liste.bos.eylem
    // 'Sınıf Ekle' kalıbının AYNISI) — bu yüzden metinleri KASITLI FARKLI
    // (Görev 8 brief'in AYNEN alıntıladığı "'Yeni Plan' → dialog" ifadesiyle
    // birebir), aksi halde iki buton `getByRole('button', {name})` için
    // AYIRT EDİLEMEZ olurdu.
    yeniPlan: 'Yeni Plan',
    duzenle: 'Düzenle',
    // Görev 8 (routes/fees/plans.tsx) — plan tablosunun kolon başlıkları.
    kolonlar: {
      ad: 'Ad',
      tutar: 'Tutar',
      donem: 'Dönem',
      egitimYili: 'Eğitim Yılı',
      durum: 'Durum',
      islemler: 'İşlemler',
    },
    form: {
      baslikYeni: 'Plan Ekle',
      baslikDuzenle: 'Planı Düzenle',
      alanlar: {
        name: { etiket: 'Plan Adı' },
        amount: { etiket: 'Tutar' },
        period: { etiket: 'Dönem' },
        academicYear: { etiket: 'Eğitim Yılı' },
        isActive: { etiket: 'Aktif' },
      },
      // FEE_PERIODS (@shared/fees) ile AYNI üç değer — save_fee_plan RPC'sinin
      // period CHECK kısıtıyla birebir (20260801100000_fee_rpc.sql).
      donemSecenekleri: {
        monthly: 'Aylık',
        term: 'Dönemlik',
        yearly: 'Yıllık',
      } satisfies Record<FeePeriod, string>,
      kaydet: 'Kaydet',
      basariliOlustur: 'Plan oluşturuldu.',
      basariliGuncelle: 'Plan güncellendi.',
    },
    durum: {
      aktif: 'Aktif',
      pasif: 'Pasif',
    },
    bos: {
      baslik: 'Henüz aidat planı yok',
      aciklama: 'İlk plan eklendiğinde burada listelenir.',
      eylem: 'Plan Ekle',
    },
  },
  faturalar: {
    baslik: 'Aidatlar',
    // G93-D-1 (Sonnet-B) — plan A1 tablosuyla birebir; sayfa açıklaması ≤ 80 karakter.
    aciklama: 'Faturalar, tahsilatlar ve geciken ödemeler.',
    // Satır aksiyonu (yalnız pending'de görünür) — iptalOnay.onayla ('İptal Et',
    // ConfirmDialog'un onay butonu) İLE KASITLI FARKLI: plans.tsx'teki
    // detay.sinifiSil/sil.onayla ('Sınıfı Sil'/'Sil') İLE AYNI iki-katmanlı
    // tetikleyici/onay kalıbı — ikisi aynı ekranda render edildiğinde
    // `getByRole('button', {name})` için AYIRT EDİLEBİLİR kalır.
    iptal: 'İptal',
    filtre: {
      durum: 'Durum',
      durumTumu: 'Tüm durumlar',
      sinif: 'Sınıf',
      sinifTumu: 'Tüm sınıflar',
      ay: 'Ay',
      // G93-F/B-2 — ay filtresi `Input type="month"`'tan `Select`e geçti;
      // seçenekler cari eğitim yılının 12 ayı (egitimYiliAylari) + bu sentinel.
      ayTumu: 'Tüm aylar',
    },
    kolonlar: {
      cocuk: 'Öğrenci',
      plan: 'Plan',
      vadeTarihi: 'Vade Tarihi',
      tutar: 'Tutar',
      kalan: 'Kalan',
      durum: 'Durum',
      // G20 Faz 5A — yalnız "Tüm kampüsler" + 2+ kampüste görünür.
      kampus: 'Kampüs',
    },
    // kalan/toplam — bir faturanın detayında/satırında gösterilen özet
    // (Global Kısıtlar AYNEN: "kalan/toplam"). paidTotal (ödenen) ile amount
    // (toplam) arasındaki fark istemcide hesaplanır (mapFeeError gibi burada
    // İŞ KURALI YOK, yalnız etiket).
    ozet: {
      toplam: 'Toplam',
      odenen: 'Ödenen',
      kalan: 'Kalan',
    },
    // G28 Adım 4 Tur 1 (Opus incelemesi Ö3) — YENİ, `ozet`ten AYRI grup:
    // yukarıdaki `ozet` bir FATURANIN tutar dökümü (toplam/ödenen/kalan),
    // bu ise /fees tepesindeki özet ŞERİDİNİN kendi eylem etiketi — aynı
    // "özet" sözcüğünü paylaşsalar da farklı kavramlar, karışmasınlar diye
    // ayrı isimlendirildi. Değer (Opus incelemesi Ö1) fiilin gerçeğini
    // yansıtır: buton hiçbir yere GİTMEZ, sayfanın durum filtresini
    // gecikene ÇEKER — "görüntüle" yanlış beklenti (yeni sayfa) yaratırdı.
    seritOzeti: {
      gecikenleriGoster: 'Gecikenleri göster',
    },
    uretDialog: {
      baslik: 'Fatura Üret',
      aciklama: 'Seçili aidat planı ve vade tarihiyle, seçilen öğrenciler için fatura oluşturulur.',
      alanlar: {
        feePlanId: { etiket: 'Aidat Planı' },
        dueDate: { etiket: 'Vade Tarihi' },
        childIds: { etiket: 'Öğrenciler' },
      },
      // Sınıf seçilince o sınıfın çocukları Checkbox listesi açılır — brief
      // AYNEN: "'tümünü seç'" (announcements/new.tsx'teki classIds Checkbox
      // listesinin AKSİNE burada seçili sınıfın TÜMÜNÜ tek tıkla ekleyen ek
      // bir kısayol var, bu yüzden ayrı bir etiket gerekir).
      tumunuSec: 'Tümünü Seç',
      uret: 'Üret',
      basarili: (created: number, skipped: number) =>
        skipped > 0
          ? `${created} fatura oluşturuldu, ${skipped} tanesi zaten vardı.`
          : `${created} fatura oluşturuldu.`,
    },
    tahsilat: {
      // Görev 9 brief AYNEN: "'Tahsilat Gir' Sheet" — satırdaki tetikleyici
      // buton VE Sheet başlığı AYNI metni paylaşır (ikisi FARKLI ARIA rolü
      // taşır — button/heading — bu yüzden çakışma YOK, plans.tsx'teki
      // yeniPlan/bos.eylem'in KASITLI FARKLI tutulma gerekçesinden FARKLI).
      baslik: 'Tahsilat Gir',
      alanlar: {
        amount: { etiket: 'Tutar' },
        paidAt: { etiket: 'Tarih' },
        method: { etiket: 'Yöntem' },
        // Y5-6 (K-Y5-18 (a)) — isteğe bağlı serbest metin; makbuza basılır.
        receivedByName: {
          etiket: 'Tahsil eden',
          aciklama: 'Makbuzda görünür. Boş bırakırsanız makbuza ad yazılmaz.',
        },
        note: { etiket: 'Not' },
      },
      // G89-A — ARTIK `PAYMENT_METHOD_LABEL`den (@shared/fees) TÜRETİLİR,
      // burada TEKRAR TANIMLANMAZ: bu üç değer sunucu PDF'inin (Dalga C,
      // `document-pdf/metin.ts`) makbuzunda da AYNI etiketle görünmeli, tek
      // kaynak `@shared/fees` (Deno/Vite sınırı yüzünden EF `apps/web`'i
      // import EDEMEZ — bu yüzden ortak kaynak PAKET, ekran DEĞİL). Değerler
      // (Nakit/Havale/Kart) DEĞİŞMEDİ — ANAHTAR YOLU (`faturalar.tahsilat.
      // yontemSecenekleri`) da AYNEN korundu (kapsam dışı `features/data-
      // export/paketler.ts`, `payment-sheet.tsx`,
      // `routes/children/detail.tsx` ve `tests/routes/children-detail.test.tsx`
      // bu yola bağlı).
      yontemSecenekleri: PAYMENT_METHOD_LABEL,
      kaydet: 'Kaydet',
      // record_payment RPC'si invoice_status_recompute'un YENİ status'ünü
      // döner (features/fees/api.ts recordPayment yorumu) — brief AYNEN:
      // "dönen yeni status toast'ta (Tahsilat girildi — durum: Kısmi/Ödendi)".
      // Etiket FEE_STATUS_LABEL'den (@shared/fees) okunur, BURADA TEKRAR
      // TANIMLANMAZ (dosya başı yorumu).
      basarili: (status: FeeStatus) => `Tahsilat girildi — durum: ${FEE_STATUS_LABEL[status]}`,
    },
    dahaFazlaYukle: 'Daha Fazla Yükle',
    iptalOnay: {
      baslik: 'Faturayı iptal et',
      aciklama: 'Bu fatura iptal edilsin mi? Ödemesi olan ya da zaten iptal edilmiş faturalar iptal edilemez.',
      onayla: 'İptal Et',
      vazgec: 'Vazgeç',
      basarili: 'Fatura iptal edildi.',
    },
    bos: {
      baslik: 'Henüz fatura yok',
      aciklama: 'Bir aidat planı seçilip fatura üretildiğinde burada listelenir.',
    },
    // Görev 13 düzeltme turu 1 (kontrolör incelemesi, Minor-3) — çocuk kaydı
    // görünmeyen (arşivlenmiş/silinmiş) bir öğrencinin faturasında embed null
    // gelir (features/fees/api.ts başlık yorumu). Önceki davranış boş string
    // ('') gösteriyordu (satırı isimsiz bırakan sessiz bir boşluk) — artık
    // AÇIK bir i18n yer tutucusu gösterilir.
    cocukArsivli: 'Arşivli öğrenci',
  },
  // G109 T6 — /fees "Dışa aktar" menüsü (Excel / CSV / PDF raporu): rapor adı, dosya adı
  // gövdesi, sütun başlıkları, PDF özet etiketleri (iptal hariç notu — K-G109-8/16) ve
  // süzgeç özeti etiketleri. Durum değerleri `FEE_STATUS_LABEL`den gelir (dosya başı
  // yorumu), burada TEKRAR TANIMLANMAZ.
  disaAktar: {
    belgeAdi: 'Aidat Listesi',
    dosyaAdiGovdesi: 'aidat-listesi',
    kolonlar: {
      ogrenci: 'Öğrenci',
      sinif: 'Sınıf',
      plan: 'Plan',
      vadeTarihi: 'Vade Tarihi',
      tutar: 'Tutar',
      odenen: 'Ödenen',
      kalan: 'Kalan',
      durum: 'Durum',
      not: 'Not',
      kampus: 'Kampüs',
    },
    sinifYok: 'Sınıf yok',
    planYok: '—',
    ozet: {
      toplam: 'Toplam tutar (iptal hariç)',
      odenen: 'Ödenen (iptal hariç)',
      kalan: 'Kalan (iptal hariç)',
    },
    filtre: {
      durum: 'Durum',
      sinif: 'Sınıf',
      ay: 'Ay',
      kampus: 'Kampüs',
    },
  },
  // Y4-4 — aidat satırındaki "Belge ekle" düğmesi ve Ödeme Belgeleri penceresi
  // (odeme-belgeleri-dialog.tsx). Yardım konuları "Belge ekle" ve "Ödeme
  // Belgeleri" adlarına dayanır.
  belgeler: {
    eylem: 'Belge ekle',
    eylemAria: (cocukAdi: string) => `${cocukAdi} için belge ekle`,
    baslik: 'Ödeme Belgeleri',
    aciklama: (cocukAdi: string) => `${cocukAdi} aidatına eklenen dekont ve makbuzlar.`,
    ekle: 'Belge ekle',
    ipucu: 'PDF, JPG, PNG ya da WebP; en fazla 10 MB.',
    bos: 'Bu aidata henüz belge eklenmedi.',
    listeAria: 'Eklenen belgeler',
    turEtiketleri: {
      'application/pdf': 'PDF',
      'image/jpeg': 'JPG',
      'image/png': 'PNG',
      'image/webp': 'WebP',
    } satisfies Record<ReceiptMimeType, string>,
    turBilinmeyen: 'Belge',
    eklenme: (tarih: string) => `Eklenme: ${tarih}`,
    goruntule: 'Görüntüle',
    kaldir: 'Kaldır',
    eklendi: 'Belge eklendi.',
    kaldirildi: 'Belge kaldırıldı.',
    turHatasi: 'Yalnız PDF, JPG, PNG ya da WebP dosyası eklenebilir.',
    boyutHatasi: 'Dosya en fazla 10 MB olabilir.',
    iptalEdilmis: 'İptal edilmiş aidata belge eklenemez.',
    kaldirOnay: {
      baslik: 'Belgeyi kaldır',
      aciklama: 'Bu belge kaldırılsın mı? Bu işlem geri alınamaz.',
      onayla: 'Kaldır',
    },
    hata: {
      baslik: 'Belgeler yüklenemedi',
      aciklama: 'Tekrar deneyin. Sorun sürerse uygulamayı kapatıp yeniden açın.',
    },
  },
  // Çocuk detayındaki "Aidat" sekmesi (Global Kısıtlar: cocukSekme).
  cocukSekme: {
    baslik: 'Aidat',
    acikFaturalar: 'Açık Faturalar',
    sonTahsilatlar: 'Son Tahsilatlar',
    acikFaturaYok: 'Açık fatura yok',
    tahsilatYok: 'Tahsilat kaydı yok',
  },
  // G89-D — "Son Tahsilatlar" tablosunun dördüncü kolonu (makbuz-dugmesi.tsx):
  // `document-pdf` EF'inin `receipt` eylemini tetikleyen düğme. `mevcut`
  // dalı (unique (payment_id) çakışması — aynı tahsilat için PDF zaten
  // üretilmişse yeniden üretmez, var olanı açar) ayrı bir toast'la anlatılır
  // — kullanıcı "neden hiçbir şey üretilmedi" diye şaşırmasın.
  makbuz: {
    kolon: 'Makbuz',
    dugme: 'Makbuz PDF',
    dugmeAria: (tarih: string) => `${tarih} tahsilatının makbuzunu indir`,
    basarili: 'Makbuz hazır.',
    mevcutBasarili: 'Makbuz zaten üretilmişti, mevcut belge açıldı.',
    hata: 'Makbuz üretilemedi. Lütfen tekrar deneyin.',
  },
  // G89-A — bir faturanın kalemleri (`invoice-kalemler.tsx`/`invoice-items-
  // dialog.tsx`, Dalga B): tür etiketleri `INVOICE_ITEM_TUR_LABEL`den
  // TÜRETİLİR, BURADA TEKRAR TANIMLANMAZ (dosya başı FEE_STATUS_LABEL
  // kalıbının AYNISI).
  kalemler: {
    baslik: 'Kalemler',
    turEtiketleri: INVOICE_ITEM_TUR_LABEL,
    kolonlar: {
      tur: 'Tür',
      ad: 'Ad',
      tutar: 'Tutar',
    },
    toplam: 'Toplam',
    ekle: 'Kalem Ekle',
    sil: 'Sil',
    kaydet: 'Kaydet',
    basarili: 'Fatura kalemleri güncellendi.',
    // update_invoice_items SQL kısıtları (spec K4).
    enAzBirAidat: 'En az bir aidat kalemi olmalı',
    enFazlaYirmi: 'En fazla 20 kalem eklenebilir',
    // G89-B — invoice-kalemler.tsx'in (Sonnet-A) salt-okunur kalem listesi.
    // Yalnız 2+ kalemli faturalarda render edilir (kalemsiz/tek-kalemli
    // faturada bileşen HİÇ render etmez — dosya başı yorumu).
    liste: {
      ariaEtiket: 'Fatura kalemleri',
      indirimOneki: '−',
    },
  },
  // G89-A — çocuğa kalıcı indirim/ek kalem tanımı kartı (`fee-adjustments-
  // karti.tsx`/`fee-adjustment-dialog.tsx`, Dalga B).
  duzeltme: {
    baslik: 'İndirim / Ek Kalem',
    turEtiketleri: FEE_ADJUSTMENT_TUR_LABEL,
    hesapEtiketleri: { yuzde: 'Yüzde', tutar: 'Tutar' } satisfies Record<FeeAdjustmentHesap, string>,
    alanlar: {
      tur: { etiket: 'Tür' },
      ad: { etiket: 'Ad' },
      hesap: { etiket: 'Hesap' },
      deger: { etiket: 'Değer' },
      academicYear: { etiket: 'Eğitim Yılı' },
      isActive: { etiket: 'Aktif' },
      note: { etiket: 'Not' },
    },
    herYil: 'Her yıl',
    ekle: 'Ekle',
    duzenle: 'Düzenle',
    sil: 'Sil',
    kaydet: 'Kaydet',
    basariliOlustur: 'Tanım eklendi.',
    basariliGuncelle: 'Tanım güncellendi.',
    basariliSil: 'Tanım silindi.',
    bos: {
      baslik: 'Henüz indirim/ek kalem tanımı yok',
      aciklama: 'Kardeş indirimi ya da yemek/servis gibi ek kalemler burada tanımlanır.',
    },
    // G89-B — fee-adjustment-dialog.tsx'in başlık/açıklama metinleri + tur
    // 'ek_kalem' iken hesap Select'inin kilitli yardım metni.
    dialog: {
      baslikYeni: 'İndirim / Ek Kalem Ekle',
      baslikDuzenle: 'Tanımı Düzenle',
      aciklama:
        'Bu tanım, bu öğrenci için üretilen her yeni faturaya otomatik uygulanır. Daha önce üretilmiş faturalar değişmez.',
      hesapKilitli: 'Ek kalem yalnız tutar bazlı olabilir.',
    },
    // G89-B — fee-adjustments-karti.tsx'in (FeeAdjustmentListesi) satır
    // metinleri + silme onay dialogu + kartın kendi hata durumu.
    kart: {
      pasif: 'Pasif',
      yuzdeDeger: (deger: number) => `%${deger}`,
      duzenleAria: (ad: string) => `${ad} tanımını düzenle`,
      silAria: (ad: string) => `${ad} tanımını sil`,
      silOnay: {
        baslik: 'Tanımı sil',
        aciklama: 'Bu indirim/ek kalem tanımı silinsin mi? Daha önce üretilmiş faturalar değişmez.',
        onayla: 'Sil',
      },
      hata: {
        baslik: 'Tanımlar yüklenemedi',
        aciklama: 'Uygulamayı kapatıp yeniden açın ve tekrar deneyin.',
      },
    },
  },
  // G89-B — fatura üret dialogunun "Önizleme" adımı (Sonnet-B,
  // generate-invoices-dialog.tsx). `dryRun: true` çağrısının dönüş
  // satırlarını (GenerateOnizlemeSatiri) gösteren tablo + negatif-toplam
  // uyarısı.
  onizleme: {
    baslik: 'Önizleme',
    onizle: 'Önizle',
    kolonlar: {
      cocuk: 'Öğrenci',
      taban: 'Taban',
      indirim: 'İndirim',
      ek: 'Ek Kalem',
      toplam: 'Toplam',
      durum: 'Durum',
    },
    mevcut: 'Zaten var',
    eksiTutar: 'Eksi tutar',
    negatifUyari: {
      baslik: 'Eksi tutarlı satır var',
      aciklama: 'Eksi tutara düşen öğrenciler için fatura üretilemez. İndirim tanımlarını gözden geçirin.',
    },
    yukleniyor: 'Önizleme hazırlanıyor…',
    hata: {
      baslik: 'Önizleme alınamadı',
      aciklama: 'Uygulamayı kapatıp yeniden açın ve tekrar deneyin.',
    },
    bos: 'Önizlenecek öğrenci yok',
  },
  // G89-B — fatura satırının "Kalemleri düzenle" dialogu (Sonnet-B,
  // invoice-items-dialog.tsx).
  kalemDialog: {
    baslik: 'Kalemleri Düzenle',
    aciklama: 'Bu faturanın kalemleri düzenlenir. En az bir aidat kalemi olmalı, en fazla 20 kalem eklenebilir.',
    eylem: 'Kalemleri düzenle',
    eylemAria: (cocukAdi: string) => `${cocukAdi} faturasının kalemlerini düzenle`,
    satirTurAria: (sira: number) => `${sira}. kalemin türü`,
    satirAdAria: (sira: number) => `${sira}. kalemin adı`,
    satirTutarAria: (sira: number) => `${sira}. kalemin tutarı`,
    satirSilAria: (sira: number) => `${sira}. kalemi sil`,
    aidatSilinemez: 'Aidat kalemi silinemez',
    tutarHata: 'Geçerli bir tutar girin (örn. 1.250,50)',
  },
  // G89-B — fatura satırında kalemli faturayı işaretleyen accent pill
  // (routes/fees/index.tsx, Sonnet-B). Kategori/kimlik etiketi — Badge
  // semantic tone ALMAZ (teknik-mimari §9.4).
  kalemliPill: 'Kalemli',
  hata: {
    baslik: 'Aidat bilgileri yüklenemedi',
    aciklama: 'Tekrar deneyin. Sorun sürerse uygulamayı kapatıp yeniden açın.',
    tekrarDene: 'Tekrar dene',
    genel: HATA_GENEL,
  },
  // manage-fees Edge Function'ının (supabase/functions/manage-fees/index.ts
  // ERROR_STATUS) fırlattığı düz `Error(kod)` nesneleri + istemci-taraflı ağ
  // hatası — reports/messages.ts'teki mapReportError İLE AYNI kalıp
  // (`error.message.includes(literal)`, tam eşleşme DEĞİL — Global Kısıtlar
  // AYNEN "6 literal + baglanti + bilinmeyen").
  hatalar: {
    yetkisiz: 'Bu işlem için yetkiniz yok.',
    gecersiz_girdi: 'Girilen bilgileri kontrol edin.',
    plan_bulunamadi: 'Aidat planı bulunamadı.',
    fatura_bulunamadi: 'Fatura bulunamadı.',
    tutar_asimi: 'Bu tutar faturanın kalan bakiyesini aşıyor.',
    iptal_edilemez: 'Bu fatura iptal edilemez — ödeme alınmış ya da zaten iptal edilmiş.',
    // G89-A — save_fee_adjustment/delete_fee_adjustment/update_invoice_items/
    // generate_invoices'in yeni kodları (manage-fees ERROR_STATUS, spec K1/K3/K4).
    bulunamadi: 'Tanım ya da fatura bulunamadı.',
    tutar_negatif: 'Bu indirim/kalemler fatura tutarını sıfırın altına düşürüyor.',
    duzenlenemez: 'Bu faturanın kalemleri düzenlenemez — ödeme alınmış ya da fatura beklemede değil.',
    baglanti: 'İşlem şu anda yapılamıyor. Lütfen tekrar deneyin.',
    bilinmeyen: HATA_GENEL,
  },
} as const;

// Y4-4 — Ödeme Belgeleri penceresinde belge EKLEME hatası. `gecersiz_durum`
// burada yalnız iptal edilmiş aidattan gelir (submit_payment_receipt yönetici
// dalı); öbür kodlar mapFeeError'un ortak sözlüğüne düşer.
export function mapBelgeError(error: unknown): string {
  if (error instanceof Error && error.message.includes('gecersiz_durum')) return FEES_METIN.belgeler.iptalEdilmis;
  return mapFeeError(error);
}

// manage-fees Edge Function'ının fırlattığı düz `Error(kod)` nesneleri —
// reports/messages.ts'teki mapReportError İLE AYNI kalıp (`includes`, tam
// eşleşme DEĞİL — literallerin birbirinin alt dizesi olmadığı doğrulandı:
// plan_bulunamadi/fatura_bulunamadi, gecersiz_girdi/tutar_asimi/iptal_edilemez
// arasında çakışma YOK).
export function mapFeeError(error: unknown): string {
  if (error instanceof Error) {
    if (error.message.includes('yetkisiz')) return FEES_METIN.hatalar.yetkisiz;
    if (error.message.includes('gecersiz_girdi')) return FEES_METIN.hatalar.gecersiz_girdi;
    if (error.message.includes('plan_bulunamadi')) return FEES_METIN.hatalar.plan_bulunamadi;
    if (error.message.includes('fatura_bulunamadi')) return FEES_METIN.hatalar.fatura_bulunamadi;
    if (error.message.includes('tutar_asimi')) return FEES_METIN.hatalar.tutar_asimi;
    if (error.message.includes('iptal_edilemez')) return FEES_METIN.hatalar.iptal_edilemez;
    // G89-A — save_fee_adjustment/delete_fee_adjustment/update_invoice_items/
    // generate_invoices'in yeni kodları. SIRALAMA BİLİNÇLİDİR: `bulunamadi`
    // kontrolü `plan_bulunamadi`/`fatura_bulunamadi`'DAN SONRA gelir — ikisi de
    // `.includes('bulunamadi')`i sağladığından ÖNCE kontrol edilmezlerse
    // "plan bulunamadı" mesajı yanlışlıkla genel "tanım bulunamadı"ya düşerdi.
    if (error.message.includes('tutar_negatif')) return FEES_METIN.hatalar.tutar_negatif;
    if (error.message.includes('duzenlenemez')) return FEES_METIN.hatalar.duzenlenemez;
    if (error.message.includes('bulunamadi')) return FEES_METIN.hatalar.bulunamadi;
    if (error.message.includes('Failed to fetch')) return FEES_METIN.hatalar.baglanti;
  }
  return FEES_METIN.hatalar.bilinmeyen;
}

// Y4-4 — Ödeme Belgeleri penceresinde belgenin eklenme günü: timestamptz →
// İstanbul takvim günü "gg.aa.yyyy" (ekranın öbür tarih kolonlarıyla aynı biçim).
const BELGE_TARIHI = new Intl.DateTimeFormat('tr-TR', {
  timeZone: 'Europe/Istanbul',
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
});

export function belgeTarihi(iso: string): string {
  return BELGE_TARIHI.format(new Date(iso));
}

// G93-F/B-2 — ay filtresi Select'inin seçenek etiketi: "YYYY-MM" → "Eki 2026".
// `new Date(yil, ay-1, 1)` (yerel takvim günü) KULLANILIR — `new Date(isoString)`
// UTC'ye çevirip TZ kaymasıyla bir önceki/sonraki aya düşürebilirdi
// (children/messages.ts:formatTarih İLE AYNI ilke, dosya başı yorumu).
export function ayEtiketi(yyyyMm: string): string {
  const [yil, ay] = yyyyMm.split('-').map(Number);
  const tarih = new Date(yil, ay - 1, 1);
  return new Intl.DateTimeFormat('tr-TR', { month: 'short', year: 'numeric' }).format(tarih);
}

// G93-F/B-2 — cari eğitim yılının 12 ayı, Eylül→Ağustos sırasıyla (kullanıcı
// kararı: aidat dönemi Eylül–Ağustos, hafıza "G80 karar kalemleri" AYNEN).
// `egitimYili` "YYYY-YYYY" biçimindedir (@shared/onboarding:defaultAcademicYear) —
// başlangıç yılının Eylül–Aralık'ı + bitiş yılının Ocak–Ağustos'u.
export function egitimYiliAylari(egitimYili: string): string[] {
  const baslangicYili = Number(egitimYili.split('-')[0]);
  return Array.from({ length: 12 }, (_, i) => {
    const ay = ((8 + i) % 12) + 1;
    const yil = i < 4 ? baslangicYili : baslangicYili + 1;
    return `${yil}-${String(ay).padStart(2, '0')}`;
  });
}
