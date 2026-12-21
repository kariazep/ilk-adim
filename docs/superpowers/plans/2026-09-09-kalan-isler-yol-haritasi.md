# Kalan İşler Yol Haritası — Envanter + Fazlı Plan (2026-09-09)

> **Rev. 2 (2026-09-21):** Faz 1-8 kod kalemleri KAPANDI; güncel envanter ve paketleme
> `2026-09-21-kalan-isler-envanteri-rev2.md` belgesindedir (bu dosya tarihçe olarak kalır).
>
> **Amaç:** Depodaki tüm "sonraya bırakıldı / kapsam dışı / devir / borç / 🔒 kullanıcı adımı"
> kayıtlarını tek listede toplamak, bayat olanları ayıklamak ve kalanları uygulanabilir fazlara
> bölmek. Bu belge bir **plan üst belgesidir**; her faz kendi görev kartı/spec'i ile açılır
> (`fable-opus-sonnet` döngüsü, CLAUDE.md Orkestrasyon).
>
> **Yöntem:** Fable 2026-09-09'da 59 denetim raporunu (`docs/audit/`), `teknik-mimari.md`
> §14-§16'yı, hafıza dosyalarını, görev kartlarını, e2e/test/EF kaynaklarını ve kökü taradı;
> her adayı `grep`/`deno check` ile bugünkü koda karşı doğruladı. **"Doğrulandı"** = bugün
> kodda açık olduğu kanıtlı. **"Kayıt"** = rapor öyle diyor, bu turda yeniden ölçülmedi.

---

## 0. Envanter özeti (Faz 0 — keşif çıktısı)

### 0.1 Bayat çıkan kayıtlar (plana GİRMEZ)

| Kayıt | Gerçek durum | Kanıt |
|---|---|---|
| Hafıza: "Veli sayfası menülere bölünecek" (G02 sonrası karar) | **YAPILDI** — G30 ara görev P1 ile `/portal/parent` 11 alt rota | `apps/web/src/features/parent-portal/rotalar.ts:18-30`, `routes/router.tsx:205-218` |
| Hafıza: "Devamsızlık modülü tasarımı — sıradaki adım writing-plans" | **ESKİ UYGULAMAYA AİT** (Firebase, PR #66, Temmuz); yeni üründe devamsızlık uyarıları G24 ile canlı | `docs/audit/24-devamsizlik-uyari.md` |
| G20 devir #13 `components/ui/data-table.tsx` ölü kod | **SİLİNMİŞ** | dosya yok |
| G34 "Muhasebe fatura üretimi arayüz yolu" | **KAPANMIŞ** — dialog accounting roster'ını kullanıyor | `features/fees/components/generate-invoices-dialog.tsx:29` |
| G34 "çoklu-vasi ölü Sil butonu" | **KAPANMIŞ** — `submittedBy === currentUserId` kapısı var | `features/parent-portal/components/dekont-yukle.tsx:137` |
| G26 erişim kontrolü §9 #2/#4 MAINTAIN/TRIGGER/REFERENCES | **KAPANMIŞ** — G40 x/t/m 59→0 | `supabase/tests/database/95_g40_grant_paritesi.sql` |
| G09 KRİTİK #1 medya RPC anon | **KAPANMIŞ** — G27 + G40 canlıda | `docs/audit/40-grant-paritesi.md` §7.1 |
| G47 flake / testTimeout / CI JSON raporu | **KAPANMIŞ** 2026-09-05 | `docs/audit/47` §6 |
| `docs/superpowers/plans/*` içindeki `- [ ]` kutucukları | Plan şablonu kalıntısı, iş takibi değil | tüm kapanmış planlarda da açık |
| Faz 3 madde 3.2 şoför atama geçmişi RPC'si (G58 keşfi 2026-09-10) | **KAPANMIŞ** — G21 Devir kapanışı A; `fetchDriverAssignments` tam geçmiş + detay diyaloğu soluk satır | `features/drivers/api.ts:193-217`, `sofor-detay-dialog.tsx:336-362` |
| Faz 3 madde 3.3a/b/c (güzergâh `locationId`, `transportKeys.counts`, `staffKeys.list`) | **KAPANMIŞ** — G21 Devir A-B, G20 Faz 5A | `transport/api.ts:45-52,228-248`, `staff-members/api.ts:32-42` |
| Faz 3 madde 3.5 tek-okullu Y4 / `RequireOrg` error dalı / `verify-email` sayacı | **KAPANMIŞ** — G43 KK9 / G48 / G42 T15 | `notification-bell.tsx:143-157`, `guards.tsx:145`, `verify-email.tsx:17-33` |
| Faz 4 madde 4.5 `document_catalog_org_idx` kaldırma + `save_document_catalog` sınırlarının RPC'ye taşınması (G58 kapanış grep'i 2026-09-10) | **KAPANMIŞ** — G45 Faz 2 Görev 11 (`drop index if exists` + RPC `gecersiz_girdi` kapısı). 4.5 TAMAMEN KAPANMIŞ (G74 keşfi 2026-09-21, rapor 75): `is_submitted` G59'da düşürüldü (`20260911100000`; kalan referanslar `driver_documents` G21 bilinçli + dışa aktarma etiketi), `sign-view` `pii.viewed` G45 Faz 2 Görev 4'te istemciden (`log_pii_view` `child_document`); bayat EF yorumu G74'te düzeltildi | `20260904120000_g45_katalog_sinirlari.sql:8-24`, `manage-child-documents/index.ts:600` |
| Faz 5 Dalga A `admin_list_org_audit` DROP "durumu doğrula" | **KAPANMIŞ** — G39 düşürdü | `20260828230000_g39_denetim_rpc.sql:289` |
| Faz 6 madde 6.1 mobil veli kapısı (login'de ön kayıt bağlantısı + "kura 15 Ağustos" rozeti) | **KAPANMIŞ** — G42 Task 11 (K4) bağlantı form sütununda; rozet metni kaynakta yok (0 eşleşme) | `routes/auth/login.tsx:314-319` |
| Faz 6 madde 6.3 `autoFocus` / `enterKeyHint` / username alanları / 6.4 `aria-pressed` | **BÜYÜK ÖLÇÜDE KAPANMIŞ** — G42 T15 sonrası: `autoFocus` 4 auth dosyasında, `enterKeyHint` 4, `autoComplete="username"` 5, `aria-pressed` login'de. 6.3'te AÇIK kalan: rate-limit'te "ne kadar bekle" metni; 6.4'te AÇIK: beni-hatırla accname, MFA odak iadesi, `FormHata` tek kalıp (bu turda ölçülmedi) | `grep -rn autoFocus apps/web/src/routes/auth` |
| Faz 6 madde 6.2 güven bloğu | **AÇIK** (doğrulandı) — `HukukiMetinBlok` auth rotalarında 0 kullanım; register'da KVKK onayı yok; U1 hukukçuya bağlı | `grep -rn HukukiMetinBlok apps/web/src/routes/auth` = 0 |
| Faz 8 madde 8.3/8.7 (8.5 KAPANDI G66 2026-09-17; 8.4 KAPANDI G68 2026-09-18; 8.6 KAPANDI G69 2026-09-18) | **AÇIK** (doğrulandı) — `deneme-bitis` gönderen EF yok; `/guardians` rotası yok; `/branches` → `/` redirect; okul tarafı CommandK yok | `router.tsx:538`, `grep -rln deneme-bitis supabase/functions` = 0 |
| Faz 5 A `admin_list_org_audit` DROP · B E9 AdminShell 375 px · C kapı SIRASI testi · C `kart-basligi-paritesi` glob'u (G60 keşfi 2026-09-14) | **KAPANMIŞ** — G39 `:289` drop; mobil Sheet aynı `AdminSidebarIcerik` + `ThemeToggle`; pgTAP `91:338` assert 20; glob `platform-admin/components/**` | `20260828230000:289`, `admin-shell.tsx:186,297-311`, `91_g39:330-338`, `kart-basligi-paritesi.test.ts:66-71` |
| 38 §6f `/settings/support/:id` Yanıtla/Kapat UI kilidi · `assistant-destek:{org}` anahtarı · 43 §7 'incident' tek etiket (G60 keşfi) | **KAPANMIŞ** — `destek-detay.tsx:185,196,231`; `ai-assistant/index.ts:446` (G57); sözlük `Record<…'incident'…>` kilitli | `docs/audit/61` §1 |
| Faz 6 madde 6.2 / 6.3 / 6.4 kalanları (G61 keşfi 2026-09-16) | **KAPANDI G61** — 6.2 platform metinleri + onay tablosu; 6.3 süre metinleri; 6.4 accname/aria-pressed/MFA odak zaten kapalıydı (tarayıcı teyidi G61 turunda), toggle adları + bayat hata + odak iadesi G61'de | `docs/audit/64` §1 |

### 0.2 Doğrulanmış açık kalemler — kısa liste (ayrıntı fazlarda)

**Kod hijyeni (küçük, kanıtlı):**
- `components/ui/confirm-dialog.tsx:53` "Vazgeç" gömülü metin (G24/G25'ten beri; CLAUDE.md kuralı ihlali).
- `features/prereg/components/sihirbaz-adimlari.tsx:150` ham `<button>`; `routes/auth/login.tsx:155,212` ham `<button>` (G42 §6) — design-guard yakalamıyor.
- `components/layout/topbar.tsx:73` bayat "249.46/250 KB" yorumu.
- `components/layout/nav-items.ts:172` bayat `SettingsTabs` yorumu; `features/privacy/api.ts:673` + `messages.ts:338` bayat "yalnız owner" yorumu; `components/ui/katlanir-bolum.tsx:9` localStorage yorumu (G55 §6).
- `apps/web/src/features/children/components/child-form.tsx:206` içinde `HealthCardForm` kendi `<form>`'unu açıyor — iç içe form (React hatası; G38 §6f).
- `supabase/functions/lottery-report/index.ts:1463` `deno check` 2 hata (bu turda koşuldu; diğer 20 EF temiz). CI'da `deno check` adımı YOK.
- `teknik-mimari.md:3096` (+1 yer) `/on-kayit/:kod` yazımı — gerçek rota `/on-kayit?kod=`.
- `teknik-mimari.md:1900-1910` §7.2c audit kataloğu G21-G25 anahtarlarıyla senkron değil (kendi notu).
- Kökte artık dizinler: `--match/`, `80_g30/` (boş, izlenmiyor), `773` (ls ile erişilemeyen giriş).

**E2E süiti (CI yalnız `workflow_dispatch`, bu yüzden fark edilmemiş):**
- Şifre bulucusu `getByLabel('Şifre', { exact: true })` — `davet-giris.spec.ts:64` ve diğerleri (G55 §6 #1).
- `temel-akis.spec.ts:62` "Panele Git" — gerçek metin "Genel Durum’a git" (G48 §8a).
- `muhasebe.spec.ts:61` "TAM 6 link" — sidebar artık 7 link (G41 §6).
- `davet-giris.spec.ts:47` sabit `birthDate: '2021-03-01'` → `manage-child` `gecersiz_girdi` (G41 §6, kök neden araştırılmadı).

**KVKK / güvenlik teknik borcu (doğrulanmış):**
- `purge_queue`'yu işleyen Edge Function YOK — imha DB'de tam, storage'da eksik (G26 saklama §6 #1).
- `guardians.deleted_at` dolduran yol YOK — `veli_silinmemis` kapısı her zaman reddeder (G26 haklar §7 #1).
- `20260822110000_g26_erisim_log_okuma.sql:335` + `20260821120000_g26_haklar_export.sql:84` `NOT IN` (repo yasağı; bugün zararsız).
- `audit_log` NULL-org satırları saklama kapsamı dışı (G26 erişim logu §7 #6).
- MFA asimetrisi K5: aal1 veli `consents`'i PostgREST'ten okuyamaz (G25/G26).
- `upsert_child_with_guardians` UPDATE modunda `class_id = v_class_id` koşulsuz (`20260905110000_g45_ozel_egitim_riza_kapisi.sql:401`) — jsonb'de anahtar yoksa sınıf sessizce null'lanır (G20 devir #2; G23 trigger'ı üyeliği korur, kolonu değil).
- `assistant-destek:{org}` ayrı oran-sınırı anahtarı YOK — destek yazma oturumu okulun AI kotasını paylaşır (G38 §6f).
- `manage-media` / `manage-bulletin-photos` mükerrer `finalize` → kırık foto + yetim satır (G23 §7 #21, parked).
- ~~`children.status` CHECK kısıtı yok (G26 saklama §6 #10)~~ — BAYAT (kısıt `20260803100000:42-47` ile var; G57 Dalga A'da bulundu).
- `get_child_health_summary` 4 migration'da tanımlı, 3'ü bayat (çalışma zamanı risksiz, okunabilirlik).
- `packages/shared/src` ESLint kapsamı dışında (`apps/web/eslint.config.js` yalnız `src/**`).
- `react-hooks/exhaustive-deps` kapalı, 22 dosyada 30 uyarı (`eslint.config.js:75`).
- `child.view` izni tanımlı ama kullanılmıyor (`packages/shared/src/permissions.ts:30`; G45 §6 #1).

**İşlevsel boşluklar (kayıt + kısmen doğrulanmış):**
- Kura düzenleme modu UI'ı yok (`lottery-form-dialog.tsx` yalnız create; G30 §7 #1).
- Şoför atama GEÇMİŞİ okuma yüzeyi yok; güzergâh formu `locationId` göndermiyor; `transportKeys.counts`/`staffKeys.list` kampüs taşımıyor (G21 §7 a/c/d).
- `/ozet/*` ekranları org geneli (per-kampüs filtresi yok; G30 §7 #2).
- `/settings/support/:id` Yanıtla/Kapat düğmeleri destek oturumundaki admin için UI kilidi yok (G38 §6f).
- Evrak modülü devirleri (G45 §5): `/documents` dört durumlu hücre + görsel yeniden tasarım · R12 (shift filtresi / dosya görüntüleme dar RPC / tebliğ modal RPC) · toplu tebligat · `is_submitted` düşürme · `get_document_compliance` performans + sayfalama · `document_catalog_org_idx` gereksiz · `sign-view` `pii.viewed` audit'i · `save_document_catalog` sınırlarının RPC'ye taşınması.
- G46 Kayıt belgeleri üretimi — **KAPANDI 2026-09-14** (spec Rev. 1 + plan 6 dalga; rapor `docs/audit/60-kayit-belgeleri.md`).
- Platform paneli AP5 havuzu (G38 §6f, G39 §6f, G43 §6 + hafıza "kalan devirler").
- Giriş deneyimi stratejik 3 paket (G42 §5): mobil veli kapısı · güven bloğu (KVKK bağlantıları — hukukçuya bağlı) · sıfır-sürtünme kimlik.
- Personel veri paketi + okulun TÜM verisinin Excel dışa aktarımı (§16 "v1.1'e kalır").
- v1.1 yol haritasında hâlâ YOK olanlar (§15.1, grep ile doğrulandı): akademik yıl devri · öğrenci toplu içe aktarma · bağımsız Veliler ekranı · şube dağıtımı ekranı (`/branches` → `/` redirect) · QR kiosk · okul tarafı CommandK · deneme-bitiş e-postası işi (`emails/deneme-bitis.html` hazır, gönderen yok).

**🔒 Kullanıcı adımları (ajan yapamaz) — bkz. Faz 0.**

---

## Faz 0 — 🔒 Kullanıcı adımları (paralel, sürekli)

Ajan bunları YAPMAZ; plan yalnız toplar ve sırayı önerir. Her madde kapandığında ilgili
hafıza/rapor satırı güncellenir.

| # | Adım | Kaynak | Neyi açar |
|---|---|---|---|
| U1 | **Hukukçu incelemesi:** aydınlatma + 2 açık rıza (v3.0) + KVKK başvuru + DPA taslağı + Gemini alt-yüklenici cümlesi + saklama süreleri (ayrılan çocuk, `audit_log`, `medication_logs`, `lottery_snapshots`/`lottery_entries`) + yedek saklama süresi | §15.2, §16, 26-erişim-logu §5 #1, 41 §7 #8 | İkinci müşteriye satış kapısı; Faz 2'de saklama sürelerinin girilmesi; G61 güven bloğu |
| U2 | **Saklama sürelerini `/settings/privacy`'ye girmek** (bugün boş → imha KAPALI) | 26-saklama §5 #1 | Faz 2'deki purge EF'inin anlamlı olması |
| U3 | **Domain + Resend/SMTP** + `emails/` şablonlarını panele kopyalama + davet regresyonu | §8.4, `emails/README.md` §🔒, CLAUDE.md | Deneme-bitiş e-postası (G63), destek@ adresi, G43 devir #3 |
| U4 | **Turnstile 4 sıralı adım** (Cloudflare site → `vars` → deploy → EN SON panel captcha AÇ) — durumu teyit et | 27-düşük §5 #2 | — |
| U5 | **Parola politikası panel:** minimum 10 + Leaked password protection AÇ; advisor teyidi | 27-yüksek §5 | — |
| U6 | **PITR AÇ + `docs/runbooks/restore.md` tatbikatı** (hiç yapılmadı) | 08 §4.2 5a, runbook | §15.2 "geri yükleme testi yapıldı" |
| U7 | **Uptime monitor** (health ucu canlıda: `supabase/functions/health`) | bekleyen-actions-kuyruğu | §15.2 |
| U8 | **Sentry ilk gerçek olay + sourcemap** doğrulaması; DSN host `*.ingest.de.sentry.io` teyidi | 27-yüksek §5 #4 | Scrub'ların canlı kanıtı |
| U9 | **ilkadim.netlify.app + eski Firebase projesi kapatma** | CLAUDE.md | — |
| U10 | **Karar:** `manage-mfa admin-reset` doğrudan aal2 istesin mi? | 38 §6d | Faz 2 görev listesine girer/girmez |
| U11 | **Karar:** kilitli kura/`applications.enrolled` satırlarının saklama modeli (D7 açık konu) | §16, 26-saklama §6 #4 | Faz 2 |
| U12 | **Birikmiş canlı duman turları:** G42 §9.4 (6) · G45 §9.6/§10.8 iki tema 7 yüzey · G53 §7 (3) · G55 §7 (3 oturum) · G41 §7 (drand/sahne/A4) · G26 bölüm listeleri | ilgili raporlar | Gerileme tespiti |
| U13 | **Platform hesabında MFA kurulumu** + `organizations.status<>'active'` kontrolü (G43 hafıza) | g43 hafıza | — |

---

## Faz 1 — G56 · Hijyen ve borç temizliği (küçük, düşük risk)

> **KAPANDI 2026-09-09** — 4 dalga, 10 commit (`a706dad7..6581087f`), kapanış raporu
> `docs/audit/56-hijyen-paketi.md`. Devirler: rapor §6 (kura.tsx ham buton, KVKK çıpa yükleme
> penceresi, pgTAP 93 #15 ortam varsayımı, exhaustive-deps → Faz 7).

**Neden önce:** Hepsi kanıtlı, birbirinden bağımsız, hiçbiri şema değiştirmez; e2e süitini
yeniden çalışır hâle getirir ve sonraki fazların doğrulama kapısını onarır.

### Görevler ve kabul ölçütleri

| # | Görev | Dosyalar (kapsam) | Kabul ölçütü |
|---|---|---|---|
| 1.1 | **E2E ortak `girisYap()` yardımcısı** + şifre bulucusu düzeltmesi + 3 bayat spec onarımı ("Panele Git" → `ONBOARDING_METIN.basari.panelegit`; sidebar 6→7; `davet-giris` `birthDate` kök nedeni) | `apps/web/e2e/**` (yalnız e2e) | `npx playwright test` yerelde tüm spec'ler yeşil (çıktı rapora); `grep -rn "getByLabel('Şifre'" apps/web/e2e` = 0; kök neden `davet-giris` için kanıtlı (EF yanıtı) |
| 1.2 | **`lottery-report` deno tip hatası** + **CI'ya `deno check` adımı** (21 EF) | `supabase/functions/lottery-report/index.ts`, `.github/workflows/saas-ci.yml` | Yerel `npx --yes deno check` 21/21 temiz; CI adımı `$SUPABASE_CLI` kalıbıyla pinli; ilk push'ta Actions yeşil |
| 1.3 | **Gömülü metin süpürmesi:** `confirm-dialog.tsx:53` "Vazgeç", `button.tsx:60` "Yükleniyor", `label.tsx:24` "(zorunlu)", `sihirbaz-adimlari.tsx:594` başlık, `settings/privacy.tsx:480` "İptal" → i18n katalog | ilgili 5 dosya + `components/ui/messages.ts` (yoksa yeni) | `grep` ile 5 literal sıfır; ilgili vitest dosyaları yeşil; `/dev/showcase` etkilenmedi |
| 1.4 | **Ham `<button>` temizliği** (`sihirbaz-adimlari.tsx:150`, `login.tsx:155,212`) + **design-guard genişletmesi**: `src/**` içinde ham `<button`/`<input` yasağı (izinli: `components/ui/`) | 3 dosya + `apps/web/tests/design-guard.test.ts` | Bekçi eklendiğinde ihlal listesi 0; mutasyon kanıtı (bir dosyaya ham `<button` eklenince test kırmızı) |
| 1.5 | **İç içe `<form>`** (`child-form.tsx` ⊃ `HealthCardForm`) | `features/children/components/child-form.tsx`, `features/health/components/health-card.tsx` | jsdom konsolunda "validateDOMNesting" uyarısı 0; `children-form.test.tsx` + `health` testleri yeşil; davranış (kaydet/doğrulama) değişmedi |
| 1.6 | **G55 §6 kalanları:** destek sayfası mobil düğme taşması · `nav-items.ts:172` yorum · `privacy/api.ts:673` + `messages.ts:338` yorum · `katlanir-bolum.tsx:9` yorum · `configure({defaultHidden:true})` kaldırma (2 test) · `43_role_can.sql` mesaj biçemi · KVKK "Bu sayfada" listesinin `childId`'ye göre süzülmesi | listelenen dosyalar | Her madde için grep/görsel kanıt; Playwright 375px destek sayfası görüntüsü |
| 1.7 | **Bayat yorumlar:** `topbar.tsx:73` bütçe yorumu; `get_child_health_summary` eski 3 tanımın başına "BAYAT — kanonik: 20260822110000" notu (SQL gövdesine DOKUNULMAZ); `lottery-verify` yorumundaki eski eşikler (10/240 → 30/600) | 5 dosya | Yorum diff'i dışında satır değişmedi (`git diff --stat` yalnız yorum satırları) |
| 1.8 | **Doküman senkronu:** `teknik-mimari.md` `/on-kayit/:kod` (2 yer) · §7.2c audit kataloğunu `packages/shared/src/audit-actions.ts` ile eşitle (133 anahtar) · G29/G32 "denetim raporu HENÜZ YOK" satırları için karar (kısa kapanış notu) | `teknik-mimari.md` | Katalog eşitliği için bir vitest bekçisi (audit-actions ↔ §7.2c satır sayısı) |
| 1.9 | **Kök artıkları:** `--match/`, `80_g30/`, `773` silinir (🔒 kullanıcı onayı — silme) | kök | `ls` temiz; `.gitignore` gerekmiyor (izlenmiyorlardı) |
| 1.10 | **Hafıza temizliği:** g02 kaydı "veli sayfası YAPILDI", devamsızlık kaydı "eski uygulama, kapandı" | hafıza dizini | MEMORY.md satırları güncel |

**Anti-pattern koruması:** ham hex/ölçü yok · `dark:` yok · yeni bağımlılık yok · `npm run build` yalnız Fable koşar · e2e spec'lerinde `waitForTimeout` yerine rol/metin bekleme.

**Çıkış kapısı:** `tsc --noEmit` · `npm run lint` · `npm run test` · `npm run build` · `check:bundle` · yerel Playwright tam koşu · pgTAP (yalnız 1.6'nın SQL mesaj değişikliği için ilgili dosya).

---

## Faz 2 — G57 · KVKK ve güvenlik teknik borcu — **KAPANDI 2026-09-09**

> **Durum:** 9 yerel commit (`eae825ce..7eb55257`, push YOK). Plan
> `docs/superpowers/plans/2026-09-09-g57-kvkk-guvenlik-borcu.md`, rapor `docs/audit/57-kvkk-guvenlik-borcu.md`.
> 2.1 purge-storage EF (yönetici düğmesi; Actions cron 🔒) · 2.2 `log_data_export` + yeni-migration bekçisi ·
> 2.3 class_id koruması · 2.4 `soft_delete_guardian` + KVKK talep satırı · 2.5 `purge_audit_log_null_org`
> (zamanlanmadı, U1 🔒) · 2.6 `set_own_consent` aal2 kapısı (D3: yazma kapatıldı) · 2.7 `assistant-destek:{org}` ·
> 2.8 idempotent finalize (kapı sırası düzeltildi) · 2.9 BAYAT (kısıt zaten vardı) · 2.11 destek detay kilidi ·
> 2.12 DSN'li bundle ölçümü CI'da (243.97 / 244.66 KB). Tam kapı: pgTAP 112/5449, vitest 289/5530, deno 22 EF.

**Neden ikinci:** Canlıda gerçek etki (imha eksik, sessiz veri kaybı riski) ama şema/EF işi;
Faz 1'in onardığı test kapısına ihtiyaç duyar. U1/U2/U11 kararları bazı alt görevleri
şekillendirir — karar gelmeyenler atlanır, plan daralmaz.

| # | Görev | Kapsam | Kabul ölçütü |
|---|---|---|---|
| 2.1 | **`purge-storage` Edge Function** — `purge_queue`'yu tüketir (`service_role` + `storage.remove`, idempotent, admin tetikleyicisi + `pg_cron`/HTTP ile zamanlanmış) | yeni EF + migration (kuyruk `processed_at`) + pgTAP | Yerel: kuyrukta 3 yol → EF sonrası storage'da 0 nesne + kuyruk işaretli; mükerrer satır zararsız; `deno check` temiz; audit `data.deleted` diff'inde yol yok (veri minimizasyonu) |
| 2.2 | **`NOT IN` → `not exists`** (2 RPC) | 2 yeni migration (create or replace) + üçlü revoke + pgTAP | `grep -n "not in (select" supabase/migrations/<yeni>` = 0; mevcut 73/74 pgTAP dosyaları yeşil; NULL-özne negatif assert eklendi |
| 2.3 | **`upsert_child_with_guardians` UPDATE modunda `class_id` koruması** — anahtar yoksa mevcut değer korunur (`jsonb ? 'class_id'` kapısı) | migration + `20_children`/ilgili pgTAP | Yeni assert: `class_id` anahtarı YOK → sınıf değişmez; `null` gönderilirse → null (bilinçli); istemci `api.ts` her zaman anahtarı gönderiyor mu grep kanıtı |
| 2.4 | **`guardians` idari silme yolu** — `soft_delete_guardian` RPC + `/children/:id` Veliler sekmesinde "Kaldır" (yalnız bağsız/son bağ değilse) + audit | migration + pgTAP + UI + i18n | Silinen veli listelerde görünmez, `veli_silinmemis` kapısı artık gerçek durumu yansıtır; negatif: son birincil veli silinemez |
| 2.5 | **`audit_log` NULL-org satırları** için ayrı saklama kuralı (`purge_audit_log` genişletme; süre U1'e bağlı — yoksa yalnız sayaç/rapor) | migration + pgTAP 74 | Assert: NULL-org satırı politika süresi dolunca silinir; kart U1 süresi gelene dek varsayılan KAPALI |
| 2.6 | **MFA asimetrisi K5** — aal1 velinin `consents` okuma dalı (dar RPC ya da policy) | migration + pgTAP + `features/parent-portal` | Gönüllü MFA'lı veli aal1'de kendi çocuğunun rıza durumunu görür; başkasınınkini görmez (negatif assert) |
| 2.7 | **`assistant-destek:{org}` oran-sınırı anahtarı** | `supabase/functions/ai-assistant`, `_shared` | Destek oturumu isteği okul sayacını ARTIRMAZ (EF birim/duman kanıtı); `deno check` temiz |
| 2.8 | **Mükerrer `finalize` idempotentliği** (`manage-media`, `manage-bulletin-photos`) — G37 `manage-support` emsali (`attachment_path === path` → 200) | 2 EF | Aynı yol için ikinci `finalize` 200 döner, nesne SİLİNMEZ; duman: yerel `functions serve` ile 2× çağrı |
| 2.9 | ~~`children.status` CHECK kısıtı~~ — **BAYAT, düşüldü (G57 Dalga A, 2026-09-09):** `children_status_check` `20260803100000_saglamlastirma.sql:42-47` ile zaten var; yalnız `104_g57_sql_borc_a.sql` regresyon assert'leri eklendi. `child_documents.is_submitted` düşürme kararı Faz 4'te | — | — |
| 2.10 | ~~`packages/shared` ESLint kapsamı~~ — **BAYAT, düşüldü** (`npm run lint` zaten `eslint ../../packages/shared` koşuyor; G56 kapanışında doğrulandı) | — | — |
| 2.11 | **`/settings/support/:id` UI kilidi** (destek oturumundaki admin için Yanıtla/Kapat disabled + uyarı) | `features/support/**` | vitest: oturum aktifken düğmeler `disabled` + `SUPPORT_METIN` uyarısı; DB kapısı değişmez |
| 2.12 | **Sentry DSN'li bütçe ölçümü** — CI'da `VITE_SENTRY_DSN` set edilmiş ikinci `check:bundle` | `.github/workflows/saas-ci.yml` | İki ölçüm de ≤260 KB; rapor artefaktı |

**Karar bekleyen (U10/U11):** `admin-reset` aal2 · kilitli kura/`enrolled` başvuru saklaması ·
`guardians.phone`/`staff_members.phone` için gerçek sunucu maskesi (RPC + kolon-grant; büyük iş,
ayrı kart) · pgAudit/toplu-okuma loglama (v1.1 değerlendirmesi) · storage policy yol
korelasyonu (ürün kararı, D1 doktrinini ihlal eder).

**Anti-pattern koruması:** yeni migration damgası > `20260908100000` · her fonksiyon için üçlü
revoke · RLS + izolasyon negatifi olmadan tablo bitmiş sayılmaz · `NOT IN` yasak · `service_role`
frontend'e girmez · prod'a migration yalnız Actions.

---

## Faz 3 — G58 · İşlevsel küçük boşluklar — **KAPANDI 2026-09-10**

> **Durum:** 4 yerel commit (`cc5a5455..e8a6977e`, push YOK). Plan
> `docs/superpowers/plans/2026-09-10-g58-islevsel-kucukler.md`, rapor `docs/audit/58-islevsel-kucukler.md`.
> 3.1 kura düzenleme modu (D1a) · 3.3 yalnız `/ozet/*` kampüs filtresi (D2a; a/b/c BAYAT — G21 Devir A-B) ·
> 3.4 `child.view` KALDIRILDI (D3a) · 3.5 yalnız gAAL `.catch` + çok-okullu askı kayması (D4a;
> tek-okullu Y4 / `RequireOrg` error / `verify-email` sayacı BAYAT — G43 KK9 / G48 / G42 T15) ·
> **3.2 tamamen BAYAT** (G21 Devir kapanışı A). Devirler: rapor §6 (roleCan TypeError, `/leave`
> bare staffKeys, tek-kampüs veli daraltması).

Her biri tek ekran/RPC ölçeğinde, spec gerektirmez (kart yeter).

| # | Görev | Kabul ölçütü |
|---|---|---|
| 3.1 | **Kura düzenleme modu** (`lottery-form-dialog.tsx` edit; kilitli kurada tarih salt-okunur) — RPC no-op kuralı zaten pgTAP'lı | Edit dialogu açılır, kilitli kurada tarih alanı disabled, farklı değer `gecersiz_durum` toast'ı; vitest |
| 3.2 | **Şoför atama geçmişi** okuma RPC'si (`get_driver_assignment_history`) + detay diyaloğunda "Geçmiş" sekmesi | pgTAP izolasyon negatifi; UI 4 durum |
| 3.3 | **Kampüs tutarlılığı:** güzergâh formu `locationId`; `transportKeys.counts`/`staffKeys.list` kampüs anahtarı; `/ozet/*` per-kampüs filtresi (≤5 istek sınırı korunarak) | Çok kampüslü fikstürde sayılar kampüse göre değişir (vitest + pgTAP) |
| 3.4 | **Ölü `child.view` izni** — ya audit'te kullanılır (Faz 2.6 ile) ya kaldırılır (kullanıcı kararı) | `role_can` bekçisi güncel |
| 3.5 | **Sıra/UX küçükleri:** Y4 poll 400 (askı anında açık sekme) temiz yönlendirme · gAAL `.catch` (mfa-gate + guards) · `RequireOrg` error dalı · `verify-email` tekrar gönder sayacı | Her madde için hedefli test |

---

## Faz 4 — G59 · Evrak modülünün tamamlanması (G45 devirleri) + G46 belge üretimi

> **G59 YARISI KAPANDI 2026-09-10** — plan `docs/superpowers/plans/2026-09-10-g59-evrak-devirleri.md`,
> rapor `docs/audit/59-evrak-devirleri.md`. Keşif: 4.1 kodu, 4.2 a/b/c, 4.3 ve 4.5'in üç alt kalemi
> G45 Faz 2/3'te ZATEN kapanmıştı (rapor §1 tablosu). Yapılan: 4.4 ölçüm (`supabase/perf/`, E19: RPC'ye
> sayfalama yok) + matriste birikimli liste (50 satır) · 4.5 `is_submitted` düşürüldü (`20260911100000`) ·
> 4.1 görsel turu: 4 kusur; C-1/C-2/C-3 Dalga D (2026-09-10, `602313b1`), C-4 Dalga E (2026-09-12, yapışkan
> Eylemler kolonu, `64972937`) ile KAPANDI; tarayıcı doğrulaması yapıldı; E-1 (375'te kolon %59) `md:` eşiğiyle
> KAPANDI (`1580e6e2`). **Faz 4'ün G59 tarafı tamamen kapalı; kalan yalnız 4.6 G46.**
> **4.6 G46 KAPANDI 2026-09-14** — brainstorming → spec Rev. 1 (`5df13f45`, mevzuat ekleri kullanıcıdan) →
> plan (`c6f0d8f8`, 6 dalga) → `fable-opus-sonnet` × 6 koşu (A tur 1, B/C/D/E/E-2 tur 0) → Fable görsel turu.
> Kod: `e61d0ed5` A veri · `4f4e26a1` B api/ayar kartı · `ff331341` C formlar · `b0888a82` D modal/girişler ·
> `d35b4349` E toplu baskı · `3231b542` E-2 artık. Rapor `docs/audit/60-kayit-belgeleri.md`. **Faz 4 TAMAMEN KAPALI.**
> Görsel turun iki görsel kusuru (boş sağ sütun, çift iki nokta) Dalga F-1 ile KAPANDI (`314eaf75`, rapor §4). Devir: `roster` CTE O(n²)
> plan riski (2000+ çocuk) → Faz 7/8 notu; G46b sunucu PDF + e-posta → gelecek.

**Sıra:** önce G59 (mevcut modülün eksikleri), sonra G46 (yeni belge türleri). İkisi de
`frontend-design` eşgüdümünde; G46 **brainstorming → spec → writing-plans** ile başlar
(kart bunu açıkça istiyor).

| # | Görev | Kabul ölçütü |
|---|---|---|
| 4.1 | `/documents` dört durumlu hücre + "Onayla/Düzeltme iste" menüsü + matris görseli (spec §6.1/§7) | İki tema × 1280/375 Playwright görüntüsü; 4 durum + gecikmiş üst önceliği ayırt edilir |
| 4.2 | R12 üçlüsü: `shift` filtresi kararı · dosya görüntüleme için dar RPC/EF aksiyonu (roster'a `file_path` EKLENMEZ) · tebliğ modalı iletişim sorgusunun RPC'ye taşınması | Tek round-trip; pgTAP kolon-grant negatifi |
| 4.3 | Toplu tebligat (seçili öğrenciler → tek yazdırma çıktısı) | `communication_logs` `uretildi` satırı kişi sayısıyla |
| 4.4 | `get_document_compliance` performans ölçümü (500+ çocuk fikstürü) + sayfalama/virtualization kararı | `EXPLAIN ANALYZE` raporu; 100×6 hücrede mount sayısı sınırı |
| 4.5 | Temizlik: `is_submitted` düşürme · `document_catalog_org_idx` kaldırma · `save_document_catalog` sınırlarının RPC'ye taşınması · `sign-view` `pii.viewed` audit'i | pgTAP + migration rollback yorumu |
| 4.6 | **G46** — MEB EK-1 · Öğrenci Bilgi Formu · Kayıt Sözleşmesi (spec kararları: şablon saklama yeri, PDF üretim yeri, aidat tablosu bağı) — **KAPANDI 2026-09-14** (`e61d0ed5..3231b542`) | Spec onayı → plan → SDD; sağlık alanları yalnız `health_data` rızasıyla basılır (pgTAP/vitest negatifi) — ✅ pgTAP 108 (36 assert) + vitest rıza üç durumu |

---

## Faz 5 — G60 · Platform paneli AP5 — **KAPANDI 2026-09-15**

> **Durum:** 13 yerel commit (`096fb5b3..`, push YOK). Plan `docs/superpowers/plans/2026-09-14-g60-platform-paneli-ap5.md`,
> rapor `docs/audit/61-platform-paneli-ap5.md`. Keşif: 7 BAYAT (`admin_list_org_audit` DROP, E9 375 px Sheet+tema, kapı
> sırası testi, kart-başlığı glob'u, `/settings/support/:id` UI kilidi, `assistant-destek`, 'incident' etiketi) · 24 AÇIK
> kapandı (A/B1/B2/C + D-1 görsel düzeltmeleri) · 12 ÜRÜN KARARI (plan CRUD, okul açma, duyuru/bakım, xlsx, toplu seçim,
> `ai_daily_limit`, soğuma, denetim aktör/grup/export, trend, okul tarafı geçmiş oturum, sıralama/Sistem kartı, paket L)
> ayrı brainstorming ister — aşağıdaki B satırının ürün kalemleri BURAYA taşındı. Faz 7 adayları: `useImlecliListe`,
> `use-locations` mock fabrikası, `admin-org-detail.test.tsx` kart seçicisi.

> **G60b — Operatör araçları KAPANDI 2026-09-15** (yukarıdaki 12 ürün kalemi arasından kullanıcının seçtiği (c) paketi;
> 13 yerel commit `05a433c2..`, push YOK). Spec `docs/superpowers/specs/2026-09-15-g60b-operator-araclari-design.md`, plan
> `docs/superpowers/plans/2026-09-15-g60b-operator-araclari.md`, rapor `docs/audit/62-operator-araclari.md`. Kapanan
> kalemler: global duyuru/bakım modu (şerit 4 kabukta + DB bakım kilidi) · liste dışa aktarma (xlsx; Denetim'de IP yok)
> · okul listesi seçimli sıralama · `ai_daily_limit` paket alanı (proaktif kota uyarısı / "kaç okulu etkiler" DEĞİL).
> Kalan 8 ürün kalemi (plan CRUD, okul açma, toplu seçim, soğuma, denetim aktör/gruplama, trend/kohort, okul tarafı
> geçmiş oturum, Sistem kartı ayrı ekran, paket L) ayrı brainstorming ister. Faz 7'ye devir: E-2 çift toast (ortak
> hata-eşleme katmanı) · `documents.test.tsx` "daha göster" 10 s tavanına yakın · `form.hatalar.baslikZorunlu` metin notu.

> **G70 — Platform paneli sertleştirme + operatör CRUD KAPANDI 2026-09-19** (kalan 8 kalemden **7'si**; yerel commit'ler `3eb91bfe` A ·
> `9d09978c` B1 · `f6653639` B2 · `393596b1` C · `41ee32ed` D-1 · `63b103d2` D-2 · docs (rapor 71 §2); push YOK). Spec
> `docs/superpowers/specs/2026-09-19-g70-platform-sertlestirme-crud-design.md` (Rev. 2), plan
> `docs/superpowers/plans/2026-09-19-g70-platform-sertlestirme-crud.md`, rapor `docs/audit/71-platform-sertlestirme-crud.md`, teknik-mimari
> §7.2z + §4.3 kapanışı. Kapanan kalemler: plan ekle/yayından kaldır (silme yok) · panelden okul açma (yalnız kayıtlı kurucu — K-G34-3 korundu,
> davet yok) · toplu seçim (okul süre uzat / askı-aktif, talep reddet, destek kapat; ≤ 50, hepsi-ya-hiç) · destek oturumu soğuması (30 dk,
> yalnız kasıtlı kapanış) · denetim aktör filtresi + gün gruplama · okul tarafı geçmiş destek oturumları (90 gün, yetkili e-postası) · paket L
> askı kilidi (üç org-agnostik yardımcı). **Kalan (Paket 3, ayrı brainstorm):** trend/kohort/Sentry oranı (Sentry API token 🔒)
> → **Paket 3 = G71 KAPANDI 2026-09-21** (rapor 72; `/admin/trends` + `/admin/system`; Sentry oranı 🔒 token gelince ayrı küçük iş). Faz 8: 8.3 kod tarafı G72, 8.7 CommandK G73 (spec+plan 2026-09-20, sırada). · Sistem kartı
> ayrı ekran. Rapor 61 §5'in 12 ürün kaleminden 11'i kapandı (G60b 4 + G70 7), 1 açık.

Kaynak havuzu: 38 §6f · 39 §6f · 43 §6 + hafıza "kalan devirler". Tek plan, 2-3 dalga (gerçekleşen: A, A2, B1, B2, C, D, D-1, E).

| Dalga | İçerik |
|---|---|
| A — doğruluk | Özet↔Kullanım "plan var mı" ölçütü birleştirme · `kapsam_idler` UNION ölçek ölçümü · `ip` görünürlüğü bayrağın anlık değerine bağlılığı (tarihî görünürlük) · org-uidx cron penceresi (`admin_start` admin-bağımsız kapatma) · `admin_list_org_audit` DROP (G39'a devredilmişti — durumu doğrula) |
| B — operatör | Plan ekleme/silme/yayından kaldırma · panelden okul açma · global duyuru/bakım modu · liste dışa aktarma (xlsx altyapısı hazır) · toplu seçim · URL durumu (filtre/sekme) · AdminShell 375px sidebar/tema düğmesi (E9) · `/admin` kart başlığı sarımı (1440px) |
| C — test/kod | Kapı SIRASI testleri · yaprak bekçisinin `AuditAction` tipine genel kapı · `kart-basligi-paritesi` glob'una `platform-admin/components/*` · `keepPreviousData` "Daha fazla" sigortası · `detail.tsx` eylemlerin alt bileşene çıkarılması · `use-locations` mock fabrikası anahtarı · `userId ?? ''` sentinel · `SUPPORT_OPEN_LIMIT` ↔ SQL eşiği bekçisi |

---

## Faz 6 — G61 · Giriş deneyimi stratejik paketi (G42 §5)

> **KAPANDI 2026-09-16** — spec `docs/superpowers/specs/2026-09-16-g61-giris-deneyimi-design.md` (K1-K4),
> plan `docs/superpowers/plans/2026-09-16-g61-giris-deneyimi.md` (Dalga A/B/C/D/E), rapor `docs/audit/64-giris-deneyimi.md`.
> 6.1 BAYAT (G42 T11) · 6.2 platform metinleri (aydınlatma + kullanım koşulları, taslak) + modal + altbilgi + register/invite iki
> zorunlu kutu + `user_legal_acceptances` (§7.2u) · 6.3 rate-limit "5 dakika"/"1 dakika" · 6.4 accname/aria-pressed/MFA odak BAYAT,
> reset toggle adları + MFA mod temizliği + 6 ekran odak iadesi KAPANDI. Plan hatası: `HukukiMetinBlok` okul metnidir, giriş
> ekranında kullanılamaz. Görsel tur 2 düşük (D-1 modal boşluk, D-2 375 altbilgi "·") — D-1 koşusuyla KAPANDI (`8c02c018`). Devirler: hukukçu U1
> (iki metin + işletmeci unvanı), yeniden-kabul kapısı, EF `hiz_siniri` `retryAfterSec` (Faz 8), canlı `max_frequency` teyidi 🔒.

| # | Paket | Bağımlılık |
|---|---|---|
| 6.1 | **Mobil veli kapısı:** `/login` form sütununa "Ön kayıt başvurusu" bağlantısı; bayat "kura 15 Ağustos" rozetini gerçek veriye bağla ya da kaldır | — |
| 6.2 | **Güven bloğu:** login altbilgisine aydınlatma/gizlilik bağlantıları (`HukukiMetinBlok` hazır) + destek iletişimi; register'da KVKK onayı | **U1 hukukçu** + U3 (destek@ adresi) |
| 6.3 | **Sıfır-sürtünme kimlik:** `autoFocus`, `enterKeyHint`, username alanları, toggle'lar, rate-limit'te "ne kadar bekle" | — |
| 6.4 | G42 ertelenen a11y minor'ları (§9.3): beni-hatırla accname, `aria-pressed`, MFA odak iadesi, `FormHata` tek kalıp | — |

---

## Faz 7 — G62 · Test/CI sertleştirme

> **KAPANDI 2026-09-15** — spec `docs/superpowers/specs/2026-09-15-g62-test-ci-sertlestirme-design.md` (K1-K7),
> plan `docs/superpowers/plans/2026-09-15-g62-test-ci-sertlestirme.md` (Dalga A/A2/B/C/D/E1/E2/F/G), rapor
> `docs/audit/63-test-ci-sertlestirme.md`. 7.1 e2e `workflow_run` (canlı kanıt kapanış push'unda) · 7.2 +8 pgTAP assert
> + `93` #15 · 7.3 37 → 0, 6 istisna · 7.4 token paritesi bekçisi (17 eksik token bulundu) · 7.5 ölçüldü, eşik geçilmedi,
> config değişmedi (forks 425,9 s / threads %8,8 yavaş / no-isolate kırmızı). Devirler: E-2 çift toast KAPANDI ·
> `useImlecliListe` · 40 mock dosyası `importOriginal` · `.md:hidden` · Actions en güncel major. Faz 8'e: `roster` CTE;
> vitest süresi için jsdom'suz testlerin `environment: 'node'`a ayrılması; e2e `global-setup` fikstür temizliği (93
> #14/#16 kirli-DB); test paketinin `isolate: true`'ya örtük bağımlılığı.


| # | Görev | Kabul ölçütü |
|---|---|---|
| 7.1 | **E2E'nin zamanlanmış koşusu** (`schedule:` haftalık ya da `dev` push'unda dar bir duman alt kümesi) — Actions dakika bütçesi kararı 🔒 | İlk zamanlanmış koşu yeşil; dakika tüketimi raporda |
| 7.2 | pgTAP boşlukları: 26-erişim §8 3 hücre negatif SELECT · K6 çok-kampüs kendi-satır pozitifi · saklama eşik-günü fikstürü (purge ↔ `imha_bekleyen` çifti) · `log_pii_view` "hiç üye olmadığı org" negatifi · `70_g26_maskeleme` | Her biri tek assert, `plan(N)` güncel |
| 7.3 | `react-hooks/exhaustive-deps` açılması (30 uyarı → 0, davranış korunarak) | `npm run lint` temiz; etkilenen bileşen testleri yeşil |
| 7.4 | Showcase ↔ token parite bekçisi (`tokens-section.tsx` gösterim değerleri) | Token değişince test kırmızı (mutasyon kanıtı) |
| 7.5 | `vitest` süresi (CI ~22 dk, 287 dosya) — shard/`--pool` ölçümü, kullanıcı kararıyla | Süre ölçümü öncesi/sonrası raporda |

---

## Faz 8 — v1.1 yol haritası kalanları (her biri ayrı brainstorm + spec)

> **Faz 8 başladı 2026-09-16 (kullanıcı "Faz 8 başla"; ilk alt proje 8.2, karar "a").** 8.2 KAPANDI 2026-09-17 (G64, rapor 65).
> 8.3 🔒 U3'e bağlı (Resend/domain + `pg_net` yasak → Actions cron da 🔒). Sıradaki aday: teknik devir paketi (`retryAfterSec`, jsdom'suz
> test ayrımı, e2e fikstür temizliği, `roster` CTE) ya da 8.5 / 8.1 / 8.4 / 8.6 — kullanıcı kararı.
> **G65 teknik devir paketi KAPANDI 2026-09-17** (rapor 66): `retryAfterSec`, vitest node/jsdom, e2e teardown, roster CTE, deneme oran sınırı,
> `CHILD_PHOTO_MAX_BYTES`, K8 e2e tetiği, K9 lottery-report boot — G61/G62/G64 devirlerinin tamamı; Faz 7 K8/K9 kapandı. Kalan: 8.1 / 8.4 / 8.5 / 8.6 (ürün), 8.3 🔒.
> **8.5 G66 şube dağıtımı KAPANDI 2026-09-17** (rapor 67; 6 koşu; commit'ler `3b8228f7..`; push edildi): `/branches` 3 adımlı sihirbaz,
> `@shared/class-distribution` tohumlu öneri, 3 DEFINER RPC + D-1 sayaç migration'ı `20260917130000`, e2e + pgTAP 113 (42). Kalan: 8.1 / 8.4 / 8.6, 8.3 🔒.
> **8.1 G67 akademik yıl devri KAPANDI 2026-09-18** (rapor 68; 7 koşu; commit'ler `353188fc..`; push edildi): `organization_settings` cari yıl,
> `academic_year_rollovers` + 4 RPC, `@shared/yil-devri`, `/settings/okul/egitim-yili` sihirbazı, e2e + pgTAP 114/115. Kalan: 8.4 / 8.6, 8.3 🔒.
> **8.4 G68 bağımsız Veliler ekranı KAPANDI 2026-09-18** (rapor 69; 6 koşu; commit'ler `572c6efc..`): `/guardians` iki sekme (Veliler + Diğer
> kişiler), 3 DEFINER RPC (`20260918100000`), `useVeliler`, e2e `veliler` + pgTAP 116 (32). Kalan: 8.6, 8.3 🔒.
> **8.6 G69 okul veri paketi + personel veri paketi KAPANDI 2026-09-18** (rapor 70; 7 koşu; commit'ler `d8a06391..`): 3 DEFINER RPC
> (`20260918110000`, MFA fail-open, 20/saat), `features/data-export/` (10 paket / 33 sayfa katalog + gerçek şema bekçisi), KVKK & Onaylar bölümü,
> profil kartı + personel eylemi, e2e `veri-disa-aktarma` + pgTAP 117 (63). **Faz 8'de kalan yalnız 8.3 🔒 U3 (+ 8.7/8.8 talep gelince).**
> **8.3 kod tarafı G72 KAPANDI 2026-09-21** (rapor 73) · **8.7 CommandK G73 KAPANDI 2026-09-21** (rapor 74). **G74 komut kutusu devirleri KAPANDI 2026-09-21** (rapor 75: aktif kampüs süzgeci, aynı personel vurgu tekrarı, Dialog 375 px kenar boşluğu, bayat yorumlar; 5 yerel commit `d05e6a31..eae9a8f1` + docs, push YOK). Faz 8'de kalan: 🔒 U3 kullanıcı adımları (G72 checklist) + QR kiosk (v1.1, talep) + 8.8 müşteri tetikli. **Yol haritasının kod kalemleri TAMAMEN kapandı**; sıradaki iş toplu push / dev→main sürüm kararı.

Sıra kuralı §15.1: "onu isteyen ödeme yapan bir müşteri olduğunda". Bu yüzden burada yalnız
öncelik önerisi var; başlatma kullanıcı kararı.

| Öneri sırası | İş | Neden bu sırada |
|---|---|---|
| 8.1 | **Akademik yıl devri** (sınıf terfisi, ayrılan çocuk `status='left'` toplu, yeni dönem kura) — **KAPANDI G67 2026-09-18** (rapor 68) | Eylül-Haziran döngüsü; ilk müşteride Haziran 2027'de zorunlu |
| 8.2 | **Öğrenci toplu içe aktarma** (Excel şablonu → `upsert_child_with_guardians`) — **KAPANDI 2026-09-17 (G64;** spec/plan `2026-09-16-g64-*`, rapor `docs/audit/65`; `import_children` RPC + `/children/import` sihirbazı; exceljs, papaparse yok) | İkinci müşteri kurulum sürtünmesi |
| 8.3 | **Deneme-bitiş e-postası işi** (`pg_cron` + Resend) — **KOD TARAFI KAPANDI G72 2026-09-21** (rapor 73; §7.2ab; outbox + tarama + `trial-emails` EF + panel düğmesi + Actions cron; gerçek gönderim 🔒 U3 checklist `2026-09-21-g72-u3-kullanici-adimlari.md`) | U3'e bağlı; şablon hazır |
| 8.4 | **Bağımsız Veliler ekranı** (`/guardians`) — **KAPANDI G68 2026-09-18** (rapor 69; K4: `child_contacts` ↔ `child_guardians` BİRLEŞTİRİLMEDİ, ayrı sekme) | G22 modeli hazır; `child_contacts` ↔ `child_guardians` birleştirme kararı burada verilir |
| 8.5 | **Şube dağıtımı ekranı** (`distributions` şeması hazır, `/branches` redirect) — **KAPANDI G66 2026-09-17** (rapor 67) | Kura sonrası sınıf yerleşimi |
| 8.6 | **Personel veri paketi + okulun tüm verisi Excel export** (§16) — **KAPANDI G69 2026-09-18** (rapor 70; §7.2y) | KVKK m.11 tam kapsam |
| 8.7 | **QR kiosk** (v1.1, talep gelince) · **okul tarafı CommandK — KAPANDI G73 2026-09-21** (rapor 74; ⌘K/Ctrl+K sayfalar + öğrenci/veli/personel, §11.1 notu; **G74 2026-09-21** kampüs süzgeci + vurgu tekrarı + Dialog 375, rapor 75) | QR kiosk talep gelince |
| 8.8 | v1.2 PWA push · v1.3 iyzico | Müşteri tetikli |

---

## Faz 9 — Doğrulama ve kapanış (her faz sonunda tekrarlanır)

1. `git diff --name-only` ile sahiplik doğrulaması (Opus).
2. `tsc --noEmit` · `npm run lint` · `npm run test` · `npm run build` · `check:bundle` · ilgili
   pgTAP · `deno check` (Faz 1.2'den sonra CI'da).
3. Anti-pattern grep'leri: ham hex · `dark:` · ham `<button|<input` (Faz 1.4 bekçisi) · gömülü
   Türkçe literal · `not in (select` · `service_role` istemcide · yeni migration damgası sırası.
4. Kapanış raporu `docs/audit/NN-*.md` (Fable yazar) + `teknik-mimari.md` §19 satırı + hafıza.
5. `dev`'e toplu push yalnız faz kapanışında; `main` merge kullanıcı onayıyla.

---

## Kaynaklar (Faz 0 keşfinde okunanlar)

- `docs/audit/03,04,06,07,08,09,14,15,16,17,18,19,20,21,22,23,24,25,26×7,27×4,28,30,34,36,37,38,39,40,41,42,43,45,47,48,53,55` — "Kapsam dışı / Devir / 🔒" bölümleri (scratchpad çıkarımı, 3168 satır).
- `teknik-mimari.md` §8.4, §14.1, §14.3, §15.1-15.3, §16, §7.2c notu (1900-1910).
- `docs/gorev-kartlari/00-INDEX.md`, `G46-belge-uretimi.md`.
- `apps/web/src/features/parent-portal/rotalar.ts`, `routes/router.tsx`, `eslint.config.js`, `apps/web/e2e/*.spec.ts`.
- `supabase/functions/*/index.ts` (`deno check` 21 EF), `supabase/migrations/20260905110000_*.sql:401`, `20260822110000_*.sql:335`.
- Hafıza: `MEMORY.md`, `g02-sonrasi-urun-kararlari.md`, `bekleyen-actions-kuyrugu.md`, `g43-*.md`, `g45-*.md`, `devamsizlik-modulu-tasarimi.md`.
- CLAUDE.md (kurallar, damga sınırı `20260908100000`, üçlü revoke, dal politikası).
