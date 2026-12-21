# Dalga 1 — Veli Portalı Uygulama Planı

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Veli daveti → guardian↔hesap köprüsü → yalnız-portal menüsü → İlkadım (canlı `4ff0a4c`) şablonuyla veli portal ekranı (künye · karne · aidat · KVKK · duyurular + Yakında mini-kartları).

**Architecture:** Omurga SQL'de (davet RPC'si + `accept_invitation` genişletmesi `guardians.user_id`'yi bağlar; mevcut `current_guardian_child_ids()` RLS fonksiyonu böylece canlanır). UI `features/parent-portal/` altında kart-başına bileşen; menü/guard rol-bazlı. KVKK talepleri yeni `kvkk_requests` tablosu + iki RPC.

**Tech Stack:** Supabase (migration + pgTAP + RPC) · React 19 + TanStack Query · Tailwind v4 token'ları · vitest + Playwright.

**Spec:** `docs/superpowers/specs/2026-08-05-dalga-1-veli-portali-design.md` (bağlayıcı; kullanıcı kararları: aidat D1 · KVKK TAM kart D1 · Yakında mini-kartları).

## Global Kısıtlar

- Görsel kaynak = **canlı yayın commit'i `4ff0a4c`** (`git show 4ff0a4c:src/components/ParentPortalPanel.tsx` — 897 satır; alt bileşenler aynı commit'te). `a4ec366~1` yalnız çelişmediğinde.
- İlkadım'ın ham sınıfları ürün token'larına çevrilir: `font-black`→`font-semibold` (§9.2: caption+bold yasak, 700 yalnız title/display) · `text-[10px]`→`text-caption` · ham renk aileleri (emerald/amber/rose/indigo/sky)→`semantic-*`/`accent-*`/`natural-*` token'ları · `bg-white`→`bg-natural-surface-raised` · `dark:` öneki YASAK (tema token-tabanlı).
- Her domain değişikliğinde: `organization_id not null` ilk kolon · RLS AÇIK · izolasyon NEGATİF pgTAP · iş kuralı SQL/RPC'de (ÜÇ KAPI: rol + abonelik + girdi) · her RPC kendi grant bloğunu taşır.
- Veli YAZMA yolları yalnız RPC (doğrudan tablo insert'i açılmaz); `service_role` frontend'e girmez; kodda okul adı sabiti yazılmaz.
- Ekranda ham `<button>`/`<input>`/`<select>` yok — `components/ui`; her kart 4 durum (yükleniyor iskelet / boş / hata / yetkisiz-kapsamdışı); iki temada çalışır.
- Türkçe Conventional Commits + trailer `Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>`; izinli tipler `feat|fix|docs|test|refactor|chore`.
- npm işleri `apps/web` içinde; `npx supabase` kökten; bundle ≤ 260 KB (yeni eager ikon ekleme — portal sayfası lazy).
- Kullanıcı-görünür metinlerde "Öğrenci" (Çocuk değil); veli-yüzü metinlerde "çocuğunuz" DOĞAL kullanım olarak serbesttir (veli kendi çocuğundan söz eder — terminoloji kararı personel arayüzü içindi).

## Kaynak envanteri (4ff0a4c ParentPortalPanel — klon hedefi, ajan çıkarımı 2026-08-05)

- **Yerleşim:** üst gradient banner (rozet "Veli Bilgilendirme Portalı" + "Hoş Geldiniz, {ad}" + sağda `>1` çocukta seçici) → `grid grid-cols-1 lg:grid-cols-3 gap-6`: sol `lg:col-span-1` (Künye → QR → Bildirim → Okul İletişim), sağ `lg:col-span-2` (Karne → Mesajlar → Medya → Aidat → Makbuzlar → Servis → İlaç → Gelişim → KVKK → altta 2'li grid Duyurular+Etkinlikler).
- **Kart temeli:** İlkadım `bg-white border border-natural-border rounded-3xl p-5 sm:p-6 shadow-xs` → bizde `rounded-3xl border border-natural-border bg-natural-surface-raised p-5 sm:p-6 shadow-card` (Card bileşeni `className` ile; Card zaten rounded-2xl — portal kartlarında `rounded-3xl` override).
- **Kart başlığı:** küçük lucide ikon + `text-caption font-semibold uppercase tracking-wider` (İlkadım font-black→semibold), renk `text-natural-sage` (alt kartlar) / `text-natural-text-strong` (panel kartları).
- **Durum rozetleri:** `inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-caption font-semibold` + semantic çiftler (Ödendi=success, Bekliyor=warning, Gecikti=danger — Badge bileşeni tone'ları).
- **Künye:** avatar baş harf (cinsiyet: female→accent-pink, male→semantic-info accent-pill deseni), ad-soyad, doğum tarihi; şube bloğu: atanmışsa yeşil kutu (`bg-semantic-success-bg` + şube adı + öğretmen), değilse amber "Kura Bekliyor" (`bg-semantic-warning-bg`); sağlık bloğu yalnız `allergies/medical_notes` doluysa (özet rozet, tam metin YOK — İlkadım maskeleme ruhu).
- **Karne:** tarih seçici + göstergeler (mood happy|normal|sad|sick; meals jsonb breakfast/lunch/snack all|some|none; nap_start/nap_end; activities; teacher_note konuşma balonu `rounded-2xl bg-natural-cream p-4`), o günün yoklama rozeti (present|absent|late|excused).
- **Aidat:** akademik-yıl ay grid'i `grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2`; ay hücresi `rounded-2xl border p-3` + durum rozeti; üstte bekleyen toplam satırı.
- **Boş durum:** soluk ikon + `text-caption font-semibold uppercase` mesaj, `py-8 text-center` (EmptyState bileşeni varsa o).
- **Yakında mini-kart:** ikon + başlık + "Yakında" Badge (neutral tone) + tek satır açıklama — kompakt (`p-4`), tıklanmaz.

---

### Görev 1: Şema — `invitations.guardian_id` + `kvkk_requests` + veli-SELECT RLS'leri

**Files:**
- Create: `supabase/migrations/<ts>_veli_portali_sema.sql` (`npx supabase migration new veli_portali_sema`)
- Create: `supabase/tests/veli_portali.sql` (pgTAP — mevcut bir test dosyasının iskeletini birebir izle: `git grep -l "plan(" supabase/tests` içinden en yeni dosya)

**Interfaces:**
- Produces: `invitations.guardian_id uuid` · `kvkk_requests` tablosu (kolonlar aşağıda) · veli-SELECT politikaları: `invoices_guardian_select`, `payments_guardian_select`, `consents_guardian_select`, `kvkk_requests_guardian_select`, `kvkk_requests_staff_select`. Görev 2 RPC'leri ve Görev 8-9 sorguları bunlara güvenir.

- [ ] **Adım 1: Migration'ı yaz:**

```sql
-- Dalga 1 (veli portalı) şema: davet↔guardian bağı + KVKK talepleri + veli-okuma RLS.
-- Spec: docs/superpowers/specs/2026-08-05-dalga-1-veli-portali-design.md

alter table invitations
  add column guardian_id uuid references guardians(id) on delete set null;
comment on column invitations.guardian_id is
  'Veli daveti: kabulde guardians.user_id bu davetin sahibine bağlanır (accept_invitation). Personel davetlerinde null.';

create table kvkk_requests (
  organization_id uuid not null references organizations(id) on delete cascade,
  id uuid primary key default gen_random_uuid(),
  guardian_id uuid not null references guardians(id) on delete cascade,
  child_id uuid not null references children(id) on delete cascade,
  request_type text not null check (request_type in ('silme','duzeltme')),
  note text,
  status text not null default 'bekliyor' check (status in ('bekliyor','islendi','reddedildi')),
  resolution_note text,
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  resolved_by uuid references auth.users(id)
);
create index on kvkk_requests (organization_id, status);
create index on kvkk_requests (guardian_id);
alter table kvkk_requests enable row level security;

-- Veli: yalnız kendi taleplerini görür (yazma YOK — yalnız RPC).
create policy kvkk_requests_guardian_select on kvkk_requests for select
  using (guardian_id in (select id from guardians where user_id = auth.uid() and deleted_at is null));
-- Personel: owner/admin org taleplerini görür (işleme RPC'yle).
create policy kvkk_requests_staff_select on kvkk_requests for select
  using (coalesce(public.current_role(organization_id), '') in ('owner','admin'));

-- Veli-okuma: aidat (salt-okunur durum; yazma politikası AÇILMAZ).
create policy invoices_guardian_select on invoices for select
  using (deleted_at is null and child_id in (select public.current_guardian_child_ids()));
create policy payments_guardian_select on payments for select
  using (invoice_id in (
    select i.id from invoices i
    where i.deleted_at is null and i.child_id in (select public.current_guardian_child_ids())
  ));

-- Veli-okuma: rızalar (kendi çocuğu + kendi guardian kaydı; set_consent DEĞİŞMEZ).
create policy consents_guardian_select on consents for select
  using (
    (subject_type = 'child' and subject_id in (select public.current_guardian_child_ids()))
    or (subject_type = 'guardian' and subject_id in (
      select id from guardians where user_id = auth.uid() and deleted_at is null))
  );
```

  (NOT: `current_role`/`current_guardian_child_ids` imzaları için `20260727221226_domain_core.sql`'e bak — çağrı biçimini oradakiyle AYNI yaz; grant gerekmez, tablo-RLS politikaları grant istemez ama `kvkk_requests` için `grant select on kvkk_requests to authenticated;` mevcut tabloların grant kalıbı neyse ona uy — domain_core'daki children/guardians grant satırlarını incele ve aynısını uygula.)
- [ ] **Adım 2: pgTAP yaz (`supabase/tests/veli_portali.sql`)** — mevcut dosya iskeletiyle (begin/plan(N)/…/rollback). Kurulum: iki org (A,B), org-A'da veli kullanıcısı → guardian (user_id bağlı) → 2 çocuk bağı; org-B'de 1 çocuk + fatura. Assert'ler: (1) `has_column('invitations','guardian_id')`; (2) `has_table('kvkk_requests')` + status/request_type check'leri (`throws_ok` ile geçersiz değer); (3) veli org-A çocuklarının faturalarını GÖRÜR (`results_eq` sayım), org-B faturasını GÖRMEZ (sayım 0); (4) veli payments'ı yalnız kendi faturaları üzerinden görür; (5) veli kendi çocuğunun consents'ını görür, BAŞKA çocuğunkini görmez; (6) veli `kvkk_requests`'e DOĞRUDAN insert EDEMEZ (`throws_ok` RLS ihlali); (7) org-B admin'i org-A talebini görmez. Rol geçişleri mevcut testlerdeki `set local role authenticated` + `request.jwt.claims` kalıbıyla.
- [ ] **Adım 3: Uygula + koş:** kökten `npx supabase db reset` → pgTAP koşusu (projede kullanılan komut) → yeni dosya dahil TAMAMI yeşil; sayıyı rapora yaz.
- [ ] **Adım 4: Commit:** `feat(sema): veli portalı — invitations.guardian_id + kvkk_requests + veli-okuma RLS (aidat/rıza) + izolasyon pgTAP`

### Görev 2: RPC'ler — veli daveti, kabul köprüsü, KVKK talepleri

**Files:**
- Create: `supabase/migrations/<ts>_veli_portali_rpc.sql`
- Modify: `supabase/tests/veli_portali.sql` (RPC testleri eklenir, plan(N) artar)

**Interfaces:**
- Produces: `create_parent_invitation(p_org uuid, p_guardian_id uuid) returns jsonb` ({invitation_id, token}) · `accept_invitation` parent-köprü davranışı · `create_kvkk_request(p_org uuid, p_child uuid, p_type text, p_note text) returns uuid` · `resolve_kvkk_request(p_org uuid, p_request uuid, p_status text, p_resolution_note text) returns void`. Görev 5/9 frontend'i bunları çağırır.

- [ ] **Adım 1: Migration'ı yaz** — dört fonksiyon. `create_parent_invitation` iskeleti (token üretimi + expires + dönüş biçimini `create_staff_invitation`'ın 20260730150000 gövdesinden BİREBİR al — aynı dosyadaki satırlar):

```sql
create or replace function public.create_parent_invitation(p_org uuid, p_guardian_id uuid)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_g guardians%rowtype;
  v_email text;
begin
  if coalesce(public.current_role(p_org), '') not in ('owner','admin') then
    raise exception 'yetkisiz';
  end if;
  -- Abonelik kapısı: create_staff_invitation'daki abonelik_yok bloğu BİREBİR
  -- (max_staff sayımı OLMADAN — veli personel kotasına girmez).
  select * into v_g from guardians
   where id = p_guardian_id and organization_id = p_org and deleted_at is null;
  if not found then raise exception 'gecersiz_girdi'; end if;
  if v_g.user_id is not null then raise exception 'zaten_bagli'; end if;
  v_email := lower(trim(coalesce(v_g.email, '')));
  if v_email = '' or v_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then
    raise exception 'gecersiz_girdi';
  end if;
  if exists (select 1 from invitations
             where organization_id = p_org and guardian_id = p_guardian_id
               and accepted_at is null and expires_at > now()) then
    raise exception 'davet_zaten_var';
  end if;
  -- token üretimi + insert + jsonb dönüşü: create_staff_invitation kalıbı,
  -- role='parent', guardian_id=p_guardian_id, email=v_email.
  ...
end; $$;
```

  `accept_invitation` YENİDEN tanımlanır (üyelik upsert'inden SONRA, AYNI gövdede):

```sql
  if v_inv.role = 'parent' and v_inv.guardian_id is not null then
    update guardians set user_id = v_user
     where id = v_inv.guardian_id
       and organization_id = v_inv.organization_id
       and deleted_at is null
       and (user_id is null or user_id = v_user);
    if not found then
      raise exception 'gecersiz_girdi';   -- guardian silinmiş ya da başka hesaba bağlı
    end if;
  end if;
```

  `create_kvkk_request`: guardian çağırır — `auth.uid()`'den guardian bul (org eşleşmeli, yoksa `yetkisiz`); `p_child in current_guardian_child_ids()` değilse `yetkisiz`; `p_type in ('silme','duzeltme')` değilse `gecersiz_girdi`; aynı çocuk+tür `bekliyor` talep varsa `zaten_var`; insert + id döner.
  `resolve_kvkk_request`: owner/admin; talep org'a ait + `status='bekliyor'` değilse `gecersiz_girdi`; `p_status in ('islendi','reddedildi')`; `resolution_note` boşsa `gecersiz_girdi`; update (resolved_at=now(), resolved_by=auth.uid()); audit_logs'a mevcut kalıpla satır (`git grep -n "insert into audit_logs" supabase/migrations` — aynı jsonb biçimi).
  Her fonksiyona grant bloğu: `revoke ... from public; grant execute ... to authenticated, service_role;` (accept_invitation mevcut grant'ları AYNEN korunur — dosyadaki not gereği anon dahil).
- [ ] **Adım 2: pgTAP ekle:** (1) teacher `create_parent_invitation` → `yetkisiz`; (2) e-postasız guardian → `gecersiz_girdi`; (3) bağlı guardian → `zaten_bagli`; (4) bekleyen davet → `davet_zaten_var`; (5) mutlu yol: davet → (test içinde invitations satırından token okunup) doğru e-postalı kullanıcıyla `accept_invitation` → `organization_members` parent satırı VAR + `guardians.user_id` BAĞLI (`results_eq`); (6) başka hesaba bağlı guardian'lı davet kabulü → `gecersiz_girdi`; (7) veli başka çocuk için `create_kvkk_request` → `yetkisiz`; (8) aynı çocuk+tür ikinci talep → `zaten_var`; (9) teacher `resolve_kvkk_request` → `yetkisiz`; (10) `islendi` sonrası tekrar resolve → `gecersiz_girdi`. plan(N) güncelle.
- [ ] **Adım 3: `db reset` + pgTAP tamamı yeşil**; sayıları rapora.
- [ ] **Adım 4: Commit:** `feat(rpc): veli daveti + kabul köprüsü (guardians.user_id) + KVKK talep/işleme RPC'leri + pgTAP`

### Görev 3: Seed — demo veli + portal verisi

**Files:**
- Modify: `supabase/seed.sql`

- [ ] **Adım 1:** Mevcut auth kalıbıyla (token kolonları `''` + identities + `extensions.crypt`) üçüncü kullanıcı: `90000000-0000-0000-0000-000000000003` `demo-veli@ornek.local` şifre `DemoOkul2026!`, full_name "Demo Veli" → `organization_members` role `parent`. Guardian: `90000000-9999-0000-0000-000000000201` (org, user_id=…0003, full_name 'Demo Veli', email 'demo-veli@ornek.local', phone) + `child_guardians`: Elif VE Can'a bağ (relation 'anne', is_primary true / false) — çoklu-çocuk seçicisi yerelde görünsün. Veri: Elif'e BUGÜN tarihli YAYIMLANMIŞ daily_report (mood 'happy', meals jsonb, teacher_note) + bugünkü attendance (present) + 3 invoice (Elif: paid + pending + overdue — farklı aylar) + 1 payment (paid faturaya) + consents (Elif: photo granted panel, kvkk_aydinlatma granted paper). Idempotens: mevcut seed deseni (`on conflict do nothing` / `where not exists`).
- [ ] **Adım 2:** `npx supabase db reset` hatasız + curl giriş dumanı (demo-veli) `access_token` döner + psql ile `select public.current_guardian_child_ids()` veli JWT'siyle 2 id döndürür (pgTAP koşusu da yeşil kalır).
- [ ] **Adım 3: Commit:** `chore(seed): demo veli hesabı + guardian bağı + portal örnek verisi (karne/aidat/rıza)`

### Görev 4: Rol-bazlı menü + veli yönlendirmesi

**Files:**
- Modify: `apps/web/src/components/layout/sidebar.tsx` (parent dalı)
- Modify: `apps/web/src/routes/guards.tsx` (+`RequireStaff`), `apps/web/src/routes/router.tsx`
- Test: `apps/web/tests/ui/sidebar.test.tsx`, `apps/web/tests/routes/guards.test.tsx` (mevcut guard test dosyası neyse)

**Interfaces:**
- Consumes: `useOrganization().organization.role` (mevcut). Produces: parent'ta sidebar yalnız "Veli Portalı & Durum"; `RequireStaff` guard'ı (parent → `/portal/parent` redirect).

- [ ] **Adım 1 (kırmızı):** sidebar testine: role=parent mock'uyla YALNIZ "Veli Portalı & Durum" görünür (kategoriler + Genel Durum + Öğretmen Portalı GÖRÜNMEZ; footer profil kartı + tema düğmesi + telif DURUR). Guard testine: parent AppShell'de `/attendance`'a girince `/portal/parent`'a yönlenir; `/settings/profile`'a girebilir; teacher `/attendance`'a girebilir.
- [ ] **Adım 2:** `sidebar.tsx`: `rol === 'parent'` ise `portalOgeleri` yalnız `/portal/parent` öğesi, `kategoriler = []` (İlkadım `rolePermissions['Veli']=['parent_portal']` birebir; yorumda belirt). `guards.tsx`: `RequireStaff` — `useOrganization` rolü `parent` ise `<Navigate to="/portal/parent" replace/>`, değilse `<Outlet/>` (yükleniyor durumunda mevcut guard'ların iskelet deseni). `router.tsx`: AppShell children'ı ikiye böl — parent-erişilebilir (`/portal/parent`, `/settings/profile`) doğrudan; kalan TÜM rotalar `{ element: <RequireStaff/>, children: [...] }` altına (rota path'leri DEĞİŞMEZ, yalnız ağaç sarmalanır; yorumla belgele).
- [ ] **Adım 3:** Yeşil + tam `npm run test`.
- [ ] **Adım 4: Commit:** `feat(guard): veli yalnız portalı görür — rol-bazlı menü + RequireStaff yönlendirmesi`

### Görev 5: Çocuk detayında "Portala davet et"

**Files:**
- Modify: çocuk detayının veli bölümü (`git grep -ln "guardian" apps/web/src/routes/children apps/web/src/features/children` ile bul) + ilgili feature api dosyası
- Test: mevcut çocuk-detay test dosyasına ekle

**Interfaces:**
- Consumes: Görev 2 `create_parent_invitation` ({invitation_id, token} jsonb). Davet linki biçimi ve panoya kopyalama deseni: personel davetlerinin members ekranındaki mevcut kalıbı (`git grep -n "invite" apps/web/src/routes/settings/members.tsx apps/web/src/features/staff` — link kurgusu `/invite/<token>` + toast).

- [ ] **Adım 1 (kırmızı):** detay testinde: e-postalı+bağsız guardian satırında "Portala davet et" butonu VAR; tıklanınca rpc mock'u çağrılır ve davet linki kopyalama toast'ı görünür; e-postasız guardian'da buton disabled + açıklama; `user_id` bağlı guardian'da "Portal ✓ bağlı" rozeti (Badge success) ve buton YOK.
- [ ] **Adım 2:** api: `createParentInvitation(orgId, guardianId)` → `supabase.rpc('create_parent_invitation', ...)`; hata eşlemesi mevcut hata-sözlüğü kalıbıyla (`zaten_bagli`/`davet_zaten_var` Türkçe mesajlar messages.ts'e). UI: guardian satırına eylem + rozet; davet linki `${location.origin}/invite/${token}` panoya (staff kalıbı AYNEN).
- [ ] **Adım 3:** Yeşil + tam koşu. **Adım 4: Commit:** `feat(davet): çocuk detayından veli portal daveti (link kopyalama + durum rozeti)`

### Görev 6: Portal iskeleti — banner + çocuk seçici + künye + Yakında mini-kartları + okul iletişim

**Files:**
- Create: `apps/web/src/features/parent-portal/api.ts`, `.../messages.ts`, `.../components/{portal-banner.tsx, cocuk-secici.tsx, kunye-karti.tsx, yakinda-mini-kart.tsx, okul-iletisim-karti.tsx}`
- Create: `apps/web/src/routes/portal/parent.tsx` (gerçek sayfa; router'daki YakindaPage satırı bununla değişir)
- Test: `apps/web/tests/routes/parent-portal.test.tsx`

**Interfaces:**
- Produces: `useVeliCocuklari()` → `{ cocuklar: VeliCocuk[], ... }` (`VeliCocuk = { id, firstName, lastName, birthDate, gender, className: string|null, teacherNames: string[], allergies: string|null, medicalNotes: string|null }` — children + classes + class_teachers join, RLS süzer) · `SeciliCocukContext` (id + setter; `localStorage['anaokulu_veli_secili_cocuk']`, geçersiz id→ilk çocuk) · `YakindaMiniKart({ icon, baslik, aciklama })`. Görev 7-9 kartları bu context'i tüketir.
- Consumes: Görev 3 seed'i (yerel duman: 2 çocuk), Görev 4 guard'ı.

- [ ] **Adım 1 (kırmızı):** route testi — veli mock'uyla: banner "Hoş Geldiniz, Demo Veli"; 2 çocukta seçici görünür, tek çocukta görünmez; seçim localStorage'a yazılır; künye kartında ad + "Kura Bekliyor" (class'sız) VE şube+öğretmen (class'lı) varyantları; sağlık bloğu yalnız doluysa; 8 Yakında mini-kartı (Mesajlar/Medya/Etkinlikler/Servis/İlaç/Gelişim/QR/Bildirim) başlıklarıyla; Okul İletişim kartında org telefonu; children boşsa "öğrenci bulunamadı" tek uyarı kartı; yüklenirken iskelet.
- [ ] **Adım 2:** Bileşenleri yaz — yerleşim/sınıflar plan başındaki "Kaynak envanteri"nden; banner degrade `bg-gradient-to-r from-natural-accent to-natural-sage` + `rounded-3xl` + beyaz metin (`text-sidebar-foreground` DEĞİL — banner sidebar değil: `text-natural-surface-raised` de değil; DOĞRUSU: banner metni için `text-white` YASAK → degrade üstü metin `text-natural-beige` kullanılamaz... KARAR: banner metin rengi token'ı `--color-natural-on-accent: #FFFFFF` app.css'e eklenir (açık+koyu aynı), tokens.test'e satır eklenir — degrade üstü metin İçin tek meşru yol). Seçici `components/ui` Select. Okul İletişim: `useOrganization`'daki org nesnesinde phone/address YOKSA `organizations` tek-satır select'i api.ts'e (`.select('phone,address,city')`).
- [ ] **Adım 3:** Router: `/portal/parent` gerçek sayfaya bağlanır (lazy, `suspended`), YakindaPage import'u kalan rotalar için DURUR. Yeşil + tam koşu + `npm run build && npm run check:bundle` (sayfa lazy — entry artmamalı).
- [ ] **Adım 4: Commit:** `feat(portal): veli portal iskeleti — banner+seçici+künye+Yakında mini-kartları+okul iletişim (4ff0a4c şablonu)`

### Görev 7: Karne + Duyurular kartları

**Files:**
- Create: `.../components/{karne-karti.tsx, duyurular-karti.tsx}`; api.ts'e `useVeliKarne(childId, date)` (daily_reports tek satır + attendance aynı gün) ve `useVeliDuyurular()` (published son 5)
- Modify: `apps/web/src/routes/portal/parent.tsx`
- Test: `parent-portal.test.tsx`'e

- [ ] **Adım 1 (kırmızı):** karne — bugün raporu varsa mood/yemek/uyku/etkinlik/öğretmen-notu render + yoklama rozeti "Geldi"; rapor yoksa boş durum "Bu tarih için karne yayımlanmadı"; tarih değişince yeni sorgu (mock assert). Duyurular — 5 kayıt başlık+tarih; boşsa boş durum.
- [ ] **Adım 2:** Bileşenler — mood/meal/yoklama etiket sözlükleri messages.ts'te (happy=Mutlu, all=Hepsini yedi, present=Geldi...; `reports`/`attendance` feature messages'larında varsa ORADAN import et, kopyalama). Tarih seçici: mevcut DatePicker (fees'teki "Bugün" önekli kalıp). Öğretmen notu balonu `rounded-2xl bg-natural-cream p-4`.
- [ ] **Adım 3:** Yeşil + tam koşu. **Adım 4: Commit:** `feat(portal): günlük gelişim karnesi + duyurular kartları`

### Görev 8: Aidat kartı

**Files:**
- Create: `.../components/aidat-karti.tsx`; api.ts'e `useVeliAidat(childId)` (child'ın silinmemiş invoices'ları, due_date artan)
- Test: `parent-portal.test.tsx`'e

- [ ] **Adım 1 (kırmızı):** 3 faturalı mock: grid'de ay hücreleri (Eyl…Ağu — akademik yıl sırası; hücre etiketi `Intl` "MMM yyyy"), durumlar Ödendi/Bekliyor/Gecikti rozetleriyle (`paid`→success, `pending|partial`→warning, `overdue`→danger, `cancelled` gösterilmez); üstte "Bekleyen toplam: ₺X" (pending+partial+overdue toplamı, `Intl.NumberFormat('tr-TR',{style:'currency',currency:'TRY'})` — mevcut fees para-biçim yardımcısı varsa ONU kullan); faturasız ay hücresi soluk "—"; hiç fatura yoksa boş durum; "Ödemeler okul yönetimince işlenir" notu.
- [ ] **Adım 2:** Bileşen (grid sınıfları envanterden) + api. Ödeme butonu/EFT bloğu YOK (spec).
- [ ] **Adım 3:** Yeşil + tam koşu. **Adım 4: Commit:** `feat(portal): aidat durumu kartı — akademik yıl grid'i (salt-okunur)`

### Görev 9: KVKK kartı + personel "Veli Talepleri"

**Files:**
- Create: `.../components/kvkk-karti.tsx`; api.ts'e `useVeliRizalar(childId)`, `useVeliTalepler()`, `createKvkkRequest(...)`, `veriPaketiIndir(childId)` (velinin RLS-görünür verisi: künye+karne listesi+yoklama+faturalar+rızalar → JSON Blob download `veri-paketi-<tarih>.json`)
- Modify: `apps/web/src/routes/settings/privacy.tsx` (+"Veli Talepleri" bölümü); privacy feature api'sine `useKvkkTalepleri()` + `resolveKvkkRequest(...)`
- Test: `parent-portal.test.tsx` + mevcut privacy test dosyası

- [ ] **Adım 1 (kırmızı):** veli tarafı — rıza rozetleri (photo=Verildi/Verilmedi, kanal etiketi); "Verilerimi İndir" tıklamada Blob-download mock'u; talep formu (tür Select silme/düzeltme + not textarea) → rpc mock; bekleyen talep varken form kapalı + bilgi; taleplerim listesi durum rozetli. Personel tarafı — bekleyen talepler listelenir; "İşle/Reddet" diyalogda sonuç notu ZORUNLU (boşsa buton disabled); onayda rpc çağrılır.
- [ ] **Adım 2:** Bileşenler + api (hata sözlüğü: `zaten_var` "Bu çocuk için bekleyen aynı türde talep var"). Privacy ekranı bölümü org.privacy izniyle zaten korunuyor.
- [ ] **Adım 3:** Yeşil + tam koşu. **Adım 4: Commit:** `feat(kvkk): veli veri-hakları kartı (rıza/indirme/talep) + yönetici talep işleme`

### Görev 10: E2E — veli daveti uçtan uca

**Files:**
- Create: `apps/web/e2e/veli-portal.spec.ts` (mevcut e2e kurulum fixture'larını AYNEN kullan — `apps/web/e2e/kurulum.ts` desenleri)

- [ ] **Adım 1:** Senaryo: admin girişi → çocuk detayı → veliye e-posta ata (form yoksa API'yle guardian e-postası seed'den) → "Portala davet et" → linki yakala → YENİ browser context: linkle kayıt/giriş → kabul → `/portal/parent`'a düşer → banner + künye görünür → sidebar'da TEK öğe → `/attendance`'a gitmeyi dene → portal'a yönlenir. (Kurulum maliyeti yüksekse fixture'ın hazır org'unu kullan; seed'e bağımlılık YOK — e2e kendi verisini kurar, mevcut spec'lerin deseni neyse o.)
- [ ] **Adım 2:** `npx playwright test veli-portal` yerel stack'le yeşil; süreyi rapora yaz.
- [ ] **Adım 3: Commit:** `test(e2e): veli daveti→kabul→portal→izolasyon dumanı`

### Görev 11: Doküman senkronu + tam kapı

**Files:**
- Modify: `teknik-mimari.md` (§7 guardian köprüsü + kvkk_requests · §9.7 veli menüsü/rol-bazlı daraltma · §11 rota tablosu `/portal/parent` gerçek · §19 karar satırları) · üst spec D1 bölümüne detay-spec bağlantısı

- [ ] **Adım 1:** §19'a (2026-08-05): aidat-D1 · KVKK-tam-D1 · Yakında-mini-kart · `natural-on-accent` token kararı (Görev 6'da eklendiyse). §7: davet→kabul→user_id köprüsü şeması; kvkk_requests tablo satırı. §9.7: veli menü kuralı (İlkadım `['parent_portal']` birebir).
- [ ] **Adım 2: TAM KAPI:** `npm run test` + `npm run build` + `npm run check:bundle` + `npm run check:headers` (apps/web) · kökten pgTAP tamamı · `npx playwright test` (veli-portal dahil koşabilenler). Sayılar rapora.
- [ ] **Adım 3: Commit:** `docs(mimari): Dalga 1 senkronu — guardian köprüsü, veli menüsü, kvkk_requests, §19 kararları`

---

## Görev sırası ve bağımlılıklar

1 → 2 → 3 (şema→RPC→seed, hepsi DB) → 4 (guard, bağımsız) → 5 (2'ye bağlı) → 6 (3+4'e bağlı) → 7, 8, 9 (6'ya bağlı; kendi aralarında bağımsız AMA aynı dosyalara dokundukları için SIRAYLA) → 10 (5+6'ya bağlı) → 11 en son.

## Kapsam dışı hatırlatması

Kartla ödeme/makbuz/otomatik ödeme · FCM · AI tavsiye · QR kartı · mesaj/medya/etkinlik (D2) · ilaç/gelişim (D3) · servis (D4) · organizations'a YENİ iletişim kolonu · velinin rıza girmesi.
