# G62 — Test/CI sertleştirme paketi · Uygulama Planı

> **Ajan dağıtımı:** her dalga `fable-opus-sonnet` iş akışıyla koşar (Opus böler → Sonnet-A ‖ Sonnet-B → Opus denetler,
> en fazla 2 düzeltme turu → `yukseltildi`). Fable kod yazmaz; kapı (tsc/lint/build/bundle/hedefli vitest/pgTAP) + commit
> Fable'ındır. SDD skill'inin kendi ajan dağıtımı KULLANILMAZ. Dalga G Fable'ın doküman kapanışıdır.

**Hedef:** Faz 7 (7.1-7.5) + Faz 4/5 devirlerini tek pakette kapatmak: e2e `dev` push'unda otomatik, pgTAP boşlukları,
exhaustive-deps sıfır, ortak hata katmanı (E-2), token paritesi bekçisi, vitest ölçümü, davranışsız refactor'lar.

**Mimari:** yml + pgTAP + lint + istemci katmanı; her dalga bağımsız commit, davranış değişikliği yalnız §4 (bakımda tek
toast) ve §1 (e2e tetiği). Diğer her şey bekçi/test/nötr refactor.

**Teknoloji:** GitHub Actions (`workflow_run`, `denoland/setup-deno@v2`) · pgTAP · ESLint 9 flat config +
eslint-plugin-react-hooks · Vitest 4.1 (`import.meta.glob`, sahte zamanlayıcı) · TanStack Query v5 · sonner 2.

**Spec:** `docs/superpowers/specs/2026-09-15-g62-test-ci-sertlestirme-design.md` (K1-K6, Y1; §1-§10).

## Küresel kısıtlar (her görev kartına dahil)

- CLAUDE.md: Fable kod yazmaz; Sonnet `npm run build` koşmaz, commit atmaz, atanmamış dosyaya dokunmaz; UI metni yalnız
  `messages.ts`; ham hex/`dark:`/`w-[…px]`/ham `<button>`/`<input>` yok; yeni npm bağımlılığı yok (`js-yaml` yalnız `npx -y`,
  `package.json`'a girmez); `NOT IN (select` yok; `service_role` istemcide yok; `.env`/anahtarlara dokunulmaz.
- Supabase CLI pinli `npx -y supabase@2.116.0`; pgTAP `plan(N)` gerçek assert sayısı; yeni assert numaralandırma yorumu
  dosya kalıbıyla.
- Her dalga temiz ağaçta başlar; Opus `git diff --name-only` ⊆ dalga listesi. Kabul ölçütü değişirse kullanıcı onayı yeniden.
- Opus düşük bulguları bir sonraki dalgaya taşınır (plan notu). Kapı komutlarının kendi çıkış kodu zincire bağlanır; tam
  vitest sırasında paralel ağır iş (db reset/functions serve) başlatılmaz (G60b dersi).
- Kanıtsız beyan bulgudur: her ölçülebilir iddia komut + çıktı özeti taşır; Opus tsc ve ilgili testleri kendisi koşar.

---

## Faz 0 — Keşif çıktısı (Fable 2026-09-15; alt ajan YOK)

Spec §0 tablosu bağlayıcıdır (dosya:satır çapaları). Ek çapalar (bugünkü koddan):

| Alan | Bulgu |
|---|---|
| pgTAP `plan(N)` | `54_drivers.sql:16` plan(57) · `46_lokasyon_izolasyon.sql:3` plan(57) · `72_g26_saklama.sql:3` plan(184) · `69_g26_maskeleme_log.sql:3` plan(17) · `93_g43_liste_rpc.sql:63` plan(25) |
| 46 fikstürü | `locations` `:45`, `user_locations` `:61` (elle; trigger tetiklenmez), `staff_members (id, organization_id, name, role, default_shift, location_id)` `:91` |
| Saklama RPC | `get_retention_summary(p_organization_id)` `20260820120000:241`, `imha_bekleyen` `:245,277`; purge fonksiyonu aynı migration'da (Sonnet bulur) |
| Token dizileri | `tokens-section.tsx` `BRAND_TOKENS:17`, `SURFACE_TEXT_TOKENS:54`, `SEMANTIC_TOKENS:113`, `ACCENT_TOKENS:149`, `CLASS_TOKENS:170`, `SIDEBAR_TOKENS:185`, `PATH_TOKENS:208`, `ATTENDANCE_TOKENS:241`, `LOGO_TOKENS:302`, `DARK_OVERRIDE_TOKENS:329` (`.dark` bloğu), `RADIUS_TOKENS:596` (kapsam dışı); `app.css` `--color-*` satırı 125 (`@theme` + `.dark`) |
| `use-locations` mock dağılımı | `tests/routes/**` 32 dosya · `features` 3 · `ui` 2 · `components` 1 · `hooks` 1 · `tests/print-alanlari.test.tsx` 1 = 40 |
| Eşleyiciler | 49 `map*Error` dışa aktarımı; `mapMfaError(kod: string)` hariç 48 (A-K 22 eşleyici / 17 dosya: absence, announcements×2, assistant, attendance, attendance-alerts, auth×2, bulletins, calendar, children×2, classes, contacts, development, documents×2, drivers, fees×2, finance, health · L-Z 26 / 22 dosya: leave, locations, lottery, media, medication, messages, mfa [`mapMfaSdkError`], official-letter, onboarding, parent-portal×3, platform-admin, platform-duyuru, prereg, privacy×2, registration-forms, reminders, reports, staff, staff-members, subscription, support, support-session, transport) |
| toast | `components/ui/toast.tsx:27` `export { toast } from 'sonner'`; 146 içe aktaran; 6 test bu modülü mock'lar; sonner `^2.0.7` |
| CI iş adı | `saas-ci.yml:1` `name: ci`; e2e job `timeout-minutes: 25`; deno adımı `saas-ci.yml:54` |

### Anti-pattern bekçileri (uydurma yok)
- `workflow_run` bağlamı varsayılan daldır: `checkout` `ref: github.event.workflow_run.head_sha` olmadan yanlış kod test edilir.
- `useImlecliListe` mevcut RPC sözleşmelerini (`limit 51`, imleç ya HİÇ ya ÇİFT) DEĞİŞTİRMEZ; `useExcelAktar` kendi
  `sayfalayici`siyle kalır.
- exhaustive-deps: kararsız nesne/dizi/işlev bağımlılığa girmez; `useEffect` render'a taşınmaz.
- pgTAP negatif SELECT kalıbı `62_uyari_sema.sql:466-486`; JWT `set_config('request.jwt.claims', …, true)`.
- Token testi `RADIUS_TOKENS`'ı ve `--spacing-*`/`--radius-*` token'larını ölçmez.

---

## Dalga A — CI / workflow'lar (1 koşu · `G62-A`)

> **KAPANDI 2026-09-15 — koşu `wf_edafa586-1e0` (4 ajan, ≈ 0,35 M token, 7,5 dk, kabul tur 0, bulgu 0).** Sonnet-A e2e
> (`workflow_run` + `head_sha` + concurrency + `if`), Sonnet-B ci/deploy (`DENO_VERSION: '2.9.6'`, `setup-deno@v2`, v5'ler).
> `actions/cache` v4'te kaldı: Sonnet-A `gh api` ile en güncel major'ın **v6.1.0** olduğunu buldu, kart yalnız v4/v5 dallarını
> tanımladığından yetkisiz yükseltme yapmadı (doğru). Fable'ın kendi ölçümü (2026-09-15): checkout v7.0.1, setup-node v7.0.0,
> upload-artifact v7.0.1, cache v6.1.0, setup-deno v2.0.5 — spec'in "v5" varsayımı bayat; karar K7 kullanıcıda.
> **K7 kararı "sadece b" → koşu A2 `wf_bddc504c-271` (3 ajan, ≈ 0,25 M, 5,6 dk, tur 0, bulgu 0):** checkout/setup-node/upload-artifact v7, cache v6, setup-deno v2 aynen; yalnız `uses:` etiketleri değişti (`with:`/`if`/`env` diff'te yok).
> Fable kapısı: js-yaml 3/3 exit 0; v7 3/3/2, cache@v6 1, `@v4|@v5` 0, supabase 3, head_sha 1. Canlı doğrulama kapanış
> push'unda; kırılırsa düzeltme commit'i (kullanıcı kabulü). Fable kapısı: `js-yaml` 3/3 exit 0; grep'ler
> workflow_run 1 · head_sha 1 · conclusion 1 · workflows:[ci] 1 · setup-deno 1 · deno-version 1 · npx-deno 0 · supabase 3 ·
> checkout@v5 3 · setup-node@v5 3 · upload@v5 2 · `@v4` yalnız cache. Canlı kanıt kapanış push'unda (🔒).

**Dosyalar (Opus böler; tek Sonnet yeterli, Opus isterse yml/yml böler):**
- `.github/workflows/saas-e2e.yml` — spec §1.1 birebir: `on` (`workflow_dispatch` + `workflow_run`), `concurrency` grubu,
  job `if`, `checkout@v5` + `ref: ${{ github.event.workflow_run.head_sha || github.sha }}`, `setup-node@v5`,
  `upload-artifact@v5`; `actions/cache` en güncel major (Sonnet `gh api repos/actions/cache/releases/latest --jq .tag_name`
  ile doğrular, raporda). Başlık yorumu güncellenir (Aşama 12 kararı tarihçe, G62 `workflow_run` eklemesi).
- `.github/workflows/saas-ci.yml` — `checkout@v5`, `setup-node@v5`, `upload-artifact@v5`; deno adımı `denoland/setup-deno@v2`
  (`with: deno-version: ${{ env.DENO_VERSION }}`) + `run: deno check */index.ts`; job `env` `DENO_VERSION: '2.9.6'`; `npx -y deno`
  satırı kalkar; yorum güncellenir.
- `.github/workflows/saas-deploy.yml` — `checkout@v5`, `setup-node@v5` (başka değişiklik yok).

**Sözleşmeler:** `SUPABASE_CLI: supabase@2.116.0` üç dosyada AYNEN; `name: ci` değişmez; e2e adımları (Playwright önbelleği,
`BEACON_MODE=test`, `.env` üretimi, `npm run build`, `npm run test:e2e`, rapor artefaktı) AYNEN.

**Kabul ölçütleri (Opus koşar):**
1. `npx -y js-yaml@4 .github/workflows/saas-e2e.yml`, `…/saas-ci.yml`, `…/saas-deploy.yml` üçü de çıkış 0 (JSON basar).
2. Grep (repo kökü): `grep -c "workflow_run:" saas-e2e.yml` = 1; `grep -c "head_sha" saas-e2e.yml` = 1; `grep -c
   "conclusion == 'success'" saas-e2e.yml` = 1; `grep -c "workflows: \[ci\]" saas-e2e.yml` = 1; `grep -rc "setup-deno@v2"
   .github/workflows` = 1 (yalnız ci); `grep -c "deno-version" saas-ci.yml` = 1; `grep -rc "npx -y deno" .github/workflows` = 0;
   `grep -rc "supabase@2.116.0" .github/workflows` = 3; `grep -rn "@v4" .github/workflows` yalnız `actions/cache` satırı (ya da 0);
   `grep -rc "checkout@v5" .github/workflows` = 3; `grep -rc "setup-node@v5" .github/workflows` = 3.
3. `workflow_dispatch` korunur (`grep -c "workflow_dispatch" saas-e2e.yml` = 1); `timeout-minutes: 25` aynen.
4. `git diff --name-only` = tam 3 dosya.
5. Canlı kanıt bu dalgada YOK (push yok) — Dalga G kapanış push'unda `ci` → `saas-e2e` zinciri 🔒.

**Yasaklar:** başka dosya; `SUPABASE_CLI` sürümü; e2e spec'leri; `paths-ignore` değişikliği; `push: '**'`/cron.

---

## Dalga B — pgTAP boşlukları (1 koşu · `G62-B`)

> **KAPANDI 2026-09-15 — koşu `wf_5306d69c-0da` (7 ajan, ≈ 0,89 M token, 35 dk, kabul tur 1).** Tur 0 RET, yüksek bulgu
> **plan hatasıydı:** 93 #15 için önerdiğim `(select count(*) from organizations) > 50` beklentisi `set local role
> authenticated` + üyeliksiz padmin JWT bağlamında koştuğundan RLS (`organizations_select`) sayımı her zaman 0'a, ifadeyi
> her zaman `false`'a düşürüyordu — gizli tautoloji (Opus 60 org'lu kirli DB'de ölçtü). Tur 1: sayım rol değişiminden
> ÖNCE postgres rolünde (RLS bypass) `t93_org_toplam` temp tablosuna alınır, `grant select … to authenticated`. Orta
> (genel, kapsam dışı): 93'ün kirli-DB kırılganlığı #15 ile sınırlı değil — 60 ek org'da #14/#16 da kırmızı (G93 fikstürü
> 50 satırlık pencerenin dışına itiliyor); gerçek çözüm e2e `global-setup` fikstür temizliği ya da RPC'ye test-öneki
> süzgeci → **Faz 7 devri (rapor 63 §5)**. Düşük: 93 yeni yorumlarında `~` satır referansları bayat (~277 → 312, ~139 →
> 148) — Dalga G'de Fable düzeltmez (kod dosyası), rapor notu. Fable kapısı: `db reset` + `test db` **115 / 5586 PASS**.
> plan(N): 54→60, 46→59, 72→186, 69→18, 93=25.

**Dosyalar (Opus böler; Sonnet-A 54 + 46, Sonnet-B 72 + 69 + 93):**
- `supabase/tests/database/54_drivers.sql` — (a) veli fikstürü (A org'una `parent` üyelik; mevcut kullanıcı/JWT kalıbı) + 3
  negatif SELECT (`drivers`, `driver_route_assignments`, `driver_documents` → `count = 0`); plan 57 → 60.
- `supabase/tests/database/46_lokasyon_izolasyon.sql` — (b) K6: ikinci kampüs satırı (`locations`), personel P'nin kendi
  `staff_members` satırı (`user_id` = P, `location_id` = kampüs 2), P'nin `user_locations` yalnız kampüs 1; başka bir personel
  satırı kampüs 2'de (`user_id` ≠ P). P JWT'siyle: kendi satırı `count = 1` (pozitif), başka satır `count = 0` (negatif);
  plan 57 → 59. Mevcut assert'lerin sayıları bozulmaz (fikstür ekleme sıralı; sayaç assert'leri varsa güncellenir — raporda).
- `supabase/tests/database/72_g26_saklama.sql` — (c) eşik günü çocuğu: `retention_months = 6` kategorisinde `deleted_at =
  <tam eşik>` (ifade `20260820120000:286` ile birebir: purge/özet hangi karşılaştırmayı yapıyorsa fikstür onun sınır değeri);
  `get_retention_summary(...).imha_bekleyen` o çocuğu sayar (mevcut fikstürle birlikte beklenen değer hesaplanır, raporda) VE
  purge sonrası satır yok; plan 184 → 186.
- `supabase/tests/database/69_g26_maskeleme_log.sql` — (d) üyeliksiz kullanıcı `log_pii_view(<org>, 'child', <mevcut çocuk>,
  'guardian_phone')` → `throws_ok(…, 'P0001', 'yetkisiz', 'N3: hic uye olmadigi org ile yetkisiz')`; plan 17 → 18.
- `supabase/tests/database/93_g43_liste_rpc.sql` — (e) #15 beklentisi `false` → `((select count(*) from public.organizations) >
  50)`, açıklama metni güncel; plan 25 aynen.

**Sözleşmeler:** RLS/RPC/migration DEĞİŞMEZ (yalnız test dosyaları). Fikstür id önekleri dosyanın mevcut kalıbı.

**Kabul ölçütleri (Opus koşar):**
1. `npx -y supabase@2.116.0 db reset` temiz; `npx -y supabase@2.116.0 test db` TAMAMI PASS; toplam assert 5578 → 5586
   (+3 +2 +2 +1); çıktı özeti raporda.
2. Mutasyon kanıtı (Opus, geçici SQL ile — migration dosyasına DOKUNMADAN, `psql` ile canlı DB'de): (a) `alter policy` ile
   `drivers` veli policy'si `using (true)` → 54 kırmızı; (b) `drop policy staff_members_kendi_select` → 46 pozitif kırmızı;
   (c) fikstür `deleted_at` bir gün geç (`+ interval '1 day'`) → `imha_bekleyen` 0 ve purge silmez → çift kırmızı (sınır
   değerin gerçekten sınır olduğu); (d) `throws_ok` literal `yetkisiz` (başka literal ile kırmızı); (e) 60 org fikstürü
   eklenmiş DB'de #15 yeşil. Her kanıt geri alınır (`db reset`).
3. Her yeni assert'in `-- N` yorumu ardışık; `plan(N)` = gerçek sayı (pgTAP "Looks like you planned" uyarısı YOK).
4. `git diff --name-only` = tam 5 dosya.

**Yasaklar:** migration/policy/RPC değişikliği; başka test dosyası; `has_index` (repoda yasak — `pg_indexes` kullanılır).

---

## Dalga C — exhaustive-deps (1 koşu · `G62-C`)

> **KAPANDI 2026-09-15 — koşu `wf_2a1ac287-e8c` (7 ajan, ≈ 0,90 M token, 34 dk, kabul tur 1).** Tur 0 RET, yüksek bulgu:
> `organization-suspended.tsx` `useEffect(() => refetch(), [refetch])` — bu `refetch` TanStack'in değil, `use-organization.tsx:235`
> satır içi ok işlevi (her render yeni referans) → sonsuz döngü riski; Sonnet raporundaki "kararlı" iddiası yanlıştı, Opus
> kaynağı izleyip yakaladı; tur 1'de gerekçeli istisnaya çevrildi. Orta ×2 (finans-grafikler istisna gerekçesi izinli kalıp
> dışında → istisna kaldırıldı, `void tema;` no-op ile GEREKSİZ bağımlılık uyarısı kapandı; mesajlar-karti `thread` nesnesi
> "kararlı" sınıflaması koduyla çelişiyordu → rapor düzeltildi, efekt ref-korumalı). Sonuç: 37 → 0, **6 istisna** (tavan 10;
> kisiler-bolumu `defaultValues`, enroll-dialog `assignedClassId`, lottery-form-dialog `useFieldArray` dizileri, gelisim-sekmesi
> roster, organization-suspended ilk mount, bugun ilk yükleme #çıpa). Kalan düşükler (Dalga D'ye taşınmaz, rapor 63 notu):
> `documents/index.tsx:162` `debounceRef.current` render gövdesinde yazılıyor (pratikte zararsız); Select değişince arama
> debounce'u 300 ms yeniden başlıyor. Fable kapısı: tsc 0 · lint 0/0 (kural `error`) · build · bundle 245,86/260 ·
> vitest routes+features 195 dosya / 3790 PASS · `useEffect` -/+ 0/0.

**Dosyalar (Opus böler; Sonnet-A `src/routes/**` 12 dosya / 17 uyarı, Sonnet-B `src/features/**` 17 dosya / 20 uyarı; liste
spec §3):**
- Sonnet-A: `routes/documents/index.tsx` · `routes/lottery/{results,applications,draw}.tsx` · `routes/settings/kayit/kvkk.tsx`
  · `routes/reports/new.tsx` · `routes/portal/parent/bugun.tsx` · `routes/organization-suspended.tsx` · `routes/kura.tsx` ·
  `routes/attendance/{index,history}.tsx` · `routes/admin/organizations/index.tsx` + `apps/web/eslint.config.js` (kural
  `error`, yorum).
- Sonnet-B: `features/registration-forms/components/{toplu-baski,kayit-formu-modal}.tsx` ·
  `features/documents/components/evrak-ozet.tsx` · `features/teacher-portal/components/{mesajlar,gelisim,galeri}-sekmesi.tsx` ·
  `features/platform-admin/components/duyuru-form-dialog.tsx` · `features/parent-portal/components/mesajlar-karti.tsx` ·
  `features/lottery/components/{lottery-form-dialog,enroll-dialog,basvuru-sihirbazi,aday-karti}.tsx` ·
  `features/health/components/saglik-tablosu.tsx` · `features/finance/components/finans-grafikler.tsx` ·
  `features/children/components/kisiler-bolumu.tsx` · `features/bulletins/components/{gunluk-akis-sekmesi,gunluk-akis-karti}.tsx`.
- Testler: DEĞİŞMEZ (davranış nötrlüğü kanıtı). Bir test kırılırsa düzeltme davranışı değiştirmiştir → Sonnet düzeltmeyi
  geri alır, `engeller`e yazar.

**Sözleşmeler (spec §3):** düzeltme türleri (1) kararlı referans ekle, (2) `useMemo` ile türetilen dizi/nesne sabitle, (3)
`// eslint-disable-next-line react-hooks/exhaustive-deps -- <Türkçe gerekçe>` (tavan 10, toplam). `eslint.config.js`
`'react-hooks/exhaustive-deps': 'error'`.

**Kabul ölçütleri (Opus koşar):**
1. `cd apps/web && npm run lint` çıkış 0, "0 problems".
2. `grep -rc "eslint-disable-next-line react-hooks/exhaustive-deps" apps/web/src` toplam ≤ 10; her biri aynı satırda `--`
   gerekçeli; Opus her gerekçeyi diff'te okur, "yalnız ilk yükleme / yalnız X değişince" dışındaki gerekçe RET.
3. Opus her eklenen bağımlılık için kararlılık sınıfını raporda listeler (setState/refetch/navigate/mutate/useCallback/
   useMemo/primitive); kararsız (`{}`/`[]` literali, satır içi işlev) eklenmişse RET.
4. 29 dosyanın ilgili testleri (`tests/routes/*`, `tests/features/*`, `tests/components/*` — Opus `grep -rl <bileşen adı>
   apps/web/tests` ile eşler) yeşil; `npx tsc --noEmit` 0.
5. `git diff --name-only` ⊆ 29 dosya + `eslint.config.js`; test dosyası yok.
6. Anti-pattern: `git diff` içinde `useEffect` silinmemiş (sayı öncesi = sonrası; `grep -c "useEffect(" ` dosya başına).

**Yasaklar:** test değişikliği; `useEffect` kaldırma; kural seviyesini `warn` bırakma; `eslint-disable` blok (`/* */`) biçimi.

---

## Dalga D — Ortak hata katmanı + metin (1 koşu · `G62-D`)

> **KAPANDI 2026-09-15 — koşu `wf_033be3df-46a` (6 ajan, ≈ 1,01 M token, 47 dk, kabul tur 1).** Tur 0 RET, iki yüksek bulgu:
> (1) spec §4.2'nin "aynı metin 1,5 sn içinde ikinci kez basılmaz" kuralı kullanıcının İKİNCİ denemesini de yutuyordu
> (`toplu-baski.test.tsx` "ardışık iki tıklamada iki toast" kırmızı) → **tasarım daraltıldı:** tekilleştirme YALNIZ üç ortak
> metin için (`TEKILLESEN_METINLER` = `SUPPORT_SESSION_METIN.hatalar` destek_oturumu_yasak/salt_okuma/bakim_modu); özelliklerin
> kendi metinleri hiç tekilleşmez. Bunun için `components/ui/toast.tsx` `features/support-session/messages`i içe aktarır
> (repoda `components/ui/` → `features/` tek örnek; yaprak modül, gerekçe dosyada — Opus düşük not). (2) `platform-admin`
> `destek_oturumu_yasak` için EYLEMLİ özel metni ("önce oturumu kapat") vardı, ortak katman gölgeliyordu → o eşleyicide ortak
> çağrı özel dalların SONUNDA; bekçi testi `OZEL_DESTEK_OTURUMU_YASAK` istisna haritasıyla bunu tanır, `bakim_modu` istisna
> DEĞİL. Düşük: plan aritmetiği "39 dosya" → gerçek 40 dosya / 48 satır (support-session kendi eşleyicisiyle sayılır).
> `platform-duyuru/messages.ts` başlık yorumuna çapraz-import istisna notu. Fable kapısı: tsc 0 · lint 0/0 · build · bundle
> 246,45/260 · vitest features+routes+components+shared+bekçiler **251 dosya / 4937 PASS**.

**Dosyalar (Opus böler; Sonnet-A eşleyiciler A-K 17 dosya + `support-session/messages.ts` [`ortakHataMetni` + kendi satırı],
Sonnet-B eşleyiciler L-Z 21 dosya [support-session hariç] + `toast.tsx` + bekçi + toast testi + duyuru form/metin):**
- `apps/web/src/features/support-session/messages.ts` — `ortakHataMetni(error): string | null` (spec §4.1 birebir);
  `mapSupportSessionError` ilk satırı ortak çağrı.
- 47 diğer eşleyici (`features/*/messages.ts`, Faz 0 listesi) — ilk satır `const ortak = ortakHataMetni(error); if (ortak)
  return ortak;` + `import { ortakHataMetni } from '../support-session/messages';` (`mapMfaError(kod)` DOKUNULMAZ).
- `apps/web/src/components/ui/toast.tsx` — sarmalayıcı (spec §4.2 birebir; `TEKIL_PENCERE_MS = 1500`; eski girdiler
  temizlenir); dosya başı yorumuna gerekçe.
- `apps/web/tests/shared/ortak-hata-eslemesi.test.ts` (YENİ) — glob bekçisi (spec §4.3): ≥ 48 eşleyici, `bakim_modu` ve
  `destek_oturumu_yasak` için ortak metin; `mapMfaError` dışlanır (`length` ölçütü + ad).
- `apps/web/tests/components/toast-tekil.test.ts` (YENİ) — `vi.mock('sonner')` + sahte zamanlayıcı: aynı metin 2× → 1; 1,6 sn
  sonra → 2; farklı metin → 2; `toast.success` 2× → 2; çağrılabilir `toast('x')` sonner'a gider.
- `apps/web/src/features/platform-duyuru/messages.ts` — `baslikZorunlu`/`baslikUzun`/`metinZorunlu`/`metinUzun` (spec §4.4);
  `apps/web/src/features/platform-admin/components/duyuru-form-dialog.tsx` zod `min/max` ayrı metin;
  `apps/web/tests/features/duyuru-form-dialog.test.tsx` +2 durum.

**Sözleşmeler:** `destekToastKodu` imzası değişmez; `providers.tsx` DEĞİŞMEZ (global toast aynen); eşleyici dönüş tipi
`string` aynen; `toast` dışa aktarımının tipi `typeof sonnerToast` (146 içe aktaran derlenir).

**Kabul ölçütleri (Opus koşar):**
1. `npx tsc --noEmit` 0; `npx vitest run tests/shared/ortak-hata-eslemesi.test.ts tests/components/toast-tekil.test.ts
   tests/features/use-destek-oturumu.test.tsx tests/features/duyuru-form-dialog.test.tsx tests/design-guard.test.ts
   tests/turkce-yerel-guard.test.ts` yeşil; ayrıca `npx vitest run tests/features` + `tests/routes` (eşleyici tüketicileri)
   yeşil.
2. `grep -c "const ortak = ortakHataMetni(error)" apps/web/src/features/*/messages.ts` satır toplamı = 48 (40 dosya;
   `support-session/messages.ts` dahil); `mapMfaError` gövdesinde 0 (Opus diff'te bakar).
3. Mutasyon kanıtı (Opus): bir eşleyiciden ortak satır geçici kaldırılınca bekçi kırmızı; sarmalayıcıda pencere 0 yapılınca
   toast testi kırmızı.
4. `providers.tsx` diff'te YOK; `git diff --name-only` ⊆ liste (48 messages + toast + 2 test + form dialog + form test).
5. Yeni metin yalnız `messages.ts`; ham hex/`dark:` 0.

**Yasaklar:** 174 çağrı noktasına dokunma; `providers.tsx`; sonner sürümü; `success`/`info` tekilleştirme; `mapMfaError`.

---

## Dalga E — Bekçiler + ölçüm (1 koşu · `G62-E`)

> **E1 KAPANDI 2026-09-15 — koşu `wf_649dc6e5-415` (4 ajan, ≈ 0,52 M token, 29 dk, kabul tur 0).** Dalga E ikiye
> bölündü: E1 token paritesi + `documents.test` tavanı (paralel Sonnet), E2 vitest ölçümü TEK BAŞINA (sessiz ortam; paralel
> Sonnet ölçümü bozar). E1: 10 dizi `export`, `TokenEntry` export; Opus ön ölçümü: `@theme` 78 `--color-*` (68 hex + 10
> `rgb()`), `.dark` 65 (51 hex + 14 `rgb()`); showcase'te eksik 2 açık (`semantic-warning-border`, `sidebar-hover`) + 15 koyu
> token eklendi, JSX sayı etiketleri 76→78 / 50→65 düzeltildi ("`.dark` bloğunun TAM kümesi" iddiası yanlıştı). Test üç
> tuzağı ele alır: CSS yorumu içindeki sahte tanım (yorumlar önce silinir), tek satırda çift tanım (blok-genel regex),
> `.dark .marka-doku-yan {` türev seçicileri (parantez dengesi). Kapsam notu (Opus düşük): `rgb()` yazımlı 10
> `V2_TRANSPARENT_TOKENS` bekçi dışı (dizi export'suz) — bilinçli. `documents.test` iki test `timeout: 20_000`. Fable kapısı:
> tsc 0 · lint 0/0 · build · bundle 246,45 · vitest 6 dosya / 347 PASS.
>
> **E2 KAPANDI 2026-09-15 — koşu `wf_84f3fee5-542` (3 ajan, ≈ 0,27 M token, 114 dk, kabul tur 0; kod değişikliği YOK).**
> Ölçüm (`--maxWorkers=2`, 308 dosya / 5851 test, sessiz ortam, 3'er koşu):
>
> | Ayar | Koşular (s) | Ortalama | Tabana göre | 3/3 yeşil |
> |---|---|---|---|---|
> | TABAN `forks` | 428,2 · 422,5 · 427,1 | **425,9 s** | — | evet |
> | `--pool=threads` | 457,9 · 453,9 · 478,1 | 463,3 s | **%8,8 daha yavaş** | evet |
> | `--no-isolate` | 766,8 · 1279,9 · 711,2 | 919,3 s | %116 daha yavaş | **hayır** (101-113 dosya kırmızı; `useOrganization`/`supabase.from` mock durumu dosyalar arası sızıyor) |
>
> Eşik (≥ %20 kısalma + 3/3 yeşil) hiçbir ayarda geçilmedi → `vite.config.ts` DEĞİŞMEDİ (K5 kuralı). Opus tek taban koşusu
> 432,2 s (sapma +%1,5). Dökümde en büyük paylar `tests` ≈ 500 s ve `environment` ≈ 155 s (jsdom kurulumu); `import`
> ≈ 132 s. Kapsam dışı devirler (rapor 63 §5): test paketi `isolate: true`'ya örtük bağımlı (izolasyon kırılganlığı);
> CI'da 12 dk'nın kaynağı 2 çekirdek + jsdom — hızlanma ancak jsdom'suz saf birim testlerinin `environment: 'node'`
> ile ayrılmasıyla (ayrı görev) ya da shard'la (§12.3 kuralı) mümkün. Not: Bash aracı 600 s'de zaman aşımına uğradı,
> Sonnet süreci log'dan bekledi, yeni koşu başlatmadı (Opus bağımsız ölçümle doğruladı).

**Dosyalar (Opus böler; Sonnet-A token bekçisi + `tokens-section.tsx` export, Sonnet-B vitest ölçümü + `documents.test`):**
- `apps/web/src/routes/dev/showcase/tokens-section.tsx` — 10 `TokenEntry[]` dizisi `export const` (davranış yok;
  `RADIUS_TOKENS` dokunulmaz); CSS'te olup showcase'te olmayan `--color-*` token'ları uygun diziye eklenir (hex CSS'ten;
  Sonnet eksik listesini raporda verir).
- `apps/web/tests/token-showcase-paritesi.test.ts` (YENİ) — `app.css` okunur; `@theme { … }` bloğu → harita A, `.dark { … }`
  bloğu → harita B (`--color-<ad>: <deger>`; `#rgb` → `#rrggbb` genişletme; `oklch`/`var()` değerli token'lar dışlanır ve
  sayıları raporlanır). Assert'ler: (1) `DARK_OVERRIDE_TOKENS` hariç 9 dizinin her girdisi harita A'da var ve hex eşit;
  (2) `DARK_OVERRIDE_TOKENS` girdileri harita B'de var ve eşit; (3) harita A'daki her hex değerli `--color-*` 9 dizide var;
  (4) toplam girdi ≥ 30.
- `apps/web/vite.config.ts` — YALNIZ ölçüm eşiği geçilirse `test.pool`/`isolate` + yorum (tarih, tablo özeti); aksi hâlde
  DOKUNULMAZ.
- `apps/web/tests/routes/documents.test.tsx` — iki test `{ timeout: 20_000 }` + G47 gerekçe yorumu (spec §5.3).

**Sözleşmeler:** ölçüm protokolü spec §5.2 (her ayar 3 koşu, `--maxWorkers=2`, sessiz ortam — Sonnet-B koşarken Sonnet-A
vitest KOŞMAZ: Opus ölçümü ayrı aşamada sıralar ya da Sonnet-A'nın hedefli testini ölçüm bitince koşturur).

**Kabul ölçütleri (Opus koşar):**
1. `npx vitest run tests/token-showcase-paritesi.test.ts tests/design-guard.test.ts tests/routes/documents.test.tsx` yeşil;
   `npx tsc --noEmit` 0.
2. Mutasyon kanıtı: `tokens-section.tsx`'te bir hex'in son basamağı değiştirilince (1) kırmızı; `app.css`'te bir `--color-*`
   satırı geçici silinince (1) kırmızı (showcase girdisi CSS'te yok).
3. Ölçüm tablosu raporda: 3 ayar × 3 koşu `Duration` + dosya/test sayısı + kırmızı var/yok; karar satırı (eşik ≥ %20 ve
   3/3 yeşil). Opus en iyi ayarı 1 kez yeniden koşar, sapma ≤ %15.
4. `vite.config.ts` değiştiyse: yorumda tablo özeti; değişmediyse raporda "eşik geçilmedi" gerekçesi.
5. `documents.test.tsx` iki testte `timeout: 20_000`; global `testTimeout: 10_000` aynen.
6. `git diff --name-only` ⊆ 4 dosya.

**Yasaklar:** showcase'e yeni bileşen; token değeri değiştirme (`app.css` yalnız okunur); `testTimeout` global değişikliği;
shard/çoklu job.

---

## Dalga F — Davranışsız refactor'lar (1 koşu · `G62-F`)

> **KAPANDI 2026-09-15 — koşu `wf_520ff9ad-f21` (5 ajan, ≈ 0,83 M token, 39 dk, kabul tur 0).** `useImlecliListe`
> (4 tüketici; sıfırlama render-içi "önceki imza" kalıbı — anahtar + `dataUpdatedAt`, mevcut `useEffect` tetikleyicileriyle
> birebir; yarış koruması `useRef` imza; `onHata` isteğe bağlı — toast ekranda kalır); hook testi 6; `use-locations` mock'u
> **39** dosyada `importOriginal` kalıbına (40. dosya hook'un kendi testi, mock'suz); bekçi `use-locations-mock-bekcisi`;
> `admin-org-detail` `.md:hidden` → `getByRole('list')`. Nötrlük: 4 tüketici testi diff'te yok, yeşil. Düşük (Opus):
> `dahaFazla` arayüzde `() => void`, uygulama `async` (tip dürüstlüğü — rapor 63 notu); betiğin "atanmamış dosya" bulguları
> glob girdisinden kaynaklanan yanlış pozitifti (Opus dosya listesiyle eşledi). Fable kapısı: tsc 0 · lint 0/0 · build ·
> bundle 246,47/260 · vitest 281 dosya / 5271 PASS.

**Dosyalar (Opus böler; Sonnet-A hook + 4 tüketici + hook testi, Sonnet-B 40 mock dosyası + bekçi + `.md:hidden`):**
- `apps/web/src/features/platform-admin/use-imlecli-liste.ts` (YENİ) — spec §6.1 arayüzü birebir.
- `apps/web/src/routes/admin/organizations/index.tsx`, `routes/admin/requests.tsx`, `routes/admin/announcements.tsx`,
  `features/platform-admin/components/audit-listesi.tsx` — yalnız kablolama (ilk sayfa sorgusu + `ekSatirlar` durumu +
  "Daha fazla" mantığı hook'a; JSX/metin/filtre/URL mantığı aynen).
- `apps/web/tests/features/use-imlecli-liste.test.tsx` (YENİ) — ≥ 6 test (spec §6.1).
- 40 test dosyası (Faz 0 dağılımı) — `vi.mock` fabrikası `async (io) => ({ ...(await io<typeof import('…')>()), useLocations:
  vi.fn() })`; başka satır değişmez.
- `apps/web/tests/shared/use-locations-mock-bekcisi.test.ts` (YENİ) — `tests/**/*.test.ts(x)` taranır; çıplak fabrika
  (`use-locations['"]\s*,\s*\(\)\s*=>`) = 0; `use-locations` mock'u olan dosya sayısı ≥ 40.
- `apps/web/tests/routes/admin-org-detail.test.tsx` — `:491` ve `:1185` `document.querySelector('.md\\:hidden')` →
  `screen.getByRole('list', { name: … })`; iddialar aynen.

**Sözleşmeler:** 4 tüketicinin mevcut testleri (`tests/routes/admin-organizations.test.tsx`, `admin-requests.test.tsx`,
`admin-announcements.test.tsx`, `admin-audit.test.tsx`, `tests/features/audit-listesi.test.tsx` varsa) DEĞİŞMEZ ve yeşil =
nötrlük kanıtı. RPC çağrı argümanları (`imlec_*`) aynı.

**Kabul ölçütleri (Opus koşar):**
1. `npx tsc --noEmit` 0; 4 tüketici testi + hook testi + bekçi + `admin-org-detail` yeşil; `npx vitest run tests/routes`
   (40 dosyanın çoğu) yeşil.
2. `grep -rc "isPlaceholderData" apps/web/src/routes/admin apps/web/src/features/platform-admin/components/audit-listesi.tsx`
   toplam 0 (sigorta hook'a taşındı) ve `use-imlecli-liste.ts`'de ≥ 1; `grep -c "ekSatirlar" organizations/index.tsx` = 0.
3. Bekçi mutasyon kanıtı: bir dosyada fabrika çıplak hâle getirilince kırmızı.
4. `git diff --name-only` ⊆ liste (hook + 4 tüketici + hook testi + 40 mock + bekçi + admin-org-detail); tüketici test
   dosyaları diff'te YOK.
5. Davranış: "Daha fazla" düğmesi `isPlaceholderData` iken disabled (hook testi + mevcut rota testleri).

**Yasaklar:** `useExcelAktar`; RPC/api dosyaları; tüketici testlerini değiştirme; JSX/metin değişikliği; `useImlecliListe`'yi
okul tarafı listelere yayma.

---

## Dalga G — Doküman kapanışı (Fable)

`docs/audit/63-test-ci-sertlestirme.md` · `teknik-mimari.md` §12.2a (e2e `workflow_run`), §12.3 (kural revizyonu), §9
(token paritesi bekçisi), §10 (`useImlecliListe`, ortak hata katmanı, toast tekilleştirme, exhaustive-deps kuralı), §19 satırı ·
yol haritası Faz 7 KAPANDI + Faz 8 notu (`roster`) · hafıza · tam vitest (sessiz) + tam pgTAP + lint + build + bundle + deno.
🔒 Push kararı kullanıcıda; push → `ci` → `saas-e2e` 9/9 = 7.1 canlı kanıtı, rapora işlenir.

---

## Faz 9 — Doğrulama ve kapanış (her dalga sonunda Fable)

`tsc` · `npm run lint` · `npm run build` · hedefli vitest (+ kapanışta tam paket) · `check:bundle` (≤ 260 KB; D/F kod
ekler, tahmini +1 KB) · pgTAP tamamı (B sonrası ve kapanışta) · `deno check` (A sonrası, yerel `npx -y deno@2`) · anti-pattern
grep'leri · commit (dalga başına 1 kod + 1 docs) · rapor 63 + §19 + hafıza.
