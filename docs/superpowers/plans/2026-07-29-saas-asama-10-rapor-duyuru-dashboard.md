# Aşama 10 — Günlük Rapor + Duyurular + Dashboard (teknik-mimari §14 Hafta-11) Uygulama Planı

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Hedef:** `/reports/new` (sınıf bazlı günlük rapor yazma + **"tüm sınıfa uygula"** + taslak/yayınla + foto ≤3) + `/reports/:childId/:date` görüntüleme + çocuk detayına "Günlük Raporlar" sekmesi + `/announcements` (+`/new`) + rol bazlı Dashboard (`v_dashboard_stats` Postgres view) + A9 devirleri. Kabul: **"Sınıf raporu 10 dakikada; dashboard 1 sn."**

**Mimari:** Rapor yazma yolu A9'un kanıtlı deseniyle **`save_daily_reports(p jsonb)` SECURITY INVOKER** SQL fonksiyonu (RLS erişim + fonksiyon iş kuralı: doğrulama, foto-yol/org enjeksiyon koruması, mükerrer çocuk reddi, toplu upsert tek transaction, tek yönlü yayınlama). "Taslak veliye asla görünmez" kuralı ZATEN RLS'te (03_operations `published_at is not null`). Duyurular basit CRUD → doğrudan PostgREST (RLS yeterli, iş kuralı yok). Dashboard TEK view sorgusu — view `security_invoker=true` olduğundan teacher'ın sayıları RLS'le kendiliğinden kendi sınıflarına daralır (rol başına ayrı view YOK).

**Stack:** React 19 + TanStack Query v5 + Supabase PostgREST rpc/insert + Storage (`report-photos` private) + pgTAP.

## Global Kısıtlar

- TS `strict: true`; `any` YASAK. Metinler feature `messages.ts`'lerinde Türkçe; tarih `dd.MM.yyyy`, saat 24h; JSX'e metin gömülmez.
- Ham hex/px/`dark:`/ham `<button>`-`<input>` YASAK — yalnız `components/ui` (`MoodPicker` HAZIR: `components/ui/mood-picker.tsx`, `Mood = 'happy'|'normal'|'sad'|'sick'` DEĞİŞTİRME; `Stat`, `FileTrigger`, `Sheet`, `Tabs` hazır). `ui/` Supabase/TanStack/feature import etmez. Dokunma ≥44px.
- Her ekranda 4 durum: yükleniyor/boş/hata/yetkisiz (`settings/members.tsx` kalıbı).
- SQL: SECURITY INVOKER (RLS bilerek devrede — A9 `save_attendance` emsali AYNEN); guard'larda NULL fail-closed; TÜM cast'ler `begin/exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow then raise 'gecersiz_girdi'` sarmalı (A9 dersi); hata literalleri makine-okur P0001: `yetkisiz`, `gecersiz_girdi`; istemci `error.message.includes(literal)`.
- pgTAP zorunlu negatifler: cross-tenant + atanmamış-teacher + parent + suspended + soft-deleted; pgTAP `throws_ok` 4-arg form (3-arg SQLSTATE tuzağı — A9 dersi); `plan(N)` assert sayısıyla tutar.
- TanStack invalidation'lar testte SPY-KİLİTLİ; Radix Select/RadioGroup `value=undefined` uncontrolled tuzağı + mock dersleri (resetAllMocks, Once-kuyruğu, dosya-yerel polyfill) — `children-form.test.tsx`/`attendance-index.test.tsx` kalıpları.
- Kapılar (her görev): apps/web'de `npx vitest run` + `npx tsc -b` + `npx eslint .`; migration görevlerinde + `npx supabase db reset` + `npx supabase test db`.
- Commit: Türkçe Conventional + trailer `Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>`. Push YOK (kapanışta).
- Depolama: rapor fotoğrafları `report-photos` PRIVATE bucket, yol `{organization_id}/{child_id}/...`, signed URL 1 saat (§8.5). Çocuk fotoğrafı asla public'e konmaz.

---

### Görev 1: A9 devirleri (küçük temizlik paketi)

**Dosyalar:**
- Modify: `apps/web/src/features/attendance/components/attendance-detail-sheet.tsx` (Not Textarea'ya `maxLength={500}`)
- Modify: `apps/web/src/features/attendance/messages.ts` (ölü `gecmis` alanını SİL; `bos.sinifYok`'un yanına YENİ `bos.sinifAtanmamis: { baslik: 'Atanmış sınıfın yok', aciklama: 'Yoklama alabilmek için bir sınıfa atanman gerekiyor.' }`)
- Modify: `apps/web/src/routes/attendance/index.tsx` (classes listesi BOŞKEN `bos.sinifAtanmamis`, doluyken-seçilmemişken `bos.sinifYok` — iki dal ayrılır)
- Modify: `apps/web/src/routes/attendance/history.tsx` (`classes.length === 0` dalı İÇİN AYRI metin gerekmiyor — owner/admin'de sınıf yoksa `gecmisSayfa.sinifSecilmedi` kalır; yalnız test eklenir)
- Test: `apps/web/tests/routes/attendance-index.test.tsx` (+1: sınıfsız teacher yeni metni görür), `apps/web/tests/routes/attendance-history.test.tsx` (+1: `fetchClasses → []` dalı render), `apps/web/tests/routes/attendance-index.test.tsx` ya da sheet testine (+1: Textarea `maxLength` 500 attribute)

**Arayüzler:** Produces yok (temizlik). `gecmis` alanının tüketicisi olmadığı grep'le doğrulanır (silmeden önce).

- [ ] **Adım 1:** 3 yeni test yaz → KIRMIZI. **Adım 2:** Uygula (sil/ekle/dallandır). **Adım 3:** `npx vitest run` + `tsc -b` + `eslint .` yeşil. **Adım 4:** Commit (`fix(yoklama): A9 devirleri — not sınırı, sınıfsız-teacher metni, ölü alan temizliği`).

---

### Görev 2: `save_daily_reports` migration + `report-photos` bucket + pgTAP

**Dosyalar:**
- Create: `supabase/migrations/20260731100000_daily_reports.sql`
- Create: `supabase/tests/database/11_daily_reports.sql` (seed kalıbı: `10_attendance.sql`; storage kalıbı: `20260730100000_children.sql` child-photos politikaları + `09_children.sql` storage negatif testleri)

**Arayüzler (Produces):**
- `public.save_daily_reports(p jsonb) returns integer` — SECURITY INVOKER; `p = { "organization_id": uuid, "class_id": uuid, "date": "YYYY-MM-DD", "entries": [{ "child_id": uuid, "mood": "happy|normal|sad|sick"|null, "meals": {"breakfast|lunch|snack": "all|some|none"}, "nap_start": "HH:MM"|null, "nap_end": "HH:MM"|null, "toilet": {"count": int, "notes": text}|{}, "activities": text|null, "teacher_note": text|null, "photo_urls": text[], "publish": bool }] }`; dönüş = yazılan satır sayısı. Literaller: `yetkisiz`, `gecersiz_girdi`.
- `daily_reports.mood` CHECK kısıtı; `report-photos` private bucket + 4 politika.

- [ ] **Adım 1:** `11_daily_reports.sql` yaz — asgari assert seti (HEPSİ zorunlu; A/B iki org, S1-S2 sınıflar, T1 S1'e atanmış teacher, parent, suspended, C1-C2 aktif + C3 soft-deleted çocuk):
  1. `has_function('public','save_daily_reports', array['jsonb'])`; mood CHECK: doğrudan INSERT `mood='mutlu'` → `throws_ok` 4-arg `23514`.
  2. Owner A 2 entry (C1 mood happy + C2 mood null) → dönüş 2; `created_by` = owner.
  3. Upsert: aynı C1/tarih ikinci çağrı (mood sad) → satır 1 kalır, mood `sad`.
  4. **Yayın tek yönlü:** `publish=true` → `published_at` dolu; sonra `publish=false` ile tekrar → `published_at` DEĞİŞMEZ (dolu kalır); hiç yayınlanmamışsa `publish=false` → null kalır.
  5. Teacher T1 kendi sınıfı S1 → `lives_ok`; T1 → S2 → `yetkisiz`; owner A + org B sınıfı → `yetkisiz`; owner A + org B çocuğu → `gecersiz_girdi`; S1 + S2-çocuğu → `gecersiz_girdi`; C3 (soft-deleted) → `gecersiz_girdi`.
  6. Parent → `yetkisiz`; suspended → `yetkisiz`.
  7. `mood='mutlu'` (fonksiyonda) → `gecersiz_girdi`; `meals={"breakfast":"cok"}` → `gecersiz_girdi`; `meals={"kahvalti":"all"}` (bilinmeyen anahtar) → `gecersiz_girdi`; `toilet={"count":-1}` → `gecersiz_girdi`; bozuk `nap_start="öğlen"` → `gecersiz_girdi`; `activities` 2001 karakter → `gecersiz_girdi`.
  8. `photo_urls` 4 eleman → `gecersiz_girdi`; yol `orgB/childX/a.png` (yanlış önek) → `gecersiz_girdi`; doğru önekli 2 yol → `lives_ok` + satırda saklanır.
  9. Mükerrer child_id tek çağrıda → `gecersiz_girdi`; boş entries → `gecersiz_girdi`; `date = current_date + 2` → `gecersiz_girdi`, `+1` → `lives_ok`.
  10. **Taslak veli görünmezliği (RLS regresyonu):** taslak (publish=false) rapor → parent SELECT 0 satır; publish sonrası → 1 satır.
  11. Storage `report-photos`: bucket private; owner/admin + kendi-sınıf-teacher SELECT/INSERT edebilir, org B üyesi ve parent EDEMEZ (storage.objects insert/select politika testleri — 09 kalıbı).
- [ ] **Adım 2:** `npx supabase test db` → KIRMIZI.
- [ ] **Adım 3:** Migration'ı yaz — İSKELET AYNEN (gövde A9 `20260730200000_attendance.sql` kalıbı: sarmalı cast'ler, sınıf-görünürlük `yetkisiz` kapısı, çocuk org+sınıf+deleted kontrolü, `v_seen` mükerrer reddi, `date > current_date + 1` reddi):

```sql
alter table daily_reports
  add constraint daily_reports_mood_check
  check (mood is null or mood in ('happy','normal','sad','sick'));

create or replace function public.save_daily_reports(p jsonb)
returns integer
language plpgsql
set search_path = public
as $$
-- A9 save_attendance İSKELETİ AYNEN; farklar:
-- alan doğrulamaları (mood/meals/toilet/nap/uzunluk/foto) + yayın kuralı.
-- meals: her anahtar ('breakfast','lunch','snack') içinde OLMALI ve değeri
--   ('all','some','none') içinde OLMALI; değilse gecersiz_girdi.
-- toilet: 'count' varsa int 0..20; 'notes' varsa ≤200 karakter.
-- activities / teacher_note: ≤2000 karakter (trim sonrası; nullif '').
-- photo_urls: jsonb dizi ≤3; HER eleman text ve
--   (v_org::text || '/' || v_child::text || '/') ÖNEKİYLE başlamalı
--   (cross-org/cross-child yol enjeksiyonu reddi) — değilse gecersiz_girdi.
-- nap_start/nap_end: time cast'i sarmalı blokta; nap_end < nap_start → gecersiz_girdi.
-- upsert on conflict (child_id, date) do update: tüm alanlar + created_by=auth.uid();
--   published_at = case
--     when (v_entry->>'publish')::boolean is true then coalesce(daily_reports.published_at, now())
--     else daily_reports.published_at end   -- YAYIN TEK YÖNLÜ; taslağa geri dönüş YOK
-- insert değeri: publish=true ise now() değilse null.
$$;

revoke execute on function public.save_daily_reports(jsonb) from public;
grant execute on function public.save_daily_reports(jsonb) to authenticated, service_role;

-- report-photos bucket + politikalar: 20260730100000_children.sql'deki
-- child-photos bloğunun AYNI kalıbı (private; SELECT: owner/admin VEYA
-- (storage.foldername(name))[2]::uuid in (select current_teacher_child_ids());
-- INSERT/UPDATE/DELETE: owner/admin VEYA kendi-sınıf-teacher — RAPOR fotoğrafını
-- teacher YÜKLER, child-photos'tan FARK budur; parent hiçbir şey yapamaz).
```

  (Yorumla anlatılan her kural GERÇEK plpgsql olarak yazılır — yorum bırakılmaz. `on conflict` içindeki `daily_reports.published_at` referansı hedef tabloya niteliktir; `excluded.published_at` DEĞİL.)
- [ ] **Adım 4:** `npx supabase db reset` + `npx supabase test db` yeşil. **Adım 5:** Commit (`feat(rapor): save_daily_reports INVOKER RPC + report-photos bucket + pgTAP`).

---

### Görev 3: `v_dashboard_stats` view + pgTAP

**Dosyalar:**
- Create: `supabase/migrations/20260731110000_dashboard_view.sql`
- Create: `supabase/tests/database/12_dashboard.sql`

**Arayüzler (Produces):** `public.v_dashboard_stats` — org başına 1 satır; kolonlar AYNEN:
`organization_id, active_children, class_count, staff_count, today_present, today_absent, today_late, today_excused, today_reports, classes_without_report_today`. `security_invoker=true` → teacher'da sayılar RLS'le kendi sınıflarına daralır; `grant select to authenticated`.

- [ ] **Adım 1:** `12_dashboard.sql` — assert'ler: has_view; `security_invoker` reloption doğrulaması (`pg_class.reloptions`); owner A: active_children/today_present/today_reports/classes_without_report_today beklenen sayılar (seed'e göre); teacher T1: AYNI view'den daralmış sayılar (yalnız S1); org B üyesi org A satırını GÖREMEZ; anon SELECT edemez.
- [ ] **Adım 2:** KIRMIZI. **Adım 3:** Migration:

```sql
-- MVP tek pazar Türkiye: "bugün" İstanbul günüdür (org-bazlı TZ v1.1 — §6 notu).
create or replace view public.v_dashboard_stats
with (security_invoker = true) as
with bugun as (select (now() at time zone 'Europe/Istanbul')::date as d)
select
  o.id as organization_id,
  (select count(*) from children c
    where c.organization_id = o.id and c.deleted_at is null and c.status = 'active') as active_children,
  (select count(*) from classes cl
    where cl.organization_id = o.id and cl.deleted_at is null) as class_count,
  (select count(*) from organization_members m
    where m.organization_id = o.id and m.status = 'active'
      and m.role in ('owner','admin','teacher')) as staff_count,
  (select count(*) from attendance a where a.organization_id = o.id
    and a.date = (select d from bugun) and a.status = 'present') as today_present,
  (select count(*) from attendance a where a.organization_id = o.id
    and a.date = (select d from bugun) and a.status = 'absent') as today_absent,
  (select count(*) from attendance a where a.organization_id = o.id
    and a.date = (select d from bugun) and a.status = 'late') as today_late,
  (select count(*) from attendance a where a.organization_id = o.id
    and a.date = (select d from bugun) and a.status = 'excused') as today_excused,
  (select count(*) from daily_reports r where r.organization_id = o.id
    and r.date = (select d from bugun)) as today_reports,
  (select count(*) from classes cl
    where cl.organization_id = o.id and cl.deleted_at is null
      and exists (select 1 from children c2 where c2.class_id = cl.id
                  and c2.deleted_at is null and c2.status = 'active')
      and not exists (select 1 from daily_reports r2
                      join children c3 on c3.id = r2.child_id
                      where c3.class_id = cl.id and r2.date = (select d from bugun))
  ) as classes_without_report_today
from organizations o;

grant select on public.v_dashboard_stats to authenticated, service_role;
```

- [ ] **Adım 4:** reset + test db yeşil. **Adım 5:** Commit (`feat(dashboard): v_dashboard_stats security_invoker view + pgTAP`).

---

### Görev 4: `@shared/reports` + `@shared/announcements`

**Dosyalar:**
- Create: `packages/shared/src/reports.ts`, `packages/shared/src/announcements.ts`
- Test: `apps/web/tests/shared/reports.test.ts`, `apps/web/tests/shared/announcements.test.ts` (kalıp: `tests/shared/attendance.test.ts` — tam-mesaj `toBe` assert'leri)

**Arayüzler (Produces — adlar AYNEN):**
- reports: `MOODS = ['happy','normal','sad','sick'] as const`; `type Mood`; `MEAL_KEYS = ['breakfast','lunch','snack'] as const`; `MEAL_LEVELS = ['all','some','none'] as const`; `type MealKey`, `type MealLevel`; `reportEntrySchema` (childId uuid; mood enum nullable default null; meals partial-record MEAL_KEYS→MEAL_LEVELS default {}; napStart/napEnd `HH:MM` regex nullable + superRefine napEnd<napStart RED "Uyku bitişi başlangıçtan önce olamaz"; toiletCount int 0..20 nullable; toiletNotes ≤200 nullable; activities ≤2000 nullable; teacherNote ≤2000 nullable; photoUrls string[] max 3 'En fazla 3 fotoğraf'; publish boolean default false); `saveDailyReportsSchema` (organizationId/classId uuid, date `YYYY-MM-DD` + GELECEK OLMAMALI (+1 gün — `attendance.ts` yerel-tarih kalıbı AYNEN), entries min 1 + mükerrer childId RED 'Aynı çocuk için birden fazla rapor olamaz'); `type SaveDailyReportsInput`.
- announcements: `AUDIENCES = ['all','classes','staff'] as const`; `type Audience`; `announcementSchema` (title trim 1..120; body trim 1..5000; audience enum; classIds uuid[] default [] + superRefine audience='classes' iken min 1 'En az bir sınıf seç'); `type AnnouncementInput`.
- zod üslubu/Türkçe mesajlar `attendance.ts` ile birebir (datetime/saat alanlarına Türkçe mesaj — A9 dersi).

- [ ] **Adım 1:** Testler — kabul/red case'leri tam-mesajla: mood 'mutlu' red; meals {breakfast:'cok'} red; napEnd<napStart red; 4 foto red; publish default false; mükerrer childId red + mesaj; date +1 kabul +2 red; title 121 red; audience classes + boş classIds red + mesaj; audience all + boş classIds KABUL.
- [ ] **Adım 2:** KIRMIZI. **Adım 3:** Modüller. **Adım 4:** yeşil + `tsc -b`. **Adım 5:** Commit (`feat(rapor): paylaşılan rapor ve duyuru şemaları`).

---

### Görev 5: `features/reports` — api + messages

**Dosyalar:**
- Create: `apps/web/src/features/reports/api.ts`, `.../reports/messages.ts`
- Test: `apps/web/tests/features/reports-api.test.ts` (kalıp: `attendance-api.test.ts`)

**Arayüzler (Produces — AYNEN):**

```ts
export const reportKeys = {
  sheet: (orgId: string, classId: string, date: string) =>
    ['org', orgId, 'reports', 'sheet', classId, date] as const,
  childReport: (orgId: string, childId: string, date: string) =>
    ['org', orgId, 'reports', 'child', childId, date] as const,
  childList: (orgId: string, childId: string) =>
    ['org', orgId, 'reports', 'child-list', childId] as const,
};
export interface ReportSheetRow {
  childId: string; firstName: string; lastName: string;
  mood: Mood | null; meals: Partial<Record<MealKey, MealLevel>>;
  napStart: string | null; napEnd: string | null;          // "HH:MM" | null
  toiletCount: number | null; toiletNotes: string | null;
  activities: string | null; teacherNote: string | null;
  photoUrls: string[]; publishedAt: string | null;
  hasReport: boolean;                                       // satır DB'de var mı
}
export async function fetchReportSheet(orgId: string, classId: string, date: string): Promise<ReportSheetRow[]>;
export async function saveDailyReports(input: SaveDailyReportsInput): Promise<number>; // rpc, snake_case dönüşüm
export interface ChildReportDetail extends Omit<ReportSheetRow, 'hasReport'> { date: string; }
export async function fetchChildReport(orgId: string, childId: string, date: string): Promise<ChildReportDetail | null>;
export interface ChildReportListItem { date: string; mood: Mood | null; publishedAt: string | null; }
export async function fetchChildReportList(orgId: string, childId: string, days?: number): Promise<ChildReportListItem[]>;
  // SON N GÜN (varsayılan 30; yerel-bugünden geriye date >= sınırı — attendance
  // fetchChildHistory kalıbı AYNEN), date desc — sekmenin boş metni "Son 30 günde..."
  // ile TUTARLI (kayıt-limiti DEĞİL gün-penceresi)
export const REPORT_PHOTO_MAX_BYTES: number; // 2 MB — children api sabitiyle aynı değer
export const REPORT_PHOTO_TYPES: readonly string[];
export async function uploadReportPhoto(orgId: string, childId: string, file: File): Promise<string>; // report-photos, yol org/child/uuid.ext, PATH döner
export async function getReportPhotoUrl(path: string): Promise<string | null>;   // signed 3600, hata → null
export function mapReportError(error: unknown): string;    // yetkisiz/gecersiz_girdi/Failed to fetch→baglanti/bilinmeyen
```

- Davranışlar: `fetchReportSheet` = İKİ sorgu (children org+class aktif+on_leave, order first_name; daily_reports org+date, child_id in sınıf) + istemci birleşimi — `hasReport=false` satırlar varsayılan boş değerlerle. `saveDailyReports` rpc `save_daily_reports`, `p` anahtarları snake_case (`child_id, nap_start, nap_end, toilet {count,notes}, teacher_note, photo_urls, publish`); meals/toilet obje olarak geçer. `fetchChildReport` yoksa `null` (hata değil). `REPORTS_METIN` asgari: baslik/tarihSecici/uygula ("Bu Değerleri Tüm Sınıfa Uygula")/kaydet-yayinla/taslak-yayin rozet metinleri/alan etiketleri (ruh hali, öğünler×3, uyku, tuvalet, etkinlik, öğretmen notu, fotoğraflar)/bos/hatalar/yetkisiz/basari toast'ları/gorutuleme ekranı metinleri/cocukSekme ("Günlük Raporlar" + boş metni "Son 30 günde günlük rapor yok").
- [ ] **Adım 1:** Testler: sheet birleşimi (raporsuz çocuk `hasReport:false` + boş alanlar); rpc payload TAM-OBJE snake_case kilidi; publish alanı geçer; `fetchChildReport` PGRST116/boş → null; upload yolu `org/child/` önekli + PATH döner; mapReportError literalleri; `fetchChildReportList` limit+sıra.
- [ ] **Adım 2:** KIRMIZI. **Adım 3:** Uygula. **Adım 4:** yeşil+kapılar. **Adım 5:** Commit (`feat(rapor): reports api katmanı + metinler`).

---

### Görev 6: `features/announcements` api + messages + `features/dashboard` api

**Dosyalar:**
- Create: `apps/web/src/features/announcements/{api,messages}.ts`, `apps/web/src/features/dashboard/api.ts`
- Test: `apps/web/tests/features/announcements-api.test.ts`, `apps/web/tests/features/dashboard-api.test.ts`

**Arayüzler (Produces — AYNEN):**

```ts
export const announcementKeys = {
  list: (orgId: string) => ['org', orgId, 'announcements'] as const,
};
export interface AnnouncementRow { id: string; title: string; body: string;
  audience: Audience; classIds: string[]; publishedAt: string; createdBy: string; }
export async function fetchAnnouncements(orgId: string, limit?: number): Promise<AnnouncementRow[]>;
  // yayınlanmış + deleted_at null, published_at desc, varsayılan 20
export async function createAnnouncement(orgId: string, input: AnnouncementInput): Promise<string>;
  // doğrudan insert; published_at = now ISO; created_by = oturum user id (supabase.auth.getUser)
export async function deleteAnnouncement(orgId: string, id: string): Promise<void>; // soft: deleted_at=now
export function filterAnnouncementsForRole(rows: AnnouncementRow[], role: Role): AnnouncementRow[];
  // parent → audience 'staff' OLANLAR GİZLİ; diğer roller hepsini görür (sınıf hedefi MVP'de kaba — §11.2 #16)
export function mapAnnouncementError(error: unknown): string;

export const dashboardKeys = {
  stats: (orgId: string) => ['org', orgId, 'dashboard', 'stats'] as const,
};
export interface DashboardStats { activeChildren: number; classCount: number; staffCount: number;
  todayPresent: number; todayAbsent: number; todayLate: number; todayExcused: number;
  todayReports: number; classesWithoutReportToday: number; }
export async function fetchDashboardStats(orgId: string): Promise<DashboardStats>;
  // v_dashboard_stats'tan tek satır (eq organization_id, single)
```

- [ ] **Adım 1:** Testler: fetchAnnouncements filtre+sıra+limit sorgu zinciri; createAnnouncement insert payload'ı (snake_case + published_at dolu + created_by); delete soft-update; filterAnnouncementsForRole parent'ta staff gizli/teacher'da görünür; dashboard tek-satır dönüşümü (snake→camel). 
- [ ] **Adım 2:** KIRMIZI. **Adım 3:** Uygula. **Adım 4:** yeşil+kapılar. **Adım 5:** Commit (`feat(duyuru): announcements + dashboard api katmanları`).

---

### Görev 7: `/reports/new` — sınıf raporu yazma ekranı (aşamanın kalbi)

**Dosyalar:**
- Create: `apps/web/src/routes/reports/new.tsx`, `apps/web/src/features/reports/components/report-child-card.tsx` (çocuk başına form kartı), `.../components/report-photos.tsx` (≤3 foto: FileTrigger + önizleme + sil)
- Modify: `apps/web/src/routes/router.tsx` (`/reports/new`), `apps/web/src/components/layout/sidebar.tsx` ("Günlük Rapor" `disabled` kalkar, `to: '/reports/new'`)
- Test: `apps/web/tests/routes/reports-new.test.tsx`

**Arayüzler:** Consumes Görev 4-5 + `classKeys.list`/`fetchClasses` + `usePermission` `can('report.write')` + `MoodPicker` + `summarizeAttendance` DEĞİL (ilgisiz). Produces yok.

Davranış sözleşmesi:
1. `can('report.write')` değilse (parent) → yetkisiz EmptyState. Sınıf Select (tek sınıf oto-seçim) + DatePicker (`disableFuture`, varsayılan bugün) — `attendance/index.tsx` kontrol şeridi kalıbı AYNEN.
2. Çocuk başına `report-child-card`: MoodPicker + 3 öğün Select'i (`MEAL_LEVELS` etiketleri: Hepsini yedi/Biraz yedi/Yemedi + "—" boş seçenek) + uyku başlangıç/bitiş (`Input type="time"`) + tuvalet sayısı (`Input type="number"` 0-20) + tuvalet notu + etkinlik Textarea + öğretmen notu Textarea (maxLength'ler şemayla aynı) + foto bölümü (≤3; `uploadReportPhoto` → PATH listesi; önizleme `getReportPhotoUrl`; sil = listeden çıkar) + yayın rozeti (`publishedAt` doluysa "Yayınlandı" success Badge, değilse "Taslak" neutral).
3. **"Bu Değerleri Tüm Sınıfa Uygula"** (kart başına buton): O KARTIN öğünler+uyku+tuvalet-sayısı+etkinlik değerlerini TÜM kartlara kopyalar — mood, notlar ve fotoğraflar KOPYALANMAZ (kişiseldir; §11.2 #14 gerekçe yorumu koda yazılır). Kopyalama YALNIZ istemci state'i (kaydetmez); toast "Değerler tüm sınıfa uygulandı — kaydetmeyi unutma".
4. Kaydet akışı: "Taslak Kaydet" (publish=false) ve "Kaydet ve Yayınla" (publish=true) — TÜM kartların değerleri tek `saveDailyReports` çağrısında; başarıda toast "N rapor kaydedildi/yayınlandı" + `invalidateQueries(reportKeys.sheet)` SPY-KİLİTLİ; hata → `mapReportError` toast. Yayınlanmış rapor tekrar taslak OLMAZ (buton metni karta göre değişmez; RPC kuralı korur — UI'da "Yayınlandı" rozeti kalır).
5. 4 durum + 375/768 taşmasız; kartlar tablette tek sütun geniş.
- [ ] **Adım 1:** Testler: kartlar render (raporsuz boş + raporlu dolu değerler); "uygula" yalnız paylaşılan alanları kopyalar (mood/not/foto DEĞİŞMEZ — assert); "Kaydet ve Yayınla" TAM payload TEK çağrı (publish:true, tüm çocuklar) + invalidation SPY; hata toast; parent yetkisiz; foto 4. eklenemez (buton disabled).
- [ ] **Adım 2:** KIRMIZI. **Adım 3:** Uygula. **Adım 4:** yeşil+kapılar (design-guard dahil). **Adım 5:** Commit (`feat(rapor): /reports/new sınıf raporu ekranı — tüm sınıfa uygula + taslak/yayınla`).

---

### Görev 8: `/reports/:childId/:date` görüntüleme + çocuk detayına "Günlük Raporlar" sekmesi

**Dosyalar:**
- Create: `apps/web/src/routes/reports/view.tsx`
- Modify: `apps/web/src/routes/router.tsx` (`/reports/:childId/:date`), `apps/web/src/routes/children/detail.tsx` (sekme sırası: genel · veliler · devam · **raporlar** · notlar — §11.2 #9), `apps/web/src/features/children/messages.ts` (`detay.sekmeler.raporlar: 'Günlük Raporlar'`)
- Test: `apps/web/tests/routes/reports-view.test.tsx`, `apps/web/tests/routes/children-detail.test.tsx` (genişlet)

Davranış: görüntüleme salt-okunur — mood etiketi+emoji, öğün tablosu, uyku aralığı, tuvalet, etkinlik, not, foto galerisi (signed URL, tıkla-büyüt YOK — YAGNI), yayın durumu; rapor yoksa EmptyState. Çocuk sekmesi: `fetchChildReportList` (30) — satır: tarih `dd.MM.yyyy` + mood + Taslak/Yayınlandı rozeti + satır tıklaması `/reports/:childId/:date`'e Link; fetch yalnız sekme seçiliyken (`enabled` — devam sekmesi kalıbı AYNEN); boş metni `REPORTS_METIN.cocukSekme.bos`.
- [ ] **Adım 1:** Testler: view render (dolu + boş durum); sekme yalnız seçilince fetch (spy `.not.toHaveBeenCalled()`); satır Link href doğru; rozetler.
- [ ] **Adım 2:** KIRMIZI. **Adım 3:** Uygula. **Adım 4:** yeşil+kapılar. **Adım 5:** Commit (`feat(rapor): rapor görüntüleme + çocuk detayında raporlar sekmesi`).

---

### Görev 9: `/announcements` + `/announcements/new`

**Dosyalar:**
- Create: `apps/web/src/routes/announcements/{index,new}.tsx`
- Modify: `apps/web/src/routes/router.tsx`, `apps/web/src/components/layout/sidebar.tsx` ("Duyurular" `disabled` kalkar)
- Test: `apps/web/tests/routes/announcements-index.test.tsx`, `apps/web/tests/routes/announcements-new.test.tsx`

Davranış: liste — `filterAnnouncementsForRole` uygulanmış kartlar (başlık, gövde, tarih `dd.MM.yyyy`, hedef rozeti: Herkes/Sınıflar/Personel accent-pill — KATEGORİ etiketi, semantic tone YASAK §9.4); owner/admin/creator'a satırda Sil (ConfirmDialog → `deleteAnnouncement` + invalidation SPY-KİLİTLİ); `can('announcement.publish')` olanlara "Yeni Duyuru" aksiyonu. `/announcements/new`: form (başlık, gövde, hedef Select; hedef=Sınıflar → sınıf çoklu-seçimi Checkbox listesi) → `createAnnouncement` → listeye dön + invalidation. Parent yetkisizi YOK (liste herkese açık — rol filtresi içerikte); `/announcements/new` parent+izinsize yetkisiz EmptyState. 4 durum.
- [ ] **Adım 1:** Testler: parent'ta staff-duyurusu görünmez (filter fonksiyonu GERÇEK çağrılıyor — spy değil render assert); sil onaylı akış + invalidation SPY; yeni-form hedef=classes iken sınıf seçimi zorunlu (zod mesajı ekranda); create payload assert; teacher "Yeni Duyuru" görür, parent görmez.
- [ ] **Adım 2:** KIRMIZI. **Adım 3:** Uygula. **Adım 4:** yeşil+kapılar. **Adım 5:** Commit (`feat(duyuru): duyuru listesi + oluşturma`).

---

### Görev 10: Dashboard `/` — rol bazlı panel

**Dosyalar:**
- Create: `apps/web/src/routes/dashboard.tsx` (yer-tutucu `apps/web/src/App.tsx`'in YERİNE —
  App.tsx SİLİNİR; `routes/router.tsx`'te index rotası `<DashboardPage />` olur; App'e
  referans veren test varsa güncellenir)
- Create: `apps/web/src/features/dashboard/messages.ts`
- Modify: `apps/web/src/routes/router.tsx`
- Test: `apps/web/tests/routes/dashboard.test.tsx`

**Arayüzler:** Consumes Görev 6 (`dashboardKeys.stats`, `fetchDashboardStats`, `announcementKeys.list`, `fetchAnnouncements`, `filterAnnouncementsForRole`) + `useOrganization` role.

Davranış: TEK stats sorgusu + TEK duyuru sorgusu (kabul: 1 sn — başka sorgu YOK).
- **owner/admin:** Stat kartları (Bugün Gelen `today_present`, Gelmeyen `today_absent+today_late+today_excused` AYRIŞTIRMADAN DEĞİL — 4 ayrı küçük çip; Aktif Çocuk, Sınıf, Personel) + "Raporu yazılmamış sınıf: N" uyarı kartı (N>0 ise warning tonu, `/reports/new` Link'i) + son 5 duyuru listesi (`limit 5` DEĞİL — 20 çekilir, rol filtreli İLK 5 gösterilir; ekstra sorgu atılmaz).
- **teacher:** AYNI view (RLS daraltır) — "Sınıflarım bugün": present/absent/late/excused çipleri + bugünkü rapor sayısı + `/attendance` ve `/reports/new` hızlı aksiyon Link'leri + son 5 duyuru.
- **parent:** yalnız son 5 duyuru (staff hariç) + karşılama metni (parent MVP'de başka ekran görmez).
- 4 durum; sayı kartları `Stat` bileşeniyle; 375 taşmasız.
- [ ] **Adım 1:** Testler: owner kartları değerlerle render; teacher varyantı (staff kartı YOK, hızlı aksiyonlar VAR); parent yalnız duyuru; raporsuz-sınıf N>0 uyarı kartı + Link; N=0'da kart yok; tek stats + tek duyuru fetch (fazladan sorgu yok — spy sayımı).
- [ ] **Adım 2:** KIRMIZI. **Adım 3:** Uygula. **Adım 4:** yeşil+kapılar. **Adım 5:** Commit (`feat(dashboard): rol bazlı panel — v_dashboard_stats tek sorgu`).

---

## Kapanış (kontrolör işi — görev değil)

Tam kapılar (vitest + pgTAP + tsc + lint + build + bundle sızıntı) → doküman senkronu (teknik-mimari §11.2 #6/#14/#15/#16-17 REVİZYON notları: INVOKER RPC, yayın tek yönlü, "uygula" kopyalanan alan listesi, view kolonları, İstanbul-günü kararı) → Playwright kabul E2E: okul + sınıf + 5 çocuk; teacher `/reports/new`'da 1 karta değer girip **"tüm sınıfa uygula"** + kişisel mood/not düzeltmeleri + foto 1 çocuğa → "Kaydet ve Yayınla" → **süre < 10 dk ölçülür**; DB kanıtı (5 rapor, published_at dolu, foto yolu org/child önekli); **taslak-veli-görünmezliği** DB'de (ikinci taslak raporun parent SELECT'i 0); dashboard yüklenme **< 1 sn ölçümü** (owner + teacher varyant ekran görüntüleri); duyuru oluştur → parent'ta staff-duyurusu görünmez; 375/768 taşma → final tüm-dal incelemesi → toplu push + `dev`'e PR.
