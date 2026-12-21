-- G30 Faz 5/A — `expenses`e belge kolonları (K-A2: nullable, geriye dönük
-- doldurma YOK) + `save_expense`in belge kapısı + `get_finance_summary`in
-- gelir kırılımı (aidat `payments`tan türetilir, `incomes` ile birleşir).
-- Kaynak: docs/plans/30-tema-v2.md §5/A. Kaynak gövdeler: save_expense
-- 20260812120000_g20_lokasyon_rpc_damga.sql:67-186 (SATIR SATIR korunur, tek
-- fark iki belge kapısı + iki kolon), get_finance_summary 20260812170000_
-- g20_kampus_kirilim.sql:112+ (SATIR SATIR korunur, 3 değişiklik: toplam_
-- gelir=payments+incomes, aylik[].gelir iki kaynak toplamı, YENİ dönüş
-- anahtarı gelir_kategori_dagilimi).
--
-- TASARIM KARARI (K-A2 — belge alanları GERİYE DÖNÜK NULLABLE): expenses'ta
-- geçmiş satır var (incomes'tan FARKLI duruş — bkz. 20260825110000 TASARIM
-- KARARI 2). Kolonlar `alter table ... add column` ile NULL varsayılanla
-- açılır, CHECK'ler `X is null or …` biçiminde (mevcut satırlar ihlal
-- ETMEZ). Zorunluluk YALNIZ RPC kapısında: save_expense'ten geçen HER
-- yeni/düzenlenen satır belge taşımak ZORUNDA — NULL bırakılmış eski satır
-- OKUNABİLİR ve get_finance_summary toplamına GİRMEYE devam eder, yalnız
-- BİR DAHA düzenlenirse belge istenir.
--
-- ⚠ ACL — atlanması KRİTİK güvenlik hatası (G27 KRİTİK'in kök nedeni,
-- 20260823100000_g27_medya_anon_revoke.sql:12-19): hosted Supabase'de
-- `create or replace function` yeniden tanımlanan fonksiyona `anon`
-- doğrudan grant'ı basar. Bu yüzden aşağıdaki İKİ yeniden tanımın (save_
-- expense, get_finance_summary) HER BİRİNİN hemen ardından üçlü revoke +
-- dar grant bloğu TEKRAR yazılır — kısaltılamaz, atlanamaz.
--
-- GERİ ALMA:
--   alter table expenses drop constraint if exists expenses_document_type_check;
--   alter table expenses drop constraint if exists expenses_document_no_check;
--   alter table expenses drop column if exists document_type;
--   alter table expenses drop column if exists document_no;
--   -- save_expense'i 20260812120000_g20_lokasyon_rpc_damga.sql:67-186
--   --   sürümüne (belge kapısı/kolonları OLMADAN) `create or replace
--   --   function` ile geri yükle, ardından ACL bloğunu (üçlü revoke +
--   --   grant) TEKRAR bas.
--   -- get_finance_summary'i 20260812170000_g20_kampus_kirilim.sql:112+
--   --   sürümüne (gelir_kategori_dagilimi OLMADAN) `create or replace
--   --   function` ile geri yükle, ardından ACL bloğunu TEKRAR bas.

-- ════════════════════════════════════════════════════════════════════
-- 1. expenses — belge kolonları (K-A2: nullable, backfill YOK).
-- ════════════════════════════════════════════════════════════════════

alter table expenses add column document_type text;
alter table expenses add column document_no  text;

alter table expenses add constraint expenses_document_type_check
  check (document_type is null or document_type in ('fatura', 'makbuz', 'dekont'));
alter table expenses add constraint expenses_document_no_check
  check (document_no is null or char_length(btrim(document_no)) between 1 and 50);

-- ════════════════════════════════════════════════════════════════════
-- 2. save_expense — TABAN gövde 20260812120000:67-186 SATIR SATIR korunur.
--    Tek fark: KAPI 3'e iki belge kapısı (save_income'daki iki blokla
--    AYNI) + insert/update listelerine document_type/document_no.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.save_expense(
  p_org uuid,
  p_expense uuid,
  p_data jsonb
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text := coalesce(public.current_role(p_org), '');
  v_description text := trim(coalesce(p_data->>'description', ''));
  v_category text := p_data->>'category';
  v_document_type text := p_data->>'documentType';
  v_document_no text := trim(coalesce(p_data->>'documentNo', ''));
  v_amount_raw jsonb := p_data->'amount';
  v_amount numeric(12,2);
  v_expense_date_text text := p_data->>'expenseDate';
  v_expense_date date;
  v_location_id_text text := nullif(trim(coalesce(p_data->>'locationId', '')), '');
  v_location_id uuid;
  v_existing expenses%rowtype;
  v_expense_id uuid;
begin
  -- ÜÇ KAPI 1: Rol — yalnız owner/admin/accounting gider kaydedebilir
  -- (expense.manage, K-A6).
  if not public.role_can(v_role, 'expense.manage') then
    raise exception 'yetkisiz';
  end if;

  -- ÜÇ KAPI 2: Abonelik — send_message/save_service_route'daki abonelik_yok
  -- bloğunun BİREBİR aynısı.
  if not exists (
    select 1 from subscriptions s
    where s.organization_id = p_org and s.status in ('active', 'trialing')
  ) then
    raise exception 'abonelik_yok';
  end if;

  -- ÜÇ KAPI 3: Girdi.
  if v_description = '' or length(v_description) > 200 then
    raise exception 'gecersiz_girdi';
  end if;

  -- Kategori (TASARIM KARARI 5): sabit liste, @shared/finance
  -- EXPENSE_CATEGORY_SLUGS İLE BİREBİR.
  if v_category is null or v_category not in (
    'mutfak-gida', 'kirtasiye-egitim', 'fatura-kira', 'personel-maas',
    'temizlik-hijyen', 'bakim-onarim', 'diger'
  ) then
    raise exception 'gecersiz_girdi';
  end if;

  -- amount: ZORUNLU alan — fail-closed simetrik kalıp (TASARIM KARARI 6).
  if v_amount_raw is null or jsonb_typeof(v_amount_raw) <> 'number' then
    raise exception 'gecersiz_girdi';
  end if;
  v_amount := (p_data->>'amount')::numeric(12,2);
  if v_amount <= 0 or v_amount > 999999.99 then
    raise exception 'gecersiz_girdi';
  end if;

  -- expenseDate: ham 22007/22008 hatası sızdırmadan ÖNCE exception bloğu
  -- (record_payment'ın paid_at ayrıştırma kalıbı AYNEN).
  if v_expense_date_text is null then
    raise exception 'gecersiz_girdi';
  end if;
  begin
    v_expense_date := v_expense_date_text::date;
  exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;

  -- G30 Faz 5/A — belge kapısı (K-A2): kolonlar tabloda NULLABLE ama RPC
  -- kapısında ZORUNLU — YENİ kayıt VE düzenlenen ESKİ kayıt belge taşımak
  -- zorunda (save_income'daki iki blokla AYNI). Belge kapısı KAPI 3'ün
  -- SONUNDA — G30 öncesi yazılmış negatif testler (40_expenses #27-#33)
  -- hedefledikleri amount/tarih kapısına ULAŞABİLSİN diye. Erken konumda
  -- hepsi belge kapısında AYNI hata koduyla ölür ve sessizce yanlış
  -- sebeple yeşil kalırdı.
  if v_document_type is null or v_document_type not in ('fatura', 'makbuz', 'dekont') then
    raise exception 'gecersiz_girdi';
  end if;
  if v_document_no = '' or length(v_document_no) > 50 then
    raise exception 'gecersiz_girdi';
  end if;

  -- G20 Faz 3a — lokasyon damgası. `locationId` OPSİYONEL: verilmezse null
  -- bırakılır ve `set_location_id_default()` trigger'ı türetir; verilirse
  -- çağıranın erişim kümesinde olmak ZORUNDA.
  if v_location_id_text is not null then
    begin
      v_location_id := v_location_id_text::uuid;
    exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
      raise exception 'gecersiz_girdi';
    end;
  else
    v_location_id := null;
  end if;

  if v_location_id is not null
     and v_location_id not in (select public.current_location_ids(p_org)) then
    raise exception 'yetkisiz';
  end if;

  if p_expense is null then
    insert into expenses (
      organization_id, description, amount, category, expense_date, location_id,
      document_type, document_no
    )
    values (
      p_org, v_description, v_amount, v_category, v_expense_date, v_location_id,
      v_document_type, v_document_no
    )
    returning id into v_expense_id;
  else
    -- Update modunda satır org'a ait değilse/silikse gecersiz_girdi — FOR
    -- UPDATE ile satır kilidi (save_service_route emsali AYNEN).
    select * into v_existing from expenses
     where id = p_expense and organization_id = p_org and deleted_at is null
     for update;
    if not found then
      raise exception 'gecersiz_girdi';
    end if;

    update expenses
       set description = v_description,
           amount = v_amount,
           category = v_category,
           expense_date = v_expense_date,
           location_id = coalesce(v_location_id, location_id),
           document_type = v_document_type,
           document_no = v_document_no
     where id = p_expense and organization_id = p_org;

    v_expense_id := p_expense;
  end if;

  -- Audit (TASARIM KARARI 4 — İSTİSNA): diff amount+category TAŞIR
  -- (description YİNE YAZILMAZ).
  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (p_org, auth.uid(), 'expense.saved', 'expense', v_expense_id,
          jsonb_build_object('expense_id', v_expense_id, 'amount', v_amount, 'category', v_category));

  return v_expense_id;
end;
$$;

-- ⚠ ACL — save_expense'in yeniden tanımından HEMEN SONRA üçlü revoke + dar
-- grant TEKRAR basılır (yukarıdaki başlık yorumu, atlanamaz).
revoke execute on function public.save_expense(uuid, uuid, jsonb) from public;
revoke execute on function public.save_expense(uuid, uuid, jsonb) from anon;
revoke execute on function public.save_expense(uuid, uuid, jsonb) from authenticated;
grant  execute on function public.save_expense(uuid, uuid, jsonb) to authenticated, service_role;

-- ════════════════════════════════════════════════════════════════════
-- 3. get_finance_summary — TABAN gövde 20260812170000:112+ SATIR SATIR
--    korunur (6 sorgu noktasının current_location_ids + p_location
--    süzgeçleri BİREBİR). İmza DEĞİŞMEZ (uuid,date,date,uuid) — drop
--    gerekmez. Üç değişiklik: (a) toplam_gelir = payments (aidat) +
--    incomes (aidat dışı); (b) aylik[].gelir iki kaynağın ay bazlı
--    toplamı (üçüncü left join eklendi); (c) YENİ dönüş anahtarı
--    gelir_kategori_dagilimi — aidat satırı payments'tan TÜRETİLİR
--    (tabloya yazılmaz), diğerleri incomes'tan gruplanır, yalnız tutarı
--    olan satırlar, `order by toplam desc, category` (ikinci anahtar KART
--    KARARIDIR — gider ikizinde yok, eşit tutarlarda dizi sırasının
--    pgTAP jsonb eşitliğini kırılgan bırakmaması için eklendi).
--    DEĞİŞMEYENLER (pgTAP'te assert'lenir): tahsilat_orani formülü/değeri,
--    kategori_dagilimi (gider) anahtar adı/şekli, ORAN KURALI 0-100, net =
--    toplam_gelir - toplam_gider.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.get_finance_summary(
  p_org uuid,
  p_start date,
  p_end date,
  p_location uuid default null
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_role text := coalesce(public.current_role(p_org), '');
  v_gelir_aidat numeric(12,2);
  v_gelir_diger numeric(12,2);
  v_toplam_gelir numeric(12,2);
  v_toplam_gider numeric(12,2);
  v_due_toplam numeric(12,2);
  v_collected_toplam numeric(12,2);
  v_tahsilat_orani numeric(5,2);
  v_aylik jsonb;
  v_kategori jsonb;
  v_gelir_kategori jsonb;
begin
  if not public.role_can(v_role, 'expense.manage') then
    raise exception 'yetkisiz';
  end if;

  if p_start is null or p_end is null or p_start > p_end then
    raise exception 'gecersiz_girdi';
  end if;

  -- G20 Faz 5 (Blok B) — p_location kapısı: çağıranın ZATEN erişemediği bir
  -- kampüs istenirse erken 'yetkisiz' (current_location_ids üyeliği).
  if p_location is not null and p_location not in (select public.current_location_ids(p_org)) then
    raise exception 'yetkisiz';
  end if;

  -- Gelir — aidat (TASARIM KARARI 8, DEĞİŞMEDİ): payments.paid_at aralıkta;
  -- invoices JOIN'i org-guard + deleted_at filtresi için.
  select coalesce(sum(p.amount), 0)::numeric(12,2) into v_gelir_aidat
  from payments p
  join invoices i on i.id = p.invoice_id and i.organization_id = p_org and i.deleted_at is null
  where p.organization_id = p_org
    and p.paid_at between p_start and p_end
    and p.location_id in (select public.current_location_ids(p_org))
    and (p_location is null or p.location_id = p_location);

  -- Gelir — aidat DIŞI (G30 Faz 5/A, YENİ): incomes.income_date aralıkta,
  -- silik hariç. AYNI iki süzgeç (current_location_ids + p_location).
  select coalesce(sum(i2.amount), 0)::numeric(12,2) into v_gelir_diger
  from incomes i2
  where i2.organization_id = p_org
    and i2.deleted_at is null
    and i2.income_date between p_start and p_end
    and i2.location_id in (select public.current_location_ids(p_org))
    and (p_location is null or i2.location_id = p_location);

  v_toplam_gelir := v_gelir_aidat + v_gelir_diger;

  -- Gider: expenses.expense_date aralıkta, silik hariç. DEĞİŞMEDİ.
  select coalesce(sum(e.amount), 0)::numeric(12,2) into v_toplam_gider
  from expenses e
  where e.organization_id = p_org
    and e.deleted_at is null
    and e.expense_date between p_start and p_end
    and e.location_id in (select public.current_location_ids(p_org))
    and (p_location is null or e.location_id = p_location);

  -- Aylık seri: p_start-p_end arasındaki HER ay (veri yoksa 0/0) —
  -- generate_series iskeleti DEĞİŞMEDİ, ÜÇÜNCÜ bir left join (incomes)
  -- eklendi; 'gelir' artık payments+incomes toplamı.
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'ay', to_char(mo.ay, 'YYYY-MM'),
        'gelir', (coalesce(g.gelir, 0) + coalesce(gi.gelir, 0))::numeric(12,2),
        'gider', coalesce(gd.gider, 0)::numeric(12,2)
      )
      order by mo.ay
    ),
    '[]'::jsonb
  ) into v_aylik
  from generate_series(date_trunc('month', p_start::timestamp), date_trunc('month', p_end::timestamp), interval '1 month') as mo(ay)
  left join (
    select date_trunc('month', p.paid_at::timestamp) as ay, sum(p.amount)::numeric(12,2) as gelir
    from payments p
    join invoices i on i.id = p.invoice_id and i.organization_id = p_org and i.deleted_at is null
    where p.organization_id = p_org and p.paid_at between p_start and p_end
      and p.location_id in (select public.current_location_ids(p_org))
      and (p_location is null or p.location_id = p_location)
    group by date_trunc('month', p.paid_at::timestamp)
  ) g on g.ay = mo.ay
  left join (
    select date_trunc('month', i2.income_date::timestamp) as ay, sum(i2.amount)::numeric(12,2) as gelir
    from incomes i2
    where i2.organization_id = p_org and i2.deleted_at is null and i2.income_date between p_start and p_end
      and i2.location_id in (select public.current_location_ids(p_org))
      and (p_location is null or i2.location_id = p_location)
    group by date_trunc('month', i2.income_date::timestamp)
  ) gi on gi.ay = mo.ay
  left join (
    select date_trunc('month', e.expense_date::timestamp) as ay, sum(e.amount)::numeric(12,2) as gider
    from expenses e
    where e.organization_id = p_org and e.deleted_at is null and e.expense_date between p_start and p_end
      and e.location_id in (select public.current_location_ids(p_org))
      and (p_location is null or e.location_id = p_location)
    group by date_trunc('month', e.expense_date::timestamp)
  ) gd on gd.ay = mo.ay;

  -- Kategori dağılımı (GİDER — DEĞİŞMEDİ): yalnız o aralıkta gideri OLAN
  -- kategoriler, tutara göre azalan sıra.
  select coalesce(
    jsonb_agg(jsonb_build_object('category', category, 'toplam', toplam) order by toplam desc),
    '[]'::jsonb
  ) into v_kategori
  from (
    select e.category as category, sum(e.amount)::numeric(12,2) as toplam
    from expenses e
    where e.organization_id = p_org and e.deleted_at is null and e.expense_date between p_start and p_end
      and e.location_id in (select public.current_location_ids(p_org))
      and (p_location is null or e.location_id = p_location)
    group by e.category
  ) k;

  -- Kategori dağılımı (GELİR — G30 Faz 5/A, YENİ): 'aidat' satırı payments'
  -- tan TÜRETİLİR (tabloya yazılmaz), diğerleri incomes'tan gruplanır.
  -- Yalnız tutarı olan satırlar. Sıralama `order by toplam desc, category`
  -- — ikinci anahtar KART KARARIDIR (gider ikizinde yok): eşit tutarlarda
  -- dizi sırası aksi halde belirsiz kalır ve pgTAP jsonb eşitliği
  -- kırılganlaşırdı.
  select coalesce(
    jsonb_agg(jsonb_build_object('category', category, 'toplam', toplam) order by toplam desc, category),
    '[]'::jsonb
  ) into v_gelir_kategori
  from (
    select 'aidat'::text as category, v_gelir_aidat as toplam
    where v_gelir_aidat > 0
    union all
    select i3.category as category, sum(i3.amount)::numeric(12,2) as toplam
    from incomes i3
    where i3.organization_id = p_org and i3.deleted_at is null and i3.income_date between p_start and p_end
      and i3.location_id in (select public.current_location_ids(p_org))
      and (p_location is null or i3.location_id = p_location)
    group by i3.category
  ) gk;

  -- Tahsilat oranı — DEĞİŞMEDİ: invoices'tan, incomes'un varlığı bu
  -- formülü ETKİLEMEZ (K-A3).
  select coalesce(sum(i.amount) filter (where i.status in ('paid', 'partial')), 0)::numeric(12,2),
         coalesce(sum(i.amount), 0)::numeric(12,2)
    into v_collected_toplam, v_due_toplam
  from invoices i
  where i.organization_id = p_org
    and i.deleted_at is null
    and i.status <> 'cancelled'
    and i.due_date between p_start and p_end
    and i.location_id in (select public.current_location_ids(p_org))
    and (p_location is null or i.location_id = p_location);

  if v_due_toplam > 0 then
    -- v1.1 G2 — ORAN KURALI (teknik-mimari §19): RPC oran alanları 0-100
    -- YÜZDE PUANIDIR. DEĞİŞMEDİ.
    v_tahsilat_orani := round(v_collected_toplam * 100.0 / v_due_toplam, 2);
  else
    v_tahsilat_orani := 0;
  end if;

  return jsonb_build_object(
    'aylik', v_aylik,
    'kategori_dagilimi', v_kategori,
    'gelir_kategori_dagilimi', v_gelir_kategori,
    'toplam_gelir', v_toplam_gelir,
    'toplam_gider', v_toplam_gider,
    'net', v_toplam_gelir - v_toplam_gider,
    'tahsilat_orani', v_tahsilat_orani
  );
end;
$$;

-- ⚠ ACL — get_finance_summary'in yeniden tanımından HEMEN SONRA üçlü
-- revoke + dar grant TEKRAR basılır (yukarıdaki başlık yorumu, atlanamaz).
revoke execute on function public.get_finance_summary(uuid, date, date, uuid) from public;
revoke execute on function public.get_finance_summary(uuid, date, date, uuid) from anon;
revoke execute on function public.get_finance_summary(uuid, date, date, uuid) from authenticated;
grant  execute on function public.get_finance_summary(uuid, date, date, uuid) to authenticated, service_role;
