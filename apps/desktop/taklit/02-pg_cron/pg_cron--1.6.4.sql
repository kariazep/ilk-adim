-- pg_cron TAKLİDİ (İLK ADIM gömülü PostgreSQL'i) — saf SQL; gerçek pg_cron'un C eklentisi,
-- arka plan işçisi ve zamanlayıcısı YOKTUR. Yalnız migration'ların ve pgTAP
-- testlerinin kullandığı yüzey vardır: cron.job, cron.job_run_details tabloları ve
-- cron.schedule / cron.unschedule / cron.alter_job işlevleri. Hiçbir iş KOŞMAZ;
-- cron.job_run_details kendiliğinden dolmaz. Cron ifadesi DOĞRULANMAZ: gerçek pg_cron
-- geçersiz ifadeyi reddeder, bu taklit metni olduğu gibi saklar.
-- Göç koşucusu bu dosyayı ve pg_cron.control'ü PostgreSQL'in `share\extension` klasörüne
-- kopyalar (`cekirdek/taklit.ts` içindeki `UZANTI_DOSYALARI`); kurulumu migration'lardaki
-- `create extension pg_cron` yapar.
--
-- ⚠ Control dosyası `schema = pg_catalog` der; CREATE EXTENSION betiği bu yüzden
-- search_path=pg_catalog ile koşar. Betikteki HER nesne `cron.` ile nitelenir; işlev
-- gövdelerindeki tablo adları da nitelidir (gövde çağıranın search_path'iyle çalışır).
-- Gerçek pg_cron da aynı biçimde pg_catalog şemasında kurulur ve `cron` şemasını
-- kendisi yaratır.
--
-- Yedek (Y8-2 kartı Kanıt): `pg_dump` uzantının kendi tablolarının VERİSİNİ taşımaz.
-- İki tablo ve iki sayaç `pg_extension_config_dump` ile "yedeklenir" diye işaretlenir;
-- yoksa geri yüklenen kopyada gece işleri, imha
-- onay kayıtları ve çalıştırma geçmişi kaybolur ve sayaçlar baştan başlar.
-- Geri alma: drop extension pg_cron cascade;

create schema cron;

create sequence cron.jobid_seq;
create sequence cron.runid_seq;

create table cron.job (
  jobid bigint primary key default nextval('cron.jobid_seq'),
  schedule text not null,
  command text not null,
  nodename text not null default 'localhost',
  nodeport integer not null default 5432,
  database text not null default current_database(),
  username text not null default current_user,
  active boolean not null default true,
  jobname text unique
);

create table cron.job_run_details (
  jobid bigint,
  runid bigint primary key default nextval('cron.runid_seq'),
  job_pid integer,
  database text,
  username text,
  command text,
  status text,
  return_message text,
  start_time timestamptz,
  end_time timestamptz
);

-- Aynı jobname varsa iş yeniden yaratılmaz: schedule ve command GÜNCELLENİR, jobid
-- korunur (gerçek pg_cron davranışı). Sıralı ($1, $2, $3) başvuru, parametre adlarının
-- cron.job kolon adlarıyla (schedule, command) çakışmasını önler.
create function cron.schedule(job_name text, schedule text, command text)
returns bigint
language sql
as $fn$
  insert into cron.job (jobname, schedule, command)
  values ($1, $2, $3)
  on conflict (jobname) do update
    set schedule = excluded.schedule, command = excluded.command
  returning jobid
$fn$;

create function cron.schedule(schedule text, command text)
returns bigint
language sql
as $fn$
  insert into cron.job (schedule, command)
  values ($1, $2)
  returning jobid
$fn$;

-- Yoksa gerçek pg_cron gibi hata verir; migration'lar çağırmadan önce
-- `exists (select 1 from cron.job where jobname = ...)` ile bekçi koyar.
create function cron.unschedule(job_name text)
returns boolean
language plpgsql
as $fn$
declare
  silinen bigint;
begin
  delete from cron.job where jobname = job_name returning jobid into silinen;
  if silinen is null then
    raise exception 'could not find valid entry for job ''%''', job_name;
  end if;
  return true;
end;
$fn$;

create function cron.unschedule(job_id bigint)
returns boolean
language plpgsql
as $fn$
declare
  silinen bigint;
begin
  delete from cron.job where jobid = job_id returning jobid into silinen;
  if silinen is null then
    raise exception 'could not find valid entry for jobid: %', job_id;
  end if;
  return true;
end;
$fn$;

-- Parametre adları gerçek pg_cron 1.6 ile aynıdır; verilmeyen (null) alanlar değişmez.
-- Parametre adları kolon adlarıyla çakıştığı için parametreler işlev adıyla niteli.
create function cron.alter_job(
  job_id bigint,
  schedule text default null,
  command text default null,
  database text default null,
  username text default null,
  active boolean default null
)
returns void
language plpgsql
as $fn$
begin
  update cron.job j
     set schedule = coalesce(alter_job.schedule, j.schedule),
         command = coalesce(alter_job.command, j.command),
         database = coalesce(alter_job.database, j.database),
         username = coalesce(alter_job.username, j.username),
         active = coalesce(alter_job.active, j.active)
   where j.jobid = alter_job.job_id;
end;
$fn$;

select pg_catalog.pg_extension_config_dump('cron.job', '');
select pg_catalog.pg_extension_config_dump('cron.job_run_details', '');
select pg_catalog.pg_extension_config_dump('cron.jobid_seq', '');
select pg_catalog.pg_extension_config_dump('cron.runid_seq', '');

grant usage on schema cron to postgres;
grant all on cron.job, cron.job_run_details to postgres;
grant usage, select on sequence cron.jobid_seq, cron.runid_seq to postgres;
