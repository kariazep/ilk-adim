import type { ExpenseCategory, IncomeCategory } from '@shared/finance';
import { PAYMENT_METHOD_LABEL } from '@shared/fees';
import type { DonemSecimi } from './donem';

// features/finance/messages.ts — Dalga 4 (operasyon) Görev 10: /finance/
// analytics (Gelir-Gider Analizi) ekranının tükettiği tüm metinler (§10.7).
// Kaynak: git show 4ff0a4c:src/lib/i18n/translations/aidat.ts ('aidat.
// analytics*'/'aidat.cashflow*'/'aidat.category*'/'aidat.*Expense*'
// anahtarları — tahsilat/ödeme takibi "tracker" sekmesinin metinleri
// BURADA YOK, G9'un fees dikeyinin kapsamı).
//
// G99 (Gelir-Gider muhasebe genişletmesi) — kalem seçici, belge dosyası, dönem
// seçici, düzenleme/kopyalama, defter süzgeçleri, Kalemler paneli ve Excel
// defterinin TÜM metinleri bu dosyadadır (donem, belge, kalemler, excel
// kökleri + ekle/gelirEkle/liste/gelirListe eklemeleri). Koşu C ve D
// bileşenleri bunları TÜKETİR; Koşu C'nin bu dosyadaki tek değişikliği plan
// §C8 anahtarlarıdır (sayfa açıklamaları, ödeme yöntemi etiketlerinin tek
// kaynağa bağlanması, Kalemler formunun başlığı ve Vazgeç düğmesi). Kalem
// etiketleri ise katalogdan (finance_items) gelir, burada tutulmaz.
const HATA_GENEL = 'Bir şeyler ters gitti. Lütfen tekrar deneyin.';

// Kategori accent-pill sınıfları — kaynağın (AidatPanel, 4ff0a4c; eski uygulama, silindi) :1342-1350 renk eşlemesi
// (amber/purple/blue/emerald/teal/orange/stone) accent ailesine YENİDEN
// dağıtıldı (calendar/messages.ts:EVENT_TYPE_ACCENT_CLASSES İLE AYNI ilke —
// §9.4: kategori/kimlik etiketi asla semantic tone almaz, Badge KULLANILMAZ).
// G99 Koşu A ile gider grup listesi 14'e çıktı; accent ailesi renkli tonlar +
// nötr olmak üzere 8 ton sunar (14 grup / 8 ton), bu yüzden ton tekrarı
// BİLİNÇLİDİR — pill kategori adını kendi metninde taşır, renk tek başına
// ayırt edici değildir. Nötr ton yalnız diger'dedir ve gelir eşlemesindeki
// diger ile BİREBİR AYNI sınıf dizgisidir (calendar'ın 'diger' kalıbıyla da
// aynı). Gider ve gelir paletleri artık ortak tonları paylaşır. Hue-birebir
// eşleşme HER kategoride YOK: kaynağın teal'i (temizlik-hijyen) token setinde
// karşılığı OLMADIĞINDAN accent-pink'e düştü; fark BİLEREK, G10 raporunda
// belgeli.
export const EXPENSE_CATEGORY_ACCENT_CLASSES: Record<ExpenseCategory, string> = {
  'mutfak-gida': 'bg-accent-amber-bg text-accent-amber',
  'kirtasiye-egitim': 'bg-accent-purple-bg text-accent-purple',
  'fatura-kira': 'bg-accent-sky-bg text-accent-sky',
  'personel-maas': 'bg-natural-accent/10 text-natural-accent',
  'temizlik-hijyen': 'bg-accent-pink-bg text-accent-pink',
  'bakim-onarim': 'bg-accent-orange-bg text-accent-orange',
  'ulasim-servis': 'bg-accent-sky-bg text-accent-sky',
  'saglik-guvenlik': 'bg-accent-pink-bg text-accent-pink',
  'vergi-harc-sigorta': 'bg-accent-amber-bg text-accent-amber',
  'finansman-banka': 'bg-accent-blue-bg text-accent-blue',
  'demirbas-yatirim': 'bg-accent-purple-bg text-accent-purple',
  'tanitim-danismanlik': 'bg-accent-orange-bg text-accent-orange',
  etkinlik: 'bg-natural-accent/10 text-natural-accent',
  diger: 'bg-natural-cream text-natural-text-secondary',
};

// G30 Faz 5/A Adım 2 — gelir kategori accent-pill'leri. K-A1 AYNEN geçerli:
// 'aidat' bu eşlemede YOKTUR (anahtar tipi IncomeCategory; aidat seçilebilir
// bir gelir kategorisi değil, payments'tan türeyen okuma kalemidir). G99 Koşu A
// ile gelir grup listesi 9'a çıktı (9 grup / 8 ton): ton tekrarı gider
// eşlemesindeki gibi BİLİNÇLİDİR ve iki palet artık ortak tonları paylaşır.
// Gelirin eski üç grubu (bagis, kermes-oab, etkinlik) tonlarını korur. 'diger'
// gider'in nötr tonuyla BİREBİR AYNI (aynı anlam: "kategorisiz" iki ekranda da
// aynı nötr sinyali taşır).
export const INCOME_CATEGORY_ACCENT_CLASSES: Record<IncomeCategory, string> = {
  bagis: 'bg-accent-blue-bg text-accent-blue',
  'kermes-oab': 'bg-accent-purple-bg text-accent-purple',
  etkinlik: 'bg-accent-orange-bg text-accent-orange',
  'meb-destek': 'bg-natural-accent/10 text-natural-accent',
  'kira-geliri': 'bg-accent-sky-bg text-accent-sky',
  sponsorluk: 'bg-accent-amber-bg text-accent-amber',
  'finansal-gelir': 'bg-accent-pink-bg text-accent-pink',
  'tazminat-iade-satis': 'bg-accent-purple-bg text-accent-purple',
  diger: 'bg-natural-cream text-natural-text-secondary',
};

export const FINANCE_METIN = {
  sayfa: {
    baslik: 'Gelir-Gider',
    // G30 Faz 5/A — "diğer gelirler" ifadesi eklendi (K-A2/K-A3: artık yalnız
    // aidat DEĞİL, bağış/kermes-OAB/etkinlik gelirleri de bu ekranda). G99 —
    // dönem seçici geldi: metin sabit "son 12 ay" yerine SEÇİLİ dönemi anlatır.
    aciklama: 'Seçili dönemin aidat tahsilatı, diğer gelirler ve giderleri.',
  },
  hata: {
    baslik: 'Finans verileri yüklenemedi',
    aciklama: 'Tekrar deneyin. Sorun sürerse uygulamayı kapatıp yeniden açın.',
    tekrarDene: 'Tekrar dene',
  },
  // save_expense/delete_expense/get_finance_summary'nin fırlattığı düz
  // Error(kod) literalleri — transport/messages.ts:mapTransportError İLE
  // AYNI "includes" kalıbı.
  hatalar: {
    yetkisiz: 'Bu işlem için yetkiniz yok.',
    gecersiz_girdi: 'Girilen bilgileri kontrol edin.',
    // D3 final-fix kalıbı — metin dürüst: kayıt gerçekten silindi (liste
    // yeniden çekiliyor), bu yalnız ÇİFT-silme denemesinde görünür. G30 Faz
    // 5/A Adım 2 — bu mesaj artık gider VE gelir silmede ORTAK kullanılıyor
    // (delete_income de gecersiz_durum fırlatır) — metin "gider" yerine
    // nötr "kayıt" der (iki bağlamda da doğru kalsın diye).
    gecersiz_durum: 'Bu kaydın durumu değişmiş. Liste güncellendi.',
    // G99 — belge dosyası: nesne_bulunamadi manage-finance-documents EF'inin 404'ü
    // (kayıt ya da dosya yok). Kayıt KAYDEDİLDİKTEN sonra dosya adımı düşerse formlar
    // durumu ayırt eder ve TEK uyarı gösterir: belgeYuklenemedi yeni kayıt ya da kopyada
    // yükleme hatası, belgeGuncellenemedi düzenlemede yükleme hatası, belgeKaldirilamadi
    // yalnız eski belgenin silinmesi hatası (ikisi birden düşerse yükleme metni
    // gösterilir). dosyaTuru/dosyaBoyutu istemci ön-kontrolü (EF'e gidilmez).
    nesne_bulunamadi: 'Belge bulunamadı.',
    belgeYuklenemedi: 'Kayıt eklendi ancak belge yüklenemedi. Kaydı düzenleyerek belgeyi tekrar ekleyebilirsiniz.',
    belgeGuncellenemedi: 'Kayıt güncellendi ancak belge yüklenemedi. Kaydı düzenleyerek belgeyi tekrar ekleyebilirsiniz.',
    belgeKaldirilamadi: 'Kayıt güncellendi ancak eski belge kaldırılamadı. Kaydı düzenleyerek tekrar deneyin.',
    dosyaTuru: 'Yalnız PDF, JPG, PNG ya da WebP dosyası eklenebilir.',
    dosyaBoyutu: 'Dosya en fazla 10 MB olabilir.',
    bilinmeyen: HATA_GENEL,
  },

  // G99 — dönem seçici. `secenekler` anahtarları donem.ts:DonemSecimi ile
  // BİREBİR (`satisfies`: yeni bir seçenek eklenip etiketi unutulursa derleme
  // hatası verir). `ozet`: donem.ts:donemOzeti'nin tek ayırıcı kaynağı (U+2013,
  // iki yanında boşluk) — ekran ve Excel başlığı aynı biçimi paylaşır.
  donem: {
    etiket: 'Dönem',
    secenekler: {
      'bu-ay': 'Bu ay',
      'gecen-ay': 'Geçen ay',
      'son-3-ay': 'Son 3 ay',
      'son-12-ay': 'Son 12 ay',
      'egitim-yili': 'Eğitim yılı',
      ozel: 'Özel aralık',
    } satisfies Record<DonemSecimi, string>,
    baslangic: 'Başlangıç',
    bitis: 'Bitiş',
    ozet: (start: string, end: string) => `${start} – ${end}`,
  },

  // 4 stat kartı (AidatPanel :1064-1122 BİREBİR; eski uygulama, silindi) — Adım 2 brief tone'ları:
  // Tahsil semantic-success / Gider semantic-danger / Net koşullu / Tahsilat
  // Oranı semantic-warning (routes/finance/components/finans-istatistik.tsx
  // Stat tone prop'una BAĞLANIR, tone burada TUTULMAZ).
  istatistik: {
    // G30 Faz 5/A (K-A3) — metin dürüstleşti: bu kart artık aidat+diğer
    // gelirlerin TOPLAMI (get_finance_summary'nin toplam_gelir'i, Adım 1'de
    // payments+incomes birleşti). Eski etiket ("tahsilat"/"Net Alınan
    // Aidat") artık YANLIŞ bir izlenim verirdi — bu Stat'ın DEĞERİ değişmedi
    // (hâlâ aynı `summary.toplam_gelir` alanı), yalnız metni gerçeği yansıtır.
    tahsilat: { etiket: 'Toplam gelir', alt: 'Aidat + diğer gelirler' },
    gider: { etiket: 'Toplam okul giderleri', alt: 'Belgelenmiş Harcamalar' },
    net: { etiket: 'Net nakit akışı (bakiye)', alt: 'Kalan Serbest Bakiye' },
    // "tahsil edilen FATURA oranı" — G9 devir notu AYNEN: kısmi ödemeli
    // fatura TAM sayılır, "tahsil edilen tutar oranı" DEĞİLDİR (metin bu
    // farkı dürüstçe yansıtır). K-A3: bu kart DEĞİŞMEDİ — hâlâ yalnız fatura
    // bazlı, incomes'tan ETKİLENMEZ.
    oran: { etiket: 'Tahsilat başarı oranı', alt: 'Tahsil Edilen Fatura Oranı' },
  },

  // G20 Faz 5B (K3) — "Tüm kampüsler" + çok kampüslü okulda manşetin
  // ALTINDA gösterilen kampüs-bazlı kırılım tablosu (mevcut Card/tablo
  // kalıbı, yeni grafik türü/DataTable YOK — kart açık gereği).
  kirilim: {
    baslik: 'Kampüs Bazlı Kırılım',
    aciklama: 'Seçili dönemde her kampüsün ayrı gelir-gider-tahsilat durumu.',
    kolonlar: {
      kampus: 'Kampüs',
      gelir: 'Gelir',
      gider: 'Gider',
      net: 'Net',
      oran: 'Tahsilat Oranı',
    },
  },

  grafik: {
    nakitBaslik: 'Aylık Gelir-Gider Eğilimi',
    nakitAciklama: 'Seçili dönem — aidat tahsilatları ve okul giderlerinin karşılaştırması.',
    gelirSeri: 'Gelir (₺)',
    giderSeri: 'Gider (₺)',
    kategoriBaslik: 'Gider Kategori Dağılımı',
    kategoriAciklama: 'Seçili dönemdeki harcamaların kategori bazında kırılımı.',
    tutarSeri: 'Tutar (₺)',
    kategoriBos: {
      baslik: 'Gösterilecek gider verisi yok',
      aciklama: 'İlk gider kaydı oluşturulduğunda burada gösterilir.',
    },
    // G30 Faz 5/A Adım 2 — gelir kategori kırılımı (gelir_kategori_dagilimi,
    // aidat dahil 5. bar). `tutarSeri` (Tutar ₺) GİDER grafiğiyle PAYLAŞILIR
    // — aynı eksen etiketi, yeni bir seri anahtarı GEREKMEZ.
    gelirKategoriBaslik: 'Gelir Kategori Dağılımı',
    gelirKategoriAciklama: 'Seçili dönemdeki gelirlerin (aidat dahil) kategori bazında kırılımı.',
    gelirKategoriBos: {
      baslik: 'Gösterilecek gelir verisi yok',
      aciklama: 'İlk gelir kaydı oluşturulduğunda burada gösterilir.',
    },
  },

  ekle: {
    baslik: 'Yeni Okul Gideri Tanımla',
    // G93-F — form-önce sayfa: PageHeader'daki kısa tetik düğmesi metni
    // (Sheet'in kendi başlığı hâlâ `baslik` — "Yeni Okul Gideri Tanımla").
    tetik: 'Gider Ekle',
    aciklama: 'Kalem seçip tutarı ve belge bilgisini girin; fatura ya da makbuz dosyası ekleyebilirsiniz.',
    alanlar: {
      description: { etiket: 'Gider açıklaması', yerTutucu: 'Örn: Haftalık gıda alışverişi, doğalgaz faturası...' },
      amount: { etiket: 'Tutar (₺)' },
      expenseDate: { etiket: 'Fatura / harcama tarihi' },
      // G30 Faz 5/A Adım 2 (K-A2) — belge alanları ZORUNLU.
      documentType: { etiket: 'Belge türü' },
      documentNo: { etiket: 'Belge numarası', yerTutucu: 'Örn: F-2026-00142' },
      // G99 — kalem seçici (kalem adları katalogdan gelir), grup (kalemden
      // türeyen, yalnız gösterim), ödeme yöntemi ve karşı taraf. Ödeme yöntemi
      // etiketleri @shared/fees:PAYMENT_METHOD_LABEL'dan gelir (tek kaynak —
      // Aidat ekranları ve Excel de aynı etiketleri kullanır).
      kalem: { etiket: 'Kalem', yerTutucu: 'Kalem seçin', sikKullanilanlar: 'Sık kullanılanlar', pasif: '(pasif)' },
      grup: { etiket: 'Grup' },
      paymentMethod: {
        etiket: 'Ödeme yöntemi',
        secenekler: PAYMENT_METHOD_LABEL,
        yok: 'Belirtilmedi',
      },
      counterparty: { etiket: 'Karşı taraf', yerTutucu: 'Tedarikçi ya da ödeyen (isteğe bağlı)' },
    },
    kaydet: 'Gider Kaydını Ekle',
    basarili: 'Gider kaydı eklendi.',
    // G99 — düzenleme ve kopyalama (aynı form; Sheet başlığı ve düğme metni değişir).
    duzenleBaslik: 'Gider Kaydını Düzenle',
    guncelle: 'Değişiklikleri Kaydet',
    guncellendi: 'Gider kaydı güncellendi.',
    kopyaBaslik: 'Gider Kaydını Kopyala',
  },

  liste: {
    baslik: 'Harcama Defteri & Gider Kayıtları',
    bos: { baslik: 'Kayıtlı gider bulunmuyor', aciklama: 'Sisteme henüz okul gideri girilmemiş.' },
    sil: 'Sil',
    // G30 Faz 5/A Adım 2 (K-A2) — belge rozeti: eski (G30-öncesi) satırlarda
    // documentType/documentNo NULL olabilir (nötr rozet, semantic tone ALMAZ
    // — kart AYNEN "bg-natural-cream text-natural-text-secondary" kalıbı).
    belge: {
      yok: 'Belge bilgisi yok',
      ozet: (tur: string, no: string) => `${tur} · ${no}`,
    },
    silOnay: {
      baslik: 'Gider kaydını sil',
      aciklama: (description: string) => `"${description}" gider kaydı silinsin mi? Bu işlem geri alınamaz.`,
      onayla: 'Sil',
      basarili: 'Gider kaydı silindi.',
    },
    // G99 — satır eylem menüsü (Düzenle / Kopyala / Sil), süzgeç çubuğu, süzülmüş
    // toplam ve süzgeçte-kayıt-yok durumu. `bos` HİÇ kayıt yokken, `bosFiltre` kayıt
    // VARKEN süzgeç hepsini eleyince gösterilir.
    eylemAria: (description: string) => `${description} kaydı için eylemler`,
    duzenle: 'Düzenle',
    kopyala: 'Kopyala',
    filtre: {
      grup: 'Grup',
      tumGruplar: 'Tüm gruplar',
      kalem: 'Kalem',
      tumKalemler: 'Tüm kalemler',
      arama: 'Ara',
      aramaYerTutucu: 'Açıklama, karşı taraf, belge no',
      temizle: 'Süzgeci temizle',
    },
    toplamEtiket: (count: number, tutar: string) => `${count} kayıt · ${tutar}`,
    bosFiltre: { baslik: 'Bu süzgeçle kayıt yok', aciklama: 'Süzgeci değiştirin ya da temizleyin.' },
  },

  // G30 Faz 5/A Adım 2 — gelir formu (gider `ekle` İKİZİ). G99 — düzenleme ve
  // kopyalama eklendi (K-A4 "gelirde düzenleme YOK, yalnız ekle+sil" kuralı
  // kalktı).
  gelirEkle: {
    baslik: 'Yeni Gelir Kaydı Ekle',
    // G93-F — form-önce sayfa: PageHeader'daki kısa tetik düğmesi metni
    // (Sheet'in kendi başlığı hâlâ `baslik` — "Yeni Gelir Kaydı Ekle").
    tetik: 'Gelir Ekle',
    aciklama: 'Aidat dışı gelirler için kalem seçip tutarı ve belge bilgisini girin; makbuz dosyası ekleyebilirsiniz.',
    alanlar: {
      description: { etiket: 'Gelir açıklaması', yerTutucu: 'Örn: Bahar şenliği bağışları, kermes geliri...' },
      amount: { etiket: 'Tutar (₺)' },
      incomeDate: { etiket: 'Gelir tarihi' },
      documentType: { etiket: 'Belge türü' },
      documentNo: { etiket: 'Belge numarası', yerTutucu: 'Örn: F-2026-00142' },
      // G99 — gider formu İLE AYNI dört alan (kalem, grup, ödeme yöntemi, karşı
      // taraf).
      kalem: { etiket: 'Kalem', yerTutucu: 'Kalem seçin', sikKullanilanlar: 'Sık kullanılanlar', pasif: '(pasif)' },
      grup: { etiket: 'Grup' },
      paymentMethod: {
        etiket: 'Ödeme yöntemi',
        secenekler: PAYMENT_METHOD_LABEL,
        yok: 'Belirtilmedi',
      },
      counterparty: { etiket: 'Karşı taraf', yerTutucu: 'Tedarikçi ya da ödeyen (isteğe bağlı)' },
    },
    kaydet: 'Gelir Kaydını Ekle',
    basarili: 'Gelir kaydı eklendi.',
    // G99 — düzenleme ve kopyalama (gider `ekle` İKİZİ).
    duzenleBaslik: 'Gelir Kaydını Düzenle',
    guncelle: 'Değişiklikleri Kaydet',
    guncellendi: 'Gelir kaydı güncellendi.',
    kopyaBaslik: 'Gelir Kaydını Kopyala',
  },

  // G30 Faz 5/A Adım 2 — gelir listesi (gider `liste` İKİZİ). G99 — gelir
  // defterine de belge rozeti ve belge dosyası düğmesi geldi (belge kökü). K-A2:
  // gelirde belge türü ve numarası başından NOT NULL — "belgesiz eski satır"
  // sorunu (gider'in geriye-uyumluluk yükü) burada hiç OLUŞMAZ.
  gelirListe: {
    baslik: 'Diğer Gelir Kayıtları',
    bos: { baslik: 'Kayıtlı gelir bulunmuyor', aciklama: 'Sisteme henüz aidat dışı bir gelir girilmemiş.' },
    sil: 'Sil',
    silOnay: {
      baslik: 'Gelir kaydını sil',
      aciklama: (description: string) => `"${description}" gelir kaydı silinsin mi? Bu işlem geri alınamaz.`,
      onayla: 'Sil',
      basarili: 'Gelir kaydı silindi.',
    },
    // G99 — gider `liste` İKİZİ: eylem menüsü, süzgeç çubuğu, süzülmüş toplam,
    // süzgeçte-kayıt-yok durumu.
    eylemAria: (description: string) => `${description} kaydı için eylemler`,
    duzenle: 'Düzenle',
    kopyala: 'Kopyala',
    filtre: {
      grup: 'Grup',
      tumGruplar: 'Tüm gruplar',
      kalem: 'Kalem',
      tumKalemler: 'Tüm kalemler',
      arama: 'Ara',
      aramaYerTutucu: 'Açıklama, karşı taraf, belge no',
      temizle: 'Süzgeci temizle',
    },
    toplamEtiket: (count: number, tutar: string) => `${count} kayıt · ${tutar}`,
    bosFiltre: { baslik: 'Bu süzgeçle kayıt yok', aciklama: 'Süzgeci değiştirin ya da temizleyin.' },
  },

  // G99 — belge dosyası alanı (kayıt başına TEK kanıt belgesi; gider ve gelir
  // formlarında ortak).
  belge: {
    etiket: 'Belge dosyası',
    sec: 'Dosya seç',
    degistir: 'Değiştir',
    kaldir: 'Kaldır',
    geriAl: 'Geri al',
    goruntule: 'Belgeyi görüntüle',
    ipucu: 'PDF, JPG, PNG ya da WebP · en fazla 10 MB',
    yok: 'Dosya yok',
    kaldirildiNotu: 'Kaydedince mevcut dosya silinecek.',
    boyut: (mb: string) => `${mb} MB`,
  },

  // G99 — Kalemler paneli (`expense.manage`). Kalem ADLARI katalogdan gelir;
  // burada yalnız panelin ve kalem formunun kendi metinleri. `form.baslik` yeni
  // kalem oluşturma başlığıdır (kullanıcı kararı 2026-10-02: plan dosyasındaki
  // tek sözcüklü başlık yerine "Yeni" önekli iki sözcüklü biçim); düzenleme
  // başlığı ayrıdır (`duzenleBaslik`). `vazgec` kalem formunun listeye
  // dönüş düğmesidir.
  kalemler: {
    tetik: 'Kalemler',
    baslik: 'Gelir-Gider Kalemleri',
    aciklama:
      'Formlarda seçilecek kalemler. Sistem kalemleri silinmez; pasifleştirebilir ya da adını değiştirebilirsiniz.',
    sekme: { gider: 'Gider kalemleri', gelir: 'Gelir kalemleri' },
    yeni: 'Yeni kalem',
    duzenle: 'Düzenle',
    aktif: 'Aktif',
    aktifAria: (etiket: string) => `${etiket} kalemini aktif tut`,
    sistem: 'Sistem',
    thp: 'Hesap kodu',
    bos: 'Bu türde kalem yok.',
    form: {
      baslik: 'Yeni Kalem',
      duzenleBaslik: 'Kalemi Düzenle',
      alanlar: {
        grup: 'Grup',
        grupYerTutucu: 'Grup seçin',
        etiket: 'Kalem adı',
        aciklama: 'Açıklama',
        varsayilanBelgeTuru: 'Varsayılan belge türü',
        thpKodu: 'Tekdüzen hesap kodu',
      },
      kaydet: 'Kaydet',
      vazgec: 'Vazgeç',
      basarili: 'Kalem kaydedildi.',
      tavan: 'Okul başına en fazla 100 özel kalem eklenebilir.',
    },
  },

  // G99 — Excel defteri. `baslikSatirlari` sayfa başındaki üç satırı verir (okul,
  // dönem özeti, kampüs); dolu defter süzgeci varsa dördüncü satır, süzgeç özeti
  // dizesinin kendisidir, ön eksiz (K-G109-15). Kolon başlıkları ve TOPLAM satırı da
  // burada. G109 T17 — tetik, başarı ve hata metinleri ortak menüye
  // (UI_METIN.disaAktar) taşındı.
  excel: {
    tumKampusler: 'Tüm kampüsler',
    sayfa: { gelir: 'Gelir', gider: 'Gider' },
    kolonlar: {
      tarih: 'Tarih',
      kalem: 'Kalem',
      grup: 'Grup',
      thp: 'THP kodu',
      aciklama: 'Açıklama',
      karsiTaraf: 'Karşı taraf',
      odemeYontemi: 'Ödeme yöntemi',
      belgeTuru: 'Belge türü',
      belgeNo: 'Belge no',
      dosya: 'Dosya',
      tutar: 'Tutar (₺)',
    },
    dosyaVar: 'Var',
    dosyaYok: 'Yok',
    toplam: 'TOPLAM',
    baslikSatirlari: (okul: string, donem: string, kampus: string, suzgecOzeti = '') => [
      `Gelir-Gider Defteri — ${okul}`,
      `Dönem: ${donem}`,
      `Kampüs: ${kampus}`,
      ...(suzgecOzeti !== '' ? [suzgecOzeti] : []),
    ],
  },

  // G109 T17 — ortak "Dışa aktar" menüsünün Gelir-Gider defteri tanımı (features/finance/
  // disa-aktarim.ts). `kolonlar.tur` CSV ve PDF tablosunun ilk sütunudur (gelir ve gider tek
  // tabloda birleşir); `kolonlar.tutar` bu menü tablosunun (CSV + PDF) Tutar başlığıdır: ₺
  // işareti 'para' biçimli hücrede (PDF 1.250,50 ₺) olduğundan başlıkta yazılmaz (Koşu E
  // T17b). Excel defterinin kendi başlığı `excel.kolonlar.tutar` değişmez; diğer sütun
  // başlıkları da `excel.kolonlar`dan gelir. Excel öğesi mevcut iki sayfalı defteri indirir,
  // bu yüzden Excel dosyasında Tür sütunu yoktur. `filtre`: süzgeç özetinin etiketleridir
  // (K-G109-10/15). Özet, DOLU defter süzgeçlerini gelir ve gider için ayrı ayrı yazar: PDF
  // raporunun antet satırında dönemden sonra, Excel defterinin dördüncü başlık satırında
  // dönemsiz (dönem defterin kendi 'Dönem:' satırındadır); CSV tablo dışında satır taşımaz.
  // `grup` ve `kalem` listelerdeki süzgeç etiketleriyle (`liste.filtre`) aynı sözcüklerdir;
  // arama etiketi diğer raporlardaki gibi 'Arama'dır.
  disaAktar: {
    belgeAdi: 'Gelir-Gider Defteri',
    dosyaAdiGovdesi: 'gelir-gider-defteri',
    kolonlar: { tur: 'Tür', tutar: 'Tutar' },
    tur: { gelir: 'Gelir', gider: 'Gider' },
    ozet: { gelir: 'Gelir toplamı', gider: 'Gider toplamı', net: 'Net' },
    filtre: { gelir: 'Gelir süzgeci', gider: 'Gider süzgeci', grup: 'Grup', kalem: 'Kalem', arama: 'Arama' },
  },
} as const;

export function mapFinanceError(error: unknown): string {
  if (error instanceof Error) {
    if (error.message.includes('yetkisiz')) return FINANCE_METIN.hatalar.yetkisiz;
    if (error.message.includes('gecersiz_girdi')) return FINANCE_METIN.hatalar.gecersiz_girdi;
    if (error.message.includes('gecersiz_durum')) return FINANCE_METIN.hatalar.gecersiz_durum;
    if (error.message.includes('nesne_bulunamadi')) return FINANCE_METIN.hatalar.nesne_bulunamadi;
  }
  return FINANCE_METIN.hatalar.bilinmeyen;
}
