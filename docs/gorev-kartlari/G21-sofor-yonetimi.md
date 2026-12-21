## G21 · Servis şoför yönetimi

**TİP:** Uygulama · **Senin maddin:** 2 · **Bağımlılık:** G20 · **Oturum:** 2

```
GÖREV: Servis yönetimi paneline şoför ekleme ve yönetme özelliği ekle.

MEVCUT SORUN
Servis yönetimi panelinde şoför bilgisi girilemiyor.

ŞEMA
drivers tablosu (adlandırmayı mevcut projenin diline uydur):
- id, location_id, tenant_id
- ad_soyad, tc_kimlik_no, dogum_tarihi, telefon, adres, fotograf_url
- ehliyet_sinifi, ehliyet_no, ehliyet_gecerlilik_tarihi
- src_belge_no, src_gecerlilik_tarihi
- psikoteknik_gecerlilik_tarihi
- saglik_raporu_tarihi
- adli_sicil_belgesi_tarihi
- calistigi_firma, sozlesme_baslangic, sozlesme_bitis
- durum (aktif/pasif/izinli), notlar
- oluşturma/güncelleme tarihi ve kullanıcısı

İLİŞKİLER
- Şoför ↔ Araç ↔ Güzergâh ilişkisini kur
- Bir araca birden fazla şoför atanabilmeli (asıl + yedek)
- Geçmiş atamalar korunsun (kim ne zaman hangi araçtaydı)

BELGE TAKİBİ
Tarihi olan her belge için süre takibi:
- Süresi dolmuş belgeler kırmızı rozetle işaretlensin
- 30 gün içinde dolacaklar sarı rozetle
- Panelde "Süresi dolan belgeler" özet kartı
- Süresi dolmuş şoför aktif güzergâha atanmaya çalışılırsa uyarı ver

KVKK NOTU
TC kimlik numarası, adres, doğum tarihi ve fotoğraf kişisel veridir.
- Listede TC maskeli göster (ilk 3 ve son 2 hane: 123*****45)
- Tam değeri sadece yetkili rol ve tekil kayıt görünümünde göster
- Tam TC görüntülemesini log'la
- Excel/PDF çıktılarında varsayılan olarak maskeli ver

ARAYÜZ
- Servis yönetimi altında "Şoförler" sekmesi/alt menüsü
- Liste: ad, telefon, atandığı araç, belge durumu rozeti, durum
- Ekle/düzenle formu: bilgiler mantıklı gruplara ayrılmış olsun
  (Kimlik ve iletişim / Ehliyet ve belgeler / Görev bilgisi)
- Belge yükleme alanı (Supabase Storage)
- Silme yerine pasife alma (geçmiş kayıtlar korunsun)

KABUL KRİTERLERİ
- [ ] Şoför eklenebiliyor, düzenlenebiliyor, pasife alınabiliyor
- [ ] Araç ve güzergâh ilişkisi kurulabiliyor
- [ ] Belge süresi dolanlar görsel olarak işaretleniyor
- [ ] TC listede maskeli, detayda yetkiye bağlı
- [ ] RLS politikaları yazıldı ve lokasyon koşulu içeriyor
- [ ] Migration geri alınabilir
- [ ] npm run build hatasız

YAPMA
- Mevcut araç/güzergâh tablolarının yapısını bozma
- Şoför kaydını kalıcı silme (hard delete) özelliği ekleme
- TC kimlik numarasını log'a veya konsola yazdırma
- Servis modülünün diğer ekranlarını yeniden tasarlama
```

**Not:** Okul servisi şoförlerinde aranan belgeler mevzuatla belirlenir. Yukarıdaki alan listesi yaygın uygulamaya göre hazırlandı; Okul Servis Araçları Yönetmeliği'ndeki güncel zorunlu belge listesini ayrıca doğrulaman gerekir. İstersen bunu MEVZUAT modunda ayrıca çalışırız.
