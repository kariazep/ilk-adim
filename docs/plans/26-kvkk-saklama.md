# G26 · KVKK Düzeltmeleri — Bölüm 5: Saklama ve İmha (Uygulama Planı)

**Tarih:** 2026-08-17 · **Kaynak:** `docs/gorev-kartlari/G26-kvkk-duzeltmeleri.md` (yalnız "5. SAKLAMA VE İMHA" başlığı, satır 42-45) + `docs/audit/08-kvkk-envanteri.md` (bulgu #1 Kritik, §4.2 madde 1a-1e)
**Dal:** `feat/g26-kvkk-duzeltmeleri` (Bölüm 4'ün devamı, taban `942e09e`)
**Kapsam dışı:** Kartın 6-7 başlıkları (veri sahibi hakları, erişim log'u) bu planda YOK. Ayrıca: `audit_log`'un kendi saklama süresi (G08 §4.2 1e → Bölüm 7'ye bitişik, D7), `lottery_snapshots.payload` PII'si (G08 #11 → teknik-mimari.md:3724-3732 "v1.1 AÇIK KONU", D7), mevcut kura-anonimleştirme cron'unun davranışı (dokunulmaz, D7).

Kartın YAPMA maddeleri bu planda aynen bağlayıcıdır: hukuki metin/süre değeri yazılmaz (süre alanları **boş/null** gelir — `legal/aydinlatma.md:105-114` placeholder'ları hukukçuyla dolacak); **mevcut veri silinmez/anonimleştirilmez** (mekanizma kurulur ama süre girilmedikçe fiilen çalışmaz — D3); uyumluluk beyanı yazılmaz.

---

## Faz 0 · Keşif özeti (3 salt-okunur ajan, 2026-08-17)

### Doğrulanan gerçekler (dosya:satır kanıtlı)

1. **Silme zinciri bugün kopuk (G08 bulgu #1, Kritik).** Tek silme yolu `soft_delete_child` — güncel gövde `supabase/migrations/20260812140000_g20_lokasyon_yetki.sql:1258-1285` (rol + G20 lokasyon kapısı + `deleted_at=now()` + `audit_log('child.deleted')`); ilişkili tablolara DOKUNMAZ. `resolve_kvkk_request` güncel gövde `20260808130000_merkez_rpc_uyelik.sql:1176-1220` — yalnız statü/not/`resolved_*` yazar, **fiili silme/doğrulama YOK**. ⚠ Her iki RPC'nin ESKİ tanımları da repoda durur (`20260805110000:188-232`, `20260730100000:295-315`) — kod yazarken TABAN daima güncel tanımdır, eskiden kopyalanırsa lokasyon/TOCTOU kapıları düşer.

2. **Tek anonimleştirme emsali:** `anonimize_lottery_applications()` — `20260804110000_consents.sql:294-335`. DEFINER + `set search_path = public` + İstanbul-günü + küme-bazlı UPDATE + `get diagnostics` + üçlü revoke → yalnız `service_role` + idempotent `cron.schedule`. Audit YAZMAZ; gerekçe yorumu (`:278-282`) bunun "saf bakım işi" olduğunu, §16'daki `audit_log('data.deleted')` cümlesinin ise **ayrılan-çocuk saklama işine** (yani bu bölüme) ait olduğunu açıkça söyler → imha cron'umuzun audit yazması emsalden sapma DEĞİL, tasarlanan davranıştır.

3. **Zamanlanmış iş = pg_cron + DEFINER SQL, başka yol YOK.** 5 kayıtlı iş: `mark-overdue-invoices` 30 0 · `cleanup-idempotency-keys` 0 1 · `cleanup-rate-limits` 15 1 · `scan-attendance-alerts` 45 1 · `anonimize-lottery-applications` 30 3 (UTC). `pg_net`/EF-cron köprüsü mimari hükümle yasak — `20260816110000_g24_uyari_tarama.sql:63-68`. Boş slot: `0 2 * * *`.

4. **Hard-delete cascade zemini HAZIR.** `children`'a `on delete cascade` FK'li 11 tablo listesi `docs/audit/08-kvkk-envanteri.md:798`; FK duruşu bilinçli olarak "çocuk hard-delete'i = KVKK gerçek silme senaryosu" diye kurulmuş — `teknik-mimari.md:1578-1582` (§7.2f, Opus Ö12). `deleted_at` yalnız 7 tabloda var (children, classes, guardians, announcements, invoices, applications, expenses — `20260727221226_domain_core.sql` vd.); diğer ~49 domain tablosunda yok.

5. **Rıza satırı KORUNUR (R7 prensibi).** "Rıza satırının kendisi silinmez/değiştirilmez; hukuki kayıt aynen korunur" — `20260819140000_g26_riza_ui_rpc.sql:23-24`, `docs/audit/26-riza.md:100-104`. `legal/aydinlatma.md:112-114` `consents` için ayrı saklama süresi öngörür. → İmha, çocuğu silerken `consents` satırlarını YAŞATMAK zorunda; `consents`'in child FK davranışı Opus keşif-teyidinde doğrulanacak (cascade ise `set null`/koruma migration'ı G2'ye girer).

6. **Audit kataloğu hazır:** `data.deleted` ve `data.exported` anahtarları `packages/shared/src/audit-actions.ts:51-52`'de TANIMLI ve hiç kullanılmamış. Serbest-metin `audit_log.action` yasak (`teknik-mimari.md:3801`); yeni eylem = önce katalog, sonra kod (`audit-actions.ts:1-5`).

7. **Storage nesnesi SQL'den silinemez.** `storage.objects` satırını SQL ile silmek fiziksel dosyayı backend'de bırakır; gerçek silme Storage API (service_role, EF) ister — repo emsali `manage-media` EF'i. → pg_cron içindeki imha fonksiyonu dosya silemez; storage yolları kuyruklanır (D4).

8. **kvkk_requests şeması:** `20260804220414_veli_portali_sema.sql:14-36` — `request_type ∈ ('silme','duzeltme')`, `status ∈ ('bekliyor','islendi','reddedildi')`, `resolution_note/resolved_at/resolved_by`; yazma policy'si yok, tek yol RPC'ler.

9. **UI zemini:** `/settings/privacy` ekranı `apps/web/src/routes/settings/privacy.tsx` (661 satır) — `org.privacy` owner-only izni `:80`, `SUBSCRIPTION_EXEMPT_PATHS` muafiyeti `guards.tsx:99-104`, kart kalıbı `:408-445`, elle-tablo kalıbı `:474-503`, ConfirmDialog kullanımı `:576-597`, toast+mutation `:179-205`. Rota zaten lazy → giriş chunk'ına dokunmaz.

10. **Sayısal kısıtlar:** bundle 259.34/260 KB (DSN'siz) — **DSN'li gerçek marj 0.16 KB** (`docs/audit/26-sizinti.md:95-99`): eager dosyalara (guards.tsx, settings-shell, ayar-dizini, router eager kısmı) feature importu YASAK. Migration serisi `20260820*` (son: `20260819140000`). pgTAP son dosya `71_g26_dortlu_bekci.sql` → **bu kart Files sayısını 71→72'ye çıkarma yetkisini açıkça alır** (disiplin: `71_g26_dortlu_bekci.sql:27-33` emsali; dosya numarası UUID önekini belirler, boşluk 53 doldurulmaz). teknik-mimari eki `### 7.2k`, satır 2010 (`### 7.3`) öncesine.

11. **Yeni tablo ev kuralları (G25/G26 sonrası zorunlu):** `mfa_aal2_kapisi` RESTRICTIVE policy her yeni RLS tablosuna — `20260819100000_g26_riza_sema.sql:112-129`, bekçi `66_mfa_aal_politika.sql`. Grant dörtlüsü: `revoke all from public / anon / authenticated` (AYRI satırlar) + dar grant — `20260818130000_g26_maskeleme_log.sql:104-107`; `pg_default_acl` TRUNCATE gerçeği `20260818110000_g26_truncate_revoke.sql:31-84`. Fail-closed `exists` (NOT IN yasak) — `20260819140000:109-127`.

12. **"Aşama 8 KVKK silme-serbest kararı" diye mimari kayıt YOK** — tek iz `08-kvkk-envanteri.md:799`'daki hafıza-notu atfı. Bu plan onu referans GÖSTERMEZ; dayanak `teknik-mimari.md:3765-3766` vaadi ("ayrılan çocuk için süre + otomatik anonimleştirme/silme işi (pg_cron); silme eylemi audit_log('data.deleted') ile izlenir").

### İzinli API / kalıp listesi (kopyalanacak kaynaklar)

| İhtiyaç | Kaynak |
|---|---|
| Anonimleştirme/imha cron fn + grant + idempotent schedule | `supabase/migrations/20260804110000_consents.sql:294-335` |
| Cron'lu migration GERİ ALMA yorumu | `20260816110000_g24_uyari_tarama.sql:70-74` |
| İstanbul-günü değişkeni | `20260816110000_g24_uyari_tarama.sql:99`; `20260804110000:302` |
| Sürümsüz ayar tablosu + dar grant + rollback yorumu | `20260816100000_g24_uyari_sema.sql:53-62, 99-119` |
| mfa_aal2_kapisi RESTRICTIVE bloğu | `20260819100000_g26_riza_sema.sql:112-129` |
| Grant dörtlüsü (revoke×3 + dar grant) | `20260818130000_g26_maskeleme_log.sql:104-107` |
| DEFINER RPC kapı sırası + minimal audit diff | `20260818130000_g26_maskeleme_log.sql:45-97` |
| jsonb tek-parametre RPC konvansiyonu | `20260819100000_g26_riza_sema.sql:157+` (gerekçe `:160-166`) |
| ÜÇ KAPI istisnası (KVKK işi abonelikle kapanmaz) | `20260804110000_consents.sql:7-12`; `20260819140000:92` |
| Fail-open çalışma listesi RPC (otomatik kapatma YOK) | `20260819140000_g26_riza_ui_rpc.sql:69-137` |
| `for update` TOCTOU kilidi (resolve tabanı) | `20260808130000_merkez_rpc_uyelik.sql:1189-1209` |
| Soft-delete RPC güncel tabanı | `20260812140000_g20_lokasyon_yetki.sql:1258-1285` |
| pgTAP izolasyon negatifi + grant 42501 çifti | `70_g26_riza_sema.sql:172-219`; `68_g26_erisim_grant.sql:187-249` |
| pgTAP `cron.job` assert'i (schedule string dahil) | `63_uyari_tarama.sql:281-289` |
| Ayar ekranı kartı + tablo + ConfirmDialog + toast | `apps/web/src/routes/settings/privacy.tsx:408-445, 474-503, 576-597, 179-205` |
| messages.ts + mapXError + formatIstanbul | `apps/web/src/features/privacy/messages.ts:7-182, 224-231, 236-249` |
| Ayar arama dizini girdisi (YEREL kopya kuralı) | `apps/web/src/features/settings/ayar-dizini.ts:9-15, 219-246` |
| Ekran testi (kısmi API mock tuzağı notuyla) | `apps/web/tests/routes/settings-privacy.test.tsx:30-48` |
| Kapanış raporu iskeleti | `docs/audit/26-riza.md` §1-§7 + §Doğrulama + Self-review |

**Var OLMAYAN şeyler (anti-pattern listesi):** EF'i cron'dan tetiklemek (`pg_net` yok, köprü mimari hükümle yasak — `20260816110000:63-68`); `NOT IN`/`not exists` yerine geçen fail-open süzgeç yazmak (Aşama 7 NULL tuzağı); serbest-metin `audit_log.action` yazmak (katalog kapalı); `storage.objects`'ten SQL ile satır silip dosyayı sildim sanmak (fiziksel dosya kalır); eski RPC tanımından kopyalamak (güncel taban madde 1'de); eager dosyalara (`guards.tsx`, `settings-shell.tsx`, `ayar-dizini.ts` değer importu) feature `api.ts`/`messages.ts` bağlamak (0.16 KB marj); `DataTable` kullanmak (üründe kullanılmıyor — elle `<table>`); i18n anahtar dosyası aramak (yok — feature `messages.ts` kalıbı); seed'e/migration'a mevcut-veri anonimleştirmesi koymak (YAPMA-3); `retention_months`'a varsayılan süre değeri yazmak (YAPMA-2 — süreyi hukukçu sonrası kullanıcı girer).

---

## Görevler (SDD döngüsü — her görev ayrı commit, Opus kartlarıyla)

### Görev 1 · Saklama şeması: `retention_policies` + `purge_queue`

**Ne:**
- `supabase/migrations/20260820100000_g26_saklama_sema.sql`:
  - `retention_policies(organization_id fk cascade, data_category text check (in ('ayrilan_cocuk')), retention_months int null check (1..120), updated_by, updated_at, pk (organization_id, data_category))`. `retention_months null = imha KAPALI` (D3); satır yoksa da KAPALI. Kategori listesi kapalı CHECK — genişleme ileride yeni migration'la (kart maddesi "her veri kategorisi için alan"ı ekrandaki kategori envanteri tablosu tamamlar, G4).
  - `purge_queue(id bigserial pk, organization_id, bucket text, object_path text, enqueued_at, processed_at null)` — imha anında toplanan storage yolları (D4: bu bölümde işlenmez, kuyruklanır).
  - İki tabloda RLS AÇIK: `retention_policies` select yalnız `role_can(...,'org.privacy')`; `purge_queue`'da authenticated policy YOK (yalnız service_role; ekrana sayı `get_retention_summary` ile gider). `mfa_aal2_kapisi` her ikisine (madde 11). Grant dörtlüsü + TRUNCATE davranışı notu. Baş yorum: kaynak → iş listesi → GERİ ALMA (ters sırada) → NE YAPMADIĞI.
  - `packages/shared/src/audit-actions.ts`'e `'retention.policy_updated'` anahtarı (önce katalog, sonra kod).
- `supabase/tests/database/72_g26_saklama.sql` AÇILIR (Files 71→72 yetkisi bu kartta): tablo varlığı + RLS açık + izolasyon negatifi (iki org fikstürü, `aaaaaa72-` önekleri) + grant 42501 negatifi + aal2 kapısı assert'leri.

**Test (aynı görevde):** yukarıdaki pgTAP bölümü; `apps/web/tests/shared/audit-actions.test.ts` yeşil (katalog senkronu).

**Doğrulama:** yerel `db reset` + `npx supabase test db` (Hyper-V port çözümü: scratchpad kopyası 55xxx) + `npm run test -- audit-actions`.

**Yapma:** seed'e satır ekleme; `retention_months`'a default değer; kategori listesine 'ayrilan_cocuk' dışında değer; `deleted_at` kolonu ekleme (bu tablolar politika/kuyruk, domain verisi değil).

### Görev 2 · İmha mekanizması: `purge_departed_children()` + cron

**Ne:**
- Opus keşif-teyidi ÖNCE: (a) `consents`'in child/subject FK davranışı — cascade ise bu migration'da `on delete set null`'a çevrilir + R7 gerekçesi yazılır; (b) çocuğa bağlı storage yolu taşıyan kolonların tam envanteri (`children.photo_url`, `media_items`, `child_documents`, `daily_reports` foto alanları — bucket adlarıyla); (c) `children`'a FK'li olup cascade OLMAYAN tabloların listesi (restrict varsa imha sırası).
- `supabase/migrations/20260820110000_g26_saklama_imha.sql`:
  - `purge_departed_children() returns integer` — DEFINER + `set search_path = public`. Akış (org bazlı, küme-bazlı): `retention_policies`'te `ayrilan_cocuk` süresi DOLU olan org'lar için; hedef = `children.deleted_at is not null AND deleted_at + (retention_months ay) < İstanbul-şimdi` (D2 — `status='left'` ama silinmemiş çocuk HEDEF DEĞİL). Sıra: storage yollarını `purge_queue`'ya INSERT → `delete from children where id in (...)` (cascade ilişkili DB satırlarını götürür; `consents` KORUNUR) → org başına TEK `audit_log` satırı: `action='data.deleted'`, `actor_id=null`, `entity_type='children'`, `diff` YALNIZ sayılar (`{"silinen_cocuk": N, "kuyruklanan_dosya": M}`) — PII/ad/id listesi diff'e YAZILMAZ.
  - İdempotans: silinen satır bir daha seçilemez (delete doğası); fonksiyon boş kümede 0 döner.
  - ACL: üçlü revoke + yalnız `service_role`. Cron: idempotent blok + `cron.schedule('purge-departed-children','0 2 * * *', ...)`. GERİ ALMA: unschedule + drop function (+ FK geri alma notu).

**Test (aynı görevde):** `72_g26_saklama.sql`'e eklenir — (1) politika satırı YOK → 0 silinir; (2) süre dolu ama `deleted_at+süre` gelmemiş → 0; (3) süre dolmuş fikstür → çocuk + cascade satır(lar)ı silinir, `consents` satırı DURUR (R7 sigortası), `purge_queue`'da beklenen yollar, `audit_log`'da `data.deleted` (diff'te ad/PII olmadığı assert'i); (4) `status='left'` + `deleted_at null` çocuk DURUR; (5) ikinci koşu 0 döner (idempotans); (6) `cron.job` assert'i (jobname + schedule string).

**Doğrulama:** `db reset` + pgTAP 72 tam koşu.

**Yapma:** seed/mevcut veriye dokunan backfill; `retention_months` için kod içinde varsayılan; storage API çağrısı taklidi (SQL'den dosya silinmez — kuyruk yeter); `NOT IN` süzgeci; org döngüsünde satır-satır DELETE (küme-bazlı kalıp — `scan_attendance_alerts` emsali).

### Görev 3 · Talep bağı + politika/özet RPC'leri

**Ne:** `supabase/migrations/20260820120000_g26_saklama_rpc.sql`:
- `resolve_kvkk_request` YENİ sürüm (taban `20260808130000:1176-1220`, kapılar AYNEN + `for update` korunur): `request_type='silme'` ve yeni statü `'islendi'` ise ilgili çocuğun `deleted_at`'i DOLU olmalı; değilse `raise exception 'cocuk_silinmemis'` (D6 — otomatik silme YAPILMAZ, yalnız doğrulama kapısı; G08 #1'in "işlendi ama silinmedi" yarısını kapatır). `'reddedildi'` ve `'duzeltme'` yolları değişmez. GERİ ALMA: önceki tanım satır atfıyla.
- `save_retention_policy(p jsonb)` — DEFINER; kapılar: null/biçim → `gecersiz_girdi`, `role_can(...,'org.privacy')` → `yetkisiz`; ÜÇ KAPI YOK (KVKK istisnası); upsert `retention_policies`; `retention_months null` = imhayı KAPAT; audit `retention.policy_updated` (diff: eski→yeni ay değeri — PII yok).
- `get_retention_summary(p_organization_id uuid)` — DEFINER, `org.privacy` kapısı, fail-open ÇALIŞMA LİSTESİ (otomatik iş YAPMAZ): politika satırı + `imha_bekleyen` (süresi dolmuş) + `yaklasan` (süresi dolmamış soft-deleted) + `ayrilmis_silinmemis` (`status='left'`, `deleted_at null` — bilgi) + `kuyruk_bekleyen` (purge_queue `processed_at null`) sayıları + son `data.deleted` zamanı. Fail-closed `exists` kalıbı.
- Grant'lar: iki RPC `authenticated`'a (kapı içeride), üçlü revoke önce.

**Test (aynı görevde):** `72_g26_saklama.sql`'e — resolve kapısı: silinmemiş çocukla `silme→islendi` → `cocuk_silinmemis` (throws_ok) / silinmiş çocukla geçer (lives_ok) / `duzeltme→islendi` değişmedi; `save_retention_policy` rol negatifi + null=kapatma + audit satırı; `get_retention_summary` sayıları (Görev 2 fikstürüyle); K4 pozitif eşleri.

**Doğrulama:** `db reset` + pgTAP 72; `npm run test -- audit-actions`.

**Yapma:** `resolve_kvkk_request` içine otomatik `soft_delete_child`/imha çağrısı koymak (insan kararı kalır); eski tanımdan kopyalamak; `get_retention_summary`'den ad/soyad döndürmek (veri minimizasyonu — `get_stale_consents` emsali).

### Görev 4 · UI: /settings/privacy'ye "Saklama ve İmha" kartı

**Ne:** (D5 — yeni sekme YOK, mevcut lazy privacy chunk'ı)
- `apps/web/src/routes/settings/privacy.tsx`'e kart `id="ayar-saklama"` ("Veri dışa aktarma ve silme" bilgi kartının yanına): (a) ayrılan-çocuk süresi alanı (ay, 1-120, boş = "İmha KAPALI — süre hukukçu onayıyla girilecek" rozeti); kaydetme `ConfirmDialog tone="danger"` — süre GİRMEK imhayı AÇAR, metin bunu açıkça söyler; (b) `get_retention_summary` özet satırları (imha bekleyen / yaklaşan / ayrılmış-silinmemiş / kuyruk); (c) **kategori envanteri** statik tablosu (kart maddesi 1'in tamamlayıcısı): ayrılan çocuk = bu alan · kura başvurusu = dönem sonu + 6 ay (kodda sabit, `20260804110000:294`) · idempotency 24 sa · rate-limit 48 sa · audit_log = süresiz (Bölüm 7 konusu) · yedekler = 🔒 kullanıcı adımı.
- `features/privacy/api.ts`'e `fetchRetentionSummary`/`saveRetentionPolicy` + query key; `features/privacy/messages.ts`'e `saklama` bloğu + hata eşleyici satırları (`cocuk_silinmemis` dahil — talep işleme ekranı da bu sözlükten okur).
- `features/settings/ayar-dizini.ts`'e 1-2 arama kaydı (`cipa: 'ayar-saklama'`, metin YEREL kopya — `:9-15` kuralı).

**Test (aynı görevde):** `tests/routes/settings-privacy.test.tsx` güncellenir — kısmi mock tuzağı notu gereği YENİ sorgular mock'a eklenir (`:41-44` dersi); kart görünür + süre kaydet ConfirmDialog akışı + KAPALI rozeti + yetkisiz durumda kartın hiç sorgu atmadığı.

**Doğrulama:** `npm run test` (ekran + design-guard + kontrast); `npm run build` + `npm run check:bundle` — giriş chunk'ı DEĞİŞMEMELİ (259.34 tabanı; artış = eager sızıntı, bloklayıcı).

**Yapma:** yeni route/sekme; eager dosyaya import; ham `<button>/<input>` (yalnız `components/ui/`); ham hex/`dark:`; hardcoded metin (messages.ts dışı); `PRIVACY_METIN`'e hukuki cümle yazmak (süre önerisi, mevzuat atfı vb. — yalnız işlevsel arayüz metni).

### Görev 5 · Doğrulama raporu + kapanış

**Ne:** `docs/audit/26-saklama.md` (şablon: `26-riza.md` iskeleti):
- Kart 5. maddesi şart × kanıt tablosu; kabul kriteri kanıtı (bulgu #1 Kritik kapanışı → "Kritik ve Yüksek kalmadı" kriterinin SON parçası — rapor bunu açıkça ilan eder); kapanan G08 bulguları (#1; #11 kapsam-dışı beyanla); karar kayıtları (D1-D7 + **Bölüm 4 K1 kapanışı: rozet terminolojisi kullanıcı kararıyla OLDUĞU GİBİ bırakıldı — iki ekran dili kasıtlı**); teknik-mimari `### 7.2k G26 Bölüm 5 — Saklama ve imha` eki (satır 2010 öncesine; §16 ayrılan-çocuk cümlesine "UYGULANDI" notu); 🔒 kullanıcı adımları (süre değerlerinin hukukçu onayıyla girilmesi + canlı duman: süre gir → özet sayılar → [PROD'DA İMHA KOŞULMAZ, yalnız yerel kanıt] + aydınlatma metni §6 güncellemesi hukukçuda); devir maddeleri (purge_queue işleme EF'i, audit_log retention → Bölüm 7, lottery_snapshots → v1.1, §7.2c katalog senkron borcu sürüyor).

**Doğrulama (kapanış kontrol listesi):**
- [ ] `db reset` + pgTAP tam koşu (72 dosya) yeşil — sayılar rapora GERÇEK çıktıyla
- [ ] `npm run test` tam koşu yeşil (dosya/test sayıları rapora)
- [ ] `npm run build` + `npm run check:bundle` — giriş chunk'ı ≤ 259.34 KB tabanı, marj rapora
- [ ] `grep`: `data.deleted` artık migration'da kullanılıyor; `retention.policy_updated` katalog+kod senkron
- [ ] Rapor kullanıcıya sunuldu → ONAY BEKLE, Bölüm 6'ya (veri sahibi hakları) GEÇME

---

## Kararlar (2026-08-17 kullanıcı onayı: PLAN ONAYLANDI — D1-D7 önerildiği gibi)

| # | Konu | Öneri |
|---|---|---|
| D1 | İmha modu: gerçek DELETE mi alan-alan anonimleştirme mi? | **GERÇEK DELETE (cascade)** — FK'ler bu senaryoya bilinçli kurulmuş (§7.2f Ö12); anonimleştirme ~20 tabloda alan-alan temizlik ister, hataya açık, storage sorununu da çözmez. `consents` korunur (R7). Hayır dersen: Görev 2 anonimleştirme UPDATE'lerine döner, kapsam ve test yüzeyi büyür |
| D2 | İmha kapsamı v1: yalnız `deleted_at` dolu (soft-deleted) çocuk zinciri | **EVET** — `status='left'` ama silinmemiş çocuk okulun bilinçli tuttuğu görünür kayıttır; imha edilmez, özette "ayrılmış-silinmemiş" bilgi sayısı olarak görünür. Hayır dersen: 'left' de hedefe girer — okulun arşiv kaydı otomatik yok olur, riskli |
| D3 | Fail-safe varsayılan: süre girilmedikçe imha KAPALI (cron kayıtlı ama no-op) | **EVET** — kartın YAPMA-3 maddesiyle ("mevcut veriyi silme") tek tutarlı duruş; süreyi hukukçu onayı sonrası kullanıcı girer (🔒). Prod'da hiçbir mevcut satır etkilenmez |
| D4 | Storage imhası: bu bölümde yalnız `purge_queue` kuyruğu; dosya silen EF ayrı görev | **KUYRUK + DEVİR** — SQL dosya silemez (Faz 0 madde 7); EF eklemek kapsamı +1 görev büyütür ve geri-alınamaz dosya silme yolu açar. Hayır dersen: `manage-retention` EF'i (service_role storage.remove + admin butonu) Görev 4.5 olarak eklenir |
| D5 | UI yerleşimi: `/settings/privacy` içine kart (org.privacy, owner-only) | **EVET** — saklama/imha KVKK yüzeyidir, izin + abonelik muafiyeti + lazy chunk hazır; yeni sekme 4-6 dosya dokunuşu ve `org.settings`'e izin genişletmesi demek. Hayır dersen: yeni `/settings/retention` sekmesi açılır |
| D6 | `resolve_kvkk_request` silme-doğrulama kapısı (`cocuk_silinmemis`) | **EVET** — G08 #1'in talep-bağı yarısı; otomatik silme DEĞİL, yalnız "silinmeden 'işlendi' denemez" kapısı. Hayır dersen: #1 yarım kalır, "Kritik kalmadı" kabul kriteri kapanmaz |
| D7 | Kapsam-dışı beyanları: `audit_log` retention → Bölüm 7 · `lottery_snapshots.payload` → v1.1 AÇIK KONU (hash-kanıt zinciri) · mevcut kura cron'una dokunulmaz | **EVET — karar kaydı olarak rapora** |

## Yürütme düzeni

Onay sonrası aynı dalda (`feat/g26-kvkk-duzeltmeleri`) devam: Opus keşif-teyidi (Görev 2 ön maddeleri: consents FK + storage kolon envanteri + cascade-dışı FK listesi + `kvkk_requests.child_id` varlığı) → görev kartları G1→G2→G3→G4→G5 sırayla, her görev ayrı commit (Türkçe, izinli tipler: feat/fix/docs/test/refactor/chore) → Sonnet kodlar, Opus inceler → kapanış raporu + kullanıcı onayı. Push/PR YOK (toplu push politikası); prod'a migration UYGULANMAZ (yalnız yerel `db reset` + pgTAP); bundle ölçümü her UI dokunuşundan sonra tekrarlanır.
