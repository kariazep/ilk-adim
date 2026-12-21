## G03 · Açıklama metinleri envanteri

**TİP:** Keşif · **Senin maddin:** 4 · **Bağımlılık:** G01 · **Oturum:** 1-2

```
GÖREV: Uygulamadaki tüm kullanıcıya görünen metinleri tara ve son kullanıcıya
uygun olmayanları tespit et. Hiçbir dosyayı DEĞİŞTİRME.

KEŞİF ADIMI
1. i18n dosyalarını bul (locales/, i18n/, *.json çeviri dosyaları).
2. JSX içinde koda gömülü (hardcoded) metinleri de tara.
3. Şu metin türlerinin hepsini kapsa: menü etiketi, sayfa başlığı, alt başlık,
   form etiketi, placeholder, yardım metni (tooltip/hint), boş durum mesajı
   (empty state), hata mesajı, onay mesajı, buton etiketi, tablo sütun başlığı,
   modal başlığı ve gövdesi, toast bildirimi.

SORUN TİPLERİ (her metni bunlara göre etiketle)
- TEKNIK_JARGON: RLS, tenant, enum, UUID, API, endpoint, payload, hash,
  migration, cache, token, schema gibi terimler
- GELISTIRICI_NOTU: TODO, FIXME, "test", "deneme", lorem ipsum, placeholder
- SIZINTI: hata mesajında tablo adı, sütun adı, dosya yolu, stack trace
- INGILIZCE: çevrilmemiş İngilizce metin
- GEREKSIZ: kullanıcının okumasına gerek olmayan, hiçbir karar değiştirmeyen
  açıklama
- BELIRSIZ: ne yapacağı anlaşılmayan buton/etiket ("Gönder", "İşlem", "Devam")
- PASIF: pasif çatı kullanılmış, ne olduğu net olmayan cümle
- TUTARSIZ: aynı eylem farklı yerde farklı adla ("Kaydet" / "Onayla" / "Gönder")
- YAZIM: yazım/noktalama hatası, Türkçe karakter eksikliği

ADIMLAR
1. Bulunan her sorunlu metin için satır aç:
   | # | Konum (dosya:satır) | Ekran | Mevcut metin | Sorun tipi | Önerilen metin |
2. Öneri yazarken şu kurallara uy:
   - Etken çatı: "Değişiklikleri kaydet", "Gönder" değil
   - Buton adı ile sonucundaki bildirim aynı kökten olsun:
     "Yayınla" butonu → "Yayınlandı" bildirimi
   - Hata mesajı ne olduğunu ve nasıl düzeltileceğini söylesin, özür dilemesin
   - Boş ekran mesajı bir eyleme davet etsin
   - Cümle düzeni (sentence case), TÜMÜ BÜYÜK değil
3. Ayrı bölüm: "Tutarsız terim sözlüğü" — aynı kavramın uygulamada kaç farklı
   adla geçtiğini göster ve tek bir standart öner.
   | Kavram | Kullanılan adlar | Önerilen tek ad |
4. Ayrı bölüm: "Koda gömülü metinler" — i18n'e taşınması gerekenlerin listesi.

ÇIKTI
docs/audit/03-metin-envanteri.md

KABUL KRİTERLERİ
- [ ] Dört rolün ekranları da tarandı
- [ ] Her satırda dosya:satır bilgisi var
- [ ] Terim sözlüğü bölümü mevcut
- [ ] Hiçbir kaynak dosya değişmedi

YAPMA
- Metinleri düzeltme, sadece listele
- İyi olan metinleri raporlama, sadece sorunlu olanları yaz
```
