# Y5-2 — Veli tarafı (paket kartı)

> **DURUM: ONAYLI 2026-12-07 — kullanıcı "Onaylıyorum": kart + aşama planındaki üç düzeltme.** Dosya listesi, kabul
> ölçütü ya da paket sayısı değişecekse onay yeniden alınır (F11 istisnası dışında).
>
> **Yürütme:** CLAUDE.md "Çalışma düzeni" — lider Fable 5.2 (efor `high`) kod yazmaz; her paket ayrı bir Opus 5.5 alt
> oturumudur (`start_session`, `user_asked`, `fresh`, `wake_when_done`; `use_worktree` yok — aynı klasör, `dev` dalı).
> Aşama planı: `docs/superpowers/plans/2026-12-06-y5-tek-yonetici-veritabani-plani.md` (Y5-2 satırı, Global Constraints,
> Review Focus 1, 2 ve 3, K-Y5-9, K-Y5-11, K-Y5-12).

**Hedef:** Veliye özgü her şey veritabanından kalkar: 17 veli politikası, 9 karma politikadaki veli dalı, veliye özgü 5
işlev, 5 işlevdeki veli dalı ve `guardians.user_id` kolonu. Uygulamada bu kolonu okuyan üç sorgu ve sunucu programındaki
veli kapsamı temizlenir. Yönetici için hiçbir davranış değişmez.

**Yaklaşım:** Dört paket, iki evre. **Evre A:** P1 (duman dosyasına veli bloğu — ÖNCE kırmızı; sonra migration ve tohum;
veritabanı sahibi) ‖ P3 (sunucu programı, uygulama, vitest) ‖ P4 (belge notları). **Evre B:** lider P1'i kabul ettikten
sonra P2 açılır (pgTAP uyarlaması; veritabanı sahipliği P1'den P2'ye geçer).

**Taban:** HEAD `d7521368` (`dev`). Yerel katalog (2026-12-07): public işlev **188** · tablo **73** · politika **140**
(+ storage 13) · pgTAP 118 dosya / 5 282 iddia · sunucu programı 16 · vitest 400 dosya / 7 371 · e2e 31 spec 60 / 60.
Son migration damgası `20261207100000`. Yeni npm paketi YOK.

## Kanıt (lider ölçtü, 2026-12-07; `docker exec supabase_db_anaokulu psql`, `git grep`, ölçüm deneyi)

| Olgu | Ölçüm |
|---|---|
| Adlı veli politikası (17) | `…_guardian_select` 16: `absence_notices`, `bulletin_child_notes`, `bulletin_photos`, `child_contacts`, `class_memberships`, `classes`, `consents`, `daily_bulletins`, `generated_documents`, `invoice_items`, `invoices`, `kvkk_requests`, `media_items`, `medication_logs`, `payments`, `service_routes` + `payment_receipts_parent_select`. Hepsi yalnız veli ifadesi taşıyor |
| Veli dalı taşıyan karma politika (9) | public 8: `announcements_select`, `attendance_select`, `child_guardians_select`, `children_select`, `daily_reports_select`, `events_select`, `guardians_select`, `profiles_select` · storage 1: `report_photos_select` |
| `org_members_select` | veliye izin veren dal YOK; tersine veliyi kısıtlıyor (`user_id = auth.uid() or rol <> 'parent'`). Dal sökülürse veli üyeliği bütün üyeleri görür — bu koşuda DOKUNULMAZ (F4) |
| Yardımcıları anan politika | `current_guardian_child_ids` 21 · `guardian_sees_class_on` 2 (`pg_depend`: 23 bağ) |
| Veli izi taşıyan işlev (9) | yalnız veliye özgü 4: `current_guardian_child_ids()`, `guardian_sees_class_on(uuid, date)`, `create_kvkk_request(uuid, uuid, text, text, text)`, `get_child_route_info(uuid, uuid)` · veli dalı taşıyan 5: `create_absence_notice`, `get_child_health_summary`, `log_data_export`, `get_pending_counts`, `search_komut_kutusu` |
| `create_kvkk_request` | kimlik kapısı `guardians.user_id = auth.uid()`; uygulamada çağıran 0 (yönetici kaydı `record_kvkk_request` ile; `kvkk_request.created` anahtarını o da yazıyor) |
| `get_child_route_info` | ilk kapısı `current_guardian_child_ids`; uygulamada çağıran 0 (üç dosyada yalnız yorum) |
| `current_org_yonetim_ids(uuid)` | tek çağıranı `profiles_select` politikasının veli dalı; uygulama ve sunucu programlarında 0 |
| `guardians.user_id` | 2 satırdan 1'i dolu (tohumdaki demo veli); yabancı anahtar `guardians_user_id_fkey`; dizin yok; kolon düzeyi `authenticated` SELECT izni var. Okuyan: 2 politika (`consents_guardian_select`, `kvkk_requests_guardian_select`) + `guardians_select` + 3 işlev (`current_guardian_child_ids`, `create_kvkk_request`, `log_data_export`) |
| Kolonu okuyan uygulama kodu (3 sorgu) | `features/children/api.ts` (çocuk detay gömmesi + `userId` alanı; okuyan ekran 0) · `features/summaries/api.ts` (`fetchVeliOzetiKayit`; `userId` okuyan 0) · `features/data-export/paketler.ts` (`veliler.guardians` sayfası `user_id` kolonu) |
| Tohum | `supabase/seed.sql` demo veli satırı `guardians (…, user_id, …)` ile ekleniyor — kolon düşünce `db reset` kırılır |
| Sunucu programı | `manage-child-documents`: `'parent'` üç rol listesinde (yükleme, finalize, görüntüleme); `absence-notice` kapsamında yükleme / finalize YALNIZ veliye açık. Düşen yardımcıları doğrudan çağıran sunucu programı 0 |
| Veli üyeliğinin söküm SONRASI gördükleri | 32 duman tablosundan 29'unda 0 satır · `organization_members` ve `profiles`te yalnız kendi satırı · `class_teachers`te bütün okul (`class_teachers_select` her üyeye açık — Y5-3) · `events`te yalnız `meb_key` dolu satırlar (resmî takvim) |
| Ölçüm deneyi (taslak söküm yerel yığına uygulandı, sonra `db reset` ile geri alındı) | bağımlılık sırası hatasız; katalog 73 / **123** / **183**; `147_y5_yonetici_duman.sql` YEŞİL (yönetici dalları sağlam); 42 pgTAP dosyası kırmızı: 40'ı fikstürdeki `guardians.user_id` yüzünden, 2'si iddia (`29_events`, `95_g40_grant_paritesi`). Kolon geçici geri eklenince 30 dosyada iddia düzeyinde kırılma; 12 dosyada yalnız fikstür satırı değişecek |
| Migration okuyan vitest dosyası | 14 (`migration-not-in-guard`, `shared/audit-actions`, `features/dashboard-api`, `features/data-export-api`, `features/data-export-paketler`, `legal-sql-paritesi`, `yas-grubu-sql-paritesi`, `shared/attendance-alerts`, `shared/receipts`, `features/hukuki-metin`, üç kalıntı bekçisi, `satir-atif-bekcisi`) |
| `rol-kalinti-bekcisi` izin listesi | 11 girdi; P2'nin değiştireceği `83_g30_dekont.sql` ve `128_g87_analytics_b.sql` ile P3'ün değiştireceği `data-export-paketler.test.ts` listede (izinli dosya eşleşmesini yitirirse bekçi kırmızı) |
| `teknik-mimari.md` | veli politikası / yardımcı / kolon anan 44 satır |

## Aşama planında düzeltme (bu kartla onaya gelir)

1. **İşlev hedefi 186 değil 183.** Plan `create_kvkk_request` ve `get_child_route_info` için "veli dalı sökülür" diyordu;
   ikisi de baştan sona veliye özgü ve çağıranı yok — yeniden yazılmaz, düşer. `current_org_yonetim_ids` tek çağıranını
   bu koşuda yitirdiği için o da düşer (plan Y5-4'te "gözden geçirilir" diyordu). Sonraki koşuların işlev hedefleri
   kartlarında yeniden ölçülür.
2. **Yeniden yazılan karma politika 10 değil 9.** `org_members_select` Y5-3'e kalır (F4).
3. **"Veli 32 tabloda 0 satır görür" iddiası 29 + 2 olur.** Üye kendi üyelik ve profil satırını her zaman görür;
   `class_teachers` her üyeye açık olduğu için veli iddiası Y5-3'te (politika daraltılırken, önce kırmızı) yazılır.

## Lider kararları (onayda bağlayıcı; itiraz edilebilir)

- **F1 — Duman dosyasına veli bloğu (ÖNCE kırmızı).** `147_y5_yonetici_duman.sql` dosyasına yalnız EKLEME yapılır;
  mevcut 81 iddia ve fikstür satırları değişmez. Fikstüre A okulunda etkin `parent` üyeliği taşıyan bir kullanıcı eklenir
  (veli kaydına BAĞLANMAZ — kolon düşüyor). Yeni iddialar: (e) veli 29 tabloda 0 satır görür, `organization_members` ve
  `profiles`te tam 1 (kendi) satır — 31; (f) `storage.objects`te `child-photos` ve `report-photos` kovalarında 0 nesne
  — 2; (g) veli `create_absence_notice`, `get_child_health_summary`, `log_data_export` çağırınca `yetkisiz` — 3.
  Beklenen `plan(117)`; sayı farklı çıkarsa P1 gerekçesiyle raporlar. `events` iddiası `meb_key` boş fikstür satırına
  dayanır (bugünkü fikstür öyle).
- **F2 — Düşen nesneler:** 17 adlı veli politikası · 5 işlev (`current_guardian_child_ids()`,
  `guardian_sees_class_on(uuid, date)`, `create_kvkk_request(uuid, uuid, text, text, text)`,
  `get_child_route_info(uuid, uuid)`, `current_org_yonetim_ids(uuid)`) · kolon `guardians.user_id` (yabancı anahtarıyla).
  Hiçbir `drop` satırında `cascade` YOK.
- **F3 — Yeniden yazılan karma politikalar (9; aynı migration'da `drop policy` + `create policy`).** Yeni ifadeler
  birebir aşağıdadır: mevcut katalog ifadesinden yalnız veli `or` dalı çıkarılmıştır; yönetici ve öğretmen dalları,
  kampüs süzgeci ve veliyi KISITLAYAN `<> 'parent'` koşulları harfi harfine durur (K-Y5-12).

  ```sql
  create policy announcements_select on public.announcements for select using (
    organization_id in (select public.current_org_ids())
    and coalesce(public.current_role(organization_id), '') <> 'parent'
    and (public.role_can(public.current_role(organization_id), 'org.admin') or published_at is not null)
    and location_id in (select public.current_location_ids(announcements.organization_id))
  );

  create policy attendance_select on public.attendance for select using (
    organization_id in (select public.current_org_ids())
    and (
      (public.role_can(public.current_role(organization_id), 'org.admin')
        and location_id in (select public.current_location_ids(attendance.organization_id)))
      or (class_id in (select public.current_teacher_class_ids())
        and location_id in (select public.current_location_ids(attendance.organization_id)))
    )
  );

  create policy child_guardians_select on public.child_guardians for select using (
    organization_id in (select public.current_org_ids())
    and (
      public.role_can(public.current_role(organization_id), 'org.admin')
      or child_id in (select public.current_teacher_child_ids())
    )
  );

  create policy children_select on public.children for select using (
    organization_id in (select public.current_org_ids())
    and (
      (public.role_can(public.current_role(organization_id), 'org.admin')
        and location_id in (select public.current_location_ids(children.organization_id)))
      or (id in (select public.current_teacher_child_ids())
        and location_id in (select public.current_location_ids(children.organization_id)))
    )
  );

  create policy daily_reports_select on public.daily_reports for select using (
    organization_id in (select public.current_org_ids())
    and (
      (public.role_can(public.current_role(organization_id), 'org.admin')
        and location_id in (select public.current_location_ids(daily_reports.organization_id)))
      or (child_id in (select public.current_teacher_child_ids())
        and location_id in (select public.current_location_ids(daily_reports.organization_id)))
    )
  );

  create policy events_select on public.events for select using (
    organization_id in (select public.current_org_ids())
    and (
      meb_key is not null
      or location_id in (select public.current_location_ids(events.organization_id))
    )
  );

  create policy guardians_select on public.guardians for select using (
    deleted_at is null
    and organization_id in (select public.current_org_ids())
    and (
      public.role_can(public.current_role(organization_id), 'org.admin')
      or id in (
        select cg.guardian_id from public.child_guardians cg
        where cg.child_id in (select public.current_teacher_child_ids())
      )
    )
  );

  create policy profiles_select on public.profiles for select using (
    id = auth.uid()
    or exists (
      select 1 from public.organization_members m
      where m.user_id = profiles.id
        and m.organization_id in (select public.current_org_ids())
        and coalesce(public.current_role(m.organization_id), '') <> 'parent'
    )
  );

  create policy report_photos_select on storage.objects for select using (
    bucket_id = 'report-photos'
    and (
      public.role_can(coalesce(public.current_role(((storage.foldername(name))[1])::uuid), ''), 'org.admin')
      or (((storage.foldername(name))[2])::uuid in (select public.current_teacher_child_ids())
        and public.yol_cocuk_org_uyumlu(name))
    )
  );
  ```

- **F4 — Bu koşuda DOKUNULMAZ:** `org_members_select` (veli kısıtı; Y5-3'te `org.admin` kapısına iner) ·
  `class_teachers_select` (Y5-3) · üç politikada kalan `'parent'` sabiti (`announcements_select`, `org_members_select`,
  `profiles_select`; Y5-3) · öğretmen ve muhasebe dalları, `current_teacher_*` çağrıları (Y5-3) · `role_can` gövdesi ·
  `organization_members_role_check` · `_shared/rol-mantik.ts` `ROLLER` dizisi (kısıtın aynası) · tohumdaki demo veli
  hesabı ve üyeliği, pgTAP fikstürlerindeki `parent` üyelikleri (Y5-4, K-Y5-11) · `absence_notices.document_path` kolonu,
  `create_absence_notice` imzası, mazeret belgesini görüntüleme / silme yolu ve arayüzdeki belge bağlantısı (artık yeni
  belge yüklenemez; ölü yol Y5-7 süpürmesine) · yalnız yorumda `get_child_route_info` anan üç kaynak dosya (Y5-7).
- **F5 — Yeniden yazılan işlevler (5; gövde KATALOGDAN, `create or replace`, imza / öznitelik / ACL aynı):**
  - `create_absence_notice`: rol kapısı `org.admin` değilse `yetkisiz` olur (`v_yonetici` değişkeni ve veli dalı
    kalkar); `p_document_path` doluysa `gecersiz_girdi` (yol öneki denetimi ulaşılamaz olduğu için çıkar); kampüs kapısı
    ve aynı işlemde onay (`resolve_absence_notice`) koşulsuz çalışır. Girdi denetimleri ve denetim kaydı BİREBİR.
  - `get_child_health_summary`: `current_guardian_child_ids` dalı, `v_is_guardian` ve velinin rızaya bağlı maskeli
    dönüş bloğu çıkar; yönetici ve öğretmen dalı, kampüs kapısı, `health.viewed` kaydı BİREBİR.
  - `log_data_export`: veli zinciri ve `v_guardian_id` çıkar; yönetici koşulu sağlanmıyorsa `yetkisiz`. Yönetici dalı
    (`yonetici_cocuk_paketi` kaydı) BİREBİR.
  - `get_pending_counts`: kampüs üyelik doğrulamasındaki `v_role <> 'parent' and` muafiyeti çıkar. Başka satır değişmez.
  - `search_komut_kutusu`: Kapı 2'de `or v_rol = 'parent'` ve veliyi anan yorumlar çıkar. Başka satır değişmez (işlev
    `security invoker`; veli üyeliği RLS'ten 0 satır alır).
  Bu beşinden sonra public işlevlerde `'parent'` sabiti kalmaz.
- **F6 — Migration:** tek dosya `supabase/migrations/20261208100000_y5_veli_tarafi.sql`; başında geri alma yorumu (düşen
  her nesnenin son tanımını taşıyan migration adı). Sıra: 17 `drop policy` → 9 karma politika (`drop` + `create`) → 5
  `create or replace function` → 5 `drop function` → `alter table public.guardians drop column user_id`. Yeni işlev yok
  (G40 üçlü revoke gerekmez). `not in (alt sorgu)` yazılmaz: katalogdan alınan gövdede böyle bir satır çıkarsa
  `not exists` biçimine çevrilir ve raporda gösterilir (Y5-1 dersi).
- **F7 — Tohum:** `supabase/seed.sql` içinde yalnız demo veli `guardians` satırından `user_id` kolonu ve değeri çıkar.
  Demo veli hesabı, üyeliği ve tohumun geri kalanı DEĞİŞMEZ (Y5-4).
- **F8 — Sunucu programı:** `manage-child-documents` içinde veli hiçbir eyleme giremez. `absence-notice` kapsamında
  yükleme ve finalize herkese `yetkisiz` döner (yöneticinin bugün aldığı yanıt) ve yalnız o iki eyleme özgü kod silinir;
  görüntüleme ve silme eylemleri personel / yönetici için DEĞİŞMEZ. Dosya başındaki yetki matrisi yorumu güncellenir.
- **F9 — Uygulama:** `guardians.user_id` üç sorgudan ve onların tiplerinden çıkar (`GuardianLink.userId`,
  `VeliRow.userId`, okul veri paketinin "Veliler" sayfasındaki `user_id` kolonu). Ekranda görünen hiçbir şey değişmez
  (alanı okuyan ekran yok); veri paketinin "Veliler" sayfasında bir kolon eksilir. `data-export/messages.ts` içindeki
  `user_id` başlığı başka sayfalarda kullanıldığı için durur.
- **F10 — Sahte yeşil yasağı (pgTAP):** (a) fikstürde `guardians` eklemesinden yalnız `user_id` kolonu ve değeri çıkar;
  (b) bir iddia yalnız düşen nesneyi ya da velinin artık göremediği satırı "görür" diye sınıyorsa silinir; (c) "veli
  göremez / çağıramaz" türü olumsuz iddialar ve `parent` üyeliği fikstürü DURUR (Y5-4'te fikstürle birlikte ele alınır);
  (d) yönetici, öğretmen, muhasebe ve okul izolasyonu iddiaları korunur — fikstür adımı düşen bir işleve dayanıyorsa aynı
  sonucu veren doğrudan `insert` / `update` yazılır. Her dosya için `plan()` farkı gerekçesiyle raporlanır;
  `insert into … organization_members` satır sayısı (bugün 140) öncesi / sonrası verilir.
- **F11 — Liste dışı test dosyası (önceden onaylı istisna, Y5-1 F8 kalıbı):** bir paket kendi sildiği nesneyi sınayan,
  listede olmayan bir test dosyasıyla (`apps/web/tests/**`, `apps/web/e2e/**`, `supabase/tests/**`) karşılaşırsa durmaz;
  yalnız o iddiaları uyarlar ya da siler ve raporda dosyayı, iddiaları, gerekçeyi yazar. Liste dışı kaynak, migration,
  sunucu programı ya da belge için kural değişmez: DUR ve sor.

## Silme listesi (birebir)

- `supabase/tests/database/106_g57_riza_aal2.sql` (2 iddia; ikisi de `consents_guardian_select` okuması).
- `supabase/tests/veli_portali.sql` — KOŞULLU: F10 uygulandıktan sonra dosyada yaşayan bir nesneyi sınayan iddia
  kalmıyorsa silinir; kalıyorsa dosya küçülmüş `plan()` ile durur. P2 kalan iddiaları raporda tek tek sayar.

Yeni dosya (1): `supabase/migrations/20261208100000_y5_veli_tarafi.sql`.

## Paketler arası arayüz (önceden sabit)

- **Veritabanı sahipliği:** Evre A'da `db reset` / `test db` YALNIZ P1; Evre B'de YALNIZ P2. P3 ve P4 veritabanı komutu
  koşmaz. e2e'yi hiçbir paket koşmaz — lider koşar. Evre A sonunda pgTAP takımının 147 dışındaki 42 dosyası KIRMIZIDIR
  (beklenen ara durum); P2 yeşile çevirir.
- **`guardians.user_id`:** P1 kolonu düşürür; P3 istemcide üç sorgudan çıkarır (F9). İki paket birbirini beklemez.
- **İmzalar:** yeniden yazılan 5 işlevin imzası ve dönüş şekli aynıdır; P3 istemci çağrılarına dokunmaz.
- **`tests/rol-kalinti-bekcisi.test.ts` P2'nindir.** P3 kendi değişikliği yüzünden bu bekçi kırmızıya dönerse dosyaya
  dokunmaz, raporlar; lider bayatlayan girdiyi P2'ye iletir.
- **Dosya sınırı:** `supabase/migrations/**`, `supabase/seed.sql` ve `147_y5_yonetici_duman.sql` P1'in; öbür
  `supabase/tests/**` dosyaları ve `rol-kalinti-bekcisi.test.ts` P2'nin; `supabase/functions/**`, `packages/**`,
  `apps/web/**` (o bekçi hariç) P3'ün; `teknik-mimari.md` P4'ün.

## Paketler

### P1 — Duman veli bloğu, migration, tohum · efor `high` · Evre A · veritabanı sahibi

**Yeni:** `supabase/migrations/20261208100000_y5_veli_tarafi.sql` (F2, F3, F5, F6).

**Değişir:** `supabase/tests/database/147_y5_yonetici_duman.sql` (F1; yalnız ekleme) · `supabase/seed.sql` (F7).

**Sıra (bağlayıcı):** veli bloğu yazılır → migration YOKKEN koşulur ve kırmızı görülür → migration ve tohum yazılır →
`db reset` → 147 yeşil.

**Kabul:**
1. Kırmızı kanıtı (migration yokken): `npx -y supabase@2.122.0 test db` çıktısında 147 numaralı dosyada en az `events`
   ve `profiles` veli iddiaları BAŞARISIZ (bugün veli üyeliği bütün etkinlikleri ve yönetici profilini görüyor). Ek
   kanıt: fikstüre GEÇİCİ `update guardians set user_id = <veli>` satırı eklenerek bir koşu daha — kırmızıya dönen
   iddiaların listesi raporda; geçici satır migration yazılmadan silinir.
2. `npx -y supabase@2.122.0 db reset` → hatasız (tohum dahil). `npx -y supabase@2.122.0 test db` çıktısında 147 numaralı
   dosya `plan(117)` (ya da gerekçeli sayı) ile `ok`; öbür dosyalardaki kırmızı beklenen ara durumdur, P1 onlara
   dokunmaz.
3. `git diff supabase/tests/database/147_y5_yonetici_duman.sql` → silinen satır yalnız `select plan(81);`.
4. Katalog sayımı: public tablo **73**, politika **123**, storage politika **13**, işlev **183** (komut + çıktı raporda).
5. Son-gövde taraması = 0: `pg_get_functiondef` içinde, yorum satırları (`^\s*--`) hariç,
   `current_guardian_child_ids|guardian_sees_class_on|create_kvkk_request|get_child_route_info|current_org_yonetim_ids`
   eşleşen public işlev sayısı; aynı kalıpla `pg_policies` (public + storage) eşleşmesi.
6. `'parent'` sabiti: public işlevlerde 0; politikalarda tam 3 (`announcements_select`, `org_members_select`,
   `profiles_select`). `information_schema.columns`ta `guardians.user_id` = 0 satır.
7. Yeniden yazılan 9 politikanın `pg_policies.qual` çıktısı raporda; her biri F3'teki ifadeyle anlamca aynı. 5 işlevin
   ACL'i ve sahibi öncekiyle aynı (`proacl`, `proowner` çıktısı).
8. Migration'ın ilk yorum bloğu geri alma adımlarını taşır; dosyada `cascade` 0; yorum dışı `not in (select` 0.
9. `apps/web` içinde `npx vitest run tests/migration-not-in-guard.test.ts tests/shared/audit-actions.test.ts tests/shared/audit-katalog-dokuman-paritesi.test.ts tests/features/dashboard-api.test.ts tests/legal-sql-paritesi.test.ts tests/yas-grubu-sql-paritesi.test.ts tests/shared/attendance-alerts.test.ts tests/shared/receipts.test.ts tests/abonelik-kalinti-bekcisi.test.ts tests/platform-kimlik-kalinti-bekcisi.test.ts`
   → hepsi geçer (migration okuyan bekçiler; kırmızı çıkan olursa P1 migration'ı düzeltir, test dosyasına dokunmaz).

### P2 — pgTAP uyarlaması · efor `high` · Evre B (lider P1'i kabul ettikten sonra) · veritabanı sahibi

**Silinir:** `supabase/tests/database/106_g57_riza_aal2.sql`; koşullu `supabase/tests/veli_portali.sql` (Silme listesi).

**Değişir (tam liste; ölçüm deneyinde kırmızıya dönen 42 dosyadan kalan 41):** `supabase/tests/veli_portali.sql` ·
`supabase/tests/database/` altında `02_domain_core`, `03_operations`, `04_fees`, `05_lottery`, `08_staff_classes`,
`09_children`, `10_attendance`, `11_daily_reports`, `28_media_items`, `29_events`, `31_child_health_profiles`,
`32_medication_logs`, `34_child_documents`, `35_absence_notices`, `36_child_contacts`, `37_staff_members`,
`39_service_routes`, `46_lokasyon_izolasyon`, `48_lokasyon_okuma`, `56_driver_rota`, `59_class_memberships`,
`60_bulletins_sema`, `61_bulletins_rpc`, `73_g26_haklar`, `74_g26_erisim_logu`, `80_g30_bildirim_sayaclari`,
`83_g30_dekont`, `95_g40_grant_paritesi`, `101_g45_uyum`, `104_g57_sql_borc_a`, `105_g57_veli_silme`,
`123_g79_yardimci_null`, `128_g87_analytics_b`, `129_g88_ice_aktarma_servis_aidat`, `131_g89_aidat_kalemler`,
`132_g89_uretilen_belgeler`, `142_g114_duyuru_hedef_rls`, `143_g114_saglik_cikti_kaydi`, `144_g114_profil_uyelik_rls`,
`145_y4_gorusme_notlari` (hepsi `.sql`) · `apps/web/tests/rol-kalinti-bekcisi.test.ts` (yalnız bayatlayan izinli-liste
girdisi ve sayısı). `147_y5_yonetici_duman.sql`, migration ve tohum DEĞİŞMEZ.

Ölçüm notu: bu dosyaların 12'sinde yalnız fikstür satırı değişir (`05`, `10`, `34`, `37`, `61`, `80`, `101`, `105`,
`128`, `129`, `143`, `145`); en yoğun olanlar `73_g26_haklar` (130 iddia; veli başvuru akışı), `74_g26_erisim_logu`,
`60_bulletins_sema`, `35_absence_notices`, `31_child_health_profiles`, `123_g79_yardimci_null`, `56_driver_rota`.

**Kabul:**
1. `npx -y supabase@2.122.0 test db` → `Result: PASS`; `Files=117` (`veli_portali.sql` silindiyse 116); 147 numaralı
   dosya değişmeden `ok`. P2 `db reset` koşmaz (gerekirse lidere sorar).
2. Rapor tablosu: değişen her dosya için `plan()` önce → sonra, silinen iddia sayısı ve her birinin gerekçesi (F10 b),
   doğrudan `insert` / `update`e çevrilen fikstür adımları; `veli_portali.sql` için kalan iddiaların listesi ve
   sil / tut kararı.
3. `grep -cE "insert into (public\.)?organization_members" supabase/tests/database/*.sql supabase/tests/veli_portali.sql`
   toplamı önce (140) → sonra, fark gerekçeli (F10 c: veli üyelikleri silinmez).
4. `grep -lE "guardians" supabase/tests | xargs grep -lE "user_id"` çıktısındaki her dosyada kalan `user_id` eşleşmesi
   `guardians` dışı bir tabloya aittir (raporda dosya başına tek satır gerekçe).
5. `apps/web` içinde `npx vitest run tests/rol-kalinti-bekcisi.test.ts tests/satir-atif-bekcisi.test.ts` → geçer.
6. `95_g40_grant_paritesi.sql` listelerinden yalnız düşen 5 işlev çıkmıştır (`git diff` ile gösterilir).

### P3 — Sunucu programı, uygulama, vitest · efor `medium` · Evre A

**Değişir (tam liste):**
- `supabase/functions/manage-child-documents/index.ts` (F8)
- `apps/web/src/features/children/api.ts` (gömmeden `user_id`, `GuardianLink.userId`, bayatlayan iki yorum)
- `apps/web/src/features/summaries/api.ts` (`fetchVeliOzetiKayit`: `user_id`, `VeliRow.userId`)
- `apps/web/src/features/data-export/paketler.ts` (`veliler.guardians`: seçim listesi ve `user_id` kolonu)
- `packages/shared/src/audit-actions.ts` (yalnız `create_kvkk_request` anan yorum → `record_kvkk_request`)
- vitest: `tests/features/children-api.test.ts`, `tests/features/resmi-yazi.test.tsx`,
  `tests/features/summaries-api.test.ts`, `tests/features/summaries-hesaplar.test.ts`,
  `tests/features/data-export-paketler.test.ts`, `tests/routes/children-detail.test.tsx`,
  `tests/routes/children-detail-kart.test.tsx`, `tests/routes/children-form.test.tsx`, `tests/routes/ozet-veli.test.tsx`
  (veli fikstürlerindeki `userId` / `user_id` ve ona bağlı iddialar)

**Kabul (`apps/web` içinde):**
1. `npx tsc --noEmit` → çıkış 0.
2. `npx vitest run tests/features/children-api.test.ts tests/features/resmi-yazi.test.tsx tests/features/summaries-api.test.ts tests/features/summaries-hesaplar.test.ts tests/features/data-export-paketler.test.ts tests/features/data-export-api.test.ts tests/routes/children-detail.test.tsx tests/routes/children-detail-kart.test.tsx tests/routes/children-form.test.tsx tests/routes/ozet-veli.test.tsx tests/functions/evrak-riza-kapisi.test.ts tests/functions/manage-child-riza-kapisi.test.ts tests/ef-cors-guard.test.ts`
   → hepsi geçer.
3. `npx vitest run` (tam) → 400 dosya geçer. Kırmızı yalnız `rol-kalinti-bekcisi` ise ve nedeni P3'ün değişikliğiyse
   P3 raporlar (dosya P2'nin); başka paketin yarım işinden gelen kırmızı da raporlanır, dokunulmaz.
4. `npm run lint` → hata 0.
5. Depo kökünde `npx -y deno@2.9.6 check supabase/functions/manage-child-documents/index.ts` → çıkış 0.
6. `git grep -nE "'parent'" -- supabase/functions/manage-child-documents` → 0 satır;
   `git grep -nE "guardians\([^)]*user_id|'id,user_id,full_name" -- apps/web/src` → 0 satır.
7. Raporda: `absence-notice` kapsamında yükleme ve finalize isteğinin döndürdüğü yanıt (kod yolu gösterilerek) ve
   görüntüleme / silme rol listelerinin son hâli.

### P4 — `teknik-mimari.md` notları · efor `medium` · Evre A

**Değişir:** `teknik-mimari.md` (yalnız bu dosya).

**İş:** `grep -nE "current_guardian_child_ids|guardian_sees_class_on|_guardian_select|payment_receipts_parent_select|create_kvkk_request|get_child_route_info|current_org_yonetim_ids|guardians\.user_id" teknik-mimari.md`
çıktısındaki her eşleşme için karar: (a) canlı anlatım → bölüm ya da paragraf başına, dosyadaki mevcut not kalıbıyla
(`> **Y5-2 (2026-12-07):** … kaldırıldı`) tarihli not; anlatım yeniden YAZILMAZ (tam yeniden yazım Y10, K-YW-49);
(b) zaten "kaldırıldı / tarihçe" notu altında → dokunma; (c) §19 Karar Kaydı satırı → dokunma. "Y5'e kalır" diyen veli
devir notları "Y5-2'de kalktı" olarak güncellenir; öğretmen politikaları, `org_members_select`, `class_teachers` ve
`user_locations` için devir notları DEĞİŞMEZ (sonraki koşular). §7.2c "Katalog:" listesi DEĞİŞMEZ (işlem kaydı anahtarı
düşmüyor).

**Kabul:**
1. Rapor tablosu: 44 eşleşmenin her biri için satırın başlığı, karar (a / b / c) ve yapılan değişiklik.
2. `node .claude/araclar/tablo-tara.js teknik-mimari.md` → §19 dışı üç sayaç 0 (§19'daki 1 eksik hücre HEAD'de de var).
3. `apps/web` içinde `npx vitest run tests/satir-atif-bekcisi.test.ts tests/shared/audit-katalog-dokuman-paritesi.test.ts`
   → geçer.
4. `git diff --stat teknik-mimari.md` yalnız ekleme / not düzeltmesi gösterir; silinen anlatım paragrafı yok.

## Koşu kaydı (lider)

- **Oturumlar (2026-12-07; hepsi `claude-opus-5-5`, `get_session` ile doğrulandı):** P1 `high`, P3 `medium`, P4
  `medium` aynı anda (Evre A); P2 `high` lider P1'i kabul ettikten sonra (Evre B). Geri gönderim yok.
- **P1 — KABUL:** migration okundu; söküm öncesi ve sonrası katalog dökümü karşılaştırıldı — 9 politikada ve 5 işlevde
  fark yalnız veli dalı (ve onu anlatan yorumlar); `get_child_health_summary` içinde tek yol kalan personel bloğunun
  `if v_is_staff then … end if;` sarmalı açıldı (satırlar aynı). Katalog **73 / 123 / 13 / 183**; son-gövde taraması
  (işlev + politika) 0; `'parent'` sabiti yorum dışı işlevlerde 0, politikalarda tam 3; `guardians.user_id` 0 satır;
  5 işlevin sahibi ve ACL'i aynı. `147` `plan(117)` ile `ok`; `git diff`te silinen tek satır `select plan(81);`.
  `cascade` 0, yorum dışı `not in (select` 0. Migration okuyan 10 bekçi testi 130 / 130. Not: (g) iddiaları söküm
  öncesinde de yeşildi (veliye bağlı olmayan `parent` üyeliği o gün de `yetkisiz` alıyordu); kırmızı-önce kanıtı (e)
  bloğundan ve geçici veli bağı koşusundan gelir (P1 raporu).
- **P3 — KABUL:** `manage-child-documents` farkı okundu — `absence-notice` yükleme ve finalize rol çözümünden önce
  `yetkisiz` döner (finalize'da imza doğrulamasından sonra; önceki sıra korunur), görüntüleme `ROL_KUMELERI.personel`,
  silme değişmedi. Üç sorgudan ve tiplerden `user_id` çıktı. `tsc --noEmit` 0 · `npm run lint` 0 · `deno check` 0 · iki
  `git grep` ölçütü 0. `tests/features/data-export-paketler.test.ts` değişmedi (gerekmedi; `rol-kalinti-bekcisi` izinli
  listesi 11 girdiyle aynı kaldı).
- **P4 — KABUL:** yalnız `teknik-mimari.md`; 57 ekleme, 10 satır içi not düzeltmesi, silinen anlatım yok; `tablo-tara`
  §19 dışı üç sayaç 0.
- **P2 — KABUL:** 41 dosya değişti, `106_g57_riza_aal2.sql` silindi; `veli_portali.sql` DURDU (`plan` 24 → 15; yaşayan
  nesneleri sınayan 15 iddia kaldı: `kvkk_requests` yapısı, dört "veli göremez", doğrudan `insert` reddi, yönetici /
  öbür okul görünürlüğü, `resolve_kvkk_request` kapıları, silinmiş veli). Silinen iddia 115 (5 318 → 5 203);
  `organization_members` eklemesi 141 → 141 (veli üyelikleri duruyor). Liste dışı dosya yok. Lider altı yargı kararını
  fark üzerinden inceledi ve onayladı: (1) `80` iddia 20 muafiyetin tersine (`gecersiz_girdi`) döndü — F5; (2) `35` girdi
  kapısı iddialarında çağıran owner, bekleyen talep doğrudan `insert`; (3) `03` / `08` olumsuz veli iddiaları `is_empty`;
  (4) `73`te düşen `create_kvkk_request` iddiaları silindi, dört talep doğrudan `insert`, sigorta sayımları I9 2 → 0 ve
  L5 3 → 1; (5) `74`te `health.viewed` sayımları birer azaldı, `log_data_export` çağıranı owner; (6) `60` ve `56`da
  düşen işlevi çağıran olumsuz iddialar silindi (var olmayan işlev çağrılamaz; yokluğu son-gövde taraması ve `95`
  listeleri kilitler). `95_g40` politika işlev listesi 10 → 7.
- **KOŞU KAPANDI — lider kabulü (2026-12-07):** `git status` ↔ paket listeleri uyumlu · `tsc --noEmit` 0 · tam vitest
  **400 / 400 dosya, 7 371 / 7 371 test** · `npm run lint` 0 · `npm run build` 0 · `check:bundle` 249,61 KB ≤ 296 ·
  `check:headers` başarılı · `db reset` 0 + `test db` `Result: PASS`, **`Files=117`, `Tests=5203`** · `deno check`
  16 / 16 · edge runtime yeniden başlatıldı · tam e2e **60 / 60** (31 spec, 3,3 dk) · `graphify update .` · CLAUDE.md
  damga satırı `20261208100000` · aşama planına üç düzeltme işlendi. Yeni sayılar: public işlev **183**, tablo **73**,
  politika **123** (+ storage 13), sunucu programı 16, pgTAP 117 / 5 203, vitest 400 / 7 371, e2e 60 / 60. Commit:
  `58851dff` — kullanıcı onayıyla 2026-12-07 (tek yerel commit; push Y5 aşama kapanışında).
- **Sonraki koşulara devir:** (1) `class_teachers_select` her üyeye açık; `org_members_select` ve üç politikadaki
  `'parent'` sabiti (Y5-3) · (2) `83` (59) ve `veli_portali.sql` (31) olumsuz iddiaları artık boş kümeden geçiyor; veli
  fikstürleriyle birlikte Y5-4'te ele alınır (K-Y5-11) · (3) `95` C1 başlık yorumu "dört public fonksiyonu" diyor, liste
  3 işlev (Y5-7) · (4) mazeret belgesi yükleme yolu ölü: istemcideki yükleme çağrısı, görüntüleme / silme yolu ve
  `absence_notices.document_path` (Y5-7) · (5) altı işlev gövdesinde yorum içinde "parent" geçiyor (`save_attendance`,
  `save_health_profile`, `log_medication`, `save_staff_member`, `create_staff_leave`, `save_daily_reports`; Y5-7
  süpürmesi) · (6) Remote Control dersi: yeni oturum yalnız kullanıcı mesajıyla başlayan turda açılır; Evre B için
  kullanıcıdan ayrı bir "Devam" mesajı gerekir — karta önceden yazılır.

## Lider kabulü (koşu sonunda)

`git diff --name-only` ↔ paket listeleri · söküm öncesi (`db reset --version 20261207100000`) ve sonrası katalog dökümü:
9 politika ve 5 işlev gövdesi farkı yalnız veli dalı · `tsc --noEmit` · tam vitest · `npm run lint` · `npm run build` +
`check:bundle` + `check:headers` · `db reset` + `test db` · `deno check` 16 program · edge runtime yeniden başlatılır ·
tam e2e (31 spec; `veliler`, `kvkk-kayit`, `mazeret-kaydi`, `saglik-kayit`, `disa-aktarim` dahil) · `graphify update .` ·
CLAUDE.md damga satırı (`20261208100000`) · aşama planına bu kartın üç düzeltmesi · 5 satırlık özet · commit yalnız
kullanıcı onayıyla.

## Onay

- [x] Kart (paketler, dosya listeleri, kabul ölçütleri, silme listesi) — kullanıcı, 2026-12-07
- [x] Aşama planı düzeltmesi (işlev hedefi 183 · `org_members_select` Y5-3'e · veli iddiası 29 + 2) — kullanıcı, 2026-12-07
