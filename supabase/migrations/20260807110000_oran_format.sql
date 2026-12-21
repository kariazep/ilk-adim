-- v1.1 sertleştirme paketi Görev 2 — tahsilat_orani 0-1 kesirden 0-100 yüzde
-- puanına migrasyon. Kaynak: .superpowers/sdd/2026-08-06-v1-1-sertlestirme-
-- paketi/task-2-brief.md (Adım 1 AYNEN) + kaynak gövde: 20260806180000_
-- gider_sema.sql:345-458 (get_finance_summary) — bu dosyaya AYNEN kopyalanıp
-- YALNIZ iki nokta değişti (brief AYNEN): `v_tahsilat_orani` bildirim tipi
-- `numeric(6,4)` → `numeric(5,2)`; hesap dalı 0-1 kesir yerine 0-100 yüzde
-- puanı üretecek şekilde `round(... * 100.0 / ..., 2)`.
--
-- ORAN KURALI (teknik-mimari §19, v1.1 G2 — brief AYNEN): RPC oran alanları
-- 0-100 YÜZDE PUANIDIR (attendance_rate emsali). `tahsilat_orani`nın 0-1
-- kesir dönemi (20260806180000_gider_sema.sql TASARIM KARARI 8'de "ham veri
-- döner, yüzdeye çevirme sunum katmanının işi" diye belgelenmişti) bu
-- migration'la kapanıyor — istemci tarafı artık kendi `tahsilat_orani`sını
-- 100 ile çarpmıyor (bkz. `apps/web/src/features/finance/api.ts`
-- `tahsilatYuzdesi` kaldırılışı, aynı görev).
--
-- Diğer TÜM davranış (roller, girdi kapısı, gelir/gider/aylik/kategori
-- hesapları, jsonb şekli) DEĞİŞMEDİ — yalnız `tahsilat_orani` alanının
-- SAYISAL ÖLÇEĞİ değişti. Grant bloğu bu RPC'ye ÖZGÜ (§7 kuralı — her RPC
-- kendi grant'ını taşır); `save_expense`/`delete_expense` bu dosyada
-- YOKTUR, DOKUNULMADI.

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
  v_tahsilat_orani numeric(5,2);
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
    -- v1.1 G2 — ORAN KURALI (teknik-mimari §19): RPC oran alanları 0-100
    -- YÜZDE PUANIDIR (attendance_rate emsali). 0-1 kesir dönemi kapandı.
    v_tahsilat_orani := round(v_collected_toplam * 100.0 / v_due_toplam, 2);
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
-- Yetkiler (§7 kuralı: her RPC kendi grant bloğunu taşır) — bu RPC'ye ÖZGÜ.
-- ════════════════════════════════════════════════════════════════════

revoke execute on function public.get_finance_summary(uuid, date, date) from public;
grant execute on function public.get_finance_summary(uuid, date, date) to authenticated, service_role;
