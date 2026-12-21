# Muhasebe Rolü Implementation Plan

> **KAPANIŞ ŞERHİ 2026-08-21:** Bu belgedeki "G03" / "G04" adlandırması ve
> `feat/g03-muhasebe-rolu` / `feat/g04-muhasebe-sinif-filtresi` dal adları 2026-08-08 tarihli
> KENDİ iç numaralandırmasıdır — `docs/gorev-kartlari/G03-metin-envanteri.md` ve
> `G04-buton-envanteri.md` kartlarıyla İLGİSİZDİR (numara çakışması). İş UYGULANDI ve canlıdadır;
> dal adları 2026-08-20 dal politikasıyla artık tarihsel kayıttır. Gövde DEĞİŞMEDİ.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rol kapılarını `role_can` fonksiyonuyla TAM merkezileştirip (davranış-koruyucu, Faz 1), ardından `accounting` (Muhasebe) rolünü tek merkezden eklemek (Faz 2).

**Architecture:** Faz 1: `public.role_can(rol, izin)` SQL fonksiyonu `packages/shared/src/permissions.ts` matrisinin aynası olur; ~160 elle yazılmış rol kapısı (policy + RPC) ve 8 EF kapısı merkezî kalıba geçer — her görev sonunda pgTAP takımı tamamen yeşil, davranış birebir aynı. Faz 2: `accounting` rolü ROLES + matris + CHECK + davet + UI katmanlarına eklenir; öğrenci verisi yalnız dar-projeksiyon RPC ile (KVKK).

**Tech Stack:** Postgres RLS + pgTAP (`npx supabase test db`, repo kökü) · Supabase Edge Functions (Deno) · TypeScript/React 19 · Vitest (`npm run test`, apps/web) · Playwright e2e

## Global Constraints

- Spec: `docs/superpowers/specs/2026-08-08-muhasebe-rolu-design.md` — sapma yasak; çelişki bulursan DUR, raporla.
- Her migration `supabase/migrations/YYYYMMDDHHMMSS_ad.sql`; dosya BAŞINA yorum olarak geri alma (rollback) SQL'i.
- Commit tipleri YALNIZ `feat|fix|docs|test|refactor|chore`; gövde Türkçe; trailer: `Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>`. Push YOK — yalnız yerel commit.
- UI'da hardcoded string yasak (i18n/messages.ts); ham hex ve `w-[347px]` tarzı ölçü yasak; `dark:` öneki yasak.
- DB test komutu (repo kökünde): `npx supabase db reset` sonra `npx supabase test db`. Web: `apps/web` içinde `npm run test`, `npm run build`, `npm run lint`.
- **Eşleme güvenliği:** her kapı, rol kümesi BİREBİR eşit bir anahtara eşlenir. Görevlerdeki tabloda verilen anahtarın küme eşitliğini kaynak satırda DOĞRULA; eşit değilse DUR ve raporla (tahminle anahtar değiştirme).
- **Sahiplik/daraltma koşulları korunur:** `created_by = auth.uid()`, `current_teacher_child_ids()` gibi parçalar İZİN ANAHTARINA ÇEVRİLMEZ — yalnız rol-listesi parçası değişir.
- Faz 1 görevlerinde YENİ pgTAP beklentisi eklenmez (Görev 1'in bekçileri hariç): mevcut takım DEĞİŞMEDEN yeşil kalmalı — kırmızı test, davranış değiştiğinin kanıtıdır → DUR.

## Dönüşüm reçeteleri (tüm Faz 1 görevleri bunları kullanır)

**R1 — Policy yüklemi:**
`public.current_role(X) in ('owner','admin')` → `public.role_can(public.current_role(X), '<ANAHTAR>')`
`coalesce(public.current_role(X), '') in (...)` → `public.role_can(coalesce(public.current_role(X), ''), '<ANAHTAR>')`
Migration'da: `drop policy "AD" on TABLO;` + `create policy "AD" on TABLO for <op> using ( <gövde: kaynaktan AYNEN, yalnız rol-listesi parçası R1 ile değişmiş> );` (`with check` varsa aynı şekilde).

**R2 — RPC kapısı:** yeni migration fonksiyonu `create or replace` ile YENİDEN tanımlar; gövde kaynak dosyadan AYNEN kopyalanır, YALNIZ kapı satırı değişir:
`if coalesce(public.current_role(V), '') not in (...) then` → `if not public.role_can(coalesce(public.current_role(V), ''), '<ANAHTAR>') then`
`if v_role not in (...) then` → `if not public.role_can(v_role, '<ANAHTAR>') then`
`if v_role in ('owner','admin') then` (dallanma) → `if public.role_can(v_role, 'org.admin') then`

**R3 — Rollback yorumu:** dosya başı `-- GERİ ALMA:` bloğu; policy görevlerinde "her DROP/CREATE çifti için orijinal tanımı geri yükle — kaynaklar: <dosya:satır> listesi" + bir tam örnek; RPC görevlerinde "önceki tanım <dosya>'daki gövdedir, oradan CREATE OR REPLACE ile geri yükle".

---

### Görev 1: `role_can` fonksiyonu + `org.admin`/`org.staff` anahtarları + kayma bekçileri

**Files:**
- Modify: `packages/shared/src/permissions.ts:135` (matris sonuna 2 anahtar)
- Create: `supabase/migrations/20260808100000_role_can.sql`
- Test: `apps/web/tests/shared/permissions-bekci.test.ts` (yeni), `supabase/tests/database/43_role_can.sql` (yeni)

**Interfaces:**
- Produces: `public.role_can(p_role text, p_permission text) returns boolean` — tüm sonraki görevler bunu çağırır. TS tarafında yeni anahtarlar: `'org.admin'`, `'org.staff'`.

- [ ] **Step 1: Vitest bekçisini yaz (kırmızı)** — `apps/web/tests/shared/permissions-bekci.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { PERMISSIONS } from '@shared/permissions';

// KAYMA BEKÇİSİ: matris değişirse bu fikstür + 43_role_can.sql pgTAP fikstürü
// BİRLİKTE güncellenmek zorunda (spec §2). Fikstür = tek doğru kaynak kopyası.
const BEKLENEN = {
  'org.settings': ['owner', 'admin'],
  'org.subscription': ['owner'],
  'org.privacy': ['owner'],
  'member.invite': ['owner', 'admin'],
  'child.create': ['owner', 'admin'],
  'child.view': ['owner', 'admin', 'teacher', 'parent'],
  'class.manage': ['owner', 'admin'],
  'attendance.take': ['owner', 'admin', 'teacher'],
  'attendance.history': ['owner', 'admin'],
  'report.write': ['owner', 'admin', 'teacher'],
  'announcement.publish': ['owner', 'admin', 'teacher'],
  'fees.manage': ['owner', 'admin'],
  'lottery.manage': ['owner', 'admin'],
  'assistant.use': ['owner', 'admin'],
  'messages.center': ['owner', 'admin'],
  'calendar.manage': ['owner', 'admin'],
  'health.manage': ['owner', 'admin', 'teacher'],
  'documents.manage': ['owner', 'admin', 'teacher'],
  'absence.resolve': ['owner', 'admin', 'teacher'],
  'contacts.approve': ['owner', 'admin'],
  'staff.manage': ['owner', 'admin'],
  'leave.manage': ['owner', 'admin'],
  'transport.manage': ['owner', 'admin'],
  'expense.manage': ['owner', 'admin'],
  'reminders.use': ['owner', 'admin'],
  'org.admin': ['owner', 'admin'],
  'org.staff': ['owner', 'admin', 'teacher'],
} as const;

describe('PERMISSIONS kayma bekçisi', () => {
  it('matris fikstürle birebir aynı', () => {
    expect(PERMISSIONS).toEqual(BEKLENEN);
  });
});
```

- [ ] **Step 2: FAIL gör** — `apps/web` içinde `npm run test -- permissions-bekci` → FAIL (`org.admin`/`org.staff` yok).
- [ ] **Step 3: permissions.ts'e 2 anahtar ekle** — `'reminders.use': ['owner', 'admin'],` satırının ALTINA (matrisin sonu, `} as const` öncesi):

```ts
  // G03 Faz 1 (spec §2 eşleme kuralı) — DB merkezileştirme GENEL anahtarları:
  // alan-anahtarı olmayan kapıların eşlendiği iki küme. Frontend'de ekran
  // kapısı olarak KULLANILMAZ (yalnız role_can SQL aynasıyla senkron durur).
  'org.admin': ['owner', 'admin'],
  'org.staff': ['owner', 'admin', 'teacher'],
```

- [ ] **Step 4: PASS gör** — `npm run test -- permissions-bekci` → PASS.
- [ ] **Step 5: migration yaz** — `supabase/migrations/20260808100000_role_can.sql`:

```sql
-- G03 Faz 1 Görev 1 — public.role_can: packages/shared/src/permissions.ts
-- matrisinin SQL aynası (spec §2). Anahtar listesi 43_role_can.sql pgTAP
-- fikstürü + permissions-bekci.test.ts vitest fikstürüyle SENKRON tutulur.
-- GERİ ALMA:
--   drop function if exists public.role_can(text, text);
create or replace function public.role_can(p_role text, p_permission text)
returns boolean
language sql
stable
as $$
  select case p_permission
    when 'org.settings'         then p_role in ('owner','admin')
    when 'org.subscription'     then p_role = 'owner'
    when 'org.privacy'          then p_role = 'owner'
    when 'member.invite'        then p_role in ('owner','admin')
    when 'child.create'         then p_role in ('owner','admin')
    when 'child.view'           then p_role in ('owner','admin','teacher','parent')
    when 'class.manage'         then p_role in ('owner','admin')
    when 'attendance.take'      then p_role in ('owner','admin','teacher')
    when 'attendance.history'   then p_role in ('owner','admin')
    when 'report.write'         then p_role in ('owner','admin','teacher')
    when 'announcement.publish' then p_role in ('owner','admin','teacher')
    when 'fees.manage'          then p_role in ('owner','admin')
    when 'lottery.manage'       then p_role in ('owner','admin')
    when 'assistant.use'        then p_role in ('owner','admin')
    when 'messages.center'      then p_role in ('owner','admin')
    when 'calendar.manage'      then p_role in ('owner','admin')
    when 'health.manage'        then p_role in ('owner','admin','teacher')
    when 'documents.manage'     then p_role in ('owner','admin','teacher')
    when 'absence.resolve'      then p_role in ('owner','admin','teacher')
    when 'contacts.approve'     then p_role in ('owner','admin')
    when 'staff.manage'         then p_role in ('owner','admin')
    when 'leave.manage'         then p_role in ('owner','admin')
    when 'transport.manage'     then p_role in ('owner','admin')
    when 'expense.manage'       then p_role in ('owner','admin')
    when 'reminders.use'        then p_role in ('owner','admin')
    when 'org.admin'            then p_role in ('owner','admin')
    when 'org.staff'            then p_role in ('owner','admin','teacher')
    else false
  end;
$$;

grant execute on function public.role_can(text, text) to authenticated, anon;
```

- [ ] **Step 6: pgTAP bekçisini yaz** — `supabase/tests/database/43_role_can.sql` (kalıp: `01_platform.sql` — `begin; plan(N); ... finish(); rollback;`):

```sql
begin;
create extension if not exists pgtap with schema extensions;
select plan(8);

-- Fonksiyon var ve doğru imzada
select has_function('public','role_can', array['text','text'], 'role_can(text,text) var');

-- Örneklem doğrulama (tam matris fikstürü — permissions-bekci.test.ts ile senkron)
select is(public.role_can('owner','fees.manage'),  true,  'owner fees.manage geçer');
select is(public.role_can('teacher','fees.manage'), false, 'teacher fees.manage GEÇEMEZ');
select is(public.role_can('teacher','org.staff'),  true,  'teacher org.staff geçer');
select is(public.role_can('parent','org.staff'),   false, 'parent org.staff GEÇEMEZ');
select is(public.role_can('admin','org.subscription'), false, 'admin org.subscription GEÇEMEZ (yalnız owner)');
select is(public.role_can('parent','child.view'),  true,  'parent child.view geçer');
select is(public.role_can('owner','olmayan.anahtar'), false, 'bilinmeyen anahtar FALSE (fail-closed)');

select * from finish();
rollback;
```

- [ ] **Step 7: DB testlerini koş** — repo kökünde `npx supabase db reset` sonra `npx supabase test db` → 43 dahil TÜM dosyalar yeşil.
- [ ] **Step 8: Commit** — `git add packages/shared/src/permissions.ts supabase/migrations/20260808100000_role_can.sql apps/web/tests/shared/permissions-bekci.test.ts supabase/tests/database/43_role_can.sql` → `refactor(db): role_can fonksiyonu + org.admin/org.staff anahtarlari + kayma bekcileri`

---

### Görev 2: Policy merkezileştirme A — platform, domain_core, operations, fees

**Files:**
- Create: `supabase/migrations/20260808110000_merkez_policyler_a.sql`
- Kaynaklar (yalnız OKU, değiştirme): `20260727214711_platform.sql`, `20260727221226_domain_core.sql`, `20260727223254_operations.sql`, `20260727224120_fees.sql`, `20260804140000_subscriptions_select_genisletme.sql`

**Interfaces:**
- Consumes: Görev 1'in `role_can`'ı.
- Produces: davranışı birebir korunmuş, R1 kalıbına geçmiş ~30 policy.

- [ ] **Step 1: Eşleme tablosunu uygula** — her satır için R1 reçetesi (drop + create, gövde kaynaktan aynen). Satırlar:

| Kaynak (dosya:satır) | Policy | Anahtar |
|---|---|---|
| platform.sql:181-182 | organizations_update | org.settings |
| platform.sql:199-203 | invitations_select | member.invite |
| platform.sql:208-213 | subscriptions_select | ⚠ ÖNCE `20260804140000_subscriptions_select_genisletme.sql`'i OKU — policy'nin GÜNCEL tanımı oradadır; rol-listesi parçası neyse küme-eşit anahtara eşle (owner+admin ise member.invite DEĞİL `org.admin`); genişletilmişse yalnız rol-listesi parçasını dönüştür |
| domain_core.sql:135-140 | classes_write, classes_update, classes_delete | class.manage |
| domain_core.sql:145-148 | class_teachers_insert, class_teachers_delete | class.manage |
| domain_core.sql:151-157 | children_select (yalnız admin-dalı) | org.admin |
| domain_core.sql:159-164 | children_insert, children_update, children_delete | child.create |
| domain_core.sql:167-180 | guardians_select (admin-dalı), guardians_insert/update/delete | select-dalı org.admin; yazmalar child.create |
| domain_core.sql:183-195 | child_guardians_select (admin-dalı), insert/update/delete | select-dalı org.admin; yazmalar child.create |
| operations.sql:99-120 | attendance_select/insert/update (admin-dalları), attendance_delete | org.admin |
| operations.sql:123-145 | daily_reports_select/insert/update (admin-dalları), daily_reports_delete | org.admin |
| operations.sql:148-165 | announcements_select (admin-dalı), announcements_update (admin-parçası; `or created_by = auth.uid()` AYNEN kalır), announcements_delete | org.admin |
| operations.sql:154-158 | announcements_insert (üçlü küme; `and created_by = auth.uid()` AYNEN kalır) | announcement.publish |
| operations.sql:169-174 | audit_log_select | org.admin |
| fees.sql:73-89 | fee_plans_select, invoices_select, payments_select | fees.manage |

- [ ] **Step 2: Tam örnek (dosyada aynı kalıpla tümü yazılır)** — migration'ın ilk bloğu:

```sql
-- G03 Faz 1 Görev 2 — policy merkezileştirme A (davranış-koruyucu; spec §2).
-- GERİ ALMA: her DROP/CREATE çifti için orijinal tanımı kaynağından geri yükle
-- (kaynaklar: platform.sql:179-213, domain_core.sql:132-195,
--  operations.sql:98-174, fees.sql:73-89). Örnek:
--   drop policy "organizations_update" on organizations;
--   create policy "organizations_update" on organizations
--     for update using ( public.current_role(id) in ('owner','admin') );

drop policy "organizations_update" on organizations;
create policy "organizations_update" on organizations
  for update using ( public.role_can(public.current_role(id), 'org.settings') );

drop policy "children_select" on children;
create policy "children_select" on children
  for select using (
    organization_id in (select public.current_org_ids())
    and ( public.role_can(public.current_role(organization_id), 'org.admin')
          or id in (select public.current_teacher_child_ids())
          or id in (select public.current_guardian_child_ids()) )
  );
-- ... (tablodaki HER satır aynı kalıpla; hiçbir policy atlanmaz)
```

- [ ] **Step 3: PASS gör** — `npx supabase db reset` + `npx supabase test db` → TÜM takım yeşil (01, 04, 37, 43 dahil; hiçbir mevcut test değişmedi).
- [ ] **Step 4: Commit** — `refactor(db): policy merkezilestirme A — platform/domain/operasyon/fees role_can'a gecti`

---

### Görev 3: Policy merkezileştirme B — kalan şema + storage

**Files:**
- Create: `supabase/migrations/20260808120000_merkez_policyler_b.sql`

- [ ] **Step 1: Eşleme tablosunu R1 ile uygula** (gövdeler kaynaktan aynen; ⚠ `coalesce'li` biçim R1'in ikinci kalıbıyla):

| Kaynak | Policy/konu | Anahtar |
|---|---|---|
| 20260727225357_lottery.sql:83,89,95 | lottery tabloları select | lottery.manage |
| 20260803110000_kura_sema.sql:183-207 (5 policy) | kura tabloları | lottery.manage |
| 20260804100000_kura_tutanak_bucket.sql:30 | storage (tutanak) | lottery.manage |
| 20260729100000_onboarding.sql:122,128,134 | storage (org-logos, 3 policy) | org.settings |
| 20260730100000_children.sql:334,342,348,354 | storage (çocuk fotoğrafı, 4 policy) | child.create |
| 20260729200000_staff_classes.sql:16 | classes ek policy | class.manage |
| 20260804110000_consents.sql:81 | consents select | org.admin (org.privacy DEĞİL — küme owner+admin) |
| 20260804220414_veli_portali_sema.sql:36 | veli portal tablosu | org.admin |
| 20260805060341_mesajlasma_sema.sql:39 | mesaj tablosu admin-görünümü | messages.center |
| 20260805120000_medya_sema.sql:53 | medya | org.admin |
| 20260805130000_takvim_sema.sql:46,51,55 | events yazma | calendar.manage |
| 20260805140000_duyuru_sablonlari.sql:38,42 | şablon (üçlü) | announcement.publish |
| 20260805140000_duyuru_sablonlari.sql:47 | şablon (ikili) | org.admin |
| 20260805160000_saglik_sema.sql:70 | sağlık select | org.admin |
| 20260805190000_ilac_sema.sql:68 | ilaç select | org.admin |
| 20260805200000_gelisim_sema.sql:90 | gelişim select | org.admin |
| 20260805210000_evrak_sema.sql:75 | evrak select | org.admin |
| 20260806110000_mazeret_sema.sql:114 | mazeret select | org.admin |
| 20260806120000_kisiler_sema.sql:98 | kişiler select | contacts.approve |
| 20260806130000_personel_sema.sql:77 | personel select | staff.manage |
| 20260806150000_izin_sema.sql:93 | izin select | leave.manage |
| 20260806160000_servis_sema.sql:120 | servis select | transport.manage |
| 20260806180000_gider_sema.sql:161-165 | expenses_admin_select | expense.manage |
| 20260806190000_iletisim_logu_sema.sql:94 | iletişim logu select | reminders.use |

- [ ] **Step 2: Rollback bloğu** — R3 kalıbı, kaynak listesiyle.
- [ ] **Step 3: PASS gör** — `npx supabase db reset` + `npx supabase test db` → tamamı yeşil.
- [ ] **Step 4: Commit** — `refactor(db): policy merkezilestirme B — kalan sema + storage role_can'a gecti`

---

### Görev 4: RPC merkezileştirme A — üyelik/davet, çocuk, özellikler, rıza, veli-portal, takvim

**Files:**
- Create: `supabase/migrations/20260808130000_merkez_rpc_uyelik.sql`

**Interfaces:**
- Produces: R2 kalıbına geçmiş 15 RPC (imzalar DEĞİŞMEZ).

- [ ] **Step 1: R2 ile dönüştür** (fonksiyon gövdesi kaynaktan AYNEN; yalnız listelenen kapı satırı):

| Kaynak | Fonksiyon / kapı | Anahtar |
|---|---|---|
| staff_classes.sql:73 | create_staff_invitation | member.invite |
| staff_classes.sql:153, :185 | davet iptal/yenile RPC'leri | member.invite |
| staff_classes.sql:222 | change_member_role | member.invite |
| staff_classes.sql:285 | set_member_status | member.invite |
| 20260730150000_staff_invitation_abonelik.sql:26 | davet-abonelik RPC | member.invite |
| 20260730100000_children.sql:82, :275, :306 | çocuk kayıt RPC'leri (3) | child.create |
| 20260803105000_effective_features.sql:239, :386, :519 | özellik RPC'leri (3) | org.admin |
| 20260804110000_consents.sql:123 | rıza RPC | org.admin |
| 20260805110000_veli_portali_rpc.sql:24, :197 | veli-portal yönetim RPC'leri (2) | org.admin |
| 20260805130000_takvim_sema.sql:82 | takvim RPC | calendar.manage |

- [ ] **Step 2: DOKUNULMAYACAKLAR (bilinçli — dosyaya yorumla yaz):** staff_classes.sql:77 ve :226 davet-edilebilir/hedef-rol BEYAZ LİSTELERİ (izin değil, rol-değer doğrulaması — Faz 2 Görev 10 günceller); :234-246 owner-hiyerarşi kuralları (izin değil, rol kıyası); :110 ve abonelik:67 KOLTUK SAYIMLARI (veri tanımı — Faz 2 Görev 10).
- [ ] **Step 3: PASS gör** — `npx supabase db reset` + `npx supabase test db` (08_staff_classes 53 test dahil tamamı yeşil).
- [ ] **Step 4: Commit** — `refactor(db): rpc merkezilestirme A — uyelik/cocuk/ozellik kapilari role_can'a gecti`

---

### Görev 5: RPC merkezileştirme B — kura (dev gövdeler, en riskli grup)

**Files:**
- Create: `supabase/migrations/20260808140000_merkez_rpc_kura.sql`

- [ ] **Step 1: R2 ile dönüştür** — gövdeler ÇOK BÜYÜK (kura_islem_rpc.sql 600+ satır): kopyalarken diff aracıyla doğrula (`git diff --no-index` ile kaynak gövde ↔ yeni gövde; TEK farkın kapı satırı olduğunu kanıtla, çıktıyı görev raporuna ekle):

| Kaynak | Kapı | Anahtar |
|---|---|---|
| 20260803130000_kura_rpc.sql:160 | kura RPC | lottery.manage |
| 20260803140000_kura_islem_rpc.sql:119, :380, :575, :678 | kura işlem RPC'leri (4) | lottery.manage |

- [ ] **Step 2: PASS gör** — `npx supabase db reset` + `npx supabase test db` (kura pgTAP dosyaları dahil tamamı).
- [ ] **Step 3: Commit** — `refactor(db): rpc merkezilestirme B — kura kapilari role_can'a gecti`

---

### Görev 6: RPC merkezileştirme C — sağlık/operasyon/finans (kalan tüm kapılar)

**Files:**
- Create: `supabase/migrations/20260808150000_merkez_rpc_operasyon.sql`

- [ ] **Step 1: R2 ile dönüştür:**

| Kaynak | Kapı | Anahtar |
|---|---|---|
| 20260805170000_saglik_rpc.sql:81 (üçlü), :259 (dallanma) | health.manage; dallanma → org.admin |
| 20260805180000_saglik_liste_rpc.sql:38 (üçlü), :58 (dallanma) | health.manage; org.admin |
| 20260807160000_saglik_roster_rpc.sql:57 (üçlü), :81 (dallanma) | health.manage; org.admin |
| 20260805160000_saglik_sema.sql:191 | org.admin |
| 20260805200000_gelisim_sema.sql:302 (üçlü) | org.staff |
| 20260806120000_kisiler_sema.sql:140, :306, :382, :459 | contacts.approve |
| 20260806110000_mazeret_sema.sql:267 (üçlü) | absence.resolve |
| 20260806150000_izin_sema.sql:139 (üçlü), :224 | org.staff; leave.manage |
| 20260806190000_iletisim_logu_sema.sql:133 (üçlü) | org.staff |
| 20260806140000_personel_rpc.sql:92, :227, :283 | staff.manage |
| 20260806160000_servis_sema.sql:174, :299, :355 + 20260807150000_servis_simetrik_okuma.sql:59 | transport.manage |
| 20260807100000_rota_sayim_rpc.sql:41 (üçlü) | org.staff |
| 20260807110000_oran_format.sql:44 | expense.manage |
| 20260806180000_gider_sema.sql:202, :301, :366 | expense.manage |
| 20260804150000_borc_turu.sql:94, :303, :461 | fees.manage |
| 20260805210000_evrak_sema.sql:113 (üçlü) | documents.manage |
| 20260807120000_yoklama_rapor_rol_kapisi.sql:79, :228 (üçlü) | fonksiyon adına göre: yoklama → attendance.take, rapor → report.write (ikisi de üçlü küme — doğrula) |

- [ ] **Step 2: PASS gör** — `npx supabase db reset` + `npx supabase test db` → tamamı yeşil. Faz 1 SQL tarafı burada biter: `grep -rn "current_role(.*) in ('owner'" supabase/migrations` yeni eklenen merkezileştirme dosyalarında SIFIR isabet vermeli (eski dosyalardaki isabetler tarihsel kayıttır, dokunulmaz).
- [ ] **Step 3: Commit** — `refactor(db): rpc merkezilestirme C — kalan tum kapilar role_can'a gecti`

---

### Görev 7: Edge Function kapıları — `_shared` rol haritası

**Files:**
- Create: `supabase/functions/_shared/roller.ts`
- Modify: `supabase/functions/ai-assistant/index.ts:430,479,620,785` · `supabase/functions/manage-media/index.ts:316,393,511,525` · `supabase/functions/manage-child-documents/index.ts:273,465`

**Interfaces:**
- Produces: `ROL_KUMELERI = { adminler, personel }`, `rolGecerli(rol, kume)` — Faz 2 Görev 10 `adminlerVeMuhasebe` ekler.

- [ ] **Step 1: `_shared/roller.ts` yaz:**

```ts
// G03 Faz 1 Görev 7 — EF rol kapılarının TEK kaynağı (spec §2 adım 5).
// permissions-bekci.test.ts / 43_role_can.sql fikstürleriyle KAVRAMSAL senkron:
// adminler = org.admin kümesi, personel = org.staff kümesi.
export const ROL_KUMELERI = {
  adminler: ['owner', 'admin'],
  personel: ['owner', 'admin', 'teacher'],
} as const;

export function rolGecerli(rol: string | null | undefined, kume: readonly string[]): boolean {
  return typeof rol === 'string' && kume.includes(rol);
}
```

- [ ] **Step 2: Kapıları değiştir** — örnek (ai-assistant:430): `if (role !== 'owner' && role !== 'admin') {` → `if (!rolGecerli(role, ROL_KUMELERI.adminler)) {`; :479 teacher-only kapı AYNEN kalır (tek-rol kıyası, küme değil — yoruma not); :620 → adminler; :785 → personel. manage-media:316/393/511 → personel, :525 `isOwnerOrAdmin` → `rolGecerli(role, ROL_KUMELERI.adminler)`. manage-child-documents:273 `STAFF_ROLES` sabitini sil → `ROL_KUMELERI.personel` import et; :465 `['owner','admin']` → `ROL_KUMELERI.adminler`.
- [ ] **Step 3: Doğrula** — `npx supabase functions serve` yerine statik kontrol yeterli: `cd supabase/functions` içinde `deno check ai-assistant/index.ts manage-media/index.ts manage-child-documents/index.ts` (deno yoksa: `npx supabase functions serve ai-assistant` başlat/kapat ile derleme hatası olmadığını gör). Web takımı: `apps/web` → `npm run test` yeşil.
- [ ] **Step 4: Commit** — `refactor(fn): EF rol kapilari _shared/roller.ts tek kaynagina gecti`

---

### Görev 8 (FAZ 2 başlangıcı): `accounting` rolü — shared katman + role_can v2

**Files:**
- Modify: `packages/shared/src/roles.ts:2` · `packages/shared/src/permissions.ts` (3 dizi + 1 yeni anahtar) · `apps/web/src/components/ui/role-badge.tsx:10-22` · `apps/web/src/styles/app.css` (@theme accent bloğu)
- Create: `supabase/migrations/20260808160000_muhasebe_matris.sql`
- Test: `apps/web/tests/shared/permissions-bekci.test.ts` + `supabase/tests/database/43_role_can.sql` (fikstür güncellemeleri)

**Interfaces:**
- Produces: `Role` birliğine `'accounting'`; `PERMISSIONS`'a `'children.finance': ['owner','admin','accounting']`; ROLE_LABELS.accounting = 'Muhasebe'.

- [ ] **Step 1: Bekçi fikstürlerini güncelle (kırmızı)** — vitest fikstüründe: `fees.manage`/`expense.manage`/`reminders.use` → `['owner','admin','accounting']`; yeni satır `'children.finance': ['owner','admin','accounting']`. `org.admin`/`org.staff` DEĞİŞMEZ (muhasebe İÇERMEZ — spec §3 pozitif liste). 43_role_can.sql'e ekle: `select is(public.role_can('accounting','fees.manage'), true, ...);` `select is(public.role_can('accounting','org.admin'), false, ...);` `select is(public.role_can('accounting','health.manage'), false, ...);` `select is(public.role_can('accounting','children.finance'), true, ...);` (plan sayısını güncelle). Koş: vitest FAIL + pgTAP FAIL.
- [ ] **Step 2: roles.ts** — `export const ROLES = ['owner', 'admin', 'teacher', 'parent', 'accounting'] as const;` (yorumu güncelle: `accounting = Muhasebe, G03 spec §3`).
- [ ] **Step 3: permissions.ts** — üç diziye `'accounting'` ekle; matrise yeni anahtar:

```ts
  // G03 Faz 2 — muhasebe dar öğrenci listesi (KVKK dar kapsam, spec §4):
  // accounting_children_list RPC'sinin görsel kapısı; children tablosuna
  // doğrudan SELECT VERMEZ.
  'children.finance': ['owner', 'admin', 'accounting'],
```

- [ ] **Step 4: role_can v2 migration** — `20260808160000_muhasebe_matris.sql`: Görev 1'deki fonksiyonun TAMAMI `create or replace` ile (rollback yorumu: Görev 1'deki gövdeye dön); değişen satırlar: `fees.manage`/`expense.manage`/`reminders.use` → `p_role in ('owner','admin','accounting')`; yeni `when 'children.finance' then p_role in ('owner','admin','accounting')`.
- [ ] **Step 5: role-badge** — `ROLE_CLASSES`'a `accounting: 'bg-accent-blue-bg text-accent-blue',`, `ROLE_LABELS`'a `accounting: 'Muhasebe',`. `app.css` @theme "Kategori (accent)" bloğuna mevcut accent çiftleri kalıbıyla `--color-accent-blue` + `--color-accent-blue-bg` token çifti ekle (değerleri bloktaki komşu accent'lerin ton mantığıyla; frontend-design becerisi devrede — CLAUDE.md kalıcı kural). `/dev/showcase` rol rozeti örneğine Muhasebe ekle.
- [ ] **Step 6: PASS gör** — vitest + `npx supabase db reset` + `npx supabase test db` + `npm run build` (Record<Role,…> exhaustive derleme hatası kalmadı) → tamamı yeşil.
- [ ] **Step 7: Commit** — `feat(rol): accounting (Muhasebe) rolu — shared matris + role_can v2 + rozet`

---

### Görev 9: DB CHECK kısıtları — accounting kabulü

**Files:**
- Create: `supabase/migrations/20260808170000_muhasebe_check.sql`
- Test: `supabase/tests/database/44_muhasebe_rol.sql` (yeni)

- [ ] **Step 1: pgTAP yaz (kırmızı)** — 01_platform.sql fikstür kalıbıyla (kendi org+user kurulumunu yapar): `accounting` rolüyle `organization_members` insert'inin (postgres rolüyle, kurulum bloğunda) BAŞARILI olduğunu ve `lives_ok` ile CHECK'ten geçtiğini; `'muhasebe'` gibi tanımsız değerin `throws_ok('23514')` ile reddedildiğini assert et. Koş → FAIL (CHECK 4 rollü).
- [ ] **Step 2: Migration** — `20260803100000_saglamlastirma.sql:21-26` kalıbı AYNEN:

```sql
-- G03 Faz 2 Görev 9 — role CHECK'lerine 'accounting' (spec §3).
-- GERİ ALMA:
--   alter table organization_members drop constraint organization_members_role_check;
--   alter table organization_members add constraint organization_members_role_check
--     check (role in ('owner','admin','teacher','parent')) not valid;
--   alter table organization_members validate constraint organization_members_role_check;
--   (invitations_role_check için aynı kalıp)
alter table organization_members drop constraint organization_members_role_check;
alter table organization_members
  add constraint organization_members_role_check
  check (role in ('owner','admin','teacher','parent','accounting'))
  not valid;
alter table organization_members validate constraint organization_members_role_check;

alter table invitations drop constraint invitations_role_check;
alter table invitations
  add constraint invitations_role_check
  check (role in ('owner','admin','teacher','parent','accounting'))
  not valid;
alter table invitations validate constraint invitations_role_check;
```

- [ ] **Step 3: PASS gör + Commit** — DB takımı yeşil → `feat(rol): role CHECK kisitlari accounting kabul ediyor`

---

### Görev 10: Davet akışı + koltuk sayımı + üyeler ekranı

**Files:**
- Modify: `packages/shared/src/staff.ts:6` · `apps/web/src/routes/settings/members.tsx:45-50` · `supabase/functions/_shared/roller.ts`
- Create: `supabase/migrations/20260808180000_muhasebe_davet.sql`
- Test: `supabase/tests/database/44_muhasebe_rol.sql` (genişler) · mevcut members vitest dosyası (varsa) güncellenir

- [ ] **Step 1: pgTAP genişlet (kırmızı)** — 44'e ekle: owner olarak `create_staff_invitation(org,'muh@test.local','accounting')` `lives_ok`; `change_member_role` hedef `'accounting'` kabul; koltuk sayımına accounting'in DAHİL olduğu (`max_staff` dolduğunda accounting daveti `throws_ok('personel_limiti')`). Koş → FAIL.
- [ ] **Step 2: Migration** — R2 kalıbıyla `create_staff_invitation` (beyaz liste `:77` → `if p_role not in ('admin','teacher','accounting') then`; koltuk sayımı `:110` → `role in ('owner','admin','teacher','accounting')`), `change_member_role` (`:226` → `+ 'accounting'`), `20260730150000_staff_invitation_abonelik.sql:67` sayımı → `+ 'accounting'`; ayrıca `20260801120000_dashboard_view_v2.sql:34` staff_count ve `20260804130000_platform_admin_rpc.sql:100` sayımı → `+ 'accounting'` (view/RPC yeniden oluşturulur, gövde aynen).
- [ ] **Step 3: staff.ts** — `export const STAFF_ROLES = ['admin', 'teacher', 'accounting'] as const;` (yorum: owner yükseltmesi ayrı akış, parent davet edilemez — AYNEN kalır). Zod şeması otomatik genişler.
- [ ] **Step 4: members.tsx** — `ROL_SECENEKLERI` → `['owner','admin','teacher','accounting']`; `ROL_ETIKET`'e `accounting: 'Muhasebe',`. `_shared/roller.ts`'e `adminlerVeMuhasebe: ['owner','admin','accounting']` kümesi ekle (Görev 12'de finance-reminder kullanır).
- [ ] **Step 5: PASS gör + Commit** — DB + vitest + build yeşil → `feat(rol): muhasebe davet edilebilir — beyaz liste, koltuk sayimi, uyeler ekrani`

---

### Görev 11: Dar öğrenci listesi RPC'si (KVKK) + negatif kanıtlar

**Files:**
- Create: `supabase/migrations/20260808190000_muhasebe_cocuk_listesi.sql`
- Test: `supabase/tests/database/44_muhasebe_rol.sql` (genişler)

**Interfaces:**
- Produces: `public.accounting_children_list(p_org uuid)` → `(child_id uuid, full_name text, class_name text, guardian_name text, guardian_phone text, guardian_email text)` — Görev 12'nin web api katmanı bunu çağırır.

- [ ] **Step 1: pgTAP yaz (kırmızı)** — 44'e accounting kullanıcısı fikstürü (`set_config` jwt kalıbı, 01_platform gibi) + assertler: (a) RPC accounting'e dar listeyi döndürür (`results_eq` ad-soyad); (b) accounting `children` tablosundan 0 satır görür (`is_empty`); (c) sağlık/evrak/gelişim tablolarından 0 satır (`is_empty` üçü için); (d) `invoices` SELECT edebilir (fees.manage pozitifi); (e) org-B çapraz kiracı: RPC'ye B org id verilince `throws_ok('yetkisiz')`; (f) teacher RPC'yi çağırınca `throws_ok('yetkisiz')` (children.finance'te teacher yok).
- [ ] **Step 2: Migration (ÜÇ KAPI kalıbı):**

```sql
-- G03 Faz 2 Görev 11 — muhasebe dar öğrenci listesi (spec §4, KVKK dar kapsam).
-- children'a doğrudan SELECT VERİLMEZ; yalnız bu projeksiyon.
-- GERİ ALMA: drop function if exists public.accounting_children_list(uuid);
create or replace function public.accounting_children_list(p_org uuid)
returns table (
  child_id uuid, full_name text, class_name text,
  guardian_name text, guardian_phone text, guardian_email text
)
language plpgsql stable security definer set search_path = public as $$
begin
  -- KAPI 1: org üyeliği
  if p_org not in (select public.current_org_ids()) then
    raise exception 'yetkisiz';
  end if;
  -- KAPI 2: rol/izin (merkezî matris)
  if not public.role_can(coalesce(public.current_role(p_org), ''), 'children.finance') then
    raise exception 'yetkisiz';
  end if;
  -- KAPI 3: org izolasyonu sorgunun kendisinde (where organization_id = p_org)
  return query
    select c.id,
           (c.first_name || ' ' || c.last_name),
           cl.name,
           g.full_name, g.phone, g.email
    from children c
    left join classes cl on cl.id = c.class_id
    left join child_guardians cg on cg.child_id = c.id and cg.is_primary
    left join guardians g on g.id = cg.guardian_id
    where c.organization_id = p_org
      and c.deleted_at is null
      and c.status = 'active'
    order by c.first_name, c.last_name;
end; $$;

grant execute on function public.accounting_children_list(uuid) to authenticated;
```

- [ ] **Step 3: PASS gör + Commit** — `feat(rol): accounting_children_list RPC — KVKK dar kapsam + negatif pgTAP kanitlari`

---

### Görev 12: Web katmanı — menü, panel, sayfa kapıları, dar liste ekranı, EF kapısı

**Files:**
- Modify: `apps/web/src/components/layout/sidebar.tsx:240-255` · `apps/web/src/routes/dashboard.tsx:59-61` (finans kart koşulları) · `supabase/functions/ai-assistant/index.ts:620` (finance-reminder → `adminlerVeMuhasebe`) · negatif kapılı 11 sayfa (listesi Step 3'te) · `apps/web/src/routes/children/index.tsx`
- Create: `apps/web/src/features/children/muhasebe-api.ts` (RPC hook) + dar liste bileşeni (mevcut children feature klasör kalıbına uyarak)
- Test: `apps/web/tests/ui/sidebar.test.tsx` (accounting bloğu) + children accounting görünümü vitest

- [ ] **Step 1: Sidebar** — parent dallanmasının yanına accounting beyaz listesi (spec §3 menü: bugünkü adlarla):

```ts
// G03 Faz 2 (spec §3) — muhasebe YALNIZ izinli öğelerini görür (G01 6.2
// "menüde görünen kilitli sayfa" hatası bu rolde tekrarlanmaz).
const MUHASEBE_YOLLARI = new Set([
  '/fees', '/finance/analytics', '/reminders/manual', '/reminders/rules', '/children',
]);
```

`portalOgeleri`: `rol === 'accounting'` → `PORTAL_ITEMS.filter((item) => item.to === '/')`. `kategoriler`: `rol === 'accounting'` → `KATEGORILER`'i öğe bazında `MUHASEBE_YOLLARI.has(item.to)` ile süz, boş kategorileri at (mevcut `.filter((kategori) => kategori.items.length > 0)` zinciri aynen).

- [ ] **Step 2: Dashboard** — `dashboard.tsx:61` `isOwnerOrAdmin` kullanan FİNANS kart koşullarını `canFees = roleCan(role, 'fees.manage')` türevine geçir (yalnız finans kartları; öğrenci/sağlık kartları `isOwnerOrAdmin` kalır → accounting GÖRMEZ); `statsQuery` `enabled`'ına accounting'te finans-dışı istatistik atlama koşulu EKLEME — mevcut sorgu davranışı korunur, yalnız kart görünürlüğü değişir.
- [ ] **Step 3: Negatif sayfa kapıları** — su 11 dosyada `role === 'parent'` kapısına accounting ekle: `staff/index.tsx:54`, `leave/index.tsx:37`, `transport/index.tsx:59`, `health/index.tsx:32`, `documents/index.tsx:32`, `calendar/index.tsx:48`, `classes/index.tsx:33`, `classes/detail.tsx:56`, `children/detail.tsx:121`, `portal/teacher.tsx` (sayfa girişine aynı kalıpla), `attendance` sayfa kapısı (`attendance.take` izni zaten accounting'i reddeder — DOĞRULA, değişiklik gerekmeyebilir). Kalıp: `role === 'parent'` → `role === 'parent' || role === 'accounting'` (yorum: G03 spec §3 pozitif liste — muhasebe yalnız finans + dar öğrenci listesi).
- [ ] **Step 4: `/children` dar görünümü** — `children/index.tsx:48` accounting dallanması: accounting ise dar tablo bileşenini render et (RPC verisi: ad-soyad, sınıf, veli iletişim; detay linki YOK, "Öğrenci Ekle" YOK; dört durum: yükleniyor Skeleton / boş EmptyState / hata EmptyState+retry / yetkisiz mevcut kalıp). Hook:

```ts
// features/children/muhasebe-api.ts — G03 spec §4
export function useMuhasebeOgrencileri(orgId: string | undefined) {
  return useQuery({
    queryKey: ['muhasebe-ogrenciler', orgId ?? 'yok'],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('accounting_children_list', { p_org: orgId });
      if (error) throw error;
      return data as MuhasebeOgrenciSatiri[];
    },
    enabled: Boolean(orgId),
  });
}
```

(Tip `MuhasebeOgrenciSatiri` = RPC dönüş kolonları; metinler yeni `messages.ts` anahtarlarından — hardcoded string yasak.)
- [ ] **Step 5: EF** — ai-assistant:620 kapısını `rolGecerli(role, ROL_KUMELERI.adminlerVeMuhasebe)` yap (yalnız finance-reminder; chat/development-report/official-letter DEĞİŞMEZ).
- [ ] **Step 6: Vitest** — sidebar.test.tsx'e accounting bloğu: menüde TAM 6 link (Genel Durum + 5) assert; children accounting görünümü: dar tablo render, "Öğrenci Ekle" YOK; dashboard: accounting'te finans kartları GÖRÜNÜR + öğrenci/sağlık kartları GÖRÜNMEZ assert'i (mevcut dashboard test dosyası kalıbıyla). Koş → yeşil. `npm run build` + `npm run lint` yeşil.
- [ ] **Step 7: Commit** — `feat(rol): muhasebe web katmani — menu, panel, sayfa kapilari, dar ogrenci listesi`

---

### Görev 13: E2E duman + görsel doğrulama

**Files:**
- Create: `apps/web/e2e/muhasebe.spec.ts`
- Modify: e2e seed mekanizması (Step 1'de tespit edilir)

- [ ] **Step 1: Seed tespiti** — mevcut e2e'lerin kullanıcıları nasıl tohumladığını `e2e/playwright.config.ts` + `e2e/veli-portal.spec.ts`/`operasyon.spec.ts` kurulum bloklarından TESPİT ET (global-setup / seed SQL / API). AYNI kalıpla org-A'ya `muhasebe-a@test.local` (accounting) ekle. Kalıp bulunamazsa DUR, raporla.
- [ ] **Step 2: Duman senaryosu** — `muhasebe.spec.ts`: giriş → sidebar TAM 6 link → `/fees` açılır ve fatura tablosu görünür (veri assert) → `/health` URL'ine doğrudan gidiş "yetkisiz" ekranı → `/children` dar tablo görünür, satırda detay linki YOK → `/settings/organization` "yetkisiz". Koş: `npm run test:e2e -- muhasebe` yeşil.
- [ ] **Step 3: Görsel tur** — `/dev/showcase` rol rozeti (Muhasebe accent-blue) açık+koyu temada göz kontrolü; design-guard testi yeşil.
- [ ] **Step 4: Commit** — `test(rol): muhasebe e2e dumani + showcase rozeti`

---

### Görev 14: Dokümantasyon + kapanış doğrulaması

**Files:**
- Modify: `teknik-mimari.md` §5.1 (rol listesi), §5.2 (yetki matrisi — accounting kolonu + org.admin/org.staff anahtarları + role_can mekanizması), §7 (accounting_children_list)
- Modify: `docs/superpowers/specs/2026-08-08-muhasebe-rolu-design.md` (durum: UYGULANDI notu)

- [ ] **Step 1: teknik-mimari.md güncelle** — tek doğru kaynak kuralı: rol modeli, izin matrisi ve merkezileştirme mekanizması belge ile kod arasında çelişkisiz. CLAUDE.md rol listesi zaten "muhasebe" içeriyor — değişiklik gerekmez.
- [ ] **Step 2: TAM kapanış koşusu** — sırayla ve ÇIKTILARI raporla: `npx supabase db reset` → `npx supabase test db` (tamamı) → apps/web: `npm run test` → `npm run build` → `npm run lint` → `npm run test:e2e`. Herhangi biri kırmızıysa DUR.
- [ ] **Step 3: Commit** — `docs(mimari): muhasebe rolu + role_can merkezilestirmesi teknik-mimari'ye islendi`

---

## Plan öz-değerlendirme notları

- Spec §2 beş adımı → Görev 1-7; §3 tablosu → Görev 8-10, 12; §4 → Görev 11-12; §5 → Görev 8/12/13; §6 → Görev 1/9/10/11/12/13/14; §7 süreç kuralları Global Constraints'te.
- `subscriptions_select` (Görev 2) tek belirsiz nokta — genisletme migration'ı okunmadan eşlenmez; görev bunu açık adım yapar.
- Koltuk sayımları/staff_count veri-tanımıdır, Faz 1'de bilinçli dokunulmaz (Görev 4 Step 2), Faz 2 Görev 10'da tek seferde güncellenir — yarım-durum yaşanmaz.
