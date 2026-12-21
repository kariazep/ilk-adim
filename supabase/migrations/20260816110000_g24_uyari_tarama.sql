-- G24 Faz 2 — devamsızlık SAYIMI (`devamsizlik_sayisi`) + günlük TARAMA
-- (`scan_attendance_alerts`) + pg_cron zamanlaması. Kaynak: docs/plans/
-- 24-devamsizlik-uyari.md Faz 2 + karar defteri D1/D2/D3/D4/D5 + "Anti-pattern
-- korumaları" (kullanıcı onaylı plan), G24 Görev 2 görev kartı (Opus).
-- İskelet: 20260815120000_g23_bulten_sema.sql:1-52 (başlık/GERİ ALMA biçimi),
-- 20260801110000_payments_overdue.sql:315-339 (cron fonksiyonu iskeleti —
-- DEFINER + search_path + İstanbul-günü değişkeni + get diagnostics sayaç),
-- 20260803100000_saglamlastirma.sql:151-206 (cron ACL duruşu — ÜÇLÜ revoke →
-- yalnız service_role — + idempotent zamanlama bloğu), 20260801110000:355-372
-- (pg_cron idempotent zamanlama bloğu AYNEN), 20260815130000_g23_bulten_rpc.
-- sql:912-968 (fonksiyon ÜÇLÜ revoke + dar grant house-style).
--
-- ÖN KOŞUL: G24 Görev 1 (`20260816100000_g24_uyari_sema.sql`) commit'lenmiş —
-- bu migration onun üç tablosunu (attendance_alert_templates/_rules/_alerts)
-- ve `egitim_yili(date)` fonksiyonunu KULLANIR, hiçbirine DOKUNMAZ.
--
-- D1 (PENCERE): devamsızlık penceresi HER ZAMAN [1 Eylül <dönem başlangıcı>,
-- p_bugun] — dönem `egitim_yili(p_bugun)`'den türer. `current_date`/
-- `now()::date` KULLANILMAZ; `p_bugun` NULL ise İstanbul-bugünü
-- (`(now() at time zone 'Europe/Istanbul')::date`) kullanılır.
--
-- D2 (TOPLAM sayım): `status = 'absent'` olan günlerin ham sayısı. `late`/
-- `excused`/işaretsiz (satırı olmayan) gün SAYILMAZ — bu, eşitlik
-- karşılaştırmasının doğal sonucudur.
--
-- D3 (ARDIŞIK sayım): çocuğun GÜNCEL sınıfının "okul-günü kümesi" — o sınıfa
-- ait, pencere içindeki `status in ('present','absent','late')` tarihleri
-- (DISTINCT). Bu küme tarih-azalan sırada dolaşılır; ilk `absent` olmayan
-- (veya hiç satırı olmayan/işaretsiz) günde seri KIRILIR. Sonuç: "en güncel
-- kesintisiz absent serisi".
--   ⚠ OKUL-GÜNÜ KÜMESİ NEDEN `status in ('present','absent','late')` —
--   `excused` HARİÇ: `resolve_absence_notice` (20260806110000:324-345,
--   TASARIM KARARI 4) mazeret onayında hafta sonu/tatil AYIRMADAN aralıktaki
--   HER güne `excused` satırı yazıyor. Eğer okul-günü kümesi "o sınıfa ait
--   HERHANGİ BİR satır" olarak tanımlansaydı, cumartesi/pazar günleri de okul
--   günü sayılır ve mazeretli bir hafta sonu ardışık seriyi YANLIŞ YERE
--   kırardı (planın "hafta sonu excused satırının diziyi bozmadığı" kabul
--   maddesini kırmızıya düşürürdü). `status in ('present','absent','late')`
--   süzgeci bu çelişkiyi kapatır: yalnız-`excused` tarihler okul günü
--   SAYILMAZ, dolayısıyla hafta sonu mazereti seriyi bozmaz.
--   (Fable hükmü — plan D3 harfinin bu şekilde netleştirilmesi onaylandı.)
--   Bilinçli yaklaşıklık: yıl içinde sınıf değiştiren çocuk için GÜNCEL
--   sınıfın takvimi kullanılır — `class_memberships` tarihçesine bağlanmak
--   Faz 2 kapsamını genişletirdi, bilinçli olarak YAPILMADI.
--
-- D4 (ALICI SEÇİMİ): kanal `sms`/`uygulama_ici` → `child_guardians.
-- receives_notifications = true`; kanal `resmi_yazi` → `child_guardians.
-- is_legal_representative = true` (bu dalda `receives_notifications`
-- KULLANILMAZ). Her iki dalda da sıralama `is_primary desc, emergency_
-- priority asc nulls last, guardian_id` (son alan deterministik eşitlik-
-- bozucu). Alıcı bulunamazsa `alici_guardian_id` NULL kalır — kayıt YİNE
-- açılır (alıcısız durumu gizlemek yerine görünür kılmak; UI Faz 5'te
-- uyarır). `'uygulama_ici'` kanalının alıcı kuralı planda tanımsızdı —
-- SMS kuralıyla AYNI kabul edildi (varsayılan kurallar bu kanalı
-- kullanmadığından etki yüzeyi sıfırdır).
--
-- D5 (EPOSTA ATLAMA): `bildirim_tipi = 'eposta'` olan kurallar tarama
-- sırasında TAMAMEN atlanır (`r.bildirim_tipi <> 'eposta'` süzgeci) — eposta
-- kanalı bu fazda PASİF, hiçbir uyarı üretmez.
--
-- pg_net YOKTUR / KÖPRÜ KURULMAZ: bu projede `pg_net` uzantısı YOKTUR; cron'
-- dan Edge Function çağrılmaz, `net.http_post`/webhook/`supabase_functions.
-- http_request` köprüsü KURULMAZ (plan Faz 0 madde 2). Onaylı akış gönderimi
-- HER ZAMAN yöneticinin tıklamasıyla Faz 3'ün Edge Function'ından yapar —
-- `scan_attendance_alerts` YALNIZ `durum='bekliyor'` kaydı açar, gönderim
-- YAPMAZ (SMS/e-posta/HTTP çağrısı yok, `durum`'u asla 'gonderildi' yapmaz).
--
-- GERİ ALMA (ters sırada):
--   select cron.unschedule('scan-attendance-alerts');
--   drop function if exists public.scan_attendance_alerts(date);
--   drop function if exists public.devamsizlik_sayisi(uuid, text, date);
--   (pg_cron uzantısı BAŞKA işler tarafından da kullanılıyor — DROP EDİLMEZ)

-- ════════════════════════════════════════════════════════════════════
-- 1. devamsizlik_sayisi(p_child uuid, p_tip text, p_bugun date) returns int
--    [D1, D2, D3] — STABLE (DEFINER DEĞİL): çağıranın RLS'i altında çalışır.
--    `authenticated` gerekli: Faz 5 öğrenci detayı "dönem içi devamsızlık
--    sayısı" kartı; `service_role` gerekli: aşağıdaki DEFINER tarama
--    fonksiyonunun içeriden çağırması.
--
--    Ö-1 (Opus incelemesi) ⚠ 'ardisik' dalı ÇAĞIRANIN `attendance` RLS
--    görünürlüğüne DUYARLIDIR — dal, hedef çocuğun GÜNCEL sınıfının TÜM
--    üyelerinin kayıtlarını okuyarak "sınıfın okul-günü kümesi"ni kurar
--    (D3). Veli rolünün `attendance` RLS'i yalnız KENDİ çocuğunun
--    satırlarını gösterir (diğer sınıf arkadaşlarınınkini DEĞİL) — veli
--    bağlamında çağrılırsa okul-günü kümesi kendi çocuğunun satırlarına
--    ÇÖKER ve seri YANLIŞ ŞİŞEBİLİR (sınıf arkadaşının present/late günleri
--    görünmediğinden seri gereğinden erken kırılmaz/yanlış uzar). Bu yüzden
--    veli-yüzeyi (Faz 5 ekranı) BU FONKSİYONU YALNIZ `p_tip = 'toplam'` ile
--    çağırır (toplam dalı `attendance` tablosunu SADECE hedef çocuğun
--    kendi satırlarıyla filtreler, sınıf-geneli okuma YAPMAZ — RLS'e
--    duyarsızdır); `p_tip = 'ardisik'` YALNIZ personel/cron bağlamı
--    içindir (owner/admin/teacher `attendance` RLS'i sınıfın TÜMÜNÜ görür,
--    `scan_attendance_alerts` zaten `security definer` ile RLS'i bypass
--    eder).
-- ════════════════════════════════════════════════════════════════════

create or replace function public.devamsizlik_sayisi(p_child uuid, p_tip text, p_bugun date)
returns int
language plpgsql
stable
set search_path = public
as $$
declare
  v_bugun      date := coalesce(p_bugun, (now() at time zone 'Europe/Istanbul')::date);
  v_donem      text;
  v_baslangic  date;
  v_class      uuid;
  v_gun_sayisi int := 0;
  v_tarih      date;
  v_status     text;
begin
  -- Kapalı hata sözlüğü: düz literal, Türkçe açıklama cümlesi EKLENMEZ.
  if p_tip is null or p_tip not in ('toplam','ardisik') then
    raise exception 'gecersiz_girdi';
  end if;

  v_donem     := public.egitim_yili(v_bugun);
  v_baslangic := make_date(left(v_donem, 4)::int, 9, 1);   -- 1 Eylül [D1]

  if p_tip = 'toplam' then
    -- [D2] Yalnız `status = 'absent'` sayılır. `late`/`excused`/işaretsiz
    -- (satırı olmayan) gün bu eşitlik karşılaştırmasının doğal sonucu
    -- olarak SAYILMAZ.
    select count(*) into v_gun_sayisi
    from attendance a
    where a.child_id = p_child
      and a.date between v_baslangic and v_bugun
      and a.status = 'absent';

    return v_gun_sayisi;
  end if;

  -- p_tip = 'ardisik' [D3].
  select class_id into v_class from children where id = p_child and deleted_at is null;
  if v_class is null then
    -- Sınıfsız/silinmiş çocukta ardışık seri tanımsız — 0 döndür.
    return 0;
  end if;

  v_gun_sayisi := 0;
  for v_tarih in
    -- Okul-günü kümesi: o SINIFA ait (tek bir çocuğa değil), pencere
    -- içindeki `present`/`absent`/`late` tarihleri (DISTINCT, azalan sıra).
    -- `excused`-yalnız tarihler (hafta sonu mazeret emsali) bilerek HARİÇ —
    -- gerekçe migration başlığında (D3 bölümü) AÇIKLANMIŞTIR.
    select distinct a.date from attendance a
    where a.class_id = v_class
      and a.date between v_baslangic and v_bugun
      and a.status in ('present','absent','late')
    order by 1 desc
  loop
    -- Her okul günü için ÇOCUĞUN KENDİ o günkü durumu okunur (sınıfın değil).
    -- Satır yoksa (unmarked) SELECT INTO hedefi NULL olur — 'absent'
    -- eşitliğine düşmeyip döngüyü kırar (unmarked = seriyi kıran durum).
    select a2.status into v_status
    from attendance a2
    where a2.child_id = p_child and a2.date = v_tarih;

    if v_status = 'absent' then
      v_gun_sayisi := v_gun_sayisi + 1;
    else
      -- present/late/excused/unmarked — hepsinde seri KIRILIR.
      exit;
    end if;
  end loop;

  return v_gun_sayisi;
end;
$$;

revoke execute on function public.devamsizlik_sayisi(uuid, text, date) from public;
revoke execute on function public.devamsizlik_sayisi(uuid, text, date) from anon;
revoke execute on function public.devamsizlik_sayisi(uuid, text, date) from authenticated;
grant  execute on function public.devamsizlik_sayisi(uuid, text, date) to authenticated, service_role;

-- ════════════════════════════════════════════════════════════════════
-- 2. scan_attendance_alerts(p_bugun date default null) returns integer —
--    günlük tarama. DEFINER (client'a TAM kapalı — yalnız service_role/
--    pg_cron çağırır). Aktif kural × aktif öğrenci × lokasyon eşleşmesini
--    tarayıp eşiği aşanlar için `durum='bekliyor'` kaydı açar. GÖNDERİM
--    YAPMAZ (yukarıdaki başlık notu). `p_bugun` parametresi YALNIZ test
--    edilebilirlik içindir — cron parametresiz çağırır.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.scan_attendance_alerts(p_bugun date default null)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_bugun date := coalesce(p_bugun, (now() at time zone 'Europe/Istanbul')::date);
  v_count integer;
begin
  insert into attendance_alerts (
    organization_id, child_id, rule_id, donem, tetiklenme_tarihi,
    devamsizlik_gun_sayisi, alici_guardian_id, kanal, durum
  )
  select
    aday.organization_id, aday.child_id, aday.rule_id, public.egitim_yili(v_bugun), v_bugun,
    aday.gun, rcp.guardian_id, aday.bildirim_tipi, 'bekliyor'
  from (
    -- Aday küme: aktif kural × aktif öğrenci × lokasyon eşleşmesi, eşiği
    -- aşanlar. Eşik değeri KODA GÖMÜLMEZ (YAPMA-1) — yalnız `attendance_
    -- alert_rules`'tan okunur.
    select
      r.organization_id, c.id as child_id, r.id as rule_id, r.bildirim_tipi,
      d.gun
    from attendance_alert_rules r
    join children c
      on c.organization_id = r.organization_id
     and c.deleted_at is null
     and c.status in ('active','on_leave')                       -- aktif öğrenci süzgeci (api.ts:75-76)
     and (r.location_id is null or c.location_id = r.location_id) -- kural org-genelse herkes
    cross join lateral (
      select public.devamsizlik_sayisi(c.id, r.sayim_tipi, v_bugun) as gun
    ) d
    where r.aktif
      and r.bildirim_tipi <> 'eposta'                             -- [D5] eposta kanalı PASİF — atlanır
      and d.gun >= r.esik_gun_sayisi
  ) aday
  left join lateral (
    -- [D4] Alıcı seçimi — kanal'a göre iki ayrı süzgeç, AYNI sıralama.
    select cg.guardian_id
    from child_guardians cg
    join guardians g on g.id = cg.guardian_id and g.deleted_at is null
    where cg.child_id = aday.child_id and cg.organization_id = aday.organization_id
      and (
        (aday.bildirim_tipi in ('sms','uygulama_ici') and cg.receives_notifications)
        or (aday.bildirim_tipi = 'resmi_yazi' and cg.is_legal_representative)
      )
    order by cg.is_primary desc, cg.emergency_priority asc nulls last, cg.guardian_id
    limit 1
  ) rcp on true
  -- İdempotans + D9 kalıcı-iptal garantisi: (org, child, rule, donem)
  -- üzerinde TAM unique zaten var (Görev 1) — DO UPDATE KULLANILMAZ, mevcut
  -- kaydın (özellikle iptal edilmiş bir kaydın) durumunu ezmemek için.
  on conflict (organization_id, child_id, rule_id, donem) do nothing;

  get diagnostics v_count = row_count;

  -- Saf bakım/cron işi — audit_log'a YAZILMAZ (cleanup_* ve
  -- anonimize_lottery_applications emsali, 20260804110000:278-282).
  raise notice 'scan_attendance_alerts: % uyari eklendi (tarama gunu %)', v_count, v_bugun;

  return v_count;
end;
$$;

-- ACL (cron duruşu, 20260803100000:181-185 AYNEN) — `authenticated` ASLA
-- execute alamaz: istemci tarama tetikleyemez.
revoke execute on function public.scan_attendance_alerts(date) from public;
revoke execute on function public.scan_attendance_alerts(date) from anon;
revoke execute on function public.scan_attendance_alerts(date) from authenticated;
grant  execute on function public.scan_attendance_alerts(date) to service_role;

-- ════════════════════════════════════════════════════════════════════
-- 3. pg_cron zamanlaması — günlük UTC 01:45 (İstanbul 04:45). İdempotent
--    zamanlama: önce jobname varsa unschedule (20260801110000:362-372
--    AYNEN). Mevcut 4 iş `30 0`/`0 1`/`15 1`/`30 3` — çakışma YOK.
--    Cron komutu parametresiz çağırır (default null → İstanbul-bugün).
-- ════════════════════════════════════════════════════════════════════

create extension if not exists pg_cron;

do $$
begin
  if exists (select 1 from cron.job where jobname = 'scan-attendance-alerts') then
    perform cron.unschedule('scan-attendance-alerts');
  end if;
end;
$$;

select cron.schedule('scan-attendance-alerts', '45 1 * * *', $$select public.scan_attendance_alerts()$$);
