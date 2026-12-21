// features/children/messages.ts
// §10.7: kullanıcıya görünen tüm metinler burada, JSX'e gömülmez.
// /children (Görev 5), çocuk formu (Görev 6/7), /children/:childId detayı
// (Görev 8) ve sınıf detayındaki "Sınıfın Çocukları" bölümünün (Görev 9)
// tükettiği sözlük — bu görevde (Görev 4) ekranlar YOK, CLASSES_METIN/
// STAFF_METIN'in Görev 4'te ekransız üretilmesiyle AYNI kalıp.
// G68 Dalga F1 — yaprak kuralı: `@shared` DEĞER importu yalnız
// `*-sabitler` modüllerinden (zod zinciri ithal edilmez).
import { format } from 'date-fns';
import type { BadgeTone } from '../../components/ui/badge';
import type { ChildStatus } from '@shared/children-sabitler';
import { CHILD_PHOTO_MAX_BYTES } from '@shared/children-sabitler';
import { IMPORT_DOSYA_SATIR_TAVAN, IMPORT_DOSYA_TAVAN_BYTE } from '@shared/children-import-sabitler';
import type { ImportAlan, ImportGender, ImportRelation, IceAktarHataKodu, ImportSatirKodu } from '@shared/children-import-sabitler';

export const CHILDREN_METIN = {
  liste: {
    baslik: 'Öğrenciler',
    // G93-D-1 Görev A1 — /children PageContainer description'ı (Dalga E'de
    // bağlanır; bu koşuda route dosyasına DOKUNULMAZ).
    aciklama: 'Kayıtlı öğrenciler; ad, sınıf ve duruma göre süzülebilir.',
    yeniCocuk: 'Öğrenci Ekle',
    filtre: {
      arama: 'Ad soyad ara',
      sinif: 'Sınıf',
      sinifTumu: 'Tüm sınıflar',
      durum: 'Durum',
      durumTumu: 'Tüm durumlar',
    },
    kolonlar: {
      foto: 'Fotoğraf',
      adSoyad: 'Ad Soyad',
      yas: 'Yaş',
      sinif: 'Sınıf',
      birincilVeli: 'Birincil Veli',
      durum: 'Durum',
      // Görev 8 (§11.1 #36, ConsentBadge devri) — foto-rıza kolonu
      // (`children.photo_consent` hızlı-erişim kopyası → ConsentBadge).
      fotoRizasi: 'Fotoğraf Rızası',
      // G20 Faz 5A — yalnız "Tüm kampüsler" + 2+ kampüste görünür.
      kampus: 'Kampüs',
    },
    sinifYok: 'Sınıf yok',
    veliYok: 'Veli yok',
    // Dalga 3 Görev 1 — alerjiEtiketi (liste satırındaki uyarı ikonu) BURADAN
    // KALDIRILDI: children.allergies child_health_profiles'a göçtü, ChildRow
    // artık bu alanı TAŞIMIYOR (bkz. routes/children/index.tsx).
    dahaFazlaYukle: 'Daha Fazla Yükle',
    bos: {
      baslik: 'Henüz öğrenci kaydı yok',
      aciklama: 'İlk öğrenci eklendiğinde liste burada görünür.',
      eylem: 'Öğrenci Ekle',
    },
    // G109 K-G109-12: arama ya da süzgeç sonucu boşken gösterilen boş durum (kayıt var, hiçbiri eşleşmedi).
    bosSuzgec: {
      baslik: 'Aramaya uyan öğrenci yok',
      aciklama: 'Arama ya da süzgeçleri değiştirin.',
      eylem: 'Süzgeci temizle',
    },
    // G22 Faz 5 — "Acil Durum Listesi" yazdırma aracı (routes/children/
    // index.tsx, mevcut araç çubuğu/sınıf filtresine duyarlı, sağlık verisi
    // İÇERMEZ — yalnız çocuk/sınıf/acil kişi/telefon).
    acilListesi: {
      buton: 'Acil Durum Listesi (yazdır)',
      // G22 Faz 5 MINOR 4'ün görünür "boş liste" açıklaması G109'da kaldırıldı: neden artık menü tetiğinin title'ında (UI_METIN.disaAktar.bos).
      // G22 Faz 5 fix turu 1 (Opus incelemesi MINOR 4) — yazdırma sorgusu
      // (artık tıklamayla tetiklenen, "boş liste" hint'inden AYRI bir durum)
      // hata verirse gösterilir; ne olduğunu söyler, tekrar deneme yolu
      // AÇIKÇA menüden yeniden dene (menü öğesi hiçbir zaman hata yüzünden
      // kilitli KALMAZ).
      hataMesaji: 'Acil durum listesi hazırlanamadı. "Dışa aktar" menüsünden yeniden deneyin.',
      baslik: 'Acil Durum İletişim Listesi',
      kolonlar: {
        ogrenci: 'Öğrenci',
        sinif: 'Sınıf',
        kisi: 'Acil Durum Kişisi',
        telefon: 'Telefon',
      },
      kisiYok: 'Acil durum kişisi kaydı yok',
    },
  },
  // G109 T8 — "Dışa aktar" menüsünün (Excel / CSV / PDF raporu) öğrenci listesi tanımı
  // (features/children/disa-aktarim.ts tüketir). `kolonlar` anahtar sırası sütun sırasıdır.
  // Veli telefonu ve e-postası BİLEREK yok (kişisel veri sınırı): veli adı yeter, iletişim
  // bilgisi listeden dışarı çıkmaz.
  disaAktar: {
    belgeAdi: 'Öğrenci Listesi',
    dosyaAdiGovdesi: 'ogrenci-listesi',
    kolonlar: {
      adSoyad: 'Ad Soyad',
      dogumTarihi: 'Doğum Tarihi',
      yas: 'Yaş',
      sinif: 'Sınıf',
      birincilVeli: 'Birincil Veli',
      durum: 'Durum',
      fotoRizasi: 'Fotoğraf Rızası',
      kampus: 'Kampüs',
    },
    evet: 'Evet',
    hayir: 'Hayır',
    filtre: {
      arama: 'Arama',
      sinif: 'Sınıf',
      durum: 'Durum',
      kampus: 'Kampüs',
    },
    ozet: {
      toplam: 'Toplam öğrenci',
    },
  },
  form: {
    baslikYeni: 'Öğrenci Ekle',
    baslikDuzenle: 'Öğrenciyi Düzenle',
    bolumler: {
      temel: 'Temel Bilgiler',
      // Dalga 3 Görev 3 — "KVKK Onayları" kartı: mevcut photoConsent
      // checkbox'ı + YENİ health_data rıza checkbox'ı (HealthConsentCheckbox,
      // iki rıza kalemi — hukuki metinler `legal_texts` tablosunda,
      // `/settings/kayit/kvkk`'dan yönetilir) + PhotoSection AYNI kartta.
      // Eskiden bu kart CHILDREN_METIN.foto.baslik ("Fotoğraf") başlığını
      // taşıyordu — o anahtar routes/children/detail.tsx'in SALT foto
      // bölümünde (rıza checkbox'sız) HÂLÂ kullanıldığından buraya AYRI bir
      // başlık eklendi (iki farklı bağlamda aynı metni ZORLAMAMAK için).
      kvkk: 'KVKK Onayları',
      veliler: 'Veliler',
    },
    alanlar: {
      firstName: { etiket: 'Ad' },
      lastName: { etiket: 'Soyad' },
      birthDate: { etiket: 'Doğum Tarihi' },
      gender: { etiket: 'Cinsiyet' },
      classId: { etiket: 'Sınıf' },
      status: { etiket: 'Durum' },
      photoConsent: { etiket: 'Fotoğraf çekimi ve paylaşımı için veli onayı (KVKK)' },
    },
    cinsiyetSecenekleri: {
      female: 'Kız',
      male: 'Erkek',
      unspecified: 'Belirtilmemiş',
    },
    // Dalga 3 Görev 1 — kanGrubuSecenekleri (Select seçenekleri) BURADAN
    // KALDIRILDI: bloodType artık childFormSchema'da yok (children.blood_type
    // child_health_profiles'a göçtü). @shared/health'in saglikProfiliSchema'sı
    // artık kan grubunu serbest metin olarak tutuyor (G2/G3 kendi Select'ini
    // kuracaksa @shared/health'ten YENİDEN türetir, burada TEKRARLANMAZ).
    kapasiteUyarisi: 'Kapasite aşıldı — yine de ekleyebilirsiniz.',
    kaydet: 'Kaydet',
    basariliOlustur: 'Öğrenci kaydı oluşturuldu.',
    basariliGuncelle: 'Öğrenci kaydı güncellendi.',
    // G45 Faz 3 Görev 3 (K-G45-13) — özel eğitim işareti Switch'inin metinleri
    // (child-form.tsx'in "KVKK Onayları" kartında, photoConsent satırının
    // altında; Düzeltme turu 1'de bağlandı).
    ozelEgitimEtiket: 'Özel eğitim ihtiyacı var',
    ozelEgitimAciklama: 'İşaretlenirse RAM raporu zorunlu belgeler arasına eklenir.',
    ozelEgitimRizaGerekli: 'Bu alanı işaretlemek için velinin sağlık verisi onayı gerekir.',
    // Düzeltme turu 2 Minor #5 (kontrolör bulgusu) — create modunda switch
    // HER ZAMAN disabled'dır ama `ozelEgitimRizaGerekli` sebebi YANLIŞ
    // gösterirdi ("velinin onayı gerekir" diyor, ama onay eklenip switch
    // AÇILAMAZ — gerçek sebep çocuğun henüz kayıtlı OLMAMASI: consents.
    // subject_id henüz atanmamış bir children.id'ye bağlı olamaz). Ayrı metin.
    ozelEgitimYeniKayit: 'Çocuk kaydedildikten sonra işaretlenebilir.',
  },
  veliler: {
    baslik: 'Veliler',
    alanlar: {
      fullName: { etiket: 'Ad Soyad' },
      phone: { etiket: 'Telefon' },
      email: { etiket: 'E-posta' },
      relation: { etiket: 'Yakınlık' },
      // G22 Faz 4 — vasi/veli mevzuat alanlarının etiketleri (Faz 5 formu
      // BUNLARI tüketecek; şimdiden hazır — task-4-brief §5).
      isLegalRepresentative: { etiket: 'Yasal Temsilci' },
      receivesNotifications: { etiket: 'Bildirim Alır' },
      emergencyPriority: { etiket: 'Acil Durum Sırası' },
      address: { etiket: 'Adres' },
      // Formdaki Not alanının ALTINDA notu kimin gördüğü AÇIKÇA söylenir.
      // Uygulamaya yalnız kurucu ve yönetici girer; notu veliler görmez —
      // veli portalı Y4-9a'da kalktı.
      notes: {
        etiket: 'Not',
        aciklama: 'Bu not yalnızca okul kayıtlarında görünür.',
      },
      courtDecisionDate: { etiket: 'Mahkeme Kararı Tarihi' },
      courtDecisionNo: { etiket: 'Mahkeme Karar No' },
      courtName: { etiket: 'Mahkeme Adı' },
    },
    birincil: 'Birincil Veli',
    teslimAlabilir: 'Teslim Alabilir',
    acilKisi: 'Acil Durum Kişisi',
    // G22 Faz 5 — VeliRozet kümesine eklenen kimlik etiketi (§9.4: birincil/
    // teslimAlabilir/acilKisi İLE AYNI accent-pill kalıbı, semantic Badge
    // DEĞİL — "Yasal Temsilci" bir DURUM değil bir kimliktir). Metin
    // alanlar.isLegalRepresentative.etiket İLE AYNI kelime, ama §10.7'nin
    // "ekran kendi metnini taşır" ilkesine uyarak (birincil/teslimAlabilir/
    // acilKisi'nin AYNI üst-seviye deseni) ayrı bir anahtarda tutulur.
    yasalTemsilci: 'Yasal Temsilci',
    veliEkle: 'Veli Ekle',
    veliKaldir: 'Kaldır',
    tekillestirmeBilgisi:
      'Girilen telefon numarasıyla kayıtlı bir veli zaten varsa, yeni kayıt açmak yerine o veliyi kullanırız.',
    // G22 Faz 4 — vasi kartında mahkeme kararı belgesi henüz yüklenmediğinde
    // gösterilecek rozet metni (Faz 5, guardian_court_orders.document_path
    // null iken) — childFormSchema'nın kendi (zod, hardcoded Türkçe) mahkeme-
    // üçlüsü eksik mesajlarından AYRI: bu, FORM DOĞRULAMA hatası DEĞİL,
    // KAYDEDİLMİŞ bir vasi satırında belge durumunu gösteren bir rozet.
    mahkemeKarariEksik: 'Mahkeme kararı eksik',
    // G22 Faz 5 — form fieldset'i: relation==='vasi' seçilince görünen
    // mahkeme kararı bölümünün başlığı (fieldset legend).
    mahkemeBolumBasligi: 'Mahkeme Kararı',
    // G22 Faz 5 — detay kartındaki küçük bilgi satırları (task-5-brief §3:
    // "accent pill DEĞİL — düz ikincil metin"). "Bildirim alır" işaretliyken
    // HİÇBİR ŞEY gösterilmez (varsayılan/beklenen durum sessiz kalır) —
    // yalnız KAPALIYSA bu satır görünür.
    bildirimAlmiyor: 'Bildirim almıyor',
    // G22 Faz 5 — belge yükleme widget'ı (routes/children/detail.tsx vasi
    // kartı VE VasiBelgeAdimiDialog'un post-save adımı — AYNI eylem adları,
    // frontend-design ilkesi: "buton adı akış boyunca aynı kalır").
    belge: {
      yukle: 'Belgeyi Yükle',
      degistir: 'Belgeyi Değiştir',
      yukleniyor: 'Yükleniyor…',
      goruntule: 'Belgeyi Görüntüle',
      sil: 'Belgeyi Sil',
      basariliYukleme: 'Belge yüklendi.',
      basariliSilme: 'Belge silindi.',
      silOnayBaslik: 'Belgeyi sil',
      silOnayAciklama: 'Bu mahkeme kararı belgesi silinsin mi? Bu işlem geri alınamaz.',
      // ConfirmDialog'un KENDİ onay butonu — üstteki `sil` (tetikleyici,
      // "Belgeyi Sil") İLE AYNI metni PAYLAŞMAZ (silOnay.baslik/silOnay.onayla
      // İLE AYNI kalıp: "Öğrenciyi Arşivle" tetikleyici / "Arşivle" onay kısa
      // fiili — iki AYRI buton AYNI ada sahip olursa testte/ekranda ayırt
      // edilemez).
      silOnayButon: 'Sil',
      // GUARDIAN_DOCUMENT_MAX_BYTES/GUARDIAN_DOCUMENT_ACCEPT_TYPES (api.ts) —
      // sarmalayıcı boyutu UYGULAMIYOR (task-5-brief §0-a bulgu 3), kontrol
      // widget'ta seçim ANINDA yapılır, bu iki mesajla.
      boyutAsimi: 'Belge en fazla 10 MB olabilir.',
      gecersizTip: 'PDF, JPEG, PNG veya WebP seçin.',
      // 404 (nesne_bulunamadi) — iki olası neden (nesne silindi / yol
      // bayatladı) TEK dürüst mesajda birleştirilir (brief AYNEN, bilinçli
      // sadeleştirme — kullanıcıya iki teknik ihtimali AYRI AYRI açıklamak
      // yerine tek eylem önerilir).
      bulunamadi: 'Belge bulunamadı — silinmiş olabilir. Yeniden yükleyebilirsiniz.',
    },
    // G22 Faz 5 — çocuk kaydı/güncellemesi başarılı olduktan sonra, payload'da
    // belgesiz bir vasi satırı varsa sunulan adım (task-5-brief §2). Eylem
    // adları yukarıdaki `belge.*` İLE AYNI (tutarlılık).
    belgeAdimi: {
      baslik: 'Mahkeme Kararı Belgesini Yükle',
      aciklama: 'Vasi olarak eklenen velinin mahkeme kararı belgesini şimdi yükleyebilirsiniz.',
      atla: 'Daha Sonra Yükle',
      // G28 Adım 5 Kart B · B2 — ASIL KUSUR düzeltmesi: vasi-belge-adimi-
      // dialog.tsx'in sorgusu hata verdiğinde adım eskiden SESSİZCE
      // atlanıyordu (onDone() akışı DEĞİŞMEDEN çağrılır, YALNIZ artık bu
      // toast'la GÖRÜNÜR kılınır).
      hataAtlandi:
        'Vasi belgesi durumu kontrol edilemedi, bu adım atlandı. Belgeyi öğrenci detayından daha sonra yükleyebilirsiniz.',
    },
  },
  foto: {
    baslik: 'Fotoğraf',
    yukle: 'Fotoğraf Yükle',
    kaldir: 'Fotoğrafı Kaldır',
    kvkkMetni: 'Fotoğraf, veli onayı (KVKK) olmadan yüklenemez.',
    olusturulduktanSonra: 'Fotoğraf, kayıt oluşturulduktan sonra eklenebilir.',
    basariliYukleme: 'Fotoğraf yüklendi.',
    basariliKaldirma: 'Fotoğraf kaldırıldı.',
    // api.ts uploadChildPhoto'nun fırlattığı kodlar (settings/okul/bilgiler.tsx
    // logo yüklemesindeki AYNI iki kod/gerekçe — CHILD_PHOTO_TYPES/
    // CHILD_PHOTO_MAX_BYTES) — mapChildError'un CHILDREN_HATA_MESAJLARI
    // haritasına aşağıda EKLENİR, genel hata mesajına düşmesin diye.
    gecersizTip: 'PNG, JPEG veya WebP seçin.',
    // G65 Dalga B (T6) — sabit değer yerine tek kaynak (@shared/children:
    // CHILD_PHOTO_MAX_BYTES) — sabit değişse bile bu cümle otomatik güncellenir.
    boyutAsimi: `Fotoğraf en fazla ${CHILD_PHOTO_MAX_BYTES / (1024 * 1024)} MB olabilir.`,
  },
  detay: {
    // G113 dalga 1 (T9) — belge başlığı (sekme adı): öğrenci adı YAZILMAZ, yalnız sayfa türü.
    belgeBasligi: 'Öğrenci',
    sekmeler: {
      genel: 'Genel',
      veliler: 'Veliler',
      // Görev 7 (A9) — çocuk detayına eklenen "Devam" sekmesi (son 30 gün
      // yoklama); sekme SIRASI (§11.2 #9, Görev 8 revizyonu): genel · veliler
      // · devam · raporlar · notlar.
      devam: 'Devam',
      // Görev 8 (A10) — "Günlük Raporlar" sekmesi (son 30 gün, fetchChildReportList).
      raporlar: 'Günlük Raporlar',
      // Görev 10 (A11) — "Aidat" sekmesi (fetchChildFees); sekme SIRASI
      // (§11.2 #9, Görev 10 revizyonu): genel · veliler · devam · raporlar ·
      // aidat · notlar.
      aidat: 'Aidat',
      notlar: 'Notlar',
    },
    duzenle: 'Düzenle',
    sil: 'Öğrenciyi Arşivle',
    bilgi: {
      dogumTarihi: 'Doğum Tarihi',
      cinsiyet: 'Cinsiyet',
      sinif: 'Sınıf',
      // Y4-7 F8 — "Sınıf" satırından sonra; değer personel adları (virgülle) ya da `ogretmenAtanmadi`.
      sinifOgretmeni: 'Sınıf öğretmeni',
      kayitTarihi: 'Kayıt Tarihi',
      // Dalga 3 Görev 1 — kanGrubu/alerjiler/tibbiNotlar BURADAN KALDIRILDI:
      // children.blood_type/allergies/medical_notes child_health_profiles'a
      // göçtü, ChildDetail artık bu alanları TAŞIMIYOR (G2/G3 ayrı bir "Sağlık"
      // sekmesi/kartıyla geri getirecek, rıza-kapılı okuma yoluyla).
      kvkkOnayi: 'KVKK Onayı',
    },
    kvkkOnayVar: 'Onaylandı',
    kvkkOnayYok: 'Onaylanmadı',
    ogretmenAtanmadi: 'Atanmadı',
    notlarBos: {
      baslik: 'Henüz not yok',
      aciklama: 'Bu öğrenci için özel not girilmemiş.',
    },
  },
  silOnay: {
    baslik: 'Öğrenciyi arşivle',
    aciklama: 'Bu öğrenci arşivlensin mi? Kayıt arşivlenir ve listelerde görünmez.',
    onayla: 'Arşivle',
    vazgec: 'Vazgeç',
    basarili: 'Öğrenci kaydı arşivlendi.',
  },
  // Global Constraints AYNEN: active→Aktif(success)·on_leave→İzinli(warning)·
  // graduated→Mezun(info)·left→Ayrıldı(neutral). Tone eşlemesi ayrıca
  // CHILD_STATUS_TONE'da (Badge'in `tone` prop'u için, metinden ayrı).
  durum: {
    active: 'Aktif',
    on_leave: 'İzinli',
    graduated: 'Mezun',
    left: 'Ayrıldı',
  },
  // G22 Faz 4 — 'babaanne' eklendi (RELATIONS'a Faz 2'de eklendi, TS literal-
  // tipli bu Record derleyicide eksikleri YAKALAR — bkz. dosya başı yorumu);
  // 'dede' etiketi "Dede/Büyükbaba" olarak GÜNCELLENDİ (kartın büyükbaba
  // kapsamını da taşıdığını AÇIKLAR — DB enum değeri 'dede' DEĞİŞMEDİ, bu
  // yalnız kullanıcıya gösterilen etiket, CLAUDE.md "enum değerini değiştirme,
  // label map kullan" kuralına AYNEN uyar).
  yakinlik: {
    anne: 'Anne',
    baba: 'Baba',
    anneanne: 'Anneanne',
    babaanne: 'Babaanne',
    dede: 'Dede/Büyükbaba',
    vasi: 'Vasi',
    diger: 'Diğer',
  },
  hata: {
    baslik: 'Öğrenciler yüklenemedi',
    aciklama: 'Tekrar deneyin. Sorun sürerse uygulamayı kapatıp yeniden açın.',
    tekrarDene: 'Tekrar dene',
    genel: 'Bir şeyler ters gitti. Lütfen tekrar deneyin.',
  },
  // G64 — Excel'den öğrenci toplu içe aktarma sihirbazı (spec §1-§2,
  // Dalga C'nin `features/children/import/` bileşenleri tüketir; bu görevde
  // ekran YOK, metinler ekransız hazırlanır — CLASSES_METIN/STAFF_METIN'in
  // Görev 4'te ekransız üretilmesiyle AYNI kalıp). Anahtar şekli plan
  // (2026-09-16-g64-ogrenci-toplu-ice-aktarma.md, "Dalga B — Arayüzler")
  // ile BİREBİR; kod→metin paritesi tests/features/children/
  // ice-aktar-metin-paritesi.test.ts'te otomatik ölçülür.
  iceAktar: {
    baslik: "Excel'den Öğrenci Aktar",
    dugme: "Excel'den içe aktar",
    geri: 'Öğrenci listesine dön',
    adimlar: {
      sablon: 'Şablonu indir',
      yukle: 'Dosyayı yükle ve önizle',
      sonuc: 'Sonuç',
    },
    sablon: {
      indir: 'Şablonu indir (.xlsx)',
      aciklama:
        "Şablonu indirip doldurun, sonra buradan yükleyin. Excel dosyasındaki \"Sınıflar\" ve \"Kurallar\" sayfalarında yardımcı bilgiler var.",
      dosyaAdi: 'ogrenci-sablonu',
      sayfa: {
        ogrenciler: 'Öğrenciler',
        siniflar: 'Sınıflar',
        kurallar: 'Kurallar',
      },
      // "Kurallar" sayfasının satırları — spec §2 doğrulama tablosunun
      // kullanıcıya dönük özeti (Excel'de doldururken yanında görünür).
      kurallar: [
        'Ad ve Soyad en az 2 karakter olmalı.',
        'Doğum tarihi gg.aa.yyyy biçiminde yazılmalı (ya da Excel tarih hücresi olmalı) ve gelecekte bir tarih olamaz.',
        'Cinsiyet boş bırakılabilir; doldurulacaksa Kız ya da Erkek yazılmalı.',
        '"Sınıf" sütunu "Sınıflar" sayfasındaki bir isimle birebir eşleşmeli; okul tek kampüslüyse boş bırakılabilir.',
        'Her öğrencinin en az bir velisi olmalı; Veli 1 sütunları zorunludur.',
        'Veli telefonu en az 10 rakam olmalı.',
        'Yakınlık Anne, Baba, Anneanne, Babaanne, Dede ya da Diğer olmalı; Vasi bu şablondan eklenemez.',
        'En az bir veli "Yasal temsilci" sütununda Evet işaretlenmeli.',
        'Veli 2 bilgileri doldurulacaksa telefonu Veli 1\'den farklı olmalı.',
        'Birincil veli 1 ya da 2 yazılmalı; boş bırakılırsa Veli 1 birincil sayılır.',
        'Aynı ad, soyad ve doğum tarihine sahip iki satır aynı dosyada birlikte yer alamaz.',
        // G85-A (T1) — davranış artık isteğe bağlı: "Zaten kayıtlı satırları
        // güncelle" işaretlenmezse (varsayılan) bu satırlar ATLANIR; işaretlenirse
        // sınıfı, cinsiyeti ve eksik velisi GÜNCELLENİR (ad/soyad/doğum tarihi
        // değişmez).
        'Zaten kayıtlı bir öğrenciyle aynı ad, soyad ve doğum tarihine sahip satırlar varsayılan olarak atlanır; "Zaten kayıtlı satırları güncelle" işaretlenirse bu satırların sınıfı, cinsiyeti ve eksik velisi güncellenir.',
        // G85-A (T2/T3) — Excel (.xlsx) ve CSV (UTF-8) ikisi de kabul edilir;
        // dosya tavanı artık IMPORT_DOSYA_SATIR_TAVAN (parti tavanı IMPORT_
        // SATIR_TAVAN'dan BÜYÜK — dosya 500'lük partiler hâlinde işlenir).
        `Excel (.xlsx) ve CSV (UTF-8) dosyaları kabul edilir; en fazla ${IMPORT_DOSYA_SATIR_TAVAN} satır ve ${IMPORT_DOSYA_TAVAN_BYTE / (1024 * 1024)} MB dosya boyutu desteklenir.`,
        // G88-B (K1) — servis/aidatPlani iki yeni isteğe bağlı sütun; adım
        // kartı görev (2) BİREBİR iki satır.
        'Servis sütununa güzergâhın, Aidat Planı sütununa planın ekrandaki adı birebir yazılmalı; boş bırakılırsa atama yapılmaz.',
        'Aidat Planı sütunu doluysa sihirbazda ilk vade tarihi sorulur; bu iki sütun yalnız yeni eklenen öğrencilere uygulanır, zaten kayıtlı öğrencilere dokunulmaz.',
      ],
      // Örnek satır — gerçek kişi DEĞİL; e-posta @ornek.test ile biter.
      ornekSatir: {
        ad: 'Ayşe',
        soyad: 'Yılmaz',
        dogumTarihi: '15.03.2021',
        cinsiyet: 'Kız',
        sinif: 'Lale',
        veli1AdSoyad: 'Elif Yılmaz',
        veli1Telefon: '0500 000 00 01',
        veli1Eposta: 'veli1@ornek.test',
        veli1Yakinlik: 'Anne',
        veli1YasalTemsilci: 'Evet',
        veli2AdSoyad: 'Mehmet Yılmaz',
        veli2Telefon: '0500 000 00 02',
        veli2Eposta: 'veli2@ornek.test',
        veli2Yakinlik: 'Baba',
        veli2YasalTemsilci: 'Evet',
        birincilVeli: '1',
        // G88-B (K1) — örnek satır değerleri gerçek okul/kişi DEĞİL.
        servis: 'Sabah Servisi',
        aidatPlani: 'Aylık Aidat',
      } satisfies Record<ImportAlan, string>,
    },
    // 18 sütun başlığı — şablon üretimi VE dosya ayrıştırma TEK bu kaynağı okur.
    sutunlar: {
      ad: 'Ad',
      soyad: 'Soyad',
      dogumTarihi: 'Doğum tarihi',
      cinsiyet: 'Cinsiyet',
      sinif: 'Sınıf',
      veli1AdSoyad: 'Veli 1 Ad Soyad',
      veli1Telefon: 'Veli 1 Telefon',
      veli1Eposta: 'Veli 1 E-posta',
      veli1Yakinlik: 'Veli 1 Yakınlık',
      veli1YasalTemsilci: 'Veli 1 Yasal temsilci',
      veli2AdSoyad: 'Veli 2 Ad Soyad',
      veli2Telefon: 'Veli 2 Telefon',
      veli2Eposta: 'Veli 2 E-posta',
      veli2Yakinlik: 'Veli 2 Yakınlık',
      veli2YasalTemsilci: 'Veli 2 Yasal temsilci',
      birincilVeli: 'Birincil veli',
      // G88-B (K1) — iki yeni isteğe bağlı sütun (SONDA).
      servis: 'Servis',
      aidatPlani: 'Aidat Planı',
    } satisfies Record<ImportAlan, string>,
    degerler: {
      cinsiyet: {
        female: 'Kız',
        male: 'Erkek',
        unspecified: 'Belirtilmemiş',
      } satisfies Record<ImportGender, string>,
      // CHILDREN_METIN.yakinlik İLE AYNI DEĞİL — o dizi 'vasi'yi de kapsıyor
      // (form serbest, DB enum tam liste); burada yalnız içe aktarma
      // şablonunun kabul ettiği 6 değer (K1 — vasi bilerek yok).
      yakinlik: {
        anne: 'Anne',
        baba: 'Baba',
        anneanne: 'Anneanne',
        babaanne: 'Babaanne',
        dede: 'Dede',
        diger: 'Diğer',
      } satisfies Record<ImportRelation, string>,
      evet: 'Evet',
      hayir: 'Hayır',
    },
    // G85-A (T1) — "zaten kayıtlı satırları güncelle" onay kutusu (adım 2).
    guncelle: {
      etiket: 'Zaten kayıtlı satırları güncelle',
      aciklama:
        'İşaretlenirse ad, soyad ve doğum tarihi eşleşen kayıtlı öğrencilerin sınıfı, cinsiyeti ve eksik velisi güncellenir; ad, soyad ve doğum tarihi değişmez.',
    },
    // G85-A (T4) — çok kampüslü okulda sınıfsız satırlar için kampüs seçimi.
    kampusSecimi: {
      etiket: 'Sınıfsız satırlar için kampüs',
      aciklama: 'Dosyada sınıf belirtilmeyen satırlar seçtiğiniz kampüse yazılır.',
      secilmedi: 'Kampüs seç',
    },
    // G85-A (T3) — 500 üstü dosyalarda birden çok yazma partisi.
    parti: {
      baslik: 'Parti',
      aralik: (baslangic: number, bitis: number) =>
        baslangic === bitis ? `${baslangic}. satır` : `${baslangic}–${bitis}. satırlar`,
      // mapChildError (bu dosyanın altında tanımlı) HOISTED bir fonksiyon
      // bildirimidir — burada REFERANS edilmesi (çağrılması DEĞİL) modül
      // başlatma sırasını BOZMAZ, çünkü bu ok fonksiyonu ancak render
      // zamanında ÇAĞRILIR (mapChildError o ana kadar zaten tanımlıdır).
      hata: (kod: string) => mapChildError(new Error(kod)),
      durum: {
        bekliyor: 'Bekliyor',
        yazildi: 'Yazıldı',
        hata: 'Hata',
      },
      kalanYuklenmedi:
        'Bir parti hata verdiği için kalan partiler yüklenmedi. Sorunu düzelttikten sonra dosyayı bu satırdan itibaren yeniden yükleyebilirsiniz.',
    },
    // G85-A (T2) — şablon indirme düğmesinin yanında CSV ipucu.
    csvIpucu: 'CSV (UTF-8) dosyaları da kabul edilir; ayraç noktalı virgül, virgül ya da sekme olabilir.',
    yukle: {
      sec: 'Dosya seç (.xlsx ya da .csv)',
      secili: (ad: string) => `Seçili dosya: ${ad}`,
      yeniDosya: 'Yeni dosya yükle',
      ozet: {
        toplam: 'Toplam',
        hazir: 'Hazır',
        // G85-A (T1) — "Güncellenecek" olarak işaretlenen satır sayısı; ayrı
        // bir özet öğesi (ozetHesapla'nın 4 alanlı dönüş şekli DEĞİŞMEDİ —
        // bu sayı hook'un guncellenecek alanından okunur).
        guncellenecek: 'Güncellenecek',
        hatali: 'Hatalı',
        zatenKayitli: 'Zaten kayıtlı',
        kalanKota: 'Kalan kota',
        sinirsiz: 'Sınırsız',
      },
      rozet: {
        hazir: 'Hazır',
        hata: 'Hata',
        zatenKayitli: 'Zaten kayıtlı',
        guncellenecek: 'Güncellenecek',
      },
      kolonlar: {
        satir: 'Satır',
        adSoyad: 'Ad Soyad',
        dogumTarihi: 'Doğum tarihi',
        sinif: 'Sınıf',
        veli1: 'Veli 1',
        veli2: 'Veli 2',
        durum: 'Durum',
      },
      iceAktar: 'İçe aktar',
      iceAktariliyor: 'Aktarılıyor…',
      kilit: {
        hatali: 'Hatalı satırlar var; dosyayı düzeltip yeniden yükleyin.',
        bos: 'Aktarılacak yeni satır yok.',
        // G88-B (K3) — aidat planı atanan satır var ama ilk vade tarihi
        // seçilmedi (`dogrula.ts` `iceAktarKilidi` üçüncü parametresi `vadeGerekli`).
        aidat_vade_gerekli: 'Aidat planı atanan satırlar var; devam etmeden önce ilk vade tarihini seçin.',
      },
      uyariVeliAdi: (mevcutAd: string) =>
        `Bu telefon kayıtlı veli ${mevcutAd} ile eşleşiyor; mevcut kayıt kullanılır, dosyadaki ad yazılmaz.`,
      yenileniyor: 'Önizleme yenileniyor…',
      // G88-B (K3) — önizlemede "N fatura üretilecek" özeti (aidat_fatura).
      faturaOzeti: (n: number) => `${n} öğrenci için fatura üretilecek.`,
    },
    // zod mesajları KOD'dur (@shared/children-import) — buradaki metinler
    // o kodların KULLANICIYA GÖRÜNEN karşılığıdır (parite testi zorunlu).
    hatalar: {
      adKisa: 'Ad en az 2 karakter olmalı.',
      soyadKisa: 'Soyad en az 2 karakter olmalı.',
      dogumTarihiGecersiz: 'Doğum tarihi geçerli bir takvim günü değil.',
      dogumTarihiGelecek: 'Doğum tarihi gelecekte olamaz.',
      cinsiyetTanimsiz: 'Cinsiyet Kız, Erkek ya da boş olmalı.',
      sinifUzun: 'Sınıf adı çok uzun.',
      veliAdKisa: 'Veli adı soyadı en az 3 karakter olmalı.',
      veliTelefon: 'Geçerli bir veli telefonu girin (en az 10 rakam).',
      veliEposta: 'Geçerli bir veli e-postası girin.',
      veliYakinlik: 'Yakınlık Anne, Baba, Anneanne, Babaanne, Dede ya da Diğer olmalı.',
      veliVasi: 'Vasi mahkeme kararıyla çocuk formundan eklenir, buradan eklenemez.',
      veli2Eksik: 'Veli 2 bilgileri eksik; ya tamamını doldurun ya da tamamını boş bırakın.',
      veli2AyniTelefon: 'Veli 2 telefonu Veli 1 ile aynı olamaz.',
      birincilGecersiz: 'Birincil veli 1 ya da 2 olmalı.',
      birincil2VeliYok: 'Birincil veli 2 seçildi ama Veli 2 bilgisi yok.',
      yasalTemsilciYok: 'En az bir veli yasal temsilci olarak işaretlenmeli.',
      evetHayirTanimsiz: 'Bu sütun yalnız Evet ya da Hayır (ya da boş) kabul eder.',
      dosyaIciMukerrer: 'Bu öğrenci aynı dosyada birden fazla satırda görünüyor.',
    } satisfies Record<IceAktarHataKodu, string>,
    // import_children RPC'sinin (dry_run) döndürdüğü satır kodları.
    sunucuKodlari: {
      sinif_bulunamadi: 'Bu isimde bir sınıf bulunamadı.',
      sinif_belirsiz: 'Bu isimde birden fazla sınıf var; sınıfı "İsim [Dönem]" biçiminde yazın.',
      kampus_gerekli: 'Okulda birden fazla kampüs var; bu satır için bir sınıf seçilmeli.',
      gecersiz_girdi: 'Bu satırdaki bilgiler geçersiz.',
      // G88-B (K1) — servis/aidat ad çözümü org içinde yapılır (0 ya da
      // birden fazla eşleşme).
      gecersiz_servis: 'Bu isimde bir servis güzergâhı bulunamadı ya da birden fazla eşleşme var.',
      gecersiz_aidat_plani: 'Bu isimde bir aidat planı bulunamadı ya da birden fazla eşleşme var.',
    } satisfies Record<ImportSatirKodu, string>,
    dosyaHatalari: {
      okunamadi: 'Dosya okunamadı. .xlsx ya da .csv uzantılı, bozulmamış bir dosya seçin.',
      sutunEksik: (eksik: string[]) => `Şablonda olması gereken sütun(lar) eksik: ${eksik.join(', ')}.`,
      // G85-A (T3) — dosya (sihirbaza yüklenen) satır tavanı artık
      // IMPORT_DOSYA_SATIR_TAVAN (2000); IMPORT_SATIR_TAVAN (500) PARTİ
      // tavanına düştü (kullanıcıya bu cümlede gösterilmez — dosya
      // otomatik olarak partilere bölünür).
      tavanSatir: `En fazla ${IMPORT_DOSYA_SATIR_TAVAN} satır içe aktarılabilir.`,
      tavanBoyut: `Dosya en fazla ${IMPORT_DOSYA_TAVAN_BYTE / (1024 * 1024)} MB olabilir.`,
      bos: 'Dosyada içe aktarılacak satır yok.',
    },
    sonuc: {
      baslik: 'İçe aktarma tamamlandı',
      ozet: (eklenen: number, atlanan: number) => `${eklenen} öğrenci eklendi, ${atlanan} satır atlandı.`,
      // G85-A (T1) — guncellenen sayısı taşıyan yazma sonuçları için.
      ozetGuncelle: (eklenen: number, guncellenen: number, atlanan: number) =>
        `${eklenen} öğrenci eklendi, ${guncellenen} öğrenci güncellendi, ${atlanan} satır atlandı.`,
      listeyeDon: 'Listeye dön',
      // G88-B (K3/K2) — servis/aidat yan etkileri (ImportYazmaSonucu.fatura_
      // uretilen/servis_atanan).
      faturaUretilen: (n: number) => `${n} fatura üretildi.`,
      servisAtanan: (n: number) => `${n} öğrenciye servis ataması yapıldı.`,
    },
    // G88-B (K3) — sihirbazda tek "İlk vade tarihi" alanı (aidat planı
    // atanan satır varsa görünür/zorunlu, use-ice-aktar.ts:aidatVade).
    aidatVade: {
      etiket: 'İlk vade tarihi',
      aciklama: 'Aidat planı atanan öğrenciler için ilk fatura bu tarihte vadelenir.',
      secilmedi: 'Tarih seç',
    },
    // G88-B (K3) — fatura özelliği (fees) kapalıysa Aidat Planı sütunu satır
    // hatası VERMEDEN yok sayılır; önizlemede bu uyarı gösterilir.
    aidatOzellikKapali: 'Aidat özelliği kapalı: Aidat Planı sütunu bu içe aktarmada atlanacak.',
    hataToast: {
      listeDegisti: 'Liste değişti, önizleme yenilendi.',
    },
  },
} as const;

// CHILDREN_METIN.durum'un (yalnız METİN) Badge `tone` karşılığı — routes/
// children/index.tsx (Görev 5) ve detail.tsx (Görev 8) BURADAN okur, kendi
// ternary'sini KURMAZ (4 durumlu eşleme inline ternary'ye sığmaz).
export const CHILD_STATUS_TONE: Record<ChildStatus, BadgeTone> = {
  active: 'success',
  on_leave: 'warning',
  graduated: 'info',
  left: 'neutral',
};

// classes/messages.ts'teki formatDoluluk İLE AYNI kalıp — Görev 5'in yaş
// kolonu (Global Constraints AYNEN: "4 yaş") tek bir yerden biçimlenir.
export function formatYas(age: number): string {
  return `${age} yaş`;
}

// Görev 8 — doğum tarihi/kayıt tarihi "dd.MM.yyyy" biçimi (Global Constraints
// AYNEN). api.ts'teki childAge'in AYNI yerel-takvim-bileşeni yaklaşımı
// (`new Date(y,m-1,d)`, UTC PARSE YOK) — 'YYYY-MM-DD' string'i `new
// Date(isoString)` ile ayrıştırmak saat dilimine göre bir gün kaydırabilir.
export function formatTarih(dateStr: string): string {
  const [year, month, day] = dateStr.split('-').map(Number);
  return format(new Date(year, month - 1, day), 'dd.MM.yyyy');
}

// G22 Faz 5 — veli kartındaki "Acil durum sırası: N" bilgi satırı
// (formatYas İLE AYNI kalıp: sayı biçimlendirmesi JSX'e gömülü şablon
// yerine tek doğru kaynak).
export function formatAcilSira(priority: number): string {
  return `Acil durum sırası: ${priority}`;
}

// manage-child Edge Function'ının (supabase/functions/manage-child/index.ts
// ERROR_STATUS) fırlattığı düz `Error(kod)` nesneleri — features/staff/
// messages.ts'teki mapStaffError İLE AYNI kalıp.
const CHILDREN_HATA_MESAJLARI: Record<string, string> = {
  yetkisiz: 'Bu işlem için yetkiniz yok.',
  gecersiz_girdi: 'Girilen bilgileri kontrol edin.',
  // KVKK metniyle (foto.kvkkMetni) BİREBİR AYNI — iki ayrı string tutulmaz,
  // foto bölümündeki uyarı ile set-photo hatası kullanıcıya AYNI cümleyi
  // gösterir.
  kvkk_onayi_yok: CHILDREN_METIN.foto.kvkkMetni,
  // Görev 7 — api.ts uploadChildPhoto'nun (Storage doğrulaması, EF'e HİÇ
  // gitmez) fırlattığı düz kodlar; eklenmezse photo-section.tsx'teki
  // mapChildError bunları hata.genel'e düşürürdü (settings/okul/bilgiler.tsx
  // logoHataMesaji'nin AYNI iki kodu ÖZEL mesajlarla karşıladığı emsalle
  // TUTARSIZ olurdu).
  gecersiz_tip: CHILDREN_METIN.foto.gecersizTip,
  boyut_asimi: CHILDREN_METIN.foto.boyutAsimi,
  // G22 Faz 3/4 — manage-child EF'i artık `gecersiz_durum`u da 409'a eşliyor
  // (Faz 1'in deferred check_guardian_invariants_trg'i, RPC'nin erken girdi
  // kapısı kaçırdığı bir "tam 1 birincil / en az 1 yasal temsilci" ihlalini
  // commit anında yakalarsa fırlatır — normal akışta zod'un aynı kuralları
  // ÖNCEDEN engellemesi gerektiğinden BU literal PRATİKTE nadiren görünür,
  // ama eşlemesiz kalırsa ham 500/bilinmeyen'e düşerdi).
  gecersiz_durum: 'Veli bilgileri eksik ya da tutarsız. Bilgileri kontrol edip tekrar deneyin.',
  // G45 Faz 3 Görev 3 düzeltme turu 2 (K-G45-13, Important #2 düzeltmesi —
  // kontrolör bulgusu) — upsert_child_with_guardians'ın özel eğitim rıza
  // kapısı (20260905110000_g45_ozel_egitim_riza_kapisi.sql) bu kodu
  // fırlatıyordu ama eşleme YOKTU: mapChildError bunu hata.genel'e düşürüp
  // kullanıcı sebebi hiç öğrenemiyordu (EF tarafı da 500'e düşüyordu — bkz.
  // manage-child/index.ts ERROR_STATUS, AYNI turda düzeltildi).
  riza_yok: 'Bu çocuğu özel eğitim ihtiyacı olarak işaretlemek için velinin sağlık verisi onayı gerekir.',
  // G64 — manage-child EF'inin 'import' eyleminin (yazma modu) fırlattığı
  // kod: eksik/biçimsiz Idempotency-Key başlığı (K3 — hepsi ya hiç yazma
  // zorunlu tek kullanımlık anahtar ister).
  // gecersiz_girdi İLE AYNI cümle: istemci importChildren() bu durumda EF'e
  // hiç gitmeden fırlatır (api.ts), kullanıcı için ayrım anlamsız — ama kod
  // ayrı olduğundan (EF'in kendi 400'ü de aynı literali fırlatabilir) harita
  // anahtarı da ayrı tutulur.
  gecersiz_idempotency_key: 'Girilen bilgileri kontrol edin.',
};

export function mapChildError(error: unknown): string {
  if (error instanceof Error && error.message in CHILDREN_HATA_MESAJLARI) {
    return CHILDREN_HATA_MESAJLARI[error.message];
  }
  return CHILDREN_METIN.hata.genel;
}

// G22 Faz 5 — manage-guardian-documents EF'inin (supabase/functions/manage-
// guardian-documents/index.ts ERROR_STATUS) fırlattığı kodlar. Tip/boyut
// (gecersizTip/boyutAsimi) BURADA YOK — widget seçim ANINDA (EF'e hiç
// gitmeden) kendi kontrolünü yapıp aynı mesajları DOĞRUDAN gösterir
// (task-5-brief §0-a bulgu 3); `uploadGuardianDocumentFile`'ın (api.ts)
// KENDİ whitelist kontrolü de aynı jenerik `gecersiz_girdi` kodunu
// fırlattığından (EF'in "hedef guardian_court_orders satırı yok" kapısıyla
// AYNI kod), tip'e ÖZEL bir mesaja çapraz-eşlenmez — jenerik kalır.
const GUARDIAN_DOCUMENT_HATA_MESAJLARI: Record<string, string> = {
  yetkisiz: 'Bu işlem için yetkiniz yok.',
  gecersiz_girdi: 'Girilen bilgileri kontrol edin.',
  // 404 — nesne_bulunamadi (brief AYNEN: iki olası neden tek dürüst mesajda).
  nesne_bulunamadi: CHILDREN_METIN.veliler.belge.bulunamadi,
};

export function mapGuardianDocumentError(error: unknown): string {
  if (error instanceof Error && error.message in GUARDIAN_DOCUMENT_HATA_MESAJLARI) {
    return GUARDIAN_DOCUMENT_HATA_MESAJLARI[error.message];
  }
  return CHILDREN_METIN.hata.genel;
}
