// features/lottery/messages.ts
// §10.7: kullanıcıya görünen tüm metinler burada, JSX'e gömülmez.
// Görev 10: /lottery/applications ekranının (liste, başvuru ekle/düzenle
// dialog'u, geri çek onayı) tükettiği sözlük. "Çocuk" terminolojisi
// KASITLI KULLANILMAZ — başvuru henüz bir kayıt DEĞİL, kura sonucu ONAY
// aldıktan sonra enroll_application ile çocuğa dönüşür (§7.2b) — bu yüzden
// tüm metinlerde "aday" dili kullanılır (mevcut doküman dili, applications
// tablosunun kendi kolon adları da child_first_name/child_last_name olsa
// bile ekran metninde "çocuk" YAZILMAZ).
import type { ApplicationStatus, LotteryStatus, LotteryTemplateKey, PriorityFlagKeyV2 } from '@shared/lottery';
import type { BadgeTone } from '../../components/ui/badge';
import type { LotteryOutcome } from '../../components/ui/lottery-ticket';
import type {
  LotteryPositionValue,
  PositionReasonCode,
  UnlockReasonCode,
  RescheduleReasonCode,
  SalonEntropyMethod,
  KilitDogrulamaDetay,
  UnmetRequestKind,
  ConstraintRelaxedRule,
} from './api';

// hata.genel / hatalar.bilinmeyen İKİ AYRI yerde AYNI metni gösterir —
// fees/messages.ts'teki HATA_GENEL kalıbının AYNISI.
const HATA_GENEL = 'Bir şeyler ters gitti. Lütfen tekrar deneyin.';

// Düzeltme turu 1 (B5) — sinif-talebi-dialog/aday-karti (toplu) isim
// çözemediğinde (namesQuery hata/eksik) HAM UUID göstermek yerine bu nötr
// yer tutucu kullanılır (leaked-looking internal id yerine).
const ISIM_BILINMIYOR = '—';
// Y7-4 (A5) — aday kartındaki not; kopyalanan tek satır metin de bunu taşır.
const ADAY_KARTI_TOREN_NOTU =
  'Kura töreninde sonuçlar aday numarasıyla açıklanır. Bu kartı törene kadar saklayın.';


// Durum → Badge tone eşlemesi (§9.4: aidat/çocuk durumu kalıbının AYNISI —
// CHILD_STATUS_TONE / @shared/fees:FEE_STATUS_LABEL emsali, metinden AYRI
// ama AYNI dosyada tutulur). Beş durum, Badge'in beş tonuyla 1:1: pending henüz kura
// çekilmedi (warning) → placed asil sonuç (info) → waitlisted yedek sonuç
// (neutral) → withdrawn geri çekildi (danger, artık aktif değil) → enrolled
// kesin kayıt tamamlandı (success, olumlu bitiş).
export const APPLICATION_STATUS_TONE: Record<ApplicationStatus, BadgeTone> = {
  pending: 'warning',
  placed: 'info',
  waitlisted: 'neutral',
  withdrawn: 'danger',
  enrolled: 'success',
};

// Görev 11 — kura BAŞLIĞI kimlik değil DURUM bilgisidir (kontrolör
// netleştirmesi #2: "kura başlığı kimlik değil durum bilgisidir, semantic
// OK") — bu yüzden §9.4'ün kategori/kimlik-asla-semantic-tone-almaz kuralı
// BURADA uygulanmaz, dört durum normal Badge tone'larıyla eşlenir: taslak
// henüz kilitlenmedi (neutral) → kilitli tören bekleniyor, geri dönüşü VAR
// ama dikkat gerektirir (warning, G41 Görev 15 görev kartı AYNEN) → çekildi
// sonuç kesinleşti ama tutanaksız (info) → onaylandı geri dönüşsüz son hal
// (success).
export const LOTTERY_STATUS_TONE: Record<LotteryStatus, BadgeTone> = {
  draft: 'neutral',
  locked: 'warning',
  drawn: 'info',
  approved: 'success',
};

// G41 Görev 14 (§6.1 AYNEN) — "Kura Konumu" kolonu: havuz neutral (normal
// akış) / dogrudan info (mevzuat gerekçeli doğrudan yerleştirme) / havuz_disi
// warning ("Kura Dışı" — kontenjana hiç girmez, E11). Durum bilgisidir
// (kategori/kimlik DEĞİL) — Badge burada uygundur, accent-pill değil.
export const LOTTERY_POSITION_TONE: Record<LotteryPositionValue, BadgeTone> = {
  havuz: 'neutral',
  dogrudan: 'info',
  havuz_disi: 'warning',
};

export const LOTTERY_METIN = {
  // Düzeltme turu 1 (B8, kontrolör kararı) — G41 Görev 15'in kilit/tören
  // dialogları (draw-confirm-dialog.tsx, lottery-lock-panel-dialogs.tsx,
  // ceremony-dialog.tsx) BEŞ AYRI yerde ham `>Vazgeç<` metni gömüyordu.
  // `components/ui/confirm-dialog.tsx`nin (bu görevin DIŞINDA, ÖNCEDEN
  // var olan) KENDİ hardcoded "Vazgeç"i BİLEREK DOKUNULMADI — bu ortak
  // anahtar yalnız G41'in KENDİ dialoglarının tükettiği yerlerdedir.
  ortak: {
    vazgec: 'Vazgeç',
  },
  basvurular: {
    baslik: 'Başvurular',
    // G93-D-2 Görev 3 — /lottery/applications PageContainer description'ı
    // (Dalga E'de bağlanır; bu koşuda route dosyasına DOKUNULMAZ).
    aciklama: 'Kura dönemine ait başvurular; ekleme, düzenleme ve öncelik bilgileri.',
    yeniBasvuru: 'Başvuru Ekle',
    duzenle: 'Düzenle',
    geriCek: 'Geri Çek',
    donemSecici: 'Dönem',
    filtre: {
      durum: 'Durum',
      durumTumu: 'Tüm durumlar',
      arama: 'Aday adıyla ara',
    },
    kolonlar: {
      aday: 'Aday',
      dogumTarihi: 'Doğum Tarihi',
      veli: 'Veli',
      oncelik: 'Öncelik',
      durum: 'Durum',
      // G41 Görev 14 (§6.1) — konum kolonu.
      kuraKonumu: 'Kura Konumu',
      islemler: 'İşlemler',
      kampus: 'Kampüs',
    },
    // LOTTERY_POSITION_TONE ile AYNI üç anahtar (yukarıda).
    kuraKonumu: {
      havuz: 'Havuzda',
      dogrudan: 'Doğrudan',
      havuz_disi: 'Kura Dışı',
    } satisfies Record<LotteryPositionValue, string>,
    // Satır aksiyonları (Düzenle/Geri Çek İLE AYNI ghost-buton kalıbı).
    aileGrubu: 'Aile Grubu',
    sinifTalepleri: 'Sınıf Talepleri',
    adayKarti: 'Aday Kartı',
    durum: {
      pending: 'Beklemede',
      placed: 'Asil',
      waitlisted: 'Yedek',
      withdrawn: 'Geri Çekildi',
      enrolled: 'Kayıt Tamamlandı',
    } satisfies Record<ApplicationStatus, string>,
    // PRIORITY_FLAG_KEYS (@shared/lottery) ile AYNI iki değer — form
    // Checkbox'ları VE tablo satırındaki accent-pill'ler (§9.4 kategori/kimlik
    // ilkesi — semantic Badge YASAK) TEK bu sözlükten okur.
    oncelikBayraklari: {
      sibling: 'Kardeş',
      staff_child: 'Personel Çocuğu',
    },
    // Düzeltme turu 1 (B4) — ÖNCEDEN "kura çekildi" derdi; artık 'locked'
    // (henüz ÇEKİLMEMİŞ ama kilitlenmiş) durumu da bu bannerı tetikliyor
    // (fetchPeriodLockStatus'un 'locked' eklemesi — api.ts başlık yorumu).
    // "Çekildi" iddiası locked-ama-henüz-çekilmemiş durumda YANLIŞ olurdu;
    // metin durum-nötr hale getirildi (locked/drawn/approved ÜÇÜNDE de doğru).
    kilitli: {
      baslik: 'Bu dönemin başvuru listesi kilitli',
      aciklama:
        'Kura kilitlendiği için bu dönemin başvuru listesi artık değiştirilemez; ekleme, düzenleme, geri çekme, aile grubu ve sınıf talebi işlemleri yapılamaz.',
    },
    dahaFazlaYukle: 'Daha Fazla Yükle',
    bos: {
      baslik: 'Bu dönemde henüz başvuru yok',
      aciklama: 'İlk başvuru eklendiğinde liste burada görünür.',
      eylem: 'Başvuru Ekle',
    },
    // Düzeltme turu 1 (incelemeci Important bulgusu) — `bos`'tan AYRI: durum/
    // arama filtresi AKTİFKEN sonuç boşsa "başvuru yok" YANLIŞ mesajdır (dönemde
    // aslında başvuru VAR, filtre eşleşmiyor) — routes/lottery/applications.tsx
    // `filtreAktif` (durum≠null || arama≠'') ile ikisi arasında seçer.
    filtreliBos: {
      baslik: 'Eşleşen başvuru yok',
      aciklama: 'Arama/filtre ölçütlerinizle eşleşen başvuru bulunamadı — ölçütleri temizleyip tekrar deneyin.',
      eylem: 'Filtreleri Temizle',
    },
    form: {
      baslikYeni: 'Başvuru Ekle',
      baslikDuzenle: 'Başvuruyu Düzenle',
      alanlar: {
        childFirstName: { etiket: 'Aday Adı' },
        childLastName: { etiket: 'Aday Soyadı' },
        birthDate: { etiket: 'Doğum Tarihi' },
        gender: { etiket: 'Cinsiyet' },
        guardianName: { etiket: 'Veli Adı' },
        guardianPhone: { etiket: 'Veli Telefonu' },
        guardianEmail: { etiket: 'Veli E-postası' },
        priorityFlags: { etiket: 'Öncelik Bayrakları' },
        note: { etiket: 'Not' },
        // G26 Bölüm 4 Görev 3 — "KVKK Onayları" bölümü alanları.
        consentKvkkAydinlatma: { etiket: 'Aydınlatma metni veliye sunuldu' },
        consentPhoto: { etiket: 'Fotoğraf/görsel paylaşımı açık rızası' },
        consentHealthData: { etiket: 'Sağlık verisi işleme açık rızası' },
        consentChannel: { etiket: 'Onay Kanalı' },
        // G41 Görev 14 (§4.2/§6.1) — v2 alanları.
        lotteryPosition: { etiket: 'Kura Konumu' },
        positionReasonCode: { etiket: 'Gerekçe' },
        positionNote: { etiket: 'Gerekçe Notu' },
        ageGroupKeyOverride: {
          etiket: 'Yaş Grubu Anahtarı (elle)',
          aciklama: "Yalnız kuranın tanımındaki grup anahtarlarından biriyle AYNI yazılmalı (ör. bes_yas). Boş bırakılırsa doğum tarihine göre otomatik belirlenir.",
        },
        specialEducation: {
          etiket: 'Özel eğitim (kaynaştırma)',
        },
        preferredClassIds: { etiket: 'Sınıf Tercihi (opsiyonel)' },
        // G114 Koşu D (C15 / KK17) — yalnız birden çok aktif kampüslü okulda çizilir
        // (sihirbazın "Onaylar ve Özet" adımı); tek kampüste alan ve bu metinler görünmez.
        locationId: { etiket: 'Kampüs', secilmedi: 'Kampüs seçin', gerekli: 'Birden çok kampüs var; birini seçin' },
      },
      // applicationSchema.gender (@shared/lottery) ile AYNI üç değer.
      cinsiyetSecenekleri: {
        female: 'Kız',
        male: 'Erkek',
        unspecified: 'Belirtilmemiş',
      },
      // G41 Görev 14 — konum radio üçlüsü (§6.1).
      konumSecenekleri: {
        havuz: 'Havuzda (normal kura)',
        dogrudan: 'Doğrudan yerleştirme',
        havuz_disi: 'Kura dışı',
      } satisfies Record<LotteryPositionValue, string>,
      konumAciklamalari: {
        havuz: 'Aday normal kura havuzunda yer alır.',
        dogrudan: 'Mevzuat gerekçesiyle kontenjandan düşülerek doğrudan yerleştirilir.',
        havuz_disi: 'Aday kuraya hiç girmez (yaş/belge/okul kararı gerekçesiyle).',
      } satisfies Record<LotteryPositionValue, string>,
      // §4.2 konum×kod matrisi — dogrudan ve havuz_disi için AYRI seçenek
      // kümeleri (ikisinde de ORTAK olan okul_karari/diger dahil, kod tabanı
      // aynı etiket sözlüğünden okur).
      gerekceSecenekleri: {
        sehit_gazi: 'Şehit/gazi yakını',
        ozel_egitim: 'Özel eğitim (RAM raporlu)',
        personel_cocugu: 'Personel çocuğu',
        koruma_altinda: 'Koruma altında',
        milli_sporcu: 'Millî sporcu',
        okul_karari: 'Okul kararı',
        diger: 'Diğer',
        yas_disi: 'Yaş aralığı dışı',
        belge_eksik: 'Belge eksik',
      } satisfies Record<PositionReasonCode, string>,
      gerekceNotZorunlu: '"Okul kararı" veya "Diğer" gerekçesi seçildiğinde not girilmesi ZORUNLUDUR.',
      // Düzeltme turu 1 (B8) — kvkkBaslik/kvkkAciklama İLE SİMETRİK başlık/
      // açıklama çifti (aşağıdaki KVKK bölümüyle AYNI görsel kalıp).
      kuraKonumuBaslik: 'Kura Konumu',
      kuraKonumuAciklama: 'Bu adayın kura sürecindeki konumunu ve varsa mevzuat gerekçesini belirleyin.',
      // G26 Bölüm 4 Görev 3 — "KVKK Onayları" bölümü.
      kvkkBaslik: 'KVKK Onayları',
      kvkkAciklama: 'Veliden alınan onayları işaretleyin. Onay yoksa kayıt yine yapılabilir.',
      // applicationSchema.consentChannel (@shared/lottery) ile AYNI iki değer
      // — CLAUDE.md enum kuralı: enum değeri UI'da ham gösterilmez, label map.
      kanalSecenekleri: {
        panel: 'Panelden (dijital)',
        paper: 'Kâğıt form (ıslak imza)',
      },
      kaydet: 'Kaydet',
      basariliOlustur: 'Başvuru oluşturuldu.',
      basariliGuncelle: 'Başvuru güncellendi.',
    },
    // G45 Faz 3 Görev 8 — dört adımlı tam sayfa başvuru sihirbazı
    // (routes/lottery/basvuru-sihirbazi.tsx + features/lottery/components/
    // basvuru-sihirbazi.tsx + sihirbaz-adimlari.tsx). Alan etiketleri
    // YUKARIDAKİ `form.alanlar` sözlüğünden AYNEN okunur (TEKRAR YAZILMAZ) —
    // burada yalnız sihirbaza ÖZGÜ metinler: adım başlıkları, İleri/Geri,
    // 1. adımın SERBEST özel eğitim kutusunun açıklaması (E22 — bugünkü
    // dialogun kilitli-kutu açıklaması ayrı bir anahtardaydı, kutu sihirbazda
    // hiç kilitlenmediği için o anahtar öksüzdü ve K-G45-15 ile silindi) ve
    // düzenleme rotasının "başvuru bulunamadı" boş durumu.
    sihirbaz: {
      adimlar: {
        cocuk: 'Çocuk',
        veli: 'Veli',
        kuraOncelik: 'Kura ve Öncelik',
        onaylarOzet: 'Onaylar ve Özet',
      },
      ileri: 'İleri',
      geri: 'Geri',
      // G45 Faz 3 Görev 8 düzeltme turu 1 (Bulgu 5, E30) — HEM adım 1'in
      // "vazgeç" çıkışında HEM "başvuru bulunamadı" boş durumunda AYNI metin;
      // ikisi de aynı eylemi ifade eder (listeye dön), tek anahtar yeter.
      listeyeDon: 'Listeye Dön',
      ozelEgitimAciklama: 'İşaretlerseniz son adımda sağlık verisi onayı gerekecek.',
      // G45 Faz 3 Görev 9 — adım 3'ün (Kura ve Öncelik) İKİNCİ bölüm başlığı
      // (spec §7 "öncelik ve sınıf tercihi"). BİRİNCİ bölüm (konum/gerekçe)
      // YUKARIDAKİ `form.kuraKonumuBaslik`/`form.kuraKonumuAciklama`'yı AYNEN
      // kullanır (dialogla PAYLAŞILAN metin, tekrar yazılmaz).
      oncelikBaslik: 'Öncelik ve Sınıf Tercihi',
      oncelikAciklama: 'Bu adaya uygulanacak öncelik bayraklarını işaretleyin ve varsa sınıf tercihini seçin.',
      // G45 Faz 3 Görev 9 inceleme düzeltmesi turu 1 (Important 1) —
      // konumDegisimTemizligi'nin adım 3'ün KENDİ formunda göremediği bir
      // alanı (JSX konuma göre GİZLİ) geçersiz bulup otomatik temizlediği
      // an gösterilir (bkz. sihirbaz-adimlari.tsx onInvalid). Kullanıcı
      // hiçbir zaman sessizce "İleri"de takılı KALMASIN diye.
      tutarsizVeriUyarisi:
        'Bu adımda güncel olmayan bir veri bulundu ve otomatik temizlendi. Alanları kontrol edip tekrar İleri\'ye basın.',
      // Minor 3 — "Sınıf Tercihi" checkbox listesinin dört durumu (dialogda
      // hiç yoktu, sihirbaz TAM SAYFA olduğundan §"her ekranda dört durum"
      // kuralı burada daha güçlü uygulanıyor). Yükleniyor durumu ayrı metin
      // GEREKTİRMEZ (Skeleton kendini anlatır, aria-hidden).
      siniflarBos: 'Bu dönem için tanımlı sınıf yok.',
      siniflarHata: 'Sınıf listesi yüklenemedi.',
      bulunamadi: {
        baslik: 'Başvuru bulunamadı',
        aciklama: 'Bu başvuru silinmiş ya da erişiminizin dışında olabilir.',
      },
      // G45 Faz 3 Görev 10 — 4. adım (Onaylar ve Özet). Alan ETİKETLERİ
      // (childFirstName/guardianName/lotteryPosition/… ) YUKARIDAKİ
      // `form.alanlar`'dan AYNEN okunur (TEKRAR YAZILMAZ) — künye blokları
      // yalnız DEĞERİ gösterir, alan adını değil. KVKK bölümünün başlığı/
      // açıklaması da AYNI gerekçeyle `form.kvkkBaslik`/`form.kvkkAciklama`dan
      // (o tarihte application-form-dialog.tsx:505-512'nin taşındığı bölüm).
      onaylarOzet: {
        // Künye satırlarında boş/seçilmemiş bir değer (cinsiyet belirtilmedi,
        // e-posta boş, gerekçe notu yok…) İÇİN tek nötr yer tutucu —
        // messages.ts'teki ISIM_BILINMIYOR ('—') İLE AYNI karakter, ayrı bir
        // anahtar (bu ekranın "isim" DEĞİL genel bir "değer yok" anlamı var).
        bosDeger: '—',
        evet: 'Evet',
        hayir: 'Hayır',
        // E22/Kural D — specialEducation işaretliyken sağlık verisi onayı
        // FormField'ının `required` + açıklama metni (application-form-
        // dialog.tsx'in ÖNCEDEN kilitli-kutu açıklamasından FARKLI — kutu
        // burada hâlâ SERBEST, yalnız zorunlu olduğu GÖRÜNÜR kılınır).
        saglikRizasiZorunlu:
          'Özel eğitim (kaynaştırma) işaretlendiği için bu onayı vermeniz gerekiyor.',
        // K-G45-1 — evrak SORULMAZ, yalnız bilgi şeridi (fetchDocumentCatalog'un
        // aktif+zorunlu satırları, specialEducation'da +RAM raporu).
        belgeSeridi: {
          baslik: 'Kesin kayıtta şu belgeler istenecek:',
          hata: 'Belge listesi yüklenemedi.',
        },
        // E24 — dönüşte bulunan taslağı geri yükleme onayı (ConfirmDialog).
        taslak: {
          baslik: 'Yarım kalmış bir taslak bulundu',
          aciklama:
            'Bu başvuru için daha önce kaydedilmiş, henüz gönderilmemiş bir taslak var. Kaldığınız yerden devam etmek ister misiniz?',
          geriYukle: 'Taslağı Geri Yükle',
        },
        // Kontrolör Kararı 2 — gönderim öncesi tam applicationV2Schema.safeParse
        // kapısı düşerse gösterilen banner başlığı; her satır "{adım}: {zod
        // mesajı}" biçiminde (basvuru-sihirbazi.tsx ALAN_ADIM_ESLEME).
        gonderimHatasiBaslik: 'Göndermeden önce şu adımları düzeltin:',
      },
    },
    // onayla ('Evet, Geri Çek') satır aksiyonu geriCek'ten ('Geri Çek')
    // KASITLI FARKLI — fees/messages.ts'teki iptal/iptalOnay.onayla kalıbı
    // AYNEN: ikisi aynı ekranda render edildiğinde `getByRole('button',
    // {name})` için AYIRT EDİLEBİLİR kalır (ConfirmDialog açıkken satırın
    // tetikleyici butonu DOM'da KALIR, kaybolmaz).
    geriCekOnay: {
      baslik: 'Başvuruyu geri çek',
      aciklama: 'Bu başvuru geri çekilsin mi? Bu işlem geri alınamaz.',
      onayla: 'Evet, Geri Çek',
      basarili: 'Başvuru geri çekildi.',
    },
  },
  // Y4-5b F6 (K-Y4-3) — Başvurular başlığındaki boş başvuru formu
  // (features/lottery/components/bos-basvuru-formu-modal.tsx). Alan adları burada TEKRAR
  // YAZILMAZ: form yukarıdaki `basvurular.form.alanlar` / `cinsiyetSecenekleri` ve
  // `basvurular.oncelikBayraklari` anahtarlarını kullanır; burada yalnız formun kendi başlıkları.
  // `yazdir` Y4-5b F1 ortak düğme adıdır.
  bosBasvuruFormu: {
    dugme: 'Boş başvuru formu yazdır',
    pencereBaslik: 'Boş başvuru formu',
    pencereAciklama:
      'Veliye kâğıtta doldurtmak için boş form. Doldurulan bilgileri sonra "Başvuru Ekle" ile kaydedin.',
    belgeAdi: 'Başvuru Formu',
    formBaslik: 'Başvuru Formu',
    bolumler: {
      aday: 'Aday bilgileri',
      veli: 'Veli bilgileri',
      oncelik: 'Öncelik durumları',
      tercih: 'Sınıf tercihi ve not',
      onaylar: 'Onaylar',
    },
    isaretleyin: 'Uygun olanları işaretleyin.',
    imza: 'Veli imzası',
    tarih: 'Tarih',
    dipnot: 'Doldurulan form okul yönetimine teslim edilir.',
    yazdir: 'Yazdır / PDF',
    kapat: 'Kapat',
  },
  // G41 Görev 14 (§6.1) — "Aile Grubu" dialogu (application-form-dialog'un
  // dışında, satır aksiyonundan açılır). save_family_group RPC'sinin beş
  // aksiyonu (create/join/leave/update/delete) tek dialogda toplanır.
  aileGrubu: {
    baslikTuru: (adSoyad: string) => `${adSoyad} — Aile Grubu`,
    // §4.2/§8 "kader bağlama" kalıcı bilgi notu — HESAP YAPILMAZ (YAGNI),
    // her zaman aynı sabit metin gösterilir.
    kaderBaglamaNotu:
      'Kardeşler farklı yaş gruplarına düşerse birliktelik kader bağlamasıyla sağlanır; bu, gruplardaki boş kontenjana bağlıdır ve garanti edilemez.',
    yok: {
      baslik: 'Bu başvuru henüz bir aile grubuna dahil değil',
      aciklama: 'Kardeş başvurularla birlikte çekilmesini istiyorsanız bir aile grubu oluşturun.',
      olustur: 'Aile Grubu Oluştur',
      basarili: 'Aile grubu oluşturuldu.',
    },
    grup: {
      uyelerBaslik: 'Grup Üyeleri',
      ayril: 'Ayrıl',
      ayrilBasarili: 'Aileden ayrıldı.',
      sil: 'Grubu Sil',
      silOnay: {
        baslik: 'Aile grubunu sil',
        aciklama: 'Grup silinir; tüm üyeler bu gruptan çıkarılır. Bu işlem geri alınamaz.',
        onayla: 'Evet, Sil',
      },
      silBasarili: 'Aile grubu silindi.',
      ayarlar: {
        drawTogether: { etiket: 'Birlikte çekilsin' },
        classPreference: { etiket: 'Sınıf Tercihi' },
        note: { etiket: 'Not' },
      },
      classPreferenceSecenekleri: {
        ayni: 'Aynı sınıf',
        ayri: 'Ayrı sınıf',
        farketmez: 'Fark etmez',
      } satisfies Record<'ayni' | 'ayri' | 'farketmez', string>,
      kaydet: 'Kaydet',
      kaydedildi: 'Aile grubu güncellendi.',
      // Düzeltme turu 1 (B3) — groupQuery.isError dalı; `hata` üst sözlüğünün
      // AYNI aciklama/tekrarDene'si (baslik BURADA özel — "Başvurular
      // yüklenemedi" bu bağlama UYMAZDI).
      hataBaslik: 'Aile grubu yüklenemedi',
    },
    ekle: {
      baslik: 'Gruba Başvuru Ekle',
      secPlaceholder: 'Bir başvuru seç',
      ekle: 'Ekle',
      basarili: 'Başvuru gruba eklendi.',
      bos: 'Bu dönemde eklenebilecek başka (grupsuz) başvuru yok.',
    },
  },
  // G41 Görev 14 (§6.1) — "Sınıf Talepleri" dialogu. save_class_request
  // RPC'sinin upsert/delete aksiyonlarını taşır — source HER ZAMAN açıkça
  // gönderilir (KONTROLÖR EKİ).
  sinifTalebi: {
    baslikTuru: (adSoyad: string) => `${adSoyad} — Sınıf Talepleri`,
    yeniBaslik: 'Yeni Talep',
    karsiBasvuru: { etiket: 'Karşı Başvuru' },
    karsiBasvuruSecPlaceholder: 'Bir başvuru seç',
    karsiBasvuruBos: 'Bu dönemde seçilebilecek başka başvuru yok.',
    kind: { etiket: 'İstek' },
    kindSecenekleri: {
      ayni: 'Aynı sınıfa',
      ayri: 'Ayrı sınıfa',
    } satisfies Record<'ayni' | 'ayri', string>,
    kaynak: { etiket: 'Talebin Kaynağı' },
    kaynakSecenekleri: {
      okul: 'Okul kararı',
      veli: 'Veli talebi',
    } satisfies Record<'okul' | 'veli', string>,
    note: { etiket: 'Not' },
    kaydet: 'Talebi Kaydet',
    basarili: 'Sınıf talebi kaydedildi.',
    mevcutBaslik: 'Mevcut Talepler',
    bos: 'Henüz sınıf talebi eklenmedi.',
    // Düzeltme turu 1 (B5) — requestsQuery/namesQuery hata dalları.
    hataBaslik: 'Talepler yüklenemedi',
    isimBilinmiyor: ISIM_BILINMIYOR,
    isimlerYuklenemedi: 'Bazı adaylar isimlendirilemedi.',
    sil: 'Sil',
    silBasarili: 'Sınıf talebi silindi.',
  },
  // G41 Görev 14 (§6.1, E11) — kilit sonrası "Aday Kartı": tekil önizleme +
  // toplu A4×4 yazdırma + "Kopyala" + CSV (Excel) dışa aktarım.
  // havuz_disi satırlarında bu aksiyon HİÇ gösterilmez (E11).
  adayKarti: {
    baslikTuru: (adSoyad: string) => `${adSoyad} — Aday Kartı`,
    tumunuYazdirBaslik: 'Aday Kartlarını Yazdır',
    yazdir: 'Yazdır',
    yazdirTumu: 'Tümünü Yazdır',
    belgeAdi: 'Aday Kartı',
    belgeAdiTumu: 'Aday Kartları',
    adayNo: 'Aday No',
    torenNotu: ADAY_KARTI_TOREN_NOTU,
    kopyala: 'Kopyala',
    kopyalandi: 'Kart bilgileri panoya kopyalandı.',
    kopyalanamadi: 'Kart bilgileri kopyalanamadı. Lütfen tekrar deneyin.',
    // Kopyalanan tek satır metnin biçimi: "Aday No {n} · {tören notu}".
    kopyalananMetin: (adayNo: number) => `Aday No ${adayNo} · ${ADAY_KARTI_TOREN_NOTU}`,
    csvIndir: "Excel'e Aktar",
    csvHata: 'Dosya indirilemedi. Lütfen tekrar deneyin.',
    csvSayfaAdi: 'Aday Kartları',
    csvKolonlar: {
      veli: 'Veli Adı',
      telefon: 'Telefon',
      adayNo: 'Aday No',
    },
    bos: {
      baslik: 'Bu başvuru için aday kartı verisi yok',
      aciklama: 'Kura henüz kilitlenmediyse ya da bu aday kura dışıysa kart üretilmez.',
    },
    bosToplu: {
      baslik: 'Bu dönem için aday kartı yok',
      aciklama: 'Kura henüz kilitlenmedi.',
    },
    // Düzeltme turu 1 (B2/B5) — entriesQuery/namesQuery genel hata dalları
    // + toplu moddaki isim çözülemezse ham UUID yerine yer tutucu.
    hataBaslik: 'Aday kartı verisi yüklenemedi',
    isimBilinmiyor: ISIM_BILINMIYOR,
    isimlerYuklenemedi: 'Bazı adaylar isimlendirilemedi; kartlar yalnızca kodla gösteriliyor.',
    // Düzeltme turu 1 (B9, kısmi) — evrak-ozet.tsx:tarihEtiketi kalıbı AYNEN.
    tarihEtiketi: (tarih: string) => `Oluşturulma Tarihi: ${tarih}`,
  },
  // Görev 11 — /lottery/draw ekranı. G41 Kura v2 Görev 15 — form/kilit/
  // tören bölümleri v2'ye taşındı (§6.1).
  cekim: {
    baslik: 'Kura',
    // G93-D-2 Görev 3 — /lottery/draw PageContainer description'ı (Dalga
    // E'de bağlanır; bu koşuda route dosyasına DOKUNULMAZ).
    aciklama: 'Kura dönemi tanımı, listeyi dondurma ve çekim adımları.',
    donemSecici: 'Dönem',
    kuraOlustur: 'Kura Oluştur',
    havuz: (adet: number) => `Bu dönem için ${adet} başvuru sırada bekliyor.`,
    kolonlar: {
      baslik: 'Başlık',
      kontenjan: 'Kontenjan',
      yedek: 'Yedek',
      durum: 'Durum',
      islemler: 'İşlemler',
    },
    durum: {
      draft: 'Taslak',
      locked: 'Kilitli',
      drawn: 'Çekildi',
      approved: 'Onaylandı',
    } satisfies Record<LotteryStatus, string>,
    sonuclaraGit: 'Sonuçlara Git',
    // G58 A3 — draft/locked (yalnız v2) satırında Düzenle düğmesi. Metin
    // katalogtan (`grep -c "'Düzenle'" draw.tsx` = 0 — kabul ölçütü).
    duzenle: 'Düzenle',
    // draft'taki Kontrol Paneli'nin BAŞLIĞI — bilerek `lottery.title`
    // DEĞİL (hemen altındaki listede AYNI başlık zaten görünür; aynı metni
    // iki kez basmak hem görsel gürültü hem `getByText` belirsizliği
    // yaratırdı — locked/drawn panelleri zaten KENDİ ayrı başlıklarını
    // taşıyor, draft'a AYNI ilke uygulanır).
    kontrolBaslik: 'Kura Kontrolü',
    bos: {
      baslik: 'Bu dönemde henüz kura yok',
      aciklama: 'İlk kura oluşturulduğunda liste burada görünür.',
      eylem: 'Kura Oluştur',
    },
    // ────────────────────────────────────────────────────────────────
    // Form v2 (§4.5/§6.1) — şablon → gruplar → tören tarihi/saati →
    // komisyon → katmanlar → ayarlar → tören notları.
    // ────────────────────────────────────────────────────────────────
    form: {
      baslik: 'Kura Oluştur',
      sablon: {
        baslik: 'Şablon',
        aciklama: 'Bir şablon seçmek yaş gruplarını ve öncelik katmanlarını mevzuata uygun ön-doldurur.',
        secenekler: {
          ozel: 'Özel Anaokulu',
          resmi: 'Resmî Anaokulu (MEB)',
        } satisfies Record<LotteryTemplateKey, string>,
      },
      alanlar: {
        title: { etiket: 'Başlık' },
        referenceDate: {
          etiket: 'Referans Tarihi',
          aciklama: 'Yaş hesabı bu tarihe göre yapılır (genellikle 30 Eylül).',
        },
        ceremonyDate: { etiket: 'Tören Tarihi' },
        ceremonyTime: { etiket: 'Tören Saati' },
        commissionMembers: {
          etiket: 'Komisyon Üyeleri',
          aciklama: 'En fazla 5 üye; tutanakta görünür.',
          ekle: 'Üye Ekle',
          sil: 'Sil',
        },
        showInitials: { etiket: 'Sonuç listesinde baş harfleri göster' },
        familyUnit: {
          etiket: 'Aile birlikteliği',
          aciklama: 'Açıksa kardeşler tek bilet olarak çekilir ve kader bağlamasından yararlanır.',
        },
        balanceGender: { etiket: 'Cinsiyet dengesini gözet' },
        balanceAge: { etiket: 'Yaş dengesini gözet' },
        inclusionMaxPerClass: { etiket: 'Sınıf başına kaynaştırma tavanı' },
        classCapacityMax: { etiket: 'Sınıf kapasite tavanı' },
        tieNote: { etiket: 'Eşitlik notu (opsiyonel)' },
        // G114 Koşu D (C15 / KK17) — yalnız kura OLUŞTURMADA ve birden çok aktif kampüslü
        // okulda çizilir; düzenlemede kampüs değişmez, tek kampüste alan görünmez.
        locationId: { etiket: 'Kampüs', secilmedi: 'Kampüs seçin', gerekli: 'Birden çok kampüs var; birini seçin' },
      },
      gruplar: {
        baslik: 'Yaş Grupları',
        aciklama: 'Gruplar büyükten küçüğe sıralanmalıdır — çekim bu sırayla yapılır.',
        grupEkle: 'Grup Ekle',
        grupSil: 'Grubu Sil',
        anahtar: (key: string) => `Anahtar: ${key}`,
        alanlar: {
          label: { etiket: 'Grup Adı' },
          minMonths: { etiket: 'Alt Ay Sınırı' },
          maxMonths: { etiket: 'Üst Ay Sınırı' },
          quota: { etiket: 'Kontenjan' },
          reserveCount: { etiket: 'Yedek Sayısı' },
          classIds: { etiket: 'Sınıflar' },
        },
        siniflarBos: 'Bu dönem ve lokasyon için tanımlı sınıf yok — önce Sınıflar sayfasından sınıf oluşturun.',
        siniflarUyari: 'Yalnız bu dönemin (akademik yıl) ve seçili lokasyonun sınıfları listelenir.',
        baskaGrupta: '(başka grupta)',
      },
      katmanlar: {
        baslik: 'Öncelik Katmanları',
        aciklama: 'Katmanlar sırayla işlenir — önce ilk katmandaki adaylar, sonra ikinci katman.',
        // Düzeltme turu 1 (B8, kontrolör kararı) — ÖNCEDEN lottery-form-
        // dialog.tsx içinde gömülü bir şablon dizesiydi (`${index+1}. Katman`).
        katmanBaslik: (n: number) => `${n}. Katman`,
        katmanEkle: 'Katman Ekle',
        katmanSil: 'Katmanı Sil',
        anahtarlar: {
          deferred_first_grade: 'Ertelenmiş (69-71 ay)',
          in_catchment: 'Kayıt alanı önceliği',
          sibling: 'Kardeş',
          staff_child: 'Personel Çocuğu',
        } satisfies Record<PriorityFlagKeyV2, string>,
      },
      torenNotlari: {
        baslik: 'Tören Notları (opsiyonel)',
        goster: 'Notları Göster',
        gizle: 'Notları Gizle',
        alanlar: {
          kesinKayitBaslangic: { etiket: 'Kesin Kayıt Başlangıcı' },
          kesinKayitBitis: { etiket: 'Kesin Kayıt Bitişi' },
          yedekCagirmaBitis: { etiket: 'Yedek Çağırma Bitişi' },
          itirazSuresiGun: { etiket: 'İtiraz Süresi (gün)' },
          onaylayanUnvan: { etiket: 'Onaylayan Unvanı' },
        },
      },
      kaydet: 'Oluştur',
      basarili: 'Kura oluşturuldu.',
      // G58 A2/A3 (D1a) — düzenleme modu (`lottery` prop'u verilmiş):
      // draft'ta tam form, locked'ta yalnız komisyon+tören notları. `kaydet`/
      // `basarili` (create) YUKARIDA DEĞİŞMEDEN kalır.
      baslikDuzenle: 'Kurayı Düzenle',
      kaydetDuzenle: 'Kaydet',
      duzenlendi: 'Kura güncellendi.',
      kilitliNot:
        'Kura kilitli: yalnız komisyon üyeleri ve tören notları değiştirilebilir. Tarihi değiştirmek için "Yeniden Planla"yı kullanın.',
      // Düzeltme turu 1 (B7, kontrolör kararı — YÜKSEK) — form doğrulaması
      // BAŞARISIZ olursa (`handleSubmit`in `onInvalid` dalı) genel bir toast
      // + aşağıdaki hata özeti kutusu. Bazı zod hataları (yaş grubu aralık
      // çakışması, katman/komisyon dizi kısıtları) TEK bir alana değil
      // DİZİ KÖKÜNE bağlanır — o alanlar için ayrı bir FormField YOK, bu
      // yüzden ekranın HİÇBİR yerinde görünmezlerdi.
      hataBaslik: 'Formda düzeltilmesi gereken hatalar var',
      hataToast: 'Formu kontrol edin — düzeltilmesi gereken hatalar var.',
    },
    // ────────────────────────────────────────────────────────────────
    // "Doğrula" (§5.2 md.2, dry-run) — hatalar kilidi ENGELLER, uyarılar
    // tutanağa not düşülür.
    // ────────────────────────────────────────────────────────────────
    dogrula: {
      buton: 'Doğrula',
      baslik: 'Doğrulama Sonucu',
      // Düzeltme turu 1 (B10, kontrolör kararı) — Radix Dialog erişilebilirlik
      // uyarısı (Content'e bağlı Description yok) giderildi.
      aciklama: 'Kura kurallarının kilitlemeye hazır olup olmadığını kontrol eder; hiçbir şey YAZMAZ.',
      gecerli: 'Kura kilitlemeye hazır.',
      gecersiz: 'Kilitlemeden önce aşağıdaki hataları düzeltin.',
      hatalarBaslik: 'Hatalar',
      uyarilarBaslik: 'Uyarılar',
      hatasiz: 'Uyarı yok.',
      kapasiteDuzelt: 'Sınıf kapasitesini Sınıflar sayfasından düzeltin',
      // Düzeltme turu 1 (B10) — `ValidateLotteryResult.gruplar` ÖNCEDEN
      // hiç render EDİLMİYORDU; gruplar özet tablosu.
      gruplarBaslik: 'Gruplar',
      gruplarKolon: {
        grup: 'Grup',
        aday: 'Aday',
        dogrudan: 'Doğrudan',
        se: 'Kaynaştırma (SE)',
      },
      kapat: 'Kapat',
    },
    // "Kilitle" (§5.2) — geri dönüşsüz DEĞİL (Kilidi Aç ile geri alınabilir)
    // ama adayların artık kilitli bir listeye girdiğini AÇIKÇA söyler.
    kilitle: {
      buton: 'Kilitle',
      baslik: 'Kurayı Kilitle',
      aciklama: (entryCount: number) =>
        `${entryCount} aday bu turda değerlendirilecek. Kilitledikten sonra kurallar değiştirilemez; kilidi tören saatinden önce açabilirsiniz, ama kilit açma gerekçesi Sahne Modu ekranında ve tutanakta görünür.`,
      onayla: 'Evet, Kilitle',
      basarili: 'Kura kilitlendi.',
    },
    // ────────────────────────────────────────────────────────────────
    // Kilitli panel (§6.1) — taahhüt kartı, geri sayım, Kilidi Aç, Ertele,
    // Töreni Başlat, beacon yedek (salon) paneli, Sahne Modu bağlantısı.
    // ────────────────────────────────────────────────────────────────
    kilit: {
      taahhutBaslik: 'Taahhüt Kartı',
      lockNo: 'Kilit No',
      entryCount: 'Aday Sayısı',
      payloadHash: 'Havuz Özeti',
      seedHash: 'Tohum Özeti',
      rulesHash: 'Kurallar Özeti',
      beaconTuru: 'Rastgelelik Turu',
      beaconBaglanti: 'drand turunu görüntüle',
      geriSayimBaslik: 'Törene Kalan Süre',
      sahneModu: 'Sahne Modu (projeksiyon)',
      kilidiAc: {
        buton: 'Kilidi Aç',
        baslik: 'Kilidi Aç',
        uyari: 'Kilit açma gerekçesi Sahne Modu ekranında ve tutanakta görünür.',
        gerekce: { etiket: 'Gerekçe' },
        gerekceSecenekleri: {
          gec_basvuru: 'Geç başvuru',
          geri_cekme: 'Geri çekme',
          veri_duzeltme: 'Veri düzeltme',
          kural_duzeltme: 'Kural düzeltme',
          diger: 'Diğer',
        } satisfies Record<UnlockReasonCode, string>,
        not: { etiket: 'Not (yalnız denetim kaydında görünür)' },
        onayla: 'Evet, Kilidi Aç',
        basarili: 'Kilit açıldı.',
      },
      ertele: {
        buton: 'Ertele',
        baslik: 'Töreni Ertele',
        aciklama: 'Yeni tören saati en az 10 dakika sonra olmalı; adaylar, tohumlar ve hash\'ler değişmez.',
        yeniTarih: { etiket: 'Yeni Tören Tarihi' },
        yeniSaat: { etiket: 'Yeni Tören Saati' },
        // Düzeltme turu 1 (B10, kontrolör kararı) — istemci-taraflı +10 dk
        // kapısı (sunucunun `erteleme_araligi` (400) kapısının ÖN denetimi,
        // §3 AYNEN — round-trip beklemeden ANINDA geri bildirim).
        araligiGecersiz: 'Yeni tören saati şu andan en az 10 dakika sonra olmalı.',
        gerekce: { etiket: 'Gerekçe' },
        gerekceSecenekleri: {
          salon_gecikmesi: 'Salon gecikmesi',
          teknik_ariza: 'Teknik arıza',
          okul_karari: 'Okul kararı',
          diger: 'Diğer',
        } satisfies Record<RescheduleReasonCode, string>,
        not: { etiket: 'Not (yalnız denetim kaydında görünür)' },
        onayla: 'Evet, Ertele',
        basarili: 'Tören ertelendi.',
      },
      toreniBaslat: {
        buton: 'Töreni Başlat',
        kalanSure: (metin: string) => `Tören saati gelmedi — ${metin} kaldı.`,
        baslik: 'Töreni Başlat',
        aciklama: 'Tören başladığında dış rastgelelik kaynağı (drand) çekilir ve sonuç geri döndürülemez şekilde hesaplanır.',
        // "buton" (dış tetikleyici) İLE AYNI METİN OLMAMASI kasıtlı —
        // draw-confirm-dialog.tsx'in kilitle.buton/kilitle.onayla AYRIMI
        // İLE AYNI gerekçe (dosya başı yorumu): dialog AÇIKKEN dış
        // tetikleyici buton DOM'da KALIR (unmount olmaz), aynı metin
        // `getByRole('button',{name})`i BELİRSİZLEŞTİRİRDİ.
        onayla: 'Evet, Töreni Başlat',
        basarili: 'Çekim tamamlandı.',
        yenidenDene: 'Yeniden Dene',
        sonuclaraGit: 'Sonuçlara Git',
        salonPaneli: {
          baslik: 'Yedek (Salon) Girişi',
          aciklama:
            'Dış rastgelelik kaynağına ulaşılamıyor. Komisyon salonda belirlenen bir sayıyı girerek töreni sürdürebilir.',
          entropi: { etiket: '6 Haneli Sayı' },
          entropiAciklama: 'Komisyonun salonda belirlediği 6 haneli sayı (ör. zar atışları).',
          yontem: { etiket: 'Yöntem' },
          yontemSecenekleri: {
            veli_secimi: 'Veli seçimi',
            zar: 'Zar',
            diger: 'Diğer',
          } satisfies Record<SalonEntropyMethod, string>,
          devamEt: 'Devam Et',
        },
        entryKaybi: {
          baslik: 'Kilitli liste artık güncel değil',
          aciklama:
            'Kilit sonrası bir aday geri çekildiği için kilitli liste artık geçerli havuzla eşleşmiyor. ' +
            'Çözüm: önce töreni yeni bir tarihe ERTELEYİN, ardından KİLİDİ AÇIN, sonra yeniden KİLİTLEYİN — kurallar ' +
            've komisyon bilgisi korunur.',
          erteleyeGit: 'Ertele',
          kilidiAcaGit: 'Kilidi Aç',
        },
      },
    },
    sonucOzeti: {
      baslik: 'Çekim Sonucu',
      asil: 'Asil',
      yedek: 'Yedek',
      listedeBekleyen: 'Sırada Kalan',
      seedHash: 'Tohum Özeti',
      seed: 'Tohum',
      sonucHash: 'Sonuç Özeti',
      atamaHash: 'Atama Özeti',
      kopyala: 'Bilgileri Kopyala',
      kopyalandi: 'Panoya kopyalandı.',
      kopyalanamadi: 'Metin kopyalanamadı. Lütfen tekrar deneyin.',
    },
  },
  // Görev 11 — /lottery/results ekranı. G41 Kura v2 Görev 16 — grup
  // sekmeleri + yedek çağırma + meta düzenleme + denetim eki (§6.1).
  sonuclar: {
    baslik: 'Kura Sonuçları',
    // G93-D-2 Görev 3 — /lottery/results PageContainer description'ı
    // (Dalga E'de bağlanır; bu koşuda route dosyasına DOKUNULMAZ).
    aciklama: 'Çekim sonuçları: asil, yedek ve kayda dönüştürme.',
    donemSecici: 'Dönem',
    kuraSecici: 'Kura',
    cekilmedi: {
      baslik: 'Bu kura henüz çekilmedi',
      aciklama: 'Sonuçları görmek için önce Kura sayfasından kurayı kilitleyip çekin.',
    },
    bos: {
      baslik: 'Bu dönemde kura yok',
      aciklama: 'Önce Kura sayfasından bir kura oluşturun.',
    },
    // Görev 16 — kilitli (henüz çekilmemiş) kurada sonuçlar sayfası artık
    // AÇIKÇA bir bilgi bölümü gösterir (Görev 15'in "kapsam dışı" bulgusu
    // kapanır: locked'da BOŞ asil/yedek listeleri yerine).
    kilitliBilgi: {
      baslik: 'Kura kilitlendi, tören bekleniyor',
      aciklama:
        'Sonuçlar, tören başlatılıp çekiliş tamamlandıktan sonra burada görünür. Kilit kanıtlarını ve tören ' +
        'kontrolünü (Kilidi Aç/Ertele/Töreni Başlat) Kura ekranından yönetebilirsiniz.',
      kontrolEkraninaGit: 'Kontrol Ekranına Git',
    },
    // LotteryTicket'ın `rankLabel` prop'unu besleyen TEK kaynak (component
    // "Sıra" sözcüğünü artık kendisi ÜRETMEZ, dosya başı yorumu).
    siraEtiketi: (rank: number) => `Sıra ${rank}`,
    adayNoEtiketi: (no: number) => `Aday No ${no}`,
    asilListesi: 'Asil Liste',
    yedekListesi: 'Yedek Liste',
    dogrudanListesi: 'Doğrudan Yerleştirilenler',
    // Final düzeltme turu (F4) — LotteryTicket'ın `outcomeLabel` prop'unu
    // besleyen TEK kaynak: başlıklarla (Asil Liste/Yedek Liste) ve başvuru
    // rozetiyle (basvurular.durum.placed='Asil') AYNI terim, "Yerleşti" gibi
    // üçüncü bir eş anlamlı TÜRETİLMEZ.
    ticketDurum: {
      placed: 'Asil',
      waitlist: 'Yedek',
    } satisfies Record<LotteryOutcome, string>,
    cekildiRozeti: 'Çekildi',
    // Düzeltme turu 1 (B2, kontrolör kararı) — §5.8 terfi izi: bir yedek
    // adayın `reserve_promoted` olayı varsa (outcome hâlâ 'reserve' kalır,
    // §5.8 "lottery_results DEĞİŞMEZ") bu durum rozeti onu açıklar (neden
    // Yedek listesinde ama artık ClassBadge/Kayda Dönüştür/Vazgeçti
    // gösteriyor).
    terfiRozeti: 'Terfi Etti',
    // Düzeltme turu 1 (B7, kontrolör kararı) — placementEventsQuery/
    // classesQuery (ClassBadge + boşalma hesabının kaynağı) hata verirse
    // sessizce "boşalma yok"/"sınıf yok" göstermek YANILTICIDIR; bu genel
    // metin + Tekrar Dene ile açıkça bildirilir.
    yardimciVeriHatasi: 'Bazı ek bilgiler (sınıf/boşalma) yüklenemedi.',
    grup: {
      // v1 satırlar (§3 salt-okunur; TK-B) `criteria.age_groups` TAŞIMAZ —
      // grup sekmeleri tek bir sabit sekmeye düşer (fallback, TEK amacı eski
      // kayıtları ÇÖKMEDEN göstermek).
      eskiKuraEtiketi: 'Tüm Adaylar (eski kura)',
      kontenjanOzeti: (quota: number, reserve: number) => `${quota} kontenjan · ${reserve} yedek`,
    },
    havuzDisi: {
      baslik: 'Havuz Dışı',
      aciklama: 'Bu adaylar kuraya hiç girmedi; kontenjandan düşülmez, sonuç listelerinde yer almaz.',
      bos: 'Bu dönemde havuz dışı aday yok.',
      kolon: { aday: 'Aday', gerekce: 'Gerekçe' },
    },
    karsilanamayanlar: {
      baslik: 'Karşılanamayanlar',
      // Düzeltme turu 1 (B8, kontrolör kararı) — metin AYNEN verilen ifadeye
      // güncellendi (KVKK md.6 hassasiyeti AÇIKÇA vurgulanır).
      aciklama: 'Kişi bazlı gerekçeler yalnız yetkili personele görünür; tutanakta yer almaz.',
      bos: 'Karşılanamayan istek yok.',
      kolon: { aday: 'Aday', istek: 'İstek' },
      kindEtiketleri: {
        ayni: '"Aynı sınıf" isteği karşılanamadı',
        ayri: '"Ayrı sınıf" isteği karşılanamadı',
        aile_ayri: 'Aile "ayrı sınıf" tercihi karşılanamadı',
        aile_gruplar_arasi: 'Aile üyeleri farklı yaş gruplarına düştü',
        aile_bolundu: 'Aile bileti bölünerek terfi etti',
        tercih_sinif: 'Sınıf tercihi karşılanamadı',
        kaynastirma_tavani: 'Kaynaştırma tavanı nedeniyle karşılanamadı',
        kapasite_bolme: 'Kapasite nedeniyle aile bileti bölündü',
      } satisfies Record<UnmetRequestKind, string>,
      gevsemeler: {
        baslik: 'Gevşetmeler',
        aciklama: 'Bir kapasite/kural, adayları yerleştirebilmek için zorunlu olarak bir kez esnetildi.',
        bos: 'Gevşetme yok.',
        ruleEtiketleri: {
          kapasite_bolme: 'Aile bileti kapasite nedeniyle bölündü',
          kapasite_asimi: 'Sınıf kapasitesi zorunlu olarak aşıldı',
          kaynastirma_tavani: 'Kaynaştırma tavanı zorunlu olarak aşıldı',
          aile_ayri: 'Aile "ayrı sınıf" kuralı gevşetildi',
        } satisfies Record<ConstraintRelaxedRule, string>,
        aileNoEtiketi: (n: number) => `Aile No: ${n}`,
      },
    },
    // Görev 12 — "Onayla" İKİ ADIMLI oldu (lottery-report EF → path →
    // approveLottery(...,path)) ama BUTON ETİKETİ/BAŞARI METNİ AYNI kaldı;
    // kullanıcı için tek bir mantıksal eylem ("onayla"), iki adım İÇ DETAY.
    onayla: 'Onayla',
    onaylaBasarili: 'Kura onaylandı.',
    tutanagiIndir: 'Tutanağı İndir',
    tutanakIndirilemedi: 'Tutanak indirilemedi. Lütfen tekrar deneyin.',
    // Görev 16 (§8 son paragrafı, KONTROLÖR EKİ) — denetim eki: kişi bazlı
    // gerekçe kodları, sapmalar, vazgeçme/terfi olayları — YALNIZ
    // `lottery.manage`. v1 kurada `annexPath` HİÇ dönmez (bu buton o
    // durumda gösterilmez, results.tsx onaySonrasi bölümünde).
    denetimEkiIndir: 'Denetim Eki İndir',
    denetimEkiIndirilemedi: 'Denetim eki indirilemedi. Lütfen tekrar deneyin.',
    kaydaDonustur: 'Kayda Dönüştür',
    kayitli: 'Kayıtlı',
    // §5.7 — drawn/approved'da YALNIZ asil (placed) satırlarda, gerekçe
    // ZORUNLU (`withdraw_note`, RPC kapısı).
    vazgecti: {
      buton: 'Vazgeçti İşaretle',
      baslik: 'Vazgeçti Olarak İşaretle',
      aciklama: (adSoyad: string) =>
        `${adSoyad} kesin kayıttan vazgeçti olarak işaretlenecek; yeri "Yedeği Çağır" ile bir sonraki uygun ` +
        'yedeğe terfi edilebilir. Bu işlem geri alınamaz.',
      gerekce: { etiket: 'Gerekçe' },
      onayla: 'Evet, Vazgeçti İşaretle',
      basarili: 'Aday vazgeçti olarak işaretlendi.',
    },
    // §5.8 — yalnız approved'da; aile bileti boşalmaya sığmazsa
    // `aileBolmeOnayi` onay kutusuyla yeniden denenir (AYNI Idempotency-Key
    // güvenle tekrar kullanılır — başarısız denemeler önbelleğe ALINMAZ).
    yedegiCagir: {
      buton: 'Yedeği Çağır',
      // §5.8 karar (d) — `promote_reserve` GRUP PARAMETRESİ ALMAZ, kanonik
      // sırayı KENDİSİ tarar; bu yüzden dialog TEK bir (lottery-seviyesi)
      // eylemdir, bir gruba ÖZGÜ DEĞİLDİR (yedek-cagir-dialog.tsx başlığı).
      aciklama: 'Sıradaki uygun yedek aday(lar), boşalan yere terfi eder — hangi grupta terfi olacağı boşalmanın bulunduğu gruba göre kendiliğinden belirlenir.',
      bosalmaBaslik: 'Grup Başına Kullanılabilir Boşalma',
      bosalmaYok: 'Şu anda hiçbir grupta kullanılabilir boşalma yok.',
      bosalmaVar: (n: number) => `${n} yer boşaldı`,
      cagir: 'Çağır',
      yenidenDeneAileBol: 'Aile Bileti Bölünsün, Yeniden Dene',
      basarili: (n: number) => (n === 1 ? '1 aday terfi etti.' : `${n} aday terfi etti.`),
      aileBolmeOnay: { etiket: 'Aile bileti bölünsün; kalan üyeler bir sonraki boşalmayı bekler' },
      sigmazDetay: (needed: number, available: number, familyNo: number | null) =>
        `Aile bileti ${needed} kişilik ama yalnız ${available} yer boşaldı${familyNo !== null ? ` (Aile No: ${familyNo})` : ''}.`,
      doluDetay: (bekleyenAtanmis: number) => `Bu sınıfa şu anda ${bekleyenAtanmis} aday bekliyor; kapasite dolu.`,
    },
    // Meta düzenleme mini-formu (locked/approved; §3 allowlist, TK-C).
    metaDuzenle: {
      buton: 'Meta Düzenle',
      baslik: 'Kura Bilgilerini Düzenle',
      aciklamaLocked: 'Kilitli bir kurada komisyon üyeleri ve tören notları serbestçe güncellenebilir.',
      aciklamaApproved: 'Onaylanmış bir kurada yalnız onaylayan unvanı değiştirilebilir.',
      kaydet: 'Kaydet',
      basarili: 'Kura bilgileri güncellendi.',
    },
    enrollDialog: {
      baslik: 'Sınıfa Kaydet',
      aciklama: (adSoyad: string) => `${adSoyad} için sınıf seçin.`,
      sinifEtiket: 'Sınıf',
      sinifSecPlaceholder: 'Sınıf seç',
      sinifYok: 'Önce Sınıflar sayfasından bir sınıf oluşturmanız gerekiyor.',
      // §5.9 — varsayılan sınıf kurada atanan sınıftır; farklısı seçilirse
      // sapma notu ZORUNLU.
      varsayilanNotu: 'Varsayılan olarak kurada atanan sınıf seçilidir. Farklı bir sınıf seçerseniz aşağıya bir gerekçe notu yazmanız gerekir.',
      sapmaNotu: { etiket: 'Sapma Notu' },
      sapmaNotuZorunlu: 'Atanan sınıftan farklı bir sınıf seçtiğiniz için bir gerekçe notu yazmalısınız.',
      doluDetay: (bekleyenAtanmis: number) => `Bu sınıfa şu anda ${bekleyenAtanmis} aday bekliyor; kapasite dolu.`,
      kaydet: 'Kaydet',
      basarili: 'Kayıt tamamlandı.',
    },
  },
  hata: {
    baslik: 'Başvurular yüklenemedi',
    aciklama: 'Bağlantıda bir sorun oldu.',
    tekrarDene: 'Tekrar dene',
    genel: HATA_GENEL,
  },
  // manage-lottery Edge Function'ının (supabase/functions/manage-lottery/
  // index.ts ERROR_STATUS) fırlattığı düz `Error(kod)` nesneleri + istemci
  // ağ hatası — fees/messages.ts'teki mapFeeError İLE AYNI kalıp (`includes`,
  // tam eşleşme DEĞİL — kontrolör netleştirmesi #1 listesinden kalan 8 literal + baglanti
  // + bilinmeyen; hiçbiri birbirinin alt dizesi DEĞİL, doğrulandı).
  //
  // Görev 11 EKİ — lock_draw/approve/enroll aksiyonlarının KENDİ literalleri
  // (manage-lottery ERROR_STATUS'ünün TAMAMI artık burada):
  // kura_bulunamadi/sinif_bulunamadi/kura_onaysiz/zaten_kayitli/
  // gecersiz_idempotency_key/idempotency_gerekli. Alt dize çakışması YOK
  // (elle doğrulandı — ör. `gecersiz_idempotency_key` "gecersiz_girdi"nin
  // ne öneki ne alt dizesi, `kura_onaysiz`/`kura_onaylandi` farklı sonek).
  hatalar: {
    yetkisiz: 'Bu işlem için yetkiniz yok.',
    gecersiz_girdi: 'Girilen bilgileri kontrol edin.',
    gecersiz_idempotency_key: 'İşlem kimliği geçersiz — uygulamayı kapatıp yeniden açın ve tekrar deneyin.',
    idempotency_gerekli: 'İşlem kimliği eksik — uygulamayı kapatıp yeniden açın ve tekrar deneyin.',
    kura_bulunamadi: 'Kura bulunamadı.',
    basvuru_bulunamadi: 'Başvuru bulunamadı.',
    sinif_bulunamadi: 'Sınıf bulunamadı.',
    // Düzeltme turu 1 (B4) — banner İLE AYNI durum-nötr gerekçe (yukarı bkz.).
    kura_kilitli: 'Kura kilitlendiği için bu işlem yapılamıyor.',
    kura_onaylandi: 'Bu kura zaten onaylandı.',
    kura_onaysiz: 'Bu kura henüz onaylanmadı.',
    gecersiz_durum: 'Bu işlem başvurunun mevcut durumuyla uyumlu değil.',
    zaten_kayitli: 'Bu başvuru zaten kayda dönüştürüldü.',
    donem_kurasi_var: 'Bu dönem için zaten bir kura var.',
    havuz_bos: 'Başvuru havuzu boş.',
    // G41 Görev 14 (TK-H) — save_family_group/save_class_request'in
    // spec §4.7 tablosunda YER ALMAYAN yeni Türkçe kodları.
    // Düzeltme turu 1 (B7) — `talep_bulunamadi` ÇIKARILDI: save_class_request
    // RPC'sinin gerçek 'delete' dalı bir talep bulunamazsa hata FIRLATMAZ
    // (idempotent no-op — 20260829140000_g41_tanim_rpc.sql TK-I yorumu,
    // `returning id into v_id` satır yoksa v_id NULL kalır, audit yine de
    // yazılır) — bu kod hiçbir zaman RPC'den GELMEZ, uydurma bir sözlük
    // girdisiydi.
    aile_grubu_bulunamadi: 'Aile grubu bulunamadı.',
    zaten_grupta: 'Bu başvuru zaten bir aile grubunda.',
    baglanti: 'İşlem şu anda yapılamıyor. Lütfen tekrar deneyin.',
    // G41 Kura v2 Görev 15 (§4.7 tablosu) — kilit/tören kontrol ekranının
    // KENDİ hata literalleri. `kilit_dogrulama`nın metni yalnız GENEL bir
    // toast'ta (details YOKSA) kullanılır — normal akışta bu kod HER ZAMAN
    // `LotteryLockError.details` ile birlikte gelir ve detay dialogu açılır
    // (draw-confirm-dialog.tsx), bu metin yalnız savunma amaçlıdır.
    kilit_dogrulama: 'Kilitlemeden önce düzeltilmesi gereken hatalar var.',
    toren_saati_gelmedi: 'Tören saati henüz gelmedi.',
    toren_saati_gecti: 'Tören saati geçtiği için kilit artık açılamaz; önce töreni erteleyin.',
    erteleme_araligi: 'Yeni tören saati en az 10 dakika sonrası olmalı.',
    beacon_erisilemedi: 'Dış rastgelelik kaynağına ulaşılamadı. Birazdan tekrar deneyin.',
    beacon_tutarsiz: 'Dış rastgelelik kaynağından tutarsız bir yanıt geldi. Birazdan tekrar deneyin.',
    beacon_suresi_dolmadi: 'Dış rastgelelik kaynağı için henüz beklenen süre dolmadı.',
    salon_gerekli: 'Salon girişi için 6 haneli sayı ve yöntem gerekli.',
    gecersiz_payload: 'Kilitli liste artık geçerli havuzla eşleşmiyor.',
    kod_uretilemedi: 'Doğrulama kodu üretilemedi. Lütfen tekrar deneyin.',
    // G41 Kura v2 Görev 16 (§4.7 tablosu) — sonuçlar ekranının KENDİ hata
    // literalleri (yedek çağırma + kesin kayıt v2). `sinif_dolu`nun
    // BAĞLAMSAL (bekleyen_atanmis sayılı) metni `sonuclar.yedegiCagir.
    // doluDetay`/`sonuclar.enrollDialog.doluDetay` fonksiyonlarındadır (Görev
    // 16 düzeltme turu 1 B4 sonrası EF bu detayı GERÇEKTEN taşır) — bu GENEL
    // metin yalnız detay (savunma amaçlı, beklenmeyen bir durumda) YOKSA
    // düşülen yedek metindir.
    yedek_yok: 'Bu grupta terfi edebilecek bir yedek kalmadı.',
    yedek_bilet_sigmaz: 'Aile bileti, boşalan yer sayısına sığmıyor.',
    sinif_dolu: 'Bu sınıfın kapasitesi dolu.',
    bilinmeyen: HATA_GENEL,
  },
} as const;

// G41 Kura v2 Görev 15 (§4.7 "kilit_dogrulama.details[] kodları") — validate/
// lock akışının detay listesi Türkçe etiketleri. `*` uyarı kodları da AYNI
// sözlükte (hatalar/uyarılar TEK bir birleşik detay listesidir, yalnız
// `hatalar`/`uyarilar` DİZİSİ farklıdır — draw-confirm-dialog.tsx/lottery-
// validate-dialog.tsx bu ayrımı renk/başlıkla yapar, etiket AYNI kaynaktan).
export const KILIT_DETAY_ETIKETLERI: Record<string, string> = {
  havuz_bos: 'Başvuru havuzu boş.',
  toren_saati_yakin: "Tören saati şu andan en az 10 dakika sonrası olmalı.",
  yas_grubu_yok: 'Bazı adaylar hiçbir yaş grubuna uymuyor.',
  referans_tarihi_donem_disi: 'Referans tarihinin yılı dönemin ilk yılıyla uyuşmuyor.',
  referans_gunu_uyari: "Referans tarihi genellikle 30 Eylül olmalıdır.",
  aile_uye_sayisi: 'Bir aile grubunda tek üye kaldı (en az 2 üye gerekir).',
  aile_donem_farkli: 'Bir aile grubunun üyeleri farklı dönemlere ait.',
  dogrudan_kontenjan_asimi: 'Doğrudan yerleştirilen aday sayısı grup kontenjanını aşıyor.',
  kapasite_yetersiz: 'Grubun toplam sınıf kapasitesi kontenjanı karşılamıyor.',
  kaynastirma_sigmaz: 'Kaynaştırma öğrencisi sayısı sınıf başına tavanı aşıyor.',
  aile_ayni_sinif_sigmaz: "\"Aynı sınıf\" isteyen bir aile grubu tek bir sınıfa sığmıyor.",
  aile_ayni_gruplar_arasi: "\"Aynı sınıf\" isteyen bir aile grubunun üyeleri farklı yaş gruplarında.",
  ertelenmis_bayrak_yas_uyumsuz: "\"Ertelenmiş\" bayraklı bazı adayların yaşı 69-71 ay aralığı dışında.",
  kucuk_grup_kontenjani_mevzuat_uyarisi: 'Küçük yaş grubunda kontenjan aşımı var; mevzuata göre gözden geçirin.',
  kapasite_20_mevzuat_uyarisi: "Bir sınıfın kapasitesi 20'yi aşıyor.",
  sinif_lokasyon_uyumsuz: 'Bir sınıf kuranın lokasyonuyla uyuşmuyor ya da bulunamadı.',
  sinif_donem_uyumsuz: 'Bir sınıf kuranın dönemiyle (akademik yıl) uyuşmuyor.',
  sinif_birden_cok_grupta: 'Bir sınıf birden fazla yaş grubuna atanmış.',
  grup_sirasi_yas_azalan_degil: 'Yaş grupları büyükten küçüğe sıralanmalı.',
  ozel_kapasite_20: "Özel kurumlarda bir sınıfın kapasitesi 20'yi aşamaz.",
};

// KONTROLÖR EKİ (task-15-brief) — `ozel_kapasite_20`/`kapasite_20_mevzuat_
// uyarisi` sınıf kapasitesi sorunudur; detay dialogu bu iki koddan biri
// geldiğinde `class_id`'ye Sınıflar sayfasına yönlendiren bir bağlantı ekler
// (draw-confirm-dialog.tsx). Bu yardımcı hangi kodların "kapasite
// yönlendirmesi" GEREKTİRDİĞİNİ tek yerde tutar.
export const KAPASITE_YONLENDIRME_KODLARI = ['ozel_kapasite_20', 'kapasite_20_mevzuat_uyarisi'] as const;

// Etiket + bağlam (grup/aile/aday sayısı/sınıf) TEK Türkçe cümleye birleşir —
// lottery-validate-dialog.tsx VE draw-confirm-dialog.tsx (kilit_dogrulama
// hatası) AYNI fonksiyonu paylaşır.
export function kilitDetayMetni(detay: KilitDogrulamaDetay): string {
  const taban = KILIT_DETAY_ETIKETLERI[detay.code] ?? detay.code;
  const parcalar: string[] = [taban];
  if (detay.group) parcalar.push(`(Grup: ${detay.group})`);
  if (detay.family_no) parcalar.push(`(Aile: ${detay.family_no})`);
  if (detay.candidate_ids) parcalar.push(`(${detay.candidate_ids.length} aday)`);
  if (detay.class_id) parcalar.push(`(Sınıf: ${detay.class_id})`);
  return parcalar.join(' ');
}

export function mapLotteryError(error: unknown): string {
  if (error instanceof Error) {
    if (error.message.includes('yetkisiz')) return LOTTERY_METIN.hatalar.yetkisiz;
    if (error.message.includes('gecersiz_girdi')) return LOTTERY_METIN.hatalar.gecersiz_girdi;
    if (error.message.includes('gecersiz_idempotency_key')) return LOTTERY_METIN.hatalar.gecersiz_idempotency_key;
    if (error.message.includes('idempotency_gerekli')) return LOTTERY_METIN.hatalar.idempotency_gerekli;
    if (error.message.includes('kura_bulunamadi')) return LOTTERY_METIN.hatalar.kura_bulunamadi;
    if (error.message.includes('basvuru_bulunamadi')) return LOTTERY_METIN.hatalar.basvuru_bulunamadi;
    if (error.message.includes('sinif_bulunamadi')) return LOTTERY_METIN.hatalar.sinif_bulunamadi;
    if (error.message.includes('kura_kilitli')) return LOTTERY_METIN.hatalar.kura_kilitli;
    if (error.message.includes('kura_onaylandi')) return LOTTERY_METIN.hatalar.kura_onaylandi;
    if (error.message.includes('kura_onaysiz')) return LOTTERY_METIN.hatalar.kura_onaysiz;
    if (error.message.includes('gecersiz_durum')) return LOTTERY_METIN.hatalar.gecersiz_durum;
    if (error.message.includes('zaten_kayitli')) return LOTTERY_METIN.hatalar.zaten_kayitli;
    if (error.message.includes('donem_kurasi_var')) return LOTTERY_METIN.hatalar.donem_kurasi_var;
    if (error.message.includes('havuz_bos')) return LOTTERY_METIN.hatalar.havuz_bos;
    if (error.message.includes('aile_grubu_bulunamadi')) return LOTTERY_METIN.hatalar.aile_grubu_bulunamadi;
    if (error.message.includes('zaten_grupta')) return LOTTERY_METIN.hatalar.zaten_grupta;
    // G41 Kura v2 Görev 15 — kilit/tören kontrol ekranının hata kodları.
    if (error.message.includes('kilit_dogrulama')) return LOTTERY_METIN.hatalar.kilit_dogrulama;
    if (error.message.includes('toren_saati_gelmedi')) return LOTTERY_METIN.hatalar.toren_saati_gelmedi;
    if (error.message.includes('toren_saati_gecti')) return LOTTERY_METIN.hatalar.toren_saati_gecti;
    if (error.message.includes('erteleme_araligi')) return LOTTERY_METIN.hatalar.erteleme_araligi;
    if (error.message.includes('beacon_erisilemedi')) return LOTTERY_METIN.hatalar.beacon_erisilemedi;
    if (error.message.includes('beacon_tutarsiz')) return LOTTERY_METIN.hatalar.beacon_tutarsiz;
    if (error.message.includes('beacon_suresi_dolmadi')) return LOTTERY_METIN.hatalar.beacon_suresi_dolmadi;
    if (error.message.includes('salon_gerekli')) return LOTTERY_METIN.hatalar.salon_gerekli;
    if (error.message.includes('gecersiz_payload')) return LOTTERY_METIN.hatalar.gecersiz_payload;
    if (error.message.includes('kod_uretilemedi')) return LOTTERY_METIN.hatalar.kod_uretilemedi;
    // G41 Kura v2 Görev 16 — yedek çağırma/kesin kayıt v2 hata kodları.
    if (error.message.includes('yedek_bilet_sigmaz')) return LOTTERY_METIN.hatalar.yedek_bilet_sigmaz;
    if (error.message.includes('yedek_yok')) return LOTTERY_METIN.hatalar.yedek_yok;
    if (error.message.includes('sinif_dolu')) return LOTTERY_METIN.hatalar.sinif_dolu;
    if (error.message.includes('Failed to fetch')) return LOTTERY_METIN.hatalar.baglanti;
  }
  return LOTTERY_METIN.hatalar.bilinmeyen;
}
