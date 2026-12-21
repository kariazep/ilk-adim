// features/academic-year/messages.ts — G67-B Görev 2 (spec §4). Akademik yıl
// devri modülünün (`features/academic-year/`) TÜM ekran metinleri burada
// (§10.7: arayüz metni koda gömülmez) — Dalga C'nin sihirbaz ekranları
// (plan-adimi/karar-adimi/onizleme-adimi/devir-sonuc-adimi/devir-sihirbazi/
// cari-yil-karti/devir-gecmisi) BU sözlüğü tüketir; bu görevde henüz o
// bileşenler YOK (Dalga C), yalnız `api.ts`/`use-cari-yil.ts`'in VE
// gelecekteki ekranların TEK doğru kaynağı önceden hazırlanıyor
// (features/distribution/messages.ts G66 Dalga B kalıbı BİREBİR).
import type { DevirOzeti } from '@shared/yil-devri';

export const ACADEMIC_YEAR_METIN = {
  baslik: 'Eğitim Yılı',
  // G67-C Görev 2 (Sonnet-B) — sihirbazın genel amaçlı gezinme düğmeleri;
  // plan/karar adımlarının "İleri"si, önizlemenin "Geri"si ve sihirbaz
  // kabuğunun "Vazgeç"i AYNI üç etiketi paylaşır (Sonnet-A'nın bileşenleri +
  // Sonnet-B'nin devir-sihirbazi.tsx'i bu gruptan okur).
  dugmeler: {
    ileri: 'İleri',
    geri: 'Geri',
    vazgec: 'Vazgeç',
  },
  cariYil: {
    etiket: 'Cari eğitim yılı',
    kaynakAyar: 'Ayarlardan',
    kaynakTuretilmis: 'Bugünün tarihinden türetildi',
    elleDegistir: 'Elle değiştir',
    kaydet: 'Kaydet',
    vazgec: 'Vazgeç',
    gecersiz: 'Eğitim yılı 2026-2027 biçiminde olmalı',
    kaydedildi: 'Eğitim yılı güncellendi.',
    onay: {
      baslik: 'Eğitim yılı değiştirilsin mi?',
      aciklama: (eski: string, yeni: string): string => `Cari eğitim yılı ${eski} yerine ${yeni} olacak.`,
      onayla: 'Değiştir',
    },
  },
  devret: {
    dugme: 'Yeni yıla devret',
    devamEt: 'Taslaktan devam et',
    kilit: (yil: string): string => `${yil} için devir zaten uygulandı.`,
    aciklama: 'Sınıfları ve öğrencileri bir sonraki eğitim yılına taşıyın: yeni sınıf planı hazırlayın, çocuklar için terfi/mezun/ayrıldı kararları verin, önizleyip uygulayın.',
    // G80 K7 — sihirbaz açıkken son uygulanan devirden 30 günden az geçtiyse
    // gösterilen bilgilendirme (ENGELLEYİCİ DEĞİL, hiçbir düğmeyi kilitlemez).
    sonDevirYakin: (gun: number, yil: string): string =>
      `${yil} devri ${gun} gün önce uygulandı. Yeni bir devir başlatmak üzeresiniz; emin değilseniz vazgeçebilirsiniz.`,
  },
  gecmis: {
    baslik: 'Devir geçmişi',
    bos: 'Henüz bir devir yapılmadı.',
    satir: (from: string, to: string): string => `${from} → ${to}`,
    durum: {
      draft: 'Taslak',
      applied: 'Uygulandı',
    },
    ozet: (o: DevirOzeti): string => `${o.terfi} terfi, ${o.sinifsiz} sınıfsız, ${o.mezun} mezun, ${o.ayrildi} ayrıldı`,
  },
  adimlar: {
    plan: 'Sınıf planı',
    karar: 'Çocuk kararları',
    onizleme: 'Önizleme',
    sonuc: 'Sonuç',
  },
  plan: {
    baslik: 'Sınıf planı',
    aciklama: 'Yeni eğitim yılında hangi sınıflar olacak? Varsayılan olarak cari yılın sınıfları kopyalanır; satır ekleyip silebilir, düzenleyebilirsiniz.',
    sutunlar: {
      ad: 'Ad',
      kapasite: 'Kapasite',
      yasGrubu: 'Yaş grubu',
      kampus: 'Kampüs',
      vardiya: 'Vardiya',
      kaynak: 'Kaynak',
    },
    sinifEkle: 'Sınıf ekle',
    sil: 'Sil',
    kaynakYok: '—',
    // classes/messages.ts `alanlar.shift.secenekler` İLE AYNI üç etiket
    // (kampüs/vardiya Select'lerinin "seçilmedi" sentineli + iki vardiya adı)
    // — kopya YAZILMAZ, feature'lar birbirinin messages.ts'ini ithal etmez
    // (dosya başı yorumundaki ilke, plan.kurallar grubu İLE AYNI gerekçe).
    belirtilmedi: 'Belirtilmedi',
    vardiyaSecenekleri: {
      sabah: 'Sabah Grubu',
      ogle: 'Öğle Grubu',
    },
    dogrulama: {
      adBos: 'Sınıf adı gerekli.',
      adTekrar: 'Bu ad başka bir satırda kullanılıyor.',
      kapasiteAralik: 'Kapasite 0-200 arasında olmalı.',
      yasGrubuBicim: "Yaş grubu '3-4 yaş' biçiminde olmalı.",
      // G67-D2 (Sonnet-B) — çok kampüslü okulda plan satırında kampüs seçimi
      // ZORUNLU (bkz. use-devir.ts planHatalari yorumu + Sonnet-A'nın apply
      // RPC'sindeki AYNI kural, `gecersiz_girdi`).
      kampusGerekli: 'Kampüs seçin.',
    },
    bos: 'Plan boş: yalnız mezun/ayrılış devri yapılabilir.',
    // G67-C Görev 2 — satır hatası varken "İleri"nin neden kapalı olduğunu
    // anlatan durum metni (plan-adimi.tsx `role="status"`) + tablo hücrelerinin
    // erişilebilir adı (`aria-label`, satır/sütun bazlı) + satır silme düğmesinin
    // erişilebilir adı.
    ileriKilit: 'Devam etmeden önce satırlardaki hataları düzeltin.',
    alanEtiketi: (sutun: string, satirNo: number): string => `${satirNo}. satır — ${sutun}`,
    satirSilEtiketi: (satirNo: number): string => `${satirNo}. satırı sil`,
  },
  // G66 DISTRIBUTION_METIN.kural İLE AYNI DÖRT etiket + tavan alanı (kural
  // anahtarları `@shared/class-distribution`'ın `DagitimKurallar`ıyla
  // BİREBİR) — kopya YAZILMAZ, feature'lar birbirinin messages.ts'ini ithal
  // etmez (distribution/messages.ts başlık yorumu İLE AYNI ilke).
  kurallar: {
    cinsiyet: 'Cinsiyet dengesi',
    yas: 'Yaş dengesi',
    kardes: 'Kardeşler aynı sınıfta',
    ozelEgitimTavan: {
      etiket: 'Sınıf başına en çok özel eğitim öğrencisi',
      placeholder: 'Sınır yok',
    },
  },
  karar: {
    oneriUret: 'Öneri üret',
    yenidenUret: 'Yeniden üret',
    secenekler: {
      sinifsiz: 'Sınıfsız',
      mezun: 'Mezun',
      ayrildi: 'Ayrıldı',
    },
    kilit: {
      kapasite: 'Bu sınıfta yer yok.',
      yas_grubu: 'Bu sınıfın yaş grubuna uymuyor.',
    },
    bolumler: {
      mezun: 'Mezun',
      ayrildi: 'Ayrıldı',
      sinifsiz: 'Sınıfsız',
    },
    sinifKarti: {
      doluluk: (mevcut: number, kapasite: number | null): string =>
        kapasite == null ? `${mevcut}` : `${mevcut} / ${kapasite}`,
      kiz: 'Kız',
      erkek: 'Erkek',
      ozelEgitim: 'Özel eğitim',
    },
    satir: {
      yas: (yas: number): string => `${yas} yaş`,
      kardes: 'Kardeş',
      ozelEgitim: 'Özel eğitim',
      izinli: 'İzinli',
      // G67-C Görev 2 — karar Select'inin erişilebilir adı (karar-satiri.tsx
      // `aria-label`), öğrencinin ad soyadını taşır (attendance-detail-
      // sheet.tsx'teki "teslim eden" Select'i İLE AYNI "ad taşıyan aria-label" ilkesi).
      kararEtiketi: (ad: string): string => `${ad} — karar`,
    },
    taslakKaydet: 'Taslağı kaydet',
    kaydedildi: 'Taslak kaydedildi.',
    kapsamaDon: 'Plana dön',
    kapsamaDonOnay: {
      baslik: 'Plana dönülsün mü?',
      aciklama: 'Elle yaptığınız kaydedilmemiş kararlar kaybolur.',
      onayla: 'Dön',
    },
    // G67-C Görev 2 — henüz öneri üretilmemişken "İleri"nin neden kapalı
    // olduğunu anlatan durum metni (karar-adimi.tsx `role="status"`).
    ileriKilit: 'Önce öneri üretin.',
  },
  onizleme: {
    baslik: 'Önizleme',
    sayilar: {
      yeniSinif: 'Yeni sınıf',
      terfi: 'Terfi',
      sinifsiz: 'Sınıfsız',
      mezun: 'Mezun',
      ayrildi: 'Ayrıldı',
    },
    uyarilar: {
      doluSinif: (ad: string): string => `${ad} sınıfı dolu.`,
      yasGrubuYok: (ad: string): string => `${ad} sınıfının yaş grubu yazılmadı.`,
      sinifsizVar: (n: number): string => `${n} çocuk sınıfsız kalacak.`,
    },
    // G88-D (Sonnet-B) — mezun/ayrılış kararlı ve açık faturası olan
    // çocuklar için bilgilendirme uyarısı (onizleme-adimi.tsx). `baslik`
    // HAZIR BİÇİMLENMİŞ tutar STRING'i alır — para biçimlendirmesi (`@shared/
    // fees` `formatTutar`) ÇAĞIRANIN işidir, bu dosya `@shared/fees` DEĞER
    // importu YAPMAZ (yaprak kuralı, görev kartı ADIM 3).
    acikBorc: {
      baslik: (n: number, tutarMetni: string): string => `${n} çocuğun toplam ${tutarMetni} açık faturası var`,
      aciklama: 'Devir faturalara dokunmaz; bu çocukların açık faturaları olduğu gibi kalır.',
      aidatEkrani: 'Aidat ekranına git',
    },
    geriAlinamaz: 'Bu işlem geri alınamaz.',
    uygula: 'Uygula',
    onay: {
      baslik: 'Yıl devredilsin mi?',
      aciklama: (ozet: DevirOzeti, yeniSinif: number): string =>
        `${yeniSinif} yeni sınıf açılacak; ${ozet.terfi} öğrenci terfi edecek, ${ozet.sinifsiz} öğrenci sınıfsız kalacak, ${ozet.mezun} öğrenci mezun olacak, ${ozet.ayrildi} öğrenci ayrılmış sayılacak. Bu işlem geri alınamaz.`,
      onayla: 'Devret',
    },
  },
  sonuc: {
    metin: (ozet: DevirOzeti, yeniSinif: number, toYear: string): string =>
      `${toYear} eğitim yılına devredildi: ${yeniSinif} yeni sınıf, ${ozet.terfi} terfi, ${ozet.sinifsiz} sınıfsız, ${ozet.mezun} mezun, ${ozet.ayrildi} ayrıldı.`,
    siniflaraGit: 'Sınıflara git',
    dagitimaGit: 'Şube dağıtımına git',
    // G86-B (C8) — sonuç adımında yalnız `lottery.manage` yetkisiyle görünen
    // (özellik/paket kapısı Y2-1'de kalktı) isteğe bağlı gezinme düğmesi
    // (devir-sihirbazi.tsx).
    kuraGit: 'Kura dönemini aç',
    listeyeDon: 'Listeye dön',
    yeniDevir: 'Yeni devir',
  },
  // RPC'lerin (get_rollover_roster/save_academic_year_rollover/
  // apply_academic_year_rollover) fırlattığı 8 kod (spec §3.2 AYNEN).
  hatalar: {
    yetkisiz: 'Bu işlem için yetkiniz yok.',
    gecersiz_girdi: 'Girilen bilgileri kontrol edin.',
    gecersiz_durum: 'Bu devir artık geçerli değil (uygulanmış olabilir).',
    yil_uyumsuz: 'Cari eğitim yılı değişmiş. Uygulamayı kapatıp yeniden açın ve tekrar deneyin.',
    zaten_devredildi: 'Bu eğitim yılı için devir zaten uygulandı.',
    sinif_adi_cakisiyor: 'Yeni yılda aynı adı taşıyan bir sınıf var. Sınıf adlarını kontrol edin.',
    kapasite_asimi: 'Bir sınıfın kapasitesi aşılıyor. Kararları gözden geçirin.',
    yas_grubu_uyumsuz: 'Bir öğrenci sınıfın yaş grubuna uymuyor. Kararları gözden geçirin.',
    bilinmeyen: 'Bir şeyler ters gitti. Lütfen tekrar deneyin.',
  },
  bosDurum: {
    cocukYok: 'Bu eğitim yılında aktif ya da izinli öğrenci yok.',
    sinifYok: 'Bu eğitim yılında sınıf yok.',
  },
  hataDurumu: {
    baslik: 'Bilgiler yüklenemedi',
    aciklama: 'Tekrar deneyin. Sorun sürerse uygulamayı kapatıp yeniden açın.',
    // G67-C Görev 2 — egitim-yili.tsx'in hata durumu düğmesi (kampusler.tsx
    // LOCATIONS_METIN.hata.tekrarDene kalıbı AYNEN).
    tekrarDene: 'Tekrar dene',
  },
  yukleniyor: 'Yükleniyor…',
  kaydedilmemis: 'Kaydedilmemiş değişiklikleriniz var.',
} as const;

// RPC hata kodu → metin eşlemesi (features/distribution/messages.ts
// mapDistributionError kalıbı AYNEN: `Record<string, string>` + `error.message
// in KAYIT`, DEĞİL `.includes()` zinciri).
const ACADEMIC_YEAR_HATA_MESAJLARI: Record<string, string> = {
  yetkisiz: ACADEMIC_YEAR_METIN.hatalar.yetkisiz,
  gecersiz_girdi: ACADEMIC_YEAR_METIN.hatalar.gecersiz_girdi,
  gecersiz_durum: ACADEMIC_YEAR_METIN.hatalar.gecersiz_durum,
  yil_uyumsuz: ACADEMIC_YEAR_METIN.hatalar.yil_uyumsuz,
  zaten_devredildi: ACADEMIC_YEAR_METIN.hatalar.zaten_devredildi,
  sinif_adi_cakisiyor: ACADEMIC_YEAR_METIN.hatalar.sinif_adi_cakisiyor,
  kapasite_asimi: ACADEMIC_YEAR_METIN.hatalar.kapasite_asimi,
  yas_grubu_uyumsuz: ACADEMIC_YEAR_METIN.hatalar.yas_grubu_uyumsuz,
};

// distribution/messages.ts mapDistributionError İLE AYNI kalıp (tam kod eşlemesi).
export function mapRolloverError(error: unknown): string {
  if (error instanceof Error && error.message in ACADEMIC_YEAR_HATA_MESAJLARI) {
    return ACADEMIC_YEAR_HATA_MESAJLARI[error.message];
  }
  return ACADEMIC_YEAR_METIN.hatalar.bilinmeyen;
}
