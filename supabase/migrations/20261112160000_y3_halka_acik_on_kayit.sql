-- 20261112160000_y3_halka_acik_on_kayit.sql — Y3-3: halka açık ön kayıt modülü ve kura takip yüzeyinin
-- veritabanından sökümü
--
-- Amaç: yerel Windows geçişinde (tek okul, tek yönetici; velinin kendi başına doldurduğu halka açık ön kayıt
-- formu ve kura takip kodu sorgusu YOK) ön kayıt modülünün sunucu tarafı kalkar: iki tablo (prereg_settings,
-- prereg_submissions), adında prereg geçen dokuz işlev, kura takip sorgusu (lottery_public_takip), saklama
-- tetikleyicisi, günlük temizlik cron işi ve saklama politikası satırı. Yönetici başvuruyu "Başvuru Ekle" ile
-- doğrudan applications tablosuna girer. Arayüz ve Edge Function yarısı aynı koşuda söküldü (public-prereg ve
-- health uçları silindi, lottery-verify yalnız status / public). Bu dosyadan sonra public şemada adında prereg
-- geçen işlev KALMAZ.
-- Kaynak: docs/superpowers/plans/2026-11-12-y3-platform-ve-web-yuzeyleri-plani.md (Koşu Y3-3) ve koşu kartı;
-- kullanıcı kararları K-Y3-1 (/kura/:kod töreni kalır, yalnız takip dalı düşer) ve K-Y3-3 (ön kayıt modülünün
-- tamamı düşer); Fable kararları: F1 · F2 · F3 pgTAP tarafında (bu dosyayla birlikte budandı) · F5 dört işlev
-- LİTERAL SİLME ile yeniden kurulur (YÖNTEM) · F6 retention_policies kısıtı KALIR, yalnız satırı silinir ·
-- F17 log_pii_view'daki ölü lottery.manage dalı da düşer · F23 değiştirme metni tek satırdır.
--
-- DEĞİŞMEYENLER: lottery_public_payload ve lottery_public_status (K-Y3-1: /kura/:kod töreni kalır; gövdelerinde
-- takip yalnız yorumdadır); get_entry_card, lottery_entry_secrets, lottery_lock (erişim kodu üretimi);
-- applications tablosu; retention_policies tablosu ve kısıtları (data_category kısıtı ön kayıt değerini taşımaya
-- devam eder); audit_log ve rate_limits satırları (K-YW-2: veri göçü yok); request_ip(); eposta_dogrulanmis();
-- mfa_* ve rate_limit* işlevleri. Bu migration yeni tablo, politika, tetikleyici, işlev, indeks ya da kısıt
-- YARATMAZ; yetki verme ya da alma ifadesi YAZMAZ (dört işlevin ACL'si create or replace ile korunur).
--
-- YÖNTEM — dört işlevin (get_pending_counts, export_organization_pii, log_pii_view, save_retention_policy)
-- gövdesi bu dosyaya KOPYALANMAZ: pg_get_functiondef ile çalışma anında katalogdan okunur (CR'den arındırılır)
-- ve parçalar SIRAYLA silinir. Her parçanın eşleşme sayısı bir önceki parçanın çıktısı (ardışık metin) üzerinde
-- ölçülür ve kilitlidir; tutmazsa, yeni metin eskiyle aynıysa, yorumsuz yeni gövdede ön kayıt izi kalırsa ya da
-- pg_proc nitelikleri (prosrc dışında) ile açıklama değişirse migration hiçbir şey uygulamadan düşer. Böylece
-- gövdenin elle yeniden yazımı ve migration-not-in-guard'ın yasakladığı alt sorgu kalıbının bu dosyaya girmesi
-- engellenir (get_pending_counts gövdesindeki mevcut kalıba bu dosya dokunmaz). Y3-2a
-- (20261112150000_y3_destek_platform_duyurusu.sql, bölüm 5) aynı kalıbı kullanmıştı.
--   Düşen nesneler:
--     tablolar (2): prereg_settings, prereg_submissions (politikaları, indeksleri, dış anahtarları ve
--       set_updated_at tetikleyicileri tablolarla birlikte düşer; mfa_aal2_kapisi 82 → 80);
--     işlevler (10): create_default_prereg_retention (organizations üzerindeki org_default_prereg_retention
--       tetikleyicisi önce düşer), purge_prereg_submissions (cron işi purge-prereg-submissions önce kaldırılır),
--       lottery_public_takip, log_prereg_health_view, get_prereg_form, submit_prereg, promote_prereg_submission,
--       reject_prereg_submission, reveal_prereg_national_id, save_prereg_settings;
--     retention_policies tablosundaki ön kayıt başvurusu satırları.
--   Literal silme ile yeniden kurulan dört işlev: get_pending_counts (ön kayıt sayacı; owner / admin 8 → 7
--     anahtar), export_organization_pii (ön kayıt bölümü; dönüş yalnız guardians + drivers), log_pii_view (ön
--     kayıt kaydı türü ve ölü lottery.manage dalı), save_retention_policy (izin listesi ve yorumu).
--   Varlık koşulu ve zincirleme düşürme ifadeleri YAZILMAZ: eksik nesne hata versin, sayım kilitleri bunu
--   bekler. Sondaki sigorta (do-block) kalan sayıları kilitler; tutmazsa migration düşer.
--
-- Ölçüm notları (yerel katalog; 20261112150000 durumu → bu dosyadan sonra): public işlev 231 → 221 · BASE TABLE
-- 82 → 80 · mfa_aal2_kapisi politikası 82 → 80 · public politika 234 → 230 · cron işi 8 → 7 · request_ip
-- çağıran işlev 5 → 4 · retention_policies ön kayıt satırı yerelde 1 → 0 (db reset'te tetikleyici seed
-- okulundan önce düştüğü için bu dosya çalışırken 0). cron.job_run_details'taki eski çalışma kayıtları
-- zararsızdır (db reset siler).
--
-- GERİ ALMA: bu migration canlıya GİTMEZ (canlı ortam Y0'da kapandı); yalnız yerelde uygulanır. Geri dönüş bu
-- dosyanın supabase/migrations/ altından çıkarılıp `npx -y supabase@2.122.0 db reset` ile yapılmasıdır; düşen
-- nesneler ve dört işlevin gövdesi 20261112150000 damgasındaki durumuna döner. Gövde kaynağı yerel katalogdur
-- (db reset sonrası pg_get_functiondef) ya da Y0 dökümüdür
-- (docs/superpowers/specs/2026-11-12-y0-katalog-dokumu/fonksiyonlar.sql); gövde başka bir migration dosyasından
-- kopyalanarak geri kurulmaz.

-- ════════════════════════════════════════════════════════════════════
-- 1. Saklama tetikleyicisi — organizations üzerindeki tetikleyici ÖNCE, sonra işlevi
-- ════════════════════════════════════════════════════════════════════

drop trigger org_default_prereg_retention on public.organizations;
drop function public.create_default_prereg_retention();

-- ════════════════════════════════════════════════════════════════════
-- 2. Zamanlanmış iş — purge-prereg-submissions (çağırdığı işlev bu bölümün sonunda düşer)
-- ════════════════════════════════════════════════════════════════════

do $y3k$
begin
  if not exists (select 1 from cron.job where jobname = 'purge-prereg-submissions') then
    raise exception 'Y3-3: cron isi purge-prereg-submissions yok';
  end if;
  perform cron.unschedule('purge-prereg-submissions');
end
$y3k$;

drop function public.purge_prereg_submissions();

-- ════════════════════════════════════════════════════════════════════
-- 3. Düşen işlevler (8) — imzalar katalogdan; 1. ve 2. bölümde düşen iki işlev burada TEKRARLANMAZ
-- ════════════════════════════════════════════════════════════════════

drop function public.lottery_public_takip(text, text);
drop function public.log_prereg_health_view(uuid, uuid);
drop function public.get_prereg_form(text);
drop function public.submit_prereg(jsonb);
drop function public.promote_prereg_submission(uuid, uuid, jsonb);
drop function public.reject_prereg_submission(uuid, uuid, jsonb);
drop function public.reveal_prereg_national_id(uuid, uuid);
drop function public.save_prereg_settings(uuid, jsonb);

-- ════════════════════════════════════════════════════════════════════
-- 4. LİTERAL SİLME — 4 işlev: get_pending_counts, export_organization_pii, log_pii_view,
--    save_retention_policy. Gövde kataloğun GÜNCEL tanımından alınır (CR'den arındırılmış); her parça beklenen
--    sayıda eşleşmek zorundadır, aksi hâlde hiçbir işlev değişmeden düşer. Silinen parçalar (fiziksel satır
--    olarak):
--      get_pending_counts — ön kayıt sayacı bildirimi; sayım bloğu (yorumlarıyla); owner / admin jsonb'sindeki
--        ön kayıt çifti (8 anahtar → 7); teacher / accounting / parent dallarındaki üç "EKLENMEZ" yorumu;
--      export_organization_pii — ön kayıt bildirimi; ön kayıt bloğu (yorumlarıyla ve bitişik boş satırıyla);
--        denetim satırı özetindeki ön kayıt sayısı (öncekinin virgülü de düşer); dönüştaki ön kayıt çifti;
--      log_pii_view — izin listesindeki ön kayıt kaydı türü; birinci rol zincirinin yalnız o tür için var olan
--        ölü lottery.manage dalı (F17); ikinci zincirin ön kayıt varlık sorgusu dalı (iki zincirin kapanış
--        satırı KALIR); ön kayıt kaydı türü artık gecersiz_girdi verir;
--      save_retention_policy — izin listesindeki ön kayıt değeri (kısıt KALIR, F6) ve onu anlatan iki yorum
--        satırı: yorum tek DEĞİŞTİRME parçasıdır, yeni metin TEK satırdır (F23).
--    Desenler $r$…$r$ içinde yazılır; satır sonu yalnız kaçış dizisiyle (desende gerçek satır sonu YOK).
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
  v_iz       constant text := $r$prereg|on_kayit|tracking_code$r$;
begin
  for r in
    select t.imza, t.kaliplar, t.beklenenler, t.yeniler
      from (values
        ('public.get_pending_counts(uuid, uuid)',
         array[
           $r$(?<=\n)  v_on_kayit int;\n$r$,
           $r$(?<=\n)    -- on_kayit [^\n]*\n(?:    --[^\n]*\n)*    select count\(\*\) into v_on_kayit\n    from prereg_submissions ps\n    where ps\.organization_id = p_org and ps\.status = 'yeni' and ps\.deleted_at is null;\n\n$r$,
           $r$, 'on_kayit', v_on_kayit(?=,)$r$,
           $r$(?<=\n)    -- G30 5/C: on_kayit [^\n]*teacher[^\n]*\n(?:    --[^\n]*\n)*$r$,
           $r$(?<=\n)    -- G30 5/C: on_kayit [^\n]*accounting[^\n]*\n(?:    --[^\n]*\n)*$r$,
           $r$(?<=\n)    -- G30 5/C: on_kayit [^\n]*parent[^\n]*\n(?:    --[^\n]*\n)*$r$],
         array[1, 1, 1, 1, 1, 1],
         array['', '', '', '', '', '']),
        ('public.export_organization_pii(jsonb)',
         array[
           $r$(?<=\n)  v_prereg jsonb;\n$r$,
           $r$(?<=\n)  -- G69-F-1[^\n]*\n(?:  --[^\n]*\n)*  v_prereg := coalesce\(\(\n    select jsonb_agg\(jsonb_build_object\('id', id, 'child_national_id', child_national_id\) order by id\)\n    from prereg_submissions\n    where organization_id = v_org and deleted_at is null\n  \), '\[\]'::jsonb\);\n\n$r$,
           $r$,\n      'prereg', jsonb_array_length\(v_prereg\)$r$,
           $r$, 'prereg', v_prereg$r$],
         array[1, 1, 1, 1],
         array['', '', '', '']),
        ('public.log_pii_view(uuid, text, uuid, text)',
         array[
           $r$(?<=\n)    or \(p_entity_type = 'prereg_submission' and p_field in \('child_national_id', 'health'\)\)\n$r$,
           $r$(?<=\n)  else\n    if not public\.role_can\(v_role, 'lottery\.manage'\) then\n      raise exception 'yetkisiz';\n    end if;\n(?=  end if;\n)$r$,
           $r$(?<=\n)  else\n    if not exists \(\n      select 1 from prereg_submissions ps\n      where ps\.id = p_entity_id and ps\.organization_id = p_org and ps\.deleted_at is null\n    \) then\n      raise exception 'yetkisiz';\n    end if;\n(?=  end if;\n)$r$],
         array[1, 1, 1],
         array['', '', '']),
        ('public.save_retention_policy(jsonb)',
         array[
           $r$(?<=\n)  -- KAPI 3: data_category [^\n]*\n  -- 'on_kayit_basvurusu' eklendi \(K-C12\)\. [^\n]*(?=\n)$r$,
           $r$ or v_kategori = 'on_kayit_basvurusu'(?=\) then)$r$],
         array[1, 1],
         array[$r$  -- KAPI 3: data_category — kapalı liste (CHECK'in alt kümesi — 'on_kayit_basvurusu' değeri CHECK'te kaldı, izin listesinden düştü; Y3-3). `not in` YASAK — açık OR biçimi.$r$, ''])
      ) as t(imza, kaliplar, beklenenler, yeniler)
  loop
    v_oid := to_regprocedure(r.imza)::oid;
    if v_oid is null then
      raise exception 'Y3-3 literal: islev bulunamadi: %', r.imza;
    end if;
    if cardinality(r.kaliplar) <> cardinality(r.beklenenler) or cardinality(r.kaliplar) <> cardinality(r.yeniler) then
      raise exception 'Y3-3 literal: parca, sayi ve yeni metin listeleri ayni uzunlukta degil: %', r.imza;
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
        raise exception 'Y3-3 literal: % icin % numarali parca % kez eslesti (beklenen %): %',
          r.imza, i, v_sayi, v_beklenen, left(v_kalip, 70);
      end if;
      v_yeni := regexp_replace(v_yeni, v_kalip, r.yeniler[i], 'g');
    end loop;

    -- (2) DOĞRULA — execute'tan ÖNCE: değişiklik var, yorumsuz sonuçta ön kayıt izi yok.
    if v_yeni = v_eski then
      raise exception 'Y3-3 literal: silme degisiklik uretmedi: %', r.imza;
    end if;
    if regexp_replace(v_yeni, '--[^\n]*', '', 'g') ~ v_iz then
      raise exception 'Y3-3 literal: on kayit izi kaldi: %', r.imza;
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
      raise exception 'Y3-3 literal: islev nitelikleri ya da aciklamasi degisti: %', r.imza;
    end if;
    v_islev := v_islev + 1;
  end loop;

  if v_islev <> 4 then
    raise exception 'Y3-3 literal: beklenen 4 islev, islenen %', v_islev;
  end if;
  raise notice 'Y3-3 literal silme: % islev', v_islev;
end
$y3l$;

-- ════════════════════════════════════════════════════════════════════
-- 5. Saklama politikası satırları — ön kayıt başvurusu kategorisi. Kısıt (data_category listesi) KALIR (F6);
--    silinen sayı kilitlenmez: db reset'te tetikleyici seed okulundan önce düştüğü için 0, tam katalogta 1.
-- ════════════════════════════════════════════════════════════════════

do $y3r$
declare
  v_silinen int;
begin
  delete from public.retention_policies where data_category = 'on_kayit_basvurusu';
  get diagnostics v_silinen = row_count;
  raise notice 'Y3-3: retention_policies on kayit satiri silindi: %', v_silinen;
end
$y3r$;

-- ════════════════════════════════════════════════════════════════════
-- 6. Düşen tablolar (2) — politikalar, indeksler, dış anahtarlar ve set_updated_at tetikleyicileri tablolarla
--    birlikte düşer; bu iki tabloya dışarıdan dış anahtar, görünüm ya da yayın bağı YOKTUR.
-- ════════════════════════════════════════════════════════════════════

drop table public.prereg_submissions;
drop table public.prereg_settings;

-- ════════════════════════════════════════════════════════════════════
-- 7. SON DENETİM — kilitler ölçülen değerlerle; tutmazsa migration düşer.
-- ════════════════════════════════════════════════════════════════════

do $y3s$
declare
  v_sayi  int;
  v_adlar text;
begin
  -- (a) adında prereg geçen işlev kalmadı; düşen 10 işlev yok
  select count(*)::int into v_sayi
    from pg_proc p
   where p.pronamespace = 'public'::regnamespace
     and p.proname::text like '%prereg%';
  if v_sayi <> 0 then
    raise exception 'Y3-3 sigorta (a): % prereg adli islev kaldi', v_sayi;
  end if;
  select string_agg(p.proname::text, ', ' order by p.proname) into v_adlar
    from pg_proc p
   where p.pronamespace = 'public'::regnamespace
     and p.proname::text in ('create_default_prereg_retention', 'purge_prereg_submissions', 'lottery_public_takip',
                             'log_prereg_health_view', 'get_prereg_form', 'submit_prereg',
                             'promote_prereg_submission', 'reject_prereg_submission',
                             'reveal_prereg_national_id', 'save_prereg_settings');
  if v_adlar is not null then
    raise exception 'Y3-3 sigorta (a): dusmesi gereken islev(ler) duruyor: %', v_adlar;
  end if;

  -- (b) saklama tetikleyicisi yok
  select count(*)::int into v_sayi from pg_trigger t where t.tgname = 'org_default_prereg_retention';
  if v_sayi <> 0 then
    raise exception 'Y3-3 sigorta (b): org_default_prereg_retention tetikleyicisi kaldi';
  end if;

  -- (c) cron işi yok, toplam 7
  select count(*)::int into v_sayi from cron.job j where j.jobname = 'purge-prereg-submissions';
  if v_sayi <> 0 then
    raise exception 'Y3-3 sigorta (c): purge-prereg-submissions cron isi kaldi';
  end if;
  select count(*)::int into v_sayi from cron.job;
  if v_sayi <> 7 then
    raise exception 'Y3-3 sigorta (c): cron isi sayisi 7 olmali, bulunan %', v_sayi;
  end if;

  -- (d) iki tablo yok, BASE TABLE 80
  select string_agg(c.relname::text, ', ' order by c.relname) into v_adlar
    from pg_class c
   where c.relnamespace = 'public'::regnamespace
     and c.relname::text in ('prereg_settings', 'prereg_submissions');
  if v_adlar is not null then
    raise exception 'Y3-3 sigorta (d): dusmesi gereken tablo(lar) duruyor: %', v_adlar;
  end if;
  select count(*)::int into v_sayi
    from information_schema.tables t
   where t.table_schema = 'public' and t.table_type = 'BASE TABLE';
  if v_sayi <> 80 then
    raise exception 'Y3-3 sigorta (d): BASE TABLE sayisi 80 olmali, bulunan %', v_sayi;
  end if;

  -- (e) saklama satırı yok; data_category kısıtı ön kayıt değerini taşımaya devam ediyor (F6)
  select count(*)::int into v_sayi from public.retention_policies rp where rp.data_category = 'on_kayit_basvurusu';
  if v_sayi <> 0 then
    raise exception 'Y3-3 sigorta (e): retention_policies on kayit satiri kaldi: %', v_sayi;
  end if;
  select count(*)::int into v_sayi
    from pg_constraint c
   where c.conrelid = 'public.retention_policies'::regclass
     and c.contype = 'c'
     and pg_get_constraintdef(c.oid) like '%on_kayit_basvurusu%';
  if v_sayi <> 1 then
    raise exception 'Y3-3 sigorta (e): retention_policies data_category kisiti degismemeliydi (bulunan %)', v_sayi;
  end if;

  -- (f) toplam sayılar: public işlev 221; politika: public 230, mfa_aal2_kapisi 80
  select count(*)::int into v_sayi from pg_proc p where p.pronamespace = 'public'::regnamespace;
  if v_sayi <> 221 then
    raise exception 'Y3-3 sigorta (f): public islev sayisi 221 olmali, bulunan %', v_sayi;
  end if;
  select count(*)::int into v_sayi from pg_policies pl where pl.schemaname = 'public';
  if v_sayi <> 230 then
    raise exception 'Y3-3 sigorta (f): public politika sayisi 230 olmali, bulunan %', v_sayi;
  end if;
  select count(*)::int into v_sayi from pg_policies pl where pl.policyname = 'mfa_aal2_kapisi';
  if v_sayi <> 80 then
    raise exception 'Y3-3 sigorta (f): mfa_aal2_kapisi politika sayisi 80 olmali, bulunan %', v_sayi;
  end if;

  -- (g) yorumsuz public işlev gövdelerinde düşen yüzeyin izi yok
  select string_agg(p.proname::text, ', ' order by p.proname) into v_adlar
    from pg_proc p
   where p.pronamespace = 'public'::regnamespace
     and regexp_replace(p.prosrc, '--[^\n]*', '', 'g') ~ $r$prereg|on_kayit|tracking_code$r$;
  if v_adlar is not null then
    raise exception 'Y3-3 sigorta (g): on kayit izi tasiyan islevler: %', v_adlar;
  end if;

  -- (h) literal silme sonuçları: üç işlevde yorum dahil ön kayıt izi yok, log_pii_view'da ölü dal yok;
  --     request_ip çağıran işlev 4 (submit_prereg düştü)
  select string_agg(p.proname::text, ', ' order by p.proname) into v_adlar
    from pg_proc p
   where p.pronamespace = 'public'::regnamespace
     and p.proname::text in ('get_pending_counts', 'export_organization_pii', 'log_pii_view')
     and p.prosrc ~* $r$prereg|on_kayit$r$;
  if v_adlar is not null then
    raise exception 'Y3-3 sigorta (h): yorum dahil on kayit izi tasiyan islevler: %', v_adlar;
  end if;
  select count(*)::int into v_sayi
    from pg_proc p
   where p.pronamespace = 'public'::regnamespace
     and p.proname::text = 'log_pii_view'
     and p.prosrc like '%lottery.manage%';
  if v_sayi <> 0 then
    raise exception 'Y3-3 sigorta (h): log_pii_view govdesinde olu lottery.manage dali kaldi';
  end if;
  select count(*)::int into v_sayi
    from pg_proc p
   where p.pronamespace = 'public'::regnamespace
     and p.proname::text <> 'request_ip'
     and regexp_replace(p.prosrc, '--[^\n]*', '', 'g') ~ 'request_ip';
  if v_sayi <> 4 then
    raise exception 'Y3-3 sigorta (h): request_ip cagiran islev sayisi 4 olmali, bulunan %', v_sayi;
  end if;

  raise notice 'Y3-3 sigorta: 2 tablo, 10 islev, tetikleyici, cron isi ve saklama satiri dustu; 4 islev literal silme; islev 221, tablo 80';
end
$y3s$;
