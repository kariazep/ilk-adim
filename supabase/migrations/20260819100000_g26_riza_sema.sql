-- G26 Bölüm 4 Görev 1 — rıza altyapısının ŞEMA ayağı: `consents.ip` kolonu +
-- `legal_texts` (org başına, rıza tipi başına sürümlü hukuki metin) tablosu +
-- `save_legal_text` DEFINER RPC'si. Kaynak: docs/gorev-kartlari/
-- G26-kvkk-duzeltmeleri.md satır 34-40 + docs/plans/26-kvkk-riza.md Görev 1
-- (Opus keşif-teyidiyle iki maddesi düzeltildi — aşağıda "PLAN DÜZELTMESİ"
-- etiketli yerler). İskelet: 20260816100000_g24_uyari_sema.sql:1-62 (başlık/
-- GERİ ALMA biçimi), :99-119 (tablo/RLS/grant kalıbı — organization_id İLK
-- kolon, (organization_id, id) unique, dar grant üçlüsü), 20260816120000_
-- g24_uyari_rpc.sql:529-654 (DEFINER RPC kapı sırası + audit + üçlü revoke/
-- dar grant house-style — `save_alert_template` AYNEN), 20260804110000_
-- consents.sql:1-20,47-82 (consents tablosunun ÜÇ KAPI'sız tasarım
-- gerekçesi, aynı ailede).
--
-- NE YAPMADIĞINI (bağlayıcı sınır — bu görevin KAPSAMI DIŞI):
--   * `set_consent`'e DOKUNULMAZ — IP'nin DOLDURULMASI Görev 2'nin işidir.
--   * `children.photo_consent`'e DOKUNULMAZ.
--   * Mevcut `consents` satırları için IP backfill YAPILMAZ (kanıt değeri
--     sıfır olurdu — aşağıda Adım 1'de gerekçe).
--   * `consents`'in MEVCUT `consent_type`/`subject_type`/`channel` CHECK
--     değerleri DEĞİŞTİRİLMEZ (CLAUDE.md enum kuralı) — bu görevde yeni
--     değer de EKLENMEZ.
--   * "Aktif sürüm"ü OKUMA (legal_texts'ten `order by yayinlandi_at desc
--     limit 1`) bu migration'da YAZILMAZ — Görev 2/5'in işi (devir notu
--     görev raporunda).
--
-- GERİ ALMA (ters sırada):
--   drop function if exists public.save_legal_text(jsonb);
--   drop table if exists public.legal_texts;
--   (legal_texts_select + mfa_aal2_kapisi policy'leri/index'leri/grant'ları
--   tabloyla birlikte gider — mfa_aal2_kapisi'nin GERİ ALINMASI G25'in kendi
--   sigortasını (66_mfa_aal_politika.sql) ETKİLEMEZ, o bekçi yalnız o ANDA
--   var olan tabloları tarar)
--   alter table public.consents drop column if exists ip;
--   audit-actions.ts: 'legal_text.published' anahtarını listeden çıkar
--   seed.sql: legal_texts seed bloğunu sil

-- ════════════════════════════════════════════════════════════════════
-- 1. consents.ip — `consents` tablosunun repodaki İLK ALTER TABLE'ı
--    (20260804110000_consents.sql'den beri hiç kolon eklenmedi/değişmedi).
--    `inet` tipi (metin DEĞİL) — `x-forwarded-for` ayrıştırması Görev 2'nin
--    işi, burada yalnız kolon açılır. NULLABLE, DEFAULT YOK, backfill YOK:
--    kâğıt kanalında (`channel='paper'`) ve header yokluğunda boş kalır;
--    mevcut satırlar için IP geriye dönük UYDURULAMAZ (kanıt değeri sıfır
--    olurdu — sahte bir IP kanıt zincirini zayıflatır, güçlendirmez).
-- ════════════════════════════════════════════════════════════════════

alter table consents add column ip inet;

-- ════════════════════════════════════════════════════════════════════
-- 2. legal_texts — org başına, rıza tipi başına SÜRÜMLÜ hukuki metin.
--    Satırlar DEĞİŞTİRİLEMEZ (immutable): "kaydet = yayınla", tarihçe yeni
--    SATIRLARLA tutulur — bu yüzden `updated_at` kolonu YOK, `set_updated_at`
--    trigger'ı BAĞLANMAZ. `deleted_at` YOK — hukuki metin sürümü silinmez
--    (kanıt zinciri). `location_id` kolonu YOK, `set_location_default`
--    trigger'ı BAĞLANMAZ — org seviyesi yapılandırma tablosudur
--    (`attendance_alert_templates` D8 gerekçesi AYNEN: hukuki metin kampüse
--    göre değişmez, veri sorumlusu org'dur).
--
--    "Aktif sürüm" için ayrı boolean kolon YOK — aktif = en büyük
--    `yayinlandi_at` (`(organization_id, consent_type)` başına). `aktif`
--    bayrağı iki-satır güncelleme + yarış koşulu getirirdi; okuma tarafı
--    `order by yayinlandi_at desc limit 1` ile çözülür (Görev 2/5 bunu
--    kullanacak — bkz. görev raporundaki devir notu).
--
--    `consent_type` CHECK'i `consents`'inkiyle BİREBİR aynı 3 değer:
--    `kvkk_aydinlatma` = aydınlatma metni, `photo`/`health_data` = açık rıza
--    metinleri. `legal_texts_org_id_unique (organization_id, id)` =
--    gelecekteki bileşik-FK çıpası (`attendance_alert_templates_org_id_
--    unique` emsali AYNEN) — bugün kullanan yok, house-style.
-- ════════════════════════════════════════════════════════════════════

create table legal_texts (
  organization_id uuid not null references organizations(id) on delete cascade,
  id uuid primary key default gen_random_uuid(),
  consent_type text not null check (consent_type in ('photo','health_data','kvkk_aydinlatma')),
  surum text not null,
  icerik text not null,
  yayinlandi_at timestamptz not null default now(),
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  constraint legal_texts_org_id_unique unique (organization_id, id),
  constraint legal_texts_surum_unique unique (organization_id, consent_type, surum),
  constraint legal_texts_surum_check check (char_length(btrim(surum)) between 1 and 40),
  constraint legal_texts_icerik_check check (char_length(icerik) between 1 and 20000)
);
create index on legal_texts (organization_id, consent_type, yayinlandi_at desc);

-- ════════════════════════════════════════════════════════════════════
-- 3. RLS — tek org-kapsamlı SELECT policy'si. Yazma policy'si (INSERT/
--    UPDATE/DELETE) YOK — tek yazma yolu `save_legal_text` DEFINER RPC'si
--    (`consents` tablosunun duruşu AYNEN, 20260804110000:70-72).
--
--    ⚠ PLAN DÜZELTMESİ (Opus kararı): Plan "owner/admin + veli dalları AYRI
--    politika" diyordu; TEK org-kapsamlı politika yazılıyor. Üç gerekçe:
--    (a) RLS permissive politikaları OR'lanır — geniş bir üye politikası dar
--    bir owner/admin politikasını ölü koda çevirir, iki politika yanıltıcı
--    güvenlik hissi verir; (b) "veli yalnız AKTİF sürümü görsün" dalı,
--    politikanın kendi tablosunu (legal_texts) alt-sorguyla okumasını
--    gerektirir → Postgres'te RLS SONSUZ ÖZYİNELEME ("infinite recursion
--    detected in policy for relation") — bilinen tuzak, DEFINER yardımcı
--    fonksiyon olmadan çözülemez ve bu görevin kapsamında değil; (c) org'un
--    KENDİ yayımladığı aydınlatma/açık rıza metni kişisel veri DEĞİLDİR;
--    anlamlı izolasyon sınırı org'dur, rol değil. Veli/öğretmen metni görmek
--    ZORUNDA (kanıt zincirinin ekran ayağı — Görev 5).
-- ════════════════════════════════════════════════════════════════════

alter table legal_texts enable row level security;

create policy "legal_texts_select" on legal_texts
  for select using (organization_id in (select public.current_org_ids()));

-- ⚠ G25 Faz 2 ZORUNLULUĞU (20260817110000_g25_mfa_aal_politika.sql:26-31 —
-- "GELECEK TABLOLARIN OTOMATİK POLİTİKA ALMAYACAĞI AÇIKÇA"): o migration
-- yalnız KOŞTUĞU ANDA RLS açık olan tabloları kapsadı; bu migration'dan
-- SONRA açılan HER yeni RLS'li tablo KENDİ `mfa_aal2_kapisi` RESTRICTIVE
-- politikasını eklemek ZORUNDADIR — `legal_texts`, G25'ten SONRAKİ İLK yeni
-- RLS tablosu olduğundan bekçi (66_mfa_aal_politika.sql, kör-tarama assert)
-- bunu zorunlu kılar (ampirik doğrulandı — bu satır eklenmeden test KIRILDI).
-- Gövde 20260817110000:109-117 ile BİREBİR (tek fark: DO döngüsü yerine tek
-- tabloya doğrudan `create policy`). aal2 claim'i olmayan/MFA'sı olmayan
-- kullanıcılar (bu görevin tüm pgTAP fikstürü dahil) `mfa_dogrulanmis_
-- faktor_var()=false` dalından geçer — mevcut davranış ETKİLENMEZ.
create policy mfa_aal2_kapisi on public.legal_texts
  as restrictive
  to authenticated
  using (
    coalesce((select auth.jwt() ->> 'aal'), 'aal1') = 'aal2'
    or not (select public.mfa_dogrulanmis_faktor_var())
  );

-- ════════════════════════════════════════════════════════════════════
-- 4. Grant'lar — dar üçlü (`attendance_alert_templates` house-style AYNEN,
--    ⚠ TEK FARKLA — bkz. altında).
--
--    ⚠ `authenticated`'a ASLA insert/update/delete/truncate VERİLMEZ:
--    `supabase/tests/database/68_g26_erisim_grant.sql:65-85` tablo-listesiz
--    KÖR-TARAMA bekçisidir. Kartın önerdiği "yalnız public/anon'dan revoke"
--    ikilisi BU TABLO İÇİN YETERSİZ KALDI (ampirik doğrulandı — bekçi test 2
--    KIRILDI): `20260818110000_g26_truncate_revoke.sql:31-46`'nın belgelediği
--    gibi Supabase'in platform-seviyesi `pg_default_acl`'i (owner=postgres,
--    şema=public) sahibi `postgres` olan HER YENİ tabloya `authenticated`
--    için TRUNCATE/REFERENCES/TRIGGER/MAINTAIN'i OTOMATİK verir; `grant
--    select ... to authenticated` bu varsayılan TRUNCATE'i SİLMEZ (GRANT
--    katmanlıdır). Bu yüzden `drivers`/`mfa_recovery_codes` kalıbı AYNEN
--    izlenir: `authenticated`'dan da AÇIKÇA `revoke all` yapılır, SONRA
--    yalnız `select` geri verilir. `service_role`'e `grant all` KORUNUR
--    (TRUNCATE dahil — G26 Bölüm 1'in bilinçli duruşu).
-- ════════════════════════════════════════════════════════════════════

revoke all on table public.legal_texts from public;
revoke all on table public.legal_texts from anon;
revoke all on table public.legal_texts from authenticated;
grant select on table public.legal_texts to authenticated;
grant all    on table public.legal_texts to service_role;

-- ════════════════════════════════════════════════════════════════════
-- 5. save_legal_text(p jsonb) returns uuid — owner (`org.privacy`), yeni
--    hukuki metin sürümü yayımlar.
--
--    ⚠ PLAN DÜZELTMESİ (Opus kararı): Plan `save_legal_text(p_organization_
--    id, p_consent_type, p_surum, p_icerik)` ayrı-parametreli imza
--    öneriyordu; `p jsonb` TEK parametre yazılıyor — repodaki EN GÜNCEL RPC
--    konvansiyonu budur (`save_alert_template`, `save_alert_rules`,
--    `upsert_child_with_guardians` hepsi jsonb) ve kapı sırası/`gecersiz_
--    girdi` biçim-kapısı kalıbı doğrudan kopyalanabilir. `set_consent`'in
--    ayrı-parametreli imzası tarihsel mirastır.
--
--    ⚠ ÜÇ KAPI YOK — abonelik/özellik kapısı BİLİNÇLİ EKLENMEDİ. Gerekçe
--    `20260804110000_consents.sql:7-12`'den ALINTI: "KVKK yükümlülüğü
--    çekirdek bir yasal zorunluluktur; aboneliği bitse bile bir okulun
--    aydınlatma metnini yayımlama yeteneği KAPATILAMAZ." Bu bilinçli
--    sapmadır, denetimde "unutulmuş kapı" sanılmasın.
--
--    Metnin KENDİSİ audit'e YAZILMAZ (veri minimizasyonu + audit şişmesi —
--    `save_alert_template:620-622` kuralı AYNEN); diff yalnız consent_type +
--    surum + icerik_uzunluk taşır.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.save_legal_text(p jsonb)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org_id_text text := p->>'organizationId';
  v_org uuid;
  v_role text;
  v_tip text := p->>'consentType';
  v_surum_raw jsonb := p->'surum';
  v_icerik_raw jsonb := p->'icerik';
  v_surum text;
  v_icerik text;
  v_id uuid;
begin
  -- KAPI 1: biçim (uuid regex — save_alert_template:549-552 AYNEN).
  if v_org_id_text is null or v_org_id_text !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' then
    raise exception 'gecersiz_girdi';
  end if;
  v_org := v_org_id_text::uuid;

  -- KAPI 2: rol → 'org.privacy' (YALNIZ owner) → aksi 'yetkisiz'. Çapraz-org
  -- çağrısı da buraya düşer (current_role null → '' → yetkisiz), bilgi
  -- sızdırmaz.
  v_role := coalesce(public.current_role(v_org), '');
  if not public.role_can(v_role, 'org.privacy') then
    raise exception 'yetkisiz';
  end if;

  -- KAPI 3 (⚠ ÜÇ KAPI'DAN yalnız İKİSİ): abonelik/özellik kapısı YOK —
  -- yukarıdaki başlık yorumunda gerekçe. Doğrudan girdi doğrulamasına geçilir.

  -- KAPI 4: girdi doğrulama — DB CHECK'lerinin AYNASI (savunma derinliği,
  -- CHECK'ler kaldırılmaz).
  if v_tip is null or v_tip not in ('photo','health_data','kvkk_aydinlatma') then
    raise exception 'gecersiz_girdi';
  end if;

  if v_surum_raw is null or jsonb_typeof(v_surum_raw) <> 'string' then
    raise exception 'gecersiz_girdi';
  end if;
  v_surum := btrim(p->>'surum');
  if v_surum = '' or char_length(v_surum) > 40 then
    raise exception 'gecersiz_girdi';
  end if;

  if v_icerik_raw is null or jsonb_typeof(v_icerik_raw) <> 'string' then
    raise exception 'gecersiz_girdi';
  end if;
  v_icerik := btrim(p->>'icerik');
  -- Kırpma YOK — reddet (`save_alert_template` kuralı AYNEN).
  if v_icerik = '' or char_length(v_icerik) > 20000 then
    raise exception 'gecersiz_girdi';
  end if;

  -- KAPI 5: mükerrer sürüm. Yarış durumunda `legal_texts_surum_unique`
  -- 23505 fırlatır — bunu da SARAR, ham Postgres kodu istemciye SIZMAZ
  -- (Bölüm 3'ün hata-mesajı disiplini).
  if exists (select 1 from legal_texts
             where organization_id = v_org and consent_type = v_tip and surum = v_surum) then
    raise exception 'gecersiz_girdi';
  end if;

  begin
    insert into legal_texts (organization_id, consent_type, surum, icerik, created_by)
    values (v_org, v_tip, v_surum, v_icerik, auth.uid())
    returning id into v_id;
  exception
    when unique_violation then
      raise exception 'gecersiz_girdi';
  end;

  -- Metnin KENDİSİ audit'e YAZILMAZ (veri minimizasyonu + audit şişmesi).
  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (v_org, auth.uid(), 'legal_text.published', 'legal_text', v_id,
          jsonb_build_object('consent_type', v_tip, 'surum', v_surum,
                             'icerik_uzunluk', char_length(v_icerik)));

  return v_id;
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- 6. RPC grant'ları (`20260816120000:650-655` biçimi AYNEN). `service_role`
--    EKLENMEZ — bu RPC'yi hiçbir Edge Function çağırmaz (istemci doğrudan
--    `supabase.rpc` ile çağıracak, Görev 5).
-- ════════════════════════════════════════════════════════════════════

revoke execute on function public.save_legal_text(jsonb) from public;
revoke execute on function public.save_legal_text(jsonb) from anon;
revoke execute on function public.save_legal_text(jsonb) from authenticated;
grant  execute on function public.save_legal_text(jsonb) to authenticated;
