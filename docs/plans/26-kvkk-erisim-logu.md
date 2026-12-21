# G26 · KVKK Düzeltmeleri — Bölüm 7: Erişim Log'u (Uygulama Planı) — KARTIN SON BÖLÜMÜ

**Tarih:** 2026-08-17 · **Kaynak:** `docs/gorev-kartlari/G26-kvkk-duzeltmeleri.md` (yalnız "7. ERİŞİM LOG'U" başlığı, satır 54-57) + `docs/audit/08-kvkk-envanteri.md` (bulgu #6 Yüksek; #15'in `audit_log.ip` parçası; §4.2 maddeleri 1e/2a/2b/2c) + `docs/audit/26-maskeleme.md:208` ("genel okuma/çıktı loglaması = Bölüm 7") + `docs/audit/26-saklama.md` devir #2 ve `docs/audit/26-haklar.md:232` (audit_log retention → Bölüm 7)
**Dal:** `feat/g26-kvkk-duzeltmeleri` (devam, taban `b711fe1`)
**Kapsam dışı:** `purge_queue` işleyen EF (Bölüm 5 devri, ayrı görev); `lottery_snapshots` (v1.1); personel veri paketi indirme (v1.1); medication_logs saklama sorusu (🔒 hukukçu); genel RLS-seviyesi SELECT loglama (Postgres'te tablo-okumasını RLS katmanında loglamak mümkün değil — pgAudit v1.1 adayı, D7 karar kaydı); Supabase/Netlify platform logları.

Kartın YAPMA maddeleri aynen bağlayıcı: hukuki metin/saklama süresi YAZILMAZ (süre alanı boş, 🔒 hukukçu); mevcut veri silinmez/anonimleştirilmez (imha altyapısı prod'da İNERT kurulur); uyumluluk beyanı yazılmaz.

---

## Faz 0 · Keşif özeti (Fable doğrudan-okuma keşfi 2026-08-17; kalan bilinmeyenler Opus keşif-teyidi olarak görev kartlarında)

### Doğrulanan gerçekler (dosya:satır kanıtlı)

1. **Kart Bölüm 7 = üç şart:** (a) kim/ne zaman/hangi öğrencinin hangi kişisel verisine erişti, (b) log'lar değiştirilemez, (c) yöneticiye log görüntüleme ekranı (`G26-kvkk-duzeltmeleri.md:54-57`). Kabul kriteri: "Erişim log'u çalışıyor" (`:65`). Bu bölüm kartın SON bölümüdür — kapanış raporu, kartın 7 bölümlük bütününün kapanış tablosunu da içerir.

2. **audit_log bugünkü hâli** (`20260727223254_operations.sql`): şema `:69-79` (id bigserial, organization_id set-null FK, actor_id, action, entity_type, entity_id, diff jsonb, **ip inet — hiç doldurulmuyor**, created_at); index `(organization_id, created_at desc)` `:80`; RLS'te YALNIZ SELECT policy (owner/admin, `:170-174`); INSERT/UPDATE/DELETE policy YOK (`:175` yorumu — fiilen kapalı) **AMA** `grant all on all tables ... to anon, authenticated` `:185-186` audit_log'u da kapsıyor → UPDATE/DELETE/INSERT grant-seviyesinde AÇIK, koruma yalnız "policy yokluğu"na dayanıyor. TRUNCATE Bölüm 1'de global revoke edildi; verb-bazlı sigorta + değiştirilemezlik güvencesi (trigger) HİÇ yok. Görüntüleme ekranı YOK (G08 §3: "apps/web/src içinde audit_log'a hiç referans yok").

3. **Okuma loglama bugünkü hâli:** audit_log ~90 aksiyonun TAMAMI yazma olayı; okuma-olayı yalnız üç istisna: `driver.national_id_viewed` (İLK okuma olayı, G21), `pii.viewed` (Bölüm 2 reveal — `log_pii_view`, `20260818130000_g26_maskeleme_log.sql:45-97`), `data.exported` (Bölüm 6 paket indirme — `log_data_export`, `20260821120000_g26_haklar_export.sql`). **Özel nitelikli sağlık verisinin okunması loglanmıyor** (G08 §4.2 2b, `08-kvkk-envanteri.md:802`): `get_child_health_summary` (İLK tanım `20260805170000_saglik_rpc.sql:245-248`; **teyit düzeltmesi 2026-08-17: ÜÇ tanım var, KANONİK taban `20260812130000_g20_lokasyon_okuma.sql:528-606`** — G20 kampüs kapısı + `role_can` içerir; `stable` işaretli), liste (`20260805180000:29` stable) ve roster (`20260807160000:48` stable) RPC'lerinde audit yok. `stable` işaretli fonksiyona `insert` yazılamaz — loglama eklenecek fonksiyonun `volatile` olması gerekir (istemci imzası değişmez, PostgREST `.rpc()` zaten POST).

4. **IP yakalama zemini:** `audit_log.ip inet` kolonu şemada ama repo genelinde hiçbir insert doldurmuyor (G08 §4.2 2c, `:803`; #15 `:855` "ya doldur ya kaldır"). PostgREST, istek başlıklarını `current_setting('request.headers', true)` GUC'iyle SQL'e taşır (`x-forwarded-for` ilk değer = istemci IP) — EF aracılığı GEREKMEZ. Yerel pgTAP'te `set_config('request.headers', ...)` ile simüle edilir. Opus keşif-teyidi: yerel Supabase'te GUC'in gerçekten dolduğu duman kanıtı.

5. **Retention zemini hazır (Bölüm 5 kalıbı):** `retention_policies.data_category` CHECK'i bugün tek değer `('ayrilan_cocuk')` (`20260820100000_g26_saklama_sema.sql:71`); `retention_months` NULL = imha KAPALI, DEFAULT YOK `:72`; `save_retention_policy`/`get_retention_summary`/prefill'li UI kartı/`purge_departed_children` cron kalıbı mevcut. audit_log kendi retention'ı YOK ve süresiz büyüyor (G08 §4.2 1e, `:800`) — okuma loglaması hacmi ARTIRACAĞI için retention altyapısı bu bölümün doğal parçası (D6).

6. **Ekran yerleşim zemini:** `/settings/privacy` lazy chunk, `org.privacy` iznine kapılı — bu izin YALNIZ owner'da (`privacy.tsx:105`; `permissions.ts`). Sayfada kart kalıbı (Bölüm 4 Hukuki Metinler, Bölüm 5 Saklama ve İmha) ve `ayar-dizini.ts` kayıt kalıbı hazır. **Bundle marjı 0.58 KB** (taban 259.42/260) — YENİ ROUTE AÇILAMAZ (router/nav-items eager'a dokunmak yasak); privacy chunk lazy olduğundan kart+bileşen eklemek entry'yi büyütmez.

7. **Sayısal kısıtlar:** migration serisi `20260822*` (son mevcut `20260821130000`); pgTAP son dosya 73 → **yeni dosya 74, Files 73→74 yetkisi bu kartta** (fikstür öneki `aaaaaa74-`/`74101010-`); cron dolu slotlar 00:30/01:00/01:15/01:45/02:00/03:30 → boş slot `15 2` önerilir; teknik-mimari eki `### 7.2m`; vitest 3299 taban; **teyit düzeltmesi 2026-08-17:** `data_category` CHECK genişlemesi `72_g26_saklama.sql`'i KIRMAZ (negatif fikstürleri yeni listede de yok); gerçek risk `get_retention_summary`'ye kolon eklemenin `create or replace`'i `42P13` ile düşürmesi → `drop function` ZORUNLU → ACL silinir → grant dörtlüsü yeniden kurulmazsa `72:1018-1021` (#178/#179) kırmızı. 72'de gevşetme YOK; yalnız pozitif ek.

8. **Katalog disiplini:** yeni okuma aksiyonu `health.viewed` ÖNCE `packages/shared/src/audit-actions.ts`'e, SONRA SQL (§7.2c). `pii.viewed`/`data.exported`/`driver.national_id_viewed` emsalleri: diff'e okunan DEĞER asla yazılmaz.

### İzinli API / kalıp listesi (kopyalanacak kaynaklar)

| İhtiyaç | Kaynak |
|---|---|
| Audit-yazan DEFINER RPC + kapı sırası + grant dörtlüsü | `20260818130000_g26_maskeleme_log.sql:40-107` (`log_pii_view`) |
| Okuma-olayı diff minimizasyonu | `audit-actions.ts` `driver.national_id_viewed`/`pii.viewed` yorumları |
| RESTRICTIVE/policy + ACL pgTAP çiftleri + K4 pozitifler | `73_g26_haklar.sql` A-J bölümleri; `72_g26_saklama.sql:615-735` |
| NULL=KAPALI retention + prefill UI + cron | `20260820100000` + `20260820110000` + `20260820120000` + `routes/settings/privacy.tsx` Saklama kartı |
| İmha audit'i DELETE-sonrası `returning` sayımı | `20260820110000_g26_saklama_imha.sql:185-230` |
| İdempotent cron + GERİ ALMA yorumu | `20260820110000:232-243` |
| jsonb tek-parametre RPC (filtre/sayfalama taşıyıcı) | `20260820120000_g26_saklama_rpc.sql:160-225` (`save_retention_policy`) |
| Ayar sayfası kartı + 4 durum + ayar-dizini kaydı | `routes/settings/privacy.tsx:488+` (Saklama kartı); `features/settings/ayar-dizini.ts` |
| Feature messages.ts + accent pill + tarih biçimleri | `features/privacy/messages.ts`; Badge kullanım emsalleri |
| Kapalı-katalog eş-map bekçi testi | `apps/web/tests/shared/audit-actions.test.ts` (katalog↔migration senkron kalıbı) |
| Açık-damga fikstür (now() transaction-sabit dersi) | `72_g26_saklama.sql` R5 backdate fikstürleri |
| Kapanış raporu iskeleti | `docs/audit/26-haklar.md` §1-§8 + Doğrulama + Self-review |

**Var OLMAYAN şeyler (anti-pattern listesi):** yeni route/nav-items/eager import (bundle marj 0.58); `audit_log`'a UI'dan doğrudan PostgREST select (ekran DEFINER RPC'den beslenir — aktör adı çözümü + filtre tek yerde); ekranda ham `diff` JSON'u göstermek (D5); serbest-metin audit action; okunan DEĞERİ diff'e yazmak; `stable` fonksiyonda `insert` (volatile'a çevrilmeden); toplu liste/roster okumalarını loglamak (D2 — hacim); saklama süresi DEFAULT değeri yazmak (🔒 hukukçu); eski RPC tanımından kopyalamak (`get_child_health_summary` ÜÇ tanımlı — kanonik taban `20260812130000_g20_lokasyon_okuma.sql:528-606`; `20260805170000`/ara kopyalardan kopyalamak G20 kampüs kapısını siler); `NOT IN` süzgeci; i18n dosyası aramak; `MaskeliDeger`'i bu ekrana koymak (erişim kaydı satırı maskeli alan içermez — ad zaten maskelenmeyen kimlik referansı).

---

## Görevler (SDD döngüsü — her görev ayrı commit, Opus kartlarıyla)

### Görev 1 · Değiştirilemezlik sigortası — D1

**Ne:** `supabase/migrations/20260822100000_g26_erisim_log_sigorta.sql`:
- `revoke insert, update, delete on audit_log` — `public`/`anon`/`authenticated` ÜÇ AYRI satır (grant-dörtlüsü dersi; SELECT KALIR — RLS policy owner/admin süzmeye devam eder). Tüm meşru yazıcılar DEFINER RPC/service_role — hiçbir davranış değişmez, savunma derinliği eklenir.
- `create trigger audit_log_degistirilemez before update on audit_log` → `raise exception` (SERVICE_ROLE DAHİL hiçbir yol satır değiştiremez). DELETE'e trigger KONMAZ: imha (Görev 4 retention) meşru silmedir, değiştirme değildir — ayrım karar kaydına (D1/D6).
- GERİ ALMA yorumları başlıkta.

**Test (aynı görevde):** `supabase/tests/database/74_g26_erisim_logu.sql` AÇILIR (Files 73→74 yetkisi): `has_table_privilege` ACL negatifleri (anon/authenticated × insert/update/delete) + SELECT grant pozitifi; policy envanteri (audit_log'da yalnız `audit_log_select`); trigger kanıtı — mevcut satıra UPDATE `throws_ok` (superuser'da bile); admin/owner PostgREST rolüyle UPDATE/DELETE reddi; owner SELECT K4 pozitifi; org izolasyon negatifi.

**Doğrulama:** yerel `db reset` + pgTAP tam (74 dosya); 73 ve öncesi YEŞİL KALIR.

**Yapma:** DELETE trigger'ı; SELECT'i daraltmak; mevcut RPC'lere dokunmak; seed'e dokunmak.

### Görev 2 · Okuma loglama (health.viewed) + IP dar dolumu — D2/D3

**Ne:** ÖNCE `packages/shared/src/audit-actions.ts`'e `health.viewed` (yorum: `pii.viewed` emsali — diff yalnız `kaynak:'ozet'`, okunan DEĞER/ad ASLA). Opus keşif-teyidi: `request.headers` GUC'inin yerel Supabase'te dolduğu duman; `get_child_health_summary`'nin volatile'a çevrilmesinin istemci tarafında yan etkisi olmadığı (çağrı envanteri). Sonra `supabase/migrations/20260822110000_g26_erisim_log_okuma.sql`:
- `public.request_ip() returns inet` yardımcı fonksiyonu: `current_setting('request.headers', true)` → `x-forwarded-for` ilk değer; her hata dalında NULL (fail-open — IP yakalanamazsa log satırı IP'siz yine yazılır; loglamanın kendisi engellenmez).
- `get_child_health_summary` YENİ sürüm (taban KANONİK tanım `20260812130000_g20_lokasyon_okuma.sql:528-606` — **teyit düzeltmesi: `20260805170000` ESKİ kopya, ondan kopyalamak G20 kampüs kapısını SİLERDİ** [çapraz-kampüs sağlık sızıntısı, `48_lokasyon_okuma.sql` 19/20/21 kırmızı]; imza AYNI — PGRST203 riski yok): `stable` KALKAR (volatile); veri DÖNDÜĞÜ dalda audit `health.viewed` (entity_type `child`, entity_id çocuk, diff `{"kaynak":"ozet"}`, `ip = request_ip()`); rıza-yok `{null,false}` dönüşünde audit YAZILMAZ (erişim gerçekleşmedi). Personel VE veli okumaları AYNI şekilde loglanır (kim erişti sorusu tam olsun).
- `log_pii_view` ve `log_data_export` YENİ sürümleri (imza AYNI): insert'lerine `ip = request_ip()` eklenir.
- Liste/roster RPC'lerine DOKUNULMAZ (D2 — toplu okumalar loglanmaz, hacim; karar kaydı).

**Test:** `74_g26_erisim_logu.sql` ekleri — health.viewed satırı personel ve veli dallarında yazılır (entity/diff/aktör doğru); rıza-yok'ta satır YOK; `set_config('request.headers', '{"x-forwarded-for":"203.0.113.7"}', true)` ile ip dolumu; header yokken NULL ip + satır YİNE yazılır; `log_pii_view`/`log_data_export` ip regresyonları. Vitest: `audit-actions` katalog senkronu.

**Doğrulama:** `db reset` + pgTAP tam; `npm run test -- audit-actions parent-portal` (sağlık özeti tüketen testler yeşil kalır).

**Yapma:** liste/roster loglamak; okunan değeri diff'e yazmak; imza değiştirmek; sağlık özetinin dönüş şeklini değiştirmek; `log_pii_view` kapı sırasına dokunmak.

### Görev 3 · Listeleme RPC'si + "İşlem ve Erişim Kayıtları" ekranı — D4/D5

**Ne:** `supabase/migrations/20260822120000_g26_erisim_log_ekran.sql`: `get_audit_entries(p jsonb) returns table (...)` DEFINER — kapı `role_can(..., 'org.privacy')` (owner; ekranla hizalı — admin'in DB-seviyesi SELECT hakkı DEĞİŞMEZ, karar kaydı D4); jsonb filtreler: `baslangic`/`bitis` (tarih), `islem` (kapalı katalog değeri, null=tümü), `imlec` (keyset: id'den küçükler — `(organization_id, created_at desc)` index'i + bigserial id); sayfa boyu sabit 50 + `daha_var boolean` (toplam COUNT YOK — pahalı); dönen kolonlar: `id, created_at, action, entity_type, entity_id, aktor_ad` (profiles join; NULL aktör → NULL döner, ekran "Sistem" yazar), `ip`. **`diff` DÖNDÜRÜLMEZ** (D5 — veri minimizasyonu; diff DB'de denetçi için durur). Grant dörtlüsü.
- **UI (tümü privacy lazy chunk — yeni route YOK):** `features/privacy/components/erisim-kayitlari.tsx` + `routes/settings/privacy.tsx`'e kart (Saklama kartı emsali): tarih aralığı + işlem türü filtresi, satır = tarih-saat · kişi · işlem etiketi · ilgili kayıt türü etiketi · IP; "Daha eski kayıtlar" keyset sayfalama; 4 durum (yükleniyor/boş/hata/yetkisiz). İşlem ve entity-tipi Türkçe etiketleri `features/privacy/audit-etiketleri.ts` — **AUDIT_ACTIONS'ın TÜM anahtarları eksiksiz** (kapalı katalog → kapalı map) + `Record<AuditAction, string>` tipiyle derleme-anı bekçisi + vitest çalışma-anı bekçisi (her anahtara boş-olmayan etiket). Metinler `features/privacy/messages.ts`; tüm etiketler accent/nötr (semantic tone YASAK — işlem etiketi kategori kimliğidir). `ayar-dizini.ts`'e 1 kayıt.

**Test:** `74_g26_erisim_logu.sql` ekleri — exec kapısı negatifleri (admin/teacher/accounting/veli — `org.privacy` yalnız owner) + owner K4 pozitifi; org izolasyonu (A'nın owner'ı B satırı göremez); tarih/işlem filtre doğruluğu; keyset sayfalama sırası; `diff` kolonunun dönmediği (kolon listesi assert'i). Vitest: kart 4 durum + etiket bekçisi + filtre/sayfalama akışı + "Sistem" NULL-aktör dalı.

**Doğrulama:** `db reset` + pgTAP tam; `npm run test -- settings-privacy`; `npm run build` + `npm run check:bundle` — entry ≤ 259.42 tabanı (artış = eager sızıntı, bloklayıcı; `__vite__mapDeps` yapısal farkı Bölüm 6 kanıt zinciri yöntemiyle ayrıştırılır).

**Yapma:** yeni route/nav öğesi; audit_log'a doğrudan PostgREST select; ham diff göstermek; COUNT(*) toplamı; İngilizce/kısaltma etiket; hardcoded metin.

### Görev 4 · audit_log saklama altyapısı (süre 🔒 hukukçuda, prod İNERT) — D6

**Ne:** Opus keşif-teyidi ÖNCE: `get_retention_summary` dönüş sözleşmesinin ikinci kategoriye genişleme şekli (imza değişirse `drop function` PGRST203 disiplini) + `72_g26_saklama.sql`'de `data_category` CHECK'ine ve özet anahtar-kümesine bağlı KIRILACAK assert'lerin listesi. Sonra `supabase/migrations/20260822130000_g26_erisim_log_saklama.sql`:
- `retention_policies.data_category` CHECK'i `('ayrilan_cocuk','islem_kaydi')` olarak genişletilir (constraint drop+add; DEFAULT yine YOK, `retention_months` NULL = KAPALI aynen).
- `purge_audit_log()` DEFINER: org bazlı `islem_kaydi` satırı dolu olan org'larda `delete from audit_log where created_at < now() - (N ay)` — DELETE-sonrası `returning` sayımıyla `data.deleted` audit satırı (diff: `{"kategori":"islem_kaydi","silinen":N}` — PII yok); NULL süre → hiçbir şey (prod'da hiçbir org satırı olmayacağı için yol İNERT). Görev 1 kararıyla tutarlılık: UPDATE trigger'ı DELETE'i engellemez — imha ≠ değiştirme (karar kaydı D1/D6 çaprazı).
- `cron.schedule('purge-audit-log', '15 2 * * *', ...)` (boş slot) + GERİ ALMA yorumu.
- `save_retention_policy` KAPI 3 kategori listesini SABİT kodluyor (`20260820120000:177-181` — teyit) → dar güncelleme (planın kaçış maddesi devrede). `get_retention_summary` YENİ sürüm: **TEK satır KORUNUR, `islem_kaydi` KOLONLARI eklenir** (çok-satıra geçmek 72'nin 14 skaler alt sorgusunu ve `api.ts:481-503` sözleşmesini kırar — teyit); `drop function` + grant dörtlüsü yeniden kurulur; `son_imha_at` kategori süzgeciyle daraltılır (audit imhasıyla kirlenmesin). UI: Saklama ve İmha kartına ikinci kategori satırı "İşlem kayıtları (denetim izi)" — prefill K5 kalıbı AYNEN (kayıtlı değer dolu gelir, sistem süre ÖNERMEZ, alan boş bırakılırsa imha KAPALI); `privacy.tsx:614-621`'deki statik "İşlem günlüğü → Süresiz" satırı DİNAMİKLEŞİR (yapılandırılabilir olunca statik metin yalan olur — teyit).

**Test:** `74_g26_erisim_logu.sql` ekleri — NULL=inert (hiç silinmez); süre dolu → eşik-öncesi satır gider, sonrası kalır (fikstür AÇIK damgalı INSERT — `now()` transaction-sabit dersi); imha kendi `data.deleted` satırını yazar; org izolasyonu (yalnız süresi dolu org'un satırları); `get_retention_summary` drop+recreate sonrası grant dörtlüsü yeniden kurulur (72 #178/#179 ACL assert'leri YEŞİL kalır); 72'ye yalnız pozitif ek, gevşetme YOK. Vitest: saklama kartı ikinci satır + prefill + `settings-privacy` regresyonları.

**Doğrulama:** `db reset` + pgTAP tam (72+73+74 yeşil); `npm run test -- settings-privacy`; `npm run build` + `npm run check:bundle`.

**Yapma:** süre DEFAULT'u/önerisi yazmak; `ayrilan_cocuk` yoluna dokunmak; `purge_departed_children`'ı değiştirmek; pgTAP 72'yi gevşetmek; UPDATE trigger'ına istisna açmak.

### Görev 5 · Doğrulama raporu + KART KAPANIŞI

**Ne:** `docs/audit/26-erisim-logu.md` (26-haklar iskeleti): kart 7. maddesi şart×kanıt (3 şart × kanıt); kapanan G08 bulguları (#6 Yüksek — kartın "Kritik ve Yüksek kalmadı" kabul kriterinin SON parçası; #15'in `audit_log.ip` parçası "dar dolum" karar kaydıyla; §4.2 1e/2b/2c); karar kayıtları D1-D7; teknik-mimari `### 7.2m` eki + §16 UYGULANDI notu; **kartın 7 bölümlük bütün kapanış tablosu** (Bölüm 1-7 × durum × rapor yolu × kalan 🔒'ler TOPLU liste — kart serisinin sonu); 🔒 kullanıcı adımları (canlı duman: sağlık özeti aç → health.viewed satırı IP'li; reveal/export IP regresyonu; ekranda filtre+sayfalama; UPDATE denemesi reddi [SQL editörden]; saklama satırı prefill; hukukçu: audit_log süresi + Bölüm 4-6'dan devreden metin/süre onayları MAIN ön koşulu); devir maddeleri (pgAudit v1.1; purge_queue EF; toplu-okuma loglaması v1.1 değerlendirmesi; Bölüm 5/6 süregelenleri).

**Doğrulama (kapanış kontrol listesi):**
- [ ] `db reset` + pgTAP tam (74 dosya) — GERÇEK çıktı rapora
- [ ] `npm run test` tam + `npm run build` + `npm run check:bundle` — sayılar rapora
- [ ] `grep`: `health.viewed` katalog↔SQL senkron; `request_ip` yalnız üç erişim-izi RPC'sinde; ekranda `diff` seçilmiyor; audit_log'a UI'dan doğrudan select yok
- [ ] Rapor kullanıcıya sunuldu → ONAY BEKLE (kart kapanışı + merge dizisi kullanıcı kararı)

---

## Kararlar (2026-08-17 kullanıcı onayı: PLAN ONAYLANDI — D1-D7 önerildiği gibi)

| # | Konu | Karar |
|---|---|---|
| D1 | Değiştirilemezlik modeli: grant-revoke (insert/update/delete × 3 rol) + BEFORE UPDATE trigger (service_role DAHİL); DELETE trigger'ı YOK — imha (D6) meşru silmedir, değiştirme değildir | **EVET — Görev 1** |
| D2 | Okuma loglama kapsamı: yalnız TEKİL sağlık özeti okuması (`health.viewed`, DB-içi aynı transaction; veli dahil; rıza-yok boş dönüşte log YOK); toplu liste/roster LOGLANMAZ (hacim) — reveal `pii.viewed` + export `data.exported` ile birlikte üçlü "erişim izi" | **EVET — Görev 2** |
| D3 | `audit_log.ip` kolonu KALIR ve DAR doldurulur (yalnız erişim-izi RPC'leri: health.viewed + log_pii_view + log_data_export; `request.headers` GUC — EF gerekmez; IP alınamazsa log IP'siz yine yazılır) — G08 #15'in ip parçası kapanır | **EVET — Görev 2** |
| D4 | Ekran yerleşimi: `/settings/privacy` içinde kart (org.privacy = YALNIZ owner; yeni route YOK — bundle marjı 0.58 KB); admin'in DB-seviyesi SELECT hakkı DEĞİŞMEZ, ekran owner'a | **EVET — Görev 3** |
| D5 | Ekranda ham `diff` JSON'u GÖSTERİLMEZ; satır = tarih · kişi · Türkçe işlem etiketi (TÜM katalog anahtarlarına eksiksiz map + derleme-anı ve çalışma-anı bekçileri) · ilgili kayıt türü · IP | **EVET — Görev 3** |
| D6 | audit_log saklama altyapısı DAHİL: `retention_policies`'e `islem_kaydi` kategorisi (NULL=KAPALI, prod İNERT, süre 🔒 hukukçu) + `purge_audit_log` cron + saklama kartına ikinci satır (prefill K5 aynen) | **EVET — Görev 4** |
| D7 | Kapsam-dışı beyanları: genel RLS-seviyesi SELECT loglama Postgres'te yapılamaz (pgAudit v1.1 adayı); toplu-okuma loglaması v1.1 değerlendirmesi; platform logları dışarıda; purge_queue EF ayrı görev | **EVET — karar kaydı rapora** |

## Yürütme düzeni

Onay alındı (2026-08-17). Aynı dalda devam: Opus keşif-teyidi (G2: request.headers GUC dumanı + volatile yan-etki envanteri; G4: get_retention_summary sözleşmesi + 72 kırılma listesi) → görev kartları G1→G5 sırayla, her görev ayrı commit (Türkçe Conventional + trailer) → Sonnet kodlar, Opus inceler, düzeltme turları SDD kurallarıyla → kapanış raporu (KART BÜTÜNÜ dahil) + kullanıcı onayı. Push/PR YOK; prod'a migration UYGULANMAZ (yalnız yerel db reset + pgTAP, Hyper-V scratchpad 55xxx yöntemi); bundle ölçümü her UI dokunuşundan sonra.
