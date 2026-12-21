import { format } from 'date-fns';
import type { DocumentDurum, DocumentZorunluluk } from '@shared/documents';
import { maskeleTelefon } from '@shared/mask';
import { missingDocs, type DocumentBelgeHucresi, type DocumentMatrixRow } from './api';
// G45 Faz 2 Görev 8 — gecikme gün sayısı Görev 6'da TEK yere çıkarıldı
// (gecikme.ts başlık yorumu); bu dosya formülü YENİDEN YAZMAZ, yalnız okur.
import { gecikmeGunSayisi } from './gecikme';

// features/documents/messages.ts — §10.7: kullanıcıya görünen tüm metinler
// burada. G45 E13 — belge etiketleri (tam/kısa ad, açıklama) artık KODDA
// DEĞİL, document_catalog'tan (Görev 1-9) gelir; bu dosya bir daha ikinci ve
// çelişkili bir "belge X'in adı nedir" kaynağı TAŞIMAZ (eski DOCUMENT_META/
// belgeKisaEtiket/belgeAciklama KALDIRILDI — çağıranlar artık DocumentBelge-
// Hucresi.etiket/kisaEtiket/aciklama'yı DOĞRUDAN okur).
const HATA_GENEL = 'Bir şeyler ters gitti. Lütfen tekrar deneyin.';

// Durum/zorunluluk etiket haritaları — bunlar DB enum DEĞERLERİNİN (dört
// durum / üç zorunluluk seviyesi) Türkçe karşılığıdır, katalogdaki belge
// ADI/AÇIKLAMASI ile KARIŞTIRILMAZ: enum sabit kalır (CLAUDE.md "veritabanı
// enum değerlerini değiştirme"), yalnız gösterim etiketi burada.
export const BELGE_DURUM_ETIKETLERI: Record<DocumentDurum, string> = {
  bekleniyor: 'Bekleniyor',
  teslim_edildi: 'Teslim edildi',
  onaylandi: 'Onaylandı',
  duzeltme_istendi: 'Düzeltme istendi',
};

export const BELGE_DURUM_TONE: Record<DocumentDurum, 'neutral' | 'info' | 'success' | 'warning'> = {
  bekleniyor: 'neutral',
  teslim_edildi: 'info',
  onaylandi: 'success',
  duzeltme_istendi: 'warning',
};

export const BELGE_ZORUNLULUK_ETIKETLERI: Record<DocumentZorunluluk, string> = {
  zorunlu: 'Zorunlu',
  kosullu: 'Koşullu',
  istege_bagli: 'İsteğe bağlı',
};

export const DOCUMENTS_METIN = {
  sayfa: {
    baslik: 'Evrak',
    // G93-D-1 Görev A1 — /documents PageContainer description'ı.
    aciklama: 'Kayıt evraklarının teslim durumu ve eksik evrak yazıları.',
  },
  bos: {
    baslik: 'Henüz öğrenci kaydı yok',
    aciklama: 'Öğrenci ekledikçe evrak kontrol listesi burada listelenecek.',
  },
  hata: {
    baslik: 'Evrak bilgileri yüklenemedi',
    aciklama: 'Tekrar deneyin. Sorun sürerse uygulamayı kapatıp yeniden açın.',
    tekrarDene: 'Tekrar dene',
  },
  hatalar: {
    yetkisiz: 'Bu işlem için yetkiniz yok.',
    gecersiz_girdi: 'Girilen bilgileri kontrol edin.',
    nesne_bulunamadi: 'Dosya bulunamadı.',
    // G45 Görev 9 — sağlık verisi taşıyan belge türleri (aşı kartı/RAM
    // raporu) taranmış kopyası yüklenirken çocuğun health_data açık rızası
    // aranır; yoksa manage-child-documents EF'i bu kodu döner.
    rizaYok:
      'Bu belgenin taranmış kopyasını yükleyebilmek için önce velinin sağlık verisi açık rızası alınmalıdır.',
    // G45 Faz 2 Görev 4B — rıza VAR ama hukuki metnin güncel sürümüne ait
    // DEĞİL (bkz. manage-child-documents/index.ts:saglikRizasiDurumu).
    // rizaYok'tan AYRI: personelin eylemi farklı (ilk rıza isteği yerine
    // velinin güncel metni onaylaması istenir).
    rizaBayat:
      'Velinin sağlık verisi onayı güncel metne ait değil. Veli, güncel açık rıza metnini onaylamadan bu belgenin taraması yüklenemez.',
    // M4 inceleme düzeltmesi (final bütün-dal incelemesi) — mapDocumentsError
    // bu kodu eşlemiyordu; pasif belge türüne yazma ya da dosya_izinli=false
    // türe yükleme denemesi kullanıcıya "bilinmeyen hata" olarak düşüyordu.
    gecersizDurum: 'Bu belge türü şu anda kullanılamıyor. Okul ayarlarından belge türünün aktif olduğunu kontrol edin.',
    // G45 Faz 2 Görev 4 — acDocumentDosyasi'nin fırlattığı kod: satır yok
    // ya da satır var ama file_path hiç doldurulmamış (dosya yüklenmemiş).
    // ⚠ mapDocumentsError'a EKLENMEDİ — bkz. mapDocumentDosyasiError yorumu:
    // delete_document_catalog'un ÇIPLAK 'bulunamadi' exception'ı
    // (20260903160000_g45_katalog_rpc.sql:195) TIPATIP AYNI dizeyi üretir,
    // genel eşleyicide iki bağlam metinden AYIRT EDİLEMEZ (düzeltme turu 1,
    // Important #1).
    bulunamadi: 'Bu belgenin yüklenmiş bir dosyası yok.',
    bilinmeyen: HATA_GENEL,
  },

  ozet: {
    oranEtiket: 'GENEL EVRAK UYUM ORANI',
    oranSonEk: 'başarı',
    oranAciklama: 'Okul genelinde teslim alınan toplam evrak oranı',
    // G45 Faz 2 Görev 6 — ilerleme çubuğunun erişilebilir adı (IlerlemeCubugu
    // `etiket` prop'u ZORUNLU, `aria-label`'a gider).
    oranAriaEtiket: 'Evrak uyum oranı',
    tamEtiket: 'EKSİKSİZ EVRAKLI ÖĞRENCİ',
    tamAciklama: 'Tüm belgeleri teslim edilmiş',
    ofTotal: (total: number) => `/ ${total} öğrenci`,
    eksikEtiket: 'EKSİK EVRAKLI ÖĞRENCİ',
    eksikAciklama: 'En az 1 belgesi eksik olanlar',
    // G45 Faz 2 Görev 6 — dördüncü özet kartı (spec §6.1: "Geciken belge"). G59 C-3: kasa diğer üç kartla eşitlendi.
    gecikenEtiket: 'GECİKEN BELGE',
    gecikenAciklama: 'Son teslim tarihi geçmiş belgeler',
    araclarEtiket: 'HIZLI RAPORLAMA ARAÇLARI',
    araclarAciklama: 'Müfettiş denetimleri ve arşiv düzeni için evrak kontrol çıktıları.',
    yazdirButon: 'Raporu Yazdır',
    belgeAdi: 'Evrak Raporu',
    kopyalaButon: 'Metin Kopyala',
    kopyalandi: 'Rapor panoya kopyalandı.',
    kopyalanamadi: 'Metin kopyalanamadı. Lütfen tekrar deneyin.',
    excelButon: 'Excel İndir',
    excelHata: 'Excel dosyası indirilemedi. Lütfen tekrar deneyin.',
    // G45 Faz 3 Görev 12 (K-G45-11, E34) — özet şeridinin toplu tebligat
    // düğmesi. Matrise checkbox kolonu EKLENMEZ — seçim kümesi ekranda
    // FİLTRELENMİŞ ve EKSİK EVRAKI OLAN satırlardır (eksiklilerListesi İLE
    // AYNI tanım); sayı düğme etiketinin İÇİNDE gösterilir ("(N)" — modal.
    // eksikBaslik İLE AYNI biçim), tıklamadan ÖNCE görünür olsun diye.
    // G93-D-1 Görev A2 (jargon: personel yüzeyi "tebligat" → "eksik evrak yazısı").
    topluTebligatButon: (n: number) => `Filtrelenenlerin Tümüne Eksik Evrak Yazısı (${n})`,
    // Yazdırma sekmesi başlığı (belgeAdiylaYazdir) — modal.belgeAdi(isim)
    // TEKİL biçiminden AYRI: burada tek bir öğrenci adı YOK, N sayfa TEK
    // yazdırma oturumunda basılır.
    topluTebligatBelgeAdi: 'Toplu Veli Tebligatı',
  },

  excelRapor: {
    sayfaAdi: 'Eksik Evrak Raporu',
    kolonEksikSayisi: 'Eksik Belge Sayısı',
    kolonEksikListesi: 'Eksik Belgeler',
    // G45 Faz 2 Görev 6 (spec §6.1) — üç yeni kolon: durum, son tarih,
    // gecikme günü. Gecikme günü SAYISI features/documents/gecikme.ts'in
    // TEK kaynağından gelir (bu dosyada YENİDEN hesaplanmaz).
    kolonDurum: 'Belge Durumu',
    kolonSonTarih: 'En Yakın Son Tarih',
    kolonGecikmeGun: 'Gecikme (Gün)',
  },

  filtre: {
    aramaEtiket: 'Ara',
    aramaYerTutucu: 'Öğrenci adı veya veli ismiyle ara...',
    belgeEtiket: 'Eksik Belge',
    belgeTumu: 'Tüm Belgeler',
    belgeEksik: (kisaEtiket: string) => `${kisaEtiket} Eksik`,
    durumEtiket: 'Durum',
    durumTumu: 'Tüm Durumlar',
    durumTam: 'Eksiksiz Öğrenciler',
    durumEksik: 'Eksik Evraklılar',
    // G45 Faz 2 Görev 5 — sıralamayı ("gecikeni olan önce, sonra inceleme
    // bekleyen") filtre şeridinde de seçilebilir kılan iki yeni durum.
    durumGeciken: 'Yalnız gecikenler',
    durumInceleme: 'İnceleme bekleyenler',
    // K-G45-9 (kullanıcı kararı 2026-09-04) — kaybolan vardiya filtresinin
    // yerine gelen sınıf filtresi.
    sinifEtiket: 'Sınıf',
    sinifTumu: 'Tüm sınıflar',
  },

  filtreOzeti: {
    onEk: 'Filtreler:',
    yok: 'Filtre yok — tam liste',
    aramaEtiketUzun: 'Arama',
    // G45 Faz 3 Görev 12 inceleme düzeltmesi (Important #1, KVKK) — toplu
    // tebligatın communication_logs.target_summary'si (APPEND-ONLY, silinemez)
    // için arama TERİMİ (çoğunlukla bir çocuk/veli adı) YAZILMAZ; yalnız arama
    // aktif olduğu belirtilir. routes/documents/index.tsx:buildFiltreOzeti'nin
    // `aramaTerimiGizle` seçeneğiyle kullanılır — ekrandaki/basılı raporun
    // `aramaEtiketUzun` (terim DAHİL) biçimi DEĞİŞMEDİ, yalnız bu yeni yol.
    aramaUygulandi: 'Arama uygulandı',
  },

  tablo: {
    baslik: 'Evrak Kontrol Listesi',
    aciklama: 'Hücrelerdeki simgelere tıklayarak teslim durumunu anında değiştirebilirsiniz.',
    listelenen: (filtered: number, total: number) => `Listelenen: ${filtered} / ${total} Öğrenci`,
    // G59 Görev A2 (D1a) — birikimli liste alt şeridi.
    gosterilen: (gorunen: number, toplam: number) => `Gösterilen: ${gorunen} / ${toplam}`,
    dahaFazla: (n: number) => `${n} öğrenci daha göster`,
    kolonOgrenci: 'Öğrenci Bilgisi',
    kolonEylemler: 'Eylemler',
    // Düzeltme turu 1 (Minor #6) — panel artık yalnız yükleme DEĞİL, durum
    // rozeti + son tarih + teslim tarihi + düzeltme notu da gösteriyor
    // (evrak-satir-detay.tsx, Görev 7); eski "evrak yükleme panelini aç/kapat"
    // metni içeriği YANLIŞ anlatıyordu.
    genisletAc: (name: string) => `${name} için evrak ayrıntılarını aç`,
    genisletKapat: (name: string) => `${name} için evrak ayrıntılarını kapat`,
    tumuTamamTitle: 'Tüm Belgeleri Tamam',
    eksikSayisiTitle: (count: number) => `${count} Belgesi Eksik`,
    veliEtiketi: 'Veli:',
    // G45 Faz 2 Görev 7 — hücre ikili toggle'dan dört durumlu kontrole geçti;
    // eski `toggleTitle` (yalnız "teslim edildi/kaldır" ikiliği anlatıyordu)
    // ve `gerekliDegilTitle` (isim+belge parametreli nötr açıklama) bu ikisi
    // YERİNE geldi. Erişilebilir ad artık DURUMU da taşır (dört durum yalnız
    // renkle değil, ekran okuyucuya da simge+metinle ayırt edilir — spec §7
    // erişilebilirlik maddesi); `gecikmeGun` verilirse sona "— N gün gecikti"
    // eklenir (SQL'in `geciken` bayrağının TEK doğru kaynağı gecikme.ts'tir,
    // burada tarih YENİDEN yorumlanmaz).
    hucreEtiket: (isim: string, doc: string, durumEtiketi: string, gecikmeGun?: number | null) =>
      gecikmeGun != null
        ? `${isim} — ${doc} — ${durumEtiketi} — ${gecikmeGun} gün gecikti`
        : `${isim} — ${doc} — ${durumEtiketi}`,
    hucreMenuEtiket: (isim: string, doc: string) => `${isim} — ${doc} — menü`,
    // I2 inceleme düzeltmesi (final bütün-dal incelemesi) — `gerekli=false`
    // hücreler (örn. özel eğitimi olmayan çocukta RAM raporu) toggle BUTONU
    // DEĞİL, nötr/devre dışı bir hücre olarak çizilir (spec §6.1). G45 Faz 2
    // Görev 7 — spec §7 erişilebilirlik maddesi gereği bu artık isim/belge
    // parametreli bir aria-label DEĞİL, sabit bir sr-only metin (koşulsuz boş
    // hücre `aria-hidden` OLAMAZ).
    gerekliDegilSrOnly: 'Bu çocuk için istenmiyor',
    eksiksizRozet: 'Eksiksiz Klasör',
    // G93-D-1 Görev A2 (jargon istisnası, plan §A2 AÇIKÇA) — "Tebliğ Hazırla"
    // → "Eksik Evrak Yazısı" (düğme etiketi bu koşuda BİLEREK değişir).
    tebligHazirla: 'Eksik Evrak Yazısı',
    // Düzeltme turu 1 (Minor #6) — panelin gerçek içeriğini anlatan başlık
    // ("Yükle" → "Ayrıntıları"); metin gövdesi evrak-satir-detay.tsx'te AYNEN
    // kullanılır, ikinci bir kopya YOK.
    yuklemePaneliBasligi: (name: string) => `${name} — Evrak Ayrıntıları`,
    kayitBulunamadi: 'Arama kriterlerine uyan kayıtlı öğrenci bulunamadı.',
  },

  yukleme: {
    yukleButon: 'Yükle',
    degistirButon: 'Değiştir',
    yukleniyor: 'Yükleniyor…',
    dosyaYuklu: 'Dosya yüklü',
    basarili: 'Dosya yüklendi.',
    // G45 Faz 2 Görev 7 — satır detayının "Görüntüle" düğmesi (Görev 4'ün
    // acDocumentDosyasi'ı) hem burada hem hücre menüsünde (hucreMenu) AYNI
    // etiketi kullanır — tek kaynak, iki tüketici.
    goruntule: 'Görüntüle',
    // `dosyaIzinli=false` belgede yükleme widget'ı YERİNE gösterilen tek
    // satırlık açıklama (spec §7 Adım 5) — widget bileşeni bu durumda HİÇ
    // render edilmez (bkz. evrak-satir-detay.tsx).
    dosyaIzinliDegil: 'Bu belge için tarama yüklenemiyor.',
  },

  // G45 Faz 2 Görev 7 — hücre menüsü (evrak-hucre-menu.tsx): Onayla / Düzeltme
  // iste / Dosya Görüntüle eylemleri. Düzeltme gerekçesi doğrulama mesajı
  // KODA GÖMÜLMEZ — @shared/documents:belgeDurumSchema'nın `refine` mesajı
  // TEK kaynaktır (istemci ile sunucu AYNI dizeyi kullanır); bu yüzden burada
  // ayrı bir "gerekçe zorunlu" metni YOK.
  hucreMenu: {
    onayla: 'Onayla',
    // Düzeltme turu 1 — kontrolör kararı: onaylandi'dan geri dönüşün TEK
    // bilinçli yolu (hücreye tıklama artık onaylı belgede ETKİSİZ — yanlış
    // tıklamayla sessiz onay kaybı ENGELLENDİ). Yalnız durum==='onaylandi'
    // iken menüde GÖRÜNÜR.
    onayiKaldir: 'Onayı kaldır',
    duzeltmeIste: 'Düzeltme iste',
    duzeltmeBaslik: 'Düzeltme gerekçesi',
    notYerTutucu: 'Neyin düzeltilmesi gerektiğini yazın…',
    // G45 Faz 3 Görev 2 (K-G45-12) — KVKK sınırı: not evrak kaydında saklanır.
    // Textarea'nın yardım metni olarak gösterilir, nota gereksiz kişisel veri
    // yazılmasını önler.
    duzeltmeNotuUyari: 'Bu not evrak kaydında saklanır — gereksiz kişisel veri yazmayın.',
    gonder: 'Gönder',
    vazgec: 'Vazgeç',
  },

  // G46 Dalga D — hücre menüsü ve çocuk evrak kartındaki "Formu hazırla"
  // eylemi (KayitFormuModal'ı rotada açar; bu bileşenler modalı KENDİLERİ
  // mount ETMEZ — bkz. features/registration-forms/components/kayit-formu-modal.tsx).
  kayitFormu: {
    formuHazirla: 'Formu hazırla',
  },

  // G45 Faz 2 Görev 7 — satır genişletmesinin belge kartları (evrak-satir-
  // detay.tsx). Tarihler formatEvrakTarihi ile (aynı dosyanın TEK biçimleme
  // fonksiyonu) zaten Türkçe (dd.MM.yyyy) biçimlenmiş dize olarak gelir.
  satirDetay: {
    sonTarihEtiket: (tarih: string) => `Son tarih: ${tarih}`,
    teslimTarihiEtiket: (tarih: string) => `Teslim tarihi: ${tarih}`,
    sonTarihYok: 'Son tarih belirtilmemiş',
  },

  // G45 Faz 2 Görev 10 — çocuk detayının "Evraklar" sekmesi (cocuk-evrak-
  // karti.tsx) + Genel sekmesindeki tek satırlık eksik-belge rozeti. Bu
  // sekme OKUMA yüzeyidir (Kural 1 — yazma /documents'ta kalır); belge
  // satırının kalan alanları (kısa etiket/durum rozeti/son tarih/teslim
  // tarihi/düzeltme notu/Görüntüle) satirDetay ve yukleme.goruntule İLE
  // AYNI paylaşılan anahtarları tüketir — burada İKİNCİ bir kopya YOK.
  // `sekmeBasligi` çocuk detayının TabsTrigger'ı içindir: tab etiketi
  // normalde CHILDREN_METIN.detay.sekmeler'den gelir (diğer beş sekmenin
  // İZLEDİĞİ kalıp) ama bu görevin KAPSAMI features/children/messages.ts'i
  // İÇERMEZ (brief dosya listesi yalnız documents/messages.ts) — CLAUDE.md'nin
  // "hiçbir metin koda gömülmez" kuralını bozmadan, etiket bilinçli olarak
  // BURADA (documents feature'ının kendi metin kaynağında) tutulur.
  cocuk: {
    sekmeBasligi: 'Evraklar',
    bos: {
      baslik: 'Evrak bilgisi bulunamadı',
      aciklama: 'Bu öğrenci için evrak kaydı bulunamadı.',
    },
    ilerlemeAriaEtiket: 'Evrak tamamlanma oranı',
    ilerlemeMetni: (tamam: number, gerekli: number) => `${tamam} / ${gerekli} belge tamam`,
    // Eksiksiz evrak dosyasının mühür rozeti (MuhurRozet, `animate-muhur-bas`).
    muhurMetni: 'Evrak Dosyası Tamam',
    // Genel sekmesindeki tek satırlık hatırlatma rozeti.
    eksikRozet: (n: number) => `${n} belge eksik`,
  },

  // G89-D — sunucu tarafında `document-pdf` EF'inin ürettiği PDF'lerin listesi
  // (`generated_documents`, G89-C).
  uretilen: {
    baslik: 'Üretilen Belgeler',
    bos: {
      baslik: 'Henüz üretilen belge yok',
      aciklama: 'Bu öğrenci için henüz PDF belge üretilmedi.',
    },
    hata: {
      baslik: 'Belgeler yüklenemedi',
      aciklama: 'Üretilen belgeler alınamadı. Lütfen tekrar deneyin.',
      tekrarDene: 'Tekrar dene',
    },
    indir: 'İndir',
    indirAria: (etiket: string) => `${etiket} belgesini indir`,
    boyut: (kb: number) => `${kb} KB`,
  },

  modal: {
    // G93-D-1 Görev A2 (jargon: personel yüzeyi "tebligat" → "eksik evrak
    // yazısı"; belge gövdesi/hukuki metin (buildTebligatMetni) HARİÇ).
    baslik: 'Eksik Evrak Yazısı',
    ogrenciEtiketi: (name: string) => `Öğrenci: ${name}`,
    veliAdEtiket: 'Veli Adı Soyadı',
    veliTelEtiket: 'İletişim Telefonu',
    belirtilmemis: 'Belirtilmemiş',
    eksikBaslik: (count: number) => `Eksik Olan Resmi Belgeler (${count} Adet)`,
    taslakEtiket: 'Eksik Evrak Yazısı Taslağı (Hazır Metin)',
    // G45 Faz 2 Görev 8 — eksik belge satırına eklenen son tarih cümlesi.
    // Son tarihi OLMAYAN belgede bu cümle HİÇ ÜRETİLMEZ (bkz. buildTebligatMetni
    // aşağıda) — burada boş parantez/"belirtilmemiş" YOK, çağıran zaten
    // sonTarih varlığını kontrol eder. `gecikmeGun` yalnız SQL'in `geciken`
    // bayrağı true'yken geçirilir (tablo.hucreEtiket İLE AYNI "N gün gecikti"
    // kalıbı — tutarlılık).
    sonTeslimTarihiEtiketi: (tarih: string, gecikmeGun?: number | null) =>
      gecikmeGun != null ? `son teslim tarihi: ${tarih} (${gecikmeGun} gün gecikti)` : `son teslim tarihi: ${tarih}`,
    yazdirButon: 'Yazdır / PDF',
    belgeAdi: (isim: string) => `Veli Tebligatı — ${isim}`,
    kopyalaButon: 'Taslağı Kopyala',
    kopyalandi: 'Taslak panoya kopyalandı.',
    kopyalanamadi: 'Metin kopyalanamadı. Lütfen tekrar deneyin.',
    logHata: 'İşlem kaydı tutulamadı (kopyalama/yazdırma tamamlandı).',
    kapat: 'Vazgeç',
  },

  raporYazdir: {
    baslik: 'Kayıt Belgeleri Denetim ve Eksik Evrak Raporu',
    tarihEtiketi: (tarih: string) => `Oluşturulma Tarihi: ${tarih}`,
    oranEtiketi: (oran: number) => `Okul Genel Evrak Uyum Oranı: %${oran}`,
    toplamEtiketi: (count: number) => `Toplam Eksik Belgeli Öğrenci: ${count}`,
    thSira: 'Sıra',
    thAd: 'Öğrenci Adı Soyadı',
    thVeli: 'Veli Adı Soyadı',
    thTel: 'Telefon',
    thEksik: 'Eksik Olan Resmi Belgeler',
    tumuTamam: 'Tüm öğrencilerin evrakları %100 oranında tamamlanmıştır. Tebrik ederiz!',
    altBilgi: (orgAdi: string) => `${orgAdi} Müdürlüğü`,
    altBilgiNot: '* Bu rapor idari denetim mekanizması için sistem tarafından otomatik üretilmiştir.',
    belirtilmemis: 'Belirtilmemiş',
  },

  // G45 Faz 2 Görev 6 — Excel "durum" kolonunun etiket kaynağı.
  // BİLİNÇLİ OLARAK yukarıdaki BELGE_DURUM_ETIKETLERI'nin BİREBİR AYNISI
  // (dört durumun Türkçe karşılığı) — DEĞERLERİ ikinci kez YAZMAK yerine aynı
  // objeye işaret eder (dosyanın kendi CLAUDE.md kuralı: "kullanıcıya
  // gösterilecek etiketi ayrı bir eşleme üzerinden üret" — TEK eşleme, iki ad).
  durumEtiketi: BELGE_DURUM_ETIKETLERI,
} as const;

export function formatEvrakTarihi(date: Date = new Date()): string {
  return format(date, 'dd.MM.yyyy');
}

// G45 Faz 3 Görev 5 — veli sayfasının kısa (yılsız) tarih biçimi ("15 Eylül").
// `formatEvrakTarihi` (dd.MM.yyyy) İLE KARIŞTIRILMAZ: BelgeKarti kendi iç
// "Son tarih: dd.MM.yyyy" satırını hâlâ o fonksiyonla basar (Görev 4
// sözleşmesi, değiştirilmedi) — bu fonksiyon SADECE veli-evrak-listesi.tsx'in
// EK, insan-dostu cümlesi ("15 Eylül'e kadar") içindir. Ham `toLocaleDateString`
// YASAK (turkce-yerel-guard.test.ts) — gecikme.ts:istanbulBugun İLE AYNI
// `Intl.DateTimeFormat(...).formatToParts(...)` kalıbı, bekçinin MUAF tuttuğu
// tek yol.
export function formatEvrakTarihiKisa(date: Date): string {
  const parts = new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'long' }).formatToParts(date);
  const gun = parts.find((p) => p.type === 'day')?.value ?? '';
  const ay = parts.find((p) => p.type === 'month')?.value ?? '';
  return `${gun} ${ay}`;
}

// save_document_catalog/set_child_document'ın fırlattığı düz Error(kod)
// literalleri — health/messages.ts:mapHealthError İLE AYNI "includes" kalıbı.
export function mapDocumentsError(error: unknown): string {
  if (error instanceof Error) {
    if (error.message.includes('riza_yok')) return DOCUMENTS_METIN.hatalar.rizaYok;
    // G45 Faz 2 Görev 4B — 'riza_bayat' KONTROLÜ 'riza_yok'un HEMEN ardından:
    // ikisi de düz-metin includes ile ayrıştırılır, 'riza_bayat' 'riza_yok'un
    // ALT DİZESİ DEĞİLDİR (aksi yönde de değil) — sıra davranışı ETKİLEMEZ,
    // yalnız okunabilirlik için rıza kodları bir arada tutulur.
    if (error.message.includes('riza_bayat')) return DOCUMENTS_METIN.hatalar.rizaBayat;
    if (error.message.includes('yetkisiz')) return DOCUMENTS_METIN.hatalar.yetkisiz;
    if (error.message.includes('gecersiz_girdi')) return DOCUMENTS_METIN.hatalar.gecersiz_girdi;
    if (error.message.includes('gecersiz_durum')) return DOCUMENTS_METIN.hatalar.gecersizDurum;
    if (error.message.includes('nesne_bulunamadi')) return DOCUMENTS_METIN.hatalar.nesne_bulunamadi;
  }
  return DOCUMENTS_METIN.hatalar.bilinmeyen;
}

// acDocumentDosyasi (G45 Faz 2 Görev 4) — dosya görüntüleme hata eşleyicisi.
// mapDocumentsError'IN İÇİNE BİLEREK EKLENMEDİ: delete_document_catalog'un
// ÇIPLAK `raise exception 'bulunamadi'`'ı
// (20260903160000_g45_katalog_rpc.sql:195) `deleteDocumentCatalog` (api.ts) tarafından AYNEN yukarı taşınıyor ve
// acDocumentDosyasi'nin fırlattığı Error('bulunamadi') İLE TIPATIP AYNI
// dizeyi üretiyor — genel eşleyicide `includes('bulunamadi')` (ya da `===`)
// ile ayrıştırmak MÜMKÜN DEĞİL, ikisi de literal olarak eşit (düzeltme turu
// 1, Important #1 inceleme bulgusu). Çözüm: iki bağlam AYRI fonksiyona
// bağlanır — bu fonksiyon YALNIZ dosya görüntüleme çağıranları (Görev 7/10)
// içindir, mapDocumentsError katalog/diğer RPC'lerin (setChildDocument,
// saveDocumentCatalog, deleteDocumentCatalog…) genel eşleyicisi olarak
// DEĞİŞMEDEN kalır (delete_document_catalog'un 'bulunamadi'si oraya HÂLÂ
// düşerse `bilinmeyen` genel mesajını görür — Görev 4 ÖNCESİNDEKİ davranışla
// AYNI, regresyon YOK).
export function mapDocumentDosyasiError(error: unknown): string {
  if (error instanceof Error && error.message === 'bulunamadi') return DOCUMENTS_METIN.hatalar.bulunamadi;
  return mapDocumentsError(error);
}

// ════════════════════════════════════════════════════════════════════
// Resmi tebligat yazısı — generateOfficialLetter (4ff0a4c CompliancePanel.tsx
// :278-302; eski uygulama, silindi) temel alınır. Kısa mesaj şablonu BİLİNÇLİ OLARAK BURAYA TAŞINMADI — D2
// sahte-gönderim yasağı: penceredeki kanal satırı Y3-5b'de tümüyle kalktı.
//
// G45 E13 — "grup" (sabah/öğle) referansı KALDIRILDI: get_document_
// compliance dönüşü artık shift TAŞIMAZ (Görev 4 sözleşmesi, roster katalog-
// kesişimli kuruldu); eski `${grup} grubunda kayıtlı` cümlesi metinden
// çıkarıldı, geri kalan mevzuat atfı AYNEN kalır.
// ════════════════════════════════════════════════════════════════════

/** UUID'nin tire'siz son 6 hanesi, büyük harf — official-letter'ın `sonAlti`sıyla aynı mantık, bilinçli olarak yerel bir kopya. */
function tebligatSonAlti(childId: string): string {
  return childId.replace(/-/g, '').slice(-6).toUpperCase();
}

// G45 Faz 2 Görev 8 — tebligat metnindeki her eksik belge satırı artık son
// teslim tarihini ve (SQL'in `geciken=true` işaretlediği belgelerde) gecikme
// gün sayısını taşır. Son tarihi OLMAYAN belgede tarih cümlesi HİÇ YAZILMAZ
// (spec: boş parantez/"belirtilmemiş" YOK — cümle kısalır).
//
// `Z` (UTC gece yarısı) kasıtlı olarak KULLANILMAZ: `formatEvrakTarihi`
// date-fns/format ile YEREL saate göre basar, `Z`'li bir kurucu negatif
// ofsetli istemcide bir gün ERKEN gösterirdi (Görev 7'nin dersi — AYNI kalıp
// belge-karti.tsx BelgeKarti'nin sonTarih/teslimTarihi kurucularında ve
// official-letter/components/resmi-yazi-modal.tsx'in dogumTarihi/kayitTarihi alanlarında). Gün sayısı ise FARK hesabıdır — orada `Z` DOĞRUDUR ve
// gecikmeGunSayisi(d.sonTarih) zaten kendi `Z`'sini gecikme.ts içinde taşır;
// burada formül YENİDEN YAZILMAZ, yalnız tüketilir.
function eksikSatiri(d: DocumentBelgeHucresi): string {
  let satir = `   - ${d.etiket}`;
  if (d.aciklama) satir += ` (${d.aciklama})`;
  if (d.sonTarih) {
    const tarihStr = formatEvrakTarihi(new Date(`${d.sonTarih}T00:00:00`));
    const gecikmeGun = d.geciken ? gecikmeGunSayisi(d.sonTarih) : null;
    satir += ` — ${DOCUMENTS_METIN.modal.sonTeslimTarihiEtiketi(tarihStr, gecikmeGun)}`;
  }
  return satir;
}

export function buildTebligatMetni(
  orgAdi: string,
  veliAdi: string,
  ogrenciAdi: string,
  eksikler: DocumentBelgeHucresi[],
  childId: string,
): string {
  const yil = new Date().getFullYear();
  const tarih = formatEvrakTarihi();
  const eksikListesi = eksikler.map(eksikSatiri).join('\n');

  return `Sayı : EVR-${tebligatSonAlti(childId)}-${yil}
Konu : Eksik Kayıt Evraklarının Tamamlanması Hk.
Tarih: ${tarih}

Sayın ${veliAdi},

${orgAdi} bünyesinde 2026-2027 Eğitim-Öğretim yılı ön kayıt işlemleri tamamlanan ${ogrenciAdi} isimli öğrencimizin dosyası Millî Eğitim Bakanlığı Okul Öncesi Eğitim Kurumları Yönetmeliği çerçevesinde idari denetime tabi tutulmuştur.

Yapılan inceleme neticesinde, öğrencimizin resmi okul kayıt dosyasında aşağıda belirtilen zorunlu belgelerin eksik olduğu tespit edilmiştir:

${eksikListesi}

Söz konusu eksik evrakların, eğitim planlamalarının sağlıklı bir şekilde yürütülebilmesi, acil durum protokollerinin işletilebilmesi ve resmî kayıt sistemlerine doğru verilerin işlenebilmesi adına tebliğ tarihinden itibaren en geç 10 (on) iş günü içerisinde eksiksiz olarak okul idaremize elden teslim edilmesi gerekmektedir.

Bilgilerinizi ve gereğini önemle rica eder, sağlıklı bir eğitim yılı dileriz.

${orgAdi}
Okul Müdürlüğü`;
}

// handleCopyBulkReport (4ff0a4c :311-327, eski uygulama, silindi) İLE AYNI düz-metin toplu rapor —
// yalnız eksik evraklı öğrenciler listelenir. G19 Görev 9 (B5) — `rows`
// çağıranın (evrak-ozet.tsx) geçtiği FİLTRELENMİŞ küme + `filtreOzeti`
// parametresi (null → filtre yok) çıktının üst bilgisine ekstra bir satır
// olarak yazılır. G45 E13 — "Grup" sütunu KALDIRILDI (veri kaynağı yok).
export function buildTopluRaporMetni(
  rows: DocumentMatrixRow[],
  orgAdi: string,
  oran: number,
  filtreOzeti: string | null,
): string {
  let rapor = `=== ${orgAdi.toLocaleUpperCase('tr-TR')} EKSİK EVRAK TEBLİĞ RAPORU ===\n`;
  rapor += `Tarih: ${formatEvrakTarihi()}\n`;
  rapor += `${filtreOzeti ?? DOCUMENTS_METIN.filtreOzeti.yok}\n`;
  rapor += `Okul Geneli Evrak Teslimat Başarı Oranı: %${oran}\n\n`;

  let sira = 1;
  for (const row of rows) {
    const eksikler = missingDocs(row);
    if (eksikler.length === 0) continue;
    rapor += `${sira}. ${row.ad} ${row.soyad} - Veli: ${row.guardianName ?? DOCUMENTS_METIN.raporYazdir.belirtilmemis} (${row.guardianPhone ? maskeleTelefon(row.guardianPhone) : DOCUMENTS_METIN.raporYazdir.belirtilmemis})\n`;
    rapor += `   Eksik Evraklar: ${eksikler.map((d) => d.etiket).join(', ')}\n\n`;
    sira++;
  }

  return rapor;
}
