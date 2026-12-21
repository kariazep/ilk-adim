-- Aşama 14 Görev 1 — plans.ai_daily_limit kolonu (AI asistan günlük istek
-- limiti). Kaynak: docs/superpowers/specs/2026-08-04-ai-asistan-design.md §1
-- (limit KOLON kararı — sayısal limitler max_children/max_staff KOLON
-- desenini izler; boolean plans.features kataloğu kirletilmez; dokümandaki
-- "limit plans.features üzerinden" cümlesi bu karara göre düzeltildi),
-- teknik-mimari.md §8.9 (`assistant:{org_id}` gün limiti, pencere 86400 sn,
-- Aşama 12'nin rate_limits + assertRate DEFINER RPC'si — yeni tablo YOK).
--
-- Değerler HARFİYEN (task-1-brief.md / spec §1): trial=20, pro=100,
-- enterprise=100, starter=null. starter'da `ai` bayrağı zaten kapalı
-- (plans.features), kolon da savunmacı biçimde null (fail-closed — spec
-- §2.2: bayrak açık ama limit tanımsızsa özelliği kapalı say).
--
-- Kapsam DAR: yalnız kolon + seed update. Yeni tablo/RLS/grant DEĞİŞMEZ —
-- plans zaten herkese-okunur bilinçli tasarım (`plans_select` politikası
-- `using (is_active)`, rol/org koşulu taşımaz — Aşama 13 §6.1 notu: plans
-- hassas veri İÇERMEZ, katalog metaverisi); mevcut politika yeni kolonu da
-- otomatik kapsar.

alter table plans add column ai_daily_limit int;

comment on column plans.ai_daily_limit is
  'AI asistan günlük istek limiti (assistant:{org_id} rate_limits penceresi, 86400 sn — teknik-mimari.md §8.9). NULL = özellik kapalı say (fail-closed) — ai bayrağı açık olsa bile limit tanımsızsa istek reddedilir (spec §2.2).';

update plans set ai_daily_limit = 20 where code = 'trial';
update plans set ai_daily_limit = 100 where code = 'pro';
update plans set ai_daily_limit = 100 where code = 'enterprise';
-- starter: sütun varsayılanı NULL zaten geçerli — ai bayrağı kapalı,
-- kolon da fail-closed null kalır (açık update yok, kasıtlı).
