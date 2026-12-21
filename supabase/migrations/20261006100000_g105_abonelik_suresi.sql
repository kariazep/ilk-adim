-- 20261006100000_g105_abonelik_suresi.sql — G105 (K-G105-1…7): abonelik süresi sunucuda zorlanır
--
-- Sorun: arayüz süresi dolan okulu "Aboneliğiniz sona erdi" sayfasına yolluyor, ama sunucu
-- isteği kabul etmeye devam ediyordu. 86 kapılı işlev aboneliğin yalnız DURUMUNA bakıyor,
-- bitiş tarihine bakmıyordu; doğrudan yazılan 9 tabloda ve 2 depolama kovasında abonelik
-- koşulu hiç yoktu. Kaynak: docs/superpowers/specs/2026-10-06-g105-abonelik-suresi-sunucu-
-- zorlamasi-design.md (§3, §5.1–§5.3) ve docs/superpowers/plans/2026-10-06-g105-abonelik-
-- suresi-sunucu-zorlamasi.md (Koşu A, T1).
--
-- Tek tanım — geçerli abonelik: okulun açık abonelik satırı var, status active ya da
-- trialing VE current_period_end > now(). Süre uzatılınca erişim kendiliğinden açılır;
-- durum çeviren iş yoktur. Bu migration Koşu A'dır (var olan yüzey):
--   1) abonelik_donemi_gecerli(p_org, p_bitis): tarih geçmemişse true; geçmişse YALNIZ
--      aal2 platform yetkilisinin o okulda açık destek oturumu varsa true (K-G105-3).
--      Yalnız SECURITY DEFINER işlevlerin içinden çağrılır; hiçbir role EXECUTE verilmez.
--   2) Var olan 84 kapılı işlev (86 kapı) KATALOGDAN yeniden yazılır: durum koşulunun
--      hemen ardına dönem koşulu eklenir. İki işlev bilinçli olarak dışarıda kalır:
--      admin_get_org_usage (süresi dolmuş okulda paket bilgisi görünmeye devam etsin) ve
--      get_pending_counts (bildirim zili muaf sayfalardan dakikada bir çağrılır).
--      Yeniden yazım tek do ifadesidir: önce hesaplanır, uygulamadan ÖNCE doğrulanır
--      (84 işlev / 86 kapı, "yalnız ekleme" eşitliği), sonra uygulanır, her işlevde
--      pg_proc niteliklerinin değişmediği karşılaştırılır. Açık gövde KOPYALANMAZ.
--   3) abonelik_gecerli(p_org): tetikleyici, depolama politikaları ve sonraki koşular için
--      tek sorgu noktası. Üye olmayan çağıran için her zaman false; hiçbir girdide NULL
--      döndürmez.
--   4) abonelik_yazma_bekci(): SECURITY INVOKER satır tetikleyicisi, 9 tabloda; çağıran rol
--      authenticated ya da anon iken süresi dolan okulda INSERT / UPDATE / DELETE'te
--      abonelik_yok fırlatır. Okuma açıktır; organizations, profiles ve org-logos kovası
--      kimlik bilgisi olduğu için bilinçli istisnadır.
--   5) storage.objects: child-photos ve report-photos için 3 kısıtlayıcı politika.
--
-- Kuruluş sırası BAĞLAYICIDIR: (1) abonelik_donemi_gecerli → (2) yeniden yazım döngüsü →
-- (3) abonelik_gecerli → (4) abonelik_yazma_bekci → (5) dosya sonu: tetikleyiciler ve
-- politikalar. abonelik_gecerli gövdesi kapı biçimindedir: döngüden ÖNCE kurulursa döngü
-- onu da seçerdi (dönem koşulu iki kez eklenir, sayım kilidi migration'ı düşürürdü). Bu
-- yüzden döngüden SONRA kurulur; ayrıca döngü adı ve gövdesinde dönem çağrısı geçen
-- işlevi seçmez (çift savunma).
--
-- Muafiyetin iki sınırı (K-G105-5): lottery_set_stage ve lottery_draw Edge Function
-- tarafından servis rolüyle çağrılır (auth.uid() boştur), destek muafiyetine ulaşmaz;
-- ayrıca SECURITY DEFINER işlevlerin ve service_role'ün yazması tetikleyiciye takılmaz
-- (onların kapısı yeniden yazılan işlevlerdir).
--
-- GERİ ALMA (ters sıra; Koşu C ve Koşu B ÖNCE geri alınır — spec §8. Her adımdaki SQL,
-- satır başındaki "-- " kaldırılarak olduğu gibi çalıştırılır; veri değişikliği yoktur):
-- 1) Depolama politikaları:
--   drop policy if exists abonelik_kapisi_insert on storage.objects;
--   drop policy if exists abonelik_kapisi_update on storage.objects;
--   drop policy if exists abonelik_kapisi_delete on storage.objects;
-- 2) Dokuz tablodaki tetikleyiciler:
--   drop trigger if exists abonelik_yazma_bekci on public.announcement_templates;
--   drop trigger if exists abonelik_yazma_bekci on public.announcements;
--   drop trigger if exists abonelik_yazma_bekci on public.attendance;
--   drop trigger if exists abonelik_yazma_bekci on public.class_teachers;
--   drop trigger if exists abonelik_yazma_bekci on public.classes;
--   drop trigger if exists abonelik_yazma_bekci on public.daily_reports;
--   drop trigger if exists abonelik_yazma_bekci on public.events;
--   drop trigger if exists abonelik_yazma_bekci on public.locations;
--   drop trigger if exists abonelik_yazma_bekci on public.user_locations;
-- 3) Tetikleyici işlevi:
--   drop function if exists public.abonelik_yazma_bekci();
-- 4) 84 işlevden dönem koşulu çıkarılır (ileri yönün aynası; 84 işlev / 86 kapı değilse
--    ifade HATA verir ve hiçbir işlev değişmez):
--   do $geri$
--   declare
--     r record;
--     v_islev int := 0;
--     v_kapi int := 0;
--   begin
--     for r in
--       select p.oid, pg_get_functiondef(p.oid) as tanim
--         from pg_proc p
--        where p.pronamespace = 'public'::regnamespace
--          and p.prokind = 'f'
--          and p.proname::text <> 'abonelik_gecerli'
--          and p.prosrc ~ $r$abonelik_donemi_gecerli\($r$
--        order by p.proname, p.oid
--     loop
--       v_islev := v_islev + 1;
--       v_kapi := v_kapi + (select count(*) from regexp_matches(r.tanim,
--         $r$\s+and\s+public\.abonelik_donemi_gecerli\([^()]*\)$r$, 'g'));
--       execute regexp_replace(r.tanim,
--         $r$\s+and\s+public\.abonelik_donemi_gecerli\([^()]*\)$r$, '', 'g');
--     end loop;
--     if v_islev <> 84 or v_kapi <> 86 then
--       raise exception 'G105 geri alma: beklenen 84 islev / 86 kapi, bulunan % / %', v_islev, v_kapi;
--     end if;
--   end
--   $geri$;
-- 5) Yardımcıları düşürmeden önce denetim (üç G105 işlevi dışında bu adları anan işlev
--    kalmışsa hata — önce Koşu B ve Koşu C geri alınmalıdır):
--   do $geri$
--   declare
--     v_adlar text;
--   begin
--     select string_agg(p.proname::text, ', ' order by p.proname) into v_adlar
--       from pg_proc p
--      where p.pronamespace = 'public'::regnamespace
--        and p.proname::text <> all (array['abonelik_gecerli', 'abonelik_donemi_gecerli', 'abonelik_yazma_bekci'])
--        and (p.prosrc ~ $r$abonelik_gecerli\($r$ or p.prosrc ~ $r$abonelik_donemi_gecerli\($r$);
--     if v_adlar is not null then
--       raise exception 'G105 geri alma: yardimcilari hala cagiran islevler var: %', v_adlar;
--     end if;
--   end
--   $geri$;
-- 6) Yardımcı işlevler:
--   drop function public.abonelik_gecerli(uuid);
--   drop function public.abonelik_donemi_gecerli(uuid, timestamptz);

-- ════════════════════════════════════════════════════════════════════
-- 1. abonelik_donemi_gecerli(p_org, p_bitis) — dönem geçerli mi?
--    case bilinçlidir: tarih geçerliyken destek sorgusu hiç çalışmaz. Hiçbir girdide
--    NULL döndürmez (p_bitis NULL ise else dalı, exists ise her zaman true / false).
--    Yalnız-DEFINER-içi yardımcı: dört rolden de revoke (CLAUDE.md G40 dar duruş);
--    çağıran işlevlerin sahibi postgres'tir, sahibin EXECUTE hakkı kalır.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.abonelik_donemi_gecerli(p_org uuid, p_bitis timestamptz)
returns boolean
language sql stable security definer set search_path = public
as $$
  select case
    when p_bitis > now() then true
    else exists (
      select 1 from support_sessions ss
      where ss.admin_id = auth.uid() and ss.organization_id = p_org
        and ss.ended_at is null and ss.expires_at > now()
        and (select pr.is_platform_admin from profiles pr where pr.id = auth.uid())
        and coalesce((select auth.jwt() ->> 'aal'), 'aal1') = 'aal2')
  end
$$;
revoke all on function public.abonelik_donemi_gecerli(uuid, timestamptz)
  from public, anon, authenticated, service_role;

-- ════════════════════════════════════════════════════════════════════
-- 2. Var olan kapıların yeniden yazımı — 84 işlev / 86 kapı, TEK do ifadesi.
--    Kural: durum koşulunun hemen ardına dönem koşulu gelir.
--      önce:  s.status in ('active', 'trialing')
--      sonra: s.status in ('active', 'trialing') and public.abonelik_donemi_gecerli(
--             s.organization_id, s.current_period_end)
--    Takma adsız yazımda kolonlar da takma adsız yazılır. Desen \m (sözcük başı) ile
--    başlar: değişken adının kuyruğu (ör. v_status) eşleşmez. Seçimden dört ad dışlanır:
--    iki bilinçli istisna ile bu migration'ın iki yardımcısı (abonelik_gecerli döngüden
--    SONRA kurulur; gövdesinde dönem çağrısı geçen işlev de seçilmez).
--    Ön koşullar (ölçüldü): 86 işlevin hiçbirinde current_period_end adı geçmez, hiçbirinde
--    organization_id / current_period_end / status adlı parametre, OUT kolonu ya da yerel
--    değişken yoktur; takma adsız 17 kapılı işlevde #variable_conflict yönergesi yoktur.
-- ════════════════════════════════════════════════════════════════════

do $yeniden$
declare
  r        record;
  v_islev  int;
  v_kapi   int;
  v_adlar  text;
  v_kalan  text[];
begin
  -- (1) HESAPLA — bu adımda veritabanında hiçbir işlev değişmez. Geçici tablo bloğun İÇİNDE
  --     kurulur: bu ifade bitene dek yaşar, işlem sınırından bağımsızdır.
  create temp table g105_yeniden (
    oid       oid,
    ad        text,
    eski      text,
    yeni      text,
    kapi      int,
    nitelik   jsonb,
    aciklama  text
  ) on commit drop;

  insert into g105_yeniden (oid, ad, eski, yeni, kapi, nitelik, aciklama)
  select t.oid,
         t.ad,
         t.eski,
         regexp_replace(
           t.eski,
           $r$((\w+\.)?)\mstatus(\s+in\s*\(\s*'(?:active|trialing)'\s*,\s*'(?:active|trialing)'\s*\))$r$,
           $r$\1status\3 and public.abonelik_donemi_gecerli(\1organization_id, \1current_period_end)$r$,
           'g'),
         (select count(*)::int
            from regexp_matches(
              t.eski,
              $r$\mstatus\s+in\s*\(\s*'(?:active|trialing)'\s*,\s*'(?:active|trialing)'\s*\)$r$,
              'g')),
         t.nitelik,
         t.aciklama
    from (select p.oid,
                 p.proname::text as ad,
                 pg_get_functiondef(p.oid) as eski,
                 to_jsonb(p) - 'prosrc' - 'xmin' as nitelik,
                 obj_description(p.oid, 'pg_proc') as aciklama
            from pg_proc p
           where p.pronamespace = 'public'::regnamespace
             and p.prokind = 'f'
             and p.prosrc ~ $r$\mstatus\s+in\s*\(\s*'(active|trialing)'\s*,\s*'(active|trialing)'\s*\)$r$
             and p.proname::text <> all (array['admin_get_org_usage', 'get_pending_counts',
                                               'abonelik_gecerli', 'abonelik_donemi_gecerli'])
             and p.prosrc !~ $r$abonelik_donemi_gecerli\($r$) t;

  -- (2) DOĞRULA — HİÇBİR execute'tan ÖNCE. Sayım kilidi: 84 işlev / 86 kapı (canlı şema
  --     yerelden farklıysa yayın burada durur, hiçbir işlev değişmeden).
  select count(*), coalesce(sum(kapi), 0)
    into v_islev, v_kapi
    from g105_yeniden;
  if v_islev <> 84 or v_kapi <> 86 then
    raise exception 'G105: beklenen 84 islev / 86 kapi, bulunan % islev / % kapi', v_islev, v_kapi;
  end if;

  -- Yeni tanımı eskisiyle aynı kalan işlev: desen hiçbir şey eklememiş demektir.
  select string_agg(ad, ', ' order by ad) into v_adlar
    from g105_yeniden
   where yeni = eski;
  if v_adlar is not null then
    raise exception 'G105: yeniden yazim degisiklik uretmedi: %', v_adlar;
  end if;

  -- "Yalnız ekleme" eşitliği: eklenen metin yeni tanımdan çıkarılınca eski tanım BİREBİR
  -- elde edilmelidir.
  select string_agg(ad, ', ' order by ad) into v_adlar
    from g105_yeniden
   where regexp_replace(
           yeni,
           $r$\s+and\s+public\.abonelik_donemi_gecerli\((\w+\.)?organization_id,\s*(\w+\.)?current_period_end\)$r$,
           '',
           'g') <> eski;
  if v_adlar is not null then
    raise exception 'G105: yalniz-ekleme esitligi tutmadi: %', v_adlar;
  end if;

  -- (3) UYGULA — ad sırasıyla. Her işlevde pg_proc satırının prosrc DIŞINDAKİ tüm kolonları
  --     (sahiplik, erişim hakları, security definer, ayarlar, uçuculuk, paralellik, maliyet,
  --     varsayılan argümanlar, dönüş türü) ve açıklaması önce / sonra karşılaştırılır.
  for r in select * from g105_yeniden order by ad, oid loop
    execute r.yeni;
    if (select to_jsonb(p) - 'prosrc' - 'xmin' from pg_proc p where p.oid = r.oid)
         is distinct from r.nitelik
       or obj_description(r.oid, 'pg_proc') is distinct from r.aciklama then
      raise exception 'G105: islev nitelikleri ya da aciklamasi degisti: %', r.ad;
    end if;
  end loop;

  -- (4) SON DENETİM — dönem koşulsuz kapı kalan işlev kümesi TAM OLARAK iki bilinçli istisnadır
  --     (desen: kapının ardından dönem çağrısı GELMEYEN; negatif ileri bakış). abonelik_gecerli
  --     henüz kurulmadığı için bu kümede yer almaz.
  select array_agg(p.proname::text order by p.proname)
    into v_kalan
    from pg_proc p
   where p.pronamespace = 'public'::regnamespace
     and p.prosrc ~ $r$\mstatus\s+in\s*\(\s*'(?:active|trialing)'\s*,\s*'(?:active|trialing)'\s*\)(?!\s+and\s+public\.abonelik_donemi_gecerli\()$r$;
  if v_kalan is distinct from array['admin_get_org_usage', 'get_pending_counts'] then
    raise exception 'G105: donem kosulsuz kapi kalan islevler beklenenden farkli: %', v_kalan;
  end if;

  raise notice 'G105: % islev / % kapi yeniden yazildi', v_islev, v_kapi;
end
$yeniden$;

-- ════════════════════════════════════════════════════════════════════
-- 3. abonelik_gecerli(p_org) — okulun aboneliği geçerli mi? Döngüden SONRA kurulur.
--    Gövdedeki tek kapı, döngünün ürettiği yazımla aynıdır; bekçi bu işlevi dönemli
--    kapılı 85. işlev sayar. current_org_ids() koşulu işlevin başka okulun abonelik
--    durumunu sorgulamak için kullanılmasını engeller (üye olmayan için her zaman false;
--    aktif üyelik ve destek oturumundaki okul bu kümededir). coalesce(…, false)
--    bilinçlidir: p_org boşsa in ifadesi NULL üretir ve PL/pgSQL'de "if not NULL" dalı
--    çalışmaz — kapı sessizce geçilirdi (Aşama 7 dersi: kapıda NULL fail-closed sarmalanır).
--    Tetikleyici ve politika ifadesi ifadeyi çalıştıran rolün yetkisiyle değerlendirildiği
--    için authenticated'a EXECUTE verilir (mfa_dogrulanmis_faktor_var emsali).
-- ════════════════════════════════════════════════════════════════════

create or replace function public.abonelik_gecerli(p_org uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select coalesce(
    p_org in (select public.current_org_ids())
    and exists (
      select 1 from subscriptions s
      where s.organization_id = p_org
        and s.status in ('active','trialing') and public.abonelik_donemi_gecerli(s.organization_id, s.current_period_end)),
    false)
$$;
revoke all on function public.abonelik_gecerli(uuid) from public, anon, authenticated;
grant execute on function public.abonelik_gecerli(uuid) to authenticated, service_role;

-- ════════════════════════════════════════════════════════════════════
-- 4. abonelik_yazma_bekci() — doğrudan yazma bekçisi (tetikleyici işlevi).
--    SECURITY INVOKER ve current_user'a bakar: current_user, ifadeyi çalıştıran roldür.
--    Doğrudan istek ve SECURITY INVOKER işlevler (save_attendance, save_daily_reports)
--    authenticated olarak çalışır ve bekçiden geçer. SECURITY DEFINER işlevler (sahibi
--    postgres), service_role, zincirleme silmeler ve zamanlanmış işler bekçiyi atlar.
--    Hata abonelik_yok'tur (P0001) ve INSERT, UPDATE ve DELETE'te aynı, açık hatadır.
--    INSERT'te satır tetikleyicisi satır düzeyi güvenliğin with check denetiminden önce
--    çalışır; UPDATE ve DELETE'te ise using süzgeci önce uygulanır ve tetikleyici yalnız
--    kullanıcının görebildiği satırlarda çalışır. Okulun kendi kullanıcısı satırlarını
--    gördüğü için üç komutta da açık hata alır (kısıtlayıcı politika UPDATE / DELETE'te
--    satırı sessizce süzerdi ve arayüz bunu başarı sayardı).
--    Gövde subscriptions adını anmaz; kapı tanımı yalnız abonelik_gecerli'dedir.
--    Tetikleyici işlevi EXECUTE hakkı aramaz (yetki CREATE TRIGGER anında denetlenir).
-- ════════════════════════════════════════════════════════════════════

create or replace function public.abonelik_yazma_bekci()
returns trigger
language plpgsql security invoker set search_path = public
as $$
begin
  if current_user in ('authenticated', 'anon') then
    if tg_op in ('UPDATE', 'DELETE') and not public.abonelik_gecerli(old.organization_id) then
      raise exception 'abonelik_yok';
    end if;
    if tg_op in ('INSERT', 'UPDATE') and not public.abonelik_gecerli(new.organization_id) then
      raise exception 'abonelik_yok';
    end if;
  end if;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end
$$;
revoke all on function public.abonelik_yazma_bekci() from public, anon, authenticated, service_role;

-- ════════════════════════════════════════════════════════════════════
-- 5. Tetikleyiciler (9 tablo) ve depolama politikaları (2 kova) — DOSYANIN SONU.
--    Kurulum tablo kilidi alır (storage.objects üzerinde politika ACCESS EXCLUSIVE):
--    aşağıdaki kilit zaman aşımı 5 sn'dir, kilit alınamazsa migration düşer ve veri
--    değişmez (spec §8; yayın düşük trafikli saatte yapılır).
--    Tablo kümesi katalogdan türetilir: authenticated rolünün tablo düzeyinde INSERT /
--    UPDATE / DELETE hakkı olan public tabloları. Küme tam olarak aşağıdaki dokuz ad
--    değilse hata verilir (sayım kilidi; 95_g40_grant_paritesi.sql iddia 8 aynı kümeyi
--    sabitler). organizations ve profiles yalnız KOLON düzeyinde haklıdır ve bilinçli
--    istisnadır; tetikleyici adı sabittir (bekçi ada ve tanıma dayanır).
-- ════════════════════════════════════════════════════════════════════

set lock_timeout = '5s';

do $tetik$
declare
  v_bulunan  text[];
  v_ad       text;
begin
  select array_agg(c.relname::text order by c.relname)
    into v_bulunan
    from pg_class c
   where c.relnamespace = 'public'::regnamespace
     and c.relkind = 'r'
     and (has_table_privilege('authenticated', c.oid, 'INSERT')
       or has_table_privilege('authenticated', c.oid, 'UPDATE')
       or has_table_privilege('authenticated', c.oid, 'DELETE'));
  if v_bulunan is distinct from array['announcement_templates', 'announcements', 'attendance',
       'class_teachers', 'classes', 'daily_reports', 'events', 'locations', 'user_locations'] then
    raise exception 'G105: dogrudan yazma hakki olan tablo kumesi beklenenden farkli: %', v_bulunan;
  end if;
  foreach v_ad in array v_bulunan loop
    execute format($f$
      create trigger abonelik_yazma_bekci
        before insert or update or delete on public.%I
        for each row execute function public.abonelik_yazma_bekci()
    $f$, v_ad);
  end loop;
end
$tetik$;

-- Depolama: tetikleyici storage.objects üzerinde kurulamaz (tablo depolama hizmetine aittir);
-- repodaki emsal kısıtlayıcı politikadır (destek_salt_okuma_*, 20260828200000). case
-- bilinçlidir: kimlik dönüşümü yalnız yolu okul kimliğiyle başlayan iki kovada yapılır;
-- org-logos açık kalır. Reddedilen yükleme 42501 ile döner.

create policy abonelik_kapisi_insert on storage.objects
  as restrictive for insert to authenticated
  with check (
    case when bucket_id in ('child-photos', 'report-photos')
         then public.abonelik_gecerli(((storage.foldername(name))[1])::uuid)
         else true end);

create policy abonelik_kapisi_update on storage.objects
  as restrictive for update to authenticated
  using (
    case when bucket_id in ('child-photos', 'report-photos')
         then public.abonelik_gecerli(((storage.foldername(name))[1])::uuid)
         else true end)
  with check (
    case when bucket_id in ('child-photos', 'report-photos')
         then public.abonelik_gecerli(((storage.foldername(name))[1])::uuid)
         else true end);

create policy abonelik_kapisi_delete on storage.objects
  as restrictive for delete to authenticated
  using (
    case when bucket_id in ('child-photos', 'report-photos')
         then public.abonelik_gecerli(((storage.foldername(name))[1])::uuid)
         else true end);

reset lock_timeout;
