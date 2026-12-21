-- 20261112180000_y3_yapay_zeka_izni.sql — Y3-5a: yetki matrisinden yapay zekâ izninin çıkarılması
--
-- Amaç: yerel Windows geçişinde (tek yöneticili, internetsiz uygulama) yapay zekâ özelliği tümüyle kalktı;
-- yetki matrisinde yalnız `assistant.use` anahtarı kaldı. Y3-5a istemci ekranlarındaki üretim düğmelerini,
-- iki sunucu programını (yazı taslağı ve yardım) ve model sağlayıcı katmanını söktü; bu anahtarı okuyan hiçbir
-- politika, işlev ya da istemci kapısı kalmadı. Bu migration public.role_can (text, text) işlevinin `case`
-- gövdesinden `assistant.use` satırını çıkarır: başka anahtar, değer ve sıra DEĞİŞMEZ; matriste tanımsız kalan
-- anahtar `else false` koluna düşer (hiçbir rol bu anahtarla geçemez).
-- Kaynak: docs/superpowers/plans/2026-11-12-y3-platform-ve-web-yuzeyleri-plani.md (Koşu Y3-5).
--
-- DEĞİŞMEYENLER: yalnız public.role_can(text, text); başka işleve, tabloya, politikaya, tetikleyiciye ya da
-- indekse dokunulmaz; erişim hakkı (yetki verme ya da alma) ifadesi yazılmaz — işlevin ACL'si ve sahipliği
-- create or replace ile korunur. Bu migration audit_log'a satır yazmaz.
--
-- GÖVDE KAYNAĞI — role_can: KATALOGDUR (yerel pg_get_functiondef, Y3-5a başında alındı) — başka bir migration
-- dosyasından KOPYALANMAZ. Katalogdaki 31 matris satırından `assistant.use` çıkar, kalan 30 satır katalogdaki
-- SIRAYLA, satır içi yorumları ve hizalamasıyla yazılır; nitelikler (STABLE, invoker, search_path) aynen kalır.
--
-- SON DENETİM (do-block, aşağıda): (a) gövdesi `assistant.use` anan public işlev 0; (b) owner için
-- assistant.use false; (c) owner için org.settings true; (d) admin için org.settings true; (e) role_can
-- STABLE, invoker, search_path=public. Tutmayan her madde migration'ı düşürür.
--
-- Ölçüm notları (yerel katalog, db reset sonrası, son damga 20261112170000 durumuna göre): gövdesi
-- `assistant.use` anan public işlev 1 (role_can) → 0; role_can matris satırı sayısı 31 → 30; role_can ACL'si
-- (postgres / authenticated / service_role / anon yürütme) ve nitelikleri DEĞİŞMEZ; public işlev sayısı (217)
-- DEĞİŞMEZ.
--
-- GERİ ALMA: bu migration canlıya GİTMEZ (canlı ortam Y0'da kapandı); yalnız yerelde uygulanır. Geri dönüş bu
-- dosyanın supabase/migrations/ altından çıkarılıp `npx -y supabase@2.122.0 db reset` ile yapılmasıdır;
-- role_can, kaldırılan anahtarı da içeren 31 satırlı önceki matrisine döner (önceki tanım
-- 20261112130000_y2_org_subscription_izni.sql dosyasındaki gövdedir).

-- ════════════════════════════════════════════════════════════════════
-- 1. role_can — assistant.use satırı çıkar (gövde katalogdan, kalan 30 satır birebir)
-- ════════════════════════════════════════════════════════════════════

create or replace function public.role_can(p_role text, p_permission text)
 returns boolean
 language sql
 stable
 set search_path to 'public'
as $function$
  select case p_permission
    when 'org.settings'         then p_role in ('owner','admin')
    when 'org.privacy'          then p_role in ('owner','admin') -- G55 KARAR-019: KVKK yönetimi (rıza/hukuki metin/saklama) admin'e açıldı
    when 'org.audit'            then p_role = 'owner'            -- G55 KARAR-022: denetim izi (get_audit_entries + kısıtlı fatura/tahsilat) YALNIZ owner — denetlenen kişi kendi izini okumamalı
    when 'member.invite'        then p_role in ('owner','admin')
    when 'child.create'         then p_role in ('owner','admin')
    when 'class.manage'         then p_role in ('owner','admin')
    when 'attendance.take'      then p_role in ('owner','admin','teacher')
    when 'attendance.history'   then p_role in ('owner','admin')
    when 'report.write'         then p_role in ('owner','admin','teacher')
    when 'announcement.publish' then p_role in ('owner','admin','teacher')
    when 'fees.manage'          then p_role in ('owner','admin','accounting')
    when 'lottery.manage'       then p_role in ('owner','admin')
    when 'messages.center'      then p_role in ('owner','admin')
    when 'calendar.manage'      then p_role in ('owner','admin')
    when 'health.manage'        then p_role in ('owner','admin','teacher')
    when 'documents.manage'     then p_role in ('owner','admin','teacher')
    when 'absence.resolve'      then p_role in ('owner','admin','teacher')
    when 'contacts.approve'     then p_role in ('owner','admin')
    when 'staff.manage'         then p_role in ('owner','admin')
    when 'leave.manage'         then p_role in ('owner','admin')
    when 'transport.manage'     then p_role in ('owner','admin')
    when 'expense.manage'       then p_role in ('owner','admin','accounting')
    when 'reminders.use'        then p_role in ('owner','admin','accounting')
    when 'org.admin'            then p_role in ('owner','admin')
    when 'org.staff'            then p_role in ('owner','admin','teacher')
    when 'children.finance'     then p_role in ('owner','admin','accounting')
    when 'locations.manage'     then p_role in ('owner','admin')
    when 'bulletin.write'       then p_role in ('owner','admin','teacher')
    when 'attendance.alerts'    then p_role in ('owner','admin')
    when 'analytics.view'       then p_role in ('owner','admin') -- G87: /reports/analytics + Duyurular Analitik sekmesi
    else false
  end;
$function$;

-- ════════════════════════════════════════════════════════════════════
-- 2. Son denetim — tutmazsa migration düşer
-- ════════════════════════════════════════════════════════════════════

do $y35a$
declare
  v_sayi int;
begin
  -- (a) gövdesi assistant.use anan public işlev yok
  select count(*)::int into v_sayi
    from pg_proc p
   where p.pronamespace = 'public'::regnamespace
     and p.prosrc like '%assistant.use%';
  if v_sayi <> 0 then
    raise exception 'Y3-5a son denetim (a): govdesi assistant.use anan public islev sayisi 0 olmali, bulunan %', v_sayi;
  end if;

  -- (b) owner artık assistant.use ile geçemez
  if public.role_can('owner', 'assistant.use') is distinct from false then
    raise exception 'Y3-5a son denetim (b): role_can(owner, assistant.use) false olmali';
  end if;

  -- (c) owner org.settings ile geçer
  if public.role_can('owner', 'org.settings') is distinct from true then
    raise exception 'Y3-5a son denetim (c): role_can(owner, org.settings) true olmali';
  end if;

  -- (d) admin org.settings ile geçer
  if public.role_can('admin', 'org.settings') is distinct from true then
    raise exception 'Y3-5a son denetim (d): role_can(admin, org.settings) true olmali';
  end if;

  -- (e) işlev nitelikleri korundu: STABLE, invoker, search_path=public
  select count(*)::int into v_sayi
    from pg_proc p
   where p.oid = 'public.role_can(text,text)'::regprocedure
     and p.provolatile = 's'
     and p.prosecdef = false
     and p.proconfig = array['search_path=public']::text[];
  if v_sayi <> 1 then
    raise exception 'Y3-5a son denetim (e): role_can nitelikleri (stable / invoker / search_path) korunmadi';
  end if;

  raise notice 'Y3-5a son denetim: role_can matrisinden assistant.use cikti, govdesi assistant.use anan public islev 0, nitelikler korundu';
end
$y35a$;
