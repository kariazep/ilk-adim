# G40 — Grant Paritesi (Data API ayrıcalık modeli) — Tasarım

**Tarih:** 2026-08-27 · **Durum:** kullanıcı onaylı tasarım (3 bölüm) + 2 mercekli inceleme
revizyonu (ACL/SQL ampirik deneyler · 90 dosyalık pgTAP simülasyonu) · **Öncülü:** G39 kapanış
raporu `docs/audit/39-denetim-kullanim.md` §6 · **Kararlar:** K1 tam sertleştirme, K2 hosted
`anaokulu-dev` provası.

## 1. Sorun ve kanıt

### 1.1 Kök neden

`npx supabase` sürüme sabitlenmediği için yerel yığın 2026-08-26'da CLI **2.114.0 → 2.116.0**'a
atladı. 2.116.0, `api.auto_expose_new_tables` bayrağının varsayılanını `false → true` çevirdi
(CLI PR #6337); bayrak *unset/true* iken CLI `supabase start` / `db reset` sırasında koştuğu
`LEGACY_START_REVOKE_API_PRIVILEGES_SQL` bloğunu hiç çalıştırmıyor. Supabase postgres imajının
başlangıç şeması `public` şemasında `postgres` ve `supabase_admin` rolleri için **varsayılan
ayrıcalık** (default privileges) tanımlar:

```
pg_default_acl (public, owner postgres):
  r → postgres,anon,authenticated,service_role = arwdDxtm
  f → postgres,anon,authenticated,service_role = X
  S → postgres,anon,authenticated,service_role = rwU
```

Eski CLI bu grant'ları yerelde geri alıyordu; yeni CLI almıyor. Repodaki migration'ların büyük
kısmı yalnız `revoke … from public` yazdığı için (`PUBLIC` sözde-rolü ile `anon` ayrı
grantee'lerdir) `anon`/`authenticated`'ın **doğrudan** grant'ı kalıyor.

### 1.2 Canlı (prod) ölçüm — 2026-08-27, salt-okuma

`anaokulu-prod` (ref `xynjhmbloskdjfkeefjc`, migration ucu `20260827160000` = G34):

| Ölçüm | Değer |
|---|---|
| `pg_default_acl` (public, postgres + supabase_admin) | yerelle **birebir aynı** |
| `anon` EXECUTE alan fonksiyon | **74 / 154** |
| `anon` INSERT alan tablo | **42 / 66** |
| `authenticated` INSERT alan tablo | **56 / 66** |
| Örnek | `save_daily_reports` `anon=X`; `messages` `anon=arwdxtm`; `lottery_lock_draw` `anon=X` |

Yerel yığın ilk kez canlıyı taklit ediyor; 31 pgTAP dosyasının (79 assert — 2026-08-27 tam
koşuyla doğrulandı) kırmızısı **canlıda baştan beri yanlış olan grant-seviyesi iddialardır.**
Fiili veri sızıntısı ölçülmedi (209 policy'nin kimlik gerektirmeyen tek istisnası
`plans_select`; INSERT `with_check`'lerinin tamamı `role_can`/`current_*` çağırıyor; RPC iç
kapıları `yetkisiz` atıyor) — kaybolan şey **savunma derinliği** ve testlerin ölçebilirliği.
Tek yetki-düzeyi gerçek açık: `anon`'un tablo-seviyesi SELECT'inin, `authenticated`'a kapalı
**7 PII kolonunu** kapsaması — `guardians.national_id`, `guardians.occupation`, `payments.note`,
`payments.received_by`, `payments.restricted_at`, `subscriptions.note`, `subscriptions.seats`
(G26/G30 kolon maskeleri yalnız `authenticated`'tan alınmıştı). Ayrıca `authenticated` 59 tabloda
`TRIGGER`/`REFERENCES`/`MAINTAIN` taşıyor (yerelde ampirik: `set local role authenticated;
analyze public.children` ve `create trigger … on public.children` GEÇTİ — `authenticated` tek
ortak rol olduğu için `MAINTAIN` = kiracılar arası `vacuum full` DoS, `TRIGGER` = ortak tabloya
trigger takma yüzeyi).

### 1.3 İkincil etki

CI (`.github/workflows/saas-ci.yml`) de pin'siz `npx supabase` kullanır → bir sonraki push'ta
pgTAP adımı kırmızı (merge kapısı). Deploy (`saas-deploy.yml`) ve E2E (`saas-e2e.yml`) aynı
biçimde pin'siz.

## 2. Hedef model (K1 — tam sertleştirme)

| Rol | İlke | İstisna listesi (KAPALI) |
|---|---|---|
| `anon` | `public` şemasında HİÇBİR hak | `select on plans` · `execute on get_invitation_preview(text)` · `execute on role_can(text,text)` (+ sigorta olarak `usage on schema public` — şemanın `nspacl`'i zaten `=U` PUBLIC USAGE taşır; bekçi sayımına DAHİL DEĞİL) |
| `authenticated` | Tablolarda **yalnız SELECT** — `insert/update/delete` yanında `truncate/references/trigger/maintain` da alınır; fonksiyonlarda mevcut üçlü-revoke sözleşmesi (EXECUTE'a G40 dokunmaz); sequence'larda hak yok | Yazma izin listesi §2.1 (11 kalem). Tablo-seviyesi SELECT'i OLMAYAN 7 tablo: hiç hakkı olmayan `mfa_recovery_codes` + `purge_queue`, ve yalnız KOLON-seviyesi SELECT taşıyan `guardians` (10 kolon) · `payments` (8) · `subscriptions` (8) · `drivers` (26) · `prereg_submissions` (31) — bu beşi hedef modelin canlı örneğidir, tablo-seviyesine YÜKSELTİLMEZ |
| `service_role` | Değişmez — Supabase default privileges'a dayanır (repo sözleşmesi `20260828180000:79`) | 5 RPC-içi yardımcıda nokta atışı EXECUTE revoke (§2.2) |
| `PUBLIC` sözde-rolü | Mevcut hiçbir fonksiyonda EXECUTE yok (Katman B) | — |
| Yeni nesneler | **Tablo ve sequence'ler** "kimse erişemez" doğar (`alter default privileges for role postgres`, §3.1). **Fonksiyonlar doğamaz:** PostgreSQL'in hard-wired varsayılanı `acldefault('f',owner) = {=X/owner, owner=X/owner}` nesne yaratılırken `pg_default_acl` ile BİRLEŞTİRİLİR; `alter default privileges … revoke execute on functions from public` bu girdiyi kaldıramaz (ampirik: 5 varyant, hepsinde `has_function_privilege('anon', …) = true`). Bu yüzden **her yeni fonksiyon migration'ında üçlü revoke bloğu ZORUNLUDUR** ve tek zorlayıcı kapı §4.2/4 bekçisidir | — |

**`role_can` neden istisna:** 209 policy'nin ~44'ü `role_can`'i doğrudan çağırır ve bu
policy'lerin rolü `{public}`'tir (anon dahil); `storage.objects` üzerindeki 16 policy'nin 13'ü de
`public` fonksiyonlarına (`role_can`, `current_role`, `current_org_ids`,
`current_teacher_child_ids`, `current_guardian_child_ids`, `destek_yazma_engelli`) bağlıdır.
`anon`'dan EXECUTE alınırsa policy değerlendirmesi "false" yerine `42501 permission denied for
function` ile ÇÖKER (ölçüldü: anon `storage.objects` sorgusu "0 satır"dan hataya döndü). Bu
istisna beş migration'da yazılı ve iki kalıcı bekçiyle korunuyor (`61_bulletins_rpc.sql:135`,
`62_uyari_sema.sql:560`); G40 bu bekçileri DEĞİŞTİRMEZ. `anon`'un tablo grant'ı kalktığı için
`role_can` tek başına okuma yüzeyi değildir (girdi iki `text`, çıktı `boolean`). Diğer
`current_*` fonksiyonlarında `anon` EXECUTE kalkar: `anon`'un görebildiği tek tablo `plans`'tır,
`plans_select` (`using (is_active)`) fonksiyon çağırmaz, `plans`'taki `mfa_aal2_kapisi` yalnız
`authenticated`'a bağlıdır. ⚠ **DÜZELTME (G40 inceleme A-C1, ölçüldü):** `role_can`
istisnası `anon` için storage'ı KORUMAZ — `{public}` rollü storage policy'leri `role_can`
dışında `"current_role"(uuid)`, `current_teacher_child_ids()`,
`current_guardian_child_ids()` ve `current_org_ids()` de çağırır ve bunlar `anon`'dan
alınır; bu yüzden `anon`'un DOĞRUDAN `storage.objects` sorgusu "0 satır" yerine
`42501 permission denied for function current_teacher_child_ids` ile ÇÖKER (fonksiyonlar
InitPlan olduğu için bucket süzgeci hatayı engellemez). Koruma `authenticated` için
TAMDIR. Bugün uygulamada anon'un `storage.objects` sorgusu YOKTUR (`getPublicUrl`
istemci-tarafıdır), bu yüzden bu **bilinçli kabul edilmiş bir kenar durumdur**; kalıcı
kaydı bekçi 95'in 27 numaralı assert'i ("C1 KAYDI") ve `teknik-mimari.md` §4.6'dır.
§4.4'e "anon `org-logos` public URL okuması" (P7) ve "anon `storage.objects` policy
zinciri" (P8) dumanları eklenir.

### 2.1 `authenticated` yazma izin listesi (ürün kanıtlı — koda karşı doğrulandı; frontend'de `.upsert()` yok; `userClient` ile yazan EF yok)

| Tablo | Ayrıcalık | Gerekçe |
|---|---|---|
| `attendance` | INSERT, UPDATE | `save_attendance(jsonb)` SECURITY INVOKER (`20260808150000:2147-2150`) |
| `daily_reports` | INSERT, UPDATE | `save_daily_reports(jsonb)` SECURITY INVOKER |
| `announcements` | INSERT, UPDATE | `features/announcements/api.ts:102,122` |
| `announcement_templates` | INSERT, DELETE | `features/announcements/api.ts:213,236` |
| `events` | INSERT, UPDATE, DELETE | `features/calendar/api.ts:117,135,151` |
| `classes` | INSERT, UPDATE | `features/classes/api.ts:172,196,225` |
| `class_teachers` | INSERT, DELETE | `features/classes/api.ts:239,249` |
| `locations` | INSERT, UPDATE | `features/locations/api.ts:103,116,132` |
| `user_locations` | INSERT, DELETE | `features/locations/api.ts:155,162` |
| `organizations` | UPDATE (yalnız `name, phone, address, city, logo_url`) | G38 kolon kilidi (`20260828200000:200-202`) **toptan revoke ile SİLİNİR** (tablo-seviyesi `revoke update` kolon `attacl` girdilerini de siler — ampirik) → migration aynı transaction'da **yeniden grant eder**; sıra: önce revoke, sonra kolon grant'ı |
| `profiles` | UPDATE (yalnız `full_name`) | `features/settings/api.ts:74` — tablo-seviyesinden kolon-seviyesine DARALTILIR |

Listede olmayan hiçbir tabloda `authenticated` yazma hakkı (INSERT/UPDATE/DELETE/TRUNCATE/
REFERENCES/TRIGGER/MAINTAIN) kalmaz. `children`, `organization_members`, `subscriptions`,
`invoices`, `applications`, `lotteries`, `lottery_snapshots`, `lottery_results`, `distributions`,
`consents`, `idempotency_keys`, `rate_limits`, `kvkk_requests` gibi bugün yalnız pgTAP'in yeşil
kalması için grant taşıyan tablolar da kapanır (test stratejisi §4.1 — test-içi grant).

### 2.2 `service_role` nokta atışı revoke (5 fonksiyon)

`lottery_shuffle(uuid[],bytea)` (SECURITY INVOKER yardımcı) · `effective_feature(uuid,text)` ·
`cancel_attendance_alert(jsonb)` · `save_alert_rules(jsonb)` · `save_alert_template(jsonb)` —
hepsi RPC-içi yardımcı; mevcut migration'lar üçlü revoke yazmış ama `service_role`'ü kapsamamış,
default ACL EXECUTE bırakmış. Testleri (`16_kura_shuffle.sql:125`, `19_effective_features.sql:145`,
`64_uyari_rpc.sql:216-218`) değişmez.

### 2.3 `PUBLIC` EXECUTE taşıyan 22 fonksiyon ve policy-bağımlı fonksiyonlar

Yerelde 22 fonksiyonda `PUBLIC` sözde-rolü EXECUTE taşıyor (`revoke … from public` hiç
yazılmamış). Tamamından `PUBLIC` alınır (`revoke … on all routines in schema public from public`).
Gerçek RPC olan ikisi (`accounting_children_list`, `get_org_health_roster`) `authenticated`'a
açık grant alır — bugün ikisinin de authenticated DOĞRUDAN grant'ı VARDIR; bu satır PUBLIC
alındıktan sonraki tek dayanağı açık yazan ileriye-dönük sigortadır. Kalan trigger/yardımcı
fonksiyonlar `postgres` sahipliğiyle çalışmaya devam eder (**trigger ateşlemesi** EXECUTE grant'ı
gerektirmez — ampirik: EXECUTE'u tamamen alınmış `set_updated_at` trigger olarak çalıştı).

⚠ **POLICY'lerden çağrılan fonksiyonlar İSTİSNADIR:** policy ifadesi çağıran rolün
ayrıcalıklarıyla değerlendirilir ve fonksiyon çağrısı için EXECUTE denetlenir (ampirik:
`role_can` EXECUTE'u alınınca `authenticated` sorgusu `permission denied for function role_can`
aldı). Bu 11 fonksiyonda **`authenticated` DOĞRUDAN EXECUTE'u KİLİTLİDİR, asla revoke edilmez ve
bir daha yaratılırlarsa açıkça yeniden grant edilir:** `role_can` (56 tablo), `current_role`
(61), `current_org_ids` (30), `current_location_ids` (28), `current_guardian_child_ids` (19),
`current_teacher_child_ids` (11), `current_teacher_class_ids` (9), `user_can_access_location`
(1), `mfa_dogrulanmis_faktor_var` (70 — `mfa_aal2_kapisi`), `destek_yazma_engelli` (1),
`guardian_sees_class_on` (2). Bekçi 95/8 bu listeyi kilitler.

### 2.4 Kapsam dışı (bilinçli)

- `storage` şeması — **nesne ayrıcalıkları** kapsam dışı (doğrudan yükleme yolları + imzalı
  URL okumaları; 11 `storage.objects` pgTAP assert'i). Uyarı: storage policy'leri `public`
  fonksiyonlarına bağlıdır → `role_can` istisnası (§2) ve `authenticated` EXECUTE kilidi (§2.3)
  bu yüzden de korunur.
- `service_role` genel revoke · `supabase_admin` default ACL'i (postgres değiştiremez;
  `permission denied to change default privileges` — ampirik; yerelde `public`'teki 307/307
  nesnenin sahibi `postgres`, canlı/dev'de §7 sahiplik prob'uyla doğrulanır) · Realtime/GraphQL
  ayarları · TRUNCATE (0/72 zaten kapalı; bekçi korunur).

## 3. Veritabanı katmanı — tek migration

**Dosya:** `supabase/migrations/20260828260000_g40_grant_paritesi.sql` (dizin ucu
`20260828250000`'den büyük). **Sıralama tuzağı:** `20260826100000_g31_hukuki_metin_v2.sql:499`
ve `20260729100000:144` `create_organization_with_setup`'ı `anon`'a yeniden verir; damga bu
dosyalardan büyük olduğu için son söz G40'ındır. Başta rollback yorumu (§3.4). Tek transaction.

### 3.1 Katman A — geleceğe kilit (tablo + sequence)

```sql
alter default privileges for role postgres in schema public
  revoke select, insert, update, delete, truncate, references, trigger, maintain on tables
  from anon, authenticated;
alter default privileges for role postgres in schema public
  revoke usage, select, update on sequences from anon, authenticated;
alter default privileges for role postgres in schema public
  revoke execute on functions from anon, authenticated;
alter default privileges for role postgres in schema public
  revoke execute on functions from public;
```

Yalnız `for role postgres`; `service_role` dışarıda. ⚠ **Üçüncü/dördüncü ifade fonksiyonlar
için FİİLEN NO-OP'tur** (Supabase'in resmî reçetesiyle uyum için bırakılır): yeni fonksiyonlar
`=X/postgres` (PUBLIC EXECUTE) ile doğmaya devam eder — koruma §4.2/4 bekçisi + her migration'da
üçlü revoke kuralıdır (CLAUDE.md, §6).

### 3.2 Katman B — mevcut nesnelerde tek seferlik toptan geri alma

Katalog döngüsü yerine **şema-genel formlar** (`storage`'a taşmaz; `all tables` = r+v+m,
`all sequences` = S, `all routines` = f+a+p — `all functions` PROCEDURE'ü atlar ve tek tek
`revoke execute on function <procedure>` `is not a function` hatası verir; bugün `public`'te
matview/foreign table/procedure/aggregate yoktur, bu form gelecek sigortasıdır):

1. `anon`: `revoke all privileges on all tables in schema public from anon;` · `… on all
   sequences … from anon;` · `revoke all privileges on all routines in schema public from anon,
   public;` → ardından istisnalar: `grant usage on schema public to anon;` (sigorta),
   `grant select on public.plans to anon;`, `grant execute on function
   public.get_invitation_preview(text) to anon;`, `grant execute on function
   public.role_can(text,text) to anon;`.
2. `authenticated`: `revoke insert, update, delete, truncate, references, trigger, maintain on
   all tables in schema public from authenticated;` (SELECT'e DOKUNULMAZ — kolon-seviyesi SELECT
   maskeleri de etkilenmez, yeniden grant GEREKMEZ ve YAZILMAMALIDIR); `mfa_recovery_codes`,
   `purge_queue`'da SELECT de revoke (idempotent); `revoke usage, select, update on all sequences
   in schema public from authenticated;`; fonksiyon EXECUTE'a DOKUNULMAZ → ardından §2.1 izin
   listesi tablo-tablo grant (`organizations` 5 kolon UPDATE ve `profiles(full_name)` UPDATE
   kolon-seviyesi — **SIRA LOAD-BEARING:** önce revoke, sonra kolon grant'ı; ters sırada toptan
   revoke kolon grant'ını siler, ampirik).
3. `service_role`: §2.2'deki 5 fonksiyonda `revoke execute … from service_role`.
4. §2.3'teki iki gerçek RPC'ye `grant execute … to authenticated` (sigorta) ve §2.3'teki 11
   policy fonksiyonuna `grant execute … to authenticated` (idempotent sigorta).

### 3.3 Kilit ve süre

GRANT/REVOKE yalnız `pg_class`/`pg_proc`/`pg_attribute` katalog satırını günceller; **hedef
tabloda hiçbir ilişki kilidi ALMAZ** (`pg_locks` ölçümü: `revoke insert on children` sonrası
`children` için 0 kilit; karşılaştırma `alter table … add column` → `AccessExclusiveLock`).
Süre etkisi ihmal edilebilir; düşük-trafik penceresi kararı G38'in aynı deploy'daki 66-tablo
`ACCESS EXCLUSIVE`'i yüzünden geçerlidir.

### 3.4 Rollback yorumu

Katman A'nın tersi (`alter default privileges … grant`) + 20260727 kuşağının `grant all on all
tables/functions/sequences in schema public to anon, authenticated` satırları + `profiles`
tablo-seviyesi UPDATE — başında "geri alma = eski maruziyete dönüş, bilinçli karar" uyarısı.

## 4. Test stratejisi (pgTAP)

Kanıt tabanı: spec §3.1+§3.2 geri alınmış bir transaction'da 90 pgTAP dosyasının tamamıyla
koşuldu (simülasyon): bugün **31 dosya / 79 `not ok`** → G40 sonrası **79'un TAMAMI yeşil**,
buna karşılık bugün yeşil **24 assert / 12 dosya** kırmızıya döner (§4.1 üçüncü sınıf).

### 4.1 31 kırmızı dosya · 79 kırmızı assert — üç sınıf

- **Kendiliğinden yeşile dönen (test DEĞİŞMEZ) — 74 assert:** `anon` EXECUTE beklentileri,
  `anon` view/tablo SELECT beklentileri, `permission denied for table …` bekleyen assert'ler
  (`57_vasi_veli` 3 ve `59_class_memberships` 3 dahil — bunlar "düzelecek" sınıfındadır).
- **`service_role` EXECUTE — 5 assert** (`16_kura_shuffle.sql:125`,
  `19_effective_features.sql:145`, `64_uyari_rpc.sql:216-218`): §2.2 ile yeşil; test değişmez.
- **Şu an yeşil olup revoke'la kırılan 24 assert (12 dosya — ÖLÇÜLDÜ):** `01_platform`
  (#15,#16) · `02_domain_core` (#9) · `04_fees` (#6) · `05_lottery` (#14-#18) ·
  `06_invite_accept` (#6) · `07_onboarding` (#4) · `15_saglamlastirma` (#23,#24) ·
  `61_bulletins_rpc` (#13) · `62_uyari_sema` (#122) · `66_mfa_aal_politika` (#9,#10) ·
  `90_g38_destek_oturumu` (#63,#68,#69,#74,#76,#77) · **`supabase/tests/veli_portali.sql`** (#16
  — bu dosya `tests/database/` DIŞINDADIR, `supabase test db` yine koşar).
  `03_operations`, `08_staff_classes`, `22_consents`, `72_g26_saklama` ETKİLENMEZ (prob'ları
  SELECT'e dayanır). Çözümler:
  - **`61_bulletins_rpc:13` ve `62_uyari_sema:122`:** `role_can` anon istisnası korunduğu için
    (§2) migration sonrası kendiliğinden yeşil — simülasyon istisnayı içermiyordu.
  - **anon EXECUTE'un TERS yönü — `06_invite_accept:6`, `07_onboarding:4`:** bugün `P0001
    yetkisiz` bekliyor; revoke sonrası `42501 permission denied for function`. Beklenti
    doğrudan `'42501'` yazılır (`'42501', null` kalıbı; P0001 ile 42501 farklı SQLSTATE) ve
    test adına "(ACL kapısı; RPC iç kapısı ayrıca kanıtlı)" notu eklenir.
  - **ACL reddi RLS'e/trigger'a ULAŞMAYAN testler — çare: TEST-İÇİ GRANT (`postgres` rolü
    DEĞİL).** pgTAP dosyaları `begin; … rollback;` sarmalıdır ve `postgres` (tablo sahibi)
    olarak başlar; ilgili bölümün başına `grant insert on public.children to authenticated;`
    (vb.) yazılır, transaction geri alındığı için kalıcı ACL'ye sızıntı olmaz ve **RLS + trigger
    semantiği birebir korunur** (ampirik: grant sonrası `authenticated` INSERT'i hâlâ `new row
    violates row-level security policy` aldı; emsal `08_staff_classes.sql:357`,
    `64_uyari_rpc.sql:94`). Uygulanacak dosyalar/haklar: `90_g38_destek_oturumu` (`children`
    INSERT, `organization_members` INSERT, `subscriptions` UPDATE, `classes` INSERT zaten izinli),
    `66_mfa_aal_politika` (`children` INSERT — #9 `lives_ok` RLS'i GEÇMELİ, #10 ona bağlı),
    `01_platform` (#15 `profiles` UPDATE → `protect_platform_admin_flag` trigger mesajı; #16
    `organization_members` INSERT → RLS mesajı), `02_domain_core` (`children`), `04_fees`
    (`invoices`), `05_lottery` (5 tablo), `15_saglamlastirma` (`idempotency_keys`,
    `rate_limits`), `veli_portali` (`kvkk_requests`). Her test-içi grant'ın yanına
    "G40: gerçek ACL'de bu hak YOK; RLS/trigger iddiasını korumak için test-içi grant" yorumu.
  - **`set local role postgres` KULLANILMAZ.** `postgres` 70 tablonun/2 view'ın sahibi ve
    `rolbypassrls = t`; bu rol altında `90_g38` #72 (`storage.objects` RESTRICTIVE → `42501`) ve
    #80 (`organizations.status` kolon kilidi → `42501`) **geçer ve kırılır**, `66_mfa` #9 yeşil
    kalır ama hiçbir şey kanıtlamaz (ampirik). Trigger'ın `postgres` altında ateşlendiği ayrıca
    doğrulandı (`salt_okuma`/`destek_oturumu_yasak`, `auth.uid()` GUC'tan) — mekanik çalışır,
    kapsam olarak kabul edilemez.
  - `'42501', null` çevirisi YALNIZ "yazamaz" iddiasının kendisi ACL'ye devredilebiliyorsa
    kullanılır (emsal `66_mfa_aal_politika.sql:108-110`); RLS/trigger iddiası taşıyan hiçbir
    assert çevrilmez.

### 4.2 Yeni kalıcı bekçi — `supabase/tests/database/95_g40_grant_paritesi.sql`

pgTAP `function_privs_are`/`table_privs_are` **etkin** yetkiyi ölçer (`has_*_privilege`);
`PUBLIC`/doğrudan/üyelik ayrımı yapamaz. Bekçi `aclexplode` + `pg_default_acl` üzerinden
**küme-eşitliği** kurar. Tüm sorgular NULL-güvenli: `coalesce(p.proacl, acldefault('f'::"char",
p.proowner))` / `coalesce(c.relacl, acldefault((case when c.relkind='S' then 's' else 'r'
end)::"char", c.relowner))` — `aclexplode(NULL)` sıfır satır döner ama NULL ACL "hard-wired
varsayılan" demektir ve fonksiyonlarda o varsayılan PUBLIC EXECUTE'tur (`"char"` cast'ı
zorunlu). `anon` ve `PUBLIC` iddiaları ayrıca `has_function_privilege`/`has_table_privilege`
ile ÇİFT ölçülür.

1. `pg_default_acl` (`defaclrole = 'postgres'`, `public`): r/f/S girdilerinin hiçbirinde
   `anon`/`authenticated` grantee YOK.
2. `anon`'un `public` şemasındaki etkin tablo hakları TAM OLARAK `plans` SELECT.
3. `authenticated` yazma hakları (tablo × {INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER,
   MAINTAIN} + kolon-seviyesi UPDATE'ler) TAM OLARAK §2.1 listesi; tablo-seviyesi SELECT'i
   olmayan 7 tablo aynen (§2).
4. Hiçbir `public` fonksiyonunda `PUBLIC` (`grantee = 0`, NULL-güvenli) EXECUTE yok; `anon`
   EXECUTE TAM OLARAK iki fonksiyonda: `get_invitation_preview(text)`, `role_can(text,text)`.
5. Sequence'larda `anon`/`authenticated` hak yok.
6. `service_role` §2.2'deki 5 fonksiyonda EXECUTE taşımaz.
7. TRUNCATE regresyonu: hiçbir tabloda `anon`/`authenticated` TRUNCATE yok.
8. §2.3'teki 11 policy fonksiyonunda `authenticated` DOĞRUDAN EXECUTE var.
9. Katman A hassasiyet kanıtı (geri alınmış blok): `create table`/`create sequence` ile doğan
   nesnede `anon`/`authenticated` hakkı YOK; `create function` ile doğan nesnede `PUBLIC`
   EXECUTE VARDIR (beklenen) ve bekçinin 4. sorgusu onu yakalar.

### 4.3 Beklenen sonuç

`npx -y supabase@2.116.0 db reset && … test db` → **tüm dosyalar yeşil** (90 + 1 yeni);
vitest değişmez (4300); `68_g26_erisim_grant.sql` #10/#12 yeniden yeşil.

### 4.4 El dumanları (yerel + hosted-dev prova + canlı; kapanış raporu zorunlu)

**Ön koşul:** yerel `edge_runtime` konteyneri ayakta (`npx -y supabase@2.116.0 start`).
`GET /functions/v1/health` 200 — anon `plans` SELECT'inin TEK tüketicisi (fiyatlandırma
sayfası oturumludur: `/settings/subscription`) · `/invite/:token` ön izleme (anon RPC) · anon
`org-logos` public URL okuması · Mesaj Merkezi iki sekmeli canlı akış (Realtime `messages`
SELECT) · yoklama kaydet + günlük rapor kaydet (SECURITY INVOKER yazmaları) · duyuru oluştur/
düzenle + şablon oluştur/sil · etkinlik oluştur/düzenle/sil · sınıf oluştur/düzenle + öğretmen
ata/kaldır · lokasyon oluştur/düzenle + kampüs ata/kaldır · profil adı + okul künyesi güncelle ·
fotoğraf yükleme (storage dokunulmadı kanıtı) · `/on-kayit` ve `/dogrula` (EF service_role) ·
platform paneli (`/admin`, `/admin/organizations/:id`, `/admin/requests`, `/admin/support`,
`/admin/audit`) · G38 destek oturumu başlat/okul onayı.

## 5. Araç zinciri

- **CLI pini (tek kaynak):** 3 workflow'da **8 çağrı** → `npx -y $SUPABASE_CLI …`
  (`saas-ci.yml:51-52` = 2 · `saas-deploy.yml:45,46,47,48` = 4, **`secrets set` dahil** ·
  `saas-e2e.yml:44,51` = 2); her workflow'un `jobs.<id>.env` bloğuna `SUPABASE_CLI:
  supabase@2.116.0` (adım düzeyi `env:` job düzeyini silmez, birleştirir). Sürüm üç dosyada
  aynı; yükseltme bilinçli tek commit. Doğrulandı: `npx -y supabase@2.116.0 --version` →
  `2.116.0`.
- **Yerel:** kökte package.json yok, `apps/web` devDependency npx'in kök aramasını tutmaz →
  CLAUDE.md'ye tek satır kural: yerel Supabase komutları `npx -y supabase@2.116.0 …`.
- `supabase/config.toml`'da `auto_expose_new_tables` **YAZILMAZ** (yerel prod-sadık kalır; alan
  2026-10-30'da kalkıyor). İmaj `config.toml`'dan sabitlenemez; CLI pini yeterli.

## 6. Dokümantasyon

- `teknik-mimari.md` §4'e yeni alt bölüm **"Grant modeli (G40)"**: üç katman; anon istisnaları;
  authenticated SELECT + 11 yazma istisnası + 7 kolon-maskeli/kapalı tablo; `service_role`
  default'a dayanır; yeni nesne kuralı (tablo/sequence "kimse erişemez" doğar — **fonksiyon
  doğamaz**, üçlü revoke zorunlu, bekçi 95 kilitler); `function_privs_are` yetersizliği
  (aclexplode + NULL-güvenli kalıp); `revoke from public` ≠ `revoke from anon` dersi;
  "policy'den çağrılan fonksiyon = çağıran rolün EXECUTE'u ZORUNLU (trigger'da gerekmez)"
  dersi + 11 kilitli fonksiyon; test-içi grant kalıbı; G27 yorumundaki "yerel imajda yok"
  cümlesinin tarihçesi. §11.2 işaretçi.
- `CLAUDE.md`: damga ucu `20260828260000` (bugünkü bayat `20260828220000` notu da düzelir);
  CLI pin satırı; migration kuralına "yeni tablo/sequence için açık grant, yeni fonksiyon için
  üçlü revoke zorunlu (bekçi 95)".
- Kapanış raporu `docs/audit/40-grant-paritesi.md`: canlı ölçüm (74/154 · 42/66 · 56/66 · 59
  tabloda x/t/m · 7 PII kolonu) bulgu kaydı, yerel/dev/canlı ACL sayımları önce-sonra, sahiplik
  prob'u, dumanlar, devirler.

## 7. Yayına alma (K2 — dev provası)

1. G40 yerelde kapanır (pgTAP tamamı yeşil + el dumanları + Opus inceleme).
2. **Prova — hosted `anaokulu-dev` (ref `ypetyxojkqvswephlfil`).** Ön koşullar (🔒 kullanıcı):
   (a) proje duraklatılmışsa panelden "Restore"; (b) `SUPABASE_ACCESS_TOKEN` +
   `SUPABASE_DB_PASSWORD` kullanıcının kabuğunda tanımlı (ajan `.env`'e yazmaz); (c) dev'de bir
   test kullanıcısı + org (yoksa `authenticated` prob'u atlanır, gerekçesi rapora). **İki aşamalı
   push (G40'ı izole etmek için):** önce G35-G39 (16 migration) → ACL sayımı-1 → G40 → ACL
   sayımı-2 (fark yalnız G40'a ait). **Sahiplik prob'u (Katman A'nın tek dayanağı):** `select
   pg_get_userbyid(relowner), count(*) from pg_class where relnamespace='public'::regnamespace
   group by 1` ve `pg_proc.proowner` — beklenen %100 `postgres`; `supabase_admin` sahipli satır
   çıkarsa Katman A o nesneler için etkisizdir, karar §3.1'e döner. Sonra `functions deploy` →
   `GET /functions/v1/health` 200 (başka sırra bağlı değil) + PostgREST prob'ları + salt-okuma
   ACL karşılaştırması (yerel ↔ dev birebir: anon EXECUTE 2, anon INSERT 0, authenticated
   INSERT 9 tablo, x/t/m 0). Aynı sahiplik sorgusu canlıda deploy ÖNCESİ de koşturulur.
3. Prova temizse: `dev`'e push (G38+G39+G40) → CI pgTAP yeşil → `dev→main` PR (kullanıcı onayı)
   → Actions deploy (düşük-trafik penceresi) → canlı duman listesi (§4.4) → canlı ACL sayımı:
   anon EXECUTE 74→2, anon INSERT 42→0, authenticated INSERT 56→9 tablo, x/t/m 59→0.
4. Geri alma: §3.4 grant seti tek migration'la geri uygulanabilir (eski maruziyete dönüş =
   bilinçli karar).

## 8. Riskler ve karşılıklar

| Risk | Karşılık |
|---|---|
| İzin listesinde eksik tablo → ürün akışı kırılır | R2 envanteri (176 `.from()`, 96 `.rpc()`, 21 EF, Realtime) koda karşı yeniden doğrulandı (frontend `.upsert()` yok; `userClient` ile yazan EF yok) + el dumanları + dev provası |
| Katman A fonksiyonlarda no-op → yeni fonksiyon anon'a açık doğar | Bekçi 95/4 (NULL-güvenli) + CLAUDE.md üçlü-revoke kuralı; §4.2/9 hassasiyet kanıtı |
| Policy fonksiyonlarının EXECUTE'u kaybolursa 209 policy çöker | §2.3 kilitli 11 fonksiyon + bekçi 95/8; `anon` için `role_can` istisnası |
| `organizations` kolon kilidi toptan revoke ile silinir | §3.2 sırası (önce revoke, sonra kolon grant) + bekçi 95/3 + `90_g38` #81 |
| Sequence revoke `nextval`'ı kırar mı? | **Kapandı (ölçüldü):** 2 sequence (`audit_log_id_seq`, `purge_queue_id_seq`), identity kolon 0, bu tablolara yazan SECURITY INVOKER fonksiyon yok; `attendance`/`daily_reports` uuid PK |
| G38 trigger testleri | **Kapandı:** test-içi grant (§4.1); `postgres` rolü BYPASSRLS + sahiplik yüzünden reddedildi |
| Yeni CLI sürümü ileride yine davranış değiştirir | Pin + bekçi 95 (DB'nin kendisi kilitli, CLI'dan bağımsız) |
| Hosted'da `supabase_admin` sahipli nesne | §7.2 sahiplik prob'u (dev + canlı deploy öncesi) |

## 9. Kabul kriterleri

- `npx -y supabase@2.116.0 db reset && … test db` → tüm dosyalar yeşil (0 kırmızı), `95_g40` dahil.
- `apps/web`: vitest/lint/build değişmeden yeşil; bundle etkilenmez.
- Yerel ACL sayımı: anon EXECUTE = 2 (`get_invitation_preview`, `role_can`), anon tablo hakları =
  yalnız `plans` SELECT, authenticated yazma = §2.1 (INSERT 9 tablo), authenticated
  TRIGGER/REFERENCES/MAINTAIN taşıyan tablo 0/72 (bugün 59/72), `pg_default_acl` postgres/public
  girdilerinde anon/authenticated yok.
- Katman A regresyon kanıtı: migration sonrası `create table`/`create sequence` ile doğan nesnede
  anon/authenticated hakkı YOK; `create function` ile doğan nesnede `PUBLIC` EXECUTE VARDIR
  (beklenen) ve bekçi 95/4 bunu KIRMIZI yapar.
- §4.4 dumanları yerelde geçer; hosted-dev provası aynı sayımları + sahiplik %100 `postgres` verir.
- Dokümanlar (§6) güncel; kapanış raporu yazılı.
