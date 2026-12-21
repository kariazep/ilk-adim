-- auth / storage / realtime NESNE ACL'leri (tablo, dizi, işlev) — gömülü PostgreSQL'de TAKLİT
-- (elle yazılır; değişmezler dev yığınından ölçülmüştür). 04-sahiplik.sql'den SONRA koşar:
-- nesne sahipliği ve şema ACL'leri orada kurulur, bu dosya nesnelerin KENDİ ACL'lerini kurar.
-- Geri alma: yalnız deneme kümesi için; `node arac/goc.mjs sifirla` kümeyi baştan kurar.
-- Dosya tekrar koşulabilir (idempotent): her koşuda ACL'ler aşağıdaki hedeften yeniden türetilir.
--
-- Neden gerekli: pg_dump `--no-privileges` ile alındığı için dökümdeki 41 tablo / dizi ve 22
-- işlevin ACL'i gömülüde boştur (NULL: yalnız sahip erişir; işlevlerde PUBLIC EXECUTE). Dev'de
-- ise storage.objects üzerinde authenticated / anon / service_role, realtime.messages üzerinde
-- API rolleri vb. hak sahibidir. pgTAP testleri ve ürünün storage kullanımı bu haklara dayanır
-- (ölçülen belirti: `permission denied for table objects`, SQLSTATE 42501).
--
-- Kaynak: dev yığınının (supabase_db_anaokulu) 2026-11-09 ölçümü. `node arac/goc.mjs parite`
-- çıktısındaki nesneAcl kümesinin yalnizDev satırları (olcum/d2-veritabani.json, parite bölümü)
-- aşağıdaki değişmezlerle birebir aynıdır. Bu dosya uygulandıktan sonra o küme iki yönde de
-- boş olmalıdır.
--
-- Sıra neden önemli: parite relacl / proacl METNİNİ karşılaştırır ve aclitem dizisinin sırası,
-- hakların verildiği sıradır (yeni öğe sona eklenir). Dev'de sıra nesneden nesneye değişir
-- (ör. auth.users: sahip, dashboard_user, postgres; auth.identities: postgres, sahip,
-- dashboard_user; auth.jwt: PUBLIC, postgres, sahip, dashboard_user; storage.buckets_vectors:
-- anon, authenticated'dan önce). Düz sırayla GRANT yazmak yetmez; bu yüzden her nesne önce boş
-- ACL'e indirilir, sonra öğeler hedef sırasıyla verilir.
--
-- Yöntem (nesne başına):
--   (a) iptal kümesi = sahip + hedefteki roller + mevcut ACL'deki roller (NULL ise varsayılan
--       ACL) + işlevse PUBLIC; hepsinden `revoke all ... cascade` (ACL `{}` olur);
--   (b) hedef aclitem'ler sırayla verilir: seçeneksiz haklar tek `grant`, `with grant option`
--       olanlar ayrı `grant` (aynı öğe yerinde güncellenir, sıra değişmez);
--   (c) sonda relacl / proacl metni hedefle karşılaştırılır; farkta nesne adıyla hata verilir.
-- Dosya tek işlemde koşar (goc.mjs --single-transaction kullanır): hata her şeyi geri alır.
-- Süper kullanıcının GRANT'ında veren rol nesne sahibi olarak yazılır (dev'deki gibi); hedefte
-- veren rol sahipten farklıysa dosya hata verir (dev'de böyle bir öğe yoktur).
--
-- Dokunulmayanlar: storage işlevleri (20) ve storage.migrations. Dev'de ACL'leri NULL'dır;
-- REVOKE onları `{}` yapar ve pariteyi bozardı.
--
-- realtime.messages bölümleri (messages_YYYY_MM_DD) adları tarihle değiştiği için listede yoktur;
-- pg_inherits ile bulunur ve dev'de ölçülen kalıpla kurulur: sahip tam, postgres `a*r*wdDxtm`,
-- dashboard_user tam. Sonradan eklenen bölümler de bir sonraki koşuda kapsanır.

do $$
declare
  nesne record;
  rol_no oid;
  hedef_oge aclitem;
  hedef_sn bigint;
  alici_no oid;
  verici_no oid;
  duz_haklar text;
  secenekli_haklar text;
  rol_adi text;
  bulunan_acl text;
  sayi integer := 0;
begin
  for nesne in
    with hedefler (tur, sema, ad, hedef) as (
      values
      ('r', 'auth', 'audit_log_entries', '{supabase_auth_admin=arwdDxtm/supabase_auth_admin,dashboard_user=arwdDxtm/supabase_auth_admin,postgres=ar*wdDxtm/supabase_auth_admin}'::aclitem[]),
      ('r', 'auth', 'custom_oauth_providers', '{postgres=arwdDxtm/supabase_auth_admin,supabase_auth_admin=arwdDxtm/supabase_auth_admin,dashboard_user=arwdDxtm/supabase_auth_admin}'::aclitem[]),
      ('f', 'auth', 'email', '{=X/supabase_auth_admin,supabase_auth_admin=X/supabase_auth_admin,dashboard_user=X/supabase_auth_admin}'::aclitem[]),
      ('r', 'auth', 'flow_state', '{postgres=ar*wdDxtm/supabase_auth_admin,supabase_auth_admin=arwdDxtm/supabase_auth_admin,dashboard_user=arwdDxtm/supabase_auth_admin}'::aclitem[]),
      ('r', 'auth', 'identities', '{postgres=ar*wdDxtm/supabase_auth_admin,supabase_auth_admin=arwdDxtm/supabase_auth_admin,dashboard_user=arwdDxtm/supabase_auth_admin}'::aclitem[]),
      ('r', 'auth', 'instances', '{supabase_auth_admin=arwdDxtm/supabase_auth_admin,dashboard_user=arwdDxtm/supabase_auth_admin,postgres=ar*wdDxtm/supabase_auth_admin}'::aclitem[]),
      ('f', 'auth', 'jwt', '{=X/supabase_auth_admin,postgres=X/supabase_auth_admin,supabase_auth_admin=X/supabase_auth_admin,dashboard_user=X/supabase_auth_admin}'::aclitem[]),
      ('r', 'auth', 'mfa_amr_claims', '{postgres=ar*wdDxtm/supabase_auth_admin,supabase_auth_admin=arwdDxtm/supabase_auth_admin,dashboard_user=arwdDxtm/supabase_auth_admin}'::aclitem[]),
      ('r', 'auth', 'mfa_challenges', '{postgres=ar*wdDxtm/supabase_auth_admin,supabase_auth_admin=arwdDxtm/supabase_auth_admin,dashboard_user=arwdDxtm/supabase_auth_admin}'::aclitem[]),
      ('r', 'auth', 'mfa_factors', '{postgres=ar*wdDxtm/supabase_auth_admin,supabase_auth_admin=arwdDxtm/supabase_auth_admin,dashboard_user=arwdDxtm/supabase_auth_admin}'::aclitem[]),
      ('r', 'auth', 'mfa_recovery_code_sets', '{postgres=arwdDxtm/supabase_auth_admin,supabase_auth_admin=arwdDxtm/supabase_auth_admin,dashboard_user=arwdDxtm/supabase_auth_admin}'::aclitem[]),
      ('r', 'auth', 'mfa_recovery_codes', '{postgres=arwdDxtm/supabase_auth_admin,supabase_auth_admin=arwdDxtm/supabase_auth_admin,dashboard_user=arwdDxtm/supabase_auth_admin}'::aclitem[]),
      ('r', 'auth', 'oauth_authorizations', '{postgres=arwdDxtm/supabase_auth_admin,supabase_auth_admin=arwdDxtm/supabase_auth_admin,dashboard_user=arwdDxtm/supabase_auth_admin}'::aclitem[]),
      ('r', 'auth', 'oauth_client_states', '{postgres=arwdDxtm/supabase_auth_admin,supabase_auth_admin=arwdDxtm/supabase_auth_admin,dashboard_user=arwdDxtm/supabase_auth_admin}'::aclitem[]),
      ('r', 'auth', 'oauth_clients', '{postgres=arwdDxtm/supabase_auth_admin,supabase_auth_admin=arwdDxtm/supabase_auth_admin,dashboard_user=arwdDxtm/supabase_auth_admin}'::aclitem[]),
      ('r', 'auth', 'oauth_consents', '{postgres=arwdDxtm/supabase_auth_admin,supabase_auth_admin=arwdDxtm/supabase_auth_admin,dashboard_user=arwdDxtm/supabase_auth_admin}'::aclitem[]),
      ('r', 'auth', 'one_time_tokens', '{postgres=ar*wdDxtm/supabase_auth_admin,supabase_auth_admin=arwdDxtm/supabase_auth_admin,dashboard_user=arwdDxtm/supabase_auth_admin}'::aclitem[]),
      ('r', 'auth', 'refresh_tokens', '{supabase_auth_admin=arwdDxtm/supabase_auth_admin,dashboard_user=arwdDxtm/supabase_auth_admin,postgres=ar*wdDxtm/supabase_auth_admin}'::aclitem[]),
      ('S', 'auth', 'refresh_tokens_id_seq', '{supabase_auth_admin=rwU/supabase_auth_admin,dashboard_user=rwU/supabase_auth_admin,postgres=rwU/supabase_auth_admin}'::aclitem[]),
      ('f', 'auth', 'role', '{=X/supabase_auth_admin,supabase_auth_admin=X/supabase_auth_admin,dashboard_user=X/supabase_auth_admin}'::aclitem[]),
      ('r', 'auth', 'saml_providers', '{postgres=ar*wdDxtm/supabase_auth_admin,supabase_auth_admin=arwdDxtm/supabase_auth_admin,dashboard_user=arwdDxtm/supabase_auth_admin}'::aclitem[]),
      ('r', 'auth', 'saml_relay_states', '{postgres=ar*wdDxtm/supabase_auth_admin,supabase_auth_admin=arwdDxtm/supabase_auth_admin,dashboard_user=arwdDxtm/supabase_auth_admin}'::aclitem[]),
      ('r', 'auth', 'schema_migrations', '{supabase_auth_admin=arwdDxtm/supabase_auth_admin,postgres=r*/supabase_auth_admin}'::aclitem[]),
      ('r', 'auth', 'scim_tokens', '{postgres=arwdDxtm/supabase_auth_admin,supabase_auth_admin=arwdDxtm/supabase_auth_admin,dashboard_user=arwdDxtm/supabase_auth_admin}'::aclitem[]),
      ('r', 'auth', 'scim_users', '{postgres=arwdDxtm/supabase_auth_admin,supabase_auth_admin=arwdDxtm/supabase_auth_admin,dashboard_user=arwdDxtm/supabase_auth_admin}'::aclitem[]),
      ('r', 'auth', 'sessions', '{postgres=ar*wdDxtm/supabase_auth_admin,supabase_auth_admin=arwdDxtm/supabase_auth_admin,dashboard_user=arwdDxtm/supabase_auth_admin}'::aclitem[]),
      ('r', 'auth', 'sso_domains', '{postgres=ar*wdDxtm/supabase_auth_admin,supabase_auth_admin=arwdDxtm/supabase_auth_admin,dashboard_user=arwdDxtm/supabase_auth_admin}'::aclitem[]),
      ('r', 'auth', 'sso_providers', '{postgres=ar*wdDxtm/supabase_auth_admin,supabase_auth_admin=arwdDxtm/supabase_auth_admin,dashboard_user=arwdDxtm/supabase_auth_admin}'::aclitem[]),
      ('f', 'auth', 'uid', '{=X/supabase_auth_admin,supabase_auth_admin=X/supabase_auth_admin,dashboard_user=X/supabase_auth_admin}'::aclitem[]),
      ('r', 'auth', 'users', '{supabase_auth_admin=arwdDxtm/supabase_auth_admin,dashboard_user=arwdDxtm/supabase_auth_admin,postgres=ar*wdDxtm/supabase_auth_admin}'::aclitem[]),
      ('r', 'auth', 'webauthn_challenges', '{postgres=arwdDxtm/supabase_auth_admin,supabase_auth_admin=arwdDxtm/supabase_auth_admin,dashboard_user=arwdDxtm/supabase_auth_admin}'::aclitem[]),
      ('r', 'auth', 'webauthn_credentials', '{postgres=arwdDxtm/supabase_auth_admin,supabase_auth_admin=arwdDxtm/supabase_auth_admin,dashboard_user=arwdDxtm/supabase_auth_admin}'::aclitem[]),
      ('f', 'realtime', 'apply_rls', '{=X/supabase_realtime_admin,supabase_realtime_admin=X/supabase_realtime_admin,postgres=X/supabase_realtime_admin,dashboard_user=X/supabase_realtime_admin,anon=X/supabase_realtime_admin,authenticated=X/supabase_realtime_admin,service_role=X/supabase_realtime_admin}'::aclitem[]),
      ('f', 'realtime', 'authorize', '{=X/supabase_realtime_admin,supabase_realtime_admin=X/supabase_realtime_admin,postgres=X/supabase_realtime_admin,dashboard_user=X/supabase_realtime_admin}'::aclitem[]),
      ('f', 'realtime', 'broadcast_changes', '{=X/supabase_realtime_admin,supabase_realtime_admin=X/supabase_realtime_admin,postgres=X/supabase_realtime_admin,dashboard_user=X/supabase_realtime_admin}'::aclitem[]),
      ('f', 'realtime', 'build_prepared_statement_sql', '{=X/supabase_realtime_admin,supabase_realtime_admin=X/supabase_realtime_admin,postgres=X/supabase_realtime_admin,dashboard_user=X/supabase_realtime_admin,anon=X/supabase_realtime_admin,authenticated=X/supabase_realtime_admin,service_role=X/supabase_realtime_admin}'::aclitem[]),
      ('f', 'realtime', 'cast', '{=X/supabase_realtime_admin,supabase_realtime_admin=X/supabase_realtime_admin,postgres=X/supabase_realtime_admin,dashboard_user=X/supabase_realtime_admin,anon=X/supabase_realtime_admin,authenticated=X/supabase_realtime_admin,service_role=X/supabase_realtime_admin}'::aclitem[]),
      ('f', 'realtime', 'check_equality_op', '{=X/supabase_realtime_admin,supabase_realtime_admin=X/supabase_realtime_admin,postgres=X/supabase_realtime_admin,dashboard_user=X/supabase_realtime_admin,anon=X/supabase_realtime_admin,authenticated=X/supabase_realtime_admin,service_role=X/supabase_realtime_admin}'::aclitem[]),
      ('f', 'realtime', 'is_visible_through_filters', '{=X/supabase_realtime_admin,supabase_realtime_admin=X/supabase_realtime_admin,postgres=X/supabase_realtime_admin,dashboard_user=X/supabase_realtime_admin,anon=X/supabase_realtime_admin,authenticated=X/supabase_realtime_admin,service_role=X/supabase_realtime_admin}'::aclitem[]),
      ('f', 'realtime', 'list_changes', '{=X/supabase_realtime_admin,supabase_realtime_admin=X/supabase_realtime_admin,postgres=X/supabase_realtime_admin,dashboard_user=X/supabase_realtime_admin}'::aclitem[]),
      ('f', 'realtime', 'list_changes_sync', '{=X/supabase_realtime_admin,supabase_realtime_admin=X/supabase_realtime_admin,postgres=X/supabase_realtime_admin,dashboard_user=X/supabase_realtime_admin}'::aclitem[]),
      ('p', 'realtime', 'messages', '{supabase_realtime_admin=arwdDxtm/supabase_realtime_admin,postgres=a*r*wdDxtm/supabase_realtime_admin,dashboard_user=arwdDxtm/supabase_realtime_admin,anon=arw/supabase_realtime_admin,authenticated=arw/supabase_realtime_admin,service_role=arw/supabase_realtime_admin}'::aclitem[]),
      ('f', 'realtime', 'quote_wal2json', '{=X/supabase_realtime_admin,supabase_realtime_admin=X/supabase_realtime_admin,postgres=X/supabase_realtime_admin,dashboard_user=X/supabase_realtime_admin,anon=X/supabase_realtime_admin,authenticated=X/supabase_realtime_admin,service_role=X/supabase_realtime_admin}'::aclitem[]),
      ('r', 'realtime', 'schema_migrations', '{supabase_admin=arwdDxtm/supabase_admin,postgres=arwdDxtm/supabase_admin,dashboard_user=arwdDxtm/supabase_admin}'::aclitem[]),
      ('f', 'realtime', 'send', '{=X/supabase_realtime_admin,supabase_realtime_admin=X/supabase_realtime_admin,postgres=X/supabase_realtime_admin,dashboard_user=X/supabase_realtime_admin}'::aclitem[]),
      ('f', 'realtime', 'send_binary', '{=X/supabase_realtime_admin,supabase_realtime_admin=X/supabase_realtime_admin,postgres=X/supabase_realtime_admin,dashboard_user=X/supabase_realtime_admin}'::aclitem[]),
      ('f', 'realtime', 'settled_changes', '{=X/supabase_realtime_admin,supabase_realtime_admin=X/supabase_realtime_admin,postgres=X/supabase_realtime_admin,dashboard_user=X/supabase_realtime_admin}'::aclitem[]),
      ('r', 'realtime', 'subscription', '{supabase_realtime_admin=arwdDxtm/supabase_realtime_admin,postgres=arwdDxtm/supabase_realtime_admin,dashboard_user=arwdDxtm/supabase_realtime_admin,anon=r/supabase_realtime_admin,authenticated=r/supabase_realtime_admin,service_role=r/supabase_realtime_admin}'::aclitem[]),
      ('f', 'realtime', 'subscription_check_filters', '{=X/supabase_realtime_admin,supabase_realtime_admin=X/supabase_realtime_admin,postgres=X/supabase_realtime_admin,dashboard_user=X/supabase_realtime_admin,anon=X/supabase_realtime_admin,authenticated=X/supabase_realtime_admin,service_role=X/supabase_realtime_admin}'::aclitem[]),
      ('S', 'realtime', 'subscription_id_seq', '{supabase_realtime_admin=rwU/supabase_realtime_admin,postgres=rwU/supabase_realtime_admin,dashboard_user=rwU/supabase_realtime_admin,anon=U/supabase_realtime_admin,authenticated=U/supabase_realtime_admin,service_role=U/supabase_realtime_admin}'::aclitem[]),
      ('f', 'realtime', 'to_regrole', '{=X/supabase_realtime_admin,supabase_realtime_admin=X/supabase_realtime_admin,postgres=X/supabase_realtime_admin,dashboard_user=X/supabase_realtime_admin,anon=X/supabase_realtime_admin,authenticated=X/supabase_realtime_admin,service_role=X/supabase_realtime_admin}'::aclitem[]),
      ('f', 'realtime', 'topic', '{=X/supabase_realtime_admin,supabase_realtime_admin=X/supabase_realtime_admin,postgres=X/supabase_realtime_admin,dashboard_user=X/supabase_realtime_admin}'::aclitem[]),
      ('f', 'realtime', 'wal2json_escape_identifier', '{=X/supabase_realtime_admin,supabase_realtime_admin=X/supabase_realtime_admin,postgres=X/supabase_realtime_admin,dashboard_user=X/supabase_realtime_admin}'::aclitem[]),
      ('r', 'storage', 'buckets', '{supabase_storage_admin=arwdDxtm/supabase_storage_admin,postgres=a*r*w*d*D*x*t*m*/supabase_storage_admin,service_role=arwdDxtm/supabase_storage_admin,authenticated=arwd/supabase_storage_admin,anon=arwd/supabase_storage_admin}'::aclitem[]),
      ('r', 'storage', 'buckets_analytics', '{supabase_storage_admin=arwdDxtm/supabase_storage_admin,service_role=arwdDxtm/supabase_storage_admin,authenticated=arwd/supabase_storage_admin,anon=arwd/supabase_storage_admin}'::aclitem[]),
      ('r', 'storage', 'buckets_vectors', '{supabase_storage_admin=arwdDxtm/supabase_storage_admin,service_role=r/supabase_storage_admin,anon=r/supabase_storage_admin,authenticated=r/supabase_storage_admin}'::aclitem[]),
      ('r', 'storage', 'iceberg_namespaces', '{supabase_storage_admin=arwdDxtm/supabase_storage_admin,service_role=arwdDxtm/supabase_storage_admin,authenticated=r/supabase_storage_admin,anon=r/supabase_storage_admin}'::aclitem[]),
      ('r', 'storage', 'iceberg_tables', '{supabase_storage_admin=arwdDxtm/supabase_storage_admin,service_role=arwdDxtm/supabase_storage_admin,authenticated=r/supabase_storage_admin,anon=r/supabase_storage_admin}'::aclitem[]),
      ('r', 'storage', 'objects', '{supabase_storage_admin=arwdDxtm/supabase_storage_admin,postgres=a*r*w*d*D*x*t*m*/supabase_storage_admin,service_role=arwdDxtm/supabase_storage_admin,authenticated=arwd/supabase_storage_admin,anon=arwd/supabase_storage_admin}'::aclitem[]),
      ('r', 'storage', 's3_multipart_uploads', '{supabase_storage_admin=arwdDxtm/supabase_storage_admin,service_role=arwdDxtm/supabase_storage_admin,authenticated=r/supabase_storage_admin,anon=r/supabase_storage_admin}'::aclitem[]),
      ('r', 'storage', 's3_multipart_uploads_parts', '{supabase_storage_admin=arwdDxtm/supabase_storage_admin,service_role=arwdDxtm/supabase_storage_admin,authenticated=r/supabase_storage_admin,anon=r/supabase_storage_admin}'::aclitem[]),
      ('r', 'storage', 'vector_indexes', '{supabase_storage_admin=arwdDxtm/supabase_storage_admin,service_role=r/supabase_storage_admin,anon=r/supabase_storage_admin,authenticated=r/supabase_storage_admin}'::aclitem[])
    ),
    nesneler as (
      -- tablo, bölümlü üst tablo ve dizi
      select case h.tur when 'S' then 'SEQUENCE' else 'TABLE' end as anahtar,
             c.oid as nesne_oid,
             format('%I.%I', h.sema, h.ad) as ad_tam,
             c.relowner as sahip,
             c.relacl as mevcut,
             case h.tur when 'S' then 's' else 'r' end::"char" as varsayilan_tur,
             h.hedef as hedef_acl
        from hedefler h
        left join pg_namespace s on s.nspname = h.sema
        left join pg_class c on c.relnamespace = s.oid and c.relname = h.ad and c.relkind::text = h.tur
       where h.tur <> 'f'
      union all
      -- işlev (aynı adlı aşırı yüklemelerin hepsi aynı hedefi alır)
      select 'FUNCTION',
             p.oid,
             coalesce(p.oid::regprocedure::text, format('%I.%I', h.sema, h.ad)),
             p.proowner,
             p.proacl,
             'f'::"char",
             h.hedef
        from hedefler h
        left join pg_namespace s on s.nspname = h.sema
        left join pg_proc p on p.pronamespace = s.oid and p.proname = h.ad
       where h.tur = 'f'
      union all
      -- realtime.messages'ın günlük bölümleri (dev'de ölçülen kalıp)
      select 'TABLE',
             c.oid,
             format('%I.%I', s.nspname, c.relname),
             c.relowner,
             c.relacl,
             'r'::"char",
             format('{%1$s=arwdDxtm/%1$s,postgres=a*r*wdDxtm/%1$s,dashboard_user=arwdDxtm/%1$s}', pg_get_userbyid(c.relowner))::aclitem[]
        from pg_inherits i
        join pg_class c on c.oid = i.inhrelid
        join pg_namespace s on s.oid = c.relnamespace
       where i.inhparent = 'realtime.messages'::regclass
    )
    select * from nesneler order by ad_tam
  loop
    if nesne.nesne_oid is null then
      raise exception 'taklit/05-acl: hedef nesne gömülü kümede yok: %', nesne.ad_tam;
    end if;

    -- (a) iptal kümesi: ACL boşaltılır.
    for rol_no in
      select distinct k.g
        from (
          select nesne.sahip as g
          union all
          select e.grantee from aclexplode(nesne.hedef_acl) e
          union all
          select e.grantee from aclexplode(coalesce(nesne.mevcut, acldefault(nesne.varsayilan_tur, nesne.sahip))) e
          union all
          select 0::oid where nesne.anahtar = 'FUNCTION'
        ) k
    loop
      execute format(
        'revoke all on %s %s from %s cascade',
        nesne.anahtar,
        nesne.ad_tam,
        case when rol_no = 0 then 'public' else quote_ident(pg_get_userbyid(rol_no)) end
      );
    end loop;

    -- (b) hedef öğeler hedef sırasıyla verilir.
    for hedef_oge, hedef_sn in
      select u.oge, u.sn
        from unnest(nesne.hedef_acl) with ordinality as u (oge, sn)
       order by u.sn
    loop
      select (array_agg(e.grantee))[1],
             (array_agg(e.grantor))[1],
             string_agg(e.privilege_type, ', ' order by e.privilege_type) filter (where not e.is_grantable),
             string_agg(e.privilege_type, ', ' order by e.privilege_type) filter (where e.is_grantable)
        into alici_no, verici_no, duz_haklar, secenekli_haklar
        from aclexplode(array[hedef_oge]) e;

      if verici_no <> nesne.sahip then
        raise exception 'taklit/05-acl: % için aclitem veren rol (%) nesne sahibinden (%) farklı',
          nesne.ad_tam, pg_get_userbyid(verici_no), pg_get_userbyid(nesne.sahip);
      end if;

      rol_adi := case when alici_no = 0 then 'public' else quote_ident(pg_get_userbyid(alici_no)) end;
      if duz_haklar is not null then
        execute format('grant %s on %s %s to %s', duz_haklar, nesne.anahtar, nesne.ad_tam, rol_adi);
      end if;
      if secenekli_haklar is not null then
        execute format(
          'grant %s on %s %s to %s with grant option',
          secenekli_haklar, nesne.anahtar, nesne.ad_tam, rol_adi
        );
      end if;
    end loop;

    -- (c) kendini doğrulama: metin hedefle birebir aynı olmalı.
    if nesne.anahtar = 'FUNCTION' then
      select p.proacl::text into bulunan_acl from pg_proc p where p.oid = nesne.nesne_oid;
    else
      select c.relacl::text into bulunan_acl from pg_class c where c.oid = nesne.nesne_oid;
    end if;
    if bulunan_acl is distinct from nesne.hedef_acl::text then
      raise exception 'taklit/05-acl: % için ACL hedefle eşleşmiyor. Beklenen: % Bulunan: %',
        nesne.ad_tam, nesne.hedef_acl::text, coalesce(bulunan_acl, '-');
    end if;
    sayi := sayi + 1;
  end loop;

  raise notice 'taklit/05-acl: % nesnenin ACL''i dev ile eşitlendi', sayi;
end $$;
