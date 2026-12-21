## G23 · Günlük eğitim akışı bülteni

**TİP:** Uygulama · **Senin maddin:** 14 · **Bağımlılık:** G20, G22 · **Oturum:** 3

```
GÖREV: Öğretmenlerin günlük eğitim akışı yayımladığı, velilerin kendi
çocuklarınınkini gördüğü bir modül kur.

ŞEMA
daily_bulletins:
- id, location_id, class_id, teacher_id, tarih
- durum: taslak | yayimlandi
- baslik
- icerik (yapılandırılmış — aşağıya bak)
- yayim_tarihi, olusturma/guncelleme tarihi

İÇERİK YAPISI
Serbest metin kutusu yerine bölümlü yapı kullan. Öğretmenin her gün boş
sayfaya bakmasını engeller ve veli için okuması kolaylaşır:
- Bugün ne öğrendik (etkinlikler)
- Beslenme (kahvaltı / öğle / ikindi)
- Uyku (uyudu / uyumadı / süre)
- Genel ruh hali
- Yarın için notlar / getirilecekler
- Fotoğraflar (isteğe bağlı)
Bölümler sistem ayarlarından açılıp kapatılabilsin.

bulletin_reads:
- bulletin_id, guardian_user_id, okundu_tarihi
Öğretmen kaç velinin okuduğunu görsün.

ÖĞRETMEN TARAFI
- "Günlük Akış" menüsü
- Tarih ve sınıf seçimi (öğretmen sadece kendi sınıflarını görür)
- Taslak kaydetme, sonra yayımlama
- Bir önceki günün akışını kopyalayıp düzenleme
- Yayımlandıktan sonra düzenleme yapılabilsin, "güncellendi" işareti çıksın
- Aynı sınıf ve tarih için ikinci bülten oluşturulamasın
- Sınıfın tamamına ortak akış + isteğe bağlı öğrenciye özel not

VELİ TARAFI
- "Günlük Akış" menüsü
- Sadece kendi çocuğunun sınıfının bülteni
- Sadece yayımlanmış olanlar
- Sadece çocuğun o sınıfa kayıtlı olduğu tarih aralığındakiler
- Takvim/liste görünümü, geçmişe dönük okuma
- Yeni bülten yayımlanınca bildirim
- Birden fazla çocuk varsa çocuk seçici

FOTOĞRAF — KRİTİK
Bir sınıf fotoğrafında başka çocuklar da bulunur. Bu yüzden:
- Fotoğraf yüklemeden önce, o sınıftaki tüm öğrencilerin görsel paylaşım
  rızası var mı kontrol et
- Rızası olmayan öğrenci varsa öğretmeni uyar ve yüklemeyi engelle
- Rıza kaydı student_guardians veya ayrı bir consents tablosunda tutulsun
- Fotoğraflar Storage'da özel (private) bucket'ta olsun, imzalı geçici URL
  ile sunulsun. Herkese açık URL kullanma.
- Veli fotoğrafı indirebilsin ama uygulama üzerinden dışarı paylaşım butonu
  koyma

RLS POLİTİKALARI
- Öğretmen: sadece kendi sınıfının bültenini oluşturur/düzenler
- Veli: sadece çocuğunun sınıfının yayımlanmış bültenini okur
- Yönetici: kendi lokasyonundaki tüm bültenleri görür
- Taslak bültenler veliye asla görünmez

KABUL KRİTERLERİ
- [ ] Öğretmen taslak oluşturup yayımlayabiliyor
- [ ] Veli sadece kendi çocuğunun yayımlanmış bültenini görüyor
- [ ] Taslak bülten hiçbir koşulda veliye görünmüyor (test edildi)
- [ ] Rızası olmayan öğrenci varken fotoğraf yüklenemiyor
- [ ] Fotoğraflar özel bucket'ta, imzalı URL ile sunuluyor
- [ ] Aynı sınıf+tarih için tek bülten kuralı veritabanında zorlanıyor
- [ ] Birden fazla çocuğu olan veli çocuk seçebiliyor
- [ ] npm run build hatasız

YAPMA
- Fotoğrafları herkese açık bucket'a koyma
- Rıza kontrolünü atlama
- Serbest metin kutusuyla yetinme, bölümlü yapıyı kur
- Öğretmene başka sınıfların bültenine erişim verme
- Bu görevde bildirim altyapısını sıfırdan kurma; varsa mevcut olanı kullan,
  yoksa sadece uygulama içi bildirimle yetin ve bana bildir
```
