# G26 — KVKK Bölüm 3: Sızıntı kapatma denetim raporu

Tarih: 2026-08-17 · Dal: `feat/g26-kvkk-duzeltmeleri` (S1-S3 zaten yerel commit'lenmiş
uçta: S1=`22ed2ea`, S2=`0144735`, S3=`2312dd9`) · Kart: Opus görev kartı **KART S4 —
Denetim raporu (S1-S3 bittikten SONRA)** · Kaynak denetim: `docs/audit/08-kvkk-envanteri.md`
§5 bulgu #4 (Yüksek) ve #20 (Düşük); görev kartının **"3. SIZINTI (Yüksek)"** bölümünün
4 maddesi.

Bu kart kod ÜRETMEZ — S1-S3'ün ürettiği değişiklikleri denetler; kapsamı yalnız bu
dosyadır (`docs/audit/26-sizinti.md`, YENİ). `docs/audit/08-kvkk-envanteri.md`
DEĞİŞTİRİLMEDİ (bkz. §5 Karar kaydı).

## 1. Özet

Görev kartının **3. SIZINTI** bölümünün 4 maddesinden **3'ü** bu turda (S1-S3) kapandı;
**1'i** (analitik/tracking) zaten baştan temizdi, ekstra kod işi gerektirmedi. G08
bulgu **#4 (Yüksek)** ve **#20 (Düşük)** KAPANDI. **Bulgu #3 (Yüksek — AI asistanın
Google Gemini'ye filtresiz kişisel veri göndermesi) bu bölümün KAPSAMI DIŞINDA ve
AÇIK kaldı** — rıza/aydınlatma katmanına (Bölüm 4) bağlı bir konudur. Bu yüzden
kartın "Raporda Kritik ve Yüksek bulgu kalmadı" kabul maddesi bu raporla
**tamamlanmadı**; §6 ve §8'de açıkça işaretlendi. Bu bir uyumluluk beyanı DEĞİLDİR.

Yapılanlar özetle:

- **S1** — FE Sentry sarmalayıcısına (`src/lib/sentry.ts`) `sendDefaultPii: false` +
  `beforeBreadcrumb` sorgu-dizesi kırpması eklendi (bulgu #4).
- **S2** — Edge `reportError`'ın bağlam (context) tipi kapalı bir allowlist'e
  daraltıldı, çalışma zamanı ikinci katı (`guvenliCtx`) eklendi (bulgu #20).
- **S3** — `src/**/*.{ts,tsx}` için kalıcı `no-console` ESLint kuralı + `dist/`
  yayın çıktısında `.map` dosyası kalmadığını doğrulayan CI kapısı
  (`check-security-headers.mjs`'e eklendi).

## 2. Kapanış sayıları (gerçek koşu)

Aşağıdaki komutlar bu raporun hazırlığında **bizzat, bu oturumda yeniden çalıştırıldı**;
çıktılar birebir yapıştırılmıştır. **pgTAP bu bölümde DEĞİŞMEDİ** — S1-S3'ün hiçbiri
`supabase/migrations/` altına dokunmadı (`git show --stat` ile doğrulandı: S1 yalnız
`src/lib/sentry.ts` + testi, S2 yalnız `supabase/functions/_shared/sentry.ts` [Edge
Function kodu, migration DEĞİL] + testi, S3 yalnız `eslint.config.js` +
`check-security-headers.mjs` + 1 satır yorum) — bu yüzden Bölüm 2 kapanışındaki pgTAP
sayısı (`Files=69, Tests=2750`) aynen geçerlidir, bu tur tekrar koşulmadı.

```
$ cd apps/web && npm run lint
> @anaokulu/web@0.0.1 lint
> eslint .
(sıfır çıktı, exit 0 — temiz)

$ cd apps/web && npm run test
> @anaokulu/web@0.0.1 test
> vitest run
 Test Files  185 passed (185)
      Tests  3185 passed (3185)
   Duration  47.67s

$ cd apps/web && npm run build
> tsc --noEmit && vite build
✓ built in 642ms
(bilinen büyük-chunk uyarısı — G19'dan beri borç, bu turun ürettiği bir hata DEĞİL;
 "analytics-CR00hWqH.js" adlı chunk finans /finance/analytics rotasudur — tracking
 SDK'sı DEĞİL, bkz. §6)

$ cd apps/web && npm run check:bundle
=== Bundle Boyut Bütçesi (ilk yükleme JS: entry + modulepreload) ===
  Toplam (ilk yükleme) : 259.39 KB
  Bütçe                : 260.00 KB
[check-bundle-budget] BAŞARILI: ilk yükleme JS toplam gzip boyutu (259.39 KB) bütçe içinde (<= 260.00 KB).

$ cd apps/web && npm run check:headers
=== Güvenlik Başlıkları (dist/_headers, yol: /*) ===
  ✓ X-Frame-Options
  ✓ X-Content-Type-Options
  ✓ Referrer-Policy
  ✓ Strict-Transport-Security
  ✓ Content-Security-Policy
  ✓ CSP — script-src'de challenges.cloudflare.com (Turnstile)
  ✓ CSP — frame-src direktifi (Turnstile doğrulama iframe'i)
  ✓ CSP — connect-src'de Supabase (*.supabase.co)
  ✓ SPA fallback (dist/_redirects)
=== Kaynak Haritası (Source Map) Sızıntı Kapısı ===
  ✓ Kaynak haritası yayınlanmıyor (dist içinde .map yok)
=== Önbellek Başlıkları (dist/_headers) ===
  ✓ /theme-init.js — Cache-Control: public, max-age=0, must-revalidate
  ✓ /index.html — Cache-Control: public, max-age=0, must-revalidate
  ✓ /assets/* — Cache-Control: public, max-age=31536000, immutable
[check-security-headers] BAŞARILI: zorunlu güvenlik başlıkları + SPA fallback + önbellek kuralları + kaynak haritası kapısı yerinde.
```

**Kart brief'indeki sayılarla karşılaştırma:** vitest **185 dosya / 3185 test** (kart
brief'i "S3 kabulünden" aynı sayıyı veriyor — birebir eşleşiyor), `check:bundle`
**259.39/260 KB, boşluk 0.61 KB** (aynı), lint temiz (aynı), `check:headers`
**BAŞARILI** yeni source-map kapısıyla (aynı). Tüm sayılar bu oturumda **yeniden
üretildi**, kart brief'inden kopyalanmadı.

**(Opus S4 düzeltmesi) `259.39 KB` — DSN KAPALI ölçüm.** Yukarıdaki `check:bundle`
çıktısı, bugünkü yerel/CI ortamının fiili durumuna uygun olarak `VITE_SENTRY_DSN`
**TANIMSIZKEN** alınmıştır (DSN henüz açılmadı, §8). Opus, aynı ağaçta
`VITE_SENTRY_DSN` **set edilerek** ayrıca bir build çalıştırdı ve bizzat ölçtü:
sonuç **259.84 KB / boşluk 0.16 KB** — bütçeye (260.00 KB) hâlâ sığıyor ama boşluk
0.61 KB değil 0.16 KB'dir. Sebep Vite'ın ölü kod elemesi (dead code elimination):
`import.meta.env.VITE_SENTRY_DSN` derleme zamanında bir sabite (constant) döner;
DSN yokken `src/lib/sentry.ts`'teki `if (!dsn) return;` sonrası TÜM gövde (Sentry
SDK çağrıları dahil) dist çıktısından tamamen elenir. DSN'li build'de S1'in
KENDİ payı yalnız **92 byte gzip**'tir — asıl büyüme Sentry SDK'sının artık
elenmemesinden gelir. **`saas-ci.yml` build adımı env değişkeni OLMADAN
çalıştığı için bu artışı HİÇ görmez**; `saas-deploy.yml` ise `check:bundle`'ı
zaten hiç ÇALIŞTIRMIYOR (§7) — yani DSN açıldığında bütçe daralması bugün
hiçbir CI adımında yakalanmaz (devir notu §8).

**Görev başına dosya/test katkısı (`git show --stat` ile doğrulandı):**

| Görev | Commit | Dosya | Test |
|---|---|---|---|
| S1 | `22ed2ea` | `src/lib/sentry.ts` (+21) | `tests/lib/sentry.test.ts` (Aşama 13'ten beri var, +67 satır bu turda) — **7 test toplam (3 eski + 4 yeni)** |
| S2 | `0144735` | `supabase/functions/_shared/sentry.ts` (+54/-9) | `tests/sentry-ctx-guard.test.ts` (YENİ, 223 satır) — **15 test** |
| S3 | `2312dd9` | `eslint.config.js` (+8), `check-security-headers.mjs` (+72/-5), `use-messages-realtime.ts` (+1 yorum satırı) | kod üretmedi — mevcut testler (`tests/features/messages.test.ts:442`) diagnostik satırı zaten kilitliyor |

**Dosya sayısı kırılımı (`git ls-tree` ile her commit'te bağımsızca doğrulandı):**
Bölüm 2 kapanışı `b702cb8`'de **184** test dosyası; S1 (`22ed2ea`) sonrası hâlâ
**184** (yeni test var olan `tests/lib/sentry.test.ts`'e eklendi — bu dosya
Aşama 13'ten beri mevcuttu, S1 3 eski teste 4 yeni test ekledi, kart brief'i
S1 commit mesajında bunu "4 yeni test (mevcut 3 korundu)" diye zaten yazıyor);
S2 (`0144735`) sonrası **185** (yeni dosya `tests/sentry-ctx-guard.test.ts`, 15
test); S3 (`2312dd9`) dosya sayısını değiştirmedi (**185**, kod üretmedi). Asıl
kanıt yukarıdaki `185 dosya/3185 test yeşil` koşusudur — bu oturumda bizzat
çalıştırıldı.

## 3. Görev kartı Bölüm 3'ün 4 maddesi × durum

| # | Madde | Durum | Kanıt (özet, ayrıntı §4/§6) |
|---|---|---|---|
| 1 | console/PII: `console.log` ile kişisel veri yazdırılmıyor | ✅ | `src/**` sıfır `console.log/info/debug/warn`; tek `console.error` (`use-messages-realtime.ts:72`, PII taşımaz, gerekçeli disable); kalıcı `no-console` kapısı (S3) |
| 2 | Hata mesajlarında ham stack trace/tablo-kolon adı istemciye gitmiyor | ✅ | Tüm FE toast'ları `map*Error` sözlüğünden; tüm EF'ler sabit kod (`{error:'bilinmeyen'}`); DB `raise exception` RPC-yüzü mesajları statik kod (1707 `raise exception`'dan yalnız 15'i migration-zamanı backfill/ön-uçuş kontrolüdür, istemciye HİÇ gitmez) |
| 3 | Source map prod'a sızmıyor | ✅ | `vite.config.ts:15,45-47` (token yoksa sourcemap kapalı) + `sentryVitePlugin`'in `filesToDeleteAfterUpload` (yüklendikten sonra sil) + `check-security-headers.mjs`'e eklenen CI kapısı (S3); bu oturumda `npm run build` sonrası `dist/` **gerçekten** taranıp doğrulandı (yukarıda ✓) |
| 4 | Analitik/tracking SDK'sı yok / varsa PII'siz | ✅ (zaten temizdi) | `gtag\|posthog\|plausible\|umami\|mixpanel\|amplitude\|hotjar\|clarity` taraması **repo genelinde sıfır eşleşme**; tek telemetri kanalı Sentry (madde 1-3 ile aynı kapılara tabi) |

Not: Madde 4 S1-S3'te ayrıca bir kod değişikliği GEREKTİRMEDİ — kart brief'i zaten
"repoda hiçbir analitik/tracking SDK'sı yok" diyor, bu turda bu iddia bağımsızca
**yeniden taranarak** doğrulandı (aşağıda §6).

## 4. Yapılanlar (S1/S2/S3)

**S1 — FE Sentry scrub** (`src/lib/sentry.ts:25-46`, ticket #4): `initSentry()`
`Sentry.init`'e `sendDefaultPii: false` (satır 33) ekliyor; `beforeBreadcrumb`
(satır 34-44) her breadcrumb `data` alanındaki **her string değeri** tarar, `?`
karakteri varsa ondan sonrasını (sorgu dizesini) atıp yalnız yolu (path) bırakır.
Kök neden: `features/children/api.ts` ve `features/lottery/api.ts`'teki
`.or(ilike)` arama deseni, arama kutusuna yazılan çocuk/veli adını PostgREST
GET isteğinin URL sorgu dizesine gömüyor (`?or=(first_name.ilike.*Ayşe*)`); DSN
aktifleşince bu istekler `fetch`/`navigation` breadcrumb'ı olarak Sentry'ye
taşınırdı. Kırpma **fail-closed** ve alan-körü: hangi alanın PII taşıdığını ayırt
etmeye çalışmadan her string breadcrumb değerine aynı kural uygulanıyor
(`?method`/`?status_code` gibi sayı/obje alanları etkilenmiyor —
`sentry.test.ts:83-100` bunu kanıtlıyor). Test: `tests/lib/sentry.test.ts`, 7
test — DSN yokken tam no-op (modül hiç yüklenmiyor), DSN varken doğru
parametrelerle `init` çağrısı, `sendDefaultPii:false` geçmesi, fetch/navigation
breadcrumb kırpması, `data`'sız breadcrumb'ın aynen dönmesi.

**S2 — Edge `reportError` bağlam kilidi** (`supabase/functions/_shared/sentry.ts`,
ticket #20): `ErrorContext` arayüzü (satır 24-31) eskiden `[key: string]: unknown`
index imzası taşıyordu — çağıran istediği herhangi bir alanı (ör. istek gövdesi,
e-posta) Sentry'ye taşıyabilirdi. Şimdi **kapalı** 6 alanlı bir tip:
`function`/`action`/`code`/`alertId`/`organizationId`/`targetUserId`. `guvenliCtx()`
(satır 43-50) çalışma zamanı ikinci katı: `CTX_IZINLI` sabitindeki (satır 38) AYNI
6 anahtarı, yalnız değer `string` ise alır — tip sistemi `as`/`JSON.parse` gibi bir
kaçışla atlatılsa bile bu süzgeç atlatılamaz. Üç kullanım yeri güncellendi: iki
`console.error` çağrısı (satır 94, 100 — DSN yok/geçersiz DSN durumunda Supabase
panel-içi log) ve envelope'un `extra` alanı (satır 114, Sentry'ye giden asıl olay).
`reportError` çağrı sayısı **bu oturumda yeniden sayıldı: 12** (kart brief'inin
"13" rakamı yanlıştı, S2 commit mesajı bunu zaten düzeltmişti) —
`ai-assistant`, `manage-attendance-alerts` (×2), `manage-bulletin-photos`,
`manage-child-documents`, `manage-driver-documents`, `manage-guardian-documents`,
`manage-lottery`, `manage-media`, `manage-mfa` (×2), `platform-admin`. Bu
oturumda `grep -c` ile bağımsızca doğrulandı. Test: `tests/sentry-ctx-guard.test.ts`
(kaynak metin taraması, `firebase-guard.test.ts`/`sms-guard.test.ts` klonu —
`_shared/sentry.ts` `Deno.env` kullandığı için doğrudan import edilemez), 15 test:
kapalı tip kanıtı, `CTX_IZINLI`'nin 6 anahtarı taşıması, ham `ctx` geçişi kalmaması,
ve **savunma derinliği** kuralı — `supabase/functions/**/*.ts` içindeki (yalnız
çağıran dosyalar) HER `reportError(` çağrısının ctx anahtarlarının `CTX_IZINLI`'nın
alt kümesi olduğunu deterministik parantez-dilimlemeyle (brace-parse yok, `netgsmBolgesi`
ile aynı disiplin) doğruluyor — fail-closed: iç içe nesne (`{` sayısı ≠ 1) varsa
test kırmızıya döner, sessizce "temiz" demez.

**S3 — Kalıcı kapılar** (kod üretmedi, denetim çıktısını KALICI hâle getirdi):
`eslint.config.js:46-60`, `src/**/*.{ts,tsx}` glob'unda `'no-console': 'error'`
eklendi (satır 60), `allow: ['error']` istisnası **bilinçli olarak** kullanılmadı
— gelecekteki PII'li bir `console.error` de incelemeden geçmemeli. Meşru bir tanı
satırı (`use-messages-realtime.ts:72`) satır-bazlı
`eslint-disable-next-line no-console -- <gerekçe>` (satır 71) ile ayrıca
gerekçelendirildi. `check-security-headers.mjs`'e "Kaynak Haritası (Source Map)
Sızıntı Kapısı" bölümü eklendi (satır 189-208): `dist/` özyinelemeli taranıp `.map`
uzantılı dosya bulunursa CI `fail()` ile döner (mesaj iki mekanizmayı da anıyor:
token yokken `vite.config.ts:46`'nın sourcemap'i kapalı bıraktığını, varken
`filesToDeleteAfterUpload`'ın sildiğini).

## 5. Denetim bulgusu eşlemesi

- **`docs/audit/08-kvkk-envanteri.md` §5 #4 (Yüksek) — KAPANDI.** Kanıt:
  `apps/web/src/lib/sentry.ts:33-44` + `apps/web/tests/lib/sentry.test.ts` (7 test,
  özellikle satır 83-100 breadcrumb kırpma testleri).
- **`docs/audit/08-kvkk-envanteri.md` §5 #20 (Düşük) — KAPANDI.** Kanıt:
  `supabase/functions/_shared/sentry.ts:24-50` + `apps/web/tests/sentry-ctx-guard.test.ts`
  (15 test, savunma-derinliği kuralı dahil).
- **Karar kaydı — `08-kvkk-envanteri.md` bilerek DEĞİŞTİRİLMEDİ.** Kapanış durumu
  bu raporda (`26-sizinti.md`) tutuluyor; G26 dizisindeki diğer tüm bölüm raporları
  (`26-erisim-kontrolu.md`, `26-maskeleme.md`) de aynı deseni izliyor —
  kaynak envanter raporu değişmez, kapanışlar takip dosyalarında kaydedilir.

## 6. Kanıt taramaları

**Madde 1 — console/PII (bu oturumda taranan):**

```
$ grep -rn "console\." apps/web/src --include="*.ts" --include="*.tsx"
src/features/messages/use-messages-realtime.ts:72:  console.error(`[realtime] org-mesajlar-${orgId} kanalı ${durum} durumuna düştü — hazir=false kalıyor.`);
src/features/mfa/api.ts:13: // yalnız yorum metni içinde "console.*" GEÇİYOR, çağrı YOK
```

`console.log/info/debug/warn` **sıfır**. `packages/shared/src` **sıfır**. Tek
gerçek çağrı `use-messages-realtime.ts:72`, hemen üstünde (satır 71) gerekçeli
`eslint-disable-next-line no-console` yorumu var: orgId (UUID) + kanal durumu
basıyor, PII taşımıyor; tanı sinyali `tests/features/messages.test.ts:442`'de
kilitli. EF tarafında `console.error` yalnız: `_shared/sentry.ts` (satır 94, 100,
151 — Supabase panel-içi log, `SENTRY_DSN` yoksa/geçersizse/reportError'ın
kendisi patlarsa), `manage-bulletin-photos:647`, `manage-media:550`,
`manage-guardian-documents:430` (üçü de "yetim nesne" storage-temizlik hatası,
kişisel veri yok), `lottery-report:401,558,580,603,614` (kura raporu üretim
hataları), `manage-attendance-alerts:284,287` (KR-1 yorumu, satır 431-447:
ham `fetchError` **bilerek** loglanmıyor, yalnız sabit mesaj). Bunların hepsi
Supabase panelinin **iç** logudur (Deno `console.error` → Supabase Functions log
sekmesi), istemciye HİÇ dönmez.

**Madde 2 — hata mesajı (bu oturumda taranan):**

```
$ grep -rnE "toast\.(error|success|info)\(\s*(err|error|e)\s*[,)]" apps/web/src
(sıfır eşleşme)
```

`toast.error(...)` çağrılarının hepsi `map*Error(error)` (özellik-bazlı
`features/*/messages.ts` sözlükleri, ör. `mapMfaError`) üzerinden; bir örnek:
`features/mfa/components/guvenlik-bolumu.tsx:126` —
`toast.error(mapMfaError(error instanceof Error ? error.message : 'bilinmeyen'))`.
`error.message` burada **ham gösterilmiyor**, yalnız `mapMfaError`'ın `.includes(kod)`
eşlemesine girdi oluyor. Ham `{error.message}` JSX render'ı **sıfır** (tek istisna
`components/ui/form-field.tsx:80`, react-hook-form'un **istemci-taraflı** Zod
doğrulama mesajı — sunucudan gelen bir hata DEĞİL, bu maddenin kapsamı dışı).
EF'lerde `grep -rn "error: e\.message\|error: error\.message"` **sıfır eşleşme**
— 42 `{error: 'bilinmeyen'}` sabit-kod dönüşü örneği doğrulandı. DB tarafında
1707 `raise exception` var; `%`-interpolasyonlu (dinamik) olanlar yalnız **15**
adet ve hepsi migration-zamanı backfill/ön-uçuş bütünlük kontrolü (ör.
`20260812100000_g20_lokasyon_kolonlar.sql:252`) — `db push` sırasında çalışır,
normal RPC çağrısıyla istemciye HİÇ ulaşmaz. RPC-yüzü (kullanıcı isteğiyle
tetiklenen) `raise exception`'lar statik kod: `'yetkisiz'`, `'gecersiz_girdi'`,
`'davet_bulunamadi'` gibi (`20260728100000_invite_accept.sql:41-57` örneği).

**Madde 3 — source map (bu oturumda `npm run build` + `check:headers` ile
doğrulandı):** `vite.config.ts:15` (`sentryAuthToken` yoksa plugin listesine hiç
girmiyor) + `:45-47` (`build.sourcemap: sentryAuthToken ? true : undefined`) +
`.github/workflows/saas-deploy.yml:39` (`SENTRY_AUTH_TOKEN` secret olarak deploy
adımına geçiliyor) + `sourcemaps.filesToDeleteAfterUpload: ['dist/**/*.map']`
(`vite.config.ts:28`). Bu oturumda `npm run build` sonrası (token YOK, yerel
ortam) `dist/` **gerçekten taranarak** `.map` bulunmadığı doğrulandı —
`check:headers` çıktısı yukarıda: "✓ Kaynak haritası yayınlanmıyor".

**Madde 4 — analitik (bu oturumda taranan):**

```
$ grep -rniE "gtag|posthog|plausible|umami|mixpanel|amplitude|hotjar|clarity" \
    apps/web/src apps/web/package.json packages/shared/src supabase/functions
(sıfır eşleşme)
```

`grep -rniE "analytics"` **10 dosyada** eşleşiyor ama hepsi yanlış-eşleşme: finans
modülünün "Analitik/Analytics" adlı grafik sekmesi
(`src/routes/finance/analytics.tsx`, `nav-items.ts`, `finance/messages.ts`,
`finans-grafikler.tsx`) — `npm run build` çıktısındaki `analytics-CR00hWqH.js`
(413 KB) chunk'ı da bu rotanın kod-bölünmüş (code-split) paketidir, bir tracking
SDK'sı DEĞİL. Tek telemetri kanalı Sentry (madde 1-3'ün kapıları burayı zaten
kapsıyor).

## 7. Bilinçli istisnalar ve artık riskler

- **`packages/shared/src` ESLint kapsamı dışında** — `apps/web/package.json`'daki
  `lint` betiği `eslint .` **apps/web dizininde** koşuyor (kök `package.json` yok,
  CLAUDE.md gereği), `packages/shared`'ın kendi `eslint.config.js`'i yok. Bugün
  `packages/shared/src`'de `console.*` çağrısı **sıfır** (bu oturumda taranıp
  doğrulandı, §6) — ama `no-console` kuralı oraya **uygulanmıyor**, yalnız
  yorumla korunuyor durumda.
- **`request.url` (sayfa adresi) Sentry olayında kırpılmıyor** — `beforeBreadcrumb`
  yalnız `breadcrumb.data` içindeki string alanları kırpar; Sentry SDK'sının
  otomatik eklediği `request.url` (o anki sayfa adresi) ayrı bir kanaldır ve bugün
  arama metni URL'ye HİÇ yazılmıyor (arama bileşen state'inde tutuluyor,
  `useSearchParams` yalnız sekme/çıpa adresleme için kullanılıyor) — bu yüzden
  bugün PII taşımıyor. Arama terimi ileride URL'e taşınırsa bu kanal yeniden
  açılır, hatırlanmalı.
- **`console` breadcrumb kanalı kapatılmadı** — Sentry SDK'sı konsola yazılan
  şeyleri de breadcrumb olarak toplayabilir (`data.arguments` bir dizidir, S1'in
  string kırpması bunu KAPSAMAZ). `no-console` kuralı (S3) bu kanalı **dolaylı**
  sınırlıyor: `src/**` altında zaten tek meşru `console.error` var ve o da PII
  taşımıyor — ama bu bir Sentry-taraflı scrub DEĞİL, kaynağı kurutma.
- **`saas-deploy.yml` `check:headers`/`check:bundle` koşmuyor** — bu iki kapı
  yalnız `npm run build` sonrası **manuel/CI-PR** yolunda çalışıyor (bu oturumda
  da öyle koşturuldu); `.github/workflows/saas-deploy.yml`'deki asıl prod deploy
  adımı (`npm run build` → doğrudan Netlify deploy) bu kapıları **çağırmıyor**.
  Source-map/başlık garantisi bugün yalnız build-zamanı mekanizmalara (token
  yoksa sourcemap kapalı, `filesToDeleteAfterUpload`) dayanıyor; CI kapısı bunu
  yalnız PR/dev-push akışında doğrular, prod deploy'un kendisini BLOKLAMAZ.
- **Sentry DSN hâlâ tanımsız** (🔒 kullanıcı adımı, `VITE_SENTRY_DSN`/`SENTRY_AUTH_TOKEN`
  henüz açılmadı) — scrub (S1) ve source-map kapısı (S3) DSN aktifleşmeden ÖNCE
  koda girdi, istenen sıra (önce scrub, sonra veri akışı) sağlandı.
- **(Opus notu) `beforeBreadcrumb` yalnız breadcrumb kanalını kapatır** — Sentry'nin
  `tracing` (performans izleme) veya `replay` (oturum kaydı) özellikleri ileride
  açılırsa, span açıklamaları ve replay ağ olayları **ayrı** kanallardır; bu
  scrub onları KAPSAMAZ. DSN + bu ek özellikler açılırken bu sınır hatırlanmalı.
- **(Opus S4 düzeltmesi) `check:bundle` bütçe boşluğu DSN'e göre değişir, CI bunu
  hiç ölçmüyor** — §2'deki `259.39 KB` rakamı DSN kapalıyken alınmış bir ölçümdür;
  DSN açıkken (Opus'un bizzat ölçtüğü ikinci build) **259.84 KB, boşluk 0.16 KB**'a
  düşer (sebep: Vite'ın DSN'siz build'de `src/lib/sentry.ts` gövdesini ölü kod
  eleme ile tamamen dist dışı bırakması). `saas-ci.yml` build'i env'siz koştuğu
  için bu daralmayı asla göremez, `saas-deploy.yml` ise `check:bundle`'ı hiç
  çalıştırmıyor — bu yüzden DSN açıldığında bütçe aşımı riski bugün HİÇBİR CI
  adımında yakalanmaz (devir notu §8).
- **`beforeBreadcrumb` yalnız `breadcrumb.data` string'lerini kırpar** —
  `breadcrumb.message` alanına dokunmaz. Bugün pratik risk yok: `no-console`
  kuralı (S3) konsol breadcrumb kaynağını zaten kurutuyor, `src/**` altında
  PII taşıyan tek bir `console.*` çağrısı yok (§6). DSN açılırken ve/veya
  `console` breadcrumb entegrasyonu genişlerse `breadcrumb.message` kanalı da
  ayrıca hatırlanmalı.

## 8. Açık maddeler / devir

- **Bulgu #3 (Yüksek) — AÇIK, bu bölümün KAPSAMI DIŞI.** AI asistanın çocuk
  adı + serbest sohbet metnini filtresiz Google Gemini'ye göndermesi
  (`docs/audit/08-kvkk-envanteri.md` §5 satır 843). Rıza/aydınlatma katmanına
  (Bölüm 4) bağlı — bu kart bunu çözmedi, çözmesi de İSTENMEDİ.
  **Sonuç: bu raporla "Kritik ve Yüksek bulgu kalmadı" denemez** — #3 hâlâ
  Yüksek önemde ve açık. Bu bir uyumluluk beyanı DEĞİLDİR, yalnız teknik durum
  tespitidir.
  - **Sıra üzerine not:** Bölüm 3 kartının 4 maddesi §5 bulgu #4 (Yüksek) ve
    #20 (Düşük)'ü kapatıyor — #3 (Yüksek) farklı bir kategoridedir (üçüncü-taraf
    veri işleyici/alt yüklenici sızıntısı, rıza gerektirir), Bölüm 3'ün "sızıntı"
    başlığı altında olsa da kart onu KAPSAM DIŞI bırakmış; bu tutarsızlık kart
    yazarının (Opus) bilinçli kapsam kararı, bu rapor tarafından SORGULANMADI.
- Bölüm 4-7 (rıza, saklama, veri sahibi hakları, erişim logu) **KULLANICI
  ONAYI BEKLİYOR** — G26 kartının "her önem seviyesi bitince dur, rapor ver,
  devam onayı al" kuralı (Bölüm 2 raporunda da aynı şekilde işaretlendi).
- 🔒 Push/PR kararı kullanıcıda; merge sırası G22→G23→G24→G25→G26 (hafızada
  kayıtlı); ⚠ `g09` hotfix hâlâ push bekliyor.
- 🔒 Sentry hesabı/DSN açılması ve `SENTRY_AUTH_TOKEN`/`SENTRY_ORG`/`SENTRY_PROJECT`
  secret'larının GitHub Actions'a girilmesi — açılana kadar bu turun scrub'ları
  ve source-map kapısı **teorik** kalır (Sentry'ye hiç olay gitmiyor, dolayısıyla
  scrub'ın canlı davranışı henüz gözlemlenemedi — birim testleri `sendDefaultPii`/
  `beforeBreadcrumb` davranışını mock ile doğruluyor, uçtan uca canlı doğrulama
  🔒).
- 🔒 **(Opus S4 devir notu) Sentry DSN açılırken bundle boşluğu 0.61 değil 0.16
  KB'dir** — DSN'i açan adımın hemen ardından `VITE_SENTRY_DSN` set edilerek
  `npm run check:bundle` yeniden koşulmalı, ya da `saas-ci.yml`'a DSN'li ikinci
  bir bütçe ölçümü eklenmeli (ayrı görev kartı adayı — bkz. §2, §7).

## 9. Kapsam dışı bulgular

- `tests/lib/sentry.test.ts` ve `tests/sentry-ctx-guard.test.ts` her ikisi de
  Bölüm 2 raporunun kapanışı SONRASI (S1/S2 ile) eklendi; iki dosyanın toplam
  351 satırı — bu büyüklük bu görevin doğal kapsamı, ayrıca bir bulgu değil,
  yalnız §2'deki sayı-mutabakatının şeffaflığı için not düşülüyor.
- `manage-attendance-alerts/index.ts:268-287` KR-1 yorumunun ("ham fetchError
  ASLA loglanmaz") kapsamı yalnız Netgsm SMS entegrasyonuna özgü; bu S1-S3
  turunda dokunulmadı, yalnız §6'da kanıt olarak okundu.
- `eslint.config.js`'deki `no-console` kuralının yalnız `src/**/*.{ts,tsx}`'e
  uygulanması (§7'deki `packages/shared` boşluğu) — bu turun KENDİ kararı
  (kart brief'i açıkça "yalnız 1 dosya" [bu rapor] KAPSAM diyor, S3 zaten
  farklı bir kart altında tamamlanmıştı) — burada yalnız artık risk olarak
  kayda geçiyor, düzeltme bu kartın işi DEĞİL.

## 10. Kapanış kontrol listesi

- [x] Kart Bölüm 3'ün 4 maddesi karşılandı (§3 tablosu — hepsi ✅)
- [x] `npm run build` hatasız (`✓ built in 642ms`, bilinen büyük-chunk uyarısı
      dışında hata yok)
- [x] `npm run lint` temiz (sıfır çıktı, exit 0)
- [x] `npm run test` yeşil: **185 dosya / 3185 test**
- [x] `npm run check:bundle`: **259.39 / 260.00 KB**, boşluk **0.61 KB** — bu ölçüm
      **DSN kapalıyken** alındı; DSN açıkken (Opus'un ayrı ölçümü) **259.84 / 260.00
      KB, boşluk 0.16 KB** (bkz. §2, §7, §8)
- [x] `npm run check:headers`: **BAŞARILI**, yeni source-map kapısı dahil
- [x] pgTAP **değişmedi** — S1-S3 hiçbir migration dosyasına dokunmadı
      (`git show --stat` ile 3 commit de ayrıca doğrulandı); Bölüm 2 kapanış
      sayısı (`Files=69, Tests=2750`) geçerliliğini koruyor
- [x] `docs/audit/08-kvkk-envanteri.md` §5 bulgu #4 (Yüksek) ve #20 (Düşük)
      KAPANDI olarak bu raporda kayıtlı; kaynak dosya DEĞİŞTİRİLMEDİ (§5)
- [ ] **"Raporda Kritik ve Yüksek bulgu kalmadı" TAMAMLANMADI** — bulgu #3
      (Yüksek) bu bölümün kapsamı dışında AÇIK kaldı (§8); uyumluluk beyanı
      YAZILMADI
- [ ] **Rapor kullanıcıya sunuldu → ONAY BEKLE, Bölüm 4'e (rıza) GEÇME**

*Rapor: G26 Bölüm 3 (Sızıntı kapatma) kapanış kartı S4 · Uygulayan: Sonnet (üç
katmanlı protokol) · Kanıt biçimi: dosya:satır + gerçek komut çıktısı — her
komut bu raporun hazırlığında bizzat bu oturumda çalıştırıldı, hiçbir sayı
uydurulmadı/kopyalanmadı. Bu rapor `docs/audit/26-sizinti.md` olarak tek
çıktıdır; hiçbir kaynak dosyaya (kod, migration, `08-kvkk-envanteri.md`)
DOKUNULMADI.*
