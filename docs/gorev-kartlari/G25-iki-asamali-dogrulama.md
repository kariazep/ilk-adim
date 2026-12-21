## G25 · İki aşamalı doğrulama (2FA)

**TİP:** Uygulama · **Senin maddin:** 20 · **Bağımlılık:** G14 · **Oturum:** 2-3

```
GÖREV: Sisteme iki aşamalı doğrulama ekle.

BAŞLAMADAN ÖNCE BANA SOR:
1. Hangi yöntem? TOTP (Google Authenticator/Microsoft Authenticator gibi
   uygulama) mı, SMS mi, ikisi de mi?
   Not: TOTP daha güvenli ve ücretsizdir; SMS'te ek maliyet ve SIM
   değiştirme riski vardır. Ama veliler için TOTP kurulumu zor olabilir.
2. Hangi roller için zorunlu olacak? Öneri: yönetici ve muhasebe zorunlu,
   öğretmen ve veli isteğe bağlı.
3. Mevcut kullanıcılara zorunlu hale getirilecekse geçiş süresi olacak mı?

TEKNİK YAKLAŞIM
Supabase Auth'un yerleşik MFA desteğini kullan. Kendi TOTP mantığını yazma.
Akış: enroll (kayıt) → challenge (istek) → verify (doğrulama).

KURULUM AKIŞI (kullanıcı tarafı)
1. Profil/güvenlik ayarlarında "İki aşamalı doğrulama" bölümü
2. Etkinleştir → QR kod göster + manuel giriş için metin kod
3. Kullanıcı uygulamadan gelen 6 haneli kodu girer → doğrulanır
4. Kurtarma kodları üretilir ve BİR KEZ gösterilir
   - İndir / yazdır / kopyala seçenekleri
   - "Kaydettim" onayı alınmadan ekran kapatılamasın
   - Veritabanında hash'lenmiş saklansın, düz metin değil
5. Etkinleştirildi bilgisi ve e-posta bildirimi

GİRİŞ AKIŞI
1. E-posta + parola
2. Doğruysa 6 haneli kod ekranı
3. Kod alanı: otomatik odaklanma, yapıştırma desteği, sadece rakam
4. "Bu cihazı 30 gün hatırla" seçeneği
5. Kurtarma kodu ile giriş bağlantısı
6. Hız sınırı: art arda hatalı kod denemesinde geçici kilit

YÖNETİM
- Kullanıcı kendi 2FA'sını kapatabilsin (parola doğrulaması ile)
- Kurtarma kodlarını yenileyebilsin
- Yönetici, kilitlenen kullanıcının 2FA'sını sıfırlayabilsin
  — bu işlem mutlaka log'lansın, kim kimin 2FA'sını ne zaman sıfırladı
- Aktif oturumları görme ve sonlandırma ekranı

ZORUNLU ROL DAVRANIŞI
2FA zorunlu bir rolde kullanıcı kurmadıysa, giriş sonrası kurulum ekranına
yönlendirilsin ve kurmadan uygulamayı kullanamasın.

KABUL KRİTERLERİ
- [ ] 3 soru cevaplandıktan sonra başlandı
- [ ] TOTP kurulumu ve girişi uçtan uca çalışıyor
- [ ] Kurtarma kodları hash'lenmiş saklanıyor
- [ ] Kurtarma kodu ile giriş çalışıyor
- [ ] Yönetici sıfırlama işlemi log'lanıyor
- [ ] Hatalı kod denemesinde hız sınırı devreye giriyor
- [ ] Zorunlu roller kurulum yapmadan geçemiyor
- [ ] Cihaz hatırlama süresi dolunca tekrar kod isteniyor
- [ ] npm run build hatasız

YAPMA
- Kendi TOTP algoritmanı yazma, Supabase MFA kullan
- Kurtarma kodlarını düz metin saklama
- Kurtarma kodlarını e-posta ile gönderme
- 2FA'yı tüm rollere sormadan zorunlu yapma
- Giriş ekranının tasarımını yeniden yapma (o G14'te tamamlandı)
```
