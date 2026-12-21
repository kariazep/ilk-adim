-- G38 Task 3 (docs/plans/38-destek-oturumu.md) — yazma bekçisi: statement-level
-- trigger + storage RESTRICTIVE policy'leri + organizations kolon kilidi.
-- Spec §3.3 + §3.4.
--
-- NEDEN TRIGGER: DEFINER RPC'ler RLS'i ATLAR ama trigger'ı ATLAYAMAZ; auth.uid()
-- `request.jwt.claims` GUC'undan okunduğu için DEFINER gövdesinin içinde de doğru
-- değeri verir. Böylece 42 yazma policy'si + 97 DEFINER RPC'nin yazanları + 18
-- admin RPC TEK fonksiyondan kesilir.
--
-- STATEMENT düzeyi (row DEĞİL): bekçi org-agnostiktir — yazılan satırı görmez,
-- yalnız tabloyu görür. Maliyet: ifade başına bir çağrı; uid null → hemen döner;
-- aktif oturum yoksa tek partial-index bakışı.
--
-- KARA LİSTE ölçütü: "okulun kendi kararına ait / rol-abonelik / geri dönülemez /
-- oturumdan SONRA etkili". `organizations` kara listede DEĞİLDİR (künye düzeltmesi
-- tipik destek işi) — bedeli (a) bu dosyadaki kolon kilidi, (b) Task 4'te
-- admin_set_org_status'a konan açık-oturum kapısı.
--
-- İSTİSNA (trigger KONMAZ): audit_log (okuma yan-etkileri pii.viewed/health.viewed/
-- data.exported salt-okumada da yazılmalı — istenen), support_sessions (oturumun
-- kendisi), support_tickets + support_messages (platform destek kanalı, okulun
-- verisi değil). rate_limits/idempotency_keys İSTİSNA DEĞİL — yalnız service_role
-- yazar, uid-null dalı zaten geçirir.
--
-- KISIT (bilinçli): service_role-only RPC'ler (finalize_media_row,
-- finalize_support_attachment_row, …) ve EF'lerin serviceClient yazmaları
-- auth.uid() null olduğu için bu bekçiye GÖRÜNMEZ; o yolların tek bekçisi
-- Task 5/6'nın EF allow-list'idir.
--
-- Rollback (ters sırada):
--   revoke update on table public.organizations from authenticated;
--   grant  update on table public.organizations to authenticated;   -- tüm kolonlar
--   grant  update on table public.organizations to anon;            -- 20260727214711:233 hâli
--   drop policy if exists destek_salt_okuma_delete on storage.objects;
--   drop policy if exists destek_salt_okuma_update on storage.objects;
--   drop policy if exists destek_salt_okuma_insert on storage.objects;
--   do $r$ declare t record; begin
--     for t in select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
--               where n.nspname='public' and c.relkind in ('r','p') loop
--       execute format('drop trigger if exists destek_yazma_bekci on public.%I', t.relname);
--     end loop; end $r$;
--   drop function if exists public.destek_yazma_bekci();
--   drop function if exists public.destek_yazma_engelli();

-- ════════════════════════════════════════════════════════════════════
-- 1. destek_yazma_bekci() — statement-level trigger fonksiyonu.
--    `set search_path = public, pg_temp` (bekçi fonksiyonu sözleşmesi).
-- ════════════════════════════════════════════════════════════════════

create or replace function public.destek_yazma_bekci()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
declare v_uid uuid := auth.uid(); v_salt boolean;
begin
  if v_uid is null then return null; end if;               -- service_role / cron: sıfır maliyet
  select (s.write_decision is distinct from 'approved') into v_salt   -- NULL-güvenli
    from support_sessions s
   where s.admin_id = v_uid and s.ended_at is null and s.expires_at > now()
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

-- Trigger fonksiyonu HİÇBİR istemci rolünden çağrılmaz (trigger ateşlemesi
-- EXECUTE yetkisi aramaz — yetki CREATE TRIGGER anında denetlenir).
revoke execute on function public.destek_yazma_bekci() from public;
revoke execute on function public.destek_yazma_bekci() from anon;
revoke execute on function public.destek_yazma_bekci() from authenticated;

-- ════════════════════════════════════════════════════════════════════
-- 2. Bağlama — DO döngüsü ZORUNLU (elle tablo listesi YASAK; prod şeması dal
--    ucundan geride olabilir, elle liste kaçınılmaz olarak eksik kalır — G25 K3).
--    Döngü `relkind in ('r','p')` ve RLS KOŞULU OLMADAN tarar (RLS'siz gelecek
--    tablo kör nokta olmasın). Bölümlenmiş tablo ('p') TRUNCATE trigger'ı KABUL
--    ETMEZ → döngü iki ayrı ifade üretir (bugün 'p' tablo yok; sigorta).
-- ════════════════════════════════════════════════════════════════════

do $$
declare
  t record;
  v_sayac int := 0;
begin
  for t in
    select c.relname, c.relkind
      from pg_class c join pg_namespace n on n.oid = c.relnamespace
     where n.nspname = 'public'
       and c.relkind in ('r','p')
       and c.relname not in ('audit_log','support_sessions','support_tickets','support_messages')
     order by c.relname
  loop
    execute format('drop trigger if exists destek_yazma_bekci on public.%I', t.relname);
    if t.relkind = 'r' then
      execute format($f$
        create trigger destek_yazma_bekci
          before insert or update or delete or truncate on public.%I
          for each statement execute function public.destek_yazma_bekci()
      $f$, t.relname);
    else
      execute format($f$
        create trigger destek_yazma_bekci
          before insert or update or delete on public.%I
          for each statement execute function public.destek_yazma_bekci()
      $f$, t.relname);
    end if;
    v_sayac := v_sayac + 1;
  end loop;
  raise notice 'G38: % tabloya destek_yazma_bekci trigger i baglandi', v_sayac;
  if v_sayac = 0 then
    raise exception 'G38: public semasinda r/p tablo BULUNAMADI -- kor-tarama, migration yanlis';
  end if;
end $$;

-- ════════════════════════════════════════════════════════════════════
-- 3. destek_yazma_engelli() — storage policy'lerinin boolean yardımcısı.
--    Trigger ile AYNI NULL-güvenli mantık; kara liste storage'da YOK.
--    policy'den ÇAĞRILDIĞI için `authenticated`a EXECUTE ZORUNLU (role_can
--    dersi, 20260817110000:69-74) — üçlü revoke sonrası dar grant verilir.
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
   limit 1;
  if not found then return false; end if;
  return coalesce(v_salt, true);
end $$;

revoke execute on function public.destek_yazma_engelli() from public;
revoke execute on function public.destek_yazma_engelli() from anon;
revoke execute on function public.destek_yazma_engelli() from authenticated;
grant  execute on function public.destek_yazma_engelli() to authenticated;

-- ════════════════════════════════════════════════════════════════════
-- 4. storage.objects — 3 RESTRICTIVE policy. Repoda storage.objects üzerindeki
--    İLK `as restrictive` policy'leridir (bugüne dek 13 restrictive policy'nin
--    tamamı public.* tablolarındaydı); yazım emsali 20260828150000:106-115.
--
--    KAPSAM DÜRÜSTÇE: bunlar YALNIZ tarayıcıdan kullanıcı JWT'siyle yapılan
--    doğrudan yüklemeleri keser (child-photos, report-photos, org-logos).
--    İmzalı URL + service_role ile yazılan 5 kova (documents, class-media,
--    bulletin-photos, payment-receipts, support-attachments) policy
--    değerlendirmesini ATLAR — onların tek bekçisi Task 5/6'nın EF allow-list'i.
--
--    `to authenticated`: anon ve service_role etkilenmez.
-- ════════════════════════════════════════════════════════════════════

create policy destek_salt_okuma_insert on storage.objects
  as restrictive for insert to authenticated
  with check (not public.destek_yazma_engelli());

create policy destek_salt_okuma_update on storage.objects
  as restrictive for update to authenticated
  using (not public.destek_yazma_engelli())
  with check (not public.destek_yazma_engelli());

create policy destek_salt_okuma_delete on storage.objects
  as restrictive for delete to authenticated
  using (not public.destek_yazma_engelli());

-- ════════════════════════════════════════════════════════════════════
-- 5. organizations kolon kilidi. Mekanik (20260818120000:29-35 idiomunun
--    UPDATE'e uyarlanmış hâli): `revoke update on <tablo> from authenticated`
--    TÜM kolonları kapatır; ardından `grant update (kolon-listesi)` YALNIZ
--    listelenenleri açar. Listelenmeyen kolon o rol için ham
--    `permission denied for table organizations` (42501) verir.
--
--    Yazılabilir küme = istemcinin BUGÜN yazdığı tek küme
--    (apps/web/src/features/settings/api.ts:60-63 `name, city, phone, address`
--    + :118 `logo_url`). Böylece status/slug/timezone istemciden — okulun KENDİ
--    owner'ı dahil — yazılamaz (yan kazanç: askıya alınmış okul kendini 'active'
--    yapamaz). status'u yazan tek DEFINER yol admin_set_org_status'tur; ona
--    açık-oturum kapısı Task 4'te konur.
--
--    ⚠ `anon` DA KAPATILIR: 20260727214711_platform.sql:234'ün
--    `grant all on all tables in schema public to anon, authenticated, service_role`
--    satırı anon'a da tam kolon UPDATE'i vermişti. Bugün RLS (`organizations_update`,
--    20260808110000:27-29) anon'u zaten kesiyor — yani sömürülebilir değil — ama
--    "kolon kilidi" savunma katmanı yarım kalmasın diye anon'dan da geri alınır.
--    anon'a KARŞILIK GELEN dar grant VERİLMEZ (anon zaten okul künyesi yazmaz).
-- ════════════════════════════════════════════════════════════════════

revoke update on table public.organizations from authenticated;
revoke update on table public.organizations from anon;
grant update (name, phone, address, city, logo_url) on table public.organizations to authenticated;
