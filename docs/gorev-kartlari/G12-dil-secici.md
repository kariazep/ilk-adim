## G12 · Dil seçici düzenlemesi

**TİP:** Uygulama · **Senin maddin:** 13 · **Oturum:** 1

```
GÖREV: Dil seçiciyi açılır menüye çevir ve tekrar eden ikinci seçiciyi kaldır.

SORUN
1. Dile tıklandığı anda dil hemen değişiyor. Kullanıcı bilmediği bir dile
   yanlışlıkla geçerse arayüzü okuyamadığı için geri dönemez.
2. Aynı işlev iki yerde var: üst çubukta ve sol panelin altında.

ÇÖZÜM
1. Üst çubuktaki seçiciyi açılır menü (dropdown) yap.
   - Tetikleyici buton üzerinde: dünya ikonu + o an seçili dilin kodu (TR/EN)
   - Tıklanınca dil listesi açılır
   - Listedeki her satırda dilin KENDİ dilindeki adı yazsın:
     Türkçe, English, العربية — çeviri değil, özgün ad. Kullanıcı kendi
     dilini o dilde tanır.
   - Seçili dilin yanında onay işareti
   - Seçim yapılınca menü kapanır ve dil değişir
   - Menü dışına tıklayınca veya Esc ile kapanır
2. Sol panelin altındaki dil seçiciyi tamamen kaldır.
3. Seçilen dil localStorage'a yazılsın, sayfa yenilenince korunsun.
4. Klavye erişimi: Tab ile odaklanabilir, Enter/Space ile açılır, ok tuşlarıyla
   gezinilir, Esc ile kapanır.

TEKNİK NOT
Projede Radix UI varsa DropdownMenu veya Select bileşenini kullan, sıfırdan
yazma. Yoksa mevcut bileşen kütüphanesinin karşılığını kullan.

KAPSAM
- Üst çubuk (header/topbar) bileşeni
- Sol panel (sidebar) bileşeni
- i18n yapılandırma dosyası

KABUL KRİTERLERİ
- [ ] Üst çubukta açılır menü çalışıyor
- [ ] Sol panelde dil seçici kalmadı
- [ ] Diller kendi dillerinde yazılı
- [ ] Seçim sayfa yenilendikten sonra korunuyor
- [ ] Klavye ile tamamen kullanılabiliyor
- [ ] Menü dört rolün de arayüzünde çalışıyor
- [ ] npm run build hatasız

YAPMA
- Yeni dil ekleme
- Çeviri dosyalarındaki metinleri düzenleme
- Üst çubuğun başka bir öğesine dokunma
```
