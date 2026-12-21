# Aşama 9 — Yoklama (teknik-mimari §14 Hafta-10) Uygulama Planı

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Hedef:** `/attendance` (tablet öncelikli günlük yoklama, anında upsert) + `/attendance/history`
(owner/admin) + çocuk detayına "Devam" sekmesi; devir kalemi olarak `create_staff_invitation`
abonelik fail-open ikizinin kapatılması. Kabul: **"Tablette 20 çocuk 1 dakikada."**

**Mimari:** Yazma yolu Edge Function DEĞİL — `save_attendance(p jsonb)` **SECURITY INVOKER**
SQL fonksiyonu: RLS erişim kontrolü olarak DEVREDE kalır (03_operations politikaları: teacher
yalnız kendi sınıfı), fonksiyon iş-kuralı katmanıdır (girdi doğrulama + sınıf/çocuk tutarlılığı +
teslim-veli kuralı + toplu upsert tek transaction). Bu, "anında upsert" (§11.2 #12) için EF
gidiş-dönüşünü ve service_role'ü ortadan kaldırır; "tümünü geldi işaretle" tek çağrıdır.
Abonelik kapısı YOK: yoklama TÜM paketlerde var (§6.1); süre-bitti kilidi Hafta-17 rota işidir.

**Stack:** React 19 + TanStack Query v5 (optimistic update) + Supabase PostgREST rpc + pgTAP.

## Global Kısıtlar

- TS `strict: true`; `any` YASAK. Metinler `features/attendance/messages.ts` (Türkçe;
  tarih `dd.MM.yyyy`, saat 24h). JSX'e metin gömülmez.
- Ham hex/px ölçü/`dark:`/ham `<button>`-`<input>` YASAK — yalnız `components/ui`
  (AttendanceToggle HAZIR: `components/ui/attendance-toggle.tsx`, DEĞİŞTİRME). `ui/`
  Supabase/TanStack/feature import etmez. Dokunma hedefleri ≥44px (`h-11`) — tablet §10.6.
- Her ekranda 4 durum: yükleniyor (Skeleton) / boş (EmptyState) / hata (+tekrar dene) /
  yetkisiz (EmptyState — `settings/members.tsx` kalıbı).
- SQL guard'larda NULL fail-closed: `coalesce(public.current_role(org),'') not in (...)`
  (A7 dersi). pgTAP'ta zorunlu negatifler: cross-tenant + üye-olmayan + suspended üye + parent.
- Hata sözleşmesi: SQL `raise exception '<literal>'` (makine-okur, P0001); istemci
  `error.message.includes(literal)` ile Türkçe'ye çevirir. Literaller: `yetkisiz`,
  `gecersiz_girdi`, (T1'de) `abonelik_yok`.
- TanStack: `invalidateQueries` çağrıları testte SPY-KİLİTLİ (queryClient enjeksiyonu +
  `vi.spyOn` — children testleri kalıbı). Mock dersleri: `vi.resetAllMocks` + Once-mock
  kuyruğu, Radix Select dosya-yerel polyfill (`children-form.test.tsx`'ten kopyala).
- Kapılar (her görev sonunda): `apps/web` içinde `npx vitest run` yeşil + `npx tsc -b` +
  `npx eslint .`; migration görevlerinde ek olarak `npx supabase db reset` + `npx supabase test db`.
- Commit: Türkçe Conventional + trailer `Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>`.
  Push YOK (aşama kapanışında toplu).

---

### Görev 1: Devir — personel davetinde abonelik fail-closed

**Dosyalar:**
- Create: `supabase/migrations/20260730150000_staff_invitation_abonelik.sql`
- Modify: `supabase/functions/manage-staff/index.ts` (ERROR_STATUS'a 1 satır)
- Modify: `supabase/tests/database/08_staff_classes.sql` (plan sayısı + 2 assert)
- Modify: `apps/web/src/features/staff/messages.ts` (+ ilgili hata-eşleme testi — dosyadaki
  mevcut EF hata-kodu sözlüğü kalıbını izle)

**Arayüzler:**
- Produces: `create_staff_invitation` artık aktif/trialing abonelik yoksa `abonelik_yok`
  fırlatır (P0001). `manage-staff` bunu **402**'ye eşler.

- [ ] **Adım 1:** `08_staff_classes.sql`'e regresyon assert'leri ekle (dosya sonunda,
  rollback'ten önce; `plan(N)`'i +2 artır). Test transaction'ı postgres olarak koştuğundan
  aboneliği geçici kapatıp geri açabilirsin:

```sql
-- ── Görev A9-1 regresyonu: abonelik yoksa davet FAIL-CLOSED (A8 §6.3 çift kapı deseni) ──
reset role;
update subscriptions set status = 'canceled' where organization_id = '11111111-1111-1111-1111-111111111111';
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaaa1-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $$select public.create_staff_invitation('11111111-1111-1111-1111-111111111111','abonelik-yok@test.local','teacher')$$,
  'P0001','abonelik_yok','abonelik yokken personel daveti abonelik_yok fırlatır');
reset role;
update subscriptions set status = 'trialing' where organization_id = '11111111-1111-1111-1111-111111111111';
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaaa1-0000-0000-0000-000000000001","role":"authenticated"}', true);
select lives_ok(
  $$select public.create_staff_invitation('11111111-1111-1111-1111-111111111111','abonelik-var@test.local','teacher')$$,
  'abonelik geri gelince davet yine çalışır');
```

  (08'in gerçek org/owner uuid'lerini ve JWT kalıbını DOSYADAN oku — yukarıdaki uuid'ler
  03/09 kalıbıdır; 08 farklıysa 08'dekini kullan. `subscriptions.status` check kısıtındaki
  geçerli "pasif" değeri de migration'dan doğrula; `canceled` yoksa oradaki değeri kullan.)

- [ ] **Adım 2:** `npx supabase test db` → 08 KIRMIZI (`abonelik_yok` yerine davet başarılı).
- [ ] **Adım 3:** Migration'ı yaz: `20260729200000_staff_classes.sql`'deki
  `create_staff_invitation` gövdesini AYNEN kopyala (`create or replace`), tek değişiklik —
  limit sorgusundan hemen sonra FOUND-guard:

```sql
  select p.max_staff into v_max_staff
  from subscriptions s
  join plans p on p.code = s.plan_code
  where s.organization_id = p_org and s.status in ('active','trialing')
  limit 1;

  if not found then
    raise exception 'abonelik_yok';          -- A9-1: fail-open ikizi kapandı (A8 deseni)
  end if;

  if v_max_staff is not null then            -- abonelik VAR + max_staff NULL = sınırsız paket
```

  Grant'lar mevcut migration'da verildi — tekrar etme.
- [ ] **Adım 4:** `npx supabase db reset` + `npx supabase test db` → tümü yeşil.
- [ ] **Adım 5:** `manage-staff/index.ts` ERROR_STATUS'a `abonelik_yok: 402,` ekle
  (`personel_limiti` satırının yanına). `features/staff/messages.ts`'teki EF hata sözlüğüne
  `abonelik_yok: 'Aktif abonelik yok. Abonelik durumunu kontrol edin.'` ekle; sözlüğü
  doğrulayan mevcut vitest'i genişlet (yoksa staff hata-eşleme testine 1 case ekle).
- [ ] **Adım 6:** `npx vitest run` + `npx tsc -b` + `npx eslint .` yeşil → commit
  (`fix(personel): davette abonelik fail-closed — abonelik_yok kapısı`).

---

### Görev 2: `save_attendance` migration'ı + pgTAP

**Dosyalar:**
- Create: `supabase/migrations/20260730200000_attendance.sql`
- Create: `supabase/tests/database/10_attendance.sql` (seed kalıbı: `09_children.sql`'i oku)

**Arayüzler:**
- Produces: `public.save_attendance(p jsonb) returns integer` — SECURITY INVOKER;
  `p = { "organization_id": uuid, "class_id": uuid, "date": "YYYY-MM-DD", "entries":
  [{ "child_id": uuid, "status": "present|absent|late|excused", "check_in_at": tstz|null,
  "check_out_at": tstz|null, "picked_up_by": uuid|null, "note": text|null }] }`;
  dönüş = yazılan satır sayısı. Literaller: `yetkisiz`, `gecersiz_girdi`.
- Produces: `attendance.status` üzerinde CHECK kısıtı.

- [ ] **Adım 1:** `10_attendance.sql`'i yaz (begin/plan/rollback; iki org A-B; A'da owner +
  teacher T1 (sınıf S1'e atanmış) + teacher T2 (S2'ye atanmış) + suspended üye + parent
  (guardian user_id bağlı); S1'de 2 aktif çocuk C1-C2 (+1 soft-deleted C3); C1'e 2 veli:
  G1 `can_pickup=true`, G2 `can_pickup=false`). Asgari assert seti — HEPSİ zorunlu:
  1. `has_function('public','save_attendance', array['jsonb'])`.
  2. Doğrudan INSERT'te geçersiz status → `throws_ok` `23514` (CHECK kısıtı çalışıyor).
  3. Owner A, 2 entry (C1 present + C2 absent) → `results_eq` dönüş `2`; satırlar
     `recorded_by` = owner uuid.
  4. Aynı çocuk/tarih ikinci çağrı (status: late, check_in_at dolu) → toplam satır 1 kalır,
     status `late` olur (upsert).
  5. Teacher T1 kendi sınıfı S1'e `lives_ok`.
  6. Teacher T1, S2 (atanmadığı sınıf) → `throws_ok` P0001 `yetkisiz`.
  7. Owner A, org B'nin sınıf id'siyle → `yetkisiz` (cross-tenant, RLS görünmezliği).
  8. Owner A, kendi sınıfı + org B'nin çocuk id'si → `gecersiz_girdi`.
  9. Owner A, S1 + (S2'deki çocuk) → `gecersiz_girdi` (sınıf-çocuk tutarsız).
  10. Soft-deleted C3 → `gecersiz_girdi`.
  11. Status `'geldi'` → `gecersiz_girdi`; boş `entries` → `gecersiz_girdi`.
  12. `date = current_date + 2` → `gecersiz_girdi` (+1 gün TOLERE edilir — UTC/İstanbul
      gece kayması; `current_date + 1` için `lives_ok`).
  13. `picked_up_by = G2` (can_pickup=false) → `gecersiz_girdi`; `= G1` → `lives_ok` ve
      satırda `picked_up_by = G1`.
  14. Parent → `yetkisiz` (classes parent'a görünmez). Suspended → `yetkisiz`.
  15. anon rolüne EXECUTE yok (`throws_ok` permission denied ya da `function_privs_are`).
- [ ] **Adım 2:** `npx supabase test db` → 10 KIRMIZI (fonksiyon yok).
- [ ] **Adım 3:** Migration'ı yaz:

```sql
-- Aşama 9 (Hafta-10): yoklama yazma yolu — §11.2 #12 "anında upsert".
alter table attendance
  add constraint attendance_status_check
  check (status in ('present','absent','late','excused'));

-- SECURITY INVOKER (bilerek): RLS erişim kontrolü olarak DEVREDE — teacher yalnız
-- kendi sınıfına yazabilir (03_operations politikaları). Bu fonksiyon İŞ KURALI
-- katmanıdır: doğrulama + tutarlılık + toplu upsert tek transaction (§4 işbölümü).
create or replace function public.save_attendance(p jsonb)
returns integer
language plpgsql
set search_path = public
as $$
declare
  v_org uuid := (p->>'organization_id')::uuid;
  v_class uuid := (p->>'class_id')::uuid;
  v_date date := (p->>'date')::date;
  v_entry jsonb;
  v_child uuid;
  v_status text;
  v_picked_up uuid;
  v_count integer := 0;
begin
  if v_org is null or v_class is null or v_date is null then
    raise exception 'gecersiz_girdi';
  end if;
  -- +1 gün tolerans: İstanbul (UTC+3) gece 00-03 arasında current_date (UTC) geride kalır.
  if v_date > current_date + 1 then
    raise exception 'gecersiz_girdi';
  end if;
  if jsonb_typeof(p->'entries') is distinct from 'array'
     or jsonb_array_length(p->'entries') = 0 then
    raise exception 'gecersiz_girdi';
  end if;

  -- Sınıf çağırana RLS altında görünür olmalı: cross-tenant, atanmamış-teacher,
  -- parent, suspended → satır görünmez → yetkisiz (bilgi sızdırmayan doğal literal).
  if not exists (
    select 1 from classes
    where id = v_class and organization_id = v_org and deleted_at is null
  ) then
    raise exception 'yetkisiz';
  end if;

  for v_entry in select * from jsonb_array_elements(p->'entries') loop
    v_child := (v_entry->>'child_id')::uuid;
    v_status := v_entry->>'status';
    v_picked_up := (v_entry->>'picked_up_by')::uuid;

    if v_child is null or v_status is null
       or v_status not in ('present','absent','late','excused') then
      raise exception 'gecersiz_girdi';
    end if;

    if not exists (
      select 1 from children
      where id = v_child and organization_id = v_org
        and class_id = v_class and deleted_at is null
    ) then
      raise exception 'gecersiz_girdi';
    end if;

    if v_picked_up is not null and not exists (
      select 1 from child_guardians
      where child_id = v_child and guardian_id = v_picked_up
        and organization_id = v_org and can_pickup = true
    ) then
      raise exception 'gecersiz_girdi';
    end if;

    insert into attendance (organization_id, child_id, class_id, date, status,
                            check_in_at, check_out_at, picked_up_by, note, recorded_by)
    values (v_org, v_child, v_class, v_date, v_status,
            (v_entry->>'check_in_at')::timestamptz,
            (v_entry->>'check_out_at')::timestamptz,
            v_picked_up,
            nullif(trim(coalesce(v_entry->>'note','')), ''),
            auth.uid())
    on conflict (child_id, date) do update set
      status = excluded.status,
      class_id = excluded.class_id,
      check_in_at = excluded.check_in_at,
      check_out_at = excluded.check_out_at,
      picked_up_by = excluded.picked_up_by,
      note = excluded.note,
      recorded_by = excluded.recorded_by;

    v_count := v_count + 1;
  end loop;

  return v_count;
end;
$$;

revoke execute on function public.save_attendance(jsonb) from public;
grant execute on function public.save_attendance(jsonb) to authenticated, service_role;
```

- [ ] **Adım 4:** `npx supabase db reset` + `npx supabase test db` → tümü yeşil.
- [ ] **Adım 5:** Commit (`feat(yoklama): save_attendance INVOKER RPC + status kısıtı + pgTAP`).

---

### Görev 3: `packages/shared/src/attendance.ts`

**Dosyalar:**
- Create: `packages/shared/src/attendance.ts`
- Test: `apps/web/tests/shared/attendance.test.ts` (kalıp: `tests/shared/children.test.ts`)

**Arayüzler:**
- Produces:
  - `ATTENDANCE_STATUSES = ['present','absent','late','excused'] as const`;
    `type AttendanceStatus = (typeof ATTENDANCE_STATUSES)[number]`.
  - `attendanceEntrySchema` (zod, camelCase): `childId` uuid-string, `status`
    enum(ATTENDANCE_STATUSES), `checkInAt`/`checkOutAt` ISO-string `| null` (varsayılan null),
    `pickedUpBy` uuid `| null` (varsayılan null), `note` `.trim().max(500)` `| null`.
  - `saveAttendanceSchema`: `organizationId` uuid, `classId` uuid, `date`
    `^\d{4}-\d{2}-\d{2}$` + GELECEK OLMAMALI (+1 gün toleranslı; `children.ts` doğum-tarihi
    YEREL-tarih kalıbını izle — `new Date(y, m-1, d)` karşılaştır, timezone-güvenli),
    `entries` `.min(1)`.
  - `type SaveAttendanceInput = z.infer<typeof saveAttendanceSchema>`.
  - `interface AttendanceSummary { present: number; absent: number; late: number;
    excused: number; unmarked: number }` ve
    `summarizeAttendance(statuses: (AttendanceStatus | null)[]): AttendanceSummary`.
- zod import/hata-mesajı üslubu `children.ts` ile birebir (Türkçe mesajlar).

- [ ] **Adım 1:** Testi yaz — case'ler: geçerli tek-entry payload kabul; `status:'geldi'` red;
  boş `entries` red; yarın (+1) KABUL, +2 gün red (yerel saat mock'suz — bugüne göre hesapla);
  `note` 501 karakter red; `summarizeAttendance([present, present, late, null])` →
  `{present:2, absent:0, late:1, excused:0, unmarked:1}`.
- [ ] **Adım 2:** `npx vitest run tests/shared/attendance.test.ts` → KIRMIZI.
- [ ] **Adım 3:** Modülü yaz; **Adım 4:** test yeşil; **Adım 5:** `npx tsc -b` sonra commit
  (`feat(yoklama): paylaşılan attendance şema ve özet yardımcıları`).

---

### Görev 4: `features/attendance` — api + messages

**Dosyalar:**
- Create: `apps/web/src/features/attendance/api.ts`, `.../attendance/messages.ts`
- Test: `apps/web/tests/features/attendance-api.test.ts` (kalıp: `children-api.test.ts` —
  supabase mock + zincir mock dersleri)

**Arayüzler:**
- Consumes: Görev 3 (`@shared/attendance`), Görev 2 rpc.
- Produces (Görev 5-7 bunlara güvenir):

```ts
export const attendanceKeys = {
  daily: (orgId: string, classId: string, date: string) =>
    ['org', orgId, 'attendance', 'daily', classId, date] as const,
  childHistory: (orgId: string, childId: string) =>
    ['org', orgId, 'attendance', 'child', childId] as const,
};
export interface DailySheetRow {
  childId: string; firstName: string; lastName: string;
  status: AttendanceStatus | null;
  checkInAt: string | null; checkOutAt: string | null;
  pickedUpBy: string | null; note: string | null;
}
export async function fetchDailySheet(orgId: string, classId: string, date: string): Promise<DailySheetRow[]>;
export async function saveAttendance(input: SaveAttendanceInput): Promise<number>;
export interface PickupGuardianOption { guardianId: string; fullName: string; }
export async function fetchPickupGuardians(orgId: string, childId: string): Promise<PickupGuardianOption[]>;
export interface ChildAttendanceRow { date: string; status: AttendanceStatus;
  checkInAt: string | null; note: string | null; }
export async function fetchChildHistory(orgId: string, childId: string, days?: number): Promise<ChildAttendanceRow[]>; // varsayılan 30
export async function fetchGuardianNames(orgId: string, ids: string[]): Promise<Record<string, string>>; // boş ids → {} (sorgu atma)
export function mapAttendanceError(error: unknown): string;
```

- Davranışlar: `fetchDailySheet` = İKİ sorgu (children: `id,first_name,last_name` where
  org+class, `deleted_at is null`, `status in ('active','on_leave')`, order `first_name`;
  attendance: org+class+date) + istemci birleşimi (auth.users-geçişli olmayan bu join'de
  embed de çalışırdı ama iki-yön map daha yalın; children→attendance FK YÖNÜ ters olduğundan
  embed left-join garantisi yok — İKİ SORGU KALIBI KULLAN). `saveAttendance` =
  `supabase.rpc('save_attendance', { p: {...} })` — jsonb anahtarları **snake_case'e çevir**
  (`organization_id`, `class_id`, `child_id`, `check_in_at`, `check_out_at`, `picked_up_by`);
  dönüş `data as number`. `fetchPickupGuardians` = `child_guardians` →
  `guardians(full_name)` FK-embed (A8 kanıtlı çalışır), filtre `can_pickup = true`.
  `fetchChildHistory` = son N gün (yerel bugünden geriye `date >=`), `order date desc`.
  `mapAttendanceError`: literal `yetkisiz`/`gecersiz_girdi` → METIN; `TypeError`/
  `Failed to fetch` → `baglanti` ("İnternet bağlantısı yok görünüyor. Yoklama kaydedilmedi —
  bağlantı gelince tekrar deneyin." — §11.2 #12 çevrimdışı MVP kuralı); kalan → `bilinmeyen`.
- `ATTENDANCE_METIN` asgari bölümleri: `baslik`, `gecmis` (başlık + açıklama),
  `durum` (present/absent/late/excused/isaretsiz etiketleri: Geldi/Gelmedi/Geç/İzinli/
  İşaretlenmedi), `tumunuGeldi`, `detay` (gelisSaati/cikisSaati/teslimVeli/not/kaydet),
  `ozet`, `bos` (sinifYok/cocukYok/kayitYok), `hatalar` (yetkisiz/gecersiz_girdi/baglanti/
  bilinmeyen), `yetkisiz` (baslik/aciklama), `devam` çocuk-detay metinleri.

- [ ] **Adım 1:** Test yaz — case'ler: dailySheet birleşimi (işaretsiz çocuk `status:null`);
  `saveAttendance` rpc payload'ının snake_case anahtarları (mock çağrı argümanı assert);
  rpc error literal → `mapAttendanceError` Türkçe metinleri; `Failed to fetch` → baglanti;
  `fetchPickupGuardians` embed parse; `fetchChildHistory` tarih alt sınırı + desc sıralama;
  `fetchGuardianNames([])` sorgu ATMAZ.
- [ ] **Adım 2:** KIRMIZI koşu. **Adım 3:** Modülleri yaz. **Adım 4:** yeşil + `tsc -b` +
  lint. **Adım 5:** Commit (`feat(yoklama): attendance api katmanı + metinler`).

---

### Görev 5: `/attendance` ekranı (tablet öncelikli)

**Dosyalar:**
- Create: `apps/web/src/routes/attendance/index.tsx`,
  `apps/web/src/features/attendance/components/attendance-row.tsx`,
  `.../components/attendance-detail-sheet.tsx`
- Modify: `apps/web/src/routes/router.tsx` (RequireOrg altına `/attendance`),
  `apps/web/src/components/layout/sidebar.tsx` (Sınıflar'dan sonra "Yoklama",
  `ClipboardCheck` ikonu — lucide),
  `packages/shared/src/permissions.ts` — `'attendance.history': ['owner','admin'],`
  (`'attendance.take'` satırının altına; Görev 6'nın rotası bu anahtarı kullanır —
  burada eklenir ki 6. maddedeki `can('attendance.history')` derlenebilsin)
- Test: `apps/web/tests/routes/attendance-index.test.tsx`

**Arayüzler:**
- Consumes: Görev 4'ün tamamı; `classKeys.list` + `fetchClasses` (features/classes/api.ts);
  `useOrganization()` → `organization.organizationId`/`organization.role`; `usePermission()`
  `can('attendance.take')`; `AttendanceToggle` (`components/ui/attendance-toggle.tsx`).
- Produces: yok (yaprak ekran).

Davranış sözleşmesi:
1. `can('attendance.take')` değilse (parent) → yetkisiz EmptyState. Sınıf listesi boşsa
   (atanmamış teacher) → `bos.sinifYok` EmptyState.
2. Kontroller: sınıf Select (tek sınıf varsa otomatik seçili) + DatePicker (varsayılan bugün,
   gelecek günler kapalı — `ui/date-picker.tsx` bunu desteklemiyorsa bileşene opsiyonel
   `disableFuture?: boolean` prop'u ekle, `/dev/showcase`'i güncelle) + özet çipleri (`summarizeAttendance`; Badge tone'ları toggle'la
   aynı semantik: success/danger/warning/info + neutral işaretsiz).
3. Satır: baş-harf Avatar + Ad Soyad + `AttendanceToggle` — dokunuş ANINDA tek-entry
   `saveAttendance` mutation'ı, **optimistic**: `onMutate`'te `cancelQueries` + snapshot +
   `setQueryData` (satırın status'u); `onError` snapshot geri + toast `mapAttendanceError`;
   `onSettled` `invalidateQueries(attendanceKeys.daily(...))`. Satırda ayrıca "Detay"
   ghost butonu (≥44px; `status === null` iken disabled).
4. "Tümünü Geldi İşaretle" (PageHeader aksiyonu): YALNIZ `status === null` satırları
   `present` yapan TEK `saveAttendance` çağrısı; işaretsiz yoksa disabled; başarıda toast
   "N çocuk işaretlendi".
5. Detay Sheet (mevcut `ui/sheet.tsx`): Geliş Saati + Çıkış Saati (`Input type="time"` —
   ui Input bileşeni), Teslim Alan Veli Select (`fetchPickupGuardians`, Sheet açıkken
   `enabled`), Not Textarea, Kaydet → tek-entry `saveAttendance` (mevcut status korunur;
   saat "HH:mm" → o günün YEREL tarihiyle ISO'ya çevrilir, gösterimde geri "HH:mm").
6. Owner/admin'e (`can('attendance.history')` — Görev 6 anahtarı) PageHeader'da "Geçmiş"
   link aksiyonu (`/attendance/history`).
7. 4 durum + 768/375 taşmasız (satır grid'i dar ekranda sarar).

- [ ] **Adım 1:** Test yaz (children-list kalıbı; asgari): satırlar render + işaretsizde
  toggle boş; toggle tıklaması → `saveAttendance` TEK entry ile çağrılır + cache optimistic
  güncellenir + `invalidateQueries` SPY-KİLİTLİ doğrulanır; hata → toast + rollback
  (cache eski değere döner); "Tümünü Geldi" yalnız işaretsizleri gönderir, hepsi işaretliyse
  disabled; parent → yetkisiz EmptyState; sınıfsız teacher → sinifYok EmptyState.
- [ ] **Adım 2:** KIRMIZI. **Adım 3:** Ekran + bileşenler + router + sidebar. **Adım 4:**
  yeşil + `tsc -b` + lint (design-guard dahil). **Adım 5:** Commit
  (`feat(yoklama): /attendance tablet yoklama ekranı — anında upsert + tümünü geldi`).

---

### Görev 6: `/attendance/history` + `attendance.history` izni

**Dosyalar:**
- Create: `apps/web/src/routes/attendance/history.tsx`
  (izin anahtarı `attendance.history` Görev 5'te permissions.ts'e eklendi; varsa
  permissions/roleCan testini BU görevde genişlet)
- Modify: `apps/web/src/routes/router.tsx` (`/attendance/history`)
- Test: `apps/web/tests/routes/attendance-history.test.tsx`

**Arayüzler:**
- Consumes: Görev 4 (`fetchDailySheet` — geçmiş ekranı AYNI veri, salt-okunur;
  `attendanceKeys.daily` AYNI anahtar ailesi; `fetchGuardianNames`), `summarizeAttendance`,
  `can('attendance.history')`.

Davranış: sınıf Select + DatePicker (max bugün) + Stat/özet satırı + salt-okunur satırlar:
Avatar + ad + durum Badge (`isaretsiz` → neutral) + geliş/çıkış saatleri (`HH:mm`) +
teslim alan veli ADI (`fetchGuardianNames` toplu eşleme) + not. Teacher/parent → yetkisiz
EmptyState (izin `owner,admin` — §11.1 #13). "Bugünkü Yoklama" geri-aksiyonu `/attendance`.
4 durum zorunlu.

- [ ] **Adım 1:** Test: teacher → yetkisiz EmptyState; satır render (saat + veli adı eşleme);
  işaretsiz çocuk neutral rozet; tarih değişimi yeni query key ile fetch.
- [ ] **Adım 2:** KIRMIZI. **Adım 3:** Uygula. **Adım 4:** yeşil + kapılar. **Adım 5:**
  Commit (`feat(yoklama): yoklama geçmişi ekranı — owner/admin`).

---

### Görev 7: Çocuk detayına "Devam" sekmesi (son 30 gün)

**Dosyalar:**
- Modify: `apps/web/src/routes/children/detail.tsx` (sekme sırası: genel · veliler ·
  **devam** · notlar — §11.2 #9), `apps/web/src/features/children/messages.ts`
  (`detay.sekmeler.devam: 'Devam'` + devam bölümü metinleri)
- Test: `apps/web/tests/routes/children-detail.test.tsx` (genişlet)

**Arayüzler:**
- Consumes: Görev 4 `fetchChildHistory` + `attendanceKeys.childHistory` +
  `summarizeAttendance` + `ATTENDANCE_METIN.durum` etiketleri.

Davranış: sekme içeriği — özet satırı ("Son 30 gün: X geldi · Y gelmedi · Z geç · W izinli";
`unmarked` GÖSTERİLMEZ — kayıtsız gün "işaretsiz" değil "kayıt yok"dur) + satır listesi
(`dd.MM.yyyy` + durum Badge + geç ise geliş saati + not). Boş: "Son 30 günde yoklama kaydı
yok." Yükleniyor/hata durumları sekme içinde. Teacher erişimi RLS ile zaten sınırlı —
ekstra kapı yok (`child.view` mevcut kapı).

- [ ] **Adım 1:** Test: sekme başlığı görünür; satırlar + özet render; boş durum metni;
  yalnız devam sekmesi seçilince fetch (`enabled` — diğer sekmede sorgu atılmaz).
- [ ] **Adım 2:** KIRMIZI. **Adım 3:** Uygula. **Adım 4:** yeşil + kapılar. **Adım 5:**
  Commit (`feat(cocuklar): detayda devam sekmesi — son 30 gün yoklama`).

---

## Kapanış (kontrolör işi — görev değil)

Tüm kapılar (vitest + pgTAP + tsc + lint + build) → doküman senkronu (teknik-mimari §11.2
#12-#13 REVİZYON notları: INVOKER RPC yazma yolu + status CHECK + "tümünü geldi yalnız
işaretsizler" + geçmiş ekranı içeriği + `attendance.history` izni + #9 devam sekmesi
"eklendi" işareti) → Playwright kabul E2E (**768×1024 tablet**: 20 çocuklu sınıfta
"tümünü geldi" + 1 gelmedi + 1 geç-saatli düzeltme **< 60 sn** ölçülür; DB kanıtı satır
sayısı/statüler; teacher izolasyonu; geçmiş + devam sekmesi; 375 taşma) → final tüm-dal
incelemesi → toplu push + `dev`'e PR.
