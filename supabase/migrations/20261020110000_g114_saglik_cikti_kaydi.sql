-- 20261020110000_g114_saglik_cikti_kaydi.sql
-- G114 Koşu C (T6, E1) — mutfak çıktısının erişim kaydı: public.log_health_export.
--
-- Etki: /health ekranındaki "Listeyi Yazdır" ve "Excel İndir" çıktıları okul personelinin aldığı toplu
-- sağlık verisi çıktısıdır (alerji + diyet notu); bugüne dek sunucuda hiçbir iz bırakmıyordu. İstemci
-- çıktıyı vermeden ÖNCE bu işlevi çağırır; işlev kimin, hangi okulda, hangi biçimde (excel | yazdir)
-- ve kaç satır çıktı aldığını audit_log tablosuna 'health.exported' olarak yazar. Kayıt yazılamazsa
-- istemci çıktıyı VERMEZ (erişim kaydı olmadan sağlık verisi dışarı çıkmaz). Çocuk adı ya da sağlık
-- değeri kayda GİRMEZ (veri minimizasyonu): diff yalnız {kaynak, satir} taşır.
--
-- Kaynak: tasarım belgesi docs/superpowers/specs/2026-10-19-g113-arayuz-yeniden-tasarim-design.md
-- §2.3.2 E1 ve §2.3.5 madde 4; plan docs/superpowers/plans/2026-10-19-g114-acil-kusurlar.md Task 6.
--
-- Kalıp: 20260822110000_g26_erisim_log_okuma.sql içindeki log_pii_view (kapılar, sonra request_ip(),
-- sonra denetim satırı) ve request_ip() (FAIL-OPEN IP yardımcısı: başlık yok ya da bozuksa null döner,
-- çağıran DEVAM EDER). Rol kapısı health.manage (owner / admin / teacher): sağlık listesini görebilen
-- her personel çıktısını da kaydeder; veli ve muhasebe 'yetkisiz' alır.
--
-- Notlar:
--   * G105: abonelik kapısı BİLEREK YOK — işlev bir denetim izidir; okuma abonelik süresi dolunca da
--     açık kaldığı sürece izi yazan işlev kapanmaz (kapanırsa açık kalan okuma izsiz kalırdı). İşlev
--     139_g105_abonelik_suresi.sql istisna listesinde 'Dışa aktarma ve görüntüleme izi' grubundadır;
--     liste bu migration ile birlikte güncellenir (39 ad), 139 plan() değişmez.
--   * G40: yeni işlev PUBLIC EXECUTE ile doğar; üçlü revoke ve açık grant aşağıdadır.
--   * NOT IN tuzağı: p_kaynak null gelirse `not in (...)` NULL döner ve koşul sessizce atlanırdı
--     (fail-open); bu yüzden `p_kaynak is null or` açıkça yazılır.
--   * İşlev varsayılan uçuculukta (volatile) bırakılır, değişmezlik bildirimi yazılmaz: tabloya
--     satır yazar; 139 I3 yazan salt-okur işlevi yakalar.
--   * audit_log eylem kataloğu (packages/shared/src/audit-actions.ts) bu migration'ın kapsamı DIŞINDADIR;
--     'health.exported' anahtarı oraya ayrıca eklenir (katalog-önce disiplini, teknik-mimari.md §7.2c).
--
-- GERİ ALMA: drop function if exists public.log_health_export(uuid, text, int);

create or replace function public.log_health_export(p_org uuid, p_kaynak text, p_satir int)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text := coalesce(public.current_role(p_org), '');
  v_ip inet;
begin
  if not public.role_can(v_role, 'health.manage') then
    raise exception 'yetkisiz';
  end if;
  if p_kaynak is null or p_kaynak not in ('excel', 'yazdir') or p_satir is null or p_satir < 0 then
    raise exception 'gecersiz_girdi';
  end if;
  v_ip := public.request_ip();
  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff, ip)
  values (p_org, auth.uid(), 'health.exported', 'organization', p_org,
          jsonb_build_object('kaynak', p_kaynak, 'satir', p_satir), v_ip);
end;
$$;

revoke all on function public.log_health_export(uuid, text, int) from public, anon, authenticated;
grant execute on function public.log_health_export(uuid, text, int) to authenticated;
