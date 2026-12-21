-- 20261112100000_y2_abonelik_kapilari_sokumu.sql — Y2-2: SQL abonelik kapılarının tek migration ile sökümü
--
-- Amaç: yerel Windows geçişinde (tek yöneticili, aboneliksiz uygulama) veritabanı işlevlerindeki
-- abonelik durumu / bitiş tarihi kapısı, paket özelliği kapısı ve plan kaynaklı kota sınırı kalkar.
-- Okul artık "aboneliği geçerli mi" diye sorulmadan çalışır: hiçbir public işlev abonelik_yok,
-- ozellik_yok, personel_limiti ya da cocuk_limiti fırlatmaz. SABİT sınırlar (limit_asildi — yalnız
-- sekiz işlevde: admin_bulk_*, admin_start_support_session, hukuki_onay_ver, open_support_ticket)
-- KALIR. Kaynak: docs/superpowers/plans/2026-11-11-y2-abonelik-sokumu-plani.md (Koşu Y2-2) ve
-- docs/superpowers/specs/2026-11-08-yerel-windows-gecisi-design.md (§10).
--
-- DEĞİŞMEYENLER (Y2-3 / Y2-4 / Y2-5): plans, subscriptions, subscription_requests ve
-- trial_notifications tabloları, RLS politikaları, indeksler, kolon hakları; platform yüzeyi
-- (15 abonelik admin_* işlevi, deneme hattı işlevleri, create_subscription_request, 7 platform
-- okuyucusu, admin_audit_actions); set_consent. Bu migration tablo yaratmaz, tablo düşürmez.
--
-- YÖNTEM — gövde kaynağı KATALOGDUR (Y0 dökümü: docs/superpowers/specs/2026-11-12-y0-katalog-dokumu/
-- fonksiyonlar.sql ya da yerel pg_get_functiondef; ikisi aynıdır). Gövde başka bir migration
-- dosyasından KOPYALANMAZ: G105 gövdeleri katalogda yeniden yazdı, dosyadan kopya kapıyı geri
-- getirirdi.
--   1) Döngü A (68 işlev / 68 blok): kanonik dönemli kapı bloğu
--      (if not exists (select 1 from subscriptions … and public.abonelik_donemi_gecerli(…)) then
--      raise exception 'abonelik_yok'; end if;) ile bloğun hemen üstündeki bitişik kapı yorumu
--      (kapının kendi yorumu; 0–5 satır) ve ardındaki tek boş satır silinir.
--   2) Döngü B (11 işlev / 11 blok): kapı-2 bloğu (if not public.abonelik_gecerli(…) then raise
--      exception 'abonelik_yok'; end if;) aynı biçimde silinir.
--   3) Döngü C (17 işlev / 17 blok): özellik kapısı (if not public.effective_feature(…) then raise
--      exception 'ozellik_yok'; end if;) aynı biçimde silinir. 26 özellik kapısının 9'u aşağıdaki
--      açık / literal gövde listesindedir; kalan 17'si A kümesindedir.
--   4) 13 işlev AÇIK GÖVDEYLE yeniden yazılır (kalıp dışı: into + found kapısı, plan sınırı,
--      sessiz özellik dalı, deneme satırı, liste satırı): delete_fee_adjustment, generate_invoices,
--      get_receipt_data, save_fee_adjustment, update_invoice_items, create_staff_invitation,
--      upsert_child_with_guardians, import_children, import_staff, get_prereg_form, submit_prereg,
--      create_organization_with_setup, destek_yazma_bekci. Gövde Y0 dökümüyle BİREBİRDİR
--      (girinti, boş satır, yorum, $function$ etiketi); fark yalnız her işlevin önündeki
--      "kaldırılan" satırında sayılan kapı / sınır / deneme / liste satırlarıdır.
--   5) 5 işlev LİTERAL SİLMEYLE yeniden yazılır (cancel_invoice, record_payment, save_fee_plan,
--      enroll_application, get_pending_counts): gövdelerinde alt sorgulu "not in" koşulu var;
--      açık gövdeyle yazılırsa apps/web/tests/migration-not-in-guard.test.ts (G57) kırılır,
--      koşulu "not exists"e çevirmek ise kapı dışı satır değişikliği olurdu. Bu yüzden gövde
--      kataloğun GÜNCEL tanımından alınır ve yalnız kapı parçaları — her biri TAM 1 kez
--      eşleşmek zorunda olan kalıplarla — silinir (G105 Koşu A yöntemi).
--   6) Düşürmeler: abonelik_yazma_bekci tetikleyicisi (9 tablo) ve işlevi, storage.objects
--      üzerindeki 3 abonelik_kapisi_* politikası, effective_feature / abonelik_gecerli /
--      abonelik_donemi_gecerli işlevleri.
--   7) Son denetim: kapı izi 0; abonelik tablolarına başvuran işlev kümesi TAM OLARAK 26 platform
--      işlevi; limit_asildi yalnız 8 sabit sınır işlevinde.
-- Ölçümler ve denetimler YORUMSUZ gövdede yapılır: set_consent'in docs/plans/ yorumu tablo
-- adına, save_driver'ın tarihçe yorumu abonelik_yok'a takılır; ikisi de kod değildir.
--
-- Sayım kilitleri ÖLÇÜLMÜŞ değerlerdir (yerel katalog, db reset sonrası, son damga
-- 20261020130000): A 68 / 68, B 11 / 11, C 17 / 17, literal 5 işlev, açık gövde 13 işlev.
-- Değer tutmazsa migration hiçbir işlev değişmeden düşer: her döngü önce HESAPLAR, sonra
-- DOĞRULAR (sayım kilidi, "değişiklik üretti", kapı izi kalmadı), en son UYGULAR ve her
-- işlevde pg_proc niteliklerinin (sahiplik, erişim hakları, security definer, ayarlar,
-- uçuculuk) ve açıklamasının değişmediğini karşılaştırır.
--
-- ACL / yorum / sahiplik: bu dosya grant ya da revoke YAZMAZ ve yeni işlev yaratmaz.
-- create or replace işlevin sahibini, erişim haklarını (ACL) ve yorumunu korur (G105 Koşu B
-- emsali); supabase/tests/database/95_g40_grant_paritesi.sql ölçer.
--
-- Satır sonu: katalogda CR taşıyan dört hedef (create_staff_invitation, record_payment,
-- save_fee_plan, submit_prereg) bu migration sonrasında LF satır sonludur — Y0 aracı CRLF'i LF'e
-- çevirmişti; açık gövdeler Y0'dan, literal silme adımı ise CR'den arındırılmış katalog
-- tanımından yazılır. Yalnız satır sonu farkıdır, gövde değişmez.
--
-- GERİ ALMA: bu migration canlıya GİTMEZ (canlı Y0'da kapandı); yalnız yerelde uygulanır.
-- Geri dönüş: bu dosya supabase/migrations/ altından çıkarılıp (son damga 20261020130000 kalır)
-- `npx -y supabase@2.122.0 db reset` ile yapılır; tüm işlevler, tetikleyiciler ve politikalar
-- 20261020130000 damgasındaki durumuna döner. Tek tek geri alma (G105 kapı yüzeyinin kuruluş
-- ve kaldırılış sırası) 20261006100000_g105_abonelik_suresi.sql ve
-- 20261006110000_g105_kapisiz_islevler.sql dosyalarının GERİ ALMA bloklarında yazılıdır; silinen
-- gövdelerin önceki hâli o dosyalardaki ve onlardan önceki migration'lardaki tanımlardır.

-- ════════════════════════════════════════════════════════════════════
-- 1. Döngü A — kanonik dönemli kapı bloğu (68 işlev / 68 blok)
--    SATIR kalıbı: bloğun hemen üstündeki ardışık yorum satırları + blok + ardındaki tek boş
--    satır, TAM satırlar halinde (başlangıç: satır başı; CRLF'e dayanıklı). Önce HESAPLANIR,
--    HİÇBİR execute'tan ÖNCE doğrulanır, sonra uygulanır. Geçici tablo bloğun İÇİNDE kurulur.
-- ════════════════════════════════════════════════════════════════════

do $y2a$
declare
  r        record;
  v_islev  int;
  v_blok   int;
  v_adlar  text;
  -- Üç döngünün DIŞLADIĞI adlar: açık / literal gövdeyle yazılan 18 işlev + düşecek 4 yardımcı.
  v_haric  constant text[] := array[
    'cancel_invoice', 'create_organization_with_setup', 'create_staff_invitation', 'delete_fee_adjustment',
    'destek_yazma_bekci', 'enroll_application', 'generate_invoices', 'get_pending_counts', 'get_prereg_form',
    'get_receipt_data', 'import_children', 'import_staff', 'record_payment', 'save_fee_adjustment',
    'save_fee_plan', 'submit_prereg', 'update_invoice_items', 'upsert_child_with_guardians',
    'abonelik_donemi_gecerli', 'abonelik_gecerli', 'abonelik_yazma_bekci', 'effective_feature'];
  v_ham    constant text := $r$if not exists\s*\(\s*select 1\s+from (public\.)?subscriptions(\s+s)?\s+where\s+(s\.)?organization_id\s*=\s*[\w.]+\s+and\s+(s\.)?status\s+in\s*\(\s*'active'\s*,\s*'trialing'\s*\)\s+and\s+public\.abonelik_donemi_gecerli\((s\.)?organization_id,\s*(s\.)?current_period_end\)\s*\)\s*then\s+raise exception 'abonelik_yok';\s*end if;$r$;
  v_satir  constant text := $r$(?<=\n)(?:[ \t]*--[^\n]*\n)*[ \t]*$r$ || v_ham || $r$[ \t]*\r?\n(?:[ \t]*\r?\n)?$r$;
begin
  -- (1) HESAPLA — bu adımda veritabanında hiçbir işlev değişmez.
  create temp table y2_sokum_a (
    oid       oid,
    ad        text,
    eski      text,
    yeni      text,
    blok      int,
    silinen   int,
    nitelik   jsonb,
    aciklama  text
  ) on commit drop;

  insert into y2_sokum_a (oid, ad, eski, yeni, blok, silinen, nitelik, aciklama)
  select t.oid,
         t.ad,
         t.eski,
         regexp_replace(t.eski, v_satir, '', 'g'),
         (select count(*)::int from regexp_matches(t.eski, v_ham, 'g')),
         (select count(*)::int from regexp_matches(t.eski, v_satir, 'g')),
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
             and p.prosrc ~ v_ham
             and p.proname::text <> all (v_haric)) t;

  -- (2) DOĞRULA — HİÇBİR execute'tan ÖNCE. Sayım kilidi: 68 işlev / 68 blok (canlı şema yerelden
  --     farklıysa yayın burada durur, hiçbir işlev değişmeden).
  select count(*), coalesce(sum(blok), 0)
    into v_islev, v_blok
    from y2_sokum_a;
  if v_islev <> 68 or v_blok <> 68 then
    raise exception 'Y2-2 A: beklenen 68 islev / 68 blok, bulunan % islev / % blok', v_islev, v_blok;
  end if;

  -- Her blok tam satırlar halinde silinmeli (ham blok sayısı = SATIR kalıbı sayısı).
  select string_agg(ad, ', ' order by ad) into v_adlar
    from y2_sokum_a
   where silinen <> blok;
  if v_adlar is not null then
    raise exception 'Y2-2 A: blok tam satirlar halinde silinemedi: %', v_adlar;
  end if;

  -- Silme değişiklik üretmeli.
  select string_agg(ad, ', ' order by ad) into v_adlar
    from y2_sokum_a
   where yeni = eski;
  if v_adlar is not null then
    raise exception 'Y2-2 A: silme degisiklik uretmedi: %', v_adlar;
  end if;

  -- Yorumsuz yeni tanımda dönem kapısının hiçbir izi kalmamalı (yorum satırları kod değildir).
  select string_agg(ad, ', ' order by ad) into v_adlar
    from y2_sokum_a
   where regexp_replace(yeni, '--[^\n]*', '', 'g')
         ~ $r$abonelik_donemi_gecerli\(|raise exception 'abonelik_yok'|\msubscriptions\M$r$;
  if v_adlar is not null then
    raise exception 'Y2-2 A: kapi izi kaldi: %', v_adlar;
  end if;

  -- (3) UYGULA — ad sırasıyla. Her işlevde pg_proc satırının prosrc DIŞINDAKİ tüm kolonları
  --     (sahiplik, erişim hakları, security definer, ayarlar, uçuculuk, paralellik, maliyet,
  --     varsayılan argümanlar, dönüş türü) ve açıklaması önce / sonra karşılaştırılır.
  for r in select * from y2_sokum_a order by ad, oid loop
    execute r.yeni;
    if (select to_jsonb(p) - 'prosrc' - 'xmin' from pg_proc p where p.oid = r.oid)
         is distinct from r.nitelik
       or obj_description(r.oid, 'pg_proc') is distinct from r.aciklama then
      raise exception 'Y2-2 A: islev nitelikleri ya da aciklamasi degisti: %', r.ad;
    end if;
  end loop;

  drop table y2_sokum_a;
  raise notice 'Y2-2 dongu A: % islev / % blok', v_islev, v_blok;
end
$y2a$;

-- ════════════════════════════════════════════════════════════════════
-- 2. Döngü B — kapı-2 bloğu (11 işlev / 11 blok): apply_academic_year_rollover,
--    change_member_role, link_guardian_child, resend_parent_invitation,
--    resend_staff_invitation, save_academic_year_rollover, save_contract_terms,
--    save_organization_settings, set_child_photo, share_distribution, update_guardian.
--    Aynı iskelet: önce HESAPLA, sonra DOĞRULA, en son UYGULA.
-- ════════════════════════════════════════════════════════════════════

do $y2b$
declare
  r        record;
  v_islev  int;
  v_blok   int;
  v_adlar  text;
  v_haric  constant text[] := array[
    'cancel_invoice', 'create_organization_with_setup', 'create_staff_invitation', 'delete_fee_adjustment',
    'destek_yazma_bekci', 'enroll_application', 'generate_invoices', 'get_pending_counts', 'get_prereg_form',
    'get_receipt_data', 'import_children', 'import_staff', 'record_payment', 'save_fee_adjustment',
    'save_fee_plan', 'submit_prereg', 'update_invoice_items', 'upsert_child_with_guardians',
    'abonelik_donemi_gecerli', 'abonelik_gecerli', 'abonelik_yazma_bekci', 'effective_feature'];
  v_ham    constant text := $r$if not public\.abonelik_gecerli\([^;]*\)\s*then\s+raise exception 'abonelik_yok';\s*end if;$r$;
  v_satir  constant text := $r$(?<=\n)(?:[ \t]*--[^\n]*\n)*[ \t]*$r$ || v_ham || $r$[ \t]*\r?\n(?:[ \t]*\r?\n)?$r$;
begin
  create temp table y2_sokum_b (
    oid       oid,
    ad        text,
    eski      text,
    yeni      text,
    blok      int,
    silinen   int,
    nitelik   jsonb,
    aciklama  text
  ) on commit drop;

  insert into y2_sokum_b (oid, ad, eski, yeni, blok, silinen, nitelik, aciklama)
  select t.oid,
         t.ad,
         t.eski,
         regexp_replace(t.eski, v_satir, '', 'g'),
         (select count(*)::int from regexp_matches(t.eski, v_ham, 'g')),
         (select count(*)::int from regexp_matches(t.eski, v_satir, 'g')),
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
             and p.prosrc ~ v_ham
             and p.proname::text <> all (v_haric)) t;

  select count(*), coalesce(sum(blok), 0)
    into v_islev, v_blok
    from y2_sokum_b;
  if v_islev <> 11 or v_blok <> 11 then
    raise exception 'Y2-2 B: beklenen 11 islev / 11 blok, bulunan % islev / % blok', v_islev, v_blok;
  end if;

  select string_agg(ad, ', ' order by ad) into v_adlar
    from y2_sokum_b
   where silinen <> blok;
  if v_adlar is not null then
    raise exception 'Y2-2 B: blok tam satirlar halinde silinemedi: %', v_adlar;
  end if;

  select string_agg(ad, ', ' order by ad) into v_adlar
    from y2_sokum_b
   where yeni = eski;
  if v_adlar is not null then
    raise exception 'Y2-2 B: silme degisiklik uretmedi: %', v_adlar;
  end if;

  select string_agg(ad, ', ' order by ad) into v_adlar
    from y2_sokum_b
   where regexp_replace(yeni, '--[^\n]*', '', 'g')
         ~ $r$abonelik_gecerli\(|raise exception 'abonelik_yok'$r$;
  if v_adlar is not null then
    raise exception 'Y2-2 B: kapi izi kaldi: %', v_adlar;
  end if;

  for r in select * from y2_sokum_b order by ad, oid loop
    execute r.yeni;
    if (select to_jsonb(p) - 'prosrc' - 'xmin' from pg_proc p where p.oid = r.oid)
         is distinct from r.nitelik
       or obj_description(r.oid, 'pg_proc') is distinct from r.aciklama then
      raise exception 'Y2-2 B: islev nitelikleri ya da aciklamasi degisti: %', r.ad;
    end if;
  end loop;

  drop table y2_sokum_b;
  raise notice 'Y2-2 dongu B: % islev / % blok', v_islev, v_blok;
end
$y2b$;

-- ════════════════════════════════════════════════════════════════════
-- 3. Döngü C — özellik kapısı (17 işlev / 17 blok). A'dan SONRA çalışır (güncel kataloğu okur).
--    Özellik kapısı taşıyan 26 işlevin 9'u açık / literal gövde listesindedir (cancel_invoice,
--    delete_fee_adjustment, enroll_application, generate_invoices, get_receipt_data,
--    record_payment, save_fee_adjustment, save_fee_plan, update_invoice_items); kalan 17'sinin
--    hepsi A kümesindedir.
-- ════════════════════════════════════════════════════════════════════

do $y2c$
declare
  r        record;
  v_islev  int;
  v_blok   int;
  v_adlar  text;
  v_haric  constant text[] := array[
    'cancel_invoice', 'create_organization_with_setup', 'create_staff_invitation', 'delete_fee_adjustment',
    'destek_yazma_bekci', 'enroll_application', 'generate_invoices', 'get_pending_counts', 'get_prereg_form',
    'get_receipt_data', 'import_children', 'import_staff', 'record_payment', 'save_fee_adjustment',
    'save_fee_plan', 'submit_prereg', 'update_invoice_items', 'upsert_child_with_guardians',
    'abonelik_donemi_gecerli', 'abonelik_gecerli', 'abonelik_yazma_bekci', 'effective_feature'];
  v_ham    constant text := $r$if not public\.effective_feature\([^;]*\)\s*then\s+raise exception 'ozellik_yok';\s*end if;$r$;
  v_satir  constant text := $r$(?<=\n)(?:[ \t]*--[^\n]*\n)*[ \t]*$r$ || v_ham || $r$[ \t]*\r?\n(?:[ \t]*\r?\n)?$r$;
begin
  create temp table y2_sokum_c (
    oid       oid,
    ad        text,
    eski      text,
    yeni      text,
    blok      int,
    silinen   int,
    nitelik   jsonb,
    aciklama  text
  ) on commit drop;

  insert into y2_sokum_c (oid, ad, eski, yeni, blok, silinen, nitelik, aciklama)
  select t.oid,
         t.ad,
         t.eski,
         regexp_replace(t.eski, v_satir, '', 'g'),
         (select count(*)::int from regexp_matches(t.eski, v_ham, 'g')),
         (select count(*)::int from regexp_matches(t.eski, v_satir, 'g')),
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
             and p.prosrc ~ v_ham
             and p.proname::text <> all (v_haric)) t;

  select count(*), coalesce(sum(blok), 0)
    into v_islev, v_blok
    from y2_sokum_c;
  if v_islev <> 17 or v_blok <> 17 then
    raise exception 'Y2-2 C: beklenen 17 islev / 17 blok, bulunan % islev / % blok', v_islev, v_blok;
  end if;

  select string_agg(ad, ', ' order by ad) into v_adlar
    from y2_sokum_c
   where silinen <> blok;
  if v_adlar is not null then
    raise exception 'Y2-2 C: blok tam satirlar halinde silinemedi: %', v_adlar;
  end if;

  select string_agg(ad, ', ' order by ad) into v_adlar
    from y2_sokum_c
   where yeni = eski;
  if v_adlar is not null then
    raise exception 'Y2-2 C: silme degisiklik uretmedi: %', v_adlar;
  end if;

  select string_agg(ad, ', ' order by ad) into v_adlar
    from y2_sokum_c
   where regexp_replace(yeni, '--[^\n]*', '', 'g')
         ~ $r$effective_feature\(|raise exception 'ozellik_yok'$r$;
  if v_adlar is not null then
    raise exception 'Y2-2 C: kapi izi kaldi: %', v_adlar;
  end if;

  for r in select * from y2_sokum_c order by ad, oid loop
    execute r.yeni;
    if (select to_jsonb(p) - 'prosrc' - 'xmin' from pg_proc p where p.oid = r.oid)
         is distinct from r.nitelik
       or obj_description(r.oid, 'pg_proc') is distinct from r.aciklama then
      raise exception 'Y2-2 C: islev nitelikleri ya da aciklamasi degisti: %', r.ad;
    end if;
  end loop;

  drop table y2_sokum_c;
  raise notice 'Y2-2 dongu C: % islev / % blok', v_islev, v_blok;
end
$y2c$;

-- ════════════════════════════════════════════════════════════════════
-- 4a. AÇIK GÖVDELER — 13 işlev (create or replace function, TAM tanım)
--     Kaynak: katalog (Y0 dökümü). Her gövdenin önündeki satır, kaldırılan kapı / sınır / deneme /
--     liste satırlarını sayar; başka hiçbir satır değişmez.
-- ════════════════════════════════════════════════════════════════════

-- 1/13 delete_fee_adjustment — gövde kaynağı: katalog (Y0 dökümü); kaldırılan: v_features bildirimi, Kapı 2 (abonelik_yok, FOUND) ve Kapı 3 (ozellik_yok, 'fees') blokları
CREATE OR REPLACE FUNCTION public.delete_fee_adjustment(p jsonb)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_org uuid;
  v_adj_id uuid;
  v_adj fee_adjustments%rowtype;
begin
  begin
    v_org := (p->>'organization_id')::uuid;
  exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;

  if v_org is null then
    raise exception 'gecersiz_girdi';
  end if;

  -- ── Kapı 1: yetkisiz ────────────────────────────────────────────────
  if not public.role_can(coalesce(public.current_role(v_org), ''), 'fees.manage') then
    raise exception 'yetkisiz';
  end if;

  -- ── Alan ayrıştırma (üç kapıdan SONRA) ──────────────────────────────
  begin
    v_adj_id := (p->>'fee_adjustment_id')::uuid;
  exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;

  if v_adj_id is null then
    raise exception 'gecersiz_girdi';
  end if;

  select * into v_adj from fee_adjustments where id = v_adj_id and organization_id = v_org;
  if not found then
    raise exception 'bulunamadi';
  end if;

  delete from fee_adjustments where id = v_adj_id and organization_id = v_org;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (v_org, auth.uid(), 'fee_adjustment.deleted', 'fee_adjustment', v_adj_id,
          jsonb_build_object('child_id', v_adj.child_id, 'tur', v_adj.tur));
end;
$function$;

-- 2/13 generate_invoices — gövde kaynağı: katalog (Y0 dökümü); kaldırılan: v_features bildirimi, Kapı 2 (abonelik_yok, FOUND) ve Kapı 3 (ozellik_yok, 'fees') blokları
CREATE OR REPLACE FUNCTION public.generate_invoices(p jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_org uuid;
  v_plan_id uuid;
  v_due_date date;
  v_today date;
  v_plan fee_plans%rowtype;
  v_child_ids_raw jsonb;
  v_child_elem jsonb;
  v_child_id uuid;
  v_child_ids uuid[] := '{}';
  v_seen_children uuid[] := '{}';
  v_created int := 0;
  v_skipped int := 0;
  v_dry_run_raw jsonb;
  v_dry_run boolean;
  v_satirlar jsonb := '[]'::jsonb;
  v_kalemler jsonb;
  v_kalem_tutar numeric(12,2);
  v_toplam numeric(12,2);
  v_fa record;
  v_exists boolean;
  v_toplamlar numeric(12,2)[] := '{}';
  v_kalemler_arr jsonb[] := '{}';
  v_mevcut_arr boolean[] := '{}';
  v_idx int;
  v_invoice_id uuid;
  v_sira int;
  v_item jsonb;
begin
  begin
    v_org := (p->>'organization_id')::uuid;
  exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;

  if v_org is null then
    raise exception 'gecersiz_girdi';
  end if;

  -- Kapı 1: yetkisiz — G34 (K-G34-1): fees.manage. DEĞİŞMEDİ.
  if not public.role_can(coalesce(public.current_role(v_org), ''), 'fees.manage') then
    raise exception 'yetkisiz';
  end if;

  -- ── Alan ayrıştırma (üç kapıdan SONRA) ───────────────────────────────
  begin
    v_plan_id := (p->>'fee_plan_id')::uuid;
    v_due_date := (p->>'due_date')::date;
  exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;

  if v_plan_id is null or v_due_date is null then
    raise exception 'gecersiz_girdi';
  end if;

  -- G89 — dry_run (jsonb_typeof fail-closed: anahtar VARSA yalnız boolean
  -- kabul edilir; YOKSA/JSON null İSE false).
  v_dry_run_raw := p->'dry_run';
  if v_dry_run_raw is not null and jsonb_typeof(v_dry_run_raw) <> 'boolean' then
    raise exception 'gecersiz_girdi';
  end if;
  v_dry_run := coalesce((p->>'dry_run')::boolean, false);

  -- "Bugün" İstanbul günü (A10 kalıbı). due_date GEÇMİŞ OLABİLİR ama
  -- bugün+2 yıldan İLERİ olamaz.
  v_today := (now() at time zone 'Europe/Istanbul')::date;
  if v_due_date > (v_today + interval '2 years')::date then
    raise exception 'gecersiz_girdi';
  end if;

  select * into v_plan from fee_plans where id = v_plan_id and organization_id = v_org;
  if not found or not v_plan.is_active then
    raise exception 'plan_bulunamadi';
  end if;

  v_child_ids_raw := coalesce(p->'child_ids', '[]'::jsonb);
  if jsonb_typeof(v_child_ids_raw) is distinct from 'array'
     or jsonb_array_length(v_child_ids_raw) = 0 then
    raise exception 'gecersiz_girdi';
  end if;

  for v_child_elem in select * from jsonb_array_elements(v_child_ids_raw) loop
    begin
      v_child_id := (v_child_elem #>> '{}')::uuid;
    exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
      raise exception 'gecersiz_girdi';
    end;

    if v_child_id is null then
      raise exception 'gecersiz_girdi';
    end if;

    -- Mükerrer child_id: idempotent toplu üretimin created/skipped sayacı
    -- tutarlılığı için (A9/A10 dersi AYNEN) — aynı çocuk bir çağrıda tekildir.
    if v_child_id = any(v_seen_children) then
      raise exception 'gecersiz_girdi';
    end if;
    v_seen_children := array_append(v_seen_children, v_child_id);

    if not exists (
      select 1 from children where id = v_child_id and organization_id = v_org and deleted_at is null
    ) then
      raise exception 'gecersiz_girdi';
    end if;

    v_child_ids := array_append(v_child_ids, v_child_id);
  end loop;

  -- ════════════════════════════════════════════════════════════════════
  -- G89 K3 — kalem hesabı: HER çocuk için taban ('aidat', plan.amount) +
  -- aktif fee_adjustments (is_active VE academic_year null-ya-da-plan'a
  -- eşit) → kalem listesi + toplam. dry_run VE yazma modunda ORTAK geçiş
  -- (bu döngü İÇİNDE HİÇBİR insert/audit yapılmaz — hepsi-ya-hiç güvencesi
  -- için negatiflik kontrolü döngü TAMAMLANDIKTAN SONRA, üretim
  -- döngüsünden ÖNCE ayrı bir adımda yürür). `v_kalemler` her çocuk için
  -- taban artı fee_adjustments sırasıyla birikir; 'fee_adjustment_id'
  -- taban kalemde null'dur (yalnız iç kullanım — dry_run yanıtında da
  -- döner, izlenebilirlik amaçlı).
  -- ════════════════════════════════════════════════════════════════════
  foreach v_child_id in array v_child_ids loop
    v_kalemler := jsonb_build_array(jsonb_build_object(
      'tur', 'aidat', 'ad', v_plan.name, 'tutar', v_plan.amount, 'fee_adjustment_id', null));
    v_toplam := v_plan.amount;

    for v_fa in
      select id, tur, ad, hesap, deger
      from fee_adjustments
      where child_id = v_child_id and organization_id = v_org and is_active
        and (academic_year is null or academic_year = v_plan.academic_year)
      -- K3: "taban → ek_kalem → indirim" sırası (spec). Metin sıralamasında
      -- 'ek_kalem' < 'indirim' ('e' < 'i') — bu yüzden ASC, ek_kalem'i önce
      -- getirir (DESC ile ters — düzeltme turu 1 bulgusu).
      order by tur asc, created_at
    loop
      if v_fa.tur = 'ek_kalem' then
        v_kalem_tutar := v_fa.deger;
      elsif v_fa.hesap = 'tutar' then
        v_kalem_tutar := v_fa.deger;
      else
        -- yüzde YALNIZ aidat TABANINA uygulanır — ek kaleme ASLA (K3);
        -- fee_adjustments_ek_kalem_check zaten hesap='yuzde'yi ek_kalem'de
        -- imkânsız kılar, bu dal yalnız tur='indirim' için çalışır.
        v_kalem_tutar := round(v_plan.amount * v_fa.deger / 100, 2);
      end if;

      v_kalemler := v_kalemler || jsonb_build_object(
        'tur', v_fa.tur, 'ad', v_fa.ad, 'tutar', v_kalem_tutar, 'fee_adjustment_id', v_fa.id);

      if v_fa.tur = 'indirim' then
        v_toplam := v_toplam - v_kalem_tutar;
      else
        v_toplam := v_toplam + v_kalem_tutar;
      end if;
    end loop;

    -- idempotent üretim kontrolü — dry_run'da 'mevcut', yazmada skip kararı.
    v_exists := exists (
      select 1 from invoices
      where child_id = v_child_id and fee_plan_id = v_plan_id and due_date = v_due_date
        and status <> 'cancelled' and deleted_at is null
    );

    v_toplamlar := array_append(v_toplamlar, v_toplam);
    v_kalemler_arr := array_append(v_kalemler_arr, v_kalemler);
    v_mevcut_arr := array_append(v_mevcut_arr, v_exists);

    if v_dry_run then
      v_satirlar := v_satirlar || jsonb_build_array(jsonb_build_object(
        'child_id', v_child_id, 'taban', v_plan.amount, 'kalemler', v_kalemler,
        'toplam', v_toplam, 'mevcut', v_exists));
    end if;
  end loop;

  -- dry_run: HİÇBİR insert/audit yapılmaz — yalnız önizleme döner.
  if v_dry_run then
    return jsonb_build_object('dry_run', true, 'satirlar', v_satirlar);
  end if;

  -- ── Hepsi-ya-hiç (K3): herhangi bir çocuğun toplamı negatifse HİÇBİR
  --    fatura yazılmaz. Bu kontrol tüm çocukların toplamları hesaplandıktan
  --    SONRA, üretim döngüsünden (aşağıdaki ilk insert) ÖNCE çalışır —
  --    böylece parçalı yazma (bazı çocuklar yazılıp bazıları reddedilme)
  --    İMKÂNSIZDIR. ──────────────────────────────────────────────────────
  if exists (select 1 from unnest(v_toplamlar) t where t < 0) then
    raise exception 'tutar_negatif';
  end if;

  -- ── Üretim (idempotent: status != 'cancelled' VE deleted_at is null
  --    fatura varsa ATLA) ───────────────────────────────────────────────
  for v_idx in 1..array_length(v_child_ids, 1) loop
    v_child_id := v_child_ids[v_idx];

    if v_mevcut_arr[v_idx] then
      v_skipped := v_skipped + 1;
    else
      -- exists()-kontrolü TEK BAŞINA yarış koşuluna karşı yetersiz (bkz.
      -- fee_rpc.sql'deki NOT) — kısmi unique index gerçek sigorta; bu
      -- sarmalı blok index'in ürettiği ham 23505'in sızmasını engelleyip
      -- doğru sayaca (skipped) düşürür.
      begin
        insert into invoices (organization_id, child_id, fee_plan_id, due_date, amount, status)
        values (v_org, v_child_id, v_plan_id, v_due_date, v_toplamlar[v_idx], 'pending')
        returning id into v_invoice_id;

        v_sira := 0;
        for v_item in select * from jsonb_array_elements(v_kalemler_arr[v_idx]) loop
          v_sira := v_sira + 1;
          insert into invoice_items (organization_id, invoice_id, sira, tur, ad, tutar, fee_adjustment_id)
          values (v_org, v_invoice_id, v_sira, v_item->>'tur', v_item->>'ad',
                  (v_item->>'tutar')::numeric(12,2), (v_item->>'fee_adjustment_id')::uuid);
        end loop;

        v_created := v_created + 1;
      exception when unique_violation then
        v_skipped := v_skipped + 1;
      end;
    end if;
  end loop;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (v_org, auth.uid(), 'invoice.generated', 'fee_plan', v_plan_id,
          jsonb_build_object('fee_plan_id', v_plan_id, 'due_date', v_due_date,
                              'created', v_created, 'skipped', v_skipped, 'kalemli', true));

  return jsonb_build_object('created', v_created, 'skipped', v_skipped);
end;
$function$;

-- 3/13 get_receipt_data — gövde kaynağı: katalog (Y0 dökümü); kaldırılan: v_features bildirimi, Kapı 2 (abonelik_yok, FOUND) ve Kapı 3 (ozellik_yok, 'fees') blokları
CREATE OR REPLACE FUNCTION public.get_receipt_data(p jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_org uuid;
  v_payment_id uuid;
  v_payment payments%rowtype;
  v_invoice invoices%rowtype;
  v_plan_adi text;
  v_okul jsonb;
  v_cocuk jsonb;
  v_kalemler jsonb;
  v_alan_kisi text;
  v_odeme jsonb;
  v_kalan numeric(12,2);
begin
  begin
    v_org := (p->>'organization_id')::uuid;
  exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;

  if v_org is null then
    raise exception 'gecersiz_girdi';
  end if;

  -- ── Kapı 1: yetkisiz (record_payment İLE AYNI kapı — makbuz görmek de
  -- tahsilat yetkisi ister) ────────────────────────────────────────────
  if not public.role_can(coalesce(public.current_role(v_org), ''), 'fees.manage') then
    raise exception 'yetkisiz';
  end if;

  -- ── Alan ayrıştırma (üç kapıdan SONRA) ──────────────────────────────
  begin
    v_payment_id := (p->>'payment_id')::uuid;
  exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;

  if v_payment_id is null then
    raise exception 'gecersiz_girdi';
  end if;

  -- Ödeme org-içi olmalı — org dışı/yok TEK hatayla kapatılır (bilgi
  -- sızdırmaz, record_payment'ın `fatura_bulunamadi` İLE AYNI ilke, yalnız
  -- burada tek bir gecersiz_girdi'ye indirgenmiştir çünkü çağıran zaten
  -- fees.manage sahibi — ayrım pratik değer taşımıyor).
  select * into v_payment from payments
  where id = v_payment_id and organization_id = v_org;

  if not found then
    raise exception 'gecersiz_girdi';
  end if;

  select * into v_invoice from invoices
  where id = v_payment.invoice_id and organization_id = v_org and deleted_at is null;

  if not found then
    raise exception 'gecersiz_girdi';
  end if;

  select jsonb_build_object(
           'ad', o.name, 'adres', o.address, 'sehir', o.city,
           'telefon', o.phone, 'logo_yolu', o.logo_url)
    into v_okul
  from organizations o where o.id = v_org;

  select jsonb_build_object(
           'id', c.id, 'ad_soyad', c.first_name || ' ' || c.last_name, 'sinif', k.name)
    into v_cocuk
  from children c
  left join classes k on k.id = c.class_id and k.deleted_at is null
  where c.id = v_invoice.child_id;

  select fp.name into v_plan_adi from fee_plans fp where fp.id = v_invoice.fee_plan_id;

  select coalesce(jsonb_agg(
           jsonb_build_object('tur', ii.tur, 'ad', ii.ad, 'tutar', ii.tutar)
           order by ii.sira), '[]'::jsonb)
    into v_kalemler
  from invoice_items ii
  where ii.invoice_id = v_invoice.id and ii.organization_id = v_org;

  -- K2 İLE AYNI ilke — kalemsiz (eski) faturada örtük tek aidat kalemi
  -- (`@shared/fees`in `ortukKalemler`i İLE AYNI yedek ad: 'Aidat').
  if jsonb_array_length(v_kalemler) = 0 then
    v_kalemler := jsonb_build_array(jsonb_build_object(
      'tur', 'aidat', 'ad', coalesce(v_plan_adi, 'Aidat'), 'tutar', v_invoice.amount));
  end if;

  select coalesce(pr.full_name, '') into v_alan_kisi
  from profiles pr where pr.id = v_payment.received_by;

  v_odeme := jsonb_build_object(
    'id', v_payment.id,
    'tutar', v_payment.amount,
    'tarih', v_payment.paid_at,
    'yontem', v_payment.method,
    'alan_kisi', coalesce(v_alan_kisi, ''),
    'not', v_payment.note);

  -- `payments` tablosunda iptal/soft-delete kolonu YOK (bugünkü şema) — TEK
  -- kaynak record_payment'ın `v_existing_total` hesabıyla AYNI: faturaya
  -- bağlı TÜM ödemelerin toplamı.
  select v_invoice.amount - coalesce(sum(p2.amount), 0) into v_kalan
  from payments p2
  where p2.invoice_id = v_invoice.id;

  return jsonb_build_object(
    'okul', v_okul,
    'cocuk', v_cocuk,
    'fatura', jsonb_build_object(
      'id', v_invoice.id,
      'plan_adi', v_plan_adi,
      'vade', v_invoice.due_date,
      'tutar', v_invoice.amount,
      'kalemler', v_kalemler),
    'odeme', v_odeme,
    'kalan', v_kalan);
end;
$function$;

-- 4/13 save_fee_adjustment — gövde kaynağı: katalog (Y0 dökümü); kaldırılan: v_features bildirimi, Kapı 2 (abonelik_yok, FOUND) ve Kapı 3 (ozellik_yok, 'fees') blokları
CREATE OR REPLACE FUNCTION public.save_fee_adjustment(p jsonb)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_org uuid;
  v_child_id uuid;
  v_adj_id uuid;
  v_tur text;
  v_ad text;
  v_hesap text;
  v_deger numeric(12,2);
  v_academic_year text;
  v_is_active boolean;
  v_note text;
begin
  begin
    v_org := (p->>'organization_id')::uuid;
  exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;

  if v_org is null then
    raise exception 'gecersiz_girdi';
  end if;

  -- ── Kapı 1: yetkisiz ────────────────────────────────────────────────
  if not public.role_can(coalesce(public.current_role(v_org), ''), 'fees.manage') then
    raise exception 'yetkisiz';
  end if;

  -- ── Alan ayrıştırma (üç kapıdan SONRA) ──────────────────────────────
  begin
    v_child_id := (p->>'child_id')::uuid;
    v_adj_id := nullif(p->>'fee_adjustment_id', '')::uuid;
  exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;

  if v_child_id is null then
    raise exception 'gecersiz_girdi';
  end if;

  -- Çocuk org-içi VE silinmemiş olmalı (başka org'un çocuğu → gecersiz_girdi
  -- — bilgi sızdırmaz, bulunamadi ile karıştırılmaz).
  if not exists (
    select 1 from children where id = v_child_id and organization_id = v_org and deleted_at is null
  ) then
    raise exception 'gecersiz_girdi';
  end if;

  v_tur := p->>'tur';
  if v_tur is null or v_tur not in ('indirim', 'ek_kalem') then
    raise exception 'gecersiz_girdi';
  end if;

  v_ad := trim(coalesce(p->>'ad', ''));
  if v_ad = '' or length(v_ad) > 80 then
    raise exception 'gecersiz_girdi';
  end if;

  v_hesap := p->>'hesap';
  if v_hesap is null or v_hesap not in ('yuzde', 'tutar') then
    raise exception 'gecersiz_girdi';
  end if;

  -- K1: ek_kalem YALNIZ tutar bazlı (fee_adjustments_ek_kalem_check'in
  -- RPC seviyesindeki net hata mesajı — CHECK ihlali 23514 sızdırmaz).
  if v_tur = 'ek_kalem' and v_hesap <> 'tutar' then
    raise exception 'gecersiz_girdi';
  end if;

  begin
    v_deger := (p->>'deger')::numeric(12,2);
  exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;
  if v_deger is null or v_deger <= 0 or v_deger > 1000000 then
    raise exception 'gecersiz_girdi';
  end if;
  if v_hesap = 'yuzde' and v_deger > 100 then
    raise exception 'gecersiz_girdi';
  end if;

  v_academic_year := nullif(trim(coalesce(p->>'academic_year', '')), '');
  if v_academic_year is not null and v_academic_year !~ '^[0-9]{4}-[0-9]{4}$' then
    raise exception 'gecersiz_girdi';
  end if;

  begin
    v_is_active := coalesce((p->>'is_active')::boolean, true);
  exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;

  v_note := nullif(trim(coalesce(p->>'note', '')), '');
  if v_note is not null and length(v_note) > 200 then
    raise exception 'gecersiz_girdi';
  end if;

  if v_adj_id is not null and not exists (
    select 1 from fee_adjustments where id = v_adj_id and organization_id = v_org
  ) then
    raise exception 'bulunamadi';
  end if;

  if v_adj_id is null then
    insert into fee_adjustments (organization_id, child_id, tur, ad, hesap, deger, academic_year, is_active, note, created_by)
    values (v_org, v_child_id, v_tur, v_ad, v_hesap, v_deger, v_academic_year, v_is_active, v_note, auth.uid())
    returning id into v_adj_id;
  else
    update fee_adjustments set
      child_id = v_child_id,
      tur = v_tur,
      ad = v_ad,
      hesap = v_hesap,
      deger = v_deger,
      academic_year = v_academic_year,
      is_active = v_is_active,
      note = v_note
    where id = v_adj_id and organization_id = v_org;
  end if;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (v_org, auth.uid(), 'fee_adjustment.saved', 'fee_adjustment', v_adj_id,
          jsonb_build_object('child_id', v_child_id, 'tur', v_tur, 'hesap', v_hesap,
                              'deger', v_deger, 'academic_year', v_academic_year));

  return v_adj_id;
end;
$function$;

-- 5/13 update_invoice_items — gövde kaynağı: katalog (Y0 dökümü); kaldırılan: v_features bildirimi, Kapı 2 (abonelik_yok, FOUND) ve Kapı 3 (ozellik_yok, 'fees') blokları
CREATE OR REPLACE FUNCTION public.update_invoice_items(p jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_org uuid;
  v_invoice_id uuid;
  v_invoice invoices%rowtype;
  v_kalemler_raw jsonb;
  v_kalem jsonb;
  v_tur text;
  v_ad text;
  v_tutar numeric(12,2);
  v_aidat_var boolean := false;
  v_yeni_amount numeric(12,2) := 0;
  v_eski_amount numeric(12,2);
  v_sira int;
begin
  begin
    v_org := (p->>'organization_id')::uuid;
  exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;

  if v_org is null then
    raise exception 'gecersiz_girdi';
  end if;

  -- ── Kapı 1: yetkisiz ────────────────────────────────────────────────
  if not public.role_can(coalesce(public.current_role(v_org), ''), 'fees.manage') then
    raise exception 'yetkisiz';
  end if;

  -- ── Alan ayrıştırma (üç kapıdan SONRA) ──────────────────────────────
  begin
    v_invoice_id := (p->>'invoice_id')::uuid;
  exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;

  if v_invoice_id is null then
    raise exception 'gecersiz_girdi';
  end if;

  -- Kalem listesi biçimi — jsonb_typeof fail-closed (coalesce YOK,
  -- `not in (select` YASAK kuralının aynı ailesi: sessiz geçiş yerine
  -- AÇIKÇA reddedilir). 1-20 kalem, en az bir 'aidat'.
  v_kalemler_raw := p->'kalemler';
  if v_kalemler_raw is null or jsonb_typeof(v_kalemler_raw) <> 'array'
     or jsonb_array_length(v_kalemler_raw) < 1 or jsonb_array_length(v_kalemler_raw) > 20 then
    raise exception 'gecersiz_girdi';
  end if;

  for v_kalem in select * from jsonb_array_elements(v_kalemler_raw) loop
    if jsonb_typeof(v_kalem) <> 'object' then
      raise exception 'gecersiz_girdi';
    end if;

    v_tur := v_kalem->>'tur';
    if v_tur is null or v_tur not in ('aidat', 'indirim', 'ek_kalem') then
      raise exception 'gecersiz_girdi';
    end if;

    v_ad := v_kalem->>'ad';
    if v_ad is null or char_length(v_ad) < 1 or char_length(v_ad) > 80 then
      raise exception 'gecersiz_girdi';
    end if;

    if jsonb_typeof(v_kalem->'tutar') <> 'number' then
      raise exception 'gecersiz_girdi';
    end if;
    v_tutar := (v_kalem->>'tutar')::numeric(12,2);
    if v_tutar < 0 or v_tutar > 1000000 then
      raise exception 'gecersiz_girdi';
    end if;

    if v_tur = 'aidat' then
      v_aidat_var := true;
    end if;
  end loop;

  if not v_aidat_var then
    raise exception 'gecersiz_girdi';
  end if;

  -- FOR UPDATE — record_payment/cancel_invoice ile AYNI TOCTOU sınıfı:
  -- kilit olmadan iki eşzamanlı çağrı aynı fatura üzerinde çakışabilir.
  select * into v_invoice from invoices
  where id = v_invoice_id and organization_id = v_org and deleted_at is null
  for update;

  if not found then
    raise exception 'bulunamadi';
  end if;

  -- K4: yalnız pending + ödemesiz fatura düzenlenebilir (iptal_edilemez'in ikizi).
  if v_invoice.status <> 'pending'
     or exists (select 1 from payments where invoice_id = v_invoice_id) then
    raise exception 'duzenlenemez';
  end if;

  v_eski_amount := v_invoice.amount;

  select coalesce(sum(
           case when (e->>'tur') = 'indirim' then -(e->>'tutar')::numeric(12,2)
                else (e->>'tutar')::numeric(12,2) end), 0)
    into v_yeni_amount
  from jsonb_array_elements(v_kalemler_raw) e;

  -- Üst sınır → gecersiz_girdi (veri hatası); 0 ya da altı → tutar_negatif
  -- (generate_invoices'taki aynı istisna adıyla simetrik — K4).
  if v_yeni_amount > 1000000 then
    raise exception 'gecersiz_girdi';
  end if;
  if v_yeni_amount <= 0 then
    raise exception 'tutar_negatif';
  end if;

  delete from invoice_items where invoice_id = v_invoice_id and organization_id = v_org;

  v_sira := 0;
  for v_kalem in select * from jsonb_array_elements(v_kalemler_raw) loop
    v_sira := v_sira + 1;
    insert into invoice_items (organization_id, invoice_id, sira, tur, ad, tutar)
    values (v_org, v_invoice_id, v_sira, v_kalem->>'tur', v_kalem->>'ad',
            (v_kalem->>'tutar')::numeric(12,2));
  end loop;

  update invoices set amount = v_yeni_amount where id = v_invoice_id and organization_id = v_org;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (v_org, auth.uid(), 'invoice.items_updated', 'invoice', v_invoice_id,
          jsonb_build_object('invoice_id', v_invoice_id, 'eski_tutar', v_eski_amount,
                              'yeni_tutar', v_yeni_amount, 'kalem_adedi', jsonb_array_length(v_kalemler_raw)));

  return jsonb_build_object('amount', v_yeni_amount);
end;
$function$;

-- 6/13 create_staff_invitation — gövde kaynağı: katalog (Y0 dökümü); kaldırılan: v_max_staff / v_staff_count bildirimleri, plan personel sınırı bloğu (abonelik_yok FOUND dalı + personel_limiti)
CREATE OR REPLACE FUNCTION public.create_staff_invitation(p_org uuid, p_email text, p_role text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_email text := lower(trim(coalesce(p_email, '')));
  v_invitation_id uuid;
  v_token text;
begin
  if not public.role_can(coalesce(public.current_role(p_org), ''), 'member.invite') then
    raise exception 'yetkisiz';
  end if;

  if p_role not in ('admin','teacher','accounting') then
    raise exception 'gecersiz_girdi';
  end if;

  if v_email = '' or v_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then
    raise exception 'gecersiz_girdi';
  end if;

  if exists (
    select 1 from organization_members om
    join auth.users u on u.id = om.user_id
    where om.organization_id = p_org and om.status = 'active' and lower(u.email) = v_email
  ) then
    raise exception 'zaten_uye';
  end if;

  if exists (
    select 1 from invitations
    where organization_id = p_org and lower(email) = v_email
      and accepted_at is null and expires_at > now()
  ) then
    raise exception 'davet_zaten_var';
  end if;

  v_token := replace(gen_random_uuid()::text, '-', '');
  insert into invitations (organization_id, email, role, token, invited_by, expires_at)
  values (p_org, v_email, p_role, v_token, auth.uid(), now() + interval '7 days')
  returning id into v_invitation_id;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (p_org, auth.uid(), 'member.invited', 'invitation', v_invitation_id,
          jsonb_build_object('email', v_email, 'role', p_role));

  return jsonb_build_object('invitation_id', v_invitation_id, 'token', v_token, 'email', v_email, 'role', p_role);
end;
$function$;

-- 7/13 upsert_child_with_guardians — gövde kaynağı: katalog (Y0 dökümü); kaldırılan: v_max_children / v_child_count bildirimleri, hakemlik düzeltmesi yorumu, çocuk sınırı bloğu (abonelik_yok FOUND dalı + cocuk_limiti); advisory lock satırı ve yorumu KALIR (eşzamanlılık, kapı değil)
CREATE OR REPLACE FUNCTION public.upsert_child_with_guardians(p jsonb)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_org uuid := (p->>'organization_id')::uuid;
  v_child_id uuid := nullif(p->>'child_id', '')::uuid;
  v_child jsonb := coalesce(p->'child', '{}'::jsonb);
  v_guardians jsonb := coalesce(p->'guardians', '[]'::jsonb);
  v_is_create boolean;

  v_first text := trim(coalesce(v_child->>'first_name', ''));
  v_last text := trim(coalesce(v_child->>'last_name', ''));
  v_birth_date_text text := v_child->>'birth_date';
  v_birth_date date;
  v_gender text := nullif(trim(coalesce(v_child->>'gender', '')), '');
  v_class_id uuid := nullif(v_child->>'class_id', '')::uuid;
  -- G85 K4 — sınıfsız satırlar için kampüs seçimi (yalnız CREATE dalında
  -- kullanılır; import_children (K4) tarafından beslenir).
  v_location_id uuid := nullif(v_child->>'location_id', '')::uuid;
  v_status text := nullif(trim(coalesce(v_child->>'status', '')), '');
  v_photo_consent boolean := coalesce((v_child->>'photo_consent')::boolean, false);
  -- G45 Görev 7 (E6): çocuk formunda düzenlenebilir RAM-koşul kaynağı.
  v_special_education boolean := coalesce((v_child->>'special_education')::boolean, false);
  -- G45 Faz 3 Görev 3 düzeltme turu 2 (K-G45-13) — rıza kapısının GEÇİŞ
  -- hesabı için: UPDATE dalında `children.special_education`'ın YAZMADAN
  -- ÖNCEKİ değeri (aşağıda select into ile doldurulur, CREATE dalında hiç
  -- kullanılmaz — NULL kalır).
  v_current_special_education boolean;

  v_guardian_count int;
  v_primary_count int;
  v_legal_count int;

  v_g jsonb;
  v_g_id uuid;
  v_g_full_name text;
  v_g_phone text;
  v_g_phone_norm text;
  v_g_email text;
  v_g_relation text;
  v_g_is_primary boolean;
  v_g_can_pickup boolean;
  v_g_is_emergency boolean;
  v_g_is_legal boolean;
  v_g_receives_notifications boolean;
  v_g_emergency_priority int;
  v_g_notes text;
  v_g_address text;
  v_g_court_date date;
  v_g_court_no text;
  v_g_court_name text;
  v_child_guardian_id uuid;
  v_seen_guardian_ids uuid[] := '{}';

  -- G26 Bölüm 4 Görev 2 — çift-kaynak kapatma bloğunun yerel değişkenleri
  -- (bkz. gövde içindeki blok, ELLE SENKRON İKİLİ: public.set_consent).
  v_text_version text;
  v_ip inet;
  v_acik_id uuid;
  v_acik_surum text;
  v_yeni_consent_id uuid;
begin
  if not public.role_can(coalesce(public.current_role(v_org), ''), 'child.create') then
    raise exception 'yetkisiz';
  end if;

  v_is_create := v_child_id is null;

  -- (a) class_id verildiyse aynı org'a ait olmalı.
  if v_class_id is not null and not exists (
    select 1 from classes where id = v_class_id and organization_id = v_org
  ) then
    raise exception 'gecersiz_girdi';
  end if;

  -- G85 K4 — location_id verildiyse aynı org'a ait VE aktif olmalı (fail-
  -- closed; import_children'ın K4 kapısıyla AYNI şekli doğrulama — burada
  -- İKİNCİ katman, RPC doğrudan çağrılırsa da korunur).
  if v_location_id is not null and not exists (
    select 1 from locations where id = v_location_id and organization_id = v_org and is_active
  ) then
    raise exception 'gecersiz_girdi';
  end if;

  -- (b) UPDATE modunda hedef çocuk GERÇEKTEN bu org'a ait olmalı.
  if not v_is_create and not exists (
    select 1 from children where id = v_child_id and organization_id = v_org
  ) then
    raise exception 'gecersiz_girdi';
  end if;

  -- G20 Faz 3b (U-B) — lokasyon kapısı: YALNIZ UPDATE dalı (mevcut çocuğun
  -- lokasyonu); CREATE dalına dokunulmadı.
  if not v_is_create and not exists (
    select 1 from children where id = v_child_id and organization_id = v_org
      and location_id in (select public.current_location_ids(v_org))
  ) then
    raise exception 'yetkisiz';
  end if;

  if v_first = '' or v_last = '' or coalesce(v_birth_date_text, '') = '' then
    raise exception 'gecersiz_girdi';
  end if;
  v_birth_date := v_birth_date_text::date;

  v_status := coalesce(v_status, 'active');
  if v_status not in ('active','on_leave','graduated','left') then
    raise exception 'gecersiz_girdi';
  end if;

  -- G22 Faz 2 (d) — küme doğrulaması genişledi: mevcut "tam 1 birincil" +
  -- YENİ "en az 1 yasal temsilci". check_guardian_invariants_trg'in commit
  -- anında ZATEN zorunlu kılacağı kuralın RPC girdi kapısındaki ERKEN
  -- yansıması — yazmadan ÖNCE reddeder, deferred trigger'a bel bağlamaz
  -- (KIRMIZI ÖNCELİK, bkz. migration başlığı).
  select count(*),
         count(*) filter (where coalesce((g->>'is_primary')::boolean, false)),
         count(*) filter (where coalesce((g->>'is_legal_representative')::boolean, false))
  into v_guardian_count, v_primary_count, v_legal_count
  from jsonb_array_elements(v_guardians) as g;

  if v_guardian_count = 0 or v_primary_count <> 1 or v_legal_count = 0 then
    raise exception 'gecersiz_girdi';
  end if;

  -- G22 Faz 2 fix turu 1 (Opus Minor 3 — kontrolör: KIRMIZI ÖNCELİK'i
  -- yeniden açma riski): payload içinde AYNI guardian_id VEYA AYNI
  -- normalize telefonla iki öğe varsa, aşağıdaki yazma döngüsü ikinciyi
  -- BİRİNCİNİN ÜZERİNE yazar (`on conflict (child_id, guardian_id)`) —
  -- yukarıdaki öğe-sayısı kapısı bunu YAKALAYAMAZ (2 "farklı" öğe sanıp
  -- primary/legal saymışken, gerçekte yazılan satır sayısı daha AZ olabilir;
  -- döngüde SON işlenen öğe kazanır, ilk öğenin primary/legal biti
  -- kaybolabilir — tam da KIRMIZI ÖNCELİK'in commit-anı çökme türü). Yazmadan
  -- ÖNCE, iki ayrı mükerrer sınaması (guardian_id / normalize telefon).
  if exists (
    select 1 from (
      select nullif(g->>'guardian_id', '')::uuid as gid
      from jsonb_array_elements(v_guardians) as g
      where nullif(g->>'guardian_id', '') is not null
      group by nullif(g->>'guardian_id', '')::uuid
      having count(*) > 1
    ) dup
  ) then
    raise exception 'gecersiz_girdi';
  end if;

  if exists (
    select 1 from (
      select regexp_replace(trim(coalesce(g->>'phone', '')), '\D', '', 'g') as norm_phone
      from jsonb_array_elements(v_guardians) as g
      group by regexp_replace(trim(coalesce(g->>'phone', '')), '\D', '', 'g')
      having count(*) > 1
    ) dup
  ) then
    raise exception 'gecersiz_girdi';
  end if;

  -- G22 Faz 2 (a) — relation beyaz-listesine 'babaanne' eklendi.
  if exists (
    select 1 from jsonb_array_elements(v_guardians) as g
    where trim(coalesce(g->>'full_name', '')) = ''
       or trim(coalesce(g->>'phone', '')) = ''
       or coalesce(g->>'relation', '') not in ('anne','baba','anneanne','babaanne','dede','vasi','diger')
  ) then
    raise exception 'gecersiz_girdi';
  end if;

  -- G22 Faz 2 (b+c) — yeni alan doğrulaması, YAZMADAN ÖNCE (ÜÇ KAPI/save_
  -- driver girdi-doğrulama üslubu AYNEN — 20260813120000_g21_sofor_rpc.sql:
  -- 266-323: tarih HAM 22007/22008 sızdırmadan begin/exception ile yakalanır).
  for v_g in select * from jsonb_array_elements(v_guardians) loop
    if v_g->>'emergency_priority' is not null and trim(v_g->>'emergency_priority') <> '' then
      begin
        v_g_emergency_priority := trim(v_g->>'emergency_priority')::int;
      exception when invalid_text_representation or numeric_value_out_of_range then
        raise exception 'gecersiz_girdi';
      end;
      if v_g_emergency_priority <= 0 then
        raise exception 'gecersiz_girdi';
      end if;
    end if;

    if v_g->>'notes' is not null and length(v_g->>'notes') > 500 then
      raise exception 'gecersiz_girdi';
    end if;

    if v_g->>'address' is not null and length(v_g->>'address') > 300 then
      raise exception 'gecersiz_girdi';
    end if;

    -- (c) Vasi kapısı: relation='vasi' olan öğede mahkeme üçlüsü ZORUNLU.
    if coalesce(v_g->>'relation', '') = 'vasi' then
      v_g_court_no := nullif(trim(coalesce(v_g->>'court_decision_no', '')), '');
      v_g_court_name := nullif(trim(coalesce(v_g->>'court_name', '')), '');
      if nullif(trim(coalesce(v_g->>'court_decision_date', '')), '') is null
         or v_g_court_no is null or v_g_court_name is null then
        raise exception 'gecersiz_girdi';
      end if;
      if length(v_g_court_no) > 60 or length(v_g_court_name) > 120 then
        raise exception 'gecersiz_girdi';
      end if;
      begin
        v_g_court_date := (v_g->>'court_decision_date')::date;
      exception when invalid_datetime_format or datetime_field_overflow or invalid_text_representation then
        raise exception 'gecersiz_girdi';
      end;
    end if;
  end loop;

  if v_is_create then
    -- Aşama 13 Görev 10 — advisory lock (yarış penceresi sigortası, bkz.
    -- migration başlığındaki gerekçe). Limit kontrolünden VE abonelik
    -- sorgusundan ÖNCE alınır: her ikisi de aynı serileştirilmiş bölgenin
    -- parçası (abonelik satırı da teorik olarak eşzamanlı değişebilir).
    perform pg_advisory_xact_lock(hashtext(v_org::text || ':child-limit'));

    -- ══════════════════════════════════════════════════════════════════
    -- G45 Faz 3 Görev 3 düzeltme turu 2 (K-G45-13, Critical #1 düzeltmesi) —
    -- CREATE dalında bu anahtar true gönderilirse KOŞULSUZ reddedilir: rıza
    -- bir children.id'ye bağlıdır (consents.subject_id) ve bu satır HENÜZ
    -- VAR OLMADIĞINDAN (aşağıdaki INSERT'ten ÖNCEYİZ) rıza asla bulunamaz —
    -- bu yüzden burada bir `exists` sorgusuna GEREK YOK, kapı her zaman
    -- kapalı. Doğru akış: çocuğu KAYDET (bu anahtar hiç gönderilmeden veya
    -- false ile) → veli sağlık verisi onayını VERSİN → SONRA işaretle
    -- (UPDATE dalı, aşağıda). Migration başlığındaki "KAPININ TAM TANIMI"
    -- ile AYNI.
    -- ══════════════════════════════════════════════════════════════════
    if v_child ? 'special_education' and v_special_education then
      raise exception 'riza_yok';
    end if;

    insert into children (
      organization_id, class_id, first_name, last_name, birth_date, gender, status, photo_consent,
      special_education, location_id
    ) values (
      v_org, v_class_id, v_first, v_last, v_birth_date, v_gender, v_status, v_photo_consent,
      v_special_education, v_location_id
    )
    returning id into v_child_id;

    insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
    values (v_org, auth.uid(), 'child.created', 'child', v_child_id,
            jsonb_build_object('first_name', v_first, 'last_name', v_last));
  else
    -- ══════════════════════════════════════════════════════════════════
    -- C1 DÜZELTMESİ (final bütün-dal incelemesi, Ruling R14) — TEK DEĞİŞEN
    -- SATIR: istemci `special_education` anahtarını hiç göndermediğinde
    -- (bugünkü tüm çağrılar — apps/web/src/features/children/api.ts child
    -- nesnesi bu anahtarı hiç taşımıyor) `coalesce(v_special_education,
    -- false)` mevcut bayrağı SESSİZCE false'a çekiyordu. `v_child ?
    -- 'special_education'` (jsonb anahtar-varlık operatörü) anahtar
    -- GÖNDERİLMEDİYSE mevcut children.special_education'ı KORUR;
    -- GÖNDERİLDİYSE (Faz 2'de bir düzenleme arayüzü eklendiğinde)
    -- v_special_education'ı YAZAR. INSERT dalı DEĞİŞMEDİ (yukarıda) —
    -- yeni çocukta korunacak eski satır yok, coalesce(...,false) doğru.
    -- (Not — Faz 3 Görev 3 düzeltme turu 2: bu C1 iddiası hâlâ geçerli,
    -- coalesce(...,false) davranışı AYNEN duruyor; INSERT dalına yalnız
    -- BUNUN ÜZERİNE, AYRI bir riza_yok ön koşulu eklendi — yukarıdaki
    -- "Critical #1 düzeltmesi" bloğuna bakınız.)
    -- ══════════════════════════════════════════════════════════════════

    -- ══════════════════════════════════════════════════════════════════
    -- G45 Faz 3 Görev 3 düzeltme turu 2 (K-G45-13, KONTROLÖR KARARI —
    -- Critical #1 + Important #2 düzeltmesi) — RIZA KAPISI artık YAZMAYA
    -- değil GEÇİŞE bağlı: yukarıdaki C1 dalının "yaz" seçeneğinin (anahtar
    -- GÖNDERİLDİ) ÖNÜNE, yalnız GERÇEK bir false/yok→true GEÇİŞİNDE devreye
    -- giren bir ön koşul eklenir. Mevcut değer BURADA (UPDATE'ten ÖNCE)
    -- okunur — `not coalesce(v_current_special_education,false)` mevcut
    -- değerin false/NULL olduğunu doğrular; zaten true İSE (değişmeyen bir
    -- yazma) rıza ARANMAZ — aksi hâlde enroll_application'ın rızasız
    -- taşıdığı (20260903180000:613-621) bir çocuğun kaydı, istemcinin
    -- anahtarı HER ZAMAN göndermesi yüzünden HERHANGİ bir alan
    -- düzenlemesinde `riza_yok`a kilitlenirdi (Important #2(a) — düzeltildi).
    -- saglik_rpc.sql'in riza kapısıyla (20260805170000:192-204) AYNI fail-
    -- closed desen (`revoked_at is null` ile TEK kaynaktan okuma, `granted`
    -- kolonuna BAKILMAZ — gerekçe bu migration'ın başlık yorumunda). `false`
    -- yazmak VE anahtarı hiç göndermemek (C1 dalı, yukarıda) kapıdan MUAF
    -- kalır — geri alma her zaman serbesttir, "anahtar yoksa KORU" davranışı
    -- BOZULMAZ (bu `if` yalnız `v_child ? 'special_education' and
    -- v_special_education` iken gövdeye girer, C1'in koru/yaz seçimini
    -- DEĞİŞTİRMEZ).
    -- ══════════════════════════════════════════════════════════════════
    select special_education into v_current_special_education
    from children where id = v_child_id;

    if v_child ? 'special_education' and v_special_education
       and not coalesce(v_current_special_education, false)
       and not exists (
      select 1 from consents c
      where c.organization_id = v_org
        and c.subject_type = 'child'
        and c.subject_id = v_child_id
        and c.consent_type = 'health_data'
        and c.revoked_at is null
    ) then
      raise exception 'riza_yok';
    end if;

    update children set
      class_id = case
        when v_child ? 'class_id' then v_class_id
        else children.class_id
      end,
      first_name = v_first,
      last_name = v_last,
      birth_date = v_birth_date,
      gender = v_gender,
      status = v_status,
      photo_consent = v_photo_consent,
      special_education = case
        when v_child ? 'special_education' then v_special_education
        else children.special_education
      end
    where id = v_child_id;

    insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
    values (v_org, auth.uid(), 'child.updated', 'child', v_child_id,
            jsonb_build_object('first_name', v_first, 'last_name', v_last));
  end if;

  -- ══════════════════════════════════════════════════════════════════════
  -- G26 Bölüm 4 Görev 2 — ÇİFT KAYNAK KAPANDI. Bu noktaya kadar
  -- children.photo_consent yazıldı (senkron KOPYA — kanonik kaynak DEĞİL).
  -- Kanonik kaynak `consents`; buradan sonra o da yazılır.
  -- ⚠ ELLE SENKRON İKİLİ: ikizi public.set_consent'tedir (AYNI migration).
  --    Biri değişirse DİĞERİ DE değişmelidir; pgTAP 22_consents.sql iki
  --    yolun ürettiği satır şeklinin AYNI olduğunu doğrular.
  -- ⚠ set_consent RPC'si ÇAĞRILMAZ — gerekçe migration başlığındaki iki
  --    madde (lokasyon kapısı + no-op güvenli revoke gereksinimi).
  -- ══════════════════════════════════════════════════════════════════════
  begin
    v_ip := nullif(btrim(split_part(
              (current_setting('request.headers', true)::jsonb ->> 'x-forwarded-for'),
              ',', 1)), '')::inet;
  exception
    when others then
      v_ip := null;
  end;

  select lt.surum into v_text_version
  from legal_texts lt
  where lt.organization_id = v_org
    and lt.consent_type = 'photo'
  order by lt.yayinlandi_at desc, lt.id desc
  limit 1;

  v_text_version := coalesce(v_text_version, 'v0-taslak');

  select c.id, c.text_version into v_acik_id, v_acik_surum
  from consents c
  where c.organization_id = v_org and c.subject_type = 'child'
    and c.subject_id = v_child_id and c.consent_type = 'photo'
    and c.granted = true and c.revoked_at is null;

  if v_photo_consent then
    -- Sürüm değiştiyse: ÖNCE kapat, SONRA aç (consents_tek_acik_uq IMMEDIATE).
    if v_acik_id is not null and v_acik_surum is distinct from v_text_version then
      update consents set revoked_at = now() where id = v_acik_id;
      insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
      values (v_org, auth.uid(), 'consent.revoked', 'consent', v_acik_id,
              jsonb_build_object('consent_type','photo','text_version',v_acik_surum,
                                 'sebep','surum_degisikligi'));
      v_acik_id := null;
    end if;

    if v_acik_id is null then
      insert into consents (organization_id, subject_type, subject_id, consent_type,
                            text_version, granted, granted_by, channel, granted_at, ip)
      values (v_org,'child',v_child_id,'photo',v_text_version,true,auth.uid(),'panel',now(),v_ip)
      returning id into v_yeni_consent_id;

      insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
      values (v_org, auth.uid(), 'consent.granted', 'consent', v_yeni_consent_id,
              jsonb_build_object('consent_type','photo','text_version',v_text_version,
                                 'kaynak','upsert_child'));
    end if;
    -- v_acik_id doluysa (aynı sürüm, zaten açık): İDEMPOTENT — satır/audit YAZILMAZ.
  else
    -- ⚠ NO-OP GÜVENLİ REVOKE: açık satır yoksa HATA YOK (set_consent'in
    --    'gecersiz_durum' sözleşmesinden BİLİNÇLİ FARK — çocuk oluşturma
    --    photo_consent=false ile normal ve sık bir durumdur).
    if v_acik_id is not null then
      update consents set revoked_at = now() where id = v_acik_id;
      insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
      values (v_org, auth.uid(), 'consent.revoked', 'consent', v_acik_id,
              jsonb_build_object('consent_type','photo','text_version',v_acik_surum,
                                 'kaynak','upsert_child'));
    end if;
  end if;

  -- G22 Faz 2 (e) — İKİ GEÇİŞ yazma sırası: UPDATE modunda bağ upsert
  -- döngüsünden ÖNCE TÜM mevcut bağlar is_primary=false'a çekilir —
  -- child_guardians_tek_birincil_idx IMMEDIATE (deferred DEĞİL) olduğundan,
  -- "eski birincili kapat, yeni birincili aç" ara adımlarında iki true satır
  -- ASLA aynı anda var olmaz (aşağıdaki döngü payload'daki TEK birincili
  -- kurar — yukarıdaki v_primary_count=1 doğrulaması bunu garantiler).
  -- G22 Faz 2 fix turu 1 (Opus Minor 6): `and is_primary` eklendi — zaten
  -- false olan satırları gereksiz yere UPDATE etmemek için (aksi halde her
  -- çağrıda TÜM bağlar için gereksiz yeni satır sürümü + trigger olayı
  -- üretilirdi; davranış AYNI, yalnız verimlilik).
  if not v_is_create then
    update child_guardians set is_primary = false where child_id = v_child_id and is_primary;
  end if;

  -- ── Veliler: çözüm + bağ upsert ─────────────────────────────────────
  for v_g in select * from jsonb_array_elements(v_guardians) loop
    v_g_id := nullif(v_g->>'guardian_id', '')::uuid;
    v_g_full_name := trim(coalesce(v_g->>'full_name', ''));
    v_g_phone := trim(coalesce(v_g->>'phone', ''));
    v_g_email := nullif(trim(coalesce(v_g->>'email', '')), '');
    v_g_relation := v_g->>'relation';
    v_g_is_primary := coalesce((v_g->>'is_primary')::boolean, false);
    v_g_can_pickup := coalesce((v_g->>'can_pickup')::boolean, true);
    v_g_is_emergency := coalesce((v_g->>'is_emergency_contact')::boolean, false);
    v_g_is_legal := coalesce((v_g->>'is_legal_representative')::boolean, false);
    v_g_receives_notifications := coalesce((v_g->>'receives_notifications')::boolean, true);
    v_g_emergency_priority := nullif(trim(coalesce(v_g->>'emergency_priority', '')), '')::int;
    v_g_notes := nullif(trim(coalesce(v_g->>'notes', '')), '');
    v_g_address := nullif(trim(coalesce(v_g->>'address', '')), '');
    v_g_phone_norm := regexp_replace(v_g_phone, '\D', '', 'g');

    if v_g_id is not null then
      if not exists (
        select 1 from guardians where id = v_g_id and organization_id = v_org and deleted_at is null
      ) then
        raise exception 'gecersiz_girdi';
      end if;
      -- G22 Faz 2 fix turu 1 (Opus Kritik/Important 1 — kontrolör ruling'i):
      -- guardians PAYLAŞILAN kişi kaydıdır (kardeşler arası aynı veli aynı
      -- satırı kullanır) — öğe 'address' ANAHTARINI TAŞIYORSA güncellenir
      -- (anahtar YOKSA mevcut değer KORUNUR, kısmi patch semantiği — tam-
      -- değiştirme DEĞİL; bir kardeşin formunda adres alanı hiç gönderilmezse
      -- diğer kardeşin girdiği adresi SESSİZCE SİLMEZ).
      if v_g ? 'address' then
        update guardians set address = v_g_address where id = v_g_id;
      end if;
    else
      -- Kardeş tekilleştirme: normalize telefonla ara, varsa YENİDEN KULLAN.
      select id into v_g_id from guardians
      where organization_id = v_org and deleted_at is null
        and regexp_replace(phone, '\D', '', 'g') = v_g_phone_norm
      limit 1;

      if v_g_id is null then
        insert into guardians (organization_id, full_name, phone, email, address)
        values (v_org, v_g_full_name, v_g_phone, v_g_email, v_g_address)
        returning id into v_g_id;
      elsif v_g ? 'address' then
        -- Telefonla YENİDEN KULLANILAN guardian için de AYNI kısmi-patch
        -- kuralı (yukarıdaki dal İLE AYNI gerekçe).
        update guardians set address = v_g_address where id = v_g_id;
      end if;
    end if;

    v_seen_guardian_ids := v_seen_guardian_ids || v_g_id;

    insert into child_guardians (
      organization_id, child_id, guardian_id, relation, is_primary, can_pickup, is_emergency_contact,
      is_legal_representative, receives_notifications, emergency_priority, notes
    ) values (
      v_org, v_child_id, v_g_id, v_g_relation, v_g_is_primary, v_g_can_pickup, v_g_is_emergency,
      v_g_is_legal, v_g_receives_notifications, v_g_emergency_priority, v_g_notes
    )
    on conflict (child_id, guardian_id) do update set
      relation = excluded.relation,
      is_primary = excluded.is_primary,
      can_pickup = excluded.can_pickup,
      is_emergency_contact = excluded.is_emergency_contact,
      is_legal_representative = excluded.is_legal_representative,
      receives_notifications = excluded.receives_notifications,
      emergency_priority = excluded.emergency_priority,
      notes = excluded.notes
    returning id into v_child_guardian_id;

    -- G22 Faz 2 (h) — mahkeme üçlüsü: vasi öğede yazılır/güncellenir
    -- (document_path do-update listesine ALINMAZ — EF'in Faz 3'te finalize
    -- ettiği dosya yolu upsert'le EZİLMEZ); relation vasi DEĞİLSE ve bağın
    -- ESKİ bir court_orders satırı varsa SİLİNİR (tek kaynak tutarlılık —
    -- bir bağ vasi olmaktan çıkınca mahkeme kaydı YETİM KALMAZ).
    if v_g_relation = 'vasi' then
      v_g_court_date := (v_g->>'court_decision_date')::date;
      v_g_court_no := trim(v_g->>'court_decision_no');
      v_g_court_name := trim(v_g->>'court_name');

      insert into guardian_court_orders (
        organization_id, child_guardian_id, court_decision_date, court_decision_no, court_name
      ) values (
        v_org, v_child_guardian_id, v_g_court_date, v_g_court_no, v_g_court_name
      )
      on conflict (child_guardian_id) do update set
        court_decision_date = excluded.court_decision_date,
        court_decision_no = excluded.court_decision_no,
        court_name = excluded.court_name;
    else
      -- G22 Faz 2 fix turu 1 (Opus Minor 7): organization_id yüklemi
      -- komşu ifadelerle (INSERT/upsert'in v_org kullanımı) TUTARLILIK
      -- için eklendi (child_guardian_id zaten PK-tekil olduğundan pratik
      -- davranışı DEĞİŞTİRMEZ, savunmacı netlik).
      delete from guardian_court_orders where child_guardian_id = v_child_guardian_id and organization_id = v_org;
    end if;
  end loop;

  -- UPDATE modunda: gönderilmeyen mevcut bağlar silinir (veli kaydı SİLİNMEZ).
  -- guardian_court_orders'ın bileşik FK'si `on delete cascade` olduğundan
  -- silinen bağın mahkeme kaydı da otomatik gider (Faz 1 şeması).
  if not v_is_create then
    delete from child_guardians
    where child_id = v_child_id
      and guardian_id <> all (v_seen_guardian_ids);
  end if;

  return v_child_id;
end;
$function$;

-- 8/13 import_children — gövde kaynağı: katalog (Y0 dökümü); kaldırılan: kota sorgusu (abonelik_yok FOUND dalı), v_kalan hesabı, cocuk_limiti satırı; DEĞİŞEN satırlar: v_aktif bildirimi (v_limit / v_kalan çıktı), dry-run kota nesnesi (limit ve kalan null), v_aidat_ozellik_kapali := false
CREATE OR REPLACE FUNCTION public.import_children(p jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_org uuid := nullif(p->>'organization_id', '')::uuid;
  v_dry boolean := coalesce((p->>'dry_run')::boolean, true);
  v_rows jsonb := p->'rows';
  -- G85 K1 — mevcut kaydı güncelleme anahtarı (varsayılan false: davranış
  -- 20260917100000 ile AYNEN aynı).
  v_guncelle boolean := coalesce((p->>'guncelle')::boolean, false);
  -- G85 K4 — sınıfsız satırlar için kampüs seçimi (yalnız çok kampüslü
  -- okulda uygulanır — aşağıda doğrulamadan sonra normalize edilir).
  v_loc uuid := nullif(p->>'location_id', '')::uuid;
  v_n int;
  v_row jsonb;
  v_idx int;
  v_first text; v_last text; v_birth_text text; v_birth date; v_gender text; v_class_ref text;
  v_ref_name text; v_ref_year text; v_ref_match text[];
  v_class_id uuid; v_class_count int;
  v_guardians jsonb; v_g jsonb;
  v_g_count int; v_primary_count int; v_legal_count int;
  v_phone_norm text; v_gname text;
  v_durum text; v_kod text; v_uyari text; v_mevcut_ad text;
  -- G85 K1 — güncelle dalında hedef children.id (satır başına; NULL öğe de
  -- eklenir ki dizi uzunluğu = satır sayısı kalsın) + veli eşleştirme.
  v_mevcut_id uuid; v_g_id uuid;
  v_cok_kampuslu boolean;
  v_sonuc jsonb[] := '{}';
  v_durumlar text[] := '{}';
  v_class_ids uuid[] := '{}';
  v_mevcut_ids uuid[] := '{}';
  v_keys text[] := '{}';
  v_yeni int := 0; v_atlanan int := 0; v_hatali int := 0; v_eklenen int := 0;
  v_guncellenecek int := 0; v_guncellenen int := 0;
  v_aktif int;
  -- G88 K1/K2 — servis/aidat çözümü (yalnız 'yeni' satırlarda dolar).
  v_row_loc uuid;
  v_servis_ref text; v_aidat_ref text;
  v_servis_id uuid; v_servis_count int;
  v_aidat_plan_id uuid; v_aidat_count int;
  v_servis_ids uuid[] := '{}';
  v_aidat_plan_ids uuid[] := '{}';
  -- G88 K3 — cari yıl + aidat_vade + özellik durumu + fatura sayaçları.
  v_cari_yil text;
  v_aidat_vade_text text := nullif(trim(coalesce(p->>'aidat_vade', '')), '');
  v_aidat_vade date;
  v_aidat_fatura int := 0;
  v_aidat_ozellik_kapali boolean;
  v_new_child_id uuid;
  v_write_new_child_ids uuid[] := '{}';
  v_write_new_plan_ids uuid[] := '{}';
  v_write_touched_child_ids uuid[] := '{}';
  v_fatura_uretilen int := 0;
  v_servis_atanan int := 0;
  v_plan_group uuid;
  v_group_child_ids uuid[];
  v_gen_result jsonb;
  -- G88 K4 — veli davet listesi (yazma dönüşü).
  v_veliler jsonb;
begin
  if v_org is null then raise exception 'gecersiz_girdi'; end if;
  if not public.role_can(coalesce(public.current_role(v_org), ''), 'child.create') then
    raise exception 'yetkisiz';
  end if;
  if v_rows is null or jsonb_typeof(v_rows) <> 'array' then raise exception 'gecersiz_girdi'; end if;
  v_n := jsonb_array_length(v_rows);
  if v_n < 1 or v_n > 500 then raise exception 'gecersiz_girdi'; end if;

  -- G88 K3 — aidat_vade BİÇİMİ (zorunluluk kontrolü satır çözümlerinden
  -- SONRA, aşağıda): tarih 22007/22008 sızdırmaz (G21 üslubu AYNEN).
  if v_aidat_vade_text is not null then
    begin
      v_aidat_vade := v_aidat_vade_text::date;
    exception when invalid_datetime_format or datetime_field_overflow or invalid_text_representation then
      raise exception 'gecersiz_girdi';
    end;
  end if;

  -- G88 K3 — cari yıl (aidat eşleşmesi TEK kaynak: cari_egitim_yili) +
  -- özellik durumu (generate_invoices Kapı 3'ün İFADESİ AYNEN).
  v_cari_yil := public.cari_egitim_yili(v_org);
  v_aidat_ozellik_kapali := false;

  select count(*) > 1 into v_cok_kampuslu
  from locations where organization_id = v_org and is_active;

  -- G85 K4 — sınıfsız satırlar için kampüs seçimi: v_loc doğrulaması
  -- v_cok_kampuslu hesaplandıktan hemen SONRA, satır döngüsünden ÖNCE
  -- (döngü v_loc'u okur). Fail-closed: hem org'a ait+aktif hem ERİŞİLEBİLİR
  -- (current_location_ids) olmalı — aksi hâlde erişilemeyen kampüs
  -- sınıfsız satırlara SIZDIRILMAZ (import_children'ın (b) sınıf
  -- çözümündeki AYNI current_location_ids kısıtıyla tutarlı). Doğrulamadan
  -- SONRA tek kampüslü okulda YOK SAYILIR (K4 kararı — sessiz normalize).
  if v_loc is not null and (
    not exists (select 1 from locations where id = v_loc and organization_id = v_org and is_active)
    or not exists (select 1 from public.current_location_ids(v_org) as l(id) where l.id = v_loc)
  ) then
    raise exception 'gecersiz_girdi';
  end if;
  if not v_cok_kampuslu then
    v_loc := null;
  end if;

  -- ── Satır çözümleri (yazma YOK) ─────────────────────────────────────
  for v_row, v_idx in select value, ordinality from jsonb_array_elements(v_rows) with ordinality loop
    v_durum := 'yeni'; v_kod := null; v_uyari := null; v_mevcut_ad := null; v_class_id := null; v_birth := null; v_mevcut_id := null;
    v_servis_id := null; v_aidat_plan_id := null; v_row_loc := null;
    if coalesce(jsonb_typeof(v_row->'child'), '') <> 'object' or coalesce(jsonb_typeof(v_row->'guardians'), '') <> 'array' then
      raise exception 'gecersiz_girdi';   -- coalesce: anahtar yoksa jsonb_typeof NULL döner, NULL <> … NULL'a çöker (fail-closed)
    end if;
    v_first := trim(coalesce(v_row->'child'->>'first_name', ''));
    v_last := trim(coalesce(v_row->'child'->>'last_name', ''));
    v_birth_text := nullif(trim(coalesce(v_row->'child'->>'birth_date', '')), '');
    v_gender := nullif(trim(coalesce(v_row->'child'->>'gender', '')), '');
    v_class_ref := nullif(regexp_replace(trim(coalesce(v_row->'child'->>'class_ref', '')), '\s+', ' ', 'g'), '');
    v_guardians := v_row->'guardians';

    -- (a) alan biçimleri — iç RPC kapılarının erken aynası; tarih 22007/22008 sızdırmaz (G21 üslubu)
    if v_birth_text is not null then
      begin
        v_birth := v_birth_text::date;
      exception when invalid_datetime_format or datetime_field_overflow or invalid_text_representation then
        v_birth := null;
      end;
    end if;
    select count(*),
           count(*) filter (where coalesce((g->>'is_primary')::boolean, false)),
           count(*) filter (where coalesce((g->>'is_legal_representative')::boolean, false))
      into v_g_count, v_primary_count, v_legal_count
      from jsonb_array_elements(v_guardians) as g;
    if length(v_first) < 2 or length(v_last) < 2 or v_birth is null or v_birth > current_date
       or (v_gender is not null and v_gender not in ('female', 'male', 'unspecified'))
       or v_g_count < 1 or v_g_count > 2 or v_primary_count <> 1 or v_legal_count < 1
       or exists (
         select 1 from jsonb_array_elements(v_guardians) as g
         where length(trim(coalesce(g->>'full_name', ''))) < 3
            or length(regexp_replace(coalesce(g->>'phone', ''), '\D', '', 'g')) < 10
            or coalesce(g->>'relation', '') not in ('anne', 'baba', 'anneanne', 'babaanne', 'dede', 'diger'))
       or (v_g_count = 2 and regexp_replace(coalesce(v_guardians->0->>'phone', ''), '\D', '', 'g')
                           = regexp_replace(coalesce(v_guardians->1->>'phone', ''), '\D', '', 'g'))
    then
      v_durum := 'hata'; v_kod := 'gecersiz_girdi';
    end if;

    -- (b) sınıf çözümü: 'Ad' ya da 'Ad [yıl]'; erişilebilir kampüs (current_location_ids) — aksi "yok"
    if v_durum <> 'hata' and v_class_ref is not null then
      v_ref_match := regexp_match(v_class_ref, '^(.+) \[([^\]]+)\]$');
      if v_ref_match is null then
        v_ref_name := lower(v_class_ref); v_ref_year := null;
      else
        v_ref_name := lower(v_ref_match[1]); v_ref_year := v_ref_match[2];
      end if;
      select count(*), (array_agg(c.id))[1] into v_class_count, v_class_id
      from classes c
      where c.organization_id = v_org and c.deleted_at is null
        and lower(regexp_replace(trim(c.name), '\s+', ' ', 'g')) = v_ref_name
        and (v_ref_year is null or c.academic_year = v_ref_year)
        and c.location_id in (select public.current_location_ids(v_org));
      if v_class_count = 0 then
        v_durum := 'hata'; v_kod := 'sinif_bulunamadi'; v_class_id := null;
      elsif v_class_count > 1 then
        v_durum := 'hata'; v_kod := 'sinif_belirsiz'; v_class_id := null;
      end if;
    end if;

    -- (c) çok kampüslü okulda sınıfsız satır: kampüs sınıftan TÜRER ya da
    -- G85 K4 — v_loc ile VERİLİR (children.location_id NOT NULL). v_loc
    -- yalnız çok kampüslü okulda dolu kalır (yukarıdaki normalize).
    if v_durum <> 'hata' and v_class_id is null and v_cok_kampuslu and v_loc is null then
      v_durum := 'hata'; v_kod := 'kampus_gerekli';
    end if;

    -- G88 K2 — satırın çözülen kampüsü: servis eşleşmesinin NULL-güvenli
    -- karşılaştırması için önceden hesaplanır. Sınıf çözüldüyse sınıfın
    -- kampüsü; çözülmediyse (kampus_gerekli hata VERMEDİYSE) çok kampüslü
    -- okulda v_loc, tek kampüslü okulda org'un tek aktif lokasyonu — aşağıdaki
    -- INSERT'in 'location_id' türetimiyle (set_location_id_default trigger'ı
    -- devralır) AYNI mantık, yalnız burada servis sorgusu İÇİN önceden okunur.
    if v_durum <> 'hata' then
      if v_class_id is not null then
        select location_id into v_row_loc from classes where id = v_class_id;
      elsif v_cok_kampuslu then
        v_row_loc := v_loc;
      else
        select id into v_row_loc from locations
        where organization_id = v_org and is_active
        limit 1;
      end if;
    end if;

    -- (d) zaten kayıtlı (K2) / G85 K1 mevcut kaydı güncelleme: ad + soyad +
    -- doğum tarihi, harf duyarsız, silinmemiş — İLK eşleşen satır
    -- (created_at, id sırasıyla tekil; min(uuid) Postgres'te TANIMLI DEĞİL).
    if v_durum <> 'hata' then
      select c.id into v_mevcut_id from children c
      where c.organization_id = v_org and c.deleted_at is null
        and lower(trim(c.first_name)) = lower(v_first)
        and lower(trim(c.last_name)) = lower(v_last)
        and c.birth_date = v_birth
      order by c.created_at, c.id
      limit 1;

      if v_mevcut_id is not null then
        -- G85 K1 — erişilemeyen kampüsteki çocuk ASLA güncellenmez: aksi
        -- hâlde upsert_child_with_guardians'ın kendi lokasyon kapısı
        -- 'yetkisiz' fırlatıp hepsi-ya-hiç yazmanın TAMAMINI düşürür — bu
        -- yüzden erişilemeyen kampüsteki mevcut kayıt sessizce
        -- 'zaten_kayitli'ya düşer (K1 istenmese de etkisi YOK; K1 istense
        -- bile erişim kontrolü satırı ATLAR, hata FIRLATMAZ).
        if v_guncelle and exists (
          select 1 from children c2
          where c2.id = v_mevcut_id
            and c2.location_id in (select public.current_location_ids(v_org))
        ) then
          v_durum := 'guncellenecek';
        else
          v_durum := 'zaten_kayitli';
        end if;
      end if;
    end if;

    -- G88 K1/K2/K3 — servis/aidat ataması: YALNIZ 'yeni' (yeni çocuk)
    -- satırlarda çözülür; 'guncellenecek'/'zaten_kayitli' satırlarda İKİ
    -- ALAN DA YOK SAYILIR (K1/K2 — mevcut çocuğun servis/aidatı DEĞİŞMEZ).
    if v_durum = 'yeni' then
      if v_row->'child' ? 'servis_ref'
         and coalesce(jsonb_typeof(v_row->'child'->'servis_ref'), '') not in ('string', 'null') then
        v_durum := 'hata'; v_kod := 'gecersiz_girdi';
      elsif v_row->'child' ? 'aidat_plani_ref'
         and coalesce(jsonb_typeof(v_row->'child'->'aidat_plani_ref'), '') not in ('string', 'null') then
        v_durum := 'hata'; v_kod := 'gecersiz_girdi';
      else
        v_servis_ref := nullif(trim(coalesce(v_row->'child'->>'servis_ref', '')), '');
        v_aidat_ref := nullif(trim(coalesce(v_row->'child'->>'aidat_plani_ref', '')), '');

        if v_servis_ref is not null then
          select count(*), (array_agg(sr.id))[1] into v_servis_count, v_servis_id
          from service_routes sr
          where sr.organization_id = v_org and sr.active
            and lower(translate(sr.name, 'İIı', 'iii')) = lower(translate(v_servis_ref, 'İIı', 'iii'))
            and v_row_loc is not null and sr.location_id = v_row_loc;
          if v_servis_count <> 1 then
            v_durum := 'hata'; v_kod := 'gecersiz_servis'; v_servis_id := null;
          end if;
        end if;

        if v_durum = 'yeni' and v_aidat_ref is not null then
          select count(*), (array_agg(fp.id))[1] into v_aidat_count, v_aidat_plan_id
          from fee_plans fp
          where fp.organization_id = v_org and fp.is_active
            and fp.academic_year = v_cari_yil
            and lower(translate(fp.name, 'İIı', 'iii')) = lower(translate(v_aidat_ref, 'İIı', 'iii'));
          if v_aidat_count <> 1 then
            v_durum := 'hata'; v_kod := 'gecersiz_aidat_plani'; v_aidat_plan_id := null;
          end if;
        end if;
      end if;
    end if;

    -- (f) veli uyarısı: aynı normalize telefon, farklı ad → mevcut kayıt kullanılacak (kardeş tekilleştirme)
    if v_durum <> 'hata' then
      for v_g in select * from jsonb_array_elements(v_guardians) loop
        v_phone_norm := regexp_replace(coalesce(v_g->>'phone', ''), '\D', '', 'g');
        v_gname := null;
        select full_name into v_gname from guardians
        where organization_id = v_org and deleted_at is null
          and regexp_replace(phone, '\D', '', 'g') = v_phone_norm
        limit 1;
        if v_gname is not null and lower(trim(v_gname)) <> lower(trim(coalesce(v_g->>'full_name', ''))) then
          v_uyari := 'veli_adi_farkli';
          v_mevcut_ad := case when v_mevcut_ad is null then v_gname else v_mevcut_ad || ' / ' || v_gname end;
        end if;
      end loop;
    end if;

    if v_durum = 'yeni' then v_yeni := v_yeni + 1;
    elsif v_durum = 'zaten_kayitli' then v_atlanan := v_atlanan + 1;
    elsif v_durum = 'guncellenecek' then v_guncellenecek := v_guncellenecek + 1;
    else v_hatali := v_hatali + 1;
    end if;
    v_durumlar := v_durumlar || v_durum;
    v_class_ids := v_class_ids || v_class_id;   -- NULL öğe de eklenir; dizi uzunluğu = satır sayısı
    v_mevcut_ids := v_mevcut_ids || v_mevcut_id;   -- G85 K1 — NULL öğe de eklenir; dizi uzunluğu = satır sayısı
    v_servis_ids := v_servis_ids || v_servis_id;   -- G88 K1 — NULL öğe de eklenir; dizi uzunluğu = satır sayısı
    v_aidat_plan_ids := v_aidat_plan_ids || v_aidat_plan_id;   -- G88 K3 — NULL öğe de eklenir; dizi uzunluğu = satır sayısı
    v_keys := v_keys || (case when v_durum = 'hata' then null
      else lower(v_first) || '|' || lower(v_last) || '|' || v_birth::text end);
    v_sonuc := v_sonuc || jsonb_strip_nulls(jsonb_build_object(
      'index', case when (v_row->>'index') ~ '^[0-9]+$' then (v_row->>'index')::int else v_idx end,
      'durum', v_durum, 'kod', v_kod, 'class_id', v_class_id,
      'uyari', v_uyari, 'mevcut_veli_adi', v_mevcut_ad));
  end loop;

  -- (e) payload içi mükerrer — parse edilmiş tarihle, tüm satırlar çözüldükten sonra (Dalga A düşük bulgu c)
  for v_idx in 1..v_n loop
    if v_keys[v_idx] is not null and (select count(*) from unnest(v_keys) as k where k = v_keys[v_idx]) > 1 then
      if v_durumlar[v_idx] = 'yeni' then v_yeni := v_yeni - 1;
      elsif v_durumlar[v_idx] = 'guncellenecek' then v_guncellenecek := v_guncellenecek - 1;
      else v_atlanan := v_atlanan - 1;
      end if;
      v_hatali := v_hatali + 1;
      v_durumlar[v_idx] := 'hata';
      v_sonuc[v_idx] := v_sonuc[v_idx] || jsonb_build_object('durum', 'hata', 'kod', 'gecersiz_girdi');
    end if;
  end loop;

  -- G88 K3 — aidat_fatura: (e)'den SONRA, FİNAL v_durumlar'a göre sayılır
  -- (mükerrer nedeniyle 'hata'ya dönen bir satır aidat_fatura'ya SAYILMAZ).
  -- 'guncellenecek'/'zaten_kayitli' zaten yukarıda v_aidat_plan_ids[idx]
  -- NULL bırakıldığından ek bir filtre GEREKMEZ.
  for v_idx in 1..v_n loop
    if v_durumlar[v_idx] = 'yeni' and v_aidat_plan_ids[v_idx] is not null then
      v_aidat_fatura := v_aidat_fatura + 1;
    end if;
  end loop;
  if v_aidat_fatura > 0 and v_aidat_vade is null then
    raise exception 'gecersiz_girdi';
  end if;

  -- ── Kota (FOUND ile fail-closed; iç RPC'nin kalıbı) ────────────────
  select count(*) into v_aktif from children
  where organization_id = v_org and deleted_at is null and status = 'active';

  if v_dry then
    return jsonb_build_object(
      'dry_run', true, 'yeni', v_yeni, 'guncellenecek', v_guncellenecek, 'atlanan', v_atlanan, 'hatali', v_hatali,
      'kota', jsonb_build_object('limit', null, 'aktif', v_aktif, 'kalan', null),
      'cok_kampuslu', v_cok_kampuslu, 'satirlar', to_jsonb(v_sonuc),
      'aidat_fatura', v_aidat_fatura, 'aidat_ozellik_kapali', v_aidat_ozellik_kapali);
  end if;

  -- ── Yazma (hepsi ya hiç) ───────────────────────────────────────────
  if v_hatali > 0 or (v_yeni = 0 and v_guncellenecek = 0) then raise exception 'gecersiz_girdi'; end if;

  for v_row, v_idx in select value, ordinality from jsonb_array_elements(v_rows) with ordinality loop
    if v_durumlar[v_idx] = 'yeni' then
      v_new_child_id := public.upsert_child_with_guardians(jsonb_build_object(
        'organization_id', v_org,
        'child', jsonb_build_object(
          'first_name', trim(v_row->'child'->>'first_name'),
          'last_name', trim(v_row->'child'->>'last_name'),
          'birth_date', trim(v_row->'child'->>'birth_date'),
          'gender', nullif(trim(coalesce(v_row->'child'->>'gender', '')), ''),
          'class_id', v_class_ids[v_idx],
          -- G85 K4 — sınıfı çözülmemiş satırda (v_class_ids[v_idx] NULL)
          -- kampüs v_loc'tan; sınıfı çözülmüşse GÖNDERİLMEZ (kampüs
          -- sınıftan türer — upsert_child_with_guardians'ın CREATE dalı
          -- kuralı, burada EZİLMEZ).
          'location_id', case when v_class_ids[v_idx] is null then v_loc else null end,
          'status', 'active',
          'photo_consent', false),
        'guardians', (
          select jsonb_agg(jsonb_build_object(
            'full_name', trim(g->>'full_name'),
            'phone', trim(g->>'phone'),
            'email', nullif(trim(coalesce(g->>'email', '')), ''),
            'relation', g->>'relation',
            'is_primary', coalesce((g->>'is_primary')::boolean, false),
            'is_legal_representative', coalesce((g->>'is_legal_representative')::boolean, false),
            'can_pickup', true,
            'is_emergency_contact', false,
            'receives_notifications', true))
          from jsonb_array_elements(v_row->'guardians') as g)));

      -- G88 K2 — servis ataması: YALNIZ yeni çocuk, satırın çözdüğü rota varsa.
      if v_servis_ids[v_idx] is not null then
        update children set service_route_id = v_servis_ids[v_idx] where id = v_new_child_id;
        v_servis_atanan := v_servis_atanan + 1;
      end if;

      v_write_new_child_ids := v_write_new_child_ids || v_new_child_id;
      v_write_new_plan_ids := v_write_new_plan_ids || v_aidat_plan_ids[v_idx];   -- NULL olabilir (K3 grupları aşağıda filtreler)
      v_write_touched_child_ids := v_write_touched_child_ids || v_new_child_id;

      v_eklenen := v_eklenen + 1;
    elsif v_durumlar[v_idx] = 'guncellenecek' then
      -- G85 K1 — mevcut çocuğu upsert_child_with_guardians İLE DEĞİL
      -- doğrudan güncelleriz: o RPC'nin UPDATE dalı status/photo_consent'i
      -- KOŞULSUZ ezer ve gönderilmeyen veli bağlarını SİLER
      -- (20260909110000:357-372, :564-568) — içe aktarmanın "güncelle"
      -- niyeti YALNIZ sınıf + cinsiyet + eksik veli bağı; first_name/
      -- last_name/birth_date/status/photo_consent/special_education'a
      -- DOKUNULMAZ. G88 — servis_route_id/aidat de AYNI ilkeyle DOKUNULMAZ.
      update children set
        class_id = coalesce(v_class_ids[v_idx], class_id),
        gender = coalesce(nullif(nullif(trim(coalesce(v_row->'child'->>'gender', '')), ''), 'unspecified'), gender)
      where id = v_mevcut_ids[v_idx] and organization_id = v_org;

      for v_g in select * from jsonb_array_elements(v_row->'guardians') loop
        v_phone_norm := regexp_replace(coalesce(v_g->>'phone', ''), '\D', '', 'g');
        v_g_id := null;
        select id into v_g_id from guardians
        where organization_id = v_org and deleted_at is null
          and regexp_replace(phone, '\D', '', 'g') = v_phone_norm
        limit 1;
        if v_g_id is null then
          insert into guardians (organization_id, full_name, phone, email)
          values (v_org, trim(v_g->>'full_name'), trim(v_g->>'phone'), nullif(trim(coalesce(v_g->>'email', '')), ''))
          returning id into v_g_id;
        end if;
        -- is_primary MUTLAKA false: child_guardians_tek_birincil_idx
        -- tek-birincil unique index'i — mevcut birincil KORUNUR; mevcut
        -- bağlar SİLİNMEZ (on conflict do nothing: eksik bağ EKLENİR, var
        -- olan bağ DEĞİŞTİRİLMEZ).
        insert into child_guardians (
          organization_id, child_id, guardian_id, relation, is_primary, can_pickup,
          is_emergency_contact, is_legal_representative, receives_notifications
        ) values (
          v_org, v_mevcut_ids[v_idx], v_g_id, v_g->>'relation', false, true,
          false, coalesce((v_g->>'is_legal_representative')::boolean, false), true
        )
        on conflict (child_id, guardian_id) do nothing;
      end loop;

      v_write_touched_child_ids := v_write_touched_child_ids || v_mevcut_ids[v_idx];
      v_guncellenen := v_guncellenen + 1;
    end if;
  end loop;

  -- G88 K3 — aidat: plan başına GRUPLA, generate_invoices İÇ ÇAĞRI (özellik
  -- KAPALIYSA tamamen atlanır — hata DEĞİL, dry_run'da ÖNCEDEN bildirilmiş
  -- bir durum). `due_date` biçimi yukarıda ZATEN doğrulandı (v_aidat_vade).
  if not v_aidat_ozellik_kapali then
    for v_plan_group in
      select distinct pid from unnest(v_write_new_plan_ids) as pid where pid is not null
    loop
      select array_agg(v_write_new_child_ids[i] order by i) into v_group_child_ids
      from generate_subscripts(v_write_new_plan_ids, 1) as i
      where v_write_new_plan_ids[i] = v_plan_group;

      v_gen_result := public.generate_invoices(jsonb_build_object(
        'organization_id', v_org,
        'fee_plan_id', v_plan_group,
        'due_date', v_aidat_vade_text,
        'child_ids', to_jsonb(v_group_child_ids)));

      v_fatura_uretilen := v_fatura_uretilen + coalesce((v_gen_result->>'created')::int, 0);
    end loop;
  end if;

  -- G88 K4 — veliler: bu yazmada EKLENEN ve MEVCUT çocuğa BAĞLANAN tüm
  -- veliler (portal durumu create_parent_invitation'ın kurallarıyla AYNI
  -- sırayla — 20260808130000_merkez_rpc_uyelik.sql:1150-1155).
  select coalesce(jsonb_agg(jsonb_build_object(
      'guardian_id', g.id, 'ad', g.full_name, 'email', g.email,
      'portal', case
        when g.user_id is not null then 'bagli'
        when exists (
          select 1 from invitations i
          where i.organization_id = v_org and i.guardian_id = g.id
            and i.accepted_at is null and i.expires_at > now()
        ) then 'davet_var'
        when coalesce(g.email, '') = ''
          or g.email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then 'eposta_yok'
        else 'davet_edilebilir'
      end
    ) order by g.full_name), '[]'::jsonb)
  into v_veliler
  from (select distinct cg.guardian_id from child_guardians cg
        where cg.child_id = any(v_write_touched_child_ids)) dg
  join guardians g on g.id = dg.guardian_id;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (v_org, auth.uid(), 'child.imported', 'organization', v_org,
          jsonb_build_object('eklenen', v_eklenen, 'guncellenen', v_guncellenen, 'atlanan', v_atlanan, 'satir', v_n,
                              'fatura_uretilen', v_fatura_uretilen, 'servis_atanan', v_servis_atanan));

  return jsonb_build_object('dry_run', false, 'eklenen', v_eklenen, 'guncellenen', v_guncellenen, 'atlanan', v_atlanan,
                              'fatura_uretilen', v_fatura_uretilen, 'servis_atanan', v_servis_atanan, 'veliler', v_veliler);
end;
$function$;

-- 9/13 import_staff — gövde kaynağı: katalog (Y0 dökümü); kaldırılan: abonelik varlığı kapısı (Kapı 3), kota sorgusu + sayımı (abonelik_yok FOUND dalı), v_kalan hesabı, personel_limiti satırı, v_limit / v_aktif / v_kalan bildirimi; DEĞİŞEN satır: dry-run kota.kalan null
CREATE OR REPLACE FUNCTION public.import_staff(p jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_org uuid := nullif(p->>'organization_id', '')::uuid;
  v_dry boolean := coalesce((p->>'dry_run')::boolean, true);
  v_rows jsonb := p->'rows';
  v_n int;
  v_row jsonb;
  v_idx int;
  v_ad text; v_ad_norm text;
  v_rol_raw text; v_rol text;
  v_vardiya_raw text; v_vardiya text;
  v_telefon text; v_eposta text;
  v_durum text; v_kod text;
  v_ad_norm_arr text[] := '{}';
  v_ad_arr text[] := '{}';
  v_telefon_arr text[] := '{}';
  v_eposta_arr text[] := '{}';
  v_rol_arr text[] := '{}';
  v_vardiya_arr text[] := '{}';
  v_durum_arr text[] := '{}';
  v_sonuc jsonb[] := '{}';
  v_yeni int := 0; v_atlanan int := 0; v_hatali int := 0; v_eklenen int := 0;
  v_location_id_text text := nullif(trim(coalesce(p->>'location_id', '')), '');
  v_location_id uuid;
begin
  -- Kapı 1: girdi (organization_id).
  if v_org is null then raise exception 'gecersiz_girdi'; end if;

  -- Kapı 2: yetki (yalnız owner/admin — save_staff_member'ın ÜÇ KAPI 1'i
  -- İLE AYNI 'staff.manage' izni).
  if not public.role_can(coalesce(public.current_role(v_org), ''), 'staff.manage') then
    raise exception 'yetkisiz';
  end if;

  -- Kapı 2b: kampüs (G114 C15 / KK17; isteğe bağlı p.location_id). Yok ya da boş → damga
  -- tetikleyiciye kalır (tek aktif kampüste otomatik; çok kampüslü okulda NOT NULL reddeder —
  -- istemci seçimi zorunlu kılar). Dolu → önce biçim (bozuk uuid ham 22P02 sızdırmaz:
  -- gecersiz_girdi), sonra çağıranın kampüs kümesi (yetkisiz). dry_run=true çağrıda da çalışır.
  if v_location_id_text is not null then
    begin
      v_location_id := v_location_id_text::uuid;
    exception when invalid_text_representation then
      raise exception 'gecersiz_girdi';
    end;
    if not exists (select 1 from public.current_location_ids(v_org) l where l = v_location_id) then
      raise exception 'yetkisiz';
    end if;
  end if;

  -- Kapı 4: şekil/tavan.
  if v_rows is null or jsonb_typeof(v_rows) <> 'array' then raise exception 'gecersiz_girdi'; end if;
  v_n := jsonb_array_length(v_rows);
  if v_n < 1 or v_n > 500 then raise exception 'gecersiz_girdi'; end if;

  -- ── Satır çözümleri (yazma YOK) ─────────────────────────────────────
  for v_row, v_idx in select value, ordinality from jsonb_array_elements(v_rows) with ordinality loop
    -- Kapı 5: her satır jsonb 'object' olmalı (import_children'ın (a)
    -- bloğundaki AYNI coalesce/typeof deseni — fail-closed).
    if coalesce(jsonb_typeof(v_row), '') <> 'object' then
      raise exception 'gecersiz_girdi';
    end if;

    v_durum := 'yeni'; v_kod := null;

    -- (a) ad.
    v_ad := regexp_replace(trim(coalesce(v_row->>'ad', '')), '\s+', ' ', 'g');
    if v_ad = '' or length(v_ad) > 120 then
      v_durum := 'hata'; v_kod := 'ad_bos';
    end if;
    v_ad_norm := lower(v_ad);

    -- (b) rol — SABİT case ile slug'a çevrilir: slug'lar + Türkçe etiketler
    -- (küçük hâl) + ASCII sade karşılıklar (@shared/staff-members
    -- STAFF_MEMBER_ROLE_SLUGS/etiketleri İLE AYNI altı rol).
    v_rol_raw := lower(trim(coalesce(v_row->>'rol', '')));
    v_rol := case
      when v_rol_raw in ('ogretmen', 'öğretmen') then 'ogretmen'
      when v_rol_raw in ('yardimci', 'yardımcı personel', 'yardimci personel') then 'yardimci'
      when v_rol_raw in ('asci', 'aşçı') then 'asci'
      when v_rol_raw = 'temizlik' then 'temizlik'
      when v_rol_raw = 'servis' then 'servis'
      when v_rol_raw = 'idari' then 'idari'
      else null
    end;
    if v_durum <> 'hata' and v_rol is null then
      v_durum := 'hata'; v_kod := 'gecersiz_rol';
    end if;

    -- (c) vardiya — boş/eksik → 'sabah'; aksi hâlde slug/etiket eşlemesi.
    v_vardiya_raw := lower(trim(coalesce(v_row->>'vardiya', '')));
    if v_vardiya_raw = '' then
      v_vardiya := 'sabah';
    else
      v_vardiya := case
        when v_vardiya_raw = 'sabah' then 'sabah'
        when v_vardiya_raw in ('ogle', 'öğle') then 'ogle'
        when v_vardiya_raw in ('tam-gun', 'tam gun', 'tam gün') then 'tam-gun'
        when v_vardiya_raw in ('kapali', 'kapalı') then 'kapali'
        else null
      end;
    end if;
    if v_durum <> 'hata' and v_vardiya is null then
      v_durum := 'hata'; v_kod := 'gecersiz_vardiya';
    end if;

    -- (d) telefon — yalnız rakam normalize (save_staff_member'ın
    -- `^\+?[0-9 ]{10,17}$` regex'i yalnız-rakam dizeyi KABUL EDER).
    v_telefon := regexp_replace(coalesce(v_row->>'telefon', ''), '\D', '', 'g');
    if v_durum <> 'hata' and v_telefon <> '' and (length(v_telefon) < 10 or length(v_telefon) > 17) then
      v_durum := 'hata'; v_kod := 'gecersiz_telefon';
    end if;

    -- (e) eposta — save_staff_member'ın KENDİ regex'i İLE AYNI.
    v_eposta := lower(trim(coalesce(v_row->>'eposta', '')));
    if v_durum <> 'hata' and v_eposta <> '' and v_eposta !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then
      v_durum := 'hata'; v_kod := 'gecersiz_eposta';
    end if;

    -- (f) zaten kayıtlı — mevcut staff_members'ın TAMAMI (active true VE
    -- false) taranır: normalize ad EŞİT VE (normalize telefon [son 10
    -- rakam, her iki taraf da boş değil] YA DA lower e-posta [her iki
    -- taraf da boş değil] eşit).
    if v_durum <> 'hata' and exists (
      select 1 from staff_members sm
      where sm.organization_id = v_org
        and lower(regexp_replace(trim(sm.name), '\s+', ' ', 'g')) = v_ad_norm
        and (
          (v_telefon <> '' and coalesce(sm.phone, '') <> ''
             and right(regexp_replace(sm.phone, '\D', '', 'g'), 10) = right(v_telefon, 10))
          or (v_eposta <> '' and coalesce(sm.email, '') <> '' and lower(sm.email) = v_eposta)
        )
    ) then
      v_durum := 'zaten_kayitli';
    end if;

    if v_durum = 'yeni' then v_yeni := v_yeni + 1;
    elsif v_durum = 'zaten_kayitli' then v_atlanan := v_atlanan + 1;
    else v_hatali := v_hatali + 1;
    end if;

    v_ad_arr := v_ad_arr || v_ad;
    v_ad_norm_arr := v_ad_norm_arr || v_ad_norm;
    v_telefon_arr := v_telefon_arr || v_telefon;
    v_eposta_arr := v_eposta_arr || v_eposta;
    v_rol_arr := v_rol_arr || v_rol;
    v_vardiya_arr := v_vardiya_arr || v_vardiya;
    v_durum_arr := v_durum_arr || v_durum;
    v_sonuc := v_sonuc || jsonb_strip_nulls(jsonb_build_object('satir', v_idx, 'durum', v_durum, 'kod', v_kod));
  end loop;

  -- Kapı 6: dosya-içi mükerrer — iki FARKLI satırda aynı normalize ad VE
  -- (aynı normalize telefon YA DA aynı lower e-posta). Bütün çağrıyı
  -- düşürür (dry_run dahil) — hepsi-ya-hiç'in erken hâli.
  for v_idx in 1..v_n loop
    if exists (
      select 1 from generate_series(1, v_n) as g(j)
      where g.j <> v_idx
        and v_ad_norm_arr[g.j] = v_ad_norm_arr[v_idx]
        and (
          (v_telefon_arr[v_idx] <> '' and v_telefon_arr[g.j] <> '' and v_telefon_arr[g.j] = v_telefon_arr[v_idx])
          or (v_eposta_arr[v_idx] <> '' and v_eposta_arr[g.j] <> '' and v_eposta_arr[g.j] = v_eposta_arr[v_idx])
        )
    ) then
      raise exception 'gecersiz_girdi';
    end if;
  end loop;

  -- ── Kota (FOUND ile fail-closed; create_staff_invitation'ın 20260730150000:
  -- 54-62 kalıbı AYNEN) ────────────────────────────────────────────────

  if v_dry then
    return jsonb_build_object(
      'dry_run', true, 'yeni', v_yeni, 'atlanan', v_atlanan, 'hatali', v_hatali,
      'kota', jsonb_build_object('kalan', null),
      'satirlar', to_jsonb(v_sonuc));
  end if;

  -- ── Yazma (hepsi ya hiç) ───────────────────────────────────────────
  if v_hatali > 0 or v_yeni = 0 then raise exception 'gecersiz_girdi'; end if;

  for v_idx in 1..v_n loop
    if v_durum_arr[v_idx] <> 'yeni' then continue; end if;
    -- userId BOŞ DİZE gönderilir: save_staff_member `nullif(trim(coalesce(
    -- p_profile->>'userId', '')), '')` uygular (20260827150000_g34_kopru_
    -- accounting.sql:39) — boş dize de null jsonb değeri de AYNI sonucu
    -- (v_user_id := null) üretir; içe aktarılan personel bir kullanıcı
    -- hesabına köprülenmez (kullanıcı hesabı köprüsü AYRI bir akıştır).
    perform public.save_staff_member(v_org, null, jsonb_build_object(
      'name', v_ad_arr[v_idx],
      'role', v_rol_arr[v_idx],
      'phone', v_telefon_arr[v_idx],
      'email', v_eposta_arr[v_idx],
      'defaultShift', v_vardiya_arr[v_idx],
      'weeklyShifts', '{}'::jsonb,
      'userId', '',
      'locationId', coalesce(v_location_id_text, ''),
      'active', true));
    v_eklenen := v_eklenen + 1;
  end loop;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (v_org, auth.uid(), 'staff_member.imported', 'organization', v_org,
          jsonb_build_object('eklenen', v_eklenen, 'atlanan', v_atlanan, 'satir', v_n));

  return jsonb_build_object('dry_run', false, 'eklenen', v_eklenen, 'atlanan', v_atlanan);
end;
$function$;

-- 10/13 get_prereg_form — gövde kaynağı: katalog (Y0 dökümü); kaldırılan: formun açık / kapalı koşulundan abonelik varlığı (not exists … subscriptions) ve 'lottery' özellik satırları; kapalı dal ve öbür koşullar KALIR
CREATE OR REPLACE FUNCTION public.get_prereg_form(p_kod text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_kod text := nullif(trim(coalesce(p_kod, '')), '');
  v_org_id uuid;
  v_org_name text;
  v_org_phone text;
  v_org_address text;
  v_org_status text;
  v_is_open boolean;
  v_period text;
  v_notice text;
  v_kvkk_surum text;
  v_kvkk_icerik text;
  v_sensitive_surum text;
  v_sensitive_icerik text;
begin
  if v_kod is null then
    return jsonb_build_object('acik', false);
  end if;

  select o.id, o.name, o.phone, o.address, o.status, ps.is_open, ps.period, ps.notice
    into v_org_id, v_org_name, v_org_phone, v_org_address, v_org_status, v_is_open, v_period, v_notice
  from organizations o
  left join prereg_settings ps on ps.organization_id = o.id
  where o.slug = v_kod or ps.prereg_code = v_kod
  limit 1;

  if v_org_id is null
     or v_org_status <> 'active'
     or coalesce(v_is_open, false) = false
  then
    return jsonb_build_object('acik', false);
  end if;

  select lt.surum, lt.icerik into v_kvkk_surum, v_kvkk_icerik
  from legal_texts lt
  where lt.organization_id = v_org_id and lt.consent_type = 'kvkk_aydinlatma'
  order by lt.yayinlandi_at desc, lt.id desc
  limit 1;

  select lt.surum, lt.icerik into v_sensitive_surum, v_sensitive_icerik
  from legal_texts lt
  where lt.organization_id = v_org_id and lt.consent_type = 'health_data'
  order by lt.yayinlandi_at desc, lt.id desc
  limit 1;

  return jsonb_build_object(
    'acik', true,
    'okul_adi', v_org_name,
    'okul_telefon', v_org_phone,
    'okul_adres', v_org_address,
    'donem', v_period,
    'notice', v_notice,
    'kvkk_metni', case when v_kvkk_surum is null then null
      else jsonb_build_object('surum', v_kvkk_surum, 'icerik', v_kvkk_icerik) end,
    'ozel_nitelikli_metni', case when v_sensitive_surum is null then null
      else jsonb_build_object('surum', v_sensitive_surum, 'icerik', v_sensitive_icerik) end,
    -- E11: sabit altı-slug listesi KALDIRILDI. Okulun kendi kataloğundan,
    -- yalnız YAYINDA ve ZORUNLU türler — koşullu türler (RAM raporu gibi)
    -- ön kayıtta listelenmez (özel eğitim beyanı henüz alınmamıştır).
    'belgeler', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'doc_type', dc.doc_type,
        'etiket',   dc.etiket,
        'aciklama', dc.aciklama
      ) order by dc.sira), '[]'::jsonb)
      from document_catalog dc
      where dc.organization_id = v_org_id
        and dc.aktif
        and dc.zorunluluk = 'zorunlu'
    )
  );
end;
$function$;

-- 11/13 submit_prereg — gövde kaynağı: katalog (Y0 dökümü); kaldırılan: Kapı 1 koşulundan abonelik varlığı (not exists … subscriptions) ve 'lottery' özellik satırları; kapalı dal (gecersiz_durum) ve öbür koşullar KALIR
CREATE OR REPLACE FUNCTION public.submit_prereg(p jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions'
AS $function$
declare
  v_org uuid;
  v_org_status text;
  v_is_open boolean;
  v_period text;
  v_today date := (now() at time zone 'Europe/Istanbul')::date;

  v_first text;
  v_last text;
  v_birth_date_text text;
  v_birth_date date;
  v_gender text;
  v_national_id text;
  v_guardian_name text;
  v_guardian_phone text;
  v_guardian_email text;
  v_note text;

  v_declared_raw jsonb;
  v_declared jsonb := '{}'::jsonb;

  v_consent_kvkk boolean;
  v_kvkk_surum text;

  v_consent_sensitive boolean;
  v_sensitive_surum text;
  v_health_allergies text[];
  v_health_illnesses text[];
  v_health_medication_notes text;
  v_health_special_condition text;
  v_health_any boolean;

  v_ip inet;
  v_submission_id uuid;
  v_tracking_code text;
  v_attempt int := 0;
  -- ⚠ G30 5/C güvenlik düzeltmesi (S1) — karışabilir karakter (0/O/1/I/L)
  -- HARİÇ 31 karakterlik alfabe, save_prereg_settings'in (20260825180000)
  -- prereg_code üreteciyle AYNI charset disiplini + rejection sampling.
  v_tc_charset text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  v_tc_len int := 6;
  v_bayt int;
  v_i int;
begin
  -- ── Kapı 0: organization_id (cast-sarma dörtlüsü, save_application İLE AYNI). ─
  begin
    v_org := (p->>'organization_id')::uuid;
  exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;
  if v_org is null then
    raise exception 'gecersiz_girdi';
  end if;

  -- ── Kapı 1: form açık mı (TASARIM KARARI 8 — TÜM nedenler AYNI kod). ────
  select o.status, ps.is_open, ps.period into v_org_status, v_is_open, v_period
  from organizations o
  left join prereg_settings ps on ps.organization_id = o.id
  where o.id = v_org;

  if v_org_status is null
     or v_org_status <> 'active'
     or coalesce(v_is_open, false) = false
  then
    raise exception 'gecersiz_durum';
  end if;

  -- ── Kapı 2: çocuk/veli alanları (save_application'ın alan doğrulamaları
  --    İLE AYNI sınırlar/desenler — period YOK, prereg_settings'ten geldi). ─
  v_first := trim(coalesce(p->>'child_first_name', ''));
  v_last := trim(coalesce(p->>'child_last_name', ''));
  if v_first = '' or length(v_first) > 100 or v_last = '' or length(v_last) > 100 then
    raise exception 'gecersiz_girdi';
  end if;

  v_birth_date_text := p->>'birth_date';
  begin
    v_birth_date := v_birth_date_text::date;
  exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;
  if v_birth_date is null then
    raise exception 'gecersiz_girdi';
  end if;
  if v_birth_date > v_today or v_birth_date <= (v_today - interval '10 years')::date then
    raise exception 'gecersiz_girdi';
  end if;

  v_gender := nullif(trim(coalesce(p->>'gender', '')), '');
  if v_gender is not null and v_gender not in ('female', 'male', 'unspecified') then
    raise exception 'gecersiz_girdi';
  end if;

  -- K-C13 — TCKN opsiyonel; doluysa tablo CHECK'inin AYNASI (erken, dostça
  -- gecersiz_girdi — ham 23514 sızdırmaz).
  v_national_id := nullif(trim(coalesce(p->>'child_national_id', '')), '');
  if v_national_id is not null and v_national_id !~ '^[1-9][0-9]{10}$' then
    raise exception 'gecersiz_girdi';
  end if;

  v_guardian_name := trim(coalesce(p->>'guardian_name', ''));
  if v_guardian_name = '' or length(v_guardian_name) > 120 then
    raise exception 'gecersiz_girdi';
  end if;

  v_guardian_phone := trim(coalesce(p->>'guardian_phone', ''));
  if length(v_guardian_phone) < 5 or length(v_guardian_phone) > 20 then
    raise exception 'gecersiz_girdi';
  end if;

  v_guardian_email := nullif(trim(coalesce(p->>'guardian_email', '')), '');
  if v_guardian_email is not null and v_guardian_email !~ '^[^@\s]+@[^@\s]+$' then
    raise exception 'gecersiz_girdi';
  end if;

  v_note := nullif(trim(coalesce(p->>'note', '')), '');
  if v_note is not null and length(v_note) > 500 then
    raise exception 'gecersiz_girdi';
  end if;

  -- ── Kapı 3: öncelik BEYANI (TK7) — yalnız 4 bilinen anahtar alınır,
  --    fazlası SESSİZCE atılır (kart AYNEN).
  v_declared_raw := p->'declared_priority';
  if v_declared_raw is not null and jsonb_typeof(v_declared_raw) is distinct from 'object' then
    raise exception 'gecersiz_girdi';
  end if;
  if v_declared_raw is not null then
    if v_declared_raw ? 'kardes' then
      v_declared := v_declared || jsonb_build_object('kardes', v_declared_raw->'kardes');
    end if;
    if v_declared_raw ? 'personel_cocugu' then
      v_declared := v_declared || jsonb_build_object('personel_cocugu', v_declared_raw->'personel_cocugu');
    end if;
    if v_declared_raw ? 'sehit_yakini' then
      v_declared := v_declared || jsonb_build_object('sehit_yakini', v_declared_raw->'sehit_yakini');
    end if;
    if v_declared_raw ? 'engel_durumu' then
      v_declared := v_declared || jsonb_build_object('engel_durumu', v_declared_raw->'engel_durumu');
    end if;
  end if;

  -- ── Kapı 4: KVKK rızası — ZORUNLU. Sürüm İSTEMCİDEN GELMEZ, SUNUCUDA
  --    legal_texts'ten okunur (K-C2 AYNEN).
  begin
    v_consent_kvkk := coalesce((p->>'consent_kvkk')::boolean, false);
  exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;
  if not v_consent_kvkk then
    raise exception 'gecersiz_girdi';
  end if;

  select lt.surum into v_kvkk_surum
  from legal_texts lt
  where lt.organization_id = v_org and lt.consent_type = 'kvkk_aydinlatma'
  order by lt.yayinlandi_at desc, lt.id desc
  limit 1;
  if v_kvkk_surum is null then
    -- Form açık ama hiç KVKK metni YAYIMLANMAMIŞ — yapısal bir "hazır
    -- değil" durumu, girdi hatası DEĞİL.
    raise exception 'gecersiz_durum';
  end if;

  -- ── Kapı 5: özel nitelikli veri — AÇIK RIZA (TK5, K-C11, fail-closed). ──
  begin
    v_consent_sensitive := coalesce((p->>'consent_sensitive')::boolean, false);
  exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;

  v_health_allergies := case
    when p ? 'health_allergies' and jsonb_typeof(p->'health_allergies') = 'array'
    then array(select jsonb_array_elements_text(p->'health_allergies'))
    else null end;
  v_health_illnesses := case
    when p ? 'health_illnesses' and jsonb_typeof(p->'health_illnesses') = 'array'
    then array(select jsonb_array_elements_text(p->'health_illnesses'))
    else null end;
  v_health_medication_notes := nullif(trim(coalesce(p->>'health_medication_notes', '')), '');
  v_health_special_condition := nullif(trim(coalesce(p->>'health_special_condition', '')), '');

  v_health_any :=
    (v_health_allergies is not null and array_length(v_health_allergies, 1) > 0)
    or (v_health_illnesses is not null and array_length(v_health_illnesses, 1) > 0)
    or v_health_medication_notes is not null
    or v_health_special_condition is not null;

  if not v_consent_sensitive and v_health_any then
    raise exception 'gecersiz_girdi';
  end if;

  if v_consent_sensitive then
    select lt.surum into v_sensitive_surum
    from legal_texts lt
    where lt.organization_id = v_org and lt.consent_type = 'health_data'
    order by lt.yayinlandi_at desc, lt.id desc
    limit 1;
    if v_sensitive_surum is null then
      raise exception 'gecersiz_durum';
    end if;
  end if;

  -- ── Kapı 6: mükerrer (K-C5) — aynı org+dönem+telefon+çocuk adı 'yeni'/
  --    'kabul' iken ikinci başvuru. `prereg_submissions_tekil_idx` İLE AYNI
  --    kolon kümesi.
  if exists (
    select 1 from prereg_submissions ps
    where ps.organization_id = v_org
      and ps.period = v_period
      and ps.guardian_phone = v_guardian_phone
      and lower(ps.child_first_name) = lower(v_first)
      and lower(ps.child_last_name) = lower(v_last)
      and ps.status in ('yeni', 'kabul')
      and ps.deleted_at is null
  ) then
    raise exception 'gecersiz_durum';
  end if;

  -- ── Yazma. ────────────────────────────────────────────────────────────
  v_ip := public.request_ip();

  -- ⚠ SQL'in yerleşik rastgele üretecinin çağrı sözdizimi (parantezli hâli)
  -- BİLEREK bu yorumda YAZILMAZ — S3'ün regresyon kapısı pg_get_functiondef'in
  -- KENDİ metnini tarar, o çağrı burada literal geçseydi kapıyı yanlış-pozitife
  -- düşürürdü. O üreteç kriptografik OLMAYAN, seed'lenebilir bir PRNG'dir
  -- (kura_shuffle.sql:4 zaten sıralamada bu üretecin kullanımını YASAKLIYOR).
  -- Bu değer bir erişim kapısıdır (TK 8 — numaralandırma sızdırmazlığı);
  -- gen_random_bytes() pgcrypto'dan gelir ve repo'da kura seed'i de bununla
  -- üretilir (20260803130000:38). Modulo yanlılığı rejection sampling ile
  -- giderilir.
  -- Uzunluk 5→6 (S1): charset 32→31 karaktere daraldığında entropi düşmesin
  -- diye (`ON-` + 6 × ~4.95 bit ≈ 30 bit).
  loop
    v_tracking_code := 'ON-';
    for v_i in 1..v_tc_len loop
      loop
        v_bayt := get_byte(gen_random_bytes(1), 0);
        exit when v_bayt < (256 / length(v_tc_charset))::int * length(v_tc_charset);
      end loop;
      v_tracking_code := v_tracking_code || substr(v_tc_charset, (v_bayt % length(v_tc_charset)) + 1, 1);
    end loop;
    exit when not exists (
      select 1 from prereg_submissions where organization_id = v_org and tracking_code = v_tracking_code
    );
    v_attempt := v_attempt + 1;
    exit when v_attempt > 10;
  end loop;

  insert into prereg_submissions (
    organization_id, period, child_first_name, child_last_name, birth_date, gender,
    child_national_id, guardian_name, guardian_phone, guardian_email, note,
    declared_priority, health_allergies, health_illnesses, health_medication_notes, health_special_condition,
    consent_kvkk, consent_kvkk_version, consent_kvkk_at,
    consent_sensitive, consent_sensitive_version, consent_sensitive_at,
    submitted_ip, tracking_code
  ) values (
    v_org, v_period, v_first, v_last, v_birth_date, v_gender,
    v_national_id, v_guardian_name, v_guardian_phone, v_guardian_email, v_note,
    v_declared, v_health_allergies, v_health_illnesses, v_health_medication_notes, v_health_special_condition,
    true, v_kvkk_surum, now(),
    v_consent_sensitive, v_sensitive_surum, case when v_consent_sensitive then now() else null end,
    v_ip, v_tracking_code
  )
  returning id into v_submission_id;

  -- TASARIM KARARI (diff PII taşımaz): yalnız submission_id + period.
  -- actor_id NULL — kimliksiz eylem.
  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (v_org, null, 'prereg.submitted', 'prereg_submission', v_submission_id,
          jsonb_build_object('submission_id', v_submission_id, 'period', v_period));

  return jsonb_build_object('id', v_submission_id, 'tracking_code', v_tracking_code);
end;
$function$;

-- 12/13 create_organization_with_setup — gövde kaynağı: katalog (Y0 dökümü); kaldırılan: deneme aboneliği satırları (insert into subscriptions … 'trial', 'trialing', 30 gün)
CREATE OR REPLACE FUNCTION public.create_organization_with_setup(p jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_user uuid := auth.uid();
  v_name text := trim(coalesce(p->>'name', ''));
  v_city text := trim(coalesce(p->>'city', ''));
  v_year text := trim(coalesce(p->>'academic_year', ''));
  v_org_id uuid;
  v_slug text;
  v_cls jsonb;
  v_inv jsonb;
  v_email text;
  v_token text;
  v_out_inv jsonb := '[]'::jsonb;
  v_seen_emails text[] := '{}';
begin
  if v_user is null then
    raise exception 'yetkisiz';
  end if;

  -- G48 — TEK OKUL kilidi (rol bağımsız; cancelled okul saymaz).
  if exists (
    select 1
      from organization_members m
      join organizations o on o.id = m.organization_id
     where m.user_id = v_user
       and m.status = 'active'
       and o.status <> 'cancelled'
  ) then
    raise exception 'zaten_uye';
  end if;

  if length(v_name) < 3 or v_city = '' then
    raise exception 'gecersiz_girdi';
  end if;
  if jsonb_array_length(coalesce(p->'classes', '[]'::jsonb)) > 0 and v_year = '' then
    raise exception 'gecersiz_girdi';
  end if;

  v_slug := public.generate_org_slug(v_name);

  insert into organizations (name, slug, city, phone, address)
  values (v_name, v_slug, v_city, nullif(trim(coalesce(p->>'phone','')), ''), nullif(trim(coalesce(p->>'address','')), ''))
  returning id into v_org_id;

  insert into organization_members (organization_id, user_id, role, status)
  values (v_org_id, v_user, 'owner', 'active');

  -- G78 K18 — organization_settings satırı, üyelik insert'inin HEMEN
  -- ardında (cari_egitim_yili(v_org_id) çağrısı current_role(v_org_id) şartı
  -- taşır — üyelik olmadan 'yetkisiz' fırlatırdı, dosya başı yorumuna bkz.).
  -- v_year biçim-korumalıdır: desen + ardışıklık uymuyorsa (boş ya da
  -- geçersiz) cari_egitim_yili()nin Ağustos türetimine düşülür.
  insert into organization_settings (organization_id, current_academic_year, updated_by)
  values (
    v_org_id,
    coalesce(
      case
        when v_year ~ '^\d{4}-\d{4}$'
         and split_part(v_year, '-', 2)::int = split_part(v_year, '-', 1)::int + 1
        then v_year
      end,
      public.cari_egitim_yili(v_org_id)
    ),
    v_user
  );

  perform public.upgrade_legal_texts_v4(v_org_id, v_user);

  for v_cls in select * from jsonb_array_elements(coalesce(p->'classes', '[]'::jsonb)) loop
    if trim(coalesce(v_cls->>'name','')) = '' then
      raise exception 'gecersiz_girdi';
    end if;
    insert into classes (organization_id, name, age_group, capacity, academic_year)
    values (
      v_org_id,
      trim(v_cls->>'name'),
      nullif(trim(coalesce(v_cls->>'age_group','')), ''),
      nullif(v_cls->>'capacity','')::int,
      v_year
    );
  end loop;

  for v_inv in select * from jsonb_array_elements(coalesce(p->'invitations', '[]'::jsonb)) loop
    v_email := lower(trim(coalesce(v_inv->>'email','')));
    if v_email = '' or v_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then
      raise exception 'gecersiz_girdi';
    end if;
    if v_email = any(v_seen_emails) then
      continue; -- aynı e-posta tekilleştirilir
    end if;
    v_seen_emails := v_seen_emails || v_email;
    v_token := replace(gen_random_uuid()::text, '-', '');
    insert into invitations (organization_id, email, role, token, invited_by, expires_at)
    values (v_org_id, v_email, 'teacher', v_token, v_user, now() + interval '7 days');
    v_out_inv := v_out_inv || jsonb_build_object('email', v_email, 'token', v_token);
  end loop;

  return jsonb_build_object('organization_id', v_org_id, 'slug', v_slug, 'invitations', v_out_inv);
end;
$function$;

-- 13/13 destek_yazma_bekci — gövde kaynağı: katalog (Y0 dökümü); kaldırılan: kara liste (tg_table_name in …) satırlarından 'subscriptions', 'subscription_requests', 'plans' adları (kalan: organization_members, invitations, user_locations, retention_policies, purge_queue, legal_texts)
CREATE OR REPLACE FUNCTION public.destek_yazma_bekci()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_uid uuid := auth.uid(); v_salt boolean;
begin
  if v_uid is null then return null; end if;               -- service_role / cron: sıfır maliyet
  if exists (select 1 from platform_announcements a
              where a.yayinda and a.tur = 'bakim' and a.baslangic <= now() and a.bitis > now())
     and not coalesce((select pr.is_platform_admin from profiles pr where pr.id = v_uid), false) then
    raise exception 'bakim_modu';                          -- K5: platform admin muaf
  end if;
  select (s.write_decision is distinct from 'approved') into v_salt   -- NULL-güvenli
    from support_sessions s
   where s.admin_id = v_uid and s.ended_at is null and s.expires_at > now()
     and (select p.is_platform_admin from profiles p where p.id = v_uid)  -- G43 Y5: bayraksızı tetiklemez
   limit 1;
  if not found then return null; end if;                    -- aktif oturum yok
  v_salt := coalesce(v_salt, true);                         -- savunma satırı
  if tg_table_name in ('organization_members','invitations','user_locations',
                       'retention_policies','purge_queue','legal_texts') then
    raise exception 'destek_oturumu_yasak';                 -- kara liste: her iki modda
  end if;
  if v_salt then raise exception 'salt_okuma'; end if;
  return null;                                              -- yazma modu: geç
end $function$;

-- ════════════════════════════════════════════════════════════════════
-- 4b. LİTERAL SİLME — 5 işlev: cancel_invoice, record_payment, save_fee_plan,
--     enroll_application, get_pending_counts. Gövde kataloğun GÜNCEL tanımından alınır (CR'den
--     arındırılmış); her parça TAM 1 kez eşleşmek zorundadır, aksi hâlde hiçbir işlev
--     değişmeden düşer. Silinen parçalar:
--       cancel_invoice, record_payment, save_fee_plan — v_features bildirimi; Kapı 2 (abonelik_yok,
--         FOUND) ve Kapı 3 (ozellik_yok, 'fees') blokları;
--       enroll_application — v_max_children / v_child_count bildirimleri; Kapı 2 (K1 bloğu) ve
--         Kapı 3 (ozellik_yok, 'lottery') blokları; ÇOCUK LİMİTİ yorumu + plan sınırı bloğu
--         (abonelik_yok FOUND dalı + limit_asildi). Advisory lock satırı ve yorumu KALIR
--         (eşzamanlılık, kapı değil);
--       get_pending_counts — "KAPI 3: abonelik" yorumu + dönemsiz abonelik_yok kapısı.
-- ════════════════════════════════════════════════════════════════════

do $y2l$
declare
  r          record;
  v_oid      oid;
  v_eski     text;
  v_yeni     text;
  v_kalip    text;
  v_sayi     int;
  v_islev    int := 0;
  v_nitelik  jsonb;
  v_aciklama text;
  v_ham_a    constant text := $r$if not exists\s*\(\s*select 1\s+from (public\.)?subscriptions(\s+s)?\s+where\s+(s\.)?organization_id\s*=\s*[\w.]+\s+and\s+(s\.)?status\s+in\s*\(\s*'active'\s*,\s*'trialing'\s*\)\s+and\s+public\.abonelik_donemi_gecerli\((s\.)?organization_id,\s*(s\.)?current_period_end\)\s*\)\s*then\s+raise exception 'abonelik_yok';\s*end if;$r$;
  v_satir_a  constant text := $r$(?<=\n)(?:[ \t]*--[^\n]*\n)*[ \t]*$r$ || v_ham_a || $r$[ \t]*\r?\n(?:[ \t]*\r?\n)?$r$;
  v_ham_c    constant text := $r$if not public\.effective_feature\([^;]*\)\s*then\s+raise exception 'ozellik_yok';\s*end if;$r$;
  v_satir_c  constant text := $r$(?<=\n)(?:[ \t]*--[^\n]*\n)*[ \t]*$r$ || v_ham_c || $r$[ \t]*\r?\n(?:[ \t]*\r?\n)?$r$;
  v_decl     constant text := $r$  v_features jsonb;\n$r$;
  v_aidat    constant text := $r$  -- ── Kapı 2: abonelik_yok[^\n]*\n  select pl\.features into v_features\n  from subscriptions s\n  join plans pl on pl\.code = s\.plan_code\n  where [^\n]*\n  limit 1;\n\n  if not found then\n    raise exception 'abonelik_yok';\n  end if;\n\n  -- ── Kapı 3: ozellik_yok[^\n]*\n  if not public\.effective_feature\(v_org, 'fees'\) then\n    raise exception 'ozellik_yok';\n  end if;\n\n$r$;
begin
  for r in
    select t.imza, t.kaliplar
      from (values
        ('public.cancel_invoice(jsonb)', array[v_decl, v_aidat]),
        ('public.enroll_application(jsonb)', array[
           $r$  v_max_children int;\n  v_child_count int;\n$r$,
           v_satir_a,
           v_satir_c,
           $r$  -- ── ÇOCUK LİMİTİ[^\n]*\n  select pl\.max_children into v_max_children\n  from subscriptions s\n  join plans pl on pl\.code = s\.plan_code\n  where [^\n]*\n  limit 1;\n\n  if not found then\n    raise exception 'abonelik_yok';\n  end if;\n\n  if v_max_children is not null then\n    select count\(\*\) into v_child_count\n    from children\n    where [^\n]*\n\n    if v_child_count >= v_max_children then\n      raise exception 'limit_asildi';\n    end if;\n  end if;\n\n$r$]),
        ('public.get_pending_counts(uuid, uuid)', array[
           $r$  -- KAPI 3: abonelik\.\n  if not exists \(\n    select 1 from subscriptions s\n    where [^\n]*\n  \) then\n    raise exception 'abonelik_yok';\n  end if;\n\n$r$]),
        ('public.record_payment(jsonb)', array[v_decl, v_aidat]),
        ('public.save_fee_plan(jsonb)', array[v_decl, v_aidat])
      ) as t(imza, kaliplar)
  loop
    v_oid := to_regprocedure(r.imza)::oid;
    if v_oid is null then
      raise exception 'Y2-2 literal: islev bulunamadi: %', r.imza;
    end if;

    -- (1) HESAPLA: CR'siz katalog tanımından, her parça TAM 1 kez eşleşerek silinir.
    v_eski := replace(pg_get_functiondef(v_oid), chr(13), '');
    v_yeni := v_eski;
    foreach v_kalip in array r.kaliplar loop
      select count(*)::int into v_sayi from regexp_matches(v_yeni, v_kalip, 'g');
      if v_sayi <> 1 then
        raise exception 'Y2-2 literal: % icin parca % kez eslesti (beklenen 1): %', r.imza, v_sayi, left(v_kalip, 70);
      end if;
      v_yeni := regexp_replace(v_yeni, v_kalip, '', 'g');
    end loop;

    -- (2) DOĞRULA — execute'tan ÖNCE: değişiklik var, yorumsuz sonuçta kapı / sınır izi yok.
    if v_yeni = v_eski then
      raise exception 'Y2-2 literal: silme degisiklik uretmedi: %', r.imza;
    end if;
    if regexp_replace(v_yeni, '--[^\n]*', '', 'g')
         ~ $r$abonelik_yok|ozellik_yok|effective_feature\(|abonelik_donemi_gecerli|\msubscriptions\M|\mplans\M|v_features|v_max_children|cocuk_limiti|limit_asildi$r$ then
      raise exception 'Y2-2 literal: kapi izi kaldi: %', r.imza;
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
      raise exception 'Y2-2 literal: islev nitelikleri ya da aciklamasi degisti: %', r.imza;
    end if;
    v_islev := v_islev + 1;
  end loop;

  if v_islev <> 5 then
    raise exception 'Y2-2 literal: beklenen 5 islev, islenen %', v_islev;
  end if;
  raise notice 'Y2-2 literal silme: % islev', v_islev;
end
$y2l$;

-- ════════════════════════════════════════════════════════════════════
-- 5. DÜŞÜRMELER — bağımlılık sırası: tetikleyiciler → tetikleyici işlevi → depolama
--    politikaları → yardımcı işlevler (üç depolama politikası abonelik_gecerli'ye bağımlıydı).
--    "if exists" YAZILMAZ: eksik nesne hata versin (sayım kilitleri bunu bekler).
-- ════════════════════════════════════════════════════════════════════

drop trigger abonelik_yazma_bekci on public.announcement_templates;
drop trigger abonelik_yazma_bekci on public.announcements;
drop trigger abonelik_yazma_bekci on public.attendance;
drop trigger abonelik_yazma_bekci on public.class_teachers;
drop trigger abonelik_yazma_bekci on public.classes;
drop trigger abonelik_yazma_bekci on public.daily_reports;
drop trigger abonelik_yazma_bekci on public.events;
drop trigger abonelik_yazma_bekci on public.locations;
drop trigger abonelik_yazma_bekci on public.user_locations;

drop function public.abonelik_yazma_bekci();

drop policy abonelik_kapisi_insert on storage.objects;
drop policy abonelik_kapisi_update on storage.objects;
drop policy abonelik_kapisi_delete on storage.objects;

drop function public.effective_feature(uuid, text);
drop function public.abonelik_gecerli(uuid);
drop function public.abonelik_donemi_gecerli(uuid, timestamp with time zone);

-- ════════════════════════════════════════════════════════════════════
-- 6. SON DENETİM — hepsi YORUMSUZ gövdede ölçülür; tutmazsa migration düşer.
--    (a) kapı izi taşıyan public işlev 0;
--    (b) abonelik tablolarına başvuran işlev kümesi TAM OLARAK 26 platform işlevi (Y2-3);
--    (c) dört yardımcı işlev, abonelik_yazma_bekci tetikleyicisi ve abonelik_kapisi_* politikası 0;
--    (d) limit_asildi YALNIZ 8 sabit sınır işlevinde (plan kaynaklı sınırlar gitti).
-- ════════════════════════════════════════════════════════════════════

do $y2son$
declare
  v_adlar      text;
  v_bulunan    text[];
  v_sayi       int;
  v_platform   constant text[] := array[
    'admin_bulk_change_plan', 'admin_bulk_extend_subscription', 'admin_bulk_reject_subscription_requests',
    'admin_change_plan', 'admin_create_organization', 'admin_create_plan', 'admin_dashboard_stats',
    'admin_delete_plan', 'admin_extend_subscription', 'admin_get_org_usage', 'admin_get_organization',
    'admin_list_organizations', 'admin_list_trial_notifications', 'admin_resolve_subscription_request',
    'admin_retry_trial_notification', 'admin_search_organizations', 'admin_search_subscription_requests',
    'admin_set_feature_override', 'admin_set_plan_active', 'admin_trend_series',
    'admin_trial_notification_summary', 'admin_update_plan', 'claim_trial_notifications',
    'create_subscription_request', 'finalize_trial_notification', 'scan_trial_notifications'];
  v_sabit      constant text[] := array[
    'admin_bulk_change_plan', 'admin_bulk_close_support_tickets', 'admin_bulk_extend_subscription',
    'admin_bulk_reject_subscription_requests', 'admin_bulk_set_org_status', 'admin_start_support_session',
    'hukuki_onay_ver', 'open_support_ticket'];
begin
  -- (a)
  select string_agg(p.proname::text, ', ' order by p.proname) into v_adlar
    from pg_proc p
   where p.pronamespace = 'public'::regnamespace
     and regexp_replace(p.prosrc, '--[^\n]*', '', 'g')
         ~ $r$abonelik_(gecerli|donemi_gecerli|yazma_bekci)|effective_feature\(|ozellik_yok|abonelik_yok|personel_limiti|cocuk_limiti$r$;
  if v_adlar is not null then
    raise exception 'Y2-2 son denetim (a): kapi izi kalan islevler: %', v_adlar;
  end if;

  -- (b)
  select array_agg(p.proname::text) into v_bulunan
    from pg_proc p
   where p.pronamespace = 'public'::regnamespace
     and p.prokind = 'f'
     and regexp_replace(p.prosrc, '--[^\n]*', '', 'g')
         ~ $r$\m(subscriptions|plans|subscription_requests|trial_notifications)\M$r$;
  if v_bulunan is null
     or cardinality(v_bulunan) <> cardinality(v_platform)
     or not (v_bulunan <@ v_platform and v_bulunan @> v_platform) then
    raise exception 'Y2-2 son denetim (b): abonelik tablolarina basvuran islev kumesi beklenenden farkli: %', v_bulunan;
  end if;

  -- (c)
  select count(*)::int into v_sayi
    from pg_proc p
   where p.pronamespace = 'public'::regnamespace
     and p.proname::text in ('abonelik_gecerli', 'abonelik_donemi_gecerli', 'abonelik_yazma_bekci', 'effective_feature');
  if v_sayi <> 0 then
    raise exception 'Y2-2 son denetim (c): dusmesi gereken % yardimci islev duruyor', v_sayi;
  end if;
  select count(*)::int into v_sayi from pg_trigger t where t.tgname = 'abonelik_yazma_bekci';
  if v_sayi <> 0 then
    raise exception 'Y2-2 son denetim (c): % abonelik_yazma_bekci tetikleyicisi duruyor', v_sayi;
  end if;
  select count(*)::int into v_sayi from pg_policies where policyname like 'abonelik_kapisi_%';
  if v_sayi <> 0 then
    raise exception 'Y2-2 son denetim (c): % abonelik_kapisi_* politikasi duruyor', v_sayi;
  end if;

  -- (d)
  select array_agg(p.proname::text) into v_bulunan
    from pg_proc p
   where p.pronamespace = 'public'::regnamespace
     and p.prosrc ~ 'limit_asildi';
  if v_bulunan is null
     or cardinality(v_bulunan) <> cardinality(v_sabit)
     or not (v_bulunan <@ v_sabit and v_bulunan @> v_sabit) then
    raise exception 'Y2-2 son denetim (d): limit_asildi tasiyan islev kumesi beklenenden farkli: %', v_bulunan;
  end if;

  raise notice 'Y2-2 son denetim: kapi izi 0, tablo basvuran % islev, limit_asildi % islev',
    cardinality(v_platform), cardinality(v_sabit);
end
$y2son$;
