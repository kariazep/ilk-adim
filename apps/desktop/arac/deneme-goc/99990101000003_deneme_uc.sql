-- Deneme migration'ı (Y8-10 kartı A2): yalnız goclu deneme kurucusuna girer; ürünün migration'ı değildir.
-- Öğrenci satırlarının sayısını yazar: göç, okulun mevcut verisini görür.
-- GERİ ALMA (rollback): drop table public.deneme_goc_iki;

create table public.deneme_goc_iki (
  id integer primary key,
  ogrenci_sayisi bigint not null
);

alter table public.deneme_goc_iki enable row level security;

insert into public.deneme_goc_iki (id, ogrenci_sayisi) select 1, count(*) from public.children;
