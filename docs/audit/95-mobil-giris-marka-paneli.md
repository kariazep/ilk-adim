# Rapor 95 — G95: Mobil giriş ekranı — marka şeridi + tanıtım paneli (`/login`, 1024 px altı)

Tarih: 2026-09-28 · Dal: `dev` (yerel; push aşama kapanışında) · Plan `docs/superpowers/plans/2026-09-28-g95-mobil-giris-marka-paneli.md` (`bc73cbce`) · Önceki: rapor 94.
Kod commit'leri: `49756061` (ana iş) · `d982fcea` (D-1, yalnız yorum). Yazar: Fable 5.1.
Yürütme: `fable-opus-sonnet` — `wf_43a2b313-af8` (4 ajan, 9,5 dk, ≈ 0,45 M; kabul tur 0) · D-1 `wf_9c12724e-403` (3 ajan, 4 dk, ≈ 0,25 M; kabul tur 0).

## 1. Kapsam ve karar

Kullanıcı bildirimi (2026-09-28): telefonda giriş ekranı web ile aynı görünmüyor; sol paneldeki ürün tanıtımı ve "Nasıl çalışır?" yok.

| Soru | Kullanıcı yanıtı |
|---|---|
| Mobilde tanıtım nasıl gösterilsin? | "Şerit + form + altta tanıtım" |
| Görülen tema farkı hangisi? | "Yeşil panel yok" (koyu/açık tema mantığı kapsam dışı kaldı) |
| Plan onayı | "Onayla, koşuyu başlat" |

## 2. Kök neden (systematic-debugging, kanıtlı)

- `apps/web/src/routes/auth/login.tsx` `MarkaPaneli` `<aside>` öğesi `hidden … lg:flex` taşıyordu: 1024 px (`lg`) altında `display: none`. G30 Faz 1 (B2) tasarım kararıydı; hata değil, eksik bırakılmış küçük ekran karşılığı.
- Canlı ölçüm (ilkadimportal.netlify.app/login): 390×844 → `getComputedStyle(aside).display === 'none'`; 1280×800 → panel görünür.
- G42 K4 aynı kökten doğan "ön kayıt bağlantısı mobilde kayıp" bulgusunu yalnız bağlantı kopyasıyla kapatmıştı; tanıtım ve adımlar telafisiz kalmıştı.
- vitest yakalayamazdı: jsdom medya sorgusu uygulamaz. Depodaki e2e yalnız `Desktop Chrome` görünüm alanında koşuyordu.

## 3. Yapılanlar

- `login.tsx`: kök grid çocuk sırası şerit → form → panel. Yeni mobil marka şeridi (`data-testid="giris-marka-seridi"`, `bg-sidebar marka-doku`, `lg:hidden`): logo, ürün adı, alt başlık, tema düğmesi. Panel artık her genişlikte `flex`; masaüstünde `lg:order-first` ile solda. Panel içi logo satırı ve ön kayıt bağlantısı 1024 px altında gizli (şerit ve form kopyası aynı bilgiyi taşır). Form sütunundaki eski küçük başlık kaldırıldı.
- `tests/routes/login.test.tsx`: üç yeni test (panel gizlenmez + `lg:order-first`; DOM sırası form → panel; şerit içeriği) + mevcut ön kayıt testine iki sınıf iddiası. `it` sayısı 27 → 30. Kırmızı-önce kanıtı Sonnet'çe üretildi, Opus'ça `HEAD` kopyasında yeniden üretildi (4 kırmızı / 26 yeşil).
- `e2e/giris-mobil.spec.ts` (yeni): kimliksiz, fikstürsüz; 390×844, 320×568, 1280×800. Sıra (şerit < form < panel), formun ilk ekranda olması, 4 adım, görünür ön kayıt bağlantısı tam 1, yatay taşma yok, masaüstünde panel solda ve şerit gizli.
- D-1: form sütunu ön kayıt bağlantısının üstündeki yorum "panel kendi bağlantısını taşır" diyordu; paneldeki bağlantı 1024 px altında gizli olduğundan düzeltildi (yalnız yorum; kod satırı taraması 0).
- Yeni metin, yeni token, yeni bileşen, yeni npm paketi yok. `messages.ts`, `app.css`, tema mantığı değişmedi.

## 4. Kapı (Fable)

| Kapı | Sonuç |
|---|---|
| build / lint / tsc | 0 |
| paket bütçesi (ilk yükleme, gzip) | 243,20 KB / 260 KB |
| vitest (tam) | 461 dosya / 7 820 |
| pgTAP (`db reset` sonrası) | 139 dosya / 6 620 PASS |
| e2e (`db reset → test db → e2e`, 27 spec dosyası) | 35/35 test; koşulmayan yok |
| Görsel tur (yerel önizleme) | 390 px açık + koyu, 768 px, 1280 px incelendi |

Görsel tur bulguları:

- 390 px: şerit üstte, form ilk ekranda, yeşil panel altta; koyu temada zemin ve metin okunur.
- 768 px: tek sütun, form ve panel içeriği ortalı.
- 1280 px: iki sütun korunmuş. Canlı görüntüyle arasındaki dikey fark Turnstile bileşeninden (yerelde anahtar yok, form sütunu daha kısa); sınıf değerleri Opus'ça eşdeğer doğrulandı.
- Tam sayfa görüntüsünün altındaki boş şerit yakalama yan etkisidir: DOM ölçümünde panelin alt kenarı = belge yüksekliği (1672 px), kaydırma sonunda boşluk 0 px.

Plan §8'den elle bakılamayanlar:

- Telefon yatay (844×390): görüntü kaydırılmış konumda alındı; ilk ekran ayrıca doğrulanmadı.
- Klavye Tab sırası elle yürütülmedi; DOM sırası testi (form → panel) ile dolaylı kanıtlı.

## 5. Dersler

1. jsdom medya sorgusu uygulamaz; kırılıma bağlı görünürlük yalnız gerçek tarayıcıda ölçülür. Kırılım değiştiren iş, görünüm alanı sabitlenmiş bir e2e testi taşır (`test.use({ viewport })`).
2. Bir içeriği kırılımla gizleyen karar, o içeriğin küçük ekran karşılığını aynı işte tanımlar. Yalnız "en kritik parçayı" (G42 K4: bağlantı) kurtarmak kalan içeriği görünmez bırakır.
3. Yeni arayüzü ölçen e2e spec'ini yazan Sonnet spec'i koşamaz (`dist/` eskidir). Spec gövdesi planda birebir verilip koşu Opus denetimine (build sonrası) bırakıldığında tur 0'da kabul alındı.
4. Görsel turda test tarayıcısındaki eski oturum kaydı (`sb-127-auth-token`) yerel Supabase kapalıyken `/login`'i iskelet ekranında bırakır; tur öncesi kayıt silinir ya da Supabase açılır.
5. Çok satırlı JSX blok yorumunun devam satırları yorum işareti taşımaz; "yalnız yorum değişti" ölçütü genel önek süzgeciyle değil, kod belirteci taramasıyla (`className`, `<Link`, `to=` …) ölçülür.

## 6. Açık kalemler

- Canlı site, bu commit'ler `dev`'e push edilip `main`'e alınana kadar eski görünümdedir (kullanıcı kararı: push/PR zamanı).
- 🔒 Kullanıcı: yayın sonrası gerçek telefonda `/login` kontrolü (şerit, form, alttaki tanıtım; koyu tema).
- Kapsam dışı bulgu: yeşil `marka-doku` zemin üstündeki 12 px beyaz yazılar (ör. alt başlık) bazı noktalarda AA kontrast eşiğinin altına düşebilir. Masaüstü panelde G30'dan beri var; mobil şerit aynı görünümü taşır. Ölçülmedi, düzeltilmedi.
