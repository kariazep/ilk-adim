# Y5-4 — Kampüs–hesap eşlemesi ve tek hesaplı tohum (paket kartı)

> **DURUM: KAPANDI 2026-12-07 — dört paket ve lider kabulü geçti; kullanıcı onayıyla tek yerel commit, push Y5 aşama
> kapanışında.** Sonuç sayıları: tablo 72 / politika 103 / işlev 178 · pgTAP 117 dosya / 5 313 iddia · vitest 398
> dosya / 7 349 test · e2e 30 spec 57 / 57. Sıradaki koşu Y5-4b (pgTAP rol dışı üyelik süpürmesi).
>
> **Onay kaydı (2026-12-07):** Kullanıcı onayı ("Onay, Evre A'yı aç") bu kartı, "Aşama planında
> düzeltme" başlığındaki dokuz maddeyi ve K-Y5-13 (a) seçeneğini birlikte kapsar. Onaydan sonra dosya listesi, kabul
> ölçütü ya da paket sayısı değişecekse onay yeniden alınır (F11 istisnası dışında).
>
> **Yürütme:** CLAUDE.md "Çalışma düzeni" — lider Fable 5.2 (efor `high`) kod yazmaz; her paket ayrı bir Opus 5.5 alt
> oturumudur (`start_session`, `user_asked`, `fresh`, `wake_when_done`; `use_worktree` yok — aynı klasör, `dev` dalı).
> Aşama planı: `docs/superpowers/plans/2026-12-06-y5-tek-yonetici-veritabani-plani.md` (Y5-4 satırı, Global
> Constraints, Review Focus 3 ve 4, K-Y5-4 (a), K-Y5-9, K-Y5-10, K-Y5-11).

**Hedef:** Bir kullanıcı HESABINI bir kampüse bağlayan her şey kalkar: `user_locations` tablosu (3 politikasıyla),
üyelik eklenince kampüs atayan tetikleyici ve işlevi, `user_can_access_location`, `locations.manager_id` kolonu.
Kampüs çözücüleri (`current_location_ids`, `g41_actor_location_ids`) tabloyu okumayı bırakır: kurucu ve yönetici
okulun BÜTÜN kampüslerini görür (K-Y5-4 (a)); öbür roller boş küme alır. Tohum tek okul + tek kurucu hesabına iner
(K-Y5-11). Çözücüleri çağıran 71 işlev ve 52 politika DEĞİŞMEZ.

**Yönetici ekranında görünür fark (dört yer):** (1) Ayarlar › Kampüsler: kampüs formundaki "Sorumlu" seçimi ve
sayfanın altındaki "Personel Ataması" bölümü kalkar; ayar aramasındaki "Personel Ataması" girdisi kalkar. Kampüs
listesi, ekleme, düzenleme, pasife alma aynen kalır. (2) Genel Durum'daki "Personel" sayısı artık HESAP değil
personel KAYDI sayar (K-Y5-13 — kullanıcı kararı). (3) Yönetici (`admin`) üyeliği bugün yalnız atandığı kampüsü
görüyor; bu koşudan sonra kurucu gibi bütün kampüsleri görür. (4) Geliştirme verisindeki üç demo hesap (öğretmen,
veli, muhasebe) kalkar; demo okulun çocukları, velileri, personeli ve kayıtları durur.

**Yaklaşım:** Dört paket, iki evre. **Evre A:** P1 (duman dosyasına yapı ve davranış iddiaları — ÖNCE kırmızı; sonra
migration ve tohum; veritabanı sahibi) ‖ P3 (kampüs arayüzü ve vitest) ‖ P4 (sunucu programı, e2e dosya silme, belge
notları). **Evre B:** lider P1'i kabul ettikten sonra P2 açılır (pgTAP uyarlaması; veritabanı sahipliği P1'den P2'ye
geçer). Evre B'ye geçerken lider kullanıcıdan ayrı bir mesaj ister (yeni oturum yalnız kullanıcı mesajıyla başlayan
turda açılır).

**Taban:** HEAD `8983ea16` (`dev`). Yerel katalog (2026-12-07): public işlev **180** · tablo **73** · politika **106**
(+ storage 13) · görünüm 2 · pgTAP 117 dosya / 5 309 iddia · sunucu programı 16 · vitest 399 dosya / 7 356 · e2e 31
spec 60 / 60. Son migration damgası `20261210100000`. Yeni npm paketi YOK.

## Kanıt (lider ölçtü, 2026-12-07; `docker exec supabase_db_anaokulu psql`, `git grep`, ölçüm deneyi)

| Olgu | Ölçüm |
|---|---|
| `user_locations` | 5 kolon (`organization_id`, `id`, `user_id`, `location_id`, `created_at`); 6 kısıt, 5 dizin; 3 politika (`user_locations_select` / `_insert` / `_delete`, hepsi `locations.manage` kapılı; okuma ayrıca `user_id = auth.uid()`); tohum sonrası 2 satır (tetikleyicinin öğretmen ve muhasebe için yazdığı). Başka tablodan bu tabloya yabancı anahtar YOK |
| Tetikleyici | `org_member_default_location` (`organization_members`, `after insert`) → `assign_default_location()`: yeni üyelik `admin` / `teacher` / `accounting` ve okulda tek etkin kampüs varsa `user_locations` satırı yazar |
| Tabloyu okuyan işlev (4) | `assign_default_location` · `current_location_ids` · `g41_actor_location_ids` · `user_can_access_location` |
| `current_location_ids(p_org)` (bugün) | `owner` → okulun bütün kampüsleri `union` `admin` / `teacher` / `accounting` → `user_locations` satırları. Çağıran: 71 işlev, 52 politika |
| `g41_actor_location_ids(p_org, p_actor_id)` (bugün) | aynı biçim, `g41_actor_role` ile; çağıran `lottery_draw`, `lottery_set_stage`. Hakları yalnız `postgres` |
| `user_can_access_location` | yaşayan çağıranı YOK: politika 0, işlev gövdesinde yalnız `save_daily_bulletin` içindeki bir YORUM ("KULLANILMAZ"). Aşama planındaki "`save_daily_bulletin` çağırıyor" kaydı yanlıştı |
| Gözden geçirilenler | `g41_actor_role`: rol sabiti yok, DEĞİŞMEZ · `get_org_health_consent_status`: `v_role in ('owner', 'admin')` süzgeci ve kampüs süzgeci aynen kalır, DEĞİŞMEZ · `current_org_yonetim_ids` Y5-2'de düştü |
| Yorum dışı `'teacher'` / `'accounting'` sabiti taşıyan işlev (3) | `assign_default_location`, `current_location_ids`, `g41_actor_location_ids` — bu koşudan sonra 0 |
| Görünüm bağımlılığı | `v_dashboard_stats_by_location` `user_locations` tablosuna BAĞLI (`staff_count`: kampüse atanmış üye hesabı sayısı) — tablo düşmeden önce görünüm yeniden yazılmak zorunda (deneyin ilk turu burada durdu). `v_dashboard_stats` `staff_count`: okulun `owner` / `admin` / `teacher` / `accounting` üyelik sayısı. İki görünüm de `security_invoker=true`; hakları `authenticated=r` |
| "Personel" sayısının tüketicisi | `features/dashboard/api.ts` (`staff_count` → `staffCount`) → `routes/dashboard.tsx` tek `Stat` (`DASHBOARD_METIN.istatistik.personel`) |
| `locations.manager_id` | `uuid`, boş olabilir; `locations_manager_id_fkey` (→ `profiles`, `on delete set null`); dolu satır 0; anan işlev 0, politika 0, pgTAP dosyası 0 |
| Sunucu programı | `manage-bulletin-photos/index.ts` `assertBulletinAccess`: `owner` geçer, `admin` için `user_locations` satırı arar. Başka sunucu programı tabloyu okumuyor |
| Uygulamadaki okuyanlar | `features/locations/api.ts` (`manager_id` seçimi ve yükü, `locationKeys.staff`, `fetchLocationStaff` / `assignLocationStaff` / `unassignLocationStaff`) · `components/kampus-form-dialog.tsx` ("Sorumlu" seçimi; `fetchMembers`) · `components/kampus-personel-atama.tsx` (tek kullanıcısı Kampüsler sayfası) · `routes/settings/okul/kampusler.tsx` · `features/locations/messages.ts` · `features/settings/ayar-dizini.ts` (`ayar-kampus-personel`) · `packages/shared/src/locations.ts` (`locationFormSchema.managerId`) · showcase `kampus-section.tsx`, `sofor-section.tsx` · `features/staff/api.ts` `fetchMembers` (bu iki bileşen dışında kullanıcısı yok) |
| vitest | `managerId` / `manager_id` taşıyan 56 test dosyası (83 satır; çoğu `LocationRow` fikstüründe `managerId: null`) + `features/ayar-gruplari.test.ts`, `features/staff-api.test.ts` |
| Tohum (`supabase/seed.sql`) | 4 hesap (`demo-mudur`, `demo-ogretmen`, `demo-veli`, muhasebe), 4 üyelik. Rol dışı üç hesabın kimliği 19 satırda geçiyor; kayıtlardaki izleri (deneyde ölçüldü): `absence_notices.requested_by` 1 · `announcement_templates.created_by` 1 · `attendance.recorded_by` 1 · `child_contacts.requested_by` 1 · `child_documents.updated_by` 3 · `daily_reports.created_by` 1 · `medication_logs.given_by` 2 · `payments.received_by` 1 · `user_legal_acceptances` 6 satır. Tohum `user_locations` ya da `manager_id` yazmıyor |
| e2e | rol dışı demo hesabı kullanan tek dosya `kapali-hesap.spec.ts` (3 test; başlık yorumu "Y5'te seed'deki demo hesaplarla birlikte bu spec de kalkar"). `helpers/kurulum.ts` ve `fikstur-deseni.ts` rol fikstürü üretmiyor (yalnız yorum) |
| pgTAP ve tohum | tohumdaki rol dışı üç hesabın kimliğini ya da e-postasını anan pgTAP dosyası 0 |
| Ölçüm deneyi (taslak söküm + tohum benzetimi yerel yığına uygulandı; sonra `db reset` ile geri alındı, 73 / 106 / 13 / 180, `user_locations` 2 satır, 4 hesap doğrulandı) | sıra hatasız (`cascade` gerekmedi; görünümler tablodan ÖNCE yeniden yazılınca) · katalog tablo **72** / politika **103** / storage 13 / işlev **178** · hesap 1, üyelik 1, profil 1 · **29 pgTAP dosyası kırmızı** (`Tests=4198`): 147 + aşağıdaki 28 dosya; 20'si fikstürde `user_locations` yazdığı için ilk iddiadan önce kesildi |
| Deneyde fikstürü geçen kırıklar | `113` (7, 23), `115` (26 iddia; ilki "admin erişilemeyen kampüs çocuğunu GÖRMEZ", gerisi zincirleme), `35` (56: `yetkisiz` yerine `sube_atanmadi`), `12` (5, 16: `staff_count`), `95` (8: yazma hakkı listesi 9 kalem; 25: politika işlevi listesi 5) — hepsi "yönetici atanmadığı kampüse erişemez" ya da düşen nesne iddiası |
| `teknik-mimari.md` | P4 arama kalıbıyla 18 satır |
| Öbür canlı belgeler | `README*`, `docs/*.md`, `docs/runbooks`, `legal`, `emails`, `.github`: eşleşme 0 (yalnız tarihli rapor / kart) |

## Kullanıcı kararı (onayda seçilir)

- **K-Y5-13 — Genel Durum'daki "Personel" sayısı.** Bugün HESAP sayıyor (kurucu + yönetici + öğretmen + muhasebe
  üyelikleri; kampüs kırılımında kampüse atanmış hesaplar). Tek hesap kalınca sayı hep 1 olur.
  **(a) Önerilen:** sayı etkin PERSONEL KAYDINI sayar (`staff_members.active`) — okul genelinde ve kampüs
  kırılımında (her personel kaydının kampüsü zaten zorunlu). Ekran ve etiket değişmez; yalnız iki görünümün
  `staff_count` alt sorgusu değişir. (b) Sayaç ekrandan kalkar (görünüm kolonu + ekran + 6 test dosyası; P3 büyür).
  (c) Hesap saymaya devam eder (kampüs kırılımında kurucu / yönetici sayısı; hep 1). Kart (a)'ya göre yazıldı;
  başka seçenek seçilirse kart düzeltilip yeniden onaya gelir.

## Aşama planında düzeltme (bu kartla onaya gelir)

1. **Koşu ikiye bölünür.** Bu koşu yalnız kampüs–hesap eşlemesi sökümü ve tohumdur. K-Y5-11'in pgTAP yarısı — pgTAP
   dosyalarındaki öğretmen / veli / muhasebe üyelik fikstürlerinin ve onlara dayanan iddiaların süpürülmesi
   (`'teacher'` 86, `'parent'` 59, `'accounting'` 22 dosya; `44_muhasebe_rol.sql`; Y5-3 devrindeki kampüs kapısı
   iddiaları) — ayrı koşu **Y5-4b** olur. Gerekçe: bu iş hiçbir şeyi kırmıyor (takım onsuz yeşil), dosya sayısı tek
   pakete sığmıyor ve her dosyada iddia düzeyinde karar istiyor. Aşama planı 8 → 9 koşu; Y5-5 … Y5-7 numaraları
   değişmez.
2. **Sayım hedefleri:** tablo 73 → **72** · politika 106 → **103** · işlev 180 → **178** (plandaki 105 / 181 eski
   tabana göreydi).
3. **`user_can_access_location` düşer**; yaşayan çağıranı yok (`save_daily_bulletin` yalnız yorumda anıyor).
4. **İki görünüm yeniden yazılır** (`v_dashboard_stats_by_location` tabloya bağlı; plan anmıyordu) — K-Y5-13.
5. **Sunucu programı işi var:** `manage-bulletin-photos` `user_locations` okuyor (plan anmıyordu) — P4.
6. **`kapali-hesap.spec.ts` bu koşuda silinir** (demo hesaplarla birlikte; K-Y5-10 Y5-5'e yazmıştı). Kapalı hesap
   EKRANI ve vitest'i Y5-5'te kalkar. e2e 31 → 30 spec, 60 → 57 test.
7. **e2e altyapısı değişmez:** `helpers/kurulum.ts` ve `fikstur-deseni.ts` rol fikstürü üretmiyor.
8. **`g41_actor_role` ve `get_org_health_consent_status` değişmez** (gözden geçirildi).
9. **pgTAP uyarlaması 28 dosyadır** (+ P1'in duman dosyası); liste ölçüm deneyinden.

## Lider kararları (onayda bağlayıcı; itiraz edilebilir)

- **F1 — Duman dosyası (ÖNCE kırmızı).** `147_y5_yonetici_duman.sql`: (i) "Y5-3 öğretmen ve muhasebe fikstürü"
  bloğundaki `insert into user_locations …` deyimi silinir, onu anlatan yorum güncellenir; mevcut 204 iddia ve öbür
  fikstür satırları değişmez. (ii) A okuluna etkin bir `admin` üyeliği eklenir (yeni hesap; dosyanın SONUNDA, mevcut
  sayım iddialarından sonra — (a) … (o) sayıları değişmesin). (iii) Dosyanın sonuna 16 iddia eklenir (`plan(204)` →
  `plan(220)`):
  - (p) yapı — 9: `hasnt_table('public', 'user_locations', …)` · `hasnt_column('public', 'locations', 'manager_id',
    …)` · `pg_proc` içinde `assign_default_location` yok · `user_can_access_location` yok · `pg_trigger` içinde
    `org_member_default_location` yok · `current_location_ids` ve `g41_actor_location_ids` gövdeleri
    (`pg_get_functiondef`) `user_locations`, `'teacher'`, `'accounting'` içermez (2 iddia) · iki görünümün tanımı
    (`pg_get_viewdef`) `organization_members` ve `user_locations` içermez VE ikisi de `security_invoker=true` taşır
    (2 iddia).
  - (q) davranış — 7: A kurucusu için `current_location_ids(A)` tam 2 kampüs döner · A yöneticisi (`admin`) için
    tam 2 · `admin`, A'nın iki kampüsündeki çocukların ikisini de görür (kampüs başına bir çocuk fikstürü; dosyadaki
    mevcut fikstür yetmiyorsa eklenir) · öğretmen için `current_location_ids(A)` 0 satır · muhasebe için 0 satır ·
    B kurucusu için `current_location_ids(A)` 0 satır · A kurucusu `v_dashboard_stats_by_location` içinde Merkez
    kampüsünün `staff_count` değerini o kampüsteki etkin personel fikstürü sayısına eşit görür (beklenen ≥ 1).
  Migration yokken kırmızı beklenen: (p)'nin 9'u, (q)'nun `admin` iki iddiası ve `staff_count` iddiası — en az 12.
  Öbür dördü önce de sonra da yeşildir (kurucunun ve rol dışı üyeliklerin davranışını kilitler; Review Focus 4).
- **F2 — Çözücüler (gövde KATALOGDAN, `create or replace`, imza / öznitelik / ACL aynı).**

  ```sql
  -- current_location_ids(p_org uuid)
  select l.id
  from locations l
  where l.organization_id = p_org
    and coalesce(public.current_role(p_org), '') in ('owner', 'admin');

  -- g41_actor_location_ids(p_org uuid, p_actor_id uuid)
  select l.id
  from locations l
  where l.organization_id = p_org
    and coalesce(public.g41_actor_role(p_org, p_actor_id), '') in ('owner', 'admin');
  ```

  `union` dalı tümüyle çıkar. Pasif kampüs süzgeci EKLENMEZ (bugün de yok). Başlık satırları (`returns setof uuid`,
  `language sql`, `stable`, `security definer`, `set search_path`) katalogdakiyle aynı.
- **F3 — Görünümler (K-Y5-13 (a)).** `create or replace view … with (security_invoker = true) as …` — tanım
  `pg_get_viewdef` çıktısından alınır; yalnız `staff_count` alt sorgusu değişir, öbür kolonlar, sıra ve tipler
  BİREBİR kalır:

  ```sql
  -- v_dashboard_stats_by_location
  (select count(*) from staff_members s
    where s.location_id = l.id and s.organization_id = l.organization_id and s.active) as staff_count
  -- v_dashboard_stats
  (select count(*) from staff_members s
    where s.organization_id = o.id and s.active) as staff_count
  ```

  `with (security_invoker = true)` YAZILMAK ZORUNDADIR (`create or replace view` seçenek verilmezse mevcut seçeneği
  siler; `52_kampus_parametre` bu seçeneği ölçer). `grant` / `revoke` yazılmaz (haklar korunur; P1 önce / sonra
  `relacl` karşılaştırır).
- **F4 — Düşenler ve sıra.** Tek migration `supabase/migrations/20261211100000_y5_kampus_hesap_eslemesi.sql`; başında
  geri alma yorumu (düşen tablo, politika, tetikleyici, kolon ve iki işlevin tanımını taşıyan migration adları;
  "tablo ve kolon geri eklenir ama içeriği geri gelmez" notu — K-YW-2). Sıra: `drop trigger
  org_member_default_location on public.organization_members` → `drop function public.assign_default_location()` →
  iki çözücü (F2) → iki görünüm (F3) → `drop function public.user_can_access_location(uuid, uuid, uuid)` → `drop table
  public.user_locations` (politikalar, kısıtlar, dizinler tabloyla düşer) → `alter table public.locations drop column
  manager_id`. `cascade` YOK. Yeni işlev yok (G40 üçlü revoke gerekmez); `grant` / `revoke` yazılmaz; alt sorgulu
  `not in` yazılmaz.
- **F5 — Tohum (`supabase/seed.sql`, K-Y5-11).** `auth.users` ve `organization_members` içinde yalnız `demo-mudur`
  (kimlik `90000000-0000-0000-0000-000000000001`, `owner`) kalır; öğretmen, veli ve muhasebe hesaplarının `insert`
  satırları, profil güncellemeleri ve hukuki onay satırları çıkar. Bu üç hesabı gösteren kayıt kolonları
  (`requested_by`, `created_by`, `recorded_by`, `updated_by`, `given_by`, `received_by` — Kanıt tablosundaki 8 kolon)
  kurucunun kimliğine çevrilir; satırların kendisi DURUR. Demo okulun çocukları, veli KAYITLARI ("Demo Veli"),
  personel KAYITLARI ("Demo Öğretmen") ve öbür verisi değişmez. Dosya başındaki "Demo girişler" yorumu güncellenir.
- **F6 — Sunucu programı.** `manage-bulletin-photos/index.ts` `assertBulletinAccess`: `user_locations` sorgusu
  kalkar; kurucu VE yönetici geçer, öbür rol geçmez (`role === 'owner' || role === 'admin'`). Kullanılmaz kalan
  parametreler ve çağrı yerlerindeki argümanlar çıkar; işlevin üstündeki "TUZAK" yorumu ve dosyadaki öbür
  `user_locations` yorumu yeni duruma göre kısaltılır. Başka davranış değişmez.
- **F7 — pgTAP uyarlama kuralları (sahte yeşil yasağı).**
  (a) `insert into user_locations …` fikstürü silinir (tablo yok).
  (b) "Yönetici (`admin`) atanmadığı kampüsün satırını GÖREMEZ" okuma iddiası: aynı numarada "yönetici okulunun öbür
  kampüsünü de GÖRÜR" olumlusuna çevrilir (beklenen sayı fikstürden; 0 değil).
  (c) "Yönetici atanmadığı kampüs için işlem yapamaz" (`yetkisiz` / `gecersiz_girdi` / `sube_atanmadi`) yazma ve işlev
  iddiası: aynı numarada ya "kendi okulunun öbür kampüsünde işlem GEÇER" olumlusuna ya da "BAŞKA OKULUN kampüsü →
  reddedilir" olumsuzuna çevrilir. Olumlu çağrının yan etkisi sonraki iddiaları bozuyorsa (örnek: `115`) ikinci yol
  seçilir ya da çağrı ayrı fikstür satırıyla kurulur. Seçilen yol ve gerekçesi raporda iddia iddia yazılır.
  (d) Öğretmen / muhasebe / veli kimliğiyle yazılmış iddialar ve üyelik fikstürleri (`organization_members`) DURUR
  (süpürme Y5-4b); yalnız `user_locations` satırları çıkar. Bu iddialar rol kapısında düşmeye devam eder.
  (e) Düşen nesneyi sınayan iddia (`user_locations` yapısı / politikaları / hakları, tetikleyicinin yazdığı satır,
  `user_can_access_location`, `assign_default_location`): aynı numarada yokluk iddiasına çevrilir; karşılığı yoksa
  silinir ve gerekçesi raporlanır (`plan()` düşer).
  (f) `staff_count` iddiaları (`12_dashboard`, `52_kampus_parametre`): personel kaydı fikstürüyle yeniden kurulur;
  beklenen değer ≥ 1 ve fikstürden türer (0 = 0 iddiası kabul edilmez).
  (g) `95_g40_grant_paritesi`: yalnız iki liste — `authenticated` tablo yazma hakkı listesi (9 → 8 kalem;
  `user_locations` çıkar) ve politika işlevi listesi (5 → 4; `user_can_access_location` çıkar). Başka iddia değişmez.
  (h) Okul izolasyonu ve kurucu iddiaları zayıflatılmaz. `skip` / `todo` eklenmez. Her dosya için `plan()` farkı
  gerekçesiyle raporlanır.
- **F8 — Uygulama (P3).**
  - Kampüs formu: `locationFormSchema.managerId`, `LocationRow.managerId`, satır tipi, seçim metnindeki `manager_id`,
    eşleme ve yük; `kampus-form-dialog.tsx` içindeki "Sorumlu" alanı, üye sorgusu ve `fetchMembers` ithali çıkar.
    Formun öbür alanları ve üç durumu değişmez.
  - Personel ataması: `kampus-personel-atama.tsx` SİLİNİR; `kampusler.tsx` içindeki bölüm, `personelKirli` durumu ve
    yalnız o bölüme hizmet eden `KaydedilmemisUyari` kullanımı çıkar; `api.ts` içindeki `locationKeys.staff`,
    `fetchLocationStaff`, `assignLocationStaff`, `unassignLocationStaff` çıkar; `ayar-dizini.ts` içindeki
    `ayar-kampus-personel` girdisi çıkar.
  - `features/staff/api.ts`: dosyanın bütün dışa aktarımları (`staffKeys`, `MemberRow`, `fetchMembers`) kullanıcısız
    kalır; dosya ve testi `tests/features/staff-api.test.ts` SİLİNİR (koşu içi düzeltme, Koşu kaydı; ilk yazımda
    "öbür dışa aktarımlar durur" deniyordu — yanlıştı).
  - `features/locations/messages.ts`: yalnız kullanılmaz kalan anahtarlar (`alanlar.managerId`, `personel` grubu ve
    varsa yalnız onlara ait hata eşlemeleri) çıkar.
  - Showcase: `kampus-section.tsx` ve `sofor-section.tsx` fikstürlerinden `managerId`; personel ataması örneği varsa
    o örnek çıkar.
  - Testler: 56 dosyada `LocationRow` fikstüründeki `managerId` satırı çıkar (başka değişiklik yok); "Sorumlu" ve
    "Personel Ataması"nı sınayan testler silinir (gerekçesiyle raporlanır).
  - Arayüzde görünen yeni metin YOK. Sayfadaki `can('locations.manage')` dalı ve yetkisiz durumu Y5-5'e kalır.
    `frontend-design` becerisi devrededir. Genel Durum ekranı ve `features/dashboard/**` DEĞİŞMEZ (K-Y5-13 (a)).
- **F9 — Bu koşuda DOKUNULMAZ:** çözücüleri çağıran 71 işlev ve 52 politika · `lottery_draw` / `lottery_set_stage`
  gövdeleri (içlerindeki alt sorgulu `not in` yeni migration'a taşınmaz) · `save_daily_bulletin` içindeki bayat
  yorum (Y5-7) · `organization_members` rol CHECK kısıtı · pgTAP'teki rol dışı üyelik fikstürleri ve
  `44_muhasebe_rol.sql` (Y5-4b) · kapalı hesap ekranı, `routes/guards.tsx`, `usePermission` / `can()` dalları (Y5-5)
  · `packages/shared/src/permissions.ts` içindeki `user_locations` yorumu (Y5-7) · tohumdaki personel kaydının
  e-posta alanı · öbür e2e dosyaları ve `e2e/helpers/**`.
- **F10 — Belgeler (P4):** Y5-3b P4 kalıbı — canlı anlatıma tarihli not, anlatım yeniden yazılmaz.
- **F11 — Liste dışı test dosyası (önceden onaylı istisna, Y5-1 F8 kalıbı):** bir paket kendi sildiği nesneyi sınayan
  ya da kaldırdığı tip alanını fikstüründe taşıyan, listede olmayan bir test dosyasıyla (`apps/web/tests/**`,
  `supabase/tests/**`) karşılaşırsa durmaz; yalnız o iddiaları / fikstür alanlarını uyarlar ya da siler ve raporda
  dosyayı, değişikliği, gerekçeyi yazar. Liste dışı kaynak, migration, sunucu programı, e2e ya da belge için kural
  değişmez: DUR ve sor.

## Silme listesi (birebir; onayla birlikte silinir)

- **Dosya (4):** `apps/web/src/features/locations/components/kampus-personel-atama.tsx` ·
  `apps/web/e2e/kapali-hesap.spec.ts` · `apps/web/src/features/staff/api.ts` ·
  `apps/web/tests/features/staff-api.test.ts` (son ikisi koşu içinde eklendi — kullanıcı onayı 2026-12-07, Koşu
  kaydı).
- **Veritabanı:** `user_locations` tablosu (3 politika, 6 kısıt, 5 dizin, 2 satır) · `org_member_default_location`
  tetikleyicisi · `assign_default_location()` · `user_can_access_location(uuid, uuid, uuid)` · `locations.manager_id`
  kolonu ve `locations_manager_id_fkey`.
- **Tohum:** öğretmen, veli ve muhasebe demo hesapları, üyelikleri, profil güncellemeleri ve hukuki onay satırları.
- **Kod blokları:** F6'daki sorgu · F8'deki alan, bölüm, üç API işlevi, `fetchMembers`, mesaj anahtarları, ayar dizini
  girdisi ve onları sınayan testler · F7 (a) ve (e) kapsamındaki pgTAP fikstür deyimleri ve iddiaları (rapor
  edilerek).
- Yeni dosya (1): `supabase/migrations/20261211100000_y5_kampus_hesap_eslemesi.sql`.

## Paketler arası arayüz (önceden sabit)

- **Veritabanı sahipliği:** Evre A'da `db reset` / `test db` YALNIZ P1; Evre B'de YALNIZ P2. P3 ve P4 veritabanı
  komutu koşmaz. e2e'yi ve `npm run build`'i hiçbir paket koşmaz — lider koşar. Evre A sonunda pgTAP takımının 147
  dışındaki 28 dosyası KIRMIZIDIR (beklenen ara durum); P2 yeşile çevirir.
- **`staff_count`:** kolon adı ve tipi (`bigint`) iki görünümde aynı kalır; P3 `features/dashboard/**` dosyalarına
  dokunmaz.
- **`locations` seçimi:** P1 kolonu düşürür, P3 seçim metninden `manager_id` çıkarır. Arada kalan durumda (yalnız
  biri uygulanmışsa) kampüs listesi PostgREST hatası verir — iki paket aynı evrede biter, e2e'yi lider ikisi de
  bitince koşar.
- **Dosya sınırı:** `supabase/migrations/**`, `supabase/seed.sql` ve `147_y5_yonetici_duman.sql` P1'in; öbür
  `supabase/tests/**` dosyaları P2'nin; `packages/**` ve `apps/web/src/**`, `apps/web/tests/**` P3'ün;
  `supabase/functions/manage-bulletin-photos/index.ts`, `apps/web/e2e/kapali-hesap.spec.ts` ve `teknik-mimari.md`
  P4'ün. Öbür `supabase/functions/**` ve `apps/web/e2e/**` dosyaları hiçbir paketin değildir.
- **Her brief'e yazılır:** depo dosyası yalnız Edit aracıyla değişir — betikle toplu düzenleme, `git checkout` /
  `git restore` / `git stash` YOK · arka planda koşan test bitmeden tur kapatılmaz, rapor sonuçla aynı turda yazılır
  · commit, dal, push yok · gizli değer hiçbir çıktıya yazılmaz · `graphify update` koşulmaz (lider koşar).

## Paketler

### P1 — Duman iddiaları, migration, tohum · efor `high` · Evre A · veritabanı sahibi

**Yeni:** `supabase/migrations/20261211100000_y5_kampus_hesap_eslemesi.sql` (F2 … F4).

**Değişir:** `supabase/tests/database/147_y5_yonetici_duman.sql` (F1) · `supabase/seed.sql` (F5).

**Sıra (bağlayıcı):** iki çözücünün gövdesi (`pg_get_functiondef`), iki görünümün tanımı (`pg_get_viewdef`),
`relacl` / `reloptions` değerleri ve tohumdaki 8 kolonun satır sayıları scratchpad'e dökülür → duman dosyası (F1)
yazılır → migration YOKKEN koşulur ve kırmızı görülür → migration ve tohum yazılır → `db reset` → 147 yeşil →
dökümler yeniden alınır ve öncekiyle karşılaştırılır.

**Kabul:**
1. Kırmızı kanıtı (migration yokken): 147 numaralı dosya sonuna dek koşar (fikstürde kesilmez) ve en az şu iddialar
   BAŞARISIZ — (p) 9, (q) `admin` iki iddiası ve `staff_count` iddiası; toplam en az 12. Liste raporda.
2. `npx -y supabase@2.122.0 db reset` → hatasız (tohum dahil). `npx -y supabase@2.122.0 test db` çıktısında 147
   numaralı dosya `plan(220)` ile `ok`; öbür dosyalardaki kırmızı beklenen ara durumdur, P1 onlara dokunmaz.
3. `git diff supabase/tests/database/147_y5_yonetici_duman.sql` → silinen satırlar yalnız `select plan(204);`,
   `insert into user_locations …` deyimi ve güncellenen yorum satırları.
4. Katalog sayımı: public tablo **72**, politika **103**, storage politika **13**, işlev **178**, görünüm **2**
   (komut + çıktı raporda).
5. Yapı: `information_schema.tables` içinde `user_locations` **0** · `locations` için `manager_id` kolonu **0** ·
   `locations` kısıtları tam 6 (`locations_capacity_check`, `locations_name_check`,
   `locations_organization_id_fkey`, `locations_organization_id_id_key`, `locations_organization_id_name_key`,
   `locations_pkey`) · `organization_members` üzerinde kullanıcı tetikleyicisi **0** · `pg_proc` içinde
   `assign_default_location` ve `user_can_access_location` **0**.
6. Son-gövde taraması: public işlevlerin `pg_get_functiondef` çıktısında, yorum satırları hariç, `user_locations`
   anan **0** · `user_can_access_location` anan **0** · yorum dışı `'teacher'` ya da `'accounting'` sabiti taşıyan
   **0** · `pg_policies` (public + storage) içinde `user_locations` anan **0** · iki görünümün tanımında
   `organization_members` ve `user_locations` **0**.
7. Çözücü karşılaştırması: iki işlev için önce / sonra dökümünün `diff` çıktısı raporda; fark yalnız F2'deki gövde
   değişimidir. İkisinin `proacl`, `proowner`, `prosecdef`, `provolatile`, `proconfig` değerleri öncekiyle aynı.
8. Görünüm karşılaştırması: iki görünüm için önce / sonra `pg_get_viewdef` `diff` çıktısı raporda; fark yalnız
   `staff_count` alt sorgusudur. `reloptions` iki görünümde `{security_invoker=true}`; `relacl` öncekiyle aynı;
   kolon adları, sırası ve tipleri (`information_schema.columns`) öncekiyle aynı.
9. Migration'ın ilk yorum bloğu geri alma adımlarını taşır; dosyada `cascade` 0; yorum dışı `not in (select` 0;
   `grant` / `revoke` 0.
10. Tohum: `db reset` sonrası `auth.users` **1**, `organization_members` **1** (`owner`, `active`), `profiles`
    **1**; Kanıt tablosundaki 8 kolonda kurucu dışı kimlik taşıyan satır **0**; aynı 8 tablonun satır sayıları
    sökümden öncekiyle aynı (önce / sonra raporda); `guardians`, `staff_members`, `children` satır sayıları aynı.
    `grep -cE "90000000-0000-0000-0000-00000000000[234]" supabase/seed.sql` → **0**.
11. `apps/web` içinde `npx vitest run tests/migration-not-in-guard.test.ts tests/shared/audit-actions.test.ts tests/shared/audit-katalog-dokuman-paritesi.test.ts tests/features/dashboard-api.test.ts tests/features/meb-calendar.test.ts tests/legal-sql-paritesi.test.ts tests/yas-grubu-sql-paritesi.test.ts tests/shared/announcements.test.ts tests/shared/attendance.test.ts tests/shared/attendance-alerts.test.ts tests/shared/children.test.ts tests/shared/fees.test.ts tests/shared/receipts.test.ts tests/abonelik-kalinti-bekcisi.test.ts tests/platform-kimlik-kalinti-bekcisi.test.ts tests/rol-kalinti-bekcisi.test.ts`
    → hepsi geçer (migration ve tohum okuyan testler). Kırmızı çıkan olursa P1 migration'ı ya da tohumu düzeltir;
    yalnız bu komutta adı geçen bekçi dosyalarındaki SAYIM tabanı (ölçülen değere) lider izniyle güncellenebilir.

### P2 — pgTAP uyarlaması · efor `high` · Evre B (lider P1'i kabul ettikten sonra) · veritabanı sahibi

**Değişir (tam liste; ölçüm deneyinde kırmızıya dönen 28 dosya):** `supabase/tests/database/` altında
`12_dashboard`, `35_absence_notices`, `45_locations`, `46_lokasyon_izolasyon`, `47_lokasyon_damga`,
`48_lokasyon_okuma`, `49_lokasyon_yetki`, `50_nakil_rpc`, `52_kampus_parametre`, `54_drivers`, `55_driver_rpc`,
`56_driver_rota`, `60_bulletins_sema`, `61_bulletins_rpc`, `68_g26_erisim_grant`, `80_g30_bildirim_sayaclari`,
`81_g30_gelir`, `83_g30_dekont`, `95_g40_grant_paritesi`, `96_g41_sema_b`, `98_g41_akis_a`, `98_g41_akis_b`,
`98_g41_akis_c`, `112_g64_import_children`, `113_g66_sube_dagitimi`, `115_g67_yil_devri`,
`142_g114_duyuru_hedef_rls`, `145_y4_gorusme_notlari` (hepsi `.sql`). `147_y5_yonetici_duman.sql`, migration ve
tohum DEĞİŞMEZ.

Ölçüm notu: deneyde yalnız `12`, `35`, `60` (100 iddiadan 89'u), `68` (25'ten 10'u), `95`, `96` (90'dan 83'ü),
`98_g41_akis_a` (141'den 111'i), `113`, `115` fikstürü geçip ilerledi; öbür 19 dosya ilk `user_locations` yazımında
kesildi — fikstür düzelince ortaya çıkacak iddia kırıkları bu dosyaların içindedir (en çok `45_locations`,
`49_lokasyon_yetki`, `46_lokasyon_izolasyon`, `48_lokasyon_okuma`, `98_g41_akis_b` / `_c`). `user_locations` sözcüğü
geçip kırmızıya dönmeyen dört dosya (`86`, `101`, `123`, `125`) yalnız yorumda anıyor; dokunulmaz (Y5-7).

**Kabul:**
1. `npx -y supabase@2.122.0 test db` → `Result: PASS`; `Files=117`; 147 numaralı dosya değişmeden `ok`. P2
   `db reset` koşmaz (gerekirse lidere sorar).
2. Rapor tablosu: değişen her dosya için `plan()` önce → sonra; çevrilen ya da silinen her iddia, uygulanan F7 kuralı
   (b / c / e / f / g) ve gerekçesi; F7 (c)'de seçilen yol iddia iddia.
3. `git grep -nE "insert into (public\.)?user_locations|from (public\.)?user_locations|user_can_access_location|assign_default_location|org_member_default_location|manager_id" -- supabase/tests`
   çıktısında kalan her satır bir yokluk iddiası ya da yorumdur; raporda satır satır gösterilir.
4. `grep -cE "insert into (public\.)?organization_members" supabase/tests/database/*.sql` toplamı önce → sonra;
   beklenen: değişmez (F7 d; taban P1 sonrası lider ölçümüyle brief'e yazılır).
5. `git diff -- supabase/tests | grep -cE "^\+.*\b(skip|todo)\("` → **0**.
6. `git diff --stat -- supabase/tests/database/43_role_can.sql supabase/tests/database/44_muhasebe_rol.sql` → boş.
   `95_g40_grant_paritesi.sql` farkı yalnız F7 (g)'deki iki liste ve onların sayı / başlık metnidir.
7. Olumluya çevrilen her iddianın beklenen değeri 0'dan büyüktür ya da çağrı `lives_ok` + etkilenen satır
   denetimidir (raporda iddia başına kanıt).
8. `apps/web` içinde `npx tsc --noEmit` → çıkış 0; `npx vitest run tests/rol-kalinti-bekcisi.test.ts tests/satir-atif-bekcisi.test.ts tests/abonelik-kalinti-bekcisi.test.ts tests/platform-kimlik-kalinti-bekcisi.test.ts`
   → geçer.

### P3 — Kampüs arayüzü ve vitest · efor `medium` · Evre A · `frontend-design` becerisi devrede

**Silinir:** `apps/web/src/features/locations/components/kampus-personel-atama.tsx`.

**Değişir (kaynak; tam liste):**
- `packages/shared/src/locations.ts`
- `apps/web/src/features/locations/api.ts`
- `apps/web/src/features/locations/messages.ts`
- `apps/web/src/features/locations/components/kampus-form-dialog.tsx`
- `apps/web/src/features/staff/api.ts`
- `apps/web/src/features/settings/ayar-dizini.ts`
- `apps/web/src/routes/settings/okul/kampusler.tsx`
- `apps/web/src/routes/dev/showcase/kampus-section.tsx`
- `apps/web/src/routes/dev/showcase/sofor-section.tsx`

**Değişir (vitest; `apps/web/tests/` altında, yalnız `managerId` fikstür satırı ve kırmızıya dönen iddialar):**
`components/app-shell.test.tsx` · `features/academic-year/use-devir.test.tsx` ·
`features/dashboard/kampus-kirilimi-kart.test.tsx` · `features/dashboard/kampus-kirilimi.test.tsx` ·
`features/documents/evrak-matrisi-kart.test.tsx` · `features/drivers/sofor-listesi-kart.test.tsx` ·
`features/health/saglik-tablosu-kart.test.tsx` · `features/hukuki-metin.test.tsx` ·
`features/locations-filter.test.ts` · `features/lottery-form-dialog.test.tsx` · `features/nakil-dialog.test.tsx` ·
`features/resmi-yazi.test.tsx` · `hooks/use-locations.test.tsx` · `print-alanlari.test.tsx` ·
`routes/announcements-index.test.tsx` · `routes/announcements-new.test.tsx` · `routes/attendance-index.test.tsx` ·
`routes/attendance-mazeret.test.tsx` · `routes/calendar.test.tsx` · `routes/children-detail-kart.test.tsx` ·
`routes/children-detail.test.tsx` · `routes/children-import.test.tsx` · `routes/children-kart.test.tsx` ·
`routes/children-list.test.tsx` · `routes/classes-detail.test.tsx` · `routes/classes-list.test.tsx` ·
`routes/dashboard.test.tsx` · `routes/documents.test.tsx` · `routes/fees-index.test.tsx` ·
`routes/fees-kart.test.tsx` · `routes/fees-plans-kart.test.tsx` · `routes/fees-plans.test.tsx` ·
`routes/finance-analytics-kart.test.tsx` · `routes/finance-analytics.test.tsx` · `routes/gallery.test.tsx` ·
`routes/health.test.tsx` · `routes/leave.test.tsx` · `routes/lottery-application-sihirbaz.test.tsx` ·
`routes/lottery-applications-kart.test.tsx` · `routes/lottery-applications.test.tsx` ·
`routes/lottery-draw.test.tsx` · `routes/lottery-results.test.tsx` · `routes/ozet-ogretmen.test.tsx` ·
`routes/ozet-veli.test.tsx` · `routes/reminders-manual.test.tsx` · `routes/reports-analytics.test.tsx` ·
`routes/settings-attendance-alerts.test.tsx` · `routes/settings-locations-kart.test.tsx` ·
`routes/settings-locations.test.tsx` · `routes/staff-import.test.tsx` · `routes/staff-vurgu-tekrar.test.tsx` ·
`routes/staff.test.tsx` · `routes/transport-soforler.test.tsx` · `routes/transport.test.tsx` ·
`ui/layout.test.tsx` · `ui/topbar-yardim.test.tsx` (56 dosya) · ayrıca `features/ayar-gruplari.test.ts` ve
`features/staff-api.test.ts`.

**Kabul (`apps/web` içinde):**
1. `npx tsc --noEmit` → çıkış 0.
2. `npx vitest run tests/routes/settings-locations.test.tsx tests/routes/settings-locations-kart.test.tsx tests/hooks/use-locations.test.tsx tests/features/locations-filter.test.ts tests/features/nakil-dialog.test.tsx tests/features/ayar-gruplari.test.ts tests/features/staff-api.test.ts tests/shared/use-locations-mock-bekcisi.test.ts tests/design-guard.test.ts tests/satir-atif-bekcisi.test.ts tests/rol-kalinti-bekcisi.test.ts`
   → hepsi geçer.
3. `npx vitest run` (tam) → **398** dosya geçer (koşu içi düzeltme: `staff-api.test.ts` silinir; ilk yazımda 399'du;
   Kabul 2 komutundan da aynı dosya çıkar). Test sayısı önce (7 356) → sonra; silinen
   ya da çevrilen her test gerekçesiyle raporda. Başka paketin yarım işinden gelen kırmızı raporlanır, dokunulmaz.
4. `npm run lint` → hata 0.
5. `git grep -nE "managerId|manager_id" -- apps/web/src apps/web/tests packages` → **0** satır.
6. `git grep -nE "fetchLocationStaff|assignLocationStaff|unassignLocationStaff|KampusPersonelAtama|kampus-personel-atama|ayar-kampus-personel|fetchMembers\b|personelKirli" -- apps/web/src apps/web/tests packages`
   → **0** satır (desen 2026-12-08'de kullanıcı onayıyla `fetchMembers` → `fetchMembers\b`: özgün desen ilgisiz
   `fetchMemberships` adını da yakalıyordu); `git grep -nE "from\('user_locations'\)" -- apps/web/src` → **0** satır.
7. `git diff --stat -- apps/web/src/features/dashboard apps/web/src/routes/dashboard.tsx` → boş (F8).
8. Raporda: Kampüsler sayfasında yönetici için kalan görünüm — hangi bölüm / alan duruyor, hangisi kalktı; üç durumun
   (yükleniyor / boş / hata) korunduğu; arayüze yeni metin eklenmediğinin beyanı (`git diff` içinde eklenen mesaj
   anahtarı 0); 56 dosyada `managerId` dışında değişen satır varsa dosya dosya gerekçesi.

### P4 — Sunucu programı, e2e dosya silme, belge notları · efor `medium` · Evre A

**Silinir:** `apps/web/e2e/kapali-hesap.spec.ts`.

**Değişir:** `supabase/functions/manage-bulletin-photos/index.ts` (F6) · `teknik-mimari.md` (F10).

**Belge işi:** `grep -nE "user_locations|user_can_access_location|assign_default_location|org_member_default_location|manager_id|kampus-personel-atama|Personel Ataması|g41_actor_location_ids|staff_count|demo-(ogretmen|veli)|kapali-hesap" teknik-mimari.md`
çıktısındaki her eşleşme (bugün 18) için karar: (a) canlı anlatım → bölüm ya da paragraf başına, dosyadaki mevcut
not kalıbıyla (`> **Y5-4 (2026-12-07):** … kaldırıldı`) tarihli not; anlatım yeniden YAZILMAZ (tam yeniden yazım Y10,
K-YW-49); (b) zaten "kaldırıldı / tarihçe" notu altında → dokunma; (c) §19 Karar Kaydı satırı → dokunma. Notlar şunları
söyler: kampüs–hesap eşlemesi kalktı, kurucu ve yönetici bütün kampüsleri görür · "Personel" sayısı personel kaydı
sayar (K-Y5-13) · tohum tek hesap · `kapali-hesap.spec.ts` silindi (31 → 30 spec), kapalı hesap ekranı Y5-5'e dek
vitest ile ölçülür · pgTAP'teki rol dışı üyelik süpürmesi Y5-4b.

**Kabul:**
1. Depo kökünde `npx -y deno@2.9.6 check supabase/functions/manage-bulletin-photos/index.ts` → çıkış 0.
2. `git grep -n "user_locations" -- supabase/functions` → **0** satır. `git diff
   supabase/functions/manage-bulletin-photos/index.ts` yalnız `assertBulletinAccess`, çağrı yerleri ve ilgili
   yorumları gösterir; rıza kapısı ve yükleme akışı satırları değişmez (raporda fark özeti).
3. `git status --short -- apps/web/e2e` → yalnız `D apps/web/e2e/kapali-hesap.spec.ts`. `git grep -n "kapali-hesap"
   -- apps/web/src apps/web/tests apps/web/e2e packages` → **0** satır (çıkarsa DUR ve lidere sor).
4. Belge rapor tablosu: her eşleşme için satırın başlığı, karar (a / b / c) ve yapılan değişiklik.
5. `node .claude/araclar/tablo-tara.js teknik-mimari.md` → §19 dışı üç sayaç 0.
6. `apps/web` içinde `npx vitest run tests/satir-atif-bekcisi.test.ts tests/shared/audit-katalog-dokuman-paritesi.test.ts tests/ef-cors-guard.test.ts tests/e2e-fikstur-deseni.test.ts tests/e2e-import-zinciri-bekcisi.test.ts`
   → geçer.
7. `git diff --stat teknik-mimari.md` yalnız ekleme / not düzeltmesi gösterir; silinen anlatım paragrafı yok.

## Review Focus (bu koşuya özgü)

1. **Çözücü boş küme döner; yönetici hiçbir şey göremez** (rol karşılaştırması ya da `coalesce` yanlış yazılırsa 52
   politika ve 71 işlev birden kapanır) → 147 (q) kurucu ve `admin` için tam 2 kampüs + iki kampüsün çocuğu; 147
   (a) / (b) mevcut 45 yönetici iddiası; `temel-akis` ve `operasyon` e2e.
2. **Çözücü fazla açılır** (rol süzgeci düşerse öğretmen / muhasebe / veli üyeliği kampüs kapısından geçer) → 147 (q)
   öğretmen ve muhasebe için 0 satır + (h) / (i) mevcut 64 iddia; son-gövde taraması.
3. **Görünüm `security_invoker` seçeneğini yitirir** (`create or replace view` seçeneği siler; başka okulun sayıları
   sızar) → 147 (p) iki görünüm iddiası + `52_kampus_parametre` seçenek iddiası + P1 kabul 8.
4. **Kampüs listesi istemciden bozulur** (seçim metninde kalan `manager_id` PostgREST 400 verir; kampüs seçici ve
   bütün kampüse bağlı ekranlar boş kalır) → P3 kabul 5 + tam e2e (kampüs seçici her ekranda yüklenir).
5. **Tohum yarım kalır** (bir kayıt hâlâ silinen hesabı gösterir → `db reset` yabancı anahtar hatası; ya da satır
   sessizce düşer, demo ekranı boşalır) → P1 kabul 10 (hesap 1, 8 tabloda satır sayısı aynı) + `aidat-belge`,
   `gelir-gider`, `gorusme-notlari`, `disa-aktarim` e2e (demo okul verisine dayanırlar).

## Lider kabulü (koşu sonunda)

`git diff --name-only` paket dosya listelerine karşı ölçülür · her paketin kabul ölçütü tek tek yeniden koşulur ·
`npx -y supabase@2.122.0 db reset` → `test db` (`Result: PASS`) · katalog sayımı (72 / 103 / 13 / 178) · `apps/web`
içinde `npx tsc --noEmit`, tam `npx vitest run`, `npm run build`, `npm run check:bundle`, `npm run check:headers`,
`npm run lint`, `npm run ui:tara` · depo kökünde 16 sunucu programı için `npx -y deno@2.9.6 check` ·
`docker restart supabase_edge_runtime_anaokulu` sonra tam e2e (30 spec, 57 test; özellikle `temel-akis`, `operasyon`,
`aidat-belge`, `gelir-gider`, `gorusme-notlari`, `disa-aktarim`) · gerçek tarayıcıda Ayarlar › Kampüsler (liste, form,
iki tema) ve Genel Durum "Personel" sayısı · CLAUDE.md damga satırı (`20261211100000`) · `graphify update .` · Y5-3b
kartına commit kimliği `8983ea16` · aşama planına dokuz düzeltme ve K-Y5-13 · 5 satırlık özet · commit yalnız
kullanıcı onayıyla (push Y5 aşama kapanışında).

## Koşu kaydı (lider)

- **2026-12-07 — onay ve Evre A açılışı.** Kullanıcı kartı, K-Y5-13 (a)'yı ve dokuz plan düzeltmesini onayladı. Lider
  kimliği `claude-fable-5-2`, efor `high` (`get_session`). Açılış tabanı: HEAD `8983ea16`, çalışma ağacında yalnız
  bu kart; katalog 73 / 106 / 180, hesap 4, `user_locations` 2 satır; son damga `20261210100000`. Üç işçi oturumu
  açıldı, hepsi `claude-opus-5-5` (`get_session` ile doğrulandı): P1 `y54-p1-db` efor `high` · P3 `y54-p3-ui` efor
  `medium` · P4 `y54-p4-ef-belge` efor `medium`. P2 (Evre B) P1 kabulünden sonra, ayrı kullanıcı mesajıyla açılır.
- **2026-12-07 — kart düzeltmesi (P3 sorusu, kullanıcı onayı "Evet, ikisini sil").** F8'deki "`features/staff/api.ts`
  dosyasının öbür dışa aktarımları durur" cümlesi yanlıştı (lider hatası): dosyanın üç dışa aktarımı (`staffKeys`,
  `MemberRow`, `fetchMembers`) da kalkan kampüs formuna hizmet ediyor, klasörde başka dosya yok; `staffKeys.list`
  kullanan sayfalar ayrı modülü (`features/staff-members/api.ts`) ithal ediyor. İşçi durup sordu, lider ölçtü
  (`git show HEAD:… | grep "^export "` → 3 satır), kullanıcı onayladı: `apps/web/src/features/staff/api.ts` ve
  `apps/web/tests/features/staff-api.test.ts` SİLİNİR; P3 Kabul 3 399 → **398** dosya; Kabul 2 komutundan test dosyası
  çıkar. Devir (Y5-7): `features/attendance/api.ts`, `features/leave/api.ts`, `features/staff-members/api.ts`
  yorumlarında silinen dosyanın adı geçiyor — bu koşuda dokunulmaz.
- **2026-12-07 — sayım izni (2026-11-18 istisnası).** `apps/web/tests/satir-atif-bekcisi.test.ts` "en az 1058 .ts /
  .tsx dosyası taranıyor" iddiası silinen dosyalarla düşüyor (P4 bildirdi: 1056; P3'ün iki silmesiyle beklenen 1054).
  Dosya P3 Kabul 2 ve P4 Kabul 6 komutlarında adıyla geçiyor; yalnız sayım iddiası (başlık sayısı, eşik, tarihçe
  yorumu) ölçülen değere güncellenir. Tek yazar P3; P4 dokunmaz ve Kabul 6'yı bu kalem açık olarak raporlar.
  Aynı istisnayla iki izin daha (P1 Kabul 11 komutunda adı geçen dosyalar; P1 bildirdi): (i)
  `tests/legal-sql-paritesi.test.ts` — tohumdaki demo hesap sayımı "en az 4" → "en az 1" (üç eşik, üç ileti, başlık);
  yazar P1. (ii) `tests/abonelik-kalinti-bekcisi.test.ts` — `apps/web/src` dosya tabanı 565 → ölçülen (beklenen 563;
  `apps/web/tests` tabanı düşerse o da); yazar P3.
- **2026-12-07 — P3 tam vitest ara sonucu ve F11 kapsamındaki sayımlar.** P3 bildirdi: 7 dosyada 8 kırmızı, hepsi
  silinen dosya / girdi sayımı. F11 (kendi sildiği nesneyi sayan test iddiası) ve sayım istisnasıyla izin verilenler:
  `satir-atif-bekcisi` (dosya sayımı) · `abonelik-kalinti-bekcisi` (`apps/web/src` tabanı) · `sentry-import-bekcisi`
  (aynı taban) · `features/yardim-icerik` (iki iddia, aynı taban) · `features/ayar-rotalari-bekci` (`AYAR_DIZINI` 35 →
  34, `ayar-kampus-personel` girdisi kalktı) · `rol-kalinti-bekcisi` öz-test listesi (28 → 27, `fetchMembers(orgId)`
  dizgisi). Koşul: yalnız sayı + bir tarihçe cümlesi; değerler bütün silmelerden sonra ölçülür; lider kabulde her
  farkı okur.
- **2026-12-07 — P3 Kabul 6 ölçüt hatası (lider).** `fetchMembers` deseni ilgisiz `fetchMemberships` simgesini de
  yakalıyor (`features/legal/api.ts` yorumu, `hooks/use-organization.tsx`). İşçi o satırlara dokunmaz; kabulde desen
  kelime sınırıyla ölçülür (`fetchMembers\b` → 0 satır). Ölçüt düzeltmesi Evre A kabul özetinde kullanıcıya sunulur.
- **2026-12-07 — Evre A lider denetimi** (işçi raporları okundu; her ölçüt lider tarafından yeniden koşuldu).
  - **Sahiplik:** `git status --short` 90 satır — P1: migration (yeni), `seed.sql`, `147`, `legal-sql-paritesi.test.ts`
    (izinli sayım) · P3: 3 silme, 9 kaynak, 56 fikstür + `ayar-gruplari` + iki Kampüsler testi + beş sayım dosyası ·
    P4: 1 silme, sunucu programı, `teknik-mimari.md`, 6 e2e + 2 betik (izinli yorum) · lider: bu kart. Liste dışı
    dosya yok.
  - **P1 — KABUL (11 / 11).** K1: `db reset --version 20261210100000` + 147 → `Looks like you failed 12 tests of
    220` (dosya sona dek koştu); tam `db reset` + 147 → `Tests=220, Result: PASS`. K2: `db reset` çıkış 0, hata 0;
    tam `test db` → `Files=117, Tests=4301`, 147 `ok`, kırmızı tam 28 dosya (P2 listesiyle birebir). K3: 147 farkı
    127 ekleme / 13 silme; silinenler `plan(204)`, `insert into user_locations` deyimi ve yeniden yazılan yorumlar.
    K4: 72 / 103 / 13 / 178 / görünüm 2. K5: tablo 0, kolon 0, tetikleyici 0, iki işlev 0; `locations` kısıtı 6.
    K6: yorum dışı gövdede `user_locations` 0, `user_can_access_location` 0, `'teacher'` / `'accounting'` 0; politika
    0; görünüm tanımı 0. K7: iki çözücü `proacl` / sahip / `prosecdef` / oynaklık / `proconfig` tabanla aynı. K8: iki
    görünüm `{security_invoker=true}`, `relacl` aynı, kolonlar 12 / 13 aynı ad-sıra-tip. K9: `cascade` 0, `grant` /
    `revoke` 0, yorum dışı `not in (select` 0; geri alma bloğu var. K10: hesap 1, üyelik `owner/active`, profil 1; 8
    kolonda kurucu dışı kimlik 0; satır sayıları aynı; kimlik grep'i 0. K11: komuttaki 16 dosya tam vitest içinde
    yeşil. **Karttan sapma (kabul):** `staff_count` iddiası beklenen 1 yerine 2 — işçi Merkez'e bir etkin + bir pasif
    personel fikstürü ekledi; eski tanım kurucuyu 1 saydığı için beklenen 1 kırmızı görülemezdi, pasif kayıt `s.active`
    süzgecini de kilitliyor (karttaki "en az 12 kırmızı" böyle sağlandı). Tohum notu: kartta anılan "profil
    güncellemeleri ve hukuki onay satırları" tohumda ayrı deyim değil (tetikleyici üretiyor); hesapla birlikte çıktı.
  - **P4 — KABUL (7 / 7 + ek 3a–3d).** `deno check` çıkış 0 · `supabase/functions` içinde `user_locations` 0 ·
    `assertBulletinAccess(role)` yalnız `owner || admin`, üç çağrı yeri sadeleşti, rıza ve yükleme akışı değişmedi ·
    `apps/web/e2e` bir silme + altı yorum değişikliği · `kapali-hesap` araması (src / tests / e2e / scripts / packages)
    0 · sekiz dosyada yorum dışı değişen satır 0 · iki betik `node --check` 0 · `tablo-tara` §19 dışı 0 / 0 / 0 ·
    `teknik-mimari.md` 39 ekleme / 2 silme (iki silme, satır sonuna not eklenen yerinde düzeltme; anlatım silinmedi).
    Kapsam dışı bulgu (Y5-7): sunucu programındaki "Kapı 1: rol → sınıf-sahipliği" yorumu ve `daily_bulletins`
    erişim yorumundaki öğretmen / veli dalları bayat.
  - **P3 — GERİ GÖNDERİM 1.** Ölçülen: `tsc --noEmit` 0 · tam vitest **398 dosya / 7 349 test** yeşil · `npm run
    lint` 0 · `managerId|manager_id` 0 · Kabul 6 kelime sınırlı desen 0 (özgün desende 3 satır, üçü `fetchMemberships`)
    · `from('user_locations')` 0 · pano dosyaları farkı boş · eklenen mesaj anahtarı 0 · altı sayım dosyasının farkı
    yalnız sayı + tarihçe cümlesi (1058 → 1054 · 565 → 563 üç dosyada · 35 → 34 · 28 → 27). Test sayısı 7 356 → 7 349:
    `staff-api` 5 + personel ataması testi 1 + `e2e-import-zinciri-bekcisi` spec başına test 1 (38 → 37; işçi bunu
    açıklayamamıştı, lider buldu). **Bulgu:** `tests/routes/settings-locations-kart.test.tsx` içinde üç birleşik
    satır (iki deyim tek satırda) — işçi raporu "hepsi düzeltildi" diyordu; aynı oturuma geri gönderildi.
  - **P3 — KABUL (geri gönderim 1 sonrası).** Lider ölçümü: `git diff --numstat` o dosyada `1 15` (tek eklenen satır
    `fetchLocations` ithali) · depo genelinde birleşik satır taraması 0 · iki Kampüsler testi + `satir-atif-bekcisi`
    127 / 127 · `tsc --noEmit` 0 · `npm run lint` 0. Kapsam dışı bulgu (Y5-7): üç dosyanın yorumunda silinen
    `features/staff/api.ts` adı geçiyor.
  - **Evre A sonu durumu:** P1, P3, P4 kabul. Veritabanı yeni şemada, taze `db reset` sonrası (72 / 103 / 13 / 178).
    pgTAP takımı beklenen ara durumda: 147 yeşil, 28 dosya kırmızı (P2'nin işi). Commit yok. Evre B (P2) kullanıcının
    ayrı mesajıyla açılır. Lider kabulünün kalanı (build, bundle, headers, `ui:tara`, 16 sunucu programı `deno check`,
    tam e2e, tarayıcıda Kampüsler ve Genel Durum) koşu sonunda.
  - **Evre B tabanı (lider ölçümü, P1 sonrası):** `grep -cE "insert into (public\.)?organization_members"
    supabase/tests/database/*.sql` toplamı 141 (P2 Kabul 4 bu sayıya karşı ölçülür). Katalog 72 / 103 / 178.
  - **Kullanıcıya taşınan ölçüt düzeltmesi (onay bekliyor):** P3 Kabul 6'daki `fetchMembers` deseni ilgisiz
    `fetchMemberships` adını da yakalıyor; doğru desen `fetchMembers\b` (ölçülen 0).
- **Evre B açıldı (2026-12-07, kullanıcının ayrı mesajı "Evre B'yi aç").** P2 oturumu `y54-p2-pgtap`
  (`local_d43c5ee5-6f5a-4fac-8db2-c78bff8594a2`), `claude-opus-5-5`, efor `high`. Brief'e eklenen: taban 141, 28 dosyanın
  `plan()` değerleri ve Kabul 9 (değişen dosyalarda birleşik satır yok — Evre A P3 dersinden; ölçüt daraltmaz, ekler).
- **Evre B lider denetimi (2026-12-07).**
  - **Sahiplik:** `git status --short` Evre A'ya göre tam 28 yeni satır, hepsi P2 listesindeki pgTAP dosyaları; 147'nin
    farkı Evre A ile aynı (`127 / 13`), P2 dokunmadı. Liste dışı dosya yok, F11 kullanılmadı.
  - **P2 — KABUL, 9 / 9, geri gönderim yok.** Lider ölçümü: taze `db reset` → `test db` `Files=117, Tests=5313,
    Result: PASS`, 147 `ok`, `not ok` 0 (5 309 + 16 duman − 12 silinen iddia = 5 313) · `plan()` farkı yalnız dört
    dosyada: `45` 32 → 23, `46` 49 → 48, `50` 22 → 21, `68` 25 → 24 (hepsi F7 (e): düşen tablonun yapı / politika / hak
    iddiaları; her dosyada en az bir yokluk iddiası kaldı) · Kabul 3 taraması: kalan satırlar yokluk iddiası (`45`,
    `50`, `147`) ya da yorum (`50`, `62`, `101`, `125`, `147`) · üyelik fikstürü 141 → 141 · `skip` / `todo` 0 · `43`
    ve `44` farkı boş · `95` farkı yalnız iki liste (9 → 8, 5 → 4) · birleşik satır taraması 0; her dosya kendi içinde
    tek tür satır sonu (12 dosya LF, 16 dosya CRLF — karışık dosya yok).
  - **Lider diff okuması (28 dosyanın değişen bütün satırları):** `throws_ok` 49 silindi / 1 eklendi; karşılığında 51
    `results_eq`, 9 `is`, 8 `ok`, 6 yokluk iddiası. Olumluya çevrilen her yazma iddiasında çağrı çıplak `select`
    satırı (hata dosyayı keser), iddia etkilenen satırı ya da denetim kaydını ölçer; beklenen değerler 0'dan büyük.
    F7 (c) ikinci yol (başka okulun kampüsü / kurası → reddedilir): `47` (15)–(21), `56` (7), `98_b` (45)–(47) ve
    (139), `98_c` (6), `115` (41) — gerekçeler işçi tablosunda, yan etkisi sonraki iddiaları bozan yerler.
  - **Kabul edilen iki not:** (i) `12_dashboard` (16) öğretmen `staff_count` 1 → 0: F7 (f) "0 = 0 yasağı"na girmez —
    aynı fikstürde kurucu 2 görür, iddia F7 (d) kapsamında rol daralmasıdır. (ii) `98_g41_akis_b` (99) beklenen 6
    fikstürden değil ölçümden geldi (kuranın o ana dek ürettiği olay sayısı); kurucunun `count > 0` eşi duruyor.
  - **Kart hatası (lider):** F7 (f) `52_kampus_parametre` dosyasında `staff_count` iddiası olduğunu söylüyordu; yok
    (`grep -c staff_count` HEAD'de de 0). İşçi yeni iddia eklemedi, doğru davrandı; kampüs kırılımı 147 (q) ve `12`
    (5) ile ölçülüyor.
  - **Kapsam dışı bulgu (Y5-7):** `62`, `101`, `125` numaralı dosyalarda düşen tetikleyiciyi anlatan bayat yorumlar.
- **Koşu sonu lider kabulü (2026-12-07, e2e hariç — e2e sonucu aşağıdaki satırda).**
  - Taze `db reset` → `test db`: `Files=117, Tests=5313, Result: PASS` · katalog 72 / 103 / 13 / 178, iki görünüm
    `security_invoker=true`, çözücü öznitelikleri değişmedi, tohum 1 hesap (`owner/active`).
  - `apps/web`: `npx tsc --noEmit` 0 · tam `npx vitest run` 398 dosya / 7 349 test yeşil · `npm run lint` 0 ·
    `npm run build` 0 · `check:bundle` BAŞARILI (ilk yükleme 249,41 KB ≤ 296 KB) · `check:headers` BAŞARILI.
  - 16 sunucu programı `npx -y deno@2.9.6 check`: 0 hata.
  - `npm run ui:tara` (yönetici + anonim, 375 ve 1280, açık ve koyu; `vite preview` 4173): 104 ölçüm / tema, yatay
    taşma 0, kırpılan eylem 0, `h1≠1` 0. Başlık atlaması 4 (`/announcements?sekme=olustur`, `/calendar`, `/health`,
    `/documents`) — bu koşunun dokunmadığı ekranlar.
  - Gerçek tarayıcı (önizleme, demo kurucu): Genel Durum "Personel" = 3 (tohumdaki 3 etkin personel kaydı) ·
    Ayarlar › Kampüsler tek kampüste boş durum (iki tema) · "Kampüs ekle" formunda 8 alan, "Sorumlu" yok · deneme
    kampüsü kaydedildi (`POST …/locations` 201), liste iki satır, kolonlar Ad / Kod / İl-İlçe / Kapasite / Durum /
    İşlemler, personel bölümü yok; `locations` seçim metninde `manager_id` yok, bütün istekler 200. Deneme kaydı e2e
    öncesi `db reset` ile silindi.
  - **Bulgu (kart hatası, lider — F8 eksik saymış):** kaldırılan personel atamasını anan iki metin kaldı, ikisi de
    P3 listesinin dışında: `apps/web/src/features/settings/messages.ts` `kampusler.aciklama` ("… her şubeye atanan
    personel." — ayar kartında GÖRÜNÜR) ve `apps/web/src/features/help/icerik/konular-yonetici.ts`
    `yonetici-kampusler` konusunun `anahtarlar` listesindeki `'personel ataması'` (arama anahtarı, görünmez).
    Dosya listesi değişikliği olduğu için kullanıcı onayına taşındı.
  - **Tam e2e** (`db reset` → `docker restart supabase_edge_runtime_anaokulu` → `npm run test:e2e`): **57 passed
    (3,3 dk)**, 30 spec, hata 0; kapanışta 28 okul / 28 hesap silindi. Beklenen sayı tuttu (31 → 30 spec, 60 → 57
    test). `graphify update .` koşuldu.
- **Kullanıcı kararı (2026-12-07): "Şimdi düzeltilsin" — bayat metinler bu koşuda düzeltilir.** P3 dosya listesine iki
  dosya eklendi: `apps/web/src/features/settings/messages.ts` ve
  `apps/web/src/features/help/icerik/konular-yonetici.ts`. İş aynı P3 oturumuna gönderildi (üç satır):
  `gruplar.okul.aciklama` "… kampüsleri ve çalışanları." → "… kampüsleri ve eğitim yılı." (lider notu: bu satır
  kullanıcıya sayılan iki metnin dışındaydı; aynı onaylı dosyada, aynı nedenle bayat — grupta çalışan sayfası kalmadı;
  kullanıcıya özetle bildirilir) · `kampusler.aciklama` → "Şubelerin adı, adresi, iletişim bilgisi ve kapasitesi." ·
  yardım konusu `anahtarlar` listesinden `'personel ataması'` çıkar. Ek kabul: a–f (tarama 0, numstat `2 2` / `1 1`,
  `tsc` 0, hedefli vitest, lint 0, birleşik satır yok).
  - **P3 ek iş — KABUL, geri gönderim yok.** Lider ölçümü: bayat metin taraması 0 · `git diff --numstat` `2 2`
    (`messages.ts`) ve `1 1` (`konular-yonetici.ts`); fark tam istenen üç satır · satır sonu türü değişmedi ·
    `git status --short` 122 → 124 (yalnız bu iki dosya) · test iddiası değişmedi, sayım bekçisi düşmedi.
  - **Düzeltme sonrası yeniden doğrulama (lider):** `tsc` 0 · tam vitest 398 dosya / 7 349 test · `lint` 0 · `build` 0
    · `check:bundle` ve `check:headers` 0 · `db reset` sonrası `yardim-merkezi`, `komut-kutusu`, `temel-akis` e2e
    11 / 11 · `graphify update .`. pgTAP yeniden koşulmadı (veritabanı ve test dosyaları değişmedi; son ölçüm
    5 313 PASS). Tam e2e'nin 57 / 57 sonucu düzeltmeden öncedir; düzeltme yalnız iki metin satırı ve bir arama
    anahtarıdır.
- **Durum:** lider kabulü tamam; commit kullanıcı onayını bekliyor. Açık iki karar: P3 Kabul 6 desen düzeltmesi ve
  `.claude/launch.json` (önizleme tanımı, lider oluşturdu) commit'e girsin mi.
- **2026-12-07 — P4 Kabul 3 bulgusu (kullanıcı kararı bekliyor).** `kapali-hesap` sözcüğü altı e2e dosyasının
  YORUMUNDA (`gorusme-notlari`, `komut-kutusu`, `mazeret-kaydi`, `operasyon`, `yardim-merkezi`, `yeni-menusu`) ve iki
  tarama betiğinin yorumunda (`scripts/buton-tarama.mjs`, `scripts/ui-tarama.mjs`) kalıyor; kod atfı yok. Kabul 3 "0
  satır" diyordu (lider ölçmeden yazdı). Bu dosyalar hiçbir paketin listesinde değil; işçi dokunmadı.
  **Karar (kullanıcı, "Şimdi düzeltilsin"):** P4'ün dosya listesi bu sekiz dosyayla genişledi; yalnız `kapali-hesap`
  anan yorum satırları düzeltilir (atıf çıkar, "kapalı hesap ekranını vitest ölçer — `tests/routes/guards.test.tsx`;
  e2e dosyası Y5-4'te silindi" yazılır). Ek kabul: `git grep -n "kapali-hesap" -- apps/web/src apps/web/tests
  apps/web/e2e apps/web/scripts packages` → 0 satır · sekiz dosyanın farkında yorum dışı satır yok · iki betik için
  `node --check` çıkış 0 · `e2e-fikstur-deseni` ve `e2e-import-zinciri-bekcisi` yeşil. `git status --short --
  apps/web/e2e` beklenen: bir silme + altı değişiklik (Kabul 3'ün ilk cümlesi buna göre okunur).

## Onay

- [x] Kart (dört paket, F1 … F11, silme listesi) — kullanıcı onayı 2026-12-07
- [x] K-Y5-13 — Genel Durum "Personel" sayısı: **(a) personel kaydı sayar** — kullanıcı onayı 2026-12-07
- [x] Aşama planında düzeltme 1 … 9 (Y5-4b koşusunun eklenmesi dahil) — kullanıcı onayı 2026-12-07; aşama planı
  dosyasına koşu sonunda lider işledi
- [x] Koşu içi kararlar (2026-12-07): `features/staff/api.ts` ve testi silinsin ("Evet, ikisini sil") · sekiz bayat
  `kapali-hesap` yorumu bu koşuda düzeltilsin ("Şimdi düzeltilsin") · bayat arayüz metinleri bu koşuda düzeltilsin
  ("Şimdi düzeltilsin")
- [x] Commit — kullanıcı talimatı 2026-12-07 ("Çalışma ağacındaki değişiklikleri anlamlı bir mesajla commit edin");
  çalışma ağacının tamamı tek commit, `.claude/launch.json` (önizleme tanımı) dahil
- [x] P3 Kabul 6 desen düzeltmesi (`fetchMembers` → `fetchMembers\b`) — kullanıcı 2026-12-08: "Evet"; Kabul 6
  satırı düzeltildi (ölçüm düzeltilmiş desenle yapılmıştı: 0).

**Commit.** Kullanıcı onayıyla 2026-12-07 (tek yerel commit; push Y5 aşama kapanışında). Commit kimliği `6f626337`
(Y5-4b koşusunun commit'inde bu satıra yazıldı; Y5-3b kartına `8983ea16` bu commit'te yazılmıştı).
