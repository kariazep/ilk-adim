-- Deneme migration'ı (Y8-10 kartı A2): yalnız goclu deneme kurucusuna girer; ürünün migration'ı değildir.
-- GERİ ALMA (rollback): alter table public.deneme_goc_bir drop column ek_bilgi;

alter table public.deneme_goc_bir add column ek_bilgi text;
