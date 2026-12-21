# Dalga 2 — İletişim Uygulama Planı

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Veli↔öğretmen mesajlaşması (Realtime + rozet) · öğretmen portalı iskeleti (Mesajlar+Galeri gerçek) · medya galerisi (class-media bucket + KVKK kapısı) · eğitim takvimi (MEB paneli) · Duyurular ekranının İlkadım şablonuna dönüşümü.

**Architecture:** Omurga SQL'de: `message_threads`+`messages` (öğrenci başına tek konuşma, thread-seviyesi okundu işaretleri, yazma yalnız RPC) + `media_items`/`events`/`announcement_templates`. Medya dosya erişimi YALNIZ `manage-media` EF (imzalı yükleme/görüntüleme; storage'a istemci policy'si açılmaz — documents emsali). Realtime tek hook'ta (`useMessagesRealtime`, projede İLK kullanım — §2 revizesi Görev 15'te). UI: `/messages` (admin salt-okunur) · `/portal/teacher` (6 sekme iskeleti) · veli portalında 3 mini-kart gerçeğe döner · `/calendar` · `/announcements` sekmeli dönüşüm.

**Tech Stack:** Supabase (migration + pgTAP + RPC + Edge Function + Realtime) · React 19 + TanStack Query · Tailwind v4 token'ları · vitest + Playwright.

**Spec:** `docs/superpowers/specs/2026-08-05-dalga-2-iletisim-design.md` (bağlayıcı; 6 kullanıcı kararı + altı yapı taşı + 9 kabul ölçütü).

## Global Kısıtlar

- Görsel kaynak = **canlı yayın commit'i `4ff0a4c`** (`git show 4ff0a4c:src/components/...`); `a4ec366~1` yalnız çelişmediğinde. İlkadım ham sınıf çevirileri (D1 planıyla AYNI): `font-black`→`font-semibold` · `text-[10px]`→`text-caption` · ham renk aileleri (emerald/amber/rose/indigo/sky)→`semantic-*`/`accent-*`/`natural-*` · `bg-white`→`bg-natural-surface-raised` · `dark:` YASAK.
- Her domain değişikliğinde: `organization_id not null` İLK kolon · RLS AÇIK · izolasyon NEGATİF pgTAP (`supabase/tests/database/NN_*.sql`, sıradaki NN=27) · iş kuralı SQL/RPC/EF'te (ÜÇ KAPI: rol + abonelik + girdi) · her RPC kendi grant bloğunu taşır · enum-benzeri text kolonlarda CHECK.
- Veli/öğretmen YAZMA yolları yalnız RPC/EF (tabloya insert policy açılmaz); `service_role` frontend'e girmez; kodda okul adı sabiti yazılmaz.
- **audit_log kapalı katalog (§7.2c):** her yeni `insert into audit_log` ÖNCE `packages/shared/src/audit-actions.ts`'e anahtar ekler (bekçi: `audit-actions.test.ts`). D2 anahtarları: `message.sent` (Görev 2) · `media.uploaded`, `media.deleted` (Görev 7) · `event.meb_imported` (Görev 10).
- Ekranda ham `<button>`/`<input>`/`<select>` yok — `components/ui`; her kart/ekran 4 durum (yükleniyor iskelet / boş / hata / yetkisiz); iki temada çalışır; kategori/kimlik etiketi asla semantic tone almaz (accent pill).
- YENİ npm bağımlılığı YOK (Fuse.js dahil — arama basit client filtresi; Realtime `supabase-js` içinde). Tüm yeni rotalar lazy; bundle ≤ 260 KB (`npm run check:bundle`).
- Türkçe Conventional Commits + trailer `Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>`; izinli tipler `feat|fix|docs|test|refactor|chore`.
- npm işleri `apps/web` içinde; `npx supabase` kökten. UI metni değişen HER görevde `apps/web/e2e` nav-etiketi taraması (Dalga 0.5 dersi).
- Kullanıcı-görünür metinlerde "Öğrenci"; veli-yüzü metinlerde "çocuğunuz" doğal kullanımı serbest.

## Kaynak envanteri (4ff0a4c iletişim ekranları — ajan çıkarımı 2026-08-05)

- **MessageCenter** (`src/components/MessageCenter.tsx`): kart başlık + mesaj-sayısı rozeti; son 100 mesaj `divide-y` listesi — rol rozeti (Öğretmen/Veli), gönderen adı, "· Konuşma: {öğrenci}", tarih, metin. Salt-okunur.
- **TeacherMessaging** (`src/components/messaging/TeacherMessaging.tsx`): İKİ SÜTUN — sol konuşma listesi (arama + okunmadı rozeti + son-mesaj önizleme), sağ akış (gün-gruplu Bugün/Dün/tam tarih; balonlar; okundu ikonu) + form (Enter=gönder, max 2000 sayaç).
- **ParentMessaging** (`src/components/messaging/ParentMessaging.tsx`): 480px tek sohbet kutusu; "şube atanmadı" amber uyarısı; balonlar (kendi sağda, karşı solda nötr); okundu/gönderildi ikonları. Veli portal montajı: `ParentPortalPanel.tsx:622` (`parent-messaging-card`, karne kartından SONRA).
- **Medya** (`src/components/media/{Teacher,Parent}MediaGallery.tsx`): öğretmen — yükleme kartı (dosya+başlık+açıklama+hedef radio+KVKK checkbox+Paylaş; emerald başarı bandı 4sn) + `aspect-video` galeri grid (sil+confirm); veli — 2-3 sütun kare grid + rozetler (video/KVKK-maskeli/özel: siyah/emerald/indigo yarı saydam pill → token karşılıkları) + odak-tuzaklı lightbox (Escape). Veli montajı `ParentPortalPanel.tsx:650`.
- **CalendarPanel** (`src/components/CalendarPanel.tsx`): 5'li mini istatistik şeridi (renk kodlu) · arama+tip sekmeleri · sol 2/3 etkinlik kartları (tarih rozeti, tip renk şeridi, konum, düzenle/sil) · sağ 1/3 MEB paneli (`#FAF8F5` arka plan → `bg-natural-cream`) · etkinlik modalı (focus-trap+Escape) · "Günün Hatırlatıcısı" modalı (14 gün, sessionStorage). **`MEB_OFFICIAL_CALENDAR` sabiti satır 30** (13 kayıt) — Görev 10 buradan çevirir.
- **AnnouncementsPanel** (`src/components/AnnouncementsPanel.tsx`, 2530 satır): 5 iç sekme (state, route değil). Pano: 4 istatistik kartı + arama + hedef filtresi + kart grid. Oluştur: 3 sütun (hedef+antet/imza+sayaç | şablon kütüphanesi + Kayıtlı Şablonlarım). İncele: A4 antetli/pano `window.print` + `@media print`. **`ANNOUNCEMENT_TEMPLATES` sabiti satır 37** (8 kayıt) — Görev 12 buradan çevirir.
- **TeacherPortalPanel** (`src/components/TeacherPortalPanel.tsx`): 6 sekme seçici **satır 573-640** (`teacher-section-tab-selector`): attendance/messages/gallery/checkin/medication/devreport — etiket+ikonları buradan klonla.
- Bizim taraf: `SidebarBadge` hazır (`apps/web/src/components/layout/sidebar-badge.tsx`, kablosuz) · Yakında mini-kartlar `apps/web/src/routes/portal/parent.tsx:159-169` · nav `egitim` kategorisi `apps/web/src/components/layout/nav-items.ts:75` · EF çok-aksiyon emsali `supabase/functions/manage-fees` · sınıf-öğretmen daraltma emsali attendance politikaları (`git grep -n class_teachers supabase/migrations`).

---

### Görev 1: Şema — `message_threads` + `messages` + RLS + Realtime publication

**Files:**
- Create: `supabase/migrations/<ts>_mesajlasma_sema.sql` (`npx supabase migration new mesajlasma_sema`)
- Create: `supabase/tests/database/27_messages.sql`

**Interfaces:**
- Produces: iki tablo + SELECT politikaları (`message_threads_staff_select`, `message_threads_teacher_select`, `message_threads_guardian_select`; messages'ta aynaları) + `supabase_realtime` publication üyeliği. Görev 2 RPC'leri, Görev 3 api'si bunlara güvenir.

- [ ] **Adım 1: Migration'ı yaz:**

```sql
-- Dalga 2 (iletişim) şema: veli↔öğretmen mesajlaşması.
-- Spec: docs/superpowers/specs/2026-08-05-dalga-2-iletisim-design.md
-- Okundu modeli: thread-seviyesi işaret (İlkadım'ın mesaj-başına boolean'ından belgeli sapma).

create table message_threads (
  organization_id uuid not null references organizations(id) on delete cascade,
  id uuid primary key default gen_random_uuid(),
  child_id uuid not null references children(id) on delete cascade,
  class_id uuid not null references classes(id),
  last_message_at timestamptz not null default now(),
  teacher_last_read_at timestamptz,
  parent_last_read_at timestamptz,
  created_at timestamptz not null default now(),
  unique (organization_id, child_id)
);
create index on message_threads (organization_id, last_message_at desc);
alter table message_threads enable row level security;

create table messages (
  organization_id uuid not null references organizations(id) on delete cascade,
  id uuid primary key default gen_random_uuid(),
  thread_id uuid not null references message_threads(id) on delete cascade,
  sender_user_id uuid not null references auth.users(id),
  sender_role text not null check (sender_role in ('teacher','parent')),
  body text not null check (length(trim(body)) between 1 and 2000),
  created_at timestamptz not null default now()
);
create index on messages (thread_id, created_at);
alter table messages enable row level security;

-- SELECT: owner/admin org-tümü; teacher kendi sınıfı; parent kendi çocuğu.
create policy message_threads_staff_select on message_threads for select
  using (coalesce(public.current_role(organization_id), '') in ('owner','admin'));
create policy message_threads_teacher_select on message_threads for select
  using (coalesce(public.current_role(organization_id), '') = 'teacher'
         and class_id in (<attendance politikasındaki class_teachers alt-sorgusu BİREBİR>));
create policy message_threads_guardian_select on message_threads for select
  using (child_id in (select public.current_guardian_child_ids()));

-- messages: thread görünürlüğünün aynası (exists ile; threads politikaları döngüsüz uygulanır).
create policy messages_select on messages for select
  using (exists (select 1 from message_threads t where t.id = thread_id));

-- Realtime (STACK KARARI — spec karar 4): yalnız messages yayına girer.
alter publication supabase_realtime add table public.messages;

grant select on message_threads, messages to authenticated;
```

  (`<...alt-sorgusu>` yer tutucu DEĞİL: attendance SELECT politikasındaki teacher daraltma ifadesini migration'dan bulup — `git grep -n "class_teachers" supabase/migrations` — kolon adlarıyla BİREBİR kopyala. `current_role` çağrı biçimi `20260727221226_domain_core.sql` ile aynı. INSERT/UPDATE/DELETE politikası HİÇ yazılmaz — yazma yalnız Görev 2 RPC'leri.)
- [ ] **Adım 2: pgTAP yaz (`27_messages.sql`)** — 22_consents.sql iskeletiyle (iki org A/B + kullanıcılar: A'da owner, teacher [sınıfa atanmış], parent [guardian.user_id bağlı, çocuk sınıfta], B'de owner). Assert'ler: (1) `has_table` × 2 + `col_is_pk` + unique(org,child); (2) sender_role/body CHECK `throws_ok`; (3) veli kendi çocuğunun thread'ini GÖRÜR, org-B thread'ini ve org-A'daki BAŞKA çocuğunkini GÖRMEZ (sayım); (4) öğretmen kendi sınıfının thread'ini görür, başka sınıfınkini görmez; (5) owner org-tümünü görür, org-B'ninkini görmez; (6) veli/öğretmen `messages`'a DOĞRUDAN insert EDEMEZ (`throws_ok` 42501); (7) publication üyeliği: `results_eq` ile `select count(*) from pg_publication_tables where pubname='supabase_realtime' and tablename='messages'` → 1.
- [ ] **Adım 3:** Kökten `npx supabase db reset` → pgTAP koşusu (projedeki komutla) TAMAMI yeşil; sayıyı rapora.
- [ ] **Adım 4: Commit:** `feat(sema): mesajlaşma — message_threads+messages, rol-daraltmalı RLS, Realtime publication + pgTAP`

### Görev 2: Mesaj RPC'leri + audit anahtarı + seed

**Files:**
- Create: `supabase/migrations/<ts>_mesajlasma_rpc.sql`
- Modify: `packages/shared/src/audit-actions.ts` (+`message.sent`), `supabase/seed.sql`, `supabase/tests/database/27_messages.sql` (plan(N) artar)

**Interfaces:**
- Produces: `send_message(p_org uuid, p_child uuid, p_body text) returns jsonb` ({thread_id, message_id}) · `mark_thread_read(p_org uuid, p_thread uuid) returns void` · `unread_summary(p_org uuid) returns table(thread_id uuid, child_id uuid, okunmamis bigint)`. Görev 3 api'si bunları çağırır.

- [ ] **Adım 1: Migration'ı yaz** — üç fonksiyon, hepsi `security definer set search_path = public` + kendi grant bloğu (`revoke from public; grant execute to authenticated, service_role;`):
  - `send_message`: ÜÇ KAPI. Rol `coalesce(public.current_role(p_org),'')`: `'teacher'` ise çocuğun sınıfı kendi `class_teachers` kümesinde olmalı (Görev 1'deki ifade), `'parent'` ise `p_child in (select public.current_guardian_child_ids())`; İKİSİ DE DEĞİLSE (`owner`/`admin` dahil) `yetkisiz` — **admin YAZAMAZ (spec)**. Abonelik kapısı: `create_kvkk_request`'teki blok BİREBİR (`git grep -n "abonelik" supabase/migrations/20260805110000_veli_portali_rpc.sql`). Girdi: `p_body` trim 1..2000 değilse `gecersiz_girdi`. Guard: çocuk silinmemiş + org'a ait; `class_id` null VEYA sınıfta `class_teachers` satırı yoksa `sube_atanmadi` (fail-closed — okuyucusuz konuşma açılmaz; VELİ tarafının ana senaryosu). Thread: `insert into message_threads (organization_id, child_id, class_id) values (...) on conflict (organization_id, child_id) do update set last_message_at = now() returning id`. Mesaj insert (`sender_role` = çağıranın rolü teacher|parent) + thread'de gönderenin KENDİ `*_last_read_at` = now(). Audit: `message.sent` (mevcut `insert into audit_log` jsonb kalıbıyla — `git grep -n "insert into audit_log" supabase/migrations | tail -3`).
  - `mark_thread_read`: thread org'a ait değilse `gecersiz_girdi`; çağıran teacher-of-class → `teacher_last_read_at = now()`, guardian-of-child → `parent_last_read_at = now()`, değilse `yetkisiz`.
  - `unread_summary`: **security definer AMA çağıran-rol daraltmalı** (görünürlük tablonun RLS mantığıyla AYNI ifadelerle yazılır): teacher → kendi sınıf thread'lerinde `sender_role='parent' and created_at > coalesce(teacher_last_read_at,'-infinity')` sayımı; parent → kendi çocuk thread'lerinde `sender_role='teacher' and created_at > coalesce(parent_last_read_at,'-infinity')`; owner/admin → 0 satır (rozet yok — spec).
- [ ] **Adım 2: `audit-actions.ts`'e `message.sent`** — dosyadaki mevcut biçim/sıralamayla; `apps/web` içinde `npm run test -- audit-actions` yeşil.
- [ ] **Adım 3: Seed** — mevcut kalıpla: demo öğretmen yoksa ekle (`90000000-0000-0000-0000-000000000002` `demo-ogretmen@ornek.local` / `DemoOkul2026!` — seed'de VARSA aynen kullan, `grep -n "ogretmen" supabase/seed.sql`) + Papatya'ya `class_teachers` bağı; Elif thread'i + 4 mesaj (2 öğretmen / 2 veli; SON mesaj veliden ve `teacher_last_read_at` ondan ESKİ → öğretmen rozeti 1 gösterir; `parent_last_read_at` güncel).
- [ ] **Adım 4: pgTAP ekle:** (1) veli kendi çocuğuna mesaj → jsonb döner + thread tekil (aynı çocuğa ikinci mesaj AYNI thread_id); (2) veli BAŞKA çocuğa → `yetkisiz`; (3) öğretmen başka sınıfın çocuğuna → `yetkisiz`; (4) owner `send_message` → `yetkisiz` (salt-okunur); (5) sınıfsız çocuğa veli mesajı → `sube_atanmadi`; (6) 2001 karakter → `gecersiz_girdi`; (7) `unread_summary` öğretmen=1/veli=0 (seed kurgusuyla aynı mantıkta test-içi veri); (8) `mark_thread_read` sonrası 0; (9) org-B kullanıcısı org-A thread'ine `mark_thread_read` → `gecersiz_girdi`|`yetkisiz`; (10) audit_log'da `message.sent` satırı oluştu.
- [ ] **Adım 5:** `db reset` + pgTAP tamamı + curl giriş dumanı (demo-ogretmen) yeşil; sayılar rapora.
- [ ] **Adım 6: Commit:** `feat(rpc): mesaj gönder/okundu/okunmamış-özet RPC'leri + message.sent audit + demo mesaj seed'i`

### Görev 3: Messages feature katmanı — zod + api + Realtime hook + izin anahtarı

**Files:**
- Create: `packages/shared/src/messages.ts`, `apps/web/src/features/messages/{api.ts, messages.ts, use-messages-realtime.ts}`
- Modify: `packages/shared/src/permissions.ts` (+`'messages.center'` → owner/admin), `packages/shared/src/index.ts` (export varsa kalıba uy)
- Test: `apps/web/tests/features/messages.test.ts` (yeni), mevcut permissions testi

**Interfaces:**
- Produces: `mesajGonderSchema` (body: trim 1..2000) · `messageKeys = { threads:(orgId)=>['org',orgId,'message-threads'], messages:(orgId,threadId)=>['org',orgId,'messages',threadId], unread:(orgId)=>['org',orgId,'messages-unread'], recent:(orgId)=>['org',orgId,'messages-recent'] }` · `fetchThreads(orgId)` (children ad-soyad + classes.name join'li, `last_message_at` desc) · `fetchMessages(orgId, threadId)` (asc, limit 100) · `fetchRecentMessages(orgId)` (desc 100, Mesaj Merkezi) · `sendMessage(orgId, childId, body)` / `markThreadRead(orgId, threadId)` / `fetchUnreadSummary(orgId)` (rpc) · `useMessagesRealtime(orgId)` (org-filtreli INSERT aboneliği → `messageKeys` invalidate) · hata sözlüğü `messages.ts` (`sube_atanmadi`: "Şube ataması yapılınca mesajlaşma açılır" vb.). Görev 4-6 ekranları bunları tüketir.

- [ ] **Adım 1 (kırmızı):** vitest — şema sınırları (boş/2001 red, 2000 kabul); `messageKeys` biçimleri; `sendMessage` doğru rpc adı+parametrelerle çağrılır (supabase mock, mevcut feature-test kalıbı: `git grep -ln "vi.mock" apps/web/tests/features | head -3` içinden birini iskelet al); `useMessagesRealtime` mount'ta `supabase.channel` doğru filtreyle (`organization_id=eq.<org>`) çağrılır, unmount'ta `removeChannel` (channel/removeChannel mock'ları), olay callback'i `invalidateQueries` tetikler; StrictMode çift-mount'ta kanal SIZMAZ (2. subscribe öncesi 1. temizlenir).
- [ ] **Adım 2:** Uygulama — hook iskeleti:

```ts
export function useMessagesRealtime(orgId: string | undefined) {
  const queryClient = useQueryClient();
  useEffect(() => {
    if (!orgId) return;
    const kanal = supabase
      .channel(`org-mesajlar-${orgId}`)
      .on('postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'messages',
          filter: `organization_id=eq.${orgId}` },
        () => {
          void queryClient.invalidateQueries({ queryKey: ['org', orgId, 'message-threads'] });
          void queryClient.invalidateQueries({ queryKey: ['org', orgId, 'messages'] });
          void queryClient.invalidateQueries({ queryKey: messageKeys.unread(orgId) });
          void queryClient.invalidateQueries({ queryKey: messageKeys.recent(orgId) });
        })
      .subscribe();
    return () => { void supabase.removeChannel(kanal); };
  }, [orgId, queryClient]);
}
```

  (`['org',orgId,'messages']` öneki thread-bazlı anahtarların TÜMÜNÜ süpürür. `permissions.ts`: `messages.center` anahtarını mevcut tablonun biçimiyle owner+admin'e ekle; permissions testine satır.)
- [ ] **Adım 3:** Yeşil + tam `npm run test`. **Adım 4: Commit:** `feat(mesaj): feature katmanı — zod+api+Realtime hook (İLK realtime kullanımı) + messages.center izni`

### Görev 4: Mesaj Merkezi ekranı (`/messages`, admin salt-okunur)

**Files:**
- Create: `apps/web/src/routes/messages/index.tsx`
- Modify: `apps/web/src/routes/router.tsx` (YakindaPage satırı gerçek lazy sayfayla değişir), `apps/web/src/components/layout/nav-items.ts` (Mesaj Merkezi öğesine `izin: 'messages.center'`)
- Test: `apps/web/tests/routes/messages.test.tsx`

**Interfaces:**
- Consumes: Görev 3 `fetchRecentMessages` + `messageKeys.recent` + `useMessagesRealtime`.

- [ ] **Adım 1 (kırmızı):** route testi — admin mock: başlık + toplam rozeti + satırlar (rol accent-pill "Öğretmen"/"Veli", gönderen, "· Konuşma: {öğrenci}", tarih, metin); teacher mock: nav'da öğe GÖRÜNMEZ (izin süzer — mevcut sidebar izin testi kalıbı) ve rotaya doğrudan giriş EmptyState "yetkisiz" gösterir (announcements/new.tsx'teki yetkisiz dalı kalıbı); boş/yükleniyor/hata durumları.
- [ ] **Adım 2:** Sayfa (envanterdeki MessageCenter düzeni; kart `rounded-3xl border border-natural-border bg-natural-surface-raised p-5 sm:p-6 shadow-card`; `useMessagesRealtime(orgId)` sayfada aktif — canlı akış) + nav izin + router lazy bağlama.
- [ ] **Adım 3:** Yeşil + tam koşu + e2e nav taraması (`grep -rn "Mesaj Merkezi" apps/web/e2e`). **Adım 4: Commit:** `feat(mesaj): Mesaj Merkezi — yönetici salt-okunur okul akışı (İlkadım şablonu, canlı)`

### Görev 5: Öğretmen portalı iskeleti + Mesajlar sekmesi + rozet

**Files:**
- Create: `apps/web/src/routes/portal/teacher.tsx` (gerçek sayfa), `apps/web/src/features/teacher-portal/{messages.ts, components/{sekme-cubugu.tsx, mesajlar-sekmesi.tsx, konusma-listesi.tsx, sohbet-akisi.tsx, yoklama-yonlendirme-karti.tsx, yakinda-sekme.tsx}}`
- Modify: `apps/web/src/routes/router.tsx`, `apps/web/src/components/layout/sidebar.tsx` (rozet kablosu)
- Test: `apps/web/tests/routes/teacher-portal.test.tsx`

**Interfaces:**
- Consumes: Görev 3'ün tamamı. Produces: `SekmeCubugu({ aktif, onSecim })` (6 sekme; `'mesajlar'|'galeri'|'yoklama'|'giris'|'ilac'|'gelisim'`) — Görev 8 galeri sekmesini AYNI çubuğa takar; `SohbetAkisi({ orgId, threadId, gonderebilir })` — Görev 6 veli kartı bu bileşeni YENİDEN KULLANIR (balonlar/gün-gruplama/okundu ikonu/2000-sayaçlı form tek yerde; `benimTarafim: 'teacher'|'parent'` prop'u balon hizasını belirler).
- [ ] **Adım 1 (kırmızı):** teacher mock: 6 sekme etiketi (4ff0a4c satır 573-640'tan birebir; ikonlar lucide eşleniği) + varsayılan sekme MESAJLAR (belgeli sapma) + Yoklama sekmesinde `/attendance`'a yönlendirme kartı + 3 Yakında sekmesi; Mesajlar: konuşma listesi (arama filtreler, okunmamış rozetli, seçince akış), akışta gün grupları + gönderim (mock rpc çağrısı) + `mark_thread_read` çağrısı (seçimde); parent mock rotaya girerse `/portal/parent`'a yönlenir (RequireStaff zaten sarıyor — assert); sidebar'da öğretmen mock'uyla "Öğretmen Portalı" öğesinde SidebarBadge sayısı (unread_summary mock toplamı), admin'de rozet YOK.
- [ ] **Adım 2:** Bileşenler (iki sütun `lg:grid-cols-[minmax(260px,1fr)_2fr]`; balon: kendi `bg-natural-accent text-natural-on-accent rounded-2xl rounded-br-sm`, karşı `bg-natural-cream rounded-2xl rounded-bl-sm`; gün ayracı `text-caption` ortalı; okundu ikonu karşı tarafın `*_last_read_at` >= mesaj `created_at`). `sidebar.tsx`: rozet HARİTA yaklaşımı — NavItem tipi DEĞİŞMEZ; sidebar `useQuery(messageKeys.unread(orgId), { enabled: rol teacher|parent })` toplamını `/portal/teacher` (öğretmen) ve `/portal/parent` (veli) öğelerinin yanına `SidebarBadge` ile basar (yorumla belgele). `useMessagesRealtime` AppShell'de DEĞİL — yalnız mesaj ekranlarında + sidebar sorgusu `refetchInterval: 60_000` yedeği.
- [ ] **Adım 3:** Yeşil + tam koşu + `npm run build && npm run check:bundle` (sayfa lazy). **Adım 4: Commit:** `feat(portal): öğretmen portalı iskeleti — 6 sekme + iki sütunlu mesajlaşma + sidebar rozeti`

### Görev 6: Veli sohbet kartı (`/portal/parent`)

**Files:**
- Create: `apps/web/src/features/parent-portal/components/mesajlar-karti.tsx`
- Modify: `apps/web/src/routes/portal/parent.tsx` (Mesajlar YakindaMiniKart → gerçek kart; konum İlkadım sırası: karne kartından SONRA)
- Test: `apps/web/tests/routes/parent-portal.test.tsx`'e ekle

**Interfaces:**
- Consumes: Görev 5 `SohbetAkisi` (benimTarafim='parent') + Görev 3 api (seçili çocuğun thread'i `fetchThreads`'ten child_id ile bulunur; yoksa gönderimde otomatik açılır).

- [ ] **Adım 1 (kırmızı):** sınıf-atanmış çocuk mock'unda 480px sohbet kartı (başlıkta öğretmen adı; mesajlar + form); sınıfsız çocukta amber uyarı bandı + form DEVRE DIŞI (belgeli sapma — İlkadım "yönetim" fallback'i yerine); kart karne kartından hemen sonra (DOM sırası assert); Mesajlar mini-kartı ARTIK YOK; kalan Yakında mini-kartları duruyor.
- [ ] **Adım 2:** Bileşen + montaj; `useMessagesRealtime(orgId)` portal sayfasında aktif; kart görününce `mark_thread_read`.
- [ ] **Adım 3:** Yeşil + tam koşu. **Adım 4: Commit:** `feat(portal): veli sohbet kartı — İlkadım 480px kutu, canlı, şube-guard'lı`

### Görev 7: Medya şeması + `class-media` bucket + `manage-media` EF

**Files:**
- Create: `supabase/migrations/<ts>_medya_sema.sql`, `supabase/functions/manage-media/index.ts`, `supabase/tests/database/28_media_items.sql`
- Modify: `packages/shared/src/audit-actions.ts` (+`media.uploaded`, `media.deleted`)

**Interfaces:**
- Produces: `media_items` tablosu + SELECT RLS'leri; EF aksiyonları `{ action: 'request-upload'|'finalize'|'sign-view'|'delete', ... }` — dönüşler: request-upload `{ path, token }` (supabase-js `uploadToSignedUrl` ile kullanılır) · finalize `{ id }` · sign-view `{ urls: Record<id, signedUrl> }` (1 saat) · delete `{ ok: true }`. Görev 8-9 bunları çağırır.

- [ ] **Adım 1: Migration** — tablo (spec kolonları: organization_id İLK, class_id, uploaded_by, title ≤120, description, target_child_id null, storage_path, `content_type check in ('image','video')`, kvkk_masked boolean not null default false, created_at) + index (organization_id, class_id, created_at desc) + RLS SELECT: owner/admin org; teacher kendi sınıfları (Görev 1 ifadesi); parent `class_id in (select class_id from children where id in (select public.current_guardian_child_ids()))` AND (`target_child_id is null` OR `target_child_id in (select public.current_guardian_child_ids())`). INSERT/UPDATE/DELETE policy YOK (yalnız EF service_role). Bucket: `insert into storage.buckets (id,name,public) values ('class-media','class-media',false) on conflict do nothing;` — storage.objects'e istemci policy'si YAZILMAZ (documents emsali: `20260804100000_kura_tutanak_bucket.sql`'e bak; SELECT policy'si bile eklenmez — görüntüleme yalnız sign-view imzasıyla).
- [ ] **Adım 2: EF** — `manage-fees` iskeleti (auth başlığından kullanıcı + org üyelik/rol kontrolü `_shared` yardımcılarıyla): `request-upload`: rol teacher (kendi sınıfı)|owner|admin; boyut ≤10MB + content-type beyaz listesi (image/jpeg·png·webp → 'image', video/mp4·webm → 'video'); `target_child_id` doluysa fotoğraf rızası DB-kapısı — rıza sorgusunu MEVCUT consents yapısından yaz (kolon/değer adlarını `supabase/tests/database/22_consents.sql` + consents migration'ından DOĞRULA; D1 dersi: durum `revoked_at`'ten okunur) → yoksa `riza_yok` hatası; `target_child_id` null ise `declaration !== true` → `beyan_gerekli`. Yol: `${orgId}/${classId}/${crypto.randomUUID()}.${ext}`; `createSignedUploadUrl`. `finalize`: nesne var mı (`storage.from().list` veya download-head), meta insert (service client), audit `media.uploaded` (details'e `declaration` + `kvkk_masked`). `sign-view`: gelen id listesi KULLANICI-JWT'li client ile `media_items`'tan çekilir (RLS süzer — görünmeyen id sessiz düşer), kalanlara service client `createSignedUrl(path, 3600)`. `delete`: satır `uploaded_by = caller` veya rol owner/admin değilse `yetkisiz`; storage remove + meta delete + audit `media.deleted`.
- [ ] **Adım 3: audit-actions.ts** iki anahtar + vitest yeşil.
- [ ] **Adım 4: pgTAP (`28_media_items.sql`)** — kurulum 27 kalıbı: (1) tablo/CHECK'ler; (2) veli sınıf-geneli kaydı GÖRÜR, kendi çocuğuna özeli GÖRÜR, BAŞKA çocuğa özeli GÖRMEZ (superuser'la 3 satır ek, veli rolüyle sayım 2); (3) org-B velisi org-A kaydını görmez; (4) öğretmen başka sınıfın kaydını görmez; (5) veli/öğretmen DOĞRUDAN insert edemez (`throws_ok`).
- [ ] **Adım 5:** `db reset` + pgTAP; EF yerelde ayağa kalkar (`npx supabase functions serve manage-media` curl dumanı: auth'suz 401; öğretmen JWT + declaration'sız sınıf-geneli → `beyan_gerekli`). Sonuçlar rapora.
- [ ] **Adım 6: Commit:** `feat(medya): media_items + class-media bucket + manage-media EF (rıza kapısı, imzalı yükleme/görüntüleme) + pgTAP`

### Görev 8: Öğretmen Galeri sekmesi

**Files:**
- Create: `apps/web/src/features/media/{api.ts, messages.ts}`, `apps/web/src/features/teacher-portal/components/{galeri-sekmesi.tsx, medya-yukleme-karti.tsx}`
- Modify: `apps/web/src/routes/portal/teacher.tsx` (galeri sekmesi bağlanır)
- Test: `apps/web/tests/routes/teacher-portal.test.tsx`'e ekle

**Interfaces:**
- Produces: `mediaKeys.list(orgId, classId)` · `useMedyaListesi(orgId, classId)` (meta + `sign-view` URL'leri birlikte: liste sorgusu meta'yı çeker, ikinci adımda tek `sign-view` çağrısıyla URL map — TanStack `select`/ikinci query) · `yukle(dosya, hedef, beyan, kvkkMasked, baslik, aciklama)` (request-upload → `uploadToSignedUrl` → finalize) · `sil(id)`. Görev 9 veli kartı `mediaKeys`+`useMedyaListesi`+`sign-view`'ı AYNEN kullanır. Hata sözlüğü: `riza_yok` "Bu öğrenci için fotoğraf rızası verilmemiş" · `beyan_gerekli` "KVKK beyanını işaretleyin".

- [ ] **Adım 1 (kırmızı):** yükleme kartı — dosya+başlık+hedef radio (tüm sınıf/tek öğrenci-Select)+KVKK beyan checkbox; beyan işaretsizken sınıf-geneli Paylaş DISABLED; tek-öğrenci hedefte `riza_yok` hatası toast'a sözlük mesajıyla düşer; başarıda liste invalidate + başarı bandı; galeri grid'de rozetler (video/maskeli/özel — accent pill) + kendi yüklediğinde sil butonu + confirm.
- [ ] **Adım 2:** Uygulama (envanter düzeni; `uploadToSignedUrl` supabase-js).
- [ ] **Adım 3:** Yeşil + tam koşu + bundle. **Adım 4: Commit:** `feat(medya): öğretmen galeri sekmesi — beyan/rıza kapılı yükleme + sınıf galerisi`

### Görev 9: Veli Galeri kartı

**Files:**
- Create: `apps/web/src/features/parent-portal/components/galeri-karti.tsx`
- Modify: `apps/web/src/routes/portal/parent.tsx` (Foto & Video mini-kart → gerçek; mesajlar kartından SONRA — İlkadım sırası)
- Test: `parent-portal.test.tsx`'e ekle

- [ ] **Adım 1 (kırmızı):** seçili çocuğun sınıf medyası grid'de (2-3 sütun kare); rozetler; karta tıklayınca lightbox (rol `dialog`, Escape kapatır, odak tuzağı — Radix Dialog); video `content_type==='video'` ise `<video controls>`; boş durum; yükleme/silme UI'ı YOK (veli salt-görüntüler).
- [ ] **Adım 2:** Uygulama (Görev 8 api'siyle; `sign-view` URL'leri). **Adım 3:** Yeşil + tam koşu. **Adım 4: Commit:** `feat(portal): veli galeri kartı — İlkadım grid + lightbox (salt-görüntüleme)`

### Görev 10: Takvim şeması + MEB sabiti + aktarma RPC'si

**Files:**
- Create: `supabase/migrations/<ts>_takvim_sema.sql`, `packages/shared/src/meb-calendar.ts`, `supabase/tests/database/29_events.sql`
- Modify: `packages/shared/src/audit-actions.ts` (+`event.meb_imported`), `supabase/seed.sql` (3 okul etkinliği + 1 MEB aktarımı)

**Interfaces:**
- Produces: `events` tablosu (spec kolonları; type CHECK `('veli_toplantisi','kayit_yenileme','okul_etkinligi','resmi_tatil','diger')`; source CHECK `('school','meb')`; `unique(organization_id, meb_key)` partial) · SELECT RLS: org üyesi HERKES (veli dahil); INSERT/UPDATE/DELETE RLS: owner/admin (duyuru emsali — announcements politikalarındaki rol ifadesi) · `MEB_TAKVIMI_2026_2027: { key: string; title: string; date: string; type: EventType }[]` (13 kayıt — `git show 4ff0a4c:src/components/CalendarPanel.tsx` satır 30+ listesinden çevrilir; `key` = tarih+slug, örn. `2026-09-01-okul-acilis`) · `import_meb_event(p_org uuid, p_key text, p_title text, p_date date, p_type text) returns uuid` (DEFINER; owner/admin + abonelik + girdi kapıları; `insert ... on conflict (organization_id, meb_key) do nothing`; çakışmada MEVCUT satırın id'si döner — idempotent; audit `event.meb_imported` yalnız GERÇEK insert'te). Görev 11 ekranı bunları kullanır.

- [ ] **Adım 1:** Migration + sabit dosyası + audit anahtarı.
- [ ] **Adım 2: pgTAP (`29_events.sql`):** (1) tablo/CHECK'ler; (2) veli org-A etkinliğini GÖRÜR (okul-geneli), org-B'ninkini GÖRMEZ; (3) teacher insert EDEMEZ, owner EDER; (4) `import_meb_event` iki kez → tek satır + aynı id (`results_eq`); (5) teacher `import_meb_event` → `yetkisiz`; (6) audit satırı tek (idempotent tekrar audit YAZMAZ).
- [ ] **Adım 3:** Seed + `db reset` + pgTAP + vitest (audit + MEB sabiti şema testi: 13 kayıt, tarihler ISO, type geçerli — `apps/web/tests/features/meb-calendar.test.ts` küçük dosya).
- [ ] **Adım 4: Commit:** `feat(sema): events tablosu + MEB 2026-27 sabiti + idempotent aktarma RPC'si + pgTAP`

### Görev 11: Takvim ekranı (`/calendar`) + veli Etkinlikler kartı

**Files:**
- Create: `apps/web/src/routes/calendar/index.tsx`, `apps/web/src/features/calendar/{api.ts, messages.ts, components/{etkinlik-karti.tsx, etkinlik-modal.tsx, meb-paneli.tsx, hatirlatici-modal.tsx}}`, `apps/web/src/features/parent-portal/components/etkinlikler-karti.tsx`
- Modify: `apps/web/src/routes/router.tsx` (lazy), `apps/web/src/routes/portal/parent.tsx` (Etkinlikler mini-kart → gerçek; Duyurular kartı YANINDAKİ İlkadım konumu)
- Test: `apps/web/tests/routes/calendar.test.tsx` + `parent-portal.test.tsx`'e

**Interfaces:**
- Consumes: Görev 10. Produces: `eventKeys.list(orgId)` · `useEtkinlikler(orgId)` · `olustur/guncelle/sil` (doğrudan PostgREST — owner/admin RLS) · `aktarMeb(kayit)` (rpc) · tip etiket/renk sözlüğü `messages.ts` (`veli_toplantisi`→"Veli Toplantısı"/accent-sky, `kayit_yenileme`→accent-pink, `okul_etkinligi`→accent (yeşil), `resmi_tatil`→accent-gold, `diger`→neutral — İlkadım renk kodları token ailelerine eşlenir).

- [ ] **Adım 1 (kırmızı):** owner mock: 5'li istatistik şeridi sayıları; tip sekmesi filtreler; arama filtreler; etkinlik kartında düzenle/sil, `source='meb'` kartında accent "MEB" pili + düzenle YOK; MEB panelinde 13 satır + aktarılmışta "Takvimde" rozeti + tekli aktar butonu rpc çağırır + "Tümünü Aktar" hepsini sırayla çağırır; modal formu zod'lu (başlık zorunlu ≤120, tarih zorunlu); teacher mock: ekle/düzenle/sil butonları GÖRÜNMEZ (salt-okuma); hatırlatıcı modalı 14-gün-içi etkinlik varsa İLK açılışta görünür, `sessionStorage['takvim-hatirlatici-<bugün>']` sonrası görünmez; 4 durum.
- [ ] **Adım 2:** Uygulama (envanter düzeni: sol 2/3 + sağ 1/3 `bg-natural-cream` MEB paneli).
- [ ] **Adım 3 (veli kartı, kırmızı→yeşil):** bugünden itibaren ilk 5 etkinlik (tarih rozeti + tip şeridi); boş durum; Etkinlikler mini-kartı kalkar.
- [ ] **Adım 4:** Yeşil + tam koşu + bundle + e2e nav taraması ("Eğitim Takvimi"). **Adım 5: Commit:** `feat(takvim): eğitim takvimi — istatistik/filtre/etkinlik CRUD + MEB paneli (aktar+rozet) + veli etkinlik kartı`

### Görev 12: Duyuru şablonları — tablo + hazır kütüphane

**Files:**
- Create: `supabase/migrations/<ts>_duyuru_sablonlari.sql`, `packages/shared/src/announcement-templates.ts`, `supabase/tests/database/30_announcement_templates.sql`
- Modify: `supabase/seed.sql` (2 kayıtlı şablon)

**Interfaces:**
- Produces: `announcement_templates` (organization_id İLK, id, name ≤80, category, title ≤120, body ≤5000, created_by, created_at; `unique(organization_id, name)`) · RLS: SELECT org staff (owner/admin/teacher — parent GÖRMEZ); INSERT/DELETE owner/admin/teacher (`created_by = auth.uid()` with check; DELETE owner/admin VEYA `created_by = auth.uid()`) — duyuru politikalarındaki rol ifadeleri emsal · `HAZIR_SABLONLAR: { kategori: string; baslik: string; icerik: string }[]` (8 kayıt — `git show 4ff0a4c:src/components/AnnouncementsPanel.tsx` satır 37+ `ANNOUNCEMENT_TEMPLATES`'ten birebir çevrilir). Görev 13 ekranı ikisini de kullanır.

- [ ] **Adım 1:** Migration + sabit + seed. (Şablon CRUD'u doğrudan PostgREST — RPC yok; duyuru "doğrudan insert" emsali.)
- [ ] **Adım 2: pgTAP (`30_announcement_templates.sql`):** (1) tablo + unique; (2) teacher kendi şablonunu ekler/görür/siler, BAŞKASININ şablonunu SİLEMEZ (0 satır etkilenir — RLS sessiz), owner siler; (3) parent şablon GÖRMEZ; (4) org-B izolasyonu.
- [ ] **Adım 3:** `db reset` + pgTAP + vitest (HAZIR_SABLONLAR şema testi: 8 kayıt, alanlar dolu).
- [ ] **Adım 4: Commit:** `feat(sema): announcement_templates + 8 hazır şablon sabiti + pgTAP`

### Görev 13: Duyurular ekran dönüşümü (3 gerçek + 2 Yakında sekme)

**Files:**
- Modify: `apps/web/src/routes/announcements/index.tsx` (sekmeli İlkadım şablonuna dönüşür), `apps/web/src/routes/announcements/new.tsx` (Oluştur sekmesi içeriği olur — rota KORUNUR, içerik sekme çubuğuyla sarılır), `apps/web/src/features/announcements/{api.ts, messages.ts}` (+şablon api'si)
- Create: `apps/web/src/features/announcements/components/{sekme-cubugu.tsx, istatistik-seridi.tsx, sablon-kutuphanesi.tsx, yazdir-onizleme.tsx, yakinda-sekme.tsx}`
- Test: mevcut `apps/web/tests/routes/announcements*.test.tsx` dosyalarına

**Interfaces:**
- Consumes: Görev 12 (`HAZIR_SABLONLAR` + templates api). Mevcut announcements tablo/api DEĞİŞMEZ (yalnız şablon uçları eklenir).

- [ ] **Adım 1 (kırmızı):** Pano — 4 istatistik kartı (toplam/bu ay/hedef-genel/hedef-sınıf sayımları), arama kutusu client-filtre (başlık+içerik, `turkish-search.ts` yardımcıları VARSA onunla), hedef-tipi filtresi, kart grid; sekme çubuğu 5 sekme, Toplu İletişim + Analitik seçilince Yakında içeriği (YakindaPage İÇERİĞİ değil — sekme-içi kompakt Yakında bloğu); Oluştur — şablon kütüphanesi kategori filtreli, karta tıklayınca form dolu (form kirliyse üzerine-yazma confirm), "Şablon olarak kaydet" (ad diyalogu → insert; `unique` ihlali sözlük mesajı), Kayıtlı Şablonlarım listesi + sil; İncele — duyuru seçilince A4 antetli önizleme (org adı/logo başlıklı) + pano varyantı + Yazdır butonu `window.print` (test: spy); mevcut liste/form davranış testleri KIRILMADAN sekmelere taşınır.
- [ ] **Adım 2:** Uygulama — `@media print` bloğu `app.css`'e (yalnız önizleme kapsayıcısı basılır: `print:hidden` / `print:block` Tailwind varyantı; design-guard'a takılmaz — `dark:` değil); sekme durumu ekran-içi state (URL değişmez, İlkadım gibi; `/announcements/new` rotası Oluştur sekmesi açık halde render eder).
- [ ] **Adım 3:** Yeşil + tam koşu + bundle + e2e taraması ("Duyurular & İletişim" etiketleri). **Adım 4: Commit:** `feat(duyuru): İlkadım şablonu — Pano/Oluştur+kütüphane/İncele-Yazdır + 2 Yakında sekmesi`

### Görev 14: E2E — mesaj + medya + izolasyon

**Files:**
- Create: `apps/web/e2e/iletisim.spec.ts` (mevcut `apps/web/e2e` fixture/kurulum desenleri AYNEN)

- [ ] **Adım 1:** Senaryo A (mesaj): öğretmen girişi → `/portal/teacher` → Elif konuşması → mesaj gönder → AYNI ANDA açık veli context'inde mesaj Realtime ile belirir (`expect.poll`/`toBeVisible` timeout'lu) → veli yanıtlar → öğretmen sidebar rozeti ≥1 → konuşma açılınca rozet düşer. Senaryo B (medya): öğretmen 1x1 px png yükler (beyan işaretli, sınıf-geneli) → veli portal galerisinde görünür → lightbox açılır. Senaryo C (izolasyon): org-B kullanıcısı (fixture'ın ikinci org deseni; yoksa API'yle kur) `/portal/teacher` konuşma listesinde org-A verisi GÖRMEZ + org-A thread id'siyle doğrudan API çağrısı boş döner.
- [ ] **Adım 2:** `npx playwright test iletisim` yerel stack'le yeşil; süre rapora.
- [ ] **Adım 3: Commit:** `test(e2e): öğretmen↔veli mesaj (canlı) + medya paylaşımı + org izolasyonu`

### Görev 15: Doküman senkronu + tam kapı

**Files:**
- Modify: `teknik-mimari.md` · `legal/aydinlatma.md` · veli KVKK kartı kapsam listesi (`apps/web/src/features/parent-portal/components/kvkk-karti.tsx` metni) · `/dev/showcase` (yeni parçalar: mesaj balonu, sekme çubuğu, tip şeridi, galeri rozeti)

- [ ] **Adım 1: teknik-mimari** — **§2** Realtime satırı: "mesajlaşmada kanıtlanmış ihtiyaçla SINIRLI kullanım (yalnız `messages` publication)" · **§7.2c** 4 anahtar · **§7.3** messages/message_threads/events satırlarına "D2'de gerçekleşti" · **§8.5** `class-media` satırı (private, yalnız-EF, sign-view 1sa) · **§9.3/§9.7** yeni bileşenler + rozet kablosu ("SidebarBadge D2'de bağlandı") · **§11.1** satır 32 Mesajlaşma ✅ D2 + `/calendar` yeni satır + `/portal/teacher` durumu · **§14.3** D1 TAMAM + D2 satırı · **§19** karar satırları (2026-08-05: Realtime · thread-seviyesi okundu · MEB statik-seed+rozet · consent-beyan · class-media yalnız-EF · öğretmen-portal varsayılan-sekme/yoklama-yönlendirme sapmaları · veli-gönderim `sube_atanmadi` guard'ı).
- [ ] **Adım 2: aydınlatma + KVKK kartı** — iki yeni veri kategorisi satırı (mesaj içerikleri · sınıf medyası); avukat onayı 🔒 notu korunur.
- [ ] **Adım 3: TAM KAPI:** `npm run test` + `npm run build` + `npm run check:bundle` + `npm run check:headers` (apps/web) · kökten pgTAP TAMAMI · `npx playwright test` · iki tema × 4 durum görsel geçiş (Vite ile ekran turu — kullanıcı doğrulaması ayrı 🔒). Sayılar rapora.
- [ ] **Adım 4: Commit:** `docs(mimari): Dalga 2 senkronu — Realtime kararı, yeni tablolar/bucket, §11/§14/§19 güncellemeleri`

---

## Görev sırası ve bağımlılıklar

1 → 2 → 3 → 4 (mesaj dikeyi) → 5 → 6 (portal ekranları; 5, 3'e muhtaç) → 7 → 8 → 9 (medya dikeyi; 8, 5'in sekme çubuğuna takılır) → 10 → 11 (takvim) → 12 → 13 (duyuru) → 14 (5+6+8+9'a muhtaç) → 15 en son. Medya (7-9), takvim (10-11) ve duyuru (12-13) dikeyleri kendi aralarında bağımsız AMA 5'in sekme çubuğu + parent.tsx'e sırayla dokundukları için PLAN SIRASIYLA işlenir.

## Kapsam dışı hatırlatması

Push/FCM · gerçek SMS/e-posta/WhatsApp · analitik · mesaj silme/düzenleme · grup mesajı · "yazıyor..." · medya yorum/beğeni · video thumbnail/transcode · görüntü sıkıştırma · tekrar eden etkinlik · ICS · MEB dış-API · öğretmen portalının kalan 3 sekme içeriği · Fuse.js.
