// features/summaries/messages.ts — G30 Faz 6: /ozet/ogretmen + /ozet/veli
// ekranlarının TÜM görünür metni (§10.7: koda gömülmez).
export const SUMMARIES_METIN = {
  hata: {
    baslik: 'Özet yüklenemedi',
    aciklama: 'Tekrar deneyin. Sorun sürerse uygulamayı kapatıp yeniden açın.',
    tekrarDene: 'Tekrar dene',
  },
  ogretmen: {
    baslik: 'Personel ve Sınıf Özeti',
    // G93-D-2 Görev 3 — /ozet/ogretmen PageContainer description'ı (BİREBİR, plan §KOŞU D-2).
    aciklama: 'Bugünün kadro, katılım ve rapor durumu.',
    bos: {
      baslik: 'Henüz gösterilecek veri yok',
      aciklama: 'Sınıf ve öğretmen ataması yapıldığında bugünün özeti burada görünür.',
    },
    kadro: {
      baslik: 'Öğretmen Kadrosu',
      ozet: (gorevde: number, izinli: number) => `${gorevde} görevde · ${izinli} izinli`,
    },
    raporOrani: {
      baslik: 'Bugünkü Rapor',
      hesaplanamadi: 'Bugün için henüz yoklama alınmadı.',
    },
    katilim: {
      baslik: 'Bugünkü Katılım',
      hesaplanamadi: 'Bugün için henüz yoklama alınmadı.',
    },
    mazeret: {
      baslik: 'Bekleyen Mazeret',
      link: 'Mazeretleri görüntüle',
    },
    uyari: {
      // "%s" yerine fonksiyon — sınıf adları virgülle birleştirilir.
      metin: (siniflar: string) => `Bugün izinli bir öğretmenin sınıfı var: ${siniflar}. Vekil ataması gerekebilir.`,
      link: 'İzinleri görüntüle',
    },
    tablo: {
      baslik: 'Sınıf Durumu',
      kolonlar: {
        ogretmen: 'Öğretmen',
        sinif: 'Sınıf',
        geldi: 'Geldi',
        izinli: 'İzinli',
        yok: 'Yok',
        gunlukRapor: 'Günlük Rapor',
        durum: 'Durum',
      },
      raporYazildi: 'Yazıldı',
      raporYazilmadi: 'Yazılmadı',
      ogretmenYok: 'Atanmamış',
    },
  },
  veli: {
    baslik: 'Veli ve Aidat Takibi',
    // G93-D-2 Görev 3 — /ozet/veli PageContainer description'ı; Y4-8 F11 metni.
    aciklama: 'Cari dönemin KVKK onayı ve aidat durumu.',
    bos: {
      baslik: 'Henüz gösterilecek veri yok',
      aciklama: 'Veli/öğrenci kaydı yapıldığında bu dönemin özeti burada görünür.',
    },
    kayit: {
      baslik: 'Kayıtlı Veli',
      // Y4-8 F11 — davet sayısı kalktı; kart yalnız veli sayısını yazar.
      ozet: (veli: number) => `${veli} veli`,
    },
    kvkk: {
      baslik: 'KVKK Onayı',
      bekleyen: (adet: number) => `Fotoğraf izni bekleyen ${adet}`,
    },
    aidat: {
      baslik: 'Aidatı Güncel',
      hesaplanamadi: 'Henüz fatura kaydı yok.',
    },
    // Y4-5a — "Günlük Akış Okuma Oranı" kartı ve "Veli Etkileşimi" bloğu
    // (mesaj okuma oranı) okundu izleriyle birlikte kalktı.
    ilgiGerektiren: {
      baslik: 'İlgi Gerektiren Veliler',
      // K-E2 (BAĞLAYICI) — ölçüt METİN OLARAK ekranda görünür.
      olcut: 'Şu ölçütlerden en az biri geçerli olan veliler listelenir: geciken aidat veya bekleyen KVKK onayı.',
      bos: 'Şu anda ilgi gerektiren veli yok.',
      sebep: {
        geciken_aidat: 'Geciken aidat',
        kvkk_bekliyor: 'Bekleyen KVKK onayı',
      } satisfies Record<'geciken_aidat' | 'kvkk_bekliyor', string>,
    },
  },
  // G109 T14 + T15 — "Dışa aktar" menüsünün (Excel / CSV / PDF raporu) Personel ve Sınıf Özeti
  // ile Veli ve Aidat Takibi tanımları (features/summaries/disa-aktarim.ts tüketir). Personel ve
  // Sınıf Özeti'nin sütun başlıkları ve rapor durumu etiketleri ekranla tek kaynaktan okunur
  // (ogretmen.tablo); burada yalnız dışa aktarmaya özgü metinler yaşar. `filtre.kampus` süzgeç
  // özetinin kampüs parçasıdır.
  disaAktar: {
    ogretmen: {
      belgeAdi: 'Personel ve Sınıf Özeti',
      dosyaAdiGovdesi: 'personel-ve-sinif-ozeti',
      filtre: { tarih: 'Tarih', kampus: 'Kampüs' },
      ozet: { gorevde: 'Görevdeki öğretmen', bekleyenMazeret: 'Bekleyen mazeret' },
    },
    veli: {
      belgeAdi: 'Veli ve Aidat Takibi',
      dosyaAdiGovdesi: 'veli-ve-aidat-takibi',
      kolonlar: { olcut: 'Ölçüt', deger: 'Değer' },
      olcut: {
        veliSayisi: 'Kayıtlı veli',
        kvkkBekleyen: 'Fotoğraf izni bekleyen',
        aidatGuncel: 'Aidatı güncel oranı',
      },
      filtre: { kampus: 'Kampüs' },
      hesaplanamadi: '—',
    },
  },
} as const;
