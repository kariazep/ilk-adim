-- G65 Görev T4 — get_document_compliance: `roster` CTE'si tek referansa indirildi.
-- Spec: docs/superpowers/specs/2026-09-17-g65-teknik-devir-paketi-design.md §0 (T4 satırı) + §1 T4.
-- Plan: docs/superpowers/plans/2026-09-17-g65-teknik-devir-paketi.md "Dalga A" A1.
--
-- GEREKÇE (rapor 59 §3): önceki gövde (20260903140000_g45_uyum_duzeltme.sql:82-167) `roster`
-- CTE'sini İKİ kez referanslıyordu — bir kez `hucre` içinde (join document_catalog), bir kez
-- dış SELECT'te (`from roster r join hesap2 h on h.child_id = r.id`). Bayat istatistik altında
-- (`ANALYZE` koşulmamış — yeni org, yeni toplu içe aktarım) planlayıcı bu ikinci referansı
-- materyalize edip `roster × hesap2` üzerinde uygun olmayan bir plana düşebiliyordu; 2000
-- çocukta ölçülen ÖNCE süresi ~1.3-1.5 sn'ye çıkıyordu (bkz. supabase/perf/g65_roster_olcum.sql
-- ÖNCE ölçümü). Düzeltme: `roster`'ın çocuk kolonları `hucre` CTE'sine taşınır, dış SELECT
-- artık yalnız `hesap2`'den grupluyor — `roster` TEK referansla planlayıcı onu doğrudan inline
-- edebiliyor (self-join yok).
--
-- GERİ ALMA (rollback): bu migration'ı geri almak için 20260903140000_g45_uyum_duzeltme.sql
-- dosyasının 46-179. satırlarındaki gövde `create or replace function` ile AYNEN yeniden
-- koşulur (üçlü revoke/grant dahil — o dosyanın sonundaki iki satır).
--
-- DEĞİŞEN TEK ŞEY (iki nokta — başka HİÇBİR ifade/sıralama/agregat/kapı değişmedi):
--   1) `hucre` CTE'sinin select listesine çocuk kolonları eklendi: `r.first_name, r.last_name,
--      r.class_id, r.sinif, r.sinif_renk, r.special_education` (r.id zaten `child_id` olarak
--      vardı). `r.enrollment_date` EKLENMEDİ — `hucre` içindeki `son_tarih` hesabında zaten
--      TÜKETİLİYOR, çıktıya hiç gitmiyor; kullanılmayan kolon eklenmedi.
--   2) Dış alt sorgu `from roster r join hesap2 h on h.child_id = r.id … group by r.id, r.first_name, …`
--      yerine yalnız `from hesap2 h … group by h.child_id, h.first_name, h.last_name, h.class_id,
--      h.sinif, h.sinif_renk, h.special_education`; `jsonb_build_object` içindeki `r.*` referansları
--      `h.*`'ye çevrildi (`child_id`, `ad`, `soyad`, `class_id`, `sinif`, `sinif_renk`,
--      `special_education`). `hesap`/`hesap2` zaten `h.*` ile tüm kolonları taşıdığı için o iki
--      CTE'de değişiklik YOK.
--
-- JSON şekli, anahtar adları, `satirlar` sıralaması (soyad, ad), `belgeler` sıralaması (sira) ve
-- `ozet` formülleri (toplam/eksiksiz/eksik/geciken/oran, coalesce(sum(...),0)=0 düzeltmesi dahil)
-- BİREBİR AYNI — supabase/tests/database/101_g45_uyum.sql değişmeden yeşil kalır. Boş roster
-- davranışı da korunur: `from hesap2 h` sıfır satır üretse bile GROUP BY'sız dış agregat yine
-- TAM 1 satır döner (`count(*)=0`, `sum(...)=NULL` → `coalesce(sum(...),0)=0` dalı → oran=1;
-- kilit: 101_g45_uyum.sql assert 11). Kapılar (biçim/rol/abonelik) AYNEN.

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
  -- G65 T4: çocuk kolonları (first_name/last_name/class_id/sinif/sinif_renk/
  -- special_education) burada taşınır ki dış SELECT `roster`'a ikinci kez
  -- gitmesin — `roster` artık yalnız BU CTE'de referanslanır (tek referans).
  hucre as (
    select
      r.id as child_id, r.first_name, r.last_name, r.class_id, r.sinif, r.sinif_renk,
      r.special_education,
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
      -- CRITICAL düzeltme (20260903140000'den AYNEN): sum(...) boş kümede NULL
      -- döner; `NULL = 0` üç değerli mantıkta NULL'dır (true DEĞİL) ve ELSE
      -- dalına düşülürdü. coalesce(sum(...), 0) NULL'ı 0'a çevirip "gerekli
      -- belge yok ⇒ oran 1" dalını doğru seçtirir. Kilit: 101_g45_uyum.sql
      -- assert 11 (boş roster).
      'oran',     case when coalesce(sum((satir->>'gerekli_sayisi')::int), 0) = 0 then 1
                       else round(sum((satir->>'tamam_sayisi')::numeric)
                                  / sum((satir->>'gerekli_sayisi')::numeric), 4) end
    )
  )
  into v_sonuc
  from (
    select jsonb_build_object(
      'child_id', h.child_id, 'ad', h.first_name, 'soyad', h.last_name,
      'class_id', h.class_id, 'sinif', h.sinif, 'sinif_renk', h.sinif_renk,
      'special_education', h.special_education,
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
    -- G65 T4: `roster r join hesap2 h on h.child_id = r.id` YERİNE yalnız `hesap2` —
    -- çocuk kolonları artık `hucre`'den (dolayısıyla `hesap2`'den) taşınıyor,
    -- `roster` ikinci kez referanslanmıyor (self-join kalktı — rapor 59 §3).
    from hesap2 h
    group by h.child_id, h.first_name, h.last_name, h.class_id, h.sinif, h.sinif_renk,
             h.special_education
  ) s;

  -- Dead-code temizliği: dış SELECT GROUP BY'sız bir agregat olduğundan `s`
  -- sıfır satır dönse BİLE tam 1 satır üretir; `select … into v_sonuc` bu
  -- yüzden HİÇBİR girdi kombinasyonunda NULL atamaz. `coalesce(v_sonuc, …)`
  -- güvenlik ağı ulaşılamazdı (ve ulaşılabilse dahi Critical'ı YAKALAMIYORDU
  -- — v_sonuc zaten non-null'dı). Kaldırıldı (20260903140000'den AYNEN).
  return v_sonuc;
end;
$$;

-- DİKKAT (G65-A görev kartı notu): HEAD'deki grant (20260903140000:179) YALNIZ
-- `authenticated`'dır. `create or replace function` ACL'i KORUR; CLAUDE.md'nin
-- "dar duruş" kuralı (G40 grant paritesi) gereği burada `service_role` EKLENMEZ —
-- HEAD ACL birebir korunur; service_role EXECUTE yoktu, eklenmedi.
revoke all on function public.get_document_compliance(jsonb) from public, anon, authenticated;
grant execute on function public.get_document_compliance(jsonb) to authenticated;
