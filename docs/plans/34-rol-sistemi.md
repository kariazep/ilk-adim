# G34 — Rol Sistemi Düzeltmeleri Uygulama Planı

> **Ajanlar için:** superpowers:subagent-driven-development ile görev-görev uygulanır
> (Fable→Opus→Sonnet zinciri, en fazla 3 eş zamanlı ajan). Adımlar `- [ ]` işaretli.

**Hedef:** G34 rol denetiminin (spec: `docs/audit/34-rol-sistemi.md`) onaylı bulgularını
dört fazda kapatmak: davranış düzeltmeleri (A), bekçi/guard sertleştirme (B), doküman
senkronu (C), sadeleşme (D). ROL SİLİNMEZ — 5 rol + platform_admin bayrağı aynen kalır.

**Onaylı kullanıcı kararları (2026-08-24):**
- **K-G34-1 (F3):** accounting fatura ÜRETİR ve İPTAL eder — `generate_invoices` +
  `cancel_invoice` kapıları `org.admin` → `fees.manage` (K-B1 `record_payment` emsali).
- **K-G34-2 (F13):** dekont silme = yükleyen veli VEYA owner/admin (manage-media emsali);
  accounting silemez.
- **K-G34-3 (F12):** `invitations_role_check` daraltılır → `admin/teacher/accounting/parent`
  (owner çıkar). `organization_members_role_check` DEĞİŞMEZ (owner üyeliği meşru).
- Rol silme/birleştirme YOK (F19/F20 RED gerekçeleri spec §3).

**Mimari:** Yetki matrisinin kendisi (rol kümeleri) DEĞİŞMİYOR — yalnız matris-dışı
kalmış kapılar matrise bağlanıyor, eksik guard katmanı ekleniyor, dokümantasyon koda
eşitleniyor. RPC değişikliklerinde repo kalıbı: SON tanım gövdesi AYNEN kopyalanır,
yalnız hedef satır değişir; her migration başına rollback SQL yorumu.

**Stack:** Supabase migrations (plpgsql) + pgTAP · Deno Edge Functions · React/vitest.

## Global Kısıtlar

- Yeni migration damgaları `20260826100000`'den BÜYÜK; bu plan `20260827100000`'den
  başlayan ardışık damgalar kullanır. Her migration başına `-- GERİ ALMA:` bloğu.
- RPC guard kalıbı daima `coalesce(public.current_role(org), '')` (fail-closed, §4.3).
- `public.current_role(...)` HER ZAMAN şema-nitelikli + parantezli.
- Matris rol KÜMELERİ değişmediğinden `permissions.ts` / `permissions-bekci.test.ts` /
  `43_role_can.sql` fikstür DEĞERLERİ bu planda DEĞİŞMEZ (yalnız yorum eklenir).
- Commit tipi sözlüğü: `feat|fix|docs|test|refactor|chore`; gövde Türkçe; trailer
  `Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>`. Her görev kendi commit'i,
  doğrudan `dev` üzerinde, temiz ağaçla başlanır.
- Her görev sonunda: ilgili test komutu + `apps/web` içinde `npm run build` yeşil.
- pgTAP koşumu: yerel Supabase (`npx supabase test db`). Yeni pgTAP dosya numarası
  mevcut en büyük numaradan sonra seçilir (yazım anında `ls supabase/tests/database/`
  ile doğrula; plan `60_` varsayar).
- UI metni hardcode edilmez (i18n); bu planda yeni UI metni YOK (guard yönlendirmesi
  mevcut sayfalara gider).

---

## FAZ A — Davranış düzeltmeleri

### Görev A1: accounting hatırlatma akışını tamamla (F2)

**Dosyalar:**
- Create: `supabase/migrations/20260827100000_g34_log_communication_muhasebe.sql`
- Test: `supabase/tests/database/60_g34_roller.sql` (yeni dosya, bu fazın ortak pgTAP'ı)

**Arayüz:** `log_communication(p_org, p_type, p_action, p_title, p_target, p_count, p_location)`
imzası DEĞİŞMEZ (`create or replace` yeterli, DROP YOK).

- [ ] **Adım 1 — Başarısız pgTAP testini yaz:** `60_g34_roller.sql` aç (dosya başı:
  standart fikstür kalıbı — mevcut `43_role_can.sql` ve muhasebe testlerindeki org+üye
  kurulum kalıbını AYNEN kullan; accounting üyesi + aktif abonelik fikstürü şart).
  Test 1: accounting olarak `select log_communication(:org, 'hatirlatma', 'kopyalandi',
  'Test', 'Veli X', 1)` → `lives_ok` beklenir. Test 2 (negatif koruma): parent olarak
  aynı çağrı → `throws_ok 'yetkisiz'`.
- [ ] **Adım 2 — Koş, KIRMIZI gör:** `npx supabase test db` → Test 1 FAIL
  (`yetkisiz` fırlar — kapı henüz `org.staff`).
- [ ] **Adım 3 — Migration'ı yaz:** `20260812120000_g20_lokasyon_rpc_damga.sql:1293-1369`
  arasındaki `log_communication` SON tanım gövdesini AYNEN kopyala (7 parametreli imza,
  DROP satırı ALINMAZ); YALNIZ ÜÇ KAPI 1 bloğunu değiştir:

```sql
  -- ÜÇ KAPI 1: Rol — G34 (F2): org.staff VEYA reminders.use. Muhasebe
  -- /reminders/manual'da ürettiği hatırlatmanın iletişim kaydını YAZABİLMELİ
  -- (K-B1 record_payment emsali); communication_logs SELECT'i zaten
  -- reminders.use ile açıktı (20260812110000:379) — okuma/yazma simetrisi kurulur.
  if not ( public.role_can(v_role, 'org.staff')
        or public.role_can(v_role, 'reminders.use') ) then
    raise exception 'yetkisiz';
  end if;
```

  Dosya başına GERİ ALMA yorumu: "önceki gövdeyi 20260812120000:1293-1369'dan geri
  kopyala (kapı yalnız org.staff)".
- [ ] **Adım 4 — Koş, YEŞİL gör:** `npx supabase db push` (yerel) sonrası
  `npx supabase test db` → iki test PASS.
- [ ] **Adım 5 — Commit:** `fix(finans): muhasebe iletişim kaydı yazabilsin (G34 F2)`

### Görev A2: fatura üret/iptal kapılarını fees.manage'e aç (K-G34-1 / F3)

**Dosyalar:**
- Create: `supabase/migrations/20260827110000_g34_fatura_muhasebe.sql`
- Modify (test): `supabase/tests/database/60_g34_roller.sql`

**Arayüz:** `generate_invoices(p jsonb)` / `cancel_invoice(p jsonb)` imzaları değişmez.

- [ ] **Adım 1 — Başarısız test:** 60 dosyasına ekle — accounting olarak
  `generate_invoices` çağrısı (fikstürde fee_plan + çocuk şart; `20260808130000`'in
  kendi pgTAP emsalindeki fikstürü kopyala) → `lives_ok`; accounting olarak
  `cancel_invoice` (bekleyen fatura üzerinde) → `lives_ok`; teacher ile ikisi de
  `throws_ok 'yetkisiz'`.
- [ ] **Adım 2 — Koş, KIRMIZI gör** (accounting `yetkisiz` alır).
- [ ] **Adım 3 — Migration:** iki fonksiyonun SON tanımlarını AYNEN kopyala —
  `generate_invoices`: `20260808130000_merkez_rpc_uyelik.sql:585`'ten;
  `cancel_invoice`: `20260812140000_g20_lokasyon_yetki.sql:970`'ten. Her ikisinde
  YALNIZ Kapı 1 satırı:

```sql
  -- Kapı 1: yetkisiz — G34 (F3, kullanıcı kararı K-G34-1): org.admin →
  -- fees.manage. record_payment K-B1 emsali (20260825130000:475): muhasebe
  -- fatura dönemini kendisi açar/iptal eder. Ekran zaten fees.manage kapılı
  -- (routes/fees/index.tsx:85) — "görüp yapamama" tutarsızlığı kapanır.
  if not public.role_can(coalesce(public.current_role(v_org), ''), 'fees.manage') then
    raise exception 'yetkisiz';
  end if;
```

  GERİ ALMA yorumu: iki gövdeyi kaynak satırlarından geri kopyala (org.admin).
- [ ] **Adım 4 — Koş, YEŞİL gör.**
- [ ] **Adım 5 — Commit:** `feat(finans): muhasebe fatura uretir/iptal eder (G34 F3, K-G34-1)`

### Görev A3: dekont silme kuralı — veli VEYA owner/admin (K-G34-2 / F13)

**Dosyalar:**
- Modify: `supabase/functions/manage-payment-receipts/index.ts` (handleDelete, ~308-344
  + import bloğu)

**Arayüz:** EF `delete` aksiyonu; dış sözleşme değişmez (`{ ok: true }` / hata kodları).

- [ ] **Adım 1 — Değişikliği yaz:** dosya başına import ekle:
  `import { ROL_KUMELERI, rolGecerli } from '../_shared/roller.ts';`
  `resolveRole` yardımcısını `manage-attendance-alerts/index.ts:167-177`'den AYNEN
  kopyala (userClient + organization_members RLS okuması). `handleDelete` içinde
  select'i genişlet ve rol kuralını ekle:

```ts
  const { data: receipt, error: receiptError } = await userClient
    .from('payment_receipts')
    .select('id, status, organization_id, submitted_by')
    .eq('file_path', body.path as string)
    .maybeSingle();
  if (receiptError || !receipt) return err('yetkisiz');
  const typedReceipt = receipt as {
    id: string; status: string; organization_id: string; submitted_by: string;
  };
  if (typedReceipt.status !== 'bekliyor') return err('gecersiz_durum');

  // G34 (F13, kullanıcı kararı K-G34-2) — manage-media delete emsali
  // (manage-media/index.ts:528-530): silme yalnız YÜKLEYEN VELİ ya da
  // owner/admin. RLS-görünürlüğü tek başına yetki DEĞİLDİR — accounting
  // satırı görür (payment_receipts_staff_select) ama veli beyan-kanıtını
  // SİLEMEZ.
  const role = await resolveRole(userClient, typedReceipt.organization_id, user.id);
  const isOwnerOrAdmin = rolGecerli(role, ROL_KUMELERI.adminler);
  const isUploader = typedReceipt.submitted_by === user.id;
  if (!isOwnerOrAdmin && !isUploader) return err('yetkisiz');
```

  Mevcut soft-delete + storage.remove blokları AYNEN kalır.
- [ ] **Adım 2 — Tip/derleme kontrolü:** `deno check supabase/functions/manage-payment-receipts/index.ts`
  (yerelde deno yoksa: Opus kod incelemesi zorunlu adım olarak işaretlenir).
- [ ] **Adım 3 — Davranış doğrulaması:** veli portalından kendi bekleyen dekontunu
  silme akışı değişmedi (isUploader yolu); personel tarafında delete çağrısı yalnız
  veli portalında var (`parent-portal/api.ts:613`) — regresyon yüzeyi dar. Yerel duman
  🔒 kullanıcı adımı olarak rapora not edilir.
- [ ] **Adım 4 — Commit:** `fix(dekont): silme yalniz yukleyen veli veya owner/admin (G34 F13, K-G34-2)`

### Görev A4: davet CHECK daraltma (K-G34-3 / F12)

**Dosyalar:**
- Create: `supabase/migrations/20260827120000_g34_davet_check_daraltma.sql`
- Modify (test): `supabase/tests/database/60_g34_roller.sql`

- [ ] **Adım 1 — Ön kontrol sorgusunu migration'a göm:** legacy `role='owner'` davet
  satırı varsa migration bilinçli DURMALI (sessiz veri kaybı yok):

```sql
-- G34 (F12, kullanıcı kararı K-G34-3): invitations_role_check 5 rolden 4'e
-- daraltılır — owner HİÇBİR akışta davet edilmez (owner yalnız self-signup,
-- teknik-mimari §5.3; RPC beyaz listesi 20260808180000:52 zaten 3 staff rolü,
-- veli akışı 'parent' yazar). organization_members_role_check DEĞİŞMEZ.
-- GERİ ALMA:
--   alter table invitations drop constraint invitations_role_check;
--   alter table invitations add constraint invitations_role_check
--     check (role in ('owner','admin','teacher','parent','accounting')) not valid;
--   alter table invitations validate constraint invitations_role_check;
do $$
begin
  if exists (select 1 from invitations where role = 'owner') then
    raise exception 'g34_on_kosul: role=owner davet satiri var — elle incele';
  end if;
end $$;

alter table invitations drop constraint invitations_role_check;
alter table invitations
  add constraint invitations_role_check
  check (role in ('admin','teacher','parent','accounting'))
  not valid;
alter table invitations validate constraint invitations_role_check;
```

- [ ] **Adım 2 — pgTAP:** 60 dosyasına `throws_ok` testi — `role='owner'` insert
  denemesi CHECK ihlaliyle düşer (`23514`); `role='accounting'` insert yaşar.
- [ ] **Adım 3 — Koş, YEŞİL gör** (`npx supabase test db`).
- [ ] **Adım 4 — Commit:** `fix(davet): invitations CHECK owner'i dislar (G34 F12, K-G34-3)`

---

## FAZ B — Bekçi + guard sertleştirme

### Görev B1: EF rol aynası bekçi testi (F1)

**Dosyalar:**
- Create: `apps/web/tests/shared/roller-bekci.test.ts`

- [ ] **Adım 1 — Testi yaz:**

```ts
import { describe, expect, it } from 'vitest';
import { PERMISSIONS } from '@shared/permissions';
// EF aynası — apps/web dışından relative import (Deno'ya özgü sözdizimi yok,
// saf TS sabiti). Vitest çözümleyemezse fallback: dosyayı fs ile oku ve
// ROL_KUMELERI bloğunu JSON.parse'a çevirerek karşılaştır (firebase-guard
// testi dosya-okuma emsali).
import { ROL_KUMELERI } from '../../../../supabase/functions/_shared/roller';

// KAYMA BEKÇİSİ (G34 F1): roller.ts 'KAVRAMSAL senkron' beyanı artık
// TEST ALTINDA — permissions-bekci.test.ts'in EF kardeşi. Küme değişirse
// permissions.ts + 43_role_can.sql + roller.ts AYNI commit'te değişir.
describe('ROL_KUMELERI kayma bekçisi', () => {
  it('adminler = org.admin aynası', () => {
    expect([...ROL_KUMELERI.adminler]).toEqual([...PERMISSIONS['org.admin']]);
  });
  it('personel = org.staff aynası', () => {
    expect([...ROL_KUMELERI.personel]).toEqual([...PERMISSIONS['org.staff']]);
  });
  it('adminlerVeMuhasebe = fees.manage aynası', () => {
    expect([...ROL_KUMELERI.adminlerVeMuhasebe]).toEqual([...PERMISSIONS['fees.manage']]);
  });
});
```

- [ ] **Adım 2 — Koş:** `npm run test -- roller-bekci` → 3 PASS (import çözülmezse
  fallback'e geç, testin ÖZÜ aynı kalır).
- [ ] **Adım 3 — Commit:** `test(yetki): EF rol aynasina kayma bekcisi (G34 F1)`

### Görev B2: accounting rota guard'ı (F4)

**Dosyalar:**
- Modify: `apps/web/src/routes/guards.tsx` (RequireStaff'ın altına yeni guard)
- Modify: `apps/web/src/routes/router.tsx:349-470` (RequireStaff çocuklarını iki gruba ayır)

**Arayüz:** Üretilen: `RequireNotAccounting()` (Outlet döner ya da `/`'a yönlendirir).
Sayfa-içi mevcut `role==='accounting'` kontrolleri SÖKÜLMEZ (derinlemesine savunma).

- [ ] **Adım 1 — Guard'ı yaz** (`guards.tsx`, RequireStaff'ın hemen altına):

```tsx
// G34 (F4) — muhasebe MERKEZİ rota kapısı: RequireStaff yalnız parent'ı
// eler; accounting'in personel sayfalarından dışlanması bugüne dek 10 ayrı
// sayfada elle tekrarlanıyordu (unutulursa sessiz giriş). Bu guard dışlamayı
// TEK noktaya alır; sayfa-içi kontroller derinlemesine savunma olarak KALIR.
// Yönlendirme '/' — dashboard accounting için zaten daraltılmış içerik sunar.
// Gerçek veri kapısı HER ZAMAN RLS'tir; bu guard yalnız UI katmanıdır.
export function RequireNotAccounting() {
  const { status, organization } = useOrganization();
  if (status === 'loading') return <FullPageLoading />;
  if (organization?.role === 'accounting') return <Navigate to="/" replace />;
  return <Outlet />;
}
```

- [ ] **Adım 2 — router.tsx'i yeniden grupla:** `RequireStaff` çocukları ikiye ayrılır.
  DOĞRUDAN kalanlar (accounting erişir): `index` (dashboard), `/children` (dar liste),
  `/fees`, `/fees/plans`, `/fees/receipts`, `/finance/analytics`, `/reminders/manual`,
  `/reminders/rules` (redirect), `/settings` (index kendi izin yönlendirmesini yapar).
  KALAN TÜM rotalar (children/new-edit-detail, classes*, attendance*, reports*,
  announcements*, lottery*, assistant, portal/teacher, documents, health, staff, leave,
  transport, messages, calendar, branches, settings/organization-members-subscription-
  privacy-locations-bulletins-attendance-alerts-prereg, ozet/*) yeni
  `{ element: <RequireNotAccounting />, children: [...] }` bloğuna taşınır — path'ler
  ve sıra DEĞİŞMEZ, yalnız bir sarmalayıcı eklenir.
- [ ] **Adım 3 — Regresyon kapısı testi:** mevcut router/guard test kalıbı varsa
  (grep `RequireStaff` apps/web/tests) aynı kalıpla `RequireNotAccounting` testi ekle:
  accounting rolü `/staff`'a gidince `/`'a düşer; owner aynı rotada kalır. Kalıp yoksa
  vitest + createMemoryRouter ile guard'ı izole test et.
- [ ] **Adım 4 — Koş:** `npm run test` + `npm run build` yeşil.
- [ ] **Adım 5 — Commit:** `fix(yetki): muhasebe dislama tek merkezi rota guardina indi (G34 F4)`

### Görev B3: consent RPC'sini matrise bağla + literal-policy bekçisi (F22)

**Dosyalar:**
- Create: `supabase/migrations/20260827130000_g34_consent_rpc_matris.sql`
- Modify (test): `supabase/tests/database/60_g34_roller.sql`

- [ ] **Adım 1 — Migration:** `get_org_health_consent_status` SON tanımını
  (`20260812130000_g20_lokasyon_okuma.sql:441-479`) AYNEN kopyala; yalnız kapı satırı:

```sql
  -- Kapı: G34 (F22) — literal üçlü role_can'a bağlandı (org.staff =
  -- owner/admin/teacher, davranış BİREBİR aynı; aynı dosyanın kardeş
  -- RPC'leri zaten role_can kullanıyordu).
  if not public.role_can(v_role, 'org.staff') then
    raise exception 'yetkisiz';
  end if;
```

  (GERİ ALMA: kaynak satırlardaki `v_role not in ('owner','admin','teacher')` guard'ı.)
- [ ] **Adım 2 — Literal-policy bekçisi (pgTAP):** 60 dosyasına donmuş-sayım testi:

```sql
-- G34 (F22) — LİTERAL POLİCY BEKÇİSİ: role_can MERKEZİNDEN geçmeyen
-- (tanımında literal 'owner'/'admin' geçen) policy sayısı DONDURULDU.
-- Yeni bir literal policy eklenirse bu test KIRMIZI olur — bilinçliyse
-- sayı AYNI commit'te güncellenir (permissions-bekci istisna kalıbı).
select is(
  (select count(*)::int from pg_policies
    where schemaname = 'public'
      and (coalesce(qual,'') || coalesce(with_check,'')) ~ '''(owner|admin)'''
      and (coalesce(qual,'') || coalesce(with_check,'')) !~ 'role_can'),
  <UYGULAMA ANINDA ÖLÇÜLen SAYI>,  -- Sonnet: önce sorguyu çalıştır, gerçek sayıyı yaz
  'role_can dışı literal policy sayısı donduruldu (G34)'
);
```

  (`<...>` yer tutucusu uygulama adımında ZORUNLU olarak gerçek sayıyla değiştirilir —
  test sayı yazılmadan commit'lenemez.)
- [ ] **Adım 3 — Koş, YEŞİL gör.**
- [ ] **Adım 4 — Commit:** `refactor(yetki): consent RPC matrise baglandi + literal policy bekcisi (G34 F22)`

---

## FAZ C — Doküman senkronu (davranış değişikliği SIFIR)

### Görev C1: teknik-mimari.md §5 rol bölümü koda eşitlenir (F5, F7, F11, F6, F12, F18)

**Dosyalar:**
- Modify: `teknik-mimari.md` §5.1 (satır ~383-392), §5.2 sonu (~445), §5.3 (~449),
  ekran envanteri `/subscription-expired` satırı (~3751)

- [ ] **Adım 1 — §5.1 tablo düzeltmeleri:**
  - `platform_admin` satırının "Rol" hücresi: `platform_admin` → `platform_admin (BAYRAK — rol değil)`
    ve açıklamasına ekle: "DB'de `organization_members.role`'de YOKTUR;
    `profiles.is_platform_admin` boolean bayrağıdır (F18)."
  - `admin` satırı "Ne yapar": "Owner'ın yaptığı her şey; abonelik ve owner silme hariç"
    → "Owner'ın operasyonel aynası (SQL matrisinde 31 anahtarın 29'u özdeş). İstisnalar
    §5.1.1 owner-only listesindedir — yalnız 'abonelik' DEĞİL."
  - `parent` satırı "Ne yapar" TAMAMEN değişir: "Kendi çocuğu: portal (10 alt-rota,
    canlı) + 8 yazma yolu (mazeret, dekont, rıza, KVKK talebi, mesaj, bülten-okundu,
    teslim-kişisi önerisi, davet kabulü). DB'de yetki rol kapısından değil VELİLİK
    BAĞINDAN gelir (guardian policy'leri rol sormaz); lokasyon filtresinden muaf
    ('veli kilidi')." (F11, F20)
- [ ] **Adım 2 — Yeni alt bölüm §5.1.1 "Owner-only tam listesi (G34 F5):"** madde madde:
  `org.subscription` (+ `request_subscription_upgrade`), `org.privacy` (save_legal_text /
  save_retention_policy / get_retention_summary / get_audit_entries / erişim-logu
  saklama-purge / purge_departed_children), owner rolü atama + owner üyesine dokunma
  yasağı + son-owner koruması, kampüs koşulsuz görünürlüğü (admin=atanan),
  manage-bulletin-photos lokasyon muafiyeti. Bilinçli istisnalar (F6): `resolve_kvkk_request`
  owner+admin (nav owner-only), `audit_log_select` SELECT'i admin'de (D4 kararı) —
  "DB kapısı UI'dan geniş, BİLİNÇLİ" notuyla.
- [ ] **Adım 3 — §5.2 sonuna "Yazar-rolü sapmaları (G34 F7)" bloğu:** matris anahtarı
  rol KÜMESİNİ verir; şu RPC'ler fiili yazarı DARALTIR: `log_medication` (yalnız
  teacher — health.manage owner/admin'i sekmeye sokar ama form kullandırmaz),
  `save/publish_development_report` (yalnız teacher), `send_message` (yalnız
  teacher|parent — owner/admin messages.center ile okur), `create_staff_leave`
  (teacher yalnız kendi kaydı). "Matris okuyucusu bu 4 sapmayı bilmeden owner/admin'in
  bu işleri yapabildiğini sanır" cümlesi aynen girer.
- [ ] **Adım 4 — §5.3 davet notu (F12 + K-G34-3):** "Davet kapısı ÜÇ katmandır:
  UI `STAFF_ROLES` (admin/teacher/accounting) → RPC beyaz listesi
  (`20260808180000:52`) → DB CHECK (G34'te `admin/teacher/accounting/parent`'a
  daraltıldı — owner daveti DB düzeyinde de imkânsız; veli daveti ayrı akıştır ve
  `role='parent'` yazar)."
- [ ] **Adım 5 — Ekran envanteri:** `/subscription-expired` satırındaki "owner,admin"
  rol hücresi → "tüm roller (guard rol ayrımı yapmaz)" (F22 doc kalemi).
- [ ] **Adım 6 — Commit:** `docs(mimari): rol bolumu koda esitlendi — owner-only listesi + yazar-rolu sapmalari (G34)`

### Görev C2: CLAUDE.md + bayat kod yorumları (F18, F10, F14)

**Dosyalar:**
- Modify: `CLAUDE.md` ("Bu Projeye Özel" → rol satırı)
- Modify: `packages/shared/src/permissions.ts` (expense.manage ~116-127 ve
  reminders.use ~128-135 yorumları)
- Modify: `supabase/functions/ai-assistant/index.ts:64` civarı başlık yorumu
- Modify: `supabase/functions/_shared/roller.ts:3-5` yorumu
- Modify: `supabase/functions/lottery-report/index.ts:1-2` başlık yorumu

- [ ] **Adım 1 — CLAUDE.md:** "Kullanıcı rolleri: yönetici, öğretmen, muhasebe, veli"
  → "Kullanıcı rolleri (5+1): owner=Kurucu, admin=Yönetici, teacher=Öğretmen,
  accounting=Muhasebe, parent=Veli + platform_admin bayrağı (rol değil; ürün sahibi,
  ayrı panel)".
- [ ] **Adım 2 — Yorum düzeltmeleri (davranış sıfır):** permissions.ts iki yorumdaki
  "owner/admin ikili" ifadeleri → "owner/admin/accounting üçlü (G03 Faz 2)";
  ai-assistant başlığındaki "chat İLE AYNI (owner/admin)" → "adminlerVeMuhasebe
  (owner/admin/accounting) — chat'ten FARKLI"; roller.ts "kablolama YOK" cümlesi →
  "finance-reminder EF kapısı bu kümeyi KULLANIR (Görev 12'de kablolandı)";
  lottery-report başlığı → "kapı RLS'te (lotteries_select: owner/admin) — §7.2b'deki
  'owner onaylar' cümlesi onay AKSİYONU içindir, tutanak ÜRETİMİ owner/admin'dir".
- [ ] **Adım 3 — Koş:** `npm run test -- permissions-bekci` (yorum değişikliği matris
  değerlerini bozmadı) + `npm run build`.
- [ ] **Adım 4 — Commit:** `docs(rol): CLAUDE.md 5+1 rol gercegi + bayat yorumlar duzeltildi (G34)`

---

## FAZ D — Sadeleşme

### Görev D1: ölü anahtar kablolaması + yalnız-UI belgeleme (F8)

**Dosyalar:**
- Create: `supabase/migrations/20260827140000_g34_upgrade_matrise_baglandi.sql`
- Modify: `packages/shared/src/permissions.ts` (yorum), `apps/web/tests/shared/permissions-bekci.test.ts` (yorum)
- Modify (test): `supabase/tests/database/60_g34_roller.sql`

- [ ] **Adım 1 — Migration:** `request_subscription_upgrade` SON tanımını
  (`20260804120000:26-47`) kopyala; kapı satırı:

```sql
  -- Kapı: G34 (F8) — literal 'owner' yerine matris anahtarı (davranış
  -- BİREBİR aynı: org.subscription = ['owner']). org.subscription artık
  -- SQL'de YAŞAYAN bir anahtardır.
  if not public.role_can(coalesce(public.current_role(v_org), ''), 'org.subscription') then
    raise exception 'yetkisiz';
  end if;
```

- [ ] **Adım 2 — pgTAP:** 60 dosyasına — admin `request_subscription_upgrade` →
  `throws_ok 'yetkisiz'`; owner → `lives_ok`.
- [ ] **Adım 3 — Yalnız-UI yorumları:** permissions.ts'te `child.view`,
  `assistant.use`, `attendance.history` satırlarına tek satır yorum: "G34 (F8): SQL
  matrisinde tanımlı ama hiçbir policy/RPC çağırmıyor — fiili kapı başka mekanizmada
  (children_select / EF ROL_KUMELERI / ekran sorgusu). YENİ kullanım eklenirse önce
  buradaki notu kaldır." Bekçi fikstüründeki summaries.view yorumuna paralel not.
  DEĞERLER DEĞİŞMEZ.
- [ ] **Adım 4 — Koş, YEŞİL gör** (pgTAP + vitest bekçiler).
- [ ] **Adım 5 — Commit:** `refactor(yetki): upgrade RPC matrise baglandi, yalniz-UI anahtarlar belgelendi (G34 F8)`

### Görev D2: personel köprü guard'ına accounting (F15)

**Dosyalar:**
- Create: `supabase/migrations/20260827150000_g34_kopru_accounting.sql`
- Modify (test): `supabase/tests/database/60_g34_roller.sql`

- [ ] **Adım 1 — Başarısız test:** accounting üyesinin user_id'siyle
  `save_staff_member` (owner olarak, `user_id` alanı accounting üyesini gösterir,
  position='idari') → `lives_ok` beklenir (bugün `gecersiz_girdi` fırlar).
- [ ] **Adım 2 — Migration:** `save_staff_member` SON tanımını
  (`20260812120000_g20_lokasyon_rpc_damga.sql` içindeki gövde, köprü bloğu ~888-909)
  AYNEN kopyala; yalnız rol listesi:

```sql
      and role in ('teacher', 'admin', 'owner', 'accounting')
```

  Üstündeki FİX TURU 1 yorumuna ek: "G34 (F15): accounting EKLENDİ — muhasebeci de
  bir personel kartına ('idari') köprülenebilmeli; 20260821130000 zaten accounting'in
  KENDİ staff satırını okumasını açmıştı (okuma açık / yazma-köprüsü kapalı çelişkisi
  kapandı). parent köprüsü KAPALI kalır (özgün gerekçe aynen geçerli)."
- [ ] **Adım 3 — Koş, YEŞİL gör.**
- [ ] **Adım 4 — Commit:** `fix(personel): muhasebe uyesi staff kartina koprulenebilir (G34 F15)`

### Görev D3: şoför eski köprüsünün sökümü — `service_routes.driver_staff_id` (F16)

**Dosyalar** (envanter — `grep -rn driver_staff_id`, docs/plans/audit dosyaları hariç):
- Create: `supabase/migrations/20260827160000_g34_sofor_eski_kopru_sokum.sql`
- Modify: `packages/shared/src/transport.ts`, `apps/web/src/features/transport/api.ts`
- Modify (test): `supabase/tests/database/39_service_routes.sql`, `54_drivers.sql`,
  `55_driver_rpc.sql`, `56_driver_rota.sql`, `supabase/seed.sql`
- Kaynak RPC son tanımları: `save_service_route` (`20260813130000_g21_sofor_rota_entegrasyon.sql:372-398`
  iki köprüyü de yazar), rota-sayım RPC'leri (`20260813160000`, `20260807100000`),
  `20260812120000` içindeki servis fonksiyonları — Sonnet uygulama başında grep
  çıktısındaki HER migration-dışı kullanımı listeler, Opus listeyi onaylar.

- [ ] **Adım 1 — Tutarlılık ön kontrolü (migration'ın başına):**

```sql
-- G34 (F16) — eski köprü sökümü ÖN KOŞULU: iki köprü AYRIŞMIŞSA dur.
-- (drivers.staff_id, backfill'in kendisinin kurduğu eşleme — 20260813110000)
do $$
begin
  if exists (
    select 1 from service_routes sr
    where sr.driver_staff_id is not null
      and (sr.driver_id is null
           or sr.driver_staff_id <> (select d.staff_id from drivers d where d.id = sr.driver_id))
  ) then
    raise exception 'g34_on_kosul: driver_staff_id/driver_id ayrismis satir var — elle incele';
  end if;
end $$;
```

  (Not: `drivers.staff_id` kolon adını Sonnet `20260813100000_g21_sofor_sema.sql`'den
  doğrular; farklıysa sorgu ona uyarlanır — amaç değişmez: iki köprü tutarlı mı.)
- [ ] **Adım 2 — RPC'lerden eski köprü yazımı çıkar:** grep listesindeki her RPC'nin
  SON tanımı kopyalanır, `driver_staff_id` okuyan/yazan satırlar çıkarılır (davranış
  `driver_id` üzerinden aynen sürer). Ardından `alter table service_routes drop column
  driver_staff_id;`. GERİ ALMA bloğu: kolonu geri ekle + `update ... set
  driver_staff_id = (select d.staff_id from drivers d where d.id = sr.driver_id)`.
- [ ] **Adım 3 — TS temizliği:** `transport.ts` ve `api.ts`'ten alan/parametre kaldır;
  `npm run build` + typecheck kırmızı kalmamalı (kullanan bileşen varsa derleyici
  gösterir — kapsam dışına taşan bileşen değişikliği gerekiyorsa DUR, Opus'a raporla).
- [ ] **Adım 4 — Testler:** 39/54/55/56 pgTAP dosyalarındaki driver_staff_id
  beklentileri driver_id'ye çevrilir; seed.sql güncellenir; `npx supabase test db`
  TAM PAKET yeşil (yalnız 60 değil — söküm yan etkisi taraması).
- [ ] **Adım 5 — Commit:** `refactor(servis): eski driver_staff_id koprusu sokuldu (G34 F16)`

### Görev D4: kapanış — rapor güncelleme + tam doğrulama

**Dosyalar:**
- Modify: `docs/audit/34-rol-sistemi.md` (sonuna "Uygulama kapanışı" bölümü)

- [ ] **Adım 1 — Tam paket doğrulama:** `npx supabase test db` (tüm pgTAP) +
  `apps/web`'de `npm run test` + `npm run lint` + `npm run build` — dördü de yeşil,
  çıktılar rapora özetlenir.
- [ ] **Adım 2 — Rapor kapanış bölümü:** hangi bulgu hangi commit'le kapandı
  (F2/F3/F13/F12/F1/F4/F22/F5/F7/F11/F18/F10/F14/F8/F15/F16), açık kalanlar
  (F6 bilinçli istisna olarak belgelendi; F17/F20/F21 düşük — bilinçli erteleme)
  tablo halinde.
- [ ] **Adım 3 — Commit:** `docs(audit): G34 uygulama kapanisi (G34 D4)`

---

## Görev sırası ve bağımlılıklar

A1→A2→A3→A4 (60_g34_roller.sql'i sırayla büyütür) → B1→B2→B3 → C1→C2 → D1→D2→D3→D4.
B/C/D fazları A'ya bağımlı değildir ama migration damga sırası korunmalı; pgTAP 60
dosyasını birden fazla görev değiştirdiğinden fazlar İÇİNDE sıra bozulmaz.
Push YOK — tümü yerel `dev` commit'leri (toplu push politikası).
