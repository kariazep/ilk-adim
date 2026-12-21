# Y2 — Abonelik sökümü: uygulama planı

> **For agentic workers:** Bu plan CLAUDE.md "Orkestrasyon" bölümüne göre yürütülür: Fable kart yazar ve kapıları koşar,
> kod yalnız `fable-opus-sonnet` iş akışındaki Sonnet'lerde yazılır (`Workflow({scriptPath: "<depo kökü>/.claude/workflows/
> fable-opus-sonnet.js", args})`). Beş koşu (Y2-1…Y2-5), her koşu kendi commit'i. Adımlar `- [ ]` ile izlenir.

**Goal:** Abonelik/paket sisteminin (4 tablo, 23 işlev, 95 kapılı işlev, 10 sunucu programı kapısı, arayüz kapıları, deneme
e-postası hattı, platform abonelik yüzeyi, test kurguları, belgeler) üründen tamamen çıkarılması: özellikler daima açık,
sınır yok, geçmiş migration'lar dışında kodda abonelik kalıbı 0.

**Architecture:** Sentez §4.3'ün 8 adımı beş koşuya katlanır: Y2-1 arayüz kapıları (tek başına güvenli) → Y2-2 SQL + EF
kapıları (tek migration; gövdeler katalogdan; 81 işlev iki kanonik kalıpla döngüde, kalanı açık gövdeyle) → Y2-3 platform
abonelik yüzeyi + deneme hattı → Y2-4 test kurguları + tablolar (ön denetimli düşürme) → Y2-5 ortak paket, hata sözlükleri,
belgeler ve kalıntı bekçisi. Her koşu kendi commit'inde yeşil; bekçiler ve `plan()` aynı koşuda, eşikler gerekçeyle.

**Tech Stack:** PostgreSQL 17 (pinli yerel yığın `npx -y supabase@2.122.0`, pgTAP), Deno 2.9.6 (`npx -y deno@2.9.6 check`),
React 19 + TypeScript (vitest 5, Playwright e2e), Node 24.

**Spec:** `docs/superpowers/specs/2026-11-08-yerel-windows-gecisi-design.md` §10 (söküm ilkeleri ve sıra), §14 Y2 satırı;
dosya envanteri `docs/superpowers/specs/2026-11-08-yerel-windows-arastirma/b-web-bulut-abonelik-envanteri.md` §7;
gövde kaynağı `docs/superpowers/specs/2026-11-12-y0-katalog-dokumu/fonksiyonlar.sql` (Y0 Görev 4).

## Global Constraints

- Söküm ilkeleri (tasarım §10): her söküm kendi commit'inde yeşil; sahte-yeşile dikkat (yalnız `insert into subscriptions`
  ifadeleri çıkar, üyelik/veri satırları korunur); söküm öncesi "çağıran son gövdeler" taraması kabulde; `teknik-mimari.md`
  ilgili bölümü aynı koşuda.
- İşlev gövdeleri migration metninden DEĞİL katalogdan: yerel yığın `db reset` sonrası `pg_get_functiondef` ya da Y0 dökümü
  (ikisi aynı; kabul ölçütü). Migration dosyalarından gövde kopyalanmaz (G105 gövdeleri katalogda yeniden yazdı; dosyadan
  kopya kapıyı geri getirir).
- Yeni migration'lar: damga `20261112100000` / `20261112110000` / `20261112120000` (en büyük mevcut `20261020130000`);
  başta geri alma yorumu; `not in` alt sorgu yasak; `create or replace` sahiplik/ACL/yorum korur (grant/revoke yazılmaz —
  G105 Koşu B notu); yeni işlev yaratılmaz (yaratılırsa G40 üçlü revoke).
- Sonnet kuralları: depo dosyaları yalnız Edit (önce Read; CRLF dosyalar `git ls-files --eol` ile bilinir — `seed.sql` CRLF);
  `npm run build` koşmaz; hedefli `vitest run <dosya>` + `tsc --noEmit` + ilgili pgTAP; Deno denetimi `npx -y deno@2.9.6
  check supabase/functions/<ad>/index.ts`; commit atmaz; e2e koşmaz (Fable koşar); `.claude/` altına dokunmaz.
- Satır numaralı atıf yasak (G107; `it(`/`describe(` başlıkları dahil); arayüz metni i18n anahtarıyla; `plan()` değişimi
  gerekçeli yorumla; eşik bekçileri gerekçeli (`pgtap-fikstur-eposta-bekcisi` ≥ 145 → Y2-3'te 140; `h1-parite-guard` ≥ 60
  rota dosyası ölçülür; `design-guard` ≥ 50 mesaj dosyası ölçülür).
- `limit_asildi` iki anlamlıdır: plan sınırı (kalkar) ve sabit sınır (toplu işlem 50 — `admin_bulk_*`; hukuki onay 2 —
  `hukuki_onay_ver`; kalır). Yalnız `plans`/`subscriptions`'tan okunan sınır kalkar.
- `features/legal/metinler.ts` "DENEME SÜRESİ VE ABONELİK" bölümü Y2'de DEĞİŞMEZ (hukuki metinler Y10'da kullanıcı onayıyla
  yeniden yazılır, K-YW-49/53); kalıntı bekçisi bu dosyayı izin listesine alır.
- Fable: her koşu öncesi taban ölçümü ve sonrası kabul betiği (scratchpad `y2-N-kabul-olc.sh`), build + lint + commit;
  EF değişen koşudan sonra e2e öncesi `docker restart supabase_edge_runtime_anaokulu`.

## Ölçülen olgular (yerel katalog, 2026-11-11; Y0 dökümü `sayim.md`'ye de yazılır)

| Ölçüm | Değer |
|---|---|
| `public` işlev | 303 |
| `abonelik_yok` fırlatan işlev | 94 (= 70 dönemli kanonik + 11 kapı-2 kanonik + 12 kanonik dışı + `abonelik_yazma_bekci`) |
| Dönemli kanonik blok (`if not exists (select 1 from subscriptions … status in ('active','trialing') and public.abonelik_donemi_gecerli(…)) then raise exception 'abonelik_yok'; end if;`) taşıyan işlev | 70; `abonelik_donemi_gecerli(` çağrısı toplam 87 (86 kapı + `abonelik_gecerli` gövdesi) |
| Kapı-2 kanonik blok (`if not public.abonelik_gecerli(<okul>) then raise exception 'abonelik_yok'; end if;`) | 11 |
| Kanonik dışı (açık gövdeyle yazılır) | `cancel_invoice`, `create_staff_invitation`, `delete_fee_adjustment`, `generate_invoices`, `get_pending_counts`, `get_receipt_data`, `import_children`, `record_payment`, `save_fee_adjustment`, `save_fee_plan`, `update_invoice_items`, `upsert_child_with_guardians` |
| `ozellik_yok` fırlatan işlev | 26, hepsi kanonik (`if not public.effective_feature(<okul>, '<özellik>') then raise exception 'ozellik_yok'; end if;`) |
| `effective_feature` sessiz dalı | `get_prereg_form`, `submit_prereg`, `import_children` |
| `limit_asildi`/`personel_limiti` içeren işlev | 11 (plan sınırı taşıyanlar: `create_staff_invitation`, `import_staff`, `enroll_application`, `upsert_child_with_guardians`, `import_children`; kalanı sabit sınır) |
| Abonelik tablolarına başvuran işlev | 115 (= 81 + kanonik dışı + 34 okuyucu) |
| Okuyucular (abonelik_yok fırlatmayan) | yardımcılar `abonelik_gecerli`, `effective_feature`; deneme hattı `scan/claim/finalize_trial_notification(s)`; `create_subscription_request`; 15 abonelik `admin_*`; platform okuyucuları `admin_create_organization`, `admin_dashboard_stats`, `admin_get_org_usage`, `admin_get_organization`, `admin_list_organizations`, `admin_search_organizations`, `admin_trend_series`; okul yanı `create_organization_with_setup`, `set_consent`, `destek_yazma_bekci`, `get_prereg_form`, `submit_prereg` |
| `abonelik_yazma_bekci` tetikleyicisi | 9 tablo: `announcement_templates`, `announcements`, `attendance`, `class_teachers`, `classes`, `daily_reports`, `events`, `locations`, `user_locations` |
| Politikalar (ölçülen) | `plans_select`, `plans_admin_select`, `plans_abone_select`, `subscriptions_select`, `subscription_requests_select`; `storage.objects` `abonelik_kapisi_insert/update/delete`; B §7.2 f ayrıca `trial_notifications_org_select` sayar (ad deseni ölçüme girmedi; tabloyla düşer) |
| pgTAP fikstürü | 85 dosyada 110 `insert into subscriptions`; abonelik-özel dosyalar 19, 25, 26, 88, 120, 138, 139 (149 → 142) |
| Arayüz | `features/subscription` 10 dosya + 2 rota; `RequireActiveSubscription` 13 kaynak dosyası; `orgFeaturesQueryOptions` 17 dosya; `abonelikMuaf` 3 kaynak + 2 test |
| EF | 22 dosyada iz; 10 EF'te tarih süzgeci (`ef-abonelik-kapisi` sınıfları) + `_shared/rol-mantik.ts` `abonelikKapisiAtlanirMi` |
| Hata sözlüğü | 32 `features/*/messages.ts` |
| `@shared/abonelik` tüketicisi 23 dosya; `@shared/features` 10 dosya |

## Review Focus

1. **Sahte yeşil** (fikstür temizliğinde üyelik satırı da silinir; negatif iddialar boş kümeden geçer) → Y2-4 kabul:
   `grep -rhoE 'insert into (public[.])?memberships' supabase/tests | wc -l` ve `… organizations …` sayıları koşu öncesi =
   sonrası; her pgTAP dosyasında `git diff --numstat` yalnız silme.
2. **Regex fazla siler** (döngü kapı dışındaki satırı yutar) → Y2-2 migration "yalnız-silme eşitliği": eski tanım =
   yeni tanım + silinen bloklar (G105 "yalnız ekleme" denetiminin aynası); nitelik/yorum karşılaştırması her işlevde.
3. **Sabit sınır yanlışlıkla kalkar** (`limit_asildi` toplu 50 / hukuki onay 2) → Y2-2 kabul: `hukuki_onay_ver` ve
   `admin_bulk_*` gövdelerinde `limit_asildi` KALIR (`pg_get_functiondef` grep); ilgili pgTAP iddiaları değişmez.
4. **Bildirim zili "askıya alınmış okul" tespiti** — ölçüm (Y2-1 hazırlığı, 2026-11-12): `use-organization.tsx` askı dalı
   `get_pending_counts` hatasına değil üyelik listesinin boşalmasına dayanır (`RequireOrg` askı ekranı); `get_pending_counts`'un
   dönemsiz kapısı Y2-2'de kalkınca arayüz davranışı değişmez → Y2-2'de yalnız `tests/functions` beklentileri ölçülür, askı dalı Y3'te
   platformla kalkar.
5. **Edge runtime önbelleği** (EF değişti, yerel e2e eskisini koşar) → Fable Y2-2 ve Y2-3 sonrası
   `docker restart supabase_edge_runtime_anaokulu`; e2e kapısı Y2-5'te tam (`db reset` → `test db` → e2e).

---

### Koşu Y2-1: Arayüz kapıları — özellikler daima açık

> **Koşu kaydı (2026-11-12) — KAPANDI, iki koşu, iki commit, devir 0.** `wf_d1f63ded-b7d` YÜKSELTİLDİ (tur 0): Sonnet işi
> ölçütleri karşıladı (109 dosya, +471/−9 496; typecheck 0, lint 0), tek ret nedeni Fable PLAN BOŞLUĞU — Yardım Merkezi kataloğundaki
> `yonetici-abonelik-plan` konusu (`supabase/functions/help-center/icerik/konular-yonetici.ts`) silinen `/settings/abonelik/plan`
> yoluna ve silinen "Talebi Gönder" etiketine işaret ediyordu, `tests/functions/yardim-icerik.test.ts` 2 test kırmızı; dosya kart
> yasağındaydı ve bu planda listelenmemişti → kullanıcı onayı (2026-11-12) → kısım 1 `b36d542a`; Y2-1b `wf_0e0cb559-f9b` KABUL
> (tur 0) → kısım 2 `f15bdec5` (konu silindi 83 → 82; test iddiası muhasebe-yalnız `muhasebe-genel-durum` ile pozitif kontrollü;
> teknik-mimari §11.1 iki hücre; `privacy-api.test.ts` ve `academic-year/tipler.ts` yorumları; ayar grubu açıklaması "Talepler ve
> destek kayıtlarınız."). Opus bölme notu: `formatAbonelikBitisi` 7 platform dosyasında ithal → `features/platform-admin/donem-tarih.ts`'e
> taşındı (Y2-3'te kalkar). **Kabul ölçütü düzeltmeleri:** silinen dosya 10 + 2 + 6 + 2 = 20 (19 aritmetik hataydı); A3 `grep -c
> "RequireOrg"` satır sayımı yorum silmeleriyle 18 → 15 düştü → öğe ölçüsü `element: <RequireOrg />` = 1 + zincir sırası
> (`RequireAuth → MfaChallengeGate → GirisSonrasiKapi → RequireOrg → AppShell`); A5 `can(`/`isOwnerOrAdmin` sayımları → fark tabanlı
> ("+" satırlarında yeni rol/izin koşulu 0); A10 hata eşleme süzgeci yalnız `features/*/messages.ts`; `features.data?.` kalıntısı
> yorumlarda da sayılır. **Kapılar:** kabul betiği 32/32; typecheck 0; lint 0; tam vitest 526/526 dosya (9 939 test); bayraklı build 0;
> yığın `stop` + `start` + `db reset`; e2e ayarlar-yonlendirme + temel-akis + yardim-merkezi 13/13. **Y2-2'ye devredilen 4 düşük
> bulgu:** teknik-mimari §7.2ad konu sayısı (Fable düzeltti: 42 / 82), `konular-yonetici.ts` başlık yorumu, `academic-year/messages.ts`
> `sonuc.kuraGit` yorumu, `tests/routes/settings-support.test.tsx` ölü `/settings/abonelik/plan` rotası. **Ders:** sökümde özellik
> sayfasını anan İÇERİK katalogları (Yardım Merkezi konuları, SSS, e2e metinleri) envantere girer; sayım ölçütleri yorum satırlarını
> da sayar — satır sayımı yerine öğe/sıra ya da fark tabanlı ölçü yazılır.

**Files:**
- Delete: `apps/web/src/features/subscription/` (api.ts, messages.ts, paket-mantik.ts, components/abonelik-ozeti.tsx,
  fiyat-merdiveni.tsx, odeme-adimlari.tsx, paket-icerigi.tsx, sik-sorulanlar.tsx, talep-karti.tsx, talep-olustur-dialog.tsx),
  `apps/web/src/routes/settings/abonelik/plan.tsx`, `apps/web/src/routes/subscription-expired.tsx`
- Modify: `routes/guards.tsx` (`RequireActiveSubscription`, `SUBSCRIPTION_EXEMPT_*` türetmesi kalkar), `routes/router.tsx`,
  `components/layout/app-shell.tsx` (abonelik bandı), `routes/dashboard.tsx` (abonelik şeridi + özellik kapıları),
  `routes/giris-sonrasi-kapi.tsx`, `routes/mfa-gate.tsx`, `routes/portal/teacher.tsx`, `features/settings/ayar-rotalari.ts`
  (plan girdisi ve `abonelikMuaf` bayrağı kalkar; `abonelik` grubu `destek` girdileriyle Y3'e dek kalır — geçiş süresince
  etiket değişmez), `features/settings/ayar-dizini.ts`, `features/dashboard/messages.ts`, `features/fees/api.ts`,
  `features/lottery/api.ts`, `features/help/components/taslak-sekmesi.tsx`, `features/help/components/yan-sutun.tsx`,
  `features/academic-year/components/devir-sihirbazi.tsx`, `routes/children/detail.tsx`, `routes/fees/index.tsx`,
  `routes/fees/plans.tsx`, `routes/fees/receipts.tsx`, `routes/lottery/applications.tsx`, `routes/lottery/basvuru-sihirbazi.tsx`,
  `routes/lottery/draw.tsx`, `routes/lottery/prereg.tsx`, `routes/lottery/results.tsx`, `routes/settings/kayit/on-kayit.tsx`
  (hepsi `apps/web/src/` altında; `orgFeaturesQueryOptions`/`fetchOrgFeatures` tüketimi ve `ozellik_yok` dalları kalkar)
- Modify (test): `tests/routes/guards.test.tsx`, `tests/components/app-shell.test.tsx`, `tests/appshell-lazy-guard.test.ts`,
  `tests/features/ayar-rotalari-bekci.test.ts`, ayar grubu/hub testleri, özellik kapısını taklit eden pano/aidat/kura/çocuk/
  yardım testleri (Opus `grep -rl "orgFeaturesQueryOptions\|fetchOrgFeatures\|ozellik_yok" apps/web/tests` ile listeler),
  `tests/h1-parite-guard.test.ts` ve `tests/design-guard.test.ts` (eşik yalnız ölçüm düşerse, gerekçeyle)
- Delete (test): `tests/routes/settings-subscription.test.tsx`, `tests/routes/subscription-expired.test.tsx`,
  `tests/features/subscription/` (3 dosya), `tests/features/subscription-api.test.ts`
- Delete (e2e): `apps/web/e2e/abonelik.spec.ts`, `apps/web/e2e/abonelik-suresi.spec.ts`; Modify: `e2e/helpers/kurulum.ts`
  (`abonelikBitisiAyarla` ve deneme yorumları), `e2e/ayarlar-yonlendirme.spec.ts` (plan sayfası beklentileri)
- Modify (belge/araç): `docs/route-redirects.md` (`/settings/subscription` satırı, `RequireActiveSubscription`/`abonelikMuaf`
  anlatımı), `apps/web/scripts/buton-tarama.mjs`, `apps/web/scripts/ui-tarama.mjs` (`/settings/abonelik/plan`),
  `teknik-mimari.md` §11 "20 · Abonelik" ve "22 · Abonelik bitti" satırları (kaldırıldı notu)

**Interfaces:** Üretir: `routes/guards.tsx` artık `RequireActiveSubscription` dışa aktarmaz; `ayar-rotalari.ts` `AyarRotasi`
tipinden `abonelikMuaf` alanı kalkar (`abonelikMuafYollar()`/`abonelikMuafOnekler()` silinir); özellik kapısı bulunan her
ekran kapısız dalı çalıştırır (`fees`, `lottery`, `ai`, `development` bayrakları hep açık). Tüketir: yok (sunucu kapıları
yürürlükte kalır; bu koşu tek başına güvenlidir — arka uç hâlâ `abonelik_yok` fırlatabilir, tohum okulu `trialing` 30 gün).

- [ ] **Adım 1 (Fable, taban):** `grep -rln "RequireActiveSubscription\|orgFeaturesQueryOptions\|fetchOrgFeatures\|abonelikMuaf\|subscription-expired" apps/web/src apps/web/tests apps/web/e2e | wc -l` (taban); `cd apps/web && npm run typecheck` 0; tam vitest dosya/test sayısı (taban).
- [ ] **Adım 2 (Sonnet):** silmeler + düzenlemeler; `npx tsc --noEmit` 0; hedefli vitest (değişen test dosyaları) PASS.
- [ ] **Adım 3 (Sonnet):** `npx vitest run tests/h1-parite-guard.test.ts tests/design-guard.test.ts tests/appshell-lazy-guard.test.ts tests/satir-atif-bekcisi.test.ts` PASS (eşik değiştiyse yorumla ölçülen sayı).
- [ ] **Adım 4 (Fable, kabul):** Adım 1 grep = 0; `ls apps/web/src/features/subscription` → yok; tam vitest (arka planda,
  çıkış kodu dosyaya) 0; `npm run build` + `npm run lint` temiz; `npx playwright test e2e/ayarlar-yonlendirme.spec.ts
  e2e/temel-akis.spec.ts` (yerel yığın) PASS.
- [ ] **Adım 5 (Fable):** Commit `feat(abonelik): arayüz abonelik kapıları kaldırıldı — özellikler daima açık, plan ve süre-doldu ekranları silindi (Y2-1)`.

### Koşu Y2-2: SQL ve sunucu programı kapıları — tek migration

> **Koşu kaydı (2026-11-12) — KAPANDI, tek koşu, kabul tur 0, devir 0.** `wf_389de280-efa` (4 ajan, 814 araç çağrısı, 110 dk) →
> commit `17cc3604` (61 dosya: Sonnet-A 32 + Sonnet-B 28 + CLAUDE.md Fable; silinen 4, yeni 1). Migration
> `20261112100000_y2_abonelik_kapilari_sokumu.sql`: döngü A 68 işlev / 68 dönemli blok, B 11 / 11, C 17 / 17 (açık liste hariç —
> karttaki "70 / 26" sayımları açık listeyi dışlamıyordu); 13 işlev açık gövde, 5 işlev literal silme (`cancel_invoice`,
> `enroll_application`, `get_pending_counts`, `record_payment`, `save_fee_plan` gövdeleri `not in` alt sorgu taşıdığından tam gövde
> migration-not-in-guard'a takılırdı); 4 yardımcı + 9 tetikleyici + 3 storage politikası düştü; son denetim yorumsuz gövdede ölçer
> (`set_consent`'in `docs/plans/…` yorumu `\mplans\M`'ye, `save_driver` tarihçe yorumu `abonelik_yok`'a takılır). Katalog: public
> işlev 303 → 299; abonelik tablosuna başvuran tam 26 platform işlevi; `limit_asildi` 8 sabit sınır işlevinde; Y0 dökümüyle fark
> 97 işlev, silinen 930 satır hepsi kapı/sınır/deneme/liste, eklenen yalnız izinli 5. **Kabul (Fable):** typecheck 0 · lint 0 ·
> tam vitest 525 / 9 848 · build 0 · `db reset` 0 + `test db` Files=146 Tests=6947 PASS · edge runtime yeniden başlatma + e2e
> aidat-kalemler / kayit-belgesi-pdf / kura-kabul 3/3 · kabul betiğinin 6 FAIL'i ölçüm tanımından (yorum dahil sayım, `information_schema`
> görünümleri, silinen test dosyalarındaki 2 fikstür, Y2-3'e ait `platform-admin`/`trial-emails` kalıntıları) — hepsi doğrulandı.
> **Kabul edilen sapma (denetçi orta bulgusu):** `destek_yazma_bekci` kara listesinden üç abonelik tablosu adı çıkarıldı; tetikleyici o
> tablolara da bağlı olduğundan açık destek oturumundaki platform yetkilisi Y2-4'te tablolar düşene dek bu tablolara yazabilir
> (yerel-only pencere; plan metnindeki "davranış aynı" cümlesi yanlıştı). **Fable bulguları:** CLAUDE.md damga kuralı 20261112100000 ve
> G105 maddesi aynı commit'te (yapıldı); teknik-mimari §4 G105 eki / §5 / §7 bayat atıflar → Y2-5; `packages/shared/src/features.ts` başlık
> yorumu → Y2-5; `ai-assistant` kalan hak metni (`Number.MAX_SAFE_INTEGER`) → Y3 (EF silinir). **Ders:** kabul betiği ölçütleri yorumsuz
> gövdeyle ve `BASE TABLE` süzgeciyle yazılır; silinen test dosyalarındaki fikstürler sayımı düşürür; kapsam dışı bırakılan dizinlerde
> (platform-admin, trial-emails) kalıntı beklenir — grep yolu daraltılır.

**Files:**
- Create: `supabase/migrations/20261112100000_y2_abonelik_kapilari_sokumu.sql`
- Modify (EF): `supabase/functions/_shared/rol-mantik.ts` (`abonelikKapisiAtlanirMi` ve `subscriptions` sorgusu kalkar),
  `ai-assistant/index.ts` (günlük sınır plan okuması → sınırsız sabit; EF Y3'te silinir), `document-pdf/index.ts`,
  `help-center/index.ts`, `lottery-report/index.ts`, `manage-attendance-alerts/index.ts`, `manage-bulletin-photos/index.ts`,
  `manage-child-documents/index.ts`, `manage-child/index.ts`, `manage-driver-documents/index.ts`, `manage-fees/index.ts`,
  `manage-finance-documents/index.ts`, `manage-guardian-documents/index.ts`, `manage-lottery/sozlesme.ts`,
  `manage-media/index.ts`, `manage-mfa/index.ts`, `manage-payment-receipts/index.ts`, `manage-staff/index.ts`,
  `public-prereg/index.ts` (tarih süzgeci zinciri `.from('subscriptions')…gt('current_period_end')`, `abonelik_yok`/
  `ozellik_yok`/`personel_limiti`/plan `limit_asildi` eşlemeleri kalkar)
- Delete (test): `apps/web/tests/ef-abonelik-kapisi.test.ts`; pgTAP `supabase/tests/database/139_g105_abonelik_suresi.sql`,
  `19_effective_features.sql`, `26_ai_daily_limit.sql`
- Modify (test): `apps/web/tests/functions/*` içinde abonelik kapısı bekleyen testler; `apps/web/tests/hooks/use-organization*`
  (askı tespiti beklentisi); pgTAP dosyalarında `abonelik_yok`/`ozellik_yok`/`personel_limiti`/plan `limit_asildi` bekleyen
  `throws_ok` iddiaları (fikstür ekleri DEĞİL — onlar Y2-4) ve `plan()` değerleri gerekçeyle
- Modify: `teknik-mimari.md` §6 başına "KALDIRILIYOR — Y2-2: SQL ve EF kapıları söküldü" paragrafı (tam yeniden yazım Y2-5)

**Interfaces:** Üretir: migration üç döngü + açık gövdeler + düşürmeler + son denetim. **Döngü 1 (dönemli, 70 işlev):**
G105 `$yeniden$` bloğunun aynası — `pg_proc` taraması `prosrc ~ <kanonik blok regex>`; `regexp_replace(eski, <blok>, '', 'g')`;
sayım kilidi 70 işlev / ölçülen blok sayısı (migration yazılırken `select` ile ölçülür ve sabit yazılır); "yalnız-silme
eşitliği" (`regexp_replace(eski, <blok>, '', 'g') = yeni` ve `yeni !~ 'abonelik'`); `execute`; `to_jsonb(p) - 'prosrc' -
'xmin'` ve `obj_description` değişmedi. **Döngü 2 (kapı-2, 11 işlev):** blok + hemen önceki `-- Kapı 2: abonelik` yorum
satırı. **Döngü 3 (`ozellik_yok`, 26 işlev):** blok + hemen önceki `-- ── Kapı 3: ozellik_yok …` yorum satırı. **Açık
gövdeler:** 12 kanonik dışı + `get_prereg_form`, `submit_prereg` (sessiz `effective_feature` dalı: özellik hep açık) +
`import_staff`, `enroll_application` (plan sınırı: `v_limit` okuması ve `personel_limiti`/`limit_asildi` dalı kalkar;
`kota.kalan` alanı `null` döner) + `create_organization_with_setup` (deneme satırı ekleme kalkar) + `set_consent`,
`destek_yazma_bekci` (abonelik tablosu başvurusu kalkar) — her biri `create or replace function` ile tam gövde (katalogdan;
dosya başında "gövde kaynağı: katalog / Y0 dökümü, sapma: yalnız kapı satırları" notu). **Düşürmeler:** 9 tabloda
`abonelik_yazma_bekci` tetikleyicisi; `drop function public.abonelik_yazma_bekci()`, `effective_feature(uuid, text)`,
`abonelik_gecerli(uuid)`, `abonelik_donemi_gecerli(uuid, timestamptz)`; `drop policy abonelik_kapisi_insert|update|delete
on storage.objects`. **Son denetim (do-block):** `public` şemasında `prosrc ~ 'abonelik_(gecerli|donemi_gecerli|yazma_bekci)|effective_feature\(|ozellik_yok|abonelik_yok'`
olan işlev kümesi BOŞ (değilse `raise exception` ad listesiyle). Geri alma yorumu: "`db reset` ile `20261020130000`
damgasına dönüş; tek tek geri alma `20261006100000` + `20261006110000` dosyalarının geri alma bloklarıdır". Tüketir: Y0
dökümü `fonksiyonlar.sql` (gövde eşitliği kabulü).

- [ ] **Adım 1 (Fable, taban):** `db reset`; ölçüm SQL'i (sayım tablosu yukarıda) → değerler kayıt; `supabase test db`
  149 dosya PASS (taban); `grep -rln "abonelik_yok\|ozellik_yok\|personel_limiti" supabase/tests` sayısı (taban).
- [ ] **Adım 2 (Sonnet-A):** migration yazılır; `npx -y supabase@2.122.0 db reset` (yeni migration koşar — kilitler tutmazsa
  `raise` ile durur); ölçüm SQL'i: kanonik blok 0, `abonelik_yok` fırlatan işlev 0, `effective_feature` çağıran 0,
  `abonelik tablolarına başvuran işlev` = yalnız Y2-3 listesi (deneme hattı 3 + `create_subscription_request` + 15 `admin_*` +
  7 platform okuyucusu = 26).
- [ ] **Adım 3 (Sonnet-B):** EF düzenlemeleri; `npx -y deno@2.9.6 check` her değişen EF 0 hata; `ef-abonelik-kapisi.test.ts`
  silinir; `tests/functions` ve `tests/hooks` düzeltmeleri; `npx tsc --noEmit` 0; hedefli vitest PASS.
- [ ] **Adım 4 (Sonnet-A):** pgTAP: 139/19/26 silinir; kapı bekleyen iddialar kaldırılır (`plan()` gerekçeli); `supabase test
  db` tam → 146 dosya PASS; `pg_get_functiondef('public.hukuki_onay_ver'::regproc)` ve `admin_bulk_*` gövdelerinde
  `limit_asildi` KALIR (grep); `prosrc` içinde `subscriptions` geçen işlev listesi = Adım 2'deki 26 ad.
- [ ] **Adım 5 (Fable, kabul):** Adım 2 ölçümleri yeniden; `supabase test db` 146 PASS; tam vitest 0; build + lint;
  `docker restart supabase_edge_runtime_anaokulu`; `npx playwright test e2e/aidat-kalemler.spec.ts
  e2e/kayit-belgesi-pdf.spec.ts e2e/kura-kabul.spec.ts` (kapısız akışlar) PASS; `git diff --stat` ile dokunulan pgTAP dosyalarında fikstür satırı silinmediği (`insert into subscriptions`
  sayısı 110 kalır).
- [ ] **Adım 6 (Fable):** Commit `feat(abonelik): SQL ve sunucu programı abonelik kapıları tek migration ile söküldü — 95 işlev kapısız, 9 tetikleyici ve 3 storage politikası düştü (Y2-2)`.

### Koşu Y2-3: Platform abonelik yüzeyi ve deneme e-postası hattı

> **Koşu kaydı (2026-11-12) — KAPANDI, tek koşu, kabul tur 1, devir 2.** `wf_ef7e8bfc-024` (7 ajan, 1 364 araç çağrısı, 134 dk) →
> commit `e040076a` (107 dosya: Sonnet-A 33 + Sonnet-B 73 + CLAUDE.md Fable; silinen 31, yeni 3). Migration
> `20261112110000_y2_platform_abonelik_ve_deneme_hatti.sql`: cron işi `unschedule`, 19 `drop function`, 5 `create or replace` + 2
> drop+create+ACL (`admin_list_organizations`, `admin_search_organizations`), son denetim do-block (abonelik tablosuna başvuran işlev 0,
> `admin_*` DEFINER 30 + hepsinde `mfa_gerekli`, cron'da iş yok, 7 okuyucu erişimi). Katalog: public işlev 299 → 280; cron.job 10 → 9;
> 7 okuyucunun Y0 dökümüyle farkı eklenen 2/1/0/1/2/2/2 satır (hepsi izinli: RETURNS TABLE, `not in ('ad','olusturulma')`, audit diff
> `null`, sondaki virgül). Tur 0 denetimi 6 Sonnet bulgusu (1 yüksek: `trial-emails` EF silinince `ef-supabase-js-surum-paritesi`
> tabanı 31 → 30 — kartta EKSİK BEKÇİ; 5 düşük: migration başlık yorumu, `cakisma` yorumları, `api/sentry.ts` "6. kart", A kanıt
> komutları) → tur 1 kabul. **Devirler:** `apps/web/tests/ef-supabase-js-surum-paritesi.test.ts` → Sonnet-A;
> `apps/web/src/features/platform-admin/api/sentry.ts` (yorum) → Sonnet-B. **Kabul (Fable):** betik 59/59 (C8 `settings/abonelik/destek`
> süzgeçli) · `db reset` 0 + `test db` Files=143 Tests=6 593 PASS · tam vitest 519 / 9 614 · lint 0 · build 0 · yığın stop+start (bayat
> edge runtime ortamı) + e2e platform-export / platform-sistem-egilim 2/2. **Plandan sapmalar:** teknik-mimari §11'de `/admin/emails`
> satırı yoktu → 2 satır (3 değil); `appshell-lazy-guard` eşikleri 82/102/10 (silinen rotalar); pgTAP fikstür bekçisi gerçek 143 dosya
> (`veli_portali.sql` dahil) / 166 ekleme, eşikler 140/160. **Fable bulguları (düşük):** C14 "silindi" işareti betik şemasıyla çelişiyor
> (şema `degisenDosyalar`a yalnız yol kabul eder — bu ölçüt bir daha yazılmaz, silmeler `yapilanlar`/`notlar`ta kalır); C8 "0 (yorumlar
> dahil)" karşılanamaz — okul destek rotası `settings/abonelik/destek` (router.tsx 4, buton-tarama.mjs 2 satır) → Y2-5 kalıntı bekçisi
> izin listesi ya da rota adı kararı; `supabase/functions/_shared/jwt-aal.ts` başlık yorumu silinen `trial-emails/index.ts`e satır numaralı
> atıf → Y2-5/Y3; `apps/web/src/features/audit/etiketler.ts` yorumu silinen `/admin/emails`i anıyor → Y2-4; `95_g40_grant_paritesi.sql`
> assert #10 açıklaması silinen `120_g72`yi anıyor → Y2-4. **Süreç notu:** Sonnet-A'nın `supabase/` altı `grep -rn`i yasak
> `supabase/.temp` (start-secrets `docker.env`) içinden tek satır gösterdi (değer kullanılmadı; denetçi okumadı) — kartlara "`supabase/`
> altında grep → `--exclude-dir=.temp`" kuralı; yerel edge runtime ortamındaki bayat `trial-emails` girdisi `supabase stop` + `start`
> ile temizlendi. **Ders:** EF silen koşuda EF sayan bekçiler (`ef-cors-guard`, `ef-supabase-js-surum-paritesi`, `inter-font-bekcisi` …)
> karta yazılır — `grep -rlE "functions/\*/index" apps/web/tests` ile listelenir.

**Files:**
- Create: `supabase/migrations/20261112110000_y2_platform_abonelik_ve_deneme_hatti.sql`
- Delete: `supabase/functions/trial-emails/` (4 dosya), `.github/workflows/trial-emails.yml`, `emails/deneme-bitis.html`,
  `emails/sure-doldu.html`, `apps/web/src/routes/admin/plans.tsx`, `routes/admin/requests.tsx`, `routes/admin/emails.tsx`
  ve bağlı `features/platform-admin/` dosyaları (plan düzenleme iletişim kutusu, talep listesi, deneme e-postası ekranı —
  Opus `grep -rl "plan_code\|subscription\|trial" apps/web/src/features/platform-admin apps/web/src/routes/admin` ile listeler)
- Modify: `supabase/functions/platform-admin/index.ts` (`ACTION_RPC` plan/talep/e-posta/özellik-override eylemleri),
  `platform-admin/export-xlsx.ts` (abonelik sütunları), `supabase/functions/health/index.ts` (`plans` sayımı →
  `organizations`), `supabase/config.toml` (`[functions.trial-emails]` bloğu), `emails/README.md`,
  `apps/web/src/features/platform-admin/messages.ts` (`sistemEkrani.cronIsleri` `scan-trial-notifications` etiketi; abonelik
  metinleri), `features/platform-admin/api.ts` ve ilgili bileşenler (okul listesi/detayı/pano/eğilim: plan, durum, dönem
  sonu alanları kalkar), `features/notifications/satir-katalogu.ts` (deneme bildirimi satırları), `routes/admin/*`
  menü/yönlendirme, `teknik-mimari.md` §11 platform ekranları (3 satır kaldırıldı)
- Delete (test): `apps/web/tests/functions/trial-emails-sablon.test.ts`, platform `plan-duzenle-dialog`, `platform-admin-plans-api`,
  `admin-plans`, `admin-requests`, `admin-emails` testleri; pgTAP `88_g36_talep_merkezi.sql`, `120_g72_deneme_bitis.sql`,
  `138_g103_abonelik_modeli.sql`
- Modify (test): `tests/emails-sablon-paritesi.test.ts` (davet/doğrulama/şifre şablonlarına daralır ya da silinir),
  `tests/platform-sabit-sql-paritesi.test.ts` (`FEATURE_KEYS` yarısı kalkar, `SUPPORT_OPEN_LIMIT` yarısı kalır),
  `tests/cron-etiket-paritesi.test.ts` (iki yön de düşünce yeşil), `tests/pgtap-fikstur-eposta-bekcisi.test.ts` (eşik 145 →
  140, yorumla: 149 − 7 = 142), pgTAP `133_g91_platform_mfa_zorlamasi.sql` (B0/F 45 → 30, `plan()`), `134_g92_g91_devirleri.sql`,
  `95_g40_grant_paritesi.sql` (düşen işlevler listelerde geçiyorsa); e2e `platform-export.spec.ts`,
  `platform-sistem-egilim.spec.ts` (abonelik sütun/eğilim beklentileri)

**Interfaces:** Üretir: migration — `if exists (select 1 from cron.job where jobname = 'scan-trial-notifications') then
perform cron.unschedule('scan-trial-notifications'); end if;` (g72 kalıbı); `drop function` × 19: `scan_trial_notifications`,
`claim_trial_notifications`, `finalize_trial_notification`, `create_subscription_request`, `admin_bulk_change_plan`,
`admin_bulk_extend_subscription`, `admin_bulk_reject_subscription_requests`, `admin_change_plan`, `admin_create_plan`,
`admin_delete_plan`, `admin_extend_subscription`, `admin_list_trial_notifications`, `admin_resolve_subscription_request`,
`admin_retry_trial_notification`, `admin_search_subscription_requests`, `admin_set_feature_override`, `admin_set_plan_active`,
`admin_trial_notification_summary`, `admin_update_plan` (imzalar katalogdan); 7 platform okuyucusu `create or replace` ile
abonelik alanları çıkarılmış tam gövde (`admin_create_organization` deneme satırı eklemez); son denetim: `prosrc` içinde
abonelik tablosu geçen işlev 0. Tüketir: Y2-2 sonrası katalog.

- [ ] **Adım 1 (Fable, taban):** `select count(*) from pg_proc where pronamespace='public'::regnamespace and proname like 'admin_%'` = 45; cron job sayısı 1; `supabase test db` 146 PASS.
- [ ] **Adım 2 (Sonnet-A):** migration + pgTAP 88/120/138 silme + 133/134/95 güncelleme; `db reset`; `admin_%` = 30;
  cron job 0; abonelik tablosu geçen işlev 0; `supabase test db` 143 PASS.
- [ ] **Adım 3 (Sonnet-B):** EF/arayüz/test/CI/e-posta düzenlemeleri; `deno check` platform-admin ve health 0;
  `tsc --noEmit` 0; hedefli vitest + `cron-etiket-paritesi` + `platform-sabit-sql-paritesi` + `pgtap-fikstur-eposta-bekcisi` PASS.
- [ ] **Adım 4 (Fable, kabul):** Adım 2 ölçümleri; tam vitest 0; build + lint; `ls .github/workflows` → `trial-emails.yml`
  yok; `grep -c "trial-emails" supabase/config.toml` = 0; `docker restart supabase_edge_runtime_anaokulu`.
- [ ] **Adım 5 (Fable):** Commit `feat(abonelik): platform abonelik yüzeyi ve deneme e-postası hattı söküldü — 19 işlev, 3 admin ekranı, trial-emails EF/yml/şablonlar (Y2-3)`.

### Koşu Y2-4: Test kurguları ve tabloların düşürülmesi

> **Koşu kaydı (2026-11-12) — KAPANDI, tek koşu, kabul tur 0, devir 0.** `wf_9165bcf9-910` (4 ajan, 765 araç çağrısı, 88 dk) →
> commit `4cbbece7` (102 dosya: Sonnet-A 91 + Sonnet-B 10 + CLAUDE.md Fable; silinen 1, yeni 1; +494 / −999). Migration
> `20261112120000_y2_abonelik_tablolari_dusurme.sql`: ön denetim (a)–(d) `raise` kilitli; `plans_abone_select` politikası önce düşer
> (`plans` üstündedir ama `subscriptions`'ı okur — RESTRICT kipte ayrı `drop table subscriptions` bağımlılık hatası verirdi; kartta
> yoktu, Opus bölme ölçümü buldu) + dört `drop table`; `admin_audit_actions()` 40 → 28 (katalog sırası); son denetim (a)–(f).
> Katalog: BASE TABLE 90 → 86; anon tablo hakkı 1 → 0; authenticated SELECT'siz tablo 11 → 10; public işlev 280 değişmedi. pgTAP:
> 97 fikstür / 81 dosya + 4 plans + 5 talep + 7 güncelleme/silme (kartta 4; `24`de 2, `87` ve `92`de birer tane daha) + 8 iddia
> dosyası; `25_subscriptions_select_genisletme.sql` silindi; 6 sayım dosyası 28; `95_g40` GRUP 2 + #10; `100_g43_p4`te talep
> yığınını saran rol geçişi üçlüsü de kalktı (davranış eşdeğer; beyan edilmemişti, denetçi doğruladı). **Kabul (Fable):** betik 51/51
> (iki ölçüm biçimi düzeltildi) · `db reset` 0 + `test db` Files=142 Tests=6 573 PASS · tam vitest 519 / 9 616 · lint 0 · build 0 ·
> edge runtime yeniden başlatma + e2e platform-export / platform-sistem-egilim 2/2. **Plandan sapmalar (Opus sayı düzeltmeleri):**
> kilitler 168 / 153 / 167 → 167 / 152 / 166 (silinen `25_` birer üyelik / okul / kullanıcı fikstürü taşıyordu); AUDIT_ACTIONS 146 → 134
> (kartta sayı yoktu), §7.2c listesi 146 → 134; `plans\b` / `plan\.` desenleri `fee_plans` / `fee_plan.*` satırlarına takılıyordu → `\b`
> sınırı; `95_g40` 1. satırdaki `docs/plans/` yolu ve tarihçe yorumlarındaki "40" süzülür. **Fable bulguları (düşük, 5):** CLAUDE.md damga
> kuralı `20261112120000` (yapıldı); plan ölçüt kusurları (yukarıda); `pgtap-fikstur-eposta-bekcisi` başlık yorumu bayat (143 / 166 →
> 142 / 165; eşikler tutar) → Y2-5; teknik-mimari §6.3 silinen `25_` dosyasına atıf → Y2-5; rapor biçimi (A "72 ekleme" yazdı, gerçek 97;
> kısaltılmış komutlar; B'de `echo exit` eksik) — depo içeriğini etkilemedi. **Ders:** silinecek test dosyasının TÜM fikstür türleri
> kilit sayılarından düşülür; `\b` sınırı olmadan `plan` / `plans` deseni aidat planına takılır.

> **Y2-2'den not:** `destek_yazma_bekci` tetikleyicisi dört abonelik tablosuna da bağlıdır; tablolar düşünce tetikleyici onlarla düşer
> (ayrı `drop trigger` gerekmez). Y2-2'de kara listeden çıkarılan üç tablo adı bu koşuyla anlamını yitirir. Fikstür tabanı Y2-2 sonrası
> 108 `insert into subscriptions` (silinen 139/19/26 dosyalarındaki 2 ekleme düştü).

> **Y2-3'ten not:** `anon`'un `public` şemasında tablo SELECT hakkı yalnız `plans`tadır (G40 bekçisi `95_g40` tablo listesi + anon
> iddiaları; `health` EF artık service istemcisiyle `organizations` sayıyor) — `plans` düşünce `95_g40`ın anon/`plans` satırları ve
> assert #10'un silinen `120_g72` atfı birlikte düzeltilir. `apps/web/src/features/audit/etiketler.ts` `trial_email.retried` yorumu
> silinen `/admin/emails`i anıyor (12 anahtarla birlikte kalkar). Fikstür tabanı Y2-3 sonrası 97 `insert into subscriptions` (silinen
> 120/138 dosyalarındaki 11 ekleme düştü); pgTAP 142 dosya + `veli_portali.sql` = Files=143; `plans_abone_select` ve
> `trial_notifications_org_select` politikaları tabloyla düşer. Katalogda abonelik tablosuna başvuran işlev 0 (Y2-3 son denetimi).

**Files:**
- Create: `supabase/migrations/20261112120000_y2_abonelik_tablolari_dusurme.sql`
- Modify: 85 pgTAP dosyası (`supabase/tests/database/*.sql`, `supabase/tests/veli_portali.sql` dahil; yalnız `insert into
  subscriptions …` ifadeleri ve onlara ait yorum satırları), `supabase/seed.sql` (CRLF; abonelik ekleme bloğu ve yorumu),
  `apps/web/e2e/helpers/kurulum.ts` (deneme aboneliği yorumları), `supabase/perf/g59_uyum_olcum.sql`,
  `g60_audit_kapsam_olcum.sql`, `g64_import_olcum.sql`, `g65_roster_olcum.sql` (abonelik ekleri),
  `packages/shared/src/audit-actions.ts` (12 abonelik/plan/deneme anahtarı), `apps/web/src/features/audit/etiketler.ts`,
  `teknik-mimari.md` §7.1 (dört tablo "KALDIRILDI (Y2-4)"), §7.2c (12 anahtar), pgTAP `95_g40_grant_paritesi.sql`
  (tablo/sequence listeleri), `supabase/tests/database/25_subscriptions_select_genisletme.sql` silinir
- Modify (test): `apps/web/tests/shared/audit-actions.test.ts`, `tests/audit-katalog-dokuman-paritesi.test.ts`,
  `tests/shared/platform-audit-actions.test.ts`; SQL'de anahtar kataloğu varsa (`admin_audit_actions()` dizisi) migration'da güncellenir

**Interfaces:** Üretir: migration — ön denetim do-block (`public` işlevlerinde `prosrc ~ '\m(subscriptions|plans|subscription_requests|trial_notifications)\M'`
sayısı 0, değilse `raise`); `drop table public.trial_notifications; drop table public.subscription_requests; drop table
public.subscriptions; drop table public.plans;` (politikalar, indeks `subscription_requests_tek_pending`, `set_updated_at`
tetikleyicisi, kolon grant'ları tabloyla düşer); `audit_log` anahtar kataloğu SQL'deyse güncelleme. `audit-actions.ts`'ten
çıkan anahtarlar: `subscription.upgrade_requested`, `subscription.extended`, `subscription.plan_changed`,
`subscription_request.created`, `subscription_request.resolved`, `trial_email.retried` + plan/özellik-override anahtarları
(dosyadan ölçülür; toplam 12). Tüketir: Y2-3 sonrası katalog (okuyucu 0).

- [ ] **Adım 1 (Fable, taban):** `grep -rhoE 'insert into (public[.])?subscriptions' supabase/tests | wc -l` = 110;
  `… memberships …` ve `… organizations …` sayıları (kilit); `select count(*) from information_schema.tables where
  table_schema='public'` = 90; `.claude/araclar/buyuk-tohum.sql` ve `zengin-tohum.sql` abonelik satırları Fable tarafından
  çıkarıldı (ayrı `chore` commit'i, bu koşudan ÖNCE).
- [ ] **Adım 2 (Sonnet-A):** 85 pgTAP + perf dosyaları; `git diff --numstat` her dosyada yalnız silme; `plan()` değişmez;
  `supabase test db` tam PASS (142 dosya).
- [ ] **Adım 3 (Sonnet-B):** migration + seed + kurulum.ts + audit kataloğu + teknik-mimari §7.1/§7.2c + parite testleri;
  `db reset` hatasız (ön denetim geçer, tohum koşar); tablo sayısı 86; `tsc --noEmit` 0; `npx vitest run tests/shared/audit-actions.test.ts tests/audit-katalog-dokuman-paritesi.test.ts tests/shared/platform-audit-actions.test.ts` PASS.
- [ ] **Adım 4 (Fable, kabul):** Adım 1 sayımları: subscriptions 0, memberships/organizations değişmedi; tablo 86;
  `supabase test db` 142 PASS; tam vitest 0; build + lint.
- [ ] **Adım 5 (Fable):** Commit `refactor(abonelik): abonelik tabloları düşürüldü, 85 pgTAP dosyasındaki 110 fikstür ve tohum/ölçüm ekleri temizlendi, işlem kaydı kataloğundan 12 anahtar çıktı (Y2-4)`.

### Koşu Y2-5: Ortak paket, hata sözlükleri, belgeler ve kalıntı bekçisi

> **Y2-2'den devredilen düşük bulgular:** `teknik-mimari.md` §4 "G105 eki" paragrafı ve tablo satırı ("13 RPC-içi yardımcı (GRUP 6)"
> artık 12; `abonelik_yazma_bekci` EXECUTE anlatımı; `139_g105` A10–A18 atfı), §5 (`RequireActiveSubscription`, `abonelikKapisiAtlanirMi`),
> §7 (`hasActiveSubscription`/`commonGate`, `abonelikKapisiAtlanirMi` sarmalı) bayat atıfları §6 ile birlikte yeniden yazılır;
> `packages/shared/src/features.ts` zaten silinir (başlık yorumu `effective_feature` / `isAiEnabled`'ı anıyordu).

> **Y2-3'ten devredilenler:** `supabase/functions/_shared/jwt-aal.ts` başlık yorumu silinen `trial-emails/index.ts`e satır numaralı
> atıf taşıyor (G107 — işaret ya da silme; `_shared` Y3'te de değişir). Okul destek rotası `/settings/abonelik/destek` (`router.tsx`,
> `scripts/buton-tarama.mjs`, ilgili e2e) kalıntı bekçisinin `abonelik` sözcüğüne takılır — izin listesi ya da rota yeniden
> adlandırma kararı KULLANICIYA sorulur. README'lerdeki "Menü 11 öğe", Talepler/Paketler/E-postalar anmaları; teknik-mimari §7.2ab
> (`trial-emails`), §11 #23/#23a/#23b/#23i/#23j abonelik anmaları ve §4.2 `admin_*` sayımları bu koşuda yeniden yazılır.

> **Y2-4'ten devredilenler:** `apps/web/tests/pgtap-fikstur-eposta-bekcisi.test.ts` başlık yorumu (gerçek 142 dosya / 165 ekleme);
> teknik-mimari §6.3'teki silinen `25_subscriptions_select_genisletme.sql` atfı; `apps/web/tests/shared/audit-actions.test.ts`
> `Y2_DUSURULEN_URETICI_ANAHTARLARI` sabiti kalıntı bekçisinin izin listesine (tarihçe istisnası — eski migration metinleri düşen
> üreticileri taşır); §7.2c anlatı paragrafları (`subscription.*` tarihçesi), §4.2 / §4.6 metinleri; `docs/route-redirects.md`
> abonelik satırları. Katalog durumu: BASE TABLE 86, public işlev 280, abonelik tablosu YOK, `admin_audit_actions()` 28.

> **Koşu kaydı Y2-5a (2026-11-12) — KOD YARISI KAPANDI, tek koşu (bir yeniden başlatma), kabul tur 0, devir 0.** Fable bölümlemesi:
> Y2-5a kod + kalıntı bekçisi (bu kayıt), Y2-5b belgeler (ayrı kart). **K-YW-55 (kullanıcı kararı, AskUserQuestion): destek rotası (b)
> tam yeniden adlandırma** — `/settings/abonelik/destek` → `/settings/destek` (detay `:id`), ayar grubu slug'ı `abonelik` → `destek`,
> dizin `routes/settings/destek/`, görünen etiket "Destek" (Fable (a) "yalnız etiket" önermişti). İlk koşu `wf_f7d397a2-110` Opus
> bölme ajanında haftalık limite takıldı (13:05, hiçbir ajan çalışmadı, ağaç temiz); kullanıcı limiti yeniledi, aynı args ile
> `wf_dc4a33c9-7f5` (4 ajan, 861 araç çağrısı, 86 dk) → commit `0af3153b` (114 git girdisi = 116 yol: Sonnet-A 75 + Sonnet-B 40 +
> CLAUDE.md Fable; 2 taşıma, 4 silme, 2 yeni; +990 / −658). Opus bölme ekseni tsc bağımlılık kümeleri (hata anahtarı / PermissionKey /
> `iceAktarKilidi` tüketicileri A'da, SayfaKimligi / GrupSlug tüketicileri B'de); `help-center/icerik/konular-yonetici.ts` B'ye alındı
> (`yardim-icerik.test.ts` her `ekran.yol`u `AYAR_ROTALARI` ile birlikte ölçer). Migration `20261112130000_y2_org_subscription_izni.sql`:
> `role_can` katalog gövdesi EKSİ `org.subscription` satırı (Y0 dökümüyle diff tek satır; ACL/nitelikler korundu; son denetim); public
> işlev 280. pgTAP: 43 plan 29 → 28; 08/110/118 dizeleri nötr; `test db` Files=142 / 6 573 → 6 572 PASS. Ortak paket: `abonelik.ts` +
> `features.ts` + 2 test silindi; `permissions.ts` izni kalktı. 30 `messages.ts`: 42 girdi + 25 eşleme + `OZELLIK_YOK_ACIKLAMA` + kota
> dalları (`iceAktarKilidi` `kalan` parametresi kalktı; `_kalan` ESLint after-used'a takılırdı). Görünen metinler kartta yazıldığı gibi.
> Yeni bekçi `abonelik-kalinti-bekcisi.test.ts`: 19 gerekçeli izin girdisi (kartın 5'ine ek: use-session testleri ×2,
> `platform-audit-actions.test.ts`, `admin-organizations.test.tsx`; `features/finance/**` temizlik sonrası 0 eşleşme taşıyacağı için
> listede YOK), kırmızı-önce öz-test 5, istisna deseni yok. 22 vitest dosyasında hata kodu iddiaları (kart 19 demişti: `cocuk_limiti`
> taşıyan children-form / children-import / use-ice-aktar.test + dogrula.test "kota" + lottery-results + on-kayit-form başlığı);
> vitest 519 → 518. **Kabul (Fable):** betik 65/65 · tam vitest 518 / 9 609 · lint 0 · bayraklı build 0 · `db reset` 0 + `test db`
> 142 / 6 572 PASS · edge runtime yeniden · e2e temel-akis + ayarlar-yonlendirme + destek-gecmis-aski 4/4 · CLAUDE.md (G105 maddesi
> kalktı, damga `20261112130000`) + satır-atıf bekçisi 116. **Bölme Opus'unun üç ölçüt düzeltmesi (kabul betiğine işlendi):** (1) C5
> "TABLO 18 / LITERAL 2 DEĞİŞMEZ" karar (b) ile karşılanamaz — `/settings/destek` `grupRotasi('destek')` ile aynı adres, `grupKokleri()`
> hesabim emsalinde dışlar → grup kökü 4 → 3, TABLO 18 → 17 (LITERAL 2, personel 11, herkes 1 aynı; `docs/route-redirects.md` 17 / 3;
> eski grup kökü `/settings/abonelik` de yönlendirilmez) — **kabul ölçütü + YASAK değişikliği, kullanıcı onayına taşındı**; (2) C4
> `limit_asildi` 3 → 2 dosya: lottery girdisi ("abonelik planınızı yükseltin") sabit sınır değil plan kaynaklı ölü eşlemeydi (üretici:
> EF 0, katalogda yalnız 5 destek/admin/hukuki işlevi) ve onaylı plan "plan kaynaklı `limit_asildi` eşlemeleri kalkar" diyor; (3) C2
> plan-diff 2 → 4 satır: 110'daki `select plan(57)` satırının YORUMU `abonelik_bitis` taşıyordu; plan DEĞERİ yalnız 43'te değişti.
> **Fable bulguları (7; 2 orta / 5 düşük):** (orta-1) TABLO 18 → 17 ölçüt değişikliği — kullanıcıya; (orta-2) PLAN BOŞLUĞU: bekçi
> globları kapsam dışı 10 dosyada yorum dışı abonelik dizesi buldu — 9 pgTAP (70, 81, 84, 91, 94, 95, 98, 129, 136; iddia açıklaması /
> fikstür değeri, bazıları yanıltıcı: 84 "pro plana yukseltilince", 81/136 "KAPI 2 pozitif ikizi — abonelik") + `supabase/perf/
> g60_audit_kapsam_olcum.sql`; kart yalnız 08/110/118'i saymıştı → bekçi izin listesine "sonraki koşuda temizlenir" gerekçesiyle
> girdiler; sözleşme 5 "Y2-5b bekçiyi DEĞİŞTİRMEZ" diyordu → **Fable kararı: Y2-5b kartı iki yarım olur (A: 10 dosya + bekçiden 10 izin
> girdisi; B: belgeler), kullanıcı onayıyla**; (düşük) lottery `limit_asildi` ölçütü; 110 plan-diff ölçütü (ayrıca iddia 52 `sirala=
> bilinmeyen` iddia 53 ile aynı değeri sınar — tekrar zararsız); CLAUDE.md damga + G105 (yapıldı); bekçinin gelecek aşama bağımlılığı
> (Y3 `admin-organizations.test.tsx` silinince izin girdisi düşer, Y8 `.github/workflows` kalkınca kapsam tabanı + normalleştirme
> iddiası, Y10 `legal/metinler.ts` yeniden yazılınca izin bayatlar → yol haritası Y3/Y8/Y10 notları); "Destek › Destek" konum metni
> (grup + sayfa adı aynı; Y3 destek modülünü siler → değişiklik önerilmez, kullanıcıya bilgi). **Bilinen düşük Sonnet bulguları (tur
> açılmadı, Y2-5b'ye):** `children/messages.ts` `aidat_vade_gerekli` yorumu "use-ice-aktar.ts:iceAktarKilidi 4. parametre" bayat
> (gerçek: `dogrula.ts` 3. parametre `vadeGerekli`); bekçi `/abonelik/i` Türkçe büyük İ'yi yakalamıyor ("ABONELİK", "DENEME SÜRESİ" —
> `toLocaleLowerCase('tr')` + öz-test); `ayarlar-yonlendirme.spec.ts` başlık yorumu bayat ("destek çiftleri aynen durur"); C10 kanıt
> biçimi aksaklıkları (iki Sonnet; iddialar denetçide yeniden üretildi). **Kapsam dışı (bölme Opus'u, Y2-5b'ye):**
> `packages/shared/src/lottery.ts` yorumu silinen `features.ts`e atıf; `istanbulGunSonuIso` (date-utils) yalnız testlerde çağrılıyor
> (ölü kod); `98_g41_akis_b.sql` iki yorumu `permissions.ts:30` satır atfı taşıyor (A'nın düzenlemesiyle kaydı; SQL satır-atıf
> bekçisinin kapsamında değil); README / teknik-mimari `settings/abonelik` 21 satır; src yorumları hâlâ `abonelik_yok` vb. anıyor
> (assistant / development / distribution / guardians / locations api, gelisim-sekmesi, hesaplar.tsx — bekçi yorumları ayıklar).
> **Dersler (kart-yazim-olcumleri):** rota kararı sayısal ölçütü kaydırır — kullanıcı kararı alındıktan sonra o karara bağlı her
> sayı (TABLO 18) yeniden hesaplanır, "DEĞİŞMEZ" yasağı karara göre yazılır; bekçi globlarının kapsadığı HER dosya türünde kalıntı
> kart yazılmadan ölçülür (pgTAP 9 + perf 1 kaçtı); "sabit sınır / plan kaynaklı" ayrımı üreticisiyle (katalog `prosrc` + EF grep)
> ölçülür, metinle değil.

> **Koşu kaydı Y2-5b (2026-11-12) — BELGE YARISI KAPANDI, tek koşu, kabul tur 0, devir 0.** Kullanıcı onayları (AskUserQuestion,
> 4/4): TABLO 18 → 17 ölçüt değişikliği; Y2-5b iki yarım (A kod/test + B belgeler, tek koşu); "Destek › Destek" konum metni olduğu gibi
> (Y3 siler); kart. `wf_e3c2b470-ddf` (4 ajan, 722 araç çağrısı, 83 dk) → commit `2a808946` (49 dosya; +273 / −864). **A (46 dosya):**
> 9 pgTAP + 1 perf dosyasında yorum dışı abonelik dizeleri nötr (iddia açıklaması / fikstür; `select plan(` ve iddia çağrıları
> değişmedi; perf döngüsü `subscription.extended` → `org.created`, entity `organization`); bekçi izin listesi 19 → 9 (`PGTAP_GEREKCESI`
> kalktı), eşleştirme "satır VEYA `toLocaleLowerCase('tr')`" (Türkçe İ yakalanır; yalnız tr-küçültme ASCII I'yı `ı`ya çevirip
> `OZELLIK_YOK` gibi yazımları kaçırırdı — Opus bulgusu, öz-teste regresyon iddiası), öz-test 5 → 6, mutasyon kanıtı (81_g30 geri
> yazılınca kırmızı, md5 aynı); G107: `98_g41_akis_b.sql` ×2 → `PERMISSIONS['lottery.manage']`, `_shared/jwt-aal.ts` başlığı
> (çağıranlar manage-mfa / manage-support / platform-admin), `pgtap-fikstur-eposta-bekcisi` aritmetiği kalktı (eşikler 140 / 160
> aynı); ölü `istanbulGunSonuIso` + testi silindi (518 dosya aynı); 30 bayat yorum hedefi (tek kod değişikliği `dogrulama.test.tsx`
> anahtar/değer). **B (3 dosya):** README.md / README.en.md 13'er değişiklik (TOC, "Destek ve hesabım", menü 11 → 8 öğe, okul detayı
> 4 sekme, rol tablosu, "Abonelik ve paketler" bölümü silindi → `^## ` 16 / 16, TOC 15 / 15; tek sapma: açık adımlarda virgül dilbilgisi
> için korundu); teknik-mimari §6 466 → 17 satır KALDIRILDI özeti (6.x alt başlığı yok), §7.2ab 41 → 6, canlı bölümlerde 115 araç satırı
> + Opus'un araç-dışı satırları (§5.1 platform_admin, §11.1 #23i) bugünkü gerçeğe ya da Y2 işaretli tarihçeye, 17 tarihli alt bölüme
> tek `> **Y2 (2026-11-12):**` notu (gövdeler bayt düzeyinde aynı; 7.2c notu 274 karakter, `Katalog:` yok), §19–§20 333 satır ve §1 Y2
> satırı aynı; araç `CANLI=0 TARIHLI_EKSIK=0 B6=17 B6_BASLIK=1 AB=6 AB_KALDIRILDI=1 S19_DEGISTI=0`. **Bölme Opus'unun ölçüt
> düzeltmeleri (kabul betiğine işlendi, kullanıcıya raporlandı):** (1) 98_g41_akis_c `(abonelik yok)` → fikstür 0, üç yorum kalır (biri
> `select plan(101);` satırında); (2) perf başlık yorumundaki anahtar listesi de güncellendi (tarihçe notu); (3) genel süpürme komutu 2
> verir (`tests/routes/admin-organizations.test.tsx` Y3 yüzeyi + `tests/shared/audit-actions.test.ts` G36 tarihçesi — süzgeç dışı),
> genişletilmiş süzgeçle 0; (4) okul detayı 3 → 4 sekme (`detail.tsx` 4 `TabsTrigger`: Özet / Kullanıcılar / İşlem Geçmişi / Kullanım —
> plan `islemGecmisi`yi kaçırmıştı); (5) §5.1 admin satırı "SQL matrisinde 31 anahtarın 30'u özdeş" (TS 32 — `summaries.view` yalnız
> TS'de); (6) aracın "18 tarihli alt bölüm" listesi 7.2ab'yi de sayıyordu → 17 not + 7.2ab özeti; (7) §6 özeti "19 `admin_*`" → 15
> abonelik `admin_*` + scan/claim/finalize + `create_subscription_request`; (8) Türkçe İ çözümü yukarıda; (9) 95 iddia metni "4 tablo
> dustu, bu liste 11 -> 10"; (10) C4 grep'e `--exclude-dir=node_modules`; (11) B kartına araç-dışı satırlar (§5.1 platform_admin "45 aal2
> kapılı" → 30, #23i Eğilimler); (12) tam vitest beklentisi 9 609 → 9 597. **Kabul (Fable):** betik 106/106 · tam vitest 518 / 9 597 ·
> lint 0 · bayraklı build 0 · `test db` 142 / 6 572 PASS · satır-atıf bekçisi (denetçi: belge bekçileri 118 / 118). **Denetçi bulguları
> (tur açılmadı; kabul):** (orta, B) §5.1 admin satırı "bugün yalnız `org.audit`" §5.1.1'deki matris dışı üç literal kapıyı dışarıda
> bırakıyordu; (düşük, B) canlı bölümlerde aracın kalıbına girmeyen 4 bayat ifade (§11.2 #18 "personel limiti kontrol edilir", §5.2 "`ai`
> paket bayrağı AYNEN", §5.2 "tüm paketlerde", §10.2 imleçli liste "Talepler") — **ikisi de Y2 kapanış kaydı commit'inde Fable belge
> düzeltmesiyle giderildi** (belge metni, proje kodu değil; denetçinin önerdiği biçim); (düşük, Fable) C10 kanıt biçimi (çoğu komutta
> `; echo "exit=$?"` yok; B'nin taban kanıtı `tail -n 3` ile kırpılmış — değerlerin hepsi denetçide yeniden üretildi); (düşük, Fable)
> ölçüm aracı kör noktaları (DAR "personel limiti" boşluklu yazımı, "paket bayrağı", "paketlerde", "Talepler"i görmez; HARIC §7.2y
> `…/paketler/…` veri paketi yolunu dışlamaz → B 7.2y notunu şablondan sapıp doğru yazdı). **Kapsam dışı gözlemler (Y3 kartlarına /
> ilgili koşuya):** `features/lottery/api.ts` "YETKİ/ABONELİK/ÖZELLİK kapıları" yorumu ve `98_g41_akis_a.sql` "Org B98: ABONELİK YOK"
> yorumu bayat; `98_g41_akis_c.sql` iki tarihçe yorumu fikstürü hâlâ "(abonelik yok)" diye anar, `'Okul C1y (starter)'` paket adı
> kalıntısı; `import_children` hâlâ `aidat_ozellik_kapali` üretiyor + `use-ice-aktar.ts` `aidatOzellikKapali` dalı +
> `ogrenci-ice-aktar.spec.ts` yorumu (ölü dal adayı); perf CASE'inde `'organization'` dalı iki kez (işlevsiz tekrar); `save_driver`
> gövdesinde tarihçe yorumu `abonelik_yok`; §11.1 #18d "owner'da 5 kart / 11 sayfa satırı" (tarihli revizyon, bırakıldı); §5.4 "66
> tablo" (bugün 82) ve §18 "ÜÇ KAPI / §6.4" Fable kapanış kaydında düzeltildi. **Dersler (kart-yazim-olcumleri):** bekçi mantığının
> kopyasıyla ölçülen hedef listesi kartta birebir tuttu (Opus aynı yöntemle doğruladı); satır numarasıyla verilen belge hedefleri
> Sonnet'e "metin eşleşmesiyle çalış" notuyla gider (numaralar HEAD'e göredir, düzenleme sırasında kayar); yalnız tr-küçültme ASCII I
> tuzağı (I → ı); ölçüm aracının DAR kalıbına boşluklu yazım varyantları ve silinen ekran adları, HARIC'e veri paketi yolları eklenir;
> "N tarihli alt bölüm" sayısı aracın listesinden özetlenecek bölümler düşülerek yazılır; C10 kanıt biçimi betikle zorlanmıyor —
> aday iyileştirme (`fable-opus-sonnet.js` rapor şemasında `komut` sonu `echo "exit=$?"` denetimi; önce `betik-sinama` ile).

**Files:**
- Delete: `packages/shared/src/abonelik.ts`, `packages/shared/src/features.ts`, `apps/web/tests/shared/abonelik.test.ts`,
  `apps/web/tests/shared/features.test.ts`
- Modify: `packages/shared/src/permissions.ts` (`'org.subscription'` satırı ve yorumu), `apps/web/tests/shared/permissions*.test.ts`,
  `tests/shared/permissions-bekci.test.ts`; 32 `apps/web/src/features/*/messages.ts` (`abonelik_yok`, `ozellik_yok`,
  `personel_limiti`, plan kaynaklı `limit_asildi` eşlemeleri — sabit sınırlı `limit_asildi` eşlemeleri KALIR);
  `tests/shared/ortak-hata-eslemesi.test.ts`; `@shared/abonelik` ve `@shared/features` kalan tüketicileri (Y2-1…4'ten artan;
  Opus grep ile listeler); `README.md`, `README.en.md` ("Abonelik ve paketler" bölümü kalkar; roller/özellik tablolarındaki
  abonelik sütunları); `teknik-mimari.md` §6 (tam yeniden yazım: "Abonelik modeli KALDIRILDI — Y2, tarih; tarihçe §19 ve
  `docs/superpowers/specs/2026-11-08-yerel-windows-arastirma/b-…` §6"; eski içerik silinir), §19 Y2 kapanış satırı;
  `CLAUDE.md` "(G105, 2026-10-06)" maddesi kaldırılır; `docs/route-redirects.md` kalan abonelik satırları
- Create: `apps/web/tests/abonelik-kalinti-bekcisi.test.ts`

**Interfaces:** Üretir: bekçi — `import.meta.glob` ile `../src/**/*.{ts,tsx}`, `../tests/**/*.{ts,tsx}` (kendisi hariç),
`../e2e/**/*.ts`, `../../../packages/shared/src/**/*.ts`, `../../../supabase/functions/**/*.ts`, `../../../supabase/tests/**/*.sql`,
`../../../supabase/seed.sql`, `../../../supabase/perf/*.sql`, `../../../.github/workflows/*.yml`, `../../../supabase/config.toml`
(migration'lar HARİÇ — geçmiş); yorumlar ayıklanır (`//`, `/* */`, `--`, `#`); sözcük kümesi (B §7.1 aracından): `abonelik`,
`subscription`, `billing_period`, `fetchOrgFeatures`, `effective_feature`, `current_period`, `ai_daily_limit`,
`feature_override`, `trialing`, `ozellik_yok`, `personel_limiti`, `plan_code`, `trial-emails`, `trial_notification`; izin
listesi (dosya + gerekçe): `src/hooks/use-session*.tsx` (supabase-js `subscription` nesnesi), `packages/shared/src/finance.ts`
("Abonelik" gider kategorisi etiketi), `src/features/legal/metinler.ts` (Y10'a dek), `src/features/finance/**` yalnız
`'Abonelik'` etiket dizesi; iddia: eşleşme 0 (`toBe(0)`), ve kırmızı-önce öz-testi: sahte içerikte sözcük → yakalanır;
`describe`/`it` başlıklarında satır numarası yok.

- [ ] **Adım 1 (Fable, taban):** `grep -rliE "abonelik|subscription|effective_feature|ozellik_yok|plan_code" apps/web/src apps/web/tests apps/web/e2e packages/shared/src supabase/functions supabase/tests | wc -l` (taban); `grep -c "G105, 2026-10-06" CLAUDE.md` = 1.
- [ ] **Adım 2 (Sonnet-A):** ortak paket silmeleri, permissions, tüketiciler, hata sözlükleri; `tsc --noEmit` 0; hedefli vitest PASS.
- [ ] **Adım 3 (Sonnet-B):** bekçi yazılır (önce kırmızı: Adım 2'den önceki ağaçta en az 1 eşleşme; sonra yeşil), README'ler,
  teknik-mimari §6/§19, CLAUDE.md, route-redirects; `npx vitest run tests/abonelik-kalinti-bekcisi.test.ts tests/satir-atif-bekcisi.test.ts tests/design-guard.test.ts` PASS.
- [ ] **Adım 4 (Fable, kabul):** bekçi PASS; `grep -c "G105, 2026-10-06" CLAUDE.md` = 0; tam vitest 0; build + lint;
  **e2e tüm spec kapısı:** `db reset` → `supabase test db` 142 PASS → `docker restart supabase_edge_runtime_anaokulu` →
  `npx playwright test` (kalan spec'lerin tamamı) PASS; `npm run ui:dugme` temiz.
- [ ] **Adım 5 (Fable):** Commit `refactor(abonelik): ortak paket, hata sözlükleri ve belgeler abonelikten arındırıldı; abonelik kalıntı bekçisi eklendi; CLAUDE.md G105 kuralı kaldırıldı (Y2-5)`.

### Y2 kapanışı (Fable)

> **Y2 kapanış kaydı (2026-11-12):** yedi koşu (plan beş demişti: Y2-1 yükseltme sonrası Y2-1b; Y2-5 kullanıcı onayıyla 5a / 5b),
> 7 kod + 7 belge commit'i (`b36d542a` … `2a808946` + bu kapanış kaydı), devir 2 (Y2-3), yükseltme 1 (Y2-1); Fable bulguları her koşuda
> derslere işlendi. Katalog sonu: BASE TABLE 86 / public işlev 280 / `admin_audit_actions()` 28 / `role_can` 31 anahtar / aal2 kapılı
> `admin_*` 30 / cron 9. Bekçi `apps/web/tests/abonelik-kalinti-bekcisi.test.ts` 9 izin girdisi (Y3 `admin-organizations.test.tsx`, Y8
> `.github/workflows`, Y10 `legal/metinler.ts` bağımlılıkları yol haritasında). teknik-mimari §19 Y2 satırı + §1 ✅ + yol haritası §6 +
> CLAUDE.md takvim satırı ("G105 … Y2'de kalktı") bu commit'te; denetçinin tur açmadığı iki belge bulgusu ve iki kapsam dışı belge
> gözlemi aynı commit'te Fable belge düzeltmesi. Push + `ci` + `saas-e2e` dispatch sonucu hafıza `yerel-windows-gecisi` kaydında; Y3
> planı `writing-plans` ile sonraki adım.

- [x] Yol haritası §6 ilerleme satırı (koşu sayısı, commit'ler, devirler, Fable bulguları) — 2026-11-12.
- [x] Hafıza: `yerel-windows-gecisi` Y2 kapanış kaydı; kart-yazım dersleri — 2026-11-12 (depo dışı).
- [ ] `dev`'e toplu push (bu kapanış kaydı commit'inin hemen ardından; CI kimlikleri hafızada); CI yeşil (`gh run watch`); `saas-e2e` yalnız `workflow_dispatch` — Y2 kapanışında bir kez
  elle tetiklenir (kullanıcı ya da `gh workflow run saas-e2e.yml`), 74 → kalan spec sayısı raporlanır.
- [ ] Y3 planı `writing-plans` ile (26 sunucu programı envanteri + son-gövde taraması tabanıyla).
