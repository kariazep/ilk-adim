-- G99 Koşu A — Gelir-Gider kalem kataloğu: `finance_items` tablosu (okul düzeyinde
-- gelir/gider kalem kataloğu) + sistem tohumu (61 gider + 23 gelir = 84 kalem)
-- + yeni okul trigger'ı ve mevcut okullar için backfill + `save_finance_item`
-- RPC'si. Kaynak: docs/superpowers/specs/2026-10-01-g99-gelir-gider-muhasebe-
-- design.md §4.1, §4.4, §4.5; plan docs/superpowers/plans/2026-10-01-g99-gelir-
-- gider-muhasebe.md §3 A1.
--
-- Kalıp (taban): 20260903100000_g45_evrak_katalog_sema.sql (tablo, RLS, bekçiler,
-- tohum fonksiyonu, trigger, backfill) ve 20260904120000_g45_katalog_sinirlari.sql
-- (kapı sırası, NULL-tuzağı yorumu, `ozel-N` slug üretimi).
--
-- NEDEN: gider kategorisi bugün kodda 7, gelir kategorisi 4 sabit grupla sınırlı;
-- muhasebeci "elektrik mi, su mu, bina onarımı mı" ayrımını yapamıyor. Grup
-- listeleri kodda (tablo CHECK'leri + @shared/finance) sabit KALIR ve 14 gider /
-- 9 gelir grubuna genişler; ayrıntı düzeyi olan KALEM ise bu tabloda okul
-- düzeyinde yaşar: Milli Eğitim mevzuatına dayalı sistem kalemleri
-- (`sistem_turu = true`; etiket, belge türü ve THP kodu düzenlenebilir, kalem
-- SİLİNMEZ yalnız pasife alınır) + okulun kendi eklediği kalemler (sunucu üretimi
-- `ozel-N` slug'ı, tur başına en fazla 100). `expenses` / `incomes` tablolarının
-- `kalem` kolonu ve bu tabloya bileşik FK'si SONRAKİ migration'da
-- (20261001110000_g99_gelir_gider_kolonlar.sql) eklenir; bu dosya o iki tabloya,
-- depolama kovasına ve mevcut RPC'lere DOKUNMAZ.
--
-- GERİ ALMA (ters sırada). ⚠ 20261001110000_g99_gelir_gider_kolonlar.sql bu
-- tabloya bileşik FK bağlar (expenses_kalem_fkey / incomes_kalem_fkey): ÖNCE o
-- migration geri alınır, sonra aşağıdakiler:
--   drop trigger if exists org_default_finance_items on public.organizations;
--   drop function if exists public.save_finance_item(uuid, jsonb);
--   drop function if exists public.create_default_finance_items();
--   drop function if exists public.create_default_finance_items_for(uuid);
--   drop table if exists public.finance_items;
--
-- ⚠ ACL (G40 grant modeli KAPALI, CLAUDE.md §Kod): üç fonksiyonun HER BİRİ kendi
-- `revoke all on function …` satırını taşır (PostgreSQL her yeni fonksiyona
-- PUBLIC EXECUTE verir). İki yardımcı yalnız-DEFINER-içi olduğundan service_role
-- da dahil revoke edilir (dar duruş); `save_finance_item` istemci ve EF
-- çağrısıdır → authenticated + service_role'e açık grant.

-- ════════════════════════════════════════════════════════════════════
-- 1. finance_items — kalem kataloğu. organization_id İLK kolon (CLAUDE.md §4).
--    Bileşik PK (organization_id, slug): slug okul içinde TEK (gelir ve gider
--    kalemleri aynı ad uzayını paylaşır; tür ayrımı `tur` kolonundadır).
-- ════════════════════════════════════════════════════════════════════

create table public.finance_items (
  organization_id        uuid not null references public.organizations(id) on delete cascade,
  slug                   text not null,
  tur                    text not null,
  grup                   text not null,
  etiket                 text not null,
  aciklama               text,
  varsayilan_belge_turu  text not null default 'fatura',
  thp_kodu               text,
  sistem_turu            boolean not null default false,
  aktif                  boolean not null default true,
  sira                   integer not null default 0,
  updated_by             uuid references auth.users(id),
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now(),
  primary key (organization_id, slug),
  constraint finance_items_slug_check
    check (slug ~ '^[a-z0-9-]{3,40}$'),
  constraint finance_items_tur_check
    check (tur in ('gelir', 'gider')),
  -- Grup kümeleri @shared/finance EXPENSE_CATEGORY_SLUGS (14) ve
  -- INCOME_CATEGORY_SLUGS (9) İLE BİREBİR aynıdır; expenses_category_check /
  -- incomes_category_check (sonraki migration) AYNI iki listeyi taşır.
  constraint finance_items_grup_check
    check (
      (tur = 'gider' and grup in (
        'personel-maas', 'mutfak-gida', 'kirtasiye-egitim', 'fatura-kira',
        'temizlik-hijyen', 'bakim-onarim', 'ulasim-servis', 'saglik-guvenlik',
        'vergi-harc-sigorta', 'finansman-banka', 'demirbas-yatirim',
        'tanitim-danismanlik', 'etkinlik', 'diger'))
      or
      (tur = 'gelir' and grup in (
        'bagis', 'kermes-oab', 'etkinlik', 'meb-destek', 'kira-geliri',
        'sponsorluk', 'finansal-gelir', 'tazminat-iade-satis', 'diger'))
    ),
  constraint finance_items_belge_check
    check (varsayilan_belge_turu in ('fatura', 'makbuz', 'dekont')),
  constraint finance_items_thp_check
    check (thp_kodu is null or thp_kodu ~ '^[0-9]{3}(\.[0-9]{1,3})?$'),
  constraint finance_items_etiket_check
    check (length(btrim(etiket)) between 2 and 80),
  constraint finance_items_aciklama_check
    check (aciklama is null or length(aciklama) <= 300)
);

create index finance_items_org_tur_idx
  on public.finance_items (organization_id, tur, aktif);

create trigger set_updated_at before update on public.finance_items
  for each row execute function public.set_updated_at();

-- ── RLS ─────────────────────────────────────────────────────────────
alter table public.finance_items enable row level security;

-- Literal rol YAZILMAZ (86_g34_roller.sql assert #12 sayacı dondurulmuş):
-- erişim role_can(expense.manage) merkezinden geçer (owner/admin/accounting).
-- Yazma politikası YOK — tek yazma yolu aşağıdaki save_finance_item DEFINER RPC'si.
create policy finance_items_staff_select on public.finance_items for select
  using (
    public.role_can(coalesce(public.current_role(organization_id), ''), 'expense.manage')
  );

-- Kör-tarama bekçisi 1/2: 66_mfa_aal_politika.sql assert #11
create policy mfa_aal2_kapisi on public.finance_items as restrictive to authenticated
  using (
    coalesce((select auth.jwt() ->> 'aal'), 'aal1') = 'aal2'
    or not (select public.mfa_dogrulanmis_faktor_var())
  );

-- Kör-tarama bekçisi 2/2: 90_g38_destek_oturumu.sql assert #53
create trigger destek_yazma_bekci
  before insert or update or delete or truncate on public.finance_items
  for each statement execute function public.destek_yazma_bekci();

-- ── Grant (G40) ─────────────────────────────────────────────────────
-- authenticated YALNIZ okur (satırı RLS daraltır); yazma yalnız DEFINER RPC
-- üzerinden. Kalem silinmez: hiçbir role DELETE (ve TRUNCATE) verilmez.
-- ⚠ service_role de revoke listesindedir: pg_default_acl(postgres, public, r)
-- yeni tabloya service_role'e tam hak (arwdDxtm) verir; "silme hakkı kimseye
-- yok" niyeti yalnız bu satırla tutar, ardından service_role'e yalnız
-- select/insert/update açıkça geri verilir (EF + yönetim işleri için).
revoke all on table public.finance_items from public, anon, authenticated, service_role;
grant select on table public.finance_items to authenticated;
grant select, insert, update on table public.finance_items to service_role;

-- ════════════════════════════════════════════════════════════════════
-- 2. Sistem kalemi tohumu — tek kaynak, iki tüketici (yeni okul trigger'ı ve
--    mevcut okullar için backfill). 61 gider + 23 gelir = 84 satır; hepsi
--    sistem_turu=true, aktif=true; sira = (tur, grup) içi sıra x 10, her grup
--    10'dan başlar. Sütunlar: slug, tur, grup, etiket, aciklama,
--    varsayilan_belge_turu, thp_kodu (Tekdüzen Hesap Planı — YALNIZ ÖNERİ, kalem
--    düzenlemede okulun mali müşaviri değiştirebilir). `aciklama` yalnız kaynak
--    notu gerektiren beş kalemde dolu (bağış üçlüsü, eğitim-öğretim desteği,
--    materyal satışı); diğer 79 kalemde NULL.
--    Aidat, yemek ve servis ücretleri gelir kataloğunda YOKTUR: aidat
--    payments/invoices'tan türer, ayrı bir yazma yolu yoktur.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.create_default_finance_items_for(p_org uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.finance_items
    (organization_id, slug, tur, grup, etiket, aciklama,
     varsayilan_belge_turu, thp_kodu, sistem_turu, aktif, sira)
  values
    -- gider / personel-maas
    (p_org, 'maas-ucret', 'gider', 'personel-maas', 'Maaş ve ücretler', null, 'dekont', '791', true, true, 10),
    (p_org, 'sgk-isveren-primi', 'gider', 'personel-maas', 'SGK işveren primi', null, 'dekont', '791', true, true, 20),
    (p_org, 'kidem-ihbar', 'gider', 'personel-maas', 'Kıdem ve ihbar tazminatı', null, 'dekont', '791', true, true, 30),
    (p_org, 'personel-yemek-yol', 'gider', 'personel-maas', 'Personel yemek ve yol yardımı', null, 'makbuz', '791', true, true, 40),
    (p_org, 'usta-ogretici-ucreti', 'gider', 'personel-maas', 'Usta öğretici / ek ders ücreti', null, 'dekont', '791', true, true, 50),
    (p_org, 'personel-egitimi', 'gider', 'personel-maas', 'Hizmet içi eğitim ve seminer', null, 'fatura', '793', true, true, 60),
    -- gider / mutfak-gida
    (p_org, 'gida-alimi', 'gider', 'mutfak-gida', 'Gıda ve mutfak malzemesi', null, 'fatura', '790', true, true, 10),
    (p_org, 'yemek-hizmeti', 'gider', 'mutfak-gida', 'Yemek / catering hizmeti alımı', null, 'fatura', '793', true, true, 20),
    (p_org, 'icme-suyu', 'gider', 'mutfak-gida', 'İçme suyu', null, 'fatura', '790', true, true, 30),
    (p_org, 'mutfak-sarf', 'gider', 'mutfak-gida', 'Mutfak sarf malzemesi', null, 'fatura', '790', true, true, 40),
    -- gider / kirtasiye-egitim
    (p_org, 'kirtasiye', 'gider', 'kirtasiye-egitim', 'Kırtasiye', null, 'fatura', '790', true, true, 10),
    (p_org, 'egitim-materyali', 'gider', 'kirtasiye-egitim', 'Eğitici oyuncak ve materyal', null, 'fatura', '790', true, true, 20),
    (p_org, 'kitap-yayin', 'gider', 'kirtasiye-egitim', 'Kitap ve yayın', null, 'fatura', '790', true, true, 30),
    (p_org, 'sanat-malzemesi', 'gider', 'kirtasiye-egitim', 'Sanat ve etkinlik sarf malzemesi', null, 'fatura', '790', true, true, 40),
    -- gider / fatura-kira
    (p_org, 'bina-kirasi', 'gider', 'fatura-kira', 'Bina kirası', null, 'dekont', '793', true, true, 10),
    (p_org, 'site-aidati', 'gider', 'fatura-kira', 'Site / apartman aidatı', null, 'makbuz', '794', true, true, 20),
    (p_org, 'elektrik', 'gider', 'fatura-kira', 'Elektrik', null, 'fatura', '793', true, true, 30),
    (p_org, 'dogalgaz-isinma', 'gider', 'fatura-kira', 'Doğalgaz / ısınma', null, 'fatura', '793', true, true, 40),
    (p_org, 'su-faturasi', 'gider', 'fatura-kira', 'Su', null, 'fatura', '793', true, true, 50),
    (p_org, 'internet-telefon', 'gider', 'fatura-kira', 'İnternet ve telefon', null, 'fatura', '793', true, true, 60),
    -- gider / temizlik-hijyen
    (p_org, 'temizlik-malzemesi', 'gider', 'temizlik-hijyen', 'Temizlik malzemesi', null, 'fatura', '790', true, true, 10),
    (p_org, 'temizlik-hizmeti', 'gider', 'temizlik-hijyen', 'Temizlik hizmeti alımı', null, 'fatura', '793', true, true, 20),
    (p_org, 'ilaclama-dezenfeksiyon', 'gider', 'temizlik-hijyen', 'İlaçlama ve dezenfeksiyon', null, 'fatura', '793', true, true, 30),
    (p_org, 'hijyen-sarf', 'gider', 'temizlik-hijyen', 'Hijyen sarf (sabun, havlu, bez)', null, 'fatura', '790', true, true, 40),
    -- gider / bakim-onarim
    (p_org, 'bina-onarim', 'gider', 'bakim-onarim', 'Bina bakım ve küçük onarım', null, 'fatura', '793', true, true, 10),
    (p_org, 'tesisat-onarim', 'gider', 'bakim-onarim', 'Tesisat, elektrik ve ısıtma onarımı', null, 'fatura', '793', true, true, 20),
    (p_org, 'bahce-oyun-alani', 'gider', 'bakim-onarim', 'Bahçe ve oyun alanı bakımı', null, 'fatura', '793', true, true, 30),
    (p_org, 'demirbas-onarim', 'gider', 'bakim-onarim', 'Demirbaş ve cihaz onarımı', null, 'fatura', '793', true, true, 40),
    -- gider / ulasim-servis
    (p_org, 'servis-hizmeti', 'gider', 'ulasim-servis', 'Öğrenci servisi hizmet alımı', null, 'fatura', '793', true, true, 10),
    (p_org, 'yakit', 'gider', 'ulasim-servis', 'Yakıt', null, 'fatura', '790', true, true, 20),
    (p_org, 'arac-bakim-sigorta-mtv', 'gider', 'ulasim-servis', 'Araç bakım, sigorta ve MTV', null, 'fatura', '794', true, true, 30),
    (p_org, 'ulasim-diger', 'gider', 'ulasim-servis', 'Diğer ulaşım (taksi, toplu taşıma)', null, 'makbuz', '793', true, true, 40),
    -- gider / saglik-guvenlik
    (p_org, 'ilk-yardim-malzemesi', 'gider', 'saglik-guvenlik', 'İlk yardım ve sağlık malzemesi', null, 'fatura', '790', true, true, 10),
    (p_org, 'saglik-hizmeti', 'gider', 'saglik-guvenlik', 'Hemşire / sağlık hizmeti alımı', null, 'fatura', '793', true, true, 20),
    (p_org, 'isg-hizmeti', 'gider', 'saglik-guvenlik', 'İş sağlığı ve güvenliği hizmeti', null, 'fatura', '793', true, true, 30),
    (p_org, 'guvenlik-hizmeti', 'gider', 'saglik-guvenlik', 'Güvenlik hizmeti ve kamera', null, 'fatura', '793', true, true, 40),
    (p_org, 'yangin-guvenligi', 'gider', 'saglik-guvenlik', 'Yangın tüpü ve alarm bakımı', null, 'fatura', '793', true, true, 50),
    -- gider / vergi-harc-sigorta
    (p_org, 'vergi-resim-harc', 'gider', 'vergi-harc-sigorta', 'Vergi, resim ve harçlar', null, 'makbuz', '795', true, true, 10),
    (p_org, 'ruhsat-belge-harci', 'gider', 'vergi-harc-sigorta', 'Kurum açma, ruhsat ve belge harçları', null, 'makbuz', '795', true, true, 20),
    (p_org, 'bina-sigortasi', 'gider', 'vergi-harc-sigorta', 'Bina ve işyeri sigortası', null, 'fatura', '794', true, true, 30),
    (p_org, 'ogrenci-ferdi-kaza', 'gider', 'vergi-harc-sigorta', 'Öğrenci ferdi kaza sigortası', null, 'fatura', '794', true, true, 40),
    (p_org, 'sorumluluk-sigortasi', 'gider', 'vergi-harc-sigorta', 'İşveren / mesleki sorumluluk sigortası', null, 'fatura', '794', true, true, 50),
    -- gider / finansman-banka
    (p_org, 'banka-masrafi', 'gider', 'finansman-banka', 'Banka masrafı ve EFT ücreti', null, 'dekont', '797', true, true, 10),
    (p_org, 'pos-komisyonu', 'gider', 'finansman-banka', 'POS ve kart komisyonu', null, 'dekont', '797', true, true, 20),
    (p_org, 'kredi-faizi', 'gider', 'finansman-banka', 'Kredi faizi', null, 'dekont', '797', true, true, 30),
    (p_org, 'gecikme-faizi-ceza', 'gider', 'finansman-banka', 'Gecikme faizi ve ceza', null, 'dekont', '797', true, true, 40),
    -- gider / demirbas-yatirim
    (p_org, 'mobilya-donanim', 'gider', 'demirbas-yatirim', 'Mobilya ve sınıf donanımı', null, 'fatura', '796', true, true, 10),
    (p_org, 'bilgisayar-elektronik', 'gider', 'demirbas-yatirim', 'Bilgisayar ve elektronik', null, 'fatura', '796', true, true, 20),
    (p_org, 'oyun-grubu', 'gider', 'demirbas-yatirim', 'Oyun grubu ve bahçe donanımı', null, 'fatura', '796', true, true, 30),
    (p_org, 'tadilat-buyuk-onarim', 'gider', 'demirbas-yatirim', 'Tadilat ve büyük onarım', null, 'fatura', '796', true, true, 40),
    -- gider / tanitim-danismanlik
    (p_org, 'reklam-tanitim', 'gider', 'tanitim-danismanlik', 'Reklam ve tanıtım', null, 'fatura', '793', true, true, 10),
    (p_org, 'yazilim-abonelik', 'gider', 'tanitim-danismanlik', 'Yazılım ve web abonelikleri', null, 'fatura', '793', true, true, 20),
    (p_org, 'mali-musavirlik', 'gider', 'tanitim-danismanlik', 'Mali müşavirlik', null, 'fatura', '793', true, true, 30),
    (p_org, 'hukuk-danismanligi', 'gider', 'tanitim-danismanlik', 'Hukuk danışmanlığı', null, 'fatura', '793', true, true, 40),
    (p_org, 'noter-posta-kargo', 'gider', 'tanitim-danismanlik', 'Noter, posta ve kargo', null, 'makbuz', '794', true, true, 50),
    -- gider / etkinlik
    (p_org, 'gezi-gideri', 'gider', 'etkinlik', 'Gezi ve ulaşım', null, 'fatura', '793', true, true, 10),
    (p_org, 'kutlama-mezuniyet', 'gider', 'etkinlik', 'Kutlama, mezuniyet ve yıl sonu gösterisi', null, 'fatura', '794', true, true, 20),
    (p_org, 'etkinlik-malzemesi', 'gider', 'etkinlik', 'Etkinlik malzemesi', null, 'fatura', '790', true, true, 30),
    (p_org, 'kiyafet-kostum', 'gider', 'etkinlik', 'Kıyafet ve kostüm', null, 'fatura', '790', true, true, 40),
    -- gider / diger
    (p_org, 'temsil-agirlama', 'gider', 'diger', 'Temsil ve ağırlama', null, 'fatura', '794', true, true, 10),
    (p_org, 'diger-gider', 'gider', 'diger', 'Diğer gider', null, 'fatura', '794', true, true, 20),
    -- gelir / meb-destek
    (p_org, 'egitim-ogretim-destegi', 'gelir', 'meb-destek', 'Eğitim ve öğretim desteği ödemesi', 'Bakanlık ödemesi: Kasım %35, Şubat %35, Haziran %30 (5580 md. 12).', 'dekont', '602', true, true, 10),
    (p_org, 'diger-kamu-destegi', 'gelir', 'meb-destek', 'Diğer kamu destek ve teşvikleri (İŞKUR, KOSGEB)', null, 'dekont', '602', true, true, 20),
    -- gelir / bagis
    (p_org, 'nakdi-bagis', 'gelir', 'bagis', 'Nakdi bağış', 'Veliden bağış adı altında ücret alınamaz (Özel Öğretim Kurumları Yönetmeliği md. 54/b).', 'makbuz', '679', true, true, 10),
    (p_org, 'ayni-bagis', 'gelir', 'bagis', 'Ayni bağış (değer takdiri)', 'Veliden bağış adı altında ücret alınamaz (Özel Öğretim Kurumları Yönetmeliği md. 54/b).', 'makbuz', '679', true, true, 20),
    (p_org, 'sartli-bagis', 'gelir', 'bagis', 'Şartlı bağış', 'Veliden bağış adı altında ücret alınamaz (Özel Öğretim Kurumları Yönetmeliği md. 54/b).', 'makbuz', '679', true, true, 30),
    -- gelir / kermes-oab
    (p_org, 'kermes-geliri', 'gelir', 'kermes-oab', 'Kermes geliri', null, 'makbuz', '649', true, true, 10),
    (p_org, 'oab-katkisi', 'gelir', 'kermes-oab', 'Okul-aile birliği katkısı', null, 'dekont', '649', true, true, 20),
    (p_org, 'kampanya-geliri', 'gelir', 'kermes-oab', 'Kampanya ve bağış toplama etkinliği', null, 'makbuz', '649', true, true, 30),
    -- gelir / etkinlik
    (p_org, 'etkinlik-geliri', 'gelir', 'etkinlik', 'Etkinlik ve gösteri geliri', null, 'makbuz', '649', true, true, 10),
    (p_org, 'yaz-okulu-kulup', 'gelir', 'etkinlik', 'Yaz okulu, kulüp ve atölye geliri', null, 'fatura', '600', true, true, 20),
    (p_org, 'gezi-katilim-payi', 'gelir', 'etkinlik', 'Gezi katılım payı', null, 'makbuz', '649', true, true, 30),
    -- gelir / kira-geliri
    (p_org, 'salon-alan-kiralama', 'gelir', 'kira-geliri', 'Salon ve alan kiralama', null, 'fatura', '649', true, true, 10),
    (p_org, 'kantin-isletme', 'gelir', 'kira-geliri', 'Kantin / büfe işletme geliri', null, 'fatura', '649', true, true, 20),
    -- gelir / sponsorluk
    (p_org, 'sponsorluk-geliri', 'gelir', 'sponsorluk', 'Sponsorluk', null, 'fatura', '649', true, true, 10),
    (p_org, 'reklam-geliri', 'gelir', 'sponsorluk', 'Reklam ve ilan geliri', null, 'fatura', '649', true, true, 20),
    -- gelir / finansal-gelir
    (p_org, 'faiz-geliri', 'gelir', 'finansal-gelir', 'Banka faizi ve nema', null, 'dekont', '642', true, true, 10),
    (p_org, 'kur-farki-geliri', 'gelir', 'finansal-gelir', 'Kur farkı geliri', null, 'dekont', '646', true, true, 20),
    (p_org, 'vade-farki-geliri', 'gelir', 'finansal-gelir', 'Vade ve gecikme farkı', null, 'dekont', '642', true, true, 30),
    -- gelir / tazminat-iade-satis
    (p_org, 'sigorta-tazminati', 'gelir', 'tazminat-iade-satis', 'Sigorta tazminatı', null, 'dekont', '679', true, true, 10),
    (p_org, 'tedarikci-iadesi', 'gelir', 'tazminat-iade-satis', 'Tedarikçi iadesi ve geri ödeme', null, 'dekont', '649', true, true, 20),
    (p_org, 'demirbas-satisi', 'gelir', 'tazminat-iade-satis', 'Demirbaş ve hurda satışı', null, 'fatura', '679', true, true, 30),
    (p_org, 'materyal-satisi', 'gelir', 'tazminat-iade-satis', 'Kıyafet ve materyal satışı', 'Ders kitabı adı altında ücret alınamaz (md. 53/6).', 'fatura', '600', true, true, 40),
    -- gelir / diger
    (p_org, 'diger-gelir', 'gelir', 'diger', 'Diğer gelir', null, 'makbuz', '649', true, true, 10)
  on conflict (organization_id, slug) do nothing;
end;
$$;

-- Yalnız-DEFINER-içi saf yardımcı → service_role'den de revoke (dar duruş, G40).
revoke all on function public.create_default_finance_items_for(uuid)
  from public, anon, authenticated, service_role;

create or replace function public.create_default_finance_items()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public.create_default_finance_items_for(new.id);
  return new;
end;
$$;

revoke all on function public.create_default_finance_items()
  from public, anon, authenticated, service_role;

create trigger org_default_finance_items
  after insert on public.organizations
  for each row execute function public.create_default_finance_items();

-- ── Mevcut okullar için backfill ────────────────────────────────────
-- Trigger yalnız yeni okulları kapsar; bugünkü kiracılar burada doldurulur
-- (`on conflict do nothing` → yeniden koşulsa da çift satır üretmez).
do $$
declare
  v_org record;
begin
  for v_org in select id from public.organizations loop
    perform public.create_default_finance_items_for(v_org.id);
  end loop;
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- 3. save_finance_item — kalem oluştur / düzenle (tek yazma yolu).
--    Kapı sırası: rol (expense.manage) → abonelik → girdi → durum.
--    Hata kodları: yetkisiz · abonelik_yok · gecersiz_girdi · gecersiz_durum.
--    p anahtarları (camelCase): slug?, tur, grup, etiket, aciklama?,
--    varsayilanBelgeTuru (yoksa 'fatura'), thpKodu?, aktif? (yoksa true),
--    sira? (yoksa 0). `slug` yoksa OLUŞTURMA (sunucu `ozel-N` üretir, istemci
--    slug icat edemez); varsa GÜNCELLEME (tam değiştirme: gönderilmeyen alan
--    varsayılana döner). `tur` ve `grup` oluşturmada zorunlu, güncellemede
--    DEĞİŞMEZ (farklı gönderilirse gecersiz_girdi). `sistem_turu` istemciden
--    ASLA okunmaz: oluşturmada false, güncellemede satırdan alınır.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.save_finance_item(p_org uuid, p jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_slug     text;
  v_tur      text;
  v_grup     text;
  v_etiket   text;
  v_aciklama text;
  v_belge    text;
  v_thp      text;
  v_aktif    boolean;
  v_sira     integer;
  v_sistem   boolean := false;
  v_sayi     integer;
  v_n        integer := 1;
  v_satir    record;
begin
  -- KAPI 1: rol.
  if not public.role_can(coalesce(public.current_role(p_org), ''), 'expense.manage') then
    raise exception 'yetkisiz';
  end if;

  -- KAPI 2: abonelik.
  if not exists (
    select 1 from subscriptions s
    where s.organization_id = p_org and s.status in ('active', 'trialing')
  ) then
    raise exception 'abonelik_yok';
  end if;

  -- KAPI 3: girdi. Metinler btrim + boşsa NULL.
  v_slug     := nullif(btrim(p->>'slug'), '');
  v_tur      := nullif(btrim(p->>'tur'), '');
  v_grup     := nullif(btrim(p->>'grup'), '');
  v_etiket   := nullif(btrim(p->>'etiket'), '');
  v_aciklama := nullif(btrim(p->>'aciklama'), '');
  v_belge    := coalesce(nullif(btrim(p->>'varsayilanBelgeTuru'), ''), 'fatura');
  v_thp      := nullif(btrim(p->>'thpKodu'), '');

  -- Cast-sarma: ham jsonb→boolean/integer dönüşümleri tek blokta; ham 22P02 /
  -- 22003 istemciye sızmaz.
  begin
    v_aktif := coalesce((p->>'aktif')::boolean, true);
    v_sira  := coalesce(nullif(p->>'sira', '')::integer, 0);
  exception when invalid_text_representation or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;

  -- NULL-tuzağı (G45 dersi — `x in (...)` NULL'da ihlal SAYMAZ, PL/pgSQL IF'i de
  -- NULL sonucu false gibi yutar): her kontrol AYRICA `is null` ile yazıldı;
  -- aksi halde eksik alan ham not-null / CHECK hatası olarak sızardı.
  if v_etiket is null or char_length(v_etiket) not between 2 and 80 then
    raise exception 'gecersiz_girdi';
  end if;
  if v_aciklama is not null and char_length(v_aciklama) > 300 then
    raise exception 'gecersiz_girdi';
  end if;
  if v_belge is null or v_belge not in ('fatura', 'makbuz', 'dekont') then
    raise exception 'gecersiz_girdi';
  end if;
  if v_thp is not null and v_thp !~ '^[0-9]{3}(\.[0-9]{1,3})?$' then
    raise exception 'gecersiz_girdi';
  end if;
  if v_sira is null or v_sira < 0 or v_sira > 9999 then
    raise exception 'gecersiz_girdi';
  end if;

  if v_slug is null then
    -- OLUŞTURMA: tur ve grup zorunlu; grup, tur'un listesinden olmalı
    -- (finance_items_grup_check ile AYNI kümeler — ham 23514 sızmasın).
    if v_tur is null or v_tur not in ('gelir', 'gider') then
      raise exception 'gecersiz_girdi';
    end if;
    if v_grup is null
       or (v_tur = 'gider' and v_grup not in (
            'personel-maas', 'mutfak-gida', 'kirtasiye-egitim', 'fatura-kira',
            'temizlik-hijyen', 'bakim-onarim', 'ulasim-servis', 'saglik-guvenlik',
            'vergi-harc-sigorta', 'finansman-banka', 'demirbas-yatirim',
            'tanitim-danismanlik', 'etkinlik', 'diger'))
       or (v_tur = 'gelir' and v_grup not in (
            'bagis', 'kermes-oab', 'etkinlik', 'meb-destek', 'kira-geliri',
            'sponsorluk', 'finansal-gelir', 'tazminat-iade-satis', 'diger')) then
      raise exception 'gecersiz_girdi';
    end if;

    -- Okul başına tür başına en fazla 100 okul-özel kalem.
    select count(*) into v_sayi
      from finance_items
     where organization_id = p_org and tur = v_tur and sistem_turu = false;
    if v_sayi >= 100 then
      raise exception 'gecersiz_durum';
    end if;

    -- Sunucu slug üretir (G45 save_document_catalog kalıbı): okulda var
    -- olmayan ilk `ozel-N`. PK (organization_id, slug) olduğundan gelir ve
    -- gider kalemleri aynı sayacı paylaşır — tür ayırmaz.
    loop
      v_slug := 'ozel-' || v_n;
      exit when not exists (
        select 1 from finance_items
        where organization_id = p_org and slug = v_slug
      );
      v_n := v_n + 1;
      if v_n > 200 then
        raise exception 'gecersiz_durum';
      end if;
    end loop;

    insert into finance_items (
      organization_id, slug, tur, grup, etiket, aciklama,
      varsayilan_belge_turu, thp_kodu, sistem_turu, aktif, sira, updated_by
    ) values (
      p_org, v_slug, v_tur, v_grup, v_etiket, v_aciklama,
      v_belge, v_thp, false, v_aktif, v_sira, auth.uid()
    );
  else
    -- GÜNCELLEME: satır okulda var olmalı (var olmayan slug göndererek
    -- sunucu-üretimi slug kuralı atlanamaz). FOR UPDATE ile satır kilidi.
    select * into v_satir from finance_items
     where organization_id = p_org and slug = v_slug
     for update;
    if not found then
      raise exception 'gecersiz_girdi';
    end if;

    -- tur / grup değişmez: gönderilmişse satırdakiyle AYNI olmalı.
    if v_tur is not null and v_tur <> v_satir.tur then
      raise exception 'gecersiz_girdi';
    end if;
    if v_grup is not null and v_grup <> v_satir.grup then
      raise exception 'gecersiz_girdi';
    end if;

    -- tur, grup ve sistem bayrağı satırdan alınır (istemcinin gönderdiği
    -- sistem_turu HİÇ okunmaz).
    v_tur    := v_satir.tur;
    v_grup   := v_satir.grup;
    v_sistem := v_satir.sistem_turu;

    update finance_items
       set etiket = v_etiket,
           aciklama = v_aciklama,
           varsayilan_belge_turu = v_belge,
           thp_kodu = v_thp,
           aktif = v_aktif,
           sira = v_sira,
           updated_by = auth.uid()
     where organization_id = p_org and slug = v_slug;
  end if;

  -- Audit: diff PII/serbest metin taşımaz (etiket, açıklama, THP YAZILMAZ).
  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (p_org, auth.uid(), 'finance_item.saved', 'finance_item', null,
          jsonb_build_object('slug', v_slug, 'tur', v_tur, 'grup', v_grup,
                             'aktif', v_aktif, 'sistem_turu', v_sistem));

  return jsonb_build_object('slug', v_slug);
end;
$$;

revoke all on function public.save_finance_item(uuid, jsonb) from public, anon, authenticated;
grant execute on function public.save_finance_item(uuid, jsonb) to authenticated, service_role;
