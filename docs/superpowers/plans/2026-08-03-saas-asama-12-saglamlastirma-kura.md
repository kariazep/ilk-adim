# Aşama 12 — Sağlamlaştırma + Kura (Şeffaflık Motoru) Uygulama Planı

> **Ajanlar için:** superpowers:subagent-driven-development ile görev görev uygulanır.
> Görev sırası HİYERARŞİKTİR: 1-3 (temel sağlamlaştırma) bitmeden 4+ (kura) başlamaz —
> kura, idempotency/rate-limit/audit altyapısına bağımlıdır (teknik-mimari.md §7.1a).

**Hedef:** Revize mimarinin (2026-08-02 v2 birleştirmesi) uygulamada karşılığı olmayan
tüm MVP-öncesi maddelerini hiyerarşik sırayla kapatmak: DB sağlamlaştırma + istismar
koruması + CI/Netlify sertleştirme + **Kura commit-reveal motoru** (teknik-mimari.md
§7.2b) + E2E iskeleti. Kabul: "Test döneminde çekim yapılıp yerleşen çocuk kayda
dönüyor; tutanaktaki kod doğrulama sayfasında hash'leri doğruluyor."

**Mimari:** İnce EF → SECURITY DEFINER RPC deseni (aidat emsali); kura yazması tek
`lottery_lock_draw` RPC'sinde (advisory lock + tek transaction + commit-reveal);
doğrulama auth'suz `/dogrula/:kod` rotası + `lottery_verify` EF.

**Stack:** Mevcut monorepo (apps/web + packages/shared + supabase). Yeni bağımlılıklar
(gerekçeleri §19 kararlarında): `pdf-lib` (yalnız Edge, tutanak) · `@playwright/test`
(devDependency, E2E iskeleti). Başka bağımlılık YOK.

## Global Kısıtlar

- teknik-mimari.md tek doğru kaynak; bu plan §7.1a, §7.2b, §7.2c, §8.9, §8.10, §10.4b,
  §12.2a, §12.4 bölümlerini uygular. Çelişkide doküman kazanır.
- TS strict, `any` yasak; metinler feature `messages.ts`'inde Türkçe; ham hex/px/`dark:`
  yasak (design-guard); ekranda yalnız `components/ui/`; her ekranda 4 durum.
- Her yeni tabloda: `id`'den sonra `organization_id not null` + RLS + index + enum
  CHECK + **kiracı izolasyonu negatif pgTAP** + migration sonunda grant bloğu.
- RPC guard'ları `coalesce(public.current_role(org),'')` fail-closed; `public.` öneksiz
  `current_role` YASAK; rol daraltma AND-sarılı (§4.3).
- ÜÇ KAPI sırası ve Türkçe hata literalleri: `yetkisiz` → `abonelik_yok` → `ozellik_yok`
  (kura anahtarı: `lottery`); alan cast'leri kapılardan SONRA; cast-sarma dörtlüsü
  (22P02/22007/22008/22003 → `gecersiz_girdi`).
- `Math.random()` / `order by random()` YASAK — karıştırma yalnız pgcrypto digest
  tabanlı deterministik akış (§7.2b algoritması BİREBİR).
- Commit'ler Türkçe Conventional + `Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>`;
  aşama içinde yalnız yerel commit.
- Lokal doğrulama: `npx supabase db reset` + `npx supabase test db` + apps/web
  `npm run lint && npm run typecheck && npm run test`.

---

### Görev 1: Sağlamlaştırma migration'ı — CHECK'ler + dayanıklılık tabloları

**Dosyalar:** Create `supabase/migrations/20260803100000_saglamlastirma.sql`,
`supabase/tests/database/15_saglamlastirma.sql`.

**İçerik:**
1. Eksik enum CHECK'leri `alter table … add constraint … check (…) not valid` +
   `validate constraint` ile: `organization_members.role` (owner|admin|teacher|parent),
   `organization_members.status` (active|suspended), `organizations.status`
   (active|suspended|cancelled), `children.status` (active|on_leave|graduated|left),
   `children.gender` (null|female|male|unspecified), `invitations.role`,
   `subscriptions.status` (trialing|active|past_due|cancelled), `fee_plans.period`
   (monthly|term|yearly), `invoices.status` (pending|partial|paid|overdue|cancelled),
   `payments.method` (cash|transfer|card), `announcements.audience` (all|classes|staff).
   (attendance.status ve daily_reports.mood ZATEN var — dokunma.)
2. `create index if not exists guardians_org_phone_idx on guardians (organization_id, phone);`
3. `alter table subscriptions add column if not exists feature_overrides jsonb not null default '{}';`
4. §7.1a tabloları AYNEN: `idempotency_keys` (RLS açık, policy YOK) + `rate_limits`
   (RLS açık, policy YOK) — client erişimi kapalı; grant bloğu standart.
5. pg_cron: `cleanup_idempotency_keys` (günlük, 24 saatten eski satırlar) +
   `cleanup_rate_limits` (günlük, 48 saatten eski pencereler) — idempotent schedule
   (mark-overdue-invoices emsali: önce unschedule if exists).
6. pgTAP: her CHECK için 1 negatif insert; idempotency_keys/rate_limits'e authenticated
   erişiminin reddi; guardians index varlığı; feature_overrides default `{}`.

**Kabul:** `db reset` temiz; mevcut 368 pgTAP + yeni testler yeşil; mevcut seed/testler
CHECK'lerle çakışmıyor (çakışan varsa test verisi düzeltilir, CHECK gevşetilmez).

### Görev 2: Feature override + audit kataloğu (shared + RPC güncellemesi)

**Dosyalar:** Create `packages/shared/src/features.ts`, `packages/shared/src/audit-actions.ts`;
Modify `supabase/migrations/20260803100000_saglamlastirma.sql` (Görev 1 dosyasına
`effective_features` SQL yardımcısı eklenir), `apps/web/src/features/fees/api.ts`
(`fetchOrgFeatures` → override birleşimi), fees RPC'lerinde `ozellik_yok` kapısı;
Test: `apps/web/tests/shared/features.test.ts`, `apps/web/tests/shared/audit-actions.test.ts`.

**İçerik:**
- `features.ts`: `FEATURE_KEYS = ['fees','lottery','ai','parent_portal','excel_export','multi_branch'] as const` +
  `effectiveFeatures(plan, overrides)` (`{...plan, ...overrides}`; bilinmeyen anahtar
  atılır; değerler boolean'a daraltılır) — çekirdek modüller bayrakta ARANMAZ (§6.4).
- SQL: `public.effective_feature(p_org uuid, p_key text) returns boolean` SECURITY
  DEFINER yardımcısı (aktif abonelik satırından `coalesce(feature_overrides->>key,
  plans.features->>key, 'false')::boolean`); `save_fee_plan/generate_invoices/
  record_payment/cancel_invoice` içindeki `ozellik_yok` kontrolü bu yardımcıya geçirilir
  (davranış değişmez — pgTAP mevcut testleri bozmamalı; override'lı yeni pozitif/negatif
  test eklenir: starter org'a `{"fees":true}` override → kapı açılır).
- `audit-actions.ts`: §7.2c kataloğu `as const` dizi; test, `supabase/migrations/*.sql`
  içindeki `insert into audit_log` literallerini (regex `action` değeri) katalogla
  karşılaştırır (firebase-guard'ın ?raw glob deseni emsal) + katalog-dışı literal = fail.
- `fetchOrgFeatures` (fees/api.ts): sorguya `feature_overrides` eklenir, birleşim
  `effectiveFeatures` ile; `orgFeaturesQueryOptions` tüketicileri değişmez.

**Kabul:** vitest + pgTAP yeşil; starter-402 mevcut davranışı korunuyor; override
deneyi pgTAP'ta kanıtlı.

### Görev 3: CI/Netlify sertleştirme + küçük zorunlular

**Dosyalar:** Modify `apps/web/netlify.toml` (§12.4 başlık bloğu AYNEN),
`apps/web/index.html` (`<meta name="theme-color">` — app.css'teki natural-sage hex'i),
`.github/workflows/saas-ci.yml` (build+bütçe adımı); Create
`apps/web/src/styles/print.css` (iskelet: `@media print` sidebar/topbar/aksiyon gizleme,
A4 15mm) + `apps/web/scripts/check-bundle-budget.mjs` (ana chunk gzip ≤ 250 KB; eski
uygulamanın scripti emsal, kopya değil uyarlama); `apps/web/src/main.tsx` print.css importu.

**Kural:** saas-ci'de build adımı `working-directory: apps/web`; pgTAP adımı ASLA
düşürülmez. design-guard print.css'i taramalı (ham hex yasağı orada da geçerli;
gerekiyorsa allowlist'e gerekçeli istisna EKLENMEZ — token değişkenleri kullanılır).

**Kabul:** `npm run build` + bütçe scripti lokalde yeşil; netlify.toml başlıkları
curl -I ile lokal preview'da görünmese de dosyada doğru (Netlify-side); CI yaml lint'i
(actionlint yoksa gözle) temiz.

### Görev 4: Kura migration'ı — commit-reveal şeması

**Dosyalar:** Create `supabase/migrations/20260803110000_kura_sema.sql`; Rewrite
`supabase/tests/database/05_lottery.sql` (yeni şemaya) — eski
`20260727225357_lottery.sql` DEĞİŞTİRİLMEZ (tarihçe); yeni migration eski üç tabloyu
`drop table … cascade` ile kaldırıp §7.2b şemasını AYNEN kurar (tablolar boş —
veri kaybı yok; pgTAP ile boşluk assert edilir).

**İçerik:** `applications` (yeni kolonlar: `status` CHECK'li beşli, `child_id` FK) —
mevcut applications tablosu da boş olduğundan drop+create temiz; `lotteries`,
`lottery_snapshots`, `lottery_results` (`unique(lottery_id,rank)` dahil),
`distributions` — §7.2b SQL'i BİREBİR. RLS: dört tabloda select yalnız owner/admin
(AND-sarılı değil — rol-daraltmasız staff modülü: `organization_id in (…) and
coalesce dışı public.current_role(organization_id) in ('owner','admin')`); yazma
policy'si YOK. `pgcrypto` extension'ı garanti edilir. Grant bloğu. İzolasyon +
rol (teacher/parent select reddi) pgTAP negatifleri.

### Görev 5: Deterministik karıştırma fonksiyonu + sabit vektörler

**Dosyalar:** Görev 4 migration'ına ek migration `20260803120000_kura_shuffle.sql`;
Test `supabase/tests/database/16_kura_shuffle.sql`; Create
`packages/shared/src/lottery-shuffle.ts` + `apps/web/tests/shared/lottery-shuffle.test.ts`.

**İçerik:** `public.lottery_shuffle(p_ids uuid[], p_seed bytea) returns uuid[]`
IMMUTABLE saf fonksiyon: Fisher–Yates; rastgele kaynak `digest(p_seed || int4send(sayac), 'sha256')`
4'er bayt → uint32 → rejection sampling (`üst sınır = floor(2^32 / k) * k`); TS eşleniği
`lottery-shuffle.ts` (WebCrypto'suz, `@noble/hashes` GEREKMEZ — sha256'yı sync üretmek
için Deno/tarayıcı `crypto.subtle` async olduğundan TS tarafı async fonksiyondur).
**3 sabit vektör** (aynı seed+girdi → beklenen sıra) hem pgTAP'ta hem vitest'te AYNI
değerlerle assert edilir — vektörler görevde üretilip her iki teste sabitlenir; iki
implementasyon aynı çıktıyı vermek ZORUNDA (tolerans yok). Katmanlama (tiers) shuffle'ın
DIŞINDA kalır (Görev 6'da RPC uygular) — fonksiyon tek katmanı karıştırır.

### Görev 6: `lottery_lock_draw` RPC — kilitle ve çek

**Dosyalar:** Create `supabase/migrations/20260803130000_kura_rpc.sql`; Test
`supabase/tests/database/17_kura_rpc.sql` (plan ≥ 40).

**İçerik (sıra bağlayıcı — §7.2b):** `lottery_lock_draw(p jsonb) returns jsonb`
SECURITY DEFINER: ÜÇ KAPI (`lottery` anahtarı, `effective_feature` ile) → cast-sarma →
`pg_advisory_xact_lock(hashtext(org||':lottery:'||id))` → durum kontrolü (`draft` değilse
`kura_kilitli`; approved ise `kura_onaylandi`) → havuz: dönemin `pending` başvuruları
(deleted_at null) — boşsa `havuz_bos` → kanonik JSON snapshot + `payload_hash`
(sha256, key-sıralı) → `seed = gen_random_bytes(32)`, `seed_hash`, `locked_at` →
`criteria.tiers` katmanlaması (priority_flags anahtarları; eşleşmeyenler son katman) →
katman başına `lottery_shuffle` → global sıra → ilk `quota` = `placed`, sonraki
`reserve_count` = `reserve` (rank sürekli), kalan `waitlisted` → `lottery_results`
insert + `applications.status` güncelle → `seed` aç, `result_hash` (kanonik sonuç
listesi sha256), `drawn_at`, `verify_code` (16 haneli hex, unique-retry) → `status='drawn'`
→ `audit_log('lottery.drawn')` → dönüş `{placed:n, reserve:n, waitlisted:n, verify_code}`.
pgTAP: üç kapı negatifleri, determinizm (aynı seed'i elle verip — test yolu için
`p.test_seed` YOK; determinizm sabit-vektör fonksiyon testinde, RPC'de durum-makinesi/
sayım/rank-unique/ikinci-çağrı-`kura_kilitli` testleri), advisory lock ikiz-bağlantı
denemesi (aidat FOR UPDATE deneyi emsal — incelemeci canlı kanıt ister).

### Görev 7: Başvuru + onay + kayda dönüştürme RPC'leri

**Dosyalar:** Görev 6 dosyasına ikinci migration `20260803140000_kura_islem_rpc.sql`;
Test `supabase/tests/database/18_kura_islem.sql`.

**İçerik:** `save_application(p)` (insert/update; dönem kurası `drawn/approved` ise
`kura_kilitli`; withdraw = status'e `withdrawn`), `approve_lottery(p)` (yalnız owner —
`yetkisiz` admin'e de kapalı DEĞİL: owner/admin; `drawn` değilse `gecersiz_durum`;
`minutes_url` parametresiyle `approved_at` + status + audit `lottery.approved`),
`enroll_application(p)` (yalnız `placed`; sınıf id zorunlu; paket çocuk limiti kontrolü —
`limit_asildi`; `children` insert + `applications.status='enrolled'` + `child_id` bağı +
audit `application.enrolled`; Idempotent: aynı başvuru ikinci çağrıda `zaten_kayitli`).
Hepsi DEFINER + ÜÇ KAPI + cast-sarma.

### Görev 8: Edge katmanı — manage-lottery + lottery_verify + idempotency/rate-limit yardımcıları

**Dosyalar:** Create `supabase/functions/_shared/idempotency.ts`,
`supabase/functions/_shared/rate-limit.ts`, `supabase/functions/manage-lottery/index.ts`,
`supabase/functions/lottery-verify/index.ts`; Modify
`supabase/functions/create-organization/index.ts` (Idempotency-Key retrofiti).

**İçerik:** `idempotency.ts`: `withIdempotency(key, orgId, fn)` — anahtar varsa saklı
yanıtı dön; yoksa çalıştır+kaydet (service client). `rate-limit.ts`:
`assertRate(key, limit, windowSec)` → aşımda `hiz_siniri`. `manage-lottery`: ince EF,
action→RPC (`lock_draw` Idempotency-Key ZORUNLU — başlık yoksa 400 `idempotency_gerekli`);
ERROR_STATUS haritası (manage-fees emsali + `kura_kilitli/kura_onaylandi/havuz_bos/
gecersiz_durum/zaten_kayitli:409`, `hiz_siniri:429`). `lottery-verify`: auth'suz
(`verify_jwt` kapalı — config.toml), `assertRate('lottery_verify:'+ip, 30, 60)`,
verify_code → PII'siz set (§7.2b listesi); bulunamazsa 404.

### Görev 9: Shared şemalar + istemci doğrulayıcı

**Dosyalar:** Create `packages/shared/src/lottery.ts`; Test
`apps/web/tests/shared/lottery.test.ts`.

**İçerik:** zod: `criteriaSchema` (`tiers: string[][]` ≤5 katman, anahtarlar
`priority_flags` sözlüğünden; `tie_note` ≤200), `applicationSchema` (ad/soyad 1..80,
doğum tarihi geçerli yerel tarih — isValidCalendarDate kalıbı, telefon deseni,
`priority_flags` bilinen anahtarlar), `lockDrawInputSchema`, `enrollInputSchema`;
`LOTTERY_STATUSES/APPLICATION_STATUSES/PRIORITY_FLAG_KEYS` sabitleri; doğrulama
yardımcısı `verifyLotteryIntegrity({payload, seed, results, hashes})` — istemcide
payload_hash/seed_hash/result_hash yeniden hesaplar (crypto.subtle) ve karşılaştırır
(Görev 5 vektörleriyle test).

### Görev 10: Ekranlar I — başvurular + sidebar gruplama

**Dosyalar:** Create `apps/web/src/features/lottery/{api.ts,messages.ts}`,
`features/lottery/components/application-form-dialog.tsx`,
`apps/web/src/routes/lottery/applications.tsx`; Modify `routes/router.tsx`,
`components/layout/sidebar.tsx` (gruplu yapı: OKUL / GÜNLÜK AKIŞ / MALİ İŞLER / KURA /
AYARLAR + Kura nav aktif — frontend-design skill eşgüdümü), permissions zaten hazır
(`lottery.manage`). Test: `tests/routes/lottery-applications.test.tsx`, layout testleri.

**İçerik:** Dönem seçici (varsayılan: gelecek yıl "2027-2028"), keyset-25 liste
(ad, doğum, veli+telefon, öncelik rozetleri — accent pill, durum rozeti), ekle/düzenle
Dialog (RHF+zod), withdraw ConfirmDialog; dört durum + `ozellik_yok` "Paket yükselt"
EmptyState (fees emsali); filtreler `useSearchParams`'ta (yeni ekran kuralı §10.2).

### Görev 11: Ekranlar II — çekim + sonuçlar + kayda dönüştürme

**Dosyalar:** Create `routes/lottery/draw.tsx`, `routes/lottery/results.tsx`,
`features/lottery/components/{draw-confirm-dialog,enroll-dialog}.tsx`; router.
Test: `tests/routes/lottery-{draw,results}.test.tsx`.

**İçerik:** Draw: kura formu (başlık/dönem/kontenjan/yedek/katman şablonları),
havuz önizleme sayacı, "Kilitle ve Çek" ConfirmDialog (geri dönüşsüzlük metni) →
Idempotency-Key'li mutasyon → sonuç özeti + hash üçlüsü + doğrulama linki kopyalama.
Results: kura seçici, asil/yedek listeleri (LotteryTicket + rank), "Onayla" (owner
akışı; tutanak Görev 12'ye kadar `minutes_url` boş geçilebilir — buton Görev 12'de
bağlanır), "Kayda dönüştür" (sınıf seçimli Dialog, limit hatası eşlemesi). 4 durum +
optimistic YOK (tek seferlik işlemler — normal mutasyon + invalidate).

### Görev 12: Tutanak PDF + doğrulama sayfası

**Dosyalar:** Create `supabase/functions/lottery-report/index.ts` (pdf-lib; §7.2b
tutanak içeriği: başlık/kontenjan/katmanlar/hash üçlüsü/iki damga/asil-yedek listeleri/
imza satırları/doğrulama kodu; `documents` bucket'a yazar, `approve_lottery`'ye
`minutes_url` verir), `apps/web/src/routes/dogrula.tsx` (public layout — auth'suz;
kod girişi + `lottery-verify` çağrısı + `verifyLotteryIntegrity` "kendin doğrula"
bölümü); router (auth dışı rota). pdf-lib importu yalnız Edge (`npm:pdf-lib`) —
apps/web bundle'ına GİRMEZ. Test: dogrula route testi (mock verify yanıtı + bütünlük
fonksiyonu gerçek implementasyonla).

### Görev 13: E2E iskeleti + kabul otomasyonu

**Dosyalar:** Create `apps/web/e2e/playwright.config.ts`, `apps/web/e2e/kura-kabul.spec.ts`
(+ mümkünse `temel-akis.spec.ts`: kayıt→onboarding duman), `.github/workflows/saas-e2e.yml`
(yalnız `workflow_dispatch`; supabase start + vite preview + playwright);
`apps/web/package.json` devDep `@playwright/test` + `test:e2e` scripti.

**İçerik:** Kabul akışı: okul kur → 12+ başvuru gir → kura oluştur (kontenjan 10,
yedek 3) → kilitle-ve-çek → sonuçlar (10 asil + sıralı yedek) → kayda dönüştür →
çocuk listesinde görünür → `/dogrula/:kod` hash doğrulaması yeşil. day-picker/Sheet
dersleri (hafıza: Bugün-öneki regex, Escape yasağı, `.last()`) uygulanır.

### Görev 14: Doküman senkronu + aşama kapanışı

teknik-mimari.md işaretleri ("Aşama 12 kalemi" notları TAMAMLANDI'ya çevrilir; §11.2
kura kartlarına uygulama kararları REVİZYON notu), CLAUDE.md gerekiyorsa; ledger
kapanışı; tüm kapılar (lint/typecheck/vitest/pgTAP/build+bütçe/design-guard) + kabul
E2E kanıtı; toplu push + PR — kullanıcı onayı sonrası.
