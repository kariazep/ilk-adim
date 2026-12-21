# G62 — Test/CI sertleştirme paketi · Tasarım (2026-09-15)

**Üst belge:** `docs/superpowers/plans/2026-09-09-kalan-isler-yol-haritasi.md` Faz 7 (7.1-7.5) + Faz 4/5 kapanış
raporlarının Faz 7 devirleri (`docs/audit/56` §6 #3/#5/#7, `docs/audit/61` §5, `docs/audit/62` §5).
**Yöntem:** `fable-opus-sonnet` iş akışı, dalga başına bir koşu; Fable kod yazmaz.
**Durum:** kullanıcı kararları K1-K6 alındı (2026-09-15), yaklaşım Y1 onaylı, tasarım §1-§7 onaylı.

## 0. Kapsam ve kararlar

Keşif (Fable, bugünkü koda karşı grep; alt ajan yok):

| Kalem | Bugünkü durum | Kaynak |
|---|---|---|
| 7.1 E2E koşusu | `saas-e2e.yml` yalnız `workflow_dispatch`; 9 spec; yerel 1,7 dk (`docs/audit/56` §5); §12.3 "cron yok, E2E yalnız `main` sonrası ya da elle" | `.github/workflows/saas-e2e.yml:9-10`, `teknik-mimari.md:6350-6357` |
| 7.2 pgTAP boşlukları | 4 açık + 1 kırılgan assert (aşağıda §2) | `docs/audit/26-erisim-kontrolu.md:288-299`, `26-haklar.md:252-254`, `26-saklama.md:155-167`, `26-maskeleme.md` N3, `56` §6 #5 |
| 7.3 exhaustive-deps | kural kapalı; 37 uyarı / 29 dosya (2026-09-04: 30/22) | `apps/web/eslint.config.js:68-82`; ölçüm `npx eslint src --rule '{"react-hooks/exhaustive-deps":"warn"}'` |
| 7.4 Token paritesi | `tokens-section.tsx` hex'leri elle yazılı (`BRAND_TOKENS` vb., modül-özel), `app.css` `@theme` 157 satır; bekçi yok | `apps/web/src/routes/dev/showcase/tokens-section.tsx`, `tests/design-guard.test.ts:26-30` (yalnız allowlist) |
| 7.5 vitest süresi | yerel 88 s (16 çekirdek); CI ≈ 12 dk (2 çekirdek); 305 dosya / 5788 test; `pool` varsayılan (`forks`), `testTimeout: 10_000` | `vite.config.ts:48-66`, CI koşusu `34968998932` |
| E-2 çift toast | 48 `map*Error` (`features/*/messages.ts`), 174 `toast.error(map…)` çağrısı / 111 dosya; `toast` doğrudan sonner'dan re-export; tüm kaynak `components/ui/toast` üstünden içe aktarır (0 doğrudan sonner) | `docs/audit/62` §4 E-2; `components/ui/toast.tsx:27` |
| `documents.test.tsx` | "daha göster" testi 120 satırlık fikstürle 10 s tavanına yakın (yükte 11,7 s) | `tests/routes/documents.test.tsx:1753-1762` |
| `useImlecliListe` | 4 ekran, 4 imleç şekli: Okullar `{deger,id}`, Talepler `{ts,id}`, Denetim `number`, Duyurular `{ts,id}`; hepsi `isPlaceholderData` sigortalı | `features/platform-admin/api/{organizations-arama,requests-arama,audit,duyurular}.ts` |
| `use-locations` mock | 40 test dosyası `vi.mock(…, () => ({ useLocations: vi.fn() }))` — `activeLocationStorageKey` dışa aktarımı mock'ta yok (latent) | `grep -rln use-locations apps/web/tests` |
| `.md:hidden` seçici | `admin-org-detail.test.tsx:491,1185` | — |
| Actions sürümleri | `checkout@v4`, `setup-node@v4`, `cache@v4`, `upload-artifact@v4`; GitHub "Node.js 20 deprecated" uyarısı (checkout, setup-node) | CI koşusu `34968998932` annotation |
| Deno adımı | `npx -y deno@2.9.6 check */index.ts` her koşuda paket çözer | `saas-ci.yml:54`; `56` §6 #7 |
| `baslikZorunlu` | zorunluluk + uzunluk tek metinde (`metinZorunlu` aynı) | `features/platform-duyuru/messages.ts:85,87` |
| BAYAT | `roleCan` bilinmeyen anahtar savunması G58 D1'de yapılmış | `packages/shared/src/permissions.ts:200-208` |
| Faz 8'e | `roster` CTE O(n²) (2000+ çocuk; ölçek/ürün kararı) | `docs/audit/60` §5 |

**Kullanıcı kararları (2026-09-15):**
- **K1 (a)** Tam paket: 7.1-7.5 + tüm devirler (E-2, `documents.test`, `useImlecliListe`, mock fabrikası, `.md:hidden`, Actions v5, deno, `baslikZorunlu`).
- **K2 (a)** E2E `dev` push'unda CI yeşil olunca (`workflow_run`); elle tetik korunur; cron yok. §12.3 tek revizyon.
- **K3 (a)** E-2: 48 eşleyiciye ortak yardımcı + `toast.error` sarmalayıcısında aynı-metin tekilleştirme (1,5 sn); tek bekçi testi.
- **K4 (a)** exhaustive-deps: tek tek düzelt; bilinçli istisna `eslint-disable-next-line` + Türkçe gerekçe, tavan 10; kural `error`.
- **K5 (a)** vitest: `--maxWorkers=2` ile ölç (`forks` / `threads` / `isolate:false`); yalnız ≥ %20 hızlı VE 3/3 yeşil ayar girer; aksi hâlde yalnız rapor.
- **K6 (b)** Actions v5 + `denoland/setup-deno@v2` (deno `2.9.6` pinli, tek yer).
- **Yaklaşım Y1** risk sırası: A CI/yml · B pgTAP · C lint · D hata katmanı · E bekçi+ölçüm · F refactor · G docs/push.

## 1. CI / workflow'lar (Dalga A)

### 1.1 `saas-e2e.yml`
```yaml
on:
  workflow_dispatch: {}
  workflow_run:
    workflows: [ci]
    types: [completed]
    branches: [dev]
concurrency:
  group: saas-e2e-${{ github.event.workflow_run.head_branch || github.ref }}
  cancel-in-progress: true
jobs:
  e2e:
    if: github.event_name == 'workflow_dispatch' || github.event.workflow_run.conclusion == 'success'
    …
    steps:
      - uses: actions/checkout@v5
        with:
          ref: ${{ github.event.workflow_run.head_sha || github.sha }}
```
- `workflow_run` varsayılan dal (`main`) bağlamında koşar; `ref` verilmezse `main` test edilir — `head_sha` ZORUNLU.
- `ci` workflow'unun `name: ci` olduğu doğrulandı (`saas-ci.yml:1`); `workflows:` listesi bu ada bağlıdır.
- `timeout-minutes: 25`, Supabase pini `SUPABASE_CLI: supabase@2.116.0`, Playwright önbelleği, `BEACON_MODE=test`, `.env` üretimi AYNEN.
- Elle tetik davranışı değişmez (`workflow_dispatch` dalı `github.sha`).

### 1.2 Sürümler (üç workflow, tek commit)
- `actions/checkout@v5`, `actions/setup-node@v5`, `actions/upload-artifact@v5`; `actions/cache` uyarı listesinde değil — Sonnet
  `gh api repos/actions/cache/releases/latest` ile en güncel major'ı doğrular (v4 kalabilir).
- `saas-ci.yml` deno adımı: `denoland/setup-deno@v2` + `with: { deno-version: ${{ env.DENO_VERSION }} }`, job `env`
  `DENO_VERSION: 2.9.6`; adım `deno check */index.ts` (`working-directory: supabase/functions` mevcut kalıp). `npx -y deno@…`
  satırı kalkar; yerel reçete (`npx -y deno@2 check`) değişmez (§19/hafıza notu).
- `SUPABASE_CLI` pini üç dosyada AYNEN `supabase@2.116.0`.

### 1.3 Yerel kapı (push yok)
- `npx -y js-yaml@4 .github/workflows/saas-ci.yml` (ve diğer iki dosya) çıkış 0 — sözdizimi.
- Yapısal grep'ler: `workflow_run` = 1, `head_sha` = 1, `conclusion == 'success'` = 1, `setup-deno@v2` = 1, `deno-version` = 1,
  `npx -y deno` = 0, `@v4` yalnız `actions/cache` satırında (ya da 0), `supabase@2.116.0` = 3.
- Canlı kanıt kapanış push'unda: `ci` yeşil → `saas-e2e` otomatik başlar → 9/9. 🔒 push kararı kullanıcıda.

## 2. pgTAP boşlukları (Dalga B)

| # | Dosya | Fikstür / assert | Adet |
|---|---|---|---|
| (a) | `54_drivers.sql` | A org'una `parent` rolünde üyelik + veli JWT (`set_config('request.jwt.claims', …)`); `drivers`, `driver_route_assignments`, `driver_documents` için `results_eq($$select count(*)::int from …$$, array[0], 'veli kilidi (negatif) …')` — kalıp `62_uyari_sema.sql:466-486` | 3 |
| (b) K6 | `46_lokasyon_izolasyon.sql` | ikinci kampüs (`locations`); personel P'nin KENDİ `staff_members` satırı kampüs 2'de (`location_id`), P'nin `user_locations` ataması yalnız kampüs 1; P JWT'siyle: kendi satırı görünür (pozitif — `staff_members_kendi_select`, `20260821130000:58-59`) VE kampüs 2'deki BAŞKA personel satırı görünmez (negatif — muafiyet yalnız kendi satırı) | 2 |
| (c) | `72_g26_saklama.sql` | `retention_months = 6` politikalı kategoride `deleted_at` TAM eşik gününe denk çocuk — eşik ifadesi `20260820120000_g26_saklama_rpc.sql:286` (`deleted_at + ay <= bugün`) ile aynı hesap; özet RPC `imha_bekleyen` o çocuğu 1 sayar VE purge onu siler (çift; `docs/audit/26-saklama.md:166-167` önerisi) | 2 |
| (d) N3 | `69_g26_maskeleme_log.sql` | hiçbir org'a üye olmayan kullanıcı `log_pii_view(<org>, 'child', <id>, 'guardian_phone')` → `throws_ok(…, 'P0001', 'yetkisiz', …)` (`current_role` boş → `''` coalesce, `20260818130000:52`) | 1 |
| (e) | `93_g43_liste_rpc.sql` #15 | `bool_and(daha_var)` beklentisi `false` → `((select count(*) from public.organizations) > 50)`; açıklama metni "fikstür küçükse false, 50+ org'da true" | 0 (değişiklik) |

- `plan(N)`: 54 +3, 46 +2, 72 +2, 69 17→18. Assert numaralandırma yorumları (`-- N`) dosya kalıbına uyar.
- Opus mutasyon kanıtı: (a) veli policy'si geçici `using (true)` yapılınca kırmızı; (b) `staff_members_kendi_select` geçici
  düşürülünce pozitif kırmızı; (c) eşik ifadesinde `<=` → `<` yapılınca çift kırmızı; (d) `coalesce(…,'')` kaldırılınca
  davranış aynı kalabilir — bunun yerine assert'in gerçekten `yetkisiz` literalini yakaladığı `throws_ok` mesaj eşleşmesiyle
  gösterilir; (e) yerel kirli DB (60 org fikstürü) ile de yeşil.
- Kapı: `npx -y supabase@2.116.0 db reset` + `test db` tamamı PASS (bugün 115 dosya / 5578 assert → +8).

## 3. exhaustive-deps (Dalga C)

- Bölme: Sonnet-A `src/routes/**` (12 dosya, 17 uyarı), Sonnet-B `src/features/**` (17 dosya, 20 uyarı). Liste (satır
  numaraları 2026-09-15 ölçümü):
  `routes/documents/index.tsx` [91×3, 161] · `routes/lottery/results.tsx` [180, 249] · `routes/lottery/applications.tsx`
  [125, 152] · `routes/settings/kayit/kvkk.tsx` [174] · `routes/reports/new.tsx` [61] · `routes/portal/parent/bugun.tsx` [63]
  · `routes/organization-suspended.tsx` [65] · `routes/lottery/draw.tsx` [102] · `routes/kura.tsx` [593] ·
  `routes/attendance/index.tsx` [68] · `routes/attendance/history.tsx` [65] · `routes/admin/organizations/index.tsx` [331] ·
  `features/registration-forms/components/toplu-baski.tsx` [64, 86, 95] · `features/documents/components/evrak-ozet.tsx`
  [193, 217] · `features/teacher-portal/components/{mesajlar,gelisim,galeri}-sekmesi.tsx` [112, 183, 56] ·
  `features/registration-forms/components/kayit-formu-modal.tsx` [143] · `features/platform-admin/components/
  duyuru-form-dialog.tsx` [162] · `features/parent-portal/components/mesajlar-karti.tsx` [108] ·
  `features/lottery/components/{lottery-form-dialog,enroll-dialog,basvuru-sihirbazi,aday-karti}.tsx` [334, 81, 284, 208] ·
  `features/health/components/saglik-tablosu.tsx` [124] · `features/finance/components/finans-grafikler.tsx` [112] ·
  `features/children/components/kisiler-bolumu.tsx` [469] · `features/bulletins/components/{gunluk-akis-sekmesi,
  gunluk-akis-karti}.tsx` [111, 218].
- Düzeltme türleri, öncelik sırasıyla:
  1. **Kararlı referans eklenir** — `refetch`, `navigate`, `setX`, TanStack `mutate`, `useCallback`'li işlev: bağımlılığa
     eklemek etkiyi yeniden tetiklemez. Davranış aynı.
  2. **"logical expression" uyarıları** (`?? []`, `|| {}` ile türetilen dizi/nesne) — `useMemo` ile sabitlenir; etkinin
     bağımlılığı artık kararlı.
  3. **Bilinçli istisna** — "yalnız ilk yüklemede", "yalnız X değişince sıfırla" etkileri: `// eslint-disable-next-line
     react-hooks/exhaustive-deps` + AYNI yorum satırında tek cümle Türkçe gerekçe. Tavan **10**; sayısı ve gerekçeleri
     raporda.
- YASAK: kararsız nesne/dizi/işlevi bağımlılığa ekleyip döngü ya da fazladan istek yaratmak (Opus ret ölçütü: eklenen
  her bağımlılığın kararlılığı diff'te gösterilir); `useEffect`'i kaldırıp mantığı render'a taşımak (davranış değişir).
- `eslint.config.js:75-82`: `'react-hooks/exhaustive-deps': 'error'`; mevcut yorum tarihçe olarak kalır, altına
  "2026-09-15 G62: 37 uyarı sıfırlandı, N istisna" notu.
- Kapı: `npm run lint` 0 hata 0 uyarı · 29 dosyanın bileşen/rota testleri yeşil · kapanışta tam vitest.

## 4. E-2 ortak hata katmanı + metin (Dalga D)

### 4.1 `ortakHataMetni`
`apps/web/src/features/support-session/messages.ts`:
```ts
// G62 — özellik eşleyicilerinin ORTAK ilk adımı: platform/destek kaynaklı
// hatalar (bakım kilidi, destek oturumu) özelliğin genel metniyle DEĞİL,
// kod sahibinin (bu modül) metniyle gösterilir. `null` → özellik kendi
// eşlemesine devam eder.
export function ortakHataMetni(error: unknown): string | null {
  const kod = destekToastKodu(error);
  return kod ? SUPPORT_SESSION_METIN.hatalar[kod] : null;
}
```
- 48 eşleyicide ilk satır: `const ortak = ortakHataMetni(error); if (ortak) return ortak;`. İstisna: `mapMfaError(kod: string)`
  (hata nesnesi almaz). `mapSupportSessionError` kendi modülünde — aynı satırı alır (tekrar eden `includes` dalları kalır,
  davranış aynı).
- İçe aktarma: `import { ortakHataMetni } from '../support-session/messages';` (messages.ts dosyaları bugün `@shared/*`,
  `components/ui/badge` tipi ve `date-fns` içe aktarıyor; çapraz özellik içe aktarımı yalnız bu yardımcı için, kod sahibi
  support-session).

### 4.2 `toast.error` tekilleştirme
`apps/web/src/components/ui/toast.tsx` (`export { toast } from 'sonner'` yerine):
```ts
import { toast as sonnerToast } from 'sonner';
const TEKIL_PENCERE_MS = 1500;
const sonBasim = new Map<string, number>();
function tekilError(mesaj: Parameters<typeof sonnerToast.error>[0], opts?: Parameters<typeof sonnerToast.error>[1]) {
  if (typeof mesaj === 'string') {
    const simdi = Date.now();
    const onceki = sonBasim.get(mesaj);
    if (onceki !== undefined && simdi - onceki < TEKIL_PENCERE_MS) return onceki; // ikinci basım yok
    sonBasim.set(mesaj, simdi);
  }
  return sonnerToast.error(mesaj, opts);
}
export const toast: typeof sonnerToast = Object.assign(
  (...args: Parameters<typeof sonnerToast>) => sonnerToast(...args),
  sonnerToast,
  { error: tekilError },
);
```
- Yalnız `error` tekilleşir; `success`/`info`/`promise`/`dismiss` ve çağrılabilir `toast()` sonner'ın kendisi. Map büyümesin
  diye her çağrıda 1,5 sn'den eski girdiler temizlenir.
- İlk basılan global toast (`providers.tsx` `createDestekMutationCache`, destek kodlarında eylemli) korunur; özellik
  toast'ı aynı metinle geldiği için basılmaz. Bakımda tek toast (eylemsiz, E-1 sonrası).
- 146 içe aktaran dosya değişmez; `vi.mock('…/components/ui/toast')` yapan 6 test aynen.

### 4.3 Bekçi ve testler
- `tests/shared/ortak-hata-eslemesi.test.ts`: `import.meta.glob('../../src/features/*/messages.ts', { eager: true })`; her
  modülde adı `/^map\w+Error$/` ve `length === 1` olan dışa aktarım (`mapMfaError` hariç — `kod` alır) `new Error('bakim_modu')`
  ile çağrılır → `SUPPORT_SESSION_METIN.hatalar.bakim_modu`; aynı döngü `destek_oturumu_yasak` için. En az 48 eşleyici
  bulunduğu assert edilir (glob boş dönerse sahte-yeşil olmasın). Mutasyon kanıtı: bir eşleyiciden ortak satır kaldırılınca
  kırmızı.
- `tests/components/toast-tekil.test.ts(x)`: `vi.useFakeTimers` + sonner `error` mock'u; aynı metin 2× → 1 çağrı; 1,6 sn
  sonra tekrar → 2. çağrı; farklı metin → ayrı; `toast.success` tekilleşmez.
- `tests/features/use-destek-oturumu.test.tsx` mevcut testler aynen (global toast davranışı değişmez).

### 4.4 Duyuru form metinleri
`features/platform-duyuru/messages.ts` `form.hatalar`: `baslikZorunlu: 'Başlık zorunlu.'`, `baslikUzun: 'Başlık en fazla 120
karakter.'`, `metinZorunlu: 'Metin zorunlu.'`, `metinUzun: 'Metin en fazla 1000 karakter.'`; `duyuru-form-dialog.tsx` zod
`min(1, zorunlu).max(N, uzun)`; `tests/features/duyuru-form-dialog.test.tsx` iki yeni durum (boş → zorunlu; 121 karakter → uzun).

## 5. Bekçiler + ölçüm (Dalga E)

### 5.1 Token paritesi
- `tokens-section.tsx`: `BRAND_TOKENS`, `SURFACE_TEXT_TOKENS` ve diğer `TokenEntry[]` dizileri `export` edilir (davranış yok).
- `tests/token-showcase-paritesi.test.ts` (design-guard'ın yanında): `app.css` okunur, `@theme` bloğundaki `--color-<ad>: #hex;` satırları
  haritalanır (yalnız `--color-*`; spacing/radius token'ları kapsam dışı). Assert'ler: (1) her showcase girdisinin `name`
  → `--color-<name>` CSS'te var ve hex eşit (büyük/küçük harf duyarsız; CSS değeri `#rgb` kısa biçimse genişletilir);
  (2) CSS'teki her `--color-*` token'ı showcase'te var — eksikler bu koşuda tamamlanır (showcase kartına eklenir; Opus
  eksik listesini raporda verir); (3) girdi sayısı ≥ 30 (boş glob sigortası). Mutasyon kanıtı: showcase'te bir hex'in
  son basamağı değiştirilince kırmızı.
- `design-guard` allowlist'i (`tests/design-guard.test.ts:26-30`) aynen.

### 5.2 vitest ölçüm protokolü (K5)
- Komutlar (yerel, sessiz ortam, her biri 3 kez): `npx vitest run --maxWorkers=2` (taban, `forks`) · `npx vitest run
  --maxWorkers=2 --pool=threads` · `npx vitest run --maxWorkers=2 --no-isolate`. Her koşunun `Duration` ve dosya/test
  sayısı tabloya; kırmızı varsa ayar elenir.
- Karar kuralı: en iyi ayar tabana göre ≥ %20 hızlı VE 3/3 yeşilse `vite.config.ts` `test` bloğuna girer (yorumla: tarih,
  tablo özeti, neden); aksi hâlde config DEĞİŞMEZ, tablo plana/rapora.
- Opus en iyi ayarı bir kez yeniden koşar (kanıt).

### 5.3 `documents.test.tsx`
- `it('"daha göster" …', …)` ve `it('filtre değişince …', …)` → `it(ad, { timeout: 20_000 }, fn)` (Vitest seçenek nesnesi imzası) + yorum:
  120 satır × 2 belge menüsü jsdom'da 10 s tavanına yakın (G47 kararı: global tavan 10 s sabit; yalnız bu iki test).

## 6. Davranışsız refactor'lar (Dalga F)

### 6.1 `useImlecliListe`
`apps/web/src/features/platform-admin/use-imlecli-liste.ts`:
```ts
export interface ImlecliSayfa<T, C> { satirlar: T[]; dahaVar: boolean; sonImlec?: C }
export interface UseImlecliListeArgs<T, C> {
  anahtar: QueryKey;                       // filtre dahil; değişince ek sayfalar sıfırlanır
  getir: (imlec?: C) => Promise<ImlecliSayfa<T, C>>;
  enabled?: boolean;
}
export interface UseImlecliListeSonuc<T> {
  satirlar: T[];            // ilk sayfa + biriken ek sayfalar
  dahaVar: boolean;         // son sayfanın dahaVar'ı
  dahaFazla: () => void;    // isPlaceholderData ya da yükleniyorken no-op (G60 sigortası)
  dahaFazlaYukleniyor: boolean;
  dahaFazlaKapali: boolean; // düğme disabled: !dahaVar || isPlaceholderData || dahaFazlaYukleniyor
  isPending: boolean; isError: boolean; error: unknown; refetch: () => void;
}
```
- İlk sayfa `useQuery({ queryKey: anahtar, queryFn: () => getir(), placeholderData: keepPreviousData, enabled })`; ek sayfalar
  `useState<ImlecliSayfa<T,C>[]>`; `anahtar` (JSON) değişince ek sayfalar boşalır (`useEffect` — kararlı bağımlılık,
  §3 kuralı); `dahaFazla` son imleçle `getir` çağırır, hata → özelliğin toast'ı için `error` alanına yazılır.
- 4 tüketici yalnız kablolama: `routes/admin/organizations/index.tsx` (imleç `okulSiralamaImleci`, `ekSatirlar` sıfırlama
  hook'a taşınır), `routes/admin/requests.tsx`, `features/platform-admin/components/audit-listesi.tsx` (`number` imleç),
  `routes/admin/announcements.tsx`. Excel dışa aktarma (`useExcelAktar`) kendi `sayfalayici`sini kullanır, dokunulmaz.
- Nötrlük kanıtı: 4 rota/bileşen testi (`admin-organizations`, `admin-requests`, `admin-audit`, `admin-announcements`,
  `audit-listesi`) DEĞİŞMEDEN yeşil. Hook testi `tests/features/use-imlecli-liste.test.tsx` ≥ 6: ilk sayfa · birikim ·
  anahtar değişince sıfırlama · placeholder penceresinde `dahaFazla` no-op · `dahaVar=false` → kapalı · ek sayfa hatası.

### 6.2 `use-locations` mock kalıbı
- 40 dosyada `vi.mock('<yol>/hooks/use-locations', () => ({ useLocations: vi.fn() }))` →
  `vi.mock('<yol>/hooks/use-locations', async (io) => ({ ...(await io<typeof import('<yol>/hooks/use-locations')>()),
  useLocations: vi.fn() }))`. Gerçek `activeLocationStorageKey` (ve diğer dışa aktarımlar) korunur; test davranışı aynı.
- Bekçi `tests/shared/use-locations-mock-bekcisi.test.ts`: `tests/**/*.test.ts(x)` taranır; `use-locations'` içeren `vi.mock`
  çağrısı `importOriginal`/`io` KULLANMIYORSA kırmızı (regex: `use-locations['"]\s*,\s*\(\)\s*=>` = 0). Sayı ≥ 40 sigortası.
- Bölme: Sonnet-A `tests/routes/**`, Sonnet-B geri kalan dizinler + bekçi.

### 6.3 `.md:hidden` seçici
`tests/routes/admin-org-detail.test.tsx:491` ve `:1185`: `document.querySelector('.md\\:hidden')` →
`screen.getByRole('list', { name: <ilgili AdminTablo etiketi> })` (etiket `PLATFORM_ADMIN_METIN`'den; `AdminTablo` kart
konteyneri `role="list" aria-label={etiket}` — `admin-tablo.tsx:60`). İddialar aynı.

## 7. Test özeti

| Dalga | Yeni/değişen test | Kapı |
|---|---|---|
| A | — (yml) | `js-yaml` ayrıştırma + yapısal grep; canlı: kapanış push'u |
| B | +8 pgTAP assert, 1 düzeltme | `db reset` + `test db` tamamı |
| C | mevcut bileşen testleri (değişmez) | `npm run lint` 0/0 |
| D | bekçi (48 eşleyici), toast tekil (4), form (2) | hedefli vitest + `design-guard` + `turkce-yerel-guard` |
| E | token paritesi (3 + mutasyon), `documents.test` iki `timeout` | hedefli vitest; ölçüm tablosu |
| F | hook (≥ 6), mock bekçisi (1), `.md:hidden` (0 yeni) | 4 rota testi değişmeden yeşil + 40 dosya |
| G | — | tam vitest (sessiz), tam pgTAP, lint, build, bundle ≤ 260 KB, deno |

## 8. Güvenlik ve kısıtlar

- `workflow_run` yalnız `dev` dalı; `main` ve PR tetiklemez (§12.3 dakika disiplini). `head_sha` checkout zorunlu.
- Üçüncü-taraf action `denoland/setup-deno@v2` — sürüm major pinli; deno sürümü tek `env` değişkeninde (K6 kararı).
- pgTAP fikstürleri mevcut dosyaların org/kullanıcı önekleriyle (çakışma yok); `plan(N)` gerçek sayı.
- Kod kuralları: ham hex/`dark:`/`w-[…]`/ham `<button>` yok; UI metni yalnız `messages.ts`; yeni npm bağımlılığı yok
  (`js-yaml` yalnız `npx -y`, repoya girmez); `NOT IN (select` yok; `service_role` istemcide yok.
- Her dalga temiz ağaçta başlar; Opus `git diff --name-only` ⊆ dalga dosya listesi.

## 9. Kapsam dışı / bilinçli sınırlar

- `roster` CTE O(n²) (Faz 8, ölçek); `AdminTablo` çift-DOM ölçek notu (kod yok; 150-200 satırda gündeme gelir);
  `93` #15 için e2e `global-setup` fikstür temizliği (assert düzeltmesi yeterli).
- vitest shard/çoklu job (§12.3 "aynı job" kuralı korunur); cron.
- exhaustive-deps istisnalarının ileride sıfıra indirilmesi (10 tavanı bu paket için).
- E-2'de 174 çağrı noktası dokunulmaz (K3 a).

## 10. Uygulama sırası (writing-plans için)

A CI/yml → B pgTAP → C lint → D hata katmanı + metin → E bekçi + ölçüm + `documents.test` → F refactor'lar → G docs
(rapor 63, teknik-mimari §12.3/§12.2a/§9/§10/§19, yol haritası Faz 7 KAPANDI, hafıza) + 🔒 push kararı (canlı e2e kanıtı).
