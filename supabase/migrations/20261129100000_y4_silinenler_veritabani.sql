-- 20261129100000_y4_silinenler_veritabani.sql — Y4-10: mesaj, gelişim ve okundu tabloları ile veliye özgü işlevler
-- düşer; üç işlevdeki ölü dallar çıkar
--
-- Amaç: arayüzü Y4-9a / Y4-9b / Y4-9c'de silinen özelliklerin veritabanı tarafı da kalkar:
--   (1) F2 — on iki işlev DÜŞER (arayüzde ve sunucu programlarında çağıranı yok). `cascade` YOK: beklenmeyen bir
--       bağlılık varsa migration durur.
--   (2) F1 — beş tablo DÜŞER: messages, message_threads, development_reports, announcement_reads, bulletin_reads
--       (10 politika, iki tetikleyici ve dizinleriyle; messages düşünce supabase_realtime yayınından da çıkar).
--       `cascade` yalnız tablolar için yazılır. Ortak tetikleyici işlevleri (set_updated_at,
--       set_location_id_default) KALIR. Veri göçü YOK (K-YW-2).
--   (3) F3 — üç işlev ölü dalı olmadan yeniden yazılır:
--       get_pending_counts    : `parent` dalı ve yalnız onun üç değişkeni çıktı; veli artık boş nesne ({}) alır.
--       submit_payment_receipt: veli dalı çıktı; fees.manage izni olmayan her rol `yetkisiz` alır.
--       role_can              : yalnız 'messages.center' dalı çıktı.
-- DEĞİŞMEYENLER: accounting_children_list (F4), `member.invite` izni ve davet işlevleri, öbür tablolardaki veli /
-- öğretmen politikaları, kişi talebi onay akışı (F5, hepsi Y5). Yaşayan sekiz işlevin gövdesinde düşen adları anan
-- yorum satırları için o işlevler yeniden yazılmaz (F6).
-- Kaynak: docs/superpowers/plans/y4-kartlar/y4-10-silinenler-veritabani.md (P1; lider kararları F1–F7).
--
-- YÖNTEM: üç işlevin gövdesi koşu başındaki yerel katalogdan (pg_get_functiondef) alındı; yalnız F3'teki satırlar
-- çıktı (submit_payment_receipt'te rol kapısı öne alındığı için yönetici dalının girintisi bir kademe azaldı). İmza,
-- dönüş tipi, oynaklık, SECURITY DEFINER / INVOKER, search_path, sahiplik ve ACL değişmez (create or replace mevcut
-- ACL'yi korur; grant / revoke YAZILMAZ). Yeni işlev ya da tablo yoktur.
--
-- ════════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- GERİ ALMA (rollback) — sırasıyla: tablolar → işlevler → üç önceki gövde. Veri geri gelmez (tablolarda yalnız demo
-- satırları vardı). Aşağıdaki dosyalardan yalnız adı geçen nesnenin metni çalıştırılır.
--
-- 1) Tablolar (kolon, kısıt, dizin, RLS, politika ve `grant` satırlarıyla):
--    message_threads, messages → 20260805103000_mesajlasma_sema.sql (`alter publication supabase_realtime add table
--      public.messages` dahil); message_threads_staff_select'in son tanımı → 20260808120000_merkez_policyler_b.sql.
--    development_reports → 20260805200000_gelisim_sema.sql (set_updated_at tetikleyicisi ve guardian politikası
--      dahil); location_id kolonu (NOT NULL), (organization_id, location_id) yabancı anahtarı ve dizini (dosyadaki
--      do bloklarının bu tablo için ürettiği satırlar) ile set_location_default tetikleyicisi →
--      20260812100000_g20_lokasyon_kolonlar.sql; staff ve teacher politikalarının son tanımı →
--      20260812110000_g20_lokasyon_rls.sql.
--    bulletin_reads → 20260815120000_g23_bulten_sema.sql.
--    announcement_reads → 20260924110000_g87_analytics_a.sql.
--    Bu metinlerdeki mfa_aal2_kapisi politikası ve destek_yazma_bekci tetikleyicisi YARATILMAZ (ikisi de Y3'te
--    kalktı: 20261112170000_y3_kimlik_mfa_eposta.sql, 20261112150000_y3_destek_platform_duyurusu.sql).
--
--    Önceki katalog tablo hakları: announcement_reads dışındaki dördünde authenticated yalnız SELECT,
--    announcement_reads'te authenticated hiçbir hak; beşinde de service_role tam hak, anon / PUBLIC hiçbir hak.
--    Metinlerin verdiği haklar bununla karşılaştırılır, eksiği tamamlanır:
--      revoke all on public.message_threads, public.messages, public.development_reports, public.bulletin_reads,
--        public.announcement_reads from public, anon, authenticated;
--      grant select on public.message_threads, public.messages, public.development_reports, public.bulletin_reads
--        to authenticated;
--      grant all on public.message_threads, public.messages, public.development_reports, public.bulletin_reads,
--        public.announcement_reads to service_role;
--
-- 2) On iki işlev (son tanımı taşıyan migration; gövdeler katalogla karşılaştırıldı, (*) dışındakiler satır sonu
--    dışında aynı):
--    unread_summary(uuid), mark_thread_read(uuid, uuid)       → 20260805104000_mesajlasma_rpc.sql
--    send_message(uuid, uuid, text)                      (*)  → 20260805104000_mesajlasma_rpc.sql
--    request_child_contact(uuid, uuid, text, text, text, boolean) (*) → 20260806120000_kisiler_sema.sql
--    get_development_stats(uuid, uuid, date, date)            → 20260812130000_g20_lokasyon_okuma.sql
--    save_development_report(uuid, uuid, date, date, text, uuid) (*) → 20260812140000_g20_lokasyon_yetki.sql
--    publish_development_report(uuid, uuid)              (*)  → 20260812140000_g20_lokasyon_yetki.sql
--    mark_bulletin_read(uuid, uuid), bulletin_unread_summary(uuid) → 20260815130000_g23_bulten_rpc.sql
--    get_guardian_documents(jsonb)                            → 20260905100000_g45_veli_duzeltme_notu.sql
--    set_own_consent(uuid, uuid, text, boolean)               → 20260909150000_g57_set_own_consent_aal2.sql
--    mark_announcements_read(uuid, uuid[])                    → 20261020103000_g114_okundu_kampus.sql
--    (*) Bu dört metindeki "KAPI 2: Abonelik" bloğu (yorumu ve `raise exception 'abonelik_yok'; end if;` dahil)
--        ÇIKARILARAK çalıştırılır: 20261112100000_y2_abonelik_kapilari_sokumu.sql onu katalogda yerinde silmişti ve
--        bloğun okuduğu subscriptions tablosu artık yoktur.
--    İşlevler yeniden doğduğu için G40 kuralı gereği her biri için (önceki katalog ACL'si, on ikisinde de postgres,
--    service_role ve authenticated EXECUTE):
--      revoke all on function public.<ad>(<imza>) from public, anon, authenticated;
--      grant execute on function public.<ad>(<imza>) to authenticated, service_role;
--
-- 3) Üç işlevin önceki gövdesi (katalog gövdesiyle birebir; create or replace ile çalıştırılır, ACL korunur):
--    get_pending_counts(uuid, uuid)            → 20261122100000_y4_okundu_gostergeleri.sql (dosyanın çalışan gövdesi,
--                                                başındaki yorumlu "önceki" gövde DEĞİL)
--    submit_payment_receipt(uuid, uuid, jsonb) → 20261118120000_y4_belge_ekle.sql (dosyanın çalışan gövdesi)
--    role_can(text, text)                      → 20261112180000_y3_yapay_zeka_izni.sql (dosyanın çalışan gövdesi)
-- ════════════════════════════════════════════════════════════════════════════════════════════════════════════════

-- ── (1) İşlevler ──────────────────────────────────────────────────────────────────────────────────────────────────
drop function public.send_message(uuid, uuid, text);
drop function public.mark_thread_read(uuid, uuid);
drop function public.unread_summary(uuid);
drop function public.bulletin_unread_summary(uuid);
drop function public.mark_bulletin_read(uuid, uuid);
drop function public.mark_announcements_read(uuid, uuid[]);
drop function public.save_development_report(uuid, uuid, date, date, text, uuid);
drop function public.publish_development_report(uuid, uuid);
drop function public.get_development_stats(uuid, uuid, date, date);
drop function public.request_child_contact(uuid, uuid, text, text, text, boolean);
drop function public.get_guardian_documents(jsonb);
drop function public.set_own_consent(uuid, uuid, text, boolean);

-- ── (2) Tablolar ──────────────────────────────────────────────────────────────────────────────────────────────────
drop table public.messages cascade;
drop table public.message_threads cascade;
drop table public.development_reports cascade;
drop table public.announcement_reads cascade;
drop table public.bulletin_reads cascade;

-- ── (3) Ölü dalı olmayan üç gövde ─────────────────────────────────────────────────────────────────────────────────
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
      'eksik_evrak', v_eksik_evrak,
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

    return jsonb_build_object('geciken_fatura', v_geciken_fatura);
  end if;

  return '{}'::jsonb;
end;
$function$;

CREATE OR REPLACE FUNCTION public.submit_payment_receipt(p_org uuid, p_receipt uuid, p_data jsonb)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_role text := coalesce(public.current_role(p_org), '');
  v_invoice invoices%rowtype;
  v_invoice_id uuid;
  v_file_path text;
  v_file_mime text;
  v_declared_amount_raw jsonb;
  v_receipt_id uuid;
begin
  -- Rol kapısı: fees.manage sahibi (kurucu / yönetici / muhasebe) aidata ödeme
  -- belgesi ekler (Y4-4 F1–F4); izni olmayan her rol `yetkisiz` alır (Y4-10).
  if not public.role_can(v_role, 'fees.manage') then
    raise exception 'yetkisiz';
  end if;

  begin
    v_invoice_id := (p_data->>'invoiceId')::uuid;
  exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;

  if v_invoice_id is null then
    raise exception 'gecersiz_girdi';
  end if;

  -- Fatura bu okulda + silinmemiş (velilik daraltması yok).
  select * into v_invoice from invoices
  where id = v_invoice_id and organization_id = p_org and deleted_at is null;
  if not found then
    raise exception 'gecersiz_girdi';
  end if;

  -- Kampüs kapısı: `not exists` biçimi fail-closed (konum boş olsa da reddeder).
  if not exists (
    select 1 from public.current_location_ids(p_org) as l(location_id)
    where l.location_id = v_invoice.location_id
  ) then
    raise exception 'yetkisiz';
  end if;

  -- F3: iptal edilmiş aidata belge eklenmez; ödenmiş aidat dahil öbürlerine eklenir.
  if v_invoice.status = 'cancelled' then
    raise exception 'gecersiz_durum';
  end if;

  v_file_path := nullif(trim(coalesce(p_data->>'filePath', '')), '');
  v_file_mime := p_data->>'fileMime';
  if v_file_path is null or v_file_mime is null
    or v_file_mime not in ('application/pdf', 'image/jpeg', 'image/png', 'image/webp')
  then
    raise exception 'gecersiz_girdi';
  end if;

  -- Yol sahteciliği kapısı: nesne bu okulun bu faturasının klasöründe olmalı.
  if v_file_path not like (p_org::text || '/' || v_invoice_id::text || '/%') then
    raise exception 'gecersiz_girdi';
  end if;

  -- Yöneticinin belgesinde beyan edilen tutar yoktur.
  v_declared_amount_raw := p_data->'declaredAmount';
  if v_declared_amount_raw is not null and jsonb_typeof(v_declared_amount_raw) <> 'null' then
    raise exception 'gecersiz_girdi';
  end if;

  -- F2: tek adımda kayıtlı — onay adımı yok, tahsilat OLUŞTURULMAZ
  -- (payment_id ve resolution_note boş; resolution_check'in onaylandi dalı).
  insert into payment_receipts (
    organization_id, invoice_id, child_id, submitted_by, file_path, file_mime,
    status, resolved_by, resolved_at
  ) values (
    p_org, v_invoice_id, v_invoice.child_id, auth.uid(), v_file_path, v_file_mime,
    'onaylandi', auth.uid(), now()
  ) returning id into v_receipt_id;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (p_org, auth.uid(), 'receipt.submitted', 'payment_receipt', v_receipt_id,
          jsonb_build_object('receipt_id', v_receipt_id, 'invoice_id', v_invoice_id,
                             'status', 'onaylandi', 'kayit', 'yonetici'));

  return v_receipt_id;
end;
$function$;

CREATE OR REPLACE FUNCTION public.role_can(p_role text, p_permission text)
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SET search_path TO 'public'
AS $function$
  select case p_permission
    when 'org.settings'         then p_role in ('owner','admin')
    when 'org.privacy'          then p_role in ('owner','admin') -- G55 KARAR-019: KVKK yönetimi (rıza/hukuki metin/saklama) admin'e açıldı
    when 'org.audit'            then p_role = 'owner'            -- G55 KARAR-022: denetim izi (get_audit_entries + kısıtlı fatura/tahsilat) YALNIZ owner — denetlenen kişi kendi izini okumamalı
    when 'member.invite'        then p_role in ('owner','admin')
    when 'child.create'         then p_role in ('owner','admin')
    when 'class.manage'         then p_role in ('owner','admin')
    when 'attendance.take'      then p_role in ('owner','admin','teacher')
    when 'attendance.history'   then p_role in ('owner','admin')
    when 'report.write'         then p_role in ('owner','admin','teacher')
    when 'announcement.publish' then p_role in ('owner','admin','teacher')
    when 'fees.manage'          then p_role in ('owner','admin','accounting')
    when 'lottery.manage'       then p_role in ('owner','admin')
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
    when 'analytics.view'       then p_role in ('owner','admin') -- G87: /reports/analytics + Duyurular Analitik sekmesi
    else false
  end;
$function$;
