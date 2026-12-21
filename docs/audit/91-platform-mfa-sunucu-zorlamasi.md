# Rapor 91 — G91: `/login` platform kartı güvenlik sorusu → platform MFA zorlaması sunucuya taşındı

Tarih: 2026-09-23 · Dal: `dev` (yerel; push aşama kapanışında) · Spec `a02efa79` (+ Rev.1 `8337cce1`) · Plan `cc189cf4`
Önceki: rapor 90 (C3 QR kiosk iptali). Yazar: Fable 5.1 (şef). Yürütme: `fable-opus-sonnet` (Opus 5.5 böler/denetler, Sonnet 5 × 2 yazar).

## 1. Soru ve kısa cevap

**Kullanıcı sorusu:** "Platform yönetimi bağlantısının login sayfasında görünmesi bir güvenlik zafiyeti oluşturur mu?"

**Cevap:** Kart tek başına zafiyet DEĞİL. Araştırma, kartla ilgisi olmayan gerçek bir boşluk buldu: platform hesabında MFA (iki aşamalı doğrulama) zorlaması yalnız arayüzdeydi; sunucu tarafında bayraklı hesabın parolasını bilen biri kod ekranını hiç görmeden doğrudan API ile kiracılar arası kişisel veri okuyabiliyor, platform kimliğinde destek yanıtı yazabiliyordu. G91 hem kartı kaldırdı (K-G91-1) hem de zorlamayı sunucuya taşıdı (K-G91-2, tam paket).

## 2. Kanıt tablosu (2026-09-23, Fable ölçümleri + Opus karşıt-doğrulama `wf_b6613502`)

| # | İddia | Kanıt | Opus kararı |
|---|---|---|---|
| C1 | Kart yeni saldırı yüzeyi açmaz: `/login` ve `/admin/login` aynı Supabase Auth uç noktası (`sifreGirisGovdesi` ortak); rota bundle'da düz metin | `features/auth/api.ts:24-44`; canlı `index-DR7eVfcb.js` içinde `` path:`/admin/login` `` + `admin-login-dnJ3CPTR.js` | DOĞRU |
| C2 | Numaralandırma eklemez: yanlış parola aynı genel hata; "yalnız platform ekibi" mesajı yalnız doğru parola sonrası | `admin-login.tsx:105-111, 168-172`; faktörlü hesapta bayrak durumu hiç sızmaz (G53 AAL kapısı) | DOĞRU |
| C3 | Sunucu kapıları: bayrak trigger-korumalı, 46 DEFINER RPC bayrak kapılı, 20'si STRICT aal2 | `20260727214711:147-158`, `20260901120000`, prod `pg_proc` | KISMEN — EF katmanı + oran sınırı doğrudan `/rpc` ile atlanır; frontend sihirbazı parola sahibine kendi TOTP'sini kurdurur |
| C4 | Prod captcha sunucuda zorunlu | probe: `captcha_failed … no captcha_token found` | KISMEN — parolası çalınmış hesaba karşı etkisiz |
| C5 | Prod'da bayraklı hesap 0 | prod SQL: 0 / doğrulanmış faktör 0 / kullanıcı 3 | DOĞRU |
| C6 | ASIL BOŞLUK: 28 `admin_*` fonksiyon aal kontrolsüz; sahip `postgres` `bypassrls=true` → `mfa_aal2_kapisi` uygulanmaz | prod `pg_proc` (48 fonksiyon, 28'inde `aal` yok), `pg_roles` | KISMEN — "tüm kiracı verisi" abartı: personel ad/e-posta, kurucu iletişim, denetim IP/e-posta, destek mesajı gövdeleri, davet e-postaları; çocuk/veli/sağlık yalnız sayım |
| C7 | Prod'da leaked password protection kapalı; doküman "Açık" | advisor `auth_leaked_password_protection` WARN; org **Free** plan (Pro özelliği) | DOĞRU |
| C8 | Çözüm: kart isteğe bağlı; asıl iş STRICT aal2 + pgTAP bekçisi + 🔒 adımlar | — | KISMEN — eksik: **bayrak yalnız faktörlü hesaba** kuralı (yoksa STRICT aal2 faktörsüz hesabı korumaz); prosrc-grep bekçisi kırılgan → davranış testi |

Opus'un eklediği bulgular: KRİTİK "faktörsüz bayraklı hesap = tek parola" (sihirbazla kendi TOTP'sini kurar → aal2 → destek oturumuyla çocuk verisi) · ÖNEMLİ `admin_reply_support_ticket` aal1'de platform kimliğiyle oltalama kanalı · ÖNEMLİ recovery oturumu aal1 · KÜÇÜK auth hook yok, oturum süresi tanımsız · KÜÇÜK platform okumaları `audit_log`'a yazılmıyor · KÜÇÜK `admin_log_password_reset` aal1'de sahte kayıt · clickjacking/açık yönlendirme/bayrak enjeksiyonu: çürütme olumsuz.

## 3. Kullanıcı kararları

- **K-G91-1** — `/login` "Platform Yönetimi" kartı KALDIRILDI (K-G44-7 geri alındı; K-G44-3 sessiz bağlantı da geri gelmedi). Kazanç küçük ("gizlilikle güvenlik"), maliyet sıfır.
- **K-G91-2** — Sunucu MFA zorlaması TAM PAKET, destek yazışma RPC'leri DAHİL (G43 K2 "Kilit karar #4" revize edildi).
- **Revizyon 1 onayı** — bekçi kümesi 46 (26 değil) ve `90_g38` kapsam eklemesi (Fable plan hatası; AskUserQuestion ile yeniden onay).

## 4. Tasarım (spec E1-E11) ve gerçekleşme

| E | İçerik | Dosya |
|---|---|---|
| E1 | Bayrak yalnız doğrulanmış MFA faktörü olan hesaba: `protect_platform_admin_flag` BEFORE INSERT OR UPDATE, `mfa_faktoru_yok`; `hesap_dogrulanmis_faktor_var(uuid)` DEFINER (service_role EXECUTE istisnası); true→false serbest, Y5 `incident` dalı aynen | `supabase/migrations/20260924170000_g91_platform_mfa_zorlamasi.sql` |
| E2 | 26 fonksiyona G43 K2 STRICT aal2 bloğu (bayrak → aal → girdi); kapılı küme artık **46**; muaf `admin_end_all_support_sessions` (kill-switch), `admin_audit_actions` (INVOKER) | aynı migration |
| E3 | `_shared/jwt-aal.ts`; `platform-admin` bayrak → aal (403 `mfa_gerekli`) → `assertRate`; `manage-support` sign-view platform dalı aal2 | `supabase/functions/_shared/jwt-aal.ts`, `platform-admin/index.ts`, `manage-support/index.ts` |
| E4 | `ef_rol_baglami` destek oturumu dalı STRICT (üyelik dalı gevşek kapı aynen) | migration |
| E5 | pgTAP `133`: `pg_proc`'tan dinamik 46 `throws_ok` (NULL argüman, aal1 → `mfa_gerekli`) + 46 mutlu yol + bayrak kuralı 7 + muaf 2 + `ef_rol_baglami` 2 + ACL 4 + prosrc 1 = `plan(109)` | `supabase/tests/database/133_g91_platform_mfa_zorlamasi.sql` |
| E6 | 18 mevcut pgTAP dosyası "önce TOTP, sonra bayrak" fikstürü + aal2 claim'leri | `01…128` + `90_g38` |
| E7 | e2e `platformYetkilisiKur`: hesap → token → `factors` enroll → challenge → verify → bayrak PATCH; `totpSecret` döner; üç platform spec'i `/auth/dogrulama` (6 hane otomatik gönderim); `helpers/totp.ts` tek kopya | `apps/web/e2e/helpers/{totp,kurulum}.ts`, 3 spec |
| E8/E9 | Kart + 2 i18n anahtarı silindi; negatif kilit testi; sihirbaz üründe kalır (faktörünü silen operatörün geri dönüş yolu) | `login.tsx`, `messages.ts`, 2 test |
| E10 | teknik-mimari §5.3/§8.3/G43 K2/§11.1 + G44 spec revizyon notu + CLAUDE.md STRICT kuralı | Dalga D |
| E11 | 🔒 prod prosedürü (§8) | — |

## 5. Koşular ve commit'ler

| Dalga | Koşu | Ajan / süre | Sonuç | Commit |
|---|---|---|---|---|
| Değerlendirme | `wf_b6613502` (1 Opus karşıt-doğrulayıcı) | 1 ajan / 439 sn / ≈0,18 M | 8 iddia sınandı, 9 eksik bulgu | spec `a02efa79`, plan `cc189cf4` |
| A | `wf_f3bcf3b8` | 3 ajan / 227 sn / ≈0,28 M | kabul tur 0 | `1a2442fa` refactor(auth) |
| B | `wf_f4a2e94a` | 10 ajan / 2 191 sn / ≈1,57 M | **YÜKSELTİLDİ** (3 ret: `90_g38` kapsam dışı + küme 26≠46 — Fable plan hatası) | — |
| B-R1 | `wf_f2aed5c3` | 3 ajan / 558 sn / ≈0,31 M | kabul tur 0 | `7dcca8ff` feat(db), `8337cce1` docs (Rev.1) |
| C | `wf_608ba113` | 4 ajan / 1 038 sn / ≈0,60 M | kabul tur 0 (2 orta gözlem: yorum metni, teardown) | `60582ec1` feat(ef), `24e1d925` test(e2e) |
| D | `wf_2b0dd687` | 3 ajan / 493 sn / ≈0,30 M | kabul tur 0 | `491a5512` docs; kapanış (§19 + rapor 91 + hafıza) Fable commit'i |

Toplam: 7 koşu, 27 ajan, ≈4,3 M alt-ajan jetonu; yerel commit 9 (push aşama kapanışında).

## 6. Kapı (Fable, 2026-09-23, Dalga C sonrası tam zincir)

| Kapı | Sonuç |
|---|---|
| `npx -y supabase@2.116.0 db reset` + `test db` (Dalga B kapısı) | Files=138, Tests=6593, PASS (133: 109/109) |
| Edge runtime restart + TÜM e2e (`npx playwright test --config=e2e/playwright.config.ts`) | 30 passed (3,5 dk); teardown 2 platform hesabını silemedi (§7 #5) |
| Tam vitest | 416 dosya / 7514 test PASS (7516 → −2: silinen iki i18n testi; kart testi negatif kilitle ikame) |
| `npx tsc --noEmit` · `npm run lint` | 0 / 0 |
| `npm run build` · `check:bundle` · `check:headers` | temiz · 242,85 / 260 KB · BAŞARILI |
| `npx -y deno@2.9.6 check` (3 EF dosyası) | exit 0 |
| Opus aal1 dumanı (yerel) | faktörlü bayraklı hesap aal1: `platform-admin` 401 `yetkisiz` (RLS bayrağı gizler); faktörü silinmiş bayraklı hesap aal1: `platform-admin` ve `manage-support` sign-view 403 `mfa_gerekli`; faktörsüz bayrak PATCH 400 `mfa_faktoru_yok` |

## 7. Kapsam dışı bulgular / devirler (dokunulmadı)

1. Platform okumaları (`admin_list_org_staff`, `admin_get_organization`, `admin_get_support_ticket` …) `audit_log`'a yazılmıyor — KVKK izlenebilirlik; ayrı kart adayı.
2. `admin_log_password_reset` içerik doğrulaması yok (bayraklı hesap herhangi bir org/e-posta için kayıt yazabilir) — artık aal2 gerekir, içerik kontrolü ayrı.
3. Advisor `function_search_path_mutable` 1 fonksiyon (adı çıkarılmadı).
4. `decodeJwtAal`'ın `trial-emails` ve `manage-mfa`daki eski kopyaları `_shared`a taşınmadı (bu iş yalnız yeni çağıranları bağladı).
5. e2e global teardown iki platform hesabını silemiyor (`auth.admin.deleteUser başarısız`; hesaplar bayraklı + faktörlü) — testler yeşil, hesaplar yerel DB'de birikir; kök neden incelenmedi (`global-teardown.ts`).
6. Kurulum sihirbazı (`MfaZorunluEkrani`) artık hiçbir e2e ile örtülmüyor (bayraklı-faktörsüz hesap yalnız faktör silinerek oluşur); vitest birim testleri koruyor.
7. Recovery (şifre sıfırlama) oturumu aal1 — artık 46 RPC kapalı; `secure_password_change` ayarı 🔒 kullanıcı.
8. Supabase `[auth.sessions]` timebox/inactivity tanımsız — 🔒 kullanıcı.

## 8. 🔒 Kullanıcı adımları (prod, deploy sonrası)

1. Kendi hesabınla okul girişinden `/settings` → Güvenlik → TOTP kur (doğrulanmış faktör).
2. SONRA Supabase SQL editöründe (postgres): `update public.profiles set is_platform_admin = true where id = '<uid>';` — faktörsüz denenirse `mfa_faktoru_yok` ile reddedilir (kural çalışıyor kanıtı).
3. Dashboard → Authentication → Sessions: time-box ve inactivity timeout; Rate Limits: sign-in değerini kaydet; "Require current password/reauthentication when changing password" aç.
4. Pro plana geçilirse Leaked password protection AÇ (Free'de açılamaz; teknik-mimari §8.3 düzeltildi).
5. Canlı duman: `/admin/login` → kod ekranı → panel; `/login`'de kart yok.

## 9. Dersler

- **Kapsam listesi koda karşı ölçülür, hafızaya karşı değil.** "`90_g38` zaten faktörlü" tespiti dosyanın sonunda başka bir hesaba ait faktör satırıydı; bayrak yazımları ondan önceydi. Bir tetikleyici davranışı değişirken, o davranışa dokunan HER fikstür dosyası grep'le (`is_platform_admin = true`) listelenir ve sıra (faktör → bayrak) dosya dosya doğrulanır.
- **Dinamik bekçi sayımı gerçek kümeden alınır.** "26 yeni fonksiyon" ile "46 kapılı fonksiyon" farkı plan(69)/plan(109) hatasını doğurdu; bekçi tasarlarken sayım sorgusu ÖNCE prod/yerelde koşulur, sabit sonra yazılır.
- **"E1 sonrası üretilemez" gibi mutlak ifadeler ölçülür.** Bayrak sonrası faktör silinebilir (admin API / kendi aal2 oturumu); E3 tam bu yüzden gereklidir — yorum metni Dalga D'de düzeltildi.
- Kadro kuralı işledi: Sonnet-A kapsam dışı dosyaya dokunmadı, `engeller`e yazdı; yükseltme Fable'da çözüldü; kullanıcı onayı yeniden alındı.
