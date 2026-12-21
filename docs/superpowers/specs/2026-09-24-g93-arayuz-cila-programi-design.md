# G93 — Arayüz Cila Programı (buton · sekme · başlık · metin · yazdırma · duyarlılık · erişilebilirlik) — Tasarım

**Tarih:** 2026-09-24 · **Dal:** `dev` · **Sınıf:** mimari yol (çok dalgalı süpürme; her dalga `fable-opus-sonnet` ile ayrı koşu) · **Yürütme:** CLAUDE.md Orkestrasyon (Fable planlar/denetler, Opus böler/denetler, Sonnet yazar).

**Brief (kullanıcı, 2026-09-24):** Tüm butonların, sekmelerin, başlıkların, yazdırılabilir raporların ve içerik açıklamalarının estetiğini analiz et; açıklamaları son kullanıcının en iyi anlayacağı şekilde revize et; başlık/sekme/içerik konumlarını ve yazı boyutlarını düzenle; sayfa yapılarını bozmadan mobil/tablet/web için optimize et; erişilebilirlik en üst düzeyde.

**Hedef kullanıcı:** teknik olmayan okul personeli (yönetici masaüstü, öğretmen tablet, muhasebe masaüstü) ve veliler (telefon). Ton: kurumsal, jargonsuz (hafıza `g49-nasil-calisir-metin-tonu`).

---

## 0 · Yöntem ve kanıt

| Kanıt | Kapsam |
|---|---|
| Otomatik tarama betiği (Playwright, oturum-yerel) | 4 rol (yönetici · öğretmen · muhasebe · veli) + kimliksiz; **95 rota × 3 genişlik (375 / 768 / 1280) = 285 ölçüm, 291 tam-sayfa görüntü**; ölçümler: yatay taşma, 44/32 px altı dokunma hedefi, 12 px altı yazı, `h1` sayısı, adsız düğme, sayfa açıklaması, büyük harf kullanımı |
| Yazdırma emülasyonu (`media: print`) | `/announcements`, `/health`, `/children` — düz Ctrl+P sonucu |
| Kod taraması | 463 tsx · 217 ts · 16 107 satır `messages.ts`; 41 `<table>` dosyası; 202 `size="sm"`; 103 `uppercase`; 50 `tracking-widest`; 40 `print:hidden`; 238 `<th>` (153'ü `scope`süz); 1 `role="tablist"` |
| Önceki denetimler | `docs/audit/10-tasarim-denetimi.md` (G10) · `28-tasarim-uygulama.md` (G28) · `30-veli-ux-denetimi.md` (G30) — bu program o serilerin **kapanmamış** kalemlerini (mobil tablo, sm düğme, sekme dili, iskelet) ve yeni bulguları birleştirir |

Görüntü/ölçüm dosyaları oturum-yerel (`.playwright-mcp/ss/`, gitignore). Tarama betiği Dalga A'da depoya `apps/web/scripts/ui-tarama.mjs` olarak alınır; sonraki her dalganın kabul ölçütü **aynı betikle yeniden ölçülür**.

---

## 1 · Bulgular

Ciddiyet: **K** (kullanımı bozan) · **Ö** (önemli) · **İ** (ince ayar). Kanıt sütunu dosya:satır ya da görüntü adı.

### 1.1 Duyarlılık (mobil · tablet · web)

| # | Bulgu | Kanıt | Ciddiyet |
|---|---|---|---|
| R1 | **768 px'te kalıcı sidebar (256 px) içerik sütununu ~470 px'e sıkıştırıyor.** Öğretmenin ana cihazı (§10.6) masaüstü yerleşimini daraltılmış görüyor: tablolar kesiliyor, Stat ızgarası 4'lü sıkışıyor, sekmeler taşıyor. Ölçüm: 768'de **95 rotanın 95'inde** `scrollWidth` 1020–1107 px (yatay taşma). | `app-shell.tsx:70-76` (`md:block`, `md:w-64`), `topbar.tsx` (`md:hidden` hamburger); `yonetici/*-768.jpeg` | **K** |
| R2 | **Tablolar 375 px'te yalnız yatay kaydırıyor; kart dönüşümü yok.** 41 tablo dosyasının 40'ında `md:hidden`/`hidden md:` kalıbı yok (tek istisna platform `AdminTablo`). Öğrenciler, Aidatlar, Veliler, Hesaplar, Sağlık, Evrak, Başvurular, Dekont, Ön Kayıt, Kampüsler, Şoförler, Hatırlatma geçmişi, Erişim kayıtları, Öğretmen özeti, Günlük rapor öğün tablosu, Paket karşılaştırma. §10.6 "tablolar kart listesine" kuralı 40 dosyada karşılanmıyor. | `children-375.jpeg`, `fees-375.jpeg`, `guardians-375.jpeg`, `settings_okul_hesaplar-375.jpeg`; grep listesi | **K** |
| R3 | **Topbar 768'de kırılıyor:** "+ Yeni" etiketi iki satıra düşüyor, `Ctrl K` kısayol rozeti ikiye bölünüyor, "Genel Durum☀ Sabah: 2" başlık ile sayaç birbirine yapışıyor; 1280'de düğme "+ + Yeni" (ikon + etikette ikinci artı). | `topbar.tsx:150-175`, `quick-actions.tsx:16-19`, `layout/messages.ts:85` (`'+ Yeni'`); `index-768.jpeg`, `index-1280.jpeg` | Ö |
| R4 | **Stat büyük sayıları 375'te kartı taşıyor** (`₺11.150,50` kart kenarını aşıyor, `-₺6.150,50` eksi işareti ayrı satıra düşüyor) — `text-display` 30 px + mono, 2 sütunlu ızgarada. | `stat.tsx:41`, `muhasebe/index-375.jpeg` | Ö |
| R5 | **Sekme çubukları taşınca gizli kalıyor**, göstergesi yok: Duyurular 5. sekme (Analitik), Öğretmen Odası 7 sekme (375'te "Fot…" kesik). `SekmeCubugu` yalnız `overflow-x-auto`. | `ui/sekme-cubugu.tsx:31`; `announcements-375.jpeg`, `ogretmen/portal_teacher-375.jpeg` | Ö |
| R6 | **Genel Durum "Gelir-Gider (Son 12 Ay)" grafiği boş** — ay sarmalayıcısı yükseklik almıyor (`h-24` dış kutu, iç `flex-1 items-end` sarmalayıcı `h-full` değil → yüzde yükseklikler 0). Her genişlikte. | `finans-bloklari.tsx:20-32`; `index-1280.jpeg` | Ö (hata) |
| R7 | **Form-önce-liste yerleşimi mobilde ilk ekranı yutuyor:** Personel, Servis, İzinler, Gelir-Gider (4 666 px uzun sayfa) — §10.6 "formlar `Sheet` içinde" kuralı uygulanmamış. | `staff-375.jpeg`, `transport-375.jpeg`, `finance_analytics-375.jpeg` | Ö |
| R8 | Filtre alanları sabit genişlik (`w-64`, `w-56`, `w-44`, `w-36`) — 375'te ne tam genişlik ne hizalı. | `saglik-tablosu.tsx:93-118`, `attendance/index.tsx:190`, `reports/new.tsx:230`, `children/index.tsx` | İ |
| R9 | Evrak matrisi 1280'de bile yatay taşıyor ("KVK…" sütunu kesik); 6 düğmelik "Hızlı raporlama araçları" mobilde 6 satır. | `documents-1280.jpeg`, `documents-375.jpeg` | Ö |
| R10 | Veli portalında banner (eyebrow + "Hoş Geldiniz" + öğrenci seçici) **her alt sayfada** ilk ekranın ~230 px'ini alıyor; alt sayfaların kendi başlığı yok. 12 alt sayfa arasında geçiş yalnız hamburger menüden. | `portal/parent/layout.tsx`, `portal-banner.tsx`; `veli/*-375.jpeg` | Ö |
| R11 | Ay filtresi ham `<Input type="month">` — "-------- ----" yer tutucusu, tarayıcıya bağlı görünüm. | `fees/index.tsx:328`; `fees-1280.jpeg` | İ |

### 1.2 Butonlar ve eylem hiyerarşisi

| # | Bulgu | Kanıt | Ciddiyet |
|---|---|---|---|
| B1 | **Satır başına dolu kırmızı "Sil"** (Servis, Şoförler, Etkinlikler…) ve **Onayla ikincil / Reddet dolu-kırmızı** çiftleri (İzinler, Mazeretler, Dekont, Ön kayıt, Kişi talepleri): görsel ağırlık yıkıcı eylemde. 34 `variant="danger"` kullanımı, 24 dosya. G10 §3.4 bulgusu açık. | `izin-listesi.tsx`, `guzergah-listesi.tsx`, `bekleyen-mazeretler.tsx`; `leave-1280.jpeg`, `transport-1280.jpeg` | Ö |
| B2 | **`size="sm"` = 32 px** — 202 kullanım; dokunma hedefi §9.4 md.8 (≥ 44) ile çelişiyor. Ölçüm 375'te 129 hedef < 32 px (bir kısmı Radix gizli `<select>` 1×1 ve 20 px onay kutuları — bunlar `Label` ile büyüyor, sorun değil). | `button.tsx:25`; ölçüm özeti | Ö |
| B3 | Düğme etiketi yazımı karışık: "Öğrenci Ekle" (Başlık Düzeni) yanında "Excel'den içe aktar", "Gecikenleri göster", "Kalemleri düzenle", "Abonelik talebi oluştur" (cümle düzeni). | `children-1280.jpeg`, `fees-1280.jpeg`, `settings_abonelik_plan-1280.jpeg` | İ |
| B4 | Boş liste altında işlevsiz düğme: "Son Duyurular" boşken "Tümünü Gör". | `dashboard.tsx:388` | İ |
| B5 | Aynı işin üç adı: nav "Hatırlatmalar" ↔ hızlı bağlantı "Manuel Hatırlatma"; nav "Gelir-Gider" ↔ "Gelir-Gider Analizi"; nav "Kura" ↔ metin "Çekim ekranı". | `dashboard/messages.ts:260-270`, `lottery/messages.ts:773,777` | İ |

### 1.3 Sekmeler ve başlıklar

| # | Bulgu | Kanıt | Ciddiyet |
|---|---|---|---|
| S1 | **Üç sekme dili:** (a) `SekmeCubugu` yeşil dolu hap + `rounded-t-2xl` (Duyurular, Öğretmen Odası, Servis, Veliler, Devamsızlık Uyarıları); (b) Radix `Tabs` nötr segment (öğrenci detayı, 12 dosya); (c) `SayfaSeridi` alt-çizgi (Ayarlar). G10 §2.3 bulgusu açık; kural belgelenmemiş. | `ui/sekme-cubugu.tsx`, `ui/tabs.tsx`, `settings/components/sayfa-seridi.tsx` | Ö |
| S2 | `SekmeCubugu` a11y eksik: `aria-controls`/`tabpanel` bağı yok (1 `role="tablist"`, sekme paneli `role="tabpanel"` değil), aktif sekme görünür alana kaydırılmıyor. | `ui/sekme-cubugu.tsx` | Ö |
| S3 | **Başlık hiyerarşisi atlıyor:** `CardTitle` `h3` (82 tüketici), sayfada `h1 → h3` (h2 yok). 62 `h2` / 82 `h3` / 8 `h4`. | `ui/card.tsx:37`; ölçüm `headings` | Ö |
| S4 | Kart/Stat etiketleri BÜYÜK HARF + `tracking-widest` (Evrak "GENEL EVRAK UYUM ORANI", Sağlık "TOPLAM BİLDİRİMLİ ÖĞRENCİ", veli kartları "SINIF / ÖZEL DURUM / AD SOYAD", Öğretmen Odası "KONUŞMALAR") — G30 P5'te ana başlıklardan kaldırılan dil alt etiketlerde sürüyor (103 `uppercase`, 50 `tracking-widest`). | `evrak-ozet.tsx`, `saglik-istatistik.tsx`, `kunye-karti.tsx`, `karne-karti.tsx` | İ |
| S5 | Sayfa açıklaması 31 rotada var, ana listelerin çoğunda yok (Öğrenciler, Sınıflar, Yoklama, Duyurular, Aidatlar, Veliler, Başvurular, Kura…); olanlarda kip karışık ("izle…hazırla" / "…görün" / "…ulaş"). | ölçüm `pageDesc` | Ö |
| S6 | Sınıf kartında "1 / 20" etiketi yok (ne olduğu söylenmiyor); Öğretmen Özeti Stat değeri metin ("1 görevde · 0 izinli") mono büyük puntoda. | `classes-1280.jpeg`, `ozet_ogretmen-1280.jpeg` | İ |

### 1.4 Tipografi

| # | Bulgu | Kanıt | Ciddiyet |
|---|---|---|---|
| T1 | **Büyük sayılar JetBrains Mono'da "çizgili sıfır" (Ø benzeri)** — anaokulu yöneticisi/velisi için yabancı; para değerleri de aynı. Yazı ailesi kararı G28 "Mühürlü Defter" (kullanıcı). | `stat.tsx:41` (`tabular-mono`); `announcements-1280.jpeg`, `documents-375.jpeg` | Ö (karar) |
| T2 | Ölçek disiplini iyi (18 671 düğüm 12 px, 3 445 düğüm 15 px; `text-xs` 1); **12 px altı yalnız grafik eksenlerinde** (10–11 px, recharts `tick fontSize`). | ölçüm `fonts`, `analytics/components/grafikler.tsx:138` | İ |
| T3 | Uzun sayfa açıklamaları 80 karakteri aşıyor (Analitik 118, Gelir-Gider 97). | ölçüm `pageDesc` | İ |

### 1.5 Metinler (açıklamalar, boş/hata durumları)

| # | Bulgu | Kanıt | Ciddiyet |
|---|---|---|---|
| M1 | **Konuma bağlı ifadeler mobilde yanlış:** "…soldan gecikmiş ödemesi olan bir öğrenci seç" (liste üstte), "Soldan bir konuşma seç", "sağdaki düzenle simgesine tıkla", "aşağıdan düzeltme talebi açabilirsin" (talep başka kartta). | `reminders/messages.ts:97`, `teacher-portal` sohbet boş durumu, `health/messages.ts:149`, `parent-portal/messages.ts:234` | Ö |
| M2 | **Hitap karışık:** 2. tekil (~282 ek + 80 "senin/hesabın…") yanında 2. çoğul (~57: "girin", "seçin", "yapabilirsiniz"); aynı ekranda ikisi birden (ön kayıt formu "siz", panel "sen"). Kullanıcının ton tercihi (G49): kurumsal, hitapsız/SİZ. | grep; `prereg/messages.ts`, `guardians/messages.ts:123,143` | Ö (karar) |
| M3 | "Bağlantıda bir sorun oldu." 74 kez — ne yapılacağını söylemiyor; "Tekrar dene" düğmesi olan/olmayan ekranlarda aynı cümle. | grep | İ |
| M4 | Ürün-içi terimler son kullanıcıda: "tebligat", "tutanak", "kilit/kilitle", "tören", "dekont", "portal", "salt-okunur". | `documents/messages.ts:369`, `lottery/messages.ts:648-712`, `messages/messages.ts:27` | Ö |
| M5 | Yazım/tutarsızlık: "Gider-Gider Analizi" (dashboard:256), "Hesabın yok mu?" (giriş, siz-ton sayfada), "Öğrenci bir sınıfa atandığında mesajlaşma açılacak" (Zeynep sınıfta ama öğretmensiz — koşul öğretmen). | `dashboard/messages.ts:256`, `auth/messages.ts`, `veli/portal_parent_mesajlar-375.jpeg` | İ |

### 1.6 Yazdırma

| # | Bulgu | Kanıt | Ciddiyet |
|---|---|---|---|
| P1 | **Düz Ctrl+P `/health`'te boş sayfa** — ekran içeriği koşulsuz `print:hidden`, rapor alanı yalnız "Listeyi Yazdır" ile mount oluyor. | `saglik-istatistik.tsx:178`; `print-health.jpeg` | **K** |
| P2 | Düz Ctrl+P'de **sayfa başlığı hiç basılmıyor** (`PageHeader` koşulsuz `print:hidden`) — çıktı başlıksız tablo/kart; filtre etiketleri ("Sınıf Durum") düğmesiz sarkıyor. | `page-header.tsx:26`; `print-children.jpeg`, `print-announcements_sekme_incele.jpeg` | Ö |
| P3 | **8 yazdırma alanı, 4 farklı antet kalıbı:** `h3`+uppercase `p` (acil liste, yemekhane, evrak raporu), muted uppercase `p` (tebligat, hatırlatma), Logo+`h2`+`h1` (resmî yazı), Logo+`p`+`h1` (kayıt formları). Tarih satırı bazısında var bazısında yok; filtre özeti üçünde var. | `children/index.tsx:507-512`, `saglik-istatistik.tsx:329`, `tebligat-modal.tsx:196`, `belge-govde.tsx:88`, `form-sayfasi.tsx:20` | Ö |
| P4 | Tebligat ve hatırlatma gövdesi `font-mono` (resmî yazı görünümü değil); resmî yazı/kayıt formu `font-serif`, listeler sans. Yazdırma yazı ailesi kuralı yok. | `tebligat-modal.tsx:203`, `hatirlatma-taslak.tsx:236` | Ö |
| P5 | Tablo yazdırmada `text-caption` (12 px ≈ 9 pt) — A4'te küçük; `@page` 15 mm dışında punto/tablo kuralı yok. | `print.css`, `saglik-istatistik.tsx:343` | İ |

### 1.7 Erişilebilirlik

| # | Bulgu | Kanıt | Ciddiyet |
|---|---|---|---|
| A1 | 238 `<th>`'nin 153'ü `scope`süz; `aria-sort` 2. | grep | Ö |
| A2 | "İçeriğe atla" bağlantısı yok (AppShell/AdminShell). | grep | Ö |
| A3 | Başlık hiyerarşisi (S3); sekme paneli bağı (S2). | — | Ö |
| A4 | Odak halkası, `role="alert"`, `aria-label` kapsamı iyi (245 `aria-label`, 168 `focus-visible`, 48 `sr-only`); `outline-none` yalnız Radix öğelerinde ve highlight halkasıyla telafili. **Bulgu yok.** | grep | — |
| A5 | Grafik eksen yazıları 10–11 px (T2). | ölçüm | İ |
| A6 | Ölçümde "adsız düğme" görünen 33 öğe Radix Checkbox/Switch/Radio — `Label htmlFor` ile adlanıyor (yanlış pozitif); doğrulanacak. | ölçüm `noName` | — |

### 1.8 Olumlu (dokunulmayacak)

Token disiplini (ham hex 0, `dark:` 0), tema paritesi, odak halkaları, giriş/kayıt ekranları, sihirbazlar (`AdimPatikasi`), Ayarlar kabuğu (G55), platform `AdminTablo` kart deseni, yoklama satırı (tablet), 4-durum kapsamı. Masaüstü (1280) genel görünüm temiz ve tutarlı — program masaüstünü **bozmadan** mobil/tablet ve ayrıntıları hedefler.

### 1.9 Kapsam dışı bulgular (bu programda düzeltilmez, kayıt)

- `/attendance/alerts` yönetici oturumunda "Uyarılar yüklenemedi" (RPC hatası; 1280 görüntüsü) — işlevsel, ayrı iş.
- `/on-kayit` kod adımında `h1` yok (`h1-parite` istisna listesinde; kural gereği `sr-only h1` eklenmeli — Dalga E'ye küçük kalem olarak alınır).

---

## 2 · Karar noktaları (kullanıcı)

| # | Karar | Seçenekler | Öneri |
|---|---|---|---|
| D1 | **Hitap** | (a) "sen" tek tip — ~60 "siz" cümlesi düzeltilir, 1 dalga içinde · (b) tümü "siz"/hitapsız — ~400 metin + testler, **+2 dalga** · (c) dokunma | (b) ürün kimliğine uygun; maliyeti yüksek. Bu programda (a) uygulanır, (b) G94 adayı olarak ayrılırsa çift iş olur — karar kullanıcının |
| D2 | **Büyük sayı yazı ailesi** (Stat, para, sayaç) | (a) JetBrains Mono kalsın (G28 kararı) · (b) Nunito (display) + `tabular-nums`; mono yalnız kod/takip no/hash | (b) — çizgili sıfır ve "terminal" hissi hedef kullanıcıya yabancı; tabular rakam hizayı korur |
| D3 | **Veli alt gezinme çubuğu** (mobil, 4 sekme + Menü) | (a) evet · (b) hayır (yalnız banner küçültme) | (a) — veli 12 alt sayfa arasında hamburger'sız gezer |
| D4 | **Program kapsamı** | (a) 7 dalganın tümü · (b) yalnız A–C (kabuk, sistem, tablolar) · (c) düzenle | (a) |

**Kullanıcı kararları (2026-09-24):** D1 → **(b) tümü "siz"/hitapsız** (Dalga D iki koşuya bölünür: D-1 sözlükler + testler yarısı, D-2 kalan yarı) · D2 → **(b) Nunito + `tabular-nums`** (mono yalnız kod/takip no/hash; G28 mono-veri kararı revize, teknik-mimari §9.2 tipografi satırı güncellenir) · D3 → **(a) evet**, veli alt gezinme çubuğu · D4 → **(a) tüm dalgalar A–G**.

Fable'ın kendi aldığı kararlar (itiraz yoksa uygulanır): kalıcı sidebar eşiği `lg` (1024); satır eylemleri için yeni `dangerSecondary` düğme varyantı (dolu kırmızı yalnız `ConfirmDialog` onayında ve sayfa-düzeyi yıkıcı eylemde); büyük-harf/`tracking-widest` alt etiketler cümle düzenine (yazdırma antetleri ve sidebar kategori başlıkları hariç); düğme etiketleri **Başlık Düzeni**nde tekleşir (mevcut çoğunluk; nav/H1 ile aynı dil); tablolar `< md` kart listesine (sidebar `md`de kalktığı için 768 tabloyu rahat taşır).

---

## 3 · Program — dalgalar, kapsam, kabul ölçütleri

Her dalga: `writing-plans` planı (görev başına kabul ölçütü) → `fable-opus-sonnet` koşusu → Fable: `tsc`, `vitest`, `npm run build`, `npm run lint`, **tarama betiği yeniden koşusu** → commit (`dev`, yerel). Bir dalga kabul edilmeden sonraki başlamaz.

### Dalga A — Kabuk ve kırılım noktaları (1 koşu)

**Kapsam:** `components/layout/{app-shell,topbar,sidebar,quick-actions,messages}.{tsx,ts}`, `components/ui/{stat,page-header}.tsx`, `features/dashboard/components/finans-bloklari.tsx`, `features/settings/components/grup-seridi.tsx`, `apps/web/scripts/ui-tarama.mjs` (yeni; oturumdaki betiğin düzenlenmiş kopyası, `npm run ui:tara`), `tests/ui/layout.test.tsx`, `tests/ui/sidebar.test.tsx`, `tests/components/app-shell.test.tsx`, `tests/features/settings-shell.test.tsx`, teknik-mimari §10.6.

**İş:** A1 kalıcı sidebar `md→lg` (768–1023 hamburger + Sheet; `inert` mantığı aynen) · A2 topbar: "Yeni" etiketi (çift artı biter), `whitespace-nowrap`, `kbd` `hidden lg:inline`, sayaçlar `hidden lg:flex` + muhasebede kapalı, başlık/okul adı `min-w-0 truncate` + `gap-3` · A3 Stat değeri `min-w-0 break-words text-title sm:text-display` (D2'ye göre yazı ailesi) · A4 mini grafik yükseklik hatası + tümü sıfırken boş durum · A5 tarama betiği depoya.

**Kabul:** (1) tarama: 768'de 95 rotanın **0'ında** yatay taşma (`scrollWidth ≤ 768`); (2) 768'de `aside` `display:none`, hamburger görünür, Sheet açılıyor (Playwright); (3) topbar 768/1280'de hiçbir öğe iki satıra kırılmıyor (`getBoundingClientRect().height ≤ 64` her çocukta); (4) "+ Yeni" metni depoda yok, düğme erişilebilir adı "Hızlı ekle"; (5) 375'te muhasebe panosunda Stat değerleri kart içinde (`right ≤ card.right`); (6) dashboard grafik çubuklarının en az biri `height > 0` (seed verisiyle); (7) `vitest` yeşil, `tsc` 0, `build` 0, `lint` 0; (8) `npm run ui:tara` betiği çalışıyor ve `metrics.json` üretiyor.

### Dalga B — Tasarım sistemi: sekme, düğme, başlık, tipografi (1 koşu)

**Kapsam:** `components/ui/{sekme-cubugu,tabs,button,card,badge?,stat}.tsx`, `features/settings/components/sayfa-seridi.tsx`, `features/{teacher-portal,transport,announcements}/components/sekme-cubugu.tsx`, `styles/app.css` (yalnız `@utility` ekleri: kaydırma kenar solması, `tabular-display`), `routes/dev/showcase/*` (yeni varyant/durum sergisi), `tests/ui/*`, teknik-mimari §9.3/§9.4 (sekme dili kuralı + `dangerSecondary`).

**İş:** B1 `SekmeCubugu`: kenar solması + `scroll-snap-x` + aktif sekmeyi `scrollIntoView({inline:'nearest'})` + `id`/`aria-controls` ve tüketicilerde `role="tabpanel"`; Radix `TabsList` aynı kaydırma/solma; `SayfaSeridi` aynı · B2 sekme dili kuralı belgelenir: sayfa-düzeyi = `SekmeCubugu` (dolu hap), kart-içi = `Tabs` (segment), rota alt-gezinmesi = `SayfaSeridi` (alt çizgi) · B3 `Button` `sm` → `pointer-coarse:h-11 pointer-coarse:px-4` (dokunmatikte 44 px; masaüstü görünüm aynı) · B4 yeni varyant `dangerSecondary` (kenarlık + kırmızı metin, dolgusuz) · B5 `CardTitle` `as?: 'h2'|'h3'` (varsayılan **h2**; 5 test güncellenir) · B6 `text-display` için `tabular-display` utility (D2) · B7 showcase.

**Kabul:** (1) 375'te Duyurular/Öğretmen Odası sekme çubuğunda son sekme `scrollIntoView` sonrası görünür, `aria-controls` hedefi DOM'da; (2) dokunmatik emülasyonda (`hasTouch`) `size="sm"` düğme yüksekliği 44, masaüstünde 32; (3) `dangerSecondary` showcase'te iki temada; kontrast testi (`kontrast.test.ts`) kırmızı metin/kart ≥ 4.5; (4) `CardTitle` varsayılan `h2`, `getByRole('heading',{level:3})` testleri güncel; (5) tarama: 375'te kritik (< 32 px) hedef sayısı 129 → ≤ 20 (kalanlar Radix gizli `<select>`/onay kutuları — raporlanır); (6) design-guard, token-showcase paritesi, `tsc`/`vitest`/`build`/`lint` yeşil.

### Dalga C — Tablolar → mobil kart listesi (2 koşu: C1, C2)

**Ortak:** `AdminTablo`/`AdminKart` → `components/ui/veri-tablosu.tsx` (`VeriTablosu`, `VeriKarti`; platform-admin eski adla yeniden dışa aktarır, testleri değişmez). Kalıp: `< md` kart (`role="list"`), `≥ md` tablo; filtre şeridi tam genişlik (`w-full sm:w-56` gibi), 3+ filtre `grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4`.

**C1 (yüksek trafik):** `routes/children/index.tsx`, `routes/fees/index.tsx`, `routes/fees/plans.tsx`, `features/fees/components/dekont-kuyrugu.tsx`, `features/guardians/components/{veli-listesi,kisi-listesi}.tsx`, `routes/settings/okul/hesaplar.tsx`, `routes/lottery/applications.tsx`, `routes/attendance/history.tsx` (filtreler).
**C2:** `features/health/components/saglik-tablosu.tsx`, `features/documents/components/evrak-matrisi.tsx` (mobil: öğrenci kartı + belge çipleri; masaüstü matris yatay kaydırmasız — sütun daraltma/kısaltma), `features/lottery/components/on-kayit-kuyrugu.tsx`, `routes/settings/okul/kampusler.tsx`, `features/drivers/components/sofor-listesi.tsx`, `features/reminders/components/gecmis-tablosu.tsx`, `features/privacy/components/erisim-kayitlari.tsx`, `features/summaries/components/ogretmen-ozet-tablosu.tsx`, `routes/reports/view.tsx` (öğün tablosu → tanım listesi), `features/subscription/components/plan-comparison.tsx`, `features/dashboard/components/kampus-kirilimi.tsx`, `features/kura-public/components/{aday-listesi,sonuc-listesi}.tsx`. Bilinçli **kalan** tablolar (kaydırma meşru): içe aktarma önizleme/sonuç tabloları, analitik küçük tablolar, showcase token tablosu, yazdırma alanları.

**Kabul (her koşu):** (1) tarama 375: listelenen rotalarda `scrollWidth == 375` ve görünür `<table>` yok (`display:none`), kart listesi `role="list"` + satır başına erişilebilir ad; (2) 768/1280: tablo görünür, kart yok; (3) `/documents` 1280'de yatay taşma yok; (4) e2e (Desktop Chrome) tam kapı yeşil (`db reset → test db → e2e`, hafıza kuralı); (5) `MaskeliDeger` kartta da çalışır (KVKK maske testi); (6) `tsc`/`vitest`/`build`/`lint`.

### Dalga D — Metin revizyonu (1 koşu, iki Sonnet özellik kümesine göre bölünür)

**Kapsam:** `features/*/messages.ts` (öncelik: reminders, health, teacher-portal, parent-portal, dashboard, lottery, documents, fees, children, guardians, staff-members, transport, leave, calendar, announcements, attendance, settings, auth), `components/layout/messages.ts`, ilgili testler (`tests/**`, `e2e/**` metin locator'ları). **Kod dokunulmaz, yalnız sözlükler + metin eşleyen testler.**

**İş:** D1 konuma bağlı 4 ifade konumsuz · D2 sayfa açıklaması: ana listelere tek cümle (özne kurum/işlev, ≤ 80 karakter, jargonsuz), mevcut 31 açıklama aynı kalıba · D3 hitap (karar D1) · D4 ad tutarlılığı (nav = H1 = iç bağlantı; "Manuel Hatırlatma"→"Hatırlatmalar", "Gelir-Gider Analizi"→"Gelir-Gider", "Çekim ekranı"→"Kura", "Gider-Gider" düzeltmesi) · D5 hata metni: tekrar düğmesi varsa "…yüklenemedi. Tekrar dene." yoksa "…yüklenemedi. Sayfayı yenileyip tekrar dene." · D6 terim sadeleştirme (veli/öğretmen yüzeylerinde): tebligat→"eksik evrak yazısı", tutanak→"kura kaydı/belgesi" (kamu sayfasında "tutanak" kalır — hukuki), salt-okunur→"yalnız görüntüleme", dekont→kalır (yaygın), portal→"veli ekranı" · D7 düğme etiketleri Başlık Düzeni; boş listede işlevsiz düğme gizlenir (B4) · D8 sınıf kartı "1 / 20 öğrenci", Öğretmen Özeti metin değerli Stat ayrımı.

**Kabul:** (1) grep: `soldan|sağdaki|aşağıdan|Gider-Gider|Manuel Hatırlatma|Çekim ekran` `src/` içinde 0 (yorum dışı); (2) her ana liste rotasında `main h1 + p` var ve ≤ 80 karakter (tarama `pageDesc`); (3) hitap: seçilen tipe aykırı ek `messages.ts`'te 0 (grep listesi planda); (4) `h1-parite-guard`, `nav-items-ozet`, `emails-sablon-paritesi` bekçileri yeşil; (5) `vitest` + e2e tam kapı yeşil; (6) `docs/audit/03-metin-envanteri.md` güncel tarihli ek bölüm (Fable, kapanışta).

### Dalga E — Yazdırma katmanı ve erişilebilirlik (1 koşu)

**Kapsam:** `styles/print.css`, `components/ui/page-header.tsx`, yeni `components/ui/yazdirma-anteti.tsx`, 8 yazdırma alanı (`children/index.tsx`, `saglik-istatistik.tsx`, `saglik-tablosu.tsx`, `evrak-ozet.tsx`, `tebligat-modal.tsx`, `hatirlatma-taslak.tsx`, `aday-karti.tsx`, `kurtarma-kodlari.tsx`; resmî yazı ve kayıt formları kendi antetini korur — yalnız tarih/kampüs paritesi), filtre şeritleri (`data-print-hidden`), `components/layout/{app-shell,admin-shell}.tsx` (atlama bağlantısı), tüm `<th>` (`scope="col"`), `features/analytics/components/grafikler.tsx` + `finans-grafikler.tsx` (eksen 12 px), `routes/on-kayit/index.tsx` (`sr-only h1`), `tests/print-alanlari.test.tsx`, `tests/design-guard.test.ts` (PageHeader kuralı), teknik-mimari §9.2 "küçük zorunlular".

**İş:** E1 `print.css`: `body:has([data-print-area]) [data-print-baslik]{display:none}` — `PageHeader` yalnız yazdırma alanı **varken** gizlenir; düz Ctrl+P'de başlık + açıklama basılır · E2 `/health` ekran içeriği yalnız `listeYazdir` iken gizli · E3 `YazdirmaAnteti` (logo · okul · kampüs · belge adı · tarih · filtre özeti · sayfa altı "Yazdıran: ad, tarih") 8 alanda · E4 yazı ailesi kuralı: resmî yazı/sözleşme/tebligat/hatırlatma = serif, liste/rapor = sans; mono yalnız kod · E5 tablo yazdırma 10.5 pt, `@page` A4 15 mm, `thead` tekrarı (var), satır bölünmez (var) · E6 filtre/araç çubukları `data-print-hidden` · E7 `scope="col"`, atlama bağlantısı, eksen yazısı 12 px, `sr-only h1`.

**Kabul:** (1) yazdırma emülasyonu: `/health`, `/children`, `/fees`, `/documents`, `/reports/:id/:date` düz Ctrl+P'de başlık + içerik var (boş sayfa yok), filtre etiketi sarkmıyor; (2) 8 alanın tamamı `YazdirmaAnteti` kullanıyor (grep), KVKK bekçisi (`print-alanlari.test.tsx`) yeşil; (3) `<th>` `scope`süz 0; (4) atlama bağlantısı ilk Tab'da görünür (Playwright); (5) tarama: 12 px altı yazı 0; (6) `tsc`/`vitest`/`build`/`lint`.

### Dalga F — Veli ve öğretmen yüzeyi (1 koşu)

**Kapsam:** `routes/portal/parent/{layout,bugun}.tsx`, `features/parent-portal/components/{portal-banner,cocuk-secici,kunye-karti,karne-karti,kisiler-karti,okul-iletisim-karti,mesajlar-karti}.tsx`, yeni `components/layout/alt-gezinme.tsx` (D3), `features/parent-portal/rotalar.ts` (alt gezinme sırası), `features/teacher-portal/components/{konusma-listesi,sohbet-akisi?}.tsx` (mobilde liste↔sohbet geçişi + geri), `routes/staff/index.tsx`, `routes/transport/index.tsx`, `routes/leave/index.tsx`, `routes/finance/analytics.tsx` (form → `Sheet`/`KatlanirBolum`, liste önce), `routes/fees/index.tsx` (ay filtresi → `Select` ay listesi), `tests/routes/*` ilgili, teknik-mimari §9.4 md.11 (veli h1 istisnası güncellenir).

**İş:** F1 veli alt sayfalarında kompakt banner (öğrenci seçici çipi) + sayfanın kendi `h1`'i (menü = H1 kuralı veliye de uygulanır) · F2 alt gezinme (mobil): Bugün · Günlük Akış · Mesajlar · Ödemeler · Menü (Sheet) · F3 öğretmen sohbeti mobilde tek panel · F4 form-önce sayfalar: liste önce, form `Sheet` ("+ Ekle" düğmesi) · F5 ay filtresi `Select`.

**Kabul:** (1) 375'te veli alt sayfalarında ilk 400 px içinde sayfa içeriği başlıyor (banner ≤ 120 px); (2) alt gezinme yalnız veli + `< md`, `aria-current`; (3) Personel/Servis/İzinler/Gelir-Gider 375'te ilk ekranda liste/özet, form `Sheet`'te; (4) `h1-parite` bekçisi yeşil, veli e2e (`veli-portal.spec`) yeşil; (5) tarama + `tsc`/`vitest`/`build`/`lint`.

### Dalga G — Platform yönetimi kabuğu (isteğe bağlı, 1 koşu)

`components/layout/admin-shell.tsx` + `/admin/*` rotalarına A/B/E kuralları (eşik `lg`, topbar, sekme, `scope`, atlama bağlantısı). Kabul: tarama `/admin/*` (platform admin fikstürü ile) 768'de taşma 0.

---

## 4 · Yapılmayacaklar

Renk tokenlarına dokunulmaz (G30 K1 prototip bire-bir + G17/G28 kontrast kararları); sidebar kimliği (§9.7) değişmez; DB/RPC/EF değişmez; rota/URL değişmez; yeni npm bağımlılığı yok; `dark:` yok; ham `<button>/<input>` yok; masaüstü (≥ 1280) yerleşimi korunur (yalnız düzeltme: çift artı, boş grafik, taşan matris).

## 5 · Kapılar

Her dalga: `npx tsc --noEmit` · `npx vitest run` (tam) · `npm run build` · `npm run lint` · `npm run ui:tara` (tarama, üç genişlik) · Dalga C/D/F'de e2e tam kapı (`db reset → test db → e2e`). Görsel doğrulama: Fable ilgili görüntüleri açık+koyu temada inceler (showcase + rotalar).

## 6 · Riskler

- Test metin eşleşmeleri (Dalga D): metin değişen her anahtar için `tests/`+`e2e/` grep'i plana yazılır; Sonnet metin eşleyen testi günceller, e2e locator kuralı (kapsayıcı/`exact`) korunur.
- `CardTitle` h2 (B5): 5 test + `getByRole('heading', {level: 3})` eşleşmeleri; plan dosya listesi verir.
- Tailwind `pointer-coarse:` varyantı (v4.1+; depo `^4.3.3`): B3 öncesi tek satırlık üretim kontrolü (Opus).
- `:has()` yazdırma kuralı: Chromium/Safari/Firefox 121+ destekli; eski Firefox'ta başlık gizlenmez (zararsız).
