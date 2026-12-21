import { describe, expect, it } from 'vitest';
import { ANA_MESAJLAR } from '../src/mesajlar/ana.ts';

// Y6-3 kartı A3'teki metinler birebir.
const BEKLENEN = {
  uygulamaAdi: 'İLK ADIM',
  tamam: 'Tamam',
  kapatmaOnayi: {
    mesaj: 'Kaydedilmemiş değişiklikler var',
    ayrinti: 'Bu sayfadan çıkarsanız yaptığınız değişiklikler kaybolur.',
    kal: 'Sayfada kal',
    cik: 'Kaydetmeden çık',
  },
  kaydet: {
    baslik: 'Dosyayı kaydet',
    pdfBaslik: 'PDF olarak kaydet',
    pdfSuzgeci: 'PDF belgesi',
    varsayilanPdfAdi: 'belge',
    basarisiz: 'Dosya kaydedilemedi',
    basarisizAyrinti: 'Seçtiğiniz klasöre yazılamadı. Başka bir klasör seçip yeniden deneyin.',
  },
  hata: {
    baslik: 'İLK ADIM açılamadı',
    arayuzYok: 'Uygulama dosyaları bulunamadı. Uygulamayı yeniden kurmanız gerekebilir.',
    beklenmeyen: 'Beklenmeyen bir hata oluştu. Uygulamayı kapatıp yeniden açın.',
    // Y8-1 kartı A3: arka ucun üç açılış hatası iletisi silindi (kapı sayfasındaki ekrana taşındı).
    // Y6-5 kartı A8: veri kökü güvenlik hataları.
    veriKokuGuvenilmez:
      'Uygulamanın veri klasörüne bu bilgisayardaki başka kullanıcılar da erişebiliyor. Verilerinizi korumak için uygulama açılmadı.',
    veriKokuIzin: 'Veri klasörünün erişim izinleri ayarlanamadı. Bilgisayarı yeniden başlatıp uygulamayı tekrar açın.',
  },
  // Y6-5 kartı A8: ilk kurulumda yaratılan tek kullanıcının adı.
  yoneticiAdi: 'Yönetici',
  // Y7-1 kartı G15: belge bilgisayarın programında açılamadığında.
  dosyaAc: {
    basarisiz: 'Belge açılamadı',
    // Y7-5 kartı A4: web dönemi "sayfayı yenileyip" anlatımı kalktı.
    okunamadi: 'Belge okunamadı. Lütfen yeniden deneyin.',
    turDesteklenmiyor: 'Bu tür belgeler bilgisayarda açılamıyor.',
    programYok: 'Bu bilgisayarda belgeyi açacak bir program bulunamadı.',
  },
  // Y7-5 kartı A4: tanılama dosyasının kayıt penceresi.
  tanilama: {
    baslik: 'Tanılama dosyasını kaydet',
    suzgec: 'Metin dosyası',
  },
  // Y8-3 kartı G12: yedek klasörünü seçme penceresi.
  yedek: {
    klasorBaslik: 'Yedek klasörünü seçin',
    klasorDugme: 'Bu klasörü seç',
  },
  // Y8-4 kartı G3: geri yüklenecek yedek dosyasını seçme penceresi.
  geriYukleme: {
    dosyaBaslik: 'Yedek dosyasını seçin',
    dosyaDugme: 'Bu yedeği seç',
    dosyaSuzgeci: 'İLK ADIM yedeği',
  },
};

function yapraklar(nesne: object, onek = ''): Array<[string, unknown]> {
  return Object.entries(nesne).flatMap(([ad, deger]): Array<[string, unknown]> =>
    deger !== null && typeof deger === 'object' ? yapraklar(deger, `${onek}${ad}.`) : [[`${onek}${ad}`, deger]],
  );
}

describe('ANA_MESAJLAR', () => {
  it('A3 ile birebir aynı (fazla ya da eksik anahtar yok)', () => {
    expect(ANA_MESAJLAR).toStrictEqual(BEKLENEN);
  });

  it('her değer boş olmayan, kırpılmış bir dize', () => {
    const hepsi = yapraklar(ANA_MESAJLAR);
    expect(hepsi.length).toBe(29);
    for (const [ad, deger] of hepsi) {
      expect(typeof deger, ad).toBe('string');
      expect((deger as string).trim(), ad).toBe(deger);
      expect((deger as string).length, ad).toBeGreaterThan(0);
    }
  });
});
