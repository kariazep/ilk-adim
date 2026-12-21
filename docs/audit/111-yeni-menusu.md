# 111 — "Yeni" hızlı eylem menüsü: rol bazlı yeniden kuruluş (G111) — Kapanış raporu

> Tarih: 2026-10-17 · Yazan: Fable 5.1 (ana oturum) · Durum: **KAPANDI** (yerel `dev`, push yok — toplu push
> politikası). Spec `docs/superpowers/specs/2026-10-17-g111-yeni-menusu-design.md` (`1604d060`, D15 Rev. 2
> `91b82947`) · plan `docs/superpowers/plans/2026-10-17-g111-yeni-menusu.md` (`441bc45d` → `cb543d12`).
> Kullanıcı talebi (2026-10-17): "'Yeni' sekmesini kullanıcılara en iyi seçenekleri sunacak şekilde düzenleyelim…
> kapsamlı biçimde araştırıp analiz ederek en iyi önerilerimizi sunalım; ardından birlikte karar verelim."

## 1. Kararlar

### 1.1 Kullanıcı kararları (AskUserQuestion, birebir)

| # | Soru | Yanıt |
|---|---|---|
| K-G111-1 | Paket | **Dengeli (Recommended)** — kurucu/yönetici 7, öğretmen 6, muhasebe 3 öğe; veli yok; Takvim, Gelir-Gider, Aidatlar ekranlarına formu doğrudan açan küçük ekler |
| K-G111-2 | Kurucu/yönetici menüsünde "Günlük Rapor" | **Çıksın (Recommended)** — öğretmen menüsünde kalır |
| K-G111-3 | Kura "Başvuru Ekle" kısayolu | **Önce hatayı düzelt (Recommended)** — dönem varsayılanı tek kurala alınır, sonra kısayol |
| K-G111-4 | Öğretmende "Yoklama Al" | **Evet, ilk sırada (Recommended)** |
| K-G111-5 | Tasarım belgesi | **Onayla, planı yaz (Recommended)** |
| K-G111-6 | Plan | **Onayla, Koşu A'yı başlat (Recommended)** |
| K-G111-7 | Koşu A denetçisinin açık bulguları | **Evet, A-2'yi başlat (Recommended)** — plana iki dosya girdi |
| K-G111-8 | Koşu C'ye artık kartı | **Evet, T8 dahil başlat (Recommended)** — plana beş dosya girdi |

İtirazsız varsayılanlar: 8. yer boş; etiketler ekranda yazan adlarla aynı; Ctrl+K boş açıldığında kısayolların
hepsi listelenir (G73-D1 korundu).

### 1.2 Tasarım kararları (spec §1.2, D1–D15)

Rol bazlı sıralı diziler + tek saf seçici `hizliEylemleriSec(rol, can)` (D1, D2) · yönetici menüsünde başlıksız
ayraçla dört küme, komut kutusu grubu yok sayar (D3) · etiketler ekranda yazan eylem metni, yoksa nesne + fiil
(D4; yeni sözler "Yoklama Al", "İlaç Kaydı", "Fotoğraf Paylaş"); eşitlik bekçisi yalnız çapası olan altı etikette
(D5) · derin bağlantı yalnız `?ekle=` (`1` | `gider` | `gelir`), okuyucu `routes/staff/index.tsx` G93-F-2 kalıbı,
yetki kapısı okuyucuda (D6, D7) · Takvim'de `?ekle=1` ile gelinen ziyarette hatırlatıcı açılmaz (D8) · menü içeriği
Radix `available-height` ile sınırlı (D9) · katalogda özellik (paket) kapısı yok, yan menüyle aynı (D10) · kura
dönemi tüm ekranlarda cari eğitim yılından, seçenekler cari penceresi + takvim varsayılanı güvenlik ağı (D11) ·
kura rota testleri `useCariYil`i sabit yıla mock'lar (D12) · tetik düğmesi ve ekran düğme metinleri değişmez (D13,
D14) · ayar beklenirken URL/form/bağlantı beklemesi; Rev. 2: ön kayıt ayarları satır yokken de `values` (D15).

### 1.3 Araştırma yöntemi

Fable kod tabanını kendisi okudu (menü, katalog, komut kutusu, nav ağacı, izin matrisi, §11.1 envanteri, 17
"ekle" yüzeyinin tetik türü). Analiz paneli `wf_38503758-571`: Sonnet-A (okul yönetimi / muhasebe iş akışı) ‖
Sonnet-B (öğretmen / veli + teknik uygunluk) → Opus çürütme ve sentez (3 ajan, ≈ 1,44 M token, 46 dk, 376 araç
çağrısı, salt-okunur). İki analist birbirinden habersiz aynı listeye vardı; Opus 36 komutla her öneriyi koda
karşı doğruladı. İnşaatçı kontrolü `wf_2426e6a3-bdb` (Opus, 68 dosya): 3 soru (hepsi inşaatçı düzeyinde, Fable
karara bağladı: D11 güvenlik ağı, D15 bekleme, e2e fikstürü) + 6 belge hatası (düzeltildi).

## 2. Yapılanlar

### 2.1 Menü (önce → sonra)

| Rol | Önce | Sonra |
|---|---|---|
| Kurucu / yönetici | Öğrenci Ekle · Duyuru Ekle · Günlük Rapor · Personel Ekle | Öğrenci Ekle · Başvuru Ekle ‖ Duyuru Ekle · Etkinlik Ekle ‖ Gider Ekle · Fatura Üret ‖ Personel Ekle (3 ayraç) |
| Öğretmen | Duyuru Ekle · Günlük Rapor | Yoklama Al · Günlük Rapor · Günlük Akış · Fotoğraf Paylaş · İlaç Kaydı · Duyuru Ekle |
| Muhasebe | düğme yok | Gider Ekle · Fatura Üret · Gelir Ekle |
| Veli | düğme yok | düğme yok (alt gezinme çubuğu tek dokunuş) |

Hedefler: `/children/new` · `/lottery/applications/yeni` · `/announcements/new` · `/calendar?ekle=1` ·
`/finance/analytics?ekle=gider` · `/fees?ekle=1` · `/staff?ekle=1` · `/attendance` · `/reports/new` ·
`/portal/teacher?sekme=gunluk-akis|galeri|ilac` · `/finance/analytics?ekle=gelir`. Komut kutusu (Ctrl+K)
"Hızlı eylemler" bölümü aynı seçiciden beslenir; muhasebede bölüm ilk kez görünür.

### 2.2 Kod

- `components/layout/hizli-eylemler-katalog.ts`: 13 öğe sabiti tek yerde, `YONETICI_/OGRETMEN_/MUHASEBE_HIZLI_EYLEMLER`,
  `hizliEylemleriSec`, `HizliEylemGrubu`; eski `HIZLI_EYLEMLER` kaldırıldı. `quick-actions.tsx`: rol okur, ayraç çizer,
  D9 sınıfı. `komut-kutusu.tsx`: aynı seçici. `messages.ts`: 9 yeni etiket.
- Okuyucular: `routes/calendar/index.tsx` (`?ekle=1`, `canManage` kapısı, `ekleIleGelindiRef` ilk render + efekt
  içinde), `routes/finance/analytics.tsx` (`?ekle=gider|gelir`), `routes/fees/index.tsx` (`?ekle=1`).
- Kura dönemi (Koşu A/A-2): `features/lottery/api.ts` `applicationPeriodOptions(date, cariYil?)`; beş rota +
  `draw.tsx` `useCariYil`; URL'ye yazan üç efekt ve sihirbaz create modu `isPending` bekler; `on-kayit.tsx`
  `values` satır yokken de kurulur; Başvurular / Sonuçlar / sihirbaz bağlantıları ayar beklenirken dönemsiz;
  e2e fikstürü `varsayilanDonem` = cari + 1, dosya-yerel `istanbulYear` kaldırıldı.
- Testler: katalog bekçisi 16 it (rol dizileri, seçici, roleCan / yalnız-öğretmen / router yolu + sekme + ekle değeri /
  alt-dize / 6 etiket eşitliği, süzgeç); kabuk 15, komut kutusu 22, calendar 33, finance 79, fees 43; kura rota
  testleri `useCariYil` sabit mock (mevsimden bağımsız) + Nisan 2027 kırmızı-önce + D15 geçiş testleri; `hukuki-metin`
  mock'u (birim testte gerçek HTTP kalktı); yeni e2e `yeni-menusu.spec.ts` (2 test).
- Belgeler: teknik-mimari §7.2w (cari yıl tüketicileri), §9.4 md.15 (rol bazlı katalog), §11.1 G111 notu, §19 satırı.

## 3. Koşular (hepsi `fable-opus-sonnet`, `scriptPath` ile; hepsi KABUL tur 0, devir 0)

| Koşu | wf | Ajan / token / süre | Dosya | Commit | Fable bulgusu |
|---|---|---|---|---|---|
| A — kura dönem varsayılanı tek kurala | `wf_6fcea0c1-42e` | 4 / ≈ 1,40 M / 62 dk | 16 | `3c48bf7c` | 1 düşük (ölçüt metni it-satırı 369 / vitest 371) |
| A-2 — A denetçisinin 4 açık bulgusu | `wf_e0a365be-42c` | 4 / ≈ 1,01 M / 39 dk | 8 | `8fb7ae9d` | 1 düşük (sihirbaz "Listeye Dön" → T8) |
| B — katalog + menü + komut kutusu + 3 okuyucu | `wf_dda3dde4-5f7` | 4 / ≈ 1,47 M / 78 dk | 13 | `feb07fe7` | 3 düşük (`grep -cw`, paket +0,14 KB, `form.baslikYeni` / vitest hedefi) |
| C — e2e + belgeler + T8 artıkları | `wf_db40a81f-aab` | 4 / ≈ 1,20 M / 55 dk | 7 | `7c5c5013` | 5 düşük (plan metni: komut-kutusu 3/3, eslint 6 kod yolu, K-G111-1…8, vitest formülü, T8 test sırası) |

Bölme Opus'u planın etiketlerini iki kez değiştirdi (A: T1 Sonnet-B'ye — bağımlılık yönü; C: T7 Sonnet-A'ya — yük
dengesi) ve her koşuda kartlara ölçüt düzeltmeleri işledi (it.each sayımları, `readFileSync` → `import.meta.glob`,
`CALENDAR_METIN.form.baslikYeni`, fees testi `orgValue` imzası, test sırası). Her koşuda denetçi kırmızı-önceyi
yalıtılmış kopyada bağımsız yeniden üretti; depo ağacına dokunmadı.

## 4. Kapılar (Fable; her koşu sonunda)

| Kapı | A | A-2 | B | C |
|---|---|---|---|---|
| `tsc --noEmit` | 0 | 0 | 0 | 0 |
| `npm run lint` (tam) | 0 | 0 | 0 | 0 |
| Hedefli vitest | 10 dosya / 454 (8 hedef 371; it-satırı 369) | 10 dosya / 457 | 11 dosya / 346 | 6 dosya / 315 |
| Grep ölçütleri | hedefte | hedefte | hedefte (`-cw` 0 ×5) | hedefte |
| Satır sonları | korundu | korundu | korundu | korundu |
| `npm run build` | 0 | 0 | 0 | 0 |
| Giriş paketi (gzip) | 249,35 KB | 249,35 KB | 249,49 KB | 249,50 KB (≤ 260) |
| e2e | kura-kabul 1/1 | — | (Opus turu 4 rol) | yeni-menusu 2/2 + komut-kutusu 3/3 |

Kapanış kapıları (2026-10-17): tam vitest **516 dosya / 9 606 test, hepsi yeşil** (128 s; beklenen 516 / 9 606 —
fark yok) · tam e2e **35 spec / 66 test, hepsi yeşil** (6,4 dk; `VITE_GOOGLE_GIRIS=1 npm run build` + aynı gün
`npx -y supabase@2.116.0 db reset` sonrası ikinci koşu — ilk koşu 64 / 66: `giris-google` bayraksız build,
`saglik-kayit` seed tarih çakışması; §5.2 ve §5.3 md. 11) · giriş paketi bayraklı build 249,49 KB (bayraksız 249,50;
bütçe 260) · pgTAP koşulmadı (G111 `supabase/` altına dokunmadı; `git diff --stat 1604d060^..HEAD -- supabase/` boş)
· görsel tur §6.

## 5. Bulgular, devirler, dersler

### 5.1 Devirler ve Fable bulguları

Devir (kart dışı dosya yönlendirmesi) hiçbir koşuda olmadı. Fable bulgularının hepsi düşük ve plan/ölçüt metnine
aitti; plan §7 kayıtlarıyla düzeltildi. Kodda kullanıcı kararı gerektiren açık bulgu kalmadı.

### 5.2 Kapsam dışı bulgular (koşular sırasında; ayrı iş)

- Kura ekranlarının dönem varsayılanı takvim/cari ikiliği (keşif sırasında bulundu) → bu işte Koşu A ile kapatıldı.
- Yıl devri hatırlatması yok: `organization_settings.current_academic_year` kendiliğinden ilerlemez; D11 güvenlik
  ağı yalnız seçiciyi korur (§7).
- Finance / fees okuyucularındaki `yetkili` kapısını test kilitlemiyor (yetkisiz dal formu zaten çizmez; yapısal
  fazlalık, kusur değil — Koşu B denetçisi).
- `saglik-kayit.spec.ts` ile `supabase/seed.sql` tarih bağlaşımı (kapanış e2e'sinde bulundu, G111 öncesinden kalma):
  seed'deki demo mazeret `db reset` gününe göre +2 / +3, test fikstürü koşu gününe göre +1 / +2 gün hesaplar; reset'ten
  tam bir gün sonra koşulan e2e'de iki satır aynı aralığa düşer ve `filter({ hasText: aralık })` strict-mode ile kırılır.
  Aynı gün reset + e2e (CI düzeni) çarpışmaz. Kalıcı çözüm (ayrı iş): süzgece açıklama metnini de eklemek ya da fikstür
  gününü seed penceresinin dışına almak.

### 5.3 Dersler (hafızaya işlendi: `kart-yazim-olcumleri` ek 2026-10-17)

1. **it-satırı ≠ vitest sayısı**: `it.each` ve döngü içi `it` vitest'te fazla vaka üretir; kabul ölçütünde iki sayı
   ayrı yazılır.
2. **`grep -c` alt-dize tuzağı**: yeni ad eski adı içeriyorsa (`YONETICI_HIZLI_EYLEMLER` ⊃ `HIZLI_EYLEMLER`) ölçüt
   `-w` ile yazılır.
3. **ESM testte `readFileSync(resolve(__dirname…))` yok**: `@types/node` yok, `__dirname` tanımsız → `import.meta.glob(…,
   { query: '?raw' })` (appshell-lazy-guard emsali).
4. **RTL `rerender` react-router sayfasını yeniden çizmez** (`MemoizedDataRoutes`): hook değeri değişimi aynı adrese
   `replace` ile gezinmeyle ya da `useSyncExternalStore` deposuyla tetiklenir; `unmount` ref'i sıfırlar.
5. **Test sırası render dalına uyar**: `EtkinlikModal` yalnız hazır dalda; "yükleniyorken diyalog var" iddiası
   kurulamaz.
6. **RHF `values` undefined kalırsa form ilk render'da donar**: satır yok durumunda da `values` kurulur.
7. **"Giriş paketi artmaz" iddiası modül grafiğiyle ölçülür**: `LAYOUT_METIN` `use-organization.tsx` üzerinden giriş
   paketinde; dokuz etiket +0,14 KB.
8. **e2e fikstürü ürün kuralıyla aynı tabanda olmalı**: `varsayilanDonem` takvim kuralında kalmıştı; Ocak–Temmuz'da
   `kura-kabul` kırılacaktı (G67'den beri gizli).
9. **`teknik-mimari.md` ESLint hedefi değil**: belge kapısı `satir-atif-bekcisi`.
10. **Analiz paneli ürün kararına yarıyor**: iki bağımsız mercek + Opus çürütme, Fable'ın kendi okumasını doğruladı
    ve 7 kapsam dışı/elenen adayı gerekçelendirdi; inşaatçı kontrolü D15 varsayımındaki boşluğu (satır yok durumu)
    koşulardan önce yakaladı.
11. **Tam e2e kapısının ön koşulları aynı oturumda yerine getirilir**: `VITE_GOOGLE_GIRIS=1 npm run build` (Google
    düğmesi derleme zamanı bayrağıdır; bayraksız `dist/` ile `giris-google.spec.ts` kırmızı) ve e2e ile AYNI GÜN
    `npx -y supabase@2.116.0 db reset` (seed tarihleri reset gününe göredir — §5.2). İlk kapanış koşusu bu iki adımı
    atladığı için 64 / 66 çıktı; adımlar tamamlanıp koşu yinelendi (§4).

## 6. Tarayıcı turları

Playwright MCP, `vite preview` (4173, bayraklı build), bugünkü `db reset` sonrası seed hesapları (`demo-mudur` /
`demo-ogretmen` / `demo-veli@ornek.local`, `muhasebe-a@test.local`), 2026-10-17 16:46–16:56 TSİ. Tema kenar
çubuğundaki "Temayı değiştir" düğmesiyle (1280) ve `anaokulu_tema` + `.dark` ile (768 / 320) değiştirildi.

| Rol | 1280 açık / koyu | 768 açık / koyu | 320 açık / koyu | Menü | Derin bağlantılar (adres `?ekle` taşımaz) |
|---|---|---|---|---|---|
| Kurucu | ✓ / ✓ | ✓ / ✓ | ✓ / ✓ | 7 öğe, 3 ayraç: Öğrenci Ekle · Başvuru Ekle ‖ Duyuru Ekle · Etkinlik Ekle ‖ Gider Ekle · Fatura Üret ‖ Personel Ekle | Etkinlik Ekle → `/calendar` "Yeni Etkinlik" diyaloğu, hatırlatıcı açılmadı (D8) · Gider Ekle → `/finance/analytics` `gider-formu-karti` · Fatura Üret → `/fees` "Fatura Üret" diyaloğu · Personel Ekle → `/staff` "Personel Ekle" diyaloğu · Başvuru Ekle → `/lottery/applications/yeni`, "Listeye Dön" `?period=2027-2028` (cari 2026-2027 + 1, D15 beklemesi çözüldü) · Öğrenci Ekle → `/children/new` · Duyuru Ekle → `/announcements/new` |
| Öğretmen | ✓ / ✓ | ✓ / ✓ | ✓ / ✓ | 6 öğe, ayraç yok: Yoklama Al · Günlük Rapor · Günlük Akış · Fotoğraf Paylaş · İlaç Kaydı · Duyuru Ekle | Yoklama Al → `/attendance` · Günlük Akış → `/portal/teacher?sekme=gunluk-akis` (sekme "Günlük Akış" seçili) · Fotoğraf Paylaş → `?sekme=galeri` ("Foto & Video Galerisi") · İlaç Kaydı → `?sekme=ilac` ("İlaç Takibi") · Günlük Rapor → `/reports/new` |
| Muhasebe | ✓ / ✓ | ✓ / ✓ | ✓ / ✓ | 3 öğe: Gider Ekle · Fatura Üret · Gelir Ekle; Ctrl+K "Hızlı eylemler" bölümü aynı üçü listeler (ilk kez) | Gelir Ekle → `/finance/analytics` "Yeni Gelir Kaydı Ekle" (`gelir-formu-karti`) · Gider Ekle (aynı sayfadayken) → "Yeni Okul Gideri Tanımla" (`gider-formu-karti`) · Fatura Üret → `/fees` diyaloğu |
| Veli | ✓ | — | ✓ | "Yeni" düğmesi YOK (`/portal/parent`); 320'de "Alt gezinme" yapışkan çubuk, yatay taşma yok | — |

Gözlemler: 320 px'te tetik "+" simgesine düşer (G101 pill), menü sol kenara hizalı ve ekran içinde; 768 px'te kenar
çubuğu hamburger'a katlanır, menü düğmenin altında; koyu temada ayraç ve simge kontrastı yeterli; hiçbir genişlikte
yatay taşma yok; en uzun liste (7 öğe + 3 ayraç) 700 px yükseklikte kaydırma gerektirmedi (D9 sınırı tetiklenmedi).
Ekran görüntüleri `apps/web/.playwright-mcp/` (izlenmeyen dizin). Bulgu yok.

## 7. 🔒 Kullanıcı adımları ve sonraki işler

- **WCAG 2.5.3 erişilebilir ad**: tetiğin görünen etiketi "Yeni", erişilebilir adı "Hızlı ekle" (G93-A kararı);
  görünen metnin adın içinde geçmesi için ayrı küçük karar.
- **Veli "Bugün" sayfasına "Mazeret Bildir" kartı**: veli için "Yeni" düğmesi açılmadı (alt gezinme yeterli); ayrı iş,
  kullanıcı kararı.
- **Özellik (paket) kapısı**: "Başvuru Ekle" (`lottery`) ve "Fatura Üret" (`fees`) kapalı pakette hedef ekranın
  "özellik yok" durumuna gider; yan menüyle aynı davranış; yan menü + menü birlikte ele alınacak ayrı iş.
- **Yıl devri hatırlatması**: ayar bayatlarsa kura ekranları bir yıl geride açılır (seçici güvenlik ağı var); ürün
  kararı.
- **Canlı duman** (push + deploy ayrı karar): kurucu / öğretmen / muhasebe hesabıyla "Yeni" menüsü, Ctrl+K "Hızlı
  eylemler", Takvim / Gelir-Gider / Aidatlar derin bağlantıları; kura başvuru listesi dönem varsayılanı.
- Kullanım ölçümü yok: sıklık sıralaması alan akıl yürütmesidir; canlıda gözlemle yeniden değerlendirilebilir.
