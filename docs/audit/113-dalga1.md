# 113 — Arayüz yeniden düzenlemesi, dalga 1 (G113) — Kapanış raporu

> Tarih: 2026-10-21 → 2026-10-27 (G115-1 + sekiz koşu + kapanış) · Yazan: Fable 5.1 · Durum: **KAPANDI** (yerel `dev`,
> push yok — yayın kararı §7). Kaynak: G113 keşfi (1 058 bulgu) → tasarım belgesi
> `docs/superpowers/specs/2026-10-19-g113-arayuz-yeniden-tasarim-design.md` (onay `096c5bfc`) → kanıt turu P16
> `docs/superpowers/specs/2026-10-19-g113-envanter/P16-kanit-turu.md` (`3826de5b`: 2 777 görüntü, 114 iddia, 65 KT) →
> dalga 1 planı `docs/superpowers/plans/2026-10-20-g113-dalga1-temel.md` (`5dfd63a8` + yamalar; onay 2026-10-21
> AskUserQuestion birebir "Onaylıyorum, koşuları başlat"). Koşu kayıtları ve karar paragrafları planın "Koşullu kalemler"
> bölümündedir. Bu rapor tarihli belgedir (G107: satır numarası ölçülmez).

## 1. Kararlar

### 1.1 Kullanıcı kararları (AskUserQuestion, birebir)

| # | Tarih | Soru | Yanıt |
|---|---|---|---|
| K-G113-P | 2026-10-21 | Dalga 1 planı (6 koşu × 2 kart, T1–T12 + koşullu kalemler) | **"Onaylıyorum, koşuları başlat (Recommended)"** |
| K-G115-1 (U2) | 2026-10-21 | Veli Mesajlar kartı KT-01 (kritik, canlıda) dalga 1'den önce mi? | **"Evet, önce G115-1 (Recommended)"** |
| K-G113-12 (U1) | 2026-10-21 | Kenar çubuğu / üst çubuk yapışkanlığı (KT-08) | **"(a) Kenar çubuğu yapışkan, üst çubuk aynen (Recommended)"** |
| K-G113-13 (U7) | 2026-10-21 | K-G113-7 dar istisnaları (okul / sayfa adı 1280, 375'te kampüs adı, duyuru tam metni) | **"(a) Üçü de (Recommended)"** |
| K-G113-14 | 2026-10-26 | İki kampüslü okulda üst çubuk 1280–1535 px (1a denetimi: fiziksel sınır) | **"Ctrl K ipucu + sayaçlar gizlensin (Önerilen)"** |
| K-G113-15 | 2026-10-26 | Grup sayfalarında başlık eylemi = sekme (1d denetimi) | **"Dört yinelenen düğmeyi kaldır (Önerilen)"** |
| K-G113-16 | 2026-10-26 | `features/attendance-alerts/bekleyen.ts` tüketicisiz | **"Sil (Önerilen)"** |
| K-G113-17 | 2026-10-26 | Yardım Merkezi `grup` / `ekran.etiket` eski adları | **"1f koşusunda, dalga 1 içinde (Önerilen)"** |
| K-G113-21 | 2026-10-27 | Adım şeridi dar ekranda (1g denetimi: `break-words` sözcükleri ortadan böldü, '≤ 2 satır' karşılanamaz) | **"Dar ekranda yalnız sıradaki adımın adı (Önerilen)"** |
| K-G113-22 | 2026-10-27 | E-posta şablonu marka yeşili değişti; README sürümleme kuralı minör artış ister | **"Kurala uy: minör sürüm artışı (Önerilen)"** |

### 1.2 Fable kararları (raporlanır; itiraz edilirse ayrı koşu)

- **1a:** veli Bugün h1 token'ı planın `text-natural-surface-raised`i yerine `text-natural-on-accent` + `overlay/55`
  plakası (plandaki değer koyuda 2,45:1 verirdi); K-G113-13 (1) iki kampüslü okulda 1280–1535 px'te fiziksel sınır →
  kullanıcı sorusu K-G113-14.
- **1b (iki yükseltme):** e2e `diyalog-boyut.spec` hedefleri "Belge Ekle" / "Fatura Üret" 13 dosyalık taşıma listesinde
  değildi (plan kusuru) → iki dosya kapsama; kök `overflow-y-auto` güvenlik ağı; gövdeye `relative` (Radix Checkbox /
  Switch / Select'in `position: absolute` ayna öğeleri konumsuz gövdede köke bağlanıp kökü taşırıyordu); `altSayfa`
  prop'u; komut kutusu / okul-arama `altSayfa={false}` T7'ye.
- **1c:** KpiHucre 10+ karakterde `max-sm:text-subtitle` sapması kabul (375'te iki sütunlu hücre 139 px,
  `text-title` 162 px taşardı); `/announcements` 320 taşması (ui-tarama `isMobile` körlüğü) → 1d T8 + T11.
- **1d:** plan ölçütü 64 → 62 (öğretmen Öğretmen Odası kategorisiz); H1 = grup adı değişikliğinin kapsam dışı test / e2e
  yan etkileri devirle kapatıldı; `bekleyen.ts` silinmesi kullanıcı sorusuna (K-G113-16).
- **1e:** K-G113-18 başlıksız `PageContainer` açılışları belge başlığı alır (veli portalı / yetkisiz dallar); K-G113-19
  yönetim rotaları içerik düzeyi iskelete geçer, kabuk örtülmez; zil hata dalı yalnız veri yokken (`isError && !data`) ve
  klavyeyle ulaşılabilir (`DropdownMenuItem` "Tekrar dene"); POP gezinmesinde kaydırma sıfırlanmaz (ScrollRestoration);
  `[role=status]` ölçüsü tam sayfa kaplamasına daraltıldı.
- **1f:** Yardım etiket tekilliği iki ayar konusuyla çakışıyordu → 'Ayarlar · Evrak' / 'Ayarlar · Günlük Akış' (1g);
  K-G113-14 uygulaması: sayaçlar yalnız 2+ kampüslü okulda 2xl altında gizlenir, Ctrl K ipucu her okulda xl altında.
- **1g / 1g-2:** `app.css` üç + `kontrast.test.ts` altı + `tokens.test.ts` bir yorumda AA atfı 'K-G113-1 C' →
  'K-G113-1 C + K-G113-2' (spec §1: AA kararı K-G113-2, 2026-10-19); `sablon.ts` satır numaralı atıfları ve satır-atıf
  bekçisinin `supabase/functions` / `apps/web/scripts` kapsamı → G115 havuzu; K-G113-21 kenar durumu kabul (sıradaki adımı
  olmayan ekranlarda dar ekranda etiket yok, nokta şeridi + özet kalır — dalga 2 seçeneği 'son tamam adımın etiketi').
- **K-G113-20 (kapanış klavye turu):** durumla açılan diyaloglarda Esc sonrası odak body'ye düşüyordu (Radix yalnız
  `DialogTrigger`a döner) → `DialogContent` / `SheetContent` açan öğeyi hatırlar — Koşu 1h.
- **Betik (`.claude/workflows/fable-opus-sonnet.js`, `eeaf190f`):** Sonnet ortak kuralı — kırmızı yeniden üretiminde
  `git stash` / `checkout --` / `restore` / `reset` / `clean` yok; kanıt betimleme olamaz.

- **1h (Opus eki, bilinçli sapma — Fable kabulü):** planın kodu (yalnız `onOpenAutoFocus` kaydı) Ctrl+K komut kutusunda
  açan öğeyi kaydedemezdi — Radix FocusScope içerik zaten odaklıysa (`autoFocus` girdi) `onOpenAutoFocus`u hiç çağırmıyor
  (Opus kazı deneyi, jsdom + React 19.2.8 + Radix Dialog 1.1.23). Uygulanan kalıp: içeriğin DOM çizmeyen ilk çocuğu
  `AcanOgeKaydedici` (`useLayoutEffect`, StrictMode için `kaydedildi` bayrağı) açan öğeyi Radix odağı taşımadan önce
  kaydeder; `onCloseAutoFocus`ta tüketici engellemediyse ve kapanış anında odak body'deyse (odak çalma koruması —
  PageContainer H1 odağı önce koşarsa dokunulmaz) `preventDefault` + `focus({ preventScroll: true })`; `SheetContent` aynı.
  Altı yeni it (üçü HEAD'de kırmızı: durumla açılan Dialog, Sheet, autoFocus); `defaultPrevented` dalını tek başına ölçen
  it yok (Sonnet düşük bulgu — dalga 2 test borcu).

## 2. Yapılanlar (görev başına)

| Görev | Koşu | Özet |
|---|---|---|
| G115-1 | ayrı | Veli Mesajlar kartı: akış kabı kendi içinde kayar (`min-h-0 flex-1 overflow-y-auto`), `scrollIntoView` yerine kabın `scrollTop`; e2e 120 mesajlı konuşma 375 / 1024 (`e8b6c975`) |
| T1 | 1a | Açık tema AA token'ları (sage `#0F8743`, danger `#C62828`, class-2 `#92400E`), `--spacing-icerik / satir / diyalog-azami`, `--text-dokunmatik`, placeholder, `forced-colors`, kontrol sınırı `border-strong`, Label 15 px; kontrast testi 4,3 eşikleri kalktı; design-guard S5 |
| T2 | 1a | Tema düğmesi / profil kartı, aktif menü 3 px çubuk + `aria-current`, giriş paneli plakaları, veli Bugün h1, sohbet balonu, Öğretmen rozeti; K-G113-13 (a): üst çubuk `min-w-0` paylaşımı, 375'te kampüs adı, duyuru tam metni |
| T3 | 1b | Dialog v2 (`max-h-diyalog-azami`, alt sayfa `altSayfa`, `kapatDugmesi`, `DialogBody` / `SheetBody`), 13 dosyada vh yaması temizliği, Badge / MuhurRozet ikon, EmptyState `tone`, SekmeCubugu 44 px + ok düğmeleri, e2e `diyalog-boyut.spec` 6 test |
| T4 | 1b | DatePicker v2 (ay / yıl seçici, yazarak giriş), `TarihAraligiSecici`, `GunGezgini`, VeriTablosu 44 px satır, AttendanceToggle zorunlu `aria-label` |
| T5 | 1c | On düzen bileşeni (KpiSeridi / KpiHucre, AracCubugu, IconButton, SatirMenusu, SayfaSekmeleri, FormBolumu, KaydetCubugu, ErrorState, ParaGirisi / SayiGirisi) + PageHeader yuvaları + showcase + 89 test |
| T6 | 1c | Sekme kataloğu (5 grup / 17 sekme, rol kapısı fail-closed), NAV / LAYOUT anahtarları, design-guard dört kural, md.14 13 dosya, 320 px yeniden akış |
| T7 | 1d | Menü ağaçları 21 / 16 / 5 / 13 + YÖNETİM, `ekYollar`, kenar çubuğu rozetleri (`useBekleyenSayaclar`), komut kutusu sekme hedefleri + "Aramayı kapat", `SayfaSeridi` |
| T8 | 1d | 17 grup rotasında sekme satırı + H1 = grup adı, Yardım adımları 33, duyuru eylem grubu 320 px |
| T9 | 1e | Kök hata ekranı + `tembelLazy` tek yenileme, tek tam sayfa yükleme kapısı + 73 içerik iskeleti, yapışkan kenar çubuğu (K-G113-12), `ScrollRestoration`, belge başlığı "{H1} · {okul} · İLK ADIM PORTAL" + H1 odağı |
| T10 | 1e | Zil D17 satır kataloğu (yalnız eylem satırları), yükleniyor / hata durumu, `trIcerir` Türkçe arama 8 çağrı + bekçi, 19 eski yol yönlendirme testi |
| T13 | 1f | Üst çubuk sığdırma (K-G113-14), dört yinelenen başlık eylemi kaldırıldı (K-G113-15), 13 yönetim rotası içerik iskeleti (K-G113-19), yetkisiz dallarda belge başlığı (K-G113-18), jsdom `scrollTo` saplaması |
| T14 | 1f | `bekleyen.ts` silindi (K-G113-16), Yardım grup / ekran adları (K-G113-17), zil hata dalı `role=alert` + menuitem, veli portalı belge başlığı |
| T11 | 1g | `ui:tara --tema` + 320 + başlık atlaması + düzeltilmiş hedef sayacı + `hOverflow` / `kirpilanEylem` / `mainAltKenar`, yeni `ui:satir`, `check:bundle` yazı tipi satırı, 'Inter Yedek', e-posta şablonu `#0F8743` (25 satır) + SÜRÜM v2.1 / v1.1 (K-G113-22, 1g-2) + README |
| T12 | 1g | `UI_METIN` taşıması (12 ui dosyası) + `UI_TURKCE_DIZE` bekçisi (11 → 0), adım şeridi `min-w-0 break-words` + dar ekranda yalnız sıradaki adım (K-G113-21, 1g-2), kontrast yorumları, Yardım 'Ayarlar · …' etiketleri, teknik-mimari §9 / §10 / §11 / §19, route-redirects |
| T15 | 1h | `DialogContent` / `SheetContent` kapanışta odak açan öğeye döner (K-G113-20): `AcanOgeKaydedici` + `onCloseAutoFocus` koruma; overlay testi 30 → 36 it; teknik-mimari §9.3 cümlesi; `tokens.test.ts` bayat atıf (1g-2 devri) |

## 3. Koşular (`fable-opus-sonnet`, hepsi `scriptPath` ile; 1 Opus 5.5 + 2 Sonnet 5.5, efor max)

| Koşu | İş akışı | Kartlar | Sonuç | Devir | Commit |
|---|---|---|---|---|---|
| G115-1 | `wf_594ee4a7-33a` | tek kart | kabul tur 0 | 0 | `e8b6c975` |
| 1a | `wf_5d571d65-3d1` | T1 ‖ T2 | kabul tur 0 (7 bulgu: 2 orta Fable → K-G113-14 sorusu + plan; 4 düşük Sonnet → 1b; 1 düşük Fable → T12) | 0 | `00f85cde` |
| 1b | `wf_74b57c7e-c81` → `wf_2722fdc5-a07` → `wf_f7ed205e-639` | T3 ‖ T4; 1b-2 / 1b-3 tek kart | iki yükseltme (plan kusurları: e2e hedef diyalogları, iç içe kaydırma kök nedeni) → kabul tur 0 | 0 | `e20d24e8` |
| 1c | `wf_a55c779a-847` | T5 ‖ T6 | kabul tur 0 (Opus tam ağaç 522 / 10 061) | 0 | `1c17d3e0` |
| 1d | `wf_d8b6c470-502` (ilk deneme haftalık kota → yükseltildi; resume) | T7 ‖ T8 | tur 0 ret (6 yüksek, hepsi H1 değişikliğinin kapsam dışı yan etkisi) → tur 1 kabul | 6 → Sonnet-B (4 rota testi + 2 e2e spec) | `338afca5` |
| 1e | `wf_2da5642d-c9d` | T9 ‖ T10 | tur 0 ret (7 yüksek kart dışı yan etki + 1 orta) → tur 1 kabul; 10 Fable bulgusu (4 plan metni, 6 → 1f) | 7 (6 Sonnet-A + 1 Sonnet-B) | `2dddcbbd` |
| 1f | `wf_beaa7eba-2a1` | T13 ‖ T14 | kabul tur 0 (3 Fable bulgusu → 1g) | 0 | `a805a20a` |
| 1g | `wf_22407b5b-146` → 1g-2 `wf_f06a968e-52f` | T11 ‖ T12; T11-ek ‖ T12-ek | yükseltildi (1 yüksek Fable: '≤ 2 satır' plan kusuru; 2 orta: README sürümleme, Sonnet-B stash sapması; 5 düşük) → K-G113-21 / 22 → 1g-2 kabul tur 0 (3 düşük Fable) | 0 | `c445daa6` |
| 1h | `wf_951b9f99-62f` | T15 tek kart | kabul tur 0 (4 Fable bulgusu: 1 orta plan kusuru → Opus eki kabul; 3 düşük: plan sayıları 3 / 4 → 6 it, kanıt biçimi, Sonnet notu; 1 düşük Sonnet: `defaultPrevented` dalı tek başına ölçülmüyor) | 0 | `e546fd34` |

Plan / karar commit'leri: `a44731dc`, `f5c595e3`, `d3f92eb3`, `9657f152`, `ff2b8626`, `5084b4d7`, `cd7c3f64`, `08c3c102`,
`a8e4e7d2`, `b9fe48e9`, `2a2d1021`, `3dcb9bea`, `e53a4011`; betik `eeaf190f`.

## 4. Kapılar

### 4.1 Koşu başına Fable kapısı (commit gövdelerinde ayrıntı)

| Koşu | tsc / lint / build | Paket (≤ 260 KB) | vitest | e2e / tur |
|---|---|---|---|---|
| G115-1 | 0 / 0 / 0 | 250,64 | 7 dosya / 413 | `iletisim.spec` 2 / 2 |
| 1a | 0 / 0 / 0 | 250,79 | 20 / 918 (denetçi tam 519 / 9 856) | görsel tur 26 + 13 kare |
| 1b | 0 / 0 / 0 | 251,10 | 28 / 1 064 (denetçi tam 519 / 9 940) | `diyalog-boyut` 6 / 6; görsel tur; ui:tara yönetici 320 / 375 / 1280 |
| 1c | 0 / 0 / 0 | 251,40 | 45 / 1 222 (denetçi tam 522 / 10 061) | showcase turu 3 genişlik × 2 tema; ui:tara 320 + 1280 |
| 1d | 0 / 0 / 0 | 251,55 | 167 / 3 939 (denetçi tam 521 / 10 083) | db reset → pgTAP 149 / 7 197 → e2e 74 / 36 spec (7,7 dk); tur; ui:tara 3 rol |
| 1e | 0 / 0 / 0 | 251,96 | 53 / 1 336 (denetçi tam 526 / 10 255) | db reset → e2e 74 / 36 (7,6 dk); soğuk açılış 1 / 1 / 1; 21 menü H1; geri dönüş 600 |
| 1f | 0 / 0 / 0 | 251,94 | 38 / 1 321 | db reset → e2e 74 / 36 (7,5 dk); üst çubuk 4 genişlik; Yardım; zil; admin geçiş |
| 1g + 1g-2 | 0 / 0 / 0 | 252,12 (yazı tipi 257,46 KB / 6 dosya, bilgi) | 61 / 1 732 (denetçi 53 / 1 468) | db reset → e2e 74 / 36 (7,6 dk); adım şeridi 320 / 375 / 640 / 768; ui:tara koyu 320 / 375 61 sayfa; ui:satir 15 rota; deno 0 |
| 1h | 0 / 0 / 0 | 252,11 | 44 / 1 249 (denetçi 33 / 589 + 9 / 628 + 15 / 383 + 18 / 426) | klavye turu: Fatura Üret Esc → açan düğme, Ctrl+K Esc → önceki H1, mobil çekmece "Menüyü aç" |

### 4.2 Dalga kapanış kapısı (plan "Fable kapanış kapısı", §9.1 birebir — ağaç `e546fd34`; `ui:tara` kapanış taraması bir önceki ağaçta (`c445daa6`, 1h yalnız odak davranışı))

- **`ui:tara` iki tema × 320 / 375 / 768 / 1280 × beş rol (yönetici 61, öğretmen 11, muhasebe 7, veli 13, anonim 6 sayfa = 98;
  392 ölçüm / tema, hata 0; `c445daa6` derlemesi — 1h yalnız odak davranışını değiştirir):** yatay taşma **0** (T11'in düzeltilmiş
  `scrollWidth > w` bayrağıyla), h1≠1 **0**, 12 px altı yazı **0**, kırpılan eylem **0**; başlık atlaması **5** sayfa (yönetici
  `/announcements?sekme=olustur` H1→H4, `/health` ve `/documents` H1→H3; öğretmen `/health`, `/documents` — sentez D1 yönetici 5
  rotaya göre artış 0; `/calendar` ve ikinci `/announcements` düzeldi); 375'te 32 px altı etkileşimli hedef (düzeltilmiş sayaç:
  1×1 atla bağlantısı ve Radix gizli kopyaları sayılmaz) yönetici **57 = T11 tabanı 57** (artış 0), öğretmen 2, muhasebe 0, veli 5,
  anonim 7; 1280'de yönetici 385 (liste satırı ad bağlantıları ≈ 23 px — dalga 2 liste kalıbı); içerik yüksekliği medyan 990 / 968 /
  1 024 / 800 px, en uzun `/finance/analytics` @320 5 574 px. İki temanın sayıları birebir aynı.
- **Tam `vitest`:** **527 dosya / 10 273 test yeşil** (2 dk 2 s; 1f tabanı 526 / 10 255) — `e546fd34` ağacı.
- **`tsc` / `lint` / bayraklı `build` / `check:bundle`:** `e546fd34` ağacında tsc 0, ESLint 0, `VITE_GOOGLE_GIRIS=1 npm run build` 0, ilk yükleme **252,11 KB ≤ 260 KB** (taban 250,64; dalga boyunca +1,47 KB), yazı tipi 257,46 KB / 6 dosya (bilgi).
- **`db reset` → pgTAP (`test db`) → tam e2e:** `e546fd34` derlemesi, aynı gün `npx -y supabase@2.116.0 db reset` → `test db` **149 dosya / 7 197 test PASS** (17 s) → `docker restart supabase_edge_runtime_anaokulu` → `npm run test:e2e` **74 test / 36 spec yeşil (7,1 dk)**, tek worker.
- **`ui:satir` (dalga 2 tabanı, 15 liste rotası):** Öğrenciler 80 px (3 satır), Veliler 84, Aidatlar 115, Sağlık 98 (98–186),
  Evrak 69 (69–77); Başvurular / ön kayıt / personel / izin / servis / yoklama geçmişi / takvim / duyurular / sınıflar tohumda tablo
  satırı yok (düğme sayıları 0–45; Evrak 45, Takvim 30) — dalga 2 ölçütü ≤ 56 px.
- **Klavye turu (`tur-klavye.mjs`):** Tab sırası atla bağlantısı → kenar çubuğu → üst çubuk → içerik (ilk `main` öğesi 35. sırada); "İçeriğe atla" Enter → `main#icerik`; Fatura Üret diyaloğu Esc → `main:button "Fatura Üret"` (dalga 1 öncesi BODY); Ctrl+K komut kutusu Esc → açılıştan önceki `main:h1 "Genel Durum"` (H1 yalnız rota değişiminde odaklanır, tur gezinme sonrası ölçer); 375'te mobil çekmece Esc → `header:button "Menüyü aç"`. Sonda: düğme odaklıyken Ctrl+K → Esc düğmeye döner; hiçbir öğe odaklı değilken BODY (koruma gereği, beklenen).
- **Soğuk açılış (`tur-1e.mjs --adim=A`):** Kurucu / öğretmen / veli tam sayfa kaplaması **1 / 1 / 1** (P16 tabanı 7 / 7 / 8; +400 ms REST gecikmesiyle de 1 / 1 / 1; veli portalında ayrıca 2 içerik iskeleti `[role=status][aria-busy=true]`, ayrı sayılır); belge başlıkları "Genel Durum · Demo Anaokulu · İLK ADIM PORTAL" / "Veli Portalı · …".
- **12 rota görsel tur (`tur-gorsel-12.mjs`, iki tema × 1280 / 375):** **48 görüntü** (kurucu 8 rota + öğretmen odası + veli 2 + giriş; iki tema × 1280 / 375), yatay taşma 0, her rotada belge başlığı "{H1} · {okul} · İLK ADIM PORTAL" (giriş sayfası "İLK ADIM PORTAL — Okul Yönetim Sistemi"); görüntüler kanıt dizininde (scratchpad `kanit/kapanis-gorsel-12/{acik,koyu}`), dört örnek kullanıcıya gönderildi.
- **Kontrast / design-guard / nav-items-ozet / yönlendirme / zil / Türkçe arama / belge başlığı / e-posta `#12A150` 0:** tam vitest
  içinde (kontrast.test 4,60 / 4,92 / 6,08; design-guard UI_TURKCE_DIZE 0, S5 0, `max-h-[..vh]` 0; nav-items-ozet 21 / 16 / 5 / 13;
  eski-yol-yonlendirme 19; emails-sablon-paritesi (e)).

## 5. Bulgular, devirler, dersler

### 5.1 Devirler (kart dışı dosya yönlendirmeleri — hepsi raporlandı)

- **1a → 1b (dört düşük Sonnet bulgusu, sonraki koşunun kartına):** `cn.ts` font-size grubuna `text-dokunmatik` (+ `cn.test`),
  `giris-rolleri.ts` senkron yorumu, `kontrast.test` `%%10` başlıkları, Sonnet-B kanıt yer tutucuları; görsel tur: duyuru
  şeridi 375'te dar sütun → T4.
- **1b → 1c / 1d:** showcase `altSayfa={false}` / `kapatDugmesi={false}` örnekleri → T5; komut kutusu odak çizgisi ve
  `altSayfa={false}` → T7; Dialog v2 API belgesi → T12; e2e `iletisim.spec` yorumu 320 px (G115-1 düşük) → T3.
- **1c → 1d:** `/announcements` 320 px duyuru satırı eylem grubu → T8; `tumSekmeHedefleri` `end` normalizasyonu, g113-duzen
  `useSekmeBasligi()` null testi → T7; `PageContainer` `sekmeler` / `baglam` geçişi → T8.
- **1d tur 0 (altı yüksek — H1 = grup adı yan etkisi) → Sonnet-B:** `tests/routes/{fees-index, attendance-alerts,
  ozet-ogretmen, ozet-veli}.test.tsx`, `e2e/{sube-dagitimi, uyarilar}.spec.ts`.
- **1d → 1e T10:** `notification-bell` / `uyari-listesi` yorumları, attendance-alerts admin iki sekme testi.
- **1e tur 0 (yedi yüksek kart dışı yan etki) → Sonnet-A:** `tests/routes/{callback, router-admin-login-guard,
  giris-sonrasi-kapi, children-list}.test.tsx`, `features/settings/components/settings-shell.tsx` `belgeBasligi`,
  `e2e/disa-aktarim.spec.ts` başlık beklemesi; **→ Sonnet-B:** `tests/features/dikkat-href-senkron.test.tsx`.
- **1e → 1f:** `tests/setup.ts` scrollTo saplaması (T13), `notifications/api.ts` başlık sayıları (T14).
- **1f → 1g:** 'Ayarlar · Evrak' / 'Ayarlar · Günlük Akış' etiketleri + tekillik katı (T12).
- **1g-2 → 1h:** `tests/tokens.test.ts` tek bayat yorum satırı (T15 kartı).
- **1h:** devir yok (beş dosya kartla birebir).

### 5.2 Fable bulguları (denetçi → Fable; kapanış durumu)

| Koşu | Sayı | Kapanış |
|---|---|---|
| 1a | 3 (2 orta + 1 düşük) | K-G113-14 sorusu (2026-10-26 kararı → 1f); veli h1 token planı `f5c595e3`; button / sidebar-badge kontrast yorumları → T12 (1g) |
| 1b | 2 yüksek + 1 yüksek (iki yükseltme) | plan `d3f92eb3` / `9657f152`; 1b-2 ve 1b-3 koşuları |
| 1c | 3 | KpiHucre sapması kabul (plan `ff2b8626`); `end` devri; Fable turu |
| 1d | 1 (plan ölçütü 64 → 62) | plan `5084b4d7` |
| 1e | 10 | plan metni 4 (`08c3c102`); K-G113-18 / 19 + zil hata erişilebilirliği + bayat yorumlar → 1f |
| 1f | 3 | etiket çakışması → 1g T12; `exact: true` ölçütten çıktı; dört sayı / kaynak düzeltmesi (`b9fe48e9`) |
| 1g | 8 (1 yüksek, 2 orta, 5 düşük) | K-G113-21 / K-G113-22 kullanıcı kararları (`3dcb9bea`); betik stash kuralı (`eeaf190f`); sablon.ts atıfları → G115; plan beş sayı düzeltmesi; app.css yorumları → 1g-2 |
| 1g-2 | 3 düşük | plan sayısı 4 → 6 (`e53a4011`); tokens.test.ts → 1h; K-G113-21 kenar durumu bilgi |
| 1h | 4 (1 orta + 3 düşük) | Opus eki bilinçli sapma kabul (plan metni); altı it / üç kırmızı sayıları plana; kanıt biçimi betik kuralı kapsamında; StrictMode ayrımı belgede korunur | |

### 5.3 Kapsam dışı bulgular / G115 havuzu / dalga 2 adayları

- **G115 havuzu:** `supabase/functions/trial-emails/sablon.ts` başlık yorumunda 6 satır numaralı atıf; satır-atıf bekçisi
  `TARAMA_DIZINLERI` `supabase/functions` ve `apps/web/scripts` dizinlerini taramıyor (simge adına çevirme + bekçi kapsamı
  ayrı iş).
- **Dalga 2 adayları:** zil "Tekrar dene" menü öğesi seçilince Radix menüsü kapanıyor (sonuç yeniden açınca görülür);
  Takvim sayfasındaki "Anladım" ipucu H1 odağını alıyor (dalga 1 öncesi davranış); 1024–1279 px'te sayfa adı daralabilir
  (karar gereği); başlık atlaması — yönetici `/announcements?sekme=olustur` H1 → H4, `/health` ve `/documents` H1 → H3
  (liste / pano kalıpları); `/settings/isleyis/gunluk-akis` altı adsız 44×24 px anahtar düğmesi (Switch boyutu ve
  erişilebilir ad — doğrulanacak); 375'te 32 px altı etkileşimli hedef 57 (düzeltilmiş sayaç; çoğu liste satırı ad
  bağlantıları ≈ 23 px — dalga 2 liste kalıbı); K-G113-21 kenar durumu — sıradaki adımı olmayan ekranlarda 'son tamam adımın
  etiketi' seçeneği; `/lottery/results` taslak dalı tarayıcıda görülmedi (tohumda kura yok; vitest kapsar).
- **Kapanış taraması gözlemleri:** iki temada aynı beş başlık atlaması (yukarıda); 1280'de yönetici 385 küçük hedef (liste satırı ad bağlantıları); en uzun sayfalar `/finance/analytics` ve `/reports/analytics` (grafik yığınları, 320'de 5 574 px) — dalga 2 pano / liste kalıpları.

### 5.4 Dersler (hafızaya işlendi)

- Playwright ölçüm tuzakları: `click()` otomatik kaydırır (DOM `el.click()`); `addInitScript` `document`i gözler; Radix
  açıkken `aria-hidden` (CSS seçici + rozet önce okunur); RR geçişi eski sayfayı tutar (soğuk yükleme ile ölç); byte düzeyi
  Türkçe grep sahte eşleşir; `vite preview` yalnız `[::1]` (`localhost`); sr-only kabın içindeki span doğal boyutunu
  bildirir (görünürlük kabın dikdörtgeninden).
- Tipografi ölçütü ("≤ N satır") sınıf adıyla değil sütun ÷ sözcük genişliği ölçülerek yazılır; dar ekran tasarım kararı
  karta yazılır (1g yükseltmesi).
- Sonnet kırmızı yeniden üretimi için `git stash` kullanırsa autocrlf LF dosyayı CRLF'e çevirir → betik kuralı + kart
  yasağı.
- H1 / başlık gibi yaygın bir değişiklik kapsam dışı testleri ve e2e metinlerini kırar; devir mekanizması bunu tek turda
  kapatır ama kart yazılırken "değişen şeyi ANAN dosyalar" önceden taranmalı (1d, 1e).
- Büyük iş akışı sonucu dosyaya; `resumeFromRunId` haftalık kota sonrası tamamladı (1d).
- Eş oturum kod isteği (observer-sessions-11, T11) reddedildi: Fable proje kodu yazmaz, çakışma uyarısı verildi.
- Plan sayıları: kart gönderilmeden önce HER grep tabanı ölçülür (kontrast.test 'dört' → 6; UI_TURKCE_DIZE 10 → 11; byte grep
  '→ 0' karşılanamaz; ui-tarama 71 / 60 ≠ 58 → 61).

## 6. Tarayıcı turu

- **Koşu turları (commit gövdelerinde ayrıntı):** 1a görsel tur 26 + 13 kare (iki tema, üst çubuk 1024–1920); 1b diyaloglar
  375 / 768, DatePicker v2, sekme okları; 1c showcase 320 / 375 / 1280 × iki tema; 1d menü 21 / 16 / 5, 17 grup sayfası H1 +
  sekme satırı, komut kutusu; 1e soğuk açılış kaplaması 1 / 1 / 1 (taban 7 / 7 / 8), belge başlığı 8 rota, yapışkan kenar
  çubuğu, 21 menü H1 odağı, geri dönüş 600 → 600, tembel yığın hatası, zil; 1f üst çubuk 4 genişlik, Yardım grupları,
  zil hata klavye, veli başlıkları; 1g adım şeridi 320 / 375 (tek görünür etiket) ve 640 / 768 (yedi etiket ≤ 2 satır),
  Yardım 'Ayarlar · …' etiketleri.
- **Kapanış turu:** klavye turu (§4.2), soğuk açılış (§4.2), 12 rota × iki tema × 1280 / 375 görsel tur (§4.2) ve adım şeridi 320 / 375 / 640 / 768 — hepsi `e546fd34` ya da `c445daa6` derlemesinde, önizleme sunucusu 4173, aynı gün `db reset` sonrası tohum.

## 7. Sonraki adımlar ve 🔒

1. **Yayın:** dalga 1 yerel `dev`'de; `dev`'e toplu push ve `main` PR'ı kullanıcı kararı (toplu push politikası). Yayın
   öncesi: CI (vitest 1 500 s+), deploy, kimliksiz duman; 🔒 kimlikli duman.
2. **E-posta şablonları (🔒):** v2.1-2026-10 / v1.1-2026-10 etiketleri yalnız depoda; SMTP kurulunca panele kopyalama
   talimatı `emails/README.md` (panelde hâlâ canlı şablon yok).
3. **Dalga 2 planı:** P16 §9 ve bu raporun §5.3 adayları (liste / pano kalıpları, başlık atlaması, 32 px altı hedefler,
   Switch adı, zil menüsü, adım şeridi kenar durumu).
4. **G115 havuzu:** sablon.ts satır atıfları + bekçi kapsamı; P16 KT kalemleri (KT-07 çok kampüslü yazma akışları vb.).
5. **🔒 Kullanıcı adımları:** yayın sonrası canlı duman (ön kayıt formu telefonda, Yardım Merkezi etiketleri, diyalog Esc
   odak dönüşü); Resend / SMTP kurulumu.
