// features/classes/messages.ts
// §10.7: kullanıcıya görünen tüm metinler burada, JSX'e gömülmez.
// /classes (Görev 5) ve /classes/:id (Görev 6) ekranlarının metinleri —
// bu görevde (Görev 4) ekranlar YOK, yalnız o ekranların tüketeceği
// sözlük üretiliyor (settings/messages.ts ile aynı kalıp).

export const CLASSES_METIN = {
  liste: {
    baslik: 'Sınıflar',
    // G93-D-1 Görev A1 — /classes PageContainer description'ı (Dalga E'de
    // bağlanır; bu koşuda route dosyasına DOKUNULMAZ).
    aciklama: 'Eğitim yılına göre sınıflar, kapasite ve öğretmen ataması.',
    bos: {
      baslik: 'Henüz sınıf yok',
      aciklama: 'İlk sınıf eklendiğinde liste burada görünür.',
      eylem: 'Sınıf Ekle',
    },
    yeniSinif: 'Sınıf Ekle',
  },
  detay: {
    // G113 dalga 1 (T9) — belge başlığı (sekme adı): sınıf adı YAZILMAZ, yalnız sayfa türü.
    belgeBasligi: 'Sınıf',
    duzenle: 'Düzenle',
    sinifiSil: 'Sınıfı Sil',
    bilgi: {
      yasGrubu: 'Yaş Grubu',
      egitimYili: 'Eğitim Yılı',
      doluluk: 'Doluluk',
    },
    ogretmenler: {
      baslik: 'Öğretmenler',
      kaldir: 'Kaldır',
      ata: 'Ata',
      secEtiket: 'Öğretmen seç',
      secBos: 'Önce Personel sayfasından öğretmen ekleyin.',
      secBosLink: 'Personel sayfasına git',
      atanmadi: 'Öğretmen atanmadı',
    },
    // Görev 9 — "Sınıfın Çocukları" bölümü. Bölüm sınıf ekranında ama içerik
    // çocuk (orkestra kararı, task-9 brief bağlamı): metinler yine de
    // CLASSES_METIN'de kalır (ekranın sahibi classes), CHILDREN_METIN'e
    // TAŞINMAZ — yalnız childAge/formatYas hesap yardımcıları
    // features/children'dan içe aktarılır (DRY, tekrar YAZILMAZ).
    cocuklar: {
      baslik: 'Sınıfın Öğrencileri',
      bos: 'Bu sınıfta henüz öğrenci yok',
      ekle: 'Öğrenci Ekle',
      tumunuGor: 'Tümünü öğrenci listesinde gör',
    },
  },
  form: {
    // baslikYeni YOK — liste.yeniSinif ("Yeni Sınıf") oluşturma dialog
    // başlığı olarak zaten kullanılıyor (G5); baslikDuzenle Görev 6'da
    // ClassFormDialog'un düzenleme modu için eklendi.
    baslikDuzenle: 'Sınıfı Düzenle',
    alanlar: {
      name: { etiket: 'Sınıf Adı' },
      ageGroup: { etiket: 'Yaş Grubu' },
      capacity: { etiket: 'Kapasite' },
      academicYear: { etiket: 'Eğitim Yılı' },
      // Sabah/Öğle grubu (Dalga 0.5 Görev 4 — üst panel sayaçları).
      shift: {
        etiket: 'Grup',
        secenekler: {
          belirtilmedi: 'Belirtilmedi',
          sabah: 'Sabah Grubu',
          ogle: 'Öğle Grubu',
        },
      },
      // G20 Faz 4C — yalnız 2+ kampüslü okulda görünür ve zorunludur
      // (class-form-dialog.tsx onSubmit'te UI-seviyesi doğrulama — şema
      // kendisi nullable, bkz. packages/shared/src/classes.ts yorumu).
      locationId: {
        etiket: 'Kampüs',
        placeholder: 'Kampüs seç',
        gerekli: 'Kampüs seçimi gerekli',
      },
    },
    kaydet: 'Kaydet',
    basariliOlustur: 'Sınıf oluşturuldu.',
    basariliGuncelle: 'Sınıf güncellendi.',
  },
  sil: {
    baslik: 'Sınıfı sil',
    aciklama: 'Bu sınıf silinsin mi? Sınıf arşivlenir ve listelerde görünmez.',
    onayla: 'Sil',
    vazgec: 'Vazgeç',
    basarili: 'Sınıf silindi.',
  },
  kapasiteAsimi: 'Kapasite aşıldı',
  // G88 Dalga D — /classes yıl Select'i + geçmiş yıl kart rozeti.
  yil: {
    etiket: 'Eğitim yılı',
    tumYillar: 'Tüm yıllar',
    gecmisYil: 'Geçmiş yıl',
    cariYil: 'Cari yıl',
  },
  hata: {
    baslik: 'Sınıflar yüklenemedi',
    aciklama: 'Tekrar deneyin. Sorun sürerse uygulamayı kapatıp yeniden açın.',
    tekrarDene: 'Tekrar dene',
    genel: 'Bir şeyler ters gitti. Lütfen tekrar deneyin.',
  },
  // G109 T10 — "Dışa aktar" menüsünün (Excel / CSV / PDF raporu) sınıf listesi tanımı
  // (features/classes/disa-aktarim.ts tüketir). `kolonlar` anahtar sırası sütun sırasıdır.
  // Veli telefonu ve e-postası BİLEREK yok (kişisel veri sınırı): birincil veli için yalnız
  // ad yazılır. Süzgeç özetindeki grup parçası (sabah / öğle) sınıf formunun sözcüklerini
  // kullanır (`form.alanlar.shift`: "Grup: Sabah Grubu"); burada ayrı bir grup sözlüğü YOKTUR.
  disaAktar: {
    belgeAdi: 'Sınıf Listesi',
    dosyaAdiGovdesi: 'sinif-listesi',
    kolonlar: {
      adSoyad: 'Ad Soyad',
      dogumTarihi: 'Doğum Tarihi',
      yas: 'Yaş',
      durum: 'Durum',
      birincilVeli: 'Birincil Veli',
    },
    filtre: {
      egitimYili: 'Eğitim yılı',
    },
    ozet: {
      mevcut: 'Mevcut',
      kapasite: 'Kapasite',
    },
    kapasiteYok: '—',
  },
  // Y4-5b F5 — sınıf telefon listesi (features/classes/components/telefon-listesi-modal.tsx).
  // Yukarıdaki `disaAktar` sınıf listesinin "telefon yok" kuralı SÜRER; bu ayrı çıktı veli
  // telefonu taşıdığı için her yazdırmadan önce kayıt yazar. Kayıt
  // hatasının metni Veliler dışa aktarmasıyla aynı kaynaktan gelir (guardians/disa-aktarim.ts
  // `veliHataMetni`). `yazdir` Y4-5b F1 ortak düğme adıdır.
  telefonListesi: {
    dugme: 'Telefon listesi',
    pencereBaslik: 'Telefon listesi',
    pencereAciklama:
      'Sınıftaki öğrencilerin velileri ve telefonları. Yazdırdığınızda bu çıktı okulun dışa aktarma kayıtlarına yazılır.',
    belgeAdi: 'Sınıf Telefon Listesi',
    sinif: 'Sınıf',
    kolonlar: {
      ogrenci: 'Öğrenci',
      veliAdi: 'Veli Adı',
      telefon: 'Telefon',
    },
    yazdir: 'Yazdır / PDF',
    kapat: 'Kapat',
    bos: 'Bu sınıfta telefonu kayıtlı veli yok.',
    hata: 'Telefon listesi yüklenemedi.',
    tekrarDene: 'Tekrar dene',
  },
} as const;

// Doluluk göstergesi "X / Y" (§11.2 #11) — kapasite yoksa yalnız çocuk
// sayısı gösterilir (Görev 5 davranışı).
export function formatDoluluk(childCount: number, capacity: number | null): string {
  return capacity == null ? `${childCount}` : `${childCount} / ${capacity}`;
}

// Kapasite aşımında UYARIR ama ENGELLEMEZ (§11.2 #11 AYNEN) — Görev 5/6
// warning Badge kararı bu bayrağa bakar.
export function isKapasiteAsimi(childCount: number, capacity: number | null): boolean {
  return capacity != null && childCount > capacity;
}

// Sınıf işlemlerinin fırlattığı düz `Error(kod)` nesneleri. Kalıp:
// features/children/messages.ts'teki `CHILDREN_HATA_MESAJLARI` + `mapChildError` (Record + `in`,
// includes() zinciri DEĞİL). Tanınmayan her hata (ör. politika reddi 42501) genel metne düşer.
const CLASSES_HATA_MESAJLARI: Record<string, string> = {
  yetkisiz: 'Bu işlem için yetkiniz yok.',
  gecersiz_girdi: 'Girilen bilgileri kontrol edin.',
};

export function mapClassError(error: unknown): string {
  if (error instanceof Error && error.message in CLASSES_HATA_MESAJLARI) {
    return CLASSES_HATA_MESAJLARI[error.message];
  }
  return CLASSES_METIN.hata.genel;
}
