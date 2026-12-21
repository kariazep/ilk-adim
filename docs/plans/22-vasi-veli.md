# G22 · Vasi / Veli İlişki Modeli — Uygulama Planı

> Kaynak görev kartı: `docs/gorev-kartlari/G22-vasi-veli.md` (bu plan yalnız o karta ve
> aşağıdaki onaylı kararlara dayanır). Dal: `feat/g22-vasi-veli` (G21 üzerine,
> `feat/g21-sofor-yonetimi`'den açılır — G21 henüz merge edilmedi). Yürütme: Fable
> plan/onay · Opus görev dağıtımı/inceleme · Sonnet kod (CLAUDE.md Orkestrasyon).
> Her faz kendi başına yeni bir oturumda yürütülebilecek şekilde yazıldı.
> Bu sürüm, Opus plan-incelemesinin (2026-08-13; 4 KRİTİK + 10 ÖNEMLİ bulgu)
> TAMAMINI işler.

## 0. Keşif özeti (Phase 0 — tamamlandı: 3 okuma ajanı + Opus çürütme turu)

Plandaki her desen mevcut koddan satır referansıyla alınmıştır; API/bileşen adı
uydurulmamıştır.

### Mevcut durumun kesin fotoğrafı

- **Kartın istediği ilişki tablosu ZATEN VAR.** `child_guardians` N:N bağ tablosu:
  `relation` (`anne|baba|anneanne|dede|vasi|diger` — 'vasi' dahil), `is_primary`,
  `can_pickup`, `is_emergency_contact`, `unique(child_id, guardian_id)`
  (`20260727221226_domain_core.sql:79-91`). `children` tablosunda veli kolonu YOK —
  kartın yasakladığı anti-pattern zaten yok. Yetişkin kaydı ayrı `guardians`
  tablosunda (`domain_core.sql:62-76`); `guardians.user_id` portal hesabına köprü.
- **Tek yazma yolu iki katmanlı:** istemci `manage-child` Edge Function'ını çağırır
  (`features/children/api.ts:361`), EF payload'ı `upsert_child_with_guardians`'a
  geçirir (`supabase/functions/manage-child/index.ts:66-73`; şema doğrulaması yok —
  yeni anahtarlar geçer). EF'in `ERROR_STATUS` haritası (`index.ts:30-36`)
  `gecersiz_durum` İÇERMİYOR — yeni trigger hatası eklenmezse kullanıcıya
  `500 bilinmeyen` düşer. `mapChildError` tam-eşleşme yapar
  (`features/children/messages.ts:284-289`).
- **RPC'nin güncel tanımı:** `upsert_child_with_guardians(p jsonb)` —
  `20260812140000_g20_lokasyon_yetki.sql:1456-1669` (rol kapısı `child.create`
  1495-1497; G20 lokasyon kapısı 1515-1522; advisory lock 1566; "tam 1 birincil"
  sayaç bloğu **1534-1541**; `relation` beyaz-listesi **1547**; veli döngüsü
  1615-1658; kardeş tekilleştirme 1632-1644; bağ upsert'i 1648-1657; gönderilmeyen
  bağların silinmesi 1660-1665). "Tam 1 birincil" kuralı yalnız bu RPC'de +
  istemci zod'unda (`children.ts:81-90`) — **DB seviyesinde kural YOK.**
- **Kura yolu velisiz çocuk üretiyor:** `enroll_application`
  (`20260812140000_g20_lokasyon_yetki.sql:643-650`) `children`'a satır atar,
  `child_guardians`'a HİÇ yazmaz; veli bilgisi `applications.guardian_name/phone/
  email`'de kalır (`20260803110000_kura_sema.sql:76-78`). Onaylı karar 6 bunu kapatır.
- **Veli paneli çoklu çocuğu ZATEN destekliyor:** `useVeliCocuklari`
  (`features/parent-portal/api.ts:139-172`), `CocukSecici` (`cocuk-secici.tsx:16-17`,
  tek çocukta null), `selected-child-context.tsx:22-53` (localStorage).
- **Resmî yazı yüzeyleri "birincil veli = tek alıcı" sabitlemiş:** modal verisi
  `fetchChildDetail`'ten gelir — embed `features/children/api.ts:273`
  (CHILD_DETAIL_SELECT) + dönüşüm `:303-349`; seçim
  `features/official-letter/components/resmi-yazi-modal.tsx:258`. Tebligat listesi
  AYRI yüzey: `features/documents/api.ts:123-134`. İkisi de güncellenmeli.
- **Teslim alma:** seçici yalnız `child_guardians.can_pickup` okur
  (`features/attendance/api.ts:133-151`; `attendance-detail-sheet.tsx:133-148` —
  tek Radix Select + `VELI_YOK` sentinel). Kayıt: `save_attendance(p jsonb)` —
  TEK parametre, bilinçli **SECURITY INVOKER** (`20260808150000_merkez_rpc_
  operasyon.sql:2150`, gerekçe 2147-2149); upsert'in `on conflict do update`
  listesi 6 kolon (2259-2266); "ham SQL hatası sızmaz" sözleşmesi 2169-2171.
  `attendance.picked_up_by` basit FK → guardians (`20260727223254_operations.sql:19`).
- **`child_contacts` ayrı bir sistem:** onay iş akışlı kişi kaydı + 5 ÜÇ KAPI RPC'si
  (`20260806120000_kisiler_sema.sql:59-490`); teacher/admin SELECT policy'leri
  97-107. `relationship` serbest metin (`packages/shared/src/contacts.ts:19-23`).
  Bu görev İKİSİNİ BİRLEŞTİRMEZ. `child_contacts`'ta `(organization_id, id)`
  UNIQUE YOK — bileşik FK için önce eklenmeli (G21 emsali:
  `20260813150000_g21_sofor_staff_bilesik_fk.sql:50-77`).
- **Veli-mahremiyeti mevcut duruşu:** `guardians_select` veliyi yalnız KENDİ
  satırına açar (`20260808110000_merkez_policyler_a.sql:84-91`) — ürün karşıt-veli
  bilgisini bilinçli gizliyor. `child_guardians_select` ise satır-bazlı, kolon
  ayırt etmez (`:106-112`) → mahkeme alanları bu tabloya konursa karşıt veliye
  açılırdı. Onaylı karar 5 bunu ayrı staff-only tabloyla çözer.
- **Yazdırılabilir acil durum listesi YOK.** `lib/print.ts` kullanıcıları tarandı;
  en yakını sağlık kartı (`saglik-tablosu.tsx:425-481`) — veli telefonu içermiyor.
- **Katman kararı hazır:** `guardians`/`child_guardians`/`child_contacts` kanonik
  listede açıkça **Katman B** (`20260812100000_g20_lokasyon_kolonlar.sql:47-52`;
  kural metni `teknik-mimari.md:311-349`). `children_select`'in veli dalı lokasyon
  koşulundan bilinçli muaf (`20260812110000_g20_lokasyon_rls.sql:396-406`).
- **Ölü kolonlar:** `guardians.national_id`/`occupation`/`address` yazılmıyor
  (G08 teyidi `docs/audit/08-kvkk-envanteri.md:111-113`). Bu kartta yalnız
  `address` canlanır (karar 4); `national_id` ve `occupation` ÖLÜ KALIR.
- **"Belge yoksa reddet" ve "en az bir X" DB-değişmezi emsalleri kodda YOK**
  (`deferrable`/`constraint trigger` repo genelinde 0 sonuç — Opus teyitli).
  Deferred constraint trigger bu kartla giren BİLİNÇLİ yeni kalıptır (§2).
- **Seed fikstürü OLDUĞU GİBİ KULLANILAMAZ (Opus K2):** `supabase/seed.sql:79-85`
  Elif'e `is_primary=true`, Can'a `false` verir — Can'ın tek bağı birincilsiz;
  yeni değişmez seed'i (autocommit) KIRAR. Üçüncü çocuk (Zeynep, `seed.sql:64`)
  hiç bağ taşımıyor. Faz 1 seed'i düzeltir.
- **pgTAP iskeleti `begin; … rollback;` sarmalıdır (Opus K1):** deferred trigger
  rollback'te HİÇ tetiklenmez — ihlal testleri `set constraints … immediate` ile
  kuyruğu zorlamak ZORUNDA (aksi halde sessiz yeşil).
- Damga/numara envanteri (Opus teyitli, `git log --all`): ana dalda en büyük
  migration `20260813160000`; `20260814*` hiçbir dalda yok; pgTAP en büyük 56,
  53 ve `20260812180000` yalnız `fix/g09-medya-anon@676052e`'de rezerve.
  G22: migration `20260814100000`'den, pgTAP `57`'den başlar.

### Kopyalanacak kalıplar (bağlayıcı emsal listesi)

| Konu | Emsal |
|---|---|
| Kolon ekleyen ALTER + geri alma yorumu | `20260812100000_g20_lokasyon_kolonlar.sql` başlık biçimi |
| Yeni tablo iskeleti (org ilk kolon, RLS, dar grant) | `20260806160000_servis_sema.sql:66-139` |
| ÜÇ KAPI yazma RPC (rol → abonelik → girdi → FK-guard → lokasyon) | `save_driver` — `20260813120000_g21_sofor_rpc.sql:163-446` (grant 577-580) |
| Toplu JSONB doğrulama (veli kümesi sayaçları) | `upsert_child_with_guardians` — `20260812140000_g20_lokasyon_yetki.sql:1534-1541` |
| Anahtar-yokluğu semantiği (gönderilmeyen alan korunur) | `v_has_national_id` — `20260813140000_g21_sofor_tc_koruma.sql` |
| "Tek X" partial unique index | `driver_route_assignments_asil_idx` — `20260813100000_g21_sofor_sema.sql:136-142` |
| Trigger fonksiyonu güvenlik duruşu | `protect_last_active_location` — `20260812160000_g20_son_aktif_kampus.sql:19-30` (`security definer set search_path = public`) |
| Bileşik FK + ön-uçuş assert'i | `20260813150000_g21_sofor_staff_bilesik_fk.sql:50-77` |
| Bağ tablosunda timestamps bilinçli yok | `driver_route_assignments` kararı — `20260813100000_g21_sofor_sema.sql:143-146` |
| İmzalı yükleme EF (HMAC + magic-byte + finalize) | `manage-child-documents/index.ts` (HMAC 129-174, yol 9-15, finalize 329-421); scope kararı `manage-driver-documents` (G21 karar (a)) |
| Finalize'da service_role ile dar kolon yazımı + delete audit'i | `drivers.photo_path` kalıbı — G21 Faz 3 + karar (d) |
| RPC ACL kilidi pgTAP | `has_function_privilege('anon',…)=false` — `55_driver_rpc.sql` |
| İki-org negatif izolasyon + veli RLS testleri | `09_children.sql:125-147` + `54_drivers.sql` iskeleti |
| Ekran 4 durum + elle tablo | `routes/children/index.tsx:56-256` |
| Form dialog (RHF + zod) | `class-form-dialog.tsx:58-90`; kişi formu `kisiler-bolumu.tsx:428-518` |
| Veli satır formu (useFieldArray + birincil RadioGroup) | `guardians-form.tsx:19-24,50-63` |
| Rozetler (Birincil/Teslim/Acil) | `routes/children/detail.tsx:474-535` + `VeliRozet` 836-853 |
| Yazdırma (belge adıyla) | `lib/print.ts` + `saglik-tablosu.tsx:425-481` |
| messages + mapXError | `children/messages.ts:258-288`; `contacts/messages.ts:109-117` |
| Audit katalog disiplini + EF kör-nokta yorumu | `audit-actions.ts:17-208` (198-207); test `audit-actions.test.ts:165-180` |

### Anti-pattern listesi (tüm fazlarda geçerli)

- `children` tablosuna vasi kolonu EKLENMEZ (kart YAPMA maddesi); `guardians`/
  `child_guardians` mevcut kolon-kısıtlarına dokunulmaz — yalnız EK kolon/tablo.
- **`upsert_child_with_guardians` gövdesi YALNIZ güncel tanımdan
  (`20260812140000_g20_lokasyon_yetki.sql:1456-1669`) kopyalanır** — eski
  sürümlerden (`20260730100000` vb.) kopyalanırsa G20 lokasyon kapısı ve advisory
  lock KAYBOLUR (Opus Kü1). Aynı kural tüm yeniden tanımlar için: her RPC'nin
  EN SON tanımı taban alınır.
- Mevcut `relation` DEĞERLERİ DEĞİŞTİRİLMEZ (`anneanne`/`dede` kalır; CLAUDE.md
  enum kuralı). Yalnız `babaanne` EKLENİR; ekran etiketi label map'lerde —
  `CHILDREN_METIN.yakinlik` VE `official-letter/messages.ts:120-127`
  `YAKINLIK_ETIKETLERI` (ikincisi `Record<string,string>` olduğundan TS
  YAKALAMAZ, unutulursa resmî yazıda ham "babaanne" basılır — Opus Ö7).
- `guardians.national_id` ve `occupation` CANLANDIRILMAZ (KVKK G08).
- Yeni izin anahtarı AÇILMAZ; `permissions.ts`/`role_can` DEĞİŞMEZ.
- `child_guardians`/`guardians` Katman B'dir — `location_id` EKLENMEZ; yeni
  `guardian_court_orders` da Katman B'dir (bağlam çocuktan miras).
- `save_attendance` **SECURITY INVOKER KALIR** (bilinçli karar,
  `merkez_rpc_operasyon.sql:2147-2149`) — DEFINER'a çevrilirse mevcut RLS
  savunması sökülür (Opus Ö1).
- Bildirim GÖNDERME mantığı yazılmaz (G24) — yalnız `receives_notifications`
  alanı hazırlanır. `child_contacts` ile `child_guardians` birleştirilmez.
  Veli paneli tasarımı yeniden yapılmaz.
- Her yeni/yeniden tanımlanan fonksiyonda `revoke execute … from public, anon,
  authenticated;` AÇIKÇA yazılır, sonra dar grant (G09 dersi). `create or replace`
  imza değiştirmez — imza değişiyorsa önce `drop function if exists`.
- `dark:` öneki, ham hex, `w-[NNNpx]`, ham `<button>/<input>`, JSX'e gömülü metin
  YASAK; UI metinleri `features/*/messages.ts` (zod şema doğrulama mesajları
  `packages/shared` içinde kalır — mevcut kalıp, Opus Kü5). İlişki tipi rozeti
  accent pill; "Mahkeme kararı eksik" bir DURUM'dur → Badge danger MEŞRU.
- Migration damgaları `20260814*`; pgTAP 57'den (53 rezerve).
- Tarih karşılaştırmaları `new Date(iso)` ile DEĞİL, mevcut ISO köprüleriyle.

## 1. Onaylanan ürün kararları (2026-08-13, kullanıcı)

1. **Tablo stratejisi — mevcut tablo genişletilir:** yeni `student_guardians`
   KURULMAZ; `child_guardians`'a eksik kolonlar eklenir. Kartın "MEVCUT VERİNİN
   TAŞINMASI" bölümü yerinde-genişletme + backfill assert'i olarak uygulanır.
   Index'teki açık soru ("mevcut veli hangi ilişki tipine karşılık gelecek?")
   kapanır: mevcut satırlar `relation` değerini zaten taşıyor; backfill yalnız
   `is_primary=true` satırlara `is_legal_representative=true` damgası basar.
2. **Vasi belgesi — aşamalı zorunlu:** mahkeme karar bilgileri (karar tarihi,
   karar no, mahkeme adı) `relation='vasi'` için RPC girdi kapısında ZORUNLU
   (eksikse `gecersiz_girdi`). Belge DOSYASI kayıttan hemen sonra aynı akışta
   istenir; yüklenmedikçe kırmızı "Mahkeme kararı eksik" rozeti kalır — kayıt
   ENGELLENMEZ.
3. **Teslim alma seçicisi genişler:** seçiciye onaylı + teslim yetkili
   `child_contacts` kişileri eklenir; `attendance`'a ayrı kolon +
   `save_attendance` genişletmesi.
4. **Veli adresi canlandırılır:** `guardians.address` forma + kayıt yoluna bağlanır.
5. **Mahkeme bilgileri AYRI personel tablosunda (KVKK):** karar tarihi/no/mahkeme
   adı/belge yolu `child_guardians`'a DEĞİL, yalnız yönetici erişimli
   `guardian_court_orders` tablosuna konur — aynı çocuğun diğer velisi vasi
   dosyasını GÖREMEZ (G21 "kişisel-veri niteliği ağır kayıt yalnız yönetici"
   emsali; Opus Ö6).
6. **`enroll_application` genişletilir:** kura kesin kaydında başvurudaki veli
   bilgisinden `guardians` kaydı (telefonla kardeş tekilleştirme aynen) +
   `child_guardians` bağı (`relation='diger'` — başvuru formu ilişki tipi
   taşımıyor, sonradan düzenlenir; `is_primary=true`, `is_legal_representative=
   true`) otomatik kurulur. Kartın "her öğrencinin en az bir birincil ilgilisi"
   kriteri TÜM yollarda sağlanır (Opus K4).

## 2. Hedef veri modeli

Kolon adları projenin diline (İngilizce) uyarlanmıştır; kart şemasındaki her alan
ya karşılanır ya mevcut karşılığına eşlenir.

**`child_guardians` EK kolonları** (Katman B kalır; mevcut kolon/kısıt DEĞİŞMEZ):

| Kart alanı | Kolon | Tanım |
|---|---|---|
| yasal_temsilci_mi | `is_legal_representative boolean not null default false` | resmî yazıların muhatabı |
| bildirim_alir_mi | `receives_notifications boolean not null default true` | G23/G24 alıcı süzgeci |
| acil_durum_sirasi | `emergency_priority integer null check (emergency_priority > 0)` | acil listede sıra; null = sırasız |
| notlar | `notes text null` (≤500) | ilişkiye özel not |
| birincil_mi / teslim_alabilir_mi | — | mevcut `is_primary` / `can_pickup` |
| oluşturma/güncelleme | — | BİLİNÇLİ YOK — bağ tablosu emsali `driver_route_assignments` kararı (`20260813100000:143-146`); mevcut satırlara `now()` damgası yanıltıcı olurdu |
| mahkeme alanları | — | `guardian_court_orders`'ta (karar 5) |
| aktif | — | AÇILMAZ: bağ silinerek yönetilir (mevcut davranış) |

**`guardian_court_orders` (YENİ tablo — Katman B, yalnız yönetici):**
`organization_id` (İLK kolon, FK organizations cascade) · `id` ·
`child_guardian_id uuid not null unique references child_guardians(id) on delete
cascade` · `court_decision_date date not null` · `court_decision_no text not null`
(≤60) · `court_name text not null` (≤120) · `document_path text null` (YALNIZ EF
finalize yazar) · `created_at/updated_at` + `set_updated_at`. RLS AÇIK; SELECT
policy TEK dal: owner/admin (`role_can(…, 'org.admin')` — children_select admin
dalı kalıbı); teacher/parent dalı YOK. Yazma policy'si YOK (yazan
`upsert_child_with_guardians`/`enroll_application` DEFINER RPC'leri + EF
service_role). PostgREST embed'i velide RLS gereği boş döner — hata değil.
`relation` vasi'den başka değere çevrilirse satır RPC içinde SİLİNİR (tek kaynak;
audit kaydı kalır).

**`guardians`:** kolon eklenmez; ölü `address` yazma yoluna bağlanır (≤300).

**`attendance` EK kolonu:** `picked_up_by_contact uuid null` — **bileşik FK**
`(organization_id, picked_up_by_contact) → child_contacts(organization_id, id)`
(G21 emsali; önce `child_contacts`'a `unique(organization_id, id)` + ön-uçuş
assert'i — `20260813150000:50-67` kalıbı; Opus Ö3) + indeks. CHECK: `picked_up_by`
ve `picked_up_by_contact` AYNI ANDA dolu olamaz. Mevcut `picked_up_by` kolonuna
dokunulmaz.

**`relation` beyaz-listesi:** RPC + `RELATIONS`'a `babaanne` EKLENİR (etiketler:
`anneanne`→"Anneanne", `babaanne`→"Babaanne", `dede`→"Dede/Büyükbaba" — İKİ label
map'te birden, bkz. anti-pattern). Mevcut değerler değişmez.

**DB-seviyesi kurallar (kart: "birincil kuralı veritabanında korunuyor"):**

- *Tek birincil:* `create unique index child_guardians_tek_birincil_idx on
  child_guardians (child_id) where is_primary`. Index anlık denetler → RPC'nin
  birincil-taşıma senaryosu İKİ GEÇİŞ olur (Faz 2): önce çocuğun bağlarında
  `is_primary=false`, sonra payload'a göre tek birincil kurulur.
- *"≥1 birincil + ≥1 yasal temsilci" (küme değişmezi):*
  `check_guardian_invariants()` **DEFERRED CONSTRAINT TRIGGER** — `after insert
  or update or delete on child_guardians … deferrable initially deferred` satır
  trigger'ı; COMMIT anında etkilenen çocuğun bağ kümesinin SON haline bakar:
  bağı OLAN aktif çocuk için ≥1 `is_primary` ve ≥1 `is_legal_representative`
  yoksa `gecersiz_durum`. Fonksiyon **`security definer set search_path =
  public`** (Opus Ö4 — INVOKER kalırsa RLS kardeş satırları saklar, yanlış
  ihlal). DELETE dalı **fail-closed**: önce `children`'da satırın hâlâ var olup
  olmadığına bakar — çocuk satırı yoksa (cascade silme) kural ATLANIR (Opus Ö5;
  bugün hard-delete yolu yok — yalnız `soft_delete_child` — ama cascade'i
  kilitlememek için şart). Kural "bağı olan çocuk" içindir — hiç bağı olmayan
  çocuk (kura-öncesi veri) trigger'ı tetiklemez; o boşluğu karar 6 + devir
  maddesi kapatır. RPC'lerin toplu ön-doğrulaması (anlaşılır `gecersiz_girdi`)
  kalır; trigger son savunma hattıdır. **Repo'da deferred constraint trigger
  emsali YOK — bilinçli yeni kalıp**; gerekçe: satır-bazlı BEFORE trigger toplu
  RPC'nin ara adımlarını kilitler, RPC-yalnız doğrulama doğrudan SQL yollarını
  korumaz. teknik-mimari §19'a karar kaydı yazılır.

**RLS:** `child_guardians`/`guardians`/`attendance` mevcut policy'leri DEĞİŞMEZ
(yeni kolonlar mevcut SELECT kapsamında; mahremiyet ayrımı karar 5'in ayrı
tablosuyla çözüldü). Grant notu: `domain_core.sql:205-206`'daki genel grant
`child_guardians`'ı zaten kapsıyor — EF finalize için EK grant GEREKMEZ; yeni
`guardian_court_orders` tablosunda ise G21 duruşu uygulanır (`revoke all … from
anon` + dar grant), EF'in ihtiyacı service_role üzerinden (Opus Kü2).

## 3. Fazlar

### Faz 1 — Şema + seed + backfill + DB kuralları + pgTAP (oturum 1)

**Yapılacak:**
1. `supabase/migrations/20260814100000_g22_vasi_sema.sql` — `child_guardians` 4 EK
   kolon (`is_legal_representative`, `receives_notifications`,
   `emergency_priority`, `notes`) + CHECK'ler; **`guardian_court_orders`** tablosu
   (RLS + policy + revoke/grant, §2); `child_contacts`'a `unique(organization_id,
   id)` (ön-uçuş assert'iyle); `attendance.picked_up_by_contact` + bileşik FK +
   indeks + karşılıklı-dışlama CHECK. Başlıkta ters-sıralı GERİ ALMA SQL yorumu.
2. `supabase/seed.sql` düzeltmesi (Opus K2): Can'ın bağına `is_primary=true`;
   her iki bağa `is_legal_representative=true` backfill'le gelecek; Zeynep'e
   demo veli bağı EKLENİR (kural "bağı olan çocuk" için olsa da seed'in yeni
   modeli tam örneklemesi için). `npx supabase db reset` bunun kanıtıdır.
3. `supabase/migrations/20260814110000_g22_vasi_backfill.sql` — idempotent:
   (a) çift-birincil VE bağlı-ama-birincilsiz çocuk assert'leri (bulursa
   `raise exception` ile DURUR, satırları raporlar — sessiz düzeltme YOK);
   (b) `is_primary=true` → `is_legal_representative=true`; (c) sayım raporu
   `raise notice` (kartın "satır sayısı karşılaştır" adımı); (d) hiç bağı olmayan
   çocuk SAYISI notice ile raporlanır (kural kapsamına girmez — devir maddesi).
4. `supabase/migrations/20260814120000_g22_vasi_kurallar.sql` — backfill SONRASI:
   `child_guardians_tek_birincil_idx` partial unique + `check_guardian_invariants`
   deferred constraint trigger'ı (§2 tasarımı; yeni kalıp gerekçesi başlık
   yorumunda).
5. pgTAP `supabase/tests/database/57_vasi_veli.sql` — yapı (has_table/has_column/
   CHECK'ler); tek-birincil index 23505; **ihlal testleri `set constraints …
   immediate` ile** (Opus K1 — rollback-sarmalı iskelette deferred kuyruk aksi
   halde HİÇ koşmaz): son-birincil/son-yasal-temsilci silme-düşürme reddi,
   deferred iken ara adımların serbestliği; `guardian_court_orders` iki-org
   izolasyonu + veli-erişemez negatifi; `09_children.sql` yeşil KALIR.

**Doğrulama:** `npx supabase db reset` (seed dahil) + `npx supabase test db`
yeşil; rollback yorumları eksiksiz.

**Anti-pattern:** index backfill'den ÖNCE oluşturulmaz; trigger'da düz kod
sözleşmesi (`gecersiz_durum`); `location_id` eklenmez; prod'a uygulanmadan önce
backfill assert'lerinin prod verisinde ne bulacağı bilinmiyor — Faz 6 raporuna
"prod ön-sayım sorgusu" devir maddesi yazılır.

### Faz 2 — RPC genişletmeleri + audit + pgTAP (oturum 1-2)

**Yapılacak:** `supabase/migrations/20260814130000_g22_vasi_rpc.sql`:
1. `upsert_child_with_guardians` yeni tanım (imza aynı → `create or replace`;
   gövde YALNIZ `20260812140000:1456-1669`'dan): `p.guardians[]` yeni anahtarlar
   `isLegalRepresentative`, `receivesNotifications`, `emergencyPriority`,
   `notes`, `address` (guardian alanı), vasi için `courtDecisionDate`,
   `courtDecisionNo`, `courtName`. Girdi kapıları: beyaz-listeye `babaanne`;
   vasi → mahkeme üçlüsü ZORUNLU; `emergencyPriority` pozitif int; uzunluklar.
   Küme doğrulaması: mevcut "tam 1 birincil" + YENİ "≥1 yasal temsilci".
   **Yazma sırası İKİ GEÇİŞ** (tek-birincil index uyumu): önce mevcut bağlarda
   `is_primary=false`, sonra upsert, sonra gönderilmeyenleri sil. Mahkeme
   üçlüsü `guardian_court_orders`'a upsert edilir; `relation` vasi'den değişirse
   satır silinir; `document_path`'e RPC DOKUNMAZ (yalnız EF; anahtar-yokluğu
   semantiği). Guardian INSERT/UPDATE listesine `address` girer;
   kardeş-tekilleştirme, lokasyon kapısı, advisory lock AYNEN KORUNUR.
2. `enroll_application` yeni tanım (karar 6): çocuk INSERT'inden sonra
   `applications.guardian_name/phone/email`'den guardian çözümlemesi (telefon
   normalize dedup — 1632-1644 kalıbı) + bağ (`relation='diger'`,
   `is_primary=true`, `is_legal_representative=true`). Mevcut davranış sözleşmesi
   bozulmaz.
3. `save_attendance` yeni tanım (TEK `p jsonb` imza; **SECURITY INVOKER KALIR**):
   opsiyonel `contactId` — verilirse org+child korelasyonu + `status='approved'`
   + `can_pickup=true` guard'ı (INVOKER altında çağıranın RLS'iyle; teacher/admin
   policy'leri mevcut — `kisiler_sema.sql:97-107`). `guardianId` ile karşılıklı
   dışlama `gecersiz_girdi`. **Upsert'in `on conflict do update` listesi İKİ
   kolonu HER ZAMAN birlikte yazar** (biri null'lanır — Opus Ö2; aksi halde eski
   contact değeri kalıp CHECK 23514 sızdırır). Anahtar-yokluğu: `contactId`
   gönderilmezse mevcut davranış birebir.
4. `packages/shared/src/audit-actions.ts` kataloğuna (önce katalog):
   `child_guardian.court_document_updated` — EF'ten yazılır; senkron testin
   kör-nokta yorumu `driver.photo_updated` emsalince eklenir.
5. Her yeniden tanımlanan fonksiyonda revoke/grant bloğu tekrarlanır (G09).

**pgTAP:** `58_vasi_rpc.sql` — vasi-metadata-eksik reddi; yasal-temsilci-sayısı
reddi; `babaanne` kabulü; adres yazımı; birincil-taşıma senaryosu (iki-geçiş,
index ihlalsiz); `guardian_court_orders` upsert/silme davranışı;
`enroll_application` bağ kurma + kardeş-dedup; `contactId` yolu (onaysız kişi
reddi + mutlu yol + karşılıklı dışlama); `contactId`'siz `save_attendance` geri
uyumu; ACL kilidi (yeniden tanımlananlar dahil `has_function_privilege('anon',…)
=false`; `save_attendance` INVOKER kaldığının kanıtı).

**Doğrulama:** pgTAP yeşil; vitest `audit-actions.test.ts` yeşil.

**Anti-pattern:** `create or replace` imza değiştirmez; `enroll_application`'ın
mevcut dönüş sözleşmesi değişmez; TC/kişisel veri audit diff'ine girmez.

### Faz 3 — Edge Function'lar (oturum 2)

**Yapılacak:**
1. `supabase/functions/manage-guardian-documents/index.ts` —
   `manage-driver-documents` klonu: `documents` bucket'ı, yol şeması
   `{organization_id}/child-guardians/{child_guardian_id}/mahkeme-karari/{uuid}.{ext}`,
   HMAC önek `manage-guardian-documents:upload-sig:v1:`, magic-byte, rol kümesi
   adminler. Finalize service_role ile `guardian_court_orders.document_path`
   günceller + `audit_log`'a `child_guardian.court_document_updated` (diff:
   `{child_guardian_id}` — kişisel veri/dosya yolu GİRMEZ); delete de finalize
   kadar audit'lenir (G21 karar (d)); eski dosya best-effort silinir.
2. `supabase/functions/manage-child/index.ts` — `ERROR_STATUS`'a `gecersiz_durum`
   eklenir (Opus K3; trigger/kural hataları 500 yerine anlamlı koda düşer).

**Doğrulama:** EF tip kontrolü (mevcut yordam); istemci sarmalayıcı Faz 4 vitest'i.

**Anti-pattern:** bucket policy istemciye açılmaz; `SUPABASE_SERVICE_ROLE_KEY`
yalnız EF içinde.

### Faz 4 — Paylaşılan şema + istemci API (oturum 2)

**Yapılacak:**
1. `packages/shared/src/children.ts` — `RELATIONS`'a `babaanne`;
   `guardianItemSchema`'ya yeni alanlar — **kırılmayı sınırlamak için varsayılanlı/
   opsiyonel** (Opus Ö9): `isLegalRepresentative` default false,
   `receivesNotifications` default true, `emergencyPriority`/`notes`/`address`/
   mahkeme üçlüsü opsiyonel; `childFormSchema.superRefine` genişler:
   tam-1-birincil (mevcut) + ≥1-yasal-temsilci + vasi→mahkeme-üçlüsü (sunucu
   kapılarının aynası).
2. `apps/web/src/features/children/api.ts` — `upsertChild` payload eşlemesi
   (camelCase→snake_case); `CHILD_DETAIL_SELECT` (`:273`) embed'ine
   `is_legal_representative` + `guardian_court_orders` (velide RLS gereği boş —
   dönüşüm `:303-349` null-güvenli); belge yükleme üçlüsü sarmalayıcısı
   (`documents/api.ts:242-309` klonu, `manage-guardian-documents` hedefli).
3. `apps/web/src/features/documents/api.ts:123-134` — tebligat alıcı seçimi
   yasal-temsilci öncelikli zincire alınır (Opus Ö8: bu, modaldan AYRI yüzey).
4. `apps/web/src/features/attendance/api.ts` — `fetchPickupContacts` (onaylı +
   `can_pickup`); `saveAttendance`'a opsiyonel `contactId`.
5. `mapChildError` / attendance hata eşlemesine `gecersiz_durum` (Opus K3).
6. messages güncellemeleri: `children` + `attendance` + **`official-letter`**
   (`YAKINLIK_ETIKETLERI` — Opus Ö7); "Mahkeme kararı eksik", "Yasal temsilci",
   yeni alan etiketleri; ilişki haritalarına `babaanne`.

**Doğrulama:** vitest — şema birim testleri (vasi koşullu zorunluluk, yasal
temsilci sayısı, babaanne); **bilinen kırılacaklar güncellenir (Opus Ö9):**
`children-api.test.ts:513-551` (manage-child payload tam-eşleşme),
`attendance-api.test.ts:214-236` (save_attendance anahtar listesi) + 6 dosyadaki
`ChildFormInput` fikstürleri (`child-form.test.tsx`, `children-api.test.ts`,
`resmi-yazi.test.tsx`, `routes/children-detail.test.tsx`,
`routes/children-form.test.tsx`, `shared/children.test.ts`) — testler YENİ
davranışa güncellenir, SİLİNMEZ. `npm run build` hatasız.

**Anti-pattern:** doğrulamanın tek doğru kaynağı sunucu; istemci maskeleme/
gizleme mahremiyet yerine GEÇMEZ (mahremiyet karar 5'in tablosunda).

### Faz 5 — UI: form, detay, resmî yazı alıcısı, teslim seçici, acil liste (oturum 2-3)

**Yapılacak:**
1. `guardians-form.tsx` — satır başına: "Yasal temsilci" Checkbox (≥1 form
   kuralı), "Bildirim alır" Checkbox, "Acil durum sırası" sayı alanı, "Adres",
   "Not"; `relation='vasi'` seçilince koşullu *Mahkeme kararı* fieldset'i
   (DatePicker ISO köprüsü + karar no + mahkeme adı). Birincil RadioGroup AYNEN.
2. Kayıt akışı: upsert başarılı + vasili satır belge yüklenmemişse aynı akışta
   yükleme adımı (evrak-widget kalıbı); atlanabilir — rozet uyarır (karar 2).
3. `routes/children/detail.tsx` Veliler sekmesi — `VeliRozet` kümesine "Yasal
   Temsilci" (accent) + vasi ve `document_path is null` iken "Mahkeme kararı
   eksik" (danger Badge); vasi kartında mahkeme bilgileri (yalnız personel —
   veri zaten RLS'le velide yok) + belge görüntüle/yükle widget'ı (imzalı URL).
4. Resmî yazı alıcısı: `resmi-yazi-modal.tsx:258` seçim zinciri `yasal temsilci
   (birincilse öncelikli) → birincil → '—'`; tebligat listesi `documents/api.ts`
   tarafı Faz 4'te. Tebligat modalının tek-hedef sözleşmesi DEĞİŞMEZ.
5. Teslim seçici: `attendance-detail-sheet.tsx` Select'i iki grup — "Veliler" +
   "Onaylı Kişiler"; **değerler ön-eklidir (`g:{uuid}` / `c:{uuid}`)** — tek
   Select'te uuid çakışması/ayrımı için (Opus Kü3); seçime göre `guardianId` YA
   DA `contactId`; `VELI_YOK` sentinel davranışı korunur.
6. Acil durum listesi: `/children` listesinde (sınıf filtresine duyarlı) "Acil
   Durum Listesi (Yazdır)" — `lib/print.ts`: çocuk · sınıf · acil kişiler
   (`is_emergency_contact` bağları `emergency_priority` sırasıyla + onaylı
   `child_contacts`) · telefonlar. Sağlık verisi ÇIKTIYA GİRMEZ (veri
   minimizasyonu). Yetki: mevcut liste RLS'i — yeni RPC gerekmez.
7. Veli paneline dokunulmaz (çoklu çocuk zaten var — kanıt Faz 6 raporuna).

**Doğrulama:** vitest ekran testleri — vasi koşullu alanlar, ≥1 yasal temsilci
form hatası, "Mahkeme kararı eksik" rozet koşulu, resmî yazı alıcı zinciri,
teslim seçici iki grup + ön-ekli değer + payload, acil liste yazdırma çağrısı;
`npm run build` + `npm run lint` çıktıyla.

**Anti-pattern:** ilişki tipi rozeti accent (semantic almaz); Radix Select
boş-string sentinel kuralı; DataTable kullanılmaz.

### Faz 6 — Showcase + kapanış doğrulaması (oturum 3)

**Yapılacak:**
1. `routes/dev/showcase/vasi-section.tsx` — rozet durumları, vasi fieldset'i,
   teslim seçici iki-grup görünümü; `SECTIONS` kaydı; açık+koyu tema kontrolü.
2. Tam koşu: `npm run build` · `npm run lint` · vitest tümü · pgTAP tümü (57-58
   dahil; 09 vb. regresyonsuz) · design-guard/tokens/kontrast.
3. Anti-pattern grep kanıtları (rapora): yeni migration'larda `to anon` yok;
   mahkeme alanlarının `child_guardians`'ta OLMADIĞI; `national_id`/`occupation`
   yazma yolu açılmadı; `console.*` yeni kodda yok; `dark:`/hex yok.
4. Dokümantasyon: `teknik-mimari.md` — §7'ye `guardian_court_orders` +
   `child_guardians` genişlemesi + `attendance.picked_up_by_contact`; §19'a
   karar kaydı (6 onaylı karar + deferred-constraint-trigger yeni kalıbı).
   Denetim raporu `docs/audit/22-vasi-veli.md`: kabul kanıt tablosu, kapsam dışı
   bulgular, devir notları (veli paneli çoklu-çocuk kanıtı; "kartın 'bildirim
   gönderimi' etkilenen-yer maddesi kısmen G24'e ertelendi" kaydı; prod backfill
   ön-sayım sorgusu).
5. Opus aşama incelemesi → bulgular kapatılır → yerel commit zinciri (Türkçe
   gövde, `feat|fix|docs|test`, Fable trailer'ı). Push/PR YOK (toplu-push
   politikası; ⚠ push kararı anında `fix/g09-medya-anon` hatırlatılır).

**Kabul kriterleri eşlemesi (kartın 8 maddesi):**

| Kart kriteri | Kanıt yeri |
|---|---|
| Birden fazla ilgili eklenebiliyor | Mevcut N:N model + Faz 5 form; vitest |
| İlişki tipi ve yetkiler ayrı ayrı | Faz 1 kolonlar + Faz 5 form alanları |
| Vasi belgesi zorunlu | Faz 2 metadata kapısı + Faz 3 EF + Faz 5 rozet/yükleme (karar 2: aşamalı) + pgTAP 58 |
| Birincil kuralı DB seviyesinde | Faz 1 partial unique + deferred constraint trigger + pgTAP 57 (`set constraints immediate` kanıtlı) |
| Mevcut kayıtlar kayıpsız (satır sayısı) | Taşıma YOK (yerinde genişletme); Faz 1 backfill sayım raporu + assert'ler |
| Veli paneli çoklu çocuk | ZATEN VAR — `cocuk-secici.tsx` kanıtı + mevcut testler yeşil (rapora) |
| RLS: veli başka öğrenciyi göremiyor | Mevcut policy'ler değişmedi + `09_children.sql` + 57 regresyon + `guardian_court_orders` veli-negatifi |
| `npm run build` hatasız | Faz 6 koşusu, çıktı raporda |

## 4. Kapsam dışı / açık maddeler

- **Deferred constraint trigger yeni kalıptır** — repo'da emsali yok, bu kartla
  giriyor (§2 gerekçesi); teknik-mimari §19'a işlenir.
- **Hiç bağı olmayan MEVCUT çocuklar** (kura-öncesi/eski veri; seed'deki Zeynep
  düzeltildi ama prod bilinmiyor): kural bağı olan çocuğu korur; bağsız çocuk
  sayısı backfill notice'inde raporlanır — velisi sonradan eklendiğinde kurallar
  devreye girer. Prod ön-sayım devir maddesi.
- **`child_contacts` ↔ `child_guardians` birleştirmesi** — bilinçli ayrı; teslim
  seçicisinde yan yana gösterim bu kartta, birleşik model ayrı ürün kararı.
- **Bildirim gönderimi** — G24; burada yalnız `receives_notifications` hazır
  (kartın ETKİLENEN YERLER maddesinin bu kısmı bilinçli ertelendi — YAPMA bölümü
  lehine; rapora kayıt).
- **G23 rıza kaydı** — `consents` tablosu mevcut; bu kart dokunmaz.
- **`guardians.national_id`/`occupation` ölü kolonların kaderi** — G26 kapsamı.
- **Eski RLS üslubu** (`guardians`/`child_guardians` policy'leri G20-öncesi
  üslupta) — çalışıyor, bu kartta yeniden yazılmaz; rapora kapsam dışı bulgu.
- **Tebligat/resmî yazıda çoklu-alıcı seçim UI'ı** — kart yalnız "yasal
  temsilciye gider" der; seçim arayüzü istenirse ayrı kart.
- **`domain_core.sql:84` kolon yorumu eski** (`dede`'yi saymıyor) — kozmetik,
  dokunulmaz (rapora not).
- ⚠ **G09 prod anon açığı** — bu karttan bağımsız; push kararında hatırlatılır
  (`fix/g09-medya-anon@676052e` bekliyor).
