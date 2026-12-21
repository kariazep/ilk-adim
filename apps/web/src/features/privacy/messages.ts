import type { Role } from '@shared/roles';
import type { ConsentType, ConsentChannel, KvkkRequestType, KvkkRequestStatus, KvkkRequestKonusu } from './api';

// features/privacy/messages.ts — §10.7: kullanıcıya görünen tüm metinler
// burada, JSX'e gömülmez. İlk tüketicisi /settings/kayit/kvkk (Görev 8, §11.1 #36);
// bugün features/privacy dışında da tüketilir (children, lottery, guardians, data-export, ayarlar).
// PRIVACY_METIN — ölçüm 2026-10-06: giriş paketinde değil, ayrı messages chunk'ında (bundle bütçesi notu, task-8-brief "marj 2.38KB").

export const PRIVACY_METIN = {
  baslik: 'KVKK & Onaylar',
  hata: {
    baslik: 'Bilgiler yüklenemedi',
    aciklama: 'Tekrar deneyin. Sorun sürerse uygulamayı kapatıp yeniden açın.',
    tekrarDene: 'Tekrar dene',
  },
  cocukYok: {
    baslik: 'Henüz öğrenci kaydı yok',
    aciklama: 'Rıza kayıtlarını görebilmek için önce bir öğrenci eklenmeli.',
  },
  cocukSecici: {
    etiket: 'Öğrenci',
    placeholder: 'Bir öğrenci seç',
    secilmedi: 'Rıza kayıtlarını görüntülemek için bir öğrenci seçin.',
  },
  guncelDurum: {
    baslik: 'Güncel Durum',
  },
  turler: {
    photo: 'Fotoğraf',
    health_data: 'Sağlık Verisi',
    kvkk_aydinlatma: 'KVKK Aydınlatma',
  } satisfies Record<ConsentType, string>,
  // G16 — açıklamalar 07 raporu §4'ün onaylı sade metinleriyle değişti:
  // rızanın NE kapıladığını anlatır (teknik/hukuki tarif yerine sonuç);
  // features/settings/ayar-dizini.ts (arama endeksi) ile elle senkron.
  turAciklamalari: {
    photo: 'Rıza yoksa bu çocuk için fotoğraf yüklenemez.',
    health_data: 'Rıza yoksa sağlık bilgisi girilemez ve belgelere yazılmaz.',
    kvkk_aydinlatma: 'Aydınlatma metninin veliye ulaştığının kaydıdır.',
  } satisfies Record<ConsentType, string>,
  eylem: {
    rizaVer: 'Rıza Ver',
    geriCek: 'Geri Çek',
  },
  onayDialog: {
    verBaslik: 'Rıza ver',
    verAciklama: (tur: string) =>
      `${tur} için rıza kaydı oluşturulacak. Bu işlem tarihçede görünür kalır.`,
    verOnayla: 'Rıza Ver',
    geriCekBaslik: 'Rızayı geri çek',
    geriCekAciklama: (tur: string) =>
      `${tur} için verilmiş rıza geri çekilecek. Geri çekme de tarihçede görünür kalır.`,
    geriCekOnayla: 'Geri Çek',
  },
  basari: {
    verildi: 'Rıza kaydedildi.',
    geriCekildi: 'Rıza geri çekildi.',
  },
  // Y4-3 F4 / F5 — "Güncel Durum" satırındaki ıslak imza akışı: formu yazdır,
  // imzalı formu öğrencinin Evraklar sekmesine yükle, rızayı kaydet.
  rizaFormu: {
    dugme: 'Rıza formu yazdır',
    metinYok: 'Bu tür için yayımlanmış bir metin yok. Formu yazdırmak için önce Hukuki Metinler bölümünden metni yayımlayın.',
    evrakBaglantisi: "İmzalı formu Evraklar'a yükle",
    pencereBaslik: (tur: string) => `Rıza formu: ${tur}`,
    pencereAciklama:
      'Formu yazdırıp veliye imzalatın. İmzalı formu öğrencinin Evraklar sekmesine yükleyin, sonra rızayı bu sayfadan kaydedin.',
    formBaslik: (tur: string) => `${tur} rıza formu`,
    ogrenci: 'Öğrenci',
    metinSurumu: (surum: string, tarih: string) => `Metin sürümü: ${surum}, ${tarih}`,
    onayliyorum: 'Onaylıyorum',
    onaylamiyorum: 'Onaylamıyorum',
    veliAdSoyad: 'Veli adı soyadı',
    tarih: 'Tarih',
    imza: 'İmza',
    kapat: 'Kapat',
    yazdir: 'Yazdır',
    belgeAdi: (tur: string, cocuk: string) => `Rıza formu - ${tur} - ${cocuk}`,
  },
  tarihce: {
    baslik: 'Tarihçe',
    bos: 'Bu öğrenci için henüz bir rıza kaydı yok.',
    kolonlar: {
      tur: 'Tür',
      durum: 'Durum',
      metinSurumu: 'Metin Sürümü',
      kanal: 'Kanal',
      tarih: 'Tarih',
    },
    durumEtiketi: {
      verildi: 'Verildi',
      geriCekildi: 'Geri Çekildi',
    },
  },
  kanal: {
    panel: 'Panel',
    paper: 'Kağıt',
  } satisfies Record<ConsentChannel, string>,
  // Görev 4 (G26 Bölüm 6) — İŞLEVSEL bir metin: hukuki atıf/süre/uyumluluk
  // beyanı YOK (kart §4 bağlayıcı yasağı); `baslik` alanı arama çıpasıdır.
  disaAktarmaSilme: {
    baslik: 'Veri dışa aktarma ve silme talepleri',
    aciklama:
      'Bir velinin veri paketini öğrenci kartındaki "Veri paketi (KVKK)" düğmesiyle indirip kendisine teslim ' +
      'edebilirsiniz. Velinin ilettiği silme ve düzeltme taleplerini aşağıdaki "Veli Talepleri" bölümünde kaydedip ' +
      'sonuçlandırırsınız. ' +
      'Personel verisi için dışa aktarma bu ekrandan henüz yapılamıyor.',
  },
  // Görev 9 (Dalga 1) — "Veli Talepleri" bölümü: yöneticinin "Talep kaydet"
  // ile eklediği silme/düzeltme taleplerinin kuyruğu. Bekleyenler
  // üstte (fetchKvkkTalepleri'nin `status` alfabetik sıralaması — api.ts
  // başlık yorumu), İşle/Reddet diyaloğu ZORUNLU sonuç notu ister.
  veliTalepleri: {
    baslik: 'Veli Talepleri',
    // G16 — kart-altı tek cümlelik açıklama (ayar-dizini ile senkron).
    aciklama: 'Velilerin silme ve düzeltme taleplerini buradan sonuçlandırırsınız.',
    bos: {
      baslik: 'Henüz veli talebi yok',
      aciklama: 'Bir velinin silme ya da düzeltme talebini "Talep kaydet" ile eklediğinizde burada görünür.',
    },
    // G26 Bölüm 6 Görev 2 (D6) — talep özneli hâle geldi: `cocuk` çocuk
    // ad-soyadını, `veli` (kendi-veri talebi, childId null) veli ad-soyadını
    // alır.
    ozne: {
      cocuk: (ad: string) => `Öğrenci: ${ad}`,
      veli: (ad: string) => `Veli: ${ad}`,
    },
    // G26 Bölüm 6 Görev 2 (D7) — konu rozeti etiketleri.
    konular: {
      iletisim: 'İletişim bilgileri',
      kimlik: 'Kimlik bilgileri',
      saglik: 'Sağlık bilgileri',
      diger: 'Diğer',
    } satisfies Record<KvkkRequestKonusu, string>,
    turler: {
      silme: 'Silme',
      duzeltme: 'Düzeltme',
    } satisfies Record<KvkkRequestType, string>,
    durum: {
      bekliyor: 'Bekliyor',
      islendi: 'İşlendi',
      reddedildi: 'Reddedildi',
    } satisfies Record<KvkkRequestStatus, string>,
    eylem: {
      isle: 'İşle',
      reddet: 'Reddet',
      // G57 Dalga C Görev C1 (2.4, D4) — talep satırındaki üçüncü düğme:
      // yalnız `silme` + `childId===null` (velinin kendi kaydı) talebinde
      // görünür.
      veliSil: 'Veli kaydını sil',
    },
    sonucNotuEtiketi: 'Sonuç notu',
    dialog: {
      isleBaslik: 'Talebi işle',
      reddetBaslik: 'Talebi reddet',
      aciklama: (adSoyad: string, turEtiketi: string) =>
        `${adSoyad} için ${turEtiketi} talebi. Sonucu açıklayan bir not yazın; not kayıtta saklanır.`,
      notEtiketi: 'Sonuç notu',
      onaylaIsle: 'İşle',
      onaylaReddet: 'Reddet',
      vazgec: 'Vazgeç',
      // G57 Dalga C Görev C1 — "Veli kaydını sil" onay diyaloğu (tone="danger",
      // ConfirmDialog — resolveKvkkRequest'in Dialog'undan AYRI, sabit
      // title/description/confirmLabel biçimine sığar).
      veliSilBaslik: 'Veli kaydı silinsin mi?',
      veliSilAciklama: (ad: string) =>
        `${ad} adlı velinin kaydı silinecek. Bu işlem geri alınamaz. Velinin bir öğrenciye bağı varsa önce öğrenci kartından bağı kaldırın.`,
      onaylaVeliSil: 'Evet, sil',
    },
    // Y4-3 F6 — yöneticinin velinin ilettiği talebi kaydettiği pencere.
    talepKaydi: {
      dugme: 'Talep kaydet',
      baslik: 'Veli talebini kaydet',
      aciklama: 'Velinin ilettiği silme ya da düzeltme talebini kaydedin. Talep listeye "Bekliyor" olarak eklenir.',
      veliAra: 'Veli ara',
      veliAraYerTutucu: 'Ad, telefon ya da e-posta',
      veli: 'Veli',
      veliYok: 'Aramayla eşleşen veli yok.',
      cocuk: 'Öğrenci',
      cocukAciklama: 'Talep velinin kendi bilgileriyle ilgiliyse "Velinin kendisi" seçili kalsın.',
      cocukYok: 'Velinin kendisi',
      tur: 'Talep türü',
      konu: 'Konu',
      konuYok: 'Belirtilmedi',
      not: 'Not',
      notSayac: (n: number, enFazla: number) => `${n} / ${enFazla} karakter`,
      kaydet: 'Kaydet',
      vazgec: 'Vazgeç',
      basari: 'Talep kaydedildi.',
    },
    basari: {
      islendi: 'Talep işlendi.',
      reddedildi: 'Talep reddedildi.',
      // G57 Dalga C Görev C1 — soft_delete_guardian başarı toast'ı.
      veliSilindi: 'Veli kaydı silindi. Şimdi talebi "işlendi" olarak işaretleyebilirsiniz.',
    },
  },
  // G26 Bölüm 4 Görev 5 — hukuki metin yönetimi (owner düzenleyicisi) +
  // ortak gösterim modalı (DÖRT çağıran: child-form.tsx + health-card.tsx,
  // lottery/components/sihirbaz-adimlari.tsx [G45 Faz 3 — eski application-
  // form-dialog.tsx SİLİNDİ], hukuki-metin-duzenleyici.tsx [owner] — hepsi BU
  // sözlüğü tüketir; bu dört dosyanın KENDİ messages.ts'i yerine buradan içe
  // aktarılır: metin başka bir feature'ın sözlüğünden doğrudan gelebilir, iki
  // feature'ın API/mutasyon KATMANLARI birbirine bağımlı olmadığı sürece).
  hukukiMetin: {
    bolumBaslik: 'Hukuki Metinler',
    bolumAciklama: 'Aydınlatma ve açık rıza metinlerinin sürümlerini yönetin; her yeni sürüm ayrı bir kayıt olarak tutulur.',
    // Düzenleyici + üç dış bağlantı noktasında AYNI eylem — tek metin.
    metniOkuButonu: 'Metni Oku',
    aktifSurumBilgisi: (surum: string, tarih: string) => `Aktif sürüm: ${surum} · ${tarih}`,
    hicYayimlanmadi: 'Bu tür için henüz bir metin yayımlanmadı.',
    // Mevcut satır DÜZENLENEMEZ (legal_texts immutable, Görev 1 kararı) —
    // form her zaman YENİ bir sürüm üretir.
    duzenlenemezNotu: 'Yayımlanmış bir metin düzenlenemez. Her kayıtta yeni bir sürüm yayımlanır.',
    icerikEtiketi: 'Metin İçeriği',
    surumEtiketi: 'Sürüm Etiketi',
    surumYerTutucu: 'ör. v2 - 2026 güncellemesi',
    yayinlaButonu: 'Yeni Sürüm Yayınla',
    yayinlandiBildirimi: 'Yeni sürüm yayımlandı.',
    tarihceBaslik: 'Sürüm Tarihçesi',
    tarihceBos: 'Henüz yayımlanmış bir sürüm yok.',
    modal: {
      bosBaslik: 'Metin henüz yayımlanmadı',
      bosAciklama: 'Bu tür için henüz bir metin yayımlanmadı. Ayarlar > KVKK & Onaylar bölümünden yayımlayabilirsiniz.',
      surumBilgisi: (surum: string, tarih: string) => `Sürüm: ${surum} · ${tarih}`,
      // U2 (G31) — m.4/1-a "veri sorumlusunun kimliği" unsuru: metin JENERİK
      // kalır (K8, org adı gövdeye gömülmez), kimlik/iletişim BU gösterim
      // katmanında, canlı organizations verisinden render edilir.
      veriSorumlusuBaslik: 'Veri Sorumlusu',
      veriSorumlusuIletisimYok: 'İletişim bilgisi okul tarafından girilmemiş.',
    },
    // Yeniden onay bekleyenler — D3: BİLGİ amaçlı çalışma listesi, otomatik
    // kapatma/toplu geçersiz sayma YOK (eski sürümlü rızalar GEÇERLİ kalır).
    yenidenOnay: {
      baslik: 'Yeniden Onay Bekleyenler',
      aciklama:
        'Aşağıdaki rızalar eski bir metin sürümüyle verildi; metin güncellendiği için yeniden onay alınması önerilir. Bu liste yalnız bilgi amaçlıdır — hiçbir rıza otomatik olarak geçersiz sayılmaz ya da kapatılmaz.',
      bos: {
        baslik: 'Yeniden onay bekleyen yok',
        aciklama: 'Tüm açık rızalar güncel metin sürümüyle verilmiş.',
      },
      kolonlar: {
        tur: 'Tür',
        eskiSurum: 'Verildiği Sürüm',
        aktifSurum: 'Aktif Sürüm',
        tarih: 'Verildiği Tarih',
      },
      // G55 Dalga 3 (spec §5.4) — bölüm katlıyken başlığın yanında gösterilen
      // özet ("3 bekliyor"). Yalnız bekleyen sayısı >0 iken kullanılır.
      bekleyenOzet: (n: number) => `${n} bekliyor`,
    },
  },
  // G26 Bölüm 5 Görev 4 — "Saklama ve İmha" kartı: ayrılan çocuk kaydının
  // saklama süresi (retention_policies) + imha özet bilgisi (get_retention_
  // summary) + statik kategori envanteri. Yalnız İŞLEVSEL arayüz metni —
  // hukuki cümle/mevzuat atfı/uyumluluk beyanı/önerilen süre değeri YAZILMAZ
  // (kart §4 bağlayıcı yasağı).
  //
  // İnceleme turu 1 (Important, kullanıcı kararı) — giriş alanı artık
  // KAYITLI değerle (retentionSummary.retentionMonths) DOLU gelir; sistem
  // hiçbir zaman kendiliğinden bir sayı ÖNERMEZ (yalnız kullanıcının kendi
  // kaydettiği değer geri gösterilir, politika yokken alan boş). Alanı ELLE
  // boşaltmak imhayı kapatmanın KASITLI yoludur — bu yüzden sayfayı açıp
  // hiçbir şey yazmadan Kaydet'e basmak artık politikayı SESSİZCE kapatmaz
  // (dolu gelen alan zaten mevcut değeri taşır).
  //
  // Y7-3 (kart A5) — süresi dolan kayıtlar kendiliğinden silinmez: yönetici
  // aynı bölümdeki "Bekleyen imha" kartından (features/masaustu/imha-karti.tsx,
  // metinleri MASAUSTU_METIN.imha) onaylar. Buradaki cümleler bunu söyler.
  saklama: {
    baslik: 'Saklama ve İmha',
    aciklama:
      'Ayrılan bir öğrencinin kaydının ne kadar süre tutulacağını belirleyin. Süresi dolan kayıtlar siz onayladığınızda silinir.',
    sureEtiketi: 'Ayrılan çocuk kaydının saklanma süresi (ay)',
    // İnceleme turu 1 (Minor) — 'ör. 12' süre-önerisi yasağının ruhuna
    // sürtünüyordu (belirli bir sayı çağrıştırıyor); nötr aralık ipucuna
    // çevrildi.
    surePlaceholder: '1-120',
    sureYardim: '1 ile 120 ay arasında bir değer girin. Alanı boş bırakıp kaydederseniz imha kapanır.',
    kapaliRozet: 'İmha Kapalı',
    acikRozet: 'İmha Açık',
    kaydet: 'Kaydet',
    basari: 'Saklama süresi kaydedildi.',
    // G26 Bölüm 7 Görev 4 (D6) — "İşlem günlüğü (audit)" kaydının saklama
    // süresi artık yapılandırılabilir (istemci AYRI bir alan/buton/onay
    // diyaloğu tutar, ama AYNI RPC'yi çağırır — `save_retention_policy`'ye
    // `dataCategory: 'islem_kaydi'` ile gider). Buton metni bilerek
    // `kaydet`'ten FARKLI ("Kaydet" tek başına iki ayrı buton için
    // belirsizleşirdi) — açıklama/onay metinleri `onayDialog`un AYNASI.
    islemSureEtiketi: 'İşlem kaydının (audit) saklanma süresi (ay)',
    islemSureYardim: '1 ile 120 ay arasında bir değer girin. Alanı boş bırakıp kaydederseniz imha kapanır.',
    islemKaydet: 'İşlem Kaydını Kaydet',
    islemBasari: 'İşlem kaydı saklama süresi kaydedildi.',
    ozet: {
      imhaBekleyen: 'İmha bekleyen',
      yaklasan: 'Yaklaşan',
      ayrilmisSilinmemis: 'Ayrılmış, silinmemiş',
      kuyrukBekleyen: 'Kuyrukta bekleyen',
      sonImha: 'Son imha',
      // G26 Bölüm 7 Görev 4 — işlem kaydı (audit) saklama sayaçları.
      islemKaydiSatir: 'İşlem kaydı satırı',
      islemKaydiImhaBekleyen: 'İşlem kaydı imha bekleyen',
      islemKaydiSonImha: 'Son işlem kaydı imhası',
    },
    // G57 Dalga D Görev D3 (2.1, D1) — "Kuyrukta bekleyen" sayacının altındaki
    // düğme: imha kuyruğunu (`purge_queue`) storage'da fiilen işleyen
    // `purge-storage` Edge Function'ını yönetici tetikler (cron/pg_net YOK
    // — D1 kararı). Yalnız İŞLEVSEL metin — hukuki cümle/mevzuat atfı YOK
    // (kart §4 bağlayıcı yasağı, `saklama` bölümüyle AYNI ilke). Y7-3 (G12) —
    // imha onayı aynı işlevi kendisi çağırır; düğme, o adım yarıda kalırsa
    // işi tamamlar.
    kuyruk: {
      isle: 'Bekleyen dosyaları sil',
      aciklama:
        'Silinen öğrencilerin dosyaları önce kuyruğa alınır; bu düğme kuyruktaki dosyaları depolamadan kalıcı olarak siler.',
      sonuc: (silinen: number, kalan: number) =>
        kalan > 0
          ? `${silinen} dosya silindi, ${kalan} dosya bekliyor. Tekrar çalıştırın.`
          : `${silinen} dosya silindi. Kuyruk boş.`,
      hata: 'Dosyalar silinemedi. Biraz sonra tekrar deneyin.',
    },
    sonImhaYok: '—',
    onayDialog: {
      baslik: 'Saklama süresini kaydet',
      aciklamaAc: (ay: number) =>
        `Süre ${ay} ay olarak kaydedilecek ve imha AÇILACAK. Bu süreyi dolduran kayıtlar, siz onayladığınızda geri alınamaz biçimde silinir.`,
      aciklamaKapat: 'Süre boş bırakıldı; kaydederseniz imha KAPATILACAK. Kayıtlar süre dolduğunda silinmeyecek.',
      // İnceleme turu 1 (Important, inceleyici önerisi) — tek bir nötr
      // "Onayla" yerine YÖNE GÖRE ayrışan iki onay metni: iki yön yalnız
      // açıklama paragrafıyla değil, buton metniyle de ayrılsın.
      onaylaAc: 'Süreyi Kaydet',
      onaylaKapat: 'İmhayı Kapat',
      vazgec: 'Vazgeç',
    },
    // G26 Bölüm 7 Görev 4 — işlem kaydı alanının onay diyaloğu, `onayDialog`
    // İLE AYNI kalıp (yöne göre ayrışan açıklama+buton metni). Dialog içi
    // butonlar HER ZAMAN `within(dialog)` ile sorgulanır (yalnız tek diyalog
    // açık olabilir) — bu yüzden `onaylaAc`/`onaylaKapat` metinlerini
    // `onayDialog`la AYNI tutmak güvenli (üstteki tetikleyici buton
    // `islemKaydet` ile zaten ayrışıyor).
    islemOnayDialog: {
      baslik: 'İşlem kaydı saklama süresini kaydet',
      aciklamaAc: (ay: number) =>
        `Süre ${ay} ay olarak kaydedilecek ve imha AÇILACAK. Bu süreyi dolduran işlem kayıtları, siz onayladığınızda geri alınamaz biçimde silinir.`,
      aciklamaKapat: 'Süre boş bırakıldı; kaydederseniz imha KAPATILACAK. İşlem kayıtları süre dolduğunda silinmeyecek.',
      onaylaAc: 'Süreyi Kaydet',
      onaylaKapat: 'İmhayı Kapat',
      vazgec: 'Vazgeç',
    },
    kategoriTablo: {
      kolonlar: {
        kategori: 'Veri kategorisi',
        sure: 'Saklama süresi',
      },
      ayrilanCocuk: 'Ayrılan çocuk kaydı',
      ayrilanCocukSuresi: (ay: number) => `${ay} ay`,
      kuraBasvurusu: 'Kura başvurusu',
      kuraBasvurusuSuresi: 'Dönem sonu + 6 ay',
      geciciAnahtar: 'Geçici işlem anahtarları',
      geciciAnahtarSuresi: '24 saat',
      // G26 Bölüm 7 Görev 4 (T11) — statik "Süresiz" KALDIRILDI: kategori
      // artık yapılandırılabilir, ekran `ayrilanCocukSuresi(ay)`'ı (aynı
      // fonksiyon) yeniden kullanarak DİNAMİK gösterir (routes/settings/
      // kayit/kvkk.tsx).
      islemGunlugu: 'İşlem günlüğü (audit)',
      yedekler: 'Yedekler',
      yedeklerSuresi: 'Altyapı sağlayıcısında — ayrı yönetilir',
    },
  },
  // G26 Bölüm 7 Görev 3 — "İşlem ve Erişim Kayıtları" kartı: get_audit_entries
  // DEFINER RPC'sinin (org.audit — yalnız owner; G55 KARAR-022) salt-okunur
  // listesi. Yalnız İŞLEVSEL arayüz metni — hukuki cümle/süre/mevzuat atfı/
  // uyumluluk beyanı YAZILMAZ (kart §4 bağlayıcı yasağı, `saklama`
  // bölümüyle AYNI ilke).
  erisimKayitlari: {
    baslik: 'İşlem ve Erişim Kayıtları',
    aciklama: 'Kimin, ne zaman, hangi kayda eriştiğini buradan görebilirsiniz.',
    filtreler: {
      baslangic: 'Başlangıç tarihi',
      bitis: 'Bitiş tarihi',
      islem: 'İşlem türü',
      tumIslemler: 'Tümü',
      temizle: 'Filtreleri temizle',
    },
    kolonlar: {
      tarih: 'Tarih',
      kisi: 'Kişi',
      islem: 'İşlem',
      kayitTuru: 'Kayıt türü',
      ip: 'IP',
    },
    // Kişi sütunu üç dalı (D5, KESİN): aktör yoksa (cron/otomatik iş) sistem;
    // aktör varsa ama profili silinmişse/bulunamıyorsa nötr "bilinmiyor";
    // aksi halde aktörün adı.
    sistem: 'Sistem',
    aktorBilinmiyor: 'Bilinmiyor',
    kayitTuruBilinmiyor: 'Diğer',
    // G26 Bölüm 7 Görev 4 (Görev 3 inceleme devri, Küçük-1, opsiyonel) —
    // `AUDIT_ISLEM_ETIKETLERI` TypeScript'te `Record<AuditAction,string>`
    // olduğundan bugün derleme-anı zaten tam kapsamı garanti eder; bu nötr
    // yedek yalnız savunma derinliği (RETENTION_SUMMARY_VARSAYILAN İLE AYNI
    // ilke) — sunucudan gelen bir `action` değeri, herhangi bir nedenle,
    // istemcinin bildiği kataloğun ilerisinde kalırsa ekranda `undefined`
    // yerine bu metin görünür.
    islemBilinmiyor: 'Bilinmeyen işlem',
    ipYok: '—',
    dahaEski: 'Daha eski kayıtlar',
    bos: {
      baslik: 'Henüz bir erişim kaydı yok',
      aciklama: 'Bu okulda işlem ve erişim kayıtları oluştukça burada listelenecek.',
    },
    hata: {
      baslik: 'Kayıtlar yüklenemedi',
      aciklama: 'Tekrar deneyin. Sorun sürerse uygulamayı kapatıp yeniden açın.',
      tekrarDene: 'Tekrar dene',
    },
  },
  // G26 Bölüm 6 Görev 5 (D5) — "Sistemdeki Verilerim" bölümü:
  // routes/settings/hesabim/profil.tsx içinde TÜM roller için render edilen
  // salt-okunur bölüm (features/privacy/components/sistemdeki-verilerim.tsx).
  // Yalnız İŞLEVSEL arayüz metni — hukuki cümle/süre/mevzuat atfı YAZILMAZ
  // (kart §4 bağlayıcı yasağı, `saklama` bölümüyle AYNI ilke). İndirme
  // düğmesi metni YOK (personel veri paketi indirme v1.1 kapsamı, kart §6
  // YAPMA listesi — bu yüzden burada hiç bahsedilmez).
  sistemdekiVerilerim: {
    baslik: 'Sistemdeki Verilerim',
    aciklama: 'Hesabınızla ilgili sistemde tutulan bilgileri buradan görebilirsiniz.',
    hata: {
      baslik: 'Bilgiler yüklenemedi',
      aciklama: 'Tekrar deneyin. Sorun sürerse uygulamayı kapatıp yeniden açın.',
      tekrarDene: 'Tekrar dene',
    },
    belirtilmemis: 'Belirtilmemiş',
    profil: {
      baslik: 'Profil',
      adSoyad: 'Ad Soyad',
      eposta: 'E-posta',
    },
    // `uyelik` HER ZAMAN dolu gelir (org_members_select her rol için açık —
    // kart §1 RLS teyidi) — yine de tip `| null` (api.ts) olduğundan bileşen
    // koşullu render eder, bu sözlük her iki ihtimali de KARŞILAR.
    uyelik: {
      baslik: 'Üyelik',
      rol: 'Rol',
      durum: 'Durum',
      katilmaTarihi: 'Katılma Tarihi',
      rolEtiketleri: {
        owner: 'Kurucu',
        admin: 'Yönetici',
        teacher: 'Öğretmen',
        parent: 'Veli',
        accounting: 'Muhasebe',
      } satisfies Record<Role, string>,
      durumEtiketleri: { active: 'Aktif', suspended: 'Askıda' } satisfies Record<'active' | 'suspended', string>,
    },
    // Hukuki cümle DEĞİL — işlevsel bir sonraki-adım notu (kart §3.3 AYNEN).
    not: 'Bu bilgilerde bir hata varsa yöneticinize başvurun.',
  },
} as const;

// migration'ın (set_consent) fırlattığı düz `Error(kod)` — eski
// subscription/messages.ts `mapUpgradeError` (Y2-1'de silindi) ile AYNI kalıp
// ("includes", tam eşleşme DEĞİL).
const PRIVACY_HATA_MESAJLARI: Record<string, string> = {
  yetkisiz: 'Bu işlem için yetkiniz yok.',
  gecersiz_girdi: 'Girilen bilgileri kontrol edin.',
  bulunamadi: 'Öğrenci kaydı bulunamadı.',
  // G9 (D4, task-8-report.md devri) — set_consent bu kodu İKİ YÖNDEN fırlatır
  // (20260804110000_consents.sql): (a) grant'ta TOCTOU köşesi (unique_violation
  // yakalandı ama açık satır artık yok — kuramsal/nadir) VE (b) revoke'ta
  // kapatılacak açık satır YOK (çift tıklama/eski sekme — gerçek dünyada çok
  // daha sık). Eski metin YALNIZ (b)'yi anlatıyordu ("zaten güncel durumda") —
  // (a)'da okununca anlamsızdı. LOTTERY_METIN.hatalar.gecersiz_durum İLE AYNI
  // yön-bağımsız ton ("mevcut durumla uyumlu değil") + somut bir sonraki adım.
  gecersiz_durum: 'Bu işlem rızanın güncel durumuyla uyumlu değil. Uygulamayı kapatıp yeniden açın ve tekrar deneyin.',
  // G26 Bölüm 5 Görev 3 — resolve_kvkk_request'in yeni doğrulama kapısı
  // (20260820120000_g26_saklama_rpc.sql:94-112): silme talebi çocuk hiç
  // silinmeden "işlendi" işaretlenemez (otomatik silme YOK — insan kararı
  // korunur). Mesaj bir sonraki adımı somut söyler.
  cocuk_silinmemis: 'Bu talebi "işlendi" yapmadan önce öğrencinin kaydı silinmiş olmalı. Önce öğrenci kaydını silin, sonra talebi işaretleyin.',
  // G26 Bölüm 6 Görev 2 — resolve_kvkk_request'in YENİ iki doğrulama kapısı
  // (20260821110000_g26_haklar_talep.sql). cocuk_silinmemis İLE AYNI ton —
  // yalnız işlevsel yönlendirme, hukuki süre/mevzuat cümlesi YOK.
  duzeltme_yapilmamis:
    'Bu talebi "işlendi" yapmadan önce ilgili kayıt gerçekten güncellenmiş olmalı. Önce kaydı düzeltin, sonra talebi işaretleyin.',
  veli_silinmemis: 'Bu talebi "işlendi" yapmadan önce velinin kaydı silinmiş olmalı. Önce veli kaydını silin, sonra talebi işaretleyin.',
  // G57 Dalga C Görev C1 — soft_delete_guardian'ın bağsızlık kapısı
  // (20260909140000_g57_soft_delete_guardian.sql): silinmemiş bir çocuğa
  // bağı olan veli silinemez.
  veli_bagli: 'Bu velinin bir öğrenciye bağı var. Önce öğrenci kartından bağı kaldırın, sonra tekrar deneyin.',
};

export function mapPrivacyError(error: unknown): string {
  if (error instanceof Error) {
    for (const [kod, mesaj] of Object.entries(PRIVACY_HATA_MESAJLARI)) {
      if (error.message.includes(kod)) return mesaj;
    }
  }
  return 'Bir şeyler ters gitti. Lütfen tekrar deneyin.';
}

// Y4-3 F6 — record_kvkk_request RPC'sinin düz `Error(kod)`u. mapPrivacyError'dan
// AYRI: `bulunamadi` burada veliyi, `gecersiz_girdi` veliye bağlı olmayan çocuğu
// ya da geçersiz alanı anlatır.
const KVKK_TALEP_KAYDI_HATA_MESAJLARI: Record<string, string> = {
  zaten_var: 'Bu veli için aynı türde bekleyen bir talep zaten var.',
  bulunamadi: 'Seçilen veli bulunamadı. Pencereyi kapatıp yeniden deneyin.',
  gecersiz_girdi: 'Seçilen öğrenci bu veliye bağlı değil ya da bir alan hatalı. Bilgileri kontrol edin.',
  yetkisiz: 'Bu işlem için yetkiniz yok.',
};

export function mapKvkkTalepKaydiError(error: unknown): string {
  if (error instanceof Error) {
    for (const [kod, mesaj] of Object.entries(KVKK_TALEP_KAYDI_HATA_MESAJLARI)) {
      if (error.message.includes(kod)) return mesaj;
    }
  }
  return 'Bir şeyler ters gitti. Lütfen tekrar deneyin.';
}

// G26 Bölüm 4 Görev 5 — save_legal_text RPC'sinin (20260819100000_g26_riza_
// sema.sql) fırlattığı düz `Error(kod)`. ⚠ mapPrivacyError'dan AYRI: kod
// kümesi farklı (save_legal_text yalnız `yetkisiz`/`gecersiz_girdi` fırlatır,
// `bulunamadi`/`gecersiz_durum` bu RPC'de YOK). `gecersiz_girdi` PRATİKTE
// yalnız mükerrer sürüm çakışmasıdır — hukuki-metin-duzenleyici.tsx'in kendi
// yerel zod şeması (surum 1-40/icerik 1-20000) submit ÖNCESİNDE DB CHECK'inin
// AYNASI olduğundan, RPC'ye ulaşan diğer `gecersiz_girdi` yolları (boş alan/
// aşırı uzunluk/geçersiz tip) pratikte imkansız hale gelir — geriye kalan tek
// gerçekçi sebep `legal_texts_surum_unique` çakışmasıdır.
const LEGAL_TEXT_HATA_MESAJLARI: Record<string, string> = {
  yetkisiz: 'Bu işlem için yetkiniz yok.',
  gecersiz_girdi: 'Bu sürüm adı zaten kullanılmış. Farklı bir sürüm adı deneyin.',
};

export function mapLegalTextError(error: unknown): string {
  if (error instanceof Error) {
    for (const [kod, mesaj] of Object.entries(LEGAL_TEXT_HATA_MESAJLARI)) {
      if (error.message.includes(kod)) return mesaj;
    }
  }
  return 'Bir şeyler ters gitti. Lütfen tekrar deneyin.';
}

// "dd.MM.yyyy HH:mm" — İstanbul saat dilimi. Küçük yerel yardımcı
// (paylaşılan bir modül YOK, feature dosyaları birbirine İTHAL ETMEZ —
// teknik-mimari §9.5).
export function formatIstanbul(iso: string | null): string {
  if (!iso) return '—';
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
