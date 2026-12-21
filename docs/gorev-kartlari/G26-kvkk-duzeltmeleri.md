## G26 · KVKK/GDPR düzeltmeleri

**TİP:** Uygulama · **Senin maddin:** 15 · **Bağımlılık:** G08 onayım · **Oturum:** 3-4

```
GÖREV: docs/audit/08-kvkk-envanteri.md dosyasındaki bulguları çöz.

SIRA
Önem sırasına göre ve PARÇA PARÇA ilerle. Her önem seviyesi bitince dur,
bana rapor ver, devam onayı al. Hepsini tek seferde yapma.

1. ERİŞİM KONTROLÜ (Kritik)
- Eksik RLS politikalarını yaz
- Aşırı geniş politikaları daraltʼ
- Veli-veli, öğretmen-sınıf, lokasyon izolasyonunu her tabloda doğrula
- Her düzeltmeden sonra izolasyonun çalıştığını test et ve nasıl test
  ettiğini yaz

2. MASKELEME (Yüksek)
- Merkezi maskeleme yardımcı fonksiyonları oluştur:
  maskeleTC, maskeleTelefon, maskeleIBAN, maskeleAdres
- Liste ve tablo görünümlerinde varsayılan maskeli
- Tam değer sadece yetkili rol + tekil kayıt görünümünde
- Tam değer görüntüleme işlemini log'la
- Dışa aktarma (PDF/Excel) çıktılarında varsayılan maskeli;
  maskesiz çıktı ayrı yetki ve ayrı log gerektirsin

3. SIZINTI KAPATMA (Yüksek)
- console.log ile kişisel veri yazdıran tüm satırları temizle
- Hata mesajlarından tablo/kolon adı ve stack trace'i kaldır
- Üretim derlemesinde kaynak haritası (source map) kapalı olsun
- Analitik olaylarına kişisel veri gönderilmesin

4. RIZA ALTYAPISI (Yüksek)
- consents tablosu: kullanıcı, veri sahibi (öğrenci), rıza tipi
  (görsel paylaşımı, iletişim, sağlık verisi vb.), metin sürümü,
  onay tarihi, IP, geri çekme tarihi
- Rıza metninin sürümü tutulsun; metin değişirse yeni rıza gerekir
- Rıza geri çekilebilir olsun; geri çekilince ilgili işlem dursun
- Kayıt/başvuru akışına rıza adımı ekle

5. SAKLAMA VE İMHA (Orta)
- Her veri kategorisi için saklama süresi alanı
- Süresi dolan kayıtlar için imha/anonimleştirme mekanizması
- İmha kaydı log'lansın

6. VERİ SAHİBİ HAKLARI (Orta)
- Kullanıcının kendi verisini görme ekranı
- Veri dışa aktarma (taşınabilirlik) — makine okunabilir format
- Düzeltme talebi akışı
- Silme talebi akışı — hukuki saklama yükümlülüğü olan veriler için
  silme yerine erişim kısıtlama

7. ERİŞİM LOG'U (Orta)
- Kim, ne zaman, hangi öğrencinin hangi kişisel verisine erişti
- Log'lar değiştirilemez olsun
- Yöneticiye log görüntüleme ekranı

KABUL KRİTERLERİ
- [ ] Raporda Kritik ve Yüksek işaretli bulgu kalmadı
- [ ] Her tabloda RLS açık ve izolasyon test edildi
- [ ] Maskeleme merkezi fonksiyonlar üzerinden yapılıyor
- [ ] console.log ile kişisel veri yazdırılmıyor (grep ile doğrula)
- [ ] Rıza kayıtları sürümlü tutuluyor
- [ ] Erişim log'u çalışıyor
- [ ] npm run build hatasız

YAPMA
- Hepsini tek oturumda yapmaya çalışma
- Aydınlatma metni, açık rıza metni gibi hukuki metinleri sen yazma —
  altyapıyı kur, metin alanını boş bırak, ben hukukçuyla dolduracağım
- Mevcut veriyi silme veya anonimleştirme (üretim verisi üzerinde test yok)
- Uyumluluk beyanı yazma
```
