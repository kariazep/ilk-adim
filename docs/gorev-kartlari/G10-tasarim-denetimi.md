## G10 · Frontend tasarım denetimi

**TİP:** Keşif · **Senin maddin:** 21 · **Bağımlılık:** G01 · **Oturum:** 2

```
GÖREV: frontend-design skill'ini kullanarak uygulamanın görsel tasarımını
baştan sona denetle ve öneri paketi hazırla. Hiçbir dosyayı DEĞİŞTİRME.

BAŞLAMADAN ÖNCE
/mnt/skills/public/frontend-design/SKILL.md dosyasını oku ve ilkelerini uygula.

BRIEF (öneri üretirken bunu esas al)
Ürün: İLK ADIM PORTAL — anaokulu yönetim sistemi
Kullanıcılar: okul yöneticisi, öğretmen, muhasebe personeli, veli
Kullanım bağlamı: yönetici ve muhasebe masaüstünde uzun oturumlar; öğretmen
sınıf ortamında hızlı ve kısa etkileşimler; veli çoğunlukla telefonda,
günde birkaç dakika.
Ton: kurumsal ama soğuk değil. Çocuk teması var ama arayüz çocuk arayüzü
değil — kullanıcılar yetişkin. "Sevimli" ile "ciddi" arasında denge.

ADIMLAR
1. MEVCUT DURUM ENVANTERİ
   | Alan | Mevcut durum | Bulgu |
   Alanlar: renk paleti (kaç renk, nerede tanımlı, tutarlı mı), tipografi
   (kaç font ailesi, kaç boyut, ölçek var mı), boşluk sistemi (spacing scale),
   köşe yuvarlaklığı, gölge kullanımı, ikon seti tutarlılığı, bileşen
   varyantları, animasyon/geçiş kullanımı, mobil uyum, boş durum ekranları,
   yükleniyor durumları, hata durumları.
2. TUTARSIZLIK LİSTESİ
   Aynı işi yapan bileşenlerin farklı göründüğü yerler.
   | Bileşen | Kaç farklı varyantı var | Nerelerde | Öneri |
3. ÖNCELİKLİ SORUNLAR
   Görsel değil, kullanılabilirlik etkisi olan sorunlar önce:
   yoğun tablolarda okuma zorluğu, form alanlarının gruplanmaması,
   birincil eylemin görsel olarak öne çıkmaması, dokunma hedefi küçüklüğü
   (44x44px altı), mobilde taşan tablolar, odak (focus) görünürlüğü.
4. TASARIM YÖNÜ ÖNERİSİ — 3 farklı yön sun, her biri için:
   - İsim ve tek cümlelik tez
   - Renk paleti: 4-6 adlandırılmış hex
   - Tipografi: display + body + veri/rakam için 3 rol
   - Düzen yaklaşımı: ASCII wireframe ile ana çerçeve
   - "İmza" öğesi: bu tasarımın hatırlanacağı tek unsur
   - Hangi kullanıcı için en iyi çalışır
   Üç yön birbirinden gerçekten farklı olsun. Varsayılan/genel görünen
   yönleri eleyip yerine bu ürüne özgü olanları koy.
5. ROL BAZLI EKRAN ÖNERİLERİ
   Dört rolün ana ekranı (dashboard) için ayrı ayrı: bu rol ekranı açtığında
   ilk 3 saniyede ne görmeli? Şu an ne görüyor?
6. UYGULAMA SIRASI
   Önerileri "az iş / çok etki" ve "çok iş / çok etki" olarak sınıflandır.

ÇIKTI
docs/audit/10-tasarim-denetimi.md

KABUL KRİTERLERİ
- [ ] Üç tasarım yönü de renk + tipografi + wireframe + imza öğesi içeriyor
- [ ] Kullanılabilirlik sorunları görsel önerilerden ayrı listelenmiş
- [ ] Dört rolün ana ekranı ayrı ayrı değerlendirilmiş
- [ ] Hiçbir kaynak dosya değişmedi

YAPMA
- Hiçbir stil değiştirme
- Tek bir yön dayatma, üçünü de eşit ciddiyetle sun
- Yeni kütüphane/framework önerme
```
