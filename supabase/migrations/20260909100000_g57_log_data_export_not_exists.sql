-- G57 Görev A1 (2.2) — public.log_data_export: `not in (select …)` → `not exists`.
--
-- AMAÇ: teknik-mimari.md:322-326 "Fail-closed guard kuralı" — PL/pgSQL guard'larında
-- `x not in (select …)` deseni, alt sorgu BOŞ küme (ya da NULL öge) döndürdüğünde
-- SQL üçlü mantığı yüzünden `not in` NULL'a çözümlenebilir; `if null then` bloğu
-- ATLANIR (fail-open riski). Bu fonksiyonun tek riskli bloğu ("Velilik-bağı kapısı")
-- `current_guardian_child_ids()`'in BOŞ kümesine karşı `not in` kullanıyordu — bugün
-- zararsız (fonksiyon NULL üretmiyor, org-korelasyon kontrolü zaten kesiyor) ama
-- G26 erişim-logu §7 Görev #8'in belirlediği tek kalan `not in (select` borcudur
-- (depoda aynı desenin 124 başka, NULL üretmeyen `current_*_ids()` yardımcısına
-- karşı kullanımı var — D2 kararı: bu görev SADECE bu fonksiyonu kapatır, toptan
-- refaktör ayrı bir karttır).
--
-- KAYNAK: gövde `supabase/migrations/20260822110000_g26_erisim_log_okuma.sql:307-356`
-- BİREBİR kopyadır (o dosya `20260821120000_g26_haklar_export.sql:57-101`'in TABAN
-- aldığı, `ip` dar-dolum eklenmiş güncel tanımı). YALNIZ "Velilik-bağı kapısı"
-- bloğundaki `not in (select …)` ifadesi `not exists (select 1 … where …)` olur;
-- kimlik kapısı, org-korelasyon kontrolü, `request_ip()` çağrısı ve dallı audit
-- insert (veli_paketi / veli_kendi_verisi) AYNEN kalır. İmza (uuid, uuid) DEĞİŞMEZ
-- — `create or replace` overload doğurmaz.
--
-- GERİ ALMA: bu migration'ı geri almak için `20260822110000_g26_erisim_log_okuma.sql:
-- 307-356`'daki gövdeyi (orijinal `not in (select …)` bloğuyla) `create or replace
-- function public.log_data_export(...)` olarak tekrar çalıştırın; üçlü revoke/grant
-- aynı kalır (davranış değişmez, yalnız biçim eskiye döner).

create or replace function public.log_data_export(p_organization_id uuid, p_child_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_guardian_id uuid;
  v_ip inet;
begin
  -- Kimlik kapısı (veli zinciri) — 20260805110000_veli_portali_rpc.sql:145-147
  -- AYNEN.
  select id into v_guardian_id from guardians
   where organization_id = p_organization_id and user_id = auth.uid() and deleted_at is null;
  if not found then raise exception 'yetkisiz'; end if;

  -- Velilik-bağı kapısı — YALNIZ p_child_id DOLUYSA çalışır (create_kvkk_
  -- request'in AYNI iki kontrolü, 20260821110000_g26_haklar_talep.sql:97-107).
  -- current_guardian_child_ids() org-agnostiktir — org-korelasyon kontrolü
  -- BİLİNÇLİ KORUNUR (SİLİNMEZ).
  if p_child_id is not null then
    if not exists (
      select 1 from children
       where id = p_child_id and organization_id = p_organization_id and deleted_at is null
    ) then
      raise exception 'yetkisiz';
    end if;

    -- G57 Görev A1 — fail-closed biçim (teknik-mimari.md:322-326): `not in
    -- (select …)` yerine `not exists`. Davranış AYNI: current_guardian_child_ids()
    -- boş dönerse (çocuksuz veli) `not exists` true olur → raise exception.
    if not exists (
      select 1 from public.current_guardian_child_ids() as t(child_id)
       where t.child_id = p_child_id
    ) then
      raise exception 'yetkisiz';
    end if;
  end if;

  -- G26 Bölüm 7 Görev 2 — IP dar dolumu (D3), TÜM kapılar geçildikten SONRA.
  v_ip := public.request_ip();

  -- Audit insert — dallı. PII/serbest metin YASAK, diff YALNIZ `kapsam`
  -- anahtarını taşır.
  if p_child_id is not null then
    insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff, ip)
    values (p_organization_id, auth.uid(), 'data.exported', 'child', p_child_id,
            jsonb_build_object('kapsam', 'veli_paketi'), v_ip);
  else
    insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff, ip)
    values (p_organization_id, auth.uid(), 'data.exported', 'guardian', v_guardian_id,
            jsonb_build_object('kapsam', 'veli_kendi_verisi'), v_ip);
  end if;
end;
$$;

revoke all on function public.log_data_export(uuid, uuid) from public, anon, authenticated;
grant execute on function public.log_data_export(uuid, uuid) to authenticated, service_role;
