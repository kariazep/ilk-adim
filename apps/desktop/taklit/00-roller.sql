-- Supabase rolleri — gömülü PostgreSQL'de TAKLİT (elle yazılır; dökümden gelmez).
-- Bayraklar yerel Supabase geliştirme yığınından (supabase_db_anaokulu) ölçülenlerin
-- sadeleştirilmiş hâlidir: gömülüde kimse bu rollerle OTURUM AÇMAZ, bu yüzden
-- authenticator dışındakiler nologin'dir. Authenticator parolasının yer tutucusu
-- `cekirdek/taklit.ts` içindeki `yerTutuculariDoldur` ile BELLEKTE doldurulur;
-- doldurulmuş metin diske yazılmaz. Uygulama sırası `TAKLIT_DOSYALARI`dır; dosyayı
-- `cekirdek/goc.ts` içindeki `veritabaniniHazirla` yalnız ilk kurulumda koşar.
-- Geri alma: yoktur; yarım kalmış kurulumun kümesi `kumeyiSil` ile silinip baştan kurulur.
--
-- Bilinçli sapmalar: gömülüde `postgres` initdb süper kullanıcısıdır (geliştirme
-- yığınında süper değil, yalnız login + bypassrls); supautils ve safeupdate yoktur,
-- bu yüzden authenticator için session_preload_libraries YAZILMAZ.

do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then
    create role anon nologin noinherit;
  end if;
end $$;

do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then
    create role authenticated nologin noinherit;
  end if;
end $$;

do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'service_role') then
    create role service_role nologin noinherit bypassrls;
  end if;
end $$;

do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'authenticator') then
    create role authenticator login noinherit password '${AUTHENTICATOR_PAROLA}';
  end if;
end $$;

grant anon, authenticated, service_role to authenticator;

do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'supabase_admin') then
    create role supabase_admin superuser nologin bypassrls;
  end if;
end $$;

do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'supabase_auth_admin') then
    create role supabase_auth_admin nologin noinherit createrole;
  end if;
end $$;

do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'supabase_storage_admin') then
    create role supabase_storage_admin nologin;
  end if;
end $$;

do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'dashboard_user') then
    create role dashboard_user nologin;
  end if;
end $$;

do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'supabase_functions_admin') then
    create role supabase_functions_admin nologin;
  end if;
end $$;

do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'supabase_read_only_user') then
    create role supabase_read_only_user nologin;
  end if;
end $$;

do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'supabase_replication_admin') then
    create role supabase_replication_admin nologin;
  end if;
end $$;

do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'supabase_etl_admin') then
    create role supabase_etl_admin nologin;
  end if;
end $$;

do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'supabase_privileged_role') then
    create role supabase_privileged_role nologin;
  end if;
end $$;

do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'pgbouncer') then
    create role pgbouncer nologin;
  end if;
end $$;

-- Rol düzeyi ayarlar (geliştirme yığınındaki değerler).
alter role anon set statement_timeout = '3s';
alter role authenticated set statement_timeout = '8s';
alter role authenticator set statement_timeout = '8s';
alter role authenticator set lock_timeout = '8s';

-- search_path LİSTE biçiminde yazılır (tek tırnaklı TEK dize değil: search_path liste
-- türünde bir ayardır, tek tırnaklı dize onu tek bir şema adına çevirirdi). Geliştirme
-- yığınında ölçülen kayıt `"\$user", public, extensions` biçimindedir: Supabase imajı ilk
-- öğeyi ters bölülü yazmıştır, kayıt bu yüzden "\$user" adlı bir şemaya bakar ve işlevsel
-- olarak $user'sız `public, extensions` demektir. pg_settings paritesi birebir olsun
-- diye gömülüde de AYNI kayıt yazılır.
alter role postgres set search_path = "\$user", public, extensions;
alter role supabase_admin set search_path = "\$user", public, auth, extensions;
