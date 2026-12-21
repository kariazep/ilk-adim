-- G26 Bölüm 7 Görev 2 — okuma loglama (`health.viewed`) + IP dar dolumu
-- (D2/D3). Kaynak: docs/plans/26-kvkk-erisim-logu.md "Görev 2" (satır 67-79)
-- + karar D2 (satır 123, hacim gerekçesiyle liste/roster RPC'leri LOGLANMAZ)
-- + D3 (satır 124, IP yalnız üç DEFINER RPC'sinde okunur — dar dolum). G26
-- Bölüm 7 Görev 2 görev kartı (Opus) §2.2. Ön koşul: Görev 1 commit'i
-- (20260822100000_g26_erisim_log_sigorta.sql — audit_log değiştirilemezlik
-- trigger'ı) dalda.
--
-- İş listesi:
--   1. `public.request_ip()` — `20260819110000_g26_riza_rpc.sql:133-140`'taki
--      (set_consent'in IP-okuma bloğu) mantığın BİREBİR yeniden kullanılabilir
--      yardımcı fonksiyona çıkarılması. FAIL-OPEN: başlık yok/bozuk/geçersiz
--      inet → null, çağıran DEVAM EDER.
--   2. `get_child_health_summary` — veri DÖNDÜĞÜ iki dalda (personel + rızalı
--      veli) `health.viewed` audit satırı; rıza-yok dönüşünde YAZILMAZ. Taban
--      `20260812130000_g20_lokasyon_okuma.sql:528-606` (G20 kampüs kapısı +
--      role_can KORUNUR — `20260805170000_saglik_rpc.sql:245` ESKİDİR,
--      oradan KOPYALANMADI). `stable` kaldırıldı (artık `insert` yazıyor).
--   3. `log_pii_view` / `log_data_export` — insert'lerine yalnız `ip` eklendi,
--      kapı sıraları AYNEN korundu.
--   4. `health.viewed` katalog anahtarı ÖNCE `packages/shared/src/
--      audit-actions.ts`'e eklendi (katalog-önce disiplini, §7.2c).
--
-- GERİ ALMA (ters sırada):
--   drop function if exists public.request_ip();
--   get_child_health_summary ÖNCEKİ (stable, IP'siz, audit'siz) tanımı:
--     20260812130000_g20_lokasyon_okuma.sql:528-606 — oradan `create or
--     replace` ile geri yükle; ardından aynı dosyanın grant satırlarını
--     tekrarla (dosyanın sonu).
--   log_pii_view ÖNCEKİ (IP'siz) tanımı:
--     20260818130000_g26_maskeleme_log.sql:45-97 — oradan `create or
--     replace` ile geri yükle; grant'lar :104-107.
--   log_data_export ÖNCEKİ (IP'siz) tanımı:
--     20260821120000_g26_haklar_export.sql:57-101 — oradan `create or
--     replace` ile geri yükle; grant'lar :108-111.
--   frontend: `packages/shared/src/audit-actions.ts`'ten `health.viewed`
--     anahtarını çıkar (yalnız üç fonksiyon geri alındıktan SONRA — katalog-
--     önce disiplini geri almada da geçerlidir: önce SQL, sonra katalog).
--
-- NE YAPMADIĞI (bağlayıcı sınır — bu görevin KAPSAMI DIŞI):
--   * `get_org_health_roster` (20260807160000), sağlık listesi RPC'si
--     (20260805180000), `save_health_profile`, `set_consent` — HİÇBİRİ
--     LOGLANMAZ (D2 — toplu liste/roster okumaları hacim gerekçesiyle
--     dışarıda bırakılır; karar kaydı budur).
--   * `request_ip()` `get_child_health_summary`/`log_pii_view`/
--     `log_data_export` DIŞINDA hiçbir yerde ÇAĞRILMAZ (D3 — dar dolum).
--   * `get_child_health_summary`'nin dönüş ŞEKLİ DEĞİŞMEDİ (imza aynı,
--     `drop function` YOK, PGRST203 riski YOK).
--   * `log_pii_view` / `log_data_export` kapı sıralarına DOKUNULMADI.
--   * Okunan DEĞER / çocuk adı / `riza_var` diff'e YAZILMADI (`health.viewed`
--     diff'i yalnız `{"kaynak":"ozet"}`).
--   * Hukuki metin/süre YAZILMADI. `apps/web` DEĞİŞMEDİ.

-- ════════════════════════════════════════════════════════════════════
-- 1. request_ip() — `set_consent`'teki (20260819110000:133-140) IP-okuma
--    bloğunun yeniden kullanılabilir hâli. `authenticated`'a EXECUTE gerekli:
--    bu fonksiyon SECURITY DEFINER fonksiyonların İÇİNDEN çağrılıyor ama
--    çağıranlar da DEFINER olduğundan sahibin yetkisiyle koşar — yine de
--    house-style grant bloğu AÇIKÇA yazılır (`role_can` dersi, 20260817110000:
--    69-74).
-- ════════════════════════════════════════════════════════════════════

create or replace function public.request_ip()
returns inet
language plpgsql
stable
set search_path = public
as $$
declare
  v_ip inet;
begin
  -- PostgREST istek başlıklarını `request.headers` GUC'una koyar. `x-forwarded-for`
  -- VİRGÜLLE ayrılmış zincirdir; İLK değer istemcidir (lottery-verify/index.ts:53-54).
  -- FAIL-OPEN: başlık yok / GUC boş / bozuk JSON / geçersiz inet — HEPSİ null döner
  -- ve çağıran DEVAM EDER. IP bir kanıt zenginleştirmesidir; bir erişim kaydı,
  -- saldırganın kontrolündeki bir HTTP başlığı yüzünden ASLA yazılmadan kalamaz.
  -- `when others` BİLEREK geniştir (22P02 bozuk jsonb, 22P02 bozuk inet, beklenmedik
  -- GUC biçimi …) — daraltmak fail-closed'a çevirir, D3'e aykırıdır.
  begin
    v_ip := nullif(btrim(split_part(
              (current_setting('request.headers', true)::jsonb ->> 'x-forwarded-for'),
              ',', 1)), '')::inet;
  exception
    when others then
      v_ip := null;
  end;
  return v_ip;
end;
$$;

revoke execute on function public.request_ip() from public;
revoke execute on function public.request_ip() from anon;
revoke execute on function public.request_ip() from authenticated;
grant  execute on function public.request_ip() to authenticated, service_role;

-- ════════════════════════════════════════════════════════════════════
-- 2. get_child_health_summary — TABAN: 20260812130000_g20_lokasyon_okuma.sql:
--    528-606 BİREBİR (G20 kampüs kapısı + role_can(...,'org.admin') KORUNUR —
--    ⚠ `20260805170000_saglik_rpc.sql:245` ESKİDİR, oradan KOPYALANMAZ).
--
--    Değişiklikler (yalnız bunlar):
--    D1) `stable` KALDIRILDI — fonksiyon artık `audit_log`'a `insert` yazıyor;
--        `stable` bir fonksiyona insert YAZILAMAZ.
--    D2) `declare`'a `v_ip inet;` eklendi; TÜM kapılar (org-korelasyon +
--        G20 lokasyon) geçildikten SONRA, rıza hesaplamasından ÖNCE
--        `v_ip := public.request_ip();`.
--    D3) Audit insert'i İKİ dala eklendi — DALA göre, DEĞERE göre DEĞİL:
--        v_is_staff dönüşü (EVET) ve guardian+v_riza_var dönüşü (EVET);
--        guardian+rıza-YOK dönüşünde (HAYIR — erişim gerçekleşmedi).
--        `special_condition` bu iki dönüş dalında da NULL OLABİLİR (profil
--        satırı hiç yoksa) — log koşulu DEĞER-tabanlı DEĞİL, dal-tabanlıdır.
--    D4) `diff` YALNIZ `{"kaynak":"ozet"}` taşır — özel durum metni, çocuk
--        adı, `riza_var` HİÇBİR ZAMAN diff'e yazılmaz (veri minimizasyonu).
--
--    Bilinçli KARAR: `get_org_health_roster`/sağlık listesi RPC'si/
--    `save_health_profile`/`set_consent` LOGLANMAZ (D2 — toplu liste/roster
--    okumaları hacim gerekçesiyle dışarıda; bu satır karar kaydıdır).
--
--    ⚠ İzleyici notu (kapsam sızması DEĞİL): `apps/web/src/features/
--    parent-portal/api.ts:801` (`fetchVeliSaglikOzeti`) Bölüm 6'nın veri
--    paketi indirmesinin parçasıdır — bu fonksiyonu ÇAĞIRIR. Bu değişiklikten
--    sonra her veli paketi indirmesi `data.exported` + `health.viewed` İKİ
--    audit satırı yazar; bu İSTENEN davranıştır (sağlık verisine GERÇEKTEN
--    erişildi).
-- ════════════════════════════════════════════════════════════════════

create or replace function public.get_child_health_summary(p_org uuid, p_child uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text := coalesce(public.current_role(p_org), '');
  v_is_staff boolean := false;
  v_is_guardian boolean := false;
  v_riza_var boolean;
  v_special_condition text;
  v_ip inet;
begin
  if public.role_can(v_role, 'org.admin') then
    v_is_staff := true;
  elsif v_role = 'teacher' and p_child in (select public.current_teacher_child_ids()) then
    v_is_staff := true;
  elsif p_child in (select public.current_guardian_child_ids()) then
    v_is_guardian := true;
  end if;

  if not v_is_staff and not v_is_guardian then
    raise exception 'yetkisiz';
  end if;

  -- Org-korelasyon guard'ı: staff dalı org'a zaten current_role ile bağlı
  -- ama guardian dalı current_guardian_child_ids() org-agnostik (send_
  -- message'daki AYNI gerekçe) — HER İKİ dal için de çocuğun GERÇEKTEN p_org'a
  -- ait olduğu burada doğrulanır (org-B'nin başka org'un çocuğunu p_org'unu
  -- kendi org'u vererek sorgulaması bu adımda 'yetkisiz' ile düşer).
  if not exists (
    select 1 from children where id = p_child and organization_id = p_org and deleted_at is null
  ) then
    raise exception 'yetkisiz';
  end if;

  -- G20 Faz 3b (S5, K2 CERRAHİ) — lokasyon kapısı YALNIZ v_is_staff dalına:
  -- guardian (v_is_guardian) BU KONTROLE HİÇ GİRMEZ, current_location_ids
  -- parent için boş küme döneceğinden tüm gövdeye uygulanırsa veli kendi
  -- çocuğunun sağlık özetini bile göremezdi.
  if v_is_staff and not exists (
    select 1 from children where id = p_child and organization_id = p_org
      and location_id in (select public.current_location_ids(p_org))
  ) then
    raise exception 'yetkisiz';
  end if;

  -- G26 Bölüm 7 Görev 2 — IP dar dolumu (D3): TÜM kapılar geçildikten SONRA;
  -- yetkisiz denemeler request_ip()'i HİÇ çağırmaz (transaction zaten düşer,
  -- bu satıra hiç varılmaz).
  v_ip := public.request_ip();

  -- Rıza durumu — save_health_profile'daki AYNI ifade (TASARIM KARARI 1).
  v_riza_var := exists (
    select 1 from consents c
    where c.organization_id = p_org
      and c.subject_type = 'child'
      and c.subject_id = p_child
      and c.consent_type = 'health_data'
      and c.granted
      and c.revoked_at is null
  );

  if v_is_staff then
    -- owner/admin/teacher-of-child: TAM veri (riza_var yalnız BİLGİ amaçlı).
    select chp.special_condition into v_special_condition
    from child_health_profiles chp
    where chp.child_id = p_child and chp.organization_id = p_org;

    -- G26 Bölüm 7 Görev 2 — okuma-olayı: veri DÖNDÜ (dal-tabanlı — special_
    -- condition NULL olsa BİLE, profili olmayan çocuğa erişim izsiz kalmaz).
    insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff, ip)
    values (p_org, auth.uid(), 'health.viewed', 'child', p_child,
            jsonb_build_object('kaynak', 'ozet'), v_ip);

    return jsonb_build_object('special_condition', v_special_condition, 'riza_var', v_riza_var);
  end if;

  -- guardian-of-child: rıza YOKSA maskele (null) — UI maske metnini kendisi
  -- basar (spec kararı, brief Adım 2 son cümlesi).
  if v_riza_var then
    select chp.special_condition into v_special_condition
    from child_health_profiles chp
    where chp.child_id = p_child and chp.organization_id = p_org;

    -- G26 Bölüm 7 Görev 2 — okuma-olayı: rızalı veli GERÇEKTEN veri aldı.
    insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff, ip)
    values (p_org, auth.uid(), 'health.viewed', 'child', p_child,
            jsonb_build_object('kaynak', 'ozet'), v_ip);

    return jsonb_build_object('special_condition', v_special_condition, 'riza_var', true);
  end if;

  -- rıza YOK — erişim GERÇEKLEŞMEDİ (maskeli dönüş); satır YAZILMAZ (D2/D4).
  return jsonb_build_object('special_condition', null, 'riza_var', false);
end;
$$;

revoke execute on function public.get_child_health_summary(uuid, uuid) from public;
revoke execute on function public.get_child_health_summary(uuid, uuid) from anon;
revoke execute on function public.get_child_health_summary(uuid, uuid) from authenticated;
grant  execute on function public.get_child_health_summary(uuid, uuid) to authenticated, service_role;

-- ════════════════════════════════════════════════════════════════════
-- 3. log_pii_view — TABAN: 20260818130000_g26_maskeleme_log.sql:45-97
--    BİREBİR (kapı sırası 1) kapalı girdi 2) rol 3) satır guard'ı 4) insert
--    DOKUNULMADI). Yalnız `ip` eklendi.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.log_pii_view(p_org uuid, p_entity_type text, p_entity_id uuid, p_field text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text := coalesce(public.current_role(p_org), '');
  v_ip inet;
begin
  -- Kapalı girdi listesi — entity_type × field eşleşmesi KESİN, başka her
  -- kombinasyon (bilinmeyen entity_type VEYA o entity_type'a ait olmayan
  -- field) erken reddedilir.
  if not (
    (p_entity_type = 'child' and p_field in ('guardian_phone', 'guardian_email'))
    or (p_entity_type = 'staff_member' and p_field in ('phone', 'email'))
  ) then
    raise exception 'gecersiz_girdi';
  end if;

  -- Rol kapısı (entity_type'a göre dallanır).
  if p_entity_type = 'child' then
    if not (public.role_can(v_role, 'org.staff') or public.role_can(v_role, 'children.finance')) then
      raise exception 'yetkisiz';
    end if;
  else
    if not public.role_can(v_role, 'staff.manage') then
      raise exception 'yetkisiz';
    end if;
  end if;

  -- Satır guard'ı (org korelasyonu) — çapraz-org p_entity_id erken
  -- 'yetkisiz' düşürür (audit_log'a HİÇBİR şey yazılmadan).
  if p_entity_type = 'child' then
    if not exists (
      select 1 from children c
      where c.id = p_entity_id and c.organization_id = p_org and c.deleted_at is null
    ) then
      raise exception 'yetkisiz';
    end if;
  else
    if not exists (
      select 1 from staff_members s
      where s.id = p_entity_id and s.organization_id = p_org
    ) then
      raise exception 'yetkisiz';
    end if;
  end if;

  -- G26 Bölüm 7 Görev 2 — IP dar dolumu (D3), TÜM kapılar geçildikten SONRA.
  v_ip := public.request_ip();

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff, ip)
  values (p_org, auth.uid(), 'pii.viewed', p_entity_type, p_entity_id,
          jsonb_build_object('entity_type', p_entity_type, 'field', p_field), v_ip);
end;
$$;

revoke execute on function public.log_pii_view(uuid, text, uuid, text) from public;
revoke execute on function public.log_pii_view(uuid, text, uuid, text) from anon;
revoke execute on function public.log_pii_view(uuid, text, uuid, text) from authenticated;
grant  execute on function public.log_pii_view(uuid, text, uuid, text) to authenticated, service_role;

-- ════════════════════════════════════════════════════════════════════
-- 4. log_data_export — TABAN: 20260821120000_g26_haklar_export.sql:57-101
--    BİREBİR (kapı sırası 1) kimlik 2) velilik-bağı 3) dallı insert
--    DOKUNULMADI). Yalnız `ip` eklendi — İKİ insert dalı da (çocuk paketi +
--    veli kendi verisi) alır.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.log_data_export(p_organization_id uuid, p_child_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_guardian_id uuid;
  v_ip inet;
begin
  -- Kimlik kapısı (veli zinciri) — 20260805110000_veli_portali_rpc.sql:145-147
  -- AYNEN.
  select id into v_guardian_id from guardians
   where organization_id = p_organization_id and user_id = auth.uid() and deleted_at is null;
  if not found then raise exception 'yetkisiz'; end if;

  -- Velilik-bağı kapısı — YALNIZ p_child_id DOLUYSA çalışır (create_kvkk_
  -- request'in AYNI iki kontrolü, 20260821110000_g26_haklar_talep.sql:97-107).
  -- current_guardian_child_ids() org-agnostiktir — org-korelasyon kontrolü
  -- BİLİNÇLİ KORUNUR (SİLİNMEZ).
  if p_child_id is not null then
    if not exists (
      select 1 from children
       where id = p_child_id and organization_id = p_organization_id and deleted_at is null
    ) then
      raise exception 'yetkisiz';
    end if;

    if p_child_id not in (select public.current_guardian_child_ids()) then
      raise exception 'yetkisiz';
    end if;
  end if;

  -- G26 Bölüm 7 Görev 2 — IP dar dolumu (D3), TÜM kapılar geçildikten SONRA.
  v_ip := public.request_ip();

  -- Audit insert — dallı. PII/serbest metin YASAK, diff YALNIZ `kapsam`
  -- anahtarını taşır.
  if p_child_id is not null then
    insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff, ip)
    values (p_organization_id, auth.uid(), 'data.exported', 'child', p_child_id,
            jsonb_build_object('kapsam', 'veli_paketi'), v_ip);
  else
    insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff, ip)
    values (p_organization_id, auth.uid(), 'data.exported', 'guardian', v_guardian_id,
            jsonb_build_object('kapsam', 'veli_kendi_verisi'), v_ip);
  end if;
end;
$$;

revoke execute on function public.log_data_export(uuid, uuid) from public;
revoke execute on function public.log_data_export(uuid, uuid) from anon;
revoke execute on function public.log_data_export(uuid, uuid) from authenticated;
grant  execute on function public.log_data_export(uuid, uuid) to authenticated, service_role;
