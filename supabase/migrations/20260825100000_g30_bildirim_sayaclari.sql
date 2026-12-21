-- G30 Faz 2 — Kabuk bildirim zili: get_pending_counts(p_org, p_location)
-- SECURITY DEFINER RPC, rol-bazlı bekleyen-iş sayaçları. Kaynak: docs/plans/
-- 30-tema-v2.md "Faz 2" görev 1 + G30 Faz 2 görev kartı §1. Taslak kullanıcı
-- onayına sunuldu, 4 karar (2026-08-19) AŞAĞIDA işlendi. Kalıp kopyası:
-- 20260816120000_g24_uyari_rpc.sql:181-251 (cancel_attendance_alert — dört
-- kapı sırası + grant üçlü-revoke) — biçim kapısı İSTİSNASI aşağıda
-- gerekçelendirilir (typed-uuid parametre, jsonb-payload emsali değil).
--
-- ⚠ KART SAPMASI 1 (biçim kapısı) — cancel_attendance_alert `p jsonb`'den
-- `text` çıkarıp regex'le doğruluyor; bu RPC'nin imzası TYPED `uuid`
-- (p_org uuid, p_location uuid) olduğundan PostgreSQL bozuk bir UUID
-- literalini fonksiyon gövdesine ULAŞMADAN protokol seviyesinde reddeder —
-- regex adımı burada anlamsız. Gerçek emsal typed-uuid bir RPC:
-- get_finance_summary(uuid,date,date,uuid) (20260812170000_g20_kampus_
-- kirilim.sql:112-146) — orada da regex YOK, yalnız NULL kontrolü var. Bu
-- migration o emsali izler.
--
-- ⚠ KART SAPMASI 2 (teacher scope) — kart "class_memberships üzerinden"
-- diyor; ama absence_notices'in GERÇEK teacher RLS'i (20260806110000_
-- mazeret_sema.sql:116-120) `current_teacher_child_ids()` kullanıyor
-- (class_teachers tablosu türevi). "Mevcut RLS'in öğretmene açtığı
-- kapsamın aynısı" ifadesine sadık kalmak için BU fonksiyon kullanıldı,
-- class_memberships DEĞİL (o, G23 bülten görünürlüğü için ayrı bir
-- mekanizma — absence_notices/attendance_alerts RLS'i onu okumuyor).
--
-- KULLANICI KARARI 1 (2026-08-19) — teacher `uyari` sayacı KALIR: taslakta
-- SECURITY DEFINER ile current_teacher_child_ids() scoped hesaplanan sayaç
-- AYNEN korunur (attendance_alerts RLS'i teacher'a kapalı olsa da — RLS
-- ATLANIR, SECURITY DEFINER — bu BİLİNÇLİ bir onaylı sapmadır, RLS'i
-- yansıtma zorunluluğu YOK). Faz 2 UI'ında (notification-bell.tsx) bu
-- satırın derin bağlantısı `/attendance/alerts`'e DEĞİL, teacher'ın
-- ERİŞEBİLDİĞİ `/attendance`'a gider (permissions.ts:19 `attendance.take`
-- = owner/admin/teacher; `/attendance/alerts` `attendance.alerts` = yalnız
-- owner/admin, permissions.ts:170) — gerekçe UI dosyasında AYRICA yazılır.
--
-- KULLANICI KARARI 2 (2026-08-19) — `bekleyen_onay` (parent) KABUL edildi:
-- kvkk-karti.tsx (features/parent-portal/components/kvkk-karti.tsx:96-101
-- rizaDurumuHesapla) mantığı AYNEN SQL'e taşındı — 3 sabit consent_type ×
-- velinin aktif çocukları, 'verildi' (granted+revoked_at null) OLMAYAN her
-- (çocuk,tip) çifti bekleyen sayılır.
--
-- KULLANICI KARARI 3 (2026-08-19) — KAPI 4'e SIKI KAMPÜS KAPISI eklendi:
-- p_location doluysa org+aktif kontrolüne EK olarak, v_role parent
-- DEĞİLSE current_location_ids(p_org) ÜYELİK doğrulaması de yapılır
-- (get_finance_summary:142-146 emsali) — sağlanmazsa gecersiz_girdi. Parent
-- MUAF: current_location_ids() parent'ı BİLEREK boş küme döndürür
-- (20260811100000_g20_lokasyon_temel.sql:150-154, "veli hiçbir şey
-- GÖREMEZ hale gelir" tasarım notu) — bu fonksiyonu parent dalına
-- uygulamak taslağın kendi "açık soru"suydu, kullanıcı onayı BU İSTİSNAYLA
-- geldi. owner zaten current_location_ids'te TÜM lokasyonları aldığından bu
-- kapı ona pratikte etki etmez; admin/teacher/accounting İÇİN gerçek bir
-- daraltmadır (G09 hassasiyeti — aggregate SAYI da olsa başka bir kampüsün
-- verisi sızmasın).
--
-- GERİ ALMA (ters sırada):
--   drop function if exists public.get_pending_counts(uuid, uuid);

create or replace function public.get_pending_counts(p_org uuid, p_location uuid default null)
returns jsonb
language plpgsql
stable                                    -- okuma-yalnız DEFINER emsali
                                           -- (get_finance_summary/get_stale_
                                           -- consents/unread_summary/bulletin_
                                           -- unread_summary hepsi `stable`;
                                           -- kopya kaynağı cancel_attendance_
                                           -- alert bir YAZICI olduğundan bu
                                           -- niteleyiciyi taşımıyordu).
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
begin
  -- KAPI 1: biçim. Yalnız NULL kontrolü — gerekçe dosya başında (SAPMA 1).
  if p_org is null then
    raise exception 'gecersiz_girdi';
  end if;

  -- KAPI 2: rol. role_can(...) İZİN ANAHTARI KULLANILMAZ (kart AYNEN) —
  -- dönen içerik aşağıda rol dallarına göre şekillenir, permissions.ts'e
  -- yeni anahtar EKLENMEZ.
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

  -- KAPI 4: girdi — p_location doluysa bu org'a ait VE aktif olmalı,
  -- KARAR 3 gereği parent DIŞINDA current_location_ids(p_org) ÜYELİK
  -- doğrulaması da eklenir (gerekçe dosya başında).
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
  -- organization_id = p_org ELLE eklenir (G09 kök nedeni: atlanan tek
  -- koşul org sızıntısıdır — kart notu AYNEN).
  -- ══════════════════════════════════════════════════════════════════

  if v_role in ('owner', 'admin') then
    -- mazeret — absence_notices HAS location_id (20260812100000_g20_
    -- lokasyon_kolonlar.sql A1 listesi #17, Katman A).
    select count(*) into v_mazeret
    from absence_notices a
    where a.organization_id = p_org
      and a.status = 'pending'
      and (p_location is null or a.location_id = p_location);

    -- izin — staff_leaves Katman B (20260812100000 A1 listesi), location_id
    -- YOK → p_location BU SAYACI ASLA daraltmaz.
    select count(*) into v_izin
    from staff_leaves s
    where s.organization_id = p_org
      and s.status = 'pending';

    -- uyari — attendance_alerts, location_id YOK (20260816100000_g24_
    -- uyari_sema.sql:185-186 şema yorumu: "location_id kolonu EKLENMEZ,
    -- Katman B duruşu") → p_location BU SAYACI ASLA daraltmaz.
    select count(*) into v_uyari
    from attendance_alerts al
    where al.organization_id = p_org
      and al.durum = 'bekliyor';

    -- geciken_fatura — v_dashboard_stats.overdue_invoices İLE AYNI tanım
    -- (20260801120000_dashboard_view_v2.sql:54-56), sayı VIEW'DEN
    -- OKUNMAZ, mantık KOPYALANIR (kart talimatı). invoices HAS location_id
    -- (Katman A #13).
    select count(*) into v_geciken_fatura
    from invoices i
    where i.organization_id = p_org
      and i.status = 'overdue'
      and i.deleted_at is null
      and (p_location is null or i.location_id = p_location);

    -- bayat_riza — get_stale_consents(p_organization_id) sorgusu TABAN
    -- ALINDI (20260819140000_g26_riza_ui_rpc.sql:94-128), RPC RPC'yi
    -- ÇAĞIRMAK YERİNE aynı koşul İNLINE yazıldı (org.admin rol kapısı
    -- burada TEKRARLANMAZ — KAPI 2 zaten yetkiyi kapadı). consents'te
    -- location_id YOK → p_location BU SAYACI ASLA daraltmaz.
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

    return jsonb_build_object(
      'mazeret', v_mazeret, 'izin', v_izin, 'uyari', v_uyari,
      'geciken_fatura', v_geciken_fatura, 'bayat_riza', v_bayat_riza
    );

  elsif v_role = 'teacher' then
    -- mazeret — absence_notices_teacher_select İLE AYNI kapsam
    -- (20260806110000:116-120): current_teacher_child_ids() (class_
    -- teachers türevi — kart "class_memberships" DEDİ, SAPMA 2, gerçek
    -- RLS bu fonksiyonu kullanıyor).
    select count(*) into v_mazeret
    from absence_notices a
    where a.organization_id = p_org
      and a.status = 'pending'
      and a.child_id in (select public.current_teacher_child_ids())
      and (p_location is null or a.location_id = p_location);

    -- uyari — KARAR 1 (2026-08-19): attendance_alerts RLS'i teacher'a
    -- KAPALI olsa da (role_can('teacher','attendance.alerts')=false) sayaç
    -- KALIR — current_teacher_child_ids() ile SCOPED hesaplanır. UI'daki
    -- derin bağlantı `/attendance/alerts` DEĞİL, teacher-erişimli
    -- `/attendance`'a gider (notification-bell.tsx gerekçesi).
    select count(*) into v_uyari
    from attendance_alerts al
    where al.organization_id = p_org
      and al.durum = 'bekliyor'
      and al.child_id in (select public.current_teacher_child_ids());

    return jsonb_build_object('mazeret', v_mazeret, 'uyari', v_uyari);

  elsif v_role = 'accounting' then
    select count(*) into v_geciken_fatura
    from invoices i
    where i.organization_id = p_org
      and i.status = 'overdue'
      and i.deleted_at is null
      and (p_location is null or i.location_id = p_location);

    return jsonb_build_object('geciken_fatura', v_geciken_fatura);

  elsif v_role = 'parent' then
    -- okunmamis_mesaj — unread_summary'nin parent dalı İNLINE (20260805
    -- 104000:160-171), skaler TOPLAM olarak. message_threads'te
    -- location_id YOK.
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

    -- okunmamis_bulten — bulletin_unread_summary GÖVDESİ İNLINE
    -- (20260815130000:636-646). daily_bulletins HAS location_id.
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

    -- bekleyen_onay — KARAR 2 (2026-08-19) KABUL: kvkk-karti.tsx'in
    -- (features/parent-portal/components/kvkk-karti.tsx:96-101)
    -- rizaDurumuHesapla mantığı — 3 sabit consent_type × velinin aktif
    -- çocukları, 'verildi' (granted+revoked_at null) OLMAYAN her
    -- (çocuk,tip) çifti "bekleyen onay" sayılır. consents'te location_id
    -- YOK → p_location BU SAYACI ASLA daraltmaz.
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

    return jsonb_build_object(
      'okunmamis_mesaj', v_okunmamis_mesaj,
      'okunmamis_bulten', v_okunmamis_bulten,
      'bekleyen_onay', v_bekleyen_onay
    );
  end if;

  -- Savunma amaçlı — organization_members.role'de DB-seviyesi CHECK YOK
  -- (yalnız yorum: "owner | admin | teacher | parent", 20260727214711:40);
  -- beklenmeyen bir rol string'i gelirse hata FIRLATMAZ, boş nesne döner
  -- (unread_summary'nin "owner/admin/diğer: hiçbir satır dönmez" ilkesiyle
  -- AYNI fail-closed duruş).
  return '{}'::jsonb;
end;
$$;

-- Yetkiler — üçlü-revoke kalıbı (20260816120000:640-643 AYNEN).
-- service_role EKLENMEZ (bu RPC'yi hiçbir Edge Function ÇAĞIRMAZ).
revoke execute on function public.get_pending_counts(uuid, uuid) from public;
revoke execute on function public.get_pending_counts(uuid, uuid) from anon;
revoke execute on function public.get_pending_counts(uuid, uuid) from authenticated;
grant  execute on function public.get_pending_counts(uuid, uuid) to authenticated;
