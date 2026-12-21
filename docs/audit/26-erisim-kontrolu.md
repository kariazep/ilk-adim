# G26 — KVKK Bölüm 1: Erişim kontrolü denetim raporu

Tarih: 2026-08-17 · Dal: `feat/g26-kvkk-duzeltmeleri` (`feat/g25-iki-asamali-dogrulama`,
uç `83b0e3c` üzerine açıldı) · Kart: `docs/gorev-kartlari/G26-kvkk-duzeltmeleri.md` ·
Plan: `docs/plans/26-kvkk-erisim-kontrolu.md` · Görev kartı: `.superpowers/sdd/g26-bolum1-erisim/
task-5-brief.md` (yerel SDD defteri — repoya dahil değildir; Görev 5 — Sonnet uygulayıcı, rapor + kapanış).

Dal ucu bu kartın başında `2f7c85d` — **5 commit** (`494b7b4`…`2f7c85d`). Bu kart (Görev 5)
kod ÜRETMEZ, yalnız bu raporu ve `teknik-mimari.md` §7.2i ekini yazar; **commit atmaz**
(orkestrasyon atacak, bkz. görev kartı §6).

## 1. Özet

G26 görev kartının (`docs/gorev-kartlari/G26-kvkk-duzeltmeleri.md`) 7 başlığından **yalnız
1. ERİŞİM KONTROLÜ** bu dalda kapandı. Kart dört şey istiyordu: (1) eksik RLS politikalarını
yaz, (2) aşırı geniş politikaları daralt, (3) veli-veli/öğretmen-sınıf/lokasyon izolasyonunu
HER tabloda doğrula, (4) her düzeltmeden sonra izolasyonun çalıştığını test edip NASIL test
ettiğini yaz. (1)-(2) Görev 1-3'te (commit `df788d2`/`5124d33`/`5e105c0`), doğrulama boşluğu
Görev 4'te (`2f7c85d`) kapatıldı; (3)-(4) bu raporun §5'idir.

**2-7 (maskeleme, sızıntı, rıza, saklama, veri sahibi hakları, erişim logu) KAPSAM DIŞI ve
KULLANICI ONAYI BEKLİYOR.** Kart açıkça "her önem seviyesi bitince dur, bana rapor ver, devam
onayı al" diyor — bu rapor sunulduktan sonra Bölüm 2'ye (maskeleme) GEÇİLMEZ.

## 2. Kapanış sayıları (gerçek koşu)

Depo kökünde `npx supabase start` doğrudan 54322 portunda Hyper-V ayrılmış-port çakışmasına
düşüyor (bilinen ortam kısıtı). Doğrulama, scratchpad'e alınan bağımsız bir `supabase/`+`emails/`
kopyasıyla (55xxx port aralığı, benzersiz `project_id = anaokulu_g26t5_scratch`) yapıldı —
depodaki `supabase/config.toml`'a DOKUNULMADI. Koşu bitince stack `--no-backup` ile durduruldu ve
scratchpad artık container/volume'ü silindi.

```
$ npx supabase start   (scratchpad kopyası, 55xxx portlar)
  → 109 migration (…20260818100000/110000/120000_g26_*.sql dahil) hatasız uygulandı

$ npx supabase db reset
  → Finished supabase db reset on branch main. {"message":"Reset local database."}

$ npx supabase test db
  → ...
  /…/68_g26_erisim_grant.sql ................. ok
  /…/veli_portali.sql ......................... ok
  All tests successful.
  Files=68, Tests=2733,  5 wallclock secs
  Result: PASS

$ rg -in "truncate" supabase/migrations
  → 20260818110000_g26_truncate_revoke.sql (28 satır eşleşti — dosyanın TRUNCATE'i belgeleyen
    yorum+kod satırları; gerçek revoke komutları yalnız satır 151-152)
  → 20260818120000_g26_kolon_sigortalari.sql:52 (İKİNCİL eşleşme — bkz. not aşağıda)

$ rg -n "national_id" apps/web/src
  → yalnız apps/web/src/features/drivers/api.ts (8 satır) +
    apps/web/src/features/drivers/components/sofor-detay-dialog.tsx (2 satır) +
    apps/web/src/features/documents/api.ts:235 (yorum satırı)
  → guardians bağlamında 0 eşleşme

$ cd apps/web && npm run build
  → dist/ üretildi, "✓ built in 605ms" — hata yok (bilinen büyük-chunk uyarısı, G19'dan beri borç,
    G26 apps/web'e hiç dokunmadığı için bu uyarı bu dala ait DEĞİL)

$ cd apps/web && npm run lint
  → "> eslint ." — sıfır çıktı, exit 0 (temiz)

$ git diff --stat 83b0e3c..HEAD   (G26 öncesi uç → Görev 4 sonu)
  → 8 dosya, +1013/-5 (docs/plans/26-*.md + 3 migration + 3 pgTAP genişletme + 1 yeni pgTAP)
  → apps/web/ HİÇ GEÇMİYOR (frontend'e dokunulmadı)
```

**`rg -in "truncate"` notu (gerçek çıktı, uydurulmadı):** checklist "yalnız
`20260818110000_g26_truncate_revoke.sql`" bekliyordu; gerçek çıktıda İKİNCİ bir dosya da
eşleşti — `20260818120000_g26_kolon_sigortalari.sql:52`. Satırı okundu: bu bir yorum satırı,
`truncate_revoke.sql` dosya adını ATIF olarak anıyor ("… (Görev 2'nin D4 kararı,
20260818110000_g26_truncate_revoke.sql:21-29) …"), **yeni bir TRUNCATE grant/revoke satırı
DEĞİL**. Checklist'in "yalnız" ifadesi TRUNCATE *deyimi içeren SQL satırı* anlamındaydı; dosya
adı geçen bir yorum bunu ihlal etmiyor ama grep sonucu harfiyen 2 dosyayı gösteriyor — bu fark
burada AÇIKÇA not edildi, gizlenmedi.

**Taban karşılaştırması (ZORUNLU, G26 öncesi: Files=67, Tests=2689 → şimdi: Files=68,
Tests=2733, +44 assert):**

| Görev | Commit | Dosya değişimi | Assert farkı | Koşu sonu (bağımsız Opus teyidi) |
|---|---|---|---|---|
| Görev 1 (#13) | `df788d2` | `11_daily_reports.sql` genişletildi | +4 (45→49) | 2693 |
| Görev 2 (#14) | `5124d33` | `68_g26_erisim_grant.sql` YENİ (Files 67→68) | +12 (plan 12) | 2705 |
| Görev 3 (#15/#18) | `5e105c0` | `68_g26_erisim_grant.sql` genişletildi + `47_lokasyon_damga.sql` (0 yeni assert, yalnız rol taşındı) | +14 (12→26) | 2719 |
| Görev 4 (doğrulama boşluğu) | `2f7c85d` | `60_bulletins_sema.sql` genişletildi | +14 (116→130) | 2733 |
| **Toplam** | | | **+44** | **2733** |

2689+44=2733 ve bu raporun kendi `npx supabase test db` koşusu (yukarıda) da **Files=68,
Tests=2733, Result: PASS** döndürdü — dört ayrı Opus teyid turunun sonuncusuyla birebir
örtüşüyor.

**Bundle payı:** ayrıca ölçülmedi (`npm run check:bundle` bu görevin zorunlu komut listesinde
yok) — gerekçe: `git diff --stat 83b0e3c..HEAD` çıktısında `apps/web/` hiç geçmiyor, yani G26
Bölüm 1'in tamamı yalnız `supabase/` dosyalarına dokundu; bundle payının değişmesi için hiçbir
mekanizma yok.

## 3. Envanter

**3 migration:**

| Dosya | Satır | Özet |
|---|---|---|
| `supabase/migrations/20260818100000_g26_report_photos_veli.sql` | 66 | `report_photos_select`'e veli (guardian) SELECT dalı — D1 doktrini (storage→domain-tablosu `exists` YAZILMAZ) |
| `supabase/migrations/20260818110000_g26_truncate_revoke.sql` | 170 | `anon`/`authenticated`'tan TRUNCATE revoke + G20 grant hijyeni (`locations`/`user_locations`'ta unutulan öncül revoke) |
| `supabase/migrations/20260818120000_g26_kolon_sigortalari.sql` | 97 | `guardians`(national_id/occupation) ve `payments`(note/received_by) kolon-seviyesi SELECT grant sigortası |

**1 yeni pgTAP dosyası + 2 mevcut dosyanın assert-sayısı genişletildi + 1 mevcut dosya
düzeltildi (assert sayısı DEĞİŞMEDİ):**

| Dosya | Değişim |
|---|---|
| `supabase/tests/database/68_g26_erisim_grant.sql` | **YENİ** — `plan(26)`: Bölüm A (TRUNCATE bekçisi, katalog döngülü) · B (pozitif eşler + G20 hijyen eki) · C-D (guardians/payments kolon-grant + ACL eşleri + D4 çapası) |
| `supabase/tests/database/11_daily_reports.sql` | `plan(45)→plan(49)` — report-photos veli dalı: pozitif (kendi çocuğu) + dar-dal negatif (aynı-org başka çocuk) + çapraz-org negatif |
| `supabase/tests/database/60_bulletins_sema.sql` | `plan(116)→plan(130)` — bülten lokasyon izolasyonunun İLK RLS-düzeyi negatifleri (iki-lokasyonlu yeni bölüm) |
| `supabase/tests/database/47_lokasyon_damga.sql` | Assert sayısı SABİT (24 numaralı assert `authenticated` rolünden `postgres`'e taşındı — Görev 3'ün kolon-revoke'u `payments.received_by`'ı `authenticated`'tan kapattığı için veri-doğrulama amaçlı bu assert artık rol gerektirmiyor; Opus incelemesi düzeltmesi) |

**Commit envanteri (`git log --oneline 83b0e3c..HEAD`, kronolojik):**

| # | Commit | Özet |
|---|---|---|
| 1 | `494b7b4` | docs(kvkk): G26 bölüm-1 erişim kontrolü planı |
| 2 | `df788d2` | fix(kvkk): report-photos veli SELECT dalı (G08 #13) |
| 3 | `5124d33` | fix(kvkk): TRUNCATE yetkisi anon/authenticated'tan alındı (G08 #14) |
| 4 | `5e105c0` | fix(kvkk): guardians ve payments kolon sigortaları (G08 #15/#18) |
| 5 | `2f7c85d` | test(kvkk): bülten lokasyonu izolasyonu RLS negatifleri (G26 doğrulama boşluğu) |

## 4. Kapanan bulgular

| Bulgu | Ne'ydi | Nasıl kapandı (dosya:satır) | Kanıt (test dosyası:assert) |
|---|---|---|---|
| **#13** | `report-photos` bucket'ının SELECT policy'sinde veli dalı yoktu — veli yayınlanmış karneyi görüyor ama fotoğrafın signed URL isteği 403 dönüyordu (`apps/web/src/features/reports/api.ts:320-328` bunu sessizce yutuyordu) | `20260818100000_g26_report_photos_veli.sql:57-66` (policy drop+create, guardian `or` dalı satır 64: `(storage.foldername(name))[2]::uuid in (select current_guardian_child_ids())`) | `11_daily_reports.sql:601` (pozitif — parent KENDİ çocuğunun foto yolunu SELECT edebilir) + `:614` (negatif — KENDİ çocuğu OLMAYAN C2'nin yolu) + `:626` (negatif — çapraz-org) |
| **#14** | `grant all … to anon, authenticated` deseni 5 erken migration'da TRUNCATE'i de kapsıyordu — TRUNCATE RLS'e tabi DEĞİL, satır bazlı politikalar onu durduramaz | `20260818110000_g26_truncate_revoke.sql:151-152` (`revoke truncate … from anon/authenticated`) + G20 hijyen eki (satır 159-170, `locations`/`user_locations`'ta unutulan öncül revoke) | `68_g26_erisim_grant.sql:70-88` (assert 1-3: anon/authenticated negatif + kör-tarama sigortası) + `:100-117` (assert 4-6: service_role/SELECT/gerçek-okuma pozitif eşleri) + `:130-150` (assert 7-12: G20 hijyen eki negatif/pozitif çiftleri) |
| **#15 (dar kısmı)** | `guardians.national_id`(TCKN) ve `guardians.occupation` ÖLÜ ama tablo-seviyesi grant yüzünden ham PostgREST isteğiyle okunabiliyordu | `20260818120000_g26_kolon_sigortalari.sql:87-91` (`revoke select … from authenticated` + izinli kolon listesi grant'ı — national_id/occupation LİSTEDE YOK) | `68_g26_erisim_grant.sql:187-199` (assert 13-15: 42501 negatif ×2 + izinli kolonlar pozitif) + `:236-240` (assert 21-22: `has_column_privilege` ACL eşi) |
| **#18** | `payments.note` ve `payments.received_by` hiçbir istemci SELECT'inde kullanılmıyordu ama tablo-seviyesi grant'la açıktı | `20260818120000_g26_kolon_sigortalari.sql:94-97` (aynı mekanik) | `68_g26_erisim_grant.sql:206-226` (assert 16-20: 42501 negatif ×2 + istemcinin gerçek kolon listesi pozitif ×2 + D5 karşıt-kanıtı) + `:242-246` (assert 23-24: ACL eşi) |
| **Doğrulama boşluğu** (G26 kartının kendi maddesi — #13/#14/#15/#18 değil) | Bülten (G23) lokasyon daraltmasının RLS düzeyinde İLK negatifi yoktu — 61 dosyası yalnız RPC seviyesinde lokasyon testi taşıyordu | `60_bulletins_sema.sql` dosyanın SONUNA yeni iki-lokasyonlu bölüm (satır 638-786) | `60_bulletins_sema.sql:727,730,737` (daily_bulletins admin/owner) + `:743,746` (teacher) + `:752-767` (Katman B türevi) + `:776,783` (veli muafiyeti + veli-veli negatifi) — bkz. §5.3 |

## 5. ÜÇ İZOLASYON SORUSU

### 5.1 Veli-veli izolasyonu

**43 eski tablo:** `docs/audit/08-kvkk-envanteri.md` §2.2'ye ATIF — 34 senaryo (veli-veli +
öğretmen-sınıf birlikte), **34/34 İZOLE**, kopyalanmadı — netleştirme: bu "34/34" G08'in kendi
**§6 özeti**nden (`08-kvkk-envanteri.md:867`, "tamamı İZOLE") geliyor; §2.2'nin 34 satırından
33'ü fiilen İZOLE, sonuncusu (`08-kvkk-envanteri.md:621`, tablo-seviyesi GRANT ALL/TRUNCATE)
G08'de **ŞÜPHELİ** işaretliydi — TRUNCATE boyutu bu görevde (§4 #14) kapandı. Bu görevde durumu
DEĞİŞEN **iki satır**:

- `storage.objects (report-photos)` — G08'de "aşırı kısıtlama, veli policy'si YOK" notuyla
  geçiyordu (§2.1 satır 568 / §2.2 satır 618); **artık veli dalı var** ve İZOLE (bkz. §4 #13 kanıtı —
  kendi-çocuk pozitif + başka-çocuk/çapraz-org negatif).
- `tüm public tablolar / GRANT ALL (TRUNCATE dahil)` — G08'de **ŞÜPHELİ** işaretliydi (§2.2 son
  satırı); **artık TRUNCATE kapalı** (bkz. §4 #14). Kalan `anon` SELECT katmanı (29 tablo) D4 ile
  ERTELENDİ, gerekçesi §6'da.

**16 yeni tablo:**

| Tablo | Politika (migration:satır) | Sonuç | Nasıl test edildi (pgTAP dosyası:assert) |
|---|---|---|---|
| `locations` | `locations_select` (`20260811100000_g20_lokasyon_temel.sql:91-92`) — yalnız `organization_id in current_org_ids()`, kişi-özel filtre YOK | **N/A** — kampüs listesi org'un TÜM üyelerine (veli dahil) kasıtlı açık, satır kişi bazlı değil | `45_locations.sql:192` (yalnız çapraz-org izolasyonu doğrulanmış; veli-veli ayrımı tabloya yapısal olarak UYGULANMAZ) |
| `user_locations` | `user_locations_select` (`20260811100000:110-114`) — `user_id=auth.uid()` veya `locations.manage` | **MUAF** — veli bu tabloya hiç satır düşürmez (yalnız personel atamaları) | **kısmi kanıt** — `45_locations.sql:294-296` (assert 31: "trigger: org C'ye yeni parent üyeliği otomatik atama AÇMAZ", veli satırının hiç OLUŞMADIĞINI trigger seviyesinde kanıtlar); doğrudan bir RLS-SELECT negatifi (veli için `user_locations` sorgusu) AYRICA yok → §8 açık madde |
| `drivers` | `drivers_admin_select` (`20260813100000_g21_sofor_sema.sql:187-191`) — yalnız `transport.manage` (owner/admin) | **MUAF** — veli/parent policy'si migration'da HİÇ tanımlı değil | **kanıt bulunamadı** (54_drivers.sql'de veli/guardian için ayrı bir SELECT denemesi yok — yalnız `teacher54` rol-daralması test edilmiş, bkz. 5.2) → §8 açık madde |
| `driver_route_assignments` | `driver_route_assignments_admin_select` (`20260813100000:195-204`) — aynı gerekçe | **MUAF** | **kanıt bulunamadı** (aynı gerekçe) → §8 açık madde |
| `driver_documents` | `driver_documents_admin_select` (`20260813100000:208-217`) — aynı gerekçe | **MUAF** | **kanıt bulunamadı** (aynı gerekçe) → §8 açık madde |
| `guardian_court_orders` | `guardian_court_orders_select` (`20260814100000_g22_vasi_sema.sql:108-112`, yorum satır 105-107: "TEK dal — teacher/parent policy'si YOK") | **MUAF** — mahkeme kararı hassas hukuki veri, yalnız `org.admin` | `57_vasi_veli.sql:343` (assert 48 — "parent A57 HİÇBİR kayıt GÖREMEZ (parent dalı YOK)") + `:346` (assert 49 — çapraz-org negatifi) |
| `class_memberships` | `class_memberships_guardian_select` (`20260815100000_g23_sinif_uyelik.sql:92-95`) — `child_id in current_guardian_child_ids()` | **İZOLE** | `59_class_memberships.sql:281-284` (parent59, org'da 11 satır varken YALNIZ 1 — kendi çocuğunun — satırını görür; K4 pozitif eşi aynı dosyada satır 289) |
| `daily_bulletins` | `daily_bulletins_guardian_select` (`20260815120000_g23_bulten_sema.sql:165-169`) — `status='published' and guardian_sees_class_on(...)` | **İZOLE** | `60_bulletins_sema.sql:776` (muafiyet pozitifi) + `:783` (G26 YENİ — aynı-org BAŞKA velinin çocuğunun L2 bültenini GÖREMEZ) |
| `bulletin_child_notes` | `bulletin_child_notes_guardian_select` (`20260815120000:240-249`) — `child_id in current_guardian_child_ids()` + üst bültenin `published` olması | **İZOLE** | `60_bulletins_sema.sql:450` (pozitif — kendi çocuğu) + `:454` (negatif — AYNI bültendeki BAŞKA çocuğun notu, dolaylı veli-veli) |
| `bulletin_reads` | `bulletin_reads_guardian_select` (`20260815120000:299-300`) — `guardian_user_id = auth.uid()` (saf eşitlik) | **İZOLE** | `60_bulletins_sema.sql:461-464` (parentA60, org'da 2 okundu-satırı varken YALNIZ KENDİ satırını görür — sayaç karşıtı `teacher (sayac): … TUM okundu satirlarini gorur (2)` satır 495) |
| `bulletin_photos` | `bulletin_photos_guardian_select` (`20260815120000:393-401`) — üst bültenle AYNI `published`+`guardian_sees_class_on` ifadesi (çocuk-özel değil, sınıf-özel) | **İZOLE (miras)** — veli-veli ayrımı üst tablo `daily_bulletins`'in izolasyonuna eşdeğer | `60_bulletins_sema.sql:467-472` (published/draft ayrımı kanıtlı); **doğrudan iki-farklı-veli assert'i bu dosyada yok** (fotoğraf çocuk-özel değil, sınıf-özel olduğu için `daily_bulletins:783`'ün kapsadığı senaryo aynı `guardian_sees_class_on` fonksiyonunu sınar) |
| `bulletin_settings` | `bulletin_settings_staff_select` (`20260815120000:332-335`) — `org.staff` (owner/admin/teacher); veli policy'si HİÇ yok (karar k) | **MUAF** | `60_bulletins_sema.sql:475-477` ("parent ayarları GÖREMEZ" — tam kapatma, veli-veli ayrımı anlamsız çünkü hiçbir veli görmüyor) |
| `attendance_alert_templates` | `attendance_alert_templates_staff_select` (`20260816100000_g24_uyari_sema.sql:245-249`) — `attendance.alerts` veya `org.settings` (owner/admin, `20260816100000_g24_uyari_sema.sql:313`) | **MUAF** | `62_uyari_sema.sql:485-486` ("veli kilidi (negatif): parent A62 attendance_alert_templates'ta 0 satır görür") |
| `attendance_alert_rules` | `attendance_alert_rules_staff_select` (`20260816100000:251-255`) — aynı gerekçe | **MUAF** | `62_uyari_sema.sql:482-483` (aynı desen) |
| `attendance_alerts` | `attendance_alerts_staff_select` (`20260816100000:257-260`) — yalnız `attendance.alerts` | **MUAF** | `62_uyari_sema.sql:478-480` (aynı desen) |
| `mfa_recovery_codes` | **SIFIR permissive policy** (`20260817100000_g25_mfa_sema.sql:50-53` — `revoke all … from public, anon, authenticated`) | **MUAF (yapısal)** — `organization_id` kolonu bile yok, auth-seviyesi tablo (`profiles`/`rate_limits` ailesi) | `65_mfa_sema.sql:120` ("SIFIR permissive policy") + `:157` (authenticated SELECT dahi 42501 ile reddedilir — en güçlü kanıt biçimi) |

### 5.2 Öğretmen-sınıf izolasyonu

**43 eski tablo:** aynı G08 §2.2 atfı, **34/34 İZOLE** (bkz. §5.1'deki netleştirme — G08 §6
özeti "tamamı İZOLE" diyor, §2.2'nin son satırı — 621 — fiilen ŞÜPHELİ'ydi, TRUNCATE boyutu bu
görevde kapandı), değişen satır YOK (öğretmen-sınıf
boyutunda #13/#14 bulguları öğretmen dalını etkilemedi — #13 yalnız veli dalı ekledi, #14
TRUNCATE zaten hiçbir role RLS ile bağlı değildi).

**16 yeni tablo:**

| Tablo | Politika (migration:satır) | Sonuç | Nasıl test edildi (pgTAP dosyası:assert) |
|---|---|---|---|
| `locations` | `locations_select` (aynı, org-geneli) | **N/A** — kişi/sınıf bazlı ayrım yok, org'un TÜM personeli (öğretmen dahil) kampüs listesini görür | `45_locations.sql:192` (yalnız çapraz-org) |
| `user_locations` | `user_locations_select` — `user_id=auth.uid()` veya `locations.manage` | **İZOLE** — öğretmen yalnız KENDİ atama satırını görür, başka öğretmeninkini GÖREMEZ | `45_locations.sql:254` ("teacher A yalnız KENDİ satırını görür", org'da 2 satır varken 1) + K4 pozitif eşi `:259` (admin org genelini — 2 — görür) |
| `drivers` | `drivers_admin_select` — yalnız `transport.manage` | **MUAF** — rol yetmiyor, sınıf/lokasyon meselesi bile değil | `54_drivers.sql:372` ("tek-dal: teacher54 HİÇ şoför GÖREMEZ (transport.manage yalnızca owner/admin)") |
| `driver_route_assignments` | `driver_route_assignments_admin_select` | **MUAF** (aynı gerekçe) | `54_drivers.sql:372`'nin aynı rol-daralması Katman B'ye miras kalır; ayrı bir teacher-özel assert bu dosyada YOK → kısmi kanıt |
| `driver_documents` | `driver_documents_admin_select` | **MUAF** (aynı gerekçe) | aynı — kısmi kanıt |
| `guardian_court_orders` | `guardian_court_orders_select` — yalnız `org.admin` | **MUAF** — migration yorumu (satır 105-107) teacher'ı açıkça dışlıyor | `57_vasi_veli.sql:340` (assert 47 — "teacher A57 HİÇBİR kayıt GÖREMEZ (teacher dalı YOK)") |
| `class_memberships` | `class_memberships_teacher_select` (`20260815100000:86-90`) — `current_teacher_class_ids()` | **İZOLE** | `59_class_memberships.sql:275-278` (teacher59, org'da 11 satır varken YALNIZ kendi sınıfının 8 satırını görür) |
| `daily_bulletins` | `daily_bulletins_teacher_select` (`20260815120000:158-163`) — `current_teacher_class_ids()` + lokasyon | **İZOLE** | `60_bulletins_sema.sql:484-486` (negatif — başka sınıfın bülteni GÖRÜNMEZ) + `:481-483` (pozitif — kendi sınıfının draft'ı GÖRÜNÜR) |
| `bulletin_child_notes` | `bulletin_child_notes_teacher_select` (`20260815120000:225-235`) | **İZOLE** | `60_bulletins_sema.sql:490-492` (teacher sayacı — SinifA60_1'in TÜM notlarını (3) görür, org'un geri kalanı sızmaz) |
| `bulletin_reads` | `bulletin_reads_teacher_select` (`20260815120000:286-296`) | **İZOLE** | `60_bulletins_sema.sql:493-495` (kendi sınıfının TÜM okundu satırlarını (2) görür) |
| `bulletin_photos` | `bulletin_photos_teacher_select` (`20260815120000:381-391`) | **İZOLE** | `60_bulletins_sema.sql:496-498` (kendi sınıfının TÜM fotoğraflarını (2) görür) |
| `bulletin_settings` | `bulletin_settings_staff_select` — `org.staff` (teacher DAHİL) | **MUAF (ters yönde)** — sınıf ayrımı yok, org'un HER öğretmeni aynı ayarları görür (kasıtlı, org-geneli konfigürasyon) | `60_bulletins_sema.sql:499-501` ("teacher (pozitif, karar k): teacher (org.staff) ayarları GÖRÜR") |
| `attendance_alert_templates` | `attendance_alert_templates_staff_select` — `attendance.alerts` (owner/admin) | **MUAF** — rol yetmiyor | `62_uyari_sema.sql:474-475` ("rol daralması: teacher A62 attendance_alert_templates'ta 0 satır görür") |
| `attendance_alert_rules` | aynı | **MUAF** | `62_uyari_sema.sql:471-472` |
| `attendance_alerts` | aynı | **MUAF** | `62_uyari_sema.sql:468-469` |
| `mfa_recovery_codes` | sıfır policy | **MUAF (yapısal)** | `65_mfa_sema.sql:120,157` (aynı — rol fark etmeksizin herkes 42501) |

### 5.3 Lokasyon izolasyonu

**43 eski tablo:** G20 (2026-08-11/12) 19 Katman A tablosuna `location_id` ekleyip RLS'e
`current_location_ids()` daraltması kattı; G08 raporu bu tarihten ÖNCE yazıldığı için (2026-08-09)
lokasyon boyutunu hiç içermiyor — bu görevin kapsamı DEĞİL, atıf yapılacak ayrı bir denetim
kalemi yoktur. G26'da lokasyon boyutunu doğrudan ilgilendiren **tek değişen satır**:
`locations`/`user_locations`'ın kendisindeki grant hijyeni (§4 #14, G20 hijyen eki) — bu tabloların
RLS'i DEĞİL, ACL'i değişti.

**16 yeni tablo:**

| Tablo | Politika (migration:satır) | Sonuç | Nasıl test edildi (pgTAP dosyası:assert) |
|---|---|---|---|
| `locations` | `locations_select` — org-geneli, lokasyon-BAŞINA filtre YOK (kasıtlı — kampüs listesi herkese açık) | **N/A (yapısal)** — bu tablo lokasyon KATALOĞUNUN kendisi, "lokasyona göre daraltma" kavramı ona uygulanmaz; asıl sınama çapraz-ORG | `45_locations.sql:192` (owner A org B'nin lokasyonunu GÖREMEZ) |
| `user_locations` | `user_locations_select` — lokasyon filtresi YOK (kişi filtresi var) | **N/A (yapısal)** — atama tablosunun kendisi lokasyona göre değil KİŞİYE göre daraltılır (bkz. 5.2) | — |
| `drivers` | `drivers_admin_select` (`20260813100000:187-191`) — `location_id in current_location_ids(organization_id)` | **İZOLE** | `54_drivers.sql:355` (adminL1-54, driverL2'yi GÖREMEZ) + `:358` (K4 pozitif eşi — driverL1'i GÖRÜR) |
| `driver_route_assignments` | `driver_route_assignments_admin_select` (`20260813100000:195-204`) — `exists` ile `drivers.location_id` miras | **İZOLE** | `54_drivers.sql:383` ("Katman-B: adminL1-54, driverL2'nin route_assignments satırını GÖREMEZ") |
| `driver_documents` | `driver_documents_admin_select` (`20260813100000:208-217`) — aynı miras | **İZOLE** | `54_drivers.sql:386` (aynı desen) |
| `guardian_court_orders` | `guardian_court_orders_select` — `location_id` kolonu YOK | **N/A (yapısal)** — Katman B'ye bile değil, `child_guardian_id`'ye bağlı; lokasyon kavramı bu tabloya hiç uygulanmaz | `20260814100000_g22_vasi_sema.sql:61` |
| `class_memberships` | `class_memberships_*_select` — `location_id` kolonu YOK (yalnız `child_id`/`class_id`) | **N/A (yapısal)** | `20260815100000_g23_sinif_uyelik.sql:47` |
| `daily_bulletins` | `daily_bulletins_staff_select`/`_teacher_select` (`20260815120000:152-163`) — `location_id in current_location_ids(...)`; **guardian dalı MUAF** (satır 165-169, kasıtlı — veli kampüse atanmaz, çocuğunun sınıfı üzerinden görür) | **İZOLE (staff/teacher) · MUAF (guardian, kasıtlı)** | staff: `60_bulletins_sema.sql:727` (adminL1, L2 bültenini GÖREMEZ) + `:730` (pozitif eş) + `:737` (owner tüm lokasyonları görür); teacher: `:743` (sınıf filtresi geçiyor AMA lokasyon filtresi GEÇMİYOR) + `:746` (pozitif eş); guardian muafiyeti: `:776` |
| `bulletin_child_notes` | Katman B, `exists`'le `daily_bulletins.location_id` miras (`20260815120000:214-223`) | **İZOLE (staff/teacher)** | `60_bulletins_sema.sql:752` (adminL1, L2'nin çocuk notunu GÖREMEZ) + `:761` (K4 pozitif eşi — L1'in TÜM notlarını (2) görür) |
| `bulletin_reads` | Katman B, aynı miras (`20260815120000:273-282`) | **İZOLE (staff/teacher)** | `60_bulletins_sema.sql:755` (negatif) + `:764` (pozitif eşi) |
| `bulletin_photos` | Katman B, aynı miras (`20260815120000:370-379`) | **İZOLE (staff/teacher)** | `60_bulletins_sema.sql:758` (negatif) + `:767` (pozitif eşi) |
| `bulletin_settings` | `bulletin_settings_staff_select` — `location_id` kolonu YOK (org-düzeyi TEK satır, migration yorumu satır 308: "`location_id` YOK") | **N/A (yapısal)** | — |
| `attendance_alert_templates` | `attendance_alert_templates_staff_select` — `location_id` kolonu bile YOK | **N/A (yapısal)** | `20260816100000_g24_uyari_sema.sql:94` |
| `attendance_alert_rules` | `attendance_alert_rules_staff_select` — `location_id` kolonu VAR (nullable) ama RLS'te KULLANILMAZ | **MUAF (D8, kasıtlı sapma)** | `62_uyari_sema.sql:63-64` (fikstür yorumu: "D8 davranışsal kanıtı: yapılandırma tablolarında lokasyon daraltması YOK") + `:504-505` ("D8 kanıtı: admin A62 (yalnız L1'e atanmış) TÜM org-geneli attendance_alert_rules'ı görür") |
| `attendance_alerts` | `attendance_alerts_staff_select` — `location_id` yok | **MUAF (D8)** | `62_uyari_sema.sql:501-502` (aynı desen) |
| `mfa_recovery_codes` | sıfır policy, `organization_id` bile yok | **N/A (yapısal)** | `20260817100000_g25_mfa_sema.sql:37-44` |

**MUAF satırları özeti (görev kartının bilinen 3 muafiyetine ek olarak yukarıdaki tabloların
kendi MUAF/N/A satırları da işaretlidir):**

- `daily_bulletins`/`bulletin_*` **veli dalı lokasyondan MUAF** (kasıtlı —
  `20260815120000_g23_bulten_sema.sql:165-169`); artık RLS düzeyinde de test edildi
  (`60_bulletins_sema.sql:776,783`).
- `plans` kataloğu `anon` SELECT'e **bilinçli açık** (`20260727214711_platform.sql:206`) — D4
  çapası `68_g26_erisim_grant.sql:255-256`.
- `org-logos` bucket'ı **public** (marka görseli, G08 §2.2 son satırlarına atıf) — bu görevde
  dokunulmadı.
- `attendance_alert_rules`/`attendance_alerts` **lokasyondan MUAF (D8)** — G24'ün kendi bilinçli
  kararı, bu görev tarafından üretilmedi, yalnız burada belgelendi.

## 6. Karar kaydı (D1-D6)

| # | Konu | Karar | Gerekçe | Durum |
|---|---|---|---|---|
| **D1** | `report-photos` veli dalında yayın koşulu | **UYGULANDI** | Basit `guardian_child_ids` dalı + yol gizliliği (rastgele UUID) yeterli; storage policy'sinden domain tablosuna `exists` yazmak depo doktrinini (`20260805120000_medya_sema.sql:79-83`) ihlal ederdi | Kapalı |
| **D2** | Veli fotoğraf UI tüketicisi (karne kartı) | **ERTELENDİ** | Bundle payı sınırlı (bu görev apps/web'e dokunmadı); ayrı görev/karar gerekir | ⚠ Kullanıcı onayı bekliyor |
| **D3** | `guardians.national_id`/`occupation` kolon DROP | **ERTELENDİ** | Şimdilik yalnız kolon-revoke uygulandı; fiziksel DROP G07 şema temizliğiyle birlikte AYRI kullanıcı onayı ister (CLAUDE.md: "kod bloğu silmeden önce sor") | ⚠ Kullanıcı onayı bekliyor |
| **D4** | 29 tablodaki geniş `anon` grant'larının toptan geri alınması | **ERTELENDİ** | `plans` kataloğu `anon` SELECT'e BİLİNÇLİ açık (fiyatlandırma sayfası); toptan revoke bir ÜRÜN KARARIDIR, ayrı görev konusu | ⚠ Kullanıcı onayı bekliyor |
| **D5** | `invoices.note` veli-ham-REST erişimi | **KARAR KAYDI**: kolon-grant'la ÇÖZÜLEMEZ — personel AYNI `authenticated` rolüyle `note`/`fee_plan_id`/`location_id` okuyor (`apps/web/src/features/fees/api.ts:171-173`); kolon grant'ı ROL bazlıdır, veliyi personelden ayıramaz. Çözüm istenirse veli erişimi bir **DEFINER RPC'ye taşınmalıdır** | Bu görevde `invoices` tablosuna HİÇ dokunulmadı — karşıt-kanıt `68_g26_erisim_grant.sql:224-226` (`invoices.note` hâlâ okunabilir) | ⚠ Kullanıcı kararı bekliyor |
| **D6** | #19 — öğretmenin işiyle ilgisi olmayan TÜM personelin telefon/e-postasını görmesi (`staff_members` org-geneli SELECT) | **KARAR KAYDI**: "dahili rehber" olarak belgelendi; kolon-grant'la daraltılamaz (admin AYNI rolde, rehber listesi kırılır). Lokasyon daraltması **zaten var** (`20260812110000_g20_lokasyon_rls.sql:344-349`, `staff_members_teacher_select`) | Bu görevde `staff_members`'a HİÇ dokunulmadı | ⚠ Kullanıcı kararı bekliyor |

## 7. G08 raporunun bayat maddeleri (düzeltme değil, not)

`docs/audit/08-kvkk-envanteri.md` **DÜZENLENMEDİ** — aşağıdaki maddeler G08'den SONRA (2026-08-09)
gelen sürümlerde bayatlamış, yalnız burada not düşülüyor:

- **`guardians.address` ÖLÜ DEĞİL** — G08 §5 bulgu 15 bunu "ölü/toplanmayan kolon" listesine
  koymuştu; G22 yazma+okuma yolunu AÇTI (`20260814130000_g22_vasi_rpc.sql:340-372`,
  `apps/web/src/features/children/api.ts:326,417`). Bu yüzden Görev 3'ün kolon-grant izinli
  listesinde `address` KALDI (`20260818120000_g26_kolon_sigortalari.sql:89`).
- **`invoices.note` ölü DEĞİL** — `apps/web/src/features/fees/api.ts:171-173`
  (`INVOICE_LIST_SELECT`'te `note` seçiliyor) ve `:283` (`note: row.note` ile ekrana
  taşınıyor) okuyor. **Yazan bir yol YOK**: üç `insert into invoices` noktasının
  (`20260801100000_fee_rpc.sql:308`, `20260803105000_effective_features.sql:335`,
  `20260808130000_merkez_rpc_uyelik.sql:714`) hiçbiri `note` kolonunu içermiyor ve
  `supabase/functions/manage-fees/index.ts` içinde `note` hiç geçmiyor (`apps/web/src/features/fees/api.ts:573`'teki
  `note: input.note`, `recordPayment()`'ın `record-payment` payload'ında —
  `payments.note`'tur, `invoices.note` DEĞİL). Yani kolon ölü değil ama **salt-okunur**
  (D5'in de temelidir).
- **`applications.deleted_at` ölü DEĞİL** — `apps/web/src/features/lottery/api.ts:172,410` soft-
  delete filtresi olarak aktif kullanıyor.

## 8. Açık maddeler / 🔒 kullanıcı adımları

- 🔒 **Push/PR kararı kullanıcıda** (toplu push politikası — bu dalda push YOK).
- 🔒 **Prod'a migration uygulanmadı** — yalnız yerel `npx supabase db reset` (scratchpad
  kopyası); prod yalnız Actions üzerinden.
- **§5'te tam anlamıyla "kanıt bulunamadı" kalan 3 hücre** (pgTAP'ta doğrudan bir assert yok,
  yalnız RLS'in yapısal/migration-yorumu kanıtı var): `drivers`/`driver_route_assignments`/
  `driver_documents` veli-veli (§5.1). *(Düzeltme turu notu: bu liste önceden 5 hücre olarak
  yazılmıştı — iki hücre yanlıştı ve gerçek kanıtla dolduruldu: `guardian_court_orders`
  öğretmen-sınıf (§5.2) ve veli-veli (§5.1), `57_vasi_veli.sql:340`/`:343` assert'leriyle zaten
  kanıtlıydı. `user_locations` veli-veli (§5.1) de artık `45_locations.sql:294-296`
  trigger-seviyesi **kısmi** kanıtla işaretli, tam "kanıt yok" değil — ama doğrudan bir
  RLS-SELECT negatifi hâlâ eksik olduğu için burada ayrıca not edilir.)* Ayrıca
  `driver_route_assignments`/`driver_documents` öğretmen-sınıfında (§5.2) Katman A'nın
  rol-daralması assert'inin Katman B'ye miras kaldığı VARSAYILIYOR, ayrı doğrulanmadı — bu
  **kısmi kanıt** durumu da açık kalır. Öneri: takip kartı, kalan 3 tam-kanıtsız hücre için tek
  satırlık negatif SELECT denemesi (kalıp: `62_uyari_sema.sql:466-486`).
- 🔒 **Canlı duman turu** (aşağıdaki 4 madde, her biri tıklanacak ekran + beklenen sonuç):
  1. Veli hesabıyla giriş → yayınlanmış karnede fotoğrafın **açıldığının** doğrulanması.
     ⚠ **D2 gereği bu madde ŞU AN ANLAMSIZDIR** — `routes/reports/view.tsx`'te veliye açık bir
     fotoğraf UI tüketicisi YOK (bkz. §9 madde 6); RLS/storage katmanı hazır ama ekran onu henüz
     GÖSTERMİYOR. Bu madde ancak Bölüm 2 veya ayrı bir UI görevinden SONRA anlam kazanır.
  2. Yönetici → Aidat → bir çocuğun ödeme geçmişi ekranı — `payments` kolon-revoke regresyon
     kontrolü (id/amount/paid_at/method görünmeye devam etmeli, note/received_by hiç görünmemeli).
  3. Yönetici → Öğrenciler → öğrenci detayı → veli bilgileri — `guardians` kolon-revoke regresyon
     kontrolü (**adres alanı görünmeye devam ETMELİ** — D3/§7 gereği address ölü değil).
  4. Çok kampüslü bir okulda tek kampüse atanmış yönetici → Bültenler — lokasyon daraltmasının
     UI'da da göründüğünün doğrulanması (kendi kampüsü dışındaki bülten listede GÖRÜNMEMELİ).
- 🔒 **Bölüm 2'ye (maskeleme) GEÇME — kullanıcı onayı bekle.**
- `teknik-mimari.md` §19 (Karar Kaydı) güncellemesi **kullanıcı onayından SONRA** yapılacak — D1-D6
  henüz onaylanmadığı için tek-doğru-kaynak dokümanının karar kaydına şimdi yazılmadı (bilinçli
  sınır, bkz. §7.2i sonu).

## 9. Kapsam dışı bulgular

Dört görevin (Görev 1-4) kendi turlarında biriken, düzeltilmeyen, yalnız kayda geçirilen
maddeler:

1. Storage INSERT/UPDATE/DELETE policy'lerinde yol `[1]` (org) ile `[2]` (çocuğun org'u)
   arasında korelasyon yok — teorik "dosya yerleştirme" vektörü; `report-photos` bucket'ında
   teacher dalında öteden beri var. Düzeltmesi storage→tablo `exists` doktrinini (§4 #13'ün D1
   kararı) ihlal eder, ürün kararı gerekir.
2. `MAINTAIN`/`TRIGGER`/`REFERENCES` yetkileri default ACL'den `anon`/`authenticated`'ta hâlâ
   duruyor (`authenticated` 59 tablonun 57'sinde `MAINTAIN` taşıyor) — `MAINTAIN`,
   `VACUUM FULL`/`CLUSTER` kilidiyle DoS yüzeyi. Takip kartı önerisi: revoke + 68'e katalog-döngülü
   2 bekçi assert.
3. TRUNCATE bekçisi (`68_g26_erisim_grant.sql` Bölüm A) yalnız `public` şemasını tarıyor;
   `storage` şemasında 3, `supabase_functions` şemasında 2 tabloda `anon`/`authenticated`
   TRUNCATE hâlâ açık. *(Not: bu sayı bir katalog sorgusuna dayanıyor, o sorgu bu raporda
   yazılı değil — bu düzeltme turunda bağımsız yeniden doğrulanmadı. Aynı not madde 2'deki
   "57/59 tabloda `MAINTAIN`" sayısı için de geçerli. Takip kartı açılırken ikisi de yeniden
   ölçülmeli.)*
4. `locations`/`user_locations`'ta `authenticated` üçlü-revoke yarım (x/t/m — REFERENCES/
   TRIGGER/MAINTAIN yetkileri duruyor) — kart düzeyi karar, kodcu hatası değil; madde 2 ile aynı
   takip kartında kapanabilir.
5. Katman B bülten tablolarının (`bulletin_child_notes`/`bulletin_reads`/`bulletin_photos`)
   teacher-dalı lokasyon negatifleri G26'da eklendi (§4/§5.3) ama **`bulletin_settings`'in kendisi
   yapısal olarak lokasyon taşımadığı için bu kapsamda değil** — ileride ek assert gerekmiyor
   (yanlış anlaşılmaya karşı burada netleştirildi).
6. `routes/reports/view.tsx:16-25` yorumu bayat: "rota herkese açık" diyor ama rota
   `RequireStaff` içinde (`apps/web/src/routes/router.tsx:259,273` — doğrulandı, bu raporun hazırlığında yeniden
   teyit edildi). Veli fotoğraf UI tüketicisi YOK — D2 ile ERTELENDİ.
7. Storage negatif çapalarının, satırı görebilen rolle (owner `results_eq array[1]`) ayrıca
   çakılması fikri — `11_daily_reports.sql`'in (report-photos) güçlendirme önerisi, bu görevde
   Görev 1 zaten kısmen uyguladı (satır 601 pozitif eş) ama sistematik bir ikinci-tur değil.

## 10. Kapanış kontrol listesi

- [x] Tüm pgTAP yeşil — **68 dosya**; `Result: PASS` (Files=68, Tests=2733)
- [x] `rg -in "truncate" supabase/migrations` çalıştırıldı — çıktı §2'de AYNEN yazılı (2 dosya
      eşleşti, ikincisi yorum satırı, açıklaması §2'de)
- [x] `rg -n "national_id" apps/web/src` → yalnız `drivers` özellik klasörü + `features/documents/
      api.ts:235` yorumu; `guardians` bağlamında 0 eşleşme
- [x] `npm run build` + `npm run lint` hatasız; bundle payı DEĞİŞMEDİ (`apps/web` diff'te YOK)
- [x] `docs/audit/26-erisim-kontrolu.md` yazıldı — 43 eski + 16 yeni tablo üç izolasyon
      sorusuyla ve "nasıl test edildi" sütunuyla kapsandı (3 hücre tam anlamıyla "kanıt
      bulunamadı" olarak açık madde §8'e taşındı; 2 hücre bu düzeltme turunda gerçek assert
      kanıtıyla dolduruldu, 1 hücre kısmi kanıtla güçlendirildi — hiçbiri uydurulmadı)
- [x] `teknik-mimari.md` §7.2i eklendi; §19'a DOKUNULMADI
- [x] `git status --short` → **tam olarak 2 dosya** (bkz. aşağıdaki gerçek çıktı)
- [ ] **Rapor kullanıcıya sunuldu → ONAY BEKLE, Bölüm 2'ye (maskeleme) GEÇME**

```
$ git status --short
 M teknik-mimari.md
?? docs/audit/26-erisim-kontrolu.md
```

**Not (kendine-atıf paradoksundan kaçınma):** kabul kriteri "tam olarak 2 dosya"dır, satır
sayısı DEĞİL (bkz. görev kartı §4/§7) — bu yüzden burada `git diff --stat` yerine
`git status --short` kullanıldı. `--stat`'ın satır sayıları bu dosyanın kendi içeriğine
bağlı olduğundan, dosyanın SON düzenlemesinden sonra her koşuda değişir ve blok kendini
anında bayatlatır (bu raporun bir önceki sürümündeki hata buydu — bkz. Opus düzeltme turu
bulgusu). `git status --short` yalnız DOSYA listesini ve durumunu (`M`/`??`) gösterir; bu
görevin yalnız iki dosyaya dokunduğu (`supabase/` ve `apps/web/` diff'te YOK) iddiası bu
biçimde kalıcı olarak doğru kalır — dosya içeriği ne kadar düzeltilirse düzeltilsin, liste
değişmez (yalnız bir dosya eklenir/silinirse değişir, ki YAPILMADI).

*Rapor: G26 Bölüm 1 Görev 5 · Uygulayan: Sonnet (üç katmanlı protokol) · Kanıt biçimi:
dosya:satır + gerçek komut çıktısı · Bu rapor `docs/audit/26-erisim-kontrolu.md` ve
`teknik-mimari.md` §7.2i olarak İKİ dosyada tek çıktıdır; `supabase/` ve `apps/web/`'e
DOKUNULMADI.*
