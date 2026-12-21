-- Dalga 4 (operasyon) Görev 11 — communication_logs (üretim-logu, APPEND-ONLY)
-- şeması + `log_communication` RPC'si. Kaynak: .superpowers/sdd/2026-08-06-
-- dalga-4-operasyon/gorev-11-brief.md (Görev 11 Adım 1) + git show
-- 4ff0a4c:src/types.ts:201-212 (CommunicationLog — İlkadım klonu, uyarlama
-- spec yapı taşı 5) + emsaller: append-only grant kalıbı `media_items`
-- (20260805120000_medya_sema.sql — INSERT/UPDATE/DELETE policy'si/grant'ı
-- authenticated'e HİÇ verilmez), ÜÇ KAPI `send_message`/`save_expense`
-- (20260805104000_mesajlasma_rpc.sql / 20260806180000_gider_sema.sql),
-- teacher-org-geneli SELECT kalıbı `staff_members` (20260806130000_
-- personel_sema.sql).
--
-- Bu görev G11'in (documents/tebligat-modal.tsx) tek tüketicisi — G13
-- (hatırlatma Geçmiş tablosu) ve G14 (resmi yazı logu) AYNI tabloyu/RPC'yi
-- kendi ekranlarından besleyecek (brief "Interfaces/Produces" AYNEN).
--
-- TASARIM KARARI 1 (log_type — KAYNAKTAN SAPMA, kaynak sayımı spec'i yener):
-- kaynağın CommunicationLog.type alanı gönderim KANALIYDI ('SMS'|'Email'|
-- 'Push'). Bizim ürünümüzde HİÇBİR kanal gerçekten göndermiyor (Global
-- Kısıtlar §19 "Sahte gönderim YASAĞI" — SMS/WhatsApp butonları HER YERDE
-- disabled+"Yakında"). `log_type` burada KANAL değil, logu ÜRETEN ekranı
-- ifade eder: 'tebligat' (G11 — Evrak Takibi eksik-belge tebligatı),
-- 'hatirlatma' (G13 — Aidat Hatırlatma Asistanı), 'resmi_yazi' (G14 — Resmi
-- Yazı/Tebligat Kağıdı). Brief'in istediği "3 tür" sayısı BUNDAN türetildi —
-- @shared/communication.ts'teki AYNI yorum.
--
-- TASARIM KARARI 2 (action — 3 GENEL eylem, tüm log_type'lar PAYLAŞIR):
-- 'kopyalandi'/'yazdirildi' — Global Kısıtlar §19'un GERÇEK, sahte-olmayan
-- tek eylemleri (panoya kopyalama, yazdırma/PDF). 'uretildi' — taslak/metin
-- üretildiği an (G13'ün "Geçmiş" tablosunun HER hatırlatma denemesini,
-- kopyalanmasa/yazdırılmasa bile, kaydedebilmesi için ayrılmış — "üretim-logu"
-- terminolojisiyle BİREBİR, design §5 + planın G13 adımının kilitlediği slug,
-- FİX TURU 1 — bkz. gorev-11-report.md). G11 bu üçünden yalnız kopyalandi/
-- yazdirildi'yi KULLANIR (Adım 3) — tebligat-modal.tsx zaten hazır bir taslak
-- gösteriyor, "üretim" ayrı bir kullanıcı eylemi değil.
--
-- TASARIM KARARI 3 (RLS SELECT — owner/admin+teacher org-geneli, staff_
-- members İLE AYNI kalıp, brief AYNEN): tebligat/hatırlatma/resmi-yazı
-- üretimi öğretmenin de yapabileceği bir operasyon (ÜÇ KAPI rol listesiyle
-- SİMETRİK) — bu yüzden görme yetkisi de aynı üç role açık. Veli (guardian)
-- SELECT policy'si HİÇ YOK (bu bir okul-içi işlem kaydı, veli kendi hakkında
-- üretilen bir tebligatın "log"unu görmez — brief'in scope'unda yok).
--
-- TASARIM KARARI 4 (APPEND-ONLY — brief AYNEN "UPDATE/DELETE policy'si ve
-- RPC'si HİÇ açılmaz"): media_items'ın "yalnız grant select" kalıbı BURADA
-- BİR ADIM DAHA KATI uygulanır — media_items en azından service_role'e
-- insert/delete GRANT'ı veriyordu (EF'in yazma yolu için). communication_logs
-- İÇİN service_role'e bile HİÇBİR yazma grant'ı YOK: tek yazma yolu
-- `log_communication` RPC'si (SECURITY DEFINER, migration sahibi olarak
-- tablo üzerinde örtük INSERT hakkına sahip — GRANT'a ihtiyaç duymaz, tıpkı
-- save_expense/send_message'ın authenticated'e hiç INSERT grant'ı vermeden
-- yazabilmesi gibi). Bu bir denetim izi tablosudur — bir kez yazılan satır
-- ASLA değiştirilemez/silinemez (audit_log'un kendisiyle AYNI ilke).
--
-- TASARIM KARARI 5 (target_summary — kişi adı BEKLENMEZ, brief AYNEN): RPC
-- girdi kapısı yalnız uzunluk/boşluk doğrular, İÇERİK denetlemez — çağıran
-- ekranın (tebligat-modal.tsx/G13/G14) KVKK'ya duyarlı bir özet üretmesi
-- (ör. "1 veli — Eksik Evrak Tebligatı") SORUMLULUĞU UI katmanındadır, SQL
-- katmanında yapısal olarak ZORLANAMAZ (serbest metin alanı). Üst sınır 200
-- (üst tasarım belgesinin AÇIK sayısı — FİX TURU 1 düzeltmesi, ilk turda
-- brief bu sayıyı taşımadığından 300 yazılmıştı; design bağlayıcı, bkz.
-- gorev-11-report.md "Fix turu 1").

-- ════════════════════════════════════════════════════════════════════
-- 1. communication_logs tablosu — organization_id İLK kolon.
-- ════════════════════════════════════════════════════════════════════

create table communication_logs (
  organization_id uuid not null references organizations(id) on delete cascade,
  id uuid primary key default gen_random_uuid(),
  log_type text not null check (log_type in ('tebligat', 'hatirlatma', 'resmi_yazi')),
  action text not null check (action in ('uretildi', 'kopyalandi', 'yazdirildi')),
  title text not null check (length(trim(title)) between 1 and 200),
  -- TASARIM KARARI 5 — İÇERİK denetlenmez, yalnız uzunluk/boşluk (üst sınır
  -- 200 — FİX TURU 1, design'ın AÇIK sayısı).
  target_summary text not null check (length(trim(target_summary)) between 1 and 200),
  recipient_count integer not null check (recipient_count >= 0),
  -- FİX TURU 1: `actor_id` → `created_by` — dalganın diğer tüm tablolarıyla
  -- (design'ın kolon adı) AYNI isimlendirme.
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);
-- G13/G14'ün "Geçmiş" listelerinin sorgu deseni (brief AYNEN "index
-- (organization_id, created_at desc)").
create index communication_logs_org_created_idx on communication_logs (organization_id, created_at desc);

-- ════════════════════════════════════════════════════════════════════
-- 2. RLS — SELECT: owner/admin + teacher (TASARIM KARARI 3). UPDATE/DELETE
--    policy'si HİÇ YOK (TASARIM KARARI 4 — append-only).
-- ════════════════════════════════════════════════════════════════════

alter table communication_logs enable row level security;

create policy "communication_logs_admin_select" on communication_logs
  for select using ( coalesce(public.current_role(organization_id), '') in ('owner', 'admin') );

create policy "communication_logs_teacher_select" on communication_logs
  for select using ( coalesce(public.current_role(organization_id), '') = 'teacher' );

-- Yalnız SELECT grant'ı — service_role DAHİL insert/update/delete HİÇ
-- verilmez (TASARIM KARARI 4). Yazma yalnız aşağıdaki SECURITY DEFINER
-- RPC'den geçer (fonksiyon sahibi olarak GRANT'a ihtiyaç duymadan yazar).
grant select on communication_logs to authenticated, service_role;

-- ════════════════════════════════════════════════════════════════════
-- 3. log_communication(p_org, p_type, p_action, p_title, p_target, p_count)
--    returns uuid — ÜÇ KAPI (rol owner/admin/teacher; abonelik; girdi).
--    Audit `communication.logged` (diff: log_type+action — minimal, brief
--    AYNEN).
-- ════════════════════════════════════════════════════════════════════

create or replace function public.log_communication(
  p_org uuid,
  p_type text,
  p_action text,
  p_title text,
  p_target text,
  p_count int
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text := coalesce(public.current_role(p_org), '');
  v_title text := trim(coalesce(p_title, ''));
  v_target text := trim(coalesce(p_target, ''));
  v_log_id uuid;
begin
  -- ÜÇ KAPI 1: Rol — tebligat/hatırlatma/resmi-yazı ÜRETEBİLEN roller
  -- (brief AYNEN "rol owner/admin/teacher"); parent DAHİL diğer hiçbir rol
  -- log YAZAMAZ.
  if v_role not in ('owner', 'admin', 'teacher') then
    raise exception 'yetkisiz';
  end if;

  -- ÜÇ KAPI 2: Abonelik — save_expense/send_message'daki abonelik_yok
  -- bloğunun BİREBİR aynısı.
  if not exists (
    select 1 from subscriptions s
    where s.organization_id = p_org and s.status in ('active', 'trialing')
  ) then
    raise exception 'abonelik_yok';
  end if;

  -- ÜÇ KAPI 3: Girdi — log_type/action sabit listeler (tablo CHECK'i YEDEK
  -- savunma hattı, save_expense kategori kalıbı AYNEN), title/target
  -- uzunluk-boşluk, count negatif OLAMAZ.
  if p_type is null or p_type not in ('tebligat', 'hatirlatma', 'resmi_yazi') then
    raise exception 'gecersiz_girdi';
  end if;
  if p_action is null or p_action not in ('uretildi', 'kopyalandi', 'yazdirildi') then
    raise exception 'gecersiz_girdi';
  end if;
  if v_title = '' or length(v_title) > 200 then
    raise exception 'gecersiz_girdi';
  end if;
  if v_target = '' or length(v_target) > 200 then
    raise exception 'gecersiz_girdi';
  end if;
  if p_count is null or p_count < 0 then
    raise exception 'gecersiz_girdi';
  end if;

  insert into communication_logs (organization_id, log_type, action, title, target_summary, recipient_count, created_by)
  values (p_org, p_type, p_action, v_title, v_target, p_count, auth.uid())
  returning id into v_log_id;

  -- Audit: diff yalnız log_type+action (TASARIM KARARI 5'in devamı — title/
  -- target_summary/recipient_count audit_log'a YAZILMAZ, health_profile.
  -- updated/contact.requested İLE AYNI veri-minimizasyonu ilkesi; brief AYNEN
  -- "diff: log_type+action — minimal").
  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (p_org, auth.uid(), 'communication.logged', 'communication_log', v_log_id,
          jsonb_build_object('log_type', p_type, 'action', p_action));

  return v_log_id;
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- Yetkiler (§7 kuralı: her RPC kendi grant bloğunu taşır).
-- ════════════════════════════════════════════════════════════════════

revoke execute on function public.log_communication(uuid, text, text, text, text, int) from public;
grant execute on function public.log_communication(uuid, text, text, text, text, int) to authenticated, service_role;
