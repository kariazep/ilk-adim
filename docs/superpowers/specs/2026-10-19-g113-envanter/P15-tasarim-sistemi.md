# P15 — Tasarım sistemi: token'lar (app.css açık/koyu), tipografi, bileşen kiti (components/ui), showcase, bekçi testleri

> G113 keşif envanteri · 2026-10-19 · Sonnet 5.5 (max efor) salt-okuma denetimi, Opus 5.5 sentezi ayrı (tasarım belgesi §2.3). Okunan dosya: 96 · bakılan görüntü: 44 · ekran: 21 · bulgu: 85. Bu belge tarihli bir kayıttır (bulgular doğrulanmadan plana girmez; çürütme aşaması tasarım belgesinde).

## Ortak desenler

- İYİ — Token tabanlı iki tema + 'dark:' yasağı: ekranlar yalnız token sınıfı kullandığından palet, köşe ve tipografi değişikliği tek dosyada (app.css) yapılabilir. Yeniden tasarımı ucuzlatan en değerli varlık; maliyet testlerin hex pinlerinde (Bekçi testleri kaydı).
- İYİ — Radix + cva + forwardRef kiti: klavye gezinmesi, odak tuzağı, ARIA rolleri sağlam; ortak focus-visible halkası, prefers-reduced-motion genel kill-switch'i, dokunmatikte hedef büyütme (pointer-coarse), tablo → kart dönüşümü, veli alt gezinmesi.
- İYİ — Disiplin kültürü: design-guard, kontrast ve token↔showcase bekçileri, 'dört durum' kuralı, h1-parite, ui→features yön bekçisi; AA-altı kalemler gizlenmeyip kayda geçmiş. Yazdırma sözleşmesi (data-print-*), DisaAktarMenusu odak iadesi, MaskeliDeger fail-closed KVKK, Türkçe ayrıntılar (tr takvim, lang=tr ile İ/ı, tr-TR sayı/₺).
- KÖTÜ — Kontrast/görünürlük: kontrol kenarı 1.24:1 (açık) / 1.20:1 (koyu), primary buton ve aktif sekme 3.37:1, danger-bg 4.35:1, placeholder 4.34:1, iki metin kademesi aynı renk, koyuda yüzey ayrımı yok. Kural değişiklikleri kullanıcıya düşer (K1/V3 marka kararı, md.15).
- KÖTÜ — Okunabilirlik/mobil: metnin %73'ü 12 px; 15 px alan yazısı iPhone'da odak zoom'u tetikler; 44 px kontroller masaüstünde yoğunluğu düşürür; tablo hücreleri kırılır (nowrap/min-w yok); SekmeCubugu ≈37 px.
- KÖTÜ — Eksik ilkeller: ErrorState, tek Alert (≈35 el yazımı kutu), CheckboxField/SwitchField, Combobox, ay-yıl seçici/DateRange/TimePicker, SearchInput/InputGroup, TextLink, Popover, Breadcrumb, Stepper, Chart, Dropzone, DialogBody, tabloda satır durumu/sıralama/sticky; Tooltip yazılmış ama üretimde hiç kullanılmıyor.
- KÖTÜ — Görsel dil bölünmeleri: dört sekme sözlüğü, aynı aidat durumu için damga (yönetici) ve hap (veli), beş basamaklı köşe merdiveni, dokuz ikon boyutu, ≥12 bağlantı stili, iki popover yüzeyi, üç tema anahtarı, üç ilerleme dili, el yazımı avatar daireleri, üç grafik dili.
- KÖTÜ — Kural–bekçi–gerçek uyumsuzlukları: md.14 (büyük harf/tracking-widest) ile ≈39 kullanım, boşluk ölçeği ile gap-1.5 279 kullanım, md.4 ('className ile ezilmez') ile Dialog max-w/Sheet w override'ları; bazıları bekçisiz, bazıları regex açığında.
- KÖTÜ — Metin gömme: ui/ içinde 8 dosyada Türkçe sabit (RoleBadge, ConsentBadge, AttendanceToggle, MoodPicker, AdimPatikasi, Dialog/Sheet 'Kapat', DatePicker); 'Tekrar dene' metni 176 dosyada yeniden yazılıyor; CLAUDE.md ve §10.7 'metin koda gömülmez' ile çelişir.
- KÖTÜ — Dokümantasyon/test: showcase yalnız DEV, bölüm başına kopya yardımcılar, elle token tabloları (161 hex), görsel regresyon ve axe yok; tasarım sistemi proje sahibi ve tasarımcı için görünmez.
- KÖTÜ — Hareket/derinlik: açılış-kapanış animasyonu yok (Dialog, Sheet, menüler, toast), elevation merdiveni yok, koyuda kart sınırı/gölge görünmez, color-scheme tanımsız (yerel tarih/saat/scroll koyuda açık).

## Modül notu

P15 — Tasarım sistemi. Kanıt yolları: components/ lib/ hooks/ routes/ features/ styles/ = apps/web/src/ altı; tests/ = apps/web/tests/; tarama-acik\|koyu/… = ekran görüntüleri. GÜÇLÜ: token tabanlı iki tema + yasak/bekçi kültürü (palet tek dosyadan değişir), Radix tabanlı sağlam erişilebilirlik iskeleti, dört durum disiplini, tablo→kart ve dokunmatik hedef kuralları, yazdırma/KVKK/Türkçe ayrıntıları. EN BÜYÜK SORUNLAR: (1) kontrol kenarı 1.2:1, primary buton ve aktif sekme 3.37:1; (2) metnin ¾'ü 12 px, 15 px alanlar iPhone'da zoom tetikler; (3) dört sekme dili, damga/hap ikiliği, köşe/ikon/link dağınıklığı, ≈35 el yazımı uyarı kutusu; (4) eksik ilkeller (ErrorState, Alert, CheckboxField, Combobox, ay-yıl seçici, tablo satır durumu, DialogBody) — doğum tarihi ≈48 tıklama, uzun dialog kaydırılamıyor; (5) animasyonsuz katmanlar, ayrışmayan yüzeyler (özellikle koyu), çıplak boş durumlar, grafik dili yok; (6) tasarım sistemi görünmez (showcase yalnız DEV) ve testler değer pinine bağlı. ÖNERİLEN YÖN 'Tema v3 — Sakin Profesyonel': nötr-öncelikli yüzeyler, tek AA'lı marka yeşili (#0F8743 ailesi), 3:1 kontrol sınırı, 4 kademeli metin merdiveni, 14/16 px tabanlı ölçek, 8/12/16 köşe, kontrol yüksekliği 36/44 tokenı, 120-200 ms giriş/çıkış hareketi, tek sekme/uyarı/durum dili, nötr sidebar. SIRA: (a) marka kararından bağımsız hızlı kazanımlar: primary AA, kontrol sınırı, placeholder, color-scheme, 16 px alan, aria-label zorunluluğu, DatePicker dropdown, Dialog gövdesi, whitespace-nowrap; (b) token katmanı (3 katman + takma adlar + eşik tabanlı testler); (c) eksik bileşenler ve tek dil birleştirmeleri; (d) görsel yeniden ele alış (sidebar, kartlar, rozetler, koyu tema); (e) axe + görsel regresyon + yayımlanan stil rehberi. KULLANICIYA DÜŞEN KARARLAR: K1/V3 marka paleti ve birincil dolgu, md.15 (alan kenarlığı), 12 px taban ölçeği, Nunito kapsamı (tek aile), token adı değişimi, hex pin testlerinin gevşetilmesi, showcase yayını, yeni devDependency (@axe-core/playwright). Giriş paketi bütçesi (≤260 KB gzip): yeni bileşenler bağımlılıksız (Radix + CSS), grafik/showcase lazy. DOĞRULANMAMIŞ/VARSAYIM: iOS odak zoom'u (bilinen Safari davranışı, cihazda ölçülmedi); açık katmanlar (Dialog, menü, toast, takvim) ve yazdırma çıktısı görüntülerde yok, kaynak koddan değerlendirildi; kontrast oranları app.css hex'lerinden hesaplandı.

## Ekranlar

- /dev/showcase — Tasarım Sistemi Showcase (Yalnız geliştirme (import.meta.env.DEV); oturum/rol yok, üretimde rota kayıtlı değil) · 3 eylem · 1 alan · 1 liste · 5 bulgu
- Token'lar — renk (app.css @theme açık + .dark koyu) — Yok (bileşen ailesi; kendi H1 değerini üretmez) (Tüm roller (ortak bileşen)) · 0 eylem · 0 alan · 0 liste · 8 bulgu
- Token'lar — tipografi (yazı aileleri, 5'li ölçek, ağırlık) — Yok (bileşen ailesi; kendi H1 değerini üretmez) (Tüm roller (ortak bileşen)) · 0 eylem · 0 alan · 0 liste · 4 bulgu
- Token'lar — köşe, gölge, boşluk, hareket, ikon, ölçü (+ global taban) — Yok (bileşen ailesi; kendi H1 değerini üretmez) (Tüm roller (ortak bileşen)) · 0 eylem · 0 alan · 0 liste · 6 bulgu
- Tema mekanizması (theme-init.js + index.html + lib/theme.ts + useTheme + ThemeToggle) — Yok (bileşen ailesi; kendi H1 değerini üretmez) (Tüm roller (ortak bileşen)) · 3 eylem · 0 alan · 0 liste · 3 bulgu
- Button (+ FileTrigger) — Yok (bileşen ailesi; kendi H1 değerini üretmez) (Tüm roller (ortak bileşen)) · 4 eylem · 1 alan · 0 liste · 5 bulgu
- Input / Textarea / Label / FormField — Yok (bileşen ailesi; kendi H1 değerini üretmez) (Tüm roller (ortak bileşen)) · 0 eylem · 4 alan · 0 liste · 4 bulgu
- Select / Checkbox / RadioGroup / Switch — Yok (bileşen ailesi; kendi H1 değerini üretmez) (Tüm roller (ortak bileşen)) · 1 eylem · 3 alan · 1 liste · 4 bulgu
- DatePicker — Yok (bileşen ailesi; kendi H1 değerini üretmez) (Tüm roller (ortak bileşen)) · 2 eylem · 1 alan · 0 liste · 3 bulgu
- Card / PageHeader / Separator (yüzey ve sayfa başlığı) — PageHeader her sayfanın tek <h1> öğesini üretir (menü etiketi = sayfa H1); Card/Separator H1 üretmez (Tüm roller (ortak bileşen)) · 1 eylem · 0 alan · 0 liste · 3 bulgu
- Tabs / SekmeCubugu (+ SayfaSeridi, GrupSeridi) — Yok (bileşen ailesi; kendi H1 değerini üretmez) (Tüm roller (ortak bileşen)) · 1 eylem · 0 alan · 0 liste · 4 bulgu
- Badge ailesi + Avatar (durum ve kimlik göstergeleri) — Yok (bileşen ailesi; kendi H1 değerini üretmez) (Tüm roller (ortak bileşen)) · 0 eylem · 0 alan · 0 liste · 5 bulgu
- VeriTablosu / VeriKarti — Yok (bileşen ailesi; kendi H1 değerini üretmez) (Tüm roller (ortak bileşen)) · 2 eylem · 0 alan · 2 liste · 4 bulgu
- EmptyState / UnauthorizedState / Skeleton (dört durum bileşenleri) — Yok (bileşen ailesi; kendi H1 değerini üretmez) (Tüm roller (ortak bileşen)) · 1 eylem · 0 alan · 0 liste · 3 bulgu
- Stat / StatDelta (+ grafik dili) — Yok (bileşen ailesi; kendi H1 değerini üretmez) (Tüm roller (ortak bileşen)) · 1 eylem · 0 alan · 0 liste · 3 bulgu
- Dialog / ConfirmDialog / Sheet — Yok (bileşen ailesi; kendi H1 değerini üretmez) (Tüm roller (ortak bileşen)) · 2 eylem · 0 alan · 0 liste · 4 bulgu
- DropdownMenu / Tooltip / Toast — Yok (bileşen ailesi; kendi H1 değerini üretmez) (Tüm roller (ortak bileşen)) · 1 eylem · 0 alan · 0 liste · 3 bulgu
- Alan bileşenleri: AttendanceToggle / MoodPicker / MaskeliDeger / LotteryTicket — Yok (bileşen ailesi; kendi H1 değerini üretmez) (owner, admin, teacher (Yoklama, Günlük Rapor)) · 2 eylem · 2 alan · 0 liste · 4 bulgu
- Bilgi ve ilerleme: UyariKutusu / KatlanirBolum / AcilirSatir / AdimPatikasi / YolTarifi / IlerlemeCubugu — Yok (bileşen ailesi; kendi H1 değerini üretmez) (Tüm roller (ortak bileşen)) · 1 eylem · 0 alan · 0 liste · 4 bulgu
- Dışa aktarma ve yazdırma: DisaAktarMenusu + print.css + YazdirmaAnteti/AltBilgi/Tablosu — Yok (bileşen ailesi; kendi H1 değerini üretmez) (owner, admin, accounting (liste ekranı izinlerine göre)) · 1 eylem · 0 alan · 0 liste · 3 bulgu
- Bekçi testleri (design-guard, kontrast, tokens, token-showcase-paritesi) — Yok (bileşen ailesi; kendi H1 değerini üretmez) (Tüm roller (ortak bileşen)) · 0 eylem · 0 alan · 0 liste · 3 bulgu

### /dev/showcase — Tasarım Sistemi Showcase

**Roller:** Yalnız geliştirme (import.meta.env.DEV); oturum/rol yok, üretimde rota kayıtlı değil · **Amaç:** Geliştiricinin token tablolarını ve components/ui bileşenlerini tek sayfada, varyant/durum örnekleriyle ve açık-koyu geçişle elle doğrulaması. Üretime çıkmaz; proje sahibi/tasarımcı sayfayı göremez.

**Dosyalar:** `apps/web/src/routes/dev/showcase.tsx`, `apps/web/src/routes/dev/showcase/ (34 bölüm dosyası; tokens-section.tsx, button-section.tsx, form-section.tsx, group2/group3/overlay/date-picker/domain…)`, `apps/web/tests/ui/showcase.test.tsx`, `apps/web/tests/token-showcase-paritesi.test.ts`

**Başlık şeridi:** açıklama var — "Yalnız geliştirmede — tüm token, komponent varyant ve durumlar tek sayfada (teknik-mimari.md §9.5)."; eylemler: ThemeToggle (açık/koyu, başlığın üstünde)

**Gezinme:** sekmeler — (yok); alt gezinme: 'Bölümler' nav'ı: 34 çapa bağlantısı (flex-wrap tek şerit; sticky/arama yok); her bölüm h2 + çapa id

**Bölümler (sırayla):**

1. 1 Token'lar (9 açık dizi + koyu override tablosu, 161 elle yazılmış hex) · 2 Button + Label (5×3 matris, loading/disabled/asChild, kontrast istisnası notu) · 3 Form kontrolleri (6 kontrol × boş/dolu/error/disabled + RHF/zod FormField)
2. 4 Yapı (Badge, Card, PageHeader, Tabs, SekmeCubugu, Avatar, FileTrigger) · 5 Veri (Skeleton, EmptyState, Stat, VeriTablosu, dört durum vitrini) · 6 Katmanlar (Dialog, Sheet, ConfirmDialog, Dropdown, Tooltip, Toast) · 7 Tarih Seçici · 8 Alan komponentleri
3. 9-34 özellik bölümleri: İletişim, Sağlık&Kayıt, Operasyon, Kampüs, Şoför, Vasi, Bülten, Maskeli Değer, İmza, Düzen, Tören, IlerlemeCubugu, UyariKutusu, KatlanirBolum, Kayıt Formu, İçe Aktarma, Şube Dağıtımı, Yıl Devri, Veliler, Veri Paketi, Seçim Çubuğu, StatDelta, Aidat kalemleri, Yol tarifi, Açılır satır, Dışa Aktar Menüsü

**Eylemler:**

- **Gündüz/Gece** (ikon; Sayfa başı): html.dark sınıfını değiştirir; tüm bölümler token ile koyulaşır — koşul: yalnız DEV
- **Bölüm bağlantıları (34)** (link; Bölümler nav'ı): Sayfa içi çapaya kaydırır
- **Örnek düğmeler** (secondary; Bölüm kartları): Gerçek işlem yapmaz; toast.info('Bu bir örnek buton…')

**Veri giriş alanları:**

- FormField örneği (RHF + zod) › **Ad Soyad · Sınıf · Not · Bildirim (switch) · Kabul (checkbox)** (özel, zorunlu): Ad/Sınıf zorunlu; Kabul refine(v => v === true) — Etiket checkbox/switch'in üstünde (üretim formlarıyla aynı kalıp)

**Listeler:**

- **Token tabloları** — sütunlar: Renk kutusu, Ad, Hex, Kontrast/gerekçe notu; süzgeçler: —; sıralama: Aile sırası (marka, yüzey-metin, semantic, accent, sınıf, sidebar, patika, yoklama, logo); sayfalama: Yok; kart dönüşümü: Yok; satır eylemleri: —

**Dört durum:** yükleniyor — Yok — tamamen statik (sorgu/hook yok).; boş — Uygulanamaz.; hata — Yok — ağaç dışı top-level rota; yalnız Sentry global yakalayıcı.; yetkisiz — Yok — rota yalnız DEV'de; üretimde sayfa bulunmaz.

**Bulgular:**

- [orta · bilgi-mimarisi] Showcase yalnız DEV'de var: üretimde/staging'de ve teknik olmayan proje sahibi için erişilemez; yeniden tasarım tartışmasında ortak bir başvuru sayfası yok. — kanıt: apps/web/src/routes/router.tsx (import.meta.env.DEV bloğu) — öneri: Bayrakla (VITE_STIL_REHBERI=1) ayrı lazy chunk olarak staging'de yayınla; giriş paketi bütçesine girmez.
- [orta · tutarlilik] Her bölüm ExampleCard/ControlGroup'u kendi dosyasında yeniden tanımlıyor (25 ve 23 kopya). Bölümlerin yarısı sistem değil ürün kompozisyonu (Şoför, Vasi, Bülten, Yıl Devri…) ve features/ ithal ediyor (imza-section, toren-section). — kanıt: apps/web/src/routes/dev/showcase/*.tsx (function ExampleCard / function ControlGroup) — öneri: showcase-kit.tsx tek yardımcı seti; ürün kompozisyonları ayrı 'Örnekler' kümesi.
- [orta · tutarlilik] Token tabloları elle yazılı (161 hex) ve ayrı parite testi gerektiriyor; açıklamalar yine bayatlıyor: natural-border için 'beyaz kartta 1.32' yazıyor, ölçüm 1.24:1. — kanıt: apps/web/src/routes/dev/showcase/tokens-section.tsx (SURFACE_TEXT_TOKENS); apps/web/tests/kontrast.test.ts — öneri: Tablolar app.css'ten dev-zamanı üretilsin; kontrast canlı hesaplansın.
- [orta · ux] Yalnız statik matris: hover/odak/basılı zorlaması, 375/768/1280 çerçeveleri, açık-koyu yan yana ve kontrast paneli yok; AA-altı kalemler yalnız Button notunda. Gezinme düz 34 bağlantı, başlıklar iş kodu taşıyor ('G28 Adım 2'); showcase testi yalnız başlık varlığını doğruluyor. — kanıt: apps/web/src/routes/dev/showcase.tsx (SECTIONS); apps/web/tests/ui/showcase.test.tsx — öneri: Durum şeridi + genişlik çerçeveleri + gruplu yapışkan içindekiler; başlıklarda iş kodu yok.
- [düşük · gorsel] ThemeToggle sidebar renkleriyle çizili (text-sidebar-foreground açıkta #FFFFFF, bg/border sidebar-foreground/10); showcase'te açık yüzeyde beyaz-üstü-beyaz: düğme görünmez, koyu temaya geçiş fark edilmiyor. — kanıt: apps/web/src/components/layout/theme-toggle.tsx; apps/web/src/routes/dev/showcase.tsx — öneri: Ortak ThemeSwitch (yüzey/sidebar varyantı).

**Yeniden düzenleme fırsatları:**

- Showcase'i yayımlanabilir 'Stil Rehberi'ne çevir: Temeller / Bileşenler (durum matrisi, ne zaman kullanılır, kod örneği, kontrast tablosu) / Örnekler; açık-koyu yan yana; token sayfası app.css'ten otomatik.
- Mobil/tablet çerçeveleri ve prefers-reduced-motion/pointer-coarse önizleme anahtarları ekle.
- Kural değişikliği: §9.5 'yalnız geliştirmede' güncellenir; yayın kararı kullanıcıya aittir.

**Görüntü notları:** Görüntüsü yok (yalnız DEV); kaynak koddan değerlendirildi. KORUNACAK: varyant × boyut matrisi, her form kontrolü için boş/dolu/error/disabled dörtlüsü, dört durum vitrini, koyu override tablosu fikri.

### Token'lar — renk (app.css @theme açık + .dark koyu) — Yok (bileşen ailesi; kendi H1 değerini üretmez)

**Roller:** Tüm roller (ortak bileşen) · **Amaç:** Marka, yüzey, metin, kenarlık, durum, kategori, sınıf, sidebar, patika, yoklama ve logo renklerinin tek doğru kaynağı; açık değerler @theme'de, koyu değerler .dark'ta aynı adlarla ezilir. Ekranlar yalnız token sınıfı kullandığından tema/palet tek dosyadan değişir.

**Dosyalar:** `apps/web/src/styles/app.css`, `apps/web/tests/tokens.test.ts`, `apps/web/tests/kontrast.test.ts`, `apps/web/src/routes/dev/showcase/tokens-section.tsx`, `docs/audit/30-tema-v2.md (§3 AA-altı kalemler)`

**Başlık şeridi:** açıklama yok; eylemler: —

**Gezinme:** sekmeler — (yok); alt gezinme: yok

**Bölümler (sırayla):**

1. Marka (natural-sage #12A150, accent #047857, gold, cream; sage-warm-hover/sage-deep ölü) · Yüzey/metin (surface #F4FAF6, raised #FFFFFF, hover, overlay, text #45534B, text-strong #16241C, secondary #44544A, muted #5D6F64) · Kenarlık (border = border-subtle #DCEAE0, border-strong #748B7D)
2. Semantic (success/danger/warning/info/neutral + -bg/-border/-solid) · Kategori accent (6 aile × metin/zemin) · Sınıf class-1…6 · Sidebar (4) · Patika (4) · Yoklama (4, iki temada aynı hex) · Yarı saydam v2 (10) · Logo (5)
3. Açık blokta 79 renk token'ı (69 hex + 10 rgb; 58 benzersiz hex); .dark 66 override (52 hex + 14 rgb)

**Dört durum:** yükleniyor — Uygulanamaz.; boş — Uygulanamaz.; hata — Token eksikse Tailwind sessizce sınıf üretmez (G41 warning-border: kenarlıksız kart).; yetkisiz — Uygulanamaz.

**Bulgular:**

- [yüksek · erisilebilirlik] Kontrol kenarlığı WCAG 1.4.11'in 3:1 eşiğinin çok altında: natural-border #DCEAE0 beyaz kartta 1.24:1, koyuda 1.20:1. Input, Textarea, Select, DatePicker, boş Checkbox/Radio ve kapalı Switch bu token'a bağlı; G101 yalnız Button.secondary ve araç çubuğu Select'ine border-strong (3.66/3.54) verdi, md.15 alanı bilerek 'natural-border KALIR' bıraktı. Formlarda alanlar ve boş kutular zor seçiliyor, koyuda neredeyse yok. — kanıt: apps/web/src/styles/app.css --color-natural-border; tests/kontrast.test.ts (koyu border 1.20:1 ölçüm kaydı); tarama-acik/yonetici/children_new-1280.jpeg; tarama-koyu/yonetici/children_new-1280.jpeg — öneri: --color-border-control (= natural-border-strong #748B7D / koyu #68786C) tüm kontrollere; kart/tablo ayraçları dekoratif kalır. §9.4 md.15 değişir — karar kullanıcıda.
- [yüksek · erisilebilirlik] natural-sage #12A150 üstünde beyaz etiket 3.37:1: Button primary (dinlenme), SekmeCubugu aktif sekme (12 px), DatePicker seçili gün, onaylı Checkbox/Radio/Switch. Hover'daki accent 5.48:1 geçiyor, yani düğme basılmadan önce daha az okunaklı. 15px/600 büyük metin sayılmaz. Bilinçli (V3 marka kimliği) ama en çok kullanılan eylem AA altında. — kanıt: apps/web/src/styles/app.css --color-natural-sage; components/ui/button.tsx buttonVariants.primary; components/ui/sekme-cubugu.tsx; tests/kontrast.test.ts (çift ölçülmüyor) — öneri: Dolgu #0F8743 (beyaz 4.60:1; zaten sidebar rengi), hover #0E7A3C (5.43), basılı #0B6B35 (6.63); #12A150/#46C97D yalnız dekor. Aynı hue; K1/V3 kararı kullanıcıda.
- [orta · erisilebilirlik] danger #D32F2F danger-bg #FDECEA üstünde 4.35:1; class-2 #B45309 %10 zeminde 4.39:1 (K1 gevşetmesi). Badge, MuhurRozet, error Toast, UyariKutusu ve dangerSecondary hover'ı bu çifti kullanıyor. — kanıt: apps/web/src/styles/app.css --color-semantic-danger-bg; tests/kontrast.test.ts ('Badge danger tonu') — öneri: danger #C62828 (danger-bg'de 4.92, beyazda 5.62), class-2 #A94C08 (%10 zeminde 4.88).
- [orta · tutarlilik] natural-text #45534B ile natural-text-secondary #44544A ayırt edilemez (1.01:1): dört metin kademesi pratikte üç. Başlık tabanı text-strong (15–16:1) bileşen sınıflarıyla ezilmiş (PageHeader h1, CardTitle, DialogTitle 'text-natural-text'); text-strong yalnız 27 yerde, text 756, muted 725, secondary 453: başlık ve gövde aynı renk. — kanıt: apps/web/src/styles/app.css --color-natural-text(-secondary); components/ui/page-header.tsx; card.tsx (CardTitle) — öneri: Merdiven: strong #101C16 (17.5) · default #2B3A31 (12.0) · secondary #4A5A51 (7.3) · muted #5D6F64 (5.0); başlıklar strong.
- [orta · tutarlilik] Palet çoğalması: yeşil ailesinde ≥8 ton (sage, sage-light, accent, sidebar, sidebar-hover, attendance-present, success, logo-leaf), mavide 6 (info, info-text, accent-blue = class-3 #1D4ED8, accent-sky, attendance-excused, path-info). 12 token üretimde sıfır kullanımda: natural-gold-bg, class-1…6-bg, sage-warm-hover, sage-deep (eski zeytin paleti), beige, logo-disc, path-info; showcase ve testlerde yaşıyor. — kanıt: apps/web/src/styles/app.css @theme; routes/dev/showcase/tokens-section.tsx; tests/tokens.test.ts — öneri: Ölü token'ları sil; yeşil/maviyi 'marka 600/700 + vurgu + dekor' üç role indir.
- [orta · gorsel] Rol renkleri (owner mor, admin turuncu, accounting mavi, parent pembe) ile 6 sınıf rengi hue paylaşıyor (class-3 = accent-blue aynı hex; class-6 ≈ owner mor; class-4/5 ≈ parent pembe). Kurucu pano banner'ı açıkta pastel mor-pembe-yeşil degrade, koyuda canlı mor: marka yeşiliyle ilgisiz, iki temada farklı karakter. — kanıt: components/ui/role-badge.tsx ROLE_CLASSES; features/dashboard/components/rol-banner.tsx; tarama-acik/yonetici/index-1280.jpeg; tarama-koyu/yonetici/index-1280.jpeg — öneri: Tek kategori paleti (8–10 ton, hue çakışmasız); banner marka tonlarından türer.
- [orta · erisilebilirlik] Koyu temada yüzey merdiveni 1.07–1.14, kart kenarlığı 1.20:1, gölge siyah zeminde görünmez: kartlar zemine karışıyor, Skeleton görünmez, seçili sekme çipi trackten koyu (ters kabartma). Kaydırma çubuğu thumb'ı natural-border (1.18:1 açık / 1.34:1 koyu); ::placeholder opacity .9 ile 5.35→4.34:1. — kanıt: apps/web/src/styles/app.css .dark, ::-webkit-scrollbar-thumb, ::placeholder; tarama-koyu/yonetici/settings_hesabim-1280.jpeg — öneri: Koyuda 4 basamaklı yükseklik (bg0 #0B100D → bg3 #212D26), kart sınırı ≥1.5:1, kontrol sınırı ≥3.5:1, thumb ≥3:1; placeholder için ayrı token.
- [orta · gorsel] Açık sidebar tam yükseklikte doygun yeşil (#0F8743) + yaprak dokusu; 256 px'lik blok içerikle yarışıyor; aktif öğe zeytin #586B4D zeminle 1.26:1; AA için üç yardımcı (marka-doku-yan, filiz-yan, .dark override). Koyuda sidebar slate-950 (#020617, mavi-siyah) yeşil-siyah yüzeylerle uyuşmuyor, dokulu gradyan çamurlaşıyor. — kanıt: apps/web/src/styles/app.css --color-sidebar, @utility marka-doku-yan; tarama-koyu/yonetici/index-1280.jpeg — öneri: Nötr koyu orman (#10201A) ya da açık yüzeyli sidebar; marka yeşili aktif göstergede; doku yalnız giriş paneline.

**Yeniden düzenleme fırsatları:**

- Tema v3 'Sakin Profesyonel': nötr-öncelikli yüzeyler (uygulama #F5F7F6, kart #FFFFFF, subtle #EEF2EF), tek marka yeşili (#0F8743/#0E7A3C/#0B6B35), vurgu/bağlantı #047857, kontrol sınırı #748B7D, kart ayracı #D3DED7 (1.38:1, dekoratif).
- Üç katmanlı token (ham → rol → bileşen); natural-* adları bir sürüm takma ad; §9.2 'adlar bağlayıcı' güncellenir. Kategori paleti rol/sınıf/takvim/yoklama için tek set. Sidebar nötr, koyu tema yükseklik merdivenli.
- İsteğe bağlı okul markası (logo + tek vurgu rengi, kayıtta AA doğrulaması); grafik paleti --chart-1..6 (mavi #2563EB, turuncu #C2410C, camgöbeği, menekşe, pembe, gri), gelir/gider mavi-turuncu.

**Görüntü notları:** Açık: mint zemin + beyaz kartlar + parlak yeşil sidebar; kartlar yalnız soluk çizgi/gölgeyle ayrışıyor. Koyu: yeşil-siyah yüzeyler, sidebar'da teal→kahve gradyan, banner canlı mor; boş kutu ve kapalı anahtar neredeyse yok. KORUNACAK: yeşil/doğa kimliği, token-sınıflı ekranlar (palet tek yerden), açık/koyu paritesi, hover/overlay/danger-solid gibi tema-bağımsız token disiplini.

### Token'lar — tipografi (yazı aileleri, 5'li ölçek, ağırlık) — Yok (bileşen ailesi; kendi H1 değerini üretmez)

**Roller:** Tüm roller (ortak bileşen) · **Amaç:** Inter (gövde), Nunito Variable (display: h1-h6, KPI rakamı), JetBrains Mono; 12/15/18/24/30 px ölçeği (+ kura sahnesi 48/64); ağırlık 400/600, 700 yalnız title/display.

**Dosyalar:** `apps/web/src/styles/app.css (--font-*, --text-*, @layer base)`, `apps/web/src/main.tsx`, `apps/web/src/lib/cn.ts`, `apps/web/tests/design-guard.test.ts`

**Başlık şeridi:** açıklama yok; eylemler: —

**Gezinme:** sekmeler — (yok); alt gezinme: yok

**Bölümler (sırayla):**

1. Ölçek: caption 12/1.4 · body 15/1.5 · subtitle 18 · title 24 · display 30 · sahne-48/64; taban body 15 Inter, h1-h6 Nunito 700
2. Yardımcılar: tabular-nums (99 kullanım), font-display (150), font-mono (56)

**Dört durum:** yükleniyor — Uygulanamaz.; boş — Uygulanamaz.; hata — Yazı tipi yüklenemezse system-ui yedeği.; yetkisiz — Uygulanamaz.

**Bulgular:**

- [yüksek · erisilebilirlik] 12 px metin baskın: tarama metin düğümlerinin %73,2'si 12 px (koyuda %76,1), %23,3'ü 15 px, 18 px ve üstü %3,4; text-caption 1.195, text-body 848 yerde. Nav, tablo başlığı, form etiketi, rozet, sekme, uyarı gövdesi hep 12 px; hedef kitle veliler (telefonda) ve okul personeli. — kanıt: apps/web/src/styles/app.css --text-caption; tarama-acik/metrics.json (fonts); tarama-acik/yonetici/children-1280.jpeg — öneri: 12 yalnız rozet/yardımcı · 13 caption · 14 etiket/tablo/nav · 15-16 gövde · 18 · 22 · 28. §9.2 '12px taban' değişir.
- [yüksek · ux] Input/Textarea 'text-body' = 15 px: iOS Safari 16 px altı alana odaklanınca sayfayı yakınlaştırır ve geri küçültmez (viewport'ta maximum-scale yok, doğru). Veli portalındaki tüm metin alanları iPhone'da zıplar. — kanıt: apps/web/src/components/ui/input.tsx; textarea.tsx; apps/web/index.html — öneri: Alan yazısı 16 px (en az pointer-coarse'ta) ya da gövde 16.
- [orta · gorsel] Ağırlık düzleşmesi: font-semibold 795, bold 165, normal 22, medium 9; 500 kademesi yok, hiyerarşi yalnız boyutta. Başlıklar aileler arasında dağınık: h1-h6 ve 150 font-display Nunito, başlık görevli 'p.font-semibold' Inter; KatlanirBolum Nunito 700, CardTitle/DialogTitle 600, PageHeader 700. — kanıt: components/ui/label.tsx; button.tsx; katlanir-bolum.tsx; card.tsx; dialog.tsx — öneri: 400 gövde · 500 etiket/nav · 600 düğme/başlık · 700 display; tek Heading bileşeni ve tek aile.
- [düşük · tutarlilik] md.14 alt etiketlerde BÜYÜK HARF ve tracking-widest yasaklar ama BANNED_TRACKING 'tracking-widest'i yakalamıyor (öz-test false bekliyor): ≈39 tracking-widest, ≈66 uppercase sınıf kullanımı sürüyor (veli kartları, Evrak KPI'ları 'GENEL EVRAK UYUM ORANI'). Ölçek kapalı değil: Tailwind --text-xs…9xl derleniyor (text-xs 1 yerde); cn.ts font-size grubunda text-sahne-48/64 yok. — kanıt: tests/design-guard.test.ts BANNED_TRACKING; lib/cn.ts; tarama-acik/yonetici/documents-1280.jpeg — öneri: Regex 'tracking-wide(r\|st)' + tek Overline bileşeni; @theme'de '--text-*: initial'.

**Yeniden düzenleme fırsatları:**

- Tek UI ailesi Inter Variable (14/16 ölçek); Nunito yalnız marka anlarında (giriş hero, KPI rakamı, boş durum başlığı); karar kullanıcıda.
- Rol ölçeği: display 30/36 · title 22/28 · subtitle 18/24 · body 15-16/24 · label 14/20 (500) · caption 13/18; alan 16; tabular-nums sayı hücresinde varsayılan.

**Görüntü notları:** children-1280: tablo başlıkları, rozetler, nav etiketleri 12 px; 15 px yalnız alan ve ana hücre. Nunito 24-30 px KPI rakamları okunaklı. KORUNACAK: Nunito bold KPI + tabular-nums, tr-TR sayı/₺ biçimi, lang=tr ile doğru İ/ı büyütme.

### Token'lar — köşe, gölge, boşluk, hareket, ikon, ölçü (+ global taban) — Yok (bileşen ailesi; kendi H1 değerini üretmez)

**Roller:** Tüm roller (ortak bileşen) · **Amaç:** Köşe (6/8/12/16/24), gölge (card, card-hover, popover), özel ölçüler (touch 44, badge 18, chat 480, lightbox 65vh), hareket dili (fadeIn, hover-lift, tören keyframe'leri, ease-toren), global taban ve reduced-motion kill-switch.

**Dosyalar:** `apps/web/src/styles/app.css`, `apps/web/tests/tokens.test.ts`, `apps/web/src/components/layout/page-container.tsx`

**Başlık şeridi:** açıklama yok; eylemler: —

**Gezinme:** sekmeler — (yok); alt gezinme: yok

**Bölümler (sırayla):**

1. Köşe kullanımı: lg 209, xl 113, 2xl 94, 3xl 29, full 60, md 33 · Gölge: card 22, card-hover 3, popover 14
2. Hareket: fadeIn 0.4s, hover-lift (-2px), nabiz, bilet-cek/kart-ac/muhur-bas/akis, --ease-toren; global: ::selection, 9px scrollbar, sayı spinner gizli

**Dört durum:** yükleniyor — Uygulanamaz.; boş — Uygulanamaz.; hata — Uygulanamaz.; yetkisiz — Uygulanamaz.

**Bulgular:**

- [orta · tutarlilik] Köşe merdiveni beş basamak ve eşleşmiyor: Button xl (12), Input/Select/DatePicker lg (8), Card/Dialog/DropdownMenu 2xl (16), SelectContent 8, Tooltip 6, rozet 8, banner 24. Filtre şeridinde Button (12) ile Input (8) yan yana; DropdownMenu kabuğu 16 iken öğesi 6. — kanıt: components/ui/button.tsx; input.tsx; dropdown-menu.tsx; select.tsx; card.tsx — öneri: Kontrol 8 (rozet 6), yüzey 12, katman 16; iç yarıçap = dış − dolgu.
- [orta · gorsel] 'Gölge az, ayrım çizgiyle' sözleşmesi çizgi 1.24:1 olduğundan taşımıyor: açıkta kart/zemin 1.05 + soluk gölge, koyuda gölge görünmez. Elevation tokenı yok: aynı shadow-card liste kartında da modal içi kartta da. — kanıt: apps/web/src/styles/app.css --shadow-card; tarama-koyu/yonetici/index-1280.jpeg — öneri: --elev-0..3: kart çizgi, yükselen shadow-card, katman shadow-popover; koyuda yüzey açıklığı.
- [orta · ux] Hareket yalnız tören ve sayfa girişi için: Dialog, Sheet, Dropdown, Select, Popover, Tooltip, Toast açılış/kapanış animasyonu yok (ui/ ve layout/'ta data-[state] giriş-çıkış animasyonu sınıfı sıfır; yalnız transition-*, pulse ve spin). PageContainer her rota değişiminde 0.4 s animate-fadeIn: algılanan gecikme. — kanıt: components/ui/dialog.tsx; sheet.tsx; dropdown-menu.tsx; components/layout/page-container.tsx — öneri: --dur-fast 120 / base 180 / slow 280; Radix data-[state] ile salt-CSS giriş/çıkış (bağımlılıksız); fadeIn 150 ms.
- [orta · tutarlilik] İkon boyut ölçeği yok: numeric size 12 (47), 14 (86), 16 (64), 18, 20, 24, 28 (24), 32 (22), 48 + size-4 (53)…; aynı aile içinde 14 (SekmeCubugu, DisaAktarMenusu) ile 16 (Select, Dialog). — kanıt: components/ui/sekme-cubugu.tsx; disa-aktar-menusu.tsx; select.tsx; dialog.tsx — öneri: --icon-sm 16 / md 20 / lg 24 + Icon sarmalayıcısı; numeric size bekçisi.
- [orta · ux] Yoğunluk: Input, Select, DatePicker, menü öğesi, sekme, tablo satırı, Button md hep 44 px, işaretçiden bağımsız (pointer-coarse yalnız Button sm'de). 25 satırlık öğrenci listesi ≈1.700 px. — kanıt: components/ui/input.tsx; select.tsx; dropdown-menu.tsx; veri-tablosu.tsx — öneri: --control-h: ince işaretçi 36-40, dokunmatik 44; tablo satırı 40/44.
- [düşük · tutarlilik] Boşluk ölçeği ('yalnız 2,3,4,6,8,12,16') ve z-index yalnız dokümanda: gap-1.5 279, gap-1 261, gap-2.5 28, p-5 37, p-3.5 12; z-50 11 yerde elle. — kanıt: teknik-mimari.md §9.2 'Boşluk'; tests/design-guard.test.ts — öneri: Sözleşmeyi gerçeğe uydur ya da bekçi ekle; --z-* tokenları.

**Yeniden düzenleme fırsatları:**

- Elevation, hareket, yoğunluk, ikon ve z-index token aileleri; giriş/çıkış animasyonları 120-200 ms (reduced-motion kill-switch'i var); köşe 8/12/16 + full (§9.1 güncellenir).

**Görüntü notları:** index/children: kartlar 16 px köşeli, alanlar 8, düğmeler 12; açık temada kart gölgesi neredeyse algılanmıyor, koyuda yok. KORUNACAK: prefers-reduced-motion kill-switch'i, tören hareket tokenları (ease-toren), hover-lift'in yalnız interactive Card'a bağlanması, spacing-touch/badge gibi adlandırılmış ölçüler.

### Tema mekanizması (theme-init.js + index.html + lib/theme.ts + useTheme + ThemeToggle) — Yok (bileşen ailesi; kendi H1 değerini üretmez)

**Roller:** Tüm roller (ortak bileşen) · **Amaç:** Tercihi ilk boyamadan önce uygulamak (FOUC önleme), 'anaokulu_tema' ile saklamak, theme-color'ı eşlemek; üç yüzeyden anahtar: sidebar ThemeToggle, giriş sayfaları PublicTemaDugmesi, Ayarlar > Hesabım radyosu.

**Dosyalar:** `apps/web/public/theme-init.js`, `apps/web/index.html`, `apps/web/src/lib/theme.ts`, `apps/web/src/hooks/use-theme.ts`, `apps/web/src/components/layout/theme-toggle.tsx`, `apps/web/src/components/layout/public-tema-dugmesi.tsx`

**Başlık şeridi:** açıklama yok; eylemler: —

**Gezinme:** sekmeler — (yok); alt gezinme: yok

**Bölümler (sırayla):**

1. theme-init.js (CSP için ayrı dosya): localStorage > prefers-color-scheme; html.dark; theme-color #0F8743 / #020617
2. lib/theme.ts + use-theme.ts: 'acik' \| 'koyu', modül düzeyi depo + useSyncExternalStore

**Eylemler:**

- **Gündüz / Gece** (ikon; Sidebar altı, AdminShell): Temayı değiştirir; aria-pressed
- **Tema: Açık / Koyu** (ikon; Ayarlar > Hesabım): Radyo grubu, aynı depo
- **Gündüz / Gece (genel sayfa)** (secondary; Giriş, kura, onboarding, not-found): PublicTemaDugmesi

**Dört durum:** yükleniyor — İlk boyama senkron betikle.; boş — Uygulanamaz.; hata — localStorage/matchMedia erişilemezse sessizce açık tema.; yetkisiz — Uygulanamaz.

**Bulgular:**

- [orta · islev] color-scheme hiçbir yerde tanımlı değil: koyu temada yerel kontroller açık kalıyor — Input type=time/date göstergesi koyu zeminde siyah (reports_new koyu görüntüsünde saat ikonu), Firefox kaydırma çubuğu, otomatik doldurma. type=time ≥6, type=date ≥8 yerde. — kanıt: apps/web/src/styles/app.css (.dark'ta color-scheme yok); tarama-koyu/ogretmen/reports_new-375.jpeg; features/reports/components/report-child-card.tsx — öneri: :root { color-scheme: light } + .dark { color-scheme: dark } + <meta name="color-scheme" content="light dark">.
- [düşük · ux] Yalnız Açık/Koyu: 'Sistem' seçeneği yok; kullanıcı bir kez dokununca OS tercihi izlenmez, değişim dinleyicisi de yok. — kanıt: apps/web/src/lib/theme.ts (type Tema); hooks/use-theme.ts — öneri: Açık/Koyu/Sistem + matchMedia dinleyicisi.
- [düşük · tutarlilik] Üç anahtar uygulaması: ThemeToggle sidebar renklerine bağlı (açık yüzeyde beyaz-üstü-beyaz), PublicTemaDugmesi natural-* ile, Hesabım radyosu üçüncü. Sidebar hex'i üç yerde elle senkron (app.css, theme-init.js, index.html); viewport-fit=cover olmadığından alt gezinmedeki pb-[env(safe-area-inset-bottom)] etkisiz; manifest yok. — kanıt: components/layout/theme-toggle.tsx; public-tema-dugmesi.tsx; apps/web/index.html; components/layout/alt-gezinme.tsx — öneri: Tek ThemeSwitch; theme-color token'dan üretilsin (transformIndexHtml); viewport-fit=cover; veli için PWA manifest (karar kullanıcıda).

**Yeniden düzenleme fırsatları:**

- 3'lü tema + sistem takibi, 150 ms renk geçişi (reduced-motion saygılı), color-scheme eşlemesi; Ayarlar'da 'Görünüm' kartı (tema + yoğunluk + yazı boyutu).

**Görüntü notları:** Tema geçişi anlık, ilk boyamada parlama yok. Koyu ogretmen/reports_new-375: saat girdisi göstergesi siyah. KORUNACAK: CSP uyumlu ayrı betikle FOUC çözümü, depo + useSyncExternalStore ile anahtarların senkron kalması, tema-bağımsız token'lar (on-accent, danger-solid, overlay).

### Button (+ FileTrigger) — Yok (bileşen ailesi; kendi H1 değerini üretmez)

**Roller:** Tüm roller (ortak bileşen) · **Amaç:** Tüm tıklanabilir eylemlerin tek bileşeni: 5 varyant × 3 boyut, loading, asChild (Link/anchor). FileTrigger: görünmez dosya girdisi + Button.

**Dosyalar:** `apps/web/src/components/ui/button.tsx`, `apps/web/src/components/ui/file-trigger.tsx`, `apps/web/tests/ui/button.test.tsx`, `apps/web/src/routes/dev/showcase/button-section.tsx`

**Başlık şeridi:** açıklama yok; eylemler: —

**Gezinme:** sekmeler — (yok); alt gezinme: yok

**Bölümler (sırayla):**

1. Varyant: primary, secondary, ghost, danger, dangerSecondary · Boyut: sm h-8 (pointer-coarse'ta h-11), md h-11, lg h-12
2. Durum: loading (Loader2 + sr-only 'Yükleniyor' + aria-busy, etiket yerinde), disabled (opacity-50, pointer-events-none); asChild (Radix Slot)

**Eylemler:**

- **primary** (primary; PageHeader eylemi, form Kaydet, diyalog onayı): bg-sage + yüzey renkli etiket, hover accent — koşul: disabled/loading
- **secondary** (secondary; Araç çubuğu, Vazgeç, Dışa aktar tetiği): natural-border-strong çerçeve (G101, 3.66:1)
- **ghost** (ghost; Tablo satır eylemleri, 'Detay', MaskeliDeger Göster): Çerçevesiz metin düğmesi
- **danger / dangerSecondary** (danger; ConfirmDialog onayı / satırdaki Reddet, Sil): Dolu kırmızı (4.98:1) / kırmızı çerçeveli

**Veri giriş alanları:**

- FileTrigger › **Dosya** (dosya): accept süzgeci; boyut/tür doğrulaması tüketicide — Sürükle-bırak, dosya adı/önizleme, ilerleme yok (16 dosyada ekran kendi kuruyor)

**Dört durum:** yükleniyor — loading: spinner + sr-only metin, düğme kilitli, genişlik sabit.; boş — Uygulanamaz.; hata — Yok — hata tüketicide (toast.error / FormField).; yetkisiz — Yok — yetkisizi tüketici gizler/disabled yapar; disabled nedeni gösterilemez (pointer-events-none tooltip'i engeller).

**Bulgular:**

- [yüksek · erisilebilirlik] primary dinlenmede beyaz etiket / #12A150 = 3.37:1 (15px/600 büyük metin değil); hover accent 5.48:1. Kontrast bekçisi bu çifti ölçmüyor (yalnız yorumda 'bilinçli istisna'). — kanıt: components/ui/button.tsx buttonVariants.primary; tests/kontrast.test.ts — öneri: Dolgu #0F8743 / hover #0E7A3C / basılı #0B6B35 (renk kaydı); çiftleri teste ekle.
- [orta · ux] ghost satır eylemi olarak düz metne dönüşüyor, tıklanır olduğu anlaşılmıyor. fees listesinde satır başına 3-4 ghost düğme (Tahsilat Gir · İptal · Kalemleri düzenle · belge ikonu): 25 satırda ≈75 düz metin eylem, dar sütunda iki satıra kırılıyor. — kanıt: apps/web/src/routes/fees/index.tsx InvoiceTableRow; tarama-acik/muhasebe/fees-1280.jpeg — öneri: Satırda tek ikonlu 'tonal' birincil eylem + '⋯' DropdownMenu; ghost yalnız araç çubuğunda.
- [orta · tutarlilik] Taban sınıfta whitespace-nowrap yok (etiket kırılıp sabit h-8/h-11'i taşırıyor; DisaAktarMenusu elle ekliyor). 'icon' boyutu yok: ikon-only düğmeler 'px-2 sm:px-4' ile kare olmuyor (topbar 36×44 → 52×44). 'link' varyantı yok: en az 12 farklı el yazımı bağlantı sınıfı, bağlantılar yalnız renkle (gövdeyle 1.48:1) ayrışıyor, alt çizgi yalnız hover'da. — kanıt: components/ui/button.tsx; components/layout/topbar.tsx; tarama-acik/yonetici/index-1280.jpeg — öneri: Taban nowrap; size='icon'; variant='link' + TextLink; ikon-only'de aria-label tipte zorunlu.
- [orta · ux] Tek ekranda birden çok primary (Hesabım: Kaydet, Şifreyi değiştir, 2FA etkinleştir) — 'sayfada tek ana eylem' kuralı yok. FileTrigger yalnız düğme: sürükle-bırak, ad/önizleme, ilerleme, tür/boyut hatası yok. — kanıt: tarama-acik/yonetici/settings_hesabim-1280.jpeg; components/ui/file-trigger.tsx — öneri: PageHeader/kart başına en çok bir primary (bekçi); Dropzone bileşeni.
- [düşük · gorsel] Basılı (:active) durumu yok; disabled primary opacity-50 ile beyaz etiket/açık yeşil 1.80:1 ('Sor', 'Sağlık Bilgilerini Kaydet' silik). Button rounded-xl (12) yanında Input rounded-lg (8). — kanıt: components/ui/button.tsx; tarama-acik/yonetici/help-1280.jpeg — öneri: disabled için nötr dolgu + muted metin; active tonu; köşe 8.

**Yeniden düzenleme fırsatları:**

- Varyant: primary · secondary · tonal (yumuşak dolgu) · ghost · link · danger · dangerSecondary; boyut sm/md/lg/icon; tek 2 px odak halkası, basılı ton, disabled nötr dolgu.
- IconButton (aria-label + Tooltip tek bileşen); mobilde birincil eylem tam genişlik; tablo satırında '⋯'.

**Görüntü notları:** index-1280: 'Yeni' (primary) belirgin, 'Rapor Yaz' (secondary) iyi okunuyor (G101 etkisi). fees-1280: ghost eylemler düz metin ve iki satır. Koyuda primary mint + koyu etiket 8.6:1 sorunsuz. KORUNACAK: cva ile 5 varyant, loading'de genişlik korunması, asChild, dokunmatikte sm → 44 px.

### Input / Textarea / Label / FormField — Yok (bileşen ailesi; kendi H1 değerini üretmez)

**Roller:** Tüm roller (ortak bileşen) · **Amaç:** Metin girişleri ve form kabuğu: Input (h-11), Textarea (min-h-24), Label (zorunlu işareti), FormField (RHF Controller; etiket + kontrol + açıklama + hata, erişilebilirlik bağları).

**Dosyalar:** `apps/web/src/components/ui/input.tsx`, `apps/web/src/components/ui/textarea.tsx`, `apps/web/src/components/ui/label.tsx`, `apps/web/src/components/ui/form-field.tsx`, `apps/web/src/features/auth/components/sifre-alani.tsx`

**Başlık şeridi:** açıklama yok; eylemler: —

**Gezinme:** sekmeler — (yok); alt gezinme: yok

**Bölümler (sırayla):**

1. Input h-11 rounded-lg border bg-raised px-3 text-body (error varyantı) · Textarea min-h-24 resize-y · Label 12px/600 secondary, zorunlu = kırmızı yıldız + sr-only '(zorunlu)'
2. FormField: etiket üstte · kontrol · açıklama (muted 12 px) · hata (role=alert, danger 12 px); id/aria-describedby/aria-invalid

**Veri giriş alanları:**

- Input › **metin/e-posta/telefon/sayı/saat/tarih/şifre** (metin): zod şeması (packages/shared); error → border-semantic-danger + aria-invalid — type=number spinner gizli; telefon/para için maske/ek (+90, ₺) yok
- Textarea › **çok satırlı metin** (textarea): zod; error prop'u — Sayaç ve otomatik yükseklik yok
- FormField › **etiket + açıklama + hata** (özel): RHF fieldState.error.message — Yalnız dikey yerleşim; 'isteğe bağlı' işareti yok
- SifreAlani (features/auth) › **parola göster/gizle** (şifre): tüketici zod — Input içinde ham <button> (design-guard istisnası)

**Dört durum:** yükleniyor — Yok — alan iskeleti yok; gönderimde Button loading.; boş — Placeholder muted (opacity 0.9).; hata — error → danger kenarlık + aria-invalid + altta role=alert.; yetkisiz — disabled: opacity-50 + pointer-events-none; neden gösterilmez.

**Bulgular:**

- [yüksek · erisilebilirlik] Alan sınırı 1.24:1 (açık) / 1.20:1 (koyu): metin kutuları beyaz kartta ince çizgiyle zor seçiliyor (ayrıntı: renk kaydı). — kanıt: components/ui/input.tsx inputVariants; tarama-acik/yonetici/children_new-1280.jpeg — öneri: Kontrol sınırı natural-border-strong ya da dolgulu alan + 3:1 çerçeve.
- [yüksek · ux] Alan yazısı 15 px: iPhone'da odaklanınca sayfa yakınlaşıyor (ayrıntı: tipografi kaydı). — kanıt: components/ui/input.tsx; textarea.tsx — öneri: 16 px alan yazısı (en az dokunmatikte).
- [orta · tutarlilik] SearchInput/InputGroup yok: arama alanları el yapımı ve tutarsız (pl-9 konular/ilaç/konuşma, pl-10 ayarlar/personel/güzergah); öğrenci listesi arama alanı ikonsuz; SifreAlani ham button. Veli Ödemeler tutar alanında görünür etiket yok (etiket yalnız placeholder, dar alanda 'Yaklaşık ödedi' diye kırpılıyor; erişilebilir ad aria-label'da). — kanıt: features/settings/components/settings-shell.tsx (pl-10); features/help/components/konular-sekmesi.tsx (pl-9); tarama-acik/veli/portal_parent_odemeler-375.jpeg — öneri: InputGroup + SearchInput (ikon, temizle) + PasswordInput; görünür etiketi tip düzeyinde zorunlu kıl.
- [orta · ux] Boyut varyantı yok (h-11 her yerde, filtre şeritlerinde hantal); readOnly/success durumu yok; disabled yalnız opaklık. FormField yalnız 'etiket üstte' yerleşimi sunuyor: boolean kontroller için yatay düzen yok. Çift odak sinyali: global input:focus border-color + bileşen outline-2/offset-2 (giriş ekranında kalın çift halka); Label/açıklama/hata hep 12 px. — kanıt: components/ui/form-field.tsx; styles/app.css (input:focus); tarama-acik/anonim/login-1280.jpeg — öneri: size sm/md/lg (coarse 44); orientation='horizontal'; tek odak halkası.

**Yeniden düzenleme fırsatları:**

- Alan görünümü: tonlu dolgu + 3:1 kontrol sınırı, odakta tek 2 px ring, hata ikonlu; 16 px yazı. Ek bileşenler: InputGroup, SearchInput, PasswordInput, PhoneInput (TR +90), CurrencyInput (₺), Textarea (otomatik yükseklik + sayaç).
- FormField: orientation, 'isteğe bağlı' etiketi, FormActions yapışkan Kaydet çubuğu (children_new 2.722 px, Kaydet en altta); placeholder yalnız örnek.

**Görüntü notları:** children_new-1280 (ve kesit): beyaz kartta ince açık çerçeveli alanlar; koyuda alanlar zemine karışıyor. children-1280: arama alanı ikonsuz, çerçevesi soluk. KORUNACAK: FormField id/aria-describedby/aria-invalid bağları, role=alert hata satırı, zorunlu işaretin okuyucu karşılığı, error prop'unun her kontrolde aynı olması.

### Select / Checkbox / RadioGroup / Switch — Yok (bileşen ailesi; kendi H1 değerini üretmez)

**Roller:** Tüm roller (ortak bileşen) · **Amaç:** Seçim kontrolleri: Radix Select ('strong' araç çubuğu varyantı), Checkbox (20 px), RadioGroup, Switch (24×44); ortak error prop'u ve odak halkası.

**Dosyalar:** `apps/web/src/components/ui/select.tsx`, `apps/web/src/components/ui/checkbox.tsx`, `apps/web/src/components/ui/radio-group.tsx`, `apps/web/src/components/ui/switch.tsx`

**Başlık şeridi:** açıklama yok; eylemler: —

**Gezinme:** sekmeler — (yok); alt gezinme: yok

**Bölümler (sırayla):**

1. Select: Trigger h-11 + ChevronDown, Content (popper, max-h min(24rem, mevcut yükseklik)), Item h-11 + onay işareti · Checkbox size-5 sage dolgu · Radio size-5 + 10 px nokta · Switch h-6 w-11, kapalı iz natural-border

**Eylemler:**

- **strong / error** (ikon; SelectTrigger): strong: araç çubuğu kenarlığı (border-strong); error her zaman kazanır

**Veri giriş alanları:**

- Select › **seçim** (select): tüketici zod; placeholder muted — Arama/Combobox yok; SelectValue kırpılmıyor
- Checkbox › **evet/hayır** (checkbox): boolean; indeterminate stili yok — 69 kullanım; etiket FormField'da kutunun üstünde
- RadioGroup / Switch › **tekli seçim / aç-kapat** (radio): tüketici zod — Radyo dikey; kart/yatay seçenek yok; Switch kapalı iz 1.24:1

**Listeler:**

- **Select seçenek listesi** — sütunlar: Seçenek (h-11); süzgeçler: —; sıralama: Tüketici sırası; sayfalama: Yok; max-h ile kaydırma; kart dönüşümü: Yok; satır eylemleri: —

**Dört durum:** yükleniyor — Yok.; boş — Placeholder muted.; hata — error varyantı (kenarlık danger + aria-invalid).; yetkisiz — disabled: opacity-50 + pointer-events-none.

**Bulgular:**

- [yüksek · erisilebilirlik] Boş Checkbox/Radio kenarı ve kapalı Switch izi 1.24:1 (açık) / 1.20:1 (koyu); kapalı Switch'te thumb iz ile 1.24:1, koyuda thumb (#16211B) izden (#22302A) koyu. Koyu temada boş kutu ve kapalı anahtar neredeyse yok. — kanıt: components/ui/checkbox.tsx; switch.tsx; tarama-koyu/yonetici/children_new-1280.jpeg — öneri: Çerçeve ve Switch izi border-strong (3.66/3.54); thumb ile iz arasında çerçeve.
- [orta · ux] Etiket + kontrol birleşimi yok: FormField etiketi kutunun üstüne koyuyor, Checkbox/Switch tek başına satırda (children_new KVKK kartı). md.8 dokunma hedefini 'Label sarmalayıcısına' bırakıyor ama sarmalayıcı bileşen yok (CheckboxField/SwitchField). — kanıt: components/ui/form-field.tsx; features/children/components/child-form.tsx (photoConsent) — öneri: CheckboxField/SwitchField: kutu + sağda etiket + açıklama tek 44 px hedef.
- [orta · islev] Checkbox 'indeterminate' stilsiz: Indicator her durumda beyaz Check çiziyor, kök yalnız data-[state=checked] dolgusu alıyor; kullanılırsa beyaz zeminde beyaz tik (boş kutu). Şimdilik kullanan yok. — kanıt: components/ui/checkbox.tsx — öneri: indeterminate için tire ikonu + dolgu.
- [orta · ux] Select'te arama/Combobox yok; öğe h-11 (masaüstünde hantal); SelectValue kırpılmıyor. Rol kartları (giriş) ve tema radyosu gibi kart/yatay seçenekler el yapımı. Açılır yüzey iki dilli: SelectContent 8 px, DropdownMenuContent 16 px. — kanıt: components/ui/select.tsx; routes/auth/login.tsx (rol kartları) — öneri: Aramalı Combobox (Radix Popover, >8 seçenek); RadioCard/CheckboxCard; tek popover yüzeyi.

**Yeniden düzenleme fırsatları:**

- Boolean kontroller: CheckboxField/SwitchField + seçim kartları; kapalı durumlar 3:1; indeterminate; 44 px hedef etiketle birlikte.
- Select masaüstünde 36 px öğe, 8+ seçenekte Combobox, seçili öğede sol onay, değer kırpma; Select/Dropdown/DatePicker/Tooltip tek popover yüzeyi.

**Görüntü notları:** children_new KVKK kartı: etiket üstte, altında tek başına boş kutu; 'Özel eğitim ihtiyacı var' kapalı anahtarı solgun kapsül; koyuda ikisi neredeyse yok. Hesabım Tema radyosu: seçili halka+nokta net, seçili olmayan zayıf. KORUNACAK: Radix klavye/ARIA tabanı, error + aria-invalid eşlemesi, SelectContent'in kullanılabilir genişliği aşmaması, 'strong' varyantı.

### DatePicker — Yok (bileşen ailesi; kendi H1 değerini üretmez)

**Roller:** Tüm roller (ortak bileşen) · **Amaç:** Radix Popover içinde react-day-picker (tr locale, Pazartesi başlangıçlı); tetik Input görünümlü buton, değer dd.MM.yyyy; disabled(date) ve disableFuture kısıtları.

**Dosyalar:** `apps/web/src/components/ui/date-picker.tsx`, `apps/web/tests/ui/date-picker.test.tsx`, `apps/web/src/routes/dev/showcase/date-picker-section.tsx`

**Başlık şeridi:** açıklama yok; eylemler: —

**Gezinme:** sekmeler — (yok); alt gezinme: yok

**Bölümler (sırayla):**

1. Tetik: CalendarDays + metin (boşken 'Tarih seç' muted) · Popover: DayPicker (defaultMonth=değer, seçince kapanır) · error/disabled

**Eylemler:**

- **Önceki / Sonraki ay** (ikon; Popover üst): Ay değiştirir (size-8)
- **Gün** (ikon; Popover ızgarası): Seçer ve kapatır (size-9 = 36 px) — koşul: kapalı günler pointer-events-none

**Veri giriş alanları:**

- DatePicker › **tarih** (tarih): disabled(date) / disableFuture; zorunluluk ve aralık doğrulaması tüketicide — Yazarak giriş ve ay/yıl seçici yok; 32 dosyada kullanım

**Dört durum:** yükleniyor — Yok.; boş — 'Tarih seç' placeholder (bileşende gömülü).; hata — error varyantı (kenarlık danger).; yetkisiz — Kapalı günler opaklıkla; neden gösterilmez.

**Bulgular:**

- [yüksek · ux] Ay/yıl seçici yok (captionLayout/startMonth kullanılmıyor): yalnız ◀ ▶ ile aylık ilerleme; yazarak giriş de yok. 4-6 yaş çocuğun doğum tarihi için ≈48-72 tıklama — öğrenci kaydının temel alanı. — kanıt: components/ui/date-picker.tsx (DayPicker props); features/children/components/child-form.tsx (Doğum Tarihi) — öneri: captionLayout='dropdown' + startMonth/endMonth (doğum: son 10 yıl; vade: ±3 yıl) ve 'gg.aa.yyyy' maskeli giriş.
- [orta · tutarlilik] Üç tarih/saat paradigması: DatePicker (32 dosya), yerel Input type=date (audit-listesi, erisim-kayitlari, lottery-meta-dialog, okul-ac-dialog…) ve yerel type=time (≥6 yer; TimePicker yok); koyuda yerel göstergeler siyah. Aralık/hazır dönem yok: analitik ve finans 'donem-secici' iki ayrı DatePicker kullanıyor. — kanıt: features/platform-admin/components/audit-listesi.tsx; features/analytics/components/donem-secici.tsx; features/reports/components/report-child-card.tsx — öneri: Tek DatePicker + DateRangePicker (Bu ay, Son 30 gün, Eğitim yılı) + TimePicker.
- [düşük · erisilebilirlik] Seçili gün sage + beyaz 3.37:1; gün hücresi 36 px dokunmatik hedef altında; 'Tarih seç' ve dd.MM.yyyy bileşende gömülü (UI_METIN dışı). — kanıt: components/ui/date-picker.tsx dayPickerClassNames.selected — öneri: Seçili gün marka-600; coarse'ta size-11; metin UI_METIN'e.

**Yeniden düzenleme fırsatları:**

- Bağlama göre aralık ve varsayılan ay (doğumda 4 yıl öncesinden açılan dropdown başlıklı takvim); maskeli yazarak giriş + 'Bugün/Temizle' altlığı; DateRangePicker ve TimePicker (15 dk adım).

**Görüntü notları:** children_new: 'Tarih seç' tetiği Select ile aynı yüzeyde, sol takvim ikonu; koyuda aynı. Takvim popover'ı görüntülerde açık değil; hücre ölçüleri koddan okundu. KORUNACAK: tr locale + Pazartesi + Türkçe ekran okuyucu etiketleri, defaultMonth=değer, disableFuture (yoklama kuralı sunucuyla aynı), popover her kapanışta unmount.

### Card / PageHeader / Separator (yüzey ve sayfa başlığı) — PageHeader her sayfanın tek <h1> öğesini üretir (menü etiketi = sayfa H1); Card/Separator H1 üretmez

**Roller:** Tüm roller (ortak bileşen) · **Amaç:** Card ailesi (Card, CardHeader, CardTitle h2/h3/h4, CardContent, CardFooter): beyaz yüzey, yastık köşe, tek gölge; hover-lift yalnız interactive. PageHeader: başlık + açıklama solda, eylemler sağda. Separator: ince ayraç.

**Dosyalar:** `apps/web/src/components/ui/card.tsx`, `apps/web/src/components/ui/page-header.tsx`, `apps/web/src/components/ui/separator.tsx`, `apps/web/src/components/layout/page-container.tsx`

**Başlık şeridi:** açıklama var — "PageHeader: isteğe bağlı description (yalnız string, 15 px secondary); h1 text-title bold text-natural-text; kök data-print-baslik."; eylemler: actions yuvası (sağ, flex-wrap, data-print-hidden): secondary eylemler + sağda primary

**Gezinme:** sekmeler — (yok); alt gezinme: yok

**Bölümler (sırayla):**

1. Card rounded-2xl border-subtle bg-raised shadow-card (interactive: hover-lift) · CardHeader p-6 · CardTitle subtitle semibold · CardContent px-6 pb-6
2. PageContainer: max-w-6xl p-4 md:p-6 gap-6 animate-fadeIn

**Eylemler:**

- **Kart (interactive)** (link; Link sarmalı kartlar (Sınıflar)): hover'da -2 px yükselme + büyüyen gölge — koşul: yalnız interactive

**Dört durum:** yükleniyor — Skeleton kartın içinde tüketici çizer.; boş — EmptyState kart içinde tüketicide.; hata — EmptyState + Tekrar dene.; yetkisiz — UnauthorizedState; kart yetki bilmez.

**Bulgular:**

- [orta · gorsel] Tüm kartlar aynı: rounded-2xl + 1.24:1 çizgi + shadow-card + 24 px dolgu (150 dosya); vurgu/uyarı/özet varyantı yok; 'kart içinde kart' çift çerçeve (children_new Veliler); hiyerarşi yalnız başlık boyutunda — her kart aynı gölge/köşe tekrarı. Sınıflar kartları tıklanır ama yönlendirme ipucu (chevron) yok. — kanıt: components/ui/card.tsx cardVariants; tarama-acik/yonetici/index-1280.jpeg; tarama-acik/yonetici/classes-1280.jpeg — öneri: Varyantlar: surface (çizgili, gölgesiz) · muted · interactive (chevron) · tone (sol vurgu); padding compact/default.
- [orta · ux] CardHeader'da eylem yuvası yok ('Tümünü gör', 'Ekle' elle flex); uzun form sayfalarında yapışkan eylem çubuğu yok (children_new 2.722 px, Kaydet en altta); 24 px dolgu 375'te içeriği ≈295 px'e indiriyor. — kanıt: components/ui/card.tsx (CardHeader p-6); features/parent-portal/components/aidat-karti.tsx — öneri: CardHeader actions; FormActions (sticky alt çubuk); compact 16 px dolgu.
- [orta · gorsel] PageHeader h1 'text-natural-text' (gövdeyle aynı renk); description yalnız string; breadcrumb/geri/meta/sekme yuvası yok — ayarlarda ayrı KonumCubugu, topbar'da ayrı '(okul) / (sayfa)' kırıntısı. — kanıt: components/ui/page-header.tsx; features/settings/components/konum-cubugu.tsx; components/layout/topbar.tsx — öneri: Slotlar: breadcrumb, meta, tabs; h1 text-strong; tek Breadcrumb bileşeni.

**Yeniden düzenleme fırsatları:**

- Kart = 1 px çizgi, gölgesiz; yükselen katman = gölge; tone'lu özet kartları; PageHeader v2 (breadcrumb/geri + h1 + meta + eylemler + tabs, mobilde ikincil eylemler '⋯', uzun listede yapışkan); PageSection ve FormActions iskeletleri.

**Görüntü notları:** index-1280: aynı beyaz yuvarlak kartın tekrarı. classes-1280: kartlar düz. children_new-1280: kart içinde çerçeveli iç kart. KORUNACAK: Card'ın sade API'si (hover-lift yalnız interactive), CardTitle'ın seviye seçilebilmesi, PageHeader'ın yazdırma sözleşmesi (data-print-baslik/hidden).

### Tabs / SekmeCubugu (+ SayfaSeridi, GrupSeridi) — Yok (bileşen ailesi; kendi H1 değerini üretmez)

**Roller:** Tüm roller (ortak bileşen) · **Amaç:** Dört sekme/segment dili: Radix Tabs (kart içi segment), SekmeCubugu (sayfa düzeyi dolu hap, tablist + ok tuşları + taşma solması), SayfaSeridi (ayarlar grup içi alt çizgi), GrupSeridi (ayarlar grupları, Tabs'ın elle kopyası).

**Dosyalar:** `apps/web/src/components/ui/tabs.tsx`, `apps/web/src/components/ui/sekme-cubugu.tsx`, `apps/web/src/features/settings/components/sayfa-seridi.tsx`, `apps/web/src/features/settings/components/grup-seridi.tsx`

**Başlık şeridi:** açıklama yok; eylemler: —

**Gezinme:** sekmeler Tabs (kart içi): duyuru şablon kategorileri (Tümü, Toplantı & Etkinlik, Kayıt & Kabul, Mali İşler…) · SekmeCubugu (sayfa): Duyurular (Pano · Oluştur · İncele · Toplu İletişim · Analitik), Yardım (Soru sor · Konular · Yazı taslağı), Öğretmen Odası (7), Servis · SayfaSeridi: Okul Bilgileri · Kampüsler · Hesaplar ve Davetler · Eğitim Yılı; GrupSeridi: Okul · Kayıt ve Onaylar · Günlük İşleyiş · Abonelik ve Destek · Hesabım (SekmeCubugu (sayfa) + Tabs (kart içi) + SayfaSeridi (rota alt gezinmesi) + GrupSeridi (Tabs kopyası)); alt gezinme: Ayarlar: GrupSeridi (segment) + altında SayfaSeridi (alt çizgi) aynı sayfada iki sıra

**Bölümler (sırayla):**

1. Tabs: bg-natural-cream iz p-1, tetik h-11 12 px semibold, aktif raised + shadow-card · SekmeCubugu: tablist, roving tabindex, Home/End/ok, aria-controls, taşma solması; sekme rounded-t-2xl px-5 py-2.5, aktif bg-sage + beyaz · SayfaSeridi: border-b-2 accent, h-11, 15 px

**Eylemler:**

- **Sekme** (sekme; SekmeCubugu / Tabs / SayfaSeridi): Panel ya da rota değiştirir; aria bağları (sekmePanelOzellikleri)

**Dört durum:** yükleniyor — Yok.; boş — Uygulanamaz.; hata — Yok.; yetkisiz — Sekme gizleme tüketicide (izne göre liste).

**Bulgular:**

- [yüksek · erisilebilirlik] SekmeCubugu aktif sekme beyaz/#12A150 3.37:1 ve 12 px; yükseklik ≈37 px (py-2.5 + 16.8 satır) — md.8'in 44 px hedefinin altında, üstelik sayfa düzeyi birincil gezinme (Tabs h-11'e çekilmiş, SekmeCubugu çekilmemiş). — kanıt: components/ui/sekme-cubugu.tsx (py-2.5, aktif sınıf); tarama-acik/yonetici/portal_teacher-375.jpeg — öneri: min-h-11; aktif durum marka-600 (4.6:1) ya da alt çizgi + koyu metin.
- [orta · tutarlilik] Dört görsel sekme dili: Tabs segment (krem iz), SekmeCubugu dolu hap, SayfaSeridi alt çizgi, GrupSeridi Tabs'ın elle kopyası. Ayarlar'da segment ve alt çizgi aynı sayfada üst üste (12 px segment, 15 px alt çizgi). md.13 bunu 'seviye ayrımı' sayıyor ama kullanıcıya dört farklı sözlük görünüyor. — kanıt: components/ui/tabs.tsx; sekme-cubugu.tsx; features/settings/components/sayfa-seridi.tsx; tarama-acik/yonetici/settings_okul_bilgiler-1280.jpeg — öneri: Tek sekme dili (alt çizgi + ikon + sayaç), üç boyut; segment yalnız filtre/görünüm anahtarı (ToggleGroup).
- [orta · gorsel] Tabs izi natural-cream: beyaz kartta 1.06:1, mint zeminde 1.00:1 → açık temada segment kutusu görünmüyor (Ayarlar grup şeridinde yalnız aktif beyaz çip seçiliyor); koyuda aktif çip (#16211B) izden (#1B2721) koyu: ters kabartma. — kanıt: components/ui/tabs.tsx TabsList; tarama-acik/yonetici/settings_okul_bilgiler-1280.jpeg; tarama-koyu/yonetici/settings_hesabim-1280.jpeg — öneri: İz bir ton koyu (≥1.10:1) + aktif çipe 1 px çerçeve; koyuda aktif çip açık.
- [orta · ux] Sekmede sayaç yuvası yok (SekmeTanimi: id, etiket, icon). Tabs filtre olarak kötüye kullanılıyor (flex-wrap override 3 yerde: şablon kategorileri, izin durumu, takvim tipi) ve TabsList'in overflow-x-auto tasarımıyla çelişiyor; ToggleGroup/Segmented yok. — kanıt: components/ui/sekme-cubugu.tsx SekmeTanimi; features/leave/components/izin-listesi.tsx; features/announcements/components/sablon-kutuphanesi.tsx — öneri: Sekmeye 'sayi' alanı; ToggleGroup bileşeni.

**Yeniden düzenleme fırsatları:**

- Tek sekme sözlüğü: alt çizgili, ikon + etiket + sayaç, 44 px hedef; sayfa ve ayar grubu aynı bileşen; mobilde taşma solması + aktif sekmeyi görünür kılma korunur.

**Görüntü notları:** announcements-1280: 'Oluştur' dolu yeşil hap, diğerleri yeşil metin; kart içinde krem Tabs 3 satıra sarılmış. settings_okul_bilgiler-1280: üstte segment, altında alt çizgili ikinci sıra. portal_teacher-375: sağda 'Fo…' kesilen sekme + kenar solması (iyi). KORUNACAK: SekmeCubugu'nun gerçek tablist/roving tabindex/ok tuşu/taşma davranışı, dokunmatikte kaydırma çubuğunu gizleme, aria-controls panel bağları.

### Badge ailesi + Avatar (durum ve kimlik göstergeleri) — Yok (bileşen ailesi; kendi H1 değerini üretmez)

**Roller:** Tüm roller (ortak bileşen) · **Amaç:** Durum: Badge (5 tone kilidi), ConsentBadge (rıza), FeeStatusBadge → MuhurRozet (damga). Kimlik: ClassBadge (6 renk), RoleBadge (5 rol) accent pill, Avatar (sm 32 / md 44 / lg 64, baş harf yedeği).

**Dosyalar:** `apps/web/src/components/ui/badge.tsx`, `apps/web/src/components/ui/muhur-rozet.tsx`, `apps/web/src/components/ui/fee-status-badge.tsx`, `apps/web/src/components/ui/role-badge.tsx`, `apps/web/src/components/ui/avatar.tsx`

**Başlık şeridi:** açıklama yok; eylemler: —

**Gezinme:** sekmeler — (yok); alt gezinme: yok

**Bölümler (sırayla):**

1. Badge: ROZET_BICIM h-6 rounded-lg px-2 12 px semibold; tone → -bg zemin + metin · ClassBadge bg-class-N/10 · RoleBadge (owner mor, admin turuncu, teacher yeşil, parent pembe, accounting mavi)
2. MuhurRozet: border-4 border-double, -rotate-1, uppercase; FeeStatusBadge bunu çizer · Avatar: bg-natural-cream daire, Fallback text-caption

**Dört durum:** yükleniyor — Avatar: görsel yüklenirken baş harf (600 ms gecikmeli).; boş — Uygulanamaz.; hata — Yüklenemeyen görsel baş harfe düşer.; yetkisiz — Uygulanamaz.

**Bulgular:**

- [orta · tutarlilik] Aynı durum iki görsel dilde: aidat durumu yönetici/muhasebe ekranlarında MuhurRozet damga (çift çerçeve, −1° eğik, BÜYÜK HARF), veli portalında Badge hap; evrak 'tam' da damga. 25 satırlık tabloda 25 damga gürültü; eğik 12 px metin kenarda bulanıyor; border-4 rozet yüksekliğinin üçte birini yiyor. Damga ancak kura sonucu gibi tören anlarına yakışır. — kanıt: components/ui/muhur-rozet.tsx; fee-status-badge.tsx; features/parent-portal/components/aidat-karti.tsx; tarama-acik/muhasebe/fees-1280.jpeg; tarama-acik/veli/portal_parent_odemeler-375.jpeg — öneri: FeeStatusBadge → Badge (nokta + metin); damga yalnız tören/mühür anlarında.
- [orta · erisilebilirlik] Badge danger 4.35:1 ve class-2 4.39:1 (AA altı); tek boyut (h-6), nowrap/kırpma yok (uzun sınıf adı dar hücrede iki satıra kırılıp h-6'yı taşırır). — kanıt: components/ui/badge.tsx TONE_CLASSES.danger; tests/kontrast.test.ts — öneri: danger #C62828, class-2 #A94C08; nowrap + truncate; size sm/md.
- [orta · tutarlilik] Kimlik renkleri çakışıyor (class-3 = accent-blue #1D4ED8 = Muhasebe; class-6 ≈ owner mor; class-4/5 ≈ parent pembe); demo verisinde dört sınıf aynı camgöbeği (colorIndex=1): atamada çeşitlendirme yok. RoleBadge (5) ve ConsentBadge (3) etiketleri bileşende gömülü; bg-class-N/10 hilesi varken class-N-bg ölü; yerel pill'ler (KampusRozeti, 'Kalemli') ROZET_BICIM'i kopyalıyor. — kanıt: components/ui/class-badge.tsx; role-badge.tsx ROLE_LABELS; consent-badge.tsx; tarama-acik/yonetici/classes-1280.jpeg — öneri: Rol/sınıf için ayrı alt paletler, otomatik sınıf rengi; etiketler UI_METIN'e; tek Pill/Tag temeli.
- [orta · gorsel] Avatar yedeği natural-cream: beyaz kartta 1.06:1 (koyuda 1.07), halka yok → baş harf daireleri görünmüyor, harfler zeminsiz yüzüyor (children 'İG', 'MT'; yoklama 'AŞ'); yedek yazı her boyutta 12 px (lg 64 px'te de). Elle yapılmış tonlu daireler var (konuşma listesi size-9, veli künyesi size-14 cinsiyete göre pembe/mavi). — kanıt: components/ui/avatar.tsx; features/teacher-portal/components/konusma-listesi.tsx; features/parent-portal/components/kunye-karti.tsx; tarama-acik/yonetici/children-1280.jpeg — öneri: Ada göre deterministik tonlu yedek + 1 px halka, boyuta bağlı yazı (12/14/20); cinsiyete göre renk yerine ada göre.
- [düşük · erisilebilirlik] Avatar alt prop'u yalnız <img>'e gider; yedekte erişilebilir ad yok, okuyucu 'AŞ' okuyup yanındaki tam adla tekrarlar; xs/xl, durum noktası, grup yok. — kanıt: components/ui/avatar.tsx (AvatarPrimitive.Fallback) — öneri: Kök role='img' + aria-label; AvatarGroup + status.

**Yeniden düzenleme fırsatları:**

- Durum = Badge (nokta + metin, AA'lı); kimlik = Tag (kategori paleti, düz zemin); damga yalnız tören ve mühür anlarında; nowrap + truncate + size sm/md.
- Tonlu baş harf avatarı (ad hash'i → kategori paleti) + halka; veli künyesi ve konuşma listesi aynı bileşeni kullanır.

**Görüntü notları:** fees-1280: turuncu çift çerçeveli eğik 'BEKLEMEDE' damgası 25 satır tekrarlıyor; veli Ödemeler-375: aynı durumlar sade hap; children-1280: sınıf/durum rozetleri sade ve okunaklı, avatar harfleri zeminsiz. KORUNACAK: kategori-kimlik/durum ayrımı (§9.4 md.7), Badge'in kapalı 5 tonu, koyuda yarı saydam -bg zeminler, Radix avatar yedek mantığı.

### VeriTablosu / VeriKarti — Yok (bileşen ailesi; kendi H1 değerini üretmez)

**Roller:** Tüm roller (ortak bileşen) · **Amaç:** Kanca (useKartGorunumu) true iken yalnız kart listesi (role=list), false iken yalnız tablo çizen veri yüzeyi. Tablo motoru değil: satırlar/kartlar çağıranın JSX'i; sıralama/sayfalama/seçim burada yaşamaz (G33 K4: DataTable/TanStack geri getirilmez).

**Dosyalar:** `apps/web/src/components/ui/veri-tablosu.tsx`, `apps/web/src/hooks/use-kart-gorunumu.ts`, `apps/web/src/routes/children/index.tsx`, `apps/web/src/routes/fees/index.tsx`

**Başlık şeridi:** açıklama yok; eylemler: —

**Gezinme:** sekmeler — (yok); alt gezinme: yok

**Bölümler (sırayla):**

1. VeriTablosu: Card overflow-x-auto + table w-full; thead bg-cream; başlık h-11 px-4 12 px muted, hücre h-11 px-4 body (TABLO_*) · VeriKarti: Card p-4 (başlık + rozet, dl alanlar, islemler) · eşik md (<768) / lg (<1024)

**Eylemler:**

- **Satır eylemleri** (ghost; Tüketici satırı): Çağıran koyar: ghost düğmeler ya da menü
- **Daha Fazla Yükle** (secondary; Tablo altı, tam genişlik): Sonraki sayfayı ekler (kayıt sayısı gösterilmez) — koşul: imleç varsa

**Listeler:**

- **VeriTablosu** — sütunlar: string \| {anahtar, icerik, ariaSort, hizala}; süzgeçler: Yok (tüketici çubuğu); sıralama: Yok; yalnız aria-sort özniteliği, tetik yok; sayfalama: Yok; 'Daha Fazla Yükle' (25 / toplam göstergesi yok); kart dönüşümü: <768 px (md) ya da <1024 px (lg) → role=list kart listesi; jsdom/SSR tablo; satır eylemleri: Tüketici ghost düğmeler
- **VeriKarti** — sütunlar: baslik, rozet, alanlar (dt/dd), islemler; süzgeçler: —; sıralama: Tüketici sırası; sayfalama: Yok; kart dönüşümü: —; satır eylemleri: islemler yuvası

**Dört durum:** yükleniyor — Tüketici Skeleton satırı çizer (ortak şablon yok).; boş — Tüketici EmptyState.; hata — Tüketici EmptyState + Tekrar dene.; yetkisiz — Tüketici UnauthorizedState.

**Bulgular:**

- [yüksek · gorsel] Dar sütunlarda içerik kırılıyor: fees-1280'de (9 sütun, içerik ≈976 px) 'Aylık Aidat 2026-2027' üç satıra, 'Tahsilat Gir' / 'Kalemleri düzenle' ikişer satıra bölünüyor; children-768'de '6 / yaş' ve 'Fotoğraf Rızası' kırılıyor. Hücrede nowrap/min-w yok; tablo w-full olduğundan yatay kaydırma devreye girmeden sütunlar eziliyor. — kanıt: components/ui/veri-tablosu.tsx (TABLO_HUCRE, table w-full); tarama-acik/muhasebe/fees-1280.jpeg; tarama-acik/yonetici/children-768.jpeg — öneri: Sütun min genişliği + sayı/tarih/durumda nowrap; min-w-max ile yatay kaydırma ve kenar gölgesi.
- [orta · ux] Hiçbir tabloda satır hover/seçili/tıklanır durumu yok (üretimdeki '<tr>' sınıflarında hover: sıfır); sıralanabilir başlıkta yalnız aria-sort, tetik yok; satır yerine yalnız isim bağlantısı (23 px yüksek hedef). Satırın tıklanıp tıklanmadığı belirsiz. — kanıt: components/ui/veri-tablosu.tsx (ariaSort); routes/children/index.tsx (tr sınıfı); tarama-acik/yonetici/children-1280.jpeg — öneri: Satırda hover + isteğe bağlı onSatirTikla (tüm satır hedef + chevron); sıralama düğmesi.
- [orta · gorsel] Başlık satırı bg-natural-cream beyaz kartta 1.06:1 (görünmez); yapışkan başlık yok (children 2.387 px, fees 3.446 px'te sütun adları kayboluyor); 44 px satır + iki satırlı hücreyle 25 satır ≈1.700 px; kayıt sayacı ('25 / 128') yok. — kanıt: components/ui/veri-tablosu.tsx; tarama-acik/muhasebe/fees-1280.jpeg — öneri: Başlık subtle zemin + sticky; compact yoğunluk (36-40); 'Daha Fazla Yükle' yanında sayaç.
- [orta · tutarlilik] 16 dosyada ham '<table>' (evrak-matrisi, onizleme-tablosu…); '<tr>' için ≥6 farklı sınıf kalıbı; sayı hücresi için ortak sabit yok (tabular-nums 99 yerde elle). Satır eylemleri ('Detay', 'Tahsilat Gir') satıra özgü erişilebilir ad taşımıyor; ilk sütun th scope=row değil. İyi: aria-label'lı tablo, scope=col, kartta role=list/listitem. — kanıt: features/documents/components/evrak-matrisi.tsx; features/children/import/components/onizleme-tablosu.tsx; features/attendance/components/attendance-row.tsx — öneri: Tablo ilkelleri + TABLO_HUCRE_SAYI; ham table bekçisi; eylemlere aria-label (öğrenci adı).

**Yeniden düzenleme fırsatları:**

- VeriTablosu v2 (TanStack'siz, bağımlılıksız): sticky başlık, satır hover/seçili/tıklanır, sıralama düğmesi, compact/default yoğunluk, sayı sütunu yardımcısı, min genişlik + yatay kaydırma gölgesi, 'durum' prop'u (skeleton/boş/hata) ve araç çubuğu yuvası.
- Satır eylemleri tek eylem + '⋯'; kayıt sayacı + imleç sayfalama; mobil kartta bir birincil + iki ikincil alan.

**Görüntü notları:** children-1280: 66 px satırlar, soluk başlık, tam genişlik 'Daha Fazla Yükle'. children-768: tablo hâlâ tablo, sütunlar eziliyor. fees-1280: sıkışık sütunlar + damga + düz metin eylemler. KORUNACAK: tablo ↔ kart dönüşümü, role=list kart anlamsallığı, TABLO_* tipografi sabitleri, ağır tablo motoru eklememe kararı.

### EmptyState / UnauthorizedState / Skeleton (dört durum bileşenleri) — Yok (bileşen ailesi; kendi H1 değerini üretmez)

**Roller:** Tüm roller (ortak bileşen) · **Amaç:** §10.3'ün dört durumu: yükleniyor (Skeleton), boş (EmptyState), hata (ortak bileşen YOK: EmptyState + 'Tekrar dene'), yetkisiz (UnauthorizedState: kilit ikonlu EmptyState).

**Dosyalar:** `apps/web/src/components/ui/empty-state.tsx`, `apps/web/src/components/ui/unauthorized-state.tsx`, `apps/web/src/components/ui/skeleton.tsx`

**Başlık şeridi:** açıklama yok; eylemler: —

**Gezinme:** sekmeler — (yok); alt gezinme: yok

**Bölümler (sırayla):**

1. EmptyState: py-12 ortalı; ikon (aria-hidden), başlık (varsayılan <p>; titleAs='h1' yalnız auth), açıklama, action · UnauthorizedState: Lock 32 (57 kullanım) · Skeleton: animate-pulse bg-natural-border aria-hidden

**Eylemler:**

- **Tekrar dene** (primary; EmptyState action (hata)): Sorguyu yeniden çalıştırır (refetch 192 yerde) — koşul: sorgu hatası

**Dört durum:** yükleniyor — Skeleton (pulse, aria-hidden); sayfa iskeletleri bilerek ekrana özgü (§10.3 B3).; boş — EmptyState: çoğunlukla ikonsuz metin + isteğe bağlı eylem.; hata — ORTAK BİLEŞEN YOK: tam sayfada EmptyState + Tekrar dene, dar alanda role=alert metin (iki kalıp); 176 dosyada 'Tekrar dene' metni/anahtarı kendi messages.ts'inde yeniden yazılıyor.; yetkisiz — UnauthorizedState (Lock + metin); yönlendirme eylemi yok.

**Bulgular:**

- [orta · tutarlilik] Hata durumu için bileşen yok: hata ile boş durum görsel olarak aynı (ikonsuz nötr başlık + açıklama), ayrım yalnız metinde; showcase'in 'Hata' örneği de EmptyState. İki kalıp (tam sayfa EmptyState, dar alan role=alert) ve 176 dosyada geçen tekrarlı 'Tekrar dene' metni. — kanıt: components/ui/empty-state.tsx; routes/dev/showcase/group3-section.tsx (DortDurumVitrini); features/children/components/kisiler-bolumu.tsx — öneri: ErrorState: danger tonlu ikon + 'Bir şey ters gitti' + Tekrar dene + isteğe bağlı destek kodu; dar alanda compact varyant.
- [orta · gorsel] Boş sayfalar çıplak: 325 EmptyState kullanımının yalnız ≈33'ü ikon veriyor (%10; 'Sınıf seçilmedi', 'Bu dönemde kura yok'), py-12 boşlukta iki satır metin. — kanıt: components/ui/empty-state.tsx; tarama-acik/yonetici/attendance-1280.jpeg; tarama-acik/yonetici/lottery_results-1280.jpeg — öneri: Tonlu daire içinde 24-32 px ikon + tek net eylem; ilk-kullanım rehber kartı.
- [orta · erisilebilirlik] Skeleton aria-hidden ve kapsayıcıda aria-busy/canlı bölge yok: yükleme okuyucuya duyurulmuyor (yalnız Button'ın role=status'u var); EmptyState role=status taşımıyor; başlık varsayılan <p>. Skeleton tek ilkel: bg-natural-border açıkta 1.24:1, koyuda görünmez; hazır SkeletonSatir/Kart/Tablo yok (156 dosya kendi iskeletini çiziyor). — kanıt: components/ui/skeleton.tsx; empty-state.tsx (titleAs) — öneri: Sarmalayıcıda aria-busy + sr-only 'Yükleniyor'; Skeleton desenleri; arama boş durumu role=status.

**Yeniden düzenleme fırsatları:**

- Durum seti: EmptyState (tonlu ikon + eylem), ErrorState (danger ikon + Tekrar dene + destek kodu), UnauthorizedState (+ 'Yöneticinize danışın' / Geri eylemi), LoadingState (iskelet desenleri + aria-busy); tek 'Tekrar dene' metni UI_METIN'de.

**Görüntü notları:** attendance-1280 ve lottery_results-1280: ortada iki satır metin, geniş boşluk, ikon/yönlendirme yok. KORUNACAK: §10.3 'dört durum' disiplini, ortak UnauthorizedState (elle kopyayı tek kaynağa indirmiş), Skeleton'un spinner yerine içerik iskeleti ilkesi.

### Stat / StatDelta (+ grafik dili) — Yok (bileşen ailesi; kendi H1 değerini üretmez)

**Roller:** Tüm roller (ortak bileşen) · **Amaç:** KPI kartı (etiket 12 px, değer Nunito 24/30 px bold tabular-nums, ton yalnız değer rengi, hint, action) ve yön göstergeli sürümü (artış/azalış/sabit/yok + iyiYon). Grafikler: panoda div çubuk, analitik/finansta recharts.

**Dosyalar:** `apps/web/src/components/ui/stat.tsx`, `apps/web/src/components/ui/stat-delta.tsx`, `apps/web/src/features/dashboard/components/finans-bloklari.tsx`, `apps/web/src/lib/grafik-renk.ts`

**Başlık şeridi:** açıklama yok; eylemler: —

**Gezinme:** sekmeler — (yok); alt gezinme: yok

**Bölümler (sırayla):**

1. Stat: Card + CardContent pt-6; label caption; değer font-display; hint; action sağa yaslı alt satır · StatDelta: delta action yuvasında (ok ikonu 14 px + yüzde + sözcük), role=status · Pano GelirGiderMiniGrafik: h-24 div çubuklar

**Eylemler:**

- **Stat action** (ghost; Kart alt satırı): Ayrıntıya git (örn. Gecikenleri göster)

**Dört durum:** yükleniyor — Tüketici Skeleton çizer.; boş — Tüketici (değer 0/—).; hata — Tüketici EmptyState.; yetkisiz — Tüketici UnauthorizedState.

**Bulgular:**

- [orta · gorsel] Stat yalın metin: ikon, eğilim çizgisi, birim yok; ton yalnız sayının rengini (kırmızı 12) değiştiriyor. 375'te her KPI tam genişlik ayrı kart (pano 2.129 px; Aktif Öğrenci/Sınıf/Personel üç ~90 px blok), 2 sütunlu KPI ızgarası yok. — kanıt: components/ui/stat.tsx; tarama-acik/yonetici/index-375.jpeg — öneri: İkon yuvalı KPI + eğilim; mobilde 2 sütun; tone sol vurgu çubuğu; tıklanır KPI için hover/chevron.
- [orta · islev] Pano grafiği eksensiz div çubuk: ay etiketi, değer, ızgara yok (yalnız title); 12 ayın son 2-3'ü dolu olduğundan çubuklar sağa sıkışmış. Gelir #1E4620 koyu yeşil / gider #D32F2F kırmızı: kırmızı-yeşil çifti renk körlüğünde zayıf, parlaklık farkı 2.16:1. — kanıt: features/dashboard/components/finans-bloklari.tsx; tarama-acik/yonetici/index-1280.jpeg — öneri: Ortak Chart (eksen, ızgara, doğrudan etiket, tooltip); gelir mavi / gider turuncu.
- [orta · tutarlilik] Veri görselleştirme için token/bileşen yok: grafik-renk.ts yalnız semantic tonları getComputedStyle ile okuyor; kategorik palet yok; recharts yalnız 2 dosyada, pano ayrı div grafik — üç grafik dili. StatDelta her kartta role=status (çok sayıda canlı bölge). — kanıt: lib/grafik-renk.ts; features/analytics/components/grafikler.tsx; features/finance/components/finans-grafikler.tsx; components/ui/stat-delta.tsx — öneri: --chart-1..6 (CVD güvenli) + sıralı ölçek; tek Chart bileşeni; status yerine statik metin.

**Yeniden düzenleme fırsatları:**

- KPI ailesi: Stat (ikon + değer + eğilim), sparkline'lı varyant, tıklanır varyant, mobilde 2 sütun; Chart bileşeni (token'lı eksen/ızgara/tooltip, boş/yükleniyor durumları, lazy yüklü — giriş bütçesine dikkat).

**Görüntü notları:** index-1280/375: değerler Nunito bold ve okunaklı. Gelir-Gider grafiği sağa yığılmış ve etiketsiz; koyuda pastel yeşil/pembe. documents-1280: özel KPI kartlarında BÜYÜK HARF etiketler (md.14 ile çelişki). KORUNACAK: Nunito KPI rakamları + tabular-nums, hint metni.

### Dialog / ConfirmDialog / Sheet — Yok (bileşen ailesi; kendi H1 değerini üretmez)

**Roller:** Tüm roller (ortak bileşen) · **Amaç:** Radix Dialog üzerinde ortalanmış modal (size md/lg), onay bileşimi (ConfirmDialog: default/danger tone, loading) ve kenardan kayan panel (Sheet: sağ/sol, w-80).

**Dosyalar:** `apps/web/src/components/ui/dialog.tsx`, `apps/web/src/components/ui/confirm-dialog.tsx`, `apps/web/src/components/ui/sheet.tsx`, `apps/web/tests/ui/overlay.test.tsx`

**Başlık şeridi:** açıklama yok; eylemler: —

**Gezinme:** sekmeler — (yok); alt gezinme: yok

**Bölümler (sırayla):**

1. Dialog: Overlay bg-natural-overlay/40 print:hidden; Content fixed inset-x-4 top-1/2 -translate-y-1/2 mx-auto max-w-md\|2xl rounded-2xl p-6; X size-11; Footer mt-6 flex justify-end gap-3 · ConfirmDialog: Vazgeç (ilk odak) + onay · Sheet: fixed inset-y-0 w-80 p-6, side right\|left

**Eylemler:**

- **Kapat (X)** (ikon; Dialog/Sheet sağ üst): size-11 hedef; aria-label='Kapat' gömülü
- **Vazgeç / Onay** (danger; ConfirmDialog alt): tone=danger → dolu kırmızı; loading'de kilitli — koşul: tone

**Dört durum:** yükleniyor — ConfirmDialog onay düğmesi loading.; boş — Uygulanamaz.; hata — Tüketici (diyalog içinde role=alert metin).; yetkisiz — Uygulanamaz.

**Bulgular:**

- [yüksek · islev] DialogContent'te yükseklik sınırı/kaydırma yok (fixed top-1/2 -translate-y-1/2): panel görünümden uzunsa üst ve alt birlikte kırpılıyor, Radix kaydırma kilidi yüzünden ulaşılamıyor. 74 kullanımın hiçbirinde panelin kendisi kaydırmıyor (max-h/overflow yok); en az 17 dosya (DialogContent + overflow-y-auto) iç sarmalayıcıya elle kaydırma ekliyor, uygulama genelinde max-h-[70vh] 9×, [60vh] 3×, [75/65/45vh] ayrı ayrı — standart DialogBody yok. — kanıt: components/ui/dialog.tsx icerikBicim; features/drivers/components/sofor-form-dialog.tsx (max-h-[70vh]); features/lottery/components/lottery-form-dialog.tsx — öneri: max-h-[calc(100dvh-2rem)] flex-col + DialogBody (overflow-y-auto) + sabit başlık/altlık.
- [orta · ux] Dialog/Sheet'te giriş/çıkış animasyonu yok. Mobilde ortalanmış kart; alt sayfa deseni yok; DialogFooter'da flex-wrap/dikey yığılma yok (iki uzun etiketli düğme 343 px'e sığmayabilir). — kanıt: components/ui/dialog.tsx; sheet.tsx (data-[state] sınıfı yok) — öneri: Fade + scale/slide 120-200 ms; <640 px'te alt sayfa, footer dikey tam genişlik.
- [orta · tutarlilik] Sheet sabit w-80, side yalnız sol/sağ, kaydırma yok: tüketiciler genişlik/kaydırmayı elle ezer (6 dosya: sm:w-96, sm:max-w-lg, overflow-y-auto). Dialog boyutu md/lg; 74 kullanımın 15'i max-w-* ile genişliği className'le eziyor (yalnız 5'i size prop'u; md.4 'ekranda className ile ezilmez' ihlali). Dialog ile Sheet kodu kopya. — kanıt: components/ui/sheet.tsx; features/guardians/components/veli-detay-sheet.tsx; routes/staff/index.tsx — öneri: size sm/md/lg/xl, Sheet size + side bottom; ortak Overlay/Header/Footer.
- [düşük · metin] aria-label='Kapat' Dialog ve Sheet'te Türkçe sabit. ConfirmDialog danger'da ikon/uyarı ve geri alınamaz işlemler için yazarak onay sunmuyor; iyi: ilk odak güvenli 'Vazgeç'. — kanıt: components/ui/dialog.tsx; sheet.tsx; confirm-dialog.tsx — öneri: UI_METIN.kapat; danger ikonu; typedConfirm seçeneği.

**Yeniden düzenleme fırsatları:**

- Dialog v2: sabit başlık + kaydırılan gövde + sabit altlık, dvh yükseklik, giriş/çıkış animasyonu, <640 px'te alt sayfa; sm/md/lg/xl. Sheet v2 aynı iskelet (boyut + alt konum). ConfirmDialog: danger ikonu, 'yazarak onayla', güvenli odak.

**Görüntü notları:** calendar-1280 (açık 'Günün Hatırlatıcısı' diyaloğu): 16 px köşe, hafif çerçeve, tek birincil 'Anladım' kalın odak halkasıyla; tam sayfa görüntüde karartma yalnız görünüm yüksekliğini kaplıyor (yakalama sınırı). KORUNACAK: print:hidden sözleşmesi (bekçili), 375'te inset-x-4 kenar boşluğu, ConfirmDialog güvenli ilk odak, Radix odak tuzağı.

### DropdownMenu / Tooltip / Toast — Yok (bileşen ailesi; kendi H1 değerini üretmez)

**Roller:** Tüm roller (ortak bileşen) · **Amaç:** Bağlam menüsü (Radix DropdownMenu: Item h-11, Separator, Label), ipucu (Radix Tooltip) ve bildirim (sonner Toaster top-right; success/error/info tema sınıflı; 3 destek hatası tekilleştirilir).

**Dosyalar:** `apps/web/src/components/ui/dropdown-menu.tsx`, `apps/web/src/components/ui/tooltip.tsx`, `apps/web/src/components/ui/toast.tsx`

**Başlık şeridi:** açıklama yok; eylemler: —

**Gezinme:** sekmeler — (yok); alt gezinme: yok

**Bölümler (sırayla):**

1. DropdownMenu: Content rounded-2xl p-1 shadow-popover, Item h-11 rounded-md; tehlikeli öğe varyantı yok (className) · Tooltip: Provider delay 500, bg-natural-text · Toast: top-right, classNames success/error/info (!important)

**Eylemler:**

- **Menü öğesi** (menü öğesi; DropdownMenu): Radix item; highlighted → hover zemini + iç halka — koşul: disabled

**Dört durum:** yükleniyor — Uygulanamaz.; boş — Uygulanamaz.; hata — toast.error (302 kullanım) hata bildirimi.; yetkisiz — Destek oturumu/salt okuma/bakım metinleri tekilleştirilir.

**Bulgular:**

- [orta · ux] Tooltip üretimde hiç kullanılmıyor: TooltipProvider iki kabukta (AppShell, AdminShell) kurulu ama hiçbir ekranda <Tooltip> yok (yalnız showcase). Topbar ikon düğmeleri (arama, yardım, zil, menü) yalnız aria-label taşıyor; disabled düğme (pointer-events-none) neden veremediğinden DisaAktarMenusu 'title' + span hilesine başvuruyor. — kanıt: components/ui/tooltip.tsx; components/layout/app-shell.tsx (TooltipProvider); components/ui/disa-aktar-menusu.tsx — öneri: IconButton = Button + Tooltip; disabled nedeni için Tooltip'li sarmalayıcı.
- [orta · tutarlilik] DropdownMenuContent rounded-2xl (16) + öğe rounded-md (6), p-1: iç içe yarıçap uyumsuz; SelectContent 8 px: iki popover yüzeyi; Popover ilkeli yok (DatePicker ham Radix). Öğe h-11 masaüstünde hantal; ikon yuvası, kısayol, alt menü, CheckboxItem/RadioItem yok; tehlikeli öğe className='text-semantic-danger' (hover zemini nötr) → ekran ekran farklı. — kanıt: components/ui/dropdown-menu.tsx; select.tsx; date-picker.tsx — öneri: Öğe 36 px (coarse 44) + ikon yuvası + variant='danger'; ortak popover yüzeyi ve ui/popover.tsx.
- [orta · ux] Toast top-right: mobilde üst çubuk/sticky başlık eylemlerini örter; süre sabit (≈4 sn) — 302 error toast'u uzun hata metnini okumaya yetmeyebilir (WCAG 2.2.1); eylemli ('Geri al') ve kalıcı toast yok. success/error/info dışında sınıf yok: toast.warning (1 kullanım, use-excel-aktar) ve loading temasız; error metni 4.35:1. — kanıt: components/ui/toast.tsx (position, classNames); features/platform-admin/use-excel-aktar.ts — öneri: Masaüstü sağ-alt / mobil üst-orta; error 8 sn; eylemli toast; warning/loading sınıfları.

**Yeniden düzenleme fırsatları:**

- Menü v2: ikon yuvası, kısayol, danger varyantı, alt menü, onay kutusu/radyo öğeleri; ortak popover yüzeyi; IconButton + Tooltip (300 ms); Toast konum/süre/eylem kuralları.

**Görüntü notları:** index-1280 topbar: arama/yardım/zil/profil 52×44'te kare olmayan secondary düğmeler, ipucu yok. Dropdown ve Toast görüntülerde açık değil; koddan değerlendirildi. KORUNACAK: Radix klavye/odak yönetimi, DisaAktarMenusu'ndaki odak iadesi, toast'ta tema bildirimi (useTheme), menü içeriğinin available-height ile sınırlanması.

### Alan bileşenleri: AttendanceToggle / MoodPicker / MaskeliDeger / LotteryTicket — Yok (bileşen ailesi; kendi H1 değerini üretmez)

**Roller:** owner, admin, teacher (Yoklama, Günlük Rapor) · **Amaç:** Yoklama durumu için 4'lü dolu-blok radyo grubu, günlük rapor için 4 emojili ruh hali seçici, KVKK maskeli alan + kontrollü 'Göster/Gizle' (fail-closed) ve kura sonucu satırı.

**Dosyalar:** `apps/web/src/components/ui/attendance-toggle.tsx`, `apps/web/src/components/ui/mood-picker.tsx`, `apps/web/src/components/ui/maskeli-deger.tsx`, `apps/web/src/components/ui/lottery-ticket.tsx`, `apps/web/src/features/attendance/components/attendance-row.tsx`

**Başlık şeridi:** açıklama yok; eylemler: —

**Gezinme:** sekmeler — (yok); alt gezinme: yok

**Bölümler (sırayla):**

1. AttendanceToggle: RadioGroup grid-cols-4, öğe h-12; seçili = attendance-* dolu + beyaz etiket (iki temada aynı), pasif = border-subtle · MoodPicker: role=group, size-11 yuvarlak, emoji 24 px, seçili 2 px accent halka
2. MaskeliDeger: değer + ghost sm Göster/Gizle (onGoster yoksa düğme çizilmez, yazdırmada gizli) · LotteryTicket: Card + Badge (placed/waitlist)

**Eylemler:**

- **Geldi / Gelmedi / Geç geldi / İzinli** (ikon; Yoklama satırı): Anında kaydeder (optimistik, hata → geri al) — koşul: yoklama izni
- **Göster / Gizle** (ghost; MaskeliDeger): onGoster (RPC + günlük) başarılıysa tam değeri açar — koşul: onGoster verilmişse

**Veri giriş alanları:**

- AttendanceToggle › **yoklama durumu** (radio, zorunlu): DB sözleşmesi present\|absent\|late\|excused — Erişilebilir ad zorunlu değil; etiketler bileşende gömülü
- MoodPicker › **ruh hali** (radio): DB sözleşmesi happy\|normal\|sad\|sick — Tekli seçim ama role=group + aria-pressed

**Dört durum:** yükleniyor — Mutasyon sürerken optimistik güncelleme.; boş — value yoksa segment seçili değil.; hata — Hata → geri alma + toast.error; MaskeliDeger açılmazsa değer maskeli kalır.; yetkisiz — Yetki kapısı ekranda/guard'da; bileşenler yetki bilmez.

**Bulgular:**

- [yüksek · erisilebilirlik] AttendanceToggle radiogroup'una erişilebilir ad zorunlu değil ve tek tüketici (attendance-row) vermiyor: her öğrenci satırında adsız radiogroup; yanındaki 'Detay' ghost düğmesi de 25 satırda aynı ad. Okuyucu hangi çocuğun yoklaması olduğunu duyamaz. — kanıt: features/attendance/components/attendance-row.tsx; components/ui/attendance-toggle.tsx — öneri: aria-label/aria-labelledby'i tipte zorunlu kıl; satır eylemlerine öğrenci adı.
- [orta · ux] MoodPicker: dört emoji görünür etiketsiz (adlar yalnız aria-label); çizim işletim sistemine göre değişir — Windows 11 (Fluent) 24 px'te 😊 ile 🙂 ayırt etmesi güç, 🤒 termometresi çok küçük; seçili yalnız 2 px halka; tekli seçim radyo değil (ok tuşu yok). — kanıt: components/ui/mood-picker.tsx; tarama-acik/ogretmen/reports_new-375.jpeg — öneri: Sabit ikon seti (lucide Smile/Meh/Frown/Thermometer tonlu daire) + görünür etiket; seçili = dolgu; RadioGroup.
- [orta · ux] Mobilde bir öğrenci ≈170 px (ad + 4 segment + ayrı 'Detay' satırı): 25 çocuk ≈4.250 px; kompakt satır, durum ikonu, kısayol yok. Pasif segment kenarı border-subtle (1.24:1 açık; koyuda görünmez); seçili renk dışı ipucu yalnız metin. İyi: 'Tümünü Geldi İşaretle', mazeret şeridi üstte. — kanıt: features/attendance/components/attendance-row.tsx; components/ui/attendance-toggle.tsx; tarama-acik/ogretmen/attendance-375.jpeg; tarama-koyu/ogretmen/attendance-375.jpeg — öneri: Mobil kompakt satır: ad + 4 ikonlu segment tek satır, Detay '⋯'; pasif çerçeve border-strong; 1-4 kısayolu.
- [düşük · ux] MaskeliDeger 'Göster' ghost sm (32 px; dokunmatikte 44) tabloda '*****11 Göster' bitişik ve küçük; kopyala yok; hata bildirimi çağırana bırakılmış. LotteryTicket tek tüketici, 'bilet' görünümü yok (Card+Badge). Etiketler bileşende gömülü (AttendanceToggle, 'Duygu durumu' aria-label; ekranda 'Ruh Hali'). — kanıt: components/ui/maskeli-deger.tsx; lottery-ticket.tsx; tarama-acik/yonetici/children-1280.jpeg — öneri: Göz ikonlu düğme + kopyala + süreli otomatik gizleme; etiketler UI_METIN'e.

**Yeniden düzenleme fırsatları:**

- Yoklama v2: tek satır kompakt segment (ikon + kısa etiket), seçince sonraki satıra odak, klavye kısayolu, 'n / N işaretlendi' ilerleme; Ruh hali: ikon+etiketli seçici (veli portalında aynı ikonlar). MaskeliDeger KVKK günlük mantığı değişmeden kalır.

**Görüntü notları:** ogretmen/attendance-375: seçili segmentler yeşil/kırmızı/kehribar/mavi dolu bloklar, net; pasifler solgun, koyuda sınırsız. reports_new-375: emoji dörtlüsü etiketsiz küçük yüzler. children-1280: maskeli telefon + küçük 'Göster'. KORUNACAK: dolu-blok durum dili (AA'lı çiftler, DB enum adlarıyla birebir token), 48 px hedef, optimistik güncelleme + geri alma, MaskeliDeger'in fail-closed tasarımı (onGoster yoksa düğme yok, yazdırmada gizli).

### Bilgi ve ilerleme: UyariKutusu / KatlanirBolum / AcilirSatir / AdimPatikasi / YolTarifi / IlerlemeCubugu — Yok (bileşen ailesi; kendi H1 değerini üretmez)

**Roller:** Tüm roller (ortak bileşen) · **Amaç:** Uyarı kutusu (info/success/warning/danger; danger role=alert), katlanır kart (KatlanirBolum) ve denetimli açılır satır (AcilirSatir); ilerleme: yatay AdimPatikasi, dikey YolTarifi (Yardım Merkezi), IlerlemeCubugu (role=progressbar).

**Dosyalar:** `apps/web/src/components/ui/uyari-kutusu.tsx`, `apps/web/src/components/ui/katlanir-bolum.tsx`, `apps/web/src/components/ui/acilir-satir.tsx`, `apps/web/src/components/ui/adim-patikasi.tsx`, `apps/web/src/components/ui/yol-tarifi.tsx`, `apps/web/src/components/ui/ilerleme-cubugu.tsx`

**Başlık şeridi:** açıklama yok; eylemler: —

**Gezinme:** sekmeler — (yok); alt gezinme: yok

**Bölümler (sırayla):**

1. UyariKutusu: flex gap-3 rounded-xl border p-3 text-caption; info nötr krem · KatlanirBolum: kart + başlık düğmesi (aria-expanded/controls) + hidden içerik · AcilirSatir: denetimli satır (?konu=)
2. AdimPatikasi: aria-hidden nokta/çizgi + role=list etiketler (12 px) + 'n/m tamamlandı' · YolTarifi: <ol> numaralı daireler + altın varış · IlerlemeCubugu: kanal border-subtle h-1.5\|h-2, tone

**Eylemler:**

- **Başlık düğmesi** (ikon; KatlanirBolum / AcilirSatir): İçeriği açar/kapatır (aria-expanded)

**Dört durum:** yükleniyor — Uygulanamaz (statik).; boş — adimlar boşsa YolTarifi null döner.; hata — UyariKutusu tone=danger hata mesajı için.; yetkisiz — Uygulanamaz.

**Bulgular:**

- [orta · tutarlilik] UyariKutusu 21 dosyada kullanılırken bg-semantic-*-bg kullanan 41 dosyanın çoğunda (≈35 örnek) el yazımı uyarı/bilgi kutusu var (aday-karti, belge-govde, kunye-karti, mesajlar-karti, gelisim-sekmesi, ilac-sekmesi…): ≥10 farklı köşe/dolgu/kenarlık kombinasyonu (rounded-lg p-3, rounded-xl px-3 py-2, rounded-2xl p-3.5; border-warning/30 ya da -warning-border ya da kenarlıksız); üç ayrı şerit (app-shell, destek-oturumu-seridi, platform-duyuru-seridi). Bileşen 'eski çağrı yerleri taşınmadı' notuyla yaşıyor. — kanıt: components/ui/uyari-kutusu.tsx; features/lottery/components/aday-karti.tsx; features/parent-portal/components/kunye-karti.tsx; components/layout/platform-duyuru-seridi.tsx — öneri: Tek Alert: ikon varsayılanı, başlık, eylem, kapatılabilir; Banner varyantı; el yazımı kutular taşınır.
- [orta · erisilebilirlik] UyariKutusu gövdesi 12 px (KVKK/sağlık uyarıları); info nötr krem (Toast/Badge info mavi: iki ayrı 'info'); role politikası dağınık (UyariKutusu yalnız danger'da role=alert; el yazımı kutular warning'e role=alert (belge-govde, saglik-duzenle-modal) ya da role=status (kvkk-talep-dialog) veriyor). — kanıt: components/ui/uyari-kutusu.tsx kutuBicim; tarama-acik/yonetici/help-1280.jpeg ('Kişisel bilgi yazmayın') — öneri: Gövde 14 px; info = semantic-info; role politikası (danger/warning alert, info/success status).
- [orta · tutarlilik] Üç ilerleme/adım sözlüğü (nokta şeridi, numaralı daireler, çubuk) ve içe aktarma/yıl devri/kura sihirbazları kendi göstergesini çiziyor; tek Stepper yok. AdimPatikasi etiketleri 12 px eşit flex-1 sütunda: ≥5 adımda 375'te kırılma riski, durum sözcükleri gömülü. IlerlemeCubugu değer/etiket yuvasız, kanal 1.24:1 ve ince (documents-1280'de iz neredeyse görünmüyor). — kanıt: components/ui/adim-patikasi.tsx; yol-tarifi.tsx; ilerleme-cubugu.tsx; tarama-acik/yonetici/documents-1280.jpeg — öneri: Tek Stepper (yatay/dikey, tamam/aktif/bekliyor/hata) + ProgressBar (etiket/değer yuvası); YolTarifi içerik varyantı.
- [düşük · ux] Katlanır bileşenlerde açılış animasyonu yok (hidden); iki API (KatlanirBolum durumu kendi tutar, AcilirSatir denetimli); KatlanirBolum başlığı Nunito 700, CardTitle/DialogTitle 600. — kanıt: components/ui/katlanir-bolum.tsx; acilir-satir.tsx; card.tsx — öneri: Tek Accordion (denetimli/denetimsiz), grid-rows yükseklik animasyonu, tek başlık ağırlığı.

**Yeniden düzenleme fırsatları:**

- Alert (tone başına ikon + başlık + eylem + kapat; Banner ve InlineMessage alt türleri), tek Accordion, Stepper + ProgressBar ailesi; el yazımı kutular ve sihirbaz göstergeleri bunlara taşınır.

**Görüntü notları:** help-1280: 'Kişisel bilgi yazmayın' nötr krem kutu, 12 px; 'Bugünkü soru hakkınız 20 / 20' yeşil çubuk net. documents-1280: 'Genel evrak uyum oranı %1' çubuğu çok ince/soluk. KORUNACAK: danger'da role=alert, aria-expanded/controls bağları, AcilirSatir URL denetimi, AdimPatikasi'nin şekil+metin+renk üçlü ipucu, YolTarifi'nin anlamlı numaralaması.

### Dışa aktarma ve yazdırma: DisaAktarMenusu + print.css + YazdirmaAnteti/AltBilgi/Tablosu — Yok (bileşen ailesi; kendi H1 değerini üretmez)

**Roller:** owner, admin, accounting (liste ekranı izinlerine göre) · **Amaç:** Her liste başlığında tek 'Dışa aktar' menüsü (Excel .xlsx, CSV, PDF raporu (yazdır) aynı DisaAktarimTanimi'nden; kilit, hata, odak iadesi) ve @media print iskeleti (data-print-baslik/govde/hidden/area, A4 15 mm, serif resmî yazı) + ortak antet/altbilgi/tablo.

**Dosyalar:** `apps/web/src/components/ui/disa-aktar-menusu.tsx`, `apps/web/src/components/ui/yazdirma-tablosu.tsx`, `apps/web/src/components/ui/yazdirma-anteti.tsx`, `apps/web/src/styles/print.css`

**Başlık şeridi:** açıklama yok; eylemler: —

**Gezinme:** sekmeler — (yok); alt gezinme: yok

**Bölümler (sırayla):**

1. Tetik: secondary 'Dışa aktar' + Download/ChevronDown (14 px), işlemde loading + kilit · Menü: Excel · CSV · ayraç · PDF raporu (yazdır) · ekOgeler · PDF: yazdırma alanı yalnız yazdırma anında body'ye portal
2. print.css: @page A4 15mm; [data-print-hidden], button gizli; body:has([data-print-area]) ekranı gizler; body * zemin şeffaf/metin siyah; satır bölünmesi önleme + başlık tekrarı

**Eylemler:**

- **Excel / CSV / PDF raporu** (menü öğesi; Dışa aktar menüsü): .xlsx indirir / UTF-8 BOM ';' CSV indirir / tarayıcı yazdırma penceresini açar — koşul: liste dolu

**Dört durum:** yükleniyor — Tetik loading + kilit.; boş — 'Dışa aktarılacak kayıt yok' bilgi toast'ı; dosya yine iner; yazdırmada 'kayıt yok' satırı.; hata — toast.error(hataMetni ?? 'Dosya oluşturulamadı…').; yetkisiz — Veliler listesi yalnız kurucuya açık (tanım düzeyinde).

**Bulgular:**

- [orta · ux] 'PDF raporu (yazdır)' gerçek PDF üretmez, tarayıcı yazdırma penceresini açar: etiket indirme bekleten kullanıcıyı yanıltabilir. Kapalı tetiğin nedeni yalnız 'title' ile (dokunmatik/klavyeye görünmez); kayıt sayısı ve 10.000 satır tavanı menüde belirtilmiyor; büyük dosyada ilerleme yok. — kanıt: components/ui/disa-aktar-menusu.tsx (title={neden}); components/ui/messages.ts (disaAktar.pdf) — öneri: 'PDF olarak yazdır'; kapalı neden görünür satır/Tooltip; menüde '(128 kayıt)'.
- [orta · tutarlilik] G109 kuralı ('liste çıktısı yalnız DisaAktarMenusu') için otomatik bekçi yok (md.16 kendisi söylüyor); kart içi eski 'Excel İndir' düğmeleri bilerek kalıyor; menü ikonları 14 px (diğerleri 16). Tek bileşen ≈275 satır (tetik + menü + yazdırma portalı). — kanıt: teknik-mimari.md §9.4 md.16; components/ui/disa-aktar-menusu.tsx — öneri: Guard: ekranda xlsxIndir/csvIndir çağrısı yasak; useDisaAktar kancası + saf menü + YazdirmaPortali; ikon 16.
- [düşük · islev] print.css 'button { display:none !important }' Radix Checkbox/Switch/Select tetiklerini de gizler (hepsi <button>): yazdırılan alanda işaretli kutu/seçim değeri kaybolabilir; @page yalnız A4 dikey (8+ sütunlu yoklama geçmişi için yatay yok). Tarih iki kaynaktan: YazdirmaAnteti yerel saat (date-fns'siz, bilinçli), YazdirmaTablosu/Excel İstanbul günü; body * koyu metin zorlaması durum rozetinin renk anlamını siler. — kanıt: styles/print.css; components/ui/yazdirma-anteti.tsx bugununTarihiGgAaYyyy; lib/disa-aktarim.ts bugunGgAaYyyy — öneri: Yalnız eylem düğmelerini hedefle (data-print-hidden); landscape sayfası; tek tarih üretici.

**Yeniden düzenleme fırsatları:**

- Menü etiketleri biçim + beklenti söyler ('Excel (.xlsx)', 'CSV', 'PDF olarak yazdır'), arama/süzgeçle aynı araç çubuğunda, kayıt sayısı rozetli; belge antet şablonu ve yatay/dikey seçimi.

**Görüntü notları:** children-1280, fees (muhasebe), calendar-1280: 'Dışa aktar ⌄' secondary düğmesi birincil eylemin solunda tutarlı. Yazdırma çıktısı görüntülenmedi. KORUNACAK: tek tanım → üç çıktı, odak iadesi ve kilit mantığı, KVKK kuralları, data-print-* sözleşmesi ve ':has()' ile ekran gizleme (düz Ctrl+P çalışır), serif resmî yazı.

### Bekçi testleri (design-guard, kontrast, tokens, token-showcase-paritesi) — Yok (bileşen ailesi; kendi H1 değerini üretmez)

**Roller:** Tüm roller (ortak bileşen) · **Amaç:** Tasarım sistemini kod düzeyinde koruyan testler: design-guard (src/** kaynak taraması, ham button/input, ui→features yönü), kontrast (token çiftlerinin WCAG oranı), tokens (hex kilitleri + theme-init/index.html senkronu), token-showcase-paritesi (app.css ↔ showcase iki yönlü).

**Dosyalar:** `apps/web/tests/design-guard.test.ts`, `apps/web/tests/kontrast.test.ts`, `apps/web/tests/tokens.test.ts`, `apps/web/tests/token-showcase-paritesi.test.ts`

**Başlık şeridi:** açıklama yok; eylemler: —

**Gezinme:** sekmeler — (yok); alt gezinme: yok

**Bölümler (sırayla):**

1. design-guard: ham hex, [Npx], dark:, ham renk aileleri, bg-white, font-black/extrabold, tracking-wide(r), caption+bold; ham <button>/<input> (13 gerekçeli istisna + bayat istisna testi); PageHeader/Dialog yazdırma sözleşmesi; ui→features yönü
2. kontrast: 49 toBeCloseTo pini · tokens: ≈77 hex kilidi + sidebar hex senkronu · parite: 9 açık dizi + koyu override ↔ app.css

**Dört durum:** yükleniyor — Uygulanamaz.; boş — Uygulanamaz.; hata — Kırmızı test = CI kapısı.; yetkisiz — Uygulanamaz.

**Bulgular:**

- [orta · tutarlilik] Kural–bekçi boşlukları: tracking-widest (md.14 yasak; regex yakalamıyor, ≈39 kullanım); ARBITRARY_PX yalnız '[Npx]' arıyor (grid-cols-[minmax(260px,…)], max-h-[70vh] geçiyor); boşluk ölçeği ve space-y-* yalnız dokümanda (gap-1.5 279, p-5 37); numeric ikon boyutu, text-xs/varsayılan ölçek, ham <table> (16 dosya), 'çıktı yalnız DisaAktarMenusu' ve ui/ içi gömülü Türkçe metin (8 dosya) için bekçi yok. — kanıt: tests/design-guard.test.ts (BANNED_TRACKING, ARBITRARY_PX); teknik-mimari.md §9.4 md.14, md.16 — öneri: Regex'leri gerçeğe uydur (tracking-wide(r\|st), [..px..], vh); ikon size, ham table, ui/ metin, boşluk ölçeği kuralları ekle.
- [orta · erisilebilirlik] Kontrast bekçisi token çiftlerini ölçüyor, gerçek bileşen eşleşmelerini ölçmüyor: Button primary (beyaz/sage 3.37), SekmeCubugu aktif, DatePicker seçili gün, Checkbox/Radio/Switch kenarı, placeholder, disabled testte yok. Otomatik erişilebilirlik (axe) ve görsel regresyon testi hiç yok; showcase testi yalnız başlık varlığını doğruluyor. — kanıt: tests/kontrast.test.ts; tests/ui/showcase.test.tsx; apps/web/package.json (axe/screenshot bağımlılığı yok) — öneri: Rol → bileşen çift tablosu tek yerden; Playwright toHaveScreenshot (showcase açık/koyu × 375/768/1280) + @axe-core/playwright (yalnız devDependency; yeni paket olduğundan önce gerekçeyle onaya sunulur).
- [orta · tutarlilik] Değer kilitleri palet değişimini pahalı yapıyor: kontrast testinde 49 toBeCloseTo, tokens testinde ≈77 hex, showcase'te 161 hex, theme-init.js/index.html'de elle hex: bir palet değişikliği ≈290 elle düzenleme ve dört dosyada senkron. Sıfır kullanımlı token (12) dedektörü yok; cn.ts font-size grubu elle senkron. — kanıt: tests/kontrast.test.ts; tests/tokens.test.ts; routes/dev/showcase/tokens-section.tsx; lib/cn.ts — öneri: Eşik tabanlı testler (≥4.5/≥3), showcase ve theme-init token'dan üretim, 'kullanılmayan token' testi.

**Yeniden düzenleme fırsatları:**

- Sözleşme tabanlı testler (değer pini yerine 'rol çiftleri ≥ eşik'); görsel regresyon + axe (showcase + 5 anahtar rota, iki tema, 3 genişlik); Guard v2 (tracking-widest, arbitrary değer, ikon, ham table, ölü token, ui/ gömülü metin, boşluk ölçeği).

**Görüntü notları:** Test dosyaları; görüntü yok. KORUNACAK: design-guard'ın src/** tam tarama kapsamı + öz-testi, ham button/input bekçisi ve bayat-istisna testi, ui→features yön bekçisi, token↔showcase paritesi (iki yönlü), AA-altı kalemlerin gizlenmeyip yorumla kayda geçirilmesi.

