## G53 · `/admin/login` 2FA'lı platform yöneticisini reddediyor (aal1 bayrak sorgusu 0 satır)

**TİP:** Hata düzeltmesi (frontend) · **Bağımlılık:** G44 (platform kapısı), G48 (aynı kök
neden — aal1 × `mfa_aal2_kapisi`) · **Oturum:** 1 · **Durum:** KAPANDI + 🚀 CANLIDA
(2026-09-06 — commit'ler: `63f1907f` (docs, kart+plan), `be8f4be3` (fix, AAL kapısı),
`f93afdb5` (test, turnstile), `cecc17dd` (docs, senkron), `710db665` (docs, audit 53 + kart),
`6a0b7619` (docs, final inceleme düzeltmeleri) + bu doküman temizliği commit'i; PR #125 →
main=`bde665eb`, CI 33999031509 + deploy 34000007145 SUCCESS, canlı chunk
`admin-login-Bu2IrywX.js` AAL kapısını taşıyor; rapor `docs/audit/53-admin-login-mfa.md`;
🔒 3 oturumlu duman adımı kullanıcıda)

### Belirti

Doğrulanmış TOTP faktörü olan (iki aşamalı doğrulaması açık) bir platform yöneticisi
`/admin/login`'de doğru e-posta + şifre girince **"Bu giriş yalnız platform ekibine
açıktır."** mesajını alır ve oturumu kapatılır. Aynı hesap `/login` → kod ekranı
(`/auth/dogrulama`) → `/admin` yolundan sorunsuz girer. G52 turunda yerelde üretildi
(kapsam dışı bulgu olarak kaydedilmişti); canlıda 2FA açık bir operatör hesabı kendi
kapısından giremez.

### Kök neden (kod okuması + node_modules + migration ile kanıtlı; 3 Opus denetçi çürütemedi)

1. `apps/web/src/routes/auth/admin-login.tsx:88-105` — `signInPlatform` (düz
   `signInWithPassword`) döner dönmez `fetchIsPlatformAdmin(userId)` çağrılır. Arada AAL
   (Authenticator Assurance Level — oturumun kod doğrulamasından geçip geçmediğini söyleyen
   seviye; aal1 = yalnız şifre, aal2 = şifre + kod) kontrolü YOK; dosya `supabase`'i hiç
   import etmiyor.
2. `supabase/migrations/20260817110000_g25_mfa_aal_politika.sql:97-124` — o an RLS'li HER
   public tabloya RESTRICTIVE `mfa_aal2_kapisi` politikası: `coalesce(jwt.aal,'aal1')='aal2'
   OR NOT mfa_dogrulanmis_faktor_var()`. `profiles` kapsamdadır (RLS'i
   `20260727214711_platform.sql:184`'te, politikadan ~3 hafta ÖNCE açılmış; sonraki hiçbir
   migration bu politikayı `profiles`'tan kaldırmıyor). Faktörlü kullanıcı için aal1 JWT ile
   ifade FALSE → satır görünmez → **hata değil 0 satır**.
3. postgrest-js `maybeSingle` (`apps/web/node_modules/@supabase/postgrest-js/dist/index.mjs:403-415`)
   0 satırda `{ data: null, error: null }` döner (yalnız >1 satırda PGRST116 hatası).
4. `apps/web/src/hooks/use-platform-admin-self.ts:24-25` — `if (error) throw` atlanır,
   `data?.is_platform_admin === true` → `false` → `admin-login.tsx:126-130` `bayrak === false`
   dalı → `signOut()` + `adminGiris.yetkisiz` (`features/auth/messages.ts:102`). Belirtideki
   metin repoda TEK yerde üretilir ve tam bu dala aittir (hata/izin dalı `dogrulanamadi`
   elenir; "bayrak hesapta yok" hipotezi de elenir — aynı hesap `/login → /admin` yolundan
   geçiyor, `RequirePlatformAdmin` bayrağı aal2'de `true` okuyor).

**Çalışan emsal:** `/login` → `RedirectIfAuth` → `/` → `RequireAuth` → `MfaChallengeGate`
(`routes/mfa-gate.tsx:44-65`) veri sorgusundan ÖNCE AAL'e bakar, `aal1→aal2` ise
`/auth/dogrulama`'ya `state.from` ile yollar; kod sonrası `dogrulama.tsx:113`
`resetQueries(['user'])` + `navigate(from)`. `/admin/login` bu sırayı tersine kurmuştu.
Zaten-oturumlu mount dalı (`admin-login.tsx:145` → `Navigate hedef`) etkilenmez: `/admin`
ağacı `MfaChallengeGate`'in çocuğudur (`router.tsx:375/604`).

### Karar

**Seçenek A — bayrak sorgusundan ÖNCE AAL (frontend; DB/EF/migration SIFIR).**
`signInPlatform` başarıyla dönünce `supabase.auth.mfa.getAuthenticatorAssuranceLevel()`
**try/catch içinde** çağrılır; `currentLevel==='aal1' && nextLevel==='aal2'` ise bayrak
sorgusu ATILMADAN `navigate('/auth/dogrulama', { replace: true, state: { from: hedef } })`.
Kod ekranı `from`'a (= `hedef`, `/admin` ya da `/admin` altı derin bağlantı) döner;
`RequirePlatformAdmin` bayrağı **aal2** JWT ile taze okur. Kod ekranının çıkış düğmesi
`adminYoluMu(from)` ile zaten `/admin/login`'e döner (G44 final I1) — değişiklik yok.
Faktörsüz hesaplar için bugünkü bayrak kapısı (true → önbellek + hedef; false → signOut +
dürüst mesaj; hata → signOut + "doğrulanamadı") AYNEN.

Denetçi revizyonları (uygulanır):
- **R1 (BLOKER)** try/catch zorunlu: auth-js `getSession()` kilit zaman aşımını FIRLATIR;
  react-hook-form `handleSubmit` reddi yeniden fırlatır, `onSubmit={(e) => void onSubmit(e)}`
  yutar → `asama` `'kontrol'`de kalır, düğme sonsuz "yükleniyor", Turnstile token'ı tüketilmiş.
  Hata/veri yok → bayrak yoluna düş (fail-open; bayrak kapısı zaten fail-closed).
- **R2 (BLOKER)** `apps/web/tests/routes/admin-login-turnstile.test.tsx` kapsama girer:
  4 testte submit ediyor, `lib/supabase`'i mock'lamıyor → gerçek GoTrueClient kurulur.
- **R5** MFA dalında `platformAdminSelfKey`'e YAZILMAZ: anahtar
  (`['platform-admin','self',userId]`) `dogrulama.tsx`'in `resetQueries(['user'])` kapsamı
  DIŞINDADIR — yanlış `false` doğrulamadan sonra da kalır, `RequirePlatformAdmin`'i `/`'e
  savururdu.
- **R3** kod yorumunda "ağ yok" mutlak ifadesi kullanılmaz (docs/audit/48 §8(b): süresi
  dolmuş token'da tek yenileme turu).
- `captchaSifirla()` MFA dalında EKLENMEZ: `navigate` sayfayı unmount eder, widget cleanup
  (`turnstile-widget.tsx:122-129`) yeni ziyarette taze widget kurar — yorumla belgelenir.

**K-G53-1 (kullanıcı kararı 2026-09-06 = (a), bağlayıcı):** 2FA'sı açık ama platform
ekibinden OLMAYAN hesap `/admin/login`'e şifre girerse kod ekranını görür, doğrular ve
`RequirePlatformAdmin` (`guards.tsx:399`) onu sessizce `/`'e (okulu varsa okul paneline,
yoksa `/no-organization`) atar. K-G44-4 dürüst mesajını GÖRMEZ ve oturumu bu kapıda
KAPATILMAZ (kendi geçerli şifresiyle açtı; `/login`'de de aynı). Kapı mesajı yalnız
FAKTÖRSÜZ hesaplarda görünür — asimetri bilinçlidir; güvenlik etkisi 0 (gerçek kapılar
`mfa_aal2_kapisi` + DEFINER RPC STRICT aal2 + EF, teknik-mimari §10.5).
Reddedilenler: (b) `RequirePlatformAdmin` false dalının `/admin/login`'e mesajla dönmesi
(`guards.tsx` + G44'ün "oturumlu okul kullanıcısı sessizce paneline döner" sözleşmesi
değişirdi); (c) Seçenek B — DEFINER RPC ile aal1'de bayrak okumak (migration + G40 üçlü
revoke + pgTAP + grant bekçisi; "faktörlü kullanıcı aal1'de HİÇBİR veriyi okuyamaz"
değişmezini zayıflatır).

### Kapsam

**Dokunulur:** `apps/web/src/routes/auth/admin-login.tsx` ·
`apps/web/tests/routes/admin-login.test.tsx` ·
`apps/web/tests/routes/admin-login-turnstile.test.tsx` · `teknik-mimari.md` (§5 madde 2
G48 revizyonunun kardeşi ~:5512, §5.3 G44 paragrafı sonu ~:755, §11.1 satır 1a :5378) ·
`docs/superpowers/specs/2026-09-02-g44-platform-giris-design.md` (§5 şema, §9 tablo, §11
devir, §12 risk) · `docs/audit/48-onboarding-mfa-yarisi.md` (§3 sonu, §8(b) sonu) ·
YENİ `docs/audit/53-admin-login-mfa.md` · bu kart · plan dosyası.
**Dokunulmaz:** `routes/auth/dogrulama.tsx`, `routes/guards.tsx`, `routes/mfa-gate.tsx`,
`routes/yonlendirme.ts`, `features/auth/messages.ts` (yeni metin YOK), `features/auth/api.ts`,
`tests/routes/auth-h1-sozlesmesi.test.tsx` (mock'u zaten var, submit etmez), DB, EF,
migration, `docs/audit/42-giris-denetimi.md` §9.5 (G53 hiçbir K-G42 kararını etkilemez).

### Kabul ölçütleri

- `admin-login.test.tsx`: faktörlü hesap → `/auth/dogrulama` (`state.from` = `/admin` ve
  `/admin/audit` varyantı); `fetchIsPlatformAdmin` ve `signOut` ÇAĞRILMAZ;
  `platformAdminSelfKey('u1')` önbelleğe YAZILMAZ; gAAL `error` / reject / `{data:null}` /
  `aal2` dallarında bayrak yoluna düşülür ve düğme kilitli kalmaz.
- `admin-login-turnstile.test.tsx`: `lib/supabase` mock'u + "Turnstile AÇIKKEN faktörlü hesap
  → `/auth/dogrulama`; `reset` ÇAĞRILMAZ" senaryosu.
- Taban 3 dosya / 35 test → yeni sayı; tam vitest süiti, `npm run lint`, `npm run build`,
  `npm run check:bundle` (beklenen etki 0 bayt — `lib/supabase` zaten eager grafikte).
- Doküman senkronu yukarıdaki listeyle aynı commit serisinde.
- Commit tipi `fix` (kod) / `test` / `docs`; gövde Türkçe; trailer
  `Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>`; dal `dev`, feature dalı YOK.

### 🔒 Kullanıcı adımları (uygulama sonrası, canlı duman)

1. 2FA'sı açık platform yöneticisiyle `/admin/login` → kod ekranı (`/auth/dogrulama`) →
   kod → `/admin` paneli. Zincirin tek deneysel halkası (şifre-grant yanıtındaki
   `session.user.factors` alanının dolu gelmesi) bu adımla kapanır; dolaylı kanıt `/login`
   yolunun bugün aynı oturum nesnesiyle çalışmasıdır.
2. Faktörsüz platform yöneticisiyle `/admin/login` → `/admin` → MFA KURULUM ekranı — bu
   mevcut G43 P1 davranışıdır (`guards.tsx:404-408`), gerileme DEĞİL.

### Kapsam dışı bulgular (dokunulmaz, kayıt)

- `dogrulama.tsx:166` ters-guard `from`'u değil sabit `/`'i kullanır — nadir yarışta (token
  yenilenmesi, başka sekmede faktör silinmesi) platform yöneticisi `/admin` yerine okul
  paneline düşer.
- `dogrulama.tsx:81` yalnız `totp.length`'e bakar; gAAL `nextLevel==='aal2'` her `verified`
  faktörü sayar — TOTP'siz ama başka faktörlü hesap `'bos'` ekranında kalır (`/login`
  yolunda da mevcut).
- `guards.tsx:403` `RequirePlatformAdmin` `'dogrulama'` dalı `state.from` taşımaz — ölü dal
  (MfaChallengeGate önce yakalar), belgeli savunma katmanı.
- G44 spec §12 risk tablosu 2FA'lı hesabı hiç modellememişti (bu kartla giderilir).
- **Takip kartı adayı K-G53-2 — `/auth/dogrulama`'ya platform kapısından girişte `from`
  kaybı (final inceleme M1+M2).** (i) `/auth/dogrulama` `RequireAuth`'un İÇİNDE,
  `/admin/login` DIŞINDA (`router.tsx:341` vs `:345/:365`): `navigate('/auth/dogrulama')`
  anında `SessionProvider` henüz `authenticated` değilse `RequireAuth`
  `adminYoluMu('/auth/dogrulama')`=false olduğu için `/login`'e atar, `RedirectIfAuth` geri
  getirir ama `state.from` düşer → kod sonrası `dogrulama.tsx:114` `navigate('/')` ile okul
  paneli. Olasılık düşük (auth-js `signInWithPassword` `_notifyAllSubscribers`'ı dönüşten
  önce `await` eder; gAAL `getSession()` en az bir makro-görev tüketir; bayrak-true dalı
  aynı kalıpla canlıda çalışıyor). (ii) `dogrulama.tsx:166` ters-guard `from`'u yok sayıp
  sabit `/`'e gider — aynı semptom. Tek satırlık iki alternatif: MFA dalında
  `navigate(hedef, { replace: true })` (MfaChallengeGate `state.from=tamYol(location)` ile
  kod ekranına yollar, yarışta `RequireAuth` `/admin*` gördüğü için `/admin/login`'e `from`
  ile döner — kendini onarır) ya da ters-guard'a `from` verilmesi. Ayrıca T1
  incelemesindeki "geri tuşu → `/admin/login` → `/admin` → `usePlatformAdminSelf` aal1'de
  `false` önbelleğe yazar" endişesi final incelemede büyük olasılıkla ULAŞILAMAZ bulundu
  (`replace:true` geçmişten siler; `/admin` `MfaChallengeGate` çocuğudur, gate
  `yukleniyor`da çocuklarını mount etmez — `mfa-gate.tsx:72`) — doğrulanmadı, kartta not
  olarak taşınır.
