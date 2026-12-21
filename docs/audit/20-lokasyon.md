# G20 — Kampüs (çok lokasyonlu yapı) denetim raporu

Tarih: 2026-08-12 · Dal: `feat/g20-lokasyon` (g19 kapanışı `e9efeb8` üzerine) ·
Plan: `docs/plans/20-lokasyon.md` · Görev kartı: `docs/gorev-kartlari/G20-lokasyon.md`

## 1. Özet

G20, tek-kampüslü okul modelini **Kurum → Kampüs → Sınıf** üç katmanına genişletti:
yeni `locations`/`user_locations` şeması, 19 tabloya yayılan `location_id` kolonu,
44 RLS policy'sinin lokasyon koşuluyla sertleştirilmesi, yazma/okuma RPC'lerinin
lokasyon damgası ve yetki kapısı, öğrenci nakil akışı, topbar kampüs seçicisi,
Ayarlar > Kampüsler yönetim ekranı, 6 ana listenin (öğrenci/sınıf/personel/aidat/
sağlık/servis) kampüs filtresi ve kolonu, dashboard/finans/sağlık kırılım görünümleri
ve resmi çıktıların (rapor/tutanak/Excel/PDF/resmi yazı) kampüs üst bilgisi olmak üzere
**6 fazda** (Faz 1-6) tamamlandı. Faz 6 kapanışında ayrıca resmi yazı çıktısının
kampüs etiketi beslemesi eksikti — bu **ön adım** olarak ayrı commit'te düzeltildi.

Toplam **25 yerel commit** (`7ef35fe`→`e1a0cb6`, bkz. §3), **10 migration** dosyası
(hepsi geri-alma yorumlu), **8 yeni pgTAP dosyası** (45-52, 240 yeni test) + 1
mevcut dosyanın (`43_role_can.sql`, erken bir G20 fazında) 4 test büyümesi, **1 yeni
vitest assert**. Tüm doğrulama turu (F1-F3) ve tam koşu zinciri (F2) bu raporun
yazıldığı anda **yeşil**; bulgular ve devir kalemleri §5-§6'da.

## 2. Karar kaydı

### 2.1 Kartın 6 sorusu (kullanıcıyla 2026-08-11'de cevaplandı — `docs/plans/20-lokasyon.md:9-31`)

1. **Mevcut "şube" kavramı yok** — repoda kurum şubesi hiç yoktu, "şube" kelimesi
   şimdiye dek yalnız sınıfı ifade ediyordu; lokasyon tamamen yeni bir katman.
2. **Hiyerarşi:** Kurum → Lokasyon → Sınıf (kartın b seçeneği) — ayrı bir "şube"
   katmanı eklenmedi.
3. **Personel çoklu lokasyon EVET** — `user_locations` bağlantı tablosuyla bir
   personel birden çok kampüse atanabilir.
4. **Öğrenci nakli EVET** — çocuğun güncel `location_id`'si güncellenir; nakilden
   önceki geçmiş kayıtlar (yoklama/fatura/ödeme/günlük rapor vb.) eski kampüs
   damgasını korur, nakil `audit_log`'a işlenir.
5. **Yönetici kapsamı — yeni rol YOK.** `owner` her zaman tüm lokasyonları görür;
   `admin`, `user_locations` atamasıyla sınırlıdır (tüm kampüslere de atanabilir).
   "Kampüs yöneticisi" = tek kampüse atanmış bir admin, ayrı bir rol değil.
6. **Muhasebe kapsamı:** Finans verisi (`fee_plans`/`invoices`/`payments`/`expenses`)
   lokasyon damgalıdır; `accounting` rolü kendi `user_locations` atamasına göre
   çalışır (merkezi muhasebeci → tüm kampüsler, kampüs muhasebecisi → tek kampüs);
   raporlar lokasyon filtresi + yetkili kullanıcılar için konsolide görünüm sunar.

### 2.2 Faz 2 uygulama ekleri (`docs/plans/20-lokasyon.md:281-301`)

- **S1** — org kuruluşunda `org_default_location` (AFTER INSERT) tetikleyicisi
  otomatik "Merkez" kampüsü açar (veri değeri, arayüz metni değil).
- **S2** — `set_location_id_default()` (BEFORE INSERT, Katman A'nın 19 tablosunda)
  yeni satırın kampüsünü ilgili çocuk/sınıf/org'un tek aktif kampüsünden türetir.
- **S3** — `45_locations.sql` pgTAP fikstürü kendi 2-kampüslü kurgusunu kurarken
  S1'in otomatik "Merkez" kampüsünü siler (test izolasyonu için bilinçli).

### 2.3 Faz 3 (`docs/plans/20-lokasyon.md:302-334`)

Faz 3, RLS'i atlayan tekil-satır UPDATE/DELETE RPC'lerinin (SECURITY DEFINER)
hedef satırın lokasyonunu doğrulamadığı bir yetki açığını kapattı (3 RPC'de
konumsal-imzalı düzeltme). Alt kararlar:
- **S4** — MEB takvimi kurum geneli ortak kabul edildi: `events_select`
  policy'si `meb_key` etiketli satırları lokasyon filtresinden muaf tutar
  (`20260812120000_g20_lokasyon_rpc_damga.sql`).
- **S5** — 7 rapor RPC'si `current_location_ids` tabanlı okuma filtresi kazandı
  (`20260812130000_g20_lokasyon_okuma.sql`).
- **D1** — nakilde `class_id` ile birlikte `service_route_id` da null'lanır
  (Fable onayı 2026-08-12).
- Kapsam dışı bulgu: `upsert_child_with_guardians`'ın UPDATE modu `class_id`'yi
  koşulsuz üzerine yazıyor — jsonb anahtarı eksikse sınıf bağlantısını sessizce
  null'lar (veri kaybı riski, G20-dışı → §5 devir listesi).

### 2.4 Faz 4 (`docs/plans/20-lokasyon.md:335-352`)

- Ürün dili **"Kampüs"** — kullanıcı kararı; kod/DB adlandırması (`location`)
  değişmedi, arayüzde "Şube" hiç kullanılmadı; `events.location` alanı ekranda
  "Etkinlik yeri" olarak kalır (kampüsle karıştırılmasın diye).
- **Son-aktif-kampüs DB sigortası** — Fable onaylı BEFORE UPDATE tetikleyicisi,
  bir organizasyonun son aktif kampüsünün pasifleştirilmesini `son_aktif_kampus`
  hata koduyla engeller (`20260812160000_g20_son_aktif_kampus.sql`,
  pgTAP `51_kampus_koruma.sql`).

### 2.5 Faz 5 (`docs/plans/20-lokasyon.md:353-390`)

- **K1** — `v_dashboard_stats` DEĞİŞMEDİ; yeni katmanlı `v_dashboard_stats_by_location`
  view'ı eklendi (dashboard/finans/sağlık kırılımı bunun üzerinden okur).
- **K2** — Faz 4'ün koruma testinden ayrı, izole yeni pgTAP dosyası
  `52_kampus_parametre.sql`.
- **K3** — finans kırılımı istemci tarafında `useQueries` ile toplanır; oranlar
  (`formatTutar` vb.) kampüsler arası TOPLANAMAZ, RPC şekli değişmedi.
- **K4** — `get_development_stats` RPC'sine `p_location` parametresi EKLENMEDİ.
- Kampüs kolonu kapsamı yalnız 6 ana liste; Excel/PDF derinliği yalnız üst bilgi
  (satır bazlı kampüs kolonu bilinçli olarak eklenmedi — plandaki bir cümleden
  bilinçli sapma).

### 2.6 Faz 6 — bu kart

Kapsam dışı bulunan/ertelenen kalemler §5'te (devir listesi); üründe hiçbir yeni
karar alınmadı, yalnız doğrulama + rapor + ön adım (resmi yazı düzeltmesi) yapıldı.

## 3. Faz faz teslimat + commit listesi

`git log --oneline --reverse e9efeb8..HEAD` (25 commit, eskiden yeniye):

| Commit | Özet |
|---|---|
| `7ef35fe` | docs(plan): G20 çok lokasyonlu yapı uygulama planı eklendi |
| `9ddfbcd` | feat(lokasyon): locations ve user_locations şeması + current_location_ids yardımcısı |
| `975420f` | feat(lokasyon): locations.manage izni matrise eklendi (→ `43_role_can.sql` 12→16 test) |
| `f06654f` | test(lokasyon): 45_locations pgTAP düzeltmeleri (transaction saati + CTE kalıbı) |
| `1cd96de` | docs(plan): Faz 2 uygulama ekleri karar kaydı (S1/S2/S3 + devirler) |
| `01a77e4` | feat(lokasyon): 19 tabloya location_id kolonu + backfill + varsayılan doldurma |
| `ea73fc3` | feat(lokasyon): 44 RLS policy'sine lokasyon koşulu + çapraz lokasyon testleri |
| `63a160a` | fix(lokasyon): 46 kura fikstürü dönem tekilliği + eksik atama savunması |
| `b1b7d09` | docs(plan): Faz 3 karar kaydı (3a/3b/3c bölünmesi, yetki kapısı, MEB kararı) |
| `ec379ec` | feat(lokasyon): yazma RPC'lerine location_id damgası ve damga yetki kapısı |
| `c7cebf9` | feat(lokasyon): okuma RPC'lerine lokasyon filtresi (S5) |
| `7b130d2` | feat(lokasyon): mutasyon RPC'lerine hedef satır lokasyon yetki kapısı |
| `10a5528` | docs(plan): Faz 3c D1 kararı (nakilde service_route_id) + 3b kapsam dışı bulgu |
| `01b974a` | feat(lokasyon): transfer_child nakil RPC'si ve sınıf-öğretmen lokasyon kuralı |
| `a44fece` | fix(lokasyon): user_can_access_location çağıran kapısı |
| `d851170` | docs(plan): Faz 4 karar kaydı (Kampüs dili, sekme sırası, DB sigortası) |
| `9737609` | feat(kampus): kampüs bağlamı ve topbar seçicisi |
| `0dd487b` | feat(kampus): Ayarlar > Kampüsler sekmesi ve son aktif kampüs sigortası |
| `0b38c18` | feat(kampus): nakil eylemi, sınıf formu kampüs alanı ve hata eşlemesi |
| `65f6265` | docs(plan): Faz 5 karar kaydı (DB bloğu, 6 liste, çıktı üst bilgisi) |
| `1d7a89f` | docs(plan): Faz 5 K1-K4 kararları işlendi |
| `77d2b88` | feat(kampus): seçili kampüs tüm liste sorgularına yayıldı |
| `a61c615` | feat(kampus): kampüs kırılımı — dashboard/finans/sağlık view ve RPC |
| `301162f` | feat(kampus): çıktı üst bilgisine kampüs etiketi eklendi |
| `e1a0cb6` | fix(kampus): resmi yazı çıktısına kampüs üst bilgisi bağlandı (Faz 6 ön adım) |

## 4. Test kanıtları

### 4.1 pgTAP (veritabanı)

Bu rapor kartında verilen **"1526 → 1677"** tarihsel taban rakamı, `git show`/
`git ls-tree` ile pre-G20 kapanış commit'i `e9efeb8`'deki **45 dosyanın**
`plan(N)` değerleri tek tek toplanarak bağımsız doğrulandı ve **1433** çıktı
(1526 değil — kartın bu rakamı güncel değildi, rapor gereği "kesinleşmemiş
şeyi kesinmiş gibi yazmama" ilkesiyle düzeltilmiş rakam kullanılıyor):

```
dosya sayisi: 45  toplam plan: 1433
```

8 yeni G20 dosyasının (45-52) kendi `plan()` toplamı:

| Dosya | plan() |
|---|---|
| `45_locations.sql` | 32 |
| `46_lokasyon_izolasyon.sql` | 57 |
| `47_lokasyon_damga.sql` | 30 |
| `48_lokasyon_okuma.sql` | 23 |
| `49_lokasyon_yetki.sql` | 52 |
| `50_nakil_rpc.sql` | 22 |
| `51_kampus_koruma.sql` | 7 |
| `52_kampus_parametre.sql` | 17 |
| **Toplam** | **240** |

Ek olarak, mevcut (G20-öncesi) `43_role_can.sql` dosyası `plan(12)`'den
`plan(16)`'ya çıkmış — bu, **erken bir G20 fazında** (`975420f` —
`locations.manage` izninin role-yetki matrisine eklenmesi) yapılan meşru bir
genişleme, Faz 6'da DOKUNULMADI. Mutabakat: **1433 + 240 + 4 = 1677**, canlı
koşuyla birebir örtüşüyor:

```
Files=53, Tests=1677,  3 wallclock secs
All tests successful.
Result: PASS
```

**Sonuç: pgTAP 45→53 dosya, 1433→1677 test (net +244).**

### 4.2 vitest (frontend)

G19 kapanış kaydı (MEMORY.md), G18 sonrası bakiyeyi "2393 test yeşil" olarak not
düşmüştü — bu rakam bu oturumda yeniden çalıştırılarak doğrulanmadı (vitest'in
pgTAP gibi statik `plan(N)` toplamı yoktur; tarihsel commit'i gerçekten
çalıştırmak bağımlılık kurulumu gerektirir, kapsam dışı). Güncel rakam bu
oturumda gerçek koşuyla doğrulandı:

```
Test Files  158 passed (158)
     Tests  2529 passed (2529)
  Duration  46.01s
```

2529 = ön adımın eklediği 1 yeni assert dahil. `design-guard` testi bu 158
dosyanın içinde ayrıca izole çalıştırılıp doğrulandı (1 dosya, 12 test, yeşil).

### 4.3 Bundle bütçesi

```
Toplam (ilk yükleme) : 258.99 KB
Bütçe                : 260.00 KB
[check-bundle-budget] BAŞARILI
```

Marj **1.01 KB** — devir listesine alındı (§5).

## 5. Devir listesi (13 madde)

1. **S6 veli takvim/duyuru daraltması** · ürün kararı · Fable/Opus · Faz 3'te
   bilinçli ertelendi (veli portalı zaten "veli kilidi" ile lokasyon filtresinden
   muaf — bu maddenin ayrıca değerlendirilmesi gerekiyorsa ayrı görev kartı gerekir).
2. **`upsert_child_with_guardians`'ın UPDATE modunda `class_id`'yi koşulsuz
   üzerine yazması** (veri kaybı riski) · kod hatası · G20-dışı · jsonb anahtarı
   eksikse sınıf bağlantısı sessizce null'lanıyor; G20 kapsamında keşfedildi ama
   G20'nin eklediği bir davranış değil, ayrı düzeltme kartı gerekir.
3. **G09 `finalize_media_row`/`delete_media_row` prod'da `anon`'a açık** ·
   güvenlik/KRİTİK · sahibi belirsiz (G09 kapanmamış) · **2026-08-12 tarihli prod
   katalog sorgusuyla doğrulandı**; bu maddenin YEREL migration dosyasından
   (`20260807140000_media_db_cifti.sql`) görülemeyeceği doğrulandı — o dosya
   yalnız `service_role`'e grant veriyor, `anon` grant'i yalnız prod'da (muhtemelen
   panelden elle veya farklı bir yoldan) var. **Bu madde AÇIK kalır, kapatılmadı.**
4. **F3 performans ölçüm bulgusu** (aşağıda §6'da detaylandırıldı) · performans ·
   sahibi belirsiz · optimizasyon yapılmadı, yalnız gözlem.
5. **Backfill'in canlı-veri kanıtı** · doğrulama · deploy/Actions sahibi · yerel
   DB'de 19 tablonun tümü zaten boş/az veri içeriyor (kriter 3), gerçek kanıt
   yalnız prod deploy sırasında (Actions) mümkün.
6. **`lottery_lock_draw` yorum sürüklenmesi** · dokümantasyon borcu · kod sahibi ·
   G20-öncesi (Aşama 12) koddaki yorumlarda küçük tutarsızlık, G20 dokunmadı.
7. **Bundle marjı 1.01 KB** · performans/risk · frontend sahibi · 258.99/260.00 KB;
   bir sonraki özellik eklemesi bütçeyi aşabilir, `chunkSizeWarningLimit` veya
   kod bölme değerlendirilmeli.
8. **Açık tema görsel turu (MCP kararsızlığı)** · doğrulama · kullanıcı/QA ·
   önceki oturumlarda MCP tarayıcı araçlarının kararsızlığı nedeniyle ertelendi.
9. **`topbar.tsx:64-65`'in bayat "249.46/250 KB" yorumu** · dokümantasyon borcu ·
   frontend sahibi · bütçe o zamandan beri 260 KB'a çıktı, güncel kullanım
   258.99 KB — yorum güncellenmedi.
10. **`'all'` karşılaştırmasının yardımcı dışına sızması** (3 nokta:
    `routes/dashboard.tsx:236`, `:245`, `features/classes/components/
    class-form-dialog.tsx:73`) · kod tutarlılığı · frontend sahibi · tek-kaynak
    `kampusFiltresi`/`kampusAnahtari` yardımcıları varken bu 3 nokta doğrudan
    `activeLocationId === 'all'` karşılaştırması yapıyor; davranış hatası değil,
    tekilleştirme borcu.
11. **Kampüs `staff_count`'ları toplanamaz** (owner her kampüsün sayımında
    sayılıyor) · ürün/veri modeli notu · sahibi belirsiz · Faz 5 Opus incelemesinde
    kabul edilen sapma-A; `kampus-kirilimi.tsx`'te "Toplam" satırı **YOK**
    (§7'de doğrulandı) — bu madde ileride bir toplam satırı eklenmek istenirse
    dikkat edilmesi gereken bir kısıt olarak devirde kalıyor.
12. **`multi_branch` özellik bayrağı / kampüs-sayısı paket limiti** · ürün ·
    Fable/ürün sahibi · plan riskler bölümünde ayrı gelecek görev olarak
    işaretlenmişti, G20 kapsamına hiç girmedi.
13. **`components/ui/data-table.tsx` ölü kod** · temizlik · frontend sahibi ·
    üründe hiçbir ekranda kullanılmıyor (G10 denetiminde de not düşülmüştü),
    G20 dokunmadı.

## 6. F3 — performans örneklemi (yalnız gözlem, optimizasyon YAPILMADI)

Yerel DB'de `authenticated` rolü + pgTAP fikstür kalıbıyla (`set_config`
+ `set local role authenticated`, ardından `rollback`) 3 temsili sorgu için
`explain (analyze, buffers)` çalıştırıldı (teacher rolü, tek org):

- **attendance** (1 satır) → `Bitmap Heap Scan` + `Bitmap Index Scan on
  attendance_organization_id_location_id_idx` — index kullanılıyor. 5 SubPlan'dan
  2'si "(never executed)" (admin dalı — rol teacher olduğundan Postgres OR
  kısa-devre yapıyor), çalışanlar `loops=1`.
- **invoices** (3 satır) → `Index Scan using
  invoices_organization_id_location_id_idx` — index kullanılıyor. 3 SubPlan'dan
  1'i never executed, çalışanlar `loops=1`.
- **children** (3 satır) → `Index Scan using
  children_organization_id_location_id_idx` — index kullanılıyor. 5 SubPlan'dan
  2'si never executed; **SubPlan 4 `loops=2`** — yani `current_location_ids`
  ailesinden bu dal, index taramasının döndürdüğü 2 aday satır için AYRI AYRI
  (satır başına) yeniden değerlendirildi; diğer sorgulardaki dallar tek seferde
  (`loops=1`, sorgu başına bir kez) değerlendi.

**Yorum:** her 3 sorgu da beklenen `(organization_id, location_id)` bileşik
index'ini kullanıyor — lokasyon filtresi index taramasını atlatmıyor. Set
döndüren `current_location_ids`/benzeri fonksiyonların çoğu dalı sorgu başına
bir kez değerlendiriliyor (önbelleklenmiş gibi), ama en az bir örnekte
(children/SubPlan 4) satır-başına yeniden değerlendirme gözlendi — üretim
ölçeğinde (binlerce satır) bu dalın maliyeti büyüyebilir. **Yerel veri hacmi
1-3 satır olduğundan mutlak süre (hepsi <1.4ms) KANIT sayılmadı** — yalnız plan
şekli raporlandı, hiçbir sorgu/fonksiyon optimize edilmedi (§5 madde 4'e devredildi).

## 7. Kabul kriterleri kanıt turu (F1)

| # | Kriter | Kanıt |
|---|---|---|
| 1 | 6 soru cevaplı | `docs/plans/20-lokasyon.md:9-31` (§2.1) |
| 2 | Migration'lar geri-alınabilir | 10/10 dosyada `GERİ ALMA` (kartın varsaydığı 7 değil — Faz 5B/5C'de eklenen migration'larla birlikte gerçek sayı 10'a çıktı; hepsi §3 listesinde) |
| 3 | Backfill satır-sayısı eşitliği | `db reset` sonrası 19 tablonun tümünde `null_sayisi=0` (post-hoc doğrulama sorgusu — NOTICE mesajları `supabase db reset` CLI çıktısında görünmüyor); canlı-veri kanıtı §5 madde 5'e devredildi |
| 4 | Her Katman A RLS policy'sinde lokasyon koşulu | `create policy`=44, `current_location_ids` içeren=44, Grup 3 veli-only policy adı geçen=0 (Python blok-ayrıştırma script'i) |
| 5 | Çapraz-lokasyon izolasyonu negatif pgTAP kapsamı | `46_lokasyon_izolasyon.sql` — `plan(57)`, 19 tablo × negatif test |
| 6 | Tek kampüs seçiciyi gizler | `use-locations.test.tsx:124` — `'tek kampüs: activeLocationId o kampüsün id'si, seçici GİZLİ (bileşen null)'` — 6/6 test yeşil |
| 7 | `npm run build` hatasız | `✓ built in 643ms` (yalnız büyük-chunk UYARISI, hata değil) |

## 8. Kapsam dışı bulgular

Faz 1-6 boyunca biriken, bu kartın KAPSAM'ı dışında kaldığı için düzeltilmeyen
bulgular (tümü §5'te devir maddesi olarak da işlendi, burada tekrar listeleniyor):

- `upsert_child_with_guardians` RPC'sinin UPDATE modunda `class_id` koşulsuz
  üzerine yazılıyor (veri kaybı riski) — Faz 3 keşfi, G20-dışı.
- G09'un `finalize_media_row`/`delete_media_row` fonksiyonlarının prod'da
  `anon`'a açık olması — önceki oturumdan devralınan, hâlâ AÇIK kritik bulgu.
- `lottery_lock_draw` civarındaki yorum sürüklenmesi (Aşama 12 kodu).
- `topbar.tsx:64-65`'teki bayat "249.46/250 KB" yorumu.
- `'all'` karşılaştırmasının `kampusFiltresi`/`kampusAnahtari` yardımcıları
  dışında 3 noktada tekrarlanması.
- `components/ui/data-table.tsx`'in hiçbir ekranda kullanılmayan ölü kod olması.

## 9. Kampüs kırılımı "Toplam" satırı kontrolü (kurye notu doğrulaması)

`apps/web/src/features/dashboard/components/kampus-kirilimi.tsx` tam okundu ve
`grep -i "toplam|total|sum("` ile tarandı: dosyada `<tbody>` yalnız
`locations.map(...)` ile kampüs başına bir `<tr>` üretiyor, `<tfoot>` YOK,
hiçbir toplama/summing mantığı YOK. **Owner her kampüsün `staff_count`'unda
ayrı ayrı sayıldığından bu satırların toplanması yanlış sonuç verir — ve
bileşen zaten böyle bir toplam satırı üretmiyor.** Sapma-A koşulu sağlanıyor,
hiçbir değişiklik gerekmedi.

## 10. 🔒 Kullanıcı adımları — canlı duman senaryoları

**A) Tek kampüslü okul (hiçbir şey değişmemeli):**
1. Mevcut bir okulla giriş yap, topbar'da kampüs seçici GÖRÜNMEMELİ.
2. Öğrenci/sınıf/personel/aidat/sağlık/servis listelerinde kampüs kolonu
   GÖRÜNMEMELİ, davranış G20-öncesiyle birebir aynı olmalı.

**B) Çok kampüslü okul:**
1. Ayarlar > Kampüsler sekmesine git, ikinci bir kampüs ekle.
2. Yeni kampüse personel ata (Personel ekranından veya Kampüsler sekmesinden).
3. Topbar'da kampüs seçicinin ("Tüm kampüsler" dahil) göründüğünü doğrula.
4. Belirli bir kampüs seç — öğrenci/sınıf/personel/aidat listeleri o kampüsle
   daralmalı.
5. "Tüm kampüsler"i seç — listelerde kampüs kolonu görünmeli.
6. Bir öğrencinin detayından nakil yap (başka kampüse) — sınıf ve servis
   güzergâhı sıfırlanmalı, nakil öncesi geçmiş kayıtlar (yoklama/fatura vb.)
   eski kampüs damgasıyla kalmalı.
7. Dashboard/finans kırılım kartlarının kampüs bazında ayrıştığını doğrula.
8. Excel dışa aktarma ve yazdırma çıktılarının (rapor/tutanak/resmi yazı)
   üst bilgisinde kampüs adının göründüğünü doğrula.
9. Son aktif kampüsü pasifleştirmeyi dene — engellenmeli (hata mesajı
   gösterilmeli, işlem geçmemeli).

---

**Doğrulama:** F2'nin tamamı (db reset, `supabase test db` 53/1677, `npm run
build`, `npm run lint`, `npm run test` 158/2529, `check:bundle`, design-guard)
bu raporun yazıldığı oturumda gerçek koşuyla teyit edildi. Rapor/doküman
değişiklikleri kodu etkilemediğinden ikinci bir koşu gerekmedi.
