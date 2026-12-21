# G88 — Orta Kalemler (C6 içe aktarma ekleri · C7 şube dağıtımı ekleri · C8 yıl devri ekleri) — Uygulama Planı

> **For agentic workers:** `fable-opus-sonnet` ile DÖRT dalga (A: SQL-A + shared + EF + dört bekçi · B: içe aktarma UI + veli davet bağlantıları · C:
> SQL-B + zincir kardeş + paylaşım + karşılaştırma + öğretmen sekmesi · D: sınıflar yıl görünümü + devir açık borç uyarısı). Fable kod yazmaz. Her
> Workflow çağrısından ÖNCE `cd "E:/Proje/Kayıt"`. Temiz çalışma ağacıyla başlanır. Brainstorming **architectural**; spec
> `docs/superpowers/specs/2026-09-23-g88-orta-kalemler-design.md` (`a5968251`); kullanıcı onayı 2026-09-23 "Onay — planı yaz ve başlat". **e2e kabulü
> YALNIZ Opus kapısında** (taze build; EF değişen dalgada `docker restart supabase_edge_runtime_anaokulu` — G87 dersi). Her kapı için NEGATİF senaryo
> (G86 dersi). Sabit/imza değiştiren her kalemde test tüketicileri `grep`lenir (G87 dersi 1).

**Hedef:** spec K1–K9. **Mimari:** spec §1–§2. **Stack:** PostgreSQL/pgTAP · Deno EF (`manage-child`) · React 19 + TanStack Query · exceljs (mevcut) ·
vitest/RTL · Playwright. **Spec:** yukarıda.

---

## §0 Keşif kaydı (Fable, 2026-09-23 — yollar `ls`/`test -f` ile doğrulandı)

| # | Bulgu |
|---|---|
| F1 | `import_children` son tanım `20260923210000_g85_import_children_guncelle_kampus.sql` (satır ~620-: `v_class_ref` `regexp_match '^(.+) \[([^\]]+)\]$'` kampüs eki; dönüş `jsonb_build_object('dry_run', …, 'yeni', 'guncellenecek', 'atlanan', 'hatali', 'kota', 'cok_kampuslu', 'satirlar')` / yazma `eklenen/guncellenen/atlanan`; denetim `child.imported`). `generate_invoices(p jsonb)` son tanım `20260827110000_g34_fatura_muhasebe.sql:26-` (`organization_id, fee_plan_id, due_date [≤ bugün+2y], child_ids[]`; kapılar `fees.manage` owner/admin/accounting → `yetkisiz`, `abonelik_yok`, Kapı 3 `ozellik_yok`; `plan_bulunamadi`; dönüş `{created, skipped}`); `create_parent_invitation(p_org, p_guardian_id)` `20260805110000_veli_portali_rpc.sql:12-` (`yetkisiz` [member.invite], `abonelik_yok`, `gecersiz_girdi` [veli yok / e-posta biçimi], `zaten_bagli`, `davet_zaten_var`; dönüş `{invitation_id, token, email}`); `invitations(organization_id,email,role,child_id,token,invited_by,expires_at,accepted_at,guardian_id)`; `assign_child_route(p_org, p_child, p_route)` (transport/api.ts:271). |
| F2 | Denetim kataloğu DÖRT bekçi: `packages/shared/src/audit-actions.ts` iki dizi (:516, :589 `staff_member.imported`), `91_g39_denetim_kullanim.sql:273` + `94_g43_oturum_kasasi.sql:534` kardinalite "31 anahtar", `apps/web/tests/shared/platform-audit-actions.test.ts` `DENETIM_MIGRATION_EKI`, teknik-mimari `:1868` katalog dizesi (`… · trial_email.retried · staff_member.imported`) — Fable kapanışta. `features/audit/etiketler.ts` etiket haritası. |
| F3 | Roster RPC'leri: `get_distribution_roster` (`20260917120000_g66_sube_dagitimi.sql:84-` `family_key` = sıralı `array_agg` ilki), `get_rollover_roster` (`20260917150000_g67_yil_devri.sql:208-`, satır `status`, `class_id`, `family_key`). İstemci eşlemeleri `features/distribution/api.ts:39/66/94` ve `features/academic-year/api.ts:82/115/149` (`familyKey`); `@shared/class-distribution.ts` `DagitimCocuk.aileAnahtari` (:42), `birimleriOlustur` (:211), `DagitimSonucu` (:84 `yerlesen/yerlesemeyen/sinifOzet`); `@shared/yil-devri.ts` `DevirCocugu.familyKey` (:52), `aileAnahtari: c.familyKey` (:149). `distributions` (`status draft/applied`, `result`, `result_hash`, RLS `distributions_select` = `lottery.manage`); `save_distribution(p)` (:137 `p = {organization_id, id?, title, period, criteria, result, result_hash}`), `apply_distribution`. `DRAFT_SELECT` + `DistributionDraft` (`distribution/api.ts:229`). |
| F4 | Öğretmen portalı: `routes/portal/teacher.tsx` (`aktifSekme` `?sekme=`; `:115 SekmeCubugu`, `:117-130` sekme render zinciri, bilinmeyen → `YakindaSekme`), `features/teacher-portal/components/sekme-cubugu.tsx` (`OgretmenSekmeId` 7 kimlik, `SEKMELER` 7 satır — `giris` Yakında; `components/ui/sekme-cubugu.tsx` jenerik), `features/teacher-portal/messages.ts` (`sekmeler.*`), `features/teacher-portal/components/*` (sekme bileşen kalıbı: `ilac-sekmesi.tsx`). `features/teacher-portal/api.ts` YOK (veri erişimleri sekme bileşenlerinde ya da ilgili feature api'lerinde — Sonnet-B okur). Testler `tests/routes/teacher-portal*.test.tsx`. |
| F5 | `/classes`: `routes/classes/index.tsx` (`useQuery` `classKeys.list(orgId, kampus)` → `fetchClasses(orgId, kampusFiltresi)`; `can('class.manage')`), `features/classes/api.ts` (`fetchClasses(orgId, locationId?)`, `CLASS_SELECT` `academic_year`, `ClassSummary.academicYear`), testler `tests/routes/classes-list.test.tsx`, `classes-detail.test.tsx`. `useCariYil(orgId)` (`features/academic-year/use-cari-yil.ts`). |
| F6 | Devir: `features/academic-year/{api.ts, use-devir.ts, tipler.ts (OnizlemeAdimiProps :94), messages.ts, components/onizleme-adimi.tsx}`; testler `tests/features/academic-year/{onizleme-adimi,use-devir,…}.test.tsx`, `tests/features/academic-year-api.test.ts`, `tests/routes/settings-egitim-yili.test.tsx`; e2e `yil-devri.spec.ts`; `components/ui/uyari-kutusu.tsx`. `invoices(status pending/partial/paid/overdue/cancelled, amount, deleted_at)`, `payments(invoice_id, amount)`. |
| F7 | İçe aktarma istemcisi: `features/children/import/{ayristir,dogrula,sablon,tipler,use-ice-aktar}.ts` + `components/{ice-aktar-sihirbazi,onizleme-tablosu,sonuc-adimi}.tsx`; `features/children/api.ts` `importChildren(orgId, {dryRun, rows, guncelle, locationId})`; `features/children/messages.ts` `iceAktar.*`; shared `children-import-sabitler.ts` (`IMPORT_ALANLAR` 14 alan), `children-import.ts` (`importRowSchema`, `ImportRpcRow`, `importRowToRpc`, `ImportDenemeSatiri/Sonucu`, `ImportYazmaSonucu`, `ImportSatirKodu`); testler `tests/shared/children-import.test.ts`, `tests/features/children/{api-import.test.ts, ice-aktar-metin-paritesi.test.ts, import/{ayristir,ayristir-chunk,dogrula,sablon,use-ice-aktar}.test.*}`, `tests/routes/children-import.test.tsx`; e2e `ogrenci-ice-aktar.spec.ts` (2 test; `iceAktarDosyasiUret` yardımcısı `helpers/kurulum.ts:691`). `IMPORT_ALANLAR` tüketicileri (grep): `staff-members/import/{ayristir,sablon}.ts` (STAFF kendi sabiti — dokunulmaz), `tests/shared/staff-import.test.ts`. EF `manage-child/index.ts:117` `import` dalı şekil kontrolü (`guncelle`, `location_id`). `features/guardians/api.ts:441-455` davet dönüş eşlemesi (`{invitationId, token, email}`), G83 `resend_parent_invitation`. |
| F8 | Damgalar: A `20260924130000_g88_ice_aktarma_servis_aidat.sql`, C `20260924140000_g88_taslak_paylasim_devir_borc.sql`; pgTAP `129_g88_ice_aktarma_servis_aidat.sql`, `130_g88_taslak_paylasim_devir_borc.sql`. `95_g40` DEĞİŞMEZ (yeni tablo yok; yeni fonksiyonlar revoke'lu). |

## Küresel kısıtlar
CLAUDE.md aynen (ham buton/hex/`dark:` yok; metinler `messages.ts`; rollback yorumu; üçlü revoke + grant; `not in (select` yasak; 4 durum; Badge 5 tone) ·
yeni npm paketi YOK · zod'lu shared modüller e2e/messages'ta değer olarak ithal edilmez (`e2e-import-zinciri-bekcisi`) · Sonnet'ler `npm run build`/e2e
KOŞMAZ · SQL Sonnet'i `db reset` + `test db` koşar · her kabul ölçütü komut + çıktı · Opus: sahiplik, mutasyon, taze build e2e, EF değiştiyse edge runtime
restart.

## Arayüzler (Opus bölmeden ÖNCE sabit)

**A — RPC dönüşleri (Sonnet-A SQL; Sonnet-B shared tipleri):**
```
import_children dry_run += { aidat_fatura: int, aidat_ozellik_kapali: boolean }; satır kod += 'gecersiz_servis' | 'gecersiz_aidat_plani'
import_children yazma += { fatura_uretilen: int, servis_atanan: int, veliler: [{ guardian_id, ad, email: string|null, portal: 'bagli'|'davet_var'|'davet_edilebilir'|'eposta_yok' }] }
p += { aidat_vade: 'YYYY-MM-DD' | null }   -- plan satırı varsa zorunlu
row.child += { servis_ref: string|null, aidat_plani_ref: string|null }
create_parent_invitations_bulk(p_org uuid, p_guardian_ids uuid[]) returns jsonb  -- [{ guardian_id, email, token: string|null, hata: 'zaten_bagli'|'davet_zaten_var'|'gecersiz_girdi'|null }]
get_distribution_roster / get_rollover_roster çocuk satırı += guardian_ids uuid[]  (family_key kalır)
```
**Shared (`packages/shared/src/children-import*.ts`, Sonnet-B Dalga A):** `IMPORT_ALANLAR` += `'servis'`, `'aidatPlani'` (sona); `importRowSchema` +=
`servis: z.string().max(80).optional()`, `aidatPlani: z.string().max(80).optional()`; `ImportRpcRow.child.servis_ref/aidat_plani_ref`; `ImportSatirKodu` +=
iki kod; `ImportDenemeSonucu.aidat_fatura?: number; aidat_ozellik_kapali?: boolean`; `ImportYazmaSonucu.fatura_uretilen?: number; servis_atanan?: number;
veliler?: ImportVeliSatiri[]`; `export interface ImportVeliSatiri { guardian_id: string; ad: string; email: string | null; portal: 'bagli' | 'davet_var' |
'davet_edilebilir' | 'eposta_yok' }`; `packages/shared/src/audit-actions.ts` += `'parent.invited_bulk'` (iki dizi).
**Guardians api (Dalga B):** `createParentInvitationsBulk(orgId, guardianIds: string[]): Promise<{ guardianId: string; email: string | null; token: string
| null; hata: string | null }[]>`; bağlantı `${window.location.origin}/invite/${token}` (G83 kalıbı).
**C — `@shared/class-distribution`:** `DagitimCocuk.guardianIds: string[]` (zorunlu; `aileAnahtari` KALIR: `guardianIds` sıralı ilki ya da null — türetilmiş,
`birimleriOlustur` artık `aileBirimleri` kullanır); `export function aileBirimleri(cocuklar: readonly DagitimCocuk[]): string[][]` (union-find; ≥ 2 çocuklu
birimler, her biri childId dizisi); `export function taslaklariKarsilastir(a: DagitimSonucu, b: DagitimSonucu): { ayni: number; tasinan: { childId:
string; aSinif: string; bSinif: string }[]; yalnizA: string[]; yalnizB: string[] }`. `@shared/yil-devri` `DevirCocugu.guardianIds: string[]` (`familyKey`
kalır). SQL: `share_distribution(p_org uuid, p_id uuid, p_paylas boolean) returns jsonb {id, shared_at}`; `get_shared_distributions(p_org uuid) returns
jsonb` (spec §1.2-3 şekli). İstemci: `features/distribution/api.ts` `shareDistribution(orgId, id, paylas)`, `DistributionDraft.sharedAt: string | null`;
`features/teacher-portal/api.ts` (YENİ) `fetchSharedDistributions(orgId)` + `teacherPortalKeys.subeTaslaklari(orgId)`; `OgretmenSekmeId` += `'taslaklar'`.
**D — `fetchClasses(orgId, locationId?, academicYear?)`** (`academicYear` verilirse `.eq('academic_year', …)`); `classKeys.list(orgId, kampus, yil)`
(üçüncü segment; mevcut çağıranlar `'all'` ile — `komut-kutusu` artık `fetchClasses` kullanmıyor; diğer tüketiciler grep'lenir). Devir: roster satırı
`acikFaturaSayi: number; acikFaturaTutar: number`; `OnizlemeAdimiProps.acikBorc?: { cocukSayisi: number; toplam: number; satirlar: { childId: string; ad:
string; tutar: number }[] }`.

---

## Dalga A — SQL-A + shared + EF + dört bekçi (1 koşu · `G88-A`) — Sonnet-A ‖ Sonnet-B

### Sonnet-A (yalnız bu dosyalar)
- Create: `supabase/migrations/20260924130000_g88_ice_aktarma_servis_aidat.sql` · `supabase/tests/database/129_g88_ice_aktarma_servis_aidat.sql`
- Modify: `supabase/tests/database/91_g39_denetim_kullanim.sql` (31 → 32) · `supabase/tests/database/94_g43_oturum_kasasi.sql` (31 → 32)

Adımlar: (1) rollback yorumu; (2) `import_children` `create or replace` — `20260923210000` gövdesi + spec §1.1-1 (servis/aidat eşleşmesi: `lower(translate(name,
'İIı','iii'))` karşılaştırması, `service_routes.active`, kampüs = çocuğun `location_id`; `fee_plans.is_active` ve `academic_year = cari_egitim_yili(v_org, …)`;
`aidat_ozellik_kapali` = mevcut Kapı 3 `ozellik_yok` kontrolünün boolean'ı [generate_invoices'ın kullandığı ifade — Sonnet-A okur]; yazmada yeni
çocuk `service_route_id`; plan grupları → `perform public.generate_invoices(...)`; `p.aidat_vade` doğrulama; `guncelle` modunda mevcut çocuk için iki alan
yok sayılır; dönüş `veliler` [portal durumu: `guardians.user_id not null` → `bagli`; açık `invitations` (`accepted_at null and expires_at > now()` +
`guardian_id`) → `davet_var`; e-posta boş/geçersiz → `eposta_yok`; aksi `davet_edilebilir`], `fatura_uretilen`, `servis_atanan`; denetim diff ekleri);
(3) `get_distribution_roster` + `get_rollover_roster` `create or replace` — `guardian_ids` (`coalesce(array_agg(... order by ...), '{}')`), `family_key`
aynen; (4) `create_parent_invitations_bulk` (spec K4; `member.invite`; abonelik; ≤ 200; satır hataları; `invitations` insert `create_parent_invitation`
ile aynı kolonlar; denetim `parent.invited_bulk` `diff {adet, hatali}`); (5) `admin_audit_actions()` 32 anahtar (`parent.invited_bulk`); (6) revoke/grant;
(7) pgTAP 129 plan(≥ 22) — spec §1.3 vakaları + roster `guardian_ids` (iki velili çocuk uzunluk 2, sıralı) + `family_key` eski değer; fikstür kalıbı
`112_g64_import_children.sql` (lokasyon + JWT + plan/özellik fikstürü — fees özelliği için `112`/`fee_rpc` testlerindeki `plans`/`subscriptions`
kalıbı); UUID öneki '1290'; (8) 91/94 "32 anahtar"; (9) kanıt `db reset` + `test db` (135 dosya değil — 134: 129 tek dosya; Files=134, PASS).

### Sonnet-B (yalnız bu dosyalar)
- Modify: `packages/shared/src/children-import-sabitler.ts` · `packages/shared/src/children-import.ts` · `packages/shared/src/audit-actions.ts`
- Modify: `apps/web/tests/shared/children-import.test.ts` · `apps/web/tests/shared/audit-actions.test.ts` · `apps/web/tests/shared/platform-audit-actions.test.ts`
  (`DENETIM_MIGRATION_EKI` → `20260924130000_g88_ice_aktarma_servis_aidat.sql`)
- Modify: `apps/web/src/features/audit/etiketler.ts` (`'parent.invited_bulk': 'Velilere toplu davet bağlantısı üretildi'`)
- Modify: `supabase/functions/manage-child/index.ts` (`import` dalı şekil kontrolü: `rows[].child.servis_ref`/`aidat_plani_ref` string|null, `aidat_vade`
  `YYYY-MM-DD`|null; fail-closed `gecersiz_girdi`; RPC'ye geçirilir)
- Modify: `apps/web/tests/features/children/ice-aktar-metin-paritesi.test.ts` YALNIZ `IMPORT_ALANLAR` sayısı/etiket paritesi kırılırsa (Sonnet-B önce koşar;
  kırmızıysa metin sözlüğü Dalga B'de gelir → bu test Dalga B kapsamına ERTELENİR ve raporda belirtilir; **Sonnet-B messages.ts'e DOKUNMAZ**)

Kanıt: `npx vitest run tests/shared/children-import.test.ts tests/shared/audit-actions.test.ts tests/shared/platform-audit-actions.test.ts
tests/shared/staff-import.test.ts` + `tsc --noEmit` + `cd supabase/functions && npx -y deno@2.9.6 check --quiet manage-child/index.ts`.

### Opus kapısı (A)
Sahiplik; `tsc`; eslint; `db reset` + `test db` (134 / ≥ 6279 + 22) KENDİSİ; Sonnet-B testleri; `grep -c "not in (select"` 0; `admin_audit_actions()`
32; teknik-mimari katalog dizesi Fable'ın (Opus `audit-katalog-dokuman-paritesi` kırmızısını "Fable kapanışta" diye BİLİR — o test bu dalgada kapsam
dışı; Fable commit öncesi tek satır ekler); mutasyon: (a) servis kampüs kontrolünü kaldır → 129 kırmızı; (b) `aidat_ozellik_kapali` true iken
`generate_invoices` çağrısını koru → 129 (özellik kapalı → fatura 0) kırmızı; (c) bulk davette `member.invite` kapısını kaldır → teacher `yetkisiz` kırmızı;
(d) EF şekil kontrolünü kaldır → deno check yeşil kalır → Opus `manage-child` için bozuk `aidat_vade` gövdesiyle `curl` (yerel EF, restart sonrası) 400
kanıtı.

---

## Dalga B — İçe aktarma UI + veli davet bağlantıları (1 koşu · `G88-B`) — Sonnet-A ‖ Sonnet-B

### Sonnet-A (yalnız bu dosyalar)
- Modify: `apps/web/src/features/children/import/sablon.ts` (iki sütun + kurallar sayfası satırları) · `ayristir.ts` (başlık eşleme `Servis` /
  `Aidat Planı`, boş = undefined) · `dogrula.ts` (kod → metin; iki yeni kod) · `tipler.ts` · `use-ice-aktar.ts` (`aidatVade` state, planlı satır varsa
  zorunlu; `importChildren(..., {aidatVade})`; sonuçta `veliler`)
- Modify: `apps/web/src/features/children/api.ts` (`importChildren` `aidatVade?`)
- Modify: `apps/web/src/features/children/messages.ts` (`iceAktar.*`: sütun başlıkları, hatalar `gecersiz_servis`/`gecersiz_aidat_plani`, "İlk vade
  tarihi", özellik kapalı uyarısı, sonuç metinleri, veli davet bölümü metinleri, Excel başlıkları)
- Modify: `apps/web/tests/features/children/import/{sablon,ayristir,dogrula,use-ice-aktar}.test.*` · `apps/web/tests/features/children/api-import.test.ts` ·
  `apps/web/tests/features/children/ice-aktar-metin-paritesi.test.ts`

### Sonnet-B (yalnız bu dosyalar)
- Modify: `apps/web/src/features/children/import/components/ice-aktar-sihirbazi.tsx` (DatePicker "İlk vade tarihi" — yalnız plan sütunu dolu satır varsa;
  özellik kapalı uyarısı `UyariKutusu`) · `onizleme-tablosu.tsx` (servis/aidat sütunları + hata rozetleri) · `sonuc-adimi.tsx` (fatura/servis sayıları +
  `VeliDavetBaglantilari`)
- Create: `apps/web/src/features/children/import/components/veli-davet-baglantilari.tsx` (liste: ad · e-posta · durum Badge [bagli neutral / davet_var
  accent / davet_edilebilir success? → hayır: durum kategori → accent pill; hata → danger] · "Bağlantıları üret" (yalnız `davet_edilebilir` olanlar) →
  `createParentInvitationsBulk` → satır bağlantısı + "Kopyala"; "Tümünü kopyala"; "Excel'e aktar" (`lib/excel.ts` `xlsxIndir`; kolonlar ad/e-posta/bağlantı/durum))
- Modify: `apps/web/src/features/guardians/api.ts` (`createParentInvitationsBulk`)
- Modify: `apps/web/tests/routes/children-import.test.tsx` (+ vade alanı, özellik kapalı uyarısı, sonuç bölümü) · Create: `apps/web/tests/features/children/
  import/veli-davet-baglantilari.test.tsx` (4 durum; üretim çağrısı yalnız uygun veliler; hata satırı; kopyala/Excel çağrıları) · Modify:
  `apps/web/tests/features/guardians-api.test.ts` (bulk rpc)
- Modify: `apps/web/e2e/ogrenci-ice-aktar.spec.ts` (+ 3. test: güzergâh + plan sütunlu dosya → önizlemede fatura sayısı → yazma → sonuçta "N fatura" +
  davet bağlantısı üret → bağlantı görünür; fees özelliği: `yeniOkulKur` planı — Sonnet-B `kurulum.ts`teki plan/özellik yardımcısını okur; yoksa yalnız servis
  + davet akışı ve aidat "özellik kapalı" uyarısı doğrulanır [raporda belirtilir])

Opus kapısı (B): sahiplik; `tsc`; eslint; testler + `e2e-import-zinciri-bekcisi` + `design-guard`; build; e2e `ogrenci-ice-aktar` 3/3 + `veliler`
(regresyon) — EF değişmedi, restart gerekmez; mutasyon: (a) vade zorunluluğunu kaldır → hook testi kırmızı; (b) davet üretimini tüm velilere aç →
bileşen testi kırmızı; (c) şablon sütununu kaldır → sablon testi kırmızı.

---

## Dalga C — SQL-B + zincir kardeş + paylaşım + karşılaştırma + öğretmen sekmesi (1 koşu · `G88-C`) — Sonnet-A ‖ Sonnet-B

### Sonnet-A (yalnız bu dosyalar)
- Create: `supabase/migrations/20260924140000_g88_taslak_paylasim_devir_borc.sql` (spec §1.2: `shared_at`, `share_distribution`, `get_shared_distributions`,
  `get_rollover_roster` `acik_fatura_sayi/tutar` — `create or replace` Dalga A'nın `guardian_ids`li son hali + ekler) · `supabase/tests/database/
  130_g88_taslak_paylasim_devir_borc.sql` (plan ≥ 14; spec §1.3)
- Modify: `packages/shared/src/class-distribution.ts` (`guardianIds`, `aileBirimleri` union-find, `birimleriOlustur` → birimler, `taslaklariKarsilastir`) ·
  `packages/shared/src/yil-devri.ts` (`DevirCocugu.guardianIds`; motora `guardianIds` geçer)
- Modify: `apps/web/tests/shared/class-distribution.test.ts` (union-find: A-B, B-C → tek birim; ortak veli yok → tekler; kardeş kuralı kapalı → değişmez;
  `taslaklariKarsilastir` 4 alan) · `apps/web/tests/shared/yil-devri.test.ts` (fikstür `guardianIds`)

### Sonnet-B (yalnız bu dosyalar)
- Modify: `apps/web/src/features/distribution/api.ts` (roster `guardianIds`; `DRAFT_SELECT` + `sharedAt`; `shareDistribution`) · `apps/web/src/features/
  academic-year/api.ts` (roster `guardianIds`) · `apps/web/src/features/distribution/components/taslak-listesi.tsx` (Paylaş/Paylaşımı kaldır Switch ya da
  Button; iki taslak seçimi + "Karşılaştır") · Create: `apps/web/src/features/distribution/components/taslak-karsilastir-dialog.tsx` · Modify:
  `apps/web/src/features/distribution/messages.ts`
- Create: `apps/web/src/features/teacher-portal/api.ts` (`fetchSharedDistributions`, `teacherPortalKeys`) · `apps/web/src/features/teacher-portal/components/
  sube-taslaklari-sekmesi.tsx` (4 durum; taslak kartları; kendi sınıfları `Badge` accent "Sınıfım") · Modify: `sekme-cubugu.tsx` (`'taslaklar'` +
  `Shuffle` ikonu; `giris`ten SONRA) · `routes/portal/teacher.tsx` (render dalı) · `features/teacher-portal/messages.ts` (`sekmeler.taslaklar`, sekme
  metinleri)
- Modify: `apps/web/tests/features/distribution-api.test.ts` · `apps/web/tests/features/distribution/*` (taslak listesi varsa) · `apps/web/tests/routes/
  teacher-portal.test.tsx` (7 → 8 sekme; yeni sekme 4 durum + kendi sınıfı rozeti) · Create: `apps/web/tests/features/teacher-portal-sube-taslaklari.test.tsx`
  · Create: `apps/web/tests/features/distribution/taslak-karsilastir-dialog.test.tsx`
- Modify: `apps/web/e2e/sube-dagitimi.spec.ts` (+ blok: taslağı kaydet → "Öğretmenlerle paylaş" → öğretmen daveti/girişi (`personelEkle` + `davetTokenGetir`
  kalıbı `komut-kutusu.spec.ts`) → `/portal/teacher?sekme=taslaklar` başlık görünür)

Opus kapısı (C): sahiplik; `tsc`; eslint; `db reset` + `test db` (135 / +14) KENDİSİ; shared + UI testleri; build; e2e `sube-dagitimi` + `yil-devri`
(regresyon: roster şekli değişti); mutasyon: (a) union-find'ı tek anahtara döndür → shared test (A-B,B-C) kırmızı; (b) `get_shared_distributions`
`shared_at is not null` süzgecini kaldır → 130 kırmızı; (c) `share_distribution` applied taslakta izin ver → 130 kırmızı; (d) öğretmen sekmesinde "Sınıfım"
rozetini kaldır → test kırmızı.

---

## Dalga D — Sınıflar yıl görünümü + devir açık borç uyarısı (1 koşu · `G88-D`) — Sonnet-A ‖ Sonnet-B

### Sonnet-A (yalnız bu dosyalar)
- Modify: `apps/web/src/features/classes/api.ts` (`fetchClasses(orgId, locationId?, academicYear?)`; `classKeys.list` üçüncü segment; diğer tüketiciler
  `grep -rn "classKeys.list\|fetchClasses(" apps/web/src` ile bulunur ve AYNI anahtar şekline geçirilir — Sonnet-A raporda listeler; kapsam dışı dosya
  gerekiyorsa `engeller`) · `apps/web/src/routes/classes/index.tsx` (yıl `Select`: cari [`useCariYil`] varsayılan · listede görülen yıllar · "Tüm yıllar";
  URL `?yil=`; geçmiş yıl satırlarında `Badge` neutral "Geçmiş yıl" + düzenleme/silme düğmeleri gizli) · `apps/web/src/features/classes/messages.ts`
- Modify: `apps/web/tests/routes/classes-list.test.tsx` (varsayılan cari yıl süzgeci → rpc/select argümanı; "Tüm yıllar" → süzgeç yok; geçmiş yıl rozeti +
  düğme gizli; NEGATİF: cari yıl satırında rozet YOK) · gerekirse `apps/web/tests/features/classes-api.test.ts` (varsa)

### Sonnet-B (yalnız bu dosyalar)
- Modify: `apps/web/src/features/academic-year/api.ts` (roster `acikFaturaSayi/Tutar`) · `use-devir.ts` (`acikBorc` türetimi: kararı `mezun`/`ayrildi` olan
  çocuklar ∩ `acikFaturaSayi > 0`) · `tipler.ts` (`OnizlemeAdimiProps.acikBorc?`) · `components/onizleme-adimi.tsx` (`UyariKutusu` + liste [ad · tutar
  `formatTutar`] + Link `/fees`; yoksa blok YOK) · `components/devir-sihirbazi.tsx` (prop geçişi) · `messages.ts`
- Modify: `apps/web/tests/features/academic-year/{onizleme-adimi,use-devir}.test.tsx` · `apps/web/tests/features/academic-year-api.test.ts` ·
  `apps/web/tests/routes/settings-egitim-yili.test.tsx` (uyarı görünür / açık borç yokken görünmez)
- Modify: `apps/web/e2e/yil-devri.spec.ts` (+ fatura fikstürü: mezun kararlı çocuğa `generate_invoices` ile 1 fatura [kurucu token, fees özelliği — `kurulum.ts`
  yardımcısı varsa; yoksa PostgREST `invoices` insert] → önizlemede uyarı metni)

Opus kapısı (D): sahiplik; `tsc`; eslint; testler; build; e2e `yil-devri` + `sube-dagitimi` (regresyon) + `temel-akis`; mutasyon: (a) yıl süzgecini
kaldır → classes-list testi kırmızı; (b) `acikBorc` türetiminde `mezun/ayrildi` koşulunu kaldır → use-devir testi kırmızı.

---

> **G88 KAPANDI 2026-09-23** — koşular A `wf_fc58fe96` 4 ajan ≈ 0,87 M / 49 dk, kabul tur 0 · B `wf_bcfbfe80` 7 ajan ≈ 1,63 M / 56 dk, kabul tur 1 · C `wf_d374c7be` 4 ajan ≈ 1,09 M / 42 dk, kabul tur 0 · D `wf_0d16c6dd` 4 ajan ≈ 0,78 M / 37 dk, kabul tur 0; commit'ler `9b34d9db`/`e1c2d9eb` (A) · `0dcb27da`/`3258c237` (B) · `66605339`/`892390a7` (C) · `e5dcd5c4`/`6bd35f2d` (D); rapor `docs/audit/88-orta-kalemler.md`.

## Kapanış (Fable)
Her dalga: build + lint + bundle + TAM vitest + `db reset`/`test db` + `npx -y deno@2.9.6 check` + (EF değişen dalgada `docker restart
supabase_edge_runtime_anaokulu`) + e2e (`ogrenci-ice-aktar`, `sube-dagitimi`, `yil-devri`, `veliler`, `veli-portal`, `temel-akis`) → sahip başına commit.
Dalga A'da Fable teknik-mimari §7.2c katalog dizesine `· parent.invited_bulk` ekler (commit öncesi; `audit-katalog-dokuman-paritesi` yeşil). Rapor
`docs/audit/88-orta-kalemler.md`; teknik-mimari §7.2 (import servis/aidat/veliler, `create_parent_invitations_bulk`, `distributions.shared_at` +
iki RPC, roster `guardian_ids`/`acik_fatura_*`, `/classes` yıl görünümü) + §11.1 + §19; CLAUDE.md damga `20260924140000`; envanter C6/C7/C8 ✅;
KVKK envanteri (`invitations` toplu üretim satırı — mevcut tablo, yeni satır gerekmez; `distributions.shared_at` kişisel veri değil); hafıza. Push YOK.
