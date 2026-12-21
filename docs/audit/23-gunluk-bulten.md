# G23 — Günlük Eğitim Akışı Bülteni denetim raporu

Tarih: 2026-08-14 · Dal: `feat/g23-gunluk-bulten` (G22 üzerine, `feat/g22-vasi-veli`'den
açıldı — G22 henüz merge edilmedi) · Kart: `docs/gorev-kartlari/G23-gunluk-bulten.md` ·
Plan: `docs/plans/23-gunluk-bulten.md` · SDD defteri: `.superpowers/sdd/23-gunluk-bulten/
progress.md` (yerel SDD defteri — repoya dahil değildir) · Görev kartı: Faz 7 (bu kart, Sonnet)

## 1. Özet

G23, öğretmenlerin günlük eğitim akışı bülteni yayımladığı, velilerin **yalnız kendi
çocuğunun o sınıfa kayıtlı olduğu tarih aralığındaki** yayımlanmış bültenleri gördüğü
modülü kurdu. Kuruldu: **5 bülten tablosu** (`daily_bulletins`, `bulletin_child_notes`,
`bulletin_reads`, `bulletin_settings`, `bulletin_photos`) + **`class_memberships`**
(sınıf üyelik tarihçesi, repoda bugüne dek hiç olmayan bir kavram) + **`sync_class_
membership_trg`** (`children` üzerinde tek senkron trigger'ı — `children.class_id`'yi
yazan beş bilinen yol + doğrudan PostgREST kapısını TEK noktada kapatır) + **9 RPC**
(`role_can` yeniden tanımı dahil) + **`manage-bulletin-photos` EF'i** (repo'da `sign-view`
`{download}` seçeneğinin İLK kullanımı) + **4 UI yüzeyi** (öğretmen/yönetici portal
sekmesi, veli portal kartı + `#gunluk-akis` çıpası, sidebar 3 öğe + veli okunmamış
rozeti, Ayarlar "Günlük Akış" sekmesi) + özel `bulletin-photos` bucket'ı (`public=false`).

**Yedi fazda** tamamlandı: **4 migration** (`20260815100000`, `110000`, `120000`,
`130000`, hepsi geri-alma yorumlu, 1775 satır), **3 yeni pgTAP dosyası** (59-61, 1845
satır), **19 yerel commit** (`f0add02`→`6a2c8a1`, Faz 1-6; bkz. §3), **3 fix round**
(Task 2: `bulletin_child_notes.created_at` eksikliği/Important-1; Task 3: `publish_
bulletin`/`delete_bulletin` owner-lokasyon pozitifi eksikliği/Important-1; Task 6: 4
Important bulgu — uyku hatası sessiz yutuluyor, yarım "editingId" penceresi, ham ISO
tarih/gömülü "dk" birimi, 4-dokunuş senkron testi eksik).

```
$ git diff --shortstat 362d114 6a2c8a1
 42 files changed, 9665 insertions(+), 13 deletions(-)
```

Bu kart (Faz 7) `/dev/showcase`'e bülten bölümü (`#bulten`) + tam kapanış doğrulaması +
bu rapor + `teknik-mimari.md` güncellemesi + plan metninin iki düzeltmesi ekledi — ürün
kodu/migration/pgTAP/EF/RPC'ye DOKUNMADI. Tüm doğrulama turu (§4-§5) bu raporun yazıldığı
anda **yeşil**; altı anti-pattern grep'i beklenen sonuçları verdi (§5); bulgular §7-§8'de.

## 2. Karar kaydı

Plan §1'in **4 onaylı ürün kararı** (2026-08-14 kullanıcı onayı) `teknik-mimari.md` §19'a
bu kartla (Faz 7) eklendi (uygulama kararları AYRI satır olarak GİRMEDİ — bilinçli
sadeleştirme, ayrıntıları bu §2 ve plan §2 taşır):

1. **Sınıf üyelik tarihçesi kurulur** (`class_memberships`, §7.2f) — kartın "çocuğun o
   sınıfa kayıtlı olduğu tarih aralığı" şartı bugünkü şemayla RLS'te ifade EDİLEMEZDİ
   (plan §0'ın dört bağımsız kanıtı); senkron `children` trigger'ında, mevcut çocuklar
   migration backfill'iyle.
2. **Bölüm aç/kapa modüle özel `bulletin_settings` tablosunda** — genel `organization_
   settings` torbası AÇILMADI, `organizations`'a kolon EKLENMEDİ (org-düzeyi ayar deposu
   G23'ten önce hiç yoktu).
3. **YENİ izin anahtarı `bulletin.write`** (owner/admin/teacher) — `permissions.ts` + SQL
   aynası `role_can` elle-senkron ikili; `report.write` YENİDEN KULLANILMADI (farklı bir
   modülü işaret eder).
4. **Portal içi yerleşim** — öğretmen portalına `?sekme=gunluk-akis`, veli portalına
   "Günlük Akış" kartı + `#gunluk-akis` çıpası; yeni tam-sayfa rota AÇILMADI.

Plan §2'nin **15 uygulama kararı (a-o)** özeti (tam gerekçeler `docs/plans/23-gunluk-
bulten.md` §2'de, tam kod/satır citation'ları `teknik-mimari.md` §7.2f/§7.4'te). Raporda
mutlaka geçmesi gereken yedisi:

- **(m) Üyelik senkronu tek trigger'da:** `children.class_id`'yi yazan BEŞ yol
  (`upsert_child_with_guardians`, `enroll_application`, `transfer_child`, `on_class_
  soft_delete()`, doğrudan PostgREST `children_update` policy'si) + gelecekteki her yol,
  tek bir `children` AFTER trigger'ıyla (`sync_class_membership_trg`) kapsandı — RPC
  listesiyle kapatmak eksik kalırdı.
- **(n) `guardian_sees_class_on` DEFINER yardımcısı:** üç guardian RLS dalı (`daily_
  bulletins`/`bulletin_child_notes`/`bulletin_photos`) bu tek yardımcıyı çağırır — üç
  katmanlı ham RLS alt-sorgu zinciri kurulmadı (G20 SubPlan dersi); `explain (analyze)`
  doğrulaması SubPlan patlaması göstermedi (§7 madde 13).
- **(g) Rıza kapısı roster-geneli + fail-closed:** sınıfın `status in ('active','on_
  leave') and deleted_at is null` çocukları için gerçek `photo` rızası aranır, bir çocuk
  bile eksikse `riza_yok`; **beyan (declaration) yolu bülten fotoğrafında YOKTUR** —
  `manage-media`'nın sınıf-geneli beyan eşiğinden bilinçli sapma (§7 madde 41).
- **(b) "Güncellendi" türetimi:** `updated_at > published_at`; `save_daily_bulletin`
  yayımlı satırda `is distinct from` no-op koruması taşır (içerik gerçekten değişmemişse
  `updated_at`'e dokunulmaz — sahte rozet üretilmez).
- **(k) `bulletin_settings` SELECT'i personel:** `role_can(current_role, 'org.staff')` —
  owner/admin/teacher; **veli ayara bakmaz**, yayımlanmış içerikte ne varsa onu basar.
- **(l) Bölüm kümesi (6):** `etkinlikler`/`beslenme`/`uyku`/`ruh_hali`/`yarin_notlari`/
  `fotograflar`.
- **(o) FK silme davranışları:** `class_id` (hem `daily_bulletins`'te hem `class_
  memberships`'te) → restrict; `class_memberships.child_id` → cascade (KVKK gerçek
  silme); bülten alt tabloları → bültene cascade.

## 3. Faz faz teslimat + commit tablosu

| Faz | Commit aralığı | Özet |
|---|---|---|
| Faz 1 | `f0add02`→`e4ea96f` | `class_memberships` şeması + `sync_class_membership_trg` + backfill + bileşik-FK ön-koşulları + `transfer_child` audit dokunuşu, pgTAP `59_class_memberships.sql` |
| Faz 2 | `bcc6483`→`ce5fb9b` (1 fix round) | Beş bülten tablosu + `bulletin-photos` bucket + `guardian_sees_class_on` + 3-dallı RLS'ler, pgTAP `60_bulletins_sema.sql`; fix round: `bulletin_child_notes.created_at` eklendi (Important-1, KVKK) |
| Faz 3 | `871a759`→`d856e6d` (1 fix round) | `role_can` (`bulletin.write`) + 9 RPC, pgTAP `61_bulletins_rpc.sql`; fix round: `publish_bulletin`/`delete_bulletin` owner-lokasyon dalına eşleşen pozitif eklendi (Important-1, K4 açığı) |
| Faz 4 | `aabdeba`→`fb31604` | `manage-bulletin-photos` EF'i (`manage-media` klonu, 5 bilinçli sapma) + `bulletin_photos.uploaded_by not null` düzeltmesi |
| Faz 5 | `80904a7`→`d8e0055` | `packages/shared/src/bulletins.ts` (zod sözleşmesi) + `permissions.ts` + `features/bulletins/{unread,api,messages}.ts` (istemci katmanı) |
| Faz 6 | `257ef7a`→`6a2c8a1` (1 fix round) | 4 UI yüzeyi (öğretmen sekmesi/veli kartı/sidebar/ayarlar sekmesi); fix round: 4 Important bulgu (uyku hatası sessiz, yarım editingId penceresi, ham ISO tarih + gömülü birim, 4-dokunuş senkron testi eksik) |
| Faz 7 | (bu kart) | Showcase `bulten-section.tsx` + `teknik-mimari.md` (§7.2f + §7.4 + §19) + bu denetim raporu + plan düzeltmeleri |

```
$ git diff --shortstat 362d114 6a2c8a1
 42 files changed, 9665 insertions(+), 13 deletions(-)
```
Migration'lar: 4 dosya, 1775 satır. pgTAP: 3 yeni dosya (59-61), 1845 satır.

## 4. Test kanıtları

### 4.1 pgTAP (veritabanı)

Showcase eklendikten SONRA, repo KÖKÜNDEN gerçek koşu:

```
$ npx supabase db reset
Applying migration 20260815100000_g23_sinif_uyelik.sql...
Applying migration 20260815110000_g23_bilesik_fk_ve_nakil.sql...
Applying migration 20260815120000_g23_bulten_sema.sql...
Applying migration 20260815130000_g23_bulten_rpc.sql...
Seeding data from supabase/seed.sql...
Restarting containers...
Finished supabase db reset on branch feat/g23-gunluk-bulten.
{"target":"local","version":"","message":"Reset local database."}
```

```
$ npx supabase test db
...
/Proje/Kayıt/supabase/tests/database/57_vasi_veli.sql ........................ ok
/Proje/Kayıt/supabase/tests/database/58_vasi_rpc.sql ......................... ok
/Proje/Kayıt/supabase/tests/database/59_class_memberships.sql ................ ok
/Proje/Kayıt/supabase/tests/database/60_bulletins_sema.sql ................... ok
/Proje/Kayıt/supabase/tests/database/61_bulletins_rpc.sql .................... ok
/Proje/Kayıt/supabase/tests/veli_portali.sql .................................. ok
All tests successful.
Files=61, Tests=2284,  5 wallclock secs ( 0.20 usr  0.10 sys +  0.40 cusr  0.24 csys =  0.94 CPU)
Result: PASS
```

Dosya bazında `plan()`:

| Dosya | `plan()` |
|---|---|
| `59_class_memberships.sql` | 49 |
| `60_bulletins_sema.sql` | 115 |
| `61_bulletins_rpc.sql` | 128 |
| **G23 toplamı** | **292** |

**Aritmetik:** G22'nin **58 dosya / 1992 assert** tabanına göre net fark **+3 dosya, +292
assert** → 58+3=**61 dosya**, 1992+292=**2284 assert** — canlı koşuyla (`Files=61,
Tests=2284`) birebir eşleşiyor. Faz kapanışlarındaki ara sayımlar (SDD defterinden):
Faz 1 kapanışı → 59 dosya/2041 assert · Faz 2 kapanışı → 60 dosya/2152 assert · Faz 3
kapanışı (fix round sonrası) → 61 dosya/2280 assert (Faz 4-6 `supabase/**`e dokunmadı, bu
tabanda sabit kaldı) · **Task 6 final fix dalgası + mikro-kapanış** (dal-geneli
inceleme, §11) → `60_bulletins_sema.sql`e 4 yeni assert (3 veli-dalı çapraz-kiracı
negatifi + 1 pozitif çapa, `plan(111)`→`plan(115)`) → **61 dosya/2284 assert** (GÜNCEL
taban).

### 4.2 vitest (frontend)

Showcase eklendikten SONRA gerçek koşu:

```
$ npm run test -- --run
 Test Files  169 passed (169)
      Tests  2848 passed (2848)
   Duration  46.93s
```
*(Bu transkript Faz 7'nin İLK yazımından — Task 6'nın "final fix dalgası" ÖNCESİnden —
literal, GERÇEK bir koşu kaydıdır. GÜNCEL taban artık **169 dosya/2851 test**tir
[`28010f9` sonrası, bkz. §11] — bu blok yalnız o ANDAKİ kanıtı korur, sayı KARIŞTIRILMASIN.)*

Faz 6 fix round'unun (`6a2c8a1`) bakiyesiyle (2848/169) **BİREBİR aynı** — Faz 7'nin
showcase eklentisi kendi testini üretmedi, mevcutları kırmadı (G20/G21/G22 raporlarındaki
AYNI kalıp). `design-guard`/`tokens`/`kontrast` ayrıca izole doğrulandı:

```
$ npm run test -- design-guard tokens kontrast
 Test Files  3 passed (3)
      Tests  127 passed (127)
   Duration  1.78s
```

### 4.3 lint + build

```
$ npm run lint
> eslint .
(sıfır çıktı — temiz)
```

```
$ npm run build
> tsc --noEmit && vite build
✓ built in 577ms
(büyük-chunk UYARISI var, hata YOK — exceljs.min 929.90 kB + analytics 413.02 kB, G19'dan
 beri bilinen borç, bu kartın kapsamı DEĞİL)
```

### 4.4 `check:bundle`

```
$ npm run check:bundle
=== Bundle Boyut Bütçesi (ilk yükleme JS: entry + modulepreload) ===
  index-B5jy79_7.js                144.16 KB
  ...
  Toplam (ilk yükleme) : 259.28 KB
  Bütçe                : 260.00 KB
[check-bundle-budget] BAŞARILI: ilk yükleme JS toplam gzip boyutu (259.28 KB) bütçe içinde (<= 260.00 KB).
```
*(Bu transkript Faz 7'nin İLK yazımından, literal bir koşu kaydıdır. GÜNCEL taban
**259.27/260.00 KB** [`28010f9` sonrası, bkz. §11] — 0.01 KB fark gzip gürültüsü,
sidebar giriş paketine sızma YOK.)*

Faz 6 bakiyesiyle (259.28/260.00, pay 0.72 KB) **BİREBİR aynı** — showcase bölümü
`routes/dev/` altında ve `router.tsx` bu rotayı yalnız `if (import.meta.env.DEV)` bloğu
içinde, `lazy: async () => import('./dev/showcase')` ile kaydediyor
(`apps/web/src/routes/router.tsx:352-361`); prod build'de bu `if` bloğu tree-shake ile
TAMAMEN elenir — showcase'in içindeki hiçbir import (yalnız `@shared/bulletins` +
`features/bulletins/messages.ts`, `features/bulletins/api.ts` BİLEREK ithal edilmedi)
prod bundle'a girmedi. Bu, yaprak-modül disiplininin kanıtı değil, showcase'in **route
düzeyinde zaten dev-only** olmasının kanıtıdır — pay hiç aşınmadı.

## 5. Anti-pattern kanıtları (grep'li)

### 5.1 `to anon` grant'ı (G23 migration'ları)

```
$ grep -rn "to anon" supabase/migrations/2026081[5]*.sql
(boş — sıfır eşleşme)
```

**İSTİSNA notu:** `role_can`ın G23'teki yeniden tanımı (`20260815130000_g23_bulten_
rpc.sql:96`) `grant execute on function public.role_can(text, text) to authenticated,
anon;` satırını taşır — bu plan §0 K3 duruşunun BİLİNÇLİ istisnasıdır (~44 policy `role_
can`ı doğrudan çağırır, ÜÇLÜ revoke uygulanırsa policy değerlendirmesi çöker). Bu satır
`to anon` LİTERAL alt dizesiyle eşleşMEZ (`"to authenticated, anon"` içinde `"to anon"`
bitişik bir alt dize değildir) — grep zaten boş dönüyor, istisna bir ihlal olarak
SAYILMADI ve grep'e de yakalanmadı.

### 5.2 `from anon` (ÜÇLÜ revoke kanıtı)

```
$ grep -rn "from anon" supabase/migrations/2026081[5]*.sql
supabase/migrations/20260815120000_g23_bulten_sema.sql:137: revoke execute on function public.guardian_sees_class_on(uuid, date) from anon;
supabase/migrations/20260815130000_g23_bulten_rpc.sql:924: revoke execute on function public.save_daily_bulletin(jsonb) from anon;
supabase/migrations/20260815130000_g23_bulten_rpc.sql:929: revoke execute on function public.publish_bulletin(uuid, uuid) from anon;
supabase/migrations/20260815130000_g23_bulten_rpc.sql:934: revoke execute on function public.delete_bulletin(uuid, uuid) from anon;
supabase/migrations/20260815130000_g23_bulten_rpc.sql:939: revoke execute on function public.mark_bulletin_read(uuid, uuid) from anon;
supabase/migrations/20260815130000_g23_bulten_rpc.sql:944: revoke execute on function public.bulletin_unread_summary(uuid) from anon;
supabase/migrations/20260815130000_g23_bulten_rpc.sql:949: revoke execute on function public.get_missing_photo_consents(uuid, uuid) from anon;
supabase/migrations/20260815130000_g23_bulten_rpc.sql:954: revoke execute on function public.save_bulletin_settings(jsonb) from anon;
supabase/migrations/20260815130000_g23_bulten_rpc.sql:961: revoke execute on function public.finalize_bulletin_photo_row(uuid, uuid, uuid, text) from anon;
supabase/migrations/20260815130000_g23_bulten_rpc.sql:966: revoke execute on function public.delete_bulletin_photo_row(uuid, uuid, uuid) from anon;
```
10 eşleşme — `guardian_sees_class_on` (ÜÇLÜ revoke) + 9 RPC'nin (10.'su `role_can` HARİÇ —
o İSTİSNA duruşundadır, §5.1) tamamı `anon`'dan açıkça revoke edilmiş. G09'un canlıdaki
kritik bulgusunun (anon'a açık RPC) G23'te TEKRARLANMADIĞININ kanıtı.

### 5.3 `current_date`/`now()::date` (İstanbul-günü kuralı)

```
$ grep -rn "current_date\|now()::date" supabase/migrations/2026081[5]*.sql
supabase/migrations/20260815100000_g23_sinif_uyelik.sql:100:--    Tarihler HER YERDE İstanbul-günü (current_date/now()::date YASAK,
```
Tek eşleşme, **kuralı açıklayan bir YORUM satırında** — kod içinde `current_date`/
`now()::date` KULLANIMI YOK (`(now() at time zone 'Europe/Istanbul')::date` her yerde).
**Bilinen kaçak (dürüstçe belirtilir, kapsam dışı bulgu §7 madde 8):** bu grep yalnız
`supabase/migrations/**`i taradığından `supabase/tests/database/60_bulletins_sema.sql:
528`teki test-fikstürü kaçağını (bir `throws_ok` INSERT denemesinde `current_date`
kullanımı — davranışsal etkisi YOK, satır zaten 42501 ile reddediliyor) YAKALAMAZ; ayrıca
doğrulandı:
```
$ grep -n "current_date" supabase/tests/database/60_bulletins_sema.sql
528:    values ('60101010-1010-1010-1010-101010101011','60201000-0000-0000-0000-000000000001','aaaaaa60-0000-0000-0000-000000000001',current_date,'X')$$,
```

### 5.4 Showcase + bülten UI'ında `dark:`/ham hex/`w-[`

```
$ grep -rn "dark:\|#[0-9a-fA-F]\{6\}\|w-\[" apps/web/src/features/bulletins apps/web/src/routes/settings/bulletins.tsx apps/web/src/routes/dev/showcase/bulten-section.tsx
(boş — sıfır eşleşme)
```
`design-guard.test.ts`nin `src/**` TAM taraması da (§4.2, izole koşu) bunu bağımsız
doğruluyor (127/127 yeşil, `bulten-section.tsx` dahil).

### 5.5 Audit diff'lerinde kişisel veri yok

```
$ grep -n "diff:" supabase/migrations/20260815130000_g23_bulten_rpc.sql
(boş — sıfır eşleşme)
```
G23'ün audit satırları `jsonb_build_object(...)` ile DOĞRUDAN inşa edilir (`diff:` adlı
bir isimlendirilmiş parametre/alan YOK — G22'nin `manage-guardian-documents` EF'indeki
TypeScript literal nesne kalıbından farklı bir SQL üslubu). Bülten içeriği/çocuk adı/foto
yolunun audit'e SIZMADIĞI ayrıca doğrulandı — `bulletin.saved` diff'i yalnız
`bulletin_id`/`class_id`/`date`/`status` taşır (`20260815130000_g23_bulten_rpc.sql:
441-442`, içerik YOK); foto çiftinin (`bulletin.photo_uploaded`/`bulletin.photo_deleted`)
audit diff'i de İKİSİNDE de YALNIZ `bulletin_id` taşır — `storage_path` audit'e HİÇ
YAZILMAZ, yalnız `delete_bulletin_photo_row`'un fonksiyon DÖNÜŞ değeridir (EF'in bucket'tan
fiziksel silme yapabilmesi için, `20260815130000_g23_bulten_rpc.sql:869,905-906`). `cmin`
audit içeriğinin bir parçası DEĞİLDİR — bültenin `updated_at`'inin GERÇEKTEN sıçradığını
(karar b) kanıtlayan pgTAP'ın KENDİ doğrulama tekniğidir (satırın fiziksel sürüm
etiketinin değiştiğini gösterir), audit_log'a hiç yazılmaz. Kanıt: pgTAP
`61_bulletins_rpc.sql:736-740` (#91, `bulletin.photo_uploaded` diff'inin
`jsonb_build_object('bulletin_id', …)`'e EŞİT olduğu doğrudan assert edilir) ve
`:764-768` (#94, `bulletin.photo_deleted` için aynı).

### 5.6 Paylaşım butonu yasağı

```
$ grep -rn "navigator.share\|share(" apps/web/src/features/bulletins
(boş — sıfır eşleşme)
```
Veli fotoğrafı **indirebilir** (`indirBultenFotografi`) ama uygulama üzerinden dışarı
paylaşım butonu YOK (kart §"FOTOĞRAF — KRİTİK" maddesi).

## 6. Kabul kriterleri kanıt turu

Kaynak: `docs/gorev-kartlari/G23-gunluk-bulten.md` KABUL KRİTERLERİ (8 satır, kartın
kendi lafzı) ↔ plan §5'in eşleme tablosu.

| # | Kart kriteri | Plan §5 eşlemesi | Kanıt yeri |
|---|---|---|---|
| 1 | Öğretmen taslak oluşturup yayımlayabiliyor | Faz 3 RPC + Faz 6 sekme | `save_daily_bulletin`/`publish_bulletin` (`20260815130000_g23_bulten_rpc.sql:148,456`) + `bulten-formu.tsx`in Taslak Kaydet/Yayımla düğmeleri (`saveMutation`/`publishMutation`) + pgTAP `61_bulletins_rpc.sql` bölüm B/D |
| 2 | Veli sadece kendi çocuğunun yayımlanmış bültenini görüyor | Faz 2 guardian RLS (`guardian_sees_class_on`) + pgTAP 60 | `daily_bulletins_guardian_select` policy'si (`20260815120000_g23_bulten_sema.sql:165-169`) `guardian_sees_class_on(class_id, bulletin_date)` çağırır + pgTAP `60_bulletins_sema.sql`in üyelik-aralığı NEGATİF+POZİTİF testleri |
| 3 | Taslak bülten hiçbir koşulda veliye görünmüyor (test edildi) | pgTAP 60 negatif+pozitif çiftleri | `daily_bulletins_guardian_select`in `status = 'published'` koşulu (`:167`) + `60_bulletins_sema.sql`in "taslak-veliye-asla" senaryosu |
| 4 | Rızası olmayan öğrenci varken fotoğraf yüklenemiyor | Faz 4 EF roster kapısı (çift nokta) + Faz 6 ön-uyarı + pgTAP 61 consent-gaps | `manage-bulletin-photos/index.ts`in `assertClassRosterConsent`i (`handleRequestUpload`+`handleFinalize`, İKİ NOKTA) + `bulten-foto-bolumu.tsx`in `yuklemeKapali`/disabled `FileTrigger`i + `get_missing_photo_consents` (`20260815130000:661-709`) + pgTAP `61_bulletins_rpc.sql` bölüm G |
| 5 | Fotoğraflar özel bucket'ta, imzalı URL ile sunuluyor | Faz 2 bucket (public=false assert'li) + Faz 4 sign-view | `bulletin-photos` bucket `public=false` (`20260815120000:417-419`) + `manage-bulletin-photos/index.ts`in `handleSignView`i (`createSignedUrl`) + `60_bulletins_sema.sql`in bucket assert'i |
| 6 | Aynı sınıf+tarih için tek bülten kuralı veritabanında zorlanıyor | Faz 2 `unique (class_id, bulletin_date)` + pgTAP | `daily_bulletins`in `unique (class_id, bulletin_date)` kısıtı (`20260815120000:85`) + `save_daily_bulletin`in 23505→`mukerrer_bulten` çevirisi + pgTAP `61_bulletins_rpc.sql` mükerrer testi |
| 7 | Birden fazla çocuğu olan veli çocuk seçebiliyor | Faz 6 mevcut `CocukSecici`/context | `parent.tsx`in mevcut çocuk seçici bağlamı (G22'den beri var, G23 dokunmadı) `GunlukAkisKarti`ye `cocuklar`/`seciliCocukId` prop olarak geçer (`gunluk-akis-karti.tsx:41-52`, cross-feature yasağı gereği yapısal tip) |
| 8 | `npm run build` hatasız | Her fazın doğrulama adımı | §4.3 — `✓ built in 577ms`, hata yok |

## 7. Kapsam dışı bulgular

SDD defterinden (`progress.md`, Task 1-6 fix round'ları + re-review'lar) + plan §6'nın
kapsam dışı maddeleri + Task raporlarının "Endişeler" bölümleri, **numaralı tek listede**.
Her madde: kaynak + tek cümle + varsa kontrolör hükmü.

**Task 1 (Faz 1) — 7 madde:**

1. *(Task 1 minor)* Bileşik-FK gerçek riski (çapraz-org `class_id` taşıyan backfill
   satırı) için ön-uçuş sorgusu yok → deploy devir notu (§8 madde 7'de tekrar).
2. *(Task 1 minor)* Backfill prod'da İLK KEZ koşacak — `raise notice` sayacı Actions
   logundan okunmalı (§8'e de girer).
3. *(Task 1 minor)* Backfill `not exists` guard'ı ile assert'in çelişkisi (inert —
   davranışsal etkisi yok, yalnız kod-okunabilirliği notu).
4. *(Task 1 minor)* Yapı assert'leri ad-bazlı; tanım (partial/unique, FK NO ACTION,
   trigger kolon listesi) doğrulanmıyor.
5. *(Task 1 minor)* `deleted_at` no-op guard testi yok.
6. *(Task 1 minor)* `staff` policy'sinin admin kolu testsiz.
7. *(Task 1 minor)* `20260815110000` GERİ ALMA bloğunda `transfer_child` dönüşünün
   işaretlenmesi (nit).

**Ayrıca bilinçli davranış (bulgu değil, kayıt):** seed üyelikleri trigger'la `started_on
= İstanbul-bugün` doğar (`enrollment_date` DEĞİL — backfill yalnız migration-anındaki
mevcut çocukları kapsar).

**Belge-doğruluk notu (kontrolör düzeltmesi, Faz 7 fix round — bkz. §10):**
`20260815100000_g23_sinif_uyelik.sql`in kendi başlık yorumundaki "Yazma policy'si YOK
(tek yazma yolu bu migration'ın trigger'ı + Faz 2'nin service_role EF'i)" ifadesi
BAYATTIR — `class_memberships`e yazan hiçbir EF repoda YOK (G23'ün tek EF'i
`manage-bulletin-photos`, Faz 4, yalnız `bulletin_photos`'a dokunur); ikinci "yol" yalnız
`grant all ... to service_role` (bakım/migration amaçlı). Migration dosyası `supabase/**`
kapsamı gereği bu kartta DEĞİŞTİRİLMEDİ — yalnız `teknik-mimari.md` §7.2f'deki AYNI
ifade düzeltildi (§10).

**Task 2 (Faz 2) — 8 madde (ledger'ın orijinal `minor (deferred)` listesi, `progress.md`
satır 41 — 7'si açık, 1'i hükümle kapanmış; ayrıca aşağıda AYRI bir re-review kapanış
notu, ledger'ın orijinal 8 maddesine DAHİL DEĞİL):**

8. *(Task 2 minor)* `60_bulletins_sema.sql:528` `current_date` kaçağı (yalnız test,
   davranışsız — §5.3'te grep kanıtıyla doğrulandı).
9. *(Task 2 minor)* Rapor "plan dışı ekleme yok" derken 3 org-indeksi eklendi
   (savunulabilir, beyansız).
10. *(Task 2 minor)* RLS görünürlük sayımları org-scoped değil (bugün güvenli; seed'e
    bülten girerse kırılır).
11. *(Task 2 minor)* `title` CHECK / boolean yapı assert'leri gevşek (yükü davranışsal
    negatifler taşıyor).
12. *(Task 2 minor)* Bülten-silme cascade'i süitte bekçisiz (incelemeci elle
    doğruladı).
13. *(Task 2 minor)* Rapor `explain` çıktısı birebir değil (hüküm: DEFINER inline
    edilemez → SubPlan yok, doğru); **Katman B veli yolu (`bulletin_photos`in guardian
    RLS'i → `daily_bulletins` → `guardian_sees_class_on`) iki katmanlı ve ÖLÇÜLMEDİ**
    (Faz 4 devri — Task 4 raporu §4'te "hâlâ ölçülmedi" beyanıyla teyitli).
14. *(Task 2 minor)* `notes` (`bulletin_child_notes`) guardian dalında pencere örtük
    (`daily_bulletins` RLS'i üzerinden `exists` ile) + `bulletin_photos` guardian
    dalında org korelasyonu biçimsel olarak eksik (bileşik FK garanti ediyor, davranışsal
    risk yok).

**Hükümle KAPANDI (ledger madde 9, bulgu değil, kapanış notu — `progress.md` satır 41'in
son maddesi, incelemeci tarafından I-1 olarak yükseltilip düzeltildi):**
`bulletin_photos.uploaded_by` nullable bırakılmıştı (Task 2'nin kart metninde açık bir
"not null" ifadesi yoktu, literal-uyum tercihiydi) — Faz 4'te `not null`'a çekildi
(commit `aabdeba`, `20260815120000_g23_bulten_sema.sql`; gerekçe: bu tablonun TEK yazma
yolu `finalize_bulletin_photo_row`dur ve onu YALNIZ `manage-bulletin-photos` EF'i
service_role ile çağırır, EF her zaman doğrulanmış çağıranın id'sini geçer — nullable
kalırsa RPC audit satırının aktörsüz kalabileceği bir durumu mümkün gösterirdi).

**Kapanış notu (progress.md'de bu görevin taraması sırasında bulunan, brief'in derlemesine
EKLENEN madde):** Task 2 fix round 1 re-review'da bulunan 1 ek minor — `20260815120000_
g23_bulten_sema.sql:184-187` yorumu "not güncellenemez" derken Faz 3'ün upsert semantiğiyle
gevşekti (`progress.md` satır 43). **KAPANDI** — Task 3'ün "DÜZELTME 2" yorum düzeltmesi
(kontrolör hükmü ii, migration dosyasının kendi başlığında görünür, SQL DEĞİŞMEDİ) bu
gevşekliği netleştirdi: "güncellendi" göstergesini bülten-düzeyi `daily_bulletins.
updated_at`in taşıdığı, not-düzeyi ayrı bir gösterge OLMADIĞI AÇIKÇA yazıldı.

**Task 3 (Faz 3) — 6 madde:**

15. *(Task 3 minor M-1)* `save_daily_bulletin` mevcut satırın `location_id`'sini yeniden
    denetlemiyor (publish/delete satır-damgası kullanıyor — tutarsızlık, yetki yükseltme
    DEĞİL).
16. *(Task 3 minor M-2)* `childNotes` anahtarı hiç gönderilmezse tüm notlar silinir
    (plan-mandated tam-liste semantiği, RPC davranışı BİLİNÇLİ ve DEĞİŞMEDİ). **İstemci
    tarafı KAPANDI** — Faz 5'in zod şemasında `childNotes` alanı ZORUNLU
    (`packages/shared/src/bulletins.ts:119`, `.optional()`/`.default()` YOK — doğrulandı,
    §4 satır citation'ı yukarıda).
17. *(Task 3 minor M-3)* No-op yollar audit yazıyor (settings için if-diff sargısı ucuz
    iyileştirme olurdu — `mark_bulletin_read` istisna, o gerçekten auditsiz).
18. *(Task 3 minor M-5)* Rapor muhasebe hataları (833≠875 satır; `consents` pozitifleri
    atlanmış) — Task 3'ün kendi §10 "Düzeltme raporu"nda gerçek satır sayısı (909)
    düzeltildi.
19. *(Task 3 minor M-A)* `61_bulletins_rpc.sql:352-353` yorumunda bayat assert numaraları
    (71/73 → 75/77 olmalı).
20. *(Task 3 minor M-B)* `task-3-report` §1/§4/§5 muhasebesi §10 ile senkronsuz +
    mutasyon kırmızı TAP çıktısı yapıştırılmamış.

**Hükümle KAPANMIŞ (bulgu değil, kapanış notu):** M-4 — `childNotes` üyelik kapısının
yalnız dolu-notlu çocuklarda çalışması; boş-notlu id tamamen etkisiz, veri etkisi yok
(incelemeci onayı, `progress.md` satır 52).

**Ayrıca bu kartla ÇÖZÜLEN plan-mandated tutarsızlık (bulgu DEĞİL — Görev E, §6'da
ayrıntı):** Task 3'ün kendi §8 "Endişeler"indeki kapı-sırası uyuşmazlığı ("save_daily_
bulletin'in kapı sırası kartın §6.2 numaralı notlarıyla TAM birebir DEĞİL") kontrolör
tarafından incelendi — hüküm: bu bir uygulama hatası DEĞİL, planın kendi soyut sıra
cümlesinin planın numaralı notlarıyla ÇELİŞTİĞİ (plan-mandated tutarsızlık); uygulama
zaten doğru emsali (`save_development_report`) izledi. Bu görevde plan metni düzeltildi
(§6 aşağıda).

**Task 4 (Faz 4) — 1 parked + 4 madde (3. madde brief derlemesinde, 4.'sü bu görevin
taramasında bulunup EKLENEN):**

21. **PARKED / KONTROLÖR HÜKÜMLÜ** *(Task 4 Important-1, parked)*: mükerrer `finalize`
    mevcut nesneyi siler → kırık foto + yetim satır. Hüküm: **EMSAL MİRASI** —
    `manage-media/index.ts:450-453` birebir aynı davranışta; bülten EF'i tek başına
    saptırılmaz, **iki EF'in `unique_violation` → idempotent-başarı düzeltmesi AYRI bir
    görev kartıdır**. Risk: nadir retry senaryosunda veliye kırık foto (bugünkü galeri de
    aynı). Bu madde §8'e de bilgi maddesi olarak girer.
22. *(Task 4 minor M-1)* EF başlığındaki "HER dal" iddiası fazla geniş (imza-sonrası
    rol/erişim/abonelik retlerinde nesne kalıyor — tek cümlelik düzeltme).
23. *(Task 4 minor M-2)* `delete`'te abonelik kapısının yeri sapma listesinde yok (12.
    madde olmalıydı).
24. *(Task 4 minor M-3)* İndirme dosya adında `&#?+` kaçırılmıyor — **KAPANDI**: Faz 5'in
    `indirBultenFotografi`si (`apps/web/src/features/bulletins/api.ts:694-711`) adı
    TAMAMEN yapısal inşa eder (`gunluk-akis-${bulletinDate}-${sira}.${uzanti}`, kullanıcı
    girdisi hiç karışmaz) — kod yorumu bu kapanışı AÇIKÇA belgeliyor ("Kart §3.3 (Task 4
    M-3) hükmü").

**Hükümle KAPANMIŞ (bulgu değil, kapanış notu):** M-4 — `bolum_fotograflar` için EF
kapısı yok; hüküm: karar l yeterli, bölüm kapısı UI'da kalır, **EF'e bölüm kapısı
EKLENMEZ** (çift katman yalnız rıza için).

25. *(Bu görevin taramasında bulunan, brief derlemesinde YOK — EKLENDİ)* Task 4 raporu
    §10'un kendi "Endişeler"i: `manage-bulletin-photos` EF'i için otomatik bir statik
    doğrulama kapısı (Deno CI) YOK — Deno yerelde kurulu değil, `deno check`/`deno lint`
    hiç koşulamadı; tek doğrulama yolu satır-hizalı öz-karşılaştırma tablosu + `tsc`
    sözdizim taraması. Bu, `manage-guardian-documents` (G22) ile ORTAK, altyapısal bir
    borç — repo'da Edge Function'lara özel bir CI adımı YOK.

**Task 5 (Faz 5) — 1 madde + 3 kapanış:**

26. *(Task 5 minor M-1)* zod'un trim-sonrası ≤2000 kapısı ile RPC'nin ham uzunluk kapısı
    asimetrik. **Pratikte kapandı, kalan asimetri düşük risk:** Faz 6'nın `bulten-formu.
    tsx`si `form.handleSubmit((data) => ...)` — `data` RESOLVER'IN PARSE ÇIKTISIDIR (zod
    trim'i uygulanmış), ham `getValues()` KULLANILMADI (`task-6-report.md` §6, test
    kanıtlı) — UI yolundan asla trim-öncesi/2000-üstü bir ham metin gönderilmiyor. Kalan
    asimetri yalnız API sözleşmesi düzeyinde teorik olarak açık: RPC'nin ham `length()`
    kapısı, UI-DIŞI bir çağıran (curl/başka istemci) yalnız boşluktan oluşan >2000
    karakterlik bir metin gönderirse zod'un trim'li kabulünden FARKLI bir sonuç verebilir
    — dar, düşük öncelikli bir devir maddesi.

**Task 6'da KAPANMIŞ (kapanış notu):** `api.ts` status tipinin elle yazılması →
`BulletinStatus`a bağlandı · `fetchBulletinChildNotes` sıralamasız → `.order('created_at')`
eklendi · yaprak bekçisi `export ... from` satırlarını denetlemiyordu → denetim eklendi.

**Task 6 (Faz 6) — 7 minor + 4 gözlem + 3 endişe (14 madde):**

27. *(Task 6 minor M-1)* Rıza-hata durumunda ölü düğme açıklamasız.
28. *(Task 6 minor M-2)* `tarihToDate`/`dateToTarih` kopyası `icerik.ts`e taşınmalı.
29. *(Task 6 minor M-3)* `consentQuery` `enabled` kapısı eksik.
30. *(Task 6 minor M-4)* `childNotes` invalidate eksik.
31. *(Task 6 minor M-5)* Çapraz-yüzey metin anahtarı.
32. *(Task 6 minor M-6)* Porsiyon seçimi geri alınamıyor.
33. *(Task 6 minor M-7)* Rapor sayım hatası.
34. *(Task 6 gözlem)* 4-dokunuş bekçisinin slice ön-ek kıyası kuyruk sekmesini kaçırır.
35. *(Task 6 gözlem)* Test zod mesajı literal (drift riski).
36. *(Task 6 gözlem)* Kök `content.uyku` hatası basılmaz (teorik).
37. *(Task 6 gözlem)* Bundle 259.28 gürültü bandı (pay 0.72 KB — sonraki her kart için
    KRİTİK kısıt; bu kartın kendi kapanışında da §4.4'te doğrulandı). GÜNCEL taban
    259.27/pay 0.73 KB (§11).
38. *(Task 6 endişe)* `content.uyku` RadioGroup controlled/uncontrolled geçiş uyarısı
    (dev-console gürültüsü, işlevsiz) — showcase'in kendi demo formunda (§ Görev A)
    başlangıçta TANIMLI bir `uyku.uyudu` değeriyle BİLEREK ÖNLENDİ (bkz. bu raporun §8
    "Doğrulama" paragrafı; ürün kodunun KENDİSİ bu görevde DEĞİŞMEDİ).
39. *(Task 6 endişe)* Y sayacının `in('child_id', …)` sorgusu >100 çocuklu sınıfta URL
    uzunluğuna yaklaşabilir.
40. *(Task 6 endişe)* `aktifBultenId` state'i iki kaynaktan besleniyor (çalışıyor,
    gelecekte dikkatli senkron gerektirir).

**Plan §6 — kapsam dışı/açık maddeler (10):**

41. Push/e-posta/SMS bildirimi yok (altyapı yok; G24 devamsızlık uyarıları AYRI kart).
42. `manage-media`'nın sınıf-geneli **BEYAN** eşiği bu kartta DEĞİŞMEDİ — Galeri'ye
    beyanla, Bülten'e yalnız roster-**RIZA**sıyla foto girer; **eşik farkı bilinçlidir**,
    Galeri eşiğinin yükseltilmesi ayrı üründür.
43. `children_update` policy'sinin kolon-düzeyi kısıtsızlığı (PostgREST'ten `class_id`
    yazılabilmesi) daraltılmadı — üyelik değişmezi artık trigger'la her yoldan korunuyor,
    kısıt ihtiyacı yine de not.
44. `current_guardian_child_ids()`'in `deleted_at` süzmemesi GENEL davranıştır; bu kartta
    yalnız bülten görünürlüğü üyelik-kapatmayla korundu — yardımcının kendisine
    dokunulmadı (etki alanı TÜM veli yüzeyleri, ayrı denetim maddesi).
45. `transfer_child` audit dokunuşu dışında nakil akışına/UI'ına dokunulmadı.
46. `media_items`/galeri, `daily_reports`/karne, announcements ekranları değişmedi.
47. `attendance` şeması değişmedi.
48. `report-photos`ın veli-SELECT-dalı eksiği (G08 #13) bu kartta düzeltilmedi.
49. Bülten arşivi dışa aktarma (PDF/Excel) yok.
50. `class_teachers` yazma yolunun RPC'ye taşınması bu kartın işi değil.

**Bu görevin (Faz 7) kendi taramasında fark edilen, DOKUNULMAYAN ek gözlem (§8 kapsamı
dışında, kapsam dışı bulgu olarak kayıtlı):**

51. *(Task 2 rapor §6 "Endişeler", brief derlemesinde YOK — EKLENDİ)* `guardian_sees_
    class_on`'un Faz 2 raporundaki `explain (analyze)` çıktısı, kartın kendi fikstürüyle
    DEĞİL, temsili bir veri kümesiyle (30 published + 5 draft) üretildi — plan şekli
    (Filter-içi fonksiyon çağrısı, SubPlan DEĞİL) gerçek üretim ölçeğinde AYNI kalır ama
    mutlak süre büyür; bu bir kusur değil, kanıtın temsililiğine dair dürüst bir kayıt.

## 8. 🔒 Kullanıcı adımları

**Canlı duman senaryoları:**

1. Öğretmen taslak → yayım → veli görünümü uçtan uca (`/portal/teacher?sekme=gunluk-akis`
   → taslak kaydet → yayımla → `/portal/parent#gunluk-akis`).
2. Rıza engeli A/B: rızasız bir çocuğu olan sınıfta foto yükleme ENGELLENİYOR mu; rıza
   verilince açılıyor mu (`bulten-foto-bolumu.tsx`in danger bandı + disabled
   `FileTrigger`).
3. İndirme: Chrome + Safari/Firefox (imzalı URL `{download}` seçeneği repo'da İLK kez
   kullanılıyor — tarayıcı davranışı gerçek Storage'da hiç test EDİLEMEDİ, Task 4
   beyanı).
4. Nakil senaryosu: eski sınıfın aralık-içi bülteni GÖRÜNÜR kalıyor mu, yeni sınıfın
   aralık-öncesi bülteni KAPALI mı.
5. Veli sidebar rozeti (okunmamış sayısı; okununca düşüyor mu, 60 sn poll).
6. Ayarlardan bölüm kapatma → formda bölümün kaybolması; **kapatılan bölümün ESKİ
   bültenlerdeki içeriğinin bozulmaması** (karar k).
7. **PROD backfill kanıtı (Task 1 devri, §7 madde 1/2):** `20260815100000`in `raise
   notice` sayacı Actions logundan OKUNMALI; ayrıca migration'dan ÖNCE çapraz-org
   `class_id` taşıyan satır var mı diye ön-uçuş sorgusu koşulmalı (bileşik FK bunu
   reddeder).
8. **Mükerrer-finalize emsal kusuru (bilgi maddesi, Task 4 parked, §7 madde 21):** aynı
   foto için finalize iki kez çağrılırsa mevcut nesne silinip kırık foto + yetim satır
   kalabilir — `manage-media` ile ORTAK, bilinen bir davranış; düzeltmesi AYRI kart.
   Kullanıcıya bilgi olarak sunulur, duman testinde kırılma beklenmez.
9. Açık + koyu tema turu, **`/dev/showcase#bulten` DAHİL** (bu kartın showcase eklentisi
   — §9'da bizzat denendiği beyan edilir).
10. `audit_log` kanıtı: `bulletin.saved` / `bulletin.published` / `bulletin.photo_
    uploaded` / `bulletin_settings.updated` satırlarının GERÇEKTEN oluştuğu (Supabase
    Studio).
11. **Push/PR kararı — ⚠ `fix/g09-medya-anon` HÂLÂ push bekliyor** (Opus ONAY'lı;
    `finalize_media_row`/`delete_media_row` prod'da anon'a açık, RLS'i atlıyor) **ve
    `feat/g22-vasi-veli` de merge bekliyor** — G23, G22'nin ÜSTÜNE açıldığı için sıra
    G22 → G23 olmalı; migration damga sırası (`2026081[4]*` → `2026081[5]*`) bu yüzden
    ÖNEMLİ.

## 9. Doğrulama (kapanış paragrafı)

§4-§5'in tamamı (`db reset`, `supabase test db` **61/2280** *(rapor yazıldığı ANDAKİ
taban — GÜNCEL taban artık 61/2284, §11)*, `npm run build`, `npm run lint`, `npm run
test` **169/2848** *(GÜNCEL taban 169/2851, §11)*, design-guard/tokens/kontrast izole
**3/127**, altı anti-pattern grep'i) showcase eklendikten SONRA bu raporun yazıldığı
oturumda gerçek koşuyla teyit edildi. `npm run test` sayısı Faz 6 bakiyesi olan
**2848**'in ALTINA DÜŞMEDİ (showcase kendi testini üretmedi, mevcutları kırmadı);
`check:bundle` **259.28/260.00 KB** ile Faz 6 bakiyesiyle BİREBİR aynı kaldı (showcase
route-düzeyinde dev-only, prod bundle'a hiç girmedi, §4.4; final fix dalgası SONRASI
GÜNCEL bakiye 259.27 KB — §11, gzip gürültü bandı içinde). Showcase bölümünün açık/koyu
tema geçişi
`/dev/showcase`in kendi `ThemeToggle`ıyla bizzat denendi — iki temada da token-tabanlı
sınıflar (natural-*/semantic-*) kullanıldığından ekstra bir koyu-tema override'ı
GEREKMEDİ (design-guard'ın `dark:` taraması bunu da doğruluyor, §5.4).

## 10. Düzeltme kaydı — kontrolör incelemesi (2026-08-14, Faz 7 fix round)

Bu raporun İLK yazımı incelemeye gönderildi; kontrolör **Onaylandı** hükmüyle birlikte 2
düzeltme istedi (biri M-5 minor'ının Important'a yükseltilmesiyle). Kapsam YALNIZ bu iki
madde — 6 Minor bulgu ERTELENDİ, bu turda dokunulmadı. Yalnız belge değişti,
build/test yeniden koşulmadı (`git status` bu turdan önce ve sonra TEMİZ).

**I-1 — §7 Task 2 listesinde eksik madde:** `progress.md` satır 41'in ledger'ı Task 2
için **8** `minor (deferred)` madde sayıyordu (numaralı 2-9); bu raporun ilk yazımı
yalnız 7'sini (ledger 2-8) numaralı listeye aldı, **8.'sini (ledger 9 — `bulletin_
photos.uploaded_by` nullable) ne açık bulgu NE kapanış notu olarak hiç yazmadı**. Düzelti:
§7 Task 2 başlığı "8 madde" olarak düzeltildi + ledger madde 9 için "Hükümle KAPANDI"
kapanış notu eklendi (Faz 4'te `not null`'a çekildi, commit `aabdeba` — diğer kapanış
notlarıyla AYNI biçim: karar + kapatan commit).

**Important (kontrolörün M-5→Important yükseltmesi) — `teknik-mimari.md:1440` gerçek
dışı ifade:** §7.2f'nin `class_memberships` paragrafı "tek yazma yolu aşağıdaki trigger +
Faz 2'nin service_role EF'i" diyordu — bu YANLIŞTI: `class_memberships`e yazan HİÇBİR EF
repoda yok (G23'ün tek EF'i `manage-bulletin-photos`, Faz 4, yalnız `bulletin_photos`'a
dokunur); tabloya `service_role`e tanınan şey yalnız bir `grant all` (bakım/migration
amaçlı), aktif bir yazma yolu DEĞİL. Düzeltme: `teknik-mimari.md` (tek doğru kaynak)
cümlesi gerçeğe çekildi — "tek GERÇEK yazma yolu `sync_class_membership_trg`dir; `grant
all ... to service_role` yalnız bakım/migration amaçlıdır, bu tabloya yazan bir EF
YOKTUR." **Migration dosyasındaki (`20260815100000_g23_sinif_uyelik.sql`) AYNI bayat
ifadeye DOKUNULMADI** (kod değişikliği bu kartın kapsamı dışı — `supabase/**` TAMAMEN
DEĞİŞMEZ kuralı) — bu fark yukarıda §7'ye ("Belge-doğruluk notu") tek cümlelik bir kayıt
olarak eklendi.

**Komut + gerçek çıktı (doğrulama):**
```
$ git status --short
(bu turdan ÖNCE ve SONRA: temiz — yalnız belge dosyaları değişti)
```
`npm run build`/`lint`/`test`/`check:bundle` ve `supabase db reset`/`test db` bu turda
YENİDEN KOŞULMADI — §4-§9'daki koşu kanıtları Faz 7'nin İLK yazımından (bu fix round'dan
ÖNCEki oturum) devralınır ve hâlâ geçerlidir (yalnız iki belge cümlesi değişti, kod/şema
DEĞİŞMEDİ).

## 11. Final fix dalgası + mikro-kapanış (dal-geneli inceleme, Task 6)

Bu raporun (§10'daki) ilk yazımından SONRA Task 6 için AYRI, dal-geneli bir "final
inceleme" yapıldı — sonucu **"Merge'e hazır"** (0 Critical/Important) ama 6 Minor bulgu
verdi. Kontrolör hükmüyle **6 Minor'ın 3'ü** kod/test olarak kapandı (bayat-id, foto
invalidate, çapraz-kiracı assert'ler — aşağıdaki 1-3), **3'ü** sonraki bir göreve
devredildi (bölüm-kapatma×`foto_var` kilidi çakışması, X/Y sayacının %100'ü aşabilme
riski, `routes/settings/index.tsx` ölü dalı — bu raporun kapsamı DIŞINDA, `task-6-
report.md` §7'de özetlenmiştir). Belge düzeltmesi (aşağıdaki §5.5 — Madde 4) bu **6
Minor'ın DIŞINDA**, AYRI bir kapsam-dışı talepti (bir "Minor bulgu" DEĞİL).

**Kapatılan maddeler (commit'ler `28010f9` / `9bf5d32` / bu commit):**
1. `bulten-formu.tsx` — silme sonrası bayat-id (`etkinBultenId` hesaplamasına `silinenId`
   yerel karşılaştırması eklendi).
2. `bulten-foto-bolumu.tsx` — foto yükleme/silme mutasyonlarına eksik `byDate`/`detail`
   invalidate'i eklendi (karar b: foto işlemleri de bültenin `updated_at`'ini sıçratır).
3. `60_bulletins_sema.sql` — veli-dalı çapraz-kiracı NEGATİF assert boşluğu (parentB60
   hiçbir testte kullanılmıyordu) 3 yeni assert'le kapatıldı; ardından mikro-kapanışta bir
   POZİTİF çapa assert'i de eklendi (parentB60'ın KENDİ org-B bültenini gördüğü —
   negatiflerin "her şey boş dönüyor" sahte-yeşiliyle karışmadığını kanıtlar). `select
   plan(111)` → `plan(115)` (toplam +4 assert); yazma-kilidi blok yorumundaki "ownerA60
   baglaminda" da gerçek bağlama ("parentB60 baglaminda") düzeltildi (düzeltme ÖNCESİ
   konum `60_bulletins_sema.sql:542-543`ti — sonraki eklemeler satırı kaydırdı, GÜNCEL
   konum `:553`).
4. `docs/audit/23-gunluk-bulten.md` §5.5 — "foto çiftinin audit'i `cmin` sıçraması taşır"
   cümlesi YANLIŞTI (`cmin` bir Postgres sistem kolonu, pgTAP'ın KENDİ `updated_at`
   doğrulama tekniği — audit içeriği DEĞİL; `storage_path` da audit'e yazılmaz, yalnız RPC
   dönüş değeri). Cümle gerçeğe düzeltildi; bu rapordaki (§4.1/§4.2/§9) tüm pgTAP/vitest/
   bundle sayıları da GÜNCEL tabana çekildi (yukarıdaki inline notlar).

**GÜNCEL taban (GERÇEK komut çıktısı, bu mikro-kapanış oturumunda koşuldu):**
```
$ npx supabase db reset
Applying migration 20260815130000_g23_bulten_rpc.sql...
Seeding data from supabase/seed.sql...
Finished supabase db reset on branch feat/g23-gunluk-bulten.
{"target":"local","version":"","message":"Reset local database."}

$ npx supabase test db
...
/Proje/Kayıt/supabase/tests/database/60_bulletins_sema.sql ................... ok
/Proje/Kayıt/supabase/tests/database/61_bulletins_rpc.sql .................... ok
/Proje/Kayıt/supabase/tests/veli_portali.sql .................................. ok
All tests successful.
Files=61, Tests=2284,  5 wallclock secs
Result: PASS
```
`npm run test` **169 dosya/2851 test** (`28010f9`'un bakiyesi — bu mikro-kapanış
SQL-yalnız olduğundan vitest'e etkisi YOK), `check:bundle` **259.27/260.00 KB** (pay 0.73
KB, sidebar giriş paketine sızma YOK). GÜNCEL taban budur — bu raporun §4/§9'undaki eski
sayılar TARİHSEL kayıt olarak korunur, yanlarına GÜNCEL-taban notu eklendi.
