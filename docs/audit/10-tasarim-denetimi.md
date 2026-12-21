# 10 · Frontend Tasarım Denetimi (G10)

**Tarih:** 2026-08-10 · **Dal:** `feat/g10-tasarim-denetimi` · **Tip:** Keşif (salt-okunur)
**Yöntem:** `frontend-design` skill ilkeleri esas alındı; kod tabanı 2 dalga × 3 paralel Sonnet
ajanla tarandı (token/bileşen/ekran-durumu envanteri + tutarsızlık/rol-ekranı/mobil-odak derin
okuması); rapor sonrası 3 ajanlık bağımsız doğrulama turu koşuldu (~110 iddia koda karşı
kontrol edildi, bulunan sayım/satır sapmaları bu sürüme işlendi). Hiçbir kaynak dosya değiştirilmedi.
**Girdi:** `docs/audit/01-bilgi-mimarisi.md` (G01). Not: G01 §3 "muhasebe rolü kodda yok"
tespiti g03 ile ESKİDİ — bugün `accounting` rolü kodda mevcut (`role-badge.tsx`, sidebar
`MUHASEBE_YOLLARI` beyaz-listesi `sidebar.tsx:61-63`, dashboard `isAccounting` dallanması).

**Brief özeti (öneriler bunu esas alır):** İLK ADIM PORTAL — anaokulu yönetimi. Yönetici +
muhasebe masaüstünde uzun oturum; öğretmen sınıfta hızlı/kısa etkileşim; veli telefonda günde
birkaç dakika. Ton: kurumsal ama soğuk değil; kullanıcılar yetişkin — "sevimli" ile "ciddi"
arasında denge.

---

## §1 · Mevcut durum envanteri

| Alan | Mevcut durum | Bulgu |
|---|---|---|
| **Renk paleti** | 49 `--color-*` token, tek dosyada (`apps/web/src/styles/app.css:7-126`), 6 grup: marka (7, `natural-sage` #12A150 merkezli), yüzey/metin (10), semantic durum (11), accent kategori/kimlik (12), sınıf rozeti (6), sidebar (3). Uygulama kodunda ham hex YOK (tek istisna showcase token tablosu — kasıtlı). | Sistem sağlam ve disiplinli. Zayıf nokta renk değil rol: `natural-beige` = `natural-surface-raised` ile aynı değer (#FFFFFF, `app.css:31-33` alias notu) — ölü token adayı. |
| **Tipografi** | 3 aile, npm'den self-hosted (`main.tsx:1-3`): Inter Variable (gövde), Nunito Variable (başlık, `h1-h6` otomatik `app.css:138-141`), JetBrains Mono Variable. 5 boyutluk özel ölçek (`text-caption` 12 → `text-display` 30px, `app.css:13-17`); Tailwind varsayılan `text-sm/lg/…` fiilen sıfır kullanım (yalnız 2 kaçak `text-xs`). | Ölçek VAR ve gerçekten uygulanıyor — nadir görülür disiplin. Ağırlık dağılımı tekdüze: `font-semibold` 449 kullanım / `font-medium` 3 — hiyerarşi neredeyse tek ağırlıkla kuruluyor, başlık-gövde kontrastı boyuta yıkılmış. Mono aile yüklü ama veri/rakam rolünde sistematik kullanılmıyor (aşağıda Y1). |
| **Boşluk sistemi** | Tailwind varsayılan ölçeği + 4 adlandırılmış istisna tokenı: `spacing-touch` 44px, `spacing-badge` 18px, `spacing-chat` 480px, `spacing-lightbox` 65vh (`app.css:97-113`). Köşeli-parantez rastgele ölçü yalnız 12 yerde, çoğu `max-h-[70vh]` türü meşru modal sınırı; rota dosyalarında sıfır. | Kural ("rastgele px yasak") büyük oranda tutuyor. Ayrı bir dikey-ritim ölçeği (sayfa bölümleri arası boşluk sözleşmesi) tanımlı değil — sayfalar çoğunlukla `gap-3`/`gap-4` civarında kendiliğinden buluşmuş (routes genelinde gap-3×90, gap-4×85, gap-6×39). |
| **Köşe yuvarlaklığı** | 5 token: 6/8/12/16/24px (`app.css:72-74,90-91`). Card = `rounded-2xl` (16). | Fiilî kullanım dağınık: elle kurulan tablo-kartları `rounded-xl` (12), Card 16, `messages/index.tsx:145` Card'ı `rounded-3xl`'e (24) EZİYOR — aynı "kart" kavramı üç yarıçapta (ayrıntı §2.1). |
| **Gölge** | 3 token: `shadow-card`, `shadow-card-hover`, `shadow-popover` (`app.css:75-76,93-94`). "Gölge az" kuralı yorumda yazılı. | Card bileşeni gölge taşır; elle kurulan 6 tablo-kartı gölgesiz — aynı ekran ailesinde kimi kart yüzer kimi düz durur (§2.1). |
| **İkon seti** | Tek kaynak `lucide-react` (107 dosyada import); başka paket ve satır-içi `<svg>` yok (grep 0). | Tam tutarlı — bulgu yok. |
| **Bileşen varyantları** | `components/ui/` 36 dosya; Button 4 variant × 3 size, Badge 5 tone (kilitli), Stat 4 tone, form seti (Input/Select/Textarea/Checkbox/Switch/Radio) tek `error` ekseniyle uyumlu; 36 bileşenin TAMAMI showcase'te sergili. | Kütüphane eksiksiz; sorun kütüphanenin YANINDAN geçilmesi: `DataTable` üründe hiç kullanılmıyor (yalnız showcase), 12 rota tablosu ham `<table>` (§2.4); `PageHeader` rotalardan doğrudan değil `PageContainer title=` üzerinden geliyor — `yakinda.tsx:29` title vermeden kendi `<h1>`'ini basıyor. |
| **Animasyon/geçiş** | 2 keyframe (`fadeIn`, `fadeInUp`) + `hover-lift`; 18 dosyada `transition-*` (çoğu yalnız renk); `prefers-reduced-motion` global sıfırlama (`app.css:162-168`). | Yoğunluk düşük ve saygılı — doğru taraf. Ancak hareket hiçbir yerde ANLAM taşımıyor (durum değişimini, kaydetmeyi, sıralamayı anlatan tek bir orkestre edilmiş an yok) — kişiliksiz değil, kişilik fırsatı kullanılmamış. |
| **Mobil uyum** | Veli portalı `grid-cols-1 → lg:grid-cols-3` (`parent.tsx:160`) telefonda temiz tek kolon; yoklama satırı 640-1023px aralığı için bilinçli mühendislik (`attendance-row.tsx:105-119` yorumu); sidebar <768px'te Sheet'e gömülü (`topbar.tsx:112-151`). | 29 rota dosyasında SIFIR breakpoint sınıfı; bunların 17'si veri-yoğun ekran (children, fees, staff, lottery, transport…). Tablolar mobilde yalnız yatay kaydırma — kolon gizleme (`hidden sm:table-cell`) kod genelinde 0 eşleşme (§3.2). |
| **Boş durum ekranları** | `EmptyState` bileşeni yaygın ve tutarlı; DataTable'da `emptyState` prop ZORUNLU. | Auth/akış sayfalarında (`verify-email`, `no-organization`, `subscription-expired`) görünür başlık EmptyState'in `<p>`'sinden geliyor, `<h1>` yok — G01 6.5b ile aynı tespit, tasarım tarafı da doğruladı. |
| **Yükleniyor durumları** | `Skeleton` bileşeni + sayfa kalıpları (dashboard 3×`h-28`, fees 3×`h-11`); Button `loading` prop'u spinner + sr-only metin. | Kalıp tutarlı; ancak iskelet blokları gerçek yerleşimi taklit etmiyor (dashboard'da 3 eş dikdörtgen ≠ şerit+rozet+kart yapısı) — içerik geldiğinde yerleşim zıplıyor. |
| **Hata durumları** | `EmptyState` + "Tekrar dene" kalıbı yaygın (örn. `dashboard.tsx:133-152`, `parent.tsx:98-108`); 29 rotada açık `yetkisiz` dalı. | 4-durum kuralı büyük oranda uygulanmış. İstisnalar belgeli/bilinçli: `yakinda.tsx` (statik), `reports/view.tsx:18-24` (yetkisiz↔boş bilinçli birleşik), `dashboard.tsx:47` (her role açık). |

> *REVİZYON 2026-08-18, G28 Adım 5:* bu satır TARİHÎ BİR DENETİM ANI —
> düzeltilmiyor, yalnız güncel gerçekle bağlanıyor. `yakinda.tsx` istisnası
> artık ÖLÜ (rota tamamen kaldırıldı, Aşama 15'te — bkz. CLAUDE.md "ESKİ
> UYGULAMA TAMAMEN SÖKÜLDÜ"). Kodda yazılı GERÇEK istisnalar bugün itibarıyla:
> `dogrula.tsx:48` (herkese açık, rol/izin ekseni yok) · `auth/dogrulama.tsx:29`
> · `mfa-kurulum.tsx:30` (ikisi de "rol-boyutsuz" — erişim tamamen guard'ların
> AAL/faktör kontrolüyle belirlenir, ekranın kendi bir izin dalı yok).

**Genel teşhis:** Token altyapısı ve bileşen kütüphanesi bir tasarım sisteminden beklenenin
üstünde disiplinli. Sorun sistemin YOKLUĞU değil, iki başka şey: (1) sistemin yanından geçen
elle kurulmuş kopyalar (kart/tablo/sekme), (2) sistemin bir KİMLİK üretmemesi — mevcut görünüm
"temiz, yeşil, genel bir SaaS"; anaokuluna, "İlk Adım" adına ya da dört farklı kullanım
bağlamına özgü tek bir hatırlanır karar yok.

---

## §2 · Tutarsızlık listesi (aynı işi yapan bileşenler farklı görünüyor)

| # | Bileşen/desen | Kaç farklı varyant | Nerelerde | Öneri |
|---|---|---|---|---|
| 1 | **Kart** | 3 yarıçap + gölgeli/gölgesiz | Card `rounded-2xl`+gölge; elle tablo-kartı `rounded-xl` GÖLGESİZ, birebir aynı sınıf dizisi 7 dosyada kopya (`admin/organizations.tsx:141`, `fees/plans.tsx:146`, `fees/index.tsx:272`, `children/index.tsx:211`, `settings/members.tsx:262`, `lottery/applications.tsx:387`, `features/children/components/muhasebe-liste.tsx:52`); `assistant.tsx:131,143,178` 3 elle kart (`rounded-lg/xl` karışık); `messages/index.tsx:145` Card'ı `rounded-3xl`'e eziyor | Tek karar: tablo sarmalayıcısı da Card olsun (veya `Card variant="flush"`); `messages` override'ı kaldırılsın. design-guard'a "rounded-* + border + bg-natural-surface-raised elle kurulamaz" kuralı eklenebilir |
| 2 | **Büyük-sayı (istatistik) kartı** | 3 iç düzen + 2 tipografi boyu | `Stat` (dashboard `dashboard.tsx:249-254`, finans `finans-istatistik.tsx:22-47`) standart; `saglik-istatistik.tsx:49-78` ve `evrak-ozet.tsx:40-85` AYNI ızgarada Stat + elle-kart karışımı (4'lü gridde 2 farklı iç düzen — iki feature'da bağımsızca aynı tutarsızlık); büyük sayı `stat.tsx:30`'da `text-display`, `saglik-istatistik.tsx:116`'da `text-title` | "Sayı gösteren kart = Stat" kuralı; aksiyon kartı ızgara DIŞINA alınsın ya da `Stat`'a `action` yuvası eklensin |
| 3 | **Sekme** | 3 görsel dil | (a) Radix `ui/tabs.tsx` nötr hap — `children/detail.tsx:349-358`, `calendar`, `settings/*`; (b) `SettingsTabs` aynı dilin bilinçli NavLink kopyası (`settings-tabs.tsx:11` yorumu); (c) `SekmeCubugu` yeşil DOLGULU hap + `rounded-t-2xl` — `announcements/sekme-cubugu.tsx:56-61` ("kaynağın stili BİLEREK KULLANILMAZ" yorumu `:17`) + aynı desenin kopyası `teacher-portal/sekme-cubugu.tsx` | Ürün tek sekme diline insin. Öneri: (c)'nin dolgulu-aktif hâli daha okunur — (a)/(b)'ye taşınıp tek bileşende toplanmalı; URL'e sekme durumu yazma kararı G01 6.6 ile birlikte ele alınmalı |
| 4 | **Tablo** | 2 sistem (biri hiç kullanılmıyor) | `DataTable` (TanStack, boş/yükleniyor/44px satır hazır) YALNIZ showcase'te; rota katmanında 11 dosyada ham `<table>` (tümü `overflow-x-auto` içinde, sınıfları el ile birebir kopya; feature bileşenleriyle birlikte 18 dosyada 21 adet — feature katmanında 3'ü sarmalayıcısız: 2 yazdırma tablosu + `belge-govde.tsx:333` Dialog önizlemesinde yatay koruması yok) | En büyük tekilleştirme fırsatı: ya DataTable rotalara yayılır ya ham tablo kalıbı `components/ui/table.tsx`'e çekilir — ikisi birden yaşamasın |
| 5 | **Tarih gösterimi** | 3 teknik, 12+ kopya | (a) `date-fns format` — `children/messages.ts:244-247`'deki `formatTarih` 6 dosyaya import (5'i başka feature'dan — yanlış feature'da yaşayan ortak yardımcı); (b) `Intl.DateTimeFormat('en-GB')` parça-çıkarma hilesi 9 dosyada 12 bağımsız kopya; (c) `Intl…('tr-TR')` doğrudan — 6+ dosya. Para tarafı TERSİNE örnek: tek `formatTutar` (`packages/shared/src/fees.ts:144`) her yerde | `packages/shared`'a tek `formatTarih` ailesi; `en-GB` hilesi kaldırılsın. Görsel çıktı bugün bile aynı OLMAYABİLİR (teknik farklar) — birleştirme görsel tutarlılık işidir, refactor değil |
| 6 | **Form zemini** | 2 dil | `child-form.tsx:135-268` 3 bölümlü Card'lı gruplama; `settings/organization.tsx:185-205` + `settings/profile.tsx:97-107` çıplak form (kartsız, gruplama yok) | Ayarlar formları da tek Card'a alınsın; 4+ alan = bölüm başlığı kuralı |
| 7 | **Sayfa başlığı** | 3 kaynak | `PageContainer title=` (34 rota); auth sayfaları ham `<h1>` (`login.tsx:33` vb.); `yakinda.tsx:29` PageContainer İÇİNDE ama title'sız kendi `<h1>`'i | `yakinda.tsx` title prop'una geçsin; auth kabuğuna ortak başlık parçası. G01 6.5a'daki "her ekranda çift h1" (sidebar okul adı da `<h1>`, bugün `sidebar.tsx:290` — G01'deki 274 referansı kaymış) kökten çözülmeli: sidebar'ınki `<p>`/`<div>` olmalı |

Olumlu bulgu (ihlal ARANDI, bulunamadı): Badge 5-tone sınırı korunuyor; kategori/kimlik
etiketleri (`ClassBadge`, `RoleBadge`) accent-pill ilkesine uygun, semantic tone'a kaçak yok
(76 `Badge tone=` çağrısı — showcase hariç ~68 — tarandı); `dark:` öneki sıfır; routes altında ham `<button>`/`<input>` sıfır.

---

## §3 · Öncelikli sorunlar (kullanılabilirlik — görsellikten önce)

Sıralama etki × yaygınlık.

1. **44px altı dokunma hedefleri, en sık kullanılan yerlerde.** `Button size="sm"` = 32px
   (`button.tsx:24-28`) ve tam da mobil-kritik noktalarda seçilmiş: hamburger menü butonu
   (<768px'te HER sayfada, `topbar.tsx:114-116`), tablo satır-eylem ikonları (`fees/index.tsx:402-410`,
   `saglik-tablosu.tsx:341-368` satır başına 3 adet, `personel-listesi.tsx:153-163`,
   `guzergah-listesi.tsx:231-286`), `DropdownMenuItem` 36px (`dropdown-menu.tsx:40` — sağ üst
   kullanıcı menüsü her rotada). Karşı örnek kendi kodunda: `AttendanceToggle` 44px'i yorumla
   garanti ediyor (`attendance-toggle.tsx:47`). Tek satırlık düzeltmeler değil — "satır içi eylem
   deseni" kararı gerekiyor (bkz. §6).
2. **Mobilde tablolar yalnız yatay kaydırıyor.** 7 kolonlu `children` ve `fees` tabloları
   (`children/index.tsx:211-230`, `fees/index.tsx:272-298`) telefonda kaydırma tüneline dönüşüyor;
   kolon gizleme kod genelinde hiç yok. 29 rota dosyasında sıfır breakpoint sınıfı — bunların
   17'si veri-yoğun ekran. Veli telefonda yalnız portalda yaşadığı için ana mağdur İNCE kullanım:
   yöneticinin telefondan bakması, öğretmenin tablette liste açması. (Olumlu istisna:
   `personel-listesi.tsx` tablo değil responsive kart listesi; `lottery/draw.tsx:249` yorumu
   375px'te tabloyu BİLEREK karta çevirmiş — doğru refleks, genelleşmemiş.)
3. **Muhasebenin ana ekranı yönsüz.** `/fees` ilk 3 saniyede filtre şeridi + çıplak tablo
   (`fees/index.tsx:220-298`) — geciken toplam, bu ay tahsilat gibi özet YOK (o sayılar yalnız
   dashboard'da, `dashboard.tsx:272-288`). Aynı verinin iki sayfada iki farklı görsel bütçesi var;
   asıl çalışma sayfası fakir olan (§5 muhasebe).
4. **Birincil eylem hiyerarşisi çoğullanıyor.** Satır-başına-primary deseni: `lottery/draw.tsx:207+276`
   (header primary + her taslak satırda "Kilitle ve Çek"), `izin-listesi.tsx:140` (N bekleyen talep
   = N primary "Onayla"), `evrak-matrisi.tsx:285` (her eksik-evraklı satırda primary; üst özette
   ayrıca tekil primary "Yazdır", `evrak-ozet.tsx:77`). Tablo içi eylemler
   secondary/ghost olmalı; primary sayfada tek kalmalı.
5. **Odak görünürlüğü: iki strateji.** Form/buton ailesi tutarlı `focus-visible:outline-2
   outline-natural-accent`; ama `SelectItem` (`select.tsx:80`) ve `DropdownMenuItem`
   (`dropdown-menu.tsx:40`) yalnız zemin-rengi highlight — halka yok. Klavye kullanıcısı menü
   içinde "nerede olduğunu" kontrast düşükse kaybeder. (Dialog/Sheet kökündeki `outline-none`
   sorun değil — kapatma butonları halkalı.)
6. **İskelet ekranlar yerleşimi taklit etmiyor.** Dashboard 3 eş blok (`dashboard.tsx:121-131`)
   → içerik gelince şerit+rozet+kart yapısına zıplıyor. Uzun oturumda küçük, günde-birkaç-dakika
   veli kullanımında oransal olarak büyük rahatsızlık.
7. **Bilgi-mimarisi kaynaklı görsel yükler (G01'den devir, tasarım tarafı doğrulandı):**
   öğretmenin menüde görüp açamadığı 4 kilitli sayfa (G01 6.2); menü etiketi ≠ H1 12 yerde
   (G01 6.4 — "Aidat Yönetimi"→"Faturalar" gibi sözcük DEĞİŞİMLERİ yön duygusunu bozar);
   veli portalında ilk viewport'a giren 2 "Yakında" ölü kartı (`parent.tsx:164-173` sol kolon
   sırası: Künye → QR* → Bildirim* → İletişim — telefonda tek kolonda bu sıra aynen akar).
8. **Koyu temada override edilmeyen 20 renk tokenı.** 11 semantic + 6 sınıf rozeti + 2 marka
   tonu (`natural-sage-deep`, `natural-sage-warm-hover`) + kasıtlı-tema-bağımsız `natural-on-accent`
   `.dark`'ta açık-tema hex'iyle kalıyor (`app.css:173-205` bloğunda yoklar) — G05 tema
   denetiminin kök-neden bulgusuyla birebir aynı; burada yalnız kayıt, iş G05 paketinde.

---

## §4 · Tasarım yönü önerisi — üç yön

Üçü de mevcut token altyapısının ÜSTÜNE kurulur (yeni paket/framework yok; üç font ailesi —
Inter, Nunito, JetBrains Mono — zaten yüklü, yönler bunların KULLANIMINI değiştirir). Üç yön
bilinçli olarak üç kullanım bağlamından türetildi; birbirinin alternatifi olduğu kadar,
yüzey-başına kompoze edilebilirler (karar kullanıcının — dayatma yok).

### Yön 1 · "Mühürlü Defter" — kurumun defteri gibi güven veren yoğun-veri dili

**Tez:** Anaokulu bir kurumdur; para, evrak ve kayıt ekranları iyi tutulmuş bir okul defterinin
ciddiyetini ve okunaklılığını taşımalı — sevimlilik burada değil, karşılama yüzeylerinde.

**Renk paleti** (mevcut tokenların üstüne dar bir "defter" katmanı):

| Ad | Hex | Rol |
|---|---|---|
| `koyu-çam` | `#1B3A2D` | mürekkep: başlık/tablo metni, nav zemini |
| `defter-yeşili` | `#12A150` | mevcut marka yeşili — yalnız eylem/vurgu |
| `kese-kağıdı` | `#F3EFE6` | sayfa zemini (mevcut `natural-cream`'den bir tık sıcak) |
| `hesap-altını` | `#A97B1F` | muhasebe vurgusu: tutar başlıkları, özet şeridi (mevcut `natural-gold`'un koyulaştırılmışı) |
| `mühür-kızılı` | `#9E2B25` | yalnız "gecikmiş/iptal" mühürleri — danger'dan ayrı, damga dili |
| `çizgi` | `#D8D2C4` | tablo yatay çizgileri |

**Tipografi (3 rol):** Display = Inter 600 (Nunito başlıklardan ÇEKİLİR — yuvarlak Nunito
karşılama yüzeylerine saklanır, veri ekranı ciddileşir); Body = Inter 400/15px (mevcut);
**Veri/rakam = JetBrains Mono 500 + `tabular-nums`** — tutar, tarih, TC/telefon kolonları
mono ve sağa hizalı. Bugün yüklü ama âtıl olan üçüncü ailenin işe koşulması bu yönün bel kemiği.

**Düzen yaklaşımı:**

```
┌──────────┬───────────────────────────────────────────────────┐
│          │ Aidat Yönetimi              [Planlar] [Fatura Üret]│
│ KOYU ÇAM │───────────────────────────────────────────────────│
│ SİDEBAR  │ GECİKEN ₺12.400 · BU AY ₺48.250 · BEKLEYEN 14     │ ← altın özet şeridi
│          │───────────────────────────────────────────────────│
│ ikon +   │  Çocuk          Plan     Vade      Tutar    Durum │
│ etiket   │ ───────────────────────────────────────────────── │ ← yalnız yatay çizgi,
│          │  Ali Kaya       Tam gün  05 Eyl   4.500,00 ⟨ÖDENDİ⟩│   dikey çizgi yok
│ altta:   │ ───────────────────────────────────────────────── │
│ rol kartı│  Zeynep Ak      Yarım    05 Eyl   2.250,00 ⟨GECİKTİ⟩│ ← mono, sağa hizalı
└──────────┴───────────────────────────────────────────────────┘
```

**İmza öğesi:** **Mühür-rozet** — ödeme/onay durumları düz badge yerine hafif döndürülmüş,
çift-çizgili çerçeveli "damga" görünümlü rozet (⟨ÖDENDİ⟩). Okul evrakının dünyasından gelen,
tabloya kişilik veren tek dokunuş; Badge tone sözleşmesini bozmaz, yalnız biçim değişir.

**En iyi çalıştığı kullanıcı:** Yönetici + muhasebe (masaüstü, uzun oturum, yoğun tablo).

### Yön 2 · "Patika" — İlk Adım'ın adını arayüze işleyen yolculuk dili

**Tez:** Ürünün adı "İlk Adım" ve yönettiği her şey aslında bir yolculuk (başvuru→kura→kayıt→
evrak→gelişim) — arayüz bu adımları görünür bir patika olarak çizsin, marka adı dekor değil
yapı olsun.

**Renk paleti:**

| Ad | Hex | Rol |
|---|---|---|
| `çam` | `#1E5B3F` | metin/başlık koyusu |
| `filiz` | `#46C97D` | tamamlanan adım, ilerleme (mevcut `natural-sage-light`) |
| `bal` | `#E3A72F` | sıradaki adım vurgusu, sıcaklık |
| `gök` | `#5B9BD0` | bilgi/veli iletişim yüzeyleri |
| `süt` | `#FBF9F4` | zemin |
| `kum` | `#E7DFCF` | pasif adım, ayraçlar |

**Tipografi (3 rol):** Display = **Nunito 700, bugünkünden bir kademe BÜYÜK ve yuvarlak
hâliyle sahiplenilmiş** (bugün Nunito başlıklarda ama 600 ağırlıkla Inter'den zor ayrışıyor —
449 `font-semibold`'luk tekdüzeliğin ilacı); Body = Inter 400; Veri = Inter 600 +
`tabular-nums` (mono değil — bu yön sıcaklık tarafında).

**Düzen yaklaşımı:**

```
┌────────────────────────────────────────────────────────┐
│ Ayşe'nin yolculuğu   ●──●──◐──○──○   Evrak 2/4 eksik  │ ← patika şeridi
│                    kayıt kura evrak sağlık sınıf       │   (sayfanın tepesi)
├───────────────────────┬────────────────────────────────┤
│ BUGÜN                 │ Mesajlar (2 yeni)              │
│ ┌───────────────────┐ │ ┌────────────┐ ┌────────────┐  │
│ │  Yoklama al       │ │ │ Galeri     │ │ Aidat      │  │
│ │  (büyük kart)     │ │ └────────────┘ └────────────┘  │
│ └───────────────────┘ │ Duyurular · Etkinlikler        │
└───────────────────────┴────────────────────────────────┘
```

**İmza öğesi:** **Adım-patikası** — nokta/ayak-izi ilerleme şeridi; onboarding'de, çocuk
detayında (evrak/sağlık/kayıt tamamlanması), veli portalının tepesinde ("çocuğunuzun bu haftası")
aynı bileşen. Ürünün her rolünde aynı görsel imza: "neredeyiz, sırada ne var".

**En iyi çalıştığı kullanıcı:** Veli (telefon, günde birkaç dakika — tek bakışta durum) ve
öğretmen portalı; yönetici karşılama yüzeyleri.

### Yön 3 · "Avuç" — sınıf içinde tek elle, bakmadan kullanılan tablet dili

**Tez:** Öğretmen bu uygulamayı masada değil ayakta, 20 çocuğun ortasında kullanır — ekran
parmak ucuyla değil AVUÇLA çalışmalı: her hedef ≥48px, durumlar renk bloklarıyla, metin
ikincil.

**Renk paleti** (durum renkleri = arayüzün kendisi):

| Ad | Hex | Rol |
|---|---|---|
| `gece-çamı` | `#0F3D2E` | başlık çubuğu, metin |
| `tebeşir` | `#FFFFFF` | kart zemini |
| `geldi` | `#1B9E4B` | seçili "geldi" bloğu |
| `gelmedi` | `#C0392B` | seçili "gelmedi" bloğu |
| `geç` | `#D98E04` | seçili "geç" bloğu |
| `izinli` | `#2E6FBF` | seçili "izinli" bloğu |

(Dördü mevcut semantic ailesinin dokunma-yüzeyi tonlarına oturur; yeni kavram değil, mevcut
`AttendanceToggle` sözleşmesinin — 4 sabit durum, `attendance-toggle.tsx:6-10` — görsel
büyütülmesi.)

**Tipografi (3 rol):** Display = Nunito 700 (sınıf adı, tek satır); Body = Inter 500 —
normalden bir ağırlık YUKARI (kol mesafesinden okunurluk); Veri = Inter 700 `tabular-nums`
büyük sayaçlar (14/20). 12px `text-caption` bu yüzeyde YASAK — en küçük boy 15px.

**Düzen yaklaşımı:**

```
┌────────────────────────────────────────────────┐
│ Papatya Sınıfı — Yoklama              14/20 ✓  │ ← yapışkan başlık + canlı sayaç
├────────────────────────────────────────────────┤
│ ┌────────────────────────────────────────────┐ │
│ │ (foto) Ali Kaya                            │ │
│ │ [ GELDİ ][ GELMEDİ ][  GEÇ  ][ İZİNLİ ]    │ │ ← her segment ≥48px,
│ └────────────────────────────────────────────┘ │   seçili olan DOLU renk
│ ┌────────────────────────────────────────────┐ │
│ │ (foto) Zeynep Ak                           │ │
│ │ [ GELDİ ][ GELMEDİ ][  GEÇ  ][ İZİNLİ ]    │ │
│ └────────────────────────────────────────────┘ │
├────────────────────────────────────────────────┤
│        [ Tümünü Geldi İşaretle ]  [ Bitir ]    │ ← alt eylem çubuğu (başparmak bölgesi)
└────────────────────────────────────────────────┘
```

**İmza öğesi:** **Dolu-blok durum seçici + canlı sayaç** — seçim yapıldıkça başlıktaki
14/20 sayacının tek küçük sıçramayla artması (uygulamadaki TEK anlamlı animasyon bu olur;
`prefers-reduced-motion`'da sayı sadece değişir). Öğretmenin günde 2 kez yaşadığı 30 saniyeyi
ürünün en iyi anına çevirir.

**En iyi çalıştığı kullanıcı:** Öğretmen (sınıf, tablet 640-1024px, ayakta/hızlı); yoklama
dışında ilaç-takibi ve kapı giriş-kontrol yüzeylerine genişler.

---

## §5 · Rol bazlı ana ekran değerlendirmesi (ilk 3 saniye)

### Yönetici (owner/admin) — `/` (`dashboard.tsx`)

- **Şu an görüyor (sırayla):** iskelet → (varsa) abonelik uyarı şeridi (`:209-225`) → bugünkü
  yoklama 4'lü Badge şeridi (`:240-247`) → 3 Stat (Aktif Çocuk/Sınıf/Personel, `:249-254`) →
  (varsa) raporsuz-sınıf uyarısı (`:258-270`) → (varsa) aidat 2 kartı (`:272-288`) → duyurular
  (`:301`). Sabit birincil eylem yok.
- **İlk 3 saniyede ne görmeli:** "Okulum şu an nasıl?" tek bakış: bugünkü yoklama TAMAMLANMA
  durumu (kaç sınıf girdi/girmedi — bugün yalnız sayı rozetleri var, eksik sınıf bilgisi ayrı
  uyarı kartına saklı), geciken aidat toplamı, bekleyen işler (onaysız izin, eksik evrak).
  Değerlendirme: içerik büyük oranda DOĞRU seçilmiş; sorun hiyerarşi — kritik olan (raporsuz
  sınıf, geciken para) koşullu kartlarda aşağıda, her gün aynı olan (Aktif Çocuk sayısı) en
  üstte sabit. Ters çevrilmeli: istisnalar üste, envanter sayıları alta.

### Öğretmen — `/` + `/portal/teacher`

- **Şu an görüyor:** dashboard'da "Sınıflarım" başlığı + yoklama rozetleri + 3 Stat (üçüncüsü
  Bugünkü Rapor) + "Yoklama"/"Rapor" İKİNCİL butonları (`dashboard.tsx:290-299`); portalda 6
  sekmeli şerit, varsayılan sekme **Mesajlar** (`teacher.tsx:73`, İlkadım'daki `attendance`
  varsayılanından bilinçli değişim `:19-21`).
- **İlk 3 saniyede ne görmeli:** Sabah rutini: "sınıfımın yoklaması alındı mı → al" tek büyük
  eylem. Bugün bu eylem ikincil buton; portalda ise varsayılan sekme mesajlaşma. Mesaj-öncelikli
  varsayılan bilinçli bir karar ama sınıf-içi kullanım bağlamıyla (brief) çelişiyor — en azından
  gün içi saate göre (sabah=yoklama) veya yoklama-alınmamışsa-yoklama kuralı düşünülmeli.
  Yön 3 "Avuç" bu ekranın hedef hâli.

### Muhasebe (accounting) — `/` + `/fees`

- **Şu an görüyor:** dashboard'da yoklama rozetleri ve öğrenci istatistikleri GİZLİ
  (`!isAccounting`, `dashboard.tsx:240` + `:235-239` yorumu) — kalan: (varsa) aidat 2 kartı +
  duyurular; yani muhasebenin dashboard'u yarı boş. `/fees`'te ise özet SIFIR: filtre şeridi +
  çıplak tablo (`fees/index.tsx:220-298`), başlık eylemleri "Planlar"+"Fatura Üret" (`:211-218`).
- **İlk 3 saniyede ne görmeli:** Parasal durum özeti: geciken toplam ₺, bu ay tahsilat,
  bekleyen fatura sayısı, süresi yaklaşanlar — sonra tablo. Dört rol içinde ana-ekranı en zayıf
  rol bu: dashboard'u budanmış, çalışma sayfası özetsiz. En az işle en çok etki alınacak yer
  (bkz. §6.1): dashboard'daki 2 aidat kartı `/fees`'in tepesine de gelsin (Yön 1'in altın
  özet şeridi).

### Veli — `/portal/parent`

- **Şu an görüyor:** degrade karşılama banner'ı (Hoş geldin + çoklu-çocuk seçici,
  `portal-banner.tsx:20-40`) → telefonda TEK kolon halinde sırayla: Künye → **QR (Yakında)** →
  **Bildirim (Yakında)** → Okul İletişim → Karne → Mesajlar → Galeri → Aidat → İlaç → Gelişim →
  Mazeret → Kişiler → Servis → KVKK → Duyurular/Etkinlikler (`parent.tsx:160-229`).
- **İlk 3 saniyede ne görmeli:** "Çocuğum bugün nasıldı + bana bir şey düştü mü": bugünkü
  yoklama/rapor durumu, okunmamış mesaj, yaklaşan aidat. Bugün ilk telefon-viewport'una statik
  Künye ve İKİ "Yakında" ölü kartı giriyor; canlı içerik (Mesajlar, Aidat) 4-6 kart aşağıda.
  Kart SIRASI telefonda ters — masaüstü iki-kolon düzeni tek kolona indirilirken "sol sütun
  önce" kuralı içerik önceliğini ezmiş. Kısa vade: sıra değişimi (yakında-kartları en alta,
  Mesajlar/Aidat/bugün-özeti üste). Orta vade: G02'den beri açık "veli sayfası menülere
  bölünsün" kararıyla birleşir; Yön 2'nin patika şeridi bu ekranın tepesine "bugün" özetini verir.

---

## §6 · Uygulama sırası

### Az iş / çok etki

| # | İş | Kapsam | Bağlantı |
|---|---|---|---|
| 1 | `/fees` tepesine özet şeridi (geciken ₺ / bu ay ₺ / bekleyen N — dashboard'daki mevcut sorgular yeniden kullanılır) | 1 dosya + mevcut Stat | §3.3, §5-muhasebe |
| 2 | Veli portalı kart sırası: "Yakında" kartları en alta, Mesajlar/Aidat üste | `parent.tsx` dizilim | §5-veli |
| 3 | Elle kart div'leri → Card (7 tablo-kartı + assistant 3 + messages override temizliği) | 9 dosya, sınıf değişimi | §2.1 |
| 4 | Büyük-sayı tekleştirme: `saglik-istatistik` + `evrak-ozet` ızgaraları Stat'a | 2 dosya | §2.2 |
| 5 | Dokunma hedefleri: `DropdownMenuItem` h-9→h-11; hamburger + satır-eylem ikonları sm→md (44px); satır-içi primary'ler secondary'ye | ui 1 dosya + ~6 tüketici | §3.1, §3.4 |
| 6 | `SelectItem`/`DropdownMenuItem`'a focus-visible halka | 2 dosya | §3.5 |
| 7 | Menü etiketi ↔ H1 hizalama (G01 6.4 listesindeki 12 çift — sözcük birliği kararı + i18n güncellemesi) | metin işi | §3.7 |
| 8 | Sidebar okul adı `<h1>` → `<p>` (çift-h1 kökü) + `yakinda.tsx` PageContainer title'a geçiş | 2 dosya | §2.7 |
| 9 | Dashboard iskeletlerini gerçek yerleşime benzetme | 2-3 dosya | §3.6 |

### Çok iş / çok etki

| # | İş | Neden büyük | Bağlantı |
|---|---|---|---|
| 1 | **Tablo sistemi kararı:** DataTable'ı üretime yaymak YA DA ham kalıbı `ui/table`'a çekmek + mobil strateji (kolon gizleme / karta çevirme — `lottery/draw` örneği genelleştirilir) | 12 rota + davranış eşitliği testleri | §2.4, §3.2 |
| 2 | **Sekme dilinin tekleştirilmesi** (3 dil → 1) + sekme durumunun URL'e yazılması | 3 bileşen ailesi + G01 6.6 derin-link işi | §2.3 |
| 3 | **Tarih biçimlendirmenin `packages/shared`'a merkezileştirilmesi** (3 teknik → 1; `en-GB` hilesinin sökümü) | 20+ dosya, görsel regresyon kontrolü | §2.5 |
| 4 | **Rol bazlı dashboard revizyonu** (yönetici: istisnalar üste; öğretmen: tek büyük eylem; muhasebe: parasal özet) — seçilen tasarım yönüyle birlikte | ürün kararları + 3 ekran | §5 |
| 5 | **Yön uygulaması:** seçilen yönün (veya yüzey-başına kompozisyonun) token + bileşen katmanına işlenmesi (imza öğeleri: mühür-rozet / patika / dolu-blok yoklama) | tasarım sistemi sürümü | §4 |
| 6 | **Veli portalının bölünmesi** (G02 kararı) + patika/bugün-özeti tepesi | IA + rota + tasarım birlikte | §5-veli |
| 7 | Koyu tema 20 token override paketi | G05'in işi — burada yalnız sıra kaydı | §3.8 |

---

## Kabul kriterleri durumu

- [x] Üç tasarım yönü de renk (4-6 adlandırılmış hex) + tipografi (3 rol) + ASCII wireframe + imza öğesi + hedef kullanıcı içeriyor (§4)
- [x] Kullanılabilirlik sorunları (§3) görsel önerilerden (§4) ayrı listelendi
- [x] Dört rolün ana ekranı ayrı ayrı değerlendirildi (§5 — accounting rolü güncel koduyla)
- [x] Hiçbir kaynak dosya değişmedi (kapanışta `git status` ile kanıtlandı; görev öncesinden gelen `CLAUDE.md` değişikliği ve `docs/gorev-kartlari/` bu görevin dışındadır)

**Kapsam dışı bulgular:** (1) `DataTable`/`Pagination`/`PageHeader` üründe hiç ya da neredeyse
hiç kullanılmıyor — ölü kod değil ama "kütüphane-üretim kopukluğu" izlenmeye değer. (2)
`children/messages.ts`'teki `formatTarih`'in 9 dosyadan cross-import edilmesi mimari sınır
ihlali (feature→feature bağımlılığı). (3) `natural-beige` tokenı açık temada
`natural-surface-raised` ile birebir aynı — sadeleştirme adayı. (4) G01 raporu §3'ün
"muhasebe rolü yok" tespiti g03 sonrası eskidi — G01'e revizyon notu düşülebilir.
