-- G22 Faz 1 — vasi/veli backfill: mevcut `child_guardians` satırlarını YENİ
-- kuralla (bağı olan her çocukta tam bir birincil + en az bir yasal temsilci)
-- tutarlı hale getirir. İdempotent (WHERE NOT is_legal_representative guard'ı
-- sayesinde tekrar koşulabilir). Kaynak: G22 Faz 1 görev kartı (Opus).
-- İskelet: 20260813110000_g21_sofor_backfill.sql (assert-önce-backfill sırası,
-- "sessiz düzeltme yok" ilkesi).
--
-- Assert'ler backfill'DEN ÖNCE koşar: veri zaten bozuksa (çift birincil veya
-- birincilsiz bağlı çocuk) migration burada anlaşılır bir hatayla DURUR —
-- sessizce "düzeltmeye" ÇALIŞMAZ (hangi bağın "doğru" birincil olduğuna karar
-- vermek insan/iş kararıdır, migration'ın işi DEĞİL).
--
-- GERİ ALMA: bu migration şema DEĞİŞTİRMEZ (yalnız veri günceller) — geri
-- alınacak bir nesne YOK. `is_legal_representative` kolonunun KENDİSİ
-- 20260814100000'in geri alma bloğuyla silinir (bu migration'ı da etkisiz
-- kılar).

-- ════════════════════════════════════════════════════════════════════
-- 1. Assert — çift-birincil çocuk var mı?
-- ════════════════════════════════════════════════════════════════════
do $$
declare
  v_sayi int;
  v_liste text;
begin
  select count(*), string_agg(child_id::text, ', ')
    into v_sayi, v_liste
  from (
    select child_id
    from child_guardians
    group by child_id
    having count(*) filter (where is_primary) > 1
  ) t;

  if v_sayi > 0 then
    raise exception 'G22 backfill: % cocukta BIRDEN FAZLA birincil veli var - once elle duzeltilmeli: %', v_sayi, v_liste;
  end if;
end $$;

-- ════════════════════════════════════════════════════════════════════
-- 2. Assert — bağı olan ama birincilsiz çocuk var mı?
-- ════════════════════════════════════════════════════════════════════
do $$
declare
  v_sayi int;
  v_liste text;
begin
  select count(*), string_agg(child_id::text, ', ')
    into v_sayi, v_liste
  from (
    select child_id
    from child_guardians
    group by child_id
    having count(*) filter (where is_primary) = 0
  ) t;

  if v_sayi > 0 then
    raise exception 'G22 backfill: % cocugun bagi var ama HICBIRI birincil degil - once elle duzeltilmeli: %', v_sayi, v_liste;
  end if;
end $$;

-- ════════════════════════════════════════════════════════════════════
-- 3. Backfill — birincil veli aynı zamanda yasal temsilci sayılır (mevcut
--    ürün varsayımı: birincil bağ zaten fiili vasi/veli konumundadır).
--    4. Sayım raporu (yalnız bilgi amaçlı — kural kapsamı dışı, GET
--    DIAGNOSTICS UPDATE'in HEMEN ardından AYNI blok içinde okunmalı).
-- ════════════════════════════════════════════════════════════════════
do $$
declare
  v_guncellenen int;
  v_toplam_bag int;
  v_bagsiz_cocuk int;
begin
  update child_guardians
     set is_legal_representative = true
   where is_primary = true and not is_legal_representative;
  get diagnostics v_guncellenen = row_count;

  select count(*) into v_toplam_bag from child_guardians;

  select count(*) into v_bagsiz_cocuk
  from children c
  where not exists (select 1 from child_guardians cg where cg.child_id = c.id);

  raise notice 'G22 backfill: % satir guncellendi (is_legal_representative=true), toplam % bag var, % cocugun hic bagi yok',
    v_guncellenen, v_toplam_bag, v_bagsiz_cocuk;
end $$;
