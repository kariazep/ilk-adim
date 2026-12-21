-- G57 Dalga D Görev D1 (2.1, D1 kararı) — imha kuyruğunun (`purge_queue`)
-- FİİLEN İŞLENMESİ için iki `service_role`-yalnız RPC: `claim_purge_queue`
-- (kuyruktan bir parti çeker, satırları kilitler) + `finalize_purge_batch`
-- (işlenen satırları damgalar + tek özet audit satırı yazar). Kaynak:
-- G26 Bölüm 5 saklama zinciri §6 bulgu #1 / D4 — `purge_departed_children()`
-- (20260820110000) DB satırlarını (children ve ilişkilileri) tam siler ve
-- `purge_queue`'ya storage yollarını KUYRUKLAR, ama kuyruktaki dosyayı
-- STORAGE'DAN fiilen silen bir yol YOKTU (20260820100000_g26_saklama_sema.sql
-- :62-63 "bu migration'da HİÇ İŞLENMEZ" notu) — imha DB'de tamdı, storage'da
-- eksikti. Bu migration o boşluğu KAPATIR (yalnız iki RPC; kuyruğu fiilen
-- işleyen Edge Function `supabase/functions/purge-storage/index.ts`'tir).
--
-- D1 KARARI (tetikleyici — kullanıcı onaylı): YALNIZ yönetici düğmesi
-- (KVKK ayarları, owner/admin). `pg_cron`/`pg_net` İLE ZAMANLANMIŞ/köprülü
-- bir tetikleyici YOKTUR — bu projede DB'den Edge Function'a HTTP köprüsü
-- (`pg_net`/`net.http_post`/`supabase_functions.http_request`) KURULMAZ,
-- emsal: `20260816110000_g24_uyari_tarama.sql:61-66` ("pg_net YOKTUR/KÖPRÜ
-- KURULMAZ ... onaylı akış gönderimi HER ZAMAN yöneticinin tıklamasıyla").
-- Bu iki RPC dışında hiçbir zamanlama nesnesi (`cron.schedule` vb.) AÇILMAZ.
--
-- MÜKERRER KUYRUK SATIRI TOLERANSI: eşzamanlı imha (iki `purge_departed_
-- children()` çağrısı ya da aynı objeye işaret eden iki ayrı kuyruklama)
-- AYNI `(bucket, object_path)` çiftini birden fazla satırla kuyruğa
-- yazabilir. Bu RPC'ler bunu bir hata olarak görmez: `claim_purge_queue`
-- tüm mükerrer satırları AYNEN döner (id'ler farklıdır), yol tekilleştirmesi
-- (aynı yolu iki kez silmemek) çağıran Edge Function'ın işidir (bkz.
-- `purge-storage/index.ts` — bucket'a göre `Set<string>` gruplama).
-- `finalize_purge_batch` mükerrer id'lerin HER İKİSİNİ de `processed_at`
-- ile damgalar — storage nesnesi zaten silindiği için ikinci silme denemesi
-- (varsa) idempotent döner (olmayan nesne hata değildir).
--
-- Emsal: yalnız-service_role EXECUTE duruşu `rate_limit_hit`
-- (20260803150000_rate_limit_fn.sql:41-42) BİREBİR — bu iki RPC de
-- `service_role` DIŞINDA hiçbir role EXECUTE almaz (EF her zaman
-- `serviceClient` ile çağırır; `authenticated`/`anon`'a asla açılmaz).
-- Audit insert kalıbı: `20260812140000_g20_lokasyon_yetki.sql:1281-1282`
-- (`insert into audit_log (organization_id, actor_id, action, entity_type,
-- entity_id, diff) values (...)`). `diff`'te YOL/BUCKET ADI YOK (veri
-- minimizasyonu) — yalnız sayı (silinen/işlenen) ve sabit `kategori`.
--
-- NE YAPMADIĞI (bağlayıcı sınır — bu migration'ın KAPSAMI DIŞI):
--   * `purge_queue` şeması (20260820100000_g26_saklama_sema.sql) DEĞİŞTİRİLMEZ
--     — tabloya yeni policy/grant/kolon EKLENMEZ, `authenticated`'a hâlâ
--     HİÇBİR erişim YOK.
--   * `purge_departed_children()`/`get_retention_summary()` DEĞİŞTİRİLMEZ —
--     yalnız TÜKETİLİR (kuyruk_bekleyen alanı bu RPC'lerin işlediği aynı
--     satırları sayar).
--   * Storage'dan fiilen SİLME burada YAPILMAZ (SQL'den `storage.objects`'e
--     dokunulmaz) — bu Edge Function'ın (`purge-storage`) işidir; bu
--     migration yalnız kuyruğu güvenle PAYLAŞTIRAN/damgalayan iki RPC açar.
--
-- GERİ ALMA:
--   drop function if exists public.claim_purge_queue(uuid, int);
--   drop function if exists public.finalize_purge_batch(uuid, bigint[], int, uuid);

-- ════════════════════════════════════════════════════════════════════
-- 1. claim_purge_queue — bir partiyi kilitleyip döner (satırı DEĞİŞTİRMEZ).
--    `for update skip locked`: eşzamanlı iki çağrı (iki paralel EF çağrısı)
--    AYNI satırı asla ikisi de işlemez — skip locked kilitli satırı atlar,
--    çağıran kendi partisini sıfırdan alır (kayıp/çift-say YOK).
-- ════════════════════════════════════════════════════════════════════

create or replace function public.claim_purge_queue(p_org uuid, p_limit int)
returns table (id bigint, bucket text, object_path text)
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_org is null then
    raise exception 'gecersiz_girdi';
  end if;

  return query
    select pq.id, pq.bucket, pq.object_path
      from purge_queue pq
     where pq.organization_id = p_org and pq.processed_at is null
     order by pq.id
     limit greatest(1, least(coalesce(p_limit, 200), 500))
       for update skip locked;
end;
$$;

revoke all on function public.claim_purge_queue(uuid, int) from public, anon, authenticated;
grant execute on function public.claim_purge_queue(uuid, int) to service_role;

-- ════════════════════════════════════════════════════════════════════
-- 2. finalize_purge_batch — işlenen satırları damgalar + (p_silinen > 0
--    ise) TEK özet audit satırı yazar. `p_ids` boş/null İSE hiçbir şey
--    yapmaz (erken dönüş) — Edge Function `claim_purge_queue` 0 satır
--    döndürdüğünde bu RPC'yi HİÇ çağırmaz, ama savunma derinliği olarak
--    boş/null girdi burada da no-op'tur (audit YAZILMAZ).
-- ════════════════════════════════════════════════════════════════════

create or replace function public.finalize_purge_batch(p_org uuid, p_ids bigint[], p_silinen int, p_actor uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_org is null then
    raise exception 'gecersiz_girdi';
  end if;
  if p_ids is null or array_length(p_ids, 1) is null then
    return;
  end if;

  update purge_queue
     set processed_at = now()
   where id = any(p_ids) and organization_id = p_org and processed_at is null;

  if coalesce(p_silinen, 0) > 0 then
    insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
    values (p_org, p_actor, 'data.deleted', 'purge_queue', null,
            jsonb_build_object('kategori', 'storage', 'silinen', p_silinen,
                                'islenen', coalesce(array_length(p_ids, 1), 0)));
  end if;
end;
$$;

revoke all on function public.finalize_purge_batch(uuid, bigint[], int, uuid) from public, anon, authenticated;
grant execute on function public.finalize_purge_batch(uuid, bigint[], int, uuid) to service_role;
