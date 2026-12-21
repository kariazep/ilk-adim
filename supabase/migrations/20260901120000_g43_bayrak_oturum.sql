-- G43 Paket 1 (Güvenlik/Doğruluk) — Task 5 (Y5): bayrak (`is_platform_admin`)
-- geri alınınca AÇIK destek oturumları artık 'incident' ile otomatik kapanır;
-- destek_yazma_bekci/destek_yazma_engelli artık YALNIZ gerçekten platform
-- admin OLAN kullanıcının aktif oturumuna bakar. Kaynak: task-5-brief.md.
--
-- BULGU: bayrak elle/RPC ile geri alındığında (ör. ayrılan/ele geçirilen
-- operatör) o anda AÇIK bir support_sessions satırı varsa satır AÇIK
-- KALIYORDU — get_my_support_session/ef_rol_baglami enjeksiyonu
-- (20260828190000) profiles.is_platform_admin'e taze bakıp anında
-- kapatıyordu ama destek_yazma_bekci/destek_yazma_engelli (20260828200000)
-- YALNIZ support_sessions satırına bakıyordu — bayraksız kalmış eski
-- admin'in yazma bekçisi hâlâ "aktif oturumdaki admin" sayıp
-- salt_okuma/destek_oturumu_yasak dallarını tetikleyebiliyordu (savunma
-- boşluğu; sömürü ihtimali düşük ama savunma-derinliği ilkesine aykırı).
--
-- DÜZELTME (iki parça):
--   1. destek_yazma_bekci() + destek_yazma_engelli() — oturum SELECT'inin
--      WHERE'ine `and (select p.is_platform_admin from profiles p where
--      p.id = v_uid)` eklendi (enjeksiyondaki AYNI skaler alt sorgu kalıbı,
--      20260828190000:50/78/192). Gövdenin geri kalanı BİREBİR. ACL satırı
--      YAZILMAZ — `create or replace function` kullanılır, 20260828200000:
--      72-74 / 146-149 revoke/grant üçlüsü AYNEN geçerli kalır.
--   2. protect_platform_admin_flag() — bayrak true→false geçişinde (yalnız
--      GERİ ALMA yönü) o admin'in TÜM açık support_sessions satırlarını
--      'incident' ile kapatır + audit_log'a support.session_ended yazar
--      (admin_end_all_support_sessions döngüsü emsal, 20260828210000:268-
--      297; actor_id NULL — cron/trigger emsali, expire_support_sessions
--      ile aynı gerekçe). KARAR NOTU: incident bloğu yalnız postgres/
--      service_role yolunda anlamlı — bayrak değişimi zaten yalnız o
--      rollerden geçer (fonksiyonun kendi yetki kontrolü, aşağıdaki
--      current_user kısıtı), o roller support_sessions/audit_log'a zaten
--      yazabilir. DEFINER DEĞİL ve öyle KALIR (20260727214711:141-146
--      gerekçesi — security definer current_user'ı fonksiyon sahibine
--      sabitler, korumayı HER çağıran için devre dışı bırakır; doğrulandı,
--      pgTAP testi 13 "no exception" ile başarısız oldu). ACL satırı
--      YAZILMAZ — orijinal migration'da protect_platform_admin_flag için
--      hiç revoke/grant yoktu; trigger fonksiyonu Postgres'in kendi
--      "yalnız trigger olarak çağrılabilir" kısıtıyla zaten korunur.
--
-- Rollback:
--   1. 20260828200000_g38_yazma_bekci.sql:50-68 (destek_yazma_bekci) ve
--      :126-144 (destek_yazma_engelli) gövdelerini `create or replace
--      function` ile AYNEN geri yükle (WHERE'e eklenen is_platform_admin
--      alt sorgusunu kaldır). ACL satırı gerekmez.
--   2. 20260727214711_platform.sql:147-155 (protect_platform_admin_flag)
--      gövdesini `create or replace function` ile AYNEN geri yükle
--      (incident döngüsünü kaldır). ACL satırı gerekmez.

-- ════════════════════════════════════════════════════════════════════
-- 1. destek_yazma_bekci() — WHERE'e is_platform_admin koşulu eklendi.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.destek_yazma_bekci()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
declare v_uid uuid := auth.uid(); v_salt boolean;
begin
  if v_uid is null then return null; end if;               -- service_role / cron: sıfır maliyet
  select (s.write_decision is distinct from 'approved') into v_salt   -- NULL-güvenli
    from support_sessions s
   where s.admin_id = v_uid and s.ended_at is null and s.expires_at > now()
     and (select p.is_platform_admin from profiles p where p.id = v_uid)  -- G43 Y5: bayraksızı tetiklemez
   limit 1;
  if not found then return null; end if;                    -- aktif oturum yok
  v_salt := coalesce(v_salt, true);                         -- savunma satırı
  if tg_table_name in ('organization_members','invitations','subscriptions',
                       'subscription_requests','plans','user_locations',
                       'retention_policies','purge_queue','legal_texts') then
    raise exception 'destek_oturumu_yasak';                 -- kara liste: her iki modda
  end if;
  if v_salt then raise exception 'salt_okuma'; end if;
  return null;                                              -- yazma modu: geç
end $$;

-- ════════════════════════════════════════════════════════════════════
-- 2. destek_yazma_engelli() — AYNI WHERE eklemesi (storage policy yardımcısı).
-- ════════════════════════════════════════════════════════════════════

create or replace function public.destek_yazma_engelli()
returns boolean
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_salt boolean;
begin
  if v_uid is null then return false; end if;
  select (s.write_decision is distinct from 'approved') into v_salt
    from support_sessions s
   where s.admin_id = v_uid and s.ended_at is null and s.expires_at > now()
     and (select p.is_platform_admin from profiles p where p.id = v_uid)  -- G43 Y5: bayraksızı tetiklemez
   limit 1;
  if not found then return false; end if;
  return coalesce(v_salt, true);
end $$;

-- ════════════════════════════════════════════════════════════════════
-- 3. protect_platform_admin_flag() — bayrak GERİ ALINIRKEN açık oturumlar
--    'incident' ile kapanır. DEFINER DEĞİL (20260727214711:141-146 gerekçesi
--    AYNEN geçerli — bkz. dosya başı karar notu).
-- ════════════════════════════════════════════════════════════════════

create or replace function public.protect_platform_admin_flag()
returns trigger language plpgsql set search_path = public as $$
declare r record;
begin
  if new.is_platform_admin is distinct from old.is_platform_admin
     and current_user not in ('postgres','service_role','supabase_admin','supabase_auth_admin') then
    raise exception 'is_platform_admin yalniz servis rolleriyle degistirilebilir';
  end if;
  -- G43 Y5: bayrak GERİ ALINIRKEN açık oturumlar 'incident' ile kapanır
  -- (admin_end_all_support_sessions döngüsü emsal; actor_id NULL — cron emsali).
  if old.is_platform_admin = true and new.is_platform_admin = false then
    for r in
      update support_sessions s
         set ended_at = now(), ended_by = 'incident'
       where s.admin_id = new.id and s.ended_at is null
      returning s.id as sid, s.organization_id as org_id,
                (s.write_decision = 'approved') as write_enabled
    loop
      insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
      values (r.org_id, null, 'support.session_ended', 'support_session', r.sid,
              jsonb_build_object('ended_by', 'incident', 'write_enabled', coalesce(r.write_enabled, false)));
    end loop;
  end if;
  return new;
end; $$;
