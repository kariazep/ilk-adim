# G108 — Google ile giriş ve üyelik: Tasarım

Tarih: 2026-10-13 (Sürüm 2 ve 3: 2026-10-14) · Sürüm 3 (bağımsız doğrulama `wf_8302ac40-6b9`
bulguları §11; K-G108-6/7 kararlarının tasarımı §4.8–§4.9) · Durum: **kullanıcı onayladı
(2026-10-14, K-G108-8); plan yazılıyor**. Bağlayıcı çerçeve:
`teknik-mimari.md` §5.3 (kullanıcı nasıl girer), §5.4 (destek oturumu), §7.2u
(`user_legal_acceptances`), §8.3 (Auth ayarları), §8.8 (Sentry), §9 (tasarım sistemi), §10.3 (dört
durum), §16 (KVKK), CLAUDE.md "Kod" (migration, G40 üçlü revoke, G105 kapı kuralı, G107 atıf
kuralı) ve "Orkestrasyon". Dayanak: §2 ölçümleri (2026-10-13, `dev` HEAD `226ead33`) ve §11
doğrulaması (2026-10-14).

## 0. Özet (sade dil)

**Sorun.** Bugün uygulamaya yalnız e-posta ve şifreyle girilebiliyor. Okul personeli ve veliler
şifre unutuyor, telefonda uzun şifre yazmak istemiyor; okulu denemek isteyen kurucu için kayıt
formu ilk engel.

**Çözüm.** Üç ekrana "Google ile devam et" düğmesi gelir: giriş (`/login`), kurucu kaydı
(`/register`) ve davet kabulü (`/invite/:token`). Düğme kullanıcıyı Google'a götürür; Google her
seferinde hesap seçtirir; kullanıcı uygulamanın dönüş sayfasına (`/auth/callback`) döner ve
oradan hedefine gider. Aynı doğrulanmış e-postaya sahip mevcut hesap varsa Supabase Google
kimliğini o hesaba bağlar; yoksa yeni hesap açılır. Davet kuralı değişmez: davetsiz kimse bir okula
katılamaz. Platform ekibinin girişi (`/admin/login`) bu işin dışında kalır. Düğme yalnız
`VITE_GOOGLE_GIRIS` ortam değişkeni açıkken görünür; sağlayıcı panelde açılmadan düğme canlıya
çıkmaz.

Google ile açılan hesapta kayıt formundaki iki hukuki onay kutusu olmadığından, girişin hemen
ardından tek seferlik bir **hukuki onay kapısı** gelir. Kararınız gereği bu kapı yalnız Google ile
açılan hesapları değil, güncel metin sürümünü onaylamamış herkesi kapsar; yayından sonra mevcut
her okul kullanıcısı ekranı bir kez görür. Kapı, destek oturumundaki operatöre ve bakım penceresine
uygulanmaz. Google'ın rıza ekranında uygulama adı ve logosunun görünmesi için herkese açık iki
hukuki sayfa (`/hukuki/aydinlatma`, `/hukuki/kosullar`) açılır ve giriş ekranlarının altbilgisi bu
sayfalara bağlanır. Platform Aydınlatma Metni'ne Google girişi paragrafı eklenir ve sürümü yükselir.

**Değişmeyenler.** E-posta ve şifreyle giriş aynen kalır. Davet bağlantısı tek kullanımlık ve 7 gün
geçerli kalır; davetin e-postası Google hesabının e-postasıyla eşleşmezse bugünkü "farklı hesap"
mesajı çıkar. Platform ekibi girişi, iki aşamalı doğrulama ve abonelik kuralları değişmez.

**Okul kullanıcısına etkisi.** Giriş ekranında bir düğme daha. Bir kez hukuki onay ekranı. Google
ile açılan hesabın şifresi yoktur; Hesabım sayfasındaki yeni "Giriş yöntemi" bölümünden şifre
belirleyebilir. Daha önce şifreyle açılmış bir hesaba ilk kez Google bağlanınca güvenlik için bir
kez yeni şifre belirlemesi istenir ve diğer cihazlardaki oturumlar kapatılır.

## 1. Kararlar

| No | Soru | Kullanıcı yanıtı (birebir) | Tarih |
|---|---|---|---|
| K-G108-1 | Sosyal giriş hangi kullanıcılar ve hangi giriş noktaları için açılsın? | "Tüm okul kullanıcıları (Recommended)" — kurucu kaydı, giriş ve davet kabulü; platform kapısı dışarıda | 2026-10-13 |
| K-G108-2 | Bu aşamada hangi sağlayıcılar kurulsun? | "Yalnız Google (Recommended)" — Facebook ve Apple ayrı kararla sonra | 2026-10-13 |
| K-G108-3 | Giriş sonrası hukuki onay kapısı kimlere gösterilsin? | "Güncel sürümü onaylamamış herkese (Recommended)" — G61'in ertelediği yeniden-kabul kapısı da kapanır; yayından sonra mevcut her hesap bir kez görür | 2026-10-13 |
| K-G108-4 | Google markalama herkese açık gizlilik politikası sayfası ister; G61 K4 "yalnız modal" demişti. Ne yapalım? | "Herkese açık hukuki sayfalar ekle (Recommended)" — G61 K4 kararı bu işle güncellenir | 2026-10-13 |
| K-G108-5 | Tasarımı (yaklaşım seçimi + dokuz bölüm) onaylıyor musunuz? | "Onaylıyorum, spec'i yaz (Recommended)" | 2026-10-13 |
| K-G108-6 | Yalnız Google ile açılan hesabın şifresi yoktur ve canlıda şifre sıfırlama e-postası gönderilemiyor (SMTP 🔒 U3). Hesabım sayfasına "Şifre belirle / değiştir" bölümü bu işte eklensin mi? | "Evet, bu işte ekle (Recommended)" — §4.8 | 2026-10-14 |
| K-G108-7 | Sızan bir davet bağlantısıyla davetlinin e-postasına şifreli hesap açılabilir; gerçek sahip Google ile girince Supabase aynı hesaba bağlar ve şifre bağlantıyı ele geçirende kalır. Ne yapalım? | "Şimdi ek önlem iste" — ilk Google bağlamada hesapta şifreli kimlik de varsa tek seferlik zorunlu yeni şifre + diğer oturumların kapatılması; §4.9 | 2026-10-14 |
| K-G108-8 | Spec Sürüm 2'yi (K-G108-6/7 işlenmiş hâliyle) onaylıyor musunuz? | "Onaylıyorum, planı yaz (Recommended)" | 2026-10-14 |

### 1.1 Spec incelemesinde alınan kararlar

K-G108-6 ve K-G108-7 doğrulama bulgularından (§11) doğdu; tasarımları §4.8 ve §4.9'da, dosya ve
test karşılıkları §5.1 / §6.1'de.

Fable'ın bu çerçevede aldığı uygulama kararları (kullanıcı itiraz etmedikçe geçerli): yönlendirmeli
akış (One Tap değil, §3.1) · `prompt: 'select_account'` · düğme metni "Google ile devam et" · düğme
`VITE_GOOGLE_GIRIS` bayrağına bağlı (Turnstile emsali) · dönüş rotası `/auth/callback` · tek giriş
sonrası kapı `GirisSonrasiKapi` iki adımlı (1 şifre yenileme, 2 hukuki onay); iki sayfa
(`/auth/sifre-yenile`, `/auth/hukuki-onay`) MFA kapısının İÇİNDE, giriş sonrası kapının DIŞINDA ·
hukuki onay adımı destek oturumunda ve bakım penceresinde devreye girmez (şifre yenileme adımında
muafiyet yok), kapı platform `/admin` ağacını sarmaz, sorgu hatasında kapalı kalır · şifre yenileme
işareti hesap meta verisinde (`google_sifre_yenilendi`), şifreyle aynı çağrıda yazılır ·
RPC aal2 kapısı (faktörsüz muaf, G57 emsali) ve kullanıcı başına satır tavanı · açık sayfalar
`/hukuki/aydinlatma` ve `/hukuki/kosullar`, altbilgi bağlantıları bu sayfalara (modal yalnız form
içi "Oku"da kalır) · aydınlatma sürümü `v0.3-2026-10`, Kullanım Koşulları değişmez · kayıt ekranında
Google yolu için ön onay kutusu YOK · robot doğrulaması Google yoluna uygulanmaz.

Önceki kararlarla ilişki:

- `teknik-mimari.md` §8.3 "Google/Apple ile giriş — MVP'de kapalı" satırı bu işle "Google AÇIK
  (G108, bayrakla), Apple/Facebook kapalı" olur.
- G61 K4 (B) "yalnız modal, kamu rotası yok" → K-G108-4 ile açık sayfalar eklenir; altbilgi
  bağlantıları sayfalara gider (Google ana sayfada gizlilik bağlantısı arar — §11 bulgusu); form içi
  "Oku" modalı kalır.
- G61 "Devirler: yeniden-kabul kapısı" → K-G108-3 ile kapanır.
- G57 C2 (K5 asimetrisi): kendi rızasını yazan DEFINER RPC aal2'ye bağlanır → `hukuki_onay_ver`
  aynı bloğu taşır (§5.2).
- G42 "PKCE'ye geçiş bilinçli ERTELENDİ" aynen kalır; Google akışı bugünkü implicit kanalı kullanır
  (§2.3); bunun bedeli (token hash'te) §5.7'de Sentry temizliğiyle karşılanır.
- G44 K-G44-1 "kapı hedefi belirler": `/login` okul paneline götürür; Google yolu da aynı kuralla
  `/`'e (ya da güvenli `next`e) döner, `/admin/login`'e düğme konmaz.
- G38/G60b destek oturumu ve bakım kilidi: kapı bu iki durumda devreye girmez (§4.5); G43 destek
  muafiyeti emsali (`RequireActiveSubscription`).

## 2. Mevcut durum ve ölçümler (2026-10-13; §11 düzeltmeleri işlendi)

### 2.1 Giriş yolları

- `apps/web/src/features/auth/api.ts`: `signIn`, `signInPlatform`, `signUpOwner`, `signOut`,
  `sendPasswordReset`, `updatePassword`, `resendSignupEmail`, `fetchInvitePreview`,
  `registerInvitee`, `acceptInvite`. `signInWithOAuth` / `signInWithIdToken` / `linkIdentity`
  çağrısı depoda YOK. `updateUser({ password })` yalnız `reset-password.tsx` üzerinden
  (e-postadaki bağlantıyla); Hesabım'da şifre bölümü yok.
- Rota ağacı (`apps/web/src/routes/router.tsx`): `RedirectIfAuth` → `/login` (AuthSplitLayout),
  `/register` + `/forgot-password` (AuthLayout). Oturumdan bağımsız AuthLayout dalı:
  `/reset-password`, `/verify-email`, `/invite/:token`, `/admin/login`. `RequireAuth` → AuthLayout
  dalı (`/no-organization`, `/organization-suspended`, `/subscription-expired`,
  `/auth/dogrulama`) ve `MfaChallengeGate` → `/onboarding`, `RequireOrg` ağacı,
  `RequirePlatformAdmin` ağacı (üçü kardeş). Router kaynak bekçileri
  (`tests/routes/router-admin-login-guard.test.ts`, `tests/appshell-lazy-guard.test.ts`) dosya
  sırasıyla yerleşim kilitler.
- Davet: `supabase/functions/accept-invite/index.ts` iki aksiyon — `register` (oturumsuz; servis
  rolüyle `createUser`, `email_confirm: true` — token sahipliği e-posta kanıtı sayılır, hukuki
  sürümler meta veride) ve `accept` (oturumlu; `accept_invitation` RPC'si
  `lower(auth.users.email) = lower(invitations.email)` ister, aksi `eposta_eslesmiyor`).
  `routes/auth/invite.tsx` dört dal: yükleniyor / geçersiz / geçerli+oturumsuz (kayıt formu ya da
  `existingAccount` → "Giriş yap" bağlantısı `state.from=/invite/<token>`) / geçerli+oturumlu
  (e-posta eşleşiyorsa "Daveti kabul et", değilse "farklı hesap" + `cikisVeGiris` → `/login`
  state'siz).
- Veli daveti `create_parent_invitation` / `resend_parent_invitation` ile çocuk kaydı üzerinden
  üretilir; bağlantı kopyalanarak paylaşılır (SMTP 🔒 U3).
- Giriş sonrası rol kartı uyuşmazlık işareti: `isaretleGirisRolKontrolu` (sessionStorage,
  `features/auth/giris-rolleri.ts`) `signIn` BAŞARISINDAN sonra yazılır; `RequireOrg` içindeki
  `useGirisRolKontrolu` (`routes/guards.tsx`) tüketir. Deep-link `from`: `guvenliFrom`
  (`routes/yonlendirme.ts`).
- Destek oturumu: operatör KENDİ kimliğiyle, sanal üyelikle okul kabuğuna girer
  (`organization?.destekOturumu`, `hooks/use-organization.tsx`); oturum başlatılınca
  `okul-detay-eylemler.tsx` `navigate('/')` yapar → `RequireAuth` → `MfaChallengeGate` → okul ağacı.
  `RequireActiveSubscription` destek oturumunda `<Outlet />` döner (muafiyet emsali).
- Bakım kilidi (G60b): aktif `tur='bakim'` duyurusu varken `destek_yazma_bekci` platform yöneticisi
  olmayan herkesin her yazmasını `bakim_modu` ile keser; okuma açık. Aktif duyurular
  `get_active_platform_announcements` (anon çalışır) ve `platformDuyuruKeys.aktif(hedef)`
  (`features/platform-duyuru/api.ts`).

### 2.2 Hukuki onay

- `packages/shared/src/auth.ts`: `registerSchema` ve `inviteAcceptSchema` iki zorunlu kutu
  (`aydinlatmaOkundu`, `kosullarKabul`; `boolean().refine`; `onayZorunlu` dosya içi).
- Sürümler `apps/web/src/features/legal/surumler.ts`: `platform_aydinlatma = 'v0.2-2026-09'`,
  `kullanim_kosullari = 'v0.3-2026-10'` (G103). Metinler `features/legal/metinler.ts` (yalnız
  `platform-metin-modal.tsx` statik import eder; bekçi `tests/legal-lazy-guard.test.ts` beş dosya
  tarar). Modal `DialogDescription`'da "Sürüm …" satırını taşır; `tests/features/legal-modal.test.tsx`
  ve `tests/routes/register.test.tsx` bu metni TEK eşleşme bekler.
- Altbilgi `features/legal/components/hukuk-altbilgi.tsx`: iki `Button` (modal açar) + Destek
  `mailto`; `tests/features/legal-altbilgi.test.tsx` "iki düğme + bir bağlantı" sayar.
- Tablo `public.user_legal_acceptances` (`20260916100000_g61_hukuki_onay.sql`): `kanal` satır içi
  isimsiz CHECK `('register','invite')` → otomatik ad `user_legal_acceptances_kanal_check` (emsal:
  `retention_policies_data_category_check` düşürülüp genişletilmişti); unique
  `user_legal_acceptances_tekil (user_id, metin_turu, surum)`; yazma yalnız `handle_new_user`
  tetikleyicisi; istemciye yalnız SELECT (`user_id = auth.uid()`); `mfa_aal2_kapisi` RESTRICTIVE +
  `destek_yazma_bekci` statement tetikleyicisi. pgTAP `111_g61_hukuki_onay.sql` (plan 17; `kanal`
  için negatif iddia YOK). Kör-tarama bekçileri `66_mfa_aal_politika.sql` #11 ve
  `90_g38_destek_oturumu.sql` #53.
- `destek_yazma_bekci` (son tanım `20260914100000_g60b_platform_duyuru.sql`): kara liste
  (`organization_members, invitations, subscriptions, subscription_requests, plans,
  user_locations, retention_policies, purge_queue, legal_texts`) → `destek_oturumu_yasak`; liste
  dışı tablolarda salt-okuma oturumunda `salt_okuma`, yazma onaylı oturumda geçer; bakım
  duyurusunda `bakim_modu`. `user_legal_acceptances` listede DEĞİL. DEFINER işlev içindeki INSERT'te
  tetikleyici ATLANMAZ (`auth.uid()` dolu; 90 "RLS atlanır, trigger ATLANMAZ").
- Mevcut hesapların onay kayıtları: Kullanım Koşulları `v0.3-2026-10`'u (G103) hiçbir hesap
  onaylamadı. `handle_new_user` yalnız `legal_kanal in ('register','invite')` ise satır yazar;
  Google ile açılan hesapta bu anahtar olmayacağından satır YAZILMAZ → kapı tetiklenir.
- Hesap meta verisi taşımayan mevcut yollar (hepsi kapıya takılır — §6.3): e2e `yeniOkulKur`
  (`/auth/v1/signup`, `data: { full_name }`; 26 spec kullanır, 25 spec `uiGirisYap` ile girer),
  `supabase/seed.sql` dört demo hesabı (`raw_user_meta_data` yalnız `full_name`),
  `platformYetkilisiKur` (`/auth/v1/admin/users`; `/admin` ağacı kapı dışında).

### 2.3 Supabase ve istemci kütüphanesi davranışı (doğrulandı; §11 düzeltmeleri)

- İstemci `createClient(url, anonKey)` seçeneksiz → implicit akış, `detectSessionInUrl: true`.
  `@supabase/auth-js` **2.110.9**:
  - `signInWithOAuth` tarayıcıda yalnız `…/auth/v1/authorize?provider=google&redirect_to=…`
    adresini kurar (`options.queryParams` eklenir) ve `window.location.assign` yapar; sunucuya
    ÖNCEDEN istek atmaz; implicit modda her zaman `error: null` döner (istisna yalnız tarayıcı dışı).
  - `_initialize`: adreste `access_token` varsa `_getUser(access_token)` ağ çağrısıyla doğrular;
    BAŞARIDA oturumu kaydeder, `window.location.hash = ''` ile hash'i temizler, `SIGNED_IN`
    yayınlar. `getSession()` bu işlemi bekler → `SessionProvider` `loading`'den doğrudan
    `authenticated`'a geçer, arada `anonymous` penceresi YOK. Adreste `error` / `error_code` /
    `error_description` varsa ya da `_getUser` hata verirse hash TEMİZLENMEZ, `{ error }` döner,
    mevcut oturum silinmez; `anonymous` bu durumda KESİN sonuçtur.
  - `parseParametersFromURL` sorgu ve hash parametrelerini birleştirir; `next` sorgu parametresine
    dokunmaz. `_saveSession` oturumu (`provider_token` dahil) localStorage'a yazar.
- Sentry (`apps/web/src/lib/sentry.ts`, `@sentry/react` 10.69.0): `beforeBreadcrumb` URL değerlerini
  ilk `?`'ten keser, `beforeSend` yalnız `message` ve `exception.values`'ı redakte eder; varsayılan
  `httpContextIntegration` her olaya `request.url = document.location.href` (hash DAHİL) ekler →
  hash'teki token redakte EDİLMİYOR (§5.7).
- `supabase/config.toml`: `enable_manual_linking = false` (kalır), `[auth.external.google]` bloğu YOK
  (`apple` şablonu: `client_id = ""`, `secret = env(...)`, `email_optional = false`,
  `skip_nonce_check = false`); `site_url = http://127.0.0.1:3000`, `additional_redirect_urls =
  ["https://127.0.0.1:3000"]`. CLI, `enabled = false` iken tanımsız `env()` referansını kabul ediyor
  (emsal: `apple.secret`, `[experimental] s3_*`, `[studio] openai_api_key` — CI'da hiçbiri tanımlı
  değil, `supabase start` geçiyor). Canlıda `Redirect URLs` `https://ilkadimportal.netlify.app/**` +
  `http://localhost:5173/**` (§8.3).
- Supabase kimlik bağlama belgesi (2026-10-13): otomatik bağlama aynı e-postalı mevcut hesaba
  yapılır; bağlama o hesaptaki DOĞRULANMAMIŞ kimlikleri düşürür (doğrulanmış şifre kimliği KALIR).
  OAuth ile açılmış hesaba şifre eklemek için oturum içinden `updateUser({ password })` önerilir.
- Supabase hız sınırı belgesi: "sign-ups and sign-ins" satırı `/signup`, `/recover`, `/resend`,
  `/magiclink`, `/otp`, `/user` uçlarını sayar; `/authorize` ve `/callback` listede YOK.
- Yayın akışı (`.github/workflows/saas-deploy.yml`) `config push` yapmaz; `VITE_*` değerleri repo
  Variables'tan gelir (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_SENTRY_DSN`,
  `VITE_TURNSTILE_SITE_KEY`). `saas-e2e.yml` build için `apps/web/.env` dosyasını kendi yazar.

### 2.4 Dış gerçekler (2026-10-13/14)

- **Google:** Google Cloud'da "Web application" türünde OAuth istemcisi; yetkili JavaScript
  kaynağı uygulama origin'i, yetkili yönlendirme adresi `https://<proje-ref>.supabase.co/auth/v1/
  callback` (yerel: `http://127.0.0.1:54321/auth/v1/callback`). Kapsamlar `openid`, `email`,
  `profile` — temel kapsamlar, Google doğrulaması gerekmez. Belge `localhost` kaynağının canlıya
  geçmeden kaldırılmasını söyler. Rıza ekranı markalama yapılmazsa Supabase proje kimliğini ve
  `<ref>.supabase.co` adresini gösterir. **Marka doğrulaması yetkili alan adlarının TAMAMININ
  sahipliğini ister** (Search Console); `<ref>.supabase.co` doğrulanamaz → logo/ad özel alan adı
  olmadan geçmeyebilir (§8, §10).
- **Facebook / Apple (ertelendi):** §11 öncesi metin aynen (Meta inceleme + e-postasız hesap;
  ücretli hesap + röle e-postası).

### 2.5 Bekçiler ve testler (etkilenenler — §11 ile genişletildi)

- `tests/design-guard.test.ts`: `/src/**/*.{ts,tsx}` tam tarama; ham hex yasak → Google logosu
  `apps/web/public/google-g.svg` (taranmaz), ham `<button>`/`<input>` yasak; ham `<img>` serbest;
  CSP `img-src 'self'` dosyayı kapsar.
- `tests/h1-parite-guard.test.ts`: `/src/routes/**/*.tsx` içinde ham `<h1>` yasak; `routes/auth/`
  öneki ve tam dosya listesi (kura, on-kayit…) muaf → `routes/hukuki/metin.tsx` listeye girer.
- `tests/legal-lazy-guard.test.ts`: beş dosya; K3 "modal `../metinler` import eder" → ortak gövde
  bileşenine çevrilir (§5.1).
- `tests/features/legal-modal.test.tsx`, `tests/routes/register.test.tsx`: "Sürüm …" tek eşleşme →
  ortak gövde sürüm satırı TAŞIMAZ (§5.1). `tests/features/legal-altbilgi.test.tsx`: iki düğme + bir
  bağlantı → iki bağlantı + bir bağlantı (§4.7).
- `tests/routes/auth-h1-sozlesmesi.test.tsx`: 16 render noktası → +4 (dönüş sayfası bekleme + hata,
  şifre yenileme sayfası, onay sayfası) = 20. `tests/routes/settings-profile.test.tsx`: yeni "Giriş
  yöntemi" kartı (§4.8) bölüm listesi ve `useSession` mock'u ister. `tests/routes/no-organization.test.tsx` ve aynı dosyadaki iki no-organization
  noktası `useSession` mock'u ister (§4.6).
- `tests/lib/sentry.test.ts`: hash/fragment iddiası YOK → eklenir (§5.7).
- Router kaynak bekçileri: yeni `tests/routes/router-giris-sonrasi-kapi-guard.test.ts` (§6.1);
  `appshell-lazy-guard` "dört guard" zinciri yorumu kapıyla beşe çıkar.
- e2e `apps/web/e2e/helpers/giris.ts` `getByRole('button', { name: 'Giriş Yap' })` ve
  `getByLabel('E-posta')` alt dizge eşleşmesi: "Google ile devam et" çakışmaz; ayırıcı metni etiket
  OLMAYAN düz metin olur (§4.1). `giris-mobil.spec.ts` sayımları etkilenmez.
- pgTAP `139_g105_abonelik_suresi.sql` I1/I2: `authenticated` EXECUTE'lu, abonelik kapısız her uçucu
  işlev istisna listesinde olmalı → yeni RPC listeye girer; "37" dört yerde (baş yorum, I grubu
  yorumu, `37::bigint`, I2 açıklama dizesi) ve `teknik-mimari.md` §6.3'te iki yerde → 38.
  `95_g40_grant_paritesi.sql` #14/#15/#16/#25 değişmez. `133` yalnız `admin_*` sayar. `111` plan 17
  değişmez. `tests/legal-sql-paritesi.test.ts` yalnız G61 migration'ını tarar → seed ve e2e sürüm
  paritesiyle genişletilir (§6.1).
- Paket bütçesi `scripts/check-bundle-budget.mjs` 260 KB gzip; **son ölçüm 245,66 KB** (G103'ten
  beri; 2026-10-14 `dist` ölçümü aynı). `features/auth/messages.ts` giriş paketindedir: dönüş sayfası
  ve ipucu metinleri de girişe girer (küçük artış; build sonrası ölçülür). `LEGAL_METIN` ayrı
  chunk'ta.

## 3. Tek tanımlar

- **Sosyal giriş:** `supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo,
  queryParams: { prompt: 'select_account' } } })` ile yönlendirmeli akış. `redirectTo =
  <origin>/auth/callback` ve isteğe bağlı `?next=<yol>`. One Tap / `signInWithIdToken` KULLANILMAZ
  (§3.1). `prompt: 'select_account'` Google'ın tek açık hesabı sessizce geri vermesini önler (davette
  "farklı hesap" sonrası kurtarma yolu).
- **Bayrak:** `VITE_GOOGLE_GIRIS` (değer `1`). Yoksa üç ekranda düğme ve ayırıcı HİÇ render edilmez
  (Turnstile'ın İNERT kalıbı); varsa görünür. Canlıda repo Variables'tan, e2e CI'da
  `saas-e2e.yml`'nin yazdığı `.env`'den, vitest'te `vi.stubEnv` ile.
- **Hedef yolu (`next`):** uygulama-içi mutlak yol; `guvenliFrom` süzgecinden geçmeyen değer yok
  sayılır ve hedef `/` olur. Davet sayfası `next=/invite/<token>`, giriş sayfası `next=<state.from>`
  (varsa), kayıt sayfası `next` göndermez.
- **Güncel onay:** hesabın `user_legal_acceptances` satırları arasında her iki tür için
  `surum = HUKUKI_METIN_SURUMLERI[tur]` olan satır bulunması. Biri eksikse onay EKSİKTİR.
- **Onay kanalı `oturum`:** giriş sonrası kapıdan verilen onay. `register` ve `invite` aynen kalır.
- **Giriş sonrası kapı:** `GirisSonrasiKapi`, `MfaChallengeGate`'ten sonra okul ağacını sarar; iki
  sıralı adım: (1) şifre yenileme (§4.9), (2) hukuki onay (§4.5). Her adımın sayfası kapının DIŞINDA,
  MFA kapısının İÇİNDE.
- **Şifre yenileme gereği:** hesapta `google` kimliği VE ondan ÖNCE yaratılmış `email` kimliği var ve
  `user_metadata.google_sifre_yenilendi` o Google kimliğinin `identity_id`'sine eşit değil.
- **Kapı muafiyeti (yalnız hukuki onay adımı):** destek oturumu (`organization?.destekOturumu`
  dolu) ve aktif bakım duyurusu (`tur = 'bakim'`); ikisinde adım 2 `<Outlet />` döner. Şifre yenileme
  adımında muafiyet yok (güvenlik; GoTrue `updateUser` bakım kilidinden etkilenmez).

### 3.1 Yaklaşım seçimi

| Seçenek | Artı | Eksi | Karar |
|---|---|---|---|
| Yönlendirmeli akış (`signInWithOAuth`) | Yeni bağımlılık yok; CSP değişmez; oturum bugünkü e-posta bağlantısı kanalıyla kurulur; hata adresle döner | Tam sayfa yönlendirme (iki geçiş); token hash'te (§5.7 temizliği) | **SEÇİLDİ** |
| Google gömülü düğme / One Tap (`signInWithIdToken`) | Sayfa yenilenmez; Google'ın resmi düğmesi | Giriş sayfasına üçüncü taraf betiği; `script-src`/`frame-src`/`connect-src` gevşetmesi; FedCM ve nonce; ek yüzey | Reddedildi |

## 4. Tasarım — kullanıcı akışları

### 4.1 Giriş `/login`

- Bayrak açıkken, rol kartları bloğunun ALTINDA, `<form>`'un ÜSTÜNDE (formun DIŞINDA): tam genişlik
  "Google ile devam et" düğmesi (`Button variant="secondary" type="button"`, solda
  `<img src="/google-g.svg" alt="" aria-hidden>`), altında ayırıcı: iki `Separator` (decorative)
  arasında düz `<span>` metin "veya e-postanızla giriş yapın" (etiket DEĞİL; `getByLabel('E-posta')`
  tek eşleşme kalır). Form ve diğer her şey değişmez.
- Düğme: (1) `secilenRol` varsa sessionStorage'a BEKLEYEN işaret yazar (`anaokulu.sosyal-giris-rol`,
  sekme ömürlü; gerçek işaret DEĞİL); (2) `signInWithGoogle(from ?? undefined)` → tarayıcı Google'a
  gider. Düğme basılınca `loading` olur; `pageshow` olayında `event.persisted` ise (Geri tuşuyla
  bfcache'ten dönüş) `loading` sıfırlanır. Dönüş sayfası başarıda bekleyen işareti gerçek işarete
  çevirir (`isaretleGirisRolKontrolu`), hatada siler — iptal edilen deneme bayat uyarı üretmez.
- "Beni hatırla" ve Turnstile Google yoluna uygulanmaz (e-posta yazılmıyor; bot engeli Google
  hesabının kendisidir; OAuth uçları için ayrı bir Auth hız sınırı belgelenmemiştir — §10 deneme
  istismarı riski).
- Dönüş: `/auth/callback?next=<from>` → §4.4 → `next` ya da `/`.

### 4.2 Kurucu kaydı `/register`

- Bayrak açıkken, başlık ve açıklamanın altında, ad-soyad alanının üstünde aynı düğme + ayırıcı
  ("veya e-postayla hesap açın"). `register.tsx` tek `<form>`tür: düğme `type="button"` ZORUNLU
  (aksi hâlde formun ilk submit düğmesi olur; Enter tuşu Google'a yönlendirir). Form değişmez.
- Google yolu `next` göndermez; dönüşte hedef `/`. Akış: `/` → `RequireAuth` → MFA kapısı →
  **hukuki onay kapısı** (yeni hesapta satır yok → `/auth/hukuki-onay`) → `/` → `RequireOrg`
  (üyelik yok) → `/no-organization` → "Okul kur" → `/onboarding`. E-postayla kayıt + doğrulama
  sonrası ilk girişle AYNI zincir; tek fark onay kapısı.
- Google'dan gelen ad: GoTrue Google sağlayıcısı `raw_user_meta_data`'ya `full_name` ve `name`
  yazar (belgede alan listesi yok; `full_name` takma alandır) → `handle_new_user`
  `coalesce(full_name, name, '')` olarak sertleştirilir (§5.2). Profil fotoğrafı bağlantısı yalnız
  auth meta verisinde kalır; `profiles.avatar_url`'e KOPYALANMAZ.

### 4.3 Davet kabulü `/invite/:token`

- Geçerli davet + oturumsuz dalın her iki alt dalında (kayıt formu ve `existingAccount`) formun /
  bağlantının üstünde düğme + ayırıcı ("veya e-postayla hesap oluşturun" / "veya şifrenizle giriş
  yapın"), formun DIŞINDA, `type="button"`. `next=/invite/<token>`.
- Dönüşte sayfa oturumlu dala düşer: e-posta eşleşiyorsa "Daveti kabul et" (`acceptInvite` →
  `accept_invitation`), eşleşmiyorsa "farklı hesap" metni + yeni cümle "Google ile girdiyseniz çıkış
  yapıp başka bir Google hesabı seçin" + "Çıkış yapıp giriş yap". `cikisVeGiris` artık
  `navigate('/login', { state: { from: '/invite/<token>' } })` yapar (davet bağlamı korunur;
  `select_account` ile Google hesap seçtirir). Google hesabının e-postası davetle (Gmail nokta/artı
  varyantları dahil) birebir eşleşmek zorundadır; eşleme kuralı gevşetilmez.
- Davetli Google ile hesap açarsa `handle_new_user` hukuki satır yazmaz → daveti kabul ettikten
  sonra panele giderken onay kapısı görünür (davet sayfası `RequireAuth` dışındadır).

### 4.4 Dönüş sayfası `/auth/callback`

- Rota: oturumdan bağımsız AuthLayout dalında, `/invite/:token` ile kardeş (`RedirectIfAuth` VE
  `RequireAuth` dışında). Tembel chunk.
- Mount'ta BİR KEZ okunur: `next` (sorgu, `guvenliFrom`), hata parametreleri (hash ve sorgu:
  `error`, `error_code`, `error_description`) ve bekleyen rol işareti.
- Durum makinesi (üç durum, belirsiz dal YOK): **bekliyor** = `useSession().status === 'loading'`
  (iskelet + `<h1>` "Google ile giriş" + "Girişiniz tamamlanıyor…") · **başarılı** =
  `'authenticated'` → bekleyen rol işareti gerçek işarete çevrilir → `<Navigate to={next ?? '/'}
  replace />` · **hata** = `'anonymous'` (adreste hata olsun olmasın; §2.3: `anonymous` kesin
  sonuçtur, token doğrulanamamış ya da hiç gelmemiştir): hash `history.replaceState` ile
  TEMİZLENİR (token adreste kalmasın), bekleyen rol işareti silinir, `EmptyState titleAs="h1"`
  "Giriş tamamlanamadı" + eşlenmiş açıklama + eylem. Eylem: `next` `/invite/` ile başlıyorsa
  "Davete dön" (o yola), değilse "Girişe dön" (`/login`).
- Hata eşlemesi (`AUTH_METIN.callback`), önce `error_code`, sonra `error`: `error_code =
  provider_email_needs_verification` → "Google hesabınızın e-postası doğrulanmamış"; `error =
  access_denied` → iptal/izin yok metni; diğer her şey (hata parametresi olmayan `anonymous`
  dahil) → genel metin. `error_description` alt dizgesine BAKILMAZ ve ekranda gösterilmez.
- Zaten oturumlu bir kullanıcı sayfayı doğrudan açarsa `next`e gider; oturumsuz biri doğrudan
  açarsa hata dalına düşer — ikisi de güvenli.

### 4.5 Giriş sonrası kapı — hukuki onay adımı ve sayfası

- **Kapı** `GirisSonrasiKapi` (`routes/giris-sonrasi-kapi.tsx`, tembel): `MfaChallengeGate`'in
  çocuğu, `/onboarding` ve `RequireOrg` ağacını sarar; `RequirePlatformAdmin` ağacı kapının DIŞINDA
  kalır. MFA kapısından SONRA olmasının nedeni G48/G53 dersidir: faktörlü hesap aal1'deyken
  `mfa_aal2_kapisi` SELECT'i 0 satıra düşürür, kapı yanlış yere yönlendirirdi. Adım 1 (şifre
  yenileme, §4.9) oturum nesnesinden eşzamanlı hesaplanır ve ÖNCE gelir; bu bölüm adım 2'dir.
- Girdiler (adım 2): (1) `useOrganization()` — `status` `ready` olana dek bekler; `organization?.destekOturumu`
  doluysa `<Outlet />` (destek oturumu muafiyeti, `RequireActiveSubscription` emsali; operatör kendi
  kimliğiyle girer, kendi onayı okul ağacının konusu değildir); (2) aktif duyurular
  (`platformDuyuruKeys.aktif('okul')` ile AYNI sorgu — şerit mount olunca önbellek paylaşılır):
  `tur === 'bakim'` olan satır varsa `<Outlet />` (bakım kilidinde onay yazılamaz; okuma açık
  kalmalı — G60b amacı); (3) onay sorgusu: `user_legal_acceptances` kendi satırları (`select
  metin_turu, surum`), anahtar `['user', userId, 'hukuki-onay']` (depo kalıbı `membershipKeys`;
  çıkışsız hesap değişiminde sızıntı yok; `dogrulama.tsx`'in `resetQueries(['user'])` sıfırlaması
  da kapsar). Eksik tür hesabı istemcide (`HUKUKI_METIN_SURUMLERI` tek kaynak).
- Durumlar: yükleniyor (herhangi bir sorgu beklemede ve veri yok) → `FullPageLoading`; onay sorgusu
  hatalı VE veri yok → tam sayfa `EmptyState titleAs="h1"` "Onay durumu okunamadı" + "Tekrar dene"
  (fail-closed; `RequireOrg` üyelik hatasıyla aynı kalıp; arka plan yenilemesi hata verip eski veri
  duruyorsa ekran değişmez); duyuru sorgusu hatalı → bakım yok sayılır (fail-closed yönde); eksik →
  `<Navigate to="/auth/hukuki-onay" state={{ from: tamYol(location) }} />`; tam → `<Outlet />`.
- **Sayfa** `/auth/hukuki-onay` (`routes/auth/hukuki-onay.tsx`, tembel): `RequireAuth` →
  `MfaChallengeGate` → AuthLayout dalında (`MfaChallengeGate`'in İÇİNDE, `GirisSonrasiKapi`'nin
  DIŞINDA — aal1 faktörlü oturum önce `/auth/dogrulama`'ya gider, döngü yok). `<h1>` "Güncel
  metinleri onaylayın", açıklama, iki metnin güncel sürümü, `HukukOnayKutulari` (mevcut bileşen,
  "Oku" modalı dahil), "Devam et" (primary) ve "Çıkış yap" (secondary → `signOut` → `/login`). Form
  şeması `@shared/auth` `legalAcceptSchema` (iki `onayZorunlu`). `from` `guvenliFrom`'dan geçer.
- Gönderim: `hukukiOnayVer()` → RPC `hukuki_onay_ver` (`p_aydinlatma_surum`, `p_kosullar_surum`;
  §5.2) → başarıda **`await queryClient.resetQueries({ queryKey: ['user', userId, 'hukuki-onay'] })`**
  (G48 dersi: `invalidateQueries` pasif sorguyu yenilemez, kapı bayat veriyle geri sektirirdi) →
  `navigate(from ?? '/', { replace: true })`. Hata `FormHata` ile kalıcı; `destek_oturumu_yasak` /
  `salt_okuma` / `bakim_modu` → `ortakHataMetni`.
- Mevcut kullanıcıya etkisi (K-G108-3): yayından sonraki ilk girişte HER okul kullanıcısı bu ekranı
  bir kez görür; onay iki satır yazar (`kanal='oturum'`), ikinci girişte görünmez. Kabul edilen
  kenar: bayraklı platform hesabı `/login`'den okul üyesi olarak girerse okul kullanıcısı gibi bir
  kez görür.

### 4.6 Okul yok sayfası ve e-posta doğrulama ipuçları

- `/no-organization`: açıklamanın altına (EmptyState `description` dışında, eylem bloğunun üstünde)
  oturumdaki e-posta ("Oturum açık hesap: …") ve davet ipucu ("Bir okulun velisi ya da personeliyseniz
  okulun size gönderdiği davet bağlantısını kullanın; davet bu e-posta adresine gönderilmiş
  olmalı."). `useSession` eklenir; mevcut testler mock'la güncellenir.
- `/verify-email`: açıklamanın altına bir cümle: e-posta gelmiyorsa bu adres daha önce Google ile
  kullanılmış olabilir, giriş sayfasında "Google ile devam et"i deneyin (canlıda `Confirm email`
  AÇIK; GoTrue mevcut hesapta sessiz yanıt döner — §8.3 ⚠).

### 4.7 Herkese açık hukuki sayfalar ve altbilgi

- Rotalar: `/hukuki/aydinlatma` ve `/hukuki/kosullar` — kök düzeyde, guard'sız (`/kura/:kod`
  emsali), tek tembel bileşen `routes/hukuki/metin.tsx` (`tur` prop'u iki rotadan).
- Görünüm: `bg-natural-surface` tam sayfa; üstte `Logo` + `URUN_ADI` + `PublicTemaDugmesi`
  (`/on-kayit` üst bloğu kalıbı); `main` kartı `max-w-2xl`; `<h1>` metnin başlığı (ham `<h1>`,
  `h1-parite-guard` istisna listesine girer); sürüm satırı; `PlatformMetinGovdesi` (işletmeci bloğu +
  gövde); altta "Diğer metin" bağlantısı ve "Girişe dön".
- Altbilgi (`HukukAltbilgi`, tüm auth ekranları): iki modal düğmesi `Link` olur →
  `/hukuki/aydinlatma`, `/hukuki/kosullar` (Google markalama ana sayfada gizlilik politikası
  bağlantısı ister; `/` oturumsuzken `/login`'e düşer, altbilgi oradadır). Bağlantılar YENİ SEKMEDE
  açılır (`target="_blank" rel="noopener noreferrer"`) — altbilgi `/register`, `/invite/:token`,
  `/reset-password` formlarının altında da durur, yarım form kaybolmasın (Koşu D bulgusu 6, Fable
  kararı). Destek `mailto` kalır. Lazy modal importu altbilgiden kalkar. Form içi "Oku"
  (`HukukOnayKutulari`) modalı KORUR. Açık sayfada gövde tam akışlıdır (modalın 60vh iç kaydırma kutusu
  yalnız modalda; `PlatformMetinGovdesi` `govdeSinifi` prop'u — Koşu D bulgusu 8).
- Açık sayfa adresleri Google rıza ekranına yazılır (§8).

### 4.8 Hesabım — "Giriş yöntemi" bölümü (K-G108-6)

- `routes/settings/hesabim/profil.tsx`: "Kişisel bilgiler" kartından SONRA, "İki aşamalı doğrulama"
  bölümünden ÖNCE yeni `Card id="ayar-giris-yontemi"` (bölüm listesine girer). Bileşen
  `features/auth/components/giris-yontemi-bolumu.tsx`; metinler `SETTINGS_METIN.girisYontemi`
  (settings chunk'ı; giriş paketine girmez). Veli dahil tüm roller görür.
- İçerik: "Bağlı yöntemler" satırı — `session.user.identities` içinden `email` → "E-posta ve şifre",
  `google` → "Google" (liste yoksa satır gizlenir); altında form: yeni şifre + tekrar
  (`@shared/auth` `resetPasswordSchema`, `SifreAlani`), düğme `email` kimliği yoksa "Şifre belirle",
  varsa "Şifreyi değiştir" → mevcut `updatePassword` → `toast.success` "Şifreniz güncellendi";
  hata `FormHata` (`mapAuthError`). Google ile açılmış hesapta `updateUser({ password })` e-posta
  kimliğini EKLER (Supabase kimlik bağlama belgesi); e-posta gerekmez. MFA'lı hesapta GoTrue aal2
  ister; sayfa MFA kapısının içindedir. Kimlik ÇIKARMA yok (`enable_manual_linking` kapalı).

### 4.9 Giriş sonrası kapı — şifre yenileme adımı ve sayfası (K-G108-7)

- **Amaç:** daha önce şifreyle açılmış bir hesaba (örneğin sızan davet bağlantısıyla açılmış hesaba)
  ilk kez Google bağlandığında, hesabın gerçek sahibi zorunlu olarak yeni bir şifre belirler ve diğer
  cihazlardaki oturumlar kapanır; eski şifreyi tutan kişinin erişimi düşer.
- **Koşul** — saf işlev `sifreYenilemeGerekli(user)` (`features/auth/sifre-yenileme.ts`, vitest'li):
  `identities` içinde `provider === 'google'` kimliği VAR, `provider === 'email'` kimliği VAR,
  `email.created_at < google.created_at` VE `user.user_metadata.google_sifre_yenilendi !==
  google.identity_id` → gerekli. Yalnız Google (e-posta kimliği yok) → gerekli değil; e-posta kimliği
  Google'dan SONRA eklendiyse (§4.8 ile şifre belirleme) → gerekli değil; `identities` yoksa →
  gerekli değil (bilgi yok). Girdi `useSession().session.user` — Google dönüşünde sunucudan taze
  gelir; `updateUser` sonrası `USER_UPDATED` olayıyla yenilenir.
- **Kapı adım 1:** gerekli → `<Navigate to="/auth/sifre-yenile" state={{ from: tamYol(location) }}
  />`; muafiyet yok (destek oturumu / bakım dahil). Değilse adım 2 (§4.5).
- **Sayfa** `/auth/sifre-yenile` (`routes/auth/sifre-yenile.tsx`, tembel; `MfaChallengeGate` →
  AuthLayout dalında, `/auth/hukuki-onay` ile kardeş): `<h1>` "Yeni şifre belirleyin"; açıklama
  "Hesabınız Google ile ilk kez bağlandı. Bu hesapta daha önce belirlenmiş bir şifre var. Şifreyi
  siz belirlemediyseniz başkası hesabınıza girebilir; güvenlik için şimdi yeni bir şifre belirleyin.
  Diğer cihazlardaki oturumlar kapatılacak."; form `resetPasswordSchema` (`SifreAlani` ×2); "Yeni
  şifreyi kaydet" (primary) ve "Çıkış yap" (secondary → `signOut` → `/login`). `from`
  `guvenliFrom`'dan geçer.
- **Gönderim:** `yeniSifreBelirle(password, googleKimlikId)` (`features/auth/api.ts`) →
  `supabase.auth.updateUser({ password, data: { google_sifre_yenilendi: googleKimlikId } })` (TEK
  çağrı: işaret şifreyle birlikte yazılır, ayrı yazılamaz) → `supabase.auth.signOut({ scope:
  'others' })` (diğer cihaz/sekme oturumları düşer; hata `FormHata`) → `USER_UPDATED` ile kapı adım 1
  geçer → `navigate(from ?? '/', { replace: true })`.
- **Etki:** yayından sonra şifreli hesabına ilk kez Google bağlayan HER kullanıcı bir kez yeni şifre
  belirler (yeni Google hesapları ve Hesabım'dan sonradan şifre belirleyenler etkilenmez). Duman #15.
- **Sınır (§5.7):** işaret `user_metadata`'dadır ve hesabın her oturumu yazabilir; aktif şifreli
  oturumu olan bir saldırgan, bağlama anı ile yenileme arasında işareti yazıp kapıyı bastırabilir
  (saniyeler penceresi). Kapı en iyi çaba sertleştirmesidir; yapısal çözüm davet kayıt yolunda
  e-posta doğrulamasıdır (U3 sonrası, §9).

## 5. Tasarım — teknik

### 5.1 İstemci dosyaları

Yeni:

| Dosya | İçerik |
|---|---|
| `apps/web/public/google-g.svg` | Resmi dört renkli Google "G" işareti; `src/` dışında (design-guard hex kuralı) |
| `apps/web/src/features/auth/components/sosyal-giris.tsx` | `GoogleIleDevamDugmesi({ next?, secilenRol?, ayiriciMetni })` — bayrak yoksa `null`; `Button secondary type="button"` + logo + metin; tıklamada bekleyen rol işareti + `signInWithGoogle(next)`; `pageshow` persisted → loading sıfırla; altında `VeyaAyirici` (`Separator` ×2 + `<span>`) |
| `apps/web/src/features/auth/sosyal-giris-isareti.ts` | Bekleyen rol işareti yaz/oku/sil (`anaokulu.sosyal-giris-rol`, sessionStorage, try/catch) |
| `apps/web/src/routes/auth/callback.tsx` | §4.4 |
| `apps/web/src/routes/giris-sonrasi-kapi.tsx` | `GirisSonrasiKapi` — adım 1 §4.9, adım 2 §4.5 (`mfa-gate.tsx` kalıbı) |
| `apps/web/src/features/auth/sifre-yenileme.ts` | Saf işlev `sifreYenilemeGerekli(user)` + `googleKimlikId(user)` (§4.9) |
| `apps/web/src/routes/auth/sifre-yenile.tsx` | §4.9 sayfa |
| `apps/web/src/routes/auth/hukuki-onay.tsx` | §4.5 sayfa |
| `apps/web/src/features/auth/components/giris-yontemi-bolumu.tsx` | §4.8 "Giriş yöntemi" kartı |
| `apps/web/src/features/legal/api.ts` | `hukukiOnayDurumuQueryOptions(userId)` (select; eksik türleri döndürür) · `hukukiOnayVer()` (rpc `hukuki_onay_ver` `{ p_aydinlatma_surum, p_kosullar_surum }`; hata kodunu `Error(kod)` olarak fırlatır) |
| `apps/web/src/features/legal/components/platform-metin-govdesi.tsx` | İşletmeci bloğu + gövde `<p>` (aynı sarmalayıcı; SÜRÜM SATIRI YOK — modal `DialogDescription`'da, sayfa üst satırda) — `metinler.ts`'in TEK statik importçusu |
| `apps/web/src/routes/hukuki/metin.tsx` | §4.7 |

Değişen: `features/auth/api.ts` (+`signInWithGoogle(next?: string): Promise<void>` — `redirectTo =
${window.location.origin}/auth/callback` + `next` varsa `?next=` `encodeURIComponent`,
`queryParams: { prompt: 'select_account' }`; `error` fırlatılır · +`yeniSifreBelirle(password,
googleKimlikId)` = `updateUser({ password, data: { google_sifre_yenilendi } })` ·
+`digerOturumlariKapat()` = `signOut({ scope: 'others' })`) · `routes/settings/hesabim/profil.tsx`
(+"Giriş yöntemi" kartı, bölüm listesi) · `features/settings/messages.ts` (+`girisYontemi`) ·
`features/auth/messages.ts`
(+`sosyal`, `callback`, `noOrganization.oturumEposta`/`davetIpucu`, `verifyEmail.googleIpucu`,
`invite.googleFarkliHesap`) · `features/legal/messages.ts` (+`onaySayfasi`, `kapi`, `sayfa`,
`altbilgi` bağlantı metinleri) · `features/legal/surumler.ts` (`v0.3-2026-10`) ·
`features/legal/metinler.ts` (§5.4) · `features/legal/components/platform-metin-modal.tsx` (gövdeyi
ortak bileşenden alır) · `features/legal/components/hukuk-altbilgi.tsx` (bağlantılar) ·
`routes/auth/login.tsx`, `register.tsx`, `invite.tsx`, `no-organization.tsx`, `verify-email.tsx` ·
`routes/router.tsx` (§5.5) · `packages/shared/src/auth.ts` (+`legalAcceptSchema`) ·
`apps/web/src/lib/sentry.ts` (§5.7) · `apps/web/.env.example` (`VITE_GOOGLE_GIRIS` + yerel Google
notu) · `.github/workflows/saas-deploy.yml` (`VITE_GOOGLE_GIRIS: ${{ vars.VITE_GOOGLE_GIRIS }}`) ·
`.github/workflows/saas-e2e.yml` (`.env`'e `VITE_GOOGLE_GIRIS=1`) · `supabase/config.toml` ·
`supabase/seed.sql` (dört demo hesabın meta verisi) · `apps/web/e2e/helpers/kurulum.ts`
(`yeniOkulKur` signup `data`sı).

Kurallar: tüm görünür metin `AUTH_METIN` / `LEGAL_METIN` üzerinden; ham `<button>`/`<input>` yok;
token dışı renk yok; yeni rota ve kapı `lazy()`; yoruma satır numarası yazılmaz (G107).

### 5.2 Migration ve RPC

Dosya `supabase/migrations/20261013100000_g108_hukuki_onay_oturum.sql` (damga `20261006110000`'den
büyük). Baştaki geri alma yorumu SIRAYLA: `drop function public.hukuki_onay_ver(text, text)`;
`delete from public.user_legal_acceptances where kanal = 'oturum'` (veri kaybı: oturum kanalı
onayları); `handle_new_user` G61 gövdesi; eski CHECK. İçerik:

1. `alter table public.user_legal_acceptances drop constraint user_legal_acceptances_kanal_check,
   add constraint user_legal_acceptances_kanal_check check (kanal in ('register','invite','oturum'))`.
2. İşlev (tek regex kaynağı tablo CHECK'idir; kopya regex YOK):

```sql
create function public.hukuki_onay_ver(p_aydinlatma_surum text, p_kosullar_surum text)
returns void
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception 'yetkisiz'; end if;
  -- G57 C2 emsali (K5 asimetrisi): mfa_aal2_kapisi bu DEFINER islevi kapsamaz;
  -- faktorlu hesap aal1'de yazamaz, faktorsuz hesap muaftir.
  if not (coalesce((select auth.jwt() ->> 'aal'), 'aal1') = 'aal2'
          or not (select public.mfa_dogrulanmis_faktor_var())) then
    raise exception 'yetkisiz';
  end if;
  if p_aydinlatma_surum is null or p_kosullar_surum is null then raise exception 'gecersiz_surum'; end if;
  if (select count(*) from public.user_legal_acceptances where user_id = v_uid) >= 20 then
    raise exception 'limit_asildi';
  end if;
  begin
    insert into public.user_legal_acceptances (user_id, metin_turu, surum, kanal)
    values (v_uid, 'platform_aydinlatma', p_aydinlatma_surum, 'oturum'),
           (v_uid, 'kullanim_kosullari', p_kosullar_surum, 'oturum')
    on conflict on constraint user_legal_acceptances_tekil do nothing;
  exception when check_violation then
    raise exception 'gecersiz_surum';
  end;
end; $$;
comment on function public.hukuki_onay_ver(text, text) is 'G108 — giris sonrasi hukuki onay kapisi: hesap sahibi guncel platform metin surumlerini onaylar (kanal=oturum). Hesap duzeyi; organizasyon ve abonelikten bagimsiz (139 I grubu istisnasi). Surum istemci beyanidir; bicim tablo CHECK i, tavan 20 satir.';
revoke all on function public.hukuki_onay_ver(text, text) from public, anon, authenticated;
grant execute on function public.hukuki_onay_ver(text, text) to authenticated;
```

3. `handle_new_user` sertleştirmesi: `coalesce(new.raw_user_meta_data->>'full_name',
   new.raw_user_meta_data->>'name', '')` (geri kalan gövde G61 ile birebir) + üçlü revoke.

Notlar: STRICT değil (null → `gecersiz_surum`). Sürüm istemci beyanıdır (G61 K2); tavan 20 satır
(`limit_asildi`, istemcide eşlenmiş kod) sınırsız büyümeyi keser; henüz yayımlanmamış bir sürümü
önceden "onaylamak" biçimsel olarak mümkündür — kalan risk §10 (zaman damgası ele verir; alternatif
"sunucuda sürüm kayıt defteri" her metin değişikliğinde migration ister, bu işte seçilmedi).
`on conflict … do nothing` kapıyı idempotent yapar. ACL: üçlü revoke `service_role`'ü kapsamaz (G40;
işlev yalnız-DEFINER-içi yardımcı değildir) → gerçek ACL `{postgres, authenticated, service_role}`;
ölçülen öz PUBLIC 0 / anon yok / authenticated var (Koşu A). `destek_yazma_bekci`: tablo kara listede
DEĞİLDİR → salt-okuma destek oturumunda `salt_okuma`, yazma onaylı oturumda geçer (operatör kendi
hesabı için); kapı destek oturumunda zaten devreye girmez. Bakım duyurusunda `bakim_modu` → kapı
muaf. `admin_*` olmadığı için G91 bloğu yok; aal2 bloğu G57 emsalidir. G105 (b): okul verisi yazmaz,
üyelik ve abonelikten bağımsız → `139` I grubu istisna listesine girer (§6.2).

### 5.3 Yapılandırma

- `supabase/config.toml` — `apple` bloğunun altına:

```toml
# G108 — Google ile giriş. Yerel yığın varsayılan KAPALI. Tam akışı yerelde denemek için:
# Google Cloud'da 127.0.0.1:54321/auth/v1/callback dönüş adresli bir istemci, enabled = true,
# iki env değişkeni ve additional_redirect_urls'e geliştirme origin'i (http://localhost:5173/**).
# Barındırılan projelerde sağlayıcı PANELDEN açılır (deploy config push yapmaz — 🔒, §8.3).
[auth.external.google]
enabled = false
client_id = "env(SUPABASE_AUTH_EXTERNAL_GOOGLE_CLIENT_ID)"
secret = "env(SUPABASE_AUTH_EXTERNAL_GOOGLE_SECRET)"
redirect_uri = ""
url = ""
skip_nonce_check = false
email_optional = false
```

  `[auth] additional_redirect_urls` yerelde `["https://127.0.0.1:3000", "http://localhost:5173/**",
  "http://localhost:4173/**"]` olur (Vite dev + preview; GoTrue glob destekler). Plan `npx -y
  supabase@2.116.0 start` ile `client_id = env(...)` tanımsızken başlangıcı ölçer.
- `apps/web/.env.example`: `# VITE_GOOGLE_GIRIS=1` (açıklama: düğmeyi gösterir; sağlayıcı panelde
  açılmadan AÇILMAZ) + yerel Google notu.
- `.github/workflows/saas-deploy.yml` build env: `VITE_GOOGLE_GIRIS: ${{ vars.VITE_GOOGLE_GIRIS }}`
  (🔒 kullanıcı panel adımından SONRA repo Variable'ı `1` yapar; boşsa düğme canlıda görünmez).
  `saas-e2e.yml`: `.env`'e `VITE_GOOGLE_GIRIS=1` satırı (e2e düğme varlığını ölçer, tıklamaz).
- Supabase panelleri (dev + prod): Authentication → Providers → Google, 🔒.

### 5.4 Metin ve sürüm

- `platform_aydinlatma` → `v0.3-2026-10`. "İŞLENEN VERİLER" bölümünden sonra yeni bölüm (hukukçu
  U1 kapısı için taslak, `legal/README.md`'ye G108 notu):

> GOOGLE İLE GİRİŞ
>
> Hesabınızı Google hesabınızla açmayı ya da Google ile giriş yapmayı seçerseniz, Google'dan adınız,
> e-posta adresiniz, Google hesap tanımlayıcınız ve varsa profil fotoğrafınızın bağlantısı alınır;
> Google şifreniz platforma iletilmez ve bu yolla açılan hesapta platforma ait bir şifre özeti
> tutulmaz. Giriş sırasında Google'ın verdiği geçici erişim anahtarı yalnızca kullandığınız
> tarayıcıda, oturum bilgisiyle birlikte saklanır. Bu seçenek isteğe bağlıdır; e-posta ve şifreyle
> giriş her zaman kullanılabilir. Google, giriş sırasında kendi gizlilik politikasına göre ayrı bir
> veri sorumlusu olarak hareket eder ve platforma hangi tarihte giriş yapıldığı bilgisini kendi
> kayıtlarında tutabilir; bu, yurt dışına aktarım sayılabilir.

- `kullanim_kosullari` `v0.3-2026-10` DEĞİŞMEZ.
- Arayüz metinleri (Türkçe, sade; Sonnet kartında birebir yazılır): "Google ile devam et" ·
  "veya e-postanızla giriş yapın" / "veya e-postayla hesap açın" / "veya e-postayla hesap oluşturun" /
  "veya şifrenizle giriş yapın" · "Google ile giriş" · "Girişiniz tamamlanıyor…" · "Giriş
  tamamlanamadı" · "Google girişini iptal ettiniz ya da izin vermediniz. Yeniden deneyebilir ya da
  e-postanızla giriş yapabilirsiniz." · "Google hesabınızın e-posta adresi doğrulanmamış. Google
  hesabınızda doğrulanmış bir e-posta adresi olmalı." · "Google ile giriş tamamlanamadı. Lütfen
  tekrar deneyin ya da e-postanızla giriş yapın." · "Girişe dön" · "Davete dön" · "Google ile
  girdiyseniz çıkış yapıp başka bir Google hesabı seçin." · "Güncel metinleri onaylayın" · "Devam
  etmeden önce Platform Aydınlatma Metni'ni okumanız ve Kullanım Koşulları'nı kabul etmeniz
  gerekiyor. Metinler güncellendiğinde bu ekran bir kez daha görünür." · "Devam et" · "Çıkış yap" ·
  "Onay durumu okunamadı" · "Tekrar dene" · "Oturum açık hesap: …" · davet ipucu (§4.6) · Google
  ipucu (§4.6) · "Diğer metin" · "Giriş yöntemi" · "Bağlı yöntemler" · "E-posta ve şifre" · "Google" ·
  "Şifre belirle" / "Şifreyi değiştir" · "Şifreniz güncellendi" · "Yeni şifre belirleyin" · §4.9
  açıklaması · "Yeni şifreyi kaydet".

### 5.5 Rota ağacı

```
RedirectIfAuth → /login · /register · /forgot-password                     (değişmez)
AuthLayout (oturumdan bağımsız) → /reset-password · /verify-email · /invite/:token
                                   · /admin/login · /auth/callback (YENİ)
RequireAuth
 ├ AuthLayout → /no-organization · /organization-suspended · /subscription-expired
 │              · /auth/dogrulama                                           (değişmez)
 └ MfaChallengeGate
    ├ AuthLayout → /auth/sifre-yenile · /auth/hukuki-onay (YENİ; MFA'nın İÇİNDE, kapının DIŞINDA)
    ├ GirisSonrasiKapi (YENİ; adım 1 şifre yenileme → adım 2 hukuki onay)
    │  ├ /onboarding
    │  └ RequireOrg → … (değişmez)
    └ RequirePlatformAdmin → /admin … (kapının DIŞINDA)
Kök → /kura/:kod … · /hukuki/aydinlatma (YENİ) · /hukuki/kosullar (YENİ) · 404
```

Kaynak bekçisi `tests/routes/router-giris-sonrasi-kapi-guard.test.ts` bu yerleşimi dosya sırasıyla kilitler
(§6.1).

### 5.6 Hata eşlemesi

- Dönüş sayfası: §4.4 (önce `error_code`, sonra `error`; ham açıklama gösterilmez).
- `signInWithGoogle` yalnız gerçek istisnada (tarayıcı dışı / kütüphane hatası) `FormHata`;
  implicit modda kütüphane hata DÖNDÜRMEZ.
- Onay sayfası: `gecersiz_surum` / `yetkisiz` / `limit_asildi` → genel hata metni; `destek_oturumu_yasak`
  / `salt_okuma` / `bakim_modu` → `ortakHataMetni`; ağ hatası da genel metne düşer — `hukukiOnayVer` RPC
  hatasını `Error(message)` olarak fırlatır, `mapAuthError` yalnız auth-js `AuthRetryableFetchError`'ı
  bağlantı metnine çevirir (Koşu D bulgusu 5; Fable kararı: davranış değişmez, genel metin "tekrar
  deneyin" der).

### 5.7 Güvenlik

- Açık yönlendirme yok: `next` yalnız `guvenliFrom`'dan geçen uygulama-içi yol; `redirectTo`
  Supabase izin listesiyle (`/**`) sınırlı.
- CSRF/state: GoTrue sağlayıcı turunda `state` üretir ve doğrular; istemci dokunmaz.
- **Token hash'te (implicit bedeli):** başarıda kütüphane hash'i temizler; hatada temizlemez →
  dönüş sayfası hata dalında `history.replaceState` ile temizler. Sentry: `beforeSend`
  `event.request.url` ve `event.breadcrumbs[].data` URL alanlarından `#` sonrası silinir;
  `beforeBreadcrumb` kesmesi `?` VEYA `#` işaretinin ilkine kadar olur; `tests/lib/sentry.test.ts`
  fragment iddiası ekler. `provider_token` (Google erişim anahtarı) oturumla birlikte localStorage'da
  durur (§5.4 metni bunu söyler). Hash temizliğinin ürettiği geçmiş kaydı (Geri tuşu → token'lı
  adres → yeniden oturum → hedef) zararsızdır; 375 px görsel turunda denenir.
- Ön hesap ele geçirme: doğrulanmamış şifreli hesap + aynı e-postalı Google girişi → GoTrue
  doğrulanmamış kimliği düşürür (🔒 duman #6). **Doğrulanmış şifreli hesap (K-G108-7):** davetin
  `register` yolu token sahipliğini e-posta kanıtı sayıp `email_confirm: true` hesap açar; sızan
  bağlantıyla açılmış hesaba gerçek sahibin Google girişi sessizce bağlanır. Önlem §4.9: ilk
  bağlamada zorunlu yeni şifre + `signOut({ scope: 'others' })` → eski şifre ve açık oturumlar
  düşer. Sınır: işaret `user_metadata`'da; aktif şifreli oturumlu saldırgan bağlama anında yarışıp
  işareti yazabilir (saniyeler). Yapısal çözüm davet kayıt yolunda e-posta doğrulaması (U3 sonrası,
  §9). Bugün de "davet kullanılmış" uyarısıyla fark edilir; okul üyeyi askıya alabilir.
- Şifre belirleme / değiştirme (§4.8) ve yenileme (§4.9) `updateUser` ile; `secure_password_change =
  false` (yeniden kimlik doğrulama yok); MFA'lı hesapta GoTrue aal2 ister, iki yüzey de MFA kapısının
  içindedir.
- Platform hesabı: `/admin/login`'de düğme yok; bayraklı hesap `/login`'den Google ile girse de
  `RequirePlatformAdmin` + DB STRICT aal2 + EF kapıları aynen (G91).
- MFA'lı hesap Google ile girince aal1 → `MfaChallengeGate` → `/auth/dogrulama` → aal2 → onay
  kapısı → hedef. RPC aal2 bloğu bu sırayı sunucuda da zorlar (§5.2).
- Turnstile atlanır (bilinçli, §4.1); bot koruması Google hesabının kendisidir; OAuth uçlarında
  GoTrue hız sınırı belgelenmemiştir (§10 deneme istismarı). `enable_manual_linking` kapalı kalır.
- Yanlış Google hesabıyla yapılan deneme üyeliksiz kalıcı hesap açar; silme yolu yok (§10).

## 6. Testler ve kapılar

### 6.1 vitest (apps/web)

| Dosya | Ölçüm |
|---|---|
| `tests/features/auth-api-google.test.ts` (yeni) | `signInWithGoogle()` `signInWithOAuth`'u `provider:'google'`, `redirectTo` origin + `/auth/callback`, `queryParams.prompt = 'select_account'` ile çağırır; `next` verilince `?next=` kodlanmış; istisna fırlatılır |
| `tests/features/legal-api.test.ts` (yeni) | `hukukiOnayVer` rpc'yi `hukuki_onay_ver` + `{ p_aydinlatma_surum, p_kosullar_surum }` güncel sürümlerle çağırır; hata `Error(kod)`; `hukukiOnayDurumuQueryOptions` eksik türleri doğru hesaplar (tam / biri eksik / boş) |
| `tests/routes/callback.test.tsx` (yeni) | `loading` → iskelet + h1; `authenticated` + `next=/children` → Navigate `/children`; `next=//kotu` → `/`; `anonymous` + `#error=access_denied` → iptal metni + "Girişe dön"; `#error_code=provider_email_needs_verification` → e-posta metni; `anonymous` + `#access_token=…` (hata parametresi yok) → genel hata + hash temizlendi; `next=/invite/x` hata dalı → "Davete dön"; başarıda bekleyen rol işareti gerçek işarete çevrilir, hatada silinir |
| `tests/routes/login.test.tsx`, `register.test.tsx`, `invite.test.tsx` (ek) | bayrak yokken düğme YOK; bayrak varken görünür; tıklama `signInWithGoogle`'ı doğru `next` ile çağırır ve bekleyen rol işaretini yazar; `register`'da ad alanında Enter `signUpOwner`'ı tetikler, `signInWithGoogle`'ı ÇAĞIRMAZ; davet `existingAccount` dalında düğme var; `cikisVeGiris` `state.from` taşır; `getByLabelText('E-posta')` tek eşleşme; `admin-login.test.tsx` negatif: düğme YOK |
| `tests/features/sifre-yenileme.test.ts` (yeni) | `sifreYenilemeGerekli`: google + önceki email → true; yalnız google → false; email Google'dan sonra → false; işaret eşit → false; `identities` yok → false; `googleKimlikId` doğru kimliği döndürür |
| `tests/routes/giris-sonrasi-kapi.test.tsx` (yeni) | **adım 1:** şifre yenileme gerekli → `/auth/sifre-yenile` + `state.from` (destek oturumunda ve bakımda da); **adım 2:** satırlar tam → Outlet; bir sürüm eksik → `/auth/hukuki-onay` + `state.from`; destek oturumu (`destekOturumu` dolu) → Outlet; aktif `bakim` duyurusu → Outlet; onay sorgusu hatası + veri yok → "Onay durumu okunamadı" + "Tekrar dene"; yükleniyor → FullPageLoading; **onay sonrası reset → yeniden mount → yönlendirmez**; adım 1 gerekliyken adım 2 sorgusu beklenmez |
| `tests/routes/sifre-yenile.test.tsx` (yeni) | şema (eşleşmeyen şifre, kısa şifre) hataları; başarıda `yeniSifreBelirle(sifre, googleKimlikId)` sonra `digerOturumlariKapat()` sırayla, ardından `from`'a navigate; `updateUser` hatası → FormHata, `signOut others` çağrılmaz; "Çıkış yap" → signOut + `/login` |
| `tests/routes/hukuki-onay.test.tsx` (yeni) | kutular işaretsiz → şema hatası; işaretli → `hukukiOnayVer`; başarıda `resetQueries(['user', uid, 'hukuki-onay'])` ÇAĞRILIR ve `from`'a (guvenliFrom) navigate; hata → FormHata; "Çıkış yap" → signOut + `/login` |
| `tests/routes/settings-profile.test.tsx` (güncelle) | "Giriş yöntemi" kartı bölüm listesinde; `email` + `google` kimlikleri listelenir; email kimliği yokken "Şifre belirle", varken "Şifreyi değiştir"; gönderim `updatePassword` + toast; hata FormHata |
| `tests/routes/hukuki-metin.test.tsx` (yeni) | iki rota: tam bir h1, sürüm satırı, işletmeci bloğu, gövde, diğer metin bağlantısı |
| `tests/routes/router-giris-sonrasi-kapi-guard.test.ts` (yeni) | router.tsx kaynağı: `GirisSonrasiKapi` lazy; `MfaChallengeGate`'ten SONRA ve `RequireOrg`'dan ÖNCE; `RequirePlatformAdmin` kapı bloğunun DIŞINDA; `/auth/sifre-yenile` ve `/auth/hukuki-onay` MFA bloğunun içinde ve kapı bloğunun dışında; `/auth/callback` `RedirectIfAuth`/`RequireAuth` dışında; `/hukuki/*` kökte (dosya sırası kanıtı, `router-admin-login-guard` kalıbı) |
| `tests/routes/no-organization.test.tsx`, `verify-email.test.tsx`, `auth-h1-sozlesmesi.test.tsx` (güncelle) | `useSession` mock'u; e-posta satırı + davet ipucu; Google ipucu; +4 render noktası → 20 |
| `tests/features/legal-altbilgi.test.tsx` (güncelle) | iki `Link` (`/hukuki/aydinlatma`, `/hukuki/kosullar`) + Destek mailto; modal iddiaları kalkar |
| `tests/features/legal-modal.test.tsx`, `tests/routes/register.test.tsx` "Oku" | KORUNUR (sürüm satırı modalda tek) |
| `tests/legal-lazy-guard.test.ts` (güncelle) | `metinler.ts` statik importu YALNIZ `platform-metin-govdesi.tsx`; modal ve `routes/hukuki/metin.tsx` gövdeyi import eder, `metinler`i DOĞRUDAN etmez; `router.tsx` `hukuki/metin`i yalnız `lazy()` ile; altbilgi `features/legal`'i login/auth-layout entry'sine statik sızdırmaz |
| `tests/legal-sql-paritesi.test.ts` (güncelle) | + `supabase/seed.sql`'deki `legal_*` sürüm literalleri ve `e2e/helpers/kurulum.ts`'nin `surumler` importu `HUKUKI_METIN_SURUMLERI` ile aynı |
| `tests/h1-parite-guard.test.ts` (güncelle) | `/src/routes/hukuki/metin.tsx` istisna (kendi kabuğu, `kura.tsx` emsali) |
| `tests/lib/sentry.test.ts` (güncelle) | `request.url` ve breadcrumb URL'lerinde `#` sonrası silinir; `?` kesmesi korunur |
| `tests/design-guard.test.ts`, `satir-atif-bekcisi.test.ts`, `https-guard.test.ts`, `firebase-guard.test.ts`, `appshell-lazy-guard.test.ts` | değişmeden yeşil (zincir yorumu beş guard) |

### 6.2 pgTAP

- Yeni `supabase/tests/database/140_g108_hukuki_onay_oturum.sql`: CHECK `oturum`u kabul eder, `x`i
  reddeder (bu CHECK'in ilk negatif testi); `hukuki_onay_ver` DEFINER + `search_path=public`;
  PUBLIC/anon EXECUTE yok, authenticated var; oturumlu (faktörsüz, aal1) çağrı iki satır yazar
  (`kanal='oturum'`, `accepted_at` sunucu zamanı); ikinci çağrı 0 yeni satır, hata yok; bozuk sürüm →
  `gecersiz_surum` (check_violation çevirisi); null → `gecersiz_surum`; kimliksiz → `yetkisiz`;
  faktörlü + aal1 → `yetkisiz`, faktörlü + aal2 → yazar (65/66 TOTP fikstürü); başka kullanıcının
  satırını yazamaz; `register` kanallı mevcut satırla aynı sürüm → çakışma yok; yeni sürüm →
  ek satır (tarihçe); 20 satırda `limit_asildi`; salt-okuma destek oturumunda `salt_okuma` (90 D5
  kalıbı), yazma onaylı oturumda geçer; `handle_new_user` `name` yedeği (`full_name` yok, `name` var
  → profil adı `name`).
- `139_g105_abonelik_suresi.sql`: I grubu listesine `'hukuki_onay_ver'` ("(4) Hesap düzeyi (1):
  hukuki onay — üyelik ve abonelikten bağımsız") + dört yerde 37 → 38; `plan(171)` değişmez.
- `111` plan 17 değişmez (kanal negatif iddiası yok); `66` #11 ve `90` #53 tablo/politika
  değişmediğinden etkilenmez; `95`, `133`, `134` değişmez.
- Koşu: `npx -y supabase@2.116.0 db reset` → `test db` tüm dosyalar yeşil.

### 6.3 e2e (Playwright)

- Fikstür düzeltmesi (ön koşul): `helpers/kurulum.ts` `yeniOkulKur` signup `data`sına
  `legal_kanal: 'register'` + `legal_aydinlatma_surum` / `legal_kosullar_surum`
  (`../../src/features/legal/surumler` yaprak modülünden; e2e import zinciri bekçisine uygun);
  `supabase/seed.sql` dört demo hesabın `raw_user_meta_data`sına aynı üçlü. Ölçüm anahtarları
  `auth/v1/signup`, `raw_user_meta_data`, `user_metadata`. Bu değişiklik olmadan 26 spec kapıya
  takılır.
- `giris-google.spec.ts` (yeni): (a) `/login`, `/register` ve geçerli `/invite/:token`'da "Google ile
  devam et" görünür (CI `.env` bayrağı), `/admin/login`'de yok; `getByLabel('E-posta')` tek eşleşme;
  (b) `/auth/callback#error=access_denied&error_description=x` → "Giriş tamamlanamadı" + "Girişe
  dön"; `?next=/invite/abc` ile → "Davete dön"; (c) **onay kapısı akışı**: servis rolüyle
  (`kurulum.ts` REST kalıbı; `service_role` DELETE hakkı G40 sonrası korunur) kullanıcının
  `user_legal_acceptances` satırları silinir → `uiGirisYap` → `/auth/hukuki-onay` → kutular + "Devam
  et" → panel (ikinci onay ekranı YOK) → çıkış → ikinci giriş kapısız; (d) `/hukuki/aydinlatma` ve
  `/hukuki/kosullar` girişsiz açılır, h1 ve sürüm görünür; altbilgi bağlantısı `/login`'den oraya
  gider; (e) Hesabım → "Giriş yöntemi" → "Şifreyi değiştir" (yeni şifre) → çıkış → yeni şifreyle
  giriş çalışır, eski şifre reddedilir. Şifre yenileme kapısı (§4.9) e2e'de kurulamaz (Google kimliği
  yerelde üretilemez); kanıtı vitest + 🔒 duman #15.
- Gerçek Google turu e2e'de KOŞMAZ (sağlayıcı yerelde kapalı; düğmeye tıklanmaz). Kanıt: 🔒 duman.
- Kapı: `db reset` → `test db` → TÜM spec'ler (fikstür değişikliği tüm spec'leri etkiler).

### 6.4 Kapılar

`npm run build` · `npm run lint` · `tsc --noEmit` · vitest tam süit · paket bütçesi 260 KB (taban
245,66) · `check-security-headers` · pgTAP tam · deno check (EF değişmedi, yine koşulur) · e2e tüm
spec'ler · 375 px / 768 px görsel tur (login, register, invite, callback hata, sifre-yenile,
hukuki-onay, hukuki/aydinlatma, Hesabım giriş yöntemi; açık + koyu tema; Geri tuşu davranışı).

## 7. Belgeler ve kapanış

- `teknik-mimari.md`: §5.3 (Google ile giriş + onay kapısı + muafiyetler), §5.4 (destek
  oturumunda kapı muafiyeti), §6.3 (139 istisna listesi 37 → 38, iki yer), §7.2u (`kanal` `oturum` +
  RPC + `handle_new_user` `name` yedeği), §8.3 tablo satırı ("Google ile giriş — AÇIK, G108,
  `VITE_GOOGLE_GIRIS`; Apple/Facebook kapalı") + 🔒 panel adımı, §8.8 (Sentry fragment temizliği),
  §11.1 (yeni ekranlar: `/auth/callback`, `/auth/sifre-yenile`, `/auth/hukuki-onay`, `/hukuki/*`,
  Hesabım "Giriş yöntemi"), §16 (Google aktarımı), §19 karar satırı. Satır numarasız atıf (G107).
- `legal/README.md`: G108 değişikliği + hukukçunun bakacağı nokta (Google aktarımı, sürüm v0.3).
- `docs/superpowers/checklists/2026-10-14-g108-google-kullanici-adimlari.md`: §8'in adım adım hâli (Koşu E'de
  yazıldı; ad planın tarihiyle).
- `docs/audit/108-google-ile-giris.md`: G kapanışında Fable yazar.
- Hafıza: `g108-google-ile-giris` + MEMORY.md satırı.

## 8. 🔒 Kullanıcı adımları ve kapanış dumanı

Sıra bağlayıcıdır: panel adımı tamamlanmadan `VITE_GOOGLE_GIRIS` açılmaz; bayrak açılmadan düğme
canlıda görünmez.

1. Google Cloud: ayrı proje ÖNERİLİR (Gemini anahtarıyla karışmasın) → "Google Auth Platform":
   Audience **External**; Data Access kapsamları `openid`, `…userinfo.email`, `…userinfo.profile`;
   Branding: uygulama adı "İLK ADIM PORTAL", destek e-postası, logo, ana sayfa
   `https://ilkadimportal.netlify.app`, gizlilik `https://ilkadimportal.netlify.app/hukuki/aydinlatma`,
   koşullar `…/hukuki/kosullar`, yetkili alan adları `ilkadimportal.netlify.app` + iki Supabase proje
   alanı. **Not:** marka doğrulaması yetkili alan adlarının tamamının sahipliğini ister;
   `<ref>.supabase.co` doğrulanamaz → logo/ad özel alan adı olmadan geçmeyebilir (duman #10'un
   beklentisi buna göre). **Ek (Koşu E, 2026-10-14):** Audience → Publishing status "Testing" ise
   **Publish app** ile "In production"a alınır; aksi hâlde yalnız "Test users" listesindeki hesaplar
   Google ile girebilir (yalnız temel kapsamlar istendiğinden Google incelemesi gerekmez).
2. OAuth istemcileri: **dev ve prod için AYRI "Web application" istemcisi.** Dev: JavaScript
   kaynakları `http://localhost:5173` (+ `http://localhost:4173`), yönlendirme
   `https://<dev-ref>.supabase.co/auth/v1/callback`. Prod: kaynak `https://ilkadimportal.netlify.app`
   (localhost YOK), yönlendirme `https://<prod-ref>.supabase.co/auth/v1/callback`. İki çift Client ID
   + Secret şifre yöneticisine.
3. Supabase panel (önce dev, sonra prod): Authentication → Providers → Google → Enabled + ilgili
   Client ID + Secret. Redirect URLs listesinde `https://ilkadimportal.netlify.app/**` zaten var.
4. GitHub → repo Variables: `VITE_GOOGLE_GIRIS = 1` (3. adımdan SONRA).
5. Yayın (dev→main PR, kullanıcı onayı) — migration `20261013100000` Actions ile.
6. Marka doğrulaması (isteğe bağlı, birkaç iş günü): Google Auth Platform → Verification.
7. Kapanış dumanı (canlı, gerçek Google hesabıyla): (1) `/login` → Google → hesap seçici görünür →
   panel; (2) `/register` → Google (yeni adres) → onay kapısı → "okul yok" (oturum e-postası
   görünür) → okul kur; profil adı dolu; (3) veli daveti → Google (eşleşen e-posta) → kabul → veli
   portalı; (4) davet → Google (farklı e-posta) → "farklı hesap" → çıkış yapıp giriş → hesap seçici →
   doğru hesap → kabul; (5) mevcut şifreli hesap + aynı e-postalı Google → aynı hesap, üyelik
   korunur; (6) doğrulanmamış şifreli hesap + Google → şifreyle giriş artık reddedilir; (7) Google
   ekranında iptal → "Giriş tamamlanamadı", adres çubuğunda token yok; (8) TOTP'li hesap + Google →
   kod ekranı → panel; (9) mevcut kullanıcı ilk girişte onay kapısı bir kez, "Devam et" TEK basış,
   ikinci girişte yok; (10) rıza ekranında uygulama adı/logo (markalama geçtiyse); (11)
   `/hukuki/aydinlatma` ve `/hukuki/kosullar` girişsiz açılır, `/login` altbilgisinden ulaşılır; (12)
   telefonda `/login` düğme ve ayırıcı düzgün; (13) destek oturumu başlatılınca okul paneli açılır,
   onay ekranı ÇIKMAZ; (14) Google ile açılan hesaba Hesabım'dan şifre belirlenir ve şifreyle giriş
   çalışır; (15) şifreli mevcut hesap ile ilk Google girişi → "Yeni şifre belirleyin" ekranı ZORUNLU
   → yeni şifre → eski şifre reddedilir, başka cihazdaki oturum düşmüş, ikinci Google girişinde
   ekran ÇIKMAZ.

## 9. Kapsam dışı (bu iş)

Facebook ve Apple sağlayıcıları · kimlik çıkarma / manuel bağlama (`enable_manual_linking`; bağlı
yöntemlerin LİSTESİ Hesabım'da var, §4.8) · Google One Tap · PKCE geçişi (G42 kararı) · Supabase özel alan adı (rıza ekranında `supabase.co`;
🔒 "Domain + Resend" adımıyla birlikte düşünülür) · sunucuda sürüm kayıt defteri · profil fotoğrafının
`profiles.avatar_url`'e kopyalanması · hesap silme / üyeliksiz hesap temizliği (ayrı KVKK kararı) ·
davet kayıt yolunda e-posta doğrulaması (U3 sonrası) · e-postayla davet gönderimi (U3).

## 10. Riskler ve açık noktalar

- **Rıza ekranı alan adı ve marka doğrulaması:** markalama yetkili alan adı sahipliği ister;
  `<ref>.supabase.co` doğrulanamaz; kalıcı çözüm özel alan adı (ücretli). Şimdilik kabul.
- **Sızan davet bağlantısı + otomatik bağlama (K-G108-7):** §4.9 kapısı eski şifreyi ve açık
  oturumları düşürür; işaret meta veride olduğundan aktif oturumlu saldırgan saniyeler içinde yarışıp
  bastırabilir (en iyi çaba). Yapısal çözüm U3 sonrası.
- **Yalnız Google hesabının yedek giriş yolu (K-G108-6):** Hesabım "Giriş yöntemi" ile kapandı;
  canlıda şifre e-postası hâlâ gönderilemez (U3).
- **Şifre yenileme kapısının yayın etkisi:** şifreli hesabına ilk kez Google bağlayan herkes bir kez
  yeni şifre belirler; açıklama metni nedenini söyler.
- **Üyeliksiz hesaplar:** yanlış Google hesabıyla her deneme kalıcı hesap açar; silme yolu yok;
  aydınlatma metni silmeyi destek kanalına bağlıyor. `select_account` denemeyi azaltır. Ayrı KVKK
  kararı (kapsam dışı).
- **Deneme istismarı:** Google yolunda Turnstile yok; OAuth uçları için Auth hız sınırı
  belgelenmemiş; bot koruması Google hesabı. Deneme okulu açma `create_organization_with_setup`
  üzerinden ve mevcut limitlerle.
- **Gelecek sürümü önceden onaylama:** RPC biçimi uyan her sürümü kabul eder (tavan 20); zaman
  damgası ele verir; sunucu kayıt defteri kapsam dışı.
- **Gmail nokta/artı varyantları:** davet e-postasıyla birebir eşleşmezse "farklı hesap".
- **Yerel tam akış:** geliştirici kendi Google istemcisini kurmadan bayrağı AÇMAZ; bayrak yokken
  düğme görünmez (ham JSON sayfası riski kalktı).
- **Onay kapısı yayın etkisi:** herkes bir kez görür (K-G108-3). Destek oturumu ve bakım penceresi
  muaf.
- **Canlı `Confirm email` obfuscation (§8.3 ⚠):** §4.6 ipucu; kök davranış değişmez.
- **Google `full_name` alanı:** `name` yedeği eklendi; duman #2 profil adını ölçer.
- **Token hash'te (implicit):** Sentry temizliği + hata dalında `replaceState`; PKCE geçişi ayrı
  kart (G42).

## 11. Bağımsız doğrulama (`wf_8302ac40-6b9`, 2026-10-13/14)

Sürüm 1, pinli bir Opus (akış + güvenlik) ve iki Sonnet (depo gerçekleri · SQL + bekçiler) ajanıyla,
salt-okunur üç mercekten çürütülmeye çalışıldı; depo ve veritabanı değişmedi (3 ajan, 381 araç
çağrısı, ≈ 1,45 M token, ≈ 51 dk). Sonuç: kritik 0, yüksek 9, orta 16, düşük 26 bulgu (51; üç
mercekte örtüşenler var); 62 iddia ölçülerek doğrulandı (auth-js davranışı, rota ağacı, pgTAP
sayıları, grant paritesi, CSP, migration damgası dahil). Bu sürüme işlenenler:

| Bulgu | Bu sürümdeki karşılığı |
|---|---|
| Destek oturumundaki operatör kapıya takılır; `destek_yazma_bekci` bu tabloda `salt_okuma` verir, `destek_oturumu_yasak` değil (yüksek ×3) | §3 kapı muafiyeti, §4.5 (1), §5.2 notlar, §6.2 pgTAP iddiası, duman #13 |
| Onay sonrası `invalidateQueries` pasif sorguyu yenilemez; herkes "Devam et"e iki kez basar (yüksek ×2) | §4.5 gönderim `resetQueries` + kapı testi, duman #9 |
| RPC aal2 kapısı yok, onay sayfası MFA kapısı dışında; G57 K5 asimetrisi (yüksek + orta) | §5.2 aal2 bloğu, §5.5 sayfa MFA içinde, §6.2 üç iddia |
| Hash'teki token hata yolunda adreste kalır; Sentry `request.url` ve breadcrumb'lar temizlemiyor (yüksek + orta) | §5.7, §4.4 `replaceState`, `lib/sentry.ts` dosya listesinde, sentry testi |
| `prompt: select_account` yok; davetteki "çıkış yapıp giriş" kurtarma yolu Google'da çalışmaz (yüksek) | §3, §4.3 (`cikisVeGiris` state.from, yeni metin), duman #1/#4 |
| e2e fikstürleri (`yeniOkulKur` signup) ve `seed.sql` demo hesapları meta verisiz; 26 spec kapıya takılır (yüksek + orta ×2) | §2.2, §6.3 ön koşul, seed + kurulum dosya listesinde, parite testi |
| `register.tsx` tek form: Google düğmesi submit olur, Enter Google'a gider (orta) | §4.2 `type="button"` + form dışı yerleşim, test |
| `h1-parite-guard` listede yok; `routes/hukuki/metin.tsx` kırar (orta ×2) | §2.5, §6.1 istisna |
| Ortak gövde bileşeni sürüm satırı taşırsa modal testleri kırılır (orta) | §5.1 gövde tanımı; §6.1 korunan testler |
| RPC sınırsız satır / gelecek sürüm (orta + düşük ×2) | §5.2 tavan 20 + `check_violation` çevirisi (regex kopyası yok); §10 kalan risk |
| Kapı yerleşimini kilitleyen kaynak bekçisi yok (orta) | §6.1 `router-giris-sonrasi-kapi-guard` |
| Açık sayfalara ana sayfadan bağlantı yok; Google markalaması boşa gidebilir (orta) | §4.7 altbilgi bağlantıları |
| Dönüş sayfası durum makinesinde bitmeyen dal (orta + düşük) | §4.4 üç durum, `anonymous` = hata |
| "Kod zarif çalışır" yanlış: sağlayıcı kapalıyken ham JSON (orta) | §3 bayrak `VITE_GOOGLE_GIRIS`, §5.3, §8 sıra |
| Google-only hesabın yedek giriş yolu yok, SMTP yok (orta) | K-G108-6 → §4.8 Hesabım "Giriş yöntemi" |
| Bakım kilidinde onay yazılamaz, kapı herkesi kilitler (orta) | §4.5 (2) bakım muafiyeti |
| Sızan davet bağlantısı + otomatik bağlama (orta) | K-G108-7 → §4.9 şifre yenileme kapısı + `signOut others`; §5.7 sınır |
| Google konsolu: alan adı sahipliği, dev/prod tek istemci, localhost prod'da (düşük) | §2.4, §8 adım 1–2 |
| Rol işareti yönlendirmeden önce yazılırsa iptalde bayat kalır; tüketici RequireOrg (düşük ×3) | §4.1 bekleyen işaret, §2.1 düzeltme |
| Sorgu anahtarı userId'siz; `from` süzgeçsiz; hata dalı mevcut veriye bakmıyor (düşük ×2) | §4.5 |
| Yerel config: `skip_nonce_check`, `additional_redirect_urls`, env kanıtı (düşük ×2) | §5.3 |
| Sayı ve atıf düzeltmeleri: bütçe 245,66; 139'da dört yer + §6.3; 111 → 66/90 (düşük ×4) | §2.5, §6.2, §7 |
| Ayırıcı metni etiket olursa `getByLabel('E-posta')` çakışır (düşük) | §4.1 düz `<span>` |
| Aydınlatma metni eksik: hesap tanımlayıcısı, erişim anahtarı (düşük) | §5.4 |
| Hız sınırı gerekçesi belgesiz (düşük) | §4.1, §10 |
| Üyeliksiz hesaplar birikir, silme yolu yok (düşük) | §10, §9 |
| Google `full_name` kanıtsız (düşük) | §4.2 `name` yedeği, duman #2 |
| bfcache'te kilitli düğme, Geri tuşu (düşük) | §4.1 `pageshow`, §5.7 görsel tur |
| RPC anahtar adları tutarsız (düşük) | §4.5, §5.1 `p_` önekli anahtarlar + api testi |
