# G05 · Açık/Koyu Tema Görünürlük Denetimi — Denetim Raporu

- **Tarih:** 2026-08-09 · **Dal:** `feat/g05-tema-denetimi` · **Görev kartı:** docs/gorev-kartlari/G05-tema-denetimi.md
- **Yöntem:** yalnız statik kod analizi (6 desen tarayıcısı + 3 bağımsız doğrulayıcı + 1 eksiklik kritiği; her bulgu dosyada satır satır teyit edildi). Kontrast oranları WCAG 2.x bağıl parlaklık formülüyle, `apps/web/src/styles/app.css`'ten okunan gerçek token değerleri üzerinden **hesaplandı** — tahmin edilmedi. **Tarayıcıda hiçbir ekran açılmadı.**
- **Kapsam:** `apps/web/src` altındaki 198 `.tsx/.ts/.css` dosyası, `apps/web/index.html`, `apps/web/public/theme-init.js`, `apps/web/src/styles/print.css`. Hiçbir kaynak dosya değiştirilmedi.

> **ÖNEMLİ SINIR:** Kontrast oranı matematiksel bir ölçüdür, algısal görünürlüğün tamamı değildir. Yazı tipi ağırlığı, kenar yumuşatma (anti-aliasing), çizgi kalınlığı ve ekran kalibrasyonu sonucu değiştirir. §6'daki 21 maddelik ekran görüntüsü listesi bu yüzden vardır.

## Özet

Tema sistemi tek bir mekanizmaya dayanıyor ve bu mekanizma sağlam: renkler `app.css` `@theme` bloğunda token olarak tanımlı, koyu tema `.dark` bloğunda **yalnız token değerlerini değiştiriyor**, bileşenler hiç `dark:` öneki yazmıyor. `design-guard.test.ts` bu disiplini otomatik koruyor ve **ihlal bulunamadı** — ham hex, rastgele piksel ölçüsü, `dark:` öneki, ham Tailwind renk ailesi, `bg-white` yok.

Sorun mekanizmada değil, **kapsamında**: `.dark` bloğu 47 token'dan yalnız 20'sini yeniden tanımlıyor. Dışarıda kalan 27 token'ın en kritik ikisi **durum renkleri** (`semantic-*`) ve **sınıf renkleri** (`class-1..6`). Bu iki aile koyu temada açık tema değeriyle kaldığı için, koyu zemin üstünde okunamayacak kadar sönük çıkıyor.

**Rakamlarla:**

- **41 doğrulanmış bulgu.** Önem dağılımı: **OKUNAMAZ (< 3:1) 22 · ZAYIF (3:1–4.5:1) 12 · KOZMETİK 7.**
- Tema dağılımı: yalnız koyu temada 30 · yalnız açık temada 5 · her iki temada 6.
- **5 kök neden** 41 bulgunun 36'sını üretiyor (§4). Tek bir düzeltme paketi bulguların büyük kısmını kapatır.
- **6 bulgu "bilinçli karar"** olarak elendi, ayrı bölümde gerekçesiyle listelendi (§7) — bunlar düzeltme önerisi değil, kayıt.
- **21 ekran** statik analizle kesinleşmiyor, gözle bakılması gerekiyor (§6).

**En ağır beş bulgu:**

1. Koyu temada **başarı yeşili metin pratikte görünmez** (1.54:1) — Genel Durum ve finans istatistik kartlarındaki büyük sayılar, veli portalındaki "Ödenecek aidat yok" mesajı, finans grafiğindeki gelir çizgisi.
2. Koyu temada **kartlar sayfadan ayrışmıyor** (1.12:1) — kenarlık 1.11:1, gölge görünmez; üç ayraçtan hiçbiri çalışmıyor.
3. Koyu temada **hover ve klavye odağı geri bildirimi kayboluyor** (1.07:1) — açılır menülerde hangi satırın seçili olduğu görünmüyor.
4. **Açık temada** kenar çubuğunun pasif menü öğeleri okunmuyor (1.87–2.68:1) — parlak yeşil zemin üstünde saydam beyaz.
5. Koyu temadaki bir sayfa **yazdırılırsa kağıt boş çıkıyor** (1.15–1.56:1) — beyaz kağıda açık gri metin.

---

## 1. Tema altyapısı bulguları

### 1.1 Mekanizma

| Parça | Dosya | Ne yapıyor |
|---|---|---|
| Token tanımları (açık tema) | `apps/web/src/styles/app.css:7-126` | `@theme` bloğu — 47 renk token'ı, tipografi, köşe, gölge, ölçü |
| Koyu tema override | `apps/web/src/styles/app.css:173-205` | `.dark` sınıfı — yalnız **20** renk token'ının değerini değiştiriyor |
| Tema uygulama | `apps/web/src/lib/theme.ts` | `<html>` öğesine `.dark` sınıfı ekler/çıkarır, tercihi `localStorage`'a (`anaokulu_tema`) yazar |
| İlk boyama koruması | `apps/web/public/theme-init.js` | Sayfa açılırken beyaz parlama (FOUC) olmasın diye tema sınıfını React'ten önce uygular. İçerik güvenlik politikası satır içi script'e izin vermediği için ayrı dosya — doğru çözüm |
| Tema durumu | `apps/web/src/hooks/use-theme.ts` | **Paylaşımlı değil** — her çağıran kendi yerel durumunu tutar. Yalnız `ThemeToggle` çağırıyor (bkz. T30) |
| Yazdırma | `apps/web/src/styles/print.css` | Sayfa boyutu, gezinme gizleme, `[data-print-area]` için beyaz zemin zorlaması |
| Otomatik kontrast kapısı | `apps/web/tests/kontrast.test.ts` | WCAG oranını gerçekten hesaplıyor — ama **yalnız 6 `accent-*` ailesini** test ediyor |
| Tasarım disiplini kapısı | `apps/web/tests/design-guard.test.ts` | Ham hex / `dark:` öneki / ham renk ailesi / `bg-white` yasağı — **tüm testler temiz** |

Yapı doğru kurulmuş. Bir bileşen yazarken renk seçmek zorunda kalmıyorsunuz; token seçiyorsunuz ve tema kendiliğinden değişiyor. Bu raporun bulgularının neredeyse tamamı, **bazı token'ların koyu tema karşılığının hiç yazılmamış olmasından** kaynaklanıyor.

### 1.2 Koyu temada karşılığı olmayan token'lar

`.dark` bloğunda yeniden tanımlanmayan 27 token. "Sonuç" sütunu, o token'ın koyu temada ne yaptığını söylüyor.

| Token | Açık tema değeri | Koyu temada | Sonuç |
|---|---|---|---|
| `semantic-success` | `#1E4620` | değişmiyor | ⛔ Koyu kartta **1.54:1** — görünmez |
| `semantic-success-bg` | `#E8F5E9` | değişmiyor | ⚠️ Koyu arayüzde parlak açık-yeşil yama |
| `semantic-danger` | `#D32F2F` | değişmiyor | ⛔ Koyu kartta **3.33:1** — metin eşiğinin altında |
| `semantic-warning` | `#E65100` | değişmiyor | ⚠️ Kendi zemininde **3.46:1** (her iki temada da eşik altı) |
| `semantic-warning-bg` | `#FFF3E0` | değişmiyor | ⚠️ Koyu arayüzde parlak krem şerit |
| `semantic-info` | `#1976D2` | değişmiyor | ⚠️ Kendi zemininde **4.03:1** (eşik altı; kullanımda `info-text` tercih edilmiş, o **5.03:1** ile geçiyor) |
| `semantic-info-bg` / `-text` / `-border` | `#E3F2FD` / `#1565C0` / `#90CAF9` | değişmiyor | ⚠️ Koyu arayüzde parlak açık-mavi kutu |
| `semantic-neutral` | `#4B5563` | değişmiyor | ⛔ Koyu kartta **2.19:1** (Badge'de kendi zemini olduğu için şimdilik korunuyor) |
| `semantic-neutral-bg` | `#F3F4F6` | değişmiyor | ⚠️ Koyu arayüzde beyaza yakın yama |
| `class-1` … `class-6` (6 token) | `#0F766E` … `#6D28D9` | değişmiyor | ⛔ Koyu zeminde **2.23–3.04:1** — sınıf rozetleri okunmuyor |
| `natural-sage-warm-hover` | `#687A5D` | değişmiyor | ⚠️ Koyu kartta **3.57:1** — kodda kullanılmıyor, risk teorik |
| `natural-sage-deep` | `#4A5A3F` | değişmiyor | ⛔ Koyu kartta **2.23:1** — kodda kullanılmıyor, risk teorik |
| `natural-sage-light` | `#46C97D` | değişmiyor | Açık temada **2.00:1** — kodda kullanılmıyor, risk teorik |
| `shadow-card` / `shadow-popover` / `shadow-card-hover` | `rgb(22 36 28 / 0.04–0.12)` | değişmiyor | ⛔ Koyu zeminde algılanmıyor — yükseklik hissi kayboluyor |
| `natural-on-accent` | `#FFFFFF` | değişmiyor | ✅ **Bilinçli** — degrade banner üstü metin, gerekçesi `app.css:81-87`'de yazılı |
| `natural-beige` | `#FFFFFF` | ✅ override var (`#16211B`) | — |
| `accent-*` (12 token) | — | ✅ override var | — |

**Tanımlı olmayan token:** `--color-semantic-danger-bg` `@theme` bloğunda **hiç yok**, ama üç yerde kullanılıyor (T22). `success-bg`/`warning-bg`/`info-bg`/`neutral-bg` tanımlıyken `danger-bg` unutulmuş.

**Asimetri:** `accent-*` ailesi v1.1 G12'de koyu tema çiftleriyle güncellenmiş ve `kontrast.test.ts` ile otomatik kapıya bağlanmış (`AILELER = ['purple','orange','pink','sky','amber','blue']`). `semantic-*` ve `class-*` aileleri aynı işlemi hiç görmemiş — ne koyu tema değeri var, ne kontrast testi, ne de "bilerek böyle bırakıldı" diyen bir yorum. `natural-on-accent`'te gerekçe yorumu **var**, burada **yok**; yani unutulma ihtimali yüksek.

### 1.3 Sağlıklı çalışan token çiftleri (referans)

Aşağıdakiler her iki temada da WCAG AA'yı geçiyor. Bu tablo, sorunlu bulguları bir karşılaştırma zeminine oturtmak için var.

| Çift | Açık tema | Koyu tema |
|---|---|---|
| Gövde metni / sayfa zemini | 7.66:1 | 11.87:1 |
| Gövde metni / kart zemini | 8.10:1 | 10.63:1 |
| Soluk metin / kart zemini | 5.35:1 | 5.93:1 |
| Güçlü başlık / kart zemini | 16.11:1 | 14.40:1 |
| İkincil metin / kart zemini | 8.04:1 | 8.94:1 |
| Odak halkası (`natural-accent`) / sayfa zemini | 3.56:1 ✅ | 7.30:1 ✅ |
| `accent-purple` metin / zemin | 5.92:1 | 8.48:1 |
| `accent-amber` metin / zemin | 4.51:1 | 10.39:1 |
| Kenar çubuğu metni / kenar çubuğu zemini | 3.37:1 ⚠️ | 17.53:1 |

Metin tokenları çok iyi durumda. Sorun neredeyse tamamen **renkli** yüzeylerde ve **ayraçlarda** (kenarlık, gölge, zemin farkı).

---

## 2. Bulgu tablosu

Sütunlar görev kartındaki formatta. Numaralar rapor genelinde tekildir. Aynı kök nedene bağlı bulgular §4'te gruplanmıştır.

Kontrast eşikleri: **normal metin 4.5:1** · **büyük metin (18pt+ veya 14pt kalın) 3:1** · **arayüz bileşeni ve grafik sınırı 3:1**. Eşik tipi "Ölçü" sütununda: `M` normal metin, `B` büyük metin, `A` arayüz bileşeni.

### 2.1 OKUNAMAZ — kontrast 3:1 altında (22 bulgu)

| # | Bileşen | Dosya:satır | Sorunlu unsur | Hangi temada | Kontrast (Ölçü) | Önerilen düzeltme |
|---|---|---|---|---|---|---|
| T01 | Stat — `tone="success"` büyük değer | `apps/web/src/components/ui/stat.tsx:13` | `text-semantic-success` doğrudan kart zemininde, eşleşen zemin rengi yok | koyu | **1.54:1** (B, eşik 3:1) | `.dark` bloğuna `semantic-success` için açık yeşil değer (ör. `natural-sage`'in koyu değeri `#34D399` kalıbı) |
| T02 | Veli portalı — "Ödenecek aidat yok" | `apps/web/src/features/parent-portal/components/aidat-karti.tsx:118` | `text-semantic-success` kart zemininde | koyu | **1.54:1** (M) | T01 ile aynı kök düzeltme |
| T03 | Kura doğrulama / evrak matrisi — onay ikonları | `apps/web/src/routes/dogrula.tsx:217`, `apps/web/src/features/documents/components/evrak-matrisi.tsx:245` | `text-semantic-success` ikon rengi | koyu | **1.54:1** (A) | T01 ile aynı kök düzeltme |
| T04 | Finans grafiği — gelir çizgisi ve alan dolgusu | `apps/web/src/features/finance/components/finans-grafikler.tsx:65` (kullanım: 134-135, 153) | `stroke`/`stopColor` = `--color-semantic-success` (çalışma anında CSS değişkeninden okunuyor) | koyu | **1.54:1** (A) | T01 ile aynı kök düzeltme; alternatif olarak grafiğe özel `chart-income`/`chart-expense` token çifti |
| T05 | ClassBadge — sınıf 1, 3, 4, 5, 6 rozetleri | `apps/web/src/components/ui/class-badge.tsx:13-18` | `bg-class-N/10 text-class-N` — %10 opaklık koyu zemin üstünde bileşince metin sönüyor | koyu | **2.23:1** (class-6) – **2.77:1** (class-1) (M) | `.dark` bloğuna `class-1..6` için `accent-*` ailesindeki gibi açık ton (Tailwind-300) / koyu zemin (Tailwind-950) çiftleri |
| T06 | Kenar çubuğu — logo yokken görünen okul ikonu | `apps/web/src/components/layout/sidebar.tsx:286` | `text-sidebar` ikon rengi, kapsayıcı zemin `bg-natural-surface-raised` (satır 282) | koyu | **1.22:1** (A) | `text-sidebar` bir **zemin** token'ıdır, ikon rengi olarak kullanılmamalı; `text-natural-sage` veya `text-natural-accent`'e geçirilmeli. Kod tabanında `text-sidebar` yalnız bu satırda — izole bir karışıklık |
| T07 | Card — tüm kart tabanlı ekranlar | `apps/web/src/components/ui/card.tsx:14` | `bg-natural-surface-raised` + `border-natural-border-subtle` + `shadow-card`; üç ayracın üçü de koyu temada işlevsiz | koyu | kart/sayfa **1.12:1**, kenarlık/kart **1.11:1**, gölge görünmez (A) | `.dark`'ta `natural-surface-raised`'ı sayfadan belirgin ayıran bir değer **ve/veya** `border-subtle`'a daha yüksek kontrastlı ton |
| T08 | AuthLayout — giriş/kayıt paneli | `apps/web/src/components/layout/auth-layout.tsx:21` | T07 ile birebir aynı desen; oturum ekranının tek içerik paneli | koyu | **1.12:1** (A) | T07 ile aynı kök düzeltme |
| T09 | DropdownMenu / Select / DatePicker panelleri | `apps/web/src/components/ui/dropdown-menu.tsx:24`, `select.tsx:62`, `date-picker.tsx:120` | `border-natural-border-subtle` + `shadow-popover`; arkalarında karartma katmanı **yok**, tek ayraç bunlar | koyu | **1.11:1** (A) | T07 ile aynı kök düzeltme; ek olarak yükseltilmiş yüzeyler için ayrı bir zemin tonu |
| T10 | DropdownMenu / Select — klavye ve fare vurgusu | `apps/web/src/components/ui/dropdown-menu.tsx:40`, `select.tsx:81` | `data-[highlighted]:bg-natural-cream` | koyu | **1.07:1** (A) | `.dark`'ta `natural-cream`'e panelden ayrışan bir ton, ya da vurguya özel token. **Klavye erişilebilirliğini doğrudan etkiliyor** |
| T11 | Genel hover geri bildirimi | `apps/web/src/components/ui/button.tsx:20-21`, `data-table.tsx:190`, `date-picker.tsx:43/48/58`, `dialog.tsx:42`, `sheet.tsx:48` | `hover:bg-natural-cream` — ikincil/hayalet buton, tablo satırı, takvim günü, kapatma düğmesi | ikisi | kart üstünde **1.06:1** (açık) / **1.07:1** (koyu); sayfa üstünde **1.00:1** (açık) / **1.20:1** (koyu) (A) | Hover için ayrı bir token. Açık temada da fark yok (1.00:1 = tamamen aynı renk) — bu bulgu tek başına her iki temayı da ilgilendiriyor |
| T12 | Input / Textarea / Select / Checkbox / RadioGroup / DatePicker kenarlığı | `apps/web/src/components/ui/input.tsx:15`, `textarea.tsx:15`, `select.tsx:23`, `checkbox.tsx:17`, `radio-group.tsx:23`, `date-picker.tsx:105` | `border-natural-border` (hatasız durum) | koyu | **1.20:1** (A) | `.dark`'ta `natural-border`'a `surface-raised`'dan belirgin ayrışan ton |
| T13 | Switch — kapalı durum | `apps/web/src/components/ui/switch.tsx:34` (topuz) + `:8` (ray) | Topuz `bg-natural-surface-raised`, kapalı ray `bg-natural-border`; gölge de görünmüyor | koyu | **1.20:1** (A) | T12 ile aynı kök düzeltme; ya da topuza ince kenarlık. Açık durumda ray `natural-sage` olduğu için sorun yok |
| T14 | Skeleton — yükleniyor iskeletleri | `apps/web/src/components/ui/skeleton.tsx:12` | `bg-natural-border-subtle` | koyu | **1.11:1** (A) | Skeleton'a `.dark`'ta ayrı, belirgin bir zemin. Zorunlu dört durumdan biri (yükleniyor) koyu temada iletilmiyor |
| T15 | DataTable — sütun başlığı satırı | `apps/web/src/components/ui/data-table.tsx:126` | `<thead className="bg-natural-cream">` | koyu | **1.07:1** (A) | T10 ile aynı kök düzeltme. Satır 128'deki alt kenarlık kısmen telafi ediyor, tamamen kaybolmuyor |
| T16 | Tabs — aktif sekme | `apps/web/src/components/ui/tabs.tsx:17` (liste zemini) + `:34` (aktif sekme) | Aktif sekmenin "yüzeye çıkma" etkisi `natural-cream` ↔ `natural-surface-raised` farkına dayanıyor | koyu | **1.07:1** (A) | T10 ile aynı kök düzeltme. Aktif sekme ayırt ediciliği yalnız metin rengine kalıyor |
| T17 | Kenar çubuğu — pasif menü öğeleri | `apps/web/src/components/layout/sidebar.tsx:74` (portal /80), `:76` (kategori /70), `:124` (ikon /60), `:147` (kategori başlığı /50) | `text-sidebar-foreground/80…/50` — saydam beyaz, parlak yeşil zemin üstünde | **açık** | /80 **2.68:1** · /70 **2.39:1** · /60 **2.10:1** (A) · /50 **1.87:1** (M) | Açık temada opaklık kademeleri çok agresif. Canlı İlkadım klonundan geliyor (`app.css:115-122`), o yüzden marka kararı olabilir — ama sayısal olarak okunmuyor. Karar kullanıcıya ait |
| T18 | Evrak özeti — ilerleme çubuğu | `apps/web/src/features/documents/components/evrak-ozet.tsx:50` | `bg-gradient-to-r from-natural-gold to-natural-sage`, ray `bg-natural-border-subtle` (satır 48) | **açık** | gold ucu **1.92:1**, sage ucu **2.71:1** (A) | Açık temada dolgu ile ray birbirinden ayrışmıyor — "yüzde kaç dolu" görsel olarak okunmuyor. Koyu temada sorun yok (8.10:1 / 7.74:1) |
| T19 | Dialog ve Sheet — arka plan karartması | `apps/web/src/components/ui/dialog.tsx:27`, `sheet.tsx:38` | `bg-natural-text/40` — `natural-text` koyu temada **açık** bir renge (`#C6D2CA`) dönüyor | koyu | Karartma yerine **açma**: bindirme kompoziti sayfadan **2.89:1 daha açık** (A) | Karartma tema-bağımsız olmalı. `natural-text` bir **metin** token'ıdır; overlay için sabit bir koyu değer ya da yeni bir `overlay` token'ı gerekir |
| T20 | Sağlık tablosu — sorunlu çocuk satır vurgusu | `apps/web/src/features/health/components/saglik-tablosu.tsx:251` | `bg-semantic-warning-bg/30` | koyu | Kompozit `#5C6056` — komşu satırlardan **2.57:1** açık, beklenmedik zeytin tonu (A) | Koyu tema için ayrı vurgu tonu/opaklık |
| T21 | Yazdırma — `data-print-area` taşımayan tüm sayfalar | `apps/web/src/styles/print.css:25` | `body { background: white }` var, **metin rengi zorlanmıyor**; `.dark` sınıfı yazdırma sırasında DOM'da kalıyor | koyu | Gövde metni **1.56:1**, başlıklar **1.15:1** beyaz kağıtta (M) | `@media print` içine `body`/tüm içerik için `color: black` kuralı; ya da yazdırma öncesi `.dark` sınıfını geçici kaldırma. Ayrıntı §5 |
| T22 | Sağlık ve personel formu hata bandı | `apps/web/src/features/children/components/health-card.tsx:225`, `apps/web/src/features/staff-members/components/personel-form.tsx:87` ve `:174` | `bg-semantic-danger-bg` — bu token `@theme`'de **hiç tanımlı değil** | ikisi | Zemin uygulanmıyor (Tailwind tanımsız token için sınıf üretmez) | `app.css`'e `--color-semantic-danger-bg` eklensin (açık ~`#FDECEA`, koyu karşılığıyla), ya da bu üç yer mevcut `bg-semantic-danger/10` desenine geçsin |

### 2.2 ZAYIF — kontrast 3:1 ile 4.5:1 arasında (12 bulgu)

| # | Bileşen | Dosya:satır | Sorunlu unsur | Hangi temada | Kontrast (Ölçü) | Önerilen düzeltme |
|---|---|---|---|---|---|---|
| T23 | FormField — doğrulama hata mesajı | `apps/web/src/components/ui/form-field.tsx:79` | `text-caption text-semantic-danger` doğrudan yüzey zemininde | koyu | **3.33:1** (M, eşik 4.5:1) | `.dark`'a `semantic-danger` için açık kırmızı (Tailwind red-400 / rose-300 kalıbı). **İşlevsel etki yüksek** — kullanıcı neyi yanlış doldurduğunu göremeyebilir |
| T24 | Badge — `tone="danger"` | `apps/web/src/components/ui/badge.tsx:14` | `bg-semantic-danger/10 text-semantic-danger` | koyu | **3.15:1** (M) | T23 ile aynı kök düzeltme |
| T25 | Yoklama düğmesi — "Gelmedi" seçili | `apps/web/src/components/ui/attendance-toggle.tsx:24` | `bg-semantic-danger/10 text-semantic-danger` | koyu | **3.15:1** (M) | T23 ile aynı kök düzeltme. Öğretmenin yoklama alırken en sık gördüğü iki durumdan biri |
| T26 | Toast — hata bildirimi | `apps/web/src/components/ui/toast.tsx:39` | `!bg-semantic-danger/10 !text-semantic-danger` | koyu | **3.15:1** (M) | T23 ile aynı kök düzeltme. Ek not: aynı öğeye hem temel `toast` sınıfı hem `error` sınıfı `!important` ile zemin veriyor; hangisinin kazandığı derleme sırasına bağlı — dosyanın kendi yorumu (satır 13-19) bu belirsizliği zaten kaydetmiş |
| T27 | Button — `variant="danger"` | `apps/web/src/components/ui/button.tsx:22` | `bg-semantic-danger text-natural-surface-raised` — etiket rengi için **yüzey** token'ı kullanılmış | koyu | **3.33:1** (M) | Buton etiketleri için `natural-on-accent` gibi "her zaman açık" bir ön plan token'ı. Aynı hata `primary` varyantta da var (satır 18) ama orada `natural-sage`'in koyu değeri parlak olduğu için **tesadüfen** 8.62:1 çıkıyor — kırılgan. ~15 silme akışını etkiliyor |
| T28 | Kenar çubuğu okunmamış mesaj sayacı | `apps/web/src/components/layout/sidebar-badge.tsx:12` | `bg-semantic-danger text-natural-surface-raised` — T27 ile aynı hata | koyu | **3.32:1** (M) | T27 ile aynı kök düzeltme. Açık temada 4.98:1 ile geçiyor; koyu temada metin **koyulaşıp** zemin sabit kaldığı için ters dönüyor |
| T29 | Stat — `tone="danger"` | `apps/web/src/components/ui/stat.tsx:15` | `text-semantic-danger` kart zemininde | koyu | **3.33:1** (B, eşik 3:1 — sınırda geçiyor) | T23 ile aynı kök düzeltme; büyük metin olduğu için T01 kadar acil değil |
| T30 | Finans grafiği — gider çizgisi | `apps/web/src/features/finance/components/finans-grafikler.tsx:66` (kullanım 161) | `stroke` = `--color-semantic-danger` | koyu | **3.33:1** (A, eşik 3:1 — sınırda geçiyor) | T23 ile aynı kök düzeltme; ince çizgi + degrade dolgu olduğu için gözle doğrulanmalı |
| T31 | Form alanı hata kenarlıkları | `apps/web/src/components/ui/input.tsx:14` (+ `textarea`, `select`, `checkbox`, `switch`, `radio-group`, `date-picker` aynı desen) | `border-semantic-danger` | koyu | **3.32:1** (A, sınırda) | T23 ile aynı kök düzeltme |
| T32 | Badge `tone="warning"` ve deneme süresi şeridi | `apps/web/src/components/ui/badge.tsx:13`, `apps/web/src/components/layout/app-shell.tsx:59` | `bg-semantic-warning-bg text-semantic-warning` | **ikisi** | **3.46:1** (M) — açık temada da eşik altında | Uyarı turuncusu kendi zemininde zaten yetersiz. `semantic-warning` koyulaştırılmalı ya da zemini açılmalı — **bu, tema değil kontrast bulgusudur** |
| T33 | ClassBadge — sınıf 2 | `apps/web/src/components/ui/class-badge.tsx:14` | `bg-class-2/10 text-class-2` | ikisi | açık **4.39:1**, koyu **3.04:1** (M) | T05 ile aynı kök düzeltme. Açık temada da eşiğin hemen altında |
| T34 | Label — zorunlu alan yıldızı | `apps/web/src/components/ui/label.tsx:21` | `text-semantic-danger` | koyu | **3.32:1** (M) | T23 ile aynı kök düzeltme. `aria-hidden` ve yanında ekran okuyucu için "(zorunlu)" metni var — erişilebilirlik etkisi düşük, öncelik düşük |

### 2.3 KOZMETİK — kontrast sorunu değil, tema tutarsızlığı veya davranış (7 bulgu)

| # | Bileşen | Dosya:satır | Sorunlu unsur | Hangi temada | Kontrast (Ölçü) | Önerilen düzeltme |
|---|---|---|---|---|---|---|
| T35 | Badge `success`/`info`/`neutral` + Toast `success`/`info` | `apps/web/src/components/ui/badge.tsx:12,15,16`, `toast.tsx:38,40` | Metin ve zemin **birlikte** sabit kaldığı için kendi içinde okunaklı (success 9.56:1, info 5.03:1, neutral 6.87:1) ama koyu arayüzde açık renkli yama olarak duruyor | koyu | kendi içinde geçiyor | `.dark`'a bu ailelerin koyu karşılıkları. Okunabilirlik değil, görsel tutarlılık bulgusu |
| T36 | Toaster — sonner tema bağlantısı | `apps/web/src/components/ui/toast.tsx:26` | `<SonnerToaster>` bileşenine `theme` prop'u hiç verilmiyor; sonner varsayılanı `light` | koyu | — | `theme={koyu ? 'dark' : 'light'}` geçirilmeli. Bizim sınıf override'larımız yalnız zemin/kenarlık/metni kapsıyor; sonner'ın **kendi** kapatma düğmesi ve açıklama opaklığı `[data-sonner-theme='dark']` seçicisine bağlı ve hiç devreye girmiyor |
| T37 | Finans grafikleri — tema değişimine tepki | `apps/web/src/features/finance/components/finans-grafikler.tsx:41` | Renkler `getComputedStyle` ile **yalnız render anında** okunuyor; bileşen tema durumuna abone değil (`use-theme.ts` paylaşımlı bir bağlam değil, her çağıran kendi yerel durumunu tutar) | ikisi | — | Kullanıcı grafik sayfasındayken temayı değiştirirse grafik eski renklerde kalır, sayfa yeniden yüklenene kadar. `useTheme()` veya `.dark` sınıfını izleyen bir gözlemci bileşene bağlanmalı |
| T38 | Kenar çubuğu ve tema anahtarı — odak halkası | `apps/web/src/components/layout/sidebar.tsx` (dosya genelinde hiç yok), `theme-toggle.tsx:11` | `focus-visible:outline-*` sınıfı **hiç yok**; `components/ui/` altındaki 13 bileşen tutarlı olarak `focus-visible:outline-2 outline-offset-2 outline-natural-accent` kullanıyor | ikisi | tarayıcı varsayılanı — ölçülemedi | Aynı deseni kenar çubuğu bağlantılarına ve tema anahtarına da uygula. `outline-none` yazılmadığı için halka muhtemelen görünür, ama rengi tarayıcıya bağlı ve kenar çubuğu zemininde doğrulanmadı |
| T39 | Yazdır önizleme kartı — halka boşluğu | `apps/web/src/features/announcements/components/yazdir-onizleme.tsx:60` | `ring-offset-4` var, rengi belirtilmemiş; Tailwind varsayılanı sabit beyaz ve `--tw-ring-offset-color` hiçbir yerde override edilmiyor | koyu | — | `ring-offset-natural-surface` eklenmeli. Koyu temada halka ile kart arasında beyaz bir hale kalıyor |
| T40 | Sheet — yazdırmada gizlenmiyor | `apps/web/src/components/ui/sheet.tsx:38` | `dialog.tsx:27`'nin aksine `print:hidden` yok; `print.css` yalnız `button` ve `[data-print-hidden]` seçicilerini gizliyor | ikisi | — | `dialog.tsx` ile paralel şekilde `print:hidden` eklenmeli. Açık bir mobil menü yazdırmada kağıda basılabilir |
| T41 | Mobil tarayıcı çubuğu rengi | `apps/web/index.html:8` | `<meta name="theme-color" content="#12A150" />` sabit; tema değişince güncellenmiyor | koyu | — | `theme-init.js` (zaten tema tercihini okuyan dosya) `theme-color` meta etiketini de güncelleyebilir |

**Ek not — favicon:** `apps/web/public` altında hiç ikon dosyası yok, `index.html`'de `<link rel="icon">` etiketi yok. Bu bir tema hatası değil (tarayıcı varsayılan ikonu gösteriyor), ama marka ikonu eklenirse hem açık hem koyu sekme çubuğunda okunur olacak şekilde planlanmalı. Bu denetimin kapsamı dışında, ayrı bir görev.

---

## 3. Desen bazlı kapsama

Görev kartının 15 deseninin her biri tarandı. "Temiz" satırlar da bilerek listede — neyin **kontrol edildiğini** göstermek, neyin bulunduğu kadar önemli.

| # | Desen | Sonuç |
|---|---|---|
| 1 | Sabit renk sınıfları (`text-white`, `bg-gray-900` vb.) | ✅ **Temiz.** `design-guard.test.ts` bunları zaten yasaklıyor ve tüm testler geçiyor. Guard'ın kapsamadığı boşluklar da (`text-white`, `text-black`, `from-`/`via-`/`to-` degradeleri, `ring-white`, `divide-`, `outline-`, `caret-`) elle tarandı — ihlal yok |
| 2 | Satır içi stiller (`style={{ color: … }}`) | ✅ **Temiz.** Renk taşıyan satır içi stil bulunamadı; bulunan tek `style` kullanımı `evrak-ozet.tsx:51`'de `width` yüzdesi (renk değil) |
| 3 | CSS dosyalarındaki hex/rgb sabitleri | ⚠️ İki dosya var: `app.css` (token tanımlarının kendisi — doğru yer) ve `print.css`. Bulgu: gölge token'ları sabit `rgb(22 36 28 / …)` ve koyu tema karşılığı yok (T07/T09'un bir parçası) |
| 4 | SVG `fill`/`stroke` sabitleri | ✅ **Neredeyse temiz.** Tüm ikonlar `lucide-react` (otomatik `currentColor`). Tek bulgu T06 — elle yazılmış SVG değil, yanlış token seçimi |
| 5 | `<img>` logo/ikon/illüstrasyon | ⚠️ Repoda hiç görsel dosya yok. Tek `<img>` kullanımı organizasyonun **yüklediği** logo (`sidebar.tsx:284`, ayrıca duyuru ve resmî yazı antet önizlemelerinde). Yükleme akışında (`settings/api.ts:85` — png/jpeg/webp) zemin veya şeffaflık kısıtı yok; şeffaf zeminli koyu grafikli bir logo koyu temadaki koyu zeminlerde kaybolabilir. Yazdırma çıktısı `print.css:36-41` ile ayrıca korunuyor, sorun yalnız ekran önizlemesinde. §6/11'de gözle bakılacak |
| 6 | Grafik/chart renk paleti | ⛔ **Bulgu var** — T04, T30, T37. Recharts kullanımı doğru kurulmuş (renkler CSS değişkeninden okunuyor, `contentStyle` yerine sınıf tabanlı tooltip), ama okuduğu token'ların koyu karşılığı yok ve tema değişimine tepki vermiyor |
| 7 | Placeholder metin rengi | ✅ **Temiz.** Elle doğrulandı — placeholder'a sabit renk verilmemiş, tarayıcı varsayılanı metin renginden türetiyor |
| 8 | Disabled durum rengi | ⚠️ Tüm primitifler tek desen kullanıyor: `disabled:opacity-50`. WCAG devre dışı bileşenleri kontrast şartından **muaf tutar**, o yüzden bulgu sayılmadı. Yine de birincil buton (zaten 3.37:1) %50 opaklıkla açık temada **1.70:1**'e düşüyor — istenirse opaklık 0.5→0.6 gözden geçirilebilir |
| 9 | Odak halkası görünürlüğü | ⚠️ `components/ui/` genelinde tutarlı ve **geçiyor** (açık 3.56:1, koyu 7.30:1). Bulgu yalnız kapsamda: kenar çubuğu ve tema anahtarında halka sınıfı hiç yok (T38) |
| 10 | Gölge | ⛔ **Bulgu var** — üç gölge token'ı da sabit koyu renk, koyu temada algılanmıyor. Tek başına kozmetik olurdu; T07/T09'da kenarlık ve zemin farkı da çöktüğü için ağırlaşıyor |
| 11 | Overlay/backdrop opaklığı | ⛔ **Bulgu var** — T19. Koyu temada karartma etkisi tersine dönüyor |
| 12 | Yazdırma stilleri | ⛔ **Bulgu var** — T21 (metin rengi zorlanmıyor) ve T40 (Sheet gizlenmiyor). Ayrıntı §5 |
| 13 | Durum renkleri kontrastı | ⛔ **En yoğun bulgu grubu** — T01–T04, T23–T34. Kök neden §4/A |
| 14 | Tablo zebra satırları, sticky header | ⚠️ Zebra satır **yok** (yalnız hover), sticky header **yok** — kod tabanında "sticky" hiç geçmiyor. Yani bozacak sabit renk de yok. Tek bulgu T15 (başlık satırı zemini). Sticky header'ın olmaması bir tema hatası değil, ürün eksikliği olarak not düşülüyor |
| 15 | Toast/bildirim, tooltip, dropdown, modal arka planları | ⛔ **Bulgu var** — T09, T10, T19, T26, T35, T36. Radix panellerinin zeminleri doğru token'lı; sorun token'ların koyu değerlerinde |

---

## 4. Kök nedenler

41 bulgunun 36'sı beş kök nedene bağlı. Kök neden düzeltilirse bağlı bulgular topluca kapanır.

**A · `semantic-*` ailesinin koyu tema karşılığı yok** → T01, T02, T03, T04, T20, T22, T23, T24, T25, T26, T29, T30, T31, T32, T34, T35 (**16 bulgu**)

`app.css:41-46`'daki 12 durum token'ının hiçbiri `.dark` bloğunda yeniden tanımlanmamış. `accent-*` ailesi v1.1 G12'de bu işlemden geçmiş, `semantic-*` geçmemiş; üstelik "bilerek bırakıldı" diyen bir yorum da yok (`natural-on-accent`'te böyle bir yorum var — desen biliniyor, burada uygulanmamış). Otomatik kontrast kapısı da (`kontrast.test.ts`) yalnız `accent-*` ailesini test ettiği için bu boşluk sessiz kalmış.

**B · `class-1..6` ailesinin koyu tema karşılığı yok** → T05, T33 (**2 bulgu, 6 renk**)

Aynı hikâye. Bu renkler beyaz zemin için ayarlanmış — `/dev/showcase` yorumları class-1'in beyazda 5.47:1 verdiğini kaydediyor (hesabım da 5.47:1). `%10` opaklıklı zemin deseni koyu temada zemini koyu bıraktığı için metin sönüyor.

**C · Koyu temada yüzey tonları birbirine çok yakın** → T07, T08, T09, T10, T11, T12, T13, T14, T15, T16 (**10 bulgu**)

Koyu paletteki beş yüzey/ayraç token'ı 14 birimlik bir aralığa sıkışmış: `surface #0E1512` → `surface-raised #16211B` → `cream #1B2721` → `border-subtle #1E2A24` → `border #22302A`. Aralarındaki en yüksek kontrast 1.20:1. Açık temada aynı sıkışıklık var (kart/sayfa 1.06:1) ama orada **gölge işe yarıyor** — koyu gölge açık zeminde görünür. Koyu temada gölge de aynı koyulukta olduğu için kayboluyor ve geriye hiç ayraç kalmıyor.

**D · Yüzey token'ı ön plan (metin) rengi olarak kullanılmış** → T06, T27, T28 (**3 bulgu**)

`text-natural-surface-raised` ve `text-sidebar` yazıldığında niyet "beyaz metin". Ama bunlar **zemin** token'ı; koyu temada karartılıyorlar. Zeminleri (`semantic-danger`, kart yüzeyi) karartılmadığı için çift ters dönüyor. `natural-on-accent` token'ı tam bu iş için var ve `app.css:81-87`'de gerekçesi yazılı — ama bu üç yerde kullanılmamış.

**E · Tema-bağımlı token, tema-bağımsız olması gereken yerde** → T19 (**1 bulgu, 2 dosya**)

`bg-natural-text/40` ile yapılan karartma. `natural-text` tanımı gereği temayla ters yönde hareket eder (açıkta koyu, koyuda açık) — karartma katmanının ihtiyacı olan tam tersi: her iki temada da koyu kalması.

**Kök nedene bağlanmayan 5 bulgu:** T17 (kenar çubuğu opaklık kademeleri, açık tema), T18 (ilerleme çubuğu, açık tema), T21 (yazdırma), T36–T41 (sonner tema prop'u, grafik reaktivitesi, odak halkası kapsamı, halka boşluğu, Sheet yazdırma, meta renk).

---

## 5. Yazdırma stilleri

Görev kartı bunu ayrıca istediği için kendi bölümü var.

**Mevcut durum.** `print.css` üç şey yapıyor: sayfa boyutunu A4 + 15 mm kenar boşluğuna sabitliyor, `[data-print-hidden]` ve tüm `<button>` öğelerini gizliyor, `body` zeminini beyaza çekiyor. Ayrıca `[data-print-area]` işaretli öğelerde zemini beyaz, metni **siyah** ve gölgeyi kapalı yapıyor.

**Sorun.** `body`'nin metin rengi hiçbir yerde zorlanmıyor ve yazdırma sırasında `<html>` üzerindeki `.dark` sınıfı **kalkmıyor** — yalnız yazdırma medya sorgusu devreye giriyor. Yani koyu temadaki bir kullanıcı `data-print-area` taşımayan bir sayfayı Ctrl+P ile yazdırırsa: zemin beyaza döner, metin koyu temanın açık grisinde kalır. Gövde metni beyaz kağıtta **1.56:1**, başlıklar **1.15:1** — kağıt neredeyse boş çıkar.

**Kapsam.** `data-print-area` işareti yalnız 8 dosyada var: `yazdir-onizleme.tsx`, `evrak-ozet.tsx`, `tebligat-modal.tsx`, `saglik-istatistik.tsx`, `saglik-tablosu.tsx`, `belge-govde.tsx`, `resmi-yazi-modal.tsx`, `hatirlatma-taslak.tsx`. Bu sekizi **korunuyor**. Geri kalan tüm rotalar (genel durum, listeler, detay sayfaları, raporlar) korumasız.

**Öneri.** `@media print` bloğuna, `[data-print-area]` kuralına ek olarak `body` ve altındaki tüm öğeler için genel bir `color: black` kuralı; ya da yazdırma öncesi (`beforeprint` olayı) `.dark` sınıfını geçici kaldırıp `afterprint`'te geri koyma. İkincisi bütün renkleri birden düzelttiği için daha temiz, ama JavaScript'e bağımlı.

**İkinci yazdırma bulgusu.** `gelisim-karti.tsx:51` kendi yazdırma penceresini açıp `<style>@page{size:A4 portrait;margin:15mm}</style>` yazıyor — `print.css`'ten bağımsız, ayrı bir yol. Yeni pencerede `.dark` sınıfı olmadığından bu akış tesadüfen güvende, ama iki ayrı yazdırma mekanizması olması ileride tutarsızlık kaynağı olabilir. Bu denetimin kapsamı dışında, not olarak bırakılıyor.

---

## 6. Ekran görüntüsü gereken yerler

Statik analizle kesin karar veremediğim, iki temada da gözle bakılması gereken ekranlar. Her maddede **neye bakılacağı** yazılı.

### Koyu temada

1. **`/dev/showcase`** — En verimli tek ekran. Card, DropdownMenu, Select, Dialog, Badge, ClassBadge, Switch, Skeleton aynı sayfada. §2.1'deki yüzey/ayraç bulgularının (T07, T09, T10, T12, T13, T14, T16) toplu görsel teyidi.
2. **`/dashboard`** — Stat kartları `tone="success"` ile: 1.54:1 hesabı gerçekten "görünmez" mi (T01)? Aynı ekranda durum rozetleri, gecikmiş abonelik şeridi ve uyarılar bir arada — parlak yama etkisi (T35) burada değerlendirilebilir.
3. **`/finance/analytics`** — Gelir çizgisi (1.54:1) ve gider çizgisi (3.33:1). Degrade dolgu ve 3 piksel çizgi kalınlığı hesabı yumuşatıyor mu (T04, T30)? Stat kartları da bu ekranda.
4. **`/finance/analytics` üzerindeyken kenar çubuğundan temayı değiştir** — Grafik renkleri anında güncelleniyor mu, yoksa eski temada mı kalıyor (T37)? Yalnız canlı etkileşimle görülür.
5. **Bir kart üstünde açılan açılır menü veya seçim listesi** — Panel, altındaki karttan ayrışıyor mu (T09, 1.11:1)? Sonra **klavyeyle ok tuşlarıyla gezin** — hangi satırın seçili olduğu görünüyor mu (T10, 1.07:1)?
6. **Herhangi bir form, ör. `/children/new`** — Bir alanı boş bırakıp gönder. Hata mesajı (T23) ve hata kenarlığı (T31) okunuyor mu?
7. **Bir silme onayı, ör. `/children/:id` "Kaydı Sil"** — İki şey birden: karartma katmanı gerçekten karartıyor mu yoksa sayfayı açıyor mu (T19), ve kırmızı butonun etiketi okunuyor mu (T27)?
8. **Ayarlar > herhangi bir anahtar (Switch) listesi** — Kapalı durumda topuzun nerede olduğu anlaşılıyor mu (T13)?
9. **`/children` veya `/classes`** — Sınıf rozetleri okunuyor mu (T05, 2.23–2.77:1)?
10. **`/dashboard` veya `/attendance`** — `tone="danger"` rozeti soluk mu (T24)?
11. **Kenar çubuğu, logosu yüklenmemiş bir okulda** — Okul ikonu görünüyor mu (T06, 1.22:1)?
12. **`/settings/organization`'da logo yükledikten sonra: kenar çubuğu + duyuru "İncele" sekmesi + resmî yazı önizlemesi** — Şeffaf zeminli koyu bir logo bu üç koyu zeminde kayboluyor mu (§3/5)?
13. **`/children` veya `/health`** — Sağlık sorunu olan çocuğun satır vurgusu nasıl bir renk üretiyor (T20, hesap zeytin tonu diyor)?
14. **Herhangi bir ekran, `toast.success` veya `toast.info` tetikle** — Bildirim açık yeşil/mavi mi çıkıyor (T35)? Kapatma düğmesi (X) görünüyor mu (T36)? Ayrıca bir hata bildirimi tetikleyip zeminin hangi kuralı kazandığını gör (T26).
15. **Deneme süresi bitmeye yakın bir yönetici hesabı** — Üst şerit parlak krem olarak mı kalıyor (T32)?
16. **`/staff` veya bir sağlık formunda hata bandını tetikle** — `bg-semantic-danger-bg` gerçekten zemin uygulamıyor mu, yoksa Tailwind bir şey mi üretiyor (T22)?
17. **Kart yoğun herhangi bir ekran** — Kartlar sayfadan ayrışıyor mu (T07, 1.12:1)? Gölge var mı?
18. **`/announcements` > bir duyuru > "İncele" > "Pano" sekmesi** — Kartın çevresinde beyaz hale var mı (T39)?
19. **Herhangi bir sayfa, Ctrl+P yazdırma önizlemesi** — Kağıt boş mu çıkıyor (T21)? Bir de mobil menü açıkken deneyin (T40).

### Açık temada

20. **Kenar çubuğu, herhangi bir ekran** — Pasif menü öğeleri ve kategori başlıkları okunuyor mu (T17, 1.87–2.68:1)? Bu, canlı İlkadım'dan gelen bir marka kararı olabilir; sizin bakmanız gerekiyor.
21. **`/documents` evrak özeti** — İlerleme çubuğunun dolu kısmı boş kısmından ayrılıyor mu (T18, 1.92:1)?

### Her iki temada

22. **Kenar çubuğu ve tema anahtarında Tab tuşuyla gezin** — Odak halkası görünüyor mu, hangi renkte (T38)?
23. **Herhangi bir liste veya ikincil butonun üzerine gelin** — Hover geri bildirimi fark ediliyor mu (T11)? Açık temada hesap 1.00:1 diyor, yani hiç fark yok.

---

## 7. Bilinçli kararlar ve elenen adaylar

Bu maddeler tarama sırasında bulgu adayı olarak çıktı ama **düzeltme önerisi değiller**. Ya kodda gerekçesi yazılı bir karar, ya da denetim kapsamı dışında.

| Konu | Ölçüm | Neden bulgu sayılmadı |
|---|---|---|
| Birincil buton — beyaz etiket / marka yeşili | açık **3.37:1** | `button.tsx:8-10` yorumu: "V3 marka kimliği bilinçli korunur (15px/600 etiket); AA-sıkı akan metin bağlantıları `natural-accent` kullanır." `app.css:3-6` da AA düzeltmesinin kullanıcı kararıyla geri alındığını kaydediyor (§19). Kayıt amaçlı listeleniyor |
| Kenar çubuğu — beyaz metin / marka yeşili | açık **3.37:1** | Aynı marka kararı. Koyu temada 17.53:1 |
| `natural-sage` / `natural-accent` metin, açık tema | **3.18–3.77:1** | Aynı marka kararı zinciri. `natural-accent` bağlantı metni için tercih edilmiş ve sage'den daha iyi (3.56–3.77:1), ama yine 4.5:1 altında. Büyük sayı olarak kullanıldığında (`evrak-ozet.tsx:44`, 30px kalın) 3:1 büyük metin eşiğini **geçiyor** |
| Degrade banner üstü beyaz metin | tema-bağımsız | `natural-on-accent` token'ı, `app.css:81-87`'de gerekçesi yazılı: banner zemini her iki temada aynı degrade, bu yüzden override edilmiyor. **Doğru tasarlanmış** |
| Devre dışı (disabled) durumlar | birincil buton açık **1.70:1** | WCAG devre dışı bileşenleri kontrast şartından muaf tutar. §3/8'de not düşüldü |
| `/dev/showcase` içindeki ham hex değerleri | — | `design-guard.test.ts` izin listesinde: token tablosu hex'leri **metin olarak** gösteriyor, stil olarak kullanmıyor. Ayrıca yalnız geliştirme derlemesinde var |
| `natural-sage-light`, `natural-sage-deep`, `natural-sage-warm-hover` | koyu **2.23–3.57:1**, açık **2.00:1** | Token'ların koyu karşılığı yok ama **kodda hiç kullanılmıyorlar** (yalnız `app.css` tanımı ve showcase token dökümü). Risk teorik; §1.2 tablosunda kayıtlı |
| `react-day-picker` kendi stilleri | — | Kütüphanenin CSS'i import **edilmemiş**, sınıflar tamamen token'lı (`date-picker.tsx:37-63`). Temiz |
| Recharts tooltip | — | `contentStyle` kullanılmıyor; özel `GrafikTooltip` bileşeni token'lı sınıflarla yazılmış. Temiz |
| Radix Select/Dropdown portal zeminleri | — | Tamamen token'lı. Bulgular token değerlerinde (T09/T10), bileşen kodunda değil |

---

## Yöntem notları

- Tarama altı bağımsız ajanla yapıldı (sabit renk sınıfları · satır içi stiller ve grafik paleti · UI primitifleri · görsel varlıklar ve SVG · durum renkleri · CSS altyapısı ve yazdırma), her biri en fazla üçü eş zamanlı. Ardından üç bağımsız doğrulayıcı her bulguyu **çürütmeye çalışarak** denetledi: dosya açıldı, satır okundu, token'ın `.dark`'ta override edilip edilmediği `app.css`'ten teyit edildi, bileşenin gerçek zemini kod okunarak doğrulandı. Son olarak bir eksiklik kritiği, hiç bulgu üretmemiş desenleri tek tek elle tarayıp gerçekten temiz olduklarını doğruladı.
- **Kontrast oranları ajan tahmini değil.** Hepsi `apps/web/src/styles/app.css`'ten okunan gerçek token değerleri üzerinde, `kontrast.test.ts` ile birebir aynı WCAG bağıl parlaklık formülüyle hesaplandı. `bg-<token>/10` gibi opaklıklı desenler düz alfa karışımıyla zemine bileştirilip öyle ölçüldü.
- Ham tarama 58 bulgu üretti; eksiklik kritiği 3 ekledi. Aynı dosya:satır'ı farklı çerçevelerden anlatan mükerrer kayıtlar birleştirilince **41 tekil bulgu** kaldı. Birleştirilen çiftler: T27 (button.tsx:22 iki kez), T26 (toast.tsx:39 iki kez), T28 (sidebar-badge.tsx:12 iki kez), T23 (form-field.tsx:79 iki kez), T34 (label.tsx:21 iki kez), T05 (class-badge.tsx:13 üç kez), T04 (finans-grafikler gelir çizgisi iki kez), T32 (app-shell.tsx:59 iki kez), T01 (stat.tsx:13 üç kez), T37 (grafik reaktivitesi iki kez).
- Doğrulama sırasında yakalanan küçük hatalar rapora düzeltilmiş girdi: bazı bulgularda dosya yolu `apps/web/` öneki eksikti, biri `data-print-area` kullanan dosya sayısını 7 saymıştı (doğrusu 8), biri `text-semantic-danger` kullanım sayısını 60+ demişti (ham sayım 44 metin + 10 kenarlık = 54 satır).
- Ham ajan çıktıları ve kontrast hesaplama betiği oturum çalışma alanında; rapora yalnız doğrulanmış ve tekilleştirilmiş hali girdi.

## Kabul kriterleri

- [x] Her bulguda hangi temada sorun olduğu yazılı (§2, "Hangi temada" sütunu — açık / koyu / ikisi)
- [x] Kontrast oranları sayısal olarak verilmiş (§2, hesaplanmış değerler; ölçülemeyen davranışsal bulgularda "—" ve gerekçe)
- [x] Yazdırma stilleri de kontrol edilmiş (§5, ayrıca T21 ve T40)
- [x] Hiçbir kaynak dosya değişmedi (yalnız bu rapor eklendi)
