# G110 — E-posta doğrulama zorunluluğu — Tasarım

**Tarih:** 2026-10-15 · **Durum:** onaylı (K-G110-5; plan K-G110-8) — **Sürüm 2** (Koşu A/B bulguları:
K-G110-9/10, §10) · **Yol:** mimari (brainstorming → spec → plan →
`fable-opus-sonnet` koşuları) · **Kaynak istek (birebir):** "E-mail doğrulamasını zorunlu tutacak düzenlemeleri yap."

**Kullanıcı kararları (2026-10-15, AskUserQuestion, birebir):** K-G110-1 "Yalnız kendi kayıt olan kurucu (Recommended)" ·
K-G110-2 "Açıkça söylensin (Recommended)" · K-G110-3 "Evet, DB kapısı da eklensin" · K-G110-4 "Doğrudan okul kurulum
sihirbazına (Recommended)" · K-G110-5 "Onaylıyorum, spec'i yaz (Recommended)" · K-G110-6 "Betikle, bu işe özel istisna
(Recommended)".

---

## 0. Özet (sade dil)

Bugün canlı sitede "kayıt olan kişi e-postasını doğrulamadan giremesin" ayarı belgede **açık** yazıyor ama hiç
doğrulanmadı; geliştirme ve test ortamında ise aynı ayar **kapalı**. Bu yüzden 31 uçtan uca test "kayıt olur olmaz
giriş" varsayımıyla yazılmış, kayıt ve giriş ekranları da doğrulama açıkken ortaya çıkan üç çıkmazı görmemiş:

1. Zaten kayıtlı bir e-postayla yeniden kayıt denenince Supabase sessizce sahte bir yanıt dönüyor; kullanıcı
   "e-postanızı doğrulayın" ekranında hiç gelmeyecek bir e-postayı bekliyor.
2. Süresi dolmuş ya da daha önce kullanılmış doğrulama bağlantısı giriş sayfasına açıklamasız düşüyor.
3. Doğrulanmamış hesapla giriş denemesi yalnız kısa bir hata metni gösteriyor; "tekrar gönder" yolu sunulmuyor.

Bu iş dört şeyi yapar: (a) test ortamını canlıyla aynı ayara alır ve testleri gerçek doğrulama e-postasını okuyacak
biçimde yeniden kurar; (b) kayıt, giriş ve dönüş sayfasını üç çıkmaz için düzeltir; doğrulama bağlantısına tıklayan
yeni kurucu doğrudan okul kurulum sihirbazına iner; (c) panel ayarından bağımsız ikinci bir güvence olarak
veritabanına "e-postası doğrulanmamış hesap hiçbir okul verisini göremez, yazamaz" kuralını ekler (K-G110-3);
(d) canlı panelde yapılacak kontrolleri ve e-posta servisi bağımlılığını kullanıcı adımları listesine yazar.

Davetle gelen personel ve veliler değişmez (K-G110-1): davet bağlantısı o adrese gittiği için hesap doğrulanmış açılır.
Google ile giriş değişmez: Google'ın doğruladığı adres yeterlidir.

---

## 1. Kararlar

### 1.1 Kullanıcı kararları

| # | Karar | Sonuç |
|---|---|---|
| K-G110-1 | Yalnız kendi kayıt olan kurucu | `/register` akışı doğrulama ister. `accept-invite` EF `email_confirm: true` ile hesap açmaya devam eder (token sahipliği = e-posta kanıtı, §5.3). Google ile açılan hesap sağlayıcının doğruladığı adresi taşır; doğrulanmamış Google adresi GoTrue'da `provider_email_needs_verification` ile zaten reddedilir (G108). |
| K-G110-2 | Mevcut e-postayla kayıtta açıkça söylensin | K-G42-2 bilinçli sapması sürer: "Bu e-posta ile bir hesap zaten var." Hem 422 `user_already_exists` hem canlı kombinasyonun sessiz sahte yanıtı (`identities` boş dizi) aynı mesaja çevrilir (§5.6). |
| K-G110-3 | Veritabanı kapısı da eklensin | Yeni DEFINER yardımcı `eposta_dogrulanmis()`; altı üyelik yardımcısı bu koşulu taşır (G43 K1 / G70 K3 "tek nokta, fail-closed" kalıbı). pgTAP `141` çift yönlü ölçer; 133 fikstür dosyası `email_confirmed_at` taşır; vitest bekçisi fikstürü korur (§5.2–5.5). |
| K-G110-4 | Doğrulama bağlantısı doğrudan sihirbaza insin | `emailRedirectTo` → `/auth/callback?tur=eposta&next=%2Fonboarding`. Başarıda `/onboarding`; hata parçasında (`otp_expired`) açıklama + "Girişe dön" (§4.1, §4.3). |
| K-G110-5 | Spec yazılsın | Bu belge. |
| K-G110-6 | 133 fikstür dosyası betikle, bu işe özel istisna | "Depo dosyaları yalnız Edit aracıyla" kuralına YALNIZ bu iş için ve YALNIZ `supabase/tests/**/*.sql` fikstür dönüşümü için istisna: Sonnet scratchpad'de bayt düzeyinde çalışan bir dönüştürme betiği yazar, kuru koşu raporu alır, uygular; kabul ölçütleri §5.4. Diğer her dosya için Edit kuralı aynen geçerlidir. |
| K-G110-7 / K-G110-8 | "Onaylıyorum, planı yaz" · "Onayla, Koşu A'yı başlat" | Plan `dffdaf3f`; koşular sırayla. |
| K-G110-9 | Kapıyı iki destek RPC'sine de genişlet (Koşu A denetçisi bulgusu) | `decide_support_write(uuid, boolean)` ve `end_support_session(uuid)` okul sahibi/yönetici dalı `(select public.eposta_dogrulanmis())` taşır; operatör dalları D4 kapsamında kalır. Aynı migration dosyasında (push edilmedi); pgTAP 141 Bölüm G + E genişlemesi; 123 başlığı. Koşu C T9. |
| K-G110-10 | Koşu A ölçüt düzeltmeleri onaylandı | `config.toml` CRLF ("CR = satır sayısı"); `91_g39` 3 cümle / 7 demet; betik VALUES içi yorum atlar. |

### 1.2 Tasarım kararları (bu spec'te alındı)

| # | Karar | Gerekçe |
|---|---|---|
| D1 | **Yerel/CI yapılandırması canlıyla aynı kombinasyonu taşır:** `supabase/config.toml` `[auth.email] enable_confirmations = true` VE `[auth.sms] enable_confirmations = true` (telefonla kayıt kapalı kalır, `[auth.sms] enable_signup = false`). | GoTrue (Supabase'in giriş servisi) mevcut DOĞRULANMIŞ e-postayla kayıtta yalnız iki onay birden açıkken sessiz sahte yanıt döner; biri kapalıysa 422 `user_already_exists` (§2.2 ölçümü). Supabase `signUp` belgesinin bildirdiği kural ("Confirm email ve Confirm phone birlikte açıkken sahte kullanıcı nesnesi döner") yerelde ölçülerek doğrulandı (§2.2 #9a/#9b); canlıdaki "Confirm phone" değeri 🔒 kontrol listesiyle okunur. e2e bu dalı ancak yerelde aynı kombinasyonla kanıtlar; istemci her iki şekle de dayanıklı yazılır. |
| D2 | **Oturumu veren tek kapı GoTrue'dur; DB kapısı ikinci güvencedir** (K-G110-3). İstemci tarafında ek bir "oturumlu ama doğrulanmamış" kapısı YAZILMAZ. | `enable_confirmations` açıkken GoTrue doğrulanmamış e-posta/şifre hesabına oturum vermez; ayar kapalıysa hesap kayıt anında doğrulanmış açılır (`email_confirmed_at` dolu). Yani `email_confirmed_at` boş bir oturum GoTrue'dan hiçbir ayar kombinasyonunda çıkmaz; istemci kapısı ölü kod olurdu. DB kapısı panel ayarına ve GoTrue sürüm değişikliklerine karşı sigortadır ve pgTAP ile ölçülebilir. |
| D3 | **DB kapısı tek noktadadır:** `public.eposta_dogrulanmis()` + altı yardımcı (`current_org_ids`, `current_role`, `ef_rol_baglami`, `current_guardian_child_ids`, `current_teacher_class_ids`, `current_teacher_child_ids`). Tablo tablo RESTRICTIVE politika (G25 kalıbı) YAZILMAZ. | RLS politikaları ve DEFINER RPC bekçileri bu altı yardımcıdan geçer (§4.3); G43 K1 ve G70 K3 aynı noktayı kullandı. RESTRICTIVE politika DEFINER RPC'leri kapsamaz (RLS atlanır) ve kullanıcının kendi `profiles` satırı gibi zararsız okumaları da keserdi. Destek oturumu dalı da koşulu taşır (operatör hesabı her zaman doğrulanmıştır; derinlemesine savunma). **Sürüm 2 (K-G110-9):** Koşu A denetçisi iki DEFINER RPC'nin (`decide_support_write`, `end_support_session`) okul sahibi/yönetici yetkisini altı yardımcıdan değil doğrudan `organization_members`tan okuduğunu buldu; okul dalına aynı koşul eklenir, operatör dalları D4 kapsamında kalır. |
| D4 | **Kapı dışında bırakılan yollar (belgelenir):** kullanıcının yalnız kendi satırını okuduğu tablolar (`profiles`, `user_legal_acceptances`, `mfa_oturumlarim()`, `get_my_suspended_orgs()`), `admin_*` platform RPC'leri (`profiles.is_platform_admin` + STRICT aal2; bayrak yalnız elle ve MFA faktörlü hesaba verilir). | Hiçbiri okul verisi değildir; platform hesabı elle açılır ve G91 kapısından geçer. |
| D5 | **Fikstür bekçisi vitest'te, kaynak metin taramasıyla.** Her `insert into auth.users (…)` kolon listesi `email_confirmed_at` içerir; sayım kör-tarama sigortasıyla (≥ 169). | Doğrulanmamış fikstür kullanıcısı NEGATİF iddiaları (`is_empty`, "B'nin verisini göremez") boş kümeden "sahte yeşil" geçirirdi; sayısal pozitif iddialar kendiliğinden kırılır ama negatifler kırılmaz. |
| D6 | **Kayıt sayfası yanıtı değil `signUpOwner` yorumlar:** `identities` boş dizi → `AuthApiError('User already registered', 422, 'user_already_exists')` fırlatılır; ekran mevcut catch yolunu kullanır. | Ekran kodu değişmez; `mapAuthError` ve K-G42-2 kilit testi aynen çalışır; `isAuthApiError` bu sınıfı tanır (ölçüldü). |
| D7 | **Dönüş sayfası iki modlu, tek bileşen:** `routes/auth/callback.tsx` `tur=eposta` sorgusunda kendi başlık/metinlerini ve `otp_expired` eşlemesini kullanır; durum makinesi (bekliyor · başarılı · hata) aynı kalır. | G108'in üç durumlu sayfası ve `next` güvenlik süzgeci hazır; ikinci bir dönüş sayfası aynı mantığı kopyalardı. |
| D8 | **Doğrulanmamış girişte yönlendirme:** `login.tsx` `email_not_confirmed` kodunda form hatası yerine `/verify-email`'e `state.email` ile gider. | O sayfa "tekrar gönder" (60 sn bekleme) ve Google ipucunu zaten taşır; kullanıcı tek tıkla yeni bağlantı ister. |
| D9 | **e2e gerçek posta kutusunu okur:** yerel Mailpit (Supabase CLI'nin yerel e-posta yakalayıcısı, `http://127.0.0.1:54324`, API `/api/v1/search` + `/api/v1/message/{ID}`). `yeniOkulKur` hesabı yönetici API'siyle doğrulanmış açar (30 spec etkilenmez); gerçek kayıt akışını yalnız `temel-akis` ve yeni `eposta-dogrulama` spec'i yürür. | Yerel oran sınırı Mailpit'te uygulanmaz (CLI GoTrue'ya `GOTRUE_RATE_LIMIT_EMAIL_SENT=360000` verir, ölçüldü); `max_frequency = "1s"` tek kısıttır. |
| D10 | **Başarı mesajı yok:** doğrulama sonrası sihirbazın açılması sonucun kendisidir; toast YAZILMAZ. | Sonner toast'ı sayfa değişiminde `Toaster` değişince kaybolur; sihirbaz `AuthLayout` dışındadır. |
| D11 | **Davetli ve Google yolları değişmez** (K-G110-1). `accept-invite` EF, `/invite/:token`, `GirisSonrasiKapi` dokunulmaz. | Kapsam disiplini; davet bağlantısı e-posta kanıtıdır. |

---

## 2. Mevcut durum ve ölçümler (2026-10-15, HEAD `3de6d9da`, çalışma ağacı temiz)

### 2.1 Yapılandırma

- Canlı: `teknik-mimari.md` §8.3 tablosu "Confirm email: Açık" der; aynı bölüm "prod davranışı DOĞRULANMADI, 🔒
  kullanıcı duman adımı" notunu taşır. "Confirm phone" (Management API `sms_autoconfirm`) değeri bilinmiyor.
- Yerel/CI: `supabase/config.toml` `[auth.email] enable_confirmations = false` (satır 226) ve `[auth.sms]
  enable_confirmations = false` (satır 279). CLI pini 2.116.0; yerel GoTrue `v2.196.0`; Mailpit `v1.30.2` (konteyner adı
  `supabase_inbucket_anaokulu`, port 54324).
- Yerel GoTrue ortamı (ölçüldü, `docker exec … env`): `GOTRUE_MAILER_AUTOCONFIRM`, `GOTRUE_SMS_AUTOCONFIRM`,
  `GOTRUE_RATE_LIMIT_EMAIL_SENT=360000`, `GOTRUE_SMTP_MAX_FREQUENCY=1s`, `GOTRUE_MAILER_OTP_EXP=3600`,
  `GOTRUE_URI_ALLOW_LIST=https://127.0.0.1:3000,http://localhost:5173/**,http://localhost:4173/**`.
- Canlı e-posta: Supabase yerleşik servisi (saatte 2 e-posta); özel SMTP / Resend 🔒 açık (§8.4).

### 2.2 GoTrue davranışı — `enable_confirmations = true` ile ölçüm (yerel yığın, geçici yapılandırma, geri alındı)

| # | İstek | Yanıt |
|---|---|---|
| 1 | `POST /signup` yeni e-posta | 200; `user.identities` 1 öğe, `email_confirmed_at` null, `confirmation_sent_at` dolu, **oturum yok**; Mailpit'e "E-posta adresinizi doğrulayın" (gönderen `admin@email.com`) |
| 2 | Doğrulama bağlantısı | `{SiteURL}/auth/v1/verify?token=…&type=signup&redirect_to=<emailRedirectTo>`; `redirect_to` sorgu dahil korunur (`?tur=eposta` ölçüldü) |
| 3 | `POST /token?grant_type=password` doğrulanmamış | 400 `{"code":400,"error_code":"email_not_confirmed","msg":"Email not confirmed"}` |
| 4 | `POST /resend {type:'signup'}` doğrulanmamış | 200 `{}`; yeni e-posta gider |
| 5 | `POST /signup` mevcut DOĞRULANMAMIŞ e-posta | 200; mevcut kullanıcı (`identities` 1, `email_verified: false`), doğrulama e-postası YENİDEN gider; 1 sn içinde tekrar → 429 `over_email_send_rate_limit` |
| 6 | Bağlantıya GET | 303 → `redirect_to#access_token=…&expires_in=3600&refresh_token=…&token_type=bearer&type=signup` |
| 7 | Aynı bağlantıya ikinci GET | 303 → `redirect_to#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired` |
| 8 | Giriş, doğrulanmış | 200; `email_confirmed_at` dolu, oturum var |
| 9a | `POST /signup` mevcut DOĞRULANMIŞ e-posta — yalnız e-posta onayı açık | 422 `{"error_code":"user_already_exists","msg":"User already registered"}` |
| 9b | Aynı istek — e-posta VE telefon onayı açık (canlı kombinasyonu) | **200, sahte kullanıcı:** rastgele `id`, `role: ""`, `identities: []`, `confirmation_sent_at` dolu; **e-posta gitmez** (Mailpit 0) |
| 10 | `POST /resend` doğrulanmış ya da var olmayan e-posta | 200 `{}`; e-posta gitmez (nötr) |
| 11 | 4 ardışık yeni kayıt | 4 × 200 (yerel saatlik sınır yok) |
| 12 | `handle_new_user` doğrulanmamış hesapta | `profiles` + 2 `user_legal_acceptances` satırı yazılır (tetikleyici doğrulamaya bakmaz) |
| 13 | `POST /admin/users {email_confirm:true}` | 200; `email_confirmed_at` dolu, `confirmation_sent_at` null |

### 2.3 Kod envanteri (değişecek ve dokunulmayacak yerler)

| Yer | Bugün | Sonuç |
|---|---|---|
| `apps/web/src/features/auth/api.ts` `signUpOwner` | `signUp` + `emailRedirectTo: ${origin}/login`; dönen `data` okunmaz | D6: `identities` boşsa `user_already_exists`; `emailRedirectTo` dönüş sayfası (K-G110-4) |
| `apps/web/src/routes/auth/register.tsx` | başarıda `/verify-email` (`state.email`), hatada `mapAuthError` + odak + captcha sıfırlama | DEĞİŞMEZ |
| `apps/web/src/routes/auth/login.tsx` | her hata `FormHata` | D8: `email_not_confirmed` → `/verify-email` |
| `apps/web/src/routes/auth/verify-email.tsx` | tekrar gönder (60 sn), Google ipucu, "Girişe dön" | DEĞİŞMEZ |
| `apps/web/src/routes/auth/callback.tsx` | Google dönüşü; metinler `AUTH_METIN.callback`; `provider_email_needs_verification` / `access_denied` / genel | D7: `tur=eposta` modu + `otp_expired` |
| `apps/web/src/features/auth/messages.ts` | `AUTH_HATA_MESAJLARI.email_not_confirmed`, `user_already_exists`, `otp_expired` var; `AUTH_METIN.callback` Google metinleri | `callback.eposta` bloğu + `authHataKodu()` |
| `supabase/functions/accept-invite/index.ts` | `createUser({ email_confirm: true })` | DEĞİŞMEZ (K-G110-1) |
| `supabase/migrations/20260901100000_g43_askiya_alma.sql` | `current_org_ids()`, `current_role(org)` son gövdeleri (org aktif koşulu + destek dalı) | yeni migration `create or replace` ile yeniden kurar |
| `supabase/migrations/20260924170000_g91_platform_mfa_zorlamasi.sql` | `ef_rol_baglami(p_org)` son gövdesi (MFA kapısı + üyelik + STRICT destek dalı) | aynı |
| `supabase/migrations/20260920100000_g70_platform_sertlestirme_crud.sql` | üç org-agnostik yardımcı (org aktif join'i) | aynı |
| `supabase/tests/**/*.sql` | 133 dosyada 169 `insert into auth.users (…) values` cümlesi: 159 × `(instance_id, id, aud, role, email)`, 8 × `(…, email, raw_user_meta_data)`, 1 × `(…, email, last_sign_in_at)` (`91_g39_denetim_kullanim.sql`), 1 × `lives_ok` dizgesi içinde (`133_g91_platform_mfa_zorlamasi.sql`); hiçbiri `email_confirmed_at` yazmaz; 67 dosya CRLF, 66 dosya LF | tamamı `email_confirmed_at` + `now()` taşır (§5.4) |
| `supabase/seed.sql` | iki `auth.users` eklemesi `email_confirmed_at = now()` | DEĞİŞMEZ |
| `apps/web/e2e/helpers/kurulum.ts` `yeniOkulKur` | `POST /auth/v1/signup` → `access_token` (doğrulama kapalı varsayımı, başlık yorumu) | yönetici API + şifreyle oturum (D9) |
| `apps/web/e2e/temel-akis.spec.ts` | gerçek kayıt; `/verify-email` ile `/no-organization` yarışını kabul eden dal | Mailpit bağlantısı → sihirbaz (§5.8) |
| `apps/web/e2e/helpers/kurulum.ts` `platformYetkilisiKur` | yönetici API `email_confirm: true` | DEĞİŞMEZ (kalıp) |

### 2.4 Test tabanları (`grep -c "^\s*it("`)

`tests/routes/verify-email.test.tsx` 10 · `register.test.tsx` 13 · `login.test.tsx` 38 · `callback.test.tsx` 26 ·
`giris-sonrasi-kapi.test.tsx` 16 · `auth-h1-sozlesmesi.test.tsx` 20 · `tests/features/auth-messages.test.ts` 19 ·
`auth-api-legal.test.ts` 3 · `tests/e2e-import-zinciri-bekcisi.test.ts` 8 (K1 bloğu spec başına bir `it` üretir: yeni spec
= +1) · `tests/e2e-fikstur-deseni.test.ts` 3. pgTAP: `supabase/tests/database` 144 dosya + `supabase/tests/veli_portali.sql`
= `test db` 145 dosya; en büyük numara 140 → yeni `141`. e2e spec 31 → 32. Migration en büyük damga `20261013100000` → yeni
`20261015100000`. Son tam vitest (G109 kapanışı): 514 dosya / 9 538 test. Hiçbir pgTAP dosyası altı yardımcının gövdesini
`md5(prosrc)` / `pg_get_functiondef` ile sabitlemez; `134_g92_g91_devirleri.sql` A1 her `public` fonksiyonunda `search_path=`
ister; `95_g40_grant_paritesi.sql` altı yardımcının ACL'sini listeler (`create or replace` ACL'yi korur).

### 2.5 Satır sonları (`git ls-files --eol`, çalışma ağacı — korunur)

**CRLF:** `.github/workflows/saas-e2e.yml`, `apps/web/.env.example`, `apps/web/e2e/global-setup.ts`,
`apps/web/e2e/helpers/kurulum.ts`, `apps/web/e2e/temel-akis.spec.ts`, `apps/web/src/features/auth/api.ts`,
`apps/web/src/features/auth/messages.ts`, `apps/web/src/routes/auth/login.tsx`, `register.tsx`, `verify-email.tsx`,
`apps/web/tests/features/auth-messages.test.ts`, `apps/web/tests/routes/login.test.tsx`, `docs/runbooks/restore.md`,
`emails/README.md`, pgTAP'ta 67 dosya. **LF:** `CLAUDE.md`, `teknik-mimari.md`, `supabase/config.toml`,
`emails/dogrulama.html`, `apps/web/src/routes/auth/callback.tsx`, `apps/web/tests/routes/callback.test.tsx`,
`register.test.tsx`, `verify-email.test.tsx`, `apps/web/tests/features/auth-api-legal.test.ts`, pgTAP'ta 66 dosya. Yeni
dosyalar LF.

### 2.6 Kütüphane gerçekleri

`@supabase/supabase-js` `AuthApiError` sınıfını dışa aktarır; `new AuthApiError('User already registered', 422,
'user_already_exists')` nesnesini `isAuthApiError` tanır, `code`/`status`/`name` beklenen değerleri taşır (Node'da ölçüldü).
auth-js implicit akışta `#access_token` parçasını her sayfada işler (`detectSessionInUrl`, §8.3 oturum akışı kaydı); G108
dönüş sayfası bunu `useSession` ile okur.

---

## 3. Tek tanımlar (sözlük — plan ve kartlar aynı adları kullanır)

- Migration: `supabase/migrations/20261015100000_g110_eposta_dogrulama_kapisi.sql`.
- Yardımcı: `public.eposta_dogrulanmis()` → `boolean`; `language sql stable security definer set search_path = public`;
  gövde `select exists (select 1 from auth.users u where u.id = (select auth.uid()) and u.email_confirmed_at is not null)`.
  Grant: `revoke all on function public.eposta_dogrulanmis() from public, anon, authenticated, service_role;` (yalnız DEFINER
  içi yardımcı — G40 dar duruş; çağıranlar `postgres` sahipli DEFINER yardımcılardır).
- pgTAP: `supabase/tests/database/141_g110_eposta_dogrulama_kapisi.sql`.
- vitest bekçisi: `apps/web/tests/pgtap-fikstur-eposta-bekcisi.test.ts`.
- Dönüş adresi: `${window.location.origin}/auth/callback?tur=eposta&next=%2Fonboarding` (`URLSearchParams` ile kurulur).
- Sorgu parametresi `tur` (`'eposta'` dışında her değer Google modu); mod seçimi `routes/auth/callback.tsx`'te.
- Sözlük: `AUTH_METIN.callback.eposta.{baslik, tamamlaniyor, hataBaslik, suresiDolmus, genel}`; yardımcı
  `authHataKodu(error: unknown): string | null` (`features/auth/messages.ts`).
- e2e: `apps/web/e2e/helpers/mailpit.ts` (`MAILPIT_URL`, `dogrulamaBaglantisiniBekle(email)`), `kurulum.ts`'e
  `dogrulanmamisHesapAc(email, password)`; yeni spec `apps/web/e2e/eposta-dogrulama.spec.ts`; e-posta deseni
  `e2e-dogrulama+<zaman>@ornek.test` (`E2E_EPOSTA_DESENI` ile uyumlu).
- Kontrol listesi: `docs/superpowers/checklists/2026-10-15-g110-eposta-dogrulama-kullanici-adimlari.md`.
- Rapor: `docs/audit/110-eposta-dogrulama-zorunlulugu.md` (kapanışta Fable).

---

## 4. Tasarım — kullanıcı akışları

### 4.1 Kayıt → doğrulama → sihirbaz (K-G110-4)

1. `/register` formu gönderilir → `signUpOwner` → GoTrue hesabı doğrulanmamış açar, e-posta gider → `/verify-email`
   (`state.email`): "E-postanızı doğrulayın" + kişisel açıklama + "Doğrulama e-postasını tekrar gönder" (60 sn bekleme).
2. Kullanıcı e-postadaki "E-postamı Doğrula" düğmesine basar → GoTrue doğrular → tarayıcı
   `/auth/callback?tur=eposta&next=/onboarding#access_token=…&type=signup` adresine iner.
3. Dönüş sayfası (e-posta modu): bekliyor → "E-posta doğrulama" başlığı + "E-posta adresiniz doğrulanıyor…"; auth-js
   oturumu kurar → `next` (`/onboarding`) → `RequireAuth` → `MfaChallengeGate` → `GirisSonrasiKapi` (yeni kurucu güncel
   sürümleri kayıtta onayladı; Google yok) → okul kurulum sihirbazı "Okul Bilgileri".
4. Başarı toast'ı yok (D10).

### 4.2 Mevcut e-postayla kayıt (K-G110-2)

GoTrue 422 dönerse (`user_already_exists`) ya da 200 + `identities: []` dönerse `signUpOwner` aynı hatayı fırlatır; ekran
form içinde "Bu e-posta ile bir hesap zaten var." gösterir, odak e-posta alanına döner, Turnstile sıfırlanır (mevcut
davranış). Kullanıcı `/verify-email`'e hiç gitmez. Mevcut DOĞRULANMAMIŞ e-postayla kayıt (2.2 #5) ise meşru yoldur: GoTrue
yeni bağlantı gönderir, ekran `/verify-email`'e gider.

### 4.3 Süresi dolmuş / kullanılmış bağlantı

Dönüş sayfası anonim dalda `error_code=otp_expired` görürse: başlık "Doğrulama tamamlanamadı", açıklama "Doğrulama
bağlantısının süresi dolmuş ya da daha önce kullanılmış. Giriş yapmayı deneyin; hesabınız henüz doğrulanmamışsa yeni bir
bağlantı isteyebilirsiniz.", eylem "Girişe dön" (`/login`). Diğer hata kodları e-posta modunda genel metne düşer. Oturum
zaten açıksa (bağlantı ikinci kez aynı tarayıcıda tıklandı) sayfa başarılı dalı izler ve `next`'e gider — hata gösterilmez
(oturum geçerli; G108 durum makinesi).

### 4.4 Doğrulanmamış hesapla giriş (D8)

`/login` → `signIn` → `email_not_confirmed` → `/verify-email` (`state.email` = yazılan e-posta) → tekrar gönder. Diğer
hatalar form içinde kalır.

### 4.5 Davetli ve Google (değişmez)

`/invite/:token` kayıt dalı doğrulanmış hesap açar, davetli hemen giriş yapar. "Google ile devam et" sağlayıcı adresiyle
gelir; doğrulanmamış Google adresi G108 dönüş sayfasındaki `provider_email_needs_verification` metniyle reddedilir.

### 4.6 Oturumlu ama doğrulanmamış hesap (yalnız DB kapısı)

GoTrue bu durumu üretmez (D2). Üretilirse (ör. ileride bir sağlayıcı/sürüm sapması) DB kapısı okul verisini kapatır:
`current_org_ids()` boş → `RequireOrg` üyeliksiz dalı → `/no-organization`. Bu ekran için ayrı metin yazılmaz; durum
pgTAP ile ölçülür, arayüzde temsil edilmez.

---

## 5. Tasarım — teknik

### 5.1 Supabase yapılandırması

- `supabase/config.toml`: `[auth.email] enable_confirmations = true` ve `[auth.sms] enable_confirmations = true`; her ikisine
  G110 yorumu (canlı parite, sessiz sahte yanıt dalı, `email_sent` sınırının yerel Mailpit'te uygulanmadığı,
  `max_frequency = "1s"`). Başka anahtar değişmez.
- Canlı/dev projelerde ayar PANELDEN (🔒, §5.10); deploy `config push` yapmaz (§8.3).
- `emails/README.md` "Lokal geliştirmede" paragrafına Mailpit adresi (`http://127.0.0.1:54324`) ve e2e'nin oradan
  okuduğu notu eklenir.

### 5.2 Migration `20261015100000_g110_eposta_dogrulama_kapisi.sql`

Dosya başında yalnız `--` satırlarıyla GERİ ALMA bloğu: altı yardımcı kaynak migration'larından (§2.3 tablosu, tam dosya
adıyla) yeniden kurulur + `drop function if exists public.eposta_dogrulanmis();`. Gövde sırası:

1. `public.eposta_dogrulanmis()` (§3) + revoke dörtlüsü. Yorum: `auth.users` DEFINER içinden okunur (`authenticated`
   rolünün `auth.users` SELECT'i yoktur — G25 K2 dersi); `(select auth.uid())` initplan sarmalayıcısı.
2. `current_org_ids()` — G43 gövdesi BİREBİR + her iki `union` dalının `where`'ine
   `and (select public.eposta_dogrulanmis())` (yorum `-- G110`).
3. `current_role(org)` — G43 gövdesi BİREBİR + iki alt sorgunun `where`'ine aynı koşul.
4. `ef_rol_baglami(p_org)` — G91 gövdesi BİREBİR; MFA kapısı bloğundan hemen SONRA, üyelik sorgusundan ÖNCE:
   `if not (select public.eposta_dogrulanmis()) then return jsonb_build_object('role', null, 'kaynak', null,
   'salt_okuma', false); end if;` (fail-closed; EF'ler mevcut `yetkisiz` dalına düşer).
5. `current_guardian_child_ids()`, `current_teacher_class_ids()`, `current_teacher_child_ids()` — G70 gövdeleri BİREBİR +
   `where`'e aynı koşul.
6. **(Sürüm 2, K-G110-9)** `decide_support_write(p_id, p_approve)` — G38 gövdesi (`20260828210000_g38_oturum_rpc.sql`)
   BİREBİR; okul sahibi/yönetici `exists (…)` koşuluna `and (select public.eposta_dogrulanmis())` eklenir.
7. **(Sürüm 2, K-G110-9)** `end_support_session(p_id)` — G43 gövdesi (`20260901150000_g43_oturum_kasasi.sql`) BİREBİR;
   `'school'` dalının `elsif exists (…)` koşuluna aynı koşul; `admin` ve `incident` dalları değişmez (D4).

Kurallar: `search_path = public` her fonksiyonda aynen kalır (134 A1); `not in (select` YOK (`migration-not-in-guard`);
yoruma satır numarası yazılmaz, migration atfı tam dosya adıyla (G107); `create or replace` ACL'yi korur (95 G40 paritesi).
Yeni `admin_*` işlevi yok (133 sayımı 45). CLAUDE.md damga satırı `20261015100000`'e güncellenir.

### 5.3 pgTAP `141_g110_eposta_dogrulama_kapisi.sql`

Fikstür: org A (owner U1, teacher U2 + `class_teachers`, parent U3 + `guardians`/`child_guardians`, 2 sınıf, 2 çocuk),
org B (owner U4, 1 çocuk), platform admin U5 (`is_platform_admin`, doğrulanmış TOTP faktörü — `65`/`66` kalıbı) + A'da
aktif `support_sessions` satırı (`90` kalıbı); A ve B için geçerli `subscriptions` satırı (`trialing`, bitiş ileride —
D bölümünün `abonelik_yok` kapısını geçmesi için). Tüm kullanıcılar `email_confirmed_at = now()`. K4 kuralı: her negatifin
aynı dosyada pozitif eşi; fikstür sonrası satır-sayısı sigortası. Bölümler:

- **A — yardımcı:** U1 JWT'siyle `eposta_dogrulanmis()` true; `update auth.users set email_confirmed_at = null` → false;
  geri `now()` → true; JWT yokken false; `has_function_privilege` ile `anon`/`authenticated`/`service_role` EXECUTE = false,
  `proconfig` `search_path=public`.
- **B — altı yardımcı çift yönlü:** doğrulanmışken `current_org_ids()` = {A}, `current_role(A)` = 'owner',
  `current_teacher_class_ids()` (U2) 1 satır, `current_teacher_child_ids()` (U2) 1, `current_guardian_child_ids()` (U3) 1,
  `ef_rol_baglami(A)` (U1) `role='owner'`; alan boşaltılınca sırasıyla boş / null / boş / boş / boş / `role` null;
  geri dolunca ilk sonuçlarla `results_eq`.
- **C — politika etkisi:** U1 doğrulanmamışken `children` ve `classes` 0 satır, `organization_members` 0 satır;
  doğrulanmışken 2 / 2 / 3.
- **D — RPC bekçisi:** U1 doğrulanmamışken `create_staff_invitation(A, 'yeni@test.local', 'teacher')` `yetkisiz` fırlatır;
  doğrulanmışken `invitations` satırı yazar (pozitif eş).
- **E — destek dalı:** U5 aal2 JWT'siyle `current_org_ids()` A'yı içerir; U5 doğrulanmamışken boş; geri dolunca içerir.
  **Sürüm 2:** aynı üç durumda `current_role(A)` ('owner' → null → 'owner') ve `ef_rol_baglami(A)->>'kaynak'` ('destek' →
  null → 'destek') — Koşu A mutasyon sınaması `current_role` destek alt sorgusunun bekçisiz kaldığını gösterdi.
- **G — destek RPC'leri (Sürüm 2, K-G110-9):** oturum `write_requested = true`; U1 doğrulanmamışken
  `decide_support_write` ve `end_support_session` `yetkisiz` fırlatır (karar yazılmaz, oturum kapanmaz); geri dolunca
  onay verir (`approved`, `write_decided_by` = U1) ve oturumu bitirir (`ended_by = 'school'`).
- **F — izolasyon korunur:** doğrulanmış U1 B'nin çocuğunu görmez (kapı yalnız daraltır, genişletmez).

`plan(N)` plan belirler; dosya LF; `select finish()` + `rollback`.

### 5.4 Fikstür dönüşümü (K-G110-6 istisnası)

- Betik scratchpad'de (`fikstur-eposta.mjs`), depoya girmez; bayt düzeyinde çalışır: dosya Buffer olarak okunur ve
  yazılır, yalnız hedef cümlelerin metni değişir, satır sonları (CRLF/LF) ve varsa BOM aynen kalır; hiçbir satır sonu
  normalize edilmez.
- Dönüşüm: yorum satırı olmayan her `insert into auth.users (<kolonlar>) values` cümlesinde (dollar-quote dizgesi içindeki
  dahil) kolon listesine `, email_confirmed_at` eklenir; cümlenin `values` listesindeki her üst-düzey `(...)` demetinin
  kapanış parantezinden hemen önce `, now()` eklenir (parantez derinliği izlenir: `now()` ve `'…'::jsonb` değerleri
  bozulmaz). Kolon listesi zaten `email_confirmed_at` içeriyorsa cümle atlanır.
- Kuru koşu raporu: dosya başına cümle ve demet sayısı; toplam cümle 169, dosya 133 (kör-tarama sigortası: 0 ise betik
  hata verir).
- Kabul: `git diff --numstat` yalnız `supabase/tests/**` + her dosyada eklenen = silinen (yalnız değişen satırlar);
  `git ls-files --eol` dönüşüm öncesiyle aynı (67 CRLF / 66 LF); yorumsuz
  `grep -rn "insert into auth.users (" supabase/tests | grep -vc email_confirmed_at` → 0; `db reset` → `test db` 146/146
  yeşil; `123_g79_yardimci_null.sql` ve `66` aynen yeşil.

### 5.5 vitest fikstür bekçisi `pgtap-fikstur-eposta-bekcisi.test.ts`

`import.meta.glob('../../../supabase/tests/**/*.sql', { query: '?raw', import: 'default', eager: true })`; `--` yorum
satırları atılır; `insert\s+into\s+auth\.users\s*\(([^)]*)\)` eşleşmelerinin her kolon listesi `email_confirmed_at` içerir
(ihlal listesi `[]`); eşleşme sayısı ≥ 169 (kör-tarama); K2: kolonu eksik sentetik metin ihlal sayılır (tarama fonksiyonu
dışa aktarılır ve bellek-içi metinle sınanır). Başlıklarda satır numarası yok.

### 5.6 Uygulama

- `features/auth/api.ts`: `signUpOwner` D6 + `emailRedirectTo` (§3); `AuthApiError` `@supabase/supabase-js`'ten.
  **Sürüm 2 (Koşu B bulgusu, Koşu C T10):** `resendSignupEmail` de `options.emailRedirectTo: dogrulamaDonusAdresi()`
  verir — verilmeyince GoTrue `redirect_to`yu Referer kökünden alıyor ve tekrar gönderilen bağlantı
  `/no-organization`a iniyordu (tarayıcı turunda ölçüldü). Başlık yorumu yeni davranışı anlatır.
- `features/auth/messages.ts`: `AUTH_METIN.callback.eposta` (başlık "E-posta doğrulama", "E-posta adresiniz
  doğrulanıyor…", hata başlığı "Doğrulama tamamlanamadı", `suresiDolmus` §4.3 metni, `genel` "E-posta doğrulaması
  tamamlanamadı. Lütfen tekrar deneyin ya da giriş yapın."); `authHataKodu(error)` (`isAuthApiError` + `code`, yoksa null).
- `routes/auth/callback.tsx`: `tur` okunur; e-posta modunda başlık/bekleme/hata metinleri `callback.eposta`'dan, `hataMetni`
  `otp_expired` → `suresiDolmus`; Google modu değişmez. h1 sözleşmesi korunur (bekleme dalı ham `<h1>`, hata dalı
  `EmptyState titleAs="h1"`).
- `routes/auth/login.tsx`: D8; başka davranış değişmez (Turnstile sıfırlaması yalnız hata dalında kalır).
- `routes/auth/register.tsx`, `verify-email.tsx`: değişmez.

### 5.7 vitest

| Dosya | Değişiklik |
|---|---|
| `tests/features/auth-api-signup.test.ts` (yeni) | `identities: []` → `user_already_exists` kodlu `AuthApiError` reddi; `identities` 1 öğe → çözülür; `user: null` → çözülür; `emailRedirectTo` tam değer; hata nesnesi `isAuthApiError`'ı geçer |
| `tests/routes/callback.test.tsx` | e-posta modu: bekleme başlığı/metni, başarı → `/onboarding`, `otp_expired` → `suresiDolmus` + "Girişe dön"; `tur` yokken Google metinleri (regresyon) |
| `tests/routes/login.test.tsx` | `email_not_confirmed` → `/verify-email` kişisel açıklama + "tekrar gönder" düğmesi; `invalid_credentials` yolu değişmedi |
| `tests/features/auth-messages.test.ts` | `authHataKodu`: AuthApiError kodu / düz Error null / kodsuz null; `callback.eposta` sözlük anahtarları |
| `tests/routes/auth-h1-sozlesmesi.test.tsx` | e-posta modu bekleme ve hata dalı tek h1 (+2) |
| `tests/pgtap-fikstur-eposta-bekcisi.test.ts` (yeni) | §5.5 (3 test) |
| `tests/e2e-import-zinciri-bekcisi.test.ts` | K1 otomatik +1 (yeni spec) |

### 5.8 e2e

- `e2e/helpers/mailpit.ts` (yeni, yaprak; yalnız `fetch`): `MAILPIT_URL = process.env.MAILPIT_URL ?? 'http://127.0.0.1:54324'`;
  `dogrulamaBaglantisiniBekle(email, { deneme = 20, aralikMs = 500 })` → `/api/v1/search?query=to:"<email>"` en yeni
  mesaj → `/api/v1/message/{ID}` → `Text`/`HTML` içinden `/auth/v1/verify?…type=signup…` bağlantısı (`&amp;` çözülür);
  bulunamazsa açıklayıcı hata.
- `e2e/helpers/kurulum.ts`: `yeniOkulKur` → `POST /auth/v1/admin/users` (`email_confirm: true`, aynı `user_metadata`) +
  `POST /token?grant_type=password` → `accessToken`; başlık yorumu yeniden yazılır. Yeni `dogrulanmamisHesapAc(email,
  password)` (anon `POST /signup`, oturum beklemez).
- `e2e/temel-akis.spec.ts`: kayıt formu → `/verify-email` başlığı + kişisel açıklama → Mailpit bağlantısı → `page.goto`
  → `/onboarding` "Okul Bilgileri" → mevcut sihirbaz adımları → panel → boş öğrenci listesi. Yarış yorumu ve
  `/no-organization` dalı kalkar.
- `e2e/eposta-dogrulama.spec.ts` (yeni, 3 test): (1) doğrulanmamış hesapla giriş → `/verify-email` kişisel açıklama +
  tekrar gönder düğmesi; (2) kullanılmış bağlantı: yeni hesap + Mailpit bağlantısı bir kez tüketilir, ayrı tarayıcı
  bağlamında aynı bağlantı → "Doğrulama tamamlanamadı" + §4.3 metni + "Girişe dön"; (3) seed kurucusunun e-postasıyla
  kayıt → `role="alert"` "Bu e-posta ile bir hesap zaten var." Locator'lar kapsamlı (`getByRole('main')` /
  `getByRole('alert')`, çıplak `getByText` yok). e-posta deseni §3.
- Kapı sırası sabit: `db reset` → `test db` → tüm e2e (32 spec); e2e yazan Sonnet yalnız kendi spec'ini koşar (kartta açık
  izin, `dist/` Fable'ın build'i).

### 5.9 Belgeler ve bekçiler

- `teknik-mimari.md`: §4.3'e G110 paragrafı (altı yardımcı + `eposta_dogrulanmis()`; kapı dışı yollar D4); §5.3 owner
  satırı "self-signup → **e-posta doğrulama (zorunlu, G110)** → okul kurulum sihirbazı"; §8.3 tablosu "Confirm email"
  satırına "yerel/CI de AÇIK (G110)", yeni "Confirm phone" satırı (sessiz yanıt dalı, yerel `[auth.sms]
  enable_confirmations = true`), "⚠ Bu davranış bugün yalnız `enable_confirmations = false`…" paragrafı §2.2 ölçümüyle
  değiştirilir; yeni §7.2af "G110 — E-posta doğrulama zorunluluğu"; §11.1 5a satırı (`/verify-email` + `/auth/callback`
  `tur=eposta`); §11.2 #2 "e-posta doğrulama (zorunlu) → `/auth/callback` → `/onboarding`"; §19 satırı.
- `CLAUDE.md`: damga satırı; "Kod" bölümüne (G110) kuralı: yeni pgTAP fikstürü `auth.users` satırında `email_confirmed_at`
  taşır (bekçi), üyelik yardımcısı yazan/yeniden kuran migration `eposta_dogrulanmis()` koşulunu korur.
- `docs/runbooks/restore.md` Auth ayarları satırına "Confirm phone" eklenir. `emails/README.md` §5.1.
- Bekçiler: `satir-atif-bekcisi` (0/0/0), `design-guard`, `h1-parite-guard`, `migration-not-in-guard`, `95` G40 paritesi,
  `134` A1, `123` yardımcı NULL, `66` MFA politikası — hepsi yeşil kalır.

### 5.10 🔒 Kullanıcı adımları (kontrol listesi dosyası)

1. Canlı ve dev Supabase projelerinde Authentication → Providers → Email → **Confirm email AÇIK**; Phone sağlayıcısı
   altında **Confirm phone** değerini not edin (Management API `GET /v1/projects/{ref}/config/auth` →
   `mailer_autoconfirm` = false, `sms_autoconfirm` değeri). Kod her iki kombinasyonda doğru çalışır; not belgeye işlenir.
2. Redirect URLs: `https://ilkadimportal.netlify.app/**` (var) — dönüş sayfası bu kapsamdadır.
3. **E-posta servisi:** yerleşik servis saatte 2 e-posta; zorunlu doğrulama bu sınıra bağlıdır. Resend + alan adı (§8.4
   🔒) öncelik kazanır; `emails/dogrulama.html` panele kopyalama talimatı (`emails/README.md`) aynı gün uygulanır.
4. Doğrulanmamış hesap sayımı (SQL Editor, salt okuma): `select count(*) from auth.users where email_confirmed_at is null;`
   → beklenen 0; değilse liste Fable'a.
5. Canlı duman: yeni adresle kayıt → e-posta → bağlantı → sihirbaz; mevcut adresle kayıt → açık mesaj; kullanılmış
   bağlantı → açıklama; doğrulanmamış hesapla giriş → doğrulama sayfası.

---

## 6. Kapılar (koşu başına Fable)

- Koşu A: `npx tsc --noEmit` (apps/web) 0 · `npx -y supabase@2.116.0 db reset` → `test db` 146/146 · hedefli vitest
  (fikstür bekçisi) · `git ls-files --eol` korundu · `git diff --numstat` kapsam.
- Koşu B: tsc 0 · `npm run lint` 0 · hedefli vitest (7 dosya) · `npm run build` 0 + paket bütçesi (260 KB gzip; `login`
  giriş paketinde yeni içe aktarma yok: `AuthApiError` `api.ts`'te, o dosya zaten giriş paketinde) · `/login`, `/register`,
  `/auth/callback?tur=eposta` tarayıcı turu (Playwright MCP, gerçek Mailpit bağlantısı).
- Koşu C: `db reset` → `test db` → tüm e2e 32/32 → tam vitest → atıf bekçisi 0/0/0 → build.
- Kapanış: rapor 110, hafıza, commit'ler `dev`'de; push ayrı karar (toplu push politikası).

---

## 7. Kapsam dışı ve bilinçli sınırlar

- Davetli ve Google yolları (K-G110-1, D11); e-posta değiştirme (uygulamada yok); `secure_password_change`,
  PKCE'ye geçiş (§8.3 ertelemesi sürer); Turnstile'ın panelde zorunlu kılınması (ayrı 🔒 adım — zorlanırsa `/resend`
  de captcha ister, `/verify-email` tekrar-gönder düğmesine widget eklenmesi o adımın kartıdır).
- İstemci tarafı "oturumlu ama doğrulanmamış" kapısı (D2); `admin_*` RPC'lerine e-posta koşulu (D4); EF düzeyinde ek
  kapı (`ef_rol_baglami` zaten kapıyı taşır; `create-organization` yalnız GoTrue oturumuyla çağrılır).
- Canlı panel ayarlarının kod tarafından okunması/yazılması (Management API jetonu kullanıcıda; 🔒).
- `/verify-email` Google ipucu metni (G108) kalır: K-G110-2 ile mevcut adres kayıtta yakalandığından ipucu nadiren
  görünür ama yanlış değildir.
- Başarı toast'ı (D10). Doğrulama e-postası şablonu (`emails/dogrulama.html` v2.0) değişmez.

---

## 8. Riskler ve karşılıkları

| Risk | Karşılık |
|---|---|
| Canlıda "Confirm phone" kapalıysa sessiz yanıt yerine 422 döner | İstemci iki şekle de aynı mesajı verir (D6); vitest 422'yi, e2e sahte yanıtı kanıtlar |
| Yerleşik e-posta servisi sınırı (2/saat) kaydı tıkar | Kontrol listesi #3 Resend'i öne alır; `over_email_send_rate_limit` mesajı var; kod tarafı SMTP'den bağımsız |
| Fikstür dönüşümü bir cümleyi kaçırır | Betik sayımı (169/133) + bekçi testi + `db reset`/`test db` 146/146 — üç bağımsız ölçüm |
| Yardımcı gövdeleri yeniden kurulurken sapma | Gövdeler kaynak migration'dan BİREBİR; `123`, `66`, `95`, `134`, `118` (org askı çift yön) aynen yeşil; 141 B bölümü çift yön |
| `emailRedirectTo` sorgusu GoTrue izin listesine takılır | Yerelde ölçüldü (`?tur=eposta` korunur); canlı `/**` globu; kontrol listesi #2 |
| e2e Mailpit zamanlaması | `dogrulamaBaglantisiniBekle` 20 × 500 ms yoklar; CI'da aynı port |
| Aynı tarayıcıda ikinci tıklama "hata" göstermez | Tasarım gereği (4.3); e2e (2) ayrı bağlam kullanır |

---

## 9. Koşu taslağı (plan ayrıntılandırır)

- **Koşu A — veritabanı + yapılandırma:** migration, pgTAP 141, fikstür dönüşümü (K-G110-6), fikstür bekçisi,
  `config.toml`, CLAUDE.md damga satırı. İki Sonnet: migration + 141 ‖ dönüşüm + bekçi + config.
- **Koşu B — uygulama:** `api.ts`, `messages.ts`, `callback.tsx`, `login.tsx` + 5 vitest dosyası. İki Sonnet: api +
  messages + api/messages testleri ‖ callback + login + rota testleri (arayüz: `authHataKodu` imzası ve
  `callback.eposta` anahtarları Opus tarafından önceden yazılır).
- **Koşu C — e2e + belgeler:** `mailpit.ts`, `kurulum.ts`, `temel-akis`, `eposta-dogrulama.spec` ‖ `teknik-mimari.md`,
  CLAUDE.md kural satırı, kontrol listesi, `restore.md`, `emails/README.md`.
- Kapanış: rapor 110 (Fable), hafıza; push toplu push politikasına göre.

---

## 10. Değişiklik kaydı

- Sürüm 1 (2026-10-15): ilk yazım; K-G110-1…6.
- Sürüm 2 (2026-10-15, Koşu A ve B sonrası): K-G110-9 (iki destek RPC'si kapıya alındı — D3, §5.2 madde 6–7, §5.3 E/G);
  K-G110-10 (Koşu A ölçüt düzeltmeleri); `resendSignupEmail` dönüş adresi (§5.6); §1.1 tablosuna K-G110-7…10.
