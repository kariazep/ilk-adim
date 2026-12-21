-- Dalga 4 (operasyon) Görev 9 — expenses (gerçek gider) şeması + save_expense/
-- delete_expense (soft) + get_finance_summary agregası. Kaynak: .superpowers/
-- sdd/2026-08-06-dalga-4-operasyon/gorev-9-brief.md (Görev 9 Adım 1) + git show
-- 4ff0a4c:src/components/AidatPanel.tsx analytics sekmesi (:1061-1387, 4 stat
-- kartı :1064-1122, AreaChart :1140-1173, BarChart :1197-1217, gider formu+
-- listesi :1222-1386, 7 kategori :1275-1281, kategori renkleri :1342-1350) +
-- gelir tabloları `20260727224120_fees.sql` (invoices/payments) + tahsilat
-- yolu `20260801110000_payments_overdue.sql` (invoice_status_recompute'un
-- durum sırası — paid/overdue/partial/pending) + dashboard `month_collected`
-- kalıbı `20260801120000_dashboard_view_v2.sql` (coalesce(sum(...),0)::numeric
-- ölçek-sabitleme dersi) + emsaller: soft-delete `soft_delete_child`
-- (`20260730100000_children.sql`), ÜÇ KAPI + FOR UPDATE + gecersiz_durum
-- `resolve_absence_notice`/`delete_child_contact` (mazeret_sema.sql/
-- kisiler_sema.sql), jsonb fail-closed kalıbı `save_service_route`
-- (`20260806160000_servis_sema.sql`).
--
-- TASARIM KARARI 1 (gider verisi GERÇEK tablo — kaynağın localStorage'ından
-- FARKLI, spec kararı AYNEN): AidatPanel.tsx:118-141 gider listesini
-- `localStorage.getItem('anaokulu_school_expenses')`'ta tutuyordu (tarayıcı-
-- yerel, org-izolasyonsuz, denetlenemez). Burada organization_id'li, RLS'li,
-- audit'li gerçek bir tablo — çok-kiracılı SaaS'ın temel gereksinimi.
--
-- TASARIM KARARI 2 (RLS SELECT — yalnız owner/admin, fees.sql `invoices`/
-- `payments`/`fee_plans` policy'leri İLE AYNI kapsam, service_routes'un
-- teacher-org-geneli genişletmesinden FARKLI): gider verisi finansal bir
-- kayıt — okulun parasal durumu, invoices/payments'ın zaten kurduğu "aidat
-- yazıları yalnız owner/admin görür" sınırının AYNI çizgisinde kalır (personel/
-- servis gibi "öğretmenin bilmesi gereken operasyonel bilgi" DEĞİL). Veli
-- policy'si de YOK (gider velinin ilgi alanı değil, İlkadım kaynağında da
-- yalnız yönetici/muhasebe erişimliydi — `canManageFees` bayrağı).
--
-- TASARIM KARARI 3 (soft-delete `deleted_at` — invoices emsali AYNEN,
-- service_routes/staff_members'ın HARD-delete'inden FARKLI): finansal
-- kayıtların hard-delete'i muhasebe denetim izini KIRAR (bir gider "hiç
-- olmamış" gibi görünür). `deleted_at` RLS SELECT policy'sinin İÇİNDE
-- filtrelenir (invoices'taki `deleted_at is null` kalıbı AYNEN) — silinen
-- satır normal sorgularda GÖRÜNMEZ ama audit_log'daki iz + veritabanındaki
-- satırın kendisi kalıcı kalır (finansal kayıt asla yok edilmez).
--
-- TASARIM KARARI 4 (audit diff — İSTİSNA, Global Kısıtlar §7.2c AYNEN):
-- D4'ün TÜM diğer aksiyonları (staff.saved/service_route.saved/contact.
-- updated) kişi adı/telefon gibi tanımlayıcı alanları audit'e YAZMAZ
-- (veri-minimizasyonu). Gider için bu ilke KISMİ ters çevrilir: `amount` +
-- `category` diff'e GİRER (description YİNE GİRMEZ — serbest metin, KVKK
-- riski taşımasa da gereksiz). Gerekçe: bir okulun "ne zaman/ne kadar/hangi
-- kategoride" harcadığı finansal denetim izi olarak izlenebilir olmalı —
-- muhasebe hesap verebilirliği bir kişinin telefon numarasını gizlemekten
-- FARKLI bir önceliktir (spec kararı, brief AYNEN "istisna").
--
-- TASARIM KARARI 5 (kategori — SQL kapısı + tablo CHECK'i İKİ katmanlı,
-- save_staff_member'ın role validasyonu AYNEN): RPC önce `not in (...)`
-- listesiyle `gecersiz_girdi` fırlatır (temiz hata kodu) — tablo CHECK'i
-- yalnız YEDEK savunma hattı (RPC dışı bir yol asla olmadığından pratikte
-- tetiklenmez, ama "yazma yalnız RPC'den geçer" ilkesinin ikinci sigortası).
-- Liste @shared/finance EXPENSE_CATEGORY_SLUGS İLE BİREBİR (tek kaynak: bu
-- yorum + oradaki yorum birbirini işaret eder, sayı DOĞRULANDI — kaynak
-- AidatPanel.tsx:1275-1281 7 seçenek, brief'teki "7 kategori" sayısıyla
-- UYUMLU, fark YOK).
--
-- TASARIM KARARI 6 (amount jsonb fail-closed — G6/G7 dersi AYNEN, brief'in
-- AÇIKÇA istediği düzeltme): `amount` ZORUNLU bir alan — save_service_route'un
-- OPSİYONEL `capacity`'sindeki "`is not null AND jsonb_typeof<>...`" asimetrik
-- kalıbı (SQL NULL/eksik-anahtar durumunda sessizce atlanır, opsiyonel alan
-- için ZARARSIZ ama ZORUNLU alan için YANLIŞ olurdu) BURADA KULLANILMAZ.
-- Bunun yerine AYNI migration'daki ZORUNLU `active` alanının simetrik kalıbı
-- kullanılır: `is null OR jsonb_typeof<>'number'` — bu tek koşul HEM eksik-
-- anahtar (`p_data->'amount'` SQL NULL döner → ilk dal yakalar) HEM JSON
-- açık `null` (`->` operatörü bunun için SQL-NULL-OLMAYAN bir jsonb 'null'
-- değeri döner, `jsonb_typeof` 'null' verir → ikinci dal yakalar) durumunu
-- fail-closed reddeder. pgTAP'te HER İKİ dal da AYRI AYRI test edilir.
--
-- TASARIM KARARI 7 (get_finance_summary — abonelik kapısı YOK, get_child_
-- route_info/get_child_health_summary emsali AYNEN): bu bir OKUMA, kota
-- tüketen bir yazma değil — ÜÇ KAPI yalnız save_expense/delete_expense'in
-- MUTASYON yollarında bağlayıcı. Yalnız rol kapısı (owner/admin) + girdi
-- kapısı (p_start/p_end sıra kontrolü) uygulanır.
--
-- TASARIM KARARI 8 (get_finance_summary hesap kuralları — AidatPanel stats
-- mantığına EN YAKIN uyarlama, brief AYNEN "farkı kod yorumunda belgele"):
--   • Gelir: `payments.paid_at` aralıkta + `invoices` JOIN'i — org filtresi
--     `payments.organization_id` üzerinden zaten YETERLİ (denormalize kolon),
--     JOIN'in GERÇEK işlevi `invoices.deleted_at is null` filtresini
--     UYGULAYABİLMEK (payments tablosunda deleted_at YOK) — ileride bir
--     fatura-iptal/silme yolu eklenirse (bugün YOK, invoice_status_recompute
--     zaten cancelled faturaya ödeme YAZDIRMIYOR) bu JOIN o faturanın
--     ödemelerini gelir toplamından OTOMATİK düşürür.
--   • Gider: `expenses.expense_date` aralıkta, `deleted_at is null` (silik
--     hariç — TASARIM KARARI 3).
--   • Aylık seri: `generate_series` ile p_start-p_end arasındaki HER ay
--     üretilir (veri olmayan aylar da 0/0 ile listede YER ALIR) — kaynağın
--     `chartData`sı da 9 ayı (Eylül-Mayıs) hep TAM üretiyordu (veri yoksa
--     0), burada AYNI süreklilik ilkesi bir tarih ARALIĞI üzerinden korunur.
--   • Kategori dağılımı: yalnız o aralıkta GERÇEKTEN gideri olan kategoriler
--     (kaynağın `categoryExpenseData`sı da yalnız dolu kategorileri listeler,
--     BarChart boş kategori çubuğu ÇİZMEZ).
--   • tahsilat_orani — KAYNAKTAN SAPMA (brief AYNEN belirtiyor, burada
--     belgeleniyor): kaynak `collectionRate = totalCollected / expectedTotal`
--     idi; `totalCollected` yalnız TAM ödenmiş (öğrenci-ay bazında "Ödendi/
--     Dönemlik Ödendi/Yıllık Ödendi") durumları sayıyordu, kısmi ödeme
--     KAVRAMI YOKTU (AidatPanel'in eski aylık-durum modelinde "partial" diye
--     bir durum hiç üretilmiyordu). Bizim `invoices.status` modelimizde
--     `partial` GERÇEK bir durum — brief bunu bilinçli olarak "toplanmış"
--     sayar: pay = (aralıktaki, cancelled HARİÇ invoices'tan status IN
--     ('paid','partial') olanların `amount` toplamı) / (aralıktaki, cancelled
--     HARİÇ TÜM invoices'ın `amount` toplamı). Bu, kısmi ödenmiş bir
--     faturanın TAM tutarını "toplanmış" sayar (kısmen ödenen GERÇEK tutarı
--     DEĞİL) — kaynağın öğrenci-ay bazlı ikili (ödendi/ödenmedi) mantığına en
--     yakın uyarlama budur (kaynakta zaten "ne kadarı ödendi" değil "ödendi
--     mi" sorusuna cevap veriliyordu). `due_date` aralık filtresi olarak
--     kullanılır (kaynağın "beklenen toplam"ı da dönem bazlıydı).
--   • Tüm parasal alanlar `::numeric(12,2)`'ye SABİTLENİR (dashboard_view_v2
--     `month_collected` kalıbı AYNEN) — `coalesce(sum(...), 0)` cast'siz
--     bırakılırsa boş kümede ölçeksiz `0` (değil `0.00`) üretir, jsonb'de
--     farklı bir sayısal metin temsiline yol açar (pgTAP eşitlik testlerini
--     kırar). `tahsilat_orani` AYRICA `round(...,4)` ile 4 ondalığa sabitlenir
--     (0-1 arası KESİR döner, YÜZDEYE çevirme G10'un işi — kaynağın
--     `Math.round(...*100)` sunum-katmanı biçimlendirmesi BURADA YAPILMAZ, ham
--     veri döner).

-- ════════════════════════════════════════════════════════════════════
-- 1. expenses tablosu — organization_id İLK kolon.
-- ════════════════════════════════════════════════════════════════════

create table expenses (
  organization_id uuid not null references organizations(id) on delete cascade,
  id uuid primary key default gen_random_uuid(),
  description text not null,
  amount numeric(12,2) not null,
  category text not null,
  expense_date date not null,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint expenses_category_check check (
    category in (
      'mutfak-gida', 'kirtasiye-egitim', 'fatura-kira', 'personel-maas',
      'temizlik-hijyen', 'bakim-onarim', 'diger'
    )
  ),
  -- Yapısal invaryant (TASARIM KARARI — service_routes'un capacity>0 kalıbı
  -- AYNEN): tutar sınırları @shared/finance giderSchema İLE AYNI (>0, ≤999999.99
  -- — numeric(12,2)'nin 10 haneli tam kısmından BİLİNÇLİ daha dar bir tavan,
  -- brief AYNEN).
  constraint expenses_amount_check check (amount > 0 and amount <= 999999.99)
);
create index on expenses (organization_id);
-- get_finance_summary'nin aralık sorguları + RLS'in deleted_at filtresi için
-- (v_dashboard_stats'ın month_collected sorgusu İLE AYNI erişim deseni).
create index expenses_org_date_idx on expenses (organization_id, expense_date) where deleted_at is null;

create trigger set_updated_at before update on public.expenses
  for each row execute function public.set_updated_at();

-- ════════════════════════════════════════════════════════════════════
-- 2. RLS — SELECT: yalnız owner/admin, deleted_at is null policy İÇİNDE
--    (TASARIM KARARI 2 + 3). Yazma policy'si HİÇ YOK.
-- ════════════════════════════════════════════════════════════════════

alter table expenses enable row level security;

create policy "expenses_admin_select" on expenses
  for select using (
    coalesce(public.current_role(organization_id), '') in ('owner', 'admin')
    and deleted_at is null
  );

-- Yalnız SELECT grant'ı — service_routes/staff_members İLE AYNI kalıp:
-- INSERT/UPDATE/DELETE authenticated'e HİÇ açılmaz, yazma yalnız aşağıdaki
-- SECURITY DEFINER RPC'lerden geçer.
grant select on expenses to authenticated, service_role;

-- ════════════════════════════════════════════════════════════════════
-- 3. save_expense(p_org, p_expense, p_data jsonb) returns uuid — owner/admin;
--    ÜÇ KAPI; p_expense null→create, doluysa→update (org-korelasyonlu, FOR
--    UPDATE, silik satır güncellenemez). p_data anahtarları (camelCase,
--    @shared/finance giderSchema İLE BİREBİR): description/amount/category/
--    expenseDate.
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
  v_amount_raw jsonb := p_data->'amount';
  v_amount numeric(12,2);
  v_expense_date_text text := p_data->>'expenseDate';
  v_expense_date date;
  v_existing expenses%rowtype;
  v_expense_id uuid;
begin
  -- ÜÇ KAPI 1: Rol — yalnız owner/admin gider kaydedebilir (brief AYNEN).
  if v_role not in ('owner', 'admin') then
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

  if p_expense is null then
    insert into expenses (organization_id, description, amount, category, expense_date)
    values (p_org, v_description, v_amount, v_category, v_expense_date)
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
           expense_date = v_expense_date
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

-- ════════════════════════════════════════════════════════════════════
-- 4. delete_expense(p_org, p_expense) returns void — owner/admin; ÜÇ KAPI;
--    SOFT-delete (TASARIM KARARI 3); FOR UPDATE; çift-silme gecersiz_durum.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.delete_expense(
  p_org uuid,
  p_expense uuid
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text := coalesce(public.current_role(p_org), '');
  v_expense expenses%rowtype;
begin
  if v_role not in ('owner', 'admin') then
    raise exception 'yetkisiz';
  end if;

  if not exists (
    select 1 from subscriptions s
    where s.organization_id = p_org and s.status in ('active', 'trialing')
  ) then
    raise exception 'abonelik_yok';
  end if;

  -- FOR UPDATE: satır kilidi — DELETED_AT filtresi YOK (silik satırı da
  -- BULABİLMEK gerekir, aksi halde "zaten silik" durumunu ayırt edemeyiz —
  -- id/org yanlışsa gecersiz_girdi, id/org doğru ama zaten silikse
  -- gecersiz_durum, ikisi FARKLI hata kodu taşır, delete_child_contact/
  -- resolve_absence_notice kalıbı AYNEN).
  select * into v_expense from expenses
   where id = p_expense and organization_id = p_org
   for update;
  if not found then
    raise exception 'gecersiz_girdi';
  end if;

  if v_expense.deleted_at is not null then
    raise exception 'gecersiz_durum';
  end if;

  update expenses set deleted_at = now() where id = p_expense and organization_id = p_org;

  -- Audit (TASARIM KARARI 4 — İSTİSNA, save_expense İLE AYNI gerekçe): diff
  -- amount+category (SİLİNMEDEN ÖNCEKİ değerler — v_expense zaten FOR UPDATE
  -- ile okundu) taşır.
  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (p_org, auth.uid(), 'expense.deleted', 'expense', p_expense,
          jsonb_build_object('expense_id', p_expense, 'amount', v_expense.amount, 'category', v_expense.category));
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- 5. get_finance_summary(p_org, p_start date, p_end date) returns jsonb —
--    owner/admin; abonelik kapısı YOK (TASARIM KARARI 7); hesap kuralları
--    TASARIM KARARI 8'de belgeli.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.get_finance_summary(
  p_org uuid,
  p_start date,
  p_end date
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_role text := coalesce(public.current_role(p_org), '');
  v_toplam_gelir numeric(12,2);
  v_toplam_gider numeric(12,2);
  v_due_toplam numeric(12,2);
  v_collected_toplam numeric(12,2);
  v_tahsilat_orani numeric(6,4);
  v_aylik jsonb;
  v_kategori jsonb;
begin
  if v_role not in ('owner', 'admin') then
    raise exception 'yetkisiz';
  end if;

  if p_start is null or p_end is null or p_start > p_end then
    raise exception 'gecersiz_girdi';
  end if;

  -- Gelir (TASARIM KARARI 8): payments.paid_at aralıkta; invoices JOIN'i
  -- org-guard + deleted_at filtresi için (payments'ta deleted_at YOK).
  select coalesce(sum(p.amount), 0)::numeric(12,2) into v_toplam_gelir
  from payments p
  join invoices i on i.id = p.invoice_id and i.organization_id = p_org and i.deleted_at is null
  where p.organization_id = p_org
    and p.paid_at between p_start and p_end;

  -- Gider: expenses.expense_date aralıkta, silik hariç.
  select coalesce(sum(e.amount), 0)::numeric(12,2) into v_toplam_gider
  from expenses e
  where e.organization_id = p_org
    and e.deleted_at is null
    and e.expense_date between p_start and p_end;

  -- Aylık seri: p_start-p_end arasındaki HER ay (veri yoksa 0/0) —
  -- generate_series ay-kesin sınırları kapsar (TASARIM KARARI 8).
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'ay', to_char(mo.ay, 'YYYY-MM'),
        'gelir', coalesce(g.gelir, 0)::numeric(12,2),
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
    group by date_trunc('month', p.paid_at::timestamp)
  ) g on g.ay = mo.ay
  left join (
    select date_trunc('month', e.expense_date::timestamp) as ay, sum(e.amount)::numeric(12,2) as gider
    from expenses e
    where e.organization_id = p_org and e.deleted_at is null and e.expense_date between p_start and p_end
    group by date_trunc('month', e.expense_date::timestamp)
  ) gd on gd.ay = mo.ay;

  -- Kategori dağılımı: yalnız o aralıkta gideri OLAN kategoriler (TASARIM
  -- KARARI 8) — tutara göre azalan sıra (kaynağın BarChart'ı da sıralı
  -- görünmesi için değil, deterministik bir sunum sırası için).
  select coalesce(
    jsonb_agg(jsonb_build_object('category', category, 'toplam', toplam) order by toplam desc),
    '[]'::jsonb
  ) into v_kategori
  from (
    select e.category as category, sum(e.amount)::numeric(12,2) as toplam
    from expenses e
    where e.organization_id = p_org and e.deleted_at is null and e.expense_date between p_start and p_end
    group by e.category
  ) k;

  -- Tahsilat oranı (TASARIM KARARI 8 — KAYNAKTAN SAPMA belgeli): aralıktaki
  -- (due_date ile), cancelled HARİÇ invoices'ta paid+partial olanların amount
  -- toplamı / TÜMÜNÜN amount toplamı.
  select coalesce(sum(i.amount) filter (where i.status in ('paid', 'partial')), 0)::numeric(12,2),
         coalesce(sum(i.amount), 0)::numeric(12,2)
    into v_collected_toplam, v_due_toplam
  from invoices i
  where i.organization_id = p_org
    and i.deleted_at is null
    and i.status <> 'cancelled'
    and i.due_date between p_start and p_end;

  if v_due_toplam > 0 then
    v_tahsilat_orani := round(v_collected_toplam / v_due_toplam, 4);
  else
    v_tahsilat_orani := 0;
  end if;

  return jsonb_build_object(
    'aylik', v_aylik,
    'kategori_dagilimi', v_kategori,
    'toplam_gelir', v_toplam_gelir,
    'toplam_gider', v_toplam_gider,
    'net', v_toplam_gelir - v_toplam_gider,
    'tahsilat_orani', v_tahsilat_orani
  );
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- Yetkiler (§7 kuralı: her RPC kendi grant bloğunu taşır).
-- ════════════════════════════════════════════════════════════════════

revoke execute on function public.save_expense(uuid, uuid, jsonb) from public;
grant execute on function public.save_expense(uuid, uuid, jsonb) to authenticated, service_role;

revoke execute on function public.delete_expense(uuid, uuid) from public;
grant execute on function public.delete_expense(uuid, uuid) to authenticated, service_role;

revoke execute on function public.get_finance_summary(uuid, date, date) from public;
grant execute on function public.get_finance_summary(uuid, date, date) to authenticated, service_role;
