-- Supabase şema kabuğu — gömülü PostgreSQL'de TAKLİT (elle yazılır; dökümden gelmez).
-- 00-roller.sql'den SONRA koşar. Yer tutucu (JWT_GIZLI) goc.mjs tarafından BELLEKTE
-- doldurulur; doldurulmuş metin diske yazılmaz.
-- Geri alma: yalnız deneme kümesi için; `node arac/goc.mjs sifirla` kümeyi baştan kurar.
--
-- SIRA ÖNEMLİ: aşağıdaki varsayılan ayrıcalıklar 267 migration'dan ÖNCE kurulur; G40
-- migration'ı daha sonra `public` varsayılanlarını daraltır. Dev'in bugünkü sonucu
-- (postgres sahipli): public tablo {postgres, service_role}, işlev {postgres,
-- service_role}, dizi {postgres, service_role}. `storage` şemasının varsayılanları
-- 04-sahiplik.sql'dedir (storage şeması 03'te doğar).

create schema if not exists extensions authorization postgres;
grant usage on schema extensions to anon, authenticated, service_role;
grant usage, create on schema extensions to dashboard_user;

grant usage on schema public to postgres, anon, authenticated, service_role;

-- Dev'de pgcrypto `extensions` şemasındadır; migration'lardaki `create extension if not
-- exists pgcrypto;` orada hiçbir şey yapmaz, seed `extensions.crypt` çağırır.
create extension if not exists pgcrypto with schema extensions;

-- Yayın boş doğar; migration'lar `alter publication supabase_realtime add table ...`
-- ile tablo ekler. wal_level=replica iken CREATE PUBLICATION bir UYARI verir, hata değil.
do $$ begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    create publication supabase_realtime;
  end if;
end $$;

-- LİSTE biçimi (tek tırnaklı tek dize DEĞİL): search_path liste türünde bir ayardır,
-- tek tırnaklı dize onu tek bir şema adına çevirirdi. Postgres rolünün kendi
-- search_path ayarı (00-roller.sql) bunun önüne geçtiğinden pg_settings paritesinde
-- görünmez; başka rollerle açılan oturumlar için yazılır.
alter database postgres set search_path = "$user", public, extensions;
alter database postgres set app.settings.jwt_secret = '${JWT_GIZLI}';
alter database postgres set app.settings.jwt_exp = '3600';
alter database postgres set default_text_search_config = 'pg_catalog.english';

-- Supabase CLI'ın migration kayıt tablosu (goc.mjs uygula her dosyadan sonra yazar).
create schema if not exists supabase_migrations;
create table if not exists supabase_migrations.schema_migrations (
  version text primary key,
  statements text[],
  name text
);

-- Supabase varsayılan ayrıcalıkları: `public` şemasında postgres ve supabase_admin
-- sahipli yeni nesneler dört role açık doğar.
alter default privileges for role postgres in schema public
  grant all on tables to postgres, anon, authenticated, service_role;
alter default privileges for role postgres in schema public
  grant all on functions to postgres, anon, authenticated, service_role;
alter default privileges for role postgres in schema public
  grant all on sequences to postgres, anon, authenticated, service_role;

alter default privileges for role supabase_admin in schema public
  grant all on tables to postgres, anon, authenticated, service_role;
alter default privileges for role supabase_admin in schema public
  grant all on functions to postgres, anon, authenticated, service_role;
alter default privileges for role supabase_admin in schema public
  grant all on sequences to postgres, anon, authenticated, service_role;
