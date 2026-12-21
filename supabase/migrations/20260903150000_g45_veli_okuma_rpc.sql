-- G45 Faz 1 Görev 5 — velinin salt-okunur evrak yüzeyi (spec K-G45-2, E3).
--
-- GERİ ALMA (rollback):
--   drop function if exists public.get_guardian_documents(jsonb);
--
-- Dosya damgası kontrolör kararıyla (Ruling R10) brief'in önerdiği
-- 20260903135000'den 20260903150000'e çıkarıldı: 135000 dizindeki en büyük
-- damgadan (20260903140000, Görev 4 düzeltmesi) KÜÇÜK kalıyordu ve
-- `supabase db push` sırasında sessizce ATLANIRDI.
--
-- E3: Veli görünürlüğü child_documents üzerinde bir RLS policy'siyle DEĞİL,
-- bu DEFINER RPC ile sağlanır. Üç gerekçe:
--   1. 34_child_documents.sql assert 13 ("veli evrak matrisini HİÇ GÖRMEZ")
--      dokunulmadan geçerli kalır — bilinçli bekçi değişimi gerekmez.
--   2. file_path veliye ASLA dönmez (RLS kolon bazlı daraltma yapamaz; kolon
--      grant'ını daraltmak personeli de etkilerdi).
--   3. Katalog + durum + gecikme birleşimi TEK sorguda gelir (veli portalı
--      sorgu bütçesi, G30 K-P1).
--
-- KK6 kopyası: aşağıdaki CTE, Görev 4'ün get_document_compliance'daki uyum
-- ifadesinin (20260903140000_g45_uyum_duzeltme.sql) tek çocuğa daraltılmış
-- BİREBİR kopyasıdır (DEFINER içinden DEFINER çağrılmaz — repo kalıbı).
-- Kopyaların aynılığı 101_g45_uyum.sql'in assert 13/14 çiftiyle kilitlenir.

create or replace function public.get_guardian_documents(p jsonb)
returns jsonb
language plpgsql
security definer
stable
set search_path = public
as $$
declare
  v_org   uuid;
  v_child uuid;
  v_bugun date := (now() at time zone 'Europe/Istanbul')::date;
  v_yil   text := public.aktif_egitim_yili();
  v_cocuk record;
  v_sonuc jsonb;
begin
  begin
    v_org   := nullif(p->>'organization_id','')::uuid;
    v_child := nullif(p->>'child_id','')::uuid;
  exception when invalid_text_representation then
    raise exception 'gecersiz_girdi';
  end;
  if v_org is null or v_child is null then
    raise exception 'gecersiz_girdi';
  end if;

  -- YALNIZ veli rolü: personelin kendi RPC'si var (get_document_compliance).
  if coalesce(public.current_role(v_org), '') <> 'parent' then
    raise exception 'yetkisiz';
  end if;

  -- Veli yalnız KENDİ çocuğunu görür (current_guardian_child_ids() org-
  -- agnostiktir — org eşleşmesi hemen aşağıdaki children SELECT'inde ayrıca
  -- doğrulanır, 20260805110000_veli_portali_rpc.sql kalıbı).
  if v_child not in (select public.current_guardian_child_ids()) then
    raise exception 'yetkisiz';
  end if;

  select c.first_name, c.last_name, c.enrollment_date, c.special_education
  into v_cocuk
  from children c
  where c.id = v_child and c.organization_id = v_org and c.deleted_at is null;
  if not found then
    raise exception 'yetkisiz';
  end if;

  -- Görev 4'ün uyum CTE'si, tek çocuğa daraltılmış hâli (KK6 kopyası).
  with hesap as (
    select
      dc.doc_type, dc.etiket, dc.kisa_etiket, dc.aciklama, dc.zorunluluk,
      dc.yenileme, dc.sira,
      (dc.zorunluluk = 'zorunlu'
       or (dc.zorunluluk = 'kosullu' and dc.kosul = 'ozel_egitim' and v_cocuk.special_education)
      ) as gerekli,
      coalesce(cd.durum, 'bekleniyor') as durum,
      cd.teslim_tarihi,
      cd.file_path is not null as dosya_var,
      (dc.yenileme = 'yillik' and cd.donem is not null and cd.donem < v_yil) as yenilenmeli,
      coalesce(cd.son_tarih, v_cocuk.enrollment_date + dc.son_tarih_gun) as son_tarih
    from document_catalog dc
    left join child_documents cd
      on cd.organization_id = v_org and cd.child_id = v_child and cd.doc_type = dc.doc_type
    where dc.organization_id = v_org and dc.aktif
  ),
  hesap2 as (
    select h.*,
      (h.gerekli and (h.durum not in ('teslim_edildi','onaylandi') or h.yenilenmeli)) as eksik
    from hesap h
  ),
  hesap3 as (
    select h.*, (h.eksik and h.son_tarih < v_bugun) as geciken from hesap2 h
  )
  select jsonb_build_object(
    'cocuk', jsonb_build_object('ad', v_cocuk.first_name, 'soyad', v_cocuk.last_name),
    'ozet', jsonb_build_object(
      'gerekli', count(*) filter (where gerekli),
      'tamam',   count(*) filter (where gerekli and not eksik),
      'eksik',   count(*) filter (where eksik),
      'geciken', count(*) filter (where geciken),
      'oran',    case when count(*) filter (where gerekli) = 0 then 1
                      else round(count(*) filter (where gerekli and not eksik)::numeric
                                 / count(*) filter (where gerekli)::numeric, 4) end
    ),
    -- Yalnız GEREKLİ belgeler veliye gösterilir: isteğe bağlı türler ve
    -- koşulu sağlanmayan RAM raporu listede HİÇ görünmez (spec §6.4).
    'belgeler', coalesce(jsonb_agg(jsonb_build_object(
      'doc_type', doc_type, 'etiket', etiket, 'kisa_etiket', kisa_etiket,
      'aciklama', aciklama, 'durum', durum, 'eksik', eksik, 'geciken', geciken,
      'yenilenmeli', yenilenmeli, 'son_tarih', son_tarih,
      'teslim_tarihi', teslim_tarihi, 'dosya_var', dosya_var
    ) order by sira) filter (where gerekli), '[]'::jsonb)
  )
  into v_sonuc
  from hesap3;

  return v_sonuc;
end;
$$;

revoke all on function public.get_guardian_documents(jsonb) from public, anon, authenticated;
grant execute on function public.get_guardian_documents(jsonb) to authenticated;
