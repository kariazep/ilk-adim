-- G23 Faz 1 (devam) — bileşik org-FK ön-koşulları + `transfer_child`
-- audit dokunuşu. Kaynak: docs/plans/23-gunluk-bulten.md §3 Faz 1 (kullanıcı
-- onaylı plan), G23 Faz 1 görev kartı (Opus). İskelet: 20260813150000_g21_
-- sofor_staff_bilesik_fk.sql:13-77 (ön-uçuş assert biçimi — id PK olduğundan
-- sıfır beklenir, yine de doğrulanır), 20260814100000_g22_vasi_sema.sql:
-- 122-147 (child_contacts (organization_id, id) UNIQUE + assert AYNI kalıp),
-- 20260812150000_g20_lokasyon_nakil.sql:56-134 (transfer_child EN SON gövde
-- — bu migration'ın taban aldığı tanım).
--
-- (organization_id, id) UNIQUE'ler `classes`/`children`'a eklenir — bir
-- önceki migration'ın (20260815100000) `class_memberships.child_id`/
-- `class_id` BASİT FK'leri KALIR, aşağıdaki bileşik FK'ler yalnız ORG
-- SINIRINI EKLER (`drivers.staff_id`/`guardian_court_orders.child_guardian_
-- id` kalıbı AYNEN — iki kısıt TAMAMLAYICI, biri diğerinin yerine geçmez).
--
-- BİLEŞİK FK'YE `on delete` YAZILMAZ (NO ACTION, G21/G22 tuzağı AYNEN —
-- 20260813150000:22-34 + 20260814100000:153-158): iki kolonlu FK'de `set
-- null`/`cascade` `organization_id`'yi de hedefler ve NOT NULL'da HAM 23502
-- ile patlar. `restrict` de YAZILMAZ: `class_memberships.child_id`'nin
-- BASİT FK'si zaten `on delete cascade` — çocuk hard-delete'inde önce
-- cascade çalışır, bileşik FK'nin NO ACTION kontrolü ifade sonunda referans
-- bulamayıp sorunsuz geçer (`restrict` yazılsaydı anında patlardı). Karar
-- o'nun (plan §2) davranışları BASİT FK'lerde tanımlıdır; bileşik FK yalnız
-- org sınırını EKLER, basit FK'nin `on delete` davranışını DEĞİŞTİRMEZ.
--
-- `transfer_child`: gövde `20260812150000_g20_lokasyon_nakil.sql:56-131`
-- KOPYALA-YAPIŞTIR — TEK değişiklik, audit `jsonb_build_object`'ine
-- nakilden ÖNCEKİ sınıfı taşıyan `'class_id', v_child.class_id` eklendi
-- (izsiz-kayıp kapanır — nakil de artık class_memberships'in izleyebileceği
-- bir "sınıf değişikliği" olayı bırakır, TEK NOKTA senkronu bu migration'ın
-- trigger'ı zaten yapıyor, gövdeye üyelik kodu EKLENMEDİ). `child_id`/
-- `from_location`/`to_location` anahtarları ve adım 9'daki `class_id = null`
-- AYNEN kalır. İmza değişmediği için `drop function` GEREKMEDİ; revoke/grant
-- satırları (`20260812150000:133-134`) `create or replace` sonrası birebir
-- tekrar yazıldı (grant'ları korur, duruşu belgeler).
-- `packages/shared/src/audit-actions.ts`'e DOKUNULMADI — `child.transferred`
-- anahtarı zaten katalogda, yalnız diff içeriği genişliyor.
--
-- GERİ ALMA (ters sırada):
--   -- transfer_child: 20260812150000_g20_lokasyon_nakil.sql:56-131
--   -- gövdesine (create or replace ile, class_id audit alanı OLMADAN) dön.
--   alter table public.class_memberships drop constraint class_memberships_organization_id_class_id_fkey;
--   alter table public.class_memberships drop constraint class_memberships_organization_id_child_id_fkey;
--   alter table public.children drop constraint children_organization_id_id_key;
--   alter table public.classes drop constraint classes_organization_id_id_key;

-- ════════════════════════════════════════════════════════════════════
-- 1. Ön-uçuş assert'leri + (organization_id, id) UNIQUE'ler — `classes` ve
--    `children` için AYRI AYRI. `id` zaten PRIMARY KEY olduğundan
--    (organization_id, id) çifti YAPISAL OLARAK asla tekrar edemez, assert
--    SIFIR bulmalı — sessiz varsayım YOK, yine de doğrulanır.
-- ════════════════════════════════════════════════════════════════════

do $$
declare
  v_bozuk int;
begin
  select count(*) into v_bozuk
  from (
    select organization_id, id from classes
    group by organization_id, id having count(*) > 1
  ) t;

  if v_bozuk > 0 then
    raise exception 'G23 on-ucusu: % adet classes (organization_id, id) cift satiri var - id PK oldugundan beklenmiyordu', v_bozuk;
  end if;
end $$;

alter table classes add constraint classes_organization_id_id_key unique (organization_id, id);

do $$
declare
  v_bozuk int;
begin
  select count(*) into v_bozuk
  from (
    select organization_id, id from children
    group by organization_id, id having count(*) > 1
  ) t;

  if v_bozuk > 0 then
    raise exception 'G23 on-ucusu: % adet children (organization_id, id) cift satiri var - id PK oldugundan beklenmiyordu', v_bozuk;
  end if;
end $$;

alter table children add constraint children_organization_id_id_key unique (organization_id, id);

-- ════════════════════════════════════════════════════════════════════
-- 2. class_memberships bileşik org-FK'leri (NO ACTION — yukarıdaki
--    gerekçe). Mevcut basit FK'ler (child_id → cascade, class_id →
--    restrict, 20260815100000) KALIR.
-- ════════════════════════════════════════════════════════════════════

alter table class_memberships add constraint class_memberships_organization_id_child_id_fkey
  foreign key (organization_id, child_id) references children (organization_id, id);

alter table class_memberships add constraint class_memberships_organization_id_class_id_fkey
  foreign key (organization_id, class_id) references classes (organization_id, id);

-- ════════════════════════════════════════════════════════════════════
-- 3. transfer_child — taban 20260812150000_g20_lokasyon_nakil.sql:56-131,
--    satır-satır aynı; TEK fark 10. adımdaki audit diff'ine 'class_id'
--    eklendi.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.transfer_child(p_child uuid, p_target_location uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_child children%rowtype;
  v_org uuid;
begin
  -- 1) Çocuk satırını FOR UPDATE ile oku (delete_expense'in FOR UPDATE
  -- kalıbı AYNEN, 20260808150000_merkez_rpc_operasyon.sql:2012).
  select * into v_child from children where id = p_child and deleted_at is null for update;
  if not found then
    raise exception 'gecersiz_girdi';
  end if;

  v_org := v_child.organization_id;

  -- 3) Rol.
  if not public.role_can(coalesce(public.current_role(v_org), ''), 'org.admin') then
    raise exception 'yetkisiz';
  end if;

  -- 4) Abonelik.
  if not exists (
    select 1 from subscriptions s
    where s.organization_id = v_org and s.status in ('active', 'trialing')
  ) then
    raise exception 'abonelik_yok';
  end if;

  -- 5) Kaynak lokasyon erişimi.
  if v_child.location_id not in (select public.current_location_ids(v_org)) then
    raise exception 'yetkisiz';
  end if;

  -- 6) Hedef lokasyon geçerliliği: aynı org'a ait VE aktif olmalı (pasif
  -- lokasyona nakil reddi — kartın açık gereği). Yanlış org da AYNI kodla
  -- (gecersiz_girdi) düşer, bilgi sızdırmaz.
  if not exists (
    select 1 from locations where id = p_target_location and organization_id = v_org and is_active
  ) then
    raise exception 'gecersiz_girdi';
  end if;

  -- 7) Hedef lokasyon erişimi. Owner için AYRI muafiyet YAZILMADI —
  -- current_location_ids owner'a org'un TÜM lokasyonlarını döndürdüğü için
  -- hem 5 hem 7 owner için doğal olarak geçer.
  if p_target_location not in (select public.current_location_ids(v_org)) then
    raise exception 'yetkisiz';
  end if;

  -- 8) İdempotency: aynı hedefe ikinci çağrı no-op — audit YAZILMAZ
  -- (import_meb_event'in idempotent tekrarında audit yazmaması emsali,
  -- 29_events.sql:206-208 testiyle kanıtlı).
  if v_child.location_id = p_target_location then
    return;
  end if;

  -- 9) Güncelleme.
  update children
     set location_id = p_target_location,
         class_id = null,
         service_route_id = null      -- D1 ONAYLI: rota da kampuse bagli atama
   where id = p_child;

  -- 10) Audit — KVKK: çocuk adı/soyadı diff'e GİRMEZ (veri-minimizasyonu,
  -- D4 ilkesi) — yalnız id'ler. G23 Faz 1 EK: 'class_id' — nakilden ÖNCEKİ
  -- sınıf (v_child, adım 1'de FOR UPDATE ile okunan eski satır; adım 9
  -- class_id'yi null'lamadan ÖNCEKİ değeri taşır) — nakilde eski sınıfın
  -- izsiz kaybolmaması (class_memberships senkronu trigger'da zaten olur,
  -- bu yalnız audit'in izlenebilirliğini tamamlar).
  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (v_org, auth.uid(), 'child.transferred', 'child', p_child,
          jsonb_build_object('child_id', p_child,
                              'from_location', v_child.location_id,
                              'to_location', p_target_location,
                              'class_id', v_child.class_id));
end;
$$;

revoke execute on function public.transfer_child(uuid, uuid) from public;
grant execute on function public.transfer_child(uuid, uuid) to authenticated, service_role;
