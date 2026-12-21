-- Aşama 13 Görev 3 — abonelik yükseltme talebi: `/settings/subscription`
-- ekranındaki "Yükseltmek istiyorum" aksiyonunun tükettiği KÜÇÜK DEFINER
-- RPC'si. Kaynak: teknik-mimari.md §11.1 #20 (abonelik ekranı), §7.2c
-- (audit_log kapalı katalog), task-3-brief.md ("Produces" bölümü).
--
-- ÜÇ KAPI'SIZ TASARIM (consents/set_consent İLE AYNI gerekçe — bkz.
-- 20260804110000_consents.sql başlık yorumu): bu RPC yalnız `yetkisiz`
-- (owner-only) + `gecersiz_girdi` kapılıdır — abonelik_yok/ozellik_yok YOK.
-- Aksine: bu talep TAM OLARAK abonelik süresi bittiğinde/geciktiğinde en çok
-- ihtiyaç duyulan işlevdir — guards.tsx'in SUBSCRIPTION_EXEMPT_PATHS listesi
-- `/settings/subscription`'ı RequireActiveSubscription'ın DIŞINDA tutar
-- (owner, süresi bitmiş bir abonelikte bile bu ekranı görüp yükseltme talep
-- edebilsin diye). Buraya bir abonelik_yok kapısı koymak bu ekranın VAR OLMA
-- sebebini kendi kendine engellerdi (aynı çelişki set_consent'in KVKK
-- yükümlülüğü gerekçesiyle AYNI).
--
-- Dönüş değeri YOK (`void`) — brief'in istemci sözleşmesi `requestUpgrade
-- (orgId): Promise<void>` (apps/web/src/features/subscription/api.ts).
-- "Tekrar tıklama 24 saat içinde disabled" kısıtı BİLEREK sunucu tarafında
-- ZORLANMAZ (brief AYNEN: "client state yeter") — bu satış/CRM tarafına
-- düşen bir talep kaydı, tekrarlanan bir çağrı veri bütünlüğünü BOZMAZ (audit
-- satırı her çağrıda ayrı bir "talep anı" olarak birikir, idempotency KEY'i
-- gerektiren bir mali işlem DEĞİL — consents/set_consent'in tek-açık-satır
-- değişmeziyle KARIŞTIRILMASIN, burada öyle bir doğruluk gereksinimi yok).

create or replace function public.request_subscription_upgrade(p_organization_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org uuid := p_organization_id;
begin
  if v_org is null then
    raise exception 'gecersiz_girdi';
  end if;

  -- ── Kapı: yetkisiz (ÜÇ KAPI'sız — yalnız rol kapısı, owner-only) ────────
  if coalesce(public.current_role(v_org), '') <> 'owner' then
    raise exception 'yetkisiz';
  end if;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (v_org, auth.uid(), 'subscription.upgrade_requested', 'organization', v_org, '{}'::jsonb);
end;
$$;

revoke execute on function public.request_subscription_upgrade(uuid) from public;
grant execute on function public.request_subscription_upgrade(uuid) to authenticated, service_role;
