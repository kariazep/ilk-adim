# G20 · Çok lokasyonlu yapı (kampüs) — Uygulama Planı

Kart: `docs/gorev-kartlari/G20-lokasyon.md` · Dal: `feat/g20-lokasyon` (g19 üstüne)
Orkestrasyon: Fable (plan) → Opus (görev kartları + denetim) → Sonnet (kod).
Oturum hedefi: 3-4 (karttaki tahmin).

---

## 0. Karar kaydı — kartın 6 sorusu (kullanıcıyla 2026-08-11'de cevaplandı)

1. **Mevcut şube kavramı:** Repoda kurum şubesi kavramı YOK. "Şube" kelimesi her
   yerde sınıf anlamında kullanılıyor (UI etiketleri, `sube_atanmadi` hata kodu).
   Lokasyon tamamen yeni bir katmandır; sınıftan (şubeden) farklıdır.
2. **Hiyerarşi:** Kurum → Lokasyon → Sınıf (kartın b seçeneği). Ayrı bir "şube"
   katmanı EKLENMEZ.
3. **Personel çoklu lokasyon:** EVET. `user_locations` bağlantı tablosuyla bir
   personel 1+ lokasyona atanabilir.
4. **Öğrenci nakli:** EVET. Çocuğun güncel `location_id`'si güncellenir; geçmiş
   kayıtlar (yoklama, fatura, ödeme, günlük rapor, ilaç kaydı vb.) oluştukları
   lokasyonun damgasını KORUR. Nakil `audit_log`'a işlenir. Nakilde `class_id`
   null'lanır (mevcut `sube_atanmadi` boş-durumu devreye girer); yeni lokasyonda
   sınıf ataması ayrıca yapılır.
5. **Yönetici kapsamı:** Yeni rol YOK. `owner` her zaman tüm lokasyonları görür;
   `admin` `user_locations` atamasına göre kısıtlanır (tüm lokasyonlara da
   atanabilir). "Lokasyon yöneticisi" = tek lokasyona atanmış admin.
6. **Muhasebe kapsamı:** Veri lokasyon damgalı (`fee_plans`/`invoices`/`payments`/
   `expenses` `location_id` taşır). `accounting` rolü `user_locations` atamasına
   göre çalışır: merkez muhasebeci tüm lokasyonlara, kampüs muhasebecisi tek
   lokasyona atanır. Raporlarda lokasyon filtresi + yetkiliye konsolide görünüm.

---

## Faz 0 — Keşif bulguları (kanıt; iki keşif ajanı + doğrulama, 2026-08-11)

### İzin verilen kalıplar (mevcut koddan kopyalanacak örnekler)

| Kalıp | Kaynak |
|---|---|
| Org izolasyon helper'ı | `supabase/migrations/20260727214711_platform.sql:95` — `current_org_ids()` |
| Rol helper'ı | aynı dosya `:109` — `current_role(org uuid)` |
| Rol-türevi erişim helper'ları | `20260727221226_domain_core.sql:109` `current_teacher_class_ids()`, `:114` `current_guardian_child_ids()` |
| RLS policy kalıbı | `20260727221226_domain_core.sql:132-167` (classes/children/guardians SELECT) |
| İzin matrisi (role_can) | `20260808160000_muhasebe_matris.sql:60-76` |
| Org bağlam hook'u | `apps/web/src/hooks/use-organization.tsx:58-114` (localStorage `ACTIVE_ORG_KEY`, `setActiveOrganization`) |
| Guard kalıbı | `apps/web/src/routes/guards.tsx:48-60` `RequireOrg`, `:70-75` `RequireStaff` |
| Üst çubuk | `apps/web/src/components/layout/topbar.tsx:79-200` |
| İzin hook'u | `apps/web/src/hooks/use-permission.ts:6-11` + `@shared/permissions` `roleCan` |
| Sınıf filtresi kalıbı (G04) | `apps/web/src/routes/fees/index.tsx:79,99-100`; `features/children/muhasebe-api.ts:37-53` |
| pgTAP test kalıbı | `supabase/tests/database/01_platform.sql` … `44_muhasebe_rol.sql` (sonraki numara: 45) |

### Mevcut durum tespitleri

- Roller: `owner | admin | teacher | accounting | parent`
  (`organization_members.role`; `accounting` G03'te `20260808160000` ile eklendi).
- Muhasebe tabloları yalnız `organization_id` kapsamlı; yazma Edge Function'da
  (client'a INSERT/UPDATE policy yok — `20260727224120_fees.sql:90` civarı).
- `multi_branch` adlı feature bayrağı platform tarafında tanımlı ama kullanılmıyor
  (`20260804130000_platform_admin_rpc.sql:331`) — lokasyon sayısı sınırlaması bu
  bayrağa bağlanabilir (plan kapsamında YALNIZ not; paket kuralı eklenmez).
- Sınıf filtresi kalıcılığı yok (state-only) — lokasyon seçicide localStorage
  kalıcılığı İSTENİYOR (kart: "seçim oturum boyunca korunsun").
- Komutlar: `apps/web` içinde `npm run build` (tsc+vite), `npm run lint`,
  `npm run test` (vitest, ~2393 test); pgTAP: `supabase test db`.

### Tablo envanteri ve lokasyon karar matrisi

**Katman A — `location_id` kolonu eklenecek (backfill sonrası NOT NULL):**

*Yapısal:* `classes`, `staff_members`, `service_routes`, `fee_plans`, `events`,
`announcements`, `applications`, `lotteries`, `expenses`
*Güncel durum (nakilde güncellenir):* `children`
*Dondurulmuş geçmiş (oluşturulduğu lokasyonda kalır — nakil kararı gereği):*
`attendance`, `daily_reports`, `invoices`, `payments`, `medication_logs`,
`development_reports`, `absence_notices`, `communication_logs`, `media_items`

Toplam 19 tablo.

**Katman B — kolon EKLENMEZ, erişim üst kayıttan türetilir:**

| Tablo | Türetme yolu |
|---|---|
| `class_teachers` | `classes.location_id` |
| `child_guardians`, `guardians`, `child_contacts`, `child_health_profiles`, `child_documents`, `consents` | `children.location_id` (çocuğu izler; nakilde birlikte gider) |
| `staff_leaves` | `staff_members.location_id` |
| `lottery_snapshots`, `lottery_results`, `distributions` | `lotteries.location_id` |
| `message_threads`, `messages` | katılımcı bazlı (mevcut RLS yeterli) |
| `announcement_templates` | kurum geneli içerik — tüm lokasyonlar kullanır |
| `kvkk_requests`, `invitations`, `audit_log`, `idempotency_keys`, `rate_limits`, platform tabloları | kurum/platform düzeyi — DOKUNULMAZ (audit_log'a yalnız nakil olayı yazılır) |

### Anti-pattern listesi (Faz 0'da tespit edilen tuzaklar)

- **Veli kilidi:** `parent` rolünün `user_locations` satırı OLMAZ. Parent policy
  dallarına lokasyon koşulu eklenirse veli hiçbir şey göremez. Parent dalları
  çocuk-türevli kalır (`current_guardian_child_ids()`), lokasyon koşulu YALNIZ
  owner/admin/teacher/accounting dallarına eklenir.
- **NOT IN NULL tuzağı (Aşama 7 dersi):** boş `user_locations` kümesiyle `not in`
  yazılmaz; `in (select …)` + `coalesce` fail-closed kalıbı kullanılır.
- **Doğrudan NOT NULL:** `location_id` önce NULL kabul eder eklenir; backfill →
  NOT NULL → FK → index sırası bozulmaz (kartın 7 adımı).
- **Rol enum'u değişmez;** yeni rol yok, DB enum değerlerine dokunulmaz.
- **Panelden şema değişikliği yasak;** her şey migration dosyasıyla, başında
  rollback SQL yorumu.
- **Hardcoded UI metni yasak** (messages.ts kalıbı); ham hex, `dark:` öneki,
  rastgele ölçü yasak; ekran bileşenleri yalnız `components/ui/`den.

---

## Faz 1 — DB temeli: locations + user_locations + helper'lar (Oturum 1a)

**Ne yapılacak** (tek migration: `2026…_g20_lokasyon_temel.sql`, rollback yorumlu):

1. `locations` tablosu: `id uuid pk`, `organization_id uuid not null fk`, `name`,
   `code`, `city`, `district`, `address`, `phone`, `email`,
   `manager_id uuid null fk→profiles`, `capacity int null`,
   `is_active boolean not null default true`, `created_at`, `updated_at`
   (updated_at trigger'ı mevcut kalıptan). Unique: `(organization_id, name)`.
   RLS AÇIK, default deny → SELECT: org üyeleri; INSERT/UPDATE: owner/admin
   (`locations.manage` izni). DELETE yok (pasife alma var).
2. `user_locations` tablosu: `id`, `organization_id not null fk`,
   `user_id not null fk→profiles`, `location_id not null fk→locations`,
   `created_at`; unique `(user_id, location_id)`. RLS: SELECT kendi satırları +
   owner/admin org geneli; yazma owner/admin.
3. Helper `current_location_ids(p_org uuid) returns setof uuid`
   (`current_org_ids()` kalıbı, STABLE, security definer):
   - `current_role(p_org) = 'owner'` → org'un TÜM lokasyonları;
   - diğer roller → `user_locations`'taki atamaları.
4. Seed: her mevcut organizasyon için `name='Merkez'` lokasyonu üret; mevcut TÜM
   staff üyelerine (`organization_members.role in (admin,teacher,accounting)`)
   Merkez için `user_locations` satırı aç (kimse kilitlenmesin; owner'a satır
   gerekmez).
5. Otomatik atama kuralı: org'da TEK aktif lokasyon varsa yeni staff üyeliği o
   lokasyona otomatik bağlanır (trigger; tek lokasyonlu okulda ek yönetim yükü
   sıfır — kartın "tek lokasyonda karmaşıklaştırma" kriteri).
6. `@shared/permissions` + `role_can` matrisine `locations.manage`
   (owner/admin) izni.

**Doğrulama:** pgTAP `45_locations.sql` — tablo/RLS varlığı, org izolasyonu
(negatif test: başka org'un kullanıcısı lokasyonu GÖREMEZ), owner-tümü/admin-atama
davranışı, tek-lokasyon otomatik atama trigger'ı. `supabase test db` yeşil.

**Yapma:** paket/plan kuralı (multi_branch limiti) ekleme; davet akışına dokunma.

---

## Faz 2 — location_id yayılımı + RLS (Oturum 1b)

**Ne yapılacak** (tablo başına kartın 7 adımı; 2 migration:
`…_g20_lokasyon_kolonlar.sql` ve `…_g20_lokasyon_rls.sql`, rollback yorumlu):

1. Katman A'daki 19 tabloya `location_id uuid null` ekle.
2. Backfill: tüm mevcut satırları org'un Merkez lokasyonuna bağla
   (`update … set location_id = (select id from locations where organization_id=… )`).
3. Migration içinde DO-blok assert: `location_id is null` satır sayısı = 0 ve
   tablo satır sayıları backfill öncesi/sonrası eşit (sayılar `raise notice` ile
   loglanır — kabul kriteri kanıtı).
4. `alter column … set not null` + FK `references locations(id)` +
   index `(organization_id, location_id)`.
5. RLS: Katman A tablolarının owner/admin/teacher/accounting policy dallarına
   `location_id in (select public.current_location_ids(organization_id))`
   koşulu eklenir. **Parent dalları DEĞİŞMEZ.** Teacher'ın mevcut sınıf-türevi
   kısıtları korunur (lokasyon koşulu AND olarak eklenir).
6. INSERT policy'leri/CHECK'ler: yeni satırın `location_id`'si yazanın erişim
   kümesinde olmalı (with check).

**Doğrulama:** pgTAP `46_lokasyon_izolasyon.sql` — her Katman A tablosu için:
(a) A lokasyonu kullanıcısı B lokasyonunun satırını GÖREMEZ (negatif),
(b) owner her ikisini görür, (c) çoklu-atamalı kullanıcı ikisini de görür,
(d) veli çocuğunu lokasyondan bağımsız görür. Mevcut 44 pgTAP dosyası REGRESYONSUZ.

**Yapma:** tabloları drop/yeniden-oluşturma; Katman B'ye kolon ekleme; policy'yi
komple silip yeniden yazarken rol dallarını daraltma (mevcut davranış + lokasyon
koşulu — başka değişiklik yok).

---

## Faz 3 — RPC / Edge Function lokasyon farkındalığı (Oturum 2a)

**Ne yapılacak:**

1. Envanter (Opus görev kartında kesinleşir): `accounting_children_list`
   (`20260808200000`), kura RPC'leri (`kura_sema`, `kura_islem`), merkez
   operasyon RPC'leri (`20260808150000_merkez_rpc_operasyon.sql`), mazeret/
   mesajlaşma RPC'leri — hepsinde okuma zaten RLS'ten geçer; security definer
   olanlar tek tek incelenip lokasyon koşulu (`current_location_ids`) eklenir.
2. Yazma yolları: fatura/tahsilat/gider üreten EF/RPC'ler yeni satıra
   `location_id` damgası basar (çocuğun/planın lokasyonundan türetir).
3. Sınıf-öğretmen atama RPC'sine iş kuralı: atanacak öğretmenin
   `user_locations`'ında sınıfın lokasyonu olmalı (yoksa anlaşılır hata).
4. Nakil RPC'si `transfer_child(p_child, p_target_location)`:
   yetki = çağıranın HEM kaynak HEM hedef lokasyona erişimi (owner muaf);
   `children.location_id` güncelle + `class_id = null` + `audit_log` kaydı
   (eski/yeni lokasyon). Idempotent (aynı hedefe ikinci çağrı no-op).

**Doğrulama:** pgTAP `47_nakil_rpc.sql` — nakil yetki matrisi (4 rol × kaynak/
hedef erişimi), geçmiş kayıtların (attendance/invoices) ESKİ lokasyonda kaldığı,
`class_id`'nin null'landığı. Security definer RPC listesinde lokasyon koşulu
grep'le doğrulanır.

**Yapma:** RLS'i RPC ile atlama; `service_role`'ün frontend'e girmesi;
mevcut RPC imzalarını gereksiz kırma (kolon eklemek yeterliyse imza korunur).

---

## Faz 4 — UI temeli: bağlam + seçici + yönetim ekranı (Oturum 2b)

**Ne yapılacak** (frontend-design skill eşliğinde):

1. `use-locations.tsx` hook + context (use-organization kalıbı birebir):
   erişilebilir lokasyon listesi sorgusu; `activeLocationId: uuid | 'all'`;
   kalıcılık localStorage `active_location:<orgId>`; tek erişilebilir lokasyon →
   otomatik seçili ve seçici GİZLİ.
2. Topbar'a lokasyon seçici (`topbar.tsx`; `components/ui` Select):
   yalnız erişilebilir lokasyon sayısı > 1 ise render; "Tüm lokasyonlar"
   seçeneği yalnız 2+ lokasyona erişimi olanlara. i18n: tüm metinler messages
   dosyasından.
3. Ayarlar > **Lokasyonlar** sekmesi (G16 5-sekme yapısına 6. sekme,
   `locations.manage` izniyle): liste + ekle/düzenle formu (ad, kod, il, ilçe,
   adres, telefon, e-posta, müdür, kapasite) + pasife alma (onay diyaloğu; son
   aktif lokasyon pasife ALINAMAZ) + lokasyon başına personel atama
   (user_locations çoklu seçim).
4. Çocuk detayına "Lokasyon değiştir (nakil)" eylemi (owner/admin): hedef
   lokasyon seçimi + uyarı metni ("sınıf ataması sıfırlanır, geçmiş kayıtlar
   eski lokasyonda kalır") + `transfer_child` çağrısı.
5. Her yeni ekran/sekme 4 durumu içerir (yükleniyor/boş/hata/yetkisiz —
   `UnauthorizedState` kalıbı) + `/dev/showcase` girişleri.

**Doğrulama:** vitest bileşen testleri (seçici görünürlük kuralları: tek lokasyon
→ gizli; kalıcılık; 'all' yetkisi), design-guard testi yeşil, `npm run build` +
`npm run lint` temiz.

**Yapma:** ham `<button>/<input>`; `dark:`; seçiciyi tek lokasyonlu okulda
gösterme; davet akışına lokasyon ekleme (kapsam dışı).

---

## Faz 5 — UI yayılımı: liste/rapor filtreleri + karşılaştırma (Oturum 3)

**Ne yapılacak:**

1. Seçili lokasyon TÜM liste/rapor/grafik sorgularına parametre olur:
   `features/*/api.ts` query key'lerine `locationId` eklenir
   (`'all'` → filtre yok; RLS zaten erişim kümesine kısıtlar). Kapsanacak
   ekranlar (Opus görev kartında ekran listesi kesinleşir): çocuklar, sınıflar,
   personel, yoklama, aidat/fatura/tahsilat, gider, başvuru/kura, servis,
   sağlık/ilaç/gelişim, duyuru, takvim, iletişim logu, dashboard.
2. "Tüm lokasyonlar" seçiliyken: listelerde lokasyon kolonu (accent pill —
   kimlik etiketi semantic tone ALMAZ); dashboard ve finans özetlerinde lokasyon
   kırılımlı satırlar (karşılaştırmalı görünüm — mevcut kart/tablo bileşenleriyle,
   yeni grafik türü EKLENMEZ).
3. Excel/PDF çıktılarında (G19 `lib/print.ts` + `lib/excel.ts`) lokasyon bilgisi:
   başlıkta seçili lokasyon adı; "Tüm lokasyonlar"da kolon olarak.

**Doğrulama:** vitest güncellemeleri; `npm run test` tam paket regresyonsuz;
`npm run build` + `npm run lint` temiz; design-guard yeşil.

**Yapma:** yeni özellik/ekran icat etme; sınıf filtresini (G04) bozmadan yanına
lokasyon boyutu ekleme; DataTable'a dokunma (G10 beklemede).

---

## Faz 6 — Doğrulama + kapanış (Oturum 4)

1. Kabul kriterleri turu (kart):
   - [ ] 6 soru cevaplandı → §0 karar kaydı ✔ (bu plan)
   - [ ] Migration'lar geri alınabilir; rollback SQL yorumları var
   - [ ] Satır sayısı eşitliği: backfill assert çıktıları rapora işlenir
   - [ ] Her Katman A RLS policy'sinde lokasyon koşulu (grep kanıtı)
   - [ ] Çapraz lokasyon izolasyonu pgTAP'ta negatif testli
   - [ ] Tek lokasyonlu kullanımda seçici görünmüyor (vitest kanıtı)
   - [ ] `npm run build` hatasız
2. Tam koşu: `supabase test db` (44+3 dosya), `npm run test`, `npm run lint`,
   `npm run build` — çıktılar rapora.
3. Opus kapanış incelemesi (kod + migration + test).
4. Denetim raporu: `docs/audit/20-lokasyon.md` (karar kaydı, migration kanıtları,
   test sayıları, kapsam dışı bulgular).
5. Yerel commit'ler Türkçe Conventional Commits; push YOK (toplu-push politikası);
   canlı duman 🔒 kullanıcı adımı olarak raporda listelenir.

---

## Ek karar kaydı — Faz 2 uygulama ekleri (2026-08-12, Opus önerisi + Fable onayı)

Faz 2 planda yazıldığı gibi uygulansaydı mevcut 44 pgTAP dosyası ve yeni açılan
okullar kırılırdı (test fikstürleri ve onboarding lokasyonsuz org üretir; NOT
NULL + RLS koşulu bunları reddeder). Üç ek mekanizma onaylandı:

- **S1:** `organizations` AFTER INSERT trigger'ı — her yeni org'a otomatik
  "Merkez" lokasyonu (Faz 1 açığının kapanışı).
- **S2:** 19 Katman A tablosuna ortak `set_location_id_default()` BEFORE INSERT
  trigger'ı — null gelen `location_id` çocuktan → sınıftan → org'un tek aktif
  lokasyonundan türetilir; çok lokasyonlu org'da hâlâ null ise NOT NULL kısıtı
  fail-closed reddeder (Faz 3 RPC damgalamasına köprü).
- **S3:** `45_locations.sql` fikstürü S1'in otomatik Merkez'lerini silip kendi
  lokasyonlarını kurar (sayım assertion'ları korunur).

Faz 3'e ek devirler: `payments.location_id` fatura üzerinden damgalanacak
(`record_payment` RPC'si); velinin takvim/duyuru lokasyon daraltması (çocuk
türevli olmalı) ayrı karar maddesi. Faz 4'e ek devirler (Faz 1 incelemesi):
`user_locations` INSERT'inde hedef kullanıcının org üyeliği doğrulaması
(İNCE-2), "son aktif lokasyon pasife alınamaz" kuralı (İNCE-3).

## Ek karar kaydı — Faz 3 (2026-08-12, Opus envanteri + Fable kararları + kullanıcı)

Opus'un RPC envanteri: 90 security definer fonksiyonun 55'i Katman A tablolarına
dokunuyor. Faz 3 kararları:

- **Bölünme:** Faz 3 üç görev kartına ayrıldı — **3a** yazma damgası (10 RPC +
  `record_payment` fatura türetmesi), **3b** okuma filtresi (7 rapor RPC'si) +
  ~25 RPC'deki lokasyon yetki kapısı, **3c** `transfer_child` nakli +
  sınıf-öğretmen iş kuralı + pgTAP 47. Her kart kendi commit'i ve kendi
  `supabase test db` koşusuyla.
- **Yetki açığı kapatılıyor (3b):** RLS'i bypass eden tek-satır UPDATE/DELETE
  RPC'leri hedef satırın lokasyonunu doğrulamıyordu (L1 admini L2 kaydını
  düzenleyebilirdi). Lokasyon yetki kapısı eklenir; hata kodu mevcut sözlükten
  `yetkisiz`.
- **Pozisyonel imzalı 3 RPC:** `import_teachers_to_staff` öğretmenin kendi
  `user_locations`'ından türetir; `log_communication`'a sonda opsiyonel
  `p_location uuid default null` eklenir (geriye uyumlu).
- **MEB takvimi (kullanıcı kararı):** kurum geneli ORTAK — MEB kayıtları
  (`meb_key` dolu) `events_select`'te lokasyon koşulundan muaf tutulur (veli
  muafiyeti kalıbıyla), `import_meb_event` deterministik ilk lokasyona damga
  basar; `meb_key` tekillik kuralı DEĞİŞMEZ.
- **Rapor RPC filtresi:** `current_location_ids` ile — owner/çoklu-atamalı
  konsolide görünümü otomatik alır; ek lokasyon parametresi Faz 3'te eklenmez
  (Faz 5'in işi).
- **Veli takvim/duyuru daraltması:** Faz 3'te YAPILMAZ (kartların YAPMA
  listesinde); açık madde olarak Faz 6 raporuna gider.
- **D1 (3c, Fable onayı 2026-08-12):** nakilde `class_id` ile birlikte
  `service_route_id` de null'lanır — 3b'nin "çocuk ve rota aynı lokasyonda"
  kuralıyla tutarlılık; rota da kampüse bağlı bir atamadır.
- **Kapsam dışı bulgu (3b'den, Faz 6 raporuna):** `upsert_child_with_guardians`
  UPDATE modunda `class_id`'yi koşulsuz üzerine yazıyor — jsonb'de anahtar
  yoksa çocuğun sınıf bağı sessizce null'lanıyor (veri kaybı riski, G20 dışı).

## Ek karar kaydı — Faz 4 (2026-08-12, kullanıcı + Fable kararları)

- **Ürün dili (kullanıcı kararı):** kavramın UI adı **"Kampüs"** (seçici, "Kampüsler"
  sekmesi, nakil diyaloğu, kolon başlıkları). Kod/DB adları (location_id vb.)
  değişmez. "Şube" kullanılmaz (üründe sınıf demek); `events.location` UI'da
  "Etkinlik yeri" olarak ayrışır.
- **Sekme sırası:** Kampüsler, Okul Bilgileri'nden hemen sonra.
- **Son-aktif-kampüs DB sigortası (Fable onayı):** yalnız UI kontrolü yetmez —
  client `locations`'a doğrudan UPDATE yazabildiğinden tüm kampüsler pasife
  alınırsa `set_location_id_default()` hiç aktif kampüs bulamaz ve okul kendi
  kendini kilitler. BEFORE UPDATE trigger'ı: son aktif kampüs pasife alınamaz
  (`son_aktif_kampus` hata kodu) + pgTAP `51_kampus_koruma.sql`.
- **Seçici atıllığı:** Faz 4'te seçicinin ilk canlı tüketicisi 4C sınıf formu
  (yeni sınıf aktif kampüse açılır); liste/rapor tüketicileri Faz 5'te.
- **Faz 4 blokları:** 4A context + lazy topbar seçici · 4B Ayarlar>Kampüsler
  (+DB sigortası) · 4C nakil diyaloğu + sınıf formu kampüs alanı + 42501
  Türkçe eşlemesi. Üç blok, üç commit, blok başına doğrulama koşusu.

## Ek karar kaydı — Faz 5 (2026-08-12, Fable kararları)

- **DB bloğu onayı:** dashboard/finans kampüs kırılımı istemcide çözülemez
  (`v_dashboard_stats` view'i ve `get_finance_summary` önceden toplanmış jsonb
  döner). Faz 5'e küçük DB bloğu: view'e kampüs boyutu + rapor RPC'lerine
  opsiyonel `p_location uuid default null` (3a DROP+CREATE kalıbı, GERİ ALMA
  zorunlu, security_invoker korunur).
- **Kampüs kolonu kapsamı:** yalnız 6 ana liste (çocuklar, sınıflar, personel,
  aidat/fatura, gider, başvuru). Bağlam ekranlarına (yoklama, sağlık vb.)
  kolon eklenmez.
- **Excel/PDF derinliği:** yalnız üst bilgi (seçili kampüs adı / "Tüm
  kampüsler"). Satır bazlı Excel kampüs kolonu YAPILMAZ — planın o cümlesinden
  bilinçli sapma (maliyet/getiri).
- **Poll/Realtime risk maddesi KAPANDI:** Aşama 16 poll-ağının tamamı
  mesajlaşmaya ait (Katman B, katılımcı-bazlı) — Faz 5'te dokunulacak poll
  sorgusu yok.
- Faz 5 blokları: 5A filtre altyapısı + 6 liste · 5B DB bloğu + kırılım ·
  5C çıktı üst bilgisi.
- **K1-K4 (Opus önerisi + Fable onayı):** K1 `v_dashboard_stats` değişmez,
  yanına `security_invoker`'lı `v_dashboard_stats_by_location` eklenir
  (katmalı, sıfır regresyon) · K2 yeni pgTAP `52_kampus_parametre.sql`
  (12_dashboard/48_lokasyon_okuma değişmez) · K3 finans kırılımı frontend
  `useQueries` ile kampüs başına paralel çağrı (oran alanları toplanamaz;
  RPC dönüş şekli değişmez) · K4 `get_development_stats`'a `p_location`
  EKLENMEZ (tek çocuk bazlı — kapsam azaltma). `p_location` yalnız
  `get_finance_summary` + `get_org_health_roster`.

## Riskler / açık uçlar

- **Migration hacmi:** 19 tablo × 7 adım tek dosyada uzun; kolonlar ve RLS ayrı
  migration'lara bölündü (Faz 2). Prod'a uygulama YALNIZ Actions'tan.
- **security definer RPC envanteri** Faz 3'te Opus tarafından kesinleştirilecek —
  gözden kaçan RPC lokasyon sızıntısı demektir; grep + pgTAP çift kontrol.
- **Realtime/poll akışları** (Aşama 16 poll-ağı): lokasyon filtresi eklenen
  sorgularda poll sorguları da güncellenmeli (Faz 5 kapsamında kontrol edilir).
- **multi_branch feature bayrağı:** lokasyon sayısı paket sınırına bağlanacaksa
  AYRI görev (bu kartta yok — kapsam dışı not olarak rapora).
