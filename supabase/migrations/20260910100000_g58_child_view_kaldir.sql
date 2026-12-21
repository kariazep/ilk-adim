-- G58 3.4 (kullanıcı kararı D3a, 2026-09-10) — ölü `child.view` izni role_can()
-- matrisinden KALDIRILIR. Anahtar 2026-08-08'den beri (G03 Faz 2) tanımlıydı
-- ama hiçbir policy/RPC/`can()` çağrısı OKUMUYOR — G34 F8 notu bunu zaten
-- işaretlemişti (bkz. `20260818130000_g26_maskeleme_log.sql:23`). Çocuk
-- kayıtlarının gerçek erişim kapısı `children_select` RLS policy'sidir; bu
-- anahtar hiçbir zaman o policy'yi ÇAĞIRMADI. Plan: `docs/superpowers/plans/
-- 2026-09-10-g58-islevsel-kucukler.md` §"Görev C1".
--
-- PAYLAŞILAN AYNA: `packages/shared/src/permissions.ts` AYNI commit'te
-- değişir — `child.view` anahtarı ve ona ait G34 (F8) notu satırdan düşer.
-- pgTAP fikstürü `supabase/tests/database/43_role_can.sql` de AYNI commit'te
-- güncellenir (artık `false` bekler — bilinmeyen anahtar fail-closed).
--
-- GERİ ALMA: bu migration'ı geri almak için önceki tanımı — `child.view`
-- anahtarına ait dalın da içinde olduğu, `child.create`'ten hemen sonraki
-- sırayla — `20260908100000_g55_org_audit.sql:65-107` dosya:satırından
-- `create or replace function` ile AYNEN yeniden koş; paylaşılan aynadaki
-- satırı da geri ekle.
--
-- G40 NOTU (grant modeli — CLAUDE.md "(G40, 2026-08-27)"):
--   * `role_can` POLİCY İSTİSNASIDIR (kaynak: `20260908100000_g55_org_audit.
--     sql:41-48`) — bu saf SQL matris fonksiyonuna üçlü revoke YAZILMAZ,
--     gövdeye ekstra bir DEFINER modu ya da arama yolu sabitlemesi
--     EKLENMEZ; grant satırı mevcut tanımın BİREBİR aynısıdır (`to
--     authenticated, anon`) — ~44 policy bu fonksiyonu doğrudan çağırır,
--     üçlü revoke uygulanırsa policy değerlendirmesi `permission denied`
--     ile çöker. `95_g40_grant_paritesi.sql` assert 17 bu anon EXECUTE
--     hakkını ölçer.

-- ════════════════════════════════════════════════════════════════════
-- role_can yeniden tanımı — TABAN gövde 20260908100000_g55_org_audit.
-- sql:65-105, 32 mevcut `when` dalı ve sırası AYNEN korunur. TEK fark:
-- `child.create`'ten hemen sonraki `child.view` dalı ÇIKARILIR (31 dal
-- kalır).
-- ════════════════════════════════════════════════════════════════════

create or replace function public.role_can(p_role text, p_permission text)
returns boolean
language sql
stable
as $$
  select case p_permission
    when 'org.settings'         then p_role in ('owner','admin')
    when 'org.subscription'     then p_role = 'owner'
    when 'org.privacy'          then p_role in ('owner','admin') -- G55 KARAR-019: KVKK yönetimi (rıza/hukuki metin/saklama) admin'e açıldı
    when 'org.audit'            then p_role = 'owner'            -- G55 KARAR-022: denetim izi (get_audit_entries + kısıtlı fatura/tahsilat) YALNIZ owner — denetlenen kişi kendi izini okumamalı
    when 'member.invite'        then p_role in ('owner','admin')
    when 'child.create'         then p_role in ('owner','admin')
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
