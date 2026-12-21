-- G45 Faz 3 Görev 2 — veli "düzeltme istendi" notunu görüyor (K-G45-12).
--
-- GERİ ALMA (rollback): get_guardian_documents'ı ÖNCEKİ tanımına döndür —
--   20260903200000_g45_faz1_final_duzeltmeler.sql:533-638 gövdesini AYNEN
--   yeniden çalıştır (not_metni HİÇ dönmez, C1 UYARISI önceki davranışa döner:
--   veli "düzeltme istendi" rozetini görür ama neyin düzeltileceğini öğrenemez).
--
-- Bayat-kaynak doğrulaması (kontrolör talimatı — brief'in gösterdiği dosya
-- güvenilmez kuralı): `grep -ln "function public.get_guardian_documents"
-- supabase/migrations/*.sql` İKİ dosya buldu — 20260903150000 (özgün tanım)
-- ve 20260903200000 (I1 düzeltmesi: children SELECT'ine `c.status in
-- ('active','on_leave')` ekledi). Damgası BÜYÜK olan 20260903200000 taban
-- alındı (Ruling R14'ün final-inceleme düzeltmesi, dizindeki EN GÜNCEL
-- tanım). Gövde ORADAN birebir kopyalandı; `diff` doğrulaması gorev-2-
-- report.md'de — TEK fark iki ADDİTİF satır: CTE'ye `cd.not_metni,` ve
-- çıktı jsonb'sine `'not_metni', not_metni,` (mevcut hiçbir satır
-- DEĞİŞTİRİLMEDİ).
--
-- K-G45-12: velinin "düzeltme istendi" rozeti gördüğü ama NEYİN
-- düzeltileceğini (personelin child_documents.not_metni'ye yazdığı gerekçeyi)
-- öğrenemediği açık kapatıldı. file_path bu sözleşmede HÂLÂ YOK ve
-- EKLENMEYECEK (E3 — 103_g45_faz3.sql assert 3 regresyon kilidi).
--
-- G40 grant modeli: üçlü revoke + MEVCUT grant (yalnız `authenticated`)
-- taban dosyadan AYNEN yeniden basıldı — GENİŞLETİLMEDİ.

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

  -- I1 DÜZELTMESİ (final bütün-dal incelemesi, Ruling R14) — TEK EKLENEN
  -- SATIR: `c.status in ('active','on_leave')`. get_document_compliance'ın
  -- roster CTE'siyle (20260903140000_g45_uyum_duzeltme.sql:89) BİREBİR AYNI
  -- filtre — mezun/ayrılmış bir çocuk artık ne personel roster'ında ne de
  -- veli yüzeyinde görünür (tutarlılık).
  select c.first_name, c.last_name, c.enrollment_date, c.special_education
  into v_cocuk
  from children c
  where c.id = v_child and c.organization_id = v_org and c.deleted_at is null
    and c.status in ('active','on_leave');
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
      cd.not_metni,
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
      'not_metni', not_metni,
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
