# İlkadım Tasarımına Dönüş + Modül Paritesi — Aşama 16 Tasarımı

Onay: kullanıcı, 2026-08-04. Bağlayıcı çerçeve: teknik-mimari.md §9 (tasarım sistemi —
bu spec'le REVİZE edilir), §14 (v1.1 kapsamı), §4/§7 (çok kiracılılık, her modül için).

## ⚠️ KLON REVİZYONU (2026-08-04, Dalga 0 sonrası — kullanıcı talimatı, BAĞLAYICI)

Dalga 0'ın yerel görsel doğrulamasında kullanıcı kapsamı KESKİNLEŞTİRDİ: "İlkadım'ın
tema/menü/içerik şablonlarının TAMAMI en ince ayrıntısına kadar KLONLANACAK — görünüşler,
menüler ve içerikler birebir aynı olacak." Bu, Dalga 0'ın "İlkadım dili + yeni ürünün
öğeleri" eşlemesini GEÇERSİZ kılar. Yeni bağlayıcı ilkeler:

1. **Tek doğru görsel kaynak = canlı site** (`ilkadim.netlify.app` CSS'i + git `5452a44`
   kaynak kodu). STYLE_GUIDE.md DEĞİL — o belge fiili görünümü değil hedeflenen sistemi
   anlatıyordu; "soluk renk" şikayetinin kökü de bu (canlı zemin `#F4FAF6` nane yeşili,
   bizde `#F6F3ED` krem kalmıştı; `--theme-primary-light #46C97D` ve `--theme-dark-text
   #16241C` hiç taşınmamıştı). *(kaynak commit netleştirmesi 2026-08-05: canlı yayın =
   `4ff0a4c`; `a4ec366~1` yalnız canlıyla çelişmediğinde kullanılır)*
2. **Renkler %100 birebir** (kullanıcı kararı): canlı CSS'teki TÜM açık+koyu değerler
   aynen alınır — **AA-altı kalanlar DAHİL** (`natural-accent` `#047857`→`#059669`'a
   GERİ döner; 2026-07-27 "AA düzeltmesi doğuşta" kararı bu noktada BİLİNÇLİ olarak
   geri alınır, §19'a işlenir). Ham-hex yasağı korunur: tüm değerler token'dan akar.
3. **Menü birebir — 22 sekme + 6 kategori, İlkadım'ın TAM etiketleriyle, İLK GÜNDEN**
   *(düzeltme notu, task-7-report.md: canlıda görünen 21 — 22. anahtar `telemetry`
   yalnız demo+dev modundaydı, klona alınmadı; bkz. teknik-mimari.md §9.7)*:
   Genel Durum · Öğretmen Portalı · Veli Portalı & Durum (üst blok) — Kayıt & Yerleştirme
   (Başvurular & Bekleme · Öğrenci Kayıt · Kura & Sınıf Dağıtımı · Şube & Öğretmenler) —
   Öğrenci İzleme (Evrak Takibi · Sağlık & Özel Durum) — Finans & Muhasebe (Aidat
   Yönetimi · Gelir-Gider Analizi · Manuel Hatırlatma Gönder · Otomatik Hatırlatma
   Kuralları) — Personel & Servis (Personel & Vardiya · İzin Yönetimi · Servis & Taşıma) —
   İletişim & Takvim (Duyurular & İletişim · Mesaj Merkezi · Eğitim Takvimi) — Okul
   Yönetimi (Şube Karşılaştırma · Sistem Ayarları). Modülü henüz olmayan sekme
   **"Yakında" ekranı** gösterir (kullanıcı kararı); modül geldikçe gerçek ekran bağlanır.
   Yeni ürüne özgü zorunlu ekranlar (Abonelik, KVKK, AI Asistan, platform admin) Sistem
   Ayarları bölgesinde yaşar — İlkadım'da karşılığı olmayan yasal/ticari zorunluluk
   (belgeli ekleme).
4. **Terminoloji: ürün genelinde "Öğrenci"** (kullanıcı kararı) — tüm kullanıcı-görünür
   metinlerde Çocuk→Öğrenci; DB/kod içi adlar (children tablosu, rotalar) DEĞİŞMEZ.
   2026-08-02 §19 "Çocuk→Öğrenci ALINMADI" kararı bu kararla KAPANIR (revize §19 satırı).
5. **Üst panel birebir:** MEB rozeti ("T.C. MİLLÎ EĞİTİM BAKANLIĞI") + `/` ayracı + okul
   adı + sabah/öğle grup rozetleri (Sun/Moon ikonlu sayaçlar) + profil avatarı. **Alt
   panel (sidebar footer) birebir:** profil kartı + tema düğmesi + telif bloğu.
6. **Ekran şablonları birebir:** her ekranın düzeni/tabloları/kolonları/kartları İlkadım
   ekranından klonlanır (görsel şablon + gösterilen alan seti); VERİ yeni sistemin
   Supabase verisidir. Fiziksel sınır (belgeli): İlkadım'ın verisi KOPYALANAMAZ —
   Firestore erişilemez (§20) ve içerik zaten simülasyondu. Mevcut ekranlar (Genel
   Durum/dashboard, Öğrenci Kayıt/children, Aidat, Kura, Duyurular, Yoklama...) kendi
   dalgalarında İlkadım şablonuna DÖNÜŞTÜRÜLÜR; yeni modüller doğrudan İlkadım
   şablonuyla yazılır.
7. Korunan sapmalar (daha önce onaylı, değişmedi): dil seçici yok (TR-only) · rol
   simülasyonu yok (§5.4 v1.1) · sekme sıralama v1.1 (İlkadım'da erişilemezdi) ·
   "[Okul adı] Portal" (çok kiracılılık — "İlkAdım Portal" sabiti yazılamaz; kullanıcının
   kendi okulunda zaten "İlkadım" görünür).

**Dalga planı revizyonu:** Dalga 0.5 (KLON DÜZELTME — renkler birebir + 21 sekmeli menü
*(canlıda görünen — 22. anahtar `telemetry` demo+dev'e özgü, klona alınmadı)* +
"Yakında" ekranı + üst/alt panel + Öğrenci terminolojisi) HEMEN; ardından modül dalgaları
(D1 veli portalı, D2-D4) her ekranı İlkadım şablonuyla klonlayarak ilerler; mevcut
ekranların şablon dönüşümü ilgili modül dalgasına eklenir (örn. D2 İletişim dalgası
Duyurular ekranını da İlkadım şablonuna çevirir).

## Bağlam ve teşhis

Kullanıcı, sökülen eski uygulamanın (İlkadım, ilkadim.netlify.app — canlı) görsel
kimliğini ve menü dizaynını çok beğeniyor; yeni ürün ona "bambaşka" geliyor. Fark
envanteri (git geçmişi `5452a44` + canlı CSS taraması, 2026-08-04) şunu gösterdi:

- **Palet ve tipografi ölçeği token düzeyinde neredeyse birebir korunmuş** (hex'ler
  ~%95 örtüşüyor; Aşama 4 "V3 token göçü" sadıktı).
- **"Bambaşka" hissinin asıl kaynağı MENÜ:** İlkadım'ın sidebar'ı HER ZAMAN koyu
  yeşil + beyaz metin, logo + mono imza-altyazılı, iki katmanlı, açılır-kapanır
  kategorili, sürükle-sıralanabilir, rozetli, hover'da canlanan bir yapıydı. Yeni
  üründe sayfa gövdesinden renkçe ayrışmayan, statik, tek katmanlı, kişiselleştirilemez
  beyaz bir listeye dönüşmüş.
- **İkincil kayıplar:** çift-font kimliği (Nunito başlık fontu → tek Inter), köşe
  yarıçapı tavanı (16-24px → 12px, "yastık" → "kurumsal"), hover-büyüme/glow gölge
  dili, giriş animasyonları, ve koyu tema (bilinçli "tek tema" kararıyla kaldırılmıştı).
- **Neden belgelenmemişti:** STYLE_GUIDE.md (V3 belgesi) yalnız token katmanını
  kapsıyordu; menü/yüzey/hareket kimliğini hiç tarif etmemişti. Bu spec o boşluğu
  kalıcı olarak doldurur.

Ayrıca menü paritesi özellik paritesine bağlı: İlkadım'da olup yeni üründe olmayan 12
modül var. Kullanıcı kararı: **hepsi geri gelir (21 sekme paritesi) + veli portalı dahil.**

## Kullanıcı kararları (2026-08-04 — bağlayıcı)

1. **Birebir İlkadım görünümü** (menü + renk/atmosfer + kart/yüzey/yoğunluk hepsi).
2. **Koyu tema geri gelir** — tema değiştirici + tercih kaydı + tüm ekranların iki
   temada doğrulanması; §9 "dark: YASAK" kuralı revize edilir.
3. **21 sekme paritesi** — 12 eksik modülün tamamı yazılır.
4. **Veli portalı dahil** — veli girişi + veli-yüzü ekranlar.
5. **Yaklaşım A: katmanlı tek girişim** — Dalga 0 (tasarım) → Dalga 1 (veli portalı) →
   Dalga 2-4 (modüller); her dalga kendi spec/plan/SDD döngüsüyle, faz kesintisiz akar.

## Dalga 0 — Tasarım temeli (ürünü İlkadım'a döndüren dalga)

### 0.1 Token katmanı (`apps/web/src/styles/app.css`)

- **Çift-font kimliği:** Nunito Variable `--font-display` olarak eklenir; h1-h6 /
  title / subtitle / display sınıflarına bağlanır. Gövde Inter kalır. JetBrains Mono
  yalnız sidebar imza-altyazısı için (tek imza kullanım). **Yükleme yöntemi İlkadım ile
  aynı: `@fontsource-variable/*` npm paketleri (self-host).** Google Fonts CDN KULLANILMAZ
  — İlkadım'da CSP (`font-src 'self'`) yüzünden CDN @import'u fontları canlıda hiç
  yüklememişti (FAZ43 düzeltmesi); aynı hataya düşülmez. Fontlar JS bütçesine girmez.
- **Palet eklemesi:** `--theme-gold` (açık `#DF9A28`, koyu `#F0B553`) eklenir. Diğer
  hex'ler zaten örtüşüyor — DEĞİŞMEZ. Ham hex yasağı ve Badge 5-tone kuralı KORUNUR.
- **Köşe ölçeği:** kart radius tavanı `rounded-xl` (12px) → `rounded-2xl/3xl` (16-24px);
  yeni radius token'ları eklenir.
- **Gölge + hareket dili:** `shadow-xs → hover:shadow-md` büyümesi + hover `-2px`
  kalkma (`hover-lift`) + AI düğmesinde tek noktada renkli glow. 300ms evrensel renk
  geçişi + `fadeIn`/`fade-in-up` giriş animasyonları geri gelir; `prefers-reduced-motion`
  tüm animasyonları kapatır (korunur).

### 0.2 Koyu tema

- Palet canlı İlkadım CSS'inden BİREBİR alınır: koyu zemin `#0E1512`, kart `#16211B`,
  metin `#C6D2CA`, birincil `#34D399`, birincil-açık `#6EE7B7`, gold `#F0B553`, accent
  `#10B981`, kenarlık `#22302A`, muted `#8AA090`.
- Mekanizma: `html.dark` sınıfı + token-bazlı çift tanım (@theme'de açık, `.dark`
  bloğunda koyu override). Ekranlar token kullandığından çoğu ekran kendiliğinden
  koyulaşır; elle `dark:` istisnası minimumda tutulur.
- Tema tercihi kullanıcı-başına kaydedilir (localStorage; ileride profil tablosuna
  taşınabilir — YAGNI, şimdilik localStorage). İlk yüklemede `prefers-color-scheme`
  saygı gösterir, kullanıcı seçimi onu ezer.
- **§9 revizyonu:** "dark: YASAK (MVP tek tema)" kuralı kalkar; yerine "iki tema —
  her ekran her iki temada 4-durum taramasından geçer" gelir. Ham hex ve Badge
  kuralları AYNEN kalır.

### 0.3 Menü — işin kalbi (`apps/web/src/components/layout/`)

- **Sidebar zemini:** her iki temada KOYU + beyaz metin — markanın çapası, sayfa
  gövdesinden ayrışır. Açık temada `sage-deep` (#4A5A3F), koyu temada `slate-950`
  (İlkadım'ın kendi ikili davranışı — birebir). Genişlik masaüstü 256px / mobil 288px,
  mobilde `fixed` + arka plan karartması. (Mevcut Sidebar açık-zemin varsayımıyla
  kurulu; bu token-swap değil, bileşenin baştan yazımıdır.)
- **Header bloğu:** dairesel logo + "**[Okul adı] Portal**" (uppercase, tracking-widest)
  + okul alt-başlığı (mono font, imza dokunuş). Okul adı `useOrganization`'dan gelir —
  İlkadım "İlkAdım Portal" sabitini kullanıyordu; çok kiracılı üründe okulun kendi adı
  (tek zorunlu sapma; kodda okul adı SABİTİ yazılmaz — §4).
- **İki katmanlı hiyerarşi:** üstte ayrık, kategorisiz portal öğeleri (**Panel**
  [dashboard] · **AI Asistan** — `PORTAL_ITEMS`'ta bugün yazılı olan TAM küme bu) +
  altında açılır-kapanır kategoriler (chevron, `collapsedCategories` state,
  kullanıcı-başına persist). **DÜZELTME (final düzeltme turu, Minor 3b):** bu
  paragrafın önceki taslağı İlkadım'ın üst-blok kalıbında bir "Tablet Kabul" öğesinden
  bahsediyordu — `nav-items.ts`/`PORTAL_ITEMS` ile karşılaştırıldığında böyle bir öğe
  veya rota YOK (yoklama `/attendance`, Günlük Akış kategorisinin altında). İfade
  gerçek uygulamayla hizalanmak için kaldırıldı.
- **Kişiselleştirme:** sidebar'ı tamamen gizleme (collapse-to-hide — İlkadım'da
  `md:w-0 overflow-hidden` masaüstünde, mobilde `-translate-x-full`; ikon-only DEĞİL;
  `anaokulu_sidebar_collapsed` anahtarıyla kalıcı, <768px'te otomatik kapanır).
  **Sekme sıralama ERTELENDİ (v1.1):** kaynak-kod incelemesi (2026-08-04) İlkadım'da bu
  özelliğin FİİLEN ERİŞİLEMEZ olduğunu gösterdi — `isReordering` state'i hiçbir yerde
  `true` yapılmıyor, sıralama arayüzü ölü kod. Yani kullanıcının beğendiği görünümün
  parçası değildi; "birebir" hedefi onu GEREKTİRMEZ. İstenirse yeni bir giriş noktasıyla
  sıfırdan tasarlanır (restorasyon değil, yeni özellik).
- **Kategori açık/kapalı durumu:** İlkadım'da kalıcı DEĞİLDİ (yalnız bellek; yenilemede
  hepsi açık). Yeni üründe kullanıcı-başına localStorage'a YAZILIR — bilinçli küçük
  iyileştirme (menü kişiselleştirmesi zaten hedef; maliyeti sıfır).
- **Rozetler:** İlkadım'da tek tip — `min-w-[18px] h-[18px]` kırmızı yuvarlak sayaç,
  99 üstü "99+". Yeni üründe Badge'in `danger` tonuyla sayaç varyantı olarak kurulur
  (5-tone kuralı korunur; ham `rose-500` yazılmaz). Geciken aidat sayacı ilk günden
  (veri hazır); okunmamış mesaj rozeti Dalga 2'de bağlanır (o güne dek yer ayrılır).
- **Dokunmatik hedefler:** İlkadım'ın `min-h-[44px]` deseni korunur (mobilde kategori
  başlığı ve nav öğeleri) — a11y kararı, rastgele ölçü değil.
- **Footer:** profil kartı (avatar + rol) + tema düğmesi (Sun/Moon).
- **Kategori taslağı** (İlkadım dili; tüm sekme YERLERİ ilk günden tanımlı, modül
  geldikçe görünür olur):
  - **Okul Yönetimi:** sınıflar · çocuklar · personel
  - **Kayıt & Kura:** başvurular · kura çekimi · sonuçlar (mevcut kura modülü —
    İlkadım'ın ürün kimliği, menüde görünür yerini korur)
  - **Günlük Akış:** yoklama · günlük raporlar · duyurular
  - **İletişim & Takvim:** mesajlar · medya galerisi · takvim (D2)
  - **Sağlık & Kayıt:** gelişim raporları · ilaç kayıtları · mazeret bildirimleri ·
    acil-kişi/teslim talepleri (D3)
  - **Mali İşler:** aidat · giderler (D4)
  - **Personel & Servis:** personel izinleri · servis güzergâhı · resmî yazılar (D4)
  - **Sistem:** ayarlar · abonelik · KVKK · AI asistan · (platform admin — yalnız rol)

### 0.4 Geçiş işi

- Mevcut ~30 ekran yeni yüzey diliyle her iki temada 4-durum (yükleniyor/boş/hata/
  yetkisiz) taramasından geçer.
- `/dev/showcase` iki temalı olur (tema düğmesiyle).
- design-guard yeni kurallara göre güncellenir (dark: artık serbest; ham hex hâlâ yasak;
  yeni radius/gölge/font token'ları tanınır).
- JS bütçesi (250KB gzip) KORUNUR — fontlar bütçeye girmez (ağ kaynağı, JS değil),
  modüller lazy-route. Bundle kapısı her görevde koşar.
- Doküman: §9 büyük revizyon (menü/yüzey/hareket kimliği artık BELGELİ), §14'e v1.1
  bölümü, §19 karar satırları.

## Dalga 1 — Veli portalı

Detay spec: `2026-08-05-dalga-1-veli-portali-design.md` — TAMAMLANDI 2026-08-05.

- Mevcut davet altyapısı `parent` rolüyle veli davetine genişler (çocuk↔veli bağı
  modelde zaten var — §7 domain).
- Veli aynı kabuğa KENDİ menüsüyle girer (rol-bazlı menü): çocuk özeti · mesajlar ·
  medya · takvim · mazeret bildirimi · KVKK.
- **RLS:** veli YALNIZ kendi çocuğunun verisini görür — her ilgili modül tablosuna
  veli-okuma politikaları + izolasyon negatif pgTAP testleri (§4.4 zorunlu).
- İş kuralı EF/SQL'de; veli yazma yolları (mazeret bildirimi, mesaj) EF üzerinden.

## Dalga 2-4 — Modüller (her dalga KENDİ spec'iyle detaylanır)

Her modül ortak zorunluluk: ilk kolon `organization_id not null` · RLS AÇIK · pgTAP
izolasyon negatifi · iş kuralı EF/SQL'de · iki temalı 4-durum ekranı · İlkadım ekranı
görsel referans, kod SIFIRDAN (eski kod silindi, git'te referans).

- **Dalga 2 — İletişim:** mesajlaşma (veli↔öğretmen, okunmamış rozeti → sidebar) ·
  medya galerisi (yeni storage bucket, sınıf/çocuk bazlı paylaşım + signed URL) ·
  takvim/etkinlik.
- **Dalga 3 — Sağlık & Kayıt:** gelişim raporları · ilaç kayıtları (hassas sağlık
  verisi — KVKK) · mazeret bildirimleri · acil-kişi/teslim-yetkisi talepleri.
- **Dalga 4 — Operasyon:** giderler · servis güzergâhı · personel izinleri · iletişim
  kayıtları · resmî yazı üretimi.

## Bilinçli sapmalar (birebirden ayrıldığımız yerler — hepsi gerekçeli)

- **Dil seçici gelmez** — ürün TR-only (§14.1 İngilizce kapsam dışı).
- **"İlkAdım Portal" → "[Okul adı] Portal"** — çok kiracılılık; kodda okul adı sabiti
  yazılmaz (§4).
- **Rol Simülasyonu gelmez** — platform-admin destek oturumu §5.4'te ayrı v1.1 işi.
- **MEB takvim rozeti** kararı takvim modülü (D2) spec'ine bırakılır.
- **KVKK:** mesaj/medya/ilaç/gelişim = hassas veri; aydınlatma metinleri ve `consents`
  kapsamı ilgili dalgalarda güncellenir (yeni veri kategorisi = yeni aydınlatma satırı).

## Kapsam dışı (YAGNI)

Dil seçici · rol simülasyonu ekranı · veli portalında ödeme · mobil uygulama · push
bildirim · İlkadım'ın kod-seviyesi kalıplarının birebir kopyası (görsel referans evet,
kod kopyası hayır — silinen kod donuk, yeni ürün desenleri bağlayıcı).

## Kabul ölçütü

- **Dalga 0:** ürün açık VE koyu temada İlkadım kimliğini taşıyor (koyu sidebar +
  çift-font + yastık kartlar + hover-canlı yüzey); menü iki katmanlı/kategorili/rozetli;
  tüm mevcut ekranlar iki temada 4-durum temiz; kapılar yeşil (design-guard + bundle +
  headers dahil). **DÜZELTME (final düzeltme turu, Minor 3a):** bu madde önceden
  "sürükle-sıralı" da istiyordu — §0.3 sekme sıralamayı v1.1'e ERTELEDİ (İlkadım'da
  `isReordering` hiçbir yerde `true` yapılmadığından FİİLEN ERİŞİLEMEZ/ölü kod
  bulundu); kabul ölçütü bu kararla çelişmesin diye "sürükle-sıralı" ÇIKARILDI.
- **Dalga 1-4:** her modül İlkadım'daki işlevine kavuşmuş; veli kendi çocuğunun
  verisini görüyor (izolasyon pgTAP kanıtlı); menüde 21 sekme paritesi tamamlanmış.

## Doküman güncellemeleri

- §9: menü/yüzey/hareket kimliği + iki tema (büyük revizyon — bu spec o boşluğu doldurur).
- §14: v1.1 bölümü (İlkadım dönüşü + 12 modül + veli portalı, dalgalar halinde).
- §19: karar satırları (birebir dönüş kararı · koyu tema geri · 21 sekme paritesi ·
  veli portalı · yaklaşım A).
- Ayrıca **Aşama 15 kapanışı** bu dalın ilk commit'leriyle birlikte işlenir: §14 W18
  TAMAMLANDI + §8.3 panel durum notları (Site URL ayarlandı; kalan 🔒 adımlar).
