# v1.1 Sertleştirme Paketi Uygulama Planı

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Altı dalga ledger'ında devredilen tüm takip maddelerini 6 katman / 16 görevle kapatmak (spec: `docs/superpowers/specs/2026-08-06-v1-1-sertlestirme-paketi-design.md`).

**Architecture:** DB yüzeyleri önce (yeni dar DEFINER RPC'ler + create-or-replace sertleştirmeleri, her biri kendi migration dosyasında), sonra EF sertleştirmeleri (magic-byte + atomik DB-çifti), sonra UI eksikleri, tema (accent-amber + koyu override + WCAG kontrast kapısı), test altyapısı (e2e warm-up + Realtime ready-işareti) ve kapanış (kozmetik süpürme + doc-sync).

**Tech Stack:** Postgres/pgTAP + Supabase Edge Functions (Deno) + React 19/TanStack Query/vitest + Playwright.

## Global Constraints

- Aşama içinde YALNIZ yerel commit; push/PR/deploy YOK. Commit: Türkçe gövde, tip `feat|fix|docs|test|refactor|chore`, trailer `Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>`.
- npm işleri `apps/web` içinde koşar; `npx supabase` KÖKTEN koşar. pgTAP: kökten `npx supabase test db`.
- Kanonik hata sözlüğü: `yetkisiz`/`gecersiz_girdi`/`gecersiz_durum`/`abonelik_yok` — ham Postgres hatası sızdırılmaz.
- Her yeni/yeniden-oluşturulan RPC kendi `revoke ... from public` + `grant execute` bloğunu taşır. `finalize_media_row`/`delete_media_row` YALNIZ `service_role`'e grant edilir.
- **Oran kuralı (bu paketle bağlayıcı):** RPC oran alanları 0-100 yüzde puanıdır.
- design-guard: ham hex YALNIZ `app.css` @theme/.dark içinde; `dark:` öneki YASAK; Badge 5 tone; rastgele ölçü YASAK.
- Spec §5 "Kapsam DIŞI" (B kümesi) maddelerine DOKUNULMAZ.
- Bundle: eager ana chunk ≤ 260KB (bu pakette yeni eager bağımlılık YOK).
- `@shared/*` doğrudan-yol import (index.ts yok).
- Vitest hata-testlerinde KALICI `mockRejectedValue` + uzun timeout (retry:1 tuzağı — D3 dersi).
- Migration dosyaları `20260807HHMMSS_<ad>.sql` serisiyle; var olan migration dosyası DÜZENLENMEZ, create-or-replace YENİ dosyada yapılır.

---

### Task 1: Rota-sayım RPC'si (`get_org_route_child_counts`) + istemci sayım kaynağı

**Files:**
- Create: `supabase/migrations/20260807100000_rota_sayim_rpc.sql`
- Create: `supabase/tests/database/42_route_counts.sql`
- Modify: `apps/web/src/features/transport/api.ts` (transportKeys + yeni fetch)
- Modify: `apps/web/src/features/transport/components/guzergah-listesi.tsx` (sayım kaynağı) ve `apps/web/src/routes/transport/index.tsx` (yeni sorgu kablosu — gerçek tüketici dosyasını görevde doğrula)
- Test: `apps/web/tests/features/transport-api.test.ts` (genişlet)

**Interfaces:**
- Produces: SQL `get_org_route_child_counts(p_org uuid) returns table (route_id uuid, cocuk_sayisi integer)`; TS `fetchRouteChildCounts(orgId: string): Promise<Map<string, number>>`; `transportKeys.counts(orgId)`.
- Consumes: `children.service_route_id` (20260806160000), `current_role` kalıbı (`20260805180000_saglik_liste_rpc.sql` birebir emsal).

- [ ] **Step 1: Migration'ı yaz** — emsal dosya `20260805180000_saglik_liste_rpc.sql` başlık-yorum düzeniyle:

```sql
create or replace function public.get_org_route_child_counts(p_org uuid)
returns table (route_id uuid, cocuk_sayisi integer)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_role text := coalesce(public.current_role(p_org), '');
begin
  -- Kapı: owner/admin/teacher — veli tarafının kendi dar RPC'si var
  -- (get_child_route_info). Abonelik kapısı YOK (salt-okunur agrega,
  -- get_org_health_consent_status emsali). PII DÖNMEZ — yalnız sayım:
  -- teacher'ın children_select RLS'i kendi sınıfına daraltır, bu RPC
  -- DEFINER olarak org-tüm SAYIMI döner (D4-G7 asimetri kapanışı).
  if v_role not in ('owner', 'admin', 'teacher') then
    raise exception 'yetkisiz';
  end if;
  return query
  select c.service_route_id, count(*)::integer
  from children c
  where c.organization_id = p_org
    and c.deleted_at is null
    and c.status in ('active', 'on_leave')
    and c.service_route_id is not null
  group by c.service_route_id;
end;
$$;

revoke execute on function public.get_org_route_child_counts(uuid) from public;
grant execute on function public.get_org_route_child_counts(uuid) to authenticated, service_role;
```

- [ ] **Step 2: pgTAP dosyasını yaz** — `42_route_counts.sql`, `40_expenses.sql` fikstür/rol-geçiş kalıbı BİREBİR (`set local role authenticated;` + `select set_config('request.jwt.claims','{"sub":"<uuid>","role":"authenticated"}', true);` + `reset role;`). Kendi fikstürü: Org A42 (owner + teacher + parent; 2 sınıf; teacher YALNIZ sınıf-1'e `class_teachers` bağlı), Org B42 (owner). 1 rota (org A42) + 3 çocuk: çocuk1 sınıf-1 rotalı, çocuk2 sınıf-2 rotalı (teacher'ın SINIF-DIŞI — asimetri kanıtının öznesi), çocuk3 rotalı ama `deleted_at` dolu. Assert'ler: (1) owner → rota sayımı **2** (silik hariç); (2) **teacher → rota sayımı 2** (kendi-sınıf-dışı çocuk2 DAHİL — asimetri kapanış kanıtı); (3) parent → `throws_ok ... 'yetkisiz'`; (4) org B42 owner'ı A42'yi hedefler → `yetkisiz`; (5) org B42 kendi org'unda boş küme.
- [ ] **Step 3: Koş ve doğrula** — kökten `npx supabase test db` → 42 dosyanın tamamı + yeni dosya yeşil.
- [ ] **Step 4: İstemciyi yaz** — `transport/api.ts`'e:

```ts
// v1.1 G1 — rota öğrenci sayımları: rotayaAtanmisCocuklar(children,...).length
// İSTEMCİ hesabı teacher'da EKSİK kümeydi (children_select kendi-sınıf RLS'i);
// sayım artık org-tüm DEFINER RPC'sinden gelir (PII yok, yalnız sayı).
export async function fetchRouteChildCounts(orgId: string): Promise<Map<string, number>> {
  const { data, error } = await supabase.rpc('get_org_route_child_counts', { p_org: orgId });
  if (error) throw new Error(error.message);
  return new Map(
    (data as { route_id: string; cocuk_sayisi: number }[]).map((row) => [row.route_id, row.cocuk_sayisi]),
  );
}
```

`transportKeys`'e `counts: (orgId: string) => ['org', orgId, 'transport', 'counts'] as const` ekle. `/transport` ekranında rota-başına sayı ve `kapasiteDoluMu` çağrısının `assignedCount` girdisi bu Map'ten beslenir (`counts.get(route.id) ?? 0`); atanmış-öğrenci İSİM listesi mevcut `rotayaAtanmisCocuklar` ile kalır (görünürlük RLS'e tabidir, sayım değil — kod yorumunda belirt). Sorgu kablosu `staffKeys+leaveKeys` ikilisindeki "iki sorgu, tek ekran" kalıbıyla eklenir.
- [ ] **Step 5: Vitest** — `transport-api.test.ts`'e: `fetchRouteChildCounts` Map dönüşümü (rpc mock) + hata fırlatma; sayım tüketiminde `counts.get`-fallback-0 davranışını kilitleyen bileşen/birim assert'i. Koş: `npx vitest run tests/features/transport-api.test.ts` → PASS.
- [ ] **Step 6: Commit** — `feat(servis): rota öğrenci sayımı org-tüm dar RPC'ye taşındı — teacher sayım asimetrisi kapandı`

### Task 2: `tahsilat_orani` 0-100 migrasyonu

**Files:**
- Create: `supabase/migrations/20260807110000_oran_format.sql`
- Modify: `supabase/tests/database/40_expenses.sql` (assert 54 + plan sayısı)
- Modify: `apps/web/src/features/finance/api.ts` (tahsilatYuzdesi KALKAR, tip yorumu), `apps/web/src/features/finance/components/finans-istatistik.tsx:45`
- Test: `apps/web/tests/features/finance-api.test.ts`, `apps/web/tests/routes/finance-analytics.test.tsx`

**Interfaces:**
- Produces: `get_finance_summary(...).tahsilat_orani` artık **0-100 numeric(5,2)**.
- Consumes: `20260806180000_gider_sema.sql:431-447` mevcut hesap bloğu.

- [ ] **Step 1: Migration** — `20260806180000_gider_sema.sql`'deki `get_finance_summary` gövdesini AYNEN yeni dosyaya kopyala (create or replace + kendi grant bloğu dahil), YALNIZ şu iki değişikliği yap: `v_tahsilat_orani numeric(6,4)` bildirimi → `numeric(5,2)`; hesap dalı →

```sql
if v_due_toplam > 0 then
  -- v1.1 G2 — ORAN KURALI (teknik-mimari §19): RPC oran alanları 0-100
  -- YÜZDE PUANIDIR (attendance_rate emsali). 0-1 kesir dönemi kapandı.
  v_tahsilat_orani := round(v_collected_toplam * 100.0 / v_due_toplam, 2);
else
  v_tahsilat_orani := 0;
end if;
```

- [ ] **Step 2: pgTAP** — `40_expenses.sql` assert-54: beklenen `0.8333` → `83.33`; ARDINA yeni assert: owner-b40 ile (`dddddd40-...0001`) `get_finance_summary('...101012','2025-01-01','2025-02-28')->>'tahsilat_orani'` = `0` (org B'nin aralıkta faturası yok — payda-0 dalı). `select plan(58)` → `select plan(59)`.
- [ ] **Step 3: Koş** — `npx supabase test db` → yeşil.
- [ ] **Step 4: İstemci** — `finance/api.ts`: `tahsilatYuzdesi` fonksiyonunu ve yorumunu SİL; `FinanceSummary.tahsilat_orani` alan yorumunu "0-100 yüzde puanı (RPC ORAN KURALI)" yap. `finans-istatistik.tsx:45`: `value={`%${tahsilatYuzdesi(summary.tahsilat_orani)}`}` → `value={`%${Math.round(summary.tahsilat_orani)}`}`.
- [ ] **Step 5: Vitest** — `finance-api.test.ts` tahsilatYuzdesi testlerini SİL; `finance-analytics.test.tsx` fixture `tahsilat_orani: 0.8` → `80` (`%80` assert'i DEĞİŞMEZ — görüntü aynı kaldığının kanıtı). Koş: iki dosya + `npx vitest run` tam süit → PASS.
- [ ] **Step 6: Commit** — `fix(finans): tahsilat_orani 0-100 yüzde puanına migre edildi — oran kuralı tekleşti`

### Task 3: `save_attendance` + `save_daily_reports` açık rol kapısı

**Files:**
- Create: `supabase/migrations/20260807120000_yoklama_rapor_rol_kapisi.sql`
- Modify: `supabase/tests/database/10_attendance.sql`, `supabase/tests/database/11_daily_reports.sql`

**Interfaces:**
- Consumes: `20260730200000_attendance.sql` ve `20260731100000_daily_reports.sql` fonksiyon gövdeleri (kaynak, AYNEN kopyalanır).
- Produces: dış davranış DEĞİŞMEZ (aynı `yetkisiz` literal'i) — yalnız savunma katmanı eklenir.

- [ ] **Step 1: Migration** — iki fonksiyonun TAM gövdesini kaynak dosyalardan yeni dosyaya kopyala (create or replace; INVOKER + `set search_path` + mevcut grant düzeni AYNEN). Her ikisinde: `declare` bölümüne `v_role text;` ekle; classes-exists guard'ının HEMEN ÖNCESİNE şu bloğu koy (v_org/v_class çıkarımından sonra):

```sql
  -- v1.1 G3 — açık rol kapısı (derinlemesine savunma, D2-14b takip görevi):
  -- RLS görünürlük kontrolü AŞAĞIDA AYNEN durur; bu kapı rol-dışı çağıranı
  -- (parent/suspended) RLS'ten ÖNCE aynı 'yetkisiz' literal'ine düşürür.
  v_role := coalesce(public.current_role(v_org), '');
  if v_role not in ('owner', 'admin', 'teacher') then
    raise exception 'yetkisiz';
  end if;
```

- [ ] **Step 2: pgTAP** — iki test dosyasını da genişlet (dosyaların MEVCUT fikstür kimlikleriyle; eksik olan personayı — ör. suspended üye — aynı fikstür kalıbıyla ekle): (1) parent çağırır → `throws_ok ... 'yetkisiz'`; (2) `organization_members` satırı suspended durumda olan üye çağırır → `yetkisiz` (coalesce fail-closed kanıtı; durum kolonu adını tablodan doğrula); (3) teacher kendi-sınıf → `lives_ok`; (4) teacher yabancı-sınıf → `yetkisiz`. Var olan assert bu vakayı zaten kapsıyorsa TEKRARLAMA — yalnız eksikleri ekle, `plan(N)` sayılarını güncelle.
- [ ] **Step 3: Koş** — `npx supabase test db` → yeşil.
- [ ] **Step 4: Commit** — `fix(yoklama): save_attendance/save_daily_reports açık current_role kapısı — RLS-devri tek katman olmaktan çıktı`

### Task 4: `create_absence_notice` İstanbul-TZ

**Files:**
- Create: `supabase/migrations/20260807130000_mazeret_tz.sql`
- Test: mevcut `supabase/tests/database/35_absence_notices.sql` (değişiklik beklenmez — koşum kanıtı)

- [ ] **Step 1: Migration** — `20260806110000_mazeret_sema.sql`'deki `create_absence_notice` gövdesini AYNEN kopyala; TEK değişiklik satır-184 kontrolü:

```sql
  -- v1.1 G4 — İstanbul gün-sınırı (D3-G19 takip): current_date UTC'dir,
  -- TR 00:00-03:00 penceresinde bir gün geride kalır. Yerleşik kalıp
  -- (payments_overdue/consents/kura emsalleri) AYNEN:
  if p_from < (now() at time zone 'Europe/Istanbul')::date - 30 then
    raise exception 'gecersiz_girdi';
  end if;
```

Grant bloğu ve diğer her satır kaynakla birebir.
- [ ] **Step 2: Koş** — `npx supabase test db` → 35_absence_notices dahil tamamı yeşil (30-gün davranışı deterministik fikstürlerle zaten kilitli; gün-sınırı penceresi test edilemez — sözleşme yorumla taşınır).
- [ ] **Step 3: Commit** — `fix(mazeret): create_absence_notice tarih sınırı İstanbul gününe bağlandı`

### Task 5: Magic-byte doğrulaması (iki EF)

**Files:**
- Modify: `supabase/functions/manage-media/index.ts` (finalize, satır ~401-410 nesne-varlık bloğu sonrası)
- Modify: `supabase/functions/manage-child-documents/index.ts` (finalize, boyut kontrolü bloğu sonrası ~356-365)

**Interfaces:**
- Produces: uyuşmayan içerik → nesne silinir + `gecersiz_girdi` (mevcut hata sözlüğü).

- [ ] **Step 1: Yardımcıyı iki EF'e de ekle** (EF'ler bağımsız — kopya, dosya-içi yorumla; `_shared` klasörü varsa oraya tek kopya):

```ts
// v1.1 G5 — magic-byte imza kontrolü: content_type/uzantı beyanı yeterli
// değildir; ilk 32 bayt gerçek imzayla doğrulanır (D3 final takip görevi).
function asciiAt(b: Uint8Array, start: number, end: number): string {
  return String.fromCharCode(...b.slice(start, end));
}
const MAGIC_IMZALAR: Record<string, (b: Uint8Array) => boolean> = {
  'image/jpeg': (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  'image/png': (b) =>
    b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 &&
    b[4] === 0x0d && b[5] === 0x0a && b[6] === 0x1a && b[7] === 0x0a,
  'image/webp': (b) => asciiAt(b, 0, 4) === 'RIFF' && asciiAt(b, 8, 12) === 'WEBP',
  'video/mp4': (b) => asciiAt(b, 4, 8) === 'ftyp',
  'video/webm': (b) => b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3,
  'application/pdf': (b) => asciiAt(b, 0, 5) === '%PDF-',
};
async function magicByteGecerli(
  serviceClient: SupabaseClient, bucket: string, objectPath: string, contentType: string,
): Promise<boolean> {
  const kontrol = MAGIC_IMZALAR[contentType];
  if (!kontrol) return false; // beyaz-liste dışı → fail-closed
  const { data: signed, error } = await serviceClient.storage.from(bucket).createSignedUrl(objectPath, 60);
  if (error || !signed?.signedUrl) return false;
  const resp = await fetch(signed.signedUrl, { headers: { Range: 'bytes=0-31' } });
  if (!resp.ok) return false;
  const bytes = new Uint8Array(await resp.arrayBuffer());
  return bytes.length >= 8 && kontrol(bytes);
}
```

- [ ] **Step 2: finalize'lara kabloyu tak** — her iki EF'te nesne-varlık (list+search) doğrulamasının HEMEN ARDINA: content_type'ı EF'in KENDİ türetimiyle al (media: `EXT_TO_KIND` uzantı eşlemesinin MIME karşılığı; child-documents: path uzantısı → `CONTENT_TYPE_TO_EXT` ters eşlemesi) ve:

```ts
if (!(await magicByteGecerli(serviceClient, BUCKET, objectPath, contentType))) {
  await serviceClient.storage.from(BUCKET).remove([objectPath]);
  return err('gecersiz_girdi');
}
```

(child-documents'taki boyut-aşımı telafi kalıbı BİREBİR — remove + err.)
- [ ] **Step 3: Canlı duman** — yerel stack'te her iki EF için: (a) `.pdf` uzantılı/`application/pdf` beyanlı ama içeriği düz metin olan dosya → finalize `gecersiz_girdi` + storage'da nesne YOK (list ile kanıtla); (b) gerçek küçük PNG/PDF → kabul, satır oluşur. Komut+çıktı rapora.
- [ ] **Step 4: Commit** — `fix(ef): manage-media + manage-child-documents finalize'a magic-byte imza kapısı`

### Task 6: `manage-media` DB-çifti atomikleştirme

**Files:**
- Create: `supabase/migrations/20260807140000_media_db_cifti.sql`
- Modify: `supabase/functions/manage-media/index.ts` (finalize ~410-435, delete ~512-526)
- Modify: `supabase/tests/database/28_media_items.sql` (genişlet)

**Interfaces:**
- Produces: `finalize_media_row(...) returns uuid` ve `delete_media_row(p_org uuid, p_id uuid, ...) returns text` (storage_path döner) — İKİSİ DE yalnız `service_role`.

- [ ] **Step 1: Migration** — iki DEFINER RPC. Parametre listeleri EF'in BUGÜN yazdığı kolon kümesiyle birebir (media_items insert alanları: `index.ts:410-425`; audit insert alanları: `:427-435` ve `:518-526` — action anahtarları ve diff şekli AYNEN taşınır, `@shared` audit-actions kataloğuna YENİ anahtar GİRMEZ). Gövde: `finalize_media_row` = media_items insert + audit_log insert (tek fonksiyon = tek transaction, yarım yazım İMKÂNSIZ); `delete_media_row` = satırı `for update` kilitle (yoksa `gecersiz_girdi`), delete + audit insert, `storage_path` döndür. Grant bloğu:

Grant bloğu (parantez içine Step-1'de yazdığın TAM parametre-tip listesi girer — Postgres fonksiyonu tip imzasıyla adresler):

```sql
revoke execute on function public.finalize_media_row(uuid, uuid, text, text, text, text, uuid, boolean, uuid, jsonb) from public;
revoke execute on function public.finalize_media_row(uuid, uuid, text, text, text, text, uuid, boolean, uuid, jsonb) from authenticated;
grant execute on function public.finalize_media_row(uuid, uuid, text, text, text, text, uuid, boolean, uuid, jsonb) to service_role;
-- delete_media_row için AYNI üçlü blok (kendi imzasıyla). EF insert'inin
-- gerçek kolon kümesi yukarıdaki örnek imzadan FARKLI çıkarsa imzayı ona
-- göre yaz — bağlayıcı olan üçlü revoke/revoke/grant düzenidir.
```

- [ ] **Step 2: EF finalize** — iki ayrı insert yerine `serviceClient.rpc('finalize_media_row', {...})`; RPC hatasında storage nesnesini telafi-sil (`remove([storage_path])`) ve mevcut hata dönüş kalıbıyla dön.
- [ ] **Step 3: EF delete** — YENİ SIRA: satır okuma (mevcut) → `serviceClient.rpc('delete_media_row', ...)` (atomik) → dönen `storage_path` ile `storage.remove` BEST-EFFORT en sonda (hata `console.error` + başarı yanıtı — yetim nesne kabul, kırık UI satırı imkânsız; karar yorumu dosyaya).
- [ ] **Step 4: pgTAP** — `28_media_items.sql` genişlet (dosyanın mevcut fikstürüyle): (1) `set local role service_role` + `lives_ok` finalize_media_row → media_items VE audit_log sayaçları +1; (2) delete_media_row → satır silindi + audit +1 + dönüş = storage_path; (3) `set local role authenticated` + `throws_ok` 42501 (grant kanıtı, her iki RPC); (4) delete_media_row var-olmayan id → `gecersiz_girdi`. `plan(N)` güncelle.
- [ ] **Step 5: Canlı duman** — upload→finalize→delete tam akış; finalize sonrası audit satırının varlığı psql ile kanıtlanır. `npx supabase test db` yeşil.
- [ ] **Step 6: Commit** — `fix(medya): finalize/delete DB-çifti service_role-only DEFINER RPC'lerle atomikleşti`

### Task 7: Küçük pgTAP sertleştirmeleri (expenses + servis simetrik okuma)

**Files:**
- Modify: `supabase/tests/database/40_expenses.sql` (+1 assert)
- Create: `supabase/migrations/20260807150000_servis_simetrik_okuma.sql`

- [ ] **Step 1: expenses assert'i** — save_expense testleri bölümüne: owner-a40 ile `save_expense`'i `p_expense = '40601000-0000-0000-0000-000000000005'` (BAŞTAN SİLİK exp_s5) hedefiyle çağır → `throws_ok ... 'gecersiz_girdi'` (bilinçli davranış kilidi — delete_expense'in `gecersiz_durum` ayrımından FARKI yorumda). `plan(59)` → `plan(60)`.
- [ ] **Step 2: Servis migration** — `save_service_route` gövdesini `20260806160000_servis_sema.sql`'den AYNEN kopyala; YALNIZ ikinci okumaları değiştir: `v_capacity := (p_data->>'capacity')::integer;` → `v_capacity := (v_capacity_raw)::text::integer;` ve `active` için aynı dönüşüm (`(v_active_raw)::text::boolean`) — `p_data`'dan İKİNCİ kez okuma kalkar (D4-G7 tek-ok asimetri notu; davranış birebir, jsonb number/boolean `::text` tırnaksız döker).
- [ ] **Step 3: Koş** — `npx supabase test db` → 39_service_routes'un mevcut 55 assert'i dahil tamamı yeşil.
- [ ] **Step 4: Commit** — `test(db): expenses silik-güncelleme kilidi + save_service_route simetrik jsonb okuması`

### Task 8: Medya moderasyon butonu (owner/admin)

**Files:**
- Modify: `apps/web/src/features/teacher-portal/components/galeri-sekmesi.tsx:102-155, 180-247`
- Test: galeri testlerinin bulunduğu mevcut dosya (`grep -r "GaleriSekmesi" apps/web/tests` ile bul; yoksa `apps/web/tests/features/galeri-sekmesi.test.tsx` oluştur)

- [ ] **Step 1: Başarısız testi yaz** — rol-matrisi: (a) teacher + başkasının medyası → sil butonu YOK; (b) owner + başkasının medyası → sil butonu VAR; (c) teacher + kendi medyası → VAR. Mock: mevcut galeri test kalıbı (useMedyaListesi/`sil` mock'ları) + org rolü.
- [ ] **Step 2: FAIL doğrula** — `npx vitest run <dosya>` → (b) kırmızı.
- [ ] **Step 3: Uygula** — `GaleriIcerik`'te rolü app-genel org context'inden al (`useOrganization()` — `routes/staff/index.tsx:46-50` kalıbı; teacher-portal'da mevcut kullanımını görevde doğrula):

```tsx
const rolOwnerAdmin = organization?.role === 'owner' || organization?.role === 'admin';
```

`GaleriKarti`'ye `silinebilir={item.uploadedBy === currentUserId || rolOwnerAdmin}` geçir; karttaki `kendiYuklemesiMi` prop'unu `silinebilir` olarak yeniden adlandır (buton bloğu koşulu). Kod yorumu: "EF delete zaten `isOwnerOrAdmin || isUploader` (manage-media:507-510) — UI, EF sözleşmesine hizalandı (D2-G8 moderasyon takip görevi)".
- [ ] **Step 4: PASS + tam süit** — hedefli dosya + `npx vitest run` yeşil.
- [ ] **Step 5: Commit** — `feat(medya): owner/admin tüm medyayı silebilir — moderasyon butonu EF sözleşmesine hizalandı`

### Task 9: İletişim-logu tür filtresi

**Files:**
- Modify: `apps/web/src/features/communication/api.ts` (fetchCommunicationLogs + communicationKeys)
- Modify: `apps/web/src/routes/reminders/manual.tsx:54-55`, `apps/web/src/features/reminders/components/gecmis-tablosu.tsx:29-31`
- Test: `apps/web/tests/routes/reminders-manual.test.tsx` (+ communication api testi varsa güncelle)

**Interfaces:**
- Produces: `fetchCommunicationLogs(orgId: string, limit = 50, logType?: CommunicationLogType)`; `communicationKeys.list(orgId, logType?)`.

- [ ] **Step 1: api** —

```ts
export const communicationKeys = {
  list: (orgId: string, logType?: CommunicationLogType) =>
    ['org', orgId, 'communication-logs', 'list', logType ?? 'tumu'] as const,
};

export async function fetchCommunicationLogs(
  orgId: string,
  limit = 50,
  logType?: CommunicationLogType,
): Promise<CommunicationLogRow[]> {
  // v1.1 G9 — tür-bazlı pencereleme (D4-G13 takip): limit TÜR-İÇİ uygulanır;
  // parametresiz çağrı eski davranışla birebir (geriye-uyumlu).
  let sorgu = supabase.from('communication_logs').select(COMMUNICATION_LOG_SELECT).eq('organization_id', orgId);
  if (logType) sorgu = sorgu.eq('log_type', logType);
  const { data, error } = await sorgu.order('created_at', { ascending: false }).limit(limit);
  if (error) throw new Error(error.message);
  return (data as CommunicationLogQueryRow[]).map(toCommunicationLogRow);
}
```

- [ ] **Step 2: Tüketiciler** — `manual.tsx`: `communicationKeys.list(orgId ?? 'yok', 'hatirlatma')` + `fetchCommunicationLogs(orgId as string, 50, 'hatirlatma')`. `gecmis-tablosu.tsx`: `const rows = logs;` (istemci filtresi satır-31 KALKAR; başlık yorumu "filtre artık sunucuda" olarak güncellenir — 'yalnız hatirlatma render eder' sözleşmesi artık ÇAĞIRANIN sorgu filtresi).
- [ ] **Step 3: Testler** — `reminders-manual.test.tsx:400` civarındaki tür-dışlama testi: mock artık `fetchCommunicationLogs`'un `'hatirlatma'` PARAMETRESİYLE çağrıldığını assert eder (wire-assert) + tebligat/resmi_yazi satırlarının mock dönüşünde HİÇ olmaması senaryosu güncellenir. Parametresiz çağrının filtre eklemediğini kilitleyen api birim testi ekle (supabase mock zincirinde `.eq('log_type', ...)` ÇAĞRILMADI assert'i). Koş → PASS.
- [ ] **Step 4: Commit** — `fix(iletisim): communication_logs tür-bazlı sunucu filtresi — 50'lik pencere tür-içi oldu`

### Task 10: `BugunIzinliKarti` dürüst hata metni

**Files:**
- Modify: `apps/web/src/features/staff-members/components/bugun-izinli-karti.tsx`, `apps/web/src/features/staff-members/messages.ts:117-120`, `apps/web/src/routes/staff/index.tsx:116`
- Test: `apps/web/tests/routes/staff.test.tsx`

- [ ] **Step 1: Başarısız test** — `staff.test.tsx`'e (mevcut mock düzeniyle): `mockedFetchStaffLeaves.mockRejectedValue(new Error('ag'))` (KALICI — retry:1 dersi) + uzun timeout; assert: `'İzin bilgisi yüklenemedi.'` görünür VE `'Bugün izinli personel yok.'` YOK. FAIL doğrula.
- [ ] **Step 2: Uygula** — `messages.ts` `izinliKarti`'ye `hata: 'İzin bilgisi yüklenemedi.'`; kart:

```tsx
export interface BugunIzinliKartiProps {
  leaves?: TodayLeaveEntry[];
  /** leaveQuery.isError — hata boş-durumdan ayrışır (D4-G5 yanlış-pozitif notu). */
  hata?: boolean;
}
```

render sırası: `hata` → hata metni paragrafı (boş-durumla aynı stil); değilse mevcut `leaves.length === 0` dalı. `staff/index.tsx:116`: `<BugunIzinliKarti leaves={todayLeaves} hata={leaveQuery.isError} />` (satır 41-44'teki "sessizce boş" yorumunu yeni davranışa göre güncelle — sorgu yine dört-durum kapısının DIŞINDA, yalnız kart metni dürüstleşti).
- [ ] **Step 3: PASS + tam süit** — hedefli + `npx vitest run` yeşil.
- [ ] **Step 4: Commit** — `fix(personel): Bugün İzinli kartı sorgu hatasında dürüst metin gösterir`

### Task 11: Sağlık listesi tek-RPC (`get_org_health_roster`)

**Files:**
- Create: `supabase/migrations/20260807160000_saglik_roster_rpc.sql`
- Modify: `apps/web/src/features/health/api.ts:145-277`
- Modify: `supabase/tests/database/31_child_health_profiles.sql:314-373`
- Test: sağlık api vitest dosyası (`apps/web/tests/features/health-api.test.ts`)

**Interfaces:**
- Produces: `get_org_health_roster(p_org uuid) returns table (child_id uuid, first_name text, last_name text, class_id uuid, class_name text, class_color text, class_shift text, blood_type ..., allergies ..., allergy_notes ..., illnesses ..., diet_notes ..., medication_notes ..., emergency_notes ..., special_condition ..., riza_var boolean)` — profil kolon tipleri `20260805160000_saglik_sema.sql`'deki tablo tanımıyla BİREBİR.
- Consumes: `get_org_health_consent_status` gövdesi (`20260805180000_saglik_liste_rpc.sql`) — rol kapısı + rıza EXISTS ifadesi HARF-HARF taşınır.

- [ ] **Step 1: Migration** — kapı `20260805180000` ile aynı (`v_role` owner/admin/teacher, değilse `yetkisiz`); sorgu:

```sql
  return query
  select c.id, c.first_name, c.last_name, c.class_id,
         cl.name, cl.color, cl.shift,
         p.blood_type, p.allergies, p.allergy_notes, p.illnesses, p.diet_notes,
         p.medication_notes, p.emergency_notes, p.special_condition,
         exists (
           select 1 from consents co
           where co.organization_id = p_org
             and co.subject_type = 'child'
             and co.subject_id = c.id
             and co.consent_type = 'health_data'
             and co.granted
             and co.revoked_at is null
         )
  from children c
  left join classes cl on cl.id = c.class_id and cl.deleted_at is null
  left join child_health_profiles p on p.child_id = c.id
  where c.organization_id = p_org
    and c.deleted_at is null
    and c.status in ('active', 'on_leave')
    and (v_role in ('owner', 'admin') or c.id in (select public.current_teacher_child_ids()))
  order by c.first_name, c.last_name;
```

Grant bloğu authenticated+service_role. AYNI dosyada: `grep -r get_org_health_consent_status apps/web/src supabase/functions` → tek tüketici `health/api.ts` ise `drop function public.get_org_health_consent_status(uuid);` ekle (prod'a hiç çıkmadı — temiz yüzey; başka tüketici ÇIKARSA drop'u YAPMA ve raporda belge).
- [ ] **Step 2: pgTAP** — `31_child_health_profiles.sql:314-373` bloğunu roster eşdeğerleriyle DEĞİŞTİR (aynı fikstür: A31 child1 rızalı+sınıflı/child2 rıza-geri-çekilmiş, B31 child3): owner A31 → 2 satır + child1 `riza_var=true`/child2 `false` + child1'in `blood_type`/`class_name` alan-düzeyi assert'i; teacher → yalnız child1; owner B31 → yalnız child3; veli → `yetkisiz`; çapraz-kiracı → `yetkisiz`; `status in ('active','on_leave')` daraltması için mevcut fikstürde uygun statü yoksa 1 mezun-statülü çocuk ekle → listede YOK. `plan(N)` güncelle. Koş → yeşil.
- [ ] **Step 3: İstemci** — `fetchHealthProfiles` tek `supabase.rpc('get_org_health_roster', { p_org: orgId })` çağrısına iner; satır → `HealthProfileListRow` eşlemesi (`toColorIndex(class_color)` dahil); `HEALTH_LIST_*` SELECT sabitleri, üç QueryRow arayüzü ve Map birleşimi SİLİNİR; başlık yorumu yeni mimariyi anlatır (üç istek → tek DEFINER RPC, D3-G4 takip). `HealthProfileListRow` arayüzü ve `hasHealthIssue` DEĞİŞMEZ (tüketiciler etkilenmez).
- [ ] **Step 4: Vitest** — `health-api.test.ts`'te fetchHealthProfiles testleri yeni rpc mock'una geçer (tam-nesne eşleme assert'leri korunur); `npx vitest run` tam süit yeşil.
- [ ] **Step 5: Commit** — `refactor(saglik): /health listesi tek get_org_health_roster RPC'sine indi (3 istek → 1)`

### Task 12: accent-amber + koyu-tema override + kontrast kapısı

**Files:**
- Modify: `apps/web/src/styles/app.css:58, 170-193`
- Modify (rename, `accent-gold`→`accent-amber`): `apps/web/src/routes/children/detail.tsx:843` · `apps/web/src/features/health/components/saglik-tablosu.tsx:268` · `apps/web/src/features/health/components/saglik-istatistik.tsx:105` · `apps/web/src/features/calendar/messages.ts:103,117` · `apps/web/src/features/documents/components/evrak-matrisi.tsx:267` · `apps/web/src/features/finance/messages.ts:22` · `apps/web/src/features/reminders/messages.ts:52` · `apps/web/src/features/official-letter/components/belge-govde.tsx:267` · `apps/web/src/routes/dev/showcase/tokens-section.tsx:95-96`
- Modify: `apps/web/tests/tokens.test.ts` (token adı listesi)
- Create: `apps/web/tests/kontrast.test.ts`

- [ ] **Step 1: Kontrast testini ÖNCE yaz** (koyu blokta accent yokken FAIL etmeli):

```ts
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

// v1.1 G12 — depodaki İLK gerçek WCAG kontrast kapısı: tokens.test.ts yalnız
// hex-string varlığını doğrular; bu dosya ORANI hesaplar (≥ 4.5:1 = AA).
const css = readFileSync(path.resolve(__dirname, '../src/styles/app.css'), 'utf-8');

const temaBlogu = css.slice(css.indexOf('@theme'), css.indexOf('.dark {'));
const koyuBlok = css.slice(css.indexOf('.dark {'));
const AILELER = ['purple', 'orange', 'pink', 'sky', 'amber'] as const;

function tokenHex(blok: string, ad: string): string {
  const m = new RegExp(`--color-${ad}:\\s*(#[0-9a-fA-F]{6})`).exec(blok);
  if (!m) throw new Error(`token bulunamadı: ${ad}`);
  return m[1];
}
function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function kontrastOrani(a: string, b: string): number {
  const [l1, l2] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (l1 + 0.05) / (l2 + 0.05);
}

describe('accent kontrast kapısı (WCAG AA ≥ 4.5:1)', () => {
  it.each(AILELER)('açık tema: accent-%s metin/zemin', (aile) => {
    expect(
      kontrastOrani(tokenHex(temaBlogu, `accent-${aile}`), tokenHex(temaBlogu, `accent-${aile}-bg`)),
    ).toBeGreaterThanOrEqual(4.5);
  });
  it.each(AILELER)('koyu tema: accent-%s override VAR ve ≥ 4.5:1', (aile) => {
    expect(
      kontrastOrani(tokenHex(koyuBlok, `accent-${aile}`), tokenHex(koyuBlok, `accent-${aile}-bg`)),
    ).toBeGreaterThanOrEqual(4.5);
  });
});
```

- [ ] **Step 2: FAIL doğrula** — `npx vitest run tests/kontrast.test.ts` → koyu-tema 5 test kırmızı ("token bulunamadı").
- [ ] **Step 3: app.css** — @theme satır-58: `--color-accent-gold` → `--color-accent-amber` (+bg; yorumdaki "gold→resmi_tatil" → "amber→resmi_tatil"). `.dark` bloğuna (satır-192 sonrası):

```css
  /* v1.1 G12 — kategori (accent) koyu çiftleri: metin Tailwind-300 / zemin
     Tailwind-950 tonu; ampirik kapı apps/web/tests/kontrast.test.ts (AA). */
  --color-accent-purple: #d8b4fe;  --color-accent-purple-bg: #3b0764;
  --color-accent-orange: #fdba74;  --color-accent-orange-bg: #431407;
  --color-accent-pink: #f9a8d4;    --color-accent-pink-bg: #500724;
  --color-accent-sky: #7dd3fc;     --color-accent-sky-bg: #082f49;
  --color-accent-amber: #fcd34d;   --color-accent-amber-bg: #451a03;
```

- [ ] **Step 4: Rename süpürmesi** — listedeki 10 dosyada `accent-gold` → `accent-amber` (sınıf adları `bg-accent-amber-bg text-accent-amber`); `tokens.test.ts` colorTokenNames listesinde aynı rename. `grep -rn "accent-gold" apps/web` → SIFIR eşleşme kanıtı.
- [ ] **Step 5: PASS + kapılar** — `npx vitest run` tam süit (kontrast 10/10 dahil) + `npm run build` (bundle değişmez — yalnız CSS) yeşil.
- [ ] **Step 6: Commit** — `feat(tema): accent-amber adı + 5 accent ailesine koyu-tema override — WCAG kontrast kapısıyla`

### Task 13: e2e warm-up + Realtime ready-işareti

**Files:**
- Create: `apps/web/e2e/global-setup.ts`
- Modify: `apps/web/e2e/playwright.config.ts:54` (globalSetup anahtarı)
- Modify: `apps/web/src/features/messages/use-messages-realtime.ts` (+ hook tüketicilerinde data-attribute — `grep -rn "useMessagesRealtime" apps/web/src` ile bul)
- Modify: `apps/web/e2e/iletisim.spec.ts:126-137`
- Test: `apps/web/tests/features/messages.test.ts` (hook dönüş tipi)

- [ ] **Step 1: global-setup.ts** — config'teki `loadDotEnv` ile aynı biçimde `../.env`'den `VITE_SUPABASE_URL`/`VITE_SUPABASE_ANON_KEY` oku (kurulum.ts'in kullandığı env adlarını DOĞRULA ve aynısını kullan); yığını uyandır:

```ts
// v1.1 G13 — soğuk-başlangıç ısınması (D3-G19 takip): Docker/edge-runtime
// konteynerlerini test koşumundan ÖNCE uyandırır; hata koşumu DÜŞÜRMEZ
// (gerçek testler zaten yüzeye çıkarır), yalnız uyarı loglar.
export default async function globalSetup(): Promise<void> {
  const hedefler: Array<[string, RequestInit]> = [
    [`${url}/rest/v1/organizations?select=id&limit=1`, { headers: anonBaslik }],
    [`${url}/functions/v1/create-organization`, { method: 'OPTIONS', headers: anonBaslik }],
    [`${url}/storage/v1/bucket`, { headers: anonBaslik }],
  ];
  for (const [hedef, secenek] of hedefler) {
    try {
      await fetch(hedef, secenek);
    } catch (hata) {
      console.warn(`[warm-up] ${hedef} uyandırılamadı:`, hata);
    }
  }
}
```

Config'e: `globalSetup: './global-setup.ts',` (`testDir: '.'` satırının yanına, gerekçe yorumuyla).
- [ ] **Step 2: Hook ready-durumu** — `useMessagesRealtime` boolean döner:

```ts
const [hazir, setHazir] = useState(false);
...
.subscribe((durum) => {
  // v1.1 G13 — abonelik kurulmadan gönderilen mesaj karşı tarafta olay
  // üretmez (Realtime flake kök nedeni); tüketici bu bayrağı DOM'a
  // data-realtime işareti olarak yazar, e2e göndermeden önce bekler.
  if (durum === 'SUBSCRIBED') setHazir(true);
});
return () => { setHazir(false); void supabase.removeChannel(kanal); };
...
return hazir;
```

Tüketicilerde (teacher mesaj merkezi + veli mesajlar-karti): kök sarmalayıcıya `data-realtime={realtimeHazir ? 'ready' : 'baglaniyor'}`.
- [ ] **Step 3: Spec sertleştirmesi** — `iletisim.spec.ts` Senaryo A başında, İLK `fill`'den ÖNCE:

```ts
await expect(parentMesajKarti).toHaveAttribute('data-realtime', 'ready', { timeout: 20_000 });
// teacher tarafının kök sarmalayıcısı için de aynı bekleme (gerçek
// test-id/locator'ı tüketici kablosundaki elemandan al).
```

Mevcut 20s `toBeVisible` assert'leri DEĞİŞMEZ.
- [ ] **Step 4: Vitest + e2e** — `messages.test.ts` hook testleri yeni dönüş tipine uyarlanır + `SUBSCRIBED` callback'iyle `true`'ya geçiş testi eklenir. `npx vitest run` yeşil; `apps/web` içinde `npm run build` + `npm run test:e2e` → **7/7** (warm-up loglarıyla).
- [ ] **Step 5: Commit** — `test(e2e): global-setup ısınması + Realtime ready-işaretiyle iletişim senaryosu kök-nedenden sertleşti`

### Task 14: Veri-paketi yardımcı testleri

**Files:**
- Create: `apps/web/tests/features/parent-portal-api.test.ts`
- Kaynak (salt-okunur): `apps/web/src/features/parent-portal/api.ts:658-760`

- [ ] **Step 1: Testleri yaz** — mevcut "gerçek api" kalıbıyla (`health-api.test.ts` emsali: `vi.mock('../../src/lib/supabase')` + zincir-kaydedici mock): (1) `fetchVeliKarneListesi(orgId, childId)` — sorguladığı tablo/select/filtreler/sıralama api.ts'teki GERÇEK şekliyle kilitlenir (dosyayı oku, mevcut zinciri assert et); (2) `fetchVeliYoklamaListesi` aynı disiplin; (3) `veriPaketiIndir` BİRLEŞİM testi: supabase katmanı mock'lu, gerçek yardımcılar koşar; `URL.createObjectURL` + anchor-click mock'larıyla üretilen Blob yakalanır, `await blob.text()` içeriğinde dört bölümün (karne/yoklama/fatura/rıza — api.ts'teki gerçek paket biçimine göre) varlığı ve seçili çocuğun adının/id'sinin geçtiği assert edilir; (4) yardımcılardan biri reddederse `veriPaketiIndir` hatayı FIRLATIR (kısmi paket İNDİRİLMEZ — `createObjectURL` çağrılmadı assert'i).
- [ ] **Step 2: Koş** — `npx vitest run tests/features/parent-portal-api.test.ts` + tam süit → PASS.
- [ ] **Step 3: Commit** — `test(veli): veriPaketiIndir ve karne/yoklama yardımcılarına birim+birleşim kilitleri`

### Task 15: Kozmetik süpürme (8 madde)

**Files:**
- Modify: `apps/web/src/features/staff/messages.ts:11` · `apps/web/src/features/official-letter/components/resmi-yazi-modal.tsx:96-97,392` · `packages/shared/src/leave.ts:42-44` · `apps/web/src/features/parent-portal/components/gelisim-karti.tsx:86` · `apps/web/src/features/announcements/messages.ts:189` · `apps/web/src/components/layout/sidebar.tsx:150` · `apps/web/src/routes/dev/showcase/tokens-section.tsx:28,34,53,62` · `apps/web/index.html:11-17`

- [ ] **Step 1: Davranışsal üçlü (fix):** (a) `STAFF_METIN.baslik: 'Personel'` → `'Hesaplar & Davetler'` (önce `grep -rn "STAFF_METIN.baslik" apps/web` — tüm tüketiciler `/settings/members` ailesindeyse değiştir; başka yüzey çıkarsa yalnız members sayfası için yeni anahtar aç); (b) `resmi-yazi-modal.tsx:392` `{open && belgeGovdeProps ? (` → `{belgeGovdeProps ? (` ve `:96-97` `useEffect`'ten `if (!open) return;` + `open` bağımlılığı kalkar (üç çağıran da bileşeni yalnız açıkken mount eder — gerekçe yorumu; Dialog'un `open` prop'u KALIR); (c) `gelisim-karti.tsx`'e `useEffect(() => { setAcikId(null); }, [seciliCocukId]);` (kaynak davranışı — çocuk değişiminde açık akordeon sıfırlanır).
- [ ] **Step 2: Vitest etkisi** — `grep -rn "'Personel'" apps/web/tests` + resmî-yazı/gelişim testlerini koş; eski metni kilitleyen assert'leri yeni değere güncelle. `npx vitest run` yeşil. Commit: `fix(ui): members başlığı nav ile hizalandı + resmî-yazı open sadeleşmesi + gelişim akordeonu çocukla sıfırlanır`
- [ ] **Step 3: Kalan beşli (chore):** (d) `leave.ts:42-44` yorumu → "note ≤500. staffId BİLEREK opsiyonel — kisiOnerSchema/mazeretBildirSchema'da 'hangi kişi' alanı ŞEMADA HİÇ YOKTUR (form-context'i taşır); buradaki fark: /leave'de admin BAŞKASI ADINA seçim yapabildiğinden alan şemada `.optional()` olarak DURUR — o iki şemanın kalıbı değil, bilinçli bir genişletmedir."; (e) `announcements/messages.ts:189` `seciciEtiketi` satırı silinir (ölü anahtar — grep sıfır-kullanım kanıtı rapora); (f) `sidebar.tsx:150` `"mt-1 flex..."` → `"flex..."` (D0.5-G8 çift-boşluk hükmü); (g) `tokens-section.tsx` dört satırdaki `" (Dalga 0.5 G1)"` son-ekleri silinir; (h) `index.html` FOUC script satırı (yorumuyla) `</head>` öncesine taşınır — `<div id="root">` öncesi boş kalır.
- [ ] **Step 4: Kapılar** — `npx vitest run` tam süit + `npm run build` (FOUC/layout testleri dahil) yeşil. Commit: `chore: kozmetik süpürme — yorum/ölü-anahtar/çift-CSS/showcase-eki/FOUC-head`

### Task 16: Doc-sync + tam kapı

**Files:**
- Modify: `teknik-mimari.md` (§7 RPC envanteri · §9 tema · §19 karar günlüğü)
- Modify: `docs/superpowers/specs/2026-08-06-v1-1-sertlestirme-paketi-design.md` (kapanış dipnotu: uygulanan commit aralığı)

- [ ] **Step 1: Zorunlu-kalem tablosu** (D2 satır-atlama dersi — HER kalem işaretlenmeden görev bitmez):

| # | Kalem | Yer |
|---|---|---|
| 1 | ORAN KURALI: RPC oran alanları 0-100 yüzde puanı | §19 + §7 get_finance_summary |
| 2 | get_org_route_child_counts (yeni, PII'siz sayım) | §7 envanter + §19 |
| 3 | get_org_health_roster (yeni) + get_org_health_consent_status drop kararı | §7 + §19 |
| 4 | save_attendance/save_daily_reports açık rol kapısı | §19 |
| 5 | create_absence_notice İstanbul-TZ kalıbı | §19 |
| 6 | Magic-byte imza kapısı (iki EF) | §19 |
| 7 | finalize_media_row/delete_media_row — service_role-only DB-çifti | §7 + §19 |
| 8 | accent-amber adı + koyu accent override + kontrast testi | §9 + §19 |
| 9 | Realtime ready-işareti + e2e global-setup ısınması | §19 |
| 10 | Medya moderasyonu: UI, EF delete sözleşmesine hizalandı | §19 |

- [ ] **Step 2: Tam kapı koşumu** — kökten `npx supabase test db`; `apps/web` içinde `npx vitest run` + `npm run build` (bundle ≤260 raporla) + `npm run test:e2e` (7/7) + tsc/eslint/design-guard/headers. Sayılar rapora.
- [ ] **Step 3: Commit** — `docs(mimari): v1.1 sertleştirme paketi kararları §7/§9/§19'a işlendi`
