# Y5-3b — Hesap bağı kolonları (paket kartı)

> **DURUM: KAPANDI 2026-12-07 — lider kabulü geçti; kullanıcı onayıyla tek yerel commit, push Y5 aşama kapanışında.**
> Plan onayı: kullanıcı "Onaylıyorum" (kart + aşama planındaki altı düzeltme), 2026-12-07. Onay bu kartı ve
> "Aşama planında düzeltme" başlığındaki altı maddeyi birlikte kapsar. Onaydan sonra dosya listesi, kabul ölçütü ya da paket sayısı değişecekse onay yeniden alınır (F11
> istisnası dışında).
>
> **Yürütme:** CLAUDE.md "Çalışma düzeni" — lider Fable 5.2 (efor `high`) kod yazmaz; her paket ayrı bir Opus 5.5 alt
> oturumudur (`start_session`, `user_asked`, `fresh`, `wake_when_done`; `use_worktree` yok — aynı klasör, `dev` dalı).
> Aşama planı: `docs/superpowers/plans/2026-12-06-y5-tek-yonetici-veritabani-plani.md` (Y5-3b satırı, Global
> Constraints, Review Focus 1 ve 3, K-Y5-9, K-Y5-11).

**Hedef:** Bir personel kaydını ya da sınıf–öğretmen atamasını bir kullanıcı HESABINA bağlayan iki kolon kalkar:
`class_teachers.user_id` ve `staff_members.user_id`. Onları okuyan her şey aynı koşuda kalkar: iki "kendi kaydım"
politikası, sınıf–öğretmen ekleme politikasındaki hesap dalı, dört işlev gövdesindeki okumalar, tohumdaki iki satır,
pgTAP fikstürleri ve uygulamadaki dört okuyan (personel formunun gizli `userId` alanı, izin formunun "kendi kaydım"
kipi, profil sayfasındaki "Verilerim" kartı ile "Sistemdeki verilerim" bölümünün personel ve izin kısımları, okul veri
paketindeki iki "Kullanıcı No" sütunu). Sınıf öğretmeni Y4-7'den beri personel kaydıdır (`staff_member_id`); yönetici
için atama, personel, izin ve veri paketi akışlarında davranış değişmez.

**Yönetici ekranında görünür fark (üç yer):** (1) Hesabım → "Sistemdeki verilerim" bölümünde "Personel Kaydı" ve
"İzin Taleplerim" alt başlıkları görünmez (bugün kurucuda "Sistemde bir personel kaydınız yok." ve "Henüz izin
talebiniz yok." yazıyor); profil ve üyelik bilgisi kalır. (2) Hesabım → "Verilerim" kartı kalkar (yalnız hesabı bir
personel kaydına bağlı kullanıcıya görünüyordu; kurucuda hiç görünmüyordu). (3) Okul veri paketinde "Sınıf
Öğretmenleri" ve "Personel" sayfalarındaki "Kullanıcı No" sütunu kalkar.

**Yaklaşım:** Dört paket, iki evre. **Evre A:** P1 (duman dosyasına yapı ve davranış iddiaları — ÖNCE kırmızı; sonra
migration ve tohum; veritabanı sahibi) ‖ P3 (uygulama ve vitest) ‖ P4 (belge notları). **Evre B:** lider P1'i kabul
ettikten sonra P2 açılır (pgTAP uyarlaması; veritabanı sahipliği P1'den P2'ye geçer). Uzaktan bağlantıda yeni oturum
yalnız kullanıcı mesajıyla başlayan turda açılabildiği için Evre B'ye geçerken lider kullanıcıdan ayrı bir "Devam"
mesajı ister.

**Taban:** HEAD `f6ca1f3f` (`dev`). Yerel katalog (2026-12-07): public işlev **180** · tablo **73** · politika **108**
(+ storage 13) · pgTAP 117 dosya / 5 299 iddia · sunucu programı 16 · vitest 400 dosya / 7 369 · e2e 31 spec 60 / 60.
Son migration damgası `20261209100000`. Yeni npm paketi YOK.

## Kanıt (lider ölçtü, 2026-12-07; `docker exec supabase_db_anaokulu psql`, `git grep`, ölçüm deneyi)

| Olgu | Ölçüm |
|---|---|
| `class_teachers.user_id` | `uuid`, boş olabilir. Kolona bağlı nesneler (`pg_depend`): `class_teachers_user_id_fkey` (→ `auth.users`, `on delete cascade`), `class_teachers_class_id_user_id_key` (tekil), `class_teachers_user_id_idx`, `class_teachers_user_or_staff_check` (`user_id is not null or staff_member_id is not null`), `class_teachers_insert` politikası |
| `staff_members.user_id` | `uuid`, boş olabilir. Bağlı nesneler: `staff_members_user_id_fkey` (→ `profiles`, `on delete set null`), `staff_members_kendi_select`, `staff_leaves_kendi_select` politikaları |
| `class_teachers_insert` (bugün, `with check`) | `role_can(current_role(organization_id), 'class.manage') and exists (select 1 from classes c where c.id = class_teachers.class_id and c.organization_id = class_teachers.organization_id and (class_teachers.user_id is null or user_can_access_location(class_teachers.user_id, class_teachers.organization_id, c.location_id)))` — roller `{public}` |
| İki "kendi" politikası | `staff_members_kendi_select`: `user_id = auth.uid()` · `staff_leaves_kendi_select`: `staff_id in (select id from staff_members where user_id = auth.uid() and organization_id = staff_leaves.organization_id)` |
| Kolonu okuyan işlev (4) | `save_staff_member` (`userId` girdisi, üyelik + rol listesi denetimi, `insert` ve `update`; ayrıca alt sorgulu 1 `not in`) · `import_staff` (`save_staff_member` çağrısında `'userId', ''`) · `log_staff_export` (`select user_id into v_user`; "kendi" yolu) · `apply_academic_year_rollover` (`class_teachers` kopyasında `user_id`). `create_staff_leave` Y5-3'te temizlendi; `get_rollover_roster` kolonu okumuyor (`staff_member_id is not null` sayıyor) |
| Görünüm, tetikleyici | kolona bağlı görünüm ya da tetikleyici YOK |
| Sunucu programları | iki kolonu okuyan sunucu programı YOK (`git grep` 0; `manage-media` / `manage-bulletin-photos` Y5-3'te temizlendi) |
| `user_can_access_location` | bu koşudan sonra politikada çağıranı kalmaz; `save_daily_bulletin` gövdesi hâlâ çağırıyor — işlev DURUR (Y5-4) |
| Tohum (`supabase/seed.sql`) | `class_teachers` satırı önce `user_id` ile eklenip sonra `update … set staff_member_id` ile personele bağlanıyor · `staff_members` `insert` satırı `user_id` kolonu taşıyor (Demo Öğretmen hesabına bağlı) |
| Uygulamadaki okuyanlar | `features/staff-members/api.ts` (`STAFF_MEMBER_SELECT`, satır tipi, `save_staff_member` yükü) · `components/personel-form.tsx` (`userId: ''`) · `packages/shared/src/staff-members.ts` (`personelSchema.userId`) · `features/leave/components/izin-formu.tsx` (`ownUserId` → `row.userId` eşlemesi) + `routes/leave/index.tsx` · `features/data-export/use-personel-paketi.ts` (`useKendiPersonelKaydim`: `.eq('user_id', …)`) + `routes/settings/hesabim/profil.tsx` + `components/personel-verilerim-karti.tsx` (tek kullanıcısı profil sayfası ve showcase) · `features/privacy/api.ts` (`fetchSistemdekiVerilerim`: `staff_members` `.eq('user_id', …)` + `staff_leaves`) + `components/sistemdeki-verilerim.tsx` · `features/data-export/paketler.ts` (iki sayfa tanımında `user_id`; `K('user_id', …)` tam 2 yerde) |
| e2e | iki kolonu yazan ya da okuyan spec / yardımcı YOK. `veri-disa-aktarma.spec.ts` "Verilerim kartı görünmez" (`#ayar-verilerim` 0 adet) iddiası kart kalkınca da geçer |
| Ölçüm deneyi (taslak söküm yerel yığına uygulandı, sonra `db reset` ile geri alındı; 73 / 108 / 13 / 180 ve iki kolon doğrulandı) | sıra hatasız; kolon düşünce dört bağlı kısıt / dizin kendiliğinden düştü (`cascade` gerekmedi); `staff_member_id` boş `class_teachers` satırı 0 → `not null` hatasız · katalog 73 / **106** / 13 / **180** · **40 pgTAP dosyası kırmızı** (`Tests=3835`; 36'sı fikstürde `user_id` kolonuna yazdığı için ilk iddiadan önce kesildi): 147 + aşağıdaki 39 dosya |
| pgTAP fikstürleri | `insert into class_teachers (… user_id …)` 36 dosyada · `insert into staff_members (… user_id …)` 6 dosyada (`37`, `38`, `46`, `73`, `115`, `117`) · `86_g34_roller` `save_staff_member` çağrısında `userId` · `146` `class_teachers_user_or_staff_check` kısıtını adıyla sınıyor |
| Duman dosyası (`147`) | öğretmen fikstürünü sınıfa hesabıyla bağlayan tek satır: `update class_teachers set user_id = …` (Y5-3 kartı F1'in bilinçli istisnası). Öğretmen personel kaydına bağlı DEĞİL; (h) iddiaları bugün de 0 satır |
| `teknik-mimari.md` | kolonları, iki politikayı, kısıtı, "Verilerim" kartını ya da `log_staff_export`'u anan 17 satır (P4 arama kalıbıyla) |
| Öbür canlı belgeler | `README*`, `docs/*.md`, `docs/runbooks`, `legal`, `emails`, `.github`: eşleşme 0 (yalnız tarihli rapor / plan / spec) |

## Aşama planında düzeltme (bu kartla onaya gelir)

1. **Yeniden yazılan işlev 3 değil 4.** `import_staff` de `save_staff_member`'a `userId` anahtarı gönderiyor; anahtar
   okunmaz olunca çağrıdaki satır ve yorumu çıkar.
2. **İşlev sayısı 180 kalır** (düşen işlev yok). Politika 108 → **106** (plandaki sayı tutuyor). Tablo 73.
3. **`class_teachers.staff_member_id` `not null` olur.** Bugünkü `class_teachers_user_or_staff_check` kısıtı kolonla
   birlikte düşüyor; "atama bir kişiye bağlıdır" kuralını `not null` sürdürür (F3).
4. **pgTAP uyarlaması 42 değil 39 dosya** (+ P1'in duman dosyası). Liste ölçüm deneyinden.
5. **e2e dosyası değişmez.** Kabul spec'leri: `sinif-ogretmen-atama`, `yil-devri`, `veri-disa-aktarma`, `operasyon`
   (plandaki `disa-aktarim` adı yanlıştı).
6. **`user_can_access_location` bu koşuda DÜŞMEZ** (`save_daily_bulletin` çağırıyor); Y5-4 satırındaki yeri değişmez.
   Y5-3 kartının devir notundaki "147'nin (k) iddiası … 0'a döner" cümlesi yanlıştı: 147'de değişen tek şey yukarıdaki
   fikstür satırıdır.

## Lider kararları (onayda bağlayıcı; itiraz edilebilir)

- **F1 — Duman dosyası (ÖNCE kırmızı).** `147_y5_yonetici_duman.sql`: (i) öğretmeni sınıfa hesabıyla bağlayan
  `update class_teachers set user_id = …` deyimi silinir, onu anlatan iki yorum güncellenir; mevcut 194 iddia ve öbür
  fikstür satırları değişmez. (ii) Dosyanın sonuna 10 iddia eklenir (`plan(194)` → `plan(204)`):
  - (n) yapı — 6: `hasnt_column` iki kez (`class_teachers.user_id`, `staff_members.user_id`) ·
    `col_not_null('public', 'class_teachers', 'staff_member_id', …)` · `pg_policies` içinde
    `staff_members_kendi_select` / `staff_leaves_kendi_select` adlı satır yok (`is_empty`) · `class_teachers_insert`
    politikasının `with_check` metni `user_id` ve `user_can_access_location` içermez · `pg_constraint` içinde
    `class_teachers_user_or_staff_check` yok (`is_empty`).
  - (o) davranış — 4: A yöneticisi `save_staff_member`'a biçimi bozuk bir `userId` taşıyan profil gönderir → hata
    yok, kayıt oluşur (anahtar okunmuyor) · A yöneticisi B okulunun sınıfına `class_teachers` satırı ekleyemez
    (`42501`; `exists` dalı korunmuş) · A yöneticisi `log_staff_export` çağırır → hata yok ve işlem kaydında
    `yol = 'yonetici'` · öğretmen A'nın bir personeli için `log_staff_export` çağırınca `yetkisiz`.
  (o)'nun ikinci iddiası için B okuluna bir sınıf fikstürü eklenir (dosyada B'nin sınıfı yok); A okulunun fikstür
  sayıları değişmez. Migration yokken kırmızı beklenen: (n)'nin 6'sı ve (o)'nun ilki — en az 7. Öbür üçü önce de sonra da yeşildir
  (yeniden yazılan politika ve gövdenin yönetici dalını kilitler; Review Focus 1).
- **F2 — Politikalar.** `drop policy staff_members_kendi_select`, `drop policy staff_leaves_kendi_select`.
  `class_teachers_insert`: aynı migration'da `drop` + `create`; komut `insert`; `to` yan tümcesi yazılmaz (katalogda
  roller `{public}`); ifade aşağıdakiyle anlamca birebir:

  ```sql
  -- class_teachers_insert (with check)
  public.role_can(public.current_role(organization_id), 'class.manage')
    and exists (
      select 1 from public.classes c
      where c.id = class_teachers.class_id and c.organization_id = class_teachers.organization_id)
  ```

  `class_teachers_select`, `class_teachers_delete`, `staff_members_admin_select`, `staff_leaves_admin_select`
  DEĞİŞMEZ.
- **F3 — Kolonlar.** `alter table public.class_teachers drop column user_id;` (`cascade` YOK — bağlı dört nesne
  kendiliğinden düşer; deneyde doğrulandı) → `alter table public.class_teachers alter column staff_member_id set not
  null;` → `alter table public.staff_members drop column user_id;`. Yeni kısıt, dizin ya da kolon yazılmaz.
- **F4 — Yeniden yazılan işlevler (4; gövde KATALOGDAN, `create or replace`, imza / öznitelik / ACL aynı).** Her
  işlevde yalnız aşağıdaki satırlar değişir; rol kapısı, girdi denetimleri, kampüs kapısı ve işlem kayıtları BİREBİR
  kalır.
  - `save_staff_member`: `v_user_id_text` ve `v_user_id` bildirimleri, `userId` biçim + üyelik / rol listesi denetimi
    (`if v_user_id_text is not null then … end if;` bloğu ve üstündeki yorumlar), `insert` kolon listesindeki
    `user_id` / değer listesindeki `v_user_id`, `update` içindeki `user_id = v_user_id,` satırı çıkar. Profildeki
    `userId` anahtarı artık OKUNMAZ (gönderilirse yok sayılır; hata üretmez). Kampüs kapısındaki
    `v_location_id not in (select public.current_location_ids(p_org))` → `not exists (select 1 from
    public.current_location_ids(p_org) as cl(id) where cl.id = v_location_id)` (Y5-3 migration'ındaki kalıp;
    `migration-not-in-guard` alt sorgulu `not in` kabul etmez; `v_location_id is not null and` koşulu durur).
  - `import_staff`: `save_staff_member` çağrısındaki `'userId', '',` satırı ve onu anlatan yorum çıkar.
  - `log_staff_export`: `v_user` değişkeni ve "kendi" yolu çıkar. Sıra aynı kalır: girdi → üyelik ön kapısı
    (`current_role(v_org) is null` → `yetkisiz`) → personel satırı var mı (`bulunamadi`) → `current_role(v_org) in
    ('owner', 'admin')` değilse `yetkisiz`. İşlem kaydı aynı biçimde yazılır: `jsonb_build_object('yol', 'yonetici')`.
  - `apply_academic_year_rollover`: sınıf öğretmeni kopyasında kolon listesinden `user_id`, seçim listesinden
    `ct.user_id` çıkar; başka satır değişmez.
  Bu dörtten sonra yorum dışı `'teacher'` / `'accounting'` sabiti taşıyan public işlev tam 3 kalır
  (`assign_default_location`, `current_location_ids`, `g41_actor_location_ids` — Y5-4).
- **F5 — Migration:** tek dosya `supabase/migrations/20261210100000_y5_hesap_bagi_kolonlari.sql`; başında geri alma
  yorumu (düşen kolon, kısıt, dizin ve politikaların tanımı ile değişen dört gövdenin son tanımını taşıyan migration
  adları). Sıra: 2 `drop policy` → `class_teachers_insert` (`drop` + `create`) → 4 `create or replace function` → F3.
  Yeni işlev yok (G40 üçlü revoke gerekmez); `grant` / `revoke` yazılmaz. Geri alma yorumu "kolon geri eklenir ama
  içeriği geri gelmez" notunu taşır (yerelde veri göçü yok, K-YW-2).
- **F6 — Tohum (`supabase/seed.sql`).** `class_teachers` satırı `staff_members` satırlarından SONRA ve doğrudan
  `staff_member_id` ile eklenir (bugünkü `insert … user_id` + ardından gelen `update … set staff_member_id` çifti
  tek `insert` olur); `staff_members` `insert` satırından `user_id` kolonu ve değerleri çıkar. Sonuç aynı: Papatya
  sınıfının öğretmeni Demo Öğretmen personel kaydıdır. Demo hesaplar ve üyelikler DEĞİŞMEZ (Y5-4, K-Y5-11).
- **F7 — pgTAP uyarlama kuralları (sahte yeşil yasağı).**
  (a) `insert into class_teachers (… user_id …)` fikstürü: satır öğretmen HESABINI sınıfa bağlıyordu; bu bağ şemada
  kalmadı. Dosyadaki hiçbir iddia `class_teachers` satırına bakmıyorsa (sayım, içerik, kopyalama, silme) fikstür
  deyimi silinir; bakıyorsa satır `staff_member_id` ile yeniden kurulur (gerekirse aynı okulda bir `staff_members`
  fikstürü eklenir). Hangi yolun seçildiği raporda dosya dosya yazılır.
  (b) `insert into staff_members (… user_id …)`: yalnız `user_id` kolonu ve değeri çıkar; satır durur.
  (c) Yalnız düşen nesneyi ya da "hesabı bağlı kişi kendi kaydını / iznini görür, kendi adına indirir" davranışını
  sınayan iddia: aynı numarada "göremez / `yetkisiz` / nesne yok" iddiasına çevrilir; çevrilecek bir karşılığı yoksa
  silinir ve gerekçesi raporlanır. `save_staff_member` `userId` denetimi iddiaları (biçim, üye değil, veli) "anahtar
  yok sayılır, kayıt oluşur" iddiasına döner ya da silinir.
  (d) Üyelik fikstürleri (`organization_members`, `user_locations`), öğretmen / muhasebe / veli hesapları ve olumsuz
  iddialar DURUR (temizlik Y5-4). Yönetici ve okul izolasyonu iddiaları zayıflatılmaz.
  (e) `skip` / `todo` eklenmez. Her dosya için `plan()` farkı gerekçesiyle raporlanır.
- **F8 — Uygulama.**
  - Personel: `packages/shared/src/staff-members.ts` içinde `personelSchema.userId` alanı; `features/staff-members/
    api.ts` içinde satır tipi alanları, `STAFF_MEMBER_SELECT` içindeki `user_id`, eşleme, RPC yükü ve boş girdi
    üreticilerindeki `userId`; `personel-form.tsx` içindeki sabit `userId: ''` ve yorumu çıkar. Form alanları ve
    ekran değişmez.
  - İzin formu: "kendi kaydım" kipi kalkar — `IzinFormu`'nun `ownUserId` ve `canManageOthers` prop'ları, `ownStaff`
    hesabı ve sabit metin dalı çıkar; form her zaman personel seçicili çalışır. `routes/leave/index.tsx` iki prop'u
    göndermez (sayfadaki öbür `canManage` kullanımları Y5-5'e kalır). `features/leave/messages.ts` içinde yalnız
    kullanılmaz kalan anahtarlar (`kendiKaydiEtiketi`, `personelYok.personel`) çıkar.
  - Profil: `useKendiPersonelKaydim` kancası (dosyada `usePersonelPaketi` DURUR — personel listesi kullanıyor),
    profil sayfasındaki "Verilerim" kartı ve "Bu sayfada" girdisi, `personel-verilerim-karti.tsx` bileşeni ve
    showcase'teki iki örneği kalkar. `fetchSistemdekiVerilerim` personel ve izin sorgularını yapmaz;
    `SistemdekiVerilerim` tipinden `personelKaydi` ve `izinler` çıkar; bölüm yalnız profil ve üyeliği gösterir.
    Kullanılmaz kalan mesaj anahtarları ve yardımcılar (`formatSistemdekiIzinTarihi` dahil) çıkar.
  - Veri paketi: `paketler.ts` içinde iki sayfa tanımının seçim metninden `user_id` ve iki `K('user_id', …)` satırı
    çıkar; `messages.ts` içindeki `user_id` başlık anahtarı başka kullanıcısı kalmadığı için çıkar.
  - Arayüzde görünen yeni metin YOK. Üç durum (yükleniyor / boş / hata) dokunulan ekranlarda aynen korunur. UI işi
    olduğu için pakette `frontend-design` becerisi devrededir.
- **F9 — Bu koşuda DOKUNULMAZ:** `user_can_access_location`, `user_locations`, kampüs çözücüleri ve tohumdaki demo
  hesaplar (Y5-4) · `get_rollover_roster` (davranışı aynı; `staff_member_id is not null` koşulu artık hep doğru —
  Y5-7 süpürmesi) · arayüzdeki `can()` / `usePermission` dalları ve sayfa içi yetkisiz dalları (Y5-5) ·
  `packages/shared/src/leave.ts`, `features/leave/api.ts`, `features/summaries/api.ts` içindeki bayat yorumlar (Y5-7)
  · e2e dosyaları · sunucu programları (`supabase/functions/**`).
- **F10 — Belgeler (P4):** Y5-3 P4 kalıbı — canlı anlatıma tarihli not, anlatım yeniden yazılmaz.
- **F11 — Liste dışı test dosyası (önceden onaylı istisna, Y5-1 F8 kalıbı):** bir paket kendi sildiği nesneyi sınayan
  ya da kaldırdığı tip alanını fikstüründe taşıyan, listede olmayan bir test dosyasıyla (`apps/web/tests/**`,
  `supabase/tests/**`) karşılaşırsa durmaz; yalnız o iddiaları / fikstür alanlarını uyarlar ya da siler ve raporda
  dosyayı, değişikliği, gerekçeyi yazar. Liste dışı kaynak, migration, sunucu programı, e2e ya da belge için kural
  değişmez: DUR ve sor.

## Silme listesi (birebir; onayla birlikte silinir)

- **Dosya (2):** `apps/web/src/features/data-export/components/personel-verilerim-karti.tsx` ·
  `apps/web/tests/features/data-export/personel-verilerim-karti.test.tsx`.
- **Veritabanı:** 2 kolon (F3) ve onlara bağlı 4 nesne (`class_teachers_user_id_fkey`,
  `class_teachers_class_id_user_id_key`, `class_teachers_user_id_idx`, `class_teachers_user_or_staff_check`) +
  `staff_members_user_id_fkey` · 2 politika (F2).
- **Kod blokları:** F4'teki gövde satırları · F8'deki kanca, kart kullanımı, iki bölüm, form kipi, mesaj anahtarları,
  şema alanı · F6'daki tohum satırları · F7 (a) ve (c) kapsamındaki pgTAP fikstür deyimleri ve iddiaları (rapor
  edilerek).
- Yeni dosya (1): `supabase/migrations/20261210100000_y5_hesap_bagi_kolonlari.sql`.

## Paketler arası arayüz (önceden sabit)

- **Veritabanı sahipliği:** Evre A'da `db reset` / `test db` YALNIZ P1; Evre B'de YALNIZ P2. P3 ve P4 veritabanı
  komutu koşmaz. e2e'yi ve `npm run build`'i hiçbir paket koşmaz — lider koşar. Evre A sonunda pgTAP takımının 147
  dışındaki 39 dosyası KIRMIZIDIR (beklenen ara durum); P2 yeşile çevirir.
- **`save_staff_member` yükü:** P1 gövdede `userId` anahtarını okumayı bırakır; P3 istemciden göndermeyi bırakır. İki
  paket birbirini beklemez (anahtar gönderilse de gönderilmese de sonuç aynı).
- **İmzalar:** yeniden yazılan dört işlevin imzası ve dönüş şekli aynıdır.
- **Dosya sınırı:** `supabase/migrations/**`, `supabase/seed.sql` ve `147_y5_yonetici_duman.sql` P1'in; öbür
  `supabase/tests/**` dosyaları ve `apps/web/tests/rol-kalinti-bekcisi.test.ts` P2'nin; `packages/**` ve
  `apps/web/**` (o bekçi hariç) P3'ün; `teknik-mimari.md` P4'ün. `supabase/functions/**` ve `apps/web/e2e/**` hiçbir
  paketin değildir.
- **Her brief'e yazılır (Y5-3 dersleri):** depo dosyası yalnız Edit aracıyla değişir — betikle toplu düzenleme,
  `git checkout` / `git restore` / `git stash` YOK · arka planda koşan test bitmeden tur kapatılmaz, rapor sonuçla
  yazılır · commit, dal, push yok · gizli değer hiçbir çıktıya yazılmaz.

## Paketler

### P1 — Duman iddiaları, migration, tohum · efor `high` · Evre A · veritabanı sahibi

**Yeni:** `supabase/migrations/20261210100000_y5_hesap_bagi_kolonlari.sql` (F2 … F5).

**Değişir:** `supabase/tests/database/147_y5_yonetici_duman.sql` (F1) · `supabase/seed.sql` (F6).

**Sıra (bağlayıcı):** dört işlevin bugünkü gövdesi `pg_get_functiondef` ile scratchpad'e dökülür → duman dosyası
(F1) yazılır → migration YOKKEN koşulur ve kırmızı görülür → migration ve tohum yazılır → `db reset` → 147 yeşil →
gövdeler yeniden dökülür ve öncekiyle karşılaştırılır.

**Kabul:**
1. Kırmızı kanıtı (migration yokken): `npx -y supabase@2.122.0 test db` çıktısında 147 numaralı dosya sonuna dek
   koşar (fikstürde kesilmez) ve en az şu iddialar BAŞARISIZ — (n) 6, (o) ilk iddia; toplam en az 7. Liste raporda.
2. `npx -y supabase@2.122.0 db reset` → hatasız (tohum dahil). `npx -y supabase@2.122.0 test db` çıktısında 147
   numaralı dosya `plan(204)` ile `ok`; öbür dosyalardaki kırmızı beklenen ara durumdur, P1 onlara dokunmaz.
3. `git diff supabase/tests/database/147_y5_yonetici_duman.sql` → silinen satırlar yalnız `select plan(194);`,
   `update class_teachers set user_id = …` deyimi ve güncellenen yorum satırları.
4. Katalog sayımı: public tablo **73**, politika **106**, storage politika **13**, işlev **180** (komut + çıktı
   raporda).
5. Yapı: `information_schema.columns` içinde `class_teachers` / `staff_members` için `user_id` **0** satır;
   `class_teachers.staff_member_id` `is_nullable = NO`; `class_teachers` kısıtları tam 5
   (`class_teachers_class_id_fkey`, `class_teachers_class_id_staff_member_id_key`,
   `class_teachers_organization_id_fkey`, `class_teachers_pkey`, `class_teachers_staff_member_fkey`), dizinleri tam 4
   (`…_class_id_staff_member_id_key`, `…_organization_id_idx`, `…_pkey`, `…_staff_member_id_idx`); `staff_members`
   kısıtları tam 6 (`…_default_shift_check`, `…_location_id_fkey`, `…_organization_id_fkey`,
   `…_organization_id_id_key`, `…_pkey`, `…_role_check`).
6. Son-gövde taraması: dört işlevin `pg_get_functiondef` çıktısında, yorum satırları hariç, `user_id|userId`
   eşleşmesi **0**; yorum dışı `'teacher'` ya da `'accounting'` sabiti taşıyan public işlev tam **3** (F4'teki üç
   ad); `pg_policies` (public + storage) içinde `user_can_access_location` anan politika **0**.
7. `class_teachers_insert` için `pg_policies` çıktısı raporda: komut `INSERT`, roller `{public}`, `with_check` F2
   ifadesiyle anlamca aynı.
8. Gövde karşılaştırması: dört işlev için önce / sonra dökümünün `diff` çıktısı raporda; her fark F4'teki bir
   maddeye (ya da `save_staff_member`'daki tek `not in` → `not exists` çevirisine) bağlanır, başka fark yoktur.
   Dört işlevin `proacl`, `proowner`, `prosecdef`, `provolatile` değerleri öncekiyle aynı.
9. Migration'ın ilk yorum bloğu geri alma adımlarını taşır; dosyada `cascade` 0; yorum dışı `not in (select` 0;
   `grant` / `revoke` 0.
10. Tohum: `db reset` sonrası `select count(*) from class_teachers where class_id =
    '90000000-9999-0000-0000-000000000101' and staff_member_id = '90000000-9999-0000-0000-000000000e01'` → **1**;
    `class_teachers` toplam satır sayısı sökümden önceki tohum sayısıyla aynı (önce / sonra raporda).
11. `apps/web` içinde `npx vitest run tests/migration-not-in-guard.test.ts tests/shared/audit-actions.test.ts tests/shared/audit-katalog-dokuman-paritesi.test.ts tests/features/dashboard-api.test.ts tests/legal-sql-paritesi.test.ts tests/yas-grubu-sql-paritesi.test.ts tests/shared/attendance-alerts.test.ts tests/shared/receipts.test.ts tests/abonelik-kalinti-bekcisi.test.ts tests/platform-kimlik-kalinti-bekcisi.test.ts`
    → hepsi geçer (migration okuyan bekçiler; kırmızı çıkan olursa P1 migration'ı düzeltir, test dosyasına dokunmaz).

### P2 — pgTAP uyarlaması · efor `high` · Evre B (lider P1'i kabul ettikten sonra) · veritabanı sahibi

**Değişir (tam liste; ölçüm deneyinde kırmızıya dönen 39 dosya):** `supabase/tests/database/` altında
`02_domain_core`, `03_operations`, `04_fees`, `05_lottery`, `08_staff_classes`, `09_children`, `10_attendance`,
`11_daily_reports`, `12_dashboard`, `28_media_items`, `31_child_health_profiles`, `32_medication_logs`,
`34_child_documents`, `35_absence_notices`, `36_child_contacts`, `37_staff_members`, `38_staff_leaves`,
`42_route_counts`, `46_lokasyon_izolasyon`, `47_lokasyon_damga`, `50_nakil_rpc`, `59_class_memberships`,
`60_bulletins_sema`, `61_bulletins_rpc`, `73_g26_haklar`, `74_g26_erisim_logu`, `80_g30_bildirim_sayaclari`,
`86_g34_roller`, `101_g45_uyum`, `108_g46_kayit_belgeleri`, `115_g67_yil_devri`, `117_g69_veri_disa_aktarma`,
`123_g79_yardimci_null`, `125_g86_komut_arama`, `130_g88_taslak_paylasim_devir_borc`, `132_g89_uretilen_belgeler`,
`142_g114_duyuru_hedef_rls`, `144_g114_profil_uyelik_rls`, `146_y4_sinif_ogretmen_personel` (hepsi `.sql`) ·
`apps/web/tests/rol-kalinti-bekcisi.test.ts` (yalnız bayatlayan izinli-liste girdisi ve sayısı; bekçi yeşilse
dokunulmaz). `147_y5_yonetici_duman.sql`, migration ve tohum DEĞİŞMEZ.

Ölçüm notu: deneyde yalnız `50_nakil_rpc` (22 iddiadan 4'ü), `73_g26_haklar`, `74_g26_erisim_logu`, `86_g34_roller`
ve `101_g45_uyum` fikstürü geçip ilerledi; öbür 34 dosya ilk `user_id` yazımında kesildi — fikstür düzelince ortaya
çıkacak iddia kırıkları bu dosyaların içindedir (en çok `37_staff_members`, `38_staff_leaves`, `73_g26_haklar`,
`117_g69_veri_disa_aktarma`, `146_y4_sinif_ogretmen_personel`, `115_g67_yil_devri`).

**Kabul:**
1. `npx -y supabase@2.122.0 test db` → `Result: PASS`; `Files=117`; 147 numaralı dosya değişmeden `ok`. P2
   `db reset` koşmaz (gerekirse lidere sorar).
2. Rapor tablosu: değişen her dosya için `plan()` önce → sonra; `class_teachers` fikstüründe seçilen yol (F7 a:
   silindi / `staff_member_id` ile yeniden kuruldu) ve gerekçesi; çevrilen ya da silinen her iddia ve gerekçesi
   (F7 c).
3. `git grep -nE "staff_members_kendi_select|staff_leaves_kendi_select|class_teachers_user_or_staff_check|userId" -- supabase/tests`
   çıktısında kalan her satır bir yokluk / "yok sayılır" iddiası ya da yorumdur; raporda satır satır gösterilir.
4. `grep -cE "insert into (public\.)?organization_members" supabase/tests/database/*.sql` toplamı önce (140) → sonra;
   beklenen: değişmez (F7 d).
5. `git diff -- supabase/tests | grep -cE "^\+.*\b(skip|todo)\("` → **0**.
6. `git diff --stat -- supabase/tests/database/95_g40_grant_paritesi.sql supabase/tests/database/43_role_can.sql` →
   boş (bu iki dosya değişmez).
7. `apps/web` içinde `npx vitest run tests/rol-kalinti-bekcisi.test.ts tests/satir-atif-bekcisi.test.ts` → geçer.

### P3 — Uygulama ve vitest · efor `medium` · Evre A · `frontend-design` becerisi devrede

**Silinir:** Silme listesindeki 2 dosya.

**Değişir (tam liste):**
- `packages/shared/src/staff-members.ts`
- `apps/web/src/features/staff-members/api.ts`
- `apps/web/src/features/staff-members/components/personel-form.tsx`
- `apps/web/src/features/leave/components/izin-formu.tsx`
- `apps/web/src/features/leave/messages.ts`
- `apps/web/src/routes/leave/index.tsx`
- `apps/web/src/features/data-export/use-personel-paketi.ts`
- `apps/web/src/features/data-export/paketler.ts`
- `apps/web/src/features/data-export/messages.ts`
- `apps/web/src/features/privacy/api.ts`
- `apps/web/src/features/privacy/messages.ts`
- `apps/web/src/features/privacy/components/sistemdeki-verilerim.tsx`
- `apps/web/src/routes/settings/hesabim/profil.tsx`
- `apps/web/src/routes/dev/showcase/veri-paketi-section.tsx`
- vitest (yalnız kırmızıya dönen iddialar ve fikstür alanları): `tests/shared/staff.test.ts`,
  `tests/features/staff-members/api.test.ts`, `tests/features/staff-disa-aktarim.test.ts`,
  `tests/features/personel-listesi-vurgu.test.tsx`, `tests/routes/staff.test.tsx`,
  `tests/routes/staff-vurgu-tekrar.test.tsx`, `tests/routes/leave.test.tsx`,
  `tests/routes/settings-profile.test.tsx`, `tests/features/data-export/use-personel-paketi.test.tsx`,
  `tests/features/data-export-api.test.ts`, `tests/features/data-export-paketler.test.ts`

**Kabul (`apps/web` içinde):**
1. `npx tsc --noEmit` → çıkış 0.
2. `npx vitest run tests/shared/staff.test.ts tests/features/staff-members tests/features/staff-disa-aktarim.test.ts tests/features/personel-listesi-vurgu.test.tsx tests/features/personel-listesi-bos-durum.test.tsx tests/routes/staff.test.tsx tests/routes/staff-vurgu-tekrar.test.tsx tests/routes/leave.test.tsx tests/routes/settings-profile.test.tsx tests/features/data-export tests/features/data-export-api.test.ts tests/features/data-export-paketler.test.ts tests/features/summaries-api.test.ts tests/design-guard.test.ts tests/satir-atif-bekcisi.test.ts`
   → hepsi geçer.
3. `npx vitest run` (tam) → **399** dosya geçer (400 − silinen 1). Test sayısı önce (7 369) → sonra, silinen ya da
   çevrilen her test gerekçesiyle raporda. Başka paketin yarım işinden gelen kırmızı raporlanır, dokunulmaz.
4. `npm run lint` → hata 0.
5. `git grep -nE "useKendiPersonelKaydim|PersonelVerilerimKarti|personel-verilerim-karti|ownUserId|canManageOthers|kendiKaydiEtiketi|personelKaydi|formatSistemdekiIzinTarihi" -- apps/web/src packages`
   → **0** satır.
6. `git grep -nE "user_id|userId" -- packages/shared/src/staff-members.ts apps/web/src/features/staff-members apps/web/src/features/data-export/paketler.ts apps/web/src/features/data-export/use-personel-paketi.ts`
   → **0** satır; `git grep -nE "from\('staff_members'\)|from\('staff_leaves'\)" -- apps/web/src/features/privacy`
   → **0** satır.
7. Raporda: dokunulan üç ekranda (Hesabım, İzinler formu, Personel formu) yönetici için kalan görünüm — hangi bölüm
   / alan duruyor, hangisi kalktı; arayüze yeni metin eklenmediğinin beyanı (`git diff` içinde eklenen mesaj
   anahtarı 0).

### P4 — `teknik-mimari.md` notları · efor `medium` · Evre A

**Değişir:** `teknik-mimari.md` (yalnız bu dosya).

**İş:** `grep -nE "class_teachers\.user_id|staff_members\.user_id|staff_members_kendi_select|staff_leaves_kendi_select|class_teachers_user_or_staff_check|class_teachers_insert|useKendiPersonelKaydim|log_staff_export|PersonelVerilerimKarti|\"Verilerim\" kartı|Y5-3b" teknik-mimari.md`
çıktısındaki her eşleşme (bugün 17) için karar: (a) canlı anlatım → bölüm ya da paragraf başına, dosyadaki mevcut not
kalıbıyla (`> **Y5-3b (2026-12-07):** … kaldırıldı`) tarihli not; anlatım yeniden YAZILMAZ (tam yeniden yazım Y10,
K-YW-49); (b) zaten "kaldırıldı / tarihçe" notu altında → dokunma; (c) §19 Karar Kaydı satırı → dokunma. "Y5-3b'ye
kalır" diyen devir notları "Y5-3b'de kalktı" olur; `user_locations` ve `user_can_access_location` için "Y5-4" devir
notları DEĞİŞMEZ. §7.2c "Katalog:" listesi DEĞİŞMEZ (işlem kaydı anahtarı düşmüyor; `data.exported` kaydındaki `yol`
alanı artık yalnız `yonetici` değerini alır — tek not).

**Kabul:**
1. Rapor tablosu: her eşleşme için satırın başlığı, karar (a / b / c) ve yapılan değişiklik.
2. `node .claude/araclar/tablo-tara.js teknik-mimari.md` → §19 dışı üç sayaç 0 (§19'daki 1 eksik hücre HEAD'de de var).
3. `apps/web` içinde `npx vitest run tests/satir-atif-bekcisi.test.ts tests/shared/audit-katalog-dokuman-paritesi.test.ts`
   → geçer.
4. `git diff --stat teknik-mimari.md` yalnız ekleme / not düzeltmesi gösterir; silinen anlatım paragrafı yok.

## Review Focus (bu koşuya özgü)

1. **Ekleme politikası yöneticiyi de keser** (`exists` dalı yanlış sadeleşirse atama ekranı boş döner) → 147 (b)
   "A yöneticisi `class_teachers` INSERT" iddiası + F1 (o) başka okul sınıfı reddi + `sinif-ogretmen-atama` e2e.
2. **Yıl devri öğretmen atamalarını kopyalamaz** (kolon listesi ile seçim listesi kayarsa) → `115_g67_yil_devri`
   kopya iddiası `staff_member_id` ile korunur (P2) + `yil-devri` e2e.
3. **Düşen kolonu yaşayan gövde anar** (plpgsql geç bağlanır) → P1 kabul 6 son-gövde taraması + tam e2e.
4. **Personel kaydetme istemciden bozulur** (`STAFF_MEMBER_SELECT` içinde kalan `user_id` PostgREST 400 verir) → P3
   kabul 6 + `operasyon` e2e (personel adına izin talebi) + `veri-disa-aktarma` e2e (personel paketi).
5. **Okul veri paketi sayfası boş döner** (seçim metninde kalan kolon) → `data-export-paketler` vitest +
   `veri-disa-aktarma` e2e.

## Koşu kaydı (lider)

**Evre A (2026-12-07) — P1, P3, P4 kabul edildi; geri gönderim yok.** Oturumlar: P1 `y5-3b-p1-db` (Opus 5.5, `high`),
P3 `y5-3b-p3-uygulama` (Opus 5.5, `medium`), P4 `y5-3b-p4-belge` (Opus 5.5, `medium`); model ve efor `get_session`
ile doğrulandı.

Lider ölçümleri (işçi raporundan bağımsız):

- **P1.** Kırmızı kanıt: `db reset --version 20261209100000` sonrası yalnız 147 koşuldu → 204 iddiadan 7'si kırmızı
  (195 … 201: (n)'nin altısı ve (o)'nun ilki). Tam `db reset` hatasız; `test db` → Files=117, 147 `ok` (`plan(204)`),
  kırmızı dosya tam 39 ve P2 listesiyle birebir aynı. Katalog: tablo 73 · politika 106 · storage 13 · işlev 180. Yapı:
  iki `user_id` kolonu 0; `class_teachers.staff_member_id` `NO`; `class_teachers` kısıt 5 / dizin 4; `staff_members`
  kısıt 6. `class_teachers_insert` rolleri `{public}`, ifade F2 ile aynı. Dört işlevin önce / sonra gövde farkı yalnız
  F4 maddeleri ve tek `not in` → `not exists` çevirisi; başlık satırları (haklar, SECURITY DEFINER, oynaklık,
  `search_path`) aynı. Yorum dışı `'teacher'` / `'accounting'` sabiti taşıyan işlev 3. Tohum sorgusu 1. Migration'da
  zincirleme silme, hak verme / alma deyimi yok. 147 farkında silinenler yalnız `select plan(194);`, `update` deyimi
  ve yorumlar.
- **P3.** `tsc --noEmit` çıkış 0 · tam `vitest run` 399 dosya / 7 356 test, kırmızı 0 (7 369 → −13: silinen kart
  testi 5, `useKendiPersonelKaydim` 3, `leave` 3, `settings-profile` 2) · `npm run lint` çıkış 0 · kabul 5 ve 6
  aramaları 0 satır. Eklenen mesaj anahtarı 0.
- **P4.** `teknik-mimari.md` 32 ekleme / 0 silme (7 not); `tablo-tara.js` §19 dışı 0 / 0 / 0; iki bekçi tam vitest
  koşusunda yeşil.
- **Sahiplik.** `git status` 37 yol; her biri tek paketin listesinde (lider belgeleri hariç).

Sayım eşiği izinleri (lider verdi; kullanıcıya adım özetinde bildirildi):

- CLAUDE.md sayım / liste istisnası (dosya kabul komutunda adıyla geçiyor): `satir-atif-bekcisi.test.ts` 1059 → 1058 ·
  `abonelik-kalinti-bekcisi.test.ts` `apps/web/src` tabanı 566 → 565.
- F11 (liste dışı test dosyası; iddia yalnız kartta onaylı dosya silmesi yüzünden kırmızı — lider yorumu):
  `sentry-import-bekcisi.test.ts` 566 → 565 · `features/yardim-icerik.test.ts` iki iddia 566 → 565.
- Dört dosyada yalnız eşik sayısı ve tek yorum satırı değişti; her eşik ölçülen değerdedir.

Karttan küçük sapmalar (kabul edildi): P1 (o) iddialarını iki geçici yardımcı işlevle `lives_ok` içine sardı (kayıt
ve işlem kaydı satırı işlev içinde denetlenir) · `log_staff_export` gövdesinde `v_yol` değişkeni tutuldu (fark en
küçük kalsın diye; sonuç `'yonetici'`) · P4 "Y5-3b'ye kalır" satırlarını değiştirmedi, kapanışı altına yeni satırla
yazdı (silme 0 ölçütü).

Devir adayları (Y5-7 kapanışı; kimse dokunmadı): `seed.sql` "Dalga 4 Görev 4" yorumundaki `user_id` ifadesi ·
`import_staff` ve `apply_academic_year_rollover` gövdelerinde dokunulmayan eski yorumlar · `leave.test.tsx` içindeki
ölü `useSession` sahtesi · `features/data-export/api.ts` dosya başı yorumundaki "hesabı olmayan personel" ifadesi.

**Evre B (2026-12-07) — P2 kabul edildi; geri gönderim yok.** Kullanıcının ayrı mesajıyla ("Evre B'yi aç") açıldı.
Oturum: P2 `y5-3b-p2-pgtap` (Opus 5.5, `high`); model ve efor `get_session` ile doğrulandı. Açılış öncesi lider
ölçümü: iki `user_id` kolonu 0, politika 106, son migration `20261210100000`, `organization_members` fikstür tabanı
140.

Lider ölçümleri (işçi raporundan bağımsız):

- **Sahiplik.** `git status` 37 → 76 yol; eklenen 39 yolun hepsi P2 listesindeki pgTAP dosyaları.
  `rol-kalinti-bekcisi.test.ts` değişmedi (bekçi yeşil). 147 farkı açılış öncesiyle aynı (110 ekleme / 10 silme);
  `95_g40_grant_paritesi` ve `43_role_can` farkı boş. F11 kullanılmadı.
- **Kabul 1.** `test db` → `Files=117, Tests=5309, Result: PASS`, çıkış 0; 147 `ok`. 5 309 = 5 299 + P1'in 10 iddiası;
  P2 hiçbir dosyada `plan()` sayısını değiştirmedi.
- **Kabul 3.** Arama çıktısında (147 dışı) 28 satır: hepsi yorum, `plan()` satırı yorumu ya da yokluk / "yok sayılır"
  iddiası (`146` A7 · `37` (34), (42) · `38` (18) · `86` (13), (14)).
- **Kabul 4 … 6.** `organization_members` fikstür toplamı 140 → 140 · eklenen `skip` / `todo` 0 · iki korunan dosyada
  fark yok. `user_id` yazan `class_teachers` / `staff_members` fikstürü: 0.
- **Kabul 7.** `tsc --noEmit` çıkış 0 · `rol-kalinti`, `satir-atif`, `abonelik-kalinti`, `platform-kimlik-kalinti`
  bekçileri 4 dosya / 170 test geçti.
- **F7 denetimi (fark okundu).** 30 dosyada yalnız fikstür silindi (silinen ya da değişen iddia satırı 0; kalan
  `class_teachers` anmaları yalnız yorum). İddiası çevrilen 9 dosya: `37` — (10) `hasnt_column`, (16) 1 → 0, (24)
  alan listesinden `user_id` çıktı, (34) ve (42) "anahtar yok sayılır, kayıt oluşur" · `38` — (18) `is_empty` · `46` —
  (58) 1 → 0 · `50` — (19) … (22) `staff_member_id` ile yeniden kuruldu; (20) başka okulun sınıfı `42501`; (21) L1
  personeli L2 sınıfına atanır · `73` — J1, J3 1 → 0 · `86` — (13), (14) "yok sayılır" · `115` — fikstür
  `staff_member_id` ile; 64, 64a, 64b aynen (Review Focus 2) · `117` — 60 `yetkisiz`, 61 işlem kaydı satırı 0 · `146`
  — A2 `hasnt_column`, A3 `col_not_null`, A7 kısıt yok, B4 `23514` → `23502`. Olumlu iddia silinerek yeşile
  çevrilen dosya yok.

Devir adayları (Y5-7 kapanışı; P2 raporundan + lider okuması): `38`'de üç iddia adında bayat "köprülü" sözcüğü ·
`37` başlık yorumunda bayat `guardian.user_id` ifadesi · `42`, `123`, `125`, `142`, `144` kurulum yorumlarında artık
var olmayan `class_teachers` fikstürünü anan satırlar.

**Koşu sonu lider kabulü (2026-12-07) — geçti.**

- `npx -y supabase@2.122.0 db reset` çıkış 0 → `test db`: `Files=117, Tests=5309, Result: PASS`.
- Katalog (`db reset` sonrası): public tablo 73 · politika 106 · storage politika 13 · işlev 180.
- `apps/web`: `npx tsc --noEmit` çıkış 0 · tam `npx vitest run` 399 dosya / 7 356 test, kırmızı 0 · `npm run build`
  çıkış 0 · `npm run check:bundle` başarılı (ilk yükleme 249,50 KB / bütçe 296 KB) · `npm run lint` çıkış 0.
- 16 sunucu programı için `npx -y deno@2.9.6 check` → hepsi çıkış 0.
- `docker restart supabase_edge_runtime_anaokulu` sonrası tam e2e: **60 / 60** (3,4 dk; `sinif-ogretmen-atama`,
  `yil-devri`, `veri-disa-aktarma`, `operasyon` dahil), kırmızı / kararsız 0.
- Sahiplik: `git status` 78 yol — P1 3, P2 39, P3 31, P4 1, lider belgeleri 4 (bu kart, aşama planı, Y5-3 kartı,
  `CLAUDE.md` damga satırı). Liste dışı kaynak, e2e ya da sunucu programı dosyası yok.
- `CLAUDE.md` damga satırı `20261210100000` · Y5-3 kartına `f6ca1f3f` yazıldı · `graphify update .` koşuldu.
- Yeni sayılar: işlev 180 / tablo 73 / politika 106 · pgTAP 117 / 5 309 · vitest 399 / 7 356 · e2e 60 / 60.

**Commit.** Kullanıcı onayıyla 2026-12-07 `8983ea16` (tek yerel commit; push Y5 aşama kapanışında). Commit kimliği
Y5-4 koşusunun commit'inde bu satıra yazıldı (Y5-3 kartına `f6ca1f3f` bu commit'te yazılmıştı).

## Lider kabulü (koşu sonunda)

`git diff --name-only` paket dosya listelerine karşı ölçülür · her paketin kabul ölçütü tek tek yeniden koşulur ·
`npx -y supabase@2.122.0 db reset` → `test db` (`Result: PASS`) · `apps/web` içinde `npx tsc --noEmit`, tam
`npx vitest run`, `npm run build`, `npm run check:bundle`, `npm run lint` · depo kökünde 16 sunucu programı için
`npx -y deno@2.9.6 check` · `docker restart supabase_edge_runtime_anaokulu` sonra tam e2e (özellikle
`sinif-ogretmen-atama`, `yil-devri`, `veri-disa-aktarma`, `operasyon`) · CLAUDE.md damga satırı (`20261210100000`) ·
`graphify update .` · Y5-3 kartına commit kimliği `f6ca1f3f` · 5 satırlık özet · commit yalnız kullanıcı onayıyla
(push Y5 aşama kapanışında).

## Onay

- [x] Kart (dört paket, F1 … F11, silme listesi) — 2026-12-07
- [x] Aşama planında düzeltme 1 … 6 — 2026-12-07; aşama planına işlendi
