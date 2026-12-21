# Dalga 4 — Operasyon Uygulama Planı

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** İlkadım'ın operasyon ekranlarını (personel/izin/servis/gelir-gider/hatırlatma/
resmî yazı) klonlamak — 5 yeni tablo, 12 RPC, 2 AI aksiyonu, recharts'lı analitik,
5 ekran + resmî-yazı modalı. Aşama 16'nın SON dalgası.

**Architecture:** Spec: `docs/superpowers/specs/2026-08-06-dalga-4-operasyon-design.md`
(5 bağlayıcı kullanıcı kararı). Dikey dilimler: personel (şema→RPC→ekran) → izin →
servis (→veli kartı) → gider/analitik (+recharts) → iletişim-logu → AI → hatırlatma →
resmî yazı → e2e → doküman senkronu. Tüm yazma yolları SECURITY DEFINER RPC (ÜÇ KAPI);
communication_logs APPEND-ONLY.

**Tech Stack:** React 19 + Vite + Tailwind v4 token'ları · TanStack Query ·
**recharts (YENİ — yalnız lazy analytics chunk'ı)** · Supabase (Postgres/RLS/EF) ·
pgTAP · vitest · Playwright.

## Global Kısıtlar

- Görsel kaynak = **canlı yayın commit'i `4ff0a4c`** (`git show 4ff0a4c:src/...`);
  ham sınıf çevirileri (D1-D3 sözlüğü): `font-black`→`font-semibold` ·
  `text-[10px]`→`text-caption` · ham renk aileleri→`semantic-*`/`accent-*`/`natural-*` ·
  `bg-white`→`bg-natural-surface-raised` · `dark:` YASAK · recharts sabit hex'leri
  (#10b981/#f43f5e/#7C9070) TOKEN değerlerine çevrilir (CSS var okuma kalıbı görevde).
  **Kaynak sayımı spec'i yener** — sabit listeleri kaynaktan çıkar, farkı raporla.
- Her domain değişikliğinde: `organization_id not null` İLK kolon · RLS AÇIK ·
  izolasyon NEGATİF pgTAP (`supabase/tests/database/NN_*.sql`, sıradaki NN=37) ·
  iş kuralı SQL/RPC'de (ÜÇ KAPI: rol + abonelik + girdi; `coalesce` fail-closed) ·
  her RPC kendi grant bloğu (`revoke from public; grant execute to authenticated,
  service_role;`) · enum-benzeri text kolonlarda CHECK · yazma policy'si HİÇ açılmaz.
- **audit_log kapalı katalog (§7.2c):** her `insert into audit_log` ÖNCE
  `packages/shared/src/audit-actions.ts`'e anahtar ekler (bekçi test). D4 anahtarları:
  `staff.saved`/`staff.deleted` (G2) · `staff_leave.created`/`staff_leave.resolved`
  (G4) · `service_route.saved`/`service_route.deleted`/`service_route.child_assigned`
  (G6) · `expense.saved`/`expense.deleted` (G9) · `communication.logged` (G11).
  Veri-minimizasyonu: kişi adı/telefon audit diff'ine GİRMEZ; expenses İSTİSNA —
  tutar+kategori girer (finansal denetim izi, spec kararı).
- **Sahte gönderim YASAĞI (§19):** SMS/WhatsApp butonları HER YERDE disabled +
  "Yakında" rozeti, state'siz; `simulated:true` benzeri sahte-başarı ASLA.
- **recharts kuralı (spec karar 3):** YALNIZ lazy `/finance/analytics` chunk'ına
  girer; initial-load chunk listesinde recharts OLMAMALI (kanıt: build çıktısı +
  `check:bundle`). Eager yüzeylerden (`components/`, `router.tsx` eager kısmı)
  finance/staff/leave/transport/reminders feature import'u YASAK (D2 sidebar dersi).
- Ekranda ham `<button>`/`<input>`/`<select>` yok — `components/ui`; 4 durum
  (yükleniyor/boş/hata/yetkisiz) × 2 tema; kategori/kimlik etiketleri accent-pill
  (asla semantic tone).
- `@shared` modülünü tanıtan görev BİRİM TESTİNİ de yazar (D3 kalıcı kuralı;
  `apps/web/tests/shared/*.test.ts`). Vitest RQ dersleri: tüm sorgulara açık mock;
  retry:1 taşıyan query hata-testlerinde KALICI `mockRejectedValue` + uzun timeout.
- Türkçe Conventional Commits + trailer `Co-Authored-By: Claude Fable 5
  <noreply@anthropic.com>`; izinli tipler `feat|fix|docs|test|refactor|chore`.
- npm işleri `apps/web` içinde; `npx supabase` kökten. UI metni değişen HER görevde
  `apps/web/e2e` nav-etiketi taraması. Push YOK — yalnız yerel commit.
- Hata sözlüğü kanonik: `yetkisiz`(401)/`gecersiz_girdi`(400)/`gecersiz_durum`/
  `abonelik_yok`; ham Postgres hatası (23502 vb.) SIZDIRILMAZ (D3 sube_atanmadi
  dersi — NULL/FK uçlarını guard'la). `gecersiz_durum` onError'ında ilgili sorgu
  ailesi invalidate edilir + metin dürüst (D3 final-fix kalıbı).

## Kaynak envanteri (git-show işaretçileri)

- Gelir-Gider: `git show 4ff0a4c:src/components/AidatPanel.tsx` — analytics sekmesi
  `:1061-1387` (4 stat kartı `:1064-1122`, AreaChart `:1140-1173`, BarChart
  `:1197-1217`, gider formu+listesi `:1222-1386`, 7 kategori `:1275-1281`, kategori
  renkleri `:1342-1350`). Gider verisi localStorage'DAYDI (`:118-141`) — bizde gerçek
  tablo (spec kararı).
- Servis: `git show 4ff0a4c:src/components/service/ServiceSection.tsx` (ekle kartı
  `:172-260`, liste `:262-471`, kapasite uyarısı `:401-409`, şoför-telefon otomatiği
  `:83-89`) · `ParentServiceCard.tsx` (boş/pasif durumlar `:90-100`, alanlar
  `:58-88`) · model `src/types.ts:351-362`.
- Personel: `git show 4ff0a4c:src/components/staff/StaffSection.tsx` (ekle `:286-397`,
  liste+vardiya-grid `:399-564`, Bugün İzinli kartı `:566-598`, yalnız-istisna-kaydet
  `:14-17,253-260`, öğretmen aktar `:184-221`) · model `types.ts:315-342`.
- İzin: `git show 4ff0a4c:src/components/staff/LeaveSection.tsx` (form `:184-286`,
  liste `:288-404`, çakışma-uyarı notu `:17-19,262-270`) · model `types.ts:466-489`.
- Hatırlatma: `git show 4ff0a4c:src/components/aidat/AidatReminderAssistant.tsx`
  (`:34-177` akış; ton/kanal seçimi, fallback şablonlar).
- Resmî yazı: `git show 4ff0a4c:src/components/OfficialDocumentPrintModal.tsx`
  (A4 mockup `:723-1026`, evrak no `:171-197`, Türkçe-tutar `:247-291`, docTitle
  `:304-308`, tür-özel bölümler `:792-995`) · çeviriler
  `src/lib/i18n/translations/officialprint.ts`.
- İletişim logu modeli: `types.ts:201-212` (CommunicationLog — uyarlama spec yapı
  taşı 5).
- Emsaller (bugünkü ağaç): durum-makinesi `20260806110000_mazeret_sema.sql`
  (`resolve_absence_notice` — FOR UPDATE + redde-not + gecersiz_durum + sube_atanmadi
  guard) · `20260806120000_kisiler_sema.sql` (5-RPC ailesi + audit) · ÜÇ KAPI
  `send_message` (`20260805104000`) · AI EF `supabase/functions/ai-assistant/index.ts`
  (aksiyon yönlendirme + sayaç-önce + development-report emsali) · gelir tabloları
  `20260727224120_fees.sql` (invoices/payments) · yazdırma `data-print-area`
  (`features/health/components/saglik-tablosu.tsx`) · rıza-dışı beyan kararı
  (mazeret TASARIM KARARI 1) · `classes_guardian_select` dar-veli-RLS kalıbı
  (`20260805150000`).
- Rotalar: `apps/web/src/routes/router.tsx` YakindaPage satırları (`/finance/analytics`,
  `/reminders/manual`, `/reminders/rules`, `/leave`, `/transport`) + nav
  `apps/web/src/components/layout/nav-items.ts` ("Personel & Vardiya" →
  `/settings/members` — G3'te `/staff`'a taşınır).
- Veli mini-kart: `apps/web/src/routes/portal/parent.tsx` (Servis mini-kartı;
  "canlı takip" metni `features/parent-portal/messages.ts` miniKart.servis).
- pgTAP sıradaki dosyalar: 37_staff_members · 38_staff_leaves · 39_service_routes ·
  40_expenses · 41_communication_logs.

---

### Görev 1: staff_members şeması + @shared personel sabitleri

**Files:**
- Create: `supabase/migrations/<ts>_personel_sema.sql`,
  `packages/shared/src/staff.ts`, `apps/web/tests/shared/staff.test.ts`,
  `supabase/tests/database/37_staff_members.sql`
- Modify: `supabase/seed.sql`

**Interfaces:**
- Produces: `staff_members` tablosu (spec yapı taşı 1 kolonları birebir) ·
  `@shared/staff`: `STAFF_ROLES` (6 slug+etiket: ogretmen/yardimci/asci/temizlik/
  servis/idari — etiketler KAYNAKTAN: `types.ts:315-342` StaffRole),
  `SHIFT_VALUES` (4: sabah/ogle/tam-gun/kapali), `personelSchema` (zod: name ≤120
  zorunlu, role slug-enum, phone contacts-regex ops., email ops., default_shift enum,
  weekly_shifts kayıt {"1".."5"→shift}, user_id uuid ops., active bool).
  G2 RPC'leri ve G3 ekranı bu adlara bağlanır.

- [ ] **Adım 1: Sabitler + zod + birim test** — kaynak rolleri/vardiyaları
  `git show 4ff0a4c:src/types.ts | sed -n '315,342p'` ile doğrula (6 rol / 4 vardiya —
  sayı uyuşmazsa KAYNAK kazanır, raporla). `staff.test.ts`: geçerli/eksik-ad/yanlış-slug/
  telefon-sınır/weekly_shifts-anahtar-doğrulama (~8 test). `npm run test -- staff` yeşil.
- [ ] **Adım 2: Migration** — tablo (org İLK; CHECK'ler role/default_shift;
  `weekly_shifts jsonb not null default '{}'`; `user_id uuid references profiles(id)`
  null; index org + `(organization_id, active)`); RLS SELECT: owner/admin (org) +
  teacher (org — İlkadım rules vardiya görünürlüğü; veli policy YOK); yazma policy
  YOK; yalnız `grant select`.
- [ ] **Adım 3: Seed** — demo org'a 3 personel: demo-ogretmen user_id-köprülü
  (`role='ogretmen'`, default sabah) + hesapsız 1 aşçı + 1 servis şoförü
  (deterministik id'ler; şoför G6 seed'inin şoförü olacak).
- [ ] **Adım 4: pgTAP 37** — yapı/CHECK'ler; owner görür / teacher görür / VELİ
  (gerçek guardian fixture) 0 satır; org-B izolasyon; direkt INSERT/UPDATE/DELETE
  42501. `npx supabase db reset` + `npx supabase test db` TAMAMI yeşil.
- [ ] **Adım 5: Commit** — `feat(sema): staff_members personel tablosu + @shared
  personel sabitleri + pgTAP`

### Görev 2: Personel RPC'leri

**Files:**
- Create: `supabase/migrations/<ts>_personel_rpc.sql`
- Modify: `packages/shared/src/audit-actions.ts` (+`staff.saved`, `staff.deleted`),
  `supabase/tests/database/37_staff_members.sql` (plan artar)

**Interfaces:**
- Consumes: G1 tablosu + `@shared/staff` slug'ları.
- Produces: `save_staff_member(p_org uuid, p_staff uuid, p_profile jsonb) returns uuid`
  (p_staff null→create; jsonb anahtarları personelSchema ile aynı; `active` toggle da
  buradan) · `archive_staff_member(p_org uuid, p_staff uuid) returns void`
  (active=false; HARD-DELETE YOLU YOK) · `import_teachers_to_staff(p_org uuid)
  returns int` (eklenen sayısı). G3 api bunları çağırır.

- [ ] **Adım 1: `save_staff_member`** — ÜÇ KAPI (rol owner/admin · abonelik
  send_message bloğu BİREBİR · girdi: jsonb doğrulamaları SQL'de — slug dizileri
  @shared ile aynı sabitler, name zorunlu ≤120, phone regex, weekly_shifts anahtarları
  yalnız "1".."5" + değerler shift-enum, bilinmeyen anahtar `gecersiz_girdi`);
  `user_id` doluysa korelasyon guard'ı: AYNI org'un AKTİF üyesi olmalı
  (`organization_members` kontrolü — değilse `gecersiz_girdi`); update modunda satır
  org'a ait değilse `gecersiz_girdi`. Audit `staff.saved` (diff: staff_id + role +
  active — AD/TELEFON GİRMEZ). Grant bloğu.
- [ ] **Adım 2: `archive_staff_member`** — owner/admin; FOR UPDATE; zaten pasifse
  `gecersiz_durum`; `active=false`. Audit `staff.deleted` (diff: staff_id).
- [ ] **Adım 3: `import_teachers_to_staff`** — owner/admin; organization_members
  role='teacher' status='active' + profiles adlarıyla döngü: user_id-köprülü kayıt
  ZATEN varsa atla (İDEMPOTENT); yeni kayıt `role='ogretmen'`, `default_shift` =
  öğretmenin İLK sınıfının `classes.shift`'i ('sabah'/'ogle'→aynı; null/sınıfsız→
  'tam-gun'; `class_teachers` üzerinden `is_lead` önce, yoksa ilk satır); dönüş:
  eklenen sayısı. Her eklenen için audit `staff.saved`.
- [ ] **Adım 4: pgTAP ekle** — (1) owner create→uuid + audit; (2) teacher save →
  `yetkisiz`; (3) geçersiz rol-slug `gecersiz_girdi`; (4) user_id başka-org üyesi →
  `gecersiz_girdi`; (5) archive → active=false + audit; (6) çift-archive
  `gecersiz_durum`; (7) import: demo-ogretmen zaten köprülü→atlanır, yeni teacher
  fixture'ı eklenir + dönüş sayısı + idempotens (ikinci çağrı 0); (8) org-B
  izolasyonları. `db reset` + pgTAP TAMAMI.
- [ ] **Adım 5: Commit** — `feat(rpc): personel kaydet/arşivle/öğretmen-aktar
  RPC'leri + audit + pgTAP`

### Görev 3: /staff ekranı + nav taşıması

**Files:**
- Create: `apps/web/src/features/staff/api.ts`, `messages.ts`,
  `components/personel-listesi.tsx`, `components/personel-form.tsx`,
  `components/bugun-izinli-karti.tsx`, `apps/web/src/routes/staff/index.tsx`,
  `apps/web/tests/routes/staff.test.tsx`
- Modify: `apps/web/src/routes/router.tsx` (+`/staff` lazy),
  `apps/web/src/components/layout/nav-items.ts` ("Personel & Vardiya" →
  `/staff`; `/settings/members` girişi "Hesaplar & Davetler" benzeri mevcut
  etiketiyle KALIR — mevcut etiketine bak, değişiyorsa e2e taraması),
  `packages/shared/src/permissions.ts` (+`staff.manage`: owner/admin)

**Interfaces:**
- Consumes: G2 RPC'leri; staff_members SELECT.
- Produces: `staffKeys{list(orgId)}`, `fetchStaffMembers`, `saveStaffMember`,
  `archiveStaffMember`, `importTeachers`. G5 (/leave) ve G7 (/transport şoför
  seçimi) AYNI api'yi kullanır — modül NÖTR.

- [ ] **Adım 1: Kaynak diff** — `git show 4ff0a4c:src/components/staff/StaffSection.tsx`
  sıra BİREBİR: Personel Ekle kartı (ad/rol/varsayılan-vardiya/telefon/e-posta +
  "Öğretmenleri personele aktar" butonu) → Personel Listesi (arama; satır: rol
  accent-pill + aktif/pasif rozet + "Bugün İzinli" `semantic-warning` [G4 sonrası
  gerçek veri — bu görevde staff_leaves henüz yok: rozet kablosu `leaves` prop'u
  boş-dizi varsayılanıyla kurulur, G5 bağlar; raporda belirt] + genişlet → 5-gün
  vardiya grid'i [yalnız varsayılandan farklı günler kaydedilir — İlkadım
  optimizasyonu `:14-17`]) → "Bugün İzinli Personel" kartı (aynı boş-veri notu).
- [ ] **Adım 2: Ekran + api + izin** — rota lazy; `staff.manage` permissions;
  kaydet başarısı inline `semantic-success` bandı; arşivle onayı ConfirmDialog;
  import sonucu "N personel aktarıldı" bandı.
- [ ] **Adım 3: Vitest** — liste render + arama daraltması; form kaydet payload'ı
  (TAM nesne — FULL-REPLACE dersi: jsonb'nin tüm anahtarları); vardiya grid'inde
  yalnız-istisna kaydetme (varsayılanla aynı seçimde weekly_shifts {}); import
  çağrısı; teacher rolünde form/arşiv GÖRÜNMEZ (staff.manage kapısı — İlkadım'da
  teacher salt-okurdu).
- [ ] **Adım 4: bundle + nav taraması + Commit** — `feat(personel): Personel &
  Vardiya ekranı — StaffSection klonu + nav taşıması`

### Görev 4: staff_leaves şeması + RPC'ler

**Files:**
- Create: `supabase/migrations/<ts>_izin_sema.sql`,
  `supabase/tests/database/38_staff_leaves.sql`,
  `packages/shared/src/leave.ts` (`LEAVE_TYPES` 4 slug+etiket — kaynak
  `types.ts:466-489`; `izinTalepSchema`: tarih sırası, note ≤500) +
  `apps/web/tests/shared/leave.test.ts`
- Modify: `packages/shared/src/audit-actions.ts` (+`staff_leave.created`,
  `staff_leave.resolved`), `supabase/seed.sql` (şoföre 1 pending talep)

**Interfaces:**
- Consumes: G1 staff_members (staff_id FK; teacher'ın user_id köprüsü).
- Produces: `create_staff_leave(p_org uuid, p_staff uuid, p_type text, p_from date,
  p_to date, p_note text default null) returns uuid` · `resolve_staff_leave(p_org
  uuid, p_leave uuid, p_approve boolean, p_note text default null) returns void`.
  G5 UI + G3'ün "Bugün İzinli" rozeti (approved + tarih-kapsayan sorgu) bunları
  kullanır.

- [ ] **Adım 1: Migration** — tablo (org İLK; type/status CHECK'ler;
  `end_date >= start_date` CHECK; requested_by/resolved_by/resolved_at/
  resolution_note); RLS SELECT: owner/admin org-tüm; **teacher YALNIZ kendi
  user_id-köprülü staff kaydının talepleri** (`staff_id in (select id from
  staff_members where user_id = auth.uid() and organization_id = ...)`); yazma
  policy YOK. `create_staff_leave`: ÜÇ KAPI — rol owner/admin HERKES adına VEYA
  teacher yalnız KENDİ köprülü kaydı için (köprü yoksa/başkası için `yetkisiz`);
  staff aktif + org'a ait guard'ı; girdi (tür-slug, tarih sırası, note ≤500) →
  pending. Çakışma ENGELLENMEZ (İlkadım kararı — kod yorumu). Audit
  `staff_leave.created` (diff: staff_id+type+tarihler — NOT girmez).
  `resolve_staff_leave`: owner/admin; FOR UPDATE; pending-değil `gecersiz_durum`;
  redde not zorunlu; çekirdek alanlar değişmez. Audit `staff_leave.resolved`.
  Silme yolu YOK. Grant blokları.
- [ ] **Adım 2: pgTAP 38** — owner herkes adına açar + audit; teacher KENDİ köprülü
  kaydına açar (pending) / BAŞKASI için `yetkisiz` / köprüsüz teacher `yetkisiz`;
  teacher resolve `yetkisiz`; owner onay/red (redde not zorunlu) + audit;
  çözülmüş talep `gecersiz_durum`; teacher SELECT yalnız kendini görür (fixture:
  2 personelin talepleri — teacher 1 görür); parent 0 satır; org-B; direkt yazma
  42501. `db reset` + pgTAP TAMAMI.
- [ ] **Adım 3: Commit** — `feat(sema): staff_leaves izin durum-makinesi —
  rol-duyarlı talep + pgTAP`

### Görev 5: /leave ekranı (rol-duyarlı)

**Files:**
- Create: `apps/web/src/features/leave/api.ts`, `messages.ts`,
  `components/izin-formu.tsx`, `components/izin-listesi.tsx`,
  `apps/web/src/routes/leave/index.tsx`, `apps/web/tests/routes/leave.test.tsx`
- Modify: `apps/web/src/routes/router.tsx` (stub → lazy),
  `packages/shared/src/permissions.ts` (+`leave.manage`: owner/admin —
  Onayla/Reddet + başkası-adına-talep kapısı; ekran erişimi RequireStaff yeter),
  `apps/web/src/features/staff/api.ts` DEĞİL — staff listesi G3 api'sinden
  (`fetchStaffMembers`) tüketilir

**Interfaces:**
- Consumes: G4 RPC'leri + G3 `fetchStaffMembers` (form personel Select'i).
- Produces: `leaveKeys{list(orgId)}`, `fetchStaffLeaves`, `createStaffLeave`,
  `resolveStaffLeave`; G3'ün "Bugün İzinli" rozet kablosuna gerçek veri bağlanır
  (`fetchStaffLeaves` approved + bugünü kapsayan filtre — staff ekranına küçük
  dokunuş bu görevde).

- [ ] **Adım 1: Kaynak diff** — `LeaveSection.tsx` BİREBİR: talep formu (personel
  Select [owner/admin: aktif personel listesi; teacher: kendi kaydı sabit-metin] ·
  tür 4-seçenek · başlangıç/bitiş · not · **çakışmada amber uyarı, engel yok**) →
  liste (durum filtre pill'leri Tümü/Beklemede/Onaylandı/Reddedildi · süre gün
  sayısı · karar veren adı [profiles kalıbı] · pending'de Onayla yeşil/Reddet
  kırmızı [yalnız leave.manage] · red notu zorunlu ConfirmDialog). Rozetler:
  pending `semantic-warning` / approved `semantic-success` / rejected
  `semantic-danger`.
- [ ] **Adım 2: G3 rozet bağlama** — `/staff` ekranındaki "Bugün İzinli" rozet +
  kartına `leaveKeys` sorgusu bağlanır (approved ∧ start≤bugün≤end).
- [ ] **Adım 3: Vitest** — rol-duyarlılık (teacher formda Select yok + yalnız kendi
  listesi; owner tam yüzey); çakışma uyarısı; red-notu zorunluluğu; gecersiz_durum
  onError invalidate (D3 final-fix kalıbı — pozitif/negatif çift assert); staff
  ekranı rozet testi güncellemesi.
- [ ] **Adım 4: bundle + nav taraması + Commit** — `feat(izin): İzin Yönetimi
  ekranı — rol-duyarlı LeaveSection klonu + Bugün-İzinli rozet bağlama`

### Görev 6: service_routes şeması + RPC'ler

**Files:**
- Create: `supabase/migrations/<ts>_servis_sema.sql`,
  `supabase/tests/database/39_service_routes.sql`,
  `packages/shared/src/transport.ts` (`guzergahSchema`: name ≤120 zorunlu, plate
  ≤20, phone regex, capacity int>0 ops.) + `apps/web/tests/shared/transport.test.ts`
- Modify: `packages/shared/src/audit-actions.ts` (+3 anahtar), `supabase/seed.sql`
  (1 rota: seed şoförü + Elif atanmış)

**Interfaces:**
- Consumes: G1 staff_members (driver_staff_id FK).
- Produces: `service_routes` tablosu + `children.service_route_id` kolonu ·
  `save_service_route(p_org uuid, p_route uuid, p_data jsonb) returns uuid` ·
  `delete_service_route(p_org uuid, p_route uuid) returns void` (öğrenci bağlarını
  AYNI transaction'da NULL'lar) · `assign_child_route(p_org uuid, p_child uuid,
  p_route uuid default null) returns void` (null=çıkar; kapasite doluysa ENGELLEMEZ).
  G7 + G8 bunları kullanır.

- [ ] **Adım 1: Migration** — tablo (spec kolonları; driver_staff_id FK
  staff_members null on delete set null) + `alter table children add column
  service_route_id uuid references service_routes(id) on delete set null`;
  RLS SELECT: personel org-geneli; **veli: `id in (select service_route_id from
  children where id in (select public.current_guardian_child_ids()) and
  service_route_id is not null)`** (classes_guardian_select kalıbı — İlkadım
  tenant-geneliydi, DARALTMA kod yorumunda belgeli); yazma policy YOK.
  RPC'ler ÜÇ KAPI (owner/admin): save (jsonb doğrulama; driver_staff_id doluysa
  guard: AYNI org + `role='servis'` + aktif — değilse `gecersiz_girdi`); delete
  (FOR UPDATE; `update children set service_route_id = null where
  service_route_id = p_route` AYNI gövdede — atomik, belgeli iyileştirme); assign
  (çocuk org-korelasyon + silinmemiş; rota org'a ait + AKTİF [pasif rotaya atama
  `gecersiz_durum`]; kapasite kontrolü YOK — İlkadım birebir, yorum). Audit 3
  anahtar (child_assigned diff: child_id+route_id).
- [ ] **Adım 2: pgTAP 39** — CRUD yetkileri (teacher/parent yazma `yetkisiz`);
  şoför-rol guard'ı (asci şoför yapılamaz `gecersiz_girdi`); delete → çocuk bağı
  NULL kanıtı; assign/çıkar + pasif-rotaya `gecersiz_durum`; **veli RLS: kendi
  çocuğunun rotasını GÖRÜR, org'un diğer rotasını GÖRMEZ, org-B hiç** (id-eşitliği);
  direkt yazma 42501; audit satırları. `db reset` + pgTAP.
- [ ] **Adım 3: Commit** — `feat(sema): service_routes + children rota bağı —
  atomik silme + dar veli RLS + pgTAP`

### Görev 7: /transport ekranı

**Files:**
- Create: `apps/web/src/features/transport/api.ts`, `messages.ts`,
  `components/guzergah-formu.tsx`, `components/guzergah-listesi.tsx`,
  `apps/web/src/routes/transport/index.tsx`,
  `apps/web/tests/routes/transport.test.tsx`
- Modify: `apps/web/src/routes/router.tsx` (stub → lazy),
  `packages/shared/src/permissions.ts` (+`transport.manage`: owner/admin)

**Interfaces:**
- Consumes: G6 RPC'leri + G3 `fetchStaffMembers` (şoför Select — rol=servis+aktif
  filtre istemcide).
- Produces: `transportKeys{list(orgId)}`, `fetchServiceRoutes` (+atanan öğrenci
  sayıları), `saveServiceRoute`, `deleteServiceRoute`, `assignChildRoute`.
  G8 veli kartı `fetchServiceRoutes`'u KULLANMAZ (veli RLS'i farklı — kendi sorgusu).

- [ ] **Adım 1: Kaynak diff** — `ServiceSection.tsx` BİREBİR: Güzergâh Ekle kartı
  (ad/plaka/şoför Select [seçilince telefon otomatik dolar — `:83-89`]/telefon/
  kapasite) → Güzergâh Listesi (aktif emerald→`semantic-success` / pasif
  slate→natural rozet + toggle; sil ConfirmDialog; genişlet → atanmış öğrenci
  listesi + çıkar + **kapasite-dolu amber banner** + min-2-karakter öğrenci arama
  ile ata).
- [ ] **Adım 2: Vitest** — form doğrulama; şoför-seçiminde telefon otomatiği;
  kapasite banner'ı (fixture dolu rota); atama/çıkarma çağrıları + invalidate;
  pasif-rota `gecersiz_durum` onError invalidate çifti; teacher'da yazma yüzeyi yok.
- [ ] **Adım 3: bundle + nav taraması + Commit** — `feat(servis): Servis & Taşıma
  ekranı — ServiceSection klonu`

### Görev 8: Veli "Servis" kartı

**Files:**
- Create: `apps/web/src/features/parent-portal/components/servis-karti.tsx`,
  `supabase/migrations/<ts>_servis_veli_rpc.sql` (`get_child_route_info`)
- Modify: `apps/web/src/routes/portal/parent.tsx` (mini-kart → gerçek; mini-kart
  3→2), `apps/web/src/features/parent-portal/messages.ts` (miniKart.servis kalkar;
  YENİ servis bölümü — **"canlı takip" vaadi metne GİRMEZ**),
  `apps/web/tests/routes/parent-portal.test.tsx`,
  `supabase/tests/database/39_service_routes.sql` (plan artar — 3 yeni assert)

**Interfaces:**
- Consumes: G6 veli-RLS'li service_routes SELECT (kendi sorgusu: çocuğun
  service_route_id'si + rota satırı — children SELECT'i veli zaten yapabilir).

- [ ] **Adım 1: Kaynak diff** — `ParentServiceCard.tsx` BİREBİR: rota adı + plaka +
  şoför adı + telefon (`tel:` link) alanları (`:58-88`); rota PASİFSE amber banner;
  atama yoksa kaynak-sadık boş durum (`:90-100`). Şoför adı: rota satırındaki
  driver_staff_id → staff adı VELİYE nasıl gelir? staff_members'ta veli SELECT YOK —
  rota RPC'siyle mi? ÇÖZÜM (bu görevde): `get_child_route_info(p_org, p_child)
  returns jsonb {name, plate, driver_name, phone, active}` küçük DEFINER RPC'si —
  guardian-of-child kontrolü; şoför ADI ve rota telefonu döner (İlkadım velisi de
  görüyordu — kaynak-birebir); migration bu görevde (`<ts>_servis_veli_rpc.sql`) +
  pgTAP 39'a 3 assert (veli kendi çocuğununkini alır / başka çocuk `yetkisiz` /
  org-B). [Tabloya veli-SELECT açmak yerine dar RPC — consents-teacher §19 deseni.]
- [ ] **Adım 2: Kart + yerleşim + metin** — mini-kart bloğu 2'ye iner (QR +
  Bildirimler); "KRİTİK REGRESYON KİLİDİ"ne dokunma.
- [ ] **Adım 3: Vitest + Commit** — kart üç durumu (atanmış/pasif/boş); tel linki;
  mini-kart sayısı. `feat(servis): veli Servis kartı — ParentServiceCard klonu +
  dar rota-bilgi RPC'si`

### Görev 9: expenses şeması + finans agregası

**Files:**
- Create: `supabase/migrations/<ts>_gider_sema.sql`,
  `supabase/tests/database/40_expenses.sql`,
  `packages/shared/src/finance.ts` (`EXPENSE_CATEGORIES` 7 slug+etiket — KAYNAKTAN
  `AidatPanel.tsx:1275-1281`; `giderSchema`: description ≤200 zorunlu, amount >0
  ≤999999.99, category enum, expense_date) + `apps/web/tests/shared/finance.test.ts`
- Modify: `packages/shared/src/audit-actions.ts` (+`expense.saved`,
  `expense.deleted`), `supabase/seed.sql` (3 farklı-kategori gider, deterministik
  tarihler — analitik grafiğini besler)

**Interfaces:**
- Produces: `expenses` tablosu · `save_expense(p_org uuid, p_expense uuid,
  p_data jsonb) returns uuid` · `delete_expense(p_org uuid, p_expense uuid)
  returns void` (soft) · `get_finance_summary(p_org uuid, p_start date, p_end date)
  returns jsonb` — şekli: `{aylik: [{ay: 'YYYY-MM', gelir, gider}], kategori_dagilimi:
  [{category, toplam}], toplam_gelir, toplam_gider, net, tahsilat_orani}`.
  G10 ekranı bunlara bağlanır.

- [ ] **Adım 1: Migration** — tablo (spec kolonları; soft-delete `deleted_at`);
  RLS SELECT owner/admin (`deleted_at is null` policy içinde); yazma policy YOK.
  RPC'ler ÜÇ KAPI (owner/admin): save (jsonb doğrulama SQL'de — kategori sabit
  dizisi @shared ile aynı) / delete (FOR UPDATE; zaten silik `gecersiz_durum`).
  Audit: **diff'e amount+category GİRER** (spec'in bilinçli veri-minimizasyonu
  istisnası — kod yorumunda belgeli). `get_finance_summary`: owner/admin; gelir
  `payments` (`paid_at` aralıkta; invoices join org guard), gider `expenses`
  (`expense_date` aralıkta, silik hariç); aylık seri `to_char(.., 'YYYY-MM')`
  grupları; `tahsilat_orani` = aralıktaki invoices'ta (durum cancelled hariç)
  paid+partial ödemelerinin due toplamına oranı — kaynak `AidatPanel` stats
  mantığına en yakın uyarlama (farkı kod yorumunda belgele). Grant blokları.
- [ ] **Adım 2: pgTAP 40** — CRUD yetkileri (teacher/parent `yetkisiz`); kategori
  CHECK; soft-delete sonrası SELECT'te görünmez + çift-delete `gecersiz_durum`;
  summary: seed verisiyle aylık gelir/gider sayıları + kategori dağılımı satır
  sayısı + parent/teacher `yetkisiz`; org-B; direkt yazma 42501; audit diff'inde
  amount VAR kanıtı. `db reset` + pgTAP.
- [ ] **Adım 3: Commit** — `feat(sema): expenses gerçek gider tablosu +
  get_finance_summary agregası + pgTAP`

### Görev 10: recharts + /finance/analytics ekranı

**Files:**
- Create: `apps/web/src/features/finance/api.ts`, `messages.ts`,
  `components/finans-istatistik.tsx`, `components/finans-grafikler.tsx`,
  `components/gider-formu.tsx`, `components/gider-listesi.tsx`,
  `apps/web/src/routes/finance/analytics.tsx`,
  `apps/web/tests/routes/finance-analytics.test.tsx`
- Modify: `apps/web/package.json` (+recharts — TEK yeni bağımlılık),
  `apps/web/src/routes/router.tsx` (stub → lazy),
  `packages/shared/src/permissions.ts` (+`expense.manage`: owner/admin)

**Interfaces:**
- Consumes: G9 RPC'leri + summary şekli.
- Produces: `financeKeys{summary(orgId,start,end), expenses(orgId)}`,
  `fetchFinanceSummary`, `fetchExpenses`, `saveExpense`, `deleteExpense`.

- [ ] **Adım 1: recharts kurulumu** — `npm install recharts` (apps/web); sürümü
  raporla; React 19 uyumluluğunu doğrula (peer uyarısı varsa raporla — kırmızıysa
  BLOCKED dön, alternatif tartışılır). Grafik bileşeni `finans-grafikler.tsx` içinde
  `import { AreaChart, ... } from 'recharts'` — bu dosya YALNIZ analytics
  rotasından import edilir.
- [ ] **Adım 2: Kaynak diff** — `AidatPanel.tsx:1061-1387` BİREBİR: 4 istatistik
  kartı (Tahsil `semantic-success` / Gider `semantic-danger` / Net koşullu /
  Tahsilat Oranı `semantic-warning`) → AreaChart (aylık Gelir-Gider — renkler
  token'dan: `getComputedStyle` ile CSS var okuma VEYA app.css'teki semantic hex
  karşılıklarını `messages.ts`'te sabitleyip kod yorumunda token-adres göster;
  seçtiğin kalıbı raporla) → BarChart (kategori dağılımı) → Gider Yönetim Alanı
  (sol form: açıklama/tutar/kategori Select/tarih; sağ geçmiş: kategori
  accent-pill'leri — kaynaktaki 7 renk eşlemesi `:1342-1350` accent ailesine).
  Dönem seçici: kaynaktaki davranışa bak; yoksa varsayılan son-12-ay (raporla).
- [ ] **Adım 3: Vitest** — istatistik hesap gösterimi; gider ekle payload (tam
  nesne); silme ConfirmDialog; grafik bileşenleri jsdom'da render (recharts jsdom
  uyumu — ResizeObserver mock gerekebilir, kalıbı raporla); rol kapısı.
- [ ] **Adım 4: BUNDLE KANITI (kabul ölçütü 7)** — `npm run build`: recharts YALNIZ
  `finance-analytics-*.js` (veya eşdeğer lazy) chunk'ında; initial-load listesinde
  YOK (chunk listesi + `git grep -n "recharts" apps/web/src` yalnız
  finans-grafikler.tsx); `npm run check:bundle` ≤260. Sayılar rapora.
- [ ] **Adım 5: nav taraması + Commit** — `feat(finans): Gelir-Gider Analizi —
  recharts grafikleri + gerçek gider yönetimi`

### Görev 11: communication_logs + tebligat kablosu

**Files:**
- Create: `supabase/migrations/<ts>_iletisim_logu_sema.sql`,
  `supabase/tests/database/41_communication_logs.sql`,
  `packages/shared/src/communication.ts` (`COMMUNICATION_LOG_TYPES` 3 +
  `COMMUNICATION_ACTIONS` 3 + `iletisimLogSchema`) +
  `apps/web/tests/shared/communication.test.ts`,
  `apps/web/src/features/communication/api.ts` (`logCommunication`,
  `fetchCommunicationLogs`, `communicationKeys`)
- Modify: `packages/shared/src/audit-actions.ts` (+`communication.logged`),
  `apps/web/src/features/documents/components/tebligat-modal.tsx` (kopyala/yazdır
  eylemlerinde `logCommunication` çağrısı — davranış EKLEME, belgeli),
  `apps/web/tests/routes/documents.test.tsx` (log çağrısı assert'i)

**Interfaces:**
- Produces: `communication_logs` tablosu (APPEND-ONLY) · `log_communication(p_org
  uuid, p_type text, p_action text, p_title text, p_target text, p_count int)
  returns uuid` · frontend `logCommunication`/`fetchCommunicationLogs`.
  G13 (hatırlatma Geçmiş tablosu + üretim logu) ve G14 (resmî yazı logu) kullanır.

- [ ] **Adım 1: Migration** — tablo (spec kolonları; index `(organization_id,
  created_at desc)`); RLS SELECT owner/admin + teacher; **UPDATE/DELETE policy'si
  ve RPC'si HİÇ YOK**; yalnız `grant select`. `log_communication`: ÜÇ KAPI
  (owner/admin/teacher; girdi slug/uzunluk doğrulamaları; target_summary'de kişi
  ADI beklenmez — UI sorumluluğu kod yorumunda). Audit `communication.logged`
  (diff: log_type+action). Grant.
- [ ] **Adım 2: pgTAP 41** — insert RPC-yoluyla üç rol (owner/teacher başarılı,
  parent `yetkisiz`); direkt INSERT/UPDATE/DELETE 42501 (append-only kanıtı);
  geçersiz slug `gecersiz_girdi`; org-B izolasyon; audit satırı. `db reset` + pgTAP.
- [ ] **Adım 3: Tebligat kablosu** — tebligat-modal'ın Kopyala ve Yazdır
  eylemlerine `logCommunication(org, 'tebligat', 'kopyalandi'|'yazdirildi',
  başlık, hedef-özeti [kişi adsız: "N veli — <belge-türü>"], N)` eklenir; hata
  sessiz yutulmaz ama akışı BLOKLAMAZ (log başarısız → toast uyarı, kopyala yine
  çalışır — kod yorumu). Vitest: kopyala → log çağrısı; log hatası kopyalamayı
  engellemez.
- [ ] **Adım 4: Commit** — `feat(sema): communication_logs üretim-logu
  (append-only) + tebligat kablosu + pgTAP`

### Görev 12: AI aksiyonları (finance-reminder + official-letter)

**Files:**
- Modify: `supabase/functions/ai-assistant/index.ts` (+2 aksiyon). Frontend
  sarmalayıcılar BU GÖREVDE DEĞİL (G13/G14 yazar).

**Interfaces:**
- Produces: EF aksiyonları — `finance-reminder` girdi `{organization_id, action,
  child_id, tone: 'nazik'|'kurumsal'|'acil'}` → `{data:{text, remaining}}`; EF
  gecikme verisini KENDİ çeker (invoices overdue + veli adı user-JWT'li sorgu);
  prompt'a YALNIZ veli-hitap adı + çocuk adı + toplam gecikmiş tutar + gecikme
  süresi + ton. Rol: owner/admin. `official-letter` girdi `{organization_id,
  action, child_id, doc_type: 'ogrenci_kayit'|'saglik_bilgi'|'aidat_makbuzu',
  amac: string ≤200}` → `{data:{text, remaining}}`; prompt'a YALNIZ belge türü +
  çocuk adı + amaç (form/sağlık/ödeme verisi GİTMEZ — istemci şablona basar).
  Rol: owner/admin + teacher. İkisi de ortak günlük sayaç + abonelik; hata kodları
  kanonik (400/401/402/429/422/503 — development-report emsali).

- [ ] **Adım 1: İki aksiyon** — mevcut aksiyon-yönlendirme yapısına eklenir;
  sayaç-önce; rol kontrolleri user-JWT'li; gemini-3.6-flash; system-instruction'lar
  Türkçe resmi üslup (tone sözlüğü finance-reminder'da; official-letter'da belge
  türüne göre 1-2 paragraf resmi açıklama — İlkadım prompt niyeti).
- [ ] **Adım 2: Canlı duman** — serve + curl: owner finance-reminder 200; teacher
  finance-reminder 401; teacher official-letter 200; parent 401; geçersiz tone/
  doc_type 400; sayaç artışı DB kanıtı; chat + development-report regresyonsuz.
  Çıktılar rapora.
- [ ] **Adım 3: Commit** — `feat(ai): finans hatırlatma + resmî yazı taslağı EF
  aksiyonları — dar prompt + ortak sayaç`

### Görev 13: /reminders/manual ekranı

**Files:**
- Create: `apps/web/src/features/reminders/api.ts`, `messages.ts`,
  `components/hatirlatma-listesi.tsx`, `components/hatirlatma-taslak.tsx`,
  `components/gecmis-tablosu.tsx`, `apps/web/src/routes/reminders/manual.tsx`,
  `apps/web/tests/routes/reminders-manual.test.tsx`
- Modify: `apps/web/src/routes/router.tsx` (yalnız `/reminders/manual` stub → lazy;
  `/reminders/rules` YakindaPage KALIR), `packages/shared/src/permissions.ts`
  (+`reminders.use`: owner/admin)

**Interfaces:**
- Consumes: invoices overdue sorgusu (fees SELECT RLS'i owner/admin — mevcut
  features/fees api kalıbına bak) + G12 `finance-reminder` EF + G11
  `logCommunication`/`fetchCommunicationLogs`.
- Produces: tam ekran; `generateFinanceReminder` EF sarmalayıcısı.

- [ ] **Adım 1: Kaynak diff** — `AidatReminderAssistant.tsx:34-177` uyarlaması:
  gecikmiş-öğrenci listesi (invoices overdue + çocuk/veli adı + tutar + gecikme
  günü) → seç → ton pill'leri (nazik/kurumsal/acil) → "AI ile Taslak Üret" (kota/
  hata dürüst bandı; elle yazma HEP açık) → düzenlenebilir metin → **Kopyala +
  Yazdır GERÇEK** (kopyala→`uretildi`+`kopyalandi` değil — TEK log `kopyalandi`;
  yazdır→`yazdirildi`; data-print-area kalıbı) + **SMS/WhatsApp butonları disabled +
  "Yakında" rozeti (state'siz — tebligat emsali)** → altta "Geçmiş" tablosu
  (`fetchCommunicationLogs` tür-filtreli; tarih/tür/eylem/başlık/hedef/kişi-sayısı).
- [ ] **Adım 2: Vitest** — liste render (mock invoices); taslak üretimi çağrısı +
  hata bandı; kopyala → clipboard + log çağrısı; SMS butonu disabled; Geçmiş
  tablosu satırları; rol kapısı (teacher ekranı görmez — reminders.use).
- [ ] **Adım 3: bundle + nav taraması + Commit** — `feat(hatirlatma): Manuel
  Hatırlatma — AI taslak + kopyala/yazdır gerçek, gönderim Yakında`

### Görev 14: Resmî Yazı modalı + mount'lar

**Files:**
- Create: `packages/shared/src/para-yazi.ts` (`tutarYaziyla(amount): string` —
  kaynak `amountToTurkishWords` `:247-291` portu) +
  `apps/web/tests/shared/para-yazi.test.ts` (sınırlar: 0/kuruş/binler/milyon),
  `apps/web/src/features/official-letter/api.ts`, `messages.ts`,
  `components/resmi-yazi-modal.tsx`, `components/belge-govde.tsx`,
  `apps/web/tests/features/resmi-yazi.test.tsx`
- Modify: `apps/web/src/routes/children/detail.tsx` (+"Resmî Yazı" butonu — tür
  seçilebilir, varsayılan ogrenci_kayit), `apps/web/src/features/health/components/
  saglik-tablosu.tsx` (+satır aksiyonu saglik_bilgi), aidat ekranı (`git grep -n
  "fees" apps/web/src/routes` — ödeme satırı aksiyonu aidat_makbuzu),
  `apps/web/src/features/documents/api.ts` DEĞİL — child_documents verisi mevcut
  `fetchChildDocuments`'tan

**Interfaces:**
- Consumes: G12 `official-letter` EF · G11 `logCommunication` · D3 verileri:
  `fetchChildDocuments` (Evrak Teslim Çizelgesi), `fetchHealthProfile` (sağlık
  formu), fees/payments api (makbuz) · `@shared/para-yazi`.
- Produces: `ResmiYaziModal` bileşeni `{orgId, childId, defaultType}` prop'lu —
  üç mount noktasından açılır.

- [ ] **Adım 1: para-yazi portu + birim test** — kaynak algoritma birebir
  (`git show 4ff0a4c:src/components/OfficialDocumentPrintModal.tsx | sed -n
  '247,291p'`); Türkçe birimler (bin/milyon, kuruş).
- [ ] **Adım 2: Modal + A4 mockup** — kaynak `:723-1026` BİREBİR: üst blok
  (Sayı/Evrak No `MEB-E-70494440-{KAY|SAG}-{...}` kalıbı [TC yerine çocuk-id
  son-6 — TC tutmuyoruz, uyarlama raporda] + Konu + Tarih) → çift-çizgili başlık →
  AI/elle gövde metni → tür-özel bölüm: `ogrenci_kayit` kimlik+veli tabloları
  (children+guardians verisi) + Evrak Teslim Çizelgesi (child_documents — [X]/[ ]
  işaretleri); `saglik_bilgi` alerji/hastalık rozetleri + diyet/ilaç/acil-protokol
  (health profili — rıza-yoksa alanlar "—"); `aidat_makbuzu` son ödeme kaydından
  bilgi gridi + tutar tablosu + `tutarYaziyla` → imza blokları → KVKK footer.
  Serif A4 görünüm (`font-serif`, `max-w-[210mm]`... — ölçü İSTİSNASI: A4 fiziksel
  standart, design-guard'a takılıyorsa print-özel sınıf kalıbına bak [D2 yazdir-
  onizleme nasıl çözdüyse aynı]; raporla). Yazdırma `data-print-area`; üretim/
  kopya/yazdırmada `logCommunication('resmi_yazi', ...)`.
- [ ] **Adım 3: 3 mount** — çocuk detayı (tür Select'li), /health satır aksiyonu,
  aidat ödeme satırı aksiyonu. Her mount lazy-yüklü modal (initial bundle'a girmez —
  `React.lazy` veya rota-içi import; kanıt).
- [ ] **Adım 4: Vitest** — üç belge türü gerçek-mock veriyle render (çizelge
  işaretleri, sağlık rozetleri, tutar-yazıyla); AI hata → elle yazma açık; yazdır
  → log çağrısı; rıza-yok sağlık formunda "—".
- [ ] **Adım 5: bundle + Commit** — `feat(resmi-yazi): OfficialDocumentPrintModal
  klonu — 3 belge türü gerçek veriyle + üretim logu`

### Görev 15: E2E — operasyon uçtan uca

**Files:**
- Create: `apps/web/e2e/operasyon.spec.ts`
- Modify: (gerekirse) `apps/web/e2e/helpers/kurulum.ts` (salt-ek)

- [ ] **Adım 1: Senaryo 1 — gider→analitik (ölçüt 2):** owner `/finance/analytics`
  açar (recharts render — grafik svg'si bekle), gider ekler → istatistik kartı +
  kategori listesi güncellenir.
- [ ] **Adım 2: Senaryo 2 — izin uçtan uca (ölçüt 3):** teacher kendi talebini
  açar (bugünü kapsayan aralık) → owner `/leave` onaylar → `/staff` listesinde
  "Bugün İzinli" rozeti → teacher listesinde approved rozeti.
- [ ] **Adım 3: Senaryo 3 — servis + izolasyon (ölçüt 4):** owner rota oluşturur
  (seed şoförü) + Elif'i atar → veli portalı Servis kartında rota/plaka/şoför →
  org-B kullanıcısı `/transport`+veli yüzeylerinde org-A verisi göremez + REST
  select 0 satır (5 tablo: staff_members, staff_leaves, service_routes, expenses,
  communication_logs — saglik-kayit.spec kalıbı).
- [ ] **Adım 4: Tam koşu** — TÜM Playwright takımı (7 spec) yeşil (iletisim flake
  yeniden-koşu hakkı). Süreler rapora. TZ notu: izin/mazeret tarih üretimleri
  D3'ün gün-sınırı dersine dikkat (sabit güvenli aralıklar).
- [ ] **Adım 5: Commit** — `test(e2e): operasyon uçtan uca — gider/izin/servis +
  org izolasyonu`

### Görev 16: Doküman senkronu + tam kapı

**Files:**
- Modify: `teknik-mimari.md` (**§2** recharts bağımlılık kararı GEREKÇELİ [Realtime
  emsali biçiminde] · **§7.2c** 10 anahtar · **§7.3** beş tablo +
  `children.service_route_id` "D4'te gerçekleşti" · **§9.7** yeni ekran anlatıları +
  nav taşıması + veli Servis kartı + mini-kart 3→2 · **§11.1** beş rota satırı
  (finance/analytics · staff · leave · transport · reminders/manual ✅; reminders/
  rules ⬜ Yakında-kaldı notu) · **§14.3** D4 TAMAMLANDI + kapı sayıları + AŞAMA 16
  TÜM DALGALAR TAMAM satırı · **§19** karar satırları: localStorage-gider gerçek-
  tabloya düzeltildi · veli-rota dar RLS+RPC · hatırlatma-karma (rules Yakında) ·
  izin-notu beyan (rıza-dışı) · nav taşıması · staff_members/organization_members
  ayrımı · archive-only personel · communication_logs append-only üretim-logu ·
  recharts lazy-only) · `legal/aydinlatma.md` (personel izin verisi + iletişim-logu
  kategorileri; avukat 🔒 korunur) · `/dev/showcase` (+D4 parçaları: rol rozetleri,
  vardiya grid hücresi, izin durum rozetleri, kategori pill'leri) · ledger'daki
  birikmiş düzeltmeler (varsa).
- [ ] **Adım 1: teknik-mimari + aydınlatma + showcase** — mevcut üsluplarla;
  davranış değişikliği YOK.
- [ ] **Adım 2: TAM KAPI** — apps/web: `npm run test` + `npm run build` +
  `npm run check:bundle` + `npm run check:headers`; kökten `db reset` +
  `npx supabase test db` TAMAMI; `npx playwright test` TAMAMI. Sayılar rapora
  (referans taban: pgTAP 1135+/vitest 1967+/Playwright 7 spec/bundle ≤260).
- [ ] **Adım 3: Commit** — `docs(mimari): Dalga 4 senkronu — beş tablo, recharts
  kararı, §11/§14/§19 güncellemeleri`

---

## Görev sırası ve bağımlılıklar

- Personel: G1 → G2 → G3 (G3, G2 RPC'lerine bağlı; staff api'si G5/G7'nin girdisi).
- İzin: G4 → G5 (G5 ayrıca G3'ün rozet kablosunu bağlar — G3 sonrası).
- Servis: G6 → G7 → G8 (G6, G1'in şoför FK'sına bağlı).
- Finans: G9 → G10 (recharts G10'da).
- Log+AI+tüketiciler: G11 (tebligat kablosu dahil) → G12 → G13 (reminders; G9'un
  overdue verisine de bağlı) → G14 (resmî yazı; D3 verilerine bağlı).
- Kapanış: G15 (tümü) → G16.
- Kesin sıra: 1→2→3→4→5→6→7→8→9→10→11→12→13→14→15→16.
