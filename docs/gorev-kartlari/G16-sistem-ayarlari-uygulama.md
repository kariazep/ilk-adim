## G16 · Sistem ayarları yeniden yapılandırma

**TİP:** Uygulama · **Senin maddin:** 5 · **Bağımlılık:** G07 onayım · **Oturum:** 2

```
GÖREV: Sistem Ayarları modülünü onaylanan yeni yapıya göre yeniden kur.

ÖNCE OKU
docs/audit/07-sistem-ayarlari.md — onayladığım gruplama ve kaldırma listesi.

ADIMLAR
1. Ayarları onaylanan gruplara göre yeniden düzenle.
2. Onayladığım "kaldırılacak" ayarları kaldır. Kaldırmadan önce her birinin
   kodda başka yerde okunmadığını doğrula.
3. Her ayarın altına tek cümlelik sade açıklama ekle:
   - Ne işe yaradığını anlat, nasıl çalıştığını değil
   - Teknik terim kullanma
   - Uzunluk: bir satır
4. Gelişmiş ayarları varsayılan olarak katlanmış (collapsed) göster.
5. Ayar içi arama kutusu ekle. Ayar adı ve açıklamasında arama yapsın.
6. Kaydetme davranışını netleştir:
   - Anahtar (toggle) tipi ayarlar anında kaydedilsin, kaydedildiğine dair
     kısa bir görsel geri bildirim versin
   - Metin/sayı girişi olan ayarlar "Kaydet" butonu istesin
   - Kaydedilmemiş değişiklik varken sayfadan çıkışta uyarı göster
7. Geri döndürülemez veya riskli ayarlar için onay adımı ekle.
8. Mobilde kullanılabilir olsun.

TASARIM İLKELERİ
- Sayfa açıldığında kullanıcı tüm grupları tek bakışta görebilmeli
- Her grup en fazla 5-7 ayar içersin
- Ayar adı solda, kontrol sağda, açıklama ayarın altında
- Görsel gürültüyü azalt: her ayarı ayrı kart içine alma, ince ayırıcı yeter

KAPSAM
- Sistem ayarları sayfası ve alt bileşenleri
- Ayar okuma/yazma yardımcı fonksiyonları
- i18n dosyaları

KABUL KRİTERLERİ
- [ ] Grup sayısı 7'yi geçmiyor
- [ ] Kaldırılan ayarların hiçbir yerde referansı kalmadı
- [ ] Her ayarın tek cümlelik açıklaması var
- [ ] Arama çalışıyor
- [ ] Kaydedilmemiş değişiklik uyarısı çalışıyor
- [ ] Mobilde kullanılabiliyor
- [ ] npm run build hatasız

YAPMA
- Onaylamadığım ayarı silme
- Yeni ayar ekleme
- Ayarların işlevini değiştirme — sadece düzen ve sunum değişiyor
- Veritabanı şemasına dokunma
```
