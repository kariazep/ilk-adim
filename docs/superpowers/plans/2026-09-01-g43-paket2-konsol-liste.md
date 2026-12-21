# G43 Paket 2 — Operasyon Konsolu + Liste Ergonomisi Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development
> (recommended) or superpowers:executing-plans to implement this plan task-by-task.
> Steps use checkbox (`- [ ]`) syntax for tracking.
>
> REVİZYON 1 (2026-09-01): 3 eksenli karşıt doğrulama bulguları işlendi (1 BLOKER +
> 12 ÖNEMLİ + 15 KÜÇÜK). Doğrulama raporları: scratchpad `g43p2/verify-{1,2,3}-*.md`.

**Goal:** Platform admin panelini "gidip bakılan rapor"dan "işi kendisi gösteren konsol"a
çevirmek: nav 3 grup + canlı sayaç rozetleri, Genel Bakış kuyruk özetleri + health kartı,
okul listesine arama/filtre/imleç (50+1), api katmanı ayrışması (`platformAdminEF` +
anahtar uzayı), ⌘K okul arama ve askı ekranına destek e-postası CTA'sı.

**Architecture:** Önce altyapı (api katmanı ayrışması — Görev 1), sonra backend
(`admin_search_organizations` jsonb+imleç RPC — Görev 2), sonra ekranlar. Liste ekranı
`admin_list_audit`'in kanıtlanmış kalıbını (jsonb tek parametre, KAPI 1-5 sırası,
cast-sarma dörtlüsü, 50+1 imleç, doğrudan RPC — EF atlaması yok, G39 K10 kararı) birebir
izler. Eski `admin_list_organizations()` SİLİNMEZ — hafif tüketiciler (audit Select, ⌘K)
için kalır; ağır tüketicileri Görev 4'te `TargetDialogProps` daraltmasıyla düşer.

**Tech Stack:** React 19 + TanStack Query v5 + Radix (mevcut Dialog/Select/Tabs) +
Supabase (Postgres DEFINER RPC + pgTAP). YENİ npm paketi YOK (⌘K mevcut Dialog+Input ile).

**Spec:** `docs/audit/43-platform-admin-denetimi.md` §2 (menü matrisi), §3a (konsol
kurgusu), §4 (refactoring #1-3-4), §5 madde 2 (Paket 2 tanımı). Keşif raporları:
`C:/Users/omrko/AppData/Local/Temp/claude/e--Proje-Kay-t/3326da4a-6c6f-42bd-b700-8b2c1400868f/scratchpad/g43p2/recon-{1..8}-*.md`
(görev kartlarındaki satır numaraları bu keşiften; dosyalar oturuma özel scratchpad'de —
silinmişse karttaki VERBATIM alıntılar yeterli).

## Global Constraints

- Dal: tüm iş doğrudan `dev`; görev başına TEK commit; Türkçe gövde + İngilizce tip
  (`feat|fix|docs|test|refactor|chore`) + trailer `Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>`.
- Push/PR/deploy YOK.
- Yeni migration damgası `20260901130000`'den BÜYÜK olmalı (bu planın migration'ı:
  `20260901140000`). Migration başına yorum satırıyla rollback SQL'i ZORUNLU.
- G40 grant modeli: fonksiyon yaratan HER migration
  `revoke all on function public.<ad>(<imza>) from public, anon, authenticated;` üçlüsünü
  yazar, sonra dar `grant execute … to authenticated;`.
- Bir fonksiyonun MEVCUT gövdesini değiştirirken kaynak HER ZAMAN dizindeki EN BÜYÜK
  damgalı tanımdır (grep ile doğrula) — eski damgalı kopyadan başlamak G38/G43
  değişikliklerini SİLER. Şüphede DUR ve kontrolöre sor.
- i18n: kullanıcıya görünen HİÇBİR metin koda gömülmez — tümü ilgili `messages.ts`
  sözlüğünden. DB enum değerleri DEĞİŞMEZ; etiket label map'ten.
- Tasarım: token dışı renk/ölçü YASAK, `dark:` YASAK, ham `<button>`/`<input>` YASAK
  (yalnız `components/ui/`), Badge 5 tone sabit — kimlik/kategori etiketi accent pill.
  Yeni ekran-durumları: yükleniyor/boş/hata (yetkisiz route guard'da).
- Ham `<h1>` YAZILMAZ (h1-parite-guard); sayfa başlığı `PageHeader`.
- **`<CardTitle>` açan HER yeni/değişen dosyada sınıf `font-display font-bold` taşır** —
  `kart-basligi-paritesi.test.ts` glob'u `/src/routes/admin/**` VE
  `/src/features/platform-admin/components/**` dizinlerini kapsar (emsal:
  `routes/admin/index.tsx:136`).
- Yerel Supabase komutları pinli: `npx -y supabase@2.116.0 …`.
- Her görev sonunda o görevin testleri koşulur; Görev 11'de (kapanış) tam süit:
  `npx -y supabase@2.116.0 test db` + `npm run test` + `npm run build` + `npm run lint`
  + `npm run check:bundle` (bütçe 260 KB; bugün 233.66).
- Uygulayıcı YALNIZ görev kartındaki KAPSAM dosyalarına dokunur; ilgisiz hata düzeltmez,
  "Kapsam dışı bulgular" başlığıyla raporlar.

## Kilit tasarım kararları (tümü bağlayıcı)

1. **Eski `admin_list_organizations()` KALIR** (create/replace/drop YOK). Yeni ekran
   `admin_search_organizations(p jsonb)` adlı YENİ fonksiyonu kullanır. Eski RPC'nin
   Görev 4 sonrası kalan tüketicileri: `audit-listesi.tsx:115` kapsam Select'i + ⌘K.
2. **Liste RPC'si doğrudan `supabase.rpc` ile çağrılır** — EF action EKLENMEZ
   (`admin_list_audit` / G39 K10 emsali).
3. **Anahtar uzayı:** veri anahtarları `['platform-admin','veri',…]` köküne taşınır;
   `platformAdminKeys.root()` SİLİNİR, yerine `platformAdminKeys.veri()` gelir; 9 kaynak
   + 3 test çağrısı `veri()`'ye döner. `platformAdminSelfKey`
   (`['platform-admin','self',uid]`) ve `supportSessionKeys` DEĞİŞMEZ → MUTASYON yolunda
   bayrak/oturum refetch'i biter (1b/6'nın mutasyon kanadı kapanır).
   İSTİSNA: `use-organization.tsx:136`'daki ham `['platform-admin']` invalidate'i
   (destek oturumu KAPANIŞI) BİLİNÇLİ KALIR — o anda self+veri birlikte tazelenmek
   İSTENEN davranıştır ve `platformAdminKeys` EAGER tarafa ithal edilemez (bundle);
   dosya-içi yoruma "G43 P2 bilinçli istisna" etiketi eklenir.
4. **`api.ts` barrel kalır:** içerik `api/` dizinine ayrışır, `api.ts` yalnız
   re-export eder — dış import yolları DEĞİŞMEZ.
5. **Talepler RPC'sine imleç EKLENMEZ** — yalnız `limit 200` güvenlik tavanı (FIFO ilk
   200). İmleçli sayfalama devir.
6. **Nav rozeti `SidebarBadge`, GÖRÜNÜR (aria-hidden'sız)** — okul kabuğu emsaliyle
   (`sidebar.tsx:161`) birebir: sayı ekran okuyucuya da ulaşır (iş-yükü görünürlüğü
   1b/3'ün amacı). Mevcut tam-isim link testleri regex eşleşmesine geçirilir
   (`getByRole('link', { name: new RegExp('^' + etiket) })`). Poll
   `refetchInterval: 60_000` (zil/sidebar emsali).
7. **Health kartı düz `fetch` ile** (health EF yalnız GET kabul eder) ve
   **`apikey: SUPABASE_ANON_KEY` başlığıyla** (depo konvansiyonu:
   `features/lottery/verify-api.ts:71-74`, `features/kura-public/api.ts:397-400` —
   `verify_jwt=false` uçlara da apikey gönderiliyor; başlıksız istek prod ağ geçidinde
   401 riski). Geçerli sözleşme yanıtları `200 | 503 | 500` (üçü de `{ok,sha,ts}` döner
   — health/index.ts:82 500'ü de sözleşmeli üretir); 429 ve diğerleri throw. Bayat sekme
   uyarısı yalnız `VITE_DEPLOY_SHA` doluyken.
8. **Destek e-postası SABİT modülde** (`apps/web/src/lib/destek.ts`,
   `DESTEK_EPOSTA` export'u) — env değişkeni DEĞİL. Gerçek adres kullanıcı onayında
   alındı; görev kartındaki `PLACEHOLDER_DESTEK_EPOSTA` yerine kontrolörün verdiği
   adres yazılır (placeholder'la commit YASAK).
9. **⌘K paketi YOK** — `cmdk` EKLENMEZ; mevcut `Dialog`+`Input`+istemci filtre.
10. **`organizations/index.tsx` ham `<h1>` istisnası KAPANIR** — ekran `PageHeader`'a
    geçer, `h1-parite-guard`'daki kaynak istisnası kaldırılır.
11. **Sıralama sabit `created_at desc, id desc`**; imleç bileşik keyset
    `(created_at,id) < (v_ts,v_id)` — OFFSET YOK. Kullanıcı seçimli sıralama YOK
    (denetim §5/2'deki "sıralama" kaleminin bilinçli daraltılması — Devir listesinde).
12. **`/admin/audit` URL senkronu yalnız rota kipinde** — `organizationId` prop'lu
    okul-detay kipi URL'ye YAZMAZ.
13. **Yeni RPC'de `staff_count` 'accounting' rolünü SAYAR**
    (`('owner','admin','teacher','accounting')`): `20260808180000_muhasebe_davet.sql:221`
    bunu bilinçli eklemişti; `20260828130000` daha eski gövdeden kopyalarken sessizce
    düşürmüş (regresyon). Yeni fonksiyon DOĞRU doğar; eski `admin_list_organizations()`
    DÜZELTİLMEZ (kapsam disiplini — Görev 4 sonrası personel sayısı gösteren tek tüketici
    yeni RPC; eski RPC'nin kalan tüketicileri personel sayısını render etmez).
    Tutarsızlık SQL yorumuna + Devir listesine yazılır.
14. **Nav orta blok BAŞLIKSIZ** — tek öğeli "Okullar" grubuna başlık açılmaz
    (üst üste iki "Okullar" yazardı; denetim §2 matrisi de orta blok için grup adı
    vermez). Yalnız "İş" ve "Sistem" başlık taşır.
15. **Nav etiketiyle sayfa başlığı BİRLİKTE değişir**: `kabuk.planlar='Paketler'` +
    `planlar.baslik='Paketler'`; `kabuk.denetim='Denetim Kayıtları'` +
    `denetim.baslik` hizası (mevcut değer farklıysa aynı değere çekilir) — menüde
    başka, H1'de başka isim OLMAZ.

---

### Task 1: API katmanı ayrışması (`api/` dizini + `platformAdminEF` + `veri` anahtar uzayı)

**Files:**
- Create: `apps/web/src/features/platform-admin/api/keys.ts`
- Create: `apps/web/src/features/platform-admin/api/ef.ts`
- Create: `apps/web/src/features/platform-admin/api/organizations.ts`
- Create: `apps/web/src/features/platform-admin/api/plans.ts`
- Create: `apps/web/src/features/platform-admin/api/requests.ts`
- Create: `apps/web/src/features/platform-admin/api/support.ts`
- Create: `apps/web/src/features/platform-admin/api/audit.ts`
- Create: `apps/web/src/features/platform-admin/api/usage.ts`
- Create: `apps/web/src/features/platform-admin/api/dashboard.ts`
- Modify: `apps/web/src/features/platform-admin/api.ts` (587 satır → yalnız barrel re-export)
- Modify (yalnız `root()`→`veri()` çağrıları): `apps/web/src/routes/admin/audit.tsx:43`,
  `apps/web/src/routes/admin/support/detail.tsx:66`,
  `apps/web/src/routes/admin/organizations/index.tsx:97`,
  `apps/web/src/routes/admin/organizations/detail.tsx:179`,
  `apps/web/src/features/platform-admin/components/talep-sonuc-dialog.tsx:57`,
  `apps/web/src/features/platform-admin/components/plan-duzenle-dialog.tsx:142`,
  `apps/web/src/features/platform-admin/components/manage-org-dialogs.tsx:88,172,255`
- Modify (yalnız yorum — kod DEĞİŞMEZ): `apps/web/src/hooks/use-organization.tsx:130-136`
  (ham `['platform-admin']` invalidate'ine "G43 P2 bilinçli istisna — Kilit karar 3"
  etiketi)
- Test: `apps/web/tests/features/platform-admin-api.test.ts` (anahtar assert'leri + yeni
  `veri` uzayı testi), `apps/web/tests/routes/admin-org-detail.test.tsx:689,714,718`
  (`root()` beklentileri → `veri()`; :718 `toEqual(['platform-admin','veri'])`),
  `apps/web/tests/routes/admin-organizations.test.tsx:252,255` (aynı çeviri)

**Interfaces:**
- Consumes: mevcut `api.ts` içeriği (20 fonksiyon: 17 EF + 2 doğrudan RPC + 1 SELECT;
  recon-2-api.md tablosu).
- Produces: `platformAdminEF<T = void>(action: string, payload?: Record<string, unknown>): Promise<T>`
  (api/ef.ts); `platformAdminKeys.veri()` = `['platform-admin','veri'] as const`; tüm veri
  anahtarları `['platform-admin','veri',…]`; `api.ts` barrel'ından mevcut TÜM export adları
  aynen çıkmaya devam eder.

Davranış değişikliği BİLİNÇLİ ve TEK: MUTASYON yollarındaki `invalidateQueries` kapsamı
`['platform-admin']` → `['platform-admin','veri']` daralır. `use-organization.tsx:136`
(destek oturumu kapanışı) ham `['platform-admin']` literaliyle self+veri'yi birlikte
tazelemeye DEVAM EDER — Kilit karar 3 istisnası, oradaki test
(`use-organization.test.tsx:271`) DEĞİŞMEZ.

- [ ] **Step 1: `api/ef.ts` yaz** — tek savunmalı sarmalayıcı:

```ts
import { supabase } from '../../../lib/supabase';
import { edgeErrorCode } from '../../shared/edge-error';

// G43 Paket 2 Görev 1 (denetim §4 #2) — 17 birebir kopya EF gövdesi + 8 doğrulamasız
// cast tek noktaya iner. Veri döndüren action'lar `{ data: T }` zarfı varsayar
// (platform-admin EF sözleşmesi; void action'lar `{ok:true}` döner — `.data` undefined,
// TypeError yok). T verilmeden çağrılan action'larda dönüş kullanılmaz.
export async function platformAdminEF<T = void>(
  action: string,
  payload?: Record<string, unknown>,
): Promise<T> {
  const { data, error } = await supabase.functions.invoke('platform-admin', {
    body: { action, ...(payload ?? {}) },
  });
  if (error) throw new Error(await edgeErrorCode(error));
  return (data as { data: T }).data;
}
```

  Import yolu kanıtlı: `api.ts:5` → `import { edgeErrorCode } from '../shared/edge-error';`
  (api/ef.ts bir seviye derinde → `'../../shared/edge-error'`). Uygulayıcı yine de
  api.ts:1-42'yi okuyup taşınan importları birebir doğrular.

- [ ] **Step 2: `api/keys.ts` yaz** — anahtar uzayı ayrımı (mevcut yorumlar TAŞINIR,
  davranış yorumu şöyle güncellenir):

```ts
// G43 Paket 2 Görev 1 (denetim 1b/6) — VERİ anahtarları 'veri' alt-köküne indi.
// `veri()` invalidate'i TanStack prefix eşleşmesiyle tüm veri anahtarlarını kapsar
// ama ['platform-admin','self',uid] (yetki bayrağı — use-platform-admin-self.ts) ve
// destek oturumu anahtarlarını KAPSAMAZ: MUTASYON yolunda bayrak refetch'i +
// fail-closed guard'la panelden atılma riski kapandı. (İstisna: use-organization.tsx
// destek oturumu KAPANIŞINDA ham ['platform-admin'] köküyle self+veri'yi birlikte
// tazeler — bilinçli, Kilit karar 3.)
export const platformAdminKeys = {
  veri: () => ['platform-admin', 'veri'] as const,
  organizations: () => ['platform-admin', 'veri', 'organizations'] as const,
  organizationsArama: (filtre: OkulAramaFiltre) => ['platform-admin', 'veri', 'organizations-arama', filtre] as const,
  dashboard: () => ['platform-admin', 'veri', 'dashboard'] as const,
  organization: (id: string) => ['platform-admin', 'veri', 'organization', id] as const,
  staff: (id: string) => ['platform-admin', 'veri', 'staff', id] as const,
  plans: () => ['platform-admin', 'veri', 'plans'] as const,
  requests: (filtre: string) => ['platform-admin', 'veri', 'requests', filtre] as const,
  support: (filtre: string) => ['platform-admin', 'veri', 'support', filtre] as const,
  supportTicket: (id: string) => ['platform-admin', 'veri', 'support-ticket', id] as const,
  auditList: (filtre: AdminAuditFiltre) => ['platform-admin', 'veri', 'audit-list', filtre] as const,
  usage: (orgId: string) => ['platform-admin', 'veri', 'usage', orgId] as const,
};
```

  `OkulAramaFiltre` burada tanımlanır:
  `export interface OkulAramaFiltre { arama: string; durum: 'tumu' | 'active' | 'suspended' | 'cancelled' }`.
  `AdminAuditFiltre` mevcut tanımından TAŞINIR (değişmez). (Görev 7'nin `health`
  anahtarı BURADA açılmaz — Görev 7 kendi kapsamında ekler.)
- [ ] **Step 3: Alan dosyalarını ayır** — 20 fonksiyonun dağılımı:
  `organizations.ts` 7 (fetchAdminOrganizations, extendSubscription, changePlan,
  setOrgStatus, setFeatureOverride, fetchOrganizationDetail, fetchOrgStaff),
  `plans.ts` 2, `requests.ts` 2, `support.ts` 6 (2 fetch: fetchAdminSupportTickets +
  fetchAdminSupportTicket; 4 aksiyon: reply/close/priority/read), `audit.ts` 1,
  `usage.ts` 1, `dashboard.ts` 1 — toplam 20. İlgili tipler fonksiyonlarıyla taşınır.
  17 EF gövdesi `platformAdminEF`'e iner, örnek:

```ts
export async function setOrgStatus(input: SetOrgStatusInput): Promise<void> {
  await platformAdminEF('set_status', { organizationId: input.organizationId, status: input.status });
}
export async function fetchDashboardStats(): Promise<DashboardStats> {
  return platformAdminEF<DashboardStats>('dashboard_stats');
}
```

  `fetchAdminPlans` (doğrudan SELECT), `fetchAdminAuditList` + `fetchAdminOrgUsage`
  (doğrudan RPC) gövdeleri DEĞİŞMEDEN, kendi yorumlarıyla taşınır (hata kalıpları
  bilinçli farklı — recon-2 §6).
- [ ] **Step 4: `api.ts`'i barrel yap** — dosya başı yorumu (lazy-only bütçe kararı)
  KORUNARAK içerik `export * from './api/keys'` vb. re-export'lara iner. Mevcut TÜM
  dışa açık ad korunur (tip export'ları dahil). `root()` artık YOK.
- [ ] **Step 5: `root()` çağrılarını `veri()`'ye çevir** — 9 kaynak + 3 test çağrısı
  (Files listesindeki satırlar). `admin-org-detail.test.tsx:718` beklentisi
  `toEqual(['platform-admin', 'veri'])` olur.
- [ ] **Step 6: use-organization yorumu** — `:130-136` civarındaki mevcut "Literal…"
  yorumuna Kilit karar 3 istisna cümlesi eklenir (KOD DEĞİŞMEZ).
- [ ] **Step 7: Testler + yeni assert** — `platform-admin-api.test.ts` anahtar
  beklentileri `['platform-admin','veri',…]`; yeni test:

```ts
it("veri() anahtari self anahtarini KAPSAMAZ (1b/6 — mutasyon bayrak refetch'i tetiklemez)", () => {
  const veri = platformAdminKeys.veri();
  const self = ['platform-admin', 'self', 'u1'];
  expect(self.slice(0, veri.length)).not.toEqual([...veri]);
});
```

- [ ] **Step 8: Koş** — `cd apps/web && npm run test -- platform-admin admin-organizations
  admin-org-detail use-organization` + `npm run typecheck`. Kanıt grep'leri:
  `grep -rn "platformAdminKeys.root" apps/web/src apps/web/tests` → 0;
  `grep -rn "\['platform-admin'\]" apps/web/src apps/web/tests` → yalnız
  use-organization.tsx:136 + onun testi (bilinçli istisna listesi).
- [ ] **Step 9: Commit** — `refactor(admin): G43 P2 — api katmanı ayrışması, platformAdminEF sarmalayıcı, veri anahtar uzayı (1b/6 mutasyon kanadı)`

### Task 2: Migration — `admin_search_organizations(p jsonb)` + talepler tavanı + pgTAP

**Files:**
- Create: `supabase/migrations/20260901140000_g43_liste_rpc.sql`
- Create: `supabase/tests/database/93_g43_liste_rpc.sql`

**Interfaces:**
- Produces: `public.admin_search_organizations(p jsonb)` — dönüş:
  `admin_list_organizations()`'ın 12 kolonu + `created_at timestamptz` (13.) +
  `daha_var boolean` (14.); p alanları: `arama` (ops. text), `durum` (zorunlu:
  'tumu'|'active'|'suspended'|'cancelled'), `imlec_ts` (ops. timestamptz ISO),
  `imlec_id` (ops. uuid; ikisi ya birlikte ya hiç).
  `admin_list_subscription_requests` gövdesi: sona `limit 200` (başka değişiklik YOK).

- [ ] **Step 1: Migration'ı yaz** — başta rollback yorumu:

```sql
-- G43 Paket 2 Görev 2 — okul listesi arama/filtre/imleç RPC'si (admin_list_audit
-- 20260828230000:106-278 kalıbı: KAPI sırası + cast-sarma [20260822120000:66-83
-- dörtlüsü, 20260828230000:152-158'de tekrarlanan] + 50+1 imleç) + talepler tavanı.
-- ROLLBACK:
--   drop function if exists public.admin_search_organizations(jsonb);
--   -- admin_list_subscription_requests: 20260828130000_g36_talep_admin_rpc.sql:21-57
--   -- tanımını (limit'siz) aynen geri uygula.

create or replace function public.admin_search_organizations(p jsonb)
returns table (
  organization_id uuid,
  organization_name text,
  organization_slug text,
  organization_status text,
  plan_code text,
  plan_name text,
  subscription_status text,
  current_period_end timestamptz,
  feature_overrides jsonb,
  child_count int,
  staff_count int,
  upgrade_requested boolean,
  created_at timestamptz,
  daha_var boolean
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_arama text;
  v_durum text;
  v_imlec_ts timestamptz;
  v_imlec_id uuid;
begin
  -- KAPI 1: platform bayrağı — koşulsuz ilk satır (admin_list_audit literali AYNEN;
  -- `p` burada profiles alias'ıdır, jsonb parametresi değil — 20260828230000:133-141).
  if coalesce((select p.is_platform_admin from profiles p where p.id = auth.uid()), false) <> true then
    raise exception 'yetkisiz';
  end if;

  -- KAPI 2: p null.
  if p is null then raise exception 'gecersiz_girdi'; end if;

  -- KAPI 3: durum — kapalı dörtlü, sessiz varsayılan YOK.
  v_durum := p->>'durum';
  if v_durum is null or v_durum not in ('tumu','active','suspended','cancelled') then
    raise exception 'gecersiz_girdi';
  end if;

  -- KAPI 4: imleç çifti — cast-sarma dörtlüsü (20260822120000:66-83 kalıbı AYNEN).
  begin
    v_imlec_ts := nullif(p->>'imlec_ts','')::timestamptz;
    v_imlec_id := nullif(p->>'imlec_id','')::uuid;
  exception when invalid_text_representation or invalid_datetime_format
    or datetime_field_overflow or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;
  -- İmleç ya HİÇ ya ÇİFT — tek kanadı gelmişse girdi bozuk.
  if (v_imlec_ts is null) <> (v_imlec_id is null) then
    raise exception 'gecersiz_girdi';
  end if;

  -- KAPI 5: arama — opsiyonel; ilike joker karakterleri ESCAPE edilir (girdi düz
  -- metindir; `\` önce kaçırılır ki sonraki replace'ler kendi kaçışını bozmasın).
  v_arama := nullif(trim(p->>'arama'),'');
  if v_arama is not null then
    v_arama := '%' || replace(replace(replace(v_arama,'\','\\'),'%','\%'),'_','\_') || '%';
  end if;

  return query
  select
    o.id,
    o.name,
    o.slug,
    o.status,
    s.plan_code,
    pl.name,
    s.status,
    s.current_period_end,
    coalesce(s.feature_overrides, '{}'::jsonb),
    coalesce(cc.child_count, 0),
    coalesce(sc.staff_count, 0),
    coalesce(ur.upgrade_requested, false),
    o.created_at,
    (count(*) over ()) > 50            -- pencere, dış LIMIT'ten ÖNCE 51 satırlık ara kümeyi sayar
  from (
    select o2.*
    from organizations o2
    where (v_arama is null or o2.name ilike v_arama escape '\')
      and (v_durum = 'tumu' or o2.status = v_durum)
      and (v_imlec_ts is null or (o2.created_at, o2.id) < (v_imlec_ts, v_imlec_id))
    order by o2.created_at desc, o2.id desc
    limit 51                            -- 50 sayfa + 1 "daha var mı" sondası
  ) o
  left join lateral (
    select sub.plan_code, sub.status, sub.current_period_end, sub.feature_overrides
    from subscriptions sub
    where sub.organization_id = o.id
    order by sub.created_at desc
    limit 1
  ) s on true
  left join plans pl on pl.code = s.plan_code
  left join lateral (
    select count(*)::int as child_count
    from children c
    where c.organization_id = o.id and c.status = 'active' and c.deleted_at is null
  ) cc on true
  left join lateral (
    -- G43 P2 Kilit karar 13: 'accounting' DAHİL (20260808180000:278 bilinçli eklemişti;
    -- 20260828130000 eski gövdeden kopyalarken düşürdü — o regresyon eski RPC'de duruyor,
    -- bilinçli dokunulmadı, devir kartı var).
    select count(*)::int as staff_count
    from organization_members m
    where m.organization_id = o.id and m.status = 'active'
      and m.role in ('owner','admin','teacher','accounting')
  ) sc on true
  left join lateral (
    select exists (
      select 1 from subscription_requests sr
      where sr.organization_id = o.id and sr.status = 'pending'
    ) as upgrade_requested
  ) ur on true
  order by o.created_at desc, o.id desc
  limit 50;
end;
$$;

revoke all on function public.admin_search_organizations(jsonb) from public, anon, authenticated;
grant execute on function public.admin_search_organizations(jsonb) to authenticated;
```

  Sonra AYNI dosyada `admin_list_subscription_requests` — kaynak
  `20260828130000_g36_talep_admin_rpc.sql:21-57` (grep ile EN SON tanım olduğu yeniden
  DOĞRULANIR), gövde AYNEN + tek fark `order by sr.created_at asc limit 200;` (yorum:
  G43 P2 güvenlik tavanı — FIFO ilk 200; imleçli sayfalama bilinçli devir). ACL:
  create-or-replace mevcut grant'ları korur (20260828130000:59-60) — yeni grant satırı
  GEREKMEZ; dosyaya bu gerekçe yorum olarak yazılır.
- [ ] **Step 2: pgTAP `93_g43_liste_rpc.sql` yaz** — kalıp `24_platform_admin.sql`
  (fikstür + `set local role authenticated;` + `select set_config('request.jwt.claims',
  '{"sub":…,"role":"authenticated"}', true);` + doğrulamada `reset role;`).
  ⚠ SEED UYARISI (doğrulama B2): yerel DB'de `seed.sql:38` 'Demo Anaokulu'
  (status='active') VAR — `24_platform_admin.sql:170-177` emsalindeki gibi TÜM satır
  sayımları fikstüre daraltılır: `where organization_name like 'G93 %'` (fikstür org
  adları 'G93 ' önekiyle açılır: 'G93 Ayşe Anaokulu', 'G93 Bulut Kreş',
  'G93 %_Joker Okul'). MUTLAK genel sayım assert'i YAZILMAZ.
  ⚠ SIRA UYARISI (doğrulama B3): 52 org'luk yığın #1-14 assert'lerinden SONRA insert
  edilir — #1-14 yalnız 3 org'luk fikstürü görür.
  Assert seti (plan(N) buna göre; fikstür: bayraklı E93 + bayraksız kullanıcı + 3 org):
  1. `has_function('public','admin_search_organizations', array['jsonb'], …)`
  2. prosecdef=true (pronargs=1 daraltmalı — 91_g39 kalıbı)
  3. proconfig `search_path=public`
  4. ACL: anon EXECUTE=false, authenticated EXECUTE=true, public EXECUTE=false
  5. bayraksız kullanıcı → `throws_ok … 'yetkisiz'`
  6. `p null` → `gecersiz_girdi`
  7. `durum` eksik → `gecersiz_girdi`; `durum='x'` → `gecersiz_girdi`
  8. imleç tek-kanat → `gecersiz_girdi`
  9. `imlec_ts='bozuk'` → `gecersiz_girdi`
  10. bayraklı + `{"durum":"tumu"}`, `like 'G93 %'` süzgeçli sayım → 3; aynı kümede
      `daha_var=false` (bool_and)
  11. `{"durum":"suspended"}` + süzgeç → yalnız 'G93 Bulut Kreş'
  12. `{"durum":"tumu","arama":"ayşe"}` → yalnız 'G93 Ayşe Anaokulu' (ilike duyarsızlık)
  13. `{"durum":"tumu","arama":"%_"}` → yalnız 'G93 %_Joker Okul' (joker escape kanıtı)
  14. imleç: `{"durum":"tumu"}` sonucunun (süzgeçli) SON G93 satırının
      `(created_at,id)` çifti imleç verilir → dönen G93 kümesinde o satır ve öncekiler
      YOK (created_at eşitliğinde id'ye düşen bileşik karşılaştırma — fikstür aynı
      transaction'da doğduğundan ts'ler EŞİT, id kanadı kanıtlanır)
  15. `admin_list_subscription_requests` `limit 200` varlığı:
      `select ok((select prosrc like '%limit 200%' from pg_proc
      where proname='admin_list_subscription_requests'), …)` (davranışı 88_g36 kapsıyor)
  16. daha_var kanıtı: BURADA `insert … select … from generate_series(1,52)` ile
      'G93S ' önekli 52 org eklenir → `{"durum":"tumu"}` çıplak sayımı TAM 50 satır
      (limit) + `daha_var=true` (bool_and); ardından 1. sayfanın SON satırının
      imleciyle 2. sayfa çekilir ve iki sayfanın 'G93%' birleşimi ≥ 55 tekil org
      içerir (fikstür 3 + yığın 52). (Doğrulama B13: imleç 1. satırdan DEĞİL, 1.
      sayfanın SON satırından alınır.)
- [ ] **Step 3: Koş** — `npx -y supabase@2.116.0 test db` (TÜM dosyalar; 95_g40 bekçisi
  üçlü revoke sayesinde yeşil kalmalı). Beklenti: tümü yeşil.
- [ ] **Step 4: Commit** — `feat(admin): G43 P2 — admin_search_organizations (jsonb+imleç 50+1, accounting dahil staff_count) + talepler 200 tavanı + pgTAP 93`

### Task 3: Okul listesi ekranı v2 (arama/filtre/URL/imleç + PageHeader)

**Files:**
- Create: `apps/web/src/features/platform-admin/api/organizations-arama.ts`
- Modify: `apps/web/src/features/platform-admin/api.ts` (barrel'a yeni modülün re-export'u)
- Modify: `apps/web/src/routes/admin/organizations/index.tsx` (294 satır)
- Modify: `apps/web/src/features/platform-admin/messages.ts` (yeni `filtre` bloğu)
- Modify: `apps/web/tests/h1-parite-guard.test.ts` (organizations kaynak istisnası KALDIRILIR)
- Test: `apps/web/tests/routes/admin-organizations.test.tsx`,
  `apps/web/tests/features/platform-admin-api.test.ts` (yeni fetch testleri)

**Interfaces:**
- Consumes: Görev 1 `platformAdminKeys.organizationsArama(filtre)` + `OkulAramaFiltre`;
  Görev 2 RPC'si (14 kolon — `created_at` dahil).
- Produces: `export interface AdminOrganizationAramaRow extends AdminOrganizationRow { createdAt: string }`
  (ZORUNLU alan — `AdminOrganizationRow`'a opsiyonel alan EKLENMEZ; doğrulama K7'nin
  tip sürtünmesi böyle çözülür) ve
  `fetchAdminSearchOrganizations(filtre: OkulAramaFiltre, imlec?: { ts: string; id: string }): Promise<{ satirlar: AdminOrganizationAramaRow[]; dahaVar: boolean }>`.

- [ ] **Step 1: `fetchAdminSearchOrganizations` yaz** — `fetchAdminAuditList`
  (api/audit.ts) kalıbı AYNEN: `supabase.rpc('admin_search_organizations', { p: { arama,
  durum, imlec_ts, imlec_id } })` — audit kalıbındaki gibi opsiyonel alanlar AÇIKÇA
  null gönderilir (`arama: filtre.arama || null`, imleçsiz çağrıda `imlec_ts: null,
  imlec_id: null`); hata `error.message`; satırlar snake→camel `.map()`; `daha_var`
  son koleandan ayrıştırılıp `{ satirlar, dahaVar }` döner. Barrel'a eklenir.
- [ ] **Step 2: Ekranı yeniden kur** — `organizations/index.tsx`:
  - Ham `<h1>` → `PageHeader title={PLATFORM_ADMIN_METIN.baslik}` (MEVCUT top-level
    anahtar — taşınmaz; doğrulama B4: `okullar.*` diye yeni blok AÇILMAZ, yeni metinler
    yeni `filtre` bloğuna gider).
  - Yeni i18n bloğu: `filtre: { arama: 'Okul ara', durum: 'Durum', durumTumu: 'Tümü',
    bosFiltreli: 'Aramanla eşleşen okul yok', dahaFazla: 'Daha fazla göster' }`
    (+ durum etiketleri MEVCUT durum label map'inden — yeni map açılmaz).
  - Filtre şeridi (audit-listesi.tsx:206-320 emsali): `Input` arama (300ms debounce →
    URL `arama` paramı; lottery/applications.tsx:86-158 `lastPushedAramaRef` kalıbı
    AYNEN) + `Select` durum (URL `durum` paramı; transport/index.tsx:107-115 doğrulama
    kalıbı: bilinmeyen değer `tumu`).
  - Sorgu: `useQuery({ queryKey: platformAdminKeys.organizationsArama(filtre),
    queryFn: () => fetchAdminSearchOrganizations(filtre), placeholderData: keepPreviousData })`.
  - İmleç: audit-listesi.tsx:78/183-204 kalıbı AYNEN — `ekSatirlar` local state,
    `dahaFazlaYukle()` son satırın `{ ts: sonSatir.createdAt, id: sonSatir.organizationId }`
    çiftini verir (`createdAt` `AdminOrganizationAramaRow`'da ZORUNLU — guard gerekmez),
    `filtreAnahtari` ref yarış koruması, filtre/ilk-sayfa değişince birikim sıfırlanır,
    `dahaVar` iken `Button variant="secondary"` `filtre.dahaFazla`.
  - Mevcut tablo/kolonlar/DropdownMenu/4 diyalog AYNEN (satır kaynağı yeni sorgu +
    `ekSatirlar` birleşimi).
  - 4 durum korunur; boş durum İKİ anlamlı: filtresiz boş → MEVCUT `bos.baslik/aciklama`;
    filtreli boş → `filtre.bosFiltreli`.
- [ ] **Step 3: h1-parite istisnasını kaldır** — `ISTISNA_TAM_DOSYA_LISTESI`'nden
  `/src/routes/admin/organizations/index.tsx` satırı silinir.
- [ ] **Step 4: Testler** — `admin-organizations.test.tsx`: arama debounce → URL, durum
  Select → URL, RPC payload (`toHaveBeenCalledWith('admin_search_organizations',
  { p: expect.objectContaining({ durum: 'tumu' }) })`), "daha fazla" birikimi,
  filtreli-boş metni. api testi: snake_case payload + snake→camel + dahaVar ayrıştırma.
- [ ] **Step 5: Koş** — `npm run test -- admin-organizations platform-admin-api
  h1-parite kart-basligi` + `npm run typecheck`. Yeşil.
- [ ] **Step 6: Commit** — `feat(admin): G43 P2 — okul listesi arama/durum filtresi URL senkronlu + 50+1 imleç + PageHeader`

### Task 4: `TargetDialogProps` daraltma + gereksiz tam-liste sorgularının düşürülmesi

**Files:**
- Modify: `apps/web/src/features/platform-admin/components/manage-org-dialogs.tsx`
- Modify: `apps/web/src/routes/admin/index.tsx` (listQuery + bağlı kod düşer)
- Modify: `apps/web/src/routes/admin/requests.tsx` (listQuery + bağlı kod düşer)
- Modify: `apps/web/src/routes/admin/organizations/detail.tsx` (listQuery → detay verisi)
- Test: `apps/web/tests/routes/admin-dashboard.test.tsx`, `admin-requests.test.tsx`,
  `admin-org-detail.test.tsx` (mock/beklenti güncellemeleri)

**Interfaces:**
- Produces: `export interface DialogHedefOrg { organizationId: string;
  organizationName: string; featureOverrides: Record<string, unknown>; }` —
  AMPİRİK küme (doğrulama B5/B11: diyalog gövdeleri target'tan YALNIZ bu üçünü okur;
  `manage-org-dialogs.tsx:108,193,272` name · `:76,164,288` id · `:277` overrides).
  `TargetDialogProps.target: DialogHedefOrg | null`. `AdminOrganizationRow` yapısal
  olarak kapsar → mevcut geçişler derlenir.

- [ ] **Step 0 (ÖN KONTROL):** Uygulayıcı `target\.` grep'iyle üç diyalog gövdesindeki
  okumaları yeniden çıkarır — yukarıdaki 3-alan kümesi doğrulanır; farklıysa gerçek
  küme kazanır ve rapora yazılır.
- [ ] **Step 1: Tipi daralt** — `TargetDialogProps` → `DialogHedefOrg`;
  `:75` ve `:165`'teki `(target as AdminOrganizationRow)` cast'leri `DialogHedefOrg`'a
  çevrilir (doğrulama B5).
- [ ] **Step 2: `admin/index.tsx`** — `listQuery` (64-67) + `disabled={listQuery.isError}`
  (:186; 179-185 gerekçe yorumu da güncellenir) SİLİNİR (`noUnusedLocals` — artakalan
  bırakılamaz); `extendTarget` `yaklasan` satırından kurulur:

```tsx
const extendTarget: DialogHedefOrg | null = (() => {
  const r = (statsQuery.data?.yaklasan ?? []).find((y) => y.organizationId === extendTargetId);
  return r
    ? { organizationId: r.organizationId, organizationName: r.organizationName, featureOverrides: {} }
    : null;
})();
```

  Davranış notu (rapora): "Uzat" butonu artık liste-sorgusu-hatasında disable olmaz —
  hedef yerel veriden kurulduğu için koşulun nedeni ortadan kalktı (İYİLEŞTİRME,
  bilinçli).
- [ ] **Step 3: `requests.tsx`** — `listQuery` (:79) + `organizations` (:82) +
  `findOrg` (:84-85) + `planTarget`/`extendTarget` türetimleri (:93-94) +
  `disabled={listQuery.isError || !orgSatiri}` koşulları (:173, :183) elden geçer:
  hedefler talep satırından kurulur
  (`{ organizationId: r.organizationId, organizationName: r.organizationName,
  featureOverrides: {} }` — satırda ikisi de VAR, recon-5 §6a). `ChangePlanDialog`'un
  `initialPlanCode`'u zaten talep satırının `targetPlanCode`'undan geliyordu — değişmez.
  Aynı davranış notu rapora.
- [ ] **Step 4: `detail.tsx`** — `listQuery` (147-150) SİLİNİR; `listeSatiri` yerine
  hedef, sayfanın MEVCUT detay verisinden kurulur. ⚠ `featureOverrides` kaynağı
  (doğrulama B6): `OrganizationDetail`'de overrides yalnız `abonelikGecmisi` satırlarında
  — uygulayıcı `admin_get_organization`'ın EN SON tanımındaki `order by`'ı doğrular ve
  "güncel abonelik" satırını o sözleşmeye göre seçer (beklenen: en yeni satır; hangi
  index'in seçildiği + RPC order kanıtı rapora). FeatureOverrideSheet'in "mutasyon
  sonrası açıkken güncel değeri yansıtır" sözleşmesi (dosya başı yorumu :30-35)
  KORUNMALI — hedef, memo'suz her render'da detay sorgusunun güncel verisinden türetilir.
- [ ] **Step 5: Testler + koş** — üç route testinde `fetchAdminOrganizations` mock'ları
  kaldırılıp yeni kaynaklara döner; `npm run test -- admin-dashboard admin-requests
  admin-org-detail manage-org` + `npm run typecheck`.
- [ ] **Step 6: Commit** — `refactor(admin): G43 P2 — TargetDialogProps 3 alana daraltıldı, 3 rotanın tam-liste sorgusu düştü`

### Task 5: Nav 3 grup + sayaç rozetleri + 60 sn poll

**Files:**
- Create: `apps/web/src/components/layout/admin-nav-items.ts` (NAV_GRUPLARI — yaprak
  modül; doğrulama K1: Task 8 buradan tüketir, admin-shell ↔ dialog döngüsü doğmaz)
- Modify: `apps/web/src/components/layout/admin-shell.tsx`
- Modify: `apps/web/src/features/platform-admin/messages.ts` (`kabuk.grupIs`,
  `kabuk.grupSistem`; `kabuk.planlar: 'Paketler'`; `kabuk.denetim: 'Denetim Kayıtları'`;
  `planlar.baslik: 'Paketler'`; `denetim.baslik` hizası — Kilit karar 15)
- Test: `apps/web/tests/components/admin-shell.test.tsx`,
  `apps/web/tests/features/platform-admin-messages.test.ts:103` (literal `'Denetim'`
  beklentisi ve varsa `'Planlar'` beklentileri yeni değerlere güncellenir)

**Interfaces:**
- Consumes: Görev 1 `fetchDashboardStats` + `platformAdminKeys.dashboard()`
  (AdminShell LAZY — router.tsx:147 kanıtlı; api.ts import'u bundle kuralını BOZMAZ,
  yalnız api.ts dosya başı "yalnız /admin/organizations rotasından" yorumu
  "yalnız lazy /admin ağacından" diye tazelenir).
- Produces: `admin-nav-items.ts` → `NAV_GRUPLARI: Array<{ baslik: string | null;
  ogeler: AdminNavItem[] }>` (Task 8 tüketir).

- [ ] **Step 1: `admin-nav-items.ts` + grup düzeni** — mevcut `NAV_OGELERI`
  (admin-shell.tsx:44-66) yorumlarıyla taşınır ve 3 gruba bölünür:

```tsx
export const NAV_GRUPLARI = [
  { baslik: PLATFORM_ADMIN_METIN.kabuk.grupIs, ogeler: [
    { to: '/admin', label: PLATFORM_ADMIN_METIN.kabuk.genelBakis, icon: LayoutDashboard, end: true },
    { to: '/admin/requests', label: PLATFORM_ADMIN_METIN.kabuk.talepler, icon: Inbox },
    { to: '/admin/support', label: PLATFORM_ADMIN_METIN.kabuk.destek, icon: LifeBuoy },
  ]},
  // Kilit karar 14 — tek öğeli orta blok BAŞLIKSIZ (baslik: null; iki kez "Okullar" yazılmaz).
  { baslik: null, ogeler: [
    { to: '/admin/organizations', label: PLATFORM_ADMIN_METIN.kabuk.okullar, icon: School },
  ]},
  { baslik: PLATFORM_ADMIN_METIN.kabuk.grupSistem, ogeler: [
    { to: '/admin/plans', label: PLATFORM_ADMIN_METIN.kabuk.planlar, icon: Package },
    { to: '/admin/audit', label: PLATFORM_ADMIN_METIN.kabuk.denetim, icon: ScrollText },
  ]},
] as const;
```

  i18n: `grupIs: 'İş'`, `grupSistem: 'Sistem'` (grupOkullar AÇILMAZ); `kabuk.planlar`
  → `'Paketler'`, `kabuk.denetim` → `'Denetim Kayıtları'`, `planlar.baslik` →
  `'Paketler'`, `denetim.baslik` → `'Denetim Kayıtları'` (Kilit karar 15 — menü ile H1
  aynı dil). Grup başlığı görseli: okul `Sidebar`'ında bölüm başlığı emsali varsa AYNI
  sınıflar, yoksa token-uyumlu sade başlık (`px-3 pt-4 pb-1 text-caption font-semibold`
  + sidebar metin token'ı). `aktif` hesabı + `NAV_ITEM_BASE` + `ODAK_HALKASI` AYNEN;
  `baslik: null` grup başlıksız render edilir (yalnız üst boşluk/ayırıcı).
- [ ] **Step 2: Rozet sorgusu + haritası** — AdminShell gövdesine:

```tsx
const rozetQuery = useQuery({
  queryKey: platformAdminKeys.dashboard(),
  queryFn: fetchDashboardStats,
  refetchInterval: 60_000,
});
const rozetler: Record<string, number | undefined> = {
  '/admin/requests': rozetQuery.data?.bekleyenTalep,
  '/admin/support': rozetQuery.data?.acikDestek,
};
```

  `AdminNav`'a `rozetler` prop'u; öğe render'ı (sidebar.tsx:159-162 kalıbı BİREBİR —
  Kilit karar 6, aria-hidden YOK, sayı AT'ye ulaşır):

```tsx
<item.icon aria-hidden className="size-4 shrink-0" />
{item.label}
{typeof rozet === 'number' && rozet > 0 ? <SidebarBadge sayi={rozet} /> : null}
```

  Sorgu hatası sessiz (rozet yok); `enabled` gerekmez (kabuk guard arkasında).
- [ ] **Step 3: Testler** — `admin-shell.test.tsx`:
  (a) tam-isim `getByRole('link', { name: PLATFORM_ADMIN_METIN.kabuk.X })` eşleşmeleri
  `name: new RegExp('^' + escapeRegExp(etiket))` biçimine geçirilir (rozet linke sayı
  ekler — Kilit karar 6);
  (b) `:111-124`'teki "nav TAM 6 öğe ve SIRA …" assert'i + TEST ADI yeni gruplu sıraya
  göre yeniden yazılır: `['/admin','/admin/requests','/admin/support',
  '/admin/organizations','/admin/plans','/admin/audit']` (doğrulama B7/B8);
  (c) yeni: `bekleyenTalep: 3` mock'uyla Talepler linkinde `3` görünür;
  (d) yeni: grup başlıkları 'İş' ve 'Sistem' görünür, 'Okullar' yalnız BİR kez geçer.
  `platform-admin-messages.test.ts:103` literal beklentileri yeni değerlere çevrilir.
- [ ] **Step 4: Koş** — `npm run test -- admin-shell platform-admin-messages` +
  `npm run typecheck` + `npm run build && npm run check:bundle` (LAZY kanıtına rağmen
  bütçe çıktısı rapora).
- [ ] **Step 5: Commit** — `feat(admin): G43 P2 — nav 3 grup (İş/Okullar/Sistem), Paketler/Denetim Kayıtları dili, 60 sn canlı sayaç rozetleri`

### Task 6: Genel Bakış → kuyruk özetleri + sayfa düzeyi boş durum

**Files:**
- Modify: `apps/web/src/routes/admin/index.tsx`
- Modify: `apps/web/src/features/platform-admin/messages.ts` (dashboard bloğu:
  `kuyrukTalep.baslik/bos/tumu`, `kuyrukDestek.baslik/bos/tumu`, `bosDurum.baslik/aciklama`)
- Test: `apps/web/tests/routes/admin-dashboard.test.tsx`

**Interfaces:**
- Consumes: `fetchAdminSubscriptionRequests('pending')` + `platformAdminKeys.requests('pending')`;
  `fetchAdminSupportTickets('acik')` + `platformAdminKeys.support('acik')`.

- [ ] **Step 1: İki mini liste Card'ı** (yeni RPC GEREKMEZ — recon-5 §6): iki `useQuery`
  — `requests('pending')` FIFO ilk 5 (`.slice(0, 5)` — en eski = en acil) ve
  `support('acik')` ilk 5 (RPC öncelik+en-eski-mesaj sıralı). Satır: okul adı + kısa
  bilgi + tarih (mevcut biçimleyiciler); tıklama `/admin/requests` / `/admin/support/:id`;
  Card başlığında "Tümü" linki. ⚠ Yeni `<CardTitle>`'lar `font-display font-bold`
  taşır (kart-basligi-paritesi bekçisi — Global Constraints). Boş hal: kart içi düz
  `<p>` (yaklasan.bos kalıbı :142-143).
- [ ] **Step 2: Sayfa düzeyi boş durum** — `statsQuery.data.okulSayisi === 0` →
  kartlar yerine `EmptyState` (icon `School`, `titleAs` VERİLMEZ): "Henüz kayıtlı okul
  yok" + self-serve kayıt akışına işaret eden nötr açıklama.
- [ ] **Step 3: Testler** — `okulSayisi: 0` → EmptyState; 6 pending talep → 5 satır +
  "Tümü"; boş pending → kart içi boş metin.
- [ ] **Step 4: Koş** — `npm run test -- admin-dashboard kart-basligi` + `npm run typecheck`.
- [ ] **Step 5: Commit** — `feat(admin): G43 P2 — Genel Bakış kuyruk özetleri (ilk 5 talep/destek) + sayfa düzeyi boş durum`

### Task 7: Sistem (health) kartı + bayat sekme uyarısı

**Files:**
- Create: `apps/web/src/features/platform-admin/components/sistem-karti.tsx`
- Create: `apps/web/src/features/platform-admin/api/health.ts`
- Modify: `apps/web/src/features/platform-admin/api/keys.ts` (`health: () =>
  ['platform-admin', 'veri', 'health'] as const` eklenir)
- Modify: `apps/web/src/features/platform-admin/api.ts` (barrel'a health re-export)
- Modify: `apps/web/src/routes/admin/index.tsx` (kart yerleşimi)
- Modify: `apps/web/src/features/platform-admin/messages.ts` (`sistem` bloğu)
- Test: `apps/web/tests/features/sistem-karti.test.tsx` (yeni; ya da admin-dashboard
  içinde — uygulayıcı seçer, raporlar)

**Interfaces:**
- Produces: `fetchHealth(): Promise<{ ok: boolean; sha: string; ts: string }>` —
  düz `fetch` GET + `headers: { apikey: SUPABASE_ANON_KEY }` (Kilit karar 7; anon key
  `lib/supabase`'in okuduğu env'den — `features/lottery/verify-api.ts:71-74` emsali
  AYNEN); `platformAdminKeys.health()`.

- [ ] **Step 1: `api/health.ts`** — `fetch(new URL('/functions/v1/health',
  import.meta.env.VITE_SUPABASE_URL), { headers: { apikey: … } })`;
  `res.status` `200 | 503 | 500` → gövde parse (üçü de `{ok,sha,ts}` sözleşmeli —
  health/index.ts:82 500'de de üretir; doğrulama B9/B12); 429 (`hiz_siniri`) ve
  diğerleri → `throw new Error('bilinmeyen')`.
- [ ] **Step 2: `SistemKarti`** — `useQuery({ queryKey: platformAdminKeys.health(),
  queryFn: fetchHealth, refetchInterval: 60_000, retry: 1 })`. Render: `Badge
  tone="success"` "Çalışıyor" / `tone="danger"` "Sorun var" (ok=false — 503 VE 500
  gövdeleri buraya düşer) / sorgu THROW'unda `tone="warning"` "Erişilemiyor". `sha`
  ilk 7 karakter; son kontrol zamanı İstanbul biçimleyiciyle. Bayat sekme:
  `VITE_DEPLOY_SHA` dolu ∧ `data.sha !== 'dev'` ∧ `data.sha !== VITE_DEPLOY_SHA` →
  `text-semantic-warning` satır `sistem.bayatSekme` ("Panelin yeni sürümü yayında —
  sekmeyi yenile."). ⚠ `<CardTitle>` `font-display font-bold` (bekçi).
- [ ] **Step 3: Yerleşim** — sağ sütunda Dağılım'ın üstüne üçüncü Card (mevcut
  `flex flex-col gap-6` sütunu).
- [ ] **Step 4: Testler** — fetch mock: ok=true → success; 503/500 gövdesi ok=false →
  danger; sha uyuşmazlığı + `vi.stubEnv('VITE_DEPLOY_SHA', …)` → bayat uyarısı;
  fetch reject → "Erişilemiyor"; istek başlığında apikey var.
- [ ] **Step 5: Koş** — ilgili vitest + kart-basligi + `npm run typecheck`.
- [ ] **Step 6: Commit** — `feat(admin): G43 P2 — Sistem kartı (health 60 sn poll, deploy SHA, bayat sekme uyarısı)`

### Task 8: ⌘K okul arama

**Files:**
- Create: `apps/web/src/features/platform-admin/components/okul-arama-dialog.tsx`
- Modify: `apps/web/src/components/layout/admin-shell.tsx` (Search ikon-buton + kısayol)
- Modify: `apps/web/src/features/platform-admin/messages.ts` (`arama` bloğu)
- Test: `apps/web/tests/features/okul-arama-dialog.test.tsx` (yeni)

**Interfaces:**
- Consumes: `fetchAdminOrganizations` + `platformAdminKeys.organizations()` (eski tam
  liste — Kilit karar 1 kalan tüketicisi); `NAV_GRUPLARI`
  (`components/layout/admin-nav-items.ts` — yaprak modül, döngüsel import YOK).
- Produces: `OkulAramaDialog({ acik, onAcikChange })`.

- [ ] **Step 1: Dialog bileşeni** — recon-7 §9 yolu: `Dialog open={acik}
  onOpenChange={onAcikChange}` + `DialogContent className="top-24 max-w-lg translate-y-0"`
  (tailwind-merge override kanıtlı) + `sr-only` `DialogTitle`/`DialogDescription` +
  `Input autoFocus` + iki bölüm: **Okullar** (`useQuery(organizations(),
  fetchAdminOrganizations, { enabled: acik })`;
  `organizationName.toLocaleLowerCase('tr').includes(sorgu.toLocaleLowerCase('tr'))`,
  ilk 8 sonuç, tıklama → `navigate(\`/admin/organizations/\${id}\`)` + kapat) ve
  **Sayfalar** (`NAV_GRUPLARI` düz listesi etiket filtreli). Sorgu boşken sayfalar tam,
  okullar gizli. Durumlar: yükleniyor Skeleton, hata kısa metin + tekrar dene, boş
  `arama.bosSonuc`. Ok-tuşu gezinmesi devir.
- [ ] **Step 2: AdminShell entegrasyonu** — header sol blokta kimlik pili yanına
  `Button variant="ghost"` + `Search` ikonu + `aria-label={….arama.ac}`; `useEffect`
  keydown: `(e.metaKey || e.ctrlKey) && e.key === 'k'` → `preventDefault()` + aç
  (yorum: input odak istisnası gerekmez — kombinasyon yazıyla çakışmaz).
- [ ] **Step 3: Testler** — filtreleme ('İlk Adım' ↔ 'ilk' tr duyarsızlık), sonuç
  tıklaması navigate, boş sonuç; admin-shell: Ctrl+K ile açılış. (Yeni test dosyası
  admin-shell'i DEĞİL doğrudan dialog'u render eder — mock yükü düşük kalır.)
- [ ] **Step 4: Koş** — yeni test + admin-shell + `npm run typecheck`.
- [ ] **Step 5: Commit** — `feat(admin): G43 P2 — ⌘K okul/sayfa arama diyaloğu (paketsiz, istemci filtre)`

### Task 9: Askı ekranı destek e-postası CTA

**Files:**
- Create: `apps/web/src/lib/destek.ts`
- Modify: `apps/web/src/routes/organization-suspended.tsx` (action bloğu ~:124-130)
- Modify: `apps/web/src/features/auth/messages.ts` (`askidaOkul` bloğuna `destekCta` +
  `destekKonu(okul)`)
- Test: `apps/web/tests/routes/organization-suspended.test.tsx` (MEVCUT — doğrulandı)

**Interfaces:**
- Produces: `export const DESTEK_EPOSTA = '<kontrolörün verdiği adres>';`
  (`lib/destek.ts` — Kilit karar 8; uygulayıcı adresi görev dispatch'inden alır,
  placeholder'la commit YASAK).

- [ ] **Step 1: `lib/destek.ts`** — tek sabit + yorum (adres değişimi = tek satır
  commit; env BİLİNÇLİ kullanılmadı — Kilit karar 8).
- [ ] **Step 2: CTA** — action `<div className="flex gap-3">` bloğuna üçüncü eleman
  (`Button asChild` KANITLI — button.tsx:3,43,48 Radix Slot; depo emsali
  aday-karti.tsx:246):

```tsx
<Button asChild variant="secondary">
  <a href={`mailto:${DESTEK_EPOSTA}?subject=${encodeURIComponent(AUTH_METIN.askidaOkul.destekKonu(okulAdi))}`}>
    {AUTH_METIN.askidaOkul.destekCta}
  </a>
</Button>
```

  Mobilde üç buton taşarsa `flex-wrap` (görsel kontrol). i18n:
  `destekCta: 'Destek ekibine yaz'`;
  `destekKonu: (okul: string | null) => okul ? \`\${okul} — hesap erişimi hakkında\` : 'Hesap erişimi hakkında'`.
- [ ] **Step 3: Test** — `getByRole('link', { name: …destekCta })` href'i `mailto:` +
  adres + encode edilmiş konu; okul adı doluyken konuda ad geçer.
- [ ] **Step 4: Koş** — ilgili vitest + `npm run typecheck`.
- [ ] **Step 5: Commit** — `feat(giris): G43 P2 — askıda/kapatıldı ekranına destek e-postası CTA (mailto + konu satırı)`

### Task 10: Talepler + Denetim filtrelerinin URL'ye taşınması, Not kolonu kırpma

**Files:**
- Modify: `apps/web/src/routes/admin/requests.tsx` (`?durum=` paramı; Not kırpma)
- Modify: `apps/web/src/features/platform-admin/components/audit-listesi.tsx`
  (`urlSenkron` prop'u — YALNIZ rota kipi, Kilit karar 12)
- Modify: `apps/web/src/routes/admin/audit.tsx` (`urlSenkron` verir)
- Test: `apps/web/tests/routes/admin-requests.test.tsx`, `admin-audit.test.tsx`

**Interfaces:**
- Consumes: `transport/index.tsx:107-115` tek-param kalıbı; `lottery/applications.tsx`
  çok-alan kalıbı.
- Produces: `AuditListesi` prop'u `urlSenkron?: boolean` (`organizationId` ile birlikte
  `true` verilmesi yorumla yasaklanır).

- [ ] **Step 1: requests `?durum=`** — `useState<TalepFiltre>` → `useSearchParams`;
  bilinmeyen değer `pending`'e düşer (`includes` kontrolü);
  `setSearchParams({ durum }, { replace: true })`. queryKey değişmez.
- [ ] **Step 2: requests Not kırpma** — Not `<td>`'sine `max-w-56 truncate` +
  `title={row.note ?? undefined}`.
- [ ] **Step 3: audit URL senkronu** — `urlSenkron` true iken `kapsamSecim/islem/
  baslangic/bitis` URL'den okunur, her set'te `setSearchParams(next, { replace: true })`
  (debounce yok — serbest metin alanı yok). Varsayılanlar (`SENTINEL_TUMU`, boş tarih)
  URL'ye YAZILMAZ (param silinir).
- [ ] **Step 4: Testler** — requests: `?durum=resolved` açılış; geçersiz → pending.
  audit: seçim URL'ye yazar; `?kapsam=platform` açılış uygular; okul-detay kipinde
  URL'ye yazılmadığı asserti.
- [ ] **Step 5: Koş** — iki route testi + `npm run typecheck`.
- [ ] **Step 6: Commit** — `feat(admin): G43 P2 — Talepler/Denetim filtreleri URL senkronlu, Not kolonu kırpma`

### Task 11: Kapanış — doküman + tam süit + duman

**Files:**
- Modify: `teknik-mimari.md` (ilgili bölümler — anahtar uzayı/arama RPC'si §7-§8
  alanına, ekran değişiklikleri §11 envanterine; kesin bölüm seçimi uygulayıcıda,
  rapora yazılır)
- Modify: `docs/audit/43-platform-admin-denetimi.md` (kapanan bulgulara ✅: 1b/2, 1b/3,
  1b/4, 1b/6-mutasyon-kanadı, §4 #1-3-4, ilgili matris satırları)
- Modify: `supabase/tests/database/95_g40_grant_paritesi.sql:5-6` (yalnız yorum:
  "92-94 boş" notu bayat — 92 P1, 93 P2 kullandı)
- (Başka kod dosyası YOK)

- [ ] **Step 1: Tam süit** — `npx -y supabase@2.116.0 test db` (93 dahil 100 dosya) +
  `cd apps/web && npm run test` + `npm run build` + `npm run lint` +
  `npm run check:bundle`. TÜM çıktılar rapora.
- [ ] **Step 2: Canlı duman (yerel)** — ⚠ SIFIRINCI ADIM (doğrulama B7): `/admin` aal2
  kapısının arkasında — platform admin fikstürüne TOTP faktörü kurulur ve yerel
  RFC6238 betiğiyle aal2 oturumu açılır (G43 P1 duman kalıbı AYNEN; Paket 1 bunu
  çalıştırdı). Sonra Playwright MCP: (a) /admin nav 3 grup + rozet sayısı, (b) okul
  listesinde arama → URL değişimi + süzülme, (c) ⌘K ile okul bulup detaya atlama,
  (d) Sistem kartı render, (e) /organization-suspended CTA href kontrolü (bir org
  SQL'le suspended yapılır — P1 kalıbı). İki temada hızlı görsel tur.
- [ ] **Step 3: Doküman commit'i** — `docs(admin): G43 P2 kapanış — teknik-mimari revizyonları + denetim raporu işaretleri`.

---

## Devir (bu planda BİLİNÇLİ kapsam dışı)
- Talepler imleçli sayfalama (tavan 200 yeterli).
- Kullanıcı seçimli liste sıralaması (Kilit karar 11 — `created_at desc` sabit).
- Eski `admin_list_organizations()`'daki `staff_count` 'accounting' regresyonu
  (Kilit karar 13 — yeni RPC doğru doğdu; eski RPC'nin kalan tüketicileri personel
  sayısı göstermiyor).
- `admin-tablo` ortak bileşeni (§4 #6), accent-pill (#7), PersonelSekmesi (#5),
  hata haritası birleştirme (#9), plans okuma yolu (#10).
- /admin/sessions + ticket_id + Kullanıcılar sekmesi — Paket 3.
- Okul detayı Özet+Kullanım sekme birleşmesi; ⌘K ok-tuşu gezinmesi; guardian/teacher
  org-durumu koşulu (Paket 1 devri).
