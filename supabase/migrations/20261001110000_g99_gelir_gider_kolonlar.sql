-- G99 Koşu A (2/2) — `expenses` ve `incomes` tablolarına kalem + ödeme yöntemi +
-- karşı taraf + kanıt belgesi (üç dosya kolonu) alanları, `category` CHECK
-- genişlemesi (gider 14 / gelir 9 grup), `finance-documents` kovası, `expenses`
-- için kolon düzeyi service_role izni ve save_expense / save_income yeniden
-- tanımı. Kaynak: docs/superpowers/specs/2026-10-01-g99-gelir-gider-muhasebe-
-- design.md §4.2, §4.5, §5 + plan docs/superpowers/plans/2026-10-01-g99-gelir-
-- gider-muhasebe.md A2. Taban gövdeler SATIR SATIR korunur: save_expense →
-- 20260825120000_g30_gider_belge.sql:58-205, save_income →
-- 20260825110000_g30_gelir_sema.sql:112-245; farklar aşağıdaki kararlarda ve
-- gövdelerdeki "G99" yorumlarında.
--
-- SIRA BAĞIMLILIĞI: bileşik FK ve iki RPC `finance_items` tablosuna dayanır
-- (20261001100000_g99_finans_kalem_katalogu.sql, Koşu A migration 1). Damga
-- ondan BÜYÜKTÜR; `supabase db push` sırasında önce o koşar.
--
-- Numaralama notu: gövdelerdeki "TASARIM KARARI N" atıfları TABAN migration'ların
-- (gider_sema, gelir_sema, g30_dekont_sema) kararlarıdır; bu dosyanın kararları
-- "G99 KARAR N" diye anılır.
--
-- G99 KARAR 1 (GRUP KALEMDEN TÜRER): iki RPC `category` anahtarını HİÇ
-- OKUMAZ. Grup, kalemin katalog satırından (`finance_items.grup`) alınır ve
-- `category` kolonuna o yazılır. Eski kategori kapısının YERİNDE (aynı konumda)
-- kalem kapısı durur: açıklama → KALEM → tutar → tarih → belge → ödeme yöntemi
-- → karşı taraf → lokasyon. Kalem ZORUNLUDUR; aynı okulda ve doğru türde
-- (gider / gelir) bir katalog satırına işaret etmelidir. `category` CHECK'leri
-- (gider 14 / gelir 9) kalem tohumunun grup kümeleriyle BİREBİR aynıdır; eski
-- yedi + dört slug listede KALIR (mevcut satırlar ihlal etmez).
--
-- G99 KARAR 2 (PASİF KALEM): pasif kalem YENİ kayıtta reddedilir;
-- düzenlemede yalnız satırın MEVCUT kalemi aynıysa kabul edilir (kalem
-- değişiyorsa pasif olan reddedilir). Okul bir kalemi pasifleştirince geçmiş
-- satırlar düzenlenebilir kalır, yeni giriş ona yapılamaz. Update dalı `file_*`
-- kolonlarına DOKUNMAZ — onları yalnız Koşu B'nin manage-finance-documents
-- Edge Function'ı service-role ile yazar/siler.
--
-- ⚠⚠ G99 KARAR 3 (KOVAYA POLICY YAZILMAMASI BİLİNÇLİDİR — EKSİK DEĞİL):
-- `finance-documents` kovası için `storage.objects` üzerinde authenticated/anon
-- policy'si HİÇ YAZILMAZ. 20260825130000_g30_dekont_sema.sql:13-19 TASARIM
-- KARARI 2 AYNEN: RLS açık + policy yok = kimse erişemez; yükleme imzalı URL,
-- okuma `sign-view` ile ve ikisi de Edge Function'ın service-role istemcisinden
-- geçer. Yol tahminiyle çapraz-kiracı okuma böylece YAPISAL olarak imkânsızdır.
-- SONRAKİ GÖREVLER: buraya "eksik kalmış" sanılan bir policy EKLEMEYİN.
--
-- G99 KARAR 4 (KOLON DÜZEYİ service_role İZNİ): `expenses` için service_role
-- yalnız üç dosya kolonunu (`file_path`, `file_mime`, `file_name`) güncelleyebilir
-- (drivers.photo_path emsali, 20260813100000_g21_sofor_sema.sql:249). Taban
-- ölçümü: `expenses.relacl` service_role için TABLO düzeyinde `arwdDxtm` taşır
-- (Supabase varsayılan hakları; 20260806180000_gider_sema.sql yalnız SELECT
-- istemişti) — tablo düzeyi UPDATE geri alınmadan "yalnız dosya kolonları"
-- niyeti tutmaz. Hiçbir Edge Function `expenses`e yazmaz. `incomes` zaten
-- `grant all` taşır (20260825110000_g30_gelir_sema.sql:102), DOKUNULMAZ.
--
-- G99 KARAR 5 (LOKASYON KAPISI BİÇİMİ): taban gövdelerdeki lokasyon kapısı
-- NOT IN alt-sorgu kalıbıyla yazılmıştı; G57'den beri yeni migration'larda o
-- kalıp YASAK (apps/web/tests/migration-not-in-guard.test.ts, NULL tuzağı).
-- İki RPC'de kapı `not exists (select 1 from public.current_location_ids(p_org)
-- c where c = v_location_id)` biçimine çevrildi (G46 emsali). Davranış
-- EŞDEĞERDİR: yardımcı fonksiyon NULL satır üretmez (pgTAP 123 invariantı).
--
-- G99 KARAR 6 (AUDIT — veri minimizasyonu): diff `kalem` TAŞIR; `counterparty`
-- (serbest metin, gerçek kişi adı olabilir) ve `description` YİNE YAZILMAZ.
--
-- ⚠ ACL — atlanması KRİTİK güvenlik hatası (G27 KRİTİK'in kök nedeni,
-- 20260823100000_g27_medya_anon_revoke.sql:12-19): hosted Supabase'de `create or
-- replace function` yeniden tanımlanan fonksiyona `anon` doğrudan grant'ı basar.
-- Bu yüzden aşağıdaki İKİ yeniden tanımın (save_expense, save_income) HER
-- BİRİNİN hemen ardından üçlü revoke + dar grant bloğu TEKRAR yazılır —
-- kısaltılamaz, atlanamaz.
--
-- GERİ ALMA (ters sırayla; yeni kategorili / kalemli / dosyalı satırlar önce
-- temizlenmezse 4. ve 5. adımlar kısıt ihlaliyle durur):
--   -- 1) save_expense'i 20260825120000_g30_gider_belge.sql:58-205, save_income'ı
--   --    20260825110000_g30_gelir_sema.sql:112-245 gövdesine `create or replace
--   --    function` ile geri yükle; her birinin ardından ACL bloğunu (üçlü revoke
--   --    + grant) TEKRAR bas (:209-212 ve :300-303 satırlarındaki bloklar).
--   -- 2) expenses kolon iznini geri al, tablo düzeyi izni geri ver:
--   revoke update (file_path, file_mime, file_name) on table public.expenses from service_role;
--   grant update on table public.expenses to service_role;
--   -- 3) kovayı sil (içinde nesne varsa önce Storage API ile boşalt):
--   delete from storage.buckets where id = 'finance-documents';
--   -- 4) category CHECK'lerini eski listelere döndür:
--   alter table public.expenses drop constraint expenses_category_check;
--   alter table public.expenses add constraint expenses_category_check
--     check (category in ('mutfak-gida', 'kirtasiye-egitim', 'fatura-kira', 'personel-maas', 'temizlik-hijyen', 'bakim-onarim', 'diger'));
--   alter table public.incomes drop constraint incomes_category_check;
--   alter table public.incomes add constraint incomes_category_check
--     check (category in ('bagis', 'kermes-oab', 'etkinlik', 'diger'));
--   -- 5) yedi kısıt, sonra altı kolon (expenses ve incomes için ayrı ayrı):
--   alter table public.expenses drop constraint expenses_kalem_fkey;
--   alter table public.expenses drop constraint expenses_payment_method_check;
--   alter table public.expenses drop constraint expenses_counterparty_check;
--   alter table public.expenses drop constraint expenses_file_check;
--   alter table public.expenses drop constraint expenses_file_mime_check;
--   alter table public.expenses drop constraint expenses_file_name_check;
--   alter table public.expenses drop constraint expenses_file_path_check;
--   alter table public.expenses drop column kalem, drop column payment_method,
--     drop column counterparty, drop column file_path, drop column file_mime,
--     drop column file_name;
--   alter table public.incomes drop constraint incomes_kalem_fkey;
--   alter table public.incomes drop constraint incomes_payment_method_check;
--   alter table public.incomes drop constraint incomes_counterparty_check;
--   alter table public.incomes drop constraint incomes_file_check;
--   alter table public.incomes drop constraint incomes_file_mime_check;
--   alter table public.incomes drop constraint incomes_file_name_check;
--   alter table public.incomes drop constraint incomes_file_path_check;
--   alter table public.incomes drop column kalem, drop column payment_method,
--     drop column counterparty, drop column file_path, drop column file_mime,
--     drop column file_name;

-- ════════════════════════════════════════════════════════════════════
-- 1. Kolonlar — iki tabloda AYNI altı kolon. Hepsi NULL: geriye dönük
--    doldurma YOK; eski satırlar kalemsiz/dosyasız kalır ve OKUNABİLİR
--    (zorunluluk yalnız RPC kapısındadır, tablo kısıtları `X is null or …`).
-- ════════════════════════════════════════════════════════════════════

alter table public.expenses
  add column kalem text,
  add column payment_method text,
  add column counterparty text,
  add column file_path text,
  add column file_mime text,
  add column file_name text;

alter table public.incomes
  add column kalem text,
  add column payment_method text,
  add column counterparty text,
  add column file_path text,
  add column file_mime text,
  add column file_name text;

-- ════════════════════════════════════════════════════════════════════
-- 2. Kısıtlar — iki tabloda AYNI yedi kısıt. Bileşik FK `on delete` YAZILMAZ
--    (kalem silinmez; finance_items'ta silme hakkı kimseye yok). Dosya yolu
--    `{organization_id}/{expense|income}/{kayıt id}/…` biçiminde ZORUNLUDUR:
--    başka okul önekiyle ya da başka kayda ait yol tabloya GİREMEZ.
-- ════════════════════════════════════════════════════════════════════

alter table public.expenses add constraint expenses_kalem_fkey
  foreign key (organization_id, kalem) references public.finance_items (organization_id, slug);
alter table public.expenses add constraint expenses_payment_method_check
  check (payment_method is null or payment_method in ('cash', 'transfer', 'card'));
alter table public.expenses add constraint expenses_counterparty_check
  check (counterparty is null or char_length(btrim(counterparty)) between 1 and 120);
alter table public.expenses add constraint expenses_file_check
  check (
    (file_path is null and file_mime is null and file_name is null)
    or (file_path is not null and file_mime is not null and file_name is not null)
  );
alter table public.expenses add constraint expenses_file_mime_check
  check (file_mime is null or file_mime in ('application/pdf', 'image/jpeg', 'image/png', 'image/webp'));
alter table public.expenses add constraint expenses_file_name_check
  check (file_name is null or char_length(file_name) between 1 and 120);
alter table public.expenses add constraint expenses_file_path_check
  check (file_path is null or file_path like organization_id::text || '/expense/' || id::text || '/%');

alter table public.incomes add constraint incomes_kalem_fkey
  foreign key (organization_id, kalem) references public.finance_items (organization_id, slug);
alter table public.incomes add constraint incomes_payment_method_check
  check (payment_method is null or payment_method in ('cash', 'transfer', 'card'));
alter table public.incomes add constraint incomes_counterparty_check
  check (counterparty is null or char_length(btrim(counterparty)) between 1 and 120);
alter table public.incomes add constraint incomes_file_check
  check (
    (file_path is null and file_mime is null and file_name is null)
    or (file_path is not null and file_mime is not null and file_name is not null)
  );
alter table public.incomes add constraint incomes_file_mime_check
  check (file_mime is null or file_mime in ('application/pdf', 'image/jpeg', 'image/png', 'image/webp'));
alter table public.incomes add constraint incomes_file_name_check
  check (file_name is null or char_length(file_name) between 1 and 120);
alter table public.incomes add constraint incomes_file_path_check
  check (file_path is null or file_path like organization_id::text || '/income/' || id::text || '/%');

-- ════════════════════════════════════════════════════════════════════
-- 3. category CHECK genişlemesi — kısıt adları korunur (ikisi de yerel
--    veritabanında ölçüldü: expenses_category_check, incomes_category_check).
--    Gider 14 / gelir 9 küme, kalem tohumunun grup kümeleriyle ve
--    @shared/finance listeleriyle BİREBİR aynıdır (G99 KARAR 1).
-- ════════════════════════════════════════════════════════════════════

alter table public.expenses drop constraint expenses_category_check;
alter table public.expenses add constraint expenses_category_check
  check (category in (
    'personel-maas', 'mutfak-gida', 'kirtasiye-egitim', 'fatura-kira',
    'temizlik-hijyen', 'bakim-onarim', 'ulasim-servis', 'saglik-guvenlik',
    'vergi-harc-sigorta', 'finansman-banka', 'demirbas-yatirim',
    'tanitim-danismanlik', 'etkinlik', 'diger'
  ));

alter table public.incomes drop constraint incomes_category_check;
alter table public.incomes add constraint incomes_category_check
  check (category in (
    'bagis', 'kermes-oab', 'etkinlik', 'meb-destek', 'kira-geliri',
    'sponsorluk', 'finansal-gelir', 'tazminat-iade-satis', 'diger'
  ));

-- ════════════════════════════════════════════════════════════════════
-- 4. Kova (10 MB, dört tür: pdf/jpeg/png/webp). Policy YAZILMAZ — TASARIM
--    KARARI 3 (bilinçli, eksik değil).
-- ════════════════════════════════════════════════════════════════════

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('finance-documents', 'finance-documents', false, 10485760,
        array['application/pdf', 'image/jpeg', 'image/png', 'image/webp']);

-- ════════════════════════════════════════════════════════════════════
-- 5. Kolon düzeyi service_role izni — G99 KARAR 4. Önce tablo düzeyi
--    UPDATE geri alınır, sonra yalnız üç dosya kolonu açılır.
-- ════════════════════════════════════════════════════════════════════

revoke update on table public.expenses from service_role;
grant update (file_path, file_mime, file_name) on table public.expenses to service_role;

-- ════════════════════════════════════════════════════════════════════
-- 6. save_expense — TABAN gövde 20260825120000:58-205 SATIR SATIR korunur.
--    İmza DEĞİŞMEZ (p_org uuid, p_expense uuid, p_data jsonb) returns uuid.
--    Farklar: (a) kategori kapısı yerine kalem kapısı + grup türetme
--    (G99 KARAR 1), (b) pasif kalem kuralı insert/update dallarında
--    (G99 KARAR 2), (c) belge kapısından sonra ödeme yöntemi ve karşı
--    taraf kapıları, (d) insert/update listelerine kalem + payment_method +
--    counterparty, (e) lokasyon kapısı biçimi (G99 KARAR 5), (f) audit
--    diff'ine kalem (G99 KARAR 6).
-- ════════════════════════════════════════════════════════════════════

create or replace function public.save_expense(
  p_org uuid,
  p_expense uuid,
  p_data jsonb
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text := coalesce(public.current_role(p_org), '');
  v_description text := trim(coalesce(p_data->>'description', ''));
  -- G99: v_category girdiden OKUNMAZ; kalemin grubundan türetilir (kalem kapısı).
  v_category text;
  v_kalem text := nullif(btrim(coalesce(p_data->>'kalem', '')), '');
  v_payment_method text := nullif(btrim(coalesce(p_data->>'paymentMethod', '')), '');
  v_counterparty text := nullif(btrim(coalesce(p_data->>'counterparty', '')), '');
  v_item_grup text;
  v_item_aktif boolean;
  v_document_type text := p_data->>'documentType';
  v_document_no text := trim(coalesce(p_data->>'documentNo', ''));
  v_amount_raw jsonb := p_data->'amount';
  v_amount numeric(12,2);
  v_expense_date_text text := p_data->>'expenseDate';
  v_expense_date date;
  v_location_id_text text := nullif(trim(coalesce(p_data->>'locationId', '')), '');
  v_location_id uuid;
  v_existing expenses%rowtype;
  v_expense_id uuid;
begin
  -- ÜÇ KAPI 1: Rol — yalnız owner/admin/accounting gider kaydedebilir
  -- (expense.manage, K-A6).
  if not public.role_can(v_role, 'expense.manage') then
    raise exception 'yetkisiz';
  end if;

  -- ÜÇ KAPI 2: Abonelik — send_message/save_service_route'daki abonelik_yok
  -- bloğunun BİREBİR aynısı.
  if not exists (
    select 1 from subscriptions s
    where s.organization_id = p_org and s.status in ('active', 'trialing')
  ) then
    raise exception 'abonelik_yok';
  end if;

  -- ÜÇ KAPI 3: Girdi.
  if v_description = '' or length(v_description) > 200 then
    raise exception 'gecersiz_girdi';
  end if;

  -- G99 — KALEM kapısı (G99 KARAR 1): eski kategori kapısının YERİNDE.
  -- Kalem zorunlu; aynı okulda ve gider türünde bir katalog satırına işaret
  -- etmeli. Grup (v_category) kalemden türer. Pasif kalem kararı insert/update
  -- dalında verilir (G99 KARAR 2).
  if v_kalem is null then
    raise exception 'gecersiz_girdi';
  end if;
  select grup, aktif into v_item_grup, v_item_aktif
    from finance_items
   where organization_id = p_org and slug = v_kalem and tur = 'gider';
  if not found then
    raise exception 'gecersiz_girdi';
  end if;
  v_category := v_item_grup;

  -- amount: ZORUNLU alan — fail-closed simetrik kalıp (TASARIM KARARI 6).
  if v_amount_raw is null or jsonb_typeof(v_amount_raw) <> 'number' then
    raise exception 'gecersiz_girdi';
  end if;
  v_amount := (p_data->>'amount')::numeric(12,2);
  if v_amount <= 0 or v_amount > 999999.99 then
    raise exception 'gecersiz_girdi';
  end if;

  -- expenseDate: ham 22007/22008 hatası sızdırmadan ÖNCE exception bloğu
  -- (record_payment'ın paid_at ayrıştırma kalıbı AYNEN).
  if v_expense_date_text is null then
    raise exception 'gecersiz_girdi';
  end if;
  begin
    v_expense_date := v_expense_date_text::date;
  exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;

  -- G30 Faz 5/A — belge kapısı (K-A2): kolonlar tabloda NULLABLE ama RPC
  -- kapısında ZORUNLU — YENİ kayıt VE düzenlenen ESKİ kayıt belge taşımak
  -- zorunda (save_income'daki iki blokla AYNI). Belge kapısı KAPI 3'ün
  -- SONUNDA — G30 öncesi yazılmış negatif testler (40_expenses #27-#33)
  -- hedefledikleri amount/tarih kapısına ULAŞABİLSİN diye. Erken konumda
  -- hepsi belge kapısında AYNI hata koduyla ölür ve sessizce yanlış
  -- sebeple yeşil kalırdı.
  if v_document_type is null or v_document_type not in ('fatura', 'makbuz', 'dekont') then
    raise exception 'gecersiz_girdi';
  end if;
  if v_document_no = '' or length(v_document_no) > 50 then
    raise exception 'gecersiz_girdi';
  end if;

  -- G99 — ödeme yöntemi ve karşı taraf (ikisi de isteğe bağlı; yalnız doluysa
  -- doğrulanır). Belge kapısından SONRA: yukarıdaki belge kapısı gerekçesinin
  -- AYNISI (önceki kapıları hedefleyen negatif testler yanlış sebeple yeşil
  -- kalmasın). Liste @shared/fees PAYMENT_METHODS ile BİREBİR; tablo CHECK'i
  -- yedek savunma hattıdır.
  if v_payment_method is not null and v_payment_method not in ('cash', 'transfer', 'card') then
    raise exception 'gecersiz_girdi';
  end if;
  if v_counterparty is not null and length(v_counterparty) > 120 then
    raise exception 'gecersiz_girdi';
  end if;

  -- G20 Faz 3a — lokasyon damgası. `locationId` OPSİYONEL: verilmezse null
  -- bırakılır ve `set_location_id_default()` trigger'ı türetir; verilirse
  -- çağıranın erişim kümesinde olmak ZORUNDA.
  if v_location_id_text is not null then
    begin
      v_location_id := v_location_id_text::uuid;
    exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
      raise exception 'gecersiz_girdi';
    end;
  else
    v_location_id := null;
  end if;

  if v_location_id is not null
     and not exists (select 1 from public.current_location_ids(p_org) c where c = v_location_id) then
    raise exception 'yetkisiz';
  end if;

  if p_expense is null then
    -- G99 KARAR 2: YENİ kayıt pasif kalemle açılamaz.
    if not v_item_aktif then
      raise exception 'gecersiz_girdi';
    end if;

    insert into expenses (
      organization_id, description, amount, category, expense_date, location_id,
      document_type, document_no, kalem, payment_method, counterparty
    )
    values (
      p_org, v_description, v_amount, v_category, v_expense_date, v_location_id,
      v_document_type, v_document_no, v_kalem, v_payment_method, v_counterparty
    )
    returning id into v_expense_id;
  else
    -- Update modunda satır org'a ait değilse/silikse gecersiz_girdi — FOR
    -- UPDATE ile satır kilidi (save_service_route emsali AYNEN).
    select * into v_existing from expenses
     where id = p_expense and organization_id = p_org and deleted_at is null
     for update;
    if not found then
      raise exception 'gecersiz_girdi';
    end if;

    -- G99 KARAR 2: pasif kalem yalnız satırın MEVCUT kalemi aynıysa
    -- kabul edilir; kalem değişiyorsa pasif olan reddedilir.
    if not v_item_aktif and v_existing.kalem is distinct from v_kalem then
      raise exception 'gecersiz_girdi';
    end if;

    -- `file_*` kolonlarına DOKUNULMAZ: onları yalnız manage-finance-documents
    -- Edge Function'ı (service-role) yazar/siler.
    update expenses
       set description = v_description,
           amount = v_amount,
           category = v_category,
           expense_date = v_expense_date,
           location_id = coalesce(v_location_id, location_id),
           document_type = v_document_type,
           document_no = v_document_no,
           kalem = v_kalem,
           payment_method = v_payment_method,
           counterparty = v_counterparty
     where id = p_expense and organization_id = p_org;

    v_expense_id := p_expense;
  end if;

  -- Audit (TASARIM KARARI 4 — İSTİSNA): diff amount+category+kalem TAŞIR
  -- (description ve counterparty YİNE YAZILMAZ — G99 KARAR 6).
  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (p_org, auth.uid(), 'expense.saved', 'expense', v_expense_id,
          jsonb_build_object('expense_id', v_expense_id, 'amount', v_amount, 'category', v_category, 'kalem', v_kalem));

  return v_expense_id;
end;
$$;

-- ⚠ ACL — save_expense'in yeniden tanımından HEMEN SONRA üçlü revoke + dar
-- grant TEKRAR basılır (yukarıdaki başlık yorumu, atlanamaz).
revoke all on function public.save_expense(uuid, uuid, jsonb) from public, anon, authenticated;
grant execute on function public.save_expense(uuid, uuid, jsonb) to authenticated, service_role;

-- ════════════════════════════════════════════════════════════════════
-- 7. save_income — TABAN gövde 20260825110000:112-245 SATIR SATIR korunur.
--    İmza DEĞİŞMEZ (p_org uuid, p_income uuid, p_data jsonb) returns uuid.
--    save_expense ile AYNI altı fark (kalem kapısı `tur = 'gelir'` ister).
-- ════════════════════════════════════════════════════════════════════

create or replace function public.save_income(
  p_org uuid,
  p_income uuid,
  p_data jsonb
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text := coalesce(public.current_role(p_org), '');
  v_description text := trim(coalesce(p_data->>'description', ''));
  -- G99: v_category girdiden OKUNMAZ; kalemin grubundan türetilir (kalem kapısı).
  v_category text;
  v_kalem text := nullif(btrim(coalesce(p_data->>'kalem', '')), '');
  v_payment_method text := nullif(btrim(coalesce(p_data->>'paymentMethod', '')), '');
  v_counterparty text := nullif(btrim(coalesce(p_data->>'counterparty', '')), '');
  v_item_grup text;
  v_item_aktif boolean;
  v_amount_raw jsonb := p_data->'amount';
  v_amount numeric(12,2);
  v_income_date_text text := p_data->>'incomeDate';
  v_income_date date;
  v_document_type text := p_data->>'documentType';
  v_document_no text := trim(coalesce(p_data->>'documentNo', ''));
  v_location_id_text text := nullif(trim(coalesce(p_data->>'locationId', '')), '');
  v_location_id uuid;
  v_existing incomes%rowtype;
  v_income_id uuid;
begin
  -- ÜÇ KAPI 1: Rol — expense.manage (owner/admin/accounting, K-A6).
  if not public.role_can(v_role, 'expense.manage') then
    raise exception 'yetkisiz';
  end if;

  -- ÜÇ KAPI 2: Abonelik — save_expense'in abonelik_yok bloğunun BİREBİR aynısı.
  if not exists (
    select 1 from subscriptions s
    where s.organization_id = p_org and s.status in ('active', 'trialing')
  ) then
    raise exception 'abonelik_yok';
  end if;

  -- ÜÇ KAPI 3: Girdi.
  if v_description = '' or length(v_description) > 200 then
    raise exception 'gecersiz_girdi';
  end if;

  -- G99 — KALEM kapısı (G99 KARAR 1): eski kategori kapısının YERİNDE
  -- ('aidat' hâlâ girmez: katalogda aidat kalemi YOKTUR, K-A1). Kalem zorunlu;
  -- aynı okulda ve gelir türünde bir katalog satırına işaret etmeli. Grup
  -- (v_category) kalemden türer. Pasif kalem kararı insert/update dalında
  -- verilir (G99 KARAR 2).
  if v_kalem is null then
    raise exception 'gecersiz_girdi';
  end if;
  select grup, aktif into v_item_grup, v_item_aktif
    from finance_items
   where organization_id = p_org and slug = v_kalem and tur = 'gelir';
  if not found then
    raise exception 'gecersiz_girdi';
  end if;
  v_category := v_item_grup;

  -- amount: ZORUNLU alan — fail-closed simetrik kalıp (hem eksik anahtar hem
  -- JSON açık null aynı dalda yakalanır).
  if v_amount_raw is null or jsonb_typeof(v_amount_raw) <> 'number' then
    raise exception 'gecersiz_girdi';
  end if;
  v_amount := (p_data->>'amount')::numeric(12,2);
  if v_amount <= 0 or v_amount > 999999.99 then
    raise exception 'gecersiz_girdi';
  end if;

  -- incomeDate: ham 22007/22008 hatası sızdırmadan ÖNCE exception bloğu
  -- (record_payment'ın paid_at ayrıştırma kalıbı AYNEN).
  if v_income_date_text is null then
    raise exception 'gecersiz_girdi';
  end if;
  begin
    v_income_date := v_income_date_text::date;
  exception when invalid_text_representation or invalid_datetime_format
            or datetime_field_overflow or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;

  -- Belge alanları (TASARIM KARARI 2 — RPC kapısında ZORUNLU, K-A2). Belge
  -- kapısı KAPI 3'ün SONUNDA — save_expense ikizi İLE AYNI gerekçe: erken
  -- konumda amount/tarih kapılarını hedefleyen negatif testler AYNI hata
  -- koduyla ama YANLIŞ sebeple yeşil kalırdı.
  if v_document_type is null or v_document_type not in ('fatura', 'makbuz', 'dekont') then
    raise exception 'gecersiz_girdi';
  end if;
  if v_document_no = '' or length(v_document_no) > 50 then
    raise exception 'gecersiz_girdi';
  end if;

  -- G99 — ödeme yöntemi ve karşı taraf (ikisi de isteğe bağlı; yalnız doluysa
  -- doğrulanır). Belge kapısından SONRA: save_expense ikizi İLE AYNI gerekçe.
  -- Liste @shared/fees PAYMENT_METHODS ile BİREBİR; tablo CHECK'i yedek
  -- savunma hattıdır.
  if v_payment_method is not null and v_payment_method not in ('cash', 'transfer', 'card') then
    raise exception 'gecersiz_girdi';
  end if;
  if v_counterparty is not null and length(v_counterparty) > 120 then
    raise exception 'gecersiz_girdi';
  end if;

  -- Lokasyon damgası (OPSİYONEL): verilmezse null bırakılır ve
  -- `set_location_id_default()` trigger'ı türetir; verilirse çağıranın
  -- erişim kümesinde olmak ZORUNDA.
  if v_location_id_text is not null then
    begin
      v_location_id := v_location_id_text::uuid;
    exception when invalid_text_representation then
      raise exception 'gecersiz_girdi';
    end;
    if not exists (select 1 from public.current_location_ids(p_org) c where c = v_location_id) then
      raise exception 'yetkisiz';
    end if;
  end if;

  if p_income is null then
    -- G99 KARAR 2: YENİ kayıt pasif kalemle açılamaz.
    if not v_item_aktif then
      raise exception 'gecersiz_girdi';
    end if;

    insert into incomes (organization_id, description, amount, category, income_date,
                         document_type, document_no, location_id,
                         kalem, payment_method, counterparty)
    values (p_org, v_description, v_amount, v_category, v_income_date,
            v_document_type, v_document_no, v_location_id,
            v_kalem, v_payment_method, v_counterparty)
    returning id into v_income_id;
  else
    -- Update modunda satır org'a ait değilse/silikse gecersiz_girdi — FOR
    -- UPDATE ile satır kilidi (save_expense emsali AYNEN). G99 K-G99-2: gelir
    -- düzenleme de arayüzden çağrılacak (G30 K-A4 kalktı; Koşu C).
    select * into v_existing from incomes
     where id = p_income and organization_id = p_org and deleted_at is null
     for update;
    if not found then
      raise exception 'gecersiz_girdi';
    end if;

    -- G99 KARAR 2: pasif kalem yalnız satırın MEVCUT kalemi aynıysa
    -- kabul edilir; kalem değişiyorsa pasif olan reddedilir.
    if not v_item_aktif and v_existing.kalem is distinct from v_kalem then
      raise exception 'gecersiz_girdi';
    end if;

    -- `file_*` kolonlarına DOKUNULMAZ: onları yalnız manage-finance-documents
    -- Edge Function'ı (service-role) yazar/siler.
    update incomes
       set description = v_description,
           amount = v_amount,
           category = v_category,
           income_date = v_income_date,
           document_type = v_document_type,
           document_no = v_document_no,
           location_id = coalesce(v_location_id, location_id),
           kalem = v_kalem,
           payment_method = v_payment_method,
           counterparty = v_counterparty
     where id = p_income and organization_id = p_org;

    v_income_id := p_income;
  end if;

  -- Audit (TASARIM KARARI 4 — İSTİSNA): diff amount+category+kalem TAŞIR
  -- (description, document_no ve counterparty YİNE YAZILMAZ — G99 KARAR 6).
  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (p_org, auth.uid(), 'income.saved', 'income', v_income_id,
          jsonb_build_object('income_id', v_income_id, 'amount', v_amount, 'category', v_category, 'kalem', v_kalem));

  return v_income_id;
end;
$$;

-- ⚠ ACL — save_income'ın yeniden tanımından HEMEN SONRA üçlü revoke + dar
-- grant TEKRAR basılır (yukarıdaki başlık yorumu, atlanamaz).
revoke all on function public.save_income(uuid, uuid, jsonb) from public, anon, authenticated;
grant execute on function public.save_income(uuid, uuid, jsonb) to authenticated, service_role;
