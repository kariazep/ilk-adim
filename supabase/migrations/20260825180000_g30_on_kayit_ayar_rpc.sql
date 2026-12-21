-- G30 Faz 5/C kapanış dilimi (J1) — Adım 1'in kendi kart boşluğunu kapatır:
-- prereg_settings'e YALNIZ select grantı vardı (TASARIM KARARI 1), aç/kapat/
-- dönem/kod DEĞİŞTİREN bir yazma RPC'si hiç yazılmamıştı (Adım 2'nin
-- /settings/prereg'i bu yüzden salt-okunur kurulmuştu — kart §9 YASAK'ının
-- "supabase/** dokunulmaz, eksik bulursan DUR ve raporla" maddesi doğru
-- işletildi). Bu migration YALNIZ o eksik RPC'yi ekler; şema/tablo/RLS/grant
-- YAPISINA DOKUNULMAZ (20260825150000'in TAMAMI append-only kalır).
--
-- İSKELET: 20260815130000_g23_bulten_rpc.sql:711-833 (save_bulletin_settings —
-- üç kapı + jsonb_typeof fail-closed + audit diff, ANA emsal) + bu dosyanın
-- KENDİ Adım 1 kartından promote_prereg_submission (20260825150000:797-894 —
-- p_org uuid DOĞRUDAN parametre, ozellik_yok kapısı, üçlü revoke) + save_
-- application'ın period regex+aritmetik kapısı (20260819140000_g26_riza_ui_
-- rpc.sql:281-287, BİREBİR).
--
-- jsonb GÖVDE ANAHTARLARI snake_case SEÇİLDİ (isOpen/period/notice DEĞİL) —
-- repodaki TÜM diğer RPC gövdeleri (promote_prereg_submission'ın priority_
-- flags/location_id'si, submit_prereg'in child_first_name'i, vb.) snake_case;
-- bu RPC'yi tek başına camelCase yapmak yeni bir konvansiyon İCAT EDERDİ —
-- görev kartının düz-metin özeti (isOpen/period/notice) burada SADECE ALAN
-- ADLARINI anlatıyordu, sözdizimini DİKTE ETMİYORDU.
--
-- KOD ÜRETİMİ — TASARIM KARARI (kart J1 AYNEN): karışabilir karakterler
-- (0/O/1/I/L) HARİÇ 31 karakterlik alfabe, 8 haneli, prereg_settings.
-- prereg_code'un GLOBAL unique kısıtına (20260825150000:95) çarpışırsa
-- en fazla 5 kez yeniden dener; 5. denemede de çarpışırsa 'gecersiz_durum'.
-- İstemciden gelen bir kod ASLA okunmaz — güvenlik/numaralandırma
-- sızdırmazlığı sunucuda kalır (TASARIM KARARI 8'in ruhu). Mevcut satırda
-- kod KORUNUR; yalnız `p->'yenile_kod' = true` iken yeniden üretilir.
--
-- Audit diff'te PII YOK (kart J1 AYNEN) — yalnız is_open + period; notice
-- (serbest metin, teorik olarak kişisel veri taşıyabilir) ve prereg_code
-- (kimliksiz ama gereksiz) diff'e KONMAZ.
--
-- ⚠ HOSTED anon AUTO-GRANT UYARISI (20260823100000_g27_medya_anon_revoke.sql
-- başlık yorumu AYNEN) — bu YENİ bir fonksiyon (`create or replace` DEĞİL),
-- hosted Supabase'de default privileges yeni fonksiyona `anon`'a DOĞRUDAN
-- bir execute grant'ı basar; üçlü revoke bloğu bu yüzden ZORUNLUDUR (`to
-- anon` YASAK — kart AYNEN).
--
-- GERİ ALMA:
--   drop function if exists public.save_prereg_settings(uuid, jsonb);

create function public.save_prereg_settings(p_org uuid, p jsonb)
returns jsonb
language plpgsql
security definer
-- ⚠ S1 (5/C güvenlik düzeltmesi) — `gen_random_bytes` pgcrypto'dan gelir ve
-- bu okulda `extensions` şemasında kurulu, `public` DEĞİL (Supabase'in
-- standart yerleşimi — 20260803130000_kura_rpc.sql:70-78'in AYNI dersi,
-- canlı doğrulanmış). Yalnız `public` bırakmak "function does not exist"
-- ile kırar (yerel scratchpad'de BİZZAT YAKALANDI).
set search_path = public, extensions
as $$
declare
  v_role text := coalesce(public.current_role(p_org), '');
  v_existing prereg_settings%rowtype;
  v_is_new boolean;
  v_is_open_raw jsonb := p->'is_open';
  v_is_open boolean;
  v_period text;
  v_notice text;
  v_yenile_kod boolean;
  v_code text;
  v_charset text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; -- 0/O/1/I/L HARİÇ
  v_code_len int := 8;
  v_tries int;
  v_i int;
  v_bayt int;
  v_diff jsonb := '{}'::jsonb;
begin
  -- Kapı 1: yetkisiz.
  if not public.role_can(v_role, 'lottery.manage') then
    raise exception 'yetkisiz';
  end if;

  -- Kapı 2: abonelik_yok.
  if not exists (
    select 1 from subscriptions s where s.organization_id = p_org and s.status in ('active', 'trialing')
  ) then
    raise exception 'abonelik_yok';
  end if;

  -- Kapı 3: ozellik_yok — promote_prereg_submission'ın kapısıyla SİMETRİK
  -- (20260825150000:826-828).
  if not public.effective_feature(p_org, 'lottery') then
    raise exception 'ozellik_yok';
  end if;

  -- Kapı 4: girdi — is_open fail-closed jsonb okuma (bulletin_settings
  -- kalıbı AYNEN: anahtar-yok ≠ null, `is null or jsonb_typeof<>` ikisini de
  -- yakalar).
  if v_is_open_raw is null or jsonb_typeof(v_is_open_raw) <> 'boolean' then
    raise exception 'gecersiz_girdi';
  end if;
  v_is_open := (p->>'is_open')::boolean;

  v_period := nullif(trim(coalesce(p->>'period', '')), '');
  if v_is_open then
    -- save_application'ın period kapısıyla BİREBİR (20260819140000:281-287).
    if v_period is null or v_period !~ '^\d{4}-\d{4}$' then
      raise exception 'gecersiz_girdi';
    end if;
    if (substring(v_period from 6 for 4))::int <> (substring(v_period from 1 for 4))::int + 1 then
      raise exception 'gecersiz_girdi';
    end if;
  end if;
  -- is_open=false iken period doğrulanmaz/zorunlu değildir (tablo CHECK'i
  -- `prereg_settings_period_check` İLE AYNI serbestlik — 20260825150000:99-101).

  v_notice := nullif(trim(coalesce(p->>'notice', '')), '');
  if v_notice is not null and char_length(v_notice) > 500 then
    raise exception 'gecersiz_girdi';
  end if;

  v_yenile_kod := coalesce((p->>'yenile_kod')::boolean, false);

  select * into v_existing from prereg_settings where organization_id = p_org for update;
  v_is_new := not found;

  if v_is_new or v_yenile_kod then
    v_tries := 0;
    loop
      v_tries := v_tries + 1;
      v_code := '';
      -- ⚠ SQL'in yerleşik rastgele üretecinin çağrı sözdizimi (parantezli
      -- hâli) BİLEREK bu yorumda YAZILMAZ — S3'ün regresyon kapısı
      -- pg_get_functiondef'in KENDİ metnini tarar, o çağrı burada literal
      -- geçseydi kapıyı yanlış-pozitife düşürürdü. O üreteç kriptografik
      -- OLMAYAN, seed'lenebilir bir PRNG'dir (kura_shuffle.sql:4 zaten
      -- sıralamada bu üretecin kullanımını YASAKLIYOR). Bu değer bir erişim
      -- kapısıdır (TK 8 — numaralandırma sızdırmazlığı); gen_random_bytes()
      -- pgcrypto'dan gelir ve repo'da kura seed'i de bununla üretilir
      -- (20260803130000:38). Modulo yanlılığı rejection sampling ile
      -- giderilir (tek bayt çekilir, charset uzunluğunun tam katı dışına
      -- düşerse yeniden çekilir).
      for v_i in 1..v_code_len loop
        loop
          v_bayt := get_byte(gen_random_bytes(1), 0);
          exit when v_bayt < (256 / length(v_charset))::int * length(v_charset);
        end loop;
        v_code := v_code || substr(v_charset, (v_bayt % length(v_charset)) + 1, 1);
      end loop;
      exit when not exists (select 1 from prereg_settings where prereg_code = v_code);
      if v_tries >= 5 then
        raise exception 'gecersiz_durum';
      end if;
    end loop;
  else
    -- Mevcut satırda kod KORUNUR — istemciden gelen bir kod ASLA okunmaz.
    v_code := v_existing.prereg_code;
  end if;

  insert into prereg_settings (organization_id, is_open, period, notice, prereg_code, updated_by)
  values (p_org, v_is_open, v_period, v_notice, v_code, auth.uid())
  on conflict (organization_id) do update set
    is_open = excluded.is_open,
    period = excluded.period,
    notice = excluded.notice,
    prereg_code = excluded.prereg_code,
    updated_by = excluded.updated_by;

  -- Audit diff PII TAŞIMAZ — yalnız is_open + period (kart J1 AYNEN).
  if v_is_new then
    v_diff := jsonb_build_object('is_open', v_is_open, 'period', v_period);
  else
    if v_existing.is_open is distinct from v_is_open then
      v_diff := v_diff || jsonb_build_object('is_open', v_is_open);
    end if;
    if v_existing.period is distinct from v_period then
      v_diff := v_diff || jsonb_build_object('period', v_period);
    end if;
  end if;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (p_org, auth.uid(), 'prereg.settings_saved', 'prereg_settings', p_org, v_diff);

  return jsonb_build_object('is_open', v_is_open, 'period', v_period, 'notice', v_notice, 'prereg_code', v_code);
end;
$$;

revoke execute on function public.save_prereg_settings(uuid, jsonb) from public;
revoke execute on function public.save_prereg_settings(uuid, jsonb) from anon;
revoke execute on function public.save_prereg_settings(uuid, jsonb) from authenticated;
grant  execute on function public.save_prereg_settings(uuid, jsonb) to authenticated, service_role;
