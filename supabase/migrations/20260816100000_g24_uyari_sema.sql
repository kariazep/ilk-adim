-- G24 Faz 1 — devamsızlık uyarı ŞEMASI: 3 yeni tablo
-- (`attendance_alert_templates`/`attendance_alert_rules`/`attendance_alerts`) +
-- eğitim-yılı türetici `egitim_yili(date)` + yeni org'lara ve mevcut org'lara
-- D7 varsayılan şablon/kural tohumlaması + `role_can`'a `attendance.alerts`
-- anahtarı. Kaynak: docs/plans/24-devamsizlik-uyari.md Faz 1 + karar defteri
-- D1/D6/D7/D8/D9/D13 (kullanıcı onaylı plan), G24 Görev 1 görev kartı (Opus).
-- İskelet: 20260815120000_g23_bulten_sema.sql:1-52 (başlık/GERİ ALMA biçimi),
-- :65-99 (tablo iskeleti — organization_id İLK kolon, (organization_id, id)
-- unique, bileşik org-FK, index, set_updated_at trigger), 20260814100000_g22_
-- vasi_sema.sql:149-158 + 20260815120000:56-62 (bileşik FK tuzağı — iki
-- kolonlu FK'de `on delete` YAZILMAZ, NO ACTION), 20260814100000:121-147
-- ((organization_id, id) unique ön-koşul + ön-uçuş assert biçimi),
-- 20260815100000_g23_sinif_uyelik.sql:69-95 (dar grant üçlüsü + yazma
-- policy'siz duruş), 20260815120000:316-339 (org-düzeyi tek-satır ayar tablosu
-- emsali + role_can'lı SELECT policy), 20260812100000_g20_lokasyon_kolonlar.
-- sql:55-79 (organizations AFTER INSERT trigger'ı + idempotent backfill),
-- 20260815100000:115-156 (trigger fonksiyonu güvenlik duruşu), :171-199
-- (backfill + raise notice sayacı + raise exception assert kalıbı),
-- 20260815130000_g23_bulten_rpc.sql:37-96 (role_can matrisi + İSTİSNA
-- uyarısı — revoke/DEFINER EKLENMEZ), :912-968 (fonksiyon ÜÇLÜ revoke + dar
-- grant house-style).
--
-- D8 SAPMASI: `attendance_alert_rules.location_id` NULLABLE — G20'nin
-- "Katman A domain tablolarında `location_id` NOT NULL" kuralından bilinçli
-- sapmadır. Kural bir domain-veri satırı değil YAPILANDIRMADIR (`bulletin_
-- settings` de lokasyonsuzdur) — NULL = org-genel kural, dolu = kampüse-özel
-- kural. Üç yeni tablonun HİÇBİRİ G20 Katman A listesine eklenmez, hiçbirine
-- `set_location_default` trigger'ı bağlanmaz.
--
-- D9 TAM-UNIQUE GEREKÇESİ: `attendance_alerts_org_child_rule_donem_key`
-- PARTIAL DEĞİL, TAM unique'tir — iptal (`durum='iptal'`) KALICIDIR, iptal
-- edilen bir uyarı aynı dönemde YENİDEN AÇILMAZ. Bu, kartın "aynı uyarı iki
-- kez gönderilemez" kabul kriterinin DB-seviyesi kanıtıdır.
--
-- D10 `belge_path` (URL DEĞİL): resmî yazının üretilen PDF'i storage'da
-- PATH olarak tutulur — imzalı indirme URL'i çalışma anında (Faz 3'ün EF'i)
-- üretilir (`lottery-report` arşiv doktrini AYNEN). Kayıtta kalıcı bir URL
-- YOKTUR (imzalı URL'ler süreli).
--
-- `role_can` İSTİSNA DURUŞU: bu saf SQL matris fonksiyonuna revoke YAZILMAZ,
-- `security definer`/`set search_path` EKLENMEZ — ~44 policy bu fonksiyonu
-- doğrudan çağırır, ÜÇLÜ revoke uygulanırsa policy değerlendirmesi
-- `permission denied` ile çöker (bkz. Adım 6 aşağıda).
--
-- BU MİGRATION Faz 2'nin (sayım/tarama/pg_cron) ve Faz 3'ün (onay/iptal RPC/
-- Edge Function) HİÇBİR nesnesini YAZMAZ. Yoklama modülüne (attendance
-- tablosu/RLS'i/index'lerine, save_attendance, resolve_absence_notice,
-- absence_notices) DOKUNULMAZ — G24 yalnız OKUR. children/guardians/
-- child_guardians/classes/locations tablolarına kolon/unique/FK EKLENMEZ.
--
-- GERİ ALMA (ters sırada):
--   drop trigger if exists org_default_alert_config on public.organizations;
--   drop function if exists public.create_default_alert_config();
--   drop function if exists public.egitim_yili(date);
--   drop table if exists public.attendance_alerts;
--   drop table if exists public.attendance_alert_rules;
--   drop table if exists public.attendance_alert_templates;
--   role_can: önceki tanım ('attendance.alerts' anahtarı YOK) şu dosya:satırdadır
--     — oradan `create or replace function` ile geri yükle:
--     role_can   20260815130000_g23_bulten_rpc.sql:56-96
--   (RLS policy'leri/index'leri/trigger'ları/grant'ları tablolarla birlikte gider)

-- ════════════════════════════════════════════════════════════════════
-- 1. egitim_yili(p_tarih date) returns text [D1] — eğitim-öğretim yılı
--    türetici. Saf fonksiyon (tablo okumaz) — `role_can`'ın saf-fonksiyon
--    duruşuyla AYNI ailede, ama `role_can` İSTİSNASI yalnız REVOKE'a
--    ilişkindir (aşağıdaki Adım 6'ya bakınız) — bu fonksiyon ÜÇLÜ revoke +
--    dar grant alır (house-style, 20260815130000:923-926 AYNEN).
--    `set search_path = public` YAZILMAZ (tablo okumadığından gerek yok).
--    Çıktı biçimi `classes.academic_year` ile birebir ("2026-2027").
--    `authenticated` gerekli: Faz 5 ekranı geçerli dönemi DB'den okuyacak;
--    `service_role` gerekli: Faz 2 cron'u.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.egitim_yili(p_tarih date)
returns text
language sql
immutable
as $$
  select case
    when extract(month from p_tarih) >= 9
      then extract(year from p_tarih)::text || '-' || (extract(year from p_tarih)::int + 1)::text
    else (extract(year from p_tarih)::int - 1)::text || '-' || extract(year from p_tarih)::text
  end;
$$;

revoke execute on function public.egitim_yili(date) from public;
revoke execute on function public.egitim_yili(date) from anon;
revoke execute on function public.egitim_yili(date) from authenticated;
grant  execute on function public.egitim_yili(date) to authenticated, service_role;

-- ════════════════════════════════════════════════════════════════════
-- 2. attendance_alert_templates [D6, D7] — org başına kanal başına TEK
--    şablon. Yapılandırma tablosu: `location_id` kolonu YOK, `set_location_
--    default` trigger'ı BAĞLANMAZ (D8'in aynı gerekçesi). Ek index YOK
--    (iki unique yeterli).
-- ════════════════════════════════════════════════════════════════════

create table attendance_alert_templates (
  organization_id uuid not null references organizations(id) on delete cascade,
  id uuid primary key default gen_random_uuid(),
  tip text not null check (tip in ('sms','resmi_yazi')),
  icerik text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint attendance_alert_templates_org_id_unique unique (organization_id, id),
  constraint attendance_alert_templates_tip_unique unique (organization_id, tip),
  constraint attendance_alert_templates_icerik_check check (
    (tip = 'sms' and char_length(icerik) between 1 and 500)
    or (tip = 'resmi_yazi' and char_length(icerik) between 1 and 5000)
  )
);

create trigger set_updated_at before update on public.attendance_alert_templates
  for each row execute function public.set_updated_at();

revoke all on table public.attendance_alert_templates from public, anon;
grant select on table public.attendance_alert_templates to authenticated;
grant all on table public.attendance_alert_templates to service_role;

-- ════════════════════════════════════════════════════════════════════
-- 3. attendance_alert_rules [D7, D8] — `location_id` NULLABLE (NULL =
--    org-genel kural; D8 — bilinçli G20 Katman A sapması, gerekçe yukarıda
--    başlık yorumunda). Mükerrer kural engeli expression unique index'le:
--    `coalesce` GEREKLİ çünkü NULL'lar unique index'te birbirini
--    ENGELLEMEZ — coalesce olmadan aynı org-genel kural iki kez açılabilirdi.
--    Üç bileşik FK'de de `on delete` YAZILMAZ (NO ACTION, Postgres
--    varsayılanı — G21/G22 iki-kolonlu-FK tuzağı: `set null`/`cascade`
--    organization_id'yi de hedefler ve NOT NULL'da ham 23502 ile patlar,
--    20260814100000:153-158 AYNEN). Lokasyon bileşik FK'sinde `location_id`
--    NULL olduğunda FK MATCH SIMPLE gereği hiç denetlenmez — bu TAM olarak
--    istediğimiz davranıştır (org-genel kuralın lokasyon FK'sine takılmaması).
--    Ek index YOK. `set_location_default` BAĞLANMAZ (D8 — kolon NULLABLE,
--    trigger onu doldururdu).
-- ════════════════════════════════════════════════════════════════════

create table attendance_alert_rules (
  organization_id uuid not null references organizations(id) on delete cascade,
  id uuid primary key default gen_random_uuid(),
  location_id uuid,                        -- NULLABLE = org-genel kural (D8)
  esik_gun_sayisi int not null check (esik_gun_sayisi > 0),
  sayim_tipi text not null check (sayim_tipi in ('ardisik','toplam')),
  bildirim_tipi text not null check (bildirim_tipi in ('sms','eposta','resmi_yazi','uygulama_ici')),
  sablon_id uuid not null,
  aktif boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint attendance_alert_rules_org_id_unique unique (organization_id, id),
  constraint attendance_alert_rules_sablon_id_fkey
    foreign key (sablon_id) references attendance_alert_templates(id),
  constraint attendance_alert_rules_organization_id_sablon_id_fkey
    foreign key (organization_id, sablon_id) references attendance_alert_templates (organization_id, id),
  constraint attendance_alert_rules_organization_id_location_id_fkey
    foreign key (organization_id, location_id) references locations (organization_id, id)
);

-- Mükerrer kural engeli — coalesce GEREKLİ: NULL'lar unique index'te
-- birbirini ENGELLEMEZ, coalesce olmadan aynı org-genel (location_id=null)
-- kural iki kez açılabilirdi.
create unique index attendance_alert_rules_tekil_idx on attendance_alert_rules (
  organization_id,
  coalesce(location_id, '00000000-0000-0000-0000-000000000000'::uuid),
  bildirim_tipi, esik_gun_sayisi, sayim_tipi
);

create trigger set_updated_at before update on public.attendance_alert_rules
  for each row execute function public.set_updated_at();

revoke all on table public.attendance_alert_rules from public, anon;
grant select on table public.attendance_alert_rules to authenticated;
grant all on table public.attendance_alert_rules to service_role;

-- ════════════════════════════════════════════════════════════════════
-- 4. attendance_alerts [D4, D9, D10] — arşiv/onay kuyruğu satırı. TAM
--    unique `(organization_id, child_id, rule_id, donem)` (D9 — PARTIAL
--    DEĞİL, iptal KALICIDIR). `alici_guardian_id` için bileşik FK YAZILMAZ:
--    `guardians` tablosunda `(organization_id, id)` UNIQUE YOKTUR (grep
--    doğrulandı — yalnız staff_members/child_contacts/classes/children/
--    locations bu unique'e sahip). Org korelasyonu burada uygulama
--    katmanında sağlanır (Faz 2 taraması alıcıyı zaten aynı org'un
--    `child_guardians` satırından seçer); ileride `guardians (organization_
--    id, id)` unique'i eklenirse bu FK tamamlanmalıdır — bu kartın kapsamı
--    DEĞİLDİR. `set_updated_at` trigger'ı BAĞLANMAZ (`updated_at` kolonu
--    yok — kayıt append + durum geçişi, `class_memberships` emsali).
--    `location_id` kolonu EKLENMEZ (Katman B duruşu — lokasyon bağlamı
--    `children.location_id` üzerinden türer; kampüs süzgeci UI işidir).
-- ════════════════════════════════════════════════════════════════════

create table attendance_alerts (
  organization_id uuid not null references organizations(id) on delete cascade,
  id uuid primary key default gen_random_uuid(),
  child_id uuid not null references children(id) on delete cascade,
  rule_id uuid not null,
  donem text not null check (donem ~ '^\d{4}-\d{4}$'),
  tetiklenme_tarihi date not null,
  devamsizlik_gun_sayisi int not null check (devamsizlik_gun_sayisi > 0),
  alici_guardian_id uuid references guardians(id),   -- NULLABLE (D4: alıcı yoksa kayıt YİNE açılır)
  kanal text not null check (kanal in ('sms','eposta','resmi_yazi','uygulama_ici')),
  durum text not null default 'bekliyor' check (durum in ('bekliyor','gonderildi','hata','iptal')),
  test_modu boolean not null default false,
  gonderim_tarihi timestamptz,
  saglayici_yanit text,
  hata_mesaji text,
  belge_path text,                          -- D10: PATH tutulur (URL DEĞİL) — imzalı URL çalışma anında üretilir
  iptal_notu text,
  created_at timestamptz not null default now(),
  -- D9: TAM unique — PARTIAL DEĞİL. İptal KALICIDIR; iptal edilen uyarı
  -- aynı dönemde yeniden AÇILMAZ. Kartın "aynı uyarı iki kez gönderilemez"
  -- kabul kriterinin DB-seviyesi kanıtı.
  constraint attendance_alerts_org_child_rule_donem_key unique (organization_id, child_id, rule_id, donem),
  -- Faz 3 RPC'lerinin/EF'in bileşik doğrulaması için ön-koşul (ileriye
  -- dönük; şu an bu migration'da kullanılmıyor, Faz 3 için rezerve).
  constraint attendance_alerts_org_id_unique unique (organization_id, id),
  constraint attendance_alerts_rule_id_fkey
    foreign key (rule_id) references attendance_alert_rules(id),
  constraint attendance_alerts_organization_id_child_id_fkey
    foreign key (organization_id, child_id) references children (organization_id, id),
  constraint attendance_alerts_organization_id_rule_id_fkey
    foreign key (organization_id, rule_id) references attendance_alert_rules (organization_id, id)
);

create index on attendance_alerts (organization_id, durum);
create index on attendance_alerts (child_id);

revoke all on table public.attendance_alerts from public, anon;
grant select on table public.attendance_alerts to authenticated;
grant all on table public.attendance_alerts to service_role;

-- ════════════════════════════════════════════════════════════════════
-- 5. RLS — üç tablo, YALNIZ SELECT policy'si (INSERT/UPDATE/DELETE
--    policy'si HİÇBİR TABLODA YAZILMAZ — tek yazma yolu Faz 2/3'ün DEFINER
--    fonksiyonları + service_role). Lokasyon koşulu YOK (org-düzeyi
--    yapılandırma; alerts'te kampüs süzgeci UI işidir). Veli/öğretmen dalı
--    YOK — üç tabloda da (D11: veli kendi devamsızlık sayısını mevcut
--    `attendance` veli dalından görür; uyarı kayıtları idari süreçtir).
--    İki anahtarlı `or` bilinçlidir: bugün ikisi de owner/admin ama ayar
--    ekranı (`org.settings`) ile uyarı ekranı (`attendance.alerts`) ileride
--    bağımsız genişleyebilir. Yazım biçimi 20260815120000:332-335 emsali.
-- ════════════════════════════════════════════════════════════════════

alter table attendance_alert_templates enable row level security;
alter table attendance_alert_rules enable row level security;
alter table attendance_alerts enable row level security;

create policy "attendance_alert_templates_staff_select" on attendance_alert_templates
  for select using (
    public.role_can(coalesce(public.current_role(organization_id), ''), 'attendance.alerts')
    or public.role_can(coalesce(public.current_role(organization_id), ''), 'org.settings')
  );

create policy "attendance_alert_rules_staff_select" on attendance_alert_rules
  for select using (
    public.role_can(coalesce(public.current_role(organization_id), ''), 'attendance.alerts')
    or public.role_can(coalesce(public.current_role(organization_id), ''), 'org.settings')
  );

create policy "attendance_alerts_staff_select" on attendance_alerts
  for select using (
    public.role_can(coalesce(public.current_role(organization_id), ''), 'attendance.alerts')
  );

-- ════════════════════════════════════════════════════════════════════
-- 6. role_can yeniden tanımı [D13] — TABAN gövde 20260815130000_g23_bulten_
--    rpc.sql:56-96, 30 mevcut `when` satırı AYNEN korunur, sırası
--    DEĞİŞMEZ. Yeni satır `attendance.alerts` — `bulletin.write`'tan
--    SONRA, `else`'ten ÖNCE eklendi. `attendance.history`/`absence.resolve`
--    YENİDEN KULLANILMAZ/DEĞİŞTİRİLMEZ.
--
--    ⚠ İSTİSNA DURUŞU (BİREBİR korunur, 20260815130000:45-49 AYNEN): bu
--    saf SQL matris fonksiyonuna revoke YAZILMAZ, `security definer`/`set
--    search_path` EKLENMEZ, grant satırı mevcut tanımın birebir aynısıdır
--    (`to authenticated, anon`) — ~44 policy bu fonksiyonu doğrudan çağırır;
--    ÜÇLÜ revoke uygulanırsa policy değerlendirmesi `permission denied`
--    ile çöker.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.role_can(p_role text, p_permission text)
returns boolean
language sql
stable
as $$
  select case p_permission
    when 'org.settings'         then p_role in ('owner','admin')
    when 'org.subscription'     then p_role = 'owner'
    when 'org.privacy'          then p_role = 'owner'
    when 'member.invite'        then p_role in ('owner','admin')
    when 'child.create'         then p_role in ('owner','admin')
    when 'child.view'           then p_role in ('owner','admin','teacher','parent')
    when 'class.manage'         then p_role in ('owner','admin')
    when 'attendance.take'      then p_role in ('owner','admin','teacher')
    when 'attendance.history'   then p_role in ('owner','admin')
    when 'report.write'         then p_role in ('owner','admin','teacher')
    when 'announcement.publish' then p_role in ('owner','admin','teacher')
    when 'fees.manage'          then p_role in ('owner','admin','accounting')
    when 'lottery.manage'       then p_role in ('owner','admin')
    when 'assistant.use'        then p_role in ('owner','admin')
    when 'messages.center'      then p_role in ('owner','admin')
    when 'calendar.manage'      then p_role in ('owner','admin')
    when 'health.manage'        then p_role in ('owner','admin','teacher')
    when 'documents.manage'     then p_role in ('owner','admin','teacher')
    when 'absence.resolve'      then p_role in ('owner','admin','teacher')
    when 'contacts.approve'     then p_role in ('owner','admin')
    when 'staff.manage'         then p_role in ('owner','admin')
    when 'leave.manage'         then p_role in ('owner','admin')
    when 'transport.manage'     then p_role in ('owner','admin')
    when 'expense.manage'       then p_role in ('owner','admin','accounting')
    when 'reminders.use'        then p_role in ('owner','admin','accounting')
    when 'org.admin'            then p_role in ('owner','admin')
    when 'org.staff'            then p_role in ('owner','admin','teacher')
    when 'children.finance'     then p_role in ('owner','admin','accounting')
    when 'locations.manage'     then p_role in ('owner','admin')
    when 'bulletin.write'       then p_role in ('owner','admin','teacher')
    when 'attendance.alerts'    then p_role in ('owner','admin')
    else false
  end;
$$;

grant execute on function public.role_can(text, text) to authenticated, anon;

-- ════════════════════════════════════════════════════════════════════
-- 7. D7 tohumlama — varsayılan şablonlar + kurallar. Sıra ZORUNLU:
--    şablonlar ÖNCE, kurallar SONRA (`rules.sablon_id` NOT NULL).
--    Varsayılan metinler `create_default_alert_config()` fonksiyon
--    gövdesinde TEK yerde tanımlanır; aşağıdaki backfill bloğu AYNI
--    metinleri BİREBİR tekrarlar (iki kopya — SENKRON TUTULMALI: biri
--    değişirse diğeri de AYNI commit'te değişmek ZORUNDA). Kullanılan
--    belirteçler D6'nın kapalı listesindendir: SMS'te [Öğrenci Adı]
--    [Gün Sayısı] [Okul Adı] [Sınıf], resmî yazıda ek olarak [Veli Adı]
--    [Devamsızlık Tarihleri] [Tarih] [Kampüs Adı] [Müdür Adı]. Bu metinler
--    VERİDİR (org tarafından Faz 4'te düzenlenebilir), UI'ya gömülü string
--    DEĞİL — i18n kuralı ihlal edilmez.
-- ════════════════════════════════════════════════════════════════════

-- ════════════════════════════════════════════════════════════════════
-- 7a. create_default_alert_config() — organizations AFTER INSERT trigger'ı
--    (emsal 20260812100000_g20_lokasyon_kolonlar.sql:60-69 AYNEN). Gövde:
--    iki şablonu `on conflict (organization_id, tip) do nothing` ile açar
--    (gerçek kolon-bazlı unique kısıtı — meşru ON CONFLICT hedefi), id'lerini
--    yakalar, iki kuralı `insert … where not exists (…)` guard'ıyla açar
--    (`attendance_alert_rules_tekil_idx` EXPRESSION unique index olduğundan
--    `on conflict` hedefi olarak KULLANILAMAZ — backfill bloğuyla AYNI
--    guard kalıbı, aşağıda 7b). Trigger adı `org_default_alert_config`,
--    mevcut `org_default_location`'dan alfabetik olarak ÖNCE gelir;
--    bağımlılık YOK (kurallar location_id=null), sıra ÖNEMSİZDİR. Grant/
--    revoke bloğu YAZILMAZ (trigger fonksiyonu istisnası — Postgres
--    trigger'ları tetikler, client bir SELECT/RPC ile bu fonksiyonu
--    çağıramaz — 20260814120000_g22_vasi_kurallar.sql:47-52 AYNEN).
-- ════════════════════════════════════════════════════════════════════

create or replace function public.create_default_alert_config()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_sms_id uuid;
  v_resmi_id uuid;
begin
  insert into attendance_alert_templates (organization_id, tip, icerik)
  values (
    new.id, 'sms',
    'Sayın veli, [Öğrenci Adı] adlı öğrencimiz [Gün Sayısı] gün devamsızlık yapmıştır. Bilginize. [Okul Adı]'
  )
  on conflict (organization_id, tip) do nothing
  returning id into v_sms_id;

  if v_sms_id is null then
    select id into v_sms_id from attendance_alert_templates
     where organization_id = new.id and tip = 'sms';
  end if;

  insert into attendance_alert_templates (organization_id, tip, icerik)
  values (
    new.id, 'resmi_yazi',
    E'Sayın [Veli Adı],\n\nVelisi bulunduğunuz [Sınıf] sınıfı öğrencimiz [Öğrenci Adı], [Kampüs Adı] kampüsümüzde [Devamsızlık Tarihleri] tarihlerinde okula devam etmemiştir. Toplam devamsızlık gün sayısı [Gün Sayısı] gündür.\n\nOkul öncesi eğitimin sürekliliği çocuğunuzun gelişimi açısından önem taşımaktadır. Devamsızlığın geçerli bir mazereti varsa okul yönetimine yazılı olarak bildirmenizi rica ederiz.\n\nBilgilerinizi ve gereğini rica ederim.\n\n[Tarih]\n[Müdür Adı]\nOkul Müdürü\n[Okul Adı]'
  )
  on conflict (organization_id, tip) do nothing
  returning id into v_resmi_id;

  if v_resmi_id is null then
    select id into v_resmi_id from attendance_alert_templates
     where organization_id = new.id and tip = 'resmi_yazi';
  end if;

  -- K-7 (Opus incelemesi): `where not exists` guard'ı `attendance_alert_
  -- rules_tekil_idx` EXPRESSION unique index olduğundan `on conflict` hedefi
  -- olarak KULLANILAMAZ (yukarıdaki 7a başlık notu). Eşzamanlı org-insert
  -- yarışında (aynı org için trigger'ın iki eşzamanlı çağrısı — teorik,
  -- Postgres AFTER trigger'ları tek transaction içinde sıralı çalışsa da
  -- ileride farklı bir çağrı yolu eklenirse) bu guard tek başına yarış
  -- koşuluna karşı YETERLİ DEĞİLDİR; son sigorta `attendance_alert_rules_
  -- tekil_idx` UNIQUE index'idir — ikinci satır `23505` ile reddedilir,
  -- sessiz mükerrer kayıt OLUŞMAZ.
  insert into attendance_alert_rules (organization_id, location_id, esik_gun_sayisi, sayim_tipi, bildirim_tipi, sablon_id, aktif)
  select new.id, null, 5, 'toplam', 'sms', v_sms_id, true
  where not exists (
    select 1 from attendance_alert_rules r
    where r.organization_id = new.id and r.location_id is null
      and r.bildirim_tipi = 'sms' and r.esik_gun_sayisi = 5 and r.sayim_tipi = 'toplam'
  );

  -- K-7 (aynı sigorta, ikinci kural için): eşzamanlı yarışta son savunma
  -- yine `attendance_alert_rules_tekil_idx` (23505) UNIQUE index'idir.
  insert into attendance_alert_rules (organization_id, location_id, esik_gun_sayisi, sayim_tipi, bildirim_tipi, sablon_id, aktif)
  select new.id, null, 10, 'toplam', 'resmi_yazi', v_resmi_id, true
  where not exists (
    select 1 from attendance_alert_rules r
    where r.organization_id = new.id and r.location_id is null
      and r.bildirim_tipi = 'resmi_yazi' and r.esik_gun_sayisi = 10 and r.sayim_tipi = 'toplam'
  );

  return new;
end;
$$;

create trigger org_default_alert_config after insert on public.organizations
  for each row execute function public.create_default_alert_config();

-- ════════════════════════════════════════════════════════════════════
-- 7b. Mevcut org'lara backfill — 20260812100000:71-79 savunma-insert
--    kalıbı + 20260815100000:171-199 notice/assert kalıbı. Metinler
--    yukarıdaki trigger fonksiyonunun gövdesiyle BİREBİR aynı (iki kopya
--    senkron tutulmalı uyarısı yukarıda).
-- ════════════════════════════════════════════════════════════════════

do $$
declare
  v_sablon_eklenen int;
  v_sms_kural_eklenen int;
  v_resmi_kural_eklenen int;
  v_org_sayisi int;
begin
  insert into attendance_alert_templates (organization_id, tip, icerik)
  select o.id, t.tip, t.icerik
  from organizations o
  cross join (
    values
      ('sms', 'Sayın veli, [Öğrenci Adı] adlı öğrencimiz [Gün Sayısı] gün devamsızlık yapmıştır. Bilginize. [Okul Adı]'),
      ('resmi_yazi', E'Sayın [Veli Adı],\n\nVelisi bulunduğunuz [Sınıf] sınıfı öğrencimiz [Öğrenci Adı], [Kampüs Adı] kampüsümüzde [Devamsızlık Tarihleri] tarihlerinde okula devam etmemiştir. Toplam devamsızlık gün sayısı [Gün Sayısı] gündür.\n\nOkul öncesi eğitimin sürekliliği çocuğunuzun gelişimi açısından önem taşımaktadır. Devamsızlığın geçerli bir mazereti varsa okul yönetimine yazılı olarak bildirmenizi rica ederiz.\n\nBilgilerinizi ve gereğini rica ederim.\n\n[Tarih]\n[Müdür Adı]\nOkul Müdürü\n[Okul Adı]')
  ) t(tip, icerik)
  on conflict (organization_id, tip) do nothing;
  get diagnostics v_sablon_eklenen = row_count;

  insert into attendance_alert_rules (organization_id, location_id, esik_gun_sayisi, sayim_tipi, bildirim_tipi, sablon_id, aktif)
  select o.id, null, 5, 'toplam', 'sms', t.id, true
  from organizations o
  join attendance_alert_templates t on t.organization_id = o.id and t.tip = 'sms'
  where not exists (
    select 1 from attendance_alert_rules r
    where r.organization_id = o.id and r.location_id is null
      and r.bildirim_tipi = 'sms' and r.esik_gun_sayisi = 5 and r.sayim_tipi = 'toplam'
  );
  get diagnostics v_sms_kural_eklenen = row_count;

  insert into attendance_alert_rules (organization_id, location_id, esik_gun_sayisi, sayim_tipi, bildirim_tipi, sablon_id, aktif)
  select o.id, null, 10, 'toplam', 'resmi_yazi', t.id, true
  from organizations o
  join attendance_alert_templates t on t.organization_id = o.id and t.tip = 'resmi_yazi'
  where not exists (
    select 1 from attendance_alert_rules r
    where r.organization_id = o.id and r.location_id is null
      and r.bildirim_tipi = 'resmi_yazi' and r.esik_gun_sayisi = 10 and r.sayim_tipi = 'toplam'
  );
  -- K-3 (Opus incelemesi): resmi_yazi kural insert'inin sayacı da ayrıca
  -- yakalanır — önceden yalnız sms-kural sayacı raporlanıyordu, yürütme
  -- mantığı DEĞİŞMEDİ (guard'lar/insert'ler aynı), yalnız sayaç/notice.
  get diagnostics v_resmi_kural_eklenen = row_count;

  select count(*) into v_org_sayisi from organizations;

  raise notice 'G24 backfill: % sablon eklendi, % adet 5-gun-sms kural eklendi, % adet 10-gun-resmi_yazi kural eklendi, toplam org sayisi %',
    v_sablon_eklenen, v_sms_kural_eklenen, v_resmi_kural_eklenen, v_org_sayisi;

  if exists (
    select 1 from organizations o
    where not exists (select 1 from attendance_alert_rules r where r.organization_id = o.id)
  ) then
    raise exception 'G24 backfill eksik: varsayilan kurali olmayan en az bir org var';
  end if;
end $$;
