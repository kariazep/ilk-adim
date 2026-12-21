-- G22 Faz 2.5 (mini-görev) — delete_child_contact'a teslim-kaydı koruması.
-- Kaynak: kontrolör geç incelemesi. Faz 1'in `attendance.picked_up_by_contact`
-- bileşik FK'sini (NO ACTION) gerekçelendiren yorum "contact zaten hard-delete
-- edilemiyor" diyordu — bu YANLIŞTI: `delete_child_contact` onaylı bir
-- contact'ı GERÇEKTEN hard-delete ediyor (kaynak 20260806120000_kisiler_
-- sema.sql:446, GÜNCEL tanım 20260812140000_g20_lokasyon_yetki.sql:2265-2318
-- — grep ile doğrulandı, üç tanım arasında en son bu). Bir attendance kaydı
-- silinecek contact'a `picked_up_by_contact` ile referans veriyorsa, doğrudan
-- silme NO ACTION kısıtına çarpıp HAM 23503 ile PATLAR — mapped-error
-- sözleşmesini (RPC'nin `raise exception '<literal>'` kontratı) kırar.
--
-- Bu migration YALNIZ tek bir yeni denetim ekler (silmeden ÖNCE, mevcut TÜM
-- kapılar AYNEN korunur): contact'a referans veren bir attendance satırı
-- varsa `kayit_referansli` (kayıt bütünlüğü — teslim kaydı taşıyan bir kişi
-- hard-delete edilemez, onaylı/reddedilmiş/pasif durumda KALABİLİR). AYRI
-- LİTERAL (fix turu 2 — Opus re-review): `gecersiz_durum` ile PAYLAŞILMAZ —
-- o literalin eşlenen istemci metni ("Bu kayıt zaten işlenmiş — liste
-- güncellendi.") bu nedene UYMUYORDU ve UI iki nedeni birbirinden hiç
-- ayıramıyordu (status≠approved dalı `gecersiz_durum`'da KALDI, DEĞİŞMEDİ).
--
-- GERİ ALMA:
--   Önceki (koruma-sız) tanım şu dosya:satırdadır — oradan `create or
--   replace function` ile geri yükle:
--     delete_child_contact   20260812140000_g20_lokasyon_yetki.sql:2265-2318

-- ════════════════════════════════════════════════════════════════════
-- delete_child_contact — taban gövde AYNEN (20260812140000_g20_lokasyon_
-- yetki.sql:2265-2318: rol kapısı, abonelik kapısı, FOR UPDATE ile satır
-- kilidi, status='approved' kapısı, G20 Faz 3b lokasyon kapısı, audit —
-- HİÇBİRİ değişmedi). Eklenen: silmeden HEMEN ÖNCE, teslim-kaydı denetimi.
-- ════════════════════════════════════════════════════════════════════
create or replace function public.delete_child_contact(
  p_org uuid,
  p_contact uuid
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text := coalesce(public.current_role(p_org), '');
  v_contact child_contacts%rowtype;
begin
  if not public.role_can(v_role, 'contacts.approve') then
    raise exception 'yetkisiz';
  end if;

  if not exists (
    select 1 from subscriptions s
    where s.organization_id = p_org and s.status in ('active', 'trialing')
  ) then
    raise exception 'abonelik_yok';
  end if;

  select * into v_contact from child_contacts
   where id = p_contact and organization_id = p_org
   for update;
  if not found then
    raise exception 'gecersiz_girdi';
  end if;

  if v_contact.status <> 'approved' then
    raise exception 'gecersiz_durum';
  end if;

  -- G20 Faz 3b (U-C) — lokasyon kapısı: child_contacts Katman B'dir, lokasyon
  -- children.location_id'den türetilir.
  if not exists (
    select 1 from children where id = v_contact.child_id
      and location_id in (select public.current_location_ids(p_org))
  ) then
    raise exception 'yetkisiz';
  end if;

  -- G22 Faz 2.5 (mini-görev, fix turu 2 — ayrı literal) — teslim-kaydı
  -- koruması: bu contact bir attendance satırında `picked_up_by_contact`
  -- ile referans veriliyorsa hard-delete REDDEDİLİR (kayıt bütünlüğü —
  -- geçmiş teslim kaydının kişisi izsiz kalamaz). `kayit_referansli`
  -- AYRI literal (yukarıdaki status≠approved dalının `gecersiz_durum`'u
  -- İLE KARIŞTIRILMAZ — istemci iki nedeni ayrı, doğru metinlerle
  -- gösterebilsin diye, bkz. apps/web/src/features/contacts/messages.ts).
  -- Reddeden dal, kaydın SİLİNMEDEN de pasif/reddedilmiş duruma
  -- çekilebileceğini işaret eder.
  --
  -- YARIŞ-SERBESTLİĞİ (re-review Minor — ucuz sigorta, KALDIRILMAZ): bu
  -- denetimin doğruluğu, YUKARIDAKİ `select ... for update` satır kilidine
  -- BAĞIMLIDIR — aynı contact'ı aynı anda silmeye çalışan iki çağrıdan
  -- biri bu kilitte bekler, ikinci çağrı BİRİNCİNİN (varsa) attendance
  -- yazımını/durumunu GÖREREK devam eder. `for update`'i "optimizasyon"
  -- gerekçesiyle KALDIRMA — bu satırın güvenliği ona dayanır.
  if exists (
    select 1 from attendance
    where organization_id = p_org and picked_up_by_contact = p_contact
  ) then
    raise exception 'kayit_referansli';
  end if;

  delete from child_contacts where id = p_contact and organization_id = p_org;

  -- Audit (FİX TURU 1): onaylı kayıt hard-delete edilse bile iz kalır — diff
  -- YALNIZ contact_id + can_pickup (silinmeden ÖNCEKİ değer) taşır; ad/
  -- telefon/yakınlık YİNE HARİÇ (veri-minimizasyonu ilkesi AYNEN).
  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (p_org, auth.uid(), 'contact.deleted', 'child_contact', v_contact.child_id,
          jsonb_build_object('contact_id', p_contact, 'can_pickup', v_contact.can_pickup));
end;
$$;

-- G09 dersi (20260813120000_g21_sofor_rpc.sql:561-580 kalıbı AYNEN): PUBLIC
-- ile anon/authenticated AYRI grantee'dir, biri revoke edilince diğeri
-- silinmez — üçü de açıkça revoke edilir, sonra yalnız authenticated/
-- service_role'e grant edilir.
revoke execute on function public.delete_child_contact(uuid, uuid) from public;
revoke execute on function public.delete_child_contact(uuid, uuid) from anon;
revoke execute on function public.delete_child_contact(uuid, uuid) from authenticated;
grant  execute on function public.delete_child_contact(uuid, uuid) to authenticated, service_role;
