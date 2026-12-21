-- Aşama 13 Görev 1 — KVKK temeli: `consents` tablosu + `set_consent` RPC +
-- yerleşmeyen kura başvurularının anonimleştirme cron'u. Kaynak: teknik-
-- mimari.md §7.2c (tablo bloğu AYNEN), §16 (KVKK — kura başvuruları da
-- kişisel veri, saklama süresi dönem sonu + 6 ay), §4.3 (RLS AND-sarılı
-- kalıp), Aşama 13 Görev 1 brief'i.
--
-- ÜÇ KAPI'SIZ TASARIM (brief AYNEN): set_consent yalnız `yetkisiz` (owner/
-- admin) + `gecersiz_girdi` kapılıdır — abonelik_yok/ozellik_yok YOK. KVKK
-- yükümlülüğü (rıza kaydı) çekirdek bir yasal zorunluluktur; bir okulun
-- aboneliği bitse veya "kvkk" özelliği kapansa bile rıza kaydetme/geri çekme
-- işlevi KAPATILAMAZ (aksi halde bir okul rıza toplayamaz hale gelir — bu,
-- veri sorumlusu sıfatının teknik altyapısını abonelik durumuna bağlardı).
--
-- KARAR (tek-açık-satır değişmezi — DÜZELTME TURU 1, kontrolör CANLI deneyle
-- doğruladı): İlk taslakta revoke, aynı (org,subject_type,subject_id,
-- consent_type) dörtlüsü için AÇIK (granted=true, revoked_at is null) TÜM
-- satırları `update ... returning id into v_consent_id` ile kapatmaya
-- çalışıyordu. Bu, PL/pgSQL'de skaler bir INTO hedefine BİRDEN FAZLA satır
-- dönerse (STRICT belirtilmese BİLE, DML RETURNING INTO'da) `P0003 query
-- returned more than one row` fırlatır — ÇAĞIRAN ham/lokalize-edilmemiş bir
-- Postgres hatası görür (cast-sarma ilkesinin ihlali). Bunu tetiklemek
-- kolaydı: grant AYNI (subject,consent_type) için iki kez çağrılırsa (çift
-- tıklama/ağ tekrarı — HİÇBİR kısıt engellemiyordu) İKİ açık satır oluşur.
--
-- ÇÖZÜM (Aşama 11 "unique-index sigortası" dersi AYNEN — generate_invoices/
-- lotteries_org_period_active_uq deseni): kısmi unique index
-- `consents_tek_acik_uq` DB SEVİYESİNDE "aynı dörtlü için en fazla TEK açık
-- satır" değişmezini garanti eder. Grant yolu bu yüzden İDEMPOTENT: zaten açık
-- bir satır varsa (unique_violation TOCTOU sigortası) yeni satır EKLENMEZ,
-- audit YAZILMAZ, MEVCUT açık satırın id'si döner (çift tıklama kullanıcıya
-- hata GÖSTERMEZ — idempotency ilkemizle tutarlı). Bu değişmez sayesinde
-- revoke'un `update ... returning into` çağrısı ARTIK GÜVENLİDİR (en fazla
-- 1 satır eşleşir). Kapatılacak açık satır YOKSA (`gecersiz_durum` — save_
-- application/save_lottery'nin durum-makinesi ihlallerinde kullandığı genel
-- literalle AYNI) geri çekme anlamsız bir durum geçişidir, sessizce yutulmaz.
--
-- NOT (bilinen köşe — kapsam dışı bırakıldı, ileride değerlendirilebilir):
-- açık bir satır varken FARKLI bir text_version ile tekrar grant çağrılırsa
-- (ör. KVKK metni v1.0→v2.0 güncellendi, kullanıcı yeniden onayladı) idempotent
-- yol eski satırı DEĞİŞTİRMEZ, yeni text_version KAYDEDİLMEZ — kontrolörün
-- ZORUNLU ÇÖZÜM'ü bu köşeyi kapsamıyordu, mevcut haliyle bırakıldı.

-- ════════════════════════════════════════════════════════════════════
-- 1. `consents` tablosu (teknik-mimari.md §7.2c AYNEN)
-- ════════════════════════════════════════════════════════════════════

create table consents (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  subject_type text not null check (subject_type in ('child','guardian')),
  subject_id uuid not null,
  consent_type text not null check (consent_type in ('photo','health_data','kvkk_aydinlatma')),
  text_version text not null,              -- "v1.0-2026-09" → repo /legal altındaki metin sürümü
  granted boolean not null,
  granted_by uuid references auth.users(id),
  channel text not null default 'panel' check (channel in ('panel','paper')),
  granted_at timestamptz not null default now(),
  revoked_at timestamptz
);
create index on consents (organization_id, subject_type, subject_id);

-- Tek-açık-satır değişmezi (DÜZELTME TURU 1 — yukarıdaki KARAR notu): aynı
-- (org, subject_type, subject_id, consent_type) için granted=true VE
-- revoked_at is null olan EN FAZLA BİR satır olabilir. set_consent'in grant
-- yolu bunu TOCTOU-güvenli biçimde (unique_violation yakalayıp idempotent
-- davranarak) korur; revoke yolu bu değişmeze GÜVENİR (bkz. aşağıda).
create unique index consents_tek_acik_uq on consents (organization_id, subject_type, subject_id, consent_type)
  where granted and revoked_at is null;

-- ════════════════════════════════════════════════════════════════════
-- 2. RLS — yalnız SELECT (owner/admin, §4.3 standart AND-sarılı kalıp,
--    rol-daraltmasız — teacher/parent kapsam dışı). Yazma policy'si YOK:
--    tek yazma yolu set_consent SECURITY DEFINER RPC'si (aşağıda).
-- ════════════════════════════════════════════════════════════════════

alter table consents enable row level security;

create policy "consents_select" on consents
  for select using (
    organization_id in (select public.current_org_ids())
    and public.current_role(organization_id) in ('owner','admin')
  );

-- ════════════════════════════════════════════════════════════════════
-- 3. set_consent(...) returns uuid
--
-- İmza brief AYNEN: altı ayrı tipli parametre (jsonb DEĞİL) — bu yüzden
-- alan ayrıştırması diğer RPC'lerdeki "cast-sarma dörtlüsü" (jsonb'den
-- ::uuid/::int çekme) İLE AYNI ihtiyacı taşımaz; parametreler çağrı
-- sınırında zaten doğru tipte gelir. `consent_type`'ın GEÇERSİZ (ama NULL
-- olmayan) bir değeri özel olarak KONTROL EDİLMEZ — tablo CHECK'i (yukarıda,
-- §7.2c) TEK KAYNAK kalır; INSERT bu CHECK'i ihlal ederse `check_violation`
-- yakalanıp `gecersiz_girdi`'ye çevrilir (cast-sarma İLE AYNI teknik: dar
-- bir exception bloğu, Postgres'in ham hata kodunu sızdırmaz). subject_type
-- İSE açıkça doğrulanır çünkü hangi tabloya (children/guardians) bakılacağını
-- BELİRLER — CHECK'e ertelenemez.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.set_consent(
  p_organization_id uuid,
  p_subject_type text,
  p_subject_id uuid,
  p_consent_type text,
  p_text_version text,
  p_granted boolean
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org uuid := p_organization_id;
  v_consent_id uuid;
  v_now timestamptz := now();
  v_is_duplicate boolean := false;
begin
  if v_org is null then
    raise exception 'gecersiz_girdi';
  end if;

  -- ── Kapı: yetkisiz (ÜÇ KAPI'sız — yalnız rol kapısı) ─────────────────
  if coalesce(public.current_role(v_org), '') not in ('owner','admin') then
    raise exception 'yetkisiz';
  end if;

  -- ── Alan doğrulama (kapıdan SONRA) ───────────────────────────────────
  if p_subject_id is null or p_consent_type is null or p_granted is null
     or p_text_version is null or trim(p_text_version) = ''
  then
    raise exception 'gecersiz_girdi';
  end if;

  if p_subject_type is null or p_subject_type not in ('child','guardian') then
    raise exception 'gecersiz_girdi';
  end if;

  -- ── Subject doğrulama: AYNI org'da var mı (yoksa bulunamadi — yanlış
  --    org'un id'siyle çağrı da AYNI yola düşer, bilgi sızdırmaz) ───────
  if p_subject_type = 'child' then
    if not exists (
      select 1 from children where id = p_subject_id and organization_id = v_org and deleted_at is null
    ) then
      raise exception 'bulunamadi';
    end if;
  else
    if not exists (
      select 1 from guardians where id = p_subject_id and organization_id = v_org and deleted_at is null
    ) then
      raise exception 'bulunamadi';
    end if;
  end if;

  if p_granted then
    -- ══ GRANT: yeni satır — tarihçe korunur, mevcut açık satır(lar)
    --    KAPATILMAZ (§7.2c: "ne zaman rıza verildi" izi silinmez). AYNI
    --    dörtlü için zaten AÇIK bir satır varsa (consents_tek_acik_uq
    --    ihlali — çift tıklama/ağ tekrarı) İDEMPOTENT: yeni satır EKLENMEZ,
    --    audit YAZILMAZ, MEVCUT açık satırın id'si döner. ═════════════════
    begin
      insert into consents (
        organization_id, subject_type, subject_id, consent_type, text_version,
        granted, granted_by, channel, granted_at
      ) values (
        v_org, p_subject_type, p_subject_id, p_consent_type, p_text_version,
        true, auth.uid(), 'panel', v_now
      )
      returning id into v_consent_id;
    exception
      when check_violation then
        raise exception 'gecersiz_girdi';
      when unique_violation then
        -- TOCTOU sigortası (Aşama 11 unique-index dersi AYNEN): yukarıdaki
        -- INSERT ile bu SELECT arasında eşzamanlı ikinci bir grant araya
        -- girmiş olabilir; consents_tek_acik_uq gerçek sigorta, biz onu
        -- MEVCUT açık satırın id'sini döndürerek yutuyoruz.
        v_is_duplicate := true;
        select id into v_consent_id
        from consents
        where organization_id = v_org
          and subject_type = p_subject_type
          and subject_id = p_subject_id
          and consent_type = p_consent_type
          and granted = true
          and revoked_at is null;
    end;

    if v_consent_id is null then
      -- Savunmacı: unique_violation yakalandı ama açık satır artık yok
      -- (kuramsal — aynı transaction'da revoke ile yarışan bir ikinci grant
      -- gibi son derece nadir bir sıralama). Sessizce NULL dönmek yerine
      -- görünür bir hata.
      raise exception 'gecersiz_durum';
    end if;

    -- children.photo_consent AYNI transaction'da senkron (§7.2c: iki yazma
    -- yolu YOK — yalnız subject_type='child' + consent_type='photo').
    -- DEVİR NOTU 1 (Görev 8 incelemesi) — BİLİNÇLİ OLARAK `v_is_duplicate`
    -- KOŞULUNUN DIŞINA taşındı (audit insert'in AKSİNE): idempotent (çift
    -- tıklama/yarış) yolda da KOŞULSUZ çalışır — bu SADECE performans
    -- fazlalığı değil, SELF-HEALING'dir: consents'te AÇIK bir satır varken
    -- children.photo_consent bir şekilde (elle müdahale/veri tutarsızlığı)
    -- false'a düşmüşse, bir sonraki idempotent grant çağrısı bunu true'ya
    -- GERİ SENKRONLAR. Audit YAZIMI ise hâlâ `if not v_is_duplicate`
    -- içinde KALIR — idempotent çağrı denetim izinde TEKRAR görünmez.
    if p_subject_type = 'child' and p_consent_type = 'photo' then
      update children set photo_consent = true where id = p_subject_id and organization_id = v_org;
    end if;

    if not v_is_duplicate then
      insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
      values (v_org, auth.uid(), 'consent.granted', 'consent', v_consent_id,
              jsonb_build_object('consent_type', p_consent_type, 'text_version', p_text_version));
    end if;
  else
    -- ══ REVOKE: (organization_id, subject_type, subject_id, consent_type)
    --    dörtlüsü için AÇIK (granted=true, revoked_at is null) satır
    --    kapatılır — yeni granted=false satırı YAZILMAZ. `returning ...
    --    into v_consent_id` SKALER hedefe birden fazla satır dönerse
    --    PL/pgSQL P0003 fırlatır (DÜZELTME TURU 1 — CANLI doğrulandı); bu
    --    yüzden GÜVENLİ olması consents_tek_acik_uq'nun "en fazla TEK açık
    --    satır" değişmezine (yukarıda) DAYANIR — WHERE'e AYNI ANDA birden
    --    fazla satır asla uymaz. ═══════════════════════════════════════
    update consents
    set revoked_at = v_now
    where organization_id = v_org
      and subject_type = p_subject_type
      and subject_id = p_subject_id
      and consent_type = p_consent_type
      and granted = true
      and revoked_at is null
    returning id into v_consent_id;

    if not found then
      raise exception 'gecersiz_durum';
    end if;

    if p_subject_type = 'child' and p_consent_type = 'photo' then
      update children set photo_consent = false where id = p_subject_id and organization_id = v_org;
    end if;

    insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
    values (v_org, auth.uid(), 'consent.revoked', 'consent', v_consent_id,
            jsonb_build_object('consent_type', p_consent_type, 'text_version', p_text_version));
  end if;

  return v_consent_id;
end;
$$;

revoke execute on function public.set_consent(uuid, text, uuid, text, text, boolean) from public;
grant execute on function public.set_consent(uuid, text, uuid, text, text, boolean) to authenticated, service_role;

-- ════════════════════════════════════════════════════════════════════
-- 4. Yerleşmeyen kura başvuruları — anonimleştirme cron'u (§16).
--
-- Hedef tablo GERÇEK şemadaki `applications`dır (brief'teki "lottery_
-- applications" adı betimseldir — 20260803110000_kura_sema.sql'de tablo
-- `applications` olarak yaratıldı, kura başvurusu anlamında AYNI tablo).
-- İş kuralı: status='waitlisted' (kura çekildi ama asil/yedek listesine
-- girmedi — 20260803130000_kura_rpc.sql'in lottery_lock_draw'ı bu durumu
-- hem "reserve" hem "havuzun geri kalanı" için AYNI statüyle işaretler) VE
-- dönemin bitişinden 6+ ay geçmiş. "Dönem bitişi" applications.period'un
-- (kuranın period'uyla AYNI metin, "2027-2028" biçimi — save_application
-- period'u değiştirilemez kıldığından bu alan başvurunun bağlı olduğu
-- kuranın döneminden asla sapmaz) ikinci yılının 31 Ağustos'u kabul edilir
-- (akademik yıl kapanışı — teknik-mimari.md'de "current_academic_year"
-- devrinde de AYNI 31 Ağustos kuralı kullanılıyor, §7.3).
--
-- Anonimleştirme: ad/soyad/veli alanları 'ANONİM'/null'a çekilir (guardian_
-- phone `not null` OLDUĞUNDAN — kura_sema.sql §2 — null DEĞİL 'ANONİM' metni
-- yazılır; guardian_email nullable olduğundan null'a çekilir),
-- priority_flags='{}'::jsonb (artık hiçbir kişisel/öncelik verisi taşımaz).
-- İDEMPOTENT KORUMA: `child_first_name <> 'ANONİM'` filtresi zaten
-- anonimleşmiş satırları bir sonraki günlük koşuda ATLAR — ayrı bir "işlendi"
-- bayrak kolonuna gerek YOK (hedef durum kaynağın kendisinden ayırt edilebilir).
--
-- AUDIT YOK (bilinçli): cleanup_idempotency_keys/cleanup_rate_limits
-- (20260803100000_saglamlastirma.sql) İLE AYNI emsal — saf bakım/temizlik
-- cron'ları audit_log'a yazmaz (aktör yok, kullanıcı eylemi değil); §16'daki
-- "silme eylemi audit_log('data.deleted') ile izlenir" cümlesi ayrılan ÇOCUK
-- saklama işini hedefler (v1.1), bu göreve KARIŞTIRILMADI.
--
-- NOT (§16, PII saklama — final düzeltme turu): bu fonksiyon YALNIZ
-- `applications`ı anonimleştirir — kilitli kuraların `lottery_snapshots.
-- payload` jsonb'sindeki DONDURULMUŞ aday PII'si BİLİNÇLİ olarak
-- anonimleşmez (payload_hash bütünlüğü — §7.2b commit-reveal kanıt
-- zincirini bozmamak için); snapshot PII'sinin saklama süresi/çözümü
-- (ör. dönem-sonu + N yıl sonra satırın TÜMDEN silinmesi — hash kanıtı da
-- birlikte gider) v1.1 KVKK gözden geçirmesinde karara bağlanacak AÇIK
-- konudur.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.anonimize_lottery_applications()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count integer;
  v_today date := (now() at time zone 'Europe/Istanbul')::date;
begin
  update applications
  set
    child_first_name = 'ANONİM',
    child_last_name = 'ANONİM',
    guardian_name = 'ANONİM',
    guardian_phone = 'ANONİM',
    guardian_email = null,
    priority_flags = '{}'::jsonb
  where status = 'waitlisted'
    and child_first_name <> 'ANONİM'
    and period ~ '^\d{4}-\d{4}$'
    and ((substring(period from 6 for 4))::int || '-08-31')::date <= (v_today - interval '6 months')::date;

  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

revoke execute on function public.anonimize_lottery_applications() from public, anon, authenticated;
grant execute on function public.anonimize_lottery_applications() to service_role;

create extension if not exists pg_cron;

do $$
begin
  if exists (select 1 from cron.job where jobname = 'anonimize-lottery-applications') then
    perform cron.unschedule('anonimize-lottery-applications');
  end if;
end;
$$;

select cron.schedule('anonimize-lottery-applications', '30 3 * * *', $$select public.anonimize_lottery_applications()$$);

-- ════════════════════════════════════════════════════════════════════
-- 5. Şema/tablo yetkileri (§7 kuralı) — dar grant, YALNIZ bu migration'ın
--    yeni tablosuna (consents) sınırlı (Görev 1/kura_sema deseni AYNEN —
--    "grant all on ALL TABLES IN SCHEMA public" YASAK).
-- ════════════════════════════════════════════════════════════════════

grant usage on schema public to anon, authenticated, service_role;
grant all on table public.consents to anon, authenticated, service_role;
