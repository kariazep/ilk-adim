# G21 · Servis Şoför Yönetimi — Uygulama Planı

> Kaynak görev kartı: `docs/gorev-kartlari/G21-sofor-yonetimi.md` (bu plan yalnız o karta
> dayanır). Dal: `feat/g21-sofor-yonetimi` (G20 üzerine, `feat/g20-lokasyon`'dan açılır).
> Yürütme: Fable plan/onay · Opus görev dağıtımı/inceleme · Sonnet kod (CLAUDE.md
> Orkestrasyon). Her faz kendi başına yeni bir oturumda yürütülebilecek şekilde yazıldı.

## 0. Keşif özeti (Phase 0 — tamamlandı, 6 okuma ajanı)

Plandaki her desen mevcut koddan satır referansıyla alınmıştır; API/bileşen adı
uydurulmamıştır.

### Mevcut durumun kesin fotoğrafı

- Ayrı bir **araç tablosu YOK**; plaka `service_routes.plate` kolonunda
  (`20260806160000_servis_sema.sql:74`). 46 tablonun tekil listesinde vehicle/araç yok.
- Şoför bugün **`staff_members` role='servis'** kaydıdır; güzergâh formu bu listeden
  seçer, rota `service_routes.driver_staff_id` ile bağlanır (`servis_sema.sql:70-89`).
  `save_service_route` şoför guard'ı: `role='servis' and active=true`
  (`20260812120000_g20_lokasyon_rpc_damga.sql:974-1122`).
- `service_routes` Katman A'dır: `location_id not null` + `set_location_default`
  BEFORE INSERT trigger'ı (`20260812100000_g20_lokasyon_kolonlar.sql:42,149-150`).
- TC alanı şemada yalnız `guardians.national_id` (ölü kolon); **maskeleme yardımcısı ve
  görüntüleme-logu emsali kodda YOK** — G08 KVKK raporu maskeli gösterim + `mask` yardımcısı
  önerisini zaten yazmış (`docs/audit/08-kvkk-envanteri.md:649,668,802`).
- Belge takibi emsali: `/documents` evrak matrisi — sabit slug listesi + `child_documents`
  tablosu + `set_child_document` ÜÇ KAPI RPC'si (`20260805210000_evrak_sema.sql:39-174`).
  Süre/geçerlilik kavramı orada yok; tarih-tabanlı tek emsal aidat overdue
  (`features/reminders/api.ts:129-149` `bugunTarihIstanbul` + `daysBetween`).
- G09 dersi (kritik): fonksiyon grant'inde `anon` AÇIKÇA revoke edilmezse hosted
  Supabase default-priv ile açık kalır (`docs/audit/09-guvenlik-denetimi.md:102`;
  düzeltme emsali `fix/g09-medya-anon@676052e`). fix dalındaki migration damgası
  `20260812180000` — G21 migration'ları `20260813*` ile başlar.

### Kopyalanacak kalıplar (bağlayıcı emsal listesi)

| Konu | Emsal |
|---|---|
| Yeni tablo iskeleti (org ilk kolon, RLS, dar grant) | `20260806160000_servis_sema.sql:66-139` |
| Katman A location_id + bileşik FK + trigger | `20260811100000_g20_lokasyon_temel.sql:64-84`, `20260812100000_g20_lokasyon_kolonlar.sql:104-150` |
| ÜÇ KAPI yazma RPC + G20 lokasyon damgası | `20260812120000_g20_lokasyon_rpc_damga.sql:974-1122` (kapı sırası: rol → abonelik → girdi → FK-guard → lokasyon) |
| Rol-dallı/maskeli veri dönüşü (SQL'de maskele) | `20260805170000_saglik_rpc.sql:245-312` |
| p_location parametreli okuma RPC | `20260812170000_g20_kampus_kirilim.sql:110-158` |
| Durum işaretleme RPC (belge) | `20260805210000_evrak_sema.sql:97-174` |
| Log-yazan dar RPC | `20260806190000_iletisim_logu_sema.sql:112-186` |
| RPC ACL pgTAP kilidi | `53_medya_acl.sql` kalıbı (`has_function_privilege('anon',…)=false`) |
| pgTAP iki-org fikstürü + değişmezlik üçlüsü | `39_service_routes.sql:11-76,146-163` |
| İki-lokasyon negatif izolasyon | `46_lokasyon_izolasyon.sql:29-97,169-232` |
| Ekran iskeleti (4 durum + kampüs farkındalığı) | `routes/transport/index.tsx:56-146` |
| queryKey konvansiyonu (`['org',orgId,<modül>,<alt>]`+opsiyonel kampüs) | `features/transport/api.ts:36-51` |
| Ekle/düzenle form dialog'u (RHF+zod+sentinel+sayı köprüsü) | `features/locations/components/kampus-form-dialog.tsx:96-222` |
| Tarih alanlı form (DatePicker + ISO köprüsü) | `features/finance/components/gider-formu.tsx:23-46,86-153` |
| ?sekme= adresleme | `routes/portal/teacher.tsx:82-94` + `features/teacher-portal/components/sekme-cubugu.tsx:22-80` |
| Elle tablo + accent DurumPill + 4 durum | `routes/settings/locations.tsx:33-49,90-200` |
| Özet kartları (oran + Stat success/danger + araçlar) | `features/documents/components/evrak-ozet.tsx:147-211` |
| Belge hücresi yükleme widget'ı | `features/documents/components/evrak-matrisi.tsx:438-511` |
| Amber "uyar ama engelleme" banner'ı | `features/transport/components/guzergah-listesi.tsx:248-255` |
| Fotoğraf yükleme + signed URL | `features/children/components/photo-section.tsx:41-108` |
| Path-tabanlı belge EF akışı (HMAC upload_sig) | `supabase/functions/manage-child-documents/index.ts` + `features/documents/api.ts:242-309` |
| Excel maskeli kolon noktası | `apps/web/src/lib/excel.ts:7-20` (`ExcelKolon.deger`) |
| Eylem-sonrası best-effort log | `features/documents/components/tebligat-modal.tsx:73-90` (yalnız UI yardımcıları; TC logu RPC İÇİNDE atomik olacak) |
| Audit katalog disiplini | `packages/shared/src/audit-actions.ts:1-5` (önce katalog, sonra kod; vitest tarar) |

### Anti-pattern listesi (tüm fazlarda geçerli)

- `service_routes` / `staff_members` mevcut kolon-kısıtlarına DOKUNMA; yalnız EK kolon.
- Hard delete YOK (şoför pasife alınır); `delete_driver` RPC'si YAZILMAZ.
- TC kimlik no ASLA: log'a, `console.*`'a, audit `diff`'ine, Excel varsayılanına, liste
  SELECT'ine girmez. Maskeleme SQL'de yapılır, istemcide değil.
- Her yeni fonksiyonda `revoke execute … from public, anon, authenticated;` AÇIKÇA yazılır,
  sonra dar grant (G09 dersi).
- `dark:` öneki, ham hex, `w-[NNNpx]`, ham `<button>/<input>`, JSX'e gömülü metin YASAK
  (design-guard + §10.7; metinler `features/drivers/messages.ts`'e).
- DB durum değerleri İngilizce (`active/inactive/on_leave`), Türkçe etiket label map'te.
- Kimlik/kategori etiketi (kampüs rozeti vb.) semantic tone ALMAZ (accent pill);
  belge süre durumu bir DURUM'dur → Badge semantic tone MEŞRU (danger/warning/success).
- Query key'de `kampusAnahtari`, filtrede `kampusFiltresi` dışında `=== 'all'` yazılmaz
  (`features/locations/filter.ts:7-17`).
- `capacity` emsalindeki jsonb tuzağı: opsiyonel alanlar `undefined` bırakılır,
  `?? null` yazılmaz (`features/transport/api.ts:183-219` yorumu).
- Migration damgaları `20260813*` (fix/g09 `20260812180000`'den BÜYÜK); pgTAP dosya
  numarası 54'ten başlar (53 fix dalında dolu).

## 1. Onaylanan ürün kararları (2026-08-12, kullanıcı)

1. **Şoför kaynağı — güzergâh formu da geçer:** `drivers` yeni ana kaynaktır. `service_routes`'a
   EK `driver_id` kolonu gelir; `driver_staff_id` kolonu ve mevcut davranışı bozulmadan yerinde
   kalır (geri uyum). Güzergâh formundaki şoför Select'i drivers'tan beslenir.
2. **Görünürlük — yalnız yönetici:** şoför listesi/detayı `transport.manage` (owner/admin).
   Öğretmen Şoförler sekmesini görmez; güzergâh listesindeki ad+telefon görünümü değişmez.
3. **Süre rozeti — 3 geçerlilik alanı:** ehliyet, SRC, psikoteknik geçerlilik tarihleri rozet +
   özet karta girer. Sağlık raporu + adli sicil tarihleri bilgi amaçlı gösterilir (geçerlilik
   süresi MEVZUAT doğrulaması sonrası ayrı iş). Sözleşme bitişi listede/detayda gösterilir.
4. **Özet kart — servis paneli içinde:** Şoförler sekmesi üstünde (evrak-özet emsali).
   Ana panel (Genel Durum) view'larına dokunulmaz.

## 2. Hedef veri modeli

Kolon adları projenin mevcut diline (İngilizce) uyarlanmıştır; kart şemasındaki her alan
karşılanır.

**`drivers`** (Katman A):
`organization_id` (İLK kolon, FK organizations cascade) · `id` · `location_id uuid not null`
(bileşik FK `(organization_id, location_id) → locations(organization_id, id)` — temel.sql:64-84
emsali) · `staff_id uuid null references staff_members(id) on delete set null`
(köprü + backfill anahtarı; partial unique `where staff_id is not null`) ·
`name text not null` · `national_id text null` (11 hane CHECK; kolon-grant ile istemciye
KAPALI) · `birth_date date` · `phone text` · `address text` · `photo_path text` ·
`license_class text` · `license_no text` · `license_expires_at date` · `src_no text` ·
`src_expires_at date` · `psycho_expires_at date` · `health_report_date date` ·
`criminal_record_date date` · `company text` · `contract_start date` · `contract_end date` ·
`status text not null default 'active' check (status in ('active','inactive','on_leave'))` ·
`notes text` · `created_at/updated_at` + `set_updated_at` trigger'ı ·
`created_by uuid references auth.users(id)` · `updated_by uuid` (evrak/`child_documents`
emsali). `set_location_default` BEFORE INSERT trigger'ı bağlanır. İndeksler:
`(organization_id)`, `(organization_id, status)`, `(organization_id, location_id)`.

**`driver_route_assignments`** (Katman B — location kolonu YOK, bağlam rotadan miras):
`organization_id` · `id` · `route_id FK service_routes` · `driver_id FK drivers` ·
`role text check (role in ('asil','yedek'))` · `assigned_at timestamptz default now()` ·
`unassigned_at timestamptz null` · `assigned_by uuid`. Geçmiş satır SİLİNMEZ, kapatılır.
Partial unique: `(route_id, driver_id) where unassigned_at is null` ve
`(route_id) where role='asil' and unassigned_at is null`.

**`driver_documents`** (`child_documents` klonu, Katman B):
`organization_id` · `id` · `driver_id` · `doc_type text check` — sabit slug listesi
`('ehliyet','src-belgesi','psikoteknik','saglik-raporu','adli-sicil','sozlesme')` ·
`is_submitted boolean not null default false` · `file_path text` · `updated_by` ·
zaman damgaları · `unique(organization_id, driver_id, doc_type)`.

**`service_routes` EK kolonu:** `driver_id uuid null references drivers(id) on delete set null`
+ indeks. Mevcut hiçbir kolon/kısıt değişmez.

**RLS:** üç tabloda da RLS açık; SELECT policy tek dal:
`role_can(coalesce(current_role(organization_id),''),'transport.manage')` + drivers'ta
`location_id in (select current_location_ids(organization_id))`, assignment/documents'ta
aynı süzgeç rota/şoför üzerinden EXISTS ile. Yazma policy'si YOK (tek yol SECURITY DEFINER
RPC; `throws_ok '42501'` değişmezlik testi). Grant: drivers'ta **kolon listeli**
`grant select (id, organization_id, location_id, …tüm kolonlar EKSİ national_id…)`
(Aşama 13 kolon-grant dersi) — tam TC istemci SELECT'iyle FİZİKSEL olarak okunamaz.
Yeni izin anahtarı AÇILMAZ (`transport.manage` yeniden kullanılır) → `permissions.ts` /
`role_can` / bekçi testleri DEĞİŞMEZ.

## 3. Fazlar

### Faz 1 — Şema migration'ları + pgTAP yapı/izolasyon (oturum 1)

**Yapılacak:**
1. `supabase/migrations/20260813100000_g21_sofor_sema.sql` — üç yeni tablo + `service_routes.driver_id`
   kolonu + RLS + kolon-grant + trigger'lar. Başlıkta ters-sıralı GERİ ALMA SQL yorumu
   (`20260811100000_g20_lokasyon_temel.sql:20-26` biçimi).
2. `supabase/migrations/20260813110000_g21_sofor_backfill.sql` — idempotent veri taşıma:
   her `staff_members role='servis'` satırı için `drivers` satırı (`staff_id` köprüsüyle,
   `where not exists (select 1 from drivers d where d.staff_id = s.id)`), ardından
   `service_routes.driver_id`'nin `driver_staff_id` eşlemesinden doldurulması. Staff satırları
   DEĞİŞMEZ.
3. pgTAP `supabase/tests/database/54_drivers.sql` — yapı (has_table/has_column/CHECK'ler),
   iki-org negatif izolasyon (39 emsali), iki-lokasyon negatif izolasyon (46 emsali),
   değişmezlik üçlüsü (INSERT/UPDATE/DELETE → 42501), **kolon-grant kanıtı**
   (authenticated `select national_id` → `42501 permission denied`), backfill idempotenliği.

**Doğrulama:** pgTAP yeşil (yerel `supabase test db` yoksa mevcut proje komutu neyse o);
`grep -r "drop table" 20260813100000` rollback bloğunda üç tablo + kolon; mevcut 39/46
testleri yeşil KALIR (service_routes'a dokunulmadığının kanıtı).

**Anti-pattern:** `service_routes`'ta kolon EKLEME dışında ALTER yok; `location_id`'yi
`set_location_default`'a bağlamayı unutma (yoksa tek-kampüs onboarding NOT NULL'da kırılır).

### Faz 2 — RPC katmanı + audit kataloğu + pgTAP RPC/ACL (oturum 1-2)

**Yapılacak:** `supabase/migrations/20260813120000_g21_sofor_rpc.sql` (+ gerekirse
`…130000_g21_sofor_rota_entegrasyon.sql`):

1. `get_drivers(p_org uuid, p_location uuid default null)` — DEFINER okuma
   (kirilim.sql:110-158 emsali): `transport.manage` kapısı, `current_location_ids` süzgeci,
   `p_location` yetki kapısı; dönüşte `national_id_masked` =
   `substr(national_id,1,3) || '*****' || right(national_id,2)` (kart biçimi `123*****45`;
   TC NULL ise NULL), atanmış rota adları, belge tarihleri.
2. `reveal_driver_national_id(p_org, p_driver)` — tam TC'yi döner ve AYNI transaction'da
   `audit_log`'a `driver.national_id_viewed` yazar (diff YALNIZ `{driver_id}`; log_communication
   iskeleti). Kod tabanındaki İLK okuma-olayı — G08 raporunun 2b önerisinin uygulaması.
3. `save_driver(p_org, p_driver, p_data jsonb)` — ÜÇ KAPI + G20 lokasyon damgası
   (damga.sql:1068-1082 bloğu AYNEN) + girdi doğrulama (name ≤120; TC verilmişse
   `^[0-9]{11}$`; telefon mevcut regex; tarihler geçerli takvim günü; status beyaz-liste);
   create/update FOR UPDATE; audit `driver.saved` (diff yalnız `{driver_id, status}`).
4. `set_driver_status(p_org, p_driver, p_status)` — pasife alma/izin/aktif; audit
   `driver.status_changed`. Hard delete RPC'si YOK.
5. `set_driver_document(p_org, p_driver, p_doc_type, p_submitted)` —
   `set_child_document` klonu; audit `driver_document.updated` (diff: doc_type +
   is_submitted; file_path ASLA).
6. Atama: `assign_route_driver(p_org, p_route, p_driver, p_role)` ve
   `unassign_route_driver(p_org, p_assignment)` — çift lokasyon kapısı
   (assign_child_route'un rota+hedef iki kapısı, yetki.sql:1698-1728 emsali); asıl atamada
   eski asıl satırını kapat + `service_routes.driver_id` güncelle (tek transaction);
   audit `driver.route_assigned` / `driver.route_unassigned` (diff: route_id, driver_id, role).
   Süresi dolmuş belge kontrolü RPC'de ENGEL DEĞİLDİR (kapasite emsali — uyarı UI'da).
7. `save_service_route` yeni tanım: `p_data`'ya OPSİYONEL `driverId` anahtarı (drivers guard:
   org + status='active' + lokasyon erişimi); değişimde atama geçmişi satırı; `driverStaffId`
   yolu ve tüm mevcut davranış AYNEN KORUNUR (39_service_routes.sql 58 assert'i yeşil kalmalı).
   Audit diff'ine `driver_id` eklenir.
8. `get_child_route_info` yeni tanım: `driver_name`/`phone` önceliği
   `coalesce(drivers.name, staff_members.name)` — veli kartı sözleşmesi (dönüş anahtarları)
   DEĞİŞMEZ.
9. `packages/shared/src/audit-actions.ts` kataloğuna 6 anahtar (önce katalog, sonra kod):
   `driver.saved`, `driver.status_changed`, `driver.national_id_viewed`,
   `driver.route_assigned`, `driver.route_unassigned`, `driver_document.updated` — her biri
   üstünde migration + diff gerekçe yorumu.
10. Her fonksiyonda: `revoke execute … from public, anon, authenticated;` +
    `grant execute … to authenticated, service_role;`.

**pgTAP:** `55_driver_rpc.sql` — ÜÇ KAPI negatifleri (yetkisiz/abonelik_yok/gecersiz_girdi),
maskeleme biçimi assert'i, `reveal_…`'ın audit satırı yazdığının kanıtı, atama geçmişi
(kapat-aç) davranışı, `save_service_route` geri-uyum + driverId yolu, ACL kilidi
(`has_function_privilege('anon', …)=false` TÜM yeni fonksiyonlar için).

**Doğrulama:** pgTAP yeşil; `apps/web` vitest `audit-actions.test.ts` yeşil (katalog senkron);
39_service_routes.sql'in 58 assert'i değişmeden yeşil.

**Anti-pattern:** `create or replace` imza değiştirmez — imza değişiyorsa önce
`drop function if exists` (kirilim.sql:99-107 dersi); TC audit diff'ine yazılmaz; RPC'lerde
`raise exception` düz kod sözleşmesi (`yetkisiz|gecersiz_girdi|gecersiz_durum|abonelik_yok`).

### Faz 3 — Edge Function: belge/fotoğraf yükleme (oturum 2)

**Yapılacak:** `supabase/functions/manage-driver-documents/index.ts` —
`manage-child-documents` klonu: `documents` bucket'ı, yol şeması
`{organization_id}/drivers/{driver_id}/{doc_type}/{uuid}.{ext}`, HMAC `upload_sig`
(domain-ayırıcı önek `manage-driver-documents:upload-sig:v1:`), magic-byte doğrulaması,
rol kümesi `ROL_KUMELERI.adminler`, hata→HTTP eşlemesi aynı. Fotoğraf için `doc_type`
yerine `foto` action'ı: finalize'da service_role ile `drivers.photo_path` güncellenir
(`grant update (photo_path) on drivers to service_role` gerekirse Faz 1'e eklenir).
Belge finalize'ı `driver_documents`'a service_role INSERT/UPDATE yazar (evrak_grant_duzeltme
emsali: gerekli grant'ler Faz 1 migration'ında).

**Doğrulama:** EF tip kontrolü (mevcut EF test/deneme yordamı neyse o); istemci sarmalayıcı
Faz 5'te vitest ile.

**Anti-pattern:** bucket policy'si istemciye AÇILMAZ (class-media emsali — erişim yalnız
EF + signed URL); `SUPABASE_SERVICE_ROLE_KEY` yalnız EF içinde.

### Faz 4 — Paylaşılan şema + istemci API katmanı (oturum 2)

**Yapılacak:**
1. `packages/shared/src/drivers.ts` — `soforSchema` (zod; RHF ile `guzergahSchema`/staff
   emsalleri: `transport.ts:31-52`, `staff-members.ts`), `DRIVER_STATUS_VALUES`,
   `DRIVER_DOC_TYPE_SLUGS` + etiket haritaları (staff-members.ts biçimi), tarih alanları
   `.refine(isValidCalendarDate, …)` (`date-utils.ts:18-23`).
2. `apps/web/src/features/drivers/api.ts` — `driverKeys = ['org',orgId,'drivers',…]`
   (+ opsiyonel kampüs son parça), RPC sarmalayıcıları (`get_drivers`, `save_driver`,
   `set_driver_status`, `reveal_driver_national_id`, `assign_route_driver`,
   `unassign_route_driver`, `set_driver_document`), belge yükleme üçlüsü
   (`documents/api.ts:242-309` klonu), SAF fonksiyonlar: `bugunTarihIstanbul()` +
   `daysBetween()` kopyaları (features-nötr kural gereği yerel; işaretli fark için
   `Math.max` kaldırılır), `belgeDurumu(tarih): 'gecerli'|'yaklasiyor'|'suresi_dolmus'`
   (eşik: bugün < tarih-30 → gecerli; ≤30 gün → yaklasiyor; geçti → suresi_dolmus),
   `soforBelgeOzeti(driver)` (3 alan üzerinden en-kötü öncelik: dolmuş > yaklaşan > tamam —
   `aidat-karti.tsx:53-59` öncelik zinciri emsali), `ozetSayilari(rows)` (dolmuş N /
   30 günde M).
3. `apps/web/src/features/drivers/messages.ts` — `DRIVERS_METIN` (liste/form/detay/belge/
   atama/hata/yetkisiz/bos), `mapDriversError` (Record kalıbı —
   `locations/messages.ts:104-124`), durum etiket + tone haritaları
   (`active→success, on_leave→warning, inactive→neutral`; belge: `suresi_dolmus→danger,
   yaklasiyor→warning, gecerli→success`).

**Doğrulama:** vitest — saf fonksiyon birim testleri (eşik günleri: tam bugün, 30. gün,
31. gün, null tarih); `npm run build` (apps/web) hatasız.

**Anti-pattern:** maskeleme istemcide YAPILMAZ (maskeli değer sunucudan gelir); tarih
karşılaştırması `new Date(iso)` ile DEĞİL string/ISO köprüleriyle.

### Faz 5 — UI: sekme, liste, form, detay, atama, uyarılar (oturum 2-3)

**Yapılacak:**
1. `routes/transport/index.tsx` — `?sekme=` adreslemesi (`teacher.tsx:82-94` kalıbı;
   kimlikler `guzergahlar`(varsayılan)|`soforler`, sekme çubuğu `sekme-cubugu.tsx`
   klonu). Güzergâhlar sekmesi = MEVCUT içerik AYNEN. Şoförler sekmesi: buton yalnız
   `canManage` iken görünür; URL ile doğrudan gelinirse `UnauthorizedState` (tam kapanış,
   `finance/analytics.tsx:75-81` kalıbı — sorgular `enabled: canManage && …`).
2. `features/drivers/components/sofor-ozet-kartlari.tsx` — üç kart: süresi dolmuş (danger
   Stat), 30 gün içinde (warning Stat), araçlar (Excel — `evrak-ozet.tsx:147-211` emsali;
   Excel kolonlarında TC = sunucudan gelen MASKELİ değer, `ExcelKolon.deger` noktası;
   başlık satırlarında koşullu kampüs etiketi `kampusCiktiEtiketi`).
3. `sofor-listesi.tsx` — elle `<table>` (`settings/locations.tsx` emsali): ad · telefon ·
   atandığı araç (rota adı/plaka) · TC (maskeli) · belge durumu rozeti (Badge semantic) ·
   durum rozeti · aksiyonlar (Düzenle / Detay / Pasife al — ConfirmDialog). Satır-bazlı
   loading (`mutation.variables` karşılaştırması). 4 durum + `kampusKolonuGorunur` ile
   koşullu kampüs kolonu.
4. `sofor-form-dialog.tsx` — `kampus-form-dialog.tsx:96-222` klonu; üç `fieldset` grubu:
   *Kimlik ve iletişim* (ad, TC, doğum tarihi, telefon, adres, fotoğraf) / *Ehliyet ve
   belgeler* (sınıf, no, 3 geçerlilik tarihi + sağlık raporu/adli sicil tarihleri) /
   *Görev bilgisi* (firma, sözleşme başlangıç-bitiş, durum, notlar). Çok kampüslü org'da
   kampüs Select'i (G20 formlarındaki `locationId` boşluğu TEKRARLANMAZ — `p_data.locationId`
   gönderilir). DatePicker + ISO köprüsü `gider-formu.tsx:23-33` kalıbı.
5. `sofor-detay-dialog.tsx` — tekil kayıt görünümü: tüm alanlar (TC MASKELİ), **"TC'yi
   göster" butonu** → `reveal_driver_national_id` mutation → değer geçici gösterilir
   (state; pano/console'a yazılmaz) — log RPC içinde atomik. Belge bölümü: 6 slug için
   yükleme widget'ı (`evrak-matrisi.tsx:438-511` klonu, signed URL ile görüntüle).
   Atama geçmişi listesi (kim-ne zaman-hangi rota, kapanmış satırlar soluk).
6. Atama akışı — `atama-dialog.tsx` (`nakil-dialog.tsx:34-112` kalıbı): rota + rol
   (asıl/yedek) seçimi; seçilen şoförün belge özeti `suresi_dolmus` ise amber
   "uyar-ama-engelleme" banner'ı (`guzergah-listesi.tsx:248-255` sınıf dizisi AYNEN;
   metin: süresi dolmuş belge adları + "yine de atanabilir").
7. `features/transport/components/guzergah-formu.tsx` — şoför Select'i `fetchDrivers`
   (yalnız `status='active'`) ile beslenir, `driverId` gönderir; telefon otomatik doldurma
   davranışı korunur; süresi dolmuş şoför seçilirse aynı amber banner. `guzergah-listesi`
   API select'i şoför adını `drivers(name)` + `staff_members(name)` coalesce ile okur.
8. Nav DEĞİŞMEZ (tek "Servis" girişi; sidebar `?sekme=` aktifliğini zaten çözer —
   `sidebar.tsx:112-147`).

**Doğrulama:** vitest ekran testleri (`transport.test.tsx:11-195` iskeleti): sekme geçişi,
yetkisiz kapanış (teacher/accounting), maskeli TC render'ı, süre rozet eşikleri, amber
banner koşulu, form submit payload'ı (`locationId` + `driverId` dahil); `npm run build` +
`npm run lint` çıktısıyla.

**Anti-pattern:** metinler yalnız `messages.ts`; Radix Select boş-string sentinel kuralı;
TC'yi DOM dışına (console/pano) taşıyan hiçbir yol eklenmez; DataTable kullanılmaz
(üründe emsalsiz); `sekme` doğrulama kümesi SEKMELER dizisinden TÜRETİLİR.

### Faz 6 — Showcase + kapanış doğrulaması (oturum 3)

**Yapılacak:**
1. `routes/dev/showcase/sofor-section.tsx` — yeni bölüm (`kampus-section.tsx:1-98`
   anatomisi): süre rozetleri 3 durum, özet kartları, maskeli TC hücresi, amber banner;
   `showcase.tsx` `SECTIONS` dizisine kayıt; açık+koyu tema görsel kontrolü (§9.5).
2. Tam doğrulama koşusu: `npm run build` · `npm run lint` · vitest tümü ·
   pgTAP tümü (yeni 54-55 dahil; 39/43/46/52 regresyonsuz) · design-guard/tokens/kontrast.
3. Anti-pattern grep kanıtları (çıktı rapora): `national_id` yalnız izinli dosyalarda;
   `console.log` yeni kodda yok; `grant … to anon` yeni migration'larda yok; `dark:`/hex yok.
4. Dokümantasyon: `teknik-mimari.md` — §7 tablo envanterine 3 tablo + `service_routes.driver_id`
   notu; §11.1 18c satırına Şoförler sekmesi; §4.5'e Katman A/B eklemeleri (drivers=A,
   assignments/documents=B). Denetim raporu `docs/audit/21-sofor-yonetimi.md` (kabul
   kriterleri kanıt tablosu + kapsam dışı bulgular + devir notları).
5. Opus aşama incelemesi → bulgular kapatılır → yerel commit zinciri tamam
   (Türkçe gövde, `feat|fix|docs|test` tipleri, Fable trailer'ı). Push/PR YOK
   (toplu-push politikası; kullanıcı kararı bekler).

**Kabul kriterleri eşlemesi:**

| Kart kriteri | Kanıt yeri |
|---|---|
| Şoför ekle/düzenle/pasife al | Faz 2 (save_driver, set_driver_status) + Faz 5 (form/liste) + pgTAP 55 + vitest |
| Araç-güzergâh ilişkisi | Faz 2 (assign/unassign + save_service_route.driverId) + atama geçmişi tablosu |
| Süresi dolan görsel işaret | Faz 4 (belgeDurumu) + Faz 5 (rozet + özet kart + amber uyarı) |
| TC listede maskeli, detayda yetkiye bağlı | Faz 2 (maskeli get_drivers + reveal RPC + kolon-grant) + Faz 5 (detay butonu) + audit logu |
| RLS + lokasyon koşulu | Faz 1 policy'ler + pgTAP 54 negatif izolasyon |
| Migration geri alınabilir | Her migration başlığında rollback SQL (emsal biçim) |
| `npm run build` hatasız | Faz 6 koşusu, çıktı raporda |

## 4. Kapsam dışı / açık maddeler

- **MEVZUAT doğrulaması** (kartın notu): zorunlu belge listesi + sağlık raporu/adli sicil
  geçerlilik süreleri — ayrı çalışma; şema alanları hazır, rozet kapsamına eklemek tek
  saf-fonksiyon değişikliği.
- Ana panel (Genel Durum) "süresi dolan belgeler" kartı — kullanıcı kararıyla kapsam dışı.
- Öğretmen görünürlüğü genişletmesi — kullanıcı kararıyla kapsam dışı.
- `staff_members` role='servis' kayıtlarının uzun vadeli kaderi (personel listesinde kalır;
  drivers köprüsü `staff_id` ile) — ürün kararı gerektiğinde ayrı kart.
- G20 devir notu (keşif bulgusu, bu kartın kapsamı DIŞI): çok kampüslü org'da mevcut
  güzergâh formu `locationId` göndermiyor → NOT NULL riski (`transport/api.ts:191-199`).
  Faz 5/7. maddedeki form değişikliği bu boşluğu şoför alanı için kapatır; güzergâh formunun
  kendi kampüs Select'i ayrıca eklenmeli mi — "Kapsam dışı bulgular" olarak rapora.
