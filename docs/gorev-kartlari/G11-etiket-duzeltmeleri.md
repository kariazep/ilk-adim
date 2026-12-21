## G11 · Etiket ve terminoloji düzeltmeleri

**TİP:** Uygulama · **Senin maddin:** 3, 6, 12 · **Bağımlılık:** G03 · **Oturum:** 1

```
GÖREV: Üç mekanik etiket düzeltmesi yap.

DÜZELTME 1 — Menü ve panel adı
- "Başvurular ve Bekleme" içindeki "Bekleme" ifadesini "Ön Kayıt" yap.
  Menü etiketi, sayfa başlığı, sekme adı, tablo başlığı, filtre seçeneği,
  boş durum mesajı — geçtiği her yerde.
- "Şube Karşılaştırma" menüsünü "Şube Yönetimi" yap. Aynı şekilde geçtiği
  her yerde.

DÜZELTME 2 — Gereksiz bilgi kutusu
- Başvurular/Ön Kayıt panelinin sağ üst köşesindeki sistem yöneticisi
  bilgilerinin gösterildiği bölümü kaldır.
- Kaldırmadan önce bana göster: hangi bileşen, ne içeriyor, başka yerde
  kullanılıyor mu. Onayımı aldıktan sonra kaldır.

DÜZELTME 3 — Alt çizgili durum etiketleri
Sorun: KURAYA_HAZIR, EVRAK_ONAYLANDI gibi veritabanı enum değerleri
kullanıcıya olduğu gibi gösteriliyor.

ÇÖZÜM YÖNTEMİ — buna aynen uy:
- Veritabanındaki enum DEĞERLERİNİ DEĞİŞTİRME. Değiştirirsen mevcut kayıtlar
  ve tüm sorgular kırılır.
- Bunun yerine tek bir merkezi etiket eşlemesi (label map) oluştur ve arayüzde
  her zaman bu eşlemeyi kullan.
- Etiketleri i18n dosyalarına anahtar olarak koy, koda gömme.
- Örnek yapı:
    src/lib/labels/basvuruDurumu.ts
    KURAYA_HAZIR    -> i18n anahtarı: status.application.kurayaHazir
                       tr değeri: "Kuraya hazır"
    EVRAK_ONAYLANDI -> status.application.evrakOnaylandi
                       tr değeri: "Evrak onaylandı"
- Yazım kuralı: cümle düzeni (ilk harf büyük, gerisi küçük), alt çizgi yok,
  TÜMÜ BÜYÜK yazım yok.

ADIMLAR
1. Kod tabanındaki TÜM enum benzeri değerleri tara. Kalıp: iki veya daha fazla
   büyük harfli kelimenin alt çizgiyle birleştiği ve kullanıcıya gösterilen
   her değer. Sadece bu iki tanesiyle sınırlı kalma.
2. Bulduklarını tablo olarak bana sun ve onay iste:
   | Enum değeri | Nerede gösteriliyor | Önerilen etiket |
3. Onaydan sonra merkezi etiket eşlemesini kur.
4. Tüm gösterim noktalarını bu eşlemeye bağla.
5. Filtre açılır menüleri, tablo hücreleri, rozet (badge) bileşenleri,
   PDF/Excel çıktıları ve arama sonuçları dahil her yeri güncelle.

KAPSAM
- Menü/navigasyon bileşenleri
- Başvuru/Ön Kayıt sayfası
- Şube sayfası
- i18n dosyaları (tüm diller)
- Yeni oluşturulacak: etiket eşleme dosyası

KABUL KRİTERLERİ
- [ ] "Bekleme" kelimesi arayüzde hiçbir yerde geçmiyor (grep ile doğrula)
- [ ] "Şube Karşılaştırma" hiçbir yerde geçmiyor
- [ ] Alt çizgili hiçbir etiket kullanıcıya görünmüyor
- [ ] Veritabanındaki enum değerleri değişmedi (migration dosyası yok)
- [ ] Etiketler i18n üzerinden geliyor, koda gömülü değil
- [ ] npm run build hatasız
- [ ] Dört rolün ekranlarında da kontrol edildi

YAPMA
- Enum değerlerini veritabanında değiştirme
- Metni doğrudan JSX içine yazma
- Bu üç düzeltme dışında başka metin düzeltme (o G15'te)
- Kaldırma işlemini onay almadan yapma
```
