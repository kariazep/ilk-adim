-- 20261118100000_y4_gorusme_notlari.sql — Y4-2 (Görüşme Notları): guardian_meeting_notes tablosu, iki yazma RPC'si
-- ve get_pending_counts owner / admin dalına `gorusme_takip` sayacı
--
-- Amaç: veliyle yapılan görüşme (telefon, yüz yüze, WhatsApp, diğer) çocuk dosyasına tarih, kanal, özet ve isteğe
-- bağlı takip günüyle kaydedilir; takip günü gelen / geçen ve "Takip tamamlandı" işaretlenmemiş notlar zilde ve panoda
-- sayılır. Kalkacak öğretmen–veli mesajlaşmasının yerel karşılığıdır (mesaj modülü bu koşuda DEĞİŞMEZ).
-- Kaynak: docs/superpowers/plans/2026-11-17-y4-tek-yonetici-ekranlar-plani.md (Koşu Y4-2) ve koşu kartı
-- docs/superpowers/plans/y4-kartlar/y4-2-gorusme-notlari.md (lider kararları F1–F4, "Paketler arası arayüz", P1).
--
-- İÇERİK:
--   (1) Tablo public.guardian_meeting_notes — kolonlar, kısıtlar ve on delete cascade kuralları kartın arayüz
--       tablosuyla birebir. location_id set_location_id_default() tetikleyicisiyle çocuktan türetilir
--       (medication_logs'taki set_location_default kalıbı); updated_at set_updated_at() tetikleyicisiyle.
--       İndeksler: (organization_id, child_id) ve takip sayacı için (organization_id, follow_up_date) üzerinde
--       `follow_up_done_at is null` kısmi indeksi.
--   (2) RLS AÇIK; tek politika guardian_meeting_notes_admin_select (org.admin + kampüs süzgeci —
--       communication_logs_admin_select kalıbı). Grant modeli kapalı (G40): authenticated'a YALNIZ select verilir;
--       INSERT / UPDATE / DELETE hakkı yoktur, yazma yalnız aşağıdaki iki DEFINER RPC'den.
--   (3) save_guardian_meeting_note(p_org uuid, p jsonb) returns uuid ve delete_guardian_meeting_note(p_org uuid,
--       p_id uuid) returns void — kapılar: rol (org.admin) → girdi → not bu okulda (güncelleme / silme; değilse
--       `bulunamadi`) → çocuk bu okulun ve silinmemiş (değilse `yetkisiz`) → çocuğun / notun kampüsü
--       current_location_ids(p_org) içinde (değilse `yetkisiz`). Audit: `meeting_note.saved` / `meeting_note.deleted`,
--       entity_type 'meeting_note', entity_id = not, diff = {"child_id": …}; özet metni audit'e GİRMEZ (F4).
--       Emsal: save_finance_item (gövde katalogdan okundu). G40 üçlü revoke + grant execute to authenticated.
--   (4) get_pending_counts — gövde koşu başındaki yerel KATALOGDAN (pg_get_functiondef) alındı; YALNIZ owner / admin
--       dalına `gorusme_takip` eklendi (takip günü <= İstanbul bugünü ve tamamlanmamış; kampüs süzgeci aynı daldaki
--       eksik_evrak kalıbıyla). Öbür dallar ve anahtarlar AYNEN. Tek biçim değişikliği: KAPI 4'teki
--       `p_location not in (select public.current_location_ids(p_org))` ifadesi `not exists` biçimine çevrildi
--       (migration-not-in-guard bekçisi). Davranış aynıdır: ifade yalnız `p_location is not null` dalında koşar ve
--       current_location_ids NULL üye döndürmez (locations.id birincil anahtar, user_locations.location_id not null),
--       bu koşulda NOT IN ile NOT EXISTS eşdeğerdir. İmza, dönüş tipi, STABLE, SECURITY DEFINER, search_path, sahiplik
--       ve ACL değişmez — create or replace mevcut ACL'yi korur; bu işleve grant / revoke YAZILMAZ.
--
-- ════════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- GERİ ALMA (rollback) — yorum işaretleri kaldırılıp sırayla çalıştırılır. get_pending_counts'un bu migration'dan
-- önceki katalog gövdesi birebir aşağıdadır (içindeki dosya:satır atıfları o tarihte yazılmıştır); ACL create or
-- replace ile korunur.
-- ════════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- drop function if exists public.delete_guardian_meeting_note(uuid, uuid);
-- drop function if exists public.save_guardian_meeting_note(uuid, jsonb);
-- drop table if exists public.guardian_meeting_notes;
--
-- CREATE OR REPLACE FUNCTION public.get_pending_counts(p_org uuid, p_location uuid DEFAULT NULL::uuid)
--  RETURNS jsonb
--  LANGUAGE plpgsql
--  STABLE SECURITY DEFINER
--  SET search_path TO 'public'
-- AS $function$
-- declare
--   v_role text;
--   v_mazeret int;
--   v_izin int;
--   v_uyari int;
--   v_geciken_fatura int;
--   v_bayat_riza int;
--   v_okunmamis_mesaj int;
--   v_okunmamis_bulten int;
--   v_bekleyen_onay int;
--   v_dekont int;
--   v_eksik_evrak int;
-- begin
--   -- KAPI 1: biçim. Yalnız NULL kontrolü.
--   if p_org is null then
--     raise exception 'gecersiz_girdi';
--   end if;
--
--   -- KAPI 2: rol.
--   v_role := coalesce(public.current_role(p_org), '');
--   if v_role = '' then
--     raise exception 'yetkisiz';
--   end if;
--
--   -- KAPI 4: girdi — p_location doluysa bu org'a ait VE aktif olmalı, parent
--   -- DIŞINDA current_location_ids(p_org) üyelik doğrulaması da eklenir.
--   if p_location is not null then
--     if not exists (
--       select 1 from locations l
--       where l.id = p_location and l.organization_id = p_org and l.is_active
--     ) then
--       raise exception 'gecersiz_girdi';
--     end if;
--     if v_role <> 'parent' and p_location not in (select public.current_location_ids(p_org)) then
--       raise exception 'gecersiz_girdi';
--     end if;
--   end if;
--
--   -- ══════════════════════════════════════════════════════════════════
--   -- Rol dalları. `security definer` RLS'i ATLAR → HER sorguya
--   -- organization_id = p_org ELLE eklenir.
--   -- ══════════════════════════════════════════════════════════════════
--
--   if v_role in ('owner', 'admin') then
--     select count(*) into v_mazeret
--     from absence_notices a
--     where a.organization_id = p_org
--       and a.status = 'pending'
--       and (p_location is null or a.location_id = p_location);
--
--     select count(*) into v_izin
--     from staff_leaves s
--     where s.organization_id = p_org
--       and s.status = 'pending';
--
--     select count(*) into v_uyari
--     from attendance_alerts al
--     where al.organization_id = p_org
--       and al.durum = 'bekliyor';
--
--     select count(*) into v_geciken_fatura
--     from invoices i
--     where i.organization_id = p_org
--       and i.status = 'overdue'
--       and i.deleted_at is null
--       and (p_location is null or i.location_id = p_location);
--
--     select count(*) into v_bayat_riza
--     from consents c
--     left join lateral (
--       select lt.surum from legal_texts lt
--       where lt.organization_id = c.organization_id and lt.consent_type = c.consent_type
--       order by lt.yayinlandi_at desc, lt.id desc
--       limit 1
--     ) a on true
--     where c.organization_id = p_org
--       and c.granted = true
--       and c.revoked_at is null
--       and a.surum is not null
--       and c.text_version is distinct from a.surum
--       and (
--         (c.subject_type = 'child'
--           and exists (select 1 from children ch
--                       where ch.id = c.subject_id and ch.organization_id = c.organization_id
--                         and ch.deleted_at is null))
--         or
--         (c.subject_type = 'guardian'
--           and exists (select 1 from guardians g
--                       where g.id = c.subject_id and g.organization_id = c.organization_id
--                         and g.deleted_at is null))
--       );
--
--     select count(*) into v_dekont
--     from payment_receipts r
--     where r.organization_id = p_org and r.status = 'bekliyor' and r.deleted_at is null
--       and (p_location is null or r.location_id = p_location);
--
--     -- eksik_evrak — G45 Görev 7 (KK6): en az bir gerekli belgesi eksik olan
--     -- ÇOCUK sayısı (belge sayısı değil). İfade, get_document_compliance'ın
--     -- (20260903140000_g45_uyum_duzeltme.sql) "hucre"/"hesap" CTE'lerindeki
--     -- gerekli/eksik tanımının BİREBİR mantıksal kopyasıdır — assert 19 bu
--     -- pariteyi kilitler. owner/admin: current_location_ids(p_org) + p_location
--     -- süzgeci (roster CTE'yle AYNI).
--     select count(distinct r.id) into v_eksik_evrak
--     from (
--       select c.id, c.enrollment_date, c.special_education
--       from children c
--       where c.organization_id = p_org
--         and c.deleted_at is null
--         and c.status in ('active','on_leave')
--         and c.location_id in (select public.current_location_ids(p_org))
--         and (p_location is null or c.location_id = p_location)
--     ) r
--     join document_catalog dc on dc.organization_id = p_org and dc.aktif
--     left join child_documents cd
--       on cd.organization_id = p_org and cd.child_id = r.id and cd.doc_type = dc.doc_type
--     where (dc.zorunluluk = 'zorunlu'
--            or (dc.zorunluluk = 'kosullu' and dc.kosul = 'ozel_egitim' and r.special_education))
--       and (coalesce(cd.durum,'bekleniyor') not in ('teslim_edildi','onaylandi')
--            or (dc.yenileme = 'yillik' and cd.donem is not null and cd.donem < public.aktif_egitim_yili()));
--
--     return jsonb_build_object(
--       'mazeret', v_mazeret, 'izin', v_izin, 'uyari', v_uyari,
--       'geciken_fatura', v_geciken_fatura, 'bayat_riza', v_bayat_riza,
--       'dekont', v_dekont, 'eksik_evrak', v_eksik_evrak
--     );
--
--   elsif v_role = 'teacher' then
--     select count(*) into v_mazeret
--     from absence_notices a
--     where a.organization_id = p_org
--       and a.status = 'pending'
--       and a.child_id in (select public.current_teacher_child_ids())
--       and (p_location is null or a.location_id = p_location);
--
--     select count(*) into v_uyari
--     from attendance_alerts al
--     where al.organization_id = p_org
--       and al.durum = 'bekliyor'
--       and al.child_id in (select public.current_teacher_child_ids());
--
--     -- eksik_evrak — teacher: owner/admin İLE AYNI r alt sorgusu + current_
--     -- teacher_child_ids() daraltması (roster CTE'nin `v_role='teacher'`
--     -- dalıyla AYNI kalıp).
--     select count(distinct r.id) into v_eksik_evrak
--     from (
--       select c.id, c.enrollment_date, c.special_education
--       from children c
--       where c.organization_id = p_org
--         and c.deleted_at is null
--         and c.status in ('active','on_leave')
--         and c.location_id in (select public.current_location_ids(p_org))
--         and (p_location is null or c.location_id = p_location)
--         and c.id in (select public.current_teacher_child_ids())
--     ) r
--     join document_catalog dc on dc.organization_id = p_org and dc.aktif
--     left join child_documents cd
--       on cd.organization_id = p_org and cd.child_id = r.id and cd.doc_type = dc.doc_type
--     where (dc.zorunluluk = 'zorunlu'
--            or (dc.zorunluluk = 'kosullu' and dc.kosul = 'ozel_egitim' and r.special_education))
--       and (coalesce(cd.durum,'bekleniyor') not in ('teslim_edildi','onaylandi')
--            or (dc.yenileme = 'yillik' and cd.donem is not null and cd.donem < public.aktif_egitim_yili()));
--
--     return jsonb_build_object('mazeret', v_mazeret, 'uyari', v_uyari, 'eksik_evrak', v_eksik_evrak);
--
--   elsif v_role = 'accounting' then
--     select count(*) into v_geciken_fatura
--     from invoices i
--     where i.organization_id = p_org
--       and i.status = 'overdue'
--       and i.deleted_at is null
--       and (p_location is null or i.location_id = p_location);
--
--     select count(*) into v_dekont
--     from payment_receipts r
--     where r.organization_id = p_org and r.status = 'bekliyor' and r.deleted_at is null
--       and (p_location is null or r.location_id = p_location);
--
--     return jsonb_build_object('geciken_fatura', v_geciken_fatura, 'dekont', v_dekont);
--
--   elsif v_role = 'parent' then
--     select coalesce(sum(cnt), 0) into v_okunmamis_mesaj
--     from (
--       select count(m.id) filter (
--         where m.sender_role = 'teacher'
--           and m.created_at > coalesce(t.parent_last_read_at, '-infinity')
--       ) as cnt
--       from message_threads t
--       join messages m on m.thread_id = t.id
--       where t.organization_id = p_org
--         and t.child_id in (select public.current_guardian_child_ids())
--       group by t.id
--     ) x;
--
--     select count(*) into v_okunmamis_bulten
--     from daily_bulletins b
--     where b.organization_id = p_org
--       and b.status = 'published'
--       and public.guardian_sees_class_on(b.class_id, b.bulletin_date)
--       and (p_location is null or b.location_id = p_location)
--       and not exists (
--         select 1 from bulletin_reads r
--         where r.bulletin_id = b.id and r.guardian_user_id = auth.uid()
--       );
--
--     select count(*) into v_bekleyen_onay
--     from children ch
--     cross join (values ('photo'),('health_data'),('kvkk_aydinlatma')) as ct(consent_type)
--     where ch.organization_id = p_org
--       and ch.deleted_at is null
--       and ch.id in (select public.current_guardian_child_ids())
--       and not exists (
--         select 1 from consents c
--         where c.organization_id = p_org
--           and c.subject_type = 'child'
--           and c.subject_id = ch.id
--           and c.consent_type = ct.consent_type
--           and c.granted
--           and c.revoked_at is null
--       );
--
--     -- eksik_evrak — parent: v_bekleyen_onay'ın (yukarıda) AYNI kalıbı — veli
--     -- lokasyon üyesi DEĞİLDİR (current_location_ids(p_org) veli için HER ZAMAN
--     -- boş küme döner, 20260811100000_g20_lokasyon_temel.sql:165-182 — rol
--     -- listesinde 'parent' yok), bu yüzden current_location_ids SÜZGECİ
--     -- UYGULANMAZ; p_location süzgeci de (v_bekleyen_onay ile AYNI ilke)
--     -- uygulanmaz — veli kendi çocuğunun kaydına lokasyon bağımsız erişir.
--     select count(distinct r.id) into v_eksik_evrak
--     from (
--       select c.id, c.enrollment_date, c.special_education
--       from children c
--       where c.organization_id = p_org
--         and c.deleted_at is null
--         and c.status in ('active','on_leave')
--         and c.id in (select public.current_guardian_child_ids())
--     ) r
--     join document_catalog dc on dc.organization_id = p_org and dc.aktif
--     left join child_documents cd
--       on cd.organization_id = p_org and cd.child_id = r.id and cd.doc_type = dc.doc_type
--     where (dc.zorunluluk = 'zorunlu'
--            or (dc.zorunluluk = 'kosullu' and dc.kosul = 'ozel_egitim' and r.special_education))
--       and (coalesce(cd.durum,'bekleniyor') not in ('teslim_edildi','onaylandi')
--            or (dc.yenileme = 'yillik' and cd.donem is not null and cd.donem < public.aktif_egitim_yili()));
--
--     return jsonb_build_object(
--       'okunmamis_mesaj', v_okunmamis_mesaj,
--       'okunmamis_bulten', v_okunmamis_bulten,
--       'bekleyen_onay', v_bekleyen_onay,
--       'eksik_evrak', v_eksik_evrak
--     );
--   end if;
--
--   return '{}'::jsonb;
-- end;
-- $function$
-- ════════════════════════════════════════════════════════════════════════════════════════════════════════════════

-- ════════════════════════════════════════════════════════════════════
-- 1. Tablo
-- ════════════════════════════════════════════════════════════════════
create table public.guardian_meeting_notes (
  id                uuid primary key default gen_random_uuid(),
  organization_id   uuid not null references public.organizations(id) on delete cascade,
  location_id       uuid not null references public.locations(id),
  child_id          uuid not null references public.children(id) on delete cascade,
  meeting_date      date not null,
  channel           text not null check (channel in ('telefon','yuz_yuze','whatsapp','diger')),
  summary           text not null check (length(summary) between 1 and 2000),
  follow_up_date    date,
  follow_up_done_at timestamptz,
  created_by        uuid not null references auth.users(id),
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

create index guardian_meeting_notes_org_child_idx
  on public.guardian_meeting_notes (organization_id, child_id);
-- Takip sayacı (get_pending_counts.gorusme_takip) ve ekrandaki "takip bekleyenler" süzgeci yalnız tamamlanmamış
-- notları tarar.
create index guardian_meeting_notes_takip_idx
  on public.guardian_meeting_notes (organization_id, follow_up_date)
  where follow_up_done_at is null;

-- location_id çocuktan türetilir (medication_logs.set_location_default kalıbı). Güncellemede çocuk değişebileceği
-- için save_guardian_meeting_note location_id'yi çocuğun kampüsüyle AÇIKÇA yazar.
create trigger set_location_default
  before insert on public.guardian_meeting_notes
  for each row execute function public.set_location_id_default();
create trigger set_updated_at
  before update on public.guardian_meeting_notes
  for each row execute function public.set_updated_at();

-- ════════════════════════════════════════════════════════════════════
-- 2. RLS + grant (kimse erişemez doğar; yalnız okuma açılır)
-- ════════════════════════════════════════════════════════════════════
alter table public.guardian_meeting_notes enable row level security;

create policy guardian_meeting_notes_admin_select on public.guardian_meeting_notes
  for select using (
    public.role_can(coalesce(public.current_role(organization_id), ''), 'org.admin')
    and location_id in (select public.current_location_ids(organization_id))
  );

grant select on public.guardian_meeting_notes to authenticated;

-- ════════════════════════════════════════════════════════════════════
-- 3. save_guardian_meeting_note — oluştur (p.id yok) / güncelle (p.id var)
-- ════════════════════════════════════════════════════════════════════
create or replace function public.save_guardian_meeting_note(p_org uuid, p jsonb)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id     uuid;
  v_child  uuid;
  v_tarih  date;
  v_kanal  text;
  v_ozet   text;
  v_takip  date;
  v_tamam  boolean;
  v_konum  uuid;
  v_satir  guardian_meeting_notes%rowtype;
begin
  -- KAPI 1: rol — yalnız org.admin (owner / admin; F1).
  if not public.role_can(coalesce(public.current_role(p_org), ''), 'org.admin') then
    raise exception 'yetkisiz';
  end if;

  -- KAPI 2: girdi. Ham jsonb → uuid / date / boolean dönüşümleri tek blokta; ham 22P02 / 22007 / 22008 istemciye
  -- sızmaz (save_finance_item cast-sarma kalıbı). Metinler btrim + boşsa NULL.
  begin
    v_id    := nullif(btrim(p->>'id'), '')::uuid;
    v_child := nullif(btrim(p->>'child_id'), '')::uuid;
    v_tarih := nullif(btrim(p->>'meeting_date'), '')::date;
    v_takip := nullif(btrim(p->>'follow_up_date'), '')::date;
    v_tamam := (p->>'follow_up_done')::boolean;
  exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow then
    raise exception 'gecersiz_girdi';
  end;
  v_kanal := nullif(btrim(p->>'channel'), '');
  v_ozet  := nullif(btrim(p->>'summary'), '');

  -- NULL-tuzağı (G45 dersi): her kontrol AYRICA `is null` ile; aksi halde eksik alan ham not-null / CHECK hatası
  -- olarak sızardı. Sınırlar tablo CHECK'leriyle AYNI (F2).
  if v_child is null or v_tarih is null then
    raise exception 'gecersiz_girdi';
  end if;
  if v_kanal is null or v_kanal not in ('telefon', 'yuz_yuze', 'whatsapp', 'diger') then
    raise exception 'gecersiz_girdi';
  end if;
  if v_ozet is null or char_length(v_ozet) > 2000 then
    raise exception 'gecersiz_girdi';
  end if;

  -- KAPI 3 (yalnız güncelleme): not bu okulda olmalı (değilse `bulunamadi`) ve notun bugünkü kampüsü çağıranın
  -- kampüsleri içinde olmalı (değilse `yetkisiz`). FOR UPDATE ile satır kilidi.
  if v_id is not null then
    select * into v_satir from guardian_meeting_notes
     where id = v_id and organization_id = p_org
     for update;
    if not found then
      raise exception 'bulunamadi';
    end if;
    if not exists (
      select 1 from public.current_location_ids(p_org) as l(id) where l.id = v_satir.location_id
    ) then
      raise exception 'yetkisiz';
    end if;
  end if;

  -- KAPI 4: çocuk bu okulun ve silinmemiş (değilse `yetkisiz`); çocuğun kampüsü çağıranın kampüsleri içinde.
  select c.location_id into v_konum
    from children c
   where c.id = v_child and c.organization_id = p_org and c.deleted_at is null;
  if not found then
    raise exception 'yetkisiz';
  end if;
  if not exists (
    select 1 from public.current_location_ids(p_org) as l(id) where l.id = v_konum
  ) then
    raise exception 'yetkisiz';
  end if;

  if v_id is null then
    -- OLUŞTURMA: location_id tetikleyiciden (çocuğun kampüsü); follow_up_done yoksa / false ise takip açık.
    insert into guardian_meeting_notes (
      organization_id, child_id, meeting_date, channel, summary,
      follow_up_date, follow_up_done_at, created_by
    ) values (
      p_org, v_child, v_tarih, v_kanal, v_ozet,
      v_takip, case when v_tamam then now() end, auth.uid()
    )
    returning id into v_id;
  else
    -- GÜNCELLEME: follow_up_done true → tamamlanma anı (zaten doluysa korunur), false → boş, gönderilmemişse
    -- mevcut değer korunur. created_by değişmez.
    update guardian_meeting_notes
       set child_id = v_child,
           location_id = v_konum,
           meeting_date = v_tarih,
           channel = v_kanal,
           summary = v_ozet,
           follow_up_date = v_takip,
           follow_up_done_at = case
             when v_tamam is null then v_satir.follow_up_done_at
             when v_tamam then coalesce(v_satir.follow_up_done_at, now())
             else null
           end
     where id = v_id;
  end if;

  -- Audit: diff yalnız çocuk kimliği; özet metni, kanal ve tarih YAZILMAZ (F4).
  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (p_org, auth.uid(), 'meeting_note.saved', 'meeting_note', v_id,
          jsonb_build_object('child_id', v_child));

  return v_id;
end;
$$;

revoke all on function public.save_guardian_meeting_note(uuid, jsonb) from public, anon, authenticated;
grant execute on function public.save_guardian_meeting_note(uuid, jsonb) to authenticated;

-- ════════════════════════════════════════════════════════════════════
-- 4. delete_guardian_meeting_note — kalıcı silme (F4)
-- ════════════════════════════════════════════════════════════════════
create or replace function public.delete_guardian_meeting_note(p_org uuid, p_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_satir guardian_meeting_notes%rowtype;
begin
  -- KAPI 1: rol — yalnız org.admin.
  if not public.role_can(coalesce(public.current_role(p_org), ''), 'org.admin') then
    raise exception 'yetkisiz';
  end if;

  -- KAPI 2: not bu okulda olmalı (p_id boşsa da `bulunamadi`); notun kampüsü çağıranın kampüsleri içinde.
  select * into v_satir from guardian_meeting_notes
   where id = p_id and organization_id = p_org
   for update;
  if not found then
    raise exception 'bulunamadi';
  end if;
  if not exists (
    select 1 from public.current_location_ids(p_org) as l(id) where l.id = v_satir.location_id
  ) then
    raise exception 'yetkisiz';
  end if;

  delete from guardian_meeting_notes where id = p_id;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (p_org, auth.uid(), 'meeting_note.deleted', 'meeting_note', p_id,
          jsonb_build_object('child_id', v_satir.child_id));
end;
$$;

revoke all on function public.delete_guardian_meeting_note(uuid, uuid) from public, anon, authenticated;
grant execute on function public.delete_guardian_meeting_note(uuid, uuid) to authenticated;

-- ════════════════════════════════════════════════════════════════════
-- 5. get_pending_counts — owner / admin dalına gorusme_takip (gövde yerel katalogdan; ACL korunur)
-- ════════════════════════════════════════════════════════════════════
CREATE OR REPLACE FUNCTION public.get_pending_counts(p_org uuid, p_location uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
  v_dekont int;
  v_eksik_evrak int;
  v_gorusme_takip int;
begin
  -- KAPI 1: biçim. Yalnız NULL kontrolü.
  if p_org is null then
    raise exception 'gecersiz_girdi';
  end if;

  -- KAPI 2: rol.
  v_role := coalesce(public.current_role(p_org), '');
  if v_role = '' then
    raise exception 'yetkisiz';
  end if;

  -- KAPI 4: girdi — p_location doluysa bu org'a ait VE aktif olmalı, parent
  -- DIŞINDA current_location_ids(p_org) üyelik doğrulaması da eklenir.
  -- (Y4-2: üyelik ifadesi `not in (select …)` yerine `not exists` — davranış aynı.)
  if p_location is not null then
    if not exists (
      select 1 from locations l
      where l.id = p_location and l.organization_id = p_org and l.is_active
    ) then
      raise exception 'gecersiz_girdi';
    end if;
    if v_role <> 'parent' and not exists (
      select 1 from public.current_location_ids(p_org) as cl(id) where cl.id = p_location
    ) then
      raise exception 'gecersiz_girdi';
    end if;
  end if;

  -- ══════════════════════════════════════════════════════════════════
  -- Rol dalları. `security definer` RLS'i ATLAR → HER sorguya
  -- organization_id = p_org ELLE eklenir.
  -- ══════════════════════════════════════════════════════════════════

  if v_role in ('owner', 'admin') then
    select count(*) into v_mazeret
    from absence_notices a
    where a.organization_id = p_org
      and a.status = 'pending'
      and (p_location is null or a.location_id = p_location);

    select count(*) into v_izin
    from staff_leaves s
    where s.organization_id = p_org
      and s.status = 'pending';

    select count(*) into v_uyari
    from attendance_alerts al
    where al.organization_id = p_org
      and al.durum = 'bekliyor';

    select count(*) into v_geciken_fatura
    from invoices i
    where i.organization_id = p_org
      and i.status = 'overdue'
      and i.deleted_at is null
      and (p_location is null or i.location_id = p_location);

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

    select count(*) into v_dekont
    from payment_receipts r
    where r.organization_id = p_org and r.status = 'bekliyor' and r.deleted_at is null
      and (p_location is null or r.location_id = p_location);

    -- eksik_evrak — G45 Görev 7 (KK6): en az bir gerekli belgesi eksik olan
    -- ÇOCUK sayısı (belge sayısı değil). İfade, get_document_compliance'ın
    -- (20260903140000_g45_uyum_duzeltme.sql) "hucre"/"hesap" CTE'lerindeki
    -- gerekli/eksik tanımının BİREBİR mantıksal kopyasıdır — assert 19 bu
    -- pariteyi kilitler. owner/admin: current_location_ids(p_org) + p_location
    -- süzgeci (roster CTE'yle AYNI).
    select count(distinct r.id) into v_eksik_evrak
    from (
      select c.id, c.enrollment_date, c.special_education
      from children c
      where c.organization_id = p_org
        and c.deleted_at is null
        and c.status in ('active','on_leave')
        and c.location_id in (select public.current_location_ids(p_org))
        and (p_location is null or c.location_id = p_location)
    ) r
    join document_catalog dc on dc.organization_id = p_org and dc.aktif
    left join child_documents cd
      on cd.organization_id = p_org and cd.child_id = r.id and cd.doc_type = dc.doc_type
    where (dc.zorunluluk = 'zorunlu'
           or (dc.zorunluluk = 'kosullu' and dc.kosul = 'ozel_egitim' and r.special_education))
      and (coalesce(cd.durum,'bekleniyor') not in ('teslim_edildi','onaylandi')
           or (dc.yenileme = 'yillik' and cd.donem is not null and cd.donem < public.aktif_egitim_yili()));

    -- gorusme_takip — Y4-2: takip günü İstanbul bugününe gelmiş / geçmiş ve "Takip tamamlandı"
    -- işaretlenmemiş görüşme notu sayısı (follow_up_date boşsa sayılmaz). Kampüs süzgeci eksik_evrak
    -- ile AYNI kalıp: current_location_ids(p_org) + p_location.
    select count(*) into v_gorusme_takip
    from guardian_meeting_notes n
    where n.organization_id = p_org
      and n.follow_up_done_at is null
      and n.follow_up_date <= (now() at time zone 'Europe/Istanbul')::date
      and n.location_id in (select public.current_location_ids(p_org))
      and (p_location is null or n.location_id = p_location);

    return jsonb_build_object(
      'mazeret', v_mazeret, 'izin', v_izin, 'uyari', v_uyari,
      'geciken_fatura', v_geciken_fatura, 'bayat_riza', v_bayat_riza,
      'dekont', v_dekont, 'eksik_evrak', v_eksik_evrak,
      'gorusme_takip', v_gorusme_takip
    );

  elsif v_role = 'teacher' then
    select count(*) into v_mazeret
    from absence_notices a
    where a.organization_id = p_org
      and a.status = 'pending'
      and a.child_id in (select public.current_teacher_child_ids())
      and (p_location is null or a.location_id = p_location);

    select count(*) into v_uyari
    from attendance_alerts al
    where al.organization_id = p_org
      and al.durum = 'bekliyor'
      and al.child_id in (select public.current_teacher_child_ids());

    -- eksik_evrak — teacher: owner/admin İLE AYNI r alt sorgusu + current_
    -- teacher_child_ids() daraltması (roster CTE'nin `v_role='teacher'`
    -- dalıyla AYNI kalıp).
    select count(distinct r.id) into v_eksik_evrak
    from (
      select c.id, c.enrollment_date, c.special_education
      from children c
      where c.organization_id = p_org
        and c.deleted_at is null
        and c.status in ('active','on_leave')
        and c.location_id in (select public.current_location_ids(p_org))
        and (p_location is null or c.location_id = p_location)
        and c.id in (select public.current_teacher_child_ids())
    ) r
    join document_catalog dc on dc.organization_id = p_org and dc.aktif
    left join child_documents cd
      on cd.organization_id = p_org and cd.child_id = r.id and cd.doc_type = dc.doc_type
    where (dc.zorunluluk = 'zorunlu'
           or (dc.zorunluluk = 'kosullu' and dc.kosul = 'ozel_egitim' and r.special_education))
      and (coalesce(cd.durum,'bekleniyor') not in ('teslim_edildi','onaylandi')
           or (dc.yenileme = 'yillik' and cd.donem is not null and cd.donem < public.aktif_egitim_yili()));

    return jsonb_build_object('mazeret', v_mazeret, 'uyari', v_uyari, 'eksik_evrak', v_eksik_evrak);

  elsif v_role = 'accounting' then
    select count(*) into v_geciken_fatura
    from invoices i
    where i.organization_id = p_org
      and i.status = 'overdue'
      and i.deleted_at is null
      and (p_location is null or i.location_id = p_location);

    select count(*) into v_dekont
    from payment_receipts r
    where r.organization_id = p_org and r.status = 'bekliyor' and r.deleted_at is null
      and (p_location is null or r.location_id = p_location);

    return jsonb_build_object('geciken_fatura', v_geciken_fatura, 'dekont', v_dekont);

  elsif v_role = 'parent' then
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

    -- eksik_evrak — parent: v_bekleyen_onay'ın (yukarıda) AYNI kalıbı — veli
    -- lokasyon üyesi DEĞİLDİR (current_location_ids(p_org) veli için HER ZAMAN
    -- boş küme döner, 20260811100000_g20_lokasyon_temel.sql:165-182 — rol
    -- listesinde 'parent' yok), bu yüzden current_location_ids SÜZGECİ
    -- UYGULANMAZ; p_location süzgeci de (v_bekleyen_onay ile AYNI ilke)
    -- uygulanmaz — veli kendi çocuğunun kaydına lokasyon bağımsız erişir.
    select count(distinct r.id) into v_eksik_evrak
    from (
      select c.id, c.enrollment_date, c.special_education
      from children c
      where c.organization_id = p_org
        and c.deleted_at is null
        and c.status in ('active','on_leave')
        and c.id in (select public.current_guardian_child_ids())
    ) r
    join document_catalog dc on dc.organization_id = p_org and dc.aktif
    left join child_documents cd
      on cd.organization_id = p_org and cd.child_id = r.id and cd.doc_type = dc.doc_type
    where (dc.zorunluluk = 'zorunlu'
           or (dc.zorunluluk = 'kosullu' and dc.kosul = 'ozel_egitim' and r.special_education))
      and (coalesce(cd.durum,'bekleniyor') not in ('teslim_edildi','onaylandi')
           or (dc.yenileme = 'yillik' and cd.donem is not null and cd.donem < public.aktif_egitim_yili()));

    return jsonb_build_object(
      'okunmamis_mesaj', v_okunmamis_mesaj,
      'okunmamis_bulten', v_okunmamis_bulten,
      'bekleyen_onay', v_bekleyen_onay,
      'eksik_evrak', v_eksik_evrak
    );
  end if;

  return '{}'::jsonb;
end;
$function$;
