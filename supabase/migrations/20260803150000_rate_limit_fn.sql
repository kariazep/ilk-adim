-- Aşama 12 Görev 8 — oran sınırlama artış yardımcısı: rate_limit_hit(p_key,
-- p_window_start) returns int. Kaynak: teknik-mimari.md §8.9 (rate_limits
-- tablosu §7.1a AYNEN), Aşama 12 Görev 8 brief'i + kontrolör netleştirmesi #2.
--
-- NEDEN RPC (EF'te iki-adımlı select+upsert DEĞİL): rate_limits client'a
-- TAMAMEN kapalı (RLS açık, policy yok — §7.1a), bu yüzden `_shared/rate-limit.ts`
-- zorunlu olarak service_role client kullanır; PostgREST'in kendi upsert'i
-- (`Prefer: resolution=merge-duplicates`) "count = count + 1" gibi bir
-- ARTIRIMLI güncellemeyi İFADE EDEMEZ (yalnız verilen değerle ÜZERİNE YAZAR),
-- bu yüzden iki ayrı round-trip (select sonra insert/update) gerekirdi — bu
-- yarış-güvenli DEĞİL (iki eşzamanlı istek aynı satırı "yok" görüp ikisi de
-- count=1 yazabilir, sayaç kaybolur — generate_invoices'ın exists()-ön-kontrolü
-- TOCTOU dersiyle AYNI sınıf risk). Çözüm: `insert ... on conflict ... do
-- update ... returning` TEK atomik SQL ifadesi — Postgres bunu satır düzeyinde
-- serialize eder, kayıp artış YAPISAL OLARAK imkansız.
--
-- SECURITY DEFINER + `set search_path = public`: cleanup_idempotency_keys/
-- cleanup_rate_limits kalıbı AYNEN (20260803100000_saglamlastirma.sql §5).
-- authenticated'a EXECUTE YOK — yalnız service_role (Edge Function'lar bu
-- yardımcıyı DAİMA service_role client'la çağırır, kullanıcı JWT'li client'tan
-- DOĞRUDAN erişim gerekmez/istenmez).

create or replace function public.rate_limit_hit(p_key text, p_window_start timestamptz)
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count int;
begin
  insert into rate_limits (key, window_start, count)
  values (p_key, p_window_start, 1)
  on conflict (key, window_start) do update set count = rate_limits.count + 1
  returning count into v_count;

  return v_count;
end;
$$;

revoke execute on function public.rate_limit_hit(text, timestamptz) from public, anon, authenticated;
grant execute on function public.rate_limit_hit(text, timestamptz) to service_role;
