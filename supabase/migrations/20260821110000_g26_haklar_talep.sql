-- G26 Bölüm 6 Görev 2 — veri sahibi hakları zincirinin İKİNCİ görevi: TALEP
-- AKIŞI sertleştirme + genişletme (D2/D6/D7). `kvkk_requests` bugün üç
-- eksikle çalışıyordu: (a) `child_id NOT NULL` olduğu için veli KENDİ verisi
-- için talep AÇAMIYORDU; (b) `duzeltme` talebi hiçbir doğrulama olmadan
-- "işlendi" işaretlenebiliyordu — `resolve_kvkk_request`'in `duzeltme` dalı
-- BOŞTU; (c) talep açma audit YAZMIYORDU ve çözüm audit'i `resolution_note`
-- SERBEST METNİNİ `audit_log.diff`'e taşıyordu (§7.2c yasağına aykırı — G26
-- Bölüm 5 devir maddesi #5). Bu migration üçünü birden kapatır ve talebe
-- yapılandırılmış "konu" (topic) alanı ekler.
--
-- Kaynak: G26 Bölüm 6 Görev 2 görev kartı (Opus) §3.2-3.4. İskelet:
-- create_kvkk_request TABAN — 20260805110000_veli_portali_rpc.sql:135-182
-- (güncel tek tanım). resolve_kvkk_request TABAN — 20260820120000_g26_
-- saklama_rpc.sql:62-129 (güncel tek tanım — ESKİ tanımlardan KOPYALANMADI).
-- PGRST203 aşırı-yükleme sigortası (önce `drop function`) — 20260819110000_
-- g26_riza_rpc.sql:51 (`set_consent` için AYNI hamle).
--
-- NE YAPMADIĞI (bağlayıcı sınır — bu görevin KAPSAMI DIŞI):
--   * `invoices`/`payments`/`purge_departed_children`/`restricted_at`'a
--     DOKUNULMAZ (Görev 1'in işi, 20260821100000_g26_haklar_kisitlama.sql).
--   * `kvkk_requests`'in RLS politikaları DEĞİŞTİRİLMEZ / yeni policy
--     EKLENMEZ — `kvkk_requests_guardian_select`/`kvkk_requests_staff_select`
--     (20260804220414_veli_portali_sema.sql:32-36) `child_id`'ye HİÇ bakmaz,
--     null satırlarla doğru çalışır.
--   * `kvkk_requests.child_id` FK'sinin `on delete cascade`'i DEĞİŞTİRİLMEZ
--     (nullable olması cascade'i bozmaz — 72_g26_saklama.sql:472-475 bu
--     davranışı bilinçli olarak assert eder).
--   * `topic` ZORUNLU YAPILMAZ (eski satırlar null kalır).
--   * `guardians` için SOFT-DELETE eden bir yol AÇILMAZ — yalnız `resolve_
--     kvkk_request`'in kendi-veri silme dalı bu alana bakan bir DOĞRULAMA
--     kapısı kurar (idari silme yolu ayrı bir görevin kapsamıdır).
--   * `upsert_child_with_guardians`'a DOKUNULMAZ.
--   * Hukuki metin/süre YAZILMAZ.
--
-- GERİ ALMA (ters sırada):
--   drop function if exists public.resolve_kvkk_request(uuid, uuid, text, text);
--   -- resolve_kvkk_request: önceki tanım 20260820120000_g26_saklama_rpc.sql:62-129
--   --   — oradan `create or replace function` ile geri yükle (grant'lar :132-135).
--   drop function if exists public.create_kvkk_request(uuid, uuid, text, text, text);
--   -- create_kvkk_request: önceki tanım 20260805110000_veli_portali_rpc.sql:135-182
--   --   — oradan `create or replace function` ile geri yükle (grant'lar :245-246).
--   comment on column kvkk_requests.topic is null;
--   comment on column kvkk_requests.child_id is null;
--   alter table kvkk_requests drop column topic;
--   alter table kvkk_requests alter column child_id set not null;
--   -- ⚠ NOT NULL'a dönüş yalnız null satır KALMAMIŞSA mümkündür

-- ════════════════════════════════════════════════════════════════════
-- 1. Şema — D6 (kendi-veri talebi) + D7 (yapılandırılmış konu alanı).
-- ════════════════════════════════════════════════════════════════════

alter table kvkk_requests alter column child_id drop not null;

alter table kvkk_requests
  add column topic text
  check (topic is null or topic in ('iletisim','kimlik','saglik','diger'));

comment on column kvkk_requests.child_id is
  'null = talep velinin KENDİSİ hakkında (D6); dolu = talep belirli bir çocuk hakkında. FK on delete cascade DEĞİŞMEDİ (72_g26_saklama.sql:472-475).';
comment on column kvkk_requests.topic is
  'Kapalı liste: iletisim/kimlik/saglik/diger (D7). NULL = konu belirtilmedi (eski satırlar + isteğe bağlı alan — ZORUNLU DEĞİL).';

-- RLS policy'leri BİLEREK DEĞİŞMEDİ — kvkk_requests_guardian_select/
-- kvkk_requests_staff_select (20260804220414_veli_portali_sema.sql:32-36)
-- guardian_id/current_role'a bakar, child_id'ye HİÇ dokunmaz; null satırlarla
-- da doğru çalışır. Yeni indeks de EKLENMEDİ (mevcut ikisi child_id
-- içermiyor).

-- ════════════════════════════════════════════════════════════════════
-- 2. create_kvkk_request — YENİ sürüm (D6 kendi-veri dalı + D7 topic + audit).
--    İmza değişiyor (p_topic eklendi) — PGRST203 aşırı-yükleme tuzağı için
--    ÖNCE açık `drop function` (20260819110000_g26_riza_rpc.sql:51 emsali).
-- ════════════════════════════════════════════════════════════════════

drop function if exists public.create_kvkk_request(uuid, uuid, text, text);

create function public.create_kvkk_request(
  p_org uuid, p_child uuid, p_type text, p_note text, p_topic text default null)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_guardian_id uuid;
  v_request_id uuid;
begin
  -- Kimlik kapısı — TABAN (20260805110000:145-147) AYNEN.
  select id into v_guardian_id from guardians
   where organization_id = p_org and user_id = auth.uid() and deleted_at is null;
  if not found then raise exception 'yetkisiz'; end if;

  -- Velilik-bağı kapıları — YALNIZ p_child DOLUYSA çalışır (D6: p_child NULL
  -- İSE talep velinin KENDİSİ hakkındadır, yukarıdaki kimlik kapısı TEK
  -- BAŞINA yeterlidir — org-kapsamlı bir çocuk sorgusu GEREKMEZ).
  -- current_guardian_child_ids() org-agnostiktir; org-korelasyon kontrolü
  -- (düzeltme turu 1 Important 1 — TABAN yorumu) BİLİNÇLİ olarak KORUNUR.
  if p_child is not null then
    if not exists (
      select 1 from children where id = p_child and organization_id = p_org and deleted_at is null
    ) then
      raise exception 'yetkisiz';
    end if;

    if p_child not in (select public.current_guardian_child_ids()) then
      raise exception 'yetkisiz';
    end if;
  end if;

  -- Girdi kapısı.
  if p_type not in ('silme','duzeltme') then
    raise exception 'gecersiz_girdi';
  end if;
  if p_topic is not null and p_topic not in ('iletisim','kimlik','saglik','diger') then
    raise exception 'gecersiz_girdi';
  end if;

  -- Mükerrer kilidi — ÖZNE BAZLI (D6). `is not distinct from` ZORUNLU:
  -- p_child NULL iken ham `child_id = p_child` üç değerli mantıkta HER ZAMAN
  -- NULL döner ve `exists` asla doğru olmaz — kilit SESSİZCE devre dışı
  -- kalırdı (NOT IN ile AYNI sınıf NULL tuzağı).
  --
  -- Bilinçli davranış değişikliği: ESKİ kilit guardian_id'yi süzmüyordu —
  -- yani aynı çocuk için AYNI türde bekleyen bir talep varsa, o çocuğun
  -- İKİNCİ velisi de (kendi guardian_id'si farklı olsa bile) kilitleniyordu.
  -- Artık kilit guardian_id'ye de bakar: her veri sahibi kendi başvurusunu
  -- açabilir, bir velinin bekleyen talebi diğerini ENGELLEMEZ. Bu davranışa
  -- dayanan mevcut bir test/assert repoda YOKTUR (task-2-brief doğrulandı).
  if exists (
    select 1 from kvkk_requests
     where organization_id = p_org
       and guardian_id = v_guardian_id
       and child_id is not distinct from p_child
       and request_type = p_type
       and status = 'bekliyor'
  ) then
    raise exception 'zaten_var';
  end if;

  insert into kvkk_requests (organization_id, guardian_id, child_id, request_type, note, topic)
  values (p_org, v_guardian_id, p_child, p_type, p_note, p_topic)
  returning id into v_request_id;

  -- Audit — D7/§7.2c. `p_note` (serbest metin) YAZILMAZ; diff yalnız tip +
  -- konu (kapalı küme) + çocuk id'si taşır.
  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (p_org, auth.uid(), 'kvkk_request.created', 'kvkk_request', v_request_id,
          jsonb_build_object('request_type', p_type, 'topic', p_topic, 'child_id', p_child));

  return v_request_id;
end;
$$;

revoke execute on function public.create_kvkk_request(uuid, uuid, text, text, text) from public;
revoke execute on function public.create_kvkk_request(uuid, uuid, text, text, text) from anon;
revoke execute on function public.create_kvkk_request(uuid, uuid, text, text, text) from authenticated;
grant  execute on function public.create_kvkk_request(uuid, uuid, text, text, text) to authenticated, service_role;

-- ════════════════════════════════════════════════════════════════════
-- 3. resolve_kvkk_request — YENİ sürüm (D2 duzeltme kapısı + D6 kendi-veri
--    silme kolu + audit'ten serbest metin çıkarma). İmza DEĞİŞMEDİ (uuid,
--    uuid, text, text) — TABAN (20260820120000:62-129) gövdesi BİREBİR,
--    yalnız aşağıdaki üç blok değişti.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.resolve_kvkk_request(p_org uuid, p_request uuid, p_status text, p_resolution_note text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_req kvkk_requests%rowtype;
begin
  if not public.role_can(coalesce(public.current_role(p_org), ''), 'org.admin') then
    raise exception 'yetkisiz';
  end if;

  -- FOR UPDATE: satır kilidi (Aşama 11 deseni — TABAN yorumu AYNEN).
  select * into v_req from kvkk_requests
   where id = p_request and organization_id = p_org and status = 'bekliyor'
   for update;
  if not found then raise exception 'gecersiz_girdi'; end if;

  if p_status not in ('islendi','reddedildi') then
    raise exception 'gecersiz_girdi';
  end if;

  if coalesce(trim(p_resolution_note), '') = '' then
    raise exception 'gecersiz_girdi';
  end if;

  -- (a) silme dalı — D6 kendi-veri kolu EKLENDİ. `v_req.child_id` DOLUYSA
  -- TABAN davranışı (çocuk gerçekten silinmiş mi) AYNEN korunur; `null`
  -- İSE (D6) velinin KENDİ guardians satırının soft-delete edilmiş olması
  -- ZORUNLU. Bu YALNIZ bir DOĞRULAMA kapısıdır — otomatik silme YAPILMAZ
  -- (insan kararı korunur). `guardians` için soft-delete eden bir yol
  -- repoda BUGÜN YOKTUR ve bu görevde AÇILMAZ (kapanış raporunda devir
  -- maddesi) — kapı bugün pratikte kendi-veri "işlendi"sini HER ZAMAN
  -- bloklar; idari silme yolu ayrı bir görevin işidir. `exists` fail-closed
  -- — NOT IN KULLANILMADI. `reddedildi` (her tip) ve `duzeltme` (her statü)
  -- bu kapıya HİÇ girmez.
  if v_req.request_type = 'silme' and p_status = 'islendi' then
    if v_req.child_id is not null then
      if not exists (
        select 1 from children ch
         where ch.id = v_req.child_id
           and ch.organization_id = p_org
           and ch.deleted_at is not null
      ) then
        raise exception 'cocuk_silinmemis';
      end if;
    else
      if not exists (
        select 1 from guardians g
         where g.id = v_req.guardian_id
           and g.organization_id = p_org
           and g.deleted_at is not null
      ) then
        raise exception 'veli_silinmemis';
      end if;
    end if;
  end if;

  -- (b) duzeltme dalı — D2 YENİ doğrulama kapısı (TABAN'da BOŞTU). Talep
  -- AÇILDIKTAN SONRA ilgili satırlardan EN AZ biri GERÇEKTEN güncellendi mi
  -- kanıtı aranır (`updated_at > v_req.created_at`) — otomatik düzeltme
  -- YAPILMAZ, yalnız kanıt aranır. `v_req.child_id` DOLUYSA üç kaynak
  -- (children/child_guardians→guardians/child_contacts) taranır — `child_
  -- guardians`'ta zaman damgası YOKTUR, bu yüzden guardian bağının GÜNCEL
  -- veli kaydı üzerinden (child_guardians join guardians) kontrol edilir.
  -- `null` İSE (D6 kendi-veri talebi) yalnız velinin KENDİ guardians satırı
  -- kontrol edilir. `reddedildi` (her tip) bu kapıya HİÇ girmez.
  if v_req.request_type = 'duzeltme' and p_status = 'islendi' then
    if v_req.child_id is not null then
      if not exists (
        select 1 from children ch
         where ch.id = v_req.child_id and ch.organization_id = p_org
           and ch.updated_at > v_req.created_at
        union all
        select 1 from child_guardians cg join guardians g on g.id = cg.guardian_id
         where cg.child_id = v_req.child_id and g.organization_id = p_org
           and g.updated_at > v_req.created_at
        union all
        select 1 from child_contacts cc
         where cc.child_id = v_req.child_id and cc.organization_id = p_org
           and cc.updated_at > v_req.created_at
      ) then
        raise exception 'duzeltme_yapilmamis';
      end if;
    else
      if not exists (
        select 1 from guardians g
         where g.id = v_req.guardian_id and g.organization_id = p_org
           and g.updated_at > v_req.created_at
      ) then
        raise exception 'duzeltme_yapilmamis';
      end if;
    end if;
  end if;

  update kvkk_requests
     set status = p_status,
         resolution_note = p_resolution_note,
         resolved_at = now(),
         resolved_by = auth.uid()
   where id = p_request and organization_id = p_org;

  -- (c) Audit diff'i — `resolution_note` (SERBEST METİN) ÇIKARILDI (§7.2c
  -- yasağı — bu görevin yarısı zaten bunu temizlemektir); tabloda saklanmaya
  -- DEVAM eder, yalnız audit_log'a yazılmaz. `topic` EKLENDİ (kapalı küme,
  -- serbest metin DEĞİL). `child_id` KALDI (UUID, serbest metin değil).
  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (p_org, auth.uid(), 'kvkk_request.resolved', 'kvkk_request', p_request,
          jsonb_build_object('status', p_status, 'request_type', v_req.request_type,
                              'topic', v_req.topic, 'child_id', v_req.child_id));
end;
$$;

-- Grant — house-style AÇIK yeniden yazım (imza değişmediği için `create or
-- replace` grant'ları düşürmez, ama emsal 20260820120000:128-135 açık grant
-- bloğu ister). Grantee kümesi ÖNCEKİYLE AYNI — authenticated + service_role.
revoke execute on function public.resolve_kvkk_request(uuid, uuid, text, text) from public;
revoke execute on function public.resolve_kvkk_request(uuid, uuid, text, text) from anon;
revoke execute on function public.resolve_kvkk_request(uuid, uuid, text, text) from authenticated;
grant  execute on function public.resolve_kvkk_request(uuid, uuid, text, text) to authenticated, service_role;
