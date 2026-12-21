# G22 — Vasi / Veli İlişki Modeli denetim raporu

Tarih: 2026-08-14 · Dal: `feat/g22-vasi-veli` (G21 kapanışı üzerine, BASE `69baefc`) ·
Kart: `docs/gorev-kartlari/G22-vasi-veli.md` · Plan: `docs/plans/22-vasi-veli.md` ·
SDD defteri: `.superpowers/sdd/22-vasi-veli/progress.md` (yerel SDD defteri — repoya dahil değildir) · Görev kartı: Faz 6 (bu kart, Sonnet)

## 1. Özet

G22, öğrenci–yetişkin ilişkisini yeni bir tablo açmadan **mevcut `child_guardians`
tablosunu genişleterek** zenginleştirdi: yasal temsilci/bildirim/acil-sıra/not (4 kolon)
+ vasi mahkeme kaydı için ayrı bir Katman B tablosu (`guardian_court_orders`) +
`attendance.picked_up_by_contact` (onaylı kişiye teslim). Repoda **ilk deferred
constraint trigger** kalıbı (`check_guardian_invariants_trg`) COMMIT anında "tam bir
birincil + en az bir yasal temsilci" değişmezini bekçiler; `child_guardians_tek_birincil_
idx` (partial unique) aynı kuralın anlık yarısını INSERT/UPDATE anında kapatır.
`upsert_child_with_guardians`/`enroll_application`/`save_attendance` RPC'leri yeni modele
bağlandı, `manage-guardian-documents` (yeni EF, `manage-driver-documents` klonu) mahkeme
kararı belgesini yönetir, istemci katmanı (guardians-form.tsx mahkeme fieldset'i,
detail.tsx rozet/belge widget'ı, iki-gruplu teslim seçici, Acil Durum Listesi yazdırma
aracı) tamamlandı.

**Altı fazda** (Faz 1-5 + Faz 5.5 mini-görev) tamamlandı: **59 yerel commit**
(`c54d756`→`3417df7`, bkz. §3), **5 migration** dosyası (hepsi geri-alma yorumlu, 1363
satır), **2 yeni pgTAP dosyası** (57-58, 1001 satır, G21'in 1868/56 tabanına göre net
**+124 test, +2 dosya**), **1 yeni EF** yolu (`manage-guardian-documents`), toplam **47
dosya, 7016 ekleme/179 çıkarma** (`69baefc..3417df7` diffstat). Faz 6 (bu kart) showcase
bölümü + doküman güncellemeleri ekledi, ürün kodu/migration/EF/teste DOKUNMADI. Tüm
doğrulama turu (§4-§5) bu raporun yazıldığı anda **yeşil**; tek anti-pattern grep sapması
(§5.4 — bir `console.error`, kontrolör ruling'iyle KABUL EDİLDİ) ve bulgular §7-§8'de.

## 2. Karar kaydı

`teknik-mimari.md` §19'a bu kartla eklenen **14 satır** (2026-08-13/14 tarihli): plan §1'in
6 onaylı ürün kararı (2026-08-13 kullanıcı onayı — **AŞAĞIDAKİ liste plan §1'in kendisidir,
`docs/gorev-kartlari/G22-vasi-veli.md`nin ilk KURALLAR taslağı DEĞİL**; kart plandan ÖNCE
yazıldığı için bu iki metin BİREBİR AYNI değildir, kart §6'da yalnız "kabul kriterleri"
karşılaştırması için ayrıca kullanılıyor) + 8 uygulama kararı (a)-(h). Özet:

**Ürün kararları (plan §1, 1/6-6/6):** (1) **tablo stratejisi** — mevcut `child_guardians`
YERİNDE GENİŞLETİLİR, yeni `student_guardians` KURULMAZ; "mevcut verinin taşınması" bir
veri-taşıma migrasyonu değil, yerinde-genişletme + backfill assert'idir (mevcut satırlar
`relation`i zaten taşıyordu, backfill YALNIZ `is_primary=true` satırlara `is_legal_
representative=true` damgası bastı); (2) **vasi belgesi AŞAMALI ZORUNLU** — mahkeme karar
bilgileri (tarih/no/mahkeme adı) RPC girdi kapısında ZORUNLU, belge DOSYASI kayıttan HEMEN
SONRA aynı akışta istenir ama yüklenmedikçe KAYIT ENGELLENMEZ (kırmızı rozet kalır); (3)
**teslim alma seçicisi genişler** — onaylı + teslim-yetkili `child_contacts` kişileri
seçiciye eklenir, `attendance`e ayrı kolon + `save_attendance` genişletmesi; (4) **veli
adresi canlandırılır** — `guardians.address` forma + kayıt yoluna bağlanır; (5) **mahkeme
bilgileri AYRI, yalnız-yönetici tabloda (KVKK)** — karar tarihi/no/mahkeme adı/belge yolu
`child_guardians`e DEĞİL `guardian_court_orders`e konur, aynı çocuğun diğer velisi vasi
dosyasını GÖREMEZ (G21 emsali); (6) **`enroll_application` genişler** — kura kesin
kayıtta başvuru veli bilgisinden `guardians` (telefon-dedup) + `child_guardians` bağı
(`relation='diger'`, birincil+yasal temsilci) otomatik kurulur. Tam kod/satır citation'ları
`teknik-mimari.md` §19'da.

**Uygulama kararları (a)-(h):** (a) deferred constraint trigger repoda İLK örnek +
çocuk-başına advisory xact lock; (b) delete-to-zero reddi (`gecersiz_durum`, cascade
muaf); (c) audit diff'i `{child_guardian_id, cleared}` (G21 `driver.photo_updated`
emsali); (d) `address` anahtar-varlığı semantiği (guardianId satırında HER ZAMAN
gönderilir, yeni-veli satırında anahtar-yok=koru); (e) payload-içi mükerrer veli
`gecersiz_girdi` ile reddedilir; (f) birincil taşıma iki geçişte yazılır (23505 önlenir);
(g) `enroll_application` bağı `relation='diger'` + birincil+yasal temsilci; (h) teslim
seçicisinin `g:`/`c:` önekleri YALNIZ istemcide — `save_attendance` iki ayrı düz UUID
alanı okur. Tam gerekçeler `teknik-mimari.md` §19'da (2026-08-13/14 satırları).

## 3. Faz faz teslimat + commit listesi

| Faz | Commit aralığı | Özet |
|---|---|---|
| Faz 1 | `c54d756`→`3959244` (11 commit) | `child_guardians` 4 kolon + `guardian_court_orders` şeması + seed düzeltmesi + backfill + tek-birincil index + deferred trigger + pgTAP `57_vasi_veli.sql` (2 fix round) |
| Faz 2 | `f15c4e0`→`d5adfe5` (8 commit) | `upsert_child_with_guardians`/`enroll_application`/`save_attendance` RPC'leri yeni modele bağlandı, audit kataloğu genişledi, pgTAP `58_vasi_rpc.sql` (1 fix round) |
| Faz 3 | `3504e88`→`cbbc066` (2 commit) | `manage-guardian-documents` EF'i (`manage-driver-documents` klonu, Deno CI yok — satır-satır karşılaştırma + tsc taramasıyla doğrulandı) |
| Faz 4 | `e2eed01`→`30583be` (11 commit) | `guardianItemSchema` G22 alanları + `features/children/api.ts` payload sözleşmesi + `messages.ts` etiketleri (babaanne dahil) (1 fix round) |
| Faz 5 | `4d2fdae`→`128106e` (22 commit) | UI: mahkeme fieldset'i, belge yükleme widget'ı, teslim alan rozetleri, iki-gruplu teslim seçici, Acil Durum Listesi yazdırma aracı (2 fix round) |
| Faz 5.5 (mini) | `0b3534f`→`3417df7` (5 commit) | `delete_child_contact`a teslim-kaydı koruması (`kayit_referansli`, ayrı literal) — re-review kapanış gözleminden doğan ek görev (1 fix round) |
| Faz 6 | (bu kart) | Showcase `vasi-section.tsx` + `teknik-mimari.md` (3 nokta + 14 karar satırı) + bu denetim raporu |

`git diff --shortstat 69baefc 3417df7`: **47 dosya değişti, 7016 ekleme, 179 çıkarma.**
Migration'lar: 5 dosya, 1363 satır. pgTAP: 2 yeni dosya (57-58), 1001 satır.

## 4. Test kanıtları

### 4.1 pgTAP (veritabanı)

```
npx supabase db reset
...
Applying migration 20260814100000_g22_vasi_sema.sql...
Applying migration 20260814110000_g22_vasi_backfill.sql...
Applying migration 20260814120000_g22_vasi_kurallar.sql...
Applying migration 20260814130000_g22_vasi_rpc.sql...
Applying migration 20260814140000_g22_contact_silme_korumasi.sql...
Seeding data from supabase/seed.sql...
Restarting containers...
Finished supabase db reset on branch feat/g22-vasi-veli.
{"target":"local","version":"","message":"Reset local database."}
```

```
npx supabase test db
...
/Proje/Kayıt/supabase/tests/database/57_vasi_veli.sql ........................ ok
/Proje/Kayıt/supabase/tests/database/58_vasi_rpc.sql ......................... ok
/Proje/Kayıt/supabase/tests/veli_portali.sql .................................. ok
All tests successful.
Files=58, Tests=1992,  4 wallclock secs
Result: PASS
```

Dosya bazında `plan()`:

| Dosya | plan() |
|---|---|
| `57_vasi_veli.sql` | 54 |
| `58_vasi_rpc.sql` | 64 |
| **G22 toplamı** | **118** |

Faz kapanışlarındaki ara sayımlar (SDD defterinden, ledger 2026-08-13/14): **Faz 1
kapanışı → Files=57, Tests=1928** (57_vasi_veli.sql tek başına, 2 fix round sonrası) ·
**Faz 2 kapanışı → Files=58, Tests=1986 + audit-actions 4/4** (58_vasi_rpc.sql eklendi, 1
fix round sonrası). Faz 5.5/5.5b'nin `delete_child_contact` koruması testleri AYNI
`58_vasi_rpc.sql`ye eklendi (dosya sayısı sabit kaldı, plan() 58'den bugünkü 64'e çıktı).
G21'in 1868/56 tabanına göre bu raporun yazıldığı andaki net fark: **+124 test, +2
dosya** (1868+124=1992, 56+2=58 — canlı koşuyla birebir).

### 4.2 vitest (frontend)

```
npm run test
 Test Files  163 passed (163)
      Tests  2679 passed (2679)
   Duration  44.55s
```

Faz 5.5b kapanışının (`3417df7`) bakiyesiyle (2679/163) BİREBİR aynı — Faz 6'nın showcase
eklentisi kendi testini üretmedi, mevcutları kırmadı (G20/G21 raporlarındaki AYNI kalıp).
`design-guard`/`tokens`/`kontrast` ayrıca izole doğrulandı:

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
✓ built in 654ms
(büyük-chunk UYARISI var, hata YOK — exceljs.min 929.90 kB, G19'dan beri bilinen borç)
```

## 5. Anti-pattern kanıtları

### 5.1 `anon` grant/revoke (G22 migration'ları, `2026081[4]*.sql`)

```
Select-String equivalent: grep -rn "to anon" supabase/migrations/2026081[4]*.sql
```
Çıktı: **(boş — sıfır eşleşme.)**

```
grep -rn "from anon" supabase/migrations/2026081[4]*.sql
```
Çıktı (4 eşleşme, hepsi `revoke execute ... from anon`):
```
20260814130000_g22_vasi_rpc.sql:427: revoke execute on function public.upsert_child_with_guardians(jsonb) from anon;
20260814130000_g22_vasi_rpc.sql:631: revoke execute on function public.enroll_application(jsonb) from anon;
20260814130000_g22_vasi_rpc.sql:805: revoke execute on function public.save_attendance(jsonb) from anon;
20260814140000_g22_contact_silme_korumasi.sql:115: revoke execute on function public.delete_child_contact(uuid, uuid) from anon;
```
`to anon` **sıfır**, `from anon` **4** (üç RPC create-or-replace ettiği için `revoke`
yeniden yazıldı — tablo grant'ları `20260814100000`de zaten `revoke all ... from public,
anon` ile başlıyor, §7.2e) — G09'un canlıdaki kritik bulgusunun G22'de TEKRARLANMADIĞININ
kanıtı.

### 5.2 `court_decision_*` kolonları — YALNIZ `guardian_court_orders`

```
grep -n "court_decision_" supabase/migrations/2026081[4]*.sql
```
Çıktı (özet): `20260814100000_g22_vasi_sema.sql:86-92` (`guardian_court_orders`
CREATE TABLE bloğu — `court_decision_date`/`court_decision_no` kolon tanımları + CHECK) +
`20260814130000_g22_vasi_rpc.sql`de RPC gövdesi içinde `v_g->>'court_decision_no'` /
`(v_g->>'court_decision_date')::date` okumaları (jsonb payload alanı, kolon DEĞİL) +
`guardian_court_orders` tablosuna INSERT/UPSERT satırları. **`child_guardians`ın kendi
ALTER TABLE bloğunda (satır 44-50) court_decision_* HİÇ GEÇMİYOR** — yalnız
`is_legal_representative`/`receives_notifications`/`emergency_priority`/`notes` eklendi
(§7.2e'deki tam blok alıntısı bunu doğrular).

### 5.3 `guardians.national_id`/`occupation` — yeni yazma yolu AÇILMADI

```
grep -n "national_id\|occupation" supabase/migrations/2026081[4]*.sql
```
Çıktı: **(boş — sıfır eşleşme.)** G22 hiçbir migration'da bu iki koloni okumaz/yazmaz —
task-1-brief'in "Anti-pattern / YAPMA" listesindeki açık yasak korundu.

### 5.4 `console.*` yeni kodda

```
grep -rn "console\." apps/web/src/features/children/*.ts apps/web/src/features/children/components/*.tsx apps/web/src/features/attendance/*.ts apps/web/src/features/attendance/components/*.tsx supabase/functions/manage-guardian-documents/*.ts supabase/functions/manage-child/*.ts
```
Çıktı (**1 eşleşme** — grep tam sıfır değil, aşağıda değerlendirildi):
```
supabase/functions/manage-guardian-documents/index.ts:430:
  console.error('manage-guardian-documents finalize: eski dosya silme basarisiz (yetim nesne)', removeOldError);
```
**Değerlendirme — KABUL EDİLDİ (kontrolör ruling'i, 2026-08-14 fix round 1):** Bu satır
`manage-driver-documents`ın (G21 klon emsali) DEĞİL, `manage-media/index.ts:550`nin AYNI
kalıbının tekrarıdır (`console.error('manage-media delete: storage.remove basarisiz
(yetim nesne, DB satiri zaten silindi)', removeError)`) — best-effort storage temizliği
başarısız olduğunda (DB satırı/audit ZATEN yazıldı, storage silme yalnız "atomik yazı
önce, storage silme best-effort sonra" ilkesinin başarısız dalı) yetim nesneyi GÖRÜNÜR
kılan, EF'in KENDİ sunucu-taraflı (Deno, tarayıcıya hiç ulaşmaz) log satırıdır — istemci
konsoluna hiçbir zaman sızmaz, gizli bir hatayı saklamaz. **Anti-pattern kuralının
hedefi istemci kodudur** (tarayıcı konsoluna sızan/unutulmuş debug çıktısı) — bu satır
sunucu-taraflı, precedented, bilinçli bir EF temizlik-günlüğüdür, kuralın kapsadığı
ihlal TÜRÜNDEN DEĞİLDİR. Kapanmış bulgu — DÜZELTME GEREKMEZ (ve yapılmadı: EF değişikliği
zaten bu görevin kapsamı dışıydı).

### 5.5 Yeni bileşenlerde `dark:`/ham hex/`w-[`

```
grep -rn "dark:|#[0-9a-fA-F]{6}|w-\[" apps/web/src/routes/dev/showcase/vasi-section.tsx
  apps/web/src/features/children/components/guardians-form.tsx
  apps/web/src/features/children/components/vasi-belge-widget.tsx
  apps/web/src/features/children/components/vasi-belge-adimi-dialog.tsx
```
Çıktı: **(boş — sıfır eşleşme.)** `design-guard.test.ts`nin `src/**` TAM taraması da
(§4.2, izole koşu) bunu bağımsız doğruluyor (127/127 yeşil, showcase dahil).

### 5.6 Audit diff'lerinde kişisel veri yok

```
grep -n "diff:" supabase/functions/manage-guardian-documents/index.ts
```
Çıktı:
```
419:    diff: { child_guardian_id: parsed.childGuardianId, cleared: false },
500:    diff: { child_guardian_id: parsed.childGuardianId, cleared: true },
```
İki satır da YALNIZ `child_guardian_id` + `cleared` taşıyor — dosya yolu, kişi adı,
mahkeme kararı bilgisi (tarih/no/mahkeme adı) audit'e HİÇ girmiyor (§19 karar (c)).

## 6. Kabul kriterleri kanıt turu

Kaynak: `docs/gorev-kartlari/G22-vasi-veli.md` KABUL KRİTERLERİ (8 satır, kartın kendi
lafzı) ↔ plan §3'ün Faz 6 kabul-kriterleri eşleme tablosu (controller-onaylı eşleme,
2026-08-14 fix round). Sağ sütun ikisini de yansıtır: kart maddesi + plan'ın hangi karara
eşlediği + gerçek kanıt.

| # | Kart kriteri | Plan §3 eşlemesi | Kanıt yeri |
|---|---|---|---|
| 1 | Öğrenciye birden fazla ilgili eklenebiliyor | Mevcut N:N model + form | `child_guardians` many-to-many (değişmedi) + `guardians-form.tsx`teki `useFieldArray`/"Veli Ekle" (`append(bosVeli(...))`) + pgTAP `57_vasi_veli.sql` çoklu-bağ fikstürleri |
| 2 | İlişki tipi ve yetkiler ayrı ayrı ayarlanabiliyor | Yeni kolonlar + form alanları | `RELATIONS` (7 değer, `babaanne` YENİ — `packages/shared/src/children.ts:10`) + `child_guardians`in 4 yeni kolonu (`is_legal_representative`/`receives_notifications`/`emergency_priority`/`notes`, §7.2e) + `guardians-form.tsx` ilgili Checkbox/Input alanları |
| 3 | Vasi kaydında mahkeme kararı belgesi zorunlu | Metadata kapısı + EF + rozet/yükleme (**karar 2: AŞAMALI zorunlu**, §19 ürün kararı 2/6) | Üç alan (`courtDecisionDate`/`courtDecisionNo`/`courtName`) `@shared/children`in `superRefine` kapısı + RPC girdi kapısıyla (`20260814130000_g22_vasi_rpc.sql:218-228`) kayıt anında zorunlu; belge DOSYASI `manage-guardian-documents` EF'i + `vasi-belge-adimi-dialog.tsx` ile kayıt-sonrası akışta yüklenir; `routes/children/detail.tsx:919`teki "Mahkeme kararı eksik" `Badge tone="danger"` belge yüklenene dek kalır — kayıt HİÇBİR AŞAMADA ENGELLENMEZ |
| 4 | Birincil ilgili kuralı veritabanı seviyesinde korunuyor | Partial unique + deferred constraint trigger + pgTAP (`set constraints immediate` kanıtlı) | `child_guardians_tek_birincil_idx` (partial unique) + `check_guardian_invariants_trg` (deferred, `20260814120000_g22_vasi_kurallar.sql`) + pgTAP `57_vasi_veli.sql`in `throws_ok` 23505/`gecersiz_durum` assert'leri VE mutlu-yol deferred senaryosunun `set constraints check_guardian_invariants_trg immediate` SONRASI `lives_ok` ile kanıtlanması |
| 5 | Mevcut veli kayıtları kayıpsız taşındı (satır sayısı doğrulandı) | **Taşıma YOK** (§19 ürün kararı 1/6 — tablo yerinde genişletildi), backfill sayım raporu + assert'ler | `20260814110000_g22_vasi_backfill.sql`teki iki `raise exception` assert'i (çift-birincil/birincilsiz bağ varsa DUR, satırları mesajda listeler) + backfill sonrası `raise notice` sayım raporu (güncellenen satır + toplam bağ + bağsız çocuk sayısı, satır 75-85) |
| 6 | Veli paneli birden fazla çocuk destekliyor | **ZATEN VAR** (`cocuk-secici.tsx` kanıtı + mevcut testler yeşil) | `features/parent-portal/components/cocuk-secici.tsx` (çocuk seçici, G22 ÖNCESİNDEN var) — `apps/web/tests/routes/parent-portal.test.tsx` G22 boyunca YEŞİL kaldı (§4.2'nin 163/2679 tam koşusuna dahil); G22 bu yeteneğe DOKUNMADI |
| 7 | RLS: bir veli başka öğrencinin verisini göremiyor (test edildi) | Mevcut policy'ler değişmedi + 09/57 regresyon + `guardian_court_orders` veli-negatifi | `guardian_court_orders_select` policy'si (yalnız `org.admin`, §7.2e) + `child_guardians`in DEĞİŞMEYEN mevcut RLS'i + `09_children.sql` (mevcut veli-izolasyon testleri G22 boyunca YEŞİL kaldı, §4.1) + pgTAP `57_vasi_veli.sql`/`58_vasi_rpc.sql`in iki-org negatif izolasyon testleri (org2 admin'i org1 satırını GÖREMEZ, parent hiçbir satırı göremez) |
| 8 | `npm run build` hatasız | Kapanış koşusu | §4.3 — `✓ built in 654ms`, hata yok |

## 7. Kapsam dışı bulgular

SDD defterinden (Task 1-5.5b fix round'ları + re-review'lar) devreden, bu görevde
DOKUNULMAYAN maddeler:

- **(a)** pgTAP `not valid`+`validate` deseni kullanılmadı — veri hacmi küçük olduğundan
  gerekli görülmedi (Task 1 minor, deferred).
- **(b)** Backfill'in veri değişikliği (`is_legal_representative` toplu güncellemesi)
  doğal olarak geri alınamaz — migration başlığındaki GERİ ALMA yorumu bunu dürüstçe
  söylüyor, davranış BİLİNÇLİ.
- **(c)** Mükerrer-veli tespit kapısında (§19 (e)) bozuk `guardianId` ham `22P02`
  sızdırabilir — erken `uuid` cast yerine metin-üzerinden `group by` ucuz bir çözüm
  olurdu, ileriki iş (Task 2 minor).
- **(d)** Dar mükerrer kalıntısı: `guardianId`li bir öğe + AYNI kişinin KAYITLI
  telefonunu taşıyan `guardianId`siz bir öğe hâlâ tek bağa çöker (çözünürlük-sonrası
  kontrol gerektirir, dar senaryo, Task 2 minor).
- **(e)** `notes`/`address` uzunluk kapıları RPC'de `trim()`siz `length()` kullanıyor —
  yalnız boşluk karakterlerinden oluşan bir değer sınırı yanlış hesaplayabilir (Task 2
  minor, aksiyonsuz kayıt).
- **(f)** `58_vasi_rpc.sql`ye ileride bir upsert-**UPDATE** testi eklenecekse: dosyanın
  402-414. satırlarındaki yorum "test 22'den itibaren IMMEDIATE kipte kalınıyor" der,
  ama dosyanın GERÇEK sonunda (Faz 5.5b'nin `kayit_referansli` bölümü, satır ~560+) bu
  konuya özel bir uyarı YOK. IMMEDIATE kipte birincil taşımanın (§19 (f)) İKİ GEÇİŞ
  gerektirdiği (tek adımlı bir DB-seviyesi UPDATE ile simüle EDİLEMEZ, `child_guardians_
  tek_birincil_idx` anında patlar) gelecekteki test yazarına burada AÇIKÇA hatırlatılmalı
  — bu raporun kaydı bu uyarının YERİNİ TUTAR, dosyaya dokunulmadı (kapsam dışı).
- **(g)** Belge SİLME audit'i (`cleared: true`) satır guardian_court_orders'ta HİÇ
  eşleşmese de (örn. zaten `document_path is null`) yazılır — `manage-driver-documents`
  EF emsaliyle birebir, bilinçli tutarlılık tercih edildi (Task 3, deferred).
- **(h)** `features/official-letter/messages.ts:125`teki `YAKINLIK_ETIKETLERI` hâlâ
  `Record<string,string>` tipinde — `children/messages.ts:CHILDREN_METIN.yakinlik`in
  (kendisi `as const` ile literal-tipli, `@shared/children`e yeni bir `Relation` üyesi
  eklenince derleyici eksik anahtarı YAKALAR) ELLE SENKRON tutulan İKİNCİ kopyası; dosya
  başındaki kendi yorumu bunu zaten itiraf ediyor ("ELLE senkron tutulmalı"). Kalıcı çözüm
  `Record<Relation, string>`e geçiş (derleyici artık eksik anahtarı da YAKALAR) — ileriki
  görev (Task 4 minor). NOT: `detail.tsx:VELI_ROZET_SINIFLARI` bu bulguya DAHİL DEĞİL —
  o bir yakınlık haritası değil, `as const` guardian-ATTRIBUTE (birincil/teslimAlabilir/
  acilKisi/yasalTemsilci) → Badge-tonu eşlemesidir, `Relation` tipiyle ilgisi yoktur.
- **(i)** `manage-guardian-documents`in finalize'ındaki iki farklı 404 nedeni (yüklenen
  nesne yok / `guardian_court_orders` satırı yok) istemcide TEK mesaja düşer
  (`belge.bulunamadi`) — brief AYNEN, bilinçli sadeleştirme (Task 3).
- **(k)** Eski RLS üslubu (`guardians`/`child_guardians` policy'leri G20-öncesi
  yazılmış) — çalışıyor, G22 kapsamında YENİDEN YAZILMADI.
- **(l)** `guardians.national_id`/`occupation` ölü kolonlarının kaderi (kullanılmıyor,
  silinmedi) → G26'ya devredildi.
- **(m)** Hiç bağı olmayan MEVCUT çocuklar (kura verisi gibi DML görmeyen satırlar):
  `check_guardian_invariants_trg` bu satırlara HİÇ dokunmaz (bağ kümesi boşsa kural
  devre dışı, §7.2e). Backfill migration'ının `raise notice` sayım raporu bu sayıyı
  yerelde raporlar; PROD ön-sayım sorgusu 🔒 kullanıcı adımına devredildi (§8, madde 10).
- **(n)** Tebligat/resmî yazıda ÇOKLU-alıcı seçim UI'ı istenirse ayrı bir kart — G22
  şimdilik tek alıcı (yasal temsilci önceliği) ile sınırlı.
- **(o)** `child_contacts` ↔ `child_guardians` kavramsal birleştirmesi (ikisi de "bir
  çocukla ilişkili yetişkin" ama farklı tablolar/RLS/yetki setleri) ayrı bir ürün kararı
  gerektirir — G22 kapsamında BİRLEŞTİRİLMEDİ.
- **(p)** Bildirim GÖNDERİMİ (kartın "Bildirim gönderimi: kime gideceği bildirim_alir_mi
  alanına göre belirlenir" ETKİLENEN YERLER maddesi) G24'e ertelendi — `receives_
  notifications` kolonu VAR ve okunabilir durumda, gönderim mantığı bu görevde
  YAZILMADI (kartın kendi "YAPMA" bölümü ile tutarlı).
- **(q)** Ters yönlü dar yarış: `save_attendance`in contact guard'ı `child_contacts`
  satırını okuduktan HEMEN SONRA eş zamanlı bir silme commit ederse, insert tarafı ham
  `23503` alabilir (fazlar-arası mevcut bir hardening kalemi, Task 5.5 minor).
- **(r)** Contact silme koruması (`kayit_referansli`, Faz 5.5): teslim kaydında geçen
  bir `child_contact` silinemez; "Teslim Alabilir"i KAPATMAK önceki kaydı silmeyi
  SERBEST BIRAKMAZ — bilinçli (kayıt bütünlüğü, geçmiş yoklama kaydı anlamlı kalmalı).
- **(s)** Yoklama geçmişinde `—` (em-dash) hem "bilinmiyor" hem "kimse teslim almadı"
  anlamında kullanılıyor — mevcut veli-gösterim davranışıyla TUTARLI, G22 bunu
  DEĞİŞTİRMEDİ.
- **(t)** Acil Durum Listesi yazdırma tetikleyicisi açıkken kısa bir Ctrl+P boş-sayfa
  penceresi (`print.ts`in fix-öncesi davranışından kalıntı, dar bir zaman penceresi,
  Task 5 minor, deferred).
- **(u)** (final-fix dalgası, Item B — ürün şeffaflığı) `notes` kolonu (§7.2e)
  `child_guardians_select` RLS policy'sinin (SATIR bazlı, KOLON bazlı DEĞİL) altında
  çocuğun HERHANGİ BİR velisine görünür — `guardian_court_orders`ın (§19 ürün kararı
  5/6, TEK dal `org.admin`) aksine `notes` için AYRI bir kısıtlama YOK. Bu final-fix
  dalgasında bilinçli bir ürün kararı olarak BIRAKILDI (kısıtlanmadı) — yalnız
  görünürlük gerçeği artık AÇIKÇA gösteriliyor (form ipucu:
  `messages.ts:veliler.alanlar.notes.aciklama` + detay kartı: `routes/children/
  detail.tsx`teki `guardian.notes` satırı). Personele özel (diğer velilerden gizli)
  bir not ihtiyacı doğarsa bu AYRI bir görev kartı gerektirir (yeni kolon/tablo +
  `guardian_court_orders`ın TEK-dal RLS emsali) — G22 kapsamında YAPILMADI.
- **(v)** (final-fix dalgası, Item E — cascade sırası tesadüfü) `delete from children`
  cascade zincirinde `attendance` satırları `child_contacts`tan ÖNCE gider — bu yalnız
  FK'lerin migration'lardaki TANIM SIRASININ bir sonucu (Postgres cascade sırası
  garantili bir sözleşme DEĞİL, tanım sırasını izler). `attendance.picked_up_by_
  contact`ın NO ACTION FK'sinin bugünkü "güvenliği" (hard-delete yolunda ham `23503`
  YERİNE cascade'in önce attendance'ı temizlemesi) bu yüzden TESADÜFİ — `children`e
  gerçek bir hard-delete yolu (arşivleme DEĞİL, GERÇEK DELETE) eklenirse bu sıra
  varsayımı YENİDEN doğrulanmalı.
- **(w)** (final-fix dalgası, Item E — AB-BA kilidinin kapsam sınırı)
  `check_guardian_invariants_trg`in AB-BA advisory-lock sıralaması (`least`/
  `greatest`, `20260814120000_g22_vasi_kurallar.sql:97`) yalnız TEK bir satırın
  OLD/NEW `child_id` ÇİFTİNİ sıralı kilitler. Aynı transaction içinde BİRDEN FAZLA
  çocuğun bağını taşıyan (bugün repoda YOK, gelecekte olası) bir toplu-yazıcı için
  satırlar ARASI bir sıralama garantisi YOKTUR — böyle bir yazıcı eklenirse ham
  `40P01` (deadlock_detected) penceresi YENİDEN AÇILABİLİR; bugünkü tek-satır
  taşıma senaryosu (Faz 2'nin İKİ GEÇİŞ birincil taşıması dahil) bu riskin DIŞINDA.

## 8. 🔒 Kullanıcı adımları

**Canlı duman senaryoları:**

1. Veli ekle/düzenle — yasal temsilci + adres + not alanlarıyla (`/children` → öğrenci
   formu → Veliler bölümü).
2. Vasi kaydı: mahkeme alanları zorunluluğu (relation='Vasi' seçilince fieldset açılır)
   + belge yükleme/görüntüleme/silme (`vasi-belge-adimi-dialog.tsx` + öğrenci detayı
   Veliler sekmesi) + "Mahkeme kararı eksik" rozetinin belge yüklenince KAYBOLDUĞU.
3. `guardian_court_orders` ters-embed canlı şekli teyidi (Faz 4 devri — kod artık
   şekil-bağımsız normalize ediyor, bu yalnız bir teyit formalitesi, davranışı
   ETKİLEMİYOR).
4. Resmî yazı/tebligat alıcısının yasal temsilci olduğunun doğrulanması
   (`resmi-yazi-modal.tsx`).
5. Teslim seçici iki grup (Veliler/Onaylı Kişiler) + onaylı kişiyle teslim kaydı
   (`/attendance` → çocuk satırı → Detay → "Teslim Alan Veli").
6. Acil durum listesi yazdırma (sınıf filtresiyle, `/children` araç çubuğu).
7. Kura kesin kayıt → veli bağı otomatik kuruldu mu (Supabase Studio'da `child_
   guardians` kontrolü — `enroll_application`in `relation='diger'` + birincil + yasal
   temsilci bağı, §19 (g)).
8. `audit_log`da `child_guardian.court_document_updated` satırının GERÇEKTEN oluştuğu
   (`cleared:false` yükleme, `cleared:true` silme).
9. Açık + koyu tema turu, `/dev/showcase#vasi` DAHİL (bu kartın showcase eklentisi).
10. PROD backfill ön-sayımı: çift-birincil / bağlı-birincilsiz / bağsız çocuk sayıları
    — yerel `20260814110000_g22_vasi_backfill.sql`in `raise notice` çıktısı yalnız
    YEREL DB'yi raporladı; PROD'a migration uygulanmadan önce AYNI üç sayının PROD'da
    da makul olduğunu doğrulayan bir ön-sayım sorgusu (`select count(*) from children c
    where not exists (select 1 from child_guardians g where g.child_id=c.id)` ve
    benzerleri) kullanıcı tarafından çalıştırılmalı.
11. Push/PR kararı — **⚠ `fix/g09-medya-anon` HÂLÂ push bekliyor** (Opus ONAY'lı,
    damga-sırası notu hafızada); **G22 dalı push edilmeden önce bu HATIRLANMALI**
    (finalize_media_row/delete_media_row prod'da anon'a açık, RLS'i atlıyor — G20/G21
    raporlarından devreden, hâlâ kapanmamış kritik bulgu).
12. `notes` görünürlüğü ürün onayı — kısıtlanacaksa ayrı kart: `child_guardians.notes`
    kolonu bugün (satır-bazlı RLS altında) çocuğun TÜM velilerine görünür (§7 madde
    (u)); final-fix dalgası bu gerçeği yalnız AÇIKÇA GÖSTERDİ (form ipucu + detay
    kartı), davranışı KISITLAMADI. Bu görünürlük DÜZEYİ ürünsel bir onay bekliyor —
    "yalnız personele özel not" isteniyorsa AYRI bir görev kartı gerekir.

---

**Doğrulama:** §4-§5'in tamamı (db reset, `supabase test db` 58/1992, `npm run build`,
`npm run lint`, `npm run test` 163/2679, design-guard/tokens/kontrast izole 3/127, altı
anti-pattern grep'i) showcase eklendikten SONRA bu raporun yazıldığı oturumda gerçek
koşuyla teyit edildi. `npm run test` sayısı Faz 5.5b'nin bakiyesi olan 2679'un ALTINA
düşmedi (showcase kendi testini üretmedi, mevcutları kırmadı).
