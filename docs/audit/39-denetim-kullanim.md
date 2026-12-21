# 39 — Denetim Görüntüleyici + Kullanım Kartı (G39, AP4-2) Kapanış Raporu

**Tarih:** 2026-08-27 (kod dondu HEAD `dce8be16`; bu görev [Task 6B] + `47bc0e66` ile devam eder)
**Dal:** `dev` (dal politikası — feature dalı AÇILMADI; her görev kendi commit'i, push YOK).
**Spec:** `docs/superpowers/specs/2026-08-26-platform-admin-panel-ap4-design.md`
(Alt Proje 4/4, AP4-1 = G38 [`docs/audit/38-destek-oturumu.md`]; AP4-2 = G39 bu rapor).
**Plan:** `docs/plans/39-denetim-kullanim.md` (Task 1-6).

---

## 1. Kapsam özeti

G38'in (destek oturumu / impersonation) devrettiği ayrı yetenek — platform-geneli
denetim listesi + okul detayının temel kullanım kartı. Spec §7/§8.2, kullanıcı
kararları K4-K6 (spec §2):

- **K4 Analitik:** Temel kullanım kartı (okul detayında; TEK RPC, anlık hesap, grafik/
  cron YOK).
- **K5 Denetim ekranı:** Platform-geneli liste `/admin/audit` + okul detayında AYNI
  bileşen (okul sabit, kapsam seçici gizli).
- **K6 Denetim kapsamı:** Genişletilmiş **kapalı** izin listesi (platform + abonelik +
  destek + destek oturumu olayları + platform-seviyesi org-NULL satırlar); okulun
  operasyonel audit'i platforma GÖRÜNMEZ — **tek istisna:** platform operatörünün
  **destek oturumu penceresi içinde kendi yaptığı** eylemler (§7.1 korelasyon dalı).
  G38 yalnız bu korelasyonun DAYANDIĞI `support.*` audit satırlarını üretmişti; G39
  korelasyon dalının kendisini ve genişletilmiş izin listesini gerçekledi.

Ayrıntı: spec §7 (7.1 `admin_list_audit`, 7.2 ekran, 7.3 `admin_get_org_usage`) + §8.2
+ §9 (AP4-2 doküman revizyonları) + §10 (kapsam dışı borçlar); plan
`docs/plans/39-denetim-kullanim.md` Task 1-6.

**Ruling (ön-uçuş, G39-plan-1):** iki tüketicinin (`AuditListesi`, `KullanimSekmesi`)
TEK ortak yetkisiz metni vardır — ikisi de `PLATFORM_ADMIN_METIN.denetim.yetkisiz`i
kullanır (`teknik-mimari.md` §7.2q'da yazılı).

---

## 2. Teslim

**3 migration** (2 orijinal Task migration'ı + final düzeltme dalgasının 1'i; damga
sırası `20260828220000` — G38'in son damgası — SONRASI):

| Migration | İçerik |
|---|---|
| `20260828230000_g39_denetim_rpc.sql` | `admin_audit_actions()` (19 anahtarlık kapalı izin listesi) + `admin_list_audit(p jsonb)` DEFINER RPC + 2 indeks + `admin_list_org_audit` DROP |
| `20260828240000_g39_kullanim_rpc.sql` | `admin_get_org_usage(p_org)` DEFINER RPC (Kullanım sekmesi) |
| `20260828250000_g39_kullanim_tz.sql` | **Final düzeltme (final review 4.2)** — `admin_get_org_usage`'ın `yoklama_gunu`/`gunluk_rapor` sayaçlarını İstanbul-günü sınırına çeker (`current_date - 30` → `(now() at time zone 'Europe/Istanbul')::date - 30`) |

**Fonksiyon envanteri:** **3 yeni SQL fonksiyonu** (`admin_audit_actions`,
`admin_list_audit`, `admin_get_org_usage` — sonuncusu `20260828250000`'de
`CREATE OR REPLACE` ile İKİ SATIR düzeltilir, yeni fonksiyon SAYILMAZ) + **1 DROP**
(`admin_list_org_audit(uuid, integer)`) + **2 YENİ indeks**
(`audit_log_action_id_idx (action, id desc)`,
`support_sessions_admin_org_baslangic_idx (admin_id, organization_id, started_at)`).

**Frontend — 5 yeni dosya:**
`apps/web/src/features/audit/etiketler.ts` (yaprak modül — etiket sözlükleri
`features/privacy/audit-etiketleri.ts`'ten TAŞINDI, eski yol yeniden-dışa-aktarıma
döner) · `apps/web/src/features/platform-admin/components/{audit-listesi.tsx,
kullanim-sekmesi.tsx, limitli-sayi-karti.tsx}` (üçüncüsü `detail.tsx`'ten çıkarılan
paylaşılan bileşen) · `apps/web/src/routes/admin/audit.tsx` (yeni rota, lazy).

**Frontend — 6 değişen dosya:** `components/layout/admin-shell.tsx` (nav 6. öğe
"Denetim") · `features/platform-admin/api.ts` (+`fetchAdminAuditList`/
`fetchAdminOrgUsage`, `platformAdminKeys.auditList/usage`; `fetchOrgAudit`/
`platformAdminKeys.audit` SİLİNDİ) · `features/platform-admin/messages.ts`
(+`denetim.*`/`kullanim.*`/`kabuk.denetim`/`detay.sekmeler.kullanim`;
`detay.islemGecmisi.aksiyonEtiketi` SİLİNDİ) · `features/privacy/audit-etiketleri.ts`
(gövde → 14 satırlık re-export) · `routes/admin/organizations/detail.tsx`
(`islemGecmisi` sekmesi → `<AuditListesi organizationId={orgId} />`; YENİ 5. sekme
"Kullanım" → `<KullanimSekmesi orgId={orgId} />`; yerel `LimitliSayiKarti`
`limitli-sayi-karti.tsx`'e çıkarıldı) · `routes/router.tsx` (`/admin/audit` lazy kayıt).

**`packages/shared`:** 1 değişen dosya (`audit-actions.ts`, +33 satır —
`PLATFORM_AUDIT_ACTIONS` ayrı `const`, 19 eleman).

**`supabase/functions`:** 1 değişen dosya (`platform-admin/index.ts` — `list_audit`
action'ı SİLİNDİ, 18 → **17** action).

**pgTAP:** `supabase/tests/database/91_g39_denetim_kullanim.sql` (**YENİ** dosya) + 1
değişen dosya (`87_g35_platform_panel.sql` — 6 assert `admin_list_org_audit`'ten yeni
RPC'ye 1:1 dönüştürüldü, `plan(45)` SABİT).

**apps/web/tests:** 4 yeni dosya (`tests/routes/admin-audit.test.tsx`,
`tests/features/audit-etiketler-yaprak.test.ts`,
`tests/shared/platform-audit-actions.test.ts`,
`tests/features/platform-admin-api.test.ts`) + 4 değişen dosya (`admin-shell.test.tsx` [6 nav],
`kart-basligi-paritesi.test.ts`, `platform-admin-messages.test.ts`,
`admin-org-detail.test.tsx` [5. sekme + `islemGecmisi` değişimi + `plan_var` dalları]).

**Toplam (git ölçümü, `3f07d30a^..dce8be16`):** 26 dosya, +3427/−402 satır.

**Commit listesi** (`git log --oneline f6a57f4d..HEAD` — plan commit'i `f6a57f4d` bu
aralığın DIŞINDA; 10 kod commit'i, `3f07d30a` dahil [`3f07d30a^..dce8be16`], + bu
görevin 4 commit'i [`47bc0e66`, `48f61d1f`, `ce0d4f67` + bu düzeltme] = toplam **14**
(`git log --oneline f6a57f4d..HEAD | wc -l`)):

| Görev | Commit | Konu |
|---|---|---|
| 1 | `3f07d30a` | `feat(denetim): admin_audit_actions ve admin_list_audit RPC'si, izin listesi aynasi (G39 Task 1)` |
| 2 | `cc5b8db7` | `feat(denetim): admin_get_org_usage kullanim RPC'si ve pgTAP bolum B (G39 Task 2)` |
| 2 fix 1 | `2220dee6` | `fix(denetim): admin_get_org_usage deleted_at suzgeci + pgTAP fikstur sertlestirme (G39 Task 2 fix 1)` |
| 3 | `efdd3665` | `feat(denetim): etiket sozlugu yaprak module tasindi + panel denetim/kullanim api katmani (G39 Task 3)` |
| 4 | `277ef330` | `feat(denetim): /admin/audit denetim gorunutuleyici + nav 6. oge + tum oturumlari kapat (G39 Task 4)` |
| 4 fix 1 | `cc5a768e` | `fix(denetim): admin-audit hata testi kalici mock + liste yeniden-kurma yalniz basarida (G39 Task 4 fix 1)` |
| 5 | `a4edc6ec` | `feat(denetim): okul detayi islem gecmisi AuditListesi'ne, Kullanim sekmesi eklendi (G39 Task 5)` |
| final fix 1 | `9b57be1a` | `fix(denetim): kullanim sayaclari Istanbul gunu + pgTAP korelasyon/kapi-sirasi/fikstur sertlestirme (G39 final fix 1)` |
| final fix 2 | `2fbe77ea` | `fix(denetim): audit listesi keepPreviousData, dataUpdatedAt sifirlama, yaris korumasi, okul listesi hatasi, kullanim hata metni (G39 final fix 2)` |
| final fix 3 | `dce8be16` | `test(denetim): admin-audit ve kullanim sekmesi iddia sertlestirme + bekci genisletme (G39 final fix 3)` |
| 6B fix | `47bc0e66` | `fix(denetim): pgTAP ve migration yorumlarindaki assert/satir atiflari (G39 Task 6B)` |
| 6B docs | `48f61d1f` | `docs(denetim): teknik-mimari G39 revizyonu + spec hizalama + incident.md + kapanis raporu (duman + iki-tema tur) (G39 Task 6)` |
| 6B fix 1 | `ce0d4f67` | `docs(destek): kapanis dokumani duzeltmeleri — anahtar aritmetigi, sayaclar, kirmizi pgTAP listesi (G39 Task 6B fix 1)` |
| 6B fix 2 | *(bu commit)* | `docs(destek): kapanis dokumani duzeltmeleri 2 — commit tablosu + spec §9 ledger (G39 Task 6B fix 2)` |

Bu kapanış raporu + `teknik-mimari.md`/spec revizyonu + `legal/incident.md` + `CLAUDE.md`
Task 6B'nin (6A doğrulama + 6B doküman ikiye bölündü — G37/G38 emsali) KENDİ commit'idir.

---

## 3. Test sayıları (Task 6A doğrulama koşusu — nihai)

Sıra: repo kökünde `npx supabase db reset` → `npx supabase test db`; ardından
`apps/web` içinde `npm run test -- --run` → `npm run lint` → `npm run build` →
`npm run check:bundle`.

### pgTAP

| Ölçüm | Sonuç |
|---|---|
| `supabase/tests/database/*.sql` dosya sayısı | **89** |
| pg_prove toplam (89 + `tests/veli_portali.sql`) | **Files=90** |
| Toplam assert | **Tests=4191** |
| Sonuç | **FAIL** — yalnız **31 ESKİ dosya** kırmızı (G39 dışı, bkz. §6 "Ortam sürüklenmesi") |

**Kapı dosyaları (G39 + devraldığı komşular) — hepsi yeşil:**

| Dosya | `plan(N)` | Sonuç |
|---|---|---|
| `91_g39_denetim_kullanim.sql` | 83 | **ok** (83/83) |
| `87_g35_platform_panel.sql` | 45 | **ok** (45/45) |
| `90_g38_destek_oturumu.sql` | 154 | **ok** |
| `89_g37_destek.sql` | 98 | **ok** |
| `74_g26_erisim_logu.sql` | 121 | **ok** |
| `80_g30_bildirim_sayaclari.sql` | 26 | **ok** |

31 kırmızı dosyanın hiçbiri §3'teki KAPI dosyalarından değil — G39/G38/G37/G35 numaralı
hiçbir dosya kırmızı değil; G26'nın yalnız `68_g26_erisim_grant.sql`'i kırmızı,
`74_g26_erisim_logu.sql` (yukarıdaki kapı tablosunda) YEŞİL. **Tam liste (G40 "grant
paritesi" kararının somut girdisi — `task-6a-report.md` §3'ten AYNEN):**

```
11_daily_reports.sql (49, 1 fail) · 12_dashboard.sql (28, 1) · 13_fee_rpc.sql (48, 2) ·
14_payments_overdue.sql (49, 1) · 16_kura_shuffle.sql (10, 1) · 17_kura_rpc.sql (45, 2) ·
18_kura_islem.sql (130, 2) · 19_effective_features.sql (16, 1) · 24_platform_admin.sql (55, 1) ·
27_messages.sql (39, 2) · 28_media_items.sql (35, 2) · 31_child_health_profiles.sql (43, 2) ·
32_medication_logs.sql (30, 3) · 33_development_reports.sql (44, 3) · 34_child_documents.sql (31, 3) ·
35_absence_notices.sql (49, 3) · 36_child_contacts.sql (66, 3) · 37_staff_members.sql (50, 3) ·
38_staff_leaves.sql (49, 3) · 39_service_routes.sql (56, 3) · 40_expenses.sql (60, 3) ·
41_communication_logs.sql (35, 3) · 45_locations.sql (32, 1) · 52_kampus_parametre.sql (17, 1) ·
54_drivers.sql (57, 6) · 57_vasi_veli.sql (55, 3) · 59_class_memberships.sql (49, 3) ·
60_bulletins_sema.sql (130, 10) · 62_uyari_sema.sql (129, 2) · 64_uyari_rpc.sql (124, 3) ·
68_g26_erisim_grant.sql (26, 2)
```

(dosya adı `(toplam assert, başarısız assert)`) — toplam assert **1636**, başarısız
**79** — hepsi ACL/grant tabanlı `role_can`/DELETE/UPDATE yetki iddiaları, G39'un
dokunduğu hiçbir tabloyu/fonksiyonu kapsamıyor. Ayrıntı: §6 "Ortam sürüklenmesi".

### vitest / lint / build / bundle

| Adım | Komut | Sonuç |
|---|---|---|
| vitest | `npm run test -- --run` | **243 dosya / 4300 test — TÜMÜ GEÇTİ, 0 skip** |
| lint | `npm run lint` | Temiz — 0 hata (`apps/web` + `packages/shared`) |
| build | `npm run build` | Başarılı (818ms) |
| bundle | `npm run check:bundle` | **231.06 KB / 260.00 KB → BAŞARILI** (boşluk 28.94 KB) |

**Lazy chunk doğrulaması:** `/admin/audit` ve okul detayının "İşlem Geçmişi"/"Kullanım"
sekmeleri ile `audit-etiketler` Record'u entry listesinde **YOK** — `dist/assets/`
içinde ayrı lazy chunk'lar olarak doğrulandı: `audit-listesi-C2Vmxqpr.js` (5.87 KB ham),
`audit-4-4jpWvJ.js` (1.21 KB ham, route modülü), `etiketler-JcK5tkvj.js` (6.63 KB ham,
`audit-etiketler` sözlüğü), `detail-BBpt8kWp.js` (33.40 KB ham, okul detayı 5 sekme
dahil).

**G38 kapanışıyla (`docs/audit/38-destek-oturumu.md`) karşılaştırma:** entry **230.92 →
231.06 KB (+0.14 KB)** — G39'un panel-içi lazy chunk'ları entry'ye SIZMADI; küçük fark
`AdminShell` nav'ına eklenen 6. öğenin (`Denetim` linki + ikon) eager payı.

### EXPLAIN (analyze, buffers) — `admin_list_audit`

60 satırlık `subscription.plan_changed` fikstürü eklendikten SONRA (gerçekçi veri
hacmi için) ölçüldü. plpgsql fonksiyonu planlayıcıya OPAK'tır — dıştan `EXPLAIN` yalnız
"Function Scan" görür; iç sorgu (postgres/superuser bağlamında, RLS'siz — yalnız planı
görmek için) ayrıca çalıştırıldı: `Sort Method: quicksort` (bellek-içi) — **`external
merge` YOK**; planlayıcı `audit_log`'u Seq Scan ile taradı (tablo küçük, indeks
kullanmaya değmedi — beklenen Postgres davranışı); `support_sessions_admin_org_
baslangic_idx` korelasyon dalında Index Scan Backward ile KULLANILDI (G39 Task 1'in
eklediği indeks çalışıyor). Bu ölçekte yeni bir partial indeks borcu YAZILMADI — ölçüm
koşulu (external merge) gerçekleşmedi; `kapsam_idler` UNION'ının `limit`den ÖNCE
maddeleşmesi ölçek borcu olarak spec §10'da kayıtlıdır (bkz. §6 devir).

---

## 4. RPC dumanı (yerel yığın, GERÇEK JWT, PostgREST `/rest/v1/rpc/...`)

Ortam: `docs/audit/38-destek-oturumu.md`'nin "Duman Anaokulu" bloğu AYNEN — org'suz
`padmin-duman@ornek.local` + ikinci okul **Duman Anaokulu** (owner `demo-mudur`, trial
abonelik). Ek fikstürler: 60 satırlık `subscription.plan_changed` (Step 3 "Daha fazla"
testi), minimal bir `children` satırı (`pii.viewed` korelasyon senaryosu), üçüncü
aboneliksiz "Plansiz Anaokulu" (Step 3'ün "plan_var=false" gözlemi). JWT'ler
password-grant ile alındı.

### Madde 1 — `admin_list_audit` varyantları (padmin JWT)

| # | İstek | Beklenen | Gerçekleşen |
|---|---|---|---|
| 1.1 | `{"p":{"kapsam":"tumu"}}` | 200, izin-listesi satırları, `diff`/`aktor_ad` YOK | **200** ✓ — 50 satır (`daha_var:true` — dış `limit 50`; 51 yalnız `sayfa` CTE'sinin iç sondası), alanlar tam olarak sözleşmeyle birebir |
| 1.2 | `{"p":{"kapsam":"platform"}}` | yalnız `organization_id` null satırlar | **200** `[]` ✓ (fikstürde null-org satır yok; filtre kaynak koddan ayrıca doğrulandı) |
| 1.3 | `{"p":{"kapsam":"okul","organization_id":"<HEDEF>"}}` | 200 | **200** ✓ |
| 1.4 | `{"p":{"kapsam":"okul"}}` (org yok) | 400 `gecersiz_girdi` | **400** ✓ |
| 1.5 | `{"p":{"kapsam":"x"}}` | 400 | **400** `gecersiz_girdi` ✓ |
| 1.6 | `{"p":{"kapsam":"tumu","islem":"child.created"}}` | 200 boş dizi | **200** `[]` ✓ |
| 1.7 | `{"p":{"kapsam":"tumu","baslangic":"2026-09-01","bitis":"2026-08-01"}}` | 400 | **400** ✓ |

Ek doğrulama: `support_ticket.opened` satırında `ip` NULL iddiası (aktör platform admin
değil, aktif destek oturumu yok) → **`ip:null`** ✓, gerçek `open_support_ticket`
çağrısıyla canlı doğrulandı.

### Madde 2 — Korelasyon senaryosu (K6: destek oturumu penceresi içi/dışı ayrımı)

1. padmin `admin_start_support_session` → **200**.
2. `log_pii_view` (padmin JWT, `guardian_phone`) → **204**.
3. owner `end_support_session` → **204**.
4. `admin_list_audit {"kapsam":"okul",...,"islem":"pii.viewed"}` → **200**, TEK satır:
   `destek_oturumu_id` DOLU · `ip` DOLU · `aktor_email` padmin'in.
5. **Negatif — pencere DIŞI aynı aksiyon (owner JWT):** owner `log_pii_view` çağırdı →
   **204** (satır `audit_log`'a GERÇEKTEN yazıldı — ham SQL ile doğrulandı). Aynı filtre
   ile `admin_list_audit` yeniden çağrıldı → **hâlâ TEK satır** (owner'ın satırı listede
   YOK) ✓. **K6 (okulun kendi kullanıcılarının eylemleri korelasyon dalına girmez)
   canlı veriyle DOĞRULANDI.**

### Madde 3 — `admin_get_org_usage`

| # | İstek | Gerçekleşen |
|---|---|---|
| 3.1 | `{"p_org":"<HEDEF>"}` (padmin) | **200** ✓ — 8 üst anahtar + `son_30g`'de 5 alt anahtar tam |
| 3.2 | `{"p_org":null}` (padmin) | **400** `gecersiz_girdi` ✓ |
| 3.3 | rastgele uuid (padmin) | mesaj **`bulunamadi`** ✓ AMA HTTP kodu **400** (bkz. not aşağıda) |
| 3.4 | `{"p_org":"<HEDEF>"}` (owner JWT) | mesaj **`yetkisiz`** ✓ AMA HTTP kodu **400** (bkz. not aşağıda) |

**Not (E8 — plan brief kısaltması yanlıştı, kod DOĞRU):** PostgREST `raise exception
'mesaj'` (PostgreSQL `P0001`) her zaman HTTP **400**'e eşlenir — mesaj gövdede ayırt
edici kalır (`bulunamadi`/`yetkisiz`/`gecersiz_girdi`), ama HTTP durumu HİÇBİR ZAMAN
401/403/404 OLMAZ. Bu G39'a özgü bir kusur DEĞİL, tüm kod tabanının sistemik
davranışıdır — repoda `raise exception 'yetkisiz'`/`'bulunamadi'` kalıbı `supabase/
migrations/*.sql` içinde YÜZLERCE kez geçiyor (kaba sayım: `yetkisiz` 466 + `bulunamadi`
38, 101 dosyada), hiçbirinde özel `sqlstate` ataması yok; 401/403/404 gibi anlamlı HTTP kodları
yalnız **Edge Function** katmanında (`ERROR_STATUS` haritası) üretiliyor, ham
`PostgREST /rest/v1/rpc/...` çağrılarında ASLA. Plan brief'inin Madde 3 için yazdığı
"404"/"401" kısaltması (muhtemelen EF-tabanlı hata sözleşmesinden ödünç alınmış)
gerçek davranışla uyuşmuyordu; bu rapor gerçek değeri (400) yazar.

### Madde 4 — Kaldırılan RPC/EF aksiyonu

| # | İstek | Gerçekleşen |
|---|---|---|
| 4.1 | `POST /rest/v1/rpc/admin_list_org_audit` | **404** `PGRST202` ✓ — hint `admin_list_audit`'i öneriyor |
| 4.2 | `platform-admin` EF `{"action":"list_audit",...}` | **400** `{"error":"gecersiz_girdi"}` ✓ |

### Madde 5 — `admin_end_all_support_sessions`

Açık oturum YOKKEN çağrıldı → **`0`** ✓ (200).

**Temizlik:** Bayrak/fikstürler `npx supabase db reset` ile TAMAMEN silindi (DB
seed-pristine). EF sunucu süreç ağacı `taskkill /F /T` ile durduruldu;
`supabase_edge_runtime_anaokulu` konteyneri `docker stop` ile durduruldu. Ana Supabase
yerel yığını DOKUNULMADI.

---

## 5. İki-tema canlı tur (Playwright MCP, `npm run dev`)

Ortam: `npm run dev` (port 5175'e düştü) + `padmin-duman@ornek.local` /
`DemoOkul2026!` girişi. Ekran görüntüleri: `.playwright-mcp/g39-duman/` (**31** dosya —
aşağıdaki tablonun satır toplamı 6+2+2+1+2+2+1+6+6+2+1=31 ile birebir;
`.gitignore:12` `.playwright-mcp/` içeriyor — git ağacı ETKİLENMEDİ).

**Ekonomikleştirme kararı (G38'in 42-dosya kalıbıyla aynı ilke):** YENİ/ANA 3 ekran
(audit liste varsayılan görünüm, okul detayı "İşlem Geçmişi", okul detayı "Kullanım")
tam 3 kırılım (375/1024/1440) × 2 tema (6 çekim); geçiş/durum ekranları yalnız 1440'ta
(bazıları tek tema).

| # | Ekran | Kırılım × Tema |
|---|---|---|
| 1 | `/admin/audit` varsayılan liste (kapsam=tümü, "Destek oturumu" pili görünür) | 375/1024/1440 × açık/koyu (6) |
| 2 | `/admin/audit` kapsam="Platform (okulsuz)" (boş durum) | 1440 × açık/koyu (2) |
| 3 | `/admin/audit` okul seçili ("Duman Anaokulu") | 1440 × açık/koyu (2) |
| 4 | `/admin/audit` işlem+tarih filtreli | 1440 × açık (1) |
| 5 | `/admin/audit` "Daha fazla göster" sonrası | 1440 × açık/koyu (2) |
| 6 | "Tüm destek oturumlarını kapat" ConfirmDialog | 1440 × açık/koyu (2) |
| 7 | Onay sonrası toast "Açık destek oturumu yok." | 1440 × koyu (1) |
| 8 | Okul detayı "İşlem Geçmişi" sekmesi (okul filtresi GİZLİ) | 375/1024/1440 × açık/koyu (6) |
| 9 | Okul detayı "Kullanım" sekmesi (plan_var=true) | 375/1024/1440 × açık/koyu (6) |
| 10 | "Kullanım" sekmesi, aboneliksiz okul (plan_var=false → düz Stat) | 1440 × açık/koyu (2) |
| 11 | `/admin/audit` işlem-dışı filtre, sıfır sonuç | 1440 × açık (1) |

**Gözlemler:**
- Nav 6. öğe "Denetim" doğrulandı (`/admin/audit`); padmin org'suz girişte `/admin`'e
  indi (G38'in bilinen davranışı, G39 dokunmadı).
- Kapsam combobox'ı hem "Tümü"/"Platform (okulsuz)" hem de OKUL ADLARINI TEK listede
  sunuyor (ayrı bir "okul filtresi" alanı YOK, tasarım kararı tutarlı). "İşlem türü"
  combobox'ında 19/19 aksiyon Türkçe etiketiyle listelendi.
- "Yapan" hücresi, korelasyonlu satırlarda aktör e-postasının yanına **accent tonlu
  "Destek oturumu" pili** basıyor (semantic tone/Badge DEĞİL).
- "İşlem Geçmişi" sekmesi gerçekten AYNI `AuditListesi` bileşeni — "Kapsam" alanı YOK.
- "Kullanım" sekmesi: 3 üst kart + "Son 30 gün" 5'li grid — brief tarifiyle AYNEN.
  Plansız okulda "Öğrenci" kartı "1 / 30" yerine düz "0" gösterdi (limit satırı YOK).
- **Konsol hataları: 0.** Tüm oturum boyunca yalnız 3 rutin mesaj (`[vite] connecting/
  connected`, React DevTools bilgi notu).

**Metodolojik not (kod hatası DEĞİL, test tekniği notu):** `useTheme` tema durumunu
modül-içi bir değişkende önbelleğe alıyor; `localStorage`/DOM sınıfını GERÇEK anahtar
DIŞINDA elle değiştirmek bu önbellekle görünen durumu geçici AYRIŞTIRABİLİYOR (yalnızca
doğrudan `page.evaluate` manipülasyonunda; normal kullanıcı akışında hiç olmaz). Turda 2
ekran görüntüsü bu yüzden yanlış etiketlenmiş yakalandı, GERÇEK düğmeyle yeniden
çekilerek düzeltildi (nihai 31 dosyanın tümü doğrulanmış temayı taşır). Mobilde (375px)
`AdminShell` sidebar'ı (tema düğmesi dahil) tamamen gizliyor — G39-ÖNCESİ `AdminShell`
davranışı, G39 DOKUNMADI (bkz. §6 devir E9).

---

## 6. Kararlar / devir

### (a) Ledger'daki `Ruling:` satırları (sırayla, bedelleriyle)

1. **Ön-uçuş:** T1↔T5 arası çalışma-zamanı boşluğu kabul — gerekçe: tek commit'te
   birleştirmek Task 1'i 3 kata çıkarır; bedeli yalnız yerel dev penceresinde okul
   detayının "İşlem geçmişi" sekmesinin hata vermesi (canlıda tek deploy, etki yok).
2. **Plan inceleme M-12:** plan Fable tarafından `f6a57f4d`'de commit edildi; Task 6
   Step 7'nin `git add docs/plans/39-…` satırı bundle notunu günceller.
3. **Task 2 — pgTAP kırmızı kök neden:** ORTAM SÜRÜKLENMESİ, G39 ile ilgisiz (ayrıntı
   aşağıda "Ortam sürüklenmesi" bölümü). G39 devam eder; grant paritesi AYRI iş (G40
   adayı, kullanıcı kararı bekliyor).
4. **Task 2 Opus inceleme:** I-1 (`duyuru`/`fatura` `deleted_at` süzmüyor) PLAN
   DEFEKTİ — spec §7.3 revize edildi (süzgeç eklendi); I-2/I-3 kabul (fikstür
   sertleştirme); `search_path = public` repo standardı (Global Constraints'teki
   `public, pg_temp` ifadesi bağlayıcı değil).
5. **Task 4 Opus inceleme:** I-1 (`mockRejectedValueOnce` → `mockRejectedValue`, Global
   Constraints kısıtı brief'i yener) DÜZELTİLDİ; M-1 (`key={submittedAt}` filtreleri de
   siliyordu) → `onSuccess`'te artan sayaç (`listeSurumu`) DÜZELTİLDİ (final fix 2'de
   `dataUpdatedAt` bağımlılığına evrildi, M-1'in kalıcı çözümü).
6. **Final inceleme:** C0/I0/M13 (final-review.md) — 1 aday Important (filtre şeridi
   ağaçtan sökülmesi) mekanik doğru ama "sözleşme ihlali" gerekçesi çürüdü → Minor'a
   indirildi, çürütülen bulgu YOK. Ruling: **TEK fix dalgası** (final 4.1-4.10 + park
   havuzu) → `final-fix-brief.md` (A1-A6/B1-B6/C1-C7, 3 commit, `plan(83)`). Yapılmayan:
   4.9 (Özet↔Kullanım plan ölçütü → bu rapor + AP5 devri), 4.11/4.12 (bu Task 6B
   doküman turu), 4.13 (rebase yok, push edilmediği için tercihe bağlıydı).
7. **Final fix yeniden inceleme:** TEMİZ (19/19 madde çözüldü). N1/N2/N3 (pgTAP/migration
   yorum atıfları +1/satır sapmalı) → bu görevde (`47bc0e66`) DÜZELTİLDİ; N4 (B3/B4
   testsiz) + N5 (`keepPreviousData` penceresinde imleç eski sayfadan gelebilir, kendini
   onarır) → §6(f) AP5 devri.
8. **Task 6 (6A/6B):** 6A (doğrulama, Sonnet, kod/commit YOK) final fix yeniden
   incelemesiyle PARALEL koşuldu (kabul — yeniden inceleme kalıntı çıkarırsa etkilenen
   prob'lar 6A'da tekrar koşulurdu; kalıntı çıkmadı). 6B (bu doküman) 6A'nın gerçek
   sayılarını taşır.

### (b) Deferred minor'lar — görev görev (KAPANDI olanlar işaretli)

- **Task 1 (task-1-review.md):** M1 kapı SIRASI teste kilitlenmemiş (yalnız varlığı
  kilitli) · M2 kayma bekçisi SIRA farkını yakalamıyor (yalnız küme eşitliği) · **M3
  `kapsam_idler` UNION maddeleşme ölçek borcu — spec §10'a EKLENDİ (bu görev)** · **M4
  `ip` görünürlüğü bayrağın ANLIK değerine bağlı — spec §10'a EKLENDİ (bu görev)**.
- **Task 2:** M-8 (`deleted_at` süzgeçleri fikstürsüzdü) ve M-9 (`aktif_veli` status
  süzgeci kanıtsızdı) — **KAPANDI** (final fix A4/A5, ikinci fikstür satırlarıyla).
- **Task 3 (task-3-review.md):** **M1 rapor sayıları (95/41 → 103/43) — DOĞRU sayılar
  `teknik-mimari.md` §7.2q'da yazılı** (`AUDIT_ISLEM_ETIKETLERI` 103 kayıt,
  `AUDIT_KAYIT_TURU_ETIKETLERI` 43 kayıt) · M2 `fetchAdminOrgUsage` şekil savunması — **KAPANDI**
  (final fix B6, boş/eksik yanıtta `hatalar.bilinmeyen`e düşer, `bulunamadi` yanlış
  teşhis edilmez) · M3 yaprak bekçisi yalnız iki deseni yasaklıyor (genel kapı önerisi)
  → §6(f) AP5 devri.
- **Task 4 (task-4-review.md):** I-1 (kalıcı mock) — **KAPANDI** (fix 1) · M-1
  (`key={submittedAt}` filtreleri de siliyordu) — **KAPANDI** (fix 1, sonra final fix 2
  `dataUpdatedAt`'a evrildi) · M-2 (yükleniyor dalında filtre çubuğu kayboluyor — emsal
  bileşenle BİREBİR aynı davranış, bu görevde getirilen bir gerileme DEĞİL) · M-3 (IP
  tire testi ayırt edici değil) · M-4 (accent pil testi tone'u kilitlemiyor) · M-5
  (`okulKipi` normalizasyonu JSX'te tek yerde değil, davranış aynı) · M-6 (yeni
  `listeSurumu` davranışı testsiz) → hepsi §6(f) AP5 devri.
- **Task 5 (task-5-review.md):** M1 (Son 30 gün etiket↔değer bağı testte kurulmuyor) ·
  M2 (Kullanım sekmesinin hata/yükleniyor dalları testsiz) · **M3 (Task 5'in kendi
  raporu yanlış tabanı [G39-öncesi 230.92] alıp delta'yı +0.14 yazmıştı; gerçek ARA
  delta'sı bir önceki commit'e göre [Task 4: 231.04] +0.02 KB'dı — mutlak değer HER İKİ
  hesapta da 231.06, değişmiyor). Bu kapanış raporunun §3'ü SERİ-DÜZEYİ karşılaştırma
  yapar (G38 kapanışına göre 230.92 → 231.06, +0.14) — bu da doğru ve tutarlı, yalnız
  Task 5'in ARA-commit delta'sıyla [+0.02] KARIŞTIRILMAMALI, ikisi farklı taban
  sorularına cevap verir)** → M1/M2 §6(f) AP5 devri. Ayrıca kapsam dışı not:
  `kart-basligi-paritesi` bekçisinin glob'u `platform-admin/components/*` kapsamıyor
  (bugün ihlal YOK, kapı kör) → §6(f).
- **Final review (final-review.md, final-fix-brief'e giren 10 madde + yapılmayan 4):**
  4.1 filtre şeridi `keepPreviousData` — **KAPANDI** (B1) · 4.2 çıplak `current_date` —
  **KAPANDI** (A1, İstanbul günü) · 4.3 korelasyon süzgeçleri kilitsiz — **KAPANDI** (A2,
  `plan(80)→83`) · 4.4 okul listesi hata/yükleniyor yutuluyor — **KAPANDI** (B4, toast) ·
  4.5+4.7 "tümünü kapat" filtreleri siliyor + okul detayında karşılığı yok — **KAPANDI**
  (B2, `dataUpdatedAt` bağımlılığı ikisini de kapsar) · 4.6 "Daha fazla" uçuştayken filtre
  değişirse — **KAPANDI** (B3, `useRef` yarış koruması) · 4.8 Kullanım sekmesi hata metni
  yanlış yüzey adlandırıyor — **KAPANDI** (B5) · 4.10 bilinmeyen action regresyon kapısı
  — **KAPANDI** (C1) · **4.9 Özet↔Kullanım "plan var mı" ölçütü farklı — spec §10'a
  EKLENDİ (bu görev), düzeltme AP5 kararı** · **4.11 teknik-mimari 4 nokta — bu görevde
  DÜZELTİLDİ (§5.1, §7.2c, §11.1×2)** · **4.12 spec §7.1 `ip` ölçütü + §9 revizyon —
  bu görevde DÜZELTİLDİ** · **4.13 commit 277ef330 yazım hatası ("gorunutuleyici") —
  push edilmediği için rebase YAPILMADI, burada doğru yazımla anılır: "görüntüleyici"**.
- **Final fix yeniden inceleme (final-fix-review.md):** N1/N2/N3 (yorum/satır atıfları)
  — **KAPANDI** (bu görevin `47bc0e66` commit'i) · N4 (B3/B4 testsiz — davranış doğru,
  korumasız) → §6(f) · N5 (`keepPreviousData` penceresinde "Daha fazla" imleci eski
  sayfadan gelebilir — kendini onarır, veri sızıntısı YOK) → §6(f).

### (c) Ortam sürüklenmesi — pin'siz Supabase CLI 🔒 KULLANICI KARARI

**Bulgu (Task 2 kontrolörü tarafından bağımsız doğrulandı, Task 6A'da tekrar teyitli):**
`npx supabase` pin'siz olduğundan npx 2026-08-26 22:54'te CLI **2.114.0 → 2.116.0**
çekti; yeni CLI'nın yerel postgres imajı (**17.6.1.165**) **hosted Supabase'deki DEFAULT
PRIVILEGES'ı** taşıyor (`pg_default_acl` public/f → `anon=X`; public/r →
`anon,authenticated=arwd`). Eski migration'lar yalnız `revoke … from public` yaptığı
için `anon`/`authenticated`'ın DOĞRUDAN grant'ı ARTIK KALIYOR → **31 eski pgTAP dosyası**
(§3'teki liste) grant-seviyesi iddialarında (`role_can`, DELETE/UPDATE yetki testleri)
KIRMIZI.

**Sonuç:** (a) Bu 31 dosyanın iddiaları hosted ortamda **BAŞTAN BERİ yanlıştı** —
gerçek koruma katmanı RLS + RPC iç kapılarıdır, grant-seviyesi savunma yalnız yerelde
"var" görünüyordu; (b) G39'un kendi dosyaları (`91`, `87`) bu sürüklenmeden bağımsız
YEŞİL; (c) CI `saas-ci.yml` de pin'siz `npx supabase` kullanıyor → bir sonraki push'ta
pgTAP adımı bu 31 dosya yüzünden KIRMIZI olur (merge kapısı riski).

**Öneri (kullanıcı kararı bekliyor — G40 adayı "grant paritesi"):** (1) geniş bir
`revoke`/`grant` migration'ı (`anon` EXECUTE'u tüm `public` fonksiyonlardan çeker;
tablo-seviyesi `anon`/`authenticated` yazma grant'ları yalnız RPC-yazma tablolarında
kalır) + testler OLDUĞU GİBİ kalır — ÖNERİLEN; (2) alternatif: testleri gevşetmek
(savunma katmanı iddiasından vazgeçmek) — ÖNERİLMEZ. **CLI'yı 2.114.0'a geri pinlemek
MASKELEMEDİR — bu da ÖNERİLMEZ** (hosted'daki gerçek ACL durumunu yerelde gizler, bir
sonraki CLI güncellemesinde aynı sürpriz tekrarlanır). Yerel/CI CLI pin'i (belirli bir
sürüme sabitlemek, hangi sürüm olursa olsun) ayrıca G40'ın bir parçası olmalı — sürüm
seçimi ayrı bir 🔒 karardır.

### (d) 🔒 Kullanıcı kalemleri

- **Ortam sürüklenmesi / G40 "grant paritesi"** — yukarıda (c); geniş revoke/grant
  migration'ı + CLI pin'i kapsam kararı bekliyor.
- **G38'den devreden, hâlâ AÇIK:** `manage-mfa admin-reset` için aal2'nin DOĞRUDAN
  zorunlu olup olmayacağı (bugünkü davranış G38-öncesi tabanla birebir; RLS-dolaylı
  kapı korunuyor) — kullanıcı kararı; deploy penceresi — `20260828200000_g38_yazma_
  bekci.sql`'in 66 tabloda ACCESS EXCLUSIVE kilit alması, prod'a düşük trafik
  penceresinde uygulanmalı (dev→main merge kontrol listesine eklenmeli, G39'un yeni
  migration'ları [2 indeks, `audit_log`/`support_sessions` üzerinde] AYNI pencereye
  eklenmeli — `audit_log` en sık yazılan tablolardan biri).
- **dev→main / deploy onayı:** kod `dev`'de dondu (bu görev sonrası HEAD, docs commit
  dahil), push/deploy YOK — CLAUDE.md süreç kuralı gereği kullanıcı onayı bekliyor. Bu
  onayla birlikte AP4 serisinin (G35-G39) TAMAMI tek pakette main'e gidebilir (aşağıya
  bakınız).

### (e) AP4 serisi kapanış özeti (G35 → G39)

Dört alt-projelik serinin (her AP'nin KENDİ spec dosyası vardır — AP1
`2026-08-24-platform-admin-panel-ap1-design.md`, AP2 `2026-08-25-…-ap2-design.md`, AP3
`2026-08-25-…-ap3-design.md`, AP4 `2026-08-26-…-ap4-design.md` [G38+G39'u kapsar])
TAMAMI koda döküldü, hepsi yerel `dev`'de, push YOK:

| AP | Görev | Konu | Kapanış raporu |
|---|---|---|---|
| AP1 | G35 | Platform paneli iskeleti — AdminShell + `/admin` ağacı (Genel Bakış/Okullar+detay/Planlar) | `docs/audit/35-platform-panel-duman.md` (tam kapanış raporu DEĞİL — deploy-öncesi duman turu) |
| AP2 | G36 | Abonelik talep merkezi — `subscription_requests` + `/admin/requests` | `docs/audit/36-talep-merkezi.md` |
| AP3 | G37 | Destek modülü (yazışma) — `support_tickets`/`support_messages` + `/admin/support` | `docs/audit/37-destek-modulu.md` |
| AP4-1 | G38 | Destek oturumu (impersonation) — `support_sessions` + salt-okuma/yazma bekçisi | `docs/audit/38-destek-oturumu.md` |
| AP4-2 | G39 | Denetim görüntüleyici + kullanım kartı — `/admin/audit` + Kullanım sekmesi | **bu rapor** |

Bu kapanışla AP4 (G35-G39) TAM olarak kod-bitti sayılır; kalan tek adım (d)'deki
dev→main/deploy onayıdır.

### (f) AP5 / hijyen adayları (G38 §6(f) listesi + bu planın devirleri)

**G38'den taşınan (henüz kapanmadı):**
- `assistant-destek:{org}` ayrı rate-limit anahtarı (yazma modunda destek oturumu
  okulun kendi `assistant:{org}` kotasını paylaşıyor).
- `lottery-report/index.ts:640` `deno check` tip hatası (G38 Task 6'dan kalma, hiç
  dokunulmadı).
- `/children/new` ve `/children/:id/edit`'te iç içe `<form>` (G38-öncesi, ilgisiz).
- `/settings/support/:id`'de Yanıtla/Kapat düğmelerinin oturumdaki admin için
  UI-öncesi kilidi eksik (DB zaten reddeder; spec §10'da da kayıtlı).
- Org-uidx'in cron penceresi (5 dakikalık pencerede yanlış `cakisma`).
- `detail.tsx`'te `userId ?? ''` üçüncü sentinel; eylemlerin alt bileşene çıkarılması.
- `use-locations` mock fabrikalarının `activeLocationStorageKey`'i içermemesi.

**G39'dan yeni eklenen:**
- Task 1 M1/M2: kapı SIRASI testi (bayraksız+bozuk `p` → `yetkisiz` önce gelmeli) +
  kayma bekçisinin SIRA'yı da kilitlemesi.
- Task 3 M3: yaprak bekçisinin yalnız iki deseni değil, TÜM `^import` satırlarını
  `AuditAction` tipine daraltan genel bir kapıya evrilmesi.
- Task 4 M-2..M-6: yükleniyor dalında filtre şeridi kaybı (emsal davranış, seri
  düzeyinde bir düzeltme kararı gerektirir), IP/pil test ayırt ediciliği, `okulKipi`
  tek-kaynak nit'i, `listeSurumu`/`sifirlamaSurumu` davranışının test sigortası.
  `kart-basligi-paritesi` bekçisinin `platform-admin/components/*` glob'unu kapsaması.
- Task 5 M1/M2: "Son 30 gün" kart↔değer bağının `within()` ile sıkılaştırılması;
  Kullanım sekmesinin hata/yükleniyor dallarının ayrıca test edilmesi.
- Final fix N4/N5: B3 (yarış koruması) ve B4 (okul listesi hatası) için ayrı deferred-
  promise/toast testleri; `keepPreviousData` penceresinde "Daha fazla" imlecinin eski
  sayfadan gelebilmesi (kendi kendini onarıyor, `disabled={query.isPlaceholderData}`
  tek satırlık bir sigorta önerisi var).
- `kapsam_idler` UNION'ının ölçek borcu (spec §10) — `audit_log` büyüdükçe `EXPLAIN
  ANALYZE` ile yeniden ölçülmeli.
- `ip` görünürlüğünün `is_platform_admin` bayrağının ANLIK değerine bağlı olması (spec
  §10) — bayrak devrinde tarihî görünürlük değişir.
- Özet↔Kullanım "plan var mı" ölçüt farkı (`eslesenPlan` vs `trialing|active`, spec
  §10) — AP5 kararı bekliyor.
- **E9 — AdminShell 375px'te kenar çubuğu ve tema düğmesi gizli** (G35 davranışı, G39
  dışı, bu turda tekrar gözlemlendi).

---

## Kapanış durumu

Kod TAMAM (Task 1-5 + final düzeltme dalgası + Task 6B'nin yorum-düzeltme commit'i,
yerel `dev`, push YOK). Doğrulama (tam koşu + RPC dumanı + iki-tema canlı tur, Task 6A)
ve `teknik-mimari.md` (§5.1, §7.2c, §7.2q [YENİ], §11.1, §11.2) + spec dosyası (§7.1,
§7.2, §9, §10) + `legal/incident.md` Adım 2 + `CLAUDE.md` migration damga notu revizyonu
(Task 6B) tamamlandı; bu kapanış raporu yazıldı. Açık kalan: §6(c)'deki ortam
sürüklenmesi kararı (G40 "grant paritesi") ve §6(d)'deki dev→main/deploy onayı —
kullanıcıya sorulacak. AP4 serisinin (G35-G39) TAMAMI bununla kod-bitti.

🚀 Canlıda 2026-08-27 (PR #114 → main d3b8d923, G40 ile birlikte).
