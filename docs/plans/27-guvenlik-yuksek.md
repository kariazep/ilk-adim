# G27 Plan — Güvenlik Düzeltmeleri · Tur 2: YÜKSEK

**Tarih:** 2026-08-18 · **Kart:** `docs/gorev-kartlari/G27-guvenlik-duzeltmeleri.md`
**Kaynak rapor:** `docs/audit/09-guvenlik-denetimi.md` · **Önceki tur:** `docs/audit/27-guvenlik-kritik.md`
**Dal:** `feat/g27-guvenlik-duzeltmeleri` (devam, uç `4d455cb`)
**Kapsam:** YÜKSEK bulgular #2, #3, #4 + rapor §4'ün aynı işe bağladığı #7 (ORTA), #9 (ORTA), #16 (DÜŞÜK).
Bitince dur, raporla, ORTA turu onayı beklenir (kart SIRA kuralı).

---

## Faz 0 — Keşif (TAMAMLANDI, konsolide bulgular)

**Rapor sonrası değişen gerçekler (09 raporu 2026-08-10; zincir ilerledi):**

1. **Kova sayısı 5 → 6.** G23 `bulletin-photos` ekledi
   (`20260815120000_g23_bulten_sema.sql:417`, private, 10 MB limitli). Prod'da bugün
   (salt-okunur sorgu, 2026-08-18) 5 kova var ve **hepsinde `allowed_mime_types = null`**;
   `org-logos` public. `bulletin-photos` merge sonrası prod'a gelecek — beyaz liste
   6 kovanın tamamına yazılır.
2. **Sentry scrub ZATEN UYGULANDI** (G26 Bölüm 3, `docs/audit/26-sizinti.md`):
   `apps/web/src/lib/sentry.ts:33` `sendDefaultPii:false`, `:34-43` `beforeBreadcrumb`
   sorgu-dizisi kırpma; EF tarafı `supabase/functions/_shared/sentry.ts:29-55`
   (ErrorContext allowlist). **#3'ün "scrub CSP'den önce" ön koşulu zincirde karşılanmış.**
   #3'ten kalan iş = #9 (CSP `connect-src`) + #16 (iki ham hata mesajı) + scrub
   yeterlilik teyidi.
3. **#16 hâlâ açık:** `apps/web/src/routes/guards.tsx:165` ve
   `apps/web/src/hooks/use-organization.tsx:46` — `throw new Error(error.message)`
   (ham PostgREST/Postgres mesajı). İkisi de iç kontrol akışı (ekrana basılmıyor);
   riski Sentry'ye gitmesi.
4. **CSP:** `apps/web/public/_headers:34` `connect-src 'self' https://*.supabase.co` —
   Sentry ingest host'u yok (bilinçli — 26-sizinti.md §7 "DSN dolduğunda ayrı görev").
5. **#4:** `supabase/config.toml:182` `minimum_password_length = 6`, `:185`
   `password_requirements = ""`; istemci `PASSWORD_MIN = 10`
   (`packages/shared/src/auth.ts:4`). Sızmış-parola koruması prod'da kapalı (advisor).
6. **`createSignedUrl` envanteri (istemci):** `features/lottery/api.ts:578` `download`
   SEÇENEKLİ ✓; `features/children/api.ts:653` ve `features/reports/api.ts:325`
   `download`'SIZ. 6 ayrı `window.open` çağrı noktası `sign*` yardımcılarına gidiyor —
   Edge Function tarafındaki `createSignedUrl` çağrıları uygulama sırasında ayrıca
   envanterlenecek (Faz 1 görev maddesi).
7. **pgTAP emsalleri:** kova asserts'leri 07/09/11/21/28/60 numaralı testlerde
   (existence/private/file_size_limit kalıpları hazır). Sıradaki test dosyası **76_**.

**Anti-kalıplar (YASAK):**
- MIME beyaz listesini rapordan kopyalama — **tek doğru kaynak uygulama-katmanı beyaz
  listeleridir** (`supabase/functions/_shared/magic-bytes.ts` + yükleme doğrulayıcıları).
  Depolama katmanı uygulamanın kabul ettiğinden GENİŞ olamaz. Not: rapor `org-logos`
  için webp önerir ama G19 kararı webp logo tipini KALDIRDI — uygulama doğrulayıcısı
  ne diyorsa o yazılır.
- SVG ve HTML hiçbir kovaya girmez (uygulama beyaz listesinde de yok).
- CSP'ye Sentry eklerken scrub'ın var olduğu TEYİT EDİLMEDEN ekleme yapılmaz
  (rapor #3 sıralama kuralı). Wildcard en dar tutulur (yalnız DE ingest).
- `config.toml` yalnız YERELİ bağlar — prod paneli 🔒 kullanıcı adımıdır; "prod
  parola politikası düzeltildi" HÜKMÜ verilmez.
- Prod'a migration/ayar uygulanmaz (yalnız Actions + panel). Salt-okunur sorgu serbest.
- Kapsam dışı refactor yok; #11 (file_size_limit eksikleri) DÜŞÜK turundadır, bu turda
  kovalar için YALNIZ `allowed_mime_types` yazılır.

---

## Faz 1 — #2 + #7: Depolama MIME beyaz listesi (Sonnet)

1. **Envanter (önce):** uygulama katmanının kova-başına kabul ettiği MIME türlerini
   çıkar — `magic-bytes.ts` beyaz listesi + her yükleme yolunun doğrulayıcısı
   (children foto, reports foto, class-media, bulletin foto, documents [tutanak PDF +
   vasi belgeleri], org-logos [G19: webp YOK]). Tablo halinde karta işle.
2. **Migration** `20260823110000_g27_bucket_mime.sql`: 6 kovaya
   `update storage.buckets set allowed_mime_types = array[...] where id = '...';`
   Başta GERİ ALMA yorumu (`set allowed_mime_types = null`). `create` yok, idempotent.
3. **pgTAP** `76_g27_bucket_mime.sql`: 6 kova × `allowed_mime_types` assert
   (+ `org-logos` public=true mevcut durumu ve SVG/HTML'in listede OLMADIĞI assert'leri).
4. **Savunma derinliği (#2b):** `download` seçeneği eksik `createSignedUrl` çağrılarına
   ekle — istemci 2 nokta + EF envanterinde çıkanlar. Görüntüleme UX'i bozan yer varsa
   (ör. `<img>` src olarak kullanılan imzalı adres) o nokta İSTİSNA olarak raporlanır,
   körlemesine değiştirilmez ("işlev bozan değişiklikte dur" ilkesi).

**Doğrulama:** pgTAP 76 dosya yeşil; yerel yığında kova güncellemesi hatasız;
istemci değişikliklerinde vitest + build + bundle bütçesi.

## Faz 2 — #3 kalanı: #9 CSP + #16 ham mesajlar (Sonnet)

1. **Scrub yeterlilik teyidi (önce):** `lib/sentry.ts`'nin 09 raporunun beklentisini
   (URL sorgu parametreleri + hata mesajı temizliği) karşıladığını denetle;
   `captureException`'a giden yolları envanterle. Eksik varsa DUR, Opus'a bildir
   (kapsam genişletme kararı Fable/kullanıcıya çıkar).
2. **#16:** `guards.tsx:165` + `use-organization.tsx:46` — ham `error.message` yerine
   sabit, kod-tabanlı mesaj (i18n gerekmez, kullanıcıya gösterilmiyor; mevcut EF sabit-kod
   emsaliyle uyumlu). Davranış (Navigate/fallback) DEĞİŞMEZ.
3. **#9:** `_headers` `connect-src`'e Sentry DE ingest'i ekle (en dar kalıp; canlı
   paketteki DSN host'uyla doğrulanır). Bu bir GEVŞETMEDİR (mevcut zorlayıcı CSP'ye
   izinli host ekleme) — kartın "önce report-only" kuralı YENİ CSP eklemek içindir,
   burada kırılma riski yok; yine de rapora gerekçesi yazılır. `_headers` tek-kaynak
   kuralı korunur (`netlify.toml`'a dokunulmaz).

**Doğrulama:** vitest + build; `_headers` içeriği diff'le gösterilir; iki throw
noktasının yeni mesajlarında tablo/kolon adı geçmediği grep'le kanıtlanır.

## Faz 3 — #4: Parola politikası (Sonnet: 1 satır; 🔒 kullanıcı: panel)

1. `config.toml:182` `minimum_password_length = 6` → `10` (istemci `PASSWORD_MIN`
   ile tutarlılık; yalnız yerel geliştirmeyi bağlar).
2. **🔒 Kullanıcı adımları (kapanış raporuna adım adım yazılır):** Supabase panel →
   prod projesi → Authentication → parola minimum uzunluğu 10 + "Leaked password
   protection" AÇ. Doğrulama: advisor `auth_leaked_password_protection` uyarısının
   düşmesi (salt-okunur advisor çekimiyle teyit ederiz).

## Faz 4 — Doğrulama + kapanış (Opus denetim, Fable rapor)

1. Tam pgTAP (beklenen 76 dosya; assert sayısı Faz 1'de netleşir) + vitest + build +
   lint + bundle bütçesi + `dist`'te `service_role` 0.
2. Salt-okunur prod teyitleri: kovalar hâlâ null (beklenen — migration zincirde),
   advisor durumu. Kapanış-sonrası doğrulama sorguları rapora yazılır.
3. Opus inceleme turu → düzeltmeler → nihai onay.
4. Kapanış raporu `docs/audit/27-guvenlik-yuksek.md` + hafıza güncellemesi.
   DUR — ORTA turu (#6, #8, #10) kullanıcı onayına kalır.

---

## Roller

Fable: plan + nihai rapor. Opus: görev kartları + inceleme. Sonnet: tüm kod/SQL.
Eş zamanlı en çok 3 ajan. Push/PR yok; prod'a uygulama yok.
