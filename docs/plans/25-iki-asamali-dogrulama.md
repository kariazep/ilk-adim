# Plan 25 — İki Aşamalı Doğrulama (TOTP 2FA)

> **KAPANIŞ ŞERHİ 2026-08-21:** Bu plandaki "Zorunlu roller = yönetici (owner+admin) + muhasebe ·
> Geçiş süresi = YOK (bir sonraki girişte zorunlu kurulum)" kararı 2026-08-20'de G32 ile GERİ
> ALINDI — MFA kurulumu artık TÜM rollerde isteğe bağlıdır (kullanıcı kararı; migration
> üretilmedi). Yürürlükte kalanlar: yalnız TOTP, kurtarma kodları, `mfa_aal2_kapisi` restrictive
> RLS politikası, `MfaChallengeGate`, hız sınırı. Canlı: PR #107 → PR #108 (`main` = `30c770b`).
> Gövde tarihsel kayıt olarak DEĞİŞMEDİ.

**Kart:** `docs/gorev-kartlari/G25-iki-asamali-dogrulama.md` · **Dal:** `feat/g25-iki-asamali-dogrulama` (g24 üstüne)
**Kullanıcı kararları (2026-08-15):** Yöntem = **yalnız TOTP** · Zorunlu roller = **yönetici (owner+admin) + muhasebe** · Geçiş süresi = **YOK** (bir sonraki girişte zorunlu kurulum)

---

## Faz 0 — Keşif özeti (tamamlandı, 2 ajan)

### İzinli API listesi (beyaz liste — bunun dışına çıkılmaz)

Kaynak: kurulu `@supabase/auth-js@2.110.9` tip tanımları + https://supabase.com/docs/guides/auth/auth-mfa (+/totp alt sayfası).

**İstemci (anon key, tarayıcı):**
- `supabase.auth.mfa.enroll({ factorType: 'totp', friendlyName?, issuer? })` → `{ id, totp: { qr_code, secret, uri } }` — `qr_code` hazır SVG, **QR kütüphanesi EKLENMEZ**
- `supabase.auth.mfa.challengeAndVerify({ factorId, code })` ← tercih edilen (tek adım)
- `supabase.auth.mfa.challenge({ factorId })` / `verify({ factorId, challengeId, code })`
- `supabase.auth.mfa.unenroll({ factorId })` — **verified faktörü silmek aal2 oturum GEREKTİRİR**
- `supabase.auth.mfa.listFactors()` — DİKKAT: `data.totp` yalnız verified; unverified için `data.all` filtrelenir
- `supabase.auth.mfa.getAuthenticatorAssuranceLevel()` — `{ currentLevel, nextLevel, currentAuthenticationMethods }`; ağ çağrısı yok (yerel JWT)
- `supabase.auth.signOut({ scope: 'global' | 'local' | 'others' })`
- `supabase.auth.onAuthStateChange` (`MFA_CHALLENGE_VERIFIED` olayı dahil)

**Sunucu (service_role, yalnız Edge Function):**
- `supabase.auth.admin.mfa.deleteFactor({ id, userId })` — parametre adı `id` (factorId DEĞİL); verified faktör silinince kullanıcının tüm oturumları düşer
- `supabase.auth.admin.mfa.listFactors({ userId })`

**SQL:** `auth.jwt()->>'aal'`, `auth.uid()`, `auth.mfa_factors` (okuma), `auth.sessions` (yalnız service_role/security definer).

### AAL kapı deseni (dokümandan)

`currentLevel=aal1 && nextLevel=aal2` → doğrulanmış faktör var ama bu oturum kodu girmedi → **kod ekranı**. `verify` başarılı olunca oturum aal2 olur ve token yenilemede **korunur** (kod tekrar sorulmaz).

### VAR OLMAYANLAR (icat edilmez)

- ❌ `mfa.enable/disable/setup/confirm/getFactors` — yok; ❌ istemcide `deleteFactor` — yalnız admin
- ❌ Kurtarma kodu özelliği — Supabase'de YOK → özel tablo + EF (aşağıda)
- ❌ Cihaz hatırlama / trusted-device API — YOK → app-seviyesi (D1 kararına bağlı)
- ❌ Oturum listeleme API (`listUserSessions` vb.) — YOK → `auth.sessions`'a service_role ile EF üzerinden
- ❌ Kullanıcı-başına hatalı-deneme kilidi — Supabase yalnız IP bazlı (15/dk, patlama 30 — Faz 1 düzeltmesi, bkz. ek) sınırlar → kilit bizim (rate_limits)
- ❌ `qrcode`/`otplib` gibi yeni npm bağımlılığı; ❌ kendi TOTP algoritması (kart YAPMA maddesi)
- ❌ Permissive aal2 RLS politikası — **`as restrictive` şart**, yoksa hiçbir şey zorlamaz

### Kod tabanı çapaları (kopyalanacak desenler)

| İhtiyaç | Kaynak |
|---|---|
| Giriş sonrası akış / tek signIn çağrısı | `apps/web/src/routes/auth/login.tsx:39-50`, `features/auth/api.ts:11-14` |
| Yeni route guard (muaf yollar, 4 durum) | `apps/web/src/routes/guards.tsx:99-143` (`RequireActiveSubscription`) |
| Lazy route kaydı | `apps/web/src/routes/router.tsx:132` (`suspended()`), `:320-325` |
| Profilim'e bölüm ekleme (çıpa, satır düzeni) | `routes/settings/profile.tsx` `#ayar-tema` bloğu + `features/settings/ayar-dizini.ts` |
| Türkçe metin kataloğu + hata kodu haritası | `features/auth/messages.ts` (`AUTH_METIN`, `mapAuthError`) |
| EF iskeleti (CORS/json/err/gate/serve) | `supabase/functions/manage-attendance-alerts/index.ts:100-227`, `:1057-1101` |
| İstemci EF çağrısı + hata normalizasyonu | `features/attendance-alerts/api.ts:370-405` + `features/shared/edge-error.ts` |
| Rate limit | `supabase/functions/_shared/rate-limit.ts` + `migrations/20260803150000_rate_limit_fn.sql` |
| Audit action kaydı (kapalı katalog) | `packages/shared/src/audit-actions.ts` — **önce anahtar, sonra kod** |
| Migration başlığı + GERİ ALMA + default-deny | `migrations/20260816100000_g24_uyari_sema.sql:1-62`, `:117-119`, `:225-259` |
| pgTAP (iki-org fikstür, K4 kuralı, izolasyon ±) | `supabase/tests/database/62_uyari_sema.sql` — yeni dosyalar **65_**'ten başlar |
| Panoya kopyala / yazdır | `lib/clipboard.ts` (`panoyaKopyala`), `lib/print.ts` (`belgeAdiylaYazdir`) |
| "Kaydettim" onayı | `components/ui/confirm-dialog.tsx` |

**Bağlayıcı kısıtlar:** bundle bütçesi 260 KB, mevcut 259.87 KB (`scripts/check-bundle-budget.mjs` — eager giriş zinciri ölçülür; lazy chunk'lar hariç). `config.toml`'da `[auth.mfa.totp] enroll_enabled/verify_enabled = false` → `true` yapılacak. Rol kaynağı `organization_members.role`; JWT'de rol claim'i yok.

---

## Mimari kararlar

**M1 — Zorlama modeli (iki katman):**
1. **Uygulama kapısı:** `RequireMfa` (aal1→aal2 ise kod ekranına yönlendir; RequireAuth'tan hemen sonra) + `RequireMfaEnrolled` (rol ∈ {owner, admin, accounting} ve verified faktör yoksa kurulum ekranına kilitle; RequireOrg'dan sonra — rol oradan gelir).
2. **Veritabanı kapısı:** dokümandaki **"opted-in" restrictive RLS** politikası tüm RLS'li public tablolara: verified faktörü olan kullanıcı aal1 JWT ile HİÇBİR veriye erişemez. Faktörü olmayan (ör. veli) etkilenmez. Böylece parolası çalınan kayıtlı kullanıcı API'yi doğrudan çağırarak app kapısını atlatamaz.
   - Gelecek sigortası: "her RLS'li tablonun aal2 restrictive politikası var mı" bekçi pgTAP assert'i.

**M2 — Kurtarma kodu semantiği:** Supabase aal2 oturumu sahteleyemeyiz. Kod tüketilince EF, `admin.mfa.deleteFactor` ile TOTP faktörünü siler → kullanıcı aal1 ile girer, kurulum ekranı yeniden kurdurur. Yani "kurtarma kodu ile giriş" = **2FA sıfırlama + zorunlu yeniden kurulum**. Kartın "kurtarma kodu ile giriş çalışıyor" kriterini karşılar; rapor ve UI metninde bu semantik açıkça yazılır.

**M3 — Hatalı deneme kilidi:** `verify` istemciden DEĞİL, `manage-mfa` EF üzerinden geçer (EF, kullanıcının JWT'siyle userClient kurup `challengeAndVerify` çağırır, dönen oturumu istemciye verir; istemci `setSession`). Kilit: `rate_limits` + `assertRate('mfa_verify', userId, 5, 300)` → 5 hatalı denemede 5 dakika kilit, `429 hiz_siniri`. Supabase'in IP sınırı (15/dk, patlama 30 — Faz 1 düzeltmesi) yedek katman; bu kapı sanılandan ~60x GEVŞEK olduğu için kullanıcı-başına kilit ZORUNLU. **Faz 1'de spike:** Deno'da user-JWT'li `mfa.challengeAndVerify` doğrulanır; olmadı → B planı: MFA Verification Attempt Hook (plan katmanına bağlı) veya istemci-doğrudan verify + yalnız IP sınırı (kart kriteri zayıflar, kullanıcıya sorulur).

**M4 — 2FA kapatma:** SDK gereği verified faktörü silmek aal2 ister. Karttaki "parola doğrulaması" yerine **güncel TOTP kodu** ile onay (daha güçlü; sapma raporda gerekçelenir). Akış: kod gir → `challengeAndVerify` → `unenroll` → kurtarma kodları temizlenir.

**M5 — Oturum yönetimi (Faz 3 revizyonu):** listeleme API'si yok → **EF `list-sessions` DEĞİL**, doğrudan istemcinin çağırdığı `mfa_oturumlarim()` DEFINER RPC'si (`20260817120000_g25_mfa_rpc.sql`, yalnız kendi satırları: user_agent, ip, created_at, aal). Gerekçe tek cümle: `has_table_privilege('service_role','auth.sessions','select')` = false ve `auth` şeması PostgREST'e açık değil. Tekil oturum sonlandırma API'si yok → UI'da "Diğer tüm oturumları sonlandır" (`signOut({ scope: 'others' })`). Kart minimumu karşılanır.

**M6 — Bundle stratejisi:** Tüm G25 ekranları lazy. `login.tsx`'e DOKUNULMAZ (yönlendirmeyi RequireMfa yapar). Eager büyüme yalnız `guards.tsx`'te (~birkaç yüz bayt) → önce yer açılır: `RegisterPage` + `ForgotPasswordPage` lazy'ye alınır (giriş tasarımına dokunmadan; kartın YAPMA maddesi ihlal edilmez). Her fazda `npm run check:bundle` kanıtı.

**Çözülen kararlar (kullanıcı onayı 2026-08-15):**
- **D1 — "Bu cihazı 30 gün hatırla": KALDIRILDI.** M1'in DB kapısıyla birbirini dışlıyordu (cihaz atlaması oturumu aal1 bırakır, restrictive RLS erişimi keser). Kalıcı oturum (varsayılan) cihazda oturumu zaten canlı tutar ve aal2 token yenilemede korunur; kod yalnız yeni parola girişinde sorulur — fiilî cihaz-hatırlama deneyimi budur. Kart kriteri "cihaz hatırlama süresi dolunca tekrar kod" raporda bu kararla kapatılır.
- **D2 — Etkinleştirme e-posta bildirimi: KAPSAM DIŞI.** Resend/domain MVP Hafta-17'ye ertelenmiş; özel işlem e-postası altyapısı yok. Arayüzde "etkinleştirildi" bilgisi + audit kaydı yeter; e-posta, Hafta-17 Resend kalemine not düşülür.

---

## Faz 1 — Zemin ve doğrulamalar

**Ne:** dal `feat/g25-iki-asamali-dogrulama` (g24 ucundan) · `supabase/config.toml`'da `[auth.mfa.totp]` iki bayrak `true` · Register/Forgot lazy'ye alınıp bütçe boşluğu ölçülür (hedef ≥ 3 KB) · **Spike:** Deno'da user-JWT ile `challengeAndVerify` (M3) · Hosted projede TOTP MFA'nın plan katmanında açılabilirliği (Supabase MCP `get_project`/config ile bakılır; panel adımı gerekiyorsa 🔒 kullanıcı maddesi).
**Doğrulama:** `npm run build && npm run check:bundle` çıktısı (yeni boşluk raporlanır); spike sonucu KANIT (çalışan çağrı ya da hata metni); vitest yeşil.
**Anti-desen:** guard'lara feature import'u eklemek (`guards.tsx:145-156` uyarısı); config.toml'da phone/webauthn bayraklarını açmak.

**Faz 1 sonucu:** bulgular, ölçüm ve spike kararı için bkz. bu dosyanın sonundaki "Faz 1 bulguları" bölümü.

## Faz 2 — Veritabanı (migration + pgTAP)

**Ne:** `2026081?_g25_mfa.sql` migration(lar):
- `mfa_recovery_codes(user_id, code_hash, created_at, used_at)` — org kolonu YOK (auth-seviyesi, `profiles` emsali); RLS açık + **sıfır politika** (yalnız service_role, `rate_limits` emsali); default-deny grant üçlüsü.
- Tüm RLS'li public tablolara **opted-in aal2 restrictive** politika (dokümandaki kalıp birebir; DO döngüsü + açık liste yorumu).
- `audit-actions.ts`'e anahtarlar: `member.2fa_reset`, `member.2fa_recovery_used` (diff yalnız `target_user_id` — veri minimizasyonu §7.2c).
- Migration başlığı: İskelet satırları + **GERİ ALMA** SQL'i (g24 emsali).
**Doğrulama:** pgTAP `65_mfa_sema.sql` (şema, ACL ±, izolasyon ±, K4 pozitif/negatif çiftleri) + `66_mfa_aal_politika.sql` (`request.jwt.claims`'e `aal` yazarak restrictive politika ± + "her tabloda politika var" bekçi assert'i). CI `supabase test db` yeşil.
**Anti-desen:** permissive politika; `role_can`'a dokunmak (yeni izin YOK); kurtarma kodunu düz metin/geri-çözülebilir saklamak.

## Faz 3 — Edge Function `manage-mfa`

**Not (Faz 6 tutarlılığı için):** Faz 3 yalnız Edge Function DEĞİL, bir
migration da İÇERİR — `20260817120000_g25_mfa_rpc.sql` (üç `security
definer` RPC: `mfa_oturumlarim`, `consume_mfa_recovery_code`,
`replace_mfa_recovery_codes`) — S-1 gerekçesiyle (migration başlığı:
`service_role` dahi `auth.sessions`'ı doğrudan okuyamaz, `auth` şeması
PostgREST'e açık değil — has_table_privilege ölçümü migration dosyasında).

**Ne:** g24 iskeletinden klon; action'lar:
- `verify` — M3 (kilit + challengeAndVerify + oturum döndür)
- `recovery-consume` — hash eşle, `used_at` damgala, `admin.mfa.deleteFactor`, audit `member.2fa_recovery_used`; sıkı limit (`5/3600`)
- `recovery-regenerate` — aal2 JWT şart; 10 kod üret (`crypto.getRandomValues`, XXXX-XXXX biçimi), SHA-256 hash yaz, düz kodları BİR KEZ döndür; eskileri sil
- `admin-reset` — `ROL_KUMELERI.adminler` + aynı-org üyelik kontrolü + `deleteFactor` + audit `member.2fa_reset`
- ~~list-sessions~~ — **EF aksiyonu DEĞİL**: `mfa_oturumlarim` DEFINER RPC'si (M5 revizyonu, bkz. Faz 1/3 bulguları). Faz 3 ayrıca `20260817120000_g25_mfa_rpc.sql` migration'ını içerir.
**Doğrulama:** her action için `assertRate` anahtarı tablosu raporda; userClient/serviceClient doktrini (erişim kararı userClient'ta); `edge-error.ts` kodları (`yetkisiz/gecersiz_girdi/hiz_siniri/...`) korunur; vitest ile istemci `api.ts` birim testleri.
**Anti-desen:** service_role ile erişim kararı vermek; kurtarma kodunu loglamak/Sentry'ye sızdırmak (`reportError` scrub); `verify_jwt=false` yapmak.

## Faz 4 — Arayüz (frontend-design skill eşgüdümünde)

**Ne:** `features/mfa/` (api.ts, messages.ts `MFA_METIN` + `mapMfaError`: `mfa_verification_failed/mfa_challenge_expired/insufficient_aal/over_request_rate_limit/mfa_factor_name_conflict` → Türkçe):
1. **Kod ekranı** `/auth/dogrulama` (lazy, AuthLayout): tek input (autofocus, `inputMode=numeric`, yapıştırma, 6 hane), kurtarma kodu bağlantısı, kilit/hata durumları. `RequireMfa` guard'ı yönlendirir — login.tsx'e dokunulmaz.
2. **Zorunlu kurulum ekranı** `/auth/mfa-kurulum` (lazy, `subscription-expired` emsali): yalnız zorunlu-rol + faktörsüz kullanıcı; çıkış tek seçenek signOut.
3. **Profilim → "Güvenlik" bölümü** (`#ayar-guvenlik`, tüm roller): etkinleştir sihirbazı (QR `<img src={qr_code}>` + secret'ı parola-tipi alanda göster + kod doğrula + kurtarma kodları BİR KEZ: kopyala `panoyaKopyala` / yazdır `belgeAdiylaYazdir` / indir .txt Blob — "Kaydettim" onayı `confirm-dialog` ile alınmadan kapanmaz), kapat (M4), kodları yenile, `#ayar-oturumlar` oturum listesi + "diğerlerini sonlandır". `ayar-dizini.ts`'e iki kayıt.
4. **Hesaplar sekmesi:** üye satırına "2FA sıfırla" (mevcut üye-yönetim izniyle; confirm-dialog).
5. Guard'lar: `RequireMfa` + `RequireMfaEnrolled`, **lazy `routes/mfa-gate.tsx`**'te (`MfaChallengeGate`/`MfaEnrollGate` — `guards.tsx`'e EAGER EKLENMEZ; `RequireActiveSubscription` mantığıyla birebir, router'a mevcut `suspended()` deseniyle lazy bağlanır; eager büyüme 0 bayt, `features/mfa/api.ts`/`MFA_METIN`'i serbestçe import eder). Gerekçe: B5 (aşağıda, ONAYLANDI).
**Doğrulama:** 4 durum (yükleniyor/boş/hata/yetkisiz) her ekranda; design-guard + kontrast testleri; `check:bundle` (eager büyüme YALNIZ `router.tsx` bağlantı satırları — kapılar lazy `routes/mfa-gate.tsx`'te, B5; ölçüm: 259.10 → 259.36 KB); `/dev/showcase` gerekmiyor (yeni ui/ bileşeni yok — mevcut Input kullanılır).
**Anti-desen:** giriş ekranı tasarımına dokunmak (YAPMA maddesi); ham `<button>/<input>`; hardcoded metin (katalog dışı); `qr_code`/`secret`/`uri`'yi console'a yazmak (JSDoc uyarısı); yeni Badge tonu.

## Faz 5 — Testler

**Ne:** vitest: guard davranışları (aal1→aal2 yönlendirme, zorunlu-rol kilidi, veli muafiyeti), kod ekranı (hata/kilit), kurulum sihirbazı ("Kaydettim"siz kapanmaz), messages haritası, audit-actions bekçisi yeşil. pgTAP Faz 2'de. E2E: gerçek TOTP kodu üretimi ek bağımlılık ister → **e2e YOK, canlı duman listesi** ile (önceki kartların 🔒 kalıbı).
**Doğrulama:** `npm run lint && npm run typecheck && npm run test && npm run build && npm run check:bundle` tam gate çıktısı.

## Faz 6 — Kapanış ve doğrulama

**Ne:** teknik-mimari.md güncellemesi (yeni §7.2h: 2FA mimarisi — M1-M6 kararları, EF sözleşmesi, tablo; §19 test envanteri) · `docs/audit/25-iki-asamali-dogrulama.md` raporu (kabul kriterleri tek tek kanıtla; M2/M4 sapmaları gerekçeli; 🔒 canlı duman listesi: hosted MFA bayrağı, gerçek authenticator ile kurulum+giriş, kilit denemesi, admin sıfırlama, kurtarma kodu akışı) · Opus final incelemesi · yerel commit zinciri (feat/fix/docs/test, Türkçe gövde, Co-Authored-By trailer). **Push YOK** (toplu-push politikası).
**Doğrulama:** kartın 9 kabul kriteri × kanıt satırı raporda; Opus "merge'e hazır" kararı.

---

## Kabul kriteri ↔ faz eşlemesi

| Kart kriteri | Faz |
|---|---|
| 3 soru cevaplandı | ✔ (bu plan başlığı) |
| TOTP kurulum + giriş uçtan uca | 3+4, kanıt 5/🔒 |
| Kurtarma kodları hash'li | 2 |
| Kurtarma koduyla giriş | 3+4 (M2 semantiği) |
| Admin sıfırlama loglanıyor | 2+3 |
| Hatalı kod → hız sınırı | 3 (M3) |
| Zorunlu rol kurulumsuz geçemez | 4 (RequireMfaEnrolled) |
| Cihaz hatırlama süresi | KALDIRILDI (D1 kararı, 2026-08-15) — raporda gerekçeli |
| `npm run build` hatasız | her faz |

---

## Faz 1 bulguları (2026-08-15 — Opus doğrulama kaydı)

### B1 — Hosted plan: TOTP için ENGEL YOK, ama config.toml prod'a GİTMİYOR

Supabase MCP (salt-okunur): org `kariazep's Org` (`vvmmtwpntfldulvvezbv`) **plan
= `free`**; projeler `anaokulu-prod` (`xynjhmbloskdjfkeefjc`, ACTIVE_HEALTHY) ve
`anaokulu-dev` (`ypetyxojkqvswephlfil`, **INACTIVE** — free-plan duraklatması).

`config.toml`'daki "Multi-factor-authentication is available to Supabase Pro
plan." satırı **CLI şablon metniydi ve TOTP için geçersizdi**: ücretli/eklenti
ürün **Advanced MFA — Phone** (SMS/WhatsApp, saatlik ücretlendirilen add-on);
**App Authenticator (TOTP) plan kapısı taşımaz** (MFA kılavuzunda hiçbir plan
koşulu yok; self-hosting kılavuzu "TOTP is enabled by default" diyor).
⇒ **Free plan G25 için engel değil.** Satır Faz 1'de düzeltildi (commit 5696177).

**KRİTİK:** `.github/workflows/saas-deploy.yml:42-51` yalnız `supabase db push`
+ `functions deploy` çalıştırır — **`supabase config push` YOKTUR**. Yani
`[auth.mfa.totp]` bayrakları **yalnız yerel stack'i** bağlar; barındırılan
projede aynı ayar PANELDEN yönetilir (aynı tespit:
`docs/audit/09-guvenlik-denetimi.md:76`).

- 🔒 **Kullanıcı adımı (Faz 6 canlı duman listesine):** Supabase Dashboard →
  `anaokulu-prod` → Authentication → **Multi-Factor Authentication** → **App
  Authenticator (TOTP)**: *Enroll* + *Verify* AÇIK olmalı (hosted varsayılanı
  büyük olasılıkla zaten açık — ekran görüntüsüyle doğrulanmalı). **Phone /
  WebAuthn KAPALI kalmalı.**
- ⚠️ **Açık karar (kullanıcıda):** deploy iş akışına `npx supabase config push`
  eklemek mümkün ama prod'un TÜM auth ayarlarını (parola politikası, e-posta
  şablonları, oran sınırları) config.toml'dan ezer. G09, prod panel değerlerinin
  config.toml'dan FARKLI olduğunu tespit etmişti ⇒ riskli; **G25 kapsamında
  YAPILMAZ**.

### B2 — Hız sınırı düzeltmesi

Supabase Production Checklist: `/auth/v1/factors/:id/challenge` ve
`/auth/v1/factors/:id/verify` → **IP başına 15 istek/DAKİKA** (30'a kadar
patlama). Plandaki "15/saat" ~60x yanlıştı (satır 40 ve 75 düzeltildi). Karar
değişmiyor; M3'teki kullanıcı-başına `rate_limits` kilidinin gerekçesi GÜÇLENİYOR
— Supabase'in IP kapısı tek başına anlamlı bir koruma değil.

### B3 — EF verify spike'ı: DESK-CHECK sonucu (kaynak kodla kanıtlandı)

Kurulu `@supabase/auth-js@2.110.9` + `@supabase/supabase-js@2.110.9` kaynakları
okundu. **Öncül düzeltildi:** `mfa.*` metodları global `Authorization`
header'ını fiilen KULLANIR — çünkü (1) `__loadSession()` oturum yokken hata
DEĞİL `{session:null}` döner (`GoTrueClient.js:2459-2480`), (2) `_request` `jwt`
undefined ise `Authorization`'ı EZMEZ (`lib/fetch.js:87-92`), (3) supabase-js
auth istemcisini `{Authorization: Bearer anon, apikey: anon, ...globalHeaders}`
ile kurar, bizim global header anon'u ezer (`SupabaseClient.ts:620-629`).
⇒ EF içinde `challengeAndVerify` **muhtemelen çalışır**.

**Buna rağmen SDK KULLANILMAZ. Karar: doğrudan GoTrue REST fetch.** Gerekçe:

1. **Desteklenmeyen sözleşme.** auth-js "custom Authorization header + oturum
   yok" durumunu YALNIZ `getUser()` için özel ele almış
   (`hasCustomAuthorizationHeader`, `SupabaseClient.ts:645-648`); `mfa.*` için
   böyle bir kasıt yok.
2. **Kayan sürüm.** EF'ler `npm:@supabase/supabase-js@2` import eder
   (`manage-attendance-alerts/index.ts:69`) — bir minor sürüm bu davranışı
   sessizce bozarsa prod'da 2FA girişi kırılır, bizde kod değişikliği olmadan.
3. **Isolate'te oturum sızma riski.** `_verify` başarıda `_saveSession()` +
   `_notifyAllSubscribers('MFA_CHALLENGE_VERIFIED')` çağırır
   (`GoTrueClient.js:4813-4814`); Edge Runtime `policy = "per_worker"`
   (isolate yeniden kullanılır, `config.toml`) ve tüm EF istemcileri aynı
   varsayılan `storageKey`'i paylaşır.

**REST sözleşmesi (auth-js kaynağından birebir):**

```
POST {SUPABASE_URL}/auth/v1/factors/{factorId}/challenge
  headers: apikey: <SUPABASE_ANON_KEY>
           Authorization: Bearer <kullanıcı JWT>
           Content-Type: application/json;charset=UTF-8
  body:    {}                     // TOTP'de alan yok
  → 200 { id, type: 'totp', expires_at }          // id = challenge_id

POST {SUPABASE_URL}/auth/v1/factors/{factorId}/verify
  headers: aynı
  body:    { challenge_id, code }
  → 200 { access_token, token_type: 'bearer', expires_in, refresh_token, user }
```

Kaynak: `GoTrueClient.js:4831-4844` (challenge), `:4789-4813` (verify),
`lib/types.d.ts:889-920` (yanıt tipleri). İstemci dönen çifti
`supabase.auth.setSession({ access_token, refresh_token })` ile yükler → oturum
**aal2** olur (`aal` claim + `amr[0].method='totp'`). `SUPABASE_ANON_KEY` EF
ortamında mevcut (`manage-attendance-alerts/index.ts:1080`).
`enroll`/`unenroll`/`listFactors`/`getAuthenticatorAssuranceLevel` **istemcide
kalır** (tarayıcıda gerçek oturum var) — beyaz liste değişmedi.

**Faz 3 yerel doğrulama planı (Faz 3 kartının DOĞRULAMA bölümüne girer).**
Docker mevcut (server 29.6.2); `supabase` CLI PATH'te yok → `npx supabase`.
1. `npx supabase start` (Faz 1'de açılan TOTP bayrakları yerelde etkin).
2. Test kullanıcısıyla tarayıcıdan `mfa.enroll` → `factorId` + `secret`.
3. Geçerli 6-hane: gerçek authenticator uygulaması (tercih) VEYA scratchpad'te
   tek-kullanımlık RFC-6238 üreticisi — **repoya commit EDİLMEZ** ("kendi TOTP
   algoritmanı yazma" yasağı ürün kodu içindir).
4. `curl` ile iki uca kullanıcı JWT'siyle vur → 200 + dönen `access_token`
   payload'ında `aal: "aal2"` ve `amr[0].method: "totp"` = KANIT.

### B4 — Bundle ölçümü: hedef TUTMADI (0.90 KB < 3 KB)

| | Toplam (ilk yükleme, gzip) | Bütçeye kalan boşluk |
|---|---|---|
| Faz 1 öncesi (taban) | 259.87 KB | 0.13 KB |
| Faz 1 sonrası (commit 0e689a5) | **259.10 KB** | **0.90 KB** |

Kazanç yalnız **0.77 KB**; plandaki ≥ 3 KB hedefi TUTMADI. Kök neden: iki ekranın
kendine özgü kodu zaten küçüktü, ortak bağımlılıklar (`react-hook-form`, `zod`,
`FormField`/`Input`/`Button`/`toast`, `EmptyState`) `login.tsx` ve `guards.tsx`
üzerinden eager zincirde KALIYOR. Entry dağılımı (gzip): `index` 143.98 ·
`supabase` 51.08 · `hooks` 22.44 · `dist-qDT85DR4` 10.68 · `es2015` 9.39 ·
`useQuery` 7.73 · kalan 12 chunk toplam ~13.8.

Değerlendirilip ELENEN seçenekler: entry'de `/login` dışında lazy'ye alınacak
ekran KALMADI; `AppShell`'i (21-sekme sidebar + eager lucide ikon seti —
`scripts/check-bundle-budget.mjs`'in 250→260 gerekçesi) lazy'ye almak büyük
kazanç verir ama **G25 kapsamı dışıdır** (G14/G15'te oturmuş kritik yolu ve her
korumalı rotayı etkiler, ayrı görev kartı konusu).

### B5 — Faz 4 tasarım kısıtı ÖNERİSİ (✅ ONAYLANDI (Fable mimari onayı, 2026-08-15; kullanıcıya veto hakkıyla bildirildi))

0.90 KB boşlukla Faz 4'ün guard büyümesi (tahmin 0.4–0.9 KB gzip) sığmayabilir.
Opus önerisi: **MFA kapıları `guards.tsx`'e EAGER eklenmez**; `routes/mfa-gate.tsx`
adlı YENİ dosyada, `RequireActiveSubscription` mantığıyla birebir aynı ama
`<Outlet/>` döndüren iki layout bileşeni olarak yazılır ve router'a mevcut
`suspended()` deseniyle LAZY bağlanır:

```tsx
const MfaChallengeGate = lazy(() => import('./mfa-gate').then(m => ({ default: m.MfaChallengeGate })));
const MfaEnrollGate    = lazy(() => import('./mfa-gate').then(m => ({ default: m.MfaEnrollGate })));
// { element: suspended(<MfaChallengeGate />), children: [ ... ] }
```

- Eager büyüme **0 bayt** → 0.90 KB tampon olarak korunur.
- Plandaki "guard'lara feature import YASAK" kısıtı KONUSUZ kalır: gate kendi
  chunk'ında olduğu için `features/mfa/api.ts` + `MFA_METIN` kataloğunu
  serbestçe import eder (hardcoded string yasağı da temiz çözülür).
- İki gate tek dosyada → Vite TEK chunk üretir, oturumda bir kez iner.
- **Bedel:** korumalı rotanın ilk soğuk yüklemesinde gate chunk'ı ile rota
  chunk'ı SERİ iner (~20-50 ms, sonra önbellekli). `/login` etkilenmez (gate
  `RequireAuth` içinde). Güvenlik etkisi YOK — gerçek zorlama M1 katman-2'deki
  restrictive aal2 RLS politikasındadır.
- **Bu, Faz 4 madde 5'ten (satır 123 "guards.tsx, inline sorgu deseni")
  SAPMADIR.** Satır 125 Faz 4'te revize edildi.

**Faz 4 ve Faz 5 kartlarına konacak ölçüm kapısı (öneriden bağımsız, kesin):**
`npm run check:bundle` → `Toplam (ilk yükleme)` **≤ 259.10 KB**. Herhangi bir
artış = kartın DOĞRULAMA'sı BAŞARISIZ, düzeltilmeden commit yok.

---

## Faz 3 bulguları (2026-08-15)

B3'ün "Faz 3 yerel doğrulama planı" (yukarıdaki dört adım) Faz 3 kartının
DOĞRULAMA'sı olarak koşuldu: `npx supabase start` ile TOTP bayrakları açık
yerel stack → tarayıcıdan `mfa.enroll` → scratchpad'teki tek-kullanımlık
(repoya COMMIT EDİLMEYEN) RFC-6238 üreticisiyle geçerli 6-hane → `curl` ile
kullanıcı JWT'siyle iki uca (`/factors/{id}/challenge` → `/verify`, plan B3
sözleşmesi birebir). Sonuç: 200 + dönen `access_token` payload'ında
`aal: "aal2"` ve `amr[0].method: "totp"` — B3'ün "SDK muhtemelen çalışır ama
yine de ham GoTrue REST kullanılır" kararı KANITLANDI.

429 duman testi: `mfa_verify:{userId}` 5/300 kilidine altıncı hatalı denemede
`assertRate` bir `RateLimitExceededError` fırlatıyor, `manage-mfa`'nın
`Deno.serve` catch bloğu bunu `429 hiz_siniri`'ye çeviriyor; istemci tarafı
eşleme ayrıca `apps/web/tests/features/mfa-api.test.ts:88-89`'da birim
testiyle kapalıdır.

**Ertelenen bulgu:** `gotrue()` yardımcısında (`manage-mfa/index.ts:119`) bir
zaman aşımı/`AbortController` YOK — GoTrue'ya giden `fetch` teorik olarak
sınırsız asılı kalabilir. Faz 3 kartının kapsamı bunu içermiyordu; düzeltme
**Faz 5'e** (testler fazı, EF'e dokunmadan önceki son fırsat) not düşüldü.

### B6 — M4'ün "kurtarma kodları temizlenir" adımı: Faz 4'te geçici çözüm

`mfa_recovery_codes` istemciye tamamen kapalıdır (sıfır politika, yalnız
service_role) ve Faz 4 kartlarının kapsamı EF/migration içermiyordu. Bu
yüzden 2FA kapatma akışında temizlik, `challengeAndVerify` SONRASI ve
`unenroll` ÖNCESİ **best-effort `recovery-regenerate`** çağrısıyla yapıldı:
`replace_mfa_recovery_codes` delete+insert'i tek transaction olduğundan
eski kodlar gerçekten silinir, üretilen yeni kodlar hiç gösterilmeden atılır
(atıl kalır). Çağrı başarısız olursa (ör. `mfa_regen` 5/3600 limiti) kapatma
yine tamamlanır — kullanıcı niyeti önceliklidir.

**Güvenlik değerlendirmesi (Opus S8 incelemesi):** istismar yolu YOK.
`recovery-consume`'un tek etkisi verified TOTP faktörlerini silmektir;
faktör yokken çağrı yetki kazandırmayan bir no-op'tur. Bayat kod da
birikmez — 2FA yeniden açıldığında sihirbaz `recovery-regenerate` çağırır
ve eskiler kesin silinir (her yeniden kurulum yolu aynı sihirbazı kullanır).

**Kalıcı çözüm Faz 5'te:** `manage-mfa`'ya ayrı bir `recovery-purge`
aksiyonu eklenecek ve bu geçici çözümün yerini alacak (yeniden-üretmeyi
silme amacıyla kullanmak üç yan etki taşıyor: kullanılmayacak 10 satır,
kullanıcının hız-sınırı kotasından bir slot, sessizce başarısız olabilen
bir dal).

**Güncelleme (Faz 5, S10):** geçici çözüm KALDIRILDI — `manage-mfa`'ya
`recovery-purge` aksiyonu eklendi (aal2 şart, `mfa_purge` 5/3600, audit
yazmaz) ve `guvenlik-bolumu.tsx` artık onu çağırıyor. Ayrıca `gotrue()`
fetch'ine 10 sn zaman aşımı + `saglayici_hatasi` eşlemesi eklendi.
