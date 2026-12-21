-- G25 Faz 3a — iki aşamalı doğrulama (TOTP 2FA): üç `security definer` RPC
-- (`mfa_oturumlarim`, `consume_mfa_recovery_code`, `replace_mfa_recovery_codes`).
-- Kaynak: docs/plans/25-iki-asamali-dogrulama.md Faz 3 + **M5 revizyonu**
-- (S5 görev kartı gerekçesi): oturum listesi bir Edge Function AKSİYONU
-- DEĞİL, doğrudan istemcinin çağırdığı bir RPC'dir — EF katmanı burada hiçbir
-- iş kuralı EKLEMİYOR (kullanıcı yalnız KENDİ oturumlarını görebilir, karar
-- tamamen `auth.uid()`'e dayanıyor), yükseltilmiş yetki `security definer`
-- fonksiyonda ZATEN kapsüllü, ve bu yol `service_role`'ü oturum verisine HİÇ
-- YAKLAŞTIRMIYOR (EF servis anahtarını taşımaz, yalnız istemcinin kendi JWT'si
-- fonksiyonu çağırır).
--
-- NEDEN RPC (ölçümle, uydurma DEĞİL):
--   select has_table_privilege('service_role','auth.sessions','select');  -- f
--   (yerel stack'te doğrulandı, 2026-08-17) — `service_role` dahi
--   `auth.sessions`'ı DOĞRUDAN okuyamaz (GoTrue şeması kilitli); `auth` şeması
--   PostgREST'e de açık DEĞİL (`config.toml:13` → `schemas = ["public",
--   "graphql_public"]`, `auth` listede YOK). İki olgu birlikte: oturum listesi
--   `security definer` bir `public` fonksiyonu DIŞINDA hiçbir yoldan okunamaz.
-- `consume_mfa_recovery_code`/`replace_mfa_recovery_codes` içinse gerekçe
-- `finalize_media_row` doktrinidir (`manage-media/index.ts:429-437`,
-- `20260807140000_media_db_cifti.sql`): DB yazımı + audit izi TEK
-- transaction'da olmalı — EF çökerse/ağ koparsa "satır VAR ama audit izi YOK"
-- (ya da "kod tüketildi ama faktör silinmedi") biçiminde yarım/izsiz bir yazım
-- YAPISAL OLARAK imkansız hale gelir.
--
-- search_path duruşu ve grant gerekçesi (fonksiyon başına):
--   - `mfa_oturumlarim`: `set search_path = auth, public` — `mfa_dogrulanmis_
--     faktor_var()` (20260817110000) İLE AYNI duruş; gövde `auth.sessions`'ı
--     zaten şema-nitelikli çağırır, `search_path` yine de sabitlenir (arama
--     yolu enjeksiyonuna karşı savunma, fonksiyon `stable`/salt-okunur olsa
--     da). `authenticated`'a EXECUTE verilir (istemci DOĞRUDAN çağırır) —
--     `anon`'a VERİLMEZ (oturumu olmayan kimse çağıramaz; `auth.uid()` NULL
--     dönerse sorgu 0 satır verir ama yine de yetkisiz çağrıya kapı
--     AÇILMAZ). `p_user_id` PARAMETRESİ YOK: `auth.uid()` OTORİTEDİR —
--     kullanıcı başkasının oturumunu isteyemez; bu, parametre almamanın TEK
--     ve YETERLİ gerekçesidir.
--   - `consume_mfa_recovery_code`/`replace_mfa_recovery_codes`: `set
--     search_path = public` — `finalize_media_row`/`delete_media_row` İLE
--     AYNI duruş (yalnız `public` şemasındaki `mfa_recovery_codes`/`audit_log`
--     okunur/yazılır). İkisi de yalnız `service_role`'e açılır — istemci
--     (`authenticated`) bunları ASLA çağırmaz, kapı sırası (kimlik doğrulama/
--     hız sınırı/aal2 kontrolü) `manage-mfa` Edge Function'ında (Faz 3b) kalır;
--     bu iki RPC yalnız EF'in ZATEN yetkilendirdiği yazmayı ATOMİKLEŞTİRİR,
--     kendi başına YENİ bir yetki kararı VERMEZ (media RPC'lerinin "KAPI
--     SORUMLULUĞU DEĞİŞMEZ" ilkesiyle AYNI, `20260807140000:21-30`).
--
-- `consume_mfa_recovery_code`'da `organization_id = null` BİLİNÇLİDİR — bu
-- auth-seviyesi, kullanıcının KENDİ başlattığı bir eylemdir; kullanıcı birden
-- çok org'a üye olabilir, keyfî bir org'a yazmak yanıltıcı olurdu
-- (`audit_log.organization_id` nullable, `references organizations(id) on
-- delete set null`, `20260727223254_operations.sql:71` — ölçüldü). Diff
-- YALNIZ `target_user_id` taşır; kod, hash veya faktör id'si diff'e ASLA
-- girmez (§7.2c veri minimizasyonu, `packages/shared/src/audit-actions.ts:
-- 255-266`'daki katalog yorumuyla AYNI ilke — action anahtarları ORADA
-- ÖNCEDEN kayıtlıdır: `member.2fa_reset`/`member.2fa_recovery_used`).
--
-- İskelet emsali: 20260817110000_g25_mfa_aal_politika.sql:1-49 (başlık/GERİ
-- ALMA biçimi, `security definer` + dar grant kalıbı), 20260816100000_g24_
-- uyari_sema.sql:1-62 (başlık disiplini), 20260807140000_media_db_cifti.sql:
-- 51-93 (tek-transaction definer RPC + audit insert + ÜÇLÜ revoke/dar grant).
--
-- Bu migration `auth` şemasına HİÇBİR DDL uygulamaz (`auth.sessions`/`auth.
-- mfa_factors` salt okunur referans); Edge Function/istemci kodu/`config.
-- toml`'a DOKUNULMAZ (Faz 3b'nin konusu).
--
-- GERİ ALMA:
--   drop function if exists public.replace_mfa_recovery_codes(uuid, text[]);
--   drop function if exists public.consume_mfa_recovery_code(uuid, text);
--   drop function if exists public.mfa_oturumlarim();

-- ════════════════════════════════════════════════════════════════════
-- 1. mfa_oturumlarim() — istemci DOĞRUDAN çağırır (authenticated).
--    `host(s.ip)` — `inet` tipi PostgREST'te ham gitmesin diye metne
--    çevrilir. `refresh_token_hmac_key`/`tag`/`oauth_client_id` gibi hassas
--    kolonlar DÖNDÜRÜLMEZ (veri minimizasyonu §7.2c) — dönüş tipi yalnız altı
--    zararsız alanla SINIRLIDIR. `not_after` dolmuş (süresi geçmiş) oturumlar
--    filtrelenir — kullanıcıya artık geçerli olmayan bir oturum GÖSTERİLMEZ.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.mfa_oturumlarim()
returns table (
  oturum_id uuid,
  olusturma timestamptz,
  son_yenileme timestamptz,
  aal text,
  tarayici text,
  ip text
)
language sql
stable
security definer
set search_path = auth, public
as $$
  select s.id, s.created_at, s.refreshed_at, s.aal::text, s.user_agent, host(s.ip)
    from auth.sessions s
   where s.user_id = (select auth.uid())
     and (s.not_after is null or s.not_after > now())
   order by s.refreshed_at desc nulls last, s.created_at desc;
$$;
revoke execute on function public.mfa_oturumlarim() from public, anon;
grant execute on function public.mfa_oturumlarim() to authenticated;

-- ════════════════════════════════════════════════════════════════════
-- 2. consume_mfa_recovery_code(p_user_id, p_code_hash) — yalnız service_role.
--    TEK atomik UPDATE ... RETURNING: aynı kodu iki eş zamanlı istek TÜKETEMEZ
--    (ikinci istek `used_at is null` koşuluna artık uymadığı için `not found`
--    döner — `record_payment`/`cancel_invoice`'un `for update` kilit ilkesiyle
--    AYNI sonucu, burada tekil satır UPDATE'in doğal atomikliğiyle sağlar).
--    Audit satırı AYNI transaction'da yazılır — kod tüketimi ile audit izi
--    ARASINDA yarım kalma YOKTUR.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.consume_mfa_recovery_code(p_user_id uuid, p_code_hash text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare v_id uuid;
begin
  update mfa_recovery_codes
     set used_at = now()
   where user_id = p_user_id and code_hash = p_code_hash and used_at is null
  returning id into v_id;                       -- TEK atomik UPDATE: aynı kodu iki eşzamanlı istek tüketemez

  if v_id is null then
    return false;                               -- geçersiz VEYA zaten kullanılmış
  end if;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (null, p_user_id, 'member.2fa_recovery_used', 'user', p_user_id,
          jsonb_build_object('target_user_id', p_user_id));
  return true;
end;
$$;
revoke execute on function public.consume_mfa_recovery_code(uuid, text) from public, anon, authenticated;
grant execute on function public.consume_mfa_recovery_code(uuid, text) to service_role;

-- ════════════════════════════════════════════════════════════════════
-- 3. replace_mfa_recovery_codes(p_user_id, p_hashes) — yalnız service_role.
--    delete+insert TEK transaction: "kodsuz kalma" (eskiler silindi ama
--    yeniler yazılamadı) YAPISAL OLARAK imkansızdır — ya ikisi de olur ya
--    hiçbiri (rollback). Tam 10 hash ZORUNLU (`raise exception` ile fail-fast)
--    — kısmi bir kurtarma-kodu seti kullanıcıyı yanıltır.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.replace_mfa_recovery_codes(p_user_id uuid, p_hashes text[])
returns int
language plpgsql
security definer
set search_path = public
as $$
declare v_count int;
begin
  if p_hashes is null or array_length(p_hashes, 1) is null or array_length(p_hashes, 1) <> 10 then
    raise exception 'gecersiz_girdi: tam 10 hash beklenir';
  end if;

  delete from mfa_recovery_codes where user_id = p_user_id;
  insert into mfa_recovery_codes (user_id, code_hash)
  select p_user_id, unnest(p_hashes);
  get diagnostics v_count = row_count;
  return v_count;                               -- delete+insert TEK transaction: "kodsuz kalma" yapisal olarak imkansiz
end;
$$;
revoke execute on function public.replace_mfa_recovery_codes(uuid, text[]) from public, anon, authenticated;
grant execute on function public.replace_mfa_recovery_codes(uuid, text[]) to service_role;
