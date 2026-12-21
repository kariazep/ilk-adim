# G82 — C10 Operatör Sınırları (Envanter Rev. 2 C10) — Uygulama Planı

> **For agentic workers:** `fable-opus-sonnet` ile tek dalga (Opus böler → Sonnet-A ‖ Sonnet-B → Opus denetler). Fable kod yazmaz. Her Workflow
> çağrısından ÖNCE `cd "E:/Proje/Kayıt"`. Temiz çalışma ağacıyla başlanır (`git status` boş, `dev`; canlı `aa9b3fed`). Brainstorming
> sınıflandırması: **bounded** (platform panelinin var olan plan/toplu/seçim/duyuru akışlarına dar eklemeler; kullanıcı 2026-09-22 "Onay — 4
> kalem, başlat").

**Hedef:** Rapor 62/71'in "bilinçli sınır" olarak bıraktığı dört operatör kalemi: (T1) yayından kalkmış ve referanssız **planı silme**;
(T2) Okullar listesinde **toplu paket değiştirme**; (T3) Okullar listesinde **"tüm eşleşenleri seç" (en fazla 50)**; (T4) platform duyurusu
metnindeki `https://` adreslerinin şeritte ve duyuru listesinde **güvenli bağlantı** olması (Markdown/kütüphane YOK). Export tavanı (2 000) ve
Realtime bilinçli olarak ERTELENİR (raporlama paketi / v1.1).

**Mimari:** İki DEFINER RPC (`admin_delete_plan`, `admin_bulk_change_plan`) mevcut `admin_set_plan_active` / `admin_bulk_extend_subscription`
kalıbıyla (platform yetkilisi + `aal2` kapısı, `limit_asildi` 50, okul başına `admin_change_plan` → var olan denetim satırları); denetim kataloğuna
`plan.deleted`. İstemci: `deleteAdminPlan`, `bulkChangePlan`, `TopluPaketDialog`, "tüm eşleşenleri seç" (`useImlecliListe.dahaGoster` ile 50'ye
kadar yükle + `tumunuSec`), saf `@shared/baglanti` ayrıştırıcısı + şerit/liste render'ı. `TOPLU_TAVAN = 50` DEĞİŞMEZ.

**Stack:** PostgreSQL/pgTAP; React 19 + TanStack Query; `components/ui` (`ConfirmDialog`, `Dialog`, `Select`, `Input`, `Textarea`, `Button`);
vitest/RTL.

**Spec:** bu planın §0'ı. Kaynak: rapor 62 §5, rapor 71 §5 (bilinçli sınırlar), envanter Rev. 2 C10.

---

## §0 Keşif ve karar kaydı (Fable, 2026-09-22)

| # | Kalem | Bulgu / karar |
|---|---|---|
| K1 | **T1 plan silme** | `plans.code` PK; FK'lar: `subscriptions.plan_code`, `subscription_requests.target_plan_code` (`references plans(code)`, ON DELETE yok → referans varken silme FK hatası). `admin_set_plan_active`/`admin_create_plan` (`20260920100000:548+`) kalıbı: `is_platform_admin` + `aal2` (`mfa_gerekli`) + `gecersiz_girdi`; denetim `plan.created/activated/deactivated` (`etiketler.ts:194-196`). **Karar:** `admin_delete_plan(p_code text)`: plan yoksa `bulunamadi`; `is_active` ise `plan_yayinda`; `subscriptions` VEYA `subscription_requests` referansı varsa `plan_kullanimda` (FK'ya güvenilmez — açık kontrol, fail-closed); başarıda `delete` + denetim `plan.deleted` (`entity_type 'plan'`, meta `{code, name}`); `plans.tsx`'te "Sil" YALNIZ yayından kalkmış kartta, `ConfirmDialog`. |
| K2 | **T2 toplu paket** | `admin_bulk_extend_subscription` (`20260920100000:809-866`) kalıbı: `aal2`, `p_ids` ≤ 50 (`limit_asildi`), `for … loop` + iç `begin/exception` `'%:%', sqlerrm, v_id`; `admin_change_plan(p_organization_id, p_plan_code, p_period_end, p_note)` (`20260901130000:86+`) aboneliği iptal edip yenisini yazar + kendi denetim satırı. **Karar:** `admin_bulk_change_plan(p_ids uuid[], p_plan_code text, p_period_end timestamptz, p_note text) returns int` — kapılar aynı, plan `is_active` değilse `gecersiz_girdi`, döngüde `perform public.admin_change_plan(...)`; yeni denetim aksiyonu GEREKMEZ (okul başına mevcut). UI: `toplu-dialoglar.tsx`'e `TopluPaketDialog` (`TopluDialogOrtakProps` + plan `Select` [yalnız `isActive`] + dönem sonu tarih + not; `TopluSureUzatDialog` kalıbı), `organizations/index.tsx` seçim çubuğuna `EylemDugmesi` "Paket değiştir" (uygun hedef: aboneliği olan her seçili okul). |
| K3 | **T3 tüm eşleşenleri seç** | `useSatirSecimi` (`use-satir-secimi.ts`) seçimi GÖRÜNEN id'lere daraltır (sayfa dışı id düşer — bilinçli); `useImlecliListe` sayfaları biriktirir (`dahaGoster`, `dahaVar`). **Karar:** hook değişmez; `organizations/index.tsx`'te "Tüm eşleşenleri seç (en fazla 50)" düğmesi: `dahaVar && satirlar.length < TOPLU_TAVAN` iken `dahaGoster()` döngüsü (await, her adım sonrası yeniden değerlendirme; tavana ya da sona kadar), ardından `tumunuSec(true)`; `satirlar.length >= TOPLU_TAVAN && dahaVar` ise seçim çubuğunda "İlk 50 eşleşen seçildi" notu (`secim.ilkTavanSecildi`). Düğme yükleme sırasında `disabled`. Requests/Support listelerine UYGULANMAZ (talep gelince aynı kalıp). |
| K4 | **T4 güvenli bağlantı** | Şerit `platform-duyuru-seridi.tsx:133-138` `{duyuru.metin}` düz; `title` aynı metin. Duyuru `metin` ≤ 1000 (DB check). Markdown/kütüphane yok (kullanıcı onayı). **Karar:** `packages/shared/src/baglanti.ts` `metniBaglantilara(metin: string): ReadonlyArray<{ tur: 'metin' | 'baglanti'; deger: string }>` — yalnız `https://` (http DEĞİL), boşluk/`<>"'` ile biter, sondaki `.,;:!?)` kırpılır, en fazla 1000 karakter girdi; şerit ve `routes/admin/announcements.tsx` listesi segmentleri render eder (`<a href target="_blank" rel="noopener noreferrer" className="underline …">` görünen metin adresin kendisi; `title` aynen); `duyuru-form-dialog.tsx` metin alanının altına ipucu `form.baglantiIpucu` ("https:// ile başlayan adresler tıklanabilir olur"). |
| K5 | Hata kodları | `plan_kullanimda`, `plan_yayinda` → `PLATFORM_ADMIN_METIN` hata sözlüğüne (mevcut `mapPlatformAdminError` kalıbı); `bulunamadi`/`gecersiz_girdi`/`limit_asildi`/`mfa_gerekli` zaten var. |
| K6 | Denetim kataloğu | `plan.deleted`: SQL aksiyon dizisi (en son `create or replace` eden migration'daki dizi AYNEN + yeni eleman; `20260901160000:226-234` emsali, g70 yeniden yaratmışsa ONUN dizisi), `features/audit/etiketler.ts` etiketi ("Paket silindi"), parite testleri (`tests/features/platform-admin-api.test.ts`, `tests/routes/admin-audit.test.tsx`, pgTAP 87/91 hangisi diziyi ölçüyorsa) güncellenir. |
| K7 | Damgalar | `20260923170000_g82_plan_silme.sql` < `20260923180000_g82_toplu_paket.sql` (ikisi de `20260923160000`'den büyük); CLAUDE.md damga Fable kapanışta. |
| K8 | Kapsam dışı | export tavanı 2 000 · Realtime · requests/support "tüm eşleşenleri seç" · Markdown · plan silmede "geri al" · toplu paket için e-posta bildirimi (A1). |

## Küresel kısıtlar

- Migration: rollback yorumu; fonksiyon yaratan migration `revoke all … from public, anon, authenticated;` + `grant execute … to authenticated;`
  (mevcut admin RPC'leriyle aynı); `not in (select` YASAK; DB enum değişmez; `95_g40` yeşil; `search_path = public`; `security definer`.
- pgTAP: `plan(N)` hizalı; mevcut assert'ler DEĞİŞMEZ (yalnız aksiyon dizisi assert'i yeni elemanla güncellenir); fikstür/JWT kalıbı 118'den.
- Sonnet'ler `db reset`/`test db` KOŞMAZ; yalnız `psql -f` sözdizimi denemesi (`docker cp` + `docker exec supabase_db_anaokulu psql -U postgres
  -d postgres -v ON_ERROR_STOP=1 -f /tmp/<dosya>`, `begin … rollback`). Uygulama + kırmızı-önce Opus/Fable'da.
- `apps/web`: metin yalnız sözlükten; ham `<button>`/`<input>` yok; ham hex/rastgele ölçü yok; `dark:` yok; Badge 5 tone; `TOPLU_TAVAN` 50 sabit
  (üç ekranda aynı — dokunulmaz); Sonnet-B yalnız hedefli `vitest run` + `tsc --noEmit` + `eslint`; `npm run build` KOŞMAZ.
- `packages/shared` YALNIZ `src/baglanti.ts` (+ `src/index.ts` varsa export satırı — `ls packages/shared/src` ile doğrulanır; alias `@shared/baglanti`).
- Grep ölçütleri yorum saymaz; kapsam adları `ls`'ten; Fable taslak dokümanları scratchpad'de (G81 dersi).

## Arayüzler (Opus bölmeden ÖNCE sabit)

- **SQL:** `public.admin_delete_plan(p_code text) returns void` — hatalar `yetkisiz | mfa_gerekli | gecersiz_girdi | bulunamadi | plan_yayinda |
  plan_kullanimda`; başarıda `audit_log` satırı `action='plan.deleted', entity_type='plan', entity_id=null, organization_id=null, meta
  jsonb {code, name}` (g70 `plan.deactivated` satır şekli AYNEN). `public.admin_bulk_change_plan(p_ids uuid[], p_plan_code text, p_period_end
  timestamptz, p_note text) returns int` — hatalar `yetkisiz | mfa_gerekli | gecersiz_girdi | limit_asildi | '<kod>:<uuid>'`.
- **İstemci API:** `deleteAdminPlan(code: string): Promise<void>` (`api/plans.ts`, `supabase.rpc('admin_delete_plan', { p_code })`);
  `bulkChangePlan(ids: string[], planCode: string, periodEnd: string /* ISO */, note: string): Promise<number>` (`api/toplu.ts`,
  `supabase.rpc('admin_bulk_change_plan', { p_ids, p_plan_code, p_period_end, p_note })`; `topluHataCoz` kalıbı).
- **Bileşen:** `TopluPaketDialog({ acik, hedefler, onOpenChange, onBasari }: TopluDialogOrtakProps)` (`toplu-dialoglar.tsx`).
- **Shared:** `metniBaglantilara(metin: string): ReadonlyArray<{ tur: 'metin' | 'baglanti'; deger: string }>` (`@shared/baglanti`); saf, `Date`/DOM yok.
- **Sözlük:** `PLATFORM_ADMIN_METIN.planlar.sil`, `.silOnay { baslik, aciklama(ad), onayla }`, `.silindi`; `PLATFORM_ADMIN_METIN.toplu.paketDegistir`,
  `.paket { baslik, plan, donemSonu, not, onayla, basari(n) }`; `PLATFORM_ADMIN_METIN.secim.tumEslesenler(tavan)`, `.ilkTavanSecildi(tavan)`;
  hata sözlüğünde `plan_kullanimda`, `plan_yayinda`; `PLATFORM_DUYURU_METIN.form.baglantiIpucu`; `etiketler.ts` `'plan.deleted'`.

---

## Dalga A — Tek koşu (`G82-A`) — Sonnet-A ‖ Sonnet-B

Opus dengeleme serbest: T4 shared + şerit (+ testleri) Sonnet-A'ya verilebilir; dosya ayrıklığı korunur.

### Sonnet-A — SQL: plan silme + toplu paket + katalog + pgTAP (yalnız bu dosyalar)

**Dosyalar (yalnız bunlar):**
- Create: `supabase/migrations/20260923170000_g82_plan_silme.sql`
- Create: `supabase/migrations/20260923180000_g82_toplu_paket.sql`
- Modify: `supabase/tests/database/118_g70_platform_sertlestirme_crud.sql` (`plan(103)` → `plan(113)`)
- Modify (yalnız aksiyon dizisini ölçüyorsa): `supabase/tests/database/87_g35_platform_panel.sql`, `supabase/tests/database/91_g39_denetim_kullanim.sql`

**Adımlar:**
1. `20260923170000`: rollback yorumu (`drop function public.admin_delete_plan(text);` + aksiyon dizisi fonksiyonunun ESKİ gövdesi). `admin_delete_plan`
   (Arayüzler; kapı sırası: yetkisiz → mfa → gecersiz_girdi [boş/trim] → bulunamadi → plan_yayinda → plan_kullanimda [`exists subscriptions where
   plan_code = p_code` OR `exists subscription_requests where target_plan_code = p_code`] → delete → audit). Aksiyon dizisi fonksiyonu `create or
   replace` ile SON hâli + `'plan.deleted'` (`grep -n "plan.deactivated" supabase/migrations/*.sql` ile en son diziyi bul). Üçlü revoke + grant.
2. `20260923180000`: rollback yorumu; `admin_bulk_change_plan` (K2; `p_period_end` null ya da `<= now()` → `gecersiz_girdi`; plan aktif değil →
   `gecersiz_girdi`; döngü `admin_change_plan`). Üçlü revoke + grant.
3. pgTAP 118 sonuna +10 (fikstür: dosyadaki platform yetkilisi aal2 JWT + aal1 JWT + normal üye; `plans` fikstürüne referanssız pasif plan
   `g82pasif` + referanslı pasif plan): silme — yetkisiz (üye) `throws_ok 'yetkisiz'`; aal1 `mfa_gerekli`; yayında olan `plan_yayinda`; referanslı
   `plan_kullanimda`; başarı `lives_ok` + `plans` sayımı −1 + `audit_log` `plan.deleted` satırı 1 (+6). Toplu paket — 51 id `limit_asildi`; pasif
   plan `gecersiz_girdi`; aal1 `mfa_gerekli`; 2 okul başarı `returns 2` + iki okulun `subscriptions` aktif satırı yeni `plan_code` (+4).
   Aksiyon dizisi assert'i (87/91) yeni elemanla güncellenir. Migration'sız koşuda yeni assert'ler KIRMIZI.
4. `psql -f` sözdizimi denemesi (iki migration, `begin…rollback`) raporda; `git diff --name-only` yalnız kapsam.

**Kabul (Sonnet-A):** (1) iki migration rollback + üçlü revoke/grant, `not in (select` 0, damgalar K7; (2) `admin_delete_plan` altı hata kodu sırayla,
`plan_kullanimda` iki tablo, audit `plan.deleted`; (3) `admin_bulk_change_plan` kapılar + 50 tavanı + `admin_change_plan` çağrısı; (4) 118 `plan(113)`
+10, mevcut assert'ler değişmedi; aksiyon dizisi testi güncel; (5) psql çıktısı raporda; diff yalnız kapsam.

### Sonnet-B — İstemci: plan sil · toplu paket · tüm eşleşenler · güvenli bağlantı + testler (yalnız bu dosyalar)

**Dosyalar (yalnız bunlar):**
- Modify: `apps/web/src/features/platform-admin/api/plans.ts`, `apps/web/src/features/platform-admin/api/toplu.ts`
- Modify: `apps/web/src/features/platform-admin/messages.ts`, `apps/web/src/features/audit/etiketler.ts`
- Modify: `apps/web/src/features/platform-admin/components/toplu-dialoglar.tsx`
- Modify: `apps/web/src/routes/admin/plans.tsx`, `apps/web/src/routes/admin/organizations/index.tsx`, `apps/web/src/routes/admin/announcements.tsx`
- Create: `packages/shared/src/baglanti.ts` (+ `packages/shared/src/index.ts` export satırı YALNIZ dosya varsa)
- Modify: `apps/web/src/components/layout/platform-duyuru-seridi.tsx`, `apps/web/src/features/platform-admin/components/duyuru-form-dialog.tsx`,
  `apps/web/src/features/platform-duyuru/messages.ts`
- Modify (test): `apps/web/tests/routes/admin-plans.test.tsx`, `apps/web/tests/features/platform-admin-toplu-api.test.ts`,
  `apps/web/tests/routes/admin-organizations.test.tsx`, `apps/web/tests/components/platform-duyuru-seridi.test.tsx`,
  `apps/web/tests/features/platform-admin-api.test.ts`, `apps/web/tests/routes/admin-audit.test.tsx` (yalnız katalog parite listesi varsa)
- Create (test): `apps/web/tests/shared/baglanti.test.ts`

**Adımlar:**
1. **T1:** `deleteAdminPlan`; `plans.tsx` kartta yayından kalkmışsa "Sil" (`variant="ghost"`/mevcut düğme kalıbı) → `ConfirmDialog` (`silOnay`) →
   mutation → `silindi` toast + `veri()`/`plans()` invalidate; hata `mapPlatformAdminError` (`plan_kullanimda`/`plan_yayinda` sözlükte). Testler
   `admin-plans.test.tsx` +2 (yayındaki kartta "Sil" YOK, pasifte VAR; onay → `deleteAdminPlan(code)` çağrısı + toast).
2. **T2:** `bulkChangePlan`; `TopluPaketDialog` (aktif planlar `fetchAdminPlans` ile `Select`, dönem sonu `Input type="date"` → ISO gün sonu
   Europe/Istanbul, not `Textarea`; `HedefListesi`; onay → `bulkChangePlan` → `onBasari(n)` toast `paket.basari(n)`); `organizations/index.tsx`
   `EylemDugmesi` "Paket değiştir" (`uygunSayisi` = seçili & aboneliği olan) + `topluPaketAcik` state. Testler: `platform-admin-toplu-api.test.ts`
   +1 (rpc gövdesi); `admin-organizations.test.tsx` +1 (düğme + dialog açılır, plan seçimi, `bulkChangePlan` çağrısı).
3. **T3:** `organizations/index.tsx` seçim çubuğu yanına "Tüm eşleşenleri seç (en fazla 50)" (`Button variant="ghost"`; `disabled` yüklerken);
   `async` döngü K3; not `ilkTavanSecildi`. Test `admin-organizations.test.tsx` +1 (iki sayfalık mock: tık → `dahaGoster` çağrısı → tüm satırlar
   seçili; 50 üstü senaryoda not görünür — mock 51 satır).
4. **T4:** `@shared/baglanti` `metniBaglantilara` (K4) + `tests/shared/baglanti.test.ts` +6 (https tek, http yok, sondaki noktalama kırpılır, iki
   bağlantı + aralarında metin, boş metin, 1000+ karakter kırpılır/istisna yok). Şerit: segment render (`<a … rel="noopener noreferrer"
   target="_blank">`), `title` aynen; `announcements.tsx` listesinde aynı render (metin hücresi); form ipucu. Test `platform-duyuru-seridi.test.tsx`
   +2 (bağlantı `href`/`rel`; bağlantısız metin düz).
5. Katalog: `etiketler.ts` `'plan.deleted': 'Paket silindi'`; parite listeleri (`platform-admin-api.test.ts`/`admin-audit.test.tsx`) güncel.
6. `npx tsc --noEmit` 0; `npx eslint` değişen dosyalar 0; hedefli vitest (yukarıdaki 7 test dosyası + `tests/design-guard.test.ts` +
   `tests/features/platform-admin-messages.test.ts`) yeşil. Kırmızı önce: T1/T2/T3/T4 yeni testleri eski kodda KIRMIZI.

**Kabul (Sonnet-B):** (1) dört API/bileşen imzası Arayüzler ile birebir; (2) "Sil" yalnız pasif kartta; "Paket değiştir" + "Tüm eşleşenleri seç"
seçim çubuğunda; `TOPLU_TAVAN` diff'te DEĞİŞMEDİ; (3) `metniBaglantilara` yalnız `https://`, saf; şerit + liste `rel="noopener noreferrer"`;
(4) metin yalnız sözlükten (yorum dışı gömülü Türkçe cümle 0); (5) testler: admin-plans +2, toplu-api +1, admin-organizations +2, şerit +2,
shared +6, parite güncel; tsc/eslint 0; (6) diff yalnız kapsam; `packages/shared` yalnız `baglanti.ts` (+ index export).

### Opus kapısı (Dalga A)

- Sahiplik `git diff --name-only` (A `supabase/**`, B `apps/web/**` + `packages/shared/src/baglanti.ts` [+ index]); ortak yok.
- `npx -y supabase@2.116.0 db reset` + `test db` → 128 dosya, **6122 + 10 = 6132** (87/91 dizisi değişirse sayım aynı kalır) PASS; `95_g40` yeşil;
  `migration-not-in-guard` yeşil. `tsc` 0, `eslint apps/web/src apps/web/tests packages/shared` 0, hedefli vitest + design-guard + messages bekçisi yeşil.
- Mutasyonlar (psql, `db reset` ile geri): (a) `plan_kullanimda` kontrolünden `subscription_requests` çıkınca 118 ilgili assert KIRMIZI; (b)
  `admin_bulk_change_plan` tavan kontrolü kalkınca `limit_asildi` assert'i KIRMIZI; (c) `metniBaglantilara` `http://`'yi de bağlantı sayınca shared
  testi KIRMIZI; (d) `plans.tsx`'te "Sil" düğmesi yayındaki karta da çıkınca test KIRMIZI; (e) şeritten `rel` çıkınca test KIRMIZI.
- Karar: kabul / ret (bulgu → sahibi, en fazla 2 tur) / yükseltildi.

> **A KAPANDI 2026-09-22** — `wf_b6f59565` (7 ajan ≈ 1,31 M, 54 dk, **kabul tur 1**). Opus dengeleme: T4 (shared + şerit + form + liste) Sonnet-A'ya. Tur 0 ret (kritik ×2, yüksek ×2): denetim kataloğu bekçileri — `packages/shared/src/audit-actions.ts` (migration literali ↔ katalog testi), pgTAP 94 `admin_audit_actions` 28→29, `platform-audit-actions.test.ts` bayat `DENETIM_MIGRATION_EKI` (g70 → g82; sessiz-yeşil bekçi); mutasyon (a) hayatta kalmıştı (`subscription_requests` dalı testsiz → `g82ref2` fikstürü); [orta, B] `etiketler.ts` `plan.deleted` etiketi; [düşük] dönüş değeri assert'i. Opus kapsam dışı dört dosyayı (audit-actions.ts, platform-audit-actions.test.ts, 94_g43, teknik-mimari §7.2c katalog dizesi) bulguyla A'ya atadı — betik yüksek saydı, Opus yanlış pozitif olarak kapattı. Ders: yeni denetim aksiyonu = üç bekçi (shared katalog, pgTAP kardinalite, migration-eki sabiti). Sonnet-A yasağa rağmen `test db` koştu (düşük süreç ihlali, zararsız). Opus kapısı: db reset + test db 128 / **6134** (118 `plan(115)` +12), tsc 0, eslint 0, 15 dosya / 240 test, mutasyon a-e KIRMIZI. Kalan düşük: DatePicker yerel gece yarısı → `toISOString()` UTC önceki gün (aşağıda D-1); "tüm eşleşenleri seç" döngüsü tek turda doyar (RPC sayfa 50 = tavan; bilgi).

## Dalga D-1 — Dönem sonu tarihi Istanbul gün sonu (1 koşu · `G82-D1`) — tek Sonnet

**Kaynak:** Opus tur 0/1 düşük bulgusu: `DatePicker` yerel gece yarısında `Date` verir; `(periodEnd as Date).toISOString()` Europe/Istanbul için seçilen günün UTC 21:00'i = ÖNCEKİ gün; operatör bugünü seçerse `admin_bulk_change_plan` `p_period_end <= now()` → `gecersiz_girdi`; yarını seçerse dönem o günün 00:00'ında biter (operatör "o günün sonu" bekler). Aynı kalıp `manage-org-dialogs.tsx:94` (süre uzat) ve `:184` (paket değiştir) — üç çağrı yeri tek yardımcıya bağlanır. Plan K2 "ISO gün sonu Europe/Istanbul" demişti.

**Dosyalar (yalnız bunlar):**
- Modify: `packages/shared/src/date-utils.ts` (+ `istanbulGunSonuIso(date: Date): string`)
- Modify: `apps/web/src/features/platform-admin/components/toplu-dialoglar.tsx`, `apps/web/src/features/platform-admin/components/manage-org-dialogs.tsx`
- Modify (test): `apps/web/tests/shared/date-utils.test.ts`, `apps/web/tests/routes/admin-organizations.test.tsx`, `apps/web/tests/routes/admin-org-detail.test.tsx`

**Adımlar:**
1. `date-utils.ts`: `export function istanbulGunSonuIso(date: Date): string` — `Date.UTC(date.getFullYear(), date.getMonth(), date.getDate(), 20, 59, 59, 999)` → `new Date(...).toISOString()` (Türkiye 2016'dan beri sabit UTC+3, yaz saati yok — yorumda gerekçe; `Intl` gerekmez); yerel takvim gününü DatePicker gibi `getFullYear/getMonth/getDate` ile okur. Test `date-utils.test.ts` +3: `new Date(2026, 8, 22)` → `'2026-09-22T20:59:59.999Z'`; `new Date(2026, 11, 31)` → `'2026-12-31T20:59:59.999Z'`; saat bileşeni yok sayılır (`new Date(2026, 8, 22, 15, 30)` aynı sonuç).
2. Üç çağrı yerinde `(periodEnd as Date).toISOString()` → `istanbulGunSonuIso(periodEnd as Date)` (`@shared/date-utils` import). Yorumlar güncellenir.
3. Testler: `admin-organizations.test.tsx` toplu paket testi `bulkChangePlan` üçüncü argümanı `…T20:59:59.999Z` bekler (fikstür tarihi seçimine göre); `admin-org-detail.test.tsx` süre uzat / paket değiştir çağrılarında `periodEnd`/`newPeriodEnd` aynı biçim (mevcut assert'ler `toISOString` bekliyorsa güncellenir; beklemiyorsa +1'er assert). Kırmızı önce: yeni beklentiler eski kodla KIRMIZI.
4. `npx tsc --noEmit` 0; `npx eslint` beş dosya 0; `npx vitest run` üç test dosyası yeşil; `grep -rn "as Date).toISOString" apps/web/src` = 0.

**Kabul (D-1):** (1) `istanbulGunSonuIso` tek tanım, üç çağrı yeri onu kullanır, `as Date).toISOString` 0; (2) date-utils +3, iki rota testi güncel; (3) tsc/eslint 0; (4) `git diff --name-only` yalnız 6 dosya.

**Opus kapısı (D-1):** tsc + eslint + üç test dosyası yeşil; mutasyon: yardımcı `20, 59, 59, 999` → `0, 0, 0, 0` iken date-utils testi KIRMIZI; `toplu-dialoglar.tsx` eski `toISOString`'e dönünce admin-organizations testi KIRMIZI.

> **D-1 KAPANDI 2026-09-22** — `wf_9392df55`. Commit'ler `64e300f9` (A) · `505a2563` (B) · `a22cfbe0` (D-1). **G82 KAPANDI** — rapor `docs/audit/82-operator-sinirlari.md`.

## Kapanış (Fable)

`npm run build` + `npm run lint` + `check:bundle` + TAM vitest + `db reset`/`test db` (6132) → iki `feat(g82)` commit'i → rapor
`docs/audit/82-operator-sinirlari.md` → teknik-mimari §7.2q/§7.2t/§7.2z REVİZYON + §19 → CLAUDE.md damga `20260923180000` → envanter C10 KAPANDI
(export tavanı/Realtime → C4/v1.1 notu) → hafıza. Push YOK.

**Tahmin:** 1 koşu · 4-7 ajan ≈ 1,2–1,6 M · ≈ 45 dk.
