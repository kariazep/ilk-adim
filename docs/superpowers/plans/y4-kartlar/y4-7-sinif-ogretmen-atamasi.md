# Koşu Y4-7 — Sınıf–öğretmen ataması personel kaydına: paket kartı

> **Aşama planı:** `docs/superpowers/plans/2026-11-17-y4-tek-yonetici-ekranlar-plani.md` (ONAYLI 2026-11-17; K-Y4-7).
> **Düzen:** CLAUDE.md "Çalışma düzeni" — dört Opus 5.5 işçi oturumu (`start_session`, `context: "fresh"`,
> `model: "claude-opus-5-5"`, `wake_when_done: true`), lider Fable 5.2 (`high`). **DURUM: ONAYLI 2026-11-23 — kullanıcı
> "Onaylıyorum" (dört paket, kabul ölçütleri, F1–F12 itirazsız).**
> Ön kararlar kullanıcıdan alındı (2026-11-23): (1) Şube Dağıtımı "Öğretmenlerle paylaş" — **"Tamamen kalksın"**
> (düğme, rozet, iki işlev, `distributions.shared_at` kolonu); (2) Personel formu "Öğretmenleri Personele Aktar" —
> **"Bu koşuda kalksın"** (düğme + `import_teachers_to_staff`); (3) sınıfa atanabilenler — **yalnız görevi "Öğretmen"
> olan etkin personel**. (1) ve (2) aşama planının "işlev yeniden yazılır" cümlesini düzeltir: kaynağı / tüketicisi kalmadı.
> Taban: HEAD `e61e27c0` · vitest 424 / 7 931 · pgTAP 119 dosya / 5 521 · public işlev 214 · tablo 79 · politika 151 ·
> e2e 32 spec dosyası · son migration `20261122100000`.
> **Bu koşuda sunucu programı (EF) değişikliği YOK; yeni npm paketi YOK.**

**İş:** Sınıfın öğretmeni artık bir kullanıcı HESABI değil, bir PERSONEL KAYDIDIR. `class_teachers` tablosuna
`staff_member_id` gelir; sınıf detayı, sınıf listesi, çocuk künyesi, Personel ve Sınıf Özeti, veri paketleri ve yıl devri
onu okur / yazar. `user_id` kolonu ve onu okuyan öğretmen yardımcıları (`current_teacher_*`) Y5'e dek DEĞİŞMEDEN durur.

## Kanıt (lider ölçtü, 2026-11-23; işlev gövdeleri yerel katalogdan `pg_get_functiondef`)

| Bulgu | Kanıt |
|---|---|
| Tablo bugün | `class_teachers`: `id`, `organization_id`, `class_id`, `user_id` (NOT NULL, → `auth.users`), `is_lead`; tekil `(class_id, user_id)`; tetikleyici yok; `authenticated` tablo düzeyinde SELECT / INSERT / DELETE |
| Ekleme politikası hesabı şart koşuyor | `class_teachers_insert`: `role_can(…, 'class.manage')` + `user_can_access_location(user_id, …)`; `user_id` boşken ikinci koşul `false` döner → personel ataması bugünkü politikayla REDDEDİLİR |
| Personel tablosu | `staff_members`: `role` (`ogretmen` \| `yardimci` \| `asci` \| `temizlik` \| `servis` \| `idari`), `active`, `location_id` NOT NULL, `user_id` boş olabilir; tekil `(organization_id, id)`; `authenticated` yalnız SELECT (yazma `save_staff_member` / `archive_staff_member`) |
| Tabloyu anan işlevler (7) | `get_rollover_roster` (`ogretmen_sayisi` sayımı), `apply_academic_year_rollover` (yeni yıla `user_id, is_lead` kopyası), `get_shared_distributions` (`benim_siniflarim`), `import_teachers_to_staff` (vardiya türetme), `send_message`, `current_teacher_child_ids`, `current_teacher_class_ids` |
| Tabloyu anan politikalar | `class_teachers_insert`, `profiles_select` (veli dalı) — ikincisi Y5 |
| Paylaşım izi | `distributions.shared_at` kolonu; `share_distribution(uuid, uuid, boolean)` yazar, `get_shared_distributions(uuid)` okur; ikisini çağıran başka işlev / politika / dizin yok; arayüzde okuyan ekran Y4-6'da kalktı (`fetchSharedDistributions` silindi) |
| Arayüzde tabloyu okuyan / yazan | `features/classes/api.ts` (`CLASS_SELECT`, `assignTeacher`, `removeTeacher`; ad çözümü `profiles` üzerinden; seçenekler `organization_members.role = 'teacher'`), `features/data-export/api.ts` (`okuPersonelVerisi` — yalnız `user_id` doluysa), `features/data-export/paketler.ts` (`SINIFLAR_CLASS_TEACHERS`) |
| `ClassSummary.teachers[].userId` tüketicileri | `routes/classes/detail.tsx`, `routes/ozet/ogretmen.tsx`; yalnız `fullName` okuyan: `routes/classes/index.tsx` |
| İzinli öğretmen eşlemesi hesap üzerinden | `features/summaries/api.ts` `fetchOgretmenOzetiKadro` → `izinliUserIds` (`staff_members.user_id` boş olan izinli öğretmen SAYILMIYOR); `hesaplar.ts` `SinifTeacherLink.userId` |
| Çocuk künyesinde öğretmen satırı yok | `routes/children/detail.tsx` "Genel" sekmesi: Doğum tarihi, Cinsiyet, Sınıf, Kayıt tarihi, KVKK onayı; tasarım §5 "Taşınanlar": "künye kartına sınıf öğretmeni adı (personel kaydından)" |
| Boş seçenek metni davete yönlendiriyor | `CLASSES_METIN.detay.ogretmenler.secBos` = "Önce personel davet edin."; bağlantı `sayfaRotasi('okul/hesaplar')` |
| İçe aktarma düğmesi | `features/staff-members/components/personel-form.tsx` (`importMutation`, `importBandi`), `api.ts` `importTeachers`, `messages.ts` `ekle.importButon` / `importBasarili` |
| Paylaş düğmesi | `features/distribution/components/taslak-listesi.tsx` (`paylasimMutation`, rozet), `api.ts` (`shareDistribution`, `sharedAt`, `DRAFT_SELECT` içinde `shared_at`), `messages.ts` (`paylas`, `paylasimiKaldir`, `paylasildi`, `paylasimBasarili`, `paylasimKaldirildi`) |
| pgTAP izleri | `115_g67_yil_devri.sql` (plan 79; "64: öğretmen kopyası"), `130_g88_taslak_paylasim_devir_borc.sql` (plan 26; paylaşım adı 39 satırda), `37_staff_members.sql` (plan 50; içe aktarma adı 17 satırda), `47_lokasyon_damga.sql` (4 satır), `95_g40_grant_paritesi.sql` (plan 35) |
| e2e bağımlılığı | `davet-giris.spec.ts` (1 yer) ve `iletisim.spec.ts` (2 yer) davetle açılan öğretmen HESABINI sınıf detayındaki "Öğretmen seç" kutusundan atıyor; `yil-devri.spec.ts` (384 satır) öğretmen ataması ölçmüyor; `veri-disa-aktarma.spec.ts` personel paketinin "Sınıf Atamaları" sayfa adını bekliyor |
| Tohum | `supabase/seed.sql`: Papatya sınıfına `user_id` ile bir atama (personel tablosu dosyada DAHA SONRA ekleniyor); "Demo Öğretmen" personel kaydı aynı hesaba bağlı |
| Taban sayımları (`apps/web` içinde) | `grep -rnE "user_id\|userId\|profiles\|okul/hesaplar\|kampus_uyusmazligi" src/features/classes src/routes/classes` → 40 satır (üç dosya) · `grep -rnE "izinliUserIds\|staff_members\(user_id\|s\.userId\|t\.userId" src/features/summaries src/routes/ozet` → 12 satır · `grep -rnE "shareDistribution\|sharedAt\|shared_at\|importTeachers\|import_teachers_to_staff\|get_shared_distributions\|share_distribution" src tests` → 69 satır · `grep -rn "Öğretmen seç" e2e` → 5 satır · son-gövde taraması (aşağıda P1 kabulü) → 2 işlev |
| K-Y4-10 devirleri | **E18** (öğretmene şoför adı): `drivers` tablosunda tek politika `drivers_admin_select` (`transport.manage`) — yönetici görüyor, kusur yalnız öğretmen hesabındaydı → DÜŞER. **E21** (Veliler süzgeçleri istemcide): "Davet gönderildi / yok" süzgeçleri davet arayüzüyle Y4-9'da kalkar → Y4-9 kartında yeniden ölçülür |

## Lider kararları (onayda bağlayıcı; itiraz edilebilir)

- **F1 — Şema:** `class_teachers.staff_member_id uuid` (boş olabilir) + bileşik yabancı anahtar
  `(organization_id, staff_member_id) → staff_members (organization_id, id) on delete cascade` (başka okulun personeli
  bağlanamaz) + tekil `(class_id, staff_member_id)` + dizin. `user_id` NOT NULL kısıtı kalkar; yeni CHECK: `user_id` ile
  `staff_member_id`den en az biri dolu. Bir satırda ikisi birlikte dolu olabilir (tohumdaki Demo Öğretmen).
- **F2 — Ekleme politikası hedefli değişir** (`alter policy … with check`; rol listesi korunur): `class.manage` + sınıf aynı
  okulda + (`user_id` boş YA DA eski kampüs erişim koşulu). Hesap dalı ve onu ölçen pgTAP'ler (46 / 49 / 50 / 123)
  değişmez. Silme ve okuma politikaları değişmez. Tablo düzeyi hak yeni kolonu kapsar — ek `grant` yazılmaz.
- **F3 — Yazma yolu aynı kalır:** arayüz tabloya doğrudan ekler / siler (yeni RPC yok). Arayüz artık `user_id` YAZMAZ.
- **F4 — Yıl devri:** `apply_academic_year_rollover` kaynak sınıfın satırlarını `user_id`, `staff_member_id`, `is_lead`
  ile birebir kopyalar; `get_rollover_roster` `ogretmen_sayisi`nı yalnız `staff_member_id` dolu satırlardan sayar.
  İki işlevde başka satır değişmez (`create or replace`; gövde katalogdan).
- **F5 — Sökülenler (kullanıcı ön kararı):** `get_shared_distributions`, `share_distribution`,
  `import_teachers_to_staff` işlevleri ve `distributions.shared_at` kolonu düşer; arayüzde "Öğretmenlerle paylaş" /
  "Paylaşımı kaldır" düğmesi, "Paylaşıldı" rozeti ve "Öğretmenleri Personele Aktar" düğmesi kalkar. İşlev 214 → 211.
- **F6 — Atanabilenler (kullanıcı ön kararı):** açılır liste = görevi `ogretmen` olan, etkin, sınıfın kampüsündeki personel.
  Kampüs eşlemesi artık yalnız arayüz süzgecidir (politika personel dalında kampüs denetlemez; tek okul, tek kampüs).
  `kampus_uyusmazligi` hata eşlemesi ve metni kalkar (42501 artık yalnız "yetkisiz" demektir → genel hata metni).
- **F7 — Sınıf detayı metinleri:** boş seçenek metni "Önce Personel sayfasından öğretmen ekleyin."; bağlantı `/staff`
  ("Personel sayfasına git" etiketi aynı). Başlık, "Ata", "Kaldır", "Öğretmen seç", "Öğretmen atanmadı" aynı kalır.
- **F8 — Çocuk künyesi:** "Genel" sekmesinde "Sınıf" satırından SONRA "Sınıf öğretmeni" satırı; değer personel adları
  (virgülle), atama yoksa ya da çocuk sınıfsızsa "Atanmadı".
- **F9 — Pasife alınan personel:** ataması kendiliğinden silinmez; sınıf detayında adıyla görünür, yönetici "Kaldır" ile
  kaldırır. (Otomatik temizlik istenirse ayrı iş.)
- **F10 — Veri paketleri:** personel paketinin "Sınıf Atamaları" sayfası `staff_member_id` ile okunur (hesabı olmayan
  personelin atamaları da gelir); okul paketinin "Sınıf Öğretmenleri" sayfasına personel adı kolonu ("Öğretmen") eklenir,
  `user_id` kolonu Y5'e dek durur.
- **F11 — e2e:** davetle açılan öğretmen HESABININ sınıf erişimi artık arayüzden verilemez (K-Y4-7: öğretmen hesabı
  kalkıyor). `davet-giris` ve `iletisim` (ikisi de Y4-9'da silinecek) o adımı hizmet anahtarlı yardımcıyla doğrudan
  tabloya yazar; yeni kısa spec personelden atamayı uçtan uca ölçer; `yil-devri` devirden sonra atamanın yeni yıl
  sınıfında göründüğünü ölçer. P4, öbür üç paket bitip lider `db reset` + build aldıktan SONRA açılır.
- **F12 — Kapsam dışı (dokunulmaz):** `current_teacher_class_ids`, `current_teacher_child_ids`, `send_message`,
  `profiles_select`, `manage-media` / `manage-bulletin-photos` içindeki `class_teachers.user_id` okumaları, veli portalı
  (`features/parent-portal`) → Y4-9 / Y4-10 / Y5.

## Paketler arası arayüz (önceden sabit)

- **Veritabanı (P1 üretir):** `class_teachers.staff_member_id`; PostgREST gömmesi
  `class_teachers(staff_member_id,staff_members(name))` (tabloda `staff_members`e tek yabancı anahtar var — ipucu gerekmez).
  Gömülü `staff_members` RLS nedeniyle `null` gelebilir; tüketen kod o satırı ATLAR.
- **`features/classes/api.ts` (P2 üretir; P3 tüketir):**
  `ClassSummary.teachers: { staffId: string; fullName: string }[]` ·
  `assignTeacher(orgId: string, classId: string, staffId: string): Promise<void>` ·
  `removeTeacher(orgId: string, classId: string, staffId: string): Promise<void>` ·
  `fetchTeacherOptions(orgId: string): Promise<{ staffId: string; fullName: string; locationId: string }[]>`
  (`staff_members`: `role = 'ogretmen'`, `active = true`, ada göre sıralı).
- **`features/children/api.ts` (P2):** `ChildDetail.classTeacherNames?: string[]` (opsiyonel — `ClassSummary.locationId`
  emsali: liste dışı test fikstürleri kırılmasın).
- **`features/summaries` (P3):** `OgretmenKadroSonucu.izinliStaffIds: string[]` (eski `izinliUserIds`);
  `SinifTeacherLink.staffId` (eski `userId`).
- Silinen dışa aktarımlar: `shareDistribution`, `DistributionDraft.sharedAt` (P3), `importTeachers` (P3).

## Paketler (dosyalar çakışmaz; yollar `apps/web/` altında, aksi yazılmadıkça)

### P1 — Migration + pgTAP + tohum · efor `high` · veritabanı komutlarının TEK sahibi

**Yeni (depo kökünde):** `supabase/migrations/20261123100000_y4_sinif_ogretmen_personel.sql`,
`supabase/tests/database/146_y4_sinif_ogretmen_personel.sql`

**Değişir (depo kökünde):** `supabase/tests/database/115_g67_yil_devri.sql`,
`supabase/tests/database/130_g88_taslak_paylasim_devir_borc.sql`, `supabase/tests/database/37_staff_members.sql`,
`supabase/tests/database/47_lokasyon_damga.sql`, `supabase/tests/database/95_g40_grant_paritesi.sql` (yalnız sayım /
liste iddiası bozulursa), `supabase/seed.sql`

**İş:** F1, F2, F4, F5. Migration başında geri alma yorumu (düşen üç işlev için onları tanımlayan migration dosya adı
yazılır). İki işlev `create or replace` ile, gövde koşu başındaki katalogdan alınır; YALNIZ F4'teki satırlar değişir.
Tohum: Papatya atamasına Demo Öğretmen'in personel kimliği, personel satırları eklendikten SONRA bağlanır. Yeni pgTAP
(`146`): kolon / kısıt varlığı · kurucu personel ataması ekler (pozitif) ve siler · aynı personel aynı sınıfa ikinci kez →
`23505` · ikisi de boş → `23514` · başka okulun personeli → `23503` · öğretmen rolü ekleyemez (`42501`) · öbür okulun
kurucusu satırı göremez · `get_rollover_roster` yalnız personel atamalarını sayar (bir personel + bir yalnız-hesap satırı
→ 1) · üç işlev ve `shared_at` yok · son-gövde taraması 0. `115`e en az iki iddia: devirden sonra yeni yıl sınıfında
`staff_member_id` atamaları kaynakla birebir, `is_lead` korunur (Review Focus 1). `130` / `37` / `47`: düşen işlevleri
ölçen iddialar çıkar, `plan()` farkı satır içi gerekçeyle. Okul üyelik / veri fikstürleri korunur (sahte yeşil yasak).
`not in` alt sorgu yasak; yoruma satır numarası yazılmaz.

**Kabul ölçütü (depo kökünde):**
- `npx -y supabase@2.122.0 db reset` → çıkış 0 · `npx -y supabase@2.122.0 test db` → 120 dosya, 0 başarısız
  (rapor: toplam test 5 521 → yeni; dosya başına `plan()` eski → yeni ve gerekçe).
- Katalog (`docker exec -i supabase_db_anaokulu psql -U postgres -d postgres -At -c "…"`):
  `select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public'` → 211 ·
  aynı sorguya `and (p.prosrc ilike '%shared_at%' or p.prosrc ilike '%get_shared_distributions%' or p.prosrc ilike
  '%share_distribution%' or p.prosrc ilike '%import_teachers_to_staff%')` → 0 (taban 2) ·
  `select count(*) from information_schema.columns where table_schema = 'public' and table_name = 'distributions' and
  column_name = 'shared_at'` → 0 · `select is_nullable from information_schema.columns where table_schema = 'public' and
  table_name = 'class_teachers' and column_name in ('user_id', 'staff_member_id')` → iki satır `YES`.
- Rapor: `get_rollover_roster` ve `apply_academic_year_rollover` için koşu öncesi / sonrası `pg_get_functiondef` farkı
  (yalnız F4 satırları) · üç işlevin ACL'si koşu öncesiyle aynı kaldığının kanıtı (kalan iki işlev için `proacl`).

### P2 — Sınıflar + çocuk künyesi · efor `medium` · `frontend-design` devrede

**Değişir (tam liste):** `src/features/classes/api.ts`, `src/features/classes/messages.ts`,
`src/routes/classes/detail.tsx`, `src/features/children/api.ts`, `src/features/children/messages.ts`,
`src/routes/children/detail.tsx`, `tests/features/classes-api.test.ts`, `tests/routes/classes-detail.test.tsx`,
`tests/routes/classes-list.test.tsx` (yalnız fikstürdeki `userId` → `staffId`), `tests/features/children-api.test.ts`,
`tests/routes/children-detail.test.tsx`, `tests/routes/children-detail-kart.test.tsx` (yalnız sayım / liste iddiası
bozulursa)

**İş:** F3, F6, F7, F8 + "Paketler arası arayüz". `CLASS_SELECT` gömmesi personel adını getirir; `profiles` ad çözümü
(`fetchProfileNames`) başka tüketicisi kalmıyorsa silinir; dosya başındaki "PostgREST gömme notu" yeni duruma göre
yeniden yazılır. Sınıf detayı: açılır liste `fetchTeacherOptions` sonucundan, sınıfın kampüsüne (`sinif.locationId`
doluysa) süzülmüş ve atanmışlar çıkarılmış olarak; boş durumda F7 metni + `/staff` bağlantısı. Çocuk detayı: F8 satırı
(`CHILD_DETAIL_SELECT` gömmesi `classes(name,color,class_teachers(staff_members(name)))`). Yeni metinler i18n dosyalarında
(`CLASSES_METIN`, `CHILDREN_METIN`). Ekranın yükleniyor / hata / yetkisiz dalları değişmez.

**Kabul ölçütü:**
- `cd apps/web && npx tsc --noEmit` → 0 hata (hata P3'ün yarım işindeyse dokunma, raporla).
- `npx vitest run tests/features/classes-api.test.ts tests/routes/classes-detail.test.tsx tests/routes/classes-list.test.tsx tests/features/classes-disa-aktarim.test.ts tests/features/children-api.test.ts tests/routes/children-detail.test.tsx tests/routes/children-detail-kart.test.tsx tests/features/ayar-rotalari-bekci.test.ts tests/design-guard.test.ts tests/satir-atif-bekcisi.test.ts`
  → 0 başarısız. Yeni / güncel testler (önce KIRMIZI görülür): atama `class_teachers`a `staff_member_id` ile yazar ve
  yükte `user_id` anahtarı YOKTUR · kaldırma `staff_member_id` ile süzer · gömülü `staff_members: null` satırı
  `teachers`a girmez · seçenek sorgusu `role = 'ogretmen'` ve `active = true` süzer · açılır liste başka kampüsün
  öğretmenini ve atanmış öğretmeni göstermez · seçenek yokken F7 metni ve `/staff` bağlantısı · çocuk detayında
  "Sınıf öğretmeni" satırı adları gösterir, atama yokken "Atanmadı".
- `grep -rnE "user_id|userId|profiles|okul/hesaplar|kampus_uyusmazligi" src/features/classes src/routes/classes` → 0 satır.
- `npx eslint src/features/classes src/routes/classes src/features/children src/routes/children` → 0 hata.

### P3 — Özet, veri paketleri, iki düğmenin sökümü · efor `medium` · `frontend-design` devrede

**Değişir (tam liste):** `src/features/summaries/api.ts`, `src/features/summaries/hesaplar.ts`,
`src/features/summaries/components/ogretmen-ozet-bloklari.tsx`, `src/routes/ozet/ogretmen.tsx`,
`src/features/data-export/api.ts`, `src/features/data-export/paketler.ts`, `src/features/data-export/messages.ts`,
`src/features/staff-members/api.ts`, `src/features/staff-members/components/personel-form.tsx`,
`src/features/staff-members/messages.ts`, `src/features/distribution/api.ts`, `src/features/distribution/messages.ts`,
`src/features/distribution/components/taslak-listesi.tsx`, `src/routes/router.tsx` (yalnız `import_teachers_to_staff`
anan yorum), `tests/features/summaries-api.test.ts`, `tests/features/summaries-hesaplar.test.ts`,
`tests/features/summaries/ogretmen-ozet-tablosu-kart.test.tsx` (yalnız fikstür), `tests/routes/ozet-ogretmen.test.tsx`,
`tests/features/data-export-api.test.ts`, `tests/features/data-export-paketler.test.ts`, `tests/routes/staff.test.tsx`,
`tests/routes/staff-vurgu-tekrar.test.tsx` (yalnız sahte modül satırı), `tests/features/distribution-api.test.ts`,
`tests/features/distribution/taslak-listesi.test.tsx`

**İş:** F5 (arayüz), F10 + "Paketler arası arayüz". Özet: izinli öğretmen `staff_leaves.staff_id` üzerinden bulunur
(hesabı olmayan izinli öğretmen de sayılır); sınıf eşlemesi `staffId` ile. Personel paketi: "Sınıf Atamaları"
`staff_member_id = <personel kimliği>` ile her zaman sorgulanır. Okul paketi: "Sınıf Öğretmenleri" sayfasına personel
adı kolonu (başlık "Öğretmen"; sütun başlığı kapsama bekçisi yeşil kalır). Personel formu: içe aktarma düğmesi, bandı,
mutasyonu, `importTeachers` ve yalnız onların kullandığı metinler / simgeler silinir. Şube Dağıtımı: paylaş düğmesi,
rozet, mutasyon, `shareDistribution`, `sharedAt`, `DRAFT_SELECT` içindeki `shared_at` ve yalnız onların kullandığı
metinler silinir. Silinen her ad için tüketici araması simge adına ek olarak yorumlarda da yapılır; bir dosyadan dışa
aktarım çıkarınca dosyada başka dışa aktarım kalıp kalmadığını ölç; liste dışı tüketici çıkarsa DUR ve sor.

**Kabul ölçütü:**
- `cd apps/web && npx tsc --noEmit` → 0 hata (hata P2'nin yarım işindeyse dokunma, raporla).
- `npx vitest run tests/features/summaries-api.test.ts tests/features/summaries-hesaplar.test.ts tests/features/summaries-disa-aktarim.test.ts tests/features/summaries tests/routes/ozet-ogretmen.test.tsx tests/features/data-export-api.test.ts tests/features/data-export-paketler.test.ts tests/features/data-export-uret.test.ts tests/features/data-export tests/routes/staff.test.tsx tests/routes/staff-vurgu-tekrar.test.tsx tests/features/staff-members tests/features/distribution-api.test.ts tests/features/distribution tests/design-guard.test.ts tests/satir-atif-bekcisi.test.ts`
  → 0 başarısız. Yeni / güncel testler (önce KIRMIZI görülür): hesabı olmayan (`user_id` boş) izinli öğretmen
  `izinliStaffIds`e girer · izinli öğretmenin sınıfı uyarı satırında `staffId` eşlemesiyle çıkar · personel paketi
  `class_teachers`ı `staff_member_id` ile sorgular (hesapsız personelde de sorgu atılır) · okul paketinde "Öğretmen"
  kolonu personel adını basar · personel formunda içe aktarma düğmesi YOK · taslak listesinde paylaş düğmesi ve rozet YOK.
  Rapor: silinen test sayısı (içe aktarma ve paylaşım senaryoları) eski → yeni.
- `grep -rnE "shareDistribution|sharedAt|shared_at|importTeachers|import_teachers_to_staff|get_shared_distributions|share_distribution|izinliUserIds" src tests`
  → 0 satır (taban 69 + `izinliUserIds`).
- `grep -rnE "izinliUserIds|staff_members\(user_id|s\.userId|t\.userId" src/features/summaries src/routes/ozet` → 0 satır
  (taban 12; aynı dosyanın `/ozet/veli` bölümündeki veli `user_id` okumaları bu işin dışında, kalır).
- `npx eslint src/features/summaries src/routes/ozet src/features/data-export src/features/staff-members src/features/distribution` → 0 hata.

### P4 — e2e + mimari belge · efor `medium` · e2e komutlarının TEK sahibi · P1–P3'ten SONRA açılır

**Yeni:** `e2e/sinif-ogretmen-atama.spec.ts`
**Değişir:** `e2e/helpers/kurulum.ts`, `e2e/davet-giris.spec.ts`, `e2e/iletisim.spec.ts`, `e2e/yil-devri.spec.ts`,
depo kökünde `teknik-mimari.md` (§13 ve §19 HARİÇ)

**İş:** F11. `kurulum.ts`e yardımcı: `ogretmenHesabiniSinifaAta(okul: YeniOkul, classId: string, userId: string):
Promise<void>` (dosyadaki öbür hizmet anahtarlı yazma yardımcılarının kalıbıyla `class_teachers`a `user_id` satırı).
`davet-giris` ve `iletisim`: "Öğretmen seç" adımları bu yardımcıya döner, öğretmen adının sınıf sayfasında göründüğü
iddiası çıkar; öbür adımlar aynı kalır. Yeni spec: kurucu girer → `personelEkle` ile görevi Öğretmen olan bir personel →
sınıf detayında "Öğretmen seç" → "Ata" → ad sınıf detayında ve Sınıflar listesindeki kartta görünür → o sınıftaki bir
çocuğun detayında "Sınıf öğretmeni" satırında görünür → "Kaldır" → "Öğretmen atanmadı". `yil-devri`: devirden önce bir
kaynak sınıfa personel atanır; devir uygulandıktan sonra yeni yılın sınıfında aynı ad görünür. `teknik-mimari.md`:
`class_teachers` şema bloğu (yeni kolon, kısıtlar, politika), yıl devri "öğretmen kopyası" cümlesi, personel bölümünde
`import_teachers_to_staff` ve "Öğretmenleri personele aktar" atıfları, Şube Dağıtımı bölümünde paylaşım atıfları
(§19 satırları o günün kaydıdır, dokunulmaz). `../src/`
altından `zod`a uzanan DEĞER içe aktarması yok (`e2e-import-zinciri-bekcisi`); çıplak `page.getByText` yok.

**Kabul ölçütü:**
- `cd apps/web && npx tsc --noEmit` → 0 hata · `npx vitest run tests/e2e-import-zinciri-bekcisi.test.ts tests/e2e-fikstur-deseni.test.ts tests/satir-atif-bekcisi.test.ts` → 0 başarısız.
- Lider `db reset` + build yaptıktan sonra:
  `npx playwright test --config=e2e/playwright.config.ts sinif-ogretmen-atama davet-giris iletisim yil-devri sube-dagitimi veri-disa-aktarma`
  → 0 failed (rapor: spec başına test sayısı eski → yeni, değişen adımlar).
- `grep -rn "Öğretmen seç" e2e` → yalnız `sinif-ogretmen-atama.spec.ts` ve `yil-devri.spec.ts` (taban 5 satır, üç dosya).
- `grep -nE "import_teachers_to_staff|Öğretmenleri personele aktar" teknik-mimari.md` → yalnız §19 satırları ·
  `node .claude/araclar/tablo-tara.js teknik-mimari.md` çıkış 0.

## Her işçi için ortak kurallar (brief'e birebir girer)

- "Bu projede işçi alt oturumsun, takım lideri değilsin; kodu sen yazarsın." Yalnız kendi paketinin dosyalarına dokun;
  başka dosya gerekiyorsa ya da kart belirsizse DUR ve lidere sor.
- Depo dosyaları yalnız Edit aracıyla (önce Read); yeni dosya Write ile. Bu koşuda dosya silme YOK. Kabul komutunda adı
  geçen (ya da komuttaki dizinde koşan) bir test dosyasında yalnız sayım / liste iddiası güncellenecekse lidere bildirip
  güncelleyebilirsin; başka her dosya için DUR ve sor.
- Commit, dal, push, `npm install`, `npm run build` YOK. Veritabanı komutu (`db reset`, `test db`) yalnız P1; e2e yalnız
  P4. `tsc --noEmit` başka paketin yarım işinden hata verirse o dosyaya dokunma, raporla.
- Arayüz metni i18n anahtarıyla; tasarım token'ları; ham `<button>` / `<input>` yok; `dark:` yok; yoruma ve test başlığına
  satır numarası yazılmaz; istenmemiş özellik / soyutlama / komşu kod "iyileştirmesi" yok. Kendi değişikliğinin kullanılmaz
  bıraktığı import / değişken / metin anahtarı silinir. F12'de sayılanlara DOKUNULMAZ.
- Gizli değer (şifre, anahtar, jeton) hiçbir çıktıya yazılmaz; `.env` dosyaları okunmaz. Rapor: değişen + yeni dosyaların
  tam listesi + her kabul ölçütü için komut ve çıktı özeti + "Kapsam dışı bulgular".

## Review Focus (lider kabulde ayrıca bakar)

1. **Yıl devri atamayı kaybeder (aşama planı Review Focus 5):** `115` yeni iddiaları + `yil-devri` e2e + lider katalog
   farkı (iki işlevde yalnız F4 satırları).
2. **Öğretmen hesabının sınıf erişimi bozulmasın (hesap Y4-9'a dek var):** `user_id` dalı ve `current_teacher_*`
   değişmedi → pgTAP `46`, `49`, `50`, `123` değişmeden yeşil; tohum öğretmeniyle koşan `saglik-kayit`, `operasyon` e2e.
3. **Sahte yeşil:** `130` / `37` / `47`den çıkan iddialar yalnız düşen işlevleri ölçenler mi → `plan()` farkı tek tek;
   fikstür üyelikleri duruyor.
4. **Ölü çağrı:** arayüzde düşen kolonu / işlevleri anan satır 0 (`shared_at` seçimde kalırsa taslak listesi 400 verir)
   → P3 `grep` + `sube-dagitimi` e2e + lider tarayıcıda Şube Dağıtımı taslak listesi.
5. **RLS altında boş ad:** gömülü `staff_members` `null` gelince satır atlanıyor, ekran çökmüyor → P2 vitest + `ui:tara`
   öğretmen rolü `/classes`.

## Lider kabulü (işçi raporuna dayanılmaz)

- [x] `git status --short` ↔ dört paket listesi (fazla / eksik dosya 0; silinen dosya 0)
- [x] `tsc --noEmit` · tam `npx vitest run` · `npm run lint` · `npm run build` + `check:bundle` + `check:headers`
- [x] `db reset` + `test db` (120 dosya) · katalog sayımları (işlev 211, tablo 79, politika 151) · iki işlevin gövde farkı
- [x] `git diff --stat -- supabase/functions packages` → boş · `package.json` / `package-lock.json` değişmedi
- [x] P4 e2e + lider ayrıca (`db reset` sonrası): `sinif-ogretmen-atama`, `davet-giris`, `iletisim`, `yil-devri`,
      `sube-dagitimi`, `veri-disa-aktarma`, `saglik-kayit`, `operasyon`, `temel-akis`
- [x] Görsel tur (açık + koyu): sınıf detayı (ata / kaldır / boş seçenek), Sınıflar kartı, çocuk detayı "Sınıf
      öğretmeni", Personel ve Sınıf Özeti (izinli öğretmen uyarısı), Personel formu (içe aktarma düğmesi yok), Şube
      Dağıtımı taslak listesi (paylaş yok)
- [x] `ui:tara` yönetici + öğretmen (375 / 1280) temiz

> **Koşu kaydı Y4-7 (2026-11-23) — dört paket, iki tur (P1 + P2 + P3 koşut; lider fark okuma + `db reset` + `test db` +
> build; P4 e2e iki aşamalı: önce yazım, lider "koş" deyince koşu); geri gönderim 0; işçi sorusu 0.**
> **Kapsam:** yeni 4 (migration, pgTAP `146`, e2e `sinif-ogretmen-atama`, + lider: bu kart), değişen 44 (+ lider:
> `CLAUDE.md` damga satırı, aşama planı düzeltme notu); silinen 0; fazla / eksik 0. `supabase/functions`, `packages`,
> `package.json`, `package-lock.json` farkı boş. İzinli ama dokunulmayan: `95_g40_grant_paritesi.sql`,
> `ogretmen-ozet-bloklari.tsx`, `children-detail-kart.test.tsx`. Toplam fark (izlenen 44 dosya): 644 satır girdi, 831 çıktı.
> **Lider ölçümleri (işçi raporuna dayanılmadı; birleşik ağaçta, P4 sonrası):** `tsc --noEmit` 0 hata · `npm run lint`
> çıkış 0 · tam vitest 424 dosya / 7 934 test (taban 424 / 7 931) · build + `check:bundle` 254,35 KB (bütçe 296) +
> `check:headers` · `db reset` çıkış 0 + `test db` 120 dosya / 5 515 test (taban 119 / 5 521: düşen işlevleri ölçen 31
> iddia çıktı, 25 yeni iddia geldi) · katalog: public işlev 211, tablo 79, politika 151, son-gövde taraması 0,
> `distributions.shared_at` yok, `class_teachers.user_id` / `staff_member_id` ikisi de boş olabilir · iki işlevin
> `pg_get_functiondef` farkı yalnız F4 satırları (`get_rollover_roster` 1 satır, `apply_academic_year_rollover` 2 satır),
> `proacl` aynı · e2e (`db reset` sonrası, güncel build'e karşı, dokuz spec) 10 / 10 · `ui:tara` (yeniden `db reset`
> sonrası) yönetici + öğretmen × 375 / 1280, 63 rota: yatay taşma 0, h1≠1 0, kırpılan eylem 0; başlık atlaması 7
> (hepsi eski yapı, Y4-6 ile aynı liste; bu koşunun ekranlarında 0). e2e spec dosyası 32 → 33.
> **`plan()` farkları (Review Focus 3):** `130` 26 → 5 (21 iddia paylaşım kolonu ve iki işlevi ölçüyordu; açık borç
> bölümü ve fikstür duruyor) · `37` 50 → 42 (içe aktarma 8 iddia) · `47` 30 → 28 (içe aktarma kampüs damgası 2 iddia) ·
> `115` 79 → 81 (kopyada `staff_member_id` birebir + `is_lead` korunur) · `146` yeni, 23 iddia. `46` / `49` / `50` /
> `123` değişmeden yeşil (Review Focus 2).
> **Görsel tur (geçici betik, yönetici × iki tema + öğretmen; konsol / sayfa / REST hatası 0):** Sınıflar kartında
> Papatya "Demo Öğretmen", Lale "Öğretmen atanmadı"; Lale detayında açılır liste yalnız "Demo Öğretmen" (aşçı ve servis
> personeli yok); ata → listede görünür, o sınıftaki çocuğun künyesinde "Sınıf öğretmeni: Demo Öğretmen"; kaldır →
> "Öğretmen atanmadı", künye "Atanmadı"; Papatya detayında seçenek kalmayınca F7 metni + `/staff` bağlantısı; Personel
> ve Sınıf Özeti'nde (tur için eklenen bugüne onaylı izinle) "Bugün izinli bir öğretmenin sınıfı var: Papatya" uyarısı ve
> "1 görevde · 1 izinli"; Personel sayfasında "Personele Aktar" düğmesi 0, "Personel Ekle" 1; Şube Dağıtımı taslak
> satırında yalnız "Aç" (paylaş düğmesi ve rozet 0); öğretmen hesabı `/classes`te kendi sınıfını öğretmen adıyla
> görüyor (Review Focus 5). Tur verisi (izin + taslak) tur sonunda silindi.
> **İşçilerin karttaki boşlukta verdiği kararlar (raporlarında bildirdiler; itiraz edilebilir):** P1 — kısıt adları
> `class_teachers_staff_member_fkey`, `class_teachers_class_id_staff_member_id_key`,
> `class_teachers_user_or_staff_check`; düşen üç işlevin katalog gövdesi geri alma yorumunda birebir saklandı; `115`
> fikstüründe Kelebek'in iki öğretmenine personel kaydı eklendi (eski "öğretmen sayısı 2" ve "kopya 2 satır" iddiaları
> yeni sayım kuralıyla aynı değeri koruyor). P2 — sınıfın kampüsü boşsa liste kampüse süzülmez; "Atanmadı" metni
> `CHILDREN_METIN.detay.ogretmenAtanmadi`. P3 — okul paketinde "Öğretmen" başlığı için ayrı `ogretmen` sözlük anahtarı
> (`staff_members.name` başka sayfalarda "Personel Adı"); `staff_member_id` seçimde var, ayrı kolon değil. P4 —
> `yil-devri` atamayı arayüzden yapıyor.
> **İşçi kural ihlali (kendi bildirdi):** P3 `tests/features/summaries-api.test.ts` içindeki ilk düzeltmeyi Edit yerine
> satır sonunu koruyan bir betikle yaptı. Lider ölçtü: fark yalnız beklenen satırlar, karışık satır sonu yok (48 dosyada
> CR / LF sayımı), testler yeşil — geri gönderilmedi.
> **Lider kusurları:** (1) kart P3 kabul ölçütünde iki taban sayısı ilk yazımda ölçülmeden yazıldı (9 → ölçülen 12;
> onaydan önce düzeltildi); (2) yerel yığında edge runtime durmuştu — P4 "koş" demeden önce fark edilip `stop` + `start`
> ile kaldırıldı (hatırlatma listesinde vardı, oturum başında ölçülmedi).
> **Kapsam dışı bulgular (düzeltilmedi):** (1) sınıf detayında bütün öğretmenler o sınıfa atanmışken de "Önce Personel
> sayfasından öğretmen ekleyin." metni çıkıyor (atanabilecek kimse kalmadı ile hiç öğretmen yok ayrışmıyor — eski
> davranışla aynı mantık); (2) silinen `fetchProfileNames` işlevini "kalıp" diye anan bayat yorumlar:
> `features/attendance/api.ts`, `health/api.ts`, `leave/api.ts`, `lottery/api.ts`, `messages/api.ts`, `staff/api.ts`,
> `children/api.ts` (iki yorum), `parent-portal/api.ts`; (3) `features/staff/api.ts` + `tests/features/staff-api.test.ts`
> "`fetchTeacherOptions` kalıbı" ve `routes/transport/index.tsx` "`teacherOptionsQuery` ile aynı kalıp" yorumları;
> (4) `47_lokasyon_damga.sql` başındaki `13_fee_rpc.sql:80-88` satır atfı (bekçi SQL taramaz); (5) "N görevde" sayısı
> izinli öğretmeni de sayıyor (eski davranış).
> **Dersler:** (1) kabul ölçütündeki HER taban sayısı kart yazılırken komutla ölçülür — tahmin yazılmaz; (2) e2e işçisi
> iki aşamalı açılabilir (yazım → lider "koş" → koşu): `side-sessions-event` turunda `start_session` kabul edildi,
> kullanıcının yeni iletisini beklemek gerekmedi; işçi Playwright'ı arka planda başlatıp turunu bitirirse lider ikinci
> bir not alır — rapor ancak o zaman okunur; (3) Docker'ı oturum içinde başlattıysan e2e'den önce `supabase status`
> "Stopped services" satırına bak; (4) ardışık komutta `A=... && (…) & devam` yazımı değişkeni ön plana TAŞIMAZ —
> arka plan işi ayrı satıra yazılır.

- [x] 5 satırlık özet → kullanıcı onayı (2026-11-23: "Çalışma ağacındaki değişiklikleri anlamlı bir mesajla commit
      edin.") → tek commit (CLAUDE.md migration damga satırı `20261123100000` aynı commit'te):
      `feat(yerel): sınıf öğretmeni personel kaydından atanıyor; paylaş ve öğretmen aktarma düğmeleri kalktı (Y4-7)`

## Sonraki kartlara devirler

- `class_teachers.user_id` kolonu, `(class_id, user_id)` tekil kısıtı, ekleme politikasının hesap dalı,
  `current_teacher_*`, `profiles_select` veli dalı, `manage-media` / `manage-bulletin-photos` sınıf denetimi → Y5.
- `send_message` (`class_teachers` okuyor) → Y4-10. Veli portalındaki öğretmen adı (`features/parent-portal/api.ts`,
  hesap üzerinden) → Y4-9'da portalla silinir.
- E21 Veliler süzgeçleri → Y4-9 (davet süzgeçleri kalkarken yeniden ölçülür). E18 DÜŞTÜ (yukarıda kanıt).
- `features/staff/api.ts` içindeki "`fetchTeacherOptions` kalıbı" yorumu (kalıp artık üyelikten okumuyor) → Y4-11.
- Veri paketindeki "Sınıf Öğretmenleri" `user_id` kolonu → Y5 (kolonla birlikte).
- Sınıf detayı boş seçenek metninin iki durumu ayırması ("hiç öğretmen yok" / "atanabilecek kalmadı") → Y4-8 ya da Y9.
- Koşu kaydındaki bayat yorumlar (bulgu 2, 3) ve `47_lokasyon_damga.sql` satır atfı → Y4-11.

## Onay

- [x] Ön kararlar (paylaş düğmesi · öğretmen aktarma düğmesi · atanabilenler) — 2026-11-23
- [x] Paket kartı (dört paket, kabul ölçütleri, F1–F12) — 2026-11-23 "Onaylıyorum"
