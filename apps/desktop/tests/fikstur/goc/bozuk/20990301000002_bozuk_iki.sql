-- Y6-2 P3 fikstürü (bozuk seti): önce tablo yaratır, sonra olmayan bir tabloya başvurarak düşer. Tek işlem
-- olduğu için tablo da geri alınmalı, kayıt satırı da yazılmamalıdır.
create table public.bozuk_iki (id integer primary key);
insert into public.bozuk_iki (id) select id from public.olmayan_tablo;
