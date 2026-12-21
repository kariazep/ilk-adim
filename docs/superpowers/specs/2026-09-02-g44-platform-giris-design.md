# G44 — Platform Yönetimi Ayrı Girişi — Tasarım

**Tarih:** 2026-09-02 · **Durum:** kullanıcı onaylı tasarım (6 karar, brainstorming; 6 bölüm
onaylandı) · **Görev kodu:** G44 · **Öncülü:** K-G42-3 (girişte otomatik `/admin`,
`docs/audit/42-giris-denetimi.md` T6) ve G43 (platform admin paneli 4 paket, canlıda).
**Dayanak:** 2026-09-02 keşif workflow'u (6 ajan; sentez scratchpad'de). **Master doküman:**
`teknik-mimari.md` — bu spec onaylanınca §5.3 + §10.3 + §19 oradan yazılır; çelişkide
teknik-mimari.md kazanır. **Plan:** docs/superpowers/plans/2026-09-02-g44-platform-giris.md
(Revizyon 1)

**Tetikleyici:** `/admin` canlıda hiç açılmadı (prod'da bayraklı hesap 0; G43 kapanış notu).
Kullanıcı kararı: Platform Yönetimi girişi **tamamen ayrı bir giriş sayfası ve bir düğme**
üzerinden yapılsın.

## 0. Kararlar

### 0.1 Kullanıcı kararları (2026-09-02, bağlayıcı)

| # | Karar |
|---|---|
| K-G44-1 | **Kapı hedefi belirler.** `/login` her zaman okul paneline, `/admin/login` her zaman platform paneline götürür. K-G42-3'ün girişte otomatik `/admin` yönlendirmesi **KALKAR**. Aynı hesap iki kapıdan iki farklı yere girer. |
| K-G44-2 | **Adres `/admin/login`.** Mevcut `/admin` ağacıyla tutarlı; tek site; DB/altyapı değişikliği yok. Ekran başlığı "Platform Yönetimi"; URL'deki `admin` yalnız teknik ad. |
| K-G44-3 | **Düğme = `/login`'de güven şeridinin altında sessiz bağlantı.** Caption boyutunda, her cihazda görünür, ikincil. Belirgin düğme ya da lg-only panel bağlantısı DEĞİL. **→ K-G44-7 ile görünür karta dönüştü.** |
| K-G44-4 | **Yanlış kapı: oturum kapatılır + dürüst mesaj.** Bayraksız hesap platform girişinden şifresi doğru olsa da içeri alınmaz; "Bu giriş yalnız platform ekibine açıktır." Hesap varlığının doğrulanması K-G42-2 ile zaten kabul edilmiş sapmadır. |
| K-G44-5 | **Yaklaşım A — ayrı sayfa, mevcut kalıp kopyası.** Yeni lazy sayfa + `AuthLayout` kart kabuğu; `login.tsx`'e minimum dokunuş; ortak form çekirdeği ÇIKARILMAZ (G42 ile yeni kapanmış dosya yeniden açılmaz). |
| K-G44-6 | **Turnstile `/login` ile aynı kural** (env varsa açık, yoksa inert) + **K-G42-3 mekanizmasının 2 dosyası SİLİNİR** (`features/auth/use-giris-admin-yonlendirme.ts`, `tests/routes/require-org-admin-yonlendirme.test.tsx`). |
| K-G44-7 | **(2026-09-02, canlı sonrası) K-G44-3'ün sessiz bağlantısı görünür "ayrı kapı" KARTINA dönüştü.** Rol kartlarıyla aynı dil: mor ikon kutusu (`Building2`) + "Platform Yönetimi" (başlık; kullanıcı kararı aynı gün: "girişi" eki düştü) + "Yalnız platform ekibi içindir" + ok; "Hesabın yok mu?" satırı ile güven şeridi arasında, üstünde ince ayırıcı. Sunucu/rota/guard değişmedi. K-G44-3'ün "sessiz" niteliği GEÇERSİZ, yeri (her cihazda, form sütunu) korunur. **→ G91 K-G91-1 (2026-09-23) ile KALDIRILDI.** |

### 0.2 Mimari kararlar (Fable; tasarım onayında kabul edildi)

| # | Karar | Gerekçe |
|---|---|---|
| E1 | `/admin/login` **`RedirectIfAuth` ile SARILMAZ**; sayfa oturum kontrolünü kendi içinde üç aşamalı yapar (`bekliyor` / `kontrol` / `reddedildi`). | `RedirectIfAuth` oturum açılır açılmaz yönlendirir (`guards.tsx:66-77`); bayrak kontrolü bitmeden sayfa unmount olur, K-G44-4 mesajı hiç görünmez (yarış). |
| E2 | Bayrak kontrolü **fail-closed**: `profiles.is_platform_admin` okunamazsa da oturum kapatılır. | `RequirePlatformAdmin` ile aynı duruş (`guards.tsx:379`); platform kapısında belirsizlikte içeri almak yanlış taraftır. |
| E3 | **Üyeliksiz bayraklı hesap dalı KALIR** (`guards.tsx:145`: `memberships` boş + bayrak TRUE → `/admin`). Tek sonuç: okulu olmayan platform hesabı `/login`'den girerse yine `/admin`'e düşer. | Bu dal destek oturumu bittiğinde (sanal üyelik düşünce) operatörü panele geri taşıyan yoldur (G38 I1b, `guards.tsx:78-80`). Kaldırılırsa operatör "Henüz bir okula üyeliğin yok" ekranına düşer. K-G44-1'in tek ve belgelenmiş istisnası. |
| E4 | `RequireAuth` oturumsuz kullanıcıyı hedef `/admin` altındaysa `/admin/login`'e, değilse `/login`'e yollar. `/admin/login` `state.from` değerini yalnız `/admin` öneki altındaysa kabul eder; aksi hâlde hedef `/admin`. | Kapı modelinin derin bağlantıda da tutması; `guvenliFrom` sözleşmesi (`yonlendirme.ts:16-33`) korunur, üstüne önek kısıtı gelir. |
| E5 | AdminShell çıkışı `/admin/login`'e, okul kabuğu çıkışı `/login`'e döner. | Kabuk-bazlı; kullanıcı çıktığı kapıya döner. |
| E6 | Bayrak sorgusu **`usePlatformAdminSelf`/`fetchIsPlatformAdmin` tek kaynağından** (`hooks/use-platform-admin-self.ts`); başarıda önbellek `platformAdminSelfKey(userId)` ile öncelenir (`queryClient.setQueryData`). | `RequirePlatformAdmin` aynı anahtarı okur — panele geçişte ikinci istek atılmaz. Yaprak modül; entry chunk'a panel yüzeyi sızmaz. |
| E7 | Yeni sayfa **lazy chunk**; `AuthLayout` zaten eager. | Entry bütçesi 260 KB (bugün 240.86); `appshell-lazy-guard` kalıbı. |
| E8 | DB, Edge Function, migration, RLS, RPC: **SIFIR değişiklik.** Sunucu kapıları (DEFINER RPC bayrak kontrolü + STRICT aal2 + EF 401/oran) aynen. | Frontend guard güvenlik değil kolaylıktır (§10.5). Ayrı giriş sayfası hiçbir sunucu kapısının yerine geçmez. |

## 1. Amaç ve kapsam

**Amaç:** Platform operatörü panele ayrı, tanınabilir bir kapıdan girer; okul kullanıcıları
girişte platform paneline hiç uğramaz.

**Kapsam İÇİ:** `/admin/login` sayfası · `/login`'de bağlantı · K-G42-3 mekanizmasının sökümü ·
`RequireAuth` hedef ayrımı · AdminShell çıkış hedefi · i18n anahtarları · vitest · doküman.

**Kapsam DIŞI:** subdomain · ayrı Supabase oturumu/projesi · JWT claim (`custom_access_token`
hook kapalı, `config.toml:302`) · MFA politikası değişikliği (gömülü kurulum + STRICT aal2
aynen) · okuma RPC'lerine aal2 · `/admin` ağacının taşınması · okul kabuğuna `/admin` bağlantısı
(kullanıcı "tamamen ayrı" dedi) · Playwright `/admin` senaryosu (MFA; canlı duman kullanıcıda).

## 2. Mevcut durum (2026-09-02, `dev` = `d5e730b8`)

| Konu | Bugün | Kaynak |
|---|---|---|
| Giriş kapısı | Tek: `/login` (`RedirectIfAuth` → `AuthSplitLayout` → `LoginPage`, eager) | `router.tsx:289-300` |
| Platform admin girişi | `/login`'den; başarıda deep-link yoksa tek-seferlik `sessionStorage` işareti → `RequireOrg` tüketir → `/admin` | `login.tsx:102-107`, `use-giris-admin-yonlendirme.ts`, `guards.tsx:110-112,169` |
| Yetki | Rol değil bayrak `profiles.is_platform_admin`; ~40 DEFINER RPC satır-içi kapı; EF 401 + 300/5dk | `20260727214711_platform.sql:30`, `platform-admin/index.ts:153-179` |
| `/admin` guard zinciri | `RequireAuth` → `MfaChallengeGate` → `RequirePlatformAdmin` (fail-closed, faktör yoksa gömülü `MfaZorunluEkrani`) → `AdminShell` | `router.tsx:568-593`, `guards.tsx:338-390` |
| Üyeliksiz admin | `RequireOrg`: `memberships` boş + bayrak TRUE → `/admin` | `guards.tsx:143-145` |
| Çıkış | AdminShell ve okul topbar → `/login`; `SIGNED_OUT` → `queryClient.clear()` + 2 işaret silinir | `admin-shell.tsx:208-228`, `use-session.tsx:32-41` |
| Marka ayrımı | AdminShell topbar'da mor `accent-purple` "Platform Yönetimi" pili; ayrı tema yok (bilinçli) | `admin-shell.tsx:34-44, 286-288` |
| `/login` bağlantıları | `/on-kayit` (lg:hidden), `/register`, güven şeridi; platform bağlantısı YOK | `login.tsx:309-326` |
| Testler | `guards.test.tsx` (RequirePlatformAdmin :726+), `login.test.tsx`, `require-org-admin-yonlendirme.test.tsx`, `use-session-signout.test.tsx`, `admin-shell.test.tsx:111` (çıkış → `/login`) | `apps/web/tests/` |

## 3. Rota ve kabuk

- Yeni rota nesnesi `router.tsx`'te **üst düzeyde**, `RedirectIfAuth` ve `RequireAuth`
  bloklarının DIŞINDA:
  `{ element: <AuthLayout />, children: [{ path: '/admin/login', element: suspended(<AdminLoginPage />) }] }`.
  Bu `AuthLayout` örneği `RedirectIfAuth`'un altındaki örnekten ayrıdır (E1). React Router
  sıralaması: `/admin/login` tam statik eşleşme; `/admin` ağacında `login` çocuğu yoktur,
  çakışma yok.
- `AdminLoginPage` = `routes/auth/admin-login.tsx`, `React.lazy` + mevcut `suspended()`
  sarmalayıcısı (`h1-parite-guard` `/src/routes/auth/` önekini istisna sayar — plan KK1).
- Kabuk `AuthLayout` (`components/layout/auth-layout.tsx`): logo + ürün adı + alt başlık +
  `max-w-sm` kart + `PublicTemaDugmesi` + `Toaster`. Kabukta değişiklik YOK.

## 4. Sayfa: `/admin/login`

**İçerik (yukarıdan aşağı, kart içinde):**

1. Mor kimlik pili "Platform Yönetimi" — AdminShell topbar'daki pilin sınıf birebiri
   (`rounded-full bg-accent-purple-bg px-3 py-1 text-caption font-semibold text-accent-purple`).
   Kimlik = accent; semantic Badge tone DEĞİL (§9.4).
2. Tek `<h1>` "Platform Yönetimi Girişi" + açıklama "Yalnız platform ekibi içindir."
3. Form (`react-hook-form` + `zodResolver(loginSchema)` — `@shared/auth`, `/login` ile aynı şema):
   - E-posta (`FormField` + `Input`, `autoComplete="username"` (`login.tsx:207` ile aynı —
     plan KK10), autoFocus)
   - Şifre (`SifreAlani`)
   - Turnstile: statik import; env-gate aynı (plan KK5 — sayfa zaten lazy chunk'ta);
     `captchaToken` / `captchaHata` / `captchaYuklenemedi` üç durumu `login.tsx:70-82`
     kalıbının birebiri; hata sonrası token sıfırlanır + widget reset.
   - Sunucu hatası: `FormHata` (kalıcı, form içinde).
   - Gönder: `Button` "Giriş Yap" (plan KK6); `loading` = istek + bayrak kontrolü süresince.
4. Altta iki bağlantı (`text-body`, `text-natural-accent`, alt çizgi hover'da — `/login`
   bağlantı dili): "Okul girişine dön" → `/login` · "Şifremi unuttum" → `/forgot-password`.

**Olmayanlar:** rol kartları · "beni hatırla" · `/register` bağlantısı · `/on-kayit`
bağlantısı · sol marka paneli · güven şeridi (kart zaten kapalı bir operatör kapısıdır).

**Dört durum (§10.3):** yükleniyor = kart içi `Skeleton` üçlüsü, `role=status` + `aria-label`
`ROTA_METIN.yukleniyor` (`reset-password.tsx` kalıbı; plan KK12 — `FullPageLoading` kart içine
gömülmez); boş = uygulanmaz (form); hata = `FormHata`; yetkisiz = K-G44-4 mesajı (aynı
`FormHata` yuvası, içinde `/login` bağlantısı).

**Erişilebilirlik:** tek h1 (`h1-parite-guard` sözleşmesi); `FormHata` mevcut `role` davranışı;
Turnstile hata metinleri `/login`'deki iki ayrı durumla aynı anahtar yapısı.

**Tasarım sistemi:** ham renk/ölçü yok, `dark:` yok, yalnız `components/ui`. Yeni UI bileşeni
YOK → `/dev/showcase` girdisi gerekmez; `design-guard` yeni dosyayı otomatik tarar.

## 5. Giriş sonrası akış (bayrak kapısı)

```
[bekliyor] --submit--> [kontrol] --signIn OK--> getAuthenticatorAssuranceLevel()   (G53)
                                                  ├─ aal1→aal2 → navigate('/auth/dogrulama', state.from=hedef)
                                                  │              (bayrak sorgusu ATILMAZ, önbellek YAZILMAZ)
                                                  └─ diğer/hata → fetchIsPlatformAdmin(user.id)
                                                                    ├─ true  → setQueryData(platformAdminSelfKey) → navigate(hedef)
                                                                    ├─ false → signOut() → [reddedildi: yetkisiz mesajı]
                                                                    └─ throw → signOut() → [reddedildi: doğrulanamadı mesajı]
                        └--signIn HATA--> [reddedildi] + mapAuthError (Turnstile reset; plan KK7/Ö1)
```

- **G53 (2026-09-06):** bayrak sorgusu aal1'de `mfa_aal2_kapisi` yüzünden 0 satır dönerdi
  (2FA'lı platform yöneticisi kapıdan giremiyordu); kapı önce AAL'e bakar. K-G53-1: 2FA'lı
  bayraksız hesap kapıda elenmez, kod sonrası `RequirePlatformAdmin` `/`'e atar. Görev kartı
  `docs/gorev-kartlari/G53-admin-login-mfa.md`.
- `hedef` = `state.from` `/admin` önekiyle başlıyorsa `guvenliFrom(from)`, değilse `/admin` (E4);
  `/admin/login`'in kendisi hedef olamaz.
- Sayfa mount'ta `status==='authenticated'` ve aşama `bekliyor` ise (kullanıcı zaten oturumlu
  gelmiş) → `<Navigate to={adminGirisHedefi(state.from)} />` (plan KK11). `RequirePlatformAdmin`
  bayraksızı `/`'e atar. Aşama `kontrol`/`reddedildi` iken bu dal ÇALIŞMAZ (E1 yarış korunması).
- `signOut()` → `SIGNED_OUT` → `queryClient.clear()` (`use-session.tsx:32`). Yerel `sunucuHata`
  state'i React'te kalır; mesaj görünür.
- `signOut` kendisi hata verirse: mesaj yine gösterilir, oturum nesnesi tarayıcıda kalabilir —
  kullanıcı `/admin`'e giderse `RequirePlatformAdmin` zaten `/`'e atar (sunucu kapıları asıl
  savunma). Ek işlem yok.
- Oran sınırı: bayraksız denemeler `sign_in_sign_ups` (IP 30/5dk) kotasını tüketir — kabul
  (K-G44-4 gerekçesi).

## 6. `/login` ve guard değişiklikleri

| Dosya | Değişiklik |
|---|---|
| `routes/auth/login.tsx` | `isaretleAdminYonlendirme()` çağrısı ve import'u KALKAR (`:29`, `:106`). Güven şeridi `<p>`'sinin ALTINA yeni `<p className="text-center text-caption text-natural-text-muted">` içinde `<Link to="/admin/login">` "Platform Yönetimi girişi". **K-G44-7:** sessiz `<p>` kalktı; "Hesabın yok mu?" ile güven şeridi arasına `border-t` ayırıcılı kapı kartı (`Link` + `Building2` ikon kutusu + `platformGirisiAciklama`). |
| `features/auth/api.ts` | `signInPlatform(input, captchaToken?): Promise<string>` eklenir (plan KK3). |
| `routes/guards.tsx` | `RequireOrg`: `useGirisAdminYonlendirme` çağrısı + `adminYonlendir` dalı KALKAR (`:110-112`, `:166-169`). Üyeliksiz dal (`:143-145`) AYNEN. `RequireAuth`: `to` hedefi: `pathname === '/admin' || pathname.startsWith('/admin/')` ise `/admin/login`, değilse `/login`; `state.from` aynen. |
| `routes/yonlendirme.ts` | `adminYoluMu` + `adminGirisHedefi` eklenir (plan KK4). |
| `hooks/use-session.tsx` | `SIGNED_OUT` temizliğinden `'anaokulu.giris-admin-yonlendirme'` satırı KALKAR (`:37`); `giris-rol-kontrol` KALIR. |
| `features/auth/use-giris-admin-yonlendirme.ts` | **SİLİNİR** (K-G44-6). |
| `tests/routes/require-org-admin-yonlendirme.test.tsx` | **SİLİNİR** (K-G44-6). |
| `components/layout/admin-shell.tsx` | `cikisYap` → `navigate('/admin/login', { replace: true })` (`:222`). |
| `routes/mfa-zorunlu.tsx` | çıkış `/admin/login` (plan KK13, B2). |

`RedirectIfAuth` (`/login` için) DEĞİŞMEZ: oturumlu bayraklı hesap `/login`'e gelirse
`from ?? '/'` → okul paneli; üyeliksizse `RequireOrg` → `/admin` (E3).

## 7. i18n anahtarları (`features/auth/messages.ts`)

```ts
login: {
  // ...mevcut
  platformGirisi: 'Platform Yönetimi',                  // K-G44-3 bağlantı metni → K-G44-7 kart başlığı
  platformGirisiAciklama: 'Yalnız platform ekibi içindir',   // K-G44-7 kart alt satırı
},
adminGiris: {
  pil: 'Platform Yönetimi',                             // görsel pil (AdminShell kimlikPili ile aynı metin, ayrı yuva — auth sözlüğü platform-admin sözlüğünü İTHAL ETMEZ: yaprak/bundle kuralı)
  baslik: 'Platform Yönetimi Girişi',
  aciklama: 'Yalnız platform ekibi içindir.',
  epostaEtiket: 'E-posta',
  sifreEtiket: 'Şifre',
  submit: 'Giriş Yap',
  okulGirisi: 'Okul girişine dön',
  sifreLink: 'Şifremi unuttum',
  yetkisiz: 'Bu giriş yalnız platform ekibine açıktır.',
  yetkisizOkulLink: 'Okul girişini kullan',
  dogrulanamadi: 'Yetki doğrulanamadı. Tekrar dene.',
},
```

Turnstile metinleri `login.dogrulama*` anahtarlarından TEKRAR KULLANILIR (aynı iki durum);
`mapAuthError` aynen. Hardcoded string YOK; `platform-admin-messages.test.ts` kalıbında
sözlük testi yeni yuvayı kapsar.

## 8. Güvenlik duruşu

- Frontend guard = kolaylık; gerçek kapı DEFINER RPC bayrak kontrolü + STRICT aal2 + EF (E8).
  Bu iş hiçbir sunucu kuralına dokunmaz.
- **REVİZYON (G91, 2026-09-23):** kart kaldırıldı (K-G91-1); güvenlik duruşu sunucu
  zorlamasıyla değişti — bkz. `2026-09-23-g91-platform-mfa-sunucu-zorlamasi-design.md`.
- Yüzey: `/login`'deki GÖRÜNÜR kapı kartı operatör kapısını her ziyaretçiye ilan eder —
  K-G44-3'ün "sessizlik" gerekçesi K-G44-7 ile DÜŞTÜ, kabul daha geniş yüzeyle YENİLENDİ
  (kullanıcı kararı, 2026-09-02). Mitigasyon aynen: Turnstile (K-G44-6) + IP oran sınırı +
  fail-closed bayrak kontrolü + `user_banned`/askı mesajları.
- Enumeration: K-G44-4 mesajı hesabın varlığını doğrular; K-G42-2 ile tutarlı, belgelenir.
- MFA: `/admin` altına ilk girişte `RequirePlatformAdmin` faktör yoksa gömülü kurulumu
  gösterir; `/auth/dogrulama` `from` ile `/admin`'e döner. Değişiklik yok.
- Oturum tekliği: aynı tarayıcıda tek Supabase oturumu. "Ayrı giriş" ayrı oturum DEĞİLDİR;
  §5.3'e bir cümleyle yazılır.

## 9. Test planı (vitest; TDD, görev başına)

| Dosya | Senaryolar |
|---|---|
| `tests/routes/admin-login.test.tsx` (yeni) | (1) render: pil + h1 + form + 2 bağlantı, rol kartı/"beni hatırla"/register YOK; (2) bayraklı: signIn → bayrak true → `setQueryData` → `/admin`; (3) bayraksız: signIn → false → `signOut` çağrıldı → yetkisiz mesajı + `/login` bağlantısı; (4) bayrak sorgusu hata → `signOut` + doğrulanamadı; (5) oturumlu mount → `/admin`; (6) `state.from='/admin/audit'` → oraya, `state.from='/children'` → `/admin`, `'//evil'` → `/admin`; (7) signIn hatası → `mapAuthError` metni, Turnstile reset; (8) env yokken Turnstile hiç render edilmez; (9) kontrol sürerken authenticated olsa da yönlendirme yok (E1). (10-15, G53) faktörlü hesap → `/auth/dogrulama` (`state.from` /admin ve /admin/audit), bayrak sorgusu/signOut/önbellek YOK; aal2/aal2, gAAL error, reject, `{data:null}` → bayrak yolu. |
| `tests/routes/login.test.tsx` | Bağlantı `/admin/login` var; başarılı girişte `sessionStorage`'da admin işareti YOK. |
| `tests/routes/guards.test.tsx` | `RequireAuth`: `/admin/x` → `/admin/login` + `from`; `/children` → `/login`. `RequireOrg`: işaret dalı test(ler)i kaldırılır; üyeliksiz-bayraklı → `/admin` testi AYNEN. |
| `tests/hooks/use-session-signout.test.tsx` | Admin işareti asserti kaldırılır; rol-kontrol işareti asserti kalır. |
| `tests/components/admin-shell.test.tsx` | Çıkış → `/admin/login`. |
| `tests/features/auth-messages.test.ts` | `adminGiris` yuvası tam. |
| `tests/routes/admin-login-turnstile.test.tsx` (yeni) | İki dünya: `VITE_TURNSTILE_SITE_KEY` var/yok; statik import + env-gate davranışı (plan KK5). (G53) faktörlü hesap → `/auth/dogrulama`; widget reset ÇAĞRILMAZ. |
| `tests/routes/router-admin-login-guard.test.ts` (yeni, kaynak bekçisi) | `/admin/login` rotası `router.tsx`'te `RedirectIfAuth`/`RequireAuth` bloklarının DIŞINDA tanımlı (E1). |
| `tests/routes/auth-h1-sozlesmesi.test.tsx` (+1) | `/admin/login` tek h1; `h1-parite-guard` `/src/routes/auth/` önekini istisna sayar (plan KK1). |
| `tests/routes/mfa-zorunlu-cikis.test.tsx` (yeni) | Gömülü MFA kurulum ekranı (`routes/mfa-zorunlu.tsx`) çıkışı → `/admin/login` (plan KK13, B2). |
| Bekçiler | `h1-parite-guard`, `design-guard`, `appshell-lazy-guard`, bundle bütçesi (`npm run build` çıktısı ≤ 260 KB). |

Playwright: `/admin` senaryosu YOK (MFA); eklenmez. Canlı duman 🔒 kullanıcıda: bayraklı
hesapla `/admin/login` → MFA kurulum → panel; bayraksız hesapla yetkisiz mesajı; `/login`
bağlantısı; çıkış → `/admin/login`.

## 10. Doküman güncellemeleri (uygulama görevinin parçası)

- `teknik-mimari.md` §5.3 "Girişte otomatik yönlendirme (K-G42-3)" paragrafı → "Platform
  Yönetimi ayrı girişi (K-G44-1..6, G44)" paragrafı: kapı modeli, E3 istisnası, E4 derin
  bağlantı, E5 çıkış, oturum tekliği cümlesi.
- `teknik-mimari.md` §11.1 ekran envanteri (satır 1a): `/admin/login` eklenir (AppShell dışı
  auth rotası; auth rota listesine 1 satır); §10.3'teki 47 sayımı `RequireStaff`
  çocuklarını ölçer, dokunulmaz.
- `teknik-mimari.md` §19 karar kaydına K-G44 satırı (G42/G43 kayıtlarının eksikliği devir).
- `docs/audit/42-giris-denetimi.md` §9: K-G42-3 satırına "G44 ile geri alındı (2026-09-02)"
  notu; §9.4 madde 3 (canlı teyit) düşer.
- `CLAUDE.md`: değişiklik YOK (migration damgası aynı).

## 11. Kapsam dışı bulgular / devirler (dokunulmaz, kayıt)

1. `teknik-mimari.md:3766` MFA satırı bayat ("zorlama yalnız `mfa_aal2_kapisi` + gate") —
   §5.4 STRICT aal2 + gömülü kurulumla çelişir.
2. `teknik-mimari.md` §19 karar kaydında G42/G43 kararları yok.
3. Turnstile üç-durum mantığı üçüncü kez kopyalanır (login/register/admin-login) → `useTurnstileDurumu` hook adayı.
4. `/admin` için Playwright senaryosu yok (MFA fikstürü gerekir).
5. `RequirePlatformAdmin` `'dogrulama'` dalı ölü (belgeli savunma katmanı) — aynen.
6. `routes/auth/dogrulama.tsx:127,139` — final inceleme I1 ile `from`'a göre kapı seçer
   hâle getirildi (2026-09-02); devir kapandı.
7. `teknik-mimari.md:5023-5025` 47-rota ölçüm komutu bayat (bugün 44; G44 öncesi kusur)
   (atıf 2026-09-02 G44 sonrası ölçüldü).
8. 2FA'lı platform yöneticisi `/admin/login`'de reddediliyordu (bayrak sorgusu aal1'de 0
   satır) — G53 ile kapandı (2026-09-06). Yeni devirler G53 kartında: `dogrulama.tsx:166`
   ters-guard `from` yerine `/`; `dogrulama.tsx:81` yalnız TOTP sayar.

## 12. Riskler

| Risk | Karşılık |
|---|---|
| Yarış: oturum açılınca sayfa yönlendirilir, mesaj görünmez | E1 üç aşamalı durum; test (9). |
| Bayraksız kullanıcı gerçek şifresiyle "yetkisiz" görür, kafası karışır | Mesajda "Okul girişini kullan" bağlantısı; `/login`'deki kart açıklaması "Yalnız platform ekibi içindir" der (K-G44-7). |
| Üyeliksiz platform hesabı `/login`'den `/admin`'e düşer (K-G44-1 istisnası) | E3 belgeli; prod'da bayraklı hesap 0, ilk operatör kullanıcı. |
| Entry bütçesi | Sayfa lazy (E7); `login.tsx` yalnız 1 `Link` büyür. |
| Test kırılmaları (guards/login/admin-shell/use-session) | §9 tablosu görev kartlarına birebir iner. |
| Doküman borcu tekrarlanır | §10 uygulama görevinin parçası; ayrı "sonra" yok. |
| Oturumlu OKUL kullanıcısı `/login`'deki bağlantıya basarsa `/admin/login` → `/admin` → `/` zinciriyle sessizce paneline döner; "hesap değiştir" yolu yok | Bilinçli (YAGNI); canlı duman listesine eklendi [U5]. |
| Bayraksız hesap için signIn↔signOut arası gerçek oturum penceresi (`fetchMemberships` atılır); signOut hatasında oturum kalır | Sunucu kapıları asıl savunma (§5.3'e yazıldı) [U2]. |
| Bu tasarım 2FA'lı hesabı hiç modellemedi; bayrak sorgusu aal1'de 0 satır döner | GERÇEKLEŞTİ (canlıda operatör kendi kapısından giremedi) → G53 AAL kapısı (2026-09-06) |
