-- G25 Faz 2 — iki aşamalı doğrulama (TOTP 2FA): `mfa_recovery_codes` şeması.
-- Kaynak: docs/plans/25-iki-asamali-dogrulama.md Faz 2 + M2 (kurtarma kodu
-- semantiği — kod tüketilince EF `admin.mfa.deleteFactor` ile TOTP faktörünü
-- siler, "kurtarma ile giriş" = 2FA sıfırlama + zorunlu yeniden kurulum).
--
-- `organization_id` KOLONU BİLİNÇLİ OLARAK YOK: bu AUTH-SEVİYESİ bir tablodur
-- (kullanıcı × faktör ilişkisi, org değil) — `profiles` (20260727214711_
-- platform.sql:25-33, `id uuid primary key references auth.users(id)`, org
-- kolonu yok) İLE AYNI aile. CLAUDE.md §4'ün "her domain tablosunda ilk kolon
-- organization_id" kuralı domain (kiracı-verisi) tabloları için bağlayıcıdır;
-- auth-seviyesi tablolar (`rate_limits`/`idempotency_keys`,
-- 20260803100000_saglamlastirma.sql:124-144) bu kuralın kapsamı DIŞINDADIR —
-- bu tablo o ailenin üçüncü üyesidir: RLS AÇIK + SIFIR client policy, tek
-- erişim yolu service_role.
--
-- Kurtarma kodları DÜZ METİN SAKLANMAZ — yalnız hash (`code_hash`). Hash
-- üretimi bu migration'da YAPILMAZ; Faz 3'ün `manage-mfa` Edge Function'ı
-- `crypto.subtle` ile SHA-256 üretip yazar (kart YAPMA maddesi: "kurtarma
-- kodu üretimini SQL'de yapmak" yasak).
--
-- İskelet emsali: 20260816100000_g24_uyari_sema.sql:1-62 (başlık biçimi +
-- GERİ ALMA bloğu), 20260815100000_g23_sinif_uyelik.sql:69-71 (dar grant
-- üçlüsü), 20260803100000_saglamlastirma.sql:143-145 (rate_limits'in
-- "Policy YOK (bilerek) — client tam kapalı" duruşu, bu tabloda AYNEN).
--
-- Bu migration Faz 3'ün (`manage-mfa` Edge Function) hiçbir nesnesini
-- yazmaz; auth şemasına DOKUNULMAZ (auth.mfa_factors/auth.users salt okunur
-- referans, DDL yok).
--
-- GERİ ALMA:
--   drop table if exists public.mfa_recovery_codes;

-- ════════════════════════════════════════════════════════════════════
-- 1. mfa_recovery_codes — TOTP kurtarma kodları (hash'lenmiş)
-- ════════════════════════════════════════════════════════════════════

create table public.mfa_recovery_codes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  code_hash text not null,
  created_at timestamptz not null default now(),
  used_at timestamptz,
  constraint mfa_recovery_codes_user_hash_key unique (user_id, code_hash)
);
create index mfa_recovery_codes_acik_idx on public.mfa_recovery_codes (user_id) where used_at is null;

-- Default-deny grant üçlüsü — bu tablo istemciye TAMAMEN kapalı olduğu için
-- `authenticated`'a da (yalnız SELECT dahi) grant YOK (idempotency_keys/
-- rate_limits'ten farkı: onlarda da authenticated grant'ı yoktur — AYNI duruş).
revoke all on table public.mfa_recovery_codes from public, anon, authenticated;
grant all on table public.mfa_recovery_codes to service_role;

alter table public.mfa_recovery_codes enable row level security;
-- Policy YOK (bilerek) — istemci tam kapalı, tek erişim yolu Faz 3'ün
-- service_role EF'i (`manage-mfa`). rate_limits/idempotency_keys İLE AYNI duruş.
