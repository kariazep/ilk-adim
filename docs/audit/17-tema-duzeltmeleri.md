# G17 · Tema Düzeltmeleri — Kapanış Raporu

- **Tarih:** 2026-08-11 · **Dal:** `feat/g17-tema-duzeltmeleri` (g16 üstüne) · **Görev kartı:** docs/gorev-kartlari/G17-tema-duzeltmeleri.md
- **Kaynak denetim:** docs/audit/05-tema-denetimi.md (41 bulgu: OKUNAMAZ 22 · ZAYIF 12 · KOZMETİK 7)
- **Commit'ler:** `522c097` (faz 1, OKUNAMAZ) · `6387095` (faz 2, ZAYIF) · `5aa1535` (faz 3, KOZMETİK)
- **Süreç:** kartın istediği gibi her önem seviyesi ayrı fazda işlendi, faz aralarında kullanıcı onayı alındı.

## Özet

**41 bulgunun tamamı kapatıldı** — 39'u kod değişikliğiyle, 1'i kendiliğinden kapanmış bulundu (T06 — `text-sidebar` ikonu G13 logo değişikliğinde silinmişti), 1'inde öneri yöntemi işe yaramayınca alternatif uygulandı (T20, §4.3). Tüm kontrast oranları denetim raporuyla birebir aynı WCAG bağıl parlaklık formülüyle **hesaplandı**, tahmin edilmedi. Sonuçlar `kontrast.test.ts`'e **24 yeni otomatik kapı** olarak kilitlendi — denetimin işaret ettiği "accent test ediliyor, semantic/class edilmiyor" boşluğu kapandı.

Doğrulama: **2348/2348 test · build 573 ms · lint temiz.** `/dev/showcase` iki temada Playwright ile gezildi, ekran görüntüleri alındı. Oturum gerektiren uygulama-içi ekranların canlı duman testi 🔒 kullanıcıda (§7).

## 1. Token değişimleri (app.css)

### 1.1 Yeni token'lar (4)

| Token | Açık | Koyu | Neden |
|---|---|---|---|
| `natural-hover` | `#E8EFEA` | `#33413A` | T10/T11 — cream açık temada beyaza 1.04:1 ile hover hiç görünmüyordu; hover/vurgu artık kendi token'ında |
| `natural-overlay` | `#0A0F0C` | (override YOK — bilinçli) | T19 — eski `bg-natural-text/40` karartması koyu temada tersine dönüyordu (sayfayı 2.89:1 AÇIYORDU) |
| `semantic-danger-bg` | `#FEF1F0` | `#2C0A0A` | T22 — üç yerde kullanılıyordu ama `@theme`'de hiç tanımlı değildi; Tailwind sınıf üretmiyordu |
| `semantic-danger-solid` | `#D32F2F` | (override YOK — bilinçli) | T27/T28 — dolu kırmızı zemin/metin ayrımı (§4.1) |

### 1.2 Açık tema değer değişimleri (2)

| Token | Eski | Yeni | Ölçüm |
|---|---|---|---|
| `semantic-warning` | `#E65100` | `#BF360C` | kendi zemininde 3.46 → **5.11:1**, beyazda 5.60:1 (T32 — iki temada eşik altıydı) |
| `class-2` | `#B45309` | `#92400E` | %10 kompozitte 4.39 → **6.08:1** (T33) |

### 1.3 Koyu tema override eklemeleri/değişimleri

Yüzey merdiveni (kök neden C — beş token 14 birimlik aralığa sıkışmıştı, en yüksek kontrast 1.20:1):

| Token | Eski | Yeni | Karta karşı |
|---|---|---|---|
| `natural-surface-raised` | `#16211B` | `#1D2822` | sayfaya 1.22:1 |
| `natural-cream` | `#1B2721` | `#2A362E` | 1.21:1 |
| `natural-border-subtle` | `#1E2A24` | `#44554B` | 1.92:1 |
| `natural-border` | `#22302A` | `#5E7467` | **3.02:1** (WCAG 3:1 arayüz eşiği — form kenarlıkları, Switch rayı, Skeleton) |
| `natural-beige` | `#16211B` | `#1D2822` | raised'ı izler |
| gölgeler (3 token) | yeşilimsi alfa | siyah yüksek alfa | koyu zeminde artık algılanıyor |

Semantic + class aileleri (kök neden A/B — hiç koyu karşılıkları yoktu):

| Token | Koyu değer | Ölçüm |
|---|---|---|
| `semantic-success` / `-bg` | `#4ADE80` / `#052E16` | kartta **8.74:1**, kendi zemininde 8.55:1 |
| `semantic-danger` | `#F87171` | kartta **5.51:1**, rozet /10 kompozitinde 4.80:1, danger-bg üstünde 6.57:1 |
| `semantic-warning` / `-bg` | `#FB923C` / `#451A03` | kartta **6.73:1**, kendi zemininde 6.62:1 |
| `semantic-info` / `-bg` / `-text` / `-border` | `#60A5FA` / `#172554` / `#93C5FD` / `#1D4ED8` | info kartta 5.99:1, info-text zemininde **8.15:1** |
| `semantic-neutral` / `-bg` | `#D1D5DB` / `#1F2937` | kendi zemininde **9.96:1** |
| `class-1..6` | Tailwind-300 tonları | %10 kompozitte **6.63–8.30:1** |
| `natural-hover` | `#33413A` | vurgu zemini; ayrıca vurguya accent halkası eklendi (§2, T10) |

## 2. Bileşen değişimleri

| Bulgu | Dosya | Değişiklik |
|---|---|---|
| T06 | — | Kendiliğinden kapalı: `text-sidebar` ikonu G13'te silinmiş, kodda geçmiyor |
| T09 | dropdown-menu, select, date-picker (panel) | Panel kenarlığı `border-subtle` → `border` (açıkta iki token aynı hex — görünüm değişmez; koyuda 3.02:1) |
| T10 | dropdown-menu, select (item) | Vurgu `bg-natural-hover` + **`natural-accent` odak halkası** (koyu 6.0:1, açık 3.77:1 — ölçülebilir kapanış) |
| T11 | button, data-table, date-picker, dialog, sheet | `hover:bg-natural-cream` → `hover:bg-natural-hover` |
| T14 | skeleton | Zemin `border-subtle` → `border` (koyuda 3.02:1) |
| T16 | tabs | Aktif sekmeye `shadow-card` (koyu gölge override'ıyla görünür) |
| T17 | sidebar | Pasif opaklıklar /80-/50 → /95-/90 (tümü ≥3.02:1; §4.2) |
| T18 | evrak-ozet | İlerleme dolgusuna `border-natural-text-muted` — raya **4.30:1** |
| T19 | dialog, sheet | Karartma `bg-natural-text/40` → `bg-natural-overlay/40` |
| T20 | saglik-tablosu | Satır vurgusu `warning-bg/30` → `warning/15` (§4.3) |
| T21 | print.css | `body` + tüm öğeler: beyaz zemin, siyah metin, gölge yok — tema ne olursa olsun |
| T27 | button | danger: `bg-semantic-danger-solid text-natural-on-accent` — 3.33 → **4.98:1** (§4.1) |
| T28 | sidebar-badge | Aynı geçiş — 3.32 → **4.98:1** |
| T36 | toast | `Toaster`'a `theme` prop'u (`useTheme`) — sonner'ın koyu tema stilleri artık devrede |
| T37 | finans-grafikler | `useTheme` aboneliği + `useMemo` — tema değişince grafik renkleri anında tazelenir |
| T38 | sidebar, theme-toggle | Odak halkası deseni; renk `sidebar-foreground` (açık yeşil zeminde accent görünmezdi) |
| T39 | yazdir-onizleme | `ring-offset-natural-surface` |
| T40 | sheet | Overlay + panel `print:hidden` |
| T41 | theme-init.js, theme.ts, index.html | `theme-color` meta iki aşamada güncellenir (ilk boyama sabit değerle, canlı değişim `--color-sidebar` token'ından) |

T01–T05, T07/T08, T12/T13, T15, T22–T26, T29–T35: yalnız token seviyesinde kapandı (§1), bileşen kodu değişmedi.

## 3. Kalıcı sigortalar (test)

`kontrast.test.ts` — 12 mevcut accent kapısına ek **24 yeni kapı**:

- success çifti (açık+koyu) + success kartta ≥4.5 (T01/T02 kilidi)
- danger: kartta, /10 kompozitinde, danger-bg üstünde ≥4.5; danger-solid × on-accent ≥4.5 **ve** `.dark`'ta override yasağı (T23–T31 kilidi)
- warning çifti açık+koyu ≥4.5, koyuda ayrıca kartta (T32 kilidi)
- class-1..6 × iki tema, %10 kompozit üstünde ≥4.5 (T05/T33 kilidi)
- info-text/info-bg + neutral/neutral-bg iki temada, info koyu kartta ≥4.5 (T35 kilidi)
- `natural-border` koyu kartta ≥3 (T12 kilidi)

`tokens.test.ts` yeni token varlıkları + override-yasağı kayıtları (overlay, danger-solid) ile güncellendi. `/dev/showcase` token tablosu tüm yeni/değişen değerleri kontrast kanıtlarıyla listeler.

## 4. Bilinçli kararlar ve sapmalar

### 4.1 danger-solid ayrımı (T27'nin tuzağı)

`semantic-danger` hem **metin** (form hataları, rozetler — 44+ kullanım) hem **dolu zemin** (danger butonu, nav sayacı — 2 kullanım) olarak kullanılıyordu. Koyu override (red-400) metinleri düzeltir ama dolu zemini açık kırmızıya çevirip beyaz etiketi 2.4:1'e düşürürdü. Çözüm: 2 dolu-zemin kullanımı yeni `semantic-danger-solid` token'ına taşındı (iki temada sabit, `natural-on-accent` etiketle 4.98:1); metin token'ı serbestçe override edildi.

### 4.2 Rapor önerisinden farklı yapılanlar

- **Button primary** (T27 notu "aynı hata primary'de de var, kırılgan"): **değiştirilmedi.** `text-natural-surface-raised` etiketi primary'de işlevsel — sage koyu temada açık yeşile döner, etiket de yüzeyle birlikte koyulaşır (8.62:1). Hep-beyaz `on-accent` koyu temayı bozardı (1.8:1). Gerekçe `button.tsx` yorumunda.
- **T17 sidebar** (rapor: "karar kullanıcıya ait"): opaklıklar yükseltilerek uygulandı. Tavan, tam beyazın 3.37:1'i — raporun §7'de "bilinçli marka kararı" saydığı değer. 4.5:1 bu zeminde matematiksel olarak ulaşılamaz; tüm kademeler ≥3.02:1'e (arayüz eşiği) çekildi. Kullanıcı isterse eski kademelere dönmek tek satır.
- **T38 halka rengi**: öneri `components/ui/` deseniydi (accent); sidebar'da accent yeşili yeşil zeminde görünmez (1.1:1) — renk `sidebar-foreground` seçildi.

### 4.3 T20 — önerilen yöntem işe yaramadı

Öneri "koyu tema için ayrı vurgu tonu" idi; `warning-bg`'ye amber-950 override'ı denendi, `/30` kompoziti kartla **1.01:1** çıktı (görünmez). Satır vurgusu bileşen tarafında `bg-semantic-warning/15`'e geçirildi: iki temada doğru yönde sıcak tint (koyu 1.30:1), asıl sinyal satırdaki Heart ikonu + rıza rozeti.

### 4.4 3:1'e ulaşamayan zemin-zemine çiftleri

Şu çiftler bilinçli olarak 3:1 altında bırakıldı — açık vurgu zemini ile üstünde AA metin aynı anda matematiksel olarak mümkün değil:

| Çift | Değer | Telafi eden ikincil ipucu |
|---|---|---|
| kart/sayfa (koyu) | 1.22:1 | 1.92:1 kenarlık + görünür siyah gölge |
| hover zemini | açık 1.19 · koyu 1.42 | geçici durum; imleç konumu belli |
| menü vurgu zemini | 1.42:1 | **3.77–6.0:1 accent halkası** (asıl kapanış) |
| thead / aktif sekme | 1.21:1 | kenarlık + gölge + metin rengi farkı |

WCAG 1.4.11 bitişik dekoratif yüzeyleri zorunlu tutmaz; işlevsel sınırların tamamı (form kenarlıkları, panel kenarlıkları, odak/vurgu halkaları, Switch rayı) ≥3:1.

### 4.5 Denetim raporundaki "bilinçli karar" listesi (§7)

Primary buton 3.37:1, sidebar beyaz/yeşil 3.37:1, `natural-accent` bağlantıları, degrade banner beyazı, disabled durumlar: rapor gereği **dokunulmadı**.

## 5. Kabul kriterleri durumu

| Kriter | Durum |
|---|---|
| OKUNAMAZ bulgu kalmadı | ✅ 22/22 (T06 kendiliğinden kapalıydı) |
| Tüm metinler WCAG AA | ✅ semantic/class/metin token'ları hesap + otomatik kapıyla; istisnalar raporun kendi "bilinçli karar" listesi (§4.5) ve sidebar tavanı (§4.2) |
| Yeni sabit renk yok (grep) | ✅ design-guard testi (src/** ham hex taraması) yeşil; hex yalnız izinli yerlerde (app.css token tanımları, tokens-section görüntü metni, public/theme-init.js) |
| Koyu temada yazdırma beyaz zeminli | ✅ print.css kuralı deterministik; gözle Ctrl+P teyidi 🔒 kullanıcıda |
| İki temada tam gezinti + görüntü | ⚠️ `/dev/showcase` iki temada gezildi, görüntüler alındı (token tablosu, kart/rozet/iskelet/stat bölümleri). Oturum gerektiren uygulama rotaları 🔒 kullanıcıda |
| `npm run build` hatasız | ✅ 573 ms; ayrıca lint + 2348 test |

## 6. Sayısal özet

- 3 commit · 24 kaynak dosya + 5 test dosyası değişti
- 4 yeni token, 2 açık-tema değeri, 16 koyu override eklendi/değişti (toplam koyu blok: 20 → 36 renk token'ı)
- Test: 2319 → 2348 (+29; 24 kontrast kapısı + token varlıkları)

## 7. 🔒 Kullanıcı adımları (canlı duman)

Denetim raporu §6'daki 21 ekranlık gözle-bakma listesi hâlâ geçerli; öncelikli kontroller:

1. Koyu temada `/dashboard` + `/finance/analytics` — yeşil/kırmızı sayılar ve grafik çizgileri; grafik sayfasındayken temayı değiştir (T37: anında tazelenmeli).
2. Koyu temada bir açılır menüde ok tuşlarıyla gezin — yeşil vurgu halkası (T10).
3. Koyu temada bir formu boş gönder — hata mesajı/kenarlığı (T23/T31); bir silme onayı aç — karartma + kırmızı buton etiketi (T19/T27).
4. Açık temada kenar çubuğu pasif öğeleri (T17 — parlaklık artışı marka gözünüze uymazsa geri alınabilir).
5. Koyu temada herhangi bir sayfada Ctrl+P — kağıt beyaz zemin/siyah metin (T21); mobil menü açıkken de (T40).
6. Telefonda koyu temada tarayıcı çubuğu rengi (T41).
7. Koyu temada bir hata/success/info toast'ı — zemin, metin ve kapatma düğmesi (T26/T35/T36).
