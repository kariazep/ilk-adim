## G28 · Frontend tasarım uygulaması

**TİP:** Uygulama · **Senin maddin:** 21 · **Bağımlılık:** G10 onayım, G15 · **Oturum:** 3-5

```
GÖREV: Seçtiğim tasarım yönünü uygula.

ÖNCE OKU
docs/audit/10-tasarim-denetimi.md — seçtiğim yönü ve onayladığım maddeleri
işaretledim. frontend-design skill ilkelerini uygula.

SIRA — bu sırayı bozma
1. TEMEL (token) katmanı: renk, tipografi, boşluk, köşe, gölge değişkenlerini
   seçilen yöne göre güncelle. Bu katman doğru olursa üst katmanlar kendiliğinden
   düzelir.
2. TEMEL BİLEŞENLER: buton, giriş alanı, seçim kutusu, kart, tablo, rozet,
   modal, bildirim. Her bileşenin tüm durumları: normal, hover, odak,
   devre dışı, yükleniyor, hata.
3. DÜZEN: sidebar, üst çubuk, sayfa çerçevesi, boşluk ritmi
4. EKRANLAR: rol bazlı, sırayla. Her rol bitince dur ve bana göster.
5. DURUM EKRANLARI: boş durum, yükleniyor, hata, sonuç bulunamadı

KALİTE TABANI — hepsi zorunlu
- Mobilde çalışır (360px genişliğe kadar)
- Klavye ile tam gezinilebilir, odak halkası her zaman görünür
- prefers-reduced-motion desteklenir
- Dokunma hedefleri en az 44x44px
- Kontrast WCAG AA
- Açık ve koyu temada aynı kalitede

ÖNEMLİ SINIR
Bu görev görsel tasarım görevidir. Hiçbir iş mantığını, veri akışını veya
bileşen davranışını değiştirme. Aynı bileşen aynı şeyi yapmaya devam etsin,
sadece farklı görünsün.

HER ADIMDA
- Değişiklikten önce ve sonra durumu anlat
- Ekran görüntüsü alabiliyorsan al
- Bir adım bitmeden diğerine geçme

KABUL KRİTERLERİ
- [ ] Seçilen yönün renk paleti ve tipografisi token katmanında tanımlı
- [ ] Hiçbir bileşende sabit renk/boyut kalmadı
- [ ] Tüm bileşen durumları tanımlı
- [ ] Dört rolün ekranları da güncellendi
- [ ] Mobilde 360px'e kadar bozulma yok
- [ ] Klavye gezintisi ve odak görünürlüğü tam
- [ ] Açık ve koyu tema aynı kalitede
- [ ] Hiçbir işlev değişmedi (tüm ana akışlar test edildi)
- [ ] npm run build hatasız

YAPMA
- İş mantığına dokunma
- Yeni özellik ekleme
- Onaylamadığım tasarım yönünü uygulama
- Yeni UI kütüphanesi ekleme
- Hepsini tek oturumda yapma
```
