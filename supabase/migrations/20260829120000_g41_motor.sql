-- G41 Görev 4 (docs/superpowers/specs/2026-08-27-kura-v2-design.md §5, §5.0,
-- §5.1, §5.2 md.5, §5.4 md.5) — kura kural motorunun ÇEKİLİŞ yarısı: dört saf
-- kanonik-metin/yardımcı fonksiyon + `lottery_engine`in çekiliş kısmı.
-- Dağıtım (§5.4 md.6) BU MİGRATION'DA DEĞİL — Görev 5 `lottery_engine`'i
-- `create or replace` ile GENİŞLETECEK (assignment/assignment_hash/
-- unmet_summary alanları eklenecek), çekiliş DAVRANIŞI DEĞİŞMEDEN.
--
-- Motor TABLO OKUMAZ (spec §5 önsözü: "**tablo OKUMAZ**") — tüm girdi
-- `p_payload`/`p_secrets`/`p_mix_seed` parametreleridir; bu yüzden bu
-- migration hiçbir DB fikstürüne ihtiyaç duymaz, pgTAP (97_g41_motor.sql)
-- fonksiyonları doğrudan sabit jsonb literalleriyle çağırır.
--
-- Yedi yeni fonksiyon, hepsi saf (`immutable`) + `set search_path = public,
-- extensions` (kontrolör eki (a)) + G40 üçlü revoke (`revoke all on function
-- ... from public, anon, authenticated;`) + AYRICA `service_role`den EXECUTE
-- (düzeltme turu 1, B6 — 20260828260000_g40_grant_paritesi.sql BÖLÜM B4
-- "service_role nokta atışı" kalıbı AYNEN: bu yedisi de "yalnız başka
-- RPC'lerin içinden çağrılan yardımcılar" kategorisine girer, üçlü revoke
-- CLAUDE.md'nin GENEL mandatı, dar-duruş nokta-atışı REVOKE ONA EK bir
-- sertleştirmedir — 95_g40_grant_paritesi.sql GRUP 6 bu yediyi de kapsayacak
-- şekilde genişletildi, 5→12) — HİÇBİR role grant YOK — yalnız (a)
-- postgres/superuser (pgTAP doğrudan çağırır, `lottery_shuffle` emsali AYNEN
-- — 20260803120000_kura_shuffle.sql satır 44-49) ve (b) Görev 5+'ın
-- `postgres` sahipliğindeki SECURITY DEFINER RPC'leri (owner bypass'ıyla)
-- içinden çağrılır:
--   `g41_months(birth date, ref date)` — §5.1 ay formülü, `age()` YASAK.
--   `g41_json_string_encode(text)` — JSON string kaçışı (yalnız `"` `\` ve
--     U+0000-1F → `\uXXXX`); `g41_canonical_json`in hem STRING DEĞER hem
--     NESNE ANAHTARI kollarının ORTAK yardımcısı (Postgres'in kendi jsonb→
--     text serileştirmesi kontrol karakterlerinde `\n`/`\t` KISALTMASI
--     kullanır — TS `canonicalJson`in "HER ZAMAN \uXXXX" kuralıyla ÇELİŞİR,
--     bu yüzden Postgres'in yerleşik cast'ine GÜVENİLEMEZ, elle kodlanır).
--   `g41_canonical_json(jsonb)` — RFC 8785 (JCS) alt kümesi, TS
--     `packages/shared/src/canonical-json.ts`in BAĞIMSIZ SQL ikizi (§5.0):
--     null → hata; sayı yalnız tam sayı + |n| ≤ 9007199254740991 (aksi
--     hata); nesne anahtarları HAM (kaçış öncesi) UTF-8 baytlarına göre
--     sıralı (kontrolör eki (b)) — jsonb'nin KENDİ anahtar iterasyon sırası
--     (`jsonb_object_keys`) BAYT sırası DEĞİL ("uzunluk sonra sözlüksel";
--     ampirik doğrulama: task-4-report.md) — bu yüzden `convert_to(key,
--     'UTF8')` ile AÇIKÇA yeniden sıralanır (bytea karşılaştırması zaten
--     bayt sırasıdır, `collate "C"` GEREKMEZ — bytea tipi locale'den
--     ETKİLENMEZ). `undefined` kavramı jsonb'de YOK — nesne alanı hiç
--     YAZILMAMIŞSA `jsonb_object_keys` zaten onu döndürmez (TS'in
--     "undefined alan atlanır" davranışıyla DOĞAL eşdeğer, ayrı kod GEREKMEZ).
--     Düzeltme turu 1 (B7): dizi elemanı döngüsü artık `WITH ORDINALITY`
--     ile AÇIK sırayla (bkz. g41_result_text kalıbı, altta) — dizi eleman
--     SIRASI (JSON kaynağındaki hâliyle) korunmalı, jsonb_array_elements'ın
--     "genelde sırayla emisyon" DAVRANIŞINA (garanti DEĞİL) güvenilmez.
--   `g41_tier_seed(mix_seed bytea, group_key text, tier_index int)` —
--     §5.0 `tier_seed = sha256(mix_seed ‖ ascii(group.key) ‖ ':' ‖
--     ascii(tier_index ondalık))`; hem `lottery_engine` içeriden hem pgTAP
--     V6 doğrudan çağırır (sabit hex vektörleri).
--   `g41_payload_text(payload jsonb)` — §5.2 md.5 kanonik metin AYNEN
--     (rules= / group=+class= / entry= / req= satırları, aşağıda madde
--     bazında gerekçeli). Düzeltme turu 1 (B3, B4, B7):
--       B3 — HER satır bileşeninin (rules_hash; grup: key/quota/reserve_
--       count/direct_count/se_count/median; sınıf: class_id/effective_cap;
--       aday: no/group/position/together/class_pref/tier/gender/age_months/
--       bucket/name_c/se_c; talep: no/other_no/kind) NULL/eksik OLMADIĞI
--       AÇIKÇA denetlenir, aksi halde `gecersiz_payload` — ÖNCEDEN eksik bir
--       alan `||` NULL-yayılımıyla TÜM SATIRI (dolayısıyla `array_to_string`
--       NULL elemanı ATLADIĞINDAN tüm satırı) SESSİZCE düşürüyordu, hash KISA
--       metinden çıkıyordu (fail-open). `family_no`/`pref_classes` İSTİSNA —
--       bunlar meşru olarak boş/null OLABİLİR (metin biçiminin kendisi
--       `<family_no or ->`/`<pref: ... or ->` der), coalesce ile '-' yazılır.
--       B4 — gender/bucket çevirisindeki SESSİZ `else` (bilinmeyen değer
--       'u'/'k'ye MASKELENİYORDU) KALDIRILDI; yalnız female/male/unspecified
--       ve buyuk/kucuk kabul edilir, aksi `gecersiz_payload`.
--       B7 — grup/sınıf döngüleri `WITH ORDINALITY` ile AÇIK sırayla.
--   `g41_result_text(results jsonb)` — §5.4 md.7 satırı: `<group>|<rank>|
--     <no>|<outcome>|<kind>`. Girdi ZATEN payload.groups sırası + rank ASC
--     düzeninde OLMALIDIR (fonksiyon YENİDEN SIRALAMAZ, yalnız DİZİ
--     SIRASINI korur — WITH ORDINALITY) — `lottery_engine` kendi ürettiği
--     `results` dizisini bu düzende (grup döngüsü + ardışık rank) EKLEDİĞİ
--     için bu her zaman doğal olarak sağlanır; rank yalnız GRUP İÇİNDE
--     anlamlı olduğundan (gruplar arası karşılaştırılamaz) fonksiyon
--     `rank`e göre YENİDEN sıralama YAPMAZ — bu, "grup içinde ASC, gruplar
--     arası dizi sırası" ile eşdeğerdir, ayrı bir "grup anahtarı" parametresi
--     GEREKTİRMEZ. (Bu fonksiyonun kendisi Görev 4 ilk teslimden beri zaten
--     WITH ORDINALITY kullanıyordu — B7'nin ÖRNEK ALINAN kalıbı BUYDU.)
--   `lottery_engine(payload jsonb, secrets jsonb, mix_seed bytea)` — ÇEKİLİŞ
--     yarısı (§5.4 md.5 a-e). `p_secrets` BU GÖREVDE HİÇ KULLANILMAZ (yalnız
--     imzada durur — dağıtım skoru Görev 5'in kapsamı). Düzeltme turu 1
--     (B1, B2, B7, B8) — aşağıdaki "TASARIM KARARLARI" bloğunda gerekçeli.
--
-- ═══════════════════ TASARIM KARARLARI (kapsam-içi, bu görevin) ═══════════
-- (1) Bilet KİMLİĞİ — spec §5.4-5b: "SQL yer tutucu olarak temsilci üyenin
--     `lottery_entries.id`'sini... taşır" — ama motor TABLO OKUMAZ, payload
--     hiçbir gerçek uuid TAŞIMAZ (yalnız `no` tamsayısı). Orijinal görev
--     talimatı bunu AÇIKÇA çözüyor: "üyenin entry id'si YOKSA deterministik
--     yer tutucu üret". Yer tutucu: temsilci (bilet içi min `no`) 12 haneli
--     ondalık dizgeye sıfır-doldurulup `00000000-0000-4000-8000-<12 hane>`
--     kalıbına gömülür — `lottery_shuffle` KONUM-TABANLI olduğundan (uuid
--     DEĞERİ permütasyonu ETKİLEMEZ, V1-V3 + düzeltme turu 1 B5'in yeni
--     "tamamen ayrık uuid kümesi" assert'i) bu seçim SONUCU etkilemez;
--     şifreleme SONRASI aynı kalıptan `split_part(uuid::text,'-',5)::int`
--     ile temsilci `no`'ya GERİ ÇÖZÜLÜR (biletin POZİSYONUNU takip etmenin
--     yerine İÇERİK-tabanlı, eşdeğer ama daha basit bir uygulama — ampirik
--     round-trip doğrulaması task-4-report.md'de). "uuid-değerinden-
--     bağımsızlık" pgTAP assert'i BU YÜZDEN `payload.entries` dizisinin GİRDİ
--     SIRASINI değiştirerek test edilir (motor kendi sırasını HER ZAMAN
--     `candidate_no`'dan yeniden türetir, hiçbir gerçek uuid'e bağlı DEĞİLDİR
--     — dolayısıyla JSON temsilinin serileştirme sırası da SONUCU etkilemez).
-- (2) Kader bağlama (§5.4-5c) — DÜZELTME TURU 1 (B2, kontrolör kararı,
--     spec §5.4 md.5c'ye de İKİ CÜMLE eklendi): harita `v_family_outcome`
--     BİRİKİMLİDİR — grup döngüsünde HİÇ SIFIRLANMAZ ("ÖNCEKİ grup" artık
--     "bu kurada DAHA ÖNCE İŞLENMİŞ HERHANGİ bir grup" anlamına gelir, YALNIZ
--     hemen-önceki değil — bir grup atlansa BİLE bağ SÜRER). Bir `family_no`
--     AYNI grup içinde (dogrudan+havuz karışık pozisyonlarda, farklı
--     ticket'lar üzerinden) BİRDEN FAZLA farklı-sonuçlu yazma ALABİLİR
--     (ör. bir üye dogrudan placed, başka üye havuz'da waitlisted) — "son
--     yazan kazanır" KALKTI; yazma ÖNCELİK-KORUMALIDIR: `placed(3) >
--     reserve(2) > waitlisted(1)`, yeni yazma yalnız MEVCUTTAN YÜKSEK
--     öncelikliyse haritayı GÜNCELLER (aksi halde mevcut değer KORUNUR).
--     Bağ yalnız `together=true` (payload.rules.family_unit ∧ entry.
--     together) taşıyan biletler İÇİN kurulur/yayılır; `together=false` →
--     "bağ yok" (§5.4-5c AYNEN) — bilet SONRAKİ gruba HİÇBİR şey taşımaz.
--     `dogrudan` yerleşenler de (aynı together+family_no koşuluyla) "placed"
--     olarak yayılır (§5.4-5c: "ÖNCEKİ grupta placed (kura/dogrudan)").
-- (3) `g41_payload_text`in `gender`/`bucket` sütun DEĞERLERİ — payload.
--     entries şeması alan adı yalnız "gender"/"bucket" der (§5.2 md.5),
--     DEĞER kümesini BELİRTMEZ; metin biçimi AÇIKÇA tek-harf ister ("gender
--     f/m/u", "bucket b/k"). Bu migration `lottery_entries` tablosundaki
--     GERÇEK DEĞERLERİ (gender: female/male/unspecified — `applications.
--     gender`/`lottery_entries.gender` ile AYNI sözlük; bucket: buyuk/kucuk
--     — `lottery_entries.age_bucket` CHECK'iyle AYNI) payload alanlarına
--     TAŞIR ve `g41_payload_text` bunları METİN SATIRINDA tek harfe
--     ÇEVİRİR (düzeltme turu 1 B4: bilinmeyen değer artık `gecersiz_payload`
--     — SESSİZ maskeleme YOK) — `position`/`class_pref` alanları ZATEN kısa
--     olduğundan ÇEVİRİSİZ yazılır (DB değerleriyle bire bir). Bu, Görev
--     5'in `lottery_lock` payload İNŞASINDA (bu görevin KAPSAMI DIŞI) uyması
--     gereken sözleşmedir — burada AÇIKÇA belgelenir ki iki görev arasında
--     sürüklenme olmasın.
-- (4) Rank numaralandırması — "rank'ler grup-yerel 1'den sürekli" (§5.4-5e):
--     doğrudan (1..d) → kova-placed (d+1..d+kova_placed) → kova-reserve
--     (devamı) TEK artan sayaçla; waitlisted HİÇ rank ALMAZ (K4 simetrisi).
--     Çok-üyeli bir biletin HER üyesi `candidate_no` ASC sırasıyla AYRI
--     ardışık rank alır (dönüş şeması `results[]` aday-bazlıdır, bilet-bazlı
--     DEĞİL) — `kalan_asil`/`kalan_yedek` biletin TÜM boyutu kadar azalır.
-- (5) Düzeltme turu 1 — FAIL-OPEN kapıları (B1, B8) + korunum denetimi:
--       B1 — `fate='normal'` bir biletin `effective_tier`'i null YA DA
--       [0, total_tiers-1] aralığı DIŞINDAYSA (payload bozuk: `tier` alanı
--       yok ya da aralık dışı) katman döngüsü (`0..total_tiers-1`) bu
--       bileti HİÇBİR ZAMAN seçmez — aday SESSİZCE kaybolurdu (sonuçta da,
--       waitlisted'de de YOK). Artık katman döngüsünden ÖNCE AÇIKÇA
--       denetlenir, aksi halde `gecersiz_payload`.
--       B8 — Bir biletin ÜYELERİ (aynı family_no+grup+together=true)
--       FARKLI `tier` değerleri TAŞIYORSA (payload'un KENDİSİ bozuk — kilit
--       zamanında TÜM üyelerin AYNI tier'i alması GEREKİRDİ) `max(tier)`
--       ile SESSİZCE MASKELENMEK yerine `gecersiz_payload` fırlatılır
--       (`tier_min ≠ tier_max` denetimi, bilet inşasından HEMEN sonra).
--       Korunum denetimi (B1'in İKİNCİ savunma katmanı, HER İKİ hatayı DA
--       yakalar VE gelecekte benzer bir "sessiz kayıp" sınıfını da) — her
--       grup işlendikten SONRA `|results bu grupta| + |waitlisted bu
--       grupta| = |payload.entries bu grupta|` denetlenir, eşit DEĞİLSE
--       `gecersiz_payload` (bir aday ne sonuçta NE DE yedek listesinde
--       görünmeden kaybolmuşsa BURADA yakalanır — B1/B8'in KENDİSİ zaten
--       bilinen tek nedeni ÖNLEDİĞİNDEN bu denetim PRATİKTE aynı iki
--       vektörle (tier=7, tier eksik) TETİKLENİR, ama gelecekteki BİLİNMEYEN
--       bir hatayı da yakalayacak yapısal bir sigortadır).
-- (6) Düzeltme turu 2 (Y1, Y3) — GLOBAL korunum + hata teşhisi:
--       Y1 — Grup-YEREL korunum denetimi (madde 5) yalnız `payload.groups`
--       dizisinde GERÇEKTEN VAR olan grup anahtarlarını dolaşır; bir aday
--       `entries[].group` alanına `payload.groups`ta OLMAYAN bir anahtar
--       (yetim grup anahtarı, ör. "BILINMEYEN") yazarsa HİÇBİR grup
--       döngüsü onu HİÇ ele almaz — grup-yerel denetim bunu YAKALAYAMAZ
--       (aday o denetimin GÖRDÜĞÜ hiçbir kümede zaten YOK, canlı kanıt:
--       böyle bir aday hatasız `results`ta hiç görünmeden kayboluyordu).
--       Fonksiyon SONUNDA (grup döngüsü bittikten SONRA, `result_hash`
--       hesaplanmadan ÖNCE) TÜM `payload.entries`i TEK seferde sayan İKİNCİ
--       bir korunum denetimi eklendi: `|results| + |waitlisted| =
--       |payload.entries|` (GLOBAL, grup-yerel DEĞİL), eşit DEĞİLSE
--       `gecersiz_payload`.
--       Y3 — `gecersiz_payload` fırlatan HER kapıya (B1/B8/korunum-grup/
--       korunum-global/g41_payload_text'in TÜM alan/gender/bucket kapıları)
--       `using detail = format(...)` ile teşhis bağlamı eklendi (hangi
--       denetim, grup anahtarı, temsilci/candidate_no, alan adı, bulunan
--       değer). Mesaj LİTERALİ (`'gecersiz_payload'`) AYNEN KALDI — pgTAP
--       `throws_ok`ın SQLSTATE+MESSAGE eşleşmesi bozulmaz (DETAIL ayrı bir
--       alan, `GET STACKED DIAGNOSTICS ... = PG_EXCEPTION_DETAIL` ile
--       okunur — ampirik doğrulama task-4-report.md düzeltme turu 2).
-- ═══════════════════════════════════════════════════════════════════════
--
-- GERİ ALMA:
--   drop function if exists public.lottery_engine(jsonb, jsonb, bytea);
--   drop function if exists public.g41_result_text(jsonb);
--   drop function if exists public.g41_payload_text(jsonb);
--   drop function if exists public.g41_tier_seed(bytea, text, int);
--   drop function if exists public.g41_canonical_json(jsonb);
--   drop function if exists public.g41_json_string_encode(text);
--   drop function if exists public.g41_months(date, date);


-- ════════════════════════════════════════════════════════════════════
-- 1. g41_months — §5.1 AYNEN. age() KULLANILMAZ; yalnız extract(year/
--    month/day) ile tamsayı çıkarma. STRICT: iki tarihten biri null ise
--    null döner (çağıran tarafın sorumluluğu — bu saf fonksiyon kendi
--    başına bir hata sözleşmesi TAŞIMAZ).
-- ════════════════════════════════════════════════════════════════════

create or replace function public.g41_months(p_birth date, p_ref date)
returns int
language sql
immutable
strict
set search_path = public, extensions
as $$
  select (extract(year from p_ref)::int - extract(year from p_birth)::int) * 12
       + (extract(month from p_ref)::int - extract(month from p_birth)::int)
       - (case when extract(day from p_ref)::int < extract(day from p_birth)::int then 1 else 0 end);
$$;

revoke all on function public.g41_months(date, date) from public, anon, authenticated;
revoke execute on function public.g41_months(date, date) from service_role;


-- ════════════════════════════════════════════════════════════════════
-- 2. g41_json_string_encode — JSON string kaçışı, spec §5.0 "asgari JSON"
--    kuralı AYNEN (yalnız `"`,`\`,U+0000-1F → \uXXXX küçük harf 4 hane;
--    diğer HER ŞEY, Türkçe/BMP-dışı dahil, HAM UTF-8). `ascii()` Postgres'te
--    UTF8 kodlamasında karakterin Unicode KOD NOKTASINI döner (BMP-dışı
--    dahil — Postgres metni UTF-16 surrogate-pair DEĞİL, doğrudan kod
--    noktası tutar; TS tarafının surrogate-pair sorunu SQL'de YOK, ampirik:
--    task-4-report.md `ascii('😀')=128512`). STRICT: null girişte null
--    (yalnız `g41_canonical_json` içinden, hep non-null çağrılır).
-- ════════════════════════════════════════════════════════════════════

create or replace function public.g41_json_string_encode(p text)
returns text
language plpgsql
immutable
strict
set search_path = public, extensions
as $$
declare
  v_result text := '"';
  v_len int := length(p);
  v_i int;
  v_char text;
  v_code int;
begin
  for v_i in 1..v_len loop
    v_char := substr(p, v_i, 1);
    if v_char = '"' then
      v_result := v_result || '\"';
    elsif v_char = '\' then
      v_result := v_result || '\\';
    else
      v_code := ascii(v_char);
      if v_code <= 31 then
        v_result := v_result || '\u' || lpad(to_hex(v_code), 4, '0');
      else
        v_result := v_result || v_char;
      end if;
    end if;
  end loop;
  return v_result || '"';
end;
$$;

revoke all on function public.g41_json_string_encode(text) from public, anon, authenticated;
revoke execute on function public.g41_json_string_encode(text) from service_role;


-- ════════════════════════════════════════════════════════════════════
-- 3. g41_canonical_json — RFC 8785 (JCS) alt kümesi, TS canonicalJson'ın
--    BAĞIMSIZ SQL ikizi (spec §5.0; packages/shared/src/canonical-json.ts
--    başlık yorumu "SQL ikizi... BAĞIMSIZ üretilir" AYNEN). Dispatch
--    `jsonb_typeof`e göre; nesne anahtarları `convert_to(key,'UTF8')`
--    (bytea) sırasına göre YENİDEN sıralanır (jsonb'nin kendi anahtar
--    sırası "uzunluk sonra sözlüksel" — BAYT sırası DEĞİL, ampirik:
--    task-4-report.md). Sayı: yalnız `^-?[0-9]+$` (ondalık/üstel gösterim
--    REDDEDİLİR — jsonb'nin `numeric` tabanlı ::text çıktısı ASLA üstel
--    gösterim ÜRETMEZ, yalnız nokta varlığı/yokluğu kontrol yeterli) +
--    |n| ≤ 9007199254740991 (2^53-1, TS Number.MAX_SAFE_INTEGER). `-0`
--    girdisi jsonb/numeric'te zaten '0'a normalize OLUR (ampirik doğrulama)
--    — yine de savunma amaçlı AÇIKÇA normalize edilir. Düzeltme turu 1
--    (B7): dizi eleman döngüsü `WITH ORDINALITY` ile AÇIK sırayla (dizi
--    eleman SIRASI korunmalı — g41_result_text'in ilk günden beri kullandığı
--    kalıp buraya da uygulandı).
-- ════════════════════════════════════════════════════════════════════

create or replace function public.g41_canonical_json(p jsonb)
returns text
language plpgsql
immutable
set search_path = public, extensions
as $$
declare
  v_type text;
  v_num_text text;
  v_keys text[];
  v_key text;
  v_parts text[];
  v_elem jsonb;
begin
  if p is null then
    raise exception 'g41_canonical_json: ust duzey null/eksik deger desteklenmiyor';
  end if;

  v_type := jsonb_typeof(p);

  if v_type = 'null' then
    raise exception 'g41_canonical_json: null desteklenmiyor (alan ya yazilmaz ya deger tasir)';
  end if;

  if v_type = 'boolean' then
    return (p)::text;
  end if;

  if v_type = 'number' then
    v_num_text := (p)::text;
    if v_num_text !~ '^-?[0-9]+$' then
      raise exception 'g41_canonical_json: yalniz tam sayi desteklenir (ondalikli/ussel deger reddedildi)';
    end if;
    if abs(v_num_text::numeric) > 9007199254740991 then
      raise exception 'g41_canonical_json: guvenli tam sayi sinirini (2^53-1) asan deger';
    end if;
    if v_num_text = '-0' then
      v_num_text := '0';
    end if;
    return v_num_text;
  end if;

  if v_type = 'string' then
    return public.g41_json_string_encode(p #>> '{}');
  end if;

  if v_type = 'array' then
    v_parts := '{}';
    for v_elem in
      select e from jsonb_array_elements(p) with ordinality as et(e, e_ord)
      order by e_ord
    loop
      v_parts := array_append(v_parts, public.g41_canonical_json(v_elem));
    end loop;
    return '[' || array_to_string(v_parts, ',') || ']';
  end if;

  -- object (jsonb_typeof'un geri kalan tek degeri)
  select array_agg(key order by convert_to(key, 'UTF8'))
  into v_keys
  from jsonb_object_keys(p) as key;

  v_parts := '{}';
  foreach v_key in array coalesce(v_keys, '{}') loop
    if jsonb_typeof(p -> v_key) = 'null' then
      raise exception 'g41_canonical_json: alan "%" null olamaz (ya yazilmaz ya deger tasir)', v_key;
    end if;
    v_parts := array_append(v_parts,
      public.g41_json_string_encode(v_key) || ':' || public.g41_canonical_json(p -> v_key));
  end loop;

  return '{' || array_to_string(v_parts, ',') || '}';
end;
$$;

revoke all on function public.g41_canonical_json(jsonb) from public, anon, authenticated;
revoke execute on function public.g41_canonical_json(jsonb) from service_role;


-- ════════════════════════════════════════════════════════════════════
-- 4. g41_tier_seed — §5.0 AYNEN: sha256(mix_seed ‖ ascii(group.key) ‖ ':'
--    ‖ ascii(tier_index ondalık)) — HAM BAYT birleşimi (metin değil);
--    `lottery_shuffle`a bytea olarak geçer. `convert_to(...,'UTF8')` HAM
--    bayt dizisi üretir (bytea `||` ile birleştirilir).
-- ════════════════════════════════════════════════════════════════════

create or replace function public.g41_tier_seed(p_mix_seed bytea, p_group_key text, p_tier_index int)
returns bytea
language sql
immutable
strict
set search_path = public, extensions
as $$
  select digest(
    p_mix_seed || convert_to(p_group_key, 'UTF8') || convert_to(':', 'UTF8')
      || convert_to(p_tier_index::text, 'UTF8'),
    'sha256'
  );
$$;

revoke all on function public.g41_tier_seed(bytea, text, int) from public, anon, authenticated;
revoke execute on function public.g41_tier_seed(bytea, text, int) from service_role;


-- ════════════════════════════════════════════════════════════════════
-- 5. g41_payload_text — §5.2 md.5 kanonik metin AYNEN. Satır sırası:
--    rules= (1) → grup başına group=+class=* (payload.groups sırası,
--    classes dizisi sırası) → entry=* (TÜM entries, `no` ASC — gruplar
--    arası KARIŞIK sırayla, çünkü candidate_no GLOBAL benzersizdir) →
--    req=* (`no` ASC sonra `other_no` ASC). '\n' birleşik, SONDA yok.
--    gender/bucket → tek harf çevirisi (yukarıdaki başlık notu (3));
--    position/class_pref DB değeriyle AYNEN (kısa zaten); family_no/
--    pref_classes boşsa '-'; together 0/1. Düzeltme turu 1 (B3, B4, B7)
--    — başlık notu (3) ve migration üst bloğu "5. g41_payload_text"
--    paragrafında gerekçeli: her satır bileşeni AÇIKÇA null-denetlenir
--    (family_no/pref_classes HARİÇ), gender/bucket bilinmeyen değerde
--    hata fırlatır, grup/sınıf döngüleri WITH ORDINALITY.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.g41_payload_text(p_payload jsonb)
returns text
language plpgsql
immutable
set search_path = public, extensions
as $$
declare
  v_lines text[] := '{}';
  v_group jsonb;
  v_g_ord bigint;
  v_class jsonb;
  v_c_ord bigint;
  v_entry jsonb;
  v_req jsonb;
  v_gender_code text;
  v_bucket_code text;
  v_pref text;
begin
  if p_payload->>'rules_hash' is null then
    raise exception 'gecersiz_payload' using detail = 'rules_hash alani eksik/null';
  end if;
  v_lines := array_append(v_lines, 'rules=' || (p_payload->>'rules_hash'));

  for v_group, v_g_ord in
    select e, g_ord from jsonb_array_elements(coalesce(p_payload->'groups', '[]'::jsonb)) with ordinality as gt(e, g_ord)
    order by g_ord
  loop
    if v_group->>'key' is null or v_group->>'quota' is null or v_group->>'reserve_count' is null
       or v_group->>'direct_count' is null or v_group->>'se_count' is null or v_group->>'median' is null
    then
      raise exception 'gecersiz_payload'
        using detail = format(
          'grup (sira=%s, key=%s): key/quota/reserve_count/direct_count/se_count/median alanlarindan biri eksik',
          v_g_ord, coalesce(v_group->>'key', '?'));
    end if;

    v_lines := array_append(v_lines,
      'group=' || (v_group->>'key') || '|' || (v_group->>'quota') || '|' ||
      (v_group->>'reserve_count') || '|' || (v_group->>'direct_count') || '|' ||
      (v_group->>'se_count') || '|' || (v_group->>'median'));

    for v_class, v_c_ord in
      select c, c_ord from jsonb_array_elements(coalesce(v_group->'classes', '[]'::jsonb)) with ordinality as ct(c, c_ord)
      order by c_ord
    loop
      if v_class->>'class_id' is null or v_class->>'effective_cap' is null then
        raise exception 'gecersiz_payload'
          using detail = format('grup=%s sinif (sira=%s): class_id/effective_cap eksik',
            coalesce(v_group->>'key', '?'), v_c_ord);
      end if;
      v_lines := array_append(v_lines,
        'class=' || (v_group->>'key') || '|' || (v_class->>'class_id') || '|' || (v_class->>'effective_cap'));
    end loop;
  end loop;

  for v_entry in
    select e from jsonb_array_elements(coalesce(p_payload->'entries', '[]'::jsonb)) as e
    order by (e->>'no')::int
  loop
    if v_entry->>'no' is null or v_entry->>'group' is null or v_entry->>'position' is null
       or v_entry->>'together' is null or v_entry->>'class_pref' is null or v_entry->>'tier' is null
       or v_entry->>'gender' is null or v_entry->>'age_months' is null or v_entry->>'bucket' is null
       or v_entry->>'name_c' is null or v_entry->>'se_c' is null
    then
      raise exception 'gecersiz_payload'
        using detail = format(
          'aday no=%s: zorunlu alanlardan biri eksik (no/group/position/together/class_pref/tier/gender/age_months/bucket/name_c/se_c)',
          coalesce(v_entry->>'no', '?'));
    end if;

    if v_entry->>'gender' = 'female' then
      v_gender_code := 'f';
    elsif v_entry->>'gender' = 'male' then
      v_gender_code := 'm';
    elsif v_entry->>'gender' = 'unspecified' then
      v_gender_code := 'u';
    else
      raise exception 'gecersiz_payload'
        using detail = format('aday no=%s: bilinmeyen gender degeri "%s" (yalnizca female/male/unspecified)',
          v_entry->>'no', v_entry->>'gender');
    end if;

    if v_entry->>'bucket' = 'buyuk' then
      v_bucket_code := 'b';
    elsif v_entry->>'bucket' = 'kucuk' then
      v_bucket_code := 'k';
    else
      raise exception 'gecersiz_payload'
        using detail = format('aday no=%s: bilinmeyen bucket degeri "%s" (yalnizca buyuk/kucuk)',
          v_entry->>'no', v_entry->>'bucket');
    end if;

    if jsonb_array_length(coalesce(v_entry->'pref_classes', '[]'::jsonb)) = 0 then
      v_pref := '-';
    else
      select string_agg(x, ',' order by ord)
      into v_pref
      from jsonb_array_elements_text(v_entry->'pref_classes') with ordinality as t(x, ord);
    end if;

    v_lines := array_append(v_lines,
      'entry=' || (v_entry->>'no') || '|' || (v_entry->>'group') || '|' || (v_entry->>'position') || '|' ||
      coalesce(v_entry->>'family_no', '-') || '|' ||
      (case when (v_entry->>'together')::boolean then '1' else '0' end) || '|' ||
      (v_entry->>'class_pref') || '|' || (v_entry->>'tier') || '|' || v_gender_code || '|' ||
      (v_entry->>'age_months') || '|' || v_bucket_code || '|' || v_pref || '|' ||
      (v_entry->>'name_c') || '|' || (v_entry->>'se_c'));
  end loop;

  for v_req in
    select e from jsonb_array_elements(coalesce(p_payload->'requests', '[]'::jsonb)) as e
    order by (e->>'no')::int, (e->>'other_no')::int
  loop
    if v_req->>'no' is null or v_req->>'other_no' is null or v_req->>'kind' is null then
      raise exception 'gecersiz_payload'
        using detail = format('talep (no=%s, other_no=%s): zorunlu alan eksik',
          coalesce(v_req->>'no', '?'), coalesce(v_req->>'other_no', '?'));
    end if;
    v_lines := array_append(v_lines,
      'req=' || (v_req->>'no') || '|' || (v_req->>'other_no') || '|' || (v_req->>'kind'));
  end loop;

  return array_to_string(v_lines, E'\n');
end;
$$;

revoke all on function public.g41_payload_text(jsonb) from public, anon, authenticated;
revoke execute on function public.g41_payload_text(jsonb) from service_role;


-- ════════════════════════════════════════════════════════════════════
-- 6. g41_result_text — §5.4 md.7 satırı AYNEN: `<group>|<rank>|<no>|
--    <outcome>|<kind>`. Girdi dizisi ZATEN doğru düzende (payload.groups
--    sırası + rank ASC) VERİLMELİDİR — fonksiyon YENİDEN SIRALAMAZ, yalnız
--    dizi sırasını korur (WITH ORDINALITY — `rank`e göre global sıralama
--    YAPILMAZ çünkü rank yalnız GRUP İÇİNDE anlamlıdır, gruplar arası
--    karşılaştırılamaz). `lottery_engine` kendi `results` dizisini bu
--    düzende ürettiğinden bu sözleşme doğal olarak sağlanır.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.g41_result_text(p_results jsonb)
returns text
language plpgsql
immutable
set search_path = public, extensions
as $$
declare
  v_lines text[] := '{}';
  v_row jsonb;
begin
  for v_row in
    select r from jsonb_array_elements(coalesce(p_results, '[]'::jsonb)) with ordinality as t(r, ord)
    order by ord
  loop
    v_lines := array_append(v_lines,
      (v_row->>'group') || '|' || (v_row->>'rank') || '|' || (v_row->>'candidate_no') || '|' ||
      (v_row->>'outcome') || '|' || (v_row->>'kind'));
  end loop;

  return array_to_string(v_lines, E'\n');
end;
$$;

revoke all on function public.g41_result_text(jsonb) from public, anon, authenticated;
revoke execute on function public.g41_result_text(jsonb) from service_role;


-- ════════════════════════════════════════════════════════════════════
-- 7. lottery_engine — §5.4 md.5 ÇEKİLİŞ yarısı AYNEN (a-e). `p_secrets`
--    BU GÖREVDE KULLANILMAZ (imzada durur — Görev 5 dağıtımı kullanacak).
--    Dönüş: `{results, waitlisted, result_hash, tiers}` (dağıtım alanları
--    Görev 5'te `create or replace` ile EKLENECEK).
--
--    Akış (grup, payload.groups sırasıyla — bu sıra zaten rules.age_groups
--    sırasını yansıtır, ayrı bir çapraz-referans GEREKMEZ; düzeltme turu 1
--    B7: grup döngüsü artık WITH ORDINALITY ile AÇIK sırayla):
--      a) doğrudan: candidate_no ASC → rank 1..d, kind='dogrudan';
--         kalan_asil := quota - d. together+family_no taşıyan doğrudan
--         adaylar da (§5.4-5c) "placed" olarak sonraki gruba yayılır
--         (öncelik-korumalı yazma — başlık notu (2), B2).
--      b) havuz adayları biletlere gruplanır: rules.family_unit ∧
--         entry.together ∧ family_no varsa aynı family_no = TEK bilet
--         ("F:<family_no>" anahtarı), aksi halde TEKİL bilet ("S:<no>").
--         `linked` bayrağı bu koşulu taşır — kader bağlamanın hem
--         UYGULANMA hem YAYILMA ön koşulu. Düzeltme turu 1 (B8): ticket_key
--         başına HEM min HEM max tier toplanır; ikisi FARKLIYSA (aile
--         üyeleri farklı tier taşıyor — payload bozuk) `gecersiz_payload`.
--      c) kader bağlama: `linked` biletler için BİRİKİMLİ `v_family_outcome`
--         haritasına bakılır (placed→tier 0'a geçer; reserve→yedek kuyruğu
--         başına, asil çekilmeye HİÇ girmez; waitlisted→bilet de dolaysız
--         waitlisted, hiçbir kuyruğa girmez) — başlık notu (2), B2. Düzeltme
--         turu 1 (B1): `fate='normal'` biletlerin `effective_tier`'i null ya
--         da [0,total_tiers-1] dışındaysa `gecersiz_payload` (katman
--         döngüsü ASLA seçmeyeceğinden aday SESSİZCE kaybolurdu).
--      d) katmanlar: tiers = [sibling_placed(0)] + priority_tiers(1..N) +
--         [rest(N+1)]; katman içi candidate_no (temsilci) ASC yer
--         tutucu uuid dizisi → `lottery_shuffle(ids, g41_tier_seed(...))`
--         → çıktı uuid'leri İÇERİK-tabanlı (yukarıdaki başlık notu (1))
--         temsilci no'ya geri çözülüp bilet o sırayla `grup_sirasi`ya
--         eklenir; katmanlar indeks sırasıyla birleşir.
--      e) kova (spec pseudocode AYNEN, tek geçiş, FIFO yedek kuyruğu;
--         düzeltme turu 1 B7: her iki döngü de WITH ORDINALITY). Grup
--         sonunda korunum denetimi (B1 ikinci katman — başlık notu (5)).
--    → result_hash = sha256(g41_result_text(results)).
-- ════════════════════════════════════════════════════════════════════

create or replace function public.lottery_engine(p_payload jsonb, p_secrets jsonb, p_mix_seed bytea)
returns jsonb
language plpgsql
immutable
set search_path = public, extensions
as $$
declare
  v_rules jsonb;
  v_family_unit boolean;
  v_total_tiers int;

  v_group jsonb;
  v_group_key text;
  v_quota int;
  v_reserve int;
  v_kalan_asil int;
  v_kalan_yedek int;
  v_rank int;
  v_no int;
  v_boyut int;

  v_group_total int;
  v_group_waitlisted_count int;
  v_group_result_count int;

  v_tickets jsonb;
  v_ticket jsonb;
  v_tmp_int_arr int[];

  v_tier_index int;
  v_tier_tickets jsonb;
  v_tier_tickets_ordered jsonb;
  v_tier_ids uuid[];
  v_shuffled uuid[];
  v_rep int;
  v_u uuid;

  v_grup_sirasi jsonb;
  v_yedek_kuyrugu jsonb;

  v_results jsonb := '[]'::jsonb;
  v_waitlisted int[] := '{}';
  v_tiers_report jsonb := '[]'::jsonb;

  -- B2: BİRİKİMLİ kader haritası, İKİ değişkenli DONDURULMUŞ-ANLIK-GÖRÜNTÜ
  -- kalıbı (B2 ilk uygulamasının kendi ÜRETTİĞİ regresyon düzeltmesi — bkz.
  -- yukarıki başlık notu (2) sonu): `v_prev_family_outcome` ÖNCEKİ TÜM
  -- grupların BİRİKMİŞ sonucudur ve bir grubun TÜM işlenmesi boyunca
  -- DEĞİŞMEZ (o grubun fate/effective_tier ARAMALARININ TEK kaynağı) —
  -- TEK bir canlı harita kullanıp AYNI anda hem okusaydık hem yazsaydık,
  -- bir grubun KENDİ İÇİNDEKİ erken bir yazma (ör. doğrudan→placed) o
  -- GRUBUN kendi geç bir biletine (ör. havuz→tier0) SIZAR, "ÖNCEKİ grup"
  -- şartını ("bu grup" DEĞİL) ihlal ederdi (ampirik: task-4-report.md
  -- düzeltme turu 1 bölümü). `v_this_family_outcome` grup BAŞINDA
  -- `v_prev_family_outcome`nin bir KOPYASIYLA başlar (BİRİKİM SÜRER — bir
  -- grup atlansa BİLE) ve bu grubun TÜM yazmalarını öncelik-korumalı
  -- toplar; grup SONUNDA `v_prev_family_outcome`ye TERFİ EDER (bir sonraki
  -- grubun donmuş anlık görüntüsü budur).
  v_prev_family_outcome jsonb := '{}'::jsonb;
  v_this_family_outcome jsonb;
  v_family_no text;
  v_new_outcome text;

  v_result_hash_text text;
begin
  v_rules := coalesce(p_payload->'rules', '{}'::jsonb);
  v_family_unit := coalesce((v_rules->>'family_unit')::boolean, false);
  v_total_tiers := 1 + coalesce(jsonb_array_length(v_rules->'priority_tiers'), 0) + 1;

  for v_group in
    select g from jsonb_array_elements(coalesce(p_payload->'groups', '[]'::jsonb)) with ordinality as gt(g, g_ord)
    order by g_ord
  loop
    v_group_key := v_group->>'key';
    v_quota := (v_group->>'quota')::int;
    v_reserve := (v_group->>'reserve_count')::int;
    v_kalan_asil := v_quota;
    v_rank := 0;
    v_group_waitlisted_count := 0;
    v_this_family_outcome := v_prev_family_outcome;

    select count(*) into v_group_total
    from jsonb_array_elements(coalesce(p_payload->'entries', '[]'::jsonb)) as e
    where (e->>'group') = v_group_key;

    -- ── (a) Doğrudan ────────────────────────────────────────────────
    for v_ticket in
      select jsonb_build_object(
          'no', (e->>'no')::int,
          'family_no', e->>'family_no',
          'together', coalesce((e->>'together')::boolean, false))
      from jsonb_array_elements(coalesce(p_payload->'entries', '[]'::jsonb)) as e
      where (e->>'group') = v_group_key and (e->>'position') = 'dogrudan'
      order by (e->>'no')::int
    loop
      v_rank := v_rank + 1;
      v_kalan_asil := v_kalan_asil - 1;
      v_results := v_results || jsonb_build_array(jsonb_build_object(
        'group', v_group_key, 'rank', v_rank, 'candidate_no', (v_ticket->>'no')::int,
        'outcome', 'placed', 'kind', 'dogrudan'));
      if v_family_unit and (v_ticket->>'together')::boolean and (v_ticket->>'family_no') is not null then
        v_family_no := v_ticket->>'family_no';
        v_new_outcome := 'placed';
        if not (v_this_family_outcome ? v_family_no)
           or (case v_this_family_outcome->>v_family_no when 'placed' then 3 when 'reserve' then 2 when 'waitlisted' then 1 else 0 end)
              < (case v_new_outcome when 'placed' then 3 when 'reserve' then 2 when 'waitlisted' then 1 else 0 end)
        then
          v_this_family_outcome := jsonb_set(v_this_family_outcome, array[v_family_no], to_jsonb(v_new_outcome), true);
        end if;
      end if;
    end loop;

    -- ── (b) Havuz → biletler ────────────────────────────────────────
    with havuz as (
      select
        (e->>'no')::int as no,
        (e->>'tier')::int as tier,
        e->>'family_no' as family_no_txt,
        coalesce((e->>'together')::boolean, false) as together
      from jsonb_array_elements(coalesce(p_payload->'entries', '[]'::jsonb)) as e
      where (e->>'group') = v_group_key and (e->>'position') = 'havuz'
    ),
    keyed as (
      select
        case when v_family_unit and together and family_no_txt is not null
          then 'F:' || family_no_txt
          else 'S:' || no::text
        end as ticket_key,
        (v_family_unit and together and family_no_txt is not null) as linked,
        no, tier, family_no_txt
      from havuz
    ),
    grouped as (
      select
        min(no) as rep_no,
        jsonb_agg(no order by no) as members,
        min(tier) as tier_min,
        max(tier) as tier_max,
        max(family_no_txt) as family_no_txt,
        bool_and(linked) as linked
      from keyed
      group by ticket_key
    )
    select coalesce(jsonb_agg(jsonb_build_object(
        'rep_no', rep_no, 'members', members, 'tier', tier_min, 'tier_max', tier_max,
        'family_no', family_no_txt, 'linked', linked
      ) order by rep_no), '[]'::jsonb)
    into v_tickets
    from grouped;

    -- B8: aile bileti üyeleri FARKLI tier taşıyorsa hata (max ile SESSİZCE
    -- MASKELEME YASAK — payload'un kendisi bozuk demektir). Düzeltme turu 2
    -- (Y3): teşhis bağlamı `using detail` ile (mesaj literali AYNI kalır —
    -- pgTAP throws_ok mesaj eşleşmesi bozulmaz, detail AYRI alan).
    select t into v_ticket
    from jsonb_array_elements(v_tickets) as t
    where (t->'tier') is distinct from (t->'tier_max')
    order by (t->>'rep_no')::int
    limit 1;

    if v_ticket is not null then
      raise exception 'gecersiz_payload'
        using detail = format(
          'B8 (aile tier tutarsizligi): grup=%s family_no=%s temsilci_no=%s tier=%s tier_max=%s',
          v_group_key, v_ticket->>'family_no', v_ticket->>'rep_no', v_ticket->>'tier', v_ticket->>'tier_max');
    end if;

    -- ── (c) Kader bağlama: fate + effective_tier (BİRİKİMLİ harita) ──
    select coalesce(jsonb_agg(
        t || jsonb_build_object(
          'fate', case
            when (t->>'linked')::boolean and (t->>'family_no') is not null
                 and v_prev_family_outcome ? (t->>'family_no')
            then case v_prev_family_outcome->>(t->>'family_no')
              when 'placed' then 'normal'
              when 'reserve' then 'kader_reserve'
              when 'waitlisted' then 'kader_waitlisted'
              else 'normal'
            end
            else 'normal'
          end,
          'effective_tier', case
            when (t->>'linked')::boolean and (t->>'family_no') is not null
                 and v_prev_family_outcome ? (t->>'family_no')
                 and v_prev_family_outcome->>(t->>'family_no') = 'placed'
            then 0
            else (t->>'tier')::int
          end
        )
        order by (t->>'rep_no')::int
      ), '[]'::jsonb)
    into v_tickets
    from jsonb_array_elements(v_tickets) as t;

    -- B1: normal fate biletlerin effective_tier'i null/aralık-dışı OLAMAZ
    -- (aksi halde aday hiçbir katmana düşmeden SESSİZCE kaybolurdu). Düzeltme
    -- turu 2 (Y3): teşhis bağlamı.
    select t into v_ticket
    from jsonb_array_elements(v_tickets) as t
    where t->>'fate' = 'normal'
      and (
        jsonb_typeof(t->'effective_tier') is distinct from 'number'
        or (t->>'effective_tier')::int < 0
        or (t->>'effective_tier')::int > v_total_tiers - 1
      )
    order by (t->>'rep_no')::int
    limit 1;

    if v_ticket is not null then
      raise exception 'gecersiz_payload'
        using detail = format(
          'B1 (tier alani eksik/aralik disi): grup=%s temsilci_no=%s effective_tier=%s izin_verilen_aralik=0..%s',
          v_group_key, v_ticket->>'rep_no', coalesce(v_ticket->>'effective_tier', 'null'), v_total_tiers - 1);
    end if;

    -- kader_waitlisted: dolaysız waitlisted, hiçbir kuyruğa girmez.
    for v_ticket in
      select t from jsonb_array_elements(v_tickets) with ordinality as tt(t, t_ord)
      where t->>'fate' = 'kader_waitlisted'
      order by t_ord
    loop
      select coalesce(array_agg((m)::int order by (m)::int), '{}')
      into v_tmp_int_arr
      from jsonb_array_elements_text(v_ticket->'members') as m;
      v_waitlisted := v_waitlisted || v_tmp_int_arr;
      v_group_waitlisted_count := v_group_waitlisted_count + coalesce(array_length(v_tmp_int_arr, 1), 0);

      v_family_no := v_ticket->>'family_no';
      v_new_outcome := 'waitlisted';
      if not (v_this_family_outcome ? v_family_no)
         or (case v_this_family_outcome->>v_family_no when 'placed' then 3 when 'reserve' then 2 when 'waitlisted' then 1 else 0 end)
            < (case v_new_outcome when 'placed' then 3 when 'reserve' then 2 when 'waitlisted' then 1 else 0 end)
      then
        v_this_family_outcome := jsonb_set(v_this_family_outcome, array[v_family_no], to_jsonb(v_new_outcome), true);
      end if;
    end loop;

    -- ── (d) Katmanlar: normal biletler tier sırasıyla shuffle edilir ─
    v_grup_sirasi := '[]'::jsonb;
    for v_tier_index in 0 .. v_total_tiers - 1 loop
      select coalesce(jsonb_agg(t order by (t->>'rep_no')::int), '[]'::jsonb)
      into v_tier_tickets
      from jsonb_array_elements(v_tickets) as t
      where t->>'fate' = 'normal' and (t->>'effective_tier')::int = v_tier_index;

      select coalesce(array_agg(
          ('00000000-0000-4000-8000-' || lpad(t->>'rep_no', 12, '0'))::uuid
          order by (t->>'rep_no')::int), '{}')
      into v_tier_ids
      from jsonb_array_elements(v_tier_tickets) as t;

      v_shuffled := public.lottery_shuffle(v_tier_ids, public.g41_tier_seed(p_mix_seed, v_group_key, v_tier_index));

      v_tier_tickets_ordered := '[]'::jsonb;
      foreach v_u in array v_shuffled loop
        v_rep := split_part(v_u::text, '-', 5)::int;
        select t into v_ticket from jsonb_array_elements(v_tier_tickets) as t where (t->>'rep_no')::int = v_rep;
        v_tier_tickets_ordered := v_tier_tickets_ordered || jsonb_build_array(v_ticket);
      end loop;

      v_grup_sirasi := v_grup_sirasi || v_tier_tickets_ordered;
      v_tiers_report := v_tiers_report || jsonb_build_array(jsonb_build_object(
        'group', v_group_key, 'index', v_tier_index,
        'tickets', (select coalesce(jsonb_agg(x->'members'), '[]'::jsonb)
                    from jsonb_array_elements(v_tier_tickets_ordered) as x)
      ));
    end loop;

    -- ── (e) Kova: tek geçiş, FIFO yedek kuyruğu ──────────────────────
    select coalesce(jsonb_agg(t order by (t->>'rep_no')::int), '[]'::jsonb)
    into v_yedek_kuyrugu
    from jsonb_array_elements(v_tickets) as t
    where t->>'fate' = 'kader_reserve';

    for v_ticket in
      select t from jsonb_array_elements(v_grup_sirasi) with ordinality as tt(t, t_ord)
      order by t_ord
    loop
      v_boyut := jsonb_array_length(v_ticket->'members');
      if v_boyut <= v_kalan_asil then
        for v_no in
          select (m)::int from jsonb_array_elements_text(v_ticket->'members') as m order by (m)::int
        loop
          v_rank := v_rank + 1;
          v_results := v_results || jsonb_build_array(jsonb_build_object(
            'group', v_group_key, 'rank', v_rank, 'candidate_no', v_no,
            'outcome', 'placed', 'kind', 'kura'));
        end loop;
        v_kalan_asil := v_kalan_asil - v_boyut;
        if (v_ticket->>'linked')::boolean then
          v_family_no := v_ticket->>'family_no';
          v_new_outcome := 'placed';
          if not (v_this_family_outcome ? v_family_no)
             or (case v_this_family_outcome->>v_family_no when 'placed' then 3 when 'reserve' then 2 when 'waitlisted' then 1 else 0 end)
                < (case v_new_outcome when 'placed' then 3 when 'reserve' then 2 when 'waitlisted' then 1 else 0 end)
          then
            v_this_family_outcome := jsonb_set(v_this_family_outcome, array[v_family_no], to_jsonb(v_new_outcome), true);
          end if;
        end if;
      else
        v_yedek_kuyrugu := v_yedek_kuyrugu || jsonb_build_array(v_ticket);
      end if;
    end loop;

    v_kalan_yedek := v_reserve;
    for v_ticket in
      select t from jsonb_array_elements(v_yedek_kuyrugu) with ordinality as tt(t, t_ord)
      order by t_ord
    loop
      v_boyut := jsonb_array_length(v_ticket->'members');
      if v_boyut <= v_kalan_yedek then
        for v_no in
          select (m)::int from jsonb_array_elements_text(v_ticket->'members') as m order by (m)::int
        loop
          v_rank := v_rank + 1;
          v_results := v_results || jsonb_build_array(jsonb_build_object(
            'group', v_group_key, 'rank', v_rank, 'candidate_no', v_no,
            'outcome', 'reserve', 'kind', 'kura'));
        end loop;
        v_kalan_yedek := v_kalan_yedek - v_boyut;
        if (v_ticket->>'linked')::boolean then
          v_family_no := v_ticket->>'family_no';
          v_new_outcome := 'reserve';
          if not (v_this_family_outcome ? v_family_no)
             or (case v_this_family_outcome->>v_family_no when 'placed' then 3 when 'reserve' then 2 when 'waitlisted' then 1 else 0 end)
                < (case v_new_outcome when 'placed' then 3 when 'reserve' then 2 when 'waitlisted' then 1 else 0 end)
          then
            v_this_family_outcome := jsonb_set(v_this_family_outcome, array[v_family_no], to_jsonb(v_new_outcome), true);
          end if;
        end if;
      else
        select coalesce(array_agg((m)::int order by (m)::int), '{}')
        into v_tmp_int_arr
        from jsonb_array_elements_text(v_ticket->'members') as m;
        v_waitlisted := v_waitlisted || v_tmp_int_arr;
        v_group_waitlisted_count := v_group_waitlisted_count + coalesce(array_length(v_tmp_int_arr, 1), 0);
        if (v_ticket->>'linked')::boolean then
          v_family_no := v_ticket->>'family_no';
          v_new_outcome := 'waitlisted';
          if not (v_this_family_outcome ? v_family_no)
             or (case v_this_family_outcome->>v_family_no when 'placed' then 3 when 'reserve' then 2 when 'waitlisted' then 1 else 0 end)
                < (case v_new_outcome when 'placed' then 3 when 'reserve' then 2 when 'waitlisted' then 1 else 0 end)
          then
            v_this_family_outcome := jsonb_set(v_this_family_outcome, array[v_family_no], to_jsonb(v_new_outcome), true);
          end if;
        end if;
      end if;
    end loop;

    -- B1 (2. katman): korunum denetimi — |results|+|waitlisted| (bu grupta)
    -- = |payload.entries bu grupta|; eşit DEĞİLSE bir aday sessizce kaybolmuş
    -- demektir. Düzeltme turu 2 (Y3): teşhis bağlamı.
    select count(*) into v_group_result_count
    from jsonb_array_elements(v_results) as r
    where r->>'group' = v_group_key;

    if v_group_result_count + v_group_waitlisted_count <> v_group_total then
      raise exception 'gecersiz_payload'
        using detail = format(
          'korunum (grup): grup=%s sonuc=%s waitlisted=%s toplam=%s beklenen(grup adaylari)=%s',
          v_group_key, v_group_result_count, v_group_waitlisted_count,
          v_group_result_count + v_group_waitlisted_count, v_group_total);
    end if;

    -- B2: bu grubun BİRİKMİŞ sonucu bir sonraki grubun donmuş anlık
    -- görüntüsüne TERFİ EDER.
    v_prev_family_outcome := v_this_family_outcome;
  end loop; -- gruplar

  -- Düzeltme turu 2 (Y1) — GLOBAL korunum denetimi: bir aday `entries[].group`
  -- alanı `payload.groups`ta OLMAYAN bir anahtar taşırsa (yetim grup anahtarı,
  -- ör. "BILINMEYEN") HİÇBİR grup döngüsü onu HİÇ ele almaz — o adayın
  -- candidate_no'su hiçbir `v_group_key`'e eşleşmediğinden grup-yerel
  -- korunum denetimi (yukarıda) bunu YAKALAYAMAZ (aday o denetimin GÖRDÜĞÜ
  -- hiçbir kümede zaten YOK). Fonksiyon SONUNDA TÜM payload.entries'i TEK
  -- seferde sayan bu denetim, adayın HİÇBİR YERDE (ne results ne waitlisted)
  -- görünmediği durumu yakalar.
  if jsonb_array_length(v_results) + coalesce(array_length(v_waitlisted, 1), 0)
     <> coalesce(jsonb_array_length(p_payload->'entries'), 0)
  then
    raise exception 'gecersiz_payload'
      using detail = format(
        'korunum (global): toplam sonuc=%s waitlisted=%s toplam=%s beklenen(payload.entries)=%s (yetim grup anahtari olasi)',
        jsonb_array_length(v_results), coalesce(array_length(v_waitlisted, 1), 0),
        jsonb_array_length(v_results) + coalesce(array_length(v_waitlisted, 1), 0),
        coalesce(jsonb_array_length(p_payload->'entries'), 0));
  end if;

  v_result_hash_text := public.g41_result_text(v_results);

  return jsonb_build_object(
    'results', v_results,
    'waitlisted', (select coalesce(jsonb_agg(x order by x), '[]'::jsonb) from unnest(v_waitlisted) as x),
    'result_hash', encode(digest(v_result_hash_text, 'sha256'), 'hex'),
    'tiers', v_tiers_report
  );
end;
$$;

revoke all on function public.lottery_engine(jsonb, jsonb, bytea) from public, anon, authenticated;
revoke execute on function public.lottery_engine(jsonb, jsonb, bytea) from service_role;
