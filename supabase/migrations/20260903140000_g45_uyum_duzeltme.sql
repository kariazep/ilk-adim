-- G45 Faz 1 Görev 4 düzeltme — inceleme bulguları (Critical + Important).
-- Önceki gövde: 20260903130000_g45_uyum_rpc.sql (af91643b). `create or replace
-- function` ACL'i KORUR ama §7 kuralı gereği üçlü revoke/grant yine yazılır
-- (emsal: 20260828250000_g39_kullanim_tz.sql).
--
-- GERİ ALMA (önceki gövdeye dönüş — yalnız iki nokta değişti, gerisi AYNEN):
--   1) 'oran' satırını şuna geri al:
--        'oran',     case when sum((satir->>'gerekli_sayisi')::int) = 0 then 1
--                         else round(sum((satir->>'tamam_sayisi')::numeric)
--                                    / sum((satir->>'gerekli_sayisi')::numeric), 4) end
--   2) fonksiyon sonundaki `return v_sonuc;` satırını şuna geri al:
--        return coalesce(v_sonuc, jsonb_build_object(
--          'satirlar', '[]'::jsonb,
--          'ozet', jsonb_build_object('toplam',0,'eksiksiz',0,'eksik',0,'geciken',0,'oran',1)
--        ));
--   (Görülecek: bu geri alma bilerek Critical hatayı geri getirir — yalnız
--   dokümantasyon amaçlı, üretimde ASLA çalıştırılmaz.)
--
-- ── CRITICAL: boş roster'da (ör. yeni org, çocuğu olmayan öğretmen, hiçbir
-- çocuğu eşleşmeyen kampüs filtresi) `ozet.oran` NULL dönüyordu, dokümante
-- edilen `1` değil. Kök neden: `s` alt sorgusu 0 satır ürettiğinde GROUP BY'sız
-- dış agregat yine TAM 1 satır üretir (`count(*)=0`, `sum(...)=NULL`).
-- `case when sum(...) = 0 then 1 …` ifadesinde `NULL = 0` üç değerli mantıkta
-- NULL'dır (true DEĞİL) → ELSE dalına düşülür → `NULL/NULL = NULL`. Fonksiyon
-- sonundaki `coalesce(v_sonuc, …)` güvenlik ağı bunu YAKALAMAZ çünkü v_sonuc
-- NULL değildir — "geçerli ama oran:null" bir jsonb'dir. Düzeltme:
-- `coalesce(sum(...), 0) = 0` — NULL toplamı 0'a çevirip aynı dalı seçtirir.
--
-- Aynı incelemede fonksiyon sonundaki `coalesce(v_sonuc, jsonb_build_object(...))`
-- güvenlik ağının ULAŞILAMAZ (dead code) olduğu teyit edildi: dış SELECT
-- GROUP BY'sız bir agregat olduğu için `s` sıfır satır dönse BİLE tam 1 satır
-- üretir ve `select … into v_sonuc` her zaman non-null bir jsonb atar — v_sonuc
-- hiçbir girdi kombinasyonunda NULL olamaz. Savunma amaçlı tutmanın YAGNI
-- ihlali + "aslında oran:null'ı yakalıyor" yanılsaması yaratma riski olduğu
-- için KALDIRILDI; fonksiyon artık doğrudan `return v_sonuc;` yapar.
--
-- ── IMPORTANT: pasif tür dışlaması (`hucre` CTE'sindeki `dc.aktif` filtresi,
-- spec §5.1 + §6.1) hiçbir assert tarafından sınanmıyordu — filtre tamamen
-- kaldırılsa bile mevcut 8 assert'in tamamı yeşil kalıyordu (istege_bagli
-- satırlar zaten zorunlu/kosullu şartını sağlamadığından `gerekli_sayisi`
-- değişmiyordu). Bu migration'da SQL değişikliği YOK — kilit
-- 101_g45_uyum.sql'e eklenen yeni assert'lerle sağlanıyor (belgeler dizisi
-- uzunluğu = 6, anne-foto belgeler içinde hiç yok). Mutasyon kanıtı: Görev 4
-- fix raporunda (.superpowers/sdd/2026-09-03-g45-faz1-veri-modeli/gorev-4-report.md).

create or replace function public.get_document_compliance(p jsonb)
returns jsonb
language plpgsql
security definer
stable
set search_path = public
as $$
declare
  v_org      uuid;
  v_location uuid;
  v_role     text;
  v_bugun    date := (now() at time zone 'Europe/Istanbul')::date;
  v_yil      text := public.aktif_egitim_yili();
  v_sonuc    jsonb;
begin
  begin
    v_org      := nullif(p->>'organization_id','')::uuid;
    v_location := nullif(p->>'location_id','')::uuid;
  exception when invalid_text_representation then
    raise exception 'gecersiz_girdi';
  end;
  if v_org is null then
    raise exception 'gecersiz_girdi';
  end if;

  v_role := coalesce(public.current_role(v_org), '');
  if not public.role_can(v_role, 'documents.manage') then
    raise exception 'yetkisiz';
  end if;
  if not exists (
    select 1 from subscriptions s
    where s.organization_id = v_org and s.status in ('active','trialing')
  ) then
    raise exception 'abonelik_yok';
  end if;

  with roster as (
    select c.id, c.first_name, c.last_name, c.class_id, c.enrollment_date,
           c.special_education, k.name as sinif, k.color as sinif_renk
    from children c
    left join classes k on k.id = c.class_id and k.deleted_at is null
    where c.organization_id = v_org
      and c.deleted_at is null
      and c.status in ('active', 'on_leave')
      and c.location_id in (select public.current_location_ids(v_org))
      and (v_location is null or c.location_id = v_location)
      and (v_role <> 'teacher' or c.id in (select public.current_teacher_child_ids()))
  ),
  -- ══ UYUM CTE'si (KK6 — get_pending_counts bunu BİREBİR kopyalar) ══
  hucre as (
    select
      r.id as child_id,
      dc.doc_type, dc.etiket, dc.kisa_etiket, dc.aciklama, dc.zorunluluk,
      dc.yenileme, dc.dosya_izinli, dc.sira,
      -- gerekli(çocuk, katalog) — spec §5.1
      (dc.zorunluluk = 'zorunlu'
       or (dc.zorunluluk = 'kosullu' and dc.kosul = 'ozel_egitim' and r.special_education)
      ) as gerekli,
      coalesce(cd.durum, 'bekleniyor') as durum,
      cd.teslim_tarihi, cd.not_metni, cd.file_path is not null as dosya_var,
      -- yenilenmeli: yıllık belge önceki eğitim yılından kalmış
      (dc.yenileme = 'yillik' and cd.donem is not null and cd.donem < v_yil) as yenilenmeli,
      coalesce(cd.son_tarih, r.enrollment_date + dc.son_tarih_gun) as son_tarih
    from roster r
    -- dc.aktif: yalnız okulun AÇIK bıraktığı katalog türleri hesaba girer.
    -- İstege_bağlı+pasif üç varsayılan tür (anne-foto/baba-foto/ucuncu-kisi-
    -- teslim) buradan hiç geçmez — kilit: 101_g45_uyum.sql assert 4/5.
    join document_catalog dc
      on dc.organization_id = v_org and dc.aktif
    left join child_documents cd
      on cd.organization_id = v_org and cd.child_id = r.id and cd.doc_type = dc.doc_type
  ),
  hesap as (
    select h.*,
      -- eksik(çocuk, belge) — spec §5.2
      (h.gerekli and (h.durum not in ('teslim_edildi','onaylandi') or h.yenilenmeli)) as eksik
    from hucre h
  ),
  hesap2 as (
    select h.*, (h.eksik and h.son_tarih < v_bugun) as geciken from hesap h
  )
  select jsonb_build_object(
    'satirlar', coalesce(jsonb_agg(satir order by satir->>'soyad', satir->>'ad'), '[]'::jsonb),
    'ozet', jsonb_build_object(
      'toplam',   count(*),
      'eksiksiz', count(*) filter (where (satir->>'eksik_sayisi')::int = 0),
      'eksik',    count(*) filter (where (satir->>'eksik_sayisi')::int > 0),
      'geciken',  count(*) filter (where (satir->>'geciken_sayisi')::int > 0),
      -- CRITICAL düzeltme: sum(...) boş kümede NULL döner; `NULL = 0` üç
      -- değerli mantıkta NULL'dır (true DEĞİL) ve ELSE dalına düşülürdü.
      -- coalesce(sum(...), 0) NULL'ı 0'a çevirip "gerekli belge yok ⇒ oran 1"
      -- dalını doğru seçtirir. Kilit: 101_g45_uyum.sql assert 11 (boş roster).
      'oran',     case when coalesce(sum((satir->>'gerekli_sayisi')::int), 0) = 0 then 1
                       else round(sum((satir->>'tamam_sayisi')::numeric)
                                  / sum((satir->>'gerekli_sayisi')::numeric), 4) end
    )
  )
  into v_sonuc
  from (
    select jsonb_build_object(
      'child_id', r.id, 'ad', r.first_name, 'soyad', r.last_name,
      'class_id', r.class_id, 'sinif', r.sinif, 'sinif_renk', r.sinif_renk,
      'special_education', r.special_education,
      'gerekli_sayisi', count(*) filter (where h.gerekli),
      'tamam_sayisi',   count(*) filter (where h.gerekli and not h.eksik),
      'eksik_sayisi',   count(*) filter (where h.eksik),
      'geciken_sayisi', count(*) filter (where h.geciken),
      'belgeler', jsonb_agg(jsonb_build_object(
        'doc_type', h.doc_type, 'etiket', h.etiket, 'kisa_etiket', h.kisa_etiket,
        'aciklama', h.aciklama, 'zorunluluk', h.zorunluluk, 'yenileme', h.yenileme,
        'dosya_izinli', h.dosya_izinli, 'sira', h.sira,
        'gerekli', h.gerekli, 'durum', h.durum, 'eksik', h.eksik, 'geciken', h.geciken,
        'yenilenmeli', h.yenilenmeli, 'son_tarih', h.son_tarih,
        'teslim_tarihi', h.teslim_tarihi, 'not_metni', h.not_metni,
        'dosya_var', h.dosya_var
      ) order by h.sira)
    ) as satir
    from roster r
    join hesap2 h on h.child_id = r.id
    group by r.id, r.first_name, r.last_name, r.class_id, r.sinif, r.sinif_renk,
             r.special_education
  ) s;

  -- Dead-code temizliği: dış SELECT GROUP BY'sız bir agregat olduğundan `s`
  -- sıfır satır dönse BİLE tam 1 satır üretir; `select … into v_sonuc` bu
  -- yüzden HİÇBİR girdi kombinasyonunda NULL atamaz. `coalesce(v_sonuc, …)`
  -- güvenlik ağı ulaşılamazdı (ve ulaşılabilse dahi Critical'ı YAKALAMIYORDU
  -- — v_sonuc zaten non-null'dı). Kaldırıldı.
  return v_sonuc;
end;
$$;

revoke all on function public.get_document_compliance(jsonb) from public, anon, authenticated;
grant execute on function public.get_document_compliance(jsonb) to authenticated;
