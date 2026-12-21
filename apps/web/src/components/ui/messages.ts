// apps/web/src/components/ui/messages.ts — components/ui kataloğu: yaprak modül,
// features/ ithal ETMEZ (§9.4 md.3). Metinler taşındı, DEĞİŞMEDİ.
export const UI_METIN = {
  confirmDialog: { vazgec: 'Vazgeç' },
  button: { yukleniyor: 'Yükleniyor' },
  label: { zorunlu: '(zorunlu)' },
  // G93-E — ortak yazdırma antet bileşeninin (components/ui/yazdirma-anteti.tsx)
  // sabit etiketleri.
  yazdirma: {
    tarih: 'Tarih',
    filtre: 'Filtre',
    filtreYok: 'Filtre uygulanmadı',
  },
  // G109 — ortak dışa aktarma menüsü (disa-aktar-menusu.tsx) ve yazdırma tablosu metinleri.
  disaAktar: {
    tetik: 'Dışa aktar',
    excel: 'Excel dosyası (.xlsx)',
    csv: 'CSV dosyası (.csv)',
    pdf: 'PDF raporu (yazdır)',
    pdfKaydet: 'PDF raporu (kaydet)', // masaüstü
    pdfKaydedildi: 'PDF kaydedildi.',
    hata: 'Dosya oluşturulamadı. Lütfen tekrar deneyin.',
    bos: 'Dışa aktarılacak kayıt yok',
    yuklenemedi: 'Veriler yüklenemedi',
    yukleniyor: 'Veriler yükleniyor',
    kayitYok: 'Dışa aktarılacak kayıt yok',
    bosDeger: '—',
    tavan: (n: number) => `İlk ${n.toLocaleString('tr-TR')} kayıt aktarıldı; listeyi süzerek daraltın.`,
    toplamKayit: (n: number) => `Toplam ${n.toLocaleString('tr-TR')} kayıt`,
  },
  // G113 — SekmeCubugu taşma okları (sekme-cubugu.tsx) erişilebilir adları.
  sekmeCubugu: { onceki: 'Önceki sekmeler', sonraki: 'Sonraki sekmeler' },
  // G113 — DatePicker v2 (date-picker.tsx): tetik yer tutucusu ve yazarak giriş metinleri.
  datePicker: {
    sec: 'Tarih seç',
    yazarakGir: 'Tarihi yazarak gir',
    bicim: 'gg.aa.yyyy',
    gecersiz: 'Geçerli bir tarih yazın (gg.aa.yyyy).',
  },
  // G113 — TarihAraligiSecici (tarih-araligi-secici.tsx) varsayılan alan etiketleri.
  tarihAraligi: { baslangic: 'Başlangıç', bitis: 'Bitiş' },
  // G113 — GunGezgini (gun-gezgini.tsx) grup adı ve düğme etiketleri.
  gunGezgini: {
    aria: 'Gün seçimi',
    onceki: 'Önceki gün',
    sonraki: 'Sonraki gün',
    bugun: 'Bugün',
  },
  // G113 — ortak hata bloğu (error-state.tsx): varsayılan başlık ve açıklama, yeniden
  // deneme düğmesi ve destek kodu satırı.
  hata: {
    baslik: 'Veriler yüklenemedi',
    aciklama: 'Tekrar deneyin. Sorun sürerse uygulamayı kapatıp yeniden açın.',
    tekrarDene: 'Tekrar dene',
    destekKodu: (kod: string) => `Destek kodu: ${kod}`,
  },
  // Y4-11a — UnauthorizedState (unauthorized-state.tsx) "kilitli" çeşidinin varsayılan başlığı ve açıklaması.
  kilitli: {
    baslik: 'Bu bölüm kilitli',
    aciklama: 'Sağlık bilgilerini açmak için bu bilgisayarda disk şifrelemesi açık olmalı.',
  },
  // G113 — SatirMenusu (satir-menusu.tsx) tetik düğmesinin erişilebilir adı: "{ad} için eylemler".
  satirMenusu: { aria: (ad: string) => `${ad} için eylemler` },
  // G113 — AracCubugu (arac-cubugu.tsx) dar görünümde süzgeç panelini açan düğmenin ve panel başlığının metni.
  aracCubugu: { suzgecler: 'Süzgeçler' },
  // G113 — KaydetCubugu (kaydet-cubugu.tsx) düğme etiketleri ve kirli form notu.
  kaydet: { kaydet: 'Kaydet', vazgec: 'Vazgeç', kaydedilmemis: 'Kaydedilmemiş değişiklikler var' },
  // G113 — ParaGirisi (para-girisi.tsx) birim eki ve örnek yer tutucu.
  para: { birim: '₺', ornek: '1.250,50' },
  // G113 — KpiHucre (kpi-seridi.tsx) hata durumunun varsayılan metni.
  kpi: { hata: 'Yüklenemedi' },
  // G113 — SayfaSekmeleri (sayfa-sekmeleri.tsx) nav'ının erişilebilir adı: "{grup} sekmeleri", ör. "Aidatlar sekmeleri".
  sayfaSekmeleri: { aria: (grup: string) => `${grup} sekmeleri` },
  // G113 T12 — DialogContent (dialog.tsx) ve SheetContent (sheet.tsx) kapatma düğmesinin erişilebilir adı.
  kapat: 'Kapat',
  // G113 T12 — AttendanceToggle (attendance-toggle.tsx) segment etiketleri; anahtarlar DB yoklama durumlarıdır.
  yoklama: { present: 'Geldi', absent: 'Gelmedi', late: 'Geç geldi', excused: 'İzinli' },
  // G113 T12 — ConsentBadge (consent-badge.tsx) foto-rıza durum etiketleri.
  riza: { granted: 'Rıza var', revoked: 'Geri çekildi', none: 'Rıza yok' },
  // G113 T12 — MoodPicker (mood-picker.tsx) seçenek etiketleri ve grubun erişilebilir adı.
  ruhHali: { happy: 'Mutlu', normal: 'Normal', sad: 'Üzgün', sick: 'Hasta' },
  ruhHaliGrubu: 'Duygu durumu',
  // G113 T12 — AdimPatikasi (adim-patikasi.tsx) ekran okuyucuya özel durum sözcükleri ve görünür sayısal özet:
  // "{tamam}/{toplam} tamamlandı".
  adimPatikasi: {
    tamam: 'tamamlandı',
    sirada: 'sırada',
    bekliyor: 'bekliyor',
    ozet: (tamam: number, toplam: number) => `${tamam}/${toplam} tamamlandı`,
  },
} as const;
