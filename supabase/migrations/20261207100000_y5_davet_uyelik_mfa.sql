-- 20261207100000_y5_davet_uyelik_mfa.sql — Y5-1: davet tablosu, davet ve üyelik yönetimi işlevleri ve MFA kalıntısı
-- kalkar
--
-- Amaç: yerel tek yöneticili uygulamada davet, üyelik yönetimi ve MFA yoktur (K-Y5-8; uygulama kilidi Y6).
--   (1) F3 — sekiz işlev ölü parçaları olmadan yeniden yazılır:
--       create_organization_with_setup: p->'invitations' döngüsü, yalnız onun kullandığı beş değişken ve çıktıdaki
--         `invitations` anahtarı çıktı. Girdide `invitations` anahtarı gelirse yok sayılır. Çıktı
--         {organization_id, slug}.
--       import_children: yazma sonucundaki `veliler` hesabı, değişkeni ve anahtarı çıktı (tüketicisi yok). Öbür
--         çıktı anahtarları ve işlem kaydı (child.imported) değişmedi.
--       ef_rol_baglami, export_organization_pii, get_entry_card, hukuki_onay_ver, log_organization_export,
--       soft_delete_guardian: satır içi MFA kapı bloğu (aal koşulu + yardımcı çağrısı) ve yalnız onu anlatan
--         yorumlar çıktı. Yardımcı sabit false döndüğü için kapılar zaten her zaman AÇIKTI: davranış aynı. Yerine
--         yeni kapı yazılmaz. Öbür kapılar (üyelik, rol, okul, girdi doğrulama) değişmedi.
--       get_entry_card: ayrıca iki kampüs kapısı satırı `not in (alt sorgu)` biçiminden `not exists` biçimine
--         çevrildi (G57 bekçisi `migration-not-in-guard` ve fail-closed kuralı). applications.location_id ve
--         lotteries.location_id NOT NULL olduğundan davranış aynıdır; yalnız NULL kenar durumunda kapı kapalı kalır.
--   (2) F2 — on bir işlev DÜŞER: sekiz davet işlevi, set_member_status, change_member_role ve
--       mfa_dogrulanmis_faktor_var. İşlev düşürmede bağımlılık zinciri YOKTUR (pg_depend 0): beklenmeyen bir
--       bağlılık varsa migration durur.
--   (3) F2 — invitations tablosu DÜŞER (0 satır; politikası invitations_select, dizinleri ve kısıtlarıyla). Dosyada
--       zincirleme silme yalnız bu satırdadır; tabloya dışarıdan yabancı anahtar ve görünüm bağlılığı yoktur.
--   (4) F2 — organization_members.invited_by kolonu DÜŞER (dolu satır 0; organization_members_invited_by_fkey
--       kolonla gider). v_dashboard_stats / v_dashboard_stats_by_location bu kolonu okumaz.
-- DEĞİŞMEYENLER (F6): role_can ve içindeki `member.invite` izni (Y5-3), guardians.user_id kolonu (Y5-2), veli /
-- öğretmen politikaları. import_staff gövdesindeki davet anan yorum satırları için işlev yeniden yazılmaz.
-- Kaynak: docs/superpowers/plans/y5-kartlar/y5-1-duman-davet-mfa.md (P2; lider kararları F2, F3, F4, F7).
--
-- YÖNTEM: sekiz işlevin gövdesi koşu başındaki yerel katalogdan (pg_get_functiondef, taban HEAD da844411) alındı;
-- yukarıdaki satırlar çıktı (iki `return` satırında yalnız düşen anahtar çıktı); tek değişiklik get_entry_card'ın
-- iki kampüs kapısı satırıdır (not exists, yukarıda). İmza, dönüş tipi, dil,
-- oynaklık, SECURITY DEFINER, search_path, sahiplik ve ACL değişmez (create or replace mevcut ACL'yi korur;
-- grant / revoke YAZILMAZ). Yeni işlev ya da tablo yoktur (G40 üçlü revoke gerekmez).
--
-- ════════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- GERİ ALMA (rollback) — sırasıyla: kolon → tablo → on bir işlev → sekiz önceki gövde. Veri geri gelmez (tabloda
-- ve kolonda satır yoktu). Aşağıdaki dosyalardan yalnız adı geçen nesnenin metni çalıştırılır.
--
-- 1) Kolon: alter table public.organization_members add column invited_by uuid references auth.users(id);
--    (ilk tanım 20260727214711_platform.sql; kolon hakkı yoktu, null olabilir, varsayılanı yok).
--
-- 2) invitations tablosu: tanım 20260727214711_platform.sql; sonraki değişiklikler sırasıyla
--    20260803100000_saglamlastirma.sql, 20260805102000_veli_portali_sema.sql (guardian_id kolonu ve yabancı
--    anahtarı), 20260808110000_merkez_policyler_a.sql (invitations_select politikası),
--    20260808170000_muhasebe_check.sql ve 20260827120000_g34_davet_check_daraltma.sql (invitations_role_check:
--    admin / teacher / parent / accounting). RLS açık, zorlama kapalı. Önceki katalog tablo hakları: authenticated
--    yalnız SELECT, service_role tam hak, anon / PUBLIC hiçbir hak:
--      revoke all on public.invitations from public, anon, authenticated;
--      grant select on public.invitations to authenticated;
--      grant all on public.invitations to service_role;
--
-- 3) On bir işlev (son create migration'ı; sonradan gövdeyi değiştiren migration varsa yanında). Hepsi postgres
--    sahipli SECURITY DEFINER; ACL: postgres, authenticated, service_role EXECUTE (get_invitation_preview'da ayrıca
--    anon EXECUTE). Kesin önceki metin için HEAD da844411 üzerinde `db reset` sonrası pg_get_functiondef esastır.
--    accept_invitation(text)                     → 20260805110000_veli_portali_rpc.sql
--    get_invitation_preview(text)                → 20260828260000_g40_grant_paritesi.sql
--    cancel_staff_invitation(uuid)               → 20260808130000_merkez_rpc_uyelik.sql
--    create_parent_invitation(uuid, uuid)        → 20260808130000_merkez_rpc_uyelik.sql
--    set_member_status(uuid, text)               → 20260808130000_merkez_rpc_uyelik.sql
--    create_parent_invitations_bulk(uuid, uuid[]) → 20260924130000_g88_ice_aktarma_servis_aidat.sql
--    create_staff_invitation(uuid, text, text)   → 20261112100000_y2_abonelik_kapilari_sokumu.sql
--    change_member_role(uuid, text), resend_parent_invitation(uuid, uuid), resend_staff_invitation(uuid)
--                                                → 20261006110000_g105_kapisiz_islevler.sql, ardından
--                                                  20261112100000_y2_abonelik_kapilari_sokumu.sql (döngü B)
--    mfa_dogrulanmis_faktor_var()                → 20261112170000_y3_kimlik_mfa_eposta.sql (sabit false gövde ve
--                                                  "Y5 kalıntısı" açıklaması)
--    get_invitation_preview'ın anon EXECUTE hakkı ve öbürlerinin üçlü revoke + authenticated grant satırları
--    20260828260000_g40_grant_paritesi.sql ve 20261006110000_g105_kapisiz_islevler.sql içindedir.
--
-- 4) Sekiz yeniden yazılan işlevin önceki gövdesi (create or replace ile geri yazılır, ACL korunur):
--    create_organization_with_setup(jsonb), import_children(jsonb) → 20261112100000_y2_abonelik_kapilari_sokumu.sql
--    ef_rol_baglami(uuid)            → 20261015100000_g110_eposta_dogrulama_kapisi.sql, ardından
--                                      20261112170000_y3_kimlik_mfa_eposta.sql (G110 koşulu literal silme)
--    export_organization_pii(jsonb)  → 20260919100000_g69_f_kapanis.sql, ardından
--                                      20261112190000_y3_hiz_sinirlayici.sql (saatlik sınır literal silme)
--    log_organization_export(jsonb)  → 20260918110000_g69_veri_disa_aktarma.sql, ardından
--                                      20261112190000_y3_hiz_sinirlayici.sql (saatlik sınır literal silme)
--    get_entry_card(jsonb)           → 20260829140000_g41_tanim_rpc.sql
--    hukuki_onay_ver(text, text)     → 20261013100000_g108_hukuki_onay_oturum.sql
--    soft_delete_guardian(uuid, uuid) → 20260909140000_g57_soft_delete_guardian.sql
--    Geri almada mfa_dogrulanmis_faktor_var() bu gövdelerden ÖNCE kurulur (gövdeler onu çağırır).
-- ════════════════════════════════════════════════════════════════════════════════════════════════════════════════

-- ── 1. Yeniden yazılan sekiz işlev ─────────────────────────────────────────────────────────────────────────────

-- 1/8 create_organization_with_setup — çıkan: v_inv, v_email, v_token, v_out_inv, v_seen_emails bildirimleri;
-- p->'invitations' döngüsü; çıktıdaki `invitations` anahtarı.
CREATE OR REPLACE FUNCTION public.create_organization_with_setup(p jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_user uuid := auth.uid();
  v_name text := trim(coalesce(p->>'name', ''));
  v_city text := trim(coalesce(p->>'city', ''));
  v_year text := trim(coalesce(p->>'academic_year', ''));
  v_org_id uuid;
  v_slug text;
  v_cls jsonb;
begin
  if v_user is null then
    raise exception 'yetkisiz';
  end if;

  -- G48 — TEK OKUL kilidi (rol bağımsız; cancelled okul saymaz).
  if exists (
    select 1
      from organization_members m
      join organizations o on o.id = m.organization_id
     where m.user_id = v_user
       and m.status = 'active'
       and o.status <> 'cancelled'
  ) then
    raise exception 'zaten_uye';
  end if;

  if length(v_name) < 3 or v_city = '' then
    raise exception 'gecersiz_girdi';
  end if;
  if jsonb_array_length(coalesce(p->'classes', '[]'::jsonb)) > 0 and v_year = '' then
    raise exception 'gecersiz_girdi';
  end if;

  v_slug := public.generate_org_slug(v_name);

  insert into organizations (name, slug, city, phone, address)
  values (v_name, v_slug, v_city, nullif(trim(coalesce(p->>'phone','')), ''), nullif(trim(coalesce(p->>'address','')), ''))
  returning id into v_org_id;

  insert into organization_members (organization_id, user_id, role, status)
  values (v_org_id, v_user, 'owner', 'active');

  -- G78 K18 — organization_settings satırı, üyelik insert'inin HEMEN
  -- ardında (cari_egitim_yili(v_org_id) çağrısı current_role(v_org_id) şartı
  -- taşır — üyelik olmadan 'yetkisiz' fırlatırdı, dosya başı yorumuna bkz.).
  -- v_year biçim-korumalıdır: desen + ardışıklık uymuyorsa (boş ya da
  -- geçersiz) cari_egitim_yili()nin Ağustos türetimine düşülür.
  insert into organization_settings (organization_id, current_academic_year, updated_by)
  values (
    v_org_id,
    coalesce(
      case
        when v_year ~ '^\d{4}-\d{4}$'
         and split_part(v_year, '-', 2)::int = split_part(v_year, '-', 1)::int + 1
        then v_year
      end,
      public.cari_egitim_yili(v_org_id)
    ),
    v_user
  );

  perform public.upgrade_legal_texts_v4(v_org_id, v_user);

  for v_cls in select * from jsonb_array_elements(coalesce(p->'classes', '[]'::jsonb)) loop
    if trim(coalesce(v_cls->>'name','')) = '' then
      raise exception 'gecersiz_girdi';
    end if;
    insert into classes (organization_id, name, age_group, capacity, academic_year)
    values (
      v_org_id,
      trim(v_cls->>'name'),
      nullif(trim(coalesce(v_cls->>'age_group','')), ''),
      nullif(v_cls->>'capacity','')::int,
      v_year
    );
  end loop;

  return jsonb_build_object('organization_id', v_org_id, 'slug', v_slug);
end;
$function$;

-- 2/8 ef_rol_baglami — çıkan: MFA kapısı yorumu (7 satır), koşul bloğu (4 satır) ve bitişik boş satır.
CREATE OR REPLACE FUNCTION public.ef_rol_baglami(p_org uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_role text;
begin
  if p_org is null then
    raise exception 'gecersiz_girdi';
  end if;

  select m.role into v_role
  from organization_members m
  where m.user_id = auth.uid()
    and m.organization_id = p_org
    and m.status = 'active'
    and exists (select 1 from organizations o where o.id = p_org and o.status = 'active')  -- G43 K1
  limit 1;

  if v_role is not null then
    return jsonb_build_object('role', v_role, 'kaynak', 'uyelik');
  end if;

  return jsonb_build_object('role', null, 'kaynak', null);
end;
$function$;

-- 3/8 export_organization_pii — çıkan: mfa_gerekli koşul bloğu (4 satır) ve bitişik boş satır.
CREATE OR REPLACE FUNCTION public.export_organization_pii(p jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_org uuid;
  v_guardians jsonb;
  v_drivers jsonb;
begin
  begin
    v_org := nullif(p->>'organization_id', '')::uuid;
  exception when invalid_text_representation then
    raise exception 'gecersiz_girdi';
  end;

  if v_org is null then
    raise exception 'gecersiz_girdi';
  end if;

  -- KAPI 1 ve KAPI 2: log_organization_export'takiyle BİREBİR AYNI ifade.
  if public.current_role(v_org) is distinct from 'owner' then
    raise exception 'yetkisiz';
  end if;

  v_guardians := coalesce((
    select jsonb_agg(jsonb_build_object('id', id, 'national_id', national_id) order by id)
    from guardians
    where organization_id = v_org and deleted_at is null
  ), '[]'::jsonb);

  -- `drivers` tablosunda `deleted_at` SÜTUNU YOKTUR — süzgeç yalnız
  -- organization_id (arşivli/pasif şoför de pakete girer, dosya başı yorumu).
  v_drivers := coalesce((
    select jsonb_agg(jsonb_build_object('id', id, 'national_id', national_id) order by id)
    from drivers
    where organization_id = v_org
  ), '[]'::jsonb);

  -- KAPI 3: audit — SÖZLEŞME 4 (b). Tek satır, toplu görüntüleme.
  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (v_org, auth.uid(), 'pii.viewed', 'organization', v_org,
    jsonb_build_object(
      'kapsam', 'toplu',
      'guardians', jsonb_array_length(v_guardians),
      'drivers', jsonb_array_length(v_drivers)
    ));

  return jsonb_build_object('guardians', v_guardians, 'drivers', v_drivers);
end;
$function$;

-- 4/8 get_entry_card — çıkan: aal2 kapısı yorumu (7 satır), koşul bloğu (4 satır) ve bitişik boş satır.
CREATE OR REPLACE FUNCTION public.get_entry_card(p jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_org uuid;
  v_application_id uuid;
  v_lottery_id uuid;
  v_application applications%rowtype;
  v_lottery lotteries%rowtype;
  v_entries jsonb;
begin
  begin
    v_org := (p->>'organization_id')::uuid;
  exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;
  if v_org is null then
    raise exception 'gecersiz_girdi';
  end if;

  if not public.role_can(coalesce(public.current_role(v_org), ''), 'lottery.manage') then
    raise exception 'yetkisiz';
  end if;

  begin
    v_application_id := nullif(p->>'application_id', '')::uuid;
    v_lottery_id := nullif(p->>'lottery_id', '')::uuid;
  exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;

  if (v_application_id is null) = (v_lottery_id is null) then
    -- ikisi de null VEYA ikisi de dolu -> tam olarak biri gerekli.
    raise exception 'gecersiz_girdi';
  end if;

  if v_application_id is not null then
    select * into v_application from applications
    where id = v_application_id and organization_id = v_org;
    if not found then
      raise exception 'basvuru_bulunamadi';
    end if;
    if v_application.location_id is not null
       and not exists (select 1 from public.current_location_ids(v_org) as l(id)
                       where l.id = v_application.location_id) then
      raise exception 'yetkisiz';
    end if;

    select coalesce(jsonb_agg(jsonb_build_object(
        'application_id', e.application_id, 'candidate_no', e.candidate_no,
        'age_group_key', e.age_group_key, 'position', e.position,
        'nonce', s.nonce, 'access_code', s.access_code
      ) order by e.candidate_no), '[]'::jsonb)
    into v_entries
    from lottery_entries e
    join lottery_entry_secrets s on s.entry_id = e.id
    where e.organization_id = v_org and e.application_id = v_application_id;

    if jsonb_array_length(v_entries) > 0 then
      insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
      values (v_org, auth.uid(), 'pii.viewed', 'application', v_application_id,
              jsonb_build_object('field', 'entry_card'));
    end if;

    return jsonb_build_object('entries', v_entries);
  end if;

  select * into v_lottery from lotteries where id = v_lottery_id and organization_id = v_org;
  if not found then
    raise exception 'kura_bulunamadi';
  end if;
  if not exists (select 1 from public.current_location_ids(v_org) as l(id)
                 where l.id = v_lottery.location_id) then
    raise exception 'yetkisiz';
  end if;

  select coalesce(jsonb_agg(jsonb_build_object(
      'application_id', e.application_id, 'candidate_no', e.candidate_no,
      'age_group_key', e.age_group_key, 'position', e.position,
      'nonce', s.nonce, 'access_code', s.access_code
    ) order by e.candidate_no), '[]'::jsonb)
  into v_entries
  from lottery_entries e
  join lottery_entry_secrets s on s.entry_id = e.id
  where e.organization_id = v_org and e.lottery_id = v_lottery_id;

  if jsonb_array_length(v_entries) > 0 then
    insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
    values (v_org, auth.uid(), 'pii.viewed', 'lottery', v_lottery_id,
            jsonb_build_object('field', 'entry_card'));
  end if;

  return jsonb_build_object('entries', v_entries);
end;
$function$;

-- 5/8 hukuki_onay_ver — çıkan: G57 C2 emsali yorumu (2 satır) ve koşul bloğu (4 satır).
CREATE OR REPLACE FUNCTION public.hukuki_onay_ver(p_aydinlatma_surum text, p_kosullar_surum text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception 'yetkisiz'; end if;
  if p_aydinlatma_surum is null or p_kosullar_surum is null then raise exception 'gecersiz_surum'; end if;
  if (select count(*) from public.user_legal_acceptances where user_id = v_uid) >= 20 then
    raise exception 'limit_asildi';
  end if;
  begin
    insert into public.user_legal_acceptances (user_id, metin_turu, surum, kanal)
    values (v_uid, 'platform_aydinlatma', p_aydinlatma_surum, 'oturum'),
           (v_uid, 'kullanim_kosullari', p_kosullar_surum, 'oturum')
    on conflict on constraint user_legal_acceptances_tekil do nothing;
  exception when check_violation then
    raise exception 'gecersiz_surum';
  end;
end; $function$;

-- 6/8 import_children — çıkan: G88 K4 yorumu ve v_veliler bildirimi (2 satır); veliler hesabı (yorumu, sorgusu ve
-- bitişik boş satırla 22 satır); dönüşteki `veliler` anahtarı.
CREATE OR REPLACE FUNCTION public.import_children(p jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_org uuid := nullif(p->>'organization_id', '')::uuid;
  v_dry boolean := coalesce((p->>'dry_run')::boolean, true);
  v_rows jsonb := p->'rows';
  -- G85 K1 — mevcut kaydı güncelleme anahtarı (varsayılan false: davranış
  -- 20260917100000 ile AYNEN aynı).
  v_guncelle boolean := coalesce((p->>'guncelle')::boolean, false);
  -- G85 K4 — sınıfsız satırlar için kampüs seçimi (yalnız çok kampüslü
  -- okulda uygulanır — aşağıda doğrulamadan sonra normalize edilir).
  v_loc uuid := nullif(p->>'location_id', '')::uuid;
  v_n int;
  v_row jsonb;
  v_idx int;
  v_first text; v_last text; v_birth_text text; v_birth date; v_gender text; v_class_ref text;
  v_ref_name text; v_ref_year text; v_ref_match text[];
  v_class_id uuid; v_class_count int;
  v_guardians jsonb; v_g jsonb;
  v_g_count int; v_primary_count int; v_legal_count int;
  v_phone_norm text; v_gname text;
  v_durum text; v_kod text; v_uyari text; v_mevcut_ad text;
  -- G85 K1 — güncelle dalında hedef children.id (satır başına; NULL öğe de
  -- eklenir ki dizi uzunluğu = satır sayısı kalsın) + veli eşleştirme.
  v_mevcut_id uuid; v_g_id uuid;
  v_cok_kampuslu boolean;
  v_sonuc jsonb[] := '{}';
  v_durumlar text[] := '{}';
  v_class_ids uuid[] := '{}';
  v_mevcut_ids uuid[] := '{}';
  v_keys text[] := '{}';
  v_yeni int := 0; v_atlanan int := 0; v_hatali int := 0; v_eklenen int := 0;
  v_guncellenecek int := 0; v_guncellenen int := 0;
  v_aktif int;
  -- G88 K1/K2 — servis/aidat çözümü (yalnız 'yeni' satırlarda dolar).
  v_row_loc uuid;
  v_servis_ref text; v_aidat_ref text;
  v_servis_id uuid; v_servis_count int;
  v_aidat_plan_id uuid; v_aidat_count int;
  v_servis_ids uuid[] := '{}';
  v_aidat_plan_ids uuid[] := '{}';
  -- G88 K3 — cari yıl + aidat_vade + özellik durumu + fatura sayaçları.
  v_cari_yil text;
  v_aidat_vade_text text := nullif(trim(coalesce(p->>'aidat_vade', '')), '');
  v_aidat_vade date;
  v_aidat_fatura int := 0;
  v_aidat_ozellik_kapali boolean;
  v_new_child_id uuid;
  v_write_new_child_ids uuid[] := '{}';
  v_write_new_plan_ids uuid[] := '{}';
  v_write_touched_child_ids uuid[] := '{}';
  v_fatura_uretilen int := 0;
  v_servis_atanan int := 0;
  v_plan_group uuid;
  v_group_child_ids uuid[];
  v_gen_result jsonb;
begin
  if v_org is null then raise exception 'gecersiz_girdi'; end if;
  if not public.role_can(coalesce(public.current_role(v_org), ''), 'child.create') then
    raise exception 'yetkisiz';
  end if;
  if v_rows is null or jsonb_typeof(v_rows) <> 'array' then raise exception 'gecersiz_girdi'; end if;
  v_n := jsonb_array_length(v_rows);
  if v_n < 1 or v_n > 500 then raise exception 'gecersiz_girdi'; end if;

  -- G88 K3 — aidat_vade BİÇİMİ (zorunluluk kontrolü satır çözümlerinden
  -- SONRA, aşağıda): tarih 22007/22008 sızdırmaz (G21 üslubu AYNEN).
  if v_aidat_vade_text is not null then
    begin
      v_aidat_vade := v_aidat_vade_text::date;
    exception when invalid_datetime_format or datetime_field_overflow or invalid_text_representation then
      raise exception 'gecersiz_girdi';
    end;
  end if;

  -- G88 K3 — cari yıl (aidat eşleşmesi TEK kaynak: cari_egitim_yili) +
  -- özellik durumu (generate_invoices Kapı 3'ün İFADESİ AYNEN).
  v_cari_yil := public.cari_egitim_yili(v_org);
  v_aidat_ozellik_kapali := false;

  select count(*) > 1 into v_cok_kampuslu
  from locations where organization_id = v_org and is_active;

  -- G85 K4 — sınıfsız satırlar için kampüs seçimi: v_loc doğrulaması
  -- v_cok_kampuslu hesaplandıktan hemen SONRA, satır döngüsünden ÖNCE
  -- (döngü v_loc'u okur). Fail-closed: hem org'a ait+aktif hem ERİŞİLEBİLİR
  -- (current_location_ids) olmalı — aksi hâlde erişilemeyen kampüs
  -- sınıfsız satırlara SIZDIRILMAZ (import_children'ın (b) sınıf
  -- çözümündeki AYNI current_location_ids kısıtıyla tutarlı). Doğrulamadan
  -- SONRA tek kampüslü okulda YOK SAYILIR (K4 kararı — sessiz normalize).
  if v_loc is not null and (
    not exists (select 1 from locations where id = v_loc and organization_id = v_org and is_active)
    or not exists (select 1 from public.current_location_ids(v_org) as l(id) where l.id = v_loc)
  ) then
    raise exception 'gecersiz_girdi';
  end if;
  if not v_cok_kampuslu then
    v_loc := null;
  end if;

  -- ── Satır çözümleri (yazma YOK) ─────────────────────────────────────
  for v_row, v_idx in select value, ordinality from jsonb_array_elements(v_rows) with ordinality loop
    v_durum := 'yeni'; v_kod := null; v_uyari := null; v_mevcut_ad := null; v_class_id := null; v_birth := null; v_mevcut_id := null;
    v_servis_id := null; v_aidat_plan_id := null; v_row_loc := null;
    if coalesce(jsonb_typeof(v_row->'child'), '') <> 'object' or coalesce(jsonb_typeof(v_row->'guardians'), '') <> 'array' then
      raise exception 'gecersiz_girdi';   -- coalesce: anahtar yoksa jsonb_typeof NULL döner, NULL <> … NULL'a çöker (fail-closed)
    end if;
    v_first := trim(coalesce(v_row->'child'->>'first_name', ''));
    v_last := trim(coalesce(v_row->'child'->>'last_name', ''));
    v_birth_text := nullif(trim(coalesce(v_row->'child'->>'birth_date', '')), '');
    v_gender := nullif(trim(coalesce(v_row->'child'->>'gender', '')), '');
    v_class_ref := nullif(regexp_replace(trim(coalesce(v_row->'child'->>'class_ref', '')), '\s+', ' ', 'g'), '');
    v_guardians := v_row->'guardians';

    -- (a) alan biçimleri — iç RPC kapılarının erken aynası; tarih 22007/22008 sızdırmaz (G21 üslubu)
    if v_birth_text is not null then
      begin
        v_birth := v_birth_text::date;
      exception when invalid_datetime_format or datetime_field_overflow or invalid_text_representation then
        v_birth := null;
      end;
    end if;
    select count(*),
           count(*) filter (where coalesce((g->>'is_primary')::boolean, false)),
           count(*) filter (where coalesce((g->>'is_legal_representative')::boolean, false))
      into v_g_count, v_primary_count, v_legal_count
      from jsonb_array_elements(v_guardians) as g;
    if length(v_first) < 2 or length(v_last) < 2 or v_birth is null or v_birth > current_date
       or (v_gender is not null and v_gender not in ('female', 'male', 'unspecified'))
       or v_g_count < 1 or v_g_count > 2 or v_primary_count <> 1 or v_legal_count < 1
       or exists (
         select 1 from jsonb_array_elements(v_guardians) as g
         where length(trim(coalesce(g->>'full_name', ''))) < 3
            or length(regexp_replace(coalesce(g->>'phone', ''), '\D', '', 'g')) < 10
            or coalesce(g->>'relation', '') not in ('anne', 'baba', 'anneanne', 'babaanne', 'dede', 'diger'))
       or (v_g_count = 2 and regexp_replace(coalesce(v_guardians->0->>'phone', ''), '\D', '', 'g')
                           = regexp_replace(coalesce(v_guardians->1->>'phone', ''), '\D', '', 'g'))
    then
      v_durum := 'hata'; v_kod := 'gecersiz_girdi';
    end if;

    -- (b) sınıf çözümü: 'Ad' ya da 'Ad [yıl]'; erişilebilir kampüs (current_location_ids) — aksi "yok"
    if v_durum <> 'hata' and v_class_ref is not null then
      v_ref_match := regexp_match(v_class_ref, '^(.+) \[([^\]]+)\]$');
      if v_ref_match is null then
        v_ref_name := lower(v_class_ref); v_ref_year := null;
      else
        v_ref_name := lower(v_ref_match[1]); v_ref_year := v_ref_match[2];
      end if;
      select count(*), (array_agg(c.id))[1] into v_class_count, v_class_id
      from classes c
      where c.organization_id = v_org and c.deleted_at is null
        and lower(regexp_replace(trim(c.name), '\s+', ' ', 'g')) = v_ref_name
        and (v_ref_year is null or c.academic_year = v_ref_year)
        and c.location_id in (select public.current_location_ids(v_org));
      if v_class_count = 0 then
        v_durum := 'hata'; v_kod := 'sinif_bulunamadi'; v_class_id := null;
      elsif v_class_count > 1 then
        v_durum := 'hata'; v_kod := 'sinif_belirsiz'; v_class_id := null;
      end if;
    end if;

    -- (c) çok kampüslü okulda sınıfsız satır: kampüs sınıftan TÜRER ya da
    -- G85 K4 — v_loc ile VERİLİR (children.location_id NOT NULL). v_loc
    -- yalnız çok kampüslü okulda dolu kalır (yukarıdaki normalize).
    if v_durum <> 'hata' and v_class_id is null and v_cok_kampuslu and v_loc is null then
      v_durum := 'hata'; v_kod := 'kampus_gerekli';
    end if;

    -- G88 K2 — satırın çözülen kampüsü: servis eşleşmesinin NULL-güvenli
    -- karşılaştırması için önceden hesaplanır. Sınıf çözüldüyse sınıfın
    -- kampüsü; çözülmediyse (kampus_gerekli hata VERMEDİYSE) çok kampüslü
    -- okulda v_loc, tek kampüslü okulda org'un tek aktif lokasyonu — aşağıdaki
    -- INSERT'in 'location_id' türetimiyle (set_location_id_default trigger'ı
    -- devralır) AYNI mantık, yalnız burada servis sorgusu İÇİN önceden okunur.
    if v_durum <> 'hata' then
      if v_class_id is not null then
        select location_id into v_row_loc from classes where id = v_class_id;
      elsif v_cok_kampuslu then
        v_row_loc := v_loc;
      else
        select id into v_row_loc from locations
        where organization_id = v_org and is_active
        limit 1;
      end if;
    end if;

    -- (d) zaten kayıtlı (K2) / G85 K1 mevcut kaydı güncelleme: ad + soyad +
    -- doğum tarihi, harf duyarsız, silinmemiş — İLK eşleşen satır
    -- (created_at, id sırasıyla tekil; min(uuid) Postgres'te TANIMLI DEĞİL).
    if v_durum <> 'hata' then
      select c.id into v_mevcut_id from children c
      where c.organization_id = v_org and c.deleted_at is null
        and lower(trim(c.first_name)) = lower(v_first)
        and lower(trim(c.last_name)) = lower(v_last)
        and c.birth_date = v_birth
      order by c.created_at, c.id
      limit 1;

      if v_mevcut_id is not null then
        -- G85 K1 — erişilemeyen kampüsteki çocuk ASLA güncellenmez: aksi
        -- hâlde upsert_child_with_guardians'ın kendi lokasyon kapısı
        -- 'yetkisiz' fırlatıp hepsi-ya-hiç yazmanın TAMAMINI düşürür — bu
        -- yüzden erişilemeyen kampüsteki mevcut kayıt sessizce
        -- 'zaten_kayitli'ya düşer (K1 istenmese de etkisi YOK; K1 istense
        -- bile erişim kontrolü satırı ATLAR, hata FIRLATMAZ).
        if v_guncelle and exists (
          select 1 from children c2
          where c2.id = v_mevcut_id
            and c2.location_id in (select public.current_location_ids(v_org))
        ) then
          v_durum := 'guncellenecek';
        else
          v_durum := 'zaten_kayitli';
        end if;
      end if;
    end if;

    -- G88 K1/K2/K3 — servis/aidat ataması: YALNIZ 'yeni' (yeni çocuk)
    -- satırlarda çözülür; 'guncellenecek'/'zaten_kayitli' satırlarda İKİ
    -- ALAN DA YOK SAYILIR (K1/K2 — mevcut çocuğun servis/aidatı DEĞİŞMEZ).
    if v_durum = 'yeni' then
      if v_row->'child' ? 'servis_ref'
         and coalesce(jsonb_typeof(v_row->'child'->'servis_ref'), '') not in ('string', 'null') then
        v_durum := 'hata'; v_kod := 'gecersiz_girdi';
      elsif v_row->'child' ? 'aidat_plani_ref'
         and coalesce(jsonb_typeof(v_row->'child'->'aidat_plani_ref'), '') not in ('string', 'null') then
        v_durum := 'hata'; v_kod := 'gecersiz_girdi';
      else
        v_servis_ref := nullif(trim(coalesce(v_row->'child'->>'servis_ref', '')), '');
        v_aidat_ref := nullif(trim(coalesce(v_row->'child'->>'aidat_plani_ref', '')), '');

        if v_servis_ref is not null then
          select count(*), (array_agg(sr.id))[1] into v_servis_count, v_servis_id
          from service_routes sr
          where sr.organization_id = v_org and sr.active
            and lower(translate(sr.name, 'İIı', 'iii')) = lower(translate(v_servis_ref, 'İIı', 'iii'))
            and v_row_loc is not null and sr.location_id = v_row_loc;
          if v_servis_count <> 1 then
            v_durum := 'hata'; v_kod := 'gecersiz_servis'; v_servis_id := null;
          end if;
        end if;

        if v_durum = 'yeni' and v_aidat_ref is not null then
          select count(*), (array_agg(fp.id))[1] into v_aidat_count, v_aidat_plan_id
          from fee_plans fp
          where fp.organization_id = v_org and fp.is_active
            and fp.academic_year = v_cari_yil
            and lower(translate(fp.name, 'İIı', 'iii')) = lower(translate(v_aidat_ref, 'İIı', 'iii'));
          if v_aidat_count <> 1 then
            v_durum := 'hata'; v_kod := 'gecersiz_aidat_plani'; v_aidat_plan_id := null;
          end if;
        end if;
      end if;
    end if;

    -- (f) veli uyarısı: aynı normalize telefon, farklı ad → mevcut kayıt kullanılacak (kardeş tekilleştirme)
    if v_durum <> 'hata' then
      for v_g in select * from jsonb_array_elements(v_guardians) loop
        v_phone_norm := regexp_replace(coalesce(v_g->>'phone', ''), '\D', '', 'g');
        v_gname := null;
        select full_name into v_gname from guardians
        where organization_id = v_org and deleted_at is null
          and regexp_replace(phone, '\D', '', 'g') = v_phone_norm
        limit 1;
        if v_gname is not null and lower(trim(v_gname)) <> lower(trim(coalesce(v_g->>'full_name', ''))) then
          v_uyari := 'veli_adi_farkli';
          v_mevcut_ad := case when v_mevcut_ad is null then v_gname else v_mevcut_ad || ' / ' || v_gname end;
        end if;
      end loop;
    end if;

    if v_durum = 'yeni' then v_yeni := v_yeni + 1;
    elsif v_durum = 'zaten_kayitli' then v_atlanan := v_atlanan + 1;
    elsif v_durum = 'guncellenecek' then v_guncellenecek := v_guncellenecek + 1;
    else v_hatali := v_hatali + 1;
    end if;
    v_durumlar := v_durumlar || v_durum;
    v_class_ids := v_class_ids || v_class_id;   -- NULL öğe de eklenir; dizi uzunluğu = satır sayısı
    v_mevcut_ids := v_mevcut_ids || v_mevcut_id;   -- G85 K1 — NULL öğe de eklenir; dizi uzunluğu = satır sayısı
    v_servis_ids := v_servis_ids || v_servis_id;   -- G88 K1 — NULL öğe de eklenir; dizi uzunluğu = satır sayısı
    v_aidat_plan_ids := v_aidat_plan_ids || v_aidat_plan_id;   -- G88 K3 — NULL öğe de eklenir; dizi uzunluğu = satır sayısı
    v_keys := v_keys || (case when v_durum = 'hata' then null
      else lower(v_first) || '|' || lower(v_last) || '|' || v_birth::text end);
    v_sonuc := v_sonuc || jsonb_strip_nulls(jsonb_build_object(
      'index', case when (v_row->>'index') ~ '^[0-9]+$' then (v_row->>'index')::int else v_idx end,
      'durum', v_durum, 'kod', v_kod, 'class_id', v_class_id,
      'uyari', v_uyari, 'mevcut_veli_adi', v_mevcut_ad));
  end loop;

  -- (e) payload içi mükerrer — parse edilmiş tarihle, tüm satırlar çözüldükten sonra (Dalga A düşük bulgu c)
  for v_idx in 1..v_n loop
    if v_keys[v_idx] is not null and (select count(*) from unnest(v_keys) as k where k = v_keys[v_idx]) > 1 then
      if v_durumlar[v_idx] = 'yeni' then v_yeni := v_yeni - 1;
      elsif v_durumlar[v_idx] = 'guncellenecek' then v_guncellenecek := v_guncellenecek - 1;
      else v_atlanan := v_atlanan - 1;
      end if;
      v_hatali := v_hatali + 1;
      v_durumlar[v_idx] := 'hata';
      v_sonuc[v_idx] := v_sonuc[v_idx] || jsonb_build_object('durum', 'hata', 'kod', 'gecersiz_girdi');
    end if;
  end loop;

  -- G88 K3 — aidat_fatura: (e)'den SONRA, FİNAL v_durumlar'a göre sayılır
  -- (mükerrer nedeniyle 'hata'ya dönen bir satır aidat_fatura'ya SAYILMAZ).
  -- 'guncellenecek'/'zaten_kayitli' zaten yukarıda v_aidat_plan_ids[idx]
  -- NULL bırakıldığından ek bir filtre GEREKMEZ.
  for v_idx in 1..v_n loop
    if v_durumlar[v_idx] = 'yeni' and v_aidat_plan_ids[v_idx] is not null then
      v_aidat_fatura := v_aidat_fatura + 1;
    end if;
  end loop;
  if v_aidat_fatura > 0 and v_aidat_vade is null then
    raise exception 'gecersiz_girdi';
  end if;

  -- ── Kota (FOUND ile fail-closed; iç RPC'nin kalıbı) ────────────────
  select count(*) into v_aktif from children
  where organization_id = v_org and deleted_at is null and status = 'active';

  if v_dry then
    return jsonb_build_object(
      'dry_run', true, 'yeni', v_yeni, 'guncellenecek', v_guncellenecek, 'atlanan', v_atlanan, 'hatali', v_hatali,
      'kota', jsonb_build_object('limit', null, 'aktif', v_aktif, 'kalan', null),
      'cok_kampuslu', v_cok_kampuslu, 'satirlar', to_jsonb(v_sonuc),
      'aidat_fatura', v_aidat_fatura, 'aidat_ozellik_kapali', v_aidat_ozellik_kapali);
  end if;

  -- ── Yazma (hepsi ya hiç) ───────────────────────────────────────────
  if v_hatali > 0 or (v_yeni = 0 and v_guncellenecek = 0) then raise exception 'gecersiz_girdi'; end if;

  for v_row, v_idx in select value, ordinality from jsonb_array_elements(v_rows) with ordinality loop
    if v_durumlar[v_idx] = 'yeni' then
      v_new_child_id := public.upsert_child_with_guardians(jsonb_build_object(
        'organization_id', v_org,
        'child', jsonb_build_object(
          'first_name', trim(v_row->'child'->>'first_name'),
          'last_name', trim(v_row->'child'->>'last_name'),
          'birth_date', trim(v_row->'child'->>'birth_date'),
          'gender', nullif(trim(coalesce(v_row->'child'->>'gender', '')), ''),
          'class_id', v_class_ids[v_idx],
          -- G85 K4 — sınıfı çözülmemiş satırda (v_class_ids[v_idx] NULL)
          -- kampüs v_loc'tan; sınıfı çözülmüşse GÖNDERİLMEZ (kampüs
          -- sınıftan türer — upsert_child_with_guardians'ın CREATE dalı
          -- kuralı, burada EZİLMEZ).
          'location_id', case when v_class_ids[v_idx] is null then v_loc else null end,
          'status', 'active',
          'photo_consent', false),
        'guardians', (
          select jsonb_agg(jsonb_build_object(
            'full_name', trim(g->>'full_name'),
            'phone', trim(g->>'phone'),
            'email', nullif(trim(coalesce(g->>'email', '')), ''),
            'relation', g->>'relation',
            'is_primary', coalesce((g->>'is_primary')::boolean, false),
            'is_legal_representative', coalesce((g->>'is_legal_representative')::boolean, false),
            'can_pickup', true,
            'is_emergency_contact', false,
            'receives_notifications', true))
          from jsonb_array_elements(v_row->'guardians') as g)));

      -- G88 K2 — servis ataması: YALNIZ yeni çocuk, satırın çözdüğü rota varsa.
      if v_servis_ids[v_idx] is not null then
        update children set service_route_id = v_servis_ids[v_idx] where id = v_new_child_id;
        v_servis_atanan := v_servis_atanan + 1;
      end if;

      v_write_new_child_ids := v_write_new_child_ids || v_new_child_id;
      v_write_new_plan_ids := v_write_new_plan_ids || v_aidat_plan_ids[v_idx];   -- NULL olabilir (K3 grupları aşağıda filtreler)
      v_write_touched_child_ids := v_write_touched_child_ids || v_new_child_id;

      v_eklenen := v_eklenen + 1;
    elsif v_durumlar[v_idx] = 'guncellenecek' then
      -- G85 K1 — mevcut çocuğu upsert_child_with_guardians İLE DEĞİL
      -- doğrudan güncelleriz: o RPC'nin UPDATE dalı status/photo_consent'i
      -- KOŞULSUZ ezer ve gönderilmeyen veli bağlarını SİLER
      -- (20260909110000:357-372, :564-568) — içe aktarmanın "güncelle"
      -- niyeti YALNIZ sınıf + cinsiyet + eksik veli bağı; first_name/
      -- last_name/birth_date/status/photo_consent/special_education'a
      -- DOKUNULMAZ. G88 — servis_route_id/aidat de AYNI ilkeyle DOKUNULMAZ.
      update children set
        class_id = coalesce(v_class_ids[v_idx], class_id),
        gender = coalesce(nullif(nullif(trim(coalesce(v_row->'child'->>'gender', '')), ''), 'unspecified'), gender)
      where id = v_mevcut_ids[v_idx] and organization_id = v_org;

      for v_g in select * from jsonb_array_elements(v_row->'guardians') loop
        v_phone_norm := regexp_replace(coalesce(v_g->>'phone', ''), '\D', '', 'g');
        v_g_id := null;
        select id into v_g_id from guardians
        where organization_id = v_org and deleted_at is null
          and regexp_replace(phone, '\D', '', 'g') = v_phone_norm
        limit 1;
        if v_g_id is null then
          insert into guardians (organization_id, full_name, phone, email)
          values (v_org, trim(v_g->>'full_name'), trim(v_g->>'phone'), nullif(trim(coalesce(v_g->>'email', '')), ''))
          returning id into v_g_id;
        end if;
        -- is_primary MUTLAKA false: child_guardians_tek_birincil_idx
        -- tek-birincil unique index'i — mevcut birincil KORUNUR; mevcut
        -- bağlar SİLİNMEZ (on conflict do nothing: eksik bağ EKLENİR, var
        -- olan bağ DEĞİŞTİRİLMEZ).
        insert into child_guardians (
          organization_id, child_id, guardian_id, relation, is_primary, can_pickup,
          is_emergency_contact, is_legal_representative, receives_notifications
        ) values (
          v_org, v_mevcut_ids[v_idx], v_g_id, v_g->>'relation', false, true,
          false, coalesce((v_g->>'is_legal_representative')::boolean, false), true
        )
        on conflict (child_id, guardian_id) do nothing;
      end loop;

      v_write_touched_child_ids := v_write_touched_child_ids || v_mevcut_ids[v_idx];
      v_guncellenen := v_guncellenen + 1;
    end if;
  end loop;

  -- G88 K3 — aidat: plan başına GRUPLA, generate_invoices İÇ ÇAĞRI (özellik
  -- KAPALIYSA tamamen atlanır — hata DEĞİL, dry_run'da ÖNCEDEN bildirilmiş
  -- bir durum). `due_date` biçimi yukarıda ZATEN doğrulandı (v_aidat_vade).
  if not v_aidat_ozellik_kapali then
    for v_plan_group in
      select distinct pid from unnest(v_write_new_plan_ids) as pid where pid is not null
    loop
      select array_agg(v_write_new_child_ids[i] order by i) into v_group_child_ids
      from generate_subscripts(v_write_new_plan_ids, 1) as i
      where v_write_new_plan_ids[i] = v_plan_group;

      v_gen_result := public.generate_invoices(jsonb_build_object(
        'organization_id', v_org,
        'fee_plan_id', v_plan_group,
        'due_date', v_aidat_vade_text,
        'child_ids', to_jsonb(v_group_child_ids)));

      v_fatura_uretilen := v_fatura_uretilen + coalesce((v_gen_result->>'created')::int, 0);
    end loop;
  end if;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (v_org, auth.uid(), 'child.imported', 'organization', v_org,
          jsonb_build_object('eklenen', v_eklenen, 'guncellenen', v_guncellenen, 'atlanan', v_atlanan, 'satir', v_n,
                              'fatura_uretilen', v_fatura_uretilen, 'servis_atanan', v_servis_atanan));

  return jsonb_build_object('dry_run', false, 'eklenen', v_eklenen, 'guncellenen', v_guncellenen, 'atlanan', v_atlanan,
                              'fatura_uretilen', v_fatura_uretilen, 'servis_atanan', v_servis_atanan);
end;
$function$;

-- 7/8 log_organization_export — çıkan: "KAPI 2: mfa_gerekli" yorumu, koşul bloğu (4 satır) ve bitişik boş satır.
CREATE OR REPLACE FUNCTION public.log_organization_export(p jsonb)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_org uuid;
  v_paketler text[];
  v_hassas jsonb;
  v_tckn_j jsonb;
  v_saglik_j jsonb;
  v_tckn boolean;
  v_saglik boolean;
begin
  begin
    v_org := nullif(p->>'organization_id', '')::uuid;
  exception when invalid_text_representation then
    raise exception 'gecersiz_girdi';
  end;

  if v_org is null then
    raise exception 'gecersiz_girdi';
  end if;

  -- KAPI 1: yalnız owner (org.audit ile aynı rol kümesi, spec §1 K2).
  if public.current_role(v_org) is distinct from 'owner' then
    raise exception 'yetkisiz';
  end if;

  -- KAPI 3: gecersiz_girdi — üye olmayan çağırana girdi-şekli oracle'ı
  -- verilmemesi için `paketler`/`hassas` doğrulamasının TAMAMI KAPI 1/2'den
  -- SONRA yapılır. Kapalı küme (10 ad), `NOT IN (select …)` KULLANILMAZ
  -- (Aşama 7 NULL tuzağı dersi) — `<> all (array[...])` NULL içermeyen
  -- sabit bir dizi ile karşılaştırır.
  --
  -- `paketler`: (a) anahtar yok ya da dizi değil → gecersiz_girdi
  -- (`coalesce(jsonb_typeof(...), '')` — anahtar YOKSA `jsonb_typeof` SQL
  -- NULL döner ve çıplak `<>` de NULL olur, mevcut `if` sessizce geçerdi;
  -- `coalesce` bu deliği kapatır). (b) herhangi bir eleman dize değilse
  -- (ör. JSON `null`, sayı, nesne) → gecersiz_girdi (aksi halde
  -- `jsonb_array_elements_text` `null` elemanda SQL NULL üretir, `<> all`
  -- NULL'a düşer ve kapı sessizce açılırdı — `{"paketler":[null]}` bu
  -- yüzden eskiden GEÇİYORDU). (c) boş dizi → gecersiz_girdi. (d) katalog
  -- dışı ad (boş dize `''` dahil) → gecersiz_girdi.
  if coalesce(jsonb_typeof(p->'paketler'), '') <> 'array' then
    raise exception 'gecersiz_girdi';
  end if;

  if exists (
    select 1 from jsonb_array_elements(p->'paketler') e
    where jsonb_typeof(e) <> 'string'
  ) then
    raise exception 'gecersiz_girdi';
  end if;

  v_paketler := array(select jsonb_array_elements_text(p->'paketler'));

  if array_length(v_paketler, 1) is null then
    raise exception 'gecersiz_girdi';
  end if;

  if exists (
    select 1 from unnest(v_paketler) x(ad)
    where x.ad is null or x.ad <> all (array[
      'ogrenciler', 'veliler', 'siniflar', 'personel', 'yoklama', 'mali',
      'servis', 'kayit_kura', 'iletisim', 'kvkk'
    ])
  ) then
    raise exception 'gecersiz_girdi';
  end if;

  -- `hassas`: anahtar yok ya da JSON `null` → iki bayrak da `false`, HATA
  -- YOK. Nesne DEĞİLSE (dizi/dize/sayı/boolean) → gecersiz_girdi.
  -- `tckn`/`saglik` alanlarının HER BİRİ: yok ya da JSON `null` → `false`;
  -- `boolean` → değerin kendisi (tip doğrulandıktan SONRA cast edilir,
  -- 22P02 çağırana ASLA sızmaz); başka her tip (ör. `"evet"`, `1`) →
  -- gecersiz_girdi.
  v_hassas := p->'hassas';

  if v_hassas is null or jsonb_typeof(v_hassas) = 'null' then
    v_tckn := false;
    v_saglik := false;
  else
    if jsonb_typeof(v_hassas) <> 'object' then
      raise exception 'gecersiz_girdi';
    end if;

    v_tckn_j := v_hassas->'tckn';
    if v_tckn_j is null or jsonb_typeof(v_tckn_j) = 'null' then
      v_tckn := false;
    elsif jsonb_typeof(v_tckn_j) = 'boolean' then
      v_tckn := (v_hassas->>'tckn')::boolean;
    else
      raise exception 'gecersiz_girdi';
    end if;

    v_saglik_j := v_hassas->'saglik';
    if v_saglik_j is null or jsonb_typeof(v_saglik_j) = 'null' then
      v_saglik := false;
    elsif jsonb_typeof(v_saglik_j) = 'boolean' then
      v_saglik := (v_hassas->>'saglik')::boolean;
    else
      raise exception 'gecersiz_girdi';
    end if;
  end if;

  -- KAPI 4: audit — SÖZLEŞME 4 (a). Serbest metin/PII diff'e YAZILMAZ.
  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (v_org, auth.uid(), 'data.exported', 'organization', v_org,
    jsonb_build_object(
      'paketler', to_jsonb(v_paketler),
      'hassas', jsonb_build_object('tckn', v_tckn, 'saglik', v_saglik)
    ));
end;
$function$;

-- 8/8 soft_delete_guardian — çıkan: aal2 kapısı yorumu (1 satır) ve koşul bloğu (4 satır).
CREATE OR REPLACE FUNCTION public.soft_delete_guardian(p_org uuid, p_guardian_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_id uuid;
begin
  if p_org is null or p_guardian_id is null then raise exception 'gecersiz_girdi'; end if;

  -- Rol kapısı — soft_delete_child ile AYNI izin (child.create = owner/admin).
  if not public.role_can(coalesce(public.current_role(p_org), ''), 'child.create') then
    raise exception 'yetkisiz';
  end if;

  select g.id into v_id from guardians g
   where g.id = p_guardian_id and g.organization_id = p_org and g.deleted_at is null
   for update;
  if not found then raise exception 'bulunamadi'; end if;

  -- BAĞSIZLIK ön koşulu: silinmemiş bir çocuğa bağı olan veli silinemez
  -- (check_guardian_invariants deleted_at'e bakmaz; bağ önce çocuk formundan
  -- kaldırılır — dosya başlığı yorumu).
  if exists (
    select 1 from child_guardians cg
      join children ch on ch.id = cg.child_id
     where cg.guardian_id = p_guardian_id and ch.deleted_at is null
  ) then
    raise exception 'veli_bagli';
  end if;

  update guardians set deleted_at = now() where id = v_id;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (p_org, auth.uid(), 'guardian.deleted', 'guardian', v_id, '{}'::jsonb);
end;
$function$;

-- ── 2. Düşen on bir işlev ──────────────────────────────────────────────────────────────────────────────────────

drop function public.accept_invitation(text);
drop function public.cancel_staff_invitation(uuid);
drop function public.create_parent_invitation(uuid, uuid);
drop function public.create_parent_invitations_bulk(uuid, uuid[]);
drop function public.create_staff_invitation(uuid, text, text);
drop function public.get_invitation_preview(text);
drop function public.resend_parent_invitation(uuid, uuid);
drop function public.resend_staff_invitation(uuid);
drop function public.set_member_status(uuid, text);
drop function public.change_member_role(uuid, text);
drop function public.mfa_dogrulanmis_faktor_var();

-- ── 3. invitations tablosu ─────────────────────────────────────────────────────────────────────────────────────

drop table public.invitations cascade;

-- ── 4. organization_members.invited_by ─────────────────────────────────────────────────────────────────────────

alter table public.organization_members drop column invited_by;
