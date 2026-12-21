# Tasarım Sistemi (Dalga T) — Tasarım Dokümanı

**Tarih:** 2026-07-25 · **Durum:** Onaylı tasarım (uygulama planı bekliyor)
**Girdi:** docs/UCLU_DENETIM_2026-07-25.md §3 (1.563 mikro-font · ~2.295 kalan ham renk · rozet deseni · kontrast)
**Onay yöntemi:** Görsel eşlikçi (tipografi ölçeği + rozet varyantı tarayıcıda seçildi) + bölüm bölüm terminal onayı.

---

## 1. Amaç ve Yön

Mevcut görsel kimlik ("natural" pastel yeşil-amber, yumuşak köşeler) **korunur ve disipline edilir** — yenileme değil, tutarlılık fazı. Hedef: sade, göz yormayan, yazı kalabalığı olmayan, erişilebilir arayüz; sürüklenmeyi (drift) yapısal olarak durduran kurallar.

**Onaylı temel kararlar:**
- Kimlik: koru + disipline et (yenileme yok).
- Tipografi tabanı: **hiçbir yazı 12px altına inemez** (rozet dahil); gövde **15px**.
- Ölçek: **Kompakt — 12 / 15 / 18 / 24 / 30** (görsel karşılaştırmada seçildi).
- Rozet: **Yumuşak dolgu** varyantı (görselde seçildi); yoğun bağlamda nokta+metin `dense` modu.
- Göç: **yüzey sıralı** (V0 altyapı → V1 veli+giriş → V2 öğretmen+kiosk → V3 yönetici).
- CI ölçütleri: **sıfır 12px-altı** (göç-biten dosyalarda test zorunlu) + **AA-axe yüzey kapsamı**. Ham-renk ratchet'i ve genel 44px standardı bilinçli olarak SEÇİLMEDİ.

## 2. Tipografi Token'ları

Tailwind v4 `@theme`'e anlamsal boyutlar (`src/index.css`):

| Token | Boyut/satır | Kullanım |
|---|---|---|
| `text-caption` | 12px / 1.4 | Etiket, yardımcı metin, rozet, tablo meta |
| `text-body` | 15px / 1.5 | Gövde (varsayılan) |
| `text-subtitle` | 18px / 1.4 | Kart/bölüm başlığı (Nunito, 600) |
| `text-title` | 24px / 1.3 | Sayfa başlığı (Nunito, 700) |
| `text-display` | 30px / 1.2 | Vurgu sayı/karşılama (Nunito, 700) |

- Ağırlıklar: 400 / 600 (+700 yalnız title/display). Beş boyut + iki ağırlık dışına çıkılmaz.
- Fontlar: Inter (gövde) · Nunito (`--font-display`, subtitle+) · **JetBrains Mono yalnız** sayı/kimlik-no/kod bağlamı (dekoratif kullanımdan çıkarılır).
- Ham `text-[Npx]` yeni kodda yasak; göç biten dosyalarda test zorlar (§5).
- `index.css`'teki "SYSTEM-WIDE TYPOGRAPHY CONTROLS" bloğu yeni ölçekle hizalanır; 8-11px'i kapsamayan boşluk kapanır.

## 3. Renk Rolleri ve Eşleme

Yeni aile açılmaz; `natural-*/semantic-*`'e **6 eksik rol** eklenir (her biri açık+koyu değerle):

`text-secondary` · `surface` · `surface-raised` · `border-subtle` · `info` · `warning-strong`

**Tek yönlü eşleme kuralları (göçte mekanik uygulanır):**

| Ham aile | Hedef rol |
|---|---|
| slate / gray / stone (metin) | Okunması gereken ikincil içerik (değer, açıklama cümlesi) → `text-secondary`; vurgusu düşürülmüş yardımcı metin (meta, ipucu, boş-durum) → `text-natural-text-muted` |
| slate / gray / stone (zemin-çerçeve) | `surface` / `surface-raised` / `border-subtle` |
| sky | `info` (örn. "Geç" rozeti) |
| indigo / purple | `primary` ailesine erir — **iki dekoratif aile ölür** |
| emerald / rose / amber | `semantic-success` / `danger` / `warning` (mevcut) |

- Token açık+koyu değeri kendisi taşıdığından bileşenlerdeki `dark:` renk çiftleri göçle **silinir** (H2 dalgasında 96 örnekte kanıtlanan desen).
- `index.css:341-484` manuel gece-eşleme bloğu: göçü biten aileler için adım adım küçülür; nihai hedef tamamen silinmesi (tek seferde değil).
- `bg-[#hex]` satır-içi renkler (21+6): göç sırasında token'a bağlanır; token'da karşılığı olmayan özel durum (örn. kura altın vurgusu) için `--color-accent-*` tanımlanır, satır-içi hex kalmaz.

## 4. Badge Bileşeni

Yeni `src/components/ui/Badge.tsx` — projenin İLK ortak UI primitifi; rozet görünümü yalnız burada yaşar:

```tsx
<Badge tone="success" | "info" | "warning" | "danger" | "neutral"
       icon={LucideIcon?} dense={boolean=false}>Geldi</Badge>
```

- Görünüm (onaylı A varyantı): pill dolgu (ton zemini + ince kontur + koyu ton metni), **12px / 600 / normal harf** — uppercase ve tracking YOK.
- `dense`: pill yerine **nokta + metin** (8px renk noktası + 12px metin) — yoğun tablo hücreleri için (görseldeki B varyantı bu modda yaşar).
- `src/utils/attendanceBadge.ts` saf eşlemesi korunur; `cls` çıktıları Badge token sınıflarına bağlanır (test güncellenir, davranış sözleşmesi aynı).
- Kural: "uppercase + tracking-wider + mikro-font" üçlüsü Badge dışında KULLANILMAZ; bölüm başlığı ihtiyacı `text-caption + font-semibold + text-secondary` (normal harf) desenine iner.
- Erişilebilirlik: Badge yalnız renkle konuşmaz — metin her zaman var; ikonlar dekoratif (`aria-hidden`), kart bağlamında `role="status"` çağıran tarafta kalır (mevcut desen).

## 5. Güvenlik Ağı (CI)

1. **design-guard testi** (`test/design-guard.ui.test.ts`): kaynak dosyaları tarar; `text-\[(8|9|10|11)px\]` deseni **GÖÇ-BİTEN dosya listesinde sıfır** olmalı — ihlal testi kırar. Liste testin içinde sabit dizi; her dalga kapanışında genişletilir. Liste dışı dosyalardaki toplam sayı bilgi amaçlı raporlanır (kırmaz). V3 bitiminde liste `src/**` olur ve mikro-font kalıcı yasaklanır.
2. **AA-axe yüzey kapsamı:** mevcut axe altyapısına göç-biten yüzeyin ana ekranları eklenir (V1: veli portalı, giriş, onboarding, public form · V2: öğretmen portalı, kiosk · V3: yönetici ana sekmeleri). Kontrast/etiket ihlali testi kırar.
3. Bundle bütçesi mevcut CI kontrolünde kalır; Badge + token eklemeleri entry gzip'i ~1 kB'den fazla büyütmemeli.

## 6. Göç Dalgaları

| Dalga | Kapsam | Not |
|---|---|---|
| **V0 — Altyapı** | Token'lar (tipografi+renk rolleri), Badge bileşeni + birim testi, design-guard testi, `docs/arsiv/eski-uygulama/STYLE_GUIDE.md` (tek sayfa kural kartı: ölçek, roller, rozet kuralı, yasaklar) | Görsel değişiklik ~yok; hızlı |
| **V1 — Veli + Giriş** | ParentPortalPanel + Parent* kartları, AuthGate, SchoolOnboarding, PublicRegistrationForm | En kritik son-kullanıcı yüzeyi |
| **V2 — Öğretmen + Kiosk** | TeacherPortalPanel, AttendanceSection, DailyReportCard, CheckinKiosk | Kiosk'ta dokunma hedefi ≥44px (yalnız bu yüzeyde) |
| **V3 — Yönetici** | Dashboard sekmeleri, StudentList/StudentForm, AidatPanel, AnnouncementsPanel, SettingsPanel, kalan paneller | AnnouncementsPanel (2.537 satır) bu dalgada alt bileşenlere bölünür (denetim D3) |

Her dalga: kendi commit dizisi + görev incelemesi + kapı (lint · unit · ui+design-guard · build). Dalga bitince design-guard listesi genişler.

## 7. Kapsam Dışı (bilinçli)

- TelemetryMonitor göçü (Sentry değişimi ayrı ürün kararı — boşa efor yok).
- Görsel kimlik yenileme; yeni bileşen kütüphanesi (Badge dışında primitif yok — YAGNI).
- 44px dokunma hedefinin kiosk dışında genel uygulanması.
- Ham-renk sayısına CI ratchet'i (ölçüt olarak seçilmedi; eşleme yine yapılır).
- i18n metin değişiklikleri (yalnız stil göçü; metne dokunulmaz).

## 8. Riskler ve Hata Yönetimi

- **Görsel regresyon (ana risk):** her dalgada değişen ekranların önce/sonra Playwright ekran görüntüleri inceleme paketine eklenir; karşılaştırma insan gözüyle (otomatik pixel-diff kurulmaz — YAGNI).
- **Print çıktıları:** makbuz/çizelge/resmî evrak rozet-font değişiminden etkilenmemeli — print modalları V3 kapsamında ayrıca doğrulanır (printHelper'ın klonladığı stiller token'larla uyumlu kalmalı).
- **Dark uyumu:** `dark:` çifti silinen her dosya koyu temada gözle doğrulanır (dalga inceleme adımı).
- **Kısmi-göç görünümü:** dalgalar arası dönemde eski/yeni ekran karışıklığı kabul edilmiş geçici maliyettir (yüzey sıralı stratejinin bilinçli bedeli); dalgalar arka arkaya planlanarak süre kısaltılır.

## 9. Test Stratejisi

- Badge birim testi (ton×dense matrisinin sınıf çıktıları; attendanceBadge entegrasyonu).
- design-guard testi (§5.1) — kendi kendini test eden liste mekanizması dahil (listeye uydurma ihlal dosyası verilince kırıldığının testi).
- Mevcut i18n/axe süitleri her dalgada koşar; axe kapsamı dalga dalga genişler (§5.2).
- Kapı: `lint · test:unit · test:ui · build` her dalgada; `test:rules`/e2e yalnız dokunulan yüzey gerektirirse.
