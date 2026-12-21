# Katkı rehberi

İLK ADIM'a katkı verdiğiniz için teşekkürler. Bu rehber kısa tutuldu; ayrıntılı kurallar [CLAUDE.md](CLAUDE.md) ve
[teknik-mimari.md](teknik-mimari.md) dosyalarındadır (mimaride tek doğru kaynak `teknik-mimari.md`'dir).

## Kurulum ve testler

Komutlar burada tekrarlanmaz; tek yerde, README'de durur:

- Geliştirme ortamı ve kalite kapıları: [README — Kurulum ve geliştirme](README.md#kurulum-ve-geliştirme)
- Masaüstü uygulamasını çalıştırma: [README — Masaüstü uygulamasını geliştirme bilgisayarında çalıştırma](README.md#masaüstü-uygulamasını-geliştirme-bilgisayarında-çalıştırma)
- Masaüstü ayrıntıları: [apps/desktop/README.md](apps/desktop/README.md)

Değişikliğinizi göndermeden önce dokunduğunuz tarafın tür denetimini, lint'ini ve testlerini koşun.

## Dal ve commit kuralı

- Tek çalışma dalı `dev`'dir; değişiklikler `dev`'e gönderilir. `main` yalnız sürüm içindir.
- Commit mesajları Conventional Commits biçimindedir: tip İngilizce, gövde Türkçe.
- İzinli tipler yalnız şunlardır: `feat`, `fix`, `docs`, `test`, `refactor`, `chore`.
- Her ayrı iş kendi commit'iyle kapanır.

## Arayüz ve kod kuralları

- Arayüzde görünen her metin i18n anahtarıyla, tek sözlükten gelir; koda metin gömülmez.
- Ekranlar yalnız tasarım sisteminin bileşenlerini ve renk token'larını kullanır.
- Bekçi testleri (kuralların bozulmasını yakalayan testler) bu kuralları korur; düşen bir bekçi düzeltilmeden değişiklik
  bitmiş sayılmaz. Ayrıntı: [README — Mimari ve teknoloji](README.md#mimari-ve-teknoloji).

## Gönderilmeyecekler

- Şifre, anahtar, jeton gibi gizli değerler.
- Gerçek okul, öğrenci, veli ya da personel verisi. Örneklerde yalnız uydurma veri kullanın.
- Kişisel e-posta adresleri ve telefon numaraları.

Güvenlik açığı bulduysanız herkese açık kayıt açmayın; [SECURITY.md](SECURITY.md) dosyasındaki yolu izleyin.

## Katkının lisansı

Proje [PolyForm Noncommercial 1.0.0](LICENSE) lisansıyla sunulur. Gönderdiğiniz katkı aynı lisansla kabul edilir. Katkı
göndererek, proje sahibine katkınızı başka lisans koşullarıyla da lisanslama hakkı tanımış olursunuz.
