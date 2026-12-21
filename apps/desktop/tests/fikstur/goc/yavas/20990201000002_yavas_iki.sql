-- Y6-2 P3 fikstürü (yavas seti): sekiz saniye uyur, sonra tablo yaratır. Kesilme testleri süreci bu uyku
-- sırasında öldürür; işlem yarıda kalır ve tablo hiç oluşmamalıdır.
select pg_sleep(8);
create table public.yavas_iki (id integer primary key);
