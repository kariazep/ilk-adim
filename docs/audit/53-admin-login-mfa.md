# 53 — `/admin/login` 2FA'lı platform yöneticisi reddi Kapanış Raporu

**Tarih:** 2026-09-06 · **Dal:** `dev` (feature dalı AÇILMADI; kod + doküman aynı seri).
**Görev kartı:** `docs/gorev-kartlari/G53-admin-login-mfa.md`
**Öncül:** G52 kapsam dışı bulgusu (yerelde üretildi); G48 (`docs/audit/48-onboarding-mfa-yarisi.md`) aynı kök neden.
**Plan:** `docs/superpowers/plans/2026-09-06-g53-admin-login-mfa.md`
**Kanıt kaynakları:** kod okuması (dosya:satır aşağıda), `node_modules` kaynakları, pgTAP 66, üç Opus denetçi + sentez iş akışı (`wf_ac823a73-2bc`).

## §1 Belirti

Doğrulanmış TOTP faktörü olan (iki aşamalı doğrulaması açık) bir platform yöneticisi
`/admin/login`'de doğru e-posta + şifre girince **"Bu giriş yalnız platform ekibine
açıktır."** mesajını alır ve oturumu kapatılır. Aynı hesap `/login` → kod ekranı
(`/auth/dogrulama`) → `/admin` yolundan sorunsuz girer. G52 turunda yerelde üretildi
(kapsam dışı bulgu olarak kaydedilmişti); canlıda 2FA açık bir operatör hesabı kendi
kapısından giremez.

## §2 Kanıt

> Not: 1-4 numaralı halkalar TANI ANINDAKİ (2026-09-06, düzeltme öncesi — commit
> `63f1907f` HEAD'i) `admin-login.tsx` durumuna aittir; `git show 63f1907f:apps/web/src/
> routes/auth/admin-login.tsx` ile doğrulandı. Düzeltme (`be8f4be3`) sonrası bu davranış
> artık YOKTUR — güncel kod ve satır numaraları §5'tedir.

1. `apps/web/src/routes/auth/admin-login.tsx:88-105` (düzeltme öncesi) — `signInPlatform`
   (düz `signInWithPassword`) döner dönmez `fetchIsPlatformAdmin(userId)` çağrılır. Arada
   AAL kontrolü YOK; dosya `supabase`'i hiç import etmiyordu.
2. `supabase/migrations/20260817110000_g25_mfa_aal_politika.sql:113-116` — RLS'li HER
   public tabloya RESTRICTIVE `mfa_aal2_kapisi` politikası: `coalesce(jwt.aal,'aal1')=
   'aal2' OR NOT mfa_dogrulanmis_faktor_var()`. `profiles` kapsamdadır (RLS
   `20260727214711_platform.sql:184`'te, politikadan ~3 hafta ÖNCE açılmış). Faktörlü
   kullanıcı için aal1 JWT ile ifade FALSE → satır görünmez → hata değil **0 satır**.
3. postgrest-js `maybeSingle` (`apps/web/node_modules/@supabase/postgrest-js/dist/
   index.mjs:403-415`) — `} else if (data.length === 1) data = data[0]; else data = null;`
   — 0 satırda `{ data: null, error: null }` döner (yalnız >1 satırda PGRST116 hatası).
4. `apps/web/src/hooks/use-platform-admin-self.ts:24-25` — `if (error) throw new
   Error('bilinmeyen');` / `return data?.is_platform_admin === true;` → `error` atanmadığı
   için atlanır, `data` `null` olduğundan `false` döner → `admin-login.tsx` bayrak `===
   false` dalı → `signOut()` + `adminGiris.yetkisiz` (`features/auth/messages.ts:102`:
   `'Bu giriş yalnız platform ekibine açıktır.'`).

`supabase/tests/database/66_mfa_aal_politika.sql` **Y1** (satır 77-80): "U1 (faktörlü)
aal1 JWT ile `children`'da 0 satır görür" — bu politikanın asıl zorlama kanıtı; **assert
11** (satır 145-148): "RLS açık HER public tabloda `mfa_aal2_kapisi` RESTRICTIVE politikası
var" — `profiles` dahil tüm RLS'li tabloları evrensel olarak kapsadığının kanıtı.

**Çalışan emsal:** `/login` → `RedirectIfAuth` → `/` → `RequireAuth` → `MfaChallengeGate`
(`routes/mfa-gate.tsx:44-65`) veri sorgusundan ÖNCE AAL'e bakar, `aal1→aal2` ise
`/auth/dogrulama`'ya `state.from` ile yollar; kod sonrası `dogrulama.tsx:113`
`await queryClient.resetQueries({ queryKey: ['user'] })` + `navigate(from ?? '/', …)`.

## §3 Kök neden zinciri

1. Doğrulanmış TOTP faktörü olan platform yöneticisi `/admin/login`'de doğru e-posta +
   şifre gönderir; `signInPlatform` başarıyla döner — oturum JWT'si **aal1**'dir (kod
   henüz doğrulanmamış).
2. (düzeltme öncesi) Kapı AAL'e hiç bakmadan hemen `fetchIsPlatformAdmin(userId)`'i
   çağırır.
3. `fetchIsPlatformAdmin`, `profiles` tablosuna `.eq('id', userId).maybeSingle()` sorgusu
   atar.
4. `profiles` RLS'i RESTRICTIVE `mfa_aal2_kapisi` politikasının kapsamındadır; ifade
   faktörlü kullanıcı için aal1 JWT'de **FALSE** değerlendirilir.
5. Politika FALSE → PostgREST'e satır hiç dönmez: hata değil, **0 satır**.
6. `maybeSingle`, 0 satırda `{ data: null, error: null }` döner (yalnız >1 satırda hata
   üretir).
7. `fetchIsPlatformAdmin`, `error` olmadığı için `if (error) throw` dalını atlar;
   `data?.is_platform_admin === true` ifadesi `null?.…` üzerinden **`false`** döner.
8. `admin-login.tsx` bayrak `=== false` dalına girer: `signOut()` çağrılır ve
   `adminGiris.yetkisiz` ("Bu giriş yalnız platform ekibine açıktır.") mesajı gösterilir —
   hesap platform yöneticisi OLMASINA rağmen "bayraksız" sanılır.

## §4 Elenen hipotezler

- "Bayrak hesapta yok" — elendi: aynı hesap `/login` → `/admin` yolundan sorunsuz geçiyor,
  yani `is_platform_admin=true` DB'de gerçekten kayıtlı.
- "Hata/izin dalı" — elendi: belirti metni tam olarak `adminGiris.yetkisiz`'dir,
  `adminGiris.dogrulanamadi` (hata dalının mesajı) DEĞİLDİR.
- "`RequireAuth` yarışı: `navigate` anonim oturumu görüyor" — elendi: auth-js
  `_notifyAllSubscribers` `signInWithPassword` `return`'ünden ÖNCE `await` edilir; bugünkü
  bayrak-`true` dalı zaten aynı kalıpla `/admin`'e gidiyor ve canlıda çalışıyor.
- "aal1 penceresinde `platformAdminSelfKey`'e `false` yazılır" — elendi: bu anahtara
  yazan tek yerler (`guards.tsx` `RequireOrg`/`RequirePlatformAdmin`) `MfaChallengeGate`
  çocuğudur (aal2'de çalışır); `use-organization.tsx:104` yalnız OKUR, yazmaz.
- "`captchaSifirla()` gerekli" — elendi: `navigate` sayfayı unmount eder, Turnstile
  widget cleanup'ı (`turnstile-widget.tsx:122-129`) yeni ziyarette taze widget kurar.

## §5 Düzeltme

**Seçenek A — bayrak sorgusundan ÖNCE AAL (frontend; DB/EF/migration SIFIR).**
`apps/web/src/routes/auth/admin-login.tsx` içinde `signInPlatform` başarıyla dönünce,
"Bayrak kapısı" bloğundan ÖNCE (şimdi satır 112-140), `supabase.auth.mfa.
getAuthenticatorAssuranceLevel()` **try/catch içinde** çağrılır; `aal.currentLevel==='aal1'
&& aal.nextLevel==='aal2'` ise bayrak sorgusu ATILMADAN `navigate('/auth/dogrulama',
{ replace: true, state: { from: hedef } })` ile kod ekranına gidilir ve `return` edilir.
Kod sonrası `dogrulama.tsx` `from`'a (= `hedef`) döner; `RequirePlatformAdmin` bayrağı
**aal2** JWT ile taze okur. Faktörsüz hesaplar için bugünkü bayrak kapısı (true → önbellek
+ hedef; false → `signOut` + dürüst mesaj; hata → `signOut` + "doğrulanamadı") AYNEN kaldı.

Uygulanan denetçi revizyonları:
- **R1 (BLOKER):** `getAuthenticatorAssuranceLevel()` çağrısı try/catch içinde — auth-js
  `getSession()` kilit zaman aşımını FIRLATABİLİR; try/catch olmasaydı
  `onSubmit={(e) => void onSubmit(e)}` reddi yutar, `asama` `'kontrol'`de kalır, düğme
  sonsuza dek "yükleniyor" görünürdü. Hata/throw → `aal = null` → bayrak yoluna düş
  (fail-open; bayrak kapısı zaten fail-closed).
- **R2 (BLOKER):** `admin-login-turnstile.test.tsx`'e AAL mock'u ve yeni bir senaryo
  eklendi — bu dosya 4 testte gerçekten submit ediyor ve `lib/supabase`'i mock'lamıyordu
  (gerçek `GoTrueClient` kuruluyordu); artık deterministik.
- **R3:** Kod yorumunda "ağ yok" mutlak ifadesi KULLANILMADI — `docs/audit/48-
  onboarding-mfa-yarisi.md` §8(b)'deki nüansa ("süresi dolmuş token'da tek yenileme
  turu") atıfla yazıldı.
- **R5:** MFA dalında `platformAdminSelfKey`'e YAZILMAZ — bu anahtar
  `dogrulama.tsx`'in `resetQueries(['user'])` kapsamı DIŞINDADIR; testte
  `queryClient.getQueryData(platformAdminSelfKey('u1'))` `toBeUndefined()` ile kilitlendi.
- `captchaSifirla()` MFA dalına EKLENMEDİ — `navigate` unmount eder, widget cleanup yeni
  ziyarette taze widget kurar (yorumla belgelendi).

**K-G53-1 (kullanıcı kararı 2026-09-06 = (a), bağlayıcı):** 2FA'sı açık ama platform
ekibinden OLMAYAN hesap `/admin/login`'e şifre girerse kod ekranını görür, doğrular ve
`RequirePlatformAdmin` (`guards.tsx:399`) onu sessizce `/`'e (okulu varsa okul paneline,
yoksa `/no-organization`) atar. K-G44-4 dürüst mesajını GÖRMEZ, oturumu bu kapıda
KAPATILMAZ. Kapı mesajı yalnız FAKTÖRSÜZ hesaplarda görünür — asimetri bilinçlidir;
güvenlik etkisi 0 (gerçek kapılar `mfa_aal2_kapisi` + DEFINER RPC STRICT aal2 + EF).

Reddedilen seçenekler:
- **(b)** `RequirePlatformAdmin`'in false dalının `/admin/login`'e mesajla dönmesi —
  reddedildi: G44'ün "oturumlu okul kullanıcısı sessizce paneline döner" sözleşmesini
  bozar ve `guards.tsx`'e (kapsam dışı dosya) dokunmayı gerektirirdi.
- **(c)** Seçenek B — DEFINER RPC ile aal1'de bayrak okumak — reddedildi: migration + G40
  üçlü revoke + pgTAP + grant bekçisi gerektirir ve "faktörlü kullanıcı aal1'de HİÇBİR
  veriyi okuyamaz" değişmezini zayıflatır.

**Commit'ler:**
1. `63f1907f` — docs(auth): görev kartı + uygulama planı.
2. `be8f4be3` — fix(auth): AAL kapısı, `admin-login.tsx` + `admin-login.test.tsx` (6 yeni
   test, 20/20).
3. `f93afdb5` — test(auth): `admin-login-turnstile.test.tsx` AAL mock'u + 1 yeni test
   (6/6).
4. `cecc17dd` — docs(auth): teknik-mimari §5/§5.3/§11.1, G44 spec §5/§9/§11/§12, audit 48
   §3/§8(b) senkronu.
5. `710db665` — docs(audit): bu rapor + kart KAPANDI.
6. `6a0b7619` — docs(audit): final inceleme düzeltmeleri (bundle gerekçesi, K-G53-2 takip
   notu).
7. bu doküman temizliği commit'i — docs(audit): commit envanteri + canlı sevkiyat kaydı,
   `mfa-gate.tsx:72` atfı, ondalık ayracı, plan :572 bundle notu.

## §6 Test kanıtı

### Hedefli vitest (3 dosya) — taban 35 → 42

```
cd e:/Proje/Kayıt/apps/web && npx vitest run tests/routes/admin-login.test.tsx tests/routes/admin-login-turnstile.test.tsx tests/routes/auth-h1-sozlesmesi.test.tsx
```

```
 Test Files  3 passed (3)
      Tests  42 passed (42)
   Duration  10.84s
```

42 = 35 (taban) + 6 (Görev 1, `admin-login.test.tsx` `describe('G53 — AAL kapısı')`) + 1
(Görev 2, `admin-login-turnstile.test.tsx`) — beklenen sayıyla birebir örtüşüyor.

### `npm test` (tam süit) — dosya/test sayısı, süre

```
cd e:/Proje/Kayıt/apps/web && npm test
```

```
 Test Files  282 passed (282)
      Tests  5424 passed (5424)
   Duration  93.27s
```

Tamamı PASS; çıktıdaki iki `Not implemented: navigation to another Document` satırı jsdom'un
bilinen, G53'ten bağımsız gürültüsüdür (test başarısızlığı üretmedi).

### `npm run lint` — 0

```
cd e:/Proje/Kayıt/apps/web && npm run lint
```

Çıktı boş (`eslint . && eslint ../../packages/shared`) — **0 hata/uyarı**.

### `npm run build` + `npm run check:bundle` — entry gzip KB (G52 242.12 ile karşılaştır)

```
cd e:/Proje/Kayıt/apps/web && npm run build
```

Derleme **1.01s**'de temiz tamamlandı (`exceljs.min-*.js` 500 KB üstü chunk uyarısı G53'ten
ÖNCE de vardı — kapsam dışı, davranış değişmedi).

```
cd e:/Proje/Kayıt/apps/web && npm run check:bundle
```

```
  Toplam (ilk yükleme) : 242.22 KB
  Bütçe                : 260.00 KB

[check-bundle-budget] BAŞARILI: ilk yükleme JS toplam gzip boyutu (242.22 KB) bütçe içinde (<= 260.00 KB).
```

G52 ölçümü **242.12 KB** idi; yeni ölçüm **242.22 KB** — fark **+0.10 KB**. `check:bundle`
yalnız entry + `modulepreload` chunk'larını gzip ile ölçer, lazy chunk'ları HİÇ saymaz
(`apps/web/scripts/check-bundle-budget.mjs`). `lib/supabase` zaten eager grafikte
olduğundan modül taşınmadı; +0.10 KB'lik kayma `admin-login-*.js` lazy chunk'ının içerik
hash'i değiştiği için entry içindeki dinamik-import yolunun/preload bağımlılık dizisinin
değişmesinden ve buna bağlı gzip sınır etkisinden ibarettir (242 KB üzerinde %0.04; bütçe
boşluğu 17.78 KB). Plan (bağlayıcı) "aynı ±0.1 KB" der; ölçüm toleransın sınırında,
aşımda değil — aksiyon gerektirmez.

## §7 Sevkiyat sonrası 🔒 kullanıcı adımları

**Sevkiyat kaydı (2026-09-06):** `git push origin dev` (6a0b7619) → CI run 33999031509 SUCCESS
(`npm run test` adımı ~22 dk, önceki koşularla aynı bant) → PR #125 dev→main merge commit
`bde665eb` (main ağacı == dev ağacı) → saas-deploy run 34000007145 SUCCESS (2 dk 08 sn) → ajan
dumanı: `/login` `/admin/login` `/on-kayit` `/admin` HTTP 200; `index-CjW2HT1R.js` →
`admin-login-Bu2IrywX.js` chunk'ı `/auth/dogrulama` + `getAuthenticatorAssuranceLevel` + `aal2`
içeriyor (AAL kapısı canlıda). Aşağıdaki üç adım oturumlu duman — ajan yapamaz.

1. 2FA'lı platform yöneticisiyle `/admin/login` → `/auth/dogrulama` → kod → `/admin`.
2. Faktörsüz platform yöneticisiyle `/admin/login` → `/admin` → MFA kurulum ekranı (mevcut
   G43 davranışı, gerileme değil).
3. 2FA'lı bayraksız hesapla `/admin/login` → kod → sessizce okul paneli (K-G53-1
   beklenen).

## §8 Kapsam dışı bulgular

- `dogrulama.tsx:166` ters-guard `from`'u değil sabit `/`'i kullanır — nadir yarışta
  (token yenilenmesi, başka sekmede faktör silinmesi) platform yöneticisi `/admin` yerine
  okul paneline düşer.
- `dogrulama.tsx:81` yalnız `totp.length`'e bakar; gAAL `nextLevel==='aal2'` her
  `verified` faktörü sayar — TOTP'siz ama başka faktörlü hesap `'bos'` ekranında kalır
  (`/login` yolunda da mevcut).
- `guards.tsx:403` `RequirePlatformAdmin`'in `'dogrulama'` dalı `state.from` taşımaz — ölü
  dal (`MfaChallengeGate` önce yakalar), belgeli savunma katmanı.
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
- Uygulama sırasında yeni kod bulgusu gözlenmedi; final inceleme yukarıdaki takip adayını
  ekledi.
