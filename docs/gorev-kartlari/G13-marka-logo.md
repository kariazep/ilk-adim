## G13 · Uygulama adı, alt başlık ve logo

**TİP:** Uygulama · **Senin maddin:** 9 · **Oturum:** 1-2

```
GÖREV: Sol panel üst kısmındaki marka bloğunu güncelle ve logo oluştur.

METİN DEĞİŞİKLİĞİ
Sol panelin en üstünde:
  Ana satır  : İLK ADIM PORTAL
  Alt satır  : Okul Yönetim Sistemi
Bu metinleri i18n dosyalarına ekle, koda gömme.

LOGO
Logoyu SVG olarak, React bileşeni içinde üret (raster resim dosyası değil).
Neden SVG: her boyutta net kalır, renkleri temaya göre değişebilir, dosya
boyutu küçüktür, kod içinden yönetilir.

Dosya: src/components/brand/Logo.tsx
Props: size (varsayılan 32), variant ("full" = simge+yazı, "mark" = sadece simge)

TASARIM YÖNERGESİ
- Marka rengi: emerald #059669 [FARKLIYSA BURAYI DEĞİŞTİR]
- Kavram: "ilk adım" — başlangıç, büyüme, yön. Anaokulu bağlamı.
- Modern, sade, canlı. En fazla 2-3 renk.
- 16x16 piksele küçültüldüğünde hâlâ tanınabilir olmalı (favicon testi).
- Klişelerden kaçın: kalem, elma, mezuniyet kepi, açık kitap, el ele tutuşan
  çocuk figürleri. Bunlar her okul logosunda var.
- Yazı yok. Simge tek başına anlaşılmalı.

ÜÇ FARKLI KONSEPT ÜRET, aralarından seçeyim:
  Konsept A — Geometrik/soyut: "adım" veya "yükseliş" fikrini soyut biçimle
  Konsept B — Harf temelli: "İ" ve "A" harflerinden türetilmiş monogram
  Konsept C — Sembolik: büyüme/filiz/yön fikrinin sade bir sembolü
Her konsepti ayrı dosya olarak üret (LogoA.tsx, LogoB.tsx, LogoC.tsx),
hepsini gösteren geçici bir önizleme sayfası oluştur, ben seçtikten sonra
seçilmeyenleri sil.

TEMA UYUMU
Logo hem açık hem koyu temada okunaklı olmalı. Renk için currentColor veya
CSS değişkeni kullan, sabit hex gömme. Koyu temada ayrı varyant gerekiyorsa
onu da üret.

LOGONUN KULLANILACAĞI YERLER — hepsini güncelle:
- Sol panel üstü
- Giriş (login) ekranı
- Tarayıcı sekmesi: favicon.svg + favicon.ico yedeği
- Mobil: apple-touch-icon
- Sosyal paylaşım görseli: og-image
- PDF çıktılarının üst bilgisi (header)
- E-posta şablonları varsa onların üst bilgisi
- index.html içindeki <title> ve meta açıklaması

KABUL KRİTERLERİ
- [ ] Sol panelde "İLK ADIM PORTAL / Okul Yönetim Sistemi" görünüyor
- [ ] Üç logo konsepti önizleme sayfasında yan yana görülebiliyor
- [ ] Logo 16px'te tanınabiliyor
- [ ] Her iki temada da okunaklı
- [ ] Metinler i18n üzerinden geliyor
- [ ] npm run build hatasız

YAPMA
- Raster (png/jpg) logo üretme
- Ücretli font veya stok görsel kullanma
- Sol panelin menü yapısına dokunma
- Ben seçmeden konseptlerden birini "seçilmiş" gibi uygulama
```
