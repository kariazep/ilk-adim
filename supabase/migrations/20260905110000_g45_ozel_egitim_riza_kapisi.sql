-- G45 Faz 3 Görev 3 (K-G45-13) — özel eğitim işareti çocuk formundan
-- düzenlenebiliyor + sağlık verisi rızası kapısı.
--
-- Taban migration (zorunlu doğrulama komutu, rapor bunu AYNEN taşır):
--   grep -ln "function public.upsert_child_with_guardians" supabase/migrations/*.sql
-- DOKUZ dosya bulundu; damgası EN BÜYÜK olan (ve dizindeki 9 tanımın
-- TAMAMI arasında da en büyük) **20260903200000_g45_faz1_final_
-- duzeltmeler.sql** taban alındı (20260905100000_g45_veli_duzeltme_notu.sql
-- bu fonksiyonu YENİDEN TANIMLAMADI — yalnız get_guardian_documents'ı
-- değiştirdi, Görev 2 raporu). Damga dizindeki en büyük damgadan
-- (20260905100000) büyük.
--
-- GERİ ALMA: upsert_child_with_guardians'ı 20260903200000_g45_faz1_final_
-- duzeltmeler.sql:33-513 gövdesini AYNEN yeniden çalıştırarak eski hâline
-- döndür (bu migrationun eklediği İKİ kapı de kalkar: INSERT dalındaki
-- koşulsuz `riza_yok` reddi VE UPDATE dalındaki geçiş-tabanlı rıza kontrolü;
-- Faz 1'in "anahtar yoksa KORU" davranışı BUNLARIN hiçbirine bağlı DEĞİLDİR,
-- GERİ ALMADAN ETKİLENMEZ).
--
-- ════════════════════════════════════════════════════════════════════
-- K-G45-13 — `children.special_education` bugüne kadar YALNIZ kura
-- başvurusundan kesin kayda taşınıyordu (enroll_application). Kura dışı
-- doğrudan eklenen çocuklarda bu işaret HİÇ konulamıyordu — RAM raporu o
-- çocuklarda hiç istenmiyordu ve düzeltme yolu da yoktu (spec E6'nın
-- uygulanmamış yarısı). Kullanıcı kararı: alan çocuk formuna eklenir VE
-- sağlık verisi rızası kapısına bağlanır.
--
-- DÜZELTME TURU 2 (kontrolör kararı — Critical #1 + Important #2 bulguları):
-- İLK TASLAK (bu dosyanın önceki hâli) kapıyı YAZMA eylemine bağlıyordu
-- (`true` yazan HER çağrı rıza ister) ve YALNIZ UPDATE dalına ekliyordu.
-- İki gerçek hata çıkardı: (1) CREATE dalı HİÇ kapılanmamıştı — `child_id:
-- null` + `special_education:true` gönderen tek bir çağrı, hiçbir rıza
-- olmadan KVKK m.6 kapsamındaki işareti kaydediyordu (fail-closed'ın TAM
-- TERSİ). (2) Kapı YAZMA'ya bağlı olduğundan, `enroll_application`'ın rıza
-- taşımadan yazdığı (20260903180000:613-621) bir çocuk — yani
-- special_education=true + rıza YOK durumunda kesin kayda geçmiş bir çocuk —
-- İÇİN o formdan yapılan HERHANGİ bir düzenleme (istemci artık anahtarı HER
-- ZAMAN gönderdiğinden) `riza_yok`a çarpıyordu; kaydı fiilen KİLİTLİYORDU.
--
-- KONTROLÖR KARARI — kapı artık GEÇİŞE bağlı, yazmaya değil: rıza yalnız
-- işareti KOYMA eylemi (false/yok → true) için aranır, mevcut bir işareti
-- KORUMAK (true → true, anahtar yeniden true gönderilse bile) yeni bir
-- işleme kararı SAYILMAZ ve rıza istemez — aksi hâlde ilgisiz bir alan
-- düzenlemesi (telefon/sınıf/veli) veriyi düzeltilemez hâle getirirdi; bu
-- hukuki koruma değil, operasyonel hasar olurdu.
--
-- KAPININ TAM TANIMI (güncel):
--   - `false/yok → true` (İŞARETLEME, UPDATE dalı) → health_data açık
--     rızası ARANIR; yoksa `riza_yok` (saglik_rpc.sql'in riza kapısıyla,
--     20260805170000:192-204, AYNI fail-closed desen).
--   - `true → true` (DEĞİŞMEMİŞ, UPDATE dalı) → kapıdan MUAF — mevcut
--     değer `children.special_education`'dan okunup GEÇİŞ hesaplanır
--     (`not coalesce(mevcut,false) and v_special_education`); zaten true
--     ise rıza aranmaz, HERHANGİ bir alan düzenlemesi kilitlenmez.
--   - `→ false` (GERİ ALMA) → kapıdan HER ZAMAN MUAF.
--   - Anahtar HİÇ gönderilmemiş → kapıdan MUAF, mevcut değer KORUNUR (Faz
--     1'in C1 düzeltmesi, `v_child ? 'special_education'` dalı — BOZULMADI,
--     bu migration o dala HİÇ DOKUNMUYOR, yalnız "yaz" seçeneğinin önüne bir
--     ön koşul EKLİYOR).
--   - **CREATE + `true`** (INSERT dalı, YENİ) → KOŞULSUZ `riza_yok` — yeni
--     bir çocuğun consents.subject_id'si bu transaction'dan ÖNCE var
--     OLAMAZ (henüz atanmamış bir children.id'ye bağlı olamaz), bu yüzden
--     rıza asla bulunamaz; doğru akış çocuğu KAYDET → veli sağlık verisi
--     onayını VERSİN → SONRA işaretle (UPDATE dalı).
--
-- ⚠ Faz 2'nin SÜRÜM-DUYARLI kuralı (riza_bayat, manage-child-documents EF'i
-- — taranmış bir BELGENİN hangi hukuki metin sürümüyle onaylandığını
-- karşılaştırır) BURADA UYGULANMAZ: o kural TARANMIŞ BİR BELGE saklamak
-- içindi. `special_education` bir İŞARETTİR, belge değil — DB'de hiçbir
-- dosya/tarama saklanmıyor, yalnızca "rıza şu an açık mı" sorulur.
--
-- `granted` KOLONUNDAN OKUNMAZ: set_consent'in revoke yolu (20260804110000_
-- consents.sql:213-230) `granted`'ı ASLA false YAPMAZ — yalnızca
-- `revoked_at`'i doldurur. Açık/kapalı durum TEK kaynaktan (`revoked_at is
-- null`) okunur (consents_tek_acik_uq değişmezi zaten `granted=true`
-- OLMAYAN bir açık satırın hiç var olamayacağını garanti eder — grant yolu
-- HER ZAMAN `granted=true` yazar, `false` ile hiçbir satır YAZILMAZ).
-- ════════════════════════════════════════════════════════════════════

create or replace function public.upsert_child_with_guardians(p jsonb)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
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
  v_max_children int;
  v_child_count int;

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

  -- NOT (hakemlik düzeltmesi — bkz. rapor): aktif/trialing abonelik satırı
  -- HİÇ YOKSA (cancelled/past_due/hiç abonelik) sorgu 0 satır döndürür ve
  -- v_max_children NULL kalırdı — bu, "gerçek plan.max_children değeri
  -- NULL (enterprise=sınırsız)" durumuyla AYNI görünüyordu, yani limit
  -- kontrolü tamamen ATLANIYORDU (fail-open, teknik-mimari §6.3'ün "aktif
  -- abonelik var mı? (yok→402)" adımıyla ve kalıcı fail-closed dersiyle
  -- çelişiyordu). Düzeltme: PL/pgSQL'in FOUND özel değişkeni ile "satır
  -- hiç bulunamadı" ile "satır bulundu ama max_children sütunu NULL"
  -- ayrıştırılıyor — yalnız İKİNCİSİ sınırsız sayılıyor.
  if v_is_create then
    -- Aşama 13 Görev 10 — advisory lock (yarış penceresi sigortası, bkz.
    -- migration başlığındaki gerekçe). Limit kontrolünden VE abonelik
    -- sorgusundan ÖNCE alınır: her ikisi de aynı serileştirilmiş bölgenin
    -- parçası (abonelik satırı da teorik olarak eşzamanlı değişebilir).
    perform pg_advisory_xact_lock(hashtext(v_org::text || ':child-limit'));

    select pl.max_children into v_max_children
    from subscriptions s
    join plans pl on pl.code = s.plan_code
    where s.organization_id = v_org and s.status in ('active', 'trialing')
    limit 1;

    if not found then
      raise exception 'abonelik_yok';
    end if;

    if v_max_children is not null then
      select count(*) into v_child_count
      from children
      where organization_id = v_org and deleted_at is null and status = 'active';

      if v_child_count >= v_max_children then
        raise exception 'cocuk_limiti';
      end if;
    end if;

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
      special_education
    ) values (
      v_org, v_class_id, v_first, v_last, v_birth_date, v_gender, v_status, v_photo_consent,
      v_special_education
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
      class_id = v_class_id,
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
$$;

-- G22 Faz 2 (i) — G09 dersi: PUBLIC ile anon/authenticated AYRI grantee'dir,
-- biri revoke edilince diğeri silinmez — üçü de açıkça revoke edilir, sonra
-- yalnız authenticated/service_role'e grant edilir (20260813120000_g21_
-- sofor_rpc.sql:561-580 kalıbı AYNEN). Yeniden tanım grant'ları düşürmez
-- ama house-style açık yazımdır — mevcut satırlar (taban dosyadan) AYNEN
-- kopyalandı, GENİŞLETİLMEDİ (G40 — teknik-mimari.md §4.6).
revoke execute on function public.upsert_child_with_guardians(jsonb) from public;
revoke execute on function public.upsert_child_with_guardians(jsonb) from anon;
revoke execute on function public.upsert_child_with_guardians(jsonb) from authenticated;
grant  execute on function public.upsert_child_with_guardians(jsonb) to authenticated, service_role;
