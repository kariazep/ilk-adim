# G45 Faz 1 — Evrak Takibi Veri Modeli Uygulama Planı

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Okulun kendi belge kataloğunu yönetebildiği, belgelerin dört durumlu izlendiği,
eksik ve geciken belgelerin tek bir SQL tanımından hesaplandığı veri katmanını kurmak.

**Architecture:** Yeni `document_catalog` tablosu org düzeyinde belge setini taşır ve
`child_documents` ona bileşik dış anahtarla bağlanır — böylece bugün dört ayrı yerde elle
senkron tutulan slug listesi tek doğruluk noktasına iner. Uyum hesabı (eksik / geciken /
tamamlanma) yalnız `get_document_compliance` içinde yaşar; ekran da zil sayacı da onu okur.
Veli görünürlüğü RLS policy'siyle değil `SECURITY DEFINER` okuma RPC'siyle sağlanır, böylece
mevcut "veli evrak matrisini göremez" bekçisi dokunulmadan geçerli kalır ve dosya yolu veliye
hiç dönmez.

**Tech Stack:** PostgreSQL 15 (Supabase) · plpgsql `SECURITY DEFINER` RPC'ler · RLS ·
pgTAP · Deno Edge Function · TypeScript + zod (`packages/shared`) · vitest.

**Spec:** `docs/superpowers/specs/2026-09-03-g45-evrak-takibi-design.md`
(kullanıcı kararları K-G45-1..8, mimari kararlar E1..E13 — plan bunlara atıfla ilerler).

**Faz:** Bu plan üç fazlı G45 serisinin **birincisidir**. Faz 2 (personel yüzeyleri) ve
Faz 3 (sihirbaz + veli yüzeyi + hatırlatma bağları) bu faz kapandıktan **sonra**, gerçek RPC
çıktıları görülerek yazılır. Bu faz tek başına test edilebilir ve tamamlandığında mevcut
`/documents` ekranı bozulmadan çalışmaya devam eder.

## Global Constraints

- **Dal politikası:** TÜM iş doğrudan `dev`'de; feature dalı AÇILMAZ; her görev kendi
  commit'iyle kapanır; yeni göreve TEMİZ çalışma ağacıyla başlanır; PUSH YOK (kullanıcı
  "şimdi push et" demeden).
- **Commit:** tip İngilizce (`feat|fix|docs|test|refactor|chore`), gövde Türkçe, `G45` öneki;
  trailer `Co-Authored-By: Claude Opus 5 (1M context) <noreply@anthropic.com>`.
  `git add` HER commit'te dosya-dosya yazılır, dizin-geneli `git add` YOK.
- **Migration damgası:** dizindeki en büyük damga bugün `20260901180000`. Bu plandaki damgalar
  `20260903100000`'den başlar ve artar. Küçük damga `db push`te sessizce ATLANIR.
- **Her migration dosyasının başına geri alma (rollback) SQL'i yorum olarak yazılır.**
- **Grant modeli (G40):** yeni tablo/sequence "kimse erişemez" doğar → hak AÇIKÇA `grant`
  edilir. Yeni fonksiyon PUBLIC EXECUTE ile doğar → her fonksiyon migration'ı
  `revoke all on function public.<ad>(<imza>) from public, anon, authenticated;` üçlüsünü
  yazmak ZORUNDADIR. `service_role` üçlüye dâhil değildir; yalnız-DEFINER-içi saf yardımcı
  fonksiyonlarda ondan da açıkça revoke edilir.
- **Her yeni RLS'li tabloya ZORUNLU iki ek:** `mfa_aal2_kapisi` RESTRICTIVE policy
  (`66_mfa_aal_politika.sql` assert #11 kör-taraması) ve `destek_yazma_bekci` statement
  trigger (`90_g38_destek_oturumu.sql` assert #53). G25/G38 DO-döngüleri yeni tabloyu
  KAPSAMAZ, açıkça yazılır.
- **Yeni policy'de literal rol YASAK:** `public.role_can(coalesce(public.current_role(...), ''), '<anahtar>')`
  kullanılır. `86_g34_roller.sql` assert #12 literal-rol policy sayacını **22**'de donduruyor.
- **`create or replace` ile imza değiştirilmez** (OVERLOAD + PostgREST 42725) →
  `drop function if exists public.<ad>(<eski imza>);` + `create function`.
- **CHECK yazımı:** `col is not null and col in (...)` — çıplak `in` NULL'da ihlal saymaz.
- **Bileşik FK'de `on delete set null` YASAK** (`organization_id`'yi de null'lamaya çalışır,
  23502) — `no action` / `restrict` / `cascade`.
- **Yerel Supabase komutları sürüme pinli koşulur:** `npx -y supabase@2.116.0 …`
  (`start`, `db reset`, `test db`, `status`). Pin'siz `npx supabase` yasak.
- **npm komutları `apps/web` içinde koşar** (kökte package.json YOK): `cd e:/Proje/Kayıt/apps/web`.
- **Yeni npm paketi YOK.**
- **Audit:** `audit_log.action` serbest metin yasak; yeni anahtar önce
  `packages/shared/src/audit-actions.ts` kataloğuna eklenir, sonra migration'da literal olarak
  yazılır (vitest katalog testi migration literallerini tarar). `format()` ile dinamik action
  ÜRETİLMEZ. Diff'te PII yok: dosya yolu/adı, veli adı/telefonu, not içeriği yazılmaz.
- **Kapsam:** görev kartının Files bölümü dışına ÇIKILMAZ; ilgisiz hata görülürse
  "Kapsam dışı bulgular" başlığında raporlanır.
- **Plandaki satır numaraları YAKLAŞIKTIR** — dosyaya dokunmadan önce `grep -n` ile teyit
  edilir; kod bloklarındaki içerik bağlayıcıdır.
- **Test dili:** pgTAP açıklamaları ve vitest `describe`/`it` adları Türkçe.

---

## Kilit kararlar (KK)

| # | Karar | Gerekçe |
|---|---|---|
| KK1 | Katalog satırları `after insert on organizations` trigger'ıyla doğar. pgTAP fikstürleri `insert into organizations` yaptığı için katalog satırları **kendiliğinden** oluşur ve `34_child_documents.sql`'in doğrudan-insert fikstürü (`anne-foto`, `baba-foto`, `asi-karti`) FK'yi sağlar. | Fikstürlere elle katalog insert'i eklemek 30+ pgTAP dosyasına dokunmak demekti. Trigger bunu bedava çözer. |
| KK2 | FK, backfill'den **sonra** ayrı bir `alter table` ile eklenir (Görev 2), tablo yaratılırken değil. | Mevcut `child_documents` satırları katalog satırları doğmadan yetim kalırdı. |
| KK3 | `is_submitted` kolonu **düşürülmez**; `set_child_document` v2 onu `durum`dan türetip senkron tutar. | EF `finalize`, mevcut 31 pgTAP assert'i ve okuma yolları kırılmaz. Düşürme ayrı temizlik kartına devredilir. |
| KK4 | `aktif_egitim_yili()` `stable` olarak işaretlenir (spec'te `immutable` yazıyordu). | `now()` çağırdığı için `immutable` yanlış olur ve planlayıcı sonucu önbelleğe alabilir. Spec §5.3 bu sapmayı zaten öngörüyor; Görev 11'de spec düzeltilir. |
| KK5 | `get_document_compliance` ve `get_guardian_documents` `jsonb` döner (tablo değil). | Mevcut `get_pending_counts` ve G43 liste RPC'leri aynı kalıpta; istemci tarafı `functions.invoke` değil `supabase.rpc()` ile tüketir. |
| KK6 | Uyum hesabının çekirdeği `public.evrak_gerekli_mi(...)` ve `public.evrak_eksik_mi(...)` saf yardımcılarına DEĞİL, tek bir CTE'ye yazılır ve `get_document_compliance` ile `get_pending_counts` bu CTE'yi **birebir kopyalar**. | Repo kalıbı (rıza yazıcılarının inline kopyası, `71_g26_dortlu_bekci` emsali): DEFINER içinden başka DEFINER çağırmak yerine ifade kopyalanır ve bir bekçi testi kopyaların aynı olduğunu kilitler. |
| KK7 | `riza_yok` hata kodu EF'te 403'e eşlenir; RPC tarafında **kullanılmaz** (toggle rıza kapısız). | Spec E9: kapı yalnız gerçekten PHI üreten dosya yoluna konur. |
| KK8 | `children.special_education` backfill'i yalnız `applications.child_id` üzerinden yapılır; `child_health_profiles.special_condition` metnine BAKILMAZ. | Serbest metin, rıza kapılı ve yanlış-pozitif üretir (spec E6). |

---

## Dosya haritası

| Dosya | İşlem | Görev |
|---|---|---|
| `packages/shared/src/audit-actions.ts` | `document_catalog.updated` eklenir | 1 |
| `supabase/migrations/20260903100000_g45_evrak_katalog_sema.sql` | Oluştur — tablo, RLS, bekçiler, grant, trigger, backfill | 1 |
| `supabase/tests/database/100_g45_evrak_katalog.sql` | Oluştur — yapı/RLS/izolasyon/trigger/backfill assert'leri | 1 |
| `supabase/migrations/20260903110000_g45_child_documents_v2.sql` | Oluştur — kolonlar, CHECK'ler, FK, `children.special_education`, backfill | 2 |
| `supabase/tests/database/34_child_documents.sql` | Genişlet — durum/FK/senkron assert'leri | 2 |
| `supabase/migrations/20260903120000_g45_yardimci_ve_toggle.sql` | Oluştur — `aktif_egitim_yili`, `set_child_document` v2 | 3 |
| `supabase/migrations/20260903130000_g45_uyum_rpc.sql` | Oluştur — `get_document_compliance`, `get_guardian_documents` | 4 |
| `supabase/tests/database/101_g45_uyum.sql` | Oluştur — uyum/koşul/gecikme/veli assert'leri | 4 |
| `supabase/migrations/20260903140000_g45_katalog_rpc.sql` | Oluştur — `save_document_catalog`, `delete_document_catalog` | 5 |
| `supabase/migrations/20260903150000_g45_sayac_ve_kayit.sql` | Oluştur — `get_pending_counts` + `enroll_application` + `upsert_child_with_guardians` | 6 |
| `supabase/migrations/20260903160000_g45_prereg_katalog.sql` | Oluştur — `get_prereg_form` katalog bağı | 7 |
| `supabase/tests/database/84_g30_on_kayit.sql` | Güncelle — sabit altı-slug assert'i | 7 |
| `supabase/functions/manage-child-documents/index.ts` | Değiştir — katalog + rıza kapısı, `riza_yok` | 8 |
| `apps/web/tests/functions/evrak-riza-kapisi.test.ts` | Oluştur | 8 |
| `packages/shared/src/documents.ts` | Değiştir — E13 sadeleşmesi, dokuz slug | 9 |
| `apps/web/src/features/documents/api.ts` | Değiştir — RPC sarmalayıcıları, tipler | 9 |
| `apps/web/src/features/documents/messages.ts` | Değiştir — `DOCUMENT_META` kaldırılır, `riza_yok` eklenir | 9 |
| `apps/web/tests/shared/documents.test.ts` · `tests/features/documents-api.test.ts` | Güncelle | 9 |
| `apps/web/tests/excel.test.tsx` · `tests/features/resmi-yazi.test.tsx` · `tests/print-alanlari.test.tsx` · `tests/routes/documents.test.tsx` | Güncelle — `Record<string, …>` | 9 |
| `teknik-mimari.md` · `docs/superpowers/specs/2026-09-03-g45-evrak-takibi-design.md` | Güncelle | 10 |

---

## Görev 1: `document_catalog` tablosu ve varsayılan set

**Files:**
- Create: `supabase/migrations/20260903100000_g45_evrak_katalog_sema.sql`
- Create: `supabase/tests/database/100_g45_evrak_katalog.sql`
- Modify: `packages/shared/src/audit-actions.ts`

**Interfaces:**
- Produces: `public.document_catalog` tablosu (kolonlar: `organization_id`, `doc_type`,
  `etiket`, `kisa_etiket`, `aciklama`, `zorunluluk`, `kosul`, `yenileme`, `son_tarih_gun`,
  `dosya_izinli`, `sistem_turu`, `aktif`, `sira`, `updated_by`, `created_at`, `updated_at`);
  `public.create_default_document_catalog()` trigger fonksiyonu;
  audit anahtarı `document_catalog.updated`.

- [ ] **Step 1: Audit anahtarını kataloğa ekle**

`packages/shared/src/audit-actions.ts` içinde belge ile ilgili anahtarların bulunduğu bloğu
`grep -n "child_document.updated" packages/shared/src/audit-actions.ts` ile bul ve hemen
altına ekle:

```ts
  'document_catalog.updated',
```

- [ ] **Step 2: pgTAP testini yaz (kırmızı olacak)**

`supabase/tests/database/100_g45_evrak_katalog.sql` oluştur:

```sql
-- G45 Faz 1 Görev 1 — document_catalog tablosu, varsayılan set ve yeni-org
-- trigger'ı. İskelet: 34_child_documents.sql (iki-org + rol-daraltmalı RLS +
-- grant-seviyesi değişmezlik kalıbı).

begin;
create extension if not exists pgtap with schema extensions;
select plan(18);

insert into auth.users (instance_id, id, aud, role, email) values
  ('00000000-0000-0000-0000-000000000000','aaaaa100-0000-0000-0000-000000000001','authenticated','authenticated','owner-a100@test.local'),
  ('00000000-0000-0000-0000-000000000000','bbbbb100-0000-0000-0000-000000000001','authenticated','authenticated','teacher-a100@test.local'),
  ('00000000-0000-0000-0000-000000000000','ccccc100-0000-0000-0000-000000000001','authenticated','authenticated','parent-a100@test.local'),
  ('00000000-0000-0000-0000-000000000000','ddddd100-0000-0000-0000-000000000001','authenticated','authenticated','owner-b100@test.local');

insert into organizations (id, name, slug) values
  ('10010101-1010-1010-1010-101010101011','Okul A100','okul-a100-test'),
  ('10010101-1010-1010-1010-101010101012','Okul B100','okul-b100-test');

insert into organization_members (organization_id, user_id, role) values
  ('10010101-1010-1010-1010-101010101011','aaaaa100-0000-0000-0000-000000000001','owner'),
  ('10010101-1010-1010-1010-101010101011','bbbbb100-0000-0000-0000-000000000001','teacher'),
  ('10010101-1010-1010-1010-101010101011','ccccc100-0000-0000-0000-000000000001','parent'),
  ('10010101-1010-1010-1010-101010101012','ddddd100-0000-0000-0000-000000000001','owner');

-- ── Yapı ────────────────────────────────────────────────────────────
select has_table('public','document_catalog','document_catalog tablosu var');                            -- 1
select is(
  (select c.relrowsecurity from pg_class c join pg_namespace n on n.oid=c.relnamespace
   where n.nspname='public' and c.relname='document_catalog'),
  true, 'document_catalog RLS açık');                                                                     -- 2
select col_is_pk('public','document_catalog',array['organization_id','doc_type'],
  'birincil anahtar (organization_id, doc_type)');                                                        -- 3

-- ── Yeni-org trigger'ı: dokuz varsayılan satır ──────────────────────
select is(
  (select count(*)::int from document_catalog where organization_id='10010101-1010-1010-1010-101010101011'),
  9, 'yeni org dokuz varsayılan belge türüyle doğar');                                                     -- 4
select is(
  (select count(*)::int from document_catalog
   where organization_id='10010101-1010-1010-1010-101010101011' and zorunluluk='zorunlu'),
  5, 'beş tür zorunlu doğar');                                                                             -- 5
select is(
  (select zorunluluk from document_catalog
   where organization_id='10010101-1010-1010-1010-101010101011' and doc_type='ram-heyet-raporu'),
  'kosullu', 'RAM raporu koşullu doğar');                                                                  -- 6
select is(
  (select kosul from document_catalog
   where organization_id='10010101-1010-1010-1010-101010101011' and doc_type='ram-heyet-raporu'),
  'ozel_egitim', 'RAM raporunun koşulu ozel_egitim');                                                      -- 7
select is(
  (select dosya_izinli from document_catalog
   where organization_id='10010101-1010-1010-1010-101010101011' and doc_type='asi-karti'),
  false, 'aşı kartında tarama varsayılan olarak kapalı');                                                  -- 8
select is(
  (select count(*)::int from document_catalog
   where organization_id='10010101-1010-1010-1010-101010101011' and aktif=false),
  3, 'üç eski tür pasif doğar');                                                                           -- 9
select is(
  (select bool_and(sistem_turu) from document_catalog
   where organization_id='10010101-1010-1010-1010-101010101011'),
  true, 'varsayılan setin tamamı sistem türüdür');                                                         -- 10

-- ── CHECK'ler ───────────────────────────────────────────────────────
select throws_ok($$
  insert into document_catalog (organization_id, doc_type, etiket, kisa_etiket, zorunluluk)
  values ('10010101-1010-1010-1010-101010101011','gecersiz-tur','Etiket','Kısa','yok-boyle')
$$, '23514', null, 'bilinmeyen zorunluluk değeri CHECK ile reddedilir');                                   -- 11
select throws_ok($$
  insert into document_catalog (organization_id, doc_type, etiket, kisa_etiket, zorunluluk, kosul)
  values ('10010101-1010-1010-1010-101010101011','kosulsuz-tur','Etiket','Kısa','kosullu',null)
$$, '23514', null, 'koşullu tür koşulsuz eklenemez');                                                      -- 12
select throws_ok($$
  insert into document_catalog (organization_id, doc_type, etiket, kisa_etiket, zorunluluk, kosul)
  values ('10010101-1010-1010-1010-101010101011','fazla-kosul','Etiket','Kısa','zorunlu','ozel_egitim')
$$, '23514', null, 'zorunlu türe koşul yazılamaz');                                                        -- 13
select throws_ok($$
  insert into document_catalog (organization_id, doc_type, etiket, kisa_etiket)
  values ('10010101-1010-1010-1010-101010101011','BUYUK-HARF','Etiket','Kısa')
$$, '23514', null, 'slug biçimi (küçük harf, tire) zorunlu');                                              -- 14

-- ── RLS: izolasyon ve rol ───────────────────────────────────────────
set local role authenticated;
set local request.jwt.claims = '{"sub":"aaaaa100-0000-0000-0000-000000000001","role":"authenticated"}';
select is((select count(*)::int from document_catalog), 9,
  'owner yalnız kendi okulunun kataloğunu görür (B okulunu görmez)');                                      -- 15

set local request.jwt.claims = '{"sub":"bbbbb100-0000-0000-0000-000000000001","role":"authenticated"}';
select is((select count(*)::int from document_catalog), 9,
  'öğretmen kataloğu okuyabilir (documents.manage)');                                                      -- 16

set local request.jwt.claims = '{"sub":"ccccc100-0000-0000-0000-000000000001","role":"authenticated"}';
select is((select count(*)::int from document_catalog), 0,
  'veli katalogda HİÇBİR satır görmez');                                                                   -- 17

reset role;
-- ── Kör-tarama bekçilerinin beklediği iki ek ────────────────────────
select is(
  (select count(*)::int from pg_policies
   where schemaname='public' and tablename='document_catalog' and policyname='mfa_aal2_kapisi'),
  1, 'mfa_aal2_kapisi RESTRICTIVE policy var');                                                            -- 18

select * from finish();
rollback;
```

- [ ] **Step 3: Testi çalıştır, kırmızı olduğunu gör**

```bash
cd e:/Proje/Kayıt
npx -y supabase@2.116.0 test db
```

Beklenen: `100_g45_evrak_katalog.sql` başarısız — `relation "document_catalog" does not exist`.

- [ ] **Step 4: Migration'ı yaz**

`supabase/migrations/20260903100000_g45_evrak_katalog_sema.sql`:

```sql
-- G45 Faz 1 Görev 1 — Belge kataloğu (spec K-G45-3, E1, E2, E13).
--
-- GERİ ALMA (rollback):
--   drop trigger if exists org_default_document_catalog on public.organizations;
--   drop function if exists public.create_default_document_catalog();
--   drop table if exists public.document_catalog;
--
-- NEDEN: bugün belge slug listesi DÖRT yerde elle senkron tutuluyor (tablo
-- CHECK'i, set_child_document whitelist'i, Edge Function kopyası, @shared
-- listesi). Katalog bu listeyi org düzeyinde tek doğruluk noktasına indirir ve
-- okulun kendi belge setini (zorunluluk, son tarih, yıllık yenileme, tarama
-- izni) yönetmesini sağlar. child_documents'ın bu tabloya bileşik FK'si Görev
-- 2'de, backfill'den SONRA eklenir (E2/KK2).

create table public.document_catalog (
  organization_id uuid not null references public.organizations(id) on delete cascade,
  doc_type        text not null,
  etiket          text not null,
  kisa_etiket     text not null,
  aciklama        text,
  zorunluluk      text not null default 'zorunlu',
  kosul           text,
  yenileme        text not null default 'tek_seferlik',
  son_tarih_gun   integer not null default 30,
  dosya_izinli    boolean not null default true,
  sistem_turu     boolean not null default false,
  aktif           boolean not null default true,
  sira            integer not null default 0,
  updated_by      uuid references auth.users(id),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  primary key (organization_id, doc_type),
  constraint document_catalog_doc_type_check
    check (doc_type is not null and doc_type ~ '^[a-z0-9-]{3,40}$'),
  constraint document_catalog_zorunluluk_check
    check (zorunluluk is not null and zorunluluk in ('zorunlu', 'kosullu', 'istege_bagli')),
  constraint document_catalog_kosul_check
    check (
      (zorunluluk = 'kosullu' and kosul is not null and kosul in ('ozel_egitim'))
      or (zorunluluk <> 'kosullu' and kosul is null)
    ),
  constraint document_catalog_yenileme_check
    check (yenileme is not null and yenileme in ('tek_seferlik', 'yillik')),
  constraint document_catalog_son_tarih_check
    check (son_tarih_gun >= 0 and son_tarih_gun <= 365),
  constraint document_catalog_etiket_check
    check (length(btrim(etiket)) between 2 and 80),
  constraint document_catalog_kisa_etiket_check
    check (length(btrim(kisa_etiket)) between 2 and 20),
  constraint document_catalog_aciklama_check
    check (aciklama is null or length(aciklama) <= 300)
);

create index document_catalog_org_idx on public.document_catalog (organization_id);

create trigger set_updated_at before update on public.document_catalog
  for each row execute function public.set_updated_at();

-- ── RLS ─────────────────────────────────────────────────────────────
alter table public.document_catalog enable row level security;

-- Literal rol YAZILMAZ (86_g34 assert #12 sayacı 22'de dondurulmuş).
create policy document_catalog_staff_select on public.document_catalog for select
  using (
    organization_id in (select public.current_org_ids())
    and public.role_can(coalesce(public.current_role(organization_id), ''), 'documents.manage')
  );

-- Kör-tarama bekçisi 1/2: 66_mfa_aal_politika.sql assert #11
create policy mfa_aal2_kapisi on public.document_catalog as restrictive to authenticated
  using (
    coalesce((select auth.jwt() ->> 'aal'), 'aal1') = 'aal2'
    or not (select public.mfa_dogrulanmis_faktor_var())
  );

-- Kör-tarama bekçisi 2/2: 90_g38_destek_oturumu.sql assert #53
create trigger destek_yazma_bekci
  before insert or update or delete or truncate on public.document_catalog
  for each statement execute function public.destek_yazma_bekci();

-- ── Grant (G40) ─────────────────────────────────────────────────────
-- Yazma yalnız DEFINER RPC üzerinden (Görev 5); authenticated'a insert/update
-- VERİLMEZ — 95_g40 assert #8'in dokuz kalemlik sabit listesi değişmez.
revoke all on table public.document_catalog from public, anon, authenticated;
grant select on table public.document_catalog to authenticated;
grant select, insert, update, delete on table public.document_catalog to service_role;

-- ── Varsayılan set: tek kaynak, üç tüketici ─────────────────────────
-- Dokuz satırlık liste YALNIZ burada yaşar; trigger de backfill de bu
-- fonksiyonu çağırır. Etiket ve kisa_etiket değerleri bugün koddaki
-- DOCUMENT_TYPE_ETIKETLERI ve DOCUMENT_META sözlüklerinden BİREBİR tohumlanır
-- (E13) — ekrandaki metinler değişmez, yalnız kaynakları koddan veritabanına
-- taşınır.
create or replace function public.create_default_document_catalog_for(p_org uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.document_catalog
    (organization_id, doc_type, etiket, kisa_etiket, aciklama,
     zorunluluk, kosul, yenileme, son_tarih_gun, dosya_izinli, sistem_turu, aktif, sira)
  values
    (p_org, 'acil-durum-formu', 'Acil Durumlarda Başvuru Formu', 'Acil Form',
     'Acil durumlarda başvuru formu ve iletişim bilgileri',
     'zorunlu', null, 'yillik', 30, true, true, true, 10),
    (p_org, 'veli-sozlesmesi', 'Okul Öncesi Veli Sözleşmesi', 'Sözleşme',
     'Okul Öncesi Eğitim Veli Sözleşmesi ıslak imzalı nüshası',
     'zorunlu', null, 'yillik', 30, true, true, true, 20),
    (p_org, 'ogrenci-bilgi-formu', 'Öğrenci Bilgi Formu', 'Öğr. Formu',
     'Detaylı öğrenci gelişim ve bilgi formu',
     'zorunlu', null, 'yillik', 30, true, true, true, 30),
    (p_org, 'asi-karti', 'Çocuk Aşı Kartı', 'Aşı Kartı',
     'Öğrencinin güncel aşı kartı',
     'zorunlu', null, 'tek_seferlik', 30, false, true, true, 40),
    (p_org, 'ram-heyet-raporu', 'RAM Özel Eğitim Değerlendirme Kurulu Raporu', 'RAM Raporu',
     'Kaynaştırma kararı ve BEP için gerekir; kayıt önkoşulu değildir',
     'kosullu', 'ozel_egitim', 'tek_seferlik', 60, false, true, true, 50),
    (p_org, 'kvkk-onayi', 'KVKK Açık Rıza Onayı', 'KVKK',
     'Kişisel Verileri Koruma Kanunu Açık Rıza ve Aydınlatma Metni onayı',
     'zorunlu', null, 'tek_seferlik', 30, true, true, true, 60),
    (p_org, 'anne-foto', 'Anne Vesikalık Fotoğrafı', 'Anne Foto',
     '1 adet anne vesikalık fotoğrafı',
     'istege_bagli', null, 'tek_seferlik', 30, true, true, false, 70),
    (p_org, 'baba-foto', 'Baba Vesikalık Fotoğrafı', 'Baba Foto',
     '1 adet baba vesikalık fotoğrafı',
     'istege_bagli', null, 'tek_seferlik', 30, true, true, false, 80),
    (p_org, 'ucuncu-kisi-teslim', 'Teslim Alacak Kişi Beyanı', '3. Kişi',
     'Öğrenciyi teslim almaya yetkili kişi kimlik ve fotoğraf beyanı',
     'istege_bagli', null, 'tek_seferlik', 30, true, true, false, 90)
  on conflict (organization_id, doc_type) do nothing;
end;
$$;

-- Yalnız-DEFINER-içi saf yardımcı → service_role'den de revoke (dar duruş, G40).
revoke all on function public.create_default_document_catalog_for(uuid)
  from public, anon, authenticated, service_role;

create or replace function public.create_default_document_catalog()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public.create_default_document_catalog_for(new.id);
  return new;
end;
$$;

revoke all on function public.create_default_document_catalog()
  from public, anon, authenticated, service_role;

create trigger org_default_document_catalog
  after insert on public.organizations
  for each row execute function public.create_default_document_catalog();

-- ── Mevcut org'lar için backfill ────────────────────────────────────
-- Trigger yalnız yeni org'ları kapsar; bugünkü kiracılar burada doldurulur.
do $$
declare
  v_org record;
begin
  for v_org in select id from public.organizations loop
    perform public.create_default_document_catalog_for(v_org.id);
  end loop;
end;
$$;
```

- [ ] **Step 5: Testi çalıştır, yeşil olduğunu gör**

```bash
cd e:/Proje/Kayıt
npx -y supabase@2.116.0 db reset
npx -y supabase@2.116.0 test db
```

Beklenen: `100_g45_evrak_katalog.sql` 18/18 PASS; diğer tüm pgTAP dosyaları da PASS
(özellikle `66_mfa_aal_politika.sql`, `90_g38_destek_oturumu.sql`, `86_g34_roller.sql`,
`95_g40_grant_paritesi.sql`).

- [ ] **Step 6: Audit katalog testini çalıştır**

```bash
cd e:/Proje/Kayıt/apps/web
npx vitest run tests/shared/audit-actions.test.ts
```

Beklenen: PASS.

- [ ] **Step 7: Commit**

```bash
cd e:/Proje/Kayıt
git add supabase/migrations/20260903100000_g45_evrak_katalog_sema.sql
git add supabase/tests/database/100_g45_evrak_katalog.sql
git add packages/shared/src/audit-actions.ts
git commit -F - <<'EOF'
feat(evrak): G45 Görev 1 — org düzeyi belge kataloğu tablosu

document_catalog tablosu (organization_id, doc_type) bileşik anahtarla; okul
belge setini zorunluluk, koşul, yenileme, son tarih ve tarama izniyle yönetir.
Dokuz varsayılan tür yeni org'da trigger ile doğar, mevcut org'lar backfill
edilir. Etiketler koddaki sözlüklerden birebir tohumlandı (E13).

RLS açık, yalnız documents.manage okur; yazma DEFINER RPC'ye bırakıldı.
mfa_aal2_kapisi policy'si ve destek_yazma_bekci trigger'ı açıkça eklendi.

Co-Authored-By: Claude Opus 5 (1M context) <noreply@anthropic.com>
EOF
```

---

## Görev 2: `child_documents` durum modeli ve katalog bağı

**Files:**
- Create: `supabase/migrations/20260903110000_g45_child_documents_v2.sql`
- Modify: `supabase/tests/database/34_child_documents.sql` (plan sayısı 31 → 38)

**Interfaces:**
- Consumes: Görev 1'in `document_catalog` tablosu ve dolu varsayılan seti.
- Produces: `child_documents.durum` (`bekleniyor|teslim_edildi|onaylandi|duzeltme_istendi`),
  `teslim_tarihi`, `son_tarih`, `not_metni`, `donem`, `onaylayan`, `onay_tarihi`;
  `child_documents_catalog_fk`; `children.special_education boolean not null default false`.

- [ ] **Step 1: Mevcut pgTAP dosyasının plan sayısını ve son assert numarasını doğrula**

```bash
cd e:/Proje/Kayıt
grep -n "select plan(" supabase/tests/database/34_child_documents.sql
tail -20 supabase/tests/database/34_child_documents.sql
```

Beklenen: `select plan(31);` ve son assert numarası 31.

- [ ] **Step 2: Yeni assert'leri yaz (kırmızı olacak)**

`supabase/tests/database/34_child_documents.sql` içinde `select plan(31);` satırını
`select plan(38);` yap ve `select * from finish();` satırının HEMEN ÜSTÜNE ekle:

```sql
-- ════════════════════════════════════════════════════════════════════
-- (32)-(38) G45: durum modeli, katalog FK'si, is_submitted senkronu,
-- children.special_education.
-- ════════════════════════════════════════════════════════════════════
select has_column('public','child_documents','durum','durum kolonu var');                                 -- 32
select has_column('public','child_documents','son_tarih','son_tarih kolonu var');                         -- 33
select has_column('public','children','special_education','children.special_education kolonu var');       -- 34

select throws_ok($$
  insert into child_documents (organization_id, child_id, doc_type, durum)
  values ('34101010-1010-1010-1010-101010101011','34401000-0000-0000-0000-000000000002',
          'kvkk-onayi','yok-boyle-durum')
$$, '23514', null, 'bilinmeyen durum değeri CHECK ile reddedilir');                                       -- 35

select throws_ok($$
  insert into child_documents (organization_id, child_id, doc_type, durum, not_metni)
  values ('34101010-1010-1010-1010-101010101011','34401000-0000-0000-0000-000000000002',
          'kvkk-onayi','duzeltme_istendi',null)
$$, '23514', null, 'duzeltme_istendi durumu not olmadan yazılamaz');                                      -- 36

select throws_ok($$
  insert into child_documents (organization_id, child_id, doc_type)
  values ('34101010-1010-1010-1010-101010101011','34401000-0000-0000-0000-000000000002',
          'katalogda-olmayan-tur')
$$, '23503', null, 'katalogda olmayan belge türü FK ile reddedilir');                                     -- 37

select is(
  (select count(*)::int from child_documents cd
   where cd.is_submitted <> (cd.durum in ('teslim_edildi','onaylandi'))),
  0, 'is_submitted ile durum her satırda tutarlı');                                                        -- 38
```

- [ ] **Step 3: Testi çalıştır, kırmızı olduğunu gör**

```bash
cd e:/Proje/Kayıt
npx -y supabase@2.116.0 test db
```

Beklenen: `34_child_documents.sql` başarısız — `column "durum" does not exist`.

- [ ] **Step 4: Migration'ı yaz**

`supabase/migrations/20260903110000_g45_child_documents_v2.sql`:

```sql
-- G45 Faz 1 Görev 2 — child_documents dört durumlu yaşam döngüsü + katalog
-- bağı + children.special_education (spec K-G45-7, E1, E6, KK2, KK3).
--
-- GERİ ALMA (rollback):
--   alter table public.child_documents drop constraint child_documents_catalog_fk;
--   alter table public.child_documents
--     add constraint child_documents_doc_type_check check (doc_type in (
--       'anne-foto','baba-foto','ucuncu-kisi-teslim','asi-karti',
--       'veli-sozlesmesi','acil-durum-formu','ogrenci-bilgi-formu','kvkk-onayi'));
--   alter table public.child_documents
--     drop constraint child_documents_durum_check,
--     drop constraint child_documents_not_check,
--     drop constraint child_documents_not_uzunluk_check,
--     drop constraint child_documents_donem_check,
--     drop column durum, drop column teslim_tarihi, drop column son_tarih,
--     drop column not_metni, drop column donem, drop column onaylayan,
--     drop column onay_tarihi;
--   alter table public.children drop column special_education;
--
-- KK3: is_submitted DÜŞÜRÜLMEZ — set_child_document v2 (Görev 3) onu durumdan
-- türetip senkron tutar; Edge Function finalize'ı ve 31 mevcut pgTAP assert'i
-- böylece kırılmaz. Kolonun düşürülmesi ayrı bir temizlik kartına devredildi.

alter table public.child_documents
  add column durum         text not null default 'bekleniyor',
  add column teslim_tarihi date,
  add column son_tarih     date,
  add column not_metni     text,
  add column donem         text,
  add column onaylayan     uuid references auth.users(id),
  add column onay_tarihi   timestamptz;

-- Mevcut satırların durumu is_submitted'dan türetilir (geriye dönük tutarlılık).
update public.child_documents set durum = 'teslim_edildi' where is_submitted;

alter table public.child_documents
  add constraint child_documents_durum_check
    check (durum is not null and durum in
      ('bekleniyor', 'teslim_edildi', 'onaylandi', 'duzeltme_istendi')),
  add constraint child_documents_not_check
    check (
      durum <> 'duzeltme_istendi'
      or (not_metni is not null and length(btrim(not_metni)) > 0)
    ),
  add constraint child_documents_not_uzunluk_check
    check (not_metni is null or length(not_metni) <= 500),
  add constraint child_documents_donem_check
    check (donem is null or donem ~ '^\d{4}-\d{4}$');

-- E1/KK2: sabit sekiz-slug CHECK'i kalkar, yerini katalog FK'si alır.
-- Katalog satırları Görev 1'in trigger'ı ve backfill'i ile ZATEN dolu.
alter table public.child_documents drop constraint child_documents_doc_type_check;

alter table public.child_documents
  add constraint child_documents_catalog_fk
    foreign key (organization_id, doc_type)
    references public.document_catalog (organization_id, doc_type)
    on delete restrict;

-- ── children.special_education (E6) ─────────────────────────────────
alter table public.children
  add column special_education boolean not null default false;

-- KK8: backfill YALNIZ applications üzerinden; child_health_profiles'ın
-- serbest metnine BAKILMAZ.
update public.children c
set special_education = true
from public.applications a
where a.child_id = c.id
  and a.organization_id = c.organization_id
  and a.special_education;
```

- [ ] **Step 5: Testi çalıştır, yeşil olduğunu gör**

```bash
cd e:/Proje/Kayıt
npx -y supabase@2.116.0 db reset
npx -y supabase@2.116.0 test db
```

Beklenen: `34_child_documents.sql` 38/38 PASS; tüm süit yeşil.
⚠ FK ihlali görülürse (`23503`) sebep, katalog backfill'inin bir org'u atlamış olmasıdır —
`select organization_id from child_documents except select organization_id from document_catalog;`
ile boş küme geldiğini doğrula.

- [ ] **Step 6: Commit**

```bash
cd e:/Proje/Kayıt
git add supabase/migrations/20260903110000_g45_child_documents_v2.sql
git add supabase/tests/database/34_child_documents.sql
git commit -F - <<'EOF'
feat(evrak): G45 Görev 2 — dört durumlu belge döngüsü ve katalog bağı

child_documents'a durum, teslim/son tarih, düzeltme notu, dönem ve onaylayan
kolonları eklendi. Sabit sekiz-slug CHECK'i kaldırılıp document_catalog'a
bileşik FK ile bağlandı (on delete restrict) — slug listesi artık tek yerde.
is_submitted korundu ve durumdan türetilecek şekilde senkronlandı.

children.special_education eklendi; mevcut kayıtlar applications üzerinden
backfill edildi (RAM raporunun koşul kaynağı).

Co-Authored-By: Claude Opus 5 (1M context) <noreply@anthropic.com>
EOF
```

---

## Görev 3: `aktif_egitim_yili()` ve `set_child_document` v2

**Files:**
- Create: `supabase/migrations/20260903120000_g45_yardimci_ve_toggle.sql`
- Modify: `supabase/tests/database/34_child_documents.sql` (plan 38 → 45)

**Interfaces:**
- Consumes: Görev 2'nin `durum` kolonu ve katalog FK'si.
- Produces: `public.aktif_egitim_yili() returns text` (stable);
  `public.set_child_document(p jsonb) returns void` — `p` anahtarları:
  `organization_id`, `child_id`, `doc_type`, `durum`, `not_metni?`, `teslim_tarihi?`,
  `son_tarih?`. **Eski dört parametreli imza DROP edilir.**

- [ ] **Step 1: Yeni assert'leri yaz (kırmızı olacak)**

`34_child_documents.sql`'de plan sayısını `select plan(45);` yap ve `finish()` üstüne ekle:

```sql
-- ════════════════════════════════════════════════════════════════════
-- (39)-(45) G45: aktif_egitim_yili + set_child_document v2 kapıları.
-- ════════════════════════════════════════════════════════════════════
select matches(public.aktif_egitim_yili(), '^\d{4}-\d{4}$',
  'aktif_egitim_yili YYYY-YYYY biçiminde döner');                                                          -- 39

select is(
  (select count(*)::int from pg_proc p join pg_namespace n on n.oid=p.pronamespace
   where n.nspname='public' and p.proname='set_child_document'),
  1, 'set_child_document TEK imzalıdır (eski imza drop edildi, overload yok)');                            -- 40

set local role authenticated;
set local request.jwt.claims = '{"sub":"cccccc34-0000-0000-0000-000000000001","role":"authenticated"}';
select throws_ok($$
  select public.set_child_document(jsonb_build_object(
    'organization_id','34101010-1010-1010-1010-101010101011',
    'child_id','34401000-0000-0000-0000-000000000001',
    'doc_type','kvkk-onayi','durum','teslim_edildi'))
$$, 'yetkisiz', 'veli belge durumu yazamaz');                                                              -- 41

set local request.jwt.claims = '{"sub":"aaaaaa34-0000-0000-0000-000000000001","role":"authenticated"}';
select throws_ok($$
  select public.set_child_document(jsonb_build_object(
    'organization_id','34101010-1010-1010-1010-101010101011',
    'child_id','34401000-0000-0000-0000-000000000001',
    'doc_type','kvkk-onayi','durum','duzeltme_istendi'))
$$, 'gecersiz_girdi', 'duzeltme_istendi notsuz reddedilir');                                               -- 42

select throws_ok($$
  select public.set_child_document(jsonb_build_object(
    'organization_id','34101010-1010-1010-1010-101010101011',
    'child_id','34401000-0000-0000-0000-000000000001',
    'doc_type','anne-foto','durum','teslim_edildi'))
$$, 'gecersiz_durum', 'pasif katalog türüne yazılamaz');                                                   -- 43

select lives_ok($$
  select public.set_child_document(jsonb_build_object(
    'organization_id','34101010-1010-1010-1010-101010101011',
    'child_id','34401000-0000-0000-0000-000000000001',
    'doc_type','kvkk-onayi','durum','onaylandi'))
$$, 'owner belgeyi onaylayabilir');                                                                        -- 44

reset role;
select is(
  (select is_submitted from child_documents
   where organization_id='34101010-1010-1010-1010-101010101011'
     and child_id='34401000-0000-0000-0000-000000000001' and doc_type='kvkk-onayi'),
  true, 'onaylandi durumu is_submitted''ı true''ya senkronlar');                                           -- 45
```

⚠ Assert 43 `anne-foto`'nun **pasif** (`aktif=false`) doğduğuna dayanır (Görev 1 varsayılan seti).
Fikstürdeki mevcut `anne-foto` satırı doğrudan-insert olduğu için tabloda durur; RPC yolu ise
pasif türe yazmayı reddeder.

- [ ] **Step 2: Testi çalıştır, kırmızı olduğunu gör**

```bash
cd e:/Proje/Kayıt
npx -y supabase@2.116.0 test db
```

Beklenen: `function public.aktif_egitim_yili() does not exist`.

- [ ] **Step 3: Migration'ı yaz**

`supabase/migrations/20260903120000_g45_yardimci_ve_toggle.sql`:

```sql
-- G45 Faz 1 Görev 3 — eğitim yılı yardımcısı + set_child_document v2
-- (spec §5.3, E5, KK3, KK4).
--
-- GERİ ALMA (rollback):
--   drop function if exists public.set_child_document(jsonb);
--   drop function if exists public.aktif_egitim_yili();
--   -- ardından 20260805210000_evrak_sema.sql:97-174'teki dört parametreli
--   -- sürümü ve 20260812140000_g20_lokasyon_yetki.sql:1941-2013'teki lokasyon
--   -- kapılı gövdesini AYNEN geri yükle.
--
-- KK4: aktif_egitim_yili STABLE'dır (spec'te immutable yazıyordu). now()
-- çağırdığı için immutable yanlış olur ve planlayıcı sonucu önbelleğe alabilir.
-- Eşik 1 Ağustos'tur: MEB çalışma takviminin yıl başlangıcına en yakın sabit gün.

create or replace function public.aktif_egitim_yili()
returns text
language sql
stable
as $$
  select case
    when extract(month from (now() at time zone 'Europe/Istanbul')) >= 8
      then to_char((now() at time zone 'Europe/Istanbul'), 'YYYY') || '-' ||
           to_char((now() at time zone 'Europe/Istanbul') + interval '1 year', 'YYYY')
    else to_char((now() at time zone 'Europe/Istanbul') - interval '1 year', 'YYYY') || '-' ||
         to_char((now() at time zone 'Europe/Istanbul'), 'YYYY')
  end;
$$;

-- Yalnız-DEFINER-içi saf yardımcı → service_role'den de revoke (dar duruş, G40).
revoke all on function public.aktif_egitim_yili() from public, anon, authenticated, service_role;

-- ════════════════════════════════════════════════════════════════════
-- set_child_document v2 — E5: imza (p jsonb)'ye taşındı, eski imza DROP
-- edildi (create or replace OVERLOAD üretir ve PostgREST 42725 verir).
-- Kapı sırası 20260812140000:1941-2013'teki GÜNCEL gövdeden AYNEN devralınır:
-- rol → abonelik → girdi → katalog → çocuk org-korelasyonu → lokasyon →
-- teacher daraltması → upsert + audit.
-- ════════════════════════════════════════════════════════════════════
drop function if exists public.set_child_document(uuid, uuid, text, boolean);

create function public.set_child_document(p jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org      uuid;
  v_child    uuid;
  v_doc_type text;
  v_durum    text;
  v_not      text;
  v_teslim   date;
  v_son      date;
  v_role     text;
  v_katalog  record;
  v_gonderildi boolean;
begin
  -- Cast-sarma dörtlüsü (G43 kalıbı)
  begin
    v_org   := nullif(p->>'organization_id','')::uuid;
    v_child := nullif(p->>'child_id','')::uuid;
    v_teslim := nullif(p->>'teslim_tarihi','')::date;
    v_son    := nullif(p->>'son_tarih','')::date;
  exception when invalid_text_representation or invalid_datetime_format
    or datetime_field_overflow or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;

  v_doc_type := nullif(btrim(p->>'doc_type'),'');
  v_durum    := nullif(btrim(p->>'durum'),'');
  v_not      := nullif(btrim(p->>'not_metni'),'');

  if v_org is null or v_child is null or v_doc_type is null or v_durum is null then
    raise exception 'gecersiz_girdi';
  end if;

  v_role := coalesce(public.current_role(v_org), '');

  -- KAPI 1: rol
  if not public.role_can(v_role, 'documents.manage') then
    raise exception 'yetkisiz';
  end if;

  -- KAPI 2: abonelik
  if not exists (
    select 1 from subscriptions s
    where s.organization_id = v_org and s.status in ('active', 'trialing')
  ) then
    raise exception 'abonelik_yok';
  end if;

  -- KAPI 3: girdi — kapalı liste, sessiz varsayılan YOK
  if v_durum not in ('bekleniyor', 'teslim_edildi', 'onaylandi', 'duzeltme_istendi') then
    raise exception 'gecersiz_girdi';
  end if;
  if v_durum = 'duzeltme_istendi' and v_not is null then
    raise exception 'gecersiz_girdi';
  end if;
  if v_not is not null and length(v_not) > 500 then
    raise exception 'gecersiz_girdi';
  end if;

  -- KAPI 4: katalog — tür bu okulda tanımlı VE aktif olmalı
  select * into v_katalog from document_catalog
  where organization_id = v_org and doc_type = v_doc_type;
  if not found then
    raise exception 'gecersiz_durum';
  end if;
  if not v_katalog.aktif then
    raise exception 'gecersiz_durum';
  end if;

  -- Guard: çocuk org'a ait + silinmemiş
  if not exists (
    select 1 from children
    where id = v_child and organization_id = v_org and deleted_at is null
  ) then
    raise exception 'yetkisiz';
  end if;

  -- Lokasyon kapısı (20260812140000 sürümünden AYNEN)
  if not exists (
    select 1 from children c
    where c.id = v_child and c.organization_id = v_org
      and c.location_id in (select public.current_location_ids(v_org))
  ) then
    raise exception 'yetkisiz';
  end if;

  -- Rol-özel daraltma: teacher yalnız kendi sınıfı
  if v_role = 'teacher' and v_child not in (select public.current_teacher_child_ids()) then
    raise exception 'yetkisiz';
  end if;

  -- KK3: is_submitted durumdan TÜRETİLİR ve senkron tutulur.
  v_gonderildi := v_durum in ('teslim_edildi', 'onaylandi');

  insert into child_documents (
    organization_id, child_id, doc_type, durum, is_submitted,
    not_metni, teslim_tarihi, son_tarih, donem, updated_by,
    onaylayan, onay_tarihi
  )
  values (
    v_org, v_child, v_doc_type, v_durum, v_gonderildi,
    case when v_durum = 'duzeltme_istendi' then v_not else null end,
    case when v_gonderildi then coalesce(v_teslim, (now() at time zone 'Europe/Istanbul')::date) else null end,
    v_son,
    case when v_katalog.yenileme = 'yillik' and v_gonderildi then public.aktif_egitim_yili() else null end,
    auth.uid(),
    case when v_durum = 'onaylandi' then auth.uid() else null end,
    case when v_durum = 'onaylandi' then now() else null end
  )
  on conflict (organization_id, child_id, doc_type) do update set
    durum         = excluded.durum,
    is_submitted  = excluded.is_submitted,
    not_metni     = excluded.not_metni,
    teslim_tarihi = excluded.teslim_tarihi,
    son_tarih     = coalesce(excluded.son_tarih, child_documents.son_tarih),
    donem         = coalesce(excluded.donem, child_documents.donem),
    updated_by    = excluded.updated_by,
    onaylayan     = excluded.onaylayan,
    onay_tarihi   = excluded.onay_tarihi;
    -- file_path'e HİÇ DOKUNULMAZ (Dalga 3 TASARIM KARARI 3 aynen).

  -- Audit: diff PII taşımaz — not içeriği, dosya yolu YAZILMAZ.
  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (v_org, auth.uid(), 'child_document.updated', 'child_document', v_child,
          jsonb_build_object('doc_type', v_doc_type, 'durum', v_durum));
end;
$$;

revoke all on function public.set_child_document(jsonb) from public, anon, authenticated;
grant execute on function public.set_child_document(jsonb) to authenticated, service_role;
```

- [ ] **Step 4: Testi çalıştır, yeşil olduğunu gör**

```bash
cd e:/Proje/Kayıt
npx -y supabase@2.116.0 db reset
npx -y supabase@2.116.0 test db
```

Beklenen: `34_child_documents.sql` 45/45 PASS. ⚠ Mevcut assert 19-27 (eski RPC kapıları) eski
imzayı çağırıyorsa onları da yeni `jsonb` imzasına çevir — `grep -n "set_child_document" supabase/tests/database/34_child_documents.sql`
ile tümünü bul ve dönüştür.

- [ ] **Step 5: Commit**

```bash
cd e:/Proje/Kayıt
git add supabase/migrations/20260903120000_g45_yardimci_ve_toggle.sql
git add supabase/tests/database/34_child_documents.sql
git commit -F - <<'EOF'
feat(evrak): G45 Görev 3 — eğitim yılı yardımcısı ve set_child_document v2

aktif_egitim_yili() 1 Ağustos eşiğiyle içinde bulunulan eğitim-öğretim yılını
döner; yıllık yenilenen belgeler bunu kullanır (kura dönemi DEĞİL — o gelecek
yılı gösteriyor).

set_child_document jsonb imzasına taşındı (eski dört parametreli imza drop
edildi, overload yok). Dört durumlu yazım, düzeltme notu zorunluluğu, katalog
aktiflik kapısı ve is_submitted senkronu eklendi; file_path'e dokunulmadı.

Co-Authored-By: Claude Opus 5 (1M context) <noreply@anthropic.com>
EOF
```

---

## Görev 4: `get_document_compliance` — uyum hesabının tek tanımı

**Files:**
- Create: `supabase/migrations/20260903130000_g45_uyum_rpc.sql`
- Create: `supabase/tests/database/101_g45_uyum.sql`

**Interfaces:**
- Consumes: Görev 1-3'ün tamamı.
- Produces: `public.get_document_compliance(p jsonb) returns jsonb`.
  `p` anahtarları: `organization_id` (zorunlu), `location_id` (opsiyonel).
  Dönüş şekli — **Faz 2 bu sözleşmeye göre yazılır**:

```jsonc
{
  "satirlar": [
    {
      "child_id": "uuid", "ad": "Ali", "soyad": "Yılmaz",
      "class_id": "uuid|null", "sinif": "Papatya|null",
      "special_education": false,
      "eksik_sayisi": 2, "geciken_sayisi": 1, "gerekli_sayisi": 5, "tamam_sayisi": 3,
      "belgeler": [
        {
          "doc_type": "asi-karti", "etiket": "Çocuk Aşı Kartı", "kisa_etiket": "Aşı Kartı",
          "aciklama": "…", "zorunluluk": "zorunlu", "yenileme": "tek_seferlik",
          "dosya_izinli": false, "sira": 40,
          "gerekli": true, "durum": "bekleniyor", "eksik": true, "geciken": true,
          "son_tarih": "2026-09-15", "teslim_tarihi": null, "not_metni": null,
          "dosya_var": false, "yenilenmeli": false
        }
      ]
    }
  ],
  "ozet": { "toplam": 42, "eksiksiz": 30, "eksik": 12, "geciken": 4, "oran": 0.86 }
}
```

- [ ] **Step 1: pgTAP testini yaz (kırmızı olacak)**

`supabase/tests/database/101_g45_uyum.sql` oluştur:

```sql
-- G45 Faz 1 Görev 4-5 — uyum hesabı ve veli okuma yüzeyi.
-- İskelet: 34_child_documents.sql kurulumu (iki org, teacher-sınıf bağı, veli).

begin;
create extension if not exists pgtap with schema extensions;
select plan(12);

insert into auth.users (instance_id, id, aud, role, email) values
  ('00000000-0000-0000-0000-000000000000','aaaaa101-0000-0000-0000-000000000001','authenticated','authenticated','owner-a101@test.local'),
  ('00000000-0000-0000-0000-000000000000','ccccc101-0000-0000-0000-000000000001','authenticated','authenticated','parent-a101@test.local');

insert into organizations (id, name, slug) values
  ('10110101-1010-1010-1010-101010101011','Okul A101','okul-a101-test');

insert into organization_members (organization_id, user_id, role) values
  ('10110101-1010-1010-1010-101010101011','aaaaa101-0000-0000-0000-000000000001','owner'),
  ('10110101-1010-1010-1010-101010101011','ccccc101-0000-0000-0000-000000000001','parent');

insert into subscriptions (organization_id, plan, status)
values ('10110101-1010-1010-1010-101010101011','pro','active');

insert into classes (id, organization_id, name, academic_year) values
  ('10120100-0000-0000-0000-000000000001','10110101-1010-1010-1010-101010101011','Sinif101','2026-2027');

-- Çocuk 1: özel eğitim YOK → RAM raporu gerekli DEĞİL
-- Çocuk 2: özel eğitim VAR → RAM raporu gerekli
insert into children (id, organization_id, class_id, first_name, last_name, birth_date,
                      enrollment_date, special_education) values
  ('10140100-0000-0000-0000-000000000001','10110101-1010-1010-1010-101010101011',
   '10120100-0000-0000-0000-000000000001','Cocuk101','Bir','2023-01-01', current_date, false),
  ('10140100-0000-0000-0000-000000000002','10110101-1010-1010-1010-101010101011',
   '10120100-0000-0000-0000-000000000001','Cocuk101','Iki','2023-02-02', current_date - 90, true);

insert into guardians (id, organization_id, user_id, full_name, phone) values
  ('10150100-0000-0000-0000-000000000001','10110101-1010-1010-1010-101010101011',
   'ccccc101-0000-0000-0000-000000000001','Veli101 Bir','05551010001');

insert into child_guardians (organization_id, child_id, guardian_id, relation, is_primary) values
  ('10110101-1010-1010-1010-101010101011','10140100-0000-0000-0000-000000000001',
   '10150100-0000-0000-0000-000000000001','anne',true);

set local role authenticated;
set local request.jwt.claims = '{"sub":"aaaaa101-0000-0000-0000-000000000001","role":"authenticated"}';

-- ── Koşulluluk ──────────────────────────────────────────────────────
select is(
  (select (satir->>'gerekli_sayisi')::int
   from jsonb_array_elements(
     (public.get_document_compliance(jsonb_build_object(
       'organization_id','10110101-1010-1010-1010-101010101011'))->'satirlar')) satir
   where satir->>'child_id' = '10140100-0000-0000-0000-000000000001'),
  5, 'özel eğitimi olmayan çocukta beş belge gerekli (RAM sayılmaz)');                                     -- 1

select is(
  (select (satir->>'gerekli_sayisi')::int
   from jsonb_array_elements(
     (public.get_document_compliance(jsonb_build_object(
       'organization_id','10110101-1010-1010-1010-101010101011'))->'satirlar')) satir
   where satir->>'child_id' = '10140100-0000-0000-0000-000000000002'),
  6, 'özel eğitimli çocukta RAM raporu da gerekli (altı belge)');                                          -- 2

-- ── İsteğe bağlı türler paydaya girmez ──────────────────────────────
select is(
  (select count(*)::int
   from jsonb_array_elements(
     (public.get_document_compliance(jsonb_build_object(
       'organization_id','10110101-1010-1010-1010-101010101011'))->'satirlar')) satir,
        jsonb_array_elements(satir->'belgeler') b
   where satir->>'child_id' = '10140100-0000-0000-0000-000000000001'
     and (b->>'gerekli')::boolean),
  5, 'pasif ve isteğe bağlı türler gerekli sayılmaz');                                                     -- 3

-- ── Gecikme ─────────────────────────────────────────────────────────
-- Çocuk 2'nin kaydı 90 gün önce; son_tarih_gun 30 ⇒ zorunlu belgeler gecikti.
select is(
  (select (satir->>'geciken_sayisi')::int
   from jsonb_array_elements(
     (public.get_document_compliance(jsonb_build_object(
       'organization_id','10110101-1010-1010-1010-101010101011'))->'satirlar')) satir
   where satir->>'child_id' = '10140100-0000-0000-0000-000000000002'),
  5, '90 gün önce kaydolan çocukta beş zorunlu belge gecikmiş (RAM 60 gün, henüz değil)');                 -- 4

select is(
  (select (satir->>'geciken_sayisi')::int
   from jsonb_array_elements(
     (public.get_document_compliance(jsonb_build_object(
       'organization_id','10110101-1010-1010-1010-101010101011'))->'satirlar')) satir
   where satir->>'child_id' = '10140100-0000-0000-0000-000000000001'),
  0, 'bugün kaydolan çocukta hiçbir belge gecikmemiş');                                                    -- 5

-- ── Durum geçişi özete yansır ───────────────────────────────────────
reset role;
insert into child_documents (organization_id, child_id, doc_type, durum, is_submitted)
values ('10110101-1010-1010-1010-101010101011','10140100-0000-0000-0000-000000000001',
        'kvkk-onayi','onaylandi',true);

set local role authenticated;
set local request.jwt.claims = '{"sub":"aaaaa101-0000-0000-0000-000000000001","role":"authenticated"}';
select is(
  (select (satir->>'tamam_sayisi')::int
   from jsonb_array_elements(
     (public.get_document_compliance(jsonb_build_object(
       'organization_id','10110101-1010-1010-1010-101010101011'))->'satirlar')) satir
   where satir->>'child_id' = '10140100-0000-0000-0000-000000000001'),
  1, 'onaylanan belge tamam sayılır');                                                                     -- 6

select is(
  (select (public.get_document_compliance(jsonb_build_object(
     'organization_id','10110101-1010-1010-1010-101010101011'))->'ozet'->>'toplam')::int),
  2, 'özet iki öğrenciyi sayar');                                                                          -- 7

-- ── Yetki ───────────────────────────────────────────────────────────
set local request.jwt.claims = '{"sub":"ccccc101-0000-0000-0000-000000000001","role":"authenticated"}';
select throws_ok($$
  select public.get_document_compliance(jsonb_build_object(
    'organization_id','10110101-1010-1010-1010-101010101011'))
$$, 'yetkisiz', 'veli uyum listesini çağıramaz');                                                          -- 8

-- ── Veli okuma yüzeyi (Görev 5) ─────────────────────────────────────
select is(
  (select count(*)::int from jsonb_array_elements(
    public.get_guardian_documents(jsonb_build_object(
      'organization_id','10110101-1010-1010-1010-101010101011',
      'child_id','10140100-0000-0000-0000-000000000001'))->'belgeler')),
  5, 'veli kendi çocuğunun beş gerekli belgesini görür');                                                  -- 9

select ok(
  not (public.get_guardian_documents(jsonb_build_object(
    'organization_id','10110101-1010-1010-1010-101010101011',
    'child_id','10140100-0000-0000-0000-000000000001'))::text like '%file_path%'),
  'veli yanıtında file_path anahtarı HİÇ geçmez');                                                         -- 10

select throws_ok($$
  select public.get_guardian_documents(jsonb_build_object(
    'organization_id','10110101-1010-1010-1010-101010101011',
    'child_id','10140100-0000-0000-0000-000000000002'))
$$, 'yetkisiz', 'veli başkasının çocuğunu göremez');                                                       -- 11

set local request.jwt.claims = '{"sub":"aaaaa101-0000-0000-0000-000000000001","role":"authenticated"}';
select throws_ok($$
  select public.get_guardian_documents(jsonb_build_object(
    'organization_id','10110101-1010-1010-1010-101010101011',
    'child_id','10140100-0000-0000-0000-000000000001'))
$$, 'yetkisiz', 'personel veli yüzeyini çağıramaz (kendi RPC''si var)');                                   -- 12

select * from finish();
rollback;
```

- [ ] **Step 2: Testi çalıştır, kırmızı olduğunu gör**

```bash
cd e:/Proje/Kayıt
npx -y supabase@2.116.0 test db
```

Beklenen: `function public.get_document_compliance(jsonb) does not exist`.

- [ ] **Step 3: Migration'ı yaz**

`supabase/migrations/20260903130000_g45_uyum_rpc.sql`. **Uyum CTE'si bu dosyada tanımlanır ve
Görev 6'da `get_pending_counts` içine BİREBİR kopyalanır** (KK6):

```sql
-- G45 Faz 1 Görev 4-5 — uyum hesabı (spec §5, E3, E4, KK5, KK6).
--
-- GERİ ALMA (rollback):
--   drop function if exists public.get_document_compliance(jsonb);
--   drop function if exists public.get_guardian_documents(jsonb);
--
-- KK6: "gerekli / eksik / geciken" tanımı BU dosyadaki CTE'dir. Görev 6'da
-- get_pending_counts aynı ifadeyi BİREBİR kopyalar (repo kalıbı: DEFINER
-- içinden DEFINER çağrılmaz, ifade kopyalanır). Kopyaların aynılığı
-- 101_g45_uyum.sql'in sayaç assert'leriyle kilitlenir.

create or replace function public.get_document_compliance(p jsonb)
returns jsonb
language plpgsql
security definer
stable
set search_path = public
as $$
declare
  v_org      uuid;
  v_location uuid;
  v_role     text;
  v_bugun    date := (now() at time zone 'Europe/Istanbul')::date;
  v_yil      text := public.aktif_egitim_yili();
  v_sonuc    jsonb;
begin
  begin
    v_org      := nullif(p->>'organization_id','')::uuid;
    v_location := nullif(p->>'location_id','')::uuid;
  exception when invalid_text_representation then
    raise exception 'gecersiz_girdi';
  end;
  if v_org is null then
    raise exception 'gecersiz_girdi';
  end if;

  v_role := coalesce(public.current_role(v_org), '');
  if not public.role_can(v_role, 'documents.manage') then
    raise exception 'yetkisiz';
  end if;
  if not exists (
    select 1 from subscriptions s
    where s.organization_id = v_org and s.status in ('active','trialing')
  ) then
    raise exception 'abonelik_yok';
  end if;

  with roster as (
    select c.id, c.first_name, c.last_name, c.class_id, c.enrollment_date,
           c.special_education, k.name as sinif, k.color_index
    from children c
    left join classes k on k.id = c.class_id
    where c.organization_id = v_org
      and c.deleted_at is null
      and c.status in ('active','on_leave')
      and c.location_id in (select public.current_location_ids(v_org))
      and (v_location is null or c.location_id = v_location)
      and (v_role <> 'teacher' or c.id in (select public.current_teacher_child_ids()))
  ),
  -- ══ UYUM CTE'si (KK6 — get_pending_counts bunu BİREBİR kopyalar) ══
  hucre as (
    select
      r.id as child_id,
      dc.doc_type, dc.etiket, dc.kisa_etiket, dc.aciklama, dc.zorunluluk,
      dc.yenileme, dc.dosya_izinli, dc.sira,
      -- gerekli(çocuk, katalog) — spec §5.1
      (dc.zorunluluk = 'zorunlu'
       or (dc.zorunluluk = 'kosullu' and dc.kosul = 'ozel_egitim' and r.special_education)
      ) as gerekli,
      coalesce(cd.durum, 'bekleniyor') as durum,
      cd.teslim_tarihi, cd.not_metni, cd.file_path is not null as dosya_var,
      -- yenilenmeli: yıllık belge önceki eğitim yılından kalmış
      (dc.yenileme = 'yillik' and cd.donem is not null and cd.donem < v_yil) as yenilenmeli,
      coalesce(cd.son_tarih, r.enrollment_date + dc.son_tarih_gun) as son_tarih
    from roster r
    join document_catalog dc
      on dc.organization_id = v_org and dc.aktif
    left join child_documents cd
      on cd.organization_id = v_org and cd.child_id = r.id and cd.doc_type = dc.doc_type
  ),
  hesap as (
    select h.*,
      -- eksik(çocuk, belge) — spec §5.2
      (h.gerekli and (h.durum not in ('teslim_edildi','onaylandi') or h.yenilenmeli)) as eksik
    from hucre h
  ),
  hesap2 as (
    select h.*, (h.eksik and h.son_tarih < v_bugun) as geciken from hesap h
  )
  select jsonb_build_object(
    'satirlar', coalesce(jsonb_agg(satir order by satir->>'soyad', satir->>'ad'), '[]'::jsonb),
    'ozet', jsonb_build_object(
      'toplam',   count(*),
      'eksiksiz', count(*) filter (where (satir->>'eksik_sayisi')::int = 0),
      'eksik',    count(*) filter (where (satir->>'eksik_sayisi')::int > 0),
      'geciken',  count(*) filter (where (satir->>'geciken_sayisi')::int > 0),
      'oran',     case when sum((satir->>'gerekli_sayisi')::int) = 0 then 1
                       else round(sum((satir->>'tamam_sayisi')::numeric)
                                  / sum((satir->>'gerekli_sayisi')::numeric), 4) end
    )
  )
  into v_sonuc
  from (
    select jsonb_build_object(
      'child_id', r.id, 'ad', r.first_name, 'soyad', r.last_name,
      'class_id', r.class_id, 'sinif', r.sinif, 'sinif_renk', r.color_index,
      'special_education', r.special_education,
      'gerekli_sayisi', count(*) filter (where h.gerekli),
      'tamam_sayisi',   count(*) filter (where h.gerekli and not h.eksik),
      'eksik_sayisi',   count(*) filter (where h.eksik),
      'geciken_sayisi', count(*) filter (where h.geciken),
      'belgeler', jsonb_agg(jsonb_build_object(
        'doc_type', h.doc_type, 'etiket', h.etiket, 'kisa_etiket', h.kisa_etiket,
        'aciklama', h.aciklama, 'zorunluluk', h.zorunluluk, 'yenileme', h.yenileme,
        'dosya_izinli', h.dosya_izinli, 'sira', h.sira,
        'gerekli', h.gerekli, 'durum', h.durum, 'eksik', h.eksik, 'geciken', h.geciken,
        'yenilenmeli', h.yenilenmeli, 'son_tarih', h.son_tarih,
        'teslim_tarihi', h.teslim_tarihi, 'not_metni', h.not_metni,
        'dosya_var', h.dosya_var
      ) order by h.sira)
    ) as satir
    from roster r
    join hesap2 h on h.child_id = r.id
    group by r.id, r.first_name, r.last_name, r.class_id, r.sinif, r.color_index,
             r.special_education
  ) s;

  return coalesce(v_sonuc, jsonb_build_object(
    'satirlar', '[]'::jsonb,
    'ozet', jsonb_build_object('toplam',0,'eksiksiz',0,'eksik',0,'geciken',0,'oran',1)
  ));
end;
$$;

revoke all on function public.get_document_compliance(jsonb) from public, anon, authenticated;
grant execute on function public.get_document_compliance(jsonb) to authenticated;
```

⚠ `classes.color_index` kolon adını `grep -n "color_index" supabase/migrations/*.sql | head -3`
ile doğrula; farklıysa sorguyu ve dönüş sözleşmesini ona göre düzelt (Faz 2 bu adı kullanacak).

- [ ] **Step 4: Testi çalıştır (assert 1-8 yeşil olmalı, 9-12 hâlâ kırmızı)**

```bash
cd e:/Proje/Kayıt
npx -y supabase@2.116.0 db reset
npx -y supabase@2.116.0 test db
```

Beklenen: assert 1-8 PASS; 9-12 `function public.get_guardian_documents(jsonb) does not exist`
ile FAIL. Bu beklenen ara durumdur — Görev 5 onları yeşile çevirir.

- [ ] **Step 5: Commit**

```bash
cd e:/Proje/Kayıt
git add supabase/migrations/20260903130000_g45_uyum_rpc.sql
git add supabase/tests/database/101_g45_uyum.sql
git commit -F - <<'EOF'
feat(evrak): G45 Görev 4 — uyum hesabının tek SQL tanımı

get_document_compliance: roster × aktif katalog kesişiminden gerekli, eksik ve
geciken belgeleri hesaplar. Koşullu belge yalnız special_education işaretli
çocukta gerekli sayılır; isteğe bağlı ve pasif türler paydaya girmez; son tarih
kayıt tarihi + katalog gününden türetilir; yıllık belge önceki eğitim yılından
kalmışsa yenilenmeli işaretlenir.

Uyum CTE'si bu dosyada tanımlandı; get_pending_counts Görev 6'da onu birebir
kopyalayacak (KK6).

Co-Authored-By: Claude Opus 5 (1M context) <noreply@anthropic.com>
EOF
```

---

## Görev 5: `get_guardian_documents` — veli okuma yüzeyi

**Files:**
- Modify: `supabase/migrations/20260903130000_g45_uyum_rpc.sql` **DEĞİL** —
  Create: `supabase/migrations/20260903135000_g45_veli_okuma_rpc.sql`
  (migration'lar append-only; önceki dosya düzenlenmez)

**Interfaces:**
- Consumes: Görev 4'ün uyum CTE'si (aynı ifade, veli bağlamına daraltılmış).
- Produces: `public.get_guardian_documents(p jsonb) returns jsonb`.
  `p`: `organization_id`, `child_id`. Dönüş:
  `{ "cocuk": {"ad","soyad"}, "ozet": {"gerekli","tamam","eksik","geciken","oran"}, "belgeler": [...] }`
  Belge nesnesi Görev 4'ünkiyle aynıdır **eksi** `not_metni` ve `dosya_var` yerine
  `dosya_var` korunur; `file_path` **hiçbir yerde yok** (E3).

- [ ] **Step 1: Migration'ı yaz**

`supabase/migrations/20260903135000_g45_veli_okuma_rpc.sql`:

```sql
-- G45 Faz 1 Görev 5 — velinin salt-okunur evrak yüzeyi (spec K-G45-2, E3).
--
-- GERİ ALMA (rollback):
--   drop function if exists public.get_guardian_documents(jsonb);
--
-- E3: Veli görünürlüğü child_documents üzerinde bir RLS policy'siyle DEĞİL,
-- bu DEFINER RPC ile sağlanır. Üç gerekçe:
--   1. 34_child_documents.sql assert 13 ("veli evrak matrisini HİÇ GÖRMEZ")
--      dokunulmadan geçerli kalır — bilinçli bekçi değişimi gerekmez.
--   2. file_path veliye ASLA dönmez (RLS kolon bazlı daraltma yapamaz; kolon
--      grant'ını daraltmak personeli de etkilerdi).
--   3. Katalog + durum + gecikme birleşimi TEK sorguda gelir (veli portalı
--      sorgu bütçesi, G30 K-P1).

create or replace function public.get_guardian_documents(p jsonb)
returns jsonb
language plpgsql
security definer
stable
set search_path = public
as $$
declare
  v_org   uuid;
  v_child uuid;
  v_bugun date := (now() at time zone 'Europe/Istanbul')::date;
  v_yil   text := public.aktif_egitim_yili();
  v_cocuk record;
  v_sonuc jsonb;
begin
  begin
    v_org   := nullif(p->>'organization_id','')::uuid;
    v_child := nullif(p->>'child_id','')::uuid;
  exception when invalid_text_representation then
    raise exception 'gecersiz_girdi';
  end;
  if v_org is null or v_child is null then
    raise exception 'gecersiz_girdi';
  end if;

  -- YALNIZ veli rolü: personelin kendi RPC'si var (get_document_compliance).
  if coalesce(public.current_role(v_org), '') <> 'parent' then
    raise exception 'yetkisiz';
  end if;

  -- Veli yalnız KENDİ çocuğunu görür.
  if v_child not in (select public.current_guardian_child_ids()) then
    raise exception 'yetkisiz';
  end if;

  select c.first_name, c.last_name, c.enrollment_date, c.special_education
  into v_cocuk
  from children c
  where c.id = v_child and c.organization_id = v_org and c.deleted_at is null;
  if not found then
    raise exception 'yetkisiz';
  end if;

  -- Görev 4'ün uyum CTE'si, tek çocuğa daraltılmış hâli (KK6 kopyası).
  with hesap as (
    select
      dc.doc_type, dc.etiket, dc.kisa_etiket, dc.aciklama, dc.zorunluluk,
      dc.yenileme, dc.sira,
      (dc.zorunluluk = 'zorunlu'
       or (dc.zorunluluk = 'kosullu' and dc.kosul = 'ozel_egitim' and v_cocuk.special_education)
      ) as gerekli,
      coalesce(cd.durum, 'bekleniyor') as durum,
      cd.teslim_tarihi,
      cd.file_path is not null as dosya_var,
      (dc.yenileme = 'yillik' and cd.donem is not null and cd.donem < v_yil) as yenilenmeli,
      coalesce(cd.son_tarih, v_cocuk.enrollment_date + dc.son_tarih_gun) as son_tarih
    from document_catalog dc
    left join child_documents cd
      on cd.organization_id = v_org and cd.child_id = v_child and cd.doc_type = dc.doc_type
    where dc.organization_id = v_org and dc.aktif
  ),
  hesap2 as (
    select h.*,
      (h.gerekli and (h.durum not in ('teslim_edildi','onaylandi') or h.yenilenmeli)) as eksik
    from hesap h
  ),
  hesap3 as (
    select h.*, (h.eksik and h.son_tarih < v_bugun) as geciken from hesap2 h
  )
  select jsonb_build_object(
    'cocuk', jsonb_build_object('ad', v_cocuk.first_name, 'soyad', v_cocuk.last_name),
    'ozet', jsonb_build_object(
      'gerekli', count(*) filter (where gerekli),
      'tamam',   count(*) filter (where gerekli and not eksik),
      'eksik',   count(*) filter (where eksik),
      'geciken', count(*) filter (where geciken),
      'oran',    case when count(*) filter (where gerekli) = 0 then 1
                      else round(count(*) filter (where gerekli and not eksik)::numeric
                                 / count(*) filter (where gerekli)::numeric, 4) end
    ),
    -- Yalnız GEREKLİ belgeler veliye gösterilir: isteğe bağlı türler ve
    -- koşulu sağlanmayan RAM raporu listede HİÇ görünmez (spec §6.4).
    'belgeler', coalesce(jsonb_agg(jsonb_build_object(
      'doc_type', doc_type, 'etiket', etiket, 'kisa_etiket', kisa_etiket,
      'aciklama', aciklama, 'durum', durum, 'eksik', eksik, 'geciken', geciken,
      'yenilenmeli', yenilenmeli, 'son_tarih', son_tarih,
      'teslim_tarihi', teslim_tarihi, 'dosya_var', dosya_var
    ) order by sira) filter (where gerekli), '[]'::jsonb)
  )
  into v_sonuc
  from hesap3;

  return v_sonuc;
end;
$$;

revoke all on function public.get_guardian_documents(jsonb) from public, anon, authenticated;
grant execute on function public.get_guardian_documents(jsonb) to authenticated;
```

- [ ] **Step 2: Testi çalıştır, tamamının yeşil olduğunu gör**

```bash
cd e:/Proje/Kayıt
npx -y supabase@2.116.0 db reset
npx -y supabase@2.116.0 test db
```

Beklenen: `101_g45_uyum.sql` 12/12 PASS; tüm süit yeşil.

- [ ] **Step 3: Commit**

```bash
cd e:/Proje/Kayıt
git add supabase/migrations/20260903135000_g45_veli_okuma_rpc.sql
git commit -F - <<'EOF'
feat(evrak): G45 Görev 5 — velinin salt-okunur evrak yüzeyi

get_guardian_documents: veli yalnız kendi çocuğunun gerekli belgelerini,
durumunu ve son tarihini görür. Dosya yolu yanıtta HİÇ yer almaz; isteğe bağlı
türler ve koşulu sağlanmayan RAM raporu listelenmez.

Görünürlük RLS policy'siyle değil DEFINER RPC ile sağlandığı için
"veli evrak matrisini görmez" pgTAP bekçisi dokunulmadan geçerli kaldı.

Co-Authored-By: Claude Opus 5 (1M context) <noreply@anthropic.com>
EOF
```

---

## Görev 6: Katalog yazma RPC'leri

**Files:**
- Create: `supabase/migrations/20260903140000_g45_katalog_rpc.sql`
- Modify: `supabase/tests/database/100_g45_evrak_katalog.sql` (plan 18 → 25)

**Interfaces:**
- Produces: `public.save_document_catalog(p jsonb) returns jsonb` (kaydedilen satırı döner);
  `public.delete_document_catalog(p jsonb) returns void`.
  `save` anahtarları: `organization_id`, `doc_type?` (yoksa yeni okul-özel tür),
  `etiket`, `kisa_etiket`, `aciklama?`, `zorunluluk`, `kosul?`, `yenileme`,
  `son_tarih_gun`, `dosya_izinli`, `aktif`, `sira`.

- [ ] **Step 1: Yeni assert'leri yaz (kırmızı olacak)**

`100_g45_evrak_katalog.sql`'de `select plan(25);` yap; `finish()` üstüne ekle
(dosyada `subscriptions` satırı yoksa kuruluma
`insert into subscriptions (organization_id, plan, status) values ('10010101-1010-1010-1010-101010101011','pro','active');`
ekle):

```sql
-- ── (19)-(25) Katalog yazma RPC'leri ────────────────────────────────
set local role authenticated;
set local request.jwt.claims = '{"sub":"bbbbb100-0000-0000-0000-000000000001","role":"authenticated"}';
select throws_ok($$
  select public.save_document_catalog(jsonb_build_object(
    'organization_id','10010101-1010-1010-1010-101010101011',
    'doc_type','asi-karti','etiket','Yeni Ad','kisa_etiket','Yeni',
    'zorunluluk','zorunlu','yenileme','tek_seferlik','son_tarih_gun',30,
    'dosya_izinli',false,'aktif',true,'sira',40))
$$, 'yetkisiz', 'öğretmen kataloğu değiştiremez');                                                         -- 19

set local request.jwt.claims = '{"sub":"aaaaa100-0000-0000-0000-000000000001","role":"authenticated"}';
select lives_ok($$
  select public.save_document_catalog(jsonb_build_object(
    'organization_id','10010101-1010-1010-1010-101010101011',
    'doc_type','asi-karti','etiket','Aşı Kartı (güncel)','kisa_etiket','Aşı',
    'zorunluluk','istege_bagli','yenileme','tek_seferlik','son_tarih_gun',45,
    'dosya_izinli',false,'aktif',true,'sira',40))
$$, 'owner sistem türünün ayarlarını değiştirebilir');                                                     -- 20

select is(
  (select zorunluluk from document_catalog
   where organization_id='10010101-1010-1010-1010-101010101011' and doc_type='asi-karti'),
  'istege_bagli', 'zorunluluk güncellendi');                                                               -- 21

select is(
  (select sistem_turu from document_catalog
   where organization_id='10010101-1010-1010-1010-101010101011' and doc_type='asi-karti'),
  true, 'sistem_turu bayrağı istemciden EZİLEMEZ');                                                        -- 22

select throws_ok($$
  select public.delete_document_catalog(jsonb_build_object(
    'organization_id','10010101-1010-1010-1010-101010101011','doc_type','asi-karti'))
$$, 'gecersiz_durum', 'sistem türü silinemez');                                                            -- 23

select is(
  (public.save_document_catalog(jsonb_build_object(
    'organization_id','10010101-1010-1010-1010-101010101011',
    'etiket','Okul Özel Belgesi','kisa_etiket','Özel',
    'zorunluluk','istege_bagli','yenileme','tek_seferlik','son_tarih_gun',30,
    'dosya_izinli',true,'aktif',true,'sira',100))->>'doc_type'),
  'ozel-1', 'okul-özel tür için sunucu slug üretir');                                                      -- 24

select lives_ok($$
  select public.delete_document_catalog(jsonb_build_object(
    'organization_id','10010101-1010-1010-1010-101010101011','doc_type','ozel-1'))
$$, 'kaydı olmayan okul-özel tür silinebilir');                                                            -- 25
```

- [ ] **Step 2: Testi çalıştır, kırmızı olduğunu gör**

```bash
cd e:/Proje/Kayıt
npx -y supabase@2.116.0 test db
```

- [ ] **Step 3: Migration'ı yaz**

`supabase/migrations/20260903140000_g45_katalog_rpc.sql`:

```sql
-- G45 Faz 1 Görev 6 — katalog yazma RPC'leri (spec K-G45-3, §4.4).
--
-- GERİ ALMA (rollback):
--   drop function if exists public.save_document_catalog(jsonb);
--   drop function if exists public.delete_document_catalog(jsonb);
--
-- Yetki: org.settings (owner/admin) — documents.manage DEĞİL. Öğretmen
-- kataloğu OKUR (RLS select) ama DEĞİŞTİREMEZ.

create or replace function public.save_document_catalog(p jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org        uuid;
  v_doc_type   text;
  v_etiket     text;
  v_kisa       text;
  v_aciklama   text;
  v_zorunluluk text;
  v_kosul      text;
  v_yenileme   text;
  v_gun        integer;
  v_dosya      boolean;
  v_aktif      boolean;
  v_sira       integer;
  v_sistem     boolean := false;
  v_n          integer := 1;
  v_satir      record;
begin
  begin
    v_org := nullif(p->>'organization_id','')::uuid;
    v_gun := coalesce(nullif(p->>'son_tarih_gun','')::integer, 30);
    v_sira := coalesce(nullif(p->>'sira','')::integer, 0);
  exception when invalid_text_representation or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;
  if v_org is null then
    raise exception 'gecersiz_girdi';
  end if;

  if not public.role_can(coalesce(public.current_role(v_org), ''), 'org.settings') then
    raise exception 'yetkisiz';
  end if;
  if not exists (
    select 1 from subscriptions s
    where s.organization_id = v_org and s.status in ('active','trialing')
  ) then
    raise exception 'abonelik_yok';
  end if;

  v_doc_type   := nullif(btrim(p->>'doc_type'),'');
  v_etiket     := nullif(btrim(p->>'etiket'),'');
  v_kisa       := nullif(btrim(p->>'kisa_etiket'),'');
  v_aciklama   := nullif(btrim(p->>'aciklama'),'');
  v_zorunluluk := nullif(btrim(p->>'zorunluluk'),'');
  v_kosul      := nullif(btrim(p->>'kosul'),'');
  v_yenileme   := nullif(btrim(p->>'yenileme'),'');
  v_dosya      := coalesce((p->>'dosya_izinli')::boolean, true);
  v_aktif      := coalesce((p->>'aktif')::boolean, true);

  if v_etiket is null or v_kisa is null
     or v_zorunluluk not in ('zorunlu','kosullu','istege_bagli')
     or v_yenileme not in ('tek_seferlik','yillik') then
    raise exception 'gecersiz_girdi';
  end if;
  if v_zorunluluk = 'kosullu' and coalesce(v_kosul,'') <> 'ozel_egitim' then
    raise exception 'gecersiz_girdi';
  end if;
  if v_zorunluluk <> 'kosullu' then
    v_kosul := null;
  end if;

  if v_doc_type is null then
    -- Yeni okul-özel tür: sunucu slug üretir (istemci slug göndermez).
    loop
      v_doc_type := 'ozel-' || v_n;
      exit when not exists (
        select 1 from document_catalog
        where organization_id = v_org and doc_type = v_doc_type
      );
      v_n := v_n + 1;
      if v_n > 200 then
        raise exception 'gecersiz_durum';
      end if;
    end loop;
  else
    -- Mevcut satır: sistem_turu bayrağı İSTEMCİDEN EZİLEMEZ.
    select * into v_satir from document_catalog
    where organization_id = v_org and doc_type = v_doc_type;
    if found then
      v_sistem := v_satir.sistem_turu;
    end if;
  end if;

  insert into document_catalog (
    organization_id, doc_type, etiket, kisa_etiket, aciklama, zorunluluk, kosul,
    yenileme, son_tarih_gun, dosya_izinli, sistem_turu, aktif, sira, updated_by
  ) values (
    v_org, v_doc_type, v_etiket, v_kisa, v_aciklama, v_zorunluluk, v_kosul,
    v_yenileme, v_gun, v_dosya, v_sistem, v_aktif, v_sira, auth.uid()
  )
  on conflict (organization_id, doc_type) do update set
    etiket = excluded.etiket, kisa_etiket = excluded.kisa_etiket,
    aciklama = excluded.aciklama, zorunluluk = excluded.zorunluluk,
    kosul = excluded.kosul, yenileme = excluded.yenileme,
    son_tarih_gun = excluded.son_tarih_gun, dosya_izinli = excluded.dosya_izinli,
    aktif = excluded.aktif, sira = excluded.sira, updated_by = excluded.updated_by
  returning * into v_satir;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (v_org, auth.uid(), 'document_catalog.updated', 'document_catalog', null,
          jsonb_build_object('doc_type', v_doc_type, 'zorunluluk', v_zorunluluk,
                             'aktif', v_aktif));

  return to_jsonb(v_satir);
end;
$$;

revoke all on function public.save_document_catalog(jsonb) from public, anon, authenticated;
grant execute on function public.save_document_catalog(jsonb) to authenticated;

create or replace function public.delete_document_catalog(p jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org      uuid;
  v_doc_type text;
  v_satir    record;
begin
  begin
    v_org := nullif(p->>'organization_id','')::uuid;
  exception when invalid_text_representation then
    raise exception 'gecersiz_girdi';
  end;
  v_doc_type := nullif(btrim(p->>'doc_type'),'');
  if v_org is null or v_doc_type is null then
    raise exception 'gecersiz_girdi';
  end if;

  if not public.role_can(coalesce(public.current_role(v_org), ''), 'org.settings') then
    raise exception 'yetkisiz';
  end if;

  select * into v_satir from document_catalog
  where organization_id = v_org and doc_type = v_doc_type;
  if not found then
    raise exception 'bulunamadi';
  end if;
  if v_satir.sistem_turu then
    raise exception 'gecersiz_durum';   -- sistem türü silinemez, yalnız pasifleştirilir
  end if;
  if exists (
    select 1 from child_documents
    where organization_id = v_org and doc_type = v_doc_type
  ) then
    raise exception 'gecersiz_durum';   -- kaydı olan tür silinemez (FK restrict ikinci savunma)
  end if;

  delete from document_catalog where organization_id = v_org and doc_type = v_doc_type;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (v_org, auth.uid(), 'document_catalog.updated', 'document_catalog', null,
          jsonb_build_object('doc_type', v_doc_type, 'silindi', true));
end;
$$;

revoke all on function public.delete_document_catalog(jsonb) from public, anon, authenticated;
grant execute on function public.delete_document_catalog(jsonb) to authenticated;
```

- [ ] **Step 4: Testi çalıştır, yeşil olduğunu gör**

```bash
cd e:/Proje/Kayıt
npx -y supabase@2.116.0 db reset
npx -y supabase@2.116.0 test db
```

Beklenen: `100_g45_evrak_katalog.sql` 25/25 PASS.

- [ ] **Step 5: Commit**

```bash
cd e:/Proje/Kayıt
git add supabase/migrations/20260903140000_g45_katalog_rpc.sql
git add supabase/tests/database/100_g45_evrak_katalog.sql
git commit -F - <<'EOF'
feat(evrak): G45 Görev 6 — katalog yazma RPC'leri

save_document_catalog okulun belge ayarlarını (zorunluluk, koşul, yenileme,
son tarih, tarama izni, aktiflik, sıra) günceller ve okul-özel tür için slug
üretir; sistem_turu bayrağı istemciden ezilemez. delete_document_catalog
yalnız kaydı olmayan okul-özel türü siler.

Yetki org.settings — öğretmen kataloğu okur ama değiştiremez.

Co-Authored-By: Claude Opus 5 (1M context) <noreply@anthropic.com>
EOF
```

---

## Görev 7: Zil sayacı ve kesin kayıt bağı

**Files:**
- Create: `supabase/migrations/20260903150000_g45_sayac_ve_kayit.sql`
- Modify: `supabase/tests/database/101_g45_uyum.sql` (plan 12 → 16)

**Interfaces:**
- Consumes: Görev 4'ün uyum CTE'si (KK6 kopyası).
- Produces: `get_pending_counts` dönüşünde `eksik_evrak` anahtarı (owner/admin, teacher, parent
  dallarında); `enroll_application` `children` INSERT'ünde `special_education`;
  `upsert_child_with_guardians` payload'ında `special_education`.

- [ ] **Step 1: Güncel gövdeleri bul ve oku**

```bash
cd e:/Proje/Kayıt
grep -n "function public.get_pending_counts" supabase/migrations/20260828210000_g38_oturum_rpc.sql
grep -n "insert into children" supabase/migrations/20260829170000_g41_kayit_rpc.sql
grep -rn "function public.upsert_child_with_guardians" supabase/migrations/*.sql | tail -1
```

Bu üç fonksiyonun **en güncel gövdeleri** taban alınır; `create or replace` ile tam gövde
kopyalanıp yalnız ilgili satırlar eklenir. İmzalar DEĞİŞMEZ.

- [ ] **Step 2: Yeni assert'leri yaz (kırmızı olacak)**

`101_g45_uyum.sql`'de `select plan(16);` yap; `finish()` üstüne ekle:

```sql
-- ── (13)-(16) Zil sayacı ve kesin kayıt bağı ────────────────────────
set local role authenticated;
set local request.jwt.claims = '{"sub":"aaaaa101-0000-0000-0000-000000000001","role":"authenticated"}';
select is(
  (public.get_pending_counts('10110101-1010-1010-1010-101010101011', null)->>'eksik_evrak')::int,
  2, 'owner zilinde iki eksik evraklı öğrenci sayılır');                                                   -- 13

select ok(
  (public.get_pending_counts('10110101-1010-1010-1010-101010101011', null)->>'eksik_evrak')::int
  = (select (public.get_document_compliance(jsonb_build_object(
       'organization_id','10110101-1010-1010-1010-101010101011'))->'ozet'->>'eksik')::int),
  'zil sayacı ile uyum özeti BİREBİR aynı sayıyı verir (KK6 kopya paritesi)');                             -- 14

set local request.jwt.claims = '{"sub":"ccccc101-0000-0000-0000-000000000001","role":"authenticated"}';
select is(
  (public.get_pending_counts('10110101-1010-1010-1010-101010101011', null)->>'eksik_evrak')::int,
  1, 'veli zilinde yalnız kendi çocuğunun eksiği sayılır');                                                -- 15

reset role;
select has_column('public','children','special_education','special_education kolonu duruyor');            -- 16
```

- [ ] **Step 3: Migration'ı yaz**

`supabase/migrations/20260903150000_g45_sayac_ve_kayit.sql`. Üç `create or replace` içerir;
her birinin gövdesi Step 1'de bulunan en güncel sürümden **tam kopyalanır** ve yalnız aşağıdaki
eklemeler yapılır:

**(a) `get_pending_counts`** — owner/admin, teacher ve parent dallarına `eksik_evrak` anahtarı.
Sayaç ifadesi, Görev 4'ün CTE'sinin **birebir kopyasıdır** (KK6):

```sql
-- owner/admin dalında, mevcut jsonb_build_object'e eklenecek anahtar:
--   'eksik_evrak', v_eksik_evrak
-- Bildirimden ÖNCE hesaplanacak blok:
select count(distinct r.id) into v_eksik_evrak
from (
  select c.id, c.enrollment_date, c.special_education
  from children c
  where c.organization_id = p_org
    and c.deleted_at is null
    and c.status in ('active','on_leave')
    and c.location_id in (select public.current_location_ids(p_org))
    and (p_location is null or c.location_id = p_location)
) r
join document_catalog dc on dc.organization_id = p_org and dc.aktif
left join child_documents cd
  on cd.organization_id = p_org and cd.child_id = r.id and cd.doc_type = dc.doc_type
where (dc.zorunluluk = 'zorunlu'
       or (dc.zorunluluk = 'kosullu' and dc.kosul = 'ozel_egitim' and r.special_education))
  and (coalesce(cd.durum,'bekleniyor') not in ('teslim_edildi','onaylandi')
       or (dc.yenileme = 'yillik' and cd.donem is not null and cd.donem < public.aktif_egitim_yili()));
```

teacher dalında `r` alt sorgusuna `and c.id in (select public.current_teacher_child_ids())`,
parent dalında `and c.id in (select public.current_guardian_child_ids())` eklenir; parent dalında
`current_location_ids` süzgeci **uygulanmaz** (veli lokasyon üyesi değildir — mevcut parent dalının
kalıbına bakılarak doğrulanır).

**(b) `enroll_application`** — `insert into children (...)` listesine `special_education` eklenir:

```sql
  insert into children (
    organization_id, class_id, first_name, last_name, birth_date, gender,
    enrollment_date, status, special_education
  ) values (
    v_org, v_class_id, v_app.child_first_name, v_app.child_last_name,
    v_app.birth_date, v_app.gender, current_date, 'active',
    coalesce(v_app.special_education, false)
  )
  returning id into v_child_id;
```

**(c) `upsert_child_with_guardians`** — çocuk payload'ından `special_education` okunur ve
insert/update listelerine eklenir:

```sql
  v_special := coalesce((p->'child'->>'special_education')::boolean, false);
```

⚠ `p` içindeki çocuk nesnesinin gerçek yolu (`p->'child'` mi düz `p` mi) Step 1'de okunan gövdeden
doğrulanır.

- [ ] **Step 4: Testi çalıştır, yeşil olduğunu gör**

```bash
cd e:/Proje/Kayıt
npx -y supabase@2.116.0 db reset
npx -y supabase@2.116.0 test db
```

Beklenen: `101_g45_uyum.sql` 16/16 PASS; `84_g30_on_kayit.sql` ve kura akış testleri
(`98_g41_akis_*.sql`) de yeşil — `enroll_application` gövdesi bozulmamış olmalı.

- [ ] **Step 5: Commit**

```bash
cd e:/Proje/Kayıt
git add supabase/migrations/20260903150000_g45_sayac_ve_kayit.sql
git add supabase/tests/database/101_g45_uyum.sql
git commit -F - <<'EOF'
feat(evrak): G45 Görev 7 — eksik evrak zil sayacı ve kesin kayıt bağı

get_pending_counts owner/admin, teacher ve veli dallarına eksik_evrak anahtarı
eklendi; sayaç ifadesi uyum RPC'sinin CTE'siyle birebir aynı (pgTAP parite
assert'i ile kilitlendi). İmza değişmedi.

enroll_application kesin kayıtta applications.special_education değerini
children'a taşır; upsert_child_with_guardians alanı düzenlenebilir kılar —
RAM raporunun koşul kaynağı böylece dolar.

Co-Authored-By: Claude Opus 5 (1M context) <noreply@anthropic.com>
EOF
```

---

## Görev 8: Ön kayıt formunun belge listesi

**Files:**
- Create: `supabase/migrations/20260903160000_g45_prereg_katalog.sql`
- Modify: `supabase/tests/database/84_g30_on_kayit.sql`

**Interfaces:**
- Produces: `get_prereg_form(p_kod text)` dönüşünde `belgeler` alanı artık
  `[{"doc_type","etiket","aciklama"}]` biçiminde ve okulun kataloğundan gelir.

- [ ] **Step 1: Mevcut sabit dizinin assert'ini bul**

```bash
cd e:/Proje/Kayıt
grep -n "nufus_cuzdani_fotokopisi" supabase/tests/database/84_g30_on_kayit.sql
grep -n "belgeler" supabase/migrations/20260826100000_g31_hukuki_metin_v2.sql
```

- [ ] **Step 2: Assert'i yeni sözleşmeye çevir (kırmızı olacak)**

`84_g30_on_kayit.sql`'de sabit altı-slug'ı doğrulayan assert'i şununla değiştir (assert numarası
ve `plan()` sayısı DEĞİŞMEZ — yalnız iddia değişir):

```sql
select is(
  (select count(*)::int from jsonb_array_elements(
    (public.get_prereg_form('okul-a84-test')->'belgeler'))),
  5, 'ön kayıt formu okulun kataloğundaki beş zorunlu belgeyi listeler');
```

⚠ Fikstürdeki org'un slug'ını ve o org için beklenen zorunlu belge sayısını Step 1'deki
`grep` çıktısına göre doğrula (varsayılan set: beş `zorunlu` + bir `kosullu`; koşullu belge
ön kayıtta **listelenmez** çünkü henüz çocuk ve özel eğitim beyanı yoktur).

- [ ] **Step 3: Migration'ı yaz**

`supabase/migrations/20260903160000_g45_prereg_katalog.sql`. `get_prereg_form`'un
**G31 gövdesi** (`20260826100000_g31_hukuki_metin_v2.sql:323-405`) tam kopyalanır; yalnız sabit
dizi satırı değişir:

```sql
-- ESKİ (kaldırılır):
--   'belgeler', jsonb_build_array(
--     'nufus_cuzdani_fotokopisi','ikametgah_belgesi','saglik_raporu',
--     'fotograf','asi_karti','dogum_belgesi'),
--
-- YENİ (E11): okulun kendi kataloğundan, yalnız aktif ve zorunlu türler.
-- Koşullu türler (RAM raporu) ön kayıtta listelenmez — özel eğitim beyanı
-- henüz alınmamıştır ve her aday velisine gösterilmesi damgalayıcı olurdu.
    'belgeler', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'doc_type', dc.doc_type,
        'etiket',   dc.etiket,
        'aciklama', dc.aciklama
      ) order by dc.sira), '[]'::jsonb)
      from document_catalog dc
      where dc.organization_id = v_org
        and dc.aktif
        and dc.zorunluluk = 'zorunlu'
    ),
```

Fonksiyonun ACL bloğu (service_role-only) **aynen tekrarlanır**.

- [ ] **Step 4: Testi çalıştır, yeşil olduğunu gör**

```bash
cd e:/Proje/Kayıt
npx -y supabase@2.116.0 db reset
npx -y supabase@2.116.0 test db
```

- [ ] **Step 5: Commit**

```bash
cd e:/Proje/Kayıt
git add supabase/migrations/20260903160000_g45_prereg_katalog.sql
git add supabase/tests/database/84_g30_on_kayit.sql
git commit -F - <<'EOF'
feat(evrak): G45 Görev 8 — ön kayıt belge listesi okulun kataloğundan gelir

get_prereg_form'un sabit altı slug'ı (nüfus cüzdanı, ikametgah, sağlık raporu,
fotoğraf, aşı kartı, doğum belgesi) kaldırıldı; liste artık okulun gerçekten
istediği aktif zorunlu belgelerden üretiliyor. Koşullu türler ön kayıtta
listelenmez.

Dosya yükleme EKLENMEDİ — K-C10=A kullanıcı kararı ve iki bekçi testi aynen
geçerli.

Co-Authored-By: Claude Opus 5 (1M context) <noreply@anthropic.com>
EOF
```

---

## Görev 9: Edge Function — katalog ve rıza kapısı

**Files:**
- Modify: `supabase/functions/manage-child-documents/index.ts`
- Create: `apps/web/tests/functions/evrak-riza-kapisi.test.ts`

**Interfaces:**
- Produces: `request-upload` ve `finalize` aksiyonlarında iki yeni kapı; yeni hata kodu
  `riza_yok` → **403**.

- [ ] **Step 1: Testi yaz (kırmızı olacak)**

`apps/web/tests/functions/evrak-riza-kapisi.test.ts` — mevcut EF bekçi testlerinin kalıbını
izler (`grep -n "describe" apps/web/tests/functions/destek-kesme-bekci.test.ts` ile bak):

```ts
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const kaynak = readFileSync(
  fileURLToPath(new URL('../../../../supabase/functions/manage-child-documents/index.ts', import.meta.url)),
  'utf8',
);

describe('manage-child-documents — G45 katalog ve rıza kapısı', () => {
  it('riza_yok hata kodu 403 ile eşlenir', () => {
    expect(kaynak).toMatch(/riza_yok:\s*403/);
  });

  it('sağlık rızası aranan belge türleri açıkça listelenir', () => {
    expect(kaynak).toContain("'asi-karti'");
    expect(kaynak).toContain("'ram-heyet-raporu'");
    expect(kaynak).toMatch(/RIZA_GEREKEN_TURLER/);
  });

  it('katalog aktiflik ve dosya_izinli kapısı vardır', () => {
    expect(kaynak).toMatch(/document_catalog/);
    expect(kaynak).toMatch(/dosya_izinli/);
  });

  it('sabit sekiz slug listesi (DOC_TYPE_SLUGS) KALDIRILDI', () => {
    expect(kaynak).not.toMatch(/DOC_TYPE_SLUGS/);
  });
});
```

- [ ] **Step 2: Testi çalıştır, kırmızı olduğunu gör**

```bash
cd e:/Proje/Kayıt/apps/web
npx vitest run tests/functions/evrak-riza-kapisi.test.ts
```

- [ ] **Step 3: EF'i değiştir**

`supabase/functions/manage-child-documents/index.ts`:

1. `DOC_TYPE_SLUGS` sabitini ve ona dayanan doğrulamayı **kaldır** (katalog artık tek kaynak).
2. `ERROR_STATUS` haritasına ekle: `riza_yok: 403,`
3. Rıza gereken türleri tanımla:

```ts
// G45 E9: bu iki tür ıslak belgede özel nitelikli sağlık verisi taşır
// (KVKK md.6). Taranmış kopya yüklenecekse çocuğun health_data açık rızası
// aranır. "Teslim alındı" işareti (set_child_document) bu kapıdan MUAFTIR —
// işaretin kendisi sağlık verisi değildir (Dalga 3 TASARIM KARARI 1).
const RIZA_GEREKEN_TURLER = new Set(['asi-karti', 'ram-heyet-raporu']);
```

4. `request-upload` ve `finalize` içinde, çocuk erişimi doğrulandıktan **sonra**, storage
işleminden **önce** şu kapıyı ekle (service_role client ile):

```ts
const { data: katalog } = await service
  .from('document_catalog')
  .select('aktif, dosya_izinli')
  .eq('organization_id', organizationId)
  .eq('doc_type', docType)
  .maybeSingle();

if (!katalog || !katalog.aktif || !katalog.dosya_izinli) {
  return err('gecersiz_durum');
}

if (RIZA_GEREKEN_TURLER.has(docType)) {
  const { data: riza } = await service
    .from('consents')
    .select('id')
    .eq('organization_id', organizationId)
    .eq('subject_type', 'child')
    .eq('subject_id', childId)
    .eq('consent_type', 'health_data')
    .is('revoked_at', null)
    .maybeSingle();
  if (!riza) {
    return err('riza_yok');
  }
}
```

⚠ `consents` tablosunun gerçek kolon adlarını (`subject_type`/`subject_id`/`consent_type`/
`revoked_at`) `grep -n "create table" -A 20 supabase/migrations/20260804110000_consents.sql`
ile doğrula.

⚠ `err()` yardımcısının gerçek adını ve imzasını dosyanın başındaki yardımcılardan teyit et.

- [ ] **Step 4: Testi çalıştır, yeşil olduğunu gör**

```bash
cd e:/Proje/Kayıt/apps/web
npx vitest run tests/functions/evrak-riza-kapisi.test.ts
npx vitest run tests/ef-cors-guard.test.ts tests/functions/destek-kesme-bekci.test.ts
```

Beklenen: dördü de PASS. ⚠ `destek-kesme-bekci` aksiyon başına `destekKesmeKodu` sayar —
aksiyon eklenmediği için sayı değişmemeli.

- [ ] **Step 5: Commit**

```bash
cd e:/Proje/Kayıt
git add supabase/functions/manage-child-documents/index.ts
git add apps/web/tests/functions/evrak-riza-kapisi.test.ts
git commit -F - <<'EOF'
feat(evrak): G45 Görev 9 — belge yüklemede katalog ve sağlık rızası kapısı

Edge Function'daki sabit sekiz slug listesi kaldırıldı; belge türü artık
document_catalog'dan doğrulanıyor (aktif ve tarama izinli olmalı).

Aşı kartı ve RAM raporu taraması yüklenirken çocuğun geçerli health_data açık
rızası aranıyor; yoksa riza_yok (403). Teslim işareti bu kapıdan muaf —
işaretin kendisi sağlık verisi değil.

Co-Authored-By: Claude Opus 5 (1M context) <noreply@anthropic.com>
EOF
```

---

## Görev 10: TypeScript katmanı (E13)

**Files:**
- Modify: `packages/shared/src/documents.ts`
- Modify: `apps/web/src/features/documents/api.ts`
- Modify: `apps/web/src/features/documents/messages.ts`
- Modify: `apps/web/tests/shared/documents.test.ts`, `tests/features/documents-api.test.ts`,
  `tests/excel.test.tsx`, `tests/features/resmi-yazi.test.tsx`, `tests/print-alanlari.test.tsx`,
  `tests/routes/documents.test.tsx`

**Interfaces:**
- Produces: `fetchDocumentCompliance(orgId, locationId?)`, `fetchGuardianDocuments(orgId, childId)`,
  `setChildDocument(input)`, `saveDocumentCatalog(input)`, `deleteDocumentCatalog(orgId, docType)`,
  `fetchDocumentCatalog(orgId)` ve bunların tipleri — **Faz 2 ve Faz 3 bu imzaları tüketir**.

- [ ] **Step 1: `@shared/documents` sadeleşmesini yaz**

`packages/shared/src/documents.ts` içeriğini şununla değiştir:

```ts
import { z } from 'zod';

// G45 E13 — Belge etiketleri artık document_catalog tablosunda yaşar.
// Buradaki liste yalnız VARSAYILAN SİSTEM TÜRLERİNİN tohumudur: yeni org'da
// trigger'ın ürettiği dokuz satırın slug'ları. Gösterimdeki etiket/açıklama
// DAİMA katalogdan gelir — okul kendi adlandırmasını yazabildiği için koddaki
// bir sözlük ikinci ve çelişkili bir doğruluk kaynağı olurdu.
export const DOCUMENT_TYPE_SLUGS = [
  'acil-durum-formu',
  'veli-sozlesmesi',
  'ogrenci-bilgi-formu',
  'asi-karti',
  'ram-heyet-raporu',
  'kvkk-onayi',
  'anne-foto',
  'baba-foto',
  'ucuncu-kisi-teslim',
] as const;

// Katalog org düzeyinde genişletilebildiği için tip kapalı bir birlik DEĞİL.
export type DocumentTypeSlug = string;

export const DOCUMENT_DURUMLARI = [
  'bekleniyor',
  'teslim_edildi',
  'onaylandi',
  'duzeltme_istendi',
] as const;
export type DocumentDurum = (typeof DOCUMENT_DURUMLARI)[number];

export const DOCUMENT_ZORUNLULUK = ['zorunlu', 'kosullu', 'istege_bagli'] as const;
export type DocumentZorunluluk = (typeof DOCUMENT_ZORUNLULUK)[number];

export const DOCUMENT_YENILEME = ['tek_seferlik', 'yillik'] as const;
export type DocumentYenileme = (typeof DOCUMENT_YENILEME)[number];

const slugSemasi = z
  .string()
  .trim()
  .regex(/^[a-z0-9-]{3,40}$/, 'Geçerli bir belge türü seçin');

export const belgeDurumSchema = z
  .object({
    docType: slugSemasi,
    durum: z.enum(DOCUMENT_DURUMLARI, 'Geçerli bir durum seçin'),
    notMetni: z.string().trim().max(500, 'Not en fazla 500 karakter olabilir').optional(),
  })
  .refine((v) => v.durum !== 'duzeltme_istendi' || (v.notMetni?.length ?? 0) > 0, {
    message: 'Düzeltme istenirken gerekçe yazılmalıdır',
    path: ['notMetni'],
  });

export type BelgeDurumInput = z.infer<typeof belgeDurumSchema>;

export const katalogSchema = z.object({
  docType: slugSemasi.optional(),
  etiket: z.string().trim().min(2, 'Belge adı en az 2 karakter olmalı').max(80),
  kisaEtiket: z.string().trim().min(2, 'Kısa ad en az 2 karakter olmalı').max(20),
  aciklama: z.string().trim().max(300).optional(),
  zorunluluk: z.enum(DOCUMENT_ZORUNLULUK, 'Zorunluluk seçin'),
  kosul: z.literal('ozel_egitim').nullable().optional(),
  yenileme: z.enum(DOCUMENT_YENILEME, 'Yenilenme sıklığı seçin'),
  sonTarihGun: z.number().int().min(0).max(365),
  dosyaIzinli: z.boolean(),
  aktif: z.boolean(),
  sira: z.number().int().min(0).max(9999),
});

export type KatalogInput = z.infer<typeof katalogSchema>;
```

- [ ] **Step 2: `features/documents/api.ts` sarmalayıcılarını yaz**

Mevcut `fetchChildDocuments`, `setChildDocument`, `missingDocs`, `isFullyCompliant`,
`computeComplianceStats`, `filterDocumentRows` bloklarını şununla değiştir (yükleme
sarmalayıcıları `requestDocumentUpload`/`finalizeDocument`/`signDocumentView`/
`uploadChildDocumentFile` **AYNEN KALIR**):

```ts
export interface DocumentBelgeHucresi {
  docType: string;
  etiket: string;
  kisaEtiket: string;
  aciklama: string | null;
  zorunluluk: DocumentZorunluluk;
  yenileme: DocumentYenileme;
  dosyaIzinli: boolean;
  sira: number;
  gerekli: boolean;
  durum: DocumentDurum;
  eksik: boolean;
  geciken: boolean;
  yenilenmeli: boolean;
  sonTarih: string | null;
  teslimTarihi: string | null;
  notMetni: string | null;
  dosyaVar: boolean;
}

export interface DocumentChildRow {
  childId: string;
  ad: string;
  soyad: string;
  classId: string | null;
  sinif: string | null;
  sinifRenk: number | null;
  specialEducation: boolean;
  gerekliSayisi: number;
  tamamSayisi: number;
  eksikSayisi: number;
  gecikenSayisi: number;
  belgeler: DocumentBelgeHucresi[];
}

export interface DocumentComplianceOzet {
  toplam: number;
  eksiksiz: number;
  eksik: number;
  geciken: number;
  oran: number;
}

export interface DocumentCompliance {
  satirlar: DocumentChildRow[];
  ozet: DocumentComplianceOzet;
}

export const documentKeys = {
  all: (orgId: string) => ['org', orgId, 'documents'] as const,
  compliance: (orgId: string, kampus?: string) =>
    kampus === undefined
      ? (['org', orgId, 'documents', 'compliance'] as const)
      : (['org', orgId, 'documents', 'compliance', kampus] as const),
  catalog: (orgId: string) => ['org', orgId, 'documents', 'catalog'] as const,
  guardian: (orgId: string, childId: string) =>
    ['org', orgId, 'documents', 'guardian', childId] as const,
};

export async function fetchDocumentCompliance(
  orgId: string,
  locationId?: string | null,
): Promise<DocumentCompliance> {
  const { data, error } = await supabase.rpc('get_document_compliance', {
    p: { organization_id: orgId, ...(locationId ? { location_id: locationId } : {}) },
  });
  if (error) throw new Error(error.message);
  const ham = data as {
    satirlar: Record<string, unknown>[];
    ozet: DocumentComplianceOzet;
  };
  return {
    ozet: ham.ozet,
    satirlar: ham.satirlar.map((s) => ({
      childId: s.child_id as string,
      ad: s.ad as string,
      soyad: s.soyad as string,
      classId: (s.class_id as string | null) ?? null,
      sinif: (s.sinif as string | null) ?? null,
      sinifRenk: (s.sinif_renk as number | null) ?? null,
      specialEducation: Boolean(s.special_education),
      gerekliSayisi: Number(s.gerekli_sayisi ?? 0),
      tamamSayisi: Number(s.tamam_sayisi ?? 0),
      eksikSayisi: Number(s.eksik_sayisi ?? 0),
      gecikenSayisi: Number(s.geciken_sayisi ?? 0),
      belgeler: ((s.belgeler as Record<string, unknown>[]) ?? []).map((b) => ({
        docType: b.doc_type as string,
        etiket: b.etiket as string,
        kisaEtiket: b.kisa_etiket as string,
        aciklama: (b.aciklama as string | null) ?? null,
        zorunluluk: b.zorunluluk as DocumentZorunluluk,
        yenileme: b.yenileme as DocumentYenileme,
        dosyaIzinli: Boolean(b.dosya_izinli),
        sira: Number(b.sira ?? 0),
        gerekli: Boolean(b.gerekli),
        durum: b.durum as DocumentDurum,
        eksik: Boolean(b.eksik),
        geciken: Boolean(b.geciken),
        yenilenmeli: Boolean(b.yenilenmeli),
        sonTarih: (b.son_tarih as string | null) ?? null,
        teslimTarihi: (b.teslim_tarihi as string | null) ?? null,
        notMetni: (b.not_metni as string | null) ?? null,
        dosyaVar: Boolean(b.dosya_var),
      })),
    })),
  };
}

export async function setChildDocument(
  orgId: string,
  childId: string,
  input: BelgeDurumInput,
): Promise<void> {
  const { error } = await supabase.rpc('set_child_document', {
    p: {
      organization_id: orgId,
      child_id: childId,
      doc_type: input.docType,
      durum: input.durum,
      ...(input.notMetni ? { not_metni: input.notMetni } : {}),
    },
  });
  if (error) throw new Error(error.message);
}
```

Katalog ve veli sarmalayıcıları aynı kalıpla eklenir (`fetchDocumentCatalog`,
`saveDocumentCatalog`, `deleteDocumentCatalog`, `fetchGuardianDocuments`).

- [ ] **Step 3: `messages.ts`'i güncelle**

`DOCUMENT_META`, `belgeKisaEtiket`, `belgeAciklama` bloklarını **kaldır** (etiketler artık
veriden gelir). `mapDocumentsError` zincirine ekle — **yeni kod mevcut kodların alt dizesi
olmamalı**:

```ts
  if (kod.includes('riza_yok')) return DOCUMENTS_METIN.hatalar.rizaYok;
```

ve `DOCUMENTS_METIN.hatalar` nesnesine:

```ts
  rizaYok:
    'Bu belgenin taranmış kopyasını yükleyebilmek için önce velinin sağlık verisi açık rızası alınmalıdır.',
```

Ayrıca durum ve zorunluluk etiket haritalarını ekle:

```ts
export const BELGE_DURUM_ETIKETLERI: Record<DocumentDurum, string> = {
  bekleniyor: 'Bekleniyor',
  teslim_edildi: 'Teslim edildi',
  onaylandi: 'Onaylandı',
  duzeltme_istendi: 'Düzeltme istendi',
};

export const BELGE_DURUM_TONE: Record<DocumentDurum, 'neutral' | 'info' | 'success' | 'warning'> = {
  bekleniyor: 'neutral',
  teslim_edildi: 'info',
  onaylandi: 'success',
  duzeltme_istendi: 'warning',
};

export const BELGE_ZORUNLULUK_ETIKETLERI: Record<DocumentZorunluluk, string> = {
  zorunlu: 'Zorunlu',
  kosullu: 'Koşullu',
  istege_bagli: 'İsteğe bağlı',
};
```

- [ ] **Step 4: Etkilenen testleri güncelle**

```bash
cd e:/Proje/Kayıt/apps/web
npx vitest run tests/shared/documents.test.ts tests/features/documents-api.test.ts \
  tests/excel.test.tsx tests/features/resmi-yazi.test.tsx tests/print-alanlari.test.tsx \
  tests/routes/documents.test.tsx
```

Her kırmızıyı sırayla düzelt:
- `tests/shared/documents.test.ts`: `DOCUMENT_TYPES` ve etiket assert'lerini kaldır; slug
  sayısını 9 yap; `belgeDurumSchema` ve `katalogSchema` için testler ekle (düzeltme notu
  zorunluluğu dâhil).
- `tests/excel.test.tsx`, `tests/features/resmi-yazi.test.tsx`, `tests/print-alanlari.test.tsx`:
  `Record<DocumentTypeSlug, …>` fikstürleri artık `Record<string, …>`; `belgeKisaEtiket`
  çağrıları katalog fikstüründen gelen `kisaEtiket` alanıyla değişir.
- `tests/routes/documents.test.tsx`: RPC mock'u `get_document_compliance` döndürecek şekilde
  yeniden yazılır (ekranın kendisi Faz 2'de değişecek; bu turda **yalnız derlenir ve mevcut
  davranışı korur**).

⚠ `/documents` ekranı bu görevde **kırılabilir**. Faz 1'in kabul ölçütü ekranın *çalışması*
değil, tip ve test katmanının tutarlı olmasıdır — ekranın yeniden yazımı Faz 2'nin ilk
görevidir. Ekran geçici olarak `fetchDocumentCompliance`'ın çıktısını eski `DocumentChildRow`
şekline uyarlayan ince bir adaptörle ayakta tutulur; adaptör Faz 2'de silinir.

- [ ] **Step 5: Tam süit ve derleme**

```bash
cd e:/Proje/Kayıt/apps/web
npm run lint
npm run build
npm run test
npm run check:bundle
```

Beklenen: lint temiz, `tsc --noEmit` hatasız, tüm vitest yeşil, entry ≤ 260 KB.

- [ ] **Step 6: Commit**

```bash
cd e:/Proje/Kayıt
git add packages/shared/src/documents.ts
git add apps/web/src/features/documents/api.ts apps/web/src/features/documents/messages.ts
git add apps/web/tests/shared/documents.test.ts apps/web/tests/features/documents-api.test.ts
git add apps/web/tests/excel.test.tsx apps/web/tests/features/resmi-yazi.test.tsx
git add apps/web/tests/print-alanlari.test.tsx apps/web/tests/routes/documents.test.tsx
git commit -F - <<'EOF'
refactor(evrak): G45 Görev 10 — belge etiketleri koddan veritabanına taşındı

DOCUMENT_TYPE_ETIKETLERI, DOCUMENT_TYPES ve DOCUMENT_META sözlükleri
kaldırıldı; değerleri Görev 1'in katalog tohumuna taşınmıştı. Slug listesi
varsayılan sistem türlerinin tohumu olarak korundu ve ram-heyet-raporu ile
dokuza çıktı. DocumentTypeSlug artık kapalı birlik değil.

Yeni RPC sarmalayıcıları: fetchDocumentCompliance, fetchDocumentCatalog,
saveDocumentCatalog, deleteDocumentCatalog, fetchGuardianDocuments ve dört
durumlu setChildDocument. riza_yok hatası Türkçe mesaja eşlendi.

Co-Authored-By: Claude Opus 5 (1M context) <noreply@anthropic.com>
EOF
```

---

## Görev 11: Doküman senkronu ve faz kapanışı

**Files:**
- Modify: `teknik-mimari.md`
- Modify: `docs/superpowers/specs/2026-09-03-g45-evrak-takibi-design.md`
- Create: `docs/audit/45-evrak-takibi.md`

- [ ] **Step 1: `teknik-mimari.md` §7.2r bölümünü yaz**

§7.2q'nun (G39) hemen ardına yeni bölüm ekle: `document_catalog` DDL'i, `child_documents`
genişletmesi, `children.special_education`, dört durumlu döngü, uyum tanımı (§5.1-5.4 özeti),
bağlayıcı ürün kararları (K-G45-1..8 özeti) ve erişim/kapı paragrafı.

- [ ] **Step 2: §7.3, §7.4, §11.1 ve §19'u güncelle**

- §7.3 tablo listesine `document_catalog`
- §7.4 RPC/EF envanterine altı yeni fonksiyon ve `manage-child-documents`'ın yeni kapıları
- §11.1'de `/documents` satırının davranışını güncelle
- §19 karar kaydına K-G45-1..8 ve E1..E13 satırları

- [ ] **Step 3: Spec'teki iki sapmayı düzelt**

`docs/superpowers/specs/2026-09-03-g45-evrak-takibi-design.md`:
- §5.3'te `aktif_egitim_yili()` **`stable`** olarak düzeltilir (KK4).
- §4.4 tablosundaki `aktif_egitim_yili` satırına gerçek imza yazılır.
- pgTAP dosya adları `100_g45_evrak_katalog.sql` / `101_g45_uyum.sql` olarak teyit edilir.

- [ ] **Step 4: Aydınlatma metnine işleme amacını ekle (spec §9)**

`legal_texts` tablosundaki güncel `kvkk_aydinlatma` metninin **yeni bir sürümü** eklenir;
mevcut sürüm değiştirilmez (`consents.text_version` geçmişi bozulmamalı). İşlenen veri
kategorileri bölümüne şu amaç satırı girer:

> **Kayıt belgelerinin teslim takibi.** Okulun kayıt sırasında istediği belgelerin
> (acil durum formu, veli sözleşmesi, öğrenci bilgi formu, aşı kartı, varsa RAM raporu,
> KVKK açık rıza onayı) teslim edilip edilmediği; teslim tarihi ve varsa okulun sisteme
> yüklediği taranmış kopya. Aşı kartı ve RAM raporunun taranmış kopyası yalnız sağlık
> verisi açık rızanız varsa saklanır; rıza vermezseniz yalnız belgenin teslim edilip
> edilmediği kaydedilir. Saklama süresi: öğrencinin kaydının sona ermesinden itibaren
> okulun belirlediği süre.

Metnin nasıl ekleneceğini `grep -rn "legal_texts" supabase/migrations/*.sql | tail -3` ile
bulunan en güncel migration'dan (G31 hukuki metin v2) kopyala; sürüm etiketi bir artırılır.

⚠ Bu metin **hukuki tavsiye değildir**; spec §3'teki hukukçu incelemesi önerisi geçerliliğini
korur ve rapora yazılır.

- [ ] **Step 5: Faz raporunu yaz**

`docs/audit/45-evrak-takibi.md` — Faz 1 bölümü: ne yapıldı, hangi bekçiler yeşil, ölçümler
(pgTAP assert sayısı, vitest sayısı, bundle), kapsam dışı bulgular, Faz 2'ye devirler:
- `/documents` ekranının adaptörle ayakta tutulduğu ve Faz 2'de yeniden yazılacağı
- `is_submitted` kolonunun düşürülmesinin ayrı karta devredildiği
- `get_document_compliance` performans ölçümünün 500+ çocukta tekrarlanması gerektiği
- Keşifte bulunan kapsam dışı üç bulgu (ölü `child.view` izni;
  `sihirbaz-adimlari.tsx:151-159` ham `<button>`; `teknik-mimari.md:3064,3121`'deki
  `/on-kayit/:kod` yazımının gerçekle çelişmesi)

- [ ] **Step 6: Tam doğrulama**

```bash
cd e:/Proje/Kayıt
npx -y supabase@2.116.0 db reset
npx -y supabase@2.116.0 test db
cd apps/web
npm run lint && npm run build && npm run test && npm run check:bundle
```

Hepsinin çıktısını rapora yapıştır. **Hiçbir sayı tahmin edilmez, ölçülür.**

- [ ] **Step 7: Commit**

```bash
cd e:/Proje/Kayıt
git add teknik-mimari.md
git add docs/superpowers/specs/2026-09-03-g45-evrak-takibi-design.md
git add docs/audit/45-evrak-takibi.md
git commit -F - <<'EOF'
docs(evrak): G45 Faz 1 — teknik mimari §7.2r ve faz kapanış raporu

document_catalog, child_documents durum modeli ve children.special_education
master dokümana işlendi; RPC/EF envanteri, ekran envanteri ve karar kaydı
güncellendi. Spec'teki iki sapma (aktif_egitim_yili stable, pgTAP dosya
numaraları) düzeltildi.

Faz 1 kapanış raporu ölçümlerle birlikte docs/audit/45-evrak-takibi.md'de;
Faz 2'ye dört devir kaydedildi.

Co-Authored-By: Claude Opus 5 (1M context) <noreply@anthropic.com>
EOF
```

---

## Faz 1 kabul ölçütü

- [ ] `npx -y supabase@2.116.0 test db` tamamı yeşil (yeni: `100_g45_evrak_katalog.sql` 25,
      `101_g45_uyum.sql` 16, genişletilen `34_child_documents.sql` 45)
- [ ] `86_g34_roller.sql` literal-rol sayacı hâlâ **22**
- [ ] `95_g40_grant_paritesi.sql` yeşil, #8 ve #10 sabit listeleri değişmemiş
- [ ] `66_mfa_aal_politika.sql` ve `90_g38_destek_oturumu.sql` yeni tabloyu kabul ediyor
- [ ] `npm run build` ve `npm run test` yeşil, entry ≤ 260 KB
- [ ] `/documents` ekranı adaptörle çalışmaya devam ediyor (Faz 2'de yeniden yazılacak)
- [ ] Yeni migration damgaları `20260901180000`'den büyük ve artan sırada
- [ ] Her yeni fonksiyonda `revoke all … from public, anon, authenticated` üçlüsü var

## Sonraki adım

Faz 1 kapandığında **Faz 2 planı yazılır** (`docs/superpowers/plans/2026-09-XX-g45-faz2-personel-yuzeyleri.md`):
`/documents` ekranının yeniden yazımı, çocuk detayında Evraklar sekmesi, `/settings/evrak`
katalog ekranı, `IlerlemeCubugu` ve `UyariKutusu` bileşenleri, dashboard ve zil bağları.
Faz 2, Görev 4-5'te tanımlanan RPC dönüş sözleşmelerini girdi olarak alır.
