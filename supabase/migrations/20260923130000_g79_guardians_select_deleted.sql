-- G79 B3 (K5, rapor 79 §6 #5 / envanter Rev. 2 B3.5) — `guardians_select`
-- politikasına `deleted_at` süzgeci. Kaynak: docs/superpowers/plans/
-- 2026-09-22-g79-sql-borc.md §0 K5 + "## Dalga A → Sonnet-B" B3.
--
-- SORUN: `guardians_select` (20260808110000_merkez_policyler_a.sql:83-91)
-- `guardians.deleted_at`'e HİÇ bakmıyordu — `soft_delete_guardian`
-- (20260909140000_g57_soft_delete_guardian.sql) satırı FİZİKSEL SİLMEZ,
-- yalnız `deleted_at`'i doldurur; PostgREST/RLS okuması bu satırı HÂLÂ
-- döndürüyordu. İstemci tarafında `deleted_at is null` süzgecini UYGULAYAN
-- yollar vardı (`guardians/api.ts` 3 yer, `summaries/api.ts:209`) ama
-- `attendance/api.ts:292` bu süzgeci UNUTMUŞTU — silinmiş bir veli
-- devamsızlık/iletişim listesine sızabiliyordu.
--
-- KARAR (K5): politikanın gövdesine `deleted_at is null and` eklenir — DB
-- seviyesinde kapatılır. Böylece istemci süzgecini UNUTAN her yol (bugünkü
-- `attendance/api.ts:292` dahil, gelecekteki benzer hatalar da) artık DB'de
-- kapanır. `soft_delete_guardian` ve diğer DEFINER RPC'ler `postgres` rolüyle
-- (bypassrls = t) çalıştığından bu politikaya HİÇ TABİ DEĞİLDİR — davranışları
-- ETKİLENMEZ (ör. `resolve_kvkk_request`, `set_own_consent`). Silinmiş bir
-- velinin kendi portal `user_id = auth.uid()` okuma yolu da bu politikayla
-- kapanır — bu İSTENEN davranıştır (silinmiş veli kendi kaydını PostgREST
-- üzerinden artık GÖRMEMELİDİR).
--
-- KAPSAM DIŞI (bilinçli): `guardians_insert`/`guardians_update`/
-- `guardians_delete` politikalarına DOKUNULMAZ (K5 yalnız SELECT'i hedefler).
-- Fonksiyon YARATILMADI — üçlü revoke/grant GEREKMEZ (CLAUDE.md G40 notu
-- yalnız fonksiyon yaratan migration'ları bağlar).
--
-- GERİ ALMA (20260808110000_merkez_policyler_a.sql:83-91'deki ESKİ gövdeyi
-- AYNEN geri koyar — `deleted_at` koşulu OLMADAN):
--   drop policy "guardians_select" on public.guardians;
--   create policy "guardians_select" on public.guardians
--     for select using (
--       organization_id in (select public.current_org_ids())
--       and ( public.role_can(public.current_role(organization_id), 'org.admin')
--             or user_id = auth.uid()
--             or id in (select cg.guardian_id from child_guardians cg
--                       where cg.child_id in (select public.current_teacher_child_ids())) )
--     );

drop policy "guardians_select" on public.guardians;

create policy "guardians_select" on public.guardians
  for select using (
    deleted_at is null
    and organization_id in (select public.current_org_ids())
    and (
      public.role_can(public.current_role(organization_id), 'org.admin')
      or user_id = auth.uid()
      or id in (select cg.guardian_id from child_guardians cg
                where cg.child_id in (select public.current_teacher_child_ids()))
    )
  );
