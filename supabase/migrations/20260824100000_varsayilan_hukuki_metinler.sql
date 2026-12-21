-- G29 — Varsayılan hukuki metinler (sürüm v1.0-2026-08): mevcut org'lara
-- geri-dolum + yeni org kurulumunda otomatik ekleme. Metinler JENERİKTİR
-- (okul adı GEÇMEZ, "Okulumuz" denir) ve hukukçu onayı ayrı bir 🔒 adımdır;
-- okul owner'ı /settings/privacy'den kendi sürümünü yayımladığında bu
-- satırlara DOKUNULMAZ (yeni sürüm yeni SATIR olur — tablo değiştirilemez).
--
-- ⚠ TRIGGER BİLEREK KULLANILMADI: organization_members owner-insert trigger'ı
-- 70_g26_riza_sema.sql'in "org A70 toplam legal_texts satırı 6" assert'ini ve
-- 71_g26_dortlu_bekci.sql'in TEK-legal_texts-satırı fikstürünü kırardı.
--
-- GERİ ALMA (ters sırada):
--   delete from legal_texts where surum = 'v1.0-2026-08';
--   drop function if exists public.ensure_default_legal_texts(uuid, uuid);
--   -- create_organization_with_setup: 20260729100000_onboarding.sql:32-137'deki
--   -- ÖNCEKİ gövde `create or replace` ile geri yüklenir (tek fark: bu
--   -- migration'ın eklediği ensure_default_legal_texts çağrısı çıkarılır).
--   -- supabase/tests/database/79_g29_varsayilan_hukuki_metinler.sql silinir.

-- ════════════════════════════════════════════════════════════════════
-- Bölüm 1 — yardımcı fonksiyon (tek doğru kaynak). Her tip için AYRI
-- "yoksa ekle"; guard (organization_id, consent_type) ÜZERİNDEDİR
-- (sürümden bağımsız): panelden girilmiş BAŞKA sürümlü metin varsa o tipe
-- HİÇ dokunulmaz.
-- ════════════════════════════════════════════════════════════════════
create or replace function public.ensure_default_legal_texts(p_org uuid, p_created_by uuid)
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  v_eklenen int := 0;
  v_delta int;
begin
  if p_org is null or p_created_by is null then
    return 0;
  end if;

  insert into legal_texts (organization_id, consent_type, surum, icerik, created_by)
  select p_org, 'kvkk_aydinlatma', 'v1.0-2026-08', $metin$Kişisel Verilerin Korunması Hakkında Bilgilendirme

Okulumuz, çocuğunuzun ve sizin kişisel verilerinizi 6698 sayılı Kişisel Verilerin Korunması Kanunu'na (KVKK) uygun şekilde işler.

Hangi verileri işliyoruz? Kimlik (ad soyad, doğum tarihi), iletişim (telefon, e-posta, adres), eğitim ve devam bilgileri (yoklama, günlük rapor, gelişim raporu, sınıf), mali kayıtlar (aidat ve tahsilat), acil durumda ulaşılacak kişiler ve teslim yetkileri, mazeret bildirimleri, zorunlu kayıt evrakının teslim durumu ile okul içi mesajlaşma içerikleri. Sağlık bilgileri ve fotoğraflar yalnızca ayrıca vereceğiniz açık rıza ile işlenir.

Neden işliyoruz? Çocuğunuzun okula kaydı, güvenliği, eğitiminin ve devamının takibi; sizinle iletişim (rapor, duyuru, aidat bildirimi); yasal yükümlülüklerin yerine getirilmesi ve sistem güvenliğinin sağlanması (erişim kayıtları) için.

Kimlerle paylaşılır? Verileriniz pazarlama amacıyla hiçbir üçüncü tarafla paylaşılmaz. Teknik altyapı, okulumuz adına veri işleyen yazılım platformunda (sunucular: Frankfurt/Almanya, AB) barındırılır; yasal zorunluluk halinde yetkili kamu kurumlarına aktarılabilir.

Ne kadar saklanır? Kayıt ilişkisi sürdüğü müddetçe; ilişki bittikten sonra mevzuatın gerektirdiği süreler sonunda silinir veya anonim hale getirilir.

Haklarınız: KVKK m.11 uyarınca verilerinize erişme, düzeltilmesini veya silinmesini isteme, işlemeye itiraz etme haklarınız vardır. Başvurularınızı okul yönetimine yazılı olarak iletebilirsiniz; uygulamadaki "Bilgilerim" ve gizlilik ekranlarından da verilerinize erişebilir, talepte bulunabilirsiniz.$metin$, p_created_by
  where not exists (
    select 1 from legal_texts where organization_id = p_org and consent_type = 'kvkk_aydinlatma'
  );
  get diagnostics v_delta = row_count;
  v_eklenen := v_eklenen + v_delta;

  insert into legal_texts (organization_id, consent_type, surum, icerik, created_by)
  select p_org, 'health_data', 'v1.0-2026-08', $metin$Çocuğumun alerji, kan grubu, kullandığı ilaçlar, diyet ve acil durum bilgilerinin okulumuz tarafından, okuldaki sağlığı ve güvenliği amacıyla (acil müdahale, beslenme planı, öğretmenin bilgilendirilmesi) işlenmesine ve yalnızca ilgili öğretmen/personel ile paylaşılmasına açık rıza veriyorum. Bu rızayı istediğim zaman geri çekebileceğimi, geri çektiğimde ileriye dönük kullanımın duracağını biliyorum. Rıza vermezsem sağlık alanları boş kalır; okulun acil durumdaki müdahale imkânının kısıtlanabileceği bana bildirildi.$metin$, p_created_by
  where not exists (
    select 1 from legal_texts where organization_id = p_org and consent_type = 'health_data'
  );
  get diagnostics v_delta = row_count;
  v_eklenen := v_eklenen + v_delta;

  insert into legal_texts (organization_id, consent_type, surum, icerik, created_by)
  select p_org, 'photo', 'v1.0-2026-08', $metin$Çocuğumun okul içi etkinliklerde, günlük raporlarda ve profil kaydında çekilen fotoğraflarının okulumuz tarafından, yalnızca ilgili veli ve okul personelinin görebildiği kapalı sistemde gösterilmesi amacıyla işlenmesine açık rıza veriyorum. Fotoğraflar herkese açık hiçbir ortamda paylaşılmaz. Rızamı geri çektiğimde yeni fotoğraf yüklenmez; mevcut fotoğrafların silinmesi saklama kurallarına tabidir.$metin$, p_created_by
  where not exists (
    select 1 from legal_texts where organization_id = p_org and consent_type = 'photo'
  );
  get diagnostics v_delta = row_count;
  v_eklenen := v_eklenen + v_delta;

  return v_eklenen;
end;
$$;

revoke execute on function public.ensure_default_legal_texts(uuid, uuid) from public, anon, authenticated;
grant  execute on function public.ensure_default_legal_texts(uuid, uuid) to service_role;

-- ════════════════════════════════════════════════════════════════════
-- Bölüm 2 — mevcut org'lara geri-dolum (tek seferlik, idempotent). db
-- reset'te migration'lar seed'den ÖNCE koşar; taze DB'de org yok → döngü
-- 0 org işler, demo org'un v0-taslak satırları etkilenmez.
-- ════════════════════════════════════════════════════════════════════
do $$
declare r record; v_owner uuid; v_atlanan int := 0;
begin
  for r in select id from organizations loop
    select om.user_id into v_owner
      from organization_members om
     where om.organization_id = r.id and om.role = 'owner' and om.status = 'active'
     order by om.joined_at asc, om.user_id asc
     limit 1;
    if v_owner is null then
      v_atlanan := v_atlanan + 1;
      raise notice 'G29: org % atlandı — aktif owner üyesi yok (fail-safe)', r.id;
      continue;
    end if;
    perform public.ensure_default_legal_texts(r.id, v_owner);
  end loop;
  raise notice 'G29 geri-dolum bitti — owner''sız atlanan org sayısı: %', v_atlanan;
end $$;

-- ════════════════════════════════════════════════════════════════════
-- Bölüm 3 — create_organization_with_setup yeniden tanımı: gövde
-- 20260729100000_onboarding.sql:32-106'nın BİREBİR kopyasıdır; TEK fark,
-- owner üyeliği insert'inden hemen sonraki ensure_default_legal_texts
-- çağrısıdır. Bu dosyada revoke/grant TEKRARLANMAZ (onboarding
-- migration'ındaki yetkiler geçerliliğini korur — create or replace
-- fonksiyon ACL'sini değiştirmez).
-- ════════════════════════════════════════════════════════════════════
create or replace function public.create_organization_with_setup(p jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_name text := trim(coalesce(p->>'name', ''));
  v_city text := trim(coalesce(p->>'city', ''));
  v_year text := trim(coalesce(p->>'academic_year', ''));
  v_org_id uuid;
  v_slug text;
  v_cls jsonb;
  v_inv jsonb;
  v_email text;
  v_token text;
  v_out_inv jsonb := '[]'::jsonb;
  v_seen_emails text[] := '{}';
begin
  if v_user is null then
    raise exception 'yetkisiz';
  end if;
  if length(v_name) < 3 or v_city = '' then
    raise exception 'gecersiz_girdi';
  end if;
  if jsonb_array_length(coalesce(p->'classes', '[]'::jsonb)) > 0 and v_year = '' then
    raise exception 'gecersiz_girdi';
  end if;

  v_slug := public.generate_org_slug(v_name);

  insert into organizations (name, slug, city, phone, address)
  values (v_name, v_slug, v_city, nullif(trim(coalesce(p->>'phone','')), ''), nullif(trim(coalesce(p->>'address','')), ''))
  returning id into v_org_id;

  insert into organization_members (organization_id, user_id, role, status)
  values (v_org_id, v_user, 'owner', 'active');

  -- G29 — yeni okulun 3 varsayılan hukuki metni (created_by = kurucu owner).
  perform public.ensure_default_legal_texts(v_org_id, v_user);

  -- §5.3/§6.1 — 14 gün deneme, tüm özellikler
  insert into subscriptions (organization_id, plan_code, status, current_period_end)
  values (v_org_id, 'trial', 'trialing', now() + interval '14 days');

  for v_cls in select * from jsonb_array_elements(coalesce(p->'classes', '[]'::jsonb)) loop
    if trim(coalesce(v_cls->>'name','')) = '' then
      raise exception 'gecersiz_girdi';
    end if;
    insert into classes (organization_id, name, age_group, capacity, academic_year)
    values (
      v_org_id,
      trim(v_cls->>'name'),
      nullif(trim(coalesce(v_cls->>'age_group','')), ''),
      nullif(v_cls->>'capacity','')::int,
      v_year
    );
  end loop;

  for v_inv in select * from jsonb_array_elements(coalesce(p->'invitations', '[]'::jsonb)) loop
    v_email := lower(trim(coalesce(v_inv->>'email','')));
    if v_email = '' or v_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then
      raise exception 'gecersiz_girdi';
    end if;
    if v_email = any(v_seen_emails) then
      continue; -- aynı e-posta tekilleştirilir
    end if;
    v_seen_emails := v_seen_emails || v_email;
    v_token := replace(gen_random_uuid()::text, '-', '');
    insert into invitations (organization_id, email, role, token, invited_by, expires_at)
    values (v_org_id, v_email, 'teacher', v_token, v_user, now() + interval '7 days');
    v_out_inv := v_out_inv || jsonb_build_object('email', v_email, 'token', v_token);
  end loop;

  return jsonb_build_object('organization_id', v_org_id, 'slug', v_slug, 'invitations', v_out_inv);
end;
$$;
