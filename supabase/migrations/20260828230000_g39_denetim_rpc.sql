-- G39 Task 1 (docs/plans/39-denetim-kullanim.md) — platform-geneli denetim
-- görüntüleyicisinin veri katmanı. Spec:
-- docs/superpowers/specs/2026-08-26-platform-admin-panel-ap4-design.md §7.1.
--
-- İŞ LİSTESİ:
--   1. admin_audit_actions() — 19 anahtarlık KAPALI İZİN LİSTESİ (text[],
--      language sql IMMUTABLE). Tek doğru kaynak; TS aynası
--      packages/shared/src/audit-actions.ts `PLATFORM_AUDIT_ACTIONS`, kayma
--      bekçisi apps/web/tests/shared/platform-audit-actions.test.ts.
--   2. admin_list_audit(p jsonb) — DEFINER okuma RPC'si; get_audit_entries
--      (20260822120000_g26_erisim_log_ekran.sql) kalıbı.
--   3. İki indeks (izin listesi dalı + korelasyon dalı).
--   4. admin_list_org_audit DROP (emsal: 20260828140000_g36_upgrade_emeklilik.sql:1-10).
--
-- NEDEN admin_audit_actions()'ta `set search_path` YOK: SET yan tümcesi taşıyan
-- bir SQL fonksiyonu planlayıcı tarafından INLINE EDİLEMEZ. Inline edilmezse
-- `al.action = any(public.admin_audit_actions())` opak bir çağrı olarak kalır ve
-- audit_log_action_id_idx KULLANILAMAZ. Fonksiyon hiçbir tabloya/operatöre
-- dokunmaz (yalnız bir dizi literali döndürür), bu yüzden search_path saldırı
-- yüzeyi YOKTUR. DEFINER de DEĞİLDİR.
--
-- GERİ ALMA:
--   drop function if exists public.admin_list_audit(jsonb);
--   drop function if exists public.admin_audit_actions();
--   drop index if exists public.audit_log_action_id_idx;
--   drop index if exists public.support_sessions_admin_org_baslangic_idx;
--   -- admin_list_org_audit'i geri getirmek için
--   -- 20260828170000_g37_destek_admin_rpc.sql:395-441 bloğunu (create or replace
--   -- function + revoke/grant) AYNEN çalıştır.
--
-- NE YAPMADIĞI (bağlayıcı sınır — bu görevin KAPSAMI DIŞI):
--   * audit_log'a hiçbir yazma/silme YOK (yalnız SELECT).
--   * `audit_log_select` policy'si ve istemci rollerinin DB-seviyesi hakları
--     DEĞİŞTİRİLMEZ; daraltılan yalnız BU EKRANIN RPC kapısıdır.
--   * `audit_log (organization_id, id desc)` indeksi EKLENMEZ (§7.1): org-filtreli
--     dal mevcut (organization_id, created_at desc) bileşiğinden satır alır
--     (created_at ↔ id monotonluğu); ölçülmeden en sık yazılan tabloya üçüncü
--     indeks konmaz (§10 borç).
--   * `diff` ve `aktor_ad` DÖNDÜRÜLMEZ (§7.1 veri minimizasyonu — korelasyon
--     dalının child.*/health.* diff'leri ağ yanıtına bile inmez).
--   * `bulunamadi` kapısı YOKTUR (admin_list_org_audit'te vardı): var olmayan
--     org id'si için BOŞ liste döner. Gerekçe: liste RPC'si varlık sızdırmaz;
--     ekran org'u zaten admin_get_organization'dan çözer (§7.1 hata listesi).

-- ════════════════════════════════════════════════════════════════════
-- 1. admin_audit_actions() — kapalı izin listesi.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.admin_audit_actions()
returns text[]
language sql
immutable
as $$
  select array[
    'subscription.extended',
    'subscription.plan_changed',
    'subscription.upgrade_requested',
    'org.suspended',
    'org.reactivated',
    'feature.override_changed',
    'subscription_request.created',
    'subscription_request.resolved',
    'support_ticket.opened',
    'support_ticket.replied',
    'support_ticket.closed',
    'support_ticket.priority_changed',
    'support_ticket.attachment_uploaded',
    'support.session_started',
    'support.session_ended',
    'support.write_approved',
    'support.write_rejected',
    'plan.catalog_updated',
    'member.2fa_recovery_used'
  ]::text[];
$$;

revoke execute on function public.admin_audit_actions() from public;
revoke execute on function public.admin_audit_actions() from anon;
grant  execute on function public.admin_audit_actions() to authenticated;

-- ════════════════════════════════════════════════════════════════════
-- 2. İndeksler — RPC'den ÖNCE yaratılır (fonksiyon ilk çağrıldığında plan
--    zaten indeksleri görsün).
-- ════════════════════════════════════════════════════════════════════

-- İzin listesi dalı: action eşitliği + id desc imleci. Org filtresi bu dalda
-- OPSİYONELDİR (kapsam='tumu'/'platform'), bu yüzden indeks action-öncüdür.
create index audit_log_action_id_idx on public.audit_log (action, id desc);

-- Korelasyon dalı: (admin_id, organization_id) eşitliği + started_at aralığı.
-- Mevcut support_sessions_admin_baslangic_idx (admin_id, started_at desc) TAM bir
-- indekstir ama organization_id TAŞIMAZ — korelasyon join'i her iki kolonda da
-- eşitlik arar; org sütunu indekse girmezse admin başına TÜM oturumlar taranır.
-- support_sessions_aktif_org_uidx ise PARTIAL'dır (where ended_at is null) ve
-- korelasyon BİTMİŞ oturumları da kapsamak zorunda olduğu için kullanılamaz.
create index support_sessions_admin_org_baslangic_idx
  on public.support_sessions (admin_id, organization_id, started_at);

-- ════════════════════════════════════════════════════════════════════
-- 3. admin_list_audit(p jsonb) — DEFINER. Kapı sırası: 1) platform bayrağı
--    (koşulsuz İLK satır) 2) p null 3) kapsam 4) organization_id cast +
--    kapsam/org tutarlılığı 5) islem/tarih/imleç cast + baslangic>bitis.
--    ÜÇ KAPI YOK (platform paneli okul aboneliğine bakmaz).
-- ════════════════════════════════════════════════════════════════════

create or replace function public.admin_list_audit(p jsonb)
returns table (
  id bigint,
  created_at timestamptz,
  organization_id uuid,
  okul_ad text,
  action text,
  entity_type text,
  entity_id uuid,
  aktor_email text,
  destek_oturumu_id uuid,
  ip inet,
  daha_var boolean
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_kapsam text;
  v_org uuid;
  v_islem text;
  v_baslangic date;
  v_bitis date;
  v_imlec bigint;
  v_bas_ts timestamptz;
  v_bit_ts timestamptz;
begin
  -- KAPI 1: platform bayrağı — koşulsuz ilk satır (literal AYNEN).
  -- NOT: buradaki `p` TABLO ALIAS'ıdır, fonksiyonun `p jsonb` parametresi
  -- DEĞİL. plpgsql iki parçalı `p.is_platform_admin` adını yalnız `p` bir
  -- RECORD/ROW değişkeniyse kendi değişkenine bağlar; `p` skaler jsonb
  -- olduğundan ad SQL'e olduğu gibi geçer ve FROM alias'ına çözülür.
  if coalesce((select p.is_platform_admin from profiles p where p.id = auth.uid()), false) <> true then
    raise exception 'yetkisiz';
  end if;

  -- KAPI 2: p null.
  if p is null then raise exception 'gecersiz_girdi'; end if;

  -- KAPI 3: kapsam — kapalı üçlü, sessiz varsayılan YOK.
  v_kapsam := p->>'kapsam';
  if v_kapsam is null or v_kapsam not in ('tumu','platform','okul') then
    raise exception 'gecersiz_girdi';
  end if;

  -- KAPI 4: organization_id — cast-sarma dörtlüsü (20260822120000:66-83 AYNEN).
  begin
    v_org := nullif(p->>'organization_id','')::uuid;
  exception when invalid_text_representation or invalid_datetime_format
    or datetime_field_overflow or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;

  -- 'okul' kapsamında org ZORUNLU; 'tumu'/'platform' kapsamlarında verilen org
  -- YOK SAYILIR (iki kapsamın anlamı org'dan bağımsızdır — sessizce daraltmak
  -- ekranla sözleşmeyi bozardı).
  if v_kapsam = 'okul' and v_org is null then
    raise exception 'gecersiz_girdi';
  end if;
  if v_kapsam <> 'okul' then
    v_org := null;
  end if;

  -- KAPI 5: islem + tarihler + imleç — AYNI cast-sarma dörtlüsü (hepsi OPSİYONEL).
  v_islem := nullif(p->>'islem','');
  begin
    v_baslangic := nullif(p->>'baslangic','')::date;
    v_bitis     := nullif(p->>'bitis','')::date;
    v_imlec     := nullif(p->>'imlec','')::bigint;
  exception when invalid_text_representation or invalid_datetime_format
    or datetime_field_overflow or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;
  if v_baslangic is not null and v_bitis is not null and v_baslangic > v_bitis then
    raise exception 'gecersiz_girdi';
  end if;

  -- `islem` için SQL'de kapalı-liste AYNASI YAZILMAZ: değer yalnız parametreli
  -- eşitlik süzgecidir, izin listesi DIŞI bir değer boş küme döndürür (bilgi
  -- sızdırmaz). İzin listesinin kendisi admin_audit_actions()'tadır.

  -- Tarih sınırları — İstanbul günü (20260822120000:100-107 kalıbı).
  v_bas_ts := case when v_baslangic is null then null
                   else (v_baslangic::timestamp) at time zone 'Europe/Istanbul' end;
  -- bitis GÜNÜN TAMAMINI kapsar → ertesi günün başlangıcından KÜÇÜK.
  v_bit_ts := case when v_bitis is null then null
                   else ((v_bitis + 1)::timestamp) at time zone 'Europe/Istanbul' end;

  return query
  with kapsam_idler as (
    -- (a) KAPALI İZİN LİSTESİ DALI — audit_log_action_id_idx.
    select al.id
      from audit_log al
     where al.action = any(public.admin_audit_actions())
       and (v_kapsam <> 'platform' or al.organization_id is null)
       and (v_org is null or al.organization_id = v_org)
       and (v_islem is null or al.action = v_islem)
       and (v_bas_ts is null or al.created_at >= v_bas_ts)
       and (v_bit_ts is null or al.created_at <  v_bit_ts)
       and (v_imlec is null or al.id < v_imlec)
    union
    -- (b) DESTEK OTURUMU KORELASYON DALI — platform operatörünün oturum
    --     penceresinde o okulda yaptığı HER eylem (okulun operasyonel
    --     anahtarları dahil) görünür. K6 korunur: okulun KENDİ kullanıcılarının
    --     eylemleri bu dala GİRMEZ (join admin_id üzerinden kurulur).
    --     `OR` DEĞİL `UNION`: korelasyonlu `exists … or …` biçimi semi-join'e
    --     çevrilemez ve HER İKİ indeksi de kullanılamaz kılardı.
    select al2.id
      from audit_log al2
      join support_sessions ss
        on ss.admin_id = al2.actor_id
       and ss.organization_id = al2.organization_id
     where al2.created_at between ss.started_at and coalesce(ss.ended_at, ss.expires_at)
       and (v_kapsam <> 'platform' or al2.organization_id is null)
       and (v_org is null or al2.organization_id = v_org)
       and (v_islem is null or al2.action = v_islem)
       and (v_bas_ts is null or al2.created_at >= v_bas_ts)
       and (v_bit_ts is null or al2.created_at <  v_bit_ts)
       and (v_imlec is null or al2.id < v_imlec)
  ),
  sayfa as (
    select al3.id, al3.created_at, al3.organization_id, al3.action,
           al3.entity_type, al3.entity_id, al3.actor_id, al3.ip
      from audit_log al3
     where al3.id in (select k.id from kapsam_idler k)
     order by al3.id desc
     limit 51                       -- 50 sayfa + 1 "daha var mı" sondası
  )
  -- `left join` — `join` DEĞİL: NULL-org (platform) satırları, silinmiş okullar
  -- ve profili olmayan aktörler inner join ile SESSİZCE YUTULURDU (kanıt kaybı).
  -- `COUNT(*)` toplamı YOK: (select count(*) from sayfa) en fazla 51 satır sayar.
  select s.id,
         s.created_at,
         s.organization_id,
         o.name,
         s.action,
         s.entity_type,
         s.entity_id,
         u.email::text,                       -- auth.users.email varchar → text ZORUNLU
         ds.oturum_id,
         -- ip YALNIZ korelasyonlu satırlarda ya da AKTÖRÜ PLATFORM OPERATÖRÜ
         -- olan satırlarda açılır. `organization_id is null` ÖLÇÜT DEĞİLDİR:
         -- audit_log.organization_id FK'si `on delete set null`, okul silinince
         -- o okulun personelinin yazdığı izin-listesi satırları org-NULL'a düşer
         -- ve eski ölçütle IP'leri platforma AÇILIRDI (§7.1 ihlali).
         case when ds.oturum_id is not null
                or exists (select 1 from profiles pr
                            where pr.id = s.actor_id and pr.is_platform_admin)
              then s.ip else null::inet end,
         (select count(*) from sayfa) > 50
    from sayfa s
    left join organizations o on o.id = s.organization_id
    left join auth.users u on u.id = s.actor_id
    -- Satır birden çok oturum penceresine düşerse EN YENİ oturum kazanır
    -- (lateral + limit 1 → satır çoğaltma YOK).
    left join lateral (
      select ss2.id as oturum_id
        from support_sessions ss2
       where ss2.admin_id = s.actor_id
         and ss2.organization_id = s.organization_id
         and s.created_at between ss2.started_at and coalesce(ss2.ended_at, ss2.expires_at)
       order by ss2.started_at desc
       limit 1
    ) ds on true
   order by s.id desc
   limit 50;
end;
$$;

revoke execute on function public.admin_list_audit(jsonb) from public;
revoke execute on function public.admin_list_audit(jsonb) from anon;
grant  execute on function public.admin_list_audit(jsonb) to authenticated;

-- ════════════════════════════════════════════════════════════════════
-- 4. admin_list_org_audit EMEKLİLİĞİ — tek tüketicisi okul detayının
--    "İşlem geçmişi" sekmesiydi; onun yerini admin_list_audit(p jsonb)
--    kapsam='okul' dalı aldı. 13 anahtarlık gömülü liste artık
--    admin_audit_actions()'ın 19 anahtarında. Tarihî audit satırları
--    ETKİLENMEZ (bu bir okuma yolu emekliliğidir).
--    Emsal: 20260828140000_g36_upgrade_emeklilik.sql:1-10.
-- ════════════════════════════════════════════════════════════════════

drop function if exists public.admin_list_org_audit(uuid, integer);
