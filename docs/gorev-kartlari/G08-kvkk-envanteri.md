## G08 · KVKK/GDPR veri envanteri

**TİP:** Keşif · **Senin maddin:** 15 · **Oturum:** 2

```
GÖREV: Uygulamanın işlediği tüm kişisel verilerin envanterini çıkar ve
koruma eksiklerini tespit et. Hiçbir dosyayı DEĞİŞTİRME.

ÖZEL DİKKAT
Bu bir anaokulu uygulaması. İşlenen verilerin önemli bölümü çocuklara aittir
ve içinde sağlık verisi (alerji, kronik hastalık, ilaç, engel durumu,
beslenme kısıtı) bulunma ihtimali yüksektir. KVKK'da sağlık verisi "özel
nitelikli kişisel veri" kategorisindedir ve normal kişisel veriden daha ağır
korumaya tabidir. Bu tür alanları ayrıca işaretle.

ADIMLAR
1. VERİ HARİTASI — her tablo ve kolon için:
   | Tablo | Kolon | Veri kategorisi | Veri sahibi | Özel nitelikli mi | Nerede toplanıyor | Nerede gösteriliyor | Kimler erişiyor |
   Veri kategorileri: kimlik (ad, TCKN, doğum tarihi), iletişim (telefon,
   e-posta, adres), sağlık, eğitim/başarı, finansal (aidat, IBAN),
   görsel (fotoğraf, video), konum, işlem güvenliği (IP, log)
2. ERİŞİM ANALİZİ — her tablo için:
   | Tablo | RLS açık mı | Politika sayısı | Politika özeti | Rol bazlı erişim doğru mu | Bulgu |
   Özellikle şunu kontrol et: bir veli başka bir velinin/çocuğun verisine
   erişebiliyor mu? Bir öğretmen kendi sınıfı dışına erişebiliyor mu?
3. MASKELEME DURUMU:
   | Alan | Nerede gösteriliyor | Şu an tam mı görünüyor | Maskelenmeli mi | Önerilen maskeleme |
   Kontrol edilecekler: TCKN, telefon, IBAN, adres, doğum tarihi, sağlık notu.
   Ayrıca: log kayıtları, konsol çıktıları (console.log), hata mesajları,
   analitik olayları, dışa aktarma dosyaları, e-posta/SMS içerikleri.
4. AÇIK EKSİKLER — şunların uygulamada var olup olmadığını kontrol et:
   - Aydınlatma metni (nerede, ne zaman gösteriliyor)
   - Açık rıza mekanizması, özellikle fotoğraf/video paylaşımı için
   - Rıza kaydının veritabanında tutulup tutulmadığı (kim, ne zaman, hangi
     metin sürümü için onay verdi)
   - Veri sahibi başvuru yolu (silme, düzeltme, taşıma talebi)
   - Saklama süresi ve otomatik imha mekanizması
   - Erişim/işlem log kaydı (kim hangi kişisel veriye ne zaman baktı)
   - Çerez bildirimi
   - Verinin saklandığı sunucunun yurt dışı olup olmadığı ve yurt dışına
     aktarım durumu
   - Alt yükleniciler (Supabase, Netlify, SMS sağlayıcı, e-posta sağlayıcı)
     listesi ve her birinin ne veri gördüğü
5. BULGU LİSTESİ — önem sırasına göre:
   | # | Bulgu | Etkilenen veri | Önem (Kritik/Yüksek/Orta/Düşük) | Önerilen çözüm | Tahmini iş |

ÇIKTI
docs/audit/08-kvkk-envanteri.md

KABUL KRİTERLERİ
- [ ] Tüm tablolar veri haritasında
- [ ] Özel nitelikli veri içeren alanlar ayrıca işaretli
- [ ] Veli-veli ve öğretmen-sınıf izolasyonu ayrıca test edilmiş
- [ ] Alt yüklenici listesi çıkarılmış
- [ ] Hiçbir kaynak dosya değişmedi

YAPMA
- Hiçbir düzeltme yapma
- Hukuki metin (aydınlatma metni, rıza metni) yazma — bu görevde sadece
  var mı yok mu tespit ediyorsun
- "Uyumluyuz" veya "uyumlu değiliz" gibi hukuki hüküm verme; teknik bulgu yaz
```

**Not:** Bu kartın çıktısı teknik bir envanterdir, hukuki uygunluk görüşü değildir. Aydınlatma metni, açık rıza metni ve VERBİS kaydı gibi konularda son değerlendirmeyi bir hukukçuyla yapman gerekir.
