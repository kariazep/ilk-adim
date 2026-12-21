# G57 · KVKK ve Güvenlik Teknik Borcu — Uygulama Planı

> **Ajan çalışanlar için:** Bu plan `fable-opus-sonnet` iş akışıyla (CLAUDE.md Orkestrasyon)
> dalga dalga koşulur. Her dalga tek bir Workflow çağrısıdır: Opus böler → Sonnet-A ‖ Sonnet-B
> yazar → Opus denetler. Adımlar `- [ ]` kutucuklarıyla izlenir. SDD skill'inin kendi ajan
> dağıtımı KULLANILMAZ.

**Amaç:** Yol haritası Faz 2'nin (G57) 11 açık maddesini kapatmak: imha kuyruğunu fiilen
işleyen Edge Function, `NOT IN` borcu, sessiz `class_id` kaybı, veli idari silme yolu, NULL-org
audit saklaması, MFA asimetrisi K5, destek AI oran-sınırı anahtarı, mükerrer `finalize`
idempotentliği, `children.status` CHECK kısıtı, destek detay UI kilidi, Sentry DSN'li bütçe ölçümü.

**Mimari:** Şema/RPC işleri `supabase/migrations/` altında yeni migration + pgTAP ile; EF işleri
mevcut `_shared` yardımcılarıyla (rol/oran-sınırı/cors/sentry); UI işleri `components/ui/` ve
metin kataloglarıyla. Storage imhası tek yeni EF'te (`purge-storage`) toplanır; DB'den EF'e köprü
(pg_net) KURULMAZ — tetikleyici yöneticinin tıklamasıdır.

**Teknoloji:** PostgreSQL/PL-pgSQL + pgTAP · Deno Edge Functions (`npm:@supabase/supabase-js@2`) ·
React 19 + TanStack Query + Radix/cva `components/ui/` · Vitest · GitHub Actions.

**Spec:** `docs/superpowers/plans/2026-09-09-kalan-isler-yol-haritasi.md` §"Faz 2 — G57"
(görev tablosu 2.1–2.12; 2.10 bayat düşüldü). Bu plan o tabloyu uygulanabilir görevlere açar.

## Küresel kısıtlar (spec + CLAUDE.md, her görev için örtük)

- Yeni migration damgası `20260908100000`'den BÜYÜK. Bu planda ayrılan damgalar:
  `20260909100000` … `20260909160000` (aşağıda görev başına).
- Fonksiyon yaratan/yeniden tanımlayan HER migration üçlü revoke yazar:
  `revoke all on function public.<ad>(<imza>) from public, anon, authenticated;` sonra dar grant.
- `create or replace function` imza DEĞİŞTİRMEZ (değişirse overload doğar) — imza değişecekse
  önce `drop function`.
- `NOT IN (select …)` YASAK; `not exists` / `= any(...)` kullanılır (teknik-mimari.md:321-325).
- RLS açık kalır; `service_role` istemciye girmez; okul adı/id sabiti kodda yazılmaz.
- Arayüz metni yalnız katalogdan (`*_METIN`); ham `<button>`/`<input>` yok; ham hex/`dark:` yok.
- Sonnet'ler `npm run build` KOŞMAZ; yalnız `tsc --noEmit`, hedefli `vitest run <dosya>`,
  `npx -y supabase@2.116.0 test db` (ya da tek dosya için `db reset` + `test db`).
- Yerel Supabase komutları sürüme pinli: `npx -y supabase@2.116.0 …`.
- Commit yalnız Fable atar; tip `feat|fix|docs|test|refactor|chore`, gövde Türkçe, trailer
  `Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>`. Push YOK (aşama kapanışı).
- DB'den HTTP köprüsü (pg_net / `net.http_post`) KURULMAZ
  (`20260816110000_g24_uyari_tarama.sql:61-66`).

---

## Onay gereken kararlar (Fable önerisi kalın — kullanıcı onayı beklenir)

| # | Konu | Seçenekler | Öneri |
|---|---|---|---|
| D1 | 2.1 tetikleyici | (a) yalnız yönetici düğmesi (KVKK ayarları, owner/admin, aal2) · (b) a + GitHub Actions `schedule` ile günlük çağrı (Actions kotası + Actions'a `SUPABASE_SERVICE_ROLE_KEY` gizli anahtarı gerekir 🔒) | **(a) şimdi; (b) 🔒 kullanıcı kararı, ayrı kart** |
| D2 | 2.2 kapsam | (a) yalnız `log_data_export` (denetimin işaretlediği tek fonksiyon; iki dosyadaki tanım aynı gövde) + YENİ migration'lar için `not in` bekçisi (vitest) · (b) depodaki 124 `not in (select` kullanımının tümü | **(a)** — 124'ü toptan çevirmek ayrı bir refaktör kartıdır; hepsi `current_*_ids()` (NULL üretmeyen) yardımcılara karşıdır, bugün zararsız |
| D3 | 2.6 yön | (a) aal1 veliye `consents` OKUMA yolu açmak (roadmap metni) · (b) `set_own_consent` YAZMA yoluna `ef_rol_baglami`'daki "faktörsüz muaf" aal2 kapısını eklemek (asimetriyi KAPATARAK giderir) | **(b)** — uygulama zaten `MfaChallengeGate` ile faktörlü kullanıcıyı aal2'ye zorlar; okumayı açmak G25 DB kapısını gevşetir (G32 kararı: "DB kapısı AYNEN duruyor") |
| D4 | 2.4 UI yeri | (a) `/children/:id` Veliler sekmesi "Kaldır" (roadmap metni) · (b) KVKK ayarları "Veli Talepleri" listesinde `silme` + çocuksuz talep satırına "Veli kaydını sil" düğmesi | **(b)** — bağ kaldırma zaten çocuk formunda var (RPC gönderilmeyen bağı siler); eksik olan BAĞSIZ veli KAYDINI silmektir ve bu iş KVKK talebini işleyen ekrandadır |

D3/D4 kabul ölçütlerini roadmap tablosundan değiştirir → bu yüzden onay gerekir.

---

## Faz 0 — Keşif çıktısı (Fable 2026-09-09 kendisi okudu; alt ajan YOK)

### İzinli API'ler ve emsal konumları (kopyalanacak kalıplar)

| Alan | API / kalıp | Kaynak (dosya:satır) |
|---|---|---|
| EF iskeleti | `handleRequest` try/catch + `reportError` + `Deno.serve(async (req) => corsUygula(await handleRequest(req), req))` | `supabase/functions/manage-media/index.ts:575-622` |
| EF istemcileri | `createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {global:{headers:{Authorization}}})` (userClient) + `createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY)` (serviceClient) | `manage-media/index.ts:600-608` |
| Rol çözümü | `resolveRole(userClient, orgId): Promise<RolBaglami>` · `rolGecerli(role, ROL_KUMELERI.adminler)` · `destekKesmeKodu(baglam, action)` · `abonelikKapisiAtlanirMi(baglam)` | `_shared/rol.ts:31`, `_shared/roller.ts:9-19`, `_shared/rol-mantik.ts:52-64` |
| Storage silme | `serviceClient.storage.from(bucket).remove(paths: string[])` → `{error}`; hata yalnız loglanır (yetim nesne) | `manage-media/index.ts:568-571`, `manage-support/index.ts:192-195` |
| Storage var mı | `storage.from(b).list(folder, {search: filename})` + `some(f => f.name === filename)` | `manage-media/index.ts:425-428` |
| Oran sınırı | `assertRate(service, key, limit, windowSec): Promise<number>` (RateLimitExceededError fırlatır) | `_shared/rate-limit.ts:44-62` |
| İdempotent finalize | "path zaten kayıtlı ek ise nesneyi SİLME, önceki başarıyı döndür" | `manage-support/index.ts:276-286` |
| DEFINER RPC audit | `insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)` — diff PII'siz | `20260812140000_g20_lokasyon_yetki.sql:1280-1282` |
| aal2 kapısı (faktörsüz muaf) | `if not (coalesce((select auth.jwt() ->> 'aal'),'aal1') = 'aal2' or not (select public.mfa_dogrulanmis_faktor_var())) then …` | `20260828190000_g38_enjeksiyon.sql:170-173` |
| Veli kimlik kapısı | `select id into v_guardian_id from guardians where organization_id = p_org and user_id = auth.uid() and deleted_at is null; if not found then raise exception 'yetkisiz'` | `20260819130000_g26_veli_riza.sql:101-105` |
| Cron imha emsali | `purge_audit_log()` `with silinen as (delete … returning …)` + org başına tek `data.deleted` audit | `20260822130000_g26_erisim_log_saklama.sql:279-340` |
| pgTAP fikstür | `auth.users` + `organizations` + `organization_members` + `subscriptions` + `set local role authenticated` + `set_config('request.jwt.claims', …, true)` | `supabase/tests/database/103_g45_faz3.sql:30-80` |
| pgTAP MFA fikstürü | `insert into auth.mfa_factors (id,user_id,friendly_name,factor_type,status,created_at,updated_at,secret)` + claims `"aal":"aal1"` | `66_mfa_aal_politika.sql:50-84` |
| UI kilit emsali | `{destekOturumu ? <span …>{SUPPORT_SESSION_METIN.panel.onceKapat}</span> : null}` + `<Button disabled={Boolean(destekOturumu)}>` | `routes/settings/abonelik/destek.tsx:96-103` |
| UI onay dialogu | `ConfirmDialog` (tone="danger") + `useMutation` + `toast` | `routes/settings/kayit/kvkk.tsx:10,338-360` |
| Vitest kaynak-tarama bekçisi | `import.meta.glob(..., {query:'?raw', import:'default', eager:true})` | `apps/web/tests/ef-cors-guard.test.ts:23-33` |
| Audit katalog paritesi | `AUDIT_ACTIONS` ↔ `AUDIT_ISLEM_ETIKETLERI` ↔ teknik-mimari §7.2c | `packages/shared/src/audit-actions.ts`, `features/privacy/audit-etiketleri.ts`, `tests/shared/audit-katalog-dokuman-paritesi.test.ts` |

### Doğrulanmış gerçekler (planı şekillendirenler)

- `purge_queue` şeması: `id bigserial, organization_id, bucket text, object_path text, enqueued_at, processed_at` — `authenticated`'a HİÇ grant yok, `service_role` tam yetkili (`20260820100000:122-147`). Kuyruğa yazan iki RPC 4 bucket kullanır: `child-photos`, `report-photos`, `class-media`, `documents`. Mükerrer satır olabilir (eşzamanlı imha) — EF idempotent yazılmalı.
- `NOT IN` borcu TEK fonksiyondur: `log_data_export(uuid, uuid)`; güncel gövde `20260822110000_g26_erisim_log_okuma.sql:307-350` (aynı satır `20260821120000:84`'ten kopya). Depoda 124 başka `not in (select current_*_ids())` kullanımı var — D2.
- `upsert_child_with_guardians(jsonb)` güncel gövde `20260905110000_g45_ozel_egitim_riza_kapisi.sql:80-611`; UPDATE dalı `class_id = v_class_id` koşulsuz (:401). Web istemcisi anahtarı HER ZAMAN gönderir (`features/children/api.ts:495`, tip `string | null`), tek çağıran `manage-child` EF (:95).
- `guardians.deleted_at` dolduran yol YOK; `resolve_kvkk_request` `veli_silinmemis` kapısı (`20260821110000:214-221`). Çocuk-veli bağı çocuk formundan kaldırılır (RPC :605 gönderilmeyen bağı siler; veli kaydı KALIR).
- `check_guardian_invariants` trigger'ı (`20260814120000:75`) çocuk başına ≥1 birincil + ≥1 yasal temsilci bağı ister; `guardians.deleted_at`'e bakmaz → soft-delete YALNIZ bağsız veli için güvenlidir.
- `purge_audit_log()` join'i `rp.organization_id = al.organization_id`; NULL-org satırları (`consume_mfa_recovery_code`, `on delete set null`) hiçbir politikaya girmez. Platform-seviyesi ayar tablosu YOK.
- MFA: `MfaChallengeGate` (`routes/mfa-gate.tsx`) org ağacının tamamını sarar, faktörlü kullanıcıyı `/auth/dogrulama`'ya yollar. DB'de `mfa_aal2_kapisi` RESTRICTIVE politika tüm tablolarda; DEFINER RPC'ler etkilenmez → `set_own_consent` aal1'de yazabilir (asimetri).
- `ai-assistant` 4 handler `assertRate(serviceClient, \`assistant:${organizationId}\`, limit, 86400)` çağırır (`:498, :587, :756, ~:945`); destek oturumunda `limit = DESTEK_AI_GUNLUK_LIMIT (20)` ama anahtar AYNI.
- `media_items.storage_path` ve `bulletin_photos.storage_path` `unique` — ikinci `finalize` RPC'de unique ihlali → EF `remove` ile canlı nesneyi siler → kırık foto + yetim satır.
- ~~`children.status` CHECK yok~~ **YANLIŞ KEŞİF (Dalga A'da bulundu):** `children_status_check` kısıtı AYNI kümeyle `20260803100000_saglamlastirma.sql:42-47` içinde 2026-08-03'ten beri VAR; G26 saklama §6 #10 kaydı bayatmış. Görev A3 migration'ı no-op olduğundan commit'e ALINMADI; 104a pgTAP assert'leri (has_check + 23514 + 4 pozitif) mevcut kısıtın regresyon bekçisi olarak kaldı.
- `/settings/abonelik/destek-detay.tsx` Yanıtla (:228) ve Kapat (:180) düğmeleri `organization?.destekOturumu`'na bakmıyor; test `tests/routes/settings-support-detail.test.tsx` `useOrganization`'ı mock'luyor.
- `saas-ci.yml` build+`check:bundle` DSN'siz koşuyor; DSN'li build 259.84 KB (boşluk 0.16 KB, `docs/audit/26-sizinti.md:95-108`).
- `ef-cors-guard.test.ts` EF sayısını 21'e sabitler → yeni EF listeye + sayıya eklenir.
- pgTAP son numara `103`; yeni dosyalar `104…107`.

### Anti-pattern listesi (Opus denetimi bunları grep'ler)

`not in (select` (yeni migration) · imza değiştiren `create or replace` · üçlü revoke eksik ·
`service_role` istemcide · pg_net/`net.http_post` · ham `<button|<input` · gömülü Türkçe literal
· ham hex / `dark:` · yeni EF `corsUygula` dışı · `catch {}` sessiz yutma · `console.log` PII
· `storage.remove` sonucunu yok sayma (hata loglanır) · audit `diff`'inde dosya yolu/PII.

---

## Dalga A — SQL borcu (2.2 · 2.3 · 2.9 · 2.5) — 1 Workflow koşusu

Dosya sahipliği önerisi (Opus son kararı verir): **Sonnet-A** = Görev A1 + A3; **Sonnet-B** = Görev A2 + A4.
pgTAP iki dosya (her dosya TEK sahibe): `supabase/tests/database/104_g57_sql_borc_a.sql` (Sonnet-A: A1 + A3 assert'leri) ve `104_g57_sql_borc_b.sql` (Sonnet-B: A2 + A4 assert'leri) — `96_g41_sema_a/b.sql` numaralandırma emsali.

### Görev A1 — `log_data_export` `not exists` + yeni-migration `not in` bekçisi (2.2)

**Dosyalar:**
- Create: `supabase/migrations/20260909100000_g57_log_data_export_not_exists.sql`
- Create: `apps/web/tests/migration-not-in-guard.test.ts`
- Create: `supabase/tests/database/104_g57_sql_borc_a.sql` (A1 bloğu)

**Arayüzler:** Üretir: `public.log_data_export(p_organization_id uuid, p_child_id uuid) returns void` — imza AYNI, davranış AYNI (fail-closed biçim).

- [ ] **Adım 1: Migration** — gövde `20260822110000_g26_erisim_log_okuma.sql:307-350` BİREBİR kopyalanır; yalnız şu blok değişir:

```sql
-- ESKİ (:335-337):
--   if p_child_id not in (select public.current_guardian_child_ids()) then
--     raise exception 'yetkisiz';
--   end if;
-- YENİ (fail-closed — teknik-mimari.md:321-325; NULL küme/NULL özne durumunda da RAISE eder):
    if not exists (
      select 1 from public.current_guardian_child_ids() as t(child_id)
       where t.child_id = p_child_id
    ) then
      raise exception 'yetkisiz';
    end if;
```

Dosya başı yorumu: amaç, kaynak satırlar, GERİ ALMA (`20260822110000:307-350` gövdesini geri yükle). Sonda üçlü revoke + `grant execute … to authenticated, service_role;` (mevcut :353-356 AYNEN).

- [ ] **Adım 2: pgTAP (`104_g57_sql_borc_a.sql`, A1 bloğu)** — fikstür: 1 org, 1 owner, 2 veli (V1 çocuk C1'e bağlı; V2 BAĞSIZ), 1 çocuk. Assert'ler:

```sql
-- A1: yapısal bekçi — gövdede 'not in (select' YOK
select ok(pg_get_functiondef('public.log_data_export(uuid,uuid)'::regprocedure) !~* 'not in \(select',
  'A1: log_data_export govdesinde not in (select) kalmadi');
-- A2: V1 kendi çocuğu → lives_ok
-- A3: V2 (çocuksuz veli, küme BOŞ) C1 için → throws_ok 'yetkisiz'  (fail-closed)
-- A4: V1, p_child_id null → lives_ok (kendi-veri dalı DEĞİŞMEDİ)
-- A5: audit_log'da 'data.exported' satırı diff->>'kapsam' = 'veli_paketi'
```

- [ ] **Adım 3: Vitest bekçisi** `apps/web/tests/migration-not-in-guard.test.ts`:

```ts
import { describe, expect, it } from 'vitest';

// G57 Görev A1 — YENİ migration'larda `not in (select …)` YASAK (teknik-mimari.md:321-325).
// Eşik: G57 öncesi son damga 20260908100000; ondan BÜYÜK damgalı dosyalar taranır.
const ESIK = 20260908100000;
const KAYNAKLAR = import.meta.glob('../../../supabase/migrations/*.sql', {
  query: '?raw', import: 'default', eager: true,
}) as Record<string, string>;

function damga(yol: string): number {
  const ad = yol.split('/').pop() ?? '';
  return Number(ad.slice(0, 14));
}
function yorumsuz(sql: string): string {
  return sql.split('\n').filter((s) => !s.trimStart().startsWith('--')).join('\n');
}

describe('migration-not-in-guard', () => {
  it('eşikten sonraki migration dosyaları bulunuyor (kör-tarama sigortası)', () => {
    expect(Object.keys(KAYNAKLAR).filter((y) => damga(y) > ESIK).length).toBeGreaterThan(0);
  });
  it('yeni migration\'larda `not in (select` geçmiyor', () => {
    const ihlal = Object.entries(KAYNAKLAR)
      .filter(([y]) => damga(y) > ESIK)
      .filter(([, sql]) => /not\s+in\s*\(\s*select/i.test(yorumsuz(sql)))
      .map(([y]) => y);
    expect(ihlal).toEqual([]);
  });
});
```

- [ ] **Adım 4: Kanıt** — `npx -y supabase@2.116.0 db reset` sonrası `test db` çıktısında 104 dosyası yeşil; `cd apps/web && npx vitest run tests/migration-not-in-guard.test.ts` yeşil; `npx vitest run tests/ef-cors-guard.test.ts` hâlâ yeşil (dokunulmadı).

**Kabul:** (1) `grep -c "not in (select" supabase/migrations/20260909100000_*.sql` = 0 (yorum satırı hariç); (2) 104 A-blok 5 assert yeşil; (3) mevcut `73_g26_haklar.sql` yeşil (I1-I3 assert'leri davranış korunduğunu kanıtlar); (4) vitest bekçisi yeşil.

### Görev A2 — `upsert_child_with_guardians` UPDATE'te `class_id` koruması (2.3)

**Dosyalar:**
- Create: `supabase/migrations/20260909110000_g57_upsert_class_id_koruma.sql`
- Create: `supabase/tests/database/104_g57_sql_borc_b.sql` (B1 bloğu)

**Arayüzler:** `public.upsert_child_with_guardians(p jsonb) returns uuid` — imza AYNI. Yeni sözleşme: UPDATE modunda `p->'child'` içinde `class_id` ANAHTARI YOKSA mevcut sınıf KORUNUR; anahtar `null` ise sınıf null'lanır (bilinçli).

- [ ] **Adım 1: Migration** — gövde `20260905110000_g45_ozel_egitim_riza_kapisi.sql:80-611` BİREBİR; yalnız UPDATE ifadesi (:400-401) şöyle olur:

```sql
    update children set
      class_id = case
        when v_child ? 'class_id' then v_class_id
        else children.class_id
      end,
      first_name = v_first,
```

`v_class_id` türetimi (:98 `nullif(v_child->>'class_id','')::uuid`) ve CREATE dalı (:337) DEĞİŞMEZ. Sınıf-org doğrulaması (:151-153) zaten `v_class_id is not null` kapılı — anahtar yokken NULL olduğundan atlanır, doğru. Dosya başı: kaynak, gerekçe (G20 devir #2), GERİ ALMA (`20260905110000:80-611` gövdesi). Sonda üçlü revoke + grant (`:606-611` AYNEN).

- [ ] **Adım 2: pgTAP (`104_g57_sql_borc_b.sql`, B1 bloğu)** — fikstür: owner aal2 (claims `"aal":"aal2"` ya da faktörsüz), 1 sınıf S1, 1 çocuk C2 (class_id = S1), 1 veli. Assert'ler:

```sql
-- B1: UPDATE, child jsonb'de class_id ANAHTARI YOK → children.class_id hâlâ S1
-- B2: UPDATE, class_id: null → children.class_id IS NULL
-- B3: UPDATE, class_id: S1 → S1 (regresyon yok)
-- B4: CREATE, class_id anahtarı yok → class_id null (CREATE davranışı DEĞİŞMEDİ)
```

Çağrı örneği (B1): `select public.upsert_child_with_guardians(jsonb_build_object('organization_id', :org, 'child_id', :c2, 'child', jsonb_build_object('first_name','Ali','last_name','Kaya','birth_date','2022-01-01','status','active','photo_consent',false,'special_education',false), 'guardians', jsonb_build_array(jsonb_build_object('guardian_id', :v, 'relation','anne','is_primary',true,'is_legal_representative',true,'receives_notifications',true))));` — `guardians` dizisi mevcut bağı AYNEN taşır (aksi hâlde :605 bağı siler, trigger `gecersiz_durum` fırlatır).

- [ ] **Adım 3: İstemci kanıtı** — `grep -n "class_id: child.classId" apps/web/src/features/children/api.ts` → 1 satır (:495); rapora yazılır (istemci anahtarı hep gönderir; koruma savunmacıdır).

**Kabul:** (1) 104b B1 bloğu 4 assert yeşil; (2) `09_children.sql`, `57_vasi_veli.sql`, `58_vasi_rpc.sql`, `101_g45_uyum.sql`, `103_g45_faz3.sql` yeşil (regresyon); (3) grep kanıtı raporda.

### Görev A3 — `children.status` CHECK kısıtı (2.9) — **BAYAT ÇIKTI, migration düşürüldü (yalnız pgTAP bekçisi kaldı)**

**Dosyalar:**
- Create: `supabase/migrations/20260909120000_g57_children_status_check.sql`
- Modify: `supabase/tests/database/104_g57_sql_borc_a.sql` (A3 bloğu)

- [ ] **Adım 1: Migration**

```sql
-- G57 Görev A3 — children.status CHECK (izinli küme packages/shared/src/children.ts:11
-- CHILD_STATUSES ile BİREBİR; RPC listesi 20260730100000_children.sql:108 AYNI).
-- ÖN-SAYIM: canlıda kısıt-dışı satır var mı? — deploy ÖNCESİ Actions'ta
--   select status, count(*) from public.children group by 1;  (rapora yazılır)
-- GERİ ALMA:
--   alter table public.children drop constraint if exists children_status_check;
alter table public.children
  add constraint children_status_check
  check (status in ('active','on_leave','graduated','left'))
  not valid;
alter table public.children validate constraint children_status_check;
```

`not valid` + `validate`: mevcut satırlar doğrulanır, uzun kilit alınmaz; kısıt-dışı satır varsa `validate` HATA verir (deploy güvenli şekilde durur — sessiz geçiş yok).

- [ ] **Adım 2: pgTAP** — `throws_ok($$insert into children (...) values (..., 'bilinmeyen')$$, '23514', ...)` + `lives_ok` 4 izinli değer için + `has_check('public','children', ...)`.

**Kabul:** (1) geçersiz değer `23514`; (2) `select count(*) from children where status not in (...)` yerel = 0 (fikstür); (3) 104 assert'leri yeşil.

### Görev A4 — NULL-org `audit_log` saklaması (2.5)

**Dosyalar:**
- Create: `supabase/migrations/20260909130000_g57_purge_audit_log_null_org.sql`
- Modify: `supabase/tests/database/104_g57_sql_borc_b.sql` (A4 bloğu)

**Tasarım (U1 gelmedi → varsayılan KAPALI):** mevcut `purge_audit_log()` DOKUNULMAZ (cron `purge-audit-log` aynı). YENİ, parametreli, ZAMANLANMAMIŞ fonksiyon: `public.purge_audit_log_null_org(p_months int) returns integer` — `organization_id is null and created_at < now() - p_months * interval '1 month'` satırlarını siler; `p_months` null ya da < 1 ise 0 döner (hiçbir şey silmez). Audit izi: NULL-org, `actor_id null`, `action 'data.deleted'`, `entity_type 'audit_log'`, `diff = {"kategori":"platform_islem_kaydi","silinen":N}` (yalnız sayı). U1 kararı gelince TEK satırlık migration `cron.schedule('purge-audit-log-null-org','20 2 * * *', $$select public.purge_audit_log_null_org(<ay>)$$)` ekler.

- [ ] **Adım 1: Migration**

```sql
create or replace function public.purge_audit_log_null_org(p_months int)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count int;
begin
  if p_months is null or p_months < 1 then
    return 0;   -- KAPALI (U1 🔒 hukukçu süresi gelene dek)
  end if;

  with silinen as (
    delete from audit_log al
     where al.organization_id is null
       and al.created_at < now() - (p_months * interval '1 month')
     returning al.id
  )
  select count(*) into v_count from silinen;

  if v_count > 0 then
    insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
    values (null, null, 'data.deleted', 'audit_log', null,
            jsonb_build_object('kategori', 'platform_islem_kaydi', 'silinen', v_count));
  end if;

  return v_count;
end;
$$;

revoke all on function public.purge_audit_log_null_org(int) from public, anon, authenticated;
grant execute on function public.purge_audit_log_null_org(int) to service_role;
-- pg_cron ZAMANLAMASI YOK (bilinçli — U1). GERİ ALMA:
--   drop function if exists public.purge_audit_log_null_org(int);
```

`audit_log` BEFORE UPDATE trigger'ı DELETE'i engellemez (`20260822130000:293-296` notu). `audit_log.diff` anahtarları katalogda değil, `action` katalogda → `data.deleted` zaten mevcut, katalog değişmez.

- [ ] **Adım 2: pgTAP (`104_g57_sql_borc_b.sql`, A4 bloğu)** — fikstür: 3 NULL-org satırı (`created_at` = now()-40 ay, -10 ay, now()) + 1 org'lu eski satır. Assert'ler: `purge_audit_log_null_org(null)` = 0 ve 4 satır duruyor · `(24)` = 1 (yalnız 40 aylık) · org'lu eski satır DURUYOR (kapsam sızmadı) · NULL-org `data.deleted` audit satırı 1 ve `diff->>'silinen'='1'` · `authenticated` rolüyle çağrı `throws_ok` (42501).

**Kabul:** 5 assert yeşil; `purge_audit_log()` gövdesi DEĞİŞMEDİ (`git diff` yalnız yeni dosya); `74_g26_erisim_logu.sql` yeşil.

**Dalga A Opus denetimi:** `npx -y supabase@2.116.0 db reset && npx -y supabase@2.116.0 test db` tam yeşil; `cd apps/web && npx tsc --noEmit && npx vitest run tests/migration-not-in-guard.test.ts`; `git diff --name-only` = yalnız 4 migration + 104a + 104b + 1 test. Fable: `npm run build && npm run lint`, commit `fix(g57): sql borcu — log_data_export not exists, class_id koruması, children.status CHECK, NULL-org audit imhası (Dalga A)`.

---

## Dalga B — Edge Function + CI (2.7 · 2.8 · 2.12) — 1 Workflow koşusu

Sahiplik: **Sonnet-A** = `ai-assistant/index.ts` + `.github/workflows/saas-ci.yml`; **Sonnet-B** = `manage-media/index.ts` + `manage-bulletin-photos/index.ts`.

### Görev B1 — `assistant-destek:{org}` oran-sınırı anahtarı (2.7)

**Dosyalar:** Modify: `supabase/functions/ai-assistant/index.ts` (4 handler: chat, development-report, ve diğer iki `assertRate` noktası — `grep -n "assertRate(serviceClient" index.ts` ile bulunur).

- [ ] **Adım 1:** Dosya başına tek yardımcı:

```ts
// G57 Görev B1 (G38 §6f #5) — destek yazma oturumu okulun `assistant:{org}`
// günlük kotasını PAYLAŞMAZ: ayrı anahtar, ayrı tavan (DESTEK_AI_GUNLUK_LIMIT).
function oranAnahtari(baglam: RolBaglami, organizationId: string): string {
  return baglam.kaynak === 'destek' ? `assistant-destek:${organizationId}` : `assistant:${organizationId}`;
}
```

`RolBaglami` `../_shared/rol-mantik.ts`'ten import edilir (zaten `resolveRole` dönüşü). 4 çağrı `assertRate(serviceClient, oranAnahtari(baglam, organizationId), limit, 86400)` olur; `limit` seçimi (`abonelikKapisiAtlanirMi` dalı) DEĞİŞMEZ.

- [ ] **Adım 2: Kanıt** — `cd supabase/functions && npx -y deno@2.9.6 check ai-assistant/index.ts` temiz; `grep -c "oranAnahtari(baglam, organizationId)" ai-assistant/index.ts` = 4; `grep -c '`assistant:${organizationId}`' ai-assistant/index.ts` = 1 (yalnız yardımcı içinde).

**Kabul:** deno check temiz; 4 çağrı yeni yardımcıdan geçer; `apps/web/tests/ai-prompt-guard.test.ts` yeşil. Duman (Fable, isteğe bağlı yerel `functions serve`): destek oturumunda chat → `rate_limits.key` `assistant-destek:` ile başlar, okul sayacı değişmez.

### Görev B2 — Mükerrer `finalize` idempotentliği (2.8)

**Dosyalar:** Modify: `supabase/functions/manage-media/index.ts` (`handleFinalize`, RPC çağrısından ÖNCE), `supabase/functions/manage-bulletin-photos/index.ts` (`handleFinalize`, RPC çağrısından ÖNCE).

- [ ] **Adım 1 (manage-media):** rıza/beyan kapısı ve magic-byte kapısından SONRA, `finalize_media_row` çağrısından ÖNCE:

```ts
  // G57 Görev B2 (G23 §7 #21) — İDEMPOTENT finalize: bu storage_path için satır
  // ZATEN varsa (çift gönderim / süresiz upload_sig replay) `finalize_media_row`
  // unique ihlali fırlatır ve aşağıdaki telafi `remove` CANLI nesneyi silerdi
  // (kırık foto + yetim satır). manage-support:276-286 kalıbı: nesneye DOKUNMA,
  // önceki başarıyı döndür. Sorgu serviceClient ile (RLS'e tabi değil) ve
  // org+path'e daraltılmış — yalnız id sızar, o da çağıranın kendi finalize'ı.
  const { data: mevcut, error: mevcutError } = await serviceClient
    .from('media_items')
    .select('id')
    .eq('organization_id', organizationId)
    .eq('storage_path', storagePath)
    .maybeSingle();
  if (mevcutError) throw mevcutError;
  if (mevcut) return json(200, { id: mevcut.id as string });
```

manage-bulletin-photos için aynı blok, tablo `bulletin_photos`, org `parsed.organizationId`, yol `path`. Not: `magicByteGecerli` başarısız dalı (nesne bozuk) idempotent kontrolden ÖNCE kalır — bozuk nesne kayıtlı satırla eşleşemez (satır oluşmuşsa nesne o anda geçerliydi); sıra: kapılar → magic-byte → **idempotent kontrol** → RPC.

- [ ] **Adım 2: Kanıt** — `deno check` iki EF temiz; `grep -n "maybeSingle" manage-media/index.ts manage-bulletin-photos/index.ts` iki eşleşme; rapor "ikinci çağrıda `remove` çağrılmaz" akış açıklamasını satır numarasıyla verir.

**Kabul:** deno check temiz; `apps/web/tests/ef-cors-guard.test.ts` yeşil (dosya iskeleti değişmedi); Fable dumanı (isteğe bağlı): yerel `functions serve` + aynı path ile 2× finalize → ikinci yanıt 200 + aynı id, `storage.list` nesneyi hâlâ gösterir.

### Görev B3 — Sentry DSN'li bütçe ölçümü (2.12)

**Dosyalar:** Modify: `.github/workflows/saas-ci.yml` (build/bundle adımları).

- [ ] **Adım 1:** mevcut `- run: npm run build` / `- run: npm run check:bundle` çiftinden SONRA, `check:headers`'tan ÖNCE:

```yaml
      # G57 Görev B3 (docs/audit/26-sizinti.md:95-108) — DSN AÇIKKEN Sentry SDK ölü-kod
      # elemesinden kurtulur; bütçe boşluğu 0.16 KB'ye iner. Bu ölçüm CI'da yoktu.
      # Değer SAHTE/GENEL biçimdir (gizli anahtar DEĞİL); yalnız Vite sabitini dolu yapar.
      - name: vite build (Sentry DSN açık) + check:bundle
        env:
          VITE_SENTRY_DSN: https://00000000000000000000000000000000@o0.ingest.sentry.io/0
        run: |
          npx vite build
          npm run check:bundle
```

İkinci build `dist/`'i üzerine yazar; `check:headers` sonrasında koşar (her iki build de `_headers` kopyalar). `tsc` tekrar KOŞULMAZ (`npx vite build`).

- [ ] **Adım 2: Kanıt** — `npx -y yaml-lint` YOK (yeni bağımlılık istenmez); Sonnet `node -e "require('js-yaml')"` de kullanmaz — yalnız girinti görsel denetimi + Fable yerelde `VITE_SENTRY_DSN=… npx vite build && npm run check:bundle` koşup rakamı rapora yazar.

**Kabul:** Yerel iki ölçüm de ≤ 260 KB (rakamlar kapanış raporuna); yaml adımı doğru yerde (headers'tan önce); Actions'ta doğrulama aşama kapanış push'unda (CI yeşil).

**Dalga B Opus denetimi:** `deno check` 3 EF; `git diff --name-only` = 4 dosya; vitest `ai-prompt-guard`, `ef-cors-guard`. Fable: `npm run build && npm run lint`; commit `fix(g57): ai-assistant destek oran-sınırı anahtarı, idempotent finalize, DSN'li bundle ölçümü (Dalga B)`.

---

## Dalga C — Veli silme · K5 · Destek UI kilidi (2.4 · 2.6 · 2.11) — 1 Workflow koşusu

Sahiplik: **Sonnet-A** = Görev C1 (migration + pgTAP 105 + `features/privacy/api.ts` + `messages.ts` + `audit-etiketleri.ts` + `routes/settings/kayit/kvkk.tsx` + `packages/shared/src/audit-actions.ts` + `teknik-mimari.md` §7.2c satırı); **Sonnet-B** = Görev C2 (migration + pgTAP 106) + Görev C3 (`destek-detay.tsx` + `features/support/messages.ts` + test).

### Görev C1 — `soft_delete_guardian` RPC + KVKK talep satırında "Veli kaydını sil" (2.4, D4)

**Dosyalar:**
- Create: `supabase/migrations/20260909140000_g57_soft_delete_guardian.sql`
- Create: `supabase/tests/database/105_g57_veli_silme.sql`
- Modify: `packages/shared/src/audit-actions.ts` (`'guardian.deleted'` eklenir — `guardian.invited`'ın yanına)
- Modify: `apps/web/src/features/audit/etiketler.ts` (`'guardian.deleted': 'Veli kaydı silindi'` — `AUDIT_ISLEM_ETIKETLERI` gövdesi buradadır; `privacy/audit-etiketleri.ts` G39'dan beri yalnız re-export. Dalga C'de plan yanlış dosyayı göstermişti, Opus düzeltme turunda kapsamı bu dosyaya genişletti)
- Modify: `teknik-mimari.md` §7.2c katalog listesi (`guardian.invited` yanına `guardian.deleted`)
- Modify: `apps/web/src/features/privacy/api.ts` (`KvkkRequestRow.guardianId`, select'e `guardian_id`, `softDeleteGuardian()`)
- Modify: `apps/web/src/features/privacy/messages.ts` (`veliTalepleri.eylem.veliSil`, `dialog.veliSilBaslik/veliSilAciklama/onaylaVeliSil`, `basari.veliSilindi`, hata `veli_bagli`)
- Modify: `apps/web/src/routes/settings/kayit/kvkk.tsx` (talep satırı düğmesi + ConfirmDialog + mutation)
- Test: `apps/web/tests/routes/settings-privacy.test.tsx` (mevcutsa oraya; yoksa `tests/routes/settings-kvkk-veli-sil.test.tsx`)

**Arayüzler (Opus önceden yazar):**
- RPC: `public.soft_delete_guardian(p_org uuid, p_guardian_id uuid) returns void` — hatalar: `yetkisiz` (rol `child.create` değilse ya da aal2 kapısı), `bulunamadi` (veli yok/başka org/zaten silinmiş), `veli_bagli` (silinmemiş bir çocuğa bağı varsa).
- İstemci: `softDeleteGuardian(orgId: string, guardianId: string): Promise<void>` → `supabase.rpc('soft_delete_guardian', { p_org, p_guardian_id })`; hata `error.message` içinde kod (`veli_bagli` vb.) — mevcut `resolveKvkkRequest` hata eşleme kalıbı (`PRIVACY_HATA_MESAJLARI` haritası, `messages.ts:455` "includes" eşlemesi).

- [ ] **Adım 1: Migration**

```sql
create or replace function public.soft_delete_guardian(p_org uuid, p_guardian_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
begin
  if p_org is null or p_guardian_id is null then raise exception 'gecersiz_girdi'; end if;

  -- Rol kapısı — soft_delete_child ile AYNI izin (child.create = owner/admin).
  if not public.role_can(coalesce(public.current_role(p_org), ''), 'child.create') then
    raise exception 'yetkisiz';
  end if;
  -- aal2 kapısı (faktörsüz muaf) — 20260828190000_g38_enjeksiyon.sql:170-173 BİREBİR.
  if not (coalesce((select auth.jwt() ->> 'aal'), 'aal1') = 'aal2'
          or not (select public.mfa_dogrulanmis_faktor_var())) then
    raise exception 'yetkisiz';
  end if;

  select g.id into v_id from guardians g
   where g.id = p_guardian_id and g.organization_id = p_org and g.deleted_at is null
   for update;
  if not found then raise exception 'bulunamadi'; end if;

  -- BAĞSIZLIK ön koşulu: silinmemiş bir çocuğa bağı olan veli silinemez
  -- (check_guardian_invariants deleted_at'e bakmaz; bağ önce çocuk formundan kaldırılır).
  if exists (
    select 1 from child_guardians cg
      join children ch on ch.id = cg.child_id
     where cg.guardian_id = p_guardian_id and ch.deleted_at is null
  ) then
    raise exception 'veli_bagli';
  end if;

  update guardians set deleted_at = now() where id = v_id;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (p_org, auth.uid(), 'guardian.deleted', 'guardian', v_id, '{}'::jsonb);
end;
$$;

revoke all on function public.soft_delete_guardian(uuid, uuid) from public, anon, authenticated;
grant execute on function public.soft_delete_guardian(uuid, uuid) to authenticated, service_role;
-- GERİ ALMA: drop function if exists public.soft_delete_guardian(uuid, uuid);
```

- [ ] **Adım 2: pgTAP `105_g57_veli_silme.sql`** — fikstür: org A (owner faktörsüz), org B (owner), veli V1 (C1'e bağlı), veli V2 (bağsız), veli V3 (silinmiş çocuk C3'e bağlı), org B'de veli VB. Assert'ler:

```
P1 owner A, V2 → lives_ok; guardians.deleted_at not null; audit 'guardian.deleted' 1 satır, diff '{}'
P2 owner A, V1 → throws_ok 'veli_bagli'; deleted_at hâlâ null
P3 owner A, V3 (bağ yalnız silinmiş çocuğa) → lives_ok
P4 owner A, VB (başka org) → throws_ok 'bulunamadi'   (izolasyon negatifi)
P5 teacher A, V2 → throws_ok 'yetkisiz'
P6 owner A faktörlü + aal1 → throws_ok 'yetkisiz' (66_mfa_aal_politika.sql:50-84 fikstürü)
P7 resolve_kvkk_request(silme, guardian_id=V2, 'islendi') → P1'den SONRA lives_ok (veli_silinmemis kapısı artık gerçek durumu yansıtır)
P8 ikinci soft_delete_guardian(V2) → throws_ok 'bulunamadi' (idempotent değil, açık hata)
P9 V2 için `select count(*) from guardians where deleted_at is null and id = V2` = 0 (listeler görmez — RLS `guardians_select` deleted_at filtresi VARSA ayrıca assert; yoksa rapora "liste filtresi istemcide" notu)
```

- [ ] **Adım 3: İstemci** — `KVKK_REQUEST_SELECT`'e `guardian_id` eklenir, `KvkkRequestRow.guardianId: string`. `softDeleteGuardian` fonksiyonu `resolveKvkkRequest` (`api.ts:326-335`) kalıbıyla. `kvkk.tsx` talep satırında, `talep.status === 'bekliyor' && talep.requestType === 'silme' && talep.childId === null` iken üçüncü düğme:

```tsx
<Button size="sm" variant="danger" onClick={() => setVeliSilDialog(talep)}>
  {PRIVACY_METIN.veliTalepleri.eylem.veliSil}
</Button>
```

`ConfirmDialog` (tone="danger", `kvkk.tsx:10` import'u) + `useMutation({ mutationFn: () => softDeleteGuardian(orgId, talep.guardianId), onSuccess: toast + invalidate ['org', orgId, 'kvkk-talepleri'] (mevcut sorgu anahtarı neyse o) , onError: mevcut mapPrivacyError / `PRIVACY_HATA_MESAJLARI` eşlemesi })`. Metinler:

```ts
eylem: { …, veliSil: 'Veli kaydını sil' },
dialog: { …, veliSilBaslik: 'Veli kaydı silinsin mi?',
  veliSilAciklama: (ad: string) => `${ad} adlı velinin kaydı silinecek. Bu işlem geri alınamaz. Velinin bir öğrenciye bağı varsa önce öğrenci kartından bağı kaldırın.`,
  onaylaVeliSil: 'Evet, sil' },
basari: { …, veliSilindi: 'Veli kaydı silindi. Şimdi talebi "işlendi" olarak işaretleyebilirsiniz.' },
PRIVACY_HATA_MESAJLARI: { …, veli_bagli: 'Bu velinin bir öğrenciye bağı var. Önce öğrenci kartından bağı kaldırın, sonra tekrar deneyin.' },
```

- [ ] **Adım 4: Vitest** — talep satırı `silme`+çocuksuz → düğme görünür; `silme`+çocuklu → görünmez; tıklama → ConfirmDialog → onay → `softDeleteGuardian` mock'u `(orgId, guardianId)` ile çağrıldı; `veli_bagli` hatası → hata metni ekranda. `tests/shared/audit-actions.test.ts`, `tests/features/audit-etiketleri.test.ts`, `tests/shared/audit-katalog-dokuman-paritesi.test.ts` yeşil.

**Kabul:** 105 P1-P9 yeşil; `73_g26_haklar.sql` yeşil; vitest 4 dosya yeşil; `tsc --noEmit` temiz; katalog 3 yerde eş (parite testi kanıtı).

### Görev C2 — `set_own_consent` aal2 kapısı (2.6, D3)

**Dosyalar:**
- Create: `supabase/migrations/20260909150000_g57_set_own_consent_aal2.sql`
- Create: `supabase/tests/database/106_g57_riza_aal2.sql`

- [ ] **Adım 1: Migration** — gövde `20260819130000_g26_veli_riza.sql:74-…` (fonksiyon sonuna kadar) BİREBİR; "── 2. VELİ KİMLİĞİ" bloğundan HEMEN ÖNCE:

```sql
  -- ── 1b. MFA aal2 kapısı (G57 Görev C2, K5 asimetrisi KAPANDI) ─────────
  --    mfa_aal2_kapisi RESTRICTIVE politikası bu DEFINER RPC'ye işlemez; okuma
  --    (PostgREST) kapalıyken yazma açıktı. ef_rol_baglami (20260828190000:170-173)
  --    kalıbı BİREBİR: faktörü olmayan veli MUAF, faktörlü veli aal2 şart.
  if not (coalesce((select auth.jwt() ->> 'aal'), 'aal1') = 'aal2'
          or not (select public.mfa_dogrulanmis_faktor_var())) then
    raise exception 'yetkisiz';
  end if;
```

Üçlü revoke + grant mevcut dosyadaki gibi. GERİ ALMA: `20260819130000:74-…` gövdesi.

- [ ] **Adım 2: pgTAP 106** — fikstür 66_mfa_aal_politika.sql:50-84 kalıbı (verified TOTP faktörlü veli VF, faktörsüz veli VN, çocuk C, her ikisi bağlı, `legal_texts` photo satırı). Assert'ler: VN aal1 → `lives_ok`; VF aal1 → `throws_ok 'yetkisiz'`; VF aal2 → `lives_ok`; VF aal1 `consents` PostgREST okuma (`set local role authenticated` + `select count(*) from consents`) = 0 (mevcut politika, simetri kanıtı); `71_g26_dortlu_bekci.sql` yeşil (dört DEFINER yazarın kapıları).

**Kabul:** 106 assert'leri yeşil; 71/72/… mevcut rıza testleri yeşil; `grep -c "mfa_dogrulanmis_faktor_var" 20260909150000_*.sql` = 1.

### Görev C3 — `/settings/abonelik/destek-detay` UI kilidi (2.11)

**Dosyalar:**
- Modify: `apps/web/src/routes/settings/abonelik/destek-detay.tsx` (:180 Kapat, :225-230 Yanıtla + dosya seçimi)
- Modify: `apps/web/src/features/support/messages.ts` (`detay.destekOturumuKilit` metni)
- Modify: `apps/web/tests/routes/settings-support-detail.test.tsx`

- [ ] **Adım 1:** `const destekOturumu = organization?.destekOturumu;` (`destek.tsx:63` kalıbı). Kapat düğmesi: `disabled={Boolean(destekOturumu)}`; Yanıtla: `disabled={!yanit.trim() || Boolean(destekOturumu)}`; Textarea ve dosya girişi `disabled={Boolean(destekOturumu)}`. Yanıt kartının üstünde:

```tsx
{destekOturumu ? (
  <p role="status" className="text-caption text-natural-text-muted">{D.destekOturumuKilit}</p>
) : null}
```

Metin: `destekOturumuKilit: 'Platform desteği okulunuzu görüntülerken destek talebine yanıt verilemez ve talep kapatılamaz. Önce destek oturumunu sonlandırın.'` — `SUPPORT_SESSION_METIN.panel.onceKapat` ile aynı tonda, `features/support/messages.ts` `detay` bloğuna.

- [ ] **Adım 2: Vitest** — `mockedUseOrganization` `destekOturumu: {id:'s1', …}` ile → Kapat/Yanıtla `toBeDisabled()`, uyarı metni ekranda; `destekOturumu: undefined` → mevcut testler aynen.

**Kabul:** test dosyası yeşil (yeni 2 senaryo + mevcutlar); `tsc --noEmit`; ham `<button>` yok (`design-guard` + G56 ham-buton bekçisi yeşil).

**Dalga C Opus denetimi:** `db reset && test db` tam; vitest 6 dosya; `tsc`; `git diff --name-only` sahiplik; teknik-mimari §7.2c satırı + parite testi. Fable: build + lint; commit `feat(g57): veli idari silme yolu, set_own_consent aal2 kapısı, destek detay UI kilidi (Dalga C)`.

---

## Dalga D — `purge-storage` Edge Function (2.1, D1) — 1 Workflow koşusu

Sahiplik: **Sonnet-A** = migration + pgTAP 107 + `supabase/functions/purge-storage/index.ts`; **Sonnet-B** = `features/privacy/api.ts` + `messages.ts` + `routes/settings/kayit/kvkk.tsx` + `apps/web/tests/ef-cors-guard.test.ts` + UI testi.

**Arayüzler (Opus önceden yazar, iki Sonnet de buna kodlar):**

- EF `purge-storage`, POST, body `{ action: 'process', organization_id: string }`. Yanıt 200 `{ ok: true, secilen: number, silinen: number, kalan: number }`; hatalar `401 yetkisiz` · `403 yetkisiz` (rol adminler dışı) · `403 salt_okuma` (destek oturumu — `destekKesmeKodu`) · `400 gecersiz_girdi` · `500 bilinmeyen`. Parti büyüklüğü 200 satır/çağrı (`kalan > 0` ise ekran "tekrar çalıştır" gösterir).
- RPC 1: `public.claim_purge_queue(p_org uuid, p_limit int) returns table (id bigint, bucket text, object_path text)` — DEFINER, YALNIZ `service_role`; `processed_at is null and organization_id = p_org` satırlarını `order by id limit p_limit for update skip locked` ile seçer (eşzamanlı iki çağrı aynı satırı işlemez). `pg_advisory` gerekmez.
- RPC 2: `public.finalize_purge_batch(p_org uuid, p_ids bigint[], p_silinen int, p_actor uuid) returns void` — DEFINER, YALNIZ `service_role`; `update purge_queue set processed_at = now() where id = any(p_ids) and organization_id = p_org and processed_at is null`; `p_silinen > 0` ise audit `('data.deleted','purge_queue', null, {"kategori":"storage","silinen":N,"islenen":M})` — yol/bucket adı YOK (veri minimizasyonu).
- İstemci: `processPurgeQueue(orgId: string): Promise<{secilen:number; silinen:number; kalan:number}>` → `supabase.functions.invoke('purge-storage', { body: { action:'process', organization_id: orgId } })`.

### Görev D1 — Migration + pgTAP (Sonnet-A)

**Dosyalar:** Create `supabase/migrations/20260909160000_g57_purge_queue_rpc.sql`, Create `supabase/tests/database/107_g57_purge_kuyruk.sql`.

- [ ] **Adım 1: Migration** — iki fonksiyon yukarıdaki imzalarla; `revoke all … from public, anon, authenticated; grant execute … to service_role;` (yalnız-service_role duruşu `rate_limit_hit` emsali, `20260803150000_rate_limit_fn.sql:41-42`). `claim_purge_queue` gövdesi:

```sql
  return query
    select pq.id, pq.bucket, pq.object_path
      from purge_queue pq
     where pq.organization_id = p_org and pq.processed_at is null
     order by pq.id
     limit greatest(1, least(coalesce(p_limit, 200), 500))
       for update skip locked;
```

`finalize_purge_batch` audit `diff`'i `jsonb_build_object('kategori','storage','silinen',p_silinen,'islenen',coalesce(array_length(p_ids,1),0))`.

- [ ] **Adım 2: pgTAP 107** — fikstür: org A 3 kuyruk satırı (2'si aynı yol — mükerrer), org B 1 satır. Assert'ler: `authenticated` ile `claim_purge_queue` → 42501; `service_role`/postgres ile claim(A, 200) = 3 satır, B satırı YOK; `finalize_purge_batch(A, ids, 2, null)` → 3 satır `processed_at not null`, audit `data.deleted` `entity_type='purge_queue'` 1 satır, `diff` anahtarları `{kategori,silinen,islenen}` TAM küme (yol yok: `diff::text !~ 'child-photos'`); ikinci `finalize_purge_batch` aynı ids → lives_ok, ek audit satırı YOK (`p_silinen`=0 ile çağrı) ; `get_retention_summary` `kuyruk_bekleyen` = 0.

### Görev D2 — EF `supabase/functions/purge-storage/index.ts` (Sonnet-A)

- [ ] **Adım 1:** iskelet `manage-media/index.ts:575-622` BİREBİR (json/err yardımcıları, `corsHeaders`, `requireUser`, try/catch + `reportError({function:'purge-storage'})`, `Deno.serve(… corsUygula …)`). `handleProcess`:

```ts
async function handleProcess(body, userClient, serviceClient): Promise<Response> {
  const organizationId = typeof body.organization_id === 'string' ? body.organization_id : null;
  if (!organizationId) return err('gecersiz_girdi');
  const user = await requireUser(userClient);
  if (!user) return err('yetkisiz');
  const baglam = await resolveRole(userClient, organizationId);
  if (!rolGecerli(baglam.role, ROL_KUMELERI.adminler)) return err('yetkisiz');
  const kes = destekKesmeKodu(baglam, 'process');
  if (kes) return json(403, { error: kes });

  const { data: satirlar, error: claimError } = await serviceClient.rpc('claim_purge_queue', { p_org: organizationId, p_limit: PARTI });
  if (claimError) throw claimError;
  const rows = (satirlar ?? []) as { id: number; bucket: string; object_path: string }[];
  if (rows.length === 0) return json(200, { ok: true, secilen: 0, silinen: 0, kalan: 0 });

  // Bucket'a göre grupla; aynı yol iki kez gelirse tek kez sil (mükerrer kuyruk satırı zararsız).
  const gruplar = new Map<string, Set<string>>();
  for (const r of rows) (gruplar.get(r.bucket) ?? gruplar.set(r.bucket, new Set()).get(r.bucket)!).add(r.object_path);
  let silinen = 0;
  for (const [bucket, yollar] of gruplar) {
    const { data, error } = await serviceClient.storage.from(bucket).remove([...yollar]);
    if (error) { console.error('purge-storage: storage.remove basarisiz', bucket, error.message); continue; } // yol LOGLANMAZ
    silinen += (data ?? []).length;   // olmayan nesne hata DEĞİL — idempotent
  }
  const { error: finError } = await serviceClient.rpc('finalize_purge_batch', {
    p_org: organizationId, p_ids: rows.map((r) => r.id), p_silinen: silinen, p_actor: user.id,
  });
  if (finError) throw finError;
  const { count } = await serviceClient.from('purge_queue').select('id', { count: 'exact', head: true })
    .eq('organization_id', organizationId).is('processed_at', null);
  return json(200, { ok: true, secilen: rows.length, silinen, kalan: count ?? 0 });
}
```

`remove` başarısız bucket'ın satırları da `processed_at` alır mı? **HAYIR** — hata alan bucket'ın id'leri `p_ids`'ten ÇIKARILIR (bir sonraki çağrı yeniden dener). Sonnet bunu `basarisizBucketlar` kümesiyle uygular. `console.error` yol İÇERMEZ (PII/yol sızıntısı yok).

- [ ] **Adım 2: Kanıt** — `deno check purge-storage/index.ts` temiz; `grep -n "object_path" index.ts` yalnız tip ve `remove` argümanında (log satırında YOK).

### Görev D3 — UI düğmesi + bekçi listesi (Sonnet-B)

**Dosyalar:** Modify `features/privacy/api.ts` (`processPurgeQueue`), `features/privacy/messages.ts` (`saklama.kuyruk.*`), `routes/settings/kayit/kvkk.tsx` (`kuyrukBekleyen` sayacı yanına düğme + sonuç metni), `apps/web/tests/ef-cors-guard.test.ts` (liste `'purge-storage'` + sayı 21→22 + yorumlar), Test: `tests/routes/settings-privacy.test.tsx` (mevcut dosya; yoksa yeni `tests/routes/settings-kvkk-kuyruk.test.tsx`).

- [ ] **Adım 1:** `kvkk.tsx:832-834` `kuyrukBekleyen` `<dd>` altına:

```tsx
<Button size="sm" variant="secondary" disabled={(retentionSummary?.kuyrukBekleyen ?? 0) === 0 || Boolean(organization?.destekOturumu)}
  loading={kuyrukMutation.isPending} onClick={() => kuyrukMutation.mutate()}>
  {PRIVACY_METIN.saklama.kuyruk.isle}
</Button>
```

`useMutation({ mutationFn: () => processPurgeQueue(orgId), onSuccess: (r) => { toast.success(PRIVACY_METIN.saklama.kuyruk.sonuc(r.silinen, r.kalan)); invalidate retention summary sorgusu; }, onError: toast.error(PRIVACY_METIN.saklama.kuyruk.hata) })`. Metinler: `isle: 'Bekleyen dosyaları sil'`, `sonuc: (silinen, kalan) => kalan > 0 ? \`${silinen} dosya silindi, ${kalan} dosya bekliyor. Tekrar çalıştırın.\` : \`${silinen} dosya silindi. Kuyruk boş.\``, `hata: 'Dosyalar silinemedi. Biraz sonra tekrar deneyin.'`, `aciklama: 'Silinen öğrencilerin dosyaları önce kuyruğa alınır; bu düğme kuyruktaki dosyaları depolamadan kalıcı olarak siler.'`.

- [ ] **Adım 2: Vitest** — `kuyrukBekleyen: 3` → düğme etkin, tık → `processPurgeQueue(orgId)` çağrıldı, `{silinen:3,kalan:0}` → toast metni; `kuyrukBekleyen: 0` → `toBeDisabled()`. `ef-cors-guard` 22/22.

**Kabul (Dalga D toplam):** 107 assert'leri yeşil; deno check 22 EF temiz; vitest (ef-cors-guard, kvkk testi) yeşil; `tsc`; yerel duman (Fable): `npx -y supabase@2.116.0 start` + `functions serve purge-storage` + kuyrukta 3 yol (2'si gerçek nesne, 1'i mükerrer) → yanıt `{secilen:3, silinen:2, kalan:0}`, `storage.list` 0 nesne, `purge_queue` 3 satır işaretli, audit diff'inde yol yok; ikinci çağrı `{secilen:0,…}`.

**Dalga D Opus denetimi + Fable:** build + lint; commit `feat(g57): purge-storage Edge Function — imha kuyruğu storage'da işlenir, yönetici tetikler (Dalga D)`.

---

## Son Faz — Doğrulama ve kapanış (Fable)

1. `git status` temiz (her dalga kendi commit'iyle kapandı; 4 commit).
2. Tam kapı: `cd apps/web && npm run lint && npm run test && npm run build && npm run check:bundle && npm run check:headers`; `VITE_SENTRY_DSN=https://0…0@o0.ingest.sentry.io/0 npx vite build && npm run check:bundle` (ikinci ölçüm); `npx -y supabase@2.116.0 db reset && npx -y supabase@2.116.0 test db` (107 dosya); `cd supabase/functions && npx -y deno@2.9.6 check */index.ts` (22 EF).
3. Anti-pattern grep'leri: `grep -rn "not in (select" supabase/migrations/2026090910* … 2026090916*` = 0 · `grep -rn "net.http_post\|pg_net" supabase/migrations/202609091*` = 0 · `grep -n "<button\|<input" apps/web/src/routes/settings/kayit/kvkk.tsx apps/web/src/routes/settings/abonelik/destek-detay.tsx` = 0 · `grep -rn "service_role" apps/web/src` = 0 · migration damga sırası `ls supabase/migrations | tail -8`.
4. Kapanış raporu `docs/audit/57-kvkk-guvenlik-borcu.md` (Fable): 4 dalga, ölçümler (bundle iki rakam, pgTAP/vitest sayıları), bekçiler (migration-not-in-guard, ef-cors 22, 105-107), 🔒 kullanıcı adımları: (a) canlı `select status, count(*) from children group by 1` ön-sayımı deploy öncesi, (b) D1-b Actions zamanlaması kararı, (c) U1 süresi gelince `purge_audit_log_null_org` cron migration'ı, (d) canlıda ilk "Bekleyen dosyaları sil" tıklaması + storage sayımı dumanı.
5. `teknik-mimari.md` §19 satırı (G57) + §7.2c (`guardian.deleted`, Dalga C'de eklendi) + §14/§16 borç listesinden kapanan maddelerin düşülmesi; yol haritası dosyasında Faz 2 satırı "KAPANDI" + hafıza `kalan-isler-yol-haritasi.md` güncellemesi.
6. `dev`'e toplu push YALNIZ aşama kapanışında (toplu push politikası); `main` merge kullanıcı onayıyla.

---

## Öz-denetim (Fable, plan yazıldıktan sonra)

- **Spec kapsamı:** 2.1→D, 2.2→A1, 2.3→A2, 2.4→C1, 2.5→A4, 2.6→C2, 2.7→B1, 2.8→B2, 2.9→A3 (bayat çıktı, yalnız pgTAP bekçisi), 2.10 bayat, 2.11→C3, 2.12→B3.
- **Yer tutucu taraması:** "TBD/TODO/sonra doldur" yok; her kod adımı kod bloğu taşıyor; tam gövde kopyaları için kaynak satır aralığı verildi (repo geleneği "gövde BİREBİR + blok").
- **Tip tutarlılığı:** `claim_purge_queue(uuid,int)` / `finalize_purge_batch(uuid,bigint[],int,uuid)` / `soft_delete_guardian(uuid,uuid)` / `purge_audit_log_null_org(int)` / `processPurgeQueue(orgId)` / `softDeleteGuardian(orgId, guardianId)` — D2/D3 ve C1 içinde aynı adlarla kullanıldı.
- **Karar bekleyenler (roadmap "U10/U11"):** `admin-reset` aal2 · kilitli kura/`enrolled` saklaması · telefon sunucu maskesi · pgAudit · storage policy yol korelasyonu — bu planda YOK (bilinçli).
