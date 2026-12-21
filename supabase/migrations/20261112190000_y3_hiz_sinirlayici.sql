-- 20261112190000_y3_hiz_sinirlayici.sql — Y3-6: hız sınırlayıcı (istek sayacı) nesnelerinin veritabanından sökümü ve
-- üç dışa aktarma işlevinin saatlik sınır kapısı olmadan yeniden kurulması
--
-- Amaç: yerel Windows geçişinde (tek okul, tek yönetici, internetsiz uygulama) çok okullu web hizmetini kötüye
-- kullanıma karşı koruyan istek sayacının karşılığı yoktur (Y3 planı İP-3.6). Y3-6 sunucu programlarındaki on sayaç
-- çağrısını ve iki ortak sunucu modülünü, istemcideki süreli ileti yardımcısını ve Ayarlar › KVKK saklama tablosundaki
-- bir satırı söktü. Bu migration veritabanı yarısını söker: günlük temizlik işi, sayaç tablosu ve üç işlevi düşer;
-- kişisel veri dışa aktarmasını kayda geçiren üç işlevden (log_organization_export, export_organization_pii,
-- log_staff_export) saatlik sınır kapısı çıkar ve işlevler katalogdan yeniden kurulur.
-- Kaynak: docs/superpowers/plans/2026-11-12-y3-platform-ve-web-yuzeyleri-plani.md (Koşu Y3-6) ve koşu kartı.
-- Fable kararları: F1 üç işlevin gövdesi bu dosyaya KOPYALANMAZ (aşağıdaki YÖNTEM) · F2 yalnız saatlik sınır bloğu
-- çıkar, öteki kapılar AYNEN kalır · F13 (viii) iki işlevde denetim kaydı kapısının numarası yorumda yeniden
-- numaralanır (beş → dört, dört → üç).
-- CLAUDE.md'nin iki maddesi bu migration için GEÇERLİ DEĞİLDİR: G40 "fonksiyon yaratan her migration yetki alma
-- üçlüsünü yazar" (bu dosya YENİ işlev yaratmaz; create or replace ile yeniden kurulan işlevlerin ACL'si korunur) ve
-- "her migration'ın başına geri alma SQL'i" (geri alma, aşağıdaki GERİ ALMA notundaki gibi, dosyanın migration
-- dizininden çıkarılıp db reset ile yapılır — Y3-4a ve Y3-5b emsali).
--
-- DEĞİŞMEYENLER: request_ip() yardımcısı (erişim kaydına istemci adresi yazar, teknik-mimari §7.2m) ve onu çağıran
-- dört işlev — yardımcı hız sınırlayıcının parçası DEĞİLDİR ve KALIR; lottery_public_payload ile
-- lottery_public_status; idempotency_keys tablosu ve cleanup-idempotency-keys işi (tekrar koruması, §8.10); üç dışa
-- aktarma işlevinde kurucu rol kapısı, iki aşamalı doğrulama satırı (Y5'te kalkar), üyelik ön kapısı, girdi
-- doğrulaması, denetim kaydı yazımı, dönüş şekli, sahiplik, erişim hakları ve nitelikleri; öteki 211 işlev;
-- supabase/config.toml ([auth.rate_limit] kimlik sunucusunun kendi ayarıdır, Y7). Bu migration yeni tablo, politika,
-- tetikleyici, işlev ya da indeks YARATMAZ; yetki verme ya da alma ifadesi YAZMAZ; denetim kaydı tablosuna satır
-- yazmaz.
--
-- YÖNTEM — üç dışa aktarma işlevinin gövdesi bu dosyaya KOPYALANMAZ: pg_get_functiondef ile çalışma anında
-- katalogdan okunur (CR'den arındırılır) ve yalnız saatlik sınır bloğunu taşıyan parçalar silinir. Her parçanın
-- beklenen eşleşme sayısı vardır; tutmazsa, yeni metin eskiyle aynıysa, yeni metinde (yorumlar dahil) sayaç izi
-- kalırsa, korunan parçalardan biri (iki aşamalı doğrulama satırı, hata kodları, denetim kaydı yazımı) kaybolursa
-- ya da pg_proc nitelikleri (prosrc dışında) ile açıklama değişirse migration hiçbir şey uygulamadan düşer.
-- Böylece gövdenin elle yeniden yazımı ve migration-not-in-guard'ın yasakladığı alt sorgu kalıbının bu dosyaya
-- girmesi engellenir. 20261112170000_y3_kimlik_mfa_eposta.sql (bölüm 3) aynı kalıbı kullandı.
--   Düşen nesneler:
--     zamanlanmış iş (1): cleanup-rate-limits (günlük temizlik; komutu sayaç temizleme işlevini çağırır);
--     işlevler (3): cleanup_rate_limits(), rate_limit_peek(text, timestamptz), rate_limit_hit(text, timestamptz);
--     tablo (1): public.rate_limits (şema nitelikli; politikası, tetikleyicisi, dış anahtarı, görünümü ve yayın
--       üyeliği yoktur).
--   Yeniden kurulanlar (3): log_organization_export(jsonb), export_organization_pii(jsonb), log_staff_export(jsonb) —
--   saatlik sınır kapısı olmadan; toplam 17 satır çıkar, 2 satır girer (iki işlevde denetim kaydı kapısının yorumu
--   yeniden numaralanır).
--   Varlık koşulu ve zincirleme düşürme ifadeleri YAZILMAZ: eksik nesne hata versin, sayım kilitleri bunu bekler.
--   Sondaki sigorta (do-block) kalan sayıları kilitler; tutmazsa migration düşer.
--
-- Ölçüm notları (yerel katalog; 20261112185000 durumu → bu dosyadan sonra): public işlev 217 → 214 · BASE TABLE
-- 79 → 78 · zamanlanmış iş 7 → 6 · public politika 150 (değişmez) · gövdesinde ya da adında sayaç izi taşıyan public
-- işlev 6 → 0 · pg_get_functiondef çıktısı: log_organization_export 129 → 123, export_organization_pii 63 → 58,
-- log_staff_export 63 → 59 satır · request_ip() çağıranı 4 (değişmez) · üç işlevin erişim hakları ve nitelikleri
-- aynı.
--
-- GERİ ALMA: bu migration canlıya GİTMEZ (canlı ortam Y0'da kapandı); yalnız yerelde uygulanır. Geri dönüş bu dosyanın
-- supabase/migrations/ altından çıkarılıp `npx -y supabase@2.122.0 db reset` ile yapılmasıdır; sayaç tablosu, üç işlevi,
-- temizlik işi ve üç dışa aktarma işlevinin gövdeleri 20261112185000 damgasındaki durumuna döner (geri alma SQL'i
-- yazılmadı: eski gövdeler migration zincirinden yeniden üretilir; gövde başka bir migration dosyasından kopyalanarak
-- geri kurulmaz).

-- ════════════════════════════════════════════════════════════════════
-- 1. Zamanlanmış iş — cleanup-rate-limits kaldırılır. İşin komutu cleanup_rate_limits() işlevini çağırır; işlev
--    3. bölümde düşer, bu yüzden iş ÖNCE kalkar. İş yoksa migration düşer.
-- ════════════════════════════════════════════════════════════════════

do $y36c$
begin
  if not exists (select 1 from cron.job where jobname = 'cleanup-rate-limits') then
    raise exception 'Y3-6: cron isi cleanup-rate-limits yok';
  end if;
  perform cron.unschedule('cleanup-rate-limits');
end
$y36c$;

-- ════════════════════════════════════════════════════════════════════
-- 2. LİTERAL SİLME — 3 işlev: log_organization_export, export_organization_pii, log_staff_export. Gövde kataloğun
--    GÜNCEL tanımından alınır (CR'den arındırılmış); her parça beklenen sayıda eşleşmek zorundadır, aksi hâlde hiçbir
--    işlev değişmeden düşer. Silinen parçalar (fiziksel satır olarak):
--      log_organization_export — "KAPI 4" yorumunun iki satırı, saatlik sınır koşulunun üç satırı ve bitişik boş
--        satır (toplam 6); sonraki "KAPI 5: audit" yorumu "KAPI 4: audit" olur;
--      export_organization_pii — "KAPI 3" yorumunun tek satırı, koşulun üç satırı ve bitişik boş satır (toplam 5);
--        sonraki "KAPI 4: audit" yorumu "KAPI 3: audit" olur;
--      log_staff_export — koşulun üç satırı ve bitişik boş satır (toplam 4).
--    KALANLAR (korunan parça kilidi): ilk ikisinde iki aşamalı doğrulama çağrısı ve mfa_gerekli hatası; üçünde denetim
--    kaydı yazımı ve olay adı (data.exported, pii.viewed); log_staff_export'ta ayrıca bulunamadi hatası.
-- ════════════════════════════════════════════════════════════════════

do $y36l$
declare
  r          record;
  k          text;
  v_oid      oid;
  v_eski     text;
  v_yeni     text;
  v_kalip    text;
  v_beklenen int;
  v_sayi     int;
  v_islev    int := 0;
  v_nitelik  jsonb;
  v_aciklama text;
  v_iz       constant text := $r$rate_limit|hiz_siniri$r$;
begin
  for r in
    select t.imza, t.kaliplar, t.beklenenler, t.yeniler, t.korunanlar
      from (values
        ('public.log_organization_export(jsonb)',
         array[
           $r$(?<=\n)  -- KAPI 4: hiz_siniri[^\n]*\n  --[^\n]*\n  if public\.rate_limit_hit\('export:' \|\| v_org::text, date_trunc\('hour', now\(\)\)\) > 20 then\n    raise exception 'hiz_siniri';\n  end if;\n\n$r$,
           $r$(?<=\n)  -- KAPI 5: audit(?= )$r$],
         array[1, 1],
         array['', '  -- KAPI 4: audit'],
         array[$r$mfa_dogrulanmis_faktor_var$r$, $r$raise exception 'mfa_gerekli'$r$, $r$insert into audit_log$r$, $r$'data\.exported', 'organization'$r$]),
        ('public.export_organization_pii(jsonb)',
         array[
           $r$(?<=\n)  -- KAPI 3: hiz_siniri[^\n]*\n  if public\.rate_limit_hit\('export-pii:' \|\| v_org::text, date_trunc\('hour', now\(\)\)\) > 20 then\n    raise exception 'hiz_siniri';\n  end if;\n\n$r$,
           $r$(?<=\n)  -- KAPI 4: audit(?= )$r$],
         array[1, 1],
         array['', '  -- KAPI 3: audit'],
         array[$r$mfa_dogrulanmis_faktor_var$r$, $r$raise exception 'mfa_gerekli'$r$, $r$insert into audit_log$r$, $r$'pii\.viewed', 'organization'$r$]),
        ('public.log_staff_export(jsonb)',
         array[
           $r$(?<=\n)  if public\.rate_limit_hit\('export-staff:' \|\| v_org::text, date_trunc\('hour', now\(\)\)\) > 20 then\n    raise exception 'hiz_siniri';\n  end if;\n\n$r$],
         array[1],
         array[''],
         array[$r$insert into audit_log$r$, $r$'data\.exported', 'staff'$r$, $r$raise exception 'bulunamadi'$r$])
      ) as t(imza, kaliplar, beklenenler, yeniler, korunanlar)
  loop
    v_oid := to_regprocedure(r.imza)::oid;
    if v_oid is null then
      raise exception 'Y3-6 literal: islev bulunamadi: %', r.imza;
    end if;
    if cardinality(r.kaliplar) <> cardinality(r.beklenenler) or cardinality(r.kaliplar) <> cardinality(r.yeniler) then
      raise exception 'Y3-6 literal: parca, sayi ve yeni metin listeleri ayni uzunlukta degil: %', r.imza;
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
        raise exception 'Y3-6 literal: % icin % numarali parca % kez eslesti (beklenen %): %',
          r.imza, i, v_sayi, v_beklenen, left(v_kalip, 70);
      end if;
      v_yeni := regexp_replace(v_yeni, v_kalip, r.yeniler[i], 'g');
    end loop;

    -- (2) DOĞRULA — execute'tan ÖNCE: değişiklik var, yeni metinde (yorum dahil) sayaç izi yok, korunan parçalar
    --     yorumsuz metinde yerinde.
    if v_yeni = v_eski then
      raise exception 'Y3-6 literal: silme degisiklik uretmedi: %', r.imza;
    end if;
    if v_yeni ~ v_iz then
      raise exception 'Y3-6 literal: hiz siniri izi kaldi (yorum dahil): %', r.imza;
    end if;
    foreach k in array r.korunanlar loop
      if regexp_replace(v_yeni, '--[^\n]*', '', 'g') !~ k then
        raise exception 'Y3-6 literal: korunan parca kayboldu: % (%)', r.imza, k;
      end if;
    end loop;

    -- (3) UYGULA ve pg_proc niteliklerinin (prosrc dışında) ve açıklamasının değişmediğini doğrula.
    select to_jsonb(p) - 'prosrc' - 'xmin', obj_description(p.oid, 'pg_proc')
      into v_nitelik, v_aciklama
      from pg_proc p
     where p.oid = v_oid;
    execute v_yeni;
    if (select to_jsonb(p) - 'prosrc' - 'xmin' from pg_proc p where p.oid = v_oid)
         is distinct from v_nitelik
       or obj_description(v_oid, 'pg_proc') is distinct from v_aciklama then
      raise exception 'Y3-6 literal: islev nitelikleri ya da aciklamasi degisti: %', r.imza;
    end if;
    v_islev := v_islev + 1;
  end loop;

  if v_islev <> 3 then
    raise exception 'Y3-6 literal: beklenen 3 islev, islenen %', v_islev;
  end if;
  raise notice 'Y3-6 literal silme: % islev', v_islev;
end
$y36l$;

-- ════════════════════════════════════════════════════════════════════
-- 3. Düşen işlevler (3) — sayaç artırma, salt okur sayaç okuma ve günlük temizlik işlevleri. Çağıranları: sunucu
--    programları (Y3-6'da söküldü), üç dışa aktarma işlevi (2. bölümde temizlendi) ve temizlik işi (1. bölümde
--    kalktı). Bağımlı nesne yoktur.
-- ════════════════════════════════════════════════════════════════════

drop function public.cleanup_rate_limits();
drop function public.rate_limit_peek(text, timestamptz);
drop function public.rate_limit_hit(text, timestamptz);

-- ════════════════════════════════════════════════════════════════════
-- 4. Düşen tablo — public.rate_limits (şema NİTELİKLİ). Tabloya bağlı politika, tetikleyici, dış anahtar, görünüm ya
--    da yayın üyeliği yoktur; işlevlerin tek kullanıcısı da 3. bölümde düştü.
-- ════════════════════════════════════════════════════════════════════

drop table public.rate_limits;

-- ════════════════════════════════════════════════════════════════════
-- 5. SON DENETİM — kilitler ölçülen değerlerle; tutmazsa migration düşer.
-- ════════════════════════════════════════════════════════════════════

do $y36s$
declare
  v_sayi  int;
  v_adlar text;
begin
  -- (a) gövdesinde (yorum dahil) ya da adında sayaç izi taşıyan public işlev kalmadı
  select count(*)::int, string_agg(p.proname, ', ' order by p.proname) into v_sayi, v_adlar
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and (p.prosrc ~ 'rate_limit|hiz_siniri' or p.proname ~ 'rate_limit');
  if v_sayi <> 0 then
    raise exception 'Y3-6 son denetim (a): hiz siniri izi tasiyan public islev 0 olmali, bulunan % (%)', v_sayi, v_adlar;
  end if;

  -- (b) adı rate_limit içeren ilişki (tablo, dizin, dizi; tüm şemalar) kalmadı
  select count(*)::int into v_sayi from pg_class c where c.relname ~ 'rate_limit';
  if v_sayi <> 0 then
    raise exception 'Y3-6 son denetim (b): rate_limit adli iliski (tablo / dizin) 0 olmali, bulunan %', v_sayi;
  end if;

  -- (c) temizlik işi yok ve zamanlanmış iş sayısı 6
  select count(*)::int into v_sayi from cron.job where jobname = 'cleanup-rate-limits' or command ~ 'rate_limit';
  if v_sayi <> 0 then
    raise exception 'Y3-6 son denetim (c): cleanup-rate-limits cron isi kaldi';
  end if;
  select count(*)::int into v_sayi from cron.job;
  if v_sayi <> 6 then
    raise exception 'Y3-6 son denetim (c): cron isi sayisi 6 olmali, bulunan %', v_sayi;
  end if;

  -- (d) BASE TABLE 78
  select count(*)::int into v_sayi from information_schema.tables where table_schema = 'public' and table_type = 'BASE TABLE';
  if v_sayi <> 78 then
    raise exception 'Y3-6 son denetim (d): BASE TABLE sayisi 78 olmali, bulunan %', v_sayi;
  end if;

  -- (e) public işlev 214
  select count(*)::int into v_sayi from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public';
  if v_sayi <> 214 then
    raise exception 'Y3-6 son denetim (e): public islev sayisi 214 olmali, bulunan %', v_sayi;
  end if;

  -- (f) public politika 150 (değişmez)
  select count(*)::int into v_sayi from pg_policies where schemaname = 'public';
  if v_sayi <> 150 then
    raise exception 'Y3-6 son denetim (f): public politika sayisi 150 olmali, bulunan %', v_sayi;
  end if;

  -- (g) request_ip() duruyor ve çağıran işlev (yorumsuz gövde) TAM 4
  select count(*)::int into v_sayi
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.proname <> 'request_ip'
     and regexp_replace(p.prosrc, '--[^\n]*', '', 'g') ~ 'request_ip';
  if v_sayi <> 4 or to_regprocedure('public.request_ip()') is null then
    raise exception 'Y3-6 son denetim (g): request_ip() durmali ve cagiran islev sayisi 4 olmali, bulunan %', v_sayi;
  end if;

  -- (h) üç dışa aktarma işlevi: security definer, search_path=public, authenticated çağırabilir, anon çağıramaz
  select count(*)::int into v_sayi
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public'
     and p.proname in ('log_organization_export', 'export_organization_pii', 'log_staff_export')
     and p.prosecdef and p.proconfig = array['search_path=public']
     and has_function_privilege('authenticated', p.oid, 'execute')
     and not has_function_privilege('anon', p.oid, 'execute');
  if v_sayi <> 3 then
    raise exception 'Y3-6 son denetim (h): uc disa aktarma islevinin nitelikleri / erisim haklari korunmadi, bulunan %', v_sayi;
  end if;

  raise notice 'Y3-6 son denetim: hiz sinirlayici kalmadi (islev 0, iliski 0, cron 6), BASE TABLE 78, public islev 214, politika 150, request_ip cagirani 4';
end
$y36s$;
