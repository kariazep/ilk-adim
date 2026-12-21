-- 20261112150000_y3_destek_platform_duyurusu.sql — Y3-2a: destek, destek oturumu ve platform duyurusu
-- yüzeyinin veritabanından sökümü
--
-- Amaç: yerel Windows geçişinde (tek okul, tek yönetici; ürün sahibi, destek ekibi ve platform duyurusu YOK)
-- destek talebi (support_tickets, support_messages), destek oturumu (support_sessions) ve platform duyurusu
-- (platform_announcements) yüzeyinin sunucu tarafı kalkar. Web yarısı Y3-2b'de söküldü: arayüz bu RPC'leri
-- artık çağırmaz, profiles.is_platform_admin kolonunu seçmez. Bu dosyadan sonra public şemada `admin_` ile
-- başlayan işlev KALMAZ.
-- Kaynak: docs/superpowers/plans/2026-11-12-y3-platform-ve-web-yuzeyleri-plani.md (Koşu Y3-2a) ve koşu kartı;
-- Fable kararları: F1 get_retention_summary ve purge_audit_log'daki saklama muafiyeti (destek ve destek
-- talebi eylemleri) düşer, üreticisi kalmadı · F2 ef_rol_baglami dönüşünden salt okuma anahtarı tümden düşer
-- (dönüş yalnız role + kaynak) · F3 yedi işlev LİTERAL SİLME ile yeniden kurulur (YÖNTEM) · F4 pgTAP tarafında
-- (destek dışı iddialar 141 Bölüm H'ye taşındı) · F5 audit_log_action_id_idx düşer (Y3-1 kaydı: tüketicisi
-- kalmadı).
--
-- DEĞİŞMEYENLER: organizations.status kolonu ve organizations_status_check kısıtı; set_member_status ve
-- organization_members.status (üye askısı); audit_log tablosu, kısıtları, politikaları ve satırları (YALNIZ
-- audit_log_action_id_idx düşer); mfa_* işlevleri; eposta_dogrulanmis(); request_ip(); rate_limit*;
-- lottery_public_* ve prereg_*; purge_audit_log_null_org. Üyelik yardımcılarında G43 K1 okul askı süzgeci
-- (organizations.status = 'active') ve G110 e-posta doğrulama kapısı (eposta_dogrulanmis()) AYNEN kalır; yalnız
-- destek oturumu (sanal üyelik) dalı düşer. Bu migration yeni tablo, politika, tetikleyici, işlev ya da indeks
-- YARATMAZ; yetki verme ya da alma ifadesi YAZMAZ (yedi işlevin ACL'si create or replace ile korunur).
--
-- YÖNTEM — yedi işlevin (current_org_ids, current_role, ef_rol_baglami, g41_actor_role, get_pending_counts,
-- get_retention_summary, purge_audit_log) gövdesi bu dosyaya KOPYALANMAZ: pg_get_functiondef ile çalışma anında
-- katalogdan okunur (CR'den arındırılır) ve parçalar SIRAYLA silinir. Her parçanın eşleşme sayısı bir önceki
-- parçanın çıktısı (ardışık metin) üzerinde ölçülür ve kilitlidir; tutmazsa, yeni metin eskiyle aynıysa,
-- yorumsuz yeni gövdede support_sessions / is_platform_admin / destek / salt_okuma / support izi kalırsa ya da
-- pg_proc nitelikleri (prosrc dışında) ile açıklama değişirse migration hiçbir şey uygulamadan düşer. Böylece
-- gövdenin elle yeniden yazımı ve migration-not-in-guard'ın yasakladığı alt sorgu kalıbının bu dosyaya girmesi
-- engellenir. Y2-2 (20261112100000_y2_abonelik_kapilari_sokumu.sql, bölüm 4b) aynı kalıbı kullanmıştı.
--   Düşen nesneler:
--     tablolar (4): support_messages, support_sessions, support_tickets, platform_announcements;
--     işlevler (31): 14 admin_* (admin_bulk_close_support_tickets, admin_close_support_ticket,
--       admin_end_all_support_sessions, admin_get_support_cooldown, admin_get_support_ticket,
--       admin_list_platform_announcements, admin_list_support_sessions, admin_list_support_tickets,
--       admin_mark_support_ticket_read, admin_reply_support_ticket, admin_save_platform_announcement,
--       admin_set_support_priority, admin_start_support_session, admin_unpublish_platform_announcement);
--       11 okul / duyuru RPC'si (open_support_ticket, reply_support_ticket, close_support_ticket,
--       mark_support_ticket_read, get_my_support_session, list_my_support_sessions, decide_support_write,
--       end_support_session, expire_support_sessions, finalize_support_attachment_row,
--       get_active_platform_announcements); 3 tetikleyici / politika işlevi (destek_yazma_bekci,
--       destek_yazma_engelli, platform_duyuru_degisti); get_my_suspended_orgs; 2 bayrak işlevi
--       (protect_platform_admin_flag, hesap_dogrulanmis_faktor_var);
--     82 tabloda destek_yazma_bekci tetikleyicisi, platform_duyuru_yayin ve protect_platform_admin
--       tetikleyicileri; depolamada destek_salt_okuma_insert / _update / _delete politikaları, realtime'da
--       platform_duyuru_dinle politikası; cron işi expire-support-sessions; support-attachments kovası;
--       profiles.is_platform_admin kolonu; audit_log_action_id_idx indeksi.
--   Varlık koşulu ve zincirleme düşürme ifadeleri YAZILMAZ: eksik nesne hata versin, sayım kilitleri bunu
--   bekler. Sondaki sigorta (do-block) kalan sayıları kilitler; tutmazsa migration düşer.
--
-- Ölçüm notları (yerel katalog; 20261112140000 durumu → bu dosyadan sonra): public işlev 262 → 231 · BASE TABLE
-- 86 → 82 · cron işi 9 → 8 · depolama kovası 9 → 8 · mfa_aal2_kapisi politikası 86 → 82 · public politika
-- 241 → 234 · storage politika 16 → 13 · realtime politika 1 → 0 · destek_yazma_bekci tetikleyicisi 82 → 0 ·
-- gövdesinde eposta_dogrulanmis geçen işlev 8 → 6 · request_ip geçen işlev 6 → 5 · mfa_gerekli fırlatan işlev
-- 15 → 2. cron.job_run_details'taki eski çalışma kayıtları zararsızdır (db reset siler).
--
-- GERİ ALMA: bu migration canlıya GİTMEZ (canlı ortam Y0'da kapandı); yalnız yerelde uygulanır. Geri dönüş bu
-- dosyanın supabase/migrations/ altından çıkarılıp `npx -y supabase@2.122.0 db reset` ile yapılmasıdır; düşen
-- nesneler ve yedi işlevin gövdesi 20261112140000 damgasındaki durumuna döner. Gövde kaynağı yerel katalogdur
-- (db reset sonrası pg_get_functiondef) ya da Y0 dökümüdür
-- (docs/superpowers/specs/2026-11-12-y0-katalog-dokumu/fonksiyonlar.sql); gövde başka bir migration dosyasından
-- kopyalanarak geri kurulmaz.

-- ════════════════════════════════════════════════════════════════════
-- 1. Depolama politikaları ve destek_yazma_engelli() — politikalar ÖNCE (işleve bağımlıdır)
-- ════════════════════════════════════════════════════════════════════

drop policy destek_salt_okuma_insert on storage.objects;
drop policy destek_salt_okuma_update on storage.objects;
drop policy destek_salt_okuma_delete on storage.objects;

drop function public.destek_yazma_engelli();

-- ════════════════════════════════════════════════════════════════════
-- 2. destek_yazma_bekci tetikleyicisi — pg_trigger'dan dinamik döngü; TAM 82 tablo (koşu başında
--    ölçülen sabit) düşer, kalan 0 olmalı; sonra tetikleyici işlevi düşer.
-- ════════════════════════════════════════════════════════════════════

do $y3t$
declare
  r        record;
  v_dusen  int := 0;
  v_kalan  int;
begin
  for r in
    select t.tgrelid::regclass as tablo
      from pg_trigger t
     where t.tgname = 'destek_yazma_bekci'
       and not t.tgisinternal
     order by t.tgrelid::regclass::text
  loop
    execute format('drop trigger destek_yazma_bekci on %s', r.tablo);
    v_dusen := v_dusen + 1;
  end loop;
  if v_dusen <> 82 then
    raise exception 'Y3-2a: destek_yazma_bekci tetikleyicisi 82 tabloda olmali, dusen %', v_dusen;
  end if;
  select count(*)::int into v_kalan from pg_trigger t where t.tgname = 'destek_yazma_bekci';
  if v_kalan <> 0 then
    raise exception 'Y3-2a: destek_yazma_bekci tetikleyicisi % tabloda kaldi', v_kalan;
  end if;
end
$y3t$;

drop function public.destek_yazma_bekci();

-- ════════════════════════════════════════════════════════════════════
-- 3. Platform duyurusu yayın hattı — tetikleyici → işlev → realtime politikası
-- ════════════════════════════════════════════════════════════════════

drop trigger platform_duyuru_yayin on public.platform_announcements;
drop function public.platform_duyuru_degisti();
drop policy platform_duyuru_dinle on realtime.messages;

-- ════════════════════════════════════════════════════════════════════
-- 4. Zamanlanmış iş — expire-support-sessions (çağırdığı expire_support_sessions() 6. bölümde düşer)
-- ════════════════════════════════════════════════════════════════════

do $y3k$
begin
  if not exists (select 1 from cron.job where jobname = 'expire-support-sessions') then
    raise exception 'Y3-2a: cron isi expire-support-sessions yok';
  end if;
  perform cron.unschedule('expire-support-sessions');
end
$y3k$;

-- ════════════════════════════════════════════════════════════════════
-- 5. LİTERAL SİLME — 7 işlev: current_org_ids, current_role, ef_rol_baglami, g41_actor_role,
--    get_pending_counts, get_retention_summary, purge_audit_log. Gövde kataloğun GÜNCEL tanımından alınır
--    (CR'den arındırılmış); her parça beklenen sayıda eşleşmek zorundadır, aksi hâlde hiçbir işlev
--    değişmeden düşer. Silinen parçalar (fiziksel satır olarak):
--      current_org_ids — union satırı ve destek oturumu dalı;
--      current_role, g41_actor_role — coalesce'in ikinci argümanı (destek oturumu alt sorgusu); kalan tek
--        argüman geçerlidir;
--      ef_rol_baglami — v_salt bildirimi; destek oturumu bloğu (yorum, aal2 dönüşü, support_sessions sorgusu,
--        found dalı) ve bitişik boş satır; kalan dört dönüşteki salt okuma çifti (parça sayımı bloktan SONRA
--        yapılır: orijinal gövdede 5 eşleşme, blok gidince 4); G110 yorumundaki "ne üyelik ne destek rolü
--        verilir" ifadesi "üyelik rolü verilmez" olur (tek DEĞİŞTİRME parçası);
--      get_pending_counts — iki bildirim, iki sayım bloğu (yorumlarıyla) ve owner / admin jsonb'sindeki iki
--        çift (10 anahtar → 8); gövdedeki konum süzgeci alt sorgusuna DOKUNULMAZ;
--      get_retention_summary — saklama muafiyetini anlatan iki yorum satırı ve muafiyet koşulu satırı (F1);
--      purge_audit_log — aynı muafiyet koşulu satırı (F1).
-- ════════════════════════════════════════════════════════════════════

do $y3l$
declare
  r          record;
  v_oid      oid;
  v_eski     text;
  v_yeni     text;
  v_kalip    text;
  v_beklenen int;
  v_sayi     int;
  v_islev    int := 0;
  v_nitelik  jsonb;
  v_aciklama text;
  v_iz       constant text := $r$support_sessions|is_platform_admin|destek|salt_okuma|support$r$;
begin
  for r in
    select t.imza, t.kaliplar, t.beklenenler, t.yeniler
      from (values
        ('public.current_org_ids()',
         array[
           $r$(?<=\n)  union\n  select s\.organization_id\n  from support_sessions s\n  where s\.admin_id = auth\.uid\(\)\n    and s\.ended_at is null\n    and s\.expires_at > now\(\)\n    and \(select p\.is_platform_admin from profiles p where p\.id = auth\.uid\(\)\)\n    and \(select public\.eposta_dogrulanmis\(\)\);[^\n]*\n$r$],
         array[1],
         array['']),
        ('public."current_role"(uuid)',
         array[
           $r$(?<=\n)      limit 1\),\n    \(select 'owner'\n       from support_sessions s\n      where s\.admin_id = auth\.uid\(\)\n        and s\.organization_id = org\n        and s\.ended_at is null\n        and s\.expires_at > now\(\)\n        and \(select p\.is_platform_admin from profiles p where p\.id = auth\.uid\(\)\)\n        and \(select public\.eposta_dogrulanmis\(\)\)[^\n]*\n(?=      limit 1\)\);)$r$],
         array[1],
         array['']),
        ('public.ef_rol_baglami(uuid)',
         array[
           $r$(?<=\n)  v_salt boolean;\n$r$,
           $r$(?<=\n)  -- G91 E4[^\n]*\n(?:  --[^\n]*\n)*  if coalesce\(\(select auth\.jwt\(\) ->> 'aal'\), 'aal1'\) <> 'aal2' then\n    return jsonb_build_object\('role', null, 'kaynak', null, 'salt_okuma', false\);\n  end if;\n\n  select \(s\.write_decision is distinct from 'approved'\) into v_salt\n  from support_sessions s\n  where s\.admin_id = auth\.uid\(\)\n    and s\.organization_id = p_org\n    and s\.ended_at is null\n    and s\.expires_at > now\(\)\n    and \(select p\.is_platform_admin from profiles p where p\.id = auth\.uid\(\)\)\n  limit 1;\n\n  if found then\n    --[^\n]*\n    return jsonb_build_object\('role', 'owner', 'kaynak', 'destek',\n +'salt_okuma', coalesce\(v_salt, true\)\);\n  end if;\n\n$r$,
           $r$, 'salt_okuma', false$r$,
           $r$ne üyelik ne destek rolü verilir$r$],
         array[1, 1, 4, 1],
         array['', '', '', 'üyelik rolü verilmez']),
        ('public.g41_actor_role(uuid, uuid)',
         array[
           $r$(?<=\n)      limit 1\),\n    \(select 'owner' from support_sessions s\n      where s\.admin_id = p_actor_id and s\.organization_id = p_org\n        and s\.ended_at is null and s\.expires_at > now\(\)\n        and \(select p\.is_platform_admin from profiles p where p\.id = p_actor_id\)\n(?=      limit 1\)\);)$r$],
         array[1],
         array['']),
        ('public.get_pending_counts(uuid, uuid)',
         array[
           $r$(?<=\n)  v_destek_yaniti int;\n$r$,
           $r$(?<=\n)  v_destek_yazma_onayi int;\n$r$,
           $r$(?<=\n)    -- destek_yaniti[^\n]*\n(?:    --[^\n]*\n)*    select count\(\*\) into v_destek_yaniti\n    from support_tickets t\n    where t\.organization_id = p_org and t\.status = 'answered'\n      and t\.last_message_at > coalesce\(t\.school_last_read_at, '-infinity'\);\n\n    -- destek_yazma_onayi[^\n]*\n(?:    --[^\n]*\n)*    select count\(\*\) into v_destek_yazma_onayi\n    from support_sessions s\n    where s\.organization_id = p_org and s\.write_requested\n      and s\.write_decision is null and s\.ended_at is null\n      and s\.expires_at > now\(\);\n\n$r$,
           $r$ 'destek_yaniti', v_destek_yaniti,\n      'destek_yazma_onayi', v_destek_yazma_onayi,$r$],
         array[1, 1, 1, 1],
         array['', '', '', '']),
        ('public.get_retention_summary(uuid)',
         array[
           $r$(?<=\n)    -- [^\n]*G38 Task 4[^\n]*\n    -- 'support'/'support_ticket'[^\n]*\n$r$,
           $r$(?<=\n)         and split_part\(al\.action, '\.', 1\) not in \('support', 'support_ticket'\)\n$r$],
         array[1, 1],
         array['', '']),
        ('public.purge_audit_log()',
         array[
           $r$(?<=\n)       and split_part\(al\.action, '\.', 1\) not in \('support', 'support_ticket'\)\n$r$],
         array[1],
         array[''])
      ) as t(imza, kaliplar, beklenenler, yeniler)
  loop
    v_oid := to_regprocedure(r.imza)::oid;
    if v_oid is null then
      raise exception 'Y3-2a literal: islev bulunamadi: %', r.imza;
    end if;
    if cardinality(r.kaliplar) <> cardinality(r.beklenenler) or cardinality(r.kaliplar) <> cardinality(r.yeniler) then
      raise exception 'Y3-2a literal: parca, sayi ve yeni metin listeleri ayni uzunlukta degil: %', r.imza;
    end if;

    -- (1) HESAPLA: CR'siz katalog tanımından, parçalar SIRAYLA silinir; her parçanın sayısı önceki
    --     parçaların çıktısında ölçülür.
    v_eski := replace(pg_get_functiondef(v_oid), chr(13), '');
    v_yeni := v_eski;
    for i in 1 .. cardinality(r.kaliplar) loop
      v_kalip := r.kaliplar[i];
      v_beklenen := r.beklenenler[i];
      select count(*)::int into v_sayi from regexp_matches(v_yeni, v_kalip, 'g');
      if v_sayi <> v_beklenen then
        raise exception 'Y3-2a literal: % icin % numarali parca % kez eslesti (beklenen %): %',
          r.imza, i, v_sayi, v_beklenen, left(v_kalip, 70);
      end if;
      v_yeni := regexp_replace(v_yeni, v_kalip, r.yeniler[i], 'g');
    end loop;

    -- (2) DOĞRULA — execute'tan ÖNCE: değişiklik var, yorumsuz sonuçta destek / sanal üyelik izi yok.
    if v_yeni = v_eski then
      raise exception 'Y3-2a literal: silme degisiklik uretmedi: %', r.imza;
    end if;
    if regexp_replace(v_yeni, '--[^\n]*', '', 'g') ~ v_iz then
      raise exception 'Y3-2a literal: destek izi kaldi: %', r.imza;
    end if;

    -- (3) UYGULA ve pg_proc niteliklerinin (prosrc dışında) ve açıklamasının değişmediğini doğrula.
    select to_jsonb(p) - 'prosrc' - 'xmin', obj_description(p.oid, 'pg_proc')
      into v_nitelik, v_aciklama
      from pg_proc p
     where p.oid = v_oid;
    execute v_yeni;
    if (select to_jsonb(p) - 'prosrc' - 'xmin' from pg_proc p where p.oid = v_oid)
         is distinct from v_nitelik
       or obj_description(v_oid, 'pg_proc') is distinct from v_aciklama then
      raise exception 'Y3-2a literal: islev nitelikleri ya da aciklamasi degisti: %', r.imza;
    end if;
    v_islev := v_islev + 1;
  end loop;

  if v_islev <> 7 then
    raise exception 'Y3-2a literal: beklenen 7 islev, islenen %', v_islev;
  end if;
  raise notice 'Y3-2a literal silme: % islev', v_islev;
end
$y3l$;

-- ════════════════════════════════════════════════════════════════════
-- 6. Düşen işlevler (26) — imzalar katalogdan; 1–3. bölümde düşen üç işlev burada TEKRARLANMAZ
-- ════════════════════════════════════════════════════════════════════

drop function public.admin_bulk_close_support_tickets(uuid[]);
drop function public.admin_close_support_ticket(uuid);
drop function public.admin_end_all_support_sessions();
drop function public.admin_get_support_cooldown(uuid);
drop function public.admin_get_support_ticket(uuid);
drop function public.admin_list_platform_announcements(jsonb);
drop function public.admin_list_support_sessions(jsonb);
drop function public.admin_list_support_tickets(text, uuid);
drop function public.admin_mark_support_ticket_read(uuid);
drop function public.admin_reply_support_ticket(uuid, text);
drop function public.admin_save_platform_announcement(jsonb);
drop function public.admin_set_support_priority(uuid, text);
drop function public.admin_start_support_session(uuid, boolean, text, uuid);
drop function public.admin_unpublish_platform_announcement(uuid);

drop function public.open_support_ticket(uuid, text, text, text, text);
drop function public.reply_support_ticket(uuid, text);
drop function public.close_support_ticket(uuid);
drop function public.mark_support_ticket_read(uuid);
drop function public.get_my_support_session();
drop function public.list_my_support_sessions(uuid);
drop function public.decide_support_write(uuid, boolean);
drop function public.end_support_session(uuid);
drop function public.expire_support_sessions();
drop function public.finalize_support_attachment_row(uuid, uuid, text, text, integer);
drop function public.get_active_platform_announcements(text);

drop function public.get_my_suspended_orgs();

-- ════════════════════════════════════════════════════════════════════
-- 7. Düşen tablolar (4) — dış anahtar sırası: önce support_messages ve support_sessions (support_tickets'a
--    bağlı), sonra support_tickets, en sonda platform_announcements. Politikalar tablolarla birlikte düşer.
-- ════════════════════════════════════════════════════════════════════

drop table public.support_messages;
drop table public.support_sessions;
drop table public.support_tickets;
drop table public.platform_announcements;

-- ════════════════════════════════════════════════════════════════════
-- 8. support-attachments kovası — depolama katmanı doğrudan silmeyi korur (storage.protect_delete): yerel
--    ayar AYNI do-block'ta, işlem boyunca açılır; kovada nesne varsa migration düşer.
-- ════════════════════════════════════════════════════════════════════

do $y3b$
declare
  v_nesne   int;
  v_silinen int;
begin
  select count(*)::int into v_nesne from storage.objects o where o.bucket_id = 'support-attachments';
  if v_nesne <> 0 then
    raise exception 'Y3-2a: support-attachments kovasinda % nesne var', v_nesne;
  end if;
  perform set_config('storage.allow_delete_query', 'true', true);
  delete from storage.buckets b where b.id = 'support-attachments';
  get diagnostics v_silinen = row_count;
  if v_silinen <> 1 then
    raise exception 'Y3-2a: support-attachments kovasi silinemedi (silinen %)', v_silinen;
  end if;
end
$y3b$;

-- ════════════════════════════════════════════════════════════════════
-- 9. profiles.is_platform_admin — ÖNCE kolona bağlı tetikleyici ve iki işlev düşer, SONRA tarama 0 ise kolon
--    düşer (public işlev gövdeleri yorumsuz, public / storage / realtime politikaları, tetikleyici tanımları,
--    görünümler). Taramada iz kalırsa migration düşer; kolon zincirleme düşürme olmadan düşer.
-- ════════════════════════════════════════════════════════════════════

drop trigger protect_platform_admin on public.profiles;
drop function public.protect_platform_admin_flag();
drop function public.hesap_dogrulanmis_faktor_var(uuid);

do $y3f$
declare
  v_sayi int;
begin
  select count(*)::int into v_sayi
    from pg_proc p
   where p.pronamespace = 'public'::regnamespace
     and regexp_replace(p.prosrc, '--[^\n]*', '', 'g') ~ 'is_platform_admin';
  if v_sayi <> 0 then
    raise exception 'Y3-2a: % public islev govdesinde is_platform_admin izi var', v_sayi;
  end if;
  select count(*)::int into v_sayi
    from pg_policies pl
   where pl.schemaname in ('public', 'storage', 'realtime')
     and (coalesce(pl.qual, '') ~ 'is_platform_admin' or coalesce(pl.with_check, '') ~ 'is_platform_admin');
  if v_sayi <> 0 then
    raise exception 'Y3-2a: % politikada is_platform_admin izi var', v_sayi;
  end if;
  select count(*)::int into v_sayi
    from pg_trigger t
   where not t.tgisinternal
     and pg_get_triggerdef(t.oid) ~ 'is_platform_admin';
  if v_sayi <> 0 then
    raise exception 'Y3-2a: % tetikleyici tanimida is_platform_admin izi var', v_sayi;
  end if;
  select count(*)::int into v_sayi
    from pg_views v
   where v.schemaname = 'public'
     and v.definition ~ 'is_platform_admin';
  if v_sayi <> 0 then
    raise exception 'Y3-2a: % gorunumde is_platform_admin izi var', v_sayi;
  end if;
end
$y3f$;

alter table public.profiles drop column is_platform_admin;

-- ════════════════════════════════════════════════════════════════════
-- 10. audit_log_action_id_idx — Y3-1'de tüketicisi (denetim listesi işlevleri) düştü; varlık sigortasıyla
--     düşer. audit_log tablosuna, kısıtlarına ve satırlarına DOKUNULMAZ.
-- ════════════════════════════════════════════════════════════════════

do $y3i$
begin
  if not exists (select 1 from pg_indexes where schemaname = 'public' and indexname = 'audit_log_action_id_idx') then
    raise exception 'Y3-2a: audit_log_action_id_idx indeksi yok';
  end if;
end
$y3i$;

drop index public.audit_log_action_id_idx;

-- ════════════════════════════════════════════════════════════════════
-- 11. SON DENETİM — kilitler ölçülen değerlerle; tutmazsa migration düşer.
-- ════════════════════════════════════════════════════════════════════

do $y3s$
declare
  v_sayi int;
  v_adlar text;
begin
  -- (a) admin_ adlı işlev kalmadı
  select count(*)::int into v_sayi
    from pg_proc p
   where p.pronamespace = 'public'::regnamespace
     and p.proname::text like 'admin\_%';
  if v_sayi <> 0 then
    raise exception 'Y3-2a sigorta (a): % admin_* islev kaldi', v_sayi;
  end if;

  -- (b) dört tablo yok
  select string_agg(c.relname::text, ', ' order by c.relname) into v_adlar
    from pg_class c
   where c.relnamespace = 'public'::regnamespace
     and c.relname::text in ('support_tickets', 'support_messages', 'support_sessions', 'platform_announcements');
  if v_adlar is not null then
    raise exception 'Y3-2a sigorta (b): dusmesi gereken tablo(lar) duruyor: %', v_adlar;
  end if;

  -- (c) destek_yazma_bekci tetikleyicisi yok
  select count(*)::int into v_sayi from pg_trigger t where t.tgname = 'destek_yazma_bekci';
  if v_sayi <> 0 then
    raise exception 'Y3-2a sigorta (c): % destek_yazma_bekci tetikleyicisi kaldi', v_sayi;
  end if;

  -- (d) depolama ve realtime politikaları yok
  select count(*)::int into v_sayi
    from pg_policies pl
   where pl.policyname like 'destek\_salt\_okuma\_%' or pl.policyname = 'platform_duyuru_dinle';
  if v_sayi <> 0 then
    raise exception 'Y3-2a sigorta (d): % destek / duyuru politikasi kaldi', v_sayi;
  end if;

  -- (e) cron işi yok, toplam 8
  select count(*)::int into v_sayi from cron.job j where j.jobname = 'expire-support-sessions';
  if v_sayi <> 0 then
    raise exception 'Y3-2a sigorta (e): expire-support-sessions cron isi kaldi';
  end if;
  select count(*)::int into v_sayi from cron.job;
  if v_sayi <> 8 then
    raise exception 'Y3-2a sigorta (e): cron isi sayisi 8 olmali, bulunan %', v_sayi;
  end if;

  -- (f) kova yok, toplam 8
  select count(*)::int into v_sayi from storage.buckets b where b.id = 'support-attachments';
  if v_sayi <> 0 then
    raise exception 'Y3-2a sigorta (f): support-attachments kovasi kaldi';
  end if;
  select count(*)::int into v_sayi from storage.buckets;
  if v_sayi <> 8 then
    raise exception 'Y3-2a sigorta (f): kova sayisi 8 olmali, bulunan %', v_sayi;
  end if;

  -- (g) bayrak kolonu ve tetikleyicisi yok
  select count(*)::int into v_sayi
    from information_schema.columns c
   where c.table_schema = 'public' and c.table_name = 'profiles' and c.column_name = 'is_platform_admin';
  if v_sayi <> 0 then
    raise exception 'Y3-2a sigorta (g): profiles.is_platform_admin kolonu kaldi';
  end if;
  select count(*)::int into v_sayi from pg_trigger t where t.tgname = 'protect_platform_admin';
  if v_sayi <> 0 then
    raise exception 'Y3-2a sigorta (g): protect_platform_admin tetikleyicisi kaldi';
  end if;

  -- (h) indeks yok
  select count(*)::int into v_sayi from pg_indexes i where i.indexname = 'audit_log_action_id_idx';
  if v_sayi <> 0 then
    raise exception 'Y3-2a sigorta (h): audit_log_action_id_idx indeksi kaldi';
  end if;

  -- (i) toplam sayılar: public işlev 231, BASE TABLE 82
  select count(*)::int into v_sayi from pg_proc p where p.pronamespace = 'public'::regnamespace;
  if v_sayi <> 231 then
    raise exception 'Y3-2a sigorta (i): public islev sayisi 231 olmali, bulunan %', v_sayi;
  end if;
  select count(*)::int into v_sayi
    from information_schema.tables t
   where t.table_schema = 'public' and t.table_type = 'BASE TABLE';
  if v_sayi <> 82 then
    raise exception 'Y3-2a sigorta (i): BASE TABLE sayisi 82 olmali, bulunan %', v_sayi;
  end if;

  -- (j) politika sayıları: public 234, storage 13, realtime 0; mfa_aal2_kapisi 82
  select count(*)::int into v_sayi from pg_policies pl where pl.schemaname = 'public';
  if v_sayi <> 234 then
    raise exception 'Y3-2a sigorta (j): public politika sayisi 234 olmali, bulunan %', v_sayi;
  end if;
  select count(*)::int into v_sayi from pg_policies pl where pl.schemaname = 'storage';
  if v_sayi <> 13 then
    raise exception 'Y3-2a sigorta (j): storage politika sayisi 13 olmali, bulunan %', v_sayi;
  end if;
  select count(*)::int into v_sayi from pg_policies pl where pl.schemaname = 'realtime';
  if v_sayi <> 0 then
    raise exception 'Y3-2a sigorta (j): realtime politika sayisi 0 olmali, bulunan %', v_sayi;
  end if;
  select count(*)::int into v_sayi from pg_policies pl where pl.policyname = 'mfa_aal2_kapisi';
  if v_sayi <> 82 then
    raise exception 'Y3-2a sigorta (j): mfa_aal2_kapisi politika sayisi 82 olmali, bulunan %', v_sayi;
  end if;

  -- (k) yorumsuz public işlev gövdelerinde düşen yüzeyin izi yok
  select string_agg(p.proname::text, ', ' order by p.proname) into v_adlar
    from pg_proc p
   where p.pronamespace = 'public'::regnamespace
     and regexp_replace(p.prosrc, '--[^\n]*', '', 'g')
         ~ $r$support_sessions|support_tickets|support_messages|platform_announcement|is_platform_admin|destek_yazma|destek_oturumu$r$;
  if v_adlar is not null then
    raise exception 'Y3-2a sigorta (k): destek / platform izi tasiyan islevler: %', v_adlar;
  end if;

  raise notice 'Y3-2a sigorta: 4 tablo, 31 islev, 82 tetikleyici, cron isi, kova, bayrak kolonu ve indeks dustu; islev 231, tablo 82';
end
$y3s$;
