-- Aşama 12 Görev 5 — deterministik kura karıştırma fonksiyonu.
-- Kaynak: teknik-mimari.md §7.2b "Çekiliş algoritması" maddeleri (Fisher–Yates
-- + `stream(i)=sha256(seed‖uint32be(sayac++))` + rejection sampling;
-- `Math.random()`/`order by random()` YASAK), Aşama 12 Görev 5 brief'i
-- (kontrolör netleştirmeleri #1-4).
--
-- Mantıksal ikizi: packages/shared/src/lottery-shuffle.ts (`lotteryShuffle`) —
-- İKİ implementasyon da 3 SABİT VEKTÖRLE bit-bit AYNI çıktıyı vermek ZORUNDA
-- (supabase/tests/database/16_kura_shuffle.sql ve
-- apps/web/tests/shared/lottery-shuffle.test.ts).
--
-- Katmanlama (criteria.tiers) BU fonksiyonun DIŞINDA — Görev 6'nın
-- `lottery_lock_draw` RPC'si her katmanı AYRI AYRI bu fonksiyona verir.
--
-- ════════════════════════════════════════════════════════════════════
-- public.lottery_shuffle(p_ids uuid[], p_seed bytea) returns uuid[]
--
-- Akış (bağlayıcı — §19 karar satırı olmadan değişmez):
--   1. Sayaç c=0'dan başlar; block = digest(p_seed || int4send(c), 'sha256')
--      (32 bayt, pgcrypto). int4send(c) 4 baytlık BIG-ENDIAN gösterimdir
--      (Postgres ağ/ikili sıra düzeni) — TS tarafının uint32be(c)'siyle
--      BİREBİR aynı bayt dizisini üretir (c makul aralıkta — 2^31'i AŞMAZ).
--   2. Bloktan 4'er baytlık uint32'ler SIRAYLA (big-endian, get_byte ile
--      elle birleştirilir — Postgres'in `<<` operatörüne GÜVENİLMEZ,
--      çarpma ile açık ve taşınabilir) tüketilir: blok başına 8 çekiliş
--      (v_offset 0..7). Blok tükenince (v_offset=8) c++ ile yeni blok.
--   3. Fisher–Yates GERİYE doğru — 1-tabanlı Postgres dizisinde
--      `for v_i in reverse v_n..2`: k=v_i, draw(k) 0-tabanlı [0,k-1] döner,
--      1-tabanlı karşılığı v_j_pg=draw(k)+1; p_ids[v_i] ile p_ids[v_j_pg]
--      takas edilir. (TS tarafının 0-tabanlı `for i=n-1..1: j=draw(i+1)`
--      mantığının BİREBİR 1-tabanlı yansıması.)
--   4. draw(k): limit = floor(2^32/k)*k (bigint aritmetik — 2^32 int4 sınırını
--      AŞAR); çekilen değer >= limit ise AT, yeni uint32 çek (rejection
--      sampling, mod-bias YASAK); kabul edilince j = değer mod k.
--
-- IMMUTABLE + STRICT: saf fonksiyon (yalnız girdilerin fonksiyonu, side-effect
-- YOK) — p_ids veya p_seed NULL ise STRICT otomatik NULL döner (ayrı kontrol
-- GEREKMEZ). p_seed'in uzunluğu KONTROL EDİLMEZ (herhangi bytea kabul —
-- determinizm için yeterli; `lottery_lock_draw` RPC'si 32 baytlık
-- gen_random_bytes(32) üretecek olsa da bu fonksiyon genel amaçlı kalır).
-- Boş veya tek elemanlı dizi HİÇ hash üretmeden olduğu gibi (kopyalanarak)
-- döner (v_n<2 erken çıkış).
--
-- Grant: authenticated'a EXECUTE VERİLMEZ (effective_feature/mark_overdue_invoices
-- kalıbı AYNEN — bkz. 20260803105000_effective_features.sql) — yalnız
-- Görev 6/7'nin SECURITY DEFINER RPC'leri (lottery_lock_draw vb.) içinden
-- çağrılır; bu iç çağrı ayrı bir grant'a ihtiyaç DUYMAZ (RPC'ler owner
-- (postgres) sahipliğinde çalışır). Postgres fonksiyonlara varsayılan olarak
-- PUBLIC'e EXECUTE verir — bu yüzden açık `revoke` ŞART.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.lottery_shuffle(p_ids uuid[], p_seed bytea)
returns uuid[]
language plpgsql
immutable
strict
as $$
declare
  v_n int := coalesce(array_length(p_ids, 1), 0);
  v_result uuid[] := p_ids;
  v_counter int := 0;
  v_block bytea;
  v_offset int := 0;   -- sonraki okunacak 4-baytlık ünite (0..7)
  v_i int;
  v_k int;
  v_limit bigint;
  v_value bigint;
  v_j0 bigint;
  v_j_pg int;
  v_tmp uuid;
begin
  if v_n < 2 then
    return v_result;
  end if;

  v_block := digest(p_seed || int4send(v_counter), 'sha256');

  for v_i in reverse v_n..2 loop
    v_k := v_i;
    v_limit := (4294967296::bigint / v_k) * v_k;  -- floor(2^32/k)*k

    loop
      if v_offset = 8 then
        v_counter := v_counter + 1;
        v_block := digest(p_seed || int4send(v_counter), 'sha256');
        v_offset := 0;
      end if;

      v_value :=
          get_byte(v_block, v_offset * 4)::bigint     * 16777216
        + get_byte(v_block, v_offset * 4 + 1)::bigint  * 65536
        + get_byte(v_block, v_offset * 4 + 2)::bigint  * 256
        + get_byte(v_block, v_offset * 4 + 3)::bigint;
      v_offset := v_offset + 1;

      exit when v_value < v_limit;
    end loop;

    v_j0 := v_value % v_k;
    v_j_pg := v_j0::int + 1;

    v_tmp := v_result[v_i];
    v_result[v_i] := v_result[v_j_pg];
    v_result[v_j_pg] := v_tmp;
  end loop;

  return v_result;
end;
$$;

revoke execute on function public.lottery_shuffle(uuid[], bytea) from public, anon, authenticated;
