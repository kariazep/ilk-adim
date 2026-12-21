# G21 — Şoför Yönetimi denetim raporu

Tarih: 2026-08-13 · Dal: `feat/g21-sofor-yonetimi` (G20 kapanışı `97125c7` üzerine) ·
Plan: `docs/plans/21-sofor-yonetimi.md` · Görev kartı: Faz 6 (bu kart, Opus)

## 1. Özet

G21, servis şoförlerini `staff_members`in dar (yalnız ad/telefon) `role='servis'`
köprüsünden kendi zengin kaydına (TC kimlik no, ehliyet/SRC/psikoteknik geçerlilik
tarihleri, sağlık raporu/adli sicil tarihleri, sözleşme, belge/fotoğraf yükleme, rota
atama geçmişi) taşıdı. Yeni `drivers` (Katman A) + `driver_route_assignments`/
`driver_documents` (Katman B) tabloları, yedi yeni SECURITY DEFINER RPC'si,
`save_service_route`/`get_child_route_info`nun geri-uyumlu yeniden tanımı, yeni
`manage-driver-documents` Edge Function'ı, `/transport`ın iki sekmeye (Güzergahlar/
Şoförler) bölünmesi ve Güzergah Ekle formunun şoför kaynağının `staff_members`den
`drivers`e taşınması olmak üzere **altı fazda** (Faz 1-6) tamamlandı.

Faz 1-5 toplam **13 yerel commit** (`b298ae2`→`daedd2a`, bkz. §3), **5 migration**
dosyası (hepsi geri-alma yorumlu, 1895 satır), **3 yeni pgTAP dosyası** (54-56,
1534 satır, 191 yeni test), **2 yeni EF** yolu (`manage-driver-documents`), toplam
**30 dosya, 8597 ekleme/132 çıkarma** (`97125c7..daedd2a` diffstat). Faz 6 (bu kart)
showcase bölümü + doküman güncellemeleri ekledi, ürün kodu/migration/EF/teste
DOKUNMADI. Tüm doğrulama turu (§4-§5) bu raporun yazıldığı anda **yeşil**; bulgular
ve devir kalemleri §7-§8'de.

## 2. Karar kaydı

`teknik-mimari.md` §19'a bu kartla eklenen altı karar (2026-08-13 tarihli, Faz 6
Adım 5):

- **(a)** Şoför fotoğrafı `manage-driver-documents` EF'inde ayrı bir ACTION değil,
  ayrı bir SCOPE (`driver-photo` vs `driver-document`) — dört fiil (request-upload/
  finalize/sign-view/delete) fotoğraf için de aynı, yalnız hedef değişir.
- **(b)** `national_id` için anahtar-yokluğu semantiği — `save_driver`nin diğer 19
  alanı PUT (tam-değiştirme) kalırken TC kimlik no `p_data ? 'nationalId'` ile
  korunur (Faz 5-B EK, Opus TC KORUMA KARARI); emsal `save_service_route`nin
  `driverId` alanı için kurduğu `v_has_driver_key` kalıbı.
- **(c)** `assign_route_driver` şoför `status='active'` DEĞİLSE reddeder; süresi
  dolmuş belge ENGEL DEĞİL, yalnız istemci-taraflı amber uyarı.
- **(d)** Şoför fotoğrafı SİLİNMESİ de finalize KADAR audit'lenir (kişisel veri
  işleme olayı, `manage-media`nın finalize+delete audit kalıbıyla aynı).
- **(e)** `save_service_route` audit diff'ine `driver_id` anahtarı YALNIZ
  `p_data`da `driverId` VARSA girer (`v_has_driver_key` koşullu) — `39_service_
  routes.sql`'in tam-eşitlik assert'i bu sayede dokunulmadan yeşil kaldı.
- **(f)** Güzergah Ekle formunun şoför kaynağı `staff_members`den (role='servis')
  `drivers`e (status='active') TAŞINDI — davranış değişikliği, `tests/routes/
  transport.test.tsx`in ilgili testi YENİ davranışa yeniden yazıldı (silinmedi).

Ek kararlar (Faz 1-5, önceki oturumlarda alınmış, burada özetlendi):

- **Şoför kaynağı `drivers` tablosu** — `staff_members`in `role='servis'` köprüsü
  SÖKÜLMEDİ (`driver_staff_id`, geri uyum), ama YENİ ekranlar/formlar `drivers`i
  tüketir.
- **Görünürlük yalnız yönetici, tek dal RLS** — `drivers`/`driver_route_
  assignments`/`driver_documents`ın SELECT policy'lerinde teacher/guardian dalı
  YOK (ürün kararı: şoför kaydı İK/kişisel-veri niteliği ağır bir kayıt).
- **Hard-delete YOK** — şoför yalnız `status='inactive'` ile pasife alınır; atama
  geçmişi `unassigned_at` ile kapatılır, silinmez.
- **Kolon-seviyesi grant** — `drivers.national_id` `authenticated`e (owner dahil)
  fiziksel olarak KAPALI, yalnız `get_drivers` DEFINER RPC'si maskeleyerek döner.
- **Süresi dolmuş belge atamayı ENGELLEMEZ** — kapasite kontrolünün RPC'de hiç
  olmaması emsaliyle aynı ilke, yalnız istemci-taraflı bilgi notu.
- **Belge özeti (Faz 1-6'da) yalnız ÜÇ alanı (ehliyet/SRC/psikoteknik)
  kapsıyordu** — sağlık raporu/adli sicil tarihleri şemada VAR ama başlangıçta
  `soforBelgeOzeti`/rozet hesabına DAHİL DEĞİLDİ (mevzuat doğrulaması ayrı
  iş olarak ertelenmişti, §8 devir maddesi). **G21 Devir kapanışı C bu
  maddeyi KAPATTI** — rozet artık BEŞ alanı kapsıyor, bkz. §2.1 aşağıda.
- **`saveServiceRoute`nin opsiyonel 4. parametresi** — `driverId` parametresi
  verilmezse (guzergah-listesi.tsx'in toggle-active çağrısı gibi) `p_data`dan
  TAMAMEN OMIT edilir, mevcut köprü korunur (geri uyum, tests/routes/transport.
  test.tsx'in 3-argümanlı sıkı assert'leri regresyonsuz kaldı).

### 2.1 G21 Devir kapanışı C — Mevzuat kapsamı: sağlık/adli sicil rozeti + yaş uyarısı (2026-08-13)

**Mevzuat dayanağı:** Okul Servis Araçları Yönetmeliği + 2026 değişikliği.
Kaynaklar: lexpera.com.tr yönetmelik metni · meb.gov.tr duyuruları ·
mevzuat.meb.gov.tr/dosyalar/1959.pdf.

- Sağlık raporu: şoför HER YIL aile hekiminden rapor alır → veriliş + 1 yıl
  geçerlilik MEVZUAT DAYANAKLIDIR.
- Psikoteknik: 5 yılda bir — zaten son-geçerlilik tarihi olarak tutuluyor,
  değişiklik YOK.
- Adli sicil: yönetmelik "güncel onaylı" der, periyot VERMEZ → veriliş + 1
  yıl bir POLİTİKA VARSAYIMIDIR, mevzuat zorunluluğu değil.
- Yaş: 26 yaşından gün almış + 66'yı doldurmamış; 2026 düzenlemesi mevcut
  sürücülere güncel sağlık + psikoteknik raporuyla 69'a kadar esneme tanır →
  yaş bir ENGEL değil, UYARIDIR.
- Belge listesi (6 slug) yönetmelikle uyumlu — slug değişikliği YOK.

Şema/RPC/EF değişikliği YOKTUR — tarih alanları Faz 1'den beri mevcuttu; bu
kart yalnız saf fonksiyon (`features/drivers/api.ts`) + UI + metin + doküman
katmanında üç karar uyguladı:

- **Sağlık raporu rozete GİRER — mevzuat dayanaklı.** `soforBelgeOzeti`
  artık `healthReportDate`i (`biryilSonrasi()`den geçirilmiş türetilmiş
  geçerlilikle) BEŞİNCİ alan olarak değerlendirir; ham veriliş tarihi ASLA
  doğrudan `belgeDurumu`ya verilmez (her geçmiş rapor "dolmuş" görünürdü).
- **Adli sicil rozete GİRER — POLİTİKA VARSAYIMIDIR, mevzuat zorunluluğu
  DEĞİL.** `criminalRecordDate` AYNI `biryilSonrasi()` türetimiyle rozete
  girer, ama hem kodda (`api.ts` yorumu) hem UI'da (sofor-detay-dialog.tsx'in
  "okul politikası" ipucu metni) bu ayrım AÇIKÇA belirtilir — yönetmelik bu
  alan için periyot VERMEZ, yalnız "güncel onaylı" der.
- **Yaş uyarısı ENGELLEMEZ — 69 esnekliği + karar okulda.** YENİ `yasUyarisi`
  saf fonksiyonu 26 yaş altı/66+ için amber bir bilgi bandı üretir
  (sofor-listesi.tsx satır işareti + sofor-detay-dialog.tsx/atama-dialog.tsx
  bandı); atamayı engelleyen TEK kapı `status='active'` şartıdır (§19
  2026-08-13 G21 (c), RPC'nin KENDİ guard'ı) — yaş hiçbir akışta ikinci bir
  engel OLUŞTURMAZ, 2026 düzenlemesinin 69 yaşına kadar esneme tanıdığı ve
  kararın okul yönetiminde olduğu metinle açıkça söylenir.

## 3. Faz faz teslimat + commit listesi

| Faz | Commit(ler) | Özet |
|---|---|---|
| Faz 1 | `b298ae2` + `afd4787` | `drivers`/`driver_route_assignments`/`driver_documents` şeması + mevcut servis personeli backfill'i + pgTAP izolasyon testleri |
| Faz 2-A | `022f6e5` + `6a73496` | `get_drivers`/`reveal_driver_national_id`/`save_driver`/`set_driver_status`/`set_driver_document` RPC'leri + audit kataloğu + pgTAP |
| Faz 2-B | `d46d260` + `ad0a04a` | `assign_route_driver`/`unassign_route_driver` + `save_service_route`/`get_child_route_info`nun geri-uyumlu yeniden tanımı + pgTAP |
| Faz 3 | `4d7aead` | `manage-driver-documents` EF'i — belge/fotoğraf imzalı yükleme (request-upload/finalize/sign-view/delete) |
| Faz 4 | `f7b1e20` + `1703bb9` | `features/drivers/api.ts` istemci katmanı + `messages.ts` + birim testleri |
| Faz 5 | `355d87e` + `515e884` + `9fe93b7` + `daedd2a` | Servis sekmeleri + Şoförler listesi/formu (5-A) · TC kimlik no kaybı düzeltmesi · Şoför detayı/rota ataması/güzergâh entegrasyonu + ekran testleri (5-B + EK + düzeltme turu) |
| Faz 6 | (bu kart, henüz commit'lenmedi) | Showcase bölümü + `teknik-mimari.md` (5 nokta) + bu denetim raporu |

`git diff --shortstat 97125c7 daedd2a` (Faz 1-5 toplamı): **30 dosya değişti,
8597 ekleme, 132 çıkarma.** Migration'lar: 5 dosya, 1895 satır. pgTAP: 3 yeni
dosya (54-56), 1534 satır.

## 4. Test kanıtları

### 4.1 pgTAP (veritabanı)

```
npx supabase db reset
...
Seeding data from supabase/seed.sql...
Finished supabase db reset on branch feat/g21-sofor-yonetimi.
{"target":"local","version":"","message":"Reset local database."}
```

```
npx supabase test db
...
/Proje/Kayıt/supabase/tests/database/54_drivers.sql .......................... ok
/Proje/Kayıt/supabase/tests/database/55_driver_rpc.sql ....................... ok
/Proje/Kayıt/supabase/tests/database/56_driver_rota.sql ...................... ok
...
All tests successful.
Files=56, Tests=1868,  3 wallclock secs
Result: PASS
```

Dosya bazında `plan()`:

| Dosya | plan() |
|---|---|
| `54_drivers.sql` | 62 |
| `55_driver_rpc.sql` | 66 |
| `56_driver_rota.sql` | 63 |
| **G21 toplamı** | **191** |

`39_service_routes.sql` — **58 assert, hiç değişmeden yeşil** (`plan(58)`,
dosyaya G21 boyunca hiç dokunulmadı) — `save_service_route`nin `driverId`
koşullu-anahtar geri uyumunun ANA kanıtı (§2 karar (e)). G20 kapanışının
1677/53 tabanına göre net **+191 test, +3 dosya** (1677+191=1868, 53+3=56 —
canlı koşuyla birebir).

### 4.2 vitest (frontend)

```
npm run test
 Test Files  162 passed (162)
      Tests  2593 passed (2593)
   Duration  43.31s
```

G20 kapanışının 2529/158 tabanına göre net **+64 test, +4 dosya** — Faz 6'nın
showcase eklentisi bu koşuya DAHİLDİR (showcase kendi testini üretmez, ama
build/lint/design-guard'a tabidir). `design-guard`/`tokens`/`kontrast` ayrıca
izole doğrulandı:

```
npm run test -- design-guard tokens kontrast
 Test Files  3 passed (3)
      Tests  127 passed (127)
```

### 4.3 lint + build

```
npm run lint
> eslint .
(sıfır çıktı — temiz)
```

```
npm run build
> tsc --noEmit && vite build
✓ built in 510ms
(büyük-chunk UYARISI var, hata YOK — exceljs.min 929.90 kB, G19'dan beri bilinen borç)
```

## 5. Anti-pattern kanıtları

### 5.1 TC disiplini (`national_id`)

`Select-String -Path supabase\migrations\2026081*.sql,supabase\functions\manage-driver-documents\index.ts,apps\web\src\features\drivers\*.ts,apps\web\src\features\drivers\components\*.tsx -Pattern "national_id" -CaseSensitive`

Ham çıktı (özetlendi, tam liste komut geçmişinde):

```
supabase\migrations\20260813100000_g21_sofor_sema.sql:62:  national_id text,
supabase\migrations\20260813100000_g21_sofor_sema.sql:85:  constraint drivers_national_id_check check (national_id is null or national_id ~ '^[0-9]{11}$'),
supabase\migrations\20260813100000_g21_sofor_sema.sql:222:--    AYNEN). `national_id` bilerek listede YOK: Postgres kolon-seviyesi
supabase\migrations\20260813110000_g21_sofor_backfill.sql:52:-- unique_idx` bunu veritabanı düzeyinde de garantiler). `national_id`
supabase\migrations\20260813120000_g21_sofor_rpc.sql:2/29/31/40/46/47: (yorum satırları, RPC adı referansları)
supabase\migrations\20260813120000_g21_sofor_rpc.sql:56:  national_id_masked text, birth_date date, phone text, address text,
supabase\migrations\20260813120000_g21_sofor_rpc.sql:84-85: case when d.national_id is null then null else substr(d.national_id, 1, 3) || '*****' || right(d.national_id, 2) end,
supabase\migrations\20260813120000_g21_sofor_rpc.sql:110/119: reveal_driver_national_id fonksiyon tanımı
supabase\migrations\20260813120000_g21_sofor_rpc.sql:127/143/146/149: v_national_id değişkeni, audit action literali 'driver.national_id_viewed', select/return gövdesi
supabase\migrations\20260813120000_g21_sofor_rpc.sql:176/228/383/388/414: v_national_id_text girdi doğrulaması + insert/update sütun ataması
supabase\migrations\20260813120000_g21_sofor_rpc.sql:572-575: revoke/grant execute on function reveal_driver_national_id (fonksiyon adı, kolon DEĞİL)
supabase\migrations\20260813140000_g21_sofor_tc_koruma.sql: (EK migration, v_has_national_id koşullu-anahtar gövdesi + yorumlar)
supabase\functions\manage-driver-documents\index.ts:257: // `select('*')` `national_id`'ye dokunup 42501 alırdı. (yorum)
apps\web\src\features\drivers\api.ts:7/32/33/70/98/221/224/229/282/285: (yorumlar + `national_id_masked` alan haritalama + `reveal_driver_national_id` RPC adı stringi)
apps\web\src\features\drivers\components\sofor-detay-dialog.tsx:41/43: (yorumlar — audit action adı + RPC adı referansı)
```

**Değerlendirme:** tüm eşleşmeler kolon tanımı (`national_id text`), CHECK kısıtı,
maske ifadesi (`substr`/`right`), `reveal_driver_national_id` fonksiyon gövdesi
(kendisi zaten denetimli açığa-çıkarma kapısı), audit aksiyon literali
(`driver.national_id_viewed`), grant/revoke satırları (FONKSİYON adı üzerinde,
KOLON değil) ve yorumlardır. **Hiçbir eşleşme** bir grant listesinde çıplak
`national_id` kolonunu açmıyor, audit diff'inde ham değer taşımıyor, veya
istemci tarafında ham okuma yapmıyor — `api.ts`/`sofor-detay-dialog.tsx`
yalnız `national_id_masked`e dokunuyor ve reveal RPC'sini AD olarak çağırıyor.

### 5.2 `console.*` yeni kodda yok

```
Select-String -Path apps\web\src\features\drivers\*.ts,apps\web\src\features\drivers\components\*.tsx,supabase\functions\manage-driver-documents\index.ts -Pattern "console\." -CaseSensitive
```

Çıktı: **(boş — sıfır eşleşme).**

### 5.3 `anon` grant/revoke

```
Select-String -Path supabase\migrations\2026081[34]*.sql -Pattern "to anon" -CaseSensitive
```
Çıktı: **(boş — sıfır eşleşme.)**

```
Select-String -Path supabase\migrations\2026081[34]*.sql -Pattern "from anon" -CaseSensitive
```
Çıktı (13 eşleşme, hepsi `revoke ... from anon`):
```
20260813100000_g21_sofor_sema.sql:234: revoke all on table public.drivers from anon;
20260813100000_g21_sofor_sema.sql:252: revoke all on table public.driver_route_assignments from anon;
20260813100000_g21_sofor_sema.sql:256: revoke all on table public.driver_documents from anon;
20260813120000_g21_sofor_rpc.sql:568: revoke execute on function public.get_drivers(uuid, uuid) from anon;
20260813120000_g21_sofor_rpc.sql:573: revoke execute on function public.reveal_driver_national_id(uuid, uuid) from anon;
20260813120000_g21_sofor_rpc.sql:578: revoke execute on function public.save_driver(uuid, uuid, jsonb) from anon;
20260813120000_g21_sofor_rpc.sql:583: revoke execute on function public.set_driver_status(uuid, uuid, text) from anon;
20260813120000_g21_sofor_rpc.sql:588: revoke execute on function public.set_driver_document(uuid, uuid, text, boolean) from anon;
20260813130000_g21_sofor_rota_entegrasyon.sql:526: revoke execute on function public.assign_route_driver(uuid, uuid, uuid, text) from anon;
20260813130000_g21_sofor_rota_entegrasyon.sql:531: revoke execute on function public.unassign_route_driver(uuid, uuid) from anon;
20260813130000_g21_sofor_rota_entegrasyon.sql:537: revoke execute on function public.save_service_route(uuid, uuid, jsonb) from anon;
20260813130000_g21_sofor_rota_entegrasyon.sql:538: revoke execute on function public.get_child_route_info(uuid, uuid) from anon;
20260813140000_g21_sofor_tc_koruma.sql:340: revoke execute on function public.save_driver(uuid, uuid, jsonb) from anon;
```

`to anon` **sıfır**, `from anon` **13 ≥ 6 beklenen** — G21'in beş migration'ının
HEPSİ `anon`a açık hiçbir grant BIRAKMIYOR, tersine özellikle `revoke` ediyor
(G09'un canlıdaki kritik bulgusunun G21'de TEKRARLANMADIĞININ kanıtı).

### 5.4 Tasarım kuralları (`dark:`/hex/`w-[px]`)

```
Select-String -Path apps\web\src\features\drivers\components\*.tsx,apps\web\src\routes\dev\showcase\sofor-section.tsx -Pattern "dark:|#[0-9a-fA-F]{6}|w-\[" -CaseSensitive
```

Çıktı: **(boş — sıfır eşleşme.)**

## 6. Kabul kriterleri kanıt turu

Kaynak: `docs/plans/21-sofor-yonetimi.md` §3 Faz 6 "Kabul kriterleri eşlemesi" (7 satır).

| # | Kart kriteri | Kanıt yeri |
|---|---|---|
| 1 | Şoför ekle/düzenle/pasife al | `save_driver`/`set_driver_status` (`20260813120000_g21_sofor_rpc.sql`) + `sofor-form-dialog.tsx`/`sofor-listesi.tsx` + pgTAP 55 (assert 16-41, 42-47) + `transport-soforler.test.tsx` "Şoför ekleme formu"/"Şoför durumu değiştirme" describe blokları |
| 2 | Araç-güzergâh ilişkisi | `assign_route_driver`/`unassign_route_driver` (`20260813130000_g21_sofor_rota_entegrasyon.sql`) + `save_service_route`nin koşullu `driverId`si + `atama-dialog.tsx` (açık atama listesi, `fetchDriverAssignments`) + pgTAP `56_driver_rota.sql` |
| 3 | Süresi dolan görsel işaret | `belgeDurumu`/`soforBelgeOzeti` (`features/drivers/api.ts`) + `sofor-listesi.tsx` Badge + `sofor-ozet-kartlari.tsx` Stat + `atama-dialog.tsx` amber banner + showcase `sofor-section.tsx` Blok 1/4 |
| 4 | TC listede maskeli, detayda yetkiye bağlı | `get_drivers`'ın `national_id_masked`i (kolon-seviyesi grant, `national_id` listede YOK) + `reveal_driver_national_id` RPC'si (`driver.national_id_viewed` audit'i) + `sofor-listesi.tsx` maskeli hücre + `sofor-detay-dialog.tsx` "TC'yi Göster/Gizle" |
| 5 | RLS + lokasyon koşulu | `drivers_admin_select`/`driver_route_assignments_admin_select`/`driver_documents_admin_select` policy'leri (bileşik FK, `20260813100000_g21_sofor_sema.sql`) + pgTAP `54_drivers.sql` negatif izolasyon testleri |
| 6 | Migration geri alınabilir | 5/5 migration dosyasının başlık yorumunda `GERİ ALMA` bloğu (ters sırada `drop`/önceki gövdeye `create or replace`) |
| 7 | `npm run build` hatasız | §4.3 — `✓ built in 510ms`, hata yok |

## 7. Kapsam dışı bulgular

**AÇIK:**

- **(a)** Atama geçmişinin TAM listesi için okuma yolu yok — `get_drivers` yalnız
  açık (`unassigned_at is null`) atamaları döner; şoför detayı kapanmış geçmiş
  atamaları GÖSTEREMEZ (Faz 6 devir maddesi — ayrı bir okuma yüzeyi ister).
- **(b)** `drivers.staff_id`de çapraz-org bileşik FK YOK — org sınırını yalnız
  `save_driver`nin girdi kapısı korur (`staff_members`ta `unique(organization_id,
  id)` olmadığı için migration'a bileşik FK eklenemedi, Faz 1 devir notu).
- **(c)** Güzergâh formu kendi `locationId`'sini hâlâ göndermiyor (G20 devir borcu,
  G21'in kapsamı DIŞI).
- **(d)** `transportKeys.counts` ve `staffKeys.list` sorguları kampüs taşımıyor
  (kampus-filtresi eksikliği, G20-G21 arası bir tutarlılık borcu).
- **(e)** EF'ler için CI'da tip kontrolü/test YOK — öneri: `deno check` adımı.
- **(f)** `sekme-cubugu.tsx` ile `servis-sekme-cubugu.tsx` kopya kalıbı
  BİRLEŞTİRİLMEDİ (bilinçli — cross-import yasağı, ama kod tekrarı borcu).

**KAPANDI (bu G21 kapsamında çözüldü, geçmişte açık madde olarak duruyordu):**

- Seed'de servis personelinin şoför kaydı eksikti — Faz 5-B'de `drivers` köprüsü
  eklendi (`supabase/seed.sql`).
- `distinct on` regresyon kilidi ayrı bir yerde değil, `55_driver_rpc.sql`ye
  ABSORBE edildi (Faz 1'den devreden test).
- Belge/atama okumalarının (Detay/Atama diyalogları) `api.ts` katmanına
  taşınması — Faz 5-B düzeltme turu KARAR 2.
- `unassign_route_driver`in "yalnız o şoförse `service_routes.driver_id`
  temizlenir" dalının testi — pgTAP 56'da kapsandı.

## 8. 🔒 Kullanıcı adımları

**Canlı duman senaryoları:**

1. Şoför ekle → düzenle → pasife al (Şoförler sekmesi, yalnız owner/admin).
2. Belge yükleme/görüntüleme + fotoğraf yükleme/görüntüleme (Şoför Detayı diyaloğu,
   altı belge türü).
3. "TC'yi Göster" tıkla, `audit_log`da `driver.national_id_viewed` satırının
   GERÇEKTEN oluştuğunu doğrula (Supabase Studio veya SQL ile).
4. Rota atama + kaldırma; güzergâh kartında şoför adının GÜNCEL göründüğünü
   doğrula (Şoförler sekmesi Ata butonu + Güzergahlar sekmesi).
5. Excel indirme — tarayıcıda `exceljs` UMD yolu İLK KEZ şoför listesinde koşuyor
   (Özet kartları "Excel İndir" butonu) — G19'daki "İLK: Excel UMD tarayıcı yolu"
   dumanının G21'deki tekrarı, ayrı bir tarayıcı doğrulaması gerektirir.
6. Açık + koyu tema turu (§9.5), `/dev/showcase#sofor` DAHİL.
7. Push/PR kararı — G21 dalı henüz push edilmedi (toplu-push politikası).

**Devir maddeleri (§7'nin AÇIK listesiyle örtüşür, buraya kullanıcı kararı
gerektirenler taşındı):**

- ~~MEVZUAT doğrulaması (zorunlu belge listesi + sağlık raporu/adli sicil
  geçerlilik süreleri → rozet kapsamına eklemek tek saf-fonksiyon değişikliği,
  §7(e)'nin ürün karşılığı).~~ **KAPANDI (2026-08-13, G21 Devir kapanışı C)**
  — bkz. §2.1: sağlık raporu/adli sicil `soforBelgeOzeti`ye eklendi + yaş
  uyarısı (`yasUyarisi`) eklendi, ikisi de ENGELLEYİCİ DEĞİL.
- Ana panel "süresi dolan belgeler" kartı — kullanıcı kararıyla kapsam dışı
  bırakıldı.
- Öğretmen görünürlüğü genişletmesi — kullanıcı kararıyla kapsam dışı bırakıldı.
- `staff_members` role='servis' kayıtlarının uzun vadeli kaderi — ürün kararı
  gerektiğinde ayrı kart.
- **⚠ G09 prod anon açığı HÂLÂ AÇIK** — `fix/g09-medya-anon@676052e` push
  bekliyor (Opus ONAY'lı, damga-sırası notu hafızada); **G21 dalı push edilmeden
  önce bu HATIRLANMALI** (finalize_media_row/delete_media_row prod'da anon'a
  açık, RLS'i atlıyor — G20 raporunun §5 madde 3'ünden devreden, hâlâ kapanmamış
  kritik bulgu).

---

**Doğrulama:** §4-§5'in tamamı (db reset, `supabase test db` 56/1868, `npm run
build`, `npm run lint`, `npm run test` 162/2593, design-guard/tokens/kontrast
127/127, dört anti-pattern grep'i) showcase eklendikten SONRA bu raporun
yazıldığı oturumda gerçek koşuyla teyit edildi ve `npm run test` sayısı
G21'in önceki oturum bakiyesi olan 2593'ün ALTINA düşmedi (aynı kaldı — showcase
kendi testini üretmedi, mevcutları kırmadı).
