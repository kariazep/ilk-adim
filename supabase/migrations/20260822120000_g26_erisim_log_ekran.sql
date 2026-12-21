-- G26 Bölüm 7 Görev 3 — "İşlem ve Erişim Kayıtları" ekranı: get_audit_entries
-- (p jsonb) DEFINER RPC'si (yalnız owner, org.privacy kapılı) + tarih/işlem
-- filtreleri + keyset (id) sayfalama. Kaynak: G26 Bölüm 7 Görev 3 görev kartı
-- (Opus) §2. İskelet: 20260820120000_g26_saklama_rpc.sql:148-225 (jsonb
-- tek-parametre + cast-sarma dörtlüsü + kapı sırası) ve :241-308 (DEFINER +
-- org.privacy kapısı + fail-open çalışma listesi kalıbı). Ön koşul: Görev 1-2
-- (20260822100000/110000) dalda — bu migration audit_log'u yalnız OKUR,
-- hiçbir yazma yoluna dokunmaz.
--
-- İŞ LİSTESİ:
--   1. get_audit_entries(p jsonb) returns table (...) — owner (org.privacy),
--      tarih (baslangic/bitis, İstanbul günü) + islem filtreleri (kapalı-liste
--      AYNASI YOK — parametreli eşitlik süzgeci, katalog dışı değer BOŞ küme
--      döndürür), keyset imleç (id, azalan), sabit 50 satır sayfa + limit 51
--      sondasından türeyen daha_var bayrağı. diff DÖNDÜRÜLMEZ, COUNT(*)
--      toplamı YOK, actor_id ham UUID DÖNDÜRÜLMEZ (left join profiles +
--      aktor_var bayrağı — Sistem/Bilinmeyen/ad üç dalı, ekran tarafında
--      §4.2). ÜÇ KAPI YOK (KVKK istisnası, save_retention_policy İLE AYNI
--      gerekçe).
--
-- GERİ ALMA:
--   drop function if exists public.get_audit_entries(jsonb);
--
-- NE YAPMADIĞI (bağlayıcı sınır — bu görevin KAPSAMI DIŞI):
--   * `audit_log_select` policy'si veya admin'in DB-seviyesi SELECT hakkı
--     DEĞİŞTİRİLMEZ — daraltılan yalnız BU EKRANIN RPC kapısıdır.
--   * `audit_log`'a hiçbir yazma/silme YOK (yalnız SELECT).
--   * `islem` filtresi için SQL'de kapalı-liste AYNASI YAZILMAZ (gerekçe
--     aşağıda gövde içinde — §7.2c kapalı katalog disiplini YALNIZ yazma
--     tarafında bağlayıcıdır).
--   * `role_can`/`current_role` yeniden TANIMLANMAZ.

-- ════════════════════════════════════════════════════════════════════
-- get_audit_entries(p jsonb) — DEFINER. Kapı sırası: 1) p null 2)
-- organization_id cast 3) tarihler+imleç cast (opsiyonel) + baslangic>bitis
-- 4) rol → org.privacy (YALNIZ owner) 5) ÜÇ KAPI YOK.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.get_audit_entries(p jsonb)
returns table (
  id bigint,
  created_at timestamptz,
  action text,
  entity_type text,
  entity_id uuid,
  aktor_ad text,
  aktor_var boolean,
  ip inet,
  daha_var boolean
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org uuid;
  v_islem text := p->>'islem';
  v_baslangic date;
  v_bitis date;
  v_imlec bigint;
  v_bas_ts timestamptz;
  v_bit_ts timestamptz;
begin
  -- KAPI 1: p null.
  if p is null then raise exception 'gecersiz_girdi'; end if;

  -- KAPI 2: organization_id — cast-sarma dörtlüsü (20260820120000:165-175 AYNEN).
  begin
    v_org := (p->>'organization_id')::uuid;
  exception when invalid_text_representation or invalid_datetime_format
    or datetime_field_overflow or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;
  if v_org is null then raise exception 'gecersiz_girdi'; end if;

  -- KAPI 3: tarihler + imleç — AYNI cast-sarma dörtlüsü (üçü de OPSİYONEL, null=süzme yok).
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

  -- KAPI 4: rol → 'org.privacy' (YALNIZ owner). D4: admin'in DB-seviyesi
  -- audit_log SELECT hakkı (audit_log_select policy'si, org.admin) DEĞİŞMEZ —
  -- daraltılan yalnız BU EKRANIN kapısıdır. Çapraz-org çağrısı da buraya düşer
  -- (current_role null → '' → yetkisiz, bilgi sızdırmaz).
  if not public.role_can(coalesce(public.current_role(v_org), ''), 'org.privacy') then
    raise exception 'yetkisiz';
  end if;

  -- KAPI 5: ÜÇ KAPI YOK — save_retention_policy İLE AYNI KVKK istisnası
  -- (20260820120000:141-145): KVKK yükümlülüğü çekirdek yasal zorunluluktur,
  -- aboneliği bitse bile okulun kendi denetim izini görmesi KAPATILAMAZ.

  -- Tarih sınırları — İstanbul günü (20260820120000:257 kalıbı).
  v_bas_ts := case when v_baslangic is null then null
                   else (v_baslangic::timestamp) at time zone 'Europe/Istanbul' end;
  -- bitis GÜNÜN TAMAMINI kapsar → ertesi günün başlangıcından KÜÇÜK.
  v_bit_ts := case when v_bitis is null then null
                   else ((v_bitis + 1)::timestamp) at time zone 'Europe/Istanbul' end;

  -- `islem` için SQL'de kapalı-liste AYNASI YAZILMAZ. Gerekçe: ~95 anahtarlık
  -- kataloğun (packages/shared/src/audit-actions.ts) SQL'e kopyası ikinci bir
  -- doğru-kaynak yaratır ve kaçınılmaz olarak kayar; değer yalnız parametreli
  -- eşitlik süzgecidir (aşağıda `al.action = v_islem`), katalog dışı bir değer
  -- BOŞ küme döndürür (bilgi sızdırmaz, enjeksiyon yolu yoktur — parametreli
  -- sorgu). Kapalı katalog disiplini **yazma** tarafında bağlayıcıdır (§7.2c)
  -- ve orada değişmeden durur.
  return query
  with sayfa as (
    select al.id, al.created_at, al.action, al.entity_type, al.entity_id,
           al.actor_id, al.ip
      from audit_log al
     where al.organization_id = v_org
       and (v_bas_ts is null or al.created_at >= v_bas_ts)
       and (v_bit_ts is null or al.created_at <  v_bit_ts)
       and (v_islem is null or al.action = v_islem)
       and (v_imlec is null or al.id < v_imlec)
     order by al.id desc
     limit 51                       -- 50 sayfa + 1 "daha var mı" sondası
  )
  -- `left join profiles` — `join` DEĞİL. Inner join, NULL-aktör (cron) satırlarını
  -- ve profili olmayan aktörleri sessizce YUTARDI (kanıt kaybı). Ham `actor_id`
  -- UUID'si DÖNDÜRÜLMEZ (D5 veri minimizasyonu) — yerine `aktor_var boolean`.
  -- `COUNT(*)` toplamı YOK — `(select count(*) from sayfa)` en fazla 51 satır
  -- sayar, sayfa dışına ÇIKMAZ (`limit 51` sondasının kendisi).
  select s.id, s.created_at, s.action, s.entity_type, s.entity_id,
         pr.full_name,
         (s.actor_id is not null),
         s.ip,
         (select count(*) from sayfa) > 50
    from sayfa s
    left join profiles pr on pr.id = s.actor_id
   -- `id` `bigserial` (monoton), `(organization_id, created_at desc)` index'i
   -- (20260727223254:80) tarama kümesini daraltır; imleç `id` üzerinden KESİN
   -- ve tekrarsızdır (eş-zamanlı `created_at`'lerde sayfa kayması olmaz).
   order by s.id desc
   limit 50;
end;
$$;

-- Grant dörtlüsü.
revoke execute on function public.get_audit_entries(jsonb) from public;
revoke execute on function public.get_audit_entries(jsonb) from anon;
revoke execute on function public.get_audit_entries(jsonb) from authenticated;
grant  execute on function public.get_audit_entries(jsonb) to authenticated;
