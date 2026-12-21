# G64 — Öğrenci toplu içe aktarma (Excel) · Uygulama Planı

> **Ajan dağıtımı:** her dalga `fable-opus-sonnet` iş akışıyla koşar (Opus böler → Sonnet-A ‖ Sonnet-B → Opus denetler,
> en fazla 2 düzeltme turu → `yukseltildi`). Fable kod yazmaz; kapı (tsc/lint/build/bundle/hedefli vitest/pgTAP/deno check)
> + commit Fable'ındır. SDD skill'inin kendi ajan dağıtımı KULLANILMAZ. Dalga D'nin görsel turu ve Dalga E (belgeler) Fable'ındır.

**Hedef:** Kurucu/Yönetici'nin indirdiği Excel şablonunu doldurup `/children/import` sihirbazından yüklemesiyle en çok 500
öğrencinin (1-2 velisiyle) tek transaction'da, önizleme + sunucu deneme çağrısı sonrası kaydedilmesi; zaten kayıtlı satırlar
atlanır, davet gönderilmez.

**Mimari:** Yeni `import_children(jsonb)` RPC'si mevcut `upsert_child_with_guardians(jsonb)`'ı içeriden çağırır (`dry_run`
ile deneme/yazma tek kod yolu); `manage-child` EF'ine `import` eylemi (yazmada `Idempotency-Key` + oran sınırı); istemcide
`features/children/import/` modülü (şablon üretimi, xlsx ayrıştırma, doğrulama, 3 adımlı sihirbaz) ve `@shared/children-import`
şeması. exceljs yalnız dinamik import; dosya sunucuya gitmez.

**Teknoloji:** PL/pgSQL DEFINER RPC + pgTAP · Deno EF (`_shared/idempotency.ts`, `_shared/rate-limit.ts`) · React 19 +
TanStack Query 5 + zod 4 · exceljs 4.4 (okuma `workbook.xlsx.load`) · `components/ui` (AdimPatikasi, FileTrigger, Badge,
UyariKutusu, EmptyState, UnauthorizedState) · Vitest 4 · Playwright.

**Spec:** `docs/superpowers/specs/2026-09-16-g64-ogrenci-toplu-ice-aktarma-design.md` (K1-K4, F1-F6; §1-§10).

## Küresel kısıtlar (her görev kartına dahil)

- CLAUDE.md: Fable kod yazmaz; Sonnet `npm run build` koşmaz, commit atmaz, atanmamış dosyaya dokunmaz; UI metni yalnız
  `messages.ts` sözlükleri (gömülü Türkçe literal YOK — `CHILDREN_METIN.iceAktar.*`); ham hex/`dark:`/`w-[…px]`/ham
  `<button>`/`<input>` yok; Badge TAM 5 tone (yeni tone YOK); yeni npm bağımlılığı YOK (exceljs zaten var); `NOT IN (select`
  yok; `service_role` istemcide yok; `.env`/anahtarlara dokunulmaz; kişisel veri `localStorage`'a yazılmaz (F3).
- Supabase CLI pinli `npx -y supabase@2.116.0`; migration damgası **`20260917100000`** (dizindeki en büyük `20260916100000`'den
  büyük); baş yorumda geri alma SQL'i; fonksiyon migration'ı üçlü `revoke` yazar (G40, `95_g40_grant_paritesi.sql` ölçer).
- pgTAP: dosya `112_g64_import_children.sql`; `plan(N)` gerçek assert sayısı; her assert `-- N` yorumu; `has_index` yasak; K4
  sahte-yeşil kuralı (her negatifin aynı dosyada pozitif eşi); `throws_ok` 4-argümanlı `(sql, 'P0001', 'mesaj', 'açıklama')`
  (104a:64 kalıbı); rol geçişi `set local role authenticated` + `set_config('request.jwt.claims', …, true)` + `reset role`.
- Deno yerelde YOK: `npx -y deno@2 check supabase/functions/manage-child/index.ts` (kurulumsuz, 2.9.6). EF kaynak-tarama
  bekçileri (`ef-cors-guard`, `sentry-ctx-guard`) EF'i import ETMEZ; `corsUygula` kalıbı korunur.
- Her dalga temiz ağaçta başlar; Opus sahipliği `git diff --stat -- <kendi dosyaları>` ile ölçer. Kabul ölçütü değişirse
  kullanıcı onayı yeniden. Opus düşük bulguları bir sonraki dalgaya taşınır. Kanıtsız beyan bulgudur: her ölçülebilir iddia
  komut + çıktı özeti taşır; Opus `tsc --noEmit` ve ilgili testleri kendisi koşar.
- Grep ölçütleri DAR dizin/dosya verir; yorum satırındaki literal sayılır — ölçütlerde "yorum hariç" belirtilir ya da
  `import.meta.glob ?raw` bekçisi kullanılır.
- Türkçe metin küçültme `toLocaleLowerCase('tr')` (announcements/messages.ts:274 emsali); `turkce-yerel-guard` çok-karakterli
  `toUpperCase()` ve `Intl…('en-…')` gösterimini yasaklar.
- Denetim kataloğu genişlemesi **Dalga A içinde 4 yer birlikte** (`audit-actions.ts` + `etiketler.ts` + teknik-mimari §7.2c
  Katalog satırı + parite testi otomatik) — aksi hâlde `tests/shared/audit-actions.test.ts` migration literalini bulup kırmızı
  döner (A sonrası ara durum yeşil kalmalı).

---

## Faz 0 — Keşif çapaları (Fable 2026-09-16; alt ajan YOK)

Spec §0 tablosu bağlayıcıdır. Ek çapalar:

| Alan | Bulgu |
|---|---|
| Varsayılan kampüs | `create_default_location` trigger'ı her yeni org'a `locations('Merkez')` ekler (`20260812100000:60-69`) → pgTAP'ta tek kampüs = fikstürsüz; iki kampüs için ikinci `insert into locations (id, organization_id, name)` (45_locations.sql:60 kalıbı) |
| `current_location_ids(p_org)` | owner → org'un TÜM lokasyonları; admin/teacher/accounting → `user_locations` satırları (`20260811100000:165-183`); `user_locations(organization_id, user_id → profiles, location_id)` |
| `children.location_id` | NOT NULL; BEFORE INSERT `set_location_id_default`: `class_id → classes.location_id`, yoksa tek aktif lokasyon, yoksa NULL → 23502 (`20260812100000:104-146`); `classes.location_id` de aynı trigger'la dolar |
| İç RPC sözleşmesi | `upsert_child_with_guardians(jsonb)` anahtarları: `organization_id`, `child{first_name,last_name,birth_date,gender,class_id,status,photo_consent}` (`special_education` GÖNDERİLMEZ — K-G45-13), `guardians[{full_name,phone,email,relation,is_primary,can_pickup,is_emergency_contact,is_legal_representative,receives_notifications}]`; istisnalar `yetkisiz/gecersiz_girdi/abonelik_yok/cocuk_limiti/riza_yok/gecersiz_durum` |
| `min(uuid)` | PostgreSQL'de `min/max(uuid)` toplamı YOK → `(array_agg(id))[1]` kullanılır |
| audit `entity_type` | varlık adı (`'child'`, `'consent'`, `'platform_announcement'`); özet kaydı `'organization'` + `entity_id = org` (plan kararı, §7.2c notu Dalga E) |
| pgTAP fikstür kalıpları | `104_g57_sql_borc_a.sql:20-40` (users/org/members/subscriptions/guardians/children/child_guardians), `09_children.sql:47-56` (classes + `generate_series` dolgu), UUID öneki dosyaya özel |
| EF kalıpları | `manage-child/index.ts:41-60` `ERROR_STATUS` + `errorResponse`; `manage-lottery/index.ts:71` Allow-Headers `idempotency-key`, `:108-110` `serviceClient()`, `:319` `withIdempotency(svc, key, orgId, fn)`; `ai-assistant/index.ts:104,507-510` `assertRate` + `RateLimitExceededError → 429 hiz_siniri` |
| exceljs testte | `tests/excel.test.tsx:2` `import ExcelJS from 'exceljs'` GERÇEK; `lib/excel` `importOriginal` kısmi mock. Ayrıştırıcı testleri gerçek workbook üretip `xlsx.writeBuffer()` → `new File([buf], 'x.xlsx')` ile besler (jsdom `File.arrayBuffer` Node 20'de var); `URL.createObjectURL` jsdom'da yok → indirme fonksiyonları mock |
| Route test harness | `tests/routes/children-detail.test.tsx:37-60`: `QueryClientProvider` + `createMemoryRouter/RouterProvider` + `vi.mock('../../src/hooks/use-organization')` + `use-locations` `ithalAt` kısmi mock + `children/api` `importOriginal`; liste testi `tests/routes/children-list.test.tsx` |
| Yetki kalıbı | `routes/children/index.tsx:78` `const canCreate = can('child.create')` (`usePermission`), `:192` `UnauthorizedState`; `form.tsx:42,109` aynı |
| Query anahtarları | `childrenKeys` (`api.ts:31-44`) — kök factory YOK; öneki `['org', orgId, 'children']`. Dalga B `childrenKeys.all(orgId)` ekler |
| Showcase | `routes/dev/showcase.tsx` `SECTIONS` dizisi (`:58-81`) + `ShowcaseSection({id,title,children})`; bölüm dosyaları `routes/dev/showcase/<ad>-section.tsx` default export |
| UI props | `AdimPatikasi({ adimlar: AdimTanimi[], ariaLabel })`, `AdimTanimi{id,etiket,durum:'tamam'\|'sirada'\|'bekliyor'}`; `FileTrigger({ accept, onFileSelect, …ButtonProps })`; `Button{ variant, size, loading, asChild }`; `PageHeader({ title, description?, actions? })`; `Badge{ tone }` 5 tone; `UyariKutusu({ tone, baslik, children })`; `EmptyState({ title, description?, action?, icon? })`; `UnauthorizedState({ title, description })`; `KaydedilmemisUyari({ kirli })` (`features/settings/components/kaydedilmemis-uyari.tsx`); `PageContainer` |
| Hata yardımcıları | `features/shared/edge-error.ts` `edgeErrorCode(error)`; `features/children/messages.ts:396` `CHILDREN_HATA_MESAJLARI` + `:435` `mapChildError` (`ortakHataMetni` önce) |
| e2e | `e2e/helpers/kurulum.ts` `yeniOkulKur()` → `{email,password,accessToken,organizationId,className:'Kelebekler',…}` (Merkez tek kampüs); `helpers/giris.ts` `uiGirisYap(page,email,password)`; baseURL `http://localhost:4173` (vite preview); Playwright indirme `page.waitForEvent('download')` |
| Perf | `supabase/perf/g59_uyum_olcum.sql` kalıbı: `\timing on` + `begin…rollback`, tohum org `90000000-9999-0000-0000-000000000000`, owner `90000000-0000-0000-0000-000000000001`, sınıflar `…0101/…0102`; koşum `Get-Content … -Raw \| docker exec -i supabase_db_anaokulu psql -U postgres -d postgres -v ON_ERROR_STOP=1` |
| Türkçe arama | `@shared/turkish-search` `turkishSearchVariants(term)`; etiket eşlemesinde ayrı, daha dar `etiketAnahtari()` (aşağıda) |

### Anti-pattern bekçileri (uydurma yok)
- İç RPC yeniden yazılmaz, kopyalanmaz; `import_children` yalnız `perform public.upsert_child_with_guardians(...)` çağırır.
- `dry_run=true` yolunda `insert/update/delete` YOK (pgTAP #4-#6 sayaçlarla kilitler).
- Özet denetim kaydının `diff`'inde ad/soyad/telefon YOK (yalnız sayılar).
- Şablon başlıkları, değer etiketleri ve tüm ekran metinleri `CHILDREN_METIN.iceAktar` altında; `sablon.ts`/`ayristir.ts`
  metin literal'i taşımaz.
- `exceljs` yalnız `await import('exceljs')` (statik import YASAK — `lib/excel.ts:3-5` gerekçesi); `routes/children/import.tsx`
  lazy chunk.
- Sihirbaz oto-taslak yazmaz (`taslak*` yardımcıları KULLANILMAZ).

---

## Dalga A — SQL: `import_children` + pgTAP 112 + perf + denetim kataloğu (1 koşu · `G64-A`)

> **KAPANDI 2026-09-16 — koşu `wf_21111d18-4d9` (4 ajan, ≈ 0,50 M token, 18,7 dk, kabul tur 0).** Fable kapısı: `db reset` temiz ·
> pgTAP **117 / 5634 PASS** (+1 dosya, +31 assert) · hedefli vitest 2 dosya / 6 test · `tsc` temiz · lint temiz · `git diff --stat` tam 6 dosya.
> Perf (A4, tohum org tek kampüs): dry_run 83,7 / 81,7 / 86,5 ms · yazma 355 ms, `eklenen` 500. Mutasyon kanıtı bağımsız üretildi (#16/#17/#18/#21
> kırmızı). Commit `feat(g64)` aşağıda. **Opus düşük bulguları (4) → Dalga B'ye taşındı (kullanıcı kuralı 2026-09-14):** (a) pgTAP fikstür
> sapması `user_locations … on conflict (user_id, location_id) do nothing` — `assign_default_location()` trigger'ı (`20260811100000:239-270`)
> admin'i tek aktif lokasyona zaten atıyor (plan çapası eksikti; bu notla kapandı); (b) grep ölçütleri "yorum hariç" yazılmadı (`not in (select`
> ve `has_index` yorumda geçtiği için grep 1 döndü; kod temiz) — ders, Dalga E; (c) payload-içi mükerrer kontrolü (e) doğum tarihini HAM METİN
> karşılaştırıyor (`'2022-05-06'` ≠ `'2022-5-6'` → iki mükerrer yazılabilir) → **B5**; (d) veli uyarısında iki veli de eşleşirse yalnız SON
> velinin adı dönüyor → **B5**.

**Dosyalar (Opus böler; öneri Sonnet-A = migration + pgTAP (aynı elden, TDD), Sonnet-B = katalog 3 dosya + perf betiği):**
- `supabase/migrations/20260917100000_g64_import_children.sql` — YENİ.
- `supabase/tests/database/112_g64_import_children.sql` — YENİ.
- `supabase/perf/g64_import_olcum.sql` — YENİ.
- `packages/shared/src/audit-actions.ts` — `'child.imported'` eklenir (`'child.transferred'` satırından sonra, yorumlu).
- `apps/web/src/features/audit/etiketler.ts` — `'child.imported': 'Öğrenciler Excel'den içe aktarıldı'`.
- `teknik-mimari.md` — YALNIZ §7.2c "Katalog:" listesine `child.imported` (`child.transferred ·` sonrasına); başka satır YOK
  (§7.2c açıklama notu, §11.1, §19 Dalga E'de Fable).

**Arayüz (RPC sözleşmesi — Opus ÖNCEDEN görev kartlarına yazar, iki Sonnet de buna yazar/test eder):**
```
public.import_children(p jsonb) returns jsonb   -- security definer, search_path=public
p = { organization_id: uuid, dry_run: boolean (varsayılan true),
      rows: [ { index: int, child: { first_name, last_name, birth_date 'YYYY-MM-DD', gender 'female'|'male'|'unspecified'|null,
                                     class_ref: text|null },
                guardians: [ { full_name, phone, email|null, relation 'anne'|'baba'|'anneanne'|'babaanne'|'dede'|'diger',
                               is_primary bool, is_legal_representative bool } ] } ] }
dry_run=true  → { dry_run:true, yeni, atlanan, hatali, kota:{limit,aktif,kalan}, cok_kampuslu,
                  satirlar:[{index, durum:'yeni'|'zaten_kayitli'|'hata', kod?, class_id?, uyari?:'veli_adi_farkli', mevcut_veli_adi?}] }
dry_run=false → { dry_run:false, eklenen, atlanan }
raise: yetkisiz | gecersiz_girdi | abonelik_yok | cocuk_limiti  (+ iç RPC'nin kendi istisnaları geçer)
kod: sinif_bulunamadi | sinif_belirsiz | kampus_gerekli | gecersiz_girdi
```

### A1 — Migration `20260917100000_g64_import_children.sql`

- [ ] **Adım 1:** Dosyayı aşağıdaki içerikle yaz (yorumlar dahil; rollback başta).

```sql
-- G64 Dalga A — öğrenci toplu içe aktarma: public.import_children(jsonb).
-- Spec: docs/superpowers/specs/2026-09-16-g64-ogrenci-toplu-ice-aktarma-design.md §3.
-- Geri alma (rollback):
--   drop function if exists public.import_children(jsonb);
--
-- Tek transaction'lı toplu yazma (K3 hepsi-ya-hiç). `dry_run=true` HİÇBİR ŞEY
-- yazmaz (önizleme); `dry_run=false` 'yeni' satırları mevcut
-- public.upsert_child_with_guardians(jsonb) ile İÇERİDEN yazar — çocuk/veli/
-- kardeş tekilleştirme/kota advisory lock/child.created denetim kaydı o
-- fonksiyonda yaşar, BURADA YENİDEN YAZILMAZ — ve TEK özet 'child.imported'
-- kaydı bırakır (diff yalnız sayılar: veri minimizasyonu). Herhangi bir raise
-- tümünü geri alır. Kapı sırası: yetki → şekil/tavan → satır çözümleri → kota.
-- Fail-closed: coalesce(current_role) (Aşama 7 dersi); `not in (select` YOK;
-- erişilemeyen kampüsün sınıfı "yok" sayılır (sızdırmaz). Sınıf adı okul
-- içinde tekil DEĞİL: 'Ad' tek eşleşme ister, 'Ad [2026-2027]' biçimi dönem
-- ayırır. PostgreSQL'de min(uuid) YOK → (array_agg(id))[1].

create or replace function public.import_children(p jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org uuid := nullif(p->>'organization_id', '')::uuid;
  v_dry boolean := coalesce((p->>'dry_run')::boolean, true);
  v_rows jsonb := p->'rows';
  v_n int;
  v_row jsonb;
  v_idx int;
  v_first text; v_last text; v_birth_text text; v_birth date; v_gender text; v_class_ref text;
  v_ref_name text; v_ref_year text; v_ref_match text[];
  v_class_id uuid; v_class_count int;
  v_guardians jsonb; v_g jsonb;
  v_g_count int; v_primary_count int; v_legal_count int;
  v_phone_norm text; v_gname text;
  v_durum text; v_kod text; v_uyari text; v_mevcut_ad text;
  v_cok_kampuslu boolean;
  v_sonuc jsonb[] := '{}';
  v_durumlar text[] := '{}';
  v_class_ids uuid[] := '{}';
  v_yeni int := 0; v_atlanan int := 0; v_hatali int := 0; v_eklenen int := 0;
  v_limit int; v_aktif int; v_kalan int;
begin
  if v_org is null then raise exception 'gecersiz_girdi'; end if;
  if not public.role_can(coalesce(public.current_role(v_org), ''), 'child.create') then
    raise exception 'yetkisiz';
  end if;
  if v_rows is null or jsonb_typeof(v_rows) <> 'array' then raise exception 'gecersiz_girdi'; end if;
  v_n := jsonb_array_length(v_rows);
  if v_n < 1 or v_n > 500 then raise exception 'gecersiz_girdi'; end if;

  select count(*) > 1 into v_cok_kampuslu
  from locations where organization_id = v_org and is_active;

  -- ── Satır çözümleri (yazma YOK) ─────────────────────────────────────
  for v_row, v_idx in select value, ordinality from jsonb_array_elements(v_rows) with ordinality loop
    v_durum := 'yeni'; v_kod := null; v_uyari := null; v_mevcut_ad := null; v_class_id := null; v_birth := null;
    if coalesce(jsonb_typeof(v_row->'child'), '') <> 'object' or coalesce(jsonb_typeof(v_row->'guardians'), '') <> 'array' then
      raise exception 'gecersiz_girdi';   -- coalesce: anahtar yoksa jsonb_typeof NULL döner, NULL <> … NULL'a çöker (fail-closed)
    end if;
    v_first := trim(coalesce(v_row->'child'->>'first_name', ''));
    v_last := trim(coalesce(v_row->'child'->>'last_name', ''));
    v_birth_text := nullif(trim(coalesce(v_row->'child'->>'birth_date', '')), '');
    v_gender := nullif(trim(coalesce(v_row->'child'->>'gender', '')), '');
    v_class_ref := nullif(regexp_replace(trim(coalesce(v_row->'child'->>'class_ref', '')), '\s+', ' ', 'g'), '');
    v_guardians := v_row->'guardians';

    -- (a) alan biçimleri — iç RPC kapılarının erken aynası; tarih 22007/22008 sızdırmaz (G21 üslubu)
    if v_birth_text is not null then
      begin
        v_birth := v_birth_text::date;
      exception when invalid_datetime_format or datetime_field_overflow or invalid_text_representation then
        v_birth := null;
      end;
    end if;
    select count(*),
           count(*) filter (where coalesce((g->>'is_primary')::boolean, false)),
           count(*) filter (where coalesce((g->>'is_legal_representative')::boolean, false))
      into v_g_count, v_primary_count, v_legal_count
      from jsonb_array_elements(v_guardians) as g;
    if length(v_first) < 2 or length(v_last) < 2 or v_birth is null or v_birth > current_date
       or (v_gender is not null and v_gender not in ('female', 'male', 'unspecified'))
       or v_g_count < 1 or v_g_count > 2 or v_primary_count <> 1 or v_legal_count < 1
       or exists (
         select 1 from jsonb_array_elements(v_guardians) as g
         where length(trim(coalesce(g->>'full_name', ''))) < 3
            or length(regexp_replace(coalesce(g->>'phone', ''), '\D', '', 'g')) < 10
            or coalesce(g->>'relation', '') not in ('anne', 'baba', 'anneanne', 'babaanne', 'dede', 'diger'))
       or (v_g_count = 2 and regexp_replace(coalesce(v_guardians->0->>'phone', ''), '\D', '', 'g')
                           = regexp_replace(coalesce(v_guardians->1->>'phone', ''), '\D', '', 'g'))
    then
      v_durum := 'hata'; v_kod := 'gecersiz_girdi';
    end if;

    -- (b) sınıf çözümü: 'Ad' ya da 'Ad [yıl]'; erişilebilir kampüs (current_location_ids) — aksi "yok"
    if v_durum <> 'hata' and v_class_ref is not null then
      v_ref_match := regexp_match(v_class_ref, '^(.+) \[([^\]]+)\]$');
      if v_ref_match is null then
        v_ref_name := lower(v_class_ref); v_ref_year := null;
      else
        v_ref_name := lower(v_ref_match[1]); v_ref_year := v_ref_match[2];
      end if;
      select count(*), (array_agg(c.id))[1] into v_class_count, v_class_id
      from classes c
      where c.organization_id = v_org and c.deleted_at is null
        and lower(regexp_replace(trim(c.name), '\s+', ' ', 'g')) = v_ref_name
        and (v_ref_year is null or c.academic_year = v_ref_year)
        and c.location_id in (select public.current_location_ids(v_org));
      if v_class_count = 0 then
        v_durum := 'hata'; v_kod := 'sinif_bulunamadi'; v_class_id := null;
      elsif v_class_count > 1 then
        v_durum := 'hata'; v_kod := 'sinif_belirsiz'; v_class_id := null;
      end if;
    end if;

    -- (c) çok kampüslü okulda sınıfsız satır: kampüs sınıftan türer (children.location_id NOT NULL)
    if v_durum <> 'hata' and v_class_id is null and v_cok_kampuslu then
      v_durum := 'hata'; v_kod := 'kampus_gerekli';
    end if;

    -- (d) zaten kayıtlı (K2): ad + soyad + doğum tarihi, harf duyarsız, silinmemiş
    if v_durum <> 'hata' and exists (
      select 1 from children c
      where c.organization_id = v_org and c.deleted_at is null
        and lower(trim(c.first_name)) = lower(v_first)
        and lower(trim(c.last_name)) = lower(v_last)
        and c.birth_date = v_birth)
    then
      v_durum := 'zaten_kayitli';
    end if;

    -- (e) payload içi mükerrer (istemci engeller; ikinci savunma)
    if v_durum <> 'hata' and (
      select count(*) from jsonb_array_elements(v_rows) as r
      where lower(trim(coalesce(r->'child'->>'first_name', ''))) = lower(v_first)
        and lower(trim(coalesce(r->'child'->>'last_name', ''))) = lower(v_last)
        and nullif(trim(coalesce(r->'child'->>'birth_date', '')), '') = v_birth_text) > 1
    then
      v_durum := 'hata'; v_kod := 'gecersiz_girdi';
    end if;

    -- (f) veli uyarısı: aynı normalize telefon, farklı ad → mevcut kayıt kullanılacak (kardeş tekilleştirme)
    if v_durum <> 'hata' then
      for v_g in select * from jsonb_array_elements(v_guardians) loop
        v_phone_norm := regexp_replace(coalesce(v_g->>'phone', ''), '\D', '', 'g');
        v_gname := null;
        select full_name into v_gname from guardians
        where organization_id = v_org and deleted_at is null
          and regexp_replace(phone, '\D', '', 'g') = v_phone_norm
        limit 1;
        if v_gname is not null and lower(trim(v_gname)) <> lower(trim(coalesce(v_g->>'full_name', ''))) then
          v_uyari := 'veli_adi_farkli'; v_mevcut_ad := v_gname;
        end if;
      end loop;
    end if;

    if v_durum = 'yeni' then v_yeni := v_yeni + 1;
    elsif v_durum = 'zaten_kayitli' then v_atlanan := v_atlanan + 1;
    else v_hatali := v_hatali + 1;
    end if;
    v_durumlar := v_durumlar || v_durum;
    v_class_ids := v_class_ids || v_class_id;   -- NULL öğe de eklenir; dizi uzunluğu = satır sayısı
    v_sonuc := v_sonuc || jsonb_strip_nulls(jsonb_build_object(
      'index', case when (v_row->>'index') ~ '^[0-9]+$' then (v_row->>'index')::int else v_idx end,
      'durum', v_durum, 'kod', v_kod, 'class_id', v_class_id,
      'uyari', v_uyari, 'mevcut_veli_adi', v_mevcut_ad));
  end loop;

  -- ── Kota (FOUND ile fail-closed; iç RPC'nin kalıbı) ────────────────
  select pl.max_children into v_limit
  from subscriptions s join plans pl on pl.code = s.plan_code
  where s.organization_id = v_org and s.status in ('active', 'trialing')
  limit 1;
  if not found then raise exception 'abonelik_yok'; end if;
  select count(*) into v_aktif from children
  where organization_id = v_org and deleted_at is null and status = 'active';
  v_kalan := case when v_limit is null then null else greatest(v_limit - v_aktif, 0) end;

  if v_dry then
    return jsonb_build_object(
      'dry_run', true, 'yeni', v_yeni, 'atlanan', v_atlanan, 'hatali', v_hatali,
      'kota', jsonb_build_object('limit', v_limit, 'aktif', v_aktif, 'kalan', v_kalan),
      'cok_kampuslu', v_cok_kampuslu, 'satirlar', to_jsonb(v_sonuc));
  end if;

  -- ── Yazma (hepsi ya hiç) ───────────────────────────────────────────
  if v_hatali > 0 or v_yeni = 0 then raise exception 'gecersiz_girdi'; end if;
  if v_kalan is not null and v_yeni > v_kalan then raise exception 'cocuk_limiti'; end if;

  for v_row, v_idx in select value, ordinality from jsonb_array_elements(v_rows) with ordinality loop
    if v_durumlar[v_idx] <> 'yeni' then continue; end if;
    perform public.upsert_child_with_guardians(jsonb_build_object(
      'organization_id', v_org,
      'child', jsonb_build_object(
        'first_name', trim(v_row->'child'->>'first_name'),
        'last_name', trim(v_row->'child'->>'last_name'),
        'birth_date', trim(v_row->'child'->>'birth_date'),
        'gender', nullif(trim(coalesce(v_row->'child'->>'gender', '')), ''),
        'class_id', v_class_ids[v_idx],
        'status', 'active',
        'photo_consent', false),
      'guardians', (
        select jsonb_agg(jsonb_build_object(
          'full_name', trim(g->>'full_name'),
          'phone', trim(g->>'phone'),
          'email', nullif(trim(coalesce(g->>'email', '')), ''),
          'relation', g->>'relation',
          'is_primary', coalesce((g->>'is_primary')::boolean, false),
          'is_legal_representative', coalesce((g->>'is_legal_representative')::boolean, false),
          'can_pickup', true,
          'is_emergency_contact', false,
          'receives_notifications', true))
        from jsonb_array_elements(v_row->'guardians') as g)));
    v_eklenen := v_eklenen + 1;
  end loop;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (v_org, auth.uid(), 'child.imported', 'organization', v_org,
          jsonb_build_object('eklenen', v_eklenen, 'atlanan', v_atlanan, 'satir', v_n));

  return jsonb_build_object('dry_run', false, 'eklenen', v_eklenen, 'atlanan', v_atlanan);
end;
$$;

-- G40 üçlü revoke + grant (teknik-mimari §4.6; 95_g40_grant_paritesi.sql ölçer).
revoke execute on function public.import_children(jsonb) from public;
revoke execute on function public.import_children(jsonb) from anon;
revoke execute on function public.import_children(jsonb) from authenticated;
grant  execute on function public.import_children(jsonb) to authenticated, service_role;
```

- [ ] **Adım 2:** `npx -y supabase@2.116.0 db reset` (yerel yığın açık) → migration hatasız uygulanır.

### A2 — pgTAP `112_g64_import_children.sql`

Fikstür (postgres rolü, UUID öneki `1120`): kullanıcılar O (owner org1/org3/org4) `aaaa1120-0000-0000-0000-000000000001`, A2 (admin org1,
yalnız Merkez) `bbbb1120-…0001`, T (teacher org1) `cccc1120-…0001`, O2 (owner org2) `dddd1120-…0001`. Org1 `11200000-0000-0000-0000-000000000001`
pro/active + ikinci lokasyon `11200000-0000-0000-0000-000000000102` 'Sube' (Merkez trigger'dan gelir → ÇOK KAMPÜSLÜ); org2 `…0002` pro/active;
org3 `…0003` trial/trialing + 29 dolgu çocuk (kalan 1, tek kampüs); org4 `…0004` abonelik YOK. Org1 sınıfları: `…0201` 'Papatya' 2026-2027 (Merkez),
`…0202` 'Papatya' 2025-2026 (Merkez), `…0203` 'Lale' 2026-2027 (Merkez), `…0204` 'Menekse' 2026-2027 (Sube). Org1 mevcut çocuk 'Ayse Yilmaz'
2022-03-04 + veli 'Fatma Yilmaz' `+905000001120` (primary+legal). Org2 mevcut çocuk 'Mehmet Kaya' 2021-01-01. `user_locations`: A2 → Merkez.

- [ ] **Adım 1:** Fikstür + geçici yardımcılar:

```sql
-- G64 Dalga A — 112_g64_import_children.sql. Spec §3/§7; plan Dalga A / A2.
-- Kalıp: 104_g57_sql_borc_a.sql (fikstür + JWT rol geçişi), 09_children.sql
-- (classes + generate_series dolgu), 45_locations.sql:60 (locations insert).
-- throws_ok 4-argümanlı (sql, 'P0001', mesaj, açıklama). has_index YOK.
-- Her negatifin pozitif eşi aynı dosyada (K4). UUID öneki '1120'.
begin;
create extension if not exists pgtap with schema extensions;
select plan(31);

reset role;
select set_config('request.jwt.claims', '', true);

insert into auth.users (instance_id, id, aud, role, email) values
  ('00000000-0000-0000-0000-000000000000','aaaa1120-0000-0000-0000-000000000001','authenticated','authenticated','o-112@test.local'),
  ('00000000-0000-0000-0000-000000000000','bbbb1120-0000-0000-0000-000000000001','authenticated','authenticated','a2-112@test.local'),
  ('00000000-0000-0000-0000-000000000000','cccc1120-0000-0000-0000-000000000001','authenticated','authenticated','t-112@test.local'),
  ('00000000-0000-0000-0000-000000000000','dddd1120-0000-0000-0000-000000000001','authenticated','authenticated','o2-112@test.local');

insert into organizations (id, name, slug) values
  ('11200000-0000-0000-0000-000000000001','Okul 112','okul-112-test'),
  ('11200000-0000-0000-0000-000000000002','Okul 112B','okul-112b-test'),
  ('11200000-0000-0000-0000-000000000003','Okul 112C','okul-112c-test'),
  ('11200000-0000-0000-0000-000000000004','Okul 112D','okul-112d-test');

insert into organization_members (organization_id, user_id, role) values
  ('11200000-0000-0000-0000-000000000001','aaaa1120-0000-0000-0000-000000000001','owner'),
  ('11200000-0000-0000-0000-000000000001','bbbb1120-0000-0000-0000-000000000001','admin'),
  ('11200000-0000-0000-0000-000000000001','cccc1120-0000-0000-0000-000000000001','teacher'),
  ('11200000-0000-0000-0000-000000000002','dddd1120-0000-0000-0000-000000000001','owner'),
  ('11200000-0000-0000-0000-000000000003','aaaa1120-0000-0000-0000-000000000001','owner'),
  ('11200000-0000-0000-0000-000000000004','aaaa1120-0000-0000-0000-000000000001','owner');

insert into subscriptions (organization_id, plan_code, status, current_period_end) values
  ('11200000-0000-0000-0000-000000000001','pro','active', now() + interval '30 days'),
  ('11200000-0000-0000-0000-000000000002','pro','active', now() + interval '30 days'),
  ('11200000-0000-0000-0000-000000000003','trial','trialing', now() + interval '14 days');
-- org4: BİLEREK abonelik yok.

-- Org1 ikinci kampüs (Merkez trigger'dan gelir → org1 ÇOK KAMPÜSLÜ); A2 yalnız Merkez'e yetkili.
insert into locations (id, organization_id, name) values
  ('11200000-0000-0000-0000-000000000102','11200000-0000-0000-0000-000000000001','Sube');
insert into user_locations (organization_id, user_id, location_id)
select '11200000-0000-0000-0000-000000000001','bbbb1120-0000-0000-0000-000000000001', id
from locations where organization_id = '11200000-0000-0000-0000-000000000001' and name = 'Merkez';

insert into classes (id, organization_id, name, academic_year, location_id) values
  ('11200000-0000-0000-0000-000000000201','11200000-0000-0000-0000-000000000001','Papatya','2026-2027',
     (select id from locations where organization_id = '11200000-0000-0000-0000-000000000001' and name = 'Merkez')),
  ('11200000-0000-0000-0000-000000000202','11200000-0000-0000-0000-000000000001','Papatya','2025-2026',
     (select id from locations where organization_id = '11200000-0000-0000-0000-000000000001' and name = 'Merkez')),
  ('11200000-0000-0000-0000-000000000203','11200000-0000-0000-0000-000000000001','Lale','2026-2027',
     (select id from locations where organization_id = '11200000-0000-0000-0000-000000000001' and name = 'Merkez')),
  ('11200000-0000-0000-0000-000000000204','11200000-0000-0000-0000-000000000001','Menekse','2026-2027',
     '11200000-0000-0000-0000-000000000102');

insert into guardians (id, organization_id, full_name, phone) values
  ('11200000-0000-0000-0000-000000000301','11200000-0000-0000-0000-000000000001','Fatma Yilmaz','+905000001120');
insert into children (id, organization_id, class_id, first_name, last_name, birth_date) values
  ('11200000-0000-0000-0000-000000000401','11200000-0000-0000-0000-000000000001','11200000-0000-0000-0000-000000000203','Ayse','Yilmaz','2022-03-04'),
  ('11200000-0000-0000-0000-000000000402','11200000-0000-0000-0000-000000000002',null,'Mehmet','Kaya','2021-01-01');
insert into child_guardians (organization_id, child_id, guardian_id, relation, is_primary, is_legal_representative) values
  ('11200000-0000-0000-0000-000000000001','11200000-0000-0000-0000-000000000401','11200000-0000-0000-0000-000000000301','anne', true, true);
-- Org3: trial (30) − 29 aktif = kalan 1.
insert into children (organization_id, first_name, last_name, birth_date, status)
select '11200000-0000-0000-0000-000000000003', 'Dolgu'||i, 'Cocuk', '2022-01-01', 'active' from generate_series(1,29) as i;

-- Geçici yardımcılar (yalnız bu transaction).
create function pg_temp.g64_veli(ad text, tel text, yakinlik text, birincil boolean, yasal boolean) returns jsonb
language sql immutable as $$
  select jsonb_build_object('full_name', ad, 'phone', tel, 'email', null, 'relation', yakinlik,
                            'is_primary', birincil, 'is_legal_representative', yasal) $$;
create function pg_temp.g64_satir(idx int, ad text, soyad text, dogum text, sinif text, veliler jsonb) returns jsonb
language sql immutable as $$
  select jsonb_build_object('index', idx,
           'child', jsonb_build_object('first_name', ad, 'last_name', soyad, 'birth_date', dogum, 'gender', null, 'class_ref', sinif),
           'guardians', veliler) $$;
create function pg_temp.g64_p(org uuid, dry boolean, satirlar jsonb) returns jsonb
language sql immutable as $$
  select jsonb_build_object('organization_id', org, 'dry_run', dry, 'rows', satirlar) $$;
create function pg_temp.g64_jwt(uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true) $$;
-- pg_temp fonksiyonları `authenticated` rolünde de çağrılır; 'permission denied for function g64_*' görülürse
-- burada `grant execute on function pg_temp.g64_veli(text,text,text,boolean,boolean), pg_temp.g64_satir(int,text,text,text,text,jsonb),
-- pg_temp.g64_p(uuid,boolean,jsonb), pg_temp.g64_jwt(uuid) to authenticated;` eklenir (G40 toptan revoke public şemasına özgü, pg_temp'e dokunmaz).
```

- [ ] **Adım 2:** Assert'ler (numaralı; `-- N` yorumu ZORUNLU). Aşağıdaki liste plan(31)'i verir — her madde tam bir assert:

```sql
-- Sık kullanılan satırlar
-- S_LALE: Ali Kaya 2022-05-06, sınıf 'Lale', veli Zeynep Demir +905000001121 (anne, birincil, yasal)
-- S_MEVCUT: Ayse Yilmaz 2022-03-04 (org1'de VAR) → zaten_kayitli
-- S_ORG2: Mehmet Kaya 2021-01-01 sınıf 'Lale' (org2'de var, org1'de YOK) → yeni

-- 1) teacher → yetkisiz (negatif; pozitif eşi #2)
set local role authenticated; select pg_temp.g64_jwt('cccc1120-0000-0000-0000-000000000001');
select throws_ok($$select public.import_children(pg_temp.g64_p('11200000-0000-0000-0000-000000000001', true,
  jsonb_build_array(pg_temp.g64_satir(2,'Ali','Kaya','2022-05-06','Lale',
    jsonb_build_array(pg_temp.g64_veli('Zeynep Demir','+905000001121','anne',true,true))))))$$,
  'P0001', 'yetkisiz', '1: teacher import_children -> yetkisiz'); -- 1
reset role;

-- 2) owner dry_run lives_ok (pozitif temel)
set local role authenticated; select pg_temp.g64_jwt('aaaa1120-0000-0000-0000-000000000001');
select lives_ok($$select public.import_children(pg_temp.g64_p('11200000-0000-0000-0000-000000000001', true,
  jsonb_build_array(pg_temp.g64_satir(2,'Ali','Kaya','2022-05-06','Lale',
    jsonb_build_array(pg_temp.g64_veli('Zeynep Demir','+905000001121','anne',true,true))))))$$,
  '2: owner dry_run -> lives_ok'); -- 2
-- 3) dry_run dönüşü: durum yeni + class_id Lale + kota pro 150
select is((select r->'satirlar'->0->>'durum' || ':' || (r->'satirlar'->0->>'class_id') || ':' || (r->'kota'->>'limit')
  from public.import_children(pg_temp.g64_p('11200000-0000-0000-0000-000000000001', true,
    jsonb_build_array(pg_temp.g64_satir(2,'Ali','Kaya','2022-05-06','Lale',
      jsonb_build_array(pg_temp.g64_veli('Zeynep Demir','+905000001121','anne',true,true)))))) as r),
  'yeni:11200000-0000-0000-0000-000000000203:150', '3: dry_run satir yeni, class_id Lale, limit 150'); -- 3
-- 4-6) dry_run hiçbir şey yazmaz: children / guardians / audit_log sayıları (org1) değişmez
select is((select count(*)::int from children where organization_id = '11200000-0000-0000-0000-000000000001'), 1, '4: dry_run children yazmadi'); -- 4
select is((select count(*)::int from guardians where organization_id = '11200000-0000-0000-0000-000000000001'), 1, '5: dry_run guardians yazmadi'); -- 5
select is((select count(*)::int from audit_log where organization_id = '11200000-0000-0000-0000-000000000001' and action in ('child.created','child.imported')), 0, '6: dry_run audit yazmadi'); -- 6
-- 7) S_MEVCUT → zaten_kayitli (harf duyarsız: 'AYSE','yilmaz')
select is((select r->'satirlar'->0->>'durum' from public.import_children(pg_temp.g64_p('11200000-0000-0000-0000-000000000001', true,
  jsonb_build_array(pg_temp.g64_satir(2,'AYSE','yilmaz','2022-03-04','Lale',
    jsonb_build_array(pg_temp.g64_veli('Fatma Yilmaz','+905000001120','anne',true,true)))))) as r),
  'zaten_kayitli', '7: mevcut cocuk (harf duyarsiz) -> zaten_kayitli'); -- 7
-- 8) 'Papatya' iki dönemde → sinif_belirsiz
select is((select r->'satirlar'->0->>'kod' from public.import_children(pg_temp.g64_p('11200000-0000-0000-0000-000000000001', true,
  jsonb_build_array(pg_temp.g64_satir(2,'Ali','Kaya','2022-05-06','Papatya',
    jsonb_build_array(pg_temp.g64_veli('Zeynep Demir','+905000001121','anne',true,true)))))) as r),
  'sinif_belirsiz', '8: iki donemde ayni ad -> sinif_belirsiz'); -- 8
-- 9) 'papatya [2026-2027]' → yeni + class_id 0201 (harf duyarsız + yıl biçimi)
select is((select r->'satirlar'->0->>'durum' || ':' || (r->'satirlar'->0->>'class_id') from public.import_children(pg_temp.g64_p('11200000-0000-0000-0000-000000000001', true,
  jsonb_build_array(pg_temp.g64_satir(2,'Ali','Kaya','2022-05-06','papatya [2026-2027]',
    jsonb_build_array(pg_temp.g64_veli('Zeynep Demir','+905000001121','anne',true,true)))))) as r),
  'yeni:11200000-0000-0000-0000-000000000201', '9: Ad [yil] bicimi donemi ayirir'); -- 9
-- 10) bilinmeyen sınıf → sinif_bulunamadi
select is((select r->'satirlar'->0->>'kod' from public.import_children(pg_temp.g64_p('11200000-0000-0000-0000-000000000001', true,
  jsonb_build_array(pg_temp.g64_satir(2,'Ali','Kaya','2022-05-06','Yok Sinif',
    jsonb_build_array(pg_temp.g64_veli('Zeynep Demir','+905000001121','anne',true,true)))))) as r),
  'sinif_bulunamadi', '10: bilinmeyen sinif -> sinif_bulunamadi'); -- 10
-- 11) çok kampüslü org1 + sınıfsız → kampus_gerekli
select is((select r->'satirlar'->0->>'kod' from public.import_children(pg_temp.g64_p('11200000-0000-0000-0000-000000000001', true,
  jsonb_build_array(pg_temp.g64_satir(2,'Ali','Kaya','2022-05-06',null,
    jsonb_build_array(pg_temp.g64_veli('Zeynep Demir','+905000001121','anne',true,true)))))) as r),
  'kampus_gerekli', '11: cok kampuslu okulda sinifsiz -> kampus_gerekli'); -- 11
-- 12) S_ORG2 org1'e → yeni (org izolasyonu: başka okulun çocuğu mükerrer sayılmaz)
select is((select r->'satirlar'->0->>'durum' from public.import_children(pg_temp.g64_p('11200000-0000-0000-0000-000000000001', true,
  jsonb_build_array(pg_temp.g64_satir(2,'Mehmet','Kaya','2021-01-01','Lale',
    jsonb_build_array(pg_temp.g64_veli('Zeynep Demir','+905000001121','anne',true,true)))))) as r),
  'yeni', '12: baska okuldaki ayni cocuk -> yeni (izolasyon)'); -- 12
-- 13) veli uyarısı: Fatma'nın telefonu + farklı ad → veli_adi_farkli + mevcut_veli_adi
select is((select (r->'satirlar'->0->>'uyari') || ':' || (r->'satirlar'->0->>'mevcut_veli_adi') from public.import_children(pg_temp.g64_p('11200000-0000-0000-0000-000000000001', true,
  jsonb_build_array(pg_temp.g64_satir(2,'Ali','Kaya','2022-05-06','Lale',
    jsonb_build_array(pg_temp.g64_veli('F. Yilmaz','+905000001120','anne',true,true)))))) as r),
  'veli_adi_farkli:Fatma Yilmaz', '13: ayni telefon farkli ad -> veli_adi_farkli uyarisi'); -- 13
-- 14) payload içi mükerrer → iki satır da hata/gecersiz_girdi
select is((select string_agg(s->>'kod', ',' order by (s->>'index')::int) from public.import_children(pg_temp.g64_p('11200000-0000-0000-0000-000000000001', true,
  jsonb_build_array(
    pg_temp.g64_satir(2,'Ali','Kaya','2022-05-06','Lale', jsonb_build_array(pg_temp.g64_veli('Zeynep Demir','+905000001121','anne',true,true))),
    pg_temp.g64_satir(3,'ali','kaya','2022-05-06','Lale', jsonb_build_array(pg_temp.g64_veli('Zeynep Demir','+905000001121','anne',true,true)))))) as r,
  jsonb_array_elements(r->'satirlar') s),
  'gecersiz_girdi,gecersiz_girdi', '14: payload ici mukerrer -> iki satir gecersiz_girdi'); -- 14
-- 15) biçim hatası (yakınlık 'vasi', birincil yok) → hata/gecersiz_girdi
select is((select r->'satirlar'->0->>'kod' from public.import_children(pg_temp.g64_p('11200000-0000-0000-0000-000000000001', true,
  jsonb_build_array(pg_temp.g64_satir(2,'Ali','Kaya','2022-05-06','Lale',
    jsonb_build_array(pg_temp.g64_veli('Zeynep Demir','+905000001121','vasi',false,true)))))) as r),
  'gecersiz_girdi', '15: vasi + birincilsiz -> gecersiz_girdi'); -- 15
-- 16) yazma: hatalı satır varken (Yok Sinif) → gecersiz_girdi, (17) hiç yazılmadı (atomiklik)
select throws_ok($$select public.import_children(pg_temp.g64_p('11200000-0000-0000-0000-000000000001', false,
  jsonb_build_array(
    pg_temp.g64_satir(2,'Ali','Kaya','2022-05-06','Lale', jsonb_build_array(pg_temp.g64_veli('Zeynep Demir','+905000001121','anne',true,true))),
    pg_temp.g64_satir(3,'Veli','Can','2022-06-07','Yok Sinif', jsonb_build_array(pg_temp.g64_veli('Can Baba','+905000001122','baba',true,true))))))$$,
  'P0001', 'gecersiz_girdi', '16: yazma modunda hatali satir -> gecersiz_girdi'); -- 16
select is((select count(*)::int from children where organization_id = '11200000-0000-0000-0000-000000000001'), 1, '17: atomiklik — hicbir satir yazilmadi'); -- 17
-- 18) yazma: 3 satır (2 yeni kardeş — aynı veli telefonu; 1 zaten kayıtlı) → eklenen 2, atlanan 1
select is((select (r->>'eklenen') || ':' || (r->>'atlanan') from public.import_children(pg_temp.g64_p('11200000-0000-0000-0000-000000000001', false,
  jsonb_build_array(
    pg_temp.g64_satir(2,'Ali','Kaya','2022-05-06','Lale', jsonb_build_array(
      pg_temp.g64_veli('Zeynep Demir','+905000001121','anne',true,true), pg_temp.g64_veli('Hasan Demir','+905000001123','baba',false,true))),
    pg_temp.g64_satir(3,'Ece','Kaya','2024-02-03','Lale', jsonb_build_array(pg_temp.g64_veli('Zeynep Demir','+905000001121','anne',true,true))),
    pg_temp.g64_satir(4,'Ayse','Yilmaz','2022-03-04','Lale', jsonb_build_array(pg_temp.g64_veli('Fatma Yilmaz','+905000001120','anne',true,true)))))) as r),
  '2:1', '18: yazma -> eklenen 2, atlanan 1'); -- 18
select is((select count(*)::int from children where organization_id = '11200000-0000-0000-0000-000000000001' and deleted_at is null), 3, '19: children 1 -> 3'); -- 19
select is((select count(*)::int from guardians where organization_id = '11200000-0000-0000-0000-000000000001' and regexp_replace(phone,'\D','','g') = '905000001121'), 1, '20: kardes tekillestirme — ayni telefon TEK guardian'); -- 20
select is((select count(*)::int from child_guardians cg join children c on c.id = cg.child_id where c.organization_id = '11200000-0000-0000-0000-000000000001' and c.first_name in ('Ali','Ece')), 3, '21: child_guardians +3 (2 + 1)'); -- 21
select is((select count(*)::int from audit_log where organization_id = '11200000-0000-0000-0000-000000000001' and action = 'child.created'), 2, '22: child.created = eklenen (2)'); -- 22
select is((select count(*)::int || ':' || (diff->>'eklenen') || ':' || (diff->>'atlanan') from audit_log where organization_id = '11200000-0000-0000-0000-000000000001' and action = 'child.imported' group by diff), '1:2:1', '23: child.imported TEK satir, diff eklenen 2 atlanan 1'); -- 23
select is((select bool_and(not (diff ? 'first_name') and not (diff ? 'full_name') and not (diff ? 'phone')) from audit_log where organization_id = '11200000-0000-0000-0000-000000000001' and action = 'child.imported'), true, '24: ozet diff kisisel veri tasimaz'); -- 24
select is((select status || ':' || photo_consent::text || ':' || (location_id = (select location_id from classes where id = '11200000-0000-0000-0000-000000000203'))::text from children where organization_id = '11200000-0000-0000-0000-000000000001' and first_name = 'Ali'), 'active:false:true', '25: yeni cocuk active, photo_consent false, kampus siniftan'); -- 25
-- 26) admin A2 (yalnız Merkez) Sube'deki 'Menekse' → sinif_bulunamadi; (27) pozitif eşi: A2 'Lale' → yeni
reset role;
set local role authenticated; select pg_temp.g64_jwt('bbbb1120-0000-0000-0000-000000000001');
select is((select r->'satirlar'->0->>'kod' from public.import_children(pg_temp.g64_p('11200000-0000-0000-0000-000000000001', true,
  jsonb_build_array(pg_temp.g64_satir(2,'Deniz','Ak','2022-07-08','Menekse',
    jsonb_build_array(pg_temp.g64_veli('Ak Anne','+905000001124','anne',true,true)))))) as r),
  'sinif_bulunamadi', '26: erisilemeyen kampusun sinifi -> sinif_bulunamadi (admin)'); -- 26
select is((select r->'satirlar'->0->>'durum' from public.import_children(pg_temp.g64_p('11200000-0000-0000-0000-000000000001', true,
  jsonb_build_array(pg_temp.g64_satir(2,'Deniz','Ak','2022-07-08','Lale',
    jsonb_build_array(pg_temp.g64_veli('Ak Anne','+905000001124','anne',true,true)))))) as r),
  'yeni', '27: admin kendi kampusunun sinifi -> yeni (26 pozitif esi)'); -- 27
reset role;
-- 28) org3 kota: kalan 1; (29) 2 yeni yazma → cocuk_limiti; (30) org3 sayısı 29 kaldı
set local role authenticated; select pg_temp.g64_jwt('aaaa1120-0000-0000-0000-000000000001');
select is((select r->'kota'->>'kalan' from public.import_children(pg_temp.g64_p('11200000-0000-0000-0000-000000000003', true,
  jsonb_build_array(pg_temp.g64_satir(2,'Bir','Cocuk','2022-05-06',null,
    jsonb_build_array(pg_temp.g64_veli('Bir Veli','+905000001125','anne',true,true)))))) as r),
  '1', '28: trial 30 - 29 aktif = kalan 1 (tek kampus sinifsiz yeni)'); -- 28
select throws_ok($$select public.import_children(pg_temp.g64_p('11200000-0000-0000-0000-000000000003', false,
  jsonb_build_array(
    pg_temp.g64_satir(2,'Bir','Cocuk','2022-05-06',null, jsonb_build_array(pg_temp.g64_veli('Bir Veli','+905000001125','anne',true,true))),
    pg_temp.g64_satir(3,'Iki','Cocuk','2022-05-07',null, jsonb_build_array(pg_temp.g64_veli('Iki Veli','+905000001126','anne',true,true))))))$$,
  'P0001', 'cocuk_limiti', '29: yeni > kalan -> cocuk_limiti'); -- 29
select is((select count(*)::int from children where organization_id = '11200000-0000-0000-0000-000000000003'), 29, '30: kota asiminda hicbir satir yazilmadi'); -- 30
-- 31) org4 abonelik yok → abonelik_yok
select throws_ok($$select public.import_children(pg_temp.g64_p('11200000-0000-0000-0000-000000000004', true,
  jsonb_build_array(pg_temp.g64_satir(2,'Bir','Cocuk','2022-05-06',null,
    jsonb_build_array(pg_temp.g64_veli('Bir Veli','+905000001125','anne',true,true))))))$$,
  'P0001', 'abonelik_yok', '31: aktif abonelik yok -> abonelik_yok'); -- 31
reset role;

select * from finish();
rollback;
```

- [ ] **Adım 3:** `npx -y supabase@2.116.0 test db` → 112 dosyası 31/31 PASS; 95 (grant paritesi) yeşil; toplam dosya/assert sayısı rapora.
- [ ] **Adım 4 (mutasyon kanıtı, Opus da tekrarlar):** migration'da `if v_hatali > 0 or v_yeni = 0` satırını geçici olarak yorumlayıp #16/#17
  kırmızıya düştüğünü göster, geri al.

### A3 — Denetim kataloğu (3 dosya)

- [ ] `packages/shared/src/audit-actions.ts`: `'child.transferred',` satırından sonra:
```ts
  // G64 — import_children RPC'sinin TEK özet kaydı (20260917100000_g64_import_
  // children.sql). Diff yalnız sayılar (eklenen/atlanan/satir) — ad/telefon YOK.
  // Çocuk başına child.created iç RPC'den gelir.
  'child.imported',
```
- [ ] `apps/web/src/features/audit/etiketler.ts` `AUDIT_ISLEM_ETIKETLERI`: `'child.imported': 'Öğrenciler Excel\'den içe aktarıldı',`
  (`'child.transferred'` satırının hemen altına).
- [ ] `teknik-mimari.md` §7.2c "Katalog:" listesi: `child.transferred · child.imported · member.invited ·` (yalnız bu ekleme).
- [ ] `cd apps/web && npx vitest run tests/shared/audit-actions.test.ts tests/shared/audit-katalog-dokuman-paritesi.test.ts` → yeşil
  (migration literal'i katalogda; doküman parite). `npx tsc --noEmit` temiz.

### A4 — Perf betiği `supabase/perf/g64_import_olcum.sql`

- [ ] G59 kalıbı: `\timing on`, `begin`, owner JWT (`90000000-0000-0000-0000-000000000001`, org `90000000-9999-0000-0000-000000000000`),
  500 satırlık `rows` jsonb'si `generate_series(1,500)` ile (`'Perf'||g`, `'Toplu'||lpad(g,3,'0')`, `date '2022-01-01' + (g % 365)`,
  sınıf `class_ref` NULL — tohum org tek kampüs mü? `select count(*) from locations where organization_id=… and is_active` ile betik başında
  yazdırılır; 2+ ise `class_ref` tohum sınıfının ADI (`select name from classes where id='90000000-9999-0000-0000-000000000101'`) verilir),
  veli telefonu `'+9050000'||lpad(g::text,5,'0')`. Ölçüm: 1 ısınma + 3 `dry_run=true` + 1 `dry_run=false` (eklenen 500 beklenir; kota
  tohum planına göre `cocuk_limiti` verirse betik `update subscriptions set plan_code='enterprise'` ile transaction içinde yükseltir, yorumla
  belirtir), `rollback`. Sonuç satırları rapora (Dalga E). Hedef: yazma < 5 s, dry run < 1 s (yerel, ANALYZE sonrası).

**Kabul ölçütleri (Workflow `kabul[]`):**
1. `supabase/migrations/20260917100000_g64_import_children.sql` var; `db reset` hatasız; gövdede `not in (select` YOK; `revoke execute … from public/anon/authenticated` üç satır + `grant … to authenticated, service_role`.
2. `supabase test db`: `112_g64_import_children.sql` 31/31 PASS, `plan(31)`; tüm dosyalar yeşil (95 dahil); rapor sayıları (dosya/assert) kanıtla.
3. Mutasyon kanıtı: A2 Adım 4 (hatalı-satır kapısı kaldırılınca #16/#17 kırmızı) çıktı özeti.
4. `dry_run=true` yazmaz: #4-#6; atomiklik #17/#30; kardeş #20; özet audit #23-#24.
5. `tests/shared/audit-actions.test.ts` + `audit-katalog-dokuman-paritesi.test.ts` yeşil; `git diff teknik-mimari.md` yalnız §7.2c Katalog satırı (tek hunk).
6. `supabase/perf/g64_import_olcum.sql` var, koşuldu; 500 satır dry/write süreleri raporda (ms).
7. `npx tsc --noEmit` temiz; `git diff --stat` tam olarak 6 dosya.

**Kapsam:** `supabase/migrations/20260917100000_g64_import_children.sql`, `supabase/tests/database/112_g64_import_children.sql`,
`supabase/perf/g64_import_olcum.sql`, `packages/shared/src/audit-actions.ts`, `apps/web/src/features/audit/etiketler.ts`, `teknik-mimari.md`.
**Yasaklar:** iç RPC'yi değiştirmek/kopyalamak; başka migration'a dokunmak; `has_index`; teknik-mimari'de §7.2c dışı değişiklik; `npm run build`.

---

## Dalga B — EF `import` eylemi + `@shared/children-import` + `api.ts` + metinler (1 koşu · `G64-B`)

> **KAPANDI 2026-09-16 — koşu `wf_546e41c4-61b` (4 ajan, ≈ 0,69 M token, 26,9 dk, kabul tur 0).** Fable kapısı: `db reset` temiz · pgTAP
> **117 / 5636 PASS** (112 → `plan(33)`) · hedefli vitest 8 dosya / 192 test (children-import 23, parite 5, api-import 4, excel 25 değişmeden,
> ef-cors/audit-actions/turkce-yerel/design-guard) · `tsc`/lint/`deno check` temiz · build + bundle **247,28 KB / 260**. `git diff --stat` tam 10 dosya.
> Sonnet-B'nin lint'te yakaladığı gerçek bulgu: `[.\/]` gereksiz kaçış (düzeltildi). Sonnet-A `tsc`yi B'nin modülü diske düşmeden koştu (tek TS2307,
> `engeller`e yazdı; Opus final `tsc` temiz) — plandaki "type-only import ile ilerle" önlemi çalıştı. Commit `feat(g64)` aşağıda.
> **Opus düşük bulguları (4):** (1) plan listesinde olmayan `export type ImportGuardianInput` — zararsız, plan Arayüzler listesi bu notla
> güncellendi (kod kalır); (2) `messages.ts:623` yorum yazım hatası "anahtarister" → **C6**; (3) `dosyaHatalari.tavanBoyut` "2 MB" elle gömülü,
> `IMPORT_DOSYA_TAVAN_BYTE`'tan türetilmeli → **C6**; (4) `dry_run` yolunda oran sınırı yok (planın açık kararı F6) → ürün kararı, Dalga E
> "kapsam dışı devirler"e (öneri: saatte 60 deneme; kullanıcı kararı).

**Dosyalar (öneri Sonnet-A = EF + `api.ts` + `lib/excel.ts`; Sonnet-B = shared şema + messages + 2 test dosyası):**
- `supabase/functions/manage-child/index.ts` — `import` eylemi.
- `apps/web/src/features/children/api.ts` — `importChildren`, `childrenKeys.all`, tipler.
- `apps/web/src/lib/excel.ts` — `workbookIndir` çıkarımı (`xlsxIndir` davranışı AYNI).
- `packages/shared/src/children-import.ts` — YENİ.
- `apps/web/src/features/children/messages.ts` — `CHILDREN_METIN.iceAktar`, `CHILDREN_HATA_MESAJLARI` genişler.
- `apps/web/tests/shared/children-import.test.ts` — YENİ.
- `apps/web/tests/features/children/ice-aktar-metin-paritesi.test.ts` — YENİ (kod → metin paritesi).
- `supabase/migrations/20260917100000_g64_import_children.sql` — **B5 (A artığı, henüz push edilmemiş migration)**: (e) mükerrer kontrolü + (f) uyarı birleştirme.
- `supabase/tests/database/112_g64_import_children.sql` — **B5**: +2 assert (`plan(33)`).
- `apps/web/tests/features/children/api-import.test.ts` — YENİ (`importChildren` 3 test).

**Arayüzler (Opus ÖNCEDEN yazar):**
```ts
// packages/shared/src/children-import.ts — dışa aktarımlar
export const IMPORT_SATIR_TAVAN = 500;
export const IMPORT_DOSYA_TAVAN_BYTE = 2 * 1024 * 1024;
export const IMPORT_ALANLAR = ['ad','soyad','dogumTarihi','cinsiyet','sinif',
  'veli1AdSoyad','veli1Telefon','veli1Eposta','veli1Yakinlik','veli1YasalTemsilci',
  'veli2AdSoyad','veli2Telefon','veli2Eposta','veli2Yakinlik','veli2YasalTemsilci','birincilVeli'] as const;
export type ImportAlan = (typeof IMPORT_ALANLAR)[number];
export const IMPORT_GENDERS = ['female','male','unspecified'] as const;
export const IMPORT_RELATIONS = ['anne','baba','anneanne','babaanne','dede','diger'] as const;  // 'vasi' BİLEREK yok (K1)
export type ImportGender = (typeof IMPORT_GENDERS)[number];
export type ImportRelation = (typeof IMPORT_RELATIONS)[number];
// zod mesajları KOD'dur (UI metni CHILDREN_METIN.iceAktar.hatalar[kod]); IceAktarHataKodu = bu kodların union'ı
export const ICE_AKTAR_HATA_KODLARI = ['adKisa','soyadKisa','dogumTarihiGecersiz','dogumTarihiGelecek','cinsiyetTanimsiz',
  'sinifUzun','veliAdKisa','veliTelefon','veliEposta','veliYakinlik','veliVasi','veli2Eksik','veli2AyniTelefon',
  'birincilGecersiz','birincil2VeliYok','yasalTemsilciYok','evetHayirTanimsiz','dosyaIciMukerrer'] as const;
export type IceAktarHataKodu = (typeof ICE_AKTAR_HATA_KODLARI)[number];
export const importGuardianSchema: z.ZodType<…>;   // { fullName, phone, email?, relation, isLegalRepresentative }
export const importRowSchema: z.ZodType<…>;        // { index, firstName, lastName, birthDate 'YYYY-MM-DD', gender?, classRef?, guardians[1..2], primaryGuardian 1|2 }
export type ImportRowInput = z.infer<typeof importRowSchema>;
export function normalizeImportDate(raw: string | number | Date | null | undefined): string | null; // 'gg.aa.yyyy' | 'yyyy-aa-gg' | Date | Excel seri → 'YYYY-MM-DD' | null
export function dosyaIciMukerrerIndeksleri(rows: { firstName: string; lastName: string; birthDate: string }[]): Set<number>; // dizi indeksleri
export type ImportGuardianInput = z.infer<typeof importGuardianSchema>;   // (B'de eklendi; Opus düşük bulgu 1 — kalır)
export interface ImportRpcGuardian { full_name: string; phone: string; email: string | null; relation: ImportRelation; is_primary: boolean; is_legal_representative: boolean }
export interface ImportRpcRow { index: number; child: { first_name: string; last_name: string; birth_date: string; gender: ImportGender | null; class_ref: string | null }; guardians: ImportRpcGuardian[] }
export function importRowToRpc(row: ImportRowInput): ImportRpcRow;
export type ImportSatirDurumu = 'yeni' | 'zaten_kayitli' | 'hata';
export type ImportSatirKodu = 'sinif_bulunamadi' | 'sinif_belirsiz' | 'kampus_gerekli' | 'gecersiz_girdi';
export interface ImportDenemeSatiri { index: number; durum: ImportSatirDurumu; kod?: ImportSatirKodu; class_id?: string; uyari?: 'veli_adi_farkli'; mevcut_veli_adi?: string }
export interface ImportDenemeSonucu { dry_run: true; yeni: number; atlanan: number; hatali: number; kota: { limit: number | null; aktif: number; kalan: number | null }; cok_kampuslu: boolean; satirlar: ImportDenemeSatiri[] }
export interface ImportYazmaSonucu { dry_run: false; eklenen: number; atlanan: number }

// apps/web/src/features/children/api.ts
export interface ImportChildrenPayload { organizationId: string; dryRun: boolean; rows: ImportRpcRow[] }
export async function importChildren(payload: ImportChildrenPayload, opts?: { idempotencyKey?: string }): Promise<ImportDenemeSonucu | ImportYazmaSonucu>;
childrenKeys.all: (orgId: string) => ['org', orgId, 'children'] as const;

// apps/web/src/lib/excel.ts
export async function workbookIndir(workbook: Workbook, dosyaAdiGovdesi: string): Promise<void>;  // xlsxIndir bunu çağırır

// messages.ts — CHILDREN_METIN.iceAktar şekli (anahtarlar SABİT; metinler Sonnet-B yazar)
iceAktar: {
  baslik: 'Excel\'den Öğrenci Aktar', dugme: 'Excel\'den içe aktar', geri: 'Öğrenci listesine dön',
  adimlar: { sablon: 'Şablonu indir', yukle: 'Dosyayı yükle ve önizle', sonuc: 'Sonuç' },
  sablon: { indir: 'Şablonu indir (.xlsx)', aciklama: string, dosyaAdi: 'ogrenci-sablonu', sayfa: { ogrenciler: 'Öğrenciler', siniflar: 'Sınıflar', kurallar: 'Kurallar' },
            kurallar: string[] /* Kurallar sayfası satırları */, ornekSatir: Record<ImportAlan, string> /* gerçek kişi DEĞİL */ },
  sutunlar: Record<ImportAlan, string>,            // 16 başlık — tek kaynak
  degerler: { cinsiyet: Record<ImportGender, string>, yakinlik: Record<ImportRelation, string>, evet: 'Evet', hayir: 'Hayır' },
  yukle: { sec: 'Dosya seç (.xlsx)', secili: (ad: string) => string, yeniDosya: 'Yeni dosya yükle', ozet: { toplam, hazir, hatali, zatenKayitli, kalanKota, sinirsiz },
           rozet: { hazir: 'Hazır', hata: 'Hata', zatenKayitli: 'Zaten kayıtlı' },
           kolonlar: { satir: 'Satır', adSoyad, dogumTarihi, sinif, veli1, veli2, durum },
           iceAktar: 'İçe aktar', iceAktariliyor: 'Aktarılıyor…',
           kilit: { hatali: 'Hatalı satırlar var; dosyayı düzeltip yeniden yükleyin.', bos: 'Aktarılacak yeni satır yok.', kota: (hazir: number, kalan: number) => string },
           uyariVeliAdi: (mevcutAd: string) => string, yenileniyor: 'Önizleme yenileniyor…' },
  hatalar: Record<IceAktarHataKodu, string>,
  sunucuKodlari: Record<ImportSatirKodu, string>,   // sinif_bulunamadi vb.
  dosyaHatalari: { okunamadi, sutunEksik: (eksik: string[]) => string, tavanSatir, tavanBoyut, bos },
  sonuc: { baslik, ozet: (eklenen: number, atlanan: number) => string, listeyeDon },
  hataToast: { listeDegisti: 'Liste değişti, önizleme yenilendi.', hizSiniri: 'Bir saat içinde en fazla 20 içe aktarma denenebilir.' },
}
```

### B1 — `packages/shared/src/children-import.ts`

- [ ] **Adım 1 (test önce):** `apps/web/tests/shared/children-import.test.ts` — her kural için kırmızı/yeşil çift. Örnek gövde:

```ts
import { describe, it, expect } from 'vitest';
import { importRowSchema, normalizeImportDate, dosyaIciMukerrerIndeksleri, importRowToRpc, IMPORT_SATIR_TAVAN } from '@shared/children-import';

const veli = { fullName: 'Zeynep Demir', phone: '0500 000 11 21', email: '', relation: 'anne' as const, isLegalRepresentative: true };
const satir = { index: 2, firstName: 'Ali', lastName: 'Kaya', birthDate: '2022-05-06', gender: 'male' as const, classRef: 'Lale', guardians: [veli], primaryGuardian: 1 as const };

describe('importRowSchema', () => {
  it('geçerli satırı kabul eder', () => { expect(importRowSchema.safeParse(satir).success).toBe(true); });
  it('ad 1 harf → adKisa', () => {
    const r = importRowSchema.safeParse({ ...satir, firstName: 'A' });
    expect(r.success).toBe(false); expect(r.error?.issues[0].message).toBe('adKisa');
  });
  it('doğum tarihi gelecekte → dogumTarihiGelecek', () => { /* 2999-01-01 */ });
  it('yakınlık vasi → veliVasi', () => { /* relation: 'vasi' as never */ });
  it('birincil 2 ama tek veli → birincil2VeliYok', () => { /* primaryGuardian: 2 */ });
  it('iki veli aynı telefon → veli2AyniTelefon', () => { /* guardians: [veli, { ...veli, fullName: 'X Y' }] */ });
  it('iki veli de yasal temsilci değil → yasalTemsilciYok', () => { /* isLegalRepresentative: false ×2 */ });
  it('telefon 9 rakam → veliTelefon', () => {});
  it('e-posta bozuk → veliEposta', () => {});
  it('IMPORT_SATIR_TAVAN 500', () => { expect(IMPORT_SATIR_TAVAN).toBe(500); });
});
describe('normalizeImportDate', () => {
  it("'06.05.2022' → '2022-05-06'", () => { expect(normalizeImportDate('06.05.2022')).toBe('2022-05-06'); });
  it("'2022-05-06' aynen", () => {});
  it('Date nesnesi (yerel) → YYYY-MM-DD', () => { expect(normalizeImportDate(new Date(2022, 4, 6))).toBe('2022-05-06'); });
  it('Excel seri 44687 → 2022-05-06', () => { expect(normalizeImportDate(44687)).toBe('2022-05-06'); });
  it("'31.02.2022' → null", () => {});
  it("boş → null", () => {});
});
describe('dosyaIciMukerrerIndeksleri', () => {
  it('aynı ad+soyad+tarih (harf duyarsız) iki satır → ikisinin indeksi', () => {
    expect([...dosyaIciMukerrerIndeksleri([{ firstName: 'Ali', lastName: 'Kaya', birthDate: '2022-05-06' }, { firstName: 'Ayşe', lastName: 'Kaya', birthDate: '2022-05-06' }, { firstName: 'ali', lastName: 'KAYA', birthDate: '2022-05-06' }])]).toEqual([0, 2]);
  });
});
describe('importRowToRpc', () => {
  it('camelCase → snake_case; birincil işareti; boş e-posta null; telefon trim', () => {
    const rpc = importRowToRpc(satir);
    expect(rpc.child).toEqual({ first_name: 'Ali', last_name: 'Kaya', birth_date: '2022-05-06', gender: 'male', class_ref: 'Lale' });
    expect(rpc.guardians[0]).toEqual({ full_name: 'Zeynep Demir', phone: '0500 000 11 21', email: null, relation: 'anne', is_primary: true, is_legal_representative: true });
  });
});
```
- [ ] **Adım 2:** `npx vitest run tests/shared/children-import.test.ts` → modül yok, kırmızı.
- [ ] **Adım 3:** Modülü yaz:

```ts
import { z } from 'zod';
import { emailSchema } from './auth';
import { isValidCalendarDate } from './date-utils';
import { normalizePhone } from './children';

// packages/shared/src/children-import.ts — G64 Dalga B. Excel içe aktarma satır
// şeması (spec §2). zod MESAJLARI KOD'dur ('adKisa' …): UI metni features/children/
// messages.ts CHILDREN_METIN.iceAktar.hatalar[kod] — parite testi
// tests/features/children/ice-aktar-metin-paritesi.test.ts. Sunucu aynası
// 20260917100000_g64_import_children.sql (a) bloğu; buradaki kurallar onun
// istemci ön-kontrolüdür (UX), güvenlik değil.
export const IMPORT_SATIR_TAVAN = 500;
export const IMPORT_DOSYA_TAVAN_BYTE = 2 * 1024 * 1024;
export const IMPORT_ALANLAR = [/* 16 alan, yukarıdaki arayüz */] as const;
export const IMPORT_GENDERS = ['female', 'male', 'unspecified'] as const;
export const IMPORT_RELATIONS = ['anne', 'baba', 'anneanne', 'babaanne', 'dede', 'diger'] as const;
export const ICE_AKTAR_HATA_KODLARI = [/* 18 kod */] as const;
// … tipler

function gelecekteMi(v: string): boolean { const [y, m, d] = v.split('-').map(Number); const t = new Date(y, m - 1, d); const bugun = new Date(); bugun.setHours(0, 0, 0, 0); return t.getTime() > bugun.getTime(); }

export const importGuardianSchema = z.object({
  fullName: z.string().trim().min(3, 'veliAdKisa'),
  phone: z.string().trim().refine((v) => normalizePhone(v).length >= 10, 'veliTelefon'),
  email: emailSchema.optional().or(z.literal('')),      // biçim hatası mesajı emailSchema'dan gelir → ayristir/dogrula 'veliEposta' koduna çevirir (path ile)
  relation: z.enum(IMPORT_RELATIONS, 'veliYakinlik'),
  isLegalRepresentative: z.boolean(),
});
export const importRowSchema = z.object({
  index: z.number().int().positive(),
  firstName: z.string().trim().min(2, 'adKisa'),
  lastName: z.string().trim().min(2, 'soyadKisa'),
  birthDate: z.string().refine(isValidCalendarDate, 'dogumTarihiGecersiz').refine((v) => !isValidCalendarDate(v) || !gelecekteMi(v), 'dogumTarihiGelecek'),
  gender: z.enum(IMPORT_GENDERS, 'cinsiyetTanimsiz').optional(),
  classRef: z.string().trim().max(120, 'sinifUzun').optional(),
  guardians: z.array(importGuardianSchema).min(1).max(2),
  primaryGuardian: z.union([z.literal(1), z.literal(2)], 'birincilGecersiz'),
}).superRefine((v, ctx) => {
  if (v.primaryGuardian === 2 && v.guardians.length < 2) ctx.addIssue({ code: 'custom', path: ['primaryGuardian'], message: 'birincil2VeliYok' });
  if (!v.guardians.some((g) => g.isLegalRepresentative)) ctx.addIssue({ code: 'custom', path: ['guardians'], message: 'yasalTemsilciYok' });
  if (v.guardians.length === 2 && normalizePhone(v.guardians[0].phone) === normalizePhone(v.guardians[1].phone)) ctx.addIssue({ code: 'custom', path: ['guardians', 1, 'phone'], message: 'veli2AyniTelefon' });
});

const EXCEL_EPOCH_MS = Date.UTC(1899, 11, 30);
function ikiHane(n: number): string { return String(n).padStart(2, '0'); }
export function normalizeImportDate(raw: string | number | Date | null | undefined): string | null {
  if (raw === null || raw === undefined || raw === '') return null;
  let y: number, m: number, d: number;
  if (raw instanceof Date) { y = raw.getFullYear(); m = raw.getMonth() + 1; d = raw.getDate(); }
  else if (typeof raw === 'number') { const t = new Date(EXCEL_EPOCH_MS + Math.round(raw) * 86_400_000); y = t.getUTCFullYear(); m = t.getUTCMonth() + 1; d = t.getUTCDate(); }
  else {
    const s = raw.trim();
    const tr = /^(\d{1,2})[.\/](\d{1,2})[.\/](\d{4})$/.exec(s);
    const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
    if (tr) { d = Number(tr[1]); m = Number(tr[2]); y = Number(tr[3]); }
    else if (iso) { y = Number(iso[1]); m = Number(iso[2]); d = Number(iso[3]); }
    else return null;
  }
  const out = `${y}-${ikiHane(m)}-${ikiHane(d)}`;
  return isValidCalendarDate(out) ? out : null;
}
export function dosyaIciMukerrerIndeksleri(rows) { /* anahtar = `${first.toLocaleLowerCase('tr')}|${last…}|${birthDate}`; 2+ görülen anahtarların tüm indeksleri */ }
export function importRowToRpc(row) { /* guardians.map((g,i) => ({ …, is_primary: row.primaryGuardian === i + 1 })) ; email: g.email ? g.email : null ; gender: row.gender ?? null ; class_ref: row.classRef?.trim() || null */ }
```
- [ ] **Adım 4:** Test yeşil; `npx tsc --noEmit` temiz (`apps/web` tsconfig `@shared/*` alias).

### B2 — `messages.ts` + parite testi

- [ ] **Adım 1 (test önce):** `apps/web/tests/features/children/ice-aktar-metin-paritesi.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import { ICE_AKTAR_HATA_KODLARI, IMPORT_ALANLAR, IMPORT_GENDERS, IMPORT_RELATIONS } from '@shared/children-import';
import { CHILDREN_METIN } from '../../../src/features/children/messages';
describe('iceAktar metin paritesi', () => {
  it('her hata kodunun metni var', () => { for (const k of ICE_AKTAR_HATA_KODLARI) expect(CHILDREN_METIN.iceAktar.hatalar[k]).toBeTruthy(); });
  it('16 sütun başlığı var ve tekil', () => { const b = IMPORT_ALANLAR.map((a) => CHILDREN_METIN.iceAktar.sutunlar[a]); expect(new Set(b).size).toBe(16); });
  it('cinsiyet/yakınlık etiketleri tam', () => { for (const g of IMPORT_GENDERS) expect(CHILDREN_METIN.iceAktar.degerler.cinsiyet[g]).toBeTruthy(); for (const r of IMPORT_RELATIONS) expect(CHILDREN_METIN.iceAktar.degerler.yakinlik[r]).toBeTruthy(); });
  it('sunucu kodları tam', () => { for (const k of ['sinif_bulunamadi','sinif_belirsiz','kampus_gerekli','gecersiz_girdi'] as const) expect(CHILDREN_METIN.iceAktar.sunucuKodlari[k]).toBeTruthy(); });
  it('örnek satır 16 alanı doldurur ve gerçek e-posta içermez', () => { expect(Object.keys(CHILDREN_METIN.iceAktar.sablon.ornekSatir)).toHaveLength(16); expect(CHILDREN_METIN.iceAktar.sablon.ornekSatir.veli1Eposta).toMatch(/@ornek\.(test|local)$/); });
});
```
- [ ] **Adım 2:** `CHILDREN_METIN.iceAktar` sözlüğünü yukarıdaki şekle göre yaz (sade, jargonsuz Türkçe; sütun başlıkları: "Ad", "Soyad",
  "Doğum tarihi", "Cinsiyet", "Sınıf", "Veli 1 Ad Soyad", "Veli 1 Telefon", "Veli 1 E-posta", "Veli 1 Yakınlık", "Veli 1 Yasal temsilci",
  "Veli 2 …" ×5, "Birincil veli"). `CHILDREN_HATA_MESAJLARI`'na `hiz_siniri: CHILDREN_METIN.iceAktar.hataToast.hizSiniri` ve
  `gecersiz_idempotency_key: 'Girdiğin bilgileri kontrol et.'` (gecersiz_girdi ile aynı cümle, ayrı anahtar) eklenir.
- [ ] **Adım 3:** Test yeşil; `turkce-yerel-guard` + `design-guard` (`npx vitest run tests/turkce-yerel-guard.test.ts tests/design-guard.test.ts`) yeşil.

### B3 — `api.ts` (`importChildren`, `childrenKeys.all`) + `lib/excel.ts` (`workbookIndir`)

- [ ] `childrenKeys`'e `all: (orgId: string) => ['org', orgId, 'children'] as const,` (ilk satır; yorum: "G64 — içe aktarma sonrası kök
  invalidation; list/detail/emergency-list bu önekin altındadır").
- [ ] `importChildren`:
```ts
// G64 — manage-child EF 'import' eylemi. dryRun=true önizleme (Idempotency-Key YOK);
// dryRun=false yazma: opts.idempotencyKey ZORUNLU (çıplak UUID; hook her önizleme
// için bir kez üretir, yeniden denemelerde AYNI kalır).
export async function importChildren(payload: ImportChildrenPayload, opts: { idempotencyKey?: string } = {}): Promise<ImportDenemeSonucu | ImportYazmaSonucu> {
  const headers: Record<string, string> = {};
  if (!payload.dryRun) {
    if (!opts.idempotencyKey) throw new Error('gecersiz_idempotency_key');
    headers['Idempotency-Key'] = opts.idempotencyKey;
  }
  const { data, error } = await supabase.functions.invoke('manage-child', {
    headers,
    body: { action: 'import', payload: { organization_id: payload.organizationId, dry_run: payload.dryRun, rows: payload.rows } },
  });
  if (error) throw new Error(await edgeErrorCode(error));
  return data as ImportDenemeSonucu | ImportYazmaSonucu;
}
```
- [ ] `lib/excel.ts`: `xlsxIndir` gövdesindeki Blob/URL/link bloğu `export async function workbookIndir(workbook: Workbook, dosyaAdiGovdesi: string)`
  olarak çıkarılır; `xlsxIndir` = `workbookIndir(await xlsxWorkbookOlustur(opts), opts.dosyaAdiGovdesi)`. `tests/excel.test.tsx` DEĞİŞMEDEN yeşil.

### B4 — EF `manage-child` `import` eylemi

- [ ] Başlık yorumuna G64 cümlesi; importlar:
```ts
import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2';
import { withIdempotency } from '../_shared/idempotency.ts';
import { assertRate, RateLimitExceededError } from '../_shared/rate-limit.ts';
```
- [ ] `corsHeaders['Access-Control-Allow-Headers']` → `'authorization, x-client-info, apikey, content-type, idempotency-key'` (manage-lottery:71 kalıbı).
- [ ] `ERROR_STATUS`'a `hiz_siniri: 429, gecersiz_idempotency_key: 400` (yorumlu).
- [ ] `serviceClient()` (manage-lottery:108-110 AYNEN) — yalnız idempotency + oran sınırı için; RPC KULLANICI client'ıyla çağrılır.
- [ ] `action === 'import'` dalı (`upsert` dalından önce):
```ts
  if (action === 'import') {
    const payload = body.payload as { organization_id?: unknown; dry_run?: unknown; rows?: unknown } | undefined;
    if (!payload || typeof payload.organization_id !== 'string' || !Array.isArray(payload.rows) || payload.rows.length === 0 || payload.rows.length > 500) {
      return json(400, { error: 'gecersiz_girdi' });
    }
    const dryRun = payload.dry_run !== false;
    const orgId = payload.organization_id;
    const callRpc = async () => {
      const { data, error } = await userClient.rpc('import_children', { p: { organization_id: orgId, dry_run: dryRun, rows: payload.rows } });
      if (error) { const kod = hataKodu(error); return { status: ERROR_STATUS[kod] ?? 500, body: { error: kod } }; }
      return { status: 200, body: data as Record<string, unknown> };
    };
    if (dryRun) { const r = await callRpc(); return json(r.status, r.body); }
    const idempotencyKey = req.headers.get('Idempotency-Key');
    if (!idempotencyKey) return json(400, { error: 'gecersiz_idempotency_key' });
    const svc = serviceClient();
    try {
      await assertRate(svc, `import-children:${orgId}`, 20, 3600);   // F6: okul başına saatte 20 yazma denemesi
    } catch (e) {
      if (e instanceof RateLimitExceededError) return json(429, { error: 'hiz_siniri' });
      throw e;
    }
    const r = await withIdempotency(svc, idempotencyKey, orgId, callRpc);
    return json(r.status, r.body);
  }
```
  `hataKodu(error: { message: string }): string` = mevcut `errorResponse` içindeki `Object.keys(ERROR_STATUS).find(…) ?? 'bilinmeyen'` satırının
  çıkarılmış hâli; `errorResponse` onu çağırır (davranış AYNI, kopya yok).
- [ ] `npx -y deno@2 check supabase/functions/manage-child/index.ts` temiz; `npx vitest run tests/ef-cors-guard.test.ts` yeşil.

### B5 — Dalga A düşük bulguları (migration + pgTAP; öneri: SQL'i alan Sonnet — Opus seçer)

- [ ] **(c) payload-içi mükerrer, parse edilmiş tarihle:** (a) bloğunda satır anahtarı biriktirilir — declare'a `v_keys text[] := '{}';`, döngüde
  `v_durum` hesaplandıktan sonra (`v_durumlar || v_durum` satırının yanına) `v_keys := v_keys || (case when v_durum = 'hata' then null else
  lower(v_first) || '|' || lower(v_last) || '|' || v_birth::text end);`. Mevcut inline (e) bloğu KALDIRILIR; döngüden SONRA (kota bloğundan ÖNCE)
  ikinci geçiş:
```sql
  -- (e) payload içi mükerrer — parse edilmiş tarihle, tüm satırlar çözüldükten sonra (Dalga A düşük bulgu c)
  for v_idx in 1..v_n loop
    if v_keys[v_idx] is not null and (select count(*) from unnest(v_keys) as k where k = v_keys[v_idx]) > 1 then
      if v_durumlar[v_idx] = 'yeni' then v_yeni := v_yeni - 1; else v_atlanan := v_atlanan - 1; end if;
      v_hatali := v_hatali + 1;
      v_durumlar[v_idx] := 'hata';
      v_sonuc[v_idx] := v_sonuc[v_idx] || jsonb_build_object('durum', 'hata', 'kod', 'gecersiz_girdi');
    end if;
  end loop;
```
  (`v_keys` hata satırlarında NULL: `array || NULL` NULL öğe ekler, dizi uzunluğu korunur.) Assert **#32**: `'2022-05-06'` ve `'2022-5-6'` yazımlı aynı
  çocuk iki satırda → `'gecersiz_girdi,gecersiz_girdi'` (#14 kalıbı).
- [ ] **(d) veli uyarısı birleştirme:** (f) döngüsünde `v_uyari := 'veli_adi_farkli'; v_mevcut_ad := case when v_mevcut_ad is null then v_gname else
  v_mevcut_ad || ' / ' || v_gname end;`. Fikstüre ikinci veli `('11200000-0000-0000-0000-000000000302', org1, 'Hasan Yilmaz', '+905000001127')`;
  assert **#33**: iki veli de mevcut telefonla ama farklı adla (`'F. Yilmaz'` + `'H. Yilmaz'`) → `mevcut_veli_adi = 'Fatma Yilmaz / Hasan Yilmaz'`.
  `plan(33)`; #14/#20/#23 gibi sayaç assert'leri fikstür değişikliğinden ETKİLENMEZ (302 numaralı veli hiçbir çocuğa bağlı değil; #5 `guardians`
  sayısı 1 → **2** olarak güncellenir).
- [ ] `npx -y supabase@2.116.0 db reset && npx -y supabase@2.116.0 test db` → 112 33/33, tüm dosyalar yeşil; perf betiği yeniden koşulmaz.

**Kabul ölçütleri:**
1. `tests/shared/children-import.test.ts` ≥ 18 test yeşil; kırmızı-önce kanıtı (modül yokken koşu çıktısı).
2. `tests/features/children/ice-aktar-metin-paritesi.test.ts` 5 test yeşil; mutasyon: `hatalar`dan bir anahtar silinince kırmızı (çıktı).
3. `packages/shared/src/children-import.ts` dışa aktarımları arayüz listesiyle BİREBİR (`tsc` + Opus grep); `'vasi'` `IMPORT_RELATIONS`'ta YOK.
4. `deno check` manage-child temiz; `Allow-Headers` `idempotency-key` içerir; `import` dalında `dry_run=false` iken `Idempotency-Key` yoksa 400
   `gecersiz_idempotency_key` (kaynak okuma); `assertRate(…, 20, 3600)` literal'i var; RPC çağrısı `userClient` ile (service client RPC'ye GİRMEZ).
5. `tests/excel.test.tsx` değişmeden yeşil; `workbookIndir` dışa aktarımı var; `xlsxIndir` onu çağırır.
6. `childrenKeys.all` var; `importChildren` `dryRun=false` + anahtarsız → `Error('gecersiz_idempotency_key')` (api testi `tests/features/children/api-import.test.ts`
   içinde 3 test: dry-run gövdesi/başlıksız, yazma başlığı, hata kodu eşlemesi — Sonnet-A yazar).
7. `npx tsc --noEmit`, `npm run lint` temiz; `git diff --stat` tam 10 dosya (7 + api testi + migration + pgTAP 112).
8. B5: `112_g64_import_children.sql` `plan(33)`, #32 (farklı yazımlı aynı tarih → iki satır `gecersiz_girdi`) ve #33 (`'Fatma Yilmaz / Hasan Yilmaz'`) geçer;
   `test db` tümü yeşil; migration'da eski inline (e) bloğu YOK (`grep -c "payload içi mükerrer" ` yorum sayımı 1).

**Kapsam:** yukarıdaki 7 dosya + `apps/web/tests/features/children/api-import.test.ts` + `supabase/migrations/20260917100000_g64_import_children.sql`
+ `supabase/tests/database/112_g64_import_children.sql`.
**Yasaklar:** `upsert`/`set-photo`/`delete` dallarının davranışını değiştirmek; `_shared/*` değiştirmek; `lib/excel.ts`'te `xlsxIndir` imzasını değiştirmek;
`CHILDREN_METIN`'in mevcut anahtarlarını değiştirmek; migration'da B5 dışı değişiklik (damga/isim/rollback/grant satırları AYNEN); `npm run build`.

---

## Dalga C — Arayüz: şablon, ayrıştırma, doğrulama, sihirbaz, rota (1 koşu · `G64-C`)

> **KAPANDI 2026-09-16 — koşu `wf_556ecda3-857` (4 ajan, ≈ 0,94 M token, 46,8 dk, kabul tur 0).** Fable kapısı: hedefli vitest 12 dosya / 188 test
> (sablon 11 · ayristir 15 · dogrula 35 · hook 9 · rota 7 · liste 29 · parite/bekçiler) · `tsc`/lint temiz · build: `import-*.js` 5,57 KB gzip ayrı chunk,
> `exceljs.min-*.js` 256 KB gzip ayrı chunk, giriş paketinde 'exceljs' 0 · bundle **247,34 KB / 260**. Opus tam paketi de koştu: **324 dosya / 6038 test**
> yeşil. `git diff --stat` tam 20 dosya. Sonnet sapmaları (Opus haklı buldu): dry-run `queryKey` `'children-import-deneme'` (kök önek çakışması
> yazma sonrası gereksiz deneme tetikliyordu) · `import.tsx`'te hook'lar koşulsuz en üstte (rules-of-hooks; plandaki örnek hatalıydı).
> Commit `feat(g64)` aşağıda. **Opus düşük bulguları (2) → Dalga D'ye (D2):** (1) `messages.ts:399` `sablon.kurallar[]` son öğesi hâlâ ham
> "2 MB" (C6 yalnız `tavanBoyut`u kapsıyordu) → `IMPORT_DOSYA_TAVAN_BYTE`'tan türetilir; (2) `ayristir.ts` `await import('exceljs')` try/catch
> DIŞINDA — chunk yüklenemezse (deploy sonrası bayat chunk adı, ağ) kullanıcı geri bildirim görmez → `okunamadi` dalına düşürülür + test.

**Dosyalar (öneri Sonnet-A = `sablon.ts`, `ayristir.ts`, `dogrula.ts`, testleri, showcase bölümü; Sonnet-B = `use-ice-aktar.ts`, 3 bileşen,
`routes/children/import.tsx`, `router.tsx`, `routes/children/index.tsx` düğmesi, route testleri):**
- `apps/web/src/features/children/import/tipler.ts` — **Opus bölme adımında yazar** (aşağıdaki içerik AYNEN), iki Sonnet de yalnız import eder.
- `apps/web/src/features/children/import/sablon.ts`, `ayristir.ts`, `dogrula.ts` — YENİ (Sonnet-A).
- `apps/web/src/features/children/import/use-ice-aktar.ts`, `components/ice-aktar-sihirbazi.tsx`, `components/onizleme-tablosu.tsx`,
  `components/sonuc-adimi.tsx` — YENİ (Sonnet-B).
- `apps/web/src/routes/children/import.tsx` — YENİ; `apps/web/src/routes/router.tsx` (rota + lazy); `apps/web/src/routes/children/index.tsx` (düğme).
- `apps/web/src/routes/dev/showcase/ice-aktar-section.tsx` — YENİ; `apps/web/src/routes/dev/showcase.tsx` (SECTIONS).
- `apps/web/src/features/children/messages.ts` — **C6 (Dalga B artıkları, yalnız iki nokta)**: `:623` yorum yazım hatası + `dosyaHatalari.tavanBoyut`
  metni `IMPORT_DOSYA_TAVAN_BYTE`'tan türetilir (`${IMPORT_DOSYA_TAVAN_BYTE / (1024 * 1024)} MB`); başka anahtar/metin DEĞİŞMEZ (Sonnet-A).
- Testler: `apps/web/tests/features/children/import/sablon.test.ts`, `ayristir.test.ts`, `dogrula.test.ts` (Sonnet-A);
  `apps/web/tests/features/children/import/use-ice-aktar.test.tsx`, `apps/web/tests/routes/children-import.test.tsx`,
  `apps/web/tests/routes/children-list.test.tsx` (düğme görünürlüğü, mevcut dosyaya 2 test) (Sonnet-B).

**`tipler.ts` (Opus yazar — sözleşme):**
```ts
import type { ImportAlan, ImportRowInput, ImportRpcRow, IceAktarHataKodu, ImportSatirKodu, ImportDenemeSonucu, ImportYazmaSonucu } from '@shared/children-import';

// features/children/import/tipler.ts — G64 Dalga C sözleşmesi (Opus). Ayrıştırma →
// doğrulama → önizleme → yazma zincirinin ortak tipleri; sablon/ayristir/dogrula
// (Sonnet-A) üretir, hook + bileşenler (Sonnet-B) tüketir.
export type HucreDegeri = string | number | Date | null;
export interface HamSatir { index: number; hucreler: Partial<Record<ImportAlan, HucreDegeri>> }   // index = Excel satır no (1-tabanlı)
export type DosyaHataKodu = 'okunamadi' | 'sutunEksik' | 'tavanSatir' | 'tavanBoyut' | 'bos';
export type AyristirmaSonucu =
  | { tur: 'ok'; satirlar: HamSatir[] }
  | { tur: 'hata'; kod: DosyaHataKodu; eksikBasliklar?: string[] };
export interface SatirHatasi { alan: ImportAlan | 'genel'; kod: IceAktarHataKodu | ImportSatirKodu }
export type OnizlemeDurumu = 'hazir' | 'hata' | 'zaten_kayitli';
export interface OnizlemeSatiri {
  index: number;
  ozet: { adSoyad: string; dogumTarihi: string; sinif: string; veli1: string; veli2: string };
  durum: OnizlemeDurumu;
  hatalar: SatirHatasi[];
  uyari?: { kod: 'veli_adi_farkli'; mevcutAd: string };
  girdi?: ImportRowInput;      // istemci doğrulaması geçtiyse
  rpc?: ImportRpcRow;          // girdi varsa importRowToRpc(girdi)
}
export interface SinifSecenegi { id: string; ad: string; academicYear: string }
export type IceAktarAdim = 1 | 2 | 3;
export interface IceAktarDurumu {
  adim: IceAktarAdim;
  dosyaAdi?: string;
  dosyaHatasi?: { kod: DosyaHataKodu; eksikBasliklar?: string[] };
  satirlar: OnizlemeSatiri[];          // istemci + sunucu birleşik
  deneme?: ImportDenemeSonucu;
  idempotencyKey?: string;
  sonuc?: ImportYazmaSonucu;
}
export type { ImportDenemeSonucu, ImportYazmaSonucu };
```

### C1 — `sablon.ts` (Sonnet-A)

Arayüz: `sinifReferansMetni(sinif: SinifSecenegi, tumu: SinifSecenegi[]): string` (ad tekilse ad, değilse `${ad} [${academicYear}]`; tekillik
`toLocaleLowerCase('tr')` + boşluk sıkıştırma ile) · `sablonWorkbookOlustur(siniflar: SinifSecenegi[]): Promise<Workbook>` · `sablonIndir(siniflar): Promise<void>`
(`workbookIndir(wb, CHILDREN_METIN.iceAktar.sablon.dosyaAdi)`).

- [ ] **Test önce** (`tests/features/children/import/sablon.test.ts`): 3 sayfa adı `CHILDREN_METIN.iceAktar.sablon.sayfa.*`; Öğrenciler 1. satır 16 başlık
  `IMPORT_ALANLAR.map(a => sutunlar[a])` sırasıyla (mutasyon: başlık metni değişince kırmızı — `toEqual` ile tam dizi); 2. satır örnek satır; `views[0].ySplit === 1`;
  Sınıflar sayfası: `[{id:'1',ad:'Papatya',academicYear:'2026-2027'},{id:'2',ad:'Papatya',academicYear:'2025-2026'},{id:'3',ad:'Lale',academicYear:'2026-2027'}]`
  → satırlar `'Papatya [2026-2027]'`, `'Papatya [2025-2026]'`, `'Lale'`; Kurallar sayfası satır sayısı = `kurallar.length`; `sablonIndir` `workbookIndir`'i
  (mock, `vi.mock('../../../../src/lib/excel', importOriginal…)`) `dosyaAdi` ile çağırır.
- [ ] Uygulama: `const { Workbook } = await workbookOlusturucuYukle()` benzeri dinamik yükleme (`lib/excel.ts`'teki yükleyici dışa aktarılmıyorsa
  `sablon.ts` kendi `await import('exceljs')` + `default ?? mod` çözümünü yazar, aynı yorumla); başlık satırı `font.bold`; sütun genişlikleri başlıktan
  (`Math.max(12, baslik.length + 2)`); Öğrenciler sayfasında tarih sütunu `numFmt 'dd.mm.yyyy'` ve örnek satırda `Date` değil METİN `'06.05.2022'`
  (kullanıcı ikisini de yazabilsin — Kurallar sayfasında açıklanır).

### C2 — `ayristir.ts` (Sonnet-A)

Arayüz: `dosyayiAyristir(file: File): Promise<AyristirmaSonucu>`; `etiketAnahtari(s: string): string` (trim + `toLocaleLowerCase('tr')` +
`ı→i, ş→s, ç→c, ğ→g, ö→o, ü→u, â→a` + çoklu boşluk tek) — hem başlık hem değer eşlemesinde.

- [ ] **Test önce** (`ayristir.test.ts`, gerçek exceljs ile workbook üretip `writeBuffer` → `new File([buf], 'x.xlsx')`): (1) tam şablon 2 satır → `ok`, `hucreler.ad`
  vb. dolu, `index` 2 ve 3; (2) sütun sırası karışık → yine `ok`; (3) 'Soyad' başlığı yok → `hata/sutunEksik`, `eksikBasliklar` `['Soyad']`;
  (4) tarih hücresi `Date` → `hucreler.dogumTarihi instanceof Date`; (5) formül hücresi `{ formula: 'A2', result: 'Ali' }` → `'Ali'`; (6) zengin metin
  `{ richText: [{ text: 'A' }, { text: 'li' }] }` → `'Ali'`; (7) tamamen boş ara satır atlanır; (8) 0 veri satırı → `hata/bos`; (9) 501 satır → `hata/tavanSatir`;
  (10) `file.size > IMPORT_DOSYA_TAVAN_BYTE` → `hata/tavanBoyut` (küçük dosya + `Object.defineProperty(file, 'size', …)`); (11) bozuk bayt dizisi → `hata/okunamadi`;
  (12) başlık `'  ad '` / `'AD'` → eşleşir (etiketAnahtari).
- [ ] Uygulama: boyut kapısı önce; `await import('exceljs')`; `workbook.xlsx.load(await file.arrayBuffer())` try/catch → `okunamadi`; sayfa = `workbook.worksheets[0]`
  (ad kontrolü YOK — kullanıcı sayfayı yeniden adlandırabilir); 1. satır başlıkları `etiketAnahtari` ile `IMPORT_ALANLAR` sütunlarına eşle
  (`CHILDREN_METIN.iceAktar.sutunlar`); eksik → `sutunEksik`; `worksheet.eachRow({ includeEmpty: false }, (row, n) => n > 1 && …)`; hücre: `cell.value` →
  `Date` aynen · `{ result }` → result · `{ richText }` → birleştir · `{ text }` (hyperlink) → text · number aynen · null/undefined → null · diğer → `String(v)`;
  tüm alanlar null/'' ise atla; `> IMPORT_SATIR_TAVAN` → `tavanSatir`; 0 → `bos`.

### C3 — `dogrula.ts` (Sonnet-A)

Arayüz: `satirlariDogrula(ham: HamSatir[]): OnizlemeSatiri[]` (istemci aşaması) · `sunucuSonucunuBirlestir(satirlar: OnizlemeSatiri[], deneme: ImportDenemeSonucu): OnizlemeSatiri[]`
· `ozetHesapla(satirlar): { toplam: number; hazir: number; hatali: number; zatenKayitli: number }` · `iceAktarKilidi(ozet, kalan: number | null): null | 'hatali' | 'bos' | 'kota'`.

- [ ] **Test önce** (`dogrula.test.ts`): etiket → değer (`'Kız'`, `'kiz'`, `'KIZ'` → female; `'Anne'` → anne; `'evet'`/boş → true; `'hayır'` → false;
  `'Vasi'` → `veliVasi`; bilinmeyen → `cinsiyetTanimsiz`/`veliYakinlik`/`evetHayirTanimsiz`); tarih üç biçim; Veli 2 tamamen boş → tek veli; Veli 2 yalnız telefon
  → `veli2Eksik`; birincil boş → 1, `'2'` → 2, `'3'` → `birincilGecersiz`; zod issue path → `alan` eşlemesi (`guardians[1].phone` → `veli2Telefon`;
  `guardians[0].email` → `veli1Eposta` kodu `veliEposta`); dosya içi mükerrer iki satırda `dosyaIciMukerrer`; `ozet.adSoyad` birleşik; `sunucuSonucunuBirlestir`:
  `zaten_kayitli` → durum, `hata`+kod → `hatalar` `{alan:'sinif'|'genel', kod}`, `uyari` taşınır, dry-run'da olmayan satır (istemci hatası) aynen kalır;
  `iceAktarKilidi`: hatali>0 → 'hatali'; hazir 0 → 'bos'; kalan 1 hazir 2 → 'kota'; kalan null → null.
- [ ] Uygulama: ham → aday `ImportRowInput` (etiket haritaları `CHILDREN_METIN.iceAktar.degerler` ters çevrilerek `etiketAnahtari` ile); `importRowSchema.safeParse`;
  issue → `SatirHatasi` (path[0] alan haritası: firstName→ad … guardians[i].x → veli{i+1}X; message `ICE_AKTAR_HATA_KODLARI` içindeyse kod, değilse
  alan tipine göre `veliEposta`/`dogumTarihiGecersiz`); ek kurallar (etiket tanımsız, veli2Eksik) şemadan ÖNCE koda çevrilir; mükerrer indeksleri sonda.

### C4 — `use-ice-aktar.ts` (Sonnet-B)

Arayüz: `useIceAktar(organizationId: string): { durum: IceAktarDurumu; dosyaSec(file: File): Promise<void>; sifirla(): void; iceAktar(): void;
kilit: null | 'hatali' | 'bos' | 'kota'; ozet; kalanKota: number | null; denemeYukleniyor: boolean; denemeHatasi: boolean; denemeyiYenile(): void;
yaziliyor: boolean; adimlar: AdimTanimi[] }`.

- [ ] **Test önce** (`use-ice-aktar.test.tsx`, `renderHook` + `QueryClientProvider`; `vi.mock` `../../../../src/features/children/api` (`importChildren`),
  `../../../../src/features/children/import/ayristir` (`dosyayiAyristir`)): (1) başlangıç adım 1; (2) `dosyaSec` → ayrıştırma `ok` + istemci doğrulaması →
  `importChildren` `dryRun:true` ile ÇAĞRILIR, gövdede yalnız istemci-geçerli satırlar; (3) deneme dönünce `satirlar` birleşik, `kilit` doğru, `idempotencyKey`
  UUID biçiminde; (4) `iceAktar` → `importChildren` `dryRun:false` + AYNI anahtar; başarıda adım 3, `sonuc` dolu, `invalidateQueries({ queryKey: childrenKeys.all(org) })`
  çağrıldı; (5) yazma `cocuk_limiti` → toast (`toast.error` mock) + deneme yeniden çağrıldı (2. kez), anahtar AYNI; (6) yazma `hiz_siniri` → toast metni
  `hataToast.hizSiniri`, deneme yeniden ÇAĞRILMAZ; (7) `sifirla` → adım 1 + anahtar sıfır; (8) ayrıştırma `hata/sutunEksik` → `dosyaHatasi`, deneme ÇAĞRILMAZ;
  (9) ağ hatası (`Error('bilinmeyen')`) ilk yazmada → otomatik 1 yeniden deneme aynı anahtarla (`importChildren` 2 kez `dryRun:false`).
- [ ] Uygulama: `useState<IceAktarDurumu>`; `useQuery({ queryKey: ['org', organizationId, 'children', 'import-deneme', dosyaAdi, satirSayisi], queryFn: () =>
  importChildren({ organizationId, dryRun: true, rows }), enabled: rows.length > 0 })`; `useEffect` deneme başarısında `sunucuSonucunuBirlestir`;
  `useMutation` yazma: `retry: (count, err) => count < 1 && err.message === 'bilinmeyen'`; `onSuccess` → adım 3 + invalidate; `onError` → kod `cocuk_limiti` |
  `gecersiz_girdi` → `toast.error(hataToast.listeDegisti)` + `refetch()`; diğer → `toast.error(mapChildError(err))`. `idempotencyKey` `crypto.randomUUID()`
  ayrıştırma başarısında bir kez. `adimlar` = 3 `AdimTanimi` (`tamam/sirada/bekliyor`, `LOTTERY` sihirbazının `ADIM_SIRASI.map` kalıbı).

### C5 — Bileşenler + rota + düğme (Sonnet-B)

- [ ] `ice-aktar-sihirbazi.tsx`: `PageContainer` + `PageHeader(title=iceAktar.baslik, actions=<Button variant="secondary" asChild><Link to="/children">geri</Link></Button>)`
  + `AdimPatikasi` + adım gövdesi: adım 1 `Card` (açıklama + `Button` `sablonIndir(siniflar)`; sınıflar `useQuery(classKeys.list…, fetchClasses(orgId))` →
  `SinifSecenegi[]`; yüklenirken `Skeleton`, hata → `UyariKutusu tone="danger"` + tekrar) + `FileTrigger accept=".xlsx"` "Dosya seç" (adım 1'den adım 2'ye
  dosya seçince geçilir); adım 2: `dosyaHatasi` → `UyariKutusu tone="danger"` + "Yeni dosya" `FileTrigger`; `denemeYukleniyor` → `Skeleton` satırları;
  `denemeHatasi` → `UyariKutusu` + "Yeniden dene"; aksi → özet şeridi (`Stat` ya da düz `dl`) + `OnizlemeTablosu` + alt eylem çubuğu: `Button loading={yaziliyor}
  disabled={kilit !== null} onClick={iceAktar}` + kilit sebebi `<p role="status">` (yalnız kilit varken); `KaydedilmemisUyari kirli={adim === 2 && satirlar.length > 0}`;
  adım 3 `SonucAdimi`.
- [ ] `onizleme-tablosu.tsx`: `<div className="overflow-x-auto relative">` + semantik `<table>` (`th scope="col"`), kolonlar `iceAktar.yukle.kolonlar`,
  durum hücresi `Badge tone={hazir:'success', hata:'danger', zaten_kayitli:'warning'}`; hata satırında ikinci satır (`<tr>` `colSpan`) hata listesi
  `hatalar.map(h => sutunlar[h.alan] + ': ' + (hatalar[h.kod] ?? sunucuKodlari[h.kod]))`; uyarı satırı `UyariKutusu tone="warning"` küçük; boş → `EmptyState`.
  `role="list"` YOK (tablo semantiği). Satır 500'e kadar — sanallaştırma YOK (F5).
- [ ] `sonuc-adimi.tsx`: `EmptyState`-benzeri kart: `sonuc.ozet(eklenen, atlanan)` + `Button asChild Link to="/children"` + `Button variant="secondary"`
  "Yeni dosya yükle" (`sifirla`).
- [ ] `routes/children/import.tsx`:
```tsx
export default function ChildImportPage() {
  const { organization } = useOrganization();
  const { can } = usePermission();
  if (!organization) return null;
  if (!can('child.create')) return <PageContainer><UnauthorizedState title={CHILDREN_METIN.yetkisiz.baslik} description={CHILDREN_METIN.yetkisiz.aciklama} /></PageContainer>;
  return <IceAktarSihirbazi organizationId={organization.id} />;
}
```
- [ ] `router.tsx`: `const ChildImportPage = lazy(() => import('./children/import'));` (yorum: G64, exceljs bu chunk'ta dinamik) + `{ path: '/children/import',
  element: suspended(<ChildImportPage />) }` — `/children/new` satırının HEMEN ÜSTÜNE (`:childId` yakalayıcısından önce olması ŞART).
- [ ] `routes/children/index.tsx` `actions`: `canCreate` iken `<Button variant="secondary" onClick={() => navigate('/children/import')}>{CHILDREN_METIN.iceAktar.dugme}</Button>`
  (`yeniCocuk` düğmesinin yanında; liste boşken de görünür — boş okulun ilk işi içe aktarma olabilir).
- [ ] `tests/routes/children-import.test.tsx` (children-detail harness'ı): (1) teacher → `UnauthorizedState`; (2) owner → başlık + 3 adım patikası +
  "Şablonu indir" düğmesi; (3) `fetchClasses` reddedince hata kutusu; (4) dosya seçimi (`ayristir` mock `ok` 2 satır, `importChildren` mock deneme
  `{yeni:1, atlanan:1, hatali:0, kota:{limit:150,aktif:1,kalan:149}, satirlar:[…]}`) → tablo 2 satır, rozetler "Hazır"/"Zaten kayıtlı", özet "1", düğme AÇIK;
  (5) deneme `hatali:1` → düğme kapalı + `role="status"` kilit metni; (6) yazma başarılı → sonuç metni `ozet(1,1)`; (7) boş sonuç (`ayristir` `hata/bos`) →
  `UyariKutusu` metni `dosyaHatalari.bos`. `tests/routes/children-list.test.tsx`: owner'da düğme var, teacher'da yok (2 test).
- [ ] Showcase `ice-aktar-section.tsx`: `OnizlemeTablosu` 3 fikstür satırı (hazır / hata `veliTelefon` / zaten kayıtlı + uyarı) + `SinifSecenegi` yok;
  `SECTIONS`'a `{ id: 'ice-aktar', title: 'Öğrenci İçe Aktarma (G64)', element: <IceAktarSection /> }` (kayit-formu satırından sonra).

**Kabul ölçütleri:**
1. Sonnet-A testleri: `sablon` ≥ 6, `ayristir` ≥ 12, `dogrula` ≥ 14 test yeşil; kırmızı-önce kanıtı; şablon başlık mutasyonu kırmızı (çıktı).
2. Sonnet-B testleri: `use-ice-aktar` ≥ 9, `children-import` ≥ 7, `children-list` +2 yeşil; idempotency anahtarı yeniden denemede AYNI (test 5/9 kanıtı).
3. `grep -rn "await import('exceljs')" apps/web/src/features/children/import` ≥ 1 ve `grep -rn "^import .* from 'exceljs'" apps/web/src/features/children/import` = 0
   (tip importu `import type` serbest).
4. `grep -rn "localStorage\|sessionStorage\|taslak" apps/web/src/features/children/import` = 0 (F3).
5. `router.tsx`'te `/children/import` satırı `/children/new`'dan ÖNCE (satır no kanıtı); `ChildImportPage` `lazy`.
6. `design-guard`, `turkce-yerel-guard`, `h1-parite-guard`, `appshell-lazy-guard` testleri yeşil; `/dev/showcase` bölümü kayıtlı (`SECTIONS` grep).
7. `npx tsc --noEmit`, `npm run lint` temiz; Opus `npm run build` + `npm run check:bundle` KOŞAR (Sonnet koşmaz): giriş paketi bütçe içinde, `exceljs`
   giriş paketinde DEĞİL (`dist/assets` dosya adı grep).
8. `git diff --stat` tam olarak 20 dosya (tipler.ts + 7 modül/bileşen + 5 rota/showcase + 6 test dosyası + `messages.ts` C6).
9. C6: `messages.ts` diff'i yalnız iki hunk (yorum düzeltmesi + `tavanBoyut` türetme); `tests/features/children/ice-aktar-metin-paritesi.test.ts` yeşil.

**Kapsam:** `apps/web/src/features/children/import/**`, `apps/web/src/routes/children/import.tsx`, `apps/web/src/routes/router.tsx`,
`apps/web/src/routes/children/index.tsx`, `apps/web/src/routes/dev/showcase/ice-aktar-section.tsx`, `apps/web/src/routes/dev/showcase.tsx`,
`apps/web/tests/features/children/import/**`, `apps/web/tests/routes/children-import.test.tsx`, `apps/web/tests/routes/children-list.test.tsx`,
`apps/web/src/features/children/messages.ts` (yalnız C6).
**Yasaklar:** `components/ui/` değiştirmek/eklemek (mevcut bileşenler yeter; gerekirse `engeller`e yaz); `lib/excel.ts`, `api.ts`, `@shared` değiştirmek
(B'de kapandı — eksik anahtar varsa `engeller`); `messages.ts`'te C6 dışı değişiklik; `taslak*` kullanmak; yeni Badge tone; `npm run build`.

---

## Dalga D — e2e senaryosu (1 koşu · `G64-D`) + Fable görsel turu

> **G64-D KAPANDI 2026-09-17 — koşu `wf_90e9c3a6-ba8` (3 ajan — tek Sonnet, ≈ 0,43 M token, 17,3 dk, kabul tur 0).** Fable kapısı: e2e
> `ogrenci-ice-aktar` **1 passed (6,6 s)** · vitest 21/21 (chunk + ayristir + parite) · `tsc`/lint/build temiz · `git diff --stat` tam 5 dosya.
> Commit `test(g64)` aşağıda. Opus düşük bulguları (2): (a) `grep -c "2 MB"` ölçütü fazla geniş — kalan eşleşme `foto.boyutAsimi` (G64 dışı,
> `CHILD_PHOTO_MAX_BYTES`), Sonnet kapsam yasağına uyarak dokunmadı → ölçüt yazımı dersi; (b) `ayristir-chunk.test.ts` ayırt ediciliği zayıf
> (mock etkisizleşse `xlsx.load` de aynı `okunamadi` verir) → D-1'de mock'un ateşlendiğini ölçen assert (`vi.fn` sayaç) eklenir.
>
> **Fable görsel turu (2026-09-16, Playwright MCP, demo-mudur/demo-ogretmen, 1280 + 375 × açık/koyu; 12 görüntü `.playwright-mcp/g64-*.png`):**
> işleyiş doğru — karışık dosya 5 satır: 2 hazır / 2 hatalı (tarih + telefon + vasi; sınıf bulunamadı) / 1 zaten kayıtlı + veli uyarısı ("Demo Veli"),
> kalan kota 27, düğme kilitli + `role=status`; temiz dosya → "2 öğrenci eklendi, 0 satır atlandı" (DB: 2 `child.created` + 1 `child.imported`
> {eklenen 2, atlanan 0, satir 2}; kardeş veli tek `guardians` satırı; sınıfsız çocuk tek kampüste `location_id` doldu); ikinci tur → 2 zaten
> kayıtlı, kalan kota 25, "Aktarılacak yeni satır yok."; bozuk dosya → "Dosya okunamadı…"; eksik başlık → "…eksik: Soyad."; rota değişiminde
> `beforeunload` uyarısı çıktı; 375'te `scrollWidth` 366 (sayfa kaymıyor, tablo kendi içinde kayıyor); koyu tema iki genişlikte temiz;
> öğretmen → yetkisiz. **Bulgular (kullanıcı kararı → D-1):**
> - **F-1 orta:** önizleme adımında yeni dosya seçme yolu YOK (`FileTrigger` yalnız adım 1'de ve dosya-hatası kutusunun altında); kilit metni
>   "dosyayı düzeltip yeniden yükleyin" derken kullanıcı sayfadan çıkıp (kaydedilmemiş uyarısıyla) geri gelmek zorunda — spec §1 "yeni dosya
>   seçilirse önizleme sıfırlanır" cümlesinin arayüzü eksik.
> - **F-2 düşük:** sonuç adımında patika "2/3 tamamlandı · Sonuç — sırada"; iş bitmişken 3/3 "tamamlandı" olmalı.
> - **F-3 düşük:** dosya-hatası durumunda "Dosya seç (.xlsx)" düğmesi tam genişlik (1. adımda içerik genişliği) — tutarsız.
> - **F-4 düşük:** 1. adımda "Şablonu indir" ve "Dosya seç" ikisi de birincil (yeşil); hiyerarşi yok — "Şablonu indir" ikincil olmalı.
> - **F-5 düşük (375):** hata satırı mesajları 599 px tablo genişliğinde kalıyor; okumak için yatay kaydırma gerekiyor (F5 kararı mobil kabul;
>   `colSpan` hücresine `whitespace-normal` + görünür genişlik sarması düşünülebilir).
> - **F-6 düşük:** yetkisiz açıklaması çocuk listesinin metni ("…kurucusu, yöneticisi ya da öğretmeni görüntüleyebilir") — içe aktarmaya özgü
>   metin gerekir ("Excel'den içe aktarmayı yalnızca okulun kurucusu ve yöneticisi yapabilir").

**Dosyalar (tek Sonnet yeter — Opus tek görev kartı çıkarabilir; ikinci Sonnet'e iş vermek ZORUNLU DEĞİL). Bu dalgada TEK Sonnet olduğu için
`npm run build` + `npm run test:e2e -- ogrenci-ice-aktar` Sonnet tarafından KOŞULUR (paralel build çakışması yok — bilinçli istisna):**
- `apps/web/e2e/ogrenci-ice-aktar.spec.ts` — YENİ.
- **D2 (Dalga C düşük bulguları):** `apps/web/src/features/children/messages.ts` `sablon.kurallar[]` son öğesi `${IMPORT_DOSYA_TAVAN_BYTE / (1024 * 1024)} MB`
  (tek satır) · `apps/web/src/features/children/import/ayristir.ts` `await import('exceljs')` yükleme de `try/catch` içine alınır → `{ tur: 'hata', kod: 'okunamadi' }`
  · `apps/web/tests/features/children/import/ayristir-chunk.test.ts` — YENİ (1 test: `vi.mock('exceljs', () => { throw new Error('chunk yüklenemedi') })`
  ile `dosyayiAyristir(kucukDosya)` → `okunamadi`; `import type` tsc'yi etkilemez).
- `apps/web/e2e/helpers/kurulum.ts` — `iceAktarDosyasiUret(satirlar): Promise<Buffer>` yardımcısı (exceljs, `apps/web` bağımlılığı; şablon başlıkları
  `@shared`… e2e Node bağlamı `@shared` alias'ını çözmez → başlıklar `apps/web/src/features/children/messages.ts`'ten **doğrudan relative import** ile
  okunur: `import { CHILDREN_METIN } from '../../src/features/children/messages'` — e2e dosyaları zaten `../../src/...` importu kullanıyorsa; kullanmıyorsa
  başlıklar yardımcıda LİTERAL dizi olarak tutulur ve spec'in ilk adımı indirilen şablonun 1. satırını okuyup bu diziyle `toEqual` doğrular (senkron
  bekçisi)).

- [ ] Senaryo (tek `test`): `yeniOkulKur()` → `uiGirisYap` → `/children` → "Excel'den içe aktar" → `/children/import` → `[download] = Promise.all([page.waitForEvent('download'), click('Şablonu indir')])`
  → `download.suggestedFilename()` `/^ogrenci-sablonu_\d{4}-\d{2}-\d{2}\.xlsx$/` → dosya `download.path()` exceljs ile açılır: 3 sayfa, 1. satır 16 başlık →
  fikstür `.xlsx` (2 satır: 'E2E Ali' 'Aktar' 06.05.2022 sınıf `okul.className`; 'E2E Ece' 'Aktar' 03.02.2024 sınıf boş — tek kampüs) `setInputFiles`
  (`input[type=file]` sr-only) → önizleme: 2 "Hazır" rozeti, "İçe aktar" düğmesi AÇIK (trial kotası 30, aktif 0) → "İçe aktar"
  → sonuç `ozet(2, 0)` → "Öğrenci listesine dön" → listede 'E2E Ali Aktar' ve 'E2E Ece Aktar' → **ikinci tur (K2 kanıtı):** tekrar `/children/import`,
  AYNI dosya → 2 "Zaten kayıtlı", düğme kapalı, kilit metni `kilit.bos`.
- [ ] Fable: `npm run build && npm run test:e2e -- ogrenci-ice-aktar` yeşil (yerel yığın + `functions serve`); süre raporda.

**Fable görsel turu (Playwright MCP, `npm run dev` 5173, demo-mudur):** 1280 ve 375 × açık/koyu: adım 1, adım 2 (hazır/hata/zaten kayıtlı karışık
fikstür — `apps/web/tests/features/children/import` fikstür dosyası yeniden kullanılır), kilitli düğme + status metni, adım 3, dosya hatası, yetkisiz
(demo-ogretmen). 375'te tablo yatay kaydırma sayfa gövdesini KAYDIRMAZ (`document.documentElement.scrollWidth === 375`). Bulgular D-1 dalgasına
(kullanıcı kararı).

**Kabul (G64-D):** spec dosyası var; `npx tsc --noEmit` temiz; senaryo iki turu da içerir; `yeniOkulKur` kullanılır (demo verisine bağımlılık YOK);
`npm run build && npm run test:e2e -- ogrenci-ice-aktar` yeşil (çıktı özeti + süre); D2: `kurallar[]`'da ham "2 MB" yok (`grep -c "2 MB" messages.ts` = 0),
`ayristir-chunk.test.ts` yeşil ve `await import('exceljs')` try/catch içinde (kaynak satırı); `ice-aktar-metin-paritesi` + `ayristir.test.ts` yeşil;
`git diff --stat` tam 5 dosya.
**Kapsam:** `apps/web/e2e/ogrenci-ice-aktar.spec.ts`, `apps/web/e2e/helpers/kurulum.ts`, `apps/web/src/features/children/messages.ts` (yalnız D2),
`apps/web/src/features/children/import/ayristir.ts` (yalnız D2), `apps/web/tests/features/children/import/ayristir-chunk.test.ts`.
**Yasaklar:** `global-setup.ts`, `playwright.config.ts`, diğer spec'ler; `messages.ts`/`ayristir.ts`'te D2 dışı değişiklik.

---

## Dalga D-1 — Görsel tur kusurları + Opus düşükleri (1 koşu · `G64-D1`; kullanıcı kararı "a" 2026-09-17)

> **KAPANDI 2026-09-17 — koşu `wf_1ccfcd50-c96` (4 ajan, ≈ 0,47 M token, 19,0 dk, kabul tur 0).** Fable kapısı: hedefli vitest 11 dosya /
> 128 test · `tsc`/lint temiz · bundle 247,35 KB; Opus tam paket 325 / 6044. Commit `9e9619c1`. Opus orta bulgu (rapor hijyeni): Sonnet-A'nın
> kırmızı-önce kanıtı stash kapsamıyla çelişiyordu — Opus HEAD diff'i ile kuplajı doğruladı (rapor 65 §6 #7). **Yeniden tur (Fable):** F-1 düğme
> önizlemede var ve karışık → bozuk → temiz2 geçişi onunla yapıldı · F-2 "3/3 tamamlandı" · F-3 düğme 156 px · F-4 şablon düğmesi ikincil ·
> F-5 375'te hata kutusu 320 px / sol 32 px, `scrollWidth` 366 · F-6 içe aktarmaya özgü metin. Görüntüler `.playwright-mcp/g64-d1-0[1-5]*.png`.

**Dosyalar (8; öneri Sonnet-A = sihirbaz + tablo + messages + rota + rota testi; Sonnet-B = hook + hook testi + chunk testi):**
- `apps/web/src/features/children/import/components/ice-aktar-sihirbazi.tsx` — F-1, F-3, F-4.
- `apps/web/src/features/children/import/components/onizleme-tablosu.tsx` — F-5.
- `apps/web/src/features/children/messages.ts` — F-6 (yalnız `iceAktar.yetkisiz` eklenir).
- `apps/web/src/routes/children/import.tsx` — F-6.
- `apps/web/tests/routes/children-import.test.tsx` — F-1/F-5/F-6 testleri.
- `apps/web/src/features/children/import/use-ice-aktar.ts` — F-2.
- `apps/web/tests/features/children/import/use-ice-aktar.test.tsx` — F-2 testi.
- `apps/web/tests/features/children/import/ayristir-chunk.test.ts` — Opus (b): mock sayacı.

### D1-1 — F-1 önizlemede yeni dosya (sihirbaz, adım 2)
`YuklemeAdimi`'nin son dalında (`<OnizlemeTablosu …/>` sonrası) eylem çubuğu:
```tsx
<div className="flex flex-col items-start gap-2">
  <div className="flex flex-wrap items-center gap-3">
    <Button loading={yaziliyor} disabled={kilit !== null} onClick={iceAktar}>{M.yukle.iceAktar}</Button>
    <FileTrigger variant="secondary" accept=".xlsx" onFileSelect={(file) => void dosyaSec(file)}>{M.yukle.yeniDosya}</FileTrigger>
  </div>
  {kilit ? <p role="status" …>…</p> : null}
</div>
```
`denemeHatasi` dalındaki `UyariKutusu` içine de "Yeniden dene" düğmesinin yanına aynı `FileTrigger` (`variant="secondary"`). `dosyaSec` zaten
önizlemeyi sıfırlayıp yeni dosyayı işler (hook değişmez). `M.yukle.yeniDosya` mevcut anahtar ("Yeni dosya yükle").
### D1-2 — F-3 dosya-hatası düğmesi tam genişlik
`durum.dosyaHatasi` dalında `FileTrigger` bir `<div>` ile sarılır (`flex-col` ebeveyn `items-stretch` olduğundan buton yayılıyordu; tabloya
`items-start` VERİLMEZ — tablo tam genişlik kalmalı).
### D1-3 — F-4 adım 1 düğme hiyerarşisi
`SablonAdimi`'nde `Şablonu indir` → `<Button variant="secondary" …>`; `Dosya seç` birincil kalır.
### D1-4 — F-5 hata/uyarı hücresi mobilde okunur
`onizleme-tablosu.tsx`'te iki `colSpan={7}` hücresinin içeriği `<div className="sticky left-0 max-w-xs md:max-w-none">` ile sarılır (`ul` ve
`UyariKutusu`); `max-w-xs` = 20 rem = 320 px ≤ 375'teki 334 px görünür genişlik; `md:` üstünde sınır kalkar. Rastgele ölçü YOK (Tailwind ölçek token'ı).
### D1-5 — F-6 yetkisiz metni
`messages.ts` `iceAktar` altına `yetkisiz: { baslik: 'Bu sayfayı görme yetkin yok', aciklama: "Excel'den içe aktarmayı yalnızca okulun kurucusu ve
yöneticisi yapabilir." }`; `routes/children/import.tsx` `UnauthorizedState`'e `CHILDREN_METIN.iceAktar.yetkisiz.*` verir.
### D1-6 — F-2 patika sonuç adımında 3/3
`use-ice-aktar.ts` `adimlar`: `sonuc` durumu `durum.adim === 3 ? 'tamam' : 'bekliyor'` (adım 3'te üç adım da `tamam`; `AdimPatikasi` "3/3 tamamlandı"
yazar).
### D1-7 — Opus (b) chunk testi ayırt ediciliği
`ayristir-chunk.test.ts`: `const sayac = vi.hoisted(() => ({ n: 0 }));` → `vi.mock('exceljs', () => { sayac.n += 1; throw new Error('chunk yüklenemedi'); });`
→ assert sonrası `expect(sayac.n).toBe(1)` (mock ateşlendi; hata `xlsx.load`'dan değil yüklemeden geldi).
### Testler
- `children-import.test.tsx`: (a) önizleme durumunda `getByRole('button', { name: 'Yeni dosya yükle' })` var ve dosya seçilince `dosyayiAyristir`
  ikinci kez çağrılıp tablo yeni satırlarla yenilenir; (b) hata satırı sarmalayıcısı `sticky` + `max-w-xs` sınıflarını taşır; (c) teacher →
  `iceAktar.yetkisiz.aciklama` metni görünür (eski liste metni görünmez); (d) `Şablonu indir` düğmesi `secondary` sınıfı taşır (Button `variant`
  sınıfı; `className` üzerinden `toHaveClass` yerine `not.toHaveClass(primary sınıfı)` — Button cva sınıf adları dosyadan okunur).
- `use-ice-aktar.test.tsx`: yazma başarısında `adimlar.every(a => a.durum === 'tamam')`.
**Kabul:** yukarıdaki 4 + 1 test yeşil (kırmızı-önce kanıtı); `grep -c "variant=\"secondary\"" ice-aktar-sihirbazi.tsx` ≥ 3; `grep -n "sticky left-0 max-w-xs md:max-w-none"
onizleme-tablosu.tsx` = 2; `grep -n "iceAktar.yetkisiz" routes/children/import.tsx` ≥ 2; `grep -n "vi.hoisted" ayristir-chunk.test.ts` = 1;
hedefli vitest (children-import, use-ice-aktar, ayristir-chunk, ice-aktar-metin-paritesi, design-guard, turkce-yerel-guard) yeşil; `tsc`/lint temiz;
`git diff --stat` tam 8 dosya. Fable sonra 1280/375 yeniden tur (F-1 düğme, F-2 3/3, F-3 genişlik, F-5 375'te hata metni görünür genişlikte).
**Kapsam:** 8 dosya. **Yasaklar:** `components/ui/*`; `messages.ts`'te `iceAktar.yetkisiz` dışı değişiklik; hook'ta `adimlar` dışı davranış; yeni bağımlılık; `npm run build`.

---

## Dalga E — Belgeler (Fable)

> **KAPANDI 2026-09-17** — rapor `docs/audit/65-ogrenci-toplu-ice-aktarma.md`; teknik-mimari §7.2c notu / §11.1 #35 / satır 119 / §16 / §19;
> CLAUDE.md damga `20260917100000`; yol haritası 8.2 KAPANDI; hafıza. Tam kapı: vitest 325/6044 (97,5 s), pgTAP 117/5636, build + bundle
> 247,35 KB, headers, deno, e2e 1/1, anti-pattern grep'leri temiz. **G64 KAPANDI.** Toplam yerel commit (G61 16 + G64 13) = 29, push YOK.

- [ ] `docs/audit/65-ogrenci-toplu-ice-aktarma.md`: §1 özet · §2 commit tablosu · §3 Workflow koşu istatistikleri · §4 perf ölçümü (A4) + e2e süresi ·
  §5 görsel tur · §6 kapsam dışı devirler (spec §8 + Opus düşükleri) · §7 dersler · §8 kapanış kapısı (tsc/lint/vitest tam/build/bundle/pgTAP tam/deno/e2e).
- [ ] `teknik-mimari.md`: §7.2c `child.imported` açıklama notu (özet kayıt, `entity_type='organization'`) · §11.1 #35 satırı `✅ G64 (2026-09-…)` + "papaparse
  yerine exceljs okuma; CSV yok" · satır 119 tablosu `papaparse` → "KULLANILMADI — G64 exceljs okur" · §16'ya cümle (dosya sunucuya gitmez, tarayıcı deposuna
  yazılmaz) · §19 karar satırı.
- [ ] `CLAUDE.md` damga notu: "bugün: `20260917100000`'den sonra".
- [ ] Yol haritası 8.2 KAPANDI + Faz 8 tablosu notu; hafıza `kalan-isler-yol-haritasi` + yeni `g64-ogrenci-toplu-ice-aktarma`.
- [ ] Tam kapı (Faz 9): `npm run build` · `npm run lint` · `npm run test` · `check:bundle` · `supabase test db` · deno · anti-pattern grep'leri.

---

## Workflow çağrıları (Fable; her biri temiz ağaçta)

```
G64-A: { gorev: "G64-A", plan: "<bu dosya> Dalga A", kabul: [A 1-7], kapsam: [A kapsam 6 yol], yasaklar: [A yasaklar] }
G64-B: { gorev: "G64-B", …, kapsam: [B kapsam 8 yol] }
G64-C: { gorev: "G64-C", …, kapsam: [C kapsam 9 önek] }
G64-D: { gorev: "G64-D", …, kapsam: [2 dosya] }
```
Fable her koşudan sonra: hedefli vitest + tsc + lint + build + bundle (+ A'da pgTAP tam, B/D'de deno/e2e) → Türkçe Conventional Commit
(`feat(g64): …`, `test(g64): …`, `docs(g64): …`) + `Co-Authored-By` trailer. Push YOK (toplu push politikası).

## Öz-denetim (Fable, plan yazımı sonrası)

- Spec kapsama: §1 akış → C4/C5 · §2 şablon/doğrulama → C1-C3 + B1/B2 · §3 RPC → A1/A2 · §4 EF → B4 · §5 istemci modülleri/katalog → B3/C + A3 ·
  §6 hata durumları → C4 (toast/yenile/yeniden deneme), C5 (kutu metinleri) · §7 testler → A2/B/C/D · §8 kapsam dışı → yasaklar · §9 dalgalar → A-E ·
  §10 docs → E. Boşluk yok.
- Tip tutarlılığı: `ImportRpcRow`/`ImportDenemeSonucu`/`ImportYazmaSonucu` (shared) ↔ `importChildren` dönüşü ↔ `tipler.ts` ↔ hook; `IceAktarHataKodu` 18
  kod ↔ `hatalar` haritası ↔ parite testi; `SinifSecenegi` C1/C5; `workbookIndir` B3 ↔ C1; `childrenKeys.all` B3 ↔ C4.
- Yer tutucu taraması: "TBD/TODO/uygun şekilde" yok; her test listesi somut girdi/çıktı verir.
