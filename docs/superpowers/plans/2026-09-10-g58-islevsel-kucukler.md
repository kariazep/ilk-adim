# G58 · İşlevsel Küçük Boşluklar — Uygulama Planı

> **Ajan çalışanlar için:** Bu plan `fable-opus-sonnet` iş akışıyla (CLAUDE.md Orkestrasyon)
> dalga dalga koşulur. Her dalga tek bir Workflow çağrısıdır: Opus böler → Sonnet-A ‖ Sonnet-B
> yazar → Opus denetler. Adımlar `- [ ]` kutucuklarıyla izlenir. SDD skill'inin kendi ajan
> dağıtımı KULLANILMAZ.

**Amaç:** Yol haritası Faz 3'ün (G58) beş maddesinden bugün hâlâ AÇIK olanları kapatmak:
kura düzenleme modu (3.1), `/ozet/*` ekranlarına kampüs filtresi (3.3'ün açık kalan parçası),
ölü `child.view` izninin kaldırılması (3.4), gAAL `.catch` + çok-okullu kullanıcıda askı
kayması bildirimi (3.5'in açık kalan parçaları). Beş maddenin geri kalan alt kalemleri keşifte
BAYAT çıktı (aşağıda tablo) ve plana GİRMEZ.

**Mimari:** UI/istemci işleri mevcut feature modüllerinde (`features/lottery`, `features/summaries`,
`hooks/use-organization`, `routes/*`) ve mevcut metin kataloglarında; tek şema işi `role_can`
matrisinin yeniden tanımı (yeni migration + mevcut pgTAP fikstürünün senkronu). Yeni RPC YOK,
yeni Edge Function YOK, yeni bağımlılık YOK.

**Teknoloji:** React 19 + react-hook-form/zod + TanStack Query + Radix/cva `components/ui/` ·
PostgreSQL/PL-pgSQL + pgTAP · Vitest + Testing Library.

**Spec:** `docs/superpowers/plans/2026-09-09-kalan-isler-yol-haritasi.md` §"Faz 3 — G58"
(görev tablosu 3.1–3.5). Bu plan o tabloyu keşfe karşı doğrular, bayatları düşürür, kalanı
uygulanabilir görevlere açar.

## Küresel kısıtlar (spec + CLAUDE.md, her görev için örtük)

- Yeni migration damgası `20260909160000`'dan BÜYÜK. Bu planda ayrılan tek damga:
  `20260910100000` (Görev C1).
- `role_can(text,text)` **G40 POLİCY İSTİSNASIDIR**: üçlü revoke YAZILMAZ, `security definer`
  EKLENMEZ, `grant execute … to authenticated, anon;` satırı BİREBİR tekrarlanır
  (`20260908100000_g55_org_audit.sql:41-48`; pgTAP `95_g40_grant_paritesi.sql:205,217` bu
  istisnayı ölçer). Bu, CLAUDE.md fonksiyon kuralının belgeli tek istisnasıdır.
- `create or replace function` imza DEĞİŞTİRMEZ.
- `NOT IN (select …)` YASAK (vitest bekçisi `migration-not-in-guard.test.ts` yeni migration'ı tarar).
- Arayüz metni yalnız katalogdan (`*_METIN`); ham `<button>`/`<input>` yok; ham hex/`dark:` yok;
  `components/ui/` dışına yeni bileşen açılmaz.
- Query key kuralı (`features/locations/filter.ts:1-20`): anahtar YALNIZ `kampusAnahtari(...)`,
  `.eq()` yüklemi YALNIZ `kampusFiltresi(...)` ile kurulur; ikisi KARIŞTIRILMAZ.
- `/ozet/*` ekranlarında `useQuery` sayısı ARTMAZ (K-E3: ogretmen 5, veli 4).
- Sonnet'ler `npm run build` KOŞMAZ; yalnız `tsc --noEmit`, hedefli `vitest run <dosya>`,
  `npx -y supabase@2.116.0 test db` (ya da `db reset` + `test db`).
- Commit yalnız Fable atar; tip `feat|fix|docs|test|refactor|chore`, gövde Türkçe, trailer
  `Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>`. Push YOK (aşama kapanışı).

---

## Onay gereken kararlar (Fable önerisi kalın — kullanıcı onayı beklenir)

| # | Konu | Seçenekler | Öneri |
|---|---|---|---|
| D1 | 3.1 düzenleme modunun kapsamı | (a) `LotteryFormDialog` `lottery?: LotteryRow` alır: **draft** kurada tüm alanlar düzenlenir ve tam form `save_lottery`'e `lottery_id` ile gider; **locked** kurada temel alanlar (başlık/şablon/gruplar/referans tarihi/**tören tarihi-saati**) `<fieldset disabled>` ile salt-okunur, yalnız komisyon üyeleri + tören notları mevcut `saveLotteryMeta` ile kaydedilir; drawn/approved için düğme GÖSTERİLMEZ (drawn → RPC koşulsuz `gecersiz_durum`; approved zaten `results.tsx` meta dialogunda) · (b) düzenleme yalnız draft; locked için `draw.tsx`'e mevcut `LotteryMetaDialog` bağlanır (tarih alanı hiç görünmez) | **(a)** — roadmap kabul ölçütünü ("kilitli kurada tarih alanı disabled") harfiyen karşılar; tek dialog, tek giriş noktası. Locked'ta temel alanlar payload'a HİÇ GİRMEZ (TK-A "anahtar yoksa dokunma"), böylece jsonb yeniden-serileştirme farkından doğacak yanlış `gecersiz_durum` riski sıfırdır |
| D2 | 3.3 `/ozet/*` kampüs filtresinin derinliği | (a) İKİ ekran: `/ozet/ogretmen` TAM (5 tablonun hepsinde `location_id` var); `/ozet/veli`'de `children`/`invoices`/`daily_bulletins`/`message_threads` sunucu tarafında, veliler çocuk bağı üzerinden istemcide daraltılır; yalnız **davet sayısı** (`invitations`'ta `location_id` YOK) okul geneli kalır ve etiketle söylenir · (b) yalnız `/ozet/ogretmen` | **(a)** — veli tarafındaki tek istisna dürüstçe etiketlenir. Roadmap'teki "pgTAP" kabul ölçütü DÜŞER: yeni RPC yok, filtre istemci `.eq()`'sudur; bunun yerine api-seviyesi vitest (sorgu zincirine `location_id` yüklemi girdi mi) + rota vitest (çok kampüslü fikstürde sayı değişir). **Kabul ölçütü değiştiğinden onay gerekir.** |
| D3 | 3.4 `child.view` | (a) **KALDIR** (paylaşılan matris + `role_can` SQL + 2 vitest fikstürü + pgTAP 43 + teknik-mimari) · (b) koru ve bir yerde kullan | **(a)** — anahtar hiçbir policy/RPC/`can()` çağrısında yok (grep kanıtı aşağıda); gerçek kapı `children_select` RLS'idir. Aynı F8 notunu taşıyan `attendance.history`/`assistant.use` UI'da `can()` ile KULLANILIYOR, onlara DOKUNULMAZ |
| D4 | 3.5 çok-okullu kullanıcıda askı kayması | (a) aktif okul üyelik listesinden düşünce `localStorage` anahtarı temizlenir, ilk okula geçilir ve tek seferlik `toast.info` ("X okuluna erişimin kapatıldı, Y okuluna geçildi") · (b) `/organization-suspended`'a yönlendir | **(a)** — (b) hâlâ erişimi olan okulları kullanıcının önünden alır; askı ekranı üyeliksiz kullanıcı için tasarlandı |

D2 kabul ölçütünü roadmap tablosundan değiştirir → onay gerekir. D1/D3/D4 roadmap'in "kullanıcı
kararı" dediği ya da kapsamı somutlaştıran seçimlerdir.

---

## Faz 0 — Keşif çıktısı (Fable 2026-09-10 kendisi okudu; alt ajan YOK)

### Bayat çıkan kayıtlar (plana GİRMEZ)

| Roadmap kalemi | Gerçek durum | Kanıt |
|---|---|---|
| 3.2 Şoför atama geçmişi RPC'si + "Geçmiş" sekmesi | **KAPANMIŞ** (G21 Devir kapanışı A) — `fetchDriverAssignments` `.is('unassigned_at', null)` süzgeci kaldırıldı, TÜM geçmişi döner; detay diyaloğu kapanmış atamaları soluk satır + kapanış tarihiyle listeler. Tablo SELECT RLS'i (`driver_route_assignments_admin_select`) zaten yeterli, RPC gerekmez | `features/drivers/api.ts:193-217`, `sofor-detay-dialog.tsx:336-362`, `20260813100000_g21_sofor_sema.sql:195-204` |
| 3.3a Güzergâh formu `locationId` göndermiyor | **KAPANMIŞ** (G21 Devir kapanışı B) — form 5 alan toplar, `saveServiceRoute` `locationId` yollar | `guzergah-formu.tsx:26-28`, `transport/api.ts:228-248` |
| 3.3b `transportKeys.counts` kampüs taşımıyor | **KAPANMIŞ** — koşullu son-parça kalıbı | `transport/api.ts:45-52` |
| 3.3c `staffKeys.list` kampüs taşımıyor | **KAPANMIŞ** — `/staff` ve `/transport` `kampusAnahtari`+`kampusFiltresi` ile çağırır. `/leave` bare çağırır ama o ekranda kampüs seçici/`useLocations` YOK (org-geneli bilinçli) | `staff-members/api.ts:32-42`, `routes/staff/index.tsx:64-65`, `routes/transport/index.tsx:136-137` |
| 3.5 Y4 "poll 400, temiz yönlendirme yok" — tek-okullu hâli | **KAPANMIŞ** (G43 P4 Görev 8, KK9) — zil poll'u hata alınca üyelik sorgusu tazelenir, tek-okulluda `RequireOrg` askı ekranına yollar. **Açık kalan** yalnız ÇOK-OKULLU hâli (aktif okul sessizce kayar) → Görev C3 | `notification-bell.tsx:143-157` |
| 3.5 `RequireOrg` error dalı | **KAPANMIŞ** (G48) — `status === 'error'` → `UyelikGuardHatasi` | `routes/guards.tsx:145` |
| 3.5 `verify-email` tekrar gönder sayacı | **KAPANMIŞ** (G42 T15, commit `9e8c233a`) — 60 sn `setInterval` sayacı + `tekrarGonderBekle(kalan)` | `routes/auth/verify-email.tsx:17-33,54-57` |

### İzinli API'ler ve emsal konumları (kopyalanacak kalıplar)

| Alan | API / kalıp | Kaynak (dosya:satır) |
|---|---|---|
| Kura create çağrısı | `saveLottery(orgId, input: SaveLotteryV2Input): Promise<string>` → EF `manage-lottery` `action:'save_lottery'`, payload `lottery_id: null` | `features/lottery/api.ts:874-895` |
| Kura meta (locked) çağrısı | `saveLotteryMeta(orgId, lotteryId, {commissionMembers?, ceremonyNotes?, publicUntil?})` — yalnız verilen anahtarlar payload'a girer | `features/lottery/api.ts:1492-1508` |
| `save_lottery` UPDATE sözleşmesi (TK-A) | draft: title/period/ceremony_at/criteria HER ÇAĞRIDA zorunlu; locked/approved: bu anahtarlar opsiyonel, varsa mevcutla AYNI olmalı (`is distinct from` → locked `gecersiz_durum`, approved `kura_onaylandi`); drawn koşulsuz `gecersiz_durum`; v1 satır (`criteria.version ≠ 2`) koşulsuz `gecersiz_durum` (TK-B) | `20260829140000_g41_tanim_rpc.sql:47-66, 240-275, 311-393, 715-722` |
| Kura satırı tipi | `LotteryRow` — `criteria`, `status`, `ceremonyAt?`, `commissionMembers?`, `ceremonyNotes?` dolu gelir (`LOTTERY_SELECT`) | `features/lottery/api.ts:907-944, 977-979` |
| Form varsayılanları + şablon uygulama | `bosDegerler()`, `sablonUygula()`, `ageGroupsArray.replace()` / `tiersArray.replace()` (RHF field-array tuzağı yorumu) | `lottery-form-dialog.tsx:154-198, 322-340` |
| Prop'tan yeniden doldurma | `useEffect(() => { if (!open) return; …set…(lottery.x) }, [open, lottery])` | `lottery-meta-dialog.tsx:78-95` |
| ISO ↔ tarih/saat | `ceremonyToIso(dateStr, 'HH:mm')`, `toPickerDate`, `toFormDate`; ters yön `format(new Date(iso), 'HH:mm')` | `lottery-form-dialog.tsx:66-82`, `lottery-meta-dialog.tsx:86-93` |
| Hata → toast | `mapLotteryError(error)` → `LOTTERY_METIN.hatalar.gecersiz_durum` | `features/lottery/messages.ts:1142, 1235-1251` |
| Kura listesi + dialog kablosu | `draw.tsx` liste kartı (`lottery.status` dallanması) + `<LotteryFormDialog open={createOpen} …>` | `routes/lottery/draw.tsx:316-362` |
| Kampüs filtresi/anahtarı | `kampusFiltresi('all')→undefined`, `kampusAnahtari('all')→'all'`, `kampusCiktiEtiketi(locations, id)` | `features/locations/filter.ts:23-52` |
| Kampüs-duyarlı sorgu emsali | `queryKey: feeKeys.receiptQueue(orgId, kampusAnahtari(activeLocationId))` + `queryFn: fetchReceiptQueue(orgId, kampusFiltresi(activeLocationId))` | `routes/ozet/veli.tsx:68-71`, `routes/staff/index.tsx:64-65` |
| Opsiyonel `.eq('location_id')` | `let query = …; if (locationId) query = query.eq('location_id', locationId);` | `features/staff-members/api.ts:97-104` |
| `!inner` gömme + gömülü filtre (yalnız filtre varken) | `children!inner(…)` + `.eq('children.location_id', …)` — rol `children` SELECT'ine sahip olmalı (summaries.view = owner/admin, `children_select` tam) | `features/fees/api.ts:144-170` (tuzak notu), `features/bulletins/api.ts:336` |
| Supabase zincir mock'u (api testi) | `mockedFrom.mockImplementation((table) => …)` + `vi.fn(() => ({ eq: … }))` zinciri, `toHaveBeenCalledWith('organization_id', 'org-1')` | `tests/features/classes-api.test.ts:33-110` |
| Rota testi mock'ları | `vi.mock('../../src/hooks/use-locations')` + `mockedUseLocations.mockReturnValue({ locations, activeLocationId })`; summaries fetch fonksiyonları `vi.fn()` | `tests/routes/ozet-ogretmen.test.tsx:19-70` |
| `role_can` yeniden tanımı | `create or replace function public.role_can(p_role text, p_permission text) returns boolean language sql stable as $$ select case p_permission when … else false end; $$; grant execute … to authenticated, anon;` | `20260908100000_g55_org_audit.sql:64-107` |
| Matris kayma bekçileri | `tests/shared/permissions-bekci.test.ts` (BEKLENEN fikstür) ↔ `43_role_can.sql` (`plan(25)`) ↔ `PERMISSIONS` | `permissions-bekci.test.ts:6-17`, `43_role_can.sql:3-14` |
| gAAL çağrı kalıbı | `void supabase.auth.mfa.getAuthenticatorAssuranceLevel().then(({data,error}) => { if (!aktif) return; … })` — `.catch` YOK | `routes/mfa-gate.tsx:42-67`, `routes/guards.tsx:350-372` |
| gAAL test mock'u | `mockedGetAal = vi.mocked(supabase.auth.mfa.getAuthenticatorAssuranceLevel)`; `mockResolvedValue({data:{currentLevel,nextLevel}, error:null})` | `tests/routes/mfa-gate.test.tsx:24-33`, `tests/routes/guards.test.tsx:36,92` |
| Aktif okul seçimi | `memberships.find(m => m.organizationId === storedOrgId) ?? memberships[0]`; `ACTIVE_ORG_KEY` localStorage | `hooks/use-organization.tsx:76-78, 178-183` |
| Provider testi | `OrganizationProvider` + `useOrganization` tüketici; `mockedFrom`/`mockedRpc`; `createQueryClient()` | `tests/hooks/use-organization.test.tsx:11-27` |
| Layout metin kataloğu | `LAYOUT_METIN` | `components/layout/messages.ts:1` |

### Doğrulanmış gerçekler (planı şekillendirenler)

- `LotteryFormDialog` YALNIZ create: `saveLottery` `lottery_id: null` sabit gönderir; `draw.tsx`
  liste kartında draft/locked kura için hiçbir düğme yok (yalnız drawn/approved'da "Sonuçlara Git").
  Dönemde draft/locked/drawn'dan EN FAZLA biri var (kısmi indeks garantisi, `draw.tsx:119-123`).
- `DatePicker`'ın `disabled` prop'u bir **gün yüklemi**dir (`(date)=>boolean`), Trigger'ın boolean
  `disabled`'ı tip düzeyinde `Omit` edilmiştir (`date-picker.tsx:65-72`). Bütün alanı kilitlemenin
  `components/ui`'ye dokunmayan yolu: alanları saran `<fieldset disabled>` (yerel `disabled`
  ata-fieldset'ten miras alınır; jest-dom `toBeDisabled()` bunu tanır).
- `save_lottery` locked dalında `ceremony_at`/`title`/`criteria` anahtarı VARSA `is distinct from`
  ile karşılaştırılır; istemci criteria'yı yeniden serileştirdiğinde jsonb farkı çıkabilir. Bu yüzden
  locked'ta bu anahtarlar payload'a HİÇ konmaz (D1a). "Farklı değer → `gecersiz_durum`" dalı
  sunucuda ZATEN pgTAP'lıdır (`98_g41_akis_*.sql`); UI testi `saveLotteryMeta`'yı
  `gecersiz_durum` ile reddettirip toast'ı ölçer.
- `/ozet/ogretmen` 5 sorgusunun tablolarının HEPSİNDE `location_id` var (`staff_members`,
  `attendance`, `daily_reports`, `absence_notices`, `classes` — G20 19-tablo listesi
  `20260812100000_g20_lokasyon_kolonlar.sql:189-196`). `staff_leaves`'te YOK; izinli öğretmen
  listesi `staff_members(user_id,role,location_id)` gömmesiyle istemcide süzülür (ek sorgu YOK).
- `/ozet/veli`: `children`, `invoices`, `daily_bulletins` (`location_id not null`,
  `20260815120000:68`) doğrudan; `message_threads` `child_id` üzerinden `children!inner`;
  `guardians`/`child_guardians`/`invitations`/`bulletin_reads`'te `location_id` YOK. Veliler çocuk
  bağı ile istemcide süzülür; davet sayısı org geneli kalır (etiket).
- `child.view`: `packages/shared/src/permissions.ts:30` + `role_can` matrisinin 7 sürümünde tanımlı;
  `apps/web/src` altında `can('child.view')` ÇAĞRISI YOK; hiçbir policy/RPC okumaz
  (`20260818130000_g26_maskeleme_log.sql:23` "KULLANILMAZ" notu). Tanımlı yerler: `PERMISSIONS`,
  `43_role_can.sql:14`, `permissions-bekci.test.ts:17`, `permissions.test.ts:17`,
  `69_g26_maskeleme_log.sql:102` (yalnız açıklama metni), `teknik-mimari.md:1505` (parantez içi).
  `attendance.history`/`assistant.use` UI'da kullanılıyor (`nav-items.ts:41,66`,
  `routes/assistant.tsx:43`, `routes/attendance/*.tsx`) — DOKUNULMAZ.
- `role_can` son tanımı `20260908100000_g55_org_audit.sql:64-105` (31+1 `when` satırı).
- gAAL `.then` zinciri iki dosyada `.catch`'siz: `mfa-gate.tsx:44` (belgeli FAIL-OPEN kararı →
  `'gerekli-degil'`), `guards.tsx:354` (`error` dalı `'kurulum'`). Promise reddi bugün "yükleniyor"
  iskeletinde asılı kalır + unhandled rejection.
- Çok-okullu kullanıcıda aktif org üyelikten düşünce `organization` sessizce `memberships[0]`'a
  kayar (`use-organization.tsx:178-183`); `ACTIVE_ORG_KEY` bayat kalır; bildirim yok.
- Test taban çizgisi (G57 kapanışı): vitest 289 dosya / 5530 · pgTAP 112 dosya / 5449.
  Migration son damga `20260909160000`; pgTAP son numara `107`.

### Anti-pattern listesi (Opus denetimi bunları grep'ler)

`lottery_id` ile birlikte locked kurada `title|period|ceremony_at|criteria` gönderen payload ·
`saveLottery` imzasının değişmesi (mevcut 4 test `toHaveBeenCalledWith(orgId, input)`) ·
`DatePicker`'a boolean `disabled` geçme (tip hatası) · `components/ui/` altında değişiklik ·
ham `<button|<input` · gömülü Türkçe literal · `classKeys.list(orgId, kampusFiltresi(...))`
(anahtar/yüklem karışımı) · `/ozet/*`'te 6. `useQuery` · `!inner` gömmenin filtre YOKKEN de
uygulanması (mevcut testleri kırar, satır düşürür) · `role_can` migration'ında üçlü revoke ya
da `security definer` · `43_role_can.sql` `plan(25)` sayısının fikstürle uyumsuz kalması ·
`.catch` içinde `aktif` bayrağı kontrolsüz `setState` · toast metninin katalog dışı olması.

---

## Dalga A — Kura düzenleme modu (3.1, D1a) — 1 Workflow koşusu

Sahiplik önerisi: Sonnet-A = `features/lottery/api.ts` + `lottery-form-dialog.tsx` + iki test;
Sonnet-B = `features/lottery/messages.ts` + `routes/lottery/draw.tsx` + `lottery-draw.test.tsx`.
Opus, Sonnet-A'nın kullanacağı metin anahtarlarını (aşağıda A3) ÖNCEDEN sabitler.

### Görev A1 — `updateDraftLottery` (api)

**Dosyalar:**
- Modify: `apps/web/src/features/lottery/api.ts` (`saveLottery`'nin hemen altı, :895 sonrası)
- Modify: `apps/web/tests/features/lottery-api.test.ts` (`describe('saveLottery')` :1146 bloğunun altına yeni `describe`)

**Arayüzler:** Üretir:
`updateDraftLottery(orgId: string, lotteryId: string, input: SaveLotteryV2Input): Promise<string>`.
`saveLottery` ve `SaveLotteryV2Input` DEĞİŞMEZ.

- [ ] **Adım 1: Başarısız test** — `lottery-api.test.ts`:

```ts
describe('updateDraftLottery', () => {
  it('lottery_id dolu, geri kalan payload saveLottery ile aynı şekil (draft TK-A: tam form)', async () => {
    mockedInvoke.mockResolvedValue({ data: { data: 'lot-1' }, error: null });
    const result = await updateDraftLottery('org-1', 'lot-1', {
      title: 'Güz Kurası',
      period: '2027-2028',
      ceremonyAt: '2027-06-01T07:00:00.000Z',
      criteria: KRITER_V2,           // dosyadaki mevcut v2 fikstürü (saveLottery testleriyle AYNI nesne)
      commissionMembers: ['Ayşe Yılmaz'],
      ceremonyNotes: { itiraz_suresi_gun: 5 },
    });
    expect(result).toBe('lot-1');
    expect(mockedInvoke).toHaveBeenCalledWith('manage-lottery', {
      body: {
        action: 'save_lottery',
        payload: {
          organization_id: 'org-1',
          lottery_id: 'lot-1',
          title: 'Güz Kurası',
          period: '2027-2028',
          ceremony_at: '2027-06-01T07:00:00.000Z',
          criteria: KRITER_V2,
          commission_members: ['Ayşe Yılmaz'],
          ceremony_notes: { itiraz_suresi_gun: 5 },
        },
      },
    });
  });

  it('boş ceremonyNotes anahtarı payload\'a GİRMEZ; EF hatası edgeErrorCode ile fırlatılır', async () => {
    mockedInvoke.mockResolvedValue({ data: null, error: new Error('gecersiz_durum') });
    await expect(
      updateDraftLottery('org-1', 'lot-1', { title: 'K', period: '2027-2028', ceremonyAt: 'x', criteria: KRITER_V2, commissionMembers: [] }),
    ).rejects.toThrow('gecersiz_durum');
    const payload = mockedInvoke.mock.calls[0][1].body.payload as Record<string, unknown>;
    expect(payload).not.toHaveProperty('ceremony_notes');
  });
});
```

(`KRITER_V2` adı dosyada farklıysa mevcut saveLottery testinin kullandığı fikstür adı kullanılır;
EF hata mock'unun şekli dosyadaki `saveLottery` ret testiyle (:1213 civarı) BİREBİR aynı olur.)

- [ ] **Adım 2: Çalıştır, kırmızı gör** — `cd apps/web && npx vitest run tests/features/lottery-api.test.ts` → `updateDraftLottery is not a function`.

- [ ] **Adım 3: Uygulama** — `api.ts`, `saveLottery`'nin altına:

```ts
// G58 Görev A1 — DRAFT kurada tam-form güncelleme. TK-A (20260829140000_
// g41_tanim_rpc.sql:47-52): draft'ta title/period/ceremony_at/criteria HER
// ÇAĞRIDA ZORUNLU — payload saveLottery ile BİREBİR, yalnız `lottery_id`
// dolu. locked/approved kurada bu fonksiyon ÇAĞRILMAZ (o dallar için
// saveLotteryMeta — TK-A "anahtar yoksa dokunma" semantiği).
export async function updateDraftLottery(orgId: string, lotteryId: string, input: SaveLotteryV2Input): Promise<string> {
  const { data, error } = await supabase.functions.invoke('manage-lottery', {
    body: {
      action: 'save_lottery',
      payload: {
        organization_id: orgId,
        lottery_id: lotteryId,
        title: input.title,
        period: input.period,
        ceremony_at: input.ceremonyAt,
        criteria: input.criteria,
        commission_members: input.commissionMembers,
        ...(input.ceremonyNotes && Object.keys(input.ceremonyNotes).length > 0
          ? { ceremony_notes: input.ceremonyNotes }
          : {}),
      },
    },
  });
  if (error) throw new Error(await edgeErrorCode(error));
  return (data as { data: string }).data;
}
```

- [ ] **Adım 4: Yeşil gör** — aynı komut; `saveLottery`/`saveLotteryMeta` mevcut testleri de yeşil.

**Kabul:** (1) yeni 2 test yeşil, dosyanın geri kalanı değişmeden yeşil; (2) `grep -n "lottery_id: null" api.ts` hâlâ yalnız `saveLottery`'de; (3) `tsc --noEmit` temiz.

### Görev A2 — `LotteryFormDialog` düzenleme modu

**Dosyalar:**
- Modify: `apps/web/src/features/lottery/components/lottery-form-dialog.tsx`
- Modify: `apps/web/tests/features/lottery-form-dialog.test.tsx`

**Arayüzler:**
- Tüketir: `updateDraftLottery` (A1), `saveLotteryMeta` (mevcut), metin anahtarları (A3):
  `LOTTERY_METIN.cekim.form.baslikDuzenle`, `.kaydetDuzenle`, `.duzenlendi`, `.kilitliNot`.
- Üretir: `LotteryFormDialogProps.lottery?: LotteryRow` (yoksa CREATE — mevcut davranış BİREBİR).

- [ ] **Adım 1: Başarısız testler** — `lottery-form-dialog.test.tsx`'e (mevcut `renderDialog`
  yardımcısı `lottery` prop'u geçirecek şekilde genişletilir):

```ts
function draftKura(overrides: Partial<LotteryRow> = {}): LotteryRow {
  return {
    id: 'lot-1', period: DONEM, title: 'Güz Kurası', quota: 20, reserveCount: 5,
    criteria: { version: 2, template: 'ozel', reference_date: '2027-09-30', show_initials: false,
      age_groups: [{ key: 'bes_yas', label: '5 Yaş', min_months: 60, max_months: 72, quota: 20, reserve_count: 5, class_ids: [classSummary().id] }],
      priority_tiers: [['sibling']], family_unit: false, balance: { gender: false, age: false },
      inclusion_max_per_class: 2, class_capacity_max: 20 },
    status: 'draft', seedHash: null, seed: null, resultHash: null, verifyCode: null,
    lockedAt: null, drawnAt: null, approvedAt: null, minutesUrl: null, createdAt: '2027-01-01T00:00:00.000Z',
    plannedDate: '2027-06-01', ceremonyAt: '2027-06-01T07:00:00.000Z',
    commissionMembers: ['Ayşe Yılmaz'], ceremonyNotes: { itiraz_suresi_gun: 5 },
    ...overrides,
  };
}

describe('düzenleme modu (G58 A2)', () => {
  it('draft kura: alanlar satırdan dolar, başlık "Kurayı Düzenle", kaydet updateDraftLottery(lottery_id) çağırır', async () => {
    mockedUpdateDraft.mockResolvedValue('lot-1');
    renderDialog({ lottery: draftKura() });
    expect(await screen.findByRole('heading', { name: LOTTERY_METIN.cekim.form.baslikDuzenle })).toBeInTheDocument();
    expect(screen.getByLabelText(LOTTERY_METIN.cekim.form.alanlar.title.etiket)).toHaveValue('Güz Kurası');
    expect(screen.getByLabelText(LOTTERY_METIN.cekim.form.alanlar.ceremonyTime.etiket)).toHaveValue('10:00');
    await userEvent.click(screen.getByRole('button', { name: LOTTERY_METIN.cekim.form.kaydetDuzenle }));
    await waitFor(() => expect(mockedUpdateDraft).toHaveBeenCalledWith('org-1', 'lot-1', expect.objectContaining({ title: 'Güz Kurası', period: DONEM })));
    expect(mockedSaveLottery).not.toHaveBeenCalled();
  });

  it('locked kura: tören tarihi/saati ve başlık disabled, kilit notu görünür; kaydet yalnız saveLotteryMeta', async () => {
    mockedSaveMeta.mockResolvedValue('lot-1');
    renderDialog({ lottery: draftKura({ status: 'locked', lockedAt: '2027-05-01T00:00:00.000Z' }) });
    expect(await screen.findByText(LOTTERY_METIN.cekim.form.kilitliNot)).toBeInTheDocument();
    expect(screen.getByLabelText(LOTTERY_METIN.cekim.form.alanlar.ceremonyDate.etiket)).toBeDisabled();
    expect(screen.getByLabelText(LOTTERY_METIN.cekim.form.alanlar.ceremonyTime.etiket)).toBeDisabled();
    expect(screen.getByLabelText(LOTTERY_METIN.cekim.form.alanlar.title.etiket)).toBeDisabled();
    await userEvent.click(screen.getByRole('button', { name: LOTTERY_METIN.cekim.form.kaydetDuzenle }));
    await waitFor(() => expect(mockedSaveMeta).toHaveBeenCalledWith('org-1', 'lot-1', {
      commissionMembers: ['Ayşe Yılmaz'], ceremonyNotes: { itiraz_suresi_gun: 5 },
    }));
    expect(mockedUpdateDraft).not.toHaveBeenCalled();
  });

  it('locked kurada sunucu gecersiz_durum dönerse katalog toast\'ı gösterilir', async () => {
    mockedSaveMeta.mockRejectedValue(new Error('gecersiz_durum'));
    renderDialog({ lottery: draftKura({ status: 'locked' }) });
    await userEvent.click(await screen.findByRole('button', { name: LOTTERY_METIN.cekim.form.kaydetDuzenle }));
    expect(await screen.findByText(LOTTERY_METIN.hatalar.gecersiz_durum)).toBeInTheDocument();
  });
});
```

Mock'lar: dosyadaki `vi.mock('../../src/features/lottery/api', …)` bloğuna `updateDraftLottery: vi.fn()`,
`saveLotteryMeta: vi.fn()` eklenir; `mockedUpdateDraft`/`mockedSaveMeta` tanımlanır. Düzenleme modunda gönder düğmesi
`F.kaydetDuzenle` ('Kaydet'), create'te `F.kaydet` ('Oluştur') — JSX: `{duzenleme ? F.kaydetDuzenle : F.kaydet}`.
Saat beklentisi (`'10:00'`) test ortamının TZ'sine bağlıdır: `ceremonyAt` fikstürü `new Date(2027, 5, 1, 10, 0).toISOString()`
ile ÜRETİLİR (yerel saat), sabit UTC dizesi YAZILMAZ.

- [ ] **Adım 2: Kırmızı gör** — `npx vitest run tests/features/lottery-form-dialog.test.tsx`.

- [ ] **Adım 3: Uygulama** — `lottery-form-dialog.tsx`:

```ts
// import satırına ekle:
import { lotteryKeys, saveLottery, saveLotteryMeta, updateDraftLottery, type LotteryCeremonyNotesInput, type LotteryRow } from '../api';

// LotteryRow → form değerleri (G58 A2). Yalnız v2 satır için çağrılır
// (draw.tsx Düzenle düğmesi `criteria.version === 2` kapısı — TK-B).
function satirdanDegerler(lottery: LotteryRow): LotteryFormV2Values {
  const ceremony = lottery.ceremonyAt ? new Date(lottery.ceremonyAt) : null;
  return {
    title: lottery.title,
    ceremonyDate: ceremony ? toFormDate(ceremony) : '',
    ceremonyTime: ceremony ? format(ceremony, 'HH:mm') : '',
    commissionMembers: [...(lottery.commissionMembers ?? [])],
    criteria: lottery.criteria as CriteriaV2Input,
    ceremonyNotes: { ...(lottery.ceremonyNotes ?? {}) },
  };
}

export interface LotteryFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  orgId: string;
  period: string;
  activeLocationFilter?: string;
  // G58 A2 — verilirse DÜZENLEME modu (draft: tam form; locked: yalnız
  // komisyon + tören notları, temel alanlar <fieldset disabled>). Yoksa CREATE.
  lottery?: LotteryRow;
}
```

Gövdede:

```ts
const duzenleme = Boolean(lottery);
const kilitli = lottery?.status === 'locked';
const baslangicDegerleri = lottery ? satirdanDegerler(lottery) : bosDegerler();
// … useForm aynı; ardından:
useEffect(() => {
  if (!open) return;
  const degerler = lottery ? satirdanDegerler(lottery) : bosDegerler();
  form.reset(degerler);
  ageGroupsArray.replace(degerler.criteria.age_groups);
  tiersArray.replace(degerler.criteria.priority_tiers);
  setFormHatalari([]);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- yalnız açılışta/satır değişince
}, [open, lottery]);
```

`mutationFn`:

```ts
mutationFn: (values: LotteryFormV2Values) => {
  const ceremonyNotes = torenNotlariPayload(values.ceremonyNotes); // mevcut 5'li if bloğu bu yardımcıya taşınır
  if (lottery && kilitli) {
    return saveLotteryMeta(orgId, lottery.id, { commissionMembers: values.commissionMembers, ceremonyNotes });
  }
  const ceremonyAt = ceremonyToIso(values.ceremonyDate, values.ceremonyTime);
  if (!ceremonyAt) throw new Error('gecersiz_girdi');
  const input = { title: values.title, period, ceremonyAt, criteria: values.criteria, commissionMembers: values.commissionMembers, ceremonyNotes };
  return lottery ? updateDraftLottery(orgId, lottery.id, input) : saveLottery(orgId, input);
},
onSuccess: () => {
  toast.success(duzenleme ? F.duzenlendi : F.basarili);
  // invalidate + reset + kapat: mevcut satırlar AYNEN
},
```

JSX: `DialogTitle` → `{duzenleme ? F.baslikDuzenle : F.baslik}`; şablon fieldset'inden tören
saati alanına kadar olan blok (:383-462) `<fieldset disabled={kilitli} className="flex flex-col gap-4 border-0 p-0">…</fieldset>`
içine alınır (Yaş Grupları/öncelik/ayarlar fieldset'leri de bu sarmalın İÇİNDE kalır; komisyon
üyeleri ve tören notları DIŞINDA). `kilitli` iken hata özeti kutusunun hemen altına
`<p className="text-caption text-natural-text-secondary">{F.kilitliNot}</p>`.

- [ ] **Adım 4: Yeşil gör** — aynı komut; mevcut create testleri (`lottery` prop'suz) BİREBİR yeşil.

**Kabul:** (1) yeni 3 test + mevcut testler yeşil; (2) `grep -c "lottery_id" lottery-form-dialog.tsx` = 0 (payload api katmanında kalır); (3) `components/ui/` diff'i BOŞ; (4) `tsc --noEmit` temiz; (5) `grep -n "disabled={kilitli}"` tek fieldset.

### Görev A3 — Metin anahtarları + `draw.tsx` Düzenle düğmesi

**Dosyalar:**
- Modify: `apps/web/src/features/lottery/messages.ts` (`cekim.form` bloğu :511 civarı; `cekim` kökü :480-503)
- Modify: `apps/web/src/routes/lottery/draw.tsx` (:316-362)
- Modify: `apps/web/tests/routes/lottery-draw.test.tsx`

**Arayüzler:** Üretir (Opus bu adları A2'ye ÖNCEDEN verir):
`LOTTERY_METIN.cekim.duzenle = 'Düzenle'` · `LOTTERY_METIN.cekim.form.baslikDuzenle = 'Kurayı Düzenle'` ·
`LOTTERY_METIN.cekim.form.kaydetDuzenle = 'Kaydet'` (create'teki `kaydet: 'Oluştur'` DEĞİŞMEZ) ·
`LOTTERY_METIN.cekim.form.duzenlendi = 'Kura güncellendi.'` ·
`LOTTERY_METIN.cekim.form.kilitliNot = 'Kura kilitli: yalnız komisyon üyeleri ve tören notları değiştirilebilir. Tarihi değiştirmek için "Yeniden Planla"yı kullan.'`

- [ ] **Adım 1: Başarısız test** — `lottery-draw.test.tsx` (dosyadaki mevcut draft/locked fikstürleri kullanılır):

```ts
it('draft kurada "Düzenle" düğmesi form dialogunu düzenleme modunda açar', async () => {
  // mevcut draft fikstürüyle render
  await userEvent.click(await screen.findByRole('button', { name: LOTTERY_METIN.cekim.duzenle }));
  expect(await screen.findByRole('heading', { name: LOTTERY_METIN.cekim.form.baslikDuzenle })).toBeInTheDocument();
});
it('v1 (criteria.version yok) kurada Düzenle düğmesi YOK', () => { /* v1 fikstürü; queryByRole → null */ });
it('drawn kurada Düzenle düğmesi YOK, Sonuçlara Git var', () => { /* mevcut drawn fikstürü */ });
```

- [ ] **Adım 2: Kırmızı gör** — `npx vitest run tests/routes/lottery-draw.test.tsx`.

- [ ] **Adım 3: Uygulama** — `draw.tsx`: `const [editTarget, setEditTarget] = useState<LotteryRow | null>(null);`
  Liste kartında, `drawn || approved` dalının kardeşi olarak:

```tsx
{(lottery.status === 'draft' || lottery.status === 'locked') && lottery.criteria.version === 2 ? (
  <div className="flex flex-wrap justify-end gap-2">
    <Button variant="ghost" size="sm" onClick={() => setEditTarget(lottery)}>
      {LOTTERY_METIN.cekim.duzenle}
    </Button>
  </div>
) : null}
```

Dialog kablosu: mevcut `<LotteryFormDialog open={createOpen} …>` AYNEN kalır (create); yanına
`<LotteryFormDialog open={editTarget !== null} onOpenChange={(o) => { if (!o) setEditTarget(null); }} orgId={orgId} period={period} activeLocationFilter={locationFilter} lottery={editTarget ?? undefined} />`.
İki ayrı örnek: create dialogu `lottery`'siz kalır, `key` kullanılmaz.

- [ ] **Adım 4: Yeşil gör.**

**Kabul:** (1) 3 yeni test + mevcut draw testleri yeşil; (2) `grep -c "'Düzenle'" draw.tsx` = 0 (katalogdan); (3) `tsc --noEmit` temiz.

**Dalga A kapanışı (Fable):** `npm run build` + `npm run lint`; commit
`feat(g58): kura düzenleme modu — draft tam form, kilitli kurada temel alanlar salt-okunur (3.1)`.

---

## Dalga B — `/ozet/*` kampüs filtresi (3.3, D2a) — 1 Workflow koşusu

Sahiplik önerisi: Sonnet-A = `features/summaries/api.ts` + `tests/features/summaries-api.test.ts` (YENİ);
Sonnet-B = `features/summaries/hesaplar.ts` + `routes/ozet/ogretmen.tsx` + `routes/ozet/veli.tsx` +
`features/summaries/messages.ts` + iki rota testi + `tests/features/summaries-hesaplar.test.ts`.
Opus, imzaları (aşağıda) ÖNCEDEN sabitler; Sonnet-B rota tarafını mock'lu fetch imzalarına göre yazar.

### Görev B1 — `summaries/api.ts` opsiyonel `locationId`

**Dosyalar:**
- Modify: `apps/web/src/features/summaries/api.ts`
- Create: `apps/web/tests/features/summaries-api.test.ts`

**Arayüzler (Opus sabitler):**
```ts
export const summaryKeys = {
  ogretmenKadro:   (orgId: string, kampus: string) => ['org', orgId, 'ozet', 'ogretmen', 'kadro', kampus] as const,
  bugunkuYoklama:  (orgId: string, kampus: string) => ['org', orgId, 'ozet', 'ogretmen', 'yoklama', kampus] as const,
  bugunkuRaporlar: (orgId: string, kampus: string) => ['org', orgId, 'ozet', 'ogretmen', 'raporlar', kampus] as const,
  bekleyenMazeret: (orgId: string, kampus: string) => ['org', orgId, 'ozet', 'ogretmen', 'mazeret', kampus] as const,
  veliKayit:       (orgId: string) => ['org', orgId, 'ozet', 'veli', 'kayit'] as const,           // guardians/invitations kampüssüz — DEĞİŞMEZ
  veliFinansalRiza:(orgId: string, kampus: string) => ['org', orgId, 'ozet', 'veli', 'finansal-riza', kampus] as const,
  veliOkumaMesaj:  (orgId: string, kampus: string) => ['org', orgId, 'ozet', 'veli', 'okuma-mesaj', kampus] as const,
};
fetchOgretmenOzetiKadro(orgId, locationId?: string)      // staff_members .eq('location_id'); staff_leaves gömmesi +location_id, istemci süzgeci
fetchBugunkuYoklama(orgId, locationId?)                  // attendance .eq('location_id')
fetchBugunkuRaporlar(orgId, locationId?)                 // daily_reports .eq('location_id')
fetchBekleyenMazeretSayisi(orgId, locationId?)           // absence_notices .eq('location_id')
fetchVeliOzetiFinansalVeRiza(orgId, locationId?)         // children/invoices .eq('location_id'); child_guardians süzülmüş çocuk id'lerine daraltılır
fetchVeliOzetiOkumaVeMesaj(orgId, locationId?)           // daily_bulletins .eq('location_id'); message_threads: locationId varsa select 'parent_last_read_at,last_message_at,children!inner(location_id)' + .eq('children.location_id', locationId)
```
Kampüs anahtarı ZORUNLU string (`kampusAnahtari` çıktısı) — `'all'` iken segment `'all'`; bu
anahtarlar hiçbir yerde bare invalidate edilmediğinden (grep: yalnız iki ozet rotası) koşullu-son-parça
kalıbı GEREKMEZ.

- [ ] **Adım 1: Başarısız testler** — `summaries-api.test.ts` (`classes-api.test.ts:33-110` zincir kalıbı):

```ts
describe('fetchBugunkuYoklama', () => {
  it('locationId verilince attendance sorgusuna location_id yüklemi eklenir', async () => {
    const eqLocation = vi.fn().mockResolvedValue({ data: [], error: null });
    const eqDate = vi.fn(() => ({ eq: eqLocation }));
    const eqOrg = vi.fn(() => ({ eq: eqDate }));
    const select = vi.fn(() => ({ eq: eqOrg }));
    mockedFrom.mockReturnValue({ select } as unknown as ReturnType<typeof supabase.from>);
    await fetchBugunkuYoklama('org-1', 'loc-1');
    expect(eqLocation).toHaveBeenCalledWith('location_id', 'loc-1');
  });
  it('locationId yokken location_id yüklemi YOK (mevcut davranış)', async () => { /* eqDate thenable döner; eqLocation çağrılmaz */ });
});
describe('fetchOgretmenOzetiKadro', () => {
  it('izinli öğretmenler staff_members(location_id) gömmesiyle istemcide kampüse süzülür', async () => {
    // staff_leaves data: [{staff_members:{user_id:'u1',role:'ogretmen',location_id:'loc-1'}},{staff_members:{user_id:'u2',role:'ogretmen',location_id:'loc-2'}}]
    // fetchOgretmenOzetiKadro('org-1','loc-1') → izinliUserIds === ['u1']
  });
});
describe('fetchVeliOzetiFinansalVeRiza', () => {
  it('child_guardians yalnız süzülmüş çocuklara daraltılır', async () => {
    // children (loc-1) → [{id:'c1'}]; child_guardians → [{child_id:'c1',guardian_id:'g1'},{child_id:'c2',guardian_id:'g2'}]
    // sonuç.cocukVeliBaglantilari → yalnız c1/g1
  });
});
describe('fetchVeliOzetiOkumaVeMesaj', () => {
  it('locationId varsa message_threads children!inner gömmesi + children.location_id yüklemi', async () => { /* select dizesi + eq('children.location_id','loc-1') */ });
  it('locationId yokken select dizesi değişmez ve inner yüklemi yok', async () => { /* mevcut 'parent_last_read_at,last_message_at' */ });
});
```

- [ ] **Adım 2: Kırmızı gör** — `npx vitest run tests/features/summaries-api.test.ts`.

- [ ] **Adım 3: Uygulama** — her fetch'e `locationId?: string` 2. parametre; kalıp
  `staff-members/api.ts:97-104` AYNEN (`let q = …; if (locationId) q = q.eq('location_id', locationId);`).
  `StaffLeaveKadroRow.staff_members` tipine `location_id: string | null` eklenir; süzgeç:
  `.filter((row) => row.staff_members?.role === 'ogretmen' && row.staff_members.user_id && (!locationId || row.staff_members.location_id === locationId))`.
  `fetchVeliOzetiFinansalVeRiza`: `const cocukIds = new Set(cocuklar.map(c => c.id)); cocukVeliBaglantilari = baglantilar.filter(b => cocukIds.has(b.childId))` — **locationId olsun olmasın** uygulanır (org-genelinde de yalnız aktif çocukların bağı sayılır; mevcut hesaplar zaten çocuk kümesiyle kesişiyor, davranış değişmez — rota testi bunu doğrular).
  `fetchVeliOzetiOkumaVeMesaj` thread sorgusu:

```ts
const threadSelect = locationId ? 'parent_last_read_at,last_message_at,children!inner(location_id)' : 'parent_last_read_at,last_message_at';
let threadQuery = supabase.from('message_threads').select(threadSelect).eq('organization_id', orgId);
if (locationId) threadQuery = threadQuery.eq('children.location_id', locationId);
```

Dosya başı yorumu güncellenir: "kampüs filtresi — G58 B1; `invitations`/`guardians`/`bulletin_reads`'te
`location_id` yok, veliler rota katmanında çocuk bağıyla daraltılır, davet sayısı org geneli".

- [ ] **Adım 4: Yeşil gör.**

**Kabul:** (1) yeni test dosyası ≥ 7 test yeşil; (2) `grep -c "location_id" summaries/api.ts` ≥ 7; (3) `!inner` yalnız `locationId` doluyken (grep: tek koşullu satır); (4) `tsc --noEmit` temiz; (5) mevcut `ozet-*.test.tsx` HENÜZ kırık olabilir (B2 düzeltir — Opus denetimi B1+B2 birlikte ölçer).

### Görev B2 — Rotalar + hesaplar + metin

**Dosyalar:**
- Modify: `apps/web/src/routes/ozet/ogretmen.tsx`, `apps/web/src/routes/ozet/veli.tsx`
- Modify: `apps/web/src/features/summaries/hesaplar.ts` (+ `kampusVelileriniSuz`)
- Modify: `apps/web/src/features/summaries/messages.ts` (`veli.davetOkulGeneli` anahtarı)
- Modify: `apps/web/tests/routes/ozet-ogretmen.test.tsx`, `apps/web/tests/routes/ozet-veli.test.tsx`, `apps/web/tests/features/summaries-hesaplar.test.ts`

**Arayüzler:** Tüketir B1 imzalarını. Üretir:
`kampusVelileriniSuz(guardians, baglantilar, kampusSecili: boolean)` — `kampusSecili` false ise
girdi AYNEN döner; true ise yalnız `baglantilar`'da geçen `guardianId`'ler kalır.
`SUMMARIES_METIN.veli.davetOkulGeneli = 'Bekleyen davet sayısı okul genelidir.'`

- [ ] **Adım 1: Başarısız testler**

`summaries-hesaplar.test.ts`:
```ts
describe('kampusVelileriniSuz', () => {
  it('kampüs seçili değilse liste aynen döner', () => { expect(kampusVelileriniSuz(V, [], false)).toEqual(V); });
  it('kampüs seçiliyse yalnız bağlantısı olan veliler kalır', () => {
    expect(kampusVelileriniSuz([{id:'g1',fullName:'A',userId:null},{id:'g2',fullName:'B',userId:null}], [{childId:'c1',guardianId:'g1'}], true)).toEqual([{id:'g1',fullName:'A',userId:null}]);
  });
});
```

`ozet-ogretmen.test.tsx` (mevcut `mockedUseLocations` kalıbı):
```ts
it('çok kampüslü okulda seçili kampüs fetch fonksiyonlarına locationId olarak geçer', async () => {
  mockedUseLocations.mockReturnValue({ locations: [loc('loc-1','Merkez'), loc('loc-2','Şube')], activeLocationId: 'loc-2', /* diğer alanlar mevcut yardımcıdan */ });
  render(...);
  await waitFor(() => expect(mockedFetchYoklama).toHaveBeenCalledWith('org-1', 'loc-2'));
  expect(mockedFetchKadro).toHaveBeenCalledWith('org-1', 'loc-2');
  expect(mockedFetchRaporlar).toHaveBeenCalledWith('org-1', 'loc-2');
  expect(mockedFetchMazeret).toHaveBeenCalledWith('org-1', 'loc-2');
  expect(mockedFetchClasses).toHaveBeenCalledWith('org-1', 'loc-2');
});
it('"Tüm kampüsler" seçiliyken locationId undefined (mevcut davranış)', async () => { /* activeLocationId:'all' → toHaveBeenCalledWith('org-1', undefined) */ });
```
Mevcut `toHaveBeenCalledWith('org-1')` assert'leri `('org-1', undefined)` olarak güncellenir.

`ozet-veli.test.tsx`:
```ts
it('kampüs seçiliyken veli sayısı yalnız bağlantılı velileri sayar ve davet dipnotu görünür', async () => {
  // guardians: g1,g2 · cocukVeliBaglantilari: yalnız g1 · activeLocationId:'loc-1'
  // beklenti: "1" veli (hesaplaKayitOzeti çıktısı görünen metin), SUMMARIES_METIN.veli.davetOkulGeneli ekranda
});
it('"Tüm kampüsler"de dipnot YOK ve iki veli sayılır', async () => {});
```

- [ ] **Adım 2: Kırmızı gör** — üç test dosyası.

- [ ] **Adım 3: Uygulama**

`ogretmen.tsx`:
```ts
import { kampusAnahtari, kampusCiktiEtiketi, kampusFiltresi } from '../../features/locations/filter';
const kampus = kampusAnahtari(activeLocationId);
const filtre = kampusFiltresi(activeLocationId);
const classesQuery = useQuery({ queryKey: classKeys.list(orgId ?? 'yok', kampus), queryFn: () => fetchClasses(orgId as string, filtre), enabled: … });
const kadroQuery   = useQuery({ queryKey: summaryKeys.ogretmenKadro(orgId ?? 'yok', kampus), queryFn: () => fetchOgretmenOzetiKadro(orgId as string, filtre), … });
// yoklama/raporlar/mazeret AYNI kalıp
```
(`classKeys.list(orgId, kampus)` — `kampusAnahtari` çıktısı `'all'` iken segment `'all'`; `classKeys.list`'in
koşullu kalıbı `'all'` string'ini olduğu gibi segment yapar; `/staff` ile AYNI kullanım.) Dosya başı
"Kampüs dürüstlüğü" yorumu güncellenir: artık SÜZÜLÜR; `kampusCiktiEtiketi` etiketi kalır.

`veli.tsx`: `finansalRizaQuery`/`okumaMesajQuery` anahtar+fetch aynı kalıp; `kayitQuery` DEĞİŞMEZ.
Hesap bloğunda `const kampusSecili = activeLocationId !== 'all' && locations.length > 1;`
`const veliler = kampusVelileriniSuz(kayit.guardians, finansalRiza.cocukVeliBaglantilari, kampusSecili);`
— `hesaplaKayitOzeti(veliler.length, kayit.davetBekleyen)` ve `hesaplaIlgiGerektirenVeliler(veliler, …)`
bu listeyle çağrılır; boş-durum kapısı (`kayit.guardians.length === 0`) org-geneli kalır (kampüste
veli yoksa kartlar 0 gösterir, EmptyState'e düşmez — kullanıcı kampüsü değiştirebilsin).
Kayıt kartının altına `{kampusSecili ? <p className="text-caption text-natural-text-muted">{K.davetOkulGeneli}</p> : null}`.

- [ ] **Adım 4: Yeşil gör** — `npx vitest run tests/routes/ozet-ogretmen.test.tsx tests/routes/ozet-veli.test.tsx tests/features/summaries-hesaplar.test.ts`.

**Kabul:** (1) üç dosya yeşil, yeni ≥ 5 test; (2) `grep -c "useQuery(" ogretmen.tsx` = 5, `veli.tsx` = 4 (K-E3 korundu); (3) `grep -n "kampusFiltresi" ogretmen.tsx veli.tsx` yalnız `queryFn` satırlarında, `kampusAnahtari` yalnız `queryKey` satırlarında; (4) gömülü metin yok (`davetOkulGeneli` katalogdan); (5) `tsc --noEmit` temiz.

**Dalga B kapanışı (Fable):** build + lint; commit
`feat(g58): /ozet/ogretmen ve /ozet/veli seçili kampüse göre süzülür; davet sayısı okul geneli dipnotu (3.3)`.

---

## Dalga C — `child.view` kaldırma (3.4, D3a) + UX küçükleri (3.5) — 1 Workflow koşusu

Sahiplik önerisi: Sonnet-A = C1 (migration + pgTAP 43 + shared + 2 vitest + teknik-mimari);
Sonnet-B = C2 + C3 (routes/mfa-gate.tsx, routes/guards.tsx, hooks/use-organization.tsx,
components/layout/messages.ts + üç test). Dosya kümeleri ayrık.

### Görev C1 — `child.view` izni kaldırılır

**Dosyalar:**
- Create: `supabase/migrations/20260910100000_g58_child_view_kaldir.sql`
- Modify: `supabase/tests/database/43_role_can.sql:14`
- Modify: `packages/shared/src/permissions.ts:26-30`
- Modify: `apps/web/tests/shared/permissions-bekci.test.ts:13-17`, `apps/web/tests/shared/permissions.test.ts:17`
- Modify: `teknik-mimari.md:1505` (parantez içi ifade) + §19 satırı (Fable kapanışta)

**Arayüzler:** `Permission` birlik tipinden `'child.view'` düşer; `roleCan('parent','child.view')` derlenmez (tip hatası = istenen bekçi).

- [ ] **Adım 1: pgTAP + vitest fikstürlerini önce güncelle (kırmızı)** —
  `43_role_can.sql:14` → `select is(public.role_can('parent','child.view'), false, 'child.view KALDIRILDI (G58) — bilinmeyen anahtar fail-closed');`
  (`plan(25)` AYNI). `permissions-bekci.test.ts`: `'child.view'` satırı silinir, yorum "üç anahtar" → "iki anahtar (assistant.use/attendance.history)".
  `permissions.test.ts:17`: satır SİLİNİR (yerine bir şey konmaz — `roleCan` bilinmeyen anahtarda `PERMISSIONS[key].includes` ile TypeError fırlatır, `permissions.ts:203-205`; tip düzeyinde `'child.view'` artık `PermissionKey` değildir, `tsc --noEmit` kalıcı bekçidir).
  Koş: `npx -y supabase@2.116.0 test db` → 43 dosyası 1 FAIL; `npx vitest run tests/shared` → bekçi FAIL (`PERMISSIONS` fazla anahtar).

- [ ] **Adım 2: Migration**

```sql
-- 20260910100000_g58_child_view_kaldir.sql
-- G58 Görev C1 (yol haritası Faz 3 madde 3.4, kullanıcı kararı D3a):
-- `child.view` izni matristen KALDIRILIR. Anahtar 2026-08-08'den beri
-- tanımlı ama HİÇBİR policy/RPC/`can()` çağrısı okumuyor (G34 F8 notu;
-- 20260818130000_g26_maskeleme_log.sql:23). Gerçek kapı `children_select`
-- RLS'idir. Paylaşılan ayna: packages/shared/src/permissions.ts (AYNI commit).
--
-- GERİ ALMA: 20260908100000_g55_org_audit.sql:64-107 gövdesini aynen
-- yeniden koş (`when 'child.view' then p_role in ('owner','admin','teacher','parent')`
-- satırı `child.create`ten hemen sonra).
--
-- G40 NOTU: role_can POLICY İSTİSNASIDIR (20260908100000:41-48) — üçlü revoke
-- YAZILMAZ, security definer EKLENMEZ, grant satırı BİREBİR tekrarlanır
-- (~44 policy doğrudan çağırır; 95_g40 assert 17 anon EXECUTE'u ölçer).

create or replace function public.role_can(p_role text, p_permission text)
returns boolean
language sql
stable
as $$
  select case p_permission
    -- 20260908100000_g55_org_audit.sql:69-104 satırları BİREBİR,
    -- YALNIZ `when 'child.view'` satırı çıkarılmıştır.
    …
    else false
  end;
$$;

grant execute on function public.role_can(text, text) to authenticated, anon;
```

Gövde `20260908100000:69-104` aralığından kopyalanır; tek fark `child.view` satırının yokluğu.
Yorum satırı `--` ile başladığından `migration-not-in-guard` bekçisi etkilenmez (gövdede `not in` yok).

- [ ] **Adım 3: `permissions.ts`** — `'child.view': [...]` satırı ve ona ait 3 satırlık G34 (F8) yorumu silinir
  (`attendance.history`/`assistant.use` yorumları KALIR). Dosya başına tek satır: `// G58 (2026-09-10): 'child.view' kaldırıldı — SQL aynası 20260910100000_g58_child_view_kaldir.sql`.

- [ ] **Adım 4: Yeşil gör** — `npx -y supabase@2.116.0 db reset && npx -y supabase@2.116.0 test db` → 43, 69, 95 yeşil;
  `cd apps/web && npx vitest run tests/shared && npx tsc --noEmit`.

- [ ] **Adım 5: Doküman** — `teknik-mimari.md:1505` "(RLS'te `child.view` yalnız owner/admin/teacher/parent)" →
  "(`children_select` policy'si owner/admin/teacher/parent dallarını taşır; `child.view` anahtarı G58 ile kaldırıldı)".

**Kabul:** (1) `grep -rn "child\.view" apps/web/src packages/shared/src` = 0; (2) `grep -c "when 'child.view'" supabase/migrations/20260910100000_*.sql` = 0; (3) 43 (25/25), 95 yeşil; (4) `tests/shared` yeşil; (5) migration'da `revoke` = 0 satır, `grant execute … to authenticated, anon` = 1 satır; (6) `migration-not-in-guard.test.ts` yeşil.

### Görev C2 — gAAL `.catch` (mfa-gate + guards)

**Dosyalar:**
- Modify: `apps/web/src/routes/mfa-gate.tsx:44-67`
- Modify: `apps/web/src/routes/guards.tsx:354-369`
- Modify: `apps/web/tests/routes/mfa-gate.test.tsx`, `apps/web/tests/routes/guards.test.tsx`

- [ ] **Adım 1: Başarısız testler**

`mfa-gate.test.tsx`:
```ts
it('gAAL promise REDDEDİLİRSE (throw) kapı fail-open: Outlet render edilir, yükleniyorda asılı kalmaz', async () => {
  mockedGetAal.mockRejectedValue(new Error('ağ'));
  renderGate(); // dosyadaki mevcut yardımcı
  expect(await screen.findByText(OUTLET_ISARETI)).toBeInTheDocument();
});
```
`guards.test.tsx` (`RequirePlatformAdmin` bloğu):
```ts
it('gAAL promise reddedilirse kurulum dalına düşer (yükleniyorda asılı kalmaz)', async () => {
  mockedRpc / mockedFrom: mevcut "bayraklı admin" fikstürü; mockedGetAal.mockRejectedValue(new Error('ağ'));
  render(...);
  await waitFor(() => expect(mfaKurulumIsareti()).toBeInTheDocument()); // dosyadaki 'kurulum' dalı için mevcut assert kalıbı
});
```

- [ ] **Adım 2: Kırmızı gör** — testler zaman aşımına düşer/`FullPageLoading` iskeleti kalır.

- [ ] **Adım 3: Uygulama**

`mfa-gate.tsx`:
```ts
void supabase.auth.mfa.getAuthenticatorAssuranceLevel()
  .then(({ data, error }) => { /* mevcut gövde AYNEN */ })
  // G58 C2 — promise reddi (auth-js kilit/ağ istisnası) `error` dalıyla AYNI
  // belgeli FAIL-OPEN kararına düşer; aksi halde 'yukleniyor' iskeleti sonsuz
  // kalır + unhandled rejection.
  .catch(() => { if (aktif) setDurum('gerekli-degil'); });
```
`guards.tsx`:
```ts
  .catch(() => { if (aktif) setMfaDurum('kurulum'); });  // `error` dalıyla AYNI sonuç
```

- [ ] **Adım 4: Yeşil gör** — `npx vitest run tests/routes/mfa-gate.test.tsx tests/routes/guards.test.tsx`.

**Kabul:** (1) 2 yeni test yeşil, mevcutlar değişmeden yeşil; (2) `grep -c "\.catch(" mfa-gate.tsx guards.tsx` = 1 + 1; (3) `.catch` gövdesinde `aktif` kontrolü var (grep); (4) `tsc --noEmit` temiz.

### Görev C3 — Çok-okullu kullanıcıda askı kayması bildirimi (Y4 kalıntısı, D4a)

**Dosyalar:**
- Modify: `apps/web/src/hooks/use-organization.tsx:178-183` civarı (+ yeni effect)
- Modify: `apps/web/src/components/layout/messages.ts` (`LAYOUT_METIN.okulDegisti`)
- Modify: `apps/web/tests/hooks/use-organization.test.tsx`

**Arayüzler:** Üretir `LAYOUT_METIN.okulDegisti: (eski: string, yeni: string) => string` =
`` (eski, yeni) => `${eski} okuluna erişimin kapatıldı; ${yeni} okuluna geçildi.` ``.

- [ ] **Adım 1: Başarısız test** — `use-organization.test.tsx` (dosyanın `mockedFrom` üyelik fikstürü ve `act`/`waitFor` kalıbı):

```ts
vi.mock('../../src/components/ui/toast', () => ({ toast: { info: vi.fn(), success: vi.fn(), error: vi.fn() } }));
it('aktif okul üyelik listesinden düşünce ilk okula geçilir, localStorage temizlenir, tek seferlik toast', async () => {
  window.localStorage.setItem('anaokulu.aktif-org-id', 'org-2'); // ACTIVE_ORG_KEY (use-organization.tsx:42, export edilmez — dosyadaki mevcut testlerle AYNI literal)
  // 1. yanıt: [org-1, org-2] · 2. yanıt (refetch): [org-1]
  uyelikYaniti([uyelik('org-1','Merkez'), uyelik('org-2','Şube')]);
  const { result } = renderHook(...); await waitFor(() => expect(result.current.organization?.organizationId).toBe('org-2'));
  uyelikYaniti([uyelik('org-1','Merkez')]);
  await act(async () => { result.current.refetch(); });
  await waitFor(() => expect(result.current.organization?.organizationId).toBe('org-1'));
  expect(window.localStorage.getItem('anaokulu.aktif-org-id')).toBeNull();
  expect(toast.info).toHaveBeenCalledTimes(1);
  expect(toast.info).toHaveBeenCalledWith(LAYOUT_METIN.okulDegisti('Şube', 'Merkez'));
});
it('kullanıcının kendi setActiveOrganization çağrısı toast ÜRETMEZ', async () => { /* org-1→org-2 geçiş; toast.info çağrılmaz */ });
```

- [ ] **Adım 2: Kırmızı gör** — `npx vitest run tests/hooks/use-organization.test.tsx`.

- [ ] **Adım 3: Uygulama** — `use-organization.tsx`:

```ts
import { toast } from '../components/ui/toast';
import { LAYOUT_METIN } from '../components/layout/messages';
// …
// G58 C3 (G43 Y4 kalıntısı, D4a) — çok-okullu kullanıcıda aktif okul üyelik
// listesinden DÜŞERSE (askı/rol kaldırma; zil poll'unun tetiklediği üyelik
// tazelemesi — notification-bell.tsx:143-157) sessizce kaymak yerine: bayat
// localStorage anahtarı temizlenir, ilk okula geçilir, tek seferlik bilgi
// toast'ı. Tek-okulluda memberships boşalır → RequireOrg askı ekranı (KK9),
// bu effect'e girilmez. Sanal üyelikte (destek oturumu) storedOrgId zaten
// okunmaz. Ad, düşmeden önceki listeden `oncekiUyeliklerRef` ile alınır.
const oncekiUyeliklerRef = useRef<Membership[]>([]);
useEffect(() => {
  if (!query.isSuccess || sanalUyelik) { oncekiUyeliklerRef.current = gercekUyelikler; return; }
  const onceki = oncekiUyeliklerRef.current;
  oncekiUyeliklerRef.current = gercekUyelikler;
  if (!storedOrgId || gercekUyelikler.length === 0) return;
  if (gercekUyelikler.some((m) => m.organizationId === storedOrgId)) return;
  const dusen = onceki.find((m) => m.organizationId === storedOrgId);
  window.localStorage.removeItem(ACTIVE_ORG_KEY);
  setStoredOrgId(null);
  if (dusen) toast.info(LAYOUT_METIN.okulDegisti(dusen.organization.name, gercekUyelikler[0].organization.name));
}, [query.isSuccess, gercekUyelikler, sanalUyelik, storedOrgId]);
```

`setStoredOrgId(null)` sonrası `organization` `memberships[0]`'a düşer (mevcut `??`). Kullanıcının
kendi `setActiveOrganization` çağrısı `storedOrgId`'yi listede OLAN bir org'a kurduğundan effect erken döner.

- [ ] **Adım 4: Yeşil gör** — aynı dosya + `tests/components/destek-oturumu-seridi.test.tsx`, `tests/routes/guards.test.tsx` (provider'ı kullananlar) hâlâ yeşil.

**Kabul:** (1) 2 yeni test yeşil, dosyanın mevcut testleri yeşil; (2) `grep -c "toast.info" use-organization.tsx` = 1, metin katalogdan; (3) `tsc --noEmit` temiz; (4) `check:bundle` Fable'da (toast/LAYOUT_METIN zaten eager pakette; bütçe 260 KB altı).

**Dalga C kapanışı (Fable):** build + lint + `check:bundle`; iki commit:
`refactor(g58): ölü child.view izni kaldırıldı — role_can + paylaşılan matris + bekçiler (3.4)` ·
`fix(g58): gAAL promise reddinde kapı asılı kalmaz; çok-okullu kullanıcıda askı kayması bildirimi (3.5)`.

---

## Dalga D — Kapanış raporu §6 kapsam dışı bulguları (kullanıcı talebi 2026-09-10) — 1 Workflow koşusu

Kullanıcı 2026-09-10'da "kapsam dışı bulguların tamamını hallet" dedi ve iki kararı verdi:
**D5** `/leave` seçili kampüse göre süzülür (kişinin kendi personel kaydı listede kalır) ·
**D6** `/ozet/veli` her durumda yalnız kapsamdaki AKTİF çocuğa bağlı velileri sayar (tutarlılık).
Bulgu 5 (yol haritası envanteri) kod değil doküman işidir — Fable grep doğrulamasını yaptı, tablo güncellenir.

Sahiplik önerisi: Sonnet-A = `packages/shared/src/permissions.ts` + `apps/web/tests/shared/permissions.test.ts` +
`apps/web/src/features/lottery/components/lottery-form-dialog.tsx` + `apps/web/tests/features/lottery-form-dialog.test.tsx`.
Sonnet-B = `apps/web/src/routes/leave/index.tsx` + `apps/web/tests/routes/leave.test.tsx` + `apps/web/src/routes/ozet/veli.tsx` +
`apps/web/src/features/summaries/hesaplar.ts` + `apps/web/tests/features/summaries-hesaplar.test.ts` + `apps/web/tests/routes/ozet-veli.test.tsx`.

### Görev D1 — `roleCan` bilinmeyen anahtarda fail-closed (§6 #1)

**Dosyalar:** Modify `packages/shared/src/permissions.ts:203-205`; Modify `apps/web/tests/shared/permissions.test.ts`.

- [ ] Test: `expect(roleCan('parent', 'olmayan.anahtar' as PermissionKey)).toBe(false);` (bugün TypeError fırlatır → kırmızı).
- [ ] Uygulama: `return ((PERMISSIONS as Record<string, readonly Role[]>)[permission] ?? []).includes(role);`
  + yorum: SQL `role_can`'ın `else false` dalının istemci aynası (fail-closed; tip sistemi zaten engeller, bu çalışma-zamanı savunmasıdır).
- [ ] Kabul: `npx vitest run tests/shared` yeşil; `tsc --noEmit` temiz; `PERMISSIONS` nesnesi ve `PermissionKey` tipi DEĞİŞMEMİŞ.

### Görev D2 — Kura form dialogunda tek kaynak `reset` (§6 #4)

**Dosyalar:** Modify `lottery-form-dialog.tsx:295-298, 362-371, 420-428`; Modify `lottery-form-dialog.test.tsx` (yalnız gerekirse).

- [ ] `baslangicDegerleri` sabiti KALDIRILIR; `useForm({ defaultValues: bosDegerler() })`; `onSuccess` (:368) ve `onOpenChange(false)` (:425)
  dallarındaki `form.reset(baslangicDegerleri)` satırları KALDIRILIR — tek kaynak `useEffect([open, lottery])` (:322-328) zaten her
  açılışta `reset` + `replace` yapar. `setTorenNotlariAcik(false)`/`setFormHatalari([])` satırları KALIR.
- [ ] Kabul: `npx vitest run tests/features/lottery-form-dialog.test.tsx` 15/15 yeşil (mevcut "kapatınca sıfırlanır" türü test varsa
  yeniden açılışta boş form beklentisi `useEffect` ile karşılanır); `grep -c "baslangicDegerleri" lottery-form-dialog.tsx` = 0.

### Görev D3 — `/leave` kampüs filtresi (§6 #2, D5)

**Dosyalar:** Modify `apps/web/src/routes/leave/index.tsx:43-53, 95-110`; Modify `apps/web/tests/routes/leave.test.tsx`.

- [ ] Testler (dosyada `use-locations` mock'u YOK → `vi.mock('../../src/hooks/use-locations', () => ({ useLocations: vi.fn() }))` +
  mevcut testler için varsayılan `{ locations: [tekKampus], activeLocationId: 'loc-1', … }` (tek kampüs = davranış AYNEN));
  (1) çok kampüslü + `activeLocationId: 'loc-2'` → personel Select'inde yalnız `locationId === 'loc-2'` olanlar; `staffKeys.list('org-1','loc-2')`
  anahtarı ve `fetchStaffMembers('org-1','loc-2')` çağrısı; (2) izin listesi yalnız o kampüsün personeline ait satırları gösterir
  (`staffId` kümesi); (3) teacher rolünde kendi kaydı başka kampüsteyse (activeLocationId ≠ kendi locationId) kendi kaydı yine listede →
  kendi izin talebi formu açılır.
- [ ] Uygulama: `const { activeLocationId } = useLocations(); const kampus = kampusAnahtari(activeLocationId); const filtre = kampusFiltresi(activeLocationId);`
  `staffQuery`: `queryKey: staffKeys.list(orgId ?? 'yok', kampus)`, `queryFn: () => fetchStaffMembers(orgId as string, filtre)` (sunucu süzer).
  Kendi kaydı için: personel listesi kampüs-süzülü geldiğinden teacher'ın kendi kaydı başka kampüsteyse görünmez → `IzinFormu`'na
  `staffRows` yerine `filtre ? [...] : staffRows` DEĞİL; çözüm: `staffQuery` sunucuda süzülür AMA teacher (canManage=false) için `filtre`
  GÖNDERİLMEZ (`fetchStaffMembers(orgId, canManage ? filtre : undefined)`, anahtar da `canManage ? kampus : 'all'`) — teacher zaten
  yalnız kendi kaydını görür, kampüs seçimi onun için anlamsızdır. `leaveQuery` DEĞİŞMEZ (org geneli); rota içinde
  `const kampusStaffIds = new Set(staffRows.map(r => r.id)); const leavesKampus = filtre && canManage ? leaves.filter(l => kampusStaffIds.has(l.staffId)) : leaves;`
  → `IzinFormu`/`IzinListesi`'ne `leavesKampus`. Dosya başı yorumu: kampüs davranışı + teacher istisnası.
- [ ] Kabul: 3 yeni test + mevcut leave testleri yeşil; `grep -c "useQuery(" leave/index.tsx` = 2 (artmadı); `kampusAnahtari` yalnız
  queryKey, `kampusFiltresi` yalnız queryFn/istemci süzgeci satırlarında; `features/leave/*` ve `features/staff-members/*` DEĞİŞMEMİŞ.

### Görev D4 — `/ozet/veli` her durumda aktif çocuğa bağlı veliler (§6 #3, D6)

**Dosyalar:** Modify `apps/web/src/features/summaries/hesaplar.ts:128-136`; Modify `apps/web/src/routes/ozet/veli.tsx:150-154, 185`;
Modify `apps/web/tests/features/summaries-hesaplar.test.ts:260-275`; Modify `apps/web/tests/routes/ozet-veli.test.tsx`.

- [ ] `kampusVelileriniSuz(guardians, baglantilar)` — üçüncü `kampusSecili` parametresi KALDIRILIR, her zaman daraltır; adı
  `aktifCocugaBagliVeliler` olarak yeniden adlandırılır (anlam değişti). Yorum: kapsam = `fetchVeliOzetiFinansalVeRiza`'nın döndürdüğü
  aktif çocuk bağları (org geneli ya da kampüs).
- [ ] `veli.tsx`: `const veliler = aktifCocugaBagliVeliler(kayit.guardians, finansalRiza.cocukVeliBaglantilari);` — `kampusSecili`
  YALNIZ dipnot için kalır (`activeLocationId !== 'all' && locations.length > 1`; tek kampüslü okulda dipnot anlamsız). Boş-durum kapısı
  `kayit.guardians.length === 0` AYNEN (org geneli).
- [ ] Testler: hesaplar (+1: bağsız veli her zaman düşer; eski "false → aynen döner" testi SİLİNİR); ozet-veli: "Tüm kampüsler" testinde
  bağsız veli artık SAYILMAZ (beklenti güncellenir), dipnot davranışı testleri AYNEN.
- [ ] Kabul: `npx vitest run tests/features/summaries-hesaplar.test.ts tests/routes/ozet-veli.test.tsx` yeşil; `grep -c "kampusVelileriniSuz"`
  (src + tests) = 0; `useQuery` sayısı 4.

**Dalga D kapanışı (Fable):** build + lint; commit `fix(g58): kapsam dışı bulgular — roleCan fail-closed, /leave kampüs filtresi,
/ozet/veli aktif-çocuk kapsamı, kura form tek-kaynak reset`; yol haritası "Bayat kayıtlar" tablosuna Faz 4-8 grep doğrulaması
(`docs(g58)`).

---

## Son Faz — Doğrulama ve kapanış (Fable)

1. `git diff --name-only` sahiplik doğrulaması (Opus her dalgada; Fable toplu).
2. Tam kapı: `cd apps/web && npx tsc --noEmit && npm run lint && npm run test && npm run build && npm run check:bundle`;
   `npx -y supabase@2.116.0 db reset && npx -y supabase@2.116.0 test db` (beklenen: 112 dosya, 43 hâlâ 25 assert).
3. Anti-pattern grep'leri (Faz 0 listesi): `grep -rn "child\.view"` = 0 · `grep -rn "lottery_id" apps/web/src/features/lottery/components` = 0 ·
   `grep -rn "useQuery(" apps/web/src/routes/ozet` = 9 · ham `<button|<input` bekçisi yeşil · `not in (select` yeni migration'da 0.
4. Kapanış raporu `docs/audit/58-islevsel-kucukler.md` (bayat tablosu, D1-D4 kararları, ölçümler, kapsam dışı bulgular);
   `teknik-mimari.md` §19 satırı (2026-09-10 G58) + §5.2/`role_can` notu; yol haritası dosyasında Faz 3 "KAPANDI" işareti;
   hafıza `kalan-isler-yol-haritasi.md` güncellemesi.
5. Push YOK (aşama kapanışı politikası); `dev`'e toplu push kullanıcı talebiyle.

---

## Öz-denetim (Fable, plan yazıldıktan sonra)

- **Spec kapsaması:** 3.1 → A1-A3 · 3.2 → BAYAT (tablo) · 3.3 → B1-B2 (a/b/c bayat) · 3.4 → C1 · 3.5 → C2 (gAAL), C3 (Y4 çok-okullu); RequireOrg/verify-email bayat. Boşluk yok.
- **Yer tutucu taraması:** "TBD/TODO/uygun hata yönetimi" yok; her adımda kod/komut var. B2 rota test gövdelerindeki `/* … */` yorumları fikstür TARİFİDİR, Sonnet dosyadaki mevcut yardımcılarla doldurur (Opus kabulünde "test sayısı ≥ N" ile ölçülür).
- **Tip tutarlılığı:** `updateDraftLottery(orgId, lotteryId, SaveLotteryV2Input)` A1↔A2 aynı; `summaryKeys.*(orgId, kampus)` B1↔B2 aynı; `kampusVelileriniSuz(guardians, baglantilar, boolean)` B2 içi; `LAYOUT_METIN.okulDegisti(eski, yeni)` C3 içi; `LOTTERY_METIN.cekim.duzenle` / `cekim.form.{baslikDuzenle,duzenlendi,kilitliNot}` A2↔A3 aynı.
- **Riskler:** (i) `form.reset` + `useFieldArray.replace` sırası — RHF'de `reset` field-array'i günceller, `replace` savunma amaçlıdır; A2 testi grup satırının ekranda göründüğünü doğrulamalı (Opus kabul notu). (ii) `children!inner` yalnız owner/admin için — `summaries.view` zaten owner/admin (nav + `can()`); accounting bu ekrana giremez. (iii) `43_role_can.sql` senkron kuralı — bekçi testinin yorumu da güncellenir.
