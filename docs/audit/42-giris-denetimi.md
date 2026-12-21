# G42 — Çok Rollü Giriş & Kimlik Doğrulama Denetimi

Tarih: 2026-08-31 · Yöntem: 3 paralel Opus denetçi (A: akış+yönlendirme, B: form UX+doğrulama,
C: güvenlik+a11y+responsive), salt-okunur, her bulgu dosya:satır kanıtlı. Kod DEĞİŞTİRİLMEDİ.
Kapsam: `apps/web/src/routes/auth/*`, `features/auth/*`, `features/mfa/*`, `routes/guards.tsx`,
`routes/router.tsx`, `routes/mfa-gate.tsx`, auth kabukları, ilgili testler, teknik-mimari.md §5/§8.3/§11.1.

---

## 1. Mevcut durum özeti & kritik bulgular

**Genel hüküm:** Temel güvenlik duruşu sağlam. Rol seçici kartlar kozmetiktir ve `signIn`
payload'ına girmez (test kilitli: `tests/routes/login.test.tsx:132`); rol tek kaynaktan
(`organization_members`) gelir; guard'lar loading'de karar vermediği için "flash of
unauthorized content" yapısal olarak kapalı; çoklu-tıklama koruması beş formda da tam;
ham Supabase hata mesajı ekrana sızmaz. Zayıf noktalar: hata DENEYİMİ, mobil veli yolu,
oturum devri ve birkaç a11y/kontrast boşluğu.

### Kritik bulgular (5)

| # | Bulgu | Kanıt |
|---|---|---|
| K1 | **Çıkışta React Query önbelleği temizlenmiyor.** `signOut()` yalnız `supabase.auth.signOut()`; SPA navigasyonu, sayfa yenilenmez; `queryClient.clear()` repoda hiç yok. Aynı sekmede hesap devri (paylaşılan tablet — ürünün hedef senaryosu) sırasında `['org', orgId, …]` anahtarlı veri yeni kullanıcıya bir an gösterilir (stale-while-revalidate). RLS açığı değil, istemci görüntüleme sızıntısı. | `features/auth/api.ts:44-47` · `topbar.tsx:140-141` · `lib/query.ts:16-19` |
| K2 | **Giriş hız limiti / yasaklı hesap Türkçesiz.** `over_request_rate_limit` ve `user_banned` sözlükte yok → "Bir şeyler ters gitti. Lütfen tekrar dene." Kullanıcı beklemesi gerektiğini öğrenemez, deneyip limiti derinleştirir. MFA tarafında aynı kod ÇÖZÜLMÜŞ (`mfa/messages.ts:46`) — kalıp hazır. Ek eksikler: `signup_disabled`, `email_address_invalid`, `validation_failed`. | `features/auth/messages.ts:214-229,235` · `config.toml:206` (5 dk/30 deneme, IP başına — tek NAT arkasındaki okul kolayca çarpar) |
| K3 | **Sunucu hataları yalnız kaybolan toast'ta.** Beş auth formunda da sunucu hatası `toast.error` (sağ üst, kendiliğinden kaybolur); formda kalıcı `role="alert"` hata bölgesi yok. Mobilde alana odaklı kullanıcı mesajı kaçırır, ekranda iz kalmaz. Belgeli kalıp (§10.3 B2) auth'ta uygulanmamış. | `login.tsx:95` · `forgot-password.tsx:45` · `register.tsx:50` · `invite.tsx:72` · `dogrulama.tsx:92,116` |
| K4 | **Mobilde ön-kayıt yolu tamamen kayıp.** `/on-kayit` bağlantısı tüm uygulamada tek yerde (`login.tsx:381`), o da `hidden … lg:flex` sol panelde → <1024px'te görünmez. Telefondan giren veli için başvuruya giden hiçbir görünür yol yok; mobildeki tek kayıt bağlantısı okul KURUCUSU akışı. | `login.tsx:314,381` (grep: `"/on-kayit"` tek eşleşme) |
| K5 | **A11y/kontrast paketi:** `/login` `<main>` landmark taşımayan tek public kabuk; `natural-accent` (#059669) açık temada 3.56:1–3.77:1 (AA-altı) ve auth'un TÜM ikincil bağlantıları bu renkte; `kontrast.test.ts` (605 satır) `natural-accent`'i hiç ölçmüyor; captcha/inline hata metinlerinde `aria-live` yok. | `auth-split-layout.tsx:14-21` · `app.css:53` · `login.tsx:234,295` vb. |

---

## 2. Rol & yönlendirme matrisi

Giriş mimarisi: **tek form, e-posta+şifre** (`loginSchema`, `packages/shared/src/auth.ts:17-20`).
Rol kartları yalnız UX (son tercih `localStorage`'da, uyuşmazlıkta tek seferlik `toast.info`).
Rol tespiti = 1 REST round-trip (`use-organization.tsx:52-56`); toplam boyamaya kadar
2 seri REST + 2-3 seri lazy chunk. Guard zinciri: RequireAuth → MfaChallengeGate →
RequireOrg → RequireActiveSubscription → AppShell → RequireStaff → RequireNotAccounting
(tam ağaç: `router.tsx:305-576`).

| Rol | Giriş tanımlayıcısı (mevcut = önerilen) | Giriş sonrası hedef (mevcut) | Not / öneri |
|---|---|---|---|
| owner | e-posta + şifre | `/` dashboard | Doğru. |
| admin | e-posta + şifre | `/` dashboard | Doğru. |
| teacher | e-posta + şifre | `/` dashboard | Doğru. |
| accounting | e-posta + şifre | `/` (daraltılmış dashboard) | Kod doğru; teknik-mimari §11.1 satır 6 BAYAT — accounting'i saymıyor (O13). |
| parent | e-posta + şifre | `/` → `guards.tsx:112` → `/portal/parent` (1 fazladan hop + history kaydı) | Üyelik çözüldükten sonra rol-farkında hedef (`parent → /portal/parent`) hop'u kaldırır (O-A3). |
| platform_admin (üyeliksiz) | e-posta + şifre | `/admin` | Doğru (`guards.tsx:95`). |
| platform_admin (üyelikli) | e-posta + şifre | Kendi okulunun `/` paneli — `/admin`'e OTOMATİK gitmez | Bilinçli mi belirsiz; karar kaydı yok. Ürün kararı bekliyor. |

**Tanımlayıcı kararı gerekçesi:** TCKN/telefon girişi ÖNERİLMEZ — davet akışı e-posta
tabanlı (§5.3, kimse kendine katılamaz), telefon-OTP SMS maliyeti/Netgsm entegrasyonu MVP
dışı, TCKN'yi kimlik tanımlayıcı yapmak KVKK yüzeyini büyütür. E-posta tek tanımlayıcı kalmalı.

**Deep link (`redirect_to`):** Kayıt `guards.tsx:39` (`state.from`), tüketim `login.tsx:92-93`
+ `dogrulama.tsx:40,90`. Çalışıyor AMA: (O10) `RedirectIfAuth` `from`'u yok sayar → davet
bağlamı kaybolur; (O11) yalnız `pathname` saklanır, `?sekme=` gibi query/hash düşer;
(O12) `from` doğrulanmadan `navigate`'e verilir — bugün `replace:true` sayesinde açık
yönlendirme değil çökme yüzeyi (react-router `history.js:315-327`), ama kalıcı risk;
`startsWith('/') && !startsWith('//')` kontrolü yok.

---

## 3. Form & state yönetimi kurgusu

**Mevcut (doğru işleyen):**
- react-hook-form + `zodResolver`; şemalar tek kaynak: `packages/shared/src/auth.ts`.
  RHF varsayılan modu: ilk doğrulama submit'te, sonrası onChange. `noValidate` her formda
  (tarayıcı balonları kapalı, zod Türkçe mesajları — doğru tercih).
- Submit koruması: `loading={isSubmitting}` → disabled + `aria-busy` + spinner (5/5 form,
  test kanıtlı `login.test.tsx:186-206`). Enter-submit güvenli (tek `type="submit"`).
- Oturum kalıcılığı: `createClient` seçeneksiz → `persistSession:true` + localStorage +
  `flowType:'implicit'`. "Beni hatırla" oturumu DEĞİL yalnız e-posta ön-doldurmayı yönetir
  (`giris-rolleri.ts:139-163`; şifre asla yazılmaz, test kilitli) — etiket/beklenti
  uyuşmazlığı ürün kararı.
- MFA OTP girişi örnek nitelikte: `inputMode="numeric"` + `one-time-code` + 6. hanede
  otomatik gönderim + yapıştırma testli (`dogrulama.tsx:101-105,227-239`).
- Hata eşlemesi `error.code` üzerinden; `error.message` hiçbir yolda ekrana ulaşmaz.

**Önerilen kurgu (rapor sonrası görev fazlarına dağıtıldı, §4):**
1. Sunucu hatası = form içi kalıcı `role="alert"` bölgesi (toast'a EK değil, YERİNE form
   üstünde; §10.3 B2 kalıbı `bugun-izinli-karti.tsx:44-49`).
2. Hata sözlüğü genişletme: `over_request_rate_limit`, `user_banned`, `signup_disabled`,
   `email_address_invalid`, `validation_failed`; ağ hatası ayrımı (`AuthRetryableFetchError`
   → "internet bağlantını kontrol et"); `weak_password` literal "10" → `PASSWORD_MIN`.
3. `signOut()` → `queryClient.clear()` (K1).
4. Captcha ara durumu: token beklenirken butona görünür açıklama + `aria-live`.
5. Parola yöneticisi mükemmelliği: `autoComplete="username"` login/register'a;
   `reset-password`/`invite`'a gizli-görünür username alanı; şifre toggle 4 ekrana;
   `autoFocus` + `enterKeyHint`; MFA hata sonrası odak iadesi.

---

## 4. Bileşen & kod refactoring yol haritası

Kullanıcının önerdiği ayrıştırmalar hakkında dürüst değerlendirme: `AuthCard`/`LoginForm`/
`RoleSelector` MAKUL (login.tsx 387 satır — `RoleSelector` + `MarkaPaneli` ayrışabilir);
**`ForgotPasswordModal` ÖNERİLMEZ** — ayrı rota kalmalı (Supabase redirect URL'leri,
Turnstile widget'ı ve derin bağlantı bir modal'da kırılır).

| Faz | İçerik | Dosyalar | Bulgular |
|---|---|---|---|
| 1 — Güvenlik/kritik (küçük diff, büyük kazanç) | `signOut`'ta cache temizliği; hata sözlüğü genişletme; form içi `role="alert"` sunucu-hata bölgesi | `features/auth/api.ts` · `features/auth/messages.ts` · `routes/auth/*.tsx` (5 form) | K1 K2 K3 + Kü(literal 10) |
| 2 — Yönlendirme sertleştirme | `from` = pathname+search+hash; `from` allowlist doğrulaması; `RedirectIfAuth` `from` tüketimi; parent rol-farkında açılış | `routes/guards.tsx` · `routes/auth/login.tsx` · `routes/auth/dogrulama.tsx` | O10 O11 O12 + parent hop |
| 3 — A11y + mobil görünürlük | `auth-split-layout`'a `<main>`; "Beni hatırla" `id`/`htmlFor`; captcha/inline mesajlara `aria-live`; `natural-accent` açık-tema kontrast kararı (TASARIM KARARI — token değişimi repo geneli etki, ayrı tarama şart); mobil form sütununa `/on-kayit` bağlantısı; bayat "kura 15 Ağustos" rozeti | `components/layout/auth-split-layout.tsx` · `login.tsx` · `styles/app.css` · `features/auth/messages.ts` | K4 K5 O2 O17 |
| 4 — Form parlatma | Şifre toggle register/reset/invite'a; username alanları; `autoFocus`/`enterKeyHint`; MFA odak iadesi (3 ikiz dosya); min-uzunluk ipucu reset/invite'a; forgot başarı ekranına "adresi düzelt" dönüşü; toggle `aria-pressed` | `routes/auth/*` · `features/mfa/components/*` | O3 O4 O5 O7 O8 + Kü serisi |
| 5 — Bekçiler + doküman | `natural-accent` kontrast kapısı; `/login` `<main>` testi; `from`-dönüş testi; register enumeration KARARI (nötrleştir ya da bilinçli sapmayı belgele) + testi; teknik-mimari düzeltmeleri (accounting `/` satırı, 45→47 rota, `flowType` belgesi, §10.3 forgot istisnası) | `tests/*` · `teknik-mimari.md` | O9 O13 O14 O15 + test boşlukları 1-8 |

Sıralama gerekçesi: Faz 1-2 davranış düzeltmesi (kullanıcı görür), Faz 3 erişim/dönüşüm,
Faz 4 konfor, Faz 5 kalıcılık. Her faz kendi commit'leriyle `dev`'de (dal politikası).

---

## 5. Giriş deneyimini ve güvenliği artırma önerileri (stratejik, 3)

1. **Mobil veli kapısı.** Hedef kitle (veli) mobil ağırlıklı; bugün mobilde ön-kayıt yolu
   YOK (K4) ve "canlı" görünen rozet bayat tarih gösteriyor (O17 — "kura 15 Ağustos",
   bugün 31 Ağustos). Form sütununa veli-odaklı bir "Ön kayıt başvurusu" bağlantısı +
   rozeti gerçek veriye bağlamak (ya da kaldırmak) doğrudan dönüşüm kazancı.
2. **Güven bloğu.** Ekran "KVKK uyumlu" DİYOR ama tek bağlantı sunmuyor; register'da
   şart/KVKK onayı yok (O15/O16). `HukukiMetinBlok` altyapısı hazır
   (`sihirbaz-adimlari.tsx:594`) — login altbilgisine aydınlatma/gizlilik bağlantıları +
   destek iletişimi. Hukuki gereklilik boyutu da var (hukukçu incelemesi zaten açık öneri).
3. **Sıfır-sürtünme kimlik.** Parola yöneticisi/otomatik doldurma mükemmelliği (username
   alanları, toggle'lar, `autoFocus`, doğru hata anları) + rate-limit'te "ne kadar bekle"
   yönlendirmesi. Teknik olmayan personel için giriş başarı oranını en çok bu paket artırır.

---

## 6. Konsolide bulgu listesi

KRİTİK: K1-K5 (§1). ORTA: O2 Beni-hatırla accname kırılgan (Radix `<button role="checkbox">`,
sarmalayan label labelable değil — jsdom yeşil, tarayıcı garanti değil; doğru kalıp
`sihirbaz-adimlari.tsx:527-530`) · O3 şifre toggle yalnız login'de · O4 `aria-pressed` yok ·
O5 reset/invite'ta username alanı yok · O6 captcha sessiz kilit · O7 MFA odak kaybı (3 dosya) ·
O8 forgot başarıdan dönüş yok · O9 yerel `enable_confirmations=false` ile `/verify-email`
çıkmazı (prod 🔒) · O10-O12 deep-link üçlüsü (§2) · O13-O14 doküman sapmaları ·
O15 register enumeration · O16 KVKK/destek bağlantısı yok · O17 bayat rozet ·
O18 `natural-accent` AA-altı + ölçüm kapısı yok.
KÜÇÜK (seçme): hiçbir auth ekranında `autoFocus` yok · `enterKeyHint` repo geneli 0 ·
`nav-aktiflik.ts:73-89` fail-open varsayılan · `RequireOrg` error dalı yok ·
`button.tsx:60` "Yükleniyor" + `label.tsx:24` "(zorunlu)" gömülü metin (design-guard
denetlemiyor) · `login.tsx:155,212` ham `<button>` (bekçi yok) · rol-dolgu buton kontrastı
(ogretmen 3.77:1) · 320px'te rol kartları sıkışık · bağlantılarda token'lı odak halkası yok ·
ölü metinler (`login.baslik/aciklama`, `rolSecimi.aciklama/geri`) · `verify-email` tekrar
gönder sayaçsız (saatte 2 limit) · kurtarma kodu biçim ipucu yok · `use-profile.ts:39`
ham mesaj throw.

## 7. Güven notları & doğrulanamayanlar

- Statik analiz; çalışan uygulamada tur/Playwright/axe koşulmadı. O2 accname ve K1 canlı
  davranışı tarayıcı doğrulaması ister (🔒 veya Faz 5'te Playwright).
- Prod Supabase panel ayarları (confirmations, captcha zorunluluğu, rate-limit) repodan
  görünmez — 🔒 kullanıcı.
- Kontrast sayıları WCAG 2.x formülüyle yerel hesap.
- Sunucu tarafı (RLS/`role_can`/DEFINER RPC) bu denetimin KAPSAMI DIŞI — yalnız istemci
  katmanı; guard'lar zaten "UI katmanı, gerçek kapı RLS" konumunda (`guards.tsx:121`).

## 8. Kapsam dışı bulgular (dokunulmadı)

- `design-guard.test.ts` yalnız renk kurallarını zorluyor; "ham buton/input yasak" ve
  "hardcoded string yasak" için otomatik kapı YOK.
- `invite.tsx:60-63` üç adımlı zincir (`registerInvitee`→`signIn`→`acceptInvite`) yarıda
  kesilirse dayanıklılık davranışı doğrulanmadı — ayrı kart adayı.
- `sihirbaz-adimlari.tsx:594` `baslik="KVKK Aydınlatma Metni"` gömülü metin.
- `dashboard.tsx:352` erişilemez savunmacı `Navigate` (bilinçli, belgeli).

## 9. Uygulama kapanışı (G42 refactoring, 2026-09-01)

Bu denetim raporundaki bulgular (§1-§8) `docs/superpowers/plans/2026-08-31-g42-giris-refactoring.md`
planıyla 18 görevde uygulandı. SDD defteri (görev-görev inceleme kaydı, ruling'ler,
ertelenen minor'ların tam listesi): `.superpowers/sdd/2026-08-31-g42-giris-refactoring/progress.md`.

### 9.1 Görev → commit → sonuç

| Görev | Konu (kapsanan bulgu) | Commit(ler) | Sonuç |
|---|---|---|---|
| T1 | Auth hata sözlüğü genişletme (K2, Kü6) | `3c035a75` | Hız limiti/yasaklı hesap/kayıt-kapalı/ağ hatası Türkçe mesajları eklendi; `weak_password` `PASSWORD_MIN` tek kaynağına bağlandı. |
| T2 | signOut'ta React Query önbellek temizliği (K1) | `90884748` | `SIGNED_OUT` olayında `queryClient.clear()` — paylaşılan tablette hesap devri sızıntısı kapandı. |
| T3 | Form içi kalıcı sunucu-hata bölgesi (K3; dogrulama payı T14'te) | `6cd0ba94` | Toast yerine 5 auth ekranında (login/register/forgot/reset/invite) kalıcı `role="alert"` hata bölgesi. |
| T4 | `from` allowlist + query/hash koruması (O11+O12) | `bb9c09f9` **+ düzeltme `6cbc07a2`** | Deep-link açık-yönlendirme kapısı kapandı; düzeltme turu `guvenliFrom`'u backslash/kontrol-karakteri sınıfını da reddedecek şekilde sertleştirdi (spec amacına bağlı kabul edilen genişletme). |
| T5 | `RedirectIfAuth` `from` tüketimi (O10) | `9812796d` | Zaten oturum açmış kullanıcı davet deep-link'ini artık kaybetmiyor. |
| T6 | platform_admin girişte /admin'e otomatik (K-G42-3) | `25b75a6f` | Tek seferlik `sessionStorage` işaretiyle `platform_admin` girişte `/admin`'e yönleniyor. |
| T7 | AuthSplitLayout `<main>` landmark (K5 — landmark parçası) | `0a26f460` | `/login` kabuğuna `main` eklendi — son landmark'sız public ekran kapandı. |
| T8 | "Beni hatırla" `id`/`htmlFor` bağlaması (O2) | `396e43e4` | Checkbox açık `id`/`htmlFor` ile bağlandı (repo genelindeki kalıba uyum). |
| T9 | aria-live + captcha bekleme açıklaması (K5, O6, Kü7) | `638e1af0` | Hata mesajlarına `role="alert"`/`aria-live` + captcha yüklenirken bekleme açıklaması. |
| T10 | `natural-accent` açık tema AA + kontrast kapısı (K5, K-G42-1, O18) | `74892a7e` | Açık tema accent `#047857`'ye koyulaştırıldı (AA); kalıcı kontrast ölçüm bekçisi eklendi. |
| T11 | Mobil ön-kayıt bağlantısı + rozet metni (K4, K-G42-4, O17) | `3ddef74f` | Form sütununa veli-odaklı ön-kayıt bağlantısı; bayat tarihli rozet yıllık metne çevrildi. |
| T12 | `SifreAlani` bileşeni (O3, O4) | `82d079da` | Göster/gizle bileşeni tekilleştirildi, 4 ekrana yayıldı (login + register + reset + invite). |
| T13 | Parola yöneticisi + odak/klavye paketi (O5, Kü1-Kü4) | `a34e0e1d` | autocomplete/username hizası, akıllı `autoFocus`, `enterKeyHint`, sr-only hesap alanları. |
| T14 | MFA odak iadesi + dogrulama inline hata (O7) | `b195a1a6` | 3 kod alanının tamamında inline hata + odak iadesi. |
| T15 | Forgot dönüşü + verify-email bekleme sayacı (O8, Kü11, Kü5) | `9e8c233a` **+ düzeltme `a11e3895`** | Forgot başarıdan geri dönüş + bekleme sayacı + şifre uzunluk ipuçları; düzeltme turu forgot dönüşünde bayat kalan Turnstile token'ını sıfırladı (tek-kullanımlık ilke). |
| T16 | Register enumeration bilinçli sapma kaydı (K-G42-2, O15) | `ec9850b3` | Kasıtlı sapma gerekçesiyle belgelendi + kilit testiyle sabitlendi. |
| T17 | teknik-mimari.md güncellemeleri (O13, O14, Kü12, flowType, K-G42-3) | `c476120f` **+ düzeltme `b27cb1c1`** | Doküman satırları (accounting dashboard, 47 rota, `flowType`/enumeration/K-G42-3 kayıtları) güncellendi; düzeltme turu iki plan-metni kusurunu kapattı: davet akışının ayrı token/EF kullandığı netleşti, enumeration cümlesine prod-koşulu eklendi. |
| T18 | Kapanış doğrulaması + rapor güncellemesi | `2762c7ce` **+ düzeltme `91513b4e`** | Tam doğrulama üçlüsü (§9.2) + bu §9 kapanış bölümü; düzeltme turu commit sayısı/atıf tutarlılığını onardı. |

§1'deki 5 KRİTİK bulgunun tamamı yukarıdaki tabloda kapandı: K1→T2, K2→T1, K3→T3(+T14),
K4→T11, K5→T7+T9+T10 (main landmark + aria-live/captcha + kontrast kapısı — üçü birlikte).

Toplam: 18 görev commit'i + 4 görev-içi düzeltme turu (T4/T15/T17/T18); final tüm-dal
incelemesinin düzeltme commit'leri bu sayıma dahil değildir (kesin döküm:
`git log --oneline 7b641e6c..`).
Tamamı `dev` dalında (dal politikası — feature dalı açılmadı).

### 9.2 Doğrulama üçlüsü (2026-09-01, `apps/web` içinde)

| Komut | Sonuç |
|---|---|
| `npm run test` | **262/262 dosya, 4869/4869 test PASS** (75.24s) — final-inceleme düzeltmesi (`44b2131d`, +1 test) sonrası yeniden koşuldu: **262/262 dosya, 4870/4870 PASS** |
| `npm run lint` | **Temiz** — `eslint .` + `eslint ../../packages/shared`, sıfır hata/uyarı çıktısı |
| `npm run build` | **Temiz** — `tsc --noEmit` sıfır hata + `vite build` başarılı (851ms); tek çıktı Vite'ın standart >500kB parça uyarısı (`exceljs`/`analytics`/`index` gibi G42 kapsamı DIŞI önceden var olan parçalar) — hata değil |

Üçü de kırmızısız bitti; kapanış bu koşulla ilan edilebilir durumda.

### 9.3 Ertelenen minor'ların özeti (kategori bazında)

Tam liste (dosya:satır düzeyinde) SDD defterinde (`progress.md`, her görev satırının altında
"minor (deferred)" etiketiyle) kayıtlı; burada kalıcı bir özet:

- **a11y takipleri:** Beni-hatırla checkbox'ının `min-h-touch` isabet alanı daraldı (T8);
  form-field hata + `describedby` çift duyuru riski çok-alanlı formlarda (T9); reset/invite'ta
  iki şifre-göster toggle'ı aynı erişilebilir adı taşıyor, rotor gezinmesinde ayrım yok (T12);
  O5 yüzeyinin (`autoComplete`/`username`/sr-only) kilitleyici testi yok (T13); MFA odak
  iadesinin RED kanıtı ve ikiz-alan odak davranışı testsiz (T14); kilit/enumeration testleri
  tekil `findByRole('alert')`e yaslı, çoklu-alert senaryosunda kırılgan (T9, T16).
- **Test-kapsamı boşlukları:** invite'ın yeni inline hata bölgesi ve reset-password testsiz
  (T3); `guvenliFrom`'un üretici tarafı (guard → `state.from`) entegrasyon testi yok (T4);
  deep-link önceliği (`if (!from)`) kilitlenmemiş (T6); forgot/register'ın bekleme dalları ve
  mobil rozet yerleşimi (`lg:hidden`) görsel/testsiz kaldı (T9, T11); sayaç bileşeninin
  yeniden-kurulum ve interval-sürüklenme senaryoları kilitlenmedi (T15).
- **Ölü `animate-nabiz`:** T11 ile son canlı tüketici kalktı; utility hâlâ `app.css`'te tanımlı
  ve `tokens.test`'te canlı tutuluyor — silme kullanıcı onayı ister, ayrı takip kartı.
- **Showcase bayat etiketi — KAPANDI (final inceleme, `44b2131d`):** `dev/showcase/
  tokens-section.tsx:33,275` ve `app.css:9` özet satırı T10 sonrası eski accent `#059669`'u
  göstermeye devam ediyordu; final tüm-dal incelemesinin düzeltme turunda üçü de `#047857`
  değerlerine çekildi. Kalıcı öneri (açık): showcase gösterim değerlerini token'lara bağlayan
  parite bekçisi yok — bir sonraki token değişiminde aynı bayatlama tekrar edebilir.
- **`FormHata` kalıbı gözlemleri:** Bileşen 3 ekranda 3 farklı yerleşim/aralık varyantıyla
  kullanılıyor (forgot dış sarmalayıcı, invite iç sarmalayıcı, register/reset düz) — tek kalıba
  çekilmeli (T3); sunucu hatası bazı akışlarda mod değişiminde temizlenmiyor, bayat hata ekranda
  kalabiliyor (T14, invite'ta da aynı zaaf); kalıp aria-invalid/aria-describedby'ı input'a
  bağlamıyor — genel gözlem (T14).
- **'2026–2027' yinelenmesi — KAPANDI (kullanıcı kararı 2026-09-01):** Panelde eğitim yılı rozeti ile kayıt çipi
  yan yana aynı yıl aralığını iki kez gösteriyor (T11). KARAR ALINDI (kullanıcı, 2026-09-01):
  çip 'Kayıtlar açık' metnine indirildi — yinelenme kalktı (K-G42-4 revizyonu).

### 9.4 🔒 Kullanıcı adımları (kapanış sonrası)

1. **İki-tema görsel tur** — `/login` + `/dev/showcase` + tüm auth ekranları (register, forgot,
   reset, invite, MFA doğrulama) açık VE koyu temada gözle kontrol edilmeli. Showcase'teki
   eski **bayat `#059669` etiketi** final incelemede düzeltildi (`44b2131d`) — turda accent
   kartının artık `#047857` / AA değerlerini gösterdiği teyit edilmeli.
2. **Prod'da rate-limit mesajının gerçek dumanı** — T1'in `over_request_rate_limit` Türkçe
   mesajı yalnız birim testle doğrulandı; prod'daki gerçek `sign_in_sign_ups` limitine
   (config.toml `30/5dk`, IP-başına) çarpılarak ekranın gerçekten bu metni gösterdiği
   canlıda teyit edilmeli.
3. ~~**K-G42-3 canlı davranış teyidi**~~ — DÜŞTÜ: K-G42-3 2026-09-02'de G44 ile GERİ ALINDI
   (kapı hedefi belirler; platform girişi `/admin/login`). Canlı duman artık G44'ün
   listesindedir (spec §9).
4. **Prod register-enumeration davranışı DOĞRULANMADI** — T16/T17'de kayıt altına alınan
   bilinçli sapma (K-G42-2), prod'da `Confirm email` AÇIK olduğu için GoTrue'nun kendi
   obfuscation'ı devreye girip aradaki farkı gizliyor olabilir; bu, kararı geçersiz kılmaz,
   yalnız doküman dürüstlüğü notu — gerçek davranış prod'da ayrıca duman testiyle görülmeli.
5. **Turnstile'lı forgot dönüş akışının dumanı** — T15'in düzeltme turu (bayat token'ın
   forgot-dönüşünde sıfırlanması) yalnız birim testle kanıtlandı; prod captcha'sıyla uçtan
   uca bir kez denenmesi tek-kullanımlık ilkenin gerçekten koruduğunu gösterir.
6. Paylaşılan tablette çıkış → FARKLI hesapla deep-link girişi turu (I1 düzeltmesi
   sonrası canlı doğrulama).

### 9.5 Karar kayıtları özeti

- **K-G42-1** (açık tema `natural-accent` AA koyulaştırması) — uygulandı, T10.
- **K-G42-2** (register enumeration'ın bilinçli sapma olarak kabulü) — uygulandı ve
  belgelendi, T16/T17; prod doğrulaması §9.4 madde 4'te 🔒.
- **K-G42-3** (platform_admin girişte otomatik `/admin`) — uygulandı (T6), **2026-09-02'de
  G44 ile GERİ ALINDI** (kullanıcı kararı K-G44-1 "kapı hedefi belirler"; mekanizma dosyaları
  silindi). Bkz. teknik-mimari.md §5.3 ve §19.
- **K-G42-4** (mobil ön-kayıt bağlantısı + rozet metni revizyonu) — uygulandı, T11; ilgili
  ama AYRI duran '2026–2027 yinelenmesi' konusu §9.3'te 2026-09-01'de 'Kayıtlar açık'
  kararıyla KAPANDI.
- **Plan-metni düzeltmeleri:** T4'te `guvenliFrom`'un backslash/kontrol-karakteri sertleştirmesi
  (plan kodu eksikti, spec'in açık-yönlendirme kapısı amacı bağlayıcı sayıldı); T17'de
  teknik-mimari.md'nin iki hatalı cümlesi (davet akışının ayrı token/EF kullanması, enumeration
  cümlesinin prod-koşuluyla sınırlanması) düzeltildi — ikisi de kod davranışını değil, yalnız
  doküman doğruluğunu etkiledi.
- **Final tüm-dal incelemesi (2026-09-01):** verdict "With fixes" — 0 kritik; tek düzeltme
  dalgası (`44b2131d`) çıkışta sessionStorage giriş-işaretlerinin temizlenmesini (I1 —
  görevler-arası etkileşim: MFA-kesintili giriş + tablet devri bayat işaret bırakabiliyordu),
  bayat accent etiketlerini (I3), hayalet O1 atfını, Beni-hatırla isabet alanını ve FormField
  `role="alert"` sözleşmesinin teknik-mimari §9.3 karar kaydını kapattı; scoped re-review
  7/7 ADDRESSED, tam süit 4870 PASS.

**Bilinçli kapsam DIŞI listesinin akıbeti** (plan §"Bilinçli kapsam DIŞI"): parent `/` hop'u,
`nav-aktiflik.ts` fail-open varsayılanı, `RequireOrg` hata dalı, ölü sözlük metinleri, KVKK/güven
bloğu (G43 adayı), a11y otomasyonu (axe/Playwright) ve O9 (`/verify-email` çıkmazı, prod ayarı
🔒) — bu G42 planında BİLEREK ele alınmadı; hiçbiri T1-T18 sırasında dolaylı olarak da
kapatılmadı, hepsi ayrı kart/karar adayı olarak AÇIK kalıyor.

G42 giriş refactoring'i bu kapanışla TAMAMLANDI. Sonraki adım §9.4'teki 🔒 kullanıcı
adımlarının yürütülmesi ve §9.3'teki ürün kararı adayının kullanıcıya sorulmasıdır.
