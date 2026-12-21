-- G45 Faz 1 Görev 7 — eksik evrak zil sayacı ve kesin kayıt bağı (spec §4.4,
-- §8, kararlar E4/E6, KK6).
--
-- Kontrolör talimatı (Ruling R11): brief bu migration için 20260903150000
-- damgasını öneriyordu ama o damga Görev 5 tarafından KULLANILDI
-- (20260903150000_g45_veli_okuma_rpc.sql) ve sonrasında iki düzeltme
-- migration'ı daha eklendi (20260903160000, 20260903170000). Bu migration'ın
-- damgası bu yüzden dizindeki EN BÜYÜK damgadan (20260903170000) büyük
-- 20260903180000'dir.
--
-- Üç `create or replace`:
--   1) get_pending_counts — TABAN 20260828210000_g38_oturum_rpc.sql:648-879
--      (dizindeki EN GÜNCEL tanım — G38'in 9-anahtar sürümü). owner/admin,
--      teacher ve parent dallarına `eksik_evrak` anahtarı eklendi. Sayaç
--      ifadesi Görev 4'ün düzeltilmiş uyum gövdesindeki (20260903140000_
--      g45_uyum_duzeltme.sql:94-116, KK6 — "hucre"/"hesap" CTE'lerinin
--      gerekli/eksik tanımı) BİREBİR mantıksal kopyasıdır — DEFINER içinden
--      DEFINER çağrılmaz kuralı gereği CTE'ler yerine tek WHERE ifadesine
--      düzleştirilerek kopyalanmıştır (repo kalıbı). İmza DEĞİŞMEDİ.
--   2) enroll_application — TABAN 20260829170000_g41_kayit_rpc.sql:817-1157
--      (dizindeki TEK tanım). `children` INSERT'üne `special_education`
--      eklendi (applications.special_education → children.special_education,
--      E6). `v_application applications%rowtype` zaten special_education
--      kolonunu taşıyor — declare değişikliği YOK.
--   3) upsert_child_with_guardians — TABAN 20260819110000_g26_riza_rpc.sql:
--      338-787 (dizindeki TEK tanım). Çocuk payload'ının gerçek yolu
--      `p->'child'` (declare: `v_child jsonb := coalesce(p->'child',
--      '{}'::jsonb);`, satır 347) — brief'in varsayımı doğrulandı. Yeni
--      `v_special_education` değişkeni `v_child->>'special_education'`den
--      okunur ve hem CREATE hem UPDATE dalının children insert/update
--      listesine eklenir.
--
-- GERİ ALMA (üç fonksiyonu ÖNCEKİ tanımlarına döndürmek için, sırasıyla —
-- ACL üçlü revoke/grant AYNI kalır, `create or replace` mevcut ACL'i bozmaz):
--   1) get_pending_counts: 20260828210000_g38_oturum_rpc.sql:648-879
--      gövdesini AYNEN yeniden çalıştır (v_eksik_evrak yok, `eksik_evrak`
--      anahtarı owner/admin·teacher·parent dallarında yok).
--   2) enroll_application: 20260829170000_g41_kayit_rpc.sql:817-1157
--      gövdesini AYNEN yeniden çalıştır (children INSERT'ünde
--      special_education kolonu yok).
--   3) upsert_child_with_guardians: 20260819110000_g26_riza_rpc.sql:338-787
--      gövdesini AYNEN yeniden çalıştır (v_special_education değişkeni yok,
--      children insert/update'inde special_education yok).

-- ════════════════════════════════════════════════════════════════════
-- 1. get_pending_counts — eksik_evrak (owner/admin, teacher, parent).
-- ════════════════════════════════════════════════════════════════════

create or replace function public.get_pending_counts(p_org uuid, p_location uuid default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_role text;
  v_mazeret int;
  v_izin int;
  v_uyari int;
  v_geciken_fatura int;
  v_bayat_riza int;
  v_okunmamis_mesaj int;
  v_okunmamis_bulten int;
  v_bekleyen_onay int;
  v_dekont int;
  v_on_kayit int;
  v_destek_yaniti int;
  v_destek_yazma_onayi int;
  v_eksik_evrak int;
begin
  -- KAPI 1: biçim. Yalnız NULL kontrolü.
  if p_org is null then
    raise exception 'gecersiz_girdi';
  end if;

  -- KAPI 2: rol.
  v_role := coalesce(public.current_role(p_org), '');
  if v_role = '' then
    raise exception 'yetkisiz';
  end if;

  -- KAPI 3: abonelik.
  if not exists (
    select 1 from subscriptions s
    where s.organization_id = p_org and s.status in ('active', 'trialing')
  ) then
    raise exception 'abonelik_yok';
  end if;

  -- KAPI 4: girdi — p_location doluysa bu org'a ait VE aktif olmalı, parent
  -- DIŞINDA current_location_ids(p_org) üyelik doğrulaması da eklenir.
  if p_location is not null then
    if not exists (
      select 1 from locations l
      where l.id = p_location and l.organization_id = p_org and l.is_active
    ) then
      raise exception 'gecersiz_girdi';
    end if;
    if v_role <> 'parent' and p_location not in (select public.current_location_ids(p_org)) then
      raise exception 'gecersiz_girdi';
    end if;
  end if;

  -- ══════════════════════════════════════════════════════════════════
  -- Rol dalları. `security definer` RLS'i ATLAR → HER sorguya
  -- organization_id = p_org ELLE eklenir.
  -- ══════════════════════════════════════════════════════════════════

  if v_role in ('owner', 'admin') then
    select count(*) into v_mazeret
    from absence_notices a
    where a.organization_id = p_org
      and a.status = 'pending'
      and (p_location is null or a.location_id = p_location);

    select count(*) into v_izin
    from staff_leaves s
    where s.organization_id = p_org
      and s.status = 'pending';

    select count(*) into v_uyari
    from attendance_alerts al
    where al.organization_id = p_org
      and al.durum = 'bekliyor';

    select count(*) into v_geciken_fatura
    from invoices i
    where i.organization_id = p_org
      and i.status = 'overdue'
      and i.deleted_at is null
      and (p_location is null or i.location_id = p_location);

    select count(*) into v_bayat_riza
    from consents c
    left join lateral (
      select lt.surum from legal_texts lt
      where lt.organization_id = c.organization_id and lt.consent_type = c.consent_type
      order by lt.yayinlandi_at desc, lt.id desc
      limit 1
    ) a on true
    where c.organization_id = p_org
      and c.granted = true
      and c.revoked_at is null
      and a.surum is not null
      and c.text_version is distinct from a.surum
      and (
        (c.subject_type = 'child'
          and exists (select 1 from children ch
                      where ch.id = c.subject_id and ch.organization_id = c.organization_id
                        and ch.deleted_at is null))
        or
        (c.subject_type = 'guardian'
          and exists (select 1 from guardians g
                      where g.id = c.subject_id and g.organization_id = c.organization_id
                        and g.deleted_at is null))
      );

    select count(*) into v_dekont
    from payment_receipts r
    where r.organization_id = p_org and r.status = 'bekliyor' and r.deleted_at is null
      and (p_location is null or r.location_id = p_location);

    -- on_kayit — G30 Faz 5/C: bekleyen (status='yeni') ön-kayıt başvurusu
    -- sayısı. prereg_submissions'ta location_id YOK (dosya başı yorumu) →
    -- p_location BU SAYACI ASLA daraltmaz.
    select count(*) into v_on_kayit
    from prereg_submissions ps
    where ps.organization_id = p_org and ps.status = 'yeni' and ps.deleted_at is null;

    -- destek_yaniti — G37 Task 2: platform yanıtlamış (answered) ve okul henüz
    -- okumamış talep sayısı. support_tickets'ta location_id YOK → p_location
    -- bu sayacı ASLA daraltmaz (on_kayit ile aynı ilke).
    select count(*) into v_destek_yaniti
    from support_tickets t
    where t.organization_id = p_org and t.status = 'answered'
      and t.last_message_at > coalesce(t.school_last_read_at, '-infinity');

    -- destek_yazma_onayi — G38 Task 4: bu okulda KARAR BEKLEYEN destek oturumu
    -- yazma isteği sayısı (write_requested and write_decision is null and AKTİF).
    -- support_sessions'ta location_id YOK → p_location bu sayacı daraltmaz.
    select count(*) into v_destek_yazma_onayi
    from support_sessions s
    where s.organization_id = p_org and s.write_requested
      and s.write_decision is null and s.ended_at is null
      and s.expires_at > now();

    -- eksik_evrak — G45 Görev 7 (KK6): en az bir gerekli belgesi eksik olan
    -- ÇOCUK sayısı (belge sayısı değil). İfade, get_document_compliance'ın
    -- (20260903140000_g45_uyum_duzeltme.sql) "hucre"/"hesap" CTE'lerindeki
    -- gerekli/eksik tanımının BİREBİR mantıksal kopyasıdır — assert 19 bu
    -- pariteyi kilitler. owner/admin: current_location_ids(p_org) + p_location
    -- süzgeci (roster CTE'yle AYNI).
    select count(distinct r.id) into v_eksik_evrak
    from (
      select c.id, c.enrollment_date, c.special_education
      from children c
      where c.organization_id = p_org
        and c.deleted_at is null
        and c.status in ('active','on_leave')
        and c.location_id in (select public.current_location_ids(p_org))
        and (p_location is null or c.location_id = p_location)
    ) r
    join document_catalog dc on dc.organization_id = p_org and dc.aktif
    left join child_documents cd
      on cd.organization_id = p_org and cd.child_id = r.id and cd.doc_type = dc.doc_type
    where (dc.zorunluluk = 'zorunlu'
           or (dc.zorunluluk = 'kosullu' and dc.kosul = 'ozel_egitim' and r.special_education))
      and (coalesce(cd.durum,'bekleniyor') not in ('teslim_edildi','onaylandi')
           or (dc.yenileme = 'yillik' and cd.donem is not null and cd.donem < public.aktif_egitim_yili()));

    return jsonb_build_object(
      'mazeret', v_mazeret, 'izin', v_izin, 'uyari', v_uyari,
      'geciken_fatura', v_geciken_fatura, 'bayat_riza', v_bayat_riza,
      'dekont', v_dekont, 'on_kayit', v_on_kayit, 'destek_yaniti', v_destek_yaniti,
      'destek_yazma_onayi', v_destek_yazma_onayi, 'eksik_evrak', v_eksik_evrak
    );

  elsif v_role = 'teacher' then
    select count(*) into v_mazeret
    from absence_notices a
    where a.organization_id = p_org
      and a.status = 'pending'
      and a.child_id in (select public.current_teacher_child_ids())
      and (p_location is null or a.location_id = p_location);

    select count(*) into v_uyari
    from attendance_alerts al
    where al.organization_id = p_org
      and al.durum = 'bekliyor'
      and al.child_id in (select public.current_teacher_child_ids());

    -- eksik_evrak — teacher: owner/admin İLE AYNI r alt sorgusu + current_
    -- teacher_child_ids() daraltması (roster CTE'nin `v_role='teacher'`
    -- dalıyla AYNI kalıp).
    select count(distinct r.id) into v_eksik_evrak
    from (
      select c.id, c.enrollment_date, c.special_education
      from children c
      where c.organization_id = p_org
        and c.deleted_at is null
        and c.status in ('active','on_leave')
        and c.location_id in (select public.current_location_ids(p_org))
        and (p_location is null or c.location_id = p_location)
        and c.id in (select public.current_teacher_child_ids())
    ) r
    join document_catalog dc on dc.organization_id = p_org and dc.aktif
    left join child_documents cd
      on cd.organization_id = p_org and cd.child_id = r.id and cd.doc_type = dc.doc_type
    where (dc.zorunluluk = 'zorunlu'
           or (dc.zorunluluk = 'kosullu' and dc.kosul = 'ozel_egitim' and r.special_education))
      and (coalesce(cd.durum,'bekleniyor') not in ('teslim_edildi','onaylandi')
           or (dc.yenileme = 'yillik' and cd.donem is not null and cd.donem < public.aktif_egitim_yili()));

    -- G30 5/C: on_kayit sayacı teacher dalına EKLENMEZ (kart AYNEN —
    -- lottery.manage owner/admin dışını hiç kapsamıyor).
    return jsonb_build_object('mazeret', v_mazeret, 'uyari', v_uyari, 'eksik_evrak', v_eksik_evrak);

  elsif v_role = 'accounting' then
    select count(*) into v_geciken_fatura
    from invoices i
    where i.organization_id = p_org
      and i.status = 'overdue'
      and i.deleted_at is null
      and (p_location is null or i.location_id = p_location);

    select count(*) into v_dekont
    from payment_receipts r
    where r.organization_id = p_org and r.status = 'bekliyor' and r.deleted_at is null
      and (p_location is null or r.location_id = p_location);

    -- G30 5/C: on_kayit sayacı accounting dalına EKLENMEZ (kart AYNEN).
    return jsonb_build_object('geciken_fatura', v_geciken_fatura, 'dekont', v_dekont);

  elsif v_role = 'parent' then
    select coalesce(sum(cnt), 0) into v_okunmamis_mesaj
    from (
      select count(m.id) filter (
        where m.sender_role = 'teacher'
          and m.created_at > coalesce(t.parent_last_read_at, '-infinity')
      ) as cnt
      from message_threads t
      join messages m on m.thread_id = t.id
      where t.organization_id = p_org
        and t.child_id in (select public.current_guardian_child_ids())
      group by t.id
    ) x;

    select count(*) into v_okunmamis_bulten
    from daily_bulletins b
    where b.organization_id = p_org
      and b.status = 'published'
      and public.guardian_sees_class_on(b.class_id, b.bulletin_date)
      and (p_location is null or b.location_id = p_location)
      and not exists (
        select 1 from bulletin_reads r
        where r.bulletin_id = b.id and r.guardian_user_id = auth.uid()
      );

    select count(*) into v_bekleyen_onay
    from children ch
    cross join (values ('photo'),('health_data'),('kvkk_aydinlatma')) as ct(consent_type)
    where ch.organization_id = p_org
      and ch.deleted_at is null
      and ch.id in (select public.current_guardian_child_ids())
      and not exists (
        select 1 from consents c
        where c.organization_id = p_org
          and c.subject_type = 'child'
          and c.subject_id = ch.id
          and c.consent_type = ct.consent_type
          and c.granted
          and c.revoked_at is null
      );

    -- eksik_evrak — parent: v_bekleyen_onay'ın (yukarıda) AYNI kalıbı — veli
    -- lokasyon üyesi DEĞİLDİR (current_location_ids(p_org) veli için HER ZAMAN
    -- boş küme döner, 20260811100000_g20_lokasyon_temel.sql:165-182 — rol
    -- listesinde 'parent' yok), bu yüzden current_location_ids SÜZGECİ
    -- UYGULANMAZ; p_location süzgeci de (v_bekleyen_onay ile AYNI ilke)
    -- uygulanmaz — veli kendi çocuğunun kaydına lokasyon bağımsız erişir.
    select count(distinct r.id) into v_eksik_evrak
    from (
      select c.id, c.enrollment_date, c.special_education
      from children c
      where c.organization_id = p_org
        and c.deleted_at is null
        and c.status in ('active','on_leave')
        and c.id in (select public.current_guardian_child_ids())
    ) r
    join document_catalog dc on dc.organization_id = p_org and dc.aktif
    left join child_documents cd
      on cd.organization_id = p_org and cd.child_id = r.id and cd.doc_type = dc.doc_type
    where (dc.zorunluluk = 'zorunlu'
           or (dc.zorunluluk = 'kosullu' and dc.kosul = 'ozel_egitim' and r.special_education))
      and (coalesce(cd.durum,'bekleniyor') not in ('teslim_edildi','onaylandi')
           or (dc.yenileme = 'yillik' and cd.donem is not null and cd.donem < public.aktif_egitim_yili()));

    -- G30 5/C: on_kayit sayacı parent dalına EKLENMEZ (veli kendi başvurusunu
    -- takip-kodu sorgulama yolu OLMADAN görmez — K-C3, ayrı bir konudur).
    return jsonb_build_object(
      'okunmamis_mesaj', v_okunmamis_mesaj,
      'okunmamis_bulten', v_okunmamis_bulten,
      'bekleyen_onay', v_bekleyen_onay,
      'eksik_evrak', v_eksik_evrak
    );
  end if;

  return '{}'::jsonb;
end;
$$;

revoke execute on function public.get_pending_counts(uuid, uuid) from public;
revoke execute on function public.get_pending_counts(uuid, uuid) from anon;
revoke execute on function public.get_pending_counts(uuid, uuid) from authenticated;
grant  execute on function public.get_pending_counts(uuid, uuid) to authenticated;

-- ════════════════════════════════════════════════════════════════════
-- 2. enroll_application — special_education kesin kayda taşınır (E6).
-- ════════════════════════════════════════════════════════════════════

create or replace function public.enroll_application(p jsonb)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org uuid;
  v_application_id uuid;
  v_class_id uuid;
  v_application applications%rowtype;
  v_lottery lotteries%rowtype;
  v_lottery_status text;
  v_max_children int;
  v_child_count int;
  v_child_id uuid;
  v_guardian_phone_norm text;
  v_guardian_id uuid;

  -- G26 Bölüm 4 Görev 3 (D6) — onay taşıma döngüsünün yerel değişkenleri.
  v_text_version text;
  v_tip text;
  v_flag boolean;
  v_consent_id uuid;

  -- G41 Görev 10 (§5.9) — sınıf kaynağı + kapasite.
  v_is_v1 boolean;
  v_atanan_class_id uuid;
  v_effective_class_id uuid;
  v_deviation_note text;
  v_deviation boolean := false;
  v_class_capacity_max int;
  v_class_capacity int;
  v_effective_cap int;
  v_bekleyen int;
  v_kayitli int;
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
  if not public.role_can(coalesce(public.current_role(v_org), ''), 'lottery.manage') then
    raise exception 'yetkisiz';
  end if;

  -- ── Kapı 2: abonelik_yok ─────────────────────────────────────────────
  if not exists (
    select 1 from subscriptions
    where organization_id = v_org and status in ('active','trialing')
  ) then
    raise exception 'abonelik_yok';
  end if;

  -- ── Kapı 3: ozellik_yok ──────────────────────────────────────────────
  if not public.effective_feature(v_org, 'lottery') then
    raise exception 'ozellik_yok';
  end if;

  -- ── Alan ayrıştırma (üç kapıdan SONRA) ──────────────────────────────
  -- G41 Görev 10: class_id ARTIK OPSİYONEL (§5.9 coalesce zinciri) —
  -- yalnız application_id zorunlu; class_id'nin ZORUNLULUĞU v1/v2 ayrımına
  -- göre AŞAĞIDA (lottery.criteria okunduktan sonra) denetlenir.
  begin
    v_application_id := (p->>'application_id')::uuid;
    v_class_id := nullif(p->>'class_id', '')::uuid;
  exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;

  if v_application_id is null then
    raise exception 'gecersiz_girdi';
  end if;

  select * into v_application from applications
  where id = v_application_id and organization_id = v_org
  for update;

  if not found then
    raise exception 'basvuru_bulunamadi';
  end if;

  if v_application.status <> 'placed' then
    if v_application.status = 'enrolled' then
      raise exception 'zaten_kayitli';
    else
      raise exception 'gecersiz_durum';
    end if;
  end if;

  -- ── Görev 9 devri (§5.7 son cümle) — withdrawn_after_lock=true VE HÂLÂ
  --    'placed' bir aday (çekiliş bu bayrağı BİLMEDEN yine de yerleştirmiş)
  --    enroll'a KAPALIDIR — `gecersiz_durum`. TASARIM KARARI (Postgres
  --    STATEMENT ATOMİKLİĞİ kısıtı — ampirik doğrulandı, bkz. rapor):
  --    "önce yaz, sonra AYNI çağrıda hata fırlat" burada ÇALIŞMAZ — bir
  --    plpgsql fonksiyonu istisna fırlattığında o TEK statement'ın YAPTIĞI
  --    HER ŞEY (iç içe `perform` çağrıları DAHİL, hatta yakalanıp yeniden
  --    fırlatılan bir alt-blok bile) GERİ ALINIR; `g41_bosalma_tazele`'yi
  --    burada çağırıp ardından `gecersiz_durum` fırlatmak yazdığı `vacated`
  --    satırını da SESSİZCE siler (autonomous transaction/dblink YOK, bu
  --    depoda hiç kullanılmıyor). Bu yüzden BURADA yardımcı ÇAĞRILMAZ —
  --    yalnız `promote_reserve` çağırır (BAŞARIYLA TAMAMLANDIĞINDA
  --    kalıcılaşır); bu adayın gerçek `vacated` kaydı ancak `promote_
  --    reserve` bir sonraki taramasında (bu lotteride herhangi bir terfi
  --    denemesinde) OLUŞUR — enroll o ana kadar HER ÇAĞRIDA aynı şekilde
  --    reddeder (idempotent, yan etkisiz).
  if v_application.withdrawn_after_lock then
    raise exception 'gecersiz_durum';
  end if;

  -- Kurası APPROVED mi: bu başvurunun `lottery_results` satırı üzerinden
  -- lotteries TAM SATIRI okunur (v2 criteria/lock_no için — §5.9).
  -- G41 Görev 10 düzeltmesi — `outcome='placed'` FİLTRESİ YOK: bir
  -- `promote_reserve` ile terfi eden adayın `lottery_results.outcome`u
  -- SONSUZA DEK 'reserve' kalır ("lottery_results DEĞİŞMEZ", §5.8) — bu
  -- filtre olsaydı HER terfi edilmiş adayın enroll'u yanlışlıkla
  -- `kura_onaysiz` verirdi (bir başvurunun `lottery_results` satırı, org
  -- başına EN FAZLA bir kurayla eşleşir — `unique(lottery_id,
  -- application_id)` + "dönem başına tek kura" değişmezi — filtresiz
  -- sorgu YİNE TEK doğru satırı bulur). NOT FOUND da fail-closed
  -- `kura_onaysiz`'e düşürülür (data-bütünlüğü savunması, G22/G26 AYNI
  -- ilke).
  select l.* into v_lottery
  from lottery_results lr
  join lotteries l on l.id = lr.lottery_id
  where lr.application_id = v_application_id
    and l.organization_id = v_org
  limit 1;

  -- D3 (düzeltme turu 1, kontrolör kararı) — `FOUND` global değişkenine
  -- güvenmek yerine (aradaki bir satır eklenirse SESSİZCE bozulabilir
  -- kırılgan bir bağımlılık) `v_lottery.id is null` ile DOĞRUDAN, kendi
  -- kendine yeten bir denetim.
  v_lottery_status := v_lottery.status;

  if v_lottery.id is null or v_lottery_status <> 'approved' then
    raise exception 'kura_onaysiz';
  end if;

  -- ── §5.9 sınıf kaynağı — v1/v2 ayrımı ────────────────────────────────
  -- "TK-B" idiomu (save_lottery'nin v1 salt-okunur denetimiyle AYNI ifade,
  -- 20260829140000_g41_tanim_rpc.sql:265): criteria.version <> '2' → v1.
  v_is_v1 := (v_lottery.criteria->>'version') is distinct from '2';

  if v_is_v1 then
    -- v1 salt-okunur uyum: class_id ZORUNLU (eski davranış AYNEN), rezervli
    -- kapasite denetimi ATLANIR (v1 lottery_results.class_id backfill'i
    -- NULL — §5.9 formülü v1 verisiyle ANLAMSIZ olurdu).
    if v_class_id is null then
      raise exception 'gecersiz_girdi';
    end if;
    v_effective_class_id := v_class_id;
  else
    v_atanan_class_id := public.g41_atanan_sinif(v_org, v_application_id);
    v_effective_class_id := coalesce(v_class_id, v_atanan_class_id);

    if v_effective_class_id is null then
      -- Savunmacı: approved+placed bir v2 başvurunun HİÇBİR atanmış sınıfı
      -- olmaması veri bütünlüğü ihlalidir (draw her placed için class_id
      -- garantiler, promote_reserve de garantiler).
      raise exception 'gecersiz_durum';
    end if;
  end if;

  -- Sınıf VARLIĞI, sapma notu ZORUNLULUĞUNDAN ÖNCE denetlenir (düzeltme —
  -- var olmayan bir sınıfa "neden sapıyorsun" diye gerekçe istemek anlamsız;
  -- 18_kura_islem.sql:309-314 bu SIRAYA göre yazılmıştı — v1'den kalan bu
  -- test v2'de de AYNI sırayla doğru sonucu (sinif_bulunamadi) vermeli).
  if not exists (
    select 1 from classes where id = v_effective_class_id and organization_id = v_org and deleted_at is null
  ) then
    raise exception 'sinif_bulunamadi';
  end if;

  -- O2 (düzeltme turu 1, kontrolör kararı) — `v_atanan_class_id IS NULL`
  -- (savunmacı: normalde ulaşılmaz ama v_effective_class_id yine de
  -- v_class_id'den dolu olabilir) İKEN de p.class_id verilmesi bir
  -- SAPMADIR — "eşit mi" karşılaştırması NULL ile ANLAMSIZ, ama "bilinen
  -- BİR varsayılan YOK, personel yine de AÇIKÇA bir sınıf seçti" durumu
  -- gerekçe+audit gerektirir (eskiden bu dal SESSİZCE sapma-sayılmıyordu).
  if not v_is_v1 and v_class_id is not null and (v_atanan_class_id is null or v_class_id <> v_atanan_class_id) then
    v_deviation_note := nullif(trim(coalesce(p->>'deviation_note', '')), '');
    if v_deviation_note is null or length(v_deviation_note) > 500 then
      raise exception 'gecersiz_girdi';
    end if;
    v_deviation := true;
  end if;

  -- G20 Faz 3b (U-A) — lokasyon kapısı: başvurunun lokasyonu çağıranın
  -- kümesinde olmalı (yeni çocuk bu lokasyona kaydedilecek).
  if v_application.location_id not in (select public.current_location_ids(v_org)) then
    raise exception 'yetkisiz';
  end if;

  -- Aşama 13 Görev 10 — advisory lock (§1'deki İLE AYNI anahtar/gerekçe):
  -- limit kontrolünden ÖNCE alınır, upsert_child_with_guardians'ın CREATE
  -- dalıyla AYNI kilit uzayını paylaşır (ortak anahtar iki fonksiyonu da
  -- birbirine karşı serileştirir).
  perform pg_advisory_xact_lock(hashtext(v_org::text || ':child-limit'));

  -- ── ÇOCUK LİMİTİ (upsert_child_with_guardians deseni AYNEN). ──────────
  select pl.max_children into v_max_children
  from subscriptions s
  join plans pl on pl.code = s.plan_code
  where s.organization_id = v_org and s.status in ('active','trialing')
  limit 1;

  if not found then
    raise exception 'abonelik_yok';
  end if;

  if v_max_children is not null then
    select count(*) into v_child_count
    from children
    where organization_id = v_org and deleted_at is null and status = 'active';

    if v_child_count >= v_max_children then
      raise exception 'limit_asildi';
    end if;
  end if;

  -- ── §5.9 REZERVLİ KAPASİTE (v2 YALNIZ) — "classes.capacity ilk kez
  --    burada zorlanır" (spec). Sınıf-bazlı advisory lock: aynı sınıfa
  --    yarışan iki enroll_application/promote_reserve çağrısı arasında
  --    kapasite sayımını serileştirir. ─────────────────────────────────
  if not v_is_v1 then
    perform pg_advisory_xact_lock(hashtext(v_org::text || ':class-cap:' || v_effective_class_id::text));

    v_class_capacity_max := coalesce((v_lottery.criteria->>'class_capacity_max')::int, 20); -- D1: fail-open kapandi (kritik alan eksikse spec varsayilani)
    select capacity into v_class_capacity from classes
    where id = v_effective_class_id and organization_id = v_org;
    v_effective_cap := least(coalesce(v_class_capacity, v_class_capacity_max), v_class_capacity_max);

    v_bekleyen := public.g41_sinif_bekleyen_atanmis(v_org, v_effective_class_id, v_application_id);
    v_kayitli := public.g41_sinif_kayitli_sayisi(v_org, v_effective_class_id);

    if v_kayitli + v_bekleyen + 1 > v_effective_cap then
      raise exception 'sinif_dolu' using detail = jsonb_build_object('bekleyen_atanmis', v_bekleyen)::text;
    end if;
  end if;

  -- G45 Görev 7 (E6): applications.special_education → children.
  -- special_education. `v_application applications%rowtype` kolonu zaten
  -- taşıyor (20260829100000_g41_basvuru_sema.sql — not null default false);
  -- coalesce savunmacı ikinci katman.
  insert into children (
    organization_id, class_id, first_name, last_name, birth_date, gender,
    enrollment_date, status, special_education
  ) values (
    v_org, v_effective_class_id, v_application.child_first_name, v_application.child_last_name,
    v_application.birth_date, v_application.gender, current_date, 'active',
    coalesce(v_application.special_education, false)
  )
  returning id into v_child_id;

  -- G22 Faz 2 — başvurudan veli çözümleme (AYNEN).
  if trim(coalesce(v_application.guardian_name, '')) <> ''
     and trim(coalesce(v_application.guardian_phone, '')) <> '' then
    v_guardian_phone_norm := regexp_replace(trim(v_application.guardian_phone), '\D', '', 'g');

    select id into v_guardian_id from guardians
    where organization_id = v_org and deleted_at is null
      and regexp_replace(phone, '\D', '', 'g') = v_guardian_phone_norm
    limit 1;

    if v_guardian_id is null then
      insert into guardians (organization_id, full_name, phone, email)
      values (
        v_org, trim(v_application.guardian_name), trim(v_application.guardian_phone),
        nullif(trim(coalesce(v_application.guardian_email, '')), '')
      )
      returning id into v_guardian_id;
    end if;

    insert into child_guardians (
      organization_id, child_id, guardian_id, relation, is_primary, is_legal_representative
    ) values (
      v_org, v_child_id, v_guardian_id, 'diger', true, true
    )
    on conflict (child_id, guardian_id) do nothing;
  end if;

  update applications set status = 'enrolled', child_id = v_child_id where id = v_application_id;

  -- G26 Bölüm 4 Görev 3 (D6) — başvuru anındaki onaylar `consents`e TAŞINIR
  -- (AYNEN — bkz. G26 orijinal yorumu, elle-senkron üçlü uyarısı korunur).
  foreach v_tip in array array['kvkk_aydinlatma','photo','health_data'] loop
    v_flag := case v_tip
                when 'kvkk_aydinlatma' then v_application.consent_kvkk_aydinlatma
                when 'photo'           then v_application.consent_photo
                else                        v_application.consent_health_data
              end;
    continue when not coalesce(v_flag, false);

    select lt.surum into v_text_version
    from legal_texts lt
    where lt.organization_id = v_org and lt.consent_type = v_tip
    order by lt.yayinlandi_at desc, lt.id desc
    limit 1;
    v_text_version := coalesce(v_text_version, 'v0-taslak');

    insert into consents (
      organization_id, subject_type, subject_id, consent_type, text_version,
      granted, granted_by, channel, granted_at, ip
    ) values (
      v_org, 'child', v_child_id, v_tip, v_text_version,
      true, auth.uid(), v_application.consent_channel,
      coalesce(v_application.consent_at, now()), null
    )
    returning id into v_consent_id;

    insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
    values (v_org, auth.uid(), 'consent.granted', 'consent', v_consent_id,
            jsonb_build_object('consent_type', v_tip, 'text_version', v_text_version,
                               'kaynak', 'enroll_application'));

    if v_tip = 'photo' then
      update children set photo_consent = true
       where id = v_child_id and organization_id = v_org;
    end if;
  end loop;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (v_org, auth.uid(), 'application.enrolled', 'application', v_application_id,
          jsonb_build_object('child_id', v_child_id, 'class_id', v_effective_class_id)
            || case when v_deviation
                 then jsonb_build_object('assigned_class_id', v_atanan_class_id, 'deviation', true)
                 else '{}'::jsonb end);

  -- Y2 (düzeltme turu 1, kontrolör kararı) — enroll BAŞARIYLA tamamlandığında
  -- (bu satıra ulaşıldıysa istisna yok demektir, v2 dalı — v1'de v_lottery
  -- criteria.version taşımaz ama lottery_id AYNIDIR, yardımcı zararsız
  -- no-op döner) AYNI kuradaki BAŞKA withdrawn_after_lock+placed adaylar da
  -- HEMEN uzlaştırılır — enroll'un KENDİ adayı için artık ÇAĞRILMAZ (bkz.
  -- karar f), ama bu BAŞARILI çağrı BAŞKA bir tembel-uzlaştırma fırsatıdır.
  perform public.g41_bosalma_tazele(v_org, v_lottery.id, auth.uid(), null);

  return v_child_id;
end;
$$;

revoke execute on function public.enroll_application(jsonb) from public;
revoke execute on function public.enroll_application(jsonb) from anon;
revoke execute on function public.enroll_application(jsonb) from authenticated;
grant  execute on function public.enroll_application(jsonb) to authenticated, service_role;

-- ════════════════════════════════════════════════════════════════════
-- 3. upsert_child_with_guardians — special_education düzenlenebilir alan.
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
    where s.organization_id = v_org and s.status in ('active','trialing')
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
    update children set
      class_id = v_class_id,
      first_name = v_first,
      last_name = v_last,
      birth_date = v_birth_date,
      gender = v_gender,
      status = v_status,
      photo_consent = v_photo_consent,
      special_education = v_special_education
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
-- ama house-style açık yazımdır — mevcut satırlar AYNEN kopyalanır.
revoke execute on function public.upsert_child_with_guardians(jsonb) from public;
revoke execute on function public.upsert_child_with_guardians(jsonb) from anon;
revoke execute on function public.upsert_child_with_guardians(jsonb) from authenticated;
grant  execute on function public.upsert_child_with_guardians(jsonb) to authenticated, service_role;
