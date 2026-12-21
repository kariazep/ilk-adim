# 48 — Onboarding × MFA Yarışı (Mükerrer Okul) Denetim Raporu

**Tarih:** 2026-09-05 · **Dal:** `dev` (dal politikası — feature dalı AÇILMADI)
**Plan:** `docs/superpowers/plans/2026-09-05-g48-onboarding-mfa-yarisi.md`
**Kapsam:** Task 1-6 kodu + Task 7 bu rapor · Ayrı görev kartı dosyası YOK (hata düzeltmesi)

**Commit zinciri (`dev` dalı — Task 1-6'nın kodu ve doküman commit'leri; bu raporun
kendi commit'leri kendine atıf olacağından listelenmez):**

```
e345c6e7 docs(mimari): G48 — 2FA giriş sırası ve tek-okul kuralı (§11.1 #2/#5)
9f9207b8 fix(onboarding): G48 — zaten_uye 409 + Türkçe mesaj + sihirbaz panele döner
9cd57797 fix(onboarding): G48 — create_organization_with_setup tek-okul kilidi (zaten_uye) + pgTAP
48afc894 fix(onboarding): G48 — üyeliği olan kullanıcı kurulum sihirbazına giremez (ilk mount kapısı, fail-closed hata)
68e5a7bf fix(giris): G48 — Task 2 düzeltme turu 1 — hata ekranı yapılamayan 'çıkış yap' yönergesini vermez
9181f166 fix(giris): G48 — RequireOrg üyelik sorgusu hatasını 'okul yok' saymaz (fail-closed hata ekranı)
12577124 fix(giris): G48 — MFA doğrulaması sonrası kullanıcı-kapsamlı önbellek sıfırlanır (aal1'de zehirlenen boş üyelik listesi)
4abfbbaa docs(onboarding): G48 — onboarding × MFA yarışı uygulama planı (4 katman + canlı temizlik)
```

Not: Plan dosyasındaki "yedi G48 commit'i" ifadesi bayattır — Task 2'nin düzeltme
turu (`68e5a7bf`) ve plan commit'i (`4abfbbaa`) o sayıma dahil değildi. Plan dosyası
bu görevin kapsamı dışında olduğundan düzeltilmedi.

---

## §1 Belirti

İki faktörlü kimlik doğrulama — **2FA / TOTP** (Time-based One-Time Password —
telefon uygulamasından üretilen 6 haneli tek kullanımlık kod) — açık bir kurucu
hesap, **her girişte** "okulun yok" ekranına düşüyor, ardından "Okulunu Kur"
sihirbazı açılıyor ve kullanıcı — kendi okulu zaten varken — **yeni bir okul daha**
kuruyor. Canlı ortamda aynı hesaba bağlı **4 okul** birikmiş; kullanıcının normalde
gördüğü (ve gerçekten kullandığı) okul **0 sınıflı**, gerçek 6 sınıf ise başka bir
mükerrer okulun altında kalmış.

## §2 Kanıt

Aşağıdaki tüm kalemler Faz 1'de **ölçülmüş** kanıttır (Sonnet'in bu görevde yeniden
üretmesi gerekmedi — Task 1-6'yı yürüten önceki oturumdan devralındı, kart bunları
"ÖN DURUM" olarak aynen taşımasını istiyor).

**a) Canlı DB simülasyonu** (`postgres` rolüyle `set local role authenticated` +
claims enjekte edilerek): aynı kullanıcı için

| Oturum durumu | `organization_members` sorgu sonucu |
|---|---|
| aal1 (2FA henüz doğrulanmamış) | **0 satır** |
| aal2 (2FA doğrulanmış) | **4 satır** |

RLS (Row Level Security — satır bazlı erişim kontrolü) politikası oturumun
**aal2**'ye (ikinci faktörle yükseltilmiş oturum seviyesi) çıkmasını şart koşuyor;
aal1'de sorgu **hata vermiyor**, sessizce boş dönüyor.

**b) Canlı `edge_logs` dizisi** — iki ayrı tarihte **birebir aynı** desen:

- **2026-09-03 07:32–07:33**: `POST /auth/v1/token` (şifre+kod ile giriş) →
  `GET /rest/v1/organization_members?…` (aal1 JWT'siyle, **boş** döner) →
  `manage-mfa` (Edge Function — TOTP kodunun sunucu tarafı doğrulaması) →
  `profiles?select=is_platform_admin` + `rpc/get_my_suspended_orgs` (bu ikisi
  `RequireOrg`'un **yalnız üyelik listesi boşken** attığı sorgular) →
  `functions/v1/create-organization` → **yeni okul oluşur**.
- **2026-08-27 17:20**: aynı dizi, aynı sıra.

**c) `organizations` tablosu** — aynı kullanıcıya bağlı **4 okul**:

| Tarih | Sınıf sayısı | UUID | Not |
|---|---|---|---|
| 2026-08-18 | 0 | `1e88968d-b912-4aa4-9ce5-21d56949db5f` | **korunan okul** — kullanıcının panelde gördüğü ve fiilen kullandığı okul |
| 2026-08-20 | **6 sınıf** | `1f9ddd7e-7d7f-48fd-9481-6649c6fdc5ff` | kullanıcının gerçek verisi burada |
| 2026-08-27 | — (ölçülmedi) | `56baa1b2-f67e-45c4-8b83-458317751a6f` **veya** `6f90b403-fba1-4fd3-ae13-b7bd2afd0173` (kesin eşleme elimizdeki kanıtta yok) | mükerrer |
| 2026-09-03 | — (ölçülmedi) | `56baa1b2-f67e-45c4-8b83-458317751a6f` **veya** `6f90b403-fba1-4fd3-ae13-b7bd2afd0173` (kesin eşleme elimizdeki kanıtta yok) | mükerrer |

Kullanıcının panelde gördüğü ve fiilen kullandığı okul ise **`1e88968d-b912-4aa4-9ce5-21d56949db5f`**
(`location_id` = `f5006544-377a-4746-a9d3-279006f075b1`) — bu okulda **0 sınıf** var.
2026-08-27 ve 2026-09-03 tarihli iki mükerrer okulun (`56baa1b2…` / `6f90b403…`)
hangisinin hangi tarihe karşılık geldiği elimizdeki kanıtta **açık değil**; bu rapor
o eşlemeyi tahmin etmez.
Aynı şekilde **`56baa1b2…` ve `6f90b403…` okullarının sınıf sayısı da ölçülmedi** —
elimizdeki kanıt yalnız korunan okulun (0) ve `1f9ddd7e…`'nin (6) sayısını veriyor.
Kurulum sihirbazı sınıf de oluşturabildiğinden bu iki okul için sıfır **VARSAYILMAZ**;
§7'nin temizlik adımı bunları `cancelled` yaptığından, orada ek bir sayım şarttır.

**d) React Query davranışı (query-core kütüphanesi):**

- `resetQueries` → `query.reset()` çağırır → girdiyi `status:'pending'`,
  `data:undefined`'a döndürür ve **aktif kullanılan sorguları yeniden çeker**.
- `invalidateQueries` → mevcut `data:[]`'i **korur** (`isPending` `false` kalmaya
  devam eder) — bu, `RequireOrg`'un "üyelik yok" kararını **çözmezdi**.

## §3 Kök neden zinciri

1. `OrganizationProvider` üyelik sorgusunu, oturum durumu `authenticated` olur
   olmaz tetikler
   (`apps/web/src/hooks/use-organization.tsx:80-84`, `enabled: sessionStatus === 'authenticated'`).
2. 2FA açık bir kullanıcı için şifre girişinden hemen sonraki bu an, JWT'nin henüz
   **aal1** (birinci faktör — yalnız şifre) seviyesinde olduğu andır; kod
   doğrulaması henüz yapılmamıştır.
3. `mfa_aal2_kapisi` adlı **restrictive RLS politikası**
   (`supabase/migrations/20260817110000_g25_mfa_aal_politika.sql`) `public`
   şemasındaki tüm kullanıcı-kapsamlı tabloları aal1 JWT'si altında **boşaltır**.
4. Bu boşalma bir **hata değil, 0 satırlık başarılı sonuçtur**
   (`fetchMemberships`, `apps/web/src/hooks/use-organization.tsx:50-68`).
5. React Query önbelleği bu girdiyi `[]` ile **"başarılı" olarak zehirlenmiş**
   şekilde tutar (`staleTime` 30 saniye, `refetchOnWindowFocus` kapalı,
   `OrganizationProvider` hiç unmount olmuyor — yani bu bayat girdi kendiliğinden
   asla tazelenmiyordu).
6. Kullanıcı 6 haneli kodu girer; `/auth/dogrulama` sayfası `mfaDogrula`'yı çağırır
   → bu, Edge Function `manage-mfa` (`action:'verify'`) ile sunucu tarafı
   doğrulaması yapar, ardından `supabase.auth.setSession(...)` çağırır — JWT artık
   **aal2**'dir. Ama G48 öncesinde bu yükseltmeden sonra **kimse** 4. maddedeki
   zehirlenmiş önbellek girdisini yenilemiyordu.
7. `RequireOrg` (`apps/web/src/routes/guards.tsx`) bu bayat boş listeyi
   "kullanıcının hiç okulu yok" sayar → `/no-organization`'a yönlendirir.
8. Kullanıcı "Okulunu Kur" düğmesine basar → **her girişte yeni bir okul kurulur**.

> **G53 (2026-09-06):** aynı kök neden (aal1 → 0 satır → yanlış "yok" yorumu)
> `/admin/login`'in bayrak sorgusunda da vardı — `docs/audit/53-admin-login-mfa.md`.

## §4 Yanlış hipotezler (elenenler)

Faz 1'de değerlendirilip **kanıtla elenen** üç yaklaşım:

**(a) `MFA_CHALLENGE_VERIFIED` olayına bağlanmak.** auth-js kütüphanesinin (sürüm
2.110.9, `apps/web/node_modules/@supabase/auth-js`) kaynağında bu olay **yalnız
bir yerde**, `GoTrueClient.js:4817`'de yayılıyor — ve o yol `challengeAndVerify`
(2FA'yı **kurma/kapatma** akışı), giriş sırasındaki kod doğrulaması **değil**. Giriş
akışı `setSession`'ı kullanıyor; bu olay giriş yolunda **hiç tetiklenmiyor** — ölü
bağlantı noktası olurdu.

**(b) `SIGNED_IN` olayına bağlanmak.** `mfaDogrula`'nın `setSession` çağrısı gerçekten
`SIGNED_IN` yayıyor (`GoTrueClient.js:3018`, `_setSession` içinde
`await this._notifyAllSubscribers('SIGNED_IN', session);`). Ama aynı olay
`_recoverAndRefresh` (`GoTrueClient.js:4005` → `:4076` ve `:4091`) yolundan da
yayılıyor — yani **her sekme-görünür olma / oturum kurtarma geçişinde** de gelir.
Olay adının kendisi "bu bir MFA yükseltmesiydi" bilgisini taşımıyor; olay adına
bağlanmak yanlış zamanlarda da tetiklenip gereksiz sıfırlamalara ya da (daha kötüsü)
güvenilmez bir sinyale yol açardı. Bu yüzden reset, olay dinleyicisi yerine
yükseltmenin **tek kesin noktası** olan `dogrulama.tsx`'in içine, `mfaDogrula`'nın
hemen ardına kondu.

**(c) `invalidateQueries` yeterlidir.** **Değil.** §2(d)'de gösterildiği gibi
`invalidateQueries` var olan `data: []`'i korur; `isPending` `false` kalmaya devam
eder. `RequireOrg` yine "okul yok" görürdü — sorunu **çözmezdi**. Doğrusu
`resetQueries` (`query.reset()` → `status:'pending'`, `data:undefined`, ardından
aktif sorgunun yeniden çekilmesi).

## §5 Düzeltme katmanları (Task 1-5)

Dört katman, yarışın farklı bir yerinde devreye girer — hiçbiri tek başına yeterli
değildir, dördü birlikte hem **istemci tarafı yarışı** kapatır hem **sunucu tarafı
son kilidi** sağlar.

**1) Katman 1 (Task 1) — istemci önbellek sıfırlaması.**
`apps/web/src/routes/auth/dogrulama.tsx:113`:
```ts
await queryClient.resetQueries({ queryKey: ['user'] });
```
`navigate`'ten (satır ~114) **ÖNCE** çağrılır; bağımlılık dizisi
(`apps/web/src/routes/auth/dogrulama.tsx:122`) `[factorId, from, navigate, queryClient]`.
Kök `['user']` anahtarı üç girdiyi birden kapsar: üyelikler (`memberships`),
askıya-alınmış okullar (`suspended-orgs`) ve profil (`profile`). `await` burada
güvenlidir çünkü `mfaDogrula` çoktan dönmüştür (auth kilidi yok); `navigate` veri
gelene dek bekler, bu da guard'da ikinci bir iskelet (skeleton) yükleme flaşı
oluşmasını önler.

**2) Katman 2 (Task 2 + düzeltme turu 1) — `RequireOrg` fail-closed hata dalı.**
`apps/web/src/routes/guards.tsx:103` üyelik sorgusunun `status`'ünü de okur;
`:120`'deki `bosMu` artık **yalnız** `status === 'ready'` iken değerlendirilir
(`const bosMu = status === 'ready' && memberships.length === 0;`) — yani bir sorgu
**hatası** artık asla "üyelik yok" ile karıştırılmaz. `:143-144`:
```ts
if (status === 'loading') return <FullPageLoading />;
if (status === 'error') return <UyelikGuardHatasi onRetry={refetch} />;
```
`UyelikGuardHatasi` (`:251-257`) bir `EmptyState` (`titleAs="h1"` ile — tasarım
sistemi kuralı: her ekranın tek bir `<h1>`'i olur) bileşenidir, metinleri
`route-messages.ts:35-45`'teki `uyelikHatasi` grubundan gelir.

*Metin turu (`68e5a7bf`).* İlk taslak metni "çıkış yapıp yeniden gir" diyordu; bu
**yanlıştı** çünkü `UyelikGuardHatasi`, `RequireOrg`'un **erken dönüşüdür** —
`AppShell`/`Topbar`'dan (çıkış düğmesinin bulunduğu yer) **önce** render edilir, o
an ekranda çıkış düğmesi taşıyan hiçbir ekran (`/no-organization`,
`/organization-suspended`, `/settings`) **mount edilemez**. Yani ekran, yapılamayan
bir eylemi öneriyordu. Düzeltilmiş metin (gerçek hâli, `route-messages.ts:36-44`):
```
baslik     = 'Okul bilgin yüklenemedi'
aciklama   = 'Bağlantıda bir sorun oldu, bu yüzden okul bilgin yüklenemedi.'
tekrarDene = 'Tekrar dene'
```
Kardeş kalıp: `SUBSCRIPTION_METIN.guardHata` (`apps/web/src/features/subscription/messages.ts:29`)
— aynı duruşu (fail-closed, "tekrar dene" tek eylem) paylaşan başka bir guard
metnidir; bu iki metin bilinçli olarak aynı üsluptadır.

**3) Katman 3 (Task 3) — `/onboarding` ilk-mount kapısı.**
`apps/web/src/routes/onboarding.tsx:72-77` `useOrganization()`'ı okur ve
`ilkKarar` adında bir `useState`/`useEffect` **kilidi** kurar — karar
(`'bekliyor' | 'yonlendir' | 'devam'`) **yalnızca sihirbazın ilk mount'unda, üyelik
sorgusu ilk kez `'ready'`'ye geçtiği anda** bir kez verilir; kullanıcı formu
doldururken arka planda üyelik verisi değişse bile (ör. başka bir sekmede okul
kurulmuşsa) sihirbaz kullanıcıyı **ortadan atmaz** — `'done'` adımı bu kilidin
dışındadır ve etkilenmez.
`:134-135`:
```ts
if (ilkKarar === 'yonlendir') return <Navigate to="/" replace />;
if (ilkKarar === 'bekliyor') {
```
`:150`'de `uyelikDurumu === 'error'` durumunda da fail-closed bir `EmptyState`
("Tekrar dene" eylemiyle) gösterilir — sihirbaz, üyelik durumu bilinmeden asla
formu açmaz.

**4) Katman 4 (Task 4+5) — sunucu tarafı tek-okul kilidi.**
`supabase/migrations/20260905120000_g48_onboarding_tek_okul.sql:54`:
```sql
raise exception 'zaten_uye';
```
`create_organization_with_setup` RPC'si (Remote Procedure Call — istemcinin
çağırdığı sunucu tarafı fonksiyon), çağıran kullanıcının **aktif** bir üyeliği
(`organization_members.status = 'active'`) **ve** o üyeliğin bağlı olduğu okulun
`organizations.status <> 'cancelled'` olması durumunda `zaten_uye` (SQLSTATE `P0001`)
istisnası fırlatır. Kontrol **rol fark etmeksizin** işler (owner/admin/teacher/
accounting/parent — hepsi engellenir); `suspended` (askıya alınmış) durumdaki bir
okul üyeliği de engeller, yalnız `cancelled` (iptal edilmiş) durumdaki üyelik
engellemez — bilinçli tasarım, iptal edilmiş bir okulun sahibi yeni okul kurabilir.
Kontrol sırası: önce `v_user is null`, sonra `zaten_uye`, en son `gecersiz_girdi`.

Bu RPC **`SECURITY DEFINER`**'dır (fonksiyonu tanımlayan kullanıcının — genelde
tablo sahibinin — yetkisiyle çalışır, çağıranın RLS kısıtından **bağımsız**) —
dolayısıyla aal1 altında bile çağıranın mevcut üyeliğini **görebilir**. Bu, iki
sekme açık olması, bayat istemci önbelleği ya da doğrudan `/onboarding` URL'sine
gidilmesi gibi tüm senaryolar için istemci tarafından bağımsız, **tek yarış-bağışık
kilittir** — Katman 1-3 kullanıcı deneyimini düzeltir, Katman 4 veri bütünlüğünü
garanti eder.

Edge Function `create-organization` (`supabase/functions/create-organization/index.ts`)
`:63`'te `known` (bilinen hata kodları) listesine `'zaten_uye'`'yi ekler, `:70-71`'de
`code === 'zaten_uye' ? 409 : …` ile HTTP **409 Conflict** döner. İstemci tarafında
`apps/web/src/features/onboarding/messages.ts:79`:
```
hata.zatenUye = 'Bu hesap zaten bir okula bağlı; yeni okul kurulmadı. Genel Durum’a yönlendiriliyorsun.'
```
`:90`'daki `mapOnboardingError` dalı bu mesajı `error.message === 'zaten_uye'`
koşuluyla eşler. Sihirbaz tarafında `catch` bloğu bu hatayı yakaladığında üyelik
listesini `invalidateQueries(membershipKeys.all(userId))` ile tazeler ve sihirbazı
`'zaten-uye'` adımına geçirir — ikinci okul **kurulmamış** olsa da kullanıcı
açıklamalı bir ekranda kalır.

**Takip (final inceleme ÖNEMLİ #1, 2026-09-05).** İlk uygulamada bu dal
`toast.info(...)` ve `navigate('/', { replace: true })` çiftini AYNI senkron blokta
çalıştırıyordu; yönlendirme, `OnboardingPage`'i ve onun YEREL `<Toaster/>` mount'unu
toast DOM'a girmeden söktüğü için (sonner `Observer`'ı eski toast'ı yeni bir aboneye
tekrar yayınlamaz) kullanıcı **hiçbir açıklama görmeden** panele düşüyordu. Artık
`zaten_uye` bir **sayfa içi durum**dur: `WizardStep`'e `'zaten-uye'` eklendi, ekranda
`ONBOARDING_METIN.uyelik.zatenUyeBaslik` / `zatenUyeAciklama` metinli bir `EmptyState`
kalır ve panele geçiş **kullanıcının** "Genel Durum’a git" tıklamasıyla olur.
`hata.zatenUye` ile `mapOnboardingError` dalı Edge Function'ın 409 sözleşmesi olarak
KORUNDU (artık birim testiyle kapılı). Aynı turda iki KÜÇÜK bulgu da kapandı:
`'bekliyor'` dalının `role="status"` `aria-label`'ı sayfa başlığı yerine
`ROTA_METIN.yukleniyor` oldu ve bu dal ana dönüşle aynı dış iskeleti (tema düğmesi +
`<Toaster/>`) kullanıyor.

G40 (2026-08-27, grant paritesi kararı — `public` şemasında yeni nesneler
"kimse erişemez" doğar) ACL çifti bu migration'da da **aynen** tekrar basıldı:
yeniden tanımlanan fonksiyon `revoke all … from public, anon, authenticated;` üçlüsünü taşır,
`anon` grant listesinde **yoktur**.

## §6 Test kanıtı

Aşağıdaki tüm satırlar bu görevde **fiilen koşan** komutların çıktısından, kelimesi
kelimesine kopyalanmıştır — hiçbir sayı tahmin edilmemiştir.

### Hedefli vitest (G48'in dört dosyası)

```
cd "e:/Proje/Kayıt/apps/web" && npx vitest run tests/routes/dogrulama.test.tsx tests/routes/guards.test.tsx tests/routes/onboarding.test.tsx tests/features/onboarding-api.test.ts
```
```
 RUN  v4.1.10 E:/Proje/Kayıt/apps/web

 Test Files  4 passed (4)
      Tests  96 passed (96)
   Start at  15:35:49
   Duration  6.05s (transform 547ms, setup 489ms, import 1.27s, tests 8.46s, environment 2.20s)
```

### `npm test` (tam vitest süiti)

```
cd "e:/Proje/Kayıt/apps/web" && npm test
```
```
> @anaokulu/web@0.0.1 test
> vitest run

 RUN  v4.1.10 E:/Proje/Kayıt/apps/web

Not implemented: navigation to another Document
Not implemented: navigation to another Document

 Test Files  282 passed (282)
      Tests  5413 passed (5413)
   Start at  15:35:59
   Duration  81.99s (transform 22.98s, setup 59.69s, import 220.70s, tests 572.68s, environment 299.24s)
```
("Not implemented: navigation to another Document" — jsdom'un (test ortamındaki
sahte tarayıcı) `location.href` atamalarını desteklememesinden kaynaklanan,
G48'den bağımsız, ön-var-olan bir uyarıdır; testler yine de tam geçmiştir.)

### `npm run build` (üretim derlemesi + giriş yükü bütçesi)

```
cd "e:/Proje/Kayıt/apps/web" && npm run build
```
```
✓ built in 931ms
(!) Some chunks are larger than 500 kB after minification. …
```
Ana giriş dosyası `dist/assets/index-Db4amkdu.js`: **316.51 kB** ham /
**99.50 kB** gzip. Bu, sayfanın **ilk yüklemede** indirdiği **tüm** dosyaların
sadece biridir — proje bütçesi (`scripts/check-bundle-budget.mjs`,
teknik-mimari.md §10.4b) entry dosyası + `dist/index.html`'de
`modulepreload` ile işaretlenen tüm paylaşılan chunk'ların **toplam gzip**
boyutunu ölçer. `npm run check:bundle` (aynı `dist/` üzerinde, build'in devamı):
```
=== Bundle Boyut Bütçesi (ilk yükleme JS: entry + modulepreload) ===
  … (41 dosya)
  Toplam (ilk yükleme) : 242.13 KB
  Bütçe                : 260.00 KB

[check-bundle-budget] BAŞARILI: ilk yükleme JS toplam gzip boyutu (242.13 KB) bütçe içinde (<= 260.00 KB).
```

### `npm run lint`

```
cd "e:/Proje/Kayıt/apps/web" && npm run lint
```
```
> @anaokulu/web@0.0.1 lint
> eslint . && eslint ../../packages/shared
```
(Çıktı satırı yok — her iki `eslint` çağrısı da sıfır hata/uyarıyla, sıfır çıkış
koduyla tamamlandı.)

### pgTAP (`npx -y supabase@2.116.0 test db`)

```
cd "e:/Proje/Kayıt" && npx -y supabase@2.116.0 test db
```
İlgili iki dosya:
```
/Proje/Kayıt/supabase/tests/database/07_onboarding.sql ....................... ok
/Proje/Kayıt/supabase/tests/database/79_g29_varsayilan_hukuki_metinler.sql ... ok
```
`07_onboarding.sql` dosyanın başında `select plan(17);` bildirir (Task 4-5'te
15→17'ye çıkarıldı — yeni testler: `#14` `throws_ok … 'P0001','zaten_uye'`,
`#17` `lives_ok` `cancelled` istisnası); `79_g29_varsayilan_hukuki_metinler.sql`
`select plan(29);` bildirir (sabit kaldı, D bölümü artık üyeliksiz
`dddddd79-…` test kullanıcısıyla çalışacak biçimde güncellendi). `pg_prove`'un
"ok" çıktısı, dosyanın **tüm** planlanmış assert'lerinin geçtiği anlamına gelir
(aksi halde dosya "not ok" ile işaretlenir ve genel sonuç FAIL olurdu). Genel özet:
```
All tests successful.
Files=107, Tests=5380, 11 wallclock secs ( 0.55 usr  0.07 sys +  0.70 cusr  0.66 csys =  1.98 CPU)
Result: PASS
```
(`db reset` gerekmedi — ilk çalıştırmada tüm dosyalar doğrudan `ok` verdi, şema
bayatlığı yaşanmadı.)

### Takip turu yeniden ölçümü (düzeltme turları 1-3, 2026-09-05)

Yukarıdaki §6 sayıları G48'in KENDİ turunun kaydıdır. Takip serisi bir birim testi
ekledi (`mapOnboardingError`, 409 sözleşmesi) ve `'zaten-uye'` Stepper kapısını
yazdı; bu yüzden HEAD'de üç sayı bir tık kaymıştır. HEAD'de fiilen koşulanlar:

```
cd "e:/Proje/Kayıt/apps/web" && npx vitest run tests/routes/dogrulama.test.tsx tests/routes/guards.test.tsx tests/routes/onboarding.test.tsx tests/features/onboarding-api.test.ts
```
```
 Test Files  4 passed (4)
      Tests  97 passed (97)
```
```
cd "e:/Proje/Kayıt/apps/web" && npm test
```
```
 Test Files  282 passed (282)
      Tests  5414 passed (5414)
```
```
cd "e:/Proje/Kayıt/apps/web" && npm run check:bundle
```
```
  Toplam (ilk yükleme) : 242.12 KB
  Bütçe                : 260.00 KB
```
pgTAP tarafı DEĞİŞMEDİ — takip serisi `supabase/**` altında hiçbir dosyaya
dokunmadı: `Files=107, Tests=5380 … Result: PASS`.

## §7 Sevkiyat sonrası 🔒 kullanıcı adımları

**Ajan prod'a yazmaz** — aşağıdaki tüm adımlar kullanıcı onayı ve/veya GitHub
Actions üzerinden yürütülür; bu görev kartı hiçbir prod bağlantısı açmadı, hiçbir
canlı SQL çalıştırmadı.

**1) `dev`'e push + `dev → main` PR + Actions deploy.** Migration
(`20260905120000_g48_onboarding_tek_okul.sql`) ve Edge Function
(`create-organization`) **birlikte** gitmelidir — biri gidip diğeri gitmezse
istemci `zaten_uye` hatasını ya hiç göremez ya da RPC'nin istisnasını 409 yerine
500 gibi işler. **Deploy bitene kadar canlı ortamda 2FA'lı bir hesapla giriş
YAPILMAMALIDIR** — Katman 4 (sunucu kilidi) devrede olmadan yapılan her giriş, kök
neden zincirinin (§3) tamamı canlıda hâlâ aktif olduğundan, **bir okul daha**
üretmeye devam eder.

**2) Veri temizliği — tek transaction, kullanıcı onayından sonra (K2/K3).** SQL
AYNEN aşağıdaki gibidir (bu görev kartındaki bloktan kelimesi kelimesine
alınmıştır, değiştirilmemiştir):

```sql
begin;
-- Ön sayım (beklenen: 6 / 0)
select count(*) from classes where organization_id = '1f9ddd7e-7d7f-48fd-9481-6649c6fdc5ff' and deleted_at is null;
select count(*) from classes where organization_id = '1e88968d-b912-4aa4-9ce5-21d56949db5f';
-- 1) 6 sınıfı korunan okula taşı (location_id ELLE — BEFORE INSERT trigger'ı UPDATE'te çalışmaz)
update classes
   set organization_id = '1e88968d-b912-4aa4-9ce5-21d56949db5f',
       location_id     = 'f5006544-377a-4746-a9d3-279006f075b1'
 where organization_id = '1f9ddd7e-7d7f-48fd-9481-6649c6fdc5ff' and deleted_at is null;   -- 6 satır
-- 2) Mükerrer 3 okulu iptal et (GERİ ALINABİLİR; RLS/kapılar görünmez kılar)
update organizations set status = 'cancelled'
 where id in ('1f9ddd7e-7d7f-48fd-9481-6649c6fdc5ff','56baa1b2-f67e-45c4-8b83-458317751a6f','6f90b403-fba1-4fd3-ae13-b7bd2afd0173'); -- 3 satır
-- 3) Adres tamamla (isteğe bağlı)
update organizations set address = 'Ulukent Mah. Kaptanı Derya Sok. No:80/1'
 where id = '1e88968d-b912-4aa4-9ce5-21d56949db5f';
-- 4) Deneme süresi (K3 — tarih kullanıcı kararı)
update subscriptions set current_period_end = '2026-10-05 23:59:59+03'
 where organization_id = '1e88968d-b912-4aa4-9ce5-21d56949db5f' and status = 'trialing';
-- Son sayım (beklenen: 0 / 6)
select count(*) from classes where organization_id = '1f9ddd7e-7d7f-48fd-9481-6649c6fdc5ff';
select count(*) from classes where organization_id = '1e88968d-b912-4aa4-9ce5-21d56949db5f' and deleted_at is null;
commit;
```

⚠ **`commit;`'ten önce ek sayım (rapor kanıtı eksik).** Yukarıdaki blok
`56baa1b2…` ve `6f90b403…` okullarını `cancelled` yapıyor, ama bu iki okulda sınıf
(ya da başka veri) bulunup bulunmadığı hiç ölçülmedi — §2(c). Kullanıcı, aynı
transaction içinde `commit;`'ten önce şu sayımı koşmalı; sonuç 0 dönmüyorsa
`commit;` yerine `rollback;` deyip önce o sınıfların da korunan okula taşınmasını
istemelidir:

```sql
select organization_id, count(*) from classes
 where organization_id in ('56baa1b2-f67e-45c4-8b83-458317751a6f','6f90b403-fba1-4fd3-ae13-b7bd2afd0173')
   and deleted_at is null
 group by organization_id;
```

**3) Canlı duman (kullanıcı yapar).** 2FA'lı hesapla giriş → kod → Genel Durum
doğrudan açılır (kurulum sihirbazı **görünmez**) → Sınıflar sekmesinde 6 sınıf
(5/A–5/F) görünür → adres çubuğuna elle `/onboarding` yazılınca Genel Durum'a geri
döner (Katman 3'ün `ilkKarar==='yonlendir'` dalı) → çıkış yapıp tekrar giriş yapmak
aynı sonucu verir (yeni okul kurulmaz).

## §8 Kapsam dışı bulgular

Aşağıdaki üç bulgu bu seride **düzeltilmemiştir** — yalnız kayda geçirilmiştir.

**(a) Bayat E2E metni.** `apps/web/e2e/temel-akis.spec.ts:62`:
```ts
page.getByRole('button', { name: 'Panele Git' })
```
Gerçek buton metni artık `ONBOARDING_METIN.basari.panelegit` =
**`'Genel Durum’a git'`** (`apps/web/src/features/onboarding/messages.ts:58`).
E2E (uçtan uca) süiti koşarsa bu adım metin eşleşmediği için düşer.

**(b) `mfa-gate.tsx` yorumunun mutlak ifadesi — netleştirme borcu, davranış hatası
YOK.** `apps/web/src/routes/mfa-gate.tsx:31-34` ve `:47`'deki yorum,
`getAuthenticatorAssuranceLevel`'in "AĞ ÇAĞRISI YAPMAZ (yerel JWT çözümü)"
dediğini söylüyor. Bu, uygulamanın fiilen kullandığı **argümansız** çağrı için
**doğrudur** — auth-js 2.110.9'da `_getAuthenticatorAssuranceLevel(jwt)` yalnız
`jwt` **açıkça verildiğinde** `getUser(jwt)` ile bir ağ turu atar
(`GoTrueClient.js:4939`); argümansız çağrıldığında ise `getSession()` →
`__loadSession()` ile depodan (yerel storage) okur ve JWT'yi **yerel olarak** çözer
(`:4956` ve sonrası — ağ turu yok). **Tek nüans:** `__loadSession`
(`GoTrueClient.js:2462`, süre kontrolü `hasExpired` `:2489`) erişim token'ı
**süresi dolmuşsa** bir yenileme ağ turu atabilir. Yani yorumun "hiçbir koşulda ağ
yok" biçimindeki mutlak ifadesi tam isabetli değil; küçük bir netleştirme borcu —
ama uygulamanın davranışında bir hata yok.
(G53 bu nüansı `routes/auth/admin-login.tsx` yorumunda birebir kullandı — "ağ yok"
mutlak ifadesi tekrarlanmadı.)

**(c) `fetchMemberships` sıralamasız, `memberships[0]` yedeği deterministik değil.**
`apps/web/src/hooks/use-organization.tsx:50-68`'deki `fetchMemberships`
sorgusunda bir `order` (sıralama) yan tümcesi yok; `:175`'teki
`memberships.find(... storedOrgId) ?? memberships[0]` yedeği bu yüzden hangi
üyeliğin seçileceği konusunda deterministik değil. **G48'in getirdiği tek-okul
kuralı yürürlüğe girdiğinden bu, pratikte artık konusuz** — normal bir kullanıcının
zaten tek üyeliği olacak; çok üyelikli tek gerçek senaryo destek oturumunun
(support session) sanal/geçici üyeliğidir ve o kısa devrede `:171`'de ayrıca ele
alınır.
