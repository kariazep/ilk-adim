# G114 — Canlıda veri bozan / sızdıran altı kusur — Uygulama Planı

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.
>
> **Bu depoda yürütme yöntemi sabittir (CLAUDE.md Orkestrasyon):** görevler `fable-opus-sonnet` iş akışıyla
> (`Workflow({scriptPath: "<depo kökü>/.claude/workflows/fable-opus-sonnet.js", args})`) koşulur; Opus böler ve
> denetler, Sonnet-A / Sonnet-B yazar, Fable kapıları koşar ve commit atar. Sonnet commit ATMAZ; "Commit" adımı her
> koşunun sonunda Fable'ındır. Sonnet depo dosyalarını YALNIZ Edit aracıyla değiştirir (önce Read), `npm run build`
> KOŞMAZ, yalnız `tsc --noEmit` ve hedefli `vitest run <dosya>` / `npx -y supabase@2.116.0 test db` koşar.

**Goal:** Tasarım belgesi §2.3.5'teki altı canlı kusuru (Türkçe para girişi, duyuru hedefi RLS'i ve okundu kaydı,
mesaj akışı sırası, mutfak çıktısı, profil/üyelik erişimi, kampüs alanı) kendi testleriyle, arayüz programından
(G113) önce kapatmak.

**Architecture:** Düzeltmeler üç katmanda yapılır: (1) `packages/shared` şemalarında tek bir Türkçe sayı
ayrıştırıcısı (`trSayiAyristir`) + zod `tr` yerel ayarı; (2) dört migration (duyuru RLS, sağlık çıktı erişim kaydı,
profil/üyelik RLS daraltma, `import_staff` kampüs) + üç yeni pgTAP dosyası (142–144) ve iki mevcut pgTAP eki (124,
139); (3) istemci: veli duyuru listesi (sayfalama + okundu-açılınca), sohbet akışı (yeniden eskiye + "daha eski"),
mutfak çıktısı (yalnız alerji + diyet, rızasız satır yok, erişim kaydı), beş yüzeyde kampüs alanı. Sunucu RPC'leri
`location_id` zaten kabul ettiği için kampüs işi istemci + `import_staff` ile sınırlıdır.

**Tech Stack:** React 19 + TanStack Query (useInfiniteQuery) + react-hook-form + zod 4.4.3 (`z.preprocess`,
`zod/locales` `tr`) · Supabase Postgres RLS / SECURITY DEFINER RPC · pgTAP (`npx -y supabase@2.116.0 test db`) ·
vitest 4 · Playwright (Fable kapısı).

**Spec:** `docs/superpowers/specs/2026-10-19-g113-arayuz-yeniden-tasarim-design.md` §2.3.1 (C01, C02, C03, C15, C30),
§2.3.2 (E1, E2, E3, E4, E5), §2.3.3 (Y1), §2.3.5 (G114 listesi), §2.3.6 (K-G113-8, KK16, KK17). Kanıt: envanter
`docs/superpowers/specs/2026-10-19-g113-envanter/` (P03, P04, P06, P07, P08, P09, P11, P13).

## Global Constraints

- Migration zaman damgası `20261015100000`'den BÜYÜK; bu planın damgaları sabittir: `20261020100000` (T3),
  `20261020110000` (T6), `20261020120000` (T7), `20261020130000` (T8). Her migration'ın başında yorum olarak geri
  alma SQL'i (CLAUDE.md).
- Yeni ya da yeniden kurulan HER fonksiyon: `revoke all on function public.<ad>(<imza>) from public, anon,
  authenticated;` + açık `grant execute … to authenticated;` (G40; bekçi `95_g40_grant_paritesi.sql`). `admin_*`
  işlev yok → G91 aal2 bloğu gerekmez.
- G105: okul kullanıcısının çağırabildiği yeni yazma işlevi ya abonelik kapısı taşır ya da
  `139_g105_abonelik_suresi.sql`'deki `pg_temp.g105_islev_istisna()` listesine gerekçesiyle yazılır (T6:
  `log_health_export` → "Dışa aktarma ve görüntüleme izi" grubu, denetim izi niteliği).
- pgTAP fikstüründe HER `insert into auth.users (…)` kolon listesi `email_confirmed_at` taşır (`now()`; bekçi
  `apps/web/tests/pgtap-fikstur-eposta-bekcisi.test.ts`). İki-org / iki-kampüs fikstürü, `set local role`,
  `throws_ok` 4-argümanlı biçim (iskelet: `27_messages.sql`, `46_lokasyon_izolasyon.sql`, `124_g85_import_staff.sql`).
- Yoruma ve test başlığına satır numarası YAZILMAZ (G107; bekçi `apps/web/tests/satir-atif-bekcisi.test.ts`);
  atıf simge adıyla (`export function X`, `it('…')`, migration TAM adı).
- Arayüz metni koda gömülmez: yeni metinler ilgili `features/<x>/messages.ts` anahtarından. DB enum değişmez.
- Yeni npm bağımlılığı YOK (zod `tr` yerel ayarı mevcut paketin içinde: `apps/web/node_modules/zod/locales/tr.js`).
- Satır sonları: index'te tüm dosyalar LF; çalışma kopyasında bir kısmı CRLF (`git ls-files --eol`: `announcements/api.ts`,
  `health/api.ts`, `lottery/api.ts`, `basvuru-sihirbazi.tsx`, `on-kayit-kuyrugu.tsx`, `messages/api.ts`,
  `parent-portal/api.ts`, `staff-members/api.ts`, `tests/print-alanlari.test.tsx`, `packages/shared/src/{children,
  classes,locations,lottery,onboarding,receipts,staff-members,transport}.ts` w/crlf; diğerleri w/lf). Edit aracı
  dosyanın mevcut sonlarını korur; Sonnet raporunda "satır sonu korundu" beyanı `git diff --stat` ile birlikte verilir.
- Giriş paketi ≤ 260 KB (taban 249,48 KB; `npm run check:bundle` Fable kapısı). `z.config(tr())` `main.tsx`'e girer
  (yerel ayar dosyası ≈ 3 KB).
- `supabase/config.toml` `max_rows = 1000` — sayfalama tasarımı bu tavanı aşmaz (100'lük sayfalar).
- Kapsam dışı (G115 / dalga 3-4): mükerrer devamsızlık kuralı hatasının ekranda gösterimi (E4 UI), duyuru düzenleme
  (KK10), `v_dashboard_stats` paydası (EK2), revir listesi ayrımı. Bu planın hiçbir kartı bunlara dokunmaz.

## Review Focus

1. **"1.250" belirsizliği:** Türkçe yazımda nokta binlik ayracıdır; "1.250" → 1250 kabul edilir, 1,25 TL diye okunmaz.
   Pinlendi: T1 `trSayiAyristir('1.250') === 1250`; alan yardım metni örneği "1.250,50" (T1 şema hata mesajı).
2. **İki kampüste çocuğu olan veli:** duyuru görünürlüğü çocukların kampüslerinin BİRLEŞİMİdir; biri askıda (on_leave)
   olsa da sınıfı sayılır. Pinlendi: T3 pgTAP "iki kampüslü veli iki kampüsün 'all' duyurusunu görür".
3. **Görünmez duyuruyu okundu işaretleme:** veli, görmediği (başka sınıf) duyurunun kimliğini gönderirse
   `mark_announcements_read` 0 satır yazar (mevcut davranış korunur). Pinlendi: T3 pgTAP.
4. **Tam 100 mesaj sınırı:** 100 mesajlı konuşmada "Daha eski mesajları yükle" görünür ve ikinci sayfa `before`
   imleciyle çekilir; 99 mesajda görünmez. Pinlendi: T5 vitest (teacher-portal.test).
5. **Rızası geri çekilmiş alerjili çocuk ve yalnız kronik hastalığı olan çocuk** mutfak çıktısında YER ALMAZ; yalnız
   diyet notu olan çocuk YER ALIR. Pinlendi: T6 `yemekhaneSatiri` birim testi + excel.test / print-alanlari.test.
6. **Üst çubukta "Tüm kampüsler" seçiliyken** personel/başvuru/kura formu kampüs seçimini ZORUNLU kılar; tek kampüslü
   okulda alan hiç çizilmez. Pinlendi: T8 staff.test / lottery-form-dialog.test.

---

## Koşu düzeni (fable-opus-sonnet)

| Koşu | Kartlar (dosya ayrıklığı) | Fable kapısı (koşu sonu) |
|---|---|---|
| A | T1 (Sonnet-A: `packages/shared` + `main.tsx` + `tests/shared`) ‖ T2 (Sonnet-B: `invoice-items-dialog.tsx` + testi) | `tsc`, `vitest run tests/shared tests/features/fees-invoice-items-dialog.test.tsx tests/routes/fees-index.test.tsx`, commit |
| B | T3 (Sonnet-A: migration + pgTAP 142) ‖ T4 (Sonnet-B: veli duyuru istemcisi + testler) | `tsc`, `db reset` + `test db`, hedefli vitest, commit |
| C | T5 (Sonnet-A: mesaj akışı + testler) ‖ T6 (Sonnet-B: sağlık migration + pgTAP 143 + 139 eki + istemci + testler) | `tsc`, `db reset` + `test db`, hedefli vitest, commit |
| D | T7 (Sonnet-A: profil/üyelik migration + pgTAP 144; sonra T9 belge) ‖ T8 (Sonnet-B: kampüs alanı 5 yüzey + `import_staff` migration + pgTAP 124) | `tsc`, `db reset` + `test db`, hedefli vitest, commit |
| Kapanış (Fable) | — | tam `vitest`, `build`, `lint`, `check:bundle`, e2e tam kapı (`db reset` → `test db` → e2e), `docs/audit/114-*.md`, §19 |

Kart kuralı: her kartın YASAKLAR bölümü öbür kartın dosyalarını sayar; `genel` bulgu dosya yoluna göre sahibine döner.

---

### Task 1: Türkçe sayı ayrıştırıcısı, şema geçişi, zod `tr` yerel ayarı (C01 / E3 / E4 şema kısmı)

**Files:**
- Create: `packages/shared/src/sayi.ts`
- Modify: `packages/shared/src/fees.ts` (`feePlanSchema.amount`, `feeAdjustmentSchema.deger`, `invoiceItemsSchema` kalem `tutar`, `paymentSchema.amount`), `packages/shared/src/receipts.ts` (`declaredAmount`, `amount`), `packages/shared/src/finance.ts` (gider ve gelir `amount`), `packages/shared/src/attendance-alerts.ts` (`alertRuleSchema.esikGunSayisi`), `packages/shared/src/children.ts` (`emergencyPriority`), `packages/shared/src/classes.ts` (`capacity`), `packages/shared/src/locations.ts` (`capacity`), `packages/shared/src/lottery.ts` (`quota`, `reserveCount`), `packages/shared/src/transport.ts` (`capacity`), `packages/shared/src/onboarding.ts` (`capacity`), `apps/web/src/main.tsx`
- Test: `apps/web/tests/shared/sayi.test.ts` (yeni), `apps/web/tests/shared/fees.test.ts`, `apps/web/tests/shared/finance.test.ts`, `apps/web/tests/shared/receipts.test.ts`, `apps/web/tests/shared/attendance-alerts.test.ts`

**Interfaces:**
- Produces: `export function trSayiAyristir(girdi: unknown): unknown` (`packages/shared/src/sayi.ts`) — sayı ya da
  boş olmayan metni Türkçe yazımdan sayıya çevirir; çeviremediğini OLDUĞU GİBİ döndürür (zod `z.number()` reddeder).
  `export const SAYI_HATA = 'Geçerli bir sayı girin (örn. 1.250,50)'`, `export const TUTAR_HATA = 'Geçerli bir tutar
  girin (örn. 1.250,50)'`. `export function trSayi<T extends z.ZodNumber>(sema: T)` → `z.preprocess(trSayiAyristir,
  sema)` (ZodPipe). Çağıran sayı kurallarını `z.number({ error: TUTAR_HATA }).positive('…').max(…)` biçiminde
  fabrikaya VERİR; `.optional()` dönen pipe'a uygulanır. Örnek: `amount: trSayi(z.number({ error: TUTAR_HATA
  }).positive('Tutar sıfırdan büyük olmalı'))`.
- Consumes: yok.
- T2 bu ayrıştırıcıyı ve `invoiceItemsSchema`'yı tüketir.

Ayrıştırma kuralı (tek tablo, test bunu birebir pinler):

| Girdi | Çıktı | Not |
|---|---|---|
| `5000` (number) | `5000` | sayı aynen |
| `'5.000'` | `5000` | nokta = binlik (`^-?\d{1,3}(\.\d{3})+(,\d+)?$`) |
| `'5.000,50'` | `5000.5` | binlik + ondalık virgül |
| `'1250,50'` | `1250.5` | yalnız virgül → ondalık |
| `'1250.50'` | `1250.5` | yalnız nokta, binlik desenine uymuyor → ondalık |
| `'1,250.50'` | `1250.5` | en-US deseni (`^-?\d{1,3}(,\d{3})+(\.\d+)?$`) kabul |
| `' 7 '` | `7` | kırpılır |
| `'-3'` | `-3` | işaret korunur |
| `''`, `'   '` | `undefined` | boş → gerekli alan hatası (`z.number` invalid_type) |
| `'abc'`, `'5.0000'`, `'1.2.3'` | girdi aynen | `z.number` reddeder, mesaj `error` parametresi |
| `null` / `undefined` | aynen | `.optional()` / `.nullable()` çağıranda |

- [ ] **Step 1: Başarısız testi yaz — `apps/web/tests/shared/sayi.test.ts`**

```ts
import { describe, it, expect } from 'vitest';
import { z } from 'zod';
import { tr } from 'zod/locales';
import { trSayiAyristir, trSayi, SAYI_HATA } from '@shared/sayi';

describe('trSayiAyristir', () => {
  it.each([
    [5000, 5000], ['5.000', 5000], ['5.000,50', 5000.5], ['1250,50', 1250.5], ['1250.50', 1250.5],
    ['1,250.50', 1250.5], [' 7 ', 7], ['-3', -3],
  ])('%p → %p', (girdi, beklenen) => expect(trSayiAyristir(girdi)).toBe(beklenen));
  it.each([['', undefined], ['   ', undefined], [null, null], [undefined, undefined]])('%p → %p', (g, b) =>
    expect(trSayiAyristir(g)).toBe(b));
  it.each(['abc', '5.0000', '1.2.3'])('%p olduğu gibi döner', (g) => expect(trSayiAyristir(g)).toBe(g));
});

describe('trSayi şema fabrikası', () => {
  it("'5.000' → 5000, geçersiz metin → verilen Türkçe mesaj, boş → aynı mesaj, optional boşu geçirir", () => {
    const sema = trSayi(z.number({ error: SAYI_HATA }).positive());
    expect(sema.safeParse('5.000').data).toBe(5000);
    expect(sema.safeParse('abc').error?.issues[0]?.message).toBe(SAYI_HATA);
    expect(sema.safeParse('').error?.issues[0]?.message).toBe(SAYI_HATA);
    expect(sema.optional().safeParse(undefined).success).toBe(true);
  });
  it('zod tr yerel ayarı varsayılan mesajı Türkçeleştirir', () => {
    z.config(tr());
    expect(z.number().safeParse('x').error?.issues[0]?.message).not.toContain('Invalid input');
  });
});
```

`trSayi(...).pipe(...)` çağrısı TS'te kurulamazsa fabrika `trSayi(hata, (n) => n.positive())` biçiminde ikinci parametreyle
tanımlanır; test ona göre uyarlanır (tek karar: ayrıştırıcı + hata mesajı tek yerde).

- [ ] **Step 2: Testi koş, başarısız olduğunu gör** — `cd apps/web && npx vitest run tests/shared/sayi.test.ts` →
  `Cannot find module '@shared/sayi'`.
- [ ] **Step 3: `packages/shared/src/sayi.ts`'i yaz** (tablodaki kural; `Number()` yalnız normalleştirilmiş dizeye
  uygulanır; `Number.isFinite` değilse girdi aynen döner).
- [ ] **Step 4: Şemaları geçir** — yukarıdaki 10 dosyada `z.coerce.number()` → `trSayi(<HATA>)` (para alanları
  `TUTAR_HATA`, tam sayı alanları `SAYI_HATA`); `attendance-alerts.ts` `esikGunSayisi: z.number()…` →
  `trSayi(SAYI_HATA)` + mevcut `.int().min(1).max(365)` zinciri ve Türkçe mesajları AYNEN. Ölçüt: `grep -rc "z.coerce"
  packages/shared/src` toplamı 18 → 1 (yalnız `communication.ts` `recipientCount`; form girdisi değil, DEĞİŞMEZ).
- [ ] **Step 5: `apps/web/src/main.tsx`'e yerel ayar** — `import { z } from 'zod'; import { tr } from 'zod/locales';
  z.config(tr());` render'dan önce; yorum: "G114 T1 — zod varsayılan mesajları Türkçe (invalid_type vb.); şemaların
  kendi mesajları önceliklidir".
- [ ] **Step 6: Şema testlerini genişlet** — `fees.test.ts`: `paymentSchema` `amount: '5.000'` → `5000`, `'1.250,50'`
  → `1250.5`, `'abc'` → hata mesajı `TUTAR_HATA`; `feePlanSchema.amount '1.250,50'`; `invoiceItemsSchema` kalem
  `tutar: '5.000'`. `finance.test.ts`: gider ve gelir `amount '1.250,50'` → `1250.5`. `receipts.test.ts`: onay
  `amount '5.000'`. `attendance-alerts.test.ts`: `alertRuleSchema` `esikGunSayisi: '5'` → `5`, `'0'` → red (mevcut
  Türkçe mesaj), `'5,5'` → red (tam sayı mesajı).
- [ ] **Step 7: Koş** — `npx vitest run tests/shared` → hepsi yeşil; `npx tsc --noEmit -p apps/web` → 0 hata
  (zodResolver giriş/çıkış tipi çakışırsa — `packages/shared/src/prereg.ts`'teki `childNationalId` notu — `z.infer`
  çıkış tipi kullanan `useForm<…Input>` çağrıları değişmez; çakışma raporun `engeller` alanına yazılır, fabrika
  imzası değişmez).
- [ ] **Step 8: Rapor** — değişen dosyalar, `grep -rc "z.coerce" packages/shared/src` çıktısı (1), vitest ve tsc
  özetleri, satır sonu beyanı.

### Task 2: Fatura kalemleri diyaloğunda boş / geçersiz tutar (C01 kalan ucu)

**Files:**
- Modify: `apps/web/src/features/fees/components/invoice-items-dialog.tsx`, `apps/web/src/features/fees/messages.ts`
  (yeni anahtar `kalemDialog.tutarHata`)
- Test: `apps/web/tests/features/fees-invoice-items-dialog.test.tsx`

**Interfaces:**
- Consumes: T1 `trSayiAyristir`, `invoiceItemsSchema` (`@shared/fees`).
- Produces: yok (K4 `updateInvoiceItems(orgId, invoiceId, InvoiceItemInput[])` sözleşmesi AYNEN).

- [ ] **Step 1: Başarısız testleri yaz** — `fees-invoice-items-dialog.test.tsx`'e iki `it`: (a) tutar alanına `'5.000'`
  yazılıp Kaydet'e basılınca `updateInvoiceItems` yükünde `tutar: 5000`; (b) tutar boş bırakılınca
  `updateInvoiceItems` ÇAĞRILMAZ ve satırda `FEES_METIN.kalemDialog.tutarHata` metni görünür (`role="alert"`).
- [ ] **Step 2: Koş, başarısız gör** — `npx vitest run tests/features/fees-invoice-items-dialog.test.tsx`.
- [ ] **Step 3: Uygula** — tutar `Input` `type="number"` → metin + `inputMode="decimal"`; diyalog durumu ham metni tutar
  (`tutarMetin: string`), gösterim `tutarMetin`; Kaydet'te satırlar `{ tur, ad, tutar: trSayiAyristir(tutarMetin) }`
  ile kurulup `invoiceItemsSchema.safeParse` ile doğrulanır; başarısızsa ilgili satıra `tutarHata` (ya da şema
  mesajı) basılır, mutation çağrılmaz. `0` varsayılanı ve `raw === '' ? 0 : Number(raw)` kalkar.
- [ ] **Step 4: Koş, geçtiğini gör** — aynı test dosyası + `npx vitest run tests/routes/fees-index.test.tsx` (gerileme).
- [ ] **Step 5: Rapor** — `grep -c 'type="number"' …/invoice-items-dialog.tsx` → 0; tsc 0.

### Task 3: Duyuru hedefi RLS'te (C02 / E5 / Y1 sunucu kısmı)

**Files:**
- Create: `supabase/migrations/20261020100000_g114_duyuru_hedef_rls.sql`, `supabase/tests/database/142_g114_duyuru_hedef_rls.sql`
- Modify: yok (politika yeniden kurulur; `mark_announcements_read` DEĞİŞMEZ)
- Test: 142 (yeni) + tam `supabase test db`

**Interfaces:**
- Produces: `announcements_select` politikasının yeni tanımı (T4 bunu varsayar: veli yalnız görebildiği duyuruyu alır).
- Consumes: `public.current_guardian_child_ids()` (G110; e-posta doğrulanmamış veli boş küme), `public.current_location_ids(uuid)`.

Politika (karar; migration bunu AYNEN taşır, başındaki geri alma yorumu
`20260812110000_g20_lokasyon_rls.sql`'deki önceki tanımdır):

```sql
drop policy "announcements_select" on announcements;
create policy "announcements_select" on announcements
  for select using (
    organization_id in (select public.current_org_ids())
    and (
      ( coalesce(public.current_role(organization_id), '') <> 'parent'
        and ( public.role_can(public.current_role(organization_id), 'org.admin') or published_at is not null )
        and location_id in (select public.current_location_ids(organization_id)) )
      or
      ( coalesce(public.current_role(organization_id), '') = 'parent'
        and published_at is not null and deleted_at is null
        and ( audience = 'all'
              or ( audience = 'classes'
                   and exists (select 1 from children c
                               where c.id in (select public.current_guardian_child_ids())
                                 and c.organization_id = announcements.organization_id
                                 and c.deleted_at is null
                                 and c.class_id = any(announcements.class_ids)) ) )
        and location_id in (select c.location_id from children c
                             where c.id in (select public.current_guardian_child_ids())
                               and c.organization_id = announcements.organization_id
                               and c.deleted_at is null) )
    )
  );
```

- [ ] **Step 1: Başarısız pgTAP'ı yaz — `142_g114_duyuru_hedef_rls.sql`** (`plan(12)`; fikstür: org O, kampüs L1 ve L2,
  sınıf K1 (L1) ve K2 (L1), K3 (L2); veli P1 (çocuğu K1'de), veli P2 (çocukları K1 ve K3'te), öğretmen T (K1), kurucu
  W; duyurular: `A_all` (all, L1), `A_K1` (classes [K1], L1), `A_K2` (classes [K2], L1), `A_staff` (staff, L1),
  `A_L2` (all, L2), `A_taslak` (all, L1, published_at null), `A_silinmis` (all, L1, deleted_at dolu); tüm
  `auth.users` satırları `email_confirmed_at = now()`). İddialar: (1) P1 kümesi = {A_all, A_K1}; (2) P1 A_K2'yi
  görmez; (3) P1 A_staff'ı görmez; (4) P1 A_L2'yi görmez; (5) P1 taslağı görmez; (6) P1 silinmişi görmez; (7) P2 kümesi
  = {A_all, A_K1, A_L2} (iki kampüs birleşimi); (8) T kümesi L1'deki yayınlanmış 4 (A_all, A_K1, A_K2, A_staff);
  (9) W taslağı görür; (10) `mark_announcements_read(O, array[A_K2])` P1 için 0 döner; (11) aynı çağrı A_K1 için 1;
  (12) politika tanımı `pg_policies.qual` içinde `current_guardian_child_ids` geçer (kör-tarama sigortası).
- [ ] **Step 2: Koş, kırmızı gör** — `npx -y supabase@2.116.0 db reset && npx -y supabase@2.116.0 test db` → 142'de
  (1)–(4), (7), (12) kırmızı (bugünkü politika veliye her yayını açıyor).
- [ ] **Step 3: Migration'ı yaz** — yukarıdaki politika; başlık yorumu: kaynak (tasarım belgesi §2.3.1 C02, §2.3.5
  madde 2), geri alma SQL'i (önceki tanım AYNEN), "veli dalı kampüsü çocuğun kampüsünden türetir —
  `current_location_ids` personel tabanlıdır" notu.
- [ ] **Step 4: Koş, yeşil gör** — `db reset` + `test db`: 142 yeşil, 126/30/95/139/141 dahil TÜM dosyalar yeşil
  (politika değişikliği fonksiyon eklemez; 139 I1 ve 95 parite etkilenmez — kanıt: çıktı özeti).
- [ ] **Step 5: Rapor** — `test db` özet satırı (dosya sayısı 146, başarısız 0), migration adı.

### Task 4: Veli duyuru listesi — sayfalama, okundu-açılınca (Y1 / E35 kısmen)

**Files:**
- Modify: `apps/web/src/features/announcements/api.ts` (`fetchAnnouncements` imleç parametresi),
  `apps/web/src/features/parent-portal/api.ts` (`useVeliDuyurular`, `markAnnouncementsRead`),
  `apps/web/src/features/parent-portal/components/duyurular-karti.tsx`, `apps/web/src/features/parent-portal/messages.ts`
  (yeni anahtarlar: `duyurular.devaminiOku`, `duyurular.daralt`, `duyurular.dahaFazla`)
- Test: `apps/web/tests/features/announcements-api.test.ts`, `apps/web/tests/features/parent-portal-api.test.ts`,
  `apps/web/tests/routes/parent-portal.test.tsx`

**Interfaces:**
- Produces: `fetchAnnouncements(orgId: string, limit?: number, locationId?: string, before?: string)` — `before`
  verilince `.lt('published_at', before)` (mevcut üç parametrenin sırası ve davranışı AYNEN; `routes/announcements`
  tüketicisi değişmez). `useVeliDuyurular(): { duyurular: AnnouncementRow[]; status; dahaFazlaVar: boolean;
  dahaFazlaYukle: () => void; okunduIsaretle: (id: string) => void }`. `VELI_DUYURU_SAYFA = 20` (eski
  `VELI_DUYURU_LIMIT = 5` kalkar).
- Consumes: T3 politikası (sunucu süzer; `filterAnnouncementsForRole(rows, 'parent')` ikinci emniyet olarak kalır).
  `routes/portal/parent/bugun.tsx` `duyurular[0]` kullanımı DEĞİŞMEZ (ilk sayfanın en yenisi).

- [ ] **Step 1: Başarısız testleri yaz** — `announcements-api.test.ts`: "before verilince `.lt('published_at', before)`
  çağrılır, verilmezse çağrılmaz". `parent-portal-api.test.ts` `describe('useVeliDuyurular — okundu yazımı')`
  yeniden: (a) liste yüklenince `supabase.rpc` `mark_announcements_read` ile ÇAĞRILMAZ; (b) `okunduIsaretle('d1')`
  bir kez çağrılınca rpc `p_ids: ['d1']` ile TEK kez çağrılır; (c) 20 satırlık sayfa gelince `dahaFazlaVar === true`,
  19 gelince `false`; (d) `dahaFazlaYukle` → `fetchAnnouncements` ikinci kez `before = son satırın publishedAt`
  ile. `parent-portal.test.tsx` (VeliDuyurularPage): "Devamını oku" tıklanınca gövde tam görünür
  (`line-clamp-2` sınıfı kalkar) ve `okunduIsaretle` o id ile çağrılır; "Daha fazla duyuru" düğmesi
  `dahaFazlaVar` iken görünür.
- [ ] **Step 2: Koş, kırmızı gör** — `npx vitest run tests/features/announcements-api.test.ts
  tests/features/parent-portal-api.test.ts tests/routes/parent-portal.test.tsx`.
- [ ] **Step 3: Uygula** — `useInfiniteQuery` (anahtar mevcut `veliDuyurular` anahtarı; `getNextPageParam`: sayfa
  uzunluğu `VELI_DUYURU_SAYFA` ise son satırın `publishedAt`, değilse `undefined`); toplu `useEffect` işaretlemesi
  kalkar; `okunduIsaretle(id)` → `markAnnouncementsRead(orgId, [id])` (hata sessiz, mevcut `catch(() => {})`
  kalıbı) ve yerel `Set` ile aynı id ikinci kez gönderilmez. `DuyurularKarti`: her satırda `Button variant="ghost"
  size="sm"` "Devamını oku" / "Daralt" (`aria-expanded`), açılınca gövde `line-clamp` olmadan; ilk açılışta
  `okunduIsaretle`; kart altında "Daha fazla duyuru" (`secondary`, `loading` durumu). Bugün kartı (yalnız başlık)
  işaretleme YAPMAZ.
- [ ] **Step 4: Koş, yeşil gör** — Step 2 komutu + `npx vitest run tests/routes/dashboard.test.tsx tests/routes/announcements-index.test.tsx
  tests/routes/veli-portal-layout.test.tsx` (gerileme).
- [ ] **Step 5: Rapor** — `grep -c "VELI_DUYURU_LIMIT" apps/web/src` → 0; tsc 0; hangi testlerin yeniden yazıldığı.

### Task 5: Mesaj akışı — en yeni önce, "daha eski" sayfası (C03 / E2)

**Files:**
- Modify: `apps/web/src/features/messages/api.ts` (`fetchMessages`), `apps/web/src/features/teacher-portal/components/sohbet-akisi.tsx`,
  `apps/web/src/features/teacher-portal/messages.ts` (yeni anahtar `sohbet.dahaEskiYukle`)
- Test: `apps/web/tests/features/messages-api.test.ts` (yeni), `apps/web/tests/routes/teacher-portal.test.tsx`,
  `apps/web/tests/routes/parent-portal.test.tsx` (gerileme)

**Interfaces:**
- Produces: `fetchMessages(orgId: string, threadId: string, before?: string): Promise<MessageRow[]>` — sorgu
  `created_at` AZALAN + `limit(MESSAGE_LIST_LIMIT)` (100) + `before` verilince `.lt('created_at', before)`; dönüş
  sayfası ARTAN sıraya çevrilmiş (`reverse()`), tip ve mevcut mock'lar (dizi) değişmez.
  `fetchRecentMessages` (Mesaj Merkezi) DEĞİŞMEZ.
- Consumes: `messageKeys.messages(orgId, threadId)` (`features/messages/unread.ts`; realtime kancası
  `['org', orgId, 'messages']` ön ekiyle geçersiz kılar — anahtar aynen kalır).

- [ ] **Step 1: Başarısız testleri yaz** — `messages-api.test.ts`: `order('created_at', { ascending: false })`,
  `limit(100)`, `before` → `lt('created_at', before)`, dönüş en eski→en yeni. `teacher-portal.test.tsx`:
  (a) 100 mesajlık mock → "Daha eski mesajları yükle" düğmesi görünür; tıklanınca `fetchMessages` ikinci kez
  `before = ilk (en eski) mesajın createdAt`'i ile çağrılır ve eski sayfa ÜSTE eklenir; (b) 99 mesaj → düğme yok;
  (c) gönderimden sonra `messageKeys.messages` geçersiz kılınır ve yeni sayfa yeniden çekilir (mevcut `onSuccess`
  testi korunur).
- [ ] **Step 2: Koş, kırmızı gör** — `npx vitest run tests/features/messages-api.test.ts tests/routes/teacher-portal.test.tsx`.
- [ ] **Step 3: Uygula** — `useQuery` → `useInfiniteQuery` (`initialPageParam: undefined`, `getNextPageParam`: sayfa
  uzunluğu 100 ise sayfanın ilk mesajının `createdAt`'i); görünüm = sayfalar ters sırayla düzleştirilmiş
  (en eski üstte); "Daha eski mesajları yükle" düğmesi üstte, `hasNextPage` iken; `scrollIntoView` yalnız ilk
  yüklemede ve gönderimden sonra (eski sayfa yüklenince kaydırma konumu korunur). Veli `mesajlar-karti.tsx` aynı
  bileşeni kullandığı için ayrıca dokunulmaz.
- [ ] **Step 4: Koş, yeşil gör** — Step 2 + `npx vitest run tests/routes/parent-portal.test.tsx`; tsc 0.
- [ ] **Step 5: Rapor** — `grep -n "ascending: true" apps/web/src/features/messages/api.ts` → 0 (fetchMessages).

### Task 6: Mutfak çıktısı — yalnız alerji ve diyet, rızasız satır yok, erişim kaydı (E1)

**Files:**
- Create: `supabase/migrations/20261020110000_g114_saglik_cikti_kaydi.sql`, `supabase/tests/database/143_g114_saglik_cikti_kaydi.sql`
- Modify: `supabase/tests/database/139_g105_abonelik_suresi.sql` (istisna listesi "Dışa aktarma ve görüntüleme izi (9)" → (10):
  `'log_health_export'`; başlık yorumu "38 ad" → "39 ad"), `apps/web/src/features/health/api.ts` (`yemekhaneSatiri`,
  `logHealthExport`), `apps/web/src/features/health/components/saglik-istatistik.tsx`, `apps/web/src/features/health/components/saglik-paneli.tsx`
  (yalnız `orgId` prop geçişi — zaten var: `SaglikPaneliProps.orgId`), `apps/web/src/features/health/messages.ts`
  (`yazdirRapor.baslik` → "Yemekhane Alerji ve Diyet Listesi"; `thHastalik`, `thDiger` anahtarları SİLİNİR; yeni
  `istatistik.erisimKaydiHata`)
- Test: 143 (yeni), 139 (ek), `apps/web/tests/excel.test.tsx`, `apps/web/tests/print-alanlari.test.tsx`,
  `apps/web/tests/features/health-api.test.ts` (varsa; yoksa `yemekhaneSatiri` testi `excel.test.tsx`'e)

**Interfaces:**
- Produces (SQL): `public.log_health_export(p_org uuid, p_kaynak text, p_satir int) returns void` — SECURITY DEFINER,
  `set search_path = public`; kapı: `public.role_can(public.current_role(p_org), 'health.manage')` değilse
  `'yetkisiz'`; `p_kaynak not in ('excel','yazdir')` → `'gecersiz_girdi'`; `p_satir < 0` → `'gecersiz_girdi'`;
  `insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff, ip) values (p_org,
  auth.uid(), 'health.exported', 'organization', p_org, jsonb_build_object('kaynak', p_kaynak, 'satir', p_satir),
  v_ip)` — `v_ip` `log_pii_view`'daki `request.headers` / `x-forwarded-for` kalıbı AYNEN. G40 üçlü revoke + `grant
  execute … to authenticated`. Abonelik kapısı YOK → 139 istisna listesi (denetim izi; gerekçe listeye yazılır).
- Produces (TS): `export function yemekhaneSatiri(row: HealthProfileListRow): boolean` = `row.rizaVar && ((row.allergies?.length
  ?? 0) > 0 || Boolean(row.dietNotes?.trim()))`; `export async function logHealthExport(orgId: string, kaynak:
  'excel' | 'yazdir', satir: number): Promise<void>` (hata → `Error(error.message)`).
- Consumes: `SaglikIstatistikProps` yeni `orgId: string` (SaglikPaneli geçirir).

- [ ] **Step 1: Başarısız pgTAP'ı yaz — `143_g114_saglik_cikti_kaydi.sql`** (`plan(8)`): (1) kurucu `('excel', 12)` →
  `audit_log`'a `health.exported` satırı, `diff->>'kaynak' = 'excel'`, `diff->>'satir' = '12'`; (2) öğretmen
  `('yazdir', 3)` yazar; (3) veli → `throws_ok … 'yetkisiz'`; (4) muhasebe → `'yetkisiz'`; (5) `'pdf'` →
  `'gecersiz_girdi'`; (6) `-1` → `'gecersiz_girdi'`; (7) `has_function_privilege('anon', 'public.log_health_export(uuid,text,int)', 'execute')`
  false; (8) `authenticated` true.
- [ ] **Step 2: Koş, kırmızı gör** — `db reset` + `test db` → 143 "function does not exist".
- [ ] **Step 3: Migration'ı yaz** (yukarıdaki sözleşme; geri alma: `drop function if exists public.log_health_export(uuid, text, int);`)
  ve 139 istisna listesini güncelle (yalnız satır ekleme + iki sayı yorumu).
- [ ] **Step 4: Koş, yeşil gör** — `db reset` + `test db`: 143, 139 (I1 ve devamı), 95 yeşil; tüm dosyalar yeşil.
- [ ] **Step 5: Başarısız vitest'leri yaz** — `excel.test.tsx` "Excel İndir": (a) `xlsxIndir`'e giden `kolonlar`
  başlıkları = [thSira?, thAd, thGrup, thSube, thAlerji, thDiyet] — `thHastalik` ve `thDiger` YOK (mevcut
  `EXCEL_KOLONLARI` üyeleri üzerinden); (b) rızası olmayan alerjili satır `satirlar`a GİRMEZ; yalnız kronik
  hastalığı olan satır GİRMEZ; yalnız diyet notu olan satır GİRER; (c) `logHealthExport(orgId, 'excel', n)`
  `xlsxIndir`'dan ÖNCE çağrılır; log reddedilirse `xlsxIndir` ÇAĞRILMAZ ve `HEALTH_METIN.istatistik.erisimKaydiHata`
  toast'u çıkar. `print-alanlari.test.tsx` `SaglikIstatistik`: yazdırma alanında `thHastalik` / `thDiger` başlığı
  yok; `logHealthExport(…, 'yazdir', n)` `window.print`'ten önce; `yemekhaneSatiri` birim testi (4 satır).
- [ ] **Step 6: Koş, kırmızı gör** — `npx vitest run tests/excel.test.tsx tests/print-alanlari.test.tsx`.
- [ ] **Step 7: Uygula** — `yazdirilacakSatirlar = filtreliSatirlar.filter(yemekhaneSatiri)`; `EXCEL_KOLONLARI` ve
  `YemekhaneRaporu` tablosundan hastalık + diğer sütunu kalkar (`satirHastaliklari`, `satirDigerKosulu` silinir;
  kullanılmayan metin anahtarı kalmaz); `excelIndir` ve yazdır tıklaması: `await logHealthExport(...)` → hata
  olursa toast ve dur; başarılıysa mevcut akış. Başlık ve alt bilgi metni (`altBilgiNot` "yemekhane panosuna
  asılması önerilir") kalır — çıktı artık yalnız alerji ve diyet taşıdığı için uygundur.
- [ ] **Step 8: Koş, yeşil gör** — Step 6 + `npx vitest run tests/features/documents/evrak-excel-kolonlari.test.ts`
  (parite, gerileme); tsc 0.
- [ ] **Step 9: Rapor** — `grep -rn "thHastalik\|thDiger\|satirHastaliklari\|satirDigerKosulu" apps/web/src` → 0;
  `test db` özeti.

### Task 7: Profil ve üyelik satırlarının erişimi daraltılır (C30 / KK16)

**Files:**
- Create: `supabase/migrations/20261020120000_g114_profil_uyelik_rls.sql`, `supabase/tests/database/144_g114_profil_uyelik_rls.sql`
- Modify: gerekirse `supabase/tests/database/01_platform.sql` (yalnız veli iddiası varsa; değişiklik gerekçesiyle)
- Test: 144 (yeni) + tam `test db`

**Interfaces:**
- Produces: yeni `profiles_select` ve `org_members_select` tanımları (karar):

```sql
drop policy "profiles_select" on profiles;
create policy "profiles_select" on profiles
  for select using (
    id = auth.uid()
    or exists (                                   -- personel: aynı okulun tüm üyeleri (bugünkü davranış)
      select 1 from organization_members m
      where m.user_id = profiles.id
        and m.organization_id in (select public.current_org_ids())
        and coalesce(public.current_role(m.organization_id), '') <> 'parent')
    or exists (                                   -- veli: okul yönetimi + çocuğunun sınıf öğretmenleri
      select 1 from organization_members m
      where m.organization_id in (select public.current_org_ids())
        and coalesce(public.current_role(m.organization_id), '') = 'parent'
        and ( (m.user_id = profiles.id and m.role in ('owner','admin'))
              or profiles.id in (select ct.user_id from class_teachers ct
                                 join children c on c.class_id = ct.class_id
                                 where c.id in (select public.current_guardian_child_ids())
                                   and c.deleted_at is null
                                   and ct.organization_id = m.organization_id) ))
  );
drop policy "org_members_select" on organization_members;
create policy "org_members_select" on organization_members
  for select using (
    organization_id in (select public.current_org_ids())
    and ( user_id = auth.uid() or coalesce(public.current_role(organization_id), '') <> 'parent' )
  );
```

- Consumes: `current_role` ve `current_guardian_child_ids` SECURITY DEFINER'dır (politika içinden çağrı özyineleme
  yaratmaz — mevcut `announcements_select` emsali). İstemci okumaları (kanıt, tasarım belgesi inşaatçı notu):
  veli yalnız `fetchTeacherProfileNames` (çocuğunun öğretmenleri) ve kendi satırlarını okur; personel okumaları
  (`fetchProfileNames`, `fetchMembers`, `fetchMemberships`, abonelik sayımı) aynen çalışır.

- [ ] **Step 1: Başarısız pgTAP'ı yaz — `144_g114_profil_uyelik_rls.sql`** (`plan(10)`; fikstür: org O; kurucu W,
  yönetici A, öğretmen T1 (K1), öğretmen T2 (K2), muhasebe M, veli P1 (çocuğu K1), veli P2 (çocuğu K2)): (1) P1
  kendi profilini görür; (2) P1 T1'i görür; (3) P1 W ve A'yı görür; (4) P1 T2'yi GÖRMEZ; (5) P1 P2'yi GÖRMEZ; (6)
  P1 M'yi GÖRMEZ; (7) T1 P1'i görür (mesaj gönderen adı); (8) P1 `organization_members`'ta yalnız kendi satırını
  görür (count 1); (9) T1 org üyelerinin tamamını görür (count 7); (10) başka okulun velisi P1'in profilini görmez.
- [ ] **Step 2: Koş, kırmızı gör** — (4), (5), (6), (8) bugün yeşil döner → `isnt`/count iddiaları kırmızı.
- [ ] **Step 3: Migration'ı yaz** (yukarıdaki iki politika; geri alma: `20260727214711_platform.sql`'deki tanımlar AYNEN).
- [ ] **Step 4: Koş, yeşil gör** — `db reset` + `test db`: 144 yeşil; `01_platform`, `74_g26_erisim_logu`, `111`,
  `133`, `139` yeşil (bir iddia kırılırsa önce iddianın veli varsayımı okunur; personel iddiası kırılıyorsa politika
  düzeltilir, iddia DEĞİL).
- [ ] **Step 5: Rapor** — `test db` özeti; `grep -c "class_teachers" <migration>` → 1 (kör-tarama kanıtı).

### Task 8: Çok kampüslü okulda kampüs alanı zorunlu (C15 / KK17)

**Files:**
- Create: `supabase/migrations/20261020130000_g114_import_staff_kampus.sql`
- Modify: `supabase/tests/database/124_g85_import_staff.sql` (`plan(16)` → `plan(18)`), `packages/shared/src/staff-members.ts`
  (`personelSchema.locationId: z.string().uuid().optional()`), `apps/web/src/features/staff-members/api.ts`
  (`saveStaffMember` `locationId` geçirir; `importStaff(orgId, { dryRun, rows, locationId? })` → `p.location_id`),
  `apps/web/src/features/staff-members/components/personel-form.tsx`, `apps/web/src/features/staff-members/import/use-ice-aktar.ts`
  ve `apps/web/src/routes/staff/import.tsx` (kampüs seçici), `apps/web/src/features/staff-members/messages.ts`,
  `apps/web/src/features/lottery/api.ts` (`ApplicationInputV2.locationId?`, `saveApplication` → `location_id`;
  `SaveLotteryV2Input.locationId?`, `saveLottery` → `location_id`), `apps/web/src/features/lottery/components/basvuru-sihirbazi.tsx`
  (+ `sihirbaz-adimlari.tsx` özet adımında alan), `apps/web/src/features/lottery/components/lottery-form-dialog.tsx`,
  `apps/web/src/features/lottery/components/on-kayit-kuyrugu.tsx`, `apps/web/src/features/lottery/messages.ts`
- Test: 124 (ek), `apps/web/tests/routes/staff.test.tsx`, `apps/web/tests/routes/staff-import.test.tsx`,
  `apps/web/tests/features/lottery-api.test.ts`, `apps/web/tests/routes/lottery-application-sihirbaz.test.tsx`,
  `apps/web/tests/features/lottery-form-dialog.test.tsx`, `apps/web/tests/features/lottery/on-kayit-kuyrugu.test.tsx`

**Interfaces:**
- Kural (tek yardımcı, `features/locations/filter.ts`'e eklenir): `export function kampusSecimiZorunlu(locations:
  LocationRow[]): boolean` = aktif (`isActive`) kampüs sayısı ≥ 2. Varsayılan değer: `useLocations().activeLocationId
  !== 'all'` ise o kampüs, değilse boş (kullanıcı seçer). Tek kampüslü okulda alan ÇİZİLMEZ ve yük `location_id`
  göndermez (trigger doldurur).
- Zorunluluk doğrulaması form düzeyinde: gönderimde `kampusSecimiZorunlu && !locationId` →
  `form.setError('locationId', { message: <METIN>.alanlar.locationId.gerekli })` ve dur (zod şeması sayıyı bilemez).
- SQL: `import_staff(p jsonb)` — `v_location_id_text := nullif(trim(coalesce(p->>'location_id','')), '')`; doluysa
  `current_location_ids(v_org)` içinde değilse `'yetkisiz'`; her satır için `save_staff_member` çağrısındaki
  `jsonb_build_object(...)`'e `'locationId', v_location_id_text` eklenir; dry-run yolunda da aynı doğrulama.
  `create or replace` ile yeniden kurulur; ACL `create or replace` ile korunur (G40 emsali `role_can`), yine de
  üçlü revoke + grant yazılır.
- Sunucu tarafı kabul (DEĞİŞMEZ): `save_staff_member` `p_profile->>'locationId'`, `save_application` ve
  `save_lottery` `p->>'location_id'`, `promote_prereg_submission` `p_location_id` — hepsi
  `current_location_ids` kapısıyla.

- [ ] **Step 1: Başarısız pgTAP ekini yaz — 124** (+2; fikstüre ikinci aktif kampüs eklenir): (17) `p.location_id`
  verilince yazılan her `staff_members` satırının `location_id` damgası o kampüstür; (18) çağıranın
  `current_location_ids` kümesinde olmayan bir kampüs → `throws_ok … 'yetkisiz'`. "Kampüs verilmeden çok kampüslü
  org" durumu sunucuda NOT NULL ihlalidir ve istemci kuralıyla önlenir (bu yüzden pgTAP'ta ölçülmez; T8 vitest'i
  zorunluluğu pinler).
- [ ] **Step 2: Koş, kırmızı gör** — `db reset` + `test db` → 124 (17) kırmızı (damga tek kampüs varsayımıyla null/
  ihlal).
- [ ] **Step 3: Migration'ı yaz**; koş, 124 yeşil.
- [ ] **Step 4: Başarısız vitest'leri yaz** — `staff.test.tsx`: iki aktif kampüs mock'uyla personel formunda "Kampüs"
  alanı görünür, boş gönderim `alanlar.locationId.gerekli` mesajı verir, seçilince `save_staff_member` `p_profile.locationId`
  doludur; tek kampüste alan YOK. `staff-import.test.tsx`: iki kampüste seçici görünür ve `importStaff` yükü
  `locationId` taşır. `lottery-form-dialog.test.tsx`: aynı kural, `saveLottery` yükü `location_id`.
  `lottery-application-sihirbaz.test.tsx`: özet adımında kampüs alanı; `saveApplication` yükü `location_id`.
  `on-kayit-kuyrugu.test.tsx`: iki kampüste kampüs seçilmeden "Kabul et" devre dışı (`disabled`) + yardım metni.
  `lottery-api.test.ts`: `saveApplication` / `saveLottery` `location_id` iletimi.
- [ ] **Step 5: Koş, kırmızı gör; uygula; koş, yeşil gör** — `npx vitest run tests/routes/staff.test.tsx
  tests/routes/staff-import.test.tsx tests/features/lottery-api.test.ts tests/routes/lottery-application-sihirbaz.test.tsx
  tests/features/lottery-form-dialog.test.tsx tests/features/lottery/on-kayit-kuyrugu.test.tsx`; tsc 0.
- [ ] **Step 6: Rapor** — beş yüzeyin dosya listesi, `grep -c "kampusSecimiZorunlu" apps/web/src` ≥ 5, `test db` özeti.

### Task 9: Belge — teknik-mimari (Koşu D, Sonnet-A ikinci kart)

**Files:**
- Modify: `teknik-mimari.md` — §4 (RLS politika listesi: `announcements_select` veli dalı, `profiles_select`,
  `org_members_select` yeni tanımları ve gerekçeleri; `log_health_export` RPC satırı), §10 (mesaj akışı: yeniden
  eskiye 100'lük sayfa + imleç; veli duyuru listesi 20'lik sayfa + okundu-açılınca), §11.1 (G105 istisna listesi 39 ad),
  §19 Karar Kaydı (`K-G114-1` … `K-G114-6`: altı kusurun kararı, tarih 2026-10-19/20, kaynak tasarım belgesi §2.3.5)

- [ ] **Step 1:** İlgili bölümleri bul (`grep -n "announcements_select\|profiles_select\|org_members_select\|get_org_health_roster\|mark_announcements_read" teknik-mimari.md`) ve satır numarası YAZMADAN simge adıyla güncelle.
- [ ] **Step 2:** `npx vitest run tests/satir-atif-bekcisi.test.ts` yeşil (belge modu 0).
- [ ] **Step 3: Rapor** — değişen başlıklar.

---

## Fable kapanışı (plan dışı adımlar, sırayla)

1. Tam `vitest run` (taban 516 dosya / 9 614 test — yeni sayı raporlanır), `npm run build`, `npm run lint`,
   `npm run check:bundle` (≤ 260 KB; `z.config(tr())` etkisi ölçülür), `db reset` → `test db` (146 dosya) → e2e tam
   kapı (ilgili spec'ler: `veli-portal.spec`, `iletisim.spec`, `saglik-kayit.spec`, `muhasebe.spec`,
   `personel-ice-aktar.spec`, `kura-kabul.spec`, `duyuru-analitik.spec`).
2. `docs/audit/114-acil-kusurlar.md` kapanış raporu; hafıza.
3. 🔒 Kullanıcı adımları: yayın kararı (push + dev→main PR; migration'lar yalnız Actions ile); yayından SONRA canlıda
   şüpheli kayıt taraması — salt-okunur SQL (`payments.amount < 50`, `fee_plans.amount < 100`, `expenses.amount < 10`
   son 90 gün) ÖNCE kullanıcıya gösterilir, onayla çalıştırılır, bulgular listelenir; düzeltme ayrı karar.

---

## Koşu kayıtları

### Koşu A — `wf_a00505a8-4bf` (2026-10-19) — KABUL, tur 0, devir 0
- Bölme: Sonnet-A T1 (sayi.ts + 10 şema + main.tsx + tests/shared), Sonnet-B T2 (invoice-items-dialog + messages + test). Bölme notları: `esikGunSayisi` için `as unknown as z.ZodType<number, number>` daraltması (kural-listesi.tsx cast'sız `useForm` TS2322 — ölçüldü); '5.0000' tablo kuralı bağlayıcı (kural 7 + katı biçim kural 9); `trSayi(` tabanı 2 (lottery-ceremony yerel biçimleyici).
- Denetim (Opus): 41 komut; kırmızı-önce ve mutasyon kanıtları bağımsız üretildi; z.coerce 18 → 1; tests/shared 62 dosya / 1 362 test; `vitest related` 139 dosya / 3 492 test; 12 bulgu (0 kritik/yüksek; 1 orta Fable, 2 orta Sonnet-genel, 9 düşük).
- Fable kapısı: `tsc` 0; `vitest run tests/shared tests/features/fees-invoice-items-dialog.test.tsx tests/routes/fees-index.test.tsx` 64 dosya / 1 416 test; satır sonları dosya dosya korundu (10 w/crlf, 8 w/lf); `check:bundle` kapanışta.
- Açık kalemler → Koşu A-2: (F1, orta) en-US binlik deseni Türkçe ondalık virgülle çakışıyor ('0,500' → 500, '1,250' → 1250 sessiz ×1000) → KARAR (Fable): Türkçe yazım esas — virgül HER ZAMAN ondalık, nokta yalnız `^-?\d{1,3}(\.\d{3})+(,\d+)?$` deseninde binlik; en-US deseni KALKAR ('1,250.50' reddedilir); (F2) tam sayı alanları için `TAM_SAYI_HATA = 'Geçerli bir tam sayı girin (örn. 1.250)'`; (S1) `dekont-yukle.tsx` `Number(beyanRaw)`; (S2) `plan-duzenle-dialog.tsx` fiyat `Number()`; (F3) `lottery-form-dialog.tsx` yerel `itiraz_suresi_gun` z.coerce; (F4) invoice-items ön-dolgu `String(kalem.tutar)` → Türkçe biçim; (S3) `%p` test başlıkları → `%o`; (F5) bayat `z.coerce` yorumları (13 form + child-form + e2e gelir-gider yorumu).

### Koşu A-2 — `wf_2ead52e8-aa9` (2026-10-19) — KABUL, tur 0, devir 0
- Bölme: F5 yorum düzeltmeleri Sonnet-B'den Sonnet-A'ya alındı (yük dengesi + davranışı yazan taraf yorumu yazar); sayı düzeltmesi: `z.coerce` 12 değil 14 satır (13 yorum + 1 kod), `classes.test.ts` yok → TAM_SAYI_HATA pini `attendance-alerts.test.ts` + `lottery.test.ts`.
- Sonuç: F1 Türkçe yazım esas (`US_BINLIK` kalktı; `TR_BINLIK` ilk grup `[1-9]`; '0,500' → 0,5, '1,250' → 1,25, '1,250.50' reddedilir); F2 `TAM_SAYI_HATA` 8 tam sayı alanında; S1 dekont beyanı `trSayiAyristir` + `dekont.beyanHata`; S2 paket fiyatları metin + `trSayiAyristir`; F3 kura itiraz süresi `trSayi`; F4 kalem ön-dolgu `toLocaleString('tr-TR')`; S3 `%p` → `%o`; F5 13 bayat yorum yeniden yazıldı. 32 dosya.
- Denetim (Opus): 24 komut; tam vitest 517 dosya / 9 680 test yeşil; tsc 0; ESLint 32 dosya temiz; 2 düşük Fable bulgusu (süreç): Sonnet-A kırmızı-önce kanıtında süzgeçli komut ↔ özet tutarsız; Sonnet-A beş şema dosyasını tam Read yapmadan grep eşleşmesiyle düzenledi (sonuç temiz) → sonraki kartlara "Edit öncesi dosyanın TAMAMI Read" satırı eklenir.
- Fable kapısı: `tsc` 0; hedefli vitest 71 dosya / 1 718 test; satır sonları korundu (18 w/crlf, 14 w/lf).
- Kapsam dışı (G115 / dalga 3 notu): `fee-plan-dialog`, `payment-sheet`, `gelir-formu`, `gider-formu` içindeki bayat 'coerce' yorumları; 'coerce' geçen 4 it-başlığı; plan diyaloğu ön-dolgusu `String()`; plan diyaloğu `type="number"` tam sayı alanları; `lottery-meta-dialog` `Number(itirazSuresiGun)`, `toplu-dialoglar` `Number(gun)` (gün sayısı; '5.000' riski düşük); dekont beyanında negatif denetimi yok (eskisiyle aynı).

### Koşu B — `wf_7e9d71a2-c78` (2026-10-19) — YÜKSELTİLDİ (tur 0; tek ret nedeni Fable bulgusu) → içerik kabul, commit
- Bölme notları: EKSİK BEKÇİ (1) CLAUDE.md migration damga satırı (Fable güncelledi: 20261020100000); (2) e2e `duyuru-analitik.spec.ts` veli adımı toplu `useEffect` okundu yazımına dayanıyor → T4 sonrası "Devamını oku" gerekir (plan kusuru, Koşu B-2); sayı düzeltmesi: `test db` tabanı 146 dosya + `supabase/tests/veli_portali.sql` → 147 / 7 172; kırmızı-önce kümesi 7 iddia ((6) deleted_at bugünkü politikada süzülmüyordu); (8) `where deleted_at is null` ile.
- Denetim (Opus, 27 komut): A migration gövdesi plandaki SQL ile boşluk duyarlı diff'te aynı; geri alma = G20 tanımı; `db reset` + `test db` Files=147 Tests=7172 PASS; kırmızı-önce eski politika geri kurularak 7 kırmızı üretildi. B: tsc 0; 6 dosya / 368 test; HEAD üstünde 15 kırmızı; ESLint 0. 5 Fable bulgusu: (yüksek) e2e spec kırılacak — plan kusuru; (orta) CLAUDE.md damgası; (orta) `mark_announcements_read` kampüs koşulu taşımıyor (veli göremediği başka kampüs duyurusunu doğrudan API ile okundu işaretleyebilir; içerik sızmaz, sayaç şişer) + RPC `status='active'` / politika durum süzmüyor ayrışması; (düşük) `bugun.tsx` yorumu "limit 5" bayat; (düşük) `grep -c` ölçütü anahtar değil satır sayar (ders: `grep -o … | sort -u`).
- Fable kapısı: `tsc` 0; hedefli vitest 8 dosya / 487 test (bekçiler dahil); `db reset` + `test db` 147 / 7 172 PASS; satır sonları korundu (6 w/crlf, 2 w/lf; yeni SQL LF); CLAUDE.md damga satırı 20261020100000.
- **Kullanıcı kararı (2026-10-19, AskUserQuestion): "Evet, ikisini de kapat"** → Koşu B-2: e2e veli adımı "Devamını oku" tıklar; `mark_announcements_read` yalnız velinin görebildiği duyuruyu işaretler (kampüs koşulu politikayla aynı; `status='active'` süzgeci G87 kararıyla KALIR — on_leave çocuğun velisi görür ama RPC işaretlemez, sayaç küçük eksik; G115 notu), pgTAP 142 +2; `bugun.tsx` yorumu. G87 analitik paydası kampüse göre süzülmüyor → G115 notu.

### Koşu B-2 — `wf_9053d4d3-99c` (2026-10-19) — KABUL, tur 0, devir 0
- Kapsam (kullanıcı onayı "Evet, ikisini de kapat"): `20261020103000_g114_okundu_kampus.sql` (`mark_announcements_read` + 4 satırlık kampüs koşulu — politikanın aynası; G87 gövdesi aynen, `status='active'` kaldı; G40 üçlüsü; geri alma G87 tanımı), pgTAP 142 `plan(14)` ((13) P1 A_L2 → 0, (14) P2 A_L2 → 1; kırmızı-önce yalnız (13)), e2e `duyuru-analitik.spec.ts` veli adımı "Devamını oku" (`listitem` süzgeci + `getByRole`, `waitForResponse` ile RPC beklenir), `bugun.tsx` yorumu (yalnız 1 satır).
- Denetim (Opus): diff 4 ekleme / 0 silme; geri alma bloğu G87 ile boş diff; test db 147 / 7 174 PASS; tsc 0; 6 dosya / 337 test + 9 bekçi / 243; eslint 0; 2 bulgu (orta Fable: CLAUDE.md damgası → 20261020103000, Fable güncelledi; düşük: Sonnet-A kanıt komutu çalıştırılabilir değildi — biçim).
- Fable kapısı: tsc 0; vitest 4 / 342; `db reset` → `test db` Files=147 Tests=7174 PASS → `npx playwright test e2e/duyuru-analitik.spec.ts` 1 passed (15,3 s; dist = Koşu B derlemesi, B-2'nin tek kod değişikliği yorum); `check:bundle` 250,65 KB / 260 (taban 249,48; zod tr yerel ayarı ≈ +1,2 KB).
- G115 notları: on_leave çocuğun velisi duyuruyu görür ama RPC işaretlemez (küçük eksik sayım); G87 analitik paydası kampüse göre süzülmüyor.

### Koşu C — `wf_ee7f6472-7c5` (2026-10-19) — KABUL, tur 1, devir 4
- Tur 0 denetimi RET (4 yüksek, hepsi kart dışı dosya): `tests/features/messages.test.ts` ("asc" iddiası) → **devir Sonnet-A**; `packages/shared/src/audit-actions.ts` (`health.exported` katalogda yok; `audit-actions.test` migration'ları tarıyor) → **devir Sonnet-B**; `apps/web/src/features/audit/etiketler.ts` (etiket "Sağlık listesi çıktısı alındı") → **devir Sonnet-B**; `teknik-mimari.md` §7.2c katalog satırı (parite bekçisi) → **devir Sonnet-B**. Kart yazım dersi: yeni `audit_log` eylemi = üç bekçi dosyası (katalog, etiket, §7.2c) KAPSAMA yazılır. (Not: "observer-sessions-07" adlı başka bir Claude oturumu aynı boşluğu koşu sırasında mesajla bildirdi; depoya dokunmadı.)
- Tur 1: dört devir + A'nın bayat yorumu giderildi; denetçi tam vitest 518 dosya / 9 718 test, `db reset` + `test db` Files=148 Tests=7182 PASS, tsc 0, eslint 0 ile kabul etti.
- Sonuç: T5 `fetchMessages(orgId, threadId, before?)` en yeni 100 + imleç, dönüş artan; `SohbetAkisi` `useInfiniteQuery` + "Daha eski mesajları yükle" (`akis.dahaEskiYukle`), kaydırma yalnız son mesaj değişince; `tests/features/messages-api.test.ts` yeni. T6 `log_health_export(uuid,text,int)` (migration 20261020110000; `health.manage` kapısı; `audit_log` `health.exported`; G40 üçlüsü; 139 istisna listesi 39 ad), pgTAP 143 (8), mutfak çıktısı 5 sütun + `yemekhaneSatiri` (rıza + alerji/diyet), Excel ve yazdırma öncesi erişim kaydı (hata → çıktı yok), başlık "Yemekhane Alerji ve Diyet Listesi".
- Fable bulguları: (orta) CLAUDE.md damgası → 20261020110000 (Fable güncelledi); (düşük) `supabase/functions/platform-admin/export-xlsx.ts` etiket kopyası 13 anahtar eksik (12'si önceden; bekçi yok) → G115; (düşük) `health/messages.ts` dondurulmuş metinler (`istatistik.belgeAdi` "Yemekhane ve Revir Listesi", `yazdirRapor.toplamEtiketi`) ve `saglik-istatistik.tsx` başlık yorumu, Yardım Merkezi `yonetici-saglik` "Mutfak ve revir" cümlesi → Koşu D T10; (düşük) `role="log"` içindeki "Daha eski" düğmesi ve eklenen eski sayfa ekran okuyucuda duyurulabilir → dalga 4 notu; (düşük) tek çocuk "Sağlık Kartı" yazdırması erişim kaydı yazmıyor → Koşu D T10 (`logHealthExport(orgId,'yazdir',1)`); (düşük) kanıt biçimi.
- Fable kapısı: tsc 0; hedefli vitest 15 dosya / 522 test (bekçiler dahil); `db reset` + `test db` 148 / 7 182 PASS; satır sonları korundu (13 w/crlf, 5 w/lf; yeni dosyalar LF).

### Koşu D — `wf_2e2b1810-915` (2026-10-19) — YÜKSELTİLDİ (tur 1; tek ret nedeni Fable bulgusu: T7 plan kusuru) → T8 commit, T7 Koşu D-2
- Bölme notu (ÖLÇÜLDÜ, bölme sırasında): bağlayıcı `profiles_select` SQL'inin veli dalı ÖLÜ — politika ifadesindeki `organization_members` alt sorgusu o tablonun kendi RLS'ine tabi; yeni `org_members_select` veliye yalnız kendi satırını açtığından `m` daima velinin satırı, `(m.user_id = profiles.id and m.role in ('owner','admin'))` hiç eşleşmez → 144 (3) "veli okul yönetimini görür" 0/2. Adaylar: F1 yeni DEFINER yardımcı (`current_org_yonetim_ids(p_org)` aktif owner/admin user_id'leri; politika çağırır) → 10/10 yeşil, (8) korunur, 86 sayacı 22'ye döner; F2 veli yönetimin üyelik satırlarını görür ((8) bozulur); F3 (3) kaldırılır (veli yönetimin adını çözemez; galeri "Paylaşan"). Kabul ölçütü değiştiği için kullanıcı kararı.
- Tur 0 devirleri: `86_g34_roller.sql` (literal rol sayacı 22 → 23) → Sonnet-A; `tests/features/hukuki-metin.test.tsx` (use-locations mock) → Sonnet-B. Her ikisi tur 1'de giderildi.
- Denetim (Opus, tur 1): tsc 0; eslint 0 (23 dosya); hedefli 8 / 361 + gerileme 11 / 266; tam vitest 519 / 9 790; `test db` Files=149 Tests=7194 — tek kırmızı 144 (3). 130000 ileri gövde = G85 + G105 dönem koşulları + yalnız kampüs eklemeleri. Fable bulguları: (orta) CLAUDE.md damgası → 20261020130000 (Fable güncelledi); (düşük) 130000'e G85'ten devralınan iki eski satır atfı (`20260730150000:` + `54-62`, `g34_kopru_accounting.sql:39`) — gövde birebir taşındığı için; G107 migration istisnası kapsamı (tam ad + aralık) → kayıt; (düşük) teknik-mimari §7.2r "86 sayacı 22'de donmuş kalır" cümlesi — F1 seçilirse 22'ye döner, T9 belge işinde güncellenir.
- **T8 KABUL ve commit (bu kayıt):** `kampusSecimiZorunlu` (6 dosya / 12 geçiş), `personelSchema.locationId`, personel formu + içe aktarma sihirbazı (`ice-aktar-sihirbazi.tsx`, `tipler.ts`) + başvuru sihirbazı özet adımı + kura formu + ön kayıt kabulü kampüs alanı; `import_staff` kampüs (migration 20261020130000, pgTAP 124 plan(18)); yeni test `tests/features/staff-members/api.test.ts`, `locations-filter.test.ts`. Fable kapısı (T7 dosyaları stash'te): tsc 0; vitest 11 / 495; `db reset` + `test db` Files=148 Tests=7184 PASS; satır sonları korundu (13 w/crlf, 11 w/lf).
- T7 (120000 migration + 144 + 86 sayacı) `git stash` "G114 T7 taslak"ta; Koşu D-2 kullanıcı kararıyla.

### Koşu D-2 — `wf_d6b70b36-213` (2026-10-19) — KABUL, tur 0, devir 0 (kullanıcı kararı: "Yardımcı işlevle kapat")
- Tek kart (Sonnet-A): `20261020120000_g114_profil_uyelik_rls.sql` yerinde düzenlendi — `current_org_yonetim_ids(p_org uuid) returns setof uuid` (SECURITY DEFINER, stable, `search_path=public`; çağıranın `current_org_ids()` kümesindeki okul için etkin owner/admin kullanıcı kimlikleri, aksi hâlde boş küme; G40 üçlüsü + `authenticated` EXECUTE; geri alma bloğunda `drop function if exists`, politikalar eski tanıma döndükten SONRA); `profiles_select` veli dalı `profiles.id in (select public.current_org_yonetim_ids(m.organization_id))`; `org_members_select` değişmedi; `m.role in` yalnız yardımcı gövdesinde → 86 sayacı 22 (dosya HEAD ile birebir). pgTAP 144 `plan(13)`: (11) anon EXECUTE yok, (12) authenticated var, (13) yabancı okul velisi için boş küme (`to_regprocedure` ile işlev yokken FAIL / ERROR raporlanır, (13) son iddia).
- Kırmızı-önce (yardımcı yokken, 86 HEAD'de): 144 `# Failed test 3` (have 0 / want 2), 11 ve 12 (have NULL), (13) `ERROR: function … does not exist` + "Bad plan 13/12"; 86 `# Failed test 12` (have 23 / want 22); başka dosyada kırmızı yok. Yeşil: Files=149 Tests=7197 PASS (Sonnet iki kez, denetçi bağımsız, Fable).
- Denetim (Opus, tur 0): tsc 0; bekçi vitest 3 / 121 + SQL tarayan 10 / 201; katalog `prosecdef=t, provolatile=s, search_path=public, ACL postgres/service_role/authenticated=X`; kırmızı-önce geri alınan işlemde bağımsız yeniden üretildi; geri alma SQL'i hatasız. Fable bulguları: (orta) teknik-mimari §4.6 "Policy'den çağrılan fonksiyon" paragrafının 11 işlevlik listesi `current_org_yonetim_ids`i saymıyor, plan Task 9'un grep'i bu paragrafı bulmuyor → Koşu E-1 kartına §4.6 eki; 95 #25 GRUP 8 listesi 11 → 12 (Fable kararı: bekçi etiketi "policy fonksiyonları" der, belge ile parite — Koşu E-1); (düşük) damga sırası 120000 < 130000 — 130000 hiçbir uzak dalda değil (`git branch -r --contains 06b5b764` boş), bu commit herhangi bir `dev` push'undan ÖNCE atılır, istisna commit mesajında; (düşük) `satir-atif-bekcisi` `supabase/` altındaki SQL'i TARAMAZ (yalnız çözüm indeksi) — SQL kartında satır atfı doğrudan grep ile ölçülür, bekçi kapsamı ayrı karar (G115 notu); (düşük) pg_prove ayrıntısız modda `not ok` basmaz, kırmızı-önce ölçütü `# Failed test N` kalıbıyla yazılır.
- Fable kapısı: tsc 0; bekçi vitest 3 / 121 (`migration-not-in-guard`, `pgtap-fikstur-eposta-bekcisi`, `satir-atif-bekcisi`); `db reset` + `test db` Files=149 Tests=7197 PASS; satır sonları CRLF korundu (migration 102/102, 144 197/197; 86 392/392 = HEAD).

### Koşu E-1 — `wf_99471cd3-145` (2026-10-19) — KABUL, tur 0, devir 0 (T9 belge + 95 #25 paritesi)
- Tek kart (Sonnet-A): `teknik-mimari.md` 24 eklenen / 10 silinen — §4.3 G114 paragrafı (üç politika + `current_org_yonetim_ids` gerekçesi), §4.6 politika işlevi listesi 11 → 12 (üç cümle + G105 notu), G87 paragrafı (`mark_announcements_read` kampüs koşulu; "liste dolunca TEK çağrıyla işaretler" → "Devamını oku" ile duyuru başına), §10.2 iki madde (mesaj akışı, veli duyuru listesi), §10.4 sayı alanları paragrafı, G105 sayıları 38 → 39 ad / 31 → 32 işlev, §7.2c T6 cümlesi, `/health` ekran tanımı (§9.7 — plan "§11.2" demişti, ifade §9.7'deydi), §4.5 T8 paragrafı, §7.4 tablosuna 4 satır, §19'a G114 satırı (K-G114-1…6). `95_g40_grant_paritesi.sql` #25 listesi `'current_org_yonetim_ids(uuid)'`, beklenen 12, başlık güncel; `plan(32)` aynı.
- Bölme Opus'unun olgu düzeltmesi (plan metnim YANLIŞTI): "karışık biçim ve noktalı ondalık reddedilir" — `packages/shared/src/sayi.ts` kural 8 ve `tests/shared/sayi.test.ts` (`'1250.50' → 1250,5`, `'0.500' → 0,5`) binlik deseni dışındaki noktalı yazımı ONDALIK okur; belgeye doğru kural yazıldı (karışık biçim `1,250.50`, birden çok virgül, noktadan sonra 4+ hane reddedilir).
- Denetim (Opus, tur 0): tüm kanıtlar bağımsız yeniden üretildi (`test db` 149 / 7 197 PASS; bekçi vitest 2 / 118; tsc 0; `satir-atif-tara --belgeler` işaretsiz 0, kök toplam 95 = taban; `tablo-tara` 33 tablo / 675 satır, kaçışsız çizgi 0; A9 hücresindeki `\|` tek ters bölü); belgeye giren her olgu koda/DB'ye karşı doğrulandı. Kabul kararıyla kapanan üç Sonnet bulgusu (kabulde tur açılmaz) → **Koşu E-2 belge kartına taşındı:** (orta) §11.2 "16-17 · Duyurular" maddesindeki "Rol filtresi İSTEMCİDE … RLS kaba filtre" cümlesi G114 B'den sonra bayat → tarihli REVİZYON notu; (düşük) 95 #25 başlığındaki "209 policy" G40 tarihli sayı (bugün 257: public 242 + storage 15) → tarihli işaret; (düşük) §7.2m "IP dar dolumu" paragrafı "`request_ip()` YALNIZ üç RPC'de" bayat (bugün 7 public işlev: `admin_resend_invitation`, `admin_start_support_session`, `get_child_health_summary`, `log_data_export`, `log_health_export`, `log_pii_view`, `submit_prereg`) + "Okuma izi dörtlüsü" satırı `health.exported`'ı anmıyor → tarihli REVİZYON notu. Fable bulgusu yok.
- Fable kapısı: bekçi vitest 2 / 118; `db reset` + `test db` Files=149 Tests=7197 PASS (95 ok); diff skim (24 satır); LF korundu.

### Koşu E-2 — `wf_b8753e3e-b90` (2026-10-19) — YÜKSELTİLDİ (tur 0; tek ret nedeni Fable bulgusu: plan/ölçüt çelişkisi) → Koşu E-3
- Kullanıcı kararı (AskUserQuestion, birebir): **"Hepsini Koşu E-2 olarak çalıştır (Önerilen)"** — T10: sağlık metinleri + Yardım Merkezi cümlesi + tek çocuk Sağlık Kartı yazdırmasında erişim kaydı. Belge kartı: T10 cümlesi + E-1 denetçisinin üç bulgusu + 95 #25 başlığı.
- İki kart: Sonnet-A kod (`health/messages.ts`, `saglik-istatistik.tsx` yorumu, `saglik-tablosu.tsx` — `kartYazdir`: `await logHealthExport(orgId, 'yazdir', 1)` SONRA `setPrintChildId`, hata → `istatistik.erisimKaydiHata` toast'ı ve yazdırma yok, `yazdirMesgul` ile düğme `loading`; `konular-yonetici.ts` `yonetici-saglik` adımı "Mutfak için Listeyi Yazdır ya da Excel İndir düğmesini kullanın; çıktı yalnız alerji ve diyet bilgisini içerir ve her çıktı erişim kaydına yazılır."; `tests/routes/health.test.tsx` iki `waitFor` + `toHaveBeenCalledWith('org-1','yazdir',1)` + ret senaryosu it'i, kırmızı-önce 2 kırmızı → 14/14) ‖ Sonnet-B belge (§7.2c T6 satırına tek kart cümlesi; §19 "T10 KAPANDI"; §11.2 Duyurular maddesine REVİZYON 2026-10-19 notu; §7.2m `request_ip()` 7 çağıran — psql ölçümü denetçiyle aynı; 95 #25 başlığı "G40 olcumunde 209 policy").
- Denetim (Opus, tur 0): RET — tek yüksek bulgu, gideren Fable: plana yazdığım `istatistik.belgeAdi = 'Yemekhane Alerji ve Diyet Listesi'` 33 karakter; `excelIndir` bu adı Excel sayfa adı (`sayfaAdi`) yapıyor, `tests/excel.test.tsx` M3 `≤ 31` (Excel sınırı) KIRMIZI ("expected 33 to be less than or equal to 31"); 11 hedef 1 failed / 343 passed; exceljs 4.4.0 canlıda adı uyarıyla kırpardı. Seçenekler: kısa ad (görünen metin) · ayrı Excel anahtarı + kod (yasak) · testi gevşetmek (yanlış). Öteki her ölçüt yeşil (tsc 0, eslint 0, deno 0, test db 149 / 7 197 PASS, bekçiler 2 / 118, satır atfı üç modda 0, tablo-tara 0, satır sonları korundu). İki düşük Sonnet bulgusu: `health.test.tsx` filtre testindeki bayat kapsam yorumu ("Yemekhane&Revir … HER ZAMAN mount edilir"); §9.7 `/health` tanımında tek kart erişim kaydı anılmıyor. Devir 0.
- **Fable kararı:** `belgeAdi` = **"Alerji ve Diyet Listesi"** (23 karakter; Excel sayfa adı + PDF/yazdırma belge adı; kart başlığı "YEMEKHANE ÇIKTISI" ve basılı rapor başlığı `yazdirRapor.baslik` "Yemekhane Alerji ve Diyet Listesi" bağlamı verir) — kullanıcı T10 kapsamını onayladı, adın kendisi Fable kararı, raporlanır. Ders (kart yazımı): görünen metin bir KISIT taşıyan yere (Excel sayfa adı ≤ 31, dosya adı, `maxLength`) akıyorsa kısıt ölçütle birlikte yazılır — `grep -rn "istatistik.belgeAdi"` tüketicileri plan yazılırken ölçülür.

### Koşu E-3 — `wf_8883c5a7-bcc` (2026-10-19) — KABUL, tur 0, devir 0 (E-2 düzeltmesi; E-2 ağacı üstünde)
- Sonnet-A: `messages.ts` `belgeAdi: 'Alerji ve Diyet Listesi'` + E-3 yorumu (Excel sınırı) + excelRapor yorumu; `health.test.tsx` filtre testi kapsam yorumu güncel (rapor yalnız "Listeyi Yazdır" sonrası mount; kapsama sağlamlık için). Kırmızı-önce: excel.test 1 failed / 38 ("expected 33 to be less than or equal to 31") → 39 / 39. Sonnet-B: §9.7 `Sağlık Kartı yazdır — erişim kaydıyla, G114 T10`; §19 satırında "Alerji ve Diyet Listesi" + Excel sınırı notu.
- Denetim (Opus, tur 0): E-3 farkları scratchpad'deki E-2 kopyalarına göre ölçüldü (messages.ts iki hunk birebir; health.test yalnız 5 yorum satırı; teknik-mimari tam 2 satır, `|` sayısı aynı); kırmızı-önce bağımsız yeniden üretildi (scratchpad Vite yapılandırmasıyla, depo dosyasına dokunmadan); tsc 0, eslint 0 (4 dosya), 11 hedef 344, bekçiler 2 / 118, HEALTH_METIN'e değen 10 dosya / 391, deno 0, satır atfı üç modda 0, tablo-tara 0; öteki dört E-2 dosyasına dokunulmadığı numstat + mtime ile doğrulandı. Fable bulgusu (düşük): Sonnet-B'nin bir kanıtının komut alanında koşulan komut yerine yer tutucu açıklama (betik kuralı "komut BİREBİR"); denetçi iddiayı kendi node karşılaştırmasıyla doğruladı → betik kontrolü (yer tutucu komut reddi) ayrı karar, G115 notu.
- Fable kapısı (E-2 + E-3 ağacı): tsc 0; eslint 0 (4 dosya); hedefli vitest 12 dosya / 346 test (11 hedef + katalog parite bekçisi); deno check help-center 0; `db reset` + `test db` Files=149 Tests=7197 PASS; diff skim (saglik-tablosu 31/4, konular-yonetici 1/1, teknik-mimari 9/4, 95 1/1); satır sonları korundu (CRLF: messages 266/266, saglik-tablosu 673/673, health.test 384/384; LF: saglik-istatistik, konular-yonetici, teknik-mimari, 95 CR 0). Commit `50ba8acb` (E-2 + E-3 birlikte).

### Kapanış — 2026-10-19 (Fable, `50ba8acb` ağacı) — G114 KAPANDI (yerel `dev`, push yok)
- Kapılar: `tsc --noEmit` 0 · `npm run lint` 0 · `npm run build` yeşil (4,41 s) · `npm run check:bundle` **250,64 KB** ≤ 260 KB (bayraksız ve `VITE_GOOGLE_GIRIS=1` bayraklı build aynı) · tam `vitest run` **519 dosya / 9 791 test** (141 s) · `db reset` + `test db` **Files=149 Tests=7197 PASS** · tam e2e (`playwright test --config=e2e/playwright.config.ts`; bayraklı build, aynı gün reset, `docker restart supabase_edge_runtime_anaokulu` — help-center EF içeriği değişti) **67 / 67 test, 35 spec** (7,0 dk) · Deno `help-center` 0.
- Rapor `docs/audit/114-acil-kusurlar.md` (kararlar, 10 görev, 10 koşu, 6 devir, Fable bulguları, G115 havuzu, 9 ders, 🔒 adımlar + canlı tarama SQL eki). Hafıza: `g113-arayuz-yeniden-tasarim`, `kart-yazim-olcumleri` (35–44), yeni `rls-politika-alt-sorgu-kendi-rls`.
- 🔒 Kullanıcı: yayın kararı (push + dev→main PR; migration'lar yalnız Actions), yayından sonra canlı şüpheli tutar taraması (sorgu raporun ekinde — önce onay), oturumlu duman (rapor §7).
