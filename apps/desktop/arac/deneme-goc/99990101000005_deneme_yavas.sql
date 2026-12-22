-- Deneme migration'ı (Y8-10 kartı A2): yalnız yavas deneme kurucusuna girer; ürünün migration'ı değildir.
-- Göçün ortasında elektrik kesintisi senaryosu için bekler. Süre, programın psql sınırından (PSQL_SURESI_MS) kısadır.
-- GERİ ALMA (rollback): drop table public.deneme_goc_uc;

select pg_sleep(60);

create table public.deneme_goc_uc (
  id integer primary key
);

alter table public.deneme_goc_uc enable row level security;
