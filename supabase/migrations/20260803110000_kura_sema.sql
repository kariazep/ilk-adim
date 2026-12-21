-- Aşama 12 Görev 4 — Kura şeması: commit-reveal modeli (applications/lotteries/
-- lottery_snapshots/lottery_results/distributions). 20260727225357_lottery.sql'in
-- basit "tek-alanlı seed" tabloları (applications/lottery_draws/lottery_results)
-- HİÇ kod taşımadı — bu migration onları boşluk-assert edip drop+recreate ile
-- §7.2b'nin commit-reveal + snapshot + hash-zinciri modeline BİREBİR taşır.
-- Eski migration dosyasına DOKUNULMAZ (tarihçe); applications ismi AYNI kalır,
-- lottery_draws → lotteries'e taşınır + lottery_snapshots/distributions eklenir.
-- Kaynak: teknik-mimari.md §7.2b (5 tablo bloğu AYNEN), Aşama 12 Görev 4 brief'i.
--
-- Şeffaflık motorunun tasarım vaadi (§7.2b): "aynı girdi + aynı tohum → bit-bit
-- aynı sonuç; kimse — biz dahil — sonucu sonradan değiştiremez ve herkes bunu
-- doğrulayabilir." Karıştırma fonksiyonu ve `lottery_lock_draw` RPC'si BU
-- görevin KAPSAMI DIŞINDA (Görev 5/6) — burada yalnız şema + erişim kurulur.

-- ════════════════════════════════════════════════════════════════════
-- 0. pgcrypto uzantısı — gen_random_bytes()/digest() için (Görev 5/6'nın
--    deterministik karıştırma + hash zinciri buna dayanır; gen_random_uuid()
--    PG13+'ta çekirdek işlev olduğundan bu uzantıya ihtiyaç DUYMAZ ama
--    gen_random_bytes/digest pgcrypto'dan gelir). "if not exists" zaten
--    kuruluysa zararsız.
-- ════════════════════════════════════════════════════════════════════

create extension if not exists pgcrypto;

-- ════════════════════════════════════════════════════════════════════
-- 1. GÜVENLİK AĞI — eski üç tablo BOŞ olmalı (hiç kod taşımadılar, yalnız
--    pgTAP seed verisi migration-test döngüsünde rollback edilir). Herhangi
--    bir ortamda (canlı dahil) bu tablolara gerçek veri girmiş bir dal varsa
--    migration burada DURUR — sessiz veri kaybı YASAK.
--
--    VARSAYIM NETLEŞTİRMESİ (Aşama 12 Görev 14a final triyaj #5, YALNIZ YORUM
--    — SQL davranışı DEĞİŞMEDİ): bu güvenlik ağı, migration'ın Supabase
--    migration ZİNCİRİYLE (`supabase db reset` / `supabase migration up` —
--    önceki migration'ların applications/lottery_draws/lottery_results'ı
--    ZATEN oluşturmuş olduğu bir sırayla) koşacağını VARSAYAR. Bu dosyanın
--    çıplak `psql` ile TEK BAŞINA (zincirin geri kalanı olmadan) kısmi
--    çalıştırılması DESTEKLENMEZ — `select count(*) from applications` o
--    tablo daha hiç yaratılmamışsa "relation does not exist" ile başarısız
--    olur (bu, sessiz veri kaybının ÖNÜNE geçen bir DAHA SIKI hata; güvenlik
--    ağının "hiçbir zaman veri kaybı yok" vaadini BOZMAZ).
-- ════════════════════════════════════════════════════════════════════

do $$
declare
  v_applications int;
  v_lottery_draws int;
  v_lottery_results int;
begin
  select count(*) into v_applications from applications;
  select count(*) into v_lottery_draws from lottery_draws;
  select count(*) into v_lottery_results from lottery_results;

  if v_applications > 0 or v_lottery_draws > 0 or v_lottery_results > 0 then
    raise exception
      'kura semasi degistirilemedi: eski tablolar bos degil (applications=%, lottery_draws=%, lottery_results=%) — veri kaybi riski, migration durduruldu',
      v_applications, v_lottery_draws, v_lottery_results;
  end if;
end;
$$;

drop table if exists lottery_results, lottery_draws, applications cascade;

-- ════════════════════════════════════════════════════════════════════
-- 2. Tablolar (teknik-mimari.md §7.2b AYNEN)
-- ════════════════════════════════════════════════════════════════════

-- Kayıt başvuruları (MVP'de okul personeli girer; halka açık başvuru portalı v1.1+)
create table applications (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  period text not null,                    -- "2027-2028" kayıt dönemi
  child_first_name text not null,
  child_last_name text not null,
  birth_date date not null,
  gender text,                             -- female | male | unspecified
  guardian_name text not null,
  guardian_phone text not null,
  guardian_email text,
  priority_flags jsonb not null default '{}',  -- {"sibling":true,...} — anahtarlar criteria.tiers ile eşleşir
  status text not null
    default 'pending'
    check (status in ('pending','placed','waitlisted','withdrawn','enrolled')),
  child_id uuid references children(id) on delete set null,  -- kesin kayıt sonrası bağ
  note text,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on applications (organization_id, period, status);

-- Kura çekimleri (dönem başına bir veya birden çok tur)
create table lotteries (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  period text not null,
  title text not null,                     -- "2027-2028 Asıl Kura"
  quota int not null check (quota > 0),    -- asil kontenjan
  reserve_count int not null default 10 check (reserve_count >= 0),
  criteria jsonb not null default '{}',    -- {tiers: string[][], tie_note?} — zod şeması packages/shared
  status text not null
    default 'draft'
    check (status in ('draft','drawn','approved')),
  seed_hash text,                          -- commit: kilit anında yazılır ve yayınlanır
  seed text,                               -- reveal: çekilişle AYNI transaction'da, seed_hash'ten SONRA
  result_hash text,                        -- sha256(kanonik sonuç listesi)
  verify_code text unique,                 -- /dogrula/:kod — kişisel veri İÇERMEZ
  locked_at timestamptz,                   -- kilit damgası (commit anı)
  drawn_at timestamptz,                    -- çekiliş damgası (reveal anı)
  approved_at timestamptz,
  minutes_url text,                        -- tutanak PDF'i (Storage: documents — silinmez)
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on lotteries (organization_id, period);

-- Kilitlenen havuzun değiştirilemez kopyası (itiraz kanıtı)
create table lottery_snapshots (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  lottery_id uuid not null references lotteries(id) on delete cascade,
  payload jsonb not null,                  -- kilitlenen başvuruların kanonik listesi (id + ad + bayraklar)
  payload_hash text not null,              -- sha256(kanonik json)
  created_at timestamptz not null default now(),
  unique (lottery_id)
);

-- Kura sonuçları (çekim × başvuru)
create table lottery_results (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  lottery_id uuid not null references lotteries(id) on delete cascade,
  application_id uuid not null references applications(id) on delete cascade,
  outcome text not null check (outcome in ('placed','reserve')),
  rank int not null,                       -- 1'den başlar; asil ve yedek TEK sıra düzleminde
  created_at timestamptz not null default now(),
  unique (lottery_id, application_id),
  unique (lottery_id, rank)                -- aynı sıraya iki başvuru DB seviyesinde imkansız
);
create index on lottery_results (organization_id);

-- Şube dağıtımı koşuları (dengeli sınıf dağıtımı — ŞEMA şimdi, EKRAN/ALGORİTMA v1.1)
create table distributions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  period text not null,
  title text not null,
  criteria jsonb not null default '{}',    -- denge ağırlıkları (cinsiyet, ay-yaş, kardeş kuralı)
  seed text,                               -- deterministik yeniden üretim
  status text not null default 'draft' check (status in ('draft','applied')),
  result jsonb,                            -- [{child_id, class_id}]
  result_hash text,
  applied_at timestamptz,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ════════════════════════════════════════════════════════════════════
-- 3. updated_at trigger'ları (public.set_updated_at() —
--    20260727214711_platform.sql'de tanımlı, yeniden tanımlanmaz).
--    lottery_snapshots + lottery_results'ta updated_at kolonu yok (yalnız
--    created_at) — trigger uygulanmaz.
-- ════════════════════════════════════════════════════════════════════

create trigger set_updated_at before update on public.applications
  for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.lotteries
  for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.distributions
  for each row execute function public.set_updated_at();

-- ════════════════════════════════════════════════════════════════════
-- 4. RLS + policy'ler — beş tablo, YALNIZ SELECT (kura staff modülüdür,
--    §4.3 standart politika — rol-daraltmasız, AND-sarılı DEĞİL). Yazma
--    tamamı SECURITY DEFINER RPC'lerdedir (Görev 6/7, spec §7.2b).
-- ════════════════════════════════════════════════════════════════════

alter table applications enable row level security;
create policy "applications_select" on applications
  for select using (
    organization_id in (select public.current_org_ids())
    and public.current_role(organization_id) in ('owner','admin') );

alter table lotteries enable row level security;
create policy "lotteries_select" on lotteries
  for select using (
    organization_id in (select public.current_org_ids())
    and public.current_role(organization_id) in ('owner','admin') );

alter table lottery_snapshots enable row level security;
create policy "lottery_snapshots_select" on lottery_snapshots
  for select using (
    organization_id in (select public.current_org_ids())
    and public.current_role(organization_id) in ('owner','admin') );

alter table lottery_results enable row level security;
create policy "lottery_results_select" on lottery_results
  for select using (
    organization_id in (select public.current_org_ids())
    and public.current_role(organization_id) in ('owner','admin') );

alter table distributions enable row level security;
create policy "distributions_select" on distributions
  for select using (
    organization_id in (select public.current_org_ids())
    and public.current_role(organization_id) in ('owner','admin') );
-- Yazma policy'si YOK: başvuru CRUD + kilitle-çek (commit-reveal) + onay +
-- kayda dönüştürme + dağıtım koşusu tamamı SECURITY DEFINER RPC (Görev 6/7).

-- ════════════════════════════════════════════════════════════════════
-- 5. Şema/tablo yetkileri — dar grant (Görev 1 dersi: "grant all on ALL
--    TABLES IN SCHEMA public" kalıbı YASAK — şema'daki HER tabloyu/görünümü
--    yeniden kapsar ve dashboard view'ının bilinçli dar grant'ini geriye
--    dönük ezer, bkz. 20260803100000_saglamlastirma.sql §6 notu). Yalnız
--    BU migration'ın beş tablosuna sınırlı; RLS zaten satır bazında kısıtlar.
-- ════════════════════════════════════════════════════════════════════

grant usage on schema public to anon, authenticated, service_role;
grant all on table public.applications, public.lotteries, public.lottery_snapshots,
  public.lottery_results, public.distributions to anon, authenticated, service_role;
