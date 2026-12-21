# Y3 — Platform ve web yüzeyleri sökümü: uygulama planı

> **For agentic workers:** Bu plan CLAUDE.md "Orkestrasyon" bölümüne göre yürütülür: Fable kart yazar ve kapıları koşur,
> kod yalnız `fable-opus-sonnet` iş akışındaki Sonnet'lerde yazılır (`Workflow({scriptPath: "<depo kökü>/.claude/workflows/
> fable-opus-sonnet.js", args})`). Yedi koşu (Y3-1 … Y3-7; Y3-2 ve Y3-4 iki yarım: a = SQL + EF + pgTAP, b = web + e2e +
> belge — her yarım kendi koşusu ve commit'i), CLAUDE.md kural değişikliği Y3 kapanışında tek Fable commit'i. Adımlar
> `- [ ]` ile izlenir. **TASLAK 2 — builder check (`wf_989aac23-746`: Opus yapımcı sorgusu ‖ Sonnet-A tutarlılık ‖ Sonnet-B
> eksiklik; 10 soru + 7 çelişki + 14 sıralama riski + 10 ölçüt kusuru + 30 yanlış sayı/dosya + 18 eksik + 13 kırılma riski)
> işlendi. ONAYLI 2026-11-12 (AskUserQuestion, üç tur): plan geneli "Onaylıyorum" + K-Y3-1 tören sayfası kalır · K-Y3-2 davet
> Y4'e · K-Y3-3 ön kayıt tamamı · K-Y3-4 AI düğmeleri kalkar, şablon Y7 · K-Y3-5 yardım kataloğu Y3-5'te istemciye · K-Y3-6
> Sentry kodu Y3, paket Y7 · K-Y3-9 SMS varsayılanı resmi_yazi · K-Y3-10 destek adresi Y10'a dek — hepsi önerilen seçenek;
> Fable kararları K-Y3-7/8/11/12/13 itirazsız geçti. Bu kararlar bağlayıcıdır.**

**Goal:** Ürün sahibi paneli, destek modülü, platform duyuruları, web kimlik akışları (kayıt, e-posta doğrulama kapısı,
şifre sıfırlama, Google ile giriş, Turnstile, MFA), halka açık sayfalar (kura takip/doğrulama, ön kayıt), hız sınırlayıcı,
yapay zekâ, SMS ve otomatik hata gönderimi (Sentry) üründen çıkar; geriye tek okulun tek yöneticisinin kullandığı,
internetsiz çalışan çekirdek kalır. Kabul: son-gövde taraması "Y3 sonu beklenen tarama" tablosuyla birebir (bilinen
kalıntılar: Y5'e bırakılan satır içi MFA kapıları, `request_ip()`, kura tören sayfası, üye askısı), testler yeşil.

**Architecture:** Sentez İP-3.1…3.6 + K-YW-50 yedi koşuya katlanır; her koşu "önce karşılığını kur, sonra sök" ilkesine uyar
ve kendi migration'ıyla kapanır. Sıra, gizli bağımlılıklara göre: **Y3-1** ürün sahibi paneli (`use-imlecli-liste` önce ortak
yere; yalnız panel `admin_*` işlevleri) → **Y3-2a/2b** destek + platform duyuruları + okul askısı tüketicileri + EF/istemci
destek kapısı (`current_role` / `current_org_ids` / `ef_rol_baglami` / `g41_actor_role` / `get_pending_counts` sanal üyeliksiz;
`profiles.is_platform_admin` kolonu tarama 0 olunca düşer) → **Y3-3** halka açık sayfalar + ön kayıt modülü (Turnstile
tüketicisi `on-kayit/form.tsx` kimlik sökümünden ÖNCE gider; `/kura/:kod` töreni Y7'ye dek KALIR — K-Y3-1) → **Y3-4a/4b**
kimlik (kayıt, G110 kapısı, şifre sıfırlama, Google, Turnstile, MFA — 80 `mfa_aal2_kapisi` politikası tek döngüyle düşer;
`mfa_dogrulanmis_faktor_var()` sabit-`false` kalıntısı Y5'e dek kalır) → **Y3-5** yapay zekâ + SMS + Sentry kodu (silinen
programlardaki hız sınırı çağrıları boşuna düzenlenmesin diye Y3-6'dan ÖNCE) → **Y3-6** hız sınırlayıcı + 3 KVKK dışa
aktarma işlevi (`request_ip()` KALIR) → **Y3-7** kalıntı bekçisi + bayat yorum süpürmesi + belge toparlama. Belgeler
(README'ler, teknik-mimari ilgili bölümler) her koşuda Sonnet-B'de; §19 / §1 satırı ve CLAUDE.md Fable'da.

**Tech Stack:** PostgreSQL 17 (pinli yerel yığın `npx -y supabase@2.122.0`, pgTAP), Deno 2.9.6 (`npx -y deno@2.9.6 check`),
React 19 + TypeScript (vitest, Playwright e2e), Node 24.

**Spec:** `docs/superpowers/specs/2026-11-08-yerel-windows-gecisi-design.md` §3 (K-YW-8, K-YW-13, K-YW-49, K-YW-50, K-YW-53),
§5 (ürün tanımı: Kura, Yardım Merkezi, Hata bildirimi, Dönüşenler), §7 (veri modeli), §10 (söküm ilkeleri), §14 Y3/Y7
satırları; sentez `docs/superpowers/specs/2026-11-08-yerel-windows-arastirma/g-sentez-final.md` İP-3.1…3.6 + §10.1 #18/#19 +
§10.2; yol haritası `docs/superpowers/plans/2026-11-11-yerel-windows-gecisi-ana-yol-haritasi.md` Y3 bölümü + §4 Y3 silme
listesi. **Bu plan beş sapma önerir (onayla bağlayıcı olur):** K-Y3-1 (tören sayfası Y7'ye dek kalır), K-Y3-2 (davet akışı
Y4'e), K-Y3-3 (ön kayıt modülünün tamamı; tasarım §5 "Dönüşenler" satırından sapma), K-Y3-5 (yardım kataloğu Y7'den öne
çekilir), K-Y3-6 (Sentry/Turnstile KODU Y7'den öne çekilir; `_headers` ve paketler Y7'de kalır). Sentezin "`lottery_public_*`
`rate_limit_peek` kullanır" cümlesi katalogda DOĞRULANMADI (üç işlevin gövdesinde `rate` yok; peek yalnız EF `handleTakip`'te) —
bayat not olarak kaydedilir.

## Global Constraints

- Söküm ilkeleri (tasarım §10): her söküm kendi commit'inde yeşil; "önce karşılığını kur, sonra sök"; sahte-yeşile dikkat
  (yalnız platform/destek/MFA/hız/kimlik/ön kayıt fikstürleri çıkar, okul üyelik/veri satırları KORUNUR; dalı silinen her
  işlev için POZİTİF pgTAP — "owner yapabilir" — aynı koşuda; MFA satır içi kapılı altı işlevde mevcut NEGATİF iddialar
  Y3-4a'da POZİTİFE çevrilir, `plan()` gerekçeli); söküm öncesi "çağıran son gövdeler" taraması kabulde (Fable aracı
  `scratchpad/gecis/y3-son-govde-tara.sh` v3: işlev gövdeleri YORUMSUZ, literal eşleşme, politika public+storage+realtime,
  tetikleyici, cron; taban `y3-son-govde-taban-v3.txt` aşağıda); `teknik-mimari.md` ilgili bölümü aynı koşuda.
- İşlev gövdeleri migration metninden DEĞİL katalogdan: yeniden kurulan her işlev için ölçüt **"koşu BAŞINDAKİ yerel katalog
  (önceki Y3 migration'ları uygulanmış) EKSİ bu koşunun kaldırdığı blok = yeni gövde"**; Fable kabul betiği `pg_get_functiondef`
  farkını (eklenen/silinen satır) raporlar. İki koşuda yeniden kurulanlar (`current_role`, `current_org_ids`, `ef_rol_baglami`:
  Y3-2a destek dalı + Y3-4a G110; `get_pending_counts`: Y3-2a destek anahtarları + Y3-3 ön kayıt; `export_organization_pii`:
  Y3-3 ön kayıt bölümü + Y3-6 `rate_limit_hit`; `log_pii_view`: Y3-3) her seferinde o anki katalogdan alınır. Y0 dökümü
  yalnız tarihçe (Y2 sonrası 106 işlev değişti, 23 düştü).
- Migration damgaları: `20261112140000` (Y3-1) / `…150000` (Y3-2a) / `…160000` (Y3-3) / `…170000` (Y3-4a) / `…180000` (Y3-5:
  `assistant.use` + SMS varsayılanı — K-Y3-9) / `…190000` (Y3-6). En büyük mevcut `20261112130000`. CLAUDE.md damga satırı her
  migration koşusunun commit'inde Fable günceller (Y2 emsali; tasarım §11 "aynı commit"). Başta geri alma yorumu; `not in` alt
  sorgu yasak; `create or replace` sahiplik/ACL/yorum korur (yeniden kurulan işlevlere grant/revoke yazılmaz); yeni işlev
  yaratılırsa G40 üçlü revoke; politika/tetikleyici düşürme döngüleri `pg_policies` / `information_schema.triggers` üzerinden
  koşar ve sonunda `raise exception` ile kalan sayısını 0'a bağlar (migration içi sigorta; sayım kilidi koşu başında psql ile
  ölçülüp sabit yazılır — Y2-2 kalıbı). Silinen her tablo için `supabase/tests/database/95_g40_grant_paritesi.sql` listeleri
  (kolon-maskeli tablo listesi, anon EXECUTE üçlüsü, policy işlev listesi) aynı koşuda `plan()` gerekçeli güncellenir (Y2-4
  emsali) — tek zorlayıcı G40 kapısı.
- MFA kalıntı stratejisi (sentez İP-3.4 (F), yol haritası): `mfa_dogrulanmis_faktor_var()` Y3-4a'da `select false` gövdesine
  çekilir (imza, ACL, DEFINER aynı; yorum "Y5 kalıntısı"); satır içi kapı taşıyan 6 ürün işlevi (`set_own_consent`,
  `soft_delete_guardian`, `log_organization_export`, `export_organization_pii`, `hukuki_onay_ver`, `get_entry_card`) ve
  `ef_rol_baglami` Y5'te yeniden yazılır; kapı biçimi ölçüldü: `if not (aal2 or not faktor_var()) then yetkisiz` / `if aal≠aal2
  and faktor_var() then mfa_gerekli` → sabit-`false` ile HER ZAMAN AÇIK (Review Focus 3). `hesap_dogrulanmis_faktor_var(uuid)`
  (tek çağıranı `protect_platform_admin_flag`) Y3-2a'da onunla birlikte düşer. Y3-6'da yeniden kurulan `log_organization_export`
  / `export_organization_pii` yalnız `rate_limit_hit` bloğunu kaybeder, MFA satırı aynen kalır (kart yasağı).
- `request_ip()` hız sınırlayıcının parçası DEĞİLDİR (fail-open IP yardımcısı; `audit_log.ip` için `log_pii_view`,
  `log_data_export`, `log_health_export`, `get_child_health_summary` çağırır; pgTAP 74/22/71) — Y3'te KALIR (Y7 Node
  kabuğunda yeniden bakılır). Üye askısı (`organization_members.status`, `set_member_status`, Hesaplar & Davetler) Y3 kapsamı
  DIŞIDIR (Y4/Y5); okul askısı için K-Y3-8. G43 K1 `o.status = 'active'` süzgeci altı üyelik yardımcısında KALIR (değer hep
  `'active'`, fail-closed; Y5 yardımcıları yeniden yazar) — Y3-2a/Y3-4a yeniden kurulumlarında aynen korunur.
- `organizations.status` kolonu ve `check` kısıtı, `attendance_alert_*` CHECK'lerindeki `'sms'` değeri, `organization_members`
  rol/durum kısıtları DEĞİŞMEZ (CLAUDE.md enum kuralı).
- Giriş ekranı (`/login`, `signIn`, `signOut`, `digerOturumlariKapat`, oturumlu şifre değiştirme `updatePassword` +
  `features/auth/components/giris-yontemi-bolumu.tsx` şifre formu), `/onboarding`, `/no-organization`, `/auth/hukuki-onay`,
  `giris-sonrasi-kapi` Y3'te KALIR (giriş Y7'ye dek; hukuki onay Y10; onboarding ilk açılış sihirbazının temeli). Y3-4'ten Y6'ya
  dek ürün içinde yeni hesap açma yolu yoktur: geliştirme/e2e'de ilk owner tohum ya da e2e yardımcısıyla (`auth.admin.createUser`,
  `email_confirm: true`) açılır — K-Y3-12 (bilgi).
- `supabase/config.toml`: GoTrue/auth ayarları (`[auth*]`, e-posta şablon blokları) Y3'te DOKUNULMAZ (Y7); silinen programların
  `[functions.<ad>]` blokları silen koşuda kaldırılır (Y2-3 `trial-emails` emsali) ve edge runtime `supabase stop` + `start` ile
  tazelenir. `emails/dogrulama.html` + `sifre-sifirlama.html` Y7'ye dek KALIR (config `content_path` + `emails-sablon-paritesi`
  testi) — K-Y3-11. `apps/web/public/_headers` CSP, `scripts/check-security-headers.mjs`, `tests/https-guard.test.ts` CSP
  sözleşmesi Y3'te DOKUNULMAZ (yol haritası Y7 `_headers`'ı kaldırır; Turnstile/Sentry host'ları izinli kalır — zararsız).
  `supabase/seed.sql` platform/destek/MFA satırı taşımıyor (ölçüldü 0) — dokunulmaz.
- Web bağımlılıkları dondurulmuştur (K-YW-12): `@sentry/react`, `@sentry/vite-plugin`, `@supabase/*` Y3'te KALDIRILMAZ; yalnız
  import'ları kalkar; yeni bekçi `apps/web/tests/sentry-import-bekcisi.test.ts` (Y3-5) `@sentry` ithalini `apps/web/src`,
  `apps/web/vite.config.ts` ve `supabase/functions` içinde 0'a bağlar; paket Y7 bağımlılık koşusunda düşer. `npm install` /
  `package-lock.json` değişikliği YOK.
- Sonnet kuralları: depo dosyaları yalnız Edit (önce Read; CRLF dosyalar `git ls-files --eol` ile bilinir); **silinecek dosyalar
  kartta birebir listelenir ve Sonnet `rm <yol>` ile siler (Y2 uygulaması; `git rm` değil); Fable kabulde `git status` çıktısını
  listeyle karşılaştırır**; `npm run build` koşmaz; hedefli `vitest run <dosya>` + `npm run typecheck` + ilgili pgTAP; Deno
  denetimi `npx -y deno@2.9.6 check supabase/functions/<ad>/index.ts` (EF değişen koşuda TÜM programlar); commit atmaz; e2e
  koşmaz (Fable koşar); `.claude/` altına dokunmaz; `.env*`, `supabase/.temp`, anahtar dosyaları okunmaz/yazılmaz; DB komutları
  yalnız Sonnet-A (`db reset`, `test db`, psql salt okuma).
- Satır numaralı atıf yasak (G107; `it(`/`describe(` başlıkları dahil); arayüz metni i18n anahtarıyla; `plan()` değişimi
  gerekçeli yorumla; eşik/sayım bekçileri gerekçeli — **her koşu kartında "etkilenen bekçiler" bölümü** (aşağıda koşu başına):
  `h1-parite-guard` (≥ 60 rota dosyası — rota silen koşuda yeniden ölçülür), `design-guard` (≥ 50 mesaj dosyası; `UPPERCASE_IZIN`
  ve `HAM_ETKILESIM_ISTISNALARI` izin girdileri bayatlık testine takılır), `appshell-lazy-guard` (tam sayılar: kabuk 20 / içerik 82
  / toplam 102; `suspendedIcerik` 10/56/11; K4/K7 `RequireAuth → MfaChallengeGate → RequireOrg` zinciri), `ef-cors-guard`
  (`toBe(25)` + `GECIS_TAMAMLANAN_EFLER`), `ef-supabase-js-surum-paritesi` (TABAN 30), `inter-font-bekcisi` (EF ≥ 20 sigortası),
  `cron-etiket-paritesi` (`PLATFORM_ADMIN_METIN` + 9 cron), `platform-sabit-sql-paritesi`, `rol-mantik`, `emails-sablon-paritesi`,
  `yardim-icerik` / `yardim-konu-sec` / `yardim-mantik`, `ai-prompt-guard`, `sms-guard`, `abonelik-kalinti-bekcisi` izin listesi
  (9 → 7: `tests/routes/admin-organizations.test.tsx` + `tests/shared/platform-audit-actions.test.ts` Y3-1'de düşer; `legal/
  metinler.ts` Y10'a dek), `pgtap-fikstur-eposta-bekcisi` (Y3-4a'da SİLİNİR — G110 kapısıyla), `ayar-rotalari-bekci` (AYAR_DIZINI
  43 / SPEC 12 çift), `ayar-gruplari.test` (`toHaveLength(11)`), `token-showcase-paritesi`, `audit-katalog-dokuman-paritesi`,
  rota tarama betikleri `scripts/buton-tarama.mjs` / `ui-tarama.mjs` / `satir-olc.mjs` (rota listeleri) ve `routes/yonlendirme.ts`.
- Hukuki metinler (`legal/**`, `apps/web/src/features/legal/metinler.ts`, `features/legal/components/platform-metin-govdesi.tsx`
  "işletmeci / iletişim" bloğu, `hukuk-altbilgi.tsx` "Destek" mailto düğmesi) ve `lib/destek.ts` Y3'te DEĞİŞMEZ (K-YW-49/53;
  Y10 kullanıcı onayı) — K-Y3-10; kalıntı bekçileri bu dosyaları izin listesine alır.
- Fable: her koşu öncesi taban ölçümü (tarama v3 + sayımlar) ve sonrası kabul betiği (scratchpad `y3-N-kabul-olc.sh`), tam
  vitest, lint, build (Y3-4b'den sonra bayraksız — `VITE_GOOGLE_GIRIS` kalkar; CI `saas-ci.yml` env satırları zararsız kalıntı,
  Y8), `db reset` + `test db`, e2e (ilgili spec'ler, **spec düzenlemesi şart olanlar kartta adıyla**; Y3-6 sonunda TÜM spec'ler),
  commit; EF değişen koşudan sonra e2e öncesi `docker restart supabase_edge_runtime_anaokulu` (EF silen koşuda `supabase stop` +
  `start`).

## Ölçülen olgular (yerel katalog + depo, 2026-11-12, HEAD `ffb5635f`; tarama aracı v3; Sonnet yine ölçer)

| Ölçüm | Değer |
|---|---|
| `public` işlev / BASE TABLE / politika / cron / kova / EF | 280 / 86 / public 241 + storage 16 + realtime 1 / 9 / 9 / 25 (+ `_shared` 19 modül) |
| `admin_*` adlı işlev | 32 (30'u G43 K2 STRICT aal2 kapılı; `admin_end_all_support_sessions` kill-switch; `admin_audit_actions` 28 anahtarlı IMMUTABLE katalog — çalışma zamanı tüketicisi yalnız `admin_list_audit*` → Y3-1'de hepsiyle düşer, K-Y3-13). Panel işlevleri (org/dashboard/trend/system/audit/export/password/invitation/staff/create_organization — Opus 18 saydı) Y3-1; destek (11) + platform duyurusu (3) `admin_*` Y3-2a |
| Gövdesinde `is_platform_admin` geçen işlev | 41 = 31 `admin_*` + 10: `current_org_ids`, `current_role`, `decide_support_write`, `destek_yazma_bekci`, `destek_yazma_engelli`, `ef_rol_baglami`, `end_support_session`, `g41_actor_role`, `get_my_support_session`, `protect_platform_admin_flag` → Y3-2a sonunda 0 → `profiles.is_platform_admin` kolonu + `protect_platform_admin` tetikleyicisi + `protect_platform_admin_flag()` + `hesap_dogrulanmis_faktor_var(uuid)` düşer |
| `support_sessions` / `support_tickets` / `support_messages` / `platform_announcements` geçen işlev | 23 / 16 / 4 / 6 (birleşim 37; `g41_actor_role` ve `get_pending_counts` — `v_destek_yaniti`, `v_destek_yazma_onayi` — dahil); `platform_duyuru_degisti()` + `platform_duyuru_yayin` tetikleyicisi + realtime politikası `platform_duyuru_dinle` (`realtime.messages`) |
| `destek_yazma_bekci` / `destek_yazma_engelli` | 82 tablo tetikleyicisi (tetikleyicisiz 4: `audit_log` + 3 destek tablosu) / storage'da 3 RESTRICTIVE politika `destek_salt_okuma_{insert,update,delete}` (`NOT destek_yazma_engelli()` — politikalar işlevden ÖNCE düşer; pg_depend); kova `support-attachments` (nesne 0; `storage.buckets` silmesi `set local storage.allow_delete_query = true` ister — `protect_buckets_delete` tetikleyicisi) |
| Okul askısı | üreticiler `admin_set_org_status`, `admin_bulk_set_org_status` (Y3-1); tüketiciler `get_my_suspended_orgs`, `/organization-suspended`, `RequireOrg` askı dalı, `use-organization.tsx` askı effect'i, `admin_search_organizations` (Y3-1) (Y3-2); `set_member_status` ÜYE askısıdır (kapsam dışı) |
| `mfa_aal2_kapisi` RESTRICTIVE politikası | 86 (her BASE TABLE'da); Y3-4a başında 80 (Y3-2a 4 + Y3-3 2 tablo politikalarıyla düşer; sayım kilidi ölçülür); `storage.objects`'ta 0; pgTAP'ta adını sabitleyen 22 dosya (politika-varlık/envanter iddiaları: 96_g41_sema_b 12, 74_g26 7, 96_g41_sema_a 5, 131_g89 5, 81/72/57/136/84 4'er, 60/106 3, 83/132/115/114 … — Y3-4a kartı adıyla) |
| MFA işlevleri | `mfa_gerekli` fırlatan 32 (30 `admin_*` + `log_organization_export`, `export_organization_pii`); `mfa_dogrulanmis_faktor_var` çağıran 7 (6 ürün + `ef_rol_baglami`); `mfa_recovery_codes` tablosu + `consume_mfa_recovery_code`, `replace_mfa_recovery_codes`, `mfa_oturumlarim`; `hesap_dogrulanmis_faktor_var(uuid)` (Y3-2a); satır içi negatif pgTAP iddiaları: 105_g57, 106_g57, 117_g69 (3), 140_g108, 98_g41_akis_a |
| `eposta_dogrulanmis` (G110) | 8 işlev: `current_org_ids`, `current_role`, `ef_rol_baglami`, `current_guardian_child_ids`, `current_teacher_class_ids`, `current_teacher_child_ids` (Y3-4a) + `decide_support_write`, `end_support_session` (Y3-2a'da düşer); pgTAP `141_g110` Bölüm E (destek) + G (iki RPC) + `support_sessions` fikstürü Y3-2a'da budanır, A–D + F Y3-4a'da silinir |
| Hız sınırlayıcı | tablo `rate_limits`; `rate_limit_hit`, `rate_limit_peek`, `cleanup_rate_limits` + cron; SQL çağıranlar yalnız `log_organization_export`, `export_organization_pii`, `log_staff_export` (+ `admin_system_overview`, Y3-1); `lottery_public_*` gövdelerinde rate/peek YOK; EF `_shared/rate-limit.ts` ithal eden 12 program (`ai-assistant`, `document-pdf`, `health`, `help-center`, `lottery-verify`, `manage-attendance-alerts`, `manage-child`, `manage-mfa`, `manage-payment-receipts`, `manage-staff`, `platform-admin`, `public-prereg`) + `rate-limit-kalan.ts`; Y3-6 anında kalan 6 program (`document-pdf`, `lottery-verify` + `sozlesme.ts`, `manage-attendance-alerts`, `manage-child`, `manage-payment-receipts`, `manage-staff`); istemci `features/shared/hiz-siniri.ts` + `HIZ_SINIRI_METIN` + `edge-error.ts` `hiz_siniri:<sn>` + `tests/features/hiz-siniri.test.ts` (tüketici 10 dosya, `routes/kura.tsx` dahil); pgTAP `20_rate_limit_fn` + 9 dosyada fikstür |
| Ön kayıt | tablolar `prereg_settings`, `prereg_submissions`; 9 adlı işlev + gövdesinde prereg geçen `export_organization_pii` (`prereg` paket bölümü), `get_pending_counts` (`v_on_kayit`), `log_pii_view` (`prereg_submission` dalı), `lottery_public_takip`; tetikleyici `org_default_prereg_retention` → `create_default_prereg_retention()` (önce tetikleyici); cron `purge-prereg-submissions`; `retention_policies` `'on_kayit_basvurusu'` satırı + `save_retention_policy` izin listesi (CHECK kalır); 2 politika; web 25 dosya (modül 3 + rota 2 + kuyruk `features/lottery/components/on-kayit-kuyrugu*.tsx` + `routes/lottery/prereg.tsx` + `settings/kayit/on-kayit.tsx` + veri paketi `features/data-export/{paketler,uret,tipler,messages,api}.ts` + `audit/etiketler.ts` + `notifications/satir-katalogu.ts` + ayar dizini/rotaları + `routes/auth/login.tsx` iki `/on-kayit` bağlantısı + `AUTH_METIN.marka.onKayitMetni`); yardım konuları `help-center/icerik/konular-yonetici.ts` (ön kayıt 2 konu); e2e `veri-disa-aktarma` (`onKayitEkle`, `pii.viewed.prereg`), `kura-kabul` (takip adımı), `giris-mobil` (ön kayıt bağlantısı), `ayarlar-yonlendirme` (`/settings/prereg` çifti); pgTAP 84_g30_on_kayit + 72/80/117/119 |
| Kura halka açık | `/kura/:kod` töreni + `?sahne=1` (Sahne Modu; `routes/lottery/draw.tsx` bağlantısı) + `features/kura-public/dogrulama.ts` (istemci doğrulama zinciri; `routes/kura.tsx`, `kanit-karti.tsx`, showcase `toren-section.tsx`, `tests/routes/kura.test.tsx` ithal eder) + `lottery-verify` `public`/`status` dalları + `lottery_public_payload/status` KALIR (K-Y3-1); düşenler: `/kura/:kod/takip` + "Adınla doğrula" (`routes/kura-takip.tsx`, `packages/shared/src/lottery-commitment.ts` + testi), `/dogrula/:kod?` yönlendirmesi, EF `takip` dalı + tüketicisiz `verify` dalı (`handleVerifyLegacy`, `features/lottery/verify-api.ts`), `lottery_public_takip`, aday kartındaki takip/erişim kodu satırı (`aday-karti.tsx` `takipKodu`, CSV `erisimKodu`; `get_entry_card` Y5 kalıntı listesinde) |
| Denetim kataloğu | `admin_audit_actions()` 28 anahtar (okul-içi 5 + `parent.invited_bulk` + 22 platform/destek/org/security); `packages/shared/src/audit-actions.ts` `AUDIT_ACTIONS` 134 anahtar (21'i admin/org/support/platform/security önekli) + `PLATFORM_AUDIT_ACTIONS` 28; TS ↔ belge paritesi `audit-katalog-dokuman-paritesi` kalır, TS ↔ SQL `platform-audit-actions.test.ts` Y3-1'de düşer; pgTAP kardinalite iddiaları 129/131/132 (`= 28`) + 91/121 |
| Edge Function | silinenler: `platform-admin` (1 390 satır; `export-xlsx.ts`, `sentry-ozet.ts`; `_shared/takvim.ts` tek tüketicisi → birlikte) Y3-1 · `manage-support` (410) Y3-2a · `public-prereg` (194) + `health` (91) Y3-3 · `manage-mfa` (533) + `_shared/jwt-aal.ts` Y3-4a · `ai-assistant` (1 094) + `help-center` (2 222) + `_shared/model.ts` + `model-mantik.ts` + `_shared/sentry.ts` Y3-5 · `_shared/rate-limit.ts` + `rate-limit-kalan.ts` Y3-6 = 7 program; kalan 18 (`lottery-verify` `takip`siz, `accept-invite` Y4); EF destek kapısı: `destekKesmeKodu(` 27 çağrı 10 yaşayan programda + `_shared/rol-mantik.ts`, `rol.ts`, `hata-kodlari.ts` `DESTEK_HATA_KODLARI` (Y3-2a); `reportError` (`_shared/sentry.ts`) Y3-5 anında 10 yaşayan program + `_shared/rol.ts`, `redaksiyon.ts` (kalır, yalnız yapay zekâ dalı çıkar); Netgsm `manage-attendance-alerts` `send-sms` (15 satır); `deno.json`/`import_map.json` YOK (npm: satır içi) |
| Web | platform: `routes/admin` 10, `features/platform-admin` 41, `admin-shell.tsx`, `admin-nav-items.ts`, `routes/auth/admin-login.tsx`, `guards.tsx` `RequirePlatformAdmin` + `RequireOrg` platform-admin yönlendirme dalı, `hooks/use-platform-admin-self.ts` (Y3-2b: `use-organization.tsx` ile), `features/support-session/components/oturum-baslat-dialog.tsx` (+ test; `platform-admin/api` ithal eder → Y3-1), `routes/dev/showcase/secim-cubugu-section.tsx` + `showcase.tsx` kaydı, `tests/cron-etiket-paritesi.test.ts` (`PLATFORM_ADMIN_METIN`), `tests/features/use-imlecli-liste.test.tsx` (yol); destek: `features/support` 7 + `features/support-session` 7 (`messages.ts` `ortakHataMetni` → 37 yaşayan `features/*/messages.ts` + `sidebar.tsx`, `topbar.tsx`, `ui/toast.tsx` + `ui/messages.ts`, `providers.tsx` `createDestekMutationCache`, `lib/query.ts`, `routes/auth/hukuki-onay.tsx`, `routes/settings/kayit/kvkk.tsx`, `features/help/components/yan-sutun.tsx`, `routes/giris-sonrasi-kapi.tsx` platform duyurusu/destek muafiyeti, `components/layout/auth-split-layout.tsx`, `features/legal/api.ts`), `routes/settings/destek` 2, `destek-oturumu-seridi.tsx`, `features/platform-duyuru` 3, `platform-duyuru-seridi.tsx`, `notification-bell.tsx`, `routes/organization-suspended.tsx`; `destekOturumu` alanı 21 src + 13 test dosyasında; kimlik: `features/auth` 12 + `routes/auth` 11 (`login.tsx`, `hukuki-onay.tsx`, `invite.tsx` [Y4; Google düğmesi Y3-4b'de çıkar] KALIR), `features/mfa` 6 + tüketicileri `routes/settings/okul/hesaplar.tsx` ("2FA sıfırla"), `features/data-export/use-okul-paketi.ts` + `okul-veri-paketi-bolumu.tsx` + `messages.ts` (MFA durumu/`MFA_YONLENDIRME_HEDEFI`), `routes/mfa-gate.tsx`, `mfa-zorunlu.tsx`, `types/turnstile.d.ts`, `features/settings/ayar-dizini.ts` MFA çapaları (`ayar-giris-yontemi`, `ayar-guvenlik`, `ayar-oturumlar`), `packages/shared/src/auth.ts` `registerSchema`; `features/kura-public` 10; `features/assistant` 2 + `features/help` soru/yanıt/taslak bileşenleri + `official-letter`, `reminders`, `development` (+ `teacher-portal/components/gelisim-sekmesi.tsx` tüketicisi) yapay zekâ çağrıları + `routes/help.tsx` `can('assistant.use')`; SMS: `features/attendance-alerts` (`sendAlertSms`, uyarı/kural/şablon bileşenleri), `routes/settings/isleyis/devamsizlik.tsx`, `packages/shared/src/attendance-alerts.ts`, `render-sablon`; Sentry: `lib/sentry.ts` (139 satır) + `main.tsx` + `vite.config.ts` eklentisi + `routes/kok-hata.tsx` yorumu + `packages/shared/src/redaksiyon.ts` (tek tüketici `lib/sentry.ts` + 2 test) + `.env.example` |
| Testler | vitest 518 dosya / 9 597 test; ad deseniyle platform 16 (yol haritası "16 platform test dosyası"), platform\|admin 33, + support\|destek 41, + duyuru\|oturum-seridi 43 (içerik atfıyla 69); silinen modülü ithal eden ama silinmeyen ≈ 24 dosya (`app-shell`, `toast-tekil`, `academic-year-api`, `data-export-api`, `distribution-api`, `guardians-api`, `help-api`, `use-organization`, `giris-sonrasi-kapi`, `hukuki-onay`, `ortak-hata-eslemesi`, `kabuk-bildirim`, `layout`, `sidebar`, `topbar-yardim`, `legal-altbilgi`, `legal-modal`, `hukuki-metin`, `hesaplar-kart`, `settings-members`, `settings-profile`, `login`, `invite`, `oturum-baslat-dialog` — her koşu kartına alt listesi birebir); EF/_shared ithal eden testler `ai-prompt-guard`, `functions/model-mantik`, `yardim-konu-sec`, `yardim-mantik`, `yardim-icerik`, `rate-limit-kalan`, `destek-kesme-bekci`, `rol-mantik`; pgTAP 141 `database/` + `veli_portali.sql` = 142 dosya / 6 572 iddia (`admin_*` çağıran 8 okul/platform dosyası: 91_g39 104, 119_g71 50, 128_g87 7, 121_g78 7, 135_g96 5, 131_g89 5, 132_g89 4, 129_g88 4; desen taşıyan: `is_platform_admin` 20, `aal2` 43, `mfa_` 45, `support_sessions` 10, `rate_limit` 10, `destek_yazma_bekci` 13, `prereg` 7, `platform_announcements` 3); e2e 34 spec / 71 test |
| e2e etkileri | silinir: `platform-export` 1, `platform-sistem-egilim` 1, `platform-mfa-yeniden-kurulum` 1, `platform-duyuru-realtime` 1 (UI `/admin/login` kullanır → Y3-1), `destek-gecmis-aski` 2 (Y3-2b), `giris-google` 5 + `eposta-dogrulama` 3 (Y3-4b) = 14; düzenlenir: `giris-google` `/admin/login` adımı (Y3-1), `temel-akis` (Y3-4b: `/register` + Mailpit yerine `yeniOkulKur` admin API + `/login` → `/onboarding`), `kura-kabul` takip adımı + `veri-disa-aktarma` `onKayitEkle` + `giris-mobil` ön kayıt bağlantısı + `ayarlar-yonlendirme` `/settings/prereg` çifti (Y3-3), `ayarlar-yonlendirme` `/settings/support` çiftleri + destek fikstürleri (Y3-2b), `yardim-merkezi` 11 → Konular (Y3-5), `uyarilar` SMS fikstürü (Y3-5); yardımcılar `helpers/totp.ts`, `mailpit.ts` doğrulama bağlantısı, `kurulum.ts` `dogrulanmamisHesapAc`/`platformYetkilisiKur` (Y3-4b), `global-setup.ts` `platform-admin` ısıtması (Y3-1); `davet-giris` 1 KALIR (Y4) |
| Belgeler | README.md / README.en.md (platform, destek, MFA, Google, Turnstile, şifre, e-posta doğrulama, ön kayıt, kura takip, Sentry, SMS, yapay zekâ anmaları — Opus koşu başına desenle ölçer); `docs/route-redirects.md` admin/destek/ön kayıt/kimlik satırları; `docs/runbooks/restore.md` Sentry/Netgsm/Turnstile/`ai-assistant`/`public-prereg` anmaları (Y3-7 notu); teknik-mimari canlı bölümler: §5.1 `platform_admin` satırı, §5.3 giriş akışı, §5.4 (207 satır) + §5.5 (28), §7.1 (99), §7.2g (SMS), §7.2m (erişim log'u/`request_ip`), §7.2y (okul veri paketi: MFA kapısı + prereg + oran sınırı), §7.2aa (Eğilim/Sistem Durumu), §7.2ad (Yardım Merkezi/model katmanı), §7.4 RPC/EF envanteri, §8.3 (62), §8.8 (71), §8.9 (70), §9.4, §9.7 menü, §10.2/10.3, §10.4b bundle bütçesi, §11.1 #1a/#3/#5a/#5b/#22a/#23*/#28a/#28a-ii/#29, §11.2 #20a/#23e-h/#28a-ii/#38, §12.1/§12.2 env satırları (Y8 notu), §14.1, §16 destek oturumu, §4 RLS/çok kiracılılık anlatımı; tarihli alt bölümler (§7.2c/o/p/t/z/af vb.) yalnız başlık altı `> **Y3 (tarih):**` notu (K-YW-49; `7.2c` notu ≤ 400 karakter, `Katalog:` içermez) |
| CLAUDE.md | "Çok kiracılılık" bölümü (6 satır) → "Tek okul" (K-Y3-7); G91 maddesi (7 satır) ve G110 maddesi (12 satır) silinir; GEÇİŞ bloğu takvim satırı; damga satırı her migration koşusunda |

### Tarama tabanı (v3) ve Y3 sonu beklenen değerler

| Desen (yorumsuz gövde / ad) | Taban işlev · politika · tetik · cron | Y3 sonu beklenen | Neden |
|---|---|---|---|
| `is_platform_admin` | 41 · 0 · 0 · 0 | 0 | kolon Y3-2a'da düşer |
| `admin_*` adlı işlev | 32 | 0 | `admin_audit_actions` dahil (K-Y3-13) |
| `support_sessions` / `support_tickets` / `support_messages` | 23 / 16 / 4 · 1 / 1 / 1 · 0 · 1 | 0 | Y3-2a |
| `platform_announcements` / `platform_duyuru` | 6 / 1 · 0 / 1 · 0 / 1 · 0 | 0 | Y3-2a (realtime politikası dahil) |
| `destek_yazma_bekci` / `destek_yazma_engelli` | 1 · 0 · 82 / 1 · 3 · 0 | 0 | Y3-2a |
| `suspended` | 6 · 0 · 0 · 0 | 1 (`set_member_status`) | üye askısı Y4/Y5 |
| `mfa_aal2_kapisi` (politika) | 0 · 86 | 0 | Y3-4a döngüsü |
| `mfa_gerekli` | 32 | 2 (`log_organization_export`, `export_organization_pii`) | Y5 |
| `mfa_dogrulanmis_faktor_var` (çağıran) | 7 | 7 (+ sabit-false işlev) | Y5 |
| `hesap_dogrulanmis_faktor_var` / `mfa_recovery_codes` | 2 / 2 | 0 / 0 | Y3-2a / Y3-4a |
| `mfa_` / `aal2` | 43 / 37 | 8 / 7 | yalnız Y5 kalıntısı + sabit-false işlev |
| `eposta_dogrulanmis` | 9 | 0 | Y3-2a (2) + Y3-4a (6 + işlev) |
| `rate_limit` | 7 · 0 · 0 · 1 | 0 | Y3-6 (`admin_system_overview` Y3-1) |
| `request_ip` | 8 | 5 (4 çağıran + kendisi) | KALIR |
| `prereg` | 13 · 2 · 1 · 1 | 0 | Y3-3 |
| `lottery_public` | 3 | 2 (`payload`, `status`) | K-Y3-1 |
| `assistant.use` / `sms` | 1 / 4 | 0 / 0 | Y3-5 (K-Y3-9) |
| Sayımlar | işlev 280 · tablo 86 · politika 241/16/1 · cron 9 · kova 9 · EF 25 | tablo 78 · cron 6 · kova 8 · EF 18 · politika ölçülür | — |

## Karar noktaları (plan onayında kullanıcıya; her biri bağlayıcı olur)

- **K-Y3-1 — `/kura/:kod` tören sayfası Y7'ye dek kalır (önerilen a).** Tasarım §5 "Sahne Modu yerel pencere" ve §14 Y7
  "kura (drand + Sahne Modu)"; yönetici çekiliş ekranı (`routes/lottery/draw.tsx`) Sahne Modu'nu bu sayfada açar. (a) Y3-3
  yalnız takip dalını (`/kura/:kod/takip`, "Adınla doğrula", `lottery_public_takip`, `lottery-commitment.ts`), `/dogrula`
  yönlendirmesini, tüketicisiz `verify` dalını ve aday kartındaki takip/erişim kodu satırını söker; `lottery-verify`
  `public`/`status` + `lottery_public_payload/status` + `features/kura-public/dogrulama.ts` + `/kura/:kod` kalır (yeniden
  kurulum YOK — gövdelerde hız sınırı çağrısı yok). (b) Hepsi Y3'te kalkar; tören sahnesi dört aşama karşılıksız kalır.
  Yol haritası §4 Y3 satırı ve tasarım §14 Y3 kabulü ("bilinen kalıntı") kapanışta güncellenir.
- **K-Y3-2 — Davet akışı Y4'e (önerilen a).** `accept-invite` EF (`auth.admin.createUser({ email_confirm: true })` — kayıt
  sökümünden etkilenmez), `/invite/:token`, davet RPC'leri, `emails/davet.html` + config `[auth.email.template.invite]` +
  `[functions.accept-invite]`, hesaplar "Davetler", veli davet bağlantıları, pgTAP `06_invite_accept` + 14 dosya, e2e
  `davet-giris` → Y4 "davet akışları" (sentez §4.4). `invite.tsx`'teki Google düğmesi Y3-4b'de çıkar. (b) Yol haritası §4
  aynen: `accept-invite` Y3-4'te düşer, davet gönderilir ama kabul edilemez.
- **K-Y3-3 — Ön kayıt modülünün tamamı Y3-3'te (önerilen a; tasarım §5 sapması).** K-YW-8 "veli kanalı hiç kalmaz": halka
  açık form kalkınca kuyruk, ayar sayfası, saklama/imha, tablolar ve veri paketi bölümü kaynaksız kalır. Yönetici başvuruyu
  "Yeni → Başvuru Ekle" ile doğrudan `applications` tablosuna girer (bugün var). Tasarım §5 "Dönüşenler"deki "boş form yazdır +
  Excel içe aktarma" karşılığı Y4 planına açık madde olarak yazılır; nihai Ayarlar sayfası Y3 sonunda 9 (11 − destek − ön
  kayıt), tasarımın 8'ine Y4'te Hesaplar & Davetler kalkınca inilir (+ Kampüsler gizli). (b) Yalnız form + `public-prereg`
  Y3'te, kuyruk/ayar Y4'te.
- **K-Y3-4 — Yapay zekâ: Y3-5'te düğmeler ve programlar kalkar, elle yazma kalır; hazır şablon metinler Y7'de (önerilen a).**
  Gemini anahtarı Y0'da iptal edildi (çalışan işlev yok). `ai-assistant` EF, `features/assistant`, Yardım Merkezi "Soru sor" +
  "Yazı taslağı" sekmeleri, `official-letter` / `reminders` / `development` (+ `gelisim-sekmesi.tsx` tüketicisi) çağrıları ve
  "AI ile üret" düğmeleri kalkar; metin alanları elle yazılır. `assistant.use` izin anahtarı `role_can` + `permissions.ts` +
  `permissions-bekci` + `43_role_can` `plan()` ile migration'la düşer (Y2-5a `org.subscription` emsali). (b) Y3-5'te en az bir
  sabit şablon (Y7 işini böler).
- **K-Y3-5 — Yardım Merkezi konu rehberi Y3-5'te istemciye taşınır; `help-center` EF silinir (önerilen a; Y7'den öne çekme).**
  Tasarım §5 "konu rehberi uygulamaya gömülü (internetsiz)"; EF `model.ts`, `rate-limit.ts`, `sentry.ts`, `rol-mantik.ts`
  (`destekKesmeKodu`) ithal eder → (b) EF'i yine ameliyat edip ağ bağımlılığını Y7'ye taşır. (a): `help-center/icerik/*.ts`
  (7 dosya / 1 509 satır) → `apps/web/src/features/help/icerik/` (yalnız `routes/help.tsx` tembel yığınından ithal; `.ts`
  uzantılı iç ithaller `allowImportingTsExtensions` ile taşınır), rol süzmesi `ef_rol_baglami` yerine `useOrganization`;
  `yardimKataloguQueryOptions` yerel; `yardimSor` silinir; `tests/functions/yardim-icerik` yerel kataloğu okur, `yardim-konu-sec`
  / `yardim-mantik` taşınan modülle ya da silinerek; Y3-2b/Y3-3'te silinen ekranları anan konular (`konular-yonetici.ts`
  destek + ön kayıt) taşınmadan ÖNCE EF dosyasında düzeltilir. Yol haritası Y7 (5) kapanışta daralır.
- **K-Y3-6 — Sentry: kod Y3-5'te, paketler Y7 bağımlılık koşusunda (önerilen a; Y7'den öne çekme — tasarım §14 Y7 / yol
  haritası §4 Y7 "Sentry/Turnstile kodu" satırı kapanışta güncellenir).** `lib/sentry.ts`, `main.tsx` başlatma, `vite.config.ts`
  eklentisi (import dahil), `_shared/sentry.ts` ve o anda yaşayan 10 programın `reportError` çağrıları yerel günlüğe
  (`_shared/hata-gunlugu.ts` `hataGunlugeYaz(baglam, hata)`: `console.error`, kişisel veri yok — `redaksiyon.ts` kuralı korunur;
  `_shared/rol.ts` + `redaksiyon.ts` yorumları); `sentry-ctx-guard`, `sentry-fe-redaksiyon-guard`, `lib/sentry*` testleri ve
  `packages/shared/src/redaksiyon.ts` (+ 2 test) silinir; yeni `sentry-import-bekcisi.test.ts`. `_headers` CSP ve
  `check-security-headers.mjs` DOKUNULMAZ (Y7). **🔒 Kullanıcı adımı (Y3 kapanışı):** Sentry hesabı kapatılır (K-YW-50).
- **K-Y3-7 — CLAUDE.md kural değişikliği tek commit (Y3 kapanışı, Fable):** G91 ve G110 maddeleri silinir; "Çok kiracılılık
  (özet — §4 bağlayıcı)" → "Tek okul (özet — §4 bağlayıcı)": "tek okul satırı; her domain tablosunda `organization_id … not
  null` + RLS AÇIK + pozitif/negatif pgTAP korunur; tek `owner` üyeliği Y5 hedefidir (Y4'e dek öğretmen/veli/muhasebe
  üyelikleri yaşar); panelden elle şema değişikliği YASAK; RLS erişim kontrolüdür, iş kuralı sunucu programında;
  `service_role` anahtarı istemciye girmez; kodda okul adı/id sabiti yazılmaz". Damga satırı her migration koşusunda.
- **K-Y3-8 — Okul askısı (daraltılmış, Fable kararı):** kolon ve kısıt kalır; üreticiler Y3-1, tüketiciler Y3-2 (yukarıdaki
  liste); G43 K1 süzgeci KALIR; üye askısı kapsam dışı.
- **K-Y3-9 — SMS veri modeli (yeni; kullanıcıya):** `create_default_alert_config()` her yeni okula `tip='sms'` şablonu +
  `bildirim_tipi='sms'` 5 gün kuralı tohumluyor; `scan_attendance_alerts`, `save_alert_rules`, `save_alert_template`,
  `cancel_attendance_alert` `'sms'` tanıyor; CHECK'ler `'sms'` taşıyor (enum kuralı — DEĞİŞMEZ). **(a, önerilen):** Y3-5
  migration'ı varsayılan kuralı/şablonu `resmi_yazi`ye çevirir (`uygulama_ici` veli kanalıdır, Y4'te düşer), `save_alert_rules`
  / `save_alert_template` yeni `'sms'` değerini reddeder, mevcut `'sms'` satırları `resmi_yazi` olur (veri göçü yok — K-YW-2,
  yalnız yerel tohum); pgTAP 62/63/64 + e2e `uyarilar` + `@shared/attendance-alerts` + `render-sablon` + `sms-guard` (silinir)
  birlikte. **(b):** DB olduğu gibi, `'sms'` satırları arayüzde "metni kopyala" çıktısına döner.
- **K-Y3-10 — Sabit destek e-posta adresi (yeni; kullanıcıya):** `lib/destek.ts` `DESTEK_EPOSTA` hukuki metin "işletmeci /
  iletişim" bloğunda (`platform-metin-govdesi.tsx`) ve altbilgi mailto düğmesinde (`hukuk-altbilgi.tsx`) kullanılıyor.
  **(a, önerilen):** dosya ve iki bileşen Y10 hukuki metin yeniden yazımına dek KALIR; Y3-2b yalnız `organization-suspended.tsx`
  tüketicisini siler; K-YW-50 "sabit destek adresi kalkar, yerine Tanılama paketi metni" Y6 tanılama paketi + Y10 ile.
  **(b):** şimdi kalkar, yerine "Tanılama paketini geliştiriciye iletin" — K-YW-53 gereği metin onayı.
- **K-Y3-11 — E-posta şablonları ve `config.toml` (Fable kararı):** `emails/dogrulama.html` + `sifre-sifirlama.html` Y7'ye dek
  kalır (config `content_path` + `emails-sablon-paritesi`); `[functions.health]`, `[functions.public-prereg]` blokları Y3-3'te,
  `[functions.lottery-verify]` yorumu Y3-6'da güncellenir; auth blokları dokunulmaz.
- **K-Y3-12 — İlk hesap (bilgi):** Y3-4'ten Y6'ya dek ürün içinde kayıt yolu yok; geliştirme/e2e'de owner tohum ya da
  `yeniOkulKur` (admin API) ile açılır; `temel-akis` Y3-4b'de buna göre yeniden yazılır.
- **K-Y3-13 — `admin_audit_actions()` Y3-1'de diğer `admin_*` ile düşer (Fable kararı):** 129/131/132 kardinalite iddiaları
  "eylem `audit_log`'a yazıldı" iddialarına çevrilir; `platform-audit-actions.test.ts`, `PLATFORM_AUDIT_ACTIONS`,
  `supabase/perf/g60_audit_kapsam_olcum.sql` (platform ölçümü; `update profiles set is_platform_admin`) silinir; `AUDIT_ACTIONS`
  platform/destek/security önekli anahtarları sahibi koşuda düşer; abonelik bekçisi izin listesi 9 → 7.

## Review Focus

1. **Üyelik yardımcılarının yeniden kurulumu sahte-yeşil üretir:** `current_role()`, `current_org_ids()`, `ef_rol_baglami()`
   (+ `g41_actor_role`, `get_pending_counts`) Y3-2a'da destek-oturumu (sanal üyelik) dalını, Y3-4a'da `eposta_dogrulanmis()`
   koşulunu kaybeder. Yanlış daraltma tüm RLS'i boşa düşürür, yanlış genişletme kapıyı açar. Her koşuda POZİTİF (owner kendi
   okulunu görür / yazar; zil sayaçları 10 anahtarlı jsonb — 80_g30 güncellenir) ve NEGATİF (başka okul 0 satır) pgTAP aynı
   dosyada; e2e `temel-akis` + `veliler` + `muhasebe` + `kura-kabul` koşar.
2. **86 politika / 82 tetikleyici döngüleri eksik bırakırsa yazma kırılır:** silinen `destek_yazma_bekci()` işlevine atıf yapan
   tek tetikleyici her yazmayı 500'e düşürür; storage politikaları `destek_yazma_engelli()`'ye pg_depend ile bağlı (önce politika,
   sonra işlev); migration içi sigorta (`raise exception` ile kalan = 0, sayım kilidi ölçülen değer) + `test db` + tarama v3.
3. **Satır içi MFA kapıları sabit-`false` ile AÇIK kalır — negatif iddialar tersine döner:** 105_g57, 106_g57, 117_g69 (3),
   140_g108, 98_g41_akis_a'daki "faktörlü kullanıcı aal1'de reddedilir" iddiaları Y3-4a'da POZİTİFE çevrilir (`plan()` gerekçeli);
   `mfa_aal2_kapisi` adını sabitleyen 17 okul dosyasındaki politika-varlık iddiaları silinir.
4. **Hız sınırlayıcı sökümü 6 programda yanlış satır alır:** `assertRate`/`hitRate` çağrıları yetki denetiminin yanındadır; yalnız
   çağrı + import kalkar, `RateLimitExceededError` `catch` dalları sadeleşir; her program `deno check` + `tests/functions/*`
   + `ef-*` bekçileri; istemci `hiz_siniri:<sn>` eşlemesi (`edge-error.ts`, `hiz-siniri.ts`, 10 tüketici) kalkar.
5. **Yardım kataloğu istemciye taşınınca giriş paketi şişebilir:** 1 509 satır yalnız `routes/help.tsx` tembel yığınında (eager
   import yasağı — `ayar-dizini.ts` başlık yorumu); kabul `check:bundle` giriş paketi ≤ 296 KB (ölçülen taban raporda) ve yığın
   raporunda `help` yığını ayrı; `yardim-icerik.test.ts` yerel kataloğu okur.
6. **Denetim kataloğu daralırken eski satırlar reddedilmemeli:** `audit_log` satırlarına yeni `check` kısıtı YAZILMAZ;
   `admin_audit_actions()` katalog işlevidir (düşer); `tests/shared/audit-katalog-dokuman-paritesi.test.ts` teknik-mimari §7.2c
   "Katalog:" bloğunu okur — Sonnet-B §7.2c notunu 400 karakter altında ve `Katalog:` içermeden yazar.

---

### Koşu Y3-1: Ürün sahibi paneli (İP-3.1 + İP-3.2)

**Files:**
- Modify: `apps/web/src/features/guardians/use-veliler.ts` (yeni yol), `tests/features/use-imlecli-liste.test.tsx` (yol),
  `routes/router.tsx` (`/admin*`, `/admin/login`, `RequirePlatformAdmin`, `AdminShell` tembel yüklemeleri), `routes/guards.tsx`
  (`RequirePlatformAdmin` silinir; `RequireOrg` üyeliksiz platform admin → `/admin` yönlendirme dalı kalkar), `features/auth/
  api.ts` (`signInPlatform`) + `messages.ts`, `components/layout/notification-bell.tsx` (platform öğeleri), `routes/dev/
  showcase.tsx` (kayıt), `packages/shared/src/audit-actions.ts` (`PLATFORM_AUDIT_ACTIONS` + org/platform/security önekli
  anahtarlar; `audit-katalog-dokuman-paritesi` + teknik-mimari §7.2c "Katalog:" bloğu birlikte), `apps/web/e2e/global-setup.ts`
  (`platform-admin` ısıtması), `e2e/giris-google.spec.ts` (`/admin/login` adımı), `scripts/buton-tarama.mjs` + `ui-tarama.mjs`
  (`/admin*` rotaları), `tests/abonelik-kalinti-bekcisi.test.ts` (izin 9 → 7), `tests/cron-etiket-paritesi.test.ts`
  (`PLATFORM_ADMIN_METIN`), `tests/appshell-lazy-guard.test.ts` + `tests/design-guard.test.ts` `UPPERCASE_IZIN` (admin-shell
  girdisi) + `tests/ef-cors-guard.test.ts` (25 → 24, liste) + `tests/ef-supabase-js-surum-paritesi.test.ts` (TABAN) +
  `tests/inter-font-bekcisi.test.ts` (eşik gerekçeli) + `h1-parite-guard` (ölçülür), pgTAP: 128_g87 (`admin_log_export`), 129_g88 /
  131_g89 / 132_g89 (kardinalite → "yazıldı"), 135_g96 (`admin_create_organization`), 140_g108 (`is_platform_admin` fikstürü),
  `95_g40_grant_paritesi.sql` (düşen `admin_*` listeleri), `README.md`, `README.en.md`, `docs/route-redirects.md`,
  `teknik-mimari.md` (§5.1 `platform_admin` satırı, §7.1, §7.2aa, §7.2c, §11.1 #1a/#23*, §11.2 #23e-h; §7.2t/§7.2z/§7.2q Y3 notu)
- Create: `apps/web/src/features/shared/use-imlecli-liste.ts` (taşıma; içerik birebir — yalnız react + react-query ithal eder),
  `supabase/migrations/20261112140000_y3_platform_paneli.sql`
- Delete (kartta birebir; Sonnet `rm`): `routes/admin/**` (10), `features/platform-admin/**` (41), `components/layout/admin-shell.tsx`,
  `admin-nav-items.ts`, `routes/auth/admin-login.tsx`, `features/support-session/components/oturum-baslat-dialog.tsx` (+ test;
  tek tüketicisi silinen `okul-detay-eylemler.tsx`), `routes/dev/showcase/secim-cubugu-section.tsx`, `supabase/functions/
  platform-admin/**` + `_shared/takvim.ts` (+ `tests/functions/takvim.test.ts`), `supabase/perf/g60_audit_kapsam_olcum.sql`,
  `tests/shared/platform-audit-actions.test.ts`, platform/admin vitest dosyaları (ad deseni `admin-*`, `platform-admin-*`,
  `admin-tablo*`, `auth-api-platform`, `router-admin-login-guard`, `hooks/use-platform-admin-self` test; Opus listeler — `admin-
  shell`, `destek-oturumu-seridi`, `platform-duyuru-*`, `platform-destek-karti`, `support-*` Y3-2'ye), e2e `platform-export`,
  `platform-sistem-egilim`, `platform-mfa-yeniden-kurulum`, `platform-duyuru-realtime`, pgTAP `01_platform`, `24_platform_admin`,
  `87_g35_platform_panel`, `91_g39_denetim_kullanim`, `92_g43_guvenlik_cekirdegi`, `93_g43_liste_rpc`, `94_g43_oturum_kasasi`,
  `100_g43_p4_liste_imlec`, `109_g60_platform_ap5`, `110_g60b_operator_araclari`, `118_g70_platform_sertlestirme_crud`, `119_g71_
  egilim_sistem`, `121_g78_aktor_dahil`, `133_g91_platform_mfa_zorlamasi`, `134_g92_g91_devirleri` (Opus her birini destek/duyuru
  içeriği için okur; destek-içerikli iddialar Y3-2a'ya)

**Interfaces:** `features/shared/use-imlecli-liste.ts` `useImlecliListe<T, C>({ anahtar, getir(imlec?), enabled })` (imza aynı).
Migration: panel `admin_*` işlevleri (org/dashboard/trend/system/audit/export/password/invitation/staff/create_organization +
`admin_audit_actions` — Opus katalogdan adlarıyla listeler; destek 11 + duyuru 3 `admin_*` Y3-2a'ya) düşer; `protect_platform_
admin` tetikleyicisi ve kolon Y3-2a'da; `v_dashboard_stats*` okul görünümleri KALIR. `use-platform-admin-self.ts` Y3-2b'de
(`use-organization.tsx` ile) silinir. Kabul: tarama v3 `admin_*` adlı = 14 (kalan destek/duyuru), `admin_system_overview` yok;
`test db` PASS (dosya/iddia sayısı Opus ölçer; 95_g40 PASS); `grep admin_ supabase/tests/database` yalnız Y3-2a'ya kalan destek
dosyaları; vitest dosya sayısı raporda; e2e `temel-akis` + `veliler` (imleçli liste) + `analitik` + `giris-google` (düzenlenmiş)
PASS; `h1-parite-guard`, `appshell-lazy-guard`, `ui:dugme`, `check:bundle` raporda; CLAUDE.md damga `20261112140000` (Fable).

- [ ] **Adım 0 (Fable, taban):** tarama v3 çıktısı; `admin_*` ad listesi panel/destek ayrımıyla; `rm` listesi kartta; `db reset`.
- [ ] **Adım 1 (Sonnet-A):** taşıma + tüketici; migration (sigorta); pgTAP silme/budama (+ 95_g40); `test db` PASS; `deno check` tüm EF.
- [ ] **Adım 2 (Sonnet-B):** router/guards/auth/zil/showcase/betikler/bekçiler/e2e; README'ler; teknik-mimari; route-redirects.
- [ ] **Adım 3 (Fable, kabul):** betik; tam vitest; lint; build; `db reset` + `test db`; `supabase stop` + `start`; e2e 4 spec;
  CLAUDE.md damga; commit `feat(yerel): ürün sahibi paneli söküldü — /admin ağacı, platform-admin EF, panel admin_* işlevleri ve denetim kataloğu, platform pgTAP/vitest/e2e; use-imlecli-liste ortak yere (Y3-1)`.

> **Koşu kaydı Y3-1 (2026-11-12 → 13) — KAPANDI, iki koşu, iki commit, kabul: Y3-1 tur 1 YÜKSELTİLDİ (plan çelişkisi) → Y3-1b tur 0; devir 6.**
> `wf_d86b0220-1ec` (7 ajan, 1 126 araç çağrısı, 135 dk, 3,36 M token): tur 0 denetimi ret — 6 Sonnet yüksek bulgusu DEVİRLE giderildi
> (Sonnet-A: `features/audit/etiketler.ts` 9 etiket [`Record<AuditAction>` sözlüğü katalog daralınca TS2353 — kart listelememişti],
> `tests/pgtap-fikstur-eposta-bekcisi.test.ts` kör-tarama eşikleri ≥ 140/160 → ölçülen 128/145 [EKSİK BEKÇİ], silinen `01_platform`ın 11
> okul çekirdeği iddiası `02_domain_core`a [+11; negatif A↔B izolasyon başka dosyada yoktu], silinen `134_g92` Grup A küresel search_path
> bekçisi `77_g27`ye [+6], silinen `92_g43` Bölüm A + `118_g70` Bölüm A okul askı süzgeci `123_g79`a [+20; K-Y3-8 "KALIR" dediği
> süzgecin tek pgTAP kanıtıydı]; Sonnet-B: `tests/features/auth-messages.test.ts` adminGiris bloğu); tur 1 ret — kalan 3 yüksek bulgu
> Fable bulgusu = **plan çelişkisi**: kartın YASAKLAR'ında "dokunulmaz (Y3-2a)" tutulan `89_g37_destek` (gösterge işlevi: set_config + 3
> iddia), `90_g38_destek_oturumu` (#124 okul askısı üreticisi), `94_g43_oturum_kasasi` (Bölüm D: 4 davet/denetim işlevi, 39 iddia) bu
> koşuda düşen işlevleri çağırıyordu → `test db` yalnız bu üçte kırmızı (onaylı plan 94'ü Y3-1 silme listesinde, 89/90'ı Y3-2a'da
> tutuyordu; builder check de kaçırdı). Geri kalanı yeşil: tsc 0, tam vitest 480/480, lint 0, deno 24/24, katalog `admin_*` 14 / public
> 262 / `rate_limit` 6 / `request_ip` çağıran 6 / EF 24. **Kullanıcı kararı (AskUserQuestion): üç dosya Y3-1b'de budanır** (seçenekler
> "işlev düşürmeyi Y3-2a'ya ertele" ve "89'da sayımı tabloya çevir" reddedildi) → **kısım 1 commit `440cbdbd`** (175 yol; CLAUDE.md damga
> `20261112140000` + G91 maddesine "bekçi dosyası silindi" notu) → **Y3-1b `wf_6991cc4b-484`** (4 ajan, 228 araç çağrısı, 39 dk; kabul
> tur 0, devir 0; 4 dosya: 89 plan 100→97, 90 151→150 [kuyruk numaraları Y2-2 emsaliyle yeniden numaralanmadı], 94 69→30, `etiketler.ts`
> başlık yorumu) → **kısım 2 commit `55d31655`**. Kabul (Fable): kabul betiği 79/79; tarama v3 `admin_* ADLI` 14, public işlev 262,
> `rate_limit` 6, `request_ip` çağıran 6, `is_platform_admin` 24 (plan 23 demişti), `suspended` 2 (`set_member_status` +
> `get_my_suspended_orgs` adı; Y3-2a → 1), EF 24; `db reset` + `test db` Files=128 Tests=6089 PASS; tam vitest 480 dosya / 9 061 test, 0 fail; lint 0;
> `VITE_GOOGLE_GIRIS=1` build 0; `supabase stop` + `start`; e2e temel-akis 1 + veliler 1 + analitik 1 + giris-google 5 = 8/8 PASS (24 s); `ui:dugme` --tikla=0: 94 rota / 93 sekme / 3 857 kontrol; platform rolü ve /admin rotası yok; bulgular Y3-1 dışı yüzeylerde (kvkk metin sezgisi 1, duyuru şablon sekmeleri 6 + "Hatalı & İptal" sekme adı 1, veli summary ölü kontrol 1, "Yakında" 4 — G98 kararı KALIR).
> **Ölçüt düzeltmeleri (Fable bulguları):** beklenen `Tests` 6 045 değil **6 089** (6 088 "koşan" sayıydı — 89 ve 94 erken durmuştu; plan()
> toplamı HEAD 6 132 − 43); `giris-google` `test(` sayısı 5 (plan 4: /admin/login ayrı test değil, ilk testin adımıydı); C4 awk aralığı
> tarihli paragrafları sayıyordu → §7.2c "Katalog:" bloğu regex'i; C7 plan süzgeci Y3-2/4/5/7 kapsamındaki 15 dosyayı bırakıyordu → kart
> süzgeci; kabul betiğinin HEAD'e göre ölçen kalemleri kısım 1 commit'inden sonra kırıldı → taban commit değişkeni (`BASE_Y3`).
> **Sonraki kartlara (Fable bulguları, düşük):** Y3-2a — 94'ün kalan A–C bölümü (destek oturumu kasası) ve 89/90 bu koşuda SİLİNİR;
> `02_domain_core` bayrak iddiası + test-içi `grant update (is_platform_admin)`, `123_g79` K1-A5/A6 (`get_my_suspended_orgs` düşünce
> plan 30→28), `pgtap-fikstur-eposta-bekcisi` eşikleri tam ölçülen değerde (128/145; dosya/ekleme azalınca kırmızı), `audit_log_action_id_idx`
> tüketicisiz (Fable kararı: Y3-2a'da düşer), `get_retention_summary`/`purge_audit_log` support muafiyet satırı; `destekKesmeKodu` çağrısı
> 27 değil **32** (`ai-assistant` 4 + `help-center` 1 plan listesinde yoktu); `config.toml`'da `[functions.manage-support]` bloğu YOK;
> `destek_yazma_bekci` fikstürlü pgTAP 13 değil 9. Y3-2b — `destek-oturumu-seridi.tsx` `navigate('/admin')` ×2 + `providers.tsx`
> `assign('/admin')` ölü yol; bayat yorumlar: `features/privacy/audit-etiketleri.ts`, `tests/features/audit-etiketler-yaprak.test.ts`,
> `routes/giris-sonrasi-kapi.tsx`, `hooks/use-platform-admin-self.ts`, `features/support-session/use-destek-oturumu.ts`,
> `features/platform-duyuru/messages.ts`, `features/mfa/messages.ts`, `components/ui/yazdirma-anteti.tsx`,
> `features/distribution/components/kapsam-adimi.tsx`, `e2e/helpers/kurulum.ts`; README KVKK "Veri ihlali" satırındaki "destek oturumlarını
> kapat" adımı. Y3-4b — `routes/mfa-zorunlu.tsx` artık ithal edilmiyor (silinir). Y3-5 sonrası — README KVKK "Veri yeri ve yurt dışı aktarım"
> satırı (Frankfurt / Sentry / Google / AI) yeniden yazılır. Y3-7 — kalan pgTAP yorumlarında silinen dosyalara satır numarasız tarihçe anmaları
> (02, 04, 10, 15, 44, 45, 77, 95, 111, 123, 140, `e2e/global-teardown.ts`); 89'daki "(64-98)" / "(72-92)" aralık yorumları HEAD'de de bayattı.
> Y8 — `.github/workflows/saas-deploy.yml` yorumu platform-admin EF'ini anıyor. Taşınmayan iki iddia (24 #5 bayrak görünürlüğü, 91 #13
> `audit_log_action_id_idx`) denetçi değerlendirmesiyle taşınmadı.
> **Dersler (kart-yazim-olcumleri):** (1) YASAKLAR'a yazılan her pgTAP dosyası koşuda düşen işlev adlarıyla grep'lenir — "dokunulmaz"
> dosya düşen işlevi çağırıyorsa plan çelişkisidir; builder check bu grep'i de ölçer. (2) Beklenen `Tests=` değeri `select plan(N)`
> toplamından türetilir, kırmızı koşunun "koşan" sayısından değil. (3) Silinecek pgTAP dosyasının platform-dışı iddiaları (negatif izolasyon,
> küresel bekçi, süzgeç kanıtı) karta ADIYLA ve hedef dosyasıyla yazılır; "Opus destek içeriği için okur" yetmez. (4) Katalog sabiti
> daralınca `Record<AuditAction>` türevli sözlükler (`etiketler.ts`) ve kör-tarama eşikli bekçiler (`pgtap-fikstur-eposta-bekcisi`)
> karta girer (`grep -rl AuditAction` + "dosya sayan bekçi" taraması). (5) Yükseltme sonrası kısım 1 commit'i atılınca kabul betiği
> HEAD'e değil taban commit'e göre ölçer. (6) Kabul dosyası "## KABUL" ile başlıyorsa üreteç satır başı aramasına `\n` öneki.

> **Sıra değişikliği (2026-11-13, kullanıcı onayı):** Y3-2b (web, e2e, belge) Y3-2a'dan (SQL, EF, pgTAP) ÖNCE koşuldu ve kapandı — gerekçe ve kayıt
> Y3-2b bölümünün sonunda ("Koşu kaydı Y3-2b"); Y3-2a kartı o kayıttaki liste düzeltmeleri ve devirlerle yazılır.

### Koşu Y3-2a: Destek + platform duyuruları — SQL, EF, pgTAP (İP-3.3, yarım a)

**Files:**
- Modify: `supabase/functions/_shared/rol-mantik.ts` (`destekKesmeKodu`, `DESTEK_OKUMA_AKSIYONLARI`, `R*`), `rol.ts` (`destek` kaynağı),
  `hata-kodlari.ts` (`DESTEK_HATA_KODLARI`), 10 yaşayan programdaki 27 `destekKesmeKodu(` çağrısı (`manage-bulletin-photos` 3,
  `manage-child-documents` 4, `manage-driver-documents` 4, `manage-finance-documents` 3, `manage-guardian-documents` 4,
  `manage-media` 3, `manage-payment-receipts` 3, `lottery-report` 1, `manage-attendance-alerts` 1, `purge-storage` 1) +
  `manage-lottery/sozlesme.ts`, `create-organization` bilinen kod listesi, `supabase/config.toml` `[functions.manage-support]`,
  `tests/functions/rol-mantik.test.ts`, `tests/platform-sabit-sql-paritesi.test.ts`, `tests/ef-cors-guard.test.ts` (24 → 23),
  `tests/ef-supabase-js-surum-paritesi.test.ts`, pgTAP: `80_g30_bildirim_sayaclari` (10 anahtarlı jsonb → destek anahtarları
  düşer), `96_g41_sema_a/b` + `98_g41_akis_*` (`g41_actor_role`), `141_g110` (Bölüm E + G + `support_sessions` fikstürü düşer;
  A–D + F kalır, `plan()` gerekçeli), `95_g40` (`platform_announcements`, `get_active_platform_announcements(text)`,
  `destek_yazma_engelli()`), `destek_yazma_bekci` fikstürü taşıyan 13 dosya, `is_platform_admin` fikstürü taşıyan kalanlar
- Create: `supabase/migrations/20261112150000_y3_destek_platform_duyurusu.sql`
- Delete: `supabase/functions/manage-support/**`, pgTAP `89_g37_destek`, `90_g38_destek_oturumu`, `126_g86_platform_duyuru_realtime`,
  `tests/functions/destek-kesme-bekci.test.ts`

**Interfaces (migration sırası):** (1) storage `destek_salt_okuma_{insert,update,delete}` politikaları → `destek_yazma_engelli()`;
(2) 82 `destek_yazma_bekci` tetikleyicisi döngüyle (sigorta: kalan 0) → `destek_yazma_bekci()`; (3) `platform_duyuru_yayin`
tetikleyicisi + `platform_duyuru_degisti()` + `drop policy platform_duyuru_dinle on realtime.messages`; (4) destek 11 + duyuru 3
`admin_*`, `open/reply/close/mark_support_ticket*`, `get_my_support_session`, `list_my_support_sessions`, `decide_support_write`,
`end_support_session`, `expire_support_sessions` + cron, `finalize_support_attachment_row`, `get_active_platform_announcements`,
`get_my_suspended_orgs` düşer; (5) `current_role()`, `current_org_ids()`, `ef_rol_baglami()`, `g41_actor_role()`,
`get_pending_counts()` (destek anahtarları düşer, ön kayıt anahtarı Y3-3'e dek kalır) katalogdan sanal üyeliksiz yeniden
kurulur (G110 koşulu ve G43 K1 süzgeci AYNEN); (6) tablolar `support_tickets`, `support_messages`, `support_sessions`,
`platform_announcements` (politikalarıyla; 86 → 82) ve `support-attachments` kovası (`set local storage.allow_delete_query =
true`); (7) tarama `is_platform_admin` = 0 ise `protect_platform_admin` tetikleyicisi + `protect_platform_admin_flag()` +
`hesap_dogrulanmis_faktor_var(uuid)` + `profiles.is_platform_admin` kolonu düşer (0 değilse `engeller` + Y3-3'e). Kabul: tarama v3
`support_*` / `platform_*` / `destek_yazma_*` / `is_platform_admin` / `hesap_dogrulanmis` / `admin_*` adlı = 0; `suspended` = 1
(`set_member_status`); `eposta_dogrulanmis` 9 → 7; pozitif + negatif pgTAP (`current_role` owner / başka okul); BASE TABLE 82;
cron 8; politika sayıları raporda; `test db` PASS; `deno check` tüm programlar; `git grep -c destekKesmeKodu supabase/functions`
= 0; e2e `temel-akis`, `veliler`, `kura-kabul` PASS (web destek yüzeyi hâlâ derlenir; RPC'leri çağıran e2e `destek-gecmis-aski`
bu yarımda koşulmaz, Y3-2b'de silinir); CLAUDE.md damga `20261112150000`.

- [ ] **Adım 0 (Fable):** taban; `destekKesmeKodu` çağrı listesi; sayım kilitleri (82 / 3 / 86).
- [ ] **Adım 1 (Sonnet-A):** migration; pgTAP; `test db` PASS.
- [ ] **Adım 2 (Sonnet-B):** EF destek kapısı sökümü (3 `_shared` + 12 program) + `deno check`; parite testleri; config.toml bloğu.
- [ ] **Adım 3 (Fable, kabul):** betik; tam vitest; lint; build; `db reset` + `test db`; `stop` + `start`; e2e 3 spec; commit
  `feat(yerel): destek modülü, destek oturumu ve platform duyuruları veritabanı ve sunucu programlarından söküldü — 4 tablo, destek_yazma_bekci 82 tablodan, üyelik yardımcıları sanal üyeliksiz, is_platform_admin kolonu, manage-support EF (Y3-2a)`.

> **Koşu kaydı Y3-2a (2026-11-14) — KAPANDI, tek koşu, kabul tur 0, devir 0; commit `60b3a289` (82 dosya: 72 değişen + 9 silinen + 1 migration; +905 −3 747).**
> Kart TASLAK 3.1: yapımcı denetimi `wf_d5004786-293` (Opus ‖ Sonnet-A ‖ Sonnet-B; 14 yüksek → taslak 3 ve Fable kararları F1–F7: `74_g26` saklama muafiyeti
> düşer, `get_pending_counts` gövdesindeki `not in (select` nedeniyle 7 işlev LİTERAL SİLME DO bloğuyla, `salt_okuma` dönüşten TÜMDEN, `90_g38`'in destek dışı
> iddiaları 141 Bölüm H'ye, `audit_log_action_id_idx` düşer, `features/mfa/api.ts` kapsam dışı, `guards.test.tsx` fikstürü Y3-7) → ikinci doğrulama
> `wf_45f317e2-390` (Opus işlenme/çelişki ‖ Sonnet ölçülebilirlik; 4 orta + 24 düşük → taslak 3.1) → kullanıcı onayı iki soru (AskUserQuestion, 2026-11-13/14):
> (1) kart + F1–F7; (2) **K-Y3-14:** `packages/shared/src/baglanti.ts` + `tests/shared/baglanti.test.ts` SİLİNDİ, `tests/https-guard.test.ts` yorumu düzeldi
> (vitest 464 → 462; silinen 9). Koşu tarihi 14 Kasım: KALDIRILDI işaretleri ve Y3-2a notları `2026-11-14` (Y3-2b işaretleri 13 kaldı).
> `wf_4d41e2ea-9b5` (HEAD 6cc1342c temiz; args 66,6 KB; kapsam 81): 4 ajan, 912 araç çağrısı, 102 dk, 2,29 M token. Opus bölümleme planın önerisinden
> (A 20 / B 61) saptı: **A 37 / B 44** — web/e2e/shared yalnız-yorum süpürmesi (15 dosya) + `legal-api` / `finance-api` testleri A'ya (gerekçe: A'nın
> `db reset` / `test db` bekleme süresi, B'nin ~100 EF düzenlemesi + belge yükü; taşınanların EF bağımlılığı yok); kesişim 0, toplam 81 = kapsam. Bölme
> notları (ÖLÇÜT DÜZELTMELERİ): (1) C2 "eklenen satır 0, yalnız `ef_rol_baglami` 1" beklentisi F2 ile karşılanamaz — `'salt_okuma', false` çifti dört dönüş
> satırını DEĞİŞTİRİR, `get_pending_counts` jsonb çifti satır ortasında → doğru beklenti `ef_rol_baglami` 5 / `get_pending_counts` 1|2 / öteki 0 (ölçülen
> eklenen/silinen: 5/29, 1/21, `current_org_ids` 0/8, `current_role` 0/9, `g41_actor_role` 0/5, `get_retention_summary` 0/3, `purge_audit_log` 0/1; kabul betiği
> düzeltildi); (2) kartın kendi örnek metinleri (B10 "(Y3-2a)", H başlığı "Y3-2a'da silinen") C3'ün ikinci grep'ini kırıyordu → A kartında izinli biçimlere
> çevrildi; (3) "Belgeler" maddesindeki "§16 7011" satırı aslında §11.2 #38; (4) F4 #83–#86: 95'te yalnız ACL karşılığı (#8/#9/#12/#13), davranış iddiası yok →
> **TAŞINDI** (141 plan 54, toplam 5 771). B11 ek belge kapsamı: §4 G110 paragrafı, §4.6, §8 MFA satırı (G91 cümlesi), §11.2 G53 bayrak sorgusu.
> **Davranış netleştirmesi (kullanıcıya raporlandı):** kesme kalkınca `baglam`ı başka yerde okumayan üç handler'da `resolveRole` çağrısı da kalktı
> (`lottery-report` handleRequest; `manage-payment-receipts` handleRequestUpload + handleFinalize) — bir RPC eksik, yetki RLS'te, hata kodu / HTTP durumu /
> kapı sırası / CORS / oran sınırı değişmedi; öteki 29 kesmede `resolveRole` kaldı.
> Sonnet-A kararları (denetim onayladı): H9–H12 taşındı; 140'ta yalnız destek oturumuna hizmet eden "Okul 140" `organizations` satırı çıkarıldı; `74_g26` Bölüm Z
> fikstür etiketi `g38_muafiyet` → `z_purge` (#117/#120/#121 kaldı, kuyruk numaraları sürüklenmedi); 123 K1-A6'nın yetim `cancelled` geçişi çıkarıldı; 141 F1
> öncesine `set local role authenticated` (kalkan Bölüm E rol geçişini taşıyordu); 131/132 başlıklarından "trigger" kapsam sözcüğü. Politika sayıları: public
> 241 → 234, storage 16 → 13, realtime 1 → 0 (sigorta DO'suna kilit olarak yazıldı). Sonnet-B: §7.2 içindeki eski Y2/Y3-1/Y3-2b notlarındaki gelecek zamanlı
> "Y3-2a'da düşer" cümleleri kart yasağı gereği DEĞİŞMEDİ — üstlerine eklenen Y3-2a notları "düştü" diyerek tarihçeyi kapatır; `docs/plans/38-destek-oturumu.md`
> belge adı `rol-mantik.ts` / `rol.ts` başlıklarında bilinçli kaldı; `ef-cors-guard` yorumunda güncel EF sayısı dosyanın kendi kuralı gereği yinelenmedi.
> Denetim (Opus; db reset + test db, tam vitest 462 / 8 724, tsc, typecheck, lint, deno 23 bağımsız yeniden üretildi) **kabul tur 0**: kritik/yüksek 0;
> orta 2, düşük 6. Sonnet bulguları (ret nedeni değil, tur açılmadı): **(orta, B) teknik-mimari §4.6 cümlesi yanlış** — "`storage.objects` üzerindeki 13 policy'nin
> tamamı da `public` fonksiyonlarına bağlıdır (Y3-2a öncesi 16 policy'nin 13'üydü; üç `destek_salt_okuma_*` politikası düştü)": ölçüm 13'ün 12'si işleve bağlı,
> `org_logos_select` yalnız kova adına bakar; düşen üç `destek_salt_okuma_*` politikası da `destek_yazma_engelli()` üzerinden işleve BAĞLIYDI → **Y3-3 kartına**
> (cümle ölçülen gerçeğe; satır `destek_yazma_engelli` anarsa aynı satırda Y3-2a / KALDIRILDI işareti); (düşük, B) `supabase/functions/document-pdf/index.ts`
> üst try/catch yorumu "lottery-report'un `resolveRole` sarmalayıcısı İLE AYNI ilke" bayatladı (lottery-report'ta `resolveRole` yok) → **Y3-3 kartına** (yalnız
> yorum); (düşük, A ve B) C8 kanıt biçimi (`; echo "exit=$?"` eksik, birleşik ölçümler, deno çıktısı özet — denetçi hepsini kırpmadan yeniden üretti, değerler
> doğru). Fable bulguları (4): C2 beklentisi (yukarıda; betik düzeltildi, 128 PASS); `get_retention_summary` gövdesinde iki satırlık muafiyet yorumu silinince
> önceki satırın "Eşik ifadesi" yarım cümlesi sonraki yorumla bitişik kaldı — Sözleşme 2 ("kalan yorum anlamlı biter") ↔ C2 ("eklenen 0") çelişkisi; **Fable
> kararı: olduğu gibi kalır** (işlev doğru, yalnız katalogdaki yorum), işlevin bir sonraki yeniden kuruluşunda (Y3-7 adayı) tek satırlık yorum düzeltmesi;
> `.claude/workflows/fable-opus-sonnet.js` bölme istemindeki BEKÇİ SAHİPLİĞİ satırı bayat (`admin-shell.test.tsx` Y3-1'de silindi; `destek_yazma_bekci` bu koşuda;
> "e2e cron sayacı" yok) → Fable aracı, ayrı chore commit (betik-sinama + gecmis-oynat çevrimdışı); CLAUDE.md damga + G91/G110 notu (Fable, feat commit'inde).
> Kapılar (Fable): kabul betiği `y3-2a-kabul-olc.sh 6cc1342c sil` → **128 PASS / 0 FAIL**; tarama v3 beklenen tabloyla birebir (destek/platform desenleri 0;
> `suspended` 1; `mfa_gerekli` 2; aal2 82; `eposta_dogrulanmis` 7 = 6 çağıran + kendisi; `request_ip` 6 = 5 + kendisi; işlev 231; tablo 82; cron 8; kova 8;
> EF 23); `db reset` + `test db` **Files=124, Tests=5771, PASS**, başarısız dosya 0; tam vitest **462 dosya / 8 724 test**; lint 0; `VITE_GOOGLE_GIRIS=1` build +
> bundle 258,74 KB (bütçe 296); deno 23/23; `supabase stop` + `start` (edge runtime yeniden); e2e `temel-akis` + `veliler` + `kura-kabul` **3/3** (21,6 s; üç
> spec = üç test — Y3-2b'nin 17'si başka spec kümesiydi); CLAUDE.md 7 satır (damga `20261112150000`; G91 "14 işlev DÜŞTÜ", kill-switch ve bayrak tetikleyicisi
> notları; G110 "altı işlev", Bölüm G kalktı).
> **Devirler:** Y3-3 kartı: §4.6 cümlesi + `document-pdf` yorumu (yukarıda). Y3-5: `_shared/sentry.ts` platform-admin yorumları. Y3-7: `purge_audit_log_null_org`
> `'platform_islem_kaydi'` kategorisi (üreticisi yok); `tests/routes/guards.test.tsx` bayraklı profil fikstürü (F7); SQL yorumlarındaki önceden var olan satır
> numaralı atıflar (`80_g30` "(satır 87)" / "(satır 106)", `132` başlığında `73_g26_haklar.sql:76-166`, `ef_rol_baglami` gövde yorumunda
> `20260817110000_g25_mfa_aal_politika.sql:113-115` — canlı işlev gövdesinde; satir-atif-bekcisi SQL taramaz); teknik-mimari canlı bölümlerindeki öteki bayat
> platform-admin anlatımları (§5.2 `admin_search_organizations` / `admin_list_organizations`, §10.2 "platform admin bayrağı yokken/düşerse 6 ekran" +
> `PLATFORM_ADMIN_METIN`, §11.2 "AdminShell nav + arama (G43 Paket 2)", §14 iki satır, §17 "JWT-claim tabanlı impersonation") — Y3-7 yeniden yazımı;
> `get_retention_summary` yorum düzeltmesi. Y8: `.github/workflows/saas-deploy.yml` platform-admin anması. Y10: `legal/incident.md` Adım 2
> (`admin_end_all_support_sessions()` artık yok; K-YW-53). Y3-4a notu: `mfa_aal2_kapisi` bugün 82 (plan metni 80 der — koşu başında ölçülür, sayım kilidi ölçülen değer).
> Dersler: (1) LİTERAL SİLME gövde-farkı ölçütü parça biçimine göre yazılır — tam satır parça → eklenen 0, satır-içi parça → eklenen = etkilenen satır sayısı;
> taban dökümü eldeyken beklenti ÖNCEDEN simüle edilir. (2) "Saf silme (eklenen 0)" ile "kalan yorum anlamlı biter" çelişir — kart yorum onarımı için açık
> DEĞİŞTİRME parçası (eklenen 1) tanımlar ya da bilinçli vazgeçer. (3) Kartın kendi örnek dizgeleri de kabul grep'lerinden geçmelidir. (4) Bölüm sınırlı satır
> atıfları awk aralığıyla doğrulanır. (5) Tarama v3 "işlev" sütunu adı eşleşen işlevin kendisini de sayar — beklenen tabloya "çağıran" değil "ad + gövde" yazılır.
> (6) e2e spec sayısı ≠ test sayısı; önceki koşuyla karşılaştırmadan önce "Running N tests" satırı okunur. (7) Plan "önerilen bölümleme" bağlayıcı değildir;
> Opus'un gerekçeli yeniden bölmesi (A 37 / B 44) bekleme süresini dengeledi.

### Koşu Y3-2b: Destek + platform duyuruları — web, e2e, belge (yarım b)

**Files:**
- Modify: `hooks/use-organization.tsx` (sanal üyelik + askı effect'i + `destekOturumu` alanı kalkar; 21 src + 13 test tüketicisi
  birebir kartta), `components/layout/app-shell.tsx`, `auth-split-layout.tsx`, `sidebar.tsx` (destek pili), `topbar.tsx`
  (`endSupportSession`), `notification-bell.tsx` (`destek_yaniti`), `ui/toast.tsx` + `ui/messages.ts` (destek metinleri),
  `providers.tsx` (`createDestekMutationCache`), `lib/query.ts`, `routes/guards.tsx` (`RequireOrg` askı dalı), `routes/router.tsx`,
  `routes/route-messages.ts`, `routes/giris-sonrasi-kapi.tsx` (platform duyurusu / bakım muafiyeti), `routes/auth/hukuki-onay.tsx`,
  `routes/settings/kayit/kvkk.tsx`, `features/help/components/yan-sutun.tsx` (destek bağlantısı), `features/legal/api.ts`,
  `features/settings/ayar-rotalari.ts` + `ayar-gruplari.ts` + `ayar-dizini.ts` + `messages.ts` (grup `destek` düşer; Ayarlar
  11 → 10), `features/notifications/satir-katalogu.ts`, `features/audit/etiketler.ts`, `features/privacy/api.ts` + `messages.ts`
  (okul askısı metinleri; üye askısı kalır), `features/staff/api.ts` (okul askısı anmaları), 37 yaşayan `features/*/messages.ts`
  (`ortakHataMetni` çağrısı + import; kodlar `bakim_modu` / `salt_okuma` / `destek_oturumu_yasak` yalnız platform kaynaklıydı),
  `packages/shared/src/audit-actions.ts` (support anahtarları), `tests/*` (`ortak-hata-eslemesi`, `toast-tekil`, `app-shell`,
  `kabuk-bildirim`, `layout`, `sidebar`, `topbar-yardim`, `use-organization`, `giris-sonrasi-kapi`, `hukuki-onay`, `help-api`,
  `academic-year-api`, `data-export-api`, `distribution-api`, `guardians-api`, `legal-*` — kartta birebir), e2e
  `ayarlar-yonlendirme` (`/settings/support` çiftleri), `helpers/kurulum.ts` destek fikstürleri, `scripts/buton-tarama.mjs` +
  `ui-tarama.mjs` + `satir-olc.mjs` (`/settings/destek`), `tests/appshell-lazy-guard`, `ayar-rotalari-bekci` (AYAR_DIZINI / SPEC
  sayıları), `ayar-gruplari.test` (11 → 10), `h1-parite-guard`, `help-center/icerik/konular-yonetici.ts` (destek konusu; EF
  dosyası — Y3-5 taşımasından önce düzeltilir) + `tests/functions/yardim-icerik`, `README.md`, `README.en.md`, `docs/route-
  redirects.md`, `teknik-mimari.md` (§5.4 → ≤ 30 satır KALDIRILDI özeti, §5.5 → özet, §7.1 destek tabloları, §9.7, §11.1
  #20a/#22a/#38, §11.2 #20a/#38, §16 destek oturumu; §7.2o/§7.2p/§7.2t Y3 notu)
- Delete: `features/support/**` (7), `features/support-session/**` (kalan 6), `routes/settings/destek/**` (2),
  `destek-oturumu-seridi.tsx`, `features/platform-duyuru/**` (3), `platform-duyuru-seridi.tsx`, `hooks/use-platform-admin-self.ts`,
  `routes/organization-suspended.tsx`, `packages/shared/src/support.ts` (12 tüketici), ilgili vitest (`support-*`, `destek-*`,
  `platform-duyuru-*`, `settings-support-*`, `use-destek-oturumu*`, `platform-destek-karti`, `destek-oturumu-seridi`,
  `use-platform-admin-self` — Opus listeler), e2e `destek-gecmis-aski`
- `lib/destek.ts`, `platform-metin-govdesi.tsx`, `hukuk-altbilgi.tsx` DOKUNULMAZ (K-Y3-10 a)

**Interfaces:** Kabul: `git grep -lE "support-session|features/support/|platform-duyuru|destekOturumu|usePlatformAdminSelf|
get_my_suspended_orgs|organization-suspended" apps/web/src` = 0 (izin: yok); `ortakHataMetni` tüketicisi 0; Ayarlar 10
(`AYAR_ROTALARI`); typecheck 0; tam vitest; e2e `temel-akis`, `duyuru-analitik`, `iletisim`, `veliler`, `ayarlar-yonlendirme`,
`yardim-merkezi` PASS; `ayar-rotalari-bekci` + `kart-basligi-paritesi` + `yardim-icerik` yeşil; `check:bundle` raporda.

- [ ] **Adım 0 (Fable):** taban (grep sayıları); `destekOturumu` + `ortakHataMetni` tüketici listeleri; `rm` listesi.
- [ ] **Adım 1 (Sonnet-A):** kanca/kabuk/zil/guards/ayar sözleşmesi/sözlükler (37 messages.ts) + testleri.
- [ ] **Adım 2 (Sonnet-B):** rotalar/bileşen silmeleri/e2e/betikler/bekçiler; README'ler + teknik-mimari + route-redirects.
- [ ] **Adım 3 (Fable, kabul):** betik; tam vitest; lint; build; e2e 6 spec; commit
  `feat(yerel): destek, destek oturumu ve platform duyurusu arayüzleri söküldü — ortak hata eşlemesi sadeleşti, okul askısı yüzeyi ve Ayarlar › Destek kalktı (Y3-2b)`.

> **Koşu kaydı Y3-2b (2026-11-13) — KAPANDI, tek koşu, kabul tur 0, devir 0; SIRA DEĞİŞTİ: web yarısı (Y3-2b) SQL yarısından (Y3-2a) ÖNCE koşuldu (Fable önerisi, kullanıcı onayı).**
> Gerekçe: SQL önce düşseydi üyeliksiz her kullanıcıda `get_my_support_session` / `get_my_suspended_orgs` çağrıları 404 dönerdi; web önce sökülünce SQL yarısı temiz
> web üstünde düşer. Kart taslak 2.1: iki yapımcı denetimi (`wf_c8eca668-47e` 4 yüksek → taslak 2; `wf_9bd525e7-248` yüksek 0 → taslak 2.1); kullanıcı onayı üç soru
> (AskUserQuestion): (1) kart + sıra + plan sapmaları [denetim kataloğu anahtarları, `etiketler.ts` etiketleri ve §7.1/§7.2c Y3-2a'ya (K-Y3-13); 5 test + bayat yorumlu
> 9 dosya + `e2e/helpers/totp.ts` kapsama; toast tekilleştirme mekanizması ve `askidaOkul` sözlüğü silinir; `AYAR_GRUP_TAVANI` 5 kalır (KARAR-017);
> `tests/platform-sabit-sql-paritesi` 2a'dan 2b'ye; `ayar-gruplari.ts`, `privacy/api.ts` + `messages.ts` okul askısı iddiası, `staff/api.ts`, `scripts/satir-olc.mjs`,
> `legal-*` testleri listeden düştü — değişiklik gerektirmiyordu]; (2) **Yardım kararı (a):** "Çözülmedi mi?" kartının yalnız yönetici dalı (`YARDIM_METIN.destek.yonetici` +
> `talepAc`) kalktı, veli Mesajlar bağlantısı ve personel yönergesi kaldı (personel cümlesinden "Yönetici gerekirse platform desteğine yazar." çıktı);
> (3) **KVKK kararı (a):** README TR/EN "Veri ihlali müdahalesi" satırından "destek oturumlarını kapat" adımı düştü, teknik-mimari §16 adımı KALDIRILDI notu aldı,
> `legal/incident.md` Adım 2 K-YW-53 gereği DEĞİŞMEDİ → **Y10 hukuki yeniden yazım kaydı** (ayrıca `features/legal/metinler.ts` "bir destek talebi açıldığında
> paylaşılan mesaj içeriği" cümlesi — K-Y3-10 / K-YW-53 — Y10).
> `wf_aa5d95e9-19a`: ilk deneme bölme Opus'unun API çağrısı `ENOTFOUND` (DNS) ile düştü → betik `yukseltildi` "Bölme ajanı sonuç döndürmedi" (depo dokunulmamıştı;
> `failures` alanı okundu) → aynı args ile `resumeFromRunId` → 4 ajan, 1 080 araç çağrısı, 85 dk, 2,32 M token; bölümleme A 92 / B 67 (kesişim 0), kapsam 159 =
> 118 değişen + 41 silinen (22 src + `packages/shared/src/support.ts` + `e2e/helpers/totp.ts` + 16 test + `e2e/destek-gecmis-aski.spec.ts`), yeni dosya 0; denetim
> **kabul tur 0**: kritik/yüksek 0, düşük 5 — Sonnet 2 (teknik-mimari §11.1 #18d "abonelik (Y2-5a'da `destek` grubu oldu) … 5 kart / 11 sayfa" bayat satır [C6 deseni
> ters-tırnaklı biçimi kaçırdı]; §5.3 E3 ve §10.2 "KALDIRILDI (Y3-1 ve Y3-2b, 2026-11-13)" işaretinde Y3-1 tarihi 2026-11-12 olmalı + E3'te "(Y3-2b)" eki yanlış
> yerde → **Y3-2a kartına**); Fable 3 (Sonnet-B C8 kanıt biçimi kusurları [`2>/dev/null`, eksik `echo "exit=$?"`, komut alanında olmayan ikinci komutun çıktısı —
> denetçi hepsini kırpmadan yeniden üretti, değerler doğru]; Sonnet-B'nin YASAK'a rağmen salt okuma `node -e` ara ölçümü [dosyaya etkisi yok];
> `packages/shared/src/baglanti.ts` `metniBaglantilara` son üretim tüketicisini (duyuru şeridi) yitirdi — yalnız kendi testi kullanıyor → **kullanıcı kararı Y3-2a
> onayında, K-Y3-14**). Opus bölme kararları (denetim onayladı): `notificationKeys.pendingRoot` + G37 yorumu silindi (tek tüketicisi silinen `destek-detay.tsx`);
> `toast` Object.assign sarmalayıcısı korundu, yalnız `{ error: tekilError }` düştü; `GirisSonrasiKapi` `org.status === 'loading'` beklemesi kaldı; `use-organization`
> "üyeliksiz ready" testi "hiçbir RPC çağrılmaz" iddiasıyla, `guards.test` `/no-organization` testine `mockedRpc` çağrılmadı iddiası; `eski-yol` alt rota testi sentetik
> çiftle, "destek grubu tek sayfalı" → "hesabim grubu tek sayfalı"; `docs/route-redirects.md` tablosuna eksik `/settings/academic-year` satırı + hub sıralamasına
> `egitim-yili`; §5.3 kapı muafiyet cümlesi, §9.4 şerit eylemleri, §9.7/§11.1 "bugün 54/45" → 52/43, §11.2 #29 `salt_okuma`, §9.7 zil satırı ve §4.3
> `get_my_suspended_orgs` "okurdu" düzeltmesi; §12.4 G102 REVİZYON (2026-10-03) tarihli kayıt olarak kaldı. Sayı düzeltmeleri: C1 ikinci desen tabanı 48 değil 45;
> `satir-atif` 1 261 → 1 220 (≥ 1 200).
> **Kabul (Fable):** kabul betiği `y3-2b-kabul-olc.sh` 57/57; silinen 41 dosya kart listesiyle birebir, kapsam dışı değişiklik 0, `w/mixed` satır sonu 0; `npm run lint` 0;
> `npx -y deno@2.9.6 check help-center` 0; `VITE_GOOGLE_GIRIS=1` build 0 (4 554 modül) + `check:bundle` ilk yükleme 258,74 KB / bütçe 296; tam vitest **464 dosya /
> 8 790 test** 0 hata (115 s); `supabase stop` + `start` (yardım kataloğu EF içeriği değişti); e2e **6 spec / 17 test PASS** (1,9 dk; `temel-akis`, `duyuru-analitik`,
> `iletisim`, `veliler`, `ayarlar-yonlendirme`, `yardim-merkezi`); `ui:dugme --tikla=0` 93 rota / 90 sekme / 3 799 kontrol (Y3-1: 94 / 93 / 3 857), `settings/destek` izi 0 (Y3-1 taramasında 18), sorun satırları Y3-1 özetiyle birebir — yeni sorun 0; **commit `44bdc4cb`**. Beklenen değerler karşılandı: e2e spec 29,
> Ayarlar 10 sayfa / 10 eski adres / 15 çift, `GRUP_SLUGLARI` 4 (`AYAR_GRUP_TAVANI` 5), `AYAR_DIZINI` 42, router `suspended(<` 18 / `suspendedIcerik(<` 69 / 87 /
> AppShell 54, `design-guard` taban 48, `kart-basligi` 57, `eski-yol` 15, `komut-kutusu` 10, yardım konusu 41 (menü sayacı 60 ≥ 60 tam sınırda), RequireStaff 52 /
> RequireNotAccounting 43, README `###` 8 = 8 ve `- [` 15 = 15, teknik-mimari KALDIRILDI (Y3-2b) 14 / tarihli Y3-2b notu 4 / §5.4 10 satır, §1/§19 hunk 0, `legal/` diff boş.
> **Y3-2a kartına (liste düzeltmeleri + bulgular):** planın 2a listesinden `tests/platform-sabit-sql-paritesi.test.ts` çıkar (burada silindi); girer:
> `tests/features/manage-lottery-sozlesme.test.ts`, `tests/ef-cors-guard.test.ts` `'manage-support'`, `tests/functions/rol-mantik.test.ts`, denetim üçlüsü
> (`packages/shared/src/audit-actions.ts` 12 anahtar, `features/audit/etiketler.ts` 12 etiket, `tests/shared/audit-actions.test.ts`,
> `tests/shared/audit-katalog-dokuman-paritesi.test.ts`) + §7.2c "Katalog:" bloğu; 2a kabul cümlesi "web destek yüzeyi hâlâ derlenir" tersine döndü (web önce söküldü;
> `destek-gecmis-aski` zaten silindi); SQL/EF belge anlatımları §4.3, §8.9 (`assistant-destek` + `support_session` satırları ve kapanış cümlesi), §7.1, §7.2o/p/t
> gövdeleri 2a; `e2e/global-teardown.ts` "platform.announcement_*" + `kurulum.ts` "destek_yazma_bekci" yorumları 2a; `features/notifications/api.ts` başlığı ("Y3-2a'ya
> dek iki destek sayacı") ve `features/legal/api.ts` yorumu ("SQL'deki destek / bakım bekçisi Y3-2a'ya dek") 2a'da bugünkü gerçeğe; `tests/features/legal-api.test.ts`
> `salt_okuma` geçirme örneği ve `tests/features/finance-api.test.ts` `deleteFinanceFile` `salt_okuma` EF kodu testi (EF kodu düşünce örnek kod değişir, iddia kalır) 2a;
> bayat "destek oturumu kapanışı / kesmesi" yorumları 6 dosyada (`lib/oto-taslak.ts`, `hooks/use-locations.tsx`, `features/auth/api.ts`, `features/lottery/taslak.ts`,
> `features/guardians/use-veliler.ts`, `features/finance/api.ts`) 2a (yalnız yorum); Y3-1 belge/yorum borcu: `tests/e2e-fikstur-deseni.test.ts` (silinen
> `platform-sistem-egilim.spec.ts` + bayat sayı) ve `e2e/disa-aktarim.spec.ts` (silinen `platform-export.spec.ts`) yorumları, teknik-mimari §10.2 "İmleçli liste hook'u"
> `features/platform-admin/use-imlecli-liste.ts` yolu (Y3-1'de ortak yere taşındı) ve §5.3 "Platform Yönetimi ayrı girişi (G44)" paragrafı 2a; `@shared/baglanti` kararı
> (K-Y3-14: 2a'da sil / Y3-7'ye bırak) 2a onay sorusunda. Y10 — `legal/incident.md` Adım 2 ve `features/legal/metinler.ts` destek talebi cümlesi.
> **Dersler (kart-yazim-olcumleri):** (1) Koşu `yukseltildi` dönerse ÖNCE `failures` okunur — ağ hatası plan kusuru değildir, depo temizse `resumeFromRunId` ile sürer.
> (2) C8'e "`ciktiOzeti` yalnız `komut` alanındaki komutun çıktısıdır; ek ölçüm ayrı kanıt satırıdır" cümlesi eklenir. (3) "`node` betik koşusu KOŞULMAZ" yasağı salt
> okuma `node -e` ölçümünü de kapsıyor — kart ya açıkça izin verir ya yasağı "depo betiği / `npm run`" olarak daraltır. (4) autocrlf altında `git ls-files --eol`
> `i/lf w/crlf` farkı kayma DEĞİLDİR; ölçüt `w/mixed` = 0. (5) Belge grep desenleri ters-tırnaklı biçimi de kapsar ("destek` grubu", "`destek` grubu"). (6) İki koşunun
> ortak KALDIRILDI işaretinde her koşunun kendi tarihi yazılır. (7) Builder check'in ölçemediği şey Sonnet raporundaki "kapsam dışı bulgular"dır — her koşu sonunda
> `raporlar[].notlar` okunur ve sonraki karta taşınır (bu koşuda 11 kalem).

### Koşu Y3-3: Halka açık sayfalar + ön kayıt modülü (İP-3.5; K-Y3-1, K-Y3-3)

**Files:**
- Modify: `features/kura-public/api.ts` (`takip` kalkar; `status`/`public` kalır) + `messages.ts` + `components/aday-listesi.tsx`
  (takip kodu — Opus ölçer), `features/lottery/components/aday-karti.tsx` (takip/erişim kodu satırı) + CSV `erisimKodu` üreticisi
  (`features/lottery/disa-aktarim.ts` — Opus ölçer) + `features/lottery/api.ts` + `messages.ts` + `sihirbaz-adimlari.tsx` (ön kayıt
  kuyruğu bağları), `routes/router.tsx` (`/kura/:kod/takip`, `/dogrula/:kod?`, `/on-kayit*`, `/lottery/prereg`, `settings/kayit/
  on-kayit`), `routes/auth/login.tsx` (`/on-kayit` bağlantıları) + `features/auth/messages.ts` (`onKayitMetni`), `features/data-
  export/{paketler,uret,tipler,messages,api}.ts` (ön kayıt bölümü), `features/audit/etiketler.ts`, `features/notifications/
  satir-katalogu.ts`, `features/settings/ayar-rotalari.ts` + `ayar-dizini.ts` + `ayar-gruplari.ts` + `messages.ts` (10 → 9),
  `components/layout/sekme-katalogu.ts` + `messages.ts`, `supabase/functions/lottery-verify/index.ts` + `sozlesme.ts` (`takip` +
  `verify` dalları), `supabase/config.toml` (`[functions.health]`, `[functions.public-prereg]`), `help-center/icerik/konular-
  yonetici.ts` (ön kayıt 2 konu) + `tests/functions/yardim-icerik`, pgTAP: `99_g41_public` (takip), `72_g26` / `80_g30` / `117_g69`
  / `119`? (Opus: `retention_policies` `'on_kayit_basvurusu'` satırı, sayaç jsonb, veri paketi), `95_g40` (`prereg_submissions`),
  e2e `kura-kabul` (takip adımı), `veri-disa-aktarma` (`onKayitEkle`, `pii.viewed.prereg`), `giris-mobil` (ön kayıt bağlantısı),
  `ayarlar-yonlendirme` (`/settings/prereg` çifti), `helpers/kurulum.ts` (`onKayitEkle`), `scripts/ui-tarama.mjs` + `satir-olc.mjs`
  + `buton-tarama.mjs` (`/on-kayit`, `/lottery/prereg`, `/settings/kayit/on-kayit`), `tests/ef-cors-guard` (23 → 21),
  `ef-supabase-js-surum-paritesi`, `inter-font-bekcisi`, `appshell-lazy-guard`, `h1-parite-guard`, `ayar-rotalari-bekci`,
  `ayar-gruplari.test` (10 → 9), `README.md`, `README.en.md`, `docs/route-redirects.md`, `teknik-mimari.md` (§7.2y, §11.1
  #26/#28a/#28a-ii, §11.2 #28a/#28a-ii, §8.8 `health`; §7.2n ön kayıt Y3 notu)
- Create: `supabase/migrations/20261112160000_y3_halka_acik_on_kayit.sql`
- Delete: `routes/kura-takip.tsx`, `routes/dogrula.tsx`, `packages/shared/src/lottery-commitment.ts` (+ test), `features/lottery/
  verify-api.ts`, `routes/on-kayit/**`, `features/prereg/**`, `routes/lottery/prereg.tsx`, `features/lottery/components/on-kayit-
  kuyrugu*.tsx`, `routes/settings/kayit/on-kayit.tsx`, `supabase/functions/public-prereg/**`, `supabase/functions/health/**`,
  `packages/shared/src/prereg.ts` (8 tüketici), vitest (`prereg-*`, `on-kayit-*`, `lottery-prereg`, `kura-takip`, `routes/dogrula`
  — `features/children/import/dogrula.test.ts` KALIR, `lottery-verify-sozlesme` takip kısmı, `prereg-public-guard`, `shared/prereg`),
  pgTAP `84_g30_on_kayit`
- `features/kura-public/dogrulama.ts` ve `routes/kura.tsx` DOKUNULMAZ (K-Y3-1)

**Interfaces (migration sırası):** `org_default_prereg_retention` tetikleyicisi → `create_default_prereg_retention()`; `lottery_
public_takip` + `log_prereg_health_view` + 7 `prereg` işlevi; `purge-prereg-submissions` cron; `retention_policies` `'on_kayit_
basvurusu'` satırları + `save_retention_policy` izin listesi (CHECK kalır); tablolar `prereg_settings`, `prereg_submissions`
(politikalarıyla; 82 → 80); `export_organization_pii` (ön kayıt bölümü), `get_pending_counts` (`on_kayit`), `log_pii_view`
(`prereg_submission` dalı) katalogdan yeniden; `audit_log` ön kayıt anahtarları katalogdan (`AUDIT_ACTIONS`); `lottery_public_
payload/status` yeniden kurulmaz. Kabul: tarama v3 `prereg` = 0, `lottery_public` = 2; BASE TABLE 80; cron 7; `test db` PASS;
`deno check` tüm programlar (`lottery-verify` takipsiz); `/kura/:kod` sayfası `kura-kabul` ile açılır; e2e `kura-kabul`,
`temel-akis`, `veri-disa-aktarma`, `giris-mobil`, `ayarlar-yonlendirme` (düzenlenmiş) PASS; vitest; Ayarlar 9; CLAUDE.md damga
`20261112160000`.

- [ ] **Adım 0 (Fable):** taban; `rm` listesi; `applications` tablosu "Başvuru Ekle" akışının varlığı kartta (K-Y3-3).
- [ ] **Adım 1 (Sonnet-A):** migration + pgTAP + `test db`; `lottery-verify` dalları + config.toml + `deno check`.
- [ ] **Adım 2 (Sonnet-B):** router/kura-public/lottery/data-export/ayar sözleşmesi/sözlükler/e2e/betikler/bekçiler; README'ler +
  teknik-mimari + route-redirects.
- [ ] **Adım 3 (Fable, kabul):** betik; tam vitest; lint; build; `db reset` + `test db`; `stop` + `start`; e2e 5 spec; CLAUDE.md
  damga; commit `feat(yerel): halka açık kura takip/doğrulama ve ön kayıt modülü söküldü — public-prereg + health EF, 2 tablo, 10 işlev, cron; /kura/:kod töreni Y7'ye dek kalır (Y3-3)`.

> **Koşu kaydı Y3-3 (2026-11-14) — KAPANDI, tek koşu, ret tur 0 → kabul tur 1, devir 3; commit `245fd1be` (138 yol: 106 değişen + 30 silinen + 1 migration + CLAUDE.md damga; +969 −9365).**
> Kart TASLAK 1 (kapsam 124) → yapımcı denetimi `wf_0b544c7f-d42` (Opus ‖ Sonnet-A ‖ Sonnet-B; 3 ajan, 581 araç, 33 dk; Opus 5 yüksek + A 8 + B 6: `99_g41`
> takip iddiası 34 → 41 [harf ekli #127b–#127g, #131b], `117_g69` #4, `72_g26` 7 sayım değeri, 6 kapsam dışı test kırılır [`yardim-icerik` 60 → 58, `design-guard`
> 48 → 47, `eski-yol` 9/15 → 8/14, `komut-kutusu-mantik` 10 → 9, `print-alanlari` + `lottery-applications` ABCD1234], C5 `/dogrula\b` ad benzerliği) → TASLAK 2
> (Fable kararları F15–F24; kapsam 134; kabul 10 / yasak 6) → ikinci doğrulama `wf_573885cc-87b` (Opus işlenme/çelişki ‖ Sonnet ölçülebilirlik; Opus 1 yüksek
> [C5 web grep'i A'nın `audit-actions.ts` / `etiketler.ts` / 7 EF-eşlik testini ölçüyordu → grep'ler sahibine göre bölündü, C5b] + 2 orta + 7 düşük; Sonnet 1 orta
> + 8 düşük → TASLAK 2.1) → kullanıcı onayı iki soru (AskUserQuestion, 2026-11-14): (1) kart + F1–F24; (2) **F16 "Yalnız sözcük düşsün"**: `adayKarti.dogrulaNotu`
> "ve adınızla", `adayKarti.kopyala` "Kodu" sözcükleri çıkar, yeni arayüz metni yok. Koşu tarihi 14 Kasım: KALDIRILDI işaretleri ve Y3-3 notları `2026-11-14`.
> `wf_c4fdedb8-9c7` (HEAD c033ae71 temiz; args 94 990 kr): 7 ajan (böl → A ‖ B → denetim → düzeltme A ‖ B → denetim), 1 406 araç çağrısı, 134 dk, 3,49 M token.
> Opus bölümleme planın önerisini korudu: **A 33 / B 101** (kesişim 0, birleşim = kapsam 134; gerekçe: A'nın `db reset` / `test db` / deno beklemeleri belge işiyle
> dolar; F21 denetim üçlüsü + §7.2c A'da; B'nin testleri A'nın modüllerini içe aktarmıyor). Bölme notları — SAYI DÜZELTMELERİ: A dökümünde "EF 7" → 9 dosya
> (toplam 33 doğru), B "26 test" → 25 (toplam 101 doğru), C7 silinen 30 = A 3 + B 27, yalnız-yorum 25 = A 3 + B 22, `beacon.test` başlığı 319, Belgeler 5142 kararı
> A'ya; EKSİK BEKÇİ: CLAUDE.md damga satırı (Fable, C9); `purge-prereg-submissions` için `cron.job` pgTAP iddiası yok (84_g30 yalnız işlevi çağırıyordu — migration
> sigortası + C1 psql kilitler); KAPSAM DIŞI ETKİ TARAMASI (tabanlar: `abonelik-kalinti-bekcisi` web src 658 → 647 ≥ 600, tests 464 → 450 ≥ 400, shared 58 → 56 ≥ 40,
> functions 60 → 58 ≥ 40, pgTAP 124 → 123 ≥ 100; `h1-parite` rota 125 → 119 ≥ 60; `seed.sql` prereg içermiyor) — bu tarama `satir-atif-bekcisi`'nin kör tarama
> sigortasını (`≥ 1200` dosya) KAÇIRDI (aşağıda); karta eklenen ölçülmüş maddeler (A: `yardim-icerik` 120 / 172 / 232 yorumları, 95 grup dökümü, `audit-actions.test`
> tarihçe istisnası paragrafı, §7.2c notunun Katalog bloğundan SONRA konması, migration metninde `insert into audit_log` dizgesi yasağı, config.toml boş ayraç satırı,
> C2 taban ölçümünün `db reset` ÖNCESİ yapılması; B: `komut-kutusu-mantik` 358–359, `kart-basligi-paritesi` 44 glob + `dogrula.tsx` varlık iddiası, `h1-parite`
> kura.tsx istisna yorumu, `appshell-lazy-guard` zorunlu dize `suspended(<KuraPage />)`, sidebar negatif rozet iddiası findBy sonrası, `lottery/messages` 950 + hatalar
> bloğu yorumları, `auth/messages` 167 / 185, `notifications/api` "owner/admin 8", `ayarlar-yonlendirme` 4, `eski-yol` dosya başı).
> **Denetim tur 0 (Opus; `db reset` + `test db`, tam vitest, typecheck, lint, deno 21 bağımsız yeniden üretildi) RET — 1 yüksek:** `apps/web/tests/
> satir-atif-bekcisi.test.ts` kör tarama sigortası `it('en az 1200 .ts / .tsx dosyası taranıyor')` → ölçülen **1190** (13 src + 14 test = 27 .ts/.tsx silindi; HEAD
> 1217); tam vitest 1 failed / 447; A'nın C1 ve B'nin C5 vitest komutları exit 1 — iki Sonnet de dosyayı `engeller`e yazdı (atanmamış dosyaya dokunulmadı) → B'ye
> DEVİR. Düşük Sonnet bulguları: (A) teknik-mimari §11.2 #26 "Aday Kartı aksiyonu (kimlik+erişim kodu yazdırma)" cümlesi + §8.9 "10 EF / 18 site" sayımı; (B)
> `e2e/helpers/kurulum.ts` `varsayilanDonem` başlık yorumu silinen `dogrula.tsx`i emsal gösteriyordu; (A, devir) `98_g41_akis_b.sql` #143; (B, devir)
> `komut-kutusu.test.tsx` "beş sayfa satırı" yorumu. Fable bulguları: `adim-patikasi.test.tsx` C5 ↔ C7 çelişkisi (orta), C8 kanıt biçimi (düşük), CLAUDE.md damga
> (düşük). **Tur 1 KABUL:** 5 bulgu giderildi, tur 0 sonrası yalnız bu 5 dosya değişti (`find -newer`); yeniden koşulanlar: `test db` Files=123 / Tests=5619 PASS,
> typecheck 0, lint 0, deno 21/21, katalog 221 / 80 / 80 / 230 / 7 + 4 md5 + CHECK + 4 nitelik satırı tabanla aynı, iki `gecersiz_girdi` kanıtı, tam vitest 448 /
> 8 555, kabul betiği kopyası 158 PASS / 2 FAIL (iki FAIL Fable kararı kalemleri — aşağıda), atanmamış değişen dosya 0 (137 = 33 + 101 + 3 devir).
> **Devirler (kartDisiYonlendirilen, düzeltme turu 1; kullanıcıya raporlandı):** (1) `supabase/tests/database/98_g41_akis_b.sql` → **Sonnet-A** (düşük): #143
> "name_commitment SABIT vektor" açıklama dizesi ve üstündeki yorum bloğu silinen `tests/shared/lottery-commitment.test.ts`i "TS ikizi" olarak anıyordu → yalnız
> yorum + açıklama bugünkü gerçeğe (SQL, hex `849886a7…98c4`, `plan(143)`, kuyruk numarası aynı; dosya adı tümüyle çıkarıldı). (2) `apps/web/tests/
> satir-atif-bekcisi.test.ts` → **Sonnet-B** (yüksek): eşik 1200 → **1190** (ölçülen; üç bağımsız ölçüm), `it(` başlığı aynı sayıya, üç satır gerekçe yorumu
> ("Y3-3" ve "ön kayıt" aynı satırda — C5 test grep'i satır bazlı `grep -v "Y3-3"`); sigorta gevşetilmedi, taban değeri yenilendi. (3) `apps/web/tests/components/
> komut-kutusu.test.tsx` → **Sonnet-B** (düşük): 'kur' sorgusu yorumu "beş" → "dört" sayfa satırı (Kayıt ve Kura menü öğesi + Kura / Sonuçlar / Şube dağıtımı sekme
> hedefleri; Başvurular menü öğesiyle aynı adres, tekilleşir; Ön kayıt sekmesi düştü) — yalnız yorum.
> **Fable kararları (koşu sonrası, 2026-11-14): (F25)** `apps/web/tests/ui/adim-patikasi.test.tsx` kartta "yalnız yorum" (C7, kod satırı farkı 0) sayılmıştı, ama
> 4 test girdisi `ariaLabel="Ön kayıt adımları"` taşıyordu ve C5 test grep'i (hedef 0) bu satırları yakalıyordu — iki ölçüt birlikte sağlanamazdı. Sonnet-B C5'i
> seçti: etiket **"Sihirbaz adımları"** (4 kod satırı; işlevsel etki yok, etiket hiçbir iddiada adla aranmıyor; tam vitest yeşil). Karar: B'nin seçimi KABUL —
> kabul betiğinde dosya yalnız-yorum listesinden çıktı (24), ayrı ölçüldü (kod farkı TAM 8 ve hepsi ariaLabel; silinen 4 "Ön kayıt adımları" / eklenen 4
> "Sihirbaz adımları"; Y3-3 işaretsiz "Ön kayıt" izi 0). **(F26)** "Kapsam dışı değişen yol 0" ölçütü Devir kuralıyla (kullanıcı kararı 2026-09-30) çelişir —
> kabul betiği üç devir yolunu izinli sayar ve üçünün gerçekten değiştiğini ayrıca ölçer (3; kod satırı farkı 98 → 2 [açıklama dizesi], komut-kutusu 0, satir-atif
> 4; eşik 1190 + başlık + gerekçe 1/1/1; eski 1200 izi 0; 98 `plan(143)` + hex aynı, `lottery-commitment` anması 0). Düzeltmeler sonrası **169 PASS / 0 FAIL**
> (öncesi 158 / 2). C8 kanıt biçimi (`; echo "exit=$?"` eksik, `2>/dev/null` / `| head`, yer tutuculu komut alanı, B'nin 'kur' = 4 ölçümünü scratchpad'de geçici
> vitest dosyasıyla üretmesi) üçüncü koşuda da tam karşılanmadı; denetçi her değeri yeniden üretti, değerler doğru — kart yasağı korunur, bulgu düşük kalır.
> **Sonnet kararları (denetim onayladı):** A — `99_g41`: H2 başvurusu, `t99_entry_p2/r1/d1` ve B5 expire/restore bloğu iddiasız kaldığı için düştü; H1 KALDI
> (LV2 entries/results = 4, #71 / #72 havuz_disi dışlamasını sayıyor); README mermaid düğümü nötr metin (TR "yönetim girişi ve inceleme", EN "entry and review by
> management"); §8.9 oran tablosu üç satır + iki paragraf KALDIRILDI işaretiyle (özete iniş Y3-6); §7.2n notu mevcut Y2 notunun ÖNÜNE; `117_g69` G69-F-1 başlık
> paragrafı bugünkü gerçeğe; §8.9 sayım ölçütü açıkça yazıldı ("8 EF" = `index.ts`inde `retryAfterSec` geçen dosyalar [help-center `cok_hizli` dahil], "13 site" =
> `hiz_siniri` gövdeli `json(429, …)` çağrıları; HEAD'de 10 / 18 — eski sayılar Y3-3 notunda); Aday Kartı cümlesi bugünkü içerik (kimlik + aday no + kura
> bağlantısı; erişim kodu veritabanında üretilmeye devam eder); `lottery-verify/index.ts` son satırdaki G27 "handleRequest'in İÇİ HİÇ DEĞİŞMEDİ" cümlesi çıkarıldı.
> B — düşen iddiaların yerine aynı amaçlı ölçülmüş iddia (sigorta boş bırakılmadı): `data-export-uret` 3 ön kayıt testi → Veliler sayfasında "pii.guardians boş →
> TCKN başlığı var, hücre null"; `kart-basligi-paritesi` `dogrula.tsx` varlık iddiası → `/lottery/results.tsx`; `print-alanlari` ABCD1234 → aday no '5';
> `lottery-applications` `findByText('12')` (yarış riski kapatıldı); `sidebar.test` "rakam rozeti yok" negatifi findBy beklemelerinden SONRA; `login.test` `/on-kayit`
> bağlantı testi düştü, "Kura Tutanağı Doğrula" yok-testi KALDI (başlık / yorum bugünkü gerçeğe); kartta sayılmayan ama aynı kapsamdaki ek düzeltmeler: `nav-items.ts`
> "13 öğe" → 12, `settings-shell.test` sahte rota `/settings/kayit/on-kayit` → `/settings/kayit/evrak`, `sayfa-aciklama-uzunlugu` D2 sayıları (8 → 7, 31 → 30),
> `ayar-dizini` 6c → 6b numaralaması; `veri-disa-aktarma` e2e'ye yeni `drivers` iddiası EKLENMEDİ (çalıştırılamayan e2e'ye yeni iddia riski); `kurulum.ts` yorumu
> silinen dosyayı anmadan yeniden yazıldı; tam vitest düzeltme turunda koşulmadı (kural: yalnız hedefli) — C9 Fable kapısı.
> **Kapılar (Fable):** kabul betiği `y3-3-kabul-olc.sh c033ae71` → 158 PASS / 2 FAIL (ikisi Fable kararı kalemi) → F25 / F26 sonrası **169 PASS / 0 FAIL**; tarama
> v3 beklenen tabloyla birebir (`prereg` 0 / 0 / 0 / 0; `lottery_public` 2; `lottery_public_takip` 0; `request_ip` 5 = 4 çağıran + kendisi; `eposta_dogrulanmis` 7;
> işlev 221; BASE TABLE 80; `mfa_aal2_kapisi` 80; cron 7; kova 8; EF 21; politika public 230 / storage 13 / realtime 0); `db reset` (migration uygulandı, exit 0) +
> `test db` **Files=123, Tests=5619, PASS** (plan toplamı 5 619; `# Failed test` 0, `Bad plan` 0); tam vitest **448 dosya / 8 555 test** (104 s); lint 0;
> `VITE_GOOGLE_GIRIS=1` build 0 (4 542 modül) + bundle **258,19 KB** (bütçe 296; Y3-2a 258,74); deno 21/21; `supabase stop` + `start` (edge_runtime Up); e2e
> `kura-kabul` + `temel-akis` + `veri-disa-aktarma` + `giris-mobil` + `ayarlar-yonlendirme` **5 spec / 7 test PASS** (35,2 s; preview 4173); `ui:dugme --tikla=0`
> **91 rota / 90 sekme / 3 618 kontrol** (Y3-2b 93 / 90 / 3 799; düşen 2 yönetici rotası `/lottery/prereg` + `/settings/kayit/on-kayit`; özetin sorun bölümleri Y3-2b ile birebir — kvkk sayfası yükleme sezgisi 1, duyuru şablonu sekmeleri 6 + "Hatalı & İptal" 1, veli Taleplerim ölü `summary` 1, `/lottery/applications` ayrıntı bağlantısı bulunamadı [Y3-1 taramasından beri aynı]; yeni sorun 0; prereg / on-kayit / takip / dogrula izi 0; bilgi bölümü "Devre dışı kontroller" 29 → 23 fikstür kaynaklı: `db reset` sonrası taranan ilk çocuk kaydı `e7ae12bf…` → `a94954fd…` ve veli mesaj kutusu "Gönder" durumu — Y3-3 çocuk / mesaj kodu değiştirmedi); CLAUDE.md damga `20261112160000` (G91 / G110 maddeleri değişmedi — `admin_*` ve `eposta_dogrulanmis` bu koşuda dokunulmadı).
> **Kapsam dışı / ön-mevcut bulgular (bu koşunun gerilemesi değil; Y3-7 süpürmesi):** `95_g40_grant_paritesi.sql` başlık yorumu "assert #10 sabit 7-tablo listesidir"
> HEAD'de de bayattı (liste şimdi 8); `LOTTERY_METIN.cekim.sonucOzeti.dogrulamaLinki` HEAD'de de tüketicisiz (`draw.tsx` yalnız `cekim.kilit.dogrulamaLinki`);
> `LOTTERY_METIN.hatalar` `kod_bulunamadi` / `hiz_siniri` / `hizSiniriBaslik` asıl tüketicisini yitirmiş olabilir (kartta KORUNAN — Y3-7 ölçer);
> `EntryCardRow.accessCode` + `fetchEntryCards` arayüzde tüketicisiz (F7 gereği kalır; Y5 kalıntı listesi); `routes/kura.tsx` iki yorum satırı silinen `dogrula.tsx`i
> "kabuk kalıbı AYNEN" diye anıyor (K-Y3-1 dokunulmaz); teknik-mimari G93-B tipografi notundaki "takip no / erişim kodu (kura, kura-public, mfa, on-kayit)" genel
> anması bilinçli kaldı (C6 dışı); `data-export/paketler.ts` `KVKK_RETENTION_POLICIES` sayfasındaki "yalnız ayrilan_cocuk — kapalı tek değer" yorumu `islem_kaydi`
> ekleneli beri bayat (Y3-3'ten bağımsız).
> **Devirler:** **Y4 açık maddesi:** tasarım §5 "boş form yazdır + Excel içe aktarma" karşılığı ve "Başvuru Ekle"nin ön kayıttaki beyan / sağlık / öncelik alanlarını
> karşılaması (K-Y3-3). Y3-4a: `mfa_aal2_kapisi` başlangıç 80; adı sabitleyen pgTAP listesinden `84_g30` düştü. Y3-4b: `turnstile-widget.tsx` tüketicileri yalnız
> giriş / kayıt / şifre sıfırlama; `TURNSTILE_SECRET` EF env'i tüketicisiz. Y3-5: `_shared/sentry.ts` "health.ts'teki DB_CHECK_TIMEOUT_MS/checkDb İLE AYNI kalıp"
> yorumu. Y3-6: `_shared/rate-limit.ts` 14 / 42 / 82 / 101 yorumları (14 satır numaralı atıf, `kalanSaniye` tüketicisi kalmadı), `config.toml`
> `[functions.lottery-verify]` yorumu ("/dogrula/:kod", "lottery_verify:{ip} 30/dk"), `rate_limits` `lottery_takip_*` / `lottery_verify:` anahtarları, §8.9 oran
> tablosunun ≤ 15 satırlık özete inmesi. Y3-7: katalog yorumları (`lottery_public_payload` "status/takip ucu", `lottery_lock` "tracking_code kalıbı",
> `save_organization_settings` "save_prereg_settings", `upgrade_legal_texts_v2` "prereg health_illnesses", `get_retention_summary` "Eşik ifadesi"), `_shared/cors.ts`
> "(Aşama 1, yalnız `health`)", `docs/runbooks/restore.md` (`health` duman testi, `PREREG_MODE`, `TURNSTILE_SECRET`, `DEPLOY_SHA`), `kanit-karti.tsx` + `tests/routes/
> kura.test.tsx` + `routes/kura.tsx` bayat `dogrula.tsx` yorumları, bekçi izin listelerinde `lottery-verify` için `lottery_public_takip` / `prereg_submission` /
> `public-prereg` sözcükleri, yukarıdaki ön-mevcut liste. Y8: `.github/workflows/saas-e2e.yml` "public-prereg'in PREREG_MODE" yorumu. Y10: `legal/README.md`
> "ön kayıt sihirbazı" (K-YW-53). Y5: `access_code` üretimi (`lottery_lock` / `get_entry_card` / `lottery_entry_secrets`) ve `retention_policies` CHECK'teki
> `'on_kayit_basvurusu'` değeri.
> **Dersler:** (1) Dosya SAYISI eşikli bekçiler (kör tarama sigortası `≥ 1200`) dosya silen koşuda EKSİK BEKÇİ'dir: kart yazılırken `tests/` altında
> `toBeGreaterThanOrEqual(` eşikleri taranır ve silinen dosya sayısıyla simüle edilir — bölme notunun "kapsam dışı etki taraması" yalnız içerik tabanlarını ölçtü,
> sayım eşiğini kaçırdı; iki Sonnet de dosyayı `engeller`e yazdı, tur 0 ret bu yüzden. (2) "Yalnız yorum" listesine alınan her dosya C5 grep'iyle ÖNCEDEN taranır;
> kod satırında isabet varsa dosya yalnız-yorum değildir (adim-patikasi ariaLabel). (3) Devir kuralı ile "kapsam dışı değişen yol 0" ölçütü yapısal olarak çelişir —
> kabul betiği devir izin listesi alır ve izinli yolların gerçekten değiştiğini ölçer (F26 kalıbı; Y3-4a kartına yazılır). (4) Yama betiğinde `s.includes(yeni)`
> idempotency kontrolü, yeni metin eskinin alt dizesiyse yanlış "zaten var" der (adim-patikasi listeden çıkmadı, ikinci koşuda fark edildi) — yalnız eşleşme kilidi
> kullanılır (Fable aracı dersi). (5) e2e spec ≠ test: 5 spec = 7 test ("Running 7 tests"). (6) Bölümleme planın önerisiyle aynı kaldı; A'nın db / deno beklemeleri
> belge işiyle dolduruldu — Y3-2a'daki yeniden bölme gerekçesinin karşılığı, bu koşuda bölme değişmedi.

### Koşu Y3-4a: Kimlik — SQL, manage-mfa, pgTAP (İP-3.4, yarım a)

**Files:**
- Modify: pgTAP `mfa_aal2_kapisi` adını sabitleyen okul dosyaları (politika-varlık/envanter iddiaları silinir; 96_g41_sema_a/b,
  74_g26, 131_g89, 81_g30, 72_g26, 57_vasi_veli, 136_g99, 60_bulletins, 106_g57, 83_g30, 132_g89, 115_g67, 114_g67 … — Opus 22
  dosyayı adıyla listeler), satır içi kapı NEGATİF iddiaları → POZİTİF (105_g57, 106_g57, 117_g69, 140_g108, 98_g41_akis_a),
  `95_g40` (`mfa_recovery_codes`), `141_g110` (kalan A–D + F silinir — dosya düşer), `43_role_can`? (hayır — `assistant.use` Y3-5),
  `tests/ef-cors-guard` (21 → 20), `ef-supabase-js-surum-paritesi`, `inter-font-bekcisi`, `supabase/config.toml` `[functions.manage-mfa]`
- Create: `supabase/migrations/20261112170000_y3_kimlik_mfa_eposta.sql`
- Delete: `supabase/functions/manage-mfa/**`, `supabase/functions/_shared/jwt-aal.ts`, pgTAP `65_mfa_sema`, `66_mfa_aal_politika`,
  `67_mfa_rpc`, `141_g110_eposta_dogrulama_kapisi`, `apps/web/tests/pgtap-fikstur-eposta-bekcisi.test.ts`

**Interfaces:** Migration: 80 `mfa_aal2_kapisi` politikası döngüyle (sayım kilidi koşu başında ölçülür; sigorta kalan 0);
`mfa_dogrulanmis_faktor_var()` → `select false` (imza/ACL/DEFINER aynı; yorum "Y5 kalıntısı"); `mfa_recovery_codes` tablosu
(80 → 79), `consume_mfa_recovery_code`, `replace_mfa_recovery_codes`, `mfa_oturumlarim` düşer; `eposta_dogrulanmis()` koşulu 6
üyelik yardımcısından katalogdan yeniden kurulumla kalkar (G43 K1 süzgeci AYNEN), işlev düşer; `AUDIT_ACTIONS` `security.
password_reset_requested`, `member.2fa_recovery_used` (TS; Y3-4b). Kabul: tarama v3 `mfa_aal2_kapisi` politika 0; `aal2` = 7;
`mfa_` = 8; `mfa_gerekli` = 2; `eposta_dogrulanmis` = 0; `mfa_recovery_codes` = 0; BASE TABLE 79; `test db` PASS; pozitif pgTAP
(altı satır içi kapılı işlev owner'la başarılı — Review Focus 3); `deno check` tüm programlar; `grep -c mfa_aal2_kapisi supabase/
tests/database/*.sql` yalnız yorum/tarihçe; CLAUDE.md damga `20261112170000`.

- [ ] **Adım 0 (Fable):** taban; 80 politika kilidi; 22 dosya listesi; 6 işlev kapı yönü kartta.
- [ ] **Adım 1 (Sonnet-A):** migration + pgTAP; `test db` PASS.
- [ ] **Adım 2 (Sonnet-B):** `manage-mfa` + `jwt-aal` silme, config.toml, bekçiler, `deno check`.
- [ ] **Adım 3 (Fable, kabul):** betik; tam vitest (web MFA yüzeyi hâlâ derlenir); lint; build; `db reset` + `test db`; `stop` +
  `start`; e2e `temel-akis` (eski sürüm, `/register` hâlâ var) + `davet-giris`; commit
  `feat(yerel): MFA politika katmanı ve e-posta doğrulama kapısı söküldü — 80 mfa_aal2_kapisi politikası, mfa_dogrulanmis_faktor_var sabit false (Y5 kalıntısı), mfa_recovery_codes, G110 koşulu, manage-mfa EF (Y3-4a)`.

> **Koşu kaydı Y3-4a (2026-11-14) — KAPANDI, tek koşu, kabul tur 0, devir 0; commit `b9fbe2af` (43 yol: 35 değişen [34 kapsam yolu + CLAUDE.md] + 7 silinen + 1 migration; +788 −1752).**
> Kart TASLAK 1 (kapsam 42; Fable kararları F1–F9) → yapımcı denetimi `wf_31e5754d-ef4` (Opus yapımcı ‖ Sonnet-A tutarlılık ‖ Sonnet-B eksiklik; 3 ajan,
> 419 araç, 33 dk, 1,58 M token; yüksek 0 / orta 8 / düşük 19: **F1 ölçümü YANLIŞTI** — `KatlanirBolum` kapalıyken de içeriğini çizer, `/settings/hesabim` her
> açılışta `rpc('mfa_oturumlarim')` çağırır ve faktörlü hesap `manage-mfa` `verify` olmadan web'e giremez; GoTrue'nun aynı adlı `auth.mfa_recovery_codes` tablosu
> [sigorta şema nitelikli olmalı]; `export_organization_pii` için faktörlü aal1 pozitifi yoktu; kabul betiği karttan katıydı; CRLF listesi eksikti [kapsamda 12
> CRLF yol]; e2e kümesi Review Focus 1 ↔ Adım 3 uyuşmuyordu) → TASLAK 2 (F1–F11; kabul 9 / yasak 7) → ikinci doğrulama `wf_c3e17e84-a40` (Opus işlenme / çelişki ‖
> Sonnet ölçülebilirlik; 250 araç, 35 dk, 1,12 M token; ikisi de "koşulabilir", yüksek 0; orta 3 [kabul betiğinin §4.3 kontrolü iki dizgeyi AYNI fiziksel satırda
> arıyordu — sarılı paragrafta sahte kırmızı; Review Focus 1'in "başka okul 0 satır" negatifi 123'ün yeni bölümünde yoktu], düşük 17) → TASLAK 2.1 (123 E1 tam küme
> eşitliği + E2 tek iddiada iki okul — iddia sayısı değişmedi; `KALDIRILDI (Y3-4a, 2026-11-14)` altı yerde ayrı ayrı; C6 süzgeci yalnız "Y3-4a" + Y2-4 muafiyeti;
> §8.3 "MFA (TOTP)" satırının DB politikası cümlesi bu koşuya alındı; F5 / F10 doğru anlatım) → kullanıcı onayı iki soru (AskUserQuestion, 2026-11-14): (1) kart +
> **ALTI plan sapması** — (a) iki denetim anahtarı Y3-4b yerine bu koşuda (F3, K-Y3-13); (b) 141 Bölüm H'nin yaşayan 12 iddiası 123'e + 8 yeni pozitif (F4);
> (c) plan kabulündeki "altı satır içi kapılı işlev owner'la başarılı" lafzı yerine 4 başarılı çağrı + 2 "kapıdan sonraki ilk kapıya ulaşır", çağıranlardan ikisi
> owner değil (F5 / F10); (d) `supabase/config.toml` kapsam dışı — `[functions.manage-mfa]` bloğu yok (F2); (e) §8.3 MFA satırının DB cümlesi (F9); (f) CLAUDE.md
> G110 "koşulu koru" ve G40 "revoke üçlüsü" maddeleri bu migration'a uygulanmaz; (2) **sıra: "Önce sunucu"** (plan sırası; ara pencere bildirildi ve kabul edildi).
> `wf_466030f1-563` (HEAD b0909055 temiz; args 84 895 bayt — `plan` satırı Read sınırını [25 000 token] aştı, JSON-kaçışlı üç parça hâlinde okundu, çağrıdan sonra
> oturum dökümündeki girdi dosyayla alan alan karşılaştırıldı: birebir): 4 ajan (böl → A ‖ B → denetim), 608 araç çağrısı, 69 dk, 1,64 M token. Opus bölümleme
> planın önerisini korudu: **A 28 / B 14** (kesişim 0, birleşim = kapsam 42). Bölme notları — SAYI DOĞRULAMASI: plan sayıları DOĞRU, düzeltme yok (ilk kez; pgTAP
> benzetimi sayesinde); EKSİK BEKÇİ: CLAUDE.md damga + G110 / G91 (Fable, C9); PLAN BOŞLUĞU: teknik-mimari §4.6'da ikinci sayım ifadesi "(11 fonksiyonun DOĞRUDAN
> EXECUTE'u kilitlidir)" — C6 yalnız "11 fonksiyonda"yı ölçüyordu; B kartına eklendi ("10 fonksiyonun", kart içi grep); ORTAM: bu makinede Git Bash grep / sed / cat
> CRLF dosyada CR'yi göstermez — satır sonu kanıtı yalnız `git ls-files --eol`.
> **Denetim tur 0 (Opus; `db reset` + `test db`, tam vitest, typecheck, lint, deno 20 bağımsız yeniden üretildi) KABUL** — kritik / yüksek / orta 0; düşük 6: iki
> Sonnet raporunda C8 kanıt biçimi sapması (Read ile okunan içerik özete girmiş, `tail` / `cut` kırpması, çok satırlı `node -e`; değerlerin hepsi yeniden üretildi —
> dördüncü koşuda da tam karşılanmadı, kart yasağı korunur); iki vitest yorumunda düşen ad ile "Y3-4a" ayrı fiziksel satırda (`ef-supabase-js-surum-paritesi.test.ts`
> başlık yorumu — `_shared/jwt-aal.ts`; `satir-atif-bekcisi.test.ts` kör tarama gerekçesi — `pgtap-fikstur-eposta-bekcisi`; kural bölme Opus'unun B kartına yazdığı
> "ORTAK arayüz"dü, kartın C4 grep'i yalnız `supabase/functions`'ı ölçer — Y3-7 süpürmesi); iki Fable hatırlatması (CLAUDE.md; dağıtım betiğinin BEKÇİ SAHİPLİĞİ
> satırı). `engeller` iki raporda da boş; **devir yok** (`kartDisiYonlendirilen` boş); `fableBulgulari` 2 (ikisi de C9 / Adım 3 işi, aşağıda kapandı).
> **Sonnet kararları (denetim onayladı):** A — literal silme desenleri: iki işlevde `(?<=\n) *and \(select public\.eposta_dogrulanmis\(\)\)[^\n]*\n` → boş; üç
> işlevde `\n *and \(select public\.eposta_dogrulanmis\(\)\);[^\n]*` → `;`; `ef_rol_baglami`nda altı satırlık parça; KORUNAN PARÇA KİLİDİ eklendi (yorumsuz yeni
> gövdede `o.status = 'active'` 6 / 6, `ef_rol_baglami`nda ayrıca `mfa_dogrulanmis_faktor_var` — kartın istediğinden bir kilit fazla); sabit false gövdesi tek
> tırnaklı `'select false'` (dolar tırnak yok, `prosrc` = `select false`); sigorta (a)–(j) on kilit (GoTrue `auth.mfa_recovery_codes` tablosunun YERİNDE olduğu
> dahil); desenler ilk `db reset`ten önce `execute` satırı `raise notice`e çevrilmiş salt okuma kopyada denendi (1/0, 1/0, 2/1, 2/1, 2/1, 6/0). pgTAP: düşen 22
> iddianın yerine tek satırlık "silindi (Y3-4a)" notu; 131 başlığındaki `83_g30_dekont.sql` satır atfı satırsız anlatıma; kırmızı-önce için kendi ölçümü yok (Fable
> benzetimi: 15 not ok + 117 yakalama `mfa_gerekli`) — rapora iddia olarak yazmadı. B — `_shared/cors.ts` tarihçe yorumuna "[silindi (Y3-4a)]" işareti (liste ve
> "18 EF'in 9'unda" sayısı tarihçe olarak aynen); §4.3 özeti 7 satır tek paragraf; §7.2c notu 342 karakter; §4.6 ikinci sayım "(10 fonksiyonun …)".
> **Kapılar (Fable):** kabul betiği `y3-4a-kabul-olc.sh b0909055` **140 PASS / 0 FAIL** (dokunulmamış ağaçta 30 / 110'du); tarama v3 beklenen tabloyla birebir
> (`mfa_aal2_kapisi` 0 · 0; `mfa_dogrulanmis_faktor_var` 8 · 0; `mfa_recovery_codes` 0; `mfa_` 8 · 0; `aal2` 7 · 0; `mfa_gerekli` 2; `eposta_dogrulanmis` 0;
> `rate_limit` 6 + cron 1; `request_ip` 5; `lottery_public` 2; `assistant.use` 1; `sms` 4; `suspended` 1; işlev 217; BASE TABLE 79; politika public 150 / storage
> 13 / realtime 0; cron 7; kova 8; EF 20; `mfa_dogrulanmis_faktor_var` çağıran 7); `db reset` (migration uygulandı, exit 0) + `test db` **Files=119, Tests=5474,
> PASS** (`# Failed test` 0, `Bad plan` 0); tam vitest **447 dosya / 8 548 test** (127 s; Y3-3 448 / 8 555 — silinen bekçinin 7 testi); lint 0;
> `VITE_GOOGLE_GIRIS=1` build 0 (4 542 modül) + bundle **258,19 KB** (bütçe 296; Y3-3 ile aynı); deno 20 / 20; `supabase stop` + `start` (edge_runtime Up;
> katalog 0 / 217 / 79); e2e **tam koşu 29 spec / 65 test PASS** (4,9 dk; preview 4173; kartın istediği 6 spec — `temel-akis`, `davet-giris`, `veliler`, `muhasebe`, `kura-kabul`, `veli-portal` — dahil; değişiklik tüm RLS'i etkilediği için "tüm spec kapısı" dersi uygulandı; teardown 33 okul / 46 hesap); belge satır atıf taraması `isaretsiz` 0 (CLAUDE.md notlarından sonra); CLAUDE.md damga `20261112170000` + G91 maddesine
> Y3-4a notu + G110 maddesinin başına "veritabanı kapısı KALDIRILDI — koşulu korur ve fikstür kuralları yürürlükte değil" notu (maddelerin silinmesi K-Y3-7,
> Y3 kapanışı). Dağıtım betiğinin BEKÇİ SAHİPLİĞİ satırı ayrı chore commit'iyle güncellendi (`59cd7a63`; `betik-sinama` 134 geçti / 0 kaldı, `gecmis-oynat`
> 93 koşu aynı çağrı sırası + aynı sonuç, fark 0).
> **Bilinen ara pencere (Y3-4b'ye dek; yalnız geliştirme ortamı):** `/settings/hesabim` her açılışta `rpc/mfa_oturumlarim` 404 (sayfa başına 2 istek, görünür hata
> yok); doğrulanmış TOTP faktörü olan hesap web'e giremez (böyle hesap yok — `auth.mfa_factors` 0); Hesaplar "2FA sıfırla" ve kurulum sihirbazının kurtarma kodu adımı
> hata verir. Kural: ara pencerede MFA KURULMAZ.
> **Kapsam dışı / ön-mevcut bulgular (bu koşunun gerilemesi değil; Y3-7 süpürmesi):** teknik-mimari §4.3 askı ve G70 K3 paragraflarındaki "pgTAP `118`" atıfları
> (dosya Y3-1'de silindi; kanıt 123'te); §4.6 "G105 eki KALDIRILDI" satırındaki "(Y3-2a'da `destek_yazma_engelli` düşünce 11)" sayısı (liste bugün 10) ve "209
> policy'nin ~44'ü `role_can`'i doğrudan çağırır" G40 dönemi sayısı (bugün public politika 150); pgTAP içi eski satır numaralı atıflar (131 → `83_g30_dekont.sql`
> ikinci anma, 72 iç atıf, 73 → 72, 116 → 57, 76 / 78 → 60, 117 → 106 ve 105, 57 → `09_children.sql`; `satir-atif-bekcisi` `supabase/tests`'i taramaz);
> `107_g57_purge_kuyruk.sql` "rol/aal2 kapisi" yorumu; `supabase/functions/lottery-report/index.ts` başlık yorumundaki bayat "551 KB" (hatırlatma 2026-11-11 —
> bu kartın kapsamı bilerek büyütülmedi); `ef-supabase-js-surum-paritesi` ve `satir-atif-bekcisi` başlık yorumları her koşuda büyüyor (sadeleştirme adayı).
> **Devirler:** Y3-4b — `profil.tsx` `OturumListesi` + `GuvenlikBolumu`, `hesaplar.tsx` "2FA sıfırla", `routes/auth/dogrulama.tsx` ve `hesaplar.tsx` `manage-mfa`
> yorumları, teknik-mimari §8.3 "MFA (TOTP)" ve "Confirm email" satırlarının geri kalanı, giriş akışı, "2 · Kayıt" akışındaki "e-posta doğrulama (ZORUNLU, G110)"
> anlatımı; planın Y3-4b "Modify" listesinden `packages/shared/src/audit-actions.ts` ÇIKAR (F3 — bu koşuda yapıldı), "Delete" listesindeki `helpers/totp.ts` depoda
> yok; yeni tabanlar vitest 447, taranan `.ts` / `.tsx` 1 189 (eşik TAM sınırda — Y3-4b'de silinen her dosya için düşer, karta yazılır), `AUDIT_ACTIONS` 107.
> Y3-5 — `_shared/sentry.ts` `targetUserId` bağlam anahtarının tek kullanıcısı `manage-mfa` idi; `reportError` çağıran program 13 → 12; `inter-font-bekcisi`
> eşiği (`>= 20`) TAM sınırda. Y3-6 — hız sınırlayıcı çağıran program 9 → 8; `rate_limits`teki `mfa_*` anahtarlarının üreticisi kalmadı;
> `features/shared/edge-error.ts` yorumu ve `tests/features/edge-error.test.ts` `it(` başlığı `manage-mfa`yı anar. Y3-7 — yukarıdaki kapsam dışı liste + iki
> vitest yorumu (ad / işaret ayrı satırda) + `docs/runbooks/restore.md` G110 satırı. Y5 — `mfa_dogrulanmis_faktor_var()` (işlev + `authenticated` EXECUTE + 7
> çağıran), dört işlev gövdesindeki `mfa_aal2_kapisi` yorumları (`ef_rol_baglami`, `get_entry_card`, `hukuki_onay_ver`, `set_own_consent`), web `mfa_gerekli`
> iletileri. Y6 — `spike/yerel-windows/dist-kaynak/sql/migrations/` altındaki migration kopyaları bu migration'la yeniden üretilir. Y7 — `[auth.mfa*]` ve
> `enable_confirmations` (Y7'ye dek e-posta doğrulamasını yalnız GoTrue zorlar). Y10 — teknik-mimari §16 "MFA sırları" + hukuki metinler (K-YW-53). Y3 kapanışı
> (K-Y3-7) — CLAUDE.md G91 ve G110 maddeleri silinir (bugün yalnız not düşüldü).
> **Dersler:** (1) **pgTAP benzetimi kartın sayılarını ÖLÇER:** migration etkisi + tüm pgTAP paketi geri alınan tek işlemde, dosya başına `savepoint` ile koşuldu
> (üç kip: yalnız migration → kırılan iddiaların tam listesi; kartın düzenlemeleriyle → beklenen toplam; yamalı dosyalar bugünkü katalogda → kırmızı-önce) — bölme
> Opus'u ilk kez "plan sayıları doğru, düzeltme yok" yazdı ve koşu tur 0'da kabul edildi. Tuzak: `SET CONSTRAINTS` kipi `rollback to savepoint` ile dönmez.
> (2) "Kapalı / gizli" bölüm çizilmiyor demek değildir (`hidden` özniteliği çocuğu mount eder) — tüketici / üretici sıra kararı çağrı satırından geriye bileşen
> ağacı OKUNARAK ölçülür. (3) Aynı adlı nesne başka şemada olabilir (`auth.mfa_recovery_codes`) — düşen her ad tüm şemalarda sorulur, sigorta şema nitelikli
> yazılır. (4) Satır bazlı ölçüt sarılı paragrafta sahte kırmızı verir — ya karta yazılır ya paragraf düzeyinde ölçülür; kalıp dar sütuna sarılmış ikinci kopyada
> da sınanır. (5) İşaret süzgeci başka koşunun işaretini kabul etmemeli (`grep -v 'KALDIRILDI'` §8.3 MFA satırını geçiriyordu). (6) Kapıyı GENİŞLETEN değişiklikte
> izolasyon negatifi aynı dosyada olur; kapsama iddiasını tam küme eşitliğine çevirmek negatifi iddia sayısını değiştirmeden verir. (7) Belge talimatları da "doğru
> uygulanmış kopya"da sınanır (yama betiği + `TM_DOSYA=` / `PGTAP_DIZIN=`); kabul betiği karttan katı olamaz. (8) Sabit yazım ölçütü yazılırken aynı sayının ÖTEKİ
> yazımları da grep'lenir ("11 fonksiyonda" yanında "11 fonksiyonun" vardı — bölme Opus'u buldu). (9) "Aynı fiziksel satırda işaret" kuralı hangi dosya türleri
> için geçerliyse kartta ADIYLA yazılır ve ölçülür; yazılmazsa bölme Opus'u kendi kuralını üretir ve denetçi onu ölçer (iki düşük bulgu). (10) 46 KB'ı aşan
> Workflow args'ı: `plan` dizgesi JSON-kaçışlı parçalara bölünüp okunur, çağrıdan sonra dökümdeki girdi dosyayla karşılaştırılır (iki küçük Fable aracı).

### Koşu Y3-4b: Kimlik — web, e2e, belge (yarım b)

**Files:**
- Modify: `features/auth/api.ts` (`signUpOwner`, `signInWithGoogle`, `dogrulamaDonusAdresi`, `sendPasswordReset`, `yeniSifreBelirle`,
  `resendSignupEmail` düşer; `signIn`, `signOut`, `updatePassword`, `digerOturumlariKapat`, davet işlevleri kalır), `features/auth/
  messages.ts`, `features/auth/components/giris-yontemi-bolumu.tsx` (Google kimlik satırları çıkar, şifre formu kalır),
  `routes/auth/login.tsx` (Google düğmesi, "kayıt ol", "şifremi unuttum", `/verify-email` yönlendirmesi, Turnstile), `routes/auth/
  invite.tsx` (Google düğmesi; sayfa Y4) + `tests/routes/invite.test.tsx`, `routes/router.tsx`, `routes/guards.tsx`, `routes/
  yonlendirme.ts`, `routes/giris-sonrasi-kapi.tsx` (MFA sıralama yorumu + şifre yenileme adımı), `routes/settings/hesabim/
  profil.tsx` (MFA bölümü), `routes/settings/okul/hesaplar.tsx` ("2FA sıfırla" düğmesi/diyaloğu, `mapMfaError`), `features/data-
  export/use-okul-paketi.ts` + `components/okul-veri-paketi-bolumu.tsx` + `messages.ts` (MFA durumu / `MFA_YONLENDIRME_HEDEFI`
  kalkar; kapı Y5'e dek sabit açık), `features/settings/ayar-dizini.ts` (`ayar-giris-yontemi`, `ayar-guvenlik`, `ayar-oturumlar`
  çapaları; AYAR_DIZINI 43 → ölçülür), `components/layout/auth-layout.tsx`, `features/legal/components/hukuk-altbilgi.tsx` (kayıt
  bağlantıları; mailto düğmesi KALIR — K-Y3-10), `packages/shared/src/auth.ts` (`registerSchema` / `RegisterInput`) +
  `tests/shared/auth.test.ts`, `packages/shared/src/audit-actions.ts`, `apps/web/e2e/temel-akis.spec.ts` (K-Y3-12: `yeniOkulKur`
  admin API + `/login` → `/onboarding`), `helpers/giris.ts`, `helpers/mailpit.ts` (doğrulama bağlantısı kalkar), `helpers/kurulum.ts`
  (`dogrulanmamisHesapAc`, `platformYetkilisiKur`), `scripts/ui-tarama.mjs` + `buton-tarama.mjs` (`/register`, `/forgot-password`),
  `tests/design-guard.test.ts` `HAM_ETKILESIM_ISTISNALARI` (reset-password girdisi), `tests/appshell-lazy-guard` (K4/K7 zinciri →
  `RequireAuth → RequireOrg`; sayılar), `h1-parite-guard`, `ayar-rotalari-bekci`, `tests/routes/login.test.tsx`, `settings-profile`,
  `hesaplar-kart`, `settings-members`, `giris-sonrasi-kapi`, `router-giris-sonrasi-kapi-guard` (Opus listeler), `emails/README.md`
  (şablonlar Y7 notu), `README.md`, `README.en.md`, `docs/route-redirects.md`, `teknik-mimari.md` (§5.3, §8.3 → özet, §11.1
  #2/#3/#5a/#5b, §7.2af Y3 notu, §7.2h MFA Y3 notu, §12.1/§12.2 env satırlarına Y8 notu)
- Delete: `routes/auth/register.tsx`, `forgot-password.tsx`, `reset-password.tsx`, `sifre-yenile.tsx`, `verify-email.tsx`, `callback.tsx`,
  `dogrulama.tsx`, `routes/mfa-gate.tsx`, `routes/mfa-zorunlu.tsx`, `features/mfa/**` (6), `features/auth/sifre-yenileme.ts`,
  `sosyal-giris-isareti.ts`, `features/auth/components/sosyal-giris.tsx` + `turnstile-widget.tsx`, `types/turnstile.d.ts`, vitest
  (`mfa-*`, `*-turnstile`, `register*`, `password-reset`, `sifre-yenile`, `verify-email`, `routes/dogrulama`, `auth-api-google`,
  `auth-api-signup`, `sosyal-giris*`, `sifre-yenileme`, `mfa-gate`, `mfa-zorunlu-cikis` — Opus listeler), e2e `giris-google`,
  `eposta-dogrulama`, `helpers/totp.ts`
- `emails/dogrulama.html`, `sifre-sifirlama.html`, `_headers`, `check-security-headers.mjs`, `https-guard` DOKUNULMAZ (K-Y3-6/11);
  `giris-rolleri.ts`, `use-giris-rol-kontrolu.ts` KALIR (Y4)

**Interfaces:** Kabul: `git grep -lE "signInWithGoogle|VITE_GOOGLE_GIRIS|sosyal-giris|TurnstileWidget|VITE_TURNSTILE|features/mfa/|
MfaChallengeGate|signUpOwner|sendPasswordReset|resendSignupEmail|/verify-email|/forgot-password|/register\b" apps/web/src
apps/web/e2e` = 0 (izin: `legal/metinler.ts`); build BAYRAKSIZ; typecheck 0; tam vitest; e2e `temel-akis` (yeni), `davet-giris`,
`yardim-merkezi`, `veri-disa-aktarma` PASS; `check:headers` temiz (dosya değişmedi).

- [ ] **Adım 0 (Fable):** taban (grep sayıları); `rm` listesi; `yeniOkulKur` yardımcısının admin API yolu kartta.
- [ ] **Adım 1 (Sonnet-A):** auth/giriş/profil/hesaplar/veri paketi/kabuk + testleri.
- [ ] **Adım 2 (Sonnet-B):** rota/bileşen silmeleri, e2e yeniden yazımı, betikler, bekçiler; README'ler + teknik-mimari + route-redirects.
- [ ] **Adım 3 (Fable, kabul):** betik; tam vitest; lint; bayraksız build; e2e 4 spec; commit
  `feat(yerel): kayıt, e-posta doğrulama, şifre sıfırlama, Google ile giriş, Turnstile ve MFA arayüzleri söküldü — giriş ekranı ve oturumlu şifre değiştirme Y7'ye dek kalır (Y3-4b)`.

> **Koşu kaydı Y3-4b (2026-11-16) — KAPANDI, tek koşu, kabul tur 0, devir 0; commit `b95bf7dd` (112 yol: 67 değişen + 44 silinen + 1 yeni; +722 −10 366).**
> Kart TASLAK 1 (2026-11-14, Y3-4a koşusu sürerken; kapsam 107; Fable kararları F1–F9, metin kararları M1–M3) → yapımcı denetimi `wf_531013ca-c04` (Opus yapımcı ‖
> Sonnet-A tutarlılık ‖ Sonnet-B eksiklik; 3 ajan, 567 araç, 36 dk, 2,02 M token; yüksek 0 / orta 11 / düşük 23: silinecek `describe` bloklarının içinde YAŞAYAN
> davranışın tek testleri vardı [giriş formunda Enter, başarısız girişte işaretlerin yazılmaması, davette yanlış hesaptan çıkış + dönüş hedefi, Hesaplar'ın iki
> testi]; önek / uzantı taşımayan bayat atıflar desene girmiyordu; yetim `apps/web/public/google-g.svg`; `legal-sql-paritesi` bekçisi `e2e/helpers/kurulum.ts`te
> dört dizge arıyor; Git Bash `git grep '/…'` desenini yola çevirir) → TASLAK 2 (kapsam 112; F10, F11; dosya başına hedef test sayısı tablosu) → ikinci doğrulama
> (`wf_b5453186-053` haftalık limite takıldı, 0 sonuç; 2026-11-16'da `wf_30a827c5-61a`: Opus işlenme / çelişki ‖ Sonnet ölçülebilirlik; 270 araç, 32 dk, 1,16 M
> token; yüksek 1 / orta 4 / düşük 6: **TÜMÜYLE silinen test dosyalarında da yaşayan davranışın tek testi vardı** — onay kutularındaki "Oku" düğmesi [kayıt sayfası
> testi], "Giriş yöntemi" kartının ayrı göster / gizle etiketleri + uzunluk ipucu [şifre sıfırlama sayfası testi], `same_password` eşlemesi [şifre yenileme sayfası
> testi]; vitrin cümlesi ölçütü tek fiziksel satır varsayıyordu; F7'nin kendi örnek listesi yasak sözcük taşıyordu; `y3-4b-yorumsuz-esit.mjs` tümden silinen JSX
> yorumunu kod farkı sayıyordu; "tam 1" bekleyen sayımlar yorum satırını sayıyordu) → TASLAK 2.1 (F10 a–c: üç test TAŞINIR — invite 18 → 14, settings-profile
> 48 → 27, auth-messages 17 + iddia; taşınan üç test Fable sondasıyla ayrık kopyada yazılıp koşuldu ve geçti) → kullanıcı onayı üç soru (AskUserQuestion,
> 2026-11-16; üçü de önerilen seçenek): (1) kart + **ÜÇ plan sapması** — (a) silinen Google e2e dosyasının yaşayan üç testi yeni `apps/web/e2e/hukuki-ve-sifre.
> spec.ts` dosyasına taşınır (F1; plan dosyayı yalnız "Delete" listesine yazmıştı); (b) tüketicisi kalmayan kod ve varlık silinir: `digerOturumlariKapat` (plan
> "kalır" diyordu — tek tüketicisi silinen şifre yenileme sayfasıydı), `signIn`in ikinci parametresi + `sifreGirisGovdesi`, `authHataKodu`, `captcha_failed`
> satırı, `forgotPasswordSchema` / `ForgotPasswordInput`, `e2e/helpers/mailpit.ts` (plan "Modify" diyordu), `dogrulanmamisHesapAc` + `personelDavetiOlustur`,
> yetim `google-g.svg` (F2); (c) kapsam ölçümle belirlendi (F3): plan listesinden `routes/guards.tsx`, `routes/yonlendirme.ts`, `e2e/helpers/giris.ts` ÇIKTI
> (değişiklik gerekmiyor), `packages/shared/src/audit-actions.ts` Y3-4a'da yapılmıştı, `e2e/helpers/totp.ts` depoda yok; plan dışı eklenenler ölçülen tüketici ya
> da bayat atıftır (`routes/settings/kayit/kvkk.tsx`, vitrin bölümü, yalnız yorumu değişen 18 dosya, `vite.config.ts`, `e2e/veri-disa-aktarma.spec.ts` …); silme
> onayı 44 yol; kabul edilen iki sonuç — şifresini unutan için ürün içi yol Y6'ya dek YOK, GoTrue kayıt ucu Y7'ye dek API düzeyinde açık (K-Y3-11);
> (2) "Giriş yöntemi" kartı **yalnız şifre formu** (F4: "Bağlı yöntemler" listesi ve "Şifre belirle" dalı kalktı); (3) **M1–M3 birebir** — M1 `Hesabınıza e-posta
> adresiniz ve şifrenizle girersiniz. Şifrenizi buradan değiştirebilirsiniz.`, M2 `Kişisel bilgileriniz, şifreniz ve sistemdeki verileriniz.`, M3 `Ad, tema,
> şifre ve sistemdeki verileriniz.` (ürün arayüzünde değişen metin yalnız bu üç cümle). Onaydan sonra kartın tarih sabitleri koşu gününe çekildi (29 yerde
> `2026-11-14` → `2026-11-16`; kart Y3-4a günü yazılmıştı).
> `wf_b6fa653f-6b6` (HEAD `5aa42f75` temiz; args 120 728 bayt — `plan` 68 760 karakter; JSON-kaçışlı sekiz parça hâlinde okunup aktarıldı, çağrıdan sonra oturum
> dökümündeki girdi dosyayla altı alanda karşılaştırıldı: birebir): **5 ajan** (böl → yeniden böl → A ‖ B → denetim), 862 araç çağrısı, 115 dk, 2,89 M token.
> **İlk bölümleme betik tarafından boşuna reddedildi (Fable aracı kusuru):** Opus iş yükünü dengelemek için iki README'yi Sonnet-A'ya vermişti (A 32 / B 80);
> betiğin `altinda()` işlevi göreli yolda da son ek eşleştirdiği için `emails/README.md` ↔ `README.md` "çakışma" sayıldı. Tek yeniden bölme hakkıyla geçerli
> bölümleme planın önerisine döndü: **A 30 / B 82** (kesişim 0, birleşim = kapsam 112). Betik ayrı chore commit'iyle düzeltildi (aşağıda). Bölme notları —
> SAYI DOĞRULAMASI: plan sayıları DOĞRU, düzeltme yok (25 test dosyasının tabanı, bekçi tabanları, CRLF 27 / LF 40); EKSİK BEKÇİ: yok; projeksiyon:
> `e2e-fikstur-deseni` e-posta şablonu 16 → 12 (eşik 10), okul ataması 2 (eşik 2 — TAM sınırda); `appshell-lazy-guard` `it.each` satırı 4 → 1 (grep sayımı 31
> aynı, vitest örnek sayısı −3); `emails-sablon-paritesi` "Şablon seti" dilimi tablo altındaki düz paragrafı da okur → B kartına "notta ters tırnaklı `.html` adı
> yok" kuralı (silinmiş bir tablo satırı sahte yeşil kalırdı); render koşulu taraması: yeni bekleme durumu yok, taşınan testlerde `findBy` → `getBy` dönüşümü
> yasak; YASAK F7 ↔ ölçüt K6 kapsam farkı (aşağıda Fable bulgusu).
> **Denetim tur 0 (Opus; typecheck, A ve B hedefli listeleri [15 dosya / 301 test, 15 dosya / 427 test], tam vitest 427 / 8 217, lint bağımsız yeniden üretildi;
> ürün metni TypeScript AST ile, yalnız-yorum 18 dosya yorumsuz transpile karşılaştırmasıyla ayrıca ölçüldü; silinen modüllerin ithal ettiği 28 yerel modülün
> hiçbiri yetim kalmadı) KABUL** — kritik / yüksek / orta 0; düşük 6: (1) `teknik-mimari.md` §8.3 "TAMAMLANDI … KALDIRILDI (Y3-4b, 2026-11-16)" paragrafının üçüncü
> fiziksel satırı düşen `captchaToken` adını `Y3-4b` işareti olmadan anıyor (işaret paragrafın ilk satırında; kartın belge deseni `P_BELGE` bu adı saymıyordu);
> (2) §5.3 "Giriş sonrası kapı" maddesi yeniden sarılırken ÖNCEKİ koşunun `KALDIRILDI (Y3-2b, 2026-11-13)` dizgesi iki fiziksel satıra bölündü (dizge sayımı
> 14 → 13; metin aynı); (3) `apps/web/vite.config.ts` `DOM_TS` bakım kuralı yorumunda bırakılan tek emsal `tests/features/use-satir-secimi.test.ts` depoda yok
> (Y3-1'de silinmiş; yaşayan emsal `tests/lib/indir.test.ts`) — **kart kusuru:** emsali kart dikte etmişti, Sonnet-B "Fable kararı gerekir" diye raporladı;
> (4) + (5) iki Sonnet raporunda C10 kanıt biçimi sapması (eksik `exit` yankısı, `komut` alanında yer tutucu, `ciktiOzeti`nde başka komutların sonucu; değerlerin
> hepsi yeniden üretildi — beşinci koşuda da tam karşılanmadı) ve Sonnet-A'nın üç "kırmızı-önce" deneyinde üç ürün dosyasını GEÇİCİ değiştirmesi (md5 ile geri
> alındığı denetimde doğrulandı); (6) Fable bulgusu — YASAK "Ad anma (F7)" maddesi "HİÇBİR satırda kalmaz" diyor ama ölçüt K6 yalnız `apps/web/src` +
> `packages/shared/src`i ölçer ve kapsam dışı dört test dosyasında sözcükler duruyor (aşağıda devir). `engeller` iki raporda da boş; **devir yok**
> (`kartDisiYonlendirilen` boş); `fableBulgulari` 1 (plan dili — aşağıda).
> **Sonnet kararları (denetim onayladı):** A — F5 uyarlamasında doğrulama sayfasının AÇILMADIĞI iddiası yanında "Giriş Yap" başlığının sürdüğü, uyarının form
> içinde olduğu ve panelin açılmadığı da ölçülüyor; yalnız silinen özelliklere hizmet eden sahteler (kimlik istemcisi, pano, yazdırma) kaldırıldı, gerçek istemci
> vitest ortamındaki sahte adresle yükleniyor; `use-okul-paketi` testi kanca artık sorgu kullanmadığı için sağlayıcı sarmalayıcısız ve eşzamanlı; üç taşınan test
> ve F5 uyarlaması kırmızı-önce deneyiyle doğrulandı; `okul-veri-paketi-bolumu` testinde yönlendirici sarmalayıcısı "öteki testler aynen" kuralı gereği korundu.
> B — `appshell-lazy-guard` "kabuk düzeyinde KALAN çağrılar" testinin gövdesine okulsuz hesap ve hukuki onay sayfaları da eklendi (iddia sıkılaştı);
> `giris-sonrasi-kapi` testinde "adım 2" `describe`ı tek adım kaldığı için "hukuki onay" adını aldı; `auth-h1-sozlesmesi`nde `lib/supabase` sahtesi `auth: {}` ile
> korundu (gerçek istemci yüklenmesin); `router.tsx`te yalnız kapı başlığı / kapanışı yeniden girintilendi (AppShell bloğu eski girintisiyle — boşluk farkı
> açılmadı); silmeden önce Google e2e dosyası tamamen okundu, yeni dosyada tek fark `E-posta ve şifre` satır iddiasının çıkması (F4).
> **Fable kararları (koşu sonrası):** F12 — üç belge / yorum bulgusu (1–3) Y3-4a emsaliyle **Y3-7 süpürmesine devredildi** (düşük; davranış etkisi yok; ayrı
> düzeltme koşusu açılmadı); F13 — silmeden sonra boş kalan `apps/web/src/types/` dizini Fable tarafından kaldırıldı (git izlemez; kart `rmdir`i yalnız iki MFA
> dizinine yazmıştı); F14 — dağıtım betiğinin `altinda()` işlevi düzeltildi (ayrı chore commit'i `e86d38e0`; son ek / iç parça eşleşmesi yalnız MUTLAK yolda;
> `betik-sinama` yeni S25 senaryosunun yedi kontrolü önce eski betikte kırmızı görüldü [134 geçti / 7 kaldı], yeni betikte 141 / 0; `gecmis-oynat` 85 koşuda tek
> fark bu koşunun kendisi: 5 çağrı → 4 çağrı).
> **Kapılar (Fable):** kabul betiği `y3-4b-kabul-olc.sh HEAD` **166 PASS / 0 FAIL** (dokunulmamış ağaçta 43 / 123'tü; K1 0 dosya · K2 0 satır [taban 1 465] ·
> K3 / K4 / K6 izinli listelerle birebir · K5 0 · K6E 0; yalnız-yorum 18 dosya ESIT; CRLF 27 / LF 40 / karışık 0); `npm run typecheck` 0; lint 0; tam vitest
> **427 dosya / 8 217 test** (115 s; Y3-4a 447 / 8 548); BAYRAKSIZ build 0 (4 524 modül; Y3-4a 4 542) + bundle **254,60 KB** (bütçe 296; Y3-4a 258,19 —
> giriş paketi 3,59 KB küçüldü) + `check:headers` temiz (dosya değişmedi; CSP'deki bot doğrulama alan adı Y7); `db reset` (275 migration + tohum) + `test db`
> **Files=119, Tests=5474, PASS** (`# Failed test` 0, `Bad plan` 0 — SQL değişmedi, taban doğrulaması); e2e tam koşu **28 dosya / 60 test PASS** (üçüncü koşu, 4,6
> dk; hemen öncesinde `db reset` + `test db`; teardown 32 okul / 43 hesap) — ilk koşu 59 / 60: tek kırmızı `kura-kabul` dakika sınırı yarışı (kodla ilgisiz;
> aşağıda); ikinci koşu `db reset`siz yinelendi (Fable prosedür hatası): kura testi geçti, `operasyon` + `saglik-kayit` sahte kırmızı (tohum okul kayıtları
> ikilendi); gerçek tarayıcıda görsel tur:
> önizleme derlemesi 4173, tohum yöneticisi (`demo-mudur@ornek.local`), 1280 × 800 ve 390 × 844 — (1) `/login` masaüstü + telefon: rol kartları → e-posta → şifre →
> "Beni hatırla" (tek başına, sola hizalı) → "Giriş Yap" → güven şeridi → hukuk altbilgisi; dış hesapla giriş düğmesi, "Şifremi unuttum", "Okul hesabı aç" ve
> yetim ayırıcı metin YOK; yatay kaydırma yok; temiz profilde konsol hatası 0; şifre alanında Enter girişi gönderdi ("Genel Durum"). (2) Silinen yedi adresin
> hepsi (`/register`, `/forgot-password`, `/reset-password`, `/verify-email`, `/auth/callback`, `/auth/dogrulama`, `/auth/sifre-yenile`) yönlendirmesiz "Sayfa
> bulunamadı". (3) `/settings/hesabim`: "Bu sayfada" üç bağlantı; kartlar Kişisel bilgiler → Giriş yöntemi (M1 + iki şifre alanı + "Şifreyi değiştir") → Sistemdeki
> Verilerim; açılışta TÜM ağ istekleri 200 (Y3-4a ara penceresindeki 404 kalktı); konsolda yalnız Chrome'un "şifre formunda kullanıcı adı alanı yok" bilgi notu
> (bileşen yorumundaki bilinçli tercih; ön-mevcut). (4) `/settings`: Hesabım grubu M2, Profilim satırı M3. (5) Hesaplar ve Davetler: satırlarda rol seçici +
> "Askıya Al" aynı hizada, sıfırlama düğmesi yok. (6) KVKK ve Onaylar › Okul Veri Paketi: on paket + iki hassas veri kutusu + "Paketi indir" (etkin); boş
> sarmalayıcı yok. (7) Davet: yöneticiyle açılan davet bağlantısı oturumluyken "Çıkış yapıp doğru hesapla gir" → çıkış + `/login`; oturumsuz dalda Ad Soyad +
> Şifre + iki onay kutusu + "Hesap Oluştur", dış hesapla giriş düğmesi ve ayırıcı yok; "Oku" düğmesi onay metni penceresini açıyor (başlık + sürüm + işletmeci).
> Tur gözlemi (ön-mevcut, bu koşunun işi değil): Hesaplar'da veli rolündeki üyenin rol seçicisi BOŞ görünüyor (seçenek listesi veli rolünü içermez) — Y4 / Y3-7
> için not; yerel yığında bir deneme daveti kaldı (`db reset` siler).
> Commit sırası: betik düzeltmesi `e86d38e0` ÖNCE, ana commit sonra — kabul betiği commit öncesi yeniden koşulduğunda Fable'ın iki `.claude/` düzenlemesini
> kapsam dışı saydı (163 / 3); araç commit'inden sonra aynı ağaçta yeniden 166 / 0. Sahnelenen 112 yol kapsam listesiyle birebir (`--no-renames`); git
> günlüğü ana commit'i 111 girdi (+600 −10 244) gösterir: `e2e/giris-google.spec.ts` → `e2e/hukuki-ve-sifre.spec.ts` %62 benzerlikle yeniden adlandırma sayılır.
> **Kapsam dışı / ön-mevcut bulgular (bu koşunun gerilemesi değil; Y3-7 süpürmesi):** `tests/features/auth-api-legal.test.ts` başlık yorumu var olmayan
> `tests/features/auth-api-platform.test.ts` dosyasını anıyor; `vite.config.ts` `DOM_TS` listesinde var olmayan `tests/features/use-excel-aktar.test.ts`;
> `AUTH_METIN.rolSecimi.geri` anahtarı tüketicisiz (yorumu söylüyor); git, CRLF çalışma kopyası olmayan dosyalarda "LF will be replaced by CRLF" uyarısı veriyor
> (autocrlf; içerik etkisi yok); `check-security-headers.mjs` bot doğrulama alan adını `script-src` ve `frame-src`te hâlâ ZORUNLU sayıyor (K-Y3-6 — Y7);
> **`e2e/kura-kabul.spec.ts` dakika sınırı yarışı** (ilk e2e koşusunun tek kırmızısı; bu koşuda dosyaya ve kura koduna dokunulmadı): test tören saatini
> `Date.now() + 11 dk` alıp saat:dakikaya kırpar, sunucu (`g41_kilit_dogrula`) `ceremony_at <= now() + 10 dk` ise `toren_saati_yakin` hatası verir; saat
> hesabı ile "Doğrula" arasına dakika değişimi girince (03:40:59 → 03:41:00; hata dökümünün zamanı 03:41:05 = 5 sn bekleme) pay 10 dakikanın altına düştü
> ve pencerede "Tören saati şu andan en az 10 dakika sonrası olmalı." çıktı. Koşu başına olasılık ≈ %1–2; düzeltme test kodundadır (dakikayı yukarı
> yuvarlayıp +11 ya da +12 dk).
> **Devirler:** Y3-5 — `lib/sentry.ts` + `tests/lib/sentry.test.ts` (dönüş sayfası adres kırpması ve MFA hata eşlemesi anmaları; iki dosya orada silinir),
> `teknik-mimari.md` §8 "adres kırpma" paragrafı, `tests/ai-prompt-guard.test.ts` + `tests/functions/model-mantik.test.ts` (Gemini), Yardım Merkezi içeriği
> `supabase/functions/help-center/icerik/konular-yonetici.ts` `yonetici-profilim` konusunun özeti ("iki aşamalı doğrulama ayarlarınızı") ve `doğrulama` anahtarı
> — içerik istemciye taşınmadan ÖNCE düzeltilir (K-Y3-5; metin kararı gerekir); yeni tabanlar vitest 427 / 8 217, taranan `.ts` / `.tsx` 1 147 (eşik TAM
> sınırda — silinen her dosya için düşer, karta yazılır), features `messages.ts` 46 (TAM sınırda), bundle 254,60 KB. Y3-6 — `features/shared/edge-error.ts`
> yorumu ve `tests/features/edge-error.test.ts` başlığı (`manage-mfa`), `features/shared/hiz-siniri.ts`in kendisi. Y3-7 — F12'nin üç bulgusu (§8.3 `captchaToken`
> satırı; §5.3'te bölünen Y3-2b işareti; `vite.config.ts` emsali + `DOM_TS`teki var olmayan dosya) + yukarıdaki kapsam dışı liste + `components/layout/
> yukleme-kapisi.tsx` ve `hooks/use-session.tsx` tarihçe yorumlarındaki "MFA" sözcüğü ve e-posta bağlantısı anlatımı, `tests/ui/yazdirma-anteti.test.tsx` başlık
> yorumundaki alan sayısı, `tests/legal-sql-paritesi.test.ts` test başlığı, `docs/runbooks/restore.md` ortam değişkeni satırı, giriş ekranı marka panelindeki
> "Kayıtlar açık" çipi ve "Başvurular çevrimiçi alınır" adımı (Y3-3'ten beri bayat — metin kararı gerekir), F7 sözcüklerini taşıyan kapsam dışı üç test dosyası
> (`tests/ef-cors-guard.test.ts` Y3-4a tarihçe yorumu, `tests/hooks/use-session-signout.test.tsx` G42 yorumu, `tests/shared/audit-actions.test.ts` Y3-4a tarihçe
> yorumları); `e2e/kura-kabul.spec.ts` tören saati payı (dakika sınırı yarışı); kalıntı bekçisi yazılırken `scripts/buton-tarama.mjs` `DENY` / `DENY_DAR`
> ifadelerindeki küçük harfli sözcükler izinli sayılır. Y5 —
> `features/lottery/components/aday-karti.tsx` `aal2Gerekli` dalı ve `lottery/messages.ts` iletisi, `guardians` `mfaGerekli` iletisi + onu ölçen
> `tests/features/guardians/disa-aktarim.test.ts`, `data-export` `hatalar.mfa_gerekli`, `features/legal/api.ts` ve `features/lottery/api.ts` aal2 yorumları.
> Y7 — giriş ekranının kendisi, `[auth*]` yapılandırması (kayıt ucunun API düzeyinde açık kalması dahil) ve `supabase/config.toml`daki e-posta yakalayıcı yorumu,
> `lib/supabase.ts` oturum seçenekleri, `AUTH_HATA_MESAJLARI`nın altı ölü kodu ile `email_not_confirmed` iletisinin "Gelen kutunuzu kontrol edin" ifadesi (metin
> kararı), `emails/dogrulama.html` + `sifre-sifirlama.html`, CSP'deki bot doğrulama alan adı. Y8 — `.github/workflows/*.yml` içindeki `VITE_GOOGLE_GIRIS` /
> `VITE_TURNSTILE_SITE_KEY` satırları (kodda okunmayan zararsız değişken), `apps/web/.env.example`. Y10 — `teknik-mimari.md` §16 ve hukuki metinlerdeki Google /
> MFA anlatımı (K-YW-53). Y3 kapanışı (K-Y3-7) — CLAUDE.md G110 maddesindeki e-posta yakalayıcı yardımcısı anması (dosya bu koşuda silindi; madde orada silinir).
> **Ara pencere KAPANDI:** Y3-4a kaydındaki "ara pencere" maddeleri (Profilim açılışında 404 veren oturum listesi çağrısı, "2FA sıfırla" düğmesi, kurulum
> sihirbazının kurtarma kodu adımı) bu koşuyla ortadan kalktı; "MFA KURULMAZ" kuralına gerek kalmadı (kurulum arayüzü yok).
> **Dersler:** (1) **"Yaşayan davranışın tek testi" taraması iki katmanlıdır:** silinecek `describe` bloklarının içi (yapımcı denetimi buldu) VE tümüyle silinen
> test dosyaları (ikinci doğrulama buldu — ortak bileşenin tek testi silinen sayfanın testinde olabilir); taşınacak test kart yazılırken ayrık kopyada yazılıp
> koşulur (sonda), böylece hedef test sayısı ölçülmüş olur. (2) Kartın "kalır" dediği her dosya adı `ls` ile doğrulanır (`vite.config.ts` emsali Y3-1'de
> silinmişti). (3) Belge işaret deseni simge deseninden TÜRETİLİR: `P_BELGE`, `P_GENIS`in alt kümesi kalınca `captchaToken` satırı ölçütten kaçtı — denetçi aynı
> bölümleri geniş desenle ikinci kez ölçerek buldu. (4) Paragraf yeniden sarılırken ÖNCEKİ koşuların işaret dizgeleri bölünebilir → kabul betiğine "önceki koşu
> işaretlerinin sayısı azalmaz" kontrolü yazılır. (5) YASAK cümlesi ölçütün köklerini ve izinli dosyalarını AYNEN anar; yasak ölçütten geniş yazılırsa bölme
> Opus'u onu daraltmak zorunda kalır ve denetçi Fable bulgusu yazar. (6) Kırmızı-önce deneyi ürün dosyasında değil depo dışı kopyada yapılır — karta yazılır
> (Sonnet-A geçici Edit + md5 ile geri alma yaptı; paralel koşan öbür Sonnet o anda bozuk dosyayı görebilirdi). (7) Dağıtım betiği: kökteki dosya ile alt
> dizindeki aynı adlı dosya (`README.md` ↔ `emails/README.md`; `package.json` ↔ `apps/web/package.json` da aynı tuzaktı) göreli yolda çakışma sayılmamalı — son
> ek eşleşmesi yalnız mutlak yol içindir. (8) Kart yazımı ile koşu arasında gün geçtiyse belgeye düşülecek TARİH sabitleri koşu gününe çekilir (kart + kabul
> betiği + üreteç + belge yaması birlikte). (9) Silme benzetiminde boş kalan dizinler de ölçülür (`find -type d -empty`) ve `rmdir` listesine yazılır.
> (10) e2e test sayısı `grep` ile değil Playwright'ın "Running N tests" satırıyla ölçülür (döngüyle üretilen testler: grep 57, gerçek 60). (11) 46 KB'ı çok
> aşan args (120 KB): `plan` dört, kalan alanlar dört parça; aktarım dökümden alan alan doğrulanır — doğrulama aracının "args dizge" uyarısı döküm biçimidir.
> (12) **Tam e2e HER koşudan önce `db reset` ister — yeniden koşu dahil:** tek kırmızıyı (kura testi) görünce tam koşuyu sıfırlamadan yineledim; tohum okula
> yazan `operasyon` ve `saglik-kayit` kayıtları ikilendi ve iki sahte kırmızı verdi ("strict mode violation … 2 elements"). Kural hafızada yazılıydı
> (G88 / G99) ama dizin satırında açık değildi — eklendi; kapı betiğinde `e2e` tek başına değil HER ZAMAN `db e2e` olarak çağrılır; tek spec'i yeniden
> koşmak (`npm run test:e2e -- <ad>`) sıfırlama gerektirmez. (13) Zamana bağlı tek kırmızıda hata dökümünün dosya zamanı ile hata iletisi birlikte
> okunur: kök neden kanıtı (dakika sınırı) yeniden üretmeden de kurulabilir. (14) Fable kendi aracını koşu ağacı commit edilmeden düzeltirse kabul betiğinin
> kapsam kontrolleri kırılır — araç commit'i önce atılır (ya da araç düzeltmesi ana commit'ten sonraya bırakılır); kabul betiği her durumda commit'ten
> HEMEN önce bir kez daha koşulur.

### Koşu Y3-5: Yapay zekâ, SMS, Sentry (K-YW-50; K-Y3-4, K-Y3-5, K-Y3-6, K-Y3-9)

**Files:**
- Modify: `features/help/api.ts` (yerel katalog; `yardimSor` düşer), `routes/help.tsx` (3 sekme → 1 "Konular"; `can('assistant.use')`
  kalkar), `features/help/messages.ts` + `components/yan-sutun.tsx`, `features/official-letter/api.ts` + `messages.ts` + bileşen,
  `features/reminders/api.ts` + `messages.ts` + `components/hatirlatma-taslak.tsx`, `features/development/api.ts` + `messages.ts`
  + `features/teacher-portal/components/gelisim-sekmesi.tsx` (AI çağrısı; modül Y4), `routes/fees/index.tsx`, `features/
  attendance-alerts/api.ts` (`sendAlertSms`) + `components/{uyari-listesi,kural-listesi,sablon-duzenleyici}.tsx` + `messages.ts`,
  `routes/settings/isleyis/devamsizlik.tsx`, `packages/shared/src/attendance-alerts.ts` + `render-sablon` (Opus ölçer),
  `features/announcements/*` SMS anmaları ("Yakında" sekmesi G98 kararıyla KALIR), `features/documents/components/tebligat-modal.tsx`,
  `routes/reminders/manual.tsx`, `features/settings/ayar-dizini.ts`, `packages/shared/src/permissions.ts` (`assistant.use`) +
  `tests/shared/permissions-bekci.test.ts`, `main.tsx`, `vite.config.ts` (eklenti + import), `routes/kok-hata.tsx` yorumu,
  `apps/web/.env.example` (`VITE_SENTRY_DSN`), `supabase/functions/_shared/redaksiyon.ts` (yapay zekâ dalı) + `rol.ts` yorumu,
  10 yaşayan programın `reportError` çağrıları → `hataGunlugeYaz`, `manage-attendance-alerts/index.ts` (`send-sms` dalı, Netgsm),
  `supabase/config.toml` (`[functions.ai-assistant]`? — yok; yalnız varsa), `tests/*` (`assistant*`, `help-*` soru/taslak,
  `attendance-alerts` SMS, `official-letter`, `reminders` AI, `development` AI, `sms-guard` silinir, `ai-prompt-guard` silinir,
  `functions/model-mantik` silinir, `yardim-konu-sec` / `yardim-mantik` / `yardim-icerik` yerel modüle), e2e `yardim-merkezi`
  (11 → Konular), `uyarilar` (SMS fikstürü), pgTAP `62_uyari_sema`, `63_uyari_tarama`, `64_uyari_*` (K-Y3-9), `43_role_can`
  (`plan()`), `tests/ef-cors-guard` (20 → 18), `ef-supabase-js-surum-paritesi`, `inter-font-bekcisi`, `README.md`, `README.en.md`,
  `teknik-mimari.md` (§8.8 → yerel günlük + "Tanılama paketi" (Y6), §7.2g SMS, §7.2ad, §10.4b, §11.1 #29, §11.2 #29, §13.x, §14/§15
  AI satırlarına "(Y3'te söküldü)")
- Create: `apps/web/src/features/help/icerik/*.ts` (EF `icerik/` 7 dosyasının taşınması; tembel import), `supabase/functions/_shared/
  hata-gunlugu.ts`, `apps/web/tests/sentry-import-bekcisi.test.ts`, `supabase/migrations/20261112180000_y3_yapay_zeka_sms.sql`
- Delete: `supabase/functions/ai-assistant/**`, `help-center/**`, `_shared/model.ts`, `model-mantik.ts`, `_shared/sentry.ts`,
  `features/assistant/**`, `features/help/components/soru-sekmesi.tsx`, `yanit-karti.tsx`, `taslak-sekmesi.tsx`, `lib/sentry.ts`,
  `packages/shared/src/redaksiyon.ts` (+ 2 test), `tests/lib/sentry*.test.ts`, `sentry-*-guard.test.ts`

**Interfaces:** `features/help/icerik/katalog.ts` → `yardimKataloguQueryOptions` yerel `Promise` (`queryKey` aynı); `_shared/
hata-gunlugu.ts` `hataGunlugeYaz(baglam, hata)`. Migration (K-Y3-9 a + K-Y3-4): `role_can` katalog gövdesi EKSİ `assistant.use`;
`create_default_alert_config` varsayılanı `resmi_yazi`; `save_alert_rules` / `save_alert_template` `'sms'` reddeder; mevcut
`'sms'` satırları `resmi_yazi`. Kabul: `git grep -lE "@sentry|lib/sentry|ai-assistant|help-center|netgsm|send-sms|assistant\.use|
reportError" apps/web/src apps/web/vite.config.ts supabase/functions` = 0 (izin: `legal/metinler.ts`; yorum eşleşmeleri kartta
süpürülür — `_shared/cors.ts`, `roller.ts`, `manage-child`, `manage-child-documents`, `manage-media`, `features/*/messages.ts`);
tarama v3 `assistant.use` = 0, `sms` = 0; `check:bundle` giriş paketi ≤ 296 KB ve `help` yığını ayrı; `check:headers` temiz;
`deno check` tüm programlar; tam vitest; e2e `yardim-merkezi` + `uyarilar` + `temel-akis` PASS; `ui:dugme` temiz; CLAUDE.md
damga `20261112180000`.

- [ ] **Adım 0 (Fable):** taban (grep sayıları, bundle ölçümü, `reportError` çağrı listesi); `rm` listesi.
- [ ] **Adım 1 (Sonnet-A):** migration + pgTAP 62/63/64 + 43 + `test db`; EF'ler (`hata-gunlugu`, 10 program, SMS dalı) + `deno check`.
- [ ] **Adım 2 (Sonnet-B):** istemci (yardım kataloğu, sekmeler, AI düğmeleri, SMS yüzeyi, Sentry başlatma, izin anahtarı), yeni
  bekçi; README'ler + teknik-mimari.
- [ ] **Adım 3 (Fable, kabul):** betik; tam vitest; lint; build + `check:bundle` + `check:headers`; `db reset` + `test db`; `stop` +
  `start`; e2e 3 spec; CLAUDE.md damga; commit
  `feat(yerel): yapay zekâ, SMS ve Sentry söküldü — ai-assistant + help-center EF, yardım kataloğu istemcide, hata bildirimi yerel günlük, SMS kanalı resmi_yazi, assistant.use izni (Y3-5)`.

> **Koşu kaydı Y3-5a (2026-11-16) — KAPANDI, tek koşu, kabul tur 0, devir 0; commit `debfeee5` (93 yol: 56 değişen + 27 silinen + 10 yeni; +2 748 −8 851).**
> **Bölünme (kullanıcı kararı, AskUserQuestion 2026-11-16; ikisi de önerilen seçenek):** Fable ölçümü tek "Koşu Y3-5"i ≈ 145 yol gösterdi (yardım sayfasının
> yeniden düzeni, dört SQL işlevi, pgTAP 62 / 63 / 64 / 80'de 165 `sms` satırı, 10 programda `reportError`) → (1) koşu İKİ yarıya bölündü: **Y3-5a = yapay zekâ +
> Yardım Merkezi (K-Y3-4, K-Y3-5; bu kayıt)**, **Y3-5b = SMS + Sentry (K-Y3-9, K-Y3-6; kartı bu kayıttan sonra yazılır)** — her yarım kendi kartı / onayı /
> koşusu / commit'i, sıra a → b (silinen iki programdaki `reportError` boşuna düzenlenmesin); (2) Yardım Merkezi'nin yeni düzeni: sekme çubuğu KALKAR; solda
> arama + konular, sağ sütunda "Sık sorulanlar" kartı (soruya tıklayınca ilgili konu açılır); arama konuların `anahtarlar` alanını da tarar.
> Kart TASLAK 1 (Fable kararları F1–F13, metin kararları M1–M15) → yapımcı denetimi `wf_411f4df1-0fa` (3 ajan, 540 araç, 36 dk, 1,88 M token; yüksek 8 /
> orta 18 / düşük 15 — hepsi işlendi: K3 hedefi ulaşılamazdı [izinli dosya 6 değil 5]; ölü ad taraması K2, kartın kendi istediği "eski yer imi" testindeki
> `sekme=konular` dizgesiyle çelişiyordu [→ ayrı ölçüt K2b: tam 1 satır]; `e2e/saglik-kayit.spec.ts`in yeni alan etiketi seçicisi karta yazılmamıştı; C5
> `grep -ciE "geri alma"` büyük harfli `GERİ ALMA`yı saymıyordu [`grep -i` Türkçe `İ`yi katlamaz]; içerik testinin altı yaşayan testi silinecek
> `ekranHaritasi` / `konuBul` işlevlerini ARAÇ olarak kullanıyordu [→ yerel yardımcı `rolEkranlari`]; C6 çıplak `1147` araması tarihçe halkasıyla
> çelişiyordu; adları sıralayan ölçütlerde gizli sıralama farkı [→ `LC_ALL=C sort`]; odak sözleşmesi yönlendiricinin adres değişimini AYRI işlemede
> işlediğini hesaba katmıyordu; `YardimRol` ithal kaynağı [→ `Membership['role']`]; belge deseni `P_BELGE` dar kalıyordu [→ `P_BELGE2` + sekiz tarihsel
> satır]; bekçi yorum / başlıklarında bayat sayılar; MUAF listesinde ölçümde 0 eşleşme veren beş gereksiz dosya [→ 2 dosya]) → TASLAK 2 (kapsam 92 = 18
> silinen + 9 taşınan + 1 yeni + 41 değişen + 14 yalnız yorum / başlık; F14–F16, M16) → ikinci doğrulama `wf_c303c53f-a19` (Opus iki sonda ‖ Sonnet izleme;
> 2 ajan, 272 araç, 36 dk, 1,26 M token; yüksek 0 / orta 4 / düşük 11 — hepsi işlendi; ilk turun 41 bulgusu "işlendi" doğrulandı; sondalar: odak sözleşmesi
> ayrık kopyada 8 / 8 yeşil, karşı yazım kırmızı; ithal sınırı tanımı 629 dosyada yanlış pozitifsiz; README yamaları kopyada 0 / 0 ve 332 / 332. Bulgular:
> sık sorulan düğmesinin e2e seçicisi sabitlenmemişti [→ kart ADLI BÖLGE: `role="region"` + `aria-labelledby`]; `teknik-mimari.md` §5.2 "Yazar-rolü
> sapmaları" belge listesinde yoktu; konu gruplarının iç ızgarası 1024–1279 px'te üç dar sütuna bölünüyordu [→ `sm:grid-cols-2 lg:grid-cols-1
> xl:grid-cols-2`]; `-` ile başlayan README cümlelerinde `grep -cF --`; betik karttan iki ölçüt sıkıydı [karta eklendi]; C5 sayımları satır başına
> çapalandı; `docs/route-redirects.md` deseni `?sekme=sor|konular|taslak` satırını kaçırıyordu; YASAKLAR'da belirsiz typecheck cümlesi; sabit yazılmış
> koşu tarihi [→ `__TARIH__` yer tutucusu + tarih dosyası]; kapı betiğinde `sms` = 4 kontrolü yoktu; yanlış `abonelik-kalinti` projeksiyonu çıkarıldı) →
> TASLAK 3 (kabul betiği tabanı dokunulmamış ağaçta 37 PASS / 169 FAIL; 206 ölçüt) → kullanıcı onayı (AskUserQuestion 2026-11-16, önerilen seçenek): 18
> dosyanın silinmesi, 9 dosyanın taşınması, 16 ekran metni (M1–M16), kod koşusu; yerel commit, push yok.
> **Plan sapmaları (kartla birlikte onaylandı):** (a) migration adı `20261112180000_y3_yapay_zeka_izni.sql` (plan `…_y3_yapay_zeka_sms.sql` diyordu; SMS payı
> Y3-5b'de daha büyük damgayla); (b) F1 — katalog EŞZAMANLI ve yereldir (plan "yerel `Promise` + aynı `queryKey`" diyordu): sorgu katmanı, "yükleniyor"
> iskeleti ve "yüklenemedi" durumu kalktı (kaynağı kalmadı); sayfanın durumları yetkisiz · içerik · boş arama; (c) plan "3 sekme → 1 Konular" diyordu —
> kullanıcı kararıyla sekme çubuğu tümden kalktı; (d) F3 — tüketicisi kalmayan kod silindi (`ekranHaritasi`, `konuBul`; Resmî Yazı "Yazının Amacı" alanı;
> Hatırlatmalar "Mesaj Tonu" seçimi; yalnız üretim hatalarını eşleyen üç sözlük); (e) F4 — `/assistant` → `/help` (hedefteki sekme kalktı; sayfa `sekme`
> parametresini okumaz); (f) F5 / F6 — maskeleme ikizleri (`_shared/redaksiyon.ts`, `packages/shared/src/redaksiyon.ts`) ve yaşayan dokuz sunucu
> dosyasındaki 15 yorum satırı Y3-5b'ye kaldı (plan `packages/shared/src/redaksiyon.ts`in silinmesini tek koşuya yazmıştı); (g) F7 — ortak sekme çubuğunun
> TEK e2e testi (kaydırma çubuğu) Veliler sayfasına taşındı (e2e sayısı 11 aynı); (h) plan `yardim-konu-sec` / `yardim-mantik` testlerini "yerel modüle"
> yazmıştı — ikisi de silinen programın soru yanıtlama mantığını ölçüyordu, programla birlikte silindi; yalnız içerik testi taşındı (38 → 38; + "ithal
> sınırı" 2 test, F9); (i) F14 — iki sütun 1024 pikselden (`lg:`); önceki sayfa yan sütunu 1280'den (`xl:`) ayırıyordu; (j) F16 — `ui:dugme` koşu öncesi
> tabanla karşılaştırmalı ölçüldü (plan "temiz" diyordu; tabanda bilinen 4 + 4 satır var).
> `wf_cfbe1dc1-e93` (HEAD `cb633b58` temiz; args 133 373 bayt — `plan` 69 497 karakter; JSON-kaçışlı parçalar hâlinde okunup aktarıldı, çağrıdan sonra oturum
> dökümündeki girdi dosyayla karşılaştırıldı: birebir [gorev 5 139 kr · kapsam 92 · kabul 11 · yasak 7]; bölme ajanının isteminde kart tam [128 572 kr,
> `undefined` 0]; "Script file" = depo betiği): **4 ajan** (böl → A ‖ B → denetim), 949 araç çağrısı, 79 dk, 2,33 M token. Bölümleme İLK denemede geçerli:
> **A 37 / B 55** (kesişim 0, birleşim = kapsam 92) — A: izin anahtarı + migration + pgTAP, üç ekranın üretim sökümü ve dört testi, program sayısı ve ikiz
> bekçileri, kendi payına yorum süpürmesi, iki e2e, belgeler; B: İLK İŞ 18 silme + 9 taşıma + 4 `rmdir` (F13), Yardım Merkezi (içerik, yerel veri katmanı,
> metinler, sayfa, konu listesi, yan sütun), kabuk (üst çubuk, eski adres), testleri, eşikler, yardım e2e'si. Bölme notları — EKSİK BEKÇİ: yalnız CLAUDE.md
> damga satırı (YASAK dosya; Fable C11 adımı); SAYI DENETİMİ: plan sayıları DOĞRU, düzeltme yok; taşıma kaynaklı kalıntı: taşınan içerikte 6 geniş desen +
> 10 düzyazı satırı taşımayla `apps/web/src` altına düşer (K2 tabanı 749 bunları saymaz) → B kartı temizler; dayanıklılık: `sentry-ctx-guard` `reportError(`
> 16 → 14 (eşik ≥ 10), `abonelik-kalinti-bekcisi` sunucu kökü tabanı 40 → ölçülen 42, `design-guard` `UPPERCASE_IZIN`deki Resmî Yazı penceresinde `uppercase`
> 3 → 2 (bayatlık testi yeşil kalır); ara durum sırası: A'nın program sayısı testi B'nin silmelerine bağlı → A onu EN SON, `ls -d supabase/functions/*/` 18
> görüldükten sonra koşar; e2e riski: yardım testindeki `/functions/v1/` dinleyicisi giriş akışını saymasın diye girişten SONRA bağlanır.
> **Denetim tur 0 (Opus; 21 komut — Fable kabul betiğinin kopyası veritabanı ve test sayımlarıyla 230 PASS / 0 FAIL; `tsc --noEmit` + `npm run typecheck` 0;
> lint 0; A hedefli 19 dosya / 354 test, B hedefli 16 dosya / 516 test; tam vitest 421 / 7 947; `test db` 119 / 5 475; değişen 92 yol iki kartla birebir;
> migration gövdesi katalogla birebir, ACL ve nitelikler korunmuş; yardım içeriği yalnız `features/help/api.ts` üzerinden ve yalnız `/help` rotasından ithal)
> KABUL** — kritik / yüksek 0; orta 1 (Fable bulgusu): Sonnet-B üç "kırmızı-önce" deneyini depo İÇİNDE yaptı (`konu-listesi.tsx`, `yan-sutun.tsx`,
> `features/help/api.ts` Edit ile geçici bozulup geri alındı; son durum deney öncesiyle aynı — md5 ile doğrulandı) ve paralel koşan Sonnet-A o anda içerik
> testinin "ithal sınırı" iddiasını bir an kırmızı gördü; B ayrıca Fable'ın kabul betiğini koşturup türev `y3-5a-degisen-yollar.txt` dosyasını yeniden yazdı
> (etkisiz). Düşük 4: (1) `tests/routes/help.test.tsx`in üç sık sorulan testi düğmeyi sayfa düzeyinde arıyor — Sözleşme 4 "adlı bölgenin içinde" diyordu
> (bileşen doğru; bölge adı yalnız e2e'de ölçülüyor); (2) Sonnet-A raporunda C10 kanıt biçimi sapmaları (`| tail` kırpması, `2>/dev/null`, özetinde komutta
> olmayan ek ölçüm, hunk sayısı 26 yazılmış — gerçek 27); (3) Sonnet-B raporunda `exit` yankısız döngü; (4) Fable bulgusu — CLAUDE.md damga satırı
> `20261112180000`e çekilmeli (C11). Değerlerin hepsi denetçi tarafından yeniden üretildi. `engeller` iki raporda da boş; **devir yok**
> (`kartDisiYonlendirilen` boş); `betikBulgulari` 0; `fableBulgulari` 2 (kırmızı-önce süreci; damga satırı — ikisi de aşağıda giderildi).
> **Sonnet kararları (denetim onayladı):** A — `REMINDERS_METIN` hatalar grubu kalkınca tüketicisiz kalan `HATA_GENEL` sabiti de çıkarıldı (`noUnusedLocals`);
> `reminders/api.ts`te silinen programı anan iki karşılaştırma yorumu düz anlatıma çevrildi (kart yalnız örnek adları saymıştı; K2 taraması kapsıyordu);
> `teknik-mimari.md` §5.2 "Yazı taslağı araçları" satırı işaretlenip beş rol hücresi "—" yapıldı, §3.1'e "Yardım Merkezi konu rehberi → istemci (ağ çağrısı
> yok)" satırı eklendi; belgede 27 hunk, yedi `KALDIRILDI (Y3-5a, 2026-11-16)` işareti, canlı bölüm sınırları 862 / 4774 / 4927 / 5080 / 7561 / 7720 / 7764
> (koşu başı 866 / 4776 / 4929 / 5082 / 7581 / 7740 / 7784). B — `soruSec` tanınmayan konu kimliğini `konuyuBul` ile yok sayar (eski korumanın karşılığı);
> odak etkisi başlık düğmesini CSS seçiciyle değil `aria-controls` değerini karşılaştırarak bulur (adres parametresinden gelen kimlik geçersiz seçici
> üretmesin); yan sütun kartında `CardTitle`a `pb-2` (eski başlık boşluğu). Test sayıları: sayfa testi 34 → 26, yerel katalog testi 28 → 18, içerik testi
> 38 → 38, Resmî Yazı 20 → 18, hatırlatma veri katmanı 12 → 10, Hatırlatmalar sayfası 20 → 16, Gelişim sekmesi 17 → 14, program sayısı bekçisi 94 → 86,
> maskeleme ikizi 32 → 30; pgTAP 5 474 → 5 475; `.skip` / `.todo` yok.
> **Fable kararları (koşu sonrası):** F17 — düşük bulgu (1) [sayfa testinde bölge kapsamı] Y3-7 süpürmesine devredildi (üç satırlık test düzeltmesi, test
> sayısı değişmez; bölge adı bugün e2e'de iki seçiciyle ölçülüyor ve geçiyor; ayrı düzeltme koşusu açılmadı — Y3-4b F12 emsali). F18 — dağıtım betiğinin
> ortak "kırmızı-önce" kuralı düzeltildi (ayrı chore commit'i `5e06a52c`, ana commit'ten SONRA): kural "Edit ile tersinir geri al + geri yükle (md5 ile
> doğrula)" yolunu açık bırakıyordu ve kartın "depo DIŞINDA kopya" ölçütüyle çelişiyordu (Y3-4b'de aynı sapma görülüp yalnız karta yazılmıştı — yetmedi);
> yeni kural: depo dosyası GEÇİCİ değiştirilmez; kırmızı (a) doğal sırayla (test, onu yeşile çevirecek değişiklikten önce koşulur) ya da (b) depo dışı
> kopyada üretilir, ikisi de olanaksızsa "kırmızı üretilmedi: <neden>" yazılır; denetime 3b adımı eklendi (ihlal = orta bulgu). `betik-sinama` yeni S26
> senaryosunun 11 kontrolünden sekizi önce eski betikte kırmızı görüldü (144 geçti / 8 kaldı), yeni betikte 152 / 0; `gecmis-oynat` 86 koşu aynı / 0 fark.
> F19 — CLAUDE.md damga satırı (`20261112170000` → `20261112180000`) ana commit'e alındı (kabul betiği son kez bu düzenlemeden ÖNCE koşuldu: betik
> CLAUDE.md'yi Sonnet'ler için yasak yol sayar).
> **Kapılar (Fable):** kabul betiği `y3-5a-kabul-olc.sh` test sayımlarıyla **224 PASS / 0 FAIL** (dokunulmamış ağaçta 37 / 169'du), veritabanı ölçütleriyle
> 212 / 0, commit'ten hemen önce yeniden 206 / 0 — K1 0 dosya · K2 0 satır [taban 749 satır / 51 dosya; muaf iki dosyada 5 satır] · K2b tam 1 satır
> (`tests/routes/help.test.tsx`) · K3 izinli beş dosyayla birebir · sunucu kökü 0 [taban 45; muaf dokuz dosyada 15 satır — Y3-5b] · README 332 / 332; `npm run
> typecheck` 0; lint 0; tam vitest **421 dosya / 7 947 test** (106 s; Y3-4b 427 / 8 217); build 0 (4 524 modül) + bundle **254,55 KB** (bütçe 296; Y3-4b
> 254,60 — 79 konuluk rehber giriş paketine SIZMADI: yalnız `help-*.js` yığınında, 54,72 kB / gzip 12,27 kB) + `check:headers` temiz; `deno check` kalan 18
> programın tümü 0; `db reset` (276 migration + tohum) + `test db` **Files=119, Tests=5475, PASS**; veritabanı ölçütleri: `assistant.use` anan `public` işlev
> 0, `public` işlev 217, `role_can` ACL'si değişmedi, gövde koşu başı EKSİ tek satır, son migration `20261112180000`, gövdesinde `sms` geçen işlev 4
> (değişmez — Y3-5b); `supabase stop` + `start` (silinen programlar edge runtime'dan düştü); tam e2e **28 dosya / 60 test PASS** (İLK koşu, 4,6 dk; hemen
> öncesinde `db reset` + `test db`; teardown 32 okul / 43 hesap; kura testinin dakika yarışı bu kez görülmedi); düğme taraması (F16; `db reset` + dört rota,
> dört rol): taban 10 rota · 23 sekme · 433 kontrol · 162 tıklama → son 10 rota · 14 sekme · 393 kontrol · 151 tıklama; sıkı bölümlerde yeni satır 0
> (**TEMİZ**); tıklama sonrası ağ / konsol hatası 2 → 0 (kalkan ikisi üretim düğmesinin 503 yanıtıydı); devre dışı kontrol 10 → 5 (kalkan: dört "Sor" + bir
> "Gönder"; "Taslağı Kaydet" / "Yayınla" satırları yalnız sekme adı değiştiği için yeni görünür); etkisiz tıklama 4 ve tıklama hatası 4 aynen (bilinen:
> sekme kaydırma okları, `/fees` satır içi düzenleme).
> **Görsel tur (gerçek tarayıcı; geliştirme sunucusu 5173, taze `db reset`; tohum hesapları — yönetici, öğretmen, muhasebe, veli; 1280 × 800, 1100 × 700,
> 1024 × 768, 390 × 844; açık + koyu tema; 67 ölçüm, 32 ekran görüntüsü):** (1) Yardım Merkezi, yönetici 1280: sekme çubuğu yok; "Konular" bölgesi 643 px
> (iki grup sütunu) + "Sık sorulanlar" bölgesi 309 px yan yana; 39 konu satırı, 6 sık sorulan; açıklama M1; iskelet 0; açılışta ağ / konsol hatası 0; yatay
> taşma yok. Arama "yoklama" → 5 konu, "tahsilat" → 2 konu (anahtar sözcük); boş arama → M2 iletisi, yan sütun yerinde. Arama doluyken sık sorulana
> tıklama: arama temizlendi, adres `/help?konu=yonetici-yoklama`, tek açık satır, odak konu başlığında ve görünür. Klavyeyle (Enter) seçimde odak halkası
> başlıkta görünüyor (`:focus-visible`, 2 px çerçeve; açık + koyu); aramadan sonra Tab sırası konu başlıkları (DOM sırası = görsel sıra). (2) 1100 ve 1024:
> iki sütun korunuyor (1024'te konular 472 px TEK sütun + sık sorulanlar 224 px); uzun sorular iki satıra sarıyor (61 px), taşma yok. (3) Koyu tema: aynı
> düzen. (4) Öğretmen: sekme adı "Gelişim Raporu" (M9); sekmede bilgi notu M10, etiketler Öğrenci / Dönem başlangıcı / Dönem bitişi / "Rapor metni" (M11),
> boş metinde "Taslağı Kaydet" ve "Yayınla" kapalı, üretim düğmesi yok (koyu tema ve 390 px'te de; taşma yok); yardım sayfası 19 konu + 5 sık sorulan +
> "Çözülmedi mi?" kartı (M16, personel metni). (5) Veli 390: konular üstte, "Sık sorulanlar" + "Çözülmedi mi?" (M16, veli metni + "Mesajlar ekranını aç" →
> `/portal/parent/mesajlar`) altta; sık sorulan sonrası `/help?konu=veli-odemeler`, açılan konu görünür alanda; yatay taşma yok. (6) Muhasebe: 8 konu + 5
> sık sorulan. (7) `/assistant` → `/help`; eski yer imi `?sekme=konular&ekran=/children` ve üst çubuk yardım düğmesi (`/help?ekran=%2Fchildren`) aynı konuyu
> ("Öğrenci kaydı ekleme ve listeleme") açık getiriyor. (8) Resmî Yazı penceresi (Aidatlar satır eylemi + öğrenci detayı; açık + koyu): tek etiket
> "Açıklama Metni" (M4), yer tutucu M3, boş metinde "Kopyala" kapalı → metin yazılınca açık; "Yazının Amacı" ve üretim kutusu yok; pencerede taşma yok.
> (9) Hatırlatmalar: etiket "Hatırlatma metni" (M6), yer tutucu M5; boş metinde "Yazdır / PDF" ve "Kopyala" kapalı → metin yazılınca açık; "Mesaj Tonu" ve
> üretim düğmesi yok; tur boyunca ağ / konsol hatası 0. Tur gözlemleri (ön-mevcut; bu koşunun işi değil): Hatırlatmalar'da "SMS — Yakında" ve "WhatsApp —
> Yakında" düğmeleri duruyor (Y3-5b / Y4 devri); Gelişim Raporu'nda dönem verisi yokken "Bu dönemde henüz yoklama/karne verisi yok." uyarı tonunda
> (modül Y4'te kalkar); Öğretmen Odası sekme çubuğunda Gelişim sekmesinin ışıltı ikonu duruyor (Y4). İlk tur betiğinde iki seçici tutmadı (Resmî Yazı satır
> düğmesinin erişilebilir adı küçük harfle "… için resmî yazı hazırla"; Hatırlatmalar satırı liste öğesi değil düğme) → iki ekran ek turla ölçüldü.
> Commit sırası: ana commit `debfeee5` → araç düzeltmesi `5e06a52c` (Y3-4b dersi 14: araç düzeltmesi ana commit'ten SONRA). Sahnelenen 93 yol = kapsam 92 +
> CLAUDE.md (`--no-renames`); git günlüğü yeniden adlandırma algısıyla 84 girdi gösterir (+934 −7 037; dokuz taşıma).
> **Kapsam dışı / ön-mevcut bulgular (bu koşunun gerilemesi değil; Y3-7 süpürmesi):** `tests/shared/permissions.test.ts`teki `reminders.use` yorumu "yalnız
> owner/admin" diyor (matriste accounting de var); `features/reminders/components/hatirlatma-listesi.tsx` başlık yorumunda eski "aria-pressed toggle" anması;
> `features/help/icerik/sss.ts` ve `konular-veli.ts` başlık yorumlarında eski iş bölümü anması ("Sonnet-A'nın altı zorunlu kimliği").
> **Devirler:** Y3-5b — `supabase/functions/_shared/redaksiyon.ts` + `packages/shared/src/redaksiyon.ts` (yapay zekâ belirteç yardımcıları `AD_BELIRTEC` /
> `belirtecCoz`, başlık yorumlarındaki silinen program atıfları) ve `tests/shared/redaksiyon.test.ts`in belirteç testleri; yaşayan dokuz sunucu dosyasındaki
> 15 yorum satırı (F6) ve `manage-child/index.ts` yorumundaki silinen dosyaya satır numaralı atıf; `lib/sentry.ts` `VERI_TOPLAMA.genAI` satırı; Hatırlatmalar
> ve Belgeler tebligat penceresindeki SMS yer tutucuları; yardım konusu `yonetici-devamsizlik-uyarilari` adımındaki "Onayla ve gönder"; migration damgası
> `20261112180000`den BÜYÜK (CLAUDE.md damga satırı orada ikinci kez değişir); `tests/abonelik-kalinti-bekcisi.test.ts` sunucu kökü kör tarama tabanı 40,
> ölçülen 42 (pay 2 — sunucu kökünden dosya silen her kart yeniden değerlendirir); `sentry-ctx-guard` `reportError(` 14; **açık kullanıcı sorusu:** SMS
> kalkınca yeni okulun varsayılan uyarı kuralları (5 gün + 10 gün resmî yazı mı, yalnız 10 gün mü — K-Y3-9 lafzı ilki). Yeni tabanlar: vitest 421 / 7 947,
> taranan `.ts` / `.tsx` 1 143 (eşik TAM sınırda), features `messages.ts` 45 (TAM sınırda), Edge Function 18 / `_shared` 15, `PERMISSIONS` 31, `role_can`
> 30 anahtar, pgTAP 119 / 5 475, migration 276, bundle 254,55 KB, e2e 28 / 60. Y3-6 — `_shared/rate-limit.ts` yorumu, `teknik-mimari.md` §8.9. Y3-7 — F17
> (sayfa testinde bölge kapsamı) + yukarıdaki kapsam dışı liste + `docs/runbooks/restore.md`deki model anahtarı satırları + `packages/shared/src/
> communication.ts` ve `components/layout/messages.ts` tarihçe yorumlarındaki eski özellik adı ("Konular sekmesinde açar" cümlesi dahil); Hatırlatmalar
> "WhatsApp — Yakında" ve Duyurular "Toplu İletişim — Yakında" metinleri (Y4 ile birlikte metin kararı). Y4 — gelişim raporu modülünün tamamı (K-YW-17;
> sekme ikonu ve "veri yok" uyarısı dahil), rol bazlı yardım kataloğunun tek kataloğa inmesi. Y7 — hazır şablon metinler (K-Y3-4); `communication_logs`
> `'uretildi'` eylem değeri (üreticisi kalmadı; eski satırlar için etiket haritasında kalır). Y8 — iş akışı dosyalarındaki model anahtarı gizlileri (varsa).
> Y10 — `teknik-mimari.md` §16 ve hukuki metinlerdeki yapay zekâ sağlayıcısı anlatımı (K-YW-53); canlı bölümlerdeki sekiz TARİHSEL satır. Y3 kapanışı
> (Fable) — `teknik-mimari.md` §1 / §19 satırları, yol haritası "Y7 (5) yardım kataloğu" maddesinin daraltılması.
> **Dersler:** (1) **Kural ↔ kart çelişkisinde Sonnet dağıtım betiğinin ortak kuralını izler:** kartın sıkılaştırdığı kural (kırmızı-önce depo dışında)
> betikteki izinle çelişiyorsa DÜZELTİLECEK yer betiktir; Y3-4b'de aynı sapma "karta yazılır" dersiyle kapatılmış, bu koşuda yinelenmişti. (2) Ölçüm tek
> koşuyu çok büyük gösteriyorsa (≈ 145 yol, iki bağımsız eksen) bölme önerisi kart YAZILMADAN kullanıcıya götürülür; yarım kart iki tur doğrulamayla tek
> koşuda (tur 0) kapandı. (3) İki turlu kart doğrulaması yine karşılığını verdi: 1. tur 8 yüksek (ulaşılamaz hedef, ölçüt ↔ istenen test çelişkisi, eksik
> e2e seçicisi, Türkçe büyük harf), 2. tur 0 yüksek ama iki ürün kusuru (dar aralıkta üç sütun; sabitlenmemiş düğme seçicisi → adlı bölge). (4)
> Yönlendirici adres değişimini ayrı işlemede işler: "tıkla → adres değişir → odak taşı" sözleşmesinde etki HEM isteğe HEM sonuca (açık konu) bağlanır;
> yalnız isteğe bağlı yazım sondada kırmızıydı. (5) Yeni rota içeriği için "ithal sınırı" testi + build ölçümü birlikte yazılır: test kuralı, build sonucu
> (içerik yalnız rota yığınında; giriş paketi 254,60 → 254,55 KB) kanıtlar. (6) **10 dakikayı aşan kapı zinciri Bash arka planında başlatılmaz** (ders
> hafızada yazılıydı, yine de zincir önce yanlış başlatıldı): durdurulan Git Bash zincirinin çocuk süreçleri yetim kalıp çalışmayı sürdürdü (`tsc.exit` 127,
> ardından lint / vitest) → `taskkill /F /T`, yarım `.exit` / `.log` dosyaları silindi, zincir PowerShell `Start-Process` ile ayrık yeniden başlatıldı.
> Kapı betiğinin başlığına "ayrık başlat" komutu yazılır. (7) Görsel tur betiğinde erişilebilir ad seçicileri ürün metninden BİREBİR alınır (büyük / küçük
> harf dahil) ve satır seçicisi ölçülen DOM'dan yazılır; ilk turda iki ekran ölçülemedi, ek tur gerekti. Odak sözleşmesi fareyle değil KLAVYEYLE de ölçülür
> (fare tıklamasından sonra tarayıcı odak halkasını çizmez — halka yalnız klavye ölçümünde görünür). (8) Kabul betiği Sonnet'lerce de koşulabiliyor
> (Sonnet-B iki kez koştu; yararlı) — betik türev dosyalarını sabit ada yazmamalı (süreç kimlikli geçici ad) ki paralel iki okuyucu birbirinin dosyasını
> ezmesin. (9) Koşu tarihi yer tutucusu (`__TARIH__` + tarih dosyası) düzeni kalıcıdır: üreteç yazar, kabul betiği okur. (10) Düğme taraması demo verisini
> değiştirir: görsel turdan ÖNCE yeniden `db reset`; kapı sırası `db` → `kabuldb` → `yigin` → `e2e` → `dugme` → (reset) görsel tur.

> **Koşu kaydı Y3-5b (2026-11-16) — KAPANDI, tek koşu, kabul tur 0, devir 0; commit `6aece1e3` (81 yol: 67 değişen [66 kapsam yolu + CLAUDE.md] + 9 silinen + 5 yeni; +1 772 −2 991).**
> **Kullanıcı kararları (AskUserQuestion 2026-11-16; üçü de önerilen seçenek):** (1) yeni okulun varsayılan uyarı kuralı YALNIZ 10 gün → resmî yazı (5 günlük
> kural ve SMS şablonu varsayılan gelmez — K-Y3-9 (a) lafzından sapma; Y3-5a kaydındaki açık soru böyle kapandı); (2) Hatırlatmalar'daki "Gönderim Kanalı" satırı
> TÜMÜYLE kalkar ("SMS — Yakında" + "WhatsApp — Yakında" düğmeleri ve başlık; WhatsApp yer tutucusu Y4'e bırakılmıştı, öne çekildi); (3) kart onayı — 8 dosyanın
> silinmesi + 1 test dosyasının taşınması, ekranda değişen 10 metin (M1–M10), aşağıdaki plan sapmaları; yerel commit, push yok.
> Kart TASLAK 1 (Fable kararları F1–F16, metin kararları M1–M8; kapsam 77 yol; kabul betiği 115 ölçüt) → yapımcı denetimi `wf_62403225-f6f` (Opus sonda ‖ Sonnet
> eksiklik ‖ Sonnet tutarlılık; yüksek 8 [örtüşenler ayıklanınca 5] / orta 18 / düşük 33 — hepsi işlendi. Yüksekler: veritabanı gövde karşılaştırması birebir doğru
> migration'da bile kırmızı verirdi [`psql -At` çıktısı sonda iki satır sonu taşır → karşılaştırma sondaki satır sonlarından arındırılarak, iki yönde sınandı];
> M5 kapsam DIŞI `tests/features/sayfa-aciklama-uzunlugu.test.ts`i kırıyordu [Fable benzetimi metin kararlarını uygulamadığı için görmemişti → kapsama]; pgTAP
> 64'te girdisinde `'sms'` taşıyan RPC negatifleri yeni gövdede kanal / tip kapısında düşüp hedefledikleri SONRAKİ kapıyı ölçmez olacaktı [sahte yeşil →
> "maskeleme yasağı": 64'te `'bildirimTipi','sms'` ve `'tip','sms'` TAM birer kez, yalnız iki zorunlu negatif]; ortak modül testindeki "üçlü eşitlik"in
> üçüncü ayağı yeni migration'da boşa düşecekti [→ `v_allowed` satırını ayrıştırır]; kapalı silme listesi ortak şemada KORUNAN `resmi_yazi` şablon tipi dalının
> tek negatifini sildiriyordu [→ uyarlanır]) → TASLAK 2 (kapsam 80 = 8 silinen + 1 taşınan [2 yol] + 4 yeni + 50 değişen + 16 yalnız yorum; F17, F18; M9–M11;
> yeni tarama K4 — içinde `sms` geçen sözcük kümesi TAM üç izinli sözcük; belge deseni ayrıştırıldı [`saglayici_hatasi` belgede ilgisiz satırlara takılıyordu];
> kabul betiği 130 ölçüt) → ikinci doğrulama `wf_994ca561-96b` (Opus sonda ‖ Sonnet izleme ‖ Sonnet tutarlılık; yüksek 0 / orta 1 / düşük 19 — hepsi işlendi;
> ilk turun 59 bulgusundan 57'si "giderildi", 2'si bilinçli kabul; hedef benzeri benzetimde kabul betiği 127 PASS / 3 FAIL [üçü benzetim artefaktı]; pgTAP
> emsal kopyaları dört işlev yeni gövdeyle kuruluyken geri alınan işlemde 130 / 58 / 120 / 184 / 25 iddiayla geçti) → TASLAK 3 (**M11 ÇIKTI:**
> `ATTENDANCE_ALERT_METIN.ayarlar.aciklama` hiçbir ekranda kullanılmıyor → metin kararları M1–M10, anahtar Y3-7'ye; pgTAP yorum ve etiket desenleri; migration
> başlığı deseni; ortak modülde eski migration'a satır numaralı atıf TAM 1) → fark denetimi `wf_081ec35d-2c3` (Opus ‖ Sonnet, yalnız TASLAK 2 → 3 farkı;
> yüksek 0 / orta 0 / düşük 9 — işlendi) → kesin kart (F1–F18, M1–M10, Sözleşme 1–12; kabul betiği 134 ölçüt, dokunulmamış ağaçta 33 PASS / 101 FAIL) →
> kullanıcı onayı.
> **Plan sapmaları (kartla birlikte onaylandı):** (a) migration adı `20261112185000_y3_sms.sql` (plan tek migration `…180000_y3_yapay_zeka_sms.sql`
> diyordu; a yarısı `…180000_y3_yapay_zeka_izni.sql` ile kapanmıştı); (b) F2 — plan "mevcut `'sms'` satırları `resmi_yazi`" diyordu: VERİ DÖNÜŞÜMÜ YAZILMADI
> (K-YW-2; `'sms'` satırı hiçbir ortamda yok), migration YALNIZ `db reset` ile uygulanır ve sonunda altı maddelik son denetim bloğu vardır (şablon / kural /
> uyarı tablosunda `sms` satırı, gövdesinde `sms` geçen işlev, nitelikler, işlev sayısı 217 — tutmayan madde migration'ı düşürür); CHECK değer listeleri
> DEĞİŞMEZ (enum kuralı); (c) yeni okulun varsayılanı tek kural (kullanıcı kararı 1); (d) F7 — Eksik Evrak Yazısı penceresinde "İletişim Kanalı ve Biçimi"
> satırı kalktı (SMS seçeneği düşünce tek seçenek kalıyordu); (e) F12 — plan `apps/web/.env.example`i bu koşuya yazmıştı: `.env.example` ve `.github`
> gizlileri Y8'e, hata gönderimi paketleri + `_headers` CSP satırı + `check-security-headers.mjs` Y7'ye (K-YW-12, K-Y3-6), `supabase/config.toml`
> dokunulmadı; (f) F17 — sunucu programı kısa mesaja özgü iki kolona (`test_modu`, `saglayici_yanit`) artık yazmaz; kolonlar şemada kalır (Y5); (g) F13 —
> ad anma kuralı: düşen kod adları altı kökte iki muaf dosya dışında hiçbir satırda kalmaz, "Sentry" ve "SMS" sözcükleri yalnız izinli dosya listelerinde
> (beş + altı dosya); (h) maskeleme: ortak kopya (`packages/shared/src/redaksiyon.ts`) silindi, sunucu kopyası yalnız `redakteEt` taşır, davranış testi
> `tests/functions/redaksiyon.test.ts`e taşındı (30 → 14; belirteç, ikiz eşitliği ve kaynak bekçisi blokları düştü); (i) `teknik-mimari.md` §8.8 "Hata
> günlüğü" olarak yeniden yazıldı.
> **Yerel veritabanı kazası (kart hazırlığında; onay iletisinde kullanıcıya raporlandı):** benzetim gövdelerini döken Fable aracının ilk sürümü Bash
> heredoc ile yazıldı → ters bölüler yutuldu → `psql` meta komutları düz SQL'e döndü, `begin;` çalışmadı → benzetim migration'ındaki dört `create or replace
> function` yerel geliştirme veritabanına KALICI yazıldı. Aynı oturumda geri kuruldu (`y3-5b-t2-govde-geri-al.mjs --uygula`; dört işlev koşu başı katalog
> dökümleriyle bayt bayt aynı, gövdesinde `sms` geçen işlev 4 / 217, ACL aynı); depo dosyası değişmedi, kod koşusu temiz `db reset` üstünde koştu. Araç meta
> komutsuz yeniden yazıldı (seçenekler komut satırından, `begin;` ilk deyim, BEGIN / ROLLBACK yanıtı doğrulanır, koşudan sonra katalog karşılaştırması).
> `wf_80eb8a77-784` (HEAD `2ec73775` temiz; args 114 KB — `plan` 70 296 karakter; JSON-kaçışlı parçalar hâlinde aktarıldı, çağrıdan sonra oturum dökümündeki
> girdi dosyayla karşılaştırıldı: birebir [gorev 4 927 kr · kapsam 80 · kabul 11 · yasak 7]; "Script file" = depo betiği): **4 ajan** (böl → A ‖ B → denetim),
> 889 araç çağrısı, 92 dk, 2,51 M token. Bölümleme İLK denemede geçerli: **A 29 / B 51** (kesişim 0, birleşim = kapsam 80) — A: migration + beş pgTAP dosyası,
> yerel hata günlüğü ve on programda 13 çağrı, uyarı programının SMS sökümü, maskeleme tek kopya + taşınan test, sunucu yorum süpürmesi; B: İLK İŞ altı silme,
> istemci başlatıcısı + derleme eklentisi, ortak modül (kanal üç / şablon tipi tek değer), uyarı veri katmanı + metinler + üç bileşen + ayar sayfası + ayar
> dizini (39 → 38), Hatırlatmalar / Eksik Evrak / Duyurular / yardım, yeni kalıntı bekçisi, testler, e2e fikstürü, belgeler. Bölme notları — EKSİK BEKÇİ: yalnız
> CLAUDE.md damga satırı (YASAK dosya; Fable C11 adımı); SAYI DENETİMİ: plan sayıları DOĞRU, düzeltme yok (vitest 7 947 − 57 − 16 + 16 − 5 − 2 − 3 − 1 = 7 879;
> pgTAP 518 → 517; kör tarama 1 143 − 7 + 2 = 1 138, yalnız A'nın silmesi ile yeni testi arasındaki pencerede 1 137); bölme Opus'u A'nın hedefli listesine yedi,
> B'ninkine iki regresyon testi ekledi (sunucu kaynağını okuyan bekçiler); kapsam dışı tüketiciler ölçüldü (`features/data-export/paketler.ts` bilinmeyen kanal
> değerini ham döndürür — derleme ve test etkilenmez; `routes/children/detail.tsx` derlenir).
> **Denetim tur 0 (Opus; 28 komut — Fable kabul betiği test ve veritabanı ölçütleriyle 156 PASS / 0 FAIL; `tsc --noEmit` + `npm run typecheck` 0; lint 0; A
> hedefli 17 dosya / 643 test, B hedefli 33 dosya / 946 test; tam vitest 418 / 7 879; `deno check` 18 program; `db reset` + katalog ölçümü 7 / 7; `test db`
> 119 / 5 474; değişen 80 yol iki kartla birebir; dört işlevin katalog gövdesi beklenenle bayt bayt aynı; pgTAP dosyaları yorumlar ayıklanınca emsalle aynı
> [tek fark 64'te bir sütun adı]; on altı yalnız-yorum dosyasında kod farkı yok; arayüz metni yalnız M1–M10) KABUL** — kritik / yüksek / orta 0; düşük 4:
> (1) Fable bulgusu — CLAUDE.md damga satırı `20261112185000`e çekilmeli (C11); (2) süreç sapması — Sonnet-A, pgTAP "kırmızı-önce" kanıtı için HEAD
> sürümündeki beş dosyayı `git show … | docker exec -i … psql` ile doğrudan yerel veritabanında koşturdu (kart veritabanına `db reset` / `test db` dışında
> yazan komutu yasaklıyordu; dosyalar `begin … rollback` içinde olduğundan kalıcı etki yok — denetçi `db reset` + katalog + `test db` ile doğruladı) ve iki
> geçici dosyayı scratchpad yerine Git Bash `/tmp` dizinine yazdı (silinmiş); (3) Sonnet-A raporunda C10 kanıt biçimi sapmaları (`echo exit` eksikleri, bir
> `| tail` kırpması); (4) Sonnet-B raporunda birebir koşturulamayan kanıt komutları (yer tutucular, tanımsız kabuk değişkenleri). Değerlerin hepsi denetçi
> tarafından yeniden üretildi. `engeller` iki raporda da boş; **devir yok** (`kartDisiYonlendirilen` boş); `betikBulgulari` 0; `fableBulgulari` 1 (damga satırı).
> **Sonnet kararları (denetim onayladı):** A — pgTAP'ta silinen üç iddia kapalı listeyle birebir (62 #69 varsayılan SMS şablonunun belirteçleri; 64 #96 SMS
> içeriği 500 karakter pozitifi; 64 #100 SMS şablonunda `[Veli Adı]` reddi), eklenen iki iddia (63 #42b doğrudan yazılmış etkin SMS kuralı uyarı ÜRETMEZ —
> çok sayıda çocuk eşiği aşarken, boş kümeden sahte yeşil değil; 64 #73b `bildirimTipi=sms` reddi), yeniden amaçlanan iki negatif (64 #95 `tip=sms` reddi;
> #73 etiketi); 64'te `tmpl_sms_d` sütunu `tmpl_resmi_d` oldu (yanıltıcı ad kalmasın); 72 ve 80'de uyarı satırlarının kanal değeri emsaldeki gibi `'sms'`
> bırakıldı (tablo kısıtı dört değeri kabul eder; sayaç iddialarının konusu değil); silinen iddiaların yerine kısa "düştü" notu, numaralar yeniden verilmedi.
> B — test sabitleri yeniden adlandırıldı (`RULE_ILK_ID`, `SABLON_HARITADA_YOK_ID`); ayar sayfası testinde fikstür iki resmî yazı kuralı taşır (yalnız arayüz
> davranışı sınanır; yeni okulun tek kuralı sunucuda ölçülür); "üçlü eşitlik" ve hata literali testlerinin kırmızısı depo DIŞI kopyada gösterildi (doğal sıra
> olanaksızdı — A'nın dosyaları hazırdı); `teknik-mimari.md`de 42 işaretsiz satıra ek olarak §7.2g notu ve §7.4'teki dört işlev satırına Y3-5b ekleri. Test
> sayıları: ortak modül 50 → 45, uyarı veri katmanı 31 → 29, uyarı metinleri 12 → 12, uyarı sayfası 21 → 18, ayar sayfası 13 → 12, Hatırlatmalar 16 → 16,
> Evrak 76 → 76, taşınan maskeleme testi 30 → 14, yeni hata günlüğü testi 10, yeni kalıntı bekçisi 6; pgTAP 62: 131 → 130 · 63: 57 → 58 · 64: 121 → 120 ·
> 72: 184 · 80: 25; `.skip` / `.todo` yok.
> **Fable kararları (koşu sonrası):** F19 — düşük bulgu (2) dağıtım betiğinde giderildi (ayrı chore commit'i `2cc875fb`, ana commit'ten SONRA): ortak
> kuralın (b) "depo dışı kopya" yolu veritabanı testi için sınır koymuyordu, kartın veritabanı yasağıyla örtüşüyordu (Y3-5a dersi 1'in yinelenmesi: kural ↔
> kart örtüşmesinde düzeltilecek yer betiktir) → yeni cümle "Kartın YASAKLAR'ı bu iki yolu da bağlar: kartın yasakladığı komutla kırmızı üretilmez" + psql
> örneği + veritabanı testinde doğal sıra tarifi; denetimin 3b adımına karşılığı (ihlal = düşük bulgu; kalıcı etki ayrıca doğrulanır, kalmışsa yüksek).
> `betik-sinama` yeni S27 senaryosunun 11 kontrolünden yedisi önce eski betikte kırmızı görüldü (156 geçti / 7 kaldı), yeni betikte 163 / 0; `gecmis-oynat`
> 87 koşu aynı / 0 fark. F20 — düşük bulgular (3) ve (4) [kanıt biçimi] için düzeltme koşusu açılmadı: iddiaların tamamı denetçi ve Fable kapılarınca
> yeniden üretildi; sapma iki koşudur yineleniyor (Y3-5a, Y3-5b) → Y3-6 kartında C10 sadeleştirilir (aşağıda ders 6). F21 — CLAUDE.md damga satırı
> (`20261112180000` → `20261112185000`) ana commit'e alındı (kabul betiği son kez bu düzenlemeden ÖNCE koşuldu: betik CLAUDE.md'yi Sonnet'ler için yasak
> yol sayar).
> **Kapılar (Fable; zincir ayrık süreçte tek seferde, ilk denemede):** kabul betiği `y3-5b-kabul-olc.sh` test sayımlarıyla **149 PASS / 0 FAIL**
> (dokunulmamış ağaçta 33 / 101'di), veritabanı ölçütleriyle 141 / 0, commit'ten hemen önce (görsel turdan sonraki `db reset` üstünde) yeniden 141 / 0 —
> K1 0 satır · K2 / K3 yalnız izinli beş + altı dosya · K4 TAM üç izinli sözcük · sunucu kökü 0 (iki muaf dosya dışında) · README 329 / 329; `npm run typecheck` 0; lint 0; tam vitest **418 dosya /
> 7 879 test** (115 s; Y3-5a 421 / 7 947); build 0 (4 523 modül) + bundle **254,53 KB** (bütçe 296; Y3-5a 254,55 — başlatıcı zaten koşullu yükleniyordu) +
> `check:headers` temiz (kaynak haritası yayınlanmıyor; `dist` içinde `.map` 0); derleme çıktısında hata gönderimi kitaplığı yok (`sentry` geçen üç yığın:
> hukuki metin [K-YW-53], Supabase istemcisinin kendi uyarı dizgesi, exceljs'te rastlantısal alt dize), `netgsm` / `send-sms` / "Onayla ve gönder" 0;
> `deno check` 18 programın tümü 0; `db reset` (277 migration + tohum; son denetim bloğu düşmedi) + `test db` **Files=119, Tests=5474, PASS**; veritabanı
> ölçütleri 7 / 7: dört işlevin gövdesi beklenenle aynı, gövdesinde `sms` geçen `public` işlev 0 (koşu başı 4), `public` işlev 217, dört işlevin ACL'si
> değişmedi, son migration `20261112185000`, tohum okulunda şablon `resmi_yazi` + kural `10:toplam:resmi_yazi`, tablo kısıtları 2 / 4 / 4 değer (değişmedi);
> `supabase stop` + `start` (değişen programlar edge runtime'a yeniden yüklendi); tam e2e **28 dosya / 60 test PASS** (İLK koşu, 4,7 dk; hemen öncesinde
> `db reset` + `test db`; teardown 32 okul / 43 hesap; kura testinin dakika yarışı görülmedi); düğme taraması (`db reset` + bu koşunun dört rotası; yönetici,
> öğretmen, muhasebe): taban 6 rota · 3 sekme · 241 kontrol · 89 tıklama → son 6 rota · 3 sekme · 237 kontrol · 86 tıklama; sıkı bölümlerde GERÇEK yeni satır 0
> (**TEMİZ**) — karşılaştırıcının "yeni" saydığı tek satır, tabandaki "Hatalı & İptal" boş durum satırının M7 metniyle yeniden yazılmış hâlidir (kalkan ↔ yeni
> çifti; kartta öngörülmüştü, karşılaştırıcı çıkış kodu bu yüzden 1); ölü kontrol, etkisiz tıklama, tıklama hatası, tıklama sonrası ağ / konsol hatası 0 → 0;
> "Yakında" bilgisi: ayar sayfasındaki kanal seçeneklerinin "E-posta Yakında | Uygulama İçi Yakında" çifti iki kuraldan tek kurala indi; devre dışı kontrol
> 1 → 1 (öğretmende boş toplu "Eksik Evrak Yazısı" düğmesi).
> **Görsel tur (gerçek tarayıcı; geliştirme sunucusu 5173, taze `db reset` + üç bekleyen uyarı fikstürü [ikisi "gelmedi" kayıtlı, biri kayıtsız]; tohum
> yönetici hesabı; 1280 × 800 ve 390 × 844; açık + koyu tema; 77 ölçüm, 46 ekran görüntüsü + üretilen PDF):** (1) Devamsızlık uyarıları
> (`/attendance/alerts`; sayfa başlığı "Yoklama", bölüm başlığı "Devamsızlık uyarıları"): açıklama M5; sekmeler Bekleyen / Gönderilen / Hatalı & İptal; üç
> bekleyen satırda "Resmî Yazı" etiketi + "Yazıyı üret" + "İptal" — "Onayla ve gönder" düğmesi, TEST rozeti ve alıcısız uyarısı yok. **Başarılı üretim:**
> önizleme penceresi (672 × 631; şablon dolu, iki alan "sunucu tarafında otomatik doldurulur" notuyla) → "Yazıyı üret" → bildirim "Yazı üretildi." →
> Gönderilen sekmesinde satır "Gönderildi · Üretildi — elden teslim" + "Yazıyı indir"; ağ / konsol hatası 0. "Yazıyı indir" imzalı adresi açar: PDF 200 ·
> `application/pdf` · 23 448 bayt; belge gözle okundu (okul adı, kampüs, sayı, tarih, 12 devamsızlık tarihi, veli ve müdür imza blokları, KVKK notu;
> dokuz alanın tamamı dolu, Türkçe karakterler doğru). **Hata yolu:** "gelmedi" kaydı olmayan çocukta sunucu yazı üretmez (409) → bildirim M8 ("Yazı
> üretilemedi — kayıt "Hatalı & İptal" sekmesine taşındı. Sebep: …") → Hatalı & İptal'de satır "Hata" + M3 ("Yazı için gereken bilgiler okunamadı.") +
> "Yeniden dene"; beklenen tek 409 dışında ağ / konsol hatası 0. **İptal:** pencere (448 × 330; kalıcılık uyarısı, zorunlu not, boş notta "İptal Et"
> kapalı) → satır "İptal Edildi" + not; Bekleyen sekmesi boş durumu. (2) Ayarlar › Devamsızlık: "Bu sayfada" iki bağlantı; tek kural (10 / Toplam / Resmî
> Yazı / Resmî yazı şablonu); kanal seçenekleri TAM üç — "E-posta Yakında" ve "Uygulama İçi Yakında" kapalı, "Resmî Yazı" seçili; katlanır "Resmî yazı
> şablonu" bölümü (metin alanı, dokuz değişken, önizleme); iki "Kaydet" düğmesinin erişilebilir adları ayrı. (3) Ayarlar ana sayfası: Devamsızlık kartı
> M10. (4) Hatırlatmalar: taslak kartı "Yazdır / PDF" + "Kopyala" ile bitiyor (boş metinde ikisi kapalı); "Gönderim Kanalı" başlığı ve "Yakında"
> düğmeleri yok, kartta boş ayırıcı kalmamış. (5) Eksik Evrak Yazısı penceresi (576 × 682; telefonda 390 × 729): veli bilgisi → eksik belgeler → taslak →
> "Yazdır / PDF" + "Taslağı Kopyala"; "İletişim Kanalı ve Biçimi" satırı yok. (6) Duyurular › Toplu İletişim: M2. (7) Yardım: "devamsızlık" araması iki
> konu — M1 ("Devamsızlık uyarıları için yazı üretme"; 2. adım "… Yazıyı üret düğmesine tıklayın") ve M9. (8) Koyu tema 1280 ve telefon 390 (açık + koyu):
> aynı ekranlar; yatay taşma hiçbir ölçümde yok, ağ / konsol hatası 0; dokuz "kalmaması gereken metin" taramasının hepsi boş ("Onayla ve gönder", "SMS",
> "TEST", "Gönderim Kanalı", "İletişim Kanalı ve Biçimi", "Sağlayıcı", "Hızlı Mesaj", "Gönderilemedi"). Tur dört denemede tamamlandı; üç düzeltmenin hepsi
> Fable'ın tur aracındaydı, ürün kodunda değil: (i) betik sayfa başlığını "Devamsızlık Uyarıları" bekliyordu (ölçülen h1 "Yoklama"); (ii) fikstür
> uyarıları "gelmedi" kaydı olmadan açıyordu — sunucu programı sıfır devamsızlık tarihiyle yazı üretmeyi BİLEREK reddeder (ön-mevcut koruma; fikstüre
> çocuk başına 12 hafta içi gün yazıldı, hata yolu üçüncü çocukla bilerek ölçüldü); (iii) fikstür çocukları kimlik sırasıyla seçiyordu, tohum kimlikleri her
> `db reset`te değişir (→ adla seçim). Tur gözlemleri (ön-mevcut; bu koşunun işi değil): yerel yığında imzalı indirme adresinin kökeni `http://kong:8000`
> (edge runtime'ın iç ağ adı; `e2e/aidat-kalemler.spec.ts` ve `kayit-belgesi-pdf.spec.ts` yorumlarında belgeli) — tarayıcıdan çözülmediği için "Yazıyı
> indir" yerelde açılamayan bir adrese gider; tur adresin kökenini yerel API adresine çevirip PDF'i doğruladı (yol ve imza aynen). **e2e yazı üretimini KAPSAMIYOR**
> (`uyarilar.spec.ts` yalnız üç sekmeyi ve öğrenci detayını gezer): üretim + indirme yolunun gerçek tarayıcıdaki tek kanıtı bu turdur. Tur sonunda yerel
> veritabanı yeniden `db reset` ile temiz tohum durumuna döndürüldü.
> Commit sırası: ana commit `6aece1e3` → araç düzeltmesi `2cc875fb` (Y3-4b dersi 14). Sahnelenen 81 yol = kapsam 80 + CLAUDE.md; git günlüğü de 81 girdi
> gösterir (taşınan maskeleme testi 30 → 14 teste indiği için yeniden adlandırma algılanmaz; silme + ekleme sayılır).
> **Kapsam dışı / ön-mevcut bulgular (bu koşunun gerilemesi değil; Y3-7 süpürmesi):** `supabase/functions` altında eski satır numaralı atıflar duruyor
> (`manage-attendance-alerts/index.ts` başlığındaki iki program atfı, `purge-storage/index.ts`, `manage-child/index.ts`, `_shared/rol.ts`) — satır-atıf
> bekçisi sunucu kökünü taramıyor; `_shared/redaksiyon.ts` kod bölgesindeki yorumlarda eski görev kartı atıfları ("kart §3.4-A"; bölge bayt bayt korunduğu
> için dokunulmadı); `ATTENDANCE_ALERT_METIN.ayarlar.aciklama` anahtarı hiçbir ekranda kullanılmıyor ve eski anlatımı ("velilere gidecek metinler") taşıyor;
> `e2e/uyarilar.spec.ts` resmî yazı üretimi + indirme yolunu kapsamıyor (bu koşuda görsel turla ölçüldü — kalıcı e2e senaryosu kullanıcıya önerildi);
> yerel yığında imzalı indirme adresinin kökeni `kong:8000` (yukarıda).
> **Devirler:** Y3-6 — `_shared/rate-limit.ts` (yorumunda silinen program adı; KEF muafı) ve hız sınırı sökümü; migration damgası `20261112185000`den BÜYÜK
> (plan `20261112190000`; CLAUDE.md damga satırı yine değişir); pgTAP kırmızı-önce yolu karta açıkça yazılır (doğal sıra: uyarlamadan önce `test db`).
> Y3-7 — yukarıdaki kapsam dışı liste (ölü `ayarlar.aciklama` anahtarı dahil); Y3-5a'dan süren F17 (yardım sayfası testinde bölge kapsamı);
> `docs/runbooks/restore.md`deki hata gönderimi / kısa mesaj sağlayıcısı satırları; kalıntı bekçisinin sözcük kümesi (`@sentry`, `reportError`, `netgsm`
> bu koşunun `sentry-import-bekcisi` ile zaten ölçülüyor — Y3-7 bekçisi onunla çakışmayacak biçimde yazılır). Y4 — Duyurular "Toplu İletişim — Yakında"
> sekmesinin kendisi (bu koşuda yalnız cümlesi değişti; G98 kararıyla sekme kalır). Y5 (şema sadeleştirmesi) — `attendance_alerts.test_modu` /
> `saglayici_yanit` kolonları ve onları okuyan `features/data-export/paketler.ts`; şablon tipi / kural kanalı / uyarı kanalı CHECK listelerindeki `sms`
> değeri; pgTAP 62 / 63 / 64 / 72 / 80 fikstürlerindeki `'sms'` kanal değerleri; `cancel_attendance_alert` gövdesindeki büyük harfli "SMS" yorumu. Y6 —
> "Tanılama paketi": yerel hata günlüğü satırlarının (`[hata] {json}`) toplanıp kullanıcıya gösterilmesi (bugün yalnız programın kendi çıktısına yazılır).
> Y7 — `@sentry/react` + `@sentry/vite-plugin` paketleri (K-YW-12), `apps/web/public/_headers` CSP satırındaki alan adı, `scripts/check-security-headers.mjs`,
> `tests/https-guard.test.ts` CSP sözleşme dizgesi (K-Y3-6). Y8 — `apps/web/.env.example` (`VITE_SENTRY_DSN` ve derleme belirteci satırları) ve `.github`
> iş akışlarındaki gizliler. Y10 — hukuki metinlerdeki hata izleme ve kısa mesaj sağlayıcısı anlatımı (K-YW-53); `teknik-mimari.md` §12.2 / §16 / §19 ve
> ana şema dökümündeki muaf satırlar. Y3 kapanışı (Fable) — 🔒 kullanıcı adımı: Sentry hesabının kapatılması (K-YW-50); `teknik-mimari.md` §1 / §19.
> Yeni tabanlar: vitest 418 / 7 879, taranan `.ts` / `.tsx` 1 138 (eşik TAM sınırda), features `messages.ts` 45 (TAM sınırda), Edge Function 18 / `_shared`
> 15, `AYAR_DIZINI` 38, `public` işlev 217, gövdesinde `sms` geçen işlev 0, pgTAP 119 / 5 474, migration 277 (son damga `20261112185000`), bundle 254,53 KB,
> e2e 28 / 60, README 329 / 329.
> **Dersler:** (1) **Veritabanına DDL gönderen araç heredoc ile yazılmaz** (kaza): ters bölü içeren her betik Write ile; `psql` seçenekleri komut satırından,
> `begin;` ilk deyim, BEGIN / ROLLBACK yanıtı doğrulanır, deneyden sonra katalog karşılaştırılır. (2) Git Bash `grep`i CR'yi satır sonu sayar ve `$( )`
> içinde dolar-tırnak bozulur: CR sayımı HER ZAMAN `tr -cd '\r' | wc -c` (kabul betiğinin iki ölçütü bu yüzden yanlış sayıyordu). (3) **Benzetim metin
> kararlarını da uygular:** Fable'ın silme + tip daralması benzetimi M5'i uygulamadığı için kapsam dışı bir testin kırılacağını görmedi; yapımcı denetiminin
> ayrık kopyası yakaladı. (4) **Bir kapı daraldığında o kapıdan SONRAKİ kapıları ölçen negatif testler taranır:** girdisinde eski değeri taşıyan test artık
> ilk kapıda düşer ve yeşil kalır (sahte yeşil); ölçüt "eski değer girdilerde TAM n kez" biçiminde yazılır. (5) Kırmızı-önce süreç sapması üç koşudur
> görülüyor (Y3-4b, Y3-5a, Y3-5b); kural ↔ kart örtüşmesi ikinci kez betikte giderildi (F19): "kartın YASAKLAR'ı kırmızı-önce yollarını da bağlar" cümlesi
> artık ortak kuralın kendisinde. (6) Kanıt biçimi (C10) iki koşudur tam uygulanmıyor ama değerler hep doğru çıkıyor: ölçüt "her komut `; echo exit` ile" gibi biçim ayrıntısından "komut birebir koşturulabilir, yer
> tutucu ve tanımsız değişken yok, kırpma yok" özüne indirilir. (7) Üç turlu kart doğrulaması (1. tur 8 yüksek → 2. tur 0 yüksek / 1 orta → fark denetimi
> 0 / 0) koşuyu yine tur 0'da kapattı; yalnız iki taslak arasındaki FARKI denetleyen üçüncü tur ucuz ve isabetli (9 düşük, hepsi ölçüt kenarı). (8)
> `psql -At` ile alınan `pg_get_functiondef` çıktısı sonda iki satır sonu taşır: gövde karşılaştırması sondaki satır sonlarından arındırılarak yapılır ve
> karşılaştırıcı iki yönde (doğru gövde PASS, eski gövde FAIL) sınanır. (9) Kapı zinciri ayrık süreçte ilk denemede geçti (11 kapı ≈ 12 dk); `.exit`
> dosyalarını izleyen Monitor her kapıyı tek satırla bildirdi. Düğme taraması karşılaştırıcısı, metni BİLEREK değişen taban satırını "yeni" sayar: beklenen
> metin değişikliği karşılaştırıcıya parametre olarak verilebilmeli (Y3-6 kartında araca "beklenen yeniden yazım" listesi eklenir) ki çıkış kodu gerçek
> gerilemede kırmızı, öngörülen metin değişikliğinde yeşil olsun. (10) **Görsel tur betiği koşu ÖNCESİ yazılsa da ilk iş TANI adımıdır:** giriş → hedef
> sayfa → h1 / h2 / düğme dökümü + ekran görüntüsü; seçiciler bu dökümden yazılır (Y3-5a dersi 7 yinelendi: h1 menü etiketi değil, "Yoklama" idi). Tur
> fikstürü (a) tohum kayıtlarını ADLA seçer (kimlik sırası her `db reset`te değişir), (b) sunucu korumalarının istediği veriyi de yazar (uyarının
> dayandığı "gelmedi" kayıtları), (c) hata yolunu rastlantıya bırakmaz — eksik verili ayrı bir kayıtla BİLEREK ölçer. (11) **Kapıların kapsamadığı
> yol görsel turda uçtan uca yürütülür:** bu koşuda değişen sunucu işlevinin (yazı üretimi) e2e kapsaması yoktu; tur "üret → indir → PDF'i oku" adımlarını
> ölçmeseydi değişiklik gerçek tarayıcıda hiç denenmemiş olacaktı. Kart yazarken "değişen her sunucu eylemi hangi kapıda uçtan uca koşuyor" sorusu sorulur.

### Koşu Y3-6: Hız sınırlayıcı + 3 KVKK dışa aktarma işlevi (İP-3.6)

**Files:**
- Modify: 6 kalan program (`document-pdf`, `lottery-verify` + `sozlesme.ts`, `manage-attendance-alerts`, `manage-child`,
  `manage-payment-receipts`, `manage-staff`) `assertRate`/`hitRate` çağrıları + import'ları + `RateLimitExceededError` dalları;
  `_shared/rol.ts` yorumu; `features/shared/edge-error.ts` (`hiz_siniri:<sn>`), `features/shared/messages.ts` (`HIZ_SINIRI_METIN`),
  `hiz-siniri.ts` tüketicileri (`routes/kura.tsx`, `features/*/messages.ts` — 10 dosya), `supabase/config.toml` (`[functions.
  lottery-verify]` yorumu), pgTAP `rate_limit` fikstürü taşıyan 9 dosya (Opus), `tests/ef-supabase-js-surum-paritesi` (TABAN),
  `README.md`, `README.en.md`, `teknik-mimari.md` (§8.9 → ≤ 15 satır KALDIRILDI özeti, §7.2m `request_ip` notu "kalır", §7.2y,
  §11.2 #28a-i oran sınırı cümleleri)
- Create: `supabase/migrations/20261112190000_y3_hiz_sinirlayici.sql`
- Delete: `supabase/functions/_shared/rate-limit.ts`, `rate-limit-kalan.ts`, `apps/web/src/features/shared/hiz-siniri.ts`,
  `tests/features/hiz-siniri.test.ts`, `tests/functions/rate-limit-kalan.test.ts`, pgTAP `20_rate_limit_fn.sql`

**Interfaces:** Migration: `rate_limits` tablosu (79 → 78), `rate_limit_hit`, `rate_limit_peek`, `cleanup_rate_limits`, cron
`cleanup-rate-limits` düşer; `log_organization_export`, `export_organization_pii`, `log_staff_export` koşu başı katalog
gövdesi EKSİ `rate_limit_hit` bloğu (MFA satırı AYNEN — Y5); `request_ip()` ve `lottery_public_*` DOKUNULMAZ. Kabul: tarama v3
`rate_limit` = 0, `request_ip` = 5; BASE TABLE 78; cron 6; `deno check` tüm programlar; `test db` PASS; pozitif pgTAP (`log_staff_
export` owner'la başarılı; `audit_log` satırı); `git grep -lE "assertRate|hitRate|peekRate|rate-limit|hiz_siniri|hiz-siniri"
apps/web/src supabase/functions` = 0; **Y3 kapanış kapısı: `db reset` → `test db` → `stop` + `start` → `npx playwright test`
TÜM spec'ler PASS (71 → kalan sayı raporlanır)**; CLAUDE.md damga `20261112190000`.

- [ ] **Adım 0 (Fable):** taban; `assertRate` çağrı listesi (dosya + sayı).
- [ ] **Adım 1 (Sonnet-A):** migration (gövdeler katalogdan) + pgTAP + `test db`.
- [ ] **Adım 2 (Sonnet-B):** EF sökümü + istemci eşlemeleri + `deno check`; README'ler + teknik-mimari.
- [ ] **Adım 3 (Fable, kabul):** betik; tam vitest; lint; build; `db reset` + `test db`; `stop` + `start`; TÜM e2e; CLAUDE.md damga;
  commit `feat(yerel): hız sınırlayıcı söküldü — rate_limits, 3 işlev, cron, _shared/rate-limit, istemci hız sınırı eşlemesi; 3 KVKK dışa aktarma işlevi katalogdan yeniden, request_ip kalır (Y3-6)`.

> **Koşu kaydı Y3-6 (2026-11-16; kapılar ve commit gece yarısından sonra, 2026-11-17) — KAPANDI, tek koşu, kabul tur 0, devir 0; commit `fc1aa0eb` (57 yol: 48 değişen [47 kapsam yolu + CLAUDE.md] + 8 silinen + 1 yeni; +447 −1 020).**
> **Kullanıcı kararları (AskUserQuestion 2026-11-16; üçü de önerilen seçenek):** (1) kart onayı — 8 dosyanın silinmesi, ekranda değişen tek yer (M1) ve
> aşağıdaki plan sapmaları; yerel commit, push yok; (2) **M1** — Ayarlar › KVKK "Saklama süreleri" tablosundan "Hız sınırlama kayıtları — 48 saat" satırı
> kalkar (sayaç tablosu düştü; tutulmayan veriyi anlatan satır yanıltıcı olurdu) — tablo altı kategoriden beşe iner; (3) Y3-5b'den bekleyen öneri — resmî yazı
> üretimi (oluştur → indir) için kalıcı e2e senaryosu **Y3-7'ye yazılır** (bu koşunun kapsamında değil; aynı işlemi bu koşuda Fable'ın sunucu duman betiği ölçtü).
> Kart TASLAK 1 (Fable kararları F1–F12, ekran kararı M1) → yapımcı denetimi `wf_aa7454d0-bcf` (Opus sonda ‖ Sonnet eksiklik ‖ Sonnet tutarlılık; yüksek 5
> [örtüşenler ayıklanınca 2] / orta 9 / düşük 32 — hepsi işlendi. Yükseklerin ikisi de Fable'ın kabul betiğindeydi: "satır numaralı atıf" ölçütü DOĞRU
> migration'da bile kırmızı veriyordu [`[ -f f ] && grep -c … || echo yok` kalıbı sıfır eşleşmede `0⏎yok` üretir → `{ grep -c …; true; }`]; "üç imza birer
> kez" ölçütü tüm dosyayı sayıyordu [son denetimde imzayı yeniden anan doğru migration kırmızı olurdu → yalnız literal silme işlev satırları sayılır]. Öne
> çıkan ortalar: satır sonunda BÖLÜNMÜŞ anmalar satır satır taramalara görünmüyordu [→ yeni ölçüm aracı `y3-6-satir-arasi.mjs`]; belge deseni sözcük
> taşımayan sayaç cümlelerini görmüyordu [dakikalık eşikler, kura takip anahtarları, "saatte 20 yazma" → `P_BELGE_EK`; canlı eşleşme 60 → 69 = 20 muaf +
> 49 işlenecek]; pgTAP `15`teki üç yokluk iddiasının kırmızı-önce kanıtı doğal sırada üretilemez [→ sorgu metni bağlayıcı, kanıt Fable benzetimi]; sayı anan
> üç yorum silmelerle bayatlıyordu [→ ölçüt]; plan sapmaları kartta toplu yazılmamıştı [→ F13]. Aynı turda Opus kartı YALNIZ metninden ayrık kopyada baştan
> sona uyguladı: migration geri alınan işlemde üç gövdeyi beklenenle bayt bayt aynı üretti; tam vitest 415 / 7 848 / 0, pgTAP 118 / 5 453 / 0, typecheck +
> lint + `deno check` [18 program] temiz) → TASLAK 2 (F13; kabul betiği 106 ölçüt) → ikinci doğrulama `wf_e0c8f8b8-0b2` (Opus fark ‖ Sonnet kapanış ‖
> Sonnet çelişki; yüksek 0 / orta 0 / düşük 26 — hepsi işlendi; ilk turun 46 bulgusunun 46'sı "kapandı"; bölünmüş anma aracı denetçinin bağımsız yöntemiyle
> yeniden yazıldı [her dosya tek satıra iner, satır sınırını AŞAN eşleşme sayılır; taban 5 → 7 — `manage-child/index.ts` eklendi]; kapı zinciri ilk komutun
> çıkış kodunu yutuyordu [→ duman ve düğme kapıları iki kodu birlikte ister]; §7.2b'nin üç sayaç cümleciği belgede satır sonunda bölünüyordu [→ kırılımlar
> tek tek yazıldı]) → TASLAK 3 (108 ölçüt) → son fark denetimi `wf_92c4cb60-281` (Opus karşıt ‖ Sonnet kapanış + tutarlılık; yüksek 0 / orta 0 / düşük 17 —
> hepsi işlendi: blok yorum yasağı ve ölçütü, "bilerek dokunulmayan iki yer" ölçütleri, §7.2b'nin desen taşımayan devam parçası, bölünmüş anma ölçümüne
> belge + `config.toml`, görsel tur kapısında bayat `.exit` koruması, atıf deseninde büyük harfli "Satır N", görev özetinin beş maddelik ARA DURUM ve dokuz
> rotayla hizalanması) → kesin kart (F1–F13, M1, Sözleşme 1–8; C1–C11 + 7 yasak; kabul betiği 111 metin ölçütü + 17 test sayımı + 12 veritabanı ölçütü:
> dokunulmamış ağaçta 33 PASS / 78 FAIL, hedef benzeri benzetimde 127 PASS / 1 FAIL [tek kırmızı kopyaya özgü satır sonu artefaktı]; değişen ölçüm
> ifadeleri iki yönde sınandı — 34 deneme temiz) → kullanıcı onayı.
> **Plan sapmaları (F13; kartla birlikte onaylandı):** (i) silinen yol 6 → 8 (`features/shared/messages.ts` yalnız silinen yardımcının metinlerini
> taşıyordu; `tests/features/edge-error.test.ts`in amacı hata çeviricisinin hız sınırı dalıydı — yaşayan iki davranış `onboarding-api.test.ts`te ölçülüyor);
> (ii) pgTAP: plan "9 dosya değişir + 1 silinir" diyordu, ölçülen 6 değişen (üç uyarlama + üç yalnız yorum) + 1 silinen; (iii) planın kabul komutu tek muaf
> dosyayla tutar (`_shared/inter-base64.ts` — üretilmiş yazı tipi dosyasının başlık notu silinen modülün adını anar); (iv) `README.md` / `README.en.md`
> değişmedi (anma yok); (v) plan süreli ileti yardımcısının tüketicisini 10 dosya saymıştı, ölçülen 4; (vi) "silinen her tablo için `95_g40` listeleri
> güncellenir" kuralı boşa düştü (sayaç tablosu o dosyanın hiçbir listesinde yok); (vii) sunucu + veritabanı aynı sahipte (plan sunucu programlarını ikinci
> Sonnet'e vermişti); (viii) üç işlevin gövdesi dosyaya yazılmadı — çalışma anında katalogdan okunup yalnız sayaç bloğu çıkarıldı (LİTERAL SİLME; Y3-3 /
> Y3-4a emsali); fark planın tanımından iki satır fazla: iki işlevde `KAPI <n>: audit` yorumu yeniden numaralandı (17 satır çıktı, 2 satır girdi);
> (ix) "§8.9 ≤ 15 satır" DOLU satırla ölçüldü (6–15; sonuç 8). Sapma olmayanlar: tarama v3 `request_ip` = 5 dört çağıran + işlevin kendisidir;
> `config.toml`daki iki yorum satırı Y3-3 devriydi (K-Y3-11).
> **Koşu öncesi tabanlar (Fable; hepsi koşudan sonra karşılaştırıldı):** sunucu duman betiği `y3-6-sunucu-duman.mjs` (`db reset` + üç bekleyen uyarı
> fikstürü; 32 adım = 29 işlevsel + 3 sınır sondası; beklenmeyen 0; aynı çağrıyı art arda 70 / 45 / 62 kez yapan sondalarda ilk `429 hiz_siniri` sırasıyla
> 26. / 17. / 27. çağrıda), düğme taraması (dokuz rota, dört rol; 14 rota-rol · 5 sekme · 403 kontrol · 64 tıklama; ölü kontrol 0), görsel tur (Ayarlar ›
> KVKK "Saklama süreleri"; iki genişlik × iki tema; 6 kategori; 24 ölçüm temiz).
> `wf_3e69e809-590` (HEAD `253865d6` temiz; args 110 KB — `plan` 63 170 karakter; JSON-kaçışlı sekiz parça hâlinde aktarıldı, çağrıdan sonra oturum
> dökümündeki girdi dosyayla karşılaştırıldı: birebir [gorev 4 282 kr · kapsam 56 · kabul 11 · yasak 7 · plan 63 170 kr]; "Script file" = depo betiği):
> **4 ajan** (böl → A ‖ B → denetim), 585 araç çağrısı, 66 dk, 1,94 M token. Bölümleme İLK denemede geçerli: **A 22 / B 34** (kesişim 0, birleşim = kapsam
> 56; planın sahiplik önerisi aynen, belge B'de) — A: İLK İŞ üç silme, altı sunucu programında on sayaç çağrısının sökümü, migration, `db reset` →
> uyarlamadan önce `test db` (kırmızı-önce) → pgTAP bir silme + üç uyarlama + üç yorum, iki web testi, `config.toml` yorumu; B: İLK İŞ dört silme, hata
> çeviricisi, sekiz sözlük, kura sayfası, KVKK tablosu (M1), on bir test + iki bekçi, iki e2e yorumu, `teknik-mimari.md`. Bölme notları — EKSİK BEKÇİ: yalnız
> CLAUDE.md damga satırı (YASAK dosya; Fable C11 adımı); SAYI DENETİMİ: plan sayılarının hepsi DOĞRU, düzeltme yok (vitest 7 879 − 21 [silinen üç dosya] −
> 10 [uyarlananlar] = 7 848; pgTAP 5 474 − 10 − 2 − 8 − 1 = 5 453; kör tarama 1 138 − 5 = 1 133; sunucu kökü `.ts` 42 → 40); bölme Opus'u A'ya
> `tests/satir-atif-bekcisi.test.ts`, B'ye `tests/shared/audit-katalog-dokuman-paritesi.test.ts` kanıt satırını ekledi; kartlara yazdığı gizli bağımlılıklar:
> `audit-actions` bekçisi migration metnini YORUMLARIYLA tarar (yorumda `insert into audit_log (…) values (…)` biçimi yazılmaz), `inter-font-bekcisi`
> yazı tipi modülünü anan sunucu programı sayısını TAM 2 bekler (adın başka bir programın yorumuna yazılması kırar), `attendance-alerts-messages` testi
> `failAlert(serviceClient, …)` biçimini okur (ortak kapıdan yalnız parametre düşer); A'ya iskelet olarak Fable'ın geri alınan işlemde sınadığı benzetim
> migration'ı adıyla gösterildi (depoya kopyalanmadı — Write ile yazıldı).
> **Denetim tur 0 (Opus; 28 komut — Fable kabul betiği test ve veritabanı ölçütleriyle 140 PASS / 0 FAIL; `tsc --noEmit` + `npm run typecheck` 0; lint 0; A
> hedefli 25 dosya / 508 test, B hedefli 19 dosya / 743 test; tam vitest 415 / 7 848; `deno check` 18 program; `test db` 118 / 5 453; değişen 56 yol iki
> kartla birebir [kesişim 0, sahipsiz 0]; veritabanında uygulanan deyimler migration dosyasının son hâliyle iki yönde aynı [155 kod satırı]; migration kod
> satırları Fable benzetimiyle aynı; üç işlevin katalog gövdesi beklenenle bayt bayt aynı, öteki 211 işlev değişmedi; uyarlanan üç pgTAP dosyası emsalle
> aynı [`15`in CRLF'si korunmuş]; dokuz yalnız-yorum dosyasında kod farkı yok; satır-atıf aracı üç modda 0; eşikler ölçülen değerde [1 133 · 44 · 22 · 40];
> arayüz metni yalnız M1) KABUL** — kritik / yüksek / orta 0; düşük 3: (1) ve (2) Sonnet-A ile Sonnet-B raporlarında C10 kanıt biçimi sapmaları
> (kırmızı-önce çıktıları `| tail` / `| head` ile kırpılmış; bazı özetler komutun koşmadığı ek ölçümleri taşıyor) — değerlerin hepsi denetçi tarafından
> yeniden üretildi; (3) Fable bulgusu — CLAUDE.md damga satırı `20261112190000`e çekilmeli (C11). Kırmızı-önce deneyleri doğal sırayla yapıldı: depo
> dosyası geçici olarak değiştirilmedi, yasak `psql` kullanımı yok (Y3-4b / Y3-5a / Y3-5b'deki süreç sapması bu koşuda görülmedi). `engeller` iki raporda
> da boş; **devir yok** (`kartDisiYonlendirilen` boş); `betikBulgulari` 0; `fableBulgulari` 1 (damga satırı).
> **Sonnet kararları (denetim onayladı):** A — emsalden sapma YOK (üç pgTAP dosyası emsal kopyalarla, migration kod satırları benzetim migration'ıyla
> aynı); pgTAP'ta silinen iddialar kapalı listeyle birebir (`20` tümü [10]; `15` #4, #22, #24; `99` #7b, #7c, #7d, #7e, #19b, #19c, #19d, #21b; `117` #40,
> #59), dönüşen üç iddia (`15` #2 `hasnt_table`, #7 `is_empty`; `117` #70 `lives_ok`), eklenen iki iddia (`15` #2b üç işlevin yokluğu; `117` #70b denetim
> satırı TEK ve `diff` yalnız `{"yol":"yonetici"}`); kırmızı-önce `test db` dört dosyada kırmızı (`15`, `20`, `99`, `117`); silinen vitest testleri altı
> (kalan süre modülünün 3 testi + sözleşme testindeki `RATE` bloğunun 3 testi); `_shared/rol.ts` yorumundaki emsal `_shared/idempotency.ts` oldu;
> davranış notu: `manage-staff` "yeniden gönder" eylemi davet satırını artık önceden okumaz — yetkisiz ya da olmayan davet için yanıt eskisi gibi işlevden
> gelir (duman betiğinin 13. ve 15. adımları tabanla aynı: 401 / 404). B — silinen iki test dosyası (süreli ileti yardımcısı 11, hata çeviricisi 7 —
> yaşayan iki davranış `onboarding-api.test.ts`te ölçülüyor) ve altı tekil test / tablo satırı kapalı listeyle birebir; uyarlanan testler yaşayan davranışı
> ölçüyor (içe aktarmada iş kuralı hatası → bildirim + deneme yinelenmez; veri paketinde reddedilen kayıt → dosya üretilmez); kırmızı-önce doğal sırada 12
> dosyada 16 test; `teknik-mimari.md`de işaretsiz 49 satırın tamamı işlendi, §8.9 sekiz dolu satırlık özete indi, 20 muaf satır ve altı korunan bölüm aynen. Test
> sayıları: sözleşme 21 → 18, uyarı veri katmanı 29 → 27, öğrenci veri katmanı 63 → 61, kura veri katmanı 142 → 141, personel 26 → 25, kura sayfası
> 32 → 31; öteki dokuz dosyada sayı aynı.
> **Fable kararları (koşu sonrası):** F14 — düşük bulgular (1) ve (2) [kanıt biçimi] için düzeltme koşusu açılmadı: iddiaların tamamı denetçi ve Fable
> kapılarınca yeniden üretildi, ürüne etkisi yok. C10 bu kartta özüne indirilmişti (Y3-5b F20); kalan sapma iki türde — kırmızı-önce çıktısının kırpılması
> ve özet alanına komutun koşmadığı ek ölçümlerin yazılması → Y3-7 kartında kanıt kalıbı verilir: uzun çıktı scratchpad dosyasına yazılır, kanıt satırı o
> dosya üstünde bir sayım komutudur (kırpma ihtiyacı kalmaz). F15 — CLAUDE.md damga satırı (`20261112185000` → `20261112190000`) ana commit'e alındı; kabul
> betiği son kez bu düzenlemeden ÖNCE koşuldu (betik CLAUDE.md'yi Sonnet'ler için yasak yol sayar). F16 — dağıtım betiğinde değişiklik GEREKMEDİ
> (`betikBulgulari` 0; kırmızı-önce süreç sapması yok): önceki dört koşunun (Y3-4a, Y3-4b, Y3-5a, Y3-5b) hepsinde ana commit'i bir araç düzeltmesi
> commit'i izlemişti; bu koşuda yok. Fable ayrıca altı sunucu programının, migration'ın, KVKK ekranının ve `teknik-mimari.md`nin farkını satır satır
> okudu (kartla örtüşüyor).
> **Kapılar (Fable; zincir ayrık süreçte tek seferde, ilk denemede — 14 kapı 13 dk):** kabul betiği `y3-6-kabul-olc.sh` test sayımlarıyla **128 PASS /
> 0 FAIL** (dokunulmamış ağaçta 33 / 78'di), veritabanı ölçütleriyle 123 / 0; commit'ten hemen önce (görsel turdan sonraki `db reset` + `test db` üstünde)
> yeniden 128 / 0 ve 123 / 0 — K1 / K2 / K3 / KEF 0 satır · bölünmüş anma 0 (taban 7) · belge işaretsiz 0, muaf 20 değişmedi · altı korunan bölüm aynı ·
> dokuz yalnız-yorum dosyası eşit · satır sonu 17 CRLF / 30 LF; `npm run typecheck` 0; lint 0; tam vitest **415 dosya / 7 848 test** (105 s; Y3-5b 418 /
> 7 879); build 0 (4 521 modül) + bundle **254,49 KB** (bütçe 296; Y3-5b 254,53) + `check:headers` temiz (`dist` içinde `.map` 0); derleme çıktısında
> silinen dokuz hata metni / anahtarı 0 dosyada (kalan iki eşleşme türü bilerek duruyor: kimlik sunucusunun sınır kodlarının çevirisi [F4] ve ilgisiz üç
> yaşayan "… sonra tekrar deneyin" iletisi); `deno check` 18 programın tümü 0; `db reset` (278 migration + tohum; literal silme ve son denetim bloğu
> düşmedi) + `test db` **Files=118, Tests=5453, PASS**; veritabanı ölçütleri 12 / 12: üç işlevin gövdesi beklenenle bayt bayt aynı, işlev gövdeleri
> değişen 3 · düşen 3 · yeni 0 · aynı 211, hız sınırı izi taşıyan `public` işlev 0 (koşu başı 6), sayaç adlı ilişki 0, `public` işlev 214, BASE TABLE 78,
> zamanlanmış iş 6, politika 150 / 13 / 0, üç işlevin ACL'si değişmedi, `request_ip()` duruyor ve çağıranı 4, son migration `20261112190000`; onaylı
> planın kabul satırındaki katalog taraması (tarama v3): `rate_limit` 6 / 0 / 0 / 1 → **0 / 0 / 0 / 0**, `request_ip` 5 / 0 / 0 / 0 (değişmedi);
> `supabase stop` + `start` (değişen programlar edge runtime'a yeniden yüklendi); **Y3 kapanış kapısı — tam e2e 28 dosya / 60 test PASS** (İLK koşu,
> 4,2 dk; hemen öncesinde `db reset` + `test db`; yeniden deneme 0; teardown 32 okul / 43 hesap); sunucu duman betiği (`db reset` + üç uyarı fikstürü):
> 32 adım, beklenmeyen 0 — 29 işlevsel adımın (dekont: yükleme isteği → imzalı adrese yükleme → kesinleştirme → görüntüleme bağlantısı → silme + hata
> yolları; davet: oluştur → yeniden gönder → yetkisiz / bilinmeyen / ikinci kez → iptal; resmî yazı: üret → indirme bağlantısı + PDF → ikinci üretim /
> verisiz çocuk / yetkisiz / bilinmeyen) HTTP kodu ve maskeli gövdesi tabanla AYNI (fark 0); üç sınır sondası **70 / 70, 45 / 45, 62 / 62 başarılı**
> (tabanda ilk 429 sırasıyla 26. / 17. / 27. çağrıdaydı) — sökümün HTTP düzeyindeki kanıtı; düğme taraması (`db reset` + dokuz rota; yönetici, öğretmen,
> muhasebe, veli): taban 14 rota-rol · 5 sekme · 403 kontrol · 64 tıklama → son 14 · 5 · 405 · 64; sıkı bölümlerde beklenmeyen yeni kayıt yok (**TEMİZ**); ölü kontrol,
> etkisiz tıklama, tıklama hatası, tıklama sonrası ağ / konsol hatası 0 → 0. Kontrol farkı (+2) TEK rota-roldedir ve bu koşunun değişikliği değildir: veli
> › Ödemeler'de varsayılan seçili çocuk taban taramasında faturasız "Can Yılmaz", son taramada iki açık faturalı "Elif Demir" idi (iki "… faturası için
> dekont yükle" düğmesi) — `fetchVeliCocuklari` sorgusu SIRASIZdır ve tohum kimlikleri her `db reset`te değişir; istemcide o ekrana dokunulmadı.
> **Görsel tur (gerçek tarayıcı; geliştirme sunucusu 5173; tohum yönetici hesabı; 1280 × 800 ve 390 × 844; açık + koyu tema; 24 ölçüm, 8 ekran
> görüntüsü):** Ayarlar › KVKK › "Saklama ve İmha" bölümü açılır; geniş ekranda iki sütunlu tablo ("Veri kategorisi" / "Saklama süresi") BEŞ satır
> (Ayrılan çocuk kaydı, Kura başvurusu, Geçici işlem anahtarları, İşlem günlüğü (audit), Yedekler), dar ekranda BEŞ kart; "Hız sınırlama kayıtları" ve
> "48 saat" metni yok (taban görüntülerinde altı satır / altı kart); kategori sırası aynen; yatay taşma yok; KVKK gezinmesinde konsol / ağ hatası 0.
> Görüntüler gözle karşılaştırıldı (açık + koyu). Tur ilk denemede geçti (TANI adımı koşu öncesinde yapılmıştı — Y3-5b dersi 10). Tur gözlemi (ön-mevcut;
> tabanda da aynı): 390 pikselde ilk alan ("Ayrılan çocuk kaydının saklanma süresi") rozet ve Kaydet düğmesiyle aynı satırda dar sütuna sıkışıyor, etiketi
> dört satıra sarıyor; ikinci alanın yerleşimiyle tutarsız.
> Sahnelenen 57 yol = kapsam 56 + CLAUDE.md (yol kümesi karşılaştırıldı: fark 0). Bu koşuda araç düzeltmesi commit'i yok.
> **Kapsam dışı / ön-mevcut bulgular (bu koşunun gerilemesi değil):** `features/parent-portal/api.ts` `fetchVeliCocuklari` sırasız sorgu — veli
> portalında varsayılan çocuk veritabanının döndürdüğü ilk satırdır (yukarıdaki düğme taraması farkı); `teknik-mimari.md` §7.2u hesap düzeyi tablo örneği
> olarak hâlâ Y3-4a'da düşen kurtarma kodu tablosunu anıyor; §7.2y "Testler" satırı pgTAP 117 için eski iddia sayısını (72) taşıyor (bugün 66; notlar
> zinciri doğru sayıyı veriyor); 390 pikselde KVKK saklama formunun ilk alanı (yukarıda); `manage-attendance-alerts/index.ts` başlığındaki satır numaralı
> program atıfları ve ortak kapının üstündeki eski `action` parametresi yorumu (dokunulmadı).
> **Devirler:** Y3-7 — kalıntı bekçisinin sözcük kümesine bu koşunun kod adları (`rate_limit_hit`, `assertRate` …); `request_ip()` gövdesindeki silinmiş
> dala satır numaralı atıf (katalog yorumu); `supabase/functions` altındaki öteki eski satır numaralı atıflar; `teknik-mimari.md` §7.2b "Herkese açık
> yüzeyler" paragrafındaki ve §7.4 `lottery-verify` satırındaki eski DAL SAYISI anlatımı ("DÖRT dal", `takip`, eski `verify` — dallar Y3-3'te kalktı; bu koşu
> yalnız sayaç cümleciklerini çıkardı), §7.2u'daki kurtarma kodu tablosu örneği ve §7.2y'deki eski iddia sayısı; pgTAP `107_g57_purge_kuyruk.sql`
> başlığındaki öteki satır numaralı atıf; **resmî yazı üretimi (devamsızlık yazısı oluştur → indir) için kalıcı e2e senaryosu (kullanıcı kararı
> 2026-11-16)**; kart araçları: kanıt kalıbı (F14) ve düğme karşılaştırıcısına rota-rol başına kontrol farkı dökümü (ders 6). Y5 — iki
> dışa aktarma işlevindeki iki aşamalı doğrulama satırı; `manage-attendance-alerts` ortak kapısındaki eski `action` parametresi yorumu. Y6 —
> `spike/yerel-windows/**` (Y1 teknik denemesinin tarihli ölçüm kaydı): `arac/ef-test.mjs` sayaç tablosunu okur ve temizler — masaüstü çekirdeği bu
> araçlardan taşınırken o adımlar taşınmaz (tablo yok). Y7 — kimlik sunucusunun sınır ayarları (`supabase/config.toml` `[auth.rate_limit]`) ve çevirileri
> (`features/auth/messages.ts`); `lottery-verify` programı ve kura töreni sayfası. Y10 — `teknik-mimari.md` §16 / §19 ve canlı bölümlerdeki muaf satırlar.
> Y3 kapanışı (Fable) — `teknik-mimari.md` §1 / §19 satırları, yol haritası sayımları (tablo 78, zamanlanmış iş 6). Kullanıcı kararına bırakılan (karar
> verilmeden yapılmaz): veli portalında varsayılan çocuğun sırası (ör. ada göre) — ürün tek yöneticili yerel uygulamaya dönerken veli portalının kalıp
> kalmayacağı Y4 planının konusudur.
> Yeni tabanlar: vitest 415 / 7 848, taranan `.ts` / `.tsx` 1 133 (eşik TAM sınırda), features `messages.ts` 44 (TAM sınırda), supabase-js içe aktarma
> belirteci 22 (TAM sınırda), sunucu kökü `.ts` 40 (iki bekçinin eşiği TAM sınırda), Edge Function 18 / `_shared` 13, `public` işlev 214, BASE TABLE 78,
> zamanlanmış iş 6, politika 150 / 13 / 0, gövdesinde hız sınırı izi taşıyan işlev 0, `request_ip()` çağıranı 4, pgTAP 118 / 5 453, migration 278 (son
> damga `20261112190000`), bundle 254,49 KB, e2e 28 / 60.
> **Dersler:** (1) **`[ -f f ] && grep -c … || echo yok` kalıbı sıfır eşleşmede İKİ satır üretir** (`grep -c` 0 yazıp 1 ile çıkar): sayım
> `{ grep -c …; true; }` ile kapatılır ve kabul betiğindeki HER ifade hedef durumda iki yönde sınanır (doğru girdi → beklenen değer; bozuk girdi → farklı
> değer; serbest bırakılan biçim → yine beklenen değer). İki yüksek bulgunun ikisi de ürün kartında değil Fable'ın ölçüm betiğindeydi. (2) **Satır satır
> tarama, satır sonunda bölünmüş anmayı göremez:** "oran" ⏎ "sınırı" gibi yedi yer (dördü yaşayan dosyada) hiçbir desene takılmıyordu → dosyayı tek satıra
> indirip satır sınırını aşan eşleşmeyi sayan ayrı ölçüm; ölçüm aracının kendisi de bağımsız bir yöntemle sınanır (ilk sürüm komşu satır tek başına
> eşleşince anmayı gizliyordu). (3) Git Bash `grep`inde köşeli ayraç içindeki Türkçe harf eşleşmez: desenlerde `(ı|i)` yazılır. (4) Koşu girdisi (110 KB)
> elle aktarıldıktan sonra dökümdeki çağrı dosyayla alan alan karşılaştırıldı; karşılaştırma aracının "args dizge olarak geçmiş" uyarısı yalnız dökümün
> yazım biçimidir — betik girdiyi nesne almasaydı bölmeyi başlatmazdı (ikinci kanıt: bölme ajanının istem uzunluğu). (5) **Sınır sondası sökümün HTTP
> düzeyindeki kanıtıdır:** "aynı çağrı art arda N kez → tabanda en az bir 429, koşudan sonra 0" ölçümü, e2e'nin kapsamadığı üç sunucu eylemini tek betikle
> hem işlevsel hem sökümsel doğruladı (Y3-5b dersi 11'in uygulaması). (6) **Karşılaştırıcı "temiz" dese de özet sayısı farkı tek tek açıklanır:** düğme
> taramasında kontrol 403 → 405 çıktı; neden veriye bağlıydı (sırasız sorgu + her `db reset`te değişen tohum kimlikleri). Karşılaştırıcıya rota-rol başına
> kontrol farkı dökümü eklenmeli ki fark elle aranmasın. (7) Gece yarısını aşan koşuda işaret tarihi kart üretilirken sabitlendiği için (tarih dosyası —
> Y3-5a dersi 9) kapılar etkilenmedi. (8) Kırmızı-önce süreç sapması bu koşuda görülmedi: betikteki "kartın YASAKLAR'ı kırmızı-önce yollarını da bağlar"
> cümlesi (Y3-5b F19) ile kartın doğal sıra tarifi ve "doğal sırada üretilemeyen kırmızının kanıtı Fable benzetimidir" açıklığı birlikte işe yaradı. Kalan
> tek süreç sapması kanıt biçimidir (çıktı kırpma) — F14. (9) Üç turlu kart doğrulaması + kartın yalnız metninden baştan sona uygulandığı benzetim koşuyu
> yine tur 0 / devir 0'da kapattı; bölme Opus'u plan sayılarında düzeltme yapmadı, Sonnet-A emsalden hiç sapmadı. (10) Kapı zinciri ayrık süreçte 14
> kapıyı 13 dakikada bitirdi; `.exit` dosyalarını izleyen betik her kapıyı çıkış kodu + dökümün son satırıyla bildirdi (izleme betiği yeniden kurulabilir:
> görülen kapıları dosyada tutar).

### Koşu Y3-7: Kalıntı bekçisi, bayat yorum süpürmesi, belge toparlama (Y2-5a/5b emsali)

**Files:**
- Create: `apps/web/tests/platform-kimlik-kalinti-bekcisi.test.ts` (Y2 bekçisi kalıbında: `import.meta.glob` `?raw` kapsamı src /
  tests / e2e / shared / functions / pgTAP / seed / perf / workflows / config.toml; yorumlar ayıklanır; sözcük kümesi
  `is_platform_admin|platform-admin|RequirePlatformAdmin|support_session|destekOturumu|destekKesmeKodu|platform_announcement|
  mfa_aal2|MfaChallengeGate|turnstile|signInWithGoogle|VITE_GOOGLE_GIRIS|public-prereg|prereg_submission|lottery_public_takip|
  rate_limit_hit|assertRate|@sentry|reportError|ai-assistant|help-center|netgsm` (büyük İ: satır VEYA `toLocaleLowerCase('tr')`);
  izin listesi gerekçeli: `legal/metinler.ts` (Y10), `lib/destek.ts` + iki hukuk bileşeni (K-Y3-10), `features/kura-public/*`
  + `routes/kura.tsx` + `lottery-verify` (K-Y3-1), davet dosyaları (K-Y3-2), MFA satır içi kalıntı anan pgTAP (Y5), `accept-invite`;
  kırmızı-önce öz-testleri; ASCII büyük I regresyonu)
- Modify: bayat yorum hedefleri (Opus ölçer; bilinen örnekler: `lib/oto-taslak.ts`, `hooks/use-locations.tsx`, `hooks/use-session.tsx`,
  `routes/kok-hata.tsx`, `_shared/beacon.ts`, `manage-lottery/index.ts`, `_shared/cors.ts`, `_shared/roller.ts`, `features/legal/
  api.ts`), `docs/runbooks/restore.md` (Sentry/Netgsm/Turnstile/`ai-assistant`/`public-prereg` anmalarına "(Y3'te söküldü)" notu —
  tam yeniden yazım Y8/Y9), `docs/route-redirects.md` tarihçe satırları, `README.md`/`README.en.md` kalan anmalar, `teknik-mimari.md`
  (§7.4 RPC/EF envanteri, §9.4, §10.2/10.3, §14.1 kalanlar)

**Interfaces:** Kabul: bekçi PASS + mutasyon kanıtı; genel grep (yorum dahil) kartta ölçülür; tam vitest 0 fail; `satir-atif-bekcisi`
belge modu; `h1-parite-guard`.

- [ ] **Adım 0 (Fable):** sözcük kümesiyle taban grep (yorumsuz / yorumlu); hedef listesi.
- [ ] **Adım 1 (Sonnet-A):** bekçi (kırmızı-önce) + yorum süpürmesi (kod).
- [ ] **Adım 2 (Sonnet-B):** belgeler + yorum süpürmesi (test/e2e/belge).
- [ ] **Adım 3 (Fable, kabul):** betik; tam vitest; lint; build; commit
  `test(yerel): platform/kimlik kalıntı bekçisi eklendi, bayat yorumlar süpürüldü, runbook ve belgeler Y3 sonrası duruma çekildi (Y3-7)`.

> **Koşu kaydı Y3-7 (2026-11-17) — KAPANDI, tek koşu, dört paket, geri gönderim 0, devir 0; commit `7c8770de` (89 yol: 87 değişen + 2 yeni; +1 068 −544).**
> **Çalışma düzeni:** bu koşu yeni düzenin (CLAUDE.md "Çalışma düzeni", 2026-11-17) İLK koşusudur — takım lideri Fable 5.2 (efor `high`) +
> dört Opus 5.5 alt oturumu; iş akışı ve Sonnet yok. Yukarıdaki "Adım 1 (Sonnet-A) / Adım 2 (Sonnet-B)" satırları eski düzenin kaydıdır.
> **Kart:** TASLAK 3 (Fable kararları F1–F11, ekran / metin kararı M1; 224 kabul ölçütü; kart dosyaları oturum `725182dd-…` scratchpad `gecis/`).
> 1. tur denetimi "koşuya hazır değil" (hepsi işlendi), 2. tur üç denetçi "koşuya hazır" (yüksek 0 / orta 0 / düşük 22 — TASLAK 3'te işlendi);
> 3. tur (TASLAK 2 → 3 fark denetimi) eski iş akışı emekli edilirken YARIM kaldı — yerine koşu öncesi taban ölçümü HEAD `2d2199a4`te eski tabanla
> birebir karşılaştırıldı (fark 0) ve kabul aracı koşu sonunda tam ölçüldü.
> **Kullanıcı kararları (2026-11-17, plan onayı):** dört paketlik bölüm; M1 — giriş ekranı "Nasıl çalışır?" 1. adım cümlesi
> "Başvurular okul yönetimince kaydedilir ve incelenir." (iki README'deki eşiyle); üç ölü sözlük anahtarının silinmesi; katalog (işlev gövdesi)
> yorumları için migration YOK → Y5 / Y7; `supabase/` kökünde kalan satır numaralı atıflar + satır-atıf bekçisinin o köke genişletilmesi → Y5;
> onaylı plandan sapmalar F11 (i–xi: iki yeni dosya, sözcük kümesi 22 → 41 desen, izin listesi 8 girdi, e2e senaryosu, ölü anahtarlar, `95` etiketi).
> **Paketler (dosyalar çakışmaz; hepsi ilk turda kabul):** P1 bekçi + e2e (9 yol, efor `high`; veritabanı ve e2e komutlarının tek sahibi) ·
> P2 `supabase/` yorum süpürmesi (39 yol, `medium`) · P3 web yorum süpürmesi + küçük düzeltmeler (37 yol, `medium`) · P4 belgeler (4 yol, `medium`).
> Paketler arası arayüz karttaydı: M1 cümlesi (P3 ↔ P4), bekçinin 41 deseni ve 8 izinli yolu.
> **Sonuç:** yeni `tests/platform-kimlik-kalinti-bekcisi.test.ts` (17 test) + ortak `tests/kalinti-tarama.ts` (Y2 bekçisi oradan içe aktarır, 17 testi
> aynen); Y3'te silinen dosyaya işaretsiz atıf 44 → 2; `supabase/` kökünde işaretsiz satır numaralı atıf 194 → 120; `uyarilar.spec.ts` ikinci test
> (yazıyı üret → indir → PDF → veritabanı kanıtı), `kura-kabul` tören saati yukarı yuvarlanır; `teknik-mimari.md` D1–D23 + N1–N6, `restore.md`
> R1–R8, iki README'de tek satır. Migration yok; sunucu programlarında yalnız yorum.
> **Kabul kapıları (lider ölçtü; işçi raporuna dayanılmadı):** kapsam 89 yol = kart listesi; kabul aracı `PASS=224 FAIL=0`; typecheck + lint temiz;
> tam vitest 416 dosya / 7 865 test; build + `check:bundle` (254,44 KB) + `check:headers`; `deno check` 18 program; `db reset` + `test db`
> 118 dosya / 5 453 iddia; `supabase stop` + `start`; tam e2e 28 dosya / 61 test (ilk koşuda; atlanan / kararsız 0); bekçi mutasyon kanıtı 5 / 5
> (benzetim kopyasında); giriş ekranı görsel turu iki genişlik × iki tema kırmızı 0; D2 sayıları katalogdan 150 / 95 / `{public}` 92 + `{authenticated}` 3.
> **Kapsam dışı bulgular (düzeltilmedi):** `manage-attendance-alerts/index.ts` içinde manifest dışı satır numaralı atıflar (Y5 devrinde);
> `teknik-mimari.md` §7.4'te `get_prereg_form` satırının G45 sürümü düşmüş adı anıyor (kapalı liste dışı → Y10 yeniden yazımı);
> tasarım kancasının `app.css` içindeki proje yazı tipi için verdiği uyarı (yanlış alarm).
> **Devirler:** kartın "Sonraki kartlara devirler" listesi aynen geçerli (Y4 / Y5 / Y7 / Y8 / Y10). **Yeni tabanlar:** vitest 416 / 7 865 ·
> pgTAP 118 / 5 453 · e2e 28 / 61 · bundle 254,44 KB · Edge Function 18 · migration 278 (son damga `20261112190000`).
> **Dersler:** (1) dört paralel işçide veritabanı / e2e komutlarının tek sahibi olması yeterli oldu — çakışma yaşanmadı; (2) kabul ölçütü
> komut + beklenen çıktı olarak kartta hazır olunca işçiler soru sormadan döngüyü kapattı (geri gönderim 0); (3) kart dosyaları geçici
> dizinde durduğu için onaydan sonra bekletmeden dağıtıldı — sonraki kartlar kalıcı bir yerde tutulmalı.

### Y3 kapanışı (Fable)

> **Y3 kapanış kaydı (2026-11-17) — lider (Fable 5.2) yazdı; işçi paketi yok (yalnız kural dosyası, plan ve süreç satırları).**
> **Son-gövde taraması** (`y3-son-govde-tara.sh` v3, `db reset` sonrası yerel katalog): sökülen desenlerin hepsi 0 —
> `is_platform_admin`, üç destek tablosu, `platform_announcements`, `platform_duyuru`, `destek_yazma_bekci` / `_engelli`,
> `mfa_aal2_kapisi`, `hesap_dogrulanmis_faktor_var`, `mfa_recovery_codes`, `eposta_dogrulanmis`, `rate_limit`, `prereg`,
> `lottery_public_takip`, `assistant.use`, `sms`; `admin_*` adlı işlev 0. Bilinen kalıntılar tabloyla birebir: `suspended` 1
> (`set_member_status`), `mfa_gerekli` 2 (`export_organization_pii`, `log_organization_export`), `mfa_dogrulanmis_faktor_var` çağıran 7
> (+ sabit `false` işlev = 8), `mfa_` 8, `aal2` 7, `request_ip` 5 (kendisi + `get_child_health_summary`, `log_data_export`,
> `log_health_export`, `log_pii_view`), `lottery_public` 2 (`payload`, `status`). **Sayımlar:** public işlev 214 · BASE TABLE 78 ·
> politika public 150 / storage 13 / realtime 0 · zamanlanmış iş 6 · kova 8 · sunucu programı 18.
> **Koşular (11):** Y3-1 `440cbdbd` + Y3-1b `55d31655` · Y3-2b `44bdc4cb` · Y3-2a `60b3a289` · Y3-3 `245fd1be` · Y3-4a `b9fbe2af` ·
> Y3-4b `b95bf7dd` · Y3-5a `debfeee5` · Y3-5b `6aece1e3` · Y3-6 `fc1aa0eb` · Y3-7 `7c8770de`. Son tabanlar: vitest 416 / 7 865 ·
> pgTAP 118 / 5 453 · e2e 28 / 61 · ilk yükleme paketi 254,44 KB · migration 278 (son damga `20261112190000`).
> **🔒 Kullanıcı adımı:** Sentry hesabı kapatıldı (kullanıcı bildirimi 2026-11-17; K-YW-50).
> **Belgeler:** CLAUDE.md (K-Y3-7: G91 ve G110 maddeleri silindi, "Çok kiracılılık" → "Tek okul", takvim satırı, Sentry notu);
> `teknik-mimari.md` §1 Y3 ✅ + §19 2026-11-17 Y3 satırı; yol haritası §1 Y3 satırı, §2 Y3 kapanış notu (karar farkları + Y4 planı
> girdileri), §4 Y3 / Y7 notları, §6 Y3 satırı; tasarım §14 Y3 kabulü + Y7 satırı + değişiklik kaydı.
> **Push (2026-11-17, kullanıcı onayıyla):** `ffb5635f..6429fa47`, 32 commit; `ci` ve `saas-e2e` yeşil (koşu kimlikleri aşağıdaki maddede).
> **Açık kalan:** Y4 planı (ayrı iş).

- [x] Son-gövde taraması v3 "Y3 sonu beklenen" tablosuyla birebir; katalog sayımları (işlev, tablo 78, politika, cron 6, kova 8, EF 18)
  yol haritası §6 ve teknik-mimari §19 Y3 satırına.
- [x] CLAUDE.md tek commit (K-Y3-7): G91 + G110 maddeleri silinir, "Çok kiracılılık" → "Tek okul", GEÇİŞ bloğu takvim satırı
  ("G91 / G110 ve Çok kiracılılık Y3'te kalktı").
- [x] teknik-mimari §19 Y3 satırı + §1 Y3 ✅; tasarım §14 Y3 kabulü "bilinen kalıntı listesi hariç boş" + Y7 satırı (yardım kataloğu
  ve Sentry/Turnstile kodu Y3'te) — değişiklik kaydıyla; yol haritası §2 Y3 (6) ↔ §4 Y3/Y7 çelişkisi, §4 Y3 listesi (K-Y3-1/2/3),
  Y4 planı girdileri ("boş form yazdır + Excel içe aktarma", davet akışı, üye askısı, AI şablonları Y7), §6 satırı; Y3 planı koşu
  kayıtları; hafıza.
- [x] 🔒 Kullanıcı adımı: Sentry hesabı kapatılır (K-YW-50). Fable adımı yazar, kullanıcı yapar; sonucu §19'a.
- [x] `dev`'e toplu push; `ci` + `saas-e2e` dispatch yeşil — 2026-11-17: `ffb5635f..6429fa47` (32 commit; kullanıcı onayıyla);
  `ci` koşu 44159663336 `success` (21 dk), `saas-e2e` koşu 44159688688 `success` (9,5 dk), ikisi de `6429fa47` üzerinde.
- [ ] Y4 planı `writing-plans` ile (yol haritası Y4; "hazırlayan" alanı envanteri Y4 planında).
