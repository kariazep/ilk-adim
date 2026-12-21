-- 20261208100000_y5_veli_tarafi.sql — Y5-2: veli tarafı veritabanından kalkar
--
-- Amaç: yerel tek yöneticili uygulamada veli hesabı yoktur (K-Y5-9). Veliye özgü her şey düşer; yönetici için hiçbir
-- davranış değişmez.
--   (1) F2 — 17 adlı veli politikası DÜŞER (16 `…_guardian_select` + payment_receipts_parent_select).
--   (2) F3 — 9 karma politika (public 8 + storage 1) veli `or` dalı olmadan yeniden yazılır (drop + create). Yönetici
--       ve öğretmen dalları, kampüs süzgeci ve veliyi KISITLAYAN `<> 'parent'` koşulları harfi harfine durur
--       (K-Y5-12). org_members_select ve class_teachers_select bu koşuda DEĞİŞMEZ (F4; Y5-3).
--   (3) F5 — 5 işlev veli dalı olmadan yeniden yazılır:
--       create_absence_notice: rol kapısı yalnız `org.admin` (v_yonetici değişkeni ve veli dalı çıktı);
--         p_document_path doluysa gecersiz_girdi (yol öneki denetimi ulaşılamaz olduğu için çıktı); kampüs kapısı ve
--         aynı işlemde onay (resolve_absence_notice) koşulsuz. Girdi denetimleri ve işlem kaydı aynı.
--       get_child_health_summary: veli dalı, v_is_guardian ve rızaya bağlı maskeli dönüş bloğu çıktı. Personel bloğu
--         artık tek yol olduğu için `if v_is_staff then … end if;` sarmalı açıldı (içindeki satırlar aynı).
--       log_data_export: veli zinciri ve v_guardian_id çıktı; yönetici koşulu sağlanmıyorsa yetkisiz.
--       get_pending_counts: kampüs üyelik doğrulamasındaki `v_role <> 'parent' and` muafiyeti çıktı.
--       search_komut_kutusu: Kapı 2'deki `or v_rol = 'parent'` ve veliyi anan yorumlar çıktı (işlev security
--         invoker; veli üyeliği RLS'ten zaten 0 satır alır).
--   (4) F2 — 5 işlev DÜŞER: current_guardian_child_ids(), guardian_sees_class_on(uuid, date),
--       create_kvkk_request(uuid, uuid, text, text, text), get_child_route_info(uuid, uuid),
--       current_org_yonetim_ids(uuid). Hiçbir drop satırında zincirleme silme yoktur: beklenmeyen bir bağlılık
--       varsa migration durur.
--   (5) F2 — guardians.user_id kolonu DÜŞER (guardians_user_id_fkey ve kolon düzeyi authenticated SELECT hakkı
--       kolonla gider).
-- DEĞİŞMEYENLER (F4): org_members_select, class_teachers_select, announcements_select / org_members_select /
-- profiles_select içindeki `'parent'` kısıtı, öğretmen ve muhasebe dalları, role_can, organization_members_role_check,
-- tohumdaki demo veli hesabı ve üyeliği, absence_notices.document_path kolonu.
-- Kaynak: docs/superpowers/plans/y5-kartlar/y5-2-veli-tarafi.md (P1; lider kararları F2, F3, F5, F6).
--
-- YÖNTEM: beş işlevin gövdesi koşu başındaki yerel katalogdan (pg_get_functiondef, taban HEAD d7521368) alındı;
-- yalnız yukarıda sayılan veli satırları ve onları anlatan yorumlar çıktı. İmza, dönüş tipi, dil, oynaklık,
-- SECURITY DEFINER / INVOKER, search_path, sahiplik ve ACL değişmez (create or replace mevcut ACL'yi korur; grant /
-- revoke YAZILMAZ). Yeni işlev ya da tablo yoktur (G40 üçlü revoke gerekmez).
--
-- ════════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- GERİ ALMA (rollback) — sırasıyla: kolon → beş işlev → beş önceki gövde → dokuz önceki politika → 17 politika.
-- Kolon verisi geri gelmez (taban yerel katalogda 2 satırdan 1'i doluydu: tohumdaki demo veli). Kesin önceki metin
-- için HEAD d7521368 üzerinde `db reset` sonrası pg_get_functiondef / pg_policies esastır; aşağıdaki dosyalardan
-- yalnız adı geçen nesnenin metni çalıştırılır.
--
-- 1) Kolon (ilk tanım 20260727221226_domain_core.sql; null olabilir, varsayılanı yok, tablo düzeyi hak yok):
--      alter table public.guardians add column user_id uuid references auth.users(id) on delete set null;
--      grant select (user_id) on public.guardians to authenticated;
--
-- 2) Düşen beş işlev (son create migration'ı). Hepsi postgres sahipli SECURITY DEFINER, search_path public; ACL:
--    postgres, authenticated, service_role EXECUTE.
--    current_guardian_child_ids()                       → 20261015100000_g110_eposta_dogrulama_kapisi.sql
--    guardian_sees_class_on(uuid, date)                 → 20260815120000_g23_bulten_sema.sql
--    create_kvkk_request(uuid, uuid, text, text, text)  → 20260821110000_g26_haklar_talep.sql
--    get_child_route_info(uuid, uuid)                   → 20260827160000_g34_sofor_eski_kopru_sokum.sql
--    current_org_yonetim_ids(uuid)                      → 20261020120000_g114_profil_uyelik_rls.sql
--
-- 3) Yeniden yazılan beş işlevin önceki gövdesi (son create migration'ı):
--    create_absence_notice(uuid, uuid, date, date, text, text, text) → 20261118110000_y4_mazeret_kvkk_kayit.sql
--    get_child_health_summary(uuid, uuid)                            → 20260822110000_g26_erisim_log_okuma.sql
--    log_data_export(uuid, uuid)                                     → 20261117100000_y4_tasinanlar_kapilar.sql
--    get_pending_counts(uuid, uuid)                                  → 20261129100000_y4_silinenler_veritabani.sql
--    search_komut_kutusu(uuid, text[], uuid, text[])                 → 20260923230000_g86_komut_arama.sql
--
-- 4) Dokuz karma politikanın önceki tanımı (drop policy + son create policy metni):
--    announcements_select   → 20261020100000_g114_duyuru_hedef_rls.sql
--    attendance_select      → 20260812110000_g20_lokasyon_rls.sql
--    child_guardians_select → 20260808110000_merkez_policyler_a.sql
--    children_select        → 20260812110000_g20_lokasyon_rls.sql
--    daily_reports_select   → 20260812110000_g20_lokasyon_rls.sql
--    events_select          → 20260812120000_g20_lokasyon_rpc_damga.sql
--    guardians_select       → 20260923130000_g79_guardians_select_deleted.sql
--    profiles_select        → 20261020120000_g114_profil_uyelik_rls.sql
--    report_photos_select   → 20260923140000_g80_storage_yol_korelasyonu.sql (storage.objects)
--
-- 5) Düşen 17 veli politikası (son create policy metni):
--    absence_notices_guardian_select                            → 20260806110000_mazeret_sema.sql
--    bulletin_child_notes_guardian_select,
--    bulletin_photos_guardian_select, daily_bulletins_guardian_select → 20260815120000_g23_bulten_sema.sql
--    child_contacts_guardian_select                             → 20260806120000_kisiler_sema.sql
--    class_memberships_guardian_select                          → 20260815100000_g23_sinif_uyelik.sql
--    classes_guardian_select                                    → 20260805150000_veli_sinif_rls.sql
--    consents_guardian_select, invoices_guardian_select,
--    kvkk_requests_guardian_select, payments_guardian_select    → 20260805102000_veli_portali_sema.sql
--    generated_documents_guardian_select                        → 20260924160000_g89_uretilen_belgeler.sql
--    invoice_items_guardian_select                              → 20260924150000_g89_aidat_kalemler.sql
--    media_items_guardian_select                                → 20260805120000_medya_sema.sql
--    medication_logs_guardian_select                            → 20260805190000_ilac_sema.sql
--    service_routes_guardian_select                             → 20260806160000_servis_sema.sql
--    payment_receipts_parent_select                             → 20260825130000_g30_dekont_sema.sql
-- ════════════════════════════════════════════════════════════════════════════════════════════════════════════════

-- ════════════════════════════════════════════════════════════════════
-- (1) 17 adlı veli politikası
-- ════════════════════════════════════════════════════════════════════

drop policy absence_notices_guardian_select on public.absence_notices;
drop policy bulletin_child_notes_guardian_select on public.bulletin_child_notes;
drop policy bulletin_photos_guardian_select on public.bulletin_photos;
drop policy child_contacts_guardian_select on public.child_contacts;
drop policy class_memberships_guardian_select on public.class_memberships;
drop policy classes_guardian_select on public.classes;
drop policy consents_guardian_select on public.consents;
drop policy daily_bulletins_guardian_select on public.daily_bulletins;
drop policy generated_documents_guardian_select on public.generated_documents;
drop policy invoice_items_guardian_select on public.invoice_items;
drop policy invoices_guardian_select on public.invoices;
drop policy kvkk_requests_guardian_select on public.kvkk_requests;
drop policy media_items_guardian_select on public.media_items;
drop policy medication_logs_guardian_select on public.medication_logs;
drop policy payments_guardian_select on public.payments;
drop policy service_routes_guardian_select on public.service_routes;
drop policy payment_receipts_parent_select on public.payment_receipts;

-- ════════════════════════════════════════════════════════════════════
-- (2) 9 karma politika — veli dalı olmadan (kart F3, birebir)
-- ════════════════════════════════════════════════════════════════════

drop policy announcements_select on public.announcements;
create policy announcements_select on public.announcements for select using (
  organization_id in (select public.current_org_ids())
  and coalesce(public.current_role(organization_id), '') <> 'parent'
  and (public.role_can(public.current_role(organization_id), 'org.admin') or published_at is not null)
  and location_id in (select public.current_location_ids(announcements.organization_id))
);

drop policy attendance_select on public.attendance;
create policy attendance_select on public.attendance for select using (
  organization_id in (select public.current_org_ids())
  and (
    (public.role_can(public.current_role(organization_id), 'org.admin')
      and location_id in (select public.current_location_ids(attendance.organization_id)))
    or (class_id in (select public.current_teacher_class_ids())
      and location_id in (select public.current_location_ids(attendance.organization_id)))
  )
);

drop policy child_guardians_select on public.child_guardians;
create policy child_guardians_select on public.child_guardians for select using (
  organization_id in (select public.current_org_ids())
  and (
    public.role_can(public.current_role(organization_id), 'org.admin')
    or child_id in (select public.current_teacher_child_ids())
  )
);

drop policy children_select on public.children;
create policy children_select on public.children for select using (
  organization_id in (select public.current_org_ids())
  and (
    (public.role_can(public.current_role(organization_id), 'org.admin')
      and location_id in (select public.current_location_ids(children.organization_id)))
    or (id in (select public.current_teacher_child_ids())
      and location_id in (select public.current_location_ids(children.organization_id)))
  )
);

drop policy daily_reports_select on public.daily_reports;
create policy daily_reports_select on public.daily_reports for select using (
  organization_id in (select public.current_org_ids())
  and (
    (public.role_can(public.current_role(organization_id), 'org.admin')
      and location_id in (select public.current_location_ids(daily_reports.organization_id)))
    or (child_id in (select public.current_teacher_child_ids())
      and location_id in (select public.current_location_ids(daily_reports.organization_id)))
  )
);

drop policy events_select on public.events;
create policy events_select on public.events for select using (
  organization_id in (select public.current_org_ids())
  and (
    meb_key is not null
    or location_id in (select public.current_location_ids(events.organization_id))
  )
);

drop policy guardians_select on public.guardians;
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

drop policy profiles_select on public.profiles;
create policy profiles_select on public.profiles for select using (
  id = auth.uid()
  or exists (
    select 1 from public.organization_members m
    where m.user_id = profiles.id
      and m.organization_id in (select public.current_org_ids())
      and coalesce(public.current_role(m.organization_id), '') <> 'parent'
  )
);

drop policy report_photos_select on storage.objects;
create policy report_photos_select on storage.objects for select using (
  bucket_id = 'report-photos'
  and (
    public.role_can(coalesce(public.current_role(((storage.foldername(name))[1])::uuid), ''), 'org.admin')
    or (((storage.foldername(name))[2])::uuid in (select public.current_teacher_child_ids())
      and public.yol_cocuk_org_uyumlu(name))
  )
);

-- ════════════════════════════════════════════════════════════════════
-- (3) 5 işlev — veli dalı olmadan (gövde katalogdan; kart F5)
-- ════════════════════════════════════════════════════════════════════

CREATE OR REPLACE FUNCTION public.create_absence_notice(p_org uuid, p_child uuid, p_from date, p_to date, p_reason text, p_description text, p_document_path text DEFAULT NULL::text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_role text := coalesce(public.current_role(p_org), '');
  v_description text := trim(coalesce(p_description, ''));
  v_notice_id uuid;
begin
  -- ÜÇ KAPI 1: Rol. Y4-3 F1: `org.admin` sahibi (owner / admin) kayıt açar;
  -- kayıt aşağıda AYNI işlemde onaylanır. Y5-2: başka hiçbir rol bu kapıdan
  -- geçemez.
  if not public.role_can(v_role, 'org.admin') then
    raise exception 'yetkisiz';
  end if;

  -- ÜÇ KAPI 3: Girdi — mazeretBildirSchema (@shared/absence) sınırlarının SQL
  -- seviyesi aynası: aralık ≤30 gün ((p_to - p_from) integer gün farkı ≤29,
  -- yani en fazla 30 takvim günü dahil), geçmişe ≤30 gün, description ≤1000,
  -- reason_type 4-slug'dan biri.
  if p_from is null or p_to is null or p_to < p_from then
    raise exception 'gecersiz_girdi';
  end if;
  if (p_to - p_from) > 29 then
    raise exception 'gecersiz_girdi';
  end if;
  -- v1.1 G4 — İstanbul gün-sınırı (D3-G19 takip): current_date UTC'dir,
  -- TR 00:00-03:00 penceresinde bir gün geride kalır. Yerleşik kalıp
  -- (payments_overdue/consents/kura emsalleri) AYNEN:
  if p_from < (now() at time zone 'Europe/Istanbul')::date - 30 then
    raise exception 'gecersiz_girdi';
  end if;
  if p_reason is null or p_reason not in ('hastalik', 'aile', 'seyahat', 'diger') then
    raise exception 'gecersiz_girdi';
  end if;
  if length(v_description) > 1000 then
    raise exception 'gecersiz_girdi';
  end if;
  -- Y4-3 F1: yönetici kaydında belge yükleme YOK.
  if p_document_path is not null then
    raise exception 'gecersiz_girdi';
  end if;

  -- Guard: çocuk org'a ait + silinmemiş (send_message/save_health_profile'daki
  -- org-korelasyon deseni AYNEN).
  if not exists (
    select 1 from children where id = p_child and organization_id = p_org and deleted_at is null
  ) then
    raise exception 'yetkisiz';
  end if;

  -- Kampüs kapısı (set_consent child dalındaki lokasyon kapısıyla aynı kalıp).
  if not exists (
    select 1 from children where id = p_child and organization_id = p_org
      and location_id in (select public.current_location_ids(p_org))
  ) then
    raise exception 'yetkisiz';
  end if;

  insert into absence_notices (
    organization_id, child_id, date_from, date_to, reason_type, description,
    document_path, status, requested_by
  ) values (
    p_org, p_child, p_from, p_to, p_reason, v_description,
    p_document_path, 'pending', auth.uid()
  )
  returning id into v_notice_id;

  -- Audit: veri-minimizasyonu (health_profile.updated/medication.given İLE
  -- AYNI ilke) — description (veli beyanı, serbest metin) audit_log'a
  -- YAZILMAZ; yalnız kategori/tarih metadata'sı.
  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (p_org, auth.uid(), 'absence_notice.created', 'absence_notice', v_notice_id,
          jsonb_build_object('child_id', p_child, 'reason_type', p_reason,
                              'date_from', p_from, 'date_to', p_to));

  -- Y4-3 F1: yönetici kaydı tek adımda onaylı — AYNI işlemde resolve (durum
  -- approved, yoklama excused, present gün değişmez). Sınıfsız çocukta
  -- 'sube_atanmadi' yukarı fırlar ve yukarıdaki satırlar geri alınır.
  perform public.resolve_absence_notice(p_org, v_notice_id, true, null);

  return v_notice_id;
end;
$function$;

CREATE OR REPLACE FUNCTION public.get_child_health_summary(p_org uuid, p_child uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_role text := coalesce(public.current_role(p_org), '');
  v_is_staff boolean := false;
  v_riza_var boolean;
  v_special_condition text;
  v_ip inet;
begin
  if public.role_can(v_role, 'org.admin') then
    v_is_staff := true;
  elsif v_role = 'teacher' and p_child in (select public.current_teacher_child_ids()) then
    v_is_staff := true;
  end if;

  if not v_is_staff then
    raise exception 'yetkisiz';
  end if;

  -- Org-korelasyon guard'ı: çocuğun GERÇEKTEN p_org'a ait olduğu burada
  -- doğrulanır (org-B'nin başka org'un çocuğunu p_org'unu kendi org'u vererek
  -- sorgulaması bu adımda 'yetkisiz' ile düşer).
  if not exists (
    select 1 from children where id = p_child and organization_id = p_org and deleted_at is null
  ) then
    raise exception 'yetkisiz';
  end if;

  -- G20 Faz 3b (S5, K2 CERRAHİ) — lokasyon kapısı.
  if v_is_staff and not exists (
    select 1 from children where id = p_child and organization_id = p_org
      and location_id in (select public.current_location_ids(p_org))
  ) then
    raise exception 'yetkisiz';
  end if;

  -- G26 Bölüm 7 Görev 2 — IP dar dolumu (D3): TÜM kapılar geçildikten SONRA;
  -- yetkisiz denemeler request_ip()'i HİÇ çağırmaz (transaction zaten düşer,
  -- bu satıra hiç varılmaz).
  v_ip := public.request_ip();

  -- Rıza durumu — save_health_profile'daki AYNI ifade (TASARIM KARARI 1).
  v_riza_var := exists (
    select 1 from consents c
    where c.organization_id = p_org
      and c.subject_type = 'child'
      and c.subject_id = p_child
      and c.consent_type = 'health_data'
      and c.granted
      and c.revoked_at is null
  );

  -- owner/admin/teacher-of-child: TAM veri (riza_var yalnız BİLGİ amaçlı).
  select chp.special_condition into v_special_condition
  from child_health_profiles chp
  where chp.child_id = p_child and chp.organization_id = p_org;

  -- G26 Bölüm 7 Görev 2 — okuma-olayı: veri DÖNDÜ (dal-tabanlı — special_
  -- condition NULL olsa BİLE, profili olmayan çocuğa erişim izsiz kalmaz).
  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff, ip)
  values (p_org, auth.uid(), 'health.viewed', 'child', p_child,
          jsonb_build_object('kaynak', 'ozet'), v_ip);

  return jsonb_build_object('special_condition', v_special_condition, 'riza_var', v_riza_var);
end;
$function$;

CREATE OR REPLACE FUNCTION public.log_data_export(p_organization_id uuid, p_child_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_ip inet;
begin
  -- Y4-1 — yönetici dalı: çağıran `org.privacy` sahibiyse (owner / admin) VE
  -- p_child_id doluysa, çocuk bu okula ait ve silinmemiş olmalıdır; değilse
  -- yetkisiz. Geçerse IP + audit satırı yazılır ve işlev döner. Y5-2: koşul
  -- sağlanmıyorsa (p_child_id boş ya da çağıran yönetici değil) yetkisiz.
  if p_child_id is not null
     and public.role_can(coalesce(public.current_role(p_organization_id), ''), 'org.privacy') then
    if not exists (
      select 1 from children
       where id = p_child_id and organization_id = p_organization_id and deleted_at is null
    ) then
      raise exception 'yetkisiz';
    end if;

    v_ip := public.request_ip();

    -- PII/serbest metin YASAK, diff YALNIZ `kapsam` anahtarını taşır.
    insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff, ip)
    values (p_organization_id, auth.uid(), 'data.exported', 'child', p_child_id,
            jsonb_build_object('kapsam', 'yonetici_cocuk_paketi'), v_ip);
    return;
  end if;

  raise exception 'yetkisiz';
end;
$function$;

CREATE OR REPLACE FUNCTION public.get_pending_counts(p_org uuid, p_location uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_role text;
  v_mazeret int;
  v_izin int;
  v_uyari int;
  v_geciken_fatura int;
  v_bayat_riza int;
  v_eksik_evrak int;
  v_gorusme_takip int;
begin
  -- KAPI 1: biçim. Yalnız NULL kontrolü.
  if p_org is null then
    raise exception 'gecersiz_girdi';
  end if;

  -- KAPI 2: rol.
  v_role := coalesce(public.current_role(p_org), '');
  if v_role = '' then
    raise exception 'yetkisiz';
  end if;

  -- KAPI 4: girdi — p_location doluysa bu org'a ait VE aktif olmalı;
  -- current_location_ids(p_org) üyelik doğrulaması da eklenir.
  -- (Y4-2: üyelik ifadesi `not in (select …)` yerine `not exists` — davranış aynı.)
  if p_location is not null then
    if not exists (
      select 1 from locations l
      where l.id = p_location and l.organization_id = p_org and l.is_active
    ) then
      raise exception 'gecersiz_girdi';
    end if;
    if not exists (
      select 1 from public.current_location_ids(p_org) as cl(id) where cl.id = p_location
    ) then
      raise exception 'gecersiz_girdi';
    end if;
  end if;

  -- ══════════════════════════════════════════════════════════════════
  -- Rol dalları. `security definer` RLS'i ATLAR → HER sorguya
  -- organization_id = p_org ELLE eklenir.
  -- ══════════════════════════════════════════════════════════════════

  if v_role in ('owner', 'admin') then
    select count(*) into v_mazeret
    from absence_notices a
    where a.organization_id = p_org
      and a.status = 'pending'
      and (p_location is null or a.location_id = p_location);

    select count(*) into v_izin
    from staff_leaves s
    where s.organization_id = p_org
      and s.status = 'pending';

    select count(*) into v_uyari
    from attendance_alerts al
    where al.organization_id = p_org
      and al.durum = 'bekliyor';

    select count(*) into v_geciken_fatura
    from invoices i
    where i.organization_id = p_org
      and i.status = 'overdue'
      and i.deleted_at is null
      and (p_location is null or i.location_id = p_location);

    select count(*) into v_bayat_riza
    from consents c
    left join lateral (
      select lt.surum from legal_texts lt
      where lt.organization_id = c.organization_id and lt.consent_type = c.consent_type
      order by lt.yayinlandi_at desc, lt.id desc
      limit 1
    ) a on true
    where c.organization_id = p_org
      and c.granted = true
      and c.revoked_at is null
      and a.surum is not null
      and c.text_version is distinct from a.surum
      and (
        (c.subject_type = 'child'
          and exists (select 1 from children ch
                      where ch.id = c.subject_id and ch.organization_id = c.organization_id
                        and ch.deleted_at is null))
        or
        (c.subject_type = 'guardian'
          and exists (select 1 from guardians g
                      where g.id = c.subject_id and g.organization_id = c.organization_id
                        and g.deleted_at is null))
      );

    -- eksik_evrak — G45 Görev 7 (KK6): en az bir gerekli belgesi eksik olan
    -- ÇOCUK sayısı (belge sayısı değil). İfade, get_document_compliance'ın
    -- (20260903140000_g45_uyum_duzeltme.sql) "hucre"/"hesap" CTE'lerindeki
    -- gerekli/eksik tanımının BİREBİR mantıksal kopyasıdır — assert 19 bu
    -- pariteyi kilitler. owner/admin: current_location_ids(p_org) + p_location
    -- süzgeci (roster CTE'yle AYNI).
    select count(distinct r.id) into v_eksik_evrak
    from (
      select c.id, c.enrollment_date, c.special_education
      from children c
      where c.organization_id = p_org
        and c.deleted_at is null
        and c.status in ('active','on_leave')
        and c.location_id in (select public.current_location_ids(p_org))
        and (p_location is null or c.location_id = p_location)
    ) r
    join document_catalog dc on dc.organization_id = p_org and dc.aktif
    left join child_documents cd
      on cd.organization_id = p_org and cd.child_id = r.id and cd.doc_type = dc.doc_type
    where (dc.zorunluluk = 'zorunlu'
           or (dc.zorunluluk = 'kosullu' and dc.kosul = 'ozel_egitim' and r.special_education))
      and (coalesce(cd.durum,'bekleniyor') not in ('teslim_edildi','onaylandi')
           or (dc.yenileme = 'yillik' and cd.donem is not null and cd.donem < public.aktif_egitim_yili()));

    -- gorusme_takip — Y4-2: takip günü İstanbul bugününe gelmiş / geçmiş ve "Takip tamamlandı"
    -- işaretlenmemiş görüşme notu sayısı (follow_up_date boşsa sayılmaz). Kampüs süzgeci eksik_evrak
    -- ile AYNI kalıp: current_location_ids(p_org) + p_location.
    select count(*) into v_gorusme_takip
    from guardian_meeting_notes n
    where n.organization_id = p_org
      and n.follow_up_done_at is null
      and n.follow_up_date <= (now() at time zone 'Europe/Istanbul')::date
      and n.location_id in (select public.current_location_ids(p_org))
      and (p_location is null or n.location_id = p_location);

    return jsonb_build_object(
      'mazeret', v_mazeret, 'izin', v_izin, 'uyari', v_uyari,
      'geciken_fatura', v_geciken_fatura, 'bayat_riza', v_bayat_riza,
      'eksik_evrak', v_eksik_evrak,
      'gorusme_takip', v_gorusme_takip
    );

  elsif v_role = 'teacher' then
    select count(*) into v_mazeret
    from absence_notices a
    where a.organization_id = p_org
      and a.status = 'pending'
      and a.child_id in (select public.current_teacher_child_ids())
      and (p_location is null or a.location_id = p_location);

    select count(*) into v_uyari
    from attendance_alerts al
    where al.organization_id = p_org
      and al.durum = 'bekliyor'
      and al.child_id in (select public.current_teacher_child_ids());

    -- eksik_evrak — teacher: owner/admin İLE AYNI r alt sorgusu + current_
    -- teacher_child_ids() daraltması (roster CTE'nin `v_role='teacher'`
    -- dalıyla AYNI kalıp).
    select count(distinct r.id) into v_eksik_evrak
    from (
      select c.id, c.enrollment_date, c.special_education
      from children c
      where c.organization_id = p_org
        and c.deleted_at is null
        and c.status in ('active','on_leave')
        and c.location_id in (select public.current_location_ids(p_org))
        and (p_location is null or c.location_id = p_location)
        and c.id in (select public.current_teacher_child_ids())
    ) r
    join document_catalog dc on dc.organization_id = p_org and dc.aktif
    left join child_documents cd
      on cd.organization_id = p_org and cd.child_id = r.id and cd.doc_type = dc.doc_type
    where (dc.zorunluluk = 'zorunlu'
           or (dc.zorunluluk = 'kosullu' and dc.kosul = 'ozel_egitim' and r.special_education))
      and (coalesce(cd.durum,'bekleniyor') not in ('teslim_edildi','onaylandi')
           or (dc.yenileme = 'yillik' and cd.donem is not null and cd.donem < public.aktif_egitim_yili()));

    return jsonb_build_object('mazeret', v_mazeret, 'uyari', v_uyari, 'eksik_evrak', v_eksik_evrak);

  elsif v_role = 'accounting' then
    select count(*) into v_geciken_fatura
    from invoices i
    where i.organization_id = p_org
      and i.status = 'overdue'
      and i.deleted_at is null
      and (p_location is null or i.location_id = p_location);

    return jsonb_build_object('geciken_fatura', v_geciken_fatura);
  end if;

  return '{}'::jsonb;
end;
$function$;

CREATE OR REPLACE FUNCTION public.search_komut_kutusu(p_org uuid, p_varyantlar text[], p_location_id uuid DEFAULT NULL::uuid, p_bolumler text[] DEFAULT ARRAY['ogrenci'::text, 'veli'::text, 'personel'::text, 'sinif'::text, 'duyuru'::text])
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public'
AS $function$
declare
  v_rol text;
  v_var text[];
  v_bolumler text[];
  v_ogrenciler jsonb := '[]'::jsonb;
  v_veliler jsonb := '[]'::jsonb;
  v_personel jsonb := '[]'::jsonb;
  v_siniflar jsonb := '[]'::jsonb;
  v_duyurular jsonb := '[]'::jsonb;
  v_bos jsonb := jsonb_build_object(
    'ogrenciler', '[]'::jsonb, 'veliler', '[]'::jsonb, 'personel', '[]'::jsonb,
    'siniflar', '[]'::jsonb, 'duyurular', '[]'::jsonb);
begin
  -- Kapı 1: org zorunlu.
  if p_org is null then
    return v_bos;
  end if;

  -- Kapı 2: rol — üye değil/rol boş -> BOS (kalıp: 20260923
  -- 220000_g85_import_staff.sql:71 role_can(coalesce(current_role,''),…);
  -- burada izin adı YOK, doğrudan rol karşılaştırılıyor çünkü bölüm
  -- başına farklı izin kapıları aşağıda AYRICA uygulanıyor).
  v_rol := coalesce(public.current_role(p_org), '');
  if v_rol = '' then
    return v_bos;
  end if;

  -- Kapı 3: varyant normalizasyonu — trim, en az 2 karakter, en fazla 8
  -- tanesi (sıra korunur), like kaçışı. Sonuç boşsa -> BOS.
  select coalesce(array_agg(
           replace(replace(replace(s.raw, '\', '\\'), '%', '\%'), '_', '\_')
           order by s.ord
         ), '{}')
    into v_var
  from (
    select trim(x) as raw, ordinality as ord
    from unnest(coalesce(p_varyantlar, '{}'::text[])) with ordinality as u(x, ordinality)
    where length(trim(x)) >= 2
    order by ordinality
    limit 8
  ) s;

  if v_var = '{}'::text[] then
    return v_bos;
  end if;

  -- Kapı 4: bölümler (istemci açıkça null gönderirse de varsayılan beşli).
  v_bolumler := coalesce(p_bolumler, array['ogrenci','veli','personel','sinif','duyuru']);

  -- Öğrenci — üye olan her role açık.
  if 'ogrenci' = any(v_bolumler) then
    select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) into v_ogrenciler
    from (
      select c.id, c.first_name, c.last_name, c.status
      from children c
      where c.organization_id = p_org
        and c.deleted_at is null
        and (p_location_id is null or c.location_id = p_location_id)
        and exists (
          select 1 from unnest(v_var) v
          where c.first_name ilike '%' || v || '%' escape '\'
             or c.last_name ilike '%' || v || '%' escape '\'
        )
      order by c.last_name, c.first_name
      limit 5
    ) t;
  end if;

  -- Veli — yalnız child.create (owner/admin); guardians'ta location_id YOK.
  if 'veli' = any(v_bolumler) and public.role_can(v_rol, 'child.create') then
    select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) into v_veliler
    from (
      select
        g.id,
        g.full_name,
        (select count(*)::int
           from child_guardians cg
           join children ch on ch.id = cg.child_id
          where cg.guardian_id = g.id
            and cg.organization_id = p_org
            and ch.deleted_at is null) as cocuk_sayisi
      from guardians g
      where g.organization_id = p_org
        and g.deleted_at is null
        and exists (
          select 1 from unnest(v_var) v
          where g.full_name ilike '%' || v || '%' escape '\'
             or coalesce(g.phone, '') ilike '%' || v || '%' escape '\'
             or coalesce(g.email, '') ilike '%' || v || '%' escape '\'
        )
      order by g.full_name
      limit 5
    ) t;
  end if;

  -- Personel — yalnız staff.manage (owner/admin); staff_members'ta
  -- deleted_at KOLONU YOK, `active` süzgeci de UYGULANMAZ (parite).
  if 'personel' = any(v_bolumler) and public.role_can(v_rol, 'staff.manage') then
    select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) into v_personel
    from (
      select s.id, s.name, s.role
      from staff_members s
      where s.organization_id = p_org
        and (p_location_id is null or s.location_id = p_location_id)
        and exists (
          select 1 from unnest(v_var) v
          where s.name ilike '%' || v || '%' escape '\'
        )
      order by s.name
      limit 5
    ) t;
  end if;

  -- Sınıf — üye olan her role açık.
  if 'sinif' = any(v_bolumler) then
    select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) into v_siniflar
    from (
      select cl.id, cl.name, cl.age_group, cl.academic_year
      from classes cl
      where cl.organization_id = p_org
        and cl.deleted_at is null
        and (p_location_id is null or cl.location_id = p_location_id)
        and exists (
          select 1 from unnest(v_var) v
          where cl.name ilike '%' || v || '%' escape '\'
        )
      order by cl.name
      limit 5
    ) t;
  end if;

  -- Duyuru — üye olan her role açık; yalnız yayınlanmış (published_at
  -- not null) — taslak duyuru arama sonucuna asla sızmaz.
  if 'duyuru' = any(v_bolumler) then
    select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) into v_duyurular
    from (
      select a.id, a.title, a.published_at
      from announcements a
      where a.organization_id = p_org
        and a.deleted_at is null
        and a.published_at is not null
        and (p_location_id is null or a.location_id = p_location_id)
        and exists (
          select 1 from unnest(v_var) v
          where a.title ilike '%' || v || '%' escape '\'
        )
      order by a.published_at desc
      limit 5
    ) t;
  end if;

  return jsonb_build_object(
    'ogrenciler', v_ogrenciler,
    'veliler', v_veliler,
    'personel', v_personel,
    'siniflar', v_siniflar,
    'duyurular', v_duyurular
  );
end;
$function$;

-- ════════════════════════════════════════════════════════════════════
-- (4) 5 işlev düşer (zincirleme silme YOK)
-- ════════════════════════════════════════════════════════════════════

drop function public.get_child_route_info(uuid, uuid);
drop function public.create_kvkk_request(uuid, uuid, text, text, text);
drop function public.guardian_sees_class_on(uuid, date);
drop function public.current_guardian_child_ids();
drop function public.current_org_yonetim_ids(uuid);

-- ════════════════════════════════════════════════════════════════════
-- (5) guardians.user_id kolonu düşer (guardians_user_id_fkey kolonla gider)
-- ════════════════════════════════════════════════════════════════════

alter table public.guardians drop column user_id;
