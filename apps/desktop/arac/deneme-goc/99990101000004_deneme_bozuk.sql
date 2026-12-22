-- Deneme migration'ı (Y8-10 kartı A2): yalnız bozuk deneme kurucusuna girer; ürünün migration'ı değildir.
-- Bilerek hata verir (bozuk güncellemeden dönüş senaryosu).
-- GERİ ALMA (rollback): gerekmez; hiçbir şey değiştirmez.

do $$
begin
  raise exception 'deneme-goc: bilerek hata';
end
$$;
