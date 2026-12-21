-- G55 Dalga 4 — `org.privacy` yöneticiye (admin) açılır; YENİ dar anahtar
-- `org.audit` yalnız kurucuya (owner) kalır. Kaynak: spec `docs/superpowers/
-- specs/2026-09-06-g55-ayarlar-yeniden-tasarim-design.md` §7.2 KARAR-019
-- (`org.privacy` owner+admin) + KARAR-022 (yeni dar `org.audit` yalnız owner).
-- Plan: `docs/superpowers/plans/2026-09-08-g55-ayarlar-yeniden-tasarim.md`
-- satır 1738-1855 (Görev 4.1). Kullanıcı bu güvenlik yüzeyini 2026-09-08'de
-- AYRICA onayladı.
--
-- GEREKÇE: denetlenen kişi kendi izini okumamalı — `get_audit_entries`
-- ("İşlem ve Erişim Kayıtları" ekranı) ve KVKK kısıtlı fatura/tahsilat
-- görünürlüğü (`invoices_kisit_kapisi`/`payments_kisit_kapisi`), admin'in
-- KENDİ işlemlerinin de göründüğü denetim izi yüzeyleridir; bu üç kapı
-- `org.privacy` ile owner+admin'e açılırsa admin kendi izini kendi görür —
-- kısıtlama özelliğinin (RESTRICTIVE policy) var oluş sebebi zaten
-- görünürlüğü DARALTMAKTIR. `save_legal_text`/`save_retention_policy`/
-- `get_retention_summary` (KVKK rıza/hukuki metin/saklama yönetimi) bu
-- sakıncayı TAŞIMAZ — bu üçü `org.privacy` üzerinden role_can değişimiyle
-- KENDİLİĞİNDEN owner+admin olur, YENİDEN TANIMLANMAZLAR.
--
-- BEKÇİLER (KORUNUR, bu migration ile İHLAL EDİLMEZ): `supabase/tests/
-- database/73_g26_haklar.sql` C12 (#28, admin kısıtlı fatura GÖREMEZ) ve C16
-- (#32, admin kısıtlı tahsilat GÖREMEZ); `74_g26_erisim_logu.sql` #58 (admin
-- `get_audit_entries` çağırınca hâlâ 'yetkisiz'). Üçü de `org.audit`'e göre
-- YENİDEN DEĞERLENDİRİLİR (admin hâlâ owner-only kapıdan geçemez) — negatif
-- sonuçları AYNEN kalır, yalnız mesaj metinleri güncellenir.
--
-- GERİ ALMA (ters sırada — üçü de `create or replace`/`alter policy`
-- olduğundan DROP değil, ÖNCEKİ tanıma dönülür):
--   alter policy payments_kisit_kapisi on public.payments
--     using (restricted_at is null or public.role_can(coalesce(public.current_role(organization_id), ''), 'org.privacy'));
--   alter policy invoices_kisit_kapisi on public.invoices
--     using (restricted_at is null or public.role_can(coalesce(public.current_role(organization_id), ''), 'org.privacy'));
--   get_audit_entries: önceki tanım (KAPI 4 anahtarı 'org.privacy') şu
--     dosya:satırdadır — oradan `create or replace function` ile geri yükle:
--     get_audit_entries   20260822120000_g26_erisim_log_ekran.sql:39-152
--   role_can: önceki tanım ('org.privacy' → p_role = 'owner', 'org.audit'
--     anahtarı YOK) şu dosya:satırdadır — oradan `create or replace function`
--     ile geri yükle:
--     role_can   20260816100000_g24_uyari_sema.sql:277-318
--
-- G40 NOTU (grant modeli — CLAUDE.md "(G40, 2026-08-27)"):
--   * `role_can` POLICY İSTİSNASIDIR (20260816100000:269-274 ile AYNEN
--     korunur) — bu saf SQL matris fonksiyonuna ÜÇLÜ revoke YAZILMAZ,
--     `security definer`/`set search_path` EKLENMEZ; grant satırı mevcut
--     tanımın BİREBİR aynısıdır (`to authenticated, anon`) — ~44 policy bu
--     fonksiyonu doğrudan çağırır, üçlü revoke uygulanırsa policy
--     değerlendirmesi `permission denied` ile çöker.
--   * `get_audit_entries` SECURITY DEFINER'dır — G40 istisnası KAPSAMAZ; dört
--     ACL satırı (üçlü revoke + `authenticated`e dar grant) 20260822120000:
--     149-152 ile BİREBİR aynen tekrar yazılır (`create or replace function`
--     grant'ları SIFIRLAMAZ ama house-style dört satır HER migration'da
--     AÇIKÇA tekrarlanır — CLAUDE.md fonksiyon kuralı).
--   * İki `alter policy` yeni policy YARATMAZ/DROP ETMEZ — mevcut RESTRICTIVE
--     policy'lerin `using` ifadesi güncellenir, ACL/grant'ları ETKİLENMEZ.

-- ════════════════════════════════════════════════════════════════════
-- 1. role_can yeniden tanımı — TABAN gövde 20260816100000_g24_uyari_sema.
--    sql:277-318, 31 mevcut `when` satırı ve sırası AYNEN korunur. TEK
--    satır değişir (`org.privacy` → owner+admin, KARAR-019) ve TEK yeni
--    satır eklenir (`org.audit` → yalnız owner, KARAR-022), `bulletin.write`
--    ile `else`in arasına, önceki `attendance.alerts` satırından HEMEN
--    SONRA.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.role_can(p_role text, p_permission text)
returns boolean
language sql
stable
as $$
  select case p_permission
    when 'org.settings'         then p_role in ('owner','admin')
    when 'org.subscription'     then p_role = 'owner'
    when 'org.privacy'          then p_role in ('owner','admin') -- G55 KARAR-019: KVKK yönetimi (rıza/hukuki metin/saklama) admin'e açıldı
    when 'org.audit'            then p_role = 'owner'            -- G55 KARAR-022: denetim izi (get_audit_entries + kısıtlı fatura/tahsilat) YALNIZ owner — denetlenen kişi kendi izini okumamalı
    when 'member.invite'        then p_role in ('owner','admin')
    when 'child.create'         then p_role in ('owner','admin')
    when 'child.view'           then p_role in ('owner','admin','teacher','parent')
    when 'class.manage'         then p_role in ('owner','admin')
    when 'attendance.take'      then p_role in ('owner','admin','teacher')
    when 'attendance.history'   then p_role in ('owner','admin')
    when 'report.write'         then p_role in ('owner','admin','teacher')
    when 'announcement.publish' then p_role in ('owner','admin','teacher')
    when 'fees.manage'          then p_role in ('owner','admin','accounting')
    when 'lottery.manage'       then p_role in ('owner','admin')
    when 'assistant.use'        then p_role in ('owner','admin')
    when 'messages.center'      then p_role in ('owner','admin')
    when 'calendar.manage'      then p_role in ('owner','admin')
    when 'health.manage'        then p_role in ('owner','admin','teacher')
    when 'documents.manage'     then p_role in ('owner','admin','teacher')
    when 'absence.resolve'      then p_role in ('owner','admin','teacher')
    when 'contacts.approve'     then p_role in ('owner','admin')
    when 'staff.manage'         then p_role in ('owner','admin')
    when 'leave.manage'         then p_role in ('owner','admin')
    when 'transport.manage'     then p_role in ('owner','admin')
    when 'expense.manage'       then p_role in ('owner','admin','accounting')
    when 'reminders.use'        then p_role in ('owner','admin','accounting')
    when 'org.admin'            then p_role in ('owner','admin')
    when 'org.staff'            then p_role in ('owner','admin','teacher')
    when 'children.finance'     then p_role in ('owner','admin','accounting')
    when 'locations.manage'     then p_role in ('owner','admin')
    when 'bulletin.write'       then p_role in ('owner','admin','teacher')
    when 'attendance.alerts'    then p_role in ('owner','admin')
    else false
  end;
$$;

grant execute on function public.role_can(text, text) to authenticated, anon;

-- ════════════════════════════════════════════════════════════════════
-- 2. get_audit_entries(p jsonb) yeniden tanımı — TABAN gövde 20260822120000_
--    g26_erisim_log_ekran.sql:39-146, returns table listesi ve tüm gövde
--    BİREBİR korunur. TEK fark KAPI 4 anahtarı: 'org.privacy' → 'org.audit'
--    (G55 KARAR-022 — admin artık org.privacy'den geçer ama org.audit'ten
--    GEÇEMEZ, bu ekran admin'in KENDİ işlemlerini de listeler).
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

  -- KAPI 4: rol → 'org.audit' (YALNIZ owner — G55 KARAR-022). D4/G55: admin'in
  -- DB-seviyesi audit_log SELECT hakkı (audit_log_select policy'si, org.admin)
  -- DEĞİŞMEDİ — daraltılan yalnız BU EKRANIN RPC kapısıdır. `org.privacy`
  -- artık owner+admin olsa da (KARAR-019) bu ekran admin'in KENDİ işlemlerini
  -- de listelediğinden dar `org.audit`e taşındı (denetlenen kendi izini
  -- okumamalı). Çapraz-org çağrısı da buraya düşer (current_role null → ''
  -- → yetkisiz, bilgi sızdırmaz).
  if not public.role_can(coalesce(public.current_role(v_org), ''), 'org.audit') then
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

-- Grant dörtlüsü (20260822120000:149-152 ile BİREBİR — G40 fonksiyon kuralı).
revoke execute on function public.get_audit_entries(jsonb) from public;
revoke execute on function public.get_audit_entries(jsonb) from anon;
revoke execute on function public.get_audit_entries(jsonb) from authenticated;
grant  execute on function public.get_audit_entries(jsonb) to authenticated;

-- ════════════════════════════════════════════════════════════════════
-- 3. İki RESTRICTIVE erişim kapısı — `using` ifadesi 20260821100000_g26_
--    haklar_kisitlama.sql:294-310 ile BİREBİR, YALNIZ anahtar 'org.privacy'
--    → 'org.audit' (G55 KARAR-022 — KVKK kısıtlı fatura/tahsilat görünürlüğü
--    de denetim izi yüzeyidir, admin'in KENDİ kısıtlı kaydını görmemesi
--    gerekir). Yeni policy YARATILMAZ/DROP EDİLMEZ — mevcut policy'nin
--    `using` ifadesi `alter policy` ile güncellenir.
-- ════════════════════════════════════════════════════════════════════

alter policy invoices_kisit_kapisi on public.invoices
  using (
    restricted_at is null
    or public.role_can(coalesce(public.current_role(organization_id), ''), 'org.audit')
  );

-- ⚠ KENDİ restricted_at kolonuna bakar — invoices'a ALT-SORGU YAZMAZ (bkz.
-- 20260821100000_g26_haklar_kisitlama.sql başlığındaki "RLS ALT-SORGU TUZAĞI" gerekçesi).
alter policy payments_kisit_kapisi on public.payments
  using (
    restricted_at is null
    or public.role_can(coalesce(public.current_role(organization_id), ''), 'org.audit')
  );
