-- auth / storage / realtime sahipliği ve şema ACL'leri — gömülü PostgreSQL'de TAKLİT
-- (elle yazılır). 03-auth-storage.sql ve 03b-realtime.sql'den SONRA koşar: pg_dump
-- `--no-owner --no-privileges` ile alındığı için döküm nesneleri postgres sahipli
-- doğar, dev'deki sahiplik ve ACL burada kurulur.
-- Geri alma: yalnız deneme kümesi için; `node arac/goc.mjs sifirla` kümeyi baştan kurar.
--
-- Bilinçli kapsam: yalnız ŞEMA ACL'leri ve storage varsayılan ayrıcalıkları bu dosyada dev'e
-- eşitlenir. auth / storage / realtime NESNELERİNİN (tablo, işlev, dizi) tek tek ACL'leri
-- dev'de servislere göre değişir ve `05-acl.sql` ile kurulur (D4a).
-- RLS bayrakları dökümden gelir, bu dosya onlara dokunmaz.

alter schema auth owner to supabase_admin;
alter schema storage owner to supabase_admin;
alter schema realtime owner to supabase_admin;

-- Nesne sahipliği. SIRA: önce tablolar, sonra görünümler, en son diziler; bir dizi
-- tabloya bağlıysa (serial / identity) tablonun sahibini zaten almıştır ve ayrıca
-- değiştirilemez ("cannot change owner of sequence ... linked to table"). Dev'de
-- realtime.schema_migrations supabase_admin sahiplidir, diğer realtime nesneleri
-- supabase_realtime_admin'in.
do $$
declare
  hedef record;
  r record;
begin
  for hedef in
    select * from (values
      ('auth', 'supabase_auth_admin'),
      ('storage', 'supabase_storage_admin'),
      ('realtime', 'supabase_realtime_admin')
    ) as v (sema, sahip)
  loop
    -- tablolar (bölümlenmiş tablo ve bölümleri dahil)
    for r in
      select format('%I.%I', n.nspname, c.relname) as ad,
             case when n.nspname = 'realtime' and c.relname = 'schema_migrations'
                  then 'supabase_admin' else hedef.sahip end as yeni_sahip
        from pg_class c
        join pg_namespace n on n.oid = c.relnamespace
       where n.nspname = hedef.sema
         and c.relkind in ('r', 'p')
       order by c.relname
    loop
      execute format('alter table %s owner to %I', r.ad, r.yeni_sahip);
    end loop;

    -- görünümler
    for r in
      select format('%I.%I', n.nspname, c.relname) as ad,
             case c.relkind when 'm' then 'materialized view' else 'view' end as tur
        from pg_class c
        join pg_namespace n on n.oid = c.relnamespace
       where n.nspname = hedef.sema
         and c.relkind in ('v', 'm')
         and pg_get_userbyid(c.relowner) <> hedef.sahip
       order by c.relname
    loop
      execute format('alter %s %s owner to %I', r.tur, r.ad, hedef.sahip);
    end loop;

    -- diziler: yalnız bir tabloya bağlı OLMAYAN ve sahibi hâlâ farklı olanlar
    for r in
      select format('%I.%I', n.nspname, c.relname) as ad
        from pg_class c
        join pg_namespace n on n.oid = c.relnamespace
       where n.nspname = hedef.sema
         and c.relkind = 'S'
         and pg_get_userbyid(c.relowner) <> hedef.sahip
         and not exists (
           select 1 from pg_depend d
            where d.classid = 'pg_class'::regclass
              and d.objid = c.oid
              and d.deptype in ('a', 'i')
         )
       order by c.relname
    loop
      execute format('alter sequence %s owner to %I', r.ad, hedef.sahip);
    end loop;

    -- işlevler (alter routine: işlev, yordam ve küme işlevi için ortak)
    for r in
      select format('%I.%I(%s)', n.nspname, p.proname, pg_get_function_identity_arguments(p.oid)) as ad
        from pg_proc p
        join pg_namespace n on n.oid = p.pronamespace
       where n.nspname = hedef.sema
         and pg_get_userbyid(p.proowner) <> hedef.sahip
       order by p.proname, p.oid
    loop
      execute format('alter routine %s owner to %I', r.ad, hedef.sahip);
    end loop;

    -- türler: enum, domain ve bağımsız bileşik türler. Tablo satır türleri tabloyu,
    -- dizi türleri eleman türünü izler.
    for r in
      select format('%I.%I', n.nspname, t.typname) as ad,
             case t.typtype when 'd' then 'domain' else 'type' end as tur
        from pg_type t
        join pg_namespace n on n.oid = t.typnamespace
       where n.nspname = hedef.sema
         and pg_get_userbyid(t.typowner) <> hedef.sahip
         and (
           t.typtype in ('e', 'd')
           or (t.typtype = 'c'
               and exists (select 1 from pg_class c where c.oid = t.typrelid and c.relkind = 'c'))
         )
       order by t.typname
    loop
      execute format('alter %s %s owner to %I', r.tur, r.ad, hedef.sahip);
    end loop;
  end loop;
end $$;

-- Şema ACL'leri dev'deki aclitem SIRASIYLA yazılır (parite nspacl metnini karşılaştırır).
-- Süper kullanıcının GRANT'ında yetki veren, nesne sahibi (supabase_admin) olarak kaydedilir.
-- Dev ölçümü (2026-11-09):
--   auth     {supabase_admin=UC/supabase_admin,anon=U/supabase_admin,authenticated=U/supabase_admin,
--             service_role=U/supabase_admin,supabase_auth_admin=UC/supabase_admin,
--             dashboard_user=UC/supabase_admin,postgres=U/supabase_admin}
--   storage  {supabase_admin=UC/supabase_admin,postgres=U*/supabase_admin,anon=U/supabase_admin,
--             authenticated=U/supabase_admin,service_role=U/supabase_admin,
--             supabase_storage_admin=U*C*/supabase_admin,dashboard_user=UC/supabase_admin}
--   realtime {supabase_admin=UC/supabase_admin,postgres=U*/supabase_admin,anon=U/supabase_admin,
--             service_role=U/supabase_admin,supabase_realtime_admin=UC/supabase_admin,
--             authenticated=U/supabase_admin}
grant usage on schema auth to anon, authenticated, service_role;
grant usage, create on schema auth to supabase_auth_admin, dashboard_user;
grant usage on schema auth to postgres;

grant usage on schema storage to postgres with grant option;
grant usage on schema storage to anon, authenticated, service_role;
grant usage, create on schema storage to supabase_storage_admin with grant option;
grant usage, create on schema storage to dashboard_user;

grant usage on schema realtime to postgres with grant option;
grant usage on schema realtime to anon;
grant usage on schema realtime to service_role;
grant usage, create on schema realtime to supabase_realtime_admin;
grant usage on schema realtime to authenticated;

-- storage varsayılan ayrıcalıkları (dev: postgres sahipli, storage şemasında dört role açık).
alter default privileges for role postgres in schema storage
  grant all on tables to postgres, anon, authenticated, service_role;
alter default privileges for role postgres in schema storage
  grant all on functions to postgres, anon, authenticated, service_role;
alter default privileges for role postgres in schema storage
  grant all on sequences to postgres, anon, authenticated, service_role;
