# G81 — Paket S: Sentry Hata Kartı (Envanter Rev. 2 C2) — Uygulama Planı

> **For agentic workers:** `fable-opus-sonnet` ile tek dalga (Opus böler → Sonnet-A ‖ Sonnet-B → Opus denetler). Fable kod yazmaz. Her Workflow
> çağrısından ÖNCE `cd "E:/Proje/Kayıt"`. Temiz çalışma ağacıyla başlanır (`git status` boş, `dev`, HEAD `db9e387a`+plan; canlı `aa9b3fed`).
> Brainstorming sınıflandırması: **bounded** (var olan `platform-admin` EF'e bir eylem, `/admin/system`e bir kart, deploy'a iki secret satırı;
> kullanıcı 2026-09-22 "1 → 2 → 3 sırayla" + "Onay — başlat").

**Hedef:** G71 spec §6'nın ertelediği Sentry hata oranı kartı: `platform-admin` EF `sentry_stats` eylemi (Sentry Web API'den 7 gün/saatlik hata
sayımı + son 24 saatin en sık 5 açık sorunu) ve `/admin/system` 6. kartı "Hata izleme (Sentry)". Jeton/DSN yoksa fail-closed "yapılandırılmadı";
jeton kapsamı yetersizse "yetki" durumu (🔒 kullanıcı adımı); erişim hatasında kart hata durumu. Deploy EF'e `SENTRY_DSN` + `SENTRY_AUTH_TOKEN`
secret'larını `DEPLOY_SHA` deseniyle basar (yan kazanç: Edge `reportError` canlıda gerçekten Sentry'ye gider — U8'in DSN yarısı).

**Mimari:** EF içinde saf özetleyici modül `supabase/functions/platform-admin/sentry-ozet.ts` (Deno API'siz: DSN → API tabanı/org id/proje id;
Sentry JSON → kart özeti) + `index.ts`'te `sentry_stats` dalı (platform yetkilisi kapısı AYNEN, iki paralel `fetch`, 5 s zaman aşımı). İstemci:
`api/sentry.ts` + `platformAdminKeys.sentry()` + `SentryKarti` (kendi sorgusu, 60 s) + sözlük `sistemEkrani.sentry`. Migration YOK, RLS YOK,
`packages/shared` DEĞİŞMEZ.

**Stack:** Deno EF (`deno check */index.ts` CI), Sentry Web API (`stats_v2`, project issues), React 19 + TanStack Query, `components/ui`
(`Card`, `Stat`, `Badge`, `Skeleton`, `EmptyState`, `Button`), vitest/RTL, Playwright.

**Spec:** bu planın §0'ı. Kaynak: G71 spec §6 (`docs/superpowers/specs/2026-09-20-g71-egilim-sistem-ekranlari-design.md`), envanter Rev. 2 C2 /
A4 U8, teknik-mimari §8.8 (Sentry ince sarmalayıcı), rapor 72.

---

## §0 Keşif ve karar kaydı (Fable, 2026-09-22)

| # | Kalem | Bulgu / karar |
|---|---|---|
| K1 | 🔒 kapı | Sentry hesabı AÇIK: repo değişkeni `VITE_SENTRY_DSN` (`…@o4511850592600064.ingest.de.sentry.io/4511850614882384` — EU bölgesi), repo secret'ları `SENTRY_AUTH_TOKEN/ORG/PROJECT` (2026-08-04); son deploy `35704096440` "Successfully uploaded source maps to Sentry". Kapı fiilen açık; tek belirsizlik jetonun OKUMA kapsamı (`org:read`, `project:read`, `event:read`) — EF bunu `yetkiYok` durumuyla yüzeye çıkarır, kullanıcı gerekirse yeni jeton üretir (checklist). |
| K2 | Secret aktarımı | `saas-deploy.yml:65` `npx -y $SUPABASE_CLI secrets set DEPLOY_SHA=$GITHUB_SHA` emsali. Karar: aynı satıra `SENTRY_DSN` (repo VARIABLE `VITE_SENTRY_DSN`'den) + `SENTRY_AUTH_TOKEN` (secret) — boş olanlar shell'de ATLANIR (CLI'ya boş değer verilmez; "CI deneme-yanılmayla düzeltilmez" kuralı). `SENTRY_ORG/PROJECT` slug'ları GEREKMEZ: org id ve proje id DSN'den türetilir (Sentry uçları `organization_id_or_slug` / `project_id_or_slug` kabul eder). |
| K3 | API tabanı | DSN host'u `o<orgId>.ingest.<bölge>.sentry.io` → API tabanı `https://<bölge>.sentry.io`; `ingest.sentry.io` (bölgesiz) → `https://sentry.io`; başka host (self-hosted) → `<protocol>//<host>`. Saf fonksiyon `sentryApiTabani(dsn)` → `{ taban, orgId, projectId } \| null`. |
| K4 | Sentry çağrıları | (a) `GET {taban}/api/0/organizations/{orgId}/stats_v2/?field=sum(quantity)&category=error&outcome=accepted&interval=1h&statsPeriod=7d&project={projectId}` → `groups[0].series["sum(quantity)"]` (168 kova) + `intervals`; (b) `GET {taban}/api/0/projects/{orgId}/{projectId}/issues/?query=is:unresolved&statsPeriod=24h&sort=freq&limit=5` → `[{id,title,count,lastSeen,permalink}]`. Başlık `Authorization: Bearer <jeton>`. İkisi `Promise.all`, tek `AbortController`, `SENTRY_API_TIMEOUT_MS = 5000` (reportError'ın 2000'i AYRI sabit). |
| K5 | Durum sözleşmesi | jeton boş VEYA DSN yok/parse edilemez → 200 `{ data: { durum: 'yapilandirilmadi' } }`; Sentry 401/403 (herhangi biri) → 200 `{ data: { durum: 'yetkiYok' } }`; zaman aşımı / ağ / diğer 4xx-5xx / JSON parse → 502 `{ error: 'sentry_erisim' }` (istemcide `edgeErrorCode` → kart hata durumu); başarı → `{ data: { durum: 'hazir', hata24s, hata7g, saatlik: number[24], enYogunSaat: { zaman: string; adet: number } \| null, sonSorunlar: [{ id, baslik, adet, sonGorulme, url }] } }`. `baslik` `redakteEt` + 140 karakter; `url` yalnız `https://` ile başlıyorsa geçirilir, aksi hâlde `null`. |
| K6 | Kart | `/admin/system` 6. kart, `DenemeEpostalariKarti`'nin ALTINDA `md:col-span-2`. Durumlar: skeleton · `yapilandirilmadi` (Badge `neutral` + açıklama) · `yetkiYok` (Badge `warning` + açıklama "jeton kapsamı") · hata (`EmptyState` + tekrar dene, `sentry_erisim` ve diğer) · `hazir` (3 `Stat`: 24 saat / 7 gün / en yoğun saat [saat etiketi `HH:00` Europe/Istanbul + adet] + "Açık sorunlar (24 saat, en sık 5)" listesi: başlık, adet, son görülme [`formatDestekZamani` emsali], "Sentry'de aç" dış bağlantı `<a target="_blank" rel="noopener noreferrer">` [emsal `support/components/ek-onizleme.tsx:39`; token sınıfları]; boş liste metni). Grafik YOK (G71 kararı). `refetchInterval: 60_000`, kendi `useQuery`'si (`DenemeEpostalariKarti` kalıbı), `retry: false` (Sentry'ye gereksiz tekrar yok). |
| K7 | Testler | `admin-system.test.tsx` "5 kart" → "6 kart" (DOM sırası sona `sentry.baslik`) + 3 durum testi (yapılandırılmadı rozeti / yetkiYok rozeti / hazır: 3 Stat değeri + 5 satır + bağlantı `rel` içerir `noopener`) · `platform-admin-api.test.ts` +1 (`fetchAdminSentryStats` → `functions.invoke('platform-admin', { body: { action: 'sentry_stats' } })`) + keys +1 (`sentry()` `veri()` önekiyle) · e2e `platform-sistem-egilim.spec.ts` +2 assert (6. kart başlığı + yerelde jeton yok → `yapilandirilmadi` rozet metni görünür) · EF: `deno check` + Opus yerel `functions serve` curl: jetonsuz → `durum: yapilandirilmadi`; `SENTRY_AUTH_TOKEN=sahte` + gerçek DSN → `yetkiYok` (Sentry 401) [ağ yoksa `sentry_erisim` kabul]. |
| K8 | Kapsam dışı | Sentry jeton üretimi (🔒 checklist) · `SENTRY_ORG/PROJECT` secret'larının EF'e geçmesi (gerekmez) · uptime/oran-sınırı ile birleşik "sağlık skoru" · grafik · önbellek (60 s × 1 istek yeterli) · `manage-lottery` reportError davranışı (değişmez). |

## Küresel kısıtlar

- EF: `npm:` bağımlılığı EKLENMEZ (`_shared/sentry.ts` gerekçesi); `_shared/redaksiyon.ts` `redakteEt` kullanılır; dış `fetch` `AbortController` +
  adlandırılmış zaman aşımı sabiti; hata mesajı/yanıt gövdesi ham olarak istemciye SIZMAZ (yalnız kod). Platform yetkilisi kapısı (profiles
  `is_platform_admin`) mevcut akışta ZATEN eylemden önce koşar — dokunulmaz. `deno check` 0.
- Deploy: yalnız `secrets set` satırı; başka adım/sıra DEĞİŞMEZ; boş değerler shell guard'ıyla atlanır; YAML girintisi mevcut adımla aynı.
- `apps/web`: metin yalnız `PLATFORM_ADMIN_METIN.sistemEkrani.sentry` altından; ham `<button>`/`<input>` yok; ham hex/rastgele ölçü yok; `dark:` yok;
  Badge 5 tone dışına çıkılmaz; kimlik/kategori etiketi semantic tone almaz (`yapilandirilmadi` → `neutral`; `yetkiYok` uyarı olduğundan
  `warning` MEŞRU). Sonnet-B yalnız hedefli `vitest run` + `tsc --noEmit` + `eslint`; `npm run build` KOŞMAZ.
- `packages/shared`, `supabase/migrations`, `supabase/tests` DEĞİŞMEZ. Grep ölçütleri yorum satırlarını saymaz; kapsam adları `ls`'ten.

## Arayüzler (Opus bölmeden ÖNCE sabit)

- **EF yanıtı (`sentry_stats`, 200):**
  ```ts
  type SentryStats =
    | { durum: 'yapilandirilmadi' }
    | { durum: 'yetkiYok' }
    | { durum: 'hazir'; hata24s: number; hata7g: number; saatlik: number[]; // 24 kova, eski → yeni
        enYogunSaat: { zaman: string; adet: number } | null;               // ISO zaman (kova başlangıcı, UTC)
        sonSorunlar: Array<{ id: string; baslik: string; adet: number; sonGorulme: string; url: string | null }> };
  ```
  Hata: 502 `{ error: 'sentry_erisim' }`. İstemci tipi `apps/web/src/features/platform-admin/api/sentry.ts` içinde AYNI adla.
- **`fetchAdminSentryStats(): Promise<SentryStats>`** = `platformAdminEF<SentryStats>('sentry_stats')`; anahtar `platformAdminKeys.sentry()` =
  `['platform-admin','veri','sentry']`.
- **Saf modül `supabase/functions/platform-admin/sentry-ozet.ts`:** `sentryApiTabani(dsn: string): { taban: string; orgId: string; projectId: string } | null`
  ve `sentryOzetle(stats: unknown, issues: unknown): Omit<Extract<SentryStats,{durum:'hazir'}>,'durum'>` (bozuk JSON'da 0/boş; istisna atmaz;
  `redakteEt` çağıran taraf — `index.ts` — uygular ya da modül `redakte: (s: string) => string` parametresi alır; Opus seçer).
- **Sözlük:** `PLATFORM_ADMIN_METIN.sistemEkrani.sentry` = `{ baslik, aciklama, yapilandirilmadi, yapilandirilmadiAciklama, yetkiYok, yetkiYokAciklama,
  hata: { baslik, aciklama, tekrarDene }, stat: { hata24s, hata7g, enYogunSaat, yok }, sorunlar: { baslik, bos, adet(n), sonGorulme(iso), ac } }`.

---

## Dalga A — Tek koşu (`G81-A`) — Sonnet-A ‖ Sonnet-B

### Sonnet-A — EF `sentry_stats` + saf özetleyici + deploy secret'ları (yalnız bu dosyalar)

**Dosyalar (yalnız bunlar):**
- Create: `supabase/functions/platform-admin/sentry-ozet.ts`
- Modify: `supabase/functions/platform-admin/index.ts`
- Modify: `.github/workflows/saas-deploy.yml` (yalnız `secrets set` satırı → çok satırlı shell bloğu)

**Adımlar:**
1. `sentry-ozet.ts` (Deno API YOK, `Deno.`/`fetch` geçmez): `sentryApiTabani` (K3; `new URL`, host regex `^o(\d+)\.ingest(?:\.([a-z]{2}))?\.sentry\.io$`;
   eşleşmezse `taban = origin`, `orgId` yok → `null`), `sentryOzetle` (K4/K5: seri yoksa 168 sıfır varsay; son 24 kova → `saatlik`, toplam → `hata24s`,
   168 toplamı → `hata7g`; `enYogunSaat` son 24 içinde en büyük, hepsi 0 ise `null`; `intervals[i]` ile eşleşen zaman; issues dizi değilse `[]`;
   `count` string olabilir → `Number`; `permalink` `https://` ile başlamıyorsa `null`; en fazla 5).
2. `index.ts`: `sentry_stats` dalı (`dashboard_stats` yakınına): `Deno.env.get('SENTRY_AUTH_TOKEN')?.trim()` ve `Deno.env.get('SENTRY_DSN')` →
   K5 sözleşmesi; iki `fetch` `Promise.all`, `Authorization: Bearer`, tek `AbortController` + `SENTRY_API_TIMEOUT_MS = 5000` (dosya üstünde
   adlandırılmış sabit, yorumla `_shared/sentry.ts`'in 2000'inden AYRI olduğu belirtilir); herhangi biri 401/403 → `yetkiYok`; herhangi biri
   `!ok` → `json(502, { error: 'sentry_erisim' })`; JSON parse hatası → aynı; başarı → `sentryOzetle` + `redakteEt` (başlık) → `json(200, { data })`.
   Dış catch'e DOKUNULMAZ. Dosya başı eylem listesi yorumuna `sentry_stats` eklenir.
3. `saas-deploy.yml`: `secrets set` satırı şu bloğa dönüşür (girinti AYNEN):
   ```yaml
             ARGS="DEPLOY_SHA=$GITHUB_SHA"
             if [ -n "$SENTRY_DSN" ]; then ARGS="$ARGS SENTRY_DSN=$SENTRY_DSN"; fi
             if [ -n "$SENTRY_AUTH_TOKEN" ]; then ARGS="$ARGS SENTRY_AUTH_TOKEN=$SENTRY_AUTH_TOKEN"; fi
             npx -y $SUPABASE_CLI secrets set $ARGS
   ```
   ve adımın `env:` bloğuna `SENTRY_DSN: ${{ vars.VITE_SENTRY_DSN }}` + `SENTRY_AUTH_TOKEN: ${{ secrets.SENTRY_AUTH_TOKEN }}` eklenir (mevcut
   `SUPABASE_ACCESS_TOKEN` satırı aynen). Yorum satırı: neden (Paket S + Edge reportError DSN'i), boş değer atlama gerekçesi.
4. Doğrulama: `cd supabase/functions && deno check platform-admin/index.ts` → 0; `deno lint platform-admin/` (varsa) 0; yerel
   `npx -y supabase@2.116.0 functions serve platform-admin --no-verify-jwt` ile jetonsuz curl (platform yetkilisi JWT'si GEREKİR — Sonnet
   yetkili JWT üretemiyorsa bu adımı Opus'a bırakır, raporda "Opus ölçer" yazar); `git diff --name-only` yalnız 3 dosya.

**Kabul (Sonnet-A):** (1) `sentry-ozet.ts` `Deno.`/`fetch`/`npm:` içermez; `sentryApiTabani` DE bölgeli DSN için `https://de.sentry.io` + orgId/projectId,
bölgesiz için `https://sentry.io`, geçersiz için `null`; (2) `index.ts`'te K5 durum sözleşmesi (`yapilandirilmadi` / `yetkiYok` / 502 `sentry_erisim` /
`hazir`), `SENTRY_API_TIMEOUT_MS = 5000`, `redakteEt` başlıkta, ham Sentry hata gövdesi yanıta sızmaz; (3) deploy `secrets set` bloğu K2 gibi, boş
değerler atlanır, `env:`de iki yeni satır; `db push`/`functions deploy` satırları ve sıra DEĞİŞMEDİ; (4) `deno check` 0 çıktı raporda; (5) diff 3 dosya.

### Sonnet-B — İstemci kartı + sözlük + testler (yalnız bu dosyalar)

**Dosyalar (yalnız bunlar):**
- Create: `apps/web/src/features/platform-admin/api/sentry.ts`
- Modify: `apps/web/src/features/platform-admin/api/keys.ts` (`sentry()` anahtarı)
- Modify: `apps/web/src/features/platform-admin/api.ts` (`export * from './api/sentry'`)
- Modify: `apps/web/src/features/platform-admin/messages.ts` (`sistemEkrani.sentry`)
- Create: `apps/web/src/features/platform-admin/components/sentry-karti.tsx`
- Modify: `apps/web/src/routes/admin/system.tsx` (6. kart)
- Modify (test): `apps/web/tests/routes/admin-system.test.tsx`, `apps/web/tests/features/platform-admin-api.test.ts`,
  `apps/web/e2e/platform-sistem-egilim.spec.ts`

**Adımlar:**
1. `api/sentry.ts`: `SentryStats` tipi (Arayüzler) + `fetchAdminSentryStats`. `keys.ts`: `sentry: () => ['platform-admin', 'veri', 'sentry'] as const`
   (yorum: `veri()` invalidate kapsar). `api.ts`: export satırı (`trial-emails` sonrasına).
2. `messages.ts` `sistemEkrani.sentry` (Arayüzler; sade Türkçe, jargon yok — "Sentry" ürün adı olarak kalır; `aciklama` "60 saniyede bir yenilenir"
   kalıbı; `yapilandirilmadiAciklama` "Hata izleme jetonu tanımlı değil." · `yetkiYokAciklama` "Jetonun okuma yetkisi yok; yeni jeton gerekir."
   benzeri). `sistemEkrani.aciklama` metnine "hata izleme" eklenir (5 bölüm).
3. `sentry-karti.tsx`: `SentryKarti` — `useQuery({ queryKey: platformAdminKeys.sentry(), queryFn: fetchAdminSentryStats, refetchInterval: 60_000,
   retry: false })`; `Card` + `CardHeader/CardTitle` (h3 — diğer kartlarla aynı) + `CardContent`; durumlar K6; `Stat` ×3 (`enYogunSaat` null → `stat.yok`;
   saat etiketi `Intl.DateTimeFormat('tr-TR', { hour: '2-digit', timeZone: 'Europe/Istanbul' })` + ":00"); sorun listesi `<ul>` (`<li>` başlık +
   `Badge tone="neutral"` adet + son görülme + `<a href target="_blank" rel="noopener noreferrer">` `sorunlar.ac`; `url` null ise bağlantı yok);
   liste boşsa `sorunlar.bos`. `DenemeEpostalariKarti` dosya başı yorum kalıbı (neden kendi sorgusu, neden `retry:false`).
4. `system.tsx`: `DenemeEpostalariKarti` bloğunun ALTINA `<div className="md:col-span-2"><SentryKarti /></div>`; dosya başı yorumu güncellenir.
5. Testler: `admin-system.test.tsx` mock'a `fetchAdminSentryStats` eklenir (`vi.mock` bloğu); "5 kart" testi "6 kart" (sıra sonuna `M.sentry.baslik`);
   +3 test (K7); `platform-admin-api.test.ts` +2 (invoke gövdesi; `sentry()` anahtarı `veri()` önekiyle); e2e +2 assert (6. kart h3 + rozet metni
   `S.sentry.yapilandirilmadi` — yerelde `SENTRY_AUTH_TOKEN` yok). Kırmızı önce: 6-kart testi ve 3 durum testi eski kodda KIRMIZI.
6. `npx tsc --noEmit` 0; `npx eslint` değişen dosyalar 0; `npx vitest run tests/routes/admin-system.test.tsx tests/features/platform-admin-api.test.ts
   tests/design-guard.test.ts` yeşil (design-guard dosya adı `ls apps/web/tests | grep -i design` ile doğrulanır); e2e Sonnet KOŞMAZ (Opus).

**Kabul (Sonnet-B):** (1) `SentryStats` tipi Arayüzler ile birebir; `fetchAdminSentryStats` `platformAdminEF('sentry_stats')`; (2) kart 4 durum + `hazir`
dalı (3 Stat + ≤5 satır + `rel="noopener noreferrer"` bağlantı); metin yalnız sözlükten (`grep -n "'[A-ZÇĞİÖŞÜ][a-zçğıöşü ]\{4,\}'" sentry-karti.tsx`
yorum dışı 0); Badge tone yalnız `neutral`/`warning`; (3) `system.tsx` 6 kart, DOM sırası testte; (4) testler: admin-system +3 ve 6-kart güncel,
platform-admin-api +2, e2e +2 assert; tsc/eslint 0; hedefli vitest yeşil; (5) diff yalnız kapsam dosyaları; `packages/shared`, `supabase/` yok.

### Opus kapısı (Dalga A)

- Sahiplik `git diff --name-only`: A 3 dosya (`supabase/functions/platform-admin/*`, `.github/workflows/saas-deploy.yml`), B kapsam dosyaları; ortak yok.
- `cd supabase/functions && deno check */index.ts` 0. `cd apps/web && npx tsc --noEmit` 0, `npx eslint src tests e2e` 0, hedefli vitest + `design-guard`
  + `platform-sabit-sql-paritesi` yeşil.
- EF canlı-benzeri ölçüm (yerel yığın ayakta, `supabase_edge_runtime_anaokulu`): `npx -y supabase@2.116.0 functions serve platform-admin` (ya da
  yığının EF'i) + platform yetkilisi JWT'si ile `{"action":"sentry_stats"}` → jetonsuz `durum: 'yapilandirilmadi'`; `SENTRY_AUTH_TOKEN=sahte` +
  `SENTRY_DSN=<repo değişkenindeki DSN>` env ile → `yetkiYok` (Sentry 401; ağ yoksa `sentry_erisim` kabul edilir ve raporda belirtilir).
  JWT üretimi: e2e `helpers` platform yetkilisi fikstürü ya da scratchpad `g78-tur/create-admin.mjs` emsali.
- e2e `platform-sistem-egilim.spec.ts` yerelde yeşil (`npx playwright test --config=e2e/playwright.config.ts platform-sistem-egilim`).
- Mutasyonlar: (a) `sentry_stats` dalında jeton kontrolü kaldırılınca curl `yapilandirilmadi` yerine `sentry_erisim`/`yetkiYok` → Sonnet-A kabul (2)
  kırmızı; (b) `sentryApiTabani` bölge regex'i bozulunca (DE DSN → `sentry.io`) — saf modül için Opus `deno eval` ile 3 DSN örneği ölçer; (c) kartta
  `retry: false` kaldırılınca test? (ölçülemez — bilgi); (d) `system.tsx`'ten kart çıkınca 6-kart testi KIRMIZI; (e) bağlantıdan `rel` çıkınca test KIRMIZI.
- Karar: kabul / ret (bulgu → sahibi, en fazla 2 tur) / yükseltildi.

> **A KAPANDI 2026-09-22** — `wf_5cd2943d` (7 ajan ≈ 0,98 M, 41 dk, kabul tur 1 [tur 0: sonGorulme RangeError yüksek; body.cancel + limit tek kaynak düşük]). Commit'ler `23a5766f` (A) · `6f13b03c` (B). **G81 KAPANDI** — rapor `docs/audit/81-paket-s-sentry-karti.md`.

## Kapanış (Fable)

`npm run build` + `npm run lint` + `check:bundle` + TAM vitest + `deno check` → iki `feat(g81)` commit'i → rapor `docs/audit/81-paket-s-sentry-karti.md`
→ teknik-mimari §7.2aa REVİZYON (6. kart + EF eylemi), §8.8 (Edge DSN deploy'dan), §12.2 (deploy secrets satırı), §19 satırı → checklist
`docs/superpowers/checklists/2026-09-22-g81-paket-s-kullanici-adimlari.md` (🔒: canlıda kart "yetki" derse `org:read`+`project:read`+`event:read`
kapsamlı jeton → `SENTRY_AUTH_TOKEN` secret; ilk gerçek olay U8) → envanter Rev. 2 C2 KAPANDI, A4 U8 notu → hafıza. Push YOK (toplu push politikası).

**Tahmin:** 1 koşu · 4 ajan ≈ 0,8–1,0 M · ≈ 35 dk.
