# 62 · Operatör Araçları — Kapanış Raporu (G60b)

**Tarih:** 2026-09-15 · **Dal:** `dev` (yerel, push YOK — toplu-push politikası) ·
**Spec:** `docs/superpowers/specs/2026-09-15-g60b-operator-araclari-design.md` (K1-K5, Y1-Y3) ·
**Plan:** `docs/superpowers/plans/2026-09-15-g60b-operator-araclari.md` (Dalga A, A2, B, C, D, E, E1, F) ·
**Üst belge:** `docs/audit/61-platform-paneli-ap5.md` §5 "ürün kararı isteyen 12 kalem" → kullanıcının seçtiği (c) paketi;
yol haritası `docs/superpowers/plans/2026-09-09-kalan-isler-yol-haritasi.md` Faz 5 ·
**Mimari:** teknik-mimari.md §7.2t (YENİ) / §7.2p bakım dalı / §7.2q katalog 24 / §11 #23, 23c, 23d, 23g, 23h / §19 ·
**Yöntem:** `fable-opus-sonnet` × 6 koşu (A, A2, B, C, D, E1); A üç ret sonunda `yukseltildi` (plan boşluğu — bekçi pgTAP
dosyaları kapsam dışıydı; kullanıcı onayıyla A2 koşusu), diğer beşi tur 0'da Opus denetiminden geçti. Dalga E Fable'ın
Playwright MCP ile yerel yığında koştuğu görsel turdur (kod yazılmadı). Toplam alt-ajan maliyeti ≈ 4,61 M token / 6 koşu /
≈ 193 dk duvar saati (§3).

## §1 Özet

Brainstorming beş soruyla (K1-K5) ve üç yaklaşım kararıyla (Y1 bekçi dalı, Y2 anon DEFINER RPC + 60 sn poll, Y3 istemci xlsx)
kapandı; spec ve plan kullanıcı onayıyla kilitlendi. Operatörün göreceği değişiklikler:

| Alan | Önce | Sonra |
|---|---|---|
| Duyuru / bakım | Yok — operatör okullara ulaşamıyordu; bakım için sistem kapatılamıyordu | `platform_announcements` (bilgi/uyarı/bakım × tümü/personel/veli, zamanlanmış pencere); şerit dört kabukta (`/login`, `/admin/login` dahil), bakım şeridi `role="alert"` ve kapatılamaz; **gerçek DB bakım kilidi** — bekçi fonksiyonlarına `bakim_modu` dalı (platform admin + `service_role` muaf, destek yazışması ve denetim sürer) |
| `/admin/announcements` | — | Yeni ekran: aktif/planlı/geçmiş/tümü sekmeleri (`?durum=`), form diyaloğu (bakımda bitiş zorunlu ≤ 72 sa, istemci + DB CHECK), Düzenle / Yayından kaldır ("Bakımı şimdi bitir"); yayın/kaldırma aal2 |
| Dışa aktarma | xlsx altyapısı vardı (`lib/excel.ts`), platform ekranlarında düğme yoktu | Okullar (8 kolon) / Talepler (7) / Denetim (5, **IP yok**) "Excel'e aktar"; tavan 2 000, `admin_log_export` audit satırı ÖNCE dosya SONRA (log yazılamazsa dosya inmez) |
| Okul listesi | Yalnız `created_at desc` | Ad / Kayıt tarihi / Abonelik bitişi başlıkları tıklanabilir, `?sirala=&yon=`, `aria-sort`, keyset (aboneliksizler her yönde sonda), md-altı "Sırala" Select; yeni "Kayıt Tarihi" kolonu |
| Paket AI limiti | `plans.ai_daily_limit` kolonu vardı, panelden düzenlenemiyordu | Paket diyaloğunda "Günlük AI istek limiti" (boş = kapalı, 0..10000), kartta ve okul detayı Özet'inde satır; `admin_update_plan` 6-param |
| Audit kataloğu | 21 anahtar | 24 (`platform.announcement_published` · `platform.announcement_unpublished` · `platform.export`), dört yerde parite |
| Hata eşlemesi | `destek_oturumu_yasak` / `salt_okuma` | + `bakim_modu` ("Sistem bakımda; değişiklikler geçici olarak kapalı."), global toast eylemsiz (E-1) |

## §2 Commit tablosu (13 commit, hepsi yerel `dev`)

| Commit | Tip | İçerik |
|---|---|---|
| `05a433c2` | docs | Spec: K1-K5, Y1-Y3, §1 şema, §2 RPC sözleşmeleri, §3 ekranlar, §4 test, §5 güvenlik |
| `dbe5f895` | docs | Plan: Faz 0 keşif tablosu, Dalga A-F, kabul ölçütleri |
| `8507e707` | feat | Dalga A: migration `20260914100000` (tablo + 5 RPC + bekçi bakım dalı + katalog 24) ve `20260914110000` (`admin_update_plan` 6-param, `admin_search_organizations` sıralama), pgTAP 110 (64 assert), 66/87/91/92/94/95 güncel, `PLATFORM_AUDIT_ACTIONS` +3, etiketler, EF `update_plan` `aiDailyLimit` |
| `4536c04e` | docs | Plan: Dalga A kapanışı (yükseltme dersi, bekçi tabanı düzeltmesi); teknik-mimari §7.2c katalog +3 |
| `cd3f5108` | feat | Dalga B: `PlatformDuyuruSeridi` (4 kabuk), `/admin/announcements` + form diyaloğu, nav "Duyurular", `bakim_modu` eşlemesi (+35 test) |
| `566a0d88` | docs | Plan: Dalga B kapanışı |
| `6d28bff5` | feat | Dalga C: `useExcelAktar`, `logExport`, üç listede düğme, Denetim'de IP yok (+13 test) |
| `84b5f8eb` | docs | Plan: Dalga C kapanışı (tavan eşitlik bulgusu D'ye devir) |
| `54d16bb5` | feat | Dalga D: `AdminTablo` nesne kolon + `aria-sort`, `?sirala=&yon=`, `okulSiralamaImleci`, paket AI limiti alanı/kart/detay, tavan `>=` (+26 test). ⚠ Mesajdaki "tam vitest PASS" iddiası yanlıştı (§6 ders 5); düzeltme plan dosyasında |
| `8ef72a06` | docs | Plan: Dalga D kapanışı |
| `faba5a54` | docs | Plan: Dalga E görsel tur kaydı, 3 bulgu, vitest kapı düzeltmesi |
| `1736f975` | fix | Dalga E1: `providers.tsx` `bakim_modu` eylemsiz toast (E-1), şerit `line-clamp-2 md:line-clamp-none md:truncate` + `title` (E-3), +4 test; plan karar notu (E-2 Faz 7) |
| (bu commit) | docs | Rapor 62, teknik-mimari §7.2t / §7.2p / §7.2q / §10.1 / §11 / §19, CLAUDE.md damga `20260914110000`, yol haritası G60b KAPANDI, hafıza |

## §3 Workflow koşu istatistikleri

| Koşu | Run | Ajan | Token | Süre | Tur | Not |
|---|---|---|---|---|---|---|
| G60b-A | `wf_c183ab20-6cd` | 10 | 1,62 M | 85 dk | **yükseltildi** (3 ret) | Tur 0 kritik: `auth.users.email` varchar ↔ `text` 42804, tur 1'de `::text`; tur 1-2 ret sebebi bekçi pgTAP dosyalarının (66/91/94/95) yasak listesinde olması — plan boşluğu |
| G60b-A2 | `wf_8a513c0d-c75` | 3 | 0,30 M | 10 dk | 0 | Kullanıcı onayıyla kapsam genişlemesi: 66 için yeni tabloya `mfa_aal2_kapisi` RESTRICTIVE policy, 91/94 sabit 24, 95 listeleri |
| G60b-B | `wf_3b766090-70a` | 4 | 0,90 M | 35 dk | 0 | +35 test; `QueryClientContext` guard'ı (sağlayıcısız mount) |
| G60b-C | `wf_9e027a3a-4d7` | 4 | 0,75 M | 27 dk | 0 | +13 test; düşük: tavan eşitliği (D'ye devir) |
| G60b-D | `wf_91674ac5-57b` | 4 | 0,77 M | 28 dk | 0 | +26 test; Sonnet-B raporunda bayat ara-durum snapshot'ı ("tsc 10 hata, exit 0") — Opus yeniden üretti, nihai 0 |
| G60b-E1 | `wf_25871c3f-f14` | 3 | 0,27 M | 8 dk | 0 | +4 test; bulgu 0 |
| **Toplam** | 6 koşu | 28 | **≈ 4,61 M** | **≈ 193 dk** | | |

Karşılaştırma: G60 (rapor 61) 6 koşu / 27 ajan / 4,12 M / 371 dk. G60b'nin A koşusu tek başına 1,62 M — üç ret turunun
maliyeti; A2 ile birlikte 1,92 M (bütçenin %42'si). Ders §6 (1).

## §4 Görsel tur (Dalga E; Fable, Playwright MCP, yerel yığın)

**Ortam:** `db reset` → `g60b-tur-fikstur.sql` (5 duyuru: bilgi/tümü süresiz, uyarı/veli, bakım aktif 2 sa, planlı personel,
kaldırılmış; talep + audit satırları) → `functions serve` → `/login` demo-mudur → `/admin` MFA sihirbazı (secret →
`totp.py`, aal2) → tur 375/1440 × koyu tema. Bakım kilidi için demo-mudur'un `is_platform_admin` bayrağı SQL ile geçici
kaldırıldı (bayraklı hesap muaf — beklenen davranış). Toast'lar 4 sn'de kaybolduğundan tıklama + DOM yoklaması tek
`browser_evaluate` betiğinde yapıldı. Görüntüler `.playwright-mcp/g60b-*.png` (gitignored; 7 dosya).

**Doğrulananlar:**
- `/login` kimliksiz: bakım şeridi (`role=alert`, Kapat YOK) + bilgi şeridi (Kapat); veli hedefli uyarı görünmedi (doğru —
  giriş sayfası yalnız `tumu`). 375'te `scrollWidth` 366 = viewport.
- Okul paneli (personel): aynı iki şerit. Veli portalı: bakım + uyarı/veli + "1 duyuru daha" (en fazla 2 kuralı).
- `/admin`: şeritler + nav "Duyurular" (Paketler'den sonra, `Megaphone`).
- **Bakım kilidi:** bayraksız okul kullanıcısı bakım penceresinde yazma denemesi → PostgREST 400 `bakim_modu`, satır yazılmadı,
  global toast "Sistem bakımda; değişiklikler geçici olarak kapalı."; platform admin (bayraklı) aynı yazmayı geçirdi.
- `/admin/announcements`: 3 aktif satır, bakım satırında "Bakımı şimdi bitir", `?durum=planli` URL senkron; form diyaloğu
  tür/hedef Select, tarih + saat, bakımda "bitiş zorunlu" notu, boş gönderimde alan hataları. 375: kart listesi (`role=list`,
  eylemler kartta), `scrollWidth` 366.
- Okullar: `?sirala=ad&yon=asc` → `aria-sort="ascending"`; başlık tıklaması `yon=desc`; "Kayıt Tarihi" kolonu.
- **Excel:** Okullar → `okul-listesi_2026-09-15.xlsx` (8 kolon + 3 başlık satırı: başlık, filtre özeti, tarih) + audit
  `platform.export` (`entity_type 'okullar'`, `satir_sayisi 1`, `organization_id null`); Denetim → `denetim-kayitlari_….xlsx`
  5 kolon, **IP kolonu ve fikstürdeki `10.0.0.1` dosyada YOK**; audit (`denetim`, 2 satır). xlsx içeriği `zipfile` +
  `sharedStrings.xml` ile okundu.
- Paketler kartında "AI asistan limiti" (Kapalı / 20 / 100 / 100); düzenleme diyaloğunda alan = 20 + açıklama; okul detayı
  Özet'te "AI: 20 istek/gün".

**Bulgular ve sonuç:**

| # | Ciddiyet | Bulgu | Karar / düzeltme |
|---|---|---|---|
| E-1 | **orta** | Global mutasyon toast'ı her `destekToastKodu` kodu için "Panelden kapat" (→ `/admin`) eylemi ekliyordu; `bakim_modu`da okul kullanıcısına yetkisiz sayfaya giden düğme çıkıyordu | **Düzeltildi `1736f975`:** `bakim_modu` dalı eylemsiz `toast.error`; `destek_oturumu_yasak`/`salt_okuma` aynen (regresyon testi) |
| E-2 | düşük | Çift toast: özelliğin kendi genel hata toast'ı + global bakım toast'ı | **Faz 7'ye devir:** kaynak özelliklerin `map*Error` yardımcıları (10'dan fazla); doğru yer ortak hata-eşleme katmanı. Bakımda çift toast gürültüdür, yanlış bilgi vermez |
| E-3 | düşük | Şerit metni 375'te `truncate` ile kesiliyor (bilgi/uyarı gövdesi okunamıyor) | **Düzeltildi `1736f975`:** `line-clamp-2 md:line-clamp-none md:truncate` + `title={metin}`; şerit yüksekliğinin md-altında artması kabul |

## §5 Kapsam dışı devirler

**Rapor 61 §5'teki 12 ürün kaleminin durumu:** bu paketle **4 kalem kapandı** — global duyuru/bakım modu · liste dışa aktarma
· okul listesi seçimli sıralama · `ai_daily_limit` paket alanı (proaktif kota uyarısı ve "kaç okulu etkiler" DEĞİL — kısmen).
**Kalan 8 kalem** ayrı brainstorming ister: plan ekleme/silme/yayından kaldırma · panelden okul açma · toplu seçim · 2 saat
oturum tavanında soğuma · denetimde aktör filtresi/gruplama · trend/kohort/Sentry oranı · okul tarafında geçmiş destek
oturumu görünürlüğü · Sistem kartı ayrı ekran · guardian/teacher yollarının org-askı kilidine genişletilmesi (paket L).

**Bilinçli sınırlar (spec §6, ürün davranışı):** bakım penceresinde açık sekmedeki formlar önceden kilitlenmez (yazma anında
toast; şerit zaten uyarır) · duyuru metni düz metin (Markdown/bağlantı yok) · export tavanı 2 000 satır (büyük ihtiyaç
raporlama paketine, v1.1) · Realtime yok — şerit en geç 60 sn'de görünür · planlı bakım için e-posta/SMS yok (Resend 🔒).

**Faz 7 (G62) adayları:** E-2 çift toast → ortak hata-eşleme katmanı (`destekToastKodu`'nu yeniden kullanan tek yardımcı;
rapor 61'deki `useImlecliListe` sepetiyle birlikte) · `tests/routes/documents.test.tsx` "daha göster" testi 10 s tavanına
yakın (yükte 11,7 s; `testTimeout` ya da 50-satır fikstürü daraltılmalı) · `PLATFORM_DUYURU_METIN.form.hatalar.baslikZorunlu`
zorunluluk + uzunluk bilgisini tek metinde birleştiriyor (metin notu).

## §6 Dersler

1. **Bekçi pgTAP dosyaları kapsama BAŞTAN girer.** Yeni tablo / RPC / katalog anahtarı eklendiğinde 66 (MFA politikası
   kör-tarama), 91/94 (`admin_audit_actions` sabiti), 95 (grant paritesi: grant'siz tablo listesi + anon EXECUTE listesi)
   kaçınılmaz olarak değişir. Planda yasak listesine koyunca A koşusu üç ret turu yedi ve yükseltildi; A2 kullanıcı onayı
   gerektirdi. Maliyet: A+A2 = bütçenin %42'si.
2. **`returns table … text` ↔ `auth.users.email varchar(255)` 42804.** Yeni RPC'nin kendi pgTAP'ı yoksa "her çağrıda hata"
   düzeyinde kritik kaçar; `::text` cast + 8 assert kapattı. Kural: yeni RPC'nin en az bir pozitif çağrı asserti.
3. **Bekçi fonksiyonunun tabanı SON tanımdır.** Planda `20260828200000` (ilk tanım) verilmişti; doğrusu
   `20260901120000` (G43 Y5). Sonnet-A kendisi buldu. Emsal `grep -rl "function public.<ad>" supabase/migrations | sort |
   tail -1` ile verilir.
4. **66 bekçisi RLS açık her tabloda `mfa_aal2_kapisi` RESTRICTIVE policy ister** — grant'siz tabloya da yazılır (G46 kalıbı);
   policy grant vermez, bekçi de yeşil kalır.
5. **Kapı komutunun kendi çıkış kodu zincire bağlanır; tam koşu sırasında paralel ağır iş başlatılmaz.** `54d16bb5` mesajındaki
   "tam vitest PASS" iddiası yanlıştı: koşu sırasında `db reset` + `functions serve` başlattım, `documents.test.tsx` 10 s'de
   zaman aşımına düştü, zincir `grep` çıkışına bağlı olduğundan commit geçti. Düzeltme plan dosyasında; kapanış kapısı sessiz
   ortamda yeniden koşuldu (§7).
6. **Tur reçetesi eklentileri:** bayraklı hesap bakım kilidinden MUAF (beklenen) — kilit testi için bayrak SQL ile geçici
   kaldırılır, sonra geri verilir · toast 4 sn'de kaybolur → tıklama + DOM yoklaması tek `browser_evaluate` betiğinde ·
   Playwright indirmeleri `.playwright-mcp/`e düşer (gitignored), xlsx içeriği `zipfile` + `sharedStrings.xml` ile okunur.
7. **Sağlayıcısız mount.** `AuthSplitLayout` testleri `QueryClientProvider` olmadan render eder; şerit `QueryClientContext`
   guard'ıyla null döner. Kabuk-genel bileşen eklerken "hangi testler bu kabuğu çıplak mount ediyor" sorusu plana girer.
8. **Sonnet raporundaki kanıt ara-durum snapshot'ı olabilir** ("tsc 10 hata, exit 0"). Opus'un kanıtı bağımsız yeniden
   üretmesi kuralı işledi; Fable kapısı da aynı komutları koşar.
9. **Kabul ölçütü grep'i yorum metnine takılabilir.** E1 koşusunda `grep -c "line-clamp-2"` yorumdaki geçiş yüzünden 2 çıktı;
   Sonnet yorumu yeniden yazdı. Ölçüt yazarken "yorum hariç" ya da desen daraltması not edilir.

## §7 Kapanış kapısı (Fable, 2026-09-15, sessiz ortam — paralel iş yok)

| Kapı | Sonuç |
|---|---|
| `npx tsc --noEmit` | 0 |
| `npm run lint` | temiz |
| `npm run build` | temiz |
| `npm run check:bundle` | 245,87 KB / 260 KB bütçe (BAŞARILI; G60 kapanışı 243,97 — şerit her kabukta +1,9 KB) |
| `npx vitest run` (tam paket) | 305 dosya / 5788 test PASS, exit 0 |
| `npx -y supabase@2.116.0 db reset` + `test db` | 115 dosya / 5578 assert PASS |
| `npx -y deno@2 check supabase/functions/platform-admin/index.ts` | 0 |
| Anti-pattern grep (ham hex · `dark:` · ham `<button|<input` · `not in (select` · `service_role` istemcide) | 0 (Opus her koşuda; Fable E1 diff'inde) |

Toplam yerel commit (origin/dev'e göre): 92 — push kararı kullanıcıda (toplu-push politikası).
