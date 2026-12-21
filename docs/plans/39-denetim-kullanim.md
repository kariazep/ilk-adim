# G39 — Denetim Görüntüleyici + Kullanım Kartı (AP4-2) Uygulama Planı

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Platform admin'e (1) platform-geneli denetim görüntüleyici `/admin/audit` (kapalı izin
listesi ∪ destek-oturumu korelasyon dalı; kapsam/okul/işlem/tarih filtreleri; imleç sayfalama;
"Tüm destek oturumlarını kapat" ihlal düğmesi) ve okul detayında aynı bileşenle `islemGecmisi`
sekmesi, (2) okul detayında tek RPC'li "Kullanım" sekmesi (son giriş/son işlem/çocuk-limit +
son 30 gün sayaçları) vermek; `admin_list_org_audit` emekli edilir, audit etiket sözlüğü yaprak
modüle taşınır.

**Architecture:** DB: `admin_audit_actions()` (immutable text[], 19 anahtar — TS aynası
`PLATFORM_AUDIT_ACTIONS` + bekçi testi) · `admin_list_audit(p jsonb)` (`get_audit_entries`
kalıbı: cast-sarma, `limit 51` + `id desc` imleci, `daha_var`; görünürlük `id in (izin-listesi
dalı UNION korelasyon dalı)`; `diff`/`aktor_ad` dönmez; `ip` yalnız korelasyonlu ya da aktörü
platform operatörü olan satırlarda) · iki indeks · `admin_get_org_usage(p_org)` jsonb ·
`admin_list_org_audit` DROP.
Transport doğrudan `supabase.rpc` (K10). Frontend: `features/audit/etiketler.ts` yaprak sözlük
(privacy re-export), `AuditListesi({ organizationId? })` (`erisim-kayitlari` birikimli
sayfalama kalıbı; `usePermission` YOK), `/admin/audit` lazy rota + nav 6. öğe, detay 5. sekme
`KullanimSekmesi` + `LimitliSayiKarti` çıkarma.

**Tech Stack:** React 19 + TanStack Query v5 + react-router v7 + Tailwind v4 token sistemi ·
Supabase (Postgres/DEFINER RPC/pgTAP) · vitest.

**Spec:** docs/superpowers/specs/2026-08-26-platform-admin-panel-ap4-design.md (§7, §8.2, §9 AP4-2; K5/K6/K4)

## Global Constraints

- **Migration damgaları (dizin ucu `20260828220000`):** Task 1 `20260828230000_g39_denetim_rpc.sql` ·
  Task 2 `20260828240000_g39_kullanim_rpc.sql`. Rollback yorumu zorunlu. pgTAP
  `supabase/tests/database/91_g39_denetim_kullanim.sql` (Task 1 açar, Task 2 bölüm ekler;
  `plan(N)` güncellenir); Task 1 ayrıca `87_g35_platform_panel.sql`'i (DROP edilen
  `admin_list_org_audit` assert'leri → yeni RPC ya da `hasnt_function`) günceller;
  `89_g37_destek.sql` `admin_list_org_audit` kullanıyorsa aynı düzeltme.
- **Platform kapısı (koşulsuz ilk satır, literal AYNEN):**
  `if coalesce((select p.is_platform_admin from profiles p where p.id = auth.uid()), false) <> true then raise exception 'yetkisiz'; end if;`
- **`admin_audit_actions()` 19 anahtar (sıra ve yazım AYNEN):** `subscription.extended`,
  `subscription.plan_changed`, `subscription.upgrade_requested`, `org.suspended`, `org.reactivated`,
  `feature.override_changed`, `subscription_request.created`, `subscription_request.resolved`,
  `support_ticket.opened`, `support_ticket.replied`, `support_ticket.closed`,
  `support_ticket.priority_changed`, `support_ticket.attachment_uploaded`, `support.session_started`,
  `support.session_ended`, `support.write_approved`, `support.write_rejected`, `plan.catalog_updated`,
  `member.2fa_recovery_used`. TS aynası `packages/shared/src/audit-actions.ts`
  `export const PLATFORM_AUDIT_ACTIONS = [...] as const satisfies readonly AuditAction[]` (ayrı
  const; `AUDIT_ACTIONS` değer olarak panel chunk'ına GİRMEZ). Bekçi
  `apps/web/tests/shared/platform-audit-actions.test.ts` migration'daki `array[...]` literalini
  ayrıştırıp küme-eşitliği doğrular (kör-tarama sigortası: literal ≥ 10 eleman).
- **`admin_list_audit` sözleşmesi:** girdi `p jsonb {kapsam:'tumu'|'platform'|'okul', organization_id, islem, baslangic, bitis, imlec}`;
  hata sırası `yetkisiz` → `gecersiz_girdi` (p null / kapsam geçersiz / okul-org null / cast /
  baslangic>bitis); dönüş kolonları AYNEN: `id bigint, created_at timestamptz, organization_id uuid,
  okul_ad text, action text, entity_type text, entity_id uuid, aktor_email text,
  destek_oturumu_id uuid, ip inet, daha_var boolean` (`diff`/`aktor_ad` YOK); `ip` yalnız
  `destek_oturumu_id is not null` ya da aktörü platform operatörü olan satırlarda dolu
  (`organization_id is null` ÖLÇÜT DEĞİLDİR — I-2 güvenlik düzeltmesi); görünürlük `al.id in
  (izin-listesi dalı UNION korelasyon dalı)`; sıralama `id desc`, `limit 51` sondası, dış `limit 50`.
- **Ruling (spec §7.2 ↔ §7.1 çelişkisi):** "Yapan" sütunu YALNIZ `aktor_email` (§7.1 bağlayıcı;
  `aktor_ad` dönmez). Spec §7.2 Task 6'da düzeltilir.
- **İndeksler (Task 1 migration):** `create index audit_log_action_id_idx on public.audit_log (action, id desc);`
  `create index support_sessions_admin_org_baslangic_idx on public.support_sessions (admin_id, organization_id, started_at);`
  `audit_log (organization_id, id desc)` EKLENMEZ.
- **`admin_get_org_usage` sözleşmesi:** `(p_org uuid) → jsonb {son_giris timestamptz|null,
  son_islem timestamptz|null, aktif_personel int, aktif_veli int, cocuk int, plan_var bool,
  cocuk_limit int|null, son_30g: {yoklama_gunu, gunluk_rapor, duyuru, fatura, destek_talebi}}`;
  kapı platform → `gecersiz_girdi` → `bulunamadi`; `mesaj` sayacı YOK.
- **Üçlü revoke:** yeni RPC'ler `revoke … from public; from anon;` + `grant execute to authenticated`;
  `admin_audit_actions()` immutable, `grant execute to authenticated` (RPC içinden ve test).
- **`returns table` alias dersi:** tüm kolon referansları alias'lı; `public.current_role` şema öneki.
- **Frontend:** ham hex/`dark:`/ham form elemanı YASAK (`Select`, `Input type="date"`, `Button`,
  `Card`, `Stat`); tüm metinler `PLATFORM_ADMIN_METIN` sözlüğünden; Badge yalnız durum;
  "Destek oturumu" rozeti accent pili (`ROZET_BICIM` + `bg-accent-purple-bg text-accent-purple`);
  `usePermission` KULLANILMAZ (org'suz admin); 4 durum (yükleniyor/boş/hata/yetkisiz — yetkisiz
  RPC `yetkisiz` kodundan); `AuditListesi` `erisim-kayitlari` birikimli sayfalama kalıbı (ilk sayfa
  `useQuery`, "Daha fazla" → doğrudan fetch + `ekSatirlar` state); `__tumu__` sentinel; Radix
  Select `value={x ?? ''}`; `platformAdminKeys` lazy dosyalarda serbest; h1-parite (`PageHeader`);
  kart-basligi (`CardTitle font-display font-bold`); vitest: KALICI durumu kuran mock'lar
  `Once`'suz (`retry: 1` ikinci denemede varsayılana düşer), tek-seferlik hata/sayfalama akışları
  `…Once` (admin-dashboard.test.tsx:96-101 emsali); her iki durumda findBy* için
  `{ timeout: 3000 }`; ConfirmDialog onay
  etiketi 'Evet, tümünü kapat'; `Button` varyantı `danger` (repoda `destructive` YOK) + ConfirmDialog `tone="danger"`.
- **Etiket modülü taşıma:** `apps/web/src/features/audit/etiketler.ts` (YENİ yaprak: `AuditAction`
  type-only import; `AUDIT_ISLEM_ETIKETLERI`, `AUDIT_KAYIT_TURU_ETIKETLERI`, `kayitTuruEtiketi`;
  yedek metin yerel sabit `KAYIT_TURU_BILINMIYOR = 'Diğer'` — mevcut
  `PRIVACY_METIN.erisimKayitlari.kayitTuruBilinmiyor` değeriyle (`'Diğer'`) AYNI dize (bekçi testi eşitliği kilitler); `PRIVACY_METIN` ithal
  ETMEZ); `features/privacy/audit-etiketleri.ts` yalnız `export { … } from '../audit/etiketler'`;
  tüm mevcut ithalatçılar ve `tests/features/audit-etiketleri.test.ts` değişmeden yeşil.
- **EF:** `supabase/functions/platform-admin/index.ts` `list_audit` bloğu Task 1'de (DROP ile aynı
  commit) SİLİNİR (18 → 17 action); başka action'a dokunulmaz; `ef-cors-guard` 21 sabit;
  `destek-kesme-bekci` 34 sabit. **Yeşil-görev kuralı:** her görev sonunda tam vitest + lint +
  build (+ pgTAP) YEŞİL — silmeler tüketicinin kalktığı görevde yapılır (api/messages silmeleri Task 5).
- **Bundle:** entry ≤ 260 KB (Task 6A kapanış ölçümü: **231.06**, taban 230.92'den +0.14 —
  AdminShell nav'ının 6. öğesinin eager payı); `/admin/audit` lazy — etiket Record'u (103
  kayıt) panel chunk'ına girer (kabul, ölçülür).
- **Commit:** Türkçe gövde, tip `feat|fix|test|docs|refactor|chore`, trailer
  `Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>`; yalnız yerel commit, `dev` dalı.

---

### Task 1: `admin_audit_actions()` + `admin_list_audit` + iki indeks + `admin_list_org_audit` DROP + EF `list_audit` silme + `PLATFORM_AUDIT_ACTIONS` + bekçi + pgTAP bölüm A

**Files:**
- Create: `supabase/migrations/20260828230000_g39_denetim_rpc.sql`
- Create: `supabase/tests/database/91_g39_denetim_kullanim.sql`
- Create: `apps/web/tests/shared/platform-audit-actions.test.ts`
- Modify: `packages/shared/src/audit-actions.ts` (dosyanın SONU — `export type AuditAction = …`
  satırından sonra `PLATFORM_AUDIT_ACTIONS` eklenir; `AUDIT_ACTIONS` dizisine DOKUNULMAZ)
- Modify: `supabase/tests/database/87_g35_platform_panel.sql` (DROP'a bağlı 6 assert dönüştürülür)
- Modify: `supabase/functions/platform-admin/index.ts` (`list_audit` bloğu SİLİNİR — DROP ile
  **AYNI commit**; 18 → 17 action)

> `supabase/tests/database/89_g37_destek.sql` DEĞİŞTİRİLMEZ: `admin_list_org_audit` o dosyada
> HİÇ geçmez (`grep` → 0 isabet); `audit_log`'u yalnız doğrudan sorgular (195, 268, 304, 457,
> 459, 460, 465). DROP o dosyayı ETKİLEMEZ.
>
> **Neden EF silme BU görevde:** `supabase/functions/platform-admin/index.ts`'in `list_audit`
> bloğu `admin_list_org_audit` RPC'sini çağırır. DROP başka, EF temizliği başka commit'e
> düşerse arada EF'in bir aksiyonu OLMAYAN bir fonksiyonu çağırır (ölü kod + kırık aksiyon).
> İkisi AYNI commit'te kapanır; bu görev sonunda `npm run build` + tam `npm run test` +
> `npx supabase test db` ÜÇÜ DE YEŞİLDİR (geçici kırık pencere YOK).
>
> **Bekçi sayaçları DEĞİŞMEZ (doğrulandı):**
> - `apps/web/tests/ef-cors-guard.test.ts` **21** sabiti: `list_audit` bir *action*'dır, EF
>   *dosyası* silinmez → `supabase/functions/*/index.ts` sayımı 21'de kalır.
> - `apps/web/tests/functions/destek-kesme-bekci.test.ts`: `platform-admin` o testin
>   `BEKLENEN` tablosunda (11 EF) HİÇ yer almaz; dosyada `destekKesmeKodu(` **0**,
>   `'destek_oturumu_yasak'` **0** geçer ve silinecek `list_audit` bloğunun içinde de bu iki
>   literalden HİÇBİRİ yoktur (`grep -c` → 0). "TÜM EF kaynaklarında toplam **34**" iddiası
>   bu silmeden ETKİLENMEZ.
> - `api.ts`'teki `fetchOrgAudit` bu görevden sonra Task 5'e kadar var olmayan bir EF
>   aksiyonuna gider. Bu **derleme/test** kırığı DEĞİLDİR (ekran testleri o fonksiyonu
>   mock'lar) — yalnız yerel `npm run dev` turunda okul detayının "İşlem Geçmişi" sekmesi
>   hata gösterir. Bu aralıkta EF dumanı ve elle görsel tur KOŞULMAZ; Task 5 kapatır.

**Interfaces:**
- Consumes (mevcut, DEĞİŞTİRİLMEZ): `public.audit_log` (kolonlar `id bigserial, organization_id,
  actor_id, action, entity_type, entity_id, diff, ip, created_at`), `public.support_sessions`
  (`organization_id, id, admin_id, started_at, expires_at, ended_at, …`), `public.organizations`,
  `auth.users`, `public.profiles.is_platform_admin`.
- Produces:
  - `public.admin_audit_actions() returns text[] language sql immutable` — 19 anahtar, sıra ve
    yazım Global Constraints'teki listenin AYNISI. `set search_path` YAZILMAZ (gerekçe migration
    yorumunda: SET taşıyan SQL fonksiyonu inline EDİLEMEZ, inline olmazsa `(action, id desc)`
    indeksi kullanılamaz; fonksiyon hiçbir tabloya dokunmaz).
  - `public.admin_list_audit(p jsonb) returns table (id bigint, created_at timestamptz,
    organization_id uuid, okul_ad text, action text, entity_type text, entity_id uuid,
    aktor_email text, destek_oturumu_id uuid, ip inet, daha_var boolean)` — DEFINER,
    `set search_path = public`.
  - İndeksler `audit_log_action_id_idx`, `support_sessions_admin_org_baslangic_idx`.
  - `PLATFORM_AUDIT_ACTIONS` (TS, `packages/shared/src/audit-actions.ts`).
  - pgTAP 91 fikstürü (Task 2 AYNEN tüketir):

    | Ad | UUID |
    |---|---|
    | Org A91 | `91101010-1010-1010-1010-101010101011` |
    | Org B91 | `91101010-1010-1010-1010-101010101012` |
    | owner-a91 | `aaaaaa91-0000-0000-0000-000000000001` |
    | teacher-a91 | `bbbbbb91-0000-0000-0000-000000000001` |
    | parent-a91 | `cccccc91-0000-0000-0000-000000000001` |
    | owner-b91 | `dddddd91-0000-0000-0000-000000000001` |
    | padmin-91 (bayraklı, üyeliksiz) | `eeeeee91-0000-0000-0000-000000000001` |
    | S91 (BİTMİŞ oturum, A91, padmin-91) | `91303030-3030-3030-3030-303030303001` |

- **Bu görevde eklenen arayüzler (iskelette yoktu):**
  - `kapsam` anahtarı YOKSA ya da null ise → `gecersiz_girdi` (sessiz `'tumu'` varsayılanı YOK).
  - `kapsam` `'tumu'`/`'platform'` iken `p`'de verilen `organization_id` **YOK SAYILIR**
    (`v_org := null`); org yalnız `'okul'` kapsamında anlamlıdır ve orada ZORUNLUDUR.
  - `destek_oturumu_id` seçimi: bir satır birden çok oturum penceresine düşerse
    `order by ss2.started_at desc limit 1` ile **en yeni** oturum kazanır (tek satır garantisi).
  - pgTAP 91 fikstüründeki 7 adlandırılmış `audit_log` satırı + 60 satırlık `generate_series`
    imleç bloğu (aşağıda tam kod).

- [ ] **Step 1: Bekçi testini yaz (RED)**

`apps/web/tests/shared/platform-audit-actions.test.ts` (yeni dosya):

```ts
// apps/web/tests/shared/platform-audit-actions.test.ts
// G39 Task 1 — `PLATFORM_AUDIT_ACTIONS` (TS) ↔ `public.admin_audit_actions()` (SQL)
// KAYMA BEKÇİSİ. Emsal: audit-actions.test.ts'in `import.meta.glob('...', { query:
// '?raw' })` deseni (node:fs YASAK — Vite build-time glob kullanılır). İki taraf
// AYNI commit'te değişmek zorundadır: SQL izin listesi genişler de TS aynası
// genişlemezse /admin/audit süzgeci sessizce eksik anahtar gösterir.
//
// Kör-tarama sigortaları: (a) glob hiç migration bulamazsa FAIL, (b) G39
// migration'ı bulunamazsa FAIL, (c) `array[...]` literalinden 10'dan az eleman
// çıkarsa FAIL (ayrıştırıcının sessizce boş dönmesi "her şey temiz" YALANINI
// söyleyemez).
import { describe, it, expect } from 'vitest';
import { AUDIT_ACTIONS, PLATFORM_AUDIT_ACTIONS } from '@shared/audit-actions';

const MIGRATIONS = import.meta.glob('../../../../supabase/migrations/*.sql', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

const DENETIM_MIGRATION_EKI = '20260828230000_g39_denetim_rpc.sql';

// G39 migration'ının ham metni; bulunamazsa AÇIK hata (sessiz atlama YOK).
function denetimMigrationKaynagi(): string {
  const yol = Object.keys(MIGRATIONS).find((k) => k.endsWith(DENETIM_MIGRATION_EKI));
  if (yol === undefined) {
    throw new Error(`G39 migration bulunamadi: ${DENETIM_MIGRATION_EKI}`);
  }
  return MIGRATIONS[yol];
}

// `create or replace function public.admin_audit_actions()` gövdesindeki
// `array[ ... ]` literalinden tek tırnaklı dizeleri çıkarır. Literalin İÇİNDE
// köşeli parantez YOKTUR (yalnız 'entity.verb' biçimli dizeler), bu yüzden
// `array[`den sonraki İLK `]` kapanış parantezidir.
function sqlIzinListesi(source: string): string[] {
  const govdeBaslangic = source.indexOf(
    'create or replace function public.admin_audit_actions()',
  );
  if (govdeBaslangic === -1) return [];
  const arrayBaslangic = source.indexOf('array[', govdeBaslangic);
  if (arrayBaslangic === -1) return [];
  const arrayBitis = source.indexOf(']', arrayBaslangic);
  if (arrayBitis === -1) return [];
  const govde = source.slice(arrayBaslangic + 'array['.length, arrayBitis);
  return (govde.match(/'([^']+)'/g) ?? []).map((s) => s.slice(1, -1));
}

describe('PLATFORM_AUDIT_ACTIONS ↔ admin_audit_actions() kayma bekçisi (G39)', () => {
  it('kapsam özdenetimi — glob migration dosyalarını buluyor', () => {
    expect(Object.keys(MIGRATIONS).length).toBeGreaterThan(10);
    expect(() => denetimMigrationKaynagi()).not.toThrow();
  });

  it('ayrıştırıcı sigortası — SQL array[...] literali en az 10 eleman veriyor', () => {
    expect(sqlIzinListesi(denetimMigrationKaynagi()).length).toBeGreaterThanOrEqual(10);
  });

  it('SQL izin listesi ile TS aynası KÜME olarak eşit', () => {
    const sqlListe = sqlIzinListesi(denetimMigrationKaynagi());
    expect([...sqlListe].sort()).toEqual([...PLATFORM_AUDIT_ACTIONS].sort());
  });

  it('PLATFORM_AUDIT_ACTIONS 19 anahtar, tekrarsız ve tamamı AUDIT_ACTIONS kataloğunda', () => {
    expect(PLATFORM_AUDIT_ACTIONS).toHaveLength(19);
    expect(new Set(PLATFORM_AUDIT_ACTIONS).size).toBe(19);
    const katalog = new Set<string>(AUDIT_ACTIONS);
    expect(PLATFORM_AUDIT_ACTIONS.filter((a) => !katalog.has(a))).toEqual([]);
  });
});
```

- [ ] **Step 2: Bekçiyi koş, RED olduğunu gör**

Run (apps/web içinde): `npm run test -- --run tests/shared/platform-audit-actions.test.ts`
Expected: FAIL — `@shared/audit-actions` içinde `PLATFORM_AUDIT_ACTIONS` export'u yok
(TS derleme hatası: "has no exported member 'PLATFORM_AUDIT_ACTIONS'").

- [ ] **Step 3: TS aynasını ekle**

`packages/shared/src/audit-actions.ts` — dosyanın SON satırı olan
`export type AuditAction = (typeof AUDIT_ACTIONS)[number];` satırından SONRA ekle
(`AUDIT_ACTIONS` dizisine ve `] as const;` satırına DOKUNULMAZ):

```ts

// G39 Task 1 (docs/plans/39-denetim-kullanim.md; spec §7.1) — platform denetim
// görüntüleyicisinin KAPALI İZİN LİSTESİ: `public.admin_audit_actions()` SQL
// fonksiyonunun TS AYNASI (19 anahtar; sıra ve yazım SQL ile BİREBİR).
//
// Neden AYRI bir const: /admin/audit ekranının işlem süzgeci YALNIZ bu 19
// anahtarı değer olarak ithal eder; 103 anahtarlık `AUDIT_ACTIONS` dizisi panel
// chunk'ına GİRMEZ (support/zaman.ts doktrini — yaprak modül disiplini).
//
// Kayma bekçisi: apps/web/tests/shared/platform-audit-actions.test.ts —
// 20260828230000_g39_denetim_rpc.sql'deki `array[...]` literalini ayrıştırıp
// bu diziyle küme-eşitliği doğrular. Liste değişirse SQL + TS AYNI commit'te.
export const PLATFORM_AUDIT_ACTIONS = [
  'subscription.extended',
  'subscription.plan_changed',
  'subscription.upgrade_requested',
  'org.suspended',
  'org.reactivated',
  'feature.override_changed',
  'subscription_request.created',
  'subscription_request.resolved',
  'support_ticket.opened',
  'support_ticket.replied',
  'support_ticket.closed',
  'support_ticket.priority_changed',
  'support_ticket.attachment_uploaded',
  'support.session_started',
  'support.session_ended',
  'support.write_approved',
  'support.write_rejected',
  'plan.catalog_updated',
  'member.2fa_recovery_used',
] as const satisfies readonly AuditAction[];
```

- [ ] **Step 4: Bekçiyi tekrar koş — hâlâ RED (beklenen)**

Run (apps/web içinde): `npm run test -- --run tests/shared/platform-audit-actions.test.ts`
Expected: 4 testin 3'ü FAIL — `G39 migration bulunamadi: 20260828230000_g39_denetim_rpc.sql`
(migration Step 8'de yazılacak); yalnız "19 anahtar, tekrarsız ve tamamı AUDIT_ACTIONS
kataloğunda" testi PASS.

- [ ] **Step 5: pgTAP 91 dosyasını yaz (RED)**

`supabase/tests/database/91_g39_denetim_kullanim.sql` (yeni dosya — Task 2 bu dosyaya
fikstür satırı ve BÖLÜM B ekler, `plan(N)` orada artar):

```sql
-- G39 Task 1 — admin_audit_actions() + admin_list_audit(p jsonb) + iki indeks +
-- admin_list_org_audit DROP'unun kanıtı. Task 2 (admin_get_org_usage) bu dosyaya
-- BÖLÜM B EKLER (plan sayısı o görevde artar).
-- Kalıp: 87_g35_platform_panel.sql (fikstür + rol-geçiş dersleri AYNEN).
--
-- ⚠ LOKASYON KURALI: bu dosya `locations` satırı YAZMAZ. G20'nin
--   org_default_location trigger'ı (20260812100000:60-69) her org INSERT'inde
--   otomatik TEK 'Merkez' satırı açar; set_location_id_default()'ın 3. dalı
--   (org'un TEK aktif lokasyonu) classes/children/attendance/… yazmalarını
--   NOT NULL'a düşmeden tamamlar. 90_g38'deki gibi ADLANDIRILMIŞ lokasyon
--   eklenirse org başına 2 aktif lokasyon kalır ve o dal HİÇ tetiklenmez.
--   87_g35 emsali: lokasyonsuz fikstür, classes+children sorunsuz yazılır.
--
-- ⚠ FİKSTÜR KURALI: superuser fikstür yazmalarından ÖNCE `reset role;` +
--   `select set_config('request.jwt.claims','',true);` yazılır (G38 Task 3'ün
--   destek_yazma_bekci trigger'ı auth.uid()'e bakar). Dosya başındaki fikstür
--   bloğunda henüz rol/GUC set edilmemiştir — temizlik satırı bu yüzden yalnız
--   rol geçişinden SONRA gelen fikstür bloklarında gerekir (bu dosyada YOK).
begin;
create extension if not exists pgtap with schema extensions;
select plan(52);

-- ════════════════════════════════════════════════════════════════════
-- Kurulum (superuser). Org A91 (owner + teacher + parent) · Org B91 (owner;
-- imleç sayfalamasının 60 satırlık izin-listesi bloğunun sahibi) ·
-- padmin-91 (is_platform_admin=true, HİÇBİR org'da üyelik YOK).
-- ════════════════════════════════════════════════════════════════════
insert into auth.users (instance_id, id, aud, role, email) values
  ('00000000-0000-0000-0000-000000000000','aaaaaa91-0000-0000-0000-000000000001','authenticated','authenticated','owner-a91@test.local'),
  ('00000000-0000-0000-0000-000000000000','bbbbbb91-0000-0000-0000-000000000001','authenticated','authenticated','teacher-a91@test.local'),
  ('00000000-0000-0000-0000-000000000000','cccccc91-0000-0000-0000-000000000001','authenticated','authenticated','parent-a91@test.local'),
  ('00000000-0000-0000-0000-000000000000','dddddd91-0000-0000-0000-000000000001','authenticated','authenticated','owner-b91@test.local'),
  ('00000000-0000-0000-0000-000000000000','eeeeee91-0000-0000-0000-000000000001','authenticated','authenticated','padmin-91@test.local');

update profiles set is_platform_admin = true where id = 'eeeeee91-0000-0000-0000-000000000001';

insert into organizations (id, name, slug) values
  ('91101010-1010-1010-1010-101010101011','Okul A91','okul-a91-test'),
  ('91101010-1010-1010-1010-101010101012','Okul B91','okul-b91-test');

insert into organization_members (organization_id, user_id, role, status) values
  ('91101010-1010-1010-1010-101010101011','aaaaaa91-0000-0000-0000-000000000001','owner','active'),
  ('91101010-1010-1010-1010-101010101011','bbbbbb91-0000-0000-0000-000000000001','teacher','active'),
  ('91101010-1010-1010-1010-101010101011','cccccc91-0000-0000-0000-000000000001','parent','active'),
  ('91101010-1010-1010-1010-101010101012','dddddd91-0000-0000-0000-000000000001','owner','active');

-- S91 — BİTMİŞ destek oturumu (korelasyon dalının kaynağı). Pencere:
-- [now()-5h, now()-4h] (coalesce(ended_at, expires_at) = ended_at).
-- ended_at DOLU olduğu için support_sessions_aktif_org_uidx / _aktif_admin_idx
-- partial unique indekslerine GİRMEZ (çakışma yok).
insert into support_sessions
  (id, organization_id, admin_id, started_at, expires_at, ended_at, ended_by, reason) values
  ('91303030-3030-3030-3030-303030303001','91101010-1010-1010-1010-101010101011',
   'eeeeee91-0000-0000-0000-000000000001', now() - interval '5 hours', now() - interval '3 hours',
   now() - interval '4 hours', 'admin', 'A91 korelasyon fikstur oturumu');

-- ⚠ SIRA KRİTİK: 60 satırlık imleç bloğu ADLANDIRILMIŞ satırlardan ÖNCE
--   yazılır. audit_log.id bigserial'dir; blok SONRA yazılsaydı 60 satır en
--   büyük id'leri alır ve `kapsam='tumu'` sorgusunun `id desc` + `limit 50`
--   ilk sayfası TAMAMEN B91 satırlarından oluşurdu — adlandırılmış satırlara
--   dayanan tüm görünürlük assert'leri (32-38) sessizce boş dönerdi.
insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff, created_at)
select '91101010-1010-1010-1010-101010101012','dddddd91-0000-0000-0000-000000000001',
       'subscription.extended','organization','91101010-1010-1010-1010-101010101012','{}'::jsonb,
       now() - (i * interval '1 minute')
  from generate_series(1, 60) as i;

-- Adlandırılmış audit fikstürü (8 satır). Tamamı packages/shared/src/audit-actions.ts
-- kataloğunda mevcut anahtarlardır.
insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff, ip, created_at) values
  -- (1) İZİN LİSTESİ satırı, okul aktörü, oturum YOK → ip MASKELENİR.
  ('91101010-1010-1010-1010-101010101011','aaaaaa91-0000-0000-0000-000000000001',
   'subscription.plan_changed','organization','91101010-1010-1010-1010-101010101011',
   '{"plan_code":"pro"}'::jsonb,'192.0.2.11', now() - interval '1 hour'),
  -- (2) Okul operasyonel satırı: izin listesinde YOK + aktörün oturumu YOK → HİÇ dönmez.
  ('91101010-1010-1010-1010-101010101011','aaaaaa91-0000-0000-0000-000000000001',
   'child.created','child','91505050-5050-5050-5050-505050505011','{}'::jsonb,
   '192.0.2.12', now() - interval '2 hours'),
  -- (3) NULL-org platform satırı (kapsam='platform' hedefi); ip AÇIK döner.
  (null,'eeeeee91-0000-0000-0000-000000000001',
   'plan.catalog_updated','plan',null,'{"code":"starter"}'::jsonb,
   '203.0.113.7', now() - interval '30 minutes'),
  -- (4) KORELASYON POZİTİFİ: padmin'in S91 penceresi İÇİNDE yaptığı okul eylemi.
  ('91101010-1010-1010-1010-101010101011','eeeeee91-0000-0000-0000-000000000001',
   'child.updated','child','91505050-5050-5050-5050-505050505021','{}'::jsonb,
   '198.51.100.4', now() - interval '4 hours 30 minutes'),
  -- (5) KORELASYON NEGATİFİ: AYNI aktör, S91 penceresinden ÖNCE.
  ('91101010-1010-1010-1010-101010101011','eeeeee91-0000-0000-0000-000000000001',
   'child.updated','child','91505050-5050-5050-5050-505050505022','{}'::jsonb,
   '198.51.100.9', now() - interval '6 hours'),
  -- (6) Okul aktörlü İZİN LİSTESİ satırı — ip maskesinin ikinci kanıtı.
  ('91101010-1010-1010-1010-101010101011','aaaaaa91-0000-0000-0000-000000000001',
   'support_ticket.opened','support_ticket','91606060-6060-6060-6060-606060606011','{}'::jsonb,
   '192.0.2.10', now() - interval '90 minutes'),
  -- (7) Tarih süzgecinin hedefi: 10 GÜN önce, izin listesinde.
  ('91101010-1010-1010-1010-101010101011','aaaaaa91-0000-0000-0000-000000000001',
   'org.suspended','organization','91101010-1010-1010-1010-101010101011','{}'::jsonb,
   '192.0.2.13', now() - interval '10 days'),
  -- (8) Org silinmiş senaryosunun aynası: okul aktörü + org-NULL satır.
  (null,'aaaaaa91-0000-0000-0000-000000000001',
   'support_ticket.opened','support_ticket','91606060-6060-6060-6060-606060606091','{}'::jsonb,
   '192.0.2.99', now() - interval '20 minutes');

-- ════════════════════════════════════════════════════════════════════
-- BÖLÜM A — yapı, katalog, indeks, ACL (1-18). Superuser bağlamında koşar.
-- ⚠ `has_index(...)` KULLANILMAZ (repoda 0 emsali; 4 argümanlı aşırı yüklemesi
--   son argümanı sezgiyle ayırır). Kanıtlı yol pg_indexes taramasıdır.
-- ════════════════════════════════════════════════════════════════════
select has_function('public','admin_audit_actions', array[]::name[],
  'admin_audit_actions var');                                                                        -- 1
select has_function('public','admin_list_audit', array['jsonb'],
  'admin_list_audit(p jsonb) var');                                                                  -- 2
select hasnt_function('public','admin_list_org_audit', array['uuid','int4'],
  'admin_list_org_audit DROP edildi (yerini admin_list_audit aldi)');                                -- 3
select is(cardinality(public.admin_audit_actions()), 19,
  'admin_audit_actions: 19 anahtar');                                                                -- 4
select is(
  (select count(distinct a)::int from unnest(public.admin_audit_actions()) as a), 19,
  'admin_audit_actions: tekrarsiz (19 ayrik anahtar)');                                              -- 5
select ok('plan.catalog_updated' = any(public.admin_audit_actions()),
  'admin_audit_actions: plan.catalog_updated izin listesinde');                                      -- 6
select ok(not ('child.created' = any(public.admin_audit_actions())),
  'admin_audit_actions: kiraci-ici child.created izin listesinde DEGIL');                            -- 7
select ok(
  (select p.provolatile = 'i' from pg_proc p
    where p.proname = 'admin_audit_actions' and p.pronamespace = 'public'::regnamespace),
  'admin_audit_actions: IMMUTABLE (provolatile=i)');                                                 -- 8
select ok(
  (select p.proconfig is null from pg_proc p
    where p.proname = 'admin_audit_actions' and p.pronamespace = 'public'::regnamespace),
  'admin_audit_actions: SET yan tumcesi YOK (inline edilebilir -> action indeksi kullanilir)');       -- 9
select ok(
  (select p.prosecdef from pg_proc p
    where p.proname = 'admin_list_audit' and p.pronamespace = 'public'::regnamespace and p.pronargs = 1),
  'admin_list_audit: SECURITY DEFINER (prosecdef=true)');                                            -- 10
select ok(
  (select p.proconfig::text like '%search_path=public%' from pg_proc p
    where p.proname = 'admin_list_audit' and p.pronamespace = 'public'::regnamespace and p.pronargs = 1),
  'admin_list_audit: proconfig search_path=public iceriyor');                                        -- 11
select is(
  (select p.proargnames from pg_proc p
    where p.proname = 'admin_list_audit' and p.pronamespace = 'public'::regnamespace),
  array['p','id','created_at','organization_id','okul_ad','action','entity_type','entity_id',
        'aktor_email','destek_oturumu_id','ip','daha_var']::text[],
  'admin_list_audit: OUT kolon adlari TAM — diff ve aktor_ad DONMEZ (spec 7.1 veri minimizasyonu)'); -- 12
select ok(
  exists (select 1 from pg_indexes where schemaname='public'
          and tablename='audit_log' and indexname='audit_log_action_id_idx'),
  'audit_log_action_id_idx var (izin listesi dali)');                                                -- 13
select ok(
  exists (select 1 from pg_indexes where schemaname='public'
          and tablename='support_sessions'
          and indexname='support_sessions_admin_org_baslangic_idx'),
  'support_sessions_admin_org_baslangic_idx var (korelasyon dali)');                                 -- 14
select is(has_function_privilege('anon','public.admin_list_audit(jsonb)','execute'), false,
  'ACL: anon admin_list_audit CALISTIRAMAZ');                                                        -- 15
select is(has_function_privilege('authenticated','public.admin_list_audit(jsonb)','execute'), true,
  'ACL: authenticated admin_list_audit calistirabilir');                                             -- 16
select is(has_function_privilege('anon','public.admin_audit_actions()','execute'), false,
  'ACL: anon admin_audit_actions CALISTIRAMAZ');                                                     -- 17
select is(has_function_privilege('authenticated','public.admin_audit_actions()','execute'), true,
  'ACL: authenticated admin_audit_actions calistirabilir');                                          -- 18

-- ════════════════════════════════════════════════════════════════════
-- Kapılar (19-27). Önce bayraksız owner (yetkisiz), sonra padmin.
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;
set local request.jwt.claims to '{"sub":"aaaaaa91-0000-0000-0000-000000000001","role":"authenticated"}';
select throws_ok(
  $q$select * from admin_list_audit(jsonb_build_object('kapsam','tumu'))$q$,
  'P0001', 'yetkisiz', 'list_audit: bayraksiz owner yetkisiz (kosulsuz ILK kapi)');                  -- 19

set local request.jwt.claims to '{"sub":"eeeeee91-0000-0000-0000-000000000001","role":"authenticated"}';
select throws_ok(
  $q$select * from admin_list_audit(null::jsonb)$q$,
  'P0001', 'gecersiz_girdi', 'list_audit: p null gecersiz_girdi');                                   -- 20
select throws_ok(
  $q$select * from admin_list_audit('{}'::jsonb)$q$,
  'P0001', 'gecersiz_girdi', 'list_audit: kapsam anahtari YOK -> gecersiz_girdi');                   -- 21
select throws_ok(
  $q$select * from admin_list_audit(jsonb_build_object('kapsam','hepsi'))$q$,
  'P0001', 'gecersiz_girdi', 'list_audit: taninmayan kapsam gecersiz_girdi');                        -- 22
select throws_ok(
  $q$select * from admin_list_audit(jsonb_build_object('kapsam','okul'))$q$,
  'P0001', 'gecersiz_girdi', 'list_audit: kapsam=okul iken organization_id ZORUNLU');                -- 23
select throws_ok(
  $q$select * from admin_list_audit(jsonb_build_object('kapsam','okul','organization_id','uuid-degil'))$q$,
  'P0001', 'gecersiz_girdi', 'list_audit: organization_id cast hatasi gecersiz_girdi');              -- 24
select throws_ok(
  $q$select * from admin_list_audit(jsonb_build_object('kapsam','tumu','baslangic','2026-13-45'))$q$,
  'P0001', 'gecersiz_girdi', 'list_audit: baslangic cast hatasi gecersiz_girdi');                    -- 25
select throws_ok(
  $q$select * from admin_list_audit(jsonb_build_object('kapsam','tumu','imlec','abc'))$q$,
  'P0001', 'gecersiz_girdi', 'list_audit: imlec cast hatasi gecersiz_girdi');                        -- 26
select throws_ok(
  $q$select * from admin_list_audit(jsonb_build_object('kapsam','tumu','baslangic','2026-08-20','bitis','2026-08-10'))$q$,
  'P0001', 'gecersiz_girdi', 'list_audit: baslangic > bitis gecersiz_girdi');                        -- 27

-- ════════════════════════════════════════════════════════════════════
-- Görünürlük: izin listesi dalı ∪ korelasyon dalı (28-38).
-- ════════════════════════════════════════════════════════════════════
select is(
  (select count(*)::int from admin_list_audit(jsonb_build_object(
     'kapsam','okul','organization_id','91101010-1010-1010-1010-101010101011')) a
    where a.action = 'child.created'), 0,
  'SIZINTI NEGATIFI: korelasyonsuz child.created DONMEZ (K6 ilkesi)');                               -- 28
select ok(
  exists (select 1 from admin_list_audit(jsonb_build_object(
            'kapsam','okul','organization_id','91101010-1010-1010-1010-101010101011')) a
          where a.entity_id = '91505050-5050-5050-5050-505050505021'),
  'KORELASYON POZITIFI: S91 penceresi ICINDEKI child.updated DONER');                                -- 29
select is(
  (select a.destek_oturumu_id from admin_list_audit(jsonb_build_object(
     'kapsam','okul','organization_id','91101010-1010-1010-1010-101010101011')) a
    where a.entity_id = '91505050-5050-5050-5050-505050505021'),
  '91303030-3030-3030-3030-303030303001'::uuid,
  'KORELASYON: destek_oturumu_id S91 satirini gosterir (rozetin tarihi kaynagi)');                   -- 30
select is(
  (select count(*)::int from admin_list_audit(jsonb_build_object(
     'kapsam','okul','organization_id','91101010-1010-1010-1010-101010101011')) a
    where a.entity_id = '91505050-5050-5050-5050-505050505022'), 0,
  'KORELASYON NEGATIFI: AYNI aktorun pencere DISINDAKI satiri DONMEZ');                              -- 31
select ok(
  exists (select 1 from admin_list_audit(jsonb_build_object('kapsam','platform')) a
          where a.action = 'plan.catalog_updated'),
  'kapsam=platform: NULL-org satiri doner');                                                         -- 32
select is(
  (select count(*)::int from admin_list_audit(jsonb_build_object('kapsam','platform')) a
    where a.organization_id is not null), 0,
  'kapsam=platform: org-lu HICBIR satir donmez');                                                    -- 33
select ok(
  exists (select 1 from admin_list_audit(jsonb_build_object('kapsam','tumu')) a
          where a.action = 'plan.catalog_updated'),
  'kapsam=tumu: NULL-org satiri doner');                                                             -- 34
select ok(
  exists (select 1 from admin_list_audit(jsonb_build_object('kapsam','tumu')) a
          where a.organization_id = '91101010-1010-1010-1010-101010101011'),
  'kapsam=tumu: okul satiri da doner');                                                              -- 35
select is(
  (select count(*)::int from admin_list_audit(jsonb_build_object(
     'kapsam','okul','organization_id','91101010-1010-1010-1010-101010101011')) a
    where a.organization_id is distinct from '91101010-1010-1010-1010-101010101011'::uuid), 0,
  'kapsam=okul: yalniz hedef okulun satirlari doner (NULL-org dahil DISARIDA)');                     -- 36
select is(
  (select count(*)::int from admin_list_audit(jsonb_build_object(
     'kapsam','okul','organization_id','91101010-1010-1010-1010-101010101011',
     'islem','child.created'))), 0,
  'islem: izin listesi DISI deger BOS kume dondurur (hata DEGIL)');                                  -- 37
select is(
  (select count(*)::int from admin_list_audit(jsonb_build_object(
     'kapsam','okul','organization_id','91101010-1010-1010-1010-101010101011',
     'islem','subscription.plan_changed')) a
    where a.action = 'subscription.plan_changed'), 1,
  'islem: tek aksiyon suzgeci yalniz o aksiyonu birakir');                                           -- 38

-- ════════════════════════════════════════════════════════════════════
-- ip maskesi + türetilmiş kolonlar (39-45).
-- ════════════════════════════════════════════════════════════════════
select is(
  (select a.ip from admin_list_audit(jsonb_build_object(
     'kapsam','okul','organization_id','91101010-1010-1010-1010-101010101011')) a
    where a.action = 'support_ticket.opened'),
  null::inet,
  'ip MASKESI: okul kullanicisinin aktor oldugu izin-listesi satirinda ip NULL');                    -- 39
select is(
  (select a.ip from admin_list_audit(jsonb_build_object(
     'kapsam','okul','organization_id','91101010-1010-1010-1010-101010101011')) a
    where a.entity_id = '91505050-5050-5050-5050-505050505021'),
  '198.51.100.4'::inet,
  'ip: korelasyonlu satirda ip DOLU (platform operatoru izlenebilir)');                              -- 40
select is(
  (select a.ip from admin_list_audit(jsonb_build_object('kapsam','platform')) a
    where a.action = 'plan.catalog_updated'),
  '203.0.113.7'::inet,
  'ip: NULL-org platform satirinda ip DOLU');                                                        -- 41
select is(
  (select a.okul_ad from admin_list_audit(jsonb_build_object(
     'kapsam','okul','organization_id','91101010-1010-1010-1010-101010101011')) a
    where a.action = 'subscription.plan_changed'),
  'Okul A91',
  'okul_ad: organizations.name left join ile dolar');                                                -- 42
select is(
  (select a.okul_ad from admin_list_audit(jsonb_build_object('kapsam','platform')) a
    where a.action = 'plan.catalog_updated'),
  null::text,
  'okul_ad: NULL-org satirinda null (ekran "Platform" yazar)');                                      -- 43
select is(
  (select a.aktor_email from admin_list_audit(jsonb_build_object(
     'kapsam','okul','organization_id','91101010-1010-1010-1010-101010101011')) a
    where a.action = 'subscription.plan_changed'),
  'owner-a91@test.local',
  'aktor_email: auth.users left join + ::text cast');                                                -- 44
select is(
  (select a.ip from admin_list_audit(jsonb_build_object('kapsam','platform')) a
    where a.entity_id = '91606060-6060-6060-6060-606060606091'),
  null::inet,
  'ip MASKESI: org silinmis (org-NULL) okul-aktoru satirinda ip HALA NULL');                        -- 45

-- ════════════════════════════════════════════════════════════════════
-- Tarih süzgeci (46-47) — İstanbul günü sınırları.
-- ════════════════════════════════════════════════════════════════════
select is(
  (select count(*)::int from admin_list_audit(jsonb_build_object(
     'kapsam','okul','organization_id','91101010-1010-1010-1010-101010101011',
     'baslangic', (current_date - 5)::text)) a
    where a.action = 'org.suspended'), 0,
  'tarih: baslangic suzgeci 10 gun onceki satiri ELER');                                             -- 46
select is(
  (select count(*)::int from admin_list_audit(jsonb_build_object(
     'kapsam','okul','organization_id','91101010-1010-1010-1010-101010101011',
     'bitis', (current_date - 5)::text))), 1,
  'tarih: bitis suzgeci YALNIZ 10 gun onceki satiri birakir');                                       -- 47

-- ════════════════════════════════════════════════════════════════════
-- İmleç sayfalama (48-52) — B91'in 60 izin-listesi satırı.
-- ════════════════════════════════════════════════════════════════════
select is(
  (select count(*)::int from admin_list_audit(jsonb_build_object(
     'kapsam','okul','organization_id','91101010-1010-1010-1010-101010101012'))), 50,
  'imlec: ilk sayfa TAM 50 satir (dis limit 50)');                                                   -- 48
select ok(
  (select bool_and(a.daha_var) from admin_list_audit(jsonb_build_object(
     'kapsam','okul','organization_id','91101010-1010-1010-1010-101010101012')) a),
  'imlec: 60 satirlik kumede daha_var TRUE (limit 51 sondasi)');                                     -- 49
select is(
  (select count(*)::int from admin_list_audit(jsonb_build_object(
     'kapsam','okul','organization_id','91101010-1010-1010-1010-101010101012',
     'imlec', (select min(a1.id) from admin_list_audit(jsonb_build_object(
                 'kapsam','okul','organization_id','91101010-1010-1010-1010-101010101012')) a1)))), 10,
  'imlec: ikinci sayfa kalan 10 satiri dondurur');                                                   -- 50
select is(
  (select bool_or(a2.daha_var) from admin_list_audit(jsonb_build_object(
     'kapsam','okul','organization_id','91101010-1010-1010-1010-101010101012',
     'imlec', (select min(a1.id) from admin_list_audit(jsonb_build_object(
                 'kapsam','okul','organization_id','91101010-1010-1010-1010-101010101012')) a1))) a2),
  false,
  'imlec: son sayfada daha_var FALSE');                                                              -- 51
select ok(
  (select bool_and(t.id < t.onceki) from (
     select t.id, lag(t.id) over (order by t.sira) as onceki
       from admin_list_audit(jsonb_build_object(
              'kapsam','okul','organization_id','91101010-1010-1010-1010-101010101012'))
            with ordinality as t(id, created_at, organization_id, okul_ad, action,
                                 entity_type, entity_id, aktor_email, destek_oturumu_id,
                                 ip, daha_var, sira)) t
    where t.onceki is not null),
  'siralama: satirlar id AZALAN sirada doner (imlec kesin ve tekrarsiz)');                           -- 52
reset role;
select set_config('request.jwt.claims','',true);

select * from finish();
rollback;
```

`plan(N) = 52`

- [ ] **Step 6: 87_g35_platform_panel.sql'in 6 assert'ini dönüştür**

`supabase/tests/database/87_g35_platform_panel.sql` — DÖRT nokta değişir; assert SAYISI
DEĞİŞMEZ, `select plan(45);` satırına DOKUNULMAZ.

(a) satır 54 — eski:

```sql
select has_function('public','admin_list_org_audit', array['uuid','int4'], 'admin_list_org_audit var');
```

yeni:

```sql
select hasnt_function('public','admin_list_org_audit', array['uuid','int4'], 'admin_list_org_audit DROP edildi (G39 Task 1 -- yerini admin_list_audit aldi)');
```

(b) satır 56 (yorum) + satır 62 — eski:

```sql
-- yetkisiz — bayraksız owner her 4 RPC'de + admin_update_plan (5-9)
```

yeni:

```sql
-- yetkisiz — bayraksız owner her 4 okuma RPC'sinde + admin_update_plan (5-9).
-- G39 Task 1: dördüncü sıradaki admin_list_org_audit DROP edildi; aynı iddia
-- yerine geçen admin_list_audit(p jsonb) üzerinden kurulur (assert SAYISI aynı).
```

eski:

```sql
select throws_ok($q$select * from admin_list_org_audit('87101010-1010-1010-1010-101010101011', 50)$q$, 'P0001', 'yetkisiz', 'audit: bayraksiz yetkisiz');
```

yeni:

```sql
select throws_ok($q$select * from admin_list_audit(jsonb_build_object('kapsam','okul','organization_id','87101010-1010-1010-1010-101010101011'))$q$, 'P0001', 'yetkisiz', 'list_audit: bayraksiz yetkisiz');
```

(c) satır 99-107 — eski:

```sql
-- list_org_audit davranışı (24-25): kapalı katalog — child.created SIZMAZ
select is(
  (select count(*)::int from admin_list_org_audit('87101010-1010-1010-1010-101010101012', 50)
   where action = 'child.created'), 0,
  'audit: kiraci-ici olay (child.created) donmez');
select ok(
  exists (select 1 from admin_list_org_audit('87101010-1010-1010-1010-101010101012', 50)
          where action = 'subscription.plan_changed'),
  'audit: platform aksiyonu doner');
```

yeni:

```sql
-- list_audit davranışı (24-25): kapalı izin listesi — child.created SIZMAZ.
-- G39 Task 1: admin_list_org_audit DROP edildi, AYNI iki iddia yeni
-- admin_list_audit(p jsonb) üzerinden kapsam='okul' ile kurulur. Bu dosyanın
-- fikstüründe HİÇ support_sessions satırı YOKTUR → korelasyon dalı boş küme
-- döndürür, child.created hiçbir daldan gelmez.
select is(
  (select count(*)::int from admin_list_audit(jsonb_build_object(
     'kapsam','okul','organization_id','87101010-1010-1010-1010-101010101012'))
   where action = 'child.created'), 0,
  'audit: kiraci-ici olay (child.created) donmez');
select ok(
  exists (select 1 from admin_list_audit(jsonb_build_object(
            'kapsam','okul','organization_id','87101010-1010-1010-1010-101010101012'))
          where action = 'subscription.plan_changed'),
  'audit: platform aksiyonu doner');
```

(d) satır 177-182 — eski:

```sql
select ok(
  (select prosecdef from pg_proc where proname = 'admin_list_org_audit' and pronamespace = 'public'::regnamespace and pronargs = 2),
  'admin_list_org_audit: SECURITY DEFINER (prosecdef=true)');
select ok(
  (select proconfig::text like '%search_path=public%' from pg_proc where proname = 'admin_list_org_audit' and pronamespace = 'public'::regnamespace and pronargs = 2),
  'admin_list_org_audit: proconfig search_path=public iceriyor');
```

yeni:

```sql
select ok(
  (select prosecdef from pg_proc where proname = 'admin_list_audit' and pronamespace = 'public'::regnamespace and pronargs = 1),
  'admin_list_audit: SECURITY DEFINER (prosecdef=true)');
select ok(
  (select proconfig::text like '%search_path=public%' from pg_proc where proname = 'admin_list_audit' and pronamespace = 'public'::regnamespace and pronargs = 1),
  'admin_list_audit: proconfig search_path=public iceriyor');
```

`plan(45) = 45` (DEĞİŞMEDİ — 6 assert'in tamamı 1:1 dönüştürüldü).

- [ ] **Step 7: pgTAP'ı koş, RED olduğunu gör**

Run (repo kökü): `npx supabase db reset; npx supabase test db`
Expected: `91_g39_denetim_kullanim.sql` FAIL — `function admin_audit_actions() does not exist`;
`87_g35_platform_panel.sql` FAIL — `function admin_list_audit(jsonb) does not exist` ve
`hasnt_function` iddiası (fonksiyon hâlâ duruyor) kırmızı.

- [ ] **Step 8: Migration'ı yaz**

`supabase/migrations/20260828230000_g39_denetim_rpc.sql` (yeni dosya):

```sql
-- G39 Task 1 (docs/plans/39-denetim-kullanim.md) — platform-geneli denetim
-- görüntüleyicisinin veri katmanı. Spec:
-- docs/superpowers/specs/2026-08-26-platform-admin-panel-ap4-design.md §7.1.
--
-- İŞ LİSTESİ:
--   1. admin_audit_actions() — 19 anahtarlık KAPALI İZİN LİSTESİ (text[],
--      language sql IMMUTABLE). Tek doğru kaynak; TS aynası
--      packages/shared/src/audit-actions.ts `PLATFORM_AUDIT_ACTIONS`, kayma
--      bekçisi apps/web/tests/shared/platform-audit-actions.test.ts.
--   2. admin_list_audit(p jsonb) — DEFINER okuma RPC'si; get_audit_entries
--      (20260822120000_g26_erisim_log_ekran.sql) kalıbı.
--   3. İki indeks (izin listesi dalı + korelasyon dalı).
--   4. admin_list_org_audit DROP (emsal: 20260828140000_g36_upgrade_emeklilik.sql:1-10).
--
-- NEDEN admin_audit_actions()'ta `set search_path` YOK: SET yan tümcesi taşıyan
-- bir SQL fonksiyonu planlayıcı tarafından INLINE EDİLEMEZ. Inline edilmezse
-- `al.action = any(public.admin_audit_actions())` opak bir çağrı olarak kalır ve
-- audit_log_action_id_idx KULLANILAMAZ. Fonksiyon hiçbir tabloya/operatöre
-- dokunmaz (yalnız bir dizi literali döndürür), bu yüzden search_path saldırı
-- yüzeyi YOKTUR. DEFINER de DEĞİLDİR.
--
-- GERİ ALMA:
--   drop function if exists public.admin_list_audit(jsonb);
--   drop function if exists public.admin_audit_actions();
--   drop index if exists public.audit_log_action_id_idx;
--   drop index if exists public.support_sessions_admin_org_baslangic_idx;
--   -- admin_list_org_audit'i geri getirmek için
--   -- 20260828170000_g37_destek_admin_rpc.sql:395-441 bloğunu (create or replace
--   -- function + revoke/grant) AYNEN çalıştır.
--
-- NE YAPMADIĞI (bağlayıcı sınır — bu görevin KAPSAMI DIŞI):
--   * audit_log'a hiçbir yazma/silme YOK (yalnız SELECT).
--   * `audit_log_select` policy'si ve istemci rollerinin DB-seviyesi hakları
--     DEĞİŞTİRİLMEZ; daraltılan yalnız BU EKRANIN RPC kapısıdır.
--   * `audit_log (organization_id, id desc)` indeksi EKLENMEZ (§7.1): org-filtreli
--     dal mevcut (organization_id, created_at desc) bileşiğinden satır alır
--     (created_at ↔ id monotonluğu); ölçülmeden en sık yazılan tabloya üçüncü
--     indeks konmaz (§10 borç).
--   * `diff` ve `aktor_ad` DÖNDÜRÜLMEZ (§7.1 veri minimizasyonu — korelasyon
--     dalının child.*/health.* diff'leri ağ yanıtına bile inmez).
--   * `bulunamadi` kapısı YOKTUR (admin_list_org_audit'te vardı): var olmayan
--     org id'si için BOŞ liste döner. Gerekçe: liste RPC'si varlık sızdırmaz;
--     ekran org'u zaten admin_get_organization'dan çözer (§7.1 hata listesi).

-- ════════════════════════════════════════════════════════════════════
-- 1. admin_audit_actions() — kapalı izin listesi.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.admin_audit_actions()
returns text[]
language sql
immutable
as $$
  select array[
    'subscription.extended',
    'subscription.plan_changed',
    'subscription.upgrade_requested',
    'org.suspended',
    'org.reactivated',
    'feature.override_changed',
    'subscription_request.created',
    'subscription_request.resolved',
    'support_ticket.opened',
    'support_ticket.replied',
    'support_ticket.closed',
    'support_ticket.priority_changed',
    'support_ticket.attachment_uploaded',
    'support.session_started',
    'support.session_ended',
    'support.write_approved',
    'support.write_rejected',
    'plan.catalog_updated',
    'member.2fa_recovery_used'
  ]::text[];
$$;

revoke execute on function public.admin_audit_actions() from public;
revoke execute on function public.admin_audit_actions() from anon;
grant  execute on function public.admin_audit_actions() to authenticated;

-- ════════════════════════════════════════════════════════════════════
-- 2. İndeksler — RPC'den ÖNCE yaratılır (fonksiyon ilk çağrıldığında plan
--    zaten indeksleri görsün).
-- ════════════════════════════════════════════════════════════════════

-- İzin listesi dalı: action eşitliği + id desc imleci. Org filtresi bu dalda
-- OPSİYONELDİR (kapsam='tumu'/'platform'), bu yüzden indeks action-öncüdür.
create index audit_log_action_id_idx on public.audit_log (action, id desc);

-- Korelasyon dalı: (admin_id, organization_id) eşitliği + started_at aralığı.
-- Mevcut support_sessions_admin_baslangic_idx (admin_id, started_at desc) TAM bir
-- indekstir ama organization_id TAŞIMAZ — korelasyon join'i her iki kolonda da
-- eşitlik arar; org sütunu indekse girmezse admin başına TÜM oturumlar taranır.
-- support_sessions_aktif_org_uidx ise PARTIAL'dır (where ended_at is null) ve
-- korelasyon BİTMİŞ oturumları da kapsamak zorunda olduğu için kullanılamaz.
create index support_sessions_admin_org_baslangic_idx
  on public.support_sessions (admin_id, organization_id, started_at);

-- ════════════════════════════════════════════════════════════════════
-- 3. admin_list_audit(p jsonb) — DEFINER. Kapı sırası: 1) platform bayrağı
--    (koşulsuz İLK satır) 2) p null 3) kapsam 4) organization_id cast +
--    kapsam/org tutarlılığı 5) islem/tarih/imleç cast + baslangic>bitis.
--    ÜÇ KAPI YOK (platform paneli okul aboneliğine bakmaz).
-- ════════════════════════════════════════════════════════════════════

create or replace function public.admin_list_audit(p jsonb)
returns table (
  id bigint,
  created_at timestamptz,
  organization_id uuid,
  okul_ad text,
  action text,
  entity_type text,
  entity_id uuid,
  aktor_email text,
  destek_oturumu_id uuid,
  ip inet,
  daha_var boolean
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_kapsam text;
  v_org uuid;
  v_islem text;
  v_baslangic date;
  v_bitis date;
  v_imlec bigint;
  v_bas_ts timestamptz;
  v_bit_ts timestamptz;
begin
  -- KAPI 1: platform bayrağı — koşulsuz ilk satır (literal AYNEN).
  -- NOT: buradaki `p` TABLO ALIAS'ıdır, fonksiyonun `p jsonb` parametresi
  -- DEĞİL. plpgsql iki parçalı `p.is_platform_admin` adını yalnız `p` bir
  -- RECORD/ROW değişkeniyse kendi değişkenine bağlar; `p` skaler jsonb
  -- olduğundan ad SQL'e olduğu gibi geçer ve FROM alias'ına çözülür.
  if coalesce((select p.is_platform_admin from profiles p where p.id = auth.uid()), false) <> true then
    raise exception 'yetkisiz';
  end if;

  -- KAPI 2: p null.
  if p is null then raise exception 'gecersiz_girdi'; end if;

  -- KAPI 3: kapsam — kapalı üçlü, sessiz varsayılan YOK.
  v_kapsam := p->>'kapsam';
  if v_kapsam is null or v_kapsam not in ('tumu','platform','okul') then
    raise exception 'gecersiz_girdi';
  end if;

  -- KAPI 4: organization_id — cast-sarma dörtlüsü (20260822120000:66-83 AYNEN).
  begin
    v_org := nullif(p->>'organization_id','')::uuid;
  exception when invalid_text_representation or invalid_datetime_format
    or datetime_field_overflow or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;

  -- 'okul' kapsamında org ZORUNLU; 'tumu'/'platform' kapsamlarında verilen org
  -- YOK SAYILIR (iki kapsamın anlamı org'dan bağımsızdır — sessizce daraltmak
  -- ekranla sözleşmeyi bozardı).
  if v_kapsam = 'okul' and v_org is null then
    raise exception 'gecersiz_girdi';
  end if;
  if v_kapsam <> 'okul' then
    v_org := null;
  end if;

  -- KAPI 5: islem + tarihler + imleç — AYNI cast-sarma dörtlüsü (hepsi OPSİYONEL).
  v_islem := nullif(p->>'islem','');
  begin
    v_baslangic := nullif(p->>'baslangic','')::date;
    v_bitis     := nullif(p->>'bitis','')::date;
    v_imlec     := nullif(p->>'imlec','')::bigint;
  exception when invalid_text_representation or invalid_datetime_format
    or datetime_field_overflow or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;
  if v_baslangic is not null and v_bitis is not null and v_baslangic > v_bitis then
    raise exception 'gecersiz_girdi';
  end if;

  -- `islem` için SQL'de kapalı-liste AYNASI YAZILMAZ: değer yalnız parametreli
  -- eşitlik süzgecidir, izin listesi DIŞI bir değer boş küme döndürür (bilgi
  -- sızdırmaz). İzin listesinin kendisi admin_audit_actions()'tadır.

  -- Tarih sınırları — İstanbul günü (20260822120000:100-107 kalıbı).
  v_bas_ts := case when v_baslangic is null then null
                   else (v_baslangic::timestamp) at time zone 'Europe/Istanbul' end;
  -- bitis GÜNÜN TAMAMINI kapsar → ertesi günün başlangıcından KÜÇÜK.
  v_bit_ts := case when v_bitis is null then null
                   else ((v_bitis + 1)::timestamp) at time zone 'Europe/Istanbul' end;

  return query
  with kapsam_idler as (
    -- (a) KAPALI İZİN LİSTESİ DALI — audit_log_action_id_idx.
    select al.id
      from audit_log al
     where al.action = any(public.admin_audit_actions())
       and (v_kapsam <> 'platform' or al.organization_id is null)
       and (v_org is null or al.organization_id = v_org)
       and (v_islem is null or al.action = v_islem)
       and (v_bas_ts is null or al.created_at >= v_bas_ts)
       and (v_bit_ts is null or al.created_at <  v_bit_ts)
       and (v_imlec is null or al.id < v_imlec)
    union
    -- (b) DESTEK OTURUMU KORELASYON DALI — platform operatörünün oturum
    --     penceresinde o okulda yaptığı HER eylem (okulun operasyonel
    --     anahtarları dahil) görünür. K6 korunur: okulun KENDİ kullanıcılarının
    --     eylemleri bu dala GİRMEZ (join admin_id üzerinden kurulur).
    --     `OR` DEĞİL `UNION`: korelasyonlu `exists … or …` biçimi semi-join'e
    --     çevrilemez ve HER İKİ indeksi de kullanılamaz kılardı.
    select al2.id
      from audit_log al2
      join support_sessions ss
        on ss.admin_id = al2.actor_id
       and ss.organization_id = al2.organization_id
     where al2.created_at between ss.started_at and coalesce(ss.ended_at, ss.expires_at)
       and (v_kapsam <> 'platform' or al2.organization_id is null)
       and (v_org is null or al2.organization_id = v_org)
       and (v_islem is null or al2.action = v_islem)
       and (v_bas_ts is null or al2.created_at >= v_bas_ts)
       and (v_bit_ts is null or al2.created_at <  v_bit_ts)
       and (v_imlec is null or al2.id < v_imlec)
  ),
  sayfa as (
    select al3.id, al3.created_at, al3.organization_id, al3.action,
           al3.entity_type, al3.entity_id, al3.actor_id, al3.ip
      from audit_log al3
     where al3.id in (select k.id from kapsam_idler k)
     order by al3.id desc
     limit 51                       -- 50 sayfa + 1 "daha var mı" sondası
  )
  -- `left join` — `join` DEĞİL: NULL-org (platform) satırları, silinmiş okullar
  -- ve profili olmayan aktörler inner join ile SESSİZCE YUTULURDU (kanıt kaybı).
  -- `COUNT(*)` toplamı YOK: (select count(*) from sayfa) en fazla 51 satır sayar.
  select s.id,
         s.created_at,
         s.organization_id,
         o.name,
         s.action,
         s.entity_type,
         s.entity_id,
         u.email::text,                       -- auth.users.email varchar → text ZORUNLU
         ds.oturum_id,
         -- ip YALNIZ korelasyonlu satırlarda ya da AKTÖRÜ PLATFORM OPERATÖRÜ
         -- olan satırlarda açılır. `organization_id is null` ÖLÇÜT DEĞİLDİR:
         -- audit_log.organization_id FK'si `on delete set null`, okul silinince
         -- o okulun personelinin yazdığı izin-listesi satırları org-NULL'a düşer
         -- ve eski ölçütle IP'leri platforma AÇILIRDI (§7.1 ihlali).
         case when ds.oturum_id is not null
                or exists (select 1 from profiles pr
                            where pr.id = s.actor_id and pr.is_platform_admin)
              then s.ip else null::inet end,
         (select count(*) from sayfa) > 50
    from sayfa s
    left join organizations o on o.id = s.organization_id
    left join auth.users u on u.id = s.actor_id
    -- Satır birden çok oturum penceresine düşerse EN YENİ oturum kazanır
    -- (lateral + limit 1 → satır çoğaltma YOK).
    left join lateral (
      select ss2.id as oturum_id
        from support_sessions ss2
       where ss2.admin_id = s.actor_id
         and ss2.organization_id = s.organization_id
         and s.created_at between ss2.started_at and coalesce(ss2.ended_at, ss2.expires_at)
       order by ss2.started_at desc
       limit 1
    ) ds on true
   order by s.id desc
   limit 50;
end;
$$;

revoke execute on function public.admin_list_audit(jsonb) from public;
revoke execute on function public.admin_list_audit(jsonb) from anon;
grant  execute on function public.admin_list_audit(jsonb) to authenticated;

-- ════════════════════════════════════════════════════════════════════
-- 4. admin_list_org_audit EMEKLİLİĞİ — tek tüketicisi okul detayının
--    "İşlem geçmişi" sekmesiydi; onun yerini admin_list_audit(p jsonb)
--    kapsam='okul' dalı aldı. 13 anahtarlık gömülü liste artık
--    admin_audit_actions()'ın 19 anahtarında. Tarihî audit satırları
--    ETKİLENMEZ (bu bir okuma yolu emekliliğidir).
--    Emsal: 20260828140000_g36_upgrade_emeklilik.sql:1-10.
-- ════════════════════════════════════════════════════════════════════

drop function if exists public.admin_list_org_audit(uuid, integer);
```

- [ ] **Step 9: pgTAP'ı koş, GREEN**

Run (repo kökü): `npx supabase db reset; npx supabase test db`
Expected: `91_g39_denetim_kullanim.sql` 52/52 PASS · `87_g35_platform_panel.sql` 45/45 PASS ·
diğer tüm dosyalar yeşil. Toplam pgTAP dosya sayısı 88 → **89** (ölçüm:
`ls supabase/tests/database/*.sql | wc -l`; bugün 88, G39 tek yeni dosya ekler).
`89_g37_destek.sql` 98/98 PASS (DROP'tan etkilenmez).

- [ ] **Step 10: EF `list_audit` action'ını sil (eski → yeni)**

DROP ile AYNI commit: bu blok Step 8'de emekli edilen `admin_list_org_audit`'i çağırıyordu,
tek tüketicisi de emekliye ayrılan okuma yoluydu.

`supabase/functions/platform-admin/index.ts` satır 299-320, **eski:**

```ts
    if (action === 'list_audit') {
      const { organizationId, limit } = body;
      if (
        typeof organizationId !== 'string' ||
        (limit !== undefined && limit !== null && typeof limit !== 'number')
      ) {
        return json(400, { error: 'gecersiz_girdi' });
      }
      const { data, error } = await userClient.rpc('admin_list_org_audit', {
        p_organization_id: organizationId,
        p_limit: limit ?? 50,
      });
      if (error) return errorResponse(error);
      const rows = (data as Array<Record<string, unknown>>).map((r) => ({
        id: r.id,
        action: r.action,
        createdAt: r.created_at,
        diff: r.diff,
        actorEmail: r.actor_email,
      }));
      return json(200, { data: rows });
    }
```

**yeni:** (blok tamamen kaldırılır — `list_staff` bloğunun kapanışı ile `update_plan`
bloğunun açılışı arasında TEK boş satır kalır; başka hiçbir action'a DOKUNULMAZ)

Aynı dosyanın başlık yorumunda, G37 satırından (satır 26) SONRA ekle:

```ts
//
// G39 (denetim görüntüleyici, Task 1) — `list_audit` action'ı SİLİNDİ (18 → 17):
// kaynağı `admin_list_org_audit` AYNI commit'te emekli edildi, yerine gelen
// `admin_list_audit` panelden DOĞRUDAN `supabase.rpc` ile çağrılır (spec §7.1
// K10) — bu EF'e yeni bir action EKLENMEZ.
```

Aynı dosyada satır 19-20'deki G35 sayımı da düzeltilir — eski:
`// G35 AP1 — 5 yeni okuma/yazma action'ı (dashboard_stats/get_org/list_staff/`
`// list_audit/update_plan), çift-katman bayrak kontrolü değişmedi.`
yeni:
`// G35 AP1 — 5 yeni okuma/yazma action'ı (dashboard_stats/get_org/list_staff/`
`// list_audit/update_plan; list_audit G39'da SİLİNDİ — aşağıdaki nota bak),`
`// çift-katman bayrak kontrolü değişmedi.`

- [ ] **Step 11: Hedefli testler**

Run (apps/web içinde):
`npm run test -- --run tests/shared/platform-audit-actions.test.ts tests/shared/audit-actions.test.ts tests/ef-cors-guard.test.ts tests/functions`
Expected: tamamı PASS. Yeni bekçi 4/4. `ef-cors-guard` **21** EF sayımı DEĞİŞMEZ (action
silindi, dosya silinmedi). `destek-kesme-bekci` toplam **34** iddiası DEĞİŞMEZ (silinen blokta
`destekKesmeKodu(` / `'destek_oturumu_yasak'` YOK).
(`audit-actions.test.ts` tarayıcısı YALNIZ `insert into audit_log (...) values (...)` kalıbını
tanır; yeni migration'da böyle bir ifade YOKTUR — `array[...]` literali tarayıcının kapsamına
girmez, o testin sonucunu değiştirmez.)

- [ ] **Step 12: Görev sonu doğrulama kapısı — DÖRDÜ DE YEŞİL**

Sıra bağlayıcıdır; herhangi biri kırmızıysa görev BİTMEMİŞTİR.

1. Run (apps/web içinde): `npm run test -- --run`
   Expected: TAM paket yeşil. Bu görev hiçbir TS sembolünü SİLMEZ (`fetchOrgAudit`,
   `platformAdminKeys.audit`, `islemGecmisi.aksiyonEtiketi` hepsi YERİNDE) → mevcut
   `tests/routes/admin-org-detail.test.tsx` dahil hiçbir dosya etkilenmez.
2. Run (apps/web içinde): `npm run lint`
   Expected: 0 hata (yeni test dosyası + `packages/shared` genişlemesi dahil).
3. Run (apps/web içinde): `npm run build`
   Expected: `tsc --noEmit` + `vite build` başarılı.
4. Run (repo kökü): `npx supabase db reset; npx supabase test db`
   Expected: `91_g39_denetim_kullanim.sql` 52/52 · `87_g35_platform_panel.sql` 45/45 ·
   `89_g37_destek.sql` 98/98 · 89 dosyanın tamamı yeşil.

- [ ] **Step 13: Commit**

```bash
git add packages/shared/src/audit-actions.ts apps/web/tests/shared/platform-audit-actions.test.ts supabase/migrations/20260828230000_g39_denetim_rpc.sql supabase/tests/database/91_g39_denetim_kullanim.sql supabase/tests/database/87_g35_platform_panel.sql supabase/functions/platform-admin/index.ts
git commit -m "feat(denetim): admin_audit_actions ve admin_list_audit RPC'si, izin listesi aynasi (G39 Task 1)

admin_list_org_audit DROP edildi; tek tuketicisi olan platform-admin EF'inin
list_audit action'i AYNI commit'te kaldirildi (18 -> 17). TS aynasi
PLATFORM_AUDIT_ACTIONS + kayma bekcisi eklendi; 87_g35 pgTAP'inin 6 assert'i
yeni RPC'ye 1:1 donusturuldu (plan 45 sabit).

Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>"
```

---

### Task 2: `admin_get_org_usage` + pgTAP bölüm B

**Files:**
- Create: `supabase/migrations/20260828240000_g39_kullanim_rpc.sql`
- Modify: `supabase/tests/database/91_g39_denetim_kullanim.sql` (fikstüre BÖLÜM B bloğu eklenir;
  `select plan(52);` → `select plan(80);`; BÖLÜM B assert'leri `finish()`'ten ÖNCE eklenir)

**Interfaces:**
- Consumes: Task 1'in 91 fikstürü (org A91/B91, owner-a91/teacher-a91/parent-a91, owner-b91,
  padmin-91, adlandırılmış `audit_log` satırları) — DEĞİŞTİRİLMEZ, yalnız ÜZERİNE eklenir.
  Mevcut şemalar: `plans (code, max_children)`, `subscriptions (organization_id, plan_code,
  status, current_period_end)`, `organization_members (role, status)`, `children (status,
  deleted_at)`, `attendance (date)`, `daily_reports (date)`, `announcements (published_at)`,
  `invoices (created_at)`, `support_tickets (created_at)`, `auth.users (last_sign_in_at)`.
- Produces: `public.admin_get_org_usage(p_org uuid) returns jsonb` — DEFINER,
  `set search_path = public`; dönüş anahtarları (Global Constraints AYNEN):
  `{son_giris, son_islem, aktif_personel, aktif_veli, cocuk, plan_var, cocuk_limit,
  son_30g:{yoklama_gunu, gunluk_rapor, duyuru, fatura, destek_talebi}}`.
- **Bu görevde eklenen arayüzler (iskelette yoktu):**
  - `plan_var` = güncel abonelik durumu `'trialing'` VEYA `'active'` (spec §7.3 birebir;
    `'past_due'` KAPSAM DIŞI — `cocuk_limit` de o durumda anlamsızdır).
  - Yeni fikstür org **C91** `91101010-1010-1010-1010-101010101013` (`enterprise` aboneliği;
    `plans.max_children` null → `cocuk_limit` null dalının TEK kanıtı; A91 `trial` olduğu için
    o daldan gelemez). C91'in ÜYESİ ve audit satırı YOKTUR — `son_islem` null dalını da o verir.
  - `auth.users.last_sign_in_at` fikstür güncellemesi (owner-b91) — `son_giris` DOLU dalı.

- [ ] **Step 1: pgTAP 91 fikstürüne BÖLÜM B bloğunu ekle**

`supabase/tests/database/91_g39_denetim_kullanim.sql` — adlandırılmış `audit_log` fikstürünün
SONUNDAN (yani `'org.suspended','organization',… now() - interval '10 days');` satırından)
SONRA, `-- BÖLÜM A — yapı, katalog, indeks, ACL (1-18).` yorumundan ÖNCE ekle:

```sql
-- ════════════════════════════════════════════════════════════════════
-- G39 Task 2 fikstürü — admin_get_org_usage. Org C91 (enterprise abonelik →
-- max_children null = SINIRSIZ dalı; üye YOK, audit satırı YOK → son_islem
-- null dalı). A91 trial (max_children 30), B91 aboneliksiz (plan_var false).
-- ⚠ Lokasyon YAZILMAZ: org_default_location trigger'ı C91'e de tek 'Merkez'
--   açar; classes/children/attendance/daily_reports/invoices yazmaları
--   set_location_id_default()'ın "org'un TEK aktif lokasyonu" dalıyla dolar.
-- ════════════════════════════════════════════════════════════════════
insert into organizations (id, name, slug) values
  ('91101010-1010-1010-1010-101010101013','Okul C91','okul-c91-test');

-- subscriptions üzerindeki partial unique (organization_id) where status in
-- ('trialing','active','past_due') org başına TEK canlı satır bırakır.
insert into subscriptions (organization_id, plan_code, status, current_period_end) values
  ('91101010-1010-1010-1010-101010101011','trial','trialing', now() + interval '14 days'),
  ('91101010-1010-1010-1010-101010101013','enterprise','active', now() + interval '90 days');

-- son_giris DOLU dalı: yalnız owner-b91 giriş yapmış sayılır. A91'in üç
-- kullanıcısının last_sign_in_at'i NULL kalır (son_giris null dalı).
update auth.users set last_sign_in_at = now() - interval '2 days'
 where id = 'dddddd91-0000-0000-0000-000000000001';

insert into classes (id, organization_id, name, academic_year) values
  ('91404040-4040-4040-4040-404040404011','91101010-1010-1010-1010-101010101011',
   'Papatya A91','2026-2027');

-- cocuk = 2: iki AKTİF çocuk sayılır, soft-delete edilen ÜÇÜNCÜ sayılmaz.
insert into children (id, organization_id, class_id, first_name, last_name, birth_date, status, deleted_at) values
  ('91505050-5050-5050-5050-505050505011','91101010-1010-1010-1010-101010101011',
   '91404040-4040-4040-4040-404040404011','Ada','A91','2022-05-05','active', null),
  ('91505050-5050-5050-5050-505050505012','91101010-1010-1010-1010-101010101011',
   '91404040-4040-4040-4040-404040404011','Efe','A91','2022-06-06','active', null),
  ('91505050-5050-5050-5050-505050505013','91101010-1010-1010-1010-101010101011',
   '91404040-4040-4040-4040-404040404011','Silinmis','A91','2022-07-07','active', now());

-- yoklama_gunu = 2 (DISTINCT gün): bugün 2 çocuk + dün 1 çocuk = 2 ayrı gün.
-- 60 gün önceki satır 30 günlük pencerenin DIŞINDA.
insert into attendance (organization_id, child_id, class_id, date, status, recorded_by) values
  ('91101010-1010-1010-1010-101010101011','91505050-5050-5050-5050-505050505011',
   '91404040-4040-4040-4040-404040404011', current_date, 'present','aaaaaa91-0000-0000-0000-000000000001'),
  ('91101010-1010-1010-1010-101010101011','91505050-5050-5050-5050-505050505012',
   '91404040-4040-4040-4040-404040404011', current_date, 'present','aaaaaa91-0000-0000-0000-000000000001'),
  ('91101010-1010-1010-1010-101010101011','91505050-5050-5050-5050-505050505011',
   '91404040-4040-4040-4040-404040404011', current_date - 1, 'late','aaaaaa91-0000-0000-0000-000000000001'),
  ('91101010-1010-1010-1010-101010101011','91505050-5050-5050-5050-505050505011',
   '91404040-4040-4040-4040-404040404011', current_date - 60, 'present','aaaaaa91-0000-0000-0000-000000000001');

-- gunluk_rapor = 2 (SATIR sayısı; 60 gün öncesi pencere dışı).
insert into daily_reports (organization_id, child_id, date, mood, created_by) values
  ('91101010-1010-1010-1010-101010101011','91505050-5050-5050-5050-505050505011',
   current_date, 'happy','aaaaaa91-0000-0000-0000-000000000001'),
  ('91101010-1010-1010-1010-101010101011','91505050-5050-5050-5050-505050505012',
   current_date, 'normal','aaaaaa91-0000-0000-0000-000000000001'),
  ('91101010-1010-1010-1010-101010101011','91505050-5050-5050-5050-505050505011',
   current_date - 60, 'happy','aaaaaa91-0000-0000-0000-000000000001');

-- duyuru = 2: yayımlanmış 2 satır. TASLAK (published_at null) ve 60 gün
-- öncesi SAYILMAZ.
insert into announcements (organization_id, title, body, created_by, published_at) values
  ('91101010-1010-1010-1010-101010101011','A91 duyuru 1','govde','aaaaaa91-0000-0000-0000-000000000001', now() - interval '2 days'),
  ('91101010-1010-1010-1010-101010101011','A91 duyuru 2','govde','aaaaaa91-0000-0000-0000-000000000001', now() - interval '5 days'),
  ('91101010-1010-1010-1010-101010101011','A91 taslak','govde','aaaaaa91-0000-0000-0000-000000000001', null),
  ('91101010-1010-1010-1010-101010101011','A91 eski duyuru','govde','aaaaaa91-0000-0000-0000-000000000001', now() - interval '60 days');

-- fatura = 2: created_at penceresi (due_date DEĞİL — spec §7.3).
insert into invoices (organization_id, child_id, due_date, amount, created_at) values
  ('91101010-1010-1010-1010-101010101011','91505050-5050-5050-5050-505050505011',
   current_date + 10, 1000.00, now() - interval '3 days'),
  ('91101010-1010-1010-1010-101010101011','91505050-5050-5050-5050-505050505012',
   current_date + 10, 1000.00, now() - interval '4 days'),
  ('91101010-1010-1010-1010-101010101011','91505050-5050-5050-5050-505050505011',
   current_date - 50, 900.00, now() - interval '60 days');

-- destek_talebi = 1 (60 gün öncesi pencere dışı).
insert into support_tickets (id, organization_id, opened_by, category, priority, title, created_at) values
  ('91606060-6060-6060-6060-606060606011','91101010-1010-1010-1010-101010101011',
   'aaaaaa91-0000-0000-0000-000000000001','problem','normal','A91 guncel talep', now() - interval '1 day'),
  ('91606060-6060-6060-6060-606060606012','91101010-1010-1010-1010-101010101011',
   'aaaaaa91-0000-0000-0000-000000000001','question','low','A91 eski talep', now() - interval '60 days');
```

- [ ] **Step 2: `plan(52)` → `plan(80)` ve BÖLÜM B assert'lerini ekle (RED)**

Aynı dosyada `select plan(52);` satırını `select plan(80);` yap. Sonra dosyanın sonundaki

```sql
reset role;
select set_config('request.jwt.claims','',true);

select * from finish();
```

bloğunda, `reset role;` satırından ÖNCE BÖLÜM B'yi ekle (rol bağlamı hâlâ padmin-91):

```sql
-- ════════════════════════════════════════════════════════════════════
-- BÖLÜM B (53-80) — G39 Task 2: admin_get_org_usage. Rol bağlamı BÖLÜM A'nın
-- sonundan devralınır (authenticated + padmin-91 claims).
-- ⚠ Sayılar `is()` ile TAM eşitlik: A91/B91/C91 bu transaction içinde
--   yaratıldı, seed.sql onlara satır EKLEYEMEZ — `ok(>=)` gevşekliği gereksiz
--   ve kanıt gücünü düşürürdü.
-- ════════════════════════════════════════════════════════════════════
select has_function('public','admin_get_org_usage', array['uuid'],
  'admin_get_org_usage var');                                                                        -- 53
select ok(
  (select p.prosecdef from pg_proc p
    where p.proname = 'admin_get_org_usage' and p.pronamespace = 'public'::regnamespace and p.pronargs = 1),
  'admin_get_org_usage: SECURITY DEFINER (prosecdef=true)');                                         -- 54
select ok(
  (select p.proconfig::text like '%search_path=public%' from pg_proc p
    where p.proname = 'admin_get_org_usage' and p.pronamespace = 'public'::regnamespace and p.pronargs = 1),
  'admin_get_org_usage: proconfig search_path=public iceriyor');                                     -- 55
select is(has_function_privilege('anon','public.admin_get_org_usage(uuid)','execute'), false,
  'ACL: anon admin_get_org_usage CALISTIRAMAZ');                                                     -- 56
select is(has_function_privilege('authenticated','public.admin_get_org_usage(uuid)','execute'), true,
  'ACL: authenticated admin_get_org_usage calistirabilir');                                          -- 57

-- Kapı sırası: platform → gecersiz_girdi → bulunamadi (58-60).
set local request.jwt.claims to '{"sub":"aaaaaa91-0000-0000-0000-000000000001","role":"authenticated"}';
select throws_ok(
  $q$select admin_get_org_usage('91101010-1010-1010-1010-101010101011')$q$,
  'P0001', 'yetkisiz', 'usage: bayraksiz owner yetkisiz (kosulsuz ILK kapi)');                       -- 58
set local request.jwt.claims to '{"sub":"eeeeee91-0000-0000-0000-000000000001","role":"authenticated"}';
select throws_ok(
  $q$select admin_get_org_usage(null::uuid)$q$,
  'P0001', 'gecersiz_girdi', 'usage: p_org null gecersiz_girdi');                                    -- 59
select throws_ok(
  $q$select admin_get_org_usage('00000000-0000-0000-0000-000000000099')$q$,
  'P0001', 'bulunamadi', 'usage: olmayan org bulunamadi');                                           -- 60

-- Sözleşme: anahtar kümeleri (61-62).
select is(
  (select array_to_string(array(
     select k from jsonb_object_keys(admin_get_org_usage('91101010-1010-1010-1010-101010101011')) k
      order by 1), ',')),
  'aktif_personel,aktif_veli,cocuk,cocuk_limit,plan_var,son_30g,son_giris,son_islem',
  'usage: ust anahtar kumesi TAM 8 alan (mesaj sayaci YOK)');                                        -- 61
select is(
  (select array_to_string(array(
     select k from jsonb_object_keys(
       admin_get_org_usage('91101010-1010-1010-1010-101010101011')->'son_30g') k
      order by 1), ',')),
  'destek_talebi,duyuru,fatura,gunluk_rapor,yoklama_gunu',
  'usage: son_30g anahtar kumesi TAM 5 alan');                                                       -- 62

-- Sayılar (63-65).
select is(
  (admin_get_org_usage('91101010-1010-1010-1010-101010101011')->>'aktif_personel')::int, 2,
  'usage: aktif_personel = 2 (owner + teacher; parent HARIC)');                                      -- 63
select is(
  (admin_get_org_usage('91101010-1010-1010-1010-101010101011')->>'aktif_veli')::int, 1,
  'usage: aktif_veli = 1');                                                                          -- 64
select is(
  (admin_get_org_usage('91101010-1010-1010-1010-101010101011')->>'cocuk')::int, 2,
  'usage: cocuk = 2 (soft-delete edilen ucuncu SAYILMAZ)');                                          -- 65

-- plan_var / cocuk_limit üç dal (66-71).
select is(
  (admin_get_org_usage('91101010-1010-1010-1010-101010101011')->>'plan_var')::boolean, true,
  'usage: A91 trialing abonelik -> plan_var true');                                                  -- 66
select is(
  (admin_get_org_usage('91101010-1010-1010-1010-101010101011')->>'cocuk_limit')::int, 30,
  'usage: A91 trial plani -> cocuk_limit 30 (plans.max_children)');                                  -- 67
select is(
  (admin_get_org_usage('91101010-1010-1010-1010-101010101012')->>'plan_var')::boolean, false,
  'usage: B91 aboneliksiz -> plan_var false');                                                       -- 68
select is(
  admin_get_org_usage('91101010-1010-1010-1010-101010101012')->'cocuk_limit', 'null'::jsonb,
  'usage: B91 aboneliksiz -> cocuk_limit null (Sinirsiz YAZILMAZ)');                                 -- 69
select is(
  (admin_get_org_usage('91101010-1010-1010-1010-101010101013')->>'plan_var')::boolean, true,
  'usage: C91 enterprise active -> plan_var true');                                                  -- 70
select is(
  admin_get_org_usage('91101010-1010-1010-1010-101010101013')->'cocuk_limit', 'null'::jsonb,
  'usage: C91 enterprise -> cocuk_limit null (SINIRSIZ dali)');                                      -- 71

-- son_30g sayaçları (72-76).
select is(
  (admin_get_org_usage('91101010-1010-1010-1010-101010101011')->'son_30g'->>'yoklama_gunu')::int, 2,
  'usage: yoklama_gunu = 2 (DISTINCT gun; 60 gun oncesi haric)');                                    -- 72
select is(
  (admin_get_org_usage('91101010-1010-1010-1010-101010101011')->'son_30g'->>'gunluk_rapor')::int, 2,
  'usage: gunluk_rapor = 2');                                                                        -- 73
select is(
  (admin_get_org_usage('91101010-1010-1010-1010-101010101011')->'son_30g'->>'duyuru')::int, 2,
  'usage: duyuru = 2 (taslak ve 60 gun oncesi SAYILMAZ)');                                           -- 74
select is(
  (admin_get_org_usage('91101010-1010-1010-1010-101010101011')->'son_30g'->>'fatura')::int, 2,
  'usage: fatura = 2 (created_at penceresi)');                                                       -- 75
select is(
  (admin_get_org_usage('91101010-1010-1010-1010-101010101011')->'son_30g'->>'destek_talebi')::int, 1,
  'usage: destek_talebi = 1');                                                                       -- 76

-- son_giris / son_islem dalları (77-80).
select is(
  admin_get_org_usage('91101010-1010-1010-1010-101010101011')->'son_giris', 'null'::jsonb,
  'usage: A91 kullanicilari hic giris yapmadi -> son_giris null');                                   -- 77
select ok(
  (admin_get_org_usage('91101010-1010-1010-1010-101010101012')->>'son_giris')::timestamptz
    > now() - interval '3 days',
  'usage: B91 owner-in last_sign_in_at degeri son_giris olarak doner');                              -- 78
select ok(
  (admin_get_org_usage('91101010-1010-1010-1010-101010101011')->>'son_islem')::timestamptz
    > now() - interval '2 hours',
  'usage: A91 son_islem audit fiksturunun EN YENI satirini gosterir');                               -- 79
select is(
  admin_get_org_usage('91101010-1010-1010-1010-101010101013')->'son_islem', 'null'::jsonb,
  'usage: C91 audit satiri yok -> son_islem null');                                                  -- 80
```

`plan(N) = 80`

- [ ] **Step 3: pgTAP'ı koş, RED olduğunu gör**

Run (repo kökü): `npx supabase db reset; npx supabase test db`
Expected: `91_g39_denetim_kullanim.sql` FAIL — `function admin_get_org_usage(uuid) does not exist`
(BÖLÜM A'nın 52 assert'i yeşil kalır, BÖLÜM B'nin 28'i kırmızı).

- [ ] **Step 4: Migration'ı yaz**

`supabase/migrations/20260828240000_g39_kullanim_rpc.sql` (yeni dosya):

```sql
-- G39 Task 2 (docs/plans/39-denetim-kullanim.md) — okul detayının "Kullanım"
-- sekmesinin TEK RPC'si. Spec:
-- docs/superpowers/specs/2026-08-26-platform-admin-panel-ap4-design.md §7.3.
--
-- İŞ LİSTESİ:
--   1. admin_get_org_usage(p_org uuid) returns jsonb — DEFINER; kapı sırası
--      platform → gecersiz_girdi → bulunamadi (admin_get_organization,
--      20260828100000:105-182 kalıbı AYNEN). Tek çağrıda: son giriş, son işlem,
--      aktif personel/veli/çocuk, plan_var + cocuk_limit, son 30 gün 5 sayaç.
--
-- GERİ ALMA:
--   drop function if exists public.admin_get_org_usage(uuid);
--
-- NE YAPMADIĞI (bağlayıcı sınır):
--   * `mesaj` sayacı YOKTUR: `messages` tablosunda org-öncü indeks yoktur
--     (`grep create index` → isabet yok) ve sırf bir sayaç için indeks
--     EKLENMEZ (§10 borç).
--   * `admin_dashboard_stats` DEĞİŞTİRİLMEZ.
--   * Hiçbir tabloya indeks EKLENMEZ: beş sayacın beşi de mevcut org-öncü
--     bileşik indekslerden satır alır (attendance/daily_reports
--     `(organization_id, date)`, announcements `(organization_id,
--     published_at desc)`, invoices `(organization_id, due_date)`,
--     support_tickets `(organization_id, status, last_message_at desc)` —
--     son ikisinde tarih süzgeci indeksten SONRA uygulanır, kabul).
--   * Hiçbir yazma YOK (yalnız SELECT).

create or replace function public.admin_get_org_usage(p_org uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_sonuc jsonb;
  v_plan_kodu text;
begin
  -- KAPI 1: platform bayrağı — koşulsuz ilk satır (literal AYNEN).
  if coalesce((select p.is_platform_admin from profiles p where p.id = auth.uid()), false) <> true then
    raise exception 'yetkisiz';
  end if;

  -- KAPI 2: girdi.
  if p_org is null then
    raise exception 'gecersiz_girdi';
  end if;

  -- KAPI 3: varlık.
  if not exists (select 1 from organizations o where o.id = p_org) then
    raise exception 'bulunamadi';
  end if;

  -- Güncel abonelik: YALNIZ 'trialing' | 'active' (spec §7.3). 'past_due'
  -- kapsam DIŞIDIR — orada "planı var" demek yanıltıcı olurdu ve cocuk_limit
  -- de anlamsızlaşırdı. subscriptions üzerindeki partial unique
  -- (organization_id) where status in ('trialing','active','past_due')
  -- en fazla TEK satır bırakır; `limit 1` yalnız sigortadır.
  select s.plan_code into v_plan_kodu
    from subscriptions s
   where s.organization_id = p_org
     and s.status in ('trialing','active')
   limit 1;

  select jsonb_build_object(
    -- Son giriş: okulun AKTİF üyelerinin en yenisi. auth.users.last_sign_in_at
    -- repoda ilk kez BURADA okunur; hiç giriş yapılmamışsa null döner.
    'son_giris', (
      select max(u.last_sign_in_at)
        from organization_members m
        join auth.users u on u.id = m.user_id
       where m.organization_id = p_org and m.status = 'active'
    ),
    -- Son işlem: audit_log (organization_id, created_at desc) indeksi.
    'son_islem', (
      select max(al.created_at) from audit_log al where al.organization_id = p_org
    ),
    'aktif_personel', (
      select count(*) from organization_members m
       where m.organization_id = p_org and m.status = 'active'
         and m.role in ('owner','admin','teacher','accounting')
    ),
    'aktif_veli', (
      select count(*) from organization_members m
       where m.organization_id = p_org and m.status = 'active' and m.role = 'parent'
    ),
    'cocuk', (
      select count(*) from children c
       where c.organization_id = p_org and c.status = 'active' and c.deleted_at is null
    ),
    'plan_var', v_plan_kodu is not null,
    -- cocuk_limit YALNIZ plan_var true iken anlamlıdır; plansız okulda alt
    -- sorgu satır bulamaz → null (ekran "Sınırsız" YAZMAZ, düz sayı gösterir).
    'cocuk_limit', (
      select pl.max_children from plans pl where pl.code = v_plan_kodu
    ),
    'son_30g', jsonb_build_object(
      -- Yoklama: GÜN sayısı (satır değil) — 20 çocuklu bir gün 1 sayılır.
      'yoklama_gunu', (
        select count(distinct a.date) from attendance a
         where a.organization_id = p_org and a.date >= current_date - 30
      ),
      'gunluk_rapor', (
        select count(*) from daily_reports dr
         where dr.organization_id = p_org and dr.date >= current_date - 30
      ),
      -- Duyuru: YAYIMLANMIŞ olanlar; taslak (published_at null) karşılaştırmada
      -- zaten elenir.
      'duyuru', (
        select count(*) from announcements an
         where an.organization_id = p_org
           and an.published_at >= now() - interval '30 days'
      ),
      -- Fatura: OLUŞTURMA tarihi (due_date DEĞİL — "okul ne kadar kullanıyor"
      -- sorusunun cevabı kesilen fatura sayısıdır).
      'fatura', (
        select count(*) from invoices inv
         where inv.organization_id = p_org
           and inv.created_at >= now() - interval '30 days'
      ),
      'destek_talebi', (
        select count(*) from support_tickets t
         where t.organization_id = p_org
           and t.created_at >= now() - interval '30 days'
      )
    )
  )
  into v_sonuc;

  return v_sonuc;
end;
$$;

revoke execute on function public.admin_get_org_usage(uuid) from public;
revoke execute on function public.admin_get_org_usage(uuid) from anon;
grant  execute on function public.admin_get_org_usage(uuid) to authenticated;
```

- [ ] **Step 5: Hedefli testler**

Run (repo kökü): `npx supabase db reset; npx supabase test db`
Expected: `91_g39_denetim_kullanim.sql` 80/80 PASS; `87_g35_platform_panel.sql` 45/45 PASS;
89 dosyanın tamamı yeşil.

Run (apps/web içinde):
`npm run test -- --run tests/shared/audit-actions.test.ts tests/shared/platform-audit-actions.test.ts`
Expected: PASS. (Yeni migration'da `insert into audit_log (...) values (...)` ifadesi YOKTUR —
`audit-actions.test.ts` tarayıcısı ondan sıfır aksiyon çıkarır; `platform-audit-actions.test.ts`
yalnız 20260828230000 dosyasını okur, bu migration'dan etkilenmez.)

- [ ] **Step 6: Görev sonu doğrulama kapısı — DÖRDÜ DE YEŞİL**

Sıra bağlayıcıdır; herhangi biri kırmızıysa görev BİTMEMİŞTİR.

1. Run (apps/web içinde): `npm run test -- --run`
   Expected: TAM paket yeşil. Bu görev yalnız SQL + pgTAP dosyalarına dokunur, hiçbir TS
   sembolünü değiştirmez.
2. Run (apps/web içinde): `npm run lint`
   Expected: 0 hata.
3. Run (apps/web içinde): `npm run build`
   Expected: `tsc --noEmit` + `vite build` başarılı.
4. Run (repo kökü): `npx supabase db reset; npx supabase test db`
   Expected: 89 dosyanın tamamı yeşil; `91_g39_denetim_kullanim.sql` 80/80.

- [ ] **Step 7: Commit**

```bash
git add supabase/migrations/20260828240000_g39_kullanim_rpc.sql supabase/tests/database/91_g39_denetim_kullanim.sql
git commit -m "feat(denetim): admin_get_org_usage kullanim RPC'si ve pgTAP bolum B (G39 Task 2)

Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>"
```

---


---

### Task 3: Etiket modülü taşıma + panel api/messages katmanı (yalnız EKLEME)

**Files:**
- Create: `apps/web/src/features/audit/etiketler.ts`,
  `apps/web/tests/features/audit-etiketler-yaprak.test.ts`,
  `apps/web/tests/features/platform-admin-api.test.ts`
- Modify: `apps/web/src/features/privacy/audit-etiketleri.ts` (yalnız re-export),
  `apps/web/src/features/platform-admin/api.ts` (yalnız EKLEME),
  `apps/web/src/features/platform-admin/messages.ts` (yalnız EKLEME),
  `apps/web/tests/features/platform-admin-messages.test.ts` (yalnız YENİ describe)

> **Bu görev hiçbir sembolü SİLMEZ.** `fetchOrgAudit`, `OrgAuditRow`,
> `platformAdminKeys.audit` ve `detay.islemGecmisi.*` YERİNDE KALIR; üçünün de silinmesi
> tek tüketicileri olan `detail.tsx` ile AYNI commit'te (Task 5) yapılır. EF'in `list_audit`
> action'ı ise `admin_list_org_audit` DROP'uyla aynı commit'te (Task 1) kalkmıştır.
> Sonuç: bu görevin sonunda `npm run build` + tam `npm run test` YEŞİLDİR.
- Değişmez ama koşulur (regresyon kanıtı): `apps/web/tests/features/audit-etiketleri.test.ts`,
  `apps/web/tests/routes/settings-privacy.test.tsx`,
  `apps/web/src/features/privacy/components/erisim-kayitlari.tsx` (üç mevcut ithalatçının
  hiçbiri DEĞİŞMEZ — ithal yolu `../audit-etiketleri` AYNEN kalır).

**Interfaces:**
- Consumes:
  - `AuditAction` type + `PLATFORM_AUDIT_ACTIONS` (Task 1'in `packages/shared/src/audit-actions.ts`
    genişlemesi) — bu görev `PLATFORM_AUDIT_ACTIONS`'ı yalnız TİP düzeyinde varsayar, değer
    olarak Task 4 tüketir.
  - `public.admin_list_audit(p jsonb)` (Task 1) ve `public.admin_get_org_usage(p_org uuid)`
    (Task 2) — imzalar Global Constraints'te SABİT.
  - `supabase` istemcisi (`apps/web/src/lib/supabase`), `edgeErrorCode` (mevcut, DEĞİŞMEZ).
  - `PRIVACY_METIN.erisimKayitlari.kayitTuruBilinmiyor` — YALNIZ yaprak bekçi TESTİNDE
    (ürün kodunda ithal EDİLMEZ).
- Produces (Task 4 ve Task 5 bunları AYNEN tüketir):
  - `apps/web/src/features/audit/etiketler.ts`: `AUDIT_ISLEM_ETIKETLERI: Record<AuditAction, string>`,
    `AUDIT_KAYIT_TURU_ETIKETLERI: Record<string, string>`,
    `kayitTuruEtiketi(entityType: string | null): string`.
  - `features/platform-admin/api.ts`: `AdminAuditKapsam`, `AdminAuditFiltre`, `AdminAuditRow`,
    `AdminAuditPage`, `fetchAdminAuditList(filtre, imlec?)`, `AdminOrgUsage`,
    `fetchAdminOrgUsage(orgId)`, `platformAdminKeys.auditList(filtre)`,
    `platformAdminKeys.usage(orgId)`.
  - `features/platform-admin/messages.ts`: `kabuk.denetim`, `detay.sekmeler.kullanim`,
    `denetim.*`, `kullanim.*` (anahtar adları Global Constraints AYNEN).
- **Bu görevde eklenen arayüzler (iskelette yoktu):**
  1. `AdminAuditQueryRow` / `AdminOrgUsageQueryRow` — api.ts'te **dışa aktarılmayan** (module-local)
     snake_case satır tipleri. `privacy/api.ts`'teki `AuditEntriesQueryRow` kalıbı AYNEN; RPC
     yanıtını `any` ile dolaşmamak için gerekli, dışarıya sözleşme AÇMAZ.
  2. `denetim.bos` / `denetim.hata` / `denetim.yetkisiz` **düz string** (nesne DEĞİL) — iskelet
     bunları düz anahtar olarak sayıyor; `EmptyState`/`UnauthorizedState` `title` alır, "Tekrar
     dene" düğmesi mevcut `PLATFORM_ADMIN_METIN.hata.tekrarDene`'den, hata açıklaması
     `mapPlatformAdminError(error)`'dan gelir (yeni anahtar açılmaz).
  3. `kullanim.hic: '—'` — `son_giris`/`son_islem` null iken gösterilecek nötr yedek; iskeletin
     `kullanim.{…, hic}` maddesinin değeri burada sabitlenir.
  4. Yeni test dosyası adı `apps/web/tests/features/platform-admin-api.test.ts` (iskelet yalnız
     "api testi" diyor) — `privacy-api.test.ts` kalıbı.

> **Eşzamanlı yaşayan iki sözlük (kabul, geçici).** Bu görevin sonunda aksiyon etiketleri İKİ
> yerde durur: yeni yaprak `features/audit/etiketler.ts` (103 kayıt, iki tüketici) ve eski
> `PLATFORM_ADMIN_METIN.detay.islemGecmisi.aksiyonEtiketi` (13 kayıt, tek tüketici
> `detail.tsx`). İkincisi Task 5'te tüketicisiyle AYNI commit'te silinir. Bu bir çelişki
> değil, sıralı bir taşımadır — kopya asla iki commit'ten fazla yaşamaz.

- [ ] **Step 1: Yaprak modül bekçi testini yaz (RED)**

`apps/web/tests/features/audit-etiketler-yaprak.test.ts` (yeni dosya):

```ts
// apps/web/tests/features/audit-etiketler-yaprak.test.ts — G39 Task 3
// (docs/plans/39-denetim-kullanim.md; spec §7.2 "yaprak modül" doktrini).
//
// Kalıcı regresyon kapısı: `features/audit/etiketler.ts` bir YAPRAK modüldür —
// `features/privacy/messages.ts`i (532 satırlık sözlük) İTHAL ETMEZ. Bu kapı
// olmadan biri "yedek metni tek kaynaktan alalım" diye `PRIVACY_METIN`i geri
// bağlayabilir ve 532 satırlık privacy sözlüğü /admin/audit chunk'ına sessizce
// geri sızardı (features/support/zaman.ts ile AYNI doktrin).
//
// Kaynak okuma kalıbı: odak-halkasi-guard.test.ts'teki `import.meta.glob(...,
// '?raw', eager)` (mutlak `/src/...` deseni). Kör-tarama sigortası: glob boş
// dönerse ya da dosya kısalırsa test FAIL — yol kayması sessizce "temiz"
// YALANINI söylemez.
import { describe, it, expect } from 'vitest';
import {
  AUDIT_ISLEM_ETIKETLERI,
  AUDIT_KAYIT_TURU_ETIKETLERI,
  kayitTuruEtiketi,
} from '../../src/features/audit/etiketler';
import {
  AUDIT_ISLEM_ETIKETLERI as PRIVACY_ISLEM_ETIKETLERI,
  AUDIT_KAYIT_TURU_ETIKETLERI as PRIVACY_KAYIT_TURU_ETIKETLERI,
  kayitTuruEtiketi as privacyKayitTuruEtiketi,
} from '../../src/features/privacy/audit-etiketleri';
import { PRIVACY_METIN } from '../../src/features/privacy/messages';

const KAYNAKLAR = import.meta.glob(
  ['/src/features/audit/etiketler.ts', '/src/features/privacy/audit-etiketleri.ts'],
  { query: '?raw', import: 'default', eager: true },
) as Record<string, string>;

function kaynak(sonEk: string): string {
  const dosya = Object.keys(KAYNAKLAR).find((f) => f.endsWith(sonEk));
  if (!dosya) throw new Error(`${sonEk} glob ile bulunamadı — desen kırık olabilir.`);
  return KAYNAKLAR[dosya];
}

describe('features/audit/etiketler.ts — yaprak modül bekçisi', () => {
  it('öz-test: glob İKİ dosyayı da buluyor ve yaprak kaynağı gerçekten dolu', () => {
    expect(Object.keys(KAYNAKLAR).length).toBe(2);
    expect(kaynak('/features/audit/etiketler.ts').length).toBeGreaterThan(3000);
  });

  it('yaprak modül PRIVACY_METIN i (ve privacy dizinini) İTHAL ETMEZ', () => {
    const yaprak = kaynak('/features/audit/etiketler.ts');
    expect(yaprak).not.toMatch(/PRIVACY_METIN/);
    expect(yaprak).not.toMatch(/from '\.\.\/privacy\//);
  });

  it('nötr yedek metin YEREL sabittir ve privacy sözlüğüyle AYNI dizedir', () => {
    expect(kaynak('/features/audit/etiketler.ts')).toMatch(/const KAYIT_TURU_BILINMIYOR = /);
    expect(kayitTuruEtiketi(null)).toBe(PRIVACY_METIN.erisimKayitlari.kayitTuruBilinmiyor);
    expect(kayitTuruEtiketi('__katalogda_olmayan_tur__')).toBe(
      PRIVACY_METIN.erisimKayitlari.kayitTuruBilinmiyor,
    );
  });

  it('privacy/audit-etiketleri.ts YALNIZ yeniden dışa aktarır (ikinci kopya YOK)', () => {
    const privacy = kaynak('/features/privacy/audit-etiketleri.ts');
    expect(privacy).toMatch(/export \{/);
    expect(privacy).toMatch(/from '\.\.\/audit\/etiketler'/);
    expect(privacy).not.toMatch(/Record<AuditAction, string> = \{/);
    expect(privacy).not.toMatch(/PRIVACY_METIN/);
  });

  it('eski yol ile yeni yol AYNI nesneleri verir (üç sembol de referans-eşit)', () => {
    expect(PRIVACY_ISLEM_ETIKETLERI).toBe(AUDIT_ISLEM_ETIKETLERI);
    expect(PRIVACY_KAYIT_TURU_ETIKETLERI).toBe(AUDIT_KAYIT_TURU_ETIKETLERI);
    expect(privacyKayitTuruEtiketi).toBe(kayitTuruEtiketi);
  });
});
```

- [ ] **Step 2: Yaprak bekçisini koş, RED olduğunu gör**

Run (apps/web içinde): `npm run test -- --run tests/features/audit-etiketler-yaprak.test.ts`
Expected: FAIL — `Failed to resolve import "../../src/features/audit/etiketler"` (dosya henüz yok).

- [ ] **Step 3: Yaprak etiket modülünü yaz**

`apps/web/src/features/audit/etiketler.ts` (YENİ dosya — içerik `features/privacy/audit-etiketleri.ts`
ile BİREBİR aynı sözlüklerdir; TEK farklar: başlık yorumu, `PRIVACY_METIN` ithalinin yerini alan
yerel `KAYIT_TURU_BILINMIYOR` sabiti):

```ts
import type { AuditAction } from '@shared/audit-actions';

// features/audit/etiketler.ts — G39 Task 3 (docs/plans/39-denetim-kullanim.md;
// spec §7.2). YAPRAK modül: react/query/hiçbir feature'ın messages.ts'ini
// İTHAL ETMEZ (features/support/zaman.ts ile AYNI doktrin). Sözlükler G26
// Bölüm 7 Görev 3'te `features/privacy/audit-etiketleri.ts` içinde doğmuştu;
// artık İKİ tüketici var — okulun "İşlem ve Erişim Kayıtları" kartı ve
// platform panelinin /admin/audit ekranı. Sözlük privacy dizininde kalsaydı o
// dizinin 532 satırlık metin sözlüğü panel chunk'ına da girerdi; bu yüzden
// içerik BURAYA
// taşındı, eski yol (`features/privacy/audit-etiketleri.ts`) yalnız yeniden
// dışa aktarır — o yoldan ithal eden ÜÇ dosya (erisim-kayitlari.tsx, iki test)
// DEĞİŞMEDEN çalışır.
//
// `AuditAction` YALNIZ type-only import edilir — `AUDIT_ACTIONS` dizisinin
// (95+ anahtar) KENDİSİ bu dosyaya (ve dolayısıyla ürün chunk'ına) HİÇ girmez;
// derleme-anı bekçisi `Record<AuditAction, string>` imzasıdır (eksik anahtar =
// TypeScript derleme hatası), çalışma-anı bekçisi
// `tests/features/audit-etiketleri.test.ts` (katalog değerini KENDİSİ içe
// aktarır) + `tests/features/audit-etiketler-yaprak.test.ts` (yaprak
// bağımsızlığı).
//
// Etiketler Türkçe, sade, jargonsuz, kısaltmasız (hedef kullanıcı okul
// personeli) — İngilizce anahtar/kısaltma ekrana ASLA çıkmaz. Kaynak liste
// packages/shared/src/audit-actions.ts.

// privacy sözlüğündeki `erisimKayitlari.kayitTuruBilinmiyor` ile BİREBİR AYNI
// yaprak modül privacy sözlüğünü ithal ETMEDİĞİ için yerel sabit olarak
// yaşar; eşitliği `tests/features/audit-etiketler-yaprak.test.ts` denetler
// (iki metin ayrışırsa kapı KIRMIZI olur).
const KAYIT_TURU_BILINMIYOR = 'Diğer';

export const AUDIT_ISLEM_ETIKETLERI: Record<AuditAction, string> = {
  'child.created': 'Öğrenci kaydı oluşturuldu',
  'child.updated': 'Öğrenci bilgileri güncellendi',
  'child.deleted': 'Öğrenci kaydı silindi',
  'child.photo_updated': 'Öğrenci fotoğrafı güncellendi',
  'child.transferred': 'Öğrenci kampüsler arası nakledildi',
  'member.invited': 'Personele davet gönderildi',
  'member.role_changed': 'Personel rolü değiştirildi',
  'member.suspended': 'Personel askıya alındı',
  'member.reactivated': 'Personel askıdan çıkarıldı',
  'invitation.cancelled': 'Davet iptal edildi',
  'invitation.resent': 'Davet yeniden gönderildi',
  'fee_plan.created': 'Aidat planı oluşturuldu',
  'fee_plan.updated': 'Aidat planı güncellendi',
  'invoice.generated': 'Fatura oluşturuldu',
  'invoice.cancelled': 'Fatura iptal edildi',
  'payment.recorded': 'Tahsilat kaydedildi',
  'lottery.created': 'Kura oluşturuldu',
  'lottery.updated': 'Kura güncellendi',
  'lottery.drawn': 'Kura çekildi',
  'lottery.approved': 'Kura tutanağı onaylandı',
  'application.created': 'Başvuru oluşturuldu',
  'application.updated': 'Başvuru güncellendi',
  'application.enrolled': 'Başvuru kayda dönüştürüldü',
  'feature.override_changed': 'Özellik ayarı değiştirildi',
  'support.session_started': 'Destek oturumu başlatıldı',
  'support.session_ended': 'Destek oturumu sonlandırıldı',
  'consent.granted': 'Rıza verildi',
  'consent.revoked': 'Rıza geri çekildi',
  'data.exported': 'Veri paketi indirildi',
  'data.deleted': 'Kayıt imha edildi',
  'subscription.upgrade_requested': 'Abonelik yükseltme talebi gönderildi',
  'subscription_request.created': 'Abonelik talebi oluşturuldu',
  'subscription_request.resolved': 'Abonelik talebi sonuçlandırıldı',
  'subscription.extended': 'Abonelik süresi uzatıldı',
  'subscription.plan_changed': 'Abonelik planı değiştirildi',
  'org.suspended': 'Okul hesabı askıya alındı',
  'org.reactivated': 'Okul hesabı askıdan çıkarıldı',
  'guardian.invited': 'Veliye davet gönderildi',
  'kvkk_request.resolved': 'KVKK talebi sonuçlandırıldı',
  'kvkk_request.created': 'KVKK talebi oluşturuldu',
  'message.sent': 'Mesaj gönderildi',
  'media.uploaded': 'Fotoğraf/belge yüklendi',
  'media.deleted': 'Fotoğraf/belge silindi',
  'event.meb_imported': 'MEB takvim etkinliği içe aktarıldı',
  'health_profile.updated': 'Sağlık profili güncellendi',
  'medication.given': 'İlaç uygulaması kaydedildi',
  'development_report.published': 'Gelişim raporu yayımlandı',
  'child_document.updated': 'Öğrenci evrakı güncellendi',
  'absence_notice.created': 'Mazeret bildirimi oluşturuldu',
  'absence_notice.resolved': 'Mazeret bildirimi sonuçlandırıldı',
  'contact.requested': 'Yetkili kişi talebi oluşturuldu',
  'contact.resolved': 'Yetkili kişi talebi sonuçlandırıldı',
  'contact.updated': 'Yetkili kişi bilgisi güncellendi',
  'contact.deleted': 'Yetkili kişi kaydı silindi',
  'staff.saved': 'Personel kaydı kaydedildi',
  'staff.deleted': 'Personel kaydı pasife alındı',
  'staff_leave.created': 'İzin talebi oluşturuldu',
  'staff_leave.resolved': 'İzin talebi sonuçlandırıldı',
  'service_route.saved': 'Servis güzergâhı kaydedildi',
  'service_route.deleted': 'Servis güzergâhı silindi',
  'service_route.child_assigned': 'Öğrenci servise atandı',
  'expense.saved': 'Gider kaydedildi',
  'expense.deleted': 'Gider kaydı silindi',
  // G30 Faz 5/A Adım 1 — expense.saved/deleted İLE AYNI etiket kalıbı.
  'income.saved': 'Gelir kaydedildi',
  'income.deleted': 'Gelir kaydı silindi',
  // G30 Faz 5/B Adım 1 — submit_payment_receipt/resolve_payment_receipt.
  'receipt.submitted': 'Dekont yüklendi',
  'receipt.resolved': 'Dekont sonuçlandırıldı',
  'communication.logged': 'İletişim kaydı oluşturuldu',
  'driver.saved': 'Şoför kaydı kaydedildi',
  'driver.status_changed': 'Şoför durumu değiştirildi',
  'driver.national_id_viewed': 'Şoför TC kimlik numarası görüntülendi',
  'driver.route_assigned': 'Şoför güzergâha atandı',
  'driver.route_unassigned': 'Şoförün güzergâh ataması kaldırıldı',
  'driver_document.updated': 'Şoför evrakı güncellendi',
  'driver.photo_updated': 'Şoför fotoğrafı güncellendi',
  'child_guardian.court_document_updated': 'Vasilik belgesi güncellendi',
  'bulletin.saved': 'Günlük bülten kaydedildi',
  'bulletin.published': 'Günlük bülten yayımlandı',
  'bulletin.deleted': 'Günlük bülten silindi',
  'bulletin.photo_uploaded': 'Bülten fotoğrafı yüklendi',
  'bulletin.photo_deleted': 'Bülten fotoğrafı silindi',
  'bulletin_settings.updated': 'Bülten ayarları güncellendi',
  'attendance_alert.cancelled': 'Devamsızlık uyarısı iptal edildi',
  'attendance_alert_rules.updated': 'Devamsızlık uyarı kuralları güncellendi',
  'attendance_alert_template.updated': 'Devamsızlık uyarı şablonu güncellendi',
  'member.2fa_reset': 'İki aşamalı doğrulama sıfırlandı',
  'member.2fa_recovery_used': 'Kurtarma kodu ile giriş yapıldı',
  'pii.viewed': 'Gizli bilgi görüntülendi',
  'legal_text.published': 'Hukuki metin yayımlandı',
  'retention.policy_updated': 'Saklama süresi ayarı güncellendi',
  'health.viewed': 'Sağlık özeti görüntülendi',
  // G30 Faz 5/C Adım 1 — submit_prereg/promote_prereg_submission/reject_
  // prereg_submission.
  'prereg.submitted': 'Ön kayıt başvurusu alındı',
  'prereg.promoted': 'Ön kayıt başvurusu kabul edildi',
  'prereg.rejected': 'Ön kayıt başvurusu reddedildi',
  'prereg.settings_saved': 'Ön kayıt ayarları kaydedildi',
  // G35 AP1 Görev 2 — admin_update_plan RPC'si (20260828110000).
  'plan.catalog_updated': 'Plan kataloğu güncellendi',
  // G37 Task 1 — destek modülü aksiyonları.
  'support_ticket.opened': 'Destek talebi açıldı',
  'support_ticket.replied': 'Destek talebine yanıt yazıldı',
  'support_ticket.closed': 'Destek talebi kapatıldı',
  'support_ticket.priority_changed': 'Destek talebi önceliği değiştirildi',
  'support_ticket.attachment_uploaded': 'Destek talebine görsel eklendi',

  // G38 Task 1 — destek oturumu yazma kararı (okul tarafı verir).
  'support.write_approved': 'Destek oturumuna yazma izni verildi',
  'support.write_rejected': 'Destek oturumuna yazma izni reddedildi',
};

// `entity_type` kapalı bir katalog DEĞİLDİR (yazıcılar serbest metin verir:
// child/children, member, invoice, retention_policy, kvkk_request, guardian,
// staff_member, user, child_health_profile, bulletin, …) — bu yüzden
// `Record<string,string>` + nötr yedek etiket (`KAYIT_TURU_BILINMIYOR`).
export const AUDIT_KAYIT_TURU_ETIKETLERI: Record<string, string> = {
  child: 'Öğrenci',
  children: 'Öğrenci',
  member: 'Personel üyeliği',
  invitation: 'Davet',
  fee_plan: 'Aidat planı',
  invoice: 'Fatura',
  lottery: 'Kura',
  application: 'Başvuru',
  subscription: 'Abonelik',
  organization: 'Okul',
  consent: 'Rıza kaydı',
  guardian: 'Veli',
  kvkk_request: 'KVKK talebi',
  message: 'Mesaj',
  media_item: 'Fotoğraf/belge',
  event: 'Takvim etkinliği',
  child_health_profile: 'Sağlık profili',
  medication_log: 'İlaç kaydı',
  development_report: 'Gelişim raporu',
  child_document: 'Öğrenci evrakı',
  absence_notice: 'Mazeret bildirimi',
  child_contact: 'Yetkili kişi',
  staff_member: 'Personel',
  staff_leave: 'İzin talebi',
  service_route: 'Servis güzergâhı',
  expense: 'Gider',
  communication_log: 'İletişim kaydı',
  driver: 'Şoför',
  driver_document: 'Şoför evrakı',
  child_guardian: 'Vasilik ilişkisi',
  bulletin: 'Günlük bülten',
  bulletin_photo: 'Bülten fotoğrafı',
  bulletin_settings: 'Bülten ayarları',
  attendance_alert: 'Devamsızlık uyarısı',
  attendance_alert_template: 'Devamsızlık uyarı şablonu',
  user: 'Kullanıcı hesabı',
  legal_text: 'Hukuki metin',
  retention_policy: 'Saklama politikası',
  // G35 AP1 Görev 2 — admin_update_plan RPC'sinin entity_type'ı.
  plan: 'Plan',
  // G36 borcu (G37 Task 1) — subscription_request entity_type etiketi.
  subscription_request: 'Abonelik talebi',
  // G37 Task 1 — destek modülü entity_type'ları.
  support_ticket: 'Destek talebi',
  support_message: 'Destek mesajı',
  // G38 Task 1 — destek oturumu entity_type'ı (support.session_started/ended +
  // support.write_approved/rejected satırlarının tamamı bunu yazar).
  support_session: 'Destek oturumu',
};

export function kayitTuruEtiketi(entityType: string | null): string {
  if (entityType === null) return KAYIT_TURU_BILINMIYOR;
  return AUDIT_KAYIT_TURU_ETIKETLERI[entityType] ?? KAYIT_TURU_BILINMIYOR;
}
```

- [ ] **Step 4: Eski yolu re-export'a indir**

`apps/web/src/features/privacy/audit-etiketleri.ts` — dosyanın **TAMAMI** (198 satır) aşağıdaki
metinle DEĞİŞTİRİLİR (içerik silinmez, `features/audit/etiketler.ts`'e TAŞINMIŞTIR — Step 3):

```ts
// features/privacy/audit-etiketleri.ts — G39 Task 3
// (docs/plans/39-denetim-kullanim.md; spec §7.2): sözlüklerin GÖVDESİ
// `features/audit/etiketler.ts` yaprak modülüne TAŞINDI (iki tüketici oldu:
// okulun "İşlem ve Erişim Kayıtları" kartı + platform panelinin /admin/audit
// ekranı; sözlük burada kalsaydı bu dizinin 532 satırlık metin sözlüğü panel
// chunk'ına
// da girerdi). Bu dosya YALNIZ yeniden dışa aktarır — bu yoldan ithal eden üç
// dosya (components/erisim-kayitlari.tsx, tests/features/audit-etiketleri.test.ts,
// tests/routes/settings-privacy.test.tsx) DEĞİŞMEDEN çalışır.
export {
  AUDIT_ISLEM_ETIKETLERI,
  AUDIT_KAYIT_TURU_ETIKETLERI,
  kayitTuruEtiketi,
} from '../audit/etiketler';
```

- [ ] **Step 5: Taşımanın dört testini koş, GREEN**

Run (apps/web içinde):
`npm run test -- --run tests/features/audit-etiketler-yaprak.test.ts tests/features/audit-etiketleri.test.ts tests/routes/settings-privacy.test.tsx tests/routes/attendance-index.test.tsx`
Expected: dördü de PASS — yaprak bekçisi 5/5; `audit-etiketleri.test.ts` (yolu DEĞİŞMEDİ) 5/5;
`settings-privacy.test.tsx` tamamı yeşil (erişim kayıtları filtresi eski yoldan ithal etmeye
devam ediyor); `attendance-index.test.tsx` yalnız "ilgisiz ekran hâlâ derleniyor" kanıtı.

- [ ] **Step 6: Panel api testini yaz (RED)**

`apps/web/tests/features/platform-admin-api.test.ts` (yeni dosya):

```ts
// apps/web/tests/features/platform-admin-api.test.ts — G39 Task 3
// (docs/plans/39-denetim-kullanim.md; spec §7.1/§7.3): panelin İKİ yeni
// DOĞRUDAN-RPC yüzeyi. Kalıp `privacy-api.test.ts` (supabase modülü mock,
// `supabase.rpc` TAM payload'la doğrulanır, `as never` cast'i AYNEN).
//
// Neden bağımsız bir api testi: /admin/audit ve "Kullanım" sekmesi ekran
// testlerinde api katmanı TAMAMEN mock'lanır — RPC parametre adlarının
// (`p.kapsam`, `p.organization_id`, `p_org`) ve snake→camel eşlemesinin
// kanıtı YALNIZ burada durur. Bir harf kayması ekran testlerinde GÖRÜNMEZ.
import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../../src/lib/supabase', () => ({
  supabase: { from: vi.fn(), rpc: vi.fn(), functions: { invoke: vi.fn() } },
}));

import { supabase } from '../../src/lib/supabase';
import {
  platformAdminKeys,
  fetchAdminAuditList,
  fetchAdminOrgUsage,
  type AdminAuditFiltre,
} from '../../src/features/platform-admin/api';

const mockedRpc = vi.mocked(supabase.rpc);

const FILTRE: AdminAuditFiltre = {
  kapsam: 'okul',
  organizationId: 'org-1',
  islem: 'org.suspended',
  baslangic: '2026-08-01',
  bitis: '2026-08-26',
};

function auditQueryRow(overrides: Record<string, unknown> = {}) {
  return {
    id: 900,
    created_at: '2026-08-26T09:00:00Z',
    organization_id: 'org-1',
    okul_ad: 'Yıldız Anaokulu',
    action: 'org.suspended',
    entity_type: 'organization',
    entity_id: 'org-1',
    aktor_email: 'admin@platform.test',
    destek_oturumu_id: null,
    ip: null,
    daha_var: false,
    ...overrides,
  };
}

beforeEach(() => {
  vi.resetAllMocks();
});

describe('platformAdminKeys — G39 anahtarları', () => {
  it("auditList(filtre) → ['platform-admin', 'audit-list', filtre]", () => {
    expect(platformAdminKeys.auditList(FILTRE)).toEqual(['platform-admin', 'audit-list', FILTRE]);
  });

  it("usage(orgId) → ['platform-admin', 'usage', orgId]", () => {
    expect(platformAdminKeys.usage('org-1')).toEqual(['platform-admin', 'usage', 'org-1']);
  });

  it('her iki anahtar da kök prefix ile BAŞLAR (root() invalidate ikisini de kapsar)', () => {
    expect(platformAdminKeys.auditList(FILTRE)[0]).toBe(platformAdminKeys.root()[0]);
    expect(platformAdminKeys.usage('org-1')[0]).toBe(platformAdminKeys.root()[0]);
  });
});

describe('fetchAdminAuditList', () => {
  it('admin_list_audit i TEK `p` nesnesiyle ve snake_case anahtarlarla çağırır (imlec yoksa null)', async () => {
    mockedRpc.mockResolvedValue({ data: [], error: null } as never);

    await fetchAdminAuditList(FILTRE);

    expect(mockedRpc).toHaveBeenCalledWith('admin_list_audit', {
      p: {
        kapsam: 'okul',
        organization_id: 'org-1',
        islem: 'org.suspended',
        baslangic: '2026-08-01',
        bitis: '2026-08-26',
        imlec: null,
      },
    });
  });

  it('imleç verildiğinde `p.imlec` olarak gönderilir', async () => {
    mockedRpc.mockResolvedValue({ data: [], error: null } as never);

    await fetchAdminAuditList(FILTRE, 500);

    expect(mockedRpc).toHaveBeenCalledWith(
      'admin_list_audit',
      expect.objectContaining({ p: expect.objectContaining({ imlec: 500 }) }),
    );
  });

  it('satırları snake→camel eşler; dahaVar SON satırdan okunur', async () => {
    mockedRpc.mockResolvedValue({
      data: [
        auditQueryRow({ id: 900, daha_var: true }),
        auditQueryRow({
          id: 800,
          organization_id: null,
          okul_ad: null,
          action: 'plan.catalog_updated',
          entity_type: 'plan',
          entity_id: null,
          destek_oturumu_id: 'ses-1',
          ip: '10.0.0.1',
          daha_var: true,
        }),
      ],
      error: null,
    } as never);

    const sayfa = await fetchAdminAuditList(FILTRE);

    expect(sayfa.dahaVar).toBe(true);
    expect(sayfa.rows[0]).toEqual({
      id: 900,
      createdAt: '2026-08-26T09:00:00Z',
      organizationId: 'org-1',
      okulAd: 'Yıldız Anaokulu',
      action: 'org.suspended',
      entityType: 'organization',
      entityId: 'org-1',
      aktorEmail: 'admin@platform.test',
      destekOturumuId: null,
      ip: null,
    });
    expect(sayfa.rows[1].organizationId).toBeNull();
    expect(sayfa.rows[1].destekOturumuId).toBe('ses-1');
    expect(sayfa.rows[1].ip).toBe('10.0.0.1');
  });

  it('boş dizi → { rows: [], dahaVar: false } (savunma derinliği)', async () => {
    mockedRpc.mockResolvedValue({ data: [], error: null } as never);
    expect(await fetchAdminAuditList(FILTRE)).toEqual({ rows: [], dahaVar: false });

    mockedRpc.mockResolvedValue({ data: null, error: null } as never);
    expect(await fetchAdminAuditList(FILTRE)).toEqual({ rows: [], dahaVar: false });
  });

  it('RPC hatası ham mesajla fırlatılır (mapPlatformAdminError `includes` ile çözer)', async () => {
    mockedRpc.mockResolvedValue({ data: null, error: { message: 'yetkisiz' } } as never);
    await expect(fetchAdminAuditList(FILTRE)).rejects.toThrow('yetkisiz');
  });
});

describe('fetchAdminOrgUsage', () => {
  it('admin_get_org_usage u p_org ile çağırır ve jsonb yanıtını camelCase e eşler', async () => {
    mockedRpc.mockResolvedValue({
      data: {
        son_giris: '2026-08-25T07:00:00Z',
        son_islem: '2026-08-26T10:00:00Z',
        aktif_personel: 4,
        aktif_veli: 30,
        cocuk: 22,
        plan_var: true,
        cocuk_limit: 50,
        son_30g: {
          yoklama_gunu: 20,
          gunluk_rapor: 15,
          duyuru: 3,
          fatura: 22,
          destek_talebi: 1,
        },
      },
      error: null,
    } as never);

    const kullanim = await fetchAdminOrgUsage('org-1');

    expect(mockedRpc).toHaveBeenCalledWith('admin_get_org_usage', { p_org: 'org-1' });
    expect(kullanim).toEqual({
      sonGiris: '2026-08-25T07:00:00Z',
      sonIslem: '2026-08-26T10:00:00Z',
      aktifPersonel: 4,
      aktifVeli: 30,
      cocuk: 22,
      planVar: true,
      cocukLimit: 50,
      son30g: { yoklamaGunu: 20, gunlukRapor: 15, duyuru: 3, fatura: 22, destekTalebi: 1 },
    });
  });

  it('null tarihler ve plansız/limitsiz dallar korunur (0 ya da false e ÇEVRİLMEZ)', async () => {
    mockedRpc.mockResolvedValue({
      data: {
        son_giris: null,
        son_islem: null,
        aktif_personel: 0,
        aktif_veli: 0,
        cocuk: 0,
        plan_var: false,
        cocuk_limit: null,
        son_30g: { yoklama_gunu: 0, gunluk_rapor: 0, duyuru: 0, fatura: 0, destek_talebi: 0 },
      },
      error: null,
    } as never);

    const kullanim = await fetchAdminOrgUsage('org-2');

    expect(kullanim.sonGiris).toBeNull();
    expect(kullanim.sonIslem).toBeNull();
    expect(kullanim.planVar).toBe(false);
    expect(kullanim.cocukLimit).toBeNull();
  });

  it('RPC hatası ham mesajla fırlatılır', async () => {
    mockedRpc.mockResolvedValue({ data: null, error: { message: 'bulunamadi' } } as never);
    await expect(fetchAdminOrgUsage('yok')).rejects.toThrow('bulunamadi');
  });
});
```

- [ ] **Step 7: Api testini koş, RED olduğunu gör**

Run (apps/web içinde): `npm run test -- --run tests/features/platform-admin-api.test.ts`
Expected: FAIL — `The requested module '/src/features/platform-admin/api.ts' does not provide an
export named 'fetchAdminAuditList'`.

- [ ] **Step 8: `api.ts` — ithal satırı (eski → yeni)**

`apps/web/src/features/platform-admin/api.ts` satır 1-4, **eski:**

```ts
import type { FeatureKey } from '@shared/features';
import type { SupportCategory, SupportPriority, SupportStatus, SupportSide } from '@shared/support';
import { supabase } from '../../lib/supabase';
import { edgeErrorCode } from '../shared/edge-error';
```

**yeni:**

```ts
import type { AuditAction } from '@shared/audit-actions';
import type { FeatureKey } from '@shared/features';
import type { SupportCategory, SupportPriority, SupportStatus, SupportSide } from '@shared/support';
import { supabase } from '../../lib/supabase';
import { edgeErrorCode } from '../shared/edge-error';
```

- [ ] **Step 9: `api.ts` — `platformAdminKeys`'e G39 anahtarlarını EKLE (eski → yeni)**

`apps/web/src/features/platform-admin/api.ts`, `platformAdminKeys` nesnesinin SON üç satırı
(`support` / `supportTicket` / kapanış `};`), **eski:**

```ts
  // G37 (destek modülü, Task 5) — filtreye göre ayrı anahtar (requests kalıbı);
  // detay anahtarı ticket id'li; kök invalidate ikisini de kapsar.
  support: (filtre: string) => ['platform-admin', 'support', filtre] as const,
  supportTicket: (id: string) => ['platform-admin', 'support-ticket', id] as const,
};
```

**yeni:**

```ts
  // G37 (destek modülü, Task 5) — filtreye göre ayrı anahtar (requests kalıbı);
  // detay anahtarı ticket id'li; kök invalidate ikisini de kapsar.
  support: (filtre: string) => ['platform-admin', 'support', filtre] as const,
  supportTicket: (id: string) => ['platform-admin', 'support-ticket', id] as const,
  // G39 Task 3 (spec §7.1) — denetim görüntüleyici. Anahtar filtre NESNESİNİ
  // taşır (`requests`/`support` kalıbı: filtre başına ayrı anahtar, kök
  // `root()` invalidate hepsini TEK çağrıda kapsar). TanStack queryKey'i
  // yapısal olarak hash'ler — nesne anahtar GÜVENLİDİR (alan sırası önemsiz).
  // /admin/audit ekranı (Task 4) ve okul detayının işlem geçmişi sekmesi
  // (Task 5) AYNI anahtar ailesini kullanır.
  auditList: (filtre: AdminAuditFiltre) => ['platform-admin', 'audit-list', filtre] as const,
  // G39 Task 3 (spec §7.3) — okul detayının "Kullanım" sekmesi.
  usage: (orgId: string) => ['platform-admin', 'usage', orgId] as const,
};
```

> Yukarıdaki `audit: (id: string) => ['platform-admin', 'audit', id]` satırına **DOKUNULMAZ**:
> tek tüketicisi `detail.tsx`'in `auditQuery`'sidir ve o dosya Task 5'in kapsamındadır. Anahtar
> orada, tüketicisiyle AYNI commit'te silinir (Task 5 Step 18).

- [ ] **Step 10: `api.ts` — G39 bölümünü dosyanın SONUNA ekle**

`apps/web/src/features/platform-admin/api.ts`, dosyanın son fonksiyonu olan
`markAdminSupportTicketRead`'in kapanış `}` satırından SONRA ekle:

```ts

// ── G39 (denetim + kullanım, docs/plans/39-denetim-kullanim.md; spec §7.1/§7.3)
// — panelin denetim görüntüleyicisi + okul kullanım kartı. Bu İKİ yüzey
// platform-admin EF'inden DEĞİL DOĞRUDAN `supabase.rpc`'den beslenir (spec
// K10): iş kuralı zaten DEFINER RPC'nin İÇİNDEDİR, EF'in ekleyeceği tek şey
// fazladan bir ağ atlaması olurdu. Bu yüzden hata yolu da `edgeErrorCode`
// DEĞİL ham `error.message`'tır (privacy/api.ts `fetchAuditEntries` kalıbı
// AYNEN) — `mapPlatformAdminError` `includes` ile çalıştığından PostgREST'in
// literali sarmalaması sorun ÇIKARMAZ. ──

export type AdminAuditKapsam = 'tumu' | 'platform' | 'okul';

export interface AdminAuditFiltre {
  kapsam: AdminAuditKapsam;
  organizationId: string | null;
  islem: string | null;
  baslangic: string | null;
  bitis: string | null;
}

export interface AdminAuditRow {
  id: number;
  createdAt: string;
  organizationId: string | null;
  okulAd: string | null;
  action: AuditAction;
  entityType: string | null;
  entityId: string | null;
  aktorEmail: string | null;
  destekOturumuId: string | null;
  ip: string | null;
}

// RPC'nin ham (snake_case) satırı — DIŞA AKTARILMAZ (privacy/api.ts'teki
// `AuditEntriesQueryRow` kalıbı). `diff` ve `aktor_ad` BİLEREK YOK: RPC bu iki
// kolonu HİÇ döndürmez (spec §7.1 — korelasyon dalının çocuk/sağlık diff'leri
// ağ yanıtına bile inmez, aktör adı yeni bir PII açmaz).
interface AdminAuditQueryRow {
  id: number;
  created_at: string;
  organization_id: string | null;
  okul_ad: string | null;
  action: AuditAction;
  entity_type: string | null;
  entity_id: string | null;
  aktor_email: string | null;
  destek_oturumu_id: string | null;
  ip: string | null;
  daha_var: boolean;
}

export interface AdminAuditPage {
  rows: AdminAuditRow[];
  dahaVar: boolean;
}

// Dönen dizi boşsa dahaVar = false (savunma derinliği); dolu iken her satırın
// `daha_var`ı EŞİTTİR (RPC gövdesi sabit bir alt-sorgu değeri döner) — son
// satırdan okumak yeterli (get_audit_entries kalıbı AYNEN).
export async function fetchAdminAuditList(
  filtre: AdminAuditFiltre,
  imlec?: number,
): Promise<AdminAuditPage> {
  const { data, error } = await supabase.rpc('admin_list_audit', {
    p: {
      kapsam: filtre.kapsam,
      organization_id: filtre.organizationId,
      islem: filtre.islem,
      baslangic: filtre.baslangic,
      bitis: filtre.bitis,
      imlec: imlec ?? null,
    },
  });
  if (error) throw new Error(error.message);
  const rows = (data as AdminAuditQueryRow[] | null) ?? [];
  if (rows.length === 0) return { rows: [], dahaVar: false };
  return {
    rows: rows.map((row) => ({
      id: row.id,
      createdAt: row.created_at,
      organizationId: row.organization_id,
      okulAd: row.okul_ad,
      action: row.action,
      entityType: row.entity_type,
      entityId: row.entity_id,
      aktorEmail: row.aktor_email,
      destekOturumuId: row.destek_oturumu_id,
      ip: row.ip,
    })),
    dahaVar: rows[rows.length - 1].daha_var,
  };
}

export interface AdminOrgUsage {
  sonGiris: string | null;
  sonIslem: string | null;
  aktifPersonel: number;
  aktifVeli: number;
  cocuk: number;
  planVar: boolean;
  // YALNIZ `planVar` true iken anlamlıdır; null = plan GERÇEKTEN sınırsız
  // (ör. enterprise) — "bilinmiyor" DEĞİL (spec §7.3).
  cocukLimit: number | null;
  son30g: {
    yoklamaGunu: number;
    gunlukRapor: number;
    duyuru: number;
    fatura: number;
    destekTalebi: number;
  };
}

// RPC'nin ham jsonb gövdesi — DIŞA AKTARILMAZ.
interface AdminOrgUsageQueryRow {
  son_giris: string | null;
  son_islem: string | null;
  aktif_personel: number;
  aktif_veli: number;
  cocuk: number;
  plan_var: boolean;
  cocuk_limit: number | null;
  son_30g: {
    yoklama_gunu: number;
    gunluk_rapor: number;
    duyuru: number;
    fatura: number;
    destek_talebi: number;
  };
}

export async function fetchAdminOrgUsage(orgId: string): Promise<AdminOrgUsage> {
  const { data, error } = await supabase.rpc('admin_get_org_usage', { p_org: orgId });
  if (error) throw new Error(error.message);
  const row = data as unknown as AdminOrgUsageQueryRow;
  return {
    sonGiris: row.son_giris,
    sonIslem: row.son_islem,
    aktifPersonel: row.aktif_personel,
    aktifVeli: row.aktif_veli,
    cocuk: row.cocuk,
    planVar: row.plan_var,
    cocukLimit: row.cocuk_limit,
    son30g: {
      yoklamaGunu: row.son_30g.yoklama_gunu,
      gunlukRapor: row.son_30g.gunluk_rapor,
      duyuru: row.son_30g.duyuru,
      fatura: row.son_30g.fatura,
      destekTalebi: row.son_30g.destek_talebi,
    },
  };
}
```

- [ ] **Step 11: Api testini koş, GREEN**

Run (apps/web içinde): `npm run test -- --run tests/features/platform-admin-api.test.ts`
Expected: PASS (11/11).

- [ ] **Step 12: `platform-admin-messages.test.ts` — YENİ G39 describe'ı ekle (RED)**

`apps/web/tests/features/platform-admin-messages.test.ts` — dosyaya YALNIZ EKLEME yapılır;
mevcut testlerin (`'işlem geçmişi aksiyon etiketleri RPC kataloğunu kapsar'` ve `'işlem
geçmişi etiketleri 5 support_ticket.* aksiyonunu kapsar'`) hiçbiri DEĞİŞMEZ — dayandıkları
`detay.islemGecmisi.aksiyonEtiketi` sözlüğü bu görevde YERİNDE kalır, Task 5'te tüketicisiyle
birlikte kalkar ve o testler orada yaprak sözlüğe döner.

Dosyanın SONUNA ekle:

```ts

describe('PLATFORM_ADMIN_METIN — G39 denetim + kullanım (spec §7.2/§7.3)', () => {
  it('kabuk 6. nav etiketi ve detay 5. sekme etiketi tanımlı', () => {
    expect(PLATFORM_ADMIN_METIN.kabuk.denetim).toBe('Denetim');
    expect(PLATFORM_ADMIN_METIN.detay.sekmeler.kullanim).toBe('Kullanım');
  });

  it('denetim sözlüğü: filtre + 6 sütun + 4 durum metni tam', () => {
    const d = PLATFORM_ADMIN_METIN.denetim;
    expect(d.baslik).toBeTruthy();
    expect(d.aciklama).toBeTruthy();
    for (const anahtar of ['kapsam', 'kapsamTumu', 'kapsamPlatform', 'islem', 'islemTumu', 'baslangic', 'bitis'] as const) {
      expect(d.filtre[anahtar]).toBeTruthy();
    }
    for (const anahtar of ['tarih', 'okul', 'islem', 'yapan', 'kayitTuru', 'ip'] as const) {
      expect(d.sutun[anahtar]).toBeTruthy();
    }
    expect(d.platformSatiri).toBeTruthy();
    expect(d.oturumPili).toBeTruthy();
    expect(d.dahaFazla).toBeTruthy();
    expect(d.bos).toBeTruthy();
    expect(d.hata).toBeTruthy();
    expect(d.yetkisiz).toBeTruthy();
  });

  it('tümünü kapat: onay etiketi SABİT ve sonuç/sıfır dalları ayrı', () => {
    const t = PLATFORM_ADMIN_METIN.denetim.tumunuKapat;
    expect(t.dugme).toBeTruthy();
    expect(t.baslik).toBeTruthy();
    expect(t.aciklama).toBeTruthy();
    expect(t.onayla).toBe('Evet, tümünü kapat');
    expect(t.sonuc(3)).toContain('3');
    expect(t.sifir).not.toBe(t.sonuc(0));
  });

  it('kullanım sözlüğü: üst kartlar + 5 li son 30 gün sayacı', () => {
    const k = PLATFORM_ADMIN_METIN.kullanim;
    expect(k.sonGiris).toBeTruthy();
    expect(k.sonIslem).toBeTruthy();
    expect(k.cocukLimit).toBeTruthy();
    expect(k.hic).toBeTruthy();
    expect(k.son30g.baslik).toBeTruthy();
    for (const anahtar of ['yoklamaGunu', 'gunlukRapor', 'duyuru', 'fatura', 'destekTalebi'] as const) {
      expect(k.son30g[anahtar]).toBeTruthy();
    }
  });
});
```

- [ ] **Step 13: Mesaj testini koş, RED olduğunu gör**

Run (apps/web içinde): `npm run test -- --run tests/features/platform-admin-messages.test.ts`
Expected: FAIL — YALNIZ yeni G39 describe'ının 4 testi `undefined` üzerinde patlar
(`PLATFORM_ADMIN_METIN.kabuk.denetim` / `.denetim` / `.kullanim` henüz yok). Mevcut
`aksiyonEtiketi` testleri PASS kalır (sözlük bu görevde silinmiyor).

- [ ] **Step 14: `messages.ts` — `kabuk.denetim` (eski → yeni)**

`apps/web/src/features/platform-admin/messages.ts` satır 129-132, **eski:**

```ts
    // G37 (destek modülü) — Task 8 nav 5. öğesi.
    destek: 'Destek',
    kimlikPili: 'Platform Yönetimi',
    menuAc: 'Menüyü aç',
```

**yeni:**

```ts
    // G37 (destek modülü) — Task 8 nav 5. öğesi.
    destek: 'Destek',
    // G39 (denetim görüntüleyici, Task 3) — nav'ın 6. ve SON öğesi; rota
    // (/admin/audit) Task 4'te router.tsx'e bağlanır (ölü link yasağı).
    denetim: 'Denetim',
    kimlikPili: 'Platform Yönetimi',
    menuAc: 'Menüyü aç',
```

- [ ] **Step 15: `messages.ts` — `detay.sekmeler.kullanim` (eski → yeni)**

`apps/web/src/features/platform-admin/messages.ts` satır 173-178, **eski:**

```ts
    sekmeler: {
      ozet: 'Özet',
      abonelik: 'Abonelik',
      personel: 'Personel',
      islemGecmisi: 'İşlem Geçmişi',
    },
```

**yeni:**

```ts
    sekmeler: {
      ozet: 'Özet',
      abonelik: 'Abonelik',
      personel: 'Personel',
      islemGecmisi: 'İşlem Geçmişi',
      // G39 (Task 3) — 5. sekme; içeriğini Task 5 (KullanimSekmesi) bağlar.
      kullanim: 'Kullanım',
    },
```

- [ ] **Step 16: `messages.ts` — `denetim` + `kullanim` sözlüklerini ekle**

`apps/web/src/features/platform-admin/messages.ts`, `destek: { … }` bloğunu kapatan `  },`
satırı ile dosyanın `} as const;` satırı (415) ARASINA ekle:

```ts
  // ── G39 (denetim görüntüleyici, docs/plans/39-denetim-kullanim.md; spec
  // §7.2) — /admin/audit ekranı + okul detayının işlem geçmişi sekmesi AYNI
  // bileşeni (AuditListesi) kullanır, bu yüzden metinler TEK sözlükte. ──
  denetim: {
    baslik: 'Denetim Kayıtları',
    aciklama: 'Platform işlemleri ve destek oturumlarında yapılan eylemler.',
    filtre: {
      kapsam: 'Kapsam',
      kapsamTumu: 'Tümü',
      kapsamPlatform: 'Platform (okulsuz)',
      islem: 'İşlem türü',
      islemTumu: 'Tüm işlemler',
      baslangic: 'Başlangıç tarihi',
      bitis: 'Bitiş tarihi',
    },
    sutun: {
      tarih: 'Tarih',
      okul: 'Okul',
      islem: 'İşlem',
      yapan: 'Yapan',
      kayitTuru: 'Kayıt türü',
      ip: 'IP',
    },
    // Okul sütununda `organizationId` null olan satırlar için (plan kataloğu
    // güncellemesi gibi okulsuz platform işlemleri).
    platformSatiri: 'Platform',
    // Accent pil (kimlik etiketi — semantic tone ALMAZ, §9.4): satır bir
    // destek oturumu penceresinde yapılmışsa görünür.
    oturumPili: 'Destek oturumu',
    dahaFazla: 'Daha fazla göster',
    bos: 'Bu filtreye uyan denetim kaydı yok.',
    hata: 'Denetim kayıtları yüklenemedi',
    yetkisiz: 'Bu bölümü görme yetkin yok',
    tumunuKapat: {
      dugme: 'Tüm destek oturumlarını kapat',
      baslik: 'Tüm destek oturumları kapatılsın mı?',
      aciklama:
        'Açık olan bütün destek oturumları hemen sona erer. Devam eden bir inceleme varsa kesilir.',
      onayla: 'Evet, tümünü kapat',
      sonuc: (adet: number) => `${adet} destek oturumu kapatıldı.`,
      sifir: 'Açık destek oturumu yok.',
    },
  },
  // ── G39 (kullanım kartı, spec §7.3) — okul detayının 5. sekmesi. ──
  kullanim: {
    sonGiris: 'Son giriş',
    sonIslem: 'Son işlem',
    cocukLimit: 'Öğrenci / limit',
    son30g: {
      baslik: 'Son 30 gün',
      yoklamaGunu: 'Yoklama alınan gün',
      gunlukRapor: 'Günlük rapor',
      duyuru: 'Duyuru',
      fatura: 'Fatura',
      destekTalebi: 'Destek talebi',
    },
    // `son_giris`/`son_islem` null iken (hiç giriş yapılmamış / hiç işlem
    // yok) gösterilen nötr yedek — `planYok` ile AYNI tire.
    hic: '—',
  },
```

- [ ] **Step 17: Mesaj testini koş, GREEN**

Run (apps/web içinde): `npm run test -- --run tests/features/platform-admin-messages.test.ts`
Expected: PASS (tamamı — yeni G39 describe'ı dahil; mevcut `aksiyonEtiketi` testleri
DEĞİŞMEDEN yeşil kalır).

- [ ] **Step 18: Hedefli testler**

Run (apps/web içinde):
`npm run test -- --run tests/features/platform-admin-messages.test.ts tests/features/platform-admin-api.test.ts tests/features/audit-etiketler-yaprak.test.ts tests/features/audit-etiketleri.test.ts tests/routes/settings-privacy.test.tsx tests/routes/admin-org-detail.test.tsx`
Expected: tamamı PASS. Son dosya (`admin-org-detail.test.tsx`) BU GÖREVDE DEĞİŞMEZ ve yeşil
kalır — kanıtı: bu görev `fetchOrgAudit`/`platformAdminKeys.audit`/`aksiyonEtiketi`'nin
hiçbirine dokunmaz.

> EF bekçileri (`tests/ef-cors-guard.test.ts`, `tests/functions`) bu görevde KOŞULMAZ —
> `list_audit` action'ı Task 1'de, DROP ile aynı commit'te silindi ve orada doğrulandı.

- [ ] **Step 19: Görev sonu doğrulama kapısı — DÖRDÜ DE YEŞİL**

Sıra bağlayıcıdır; herhangi biri kırmızıysa görev BİTMEMİŞTİR.

1. Run (apps/web içinde): `npm run test -- --run`
   Expected: TAM paket yeşil. Bu görev yalnız EKLEME yapar (yeni yaprak modül + api/messages
   genişlemesi + 3 test dosyası); silinen sembol YOK, dolayısıyla mevcut hiçbir test kırılmaz.
2. Run (apps/web içinde): `npm run lint`
   Expected: 0 hata (yeni `features/audit/` dizini + yeni testler dahil).
3. Run (apps/web içinde): `npm run build`
   Expected: `tsc --noEmit` + `vite build` başarılı.
4. Run (apps/web içinde): `npm run check:bundle`
   Expected: entry ≤ 260 KB. Yaprak sözlük taşıması `PRIVACY_METIN`i panel chunk'ından uzak
   tutar; giriş paketi bu görevde pratikte DEĞİŞMEZ (taban 230.92 KB — ölçülen değer rapora
   yazılır).

- [ ] **Step 20: Commit**

```bash
git add apps/web/src/features/audit/etiketler.ts apps/web/src/features/privacy/audit-etiketleri.ts apps/web/src/features/platform-admin/api.ts apps/web/src/features/platform-admin/messages.ts apps/web/tests/features/audit-etiketler-yaprak.test.ts apps/web/tests/features/platform-admin-api.test.ts apps/web/tests/features/platform-admin-messages.test.ts
git commit -m "feat(denetim): etiket sozlugu yaprak module tasindi + panel denetim/kullanim api katmani (G39 Task 3)

audit etiketleri features/audit/etiketler.ts'e tasindi (privacy yolu yalniz
re-export, uc mevcut ithalatci degismedi); platform-admin api'ye
admin_list_audit / admin_get_org_usage dogrudan-RPC yuzeyi + auditList/usage
query anahtarlari eklendi; messages'a denetim/kullanim sozlukleri ve
kabuk.denetim / sekmeler.kullanim etiketleri geldi. Silme YOK — eski
fetchOrgAudit / platformAdminKeys.audit / islemGecmisi sozlugu tuketicisiyle
ayni commit'te (Task 5) kalkar.

Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>"
```

---

### Task 4: `AuditListesi` + `/admin/audit` rotası + nav 6. öğe + "Tüm destek oturumlarını kapat"

**Files:**
- Create: `apps/web/src/features/platform-admin/components/audit-listesi.tsx`,
  `apps/web/src/routes/admin/audit.tsx`,
  `apps/web/tests/routes/admin-audit.test.tsx`
- Modify: `apps/web/src/routes/router.tsx` (lazy `/admin/audit` + rota satırı),
  `apps/web/src/components/layout/admin-shell.tsx` (nav 6. öğe + `ScrollText` ithali),
  `apps/web/tests/components/admin-shell.test.tsx` (6 nav öğesi)

**Interfaces:**
- Consumes (hepsi MEVCUT — bu görev hiçbirini DEĞİŞTİRMEZ):
  - Task 3'ün ürettiği `AdminAuditFiltre`, `AdminAuditRow`, `AdminAuditPage`,
    `fetchAdminAuditList`, `platformAdminKeys.auditList`, `PLATFORM_ADMIN_METIN.denetim`,
    `PLATFORM_ADMIN_METIN.kabuk.denetim`.
  - Task 1'in ürettiği `PLATFORM_AUDIT_ACTIONS` (`@shared/audit-actions`, 19 anahtar) —
    `AUDIT_ACTIONS` dizisi DEĞER olarak İTHAL EDİLMEZ.
  - Task 3'ün taşıdığı `AUDIT_ISLEM_ETIKETLERI`, `kayitTuruEtiketi`
    (`features/audit/etiketler`).
  - `fetchAdminOrganizations`, `platformAdminKeys.organizations()`,
    `mapPlatformAdminError` (mevcut).
  - `endAllSupportSessions()` (`features/support-session/api`, G38 Task 4) +
    `mapSupportSessionError` (`features/support-session/messages`).
  - `formatDestekZamani` (`features/support/zaman.ts` — YAPRAK modül; panelin
    `routes/admin/support/index.tsx` ekranı ZATEN bu biçimleyiciyi tüketiyor, ikinci
    kopya AÇILMAZ).
  - UI: `Button`, `Input`, `Label`, `Select*`, `Skeleton`, `EmptyState`,
    `UnauthorizedState`, `PageHeader`, `ConfirmDialog`, `toast`, `ROZET_BICIM`, `cn`.
- Produces:
  - `export function AuditListesi({ organizationId }: AuditListesiProps)` +
    `export interface AuditListesiProps { organizationId?: string }`
    (`features/platform-admin/components/audit-listesi.tsx`) — Task 5 AYNEN tüketir.
  - `export default function AdminAuditPage()` (`routes/admin/audit.tsx`), `/admin/audit` rotası,
    `NAV_OGELERI`'nin 6. öğesi.
- **Bu görevde eklenen arayüzler (iskelette yoktu):**
  1. Modül-yerel sentineller `SENTINEL_TUMU = '__tumu__'` ve `SENTINEL_PLATFORM = '__platform__'`
     (audit-listesi.tsx, dışa AKTARILMAZ). İskelet yalnız `__tumu__`'yü sayıyor; kapsam
     Select'inin ÜÇ dalı (Tümü / Platform / bir okul) olduğu için Radix'in boş-string
     yasağını aşan İKİNCİ bir sentinel zorunlu.
  2. `AuditListesiProps` arayüz adı (iskelet yalnız satır-içi tip veriyor) — dışa aktarılır ki
     Task 5 `import type` ile bağlanabilsin.

> **Bu görev de hiçbir sembolü SİLMEZ** — yalnız iki yeni dosya + iki mevcut dosyaya ekleme
> yapar. `detail.tsx` ve `admin-org-detail.test.tsx` DEĞİŞMEDEN yeşil kalır; görev sonunda
> `npm run build` + tam `npm run test` + `npm run check:bundle` ÜÇÜ DE YEŞİLDİR.

- [ ] **Step 1: Ekran testini yaz (RED)**

`apps/web/tests/routes/admin-audit.test.tsx` (yeni dosya):

```tsx
// apps/web/tests/routes/admin-audit.test.tsx — /admin/audit denetim
// görüntüleyici (G39 Task 4, docs/plans/39-denetim-kullanim.md; spec §7.2).
// Kalıp admin-dashboard.test.tsx AYNEN (createMemoryRouter + api modülü
// importOriginal + hedefli vi.fn() override); Radix Select ile etkileşim
// settings-privacy.test.tsx:1278-1281'deki kalıptır (trigger → listbox →
// option). jsdom pointer-capture/scrollIntoView polyfill'leri Radix Select
// için ZORUNLU (admin-org-detail.test.tsx başlığındaki AYNI gerekçe).
if (!window.HTMLElement.prototype.hasPointerCapture) {
  window.HTMLElement.prototype.hasPointerCapture = () => false;
}
if (!window.HTMLElement.prototype.releasePointerCapture) {
  window.HTMLElement.prototype.releasePointerCapture = () => {};
}
if (!window.HTMLElement.prototype.setPointerCapture) {
  window.HTMLElement.prototype.setPointerCapture = () => {};
}
if (!window.HTMLElement.prototype.scrollIntoView) {
  window.HTMLElement.prototype.scrollIntoView = () => {};
}

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider } from 'react-router';
import type { AdminAuditRow, AdminOrganizationRow } from '../../src/features/platform-admin/api';

vi.mock('../../src/features/platform-admin/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/platform-admin/api')>();
  return { ...actual, fetchAdminAuditList: vi.fn(), fetchAdminOrganizations: vi.fn() };
});
vi.mock('../../src/features/support-session/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/support-session/api')>();
  return { ...actual, endAllSupportSessions: vi.fn() };
});

import { fetchAdminAuditList, fetchAdminOrganizations } from '../../src/features/platform-admin/api';
import { endAllSupportSessions } from '../../src/features/support-session/api';
import { createQueryClient } from '../../src/lib/query';
import { PLATFORM_ADMIN_METIN } from '../../src/features/platform-admin/messages';
import { AUDIT_ISLEM_ETIKETLERI } from '../../src/features/audit/etiketler';
import { Toaster } from '../../src/components/ui/toast';
import AdminAuditPage from '../../src/routes/admin/audit';

const mockedListe = vi.mocked(fetchAdminAuditList);
const mockedOkullar = vi.mocked(fetchAdminOrganizations);
const mockedKapatTumu = vi.mocked(endAllSupportSessions);
const D = PLATFORM_ADMIN_METIN.denetim;

function satir(overrides: Partial<AdminAuditRow> = {}): AdminAuditRow {
  return {
    id: 900,
    createdAt: '2026-08-26T09:30:00Z',
    organizationId: 'org-1',
    okulAd: 'Yıldız Anaokulu',
    action: 'org.suspended',
    entityType: 'organization',
    entityId: 'org-1',
    aktorEmail: 'admin@platform.test',
    destekOturumuId: null,
    ip: null,
    ...overrides,
  };
}

function okul(overrides: Partial<AdminOrganizationRow> = {}): AdminOrganizationRow {
  return {
    organizationId: 'org-1',
    organizationName: 'Yıldız Anaokulu',
    organizationStatus: 'active',
    planCode: 'trial',
    planName: 'Deneme',
    subscriptionStatus: 'trialing',
    currentPeriodEnd: '2026-09-01T00:00:00Z',
    featureOverrides: {},
    childCount: 10,
    staffCount: 3,
    upgradeRequested: false,
    ...overrides,
  };
}

function renderPage() {
  const router = createMemoryRouter([{ path: '/admin/audit', element: <AdminAuditPage /> }], {
    initialEntries: ['/admin/audit'],
  });
  return render(
    <QueryClientProvider client={createQueryClient()}>
      <RouterProvider router={router} />
      <Toaster />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  vi.resetAllMocks();
  mockedOkullar.mockResolvedValue([okul()]);
});

describe('AdminAuditPage — dört durum', () => {
  it('yükleniyor: iskelet var, tablo yok', () => {
    mockedListe.mockReturnValue(new Promise(() => {}));
    const { container } = renderPage();
    expect(container.querySelector('.animate-pulse')).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it('boş: filtreye uyan kayıt yok metni görünür', async () => {
    mockedListe.mockResolvedValue({ rows: [], dahaVar: false });
    renderPage();
    expect(await screen.findByText(D.bos)).toBeInTheDocument();
  });

  it('hata: başlık + tekrar dene → tıklanınca yeniden dener', async () => {
    mockedListe.mockRejectedValueOnce(new Error('bilinmeyen'));
    const user = userEvent.setup();
    renderPage();

    // createQueryClient()'ın retry:1'i + üstel geri çekilmesi yüzünden hata
    // durumuna geçiş ~1sn sürebilir (admin-dashboard.test.tsx İLE AYNI 3sn kalıbı).
    const tekrarDene = await screen.findByRole(
      'button',
      { name: PLATFORM_ADMIN_METIN.hata.tekrarDene },
      { timeout: 3000 },
    );
    expect(screen.getByText(D.hata)).toBeInTheDocument();

    mockedListe.mockResolvedValue({ rows: [satir()], dahaVar: false });
    await user.click(tekrarDene);
    expect(await screen.findByText('Yıldız Anaokulu')).toBeInTheDocument();
  });

  it('yetkisiz: RPC yetkisiz kodu UnauthorizedState e döner (hata kutusu DEĞİL)', async () => {
    mockedListe.mockRejectedValue(new Error('yetkisiz'));
    renderPage();

    expect(await screen.findByText(D.yetkisiz, undefined, { timeout: 3000 })).toBeInTheDocument();
    expect(screen.queryByText(D.hata)).not.toBeInTheDocument();
  });
});

describe('AdminAuditPage — tablo', () => {
  it('okulsuz satır "Platform" yazar, destek oturumu satırı accent pil taşır', async () => {
    mockedListe.mockResolvedValue({
      rows: [
        satir({ id: 900, organizationId: null, okulAd: null, action: 'plan.catalog_updated', ip: '10.0.0.1' }),
        satir({ id: 899, action: 'child.updated', destekOturumuId: 'ses-1', ip: '10.0.0.2' }),
      ],
      dahaVar: false,
    });
    renderPage();

    expect(await screen.findByText(D.platformSatiri)).toBeInTheDocument();
    expect(screen.getByText(AUDIT_ISLEM_ETIKETLERI['plan.catalog_updated'])).toBeInTheDocument();
    expect(screen.getByText(D.oturumPili)).toBeInTheDocument();
    expect(screen.getByText('10.0.0.2')).toBeInTheDocument();
  });

  it('IP boş satırda tire gösterilir (okul kullanıcısının IP si platforma açılmaz)', async () => {
    mockedListe.mockResolvedValue({ rows: [satir({ ip: null, aktorEmail: null })], dahaVar: false });
    renderPage();

    await screen.findByText('Yıldız Anaokulu');
    expect(screen.getAllByText(PLATFORM_ADMIN_METIN.planYok).length).toBeGreaterThanOrEqual(2);
  });
});

describe('AdminAuditPage — filtreler', () => {
  it('tarih filtresi RPC ye baslangic olarak geçer', async () => {
    mockedListe.mockResolvedValue({ rows: [], dahaVar: false });
    const user = userEvent.setup();
    renderPage();

    const baslangicAlani = await screen.findByLabelText(D.filtre.baslangic);
    await user.type(baslangicAlani, '2026-08-01');

    await waitFor(() =>
      expect(mockedListe).toHaveBeenCalledWith(
        expect.objectContaining({ baslangic: '2026-08-01' }),
      ),
    );
  });

  it('işlem filtresi seçilince islem alanı dolar', async () => {
    mockedListe.mockResolvedValue({ rows: [], dahaVar: false });
    const user = userEvent.setup();
    renderPage();

    const islemTetikleyici = await screen.findByRole('combobox', { name: D.filtre.islem });
    await user.click(islemTetikleyici);
    const listbox = await screen.findByRole('listbox');
    await user.click(within(listbox).getByRole('option', { name: AUDIT_ISLEM_ETIKETLERI['org.suspended'] }));

    await waitFor(() =>
      expect(mockedListe).toHaveBeenCalledWith(expect.objectContaining({ islem: 'org.suspended' })),
    );
  });

  it('kapsam: Platform seçilince kapsam=platform, okul seçilince kapsam=okul + organizationId', async () => {
    mockedListe.mockResolvedValue({ rows: [], dahaVar: false });
    const user = userEvent.setup();
    renderPage();

    const kapsamTetikleyici = await screen.findByRole('combobox', { name: D.filtre.kapsam });
    await user.click(kapsamTetikleyici);
    await user.click(within(await screen.findByRole('listbox')).getByRole('option', { name: D.filtre.kapsamPlatform }));

    await waitFor(() =>
      expect(mockedListe).toHaveBeenCalledWith(
        expect.objectContaining({ kapsam: 'platform', organizationId: null }),
      ),
    );

    await user.click(screen.getByRole('combobox', { name: D.filtre.kapsam }));
    await user.click(within(await screen.findByRole('listbox')).getByRole('option', { name: 'Yıldız Anaokulu' }));

    await waitFor(() =>
      expect(mockedListe).toHaveBeenCalledWith(
        expect.objectContaining({ kapsam: 'okul', organizationId: 'org-1' }),
      ),
    );
  });
});

describe('AdminAuditPage — birikimli sayfalama', () => {
  it('dahaVar true iken düğme görünür; tıklanınca imleç son satırın id si olur ve satırlar BİRİKİR', async () => {
    mockedListe
      .mockResolvedValueOnce({ rows: [satir({ id: 900 }), satir({ id: 899, okulAd: 'Papatya Anaokulu' })], dahaVar: true })
      .mockResolvedValueOnce({ rows: [satir({ id: 898, okulAd: 'Menekşe Anaokulu' })], dahaVar: false });
    const user = userEvent.setup();
    renderPage();

    const dahaFazla = await screen.findByRole('button', { name: D.dahaFazla });
    await user.click(dahaFazla);

    expect(await screen.findByText('Menekşe Anaokulu')).toBeInTheDocument();
    expect(screen.getByText('Papatya Anaokulu')).toBeInTheDocument();
    expect(mockedListe).toHaveBeenLastCalledWith(expect.objectContaining({ kapsam: 'tumu' }), 899);
    await waitFor(() => expect(screen.queryByRole('button', { name: D.dahaFazla })).not.toBeInTheDocument());
  });
});

describe('AdminAuditPage — tüm destek oturumlarını kapat', () => {
  it('onay diyaloğundan sonra RPC çağrılır ve sonuç toast ı basılır', async () => {
    mockedListe.mockResolvedValue({ rows: [], dahaVar: false });
    mockedKapatTumu.mockResolvedValue(2);
    const user = userEvent.setup();
    renderPage();

    await user.click(await screen.findByRole('button', { name: D.tumunuKapat.dugme }));
    expect(await screen.findByText(D.tumunuKapat.baslik)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: D.tumunuKapat.onayla }));

    await waitFor(() => expect(mockedKapatTumu).toHaveBeenCalledTimes(1));
    expect(await screen.findByText(D.tumunuKapat.sonuc(2))).toBeInTheDocument();
  });

  it('açık oturum yoksa (0) ayrı bir toast basılır', async () => {
    mockedListe.mockResolvedValue({ rows: [], dahaVar: false });
    mockedKapatTumu.mockResolvedValue(0);
    const user = userEvent.setup();
    renderPage();

    await user.click(await screen.findByRole('button', { name: D.tumunuKapat.dugme }));
    await user.click(await screen.findByRole('button', { name: D.tumunuKapat.onayla }));

    expect(await screen.findByText(D.tumunuKapat.sifir)).toBeInTheDocument();
  });
});

describe('AuditListesi — okul detayı kipi (organizationId prop u)', () => {
  it('prop verildiğinde kapsam Select i GİZLİ, kapsam sabit okul, okul listesi sorgusu AÇILMAZ', async () => {
    mockedListe.mockResolvedValue({ rows: [], dahaVar: false });
    const { AuditListesi } = await import('../../src/features/platform-admin/components/audit-listesi');
    render(
      <QueryClientProvider client={createQueryClient()}>
        <AuditListesi organizationId="org-7" />
      </QueryClientProvider>,
    );

    await waitFor(() =>
      expect(mockedListe).toHaveBeenCalledWith(
        expect.objectContaining({ kapsam: 'okul', organizationId: 'org-7' }),
      ),
    );
    expect(screen.queryByRole('combobox', { name: D.filtre.kapsam })).not.toBeInTheDocument();
    expect(mockedOkullar).not.toHaveBeenCalled();
  });
});
```

- [ ] **Step 2: Ekran testini koş, RED olduğunu gör**

Run (apps/web içinde): `npm run test -- --run tests/routes/admin-audit.test.tsx`
Expected: FAIL — `Failed to resolve import "../../src/routes/admin/audit"` (dosya henüz yok).

- [ ] **Step 3: `AuditListesi` bileşenini yaz**

`apps/web/src/features/platform-admin/components/audit-listesi.tsx` (yeni dosya):

```tsx
import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { PLATFORM_AUDIT_ACTIONS, type AuditAction } from '@shared/audit-actions';
import { ROZET_BICIM } from '../../../components/ui/badge';
import { Button } from '../../../components/ui/button';
import { EmptyState } from '../../../components/ui/empty-state';
import { Input } from '../../../components/ui/input';
import { Label } from '../../../components/ui/label';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '../../../components/ui/select';
import { Skeleton } from '../../../components/ui/skeleton';
import { toast } from '../../../components/ui/toast';
import { UnauthorizedState } from '../../../components/ui/unauthorized-state';
import { cn } from '../../../lib/cn';
import {
  platformAdminKeys,
  fetchAdminAuditList,
  fetchAdminOrganizations,
  type AdminAuditFiltre,
  type AdminAuditKapsam,
  type AdminAuditRow,
} from '../api';
import { PLATFORM_ADMIN_METIN, mapPlatformAdminError } from '../messages';
import { AUDIT_ISLEM_ETIKETLERI, kayitTuruEtiketi } from '../../audit/etiketler';
import { formatDestekZamani } from '../../support/zaman';

// features/platform-admin/components/audit-listesi.tsx — G39 Task 4
// (docs/plans/39-denetim-kullanim.md; spec §7.2). İKİ yerde render edilir:
// /admin/audit (prop'suz — kapsam seçilebilir) ve okul detayının "İşlem
// Geçmişi" sekmesi (`organizationId` verilir — kapsam SABİT 'okul', okul
// seçici hiç çizilmez, okul listesi sorgusu HİÇ açılmaz).
//
// Kalıp `features/privacy/components/erisim-kayitlari.tsx` AYNEN: filtre
// çubuğu (`Input type="date"` ×2 — DatePicker bağımlılığı EKLENMEZ), Radix
// Select'in boş-string yasağını aşan sentinel değerler, "birikimli liste"
// sayfalaması (ilk sayfa `useQuery`, sonrakiler react-query ÖNBELLEĞİNİN
// DIŞINDA doğrudan `fetchAdminAuditList` çağrısıyla `ekSatirlar` state'ine
// EKLENİR — queryKey yalnız filtreyi taşır, imleci DEĞİL).
//
// TEK bilinçli sapma (spec §7.2 AYNEN): `usePermission` KULLANILMAZ. Platform
// admin'in okul üyeliği olmayabilir; `can()` o durumda HER izni false döndürür
// ve ekran kendi kendini yetkisiz ilan ederdi. Yetkisiz durumu TEK gerçek
// kaynaktan — RPC'nin `yetkisiz` hatasından — türetilir.
//
// "İşlem türü" seçeneklerinin kaynağı `PLATFORM_AUDIT_ACTIONS` (19 anahtar);
// 103 anahtarlık `AUDIT_ACTIONS` dizisi DEĞER olarak İTHAL EDİLMEZ (spec §7.1
// chunk kuralı). Etiketler yaprak sözlükten (features/audit/etiketler.ts).

// Radix Select `value=""` KABUL ETMEZ (boş string "temizle" anlamına gelir) —
// iki seçicinin de "Tümü" dalı sentinel bir dize taşır. Kapsam seçicisinin
// üçüncü dalı (okul id'si) gerçek bir uuid olduğundan sentinel'lerle asla
// çakışmaz.
const SENTINEL_TUMU = '__tumu__';
const SENTINEL_PLATFORM = '__platform__';

const ISLEM_SECENEKLERI: AuditAction[] = [...PLATFORM_AUDIT_ACTIONS].sort((a, b) =>
  AUDIT_ISLEM_ETIKETLERI[a].localeCompare(AUDIT_ISLEM_ETIKETLERI[b], 'tr'),
);

const D = PLATFORM_ADMIN_METIN.denetim;
const BASLIK_HUCRESI = 'h-11 px-4 text-caption font-semibold text-natural-text-muted';
const HUCRE = 'h-11 px-4 text-body text-natural-text';

export interface AuditListesiProps {
  /** Verilirse ekran okul kipine geçer: kapsam SABİT 'okul', seçici gizli. */
  organizationId?: string;
}

export function AuditListesi({ organizationId }: AuditListesiProps) {
  // Boş dizeyi "prop verilmedi" saymak: detail.tsx `id ?? ''` üretir.
  const okulKipi = organizationId ? organizationId : undefined;

  const [kapsamSecim, setKapsamSecim] = useState(SENTINEL_TUMU);
  const [islem, setIslem] = useState(SENTINEL_TUMU);
  const [baslangic, setBaslangic] = useState('');
  const [bitis, setBitis] = useState('');

  // "Daha fazla göster" ile biriken ek sayfalar — filtre değişince sıfırlanır.
  const [ekSatirlar, setEkSatirlar] = useState<AdminAuditRow[]>([]);
  const [ekDahaVar, setEkDahaVar] = useState<boolean | null>(null);
  const [dahaFazlaYukleniyor, setDahaFazlaYukleniyor] = useState(false);

  const islemDegeri = islem === SENTINEL_TUMU ? null : islem;
  const baslangicDegeri = baslangic || null;
  const bitisDegeri = bitis || null;

  const kapsam: AdminAuditKapsam = okulKipi
    ? 'okul'
    : kapsamSecim === SENTINEL_TUMU
      ? 'tumu'
      : kapsamSecim === SENTINEL_PLATFORM
        ? 'platform'
        : 'okul';
  const orgDegeri = okulKipi ?? (kapsam === 'okul' ? kapsamSecim : null);

  const filtre: AdminAuditFiltre = {
    kapsam,
    organizationId: orgDegeri,
    islem: islemDegeri,
    baslangic: baslangicDegeri,
    bitis: bitisDegeri,
  };
  const filtreAnahtari = `${kapsam}|${orgDegeri ?? ''}|${islemDegeri ?? ''}|${baslangicDegeri ?? ''}|${bitisDegeri ?? ''}`;

  // Okul seçeneklerinin kaynağı zaten var olan liste sorgusudur (aynı
  // queryKey → /admin/organizations ile önbellek PAYLAŞILIR, ikinci istek
  // doğmaz). Okul kipinde seçici hiç çizilmediğinden sorgu da AÇILMAZ.
  const okullarQuery = useQuery({
    queryKey: platformAdminKeys.organizations(),
    queryFn: fetchAdminOrganizations,
    enabled: !okulKipi,
  });

  const query = useQuery({
    queryKey: platformAdminKeys.auditList(filtre),
    queryFn: () => fetchAdminAuditList(filtre),
  });

  useEffect(() => {
    setEkSatirlar([]);
    setEkDahaVar(null);
  }, [filtreAnahtari]);

  if (query.isPending) {
    return (
      <div className="flex flex-col gap-3">
        <Skeleton className="h-11 w-full" />
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-24 w-full" />
      </div>
    );
  }

  // Dört durumun sonuncusu (§10.3): yetkisiz, ham hata kutusundan ÖNCE
  // ayrıştırılır — kaynağı RPC'nin `yetkisiz` literalidir (mapPlatform
  // AdminError ile AYNI `includes` tekniği).
  const yetkisiz = query.error instanceof Error && query.error.message.includes('yetkisiz');
  if (query.isError && yetkisiz) {
    return <UnauthorizedState title={D.yetkisiz} />;
  }

  if (query.isError) {
    return (
      <EmptyState
        title={D.hata}
        description={mapPlatformAdminError(query.error)}
        action={<Button onClick={() => void query.refetch()}>{PLATFORM_ADMIN_METIN.hata.tekrarDene}</Button>}
      />
    );
  }

  const satirlar = [...(query.data?.rows ?? []), ...ekSatirlar];
  const dahaVar = ekDahaVar ?? query.data?.dahaVar ?? false;

  async function dahaFazlaYukle() {
    const sonSatir = satirlar[satirlar.length - 1];
    if (!sonSatir) return;
    setDahaFazlaYukleniyor(true);
    try {
      const sayfa = await fetchAdminAuditList(filtre, sonSatir.id);
      setEkSatirlar((prev) => [...prev, ...sayfa.rows]);
      setEkDahaVar(sayfa.dahaVar);
    } catch (error: unknown) {
      // erisim-kayitlari.tsx'in AYNI dersi: ilk sayfanın hata dalı vardı,
      // "daha fazla" yolununki YOKTU — hata sessizce kaybolur, düğme durur.
      toast.error(mapPlatformAdminError(error));
    } finally {
      setDahaFazlaYukleniyor(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end gap-4">
        {organizationId ? null : (
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="denetim-kapsam">{D.filtre.kapsam}</Label>
            <Select value={kapsamSecim} onValueChange={setKapsamSecim}>
              <SelectTrigger id="denetim-kapsam" aria-label={D.filtre.kapsam} className="w-56">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={SENTINEL_TUMU}>{D.filtre.kapsamTumu}</SelectItem>
                <SelectItem value={SENTINEL_PLATFORM}>{D.filtre.kapsamPlatform}</SelectItem>
                {(okullarQuery.data ?? []).map((org) => (
                  <SelectItem key={org.organizationId} value={org.organizationId}>
                    {org.organizationName}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="denetim-islem">{D.filtre.islem}</Label>
          <Select value={islem} onValueChange={setIslem}>
            <SelectTrigger id="denetim-islem" aria-label={D.filtre.islem} className="w-64">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={SENTINEL_TUMU}>{D.filtre.islemTumu}</SelectItem>
              {ISLEM_SECENEKLERI.map((deger) => (
                <SelectItem key={deger} value={deger}>
                  {AUDIT_ISLEM_ETIKETLERI[deger]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="denetim-baslangic">{D.filtre.baslangic}</Label>
          <Input
            id="denetim-baslangic"
            type="date"
            value={baslangic}
            onChange={(e) => setBaslangic(e.target.value)}
            className="w-44"
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="denetim-bitis">{D.filtre.bitis}</Label>
          <Input
            id="denetim-bitis"
            type="date"
            value={bitis}
            onChange={(e) => setBitis(e.target.value)}
            className="w-44"
          />
        </div>
      </div>

      {satirlar.length === 0 ? (
        <EmptyState title={D.bos} />
      ) : (
        <>
          <div className="overflow-x-auto rounded-xl border border-natural-border-subtle">
            <table className="w-full border-collapse text-left">
              <thead className="bg-natural-cream">
                <tr className="border-b border-natural-border-subtle">
                  <th scope="col" className={BASLIK_HUCRESI}>{D.sutun.tarih}</th>
                  <th scope="col" className={BASLIK_HUCRESI}>{D.sutun.okul}</th>
                  <th scope="col" className={BASLIK_HUCRESI}>{D.sutun.islem}</th>
                  <th scope="col" className={BASLIK_HUCRESI}>{D.sutun.yapan}</th>
                  <th scope="col" className={BASLIK_HUCRESI}>{D.sutun.kayitTuru}</th>
                  <th scope="col" className={BASLIK_HUCRESI}>{D.sutun.ip}</th>
                </tr>
              </thead>
              <tbody>
                {satirlar.map((row) => (
                  <tr key={row.id} className="border-b border-natural-border-subtle last:border-0">
                    <td className={HUCRE}>{formatDestekZamani(row.createdAt)}</td>
                    <td className={HUCRE}>
                      {row.organizationId === null
                        ? D.platformSatiri
                        : (row.okulAd ?? PLATFORM_ADMIN_METIN.planYok)}
                    </td>
                    <td className={HUCRE}>{AUDIT_ISLEM_ETIKETLERI[row.action] ?? row.action}</td>
                    <td className={HUCRE}>
                      <span className="flex flex-wrap items-center gap-2">
                        {row.aktorEmail ?? PLATFORM_ADMIN_METIN.planYok}
                        {/* Kimlik etiketi = accent pil (§9.4) — Badge'in beş
                            semantic tone'u durum içindir, bu bir durum DEĞİL. */}
                        {row.destekOturumuId ? (
                          <span className={cn(ROZET_BICIM, 'bg-accent-purple-bg text-accent-purple')}>
                            {D.oturumPili}
                          </span>
                        ) : null}
                      </span>
                    </td>
                    <td className={HUCRE}>{kayitTuruEtiketi(row.entityType)}</td>
                    <td className={HUCRE}>{row.ip ?? PLATFORM_ADMIN_METIN.planYok}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {dahaVar ? (
            <Button variant="secondary" loading={dahaFazlaYukleniyor} onClick={() => void dahaFazlaYukle()}>
              {D.dahaFazla}
            </Button>
          ) : null}
        </>
      )}
    </div>
  );
}
```

- [ ] **Step 4: `/admin/audit` rota sayfasını yaz**

`apps/web/src/routes/admin/audit.tsx` (yeni dosya):

```tsx
import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from '../../components/ui/button';
import { ConfirmDialog } from '../../components/ui/confirm-dialog';
import { PageHeader } from '../../components/ui/page-header';
import { toast } from '../../components/ui/toast';
import { platformAdminKeys } from '../../features/platform-admin/api';
import { PLATFORM_ADMIN_METIN } from '../../features/platform-admin/messages';
import { AuditListesi } from '../../features/platform-admin/components/audit-listesi';
import { endAllSupportSessions } from '../../features/support-session/api';
import { mapSupportSessionError } from '../../features/support-session/messages';

// routes/admin/audit.tsx — G39 Task 4 (docs/plans/39-denetim-kullanim.md;
// spec §7.2): platform-geneli denetim görüntüleyici. Sayfa kabuğu
// routes/admin/support/index.tsx İLE AYNI (max-w-6xl + PageHeader; h1 TEK
// kaynaktan — PageHeader kendi <h1>'ini üretir, h1-parite bekçisi bunu
// zaten sağlar); listenin TAMAMI `AuditListesi` bileşeninde (okul detayının
// sekmesiyle ORTAK — ikinci bir kopya yazılmaz).
//
// Başlık aksiyonu "Tüm destek oturumlarını kapat" (legal/incident.md Adım
// 2'nin UI karşılığı): `admin_end_all_support_sessions` kapatılan satır
// SAYISINI döner — 0 ayrı bir metindir ("işlem yaptım" yanılsaması olmasın).
// Hata eşlemesi destek oturumu sözlüğünden (`mapSupportSessionError`) gelir:
// çağrılan RPC o modülün RPC'sidir, `mapPlatformAdminError` onun kodlarını
// (ör. `gecersiz_durum`) okul diliyle karşılamazdı.
const D = PLATFORM_ADMIN_METIN.denetim;

export default function AdminAuditPage() {
  const queryClient = useQueryClient();
  const [onayAcik, setOnayAcik] = useState(false);

  const kapatMutation = useMutation({
    mutationFn: () => endAllSupportSessions(),
    onSuccess: (adet) => {
      toast.success(adet > 0 ? D.tumunuKapat.sonuc(adet) : D.tumunuKapat.sifir);
      // Kök invalidate (manage-org-dialogs.tsx kalıbı): kapatılan oturumlar
      // hem denetim listesini hem panelin diğer sayaçlarını etkiler.
      void queryClient.invalidateQueries({ queryKey: platformAdminKeys.root() });
      setOnayAcik(false);
    },
    onError: (error) => {
      toast.error(mapSupportSessionError(error));
      setOnayAcik(false);
    },
  });

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 p-6">
      <PageHeader
        title={D.baslik}
        description={D.aciklama}
        actions={
          <Button variant="danger" size="sm" onClick={() => setOnayAcik(true)}>
            {D.tumunuKapat.dugme}
          </Button>
        }
      />

      {/* kök-invalidate sonrası "Daha fazla" birikimi bayat kalmasın — mutation her gönderimde bileşeni yeniden kurar */}
      <AuditListesi key={kapatMutation.submittedAt} />

      <ConfirmDialog
        open={onayAcik}
        onOpenChange={(open) => {
          if (!open) setOnayAcik(false);
        }}
        title={D.tumunuKapat.baslik}
        description={D.tumunuKapat.aciklama}
        confirmLabel={D.tumunuKapat.onayla}
        tone="danger"
        loading={kapatMutation.isPending}
        onConfirm={() => kapatMutation.mutate()}
      />
    </div>
  );
}
```

- [ ] **Step 5: `router.tsx` — lazy ithal satırı (eski → yeni)**

`apps/web/src/routes/router.tsx` satır 150-151, **eski:**

```tsx
// G37 Task 9 — /admin/support/:id detayı, AdminSupportPage İLE AYNI lazy kalıbı.
const AdminSupportDetailPage = lazy(() => import('./admin/support/detail'));
```

**yeni:**

```tsx
// G37 Task 9 — /admin/support/:id detayı, AdminSupportPage İLE AYNI lazy kalıbı.
const AdminSupportDetailPage = lazy(() => import('./admin/support/detail'));
// G39 Task 4 — /admin/audit denetim görüntüleyici, AYNI lazy kalıbı + AYNI
// AdminShell çocuğu (nav'ın 6. ve son öğesi, admin-shell.tsx). LAZY kalması
// ZORUNLU: 103 kayıtlık etiket sözlüğü (features/audit/etiketler.ts) yalnız
// onu tüketen lazy chunk'lara (/admin/audit + /settings/privacy) girer, giriş
// paketine ASLA (bundle bütçesi §10.4b).
const AdminAuditPage = lazy(() => import('./admin/audit'));
```

- [ ] **Step 6: `router.tsx` — rota ağacı (eski → yeni)**

`apps/web/src/routes/router.tsx` satır 552-553, **eski:**

```tsx
                  // G37 Task 9 — destek talebi detayı, kuyruktaki başlık Link'inin hedefi.
                  { path: '/admin/support/:id', element: suspended(<AdminSupportDetailPage />) },
```

**yeni:**

```tsx
                  // G37 Task 9 — destek talebi detayı, kuyruktaki başlık Link'inin hedefi.
                  { path: '/admin/support/:id', element: suspended(<AdminSupportDetailPage />) },
                  // G39 Task 4 — denetim görüntüleyici (nav'da "Denetim").
                  { path: '/admin/audit', element: suspended(<AdminAuditPage />) },
```

- [ ] **Step 7: `admin-shell.tsx` — ikon ithali (eski → yeni)**

`apps/web/src/components/layout/admin-shell.tsx` satır 3, **eski:**

```tsx
import { Inbox, LayoutDashboard, LifeBuoy, Menu, Package, School } from 'lucide-react';
```

**yeni:**

```tsx
import { Inbox, LayoutDashboard, LifeBuoy, Menu, Package, School, ScrollText } from 'lucide-react';
```

- [ ] **Step 8: `admin-shell.tsx` — nav 6. öğe (eski → yeni)**

`apps/web/src/components/layout/admin-shell.tsx` satır 61-63, **eski:**

```tsx
  // G37 (destek modülü, Task 8) — nav'ın 5. ve son öğesi; rota router.tsx'te bağlı.
  { to: '/admin/support', label: PLATFORM_ADMIN_METIN.kabuk.destek, icon: LifeBuoy },
];
```

**yeni:**

```tsx
  // G37 (destek modülü, Task 8) — nav'ın 5. öğesi; rota router.tsx'te bağlı.
  { to: '/admin/support', label: PLATFORM_ADMIN_METIN.kabuk.destek, icon: LifeBuoy },
  // G39 (denetim görüntüleyici, Task 4) — nav'ın 6. ve SON öğesi; rota
  // (/admin/audit) router.tsx'te AYNI görevde bağlandı (ölü link riski yok).
  { to: '/admin/audit', label: PLATFORM_ADMIN_METIN.kabuk.denetim, icon: ScrollText },
];
```

- [ ] **Step 9: `admin-shell.test.tsx` — 6 nav öğesi (eski → yeni)**

**(a) RTL ithal satırı — eski (satır 5):**

```tsx
import { render, screen, waitFor } from '@testing-library/react';
```

**yeni:**

```tsx
import { render, screen, waitFor, within } from '@testing-library/react';
```

**(b) İlk test — eski:**

```tsx
  it('kimlik pilini ve nav öğesini gösterir, içerik Outlet üzerinden gelir', () => {
    renderShell();
    expect(screen.getByText(PLATFORM_ADMIN_METIN.kabuk.kimlikPili)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: PLATFORM_ADMIN_METIN.kabuk.okullar })).toBeInTheDocument();
    // G36 (talep merkezi, Görev 7) — nav'ın 4. öğesi; G37 Destek 5. ve son öğe.
    expect(screen.getByRole('link', { name: PLATFORM_ADMIN_METIN.kabuk.talepler })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: PLATFORM_ADMIN_METIN.kabuk.destek })).toHaveAttribute('href', '/admin/support');
    expect(screen.getByText('Okul listesi içeriği')).toBeInTheDocument();
  });
```

**yeni:**

```tsx
  it('kimlik pilini ve nav öğesini gösterir, içerik Outlet üzerinden gelir', () => {
    renderShell();
    expect(screen.getByText(PLATFORM_ADMIN_METIN.kabuk.kimlikPili)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: PLATFORM_ADMIN_METIN.kabuk.okullar })).toBeInTheDocument();
    // G36 (talep merkezi, Görev 7) — nav'ın 4. öğesi; G37 Destek 5. öğe.
    expect(screen.getByRole('link', { name: PLATFORM_ADMIN_METIN.kabuk.talepler })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: PLATFORM_ADMIN_METIN.kabuk.destek })).toHaveAttribute('href', '/admin/support');
    // G39 Task 4 — nav'ın 6. ve SON öğesi: Denetim.
    expect(screen.getByRole('link', { name: PLATFORM_ADMIN_METIN.kabuk.denetim })).toHaveAttribute('href', '/admin/audit');
    expect(screen.getByText('Okul listesi içeriği')).toBeInTheDocument();
  });

  // G39 Task 4 — sayısal sayaç: nav'a sessizce fazladan/eksik öğe girmesin.
  // Sayım <nav aria-label="Platform Yönetimi"> İÇİNDE yapılır (topbar'daki
  // kimlik pili ve marka bloğu link DEĞİLDİR, yine de kapsam daraltılır).
  it('nav TAM 6 öğe taşır ve sıra Genel Bakış → Okullar → Planlar → Talepler → Destek → Denetim', () => {
    renderShell();
    const nav = screen.getByRole('navigation', { name: PLATFORM_ADMIN_METIN.kabuk.kimlikPili });
    const linkler = within(nav).getAllByRole('link');
    expect(linkler).toHaveLength(6);
    expect(linkler.map((l) => l.getAttribute('href'))).toEqual([
      '/admin',
      '/admin/organizations',
      '/admin/plans',
      '/admin/requests',
      '/admin/support',
      '/admin/audit',
    ]);
  });
```

- [ ] **Step 10: Testleri koş, GREEN**

Run (apps/web içinde):
`npm run test -- --run tests/routes/admin-audit.test.tsx tests/components/admin-shell.test.tsx tests/h1-parite-guard.test.ts tests/features/kart-basligi-paritesi.test.ts tests/design-guard.test.ts tests/features/odak-halkasi-guard.test.ts`
Expected: tamamı PASS. `/src/routes/admin/audit.tsx` h1-parite kuralına UYAR (ham `<h1` yok,
başlık PageHeader'dan); kart-başlığı glob'u yeni dosyayı içerir ve eşik (≥63) yeşil kalır;
design-guard ham hex / `dark:` / ham form elemanı BULMAZ.

- [ ] **Step 11: Görev sonu doğrulama kapısı — DÖRDÜ DE YEŞİL**

Sıra bağlayıcıdır; herhangi biri kırmızıysa görev BİTMEMİŞTİR.

1. Run (apps/web içinde): `npm run test -- --run`
   Expected: TAM paket yeşil. Bu görev silme yapmaz; `detail.tsx` ve
   `tests/routes/admin-org-detail.test.tsx` DEĞİŞMEDEN yeşil kalır.
2. Run (apps/web içinde): `npm run lint`
   Expected: 0 hata.
3. Run (apps/web içinde): `npm run build`
   Expected: `tsc --noEmit` + `vite build` başarılı.
4. Run (apps/web içinde): `npm run check:bundle`
   Expected: entry ≤ 260 KB — `/admin/audit` LAZY rota, `AuditListesi` panel chunk'ında;
   giriş paketi DEĞİŞMEZ (taban 230.92 KB; etiket Record'unun 101 kaydı panel chunk'ına
   girer — kabul, ölçülen değer rapora yazılır).

- [ ] **Step 12: Commit**

```bash
git add apps/web/src/features/platform-admin/components/audit-listesi.tsx apps/web/src/routes/admin/audit.tsx apps/web/src/routes/router.tsx apps/web/src/components/layout/admin-shell.tsx apps/web/tests/routes/admin-audit.test.tsx apps/web/tests/components/admin-shell.test.tsx
git commit -m "feat(denetim): /admin/audit denetim gorunutuleyici + nav 6. oge + tum oturumlari kapat (G39 Task 4)

AuditListesi bileseni (kapsam/okul/islem/tarih filtreleri, birikimli
sayfalama, 4 durum — yetkisiz RPC kodundan; usePermission YOK) hem
/admin/audit hem okul detay sekmesi icin tek kaynak; rota lazy baglandi,
AdminShell nav'ina Denetim eklendi; PageHeader aksiyonu tum destek
oturumlarini ConfirmDialog onayiyla kapatir.

Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>"
```

---


---

### Task 5: Okul detayı — `islemGecmisi` → `AuditListesi` · "Kullanım" sekmesi · `LimitliSayiKarti` çıkarma

**Files:**
- Create: `apps/web/src/features/platform-admin/components/limitli-sayi-karti.tsx`
- Create: `apps/web/src/features/platform-admin/components/kullanim-sekmesi.tsx`
- Modify: `apps/web/src/routes/admin/organizations/detail.tsx` (591 satır → yerel
  `LimitliSayiKarti` çıkar/ithal et; `auditQuery` + `fetchOrgAudit` kalkar; `islemGecmisi`
  sekmesinin gövdesi `<AuditListesi organizationId={orgId} />`; 5. sekme `kullanim`)
- Modify: `apps/web/tests/routes/admin-org-detail.test.tsx` (`fetchOrgAudit` mock'u →
  `fetchAdminAuditList` + `fetchAdminOrgUsage`; `islemGecmisi` describe'ı yenilenir; YENİ
  "Kullanım sekmesi" describe'ı)
- Modify: `apps/web/src/features/platform-admin/api.ts` (`platformAdminKeys.audit`,
  `OrgAuditRow`, `fetchOrgAudit` SİLİNİR — tek tüketicileri bu commit'te kalkıyor)
- Modify: `apps/web/src/features/platform-admin/messages.ts` (`detay.islemGecmisi` sözlüğü
  —`kolonlar` + `bos` + `aksiyonEtiketi`— SİLİNİR; `detay.sekmeler.islemGecmisi` sekme
  etiketi KALIR)
- Modify: `apps/web/tests/features/platform-admin-messages.test.ts` (`aksiyonEtiketi`ye bakan
  iki test yaprak sözlüğe döner + sözlüğün gerçekten gittiğinin bekçisi)

**Ön koşul (görev sırası):** Task 3 `AdminAuditFiltre`/`fetchAdminAuditList`/
`fetchAdminOrgUsage`/`platformAdminKeys.auditList|usage` ve `denetim`/`kullanim` sözlüklerini
EKLER (silme yapmaz), Task 4 `AuditListesi`'ni YAZAR. Bu görev ikisini de TÜKETİR **ve** eski
yolun (`fetchOrgAudit` / `OrgAuditRow` / `platformAdminKeys.audit` / `detay.islemGecmisi`)
tamamını tüketicisiyle AYNI commit'te siler. Sıra Task 3 → Task 4 → Task 5 bağlayıcıdır; ama
hiçbir ara adımda `npm run build` ya da `npm run test` kırmızı DEĞİLDİR — her görev kendi
sonunda yeşildir.

**Interfaces:**
- Consumes (DEĞİŞTİRİLMEZ):
  - Task 3: `platformAdminKeys.usage(orgId)`, `fetchAdminOrgUsage(orgId): Promise<AdminOrgUsage>`,
    `AdminOrgUsage`, `fetchAdminAuditList(filtre, imlec?)`, `AdminAuditFiltre`, `AdminAuditRow`,
    `AdminAuditPage`, `PLATFORM_ADMIN_METIN.kullanim.*`, `PLATFORM_ADMIN_METIN.detay.sekmeler.kullanim`,
    `PLATFORM_ADMIN_METIN.denetim.bos`.
  - Task 4: `AuditListesi({ organizationId })`
    (`apps/web/src/features/platform-admin/components/audit-listesi.tsx`).
  - Mevcut: `PLATFORM_ADMIN_METIN.detay.sayilar.{cocuk, limitDoluluk}`,
    `PLATFORM_ADMIN_METIN.detay.hata.{baslik, tekrarDene}`, `PLATFORM_ADMIN_METIN.hatalar.yetkisiz`,
    `mapPlatformAdminError`, `formatAbonelikBitisi` (`features/subscription/messages.ts`),
    `Stat`, `Card`/`CardContent`, `EmptyState`, `UnauthorizedState`, `Skeleton`, `Button`,
    `Tabs`/`TabsList`/`TabsTrigger`/`TabsContent`.
- Produces:
  - `export function LimitliSayiKarti({ label, kullanilan, limit }: LimitliSayiKartiProps)`
    — `detail.tsx`'teki yerel fonksiyonun BİREBİR gövdesi (yorumlar dahil), yalnız `export`
    eklenir ve `M`/`Card`/`CardContent` artık kendi dosyasında ithal edilir.
  - `export interface LimitliSayiKartiProps { label: string; kullanilan: number; limit: number | null }`
    — `detail.tsx`'teki (bugün `export`'suz) arayüzün AYNISI.
  - `export function KullanimSekmesi({ orgId }: KullanimSekmesiProps)`.
  - `export interface KullanimSekmesiProps { orgId: string }`.
- **Bu görevde eklenen arayüzler (iskelette yoktu):**
  - `KullanimSekmesiProps` / `LimitliSayiKartiProps` adları (iskelet yalnız fonksiyon
    imzalarını sabitliyordu; repo kalıbı — `ErisimKayitlariProps` — ayrı `export interface`
    ister).
  - Test yardımcıları `denetimSayfasi(overrides?)` ve `kullanimFixture(overrides?)`
    (`admin-org-detail.test.tsx` içinde, mevcut `detayFixture`/`staffFixture` kalıbı).
- **Sözlük notu (bu görevin kapsamında):** Step 12'den sonra
  `PLATFORM_ADMIN_METIN.detay.islemGecmisi` altındaki ÜÇ anahtarın da (`kolonlar`, `bos`,
  `aksiyonEtiketi`) tüketicisi kalmaz — kolon başlıkları artık `denetim.sutun.*`, boş durum
  `denetim.bos`, etiketler `features/audit/etiketler.ts`. Repo taraması bu üçünün TEK
  tüketicisinin `detail.tsx` (+ iki test dosyası) olduğunu doğruluyor, bu yüzden `islemGecmisi`
  nesnesi TAMAMEN silinir (Step 16). `detay.sekmeler.islemGecmisi` (sekme etiketi) KALIR.

- [ ] **Step 1: Testi yeniden yaz — mock/ithalat katmanı (RED, 1/4)**

`apps/web/tests/routes/admin-org-detail.test.tsx` — tip ithalat bloğu (satır 36-43).

Eski:

```tsx
import type {
  AdminOrganizationRow,
  AdminPlanRow,
  OrganizationDetail,
  OrgAuditRow,
  OrgStaffRow,
  SubscriptionStatus,
} from '../../src/features/platform-admin/api';
```

Yeni:

```tsx
import type {
  AdminAuditPage,
  AdminOrganizationRow,
  AdminOrgUsage,
  AdminPlanRow,
  OrganizationDetail,
  OrgStaffRow,
  SubscriptionStatus,
} from '../../src/features/platform-admin/api';
```

Aynı dosyada `vi.mock` fabrikası (satır 45-59).

Eski:

```tsx
vi.mock('../../src/features/platform-admin/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/platform-admin/api')>();
  return {
    ...actual,
    fetchOrganizationDetail: vi.fn(),
    fetchOrgStaff: vi.fn(),
    fetchOrgAudit: vi.fn(),
    fetchAdminOrganizations: vi.fn(),
    fetchAdminPlans: vi.fn(),
    extendSubscription: vi.fn(),
    changePlan: vi.fn(),
    setOrgStatus: vi.fn(),
    setFeatureOverride: vi.fn(),
  };
});
```

Yeni:

```tsx
vi.mock('../../src/features/platform-admin/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/platform-admin/api')>();
  return {
    ...actual,
    fetchOrganizationDetail: vi.fn(),
    fetchOrgStaff: vi.fn(),
    // G39 Task 5 — `fetchOrgAudit` mock'u kalktı (fonksiyonun kendisi bu
    // görevin Step 20'sinde silinir); `islemGecmisi` sekmesi artık
    // `AuditListesi` (Task 4) üzerinden `fetchAdminAuditList`e gider,
    // 5. sekme `fetchAdminOrgUsage`e.
    fetchAdminAuditList: vi.fn(),
    fetchAdminOrgUsage: vi.fn(),
    fetchAdminOrganizations: vi.fn(),
    fetchAdminPlans: vi.fn(),
    extendSubscription: vi.fn(),
    changePlan: vi.fn(),
    setOrgStatus: vi.fn(),
    setFeatureOverride: vi.fn(),
  };
});
```

Aynı dosyada değer ithalat bloğu (satır 74-83).

Eski:

```tsx
import {
  platformAdminKeys,
  fetchOrganizationDetail,
  fetchOrgStaff,
  fetchOrgAudit,
  fetchAdminOrganizations,
  fetchAdminPlans,
  setOrgStatus,
  setFeatureOverride,
} from '../../src/features/platform-admin/api';
```

Yeni:

```tsx
import {
  platformAdminKeys,
  fetchOrganizationDetail,
  fetchOrgStaff,
  fetchAdminAuditList,
  fetchAdminOrgUsage,
  fetchAdminOrganizations,
  fetchAdminPlans,
  setOrgStatus,
  setFeatureOverride,
} from '../../src/features/platform-admin/api';
```

Aynı dosyada `vi.mocked` sarmalayıcıları (satır 99-105).

Eski:

```tsx
const mockedDetail = vi.mocked(fetchOrganizationDetail);
const mockedStaff = vi.mocked(fetchOrgStaff);
const mockedAudit = vi.mocked(fetchOrgAudit);
const mockedList = vi.mocked(fetchAdminOrganizations);
const mockedPlans = vi.mocked(fetchAdminPlans);
const mockedSetOrgStatus = vi.mocked(setOrgStatus);
const mockedSetFeatureOverride = vi.mocked(setFeatureOverride);
```

Yeni:

```tsx
const mockedDetail = vi.mocked(fetchOrganizationDetail);
const mockedStaff = vi.mocked(fetchOrgStaff);
const mockedAuditList = vi.mocked(fetchAdminAuditList);
const mockedUsage = vi.mocked(fetchAdminOrgUsage);
const mockedList = vi.mocked(fetchAdminOrganizations);
const mockedPlans = vi.mocked(fetchAdminPlans);
const mockedSetOrgStatus = vi.mocked(setOrgStatus);
const mockedSetFeatureOverride = vi.mocked(setFeatureOverride);
```

- [ ] **Step 2: Testi yeniden yaz — fikstürler ve `beforeEach` varsayılanları (RED, 2/4)**

`apps/web/tests/routes/admin-org-detail.test.tsx` — `mutluYol()` yardımcısı (satır 133-142).

Eski:

```tsx
// Dört sorgunun mutlu-yol fikstürlerini tek yerde kuran yardımcı — yeni
// describe'ın beş testi de AYNI zemini istiyor (mevcut testlerin satır satır
// kurulum kalıbı DEĞİŞTİRİLMEZ, yalnız yeni blok bunu kullanır).
function mutluYol() {
  mockedDetail.mockResolvedValue(detayFixture());
  mockedStaff.mockResolvedValue(staffFixture());
  mockedAudit.mockResolvedValue(auditFixture());
  mockedList.mockResolvedValue([org()]);
  mockedPlans.mockResolvedValue([plan()]);
}
```

Yeni:

```tsx
// Dört sorgunun mutlu-yol fikstürlerini tek yerde kuran yardımcı — yeni
// describe'ın beş testi de AYNI zemini istiyor (mevcut testlerin satır satır
// kurulum kalıbı DEĞİŞTİRİLMEZ, yalnız yeni blok bunu kullanır).
// G39 Task 5 — denetim sorgusu artık `AuditListesi`'nin (Task 4) içinde ve
// yalnız `islemGecmisi` sekmesi AÇILDIĞINDA koşar; kullanım sorgusu 5.
// sekmede. İkisinin varsayılanı `beforeEach`te kurulur, burada yalnız
// denetim sayfası mutlu-yol satırıyla doldurulur.
function mutluYol() {
  mockedDetail.mockResolvedValue(detayFixture());
  mockedStaff.mockResolvedValue(staffFixture());
  mockedAuditList.mockResolvedValue(denetimSayfasi());
  mockedList.mockResolvedValue([org()]);
  mockedPlans.mockResolvedValue([plan()]);
}
```

Aynı dosyada `auditFixture()` (satır 181-185).

Eski:

```tsx
function auditFixture(): OrgAuditRow[] {
  return [
    { id: 1, action: 'subscription.extended', createdAt: '2026-07-01T00:00:00Z', diff: null, actorEmail: 'admin@platform.test' },
  ];
}
```

Yeni:

```tsx
// G39 Task 5 — `OrgAuditRow[]` yerine `admin_list_audit` sayfası
// (`AdminAuditPage`). `diff` KOLONU YOK (spec §7.1 — RPC diff DÖNDÜRMEZ),
// `okulAd`/`destekOturumuId`/`ip` EKLENDİ.
function denetimSayfasi(overrides: Partial<AdminAuditPage> = {}): AdminAuditPage {
  return {
    rows: [
      {
        id: 1,
        createdAt: '2026-07-01T00:00:00Z',
        organizationId: 'org-1',
        okulAd: 'Yıldız Anaokulu',
        action: 'subscription.extended',
        entityType: 'subscription',
        entityId: null,
        aktorEmail: 'admin@platform.test',
        destekOturumuId: null,
        ip: null,
      },
    ],
    dahaVar: false,
    ...overrides,
  };
}

// G39 Task 5 — `admin_get_org_usage` fikstürü. `cocuk: 12` BİLEREK
// `detayFixture().sayilar.cocuk` ile AYNI (iki ekran aynı sayıyı gösterir);
// `cocukLimit: 150` de `plan().maxChildren` ile aynı — "12 / 150" metni
// `M.sayilar.limitDoluluk`ten üretilir.
function kullanimFixture(overrides: Partial<AdminOrgUsage> = {}): AdminOrgUsage {
  return {
    sonGiris: '2026-08-20T00:00:00Z',
    sonIslem: '2026-08-25T00:00:00Z',
    aktifPersonel: 3,
    aktifVeli: 20,
    cocuk: 12,
    planVar: true,
    cocukLimit: 150,
    son30g: { yoklamaGunu: 18, gunlukRapor: 40, duyuru: 5, fatura: 7, destekTalebi: 2 },
    ...overrides,
  };
}
```

Aynı dosyada `beforeEach` (satır 244-258).

Eski:

```tsx
beforeEach(() => {
  vi.resetAllMocks();
  // G38 Task 9 — varsayılan: aktif destek oturumu YOK; oturum sahibi userId
  // yalnız supportSessionKeys.self(...) invalidate'inde kullanılır.
  mockedUseDestekOturumu.mockReturnValue(oturumYok());
  mockedUseSession.mockReturnValue({
    status: 'authenticated',
    session: { user: { id: 'padmin-1' } } as unknown as NonNullable<
      ReturnType<typeof useSession>['session']
    >,
  });
  window.localStorage.clear();
  mockedList.mockResolvedValue([]);
  mockedPlans.mockResolvedValue([]);
});
```

Yeni:

```tsx
beforeEach(() => {
  vi.resetAllMocks();
  // G38 Task 9 — varsayılan: aktif destek oturumu YOK; oturum sahibi userId
  // yalnız supportSessionKeys.self(...) invalidate'inde kullanılır.
  mockedUseDestekOturumu.mockReturnValue(oturumYok());
  mockedUseSession.mockReturnValue({
    status: 'authenticated',
    session: { user: { id: 'padmin-1' } } as unknown as NonNullable<
      ReturnType<typeof useSession>['session']
    >,
  });
  window.localStorage.clear();
  mockedList.mockResolvedValue([]);
  mockedPlans.mockResolvedValue([]);
  // G39 Task 5 — denetim/kullanım sorguları artık YALNIZ kendi sekmeleri
  // açıldığında koşar (Radix Tabs pasif sekmeyi mount ETMEZ), ama testlerin
  // hiçbiri "çözülmemiş promise" bırakmasın diye varsayılanları burada
  // kurulur; sekme testleri bu varsayılanı kendi satırlarıyla ezer. Bu
  // varsayılan sayesinde eski 15 adet `mockedAudit.mockResolvedValue([]);`
  // satırı testlerden KALKTI.
  mockedAuditList.mockResolvedValue({ rows: [], dahaVar: false });
  mockedUsage.mockResolvedValue(kullanimFixture());
});
```

- [ ] **Step 3: Testi yeniden yaz — artık gereksiz `mockedAudit` satırlarını sil (RED, 3/4)**

`apps/web/tests/routes/admin-org-detail.test.tsx` — aşağıdaki satır dosyada **15 kez** geçer
(276, 298, 309, 329, 343, 358, 372, 390, 404, 417, 456, 469, 493, 535, 559); TAMAMI (satır +
satır sonu) silinir — `beforeEach` varsayılanı yerlerini alır:

```tsx
    mockedAudit.mockResolvedValue([]);
```

Ayrıca "yükleniyor" describe'ındaki (satır 260-270) askıda-promise satırı da kalkar.

Eski:

```tsx
describe('AdminOrgDetailPage — yükleniyor', () => {
  it('iskelet gösterir, başlık YOK', () => {
    mockedDetail.mockReturnValue(new Promise(() => {}));
    mockedStaff.mockReturnValue(new Promise(() => {}));
    mockedAudit.mockReturnValue(new Promise(() => {}));
    const { container } = renderPage();

    expect(container.querySelector('.animate-pulse')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: /Yıldız Anaokulu/ })).not.toBeInTheDocument();
  });
});
```

Yeni:

```tsx
describe('AdminOrgDetailPage — yükleniyor', () => {
  it('iskelet gösterir, başlık YOK', () => {
    mockedDetail.mockReturnValue(new Promise(() => {}));
    mockedStaff.mockReturnValue(new Promise(() => {}));
    // G39 Task 5 — denetim sorgusu bu ekranda ARTIK YOK (sekme içindeki
    // `AuditListesi` kendi sorgusunu yalnız sekme açılınca kurar); yükleniyor
    // iskeleti tamamen `detayQuery.isPending`e bağlı.
    const { container } = renderPage();

    expect(container.querySelector('.animate-pulse')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: /Yıldız Anaokulu/ })).not.toBeInTheDocument();
  });
});
```

- [ ] **Step 4: Testi yeniden yaz — `islemGecmisi` + YENİ "Kullanım" describe'ları (RED, 4/4)**

`apps/web/tests/routes/admin-org-detail.test.tsx` — satır 432-450 (Step 3'ten sonra
`mockedStaff.mockResolvedValue([]);` satırının hemen ardındaki `mockedAudit` bloğu bu
describe'ta HÂLÂ durur, aşağıdaki eski blokta olduğu gibi).

Eski:

```tsx
describe('AdminOrgDetailPage — işlem geçmişi sekmesi', () => {
  it('aksiyonEtiketi görünür + bilinmeyen aksiyon ham kodu gösterir (devir notu 2)', async () => {
    mockedDetail.mockResolvedValue(detayFixture());
    mockedStaff.mockResolvedValue([]);
    mockedAudit.mockResolvedValue([
      ...auditFixture(),
      { id: 2, action: 'bilinmeyen.aksiyon.kodu', createdAt: '2026-07-02T00:00:00Z', diff: null, actorEmail: null },
    ]);
    const user = userEvent.setup();
    renderPage();

    await screen.findByRole('heading', { name: /Yıldız Anaokulu/ });
    await user.click(screen.getByRole('tab', { name: M.sekmeler.islemGecmisi }));

    expect(await screen.findByText(M.islemGecmisi.aksiyonEtiketi['subscription.extended']!)).toBeInTheDocument();
    expect(screen.getByText('bilinmeyen.aksiyon.kodu')).toBeInTheDocument();
    expect(screen.getByText('admin@platform.test')).toBeInTheDocument();
  });
});
```

Yeni:

```tsx
// G39 Task 5 (spec §7.2) — `islemGecmisi` sekmesi artık KENDİ tablosunu
// çizmez: `<AuditListesi organizationId={orgId} />` (Task 4) çizer. Aksiyon
// etiketi / bilinmeyen kod / sayfalama davranışının testleri o bileşenin
// kendi dosyasındadır (`tests/routes/admin-audit.test.tsx`); BURADA yalnız
// BAĞLANTI doğrulanır: sekme açılınca RPC bu okulun kapsamıyla çağrılıyor mu,
// sonuç ekrana geliyor mu, boş sayfada boş durum çıkıyor mu.
describe('AdminOrgDetailPage — işlem geçmişi sekmesi (AuditListesi bağlantısı)', () => {
  it("sekme açılınca denetim listesi kapsam='okul' + bu okulun id'siyle çağrılır", async () => {
    mockedDetail.mockResolvedValue(detayFixture());
    mockedStaff.mockResolvedValue([]);
    mockedAuditList.mockResolvedValue(denetimSayfasi());
    const user = userEvent.setup();
    renderPage();

    await screen.findByRole('heading', { name: /Yıldız Anaokulu/ });
    await user.click(screen.getByRole('tab', { name: M.sekmeler.islemGecmisi }));

    expect(await screen.findByText('admin@platform.test')).toBeInTheDocument();
    await waitFor(() => expect(mockedAuditList).toHaveBeenCalled());
    expect(mockedAuditList.mock.calls[0]![0]).toEqual({
      kapsam: 'okul',
      organizationId: 'org-1',
      islem: null,
      baslangic: null,
      bitis: null,
    });
  });

  it('denetim sayfası boşsa boş durum metni görünür', async () => {
    mockedDetail.mockResolvedValue(detayFixture());
    mockedStaff.mockResolvedValue([]);
    mockedAuditList.mockResolvedValue({ rows: [], dahaVar: false });
    const user = userEvent.setup();
    renderPage();

    await screen.findByRole('heading', { name: /Yıldız Anaokulu/ });
    await user.click(screen.getByRole('tab', { name: M.sekmeler.islemGecmisi }));

    expect(await screen.findByText(PLATFORM_ADMIN_METIN.denetim.bos)).toBeInTheDocument();
  });
});

// G39 Task 5 (spec §7.3) — 5. sekme. `plan_var` DALLARI burada test edilir:
// true → `LimitliSayiKarti` (limitDoluluk metni + doluluk çubuğu), false →
// düz `Stat` (limit metni HİÇ yok); `cocuk_limit` null → "Sınırsız" YALNIZ
// plan GERÇEKTEN eşleştiğinde.
describe('AdminOrgDetailPage — Kullanım sekmesi (G39)', () => {
  it('plan_var true: limit doluluk metni + son 30 gün sayaçları görünür', async () => {
    mockedDetail.mockResolvedValue(detayFixture());
    mockedStaff.mockResolvedValue([]);
    mockedUsage.mockResolvedValue(kullanimFixture());
    const user = userEvent.setup();
    renderPage();

    await screen.findByRole('heading', { name: /Yıldız Anaokulu/ });
    await user.click(screen.getByRole('tab', { name: M.sekmeler.kullanim }));

    expect(await screen.findByText(PLATFORM_ADMIN_METIN.kullanim.cocukLimit)).toBeInTheDocument();
    expect(screen.getByText(M.sayilar.limitDoluluk(12, 150))).toBeInTheDocument();
    // Son giriş / son işlem `formatAbonelikBitisi` ile gün bazında yazılır.
    expect(screen.getByText('20.08.2026')).toBeInTheDocument();
    expect(screen.getByText('25.08.2026')).toBeInTheDocument();
    // "Son 30 gün" bloğu — başlık + beş sayaç etiketi.
    expect(screen.getByText(PLATFORM_ADMIN_METIN.kullanim.son30g.baslik)).toBeInTheDocument();
    expect(screen.getByText(PLATFORM_ADMIN_METIN.kullanim.son30g.yoklamaGunu)).toBeInTheDocument();
    expect(screen.getByText(PLATFORM_ADMIN_METIN.kullanim.son30g.destekTalebi)).toBeInTheDocument();
    expect(screen.getByText('18')).toBeInTheDocument();
    expect(mockedUsage).toHaveBeenCalledWith('org-1');
  });

  it('cocuk_limit null (gerçek sınırsız plan): limitDoluluk "Sınırsız" yazar', async () => {
    mockedDetail.mockResolvedValue(detayFixture());
    mockedStaff.mockResolvedValue([]);
    mockedUsage.mockResolvedValue(kullanimFixture({ cocukLimit: null }));
    const user = userEvent.setup();
    renderPage();

    await screen.findByRole('heading', { name: /Yıldız Anaokulu/ });
    await user.click(screen.getByRole('tab', { name: M.sekmeler.kullanim }));

    expect(await screen.findByText(M.sayilar.limitDoluluk(12, null))).toBeInTheDocument();
  });

  it('plan_var false: düz Stat — limit metni HİÇ görünmez, null tarihler "hic" yer tutucusu', async () => {
    mockedDetail.mockResolvedValue(detayFixture());
    mockedStaff.mockResolvedValue([]);
    mockedUsage.mockResolvedValue(
      kullanimFixture({ planVar: false, cocukLimit: null, sonGiris: null, sonIslem: null }),
    );
    const user = userEvent.setup();
    renderPage();

    await screen.findByRole('heading', { name: /Yıldız Anaokulu/ });
    await user.click(screen.getByRole('tab', { name: M.sekmeler.kullanim }));

    expect(await screen.findByText(M.sayilar.cocuk)).toBeInTheDocument();
    expect(screen.queryByText(PLATFORM_ADMIN_METIN.kullanim.cocukLimit)).not.toBeInTheDocument();
    expect(screen.queryByText(M.sayilar.limitDoluluk(12, null))).not.toBeInTheDocument();
    expect(screen.getAllByText(PLATFORM_ADMIN_METIN.kullanim.hic)).toHaveLength(2);
  });

  it('RPC yetkisiz döndürürse yetkisiz durumu görünür (4. durum)', async () => {
    mockedDetail.mockResolvedValue(detayFixture());
    mockedStaff.mockResolvedValue([]);
    mockedUsage.mockRejectedValue(new Error('yetkisiz'));
    const user = userEvent.setup();
    renderPage();

    await screen.findByRole('heading', { name: /Yıldız Anaokulu/ });
    await user.click(screen.getByRole('tab', { name: M.sekmeler.kullanim }));

    // createQueryClient()'ın retry:1'i + üstel geri çekilmesi yüzünden hata
    // durumuna geçiş ~1sn sürebilir (bu dosyanın 3sn kalıbı AYNEN).
    expect(
      await screen.findByText(PLATFORM_ADMIN_METIN.denetim.yetkisiz, undefined, { timeout: 3000 }),
    ).toBeInTheDocument();
  });
});
```

- [ ] **Step 5: Testi koş, RED olduğunu gör**

Run (apps/web içinde): `npm run test -- --run tests/routes/admin-org-detail.test.tsx`
Expected: FAIL — `detail.tsx` hâlâ kendi işlem-geçmişi tablosunu çiziyor ve 5. sekme YOK:
`M.sekmeler.kullanim` sekmesi bulunamaz (`Unable to find an accessible element with the role
"tab" and name "Kullanım"`), `islemGecmisi` bağlantı testleri `mockedAuditList`in hiç
çağrılmadığını görür, `PLATFORM_ADMIN_METIN.denetim.bos` metni ekranda YOKTUR.
(Modül çözümleme hatası BEKLENMİYOR: `fetchOrgAudit` api.ts'te hâlâ duruyor — bu görevin
Step 20'sinde, tüketicisi kalktıktan SONRA silinecek.)

- [ ] **Step 6: `limitli-sayi-karti.tsx`'i yaz (detail.tsx'ten AYNEN çıkarma)**

`apps/web/src/features/platform-admin/components/limitli-sayi-karti.tsx` (yeni dosya —
`detail.tsx:112-146`'daki (gövde `124-146`) yerel fonksiyonun BİREBİR kopyası; tek fark `export`
sözcükleri ve dosya-yerel `M`/ithalatlar). Blok METİNLE bulunur; satır numarası yalnız yön
göstericidir.

```tsx
import { Card, CardContent } from '../../../components/ui/card';
import { PLATFORM_ADMIN_METIN } from '../messages';

// features/platform-admin/components/limitli-sayi-karti.tsx — G39 Task 5
// (docs/plans/39-denetim-kullanim.md; spec §7.3). `routes/admin/organizations/
// detail.tsx`in YEREL `LimitliSayiKarti` fonksiyonu buraya AYNEN taşındı ve
// export edildi — ikinci tüketici `kullanim-sekmesi.tsx` (5. sekmenin
// çocuk/limit kartı). Gövde, sınıflar ve yorumlar DEĞİŞMEDİ; yalnız `M`
// artık bu dosyada tanımlı (detail.tsx'te modül-yerel bir const'tı).
const M = PLATFORM_ADMIN_METIN.detay;

export interface LimitliSayiKartiProps {
  label: string;
  kullanilan: number;
  limit: number | null;
}

// Stat bileşeninin (components/ui/stat.tsx) AYNI CardContent sınıfları —
// yalnız hint'in ALTINA dashboard'daki (routes/admin/index.tsx DAGILIM_
// SIRASI bloğu) İLE AYNI ince doluluk çubuğu eklenir. limit null iken
// çubuk hiç RENDER EDİLMEZ (devir notu 4) — hint metni (`limitDoluluk`)
// zaten 'Sınırsız' yazıyor olacağından ayrıca boş bir çubuk göstermek
// yanıltıcı olurdu.
export function LimitliSayiKarti({ label, kullanilan, limit }: LimitliSayiKartiProps) {
  const yuzde = limit && limit > 0 ? Math.min(100, Math.round((kullanilan / limit) * 100)) : 0;
  return (
    <Card>
      <CardContent className="pt-6">
        <p className="text-caption text-natural-text-secondary">{label}</p>
        <p className="mt-1 text-display font-bold tabular-mono text-natural-text">{kullanilan}</p>
        <p className="mt-1 text-caption text-natural-text-muted">{M.sayilar.limitDoluluk(kullanilan, limit)}</p>
        {limit !== null ? (
          // Final inceleme dalgası (bulgu I1) — ray `bg-natural-surface`
          // Card zemini (beyaz) üstünde yalnız 1.06:1 veriyordu (görünmez).
          // `bg-natural-border-subtle`ye geçti; dolgu (bg-natural-accent) BU
          // EKRANDA `bg-natural-border`yle hiç çakışmadığından DOKUNULMADI
          // (dashboard'daki DAGILIM_SIRASI 'yok' dolgusu ayrı bir çakışma
          // vakasıydı, o dosyada çözüldü).
          <span className="mt-2 block h-2 overflow-hidden rounded-full bg-natural-border-subtle">
            <span className="block h-full bg-natural-accent" style={{ width: `${yuzde}%` }} />
          </span>
        ) : null}
      </CardContent>
    </Card>
  );
}
```

- [ ] **Step 7: `kullanim-sekmesi.tsx`'i yaz**

`apps/web/src/features/platform-admin/components/kullanim-sekmesi.tsx` (yeni dosya):

```tsx
import { useQuery } from '@tanstack/react-query';
import { Button } from '../../../components/ui/button';
import { EmptyState } from '../../../components/ui/empty-state';
import { Skeleton } from '../../../components/ui/skeleton';
import { Stat } from '../../../components/ui/stat';
import { UnauthorizedState } from '../../../components/ui/unauthorized-state';
import { platformAdminKeys, fetchAdminOrgUsage } from '../api';
import { PLATFORM_ADMIN_METIN, mapPlatformAdminError } from '../messages';
import { formatAbonelikBitisi } from '../../subscription/messages';
import { LimitliSayiKarti } from './limitli-sayi-karti';

// features/platform-admin/components/kullanim-sekmesi.tsx — G39 Task 5
// (docs/plans/39-denetim-kullanim.md; spec §7.3): okul detayının 5. sekmesi.
// TEK RPC (`admin_get_org_usage`, Task 2) — `admin_dashboard_stats`e
// DOKUNULMADI, EF'e gidilmez (transport doğrudan supabase.rpc, K10).
//
// Dört durum (§10.3):
//   yükleniyor → iskelet · yetkisiz → `UnauthorizedState` (RPC'nin `yetkisiz`
//   kodundan; `usePermission` KULLANILMAZ — bu ekranın kullanıcısı org'suz
//   platform admin'dir, izin motoru org bağlamı ister) · hata → `EmptyState` +
//   "Tekrar dene" · boş → RPC HER ZAMAN bir nesne döner ("kayıt yok" hâli
//   yoktur); boşluk DEĞER düzeyindedir ve her kart kendi `kullanim.hic` yer
//   tutucusunu gösterir (son giriş/son işlem null olabilir).
//
// Üst satırda `aktif_personel`/`aktif_veli` BİLEREK gösterilmez — o iki sayı
// Özet sekmesinde zaten var (spec §7.3 üst satırı üç kart sayar); tipte
// dururlar, ekranda tekrarlanmazlar.
const M = PLATFORM_ADMIN_METIN.detay;
const K = PLATFORM_ADMIN_METIN.kullanim;

export interface KullanimSekmesiProps {
  orgId: string;
}

export function KullanimSekmesi({ orgId }: KullanimSekmesiProps) {
  const query = useQuery({
    queryKey: platformAdminKeys.usage(orgId),
    queryFn: () => fetchAdminOrgUsage(orgId),
    enabled: Boolean(orgId),
  });

  if (query.isPending) {
    return (
      <div className="flex flex-col gap-4">
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          <Skeleton className="h-28 w-full" />
          <Skeleton className="h-28 w-full" />
          <Skeleton className="h-28 w-full" />
        </div>
        <Skeleton className="h-28 w-full" />
      </div>
    );
  }

  if (query.isError) {
    // `mapPlatformAdminError` ile AYNI `.includes` kalıbı — yetkisiz, hata
    // durumundan AYRI bir dördüncü durumdur (kilit ikonu + izin metni).
    if (query.error instanceof Error && query.error.message.includes('yetkisiz')) {
      return <UnauthorizedState title={PLATFORM_ADMIN_METIN.denetim.yetkisiz} />;
    }
    return (
      <EmptyState
        title={M.hata.baslik}
        description={mapPlatformAdminError(query.error)}
        action={<Button onClick={() => void query.refetch()}>{M.hata.tekrarDene}</Button>}
      />
    );
  }

  const kullanim = query.data;

  return (
    <div className="flex flex-col gap-6">
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        <Stat
          label={K.sonGiris}
          value={kullanim.sonGiris ? formatAbonelikBitisi(kullanim.sonGiris) : K.hic}
        />
        <Stat
          label={K.sonIslem}
          value={kullanim.sonIslem ? formatAbonelikBitisi(kullanim.sonIslem) : K.hic}
        />
        {/* `plan_var` false iken limit BİLİNMEZ — detail.tsx'in `eslesenPlan`
            kararıyla AYNI ilke: "limit yok"u "Sınırsız" diye BEYAN ETMEMEK
            için düz `Stat`a düşülür ve etiket de limitsiz sürümdür. */}
        {kullanim.planVar ? (
          <LimitliSayiKarti label={K.cocukLimit} kullanilan={kullanim.cocuk} limit={kullanim.cocukLimit} />
        ) : (
          <Stat label={M.sayilar.cocuk} value={kullanim.cocuk} />
        )}
      </div>

      <div className="flex flex-col gap-3">
        <h2 className="text-subtitle font-semibold text-natural-text">{K.son30g.baslik}</h2>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          <Stat label={K.son30g.yoklamaGunu} value={kullanim.son30g.yoklamaGunu} />
          <Stat label={K.son30g.gunlukRapor} value={kullanim.son30g.gunlukRapor} />
          <Stat label={K.son30g.duyuru} value={kullanim.son30g.duyuru} />
          <Stat label={K.son30g.fatura} value={kullanim.son30g.fatura} />
          <Stat label={K.son30g.destekTalebi} value={kullanim.son30g.destekTalebi} />
        </div>
      </div>
    </div>
  );
}
```

- [ ] **Step 8: `detail.tsx` — ithalatları güncelle**

`apps/web/src/routes/admin/organizations/detail.tsx` — api ithalat bloğu (satır 17-27).
Blok METİNLE bulunur; satır numarası yalnız yön göstericidir.

Eski:

```tsx
import {
  platformAdminKeys,
  fetchOrganizationDetail,
  fetchOrgStaff,
  fetchOrgAudit,
  fetchAdminOrganizations,
  fetchAdminPlans,
  setOrgStatus,
  type AdminOrganizationRow,
  type SubscriptionStatus,
} from '../../../features/platform-admin/api';
```

Yeni:

```tsx
import {
  platformAdminKeys,
  fetchOrganizationDetail,
  fetchOrgStaff,
  fetchAdminOrganizations,
  fetchAdminPlans,
  setOrgStatus,
  type AdminOrganizationRow,
  type SubscriptionStatus,
} from '../../../features/platform-admin/api';
```

Aynı dosyada diyalog ithalat bloğu (satır 29-33). Blok METİNLE bulunur; satır numarası yalnız
yön göstericidir.

Eski:

```tsx
import {
  ExtendSubscriptionDialog,
  ChangePlanDialog,
  FeatureOverrideSheet,
} from '../../../features/platform-admin/components/manage-org-dialogs';
```

Yeni:

```tsx
import {
  ExtendSubscriptionDialog,
  ChangePlanDialog,
  FeatureOverrideSheet,
} from '../../../features/platform-admin/components/manage-org-dialogs';
// G39 Task 5 (docs/plans/39-denetim-kullanim.md; spec §7.2/§7.3) — üç bileşen:
// `AuditListesi` (Task 4) `islemGecmisi` sekmesinin YERİNİ alır (kapsam
// sabit 'okul'); `KullanimSekmesi` 5. sekmedir; `LimitliSayiKarti` bu
// dosyadan `components/limitli-sayi-karti.tsx`'e çıkarıldı (ikinci tüketici
// Kullanım sekmesi) — gövdesi AYNEN taşındı, burada yalnız ithal edilir.
import { AuditListesi } from '../../../features/platform-admin/components/audit-listesi';
import { KullanimSekmesi } from '../../../features/platform-admin/components/kullanim-sekmesi';
import { LimitliSayiKarti } from '../../../features/platform-admin/components/limitli-sayi-karti';
```

- [ ] **Step 9: `detail.tsx` — yerel `LimitliSayiKarti`'yi kaldır**

`apps/web/src/routes/admin/organizations/detail.tsx` — satır 112-147 (arayüz + yorum bloğu +
fonksiyon + ardındaki boş satır). Blok METİNLE bulunur; satır numarası yalnız yön göstericidir.
Aşağıdaki blok TAMAMEN silinir (gövdesi Step 6'da
`limitli-sayi-karti.tsx`'e taşındı; kopya BIRAKILMAZ):

Eski:

```tsx
interface LimitliSayiKartiProps {
  label: string;
  kullanilan: number;
  limit: number | null;
}

// Stat bileşeninin (components/ui/stat.tsx) AYNI CardContent sınıfları —
// yalnız hint'in ALTINA dashboard'daki (routes/admin/index.tsx DAGILIM_
// SIRASI bloğu) İLE AYNI ince doluluk çubuğu eklenir. limit null iken
// çubuk hiç RENDER EDİLMEZ (devir notu 4) — hint metni (`limitDoluluk`)
// zaten 'Sınırsız' yazıyor olacağından ayrıca boş bir çubuk göstermek
// yanıltıcı olurdu.
function LimitliSayiKarti({ label, kullanilan, limit }: LimitliSayiKartiProps) {
  const yuzde = limit && limit > 0 ? Math.min(100, Math.round((kullanilan / limit) * 100)) : 0;
  return (
    <Card>
      <CardContent className="pt-6">
        <p className="text-caption text-natural-text-secondary">{label}</p>
        <p className="mt-1 text-display font-bold tabular-mono text-natural-text">{kullanilan}</p>
        <p className="mt-1 text-caption text-natural-text-muted">{M.sayilar.limitDoluluk(kullanilan, limit)}</p>
        {limit !== null ? (
          // Final inceleme dalgası (bulgu I1) — ray `bg-natural-surface`
          // Card zemini (beyaz) üstünde yalnız 1.06:1 veriyordu (görünmez).
          // `bg-natural-border-subtle`ye geçti; dolgu (bg-natural-accent) BU
          // EKRANDA `bg-natural-border`yle hiç çakışmadığından DOKUNULMADI
          // (dashboard'daki DAGILIM_SIRASI 'yok' dolgusu ayrı bir çakışma
          // vakasıydı, o dosyada çözüldü).
          <span className="mt-2 block h-2 overflow-hidden rounded-full bg-natural-border-subtle">
            <span className="block h-full bg-natural-accent" style={{ width: `${yuzde}%` }} />
          </span>
        ) : null}
      </CardContent>
    </Card>
  );
}

```

Yeni: (blok tamamen kaldırılır — `const ROLE_SET`/`toRole` bloğu ile
`export default function AdminOrgDetailPage()` satırı arasında yalnız TEK boş satır kalır.)

Not: `Card`, `CardContent`, `CardHeader`, `CardTitle` ithalatı DEĞİŞMEZ — künye kartı
dördünü de, abonelik/personel tabloları `Card`ı kullanmaya devam eder.

Ayrıca dosya başı yorumundaki iki `LimitliSayiKarti` satırı (69 ve 72) "yerel" ifadesinden
arındırılır: bileşen artık `features/platform-admin/components/limitli-sayi-karti.tsx`'tedir
(ikinci tüketici Kullanım sekmesi) — yorum bu dosyaya işaret eder.

- [ ] **Step 10: `detail.tsx` — `auditQuery` sorgusunu kaldır**

`apps/web/src/routes/admin/organizations/detail.tsx` — satır 165-178. Blok METİNLE bulunur;
satır numarası yalnız yön göstericidir.

Eski:

```tsx
  const staffQuery = useQuery({
    queryKey: platformAdminKeys.staff(orgId),
    queryFn: () => fetchOrgStaff(orgId),
    enabled: Boolean(orgId),
  });
  const auditQuery = useQuery({
    queryKey: platformAdminKeys.audit(orgId),
    queryFn: () => fetchOrgAudit(orgId),
    enabled: Boolean(orgId),
  });
  const listQuery = useQuery({
    queryKey: platformAdminKeys.organizations(),
    queryFn: fetchAdminOrganizations,
  });
```

Yeni:

```tsx
  const staffQuery = useQuery({
    queryKey: platformAdminKeys.staff(orgId),
    queryFn: () => fetchOrgStaff(orgId),
    enabled: Boolean(orgId),
  });
  // G39 Task 5 — `auditQuery` KALDIRILDI: denetim sorgusunu artık
  // `AuditListesi` kendi içinde (`platformAdminKeys.auditList(filtre)`)
  // kurar ve YALNIZ sekme açıldığında koşar (Radix Tabs pasif sekmeyi mount
  // etmez) — ekran açılışındaki istek sayısı bir azaldı.
  const listQuery = useQuery({
    queryKey: platformAdminKeys.organizations(),
    queryFn: fetchAdminOrganizations,
  });
```

- [ ] **Step 11: `detail.tsx` — 5. sekme düğmesini ekle**

`apps/web/src/routes/admin/organizations/detail.tsx` — `TabsList` bloğu (satır 326-331). Blok
METİNLE bulunur; satır numarası yalnız yön göstericidir.

Eski:

```tsx
        <TabsList>
          <TabsTrigger value="ozet">{M.sekmeler.ozet}</TabsTrigger>
          <TabsTrigger value="abonelik">{M.sekmeler.abonelik}</TabsTrigger>
          <TabsTrigger value="personel">{M.sekmeler.personel}</TabsTrigger>
          <TabsTrigger value="islemGecmisi">{M.sekmeler.islemGecmisi}</TabsTrigger>
        </TabsList>
```

Yeni:

```tsx
        <TabsList>
          <TabsTrigger value="ozet">{M.sekmeler.ozet}</TabsTrigger>
          <TabsTrigger value="abonelik">{M.sekmeler.abonelik}</TabsTrigger>
          <TabsTrigger value="personel">{M.sekmeler.personel}</TabsTrigger>
          <TabsTrigger value="islemGecmisi">{M.sekmeler.islemGecmisi}</TabsTrigger>
          {/* G39 Task 5 (spec §7.3) — 5. sekme: tek RPC'li kullanım özeti. */}
          <TabsTrigger value="kullanim">{M.sekmeler.kullanim}</TabsTrigger>
        </TabsList>
```

- [ ] **Step 12: `detail.tsx` — `islemGecmisi` gövdesini değiştir + `kullanim` sekmesini ekle**

`apps/web/src/routes/admin/organizations/detail.tsx` — satır 465-506 (`islemGecmisi`
`TabsContent`'inin tamamı + kapanış `</Tabs>`). Blok METİNLE bulunur; satır numarası yalnız
yön göstericidir.

Eski:

```tsx
        <TabsContent value="islemGecmisi">
          {auditQuery.isPending ? (
            <div className="flex flex-col gap-3">
              <Skeleton className="h-11 w-full" />
              <Skeleton className="h-11 w-full" />
            </div>
          ) : auditQuery.isError ? (
            <EmptyState
              title={M.hata.baslik}
              description={mapPlatformAdminError(auditQuery.error)}
              action={<Button onClick={() => void auditQuery.refetch()}>{M.hata.tekrarDene}</Button>}
            />
          ) : (auditQuery.data ?? []).length === 0 ? (
            <EmptyState title={M.islemGecmisi.bos} />
          ) : (
            <Card className="overflow-x-auto">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="border-b border-natural-border-subtle bg-natural-cream text-caption font-semibold text-natural-text-muted">
                    <th className="px-4 py-3 font-semibold">{M.islemGecmisi.kolonlar.islem}</th>
                    <th className="px-4 py-3 font-semibold">{M.islemGecmisi.kolonlar.tarih}</th>
                    <th className="px-4 py-3 font-semibold">{M.islemGecmisi.kolonlar.yapan}</th>
                  </tr>
                </thead>
                <tbody>
                  {(auditQuery.data ?? []).map((satir) => (
                    <tr key={satir.id} className="border-b border-natural-border-subtle last:border-b-0">
                      <td className="px-4 py-3 text-body text-natural-text">
                        {M.islemGecmisi.aksiyonEtiketi[satir.action] ?? satir.action}
                      </td>
                      <td className="px-4 py-3 text-body text-natural-text">{formatAbonelikBitisi(satir.createdAt)}</td>
                      <td className="px-4 py-3 text-body text-natural-text">
                        {satir.actorEmail ?? PLATFORM_ADMIN_METIN.planYok}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>
          )}
        </TabsContent>
      </Tabs>
```

Yeni:

```tsx
        <TabsContent value="islemGecmisi">
          {/* G39 Task 5 (spec §7.2) — sekmenin kendi tablosu/sorgusu KALKTI:
              platform-geneli `/admin/audit` ekranıyla AYNI bileşen, yalnız
              `organizationId` verilerek kapsam 'okul'a sabitlenir (okul
              filtresi gizlenir). Aksiyon etiketleri artık `features/audit/
              etiketler.ts` yaprak sözlüğünden gelir. */}
          <AuditListesi organizationId={orgId} />
        </TabsContent>

        <TabsContent value="kullanim">
          <KullanimSekmesi orgId={orgId} />
        </TabsContent>
      </Tabs>
```

- [ ] **Step 13: Testi koş, GREEN**

Run (apps/web içinde): `npm run test -- --run tests/routes/admin-org-detail.test.tsx`
Expected: PASS — 1 dosya; `islemGecmisi` bağlantısı 2 test + Kullanım sekmesi 4 test dahil
tüm testler yeşil.

Run (apps/web içinde): `grep -c "mockedAudit\b" tests/routes/admin-org-detail.test.tsx`
Expected: `0` — eski `fetchOrgAudit` sarmalayıcısından hiçbir kalıntı yok
(`mockedAuditList` ayrı bir addır, `\b` sınırı onu saymaz).

- [ ] **Step 14: `platform-admin-messages.test.ts` — `aksiyonEtiketi` testlerini yaprak sözlüğe çevir (RED)**

`apps/web/tests/features/platform-admin-messages.test.ts` iki bloğu değişir.

**(a) İthal satırları — eski (satır 5-6):**

```ts
import { describe, it, expect } from 'vitest';
import { PLATFORM_ADMIN_METIN, mapPlatformAdminError } from '../../src/features/platform-admin/messages';
```

**yeni:**

```ts
import { describe, it, expect } from 'vitest';
import { PLATFORM_ADMIN_METIN, mapPlatformAdminError } from '../../src/features/platform-admin/messages';
// G39 Task 5 — `detay.islemGecmisi` sözlüğünün TAMAMI (kolonlar + bos +
// aksiyonEtiketi) BU commit'te silindi: tek tüketicisi olan detail.tsx'in
// işlem geçmişi tablosu `AuditListesi`ye döndü. Aksiyon-etiketi kapsamını
// sınayan iki test yok OLMADI, kaynağını DEĞİŞTİRDİ (tek doğru kaynak artık
// yaprak sözlük, spec §7.2).
import { AUDIT_ISLEM_ETIKETLERI } from '../../src/features/audit/etiketler';
```

**(b) `aksiyonEtiketi`ye bakan iki test — eski (`'işlem geçmişi aksiyon etiketleri RPC
kataloğunu kapsar'` + G37 describe'ındaki `'işlem geçmişi etiketleri 5 support_ticket.*
aksiyonunu kapsar'`):**

```ts
  it('işlem geçmişi aksiyon etiketleri RPC kataloğunu kapsar', () => {
    for (const aksiyon of [
      'subscription.extended', 'subscription.plan_changed', 'org.suspended',
      'org.reactivated', 'feature.override_changed', 'subscription.upgrade_requested',
    ]) {
      expect(PLATFORM_ADMIN_METIN.detay.islemGecmisi.aksiyonEtiketi[aksiyon]).toBeTruthy();
    }
  });
```

ve

```ts
  it('işlem geçmişi etiketleri 5 support_ticket.* aksiyonunu kapsar', () => {
    for (const aksiyon of [
      'support_ticket.opened', 'support_ticket.replied', 'support_ticket.closed',
      'support_ticket.priority_changed', 'support_ticket.attachment_uploaded',
    ]) {
      expect(PLATFORM_ADMIN_METIN.detay.islemGecmisi.aksiyonEtiketi[aksiyon]).toBeTruthy();
    }
  });
```

**yeni** (sırasıyla AYNI konumlarda):

```ts
  it('panel aksiyon etiketleri artık YAPRAK sözlükten gelir (islemGecmisi kopyası YOK)', () => {
    for (const aksiyon of [
      'subscription.extended', 'subscription.plan_changed', 'org.suspended',
      'org.reactivated', 'feature.override_changed', 'subscription.upgrade_requested',
    ] as const) {
      expect(AUDIT_ISLEM_ETIKETLERI[aksiyon]).toBeTruthy();
    }
    // Sözlüğün GERÇEKTEN gittiğinin bekçisi: kopya geri sızarsa bu satır kırılır.
    expect('islemGecmisi' in PLATFORM_ADMIN_METIN.detay).toBe(false);
  });
```

ve

```ts
  it('5 support_ticket.* aksiyonunun etiketi yaprak sözlükte var', () => {
    for (const aksiyon of [
      'support_ticket.opened', 'support_ticket.replied', 'support_ticket.closed',
      'support_ticket.priority_changed', 'support_ticket.attachment_uploaded',
    ] as const) {
      expect(AUDIT_ISLEM_ETIKETLERI[aksiyon]).toBeTruthy();
    }
  });
```

- [ ] **Step 15: Mesaj testini koş, RED olduğunu gör**

Run (apps/web içinde): `npm run test -- --run tests/features/platform-admin-messages.test.ts`
Expected: FAIL — TEK bir iddia kırmızı: `'islemGecmisi' in PLATFORM_ADMIN_METIN.detay`
hâlâ `true` (sözlük Step 16'da silinecek). Diğer tüm testler (Task 3'ün eklediği G39
describe'ı dahil) PASS.

- [ ] **Step 16: `messages.ts` — `detay.islemGecmisi` sözlüğünü sil (eski → yeni)**

`apps/web/src/features/platform-admin/messages.ts` satır 203-224. Task 3 bu bloğa DOKUNMADI
(yalnız `kabuk.denetim`, `detay.sekmeler.kullanim` ve dosya sonuna `denetim`/`kullanim`
ekledi) — dolayısıyla aşağıdaki "eski" metin Task 3'ten sonra da repo gerçeğidir. **eski:**

```ts
    islemGecmisi: {
      kolonlar: { islem: 'İşlem', tarih: 'Tarih', yapan: 'Yapan' },
      bos: 'Bu okula yapılmış platform işlemi yok.',
      aksiyonEtiketi: {
        'subscription.extended': 'Abonelik uzatıldı',
        'subscription.plan_changed': 'Paket değiştirildi',
        'org.suspended': 'Askıya alındı',
        'org.reactivated': 'Aktifleştirildi',
        'feature.override_changed': 'Özellik ayrıcalığı değişti',
        'subscription.upgrade_requested': 'Yükseltme talebi geldi',
        // G36 (talep merkezi, Görev 6) — admin_resolve_subscription_request
        // ve talep oluşumu audit_log'a yeni action string'leri yazar.
        'subscription_request.created': 'Abonelik talebi geldi',
        'subscription_request.resolved': 'Abonelik talebi sonuçlandırıldı',
        // G37 (destek modülü) — 5 support_ticket.* aksiyonu.
        'support_ticket.opened': 'Destek talebi açıldı',
        'support_ticket.replied': 'Destek talebine yanıt yazıldı',
        'support_ticket.closed': 'Destek talebi kapatıldı',
        'support_ticket.priority_changed': 'Destek talebi önceliği değişti',
        'support_ticket.attachment_uploaded': 'Destek talebine görsel eklendi',
      } as Record<string, string>,
    },
```

**yeni:** (nesne TAMAMEN kaldırılır; yerine yalnız gerekçe yorumu kalır — `personel: { … },`
bloğunun kapanışı ile `hata: {` satırı arasında başka bir şey KALMAZ)

```ts
    // G39 Task 5 (spec §7.1/§7.2) — `islemGecmisi` sözlüğü SİLİNDİ: sekmenin
    // kendi tablosu kalktı, yerini `AuditListesi` aldı. Kolon başlıkları artık
    // `denetim.sutun.*`, boş durum `denetim.bos`, aksiyon etiketleri
    // `features/audit/etiketler.ts` (13'e karşı 103 kayıt, iki yönlü katalog
    // bekçili) — iki kopyanın ayrışma riski kapandı. Sekme ETİKETİ
    // (`detay.sekmeler.islemGecmisi`) YERİNDE DURUR.
```

- [ ] **Step 17: Mesaj testini koş, GREEN**

Run (apps/web içinde): `npm run test -- --run tests/features/platform-admin-messages.test.ts`
Expected: PASS (tamamı; `'islemGecmisi' in PLATFORM_ADMIN_METIN.detay` artık `false`).

- [ ] **Step 18: `api.ts` — `platformAdminKeys.audit` anahtarını sil (eski → yeni)**

`apps/web/src/features/platform-admin/api.ts`, `platformAdminKeys` içindeki dört satır. Task 3
bu satırlara DOKUNMADI (yalnız nesnenin SONUNA `auditList`/`usage` ekledi), dolayısıyla metin
Task 3'ten sonra da aynıdır. **eski:**

```ts
  organization: (id: string) => ['platform-admin', 'organization', id] as const,
  staff: (id: string) => ['platform-admin', 'staff', id] as const,
  audit: (id: string) => ['platform-admin', 'audit', id] as const,
  plans: () => ['platform-admin', 'plans'] as const,
```

**yeni:**

```ts
  organization: (id: string) => ['platform-admin', 'organization', id] as const,
  staff: (id: string) => ['platform-admin', 'staff', id] as const,
  // G39 Task 5 — `audit: (id)` SİLİNDİ: kaynağı `admin_list_org_audit` Task 1'de
  // emekli edildi, TEK tüketicisi olan detail.tsx'in `auditQuery`'si de BU
  // commit'te kalktı (Step 10). Yerini Task 3'ün eklediği, filtre nesnesini
  // taşıyan `auditList(filtre)` alır (nesnenin sonunda).
  plans: () => ['platform-admin', 'plans'] as const,
```

> Aynı `platformAdminKeys` nesnesinin başındaki blok yorumunda geçen "organization/staff/
> **audit**/dashboard/plans" sayımı da güncellenir: `audit` → `audit-list`.

- [ ] **Step 19: `api.ts` — `OrgAuditRow` tipini sil (eski → yeni)**

`apps/web/src/features/platform-admin/api.ts` — Task 3 ÖNCESİ satır 193-199. Task 3 dosyanın
başına bir ithal satırı ve `platformAdminKeys`'in sonuna anahtar eklediği için satır numarası
kaymıştır; blok METİNLE bulunur (metnin kendisi DEĞİŞMEDİ). **eski:**

```ts
export interface OrgAuditRow {
  id: number;
  action: string;
  createdAt: string;
  diff: Record<string, unknown> | null;
  actorEmail: string | null;
}
```

**yeni:** (blok tamamen kaldırılır — yerine hiçbir şey yazılmaz; `OrgStaffRow` ile
`AdminPlanRow` arasındaki boş satır düzeni korunur)

- [ ] **Step 20: `api.ts` — `fetchOrgAudit` fonksiyonunu sil (eski → yeni)**

`apps/web/src/features/platform-admin/api.ts` — Task 3 ÖNCESİ satır 242-248 (aynı kayma notu),
**eski:**

```ts
export async function fetchOrgAudit(organizationId: string): Promise<OrgAuditRow[]> {
  const { data, error } = await supabase.functions.invoke('platform-admin', {
    body: { action: 'list_audit', organizationId, limit: 50 },
  });
  if (error) throw new Error(await edgeErrorCode(error));
  return (data as { data: OrgAuditRow[] }).data;
}
```

**yeni:** (blok tamamen kaldırılır — `fetchOrgStaff` ile `fetchAdminPlans`'in dosya-başı
yorumu arasındaki boş satır düzeni korunur. Çağırdığı EF aksiyonu Task 1'de zaten silinmişti;
bu adım son ölü tüketiciyi kapatır.)

- [ ] **Step 21: Kalıntı taraması — `fetchOrgAudit`/`OrgAuditRow` tüketicisi kalmadı**

Run (repo kökü): `grep -rn "fetchOrgAudit\|OrgAuditRow\|platformAdminKeys.audit(" apps/web/src apps/web/tests | grep -v "^\S*: *//"`
Expected: ÇIKTI YOK — kalan tek isabetler Task 5'in KENDİ açıklama yorumlarıdır
(admin-org-detail.test.tsx'teki iki `// G39 Task 5 —` satırı); kod düzeyinde tüketici YOK.

Run (repo kökü): `grep -rn "function LimitliSayiKarti" apps/web/src`
Expected: TEK satır — `apps/web/src/features/platform-admin/components/limitli-sayi-karti.tsx`
(kopya bırakılmadı).

- [ ] **Step 22: Hedefli testler**

Run (apps/web içinde): `npm run test -- --run tests/routes/admin-org-detail.test.tsx tests/routes/admin-audit.test.tsx tests/components/admin-shell.test.tsx tests/features/platform-admin-messages.test.ts tests/features/platform-admin-api.test.ts tests/features/audit-etiketler-yaprak.test.ts tests/features/audit-etiketleri.test.ts tests/routes/settings-privacy.test.tsx`
Expected: 8 dosya PASS. Task 4'ün `/admin/audit` testi ve nav testi bu görevin
değişikliklerinden ETKİLENMEZ (aynı `AuditListesi` bileşeni iki yerde tüketilir);
`platform-admin-api.test.ts` silinen üç sembole HİÇ bakmıyordu, yeşil kalır.

- [ ] **Step 23: Görev sonu doğrulama kapısı — DÖRDÜ DE YEŞİL**

Sıra bağlayıcıdır; herhangi biri kırmızıysa görev BİTMEMİŞTİR.

1. Run (apps/web içinde): `npm run test -- --run`
   Expected: TAM paket yeşil. Bu görevin silmeleri (`fetchOrgAudit`, `OrgAuditRow`,
   `platformAdminKeys.audit`, `detay.islemGecmisi`) tüketicileriyle AYNI commit'te
   yapıldığı için hiçbir dosya açıkta kalmaz.
2. Run (apps/web içinde): `npm run lint`
   Expected: 0 hata — `detail.tsx`'te kullanılmayan ithalat kalmadı (`fetchOrgAudit` gitti;
   `Card`/`CardContent`/`Skeleton`/`EmptyState`/`Button`/`formatAbonelikBitisi`/
   `mapPlatformAdminError` hâlâ başka dallarda kullanılıyor).
3. Run (apps/web içinde): `npm run build`
   Expected: `tsc --noEmit` + `vite build` başarılı.
4. Run (apps/web içinde): `npm run check:bundle`
   Expected: entry ≤ 260 KB — `/admin/organizations/:id` LAZY rota; iki yeni bileşen de panel
   chunk'ında, giriş paketi DEĞİŞMEZ (ölçülen değer rapora yazılır; taban 230.92 KB).

- [ ] **Step 24: Commit**

```bash
git add apps/web/src/features/platform-admin/components/limitli-sayi-karti.tsx apps/web/src/features/platform-admin/components/kullanim-sekmesi.tsx apps/web/src/routes/admin/organizations/detail.tsx apps/web/src/features/platform-admin/api.ts apps/web/src/features/platform-admin/messages.ts apps/web/tests/routes/admin-org-detail.test.tsx apps/web/tests/features/platform-admin-messages.test.ts
git commit -m "feat(denetim): okul detayi islem gecmisi AuditListesi'ne, Kullanim sekmesi eklendi (G39 Task 5)

islemGecmisi sekmesi kendi tablosunu birakip AuditListesi'ne dondu (kapsam
'okul'); 5. sekme KullanimSekmesi + LimitliSayiKarti detail.tsx'ten cikarildi.
Ayni commit'te eski okuma yolu tamamen kalkti: fetchOrgAudit, OrgAuditRow,
platformAdminKeys.audit ve detay.islemGecmisi sozlugu silindi (tuketicileri bu
commit'te kalktigi icin build/test hicbir asamada kirilmadi).

Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>"
```

---


---

### Task 6: Doğrulama (tam koşu + iki-tema canlı tur) + dokümantasyon (kapanış)

**Files:**
- Modify: `teknik-mimari.md` (§5.1 platform_admin hücresi + RPC sayacı; §7.2c `admin_list_org_audit` 13-liste notu → `admin_audit_actions()` 19-liste + korelasyon dalı; yeni `### 7.2q G39 — Denetim görüntüleyici + kullanım kartı`; §11.1 yeni satır `/admin/audit` + `/admin/organizations/:id` 5 sekme; §11.2 işaretçi)
- Modify: `docs/superpowers/specs/2026-08-26-platform-admin-panel-ap4-design.md` (§7.2 "Yapan" sütunu `aktor_email` — §7.1 ile hizalama; başlığa "Uygulama revizyonu (G39 kapanış)" notu; §10'a plan incelemesinden çıkan kabul edilen kısıtlar)
- Modify: `legal/incident.md` (Adım 2: "`/admin/audit` sayfasındaki 'Tüm destek oturumlarını kapat' düğmesi (G39)" — artık gerçek)
- Modify: `CLAUDE.md` (migration damga notu: "bugün: `20260828240000`'den sonra")
- Create: `docs/audit/39-denetim-kullanim.md` (kapanış raporu)
- Modify: `docs/plans/39-denetim-kullanim.md` (bu dosya — Global Constraints'teki bundle sayısını gerçek sonuçla güncelle; başka değişiklik YOK)

**Interfaces:** Consumes Task 1-5'in tamamı. Produces: kapanış raporu (Fable'ın hafıza/push kararına girdi) — AP4 serisinin (G38+G39) kapanışı.

- [ ] **Step 1: Tam koşu**

Run (repo kökü): `npx supabase db reset; npx supabase test db` → tüm dosyalar yeşil (`91` → Task 2'nin plan(N) son değeri; `87` güncel; `90`/`74`/`80` G38 değerleri değişmeden).
Run (apps/web): `npm run test -- --run` → tüm dosyalar yeşil (0 skip; toplam sayı rapora) · `npm run lint` → 0 · `npm run build` → başarılı · `npm run check:bundle` → entry ≤ 260 KB (sayı rapora; `/admin/audit` ve detay sekmesi LAZY — `audit-etiketler` Record'u panel chunk'ında, entry'de DEĞİL; entry farkını G38 kapanışı 230.92 ile karşılaştır).
Ölçüm: `explain (analyze, buffers) select * from admin_list_audit('{"kapsam":"tumu"}'::jsonb);`
çıktısı kapanış raporu `docs/audit/39-denetim-kullanim.md` §3'e yapıştırılsın; `Sort` düğümü
`external merge` gösterirse §10 borcuna `audit_log (id desc) where action = any(...)` partial
indeksi satırı yazılsın.

- [ ] **Step 2: RPC dumanı (yerel yığın, GERÇEK JWT)**

`docs/audit/38-destek-oturumu.md` §4 ön hazırlığı AYNEN (org'suz `padmin-duman@ornek.local` + `Duman Anaokulu`; `demo-mudur` bayrak ALMAZ; konteyner `supabase_db_anaokulu`). PostgREST (`/rest/v1/rpc/...`) ile:
1. padmin JWT `admin_list_audit` `{"p":{"kapsam":"tumu"}}` → 200 (izin-listesi satırları; `diff`/`aktor_ad` alanı YOK; `support_ticket.opened` satırında `ip` null) · `{"p":{"kapsam":"platform"}}` → yalnız `organization_id` null satırlar · `{"p":{"kapsam":"okul","organization_id":"<org>"}}` → 200 · `{"p":{"kapsam":"okul"}}` → **400** `gecersiz_girdi` · `{"p":{"kapsam":"x"}}` → 400 · `{"p":{"kapsam":"tumu","islem":"child.created"}}` → 200 boş dizi · `{"p":{"kapsam":"tumu","baslangic":"2026-09-01","bitis":"2026-08-01"}}` → 400.
2. Korelasyon: padmin `admin_start_support_session` (Duman Anaokulu, salt-okuma) → `pii.viewed` üreten bir okuma (örn. `log_pii_view` çağrısı ya da `/children/:id` ekranından maske açma — hangisi seçildiği rapora) → `end_support_session` → `admin_list_audit kapsam=okul` → o satır `destek_oturumu_id` dolu ve `ip` dolu; oturum penceresi DIŞI aynı aksiyon (owner JWT ile) → listede YOK.
3. `admin_get_org_usage {"p_org":"<org>"}` → 200 anahtar kümesi tam; `{"p_org":null}` → 400; rastgele uuid → 404 `bulunamadi`; owner JWT → 401 `yetkisiz`.
4. `admin_list_org_audit` → 404 (`PGRST202` — fonksiyon yok); `platform-admin` EF `{"action":"list_audit"}` → 400 `gecersiz_girdi` (action silindi).
5. `admin_end_all_support_sessions` (açık oturum yokken) → 0.
6. Temizlik: bayrak `false`; EF sunumu durdurulur.
Sonuçları `docs/audit/39-denetim-kullanim.md` §4'e madde madde (HTTP durumu + gövde özeti).

- [ ] **Step 3: İki-tema canlı tur (Playwright MCP, `npm run dev`)**

padmin girişi → `/admin` (nav 6. öğe "Denetim") → `/admin/audit` (liste: Tarih/Okul/İşlem/Yapan/Kayıt türü/IP; kapsam "Platform (okulsuz)" → "Platform" satırları; okul seçimi; işlem filtresi; tarih aralığı; "Daha fazla" — 51+ satır için ön hazırlıkta `generate_series` ile 60 `subscription.plan_changed` fikstür satırı psql ile; boş durum (liste dışı işlem); "Tüm destek oturumlarını kapat" → ConfirmDialog 'Evet, tümünü kapat' → toast "Açık destek oturumu yok") → `/admin/organizations/<id>` → "İşlem geçmişi" sekmesi (okul filtresi gizli, aynı bileşen) → "Kullanım" sekmesi (3 üst kart + "Son 30 gün" 5'li grid; `plan_var=false` okulda düz `Stat`) → oturum korelasyonu: destek oturumu aç → okul ekranında maske aç → oturumu kapat → `/admin/audit`'te "Destek oturumu" pili. Her ekran AÇIK + KOYU, 375/1024/1440 (`NN-ad-light/dark.png`, `.playwright-mcp/g39-duman/`), `browser_console_messages` 0 G39 hatası. Sonuç §5'e.

- [ ] **Step 4: teknik-mimari.md güncellemeleri**

- **§5.1** platform_admin hücresi: "G39: + Denetim `/admin/audit` + Kullanım sekmesi"; cross-tenant DEFINER RPC sayacı: +`admin_list_audit`, +`admin_get_org_usage`, −`admin_list_org_audit` (net +1); `admin_audit_actions()` yardımcı (sayaca girmez).
- **§7.2c**: "`admin_list_org_audit` aksiyon listesi 13" notu → "G39: `admin_list_org_audit` DROP; `admin_audit_actions()` 19 anahtar (TS aynası `PLATFORM_AUDIT_ACTIONS`, bekçi `platform-audit-actions.test.ts`) + destek-oturumu korelasyon dalı (`support_sessions` penceresi × `actor_id`) — okulun operasyonel anahtarları yalnız platform operatörünün oturum içi eylemleri için görünür; `diff`/`aktor_ad` dönmez; `ip` yalnız korelasyonlu ya da aktörü platform operatörü olan satırlarda".
- Yeni **`### 7.2q G39 — Denetim görüntüleyici + kullanım kartı (YENİ, 2026-08-28)`** (7.2p'den sonra): `admin_list_audit` sözleşmesi (girdi/çıktı/görünürlük UNION/imleç), iki indeks, `admin_get_org_usage` anahtar kümesi (`plan_var` + `cocuk_limit` ayrımı; `mesaj` sayacı YOK gerekçesi), etiket modülü `features/audit/etiketler.ts` (privacy re-export), `AuditListesi` iki kullanım, "Tüm destek oturumlarını kapat" düğmesi, `platform-admin` EF `list_audit` silindi (17 action).
- **§11.1**: yeni satır `| 39 | Platform admin — Denetim görüntüleyici (G39: kapsam/okul/işlem/tarih filtreleri, imleç sayfalama, Destek-oturumu pili, "Tüm destek oturumlarını kapat") | /admin/audit | platform_admin | ✅ G39 |`; `/admin/organizations/:id` satırına "5 sekme: özet/abonelik/personel/işlem geçmişi (AuditListesi)/kullanım (G39)".
- **§11.2**: G39 işaretçisi (2 RPC + `admin_audit_actions()`).

- [ ] **Step 5: spec + `legal/incident.md` + `CLAUDE.md`**

- Spec §7.2 "Yapan (`aktor_ad ?? aktor_email` …)" → "Yapan (`aktor_email`)"; başlık notu; §10'a plan incelemesinden gelen kabul edilen kısıtlar (varsa). Spec §7.2'deki "(`destructive` `sm`" ifadesi "(`danger` `sm`" olarak düzeltilir — repoda `destructive` varyantı YOKTUR (components/ui/button.tsx: primary|secondary|ghost|danger).
- Spec §10 borç listesine ekle: "`public.admin_audit_actions()` BİLEREK `set search_path` TAŞIMAZ (SET'li SQL fonksiyonu inline/constant-fold EDİLEMEZ → `audit_log (action, id desc)` indeksi kullanılamaz). Supabase advisor bunu `function_search_path_mutable` diye işaretler; kapı `91_g39_denetim_kullanim.sql` assert #9'dur (`proconfig is null`)."
- `legal/incident.md` Adım 2 (satır 41-43): "düğmesi (`/admin/audit`) G39'da eklenir — o
  güne dek bu adım doğrudan RPC çağrısıyla yürütülür (no-op DEĞİL)." → "düğmesi
  (`/admin/audit`, ConfirmDialog 'Evet, tümünü kapat') G39 ile GERÇEKTİR; alternatif olarak
  `select public.admin_end_all_support_sessions()` doğrudan çağrılabilir."
- `CLAUDE.md` damga notu → `20260828240000`.

- [ ] **Step 6: Kapanış raporu**

`docs/audit/39-denetim-kullanim.md` — §1 Kapsam (spec §7/§8.2, K4-K6) · §2 Teslim (2 migration, 3 yeni SQL fonksiyonu, 1 DROP, 2 indeks, etiket modülü taşıma, 2 bileşen + 1 rota + nav, detay 5. sekme; commit listesi `git log --oneline <Task1-öncesi>..HEAD`) · §3 Test sayıları · §4 RPC dumanı · §5 İki-tema tur · §6 Kararlar/devir (ledger `Ruling:` satırları + deferred minor'lar + 🔒 kullanıcı kalemleri: dev→main/deploy onayı + G38'in açık kalemleri; AP4 serisi kapanış özeti: G35-G39; AP5 adayları — G38 §6(f) listesi + bu planın devirleri).
- tek yetkisiz metni: iki sekme de denetim.yetkisiz (Ruling G39-plan-1)

- [ ] **Step 7: Commit**

```bash
git add teknik-mimari.md docs/superpowers/specs/2026-08-26-platform-admin-panel-ap4-design.md legal/incident.md CLAUDE.md docs/audit/39-denetim-kullanim.md docs/plans/39-denetim-kullanim.md
git commit -m "docs(denetim): teknik-mimari G39 revizyonu + spec hizalama + incident.md + kapanis raporu (duman + iki-tema tur) (G39 Task 6)

Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>"
```

---

## Öz-inceleme notları (plan yazarı)

- **Spec kapsama:** §7.1 (`admin_audit_actions`, `admin_list_audit`, indeksler, DROP, `PLATFORM_AUDIT_ACTIONS` + bekçi, EF `list_audit` silme) → Task 1 · §7.3 RPC → Task 2 · §7.2 etiket modülü + panel api/messages EKLEMELERİ → Task 3 · §7.2 `AuditListesi` + `/admin/audit` + nav + "Tüm oturumları kapat" → Task 4 · §7.2 okul sekmesi + §7.3 "Kullanım" sekmesi + eski api/messages/sözlük SİLMELERİ → Task 5 · §8.2 doğrulama + §9 AP4-2 doküman → Task 6.
- **Ruling'ler:** "Yapan" = `aktor_email` (§7.1 ↔ §7.2 çelişkisi); `Button variant="danger"`; `KAYIT_TURU_BILINMIYOR='Diğer'`; her görev yeşil (silmeler Task 5'e, EF bloğu Task 1'e taşındı); `admin_audit_actions()` `set search_path` YOK (inline olsun; pgTAP `proconfig is null`); `kapsam` zorunlu (varsayılan yok); `destek_oturumu_id` çoklu pencerede en yeni oturum (`lateral … limit 1`); pgTAP 91 fikstüründe `locations` satırı yazılmaz (87 emsali; lokasyon trigger tuzağı); sayı assert'leri `is()` (fikstür org'ları transaction içinde).
- **Sayı tutarlılığı:** pgTAP 91 plan 52 → 80 (I-2 güvenlik düzeltmesi: BÖLÜM A'ya 1 fikstür satırı + 1 negatif assert eklendi, BÖLÜM A 51→52, BÖLÜM B 52-79→53-80); 87 plan(45) sabit (6 assert 1:1 dönüştü); migration damgaları 20260828230000/240000; EF action 18 → 17; nav 5 → 6; detay sekme 4 → 5.
- **İmza tutarlılığı:** `admin_list_audit(p jsonb)` 11 kolon (Task 1 SQL = Task 3 `AdminAuditQueryRow`/`fetchAdminAuditList` = Task 4 tüketim); `admin_get_org_usage` anahtarları (Task 2 = Task 3 `AdminOrgUsage` = Task 5 `KullanimSekmesi`); `platformAdminKeys.auditList/usage` (Task 3 tanım; Task 4/5 kullanım); `PLATFORM_AUDIT_ACTIONS` (Task 1 tanım; Task 4 Select); `AUDIT_ISLEM_ETIKETLERI`/`kayitTuruEtiketi` yeni yol `features/audit/etiketler` (Task 3; Task 4 tüketim; privacy re-export); `PLATFORM_ADMIN_METIN.denetim/kullanim/kabuk.denetim/detay.sekmeler.kullanim` (Task 3 tanım; Task 4/5 tüketim); `LimitliSayiKarti`/`KullanimSekmesi` export'ları (Task 5).
