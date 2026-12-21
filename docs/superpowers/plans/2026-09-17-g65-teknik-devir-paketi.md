# G65 — Teknik devir paketi · Uygulama Planı

> **Ajan dağıtımı:** her dalga `fable-opus-sonnet` (Opus böler → Sonnet-A ‖ Sonnet-B → Opus denetler, ≤ 2 düzeltme turu). Fable kod yazmaz;
> kapı + commit Fable'ındır. Dalga D (tam kapı, push, bulut kanıtı, belgeler) Fable'ındır.

**Hedef:** G61/G62/G64 devirlerini tek pakette kapatmak: oran sınırı yanıtlarında kalan süre (T1), jsdom'suz testlerin `node` ortamına ayrılması
(T2), e2e fikstür temizliği (T3), `get_document_compliance` `roster` self-join'inin kaldırılması (T4), deneme çağrısı oran sınırı (T5),
`CHILD_PHOTO_MAX_BYTES` tek kaynak (T6), e2e'nin `dev` push'unda otomatik tetiği (K8), `lottery-report` boot hafifletme + bulut logu (K9).

**Spec:** `docs/superpowers/specs/2026-09-17-g65-teknik-devir-paketi-design.md` (§0 keşif, §1 kararlar).

## Küresel kısıtlar (her görev kartına dahil)

- CLAUDE.md: Fable kod yazmaz; Sonnet `npm run build` koşmaz (Dalga C'de tam vitest ÖLÇÜMÜ Sonnet-A'ya verilir — tek ağır iş), commit atmaz,
  atanmamış dosyaya dokunmaz; UI metni yalnız `messages.ts`; ham hex/`dark:`/ham `<button>`/`<input>` yok; yeni npm/deno bağımlılığı YOK;
  `NOT IN (select` yok; `service_role` istemcide yok.
- Migration damgası **`20260917110000`** (en büyük `20260917100000`); baş yorumda geri alma; fonksiyon migration'ı üçlü `revoke` + `grant`.
- Deno yerelde YOK: `npx -y deno@2 check supabase/functions/<ef>/index.ts`. pgTAP `npx -y supabase@2.116.0 db reset` / `test db` (kökten).
- Her ölçülebilir iddia komut + çıktı özeti; grep ölçütleri **kod satırında** ya da dar dizinle (yorum satırı sayılır — G64 dersi ×3).
- Opus düşük bulguları bir sonraki dalgaya taşınır.

## Faz 0 — Keşif çapaları

| Alan | Bulgu |
|---|---|
| `rate-limit.ts` | `pencereBaslangici(windowSec)` = `floor(now/windowSec)*windowSec`; `assertRate(service,key,limit,windowSec)`; `peekRate`/`hitRate` |
| 429 siteleri (17) | ai-assistant :510/:602/:771/:961 · health :78 · lottery-verify :143/:198/:218/:265 (peek) /:271 · manage-attendance-alerts :1111 · manage-child :149 · manage-mfa :519 · manage-payment-receipts :432 · manage-staff :79 · platform-admin :194 · public-prereg :184 |
| İstemci `hiz_siniri` tüketicileri | mfa/messages :31 · prereg/messages :168,185 · kura-public/messages :151,346 + routes/kura.tsx :121 + kura-takip.tsx :121 · lottery/messages :1168,1271 · attendance-alerts/messages :42,346 · children/messages :632 (`CHILDREN_HATA_MESAJLARI` TAM-anahtar) · staff :179 (günlük, değişmez) · assistant :67 / development :102 / official-letter :318 / reminders :155 (günlük, değişmez) |
| `edgeErrorCode` | `features/shared/edge-error.ts` (33 tüketici); gövde `{ error }` json |
| DOM kullanan `.test.ts` (11) | `tests/features/{auth-api-signout,bulletins-api,children-api,media-api,messages,onboarding-api,parent-portal-api,staff-api,use-excel-aktar}.test.ts`, `tests/lib/theme.test.ts`, `tests/print-baslik.test.ts` |
| e2e env | `kurulum.ts:39-40` `SUPABASE_SERVICE_ROLE_KEY` (yerel sabit yedekli), `SUPABASE_URL`, `SUPABASE_ANON_KEY`; `playwright.config.ts:38` `loadDotEnv` + `:60 globalSetup` |
| `get_document_compliance` | `20260903140000:82-176`: `roster` → `hucre` (join document_catalog + left join child_documents) → `hesap` → `hesap2` → son `select … from roster r join hesap2 h on h.child_id = r.id group by r.*` |
| pgTAP | `101_g45_uyum.sql` (uyum RPC assert'leri, boş roster #11); perf kalıbı `supabase/perf/g59_uyum_olcum.sql` (520 çocuk, tohum org) |
| CI | `saas-ci.yml` tek `ci` job'ı (pgTAP son adım), `permissions` yok; `saas-e2e.yml` `workflow_dispatch` + `workflow_run`, `concurrency: saas-e2e-<dal>` |
| `lottery-report` | `:68-71` statik `pdf-lib`, `fontkit`, `INTER_REGULAR_BASE64`; `:613-617` `base64ToBytes` + `PDFDocument.create()` + `registerFontkit` |

---

## Dalga A — SQL (T4) ‖ EF (T1 sunucu + T5 + K9-b) (1 koşu · `G65-A`)

> **KAPANDI 2026-09-17 — koşu `wf_e46ccb2d-fc1` (4 ajan, ≈ 0,59 M token, 23,3 dk, kabul tur 0).** Fable kapısı: `db reset` temiz ·
> pgTAP **117 / 5636 PASS** (101 değişmeden) · `deno check` 11/11 · vitest 3 dosya / 120 · `tsc`/lint temiz · 16 dosya. **Perf (2000 çocuk,
> ANALYZE'siz):** önce 1 521 / 1 421 / 1 319 ms → sonra 256 / 204 / 208 ms (Opus bağımsız: 1 317-1 378 → 201-207 ms; ≈ 6,5×).
> `retryAfterSec` 18 sitede; `kalanSaniye` `_shared/rate-limit-kalan.ts` saf modülde (vitest aynası); `lottery-report` üç `await import`.
> **Plan düzeltmesi:** A1 taslağındaki `grant … to authenticated, service_role` HATALIYDI — HEAD ACL yalnız `authenticated`; Sonnet-A görev
> kartına uyup `service_role` eklemedi (dar duruş, doğru). **Opus düşük → Dalga B:** `manage-mfa` GoTrue `over_request_rate_limit`
> aktarımı `retryAfterSec` TAŞIMAZ (pencere bilinmiyor) — istemci `hizSiniriMetni` süresizde varsayılan metne düşer (zaten tasarım).
> Bulut e2e `35185933046` (bu değişiklik ÖNCESİ, G64 push'u): 10/10 yeşil, `kura-kabul` dahil — 546 tekrar etmedi; K9-b sertleştirme kalır.

**Sonnet-A (SQL):**
- `supabase/migrations/20260917110000_g65_uyum_roster_tek_referans.sql` — YENİ.
- `supabase/perf/g65_roster_olcum.sql` — YENİ.

**Sonnet-B (EF):**
- `supabase/functions/_shared/rate-limit.ts` — `kalanSaniye`, `RateLimitExceededError.retryAfterSec`.
- 10 EF `index.ts` (ai-assistant, health, lottery-verify, manage-attendance-alerts, manage-child, manage-mfa, manage-payment-receipts,
  manage-staff, platform-admin, public-prereg) — 429 gövdesi + T5.
- `supabase/functions/lottery-report/index.ts` — K9-b lazy import.
- `apps/web/tests/functions/rate-limit-kalan.test.ts` — YENİ (`kalanSaniye` aynası; `rate-limit.ts` yalnız `import type` taşır → vitest import edebilir; edemezse `_shared/rate-limit-kalan.ts` saf modüle çıkarılır, `rate-limit.ts` onu import eder).

### A1 — Migration (T4)
```sql
-- G65 T4 — get_document_compliance: `roster` CTE tek referansa indirildi (O(n²) self-join kalktı).
-- Spec: docs/superpowers/specs/2026-09-17-g65-teknik-devir-paketi-design.md §1 T4; rapor 59 §3.
-- Geri alma (rollback): 20260903140000_g45_uyum_duzeltme.sql:46-179 gövdesi yeniden koşulur (create or replace + revoke/grant).
-- Değişen TEK şey: `hucre` CTE'si çocuk kolonlarını (id, first_name, last_name, class_id, sinif, sinif_renk, special_education,
-- enrollment_date) taşır; son SELECT `roster`'a değil yalnız `hesap2`'ye gruplanır. JSON şekli, sıralama, özet formülleri AYNEN
-- (101_g45_uyum.sql değişmeden yeşil). Kapılar (biçim/rol/abonelik/lokasyon/öğretmen) AYNEN.
create or replace function public.get_document_compliance(p jsonb) returns jsonb … as $$
  -- declare/kapılar 20260903140000 ile BİREBİR
  with roster as ( … AYNEN … ),
  hucre as (
    select r.id as child_id, r.first_name, r.last_name, r.class_id, r.sinif, r.sinif_renk, r.special_education,
           dc.doc_type, … (mevcut alanlar AYNEN) …
    from roster r
    join document_catalog dc on dc.organization_id = v_org and dc.aktif
    left join child_documents cd on cd.organization_id = v_org and cd.child_id = r.id and cd.doc_type = dc.doc_type
  ),
  hesap as (…AYNEN…), hesap2 as (…AYNEN…)
  select jsonb_build_object('satirlar', …, 'ozet', …) into v_sonuc
  from (
    select jsonb_build_object('child_id', h.child_id, 'ad', h.first_name, 'soyad', h.last_name, 'class_id', h.class_id,
             'sinif', h.sinif, 'sinif_renk', h.sinif_renk, 'special_education', h.special_education,
             'gerekli_sayisi', …, 'belgeler', jsonb_agg(… order by h.sira)) as satir
    from hesap2 h
    group by h.child_id, h.first_name, h.last_name, h.class_id, h.sinif, h.sinif_renk, h.special_education
  ) s;
  return v_sonuc;
$$;
revoke all on function public.get_document_compliance(jsonb) from public, anon, authenticated;
grant execute on function public.get_document_compliance(jsonb) to authenticated;   -- HEAD ACL birebir (service_role YOK)
```
(Sonnet 20260903140000 gövdesini KOPYALAYIP yalnız bu iki noktayı değiştirir; yorum satırlarındaki "KK6 get_pending_counts kopyalar" notu korunur.)
Boş roster'da `from hesap2` sıfır satır → dış agregat yine 1 satır üretir (mevcut yorum geçerli kalır; 101 #11 kilitler).

### A2 — Perf betiği `supabase/perf/g65_roster_olcum.sql`
G59 kalıbı: `\timing on`, `begin`, tohum org'a `generate_series(1,2000)` çocuk (iki sınıfa dönüşümlü) + belge satırları (%60), owner JWT,
**ANALYZE ÇALIŞTIRILMAZ** (bayat istatistik senaryosu), 1 ısınma + 3 ölçüm `get_document_compliance`, ardından `explain (analyze, format text)`
ile eşdeğer sorgu YERİNE `auto_explain` yoksa yalnız süre; `rollback`. Sonnet-A ÖNCE HEAD'deki fonksiyonla (`db reset`, migration'ı henüz
eklemeden) koşup "önce" süresini, migration'ı ekleyip `db reset` ile "sonra" süresini raporlar. Hedef: sonra < 300 ms (2000 çocuk, ANALYZE'siz).

### A3 — `rate-limit.ts` (T1 sunucu)
```ts
export function kalanSaniye(windowSec: number, nowMs: number = Date.now()): number {
  const nowSec = Math.floor(nowMs / 1000);
  const windowEnd = (Math.floor(nowSec / windowSec) + 1) * windowSec;
  return Math.max(1, windowEnd - nowSec);
}
export class RateLimitExceededError extends Error {
  readonly retryAfterSec: number;
  constructor(key: string, retryAfterSec: number) { super(`hiz_siniri:${key}`); this.name = 'RateLimitExceededError'; this.retryAfterSec = retryAfterSec; }
}
// assertRate: throw new RateLimitExceededError(key, kalanSaniye(windowSec));
```
`pencereBaslangici` `kalanSaniye` ile aynı pencere formülünü paylaşır (yorum). Vitest aynası `tests/functions/rate-limit-kalan.test.ts`: `kalanSaniye(3600, Date.UTC(2026,8,17,10,20,0))` → 2400; pencere sınırında → 3600; `windowSec=300`, `nowMs` sınırdan 1 sn önce → 1.

### A4 — 17 EF 429 sitesi + T5
Her `if (e instanceof RateLimitExceededError) return json(429, { error: 'hiz_siniri' });` → `return json(429, { error: 'hiz_siniri', retryAfterSec: e.retryAfterSec });`.
`lottery-verify:265` (peek yolu): `return json(429, { error: 'hiz_siniri', retryAfterSec: kalanSaniye(RATE.takipFail.windowSec) });` (import).
`manage-child` `import` dry_run dalı: `svc` dry_run'da da oluşturulur; `await assertRate(svc, \`import-children-deneme:${orgId}\`, 60, 3600)` (aynı try/catch, 429). Dosya başı yorumuna G65 notu.

### A5 — `lottery-report` lazy import (K9-b)
Üst düzey `import { PDFDocument, PageSizes, rgb, type PDFFont, … } from 'npm:pdf-lib@^1.17.1'` → `import type { PDFFont, PDFImage, PDFPage, PDFDocument as PDFDocumentT } from 'npm:pdf-lib@^1.17.1';`
+ PDF üreten fonksiyonun başında `const { PDFDocument, PageSizes, rgb } = await import('npm:pdf-lib@^1.17.1'); const fontkit = (await import('npm:@pdf-lib/fontkit@^1.1.1')).default; const { INTER_REGULAR_BASE64 } = await import('../_shared/inter-base64.ts');`.
Değer olarak kullanılan `rgb`/`PageSizes` referansları bu kapsama alınır (yardımcı fonksiyonlara parametre ya da modül-içi `let` + tek yükleyici `pdfKitYukle()`). Davranış aynen; `deno check` temiz. Yorum: "G65 K9-b — boot hafifletme; 546 hipotezi rapor 63 §5".

**Kabul (A):** (1) `db reset` temiz; `test db` tam yeşil, `101_g45_uyum.sql` DEĞİŞMEDEN; migration'da `from roster r` TAM 1 kez (grep, yorum hariç), `join hesap2` YOK. (2) perf: 2000 çocuk ANALYZE'siz önce/sonra ms raporda, sonra < 300 ms. (3) `rate-limit-kalan.test.ts` 3 test yeşil; `grep -c "retryAfterSec" supabase/functions --include=index.ts -r` ≥ 17 ve `grep -rn "json(429, { error: 'hiz_siniri' })" supabase/functions` = 0. (4) manage-child dry_run `assertRate(…, 60, 3600)` var. (5) `lottery-report` üst düzey `pdf-lib`/`fontkit`/`inter-base64` DEĞER importu 0 (`import type` serbest), `await import(` 3; `npx -y deno@2 check` 11 EF temiz. (6) `tsc`, lint; `git diff --stat` tam 14 dosya (2 yeni SQL + 12 EF/test).
**Kapsam:** yukarıdaki dosyalar. **Yasaklar:** `_shared/*` diğer dosyalar; RPC JSON şeklini/kapılarını değiştirmek; EF'lerin diğer dallarını değiştirmek; `npm run build`.

---

## Dalga B — İstemci (T1 + T6) (1 koşu · `G65-B`)

> **KAPANDI 2026-09-17 — koşu `wf_43f16f9d-cbc` (4 ajan, ≈ 0,66 M token, 20,0 dk, kabul tur 0).** Fable kapısı: hedefli vitest 109 dosya /
> 2480 test · `tsc`/lint temiz · T6 grep'leri 0 · 24 dosya. 7 tüketici (mfa, prereg, kura-public + kura/kura-takip rotaları, lottery,
> attendance-alerts, children) `hizSiniriMetni`; `mapChildError` `hiz_siniri:90` → süreli metin. Opus düşük (2): (1) `hiz-siniri.ts`
> grep ölçütü fazla dar (JSDoc + `.saniye` property sayıldı; UI literal'i yok) — ölçüt dersi; (2) `MFA_METIN.hatalar` sözlüğü tam-anahtar
> tablosu olarak da kullanılıyor, `hizSiniriBaslik` bir kod değil ama tabloya girdi (pratik risk yok) → rapor 66 notu.

**Sonnet-A:** `apps/web/src/features/shared/edge-error.ts`, `apps/web/src/features/shared/messages.ts` (YENİ), `apps/web/src/features/shared/hiz-siniri.ts` (YENİ), `apps/web/tests/features/hiz-siniri.test.ts` (YENİ), `apps/web/tests/features/edge-error.test.ts` (varsa genişler, yoksa YENİ).
**Sonnet-B:** 6 özellik: `features/mfa/messages.ts`, `features/prereg/messages.ts`, `features/kura-public/messages.ts` (+ `routes/kura.tsx`, `routes/kura-takip.tsx` `t.hiz_siniri` dalları), `features/lottery/messages.ts`, `features/attendance-alerts/messages.ts`, `features/children/messages.ts` (`mapChildError` `hiz_siniri` dalı ÖNCE) + ilgili mevcut eşleyici testlerine birer test; T6: `packages/shared/src/children.ts` (`CHILD_PHOTO_MAX_BYTES` export), `features/children/api.ts` (import + re-export), `features/reports/api.ts` (kopya kalkar), `features/children/messages.ts` `boyutAsimi` türetme.

### B1 — `edge-error.ts`
```ts
const body = (await ctx.json()) as { error?: string; retryAfterSec?: unknown };
if (body.error === 'hiz_siniri' && typeof body.retryAfterSec === 'number' && body.retryAfterSec > 0)
  return `hiz_siniri:${Math.round(body.retryAfterSec)}`;
if (body.error) return body.error;
```
### B2 — `features/shared/messages.ts` + `hiz-siniri.ts`
```ts
export const HIZ_SINIRI_METIN = { sure: (dk: number) => `${dk} dakika sonra tekrar dene.`, saniye: (sn: number) => `${sn} saniye sonra tekrar dene.` } as const;
// hiz-siniri.ts
export function hizSiniriSaniye(error: unknown): number | null { /* /^hiz_siniri:(\d+)$/ */ }
export function hizSiniriMetni(error: unknown, varsayilan: string, baslik?: string): string {
  const sn = hizSiniriSaniye(error); if (sn === null) return varsayilan;
  const sure = sn >= 60 ? HIZ_SINIRI_METIN.sure(Math.ceil(sn / 60)) : HIZ_SINIRI_METIN.saniye(sn);
  return baslik ? `${baslik} ${sure}` : sure;
}
```
Testler: `hiz_siniri:240` → "4 dakika sonra tekrar dene."; `hiz_siniri:45` → "45 saniye…"; `hiz_siniri` → varsayılan; başlıklı birleşim; `edgeErrorCode` mock Response `{error:'hiz_siniri', retryAfterSec: 240}` → `hiz_siniri:240`, `retryAfterSec` yoksa `hiz_siniri`.
### B3 — Özellik eşleyicileri
Kalıp: `if (error instanceof Error && error.message.startsWith('hiz_siniri')) return hizSiniriMetni(error, X_METIN.hatalar.hiz_siniri, X_METIN.hatalar.hizSiniriBaslik);` — `hizSiniriBaslik` YENİ anahtar (ör. mfa "Çok fazla deneme yapıldı."). `children`: `mapChildError` başına aynı dal (`CHILDREN_HATA_MESAJLARI` tam-anahtar araması sonrasına düşmesin); `iceAktar.hataToast.hizSiniri` varsayılan kalır. Her özellik için 1 test: `Error('hiz_siniri:120')` → "… 2 dakika sonra tekrar dene."
### B4 — T6
`packages/shared/src/children.ts`: `export const CHILD_PHOTO_MAX_BYTES = 2 * 1024 * 1024;` (yorum: tek kaynak; `reports/api.ts` + `children/api.ts` tüketir). `children/api.ts`: `export { CHILD_PHOTO_MAX_BYTES } from '@shared/children';` (mevcut tüketiciler kırılmaz) — yerel tanım kalkar. `reports/api.ts`: kopya kalkar, import. `messages.ts`: `boyutAsimi: \`Fotoğraf en fazla ${CHILD_PHOTO_MAX_BYTES / (1024 * 1024)} MB olabilir.\``. `tests/shared/children.test.ts`'e 1 assert.

**Kabul (B):** `hiz-siniri.test.ts` ≥ 5, `edge-error.test.ts` ≥ 2 yeşil (kırmızı-önce); 6 özellik testi yeşil; `grep -rn "hiz_siniri" apps/web/src --include=*.ts --include=*.tsx` listesindeki HER tüketici ya `hizSiniriMetni` kullanır ya da günlük-kota metnidir (Opus liste ile doğrular); `grep -rn "2 \* 1024 \* 1024" apps/web/src/features/children/api.ts apps/web/src/features/reports/api.ts` = 0; `grep -c "2 MB" apps/web/src/features/children/messages.ts` = 0 (kod satırı); `tsc`, lint, `design-guard`/`turkce-yerel-guard`/`ice-aktar-metin-paritesi` yeşil; `git diff --stat` = 5 (A) + Sonnet-B dosyaları (Opus sayar).
**Kapsam:** yukarıdaki dosyalar + ilgili mevcut test dosyaları. **Yasaklar:** günlük-kota metinlerini değiştirmek; `components/ui`; `@shared/children` şemalarını değiştirmek; `npm run build`.

---

## Dalga C — Test altyapısı (T2 + T3 + K8 + K9-a) (1 koşu · `G65-C`)

> **KAPANDI 2026-09-17 — koşu `wf_376adf6e-f0c` (4 ajan, ≈ 0,48 M token, 25,0 dk, kabul tur 0).** Fable kapısı (sessiz ortam): tam vitest
> **328 dosya / 6075 test, 83,3 s** (önce 97,5 s; `environment` 355,9 → 180,3 s, `setup` 72,7 → 36,4 s; node 151 + jsdom 177 dosya) ·
> `tsc`/lint temiz · iki yml `js-yaml` ile ayrışıyor · 5 dosya. Opus: teardown sonrası psql 0/0 ve `db reset`siz pgTAP 117/5636.
> Sapmalar (Opus haklı buldu): `DOM_TS` 12 dosya (`auth-api-legal.test.ts` `window.location` kullanıyor); teardown `audit_log`
> satırlarını org'dan önce siler (`audit_log_degistirilemez` BEFORE UPDATE tetikleyicisi `on delete set null`'u reddediyor).
> **Opus orta → Dalga C-1:** dosyalar `main`'e geçince `workflow_run` + `gh workflow run` aynı push'ta İKİ e2e koşusu başlatır (concurrency
> grupları farklı) → `workflow_run` tetiği kaldırılır, tek yol CI'dan dispatch. **Düşük → C-1:** `node` projesinde `exclude: DOM_TS`
> Vitest varsayılan exclude'unu (node_modules/dist) ezer → `[...configDefaults.exclude, ...DOM_TS]`.

## Dalga C-1 — Opus artıkları (1 koşu · `G65-C1`; tek Sonnet yeter)

- `.github/workflows/saas-e2e.yml`: `on:` bloğundan `workflow_run` tetiği KALDIRILIR (yalnız `workflow_dispatch` kalır); `if:` koşulu
  `github.event_name == 'workflow_dispatch'` olarak sadeleşir; `checkout` `ref: ${{ github.sha }}`; `concurrency` grubu `saas-e2e-${{ github.ref }}`;
  baş yorumu güncellenir (G62 K2 kararı G65 K8 ile revize: tetik CI'ın son adımı `gh workflow run … --ref dev`, dal-bağımsız, çift koşu yok).
- `apps/web/vite.config.ts`: `import { configDefaults } from 'vitest/config';` + `node` projesinde `exclude: [...configDefaults.exclude, ...DOM_TS]`.
- Kabul: `js-yaml` ayrışır; `grep -c workflow_run .github/workflows/saas-e2e.yml` = 0 (kod satırı); `grep -n configDefaults apps/web/vite.config.ts` ≥ 2;
  `npm run test` (tam) 328 / 6075 aynen; `npx eslint vite.config.ts` temiz; `git diff --stat` tam 2 dosya.

**Sonnet-A (T2):** `apps/web/vite.config.ts` — `test.projects`; doğrulama için tam `npm run test` BİR kez (sayı eşitliği; süre ölçümünü Fable Dalga D'de sessiz ortamda önce/sonra alır — önce: 97,5 s, G64 kapanışı).
**Sonnet-B (T3 + K8 + K9-a):** `npm run build` + `npm run test:e2e -- ogrenci-ice-aktar` KOŞAR (Sonnet-A build yapmaz — çakışma yok).
**Sonnet-B (T3 + K8 + K9-a):** `apps/web/e2e/global-teardown.ts` (YENİ), `apps/web/e2e/playwright.config.ts` (`globalTeardown`), `.github/workflows/saas-ci.yml`, `.github/workflows/saas-e2e.yml`.

### C1 — vitest projects
```ts
const DOM_TS = ['tests/features/auth-api-signout.test.ts','tests/features/bulletins-api.test.ts','tests/features/children-api.test.ts','tests/features/media-api.test.ts','tests/features/messages.test.ts','tests/features/onboarding-api.test.ts','tests/features/parent-portal-api.test.ts','tests/features/staff-api.test.ts','tests/features/use-excel-aktar.test.ts','tests/lib/theme.test.ts','tests/print-baslik.test.ts'];
test: {
  css: true, testTimeout: 10_000, env: { … },   // kök: ortak
  projects: [
    { extends: true, test: { name: 'node', environment: 'node', include: ['tests/**/*.test.ts'], exclude: DOM_TS, setupFiles: [] } },
    { extends: true, test: { name: 'jsdom', environment: 'jsdom', setupFiles: ['tests/setup.ts'], include: ['tests/**/*.test.tsx', ...DOM_TS] } },
  ],
}
```
Yorum: G65 T2 gerekçesi + "DOM kullanan `.test.ts` bu listeye eklenir; yeni saf `.test.ts` otomatik `node`". Kabul: `npm run test` toplam test sayısı = önceki (Opus HEAD'de sayar) + A/B'nin yeni testleri; her iki proje çıktıda; süre önce/sonra (aynı makine, sessiz) raporda; CI komutu (`--reporter=json --outputFile.json`) yerelde de koşulup rapor dosyası üretildiği gösterilir. `node` projesinde `setupFiles: []` → `expect.extend(jest-dom)` yok; bir `.test.ts` `toBeInTheDocument` kullanıyorsa DOM_TS'ye taşınır (raporda).
### C2 — e2e teardown
```ts
// apps/web/e2e/global-teardown.ts — G65 T3: e2e'nin bıraktığı okul/hesapları siler (yalnız yerel/CI yığını).
import { createClient } from '@supabase/supabase-js';
export default async function globalTeardown(): Promise<void> {
  loadDotEnv(…)  // global-setup.ts kalıbı AYNEN (yorumuyla)
  const url = process.env.SUPABASE_URL ?? process.env.VITE_SUPABASE_URL; const key = process.env.SUPABASE_SERVICE_ROLE_KEY ?? <kurulum.ts yerel sabiti>;
  if (!url || !/^https?:\/\/(127\.0\.0\.1|localhost)(:|\/|$)/.test(url)) { console.warn('[e2e teardown] yerel olmayan URL — temizlik atlandı'); return; }
  const admin = createClient(url, key, { auth: { persistSession: false } });
  const { data: orgs } = await admin.from('organizations').select('id').like('name', 'E2E Anaokulu %');
  for (const o of orgs ?? []) await admin.from('organizations').delete().eq('id', o.id);
  let page = 1; for (;;) { const { data } = await admin.auth.admin.listUsers({ page, perPage: 200 }); const hedef = (data?.users ?? []).filter(u => /^e2e\+.*@ornek\.test$/.test(u.email ?? '')); for (const u of hedef) await admin.auth.admin.deleteUser(u.id); if (!data || data.users.length < 200) break; page += 1; }
  console.log(`[e2e teardown] ${orgs?.length ?? 0} okul, hesaplar silindi`);
}
```
`playwright.config.ts`: `globalTeardown: './global-teardown.ts'`. Kabul: `npm run test:e2e -- ogrenci-ice-aktar` sonra `docker exec … psql -c "select count(*) from organizations where name like 'E2E Anaokulu %'"` = 0 ve `select count(*) from auth.users where email like 'e2e+%@ornek.test'` = 0; ardından `supabase test db` (db reset YAPMADAN) `93_g43_liste_rpc.sql` yeşil.
### C3 — K8 `saas-ci.yml`
Üst düzey `permissions:\n  contents: read\n  actions: write` (`on:` bloğundan sonra). `ci` job'ının SON adımı:
```yaml
      - name: E2E tetikle (yalnız dev push, CI yeşilse) — G65 K8
        if: github.event_name == 'push' && github.ref == 'refs/heads/dev'
        env: { GH_TOKEN: ${{ github.token }} }
        run: gh workflow run saas-e2e.yml --ref dev
```
Yorum: `workflow_run` yalnız `main`'deki dosyadan değerlendirilir (rapor 63); bu adım dal-bağımsız. Kabul: `npx -y js-yaml .github/workflows/saas-ci.yml > /dev/null`; adım `pgTAP` adımından SONRA.
### C4 — K9-a `saas-e2e.yml`
Playwright adımından sonra: `- name: Edge runtime logu (yalnız başarısızlıkta) — G65 K9\n  if: failure()\n  working-directory: .\n  run: docker logs $(docker ps -q -f name=supabase_edge_runtime) --tail 300 || true`. Kabul: yml ayrışır; adım Playwright rapor artefaktından ÖNCE/SONRA fark etmez ama `if: failure()`.

**Kabul (C):** C1-C4 ölçütleri; `tsc` (e2e dosyası `apps/web/tsconfig` kapsamındaysa) temiz; lint; `git diff --stat` tam 5 dosya.
**Kapsam:** `apps/web/vite.config.ts`, `apps/web/e2e/global-teardown.ts`, `apps/web/e2e/playwright.config.ts`, `.github/workflows/saas-ci.yml`, `.github/workflows/saas-e2e.yml`. **Yasaklar:** `pool`/`isolate`/`testTimeout` değiştirmek; spec dosyalarına dokunmak; `SUPABASE_CLI` pinini değiştirmek; teardown'da yerel-URL kilidini kaldırmak.

---

## Dalga D — Fable

> **KAPANDI 2026-09-17** — C-1 `3400a36d` (koşu `wf_86ab96f4-3f5`, 3 ajan, 0,26 M, 8,7 dk, tur 0). Push `ac15edc2..3400a36d`; CI `35192017653` YEŞİL → CI'ın son adımı e2e'yi otomatik tetikledi (K8 KANITI): `35193635867` 10/10 yeşil, 2,5 dk (`kura-kabul` dahil → K9). Rapor `docs/audit/66-teknik-devir-paketi.md`; teknik-mimari §8.9/§12.2a/§12.3/§12.2/§7.2s roster notu/§19; CLAUDE.md damga `20260917110000`; yol haritası; hafıza.
Tam kapı (vitest iki proje, pgTAP, build/bundle, headers, deno 11 EF, e2e yerel) → commit'ler → `dev` push → CI yeşil → K8 kanıtı (e2e otomatik
koştu mu) → `kura-kabul.spec` bulutta yeşil mi (K9); kırmızıysa edge-runtime logu rapora → `docs/audit/66-teknik-devir-paketi.md`,
teknik-mimari (§8.9 oran sınırı yanıtı `retryAfterSec`; §12.2a/§12.3 K8; §10.2 vitest projeleri; §19), yol haritası, hafıza.
