# G26 — KVKK Bölüm 7: Erişim Log'u kapanış denetim raporu

Tarih: 2026-08-18 · Dal: `feat/g26-kvkk-duzeltmeleri` (Bölüm 6 kapanışının üstüne) · Kart:
`.superpowers/sdd/26-kvkk-erisim-logu/task-5-brief.md` (oturum artefaktı; izlenen kaynak: `docs/gorev-kartlari/G26-kvkk-duzeltmeleri.md`) · Kaynak
denetim: `docs/audit/08-kvkk-envanteri.md` §4.2 + bulgu **#6** (Yüksek) + bulgu **#15**'in
`audit_log.ip` parçası.

Commit zinciri: `dcb154c` (plan) → `5d96b7e` (plan-teyit-düzeltme) → `44068cc` (Görev 1 —
değiştirilemezlik sigortası) → `e39bf18` (Görev 2 — okuma loglama + IP dar dolumu) →
`c60b309` (Görev 3 — listeleme RPC'si + ekran) → `40137da` (Görev 4 — saklama altyapısı) →
`c1d9c16` (Görev 4 düzeltme turu 1 — C74 izolasyonu) → bu görev (rapor + `teknik-mimari.md`
eki, **kod yazmaz**). **Bu görev, G26 kart serisinin SON görevidir** — rapor yalnız Bölüm
7'yi değil, kartın **7 bölümlük BÜTÜNÜNÜ** kapatır (§5).

⚠ **Uyumluluk beyanı YOK.** Bu rapor "KVKK'ya uyumluyuz" demez; yalnız NE YAPILDIĞI + KANIT +
NE KALDIĞI'nı kaydeder.

---

## 0. Bu görevin kendi mikro-düzeltmeleri

Yok. Bu görev docs-only'dir (kod/migration/test dosyasına dokunmadı) — kartın kendi
kapsamı (§1.1) "başka HİÇBİR dosyaya dokunulmaz" der. Görev 1-4'ün kendi düzeltme turları
(G1→G2-ilk-iş, G2→G3-ilk-iş, G3→G4-ilk-iş §0.5, G4 düzeltme turu 1) zaten kendi görev
commit'lerinde tamamlandı ve `.superpowers/sdd/26-kvkk-erisim-logu/progress.md`'de kayıtlı
— burada tekrar edilmez, yalnız §3'te karar kaydı olarak referans verilir.

---

## 1. Kart 7. maddesinin üç şartı × kanıt

Kaynak: `docs/gorev-kartlari/G26-kvkk-duzeltmeleri.md:54-57` ("7. ERİŞİM LOG'U").

| Şart | Kanıt (dosya:satır) |
|---|---|
| (a) Kim / ne zaman / hangi öğrencinin hangi kişisel verisine erişti | Dört okuma-izi RPC'si: `driver.national_id_viewed` (G21, `packages/shared/src/audit-actions.ts:199`), `pii.viewed` (Bölüm 2, `:294`, `log_pii_view` — `supabase/migrations/20260822110000_g26_erisim_log_okuma.sql:232-298`), `data.exported` (Bölüm 6, `packages/shared/src/audit-actions.ts:51`, `log_data_export` — aynı dosya `:301-360`), `health.viewed` (bu bölüm, YENİ — `:314`, `get_child_health_summary` — aynı dosya `:127-224`, satır 199-201/214-216'daki iki `insert into audit_log`). `audit_log` şeması `actor_id`/`created_at`/`entity_type`/`entity_id` kolonlarını taşır (`supabase/migrations/20260727223254_operations.sql:69-79`); `ip inet` kolonu artık DAR doldurulur (bkz. §2 madde 3, `request_ip()` — aynı dosya `:63-89`, üç RPC'de çağrılır: `:178,287,341`). |
| (b) Log'lar değiştirilemez | `supabase/migrations/20260822100000_g26_erisim_log_sigorta.sql`: üç ayrı `revoke insert, update, delete on table public.audit_log from {public,anon,authenticated}` (`:49-51`) + `audit_log_degistirilemez()` BEFORE UPDATE trigger'ı (`:59-76`, `service_role` DAHİL hiçbir yol satır değiştiremez — trigger ACL'in ÜSTÜNDE çalışır). DELETE trigger'ı BİLEREK yok (`:28-31,78-79` — imha ≠ değiştirme, D1/D6 ayrımı, §3). pgTAP kanıtı `supabase/tests/database/74_g26_erisim_logu.sql`: Blok A (ACL negatifleri + K4 pozitifi, `:78-110`), Blok B (policy envanteri — İKİ policy, `:111-141`), Blok C (trigger — `postgres` rolünde `throws_ok('P0001','audit_log_degistirilemez')`, `:142-183`), Blok D (PostgREST rolüyle UPDATE reddi — gerçek istemci yolu, `:184-281`). |
| (c) Yöneticiye log görüntüleme ekranı | `get_audit_entries(p jsonb)` DEFINER RPC'si (`supabase/migrations/20260822120000_g26_erisim_log_ekran.sql:39-146`, kapı `role_can(...,'org.privacy')` — YALNIZ owner, `:93-95`) + `/settings/privacy` "İşlem ve Erişim Kayıtları" kartı (`apps/web/src/routes/settings/privacy.tsx:724-732`, bileşen `apps/web/src/features/privacy/components/erisim-kayitlari.tsx`) — tarih aralığı + işlem türü filtresi, keyset "Daha eski kayıtlar" sayfalaması, 4 durum (yükleniyor/boş/hata/yetkisiz, bileşen kendi `UnauthorizedState` dalını taşır — `:44-49`). |

Kabul kriteri satırı (`docs/gorev-kartlari/G26-kvkk-duzeltmeleri.md:65`, "Erişim log'u çalışıyor")
yukarıdaki üç kanıtla birlikte **İŞARETLENDİ** — üçü de repoda gerçek kod olarak doğrulandı
(kartın gereksinim metni kopyalanmadı, dosyalar bizzat açılıp okundu).

---

## 2. Kapanan G08 bulguları

Kaynak: `docs/audit/08-kvkk-envanteri.md`.

### #6 (Yüksek) — "Okuma erişimi loglanmıyor" → KAPANDI

- **Önce:** `docs/audit/08-kvkk-envanteri.md:846` — "audit_log yalnız yazma eylemleri (~50
  action, tümü mutasyon); sağlık verisini kim görüntüledi yanıtlanamaz (`child.view` yetki
  anahtarı var ama izlenmiyor); `ip` kolonu hiç doldurulmuyor; audit_log süresiz büyüyor;
  denetim kaydı ekranı yok".
- **Şimdi:** Dördü de kapandı — okuma loglama (§1(a)), değiştirilemezlik (§1(b)), IP dar
  dolumu (§2 madde 3), görüntüleme ekranı (§1(c)), saklama altyapısı (§2 madde 4, madde 1e).
- **Bu, kartın "Raporda Kritik ve Yüksek işaretli bulgu kalmadı" kabul kriterinin
  (`docs/gorev-kartlari/G26-kvkk-duzeltmeleri.md:60`) SON PARÇASIDIR** — bu kart serisinin
  kapatmayı ÜSTLENDİĞİ son Kritik/Yüksek bulgudur; G08 listesinin BÜTÜNÜ için bkz. §5 (orada
  #3 ve #5'in AÇIK kaldığı ayrıca yazılıdır). Bu bir uyumluluk beyanı DEĞİLDİR — yalnız
  "hangi bulgu hangi kod yoluyla kapandı" tespitidir.

### #15'in `audit_log.ip` parçası → DAR DOLUM kararıyla KAPANDI (D3)

- **Önce:** `docs/audit/08-kvkk-envanteri.md:855` — "`audit_log.ip` … veri minimizasyonu
  ilkesine aykırı şema fazlalığı … Kaldırma migration'ı veya 'ileride kullanılacak' karar
  kaydı … `audit_log.ip` #6 ile bağlantılı: **ya doldur ya kaldır**".
- **Karar:** kolon **KALDI**, **DAR** dolduruldu — yalnız üç okuma-izi RPC'si (`health.viewed`,
  `pii.viewed`, `data.exported`) `request_ip()` çağırır (`20260822110000_g26_erisim_log_okuma.sql:178,287,341`,
  §rg kapıları'nda doğrulandı — bu dosyanın DIŞINDA hiçbir yerde `request_ip()` çağrısı yok).
  ~90 yazma-eylemi IP YAZMAZ.
- **Gerekçe (kart brief'inin bağlayıcı notu):** her yazma olayına IP koymak veri
  minimizasyonu ilkesine aykırı olurdu (KVKK m.4 "amaçla bağlantılı, sınırlı ve ölçülü olma")
  — IP yalnız *erişim izi* niteliğindeki (okuma-olayı) üç RPC'de bir kanıt zenginleştirmesi
  olarak eklenir, rutin CRUD yazımlarına genel bir izleme katmanı olarak eklenmez.
  `request_ip()` FAIL-OPEN'dır (`:74-86` — başlık yoksa/bozuksa NULL döner, log satırı IP'siz
  yine yazılır; IP kaybı erişim kaydının kendisini engellemez).

### §4.2 madde 1e — "audit_log tablosunun kendisi için saklama/temizlik YOK" → altyapı KURULDU (prod İNERT)

- **Önce:** `docs/audit/08-kvkk-envanteri.md:800` — "audit_log süresiz büyüyor … bu tablo
  için bir saklama süresi belirtilmemiş … avukat/KVKK gözden geçirmesinde netleştirilmeli".
- **Şimdi:** `retention_policies.data_category` CHECK'i `'islem_kaydi'` ile genişledi
  (`supabase/migrations/20260822130000_g26_erisim_log_saklama.sql:58-62`); `purge_audit_log()`
  DEFINER (aynı dosya `:279-326`) + `cron.schedule('purge-audit-log','15 2 * * *',...)`
  (`:355-356`); `retention_months` NULL = imha KAPALI (prod'da bugün hiçbir org'un `islem_kaydi`
  satırı yok → cron fiilen İNERT, `:1-53` başlık bloğu). Saklama kartına ikinci satır
  ("İşlem günlüğü (audit)") eklendi (`apps/web/src/routes/settings/privacy.tsx:690-703`).
- **⚠ KAPANIŞ BEYANI DARALTILMASI (bağlayıcı, kart karar kaydı — bkz. §3 K11):** yukarıdaki
  "kapandı" beyanı **YALNIZCA org-bazlı `audit_log` satırlarını** kapsar. `audit_log.organization_id`
  NULLABLE'dır (`20260727223254_operations.sql:71`, `on delete set null`) ve
  `consume_mfa_recovery_code` BİLEREK NULL org yazar (`20260817120000_g25_mfa_rpc.sql:131`).
  `purge_audit_log()`'un `delete … using retention_policies rp where rp.organization_id =
  al.organization_id` join'i (`20260822130000:299-306`) bu NULL-org satırlarıyla HİÇBİR ZAMAN
  eşleşmez — bu satırlar hiçbir saklama politikasına bağlanamaz, **süresiz büyümeye devam
  eder**. Davranış fail-closed'dır (yanlış silme YOK) ve kart bunu istemedi — ama "audit_log
  saklama sorunu kapandı" cümlesi bu sınır olmadan yanıltıcı olurdu. Ayrıntı: §7 madde 6.

### §4.2 madde 2b — "SELECT/okuma erişimi … loglanıyor mu → YOK" → KISMEN kapandı (bilinçli sınırla)

- **Önce:** `docs/audit/08-kvkk-envanteri.md:802` — "Hiçbir okuma/görüntüleme (özellikle
  özel nitelikli sağlık verisi) audit_log'a yazılmıyor … Öneri: `get_child_health_summary`
  gibi özel-nitelikli-veri okuyan RPC'lere en azından düşük-hacimli bir 'health.viewed' audit
  satırı … eklenmesi".
- **Şimdi:** `get_child_health_summary` artık veri DÖNDÜĞÜ İKİ dalda (personel + rızalı veli)
  `health.viewed` yazıyor (`20260822110000_g26_erisim_log_okuma.sql:191-224`); rıza-yok
  dönüşünde YAZMAZ (erişim gerçekleşmedi, `:221-222`). **KISMEN** işaretlenir çünkü D2 kararı
  gereği toplu liste/roster RPC'leri (`get_org_health_roster`, sağlık listesi RPC'si)
  BİLİNÇLİ olarak dışarıda bırakıldı — bkz. §7 madde 2 (v1.1 değerlendirmesi).

### §4.2 madde 2c — "`audit_log.ip` kolonu dolduruluyor mu → HAYIR" → KAPANDI (dar dolum)

- **Önce:** `docs/audit/08-kvkk-envanteri.md:803` — "IP adresi hiçbir yazma işleminde
  yakalanmıyor — kolon ölü/kullanılmıyor".
- **Şimdi:** `request_ip()` (`20260822110000:63-89`) `current_setting('request.headers',
  true)::jsonb ->> 'x-forwarded-for'` okur (PostgREST GUC'u — EF aracılığı GEREKMEZ) ve üç
  erişim-izi RPC'sinde çağrılır. Bu madde #15'in ip parçasıyla AYNI kapanıştır (yukarıda
  tekrarlanmaz).

---

## 3. Karar kayıtları

### D1-D7 (plandan `docs/plans/26-kvkk-erisim-logu.md:118-128`, AYNEN aktarılmıştır)

| # | Konu | Karar |
|---|---|---|
| D1 | Değiştirilemezlik modeli: grant-revoke (insert/update/delete × 3 rol) + BEFORE UPDATE trigger (service_role DAHİL); DELETE trigger'ı YOK — imha (D6) meşru silmedir, değiştirme değildir | **EVET — Görev 1** |
| D2 | Okuma loglama kapsamı: yalnız TEKİL sağlık özeti okuması (`health.viewed`, DB-içi aynı transaction; veli dahil; rıza-yok boş dönüşte log YOK); toplu liste/roster LOGLANMAZ (hacim) — reveal `pii.viewed` + export `data.exported` ile birlikte üçlü "erişim izi" | **EVET — Görev 2** |
| D3 | `audit_log.ip` kolonu KALIR ve DAR doldurulur (yalnız erişim-izi RPC'leri: health.viewed + log_pii_view + log_data_export; `request.headers` GUC — EF gerekmez; IP alınamazsa log IP'siz yine yazılır) — G08 #15'in ip parçası kapanır | **EVET — Görev 2** |
| D4 | Ekran yerleşimi: `/settings/privacy` içinde kart (org.privacy = YALNIZ owner; yeni route YOK — bundle marjı 0.58 KB); admin'in DB-seviyesi SELECT hakkı DEĞİŞMEZ, ekran owner'a | **EVET — Görev 3** |
| D5 | Ekranda ham `diff` JSON'u GÖSTERİLMEZ; satır = tarih · kişi · Türkçe işlem etiketi (TÜM katalog anahtarlarına eksiksiz map + derleme-anı ve çalışma-anı bekçileri) · ilgili kayıt türü · IP | **EVET — Görev 3** |
| D6 | audit_log saklama altyapısı DAHİL: `retention_policies`'e `islem_kaydi` kategorisi (NULL=KAPALI, prod İNERT, süre 🔒 hukukçu) + `purge_audit_log` cron + saklama kartına ikinci satır (prefill K5 aynen) | **EVET — Görev 4** |
| D7 | Kapsam-dışı beyanları: genel RLS-seviyesi SELECT loglama Postgres'te yapılamaz (pgAudit v1.1 adayı); toplu-okuma loglaması v1.1 değerlendirmesi; platform logları dışarıda; purge_queue EF ayrı görev | **EVET — karar kaydı rapora** |

### Uygulama sırasında doğan EK karar kayıtları (K1-K11, dosya:satır kanıtıyla)

| # | Karar | Kanıt |
|---|---|---|
| K1 | `get_child_health_summary` tabanı KANONİK `20260812130000_g20_lokasyon_okuma.sql:528-606`'dır (plandaki ilk taslağın çapası `20260805170000_saglik_rpc.sql:245` ESKİ tanımdı — ondan kopyalamak G20'nin kampüs kapısı + `role_can`'ını SİLERDİ, çapraz-kampüs sağlık sızıntısı doğardı). Opus keşif-teyidi ÇELİŞKİ #1 olarak yakaladı, kart metni düzeltildi (olgu düzeltmesi, karar değişikliği değil). | `supabase/migrations/20260822110000_g26_erisim_log_okuma.sql:16-18,97-99` (başlık yorumu, "TABAN KANONİK … ESKİDİR, oradan KOPYALANMADI") + `.superpowers/sdd/26-kvkk-erisim-logu/progress.md:28` |
| K2 | Log **dala** göre yazılır, **değere** göre değil — `special_condition` NULL olsa (boş sağlık profili) bile veri DÖNDÜĞÜ dalda satır yazılır. | `20260822110000_g26_erisim_log_okuma.sql:107-111,191-204` (yorum + iki insert) + pgTAP Blok G "Boş profil dalı (KRİTİK — dal-tabanlı log kanıtı, DEĞERE göre DEĞİL)" (`74_g26_erisim_logu.sql:387-403`) |
| K3 | Veli veri paketi indirmesi artık `data.exported` + `health.viewed` İKİ satır yazar (Bölüm 6'nın `fetchVeliSaglikOzeti`'nin bu RPC'yi çağırması sonucu) — bu İSTENEN davranıştır (sağlık verisine GERÇEKTEN erişildi). | `20260822110000_g26_erisim_log_okuma.sql:119-124` ("İzleyici notu (kapsam sızması DEĞİL)") |
| K4 | `get_audit_entries`'in `aktor_var` bayrağı: "Sistem" (cron — `actor_id` NULL) ile "Bilinmeyen" (profilsiz aktör) AYRI dallardır; ham `actor_id` UUID'si istemciye HİÇ dönmez (D5 veri minimizasyonu). | `20260822120000_g26_erisim_log_ekran.sql:128-139` (`left join profiles` + `(s.actor_id is not null)`) + pgTAP Blok R "Aktör adı çözümü — ÜÇ dal" (`74_g26_erisim_logu.sql:787-824`) |
| K5 | `islem` filtresi için SQL'de kapalı-liste AYNASI YAZILMADI — ~95 anahtarlık kataloğun (`audit-actions.ts`) SQL'e kopyası ikinci bir doğru-kaynak yaratıp kayardı; katalog disiplini **yazma** tarafında bağlayıcı kalır, filtre yalnız parametreli eşitlik (`al.action = v_islem`) — katalog dışı değer BOŞ küme döner, bilgi sızdırmaz. | `20260822120000_g26_erisim_log_ekran.sql:28-30,108-114` |
| K6 | `get_retention_summary` TEK satır kaldı (çok-satıra geçmek 72'nin 14 skaler alt sorgusunu ve `api.ts:481-503` sözleşmesini kırardı), dört `islem_kaydi_*` kolonu EKLENDİ → kolon kümesi değiştiği için `create or replace` `42P13` ile düşer → `drop function` + grant dörtlüsü YENİDEN yazılmak ZORUNDA (`72_g26_saklama.sql:1018-1021`'in ACL assert'leri bu duruşu kilitler — düşerse kırmızı verirler). | `20260822130000_g26_erisim_log_saklama.sql:22-26,157-274` (DROP+CREATE bloğu + grant dörtlüsü `:270-273`) |
| K7 | `son_imha_at` `entity_type='children'` ile daraltıldı — `purge_audit_log`'un YENİ `entity_type='audit_log'` yazımıyla karışmasın diye (aksi halde alan sessizce audit imhasının zamanını gösterirdi). | `20260822130000_g26_erisim_log_saklama.sql:238-246` |
| K8 | `save_retention_policy`'nin KAPI 3'ü kategori listesini SABİT kodluyordu (`20260820120000:177-181`) — CHECK genişlemesi TEK BAŞINA yetmedi (RPC gövdesi ayrıca kısıtlıydı), dar bir güncelleme yapıldı (imza `(jsonb)` değişmedi, `create or replace` yeterliydi). `not in` YASAK disiplini korundu — açık OR biçimi kullanıldı. | `20260822130000_g26_erisim_log_saklama.sql:98-105` ("`not in` YASAK … açık OR biçimi kullanılır") |
| K9 | `privacy.tsx`'in statik "İşlem günlüğü → Süresiz" satırı DİNAMİKLEŞTİRİLDİ — kategori artık yapılandırılabilir olduğundan sabit "Süresiz" metni yanlış bilgi olurdu; `ayrilanCocuk` satırının AYNI kalıbı (`ayrilanCocukSuresi` fonksiyonu) yeniden kullanıldı. | `apps/web/src/features/privacy/messages.ts:317-321` + `apps/web/src/routes/settings/privacy.tsx:690-703` |
| K10 | `audit_log`'un policy envanteri İKİ policy içerir: `audit_log_select` (owner/admin SELECT) + G25'in `mfa_aal2_kapisi`'si (RESTRICTIVE, aal2 kapısı) — Görev 1'in policy-envanteri pgTAP assert'i bu ikiliye göre yazıldı (plandaki ilk taslak "yalnız audit_log_select" bekliyordu, kart düzeyinde düzeltildi). | pgTAP Blok B "Policy envanteri — İKİ policy var" (`74_g26_erisim_logu.sql:111-141`) + `.superpowers/sdd/26-kvkk-erisim-logu/progress.md:33` |
| K11 | **§4.2 madde 1e'nin kapanış beyanı NULL-org `audit_log` satırlarıyla SINIRLIDIR** — `consume_mfa_recovery_code`'un bilinçli NULL-org yazımı hiçbir saklama politikasıyla eşleşmez, kod DEĞİŞMEDİ (fail-closed, kart bunu istemedi); rapor beyanı bu sınırla daraltıldı (bkz. §2 madde 1e ve §7 madde 6). | `supabase/migrations/20260817120000_g25_mfa_rpc.sql:131` + `20260727223254_operations.sql:71` (`organization_id … on delete set null`) + `.superpowers/sdd/26-kvkk-erisim-logu/progress.md:55` (Önemli-2 ruling) |

K1-K10 kartın kendi görev metinlerinde/Opus keşif-teyidinde zaten vardı (Görev 1-4 kartları,
`task-5-brief.md:80-89`); K11 bu raporun kendi daraltma kararıdır (task-5-brief.md'nin
bağlayıcı notu #1, giriş talimatı). Hepsi bu oturumda dosya bizzat açılarak yeniden
doğrulandı.

---

## 4. `teknik-mimari.md` eki

`### 7.2m G26 Bölüm 7 — Erişim log'u` başlığı `### 7.2l G26 Bölüm 6 — Veri sahibi hakları`
bölümünün SONUNA, `### 7.3 MVP sonrasına bırakılan tablolar` başlığından HEMEN ÖNCE eklendi
(`grep -n '^### 7.3' teknik-mimari.md` ile bu oturumda GÜNCEL satır — 2199, eklemeden önce —
yeniden bulundu, körlemesine eski satır numarasına güvenilmedi; bkz. §Doğrulama). İçerik
`7.2k`/`7.2l`'nin ton/uzunluk ölçüsünde: değiştirilemezlik modeli (grant-revoke üçlüsü +
BEFORE UPDATE trigger'ı + DELETE trigger'ının BİLEREK olmadığı), okuma izi dörtlüsü (dört
RPC + toplu okumanın D2 gereği bilinçli dışarıda kalması), IP dar dolumu (`request_ip()` +
GUC + fail-open + XFF sınırı için `docs/audit/26-riza.md` R6'ya atıf), ekran (`get_audit_entries`
sözleşmesi, `diff` YOK, keyset 50+`daha_var`, COUNT yok, yalnız owner, admin'in DB-seviyesi
SELECT hakkının DEĞİŞMEDİĞİ, aktör üç dalı), saklama (`retention_policies.islem_kaydi` +
`purge_audit_log` + cron `15 2`, NULL=KAPALI, prod İNERT, süre 🔒 hukukçu — ve K11'in NULL-org
sınırı burada da AÇIKÇA belirtildi), pgTAP kanıtı (`74_g26_erisim_logu.sql`, Files 73→74,
`plan(115)`'in dört görev boyunca büyümesi), bundle (privacy lazy chunk'ında kalındığı, entry
DEĞİŞMEDİĞİ — gerçek ölçüm §Doğrulama'da).

`## 16. KVKK ve Çocuk Verisi` bölümünün "Erişim kaydı `audit_log`'da (katalog §7.2c); VERBİS
gerekliliğini avukata sor." satırının (satır 3970) yanına kısa bir **UYGULANDI — §7.2m** notu
eklendi (mevcut madde SİLİNMEDİ/yeniden yazılmadı, yalnız ekleme yapıldı — Bölüm 5/6'nın
"UYGULANDI — §7.2k" / "KISMEN UYGULANDI — §7.2l" notlarıyla AYNI kalıp). Hukuki tavsiye
cümlesi/uyumluluk beyanı YAZILMADI (bölümün kendi "Hukuki tavsiye değildir" uyarısı, satır
3904, aynen kaldı).

---

## 5. KART BÜTÜNÜ — Bölüm 1-7 kapanış tablosu

**Bu, G26 kart serisinin SONUDUR.** Her satırın "Kalan 🔒" hücresi ilgili raporun kendi
kullanıcı-adımları bölümü OKUNARAK dolduruldu (uydurulmadı).

| Bölüm | Konu | Durum | Rapor | Kalan 🔒 (özet) |
|---|---|---|---|---|
| 1 | Erişim kontrolü | TAMAM | `docs/audit/26-erisim-kontrolu.md` | Canlı duman (4 madde: veli-fotoğraf D2-anlamsız not, aidat/veli kolon-revoke regresyonu, çok kampüslü bülten daraltması) + push/PR kararı; 3 hücrede yalnız yapısal/dolaylı kanıt var, doğrudan negatif SELECT eksik (takip kartı önerisi, bloklayıcı değil) |
| 2 | Maskeleme | TAMAM | `docs/audit/26-maskeleme.md` | Canlı duman (N4: iki temada Göster/Gizle turu, ekran okuyucu, "Raporu Yazdır"+"Metin Kopyala" maskeli çıktı, `/dev/showcase` 4 durum) + push/PR kararı (N5; ⚠ g09 hotfix hâlâ push bekliyor) |
| 3 | Sızıntı kapatma | TAMAM (kısmi — bkz. not) | `docs/audit/26-sizinti.md` | Sentry hesabı/DSN açılması + `SENTRY_AUTH_TOKEN`/`SENTRY_ORG`/`SENTRY_PROJECT` secret'ları (scrub'lar DSN açılana kadar teorik kalır); DSN açılırken bundle boşluğunun 0.61→0.16 KB'a düştüğünün yeniden ölçülmesi; push/PR kararı. **Not:** bu raporun kendisi "#3 (Yüksek, Gemini filtresiz veri) hâlâ AÇIK — bu bölümle 'Kritik ve Yüksek kalmadı' denemez" der (bkz. altındaki kabul-kriteri notu) |
| 4 | Rıza altyapısı | TAMAM | `docs/audit/26-riza.md` | Hukukçu metinleri (aydınlatma + 2 açık rıza, Gemini alt-yüklenici cümlesi dahil) + Google veri işleme yeri teyidi + Supabase edge XFF davranışı teyidi + canlı duman (6 madde) + push/PR kararı — hukukçu maddesi **MAIN ön koşulu** |
| 5 | Saklama ve imha | TAMAM | `docs/audit/26-saklama.md` | Saklama sürelerinin hukukçu onayıyla girilmesi (bugün alan boş, imha KAPALI) + canlı duman (süre gir → özet gör → boşalt; PROD'DA İMHA KOŞTURULMAZ) + aydınlatma metninin saklama bölümü güncellemesi (hukukçu) + push/PR kararı |
| 6 | Veri sahibi hakları | TAMAM | `docs/audit/26-haklar.md` | Hukukçu (`legal/kvkk-basvuru.md` + kısıtlama kapsamı teyidi + `medication_logs` sorusu) + canlı duman (10 madde) + push/PR kararı — hukukçu maddesi **MAIN ön koşulu** |
| 7 | Erişim log'u | TAMAM | `docs/audit/26-erisim-logu.md` (bu rapor) | Bkz. §6 aşağıda (9 madde) — hukukçu maddesi **MAIN ön koşulu** |

### TOPLU 🔒 listesi (kart serisinin bütününden kalan, tek yerde)

1. **Hukukçu onayları (main'e merge ÖN KOŞULU, üç bölümden birikimli):** aydınlatma +
   2 açık rıza metni (Bölüm 4) + Gemini alt-yüklenici cümlesi + Google veri işleme yeri
   teyidi + Supabase edge XFF davranışı teyidi (Bölüm 4) + ayrılan-çocuk saklama süresi +
   aydınlatma metninin saklama bölümü (Bölüm 5) + `legal/kvkk-basvuru.md` + kısıtlama
   kapsamı teyidi + `medication_logs` sorusu (Bölüm 6) + **audit_log (`islem_kaydi`)
   saklama süresi** (Bölüm 7, bu rapor).
2. **Sentry hesabı/DSN + secret'ları** (Bölüm 3) — scrub'ların canlı doğrulaması buna bağlı.
3. **Canlı duman turları** (bölüm başına ayrı liste, toplamda ~30 madde) — Bölüm 1 (4),
   Bölüm 2 (N4, çok maddeli), Bölüm 4 (6), Bölüm 5 (1), Bölüm 6 (10), Bölüm 7 (bu rapor §6,
   9 madde — bazıları duman, bazıları prosedürel).
4. **Push/PR kararı** — TÜM bölümlerde tekrarlanan, aşama kapanışında TEK karar (CLAUDE.md
   "Süreç: push/deploy" politikası); ⚠ `g09` hotfix (`fix/g09-medya-anon`) hâlâ push
   bekliyor, merge sırası hafızada kayıtlı (G22→G23→G24→G25→G26).
5. **Bölüm 1'in 3 hücresi** — doğrudan negatif SELECT pgTAP assert'i eksik (yapısal kanıt
   var), takip kartı önerisi.
6. **Bölüm 3'ün #3 (Yüksek) açık bulgusu** — Gemini'ye filtresiz kişisel veri gitmesi, bu
   kart serisinin KAPSAMI DIŞI bırakılmıştı (Bölüm 4'ün rıza/aydınlatma katmanına bağlı).

### Kabul kriteri eşlemesi — "Raporda Kritik ve Yüksek işaretli bulgu kalmadı"

Kaynak: `docs/gorev-kartlari/G26-kvkk-duzeltmeleri.md:60`. G08'in (`docs/audit/08-kvkk-envanteri.md`
§5) Kritik/Yüksek bulgu listesi × hangi bölümde kapandığı:

| # | Önem | Bulgu | Kapandığı bölüm |
|---|---|---|---|
| 1 | Kritik | Silme hakkı fiilen işlemiyor | Bölüm 5 (erişim kısıtlama) + Bölüm 6 (`cocuk_silinmemis`/`veli_silinmemis` doğrulama kapıları) |
| 2 | Kritik | Aydınlatma metni uygulamada gösterilmiyor | Bölüm 4 (metin gösterim akışı — içerik 🔒 hukukçu) |
| 3 | Yüksek | Google Gemini'ye kişisel veri filtresiz gidiyor | **AÇIK** — Bölüm 3 raporu bunu açıkça KAPSAM DIŞI bırakmıştı (rıza/aydınlatma katmanına bağlı, Bölüm 4'ün konusu değil, hiçbir bölüm bunu çözmedi); bu kart serisi bu maddeyi KAPATMADI |
| 4 | Yüksek | Sentry scrub'sız | Bölüm 3 (`sendDefaultPii:false` + `beforeBreadcrumb`) |
| 5 | Yüksek | Koşulsuz print-area karışması | Bölüm 3 kapsamı DIŞI bırakılmıştı (G06 B1 devri, farklı kart) — bu kart serisinin konusu değil |
| 6 | Yüksek | Okuma erişimi loglanmıyor | **Bölüm 7 (bu rapor)** — §1/§2 |
| 7-21 | Orta/Düşük | (rıza/veli-geri-çekme, veri paketi sağlık, medya rızası, TCKN kolonları, çerez, vb.) | Bölüm 4/5/6'ya dağılmış, ayrıntı ilgili raporlarda |

**Sonuç — bu kart serisiyle "Kritik ve Yüksek bulgu kalmadı" denemez:** bulgu #3 (Yüksek,
Gemini) ve bulgu #5 (Yüksek, print-area — G06 devri, ayrı kart) **AÇIK** kalır. Bu, Bölüm
3 raporunun (`docs/audit/26-sizinti.md` §8) zaten yazdığı tespitle AYNIDIR, burada
tekrarlanmıştır — kartın 7 bölümü TAMAMLANDI ama G08'in Kritik/Yüksek listesinin TAMAMI bu
kart serisinin kapsamında değildi (özellikle #3 üçüncü-taraf veri işleyici sınıfı, kart
Bölüm 3'te bilinçli olarak dışarıda bırakılmıştı). Bu bir uyumluluk beyanı DEĞİLDİR.

---

## 6. 🔒 Kullanıcı adımları (Bölüm 7'ye ait)

1. **Canlı duman — sağlık özeti erişimi:** Yönetici/öğretmen olarak giriş yap → bir çocuğun
   sağlık özetini aç (`/health` veya öğrenci detayı sağlık kartı) → `/settings/privacy` →
   "İşlem ve Erişim Kayıtları" kartında YENİ bir `Sağlık özeti görüntülendi` (`health.viewed`)
   satırının belirdiğini VE bu satırın **IP kolonu dolu** olduğunu doğrula.
2. **Canlı duman — veli aktörlü sağlık erişimi:** Rızalı bir çocuğun velisi olarak portale
   giriş yap → künye/sağlık kartını aç → owner hesabıyla "İşlem ve Erişim Kayıtları" kartını
   aç → aynı `health.viewed` satırının bu kez **veli aktör adıyla** göründüğünü doğrula.
3. **Canlı duman — rızasız çocukta satır YAZILMAMALI:** sağlık verisi rızası OLMAYAN bir
   çocukta veli künye kartını aç (özet maskeli dönmeli) → "İşlem ve Erişim Kayıtları"
   kartında bu erişim için **HİÇBİR** `health.viewed` satırının yazılmadığını doğrula.
4. **Canlı duman — reveal/export IP regresyonu:** maskeli bir alanı aç (`pii.viewed`) ve/veya
   veri paketi indir (`data.exported`) → her iki satırın da IP kolonunun **dolu** kaldığını
   doğrula (bu iki RPC Bölüm 2/6'dan devrediyordu, bu görev yalnız `ip` ekledi — regresyon
   kontrolü).
5. **Ekran — filtre ve sayfalama:** "İşlem ve Erişim Kayıtları" kartında tarih aralığı
   filtresi + işlem türü seçicisi ile daraltma yap, ardından "Daha eski kayıtlar" düğmesiyle
   keyset sayfalamanın çalıştığını (yinelenen/atlanan satır olmadan) doğrula.
6. **UPDATE reddi (SQL editöründen):** Supabase Studio → SQL Editor'de şu komutu çalıştır:
   ```sql
   update audit_log set action='x' where organization_id='<gerçek bir org id>';
   ```
   Beklenen sonuç: `ERROR: audit_log_degistirilemez` (P0001) — `service_role`/`postgres`
   dahil hiçbir bağlantı satırı değiştiremez (pgTAP kanıtı: `74_g26_erisim_logu.sql:142-183`,
   birebir aynı komut kalıbıyla).
7. **Saklama kartı — "İşlem günlüğü (audit)" satırı:** `/settings/privacy` → Saklama ve İmha
   kartında bu satırın SÜRE ALANININ BOŞ geldiğini (sistem hiçbir süre ÖNERMİYOR) doğrula;
   bir değer girip kaydettikten SONRA sayfayı yenile, KAYITLI değerin dolu geldiğini
   (prefill) doğrula.
8. **Hukukçu (MAIN ön koşulu):** `audit_log` (`islem_kaydi` kategorisi) saklama süresi +
   Bölüm 4-6'dan devreden metin/süre onayları (§5 TOPLU 🔒 listesi madde 1) — bu onaylar
   OLMADAN `main`'e merge YAPILMAZ (CLAUDE.md "Süreç: push/deploy" — MVP kilometre taşı
   merge'i kullanıcı onayına bağlıdır).
9. **Push / PR kararı** (aşama kapanışı, toplu push politikası — CLAUDE.md) — bu kart
   serisinin (Bölüm 1-7) TAMAMI bittiği için artık bir "aşama kapanışı" adayıdır; push/PR/
   `dev`'e merge kararı kullanıcıya aittir, ajan push YAPMAZ.

---

## 7. Devir / açık maddeler

1. **pgAudit (v1.1 adayı, D7):** Postgres'te RLS katmanında genel tablo-okuması (SELECT)
   loglanamaz — bu yalnız `pgAudit` uzantısıyla mümkündür. Bu bölümün kapsamı DIŞI bırakıldı
   (kart brief'i, D7).
2. **Toplu-okuma loglaması (liste/roster) — D2 gereği loglanmadı:** `get_org_health_roster`,
   sağlık listesi RPC'si vb. hacim gerekçesiyle dışarıda bırakıldı; v1.1 değerlendirmesi.
3. **`purge_queue` işleyen Edge Function** — Bölüm 5 devri, ayrı görev (storage'daki fiziksel
   dosyalar hâlâ silinmiyor).
4. **`lottery_snapshots`, personel veri paketi indirme, `medication_logs` saklama sorusu** —
   Bölüm 5/6 devirleri, süregelen.
5. **Platform (Supabase/Netlify) logları** — kapsam dışı, D7.
6. **⚠ `audit_log`'un NULL-org satırları saklama kapsamı DIŞINDA (G4 inceleme devri, K11).**
   `purge_audit_log`'un join'i `rp.organization_id = al.organization_id`; ama
   `audit_log.organization_id` NULLABLE (`20260727223254_operations.sql:71`, `on delete set
   null`) ve `consume_mfa_recovery_code` BİLEREK NULL org yazar
   (`20260817120000_g25_mfa_rpc.sql:131`). Bu satırlar hiçbir politikayla eşleşmez → süresiz
   büyür. Davranış fail-closed'dır (yanlış silme YOK) ve kart bunu istemedi — §2'de madde
   1e'nin "kapandı" beyanı bu sınırla AÇIKÇA daraltıldı (kapanış org-bazlı satırlar içindir;
   org'suz [auth-seviyesi] satırlar v1.1 devri).
7. **⚠ `74_g26_erisim_logu.sql`'de tarihe bağlı kırılganlık — DÜZELTME TURU 1'de KISMEN
   ele alındı, TAMAMEN kapanmadı (G4 inceleme devri).** İlk sürümde S/T/U/V blokları (Görev 4
   saklama testleri) org A74'ü kullanıyordu; A74'ün Görev 3 fikstüründeki DÖRT mutlak tarihli
   satır (`'2026-01-10'`…`'2026-01-20'`, `expense.saved`) `purge_audit_log()`'un
   `entity_type` süzgeci TAŞIMADIĞI için ileride (2027-01 sonrası, bu satırlar 12 aylık eşiği
   geçince) dönüş değerini sessizce büyütüp assert'leri kod değişmeden kırabilirdi. Düzeltme
   turu 1 (commit `c1d9c16`) bu SENARYOYU tamamen izole, minimal bir org'a (C74) taşıdı —
   S/T/U/V blokları artık YALNIZ `now()`'a göreceli damgalı kendi fikstürüne bağlı, A74'ün
   yaşından bağımsız. **Final inceleme tespiti (2026-08-18) — dosyanın geri kalanı bu turda
   TARANDI ve kapandı:** `grep -n "'2026-0[0-9]-[0-9][0-9]" 74_g26_erisim_logu.sql` mutlak
   tarih damgasının dosyada YALNIZ tek bir fikstürde (`:588-591`, Görev 3'ün tarih-filtresi
   fikstürü, `expense.saved`) geçtiğini gösterir; onu tüketen O bloğunun assert'i (`:721-731`,
   özellikle literal karşılaştırma `:725`) `baslangic`/`bitis`'e SABİT tarih literalleri
   geçer, `now()`'a HİÇ referans vermez — fikstür ile assert AYNI mutlak takvime kilitlenmiş,
   BİRLİKTE hareket eder (biri diğerinden bağımsız yaşlanamaz). Purge senaryosu (S/T/U/V) bu
   fikstürün TEK kırılgan tüketicisiydi ve C74'e izole edildi (yukarıda) — dosyanın geri
   kalanında benzer bir "İstanbul-fikstür/`now()`" sınıfı kırılganlık YOKTUR, kalıntı risk
   yok.
8. **`log_data_export`'ta `NOT IN` (Bölüm 6'dan miras, v1.1 devri):**
   `20260821120000_g26_haklar_export.sql:84`'teki `if p_child_id not in (select
   public.current_guardian_child_ids())` kapısı, Görev 2'de gövde harfiyen kopyalandığı için
   `20260822110000_g26_erisim_log_okuma.sql:335`'e de taşındı. Repo'nun yazılı `NOT IN`
   yasağına (NULL tuzağı → fail-open riski) aykırı; pratikte `current_guardian_child_ids()`
   NULL satır üretmediği için BUGÜN zararsız ve **davranış Bölüm 6 tabanından DEĞİŞMEDİ**
   (`.superpowers/sdd/26-kvkk-erisim-logu/progress.md:45` ruling — kod DOKUNULMADI, harfiyen-
   kopya talimatı üstündü). Fail-closed `not exists` biçimine çevirmek ayrı bir dar görevdir
   — v1.1 devri olarak kaydedilir.
9. **`get_child_health_summary`'nin ÜÇ tanımının ikisi artık BAYAT** — `20260805170000_saglik_rpc.sql:245-248`
   ve muhtemel ara kopyalar hâlâ dosyada dururken KANONİK/GÜNCEL sürüm
   `20260822110000_g26_erisim_log_okuma.sql:127-224`'tür (migration sırası gereği son
   `create or replace` kazanır — çalışma zamanında risk YOK, ama okuyucu kafası karışabilir).
   Kod temizliği önerisi, bu görevin kapsamı DIŞI (kod dosyalarına dokunulmadı).
10. **Bölüm 1-6'nın kendi devir maddeleri** — her bölümün kendi raporunda (`26-erisim-kontrolu.md`
    §8-9, `26-maskeleme.md` N1-N5, `26-sizinti.md` §8-9, `26-riza.md` §6-7, `26-saklama.md`
    §6, `26-haklar.md` §7) ayrı ayrı listelenmiştir — bu rapor onları TEKRARLAMAZ, yalnız §5
    TOPLU 🔒 listesinde özetler.

---

## §Doğrulama — komutlar + GERÇEK çıktılar

Scratchpad kopyası yöntemi (Hyper-V port sorunu, Görev 1-4/Bölüm 1-6 ile AYNI yöntem) — bu
oturumda BİZZAT koşuldu:
`C:\Users\omrko\AppData\Local\Temp\claude\e--Proje-Kay-t\28dd64af-ea94-40c2-a5e2-ac1b19db423e\scratchpad\g26b7t5\`
— `project_id = "anaokulu_g26b7_scratch"`, portlar 55xxx (55321/55322/55320/55329/55323/
55324/55327, `inspector_port` 55383). `emails/` dizini de kopyalandı (`content_path`
referansları için gerekli — G26 Bölüm 6 raporunun aynı dersi). Depodaki
`supabase/config.toml`'a **dokunulmadı** (`git status --short supabase/config.toml` boş,
bu oturumda doğrulandı). Koşu sonrası `npx supabase stop --no-backup` + scratchpad kopyası
(`g26b7t5/` dizini, `emails/` dahil) tamamen silindi.

### `npx supabase db reset`

```
Applying migration 20260821100000_g26_haklar_kisitlama.sql...
Applying migration 20260821110000_g26_haklar_talep.sql...
Applying migration 20260821120000_g26_haklar_export.sql...
Applying migration 20260821130000_g26_haklar_personel.sql...
Applying migration 20260822100000_g26_erisim_log_sigorta.sql...
Applying migration 20260822110000_g26_erisim_log_okuma.sql...
Applying migration 20260822120000_g26_erisim_log_ekran.sql...
Applying migration 20260822130000_g26_erisim_log_saklama.sql...
Seeding data from supabase/seed.sql...
Restarting containers...
Finished supabase db reset on branch main.
{"target":"local","version":"","message":"Reset local database."}
```

Tüm 74 migration dosyası (Bölüm 7'nin dört migration'ı DAHİL) hatasız uygulandı.

### `npx supabase test db`

```
.../72_g26_saklama.sql ...................... ok
.../73_g26_haklar.sql ........................ ok
.../74_g26_erisim_logu.sql .................. ok
.../veli_portali.sql ................................. ok
All tests successful.
Files=74, Tests=3379,  5 wallclock secs ( 0.28 usr  0.09 sys +  0.51 cusr  0.35 csys =  1.23 CPU)
Result: PASS
```

**Files=74** — Bölüm 6 tabanı 73 + bu bölümün YENİ dosyası `74_g26_erisim_logu.sql` =
**74**, kartın "Files 73→74 yetkisi bu kartta" beyanıyla birebir örtüşüyor.
**Tests=3379** — `74_g26_erisim_logu.sql` kendi içinde `select plan(115)` taşıyor (Görev 1
`plan(24)` → Görev 2 `+31=55` → Görev 3 `+31=86` → Görev 4 `+28=114` → düzeltme turu 1
`+1=115` fikstür sigortası, `.superpowers/sdd/26-kvkk-erisim-logu/progress.md` satır 42/47/52/57'de
kayıtlı büyüme). Bölüm 6 kapanış tabanı **3261** (`docs/audit/26-haklar.md` §Doğrulama)
`+ 115` (yeni dosyanın planı, tamamı ek) `+ 3` (`72_g26_saklama.sql`'e Görev 4'ün yaptığı
pozitif ek — K6/K7 gereği) = **3379**, birebir örtüşüyor.

### `cd apps/web && npm run test`

```
 Test Files  189 passed (189)
      Tests  3324 passed (3324)
   Duration  51.59s
```

Taban (Bölüm 6 kapanışı) **188 dosya / 3299 test** — bu bölüm hiçbir yeni test dosyası
AÇMADI (`audit-etiketleri.test.ts` HARİÇ — bu dosya YENİ), mevcut dosyaları genişletti.
188 (taban) + 1 (`audit-etiketleri.test.ts`, YENİ) = **189**, birebir örtüşüyor.

### `npm run build`

```
✓ built in 631ms
```

Sıfır TypeScript hatası. Bilinen büyük-chunk uyarısı (`exceljs.min`/`analytics`/`index`)
bu bölümün ürettiği bir hata DEĞİL, önceki bölümlerden devreden borç (26-haklar.md/26-saklama.md
§Doğrulama'da da aynı not var).

### `npm run check:bundle`

```
  Toplam (ilk yükleme) : 259.42 KB
  Bütçe                : 260.00 KB
[check-bundle-budget] BAŞARILI: ilk yükleme JS toplam gzip boyutu (259.42 KB) bütçe içinde (<= 260.00 KB).
```

Taban (Bölüm 6 kapanışı) **259.42 KB / boşluk 0.58 KB** → bu oturumda BİZZAT ölçülen
**259.42 KB / boşluk 0.58 KB** — **HİÇ DEĞİŞMEDİ**. Bölüm 7'nin dört görevi (`ErisimKayitlari`
bileşeni, `audit-etiketleri.ts`, ikinci saklama kategorisi satırı) hepsi `/settings/privacy`
sayfasının İÇİNDE render edilir (`apps/web/src/routes/router.tsx` — `privacy` `lazy(() =>
import(...))`), entry chunk'ında DEĞİL. Bu, kartın "kısıtlar" bölümünde beyan ettiği
`≤259.42` eşiğinin AŞILMADIĞININ ölçülü kanıtıdır (yeniden yorumlanmadı — gerçek koşuyla
doğrulandı).

### `npm run lint`

```
> @anaokulu/web@0.0.1 lint
> eslint .
```

Sıfır uyarı/hata (boş çıktı = temiz).

### `rg` kapıları (dördü de bu oturumda GERÇEKTEN koşuldu)

**1) `health.viewed` katalog ↔ SQL senkron:**
```
$ grep -n "health\.viewed" packages/shared/src/audit-actions.ts supabase/migrations/*.sql
packages/shared/src/audit-actions.ts:314:  'health.viewed',
supabase/migrations/20260822110000_g26_erisim_log_okuma.sql:1,15,21,36,50,122  (yorum)
supabase/migrations/20260822110000_g26_erisim_log_okuma.sql:200,215  (GERÇEK insert into audit_log)
```
Katalog anahtarı (`:314`) ile SQL'in GERÇEK yazım noktaları (`:200,215`) tek bir migration
dosyasında toplanmış ve senkron — beklenen (1) doğrulandı.

**2) `request_ip()` yalnız üç erişim-izi RPC'sinde:**
```
$ grep -n "request_ip()" supabase/migrations/*.sql
supabase/migrations/20260822110000_g26_erisim_log_okuma.sql  → 13 eşleşme, HEPSİ bu TEK dosyada
  (tanım :63-94, çağrı noktaları :178 [get_child_health_summary], :287 [log_pii_view], :341 [log_data_export])
```
`request_ip()` bu dosyanın DIŞINDA hiçbir migration'da geçmiyor — beklenen (2) doğrulandı
(YALNIZ üç erişim-izi RPC'si + kendi tanımı).

**3) Ekranda `diff` seçilmiyor:**
```
$ grep -n "diff" apps/web/src/features/privacy/components/erisim-kayitlari.tsx apps/web/src/features/privacy/api.ts
apps/web/src/features/privacy/api.ts:676:  (yorum — "Ham `actor_id`/`diff` istemciye HİÇ gelmez")
```
TEK eşleşme ve o bir YORUM SATIRI — `diff` hiçbir gerçek kod yolunda (RPC çağrısı, tip
tanımı, JSX) seçilmiyor/render edilmiyor — beklenen (3) doğrulandı.

**4) `audit_log`'a UI'dan doğrudan PostgREST select SIFIR:**
```
$ grep -rn "from('audit_log')" apps/web/src/
(sıfır eşleşme, grep exit code 1)
```
Beklenen (4) doğrulandı — ekran YALNIZ `get_audit_entries` DEFINER RPC'sinden beslenir.

---

## Self-review

- **Ölçülmeden hiçbir sayı yazılmadı** — bu rapordaki HER pgTAP/vitest/build/bundle/lint
  rakamı bu oturumda taze bir scratchpad kopyasında (`g26b7t5/`, Görev 4'ün eski kopyasından
  DEĞİL, HEAD `c1d9c16`'dan yeniden oluşturuldu — düzeltme turu 1'in `plan(115)` değişikliğini
  yansıtması için) ve `apps/web`'de bizzat koşuldu; kart/önceki rapor/hafızadan KOPYALANMADI
  (görev kartının/hafızanın verdiği "son bilinen sayılar" yalnız KARŞILAŞTIRMA için
  kullanıldı, sonuç satırları değil — hepsi birebir eşleşti).
- **K1-K11 iddiaları tek tek dosya:satır okunarak doğrulandı** — özellikle K1 (`get_child_health_summary`
  tabanının hangi migration olduğu) ve K11 (NULL-org satırlarının gerçekten join dışı kaldığı)
  migration dosyaları bizzat açılarak teyit edildi, hiçbiri kart/hafıza metninden kopyalanmadı.
- **Kart brief'inin İKİ bağlayıcı notu uygulandı:** (1) §4.2-1e kapanış beyanı K11/§7 madde 6
  ile NULL-org sınırına DARALTILDI — "kapandı" cümlesi koşulsuz yazılmadı; (2) Görev 2'nin
  `not in` v1.1 devri §7 madde 8'de karar kaydı olarak işlendi (kod dokunulmadı, yalnız
  kayıt).
- **Uyumluluk beyanı yazılmadı** — rapor yalnız ne yapıldığını ve neyin açık kaldığını
  anlatır (kart §4 madde 1 yasağı, `docs/gorev-kartlari/G26-kvkk-duzeltmeleri.md:73`
  "Uyumluluk beyanı yazma").
- **Bulgu #3 (Yüksek, Gemini) ve #5 (Yüksek, print-area) AÇIK olduğu §5'te AÇIKÇA yazıldı**
  — "kabul kriteri eşlemesi" tablosu bunları gizlemedi, kartın 7 bölümünün TAMAMLANMASI ile
  G08'in Kritik/Yüksek listesinin TAMAMEN kapanması AYNI ŞEY DEĞİLDİR; bu ayrım rapor
  boyunca tutarlı tutuldu.
- **Kod dosyalarına HİÇ dokunulmadı** — yalnız bu rapor (`docs/audit/26-erisim-logu.md`,
  YENİ) ve `teknik-mimari.md` (§7.2m eki + §16 notu) değişti; `git status --short` bu
  oturumda bu ikisinin dışında hiçbir izlenen dosyanın değişmediğini doğruladı (bkz.
  Değişen dosyalar).

---

## Kapsam dışı bulgular

Bu görev sırasında fark edilen, KART KAPSAMI DIŞI kaldığı için DÜZELTİLMEYEN yeni bir bulgu:

- **`get_child_health_summary`'nin bayat tanımları** (`20260805170000_saglik_rpc.sql:245-248`
  ve muhtemel ara kopyalar) hâlâ dosyada duruyor — migration sırası nedeniyle çalışma
  zamanında risksiz (son `create or replace` kazanır) ama gelecekte "hangi dosya kanonik"
  sorusunu tekrar açabilir. Bu bir kod temizliği önerisidir, §7 madde 9'a devredildi
  (kod/migration dosyasına dokunmak bu görevin kapsamı dışı).
- Bunun ötesinde §7 (Devir) listesindeki maddelerin dışında yeni bir bulgu tespit edilmedi.

---

## Değişen dosyalar (özet)

| Dosya | İşlem |
|---|---|
| `docs/audit/26-erisim-logu.md` | YENİ (bu rapor) |
| `teknik-mimari.md` | `### 7.2m` eki (`### 7.3`'ten önce, `### 7.2l`'nin sonuna) + `## 16`'ya "UYGULANDI — §7.2m" notu (satır 3970 civarı, mevcut madde SİLİNMEDİ) |

Başka HİÇBİR dosyaya dokunulmadı (kartın kapsam kısıtı, §1.1) — kod/migration/test
dosyaları bu görevde DEĞİŞMEDİ.

---

## Kapanış kontrol listesi

- [x] `db reset` + pgTAP tam (74 dosya) — GERÇEK çıktı raporda (§Doğrulama, Files=74/Tests=3379/PASS)
- [x] `npm run test` tam + `npm run build` + `npm run check:bundle` — sayılar raporda (189/3324 · build 631ms · 259.42/260.00 KB) + `npm run lint` temiz
- [x] `rg` kapıları (4/4) — çıktılar raporda (§rg kapıları, hepsi beklenen sonuca uygun)
- [x] `git status` temiz kalacak şekilde yalnız 2 dosya değişti (`docs/audit/26-erisim-logu.md` YENİ + `teknik-mimari.md` eki), `supabase/config.toml` DOKUNULMADI (scratchpad kopyası yöntemi, bu oturumda doğrulandı)
- [ ] Rapor kullanıcıya sunuldu → **ONAY BEKLE** (kart kapanışı + merge dizisi kullanıcı kararı — kartın 7 bölümü de bu onaydan SONRA "kapalı" sayılır)

*Rapor: G26 Bölüm 7 (Erişim Log'u) kapanış kartı Görev 5 — **kartın 7 bölümlük BÜTÜNÜNÜN
SON raporu** · Uygulayan: Sonnet (üç katmanlı protokol) · Kanıt biçimi: dosya:satır + gerçek
komut çıktısı — her sayı bu oturumda bizzat ölçüldü, hiçbiri kart/plandan/hafızadan
kopyalanmadı. **Rapor kullanıcıya sunuldu → ONAY BEKLE.***
