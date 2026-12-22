-- Deneme migration'ı (Y8-10 kartı A2): yalnız goclu ve bozuk deneme kurucularına girer; ürünün migration'ı değildir.
-- GERİ ALMA (rollback): drop table public.deneme_goc_bir;

create table public.deneme_goc_bir (
  id integer primary key,
  aciklama text not null
);

alter table public.deneme_goc_bir enable row level security;

insert into public.deneme_goc_bir (id, aciklama) values (1, 'deneme');
