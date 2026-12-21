-- 20261112170000_y3_kimlik_mfa_eposta.sql — Y3-4a: MFA politika katmanı, kurtarma kodu tablosu ve e-posta
-- doğrulama kapısının veritabanından sökümü
--
-- Amaç: yerel Windows geçişinde (tek okul, tek yönetici; hesap açma, e-posta doğrulama ve iki aşamalı
-- doğrulama üründen çıkar, uygulama açılış şifresi ve disk şifrelemesi Y5–Y7'de gelir) kimlik katmanının
-- sunucu yarısı veritabanından sökülür: 80 tablodaki mfa_aal2_kapisi RESTRICTIVE politikası, kurtarma kodu
-- tablosu ve iki RPC'si, oturum listesi işlevi, e-posta doğrulama işlevi ve altı üyelik yardımcısındaki G110
-- koşulu. Web yarısı (MFA ekranları, kayıt, şifre sıfırlama) Y3-4b'de sökülür; manage-mfa Edge Function'ı
-- ve _shared/jwt-aal.ts bu koşuda silindi.
-- Kaynak: docs/superpowers/plans/2026-11-12-y3-platform-ve-web-yuzeyleri-plani.md (Koşu Y3-4a) ve koşu kartı.
-- Fable kararları: F4 silinen e-posta kapısı bekçisinin (141_g110_eposta_dogrulama_kapisi.sql) yaşayan
-- iddiaları 123_g79_yardimci_null.sql'e taşındı · F5 satır içi MFA kapısı negatifleri "kapıdan geçer"
-- pozitifine çevrildi · F6 mfa_dogrulanmis_faktor_var() düşmez, authenticated EXECUTE hakkı yerinde kalır ·
-- F7 bu dosyadaki TEK açık gövde mfa_dogrulanmis_faktor_var()'ındır (tek satır, satır sonu yok).
-- CLAUDE.md'nin iki maddesi bu migration için GEÇERLİ DEĞİLDİR: G110 "altı işlevi yeniden kuran her migration
-- koşulu korur" (GEÇİŞ takvimi "G91 / G110 … Y3'te" ve onaylı plan koşulun bu koşuda kalkmasını ister) ve G40
-- "fonksiyon yaratan her migration yetki alma üçlüsünü yazar" (yalnız YENİ işlev içindir; create or replace
-- var olan işlevin ACL'sini korur).
--
-- DEĞİŞMEYENLER: satır içi MFA kapısı taşıyan altı ürün işlevi (set_own_consent, soft_delete_guardian,
-- log_organization_export, export_organization_pii, hukuki_onay_ver, get_entry_card) ve ef_rol_baglami'nın
-- MFA bloğu (Y5'te yeniden yazılır; kapılar sabit false yüzünden her zaman AÇIKTIR); mfa_dogrulanmis_faktor_var()
-- imzası, SECURITY DEFINER, search_path, volatilite ve ACL'si; üyelik yardımcılarındaki G43 K1 okul askı
-- süzgeci (organizations.status = 'active'); invoice_items_kisit_kapisi, invoices_kisit_kapisi ve
-- payments_kisit_kapisi RESTRICTIVE politikaları; auth şeması (GoTrue'nun aynı adlı auth.mfa_recovery_codes
-- tablosu dahil); audit_log tablosu ve satırları; supabase/config.toml. Bu migration yeni tablo, politika,
-- tetikleyici, işlev ya da indeks YARATMAZ; yetki verme ya da alma ifadesi YAZMAZ.
--
-- YÖNTEM — altı üyelik yardımcısının (current_org_ids, current_role, current_guardian_child_ids,
-- current_teacher_class_ids, current_teacher_child_ids, ef_rol_baglami) gövdesi bu dosyaya KOPYALANMAZ:
-- pg_get_functiondef ile çalışma anında katalogdan okunur (CR'den arındırılır) ve yalnız G110 koşulunu
-- taşıyan parça silinir. Her işlevde TEK parça vardır, beklenen eşleşme sayısı 1'dir; tutmazsa, yeni metin
-- eskiyle aynıysa, yorumsuz yeni gövdede eposta_dogrulanmis / email_confirmed_at izi kalırsa, G43 K1 okul
-- süzgeci (ef_rol_baglami'nda ayrıca MFA bloğu) kaybolursa ya da pg_proc nitelikleri (prosrc dışında) ile
-- açıklama değişirse migration hiçbir şey uygulamadan düşer. Böylece gövdenin elle yeniden yazımı ve
-- migration-not-in-guard'ın yasakladığı alt sorgu kalıbının bu dosyaya girmesi engellenir.
-- 20261112150000_y3_destek_platform_duyurusu.sql (bölüm 5) aynı kalıbı kullandı.
--   Düşen nesneler:
--     politikalar (80): mfa_aal2_kapisi — public şemasında 80 tabloda (RESTRICTIVE, FOR ALL, TO authenticated);
--     işlevler (4): consume_mfa_recovery_code(uuid, text), replace_mfa_recovery_codes(uuid, text[]),
--       mfa_oturumlarim(), eposta_dogrulanmis();
--     tablo (1): public.mfa_recovery_codes (şema nitelikli; GoTrue'nun auth.mfa_recovery_codes tablosu KALIR).
--   Yeniden kurulanlar: mfa_dogrulanmis_faktor_var() sabit false döner (açıklaması "Y5 kalıntısı"); altı
--   üyelik yardımcısı G110 koşulu olmadan.
--   Varlık koşulu ve zincirleme düşürme ifadeleri YAZILMAZ: eksik nesne hata versin, sayım kilitleri bunu
--   bekler. Sondaki sigorta (do-block) kalan sayıları kilitler; tutmazsa migration düşer.
--
-- Ölçüm notları (yerel katalog; 20261112160000 durumu → bu dosyadan sonra): mfa_aal2_kapisi politikası
-- 80 → 0 · RESTRICTIVE politika 83 → 3 · public politika 230 → 150 · storage politika 13 · realtime politika 0 ·
-- public işlev 221 → 217 · BASE TABLE 80 → 79 · gövdesinde eposta_dogrulanmis, mfa_recovery_codes ya da
-- mfa_oturumlarim geçen işlev 8 → 0 · mfa_dogrulanmis_faktor_var() çağıranı 7 → 7 · cron işi 7 · depolama
-- kovası 8. Düşen dört işleve ve tabloya bağımlı nesne yoktur (pg_depend 0); mfa_dogrulanmis_faktor_var()'a
-- bağımlı nesneler yalnız bu 80 politikadır.
--
-- GERİ ALMA: bu migration canlıya GİTMEZ (canlı ortam Y0'da kapandı); yalnız yerelde uygulanır. Geri dönüş bu
-- dosyanın supabase/migrations/ altından çıkarılıp `npx -y supabase@2.122.0 db reset` ile yapılmasıdır; düşen
-- nesneler, mfa_dogrulanmis_faktor_var()'ın gövdesi ve altı yardımcının G110 koşulu 20261112160000 damgasındaki
-- durumuna döner. Gövde kaynağı yerel katalogdur (db reset sonrası pg_get_functiondef) ya da Y0 dökümüdür
-- (docs/superpowers/specs/2026-11-12-y0-katalog-dokumu/fonksiyonlar.sql); gövde başka bir migration
-- dosyasından kopyalanarak geri kurulmaz.

-- ════════════════════════════════════════════════════════════════════
-- 1. mfa_aal2_kapisi politikaları — pg_policies'ten dinamik döngü; TAM 80 politika (koşu başında ölçülen
--    sabit) düşer, kalan 0 olmalı. Politikalar mfa_dogrulanmis_faktor_var()'a bağlıdır: 2. bölümden ÖNCE.
-- ════════════════════════════════════════════════════════════════════

do $y3p$
declare
  r        record;
  v_dusen  int := 0;
  v_kalan  int;
begin
  for r in
    select pl.schemaname, pl.tablename
      from pg_policies pl
     where pl.policyname = 'mfa_aal2_kapisi'
     order by pl.schemaname, pl.tablename
  loop
    execute format('drop policy mfa_aal2_kapisi on %I.%I', r.schemaname, r.tablename);
    v_dusen := v_dusen + 1;
  end loop;
  if v_dusen <> 80 then
    raise exception 'Y3-4a: mfa_aal2_kapisi politikasi 80 olmali, dusen %', v_dusen;
  end if;
  select count(*)::int into v_kalan from pg_policies pl where pl.policyname = 'mfa_aal2_kapisi';
  if v_kalan <> 0 then
    raise exception 'Y3-4a: mfa_aal2_kapisi politikasi % tabloda kaldi', v_kalan;
  end if;
end
$y3p$;

-- ════════════════════════════════════════════════════════════════════
-- 2. mfa_dogrulanmis_faktor_var() — sabit false (Y5 kalıntısı). Tek açık gövde: gövde TEK satırdır, satır
--    sonu taşımaz (CRLF çalışma kopyası prosrc'ye CR sızdırmasın). İmza, SECURITY DEFINER, search_path,
--    volatilite ve ACL aynı kalmalıdır: işlevin pg_proc nitelikleri (prosrc dışında) önce / sonra
--    karşılaştırılır, farklıysa migration düşer.
-- ════════════════════════════════════════════════════════════════════

do $y3f$
declare
  v_oid   oid := to_regprocedure('public.mfa_dogrulanmis_faktor_var()')::oid;
  v_eski  jsonb;
  v_yeni  jsonb;
begin
  if v_oid is null then
    raise exception 'Y3-4a: mfa_dogrulanmis_faktor_var() bulunamadi';
  end if;
  select to_jsonb(p) - 'prosrc' - 'xmin' into v_eski from pg_proc p where p.oid = v_oid;
  execute $f$create or replace function public.mfa_dogrulanmis_faktor_var() returns boolean language sql stable security definer set search_path = auth, public as 'select false'$f$;
  select to_jsonb(p) - 'prosrc' - 'xmin' into v_yeni from pg_proc p where p.oid = v_oid;
  if v_yeni is distinct from v_eski then
    raise exception 'Y3-4a: mfa_dogrulanmis_faktor_var() nitelikleri (prosrc disinda) degisti';
  end if;
end
$y3f$;

comment on function public.mfa_dogrulanmis_faktor_var() is 'Y5 kalıntısı: sabit false döner (Y3-4a, 2026-11-14); satır içi MFA kapısı taşıyan yedi işlevin çağrısı Y5te işlevle birlikte kaldırılır.';

-- ════════════════════════════════════════════════════════════════════
-- 3. LİTERAL SİLME — 6 işlev: current_org_ids, current_role, current_guardian_child_ids,
--    current_teacher_class_ids, current_teacher_child_ids, ef_rol_baglami. Gövde kataloğun GÜNCEL tanımından
--    alınır (CR'den arındırılmış); her parça beklenen sayıda eşleşmek zorundadır, aksi hâlde hiçbir işlev
--    değişmeden düşer. Silinen parçalar (fiziksel satır olarak):
--      current_org_ids, current_role — G110 koşulu satırı (satır sonu yorumuyla);
--      current_guardian_child_ids, current_teacher_class_ids, current_teacher_child_ids — aynı koşul satırı
--        (noktalı virgülle biter): satır silinir ve noktalı virgül bir üst satırın sonuna taşınır;
--      ef_rol_baglami — G110 yorumunun iki satırı, koşulun üç satırı ve bitişik boş satır (6 satır).
--    KALANLAR (korunan parça kilidi): beşinde ve ef_rol_baglami'nda G43 K1 okul süzgeci; ef_rol_baglami'nda
--    ayrıca mfa_dogrulanmis_faktor_var() çağıran MFA bloğu ve dönüş şekli (role + kaynak).
-- ════════════════════════════════════════════════════════════════════

do $y3l$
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
  v_iz       constant text := $r$eposta_dogrulanmis|email_confirmed_at$r$;
begin
  for r in
    select t.imza, t.kaliplar, t.beklenenler, t.yeniler, t.korunanlar
      from (values
        ('public.current_org_ids()',
         array[
           $r$(?<=\n) *and \(select public\.eposta_dogrulanmis\(\)\)[^\n]*\n$r$],
         array[1],
         array[''],
         array[$r$o\.status = 'active'$r$]),
        ('public."current_role"(uuid)',
         array[
           $r$(?<=\n) *and \(select public\.eposta_dogrulanmis\(\)\)[^\n]*\n$r$],
         array[1],
         array[''],
         array[$r$o\.status = 'active'$r$]),
        ('public.current_guardian_child_ids()',
         array[
           $r$\n *and \(select public\.eposta_dogrulanmis\(\)\);[^\n]*$r$],
         array[1],
         array[';'],
         array[$r$o\.status = 'active'$r$]),
        ('public.current_teacher_class_ids()',
         array[
           $r$\n *and \(select public\.eposta_dogrulanmis\(\)\);[^\n]*$r$],
         array[1],
         array[';'],
         array[$r$o\.status = 'active'$r$]),
        ('public.current_teacher_child_ids()',
         array[
           $r$\n *and \(select public\.eposta_dogrulanmis\(\)\);[^\n]*$r$],
         array[1],
         array[';'],
         array[$r$o\.status = 'active'$r$]),
        ('public.ef_rol_baglami(uuid)',
         array[
           $r$(?<=\n)  -- G110[^\n]*\n  --[^\n]*\n  if not \(select public\.eposta_dogrulanmis\(\)\) then\n    return jsonb_build_object\('role', null, 'kaynak', null\);\n  end if;\n\n$r$],
         array[1],
         array[''],
         array[$r$o\.status = 'active'$r$, $r$mfa_dogrulanmis_faktor_var$r$])
      ) as t(imza, kaliplar, beklenenler, yeniler, korunanlar)
  loop
    v_oid := to_regprocedure(r.imza)::oid;
    if v_oid is null then
      raise exception 'Y3-4a literal: islev bulunamadi: %', r.imza;
    end if;
    if cardinality(r.kaliplar) <> cardinality(r.beklenenler) or cardinality(r.kaliplar) <> cardinality(r.yeniler) then
      raise exception 'Y3-4a literal: parca, sayi ve yeni metin listeleri ayni uzunlukta degil: %', r.imza;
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
        raise exception 'Y3-4a literal: % icin % numarali parca % kez eslesti (beklenen %): %',
          r.imza, i, v_sayi, v_beklenen, left(v_kalip, 70);
      end if;
      v_yeni := regexp_replace(v_yeni, v_kalip, r.yeniler[i], 'g');
    end loop;

    -- (2) DOĞRULA — execute'tan ÖNCE: değişiklik var, yorumsuz sonuçta G110 izi yok, korunan parçalar yerinde.
    if v_yeni = v_eski then
      raise exception 'Y3-4a literal: silme degisiklik uretmedi: %', r.imza;
    end if;
    if regexp_replace(v_yeni, '--[^\n]*', '', 'g') ~ v_iz then
      raise exception 'Y3-4a literal: e-posta dogrulama izi kaldi: %', r.imza;
    end if;
    foreach k in array r.korunanlar loop
      if regexp_replace(v_yeni, '--[^\n]*', '', 'g') !~ k then
        raise exception 'Y3-4a literal: korunan parca kayboldu: % (%)', r.imza, k;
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
      raise exception 'Y3-4a literal: islev nitelikleri ya da aciklamasi degisti: %', r.imza;
    end if;
    v_islev := v_islev + 1;
  end loop;

  if v_islev <> 6 then
    raise exception 'Y3-4a literal: beklenen 6 islev, islenen %', v_islev;
  end if;
  raise notice 'Y3-4a literal silme: % islev', v_islev;
end
$y3l$;

-- ════════════════════════════════════════════════════════════════════
-- 4. Düşen işlevler (4) — imzalar katalogdan. Kurtarma kodu işlevlerinin ve oturum listesi işlevinin tek
--    çağıranı manage-mfa Edge Function'ı ve web idi (ikisi de söküldü); eposta_dogrulanmis()'in çağıranları
--    3. bölümde temizlendi.
-- ════════════════════════════════════════════════════════════════════

drop function public.consume_mfa_recovery_code(uuid, text);
drop function public.replace_mfa_recovery_codes(uuid, text[]);
drop function public.mfa_oturumlarim();
drop function public.eposta_dogrulanmis();

-- ════════════════════════════════════════════════════════════════════
-- 5. Düşen tablo — public.mfa_recovery_codes (şema NİTELİKLİ). GoTrue'nun auth şemasındaki aynı adlı tablosu
--    DOKUNULMAZ. Politikası (mfa_aal2_kapisi) 1. bölümde düştü, tetikleyicisi ve tabloya bakan dış anahtarı yok.
-- ════════════════════════════════════════════════════════════════════

drop table public.mfa_recovery_codes;

-- ════════════════════════════════════════════════════════════════════
-- 6. SON DENETİM — kilitler ölçülen değerlerle; tutmazsa migration düşer.
-- ════════════════════════════════════════════════════════════════════

do $y3s$
declare
  v_sayi  int;
  v_adlar text;
  v_src   text;
begin
  -- (a) mfa_aal2_kapisi politikası kalmadı
  select count(*)::int into v_sayi from pg_policies pl where pl.policyname = 'mfa_aal2_kapisi';
  if v_sayi <> 0 then
    raise exception 'Y3-4a sigorta (a): % mfa_aal2_kapisi politikasi kaldi', v_sayi;
  end if;

  -- (b) RESTRICTIVE politika (public + storage + realtime) TAM 3 ve üç kisit_kapisi
  select count(*)::int, string_agg(pl.policyname::text, ', ' order by pl.policyname::text collate "C")
    into v_sayi, v_adlar
    from pg_policies pl
   where pl.schemaname in ('public', 'storage', 'realtime')
     and pl.permissive = 'RESTRICTIVE';
  if v_sayi <> 3
     or v_adlar is distinct from 'invoice_items_kisit_kapisi, invoices_kisit_kapisi, payments_kisit_kapisi' then
    raise exception 'Y3-4a sigorta (b): RESTRICTIVE politika kumesi 3 kisit_kapisi olmali, bulunan % (%)',
      v_sayi, coalesce(v_adlar, '(yok)');
  end if;

  -- (c) politika sayıları: public 150, storage 13, realtime 0
  select count(*)::int into v_sayi from pg_policies pl where pl.schemaname = 'public';
  if v_sayi <> 150 then
    raise exception 'Y3-4a sigorta (c): public politika sayisi 150 olmali, bulunan %', v_sayi;
  end if;
  select count(*)::int into v_sayi from pg_policies pl where pl.schemaname = 'storage';
  if v_sayi <> 13 then
    raise exception 'Y3-4a sigorta (c): storage politika sayisi 13 olmali, bulunan %', v_sayi;
  end if;
  select count(*)::int into v_sayi from pg_policies pl where pl.schemaname = 'realtime';
  if v_sayi <> 0 then
    raise exception 'Y3-4a sigorta (c): realtime politika sayisi 0 olmali, bulunan %', v_sayi;
  end if;

  -- (d) toplam sayılar: BASE TABLE 79, public işlev 217
  select count(*)::int into v_sayi
    from information_schema.tables t
   where t.table_schema = 'public' and t.table_type = 'BASE TABLE';
  if v_sayi <> 79 then
    raise exception 'Y3-4a sigorta (d): BASE TABLE sayisi 79 olmali, bulunan %', v_sayi;
  end if;
  select count(*)::int into v_sayi from pg_proc p where p.pronamespace = 'public'::regnamespace;
  if v_sayi <> 217 then
    raise exception 'Y3-4a sigorta (d): public islev sayisi 217 olmali, bulunan %', v_sayi;
  end if;

  -- (e) dört işlev yok
  select string_agg(p.oid::regprocedure::text, ', ' order by p.proname) into v_adlar
    from pg_proc p
   where p.pronamespace = 'public'::regnamespace
     and p.proname::text in ('consume_mfa_recovery_code', 'replace_mfa_recovery_codes', 'mfa_oturumlarim', 'eposta_dogrulanmis');
  if v_adlar is not null then
    raise exception 'Y3-4a sigorta (e): dusmesi gereken islev(ler) duruyor: %', v_adlar;
  end if;

  -- (f) tablo yok (şema nitelikli); GoTrue'nun aynı adlı tablosu yerinde
  if to_regclass('public.mfa_recovery_codes') is not null then
    raise exception 'Y3-4a sigorta (f): public.mfa_recovery_codes tablosu kaldi';
  end if;
  if to_regclass('auth.mfa_recovery_codes') is null then
    raise exception 'Y3-4a sigorta (f): GoTrue auth.mfa_recovery_codes tablosu kayboldu';
  end if;

  -- (g) yorumsuz public işlev gövdelerinde düşen yüzeyin izi yok
  select string_agg(p.proname::text, ', ' order by p.proname) into v_adlar
    from pg_proc p
   where p.pronamespace = 'public'::regnamespace
     and regexp_replace(p.prosrc, '--[^\n]*', '', 'g') ~ $r$eposta_dogrulanmis|mfa_recovery_codes|mfa_oturumlarim$r$;
  if v_adlar is not null then
    raise exception 'Y3-4a sigorta (g): dusen yuzeyin izini tasiyan islevler: %', v_adlar;
  end if;

  -- (h) politikaların qual / with_check ifadelerinde MFA izi yok
  select count(*)::int into v_sayi
    from pg_policies pl
   where coalesce(pl.qual, '') ~ $r$mfa_dogrulanmis_faktor_var|aal2$r$
      or coalesce(pl.with_check, '') ~ $r$mfa_dogrulanmis_faktor_var|aal2$r$;
  if v_sayi <> 0 then
    raise exception 'Y3-4a sigorta (h): % politikada MFA izi var', v_sayi;
  end if;

  -- (i) mfa_dogrulanmis_faktor_var(): sabit false, açıklaması Y5 kalıntısı, çağıran (yorumsuz gövde) TAM 7
  select p.prosrc into v_src
    from pg_proc p
   where p.oid = to_regprocedure('public.mfa_dogrulanmis_faktor_var()')::oid;
  if v_src is distinct from 'select false' then
    raise exception 'Y3-4a sigorta (i): mfa_dogrulanmis_faktor_var() govdesi sabit false degil: %', coalesce(v_src, '(yok)');
  end if;
  if coalesce(obj_description(to_regprocedure('public.mfa_dogrulanmis_faktor_var()')::oid, 'pg_proc'), '') !~ 'Y5' then
    raise exception 'Y3-4a sigorta (i): mfa_dogrulanmis_faktor_var() aciklamasi Y5 kalintisini anmiyor';
  end if;
  select count(*)::int into v_sayi
    from pg_proc p
   where p.pronamespace = 'public'::regnamespace
     and p.proname::text <> 'mfa_dogrulanmis_faktor_var'
     and regexp_replace(p.prosrc, '--[^\n]*', '', 'g') ~ 'mfa_dogrulanmis_faktor_var';
  if v_sayi <> 7 then
    raise exception 'Y3-4a sigorta (i): mfa_dogrulanmis_faktor_var() cagiran islev sayisi 7 olmali, bulunan %', v_sayi;
  end if;

  -- (j) cron işi 7, depolama kovası 8 (değişmez)
  select count(*)::int into v_sayi from cron.job;
  if v_sayi <> 7 then
    raise exception 'Y3-4a sigorta (j): cron isi sayisi 7 olmali, bulunan %', v_sayi;
  end if;
  select count(*)::int into v_sayi from storage.buckets;
  if v_sayi <> 8 then
    raise exception 'Y3-4a sigorta (j): kova sayisi 8 olmali, bulunan %', v_sayi;
  end if;

  raise notice 'Y3-4a sigorta: 80 politika, 4 islev ve 1 tablo dustu, 6 yardimci G110 kosulsuz; politika 150, tablo 79, islev 217';
end
$y3s$;
