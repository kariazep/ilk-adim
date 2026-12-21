import { format } from 'date-fns';

// features/analytics/messages.ts — G87 Dalga B Sonnet-A (plan "Arayüzler",
// spec §0 K11-K15 + §3.2). `/reports/analytics` + Duyurular "Analitik"
// sekmesinin (Dalga C) PAYLAŞTIĞI metin ağacı — anahtar adları SÖZLEŞMEDİR
// (Sonnet-B bu Dalga'da PARALEL yazıyor, anahtar değişimi tsc'yi kırar).
// `@shared/analytics` (zod'lu) DEĞER olarak İTHAL EDİLMEZ — `date-fns`
// (zaten repo bağımlılığı, `components/ui/date-picker.tsx` da kullanır) bu
// kuralın DIŞINDA (yalnız `zod`a uzanan zincir yasak).

// 'YYYY-MM-DD' → 'dd.MM.yyyy' — `features/children/messages.ts:formatTarih`
// İLE AYNI yerel-takvim-bileşeni kalıbı (UTC PARSE YOK — `new Date(isoString)`
// saat dilimine göre bir gün kaydırabilir); BAĞIMSIZ bir kopya (cross-feature
// import AÇILMAZ, bu dosya kendi başına taşınabilir kalır).
function tarihKisa(isoTarih: string): string {
  const [yil, ay, gun] = isoTarih.split('-').map(Number);
  return format(new Date(yil, ay - 1, gun), 'dd.MM.yyyy');
}

export const ANALYTICS_METIN = {
  sayfa: {
    baslik: 'Analitik Raporlar',
    // G93-D-2 Görev 3 — /reports/analytics PageContainer description'ı
    // (BİREBİR, plan §KOŞU D-2; eski değer 118 karakterdi, D-1'de yasaklı
    // kalmıştı — bkz. D-1 durum notu).
    aciklama: 'Yoklama, öğrenci hareketi, iletişim ve finans verileri; dönem ve kampüse göre.',
    kampusEtiketi: 'Kampüs',
    tumKampusler: 'Tüm kampüsler',
  },
  donem: {
    etiket: 'Dönem',
    secenek: {
      buAy: 'Bu ay',
      gecenAy: 'Geçen ay',
      son3Ay: 'Son 3 ay',
      egitimYili: 'Eğitim yılı',
      ozel: 'Özel aralık',
    },
    baslangic: 'Başlangıç',
    bitis: 'Bitiş',
    kirpildi: 'Seçilen aralık çok geniş olduğu için en fazla 400 günlük bölüm gösteriliyor.',
    aralikOzeti: (from: string, to: string) => `${tarihKisa(from)} – ${tarihKisa(to)}`,
  },
  durum: {
    bos: 'Bu dönemde veri yok',
    bosAciklama: 'Seçtiğiniz dönem ve kampüs için henüz kayıtlı veri bulunmuyor.',
    hata: 'Veriler yüklenirken bir sorun oluştu',
    hataAciklama: 'Lütfen tekrar deneyin; sorun devam ederse teknik destek ile iletişime geçin.',
    tekrarDene: 'Tekrar dene',
  },
  delta: {
    etiket: 'önceki döneme göre',
    artis: 'artış',
    azalis: 'azalış',
    sabit: 'değişim yok',
    yok: 'karşılaştırma yok',
  },
  excel: {
    dugme: "Excel'e aktar",
    yoklama: {
      dosyaAdiGovdesi: 'yoklama-analitigi',
      sayfa: { seri: 'Günlük seri', siniflar: 'Sınıflar', devamsizlar: 'En çok devamsız' },
      kolon: {
        gun: 'Gün',
        present: 'Geldi',
        late: 'Geç geldi',
        excused: 'Mazeretli',
        absent: 'Devamsız',
        oran: 'Katılım oranı',
        sinif: 'Sınıf',
        kayit: 'Kayıtlı çocuk',
        cocuk: 'Çocuk',
        devamsiz: 'Devamsız gün',
        mazeretli: 'Mazeretli gün',
      },
    },
    ogrenci: {
      dosyaAdiGovdesi: 'ogrenci-hareketi-analitigi',
      sayfa: { seri: 'Yeni kayıt serisi', dagilim: 'Dağılım', doluluk: 'Sınıf doluluğu' },
      kolon: {
        ay: 'Ay',
        sayi: 'Sayı',
        kirilim: 'Kırılım',
        etiket: 'Etiket',
        sinif: 'Sınıf',
        kapasite: 'Kapasite',
        mevcut: 'Mevcut',
      },
    },
    kartlar: {
      dosyaAdiGovdesi: 'finans-kura-ozet-analitigi',
      sayfa: { ozet: 'Özet' },
      kolon: { olcut: 'Ölçüt', deger: 'Değer' },
    },
  },
  yoklama: {
    baslik: 'Yoklama',
    aciklama: 'Katılım oranı, işaretli günler ve onay bekleyen mazeretler.',
    katilimOrani: 'Katılım oranı',
    isaretliGun: 'İşaretli gün',
    mazeretBekleyen: 'Onay bekleyen mazeret',
    seriBaslik: 'Günlük katılım',
    siniflarBaslik: 'Sınıflara göre katılım',
    devamsizlarBaslik: 'En çok devamsız',
    kolon: {
      sinif: 'Sınıf',
      kayit: 'Kayıtlı çocuk',
      oran: 'Katılım oranı',
      cocuk: 'Çocuk',
      devamsiz: 'Devamsız gün',
      mazeretli: 'Mazeretli gün',
    },
    bos: 'Bu dönemde yoklama kaydı yok',
  },
  ogrenci: {
    baslik: 'Öğrenci hareketi',
    aciklama: 'Aktif çocuk sayısı, yeni kayıtlar ve dağılımlar.',
    aktif: 'Aktif çocuk',
    yeniKayit: 'Yeni kayıt',
    seriBaslik: 'Aylık yeni kayıt',
    durumBaslik: 'Duruma göre dağılım',
    yasGrubuBaslik: 'Yaş grubuna göre dağılım',
    kampusBaslik: 'Kampüse göre dağılım',
    dolulukBaslik: 'Sınıf doluluğu',
    kolon: { sinif: 'Sınıf', kapasite: 'Kapasite', mevcut: 'Mevcut' },
    kapasiteAsimi: 'Kapasite aşıldı',
    sinifsiz: 'Sınıfsız',
    kapasiteYok: 'Kapasite tanımlı değil',
    bos: 'Bu dönemde öğrenci hareketi verisi yok',
  },
  kartlar: {
    baslik: 'Finans ve kura',
    aciklama: 'Tahsilat oranı ve cari döneme ait kura özeti.',
    tahsilat: 'Tahsilat oranı',
    gecikmis: 'Gecikmiş fatura',
    kuraBaslik: 'Kura özeti',
    kuraBasvuru: 'Başvuru',
    kuraKontenjan: 'Kontenjan',
    kuraYerlesen: 'Yerleşen',
    kuraYok: 'Bu dönem için kura bulunmuyor',
    finansBag: 'Finans analitiğine git',
    kuraBag: 'Kura sonuçlarına git',
    bos: 'Bu dönemde finans/kura verisi yok',
  },
} as const;

// StatDelta'nın kendi (bağımsız) kopyası `components/ui/stat-delta.tsx`da
// yaşar (design-guard "ui yön bekçisi" — `components/ui/*` `features/`'ı
// ithal EDEMEZ); bu fonksiyon blokların (Sonnet-B) düz `oran` değerlerini
// (ör. `ozet.oran`) göstermesi İÇİNDİR.
export function yuzdeMetni(deger: number | null): string {
  if (deger === null) return '—';
  return `%${deger.toLocaleString('tr-TR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}`;
}
