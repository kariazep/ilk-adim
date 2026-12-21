## G20 · Çok lokasyonlu yapı (kampüs)

**TİP:** Uygulama · **Senin maddin:** 19 · **Oturum:** 3-4

```
GÖREV: Özel/kurumsal okulların birden fazla şehirdeki kurumlarını ayrı
lokasyon olarak yönetebilmesini sağla.

NEDEN ÖNCE BU
Lokasyon kavramı veritabanının her tablosunu, her sorguyu ve her erişim
politikasını etkiler. Sonradan eklenirse o ana kadar yazılmış tüm modüller
yeniden elden geçirilmek zorunda kalır. Bu yüzden diğer yeni özelliklerden
önce yapılıyor.

BAŞLAMADAN ÖNCE BANA SOR — kod yazma, önce cevap al:
1. Mevcut yapıda "şube" (branch) kavramı zaten var mı? Varsa lokasyon ondan
   farklı bir katman mı, yoksa aynı şey mi?
2. Hiyerarşi hangisi olacak?
   a) Kurum → Lokasyon → Şube → Sınıf
   b) Kurum → Lokasyon → Sınıf (şube = lokasyon)
   c) Başka
3. Bir personel birden fazla lokasyonda görev yapabilecek mi?
4. Bir öğrenci lokasyon değiştirebilecek mi (nakil)? Geçmiş kayıtları hangi
   lokasyonda kalacak?
5. Yönetici tüm lokasyonları mı görecek, yoksa lokasyon yöneticisi rolü mü
   olacak?
6. Muhasebe lokasyon bazlı mı, kurum geneli mi çalışacak?
Bu sorular cevaplanmadan şema yazma.

ŞEMA (cevaplara göre uyarlanacak)
- locations tablosu: id, kurum_id, ad, kod, il, ilçe, adres, telefon,
  e-posta, müdür_id, kapasite, aktif, oluşturma/güncelleme tarihi
- Lokasyona bağlı her tabloya location_id kolonu (öğrenci, sınıf, personel,
  başvuru, servis, aidat, yoklama vb.)
- user_locations tablosu: kullanıcı ↔ lokasyon ↔ rol ilişkisi
- Tüm RLS politikalarına lokasyon koşulu eklenmesi

VERİ GEÇİŞİ (migration)
Mevcut veriler bir lokasyona ait değil. Şu sırayı izle:
1. locations tablosunu oluştur
2. Mevcut kurum için varsayılan bir lokasyon kaydı üret ("Merkez")
3. İlgili tablolara location_id kolonunu NULL kabul eder şekilde ekle
4. Tüm mevcut kayıtları varsayılan lokasyona bağla
5. Kolonu NOT NULL yap
6. Yabancı anahtar (foreign key) kısıtını ekle
7. Sorgu performansı için location_id üzerine index ekle
Bu sırayı bozarsan mevcut veri kaybolur veya migration kırılır.

ARAYÜZ
- Üst çubukta lokasyon seçici (birden fazla lokasyon varsa görünsün)
- Tek lokasyonlu okullarda seçici hiç görünmesin — ek karmaşıklık yaratma
- Seçili lokasyon tüm listeleri, raporları ve grafikleri filtrelesin
- Seçim oturum boyunca korunsun
- Lokasyon yönetimi ekranı: ekle, düzenle, pasife al
- Yetkisi olan kullanıcılar için "Tüm lokasyonlar" seçeneği ve karşılaştırmalı
  görünüm

KABUL KRİTERLERİ
- [ ] Yukarıdaki 6 soru cevaplandıktan sonra başlandı
- [ ] Migration geri alınabilir, rollback SQL'i dosyada yorum olarak var
- [ ] Mevcut hiçbir kayıt kaybolmadı (migration öncesi/sonrası satır sayıları eşit)
- [ ] Her RLS politikasında lokasyon koşulu var
- [ ] Bir lokasyonun kullanıcısı diğerinin verisini göremiyor (test edildi)
- [ ] Tek lokasyonlu kullanımda arayüz karmaşıklaşmadı
- [ ] npm run build hatasız

YAPMA
- Soruları sormadan şema yazma
- Mevcut tabloları silip yeniden oluşturma
- location_id'yi doğrudan NOT NULL olarak ekleme (mevcut satırlar kırılır)
- RLS politikası olmayan tablo bırakma
- Bu görevde başka özellik ekleme
```
