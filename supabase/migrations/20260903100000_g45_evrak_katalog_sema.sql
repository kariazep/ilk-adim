-- G45 Faz 1 Görev 1 — Belge kataloğu (spec K-G45-3, E1, E2, E13).
--
-- GERİ ALMA (rollback):
--   drop trigger if exists org_default_document_catalog on public.organizations;
--   drop function if exists public.create_default_document_catalog();
--   drop table if exists public.document_catalog;
--
-- NEDEN: bugün belge slug listesi DÖRT yerde elle senkron tutuluyor (tablo
-- CHECK'i, set_child_document whitelist'i, Edge Function kopyası, @shared
-- listesi). Katalog bu listeyi org düzeyinde tek doğruluk noktasına indirir ve
-- okulun kendi belge setini (zorunluluk, son tarih, yıllık yenileme, tarama
-- izni) yönetmesini sağlar. child_documents'ın bu tabloya bileşik FK'si Görev
-- 2'de, backfill'den SONRA eklenir (E2/KK2).

create table public.document_catalog (
  organization_id uuid not null references public.organizations(id) on delete cascade,
  doc_type        text not null,
  etiket          text not null,
  kisa_etiket     text not null,
  aciklama        text,
  zorunluluk      text not null default 'zorunlu',
  kosul           text,
  yenileme        text not null default 'tek_seferlik',
  son_tarih_gun   integer not null default 30,
  dosya_izinli    boolean not null default true,
  sistem_turu     boolean not null default false,
  aktif           boolean not null default true,
  sira            integer not null default 0,
  updated_by      uuid references auth.users(id),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  primary key (organization_id, doc_type),
  constraint document_catalog_doc_type_check
    check (doc_type is not null and doc_type ~ '^[a-z0-9-]{3,40}$'),
  constraint document_catalog_zorunluluk_check
    check (zorunluluk is not null and zorunluluk in ('zorunlu', 'kosullu', 'istege_bagli')),
  constraint document_catalog_kosul_check
    check (
      (zorunluluk = 'kosullu' and kosul is not null and kosul in ('ozel_egitim'))
      or (zorunluluk <> 'kosullu' and kosul is null)
    ),
  constraint document_catalog_yenileme_check
    check (yenileme is not null and yenileme in ('tek_seferlik', 'yillik')),
  constraint document_catalog_son_tarih_check
    check (son_tarih_gun >= 0 and son_tarih_gun <= 365),
  constraint document_catalog_etiket_check
    check (length(btrim(etiket)) between 2 and 80),
  constraint document_catalog_kisa_etiket_check
    check (length(btrim(kisa_etiket)) between 2 and 20),
  constraint document_catalog_aciklama_check
    check (aciklama is null or length(aciklama) <= 300)
);

create index document_catalog_org_idx on public.document_catalog (organization_id);

create trigger set_updated_at before update on public.document_catalog
  for each row execute function public.set_updated_at();

-- ── RLS ─────────────────────────────────────────────────────────────
alter table public.document_catalog enable row level security;

-- Literal rol YAZILMAZ (86_g34 assert #12 sayacı 22'de dondurulmuş).
create policy document_catalog_staff_select on public.document_catalog for select
  using (
    organization_id in (select public.current_org_ids())
    and public.role_can(coalesce(public.current_role(organization_id), ''), 'documents.manage')
  );

-- Kör-tarama bekçisi 1/2: 66_mfa_aal_politika.sql assert #11
create policy mfa_aal2_kapisi on public.document_catalog as restrictive to authenticated
  using (
    coalesce((select auth.jwt() ->> 'aal'), 'aal1') = 'aal2'
    or not (select public.mfa_dogrulanmis_faktor_var())
  );

-- Kör-tarama bekçisi 2/2: 90_g38_destek_oturumu.sql assert #53
create trigger destek_yazma_bekci
  before insert or update or delete or truncate on public.document_catalog
  for each statement execute function public.destek_yazma_bekci();

-- ── Grant (G40) ─────────────────────────────────────────────────────
-- Yazma yalnız DEFINER RPC üzerinden (Görev 5); authenticated'a insert/update
-- VERİLMEZ — 95_g40 assert #8'in dokuz kalemlik sabit listesi değişmez.
revoke all on table public.document_catalog from public, anon, authenticated;
grant select on table public.document_catalog to authenticated;
grant select, insert, update, delete on table public.document_catalog to service_role;

-- ── Varsayılan set: tek kaynak, üç tüketici ─────────────────────────
-- Dokuz satırlık liste YALNIZ burada yaşar; trigger de backfill de bu
-- fonksiyonu çağırır. Etiket ve kisa_etiket değerleri bugün koddaki
-- DOCUMENT_TYPE_ETIKETLERI ve DOCUMENT_META sözlüklerinden BİREBİR tohumlanır
-- (E13) — ekrandaki metinler değişmez, yalnız kaynakları koddan veritabanına
-- taşınır.
create or replace function public.create_default_document_catalog_for(p_org uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.document_catalog
    (organization_id, doc_type, etiket, kisa_etiket, aciklama,
     zorunluluk, kosul, yenileme, son_tarih_gun, dosya_izinli, sistem_turu, aktif, sira)
  values
    (p_org, 'acil-durum-formu', 'Acil Durumlarda Başvuru Formu', 'Acil Form',
     'Acil durumlarda başvuru formu ve iletişim bilgileri',
     'zorunlu', null, 'yillik', 30, true, true, true, 10),
    (p_org, 'veli-sozlesmesi', 'Okul Öncesi Veli Sözleşmesi', 'Sözleşme',
     'Okul Öncesi Eğitim Veli Sözleşmesi ıslak imzalı nüshası',
     'zorunlu', null, 'yillik', 30, true, true, true, 20),
    (p_org, 'ogrenci-bilgi-formu', 'Öğrenci Bilgi Formu', 'Öğr. Formu',
     'Detaylı öğrenci gelişim ve bilgi formu',
     'zorunlu', null, 'yillik', 30, true, true, true, 30),
    (p_org, 'asi-karti', 'Çocuk Aşı Kartı', 'Aşı Kartı',
     'Öğrencinin güncel aşı kartı',
     'zorunlu', null, 'tek_seferlik', 30, false, true, true, 40),
    (p_org, 'ram-heyet-raporu', 'RAM Özel Eğitim Değerlendirme Kurulu Raporu', 'RAM Raporu',
     'Kaynaştırma kararı ve BEP için gerekir; kayıt önkoşulu değildir',
     'kosullu', 'ozel_egitim', 'tek_seferlik', 60, false, true, true, 50),
    (p_org, 'kvkk-onayi', 'KVKK Açık Rıza Onayı', 'KVKK',
     'Kişisel Verileri Koruma Kanunu Açık Rıza ve Aydınlatma Metni onayı',
     'zorunlu', null, 'tek_seferlik', 30, true, true, true, 60),
    (p_org, 'anne-foto', 'Anne Vesikalık Fotoğrafı', 'Anne Foto',
     '1 adet anne vesikalık fotoğrafı',
     'istege_bagli', null, 'tek_seferlik', 30, true, true, false, 70),
    (p_org, 'baba-foto', 'Baba Vesikalık Fotoğrafı', 'Baba Foto',
     '1 adet baba vesikalık fotoğrafı',
     'istege_bagli', null, 'tek_seferlik', 30, true, true, false, 80),
    (p_org, 'ucuncu-kisi-teslim', 'Teslim Alacak Kişi Beyanı', '3. Kişi',
     'Öğrenciyi teslim almaya yetkili kişi kimlik ve fotoğraf beyanı',
     'istege_bagli', null, 'tek_seferlik', 30, true, true, false, 90)
  on conflict (organization_id, doc_type) do nothing;
end;
$$;

-- Yalnız-DEFINER-içi saf yardımcı → service_role'den de revoke (dar duruş, G40).
revoke all on function public.create_default_document_catalog_for(uuid)
  from public, anon, authenticated, service_role;

create or replace function public.create_default_document_catalog()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public.create_default_document_catalog_for(new.id);
  return new;
end;
$$;

revoke all on function public.create_default_document_catalog()
  from public, anon, authenticated, service_role;

create trigger org_default_document_catalog
  after insert on public.organizations
  for each row execute function public.create_default_document_catalog();

-- ── Mevcut org'lar için backfill ────────────────────────────────────
-- Trigger yalnız yeni org'ları kapsar; bugünkü kiracılar burada doldurulur.
do $$
declare
  v_org record;
begin
  for v_org in select id from public.organizations loop
    perform public.create_default_document_catalog_for(v_org.id);
  end loop;
end;
$$;
