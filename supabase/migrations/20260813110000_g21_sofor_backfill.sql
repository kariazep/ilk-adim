-- G21 Faz 1 — mevcut `staff_members role='servis'` kayıtlarını `drivers`'a
-- taşıyan backfill. İki kez koşmaya dayanıklı (idempotent — `not exists`
-- guard'ı + `drivers_staff_id_unique_idx` veritabanı düzeyinde de garantiler).
-- Kaynak: docs/plans/21-sofor-yonetimi.md §2 + §3 Faz 1 (G21 Faz 1 görev
-- kartı, Opus). İskelet: 20260812100000_g20_lokasyon_kolonlar.sql A4.3-A4.4
-- (sayaç → taşı → assert, `raise notice` + `raise exception` kalıbı AYNEN).
--
-- `staff_members` satırları BU MIGRATION'DA DEĞİŞMEZ — tek satır bile UPDATE
-- edilmez, yalnız OKUNUR (kaynak-tablo değişmezliği; `staff_members`'ın
-- kendisi hâlâ personel rostersı, `drivers` onun bir GÖRÜNÜMÜ/kopyası değil,
-- BAĞIMSIZ bir kayıt — şoförün TC kimlik no/ehliyet/sözleşme gibi alanları
-- `staff_members`'ta hiç yok, yalnız `drivers`'ta tutulur).
--
-- `location_id` staff_members'tan AÇIKÇA KOPYALANIR — `set_location_default`
-- trigger'ına (20260813100000) GÜVENİLMEZ: çok kampüslü bir org'da o
-- trigger'ın 3. dalı (org'un TEK aktif lokasyonu) null döner ve NOT NULL
-- kısıtı fail-closed reddeder, backfill bu yüzden ATOMİK olarak PATLARDI.
--
-- GERİ ALMA (yalnız bu migration'ın ürettiği veri; şema geri alması
-- 20260813100000'in başlığındadır):
--   update public.service_routes set driver_id = null where driver_id is not null;
--   delete from public.drivers where staff_id is not null;
--   -- UYARI: bu iki ifade, backfill'den SONRA elle eklenmiş şoförleri/atamaları
--   -- da etkiler; yalnız backfill'in hemen ardından güvenlidir.

-- ════════════════════════════════════════════════════════════════════
-- Ön-uçuş assert'i (fail-loud) — backfill'in `drivers_name_check`'e
-- (1..120 karakter) takılmasını ÖNCEDEN yakalar, ortasında yarım kalmasın.
-- Kapsam yalnız role='servis' İLE SINIRLI DEĞİL — bir rotanın hâlâ
-- `driver_staff_id` ile işaret ettiği ama rolü SONRADAN değişmiş personel de
-- (aşağıdaki İKİNCİ taşıma bloğunun kaynağı) aynı `drivers_name_check`'e
-- tabidir, bu yüzden aynı ön-uçuş kapısından geçmelidir.
-- ════════════════════════════════════════════════════════════════════

do $$
declare v_bos int;
begin
  select count(*) into v_bos from staff_members s
   where length(trim(coalesce(s.name, ''))) = 0
     and (s.role = 'servis'
          or exists (select 1 from service_routes r
                      where r.driver_staff_id = s.id
                        and r.organization_id = s.organization_id));
  if v_bos > 0 then
    raise exception 'G21 backfill: % adet ilgili personelin adi bos — once veri duzeltilmeli', v_bos;
  end if;
end $$;

-- ════════════════════════════════════════════════════════════════════
-- Şoför taşıma (idempotent) — `not exists` guard'ı: aynı `staff_id`'ye
-- işaret eden bir `drivers` satırı zaten varsa atlanır (`drivers_staff_id_
-- unique_idx` bunu veritabanı düzeyinde de garantiler). `national_id`
-- doldurulmaz (staff_members'ta yok).
-- ════════════════════════════════════════════════════════════════════

insert into drivers (organization_id, location_id, staff_id, name, phone, status)
select s.organization_id,
       s.location_id,
       s.id,
       left(trim(s.name), 120),
       s.phone,
       case when s.active then 'active' else 'inactive' end
from staff_members s
where s.role = 'servis'
  and not exists (select 1 from drivers d where d.staff_id = s.id);

-- ════════════════════════════════════════════════════════════════════
-- İKİNCİ taşıma bloğu (idempotent) — rol DEĞİŞİMİ serbesttir
-- (save_staff_member, personel_rpc.sql:183, rolü koşulsuz yazar ve
-- `service_routes.driver_staff_id` köprüsünü NULL'lamaz): bir rota açılırken
-- personel role='servis' olabilir, sonra 'idari'/başka bir role geçebilir —
-- rota hâlâ o personeli işaret eder ama YUKARIDAKİ blok artık onu YAKALAMAZ
-- (rolü 'servis' değil). Bu blok rota-referanslı HER personeli (rolünden
-- BAĞIMSIZ) `drivers`'a taşır ki aşağıdaki rota köprüsü ve sonuç assert'i
-- "driver_staff_id dolu → drivers'ta karşılığı var" değişmezini koruyabilsin.
--
-- `distinct on (s.id)` ZORUNLU: aynı personele birden fazla rota
-- `driver_staff_id` ile bakıyorsa (teorik olarak mümkün — RPC seviyesinde
-- engellenmiyor), `not exists` ifadesi sorgu BAŞLANGICINDAKİ anlık görüntüye
-- bakar ve İKİ satırın da testi geçmesine izin verebilir; `distinct on` bu
-- durumda bile TEK satır üretilmesini garanti eder (`drivers_staff_id_
-- unique_idx` ihlalini ÖNLER).
-- ════════════════════════════════════════════════════════════════════

insert into drivers (organization_id, location_id, staff_id, name, phone, status)
select distinct on (s.id)
       s.organization_id, s.location_id, s.id,
       left(trim(s.name), 120), s.phone,
       case when s.active then 'active' else 'inactive' end
from service_routes r
join staff_members s
  on s.id = r.driver_staff_id and s.organization_id = r.organization_id
where r.driver_staff_id is not null
  and not exists (select 1 from drivers d where d.staff_id = s.id)
order by s.id;

-- ════════════════════════════════════════════════════════════════════
-- Rota köprüsü (idempotent) — yalnız `driver_id`'si HENÜZ boş olan ve
-- `driver_staff_id`'si dolu olan satırları, o personele karşılık gelen YENİ
-- `drivers` satırına bağlar. Eski `driver_staff_id` köprüsüne DOKUNULMAZ
-- (geri uyum — Faz 1 yalnız ekler, sökmez).
-- ════════════════════════════════════════════════════════════════════

update service_routes r
   set driver_id = d.id
  from drivers d
 where d.staff_id = r.driver_staff_id
   and d.organization_id = r.organization_id
   and r.driver_staff_id is not null
   and r.driver_id is null;

-- ════════════════════════════════════════════════════════════════════
-- Sonuç assert'i (kabul kriteri kanıtı — kolonlar.sql:240-262 biçimi):
-- (1) DOĞRU değişmez — HER `role='servis'` personelinin bir şoför satırı
--     var (`v_sofor <> v_servis` KULLANILMAZ artık: İKİNCİ taşıma bloğu
--     rol-değişmiş rota-referanslı personeli de taşıdığından `v_sofor`
--     `v_servis`'i AŞABİLİR — bu YANLIŞ bir alarm değil, beklenen davranış),
-- (2) driver_staff_id dolu olup driver_id'si hâlâ boş kalan rota YOK (bu
--     kontrol artık yalnız GERÇEK bir bozukluğu — örn. çapraz-org
--     driver_staff_id referansı, RPC'lerin engellemesi gereken ama backfill'in
--     DB düzeyinde de yakaladığı bir tutarsızlık — yakalar, çünkü rol-değişimi
--     ihtimali İKİNCİ blokla artık kapsandı). Çıktılar `raise notice` ile
--     loglanır (rapora yapıştırılacak kanıt) — TC kimlik no gibi kişisel veri
--     BU LOG'A HİÇ GİRMEZ (yalnız sayaçlar).
--
-- `supabase db reset`'te migration'lar `seed.sql`'den ÖNCE koşar → temiz
-- veritabanında bu backfill 0 satır taşır ve assert'ler 0=0 ile geçer;
-- gerçek etkisi yalnız mevcut verili ortamlarda görülür (yerel demo verisi
-- dahil — `seed.sql:470`'teki `role='servis'` personel bu backfill'in
-- KAPSAMI DIŞINDADIR, bkz. görev kartı "Kapsam dışı bulgular"). Davranış
-- kanıtı pgTAP 54'ün K bölümündedir (idempotenlik + rol-değişimi dalı).
-- ════════════════════════════════════════════════════════════════════

do $$
declare v_servis int; v_sofor int; v_rota_acik int; v_eksik int;
begin
  select count(*) into v_servis from staff_members where role = 'servis';
  select count(*) into v_sofor from drivers where staff_id is not null;
  select count(*) into v_rota_acik from service_routes
   where driver_staff_id is not null and driver_id is null;
  select count(*) into v_eksik from staff_members s
   where s.role = 'servis'
     and not exists (select 1 from drivers d where d.staff_id = s.id);

  raise notice 'G21 backfill — servis personeli=%, kopru sofor=%, eslenmemis rota=%, eksik=%',
    v_servis, v_sofor, v_rota_acik, v_eksik;

  if v_eksik > 0 then
    raise exception 'G21 backfill eksik: % servis personelinin sofor satiri olusmadi', v_eksik;
  end if;
  if v_rota_acik > 0 then
    raise exception 'G21 backfill eksik: % rotanin driver_id si doldurulamadi (supheli neden: driver_staff_id CAPRAZ-ORG bir personele isaret ediyor olabilir)', v_rota_acik;
  end if;
end $$;
