# G43 Paket 1 — Güvenlik/Doğruluk Çekirdeği Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Platform admin panelinin dört onaylı kritik/yüksek kusurunu kapatmak: K1 askıya-alma no-op'u, K2 MFA/aal2 + oran sınırı eksiği, Y5 bayrak-geri-alınınca-oturum kilidi, Y2 MRR/süresi-geçmiş ölçütü.

**Architecture:** Tüm zorlama DB katmanında (G38 enjeksiyon emsali: `current_org_ids`/`current_role`/`ef_rol_baglami` üyelik dallarına org-aktif koşulu; kritik admin yazma RPC'lerine aal2 kapısı; yazma bekçisine bayrak koşulu). Frontend yalnız doğru ekranı gösterir (`/organization-suspended`, MFA-zorunlu ekranı, süresi-geçmiş vurgusu) — §6.3 "frontend kontrol güvenlik değil".

**Tech Stack:** Postgres/RLS + plpgsql (Supabase migrations, pgTAP), Deno Edge Function (platform-admin), React 19 + TanStack Query + vitest.

**Spec:** `docs/audit/43-platform-admin-denetimi.md` §1 (K1, K2, Y5, Y2/MRR). Bu plan bir karşıt-doğrulama turundan geçti (3 Opus merceği); bulguları işlenmiştir.

## Global Constraints

- Yeni migration damgaları `20260829180000`'den BÜYÜK: `20260901100000`, `20260901110000`, `20260901120000`, `20260901130000`. Her migration başına yorum olarak rollback SQL'i.
- G40 grant modeli: YENİ fonksiyon `revoke all ... from public, anon, authenticated;` üçlüsü + açık grant. `create or replace` MEVCUT fonksiyonun ACL'ini korur — gövde değişirken ACL satırı YENİDEN YAZILMAZ. **"Birebir kopyala" atıfları GÖVDE-YALNIZ aralıklardır — revoke/grant satırları aralık DIŞIDIR.**
- ⚠ **KOPYALAMADAN ÖNCE EN SON TANIMI DOĞRULA:** bir RPC gövdesini taşımadan önce `grep -n "create or replace function public.<ad>" supabase/migrations/*.sql` koştur; birden çok tanım varsa EN BÜYÜK damgalı dosyadaki gövde esastır. (Doğrulama turu bulgusu: `admin_set_org_status` iki kez tanımlı; eski kaynaktan kopya G38 `destek_oturumu_yasak` kapısını SİLERDİ.)
- Yerel Supabase pinli: `npx -y supabase@2.116.0 db reset` / `test db` (repo kökünden). Vitest/build: `apps/web` içinden `npm run test -- --run <dosya>` / `npm run build` / `npm run lint` / **`npm run check:bundle`** (bütçe 260 KB — build bütçeyi ÖLÇMEZ, ayrı script).
- Commit'ler Türkçe gövde + İngilizce tip (`fix|test|docs`), trailer `Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>`. Dal `dev`, her task tek commit.
- i18n zorunlu (JSX'e Türkçe gömme yasak); ham hex/rastgele ölçü yasak; Badge 5 tone sabit. DB enum/CHECK değerleri değişmez.
- Yeni hata literalleri: `mfa_gerekli` (yeni), `hiz_siniri` (mevcut). EF `ERROR_STATUS` + İKİ istemci hata haritası (`mapPlatformAdminError`, `mapSupportSessionError`) güncellenmeden literal kullanılamaz.
- pgTAP dosyası `92_g43_guvenlik_cekirdegi.sql` DÖRT görevde bölüm bölüm büyür: her bölüm ekleyen görev dosya başındaki `plan(N)` sayacını KENDİ assert sayısı kadar ARTIRMAK zorundadır (unutulursa tüm dosya kırmızı olur ve "assert yanlış" gibi görünür).

## Kilit tasarım kararları

1. **K1 zorlama noktası:** org-aktif koşulu ÜÇ yardımcı fonksiyonun ÜYELİK dallarına: `current_org_ids()` (134 policy), `current_role(org)` (`role_can` yolu), `ef_rol_baglami(p_org)` (EF'lerin tek rol kapısı). DESTEK OTURUMU dalları ÜÇÜNDE DE MUAF (askıdaki okula destek verilebilir).
2. **Askıdaki okulun tespiti:** üyelik sorgusu askıdaki org'u artık göremez → `memberships` boşalır. Yeni dar DEFINER RPC `get_my_suspended_orgs()` — çağıranın KENDİ, `status <> 'active'` (suspended **ve** cancelled; CHECK üç değerli, cancelled'ı da yanlış "/no-organization" mesajından kurtar) org'larını `id + name + status` olarak döner. `RequireOrg` boş-üyelik dalında YALNIZ dallanma için kullanır; **ekranın kendi ters-guard'ı bu RPC'yi KULLANMAZ** (bkz. karar #8).
3. **KVKK bilinçli kabul:** askı TOTAL kilittir — `/settings/privacy` dahil kapanır. Rıza/veri hakları kanalı destek e-postası; istisna gerekirse ayrı kart. Task 9 dokümantasyonuna yazılır.
4. **K2 kapı biçimi ve KAPSAM ÖLÇÜTÜ:** STRICT aal2 bloğu (aşağıda) 7 RPC'ye INLINE eklenir. Ölçüt: **kiracının erişimini/lisansını değiştiren yazmalar** — `admin_start_support_session`, `admin_set_org_status`, `admin_change_plan`, `admin_extend_subscription`, `admin_update_plan`, `admin_set_feature_override`, `admin_resolve_subscription_request` (doğrulama bulgusu: resolve, change_plan/extend'i İÇERİDEN ÇAĞIRMAZ — kendisi kapılanmalı). **Kapı DIŞI bırakılanlar (gerekçeli):** `admin_end_all_support_sessions` = acil kill-switch, MFA cihazı kayıpken de çalışmalı (oturum KAPATMAK güvenliği azaltmaz); destek yazışma RPC'leri (`admin_reply/close/set_priority/mark_read`) = iletişim, lisans/veri erişimi değiştirmez; `end_support_session`/`decide_support_write` = okul tarafı da çağırır, okul kullanıcısına MFA dayatılamaz (G32). Bu ölçüt Task 9'da §5.4'e yazılır.
5. **K2 frontend kapısı:** `RequirePlatformAdmin` bayrak TRUE ise `getAuthenticatorAssuranceLevel()` (yerel JWT): `currentLevel==='aal2'` → geç; `nextLevel==='aal2'` → `/auth/dogrulama` — **bu dal gerçek ağaçta ÖLÜ koddur** (router.tsx:326-334: `MfaChallengeGate` bu guard'ın EBEVEYNİ, aynı durumu önce yakalar); mfa-gate'in FAIL-OPEN hata dalına karşı DERİNLEMESİNE SAVUNMA olarak tutulur ve kod yorumuyla işaretlenir; hiç faktör yok → tam-sayfa `MfaZorunluEkrani`.
6. **Org'suz platform admin MFA kurabilmeli (doğrulama bulgusu — kilit döngüsü):** `/settings/profile` RequireOrg İÇİNDE; org'suz (veya tek org'u askıda) admin oraya gidemez → kurulum sihirbazı (`features/mfa/components/kurulum-sihirbazi.tsx`) **MfaZorunluEkrani'nın İÇİNE gömülür** — yönlendirme YOK, ekran lazy chunk'ta.
7. **Y2 ölçüt:** `aktif_abonelik`/`mrr` + `current_period_end > now()`; `yaklasan` penceresi `now() - interval '90 days'` … `now() + interval '7 days'` (alt sınır TAMAMEN kaldırılMAZ — sınırsız pencere ölü satır biriktirir; 90 gün operasyon ufku) + yeni `suresi_gecmis` TOPLAM sayacı (penceresiz). `durum_dagilimi` ESKİ ölçütte KALIR (status-bazlı dağılım başka soru); Task 4 karta i18n dipnot ekler. Abonelik cron'u kapsam dışı (ürün kararı).
8. **Ters-guard TEK KAYNAK (bloklayıcı bulgu):** `/organization-suspended` ekranının panele-dönüş kararı YALNIZ `useOrganization().memberships` üzerinden (no-organization.tsx:61-63 kalıbı) — RequireOrg ile ASLA ayrışamaz, döngü/yanlış-ekran imkânsızlaşır. Askı kalkışını fark etmek için ekran mount'ta `refetch()` çağırır + "Tekrar dene" düğmesi `refetch()`.

STRICT aal2 bloğu (7 RPC'de platform `yetkisiz` kapısından HEMEN SONRA):

```sql
  -- G43 K2 (STRICT aal2 — ef_rol_baglami'deki kapının [20260828190000:170-173]
  -- 'faktörsüz muaf' dalı BİLEREK YOK: amaç platform hesabında kurulumu zorlamak):
  if coalesce((select auth.jwt() ->> 'aal'), 'aal1') <> 'aal2' then
    raise exception 'mfa_gerekli';
  end if;
```

## Kaynak gövde atıfları (gövde-yalnız; Global Constraints'teki grep doğrulaması ŞART)

| RPC/fonksiyon | EN SON gövde |
| :--- | :--- |
| `current_org_ids` / `current_role` / `ef_rol_baglami` | `20260828190000_g38_enjeksiyon.sql:33-51 / :58-80 / :148-203` |
| `admin_extend_subscription` | `20260804130000_platform_admin_rpc.sql:125-167` |
| `admin_change_plan` | `20260804130000_platform_admin_rpc.sql:197-249` |
| `admin_set_feature_override` | `20260804130000_platform_admin_rpc.sql:311-357` |
| `admin_set_org_status` | **`20260828210000_g38_oturum_rpc.sql:369-407`** (G38 `destek_oturumu_yasak` kapısı DAHİL — 20260804130000'deki eski tanım KULLANILMAZ) |
| `admin_start_support_session` | `20260828210000_g38_oturum_rpc.sql:53-143` |
| `admin_update_plan` | `20260828110000_g35_admin_update_plan.sql:22-78` |
| `admin_resolve_subscription_request` | grep ile en son tanımı bul (beklenen: `20260828170000_g37_destek_admin_rpc.sql:451-496`) |
| `admin_dashboard_stats` | `20260828170000_g37_destek_admin_rpc.sql:319-389` |
| `destek_yazma_bekci` / `destek_yazma_engelli` | `20260828200000_g38_yazma_bekci.sql:50-68 / :126-144` |
| `protect_platform_admin_flag` | `20260727214711_platform.sql:147-155` |

## File Structure

| Dosya | Sorumluluk |
| :--- | :--- |
| `supabase/migrations/20260901100000_g43_askiya_alma.sql` | K1: 3 fonksiyon + `get_my_suspended_orgs` |
| `supabase/migrations/20260901110000_g43_dashboard_olcut.sql` | Y2: `admin_dashboard_stats` |
| `supabase/migrations/20260901120000_g43_bayrak_oturum.sql` | Y5: bekçiler + flag trigger |
| `supabase/migrations/20260901130000_g43_aal2_kapisi.sql` | K2: 7 RPC kapısı |
| `supabase/tests/database/92_g43_guvenlik_cekirdegi.sql` | Bölüm A/B/C/D pgTAP (ad `92_` — mevcut numara düzeni korunur, `100_` leksikografik olarak `24_`'ten önce koşardı) |
| `apps/web/src/routes/organization-suspended.tsx` | Yeni ekran |
| `apps/web/src/routes/mfa-zorunlu.tsx` | Yeni ekran (lazy; sihirbaz gömülü) |
| `apps/web/src/routes/guards.tsx` | RequireOrg dalı + RequirePlatformAdmin aal kontrolü + `import { supabase } from '../lib/supabase';` (yeni import; lib/supabase zaten eager zincirde — use-organization.tsx:4 — bundle etkisi 0) |
| `apps/web/src/routes/router.tsx` | Yeni lazy rota |
| `apps/web/src/features/auth/messages.ts` | `askidaOkul` + `mfaZorunlu` bölümleri (çıkış anahtarı `cikis` — noOrganization.cikis hizası) |
| `apps/web/src/features/platform-admin/api.ts:162` | `DashboardStats`e alan (tip adı budur; `AdminDashboardStats` YOK — `features/dashboard/api.ts:24`teki aynı adlı tiple KARIŞTIRMA) |
| `apps/web/src/features/platform-admin/messages.ts` | `yaklasan` bölümü + `mapPlatformAdminError` |
| `apps/web/src/features/support-session/messages.ts` | `mapSupportSessionError`'a `mfa_gerekli` (start_session EF'ten GEÇMEZ, doğrudan rpc) |
| `apps/web/src/routes/admin/index.tsx` · `admin/organizations/index.tsx` | UI vurguları |
| `supabase/functions/platform-admin/index.ts` | `suresiGecmis`; `mfa_gerekli:403` + `hiz_siniri:429`; assertRate + yerel `serviceClient()` |
| `apps/web/tests/routes/guards.test.tsx` · `admin-dashboard.test.tsx` · `admin-organizations.test.tsx` · `auth-h1-sozlesmesi.test.tsx` + 2 yeni route testi | vitest |
| `supabase/tests/database/24_platform_admin.sql` · `87_g35_platform_panel.sql` · `90_g38_destek_oturumu.sql` | claims/fikstür güncellemeleri (88/91 KONTROL EDİLDİ, bu RPC'leri çağırmıyor — kapsam dışı) |
| `teknik-mimari.md` · `docs/audit/43-platform-admin-denetimi.md` | Task 9 |

---

### Task 1: K1 — Askıya alma DB zorlaması

**Files:**
- Create: `supabase/migrations/20260901100000_g43_askiya_alma.sql`
- Create: `supabase/tests/database/92_g43_guvenlik_cekirdegi.sql` (Bölüm A; dosya başına `plan(N)` bu bölümün assert sayısıyla açılır)

**Interfaces:**
- Consumes: kaynak tablodaki üç fonksiyon gövdesi.
- Produces: `public.get_my_suspended_orgs() returns table (organization_id uuid, organization_name text, organization_status text)` — Task 2 `supabase.rpc('get_my_suspended_orgs')`.

- [ ] **Step 1: Failing pgTAP (Bölüm A)** — `24_platform_admin.sql` fikstür kalıbıyla:

```sql
-- A1: aktif org'da üye current_org_ids'te org'u görür (taban)
-- A2: org suspended → aynı üyenin current_org_ids() BOŞ
-- A3: aynı üyenin children SELECT'i 0 satır
-- A4: current_role(org) NULL
-- A5: get_my_suspended_orgs() 1 satır, doğru ad + organization_status='suspended'
-- A6: org 'cancelled' → get_my_suspended_orgs yine 1 satır (status <> 'active' sözleşmesi)
-- A7: platform admin + aktif support_sessions satırı → admin'in current_org_ids()'i
--     askıdaki org'u İÇERİR (destek muafiyeti)
-- A8: ef_rol_baglami(askıdaki org) üyelik dalı NULL rol döner (claims'e "aal":"aal2" koy)
-- A9: org 'active'e dönünce üyenin current_org_ids()'i org'u tekrar içerir
```

- [ ] **Step 2: KIRMIZI gör** — `npx -y supabase@2.116.0 db reset` + `test db`.
- [ ] **Step 3: Migration** — rollback başlığı (`20260828190000:33-51/:58-80/:148-203 gövdelerini AYNEN geri yükle; drop function if exists public.get_my_suspended_orgs();`). Gövdeler:

```sql
create or replace function public.current_org_ids()
returns setof uuid
language sql stable security definer set search_path = public
as $$
  select m.organization_id
  from organization_members m
  join organizations o on o.id = m.organization_id
  where m.user_id = auth.uid()
    and m.status = 'active'
    and o.status = 'active'          -- G43 K1: aktif olmayan okul üyelikten düşer
  union
  select s.organization_id
  from support_sessions s
  where s.admin_id = auth.uid()
    and s.ended_at is null
    and s.expires_at > now()
    and (select p.is_platform_admin from profiles p where p.id = auth.uid());
$$;

create or replace function public.current_role(org uuid)
returns text
language sql stable security definer set search_path = public
as $$
  select coalesce(
    (select m.role
       from organization_members m
      where m.user_id = auth.uid()
        and m.organization_id = org
        and m.status = 'active'
        and exists (select 1 from organizations o
                     where o.id = org and o.status = 'active')  -- G43 K1
      limit 1),
    (select 'owner'
       from support_sessions s
      where s.admin_id = auth.uid()
        and s.organization_id = org
        and s.ended_at is null
        and s.expires_at > now()
        and (select p.is_platform_admin from profiles p where p.id = auth.uid())
      limit 1));
$$;
```

`ef_rol_baglami`: gövde BİREBİR, TEK ek — üyelik SELECT'ine (`:175-180`) `and exists (select 1 from organizations o where o.id = p_org and o.status = 'active')`. Destek dalı (`:186-193`) değişmez. Üç fonksiyona ACL satırı yazılmaz.

```sql
create or replace function public.get_my_suspended_orgs()
returns table (organization_id uuid, organization_name text, organization_status text)
language sql stable security definer set search_path = public
as $$
  select o.id, o.name, o.status
  from organization_members m
  join organizations o on o.id = m.organization_id
  where m.user_id = auth.uid()
    and m.status = 'active'
    and o.status <> 'active';        -- suspended VE cancelled (CHECK üç değerli)
$$;

revoke all on function public.get_my_suspended_orgs() from public, anon, authenticated;
grant execute on function public.get_my_suspended_orgs() to authenticated;
```

- [ ] **Step 4: YEŞİL gör** — 92 Bölüm A + TÜM süit (özellikle 90_g38, 24). Kırmızıya dönen olursa önce fikstür org'unun statüsüne bak; iddiayı gevşetme.
- [ ] **Step 5: Commit** — `fix(admin): G43 K1 — askıya alma gerçek yaptırım (org-aktif koşulu + get_my_suspended_orgs)`.

**Anti-pattern guards:** Destek dallarına statü koşulu EKLEME. Policy metinlerine DOKUNMA. `mfa_aal2_kapisi`/bekçi DO döngülerine dokunma.

---

### Task 2: K1 — `/organization-suspended` ekranı + RequireOrg dalı

**Files:**
- Create: `apps/web/src/routes/organization-suspended.tsx`
- Modify: `apps/web/src/routes/guards.tsx` (import + RequireOrg)
- Modify: `apps/web/src/routes/router.tsx` (no-organization kardeşi lazy rota; emsal `:318`)
- Modify: `apps/web/src/features/auth/messages.ts` (`askidaOkul.{baslik,aciklamaAskida,aciklamaKapatildi,tekrarDene,cikis}`)
- Test: `apps/web/tests/routes/guards.test.tsx` + yeni `apps/web/tests/routes/organization-suspended.test.tsx`; `auth-h1-sozlesmesi.test.tsx` render-noktası sayısı +1

**Interfaces:**
- Consumes: `get_my_suspended_orgs` (Task 1); `useOrganization` (`memberships`, `refetch`).
- Produces: rota `/organization-suspended`; guards sorgu anahtarı `['user', userId, 'suspended-orgs']` (BİLEREK `['platform-admin']` prefix'i DIŞI — kök-invalidate çakışmasın).

- [ ] **Step 1: Mock genişletme + failing vitest** — guards.test.tsx'teki `vi.mock('../../src/lib/supabase')` fabrikası ŞU AN yalnız `{ supabase: { from: vi.fn() } }`; `rpc: vi.fn()` ve `auth: { mfa: { getAuthenticatorAssuranceLevel: vi.fn() } }` EKLENİR (mfa-gate.test.tsx kalıbıyla birleşik), `beforeEach`'te ikisine varsayılan çözünürlük verilir (mevcut testler yeni dallara takılmasın). Senaryolar: (a) üyelik boş + RPC 1 satır → `/organization-suspended`; (b) RPC boş/hata → mevcut `/no-organization` (SENKRON assert'li mevcut döngü-düzeltme testi YEŞİL KALMALI — pending'de bloklamak YASAK); (c) platform-admin dalı önceliğini korur; (d) **döngü kanıtı**: askı kalktı senaryosunda (memberships dolu) ekran '/'e yönlendirir ve RequireOrg onu geri POSTALAMAZ.
- [ ] **Step 2: FAIL gör** — `npm run test -- --run tests/routes/guards.test.tsx`.
- [ ] **Step 3: Uygula** —
  - guards.tsx başına: `import { supabase } from '../lib/supabase';`
  - RequireOrg — hook, `usePlatformAdminSelf` çağrısından HEMEN SONRA, `if (status === 'loading')` satırından ÖNCE (koşulsuz-hook kuralı):

```tsx
const suspendedQuery = useQuery({
  queryKey: ['user', userId ?? 'anonim', 'suspended-orgs'],
  queryFn: async () => {
    const { data, error } = await supabase.rpc('get_my_suspended_orgs');
    if (error) throw new Error('bilinmeyen');
    return (data ?? []) as Array<{ organization_id: string; organization_name: string; organization_status: string }>;
  },
  enabled: bosMu && isPlatformAdmin !== true,
});
```

  - `bosMu` dalının İÇİNE (admin kontrolünden sonra, /no-organization'dan önce) — pending BEKLENMEZ, tek pozitif kapı:

```tsx
if (suspendedQuery.isSuccess && (suspendedQuery.data?.length ?? 0) > 0) {
  return <Navigate to="/organization-suspended" replace />;
}
return <Navigate to="/no-organization" replace />;
```

  - `organization-suspended.tsx`: `no-organization.tsx` BİREBİR iskeleti (üç-durum, `titleAs="h1"`, Çıkış Yap → anahtar `cikis`). **Ters guard TEK KAYNAK (Kilit karar #8): `memberships.length > 0` → `Navigate to="/"` — kendi RPC sorgusu YOK.** Ekran adı/metni için `get_my_suspended_orgs`'u YALNIZ görüntü amaçlı çağırır (`useQuery`, hata durumunda jenerik metin); `organization_status === 'cancelled'` ise `aciklamaKapatildi`, değilse `aciklamaAskida`. Mount'ta `useEffect` ile `refetch()` (OrganizationContextValue) + "Tekrar dene" düğmesi `refetch()` — askı kalkışı F5'siz fark edilir. İkon `ShieldAlert`.
  - router.tsx: lazy `OrganizationSuspendedPage` + `{ path: '/organization-suspended', element: suspended(<OrganizationSuspendedPage />) }` (RequireAuth altında, RequireOrg dışında).
- [ ] **Step 4: YEŞİL gör** — guards + yeni route testi + auth-h1 sözleşmesi; `npm run build`.
- [ ] **Step 5: Commit** — `fix(admin): G43 K1 — /organization-suspended ekranı + RequireOrg askıda dalı`.

**Anti-pattern guards:** `features/platform-admin/api.ts`'ten import ETME (guards eager). Ekranın panele-dönüş kararını RPC'ye BAĞLAMA (çift kaynak = G38 sonsuz-döngü mekanizması, guards.tsx:59-77). Anahtarı `['platform-admin', ...]` yapMA.

---

### Task 3: Y2 — `admin_dashboard_stats` ölçütleri (DB + EF + tip)

**Files:**
- Create: `supabase/migrations/20260901110000_g43_dashboard_olcut.sql`
- Modify: `supabase/functions/platform-admin/index.ts:240-255`
- Modify: `apps/web/src/features/platform-admin/api.ts:162` (`DashboardStats`)
- Modify: `apps/web/tests/routes/admin-dashboard.test.tsx:24` (`stats()` fikstürüne `suresiGecmis: 0` — zorunlu alan, tip hatası verir)
- Test: `92_g43_guvenlik_cekirdegi.sql` Bölüm B (`plan(N)` artır)

**Interfaces:**
- Consumes: gövde `20260828170000:319-389`.
- Produces: jsonb'ye `suresi_gecmis` (int, TOPLAM — penceresiz); `yaklasan` penceresi `[now()-90 gün, now()+7 gün]`, `order by current_period_end asc` (geçmiş başta). EF: `suresiGecmis`. Karar: 90 gün alt sınır — sınırsız pencere ölü satır biriktirirdi (doğrulama bulgusu); 90 günden eski geçmişler yalnız `suresi_gecmis` sayacında.

- [ ] **Step 1: Failing pgTAP (Bölüm B)** —

```sql
-- B1: current_period_end 3 gün geçmiş 'active' abonelik → aktif_abonelik SAYMAZ
-- B2: mrr o planın fiyatını İÇERMEZ
-- B3: suresi_gecmis >= 1
-- B4: yaklasan dizisi o org'u İÇERİR (jsonb @> organization_id)
-- B5: gelecekte biten aktif abonelik aktif_abonelik'te SAYILIR (regresyon)
-- B6: 91 gün önce bitmiş abonelik yaklasan'da YOK ama suresi_gecmis'te SAYILIR
```

- [ ] **Step 2: KIRMIZI gör.**
- [ ] **Step 3: Migration** — gövde `:319-389`'dan taşınır (rollback: aynı aralığı geri yükle), DÖRT değişiklik:

```sql
    'aktif_abonelik', (select count(*) from guncel
       where subscription_status = 'active' and current_period_end > now()),
    'mrr', coalesce((
      select sum(pl.price_monthly)
      from guncel g join plans pl on pl.code = g.plan_code
      where g.subscription_status = 'active' and g.current_period_end > now()
    ), 0),
    'suresi_gecmis', (select count(*) from guncel
       where subscription_status in ('trialing','active','past_due')
         and current_period_end <= now()),
    ...
    'yaklasan', coalesce((
      select jsonb_agg(jsonb_build_object(/* :372-379 alanları AYNEN */)
             order by g.current_period_end asc)
      from guncel g
      where g.subscription_status in ('trialing','active','past_due')
        and g.current_period_end between now() - interval '90 days'
                                     and now() + interval '7 days'
    ), '[]'::jsonb)
```

  (`isExpired` paritesi: `subscription/api.ts:101-105`. `durum_dagilimi`/`donusum` DEĞİŞMEZ.) ACL satırı yazılmaz.
- [ ] **Step 4: YEŞİL gör** — 92-B + tam süit; `87_g35_platform_panel.sql:74-75` kırmızıysa fikstür tarihini `now()+interval '30 days'` yap (iddiayı gevşetme).
- [ ] **Step 5: EF + tip + fikstür** — EF: `suresiGecmis: d.suresi_gecmis,`; `DashboardStats`e `suresiGecmis: number;`; admin-dashboard.test.tsx `stats()` fikstürüne `suresiGecmis: 0`. `npm run build` temiz.
- [ ] **Step 6: Commit** — `fix(admin): G43 Y2 — dashboard ölçütleri current_period_end'e bağlandı (+suresi_gecmis, 90 gün penceresi)`.

**Anti-pattern guards:** `durum_dagilimi`/`donusum` ölçütüne dokunma. Cron ekleme.

---

### Task 4: Y2 — Dashboard/liste UI vurgusu

**Files:**
- Modify: `apps/web/src/features/platform-admin/messages.ts` (`yaklasan` bölümü, satır ~151-156)
- Modify: `apps/web/src/routes/admin/index.tsx:129-181` (blok) + dağılım kartına dipnot
- Modify: `apps/web/src/routes/admin/organizations/index.tsx:178-180` (hücre)
- Test: `apps/web/tests/routes/admin-dashboard.test.tsx` + `apps/web/tests/routes/admin-organizations.test.tsx` (dosya adları KESİN — grep'le arama)

**Interfaces:**
- Consumes: `yaklasan[].currentPeriodEnd` (ISO), `suresiGecmis` (Task 3).
- Produces: messages `yaklasan` bölümünde YENİ anahtarlar (bölüm MEVCUT; `okulListesi` diye bölüm YOKTUR — uydurma yol yasak): `baslik: 'Süresi Dolan ve Yaklaşanlar'`, `bos: 'Süresi dolmuş ya da 7 gün içinde dolacak abonelik yok.'` (eski metin yeni pencereyle yanlış), `suresiDoldu: 'Süresi doldu'`, `srSuresiDoldu: 'süresi doldu'`, `dagilimDipnot: 'Dağılım abonelik durumu alanına göredir; süresi geçmişler dahildir.'`.

- [ ] **Step 1: Failing vitest** — dashboard: geçmiş `currentPeriodEnd`'li satırda `danger` tonlu "Süresi doldu" rozeti; organizations: geçmiş bitiş hücresinde `text-semantic-danger` + sr-only.
- [ ] **Step 2: FAIL gör.**
- [ ] **Step 3: Uygula** — `admin/index.tsx` rozet: `const gecmis = new Date(satir.currentPeriodEnd).getTime() < Date.now();` → `<Badge tone={gecmis || satir.subscriptionStatus === 'past_due' ? 'danger' : 'info'}>{gecmis ? M.yaklasan.suresiDoldu : PLATFORM_ADMIN_METIN.abonelikDurumEtiketi[satir.subscriptionStatus]}</Badge>`; dağılım kartı CardContent altına `<p className="text-caption text-natural-text-muted">{M.yaklasan.dagilimDipnot}</p>`. Organizations hücresi:

```tsx
<td className="px-4 py-3 text-body">
  {org.currentPeriodEnd ? (
    <span className={new Date(org.currentPeriodEnd).getTime() < Date.now() ? 'text-semantic-danger' : 'text-natural-text'}>
      {formatAbonelikBitisi(org.currentPeriodEnd)}
      {new Date(org.currentPeriodEnd).getTime() < Date.now() ? (
        <span className="sr-only">{PLATFORM_ADMIN_METIN.yaklasan.srSuresiDoldu}</span>
      ) : null}
    </span>
  ) : (
    <span className="text-natural-text">{PLATFORM_ADMIN_METIN.planYok}</span>
  )}
</td>
```

  (`Date` karşılaştırması sayısaldır — turkce-yerel bekçisi yalnız GÖSTERİM yollarını denetler, `formatAbonelikBitisi` aynen kalır.)
- [ ] **Step 4: YEŞİL gör** + `npm run build`.
- [ ] **Step 5: Commit** — `fix(admin): G43 Y2 — süresi geçmiş vurgusu (blok + rozet + hücre + dağılım dipnotu)`.

**Anti-pattern guards:** Yeni Badge tone icat etme. `formatAbonelikBitisi`/locale koduna dokunma.

---

### Task 5: Y5 — Bayrak geri alınınca oturum temizliği

**Files:**
- Create: `supabase/migrations/20260901120000_g43_bayrak_oturum.sql`
- Modify: `supabase/tests/database/90_g38_destek_oturumu.sql` (fikstür onarımı — aşağıda)
- Test: `92_g43_guvenlik_cekirdegi.sql` Bölüm C (`plan(N)` artır)

**Interfaces:**
- Consumes: bekçi gövdeleri `20260828200000:50-68/:126-144`; trigger `20260727214711:147-155`; incident döngüsü emsali `20260828210000:268-297`.

- [ ] **Step 1: Failing pgTAP (Bölüm C)** —

```sql
-- C1: platform admin + aktif oturum + bayrak service_role'la FALSE →
--     satır ended_at NOT NULL, ended_by='incident'
-- C2: audit_log'da support.session_ended + diff->>'ended_by'='incident'
-- C3: bayraksız kullanıcı + elle bırakılmış AÇIK oturum satırı →
--     kendi gerçek org'una INSERT lives_ok (bekçi bayraksızı tetiklemez — savunma katmanı)
```

- [ ] **Step 2: KIRMIZI gör.** ⚠ MEVCUT 90_g38'in de kırmızıya dönmesi BEKLENİR (aşağıdaki fikstür onarımı gerekir) — bu "iddia yanlış" değil "fikstür yeni trigger'ı hesaba katmıyor" durumudur.
- [ ] **Step 3: Migration** — rollback başlığıyla:
  1. `destek_yazma_bekci()` + `destek_yazma_engelli()` gövdeleri BİREBİR + oturum SELECT'lerinin WHERE'ine `and (select p.is_platform_admin from profiles p where p.id = v_uid)`. ACL satırı yazılmaz.
  2. `protect_platform_admin_flag()` yeni gövde (DEFINER DEĞİL ve öyle KALIR — `20260727214711:141-146`; başlığa karar notu: "incident bloğu yalnız postgres/service_role yolunda anlamlı — bayrak değişimi zaten yalnız o rollerden geçer, o roller support_sessions/audit_log'a yazabilir"):

```sql
create or replace function public.protect_platform_admin_flag()
returns trigger language plpgsql set search_path = public as $$
declare r record;
begin
  if new.is_platform_admin is distinct from old.is_platform_admin
     and current_user not in ('postgres','service_role','supabase_admin','supabase_auth_admin') then
    raise exception 'is_platform_admin yalniz servis rolleriyle degistirilebilir';
  end if;
  -- G43 Y5: bayrak GERİ ALINIRKEN açık oturumlar 'incident' ile kapanır
  -- (admin_end_all_support_sessions döngüsü emsal; actor_id NULL — cron emsali).
  if old.is_platform_admin = true and new.is_platform_admin = false then
    for r in
      update support_sessions s
         set ended_at = now(), ended_by = 'incident'
       where s.admin_id = new.id and s.ended_at is null
      returning s.id as sid, s.organization_id as org_id,
                (s.write_decision = 'approved') as write_enabled
    loop
      insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
      values (r.org_id, null, 'support.session_ended', 'support_session', r.sid,
              jsonb_build_object('ended_by', 'incident', 'write_enabled', coalesce(r.write_enabled, false)));
    end loop;
  end if;
  return new;
end; $$;
```

- [ ] **Step 4: 90_g38 fikstür onarımı (doğrulama bulgusu — plansız bırakılırsa 5 assert kırılır)** — `90_g38_destek_oturumu.sql:352` bayrağı false yapar, S1 oturumu (id `90303030-3030-3030-3030-303030303001`) o anda AÇIKTIR → yeni trigger onu kapatır. Satır 359'daki bayrak-geri-verme adımından SONRA: (a) `update support_sessions set ended_at = null, ended_by = null where id = '90303030-3030-3030-3030-303030303001';` (S1 yeniden açılır — assert 42/43/44/46 korunur); (b) trigger'ın yazdığı incident audit satırını sil: `delete from audit_log where action = 'support.session_ended' and entity_id = '90303030-3030-3030-3030-303030303001' and diff->>'ended_by' = 'incident';` (assert 135'in skaler alt sorgusu tek satır görmeli). İki adımın başına `-- G43 Y5 trigger onarımı` yorumu.
- [ ] **Step 5: YEŞİL gör** — 92-C + TAM süit (90_g38 dahil).
- [ ] **Step 6: Commit** — `fix(admin): G43 Y5 — bayrak düşünce oturumlar incident ile kapanır; bekçiler bayrağa bakar`.

**Anti-pattern guards:** Bekçi DO bağlama döngüsünü yeniden koşturma. `get_my_support_session` davranışına dokunma. 90_g38'de ASSERT gevşetme (yalnız fikstür onarımı).

---

### Task 6: K2 — 7 yazma RPC'sine aal2 kapısı (DB)

**Files:**
- Create: `supabase/migrations/20260901130000_g43_aal2_kapisi.sql`
- Modify: `supabase/tests/database/24_platform_admin.sql`, `87_g35_platform_panel.sql`, `90_g38_destek_oturumu.sql` (claims — 88/91 kapsam dışı, kontrol edildi)
- Modify: `supabase/functions/platform-admin/index.ts:60-69` (`mfa_gerekli: 403`)
- Modify: `apps/web/src/features/platform-admin/messages.ts` (`mapPlatformAdminError`) **VE** `apps/web/src/features/support-session/messages.ts` (`mapSupportSessionError`) — `mfa_gerekli: 'Bu işlem için iki adımlı doğrulama gerekiyor.'` (start_session EF'ten geçmez, doğrudan rpc + kendi haritası)
- Test: `92_g43_guvenlik_cekirdegi.sql` Bölüm D (`plan(N)` artır)

**Interfaces:**
- Consumes: "Kaynak gövde atıfları" tablosu (yukarıda) — 7 RPC: start_support_session, set_org_status (**20260828210000:369-407**), change_plan, extend_subscription, update_plan, set_feature_override, resolve_subscription_request. Her kopyadan önce grep doğrulaması (Global Constraints).
- Produces: 7 RPC platform kapısından hemen sonra STRICT aal2 bloğunu taşır; yeni literal `mfa_gerekli`.

- [ ] **Step 1: Failing pgTAP (Bölüm D)** — claims'te aal YOKKEN 7 RPC için `throws_ok(..., 'P0001', 'mfa_gerekli', ...)`; `"aal":"aal2"` ile `admin_set_org_status` `lives_ok` (mutlu yol temsilcisi).
- [ ] **Step 2: KIRMIZI gör** (24/87/90 da claims eksikliğinden kırmızıya döner — beklenen).
- [ ] **Step 3: Migration + claims** — gövdeler kaynak tablodan BİREBİR + blok. Rollback: kaynak aralıkları geri yükle (set_org_status için 20260828210000:369-407!). ACL yazılmaz. **Kopyalanan `admin_set_org_status` gövdesinde `destek_oturumu_yasak` bloğu YOKSA yanlış kaynaktan kopyalanmıştır — DUR.** Sonra claims: JWT claim atamasını kuran HER satır güncellenir — İKİ SÖZDİZİMİ VAR: `set_config('request.jwt.claims', '...')` (24, 90) **VE** `set local request.jwt.claims to '...'` (87:60,68,135 — `set_config` HİÇ GEÇMEZ). Arama deseni: `grep -n "request.jwt.claims" supabase/tests/database/24_platform_admin.sql 87_g35_platform_panel.sql 90_g38_destek_oturumu.sql`; YALNIZ bu 7 RPC'yi çağıran bölümlerin claims'ine `"aal":"aal2"` eklenir.
- [ ] **Step 4: YEŞİL gör** — tam pgTAP süiti.
- [ ] **Step 5: EF haritası + İKİ istemci haritası** — `ERROR_STATUS`'a `mfa_gerekli: 403`; iki messages dosyasına Türkçe karşılık. `npm run build`.
- [ ] **Step 6: Commit** — `fix(admin): G43 K2 — 7 platform yazma RPC'sine strict aal2 kapısı (mfa_gerekli)`.

**Anti-pattern guards:** Okuma RPC'lerine kapı ekleme. `admin_end_all_support_sessions`'a kapı EKLEME (kill-switch kararı — Kilit karar #4). Okul tarafı RPC'lerine (`end_support_session`, `decide_support_write`, destek yazışmaları) kapı ekleme. `ef_rol_baglami`'nin mevcut gevşek kapısına dokunma. Yeni yardımcı fonksiyon açma.

---

### Task 7: K2 — platform-admin EF oran sınırı

**Files:**
- Modify: `supabase/functions/platform-admin/index.ts`

**Interfaces:**
- Consumes: `assertRate` + `RateLimitExceededError` (`_shared/rate-limit.ts:43-62`); `serviceClient()` — **paylaşılan modül DEĞİL**, `manage-staff/index.ts:62-67`de YEREL fonksiyon: bu dosyaya KOPYALANIR (`createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY)`).
- Produces: her istekte `platform-admin:{uid}` anahtarı, limit 300 / pencere 300 sn; aşımda `429 {error:'hiz_siniri'}`; `ERROR_STATUS`'a `hiz_siniri: 429`.

- [ ] **Step 1: Uygula** — import `{ assertRate, RateLimitExceededError } from '../_shared/rate-limit.ts'`; `serviceClient()` yerel yardımcısı manage-staff:62-67'den kopyalanır; profil bayrak kontrolünden (satır 147-149) HEMEN SONRA:

```ts
try {
  await assertRate(serviceClient(), `platform-admin:${userData.user.id}`, 300, 300);
} catch (e) {
  if (e instanceof RateLimitExceededError) return json(429, { error: 'hiz_siniri' });
  throw e;
}
```

- [ ] **Step 2: Doğrula** — `npm run build` (tip etkisi yok) + yerel yığın ayaktayken curl dumanı (tam duman Task 9).
- [ ] **Step 3: Commit** — `fix(admin): G43 K2 — platform-admin EF'ine assertRate (300/5dk, hiz_siniri 429)`.

**Anti-pattern guards:** `peekRate`/`hitRate` kullanma. Action başına ayrı limit açma (YAGNI).

---

### Task 8: K2 — RequirePlatformAdmin aal kontrolü + 2FA-zorunlu ekranı

**Files:**
- Create: `apps/web/src/routes/mfa-zorunlu.tsx` (LAZY chunk — kurulum sihirbazı gömülü olduğundan `features/mfa/*` import eder; guards.tsx'in eager import yasağı bu yüzden dosyayı lazy tutmayı ŞART koşar; guard `suspended(...)` ile render eder)
- Modify: `apps/web/src/routes/guards.tsx:245-253`
- Modify: `apps/web/src/features/auth/messages.ts` (`mfaZorunlu.{baslik,aciklama,cikis}`)
- Test: `apps/web/tests/routes/guards.test.tsx` + `auth-h1-sozlesmesi.test.tsx` render-noktası +1

**Interfaces:**
- Consumes: `supabase.auth.mfa.getAuthenticatorAssuranceLevel()` (mfa-gate.tsx:42-66 kalıbı; guards.tsx'in supabase importu Task 2'de geldi); `features/mfa/components/kurulum-sihirbazi.tsx` (mfa-zorunlu içinde render).
- Produces: bayraklı+faktörsüz kullanıcı `/admin`'de sihirbaz gömülü tam-sayfa ekran görür (yönlendirme YOK — Kilit karar #6: `/settings/profile` RequireOrg içindedir, org'suz admin oraya GİDEMEZ, döngü kilidi oluşurdu); kurulum bitince sihirbazın başarı geri çağrısında gAAL yeniden değerlendirilir.

- [ ] **Step 1: Failing vitest** — (mock genişletmesi Task 2'de yapıldı) senaryolar: (a) aal2 → Outlet; (b) aal1 + nextLevel aal2 → `/auth/dogrulama` — **NOT: gerçek ağaçta ÖLÜ dal** (MfaChallengeGate ebeveyn, önce yakalar — router.tsx:326-334); yalnız izole birim testi, savunma katmanı; (c) faktörsüz → MfaZorunluEkrani metni; (d) gAAL HATA verirse fail-closed 'kurulum' dalı (mfa-gate'in fail-open'ından BİLİNÇLİ sapma: platform hesabı — kod yorumuna yaz).
- [ ] **Step 2: FAIL gör.**
- [ ] **Step 3: Uygula** — RequirePlatformAdmin'e `useEffect + durum` kalıbı (mfa-gate.tsx:36-70); üç durum `'aal2' | 'dogrulama' | 'kurulum'`; bayrak TRUE değilse mevcut davranış aynen. `mfa-zorunlu.tsx`: `titleAs="h1"` başlık (**şart** — h1-parite bekçisi ham `<h1` arar ama sözleşme testi sayar), açıklama, GÖMÜLÜ kurulum sihirbazı, Çıkış Yap (`cikis`). `auth-h1-sozlesmesi.test.tsx` render noktası sayısı güncellenir.
- [ ] **Step 4: YEŞİL gör** + `npm run build && npm run check:bundle` (bütçe 260 KB — sonuç rapor edilir; guards.tsx'e eklenen eager kod küçüktür, ekran lazy).
- [ ] **Step 5: Commit** — `fix(admin): G43 K2 — RequirePlatformAdmin aal2/faktör kontrolü + gömülü kurulum ekranı`.

**Anti-pattern guards:** MfaChallengeGate'e dokunma. `/auth/mfa-kurulum` rotasını geri getirme. Okul rollerine zorunluluk sızdırma. Sihirbaza yönlendirme (Link) ile yetinme — GÖMME şart (kilit döngüsü).

---

### Task 9: Kapanış — tam süit, duman, dokümantasyon

**Files:**
- Modify: `teknik-mimari.md` (§4.3 current_org_ids/current_role revizyonu; §5.4 aal2 kapısı + kapsam ölçütü [Kilit karar #4] + kill-switch acil prosedürü: "MFA cihazı kayıpsa oturumlar service_role ile `expire_support_sessions()`/doğrudan SQL'den kapatılır"; §6.2/§7.2c dashboard ölçütü + 90 gün penceresi; §11.1 tablosuna /organization-suspended; K1 KVKK notu [Kilit karar #3])
- Modify: `docs/audit/43-platform-admin-denetimi.md` (K1/K2/Y5/Y2 "✅ G43 Paket 1'de kapandı (commit ...)" işaretleri)

- [ ] **Step 1: Tam doğrulama** — `npx -y supabase@2.116.0 db reset` + `test db` (TÜM dosyalar); `cd apps/web && npm run test -- --run` (tam vitest); `npm run build`; `npm run lint`; `npm run check:bundle` (değer raporlanır).
- [ ] **Step 2: Yerel duman** — (a) demo okul askıya al → okul kullanıcısı `/organization-suspended`; **askı AÇIK sekmede yapılır, sayfa yenilenmeden ne olduğu gözlenir** (zil poll'u `yetkisiz` alabilir — gözlem Paket 2/Y4 devir notuna); destek oturumu askıdaki okula yine açılıyor; aktif et → panele dönüş F5'siz ("Tekrar dene"/mount refetch). (b) Faktörsüz platform admin `/admin`'de gömülü kurulum ekranı; kurulum + doğrulama sonrası **askıyı geri alma akışı çalışıyor** (aal2 kapısı `admin_set_org_status`'ta — kilitlenme yok). (c) Süresi geçmiş fikstür dashboard'da danger rozetiyle.
- [ ] **Step 3: Doküman güncellemeleri** — yukarıdaki dosyalar, G43 etiketi + tarihle.
- [ ] **Step 4: Commit** — `docs(admin): G43 Paket 1 kapanışı — teknik-mimari revizyonları + denetim raporu işaretleri`.

---

## Self-Review notları

- **Spec kapsaması:** K1→T1/T2, Y2→T3/T4, Y5→T5, K2→T6/T7/T8. Düşenler gerekçeli: "messages.ts metni yumuşat" (yaptırım gerçek oldu), Y2-d cron (ürün kararı). **Kapsam sınırı:** denetim §5 Paket 1 temasında Y1 (düşürmede kota kapısı) ve Y3 (uzatma UX) de sayılır; bu planın kapsamı §7'nin K1+K2+Y5+Y2 tanımıdır — Y1/Y3/Y4 sonraki pakete bilinçli devredildi.
- **Doğrulama turu işlendi:** 3 bloklayıcı (bayat set_org_status kaynağı ×2 → kaynak tablosu + grep kuralı + DUR bekçisi; ters-guard çift kaynağı → Kilit karar #8) + 13 önemli (resolve kapsamı, ikinci hata haritası, cancelled durumu, yaklasan penceresi, 87 sözdizimi, kill-switch kararı, pending bloklamama, mock genişletme, ölü dal notu, 90_g38 fikstür onarımı, serviceClient yerel kopya, kurulum kilit döngüsü) + 27 küçük (tip adı DashboardStats, messages anahtar yolları, plan(N) sayacı, 92_ adlandırma, check:bundle, h1 sözleşmesi 2 yeni ekran, test dosya adları, guards supabase importu, bos metni, dağılım dipnotu, cikis hizası, trigger rol notu, aralık daraltmaları) tamamı plana işlendi.
- **Tip tutarlılığı:** `get_my_suspended_orgs` üç kolon (T1↔T2); `suresiGecmis` (T3↔T4); `mfa_gerekli` literal (T6 ↔ EF ↔ iki harita); `cikis` anahtarı (T2↔T8).
