# Y5-3 — Öğretmen ve muhasebe erişimi (paket kartı)

> **DURUM: KAPANDI 2026-12-07 — lider kabulü geçti; kullanıcı onayıyla ("Evet, commit at") tek yerel commit, push Y5
> aşama kapanışında.** Kart onayı 2026-12-07
> (kullanıcı: "Onaylıyorum"). Onay bu kartı ve "Aşama planında düzeltme" başlığındaki
> beş maddeyi birlikte kapsar. Onaydan sonra dosya listesi, kabul ölçütü ya da paket sayısı değişecekse onay yeniden
> alınır (F13 istisnası dışında).
>
> **Yürütme:** CLAUDE.md "Çalışma düzeni" — lider Fable 5.2 (efor `high`) kod yazmaz; her paket ayrı bir Opus 5.5 alt
> oturumudur (`start_session`, `user_asked`, `fresh`, `wake_when_done`; `use_worktree` yok — aynı klasör, `dev` dalı).
> Aşama planı: `docs/superpowers/plans/2026-12-06-y5-tek-yonetici-veritabani-plani.md` (Y5-3 satırı, Global Constraints,
> Review Focus 1 ve 2, K-Y5-7, K-Y5-9, K-Y5-11, K-Y5-12).

**Hedef:** Öğretmen ve muhasebe üyeliğinin veritabanında gördüğü ve yaptığı her şey kalkar: 15 öğretmen politikası, 15
karma politikadaki öğretmen dalı, her üyeye açık 5 okuma politikası, iki öğretmen yardımcısı, muhasebe çocuk listesi,
16 işlevdeki öğretmen / muhasebe dalı ve izin tablosundaki (`role_can`) öğretmen / muhasebe girdileri. Sunucu
programlarındaki öğretmen dalları ve izin tablosunun uygulama aynası aynı koşuda temizlenir. Yönetici için hiçbir
davranış değişmez.

**Bu koşuda YOK (ayrı koşu: Y5-3b):** `class_teachers.user_id` ve `staff_members.user_id` kolonları ile onları okuyan
her şey (düzeltme 1).

**Yaklaşım:** Dört paket, iki evre. **Evre A:** P1 (duman dosyasına öğretmen ve muhasebe bloğu — ÖNCE kırmızı; sonra
migration; veritabanı sahibi) ‖ P3 (sunucu programları, izin aynası, hatırlatmalar, vitest) ‖ P4 (belge notları).
**Evre B:** lider P1'i kabul ettikten sonra P2 açılır (pgTAP uyarlaması; veritabanı sahipliği P1'den P2'ye geçer).
Uzaktan bağlantıda yeni oturum yalnız kullanıcı mesajıyla başlayan turda açılabildiği için Evre B'ye geçerken lider
kullanıcıdan ayrı bir "Devam" mesajı ister (Y5-2 dersi).

**Taban:** HEAD `58851dff` (`dev`). Yerel katalog (2026-12-07): public işlev **183** · tablo **73** · politika **123**
(+ storage 13) · pgTAP 117 dosya / 5 203 iddia · sunucu programı 16 · vitest 400 dosya / 7 371 · e2e 31 spec 60 / 60.
Son migration damgası `20261208100000`. Yeni npm paketi YOK.

## Kanıt (lider ölçtü, 2026-12-07; `docker exec supabase_db_anaokulu psql`, `git grep`, ölçüm deneyi)

| Olgu | Ölçüm |
|---|---|
| Adlı öğretmen politikası (15) | `…_teacher_select`: `absence_notices`, `bulletin_child_notes`, `bulletin_photos`, `child_contacts`, `child_documents`, `child_health_profiles`, `class_memberships`, `communication_logs`, `daily_bulletins`, `generated_documents`, `media_items`, `medication_logs`, `service_routes`, `staff_leaves`, `staff_members`. Hepsi yalnız öğretmen ifadesi taşıyor |
| Öğretmen dalı taşıyan karma politika (15) | public 10: `attendance_insert` / `_select` / `_update`, `child_guardians_select`, `children_select`, `classes_select`, `daily_reports_insert` / `_select` / `_update`, `guardians_select` · storage 5: `child_photos_select`, `report_photos_delete` / `_insert` / `_select` / `_update` |
| Her üyeye açık okuma politikası (duman tablolarında 5) | `class_teachers_select` (okuldaki her üye) · `org_members_select` ve `profiles_select` (veli dışındaki her üye bütün üyeleri ve profillerini görür) · `announcements_select` (veli dışındaki her üye yayımlanmış duyuruları görür) · `events_select` (her üye kampüsünün etkinliklerini görür) |
| `role_can` çağırmayan öbür politikalar | `locations_select`, `organizations_select`, `organization_settings_uye_select`, `legal_texts_select`, `user_legal_acceptances_select_own`, `profiles_update_own`, `org_logos_select` (duman tablolarında değil; kapalı hesap ekranı okuyor — bu koşuda dokunulmaz) · `staff_members_kendi_select`, `staff_leaves_kendi_select` (`staff_members.user_id` okur — Y5-3b) |
| Öğretmen yardımcıları | `current_teacher_class_ids()`, `current_teacher_child_ids()` — ikisi de `class_teachers.user_id = auth.uid()` okur. Çağıran: 15 + 15 politika ve 15 işlev |
| `current_teacher_*` çağıran işlev (15) | sınıf yardımcısı: `delete_bulletin`, `publish_bulletin`, `save_daily_bulletin`, `get_missing_photo_consents` · çocuk yardımcısı: `get_child_health_summary`, `get_document_compliance`, `get_registration_form_data`, `set_child_document`, `log_medication`, `resolve_absence_notice`, `save_health_profile`, `get_org_health_consent_status`, `get_org_health_roster`, `log_pii_view`, `get_pending_counts` (`'teacher'` ve `'accounting'` dalları) |
| Yalnız rol sabiti taşıyan işlev | `create_staff_leave` (`'teacher'` dalı; `staff_members.user_id` okur) · `save_staff_member` (hesap bağlama rol listesi — Y5-3b) · kampüs çözücüleri `assign_default_location`, `current_location_ids`, `g41_actor_location_ids` (Y5-4) |
| `accounting_children_list(uuid)` | kapıları: okul üyeliği, `children.finance`, kampüs. Uygulamada tek çağıran `features/reminders/api.ts` (`fetchMuhasebeRosterHam`): yalnız çocuk gömmesi boş dönen satır için yedek; yöneticide gömme her zaman dolu |
| `role_can` gövdesi | `'teacher'` 8 anahtarda (`attendance.take`, `report.write`, `announcement.publish`, `health.manage`, `documents.manage`, `absence.resolve`, `org.staff`, `bulletin.write`) · `'accounting'` 4 anahtarda (`fees.manage`, `expense.manage`, `reminders.use`, `children.finance`). Çağıranı olmayan anahtar 2: `member.invite` (politika 0 / işlev 0; uygulamada okuyan 0) ve `attendance.history` (politika 0 / işlev 0; uygulamada `routes/attendance/history.tsx` ve `sekme-katalogu.ts` okuyor) |
| Rol dışı üyenin BUGÜN gördükleri (duman fikstürü; iki kampüse atanmış, öğretmen sınıfa hesabıyla bağlı) | öğretmen: 32 duman tablosunun 22'sinde satır + 3 üyelik + 3 profil + iki kovada nesne + `document_catalog` 9 satır · muhasebe: 7 tabloda satır (`class_teachers`, `communication_logs`, `events`, `invoice_items`, `invoices`, `payment_receipts`, `payments`) + 3 üyelik + 3 profil + `finance_items` 84 satır. Kampüse atanmamış, sınıfa bağlanmamış üye bugün de 29 tabloda 0 satır görüyor — fikstür atanmadan yazılan iddia sahte yeşildir (F1) |
| Ölçüm deneyi (taslak söküm yerel yığına uygulandı, sonra `db reset` ile geri alındı; 73 / 123 / 13 / 183 doğrulandı) | bağımlılık sırası hatasız; katalog 73 / **106** / 13 / **182** (taslakta iki "kendi" politikası da düşmüştü, yardımcılar boş küme döndürüyordu) · `147_y5_yonetici_duman.sql` yöneticinin 81 iddiası YEŞİL · rol dışı üye 30 tabloda 0 satır, kendi üyelik ve profil satırı 1 · 45 pgTAP dosyası kırmızı (`Tests=4912`; 7 dosya yarıda kesildi) |
| Sunucu programları | `_shared/roller.ts`: `personel` = owner / admin / teacher, `adminlerVeMuhasebe` = owner / admin / accounting · `manage-media` ve `manage-bulletin-photos`: `teacherOwnsClass` (`class_teachers.user_id` okur) + `role === 'teacher'` dalları · `manage-child-documents` ve `manage-finance-documents` yalnız kümeyi kullanıyor (kod değişmez) |
| Uygulama | `packages/shared/src/permissions.ts` (`role_can` aynası; `permissions-bekci` ve `roller-bekci` testleri eşitliği ölçer) · `features/reminders/api.ts` + `routes/reminders/manual.tsx` (`queryClient` yalnız muhasebe listesi önbelleği için taşınıyor) |
| Gerçek izin tablosunu öğretmen / muhasebe rolüyle sınayan vitest | `shared/permissions-bekci`, `shared/permissions`, `ui/sidebar` (`member.invite`), `components/hizli-eylemler-katalog`, `components/komut-kutusu-mantik`, `components/sekme-katalogu`, `features/ayar-gruplari`, `features/ayar-rotalari-bekci`, `features/bulletins-api`, `nav-items-ozet` |
| Yeniden yazılacak gövdelerde alt sorgulu `not in` | 8 gövdede 13 yer (`create_staff_leave` 1, `delete_bulletin` 2, `get_missing_photo_consents` 2, `get_org_health_roster` 1, `publish_bulletin` 2, `resolve_absence_notice` 2, `save_daily_bulletin` 2, `save_health_profile` 1) — `migration-not-in-guard` yeni migration'da kabul etmez |
| `rol-kalinti-bekcisi` izin listesi | 11 girdi; P2'nin değiştireceği `83_g30_dekont.sql` ve `86_g34_roller.sql` listede (izinli dosya eşleşmesini yitirirse bekçi kırmızı) |
| `teknik-mimari.md` | öğretmen politikası / yardımcı / muhasebe listesi / üyelik politikası anan 38 satır (P4 arama kalıbıyla) |
| Koşunun bölünmeden büyüklüğü | kolonlar da dahil edilince: 20 işlev gövdesi (~2 600 satır), 53 pgTAP dosyası, ~9 uygulama dosyası + ~20 vitest dosyası (personel `userId` zinciri, izin formu, profil kartı, veri paketi) — düzeltme 1 |

## Aşama planında düzeltme (bu kartla onaya gelir)

1. **Koşu ikiye bölünür (plan bunu öngörüyordu: "Y5-3 büyük koşudur; … koşu ikiye bölünür ve onay yeniden alınır").**
   Bu kart erişim sökümüdür. Yeni koşu **Y5-3b — Hesap bağı kolonları**: `class_teachers.user_id`,
   `staff_members.user_id`, iki "kendi" politikası, `class_teachers_insert` kampüs dalı, `save_staff_member` /
   `log_staff_export` / `apply_academic_year_rollover` gövdeleri, tohum, 42 pgTAP fikstürü ve uygulamadaki okuyanlar
   (personel formu ve listesi, izin formundaki "kendi kaydım" dalı, profil sayfasındaki "Verilerim" kartı, veri
   paketindeki iki `user_id` kolonu). Kartı ayrıca yazılır ve onaylanır. Koşu sayısı 7 → 8; Y5-4 … Y5-7 numaraları
   değişmez.
2. **İşlev hedefi 180.** Taban 183 (plan 186 → 183 diyordu; Y5-2'de 183'e inilmişti). Düşen 3: iki öğretmen yardımcısı
   ve `accounting_children_list`.
3. **Politika hedefi 108 (plandaki sayı tutuyor); yeniden yazılan politika 15 değil 20.** 15 karma politikaya ek
   olarak her üyeye açık 5 okuma politikası yönetici kapısına iner (F4). İki "kendi" politikası Y5-3b'de düşer
   (o koşunun hedefi 106).
4. **"Rol dışı üye 32 tabloda 0 satır görür" iddiası 30 + 2 olur.** Üye kendi üyelik ve profil satırını her zaman
   görür (kapalı hesap ekranı bunları okur).
5. **İzin anahtarları (K-Y5-7):** `member.invite` çıkar. `attendance.history` KALIR — veritabanında çağıranı yok ama
   arayüz okuyor; arayüz izin katmanıyla birlikte Y5-5'te kalkar.

## Lider kararları (onayda bağlayıcı; itiraz edilebilir)

- **F1 — Duman dosyasına öğretmen ve muhasebe bloğu (ÖNCE kırmızı).** `147_y5_yonetici_duman.sql` dosyasına yalnız
  EKLEME yapılır; mevcut 117 iddia ve fikstür satırları değişmez. Fikstür (dosyanın sonunda, veli bloğundan sonra,
  `postgres` olarak): A okulunda etkin `teacher` üyeliği taşıyan `d1470000-0000-0000-0000-000000000001` ve etkin
  `accounting` üyeliği taşıyan `e1470000-0000-0000-0000-000000000001`; ikisi de A'nın iki kampüsüne atanır
  (`user_locations`); öğretmen A'nın sınıfına hesabıyla bağlanır (`update class_teachers set user_id = …`). Gerekçe:
  atanmamış üye bugün de hiçbir şey görmüyor; iddia ancak bugünün en geniş erişimiyle yazılırsa kırmızı görülür.
  `user_locations` satırları Y5-4'te, `class_teachers.user_id` satırı Y5-3b'de dosyadan çıkar (o kartlara yazılır;
  dosya başındaki "düşecek kolon kullanılmaz" kuralının bu blok için bilinçli istisnası, yorumda belirtilir).
  Yeni iddialar (77; `plan(117)` → `plan(194)`):
  - (h) öğretmen 30 tabloda 0 satır (`organization_members` ve `profiles` dışındaki bütün `y5_tablo` satırları),
    `organization_members` ve `profiles`te tam 1 (kendi) satır — 32;
  - (i) muhasebe aynı 30 + 2 — 32;
  - (j) öğretmen ve muhasebe `child-photos` ve `report-photos` kovalarında A okulunun nesnesini görmez — 4;
  - (k) veli `class_teachers`te 0 satır görür — 1 (Y5-2 kartının bıraktığı iddia);
  - (l) öğretmen `get_org_health_consent_status(A)` çağırınca `yetkisiz`; öğretmen ve muhasebe için
    `get_pending_counts(A, null)` = `'{}'::jsonb`; öğretmen A'nın `document_catalog` satırlarından 0, muhasebe A'nın
    `finance_items` satırlarından 0 görür — 5;
  - (m) `hasnt_function` üç kez: `current_teacher_class_ids`, `current_teacher_child_ids`,
    `accounting_children_list` — 3.
- **F2 — Düşen 15 politika:** Kanıt tablosundaki 15 `…_teacher_select` (`drop policy`; `cascade` yok).
- **F3 — Yeniden yazılan 15 karma politika (K-Y5-12).** Aynı migration'da `drop policy` + `create policy`; komut
  türü aynı; `to` yan tümcesi yazılmaz (katalogda roller `{public}`); ifade aşağıdakiyle anlamca birebir:

  ```sql
  -- attendance_insert (with check)
  organization_id in (select public.current_org_ids())
    and public.role_can(public.current_role(organization_id), 'org.admin')
    and recorded_by = auth.uid()
    and location_id in (select public.current_location_ids(attendance.organization_id))
  -- attendance_select (using) · attendance_update (using)
  organization_id in (select public.current_org_ids())
    and public.role_can(public.current_role(organization_id), 'org.admin')
    and location_id in (select public.current_location_ids(attendance.organization_id))
  -- child_guardians_select (using)
  organization_id in (select public.current_org_ids())
    and public.role_can(public.current_role(organization_id), 'org.admin')
  -- children_select (using)
  organization_id in (select public.current_org_ids())
    and public.role_can(public.current_role(organization_id), 'org.admin')
    and location_id in (select public.current_location_ids(children.organization_id))
  -- classes_select (using)
  organization_id in (select public.current_org_ids())
    and public.role_can(public.current_role(organization_id), 'class.manage')
    and location_id in (select public.current_location_ids(classes.organization_id))
  -- daily_reports_insert (with check)
  organization_id in (select public.current_org_ids())
    and public.role_can(public.current_role(organization_id), 'org.admin')
    and created_by = auth.uid()
    and location_id in (select public.current_location_ids(daily_reports.organization_id))
  -- daily_reports_select (using) · daily_reports_update (using)
  organization_id in (select public.current_org_ids())
    and public.role_can(public.current_role(organization_id), 'org.admin')
    and location_id in (select public.current_location_ids(daily_reports.organization_id))
  -- guardians_select (using)
  deleted_at is null
    and organization_id in (select public.current_org_ids())
    and public.role_can(public.current_role(organization_id), 'org.admin')
  -- storage.objects: child_photos_select (using)
  bucket_id = 'child-photos'
    and public.role_can(coalesce(public.current_role(((storage.foldername(name))[1])::uuid), ''), 'child.create')
  -- storage.objects: report_photos_select / _update / _delete (using) · report_photos_insert (with check)
  bucket_id = 'report-photos'
    and public.role_can(coalesce(public.current_role(((storage.foldername(name))[1])::uuid), ''), 'org.admin')
  ```

  Öğretmen `or` dalı çıkınca boşa düşen parantez dışında yönetici dalı ve kampüs süzgeci harfi harfine korunur.
- **F4 — Yönetici kapısına inen 5 okuma politikası** (aynı yöntem; `drop` + `create`):

  ```sql
  -- class_teachers_select (using)
  organization_id in (select public.current_org_ids())
    and public.role_can(public.current_role(organization_id), 'class.manage')
  -- org_members_select (using)
  organization_id in (select public.current_org_ids())
    and (user_id = auth.uid() or public.role_can(public.current_role(organization_id), 'org.admin'))
  -- profiles_select (using)
  id = auth.uid() or exists (
    select 1 from public.organization_members m
    where m.user_id = profiles.id
      and m.organization_id in (select public.current_org_ids())
      and public.role_can(public.current_role(m.organization_id), 'org.admin'))
  -- announcements_select (using)
  organization_id in (select public.current_org_ids())
    and public.role_can(public.current_role(organization_id), 'org.admin')
    and location_id in (select public.current_location_ids(announcements.organization_id))
  -- events_select (using)
  organization_id in (select public.current_org_ids())
    and public.role_can(public.current_role(organization_id), 'org.admin')
    and (meb_key is not null or location_id in (select public.current_location_ids(events.organization_id)))
  ```

  Sonuç: rol dışı üye yalnız kendi üyelik ve profil satırını görür; politikalarda `'parent'` sabiti kalmaz.
  `class_teachers_insert` ve `class_teachers_delete` DEĞİŞMEZ (ekleme politikasının kampüs dalı kolonla birlikte
  Y5-3b'de).
- **F5 — Yeniden yazılan işlevler (16; gövde KATALOGDAN, `create or replace`, imza / öznitelik / ACL aynı).** Her
  işlevde yalnız aşağıdaki satırlar değişir; girdi denetimleri, kampüs kapıları, rıza kapıları ve işlem kayıtları
  BİREBİR kalır. Rol kapıları (`role_can(v_role, …)`) yerinde durur; öğretmen ve muhasebeyi F6 keser.
  - `delete_bulletin`, `publish_bulletin`, `save_daily_bulletin`, `get_missing_photo_consents`:
    `if v_role = 'teacher' then <sınıf denetimi> else <kampüs denetimi> end if;` → kampüs denetimi koşulsuz.
  - `log_medication`, `resolve_absence_notice`, `save_health_profile`, `set_child_document`: "teacher yalnız kendi
    sınıfı" bloğu (`if v_role = 'teacher' and … then raise exception 'yetkisiz'; end if;`) çıkar.
  - `get_child_health_summary`: `elsif v_role = 'teacher' and p_child in (…) then v_is_staff := true;` dalı çıkar.
  - `get_document_compliance`, `get_registration_form_data`: `and (v_role <> 'teacher' or c.id in (…))` satırı çıkar.
  - `get_org_health_consent_status`: satır süzgeci `v_role in ('owner', 'admin')` olur (`or c.id in (…)` çıkar).
  - `get_org_health_roster`, `log_pii_view` (`child_document` dalı): `(role_can(v_role, 'org.admin') or c.id in (…))`
    → `role_can(v_role, 'org.admin')`.
  - `get_pending_counts`: `elsif v_role = 'teacher' then … return …;` ve `elsif v_role = 'accounting' then … return
    …;` dalları çıkar; yönetici olmayan çağıran sondaki `return '{}'::jsonb` satırına düşer.
  - `create_staff_leave`: "teacher yalnız kendi köprülü kaydı" bloğu çıkar (bu işlevde `staff_members.user_id`
    okuması kalmaz).
  Öğretmeni anan gövde içi yorumlar değişen satırla birlikte çıkar; dokunulmayan satırlardaki bayat yorumlar Y5-7'ye
  kalır. Bu 16'dan sonra `current_teacher_` çağıran public işlev kalmaz; yorum dışı `'teacher'` / `'accounting'`
  sabiti yalnız dört işlevde kalır: `save_staff_member` (Y5-3b), `assign_default_location`, `current_location_ids`,
  `g41_actor_location_ids` (Y5-4).
- **F6 — `role_can` (K-Y5-7):** `create or replace`; `'teacher'` 8 satırdan, `'accounting'` 4 satırdan çıkar (hepsi
  `p_role in ('owner','admin')` olur); `member.invite` satırı silinir; `org.audit` (yalnız `owner`),
  `attendance.history` ve öbür satırlar değişmez; `else false` durur. Politikalardaki ve işlevlerdeki
  `role_can(…)` çağrılarına dokunulmaz.
- **F7 — Düşen işlevler (3):** `current_teacher_class_ids()`, `current_teacher_child_ids()`,
  `accounting_children_list(uuid)`.
- **F8 — Migration:** tek dosya `supabase/migrations/20261209100000_y5_ogretmen_muhasebe_erisimi.sql`; başında geri
  alma yorumu (düşen ya da değişen her nesnenin son tanımını taşıyan migration adı). Sıra: 15 `drop policy` → 20
  politika (`drop` + `create`) → 17 `create or replace function` (16 + `role_can`) → 3 `drop function`. Yeni işlev
  yok (G40 üçlü revoke gerekmez); kolon ve tablo değişmez; tohum DEĞİŞMEZ. `not in (alt sorgu)` yazılmaz:
  katalogdan alınan gövdede kalan her yer `not exists` biçimine çevrilir (boş değerde reddeden biçim) ve raporda
  önce / sonra gösterilir (Y5-1 ve Y5-2 kalıbı).
- **F9 — Bu koşuda DOKUNULMAZ:** iki hesap bağı kolonu ve Y5-3b listesi (düzeltme 1) · `class_teachers_insert` /
  `_delete` · `staff_members_kendi_select`, `staff_leaves_kendi_select` · kampüs çözücüleri ve `user_locations`
  (Y5-4) · `organization_members_role_check` ve `_shared/rol-mantik.ts` `ROLLER` dizisi (beş rol durur) · tohumdaki
  demo öğretmen / muhasebe / veli hesapları ve pgTAP fikstürlerindeki rol dışı üyelikler (Y5-4, K-Y5-11) · arayüzdeki
  `can()` dalları ve `attendance.history` (Y5-5) · `locations_select`, `organizations_select`,
  `organization_settings_uye_select`, `legal_texts_select` (kapalı hesap ekranı okur; hesaplar Y5-4'te kalkınca
  anlamsızlaşır).
- **F10 — Sunucu programları:** `_shared/roller.ts` içinde `personel` ve `adminlerVeMuhasebe` kümeleri
  `['owner', 'admin']` olur (üç küme de durur; adları ve çağıranları değişmez — birleştirme Y5-7 süpürmesine).
  `manage-media` ve `manage-bulletin-photos` içinde `teacherOwnsClass` işlevi ve `role === 'teacher'` dalları çıkar;
  kurucu ve yönetici yolu (kampüs ataması denetimi dahil) BİREBİR kalır. Dosya başındaki yetki matrisi yorumları
  güncellenir. `manage-child-documents` ve `manage-finance-documents` kodu değişmez.
- **F11 — İzin aynası ve hatırlatmalar:** `packages/shared/src/permissions.ts` F6 ile aynı içeriğe gelir (12
  anahtardan rol çıkar, `member.invite` silinir; değişen satırın yorumu güncellenir). `features/reminders/api.ts`
  içinde muhasebe listesi çağrısı, önbellek anahtarı ve satır tipi kalkar; çocuk gömmesi boş gelen satır bugünkü
  "bulunamadı" yer tutucusuna düşer (ekran metni değişmez); boşa düşen `queryClient` parametresi çağrı zinciri
  boyunca (`routes/reminders/manual.tsx` dahil) kaldırılır. Ekranda yönetici için görünen hiçbir şey değişmez.
- **F12 — Sahte yeşil yasağı (pgTAP):** (a) fikstürler DURUR: öğretmen / muhasebe üyelikleri, `class_teachers`
  satırları (`user_id` dahil), `user_locations` satırları — temizlik Y5-3b ve Y5-4'te; (b) bir iddia yalnız düşen
  nesneyi ya da öğretmenin / muhasebenin artık göremediği, yapamadığı şeyi "görür / yapar" diye sınıyorsa silinir;
  (c) "öğretmen / muhasebe göremez, çağıramaz" türü olumsuz iddialar durur; (d) yönetici ve okul izolasyonu
  iddiaları korunur — bir fikstür adımı öğretmen ya da muhasebe kimliğiyle veri yaratıyorsa aynı sonucu veren
  yönetici çağrısı ya da doğrudan `insert` / `update` yazılır; (e) `43_role_can.sql` yeni matrisi sınar: öğretmen ve
  muhasebe için eski "geçer" iddiaları "GEÇEMEZ" olur (silinmez), `member.invite` için "bilinmeyen anahtar reddedilir"
  iddiası eklenir. Her dosya için `plan()` farkı gerekçesiyle raporlanır; `insert into … organization_members` satır
  sayısı (bugün 141) öncesi / sonrası verilir (beklenen: değişmez).
- **F13 — Liste dışı test dosyası (önceden onaylı istisna, Y5-1 F8 kalıbı):** bir paket kendi sildiği nesneyi
  sınayan, listede olmayan bir test dosyasıyla (`apps/web/tests/**`, `apps/web/e2e/**`, `supabase/tests/**`)
  karşılaşırsa durmaz; yalnız o iddiaları uyarlar ya da siler ve raporda dosyayı, iddiaları, gerekçeyi yazar. Liste
  dışı kaynak, migration, sunucu programı ya da belge için kural değişmez: DUR ve sor.

## Silme listesi (birebir)

- `supabase/tests/database/44_muhasebe_rol.sql` — KOŞULLU: F12 uygulandıktan sonra dosyada yaşayan bir nesneyi
  sınayan iddia kalmıyorsa silinir; kalıyorsa küçülmüş `plan()` ile durur. P2 kalan iddiaları raporda tek tek sayar.
- Kaynak dosya silinmez. Yeni dosya (1): `supabase/migrations/20261209100000_y5_ogretmen_muhasebe_erisimi.sql`.

## Paketler arası arayüz (önceden sabit)

- **Veritabanı sahipliği:** Evre A'da `db reset` / `test db` YALNIZ P1; Evre B'de YALNIZ P2. P3 ve P4 veritabanı
  komutu koşmaz. e2e'yi hiçbir paket koşmaz — lider koşar. Evre A sonunda pgTAP takımının 147 dışındaki yaklaşık 46
  dosyası KIRMIZIDIR (beklenen ara durum); P2 yeşile çevirir.
- **İzin tablosu:** P1 `role_can` gövdesini, P3 `permissions.ts` ve `roller.ts` aynalarını F6 içeriğine getirir; iki
  paket birbirini beklemez (eşitliği `permissions-bekci`, `roller-bekci` ve `43_role_can.sql` ölçer; sonuncusu P2'nin).
- **İmzalar:** yeniden yazılan 17 işlevin imzası ve dönüş şekli aynıdır; düşen `accounting_children_list` çağrısını
  P3 istemciden kaldırır.
- **`tests/rol-kalinti-bekcisi.test.ts` P2'nindir.** P3 kendi değişikliği yüzünden bu bekçi kırmızıya dönerse dosyaya
  dokunmaz, raporlar; lider bayatlayan girdiyi P2'ye iletir.
- **Dosya sınırı:** `supabase/migrations/**` ve `147_y5_yonetici_duman.sql` P1'in; öbür `supabase/tests/**` dosyaları
  ve `rol-kalinti-bekcisi.test.ts` P2'nin; `supabase/functions/**`, `packages/**`, `apps/web/**` (o bekçi hariç)
  P3'ün; `teknik-mimari.md` P4'ün. `supabase/seed.sql` hiçbir paketin değildir.

## Paketler

### P1 — Duman bloğu ve migration · efor `high` · Evre A · veritabanı sahibi

**Yeni:** `supabase/migrations/20261209100000_y5_ogretmen_muhasebe_erisimi.sql` (F2 … F8).

**Değişir:** `supabase/tests/database/147_y5_yonetici_duman.sql` (F1; yalnız ekleme).

**Sıra (bağlayıcı):** 17 işlevin bugünkü gövdesi `pg_get_functiondef` ile scratchpad'e dökülür → duman bloğu yazılır →
migration YOKKEN koşulur ve kırmızı görülür → migration yazılır → `db reset` → 147 yeşil → gövdeler yeniden dökülür ve
öncekiyle karşılaştırılır.

**Kabul:**
1. Kırmızı kanıtı (migration yokken): `npx -y supabase@2.122.0 test db` çıktısında 147 numaralı dosyada en az şu
   iddialar BAŞARISIZ — (h) 24 (22 tablo + üyelik + profil), (i) 9 (7 tablo + üyelik + profil), (j) öğretmenin 2 kova
   iddiası, (k) 1, (l) 5, (m) 3; toplam en az 44. Başarısız iddiaların listesi raporda; sapma varsa nedeni yazılır.
2. `npx -y supabase@2.122.0 db reset` → hatasız (tohum dahil). `npx -y supabase@2.122.0 test db` çıktısında 147
   numaralı dosya `plan(194)` ile `ok`; öbür dosyalardaki kırmızı beklenen ara durumdur, P1 onlara dokunmaz.
3. `git diff supabase/tests/database/147_y5_yonetici_duman.sql` → silinen satır yalnız `select plan(117);` (ve
   güncellenen başlık yorumu satırları).
4. Katalog sayımı: public tablo **73**, politika **108**, storage politika **13**, işlev **180** (komut + çıktı
   raporda).
5. Son-gövde taraması: `pg_get_functiondef` içinde, yorum satırları (`^\s*--`) hariç,
   `current_teacher_|accounting_children_list` eşleşen public işlev **0**; aynı kalıpla `pg_policies` (public +
   storage) eşleşmesi **0**. Yorum dışı `'teacher'` ya da `'accounting'` sabiti taşıyan public işlev tam **4**
   (F5'teki dört ad); politikalarda `'teacher'`, `'accounting'`, `'parent'` sabiti **0**.
6. Yeniden yazılan 20 politikanın `pg_policies.qual` / `with_check` çıktısı raporda; her biri F3 / F4'teki ifadeyle
   anlamca aynı, komut türü ve rolleri (`{public}`) öncekiyle aynı.
7. Gövde karşılaştırması: 17 işlev için önce / sonra dökümünün `diff` çıktısı raporda; her fark F5 / F6'daki bir
   maddeye ya da `not in` → `not exists` çevirisine bağlanır, başka fark yoktur. 17 işlevin `proacl` ve `proowner`
   değerleri öncekiyle aynı.
8. Migration'ın ilk yorum bloğu geri alma adımlarını taşır; dosyada `cascade` 0; yorum dışı `not in (select` 0.
9. `apps/web` içinde `npx vitest run tests/migration-not-in-guard.test.ts tests/shared/audit-actions.test.ts tests/shared/audit-katalog-dokuman-paritesi.test.ts tests/features/dashboard-api.test.ts tests/legal-sql-paritesi.test.ts tests/yas-grubu-sql-paritesi.test.ts tests/shared/attendance-alerts.test.ts tests/shared/receipts.test.ts tests/abonelik-kalinti-bekcisi.test.ts tests/platform-kimlik-kalinti-bekcisi.test.ts`
   → hepsi geçer (migration okuyan bekçiler; kırmızı çıkan olursa P1 migration'ı düzeltir, test dosyasına dokunmaz).

### P2 — pgTAP uyarlaması · efor `high` · Evre B (lider P1'i kabul ettikten sonra) · veritabanı sahibi

**Silinir:** koşullu `supabase/tests/database/44_muhasebe_rol.sql` (Silme listesi).

**Değişir (tam liste; ölçüm deneyinde kırmızıya dönen 45 dosya + yardımcıları adıyla sayan 1 dosya):**
`supabase/tests/database/` altında `02_domain_core`, `03_operations`, `08_staff_classes`, `09_children`,
`10_attendance`, `11_daily_reports`, `12_dashboard`, `28_media_items`, `30_announcement_templates`,
`31_child_health_profiles`, `32_medication_logs`, `34_child_documents`, `35_absence_notices`, `36_child_contacts`,
`37_staff_members`, `38_staff_leaves`, `39_service_routes`, `41_communication_logs`, `42_route_counts`,
`43_role_can`, `44_muhasebe_rol`, `46_lokasyon_izolasyon`, `47_lokasyon_damga`, `48_lokasyon_okuma`,
`59_class_memberships`, `60_bulletins_sema`, `61_bulletins_rpc`, `69_g26_maskeleme_log`, `73_g26_haklar`,
`74_g26_erisim_logu`, `80_g30_bildirim_sayaclari`, `81_g30_gelir`, `83_g30_dekont`, `86_g34_roller`,
`95_g40_grant_paritesi`, `100_g45_evrak_katalog`, `101_g45_uyum`, `108_g46_kayit_belgeleri`,
`123_g79_yardimci_null`, `125_g86_komut_arama`, `132_g89_uretilen_belgeler`, `136_g99_finans_katalog`,
`137_g99_gelir_gider_kolonlar`, `142_g114_duyuru_hedef_rls`, `143_g114_saglik_cikti_kaydi`,
`144_g114_profil_uyelik_rls` (hepsi `.sql`) · `apps/web/tests/rol-kalinti-bekcisi.test.ts` (yalnız bayatlayan
izinli-liste girdisi ve sayısı). `147_y5_yonetici_duman.sql`, migration ve tohum DEĞİŞMEZ.

Ölçüm notu: deneyde en çok iddia kıran dosyalar `34_child_documents` (11), `61_bulletins_rpc` (11),
`123_g79_yardimci_null` (7), `12_dashboard` (6), `60_bulletins_sema` (6), `86_g34_roller` (6),
`30_announcement_templates` (5); yarıda kesilenler `42`, `44`, `48`, `74`, `108`, `143` (bir fikstür adımı öğretmen
ya da muhasebe kimliğiyle veri yaratıyor — F12 d).

**Kabul:**
1. `npx -y supabase@2.122.0 test db` → `Result: PASS`; `Files=117` (`44_muhasebe_rol.sql` silindiyse 116); 147
   numaralı dosya değişmeden `ok`. P2 `db reset` koşmaz (gerekirse lidere sorar).
2. Rapor tablosu: değişen her dosya için `plan()` önce → sonra, silinen iddia sayısı ve her birinin gerekçesi
   (F12 b), yönetici çağrısına ya da doğrudan `insert` / `update`e çevrilen fikstür adımları (F12 d);
   `44_muhasebe_rol.sql` için kalan iddiaların listesi ve sil / tut kararı.
3. `grep -cE "insert into (public\.)?organization_members" supabase/tests/database/*.sql supabase/tests/veli_portali.sql`
   toplamı önce (141) → sonra; fark varsa gerekçeli (F12 a: üyelikler silinmez).
4. `git grep -nE "current_teacher_|accounting_children_list" -- supabase/tests` çıktısında kalan her satır bir yokluk
   iddiasıdır (`hasnt_function` ya da "çağıran gövde yok" türü) ya da yorumdur; raporda satır satır gösterilir.
5. `apps/web` içinde `npx vitest run tests/rol-kalinti-bekcisi.test.ts tests/satir-atif-bekcisi.test.ts` → geçer.
6. `95_g40_grant_paritesi.sql` listelerinden yalnız düşen 3 işlev çıkmıştır (`git diff` ile gösterilir).
7. `43_role_can.sql`: `role_can` gövdesindeki her anahtar için kurucu / yönetici "geçer", öğretmen / muhasebe / veli
   "GEÇEMEZ" iddiası vardır ya da korunmuştur; `member.invite` reddedilir (F12 e).

### P3 — Sunucu programları, izin aynası, hatırlatmalar, vitest · efor `medium` · Evre A

**Değişir (tam liste):**
- `supabase/functions/_shared/roller.ts` (F10)
- `supabase/functions/manage-media/index.ts` (F10)
- `supabase/functions/manage-bulletin-photos/index.ts` (F10)
- `packages/shared/src/permissions.ts` (F11)
- `apps/web/src/features/reminders/api.ts` (F11)
- `apps/web/src/routes/reminders/manual.tsx` (yalnız boşa düşen `queryClient` aktarımı)
- vitest (yalnız kırmızıya dönen iddialar ve fikstürler): `tests/shared/permissions-bekci.test.ts`,
  `tests/shared/permissions.test.ts`, `tests/shared/roller-bekci.test.ts`, `tests/ui/sidebar.test.tsx`,
  `tests/components/hizli-eylemler-katalog.test.ts`, `tests/components/komut-kutusu-mantik.test.ts`,
  `tests/components/sekme-katalogu.test.ts`, `tests/features/ayar-gruplari.test.ts`,
  `tests/features/ayar-rotalari-bekci.test.ts`, `tests/features/bulletins-api.test.ts`, `tests/nav-items-ozet.test.ts`,
  `tests/features/reminders-api.test.ts`, `tests/features/fees-api.test.ts`, `tests/routes/reminders-manual.test.tsx`

**Kabul (`apps/web` içinde):**
1. `npx tsc --noEmit` → çıkış 0.
2. `npx vitest run tests/shared tests/ui/sidebar.test.tsx tests/components tests/features/ayar-gruplari.test.ts tests/features/ayar-rotalari-bekci.test.ts tests/features/bulletins-api.test.ts tests/nav-items-ozet.test.ts tests/features/reminders-api.test.ts tests/features/fees-api.test.ts tests/routes/reminders-manual.test.tsx tests/features/media-api.test.ts tests/routes/gallery.test.tsx tests/ef-cors-guard.test.ts tests/functions`
   → hepsi geçer.
3. `npx vitest run` (tam) → 400 dosya geçer. Kırmızı yalnız `rol-kalinti-bekcisi` ise ve nedeni P3'ün değişikliğiyse
   P3 raporlar (dosya P2'nin); başka paketin yarım işinden gelen kırmızı da raporlanır, dokunulmaz.
4. `npm run lint` → hata 0.
5. Depo kökünde `npx -y deno@2.9.6 check supabase/functions/manage-media/index.ts supabase/functions/manage-bulletin-photos/index.ts supabase/functions/manage-child-documents/index.ts supabase/functions/manage-finance-documents/index.ts`
   → çıkış 0.
6. `git grep -nE "teacherOwnsClass|=== 'teacher'" -- supabase/functions` → 0 satır;
   `git grep -nE "'teacher'|'accounting'" -- supabase/functions/_shared/roller.ts packages/shared/src/permissions.ts`
   → yalnız yorum satırı; `git grep -nE "accounting_children_list|muhasebe-ogrenciler" -- apps/web/src` → yalnız
   yorum satırı (`fees/api.ts`, `generate-invoices-dialog.tsx` tarihçe yorumları dahil).
7. Raporda: iki sunucu programında kurucu ve yönetici için kalan erişim denetimi (kod yolu gösterilerek) ve
   hatırlatma listesinde çocuk gömmesi boş gelen satırın düştüğü metin.

### P4 — `teknik-mimari.md` notları · efor `medium` · Evre A

**Değişir:** `teknik-mimari.md` (yalnız bu dosya).

**İş:** `grep -nE "current_teacher_|accounting_children_list|_teacher_select|class_teachers_select|org_members_select|profiles_select|announcements_select|events_select|member\.invite" teknik-mimari.md`
çıktısındaki her eşleşme için karar: (a) canlı anlatım → bölüm ya da paragraf başına, dosyadaki mevcut not kalıbıyla
(`> **Y5-3 (2026-12-07):** … kaldırıldı / yönetici kapısına indi`) tarihli not; anlatım yeniden YAZILMAZ (tam yeniden
yazım Y10, K-YW-49); (b) zaten "kaldırıldı / tarihçe" notu altında → dokunma; (c) §19 Karar Kaydı satırı → dokunma.
§5 yetki matrisine tek not: öğretmen ve muhasebe sütunları Y5-3'te boşaldı, `member.invite` çıktı. "Y5-3'e kalır"
diyen devir notları "Y5-3'te kalktı" olur; hesap bağı kolonları için "Y5-3b", `user_locations` için "Y5-4" devir
notları DEĞİŞMEZ ya da o adla güncellenir. §7.2c "Katalog:" listesi DEĞİŞMEZ (işlem kaydı anahtarı düşmüyor).

**Kabul:**
1. Rapor tablosu: her eşleşme için satırın başlığı, karar (a / b / c) ve yapılan değişiklik.
2. `node .claude/araclar/tablo-tara.js teknik-mimari.md` → §19 dışı üç sayaç 0 (§19'daki 1 eksik hücre HEAD'de de var).
3. `apps/web` içinde `npx vitest run tests/satir-atif-bekcisi.test.ts tests/shared/audit-katalog-dokuman-paritesi.test.ts`
   → geçer.
4. `git diff --stat teknik-mimari.md` yalnız ekleme / not düzeltmesi gösterir; silinen anlatım paragrafı yok.

## Koşu kaydı (lider)

**Evre A (2026-12-07).** Onay: kullanıcı "Onaylıyorum". Aşama planına beş düzeltme işlendi (Y5-3 satırı, yeni Y5-3b
satırı, koşu sayısı 8). Üç işçi oturumu açıldı (Opus 5.5; model ve efor `get_session` ile doğrulandı): P1 `high`,
P3 `medium`, P4 `medium`. Geri gönderim yok.

| Paket | Lider ölçümü | Sonuç |
|---|---|---|
| P1 | `db reset` çıkış 0 · `test db`: 147 `ok` (`plan(194)`), `Files=117`, 45 dosya kırmızı (beklenen ara durum) · katalog 73 / 108 / 13 / 180 · son-gövde taraması 0 · yorum dışı `'teacher'` / `'accounting'` taşıyan işlev tam 4 · politikalarda rol sabiti 0 · 20 politikanın `qual` / `with_check` çıktısı F3 / F4 ile aynı, roller `{public}` · 16 gövdenin önce / sonra farkı (201 satır) yalnız F5 maddeleri ve 7 `not exists` çevirisi; `save_staff_member`, `apply_academic_year_rollover`, `get_rollover_roster` farksız · 17 işlevde sahip, ACL, `secdef`, oynaklık aynı · migration: `cascade` 0, yorum dışı `not in (select` 0, `grant` / `revoke` 0, 35 `drop policy` / 20 `create policy` / 17 `create or replace` / 3 `drop function` · 147 farkı: silinen tek satır `select plan(117);` | KABUL |
| P3 | `tsc --noEmit` 0 · tam `vitest run` 400 dosya / 7 369 test (7 371'den 2 eksik: `reminders-api` içinde muhasebe yedeğini sınayan iki test silindi) · `lint` 0 · `deno check` (4 program) 0 · üç `git grep` ölçütü: kalan eşleşmeler yalnız yorum · `rol-kalinti-bekcisi` yeşil | KABUL |
| P4 | `tablo-tara` §19 dışı üç sayaç 0 · `git diff --stat` 77 ekleme / 16 silme (silinenler aynı satırın ek almış hâli; anlatım silinmedi) · 38 eşleşme: 24 not / düzeltme, 12 dokunulmadı (b), 2 §19 (c) | KABUL |

Notlar:
- **Kırmızı kanıtı (P1 raporu):** migration yokken 147'de 44 iddia başarısız (h 24, i 9, j 2, k 1, l 5, m 3) — kartın
  beklediği sayı. Lider bu adımı yeniden koşmadı (migration yazıldıktan sonra tekrarı yıkıcı); kanıt P1 raporundadır.
- **F13 kullanıldı (P3):** liste dışı yedi test dosyası uyarlandı — `tests/routes/` altında `daily-flow`,
  `announcements-index`, `announcements-new`, `attendance-index`, `documents`, `fees-index`, `fees-kart`. Hepsi gerçek
  izin tablosunu öğretmen / muhasebe rolüyle sınıyordu (36 test kırmızıya dönmüştü); "görür / erişir" iddiaları
  "yetkisiz" oldu, yönetici davranışını sınayan iddialar `admin` rolüne taşındı. Lider farkı okudu; yönetici iddiası
  zayıflamadı.
- **Listede olup değişmeyen dokuz vitest dosyası** (P3): değişiklikten sonra yeşil kaldıkları için dokunulmadı.
- **Süreç sapması (P3):** `permissions-bekci.test.ts` önce betikle düzenlendi, işçi bunu `git checkout --` ile geri
  alıp Edit aracıyla yeniden yazdı. Son hâl temiz (14 ekleme / 13 silme; satır sonu tutarlı). Kural ihlali kayda
  geçti; ürün etkisi yok.
- **P2'ye bilgi:** `46_lokasyon_izolasyon.sql` listede ama Evre A sonunda yeşil (değişiklik gerekmeyebilir);
  `95_g40_grant_paritesi.sql` kırmızı (düşen üç işlev); `rol-kalinti-bekcisi` şu an yeşil.

**Evre B (2026-12-07).** Onay: kullanıcı "Devam". Tek işçi oturumu açıldı (Opus 5.5, `high`; model ve efor
`get_session` ile doğrulandı). Geri gönderim yok.

| Paket | Lider ölçümü | Sonuç |
|---|---|---|
| P2 | `test db`: `Result: PASS`, `Files=117`, `Tests=5299` (5 203 + 77 [147] + 30 [43] − 9 [123] − 2 [44]) · 45 dosya değişti (699 ekleme / 417 silme); `46_lokasyon_izolasyon.sql`, `147_y5_yonetici_duman.sql` ve `rol-kalinti-bekcisi.test.ts` P2'den farksız (147 farkı Evre A'daki 134 / 1 ile aynı) · `plan()` değişen üç dosya: `43_role_can` 29 → 59, `44_muhasebe_rol` 9 → 7, `123_g79_yardimci_null` 39 → 30 · eklenen `skip` / `todo` 0 · silinen satırlarda `insert into` / `user_locations` / `class_teachers` 0 (fikstür silinmedi) · üyelik `insert` sayısı 139 → 140 (tek fark 147, P1'in fikstürü) · `current_teacher_` / `accounting_children_list` kalan eşleşmeler yalnız yokluk iddiası, iddia açıklaması ya da yorum · `95_g40_grant_paritesi` farkı 3 ekleme / 5 silme: yalnız düşen iki öğretmen yardımcısı listeden çıktı (7 → 5; `accounting_children_list` listede zaten yoktu) · `43_role_can`: gövdedeki 28 anahtarın listesi `set_eq` ile kilitli, her anahtar için beş rollük matris, `member.invite` beş rolde de `false` · farkın tamamı (946 satırlık özet) lider tarafından okundu | KABUL |

Notlar:
- **`44_muhasebe_rol.sql` silinmedi (Silme listesi koşulu oluşmadı):** yedi iddia kaldı — düşen işlev için yokluk
  iddiası, muhasebenin `invoices` satırını göremediği (fikstürde 1 fatura var) ve öbür olumsuz iddialar. (e) ve (f)
  düşen işlevi çağırdığı için silindi. Dosya Y5-4'te fikstürüyle birlikte yeniden ele alınır.
- **Silinen iddialar (F12 b):** `123_g79_yardimci_null` −9 (öznesi düşen iki yardımcı olan iddialar; yerlerine iki
  `hasnt_function`), `44_muhasebe_rol` −2. Başka dosyada iddia silinmedi; "görür / yapar" iddiaları aynı numarada
  "göremez / yetkisiz" oldu.
- **Yönetici çağrısına taşınan fikstür adımları (F12 d):** `32` (ilaç kaydı), `34` (evrak işaretleme), `35` (mazeret
  onayı), `38` (izin talebi), `61` (bülten kaydet / yayımla / sil), `83` (tahsilat), `86` (fatura üretimi);
  `30`'da öğretmen şablonu doğrudan `insert` ile kuruldu. Bu yüzden beş beklenti kurucu kimliğine döndü: `32`
  `given_by`, `34` `updated_by`, `35` `resolved_by`, `38` `requested_by`, `61` `created_by`.
- **Bilinen kapsama boşluğu (devir → Y5-4):** dört dosyada kampüs kapısını öğretmen ya da muhasebe kimliğiyle ölçen
  iddialar artık rol kapısında düşüyor; o noktalarda kampüs kapısı ayrıca ölçülmüyor: `47_lokasyon_damga` (27) MEB
  muafiyeti, `81_g30_gelir` (19) ve (20) `save_income` kampüs kapısı ve olumlu ikizi, `83_g30_dekont` Y10 belge
  ekleme kampüs kapısı, `61_bulletins_rpc` (19). Kampüsü kısıtlı yönetici fikstürü eklemek yeni iş olurdu; Y5-4
  kampüs kısıtını tümüyle kaldırdığı için (K-Y5-4 (a)) eklenmedi. Y5-4 kartı bu iddiaları adıyla ele alır. RLS tarafında kampüs süzgeci `48_lokasyon_okuma` (kampüsü
  kısıtlı yönetici, 1 / 2 / 2) ile ölçülmeye devam ediyor.
- **Bayat yorum (kapsam dışı, Y5-7 belge süpürmesine):** `101_g45_uyum`, `125_g86_komut_arama`,
  `132_g89_uretilen_belgeler`, `34_child_documents`, `42_route_counts` içinde düşen yardımcıyı adıyla anan eski
  açıklama satırları duruyor (iddia değil, yorum).

**Lider kabul koşusu (2026-12-07, Evre A + Evre B birlikte).**

| Kapı | Sonuç |
|---|---|
| Sahiplik | 66 değişen + 2 yeni dosya; hepsi bir paketin listesinde, F13 istisnasında (yedi `tests/routes/` dosyası) ya da lider belgesi (kart, aşama planı) |
| `db reset` → `test db` | çıkış 0 / 0 · `Result: PASS` · `Files=117`, `Tests=5299` |
| Katalog | tablo 73 · politika 108 (+ storage 13) · işlev 180 · düşen üç işlev yok · gövde ve politikalarda düşen ad 0 · politikalarda `'teacher'` / `'accounting'` / `'parent'` sabiti 0 · yorum dışı sabit taşıyan işlev tam 4 (`assign_default_location`, `current_location_ids`, `g41_actor_location_ids`, `save_staff_member` — Y5-3b / Y5-4) |
| `npx tsc --noEmit` | 0 |
| tam `npx vitest run` | 400 dosya / 7 369 test, hepsi geçti |
| `npm run build` | 0 |
| `npm run check:bundle` | 249,57 KB (bütçe 296,00 KB) |
| `npm run lint` | 0 |
| `deno check` (16 sunucu programı) | 0 |
| tam e2e (edge runtime yeniden başlatıldıktan sonra) | çıkış 0 · 31 spec, 60 / 60 geçti (3,3 dk; ilk koşuda) |
| CLAUDE.md damga satırı | `20261209100000` (Y5-3 migration'ı) |
| `graphify update .` | 11 207 düğüm / 41 293 kenar |

**Commit.** `f6ca1f3f` — kullanıcı onayıyla 2026-12-07 (tek yerel commit; push Y5 aşama kapanışında). Kimlik Y5-3b
koşusunda yazıldı (Y5-2 kartına `58851dff` bu commit'te yazılmıştı).

**Devirler.**
- **Y5-3b:** `class_teachers.user_id` ve `staff_members.user_id` kolonları, `staff_members_kendi_select` /
  `staff_leaves_kendi_select` politikaları (politika 108 → 106), `save_staff_member` içindeki rol sabiti. 147'nin
  (k) iddiası (öğretmen `staff_members`ta tam 1 kendi satırı görür) ve `37_staff_members` (16) o koşuda 0'a döner.
- **Y5-4:** yukarıdaki kampüs kapısı iddiaları; `assign_default_location`, `current_location_ids`,
  `g41_actor_location_ids` içindeki rol sabitleri; `44_muhasebe_rol.sql` ve öğretmen / muhasebe fikstürlerinin
  kaderi; aşama planındaki Y5-4 sayıları politika 108 / işlev 180 tabanına göre düzeltilir.
- **Y5-5:** `attendance.history` anahtarı (K-Y5-7 gereği o koşuya dek kalır); izin aynasındaki kalan rol dalları.
- **Y5-7:** bayat test yorumları (yukarıda). Kapsam dışı bulgu: `86_g34_roller` (12) `role_can` kullanmayan dört
  `*_staff_select` politikasını (kurucu / yönetici sabitiyle) dondurulmuş borç olarak sayıyor; hangi koşuda ele
  alınacağı Y5-7 kartında kararlaştırılır.

## Lider kabulü (koşu sonunda)

`git diff --name-only` paket dosya listelerine karşı ölçülür · her paketin kabul ölçütü tek tek yeniden koşulur ·
`npx -y supabase@2.122.0 db reset` → `test db` (`Result: PASS`) · `apps/web` içinde `npx tsc --noEmit`, tam
`npx vitest run`, `npm run build`, `npm run check:bundle`, `npm run lint` · depo kökünde 16 sunucu programı için
`npx -y deno@2.9.6 check` · `docker restart supabase_edge_runtime_anaokulu` sonra tam e2e (özellikle `kapali-hesap`,
`saglik-kayit`, `operasyon`, `sinif-ogretmen-atama`, `yil-devri`) · CLAUDE.md damga satırı (`20261209100000`) ·
`graphify update .` · 5 satırlık özet · commit yalnız kullanıcı onayıyla (push Y5 aşama kapanışında).

## Onay

- [x] Kart (dört paket, F1 … F13, silme listesi) — 2026-12-07
- [x] Aşama planında düzeltme 1 … 5 (koşunun bölünmesi dahil) — 2026-12-07; aşama planına işlendi
