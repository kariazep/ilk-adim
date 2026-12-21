-- Aşama 12 Görev 12 — kura tutanağı PDF'inin depolandığı `documents` bucket'ı
-- + storage policy'leri. Kaynak: teknik-mimari.md §7.2b ("minutes_url —
-- Storage: documents — silinmez"), Aşama 12 Görev 12 brief'i (kontrolör
-- netleştirmesi #1). Yol sözleşmesi: {organization_id}/kura-tutanaklari/
-- {lottery_id}.pdf — approve_lottery RPC'sinin (20260803140000_kura_islem_
-- rpc.sql) minutes_url doğrulaması zaten `{organization_id}/` ÖNEKİNİ
-- zorunlu kılıyor, bu bucket o sözleşmeye UYAR.
--
-- YAZMA: yalnız supabase/functions/lottery-report/index.ts (service_role
-- client, RLS'i BİLEREK bypass eder — approve akışından ÖNCE tutanağı üretip
-- storage'a yazar; yeniden üretim `upsert:true` ile idempotent). Bu yüzden
-- INSERT/UPDATE/DELETE storage policy'si HİÇ YOK — child-photos/report-
-- photos'un aksine (oradaki yazma istemci JWT'li supabase-js çağrısıydı),
-- burada YAZAN taraf hiçbir zaman `authenticated` rolünde değil; RLS
-- etkinken bir komut için policy YOKSA o komut herkese kapalıdır (varsayılan
-- ret) — authenticated hiçbir kullanıcı bu bucket'a doğrudan İSTEMCİDEN
-- YAZAMAZ (21_kura_tutanak.sql'de throws_ok ile kanıtlanır).
--
-- SELECT: yalnız o kuranın org'unun owner/admin'i — child-photos SELECT
-- policy'sinin AYNI coalesce fail-closed kalıbı (A7 dersi); teacher/parent
-- istisnası YOK (kura zaten staff-only bir modül, applications/lotteries
-- SELECT policy'leriyle TUTARLI — 20260803110000_kura_sema.sql §4).
insert into storage.buckets (id, name, public)
values ('documents', 'documents', false)
on conflict (id) do nothing;

create policy "documents_select" on storage.objects
  for select using (
    bucket_id = 'documents'
    and coalesce(public.current_role((storage.foldername(name))[1]::uuid), '') in ('owner','admin')
  );
