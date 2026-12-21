-- G22 Faz 1 — vasi/veli küme değişmezi: her bağlı çocukta TAM BİR birincil
-- (unique index, immediate) + en az bir yasal temsilci (constraint trigger,
-- deferred). Backfill'den (20260814110000) SONRA gelir — damga sırası
-- bunu garantiler, veri önce tutarlı hale getirilir, sonra kural kilitlenir.
-- Kaynak: G22 Faz 1 görev kartı (Opus). İskelet: 20260812160000_g20_son_
-- aktif_kampus.sql (security definer trigger fonksiyonu kalıbı).
--
-- YENİ KALIP GEREKÇESİ (deferred constraint trigger — repoda emsali YOK):
-- satır-bazlı BEFORE trigger, toplu upsert RPC'sinin (Faz 2'nin
-- upsert_child_guardians benzeri akışı) ARA ADIMLARINI kilitlerdi — örn.
-- "eski birincili kapat, yeni birincili aç" iki ayrı UPDATE'in ARASINDA
-- geçici olarak 0 veya 2 birincil görünebilir, BEFORE/immediate bir trigger
-- bunu YANLIŞLIKLA reddederdi. Öte yandan yalnız RPC'nin kendi girdi
-- kapısında doğrulamak (DB kısıtı hiç kurmadan) doğrudan SQL yollarını
-- (postgres rolü, service_role, ileride eklenecek başka bir RPC) KORUMAZDI.
-- `deferrable initially deferred` bir CONSTRAINT TRIGGER, COMMIT anında
-- (veya `set constraints ... immediate` ile açıkça istenirse daha erken)
-- KÜMENİN SON HALİNİ denetleyerek ikisini de çözer: ara adımlar serbest,
-- transaction'ın nihai hali her zaman kurala uymak ZORUNDA.
--
-- UPDATE dalında hem OLD.child_id hem NEW.child_id denetlenir — bir bağ
-- başka bir çocuğa TAŞINIRSA (child_id değişirse) iki tarafın da kümesi
-- etkilenmiş olur (kaynak çocuk birincilsiz/temsilcisiz kalabilir, hedef
-- çocuk ikinci birincile sahip olabilir).
--
-- DÜZELTME TURU 1 (kontrolör ruling'i — brief taslağındaki "child_guardians
-- satır sayısı 0 ise → RETURN" adımı YANLIŞTI, KALDIRILDI): fonksiyon YALNIZ
-- child_guardians'ta gerçekleşen bir DML olayına tepki olarak çağrılır — bir
-- çocuğun HİÇ BAĞI OLMAMASI durumu (bağsız çocuk) bu fonksiyonu zaten hiç
-- TETİKLEMEZ (trigger'ın kendisi ateşlenmez), bu yüzden fonksiyon içinde ayrı
-- bir "0 satır → atla" dalına gerek YOK. Fonksiyon bir child_id için
-- çağrıldıysa, o child_id child_guardians'ta AZ ÖNCE bir satırla ilişkiliydi
-- (OLD veya NEW) — dolayısıyla bağ sayısının bu işlemden SONRA 0'a düşmesi
-- ("bağı VARDI, şimdi YOK") kuralın bizzat ihlalidir, kapsam dışı DEĞİLDİR:
-- bağı olan bir çocuk doğrudan DML ile asla sıfıra indirgenemez (DELETE ile
-- son bağın silinmesi VEYA UPDATE ile son bağın başka çocuğa taşınması —
-- ikisi de `gecersiz_durum`). `count(*) filter (...)` sıfır satır üzerinde de
-- 0 (null DEĞİL) döndüğünden, aşağıdaki tek `v_primary_count = 0 or
-- v_legal_count = 0` denetimi "0 bağ" durumunu da otomatik kapsar — ayrı bir
-- toplam-satır sayımına gerek YOK.
--
-- DÜZELTME TURU 2 (kontrolör ruling'i — write-skew kilidi): fonksiyon artık
-- her çocuk için `pg_advisory_xact_lock(hashtextextended(v_child_id::text,
-- 0))` alıyor (count sorgusundan HEMEN önce) — gerekçe fonksiyon gövdesindeki
-- yorumda (aşağıda).
--
-- Trigger fonksiyonu EXECUTE ile doğrudan ÇAĞRILMAZ (Postgres trigger'ları
-- tetikler, client bir SELECT/RPC ile bu fonksiyonu ÇAĞIRAMAZ) — bu yüzden
-- G09 dersindeki "revoke execute ... from public/anon/authenticated" bloğu
-- BİLİNÇLİ olarak YAZILMADI (protect_last_active_location/create_default_
-- location/set_location_id_default emsalleri AYNEN — hiçbirinde EXECUTE
-- grant/revoke bloğu yok).
--
-- GERİ ALMA (ters sırada):
--   drop trigger if exists check_guardian_invariants_trg on public.child_guardians;
--   drop function if exists public.check_guardian_invariants();
--   drop index if exists public.child_guardians_tek_birincil_idx;

-- ════════════════════════════════════════════════════════════════════
-- 1. Tek-birincil unique index — IMMEDIATE (deferred DEĞİL), her INSERT/
--    UPDATE anında denetlenir. child_id başına en fazla BİR is_primary=true
--    satır.
-- ════════════════════════════════════════════════════════════════════

create unique index child_guardians_tek_birincil_idx
  on child_guardians (child_id) where is_primary;

-- ════════════════════════════════════════════════════════════════════
-- 2. check_guardian_invariants() — SECURITY DEFINER (constraint trigger'lar
--    tetikleyen kullanıcının rolüyle çalışır; DEFINER + search_path sabiti
--    Postgres'in "arama yolu enjeksiyonu" riskini kapatır, mevcut repo
--    kalıbı AYNEN).
-- ════════════════════════════════════════════════════════════════════

create or replace function public.check_guardian_invariants()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_child_ids uuid[];
  v_child_id uuid;
  v_primary_count int;
  v_legal_count int;
begin
  if tg_op = 'DELETE' then
    v_child_ids := array[old.child_id];
  elsif tg_op = 'UPDATE' and old.child_id is distinct from new.child_id then
    -- G22 Faz 2 devir düzeltmesi (Faz 1 re-review — yan kalem 1): SIRALANMIŞ
    -- (least/greatest) — aksi halde iki çocuklu bir UPDATE'te (bağ A→B'ye,
    -- AYNI çağrı içinde başka bir bağ B→A'ya taşınırsa) advisory kilitler
    -- ZIT sırayla alınabilir (bir satır [A,B] kilitlerken diğeri [B,A]
    -- kilitler) — klasik AB-BA deadlock penceresi. Sıralama, AYNI çağrı
    -- içindeki TÜM satırların kilitleri HER ZAMAN aynı (küçükten büyüğe)
    -- sırayla almasını garantiler.
    v_child_ids := array[least(old.child_id, new.child_id), greatest(old.child_id, new.child_id)];
  else
    v_child_ids := array[new.child_id];
  end if;

  foreach v_child_id in array v_child_ids loop
    -- Çocuk satırı hâlâ yoksa (organizasyon/çocuk cascade silmesi sürüyor)
    -- kural ATLANIR — cascade'i kilitlememek için bilinçli bir çıkış
    -- (fail-closed DEĞİL: amaç veriyi korumak değil, cascade'i engellememek).
    continue when not exists (select 1 from children where id = v_child_id);

    -- DÜZELTME TURU 2 (kontrolör ruling'i — yazma-çarpışması/write-skew
    -- kilidi): READ COMMITTED izolasyonda iki eşzamanlı session, AYNI
    -- çocuğun FARKLI bağlarında (ör. biri A bağının, öbürü B bağının
    -- is_legal_representative'ını false yapar) her biri KENDİ COMMIT
    -- anındaki (veya immediate anındaki) denetimi, DİĞERİNİN henüz commit
    -- ETMEMİŞ değişikliğini GÖRMEDEN geçebilir — ikisi de "hâlâ en az bir
    -- temsilci var" sanıp geçer, ama ikisi de commit olunca çocukta SIFIR
    -- temsilci kalır (klasik write skew). Per-child advisory transaction
    -- kilidi bu pencereyi kapatır: aynı child_id için ikinci session, ilkinin
    -- COMMIT/ROLLBACK'ine kadar bu noktada BEKLER, böylece denetim sorgusu
    -- HER ZAMAN diğerinin nihai etkisini görür. G22 Faz 2 devir düzeltmesi
    -- (Faz 1 re-review — yan kalem 2): `hashtextextended(...,0)` anahtar
    -- uzayı upsert_child_with_guardians'ın (Faz 2) advisory kilidiyle
    -- (`hashtext(v_org::text || ':child-limit')`) AYNI 64-bit bigint
    -- uzayında yaşar — "KESİŞMEZ" YANLIŞ bir iddiaydı (düzeltildi). Ayrışma
    -- GARANTİ değil, OLASILIKSALDIR: iki farklı hash fonksiyonu/tuz farklı
    -- girdilerden (çocuk id'si vs. "org-id:child-limit" metni) türediğinden
    -- pratikte çakışma ihtimali ihmal edilebilir düzeydedir (64-bit hash
    -- uzayı), ama matematiksel olarak SIFIR değildir.
    perform pg_advisory_xact_lock(hashtextextended(v_child_id::text, 0));

    select count(*) filter (where is_primary),
           count(*) filter (where is_legal_representative)
      into v_primary_count, v_legal_count
      from child_guardians
     where child_id = v_child_id;

    -- 0 satır kalmışsa ikisi de 0 döner (count filter, null DEĞİL) — bu tek
    -- denetim hem "0 bağ" hem "birincil/temsilci yok" durumunu kapsar
    -- (DÜZELTME TURU 1 — yukarıdaki başlık yorumu).
    if v_primary_count = 0 or v_legal_count = 0 then
      raise exception 'gecersiz_durum';
    end if;
  end loop;

  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- 3. Constraint trigger — DEFERRABLE INITIALLY DEFERRED (COMMIT anında,
--    veya `set constraints check_guardian_invariants_trg immediate;` ile
--    açıkça istenirse daha erken denetlenir).
-- ════════════════════════════════════════════════════════════════════

create constraint trigger check_guardian_invariants_trg
  after insert or update or delete on child_guardians
  deferrable initially deferred
  for each row execute function public.check_guardian_invariants();
