# Y5-4b — pgTAP rol dışı üyelik süpürmesi (paket kartı)

> **DURUM: KAPANDI 2026-12-07 — dört paket lider kabulünden geçti (pgTAP 115 dosya / 4 918 iddia, `Result: PASS`);
> kullanıcı onayıyla tek yerel commit, push Y5 aşama kapanışında.**
>
> **Onay kaydı (2026-12-07):** Kullanıcı onayı ("Onay, (a) ile aç") bu kartı, K-Y5-14 **(a)** seçimini ve "Aşama
> planında düzeltme" başlığındaki dokuz maddeyi birlikte kapsar. Onaydan sonra dosya listesi, kabul ölçütü ya da
> paket sayısı değişecekse onay yeniden alınır (F12 istisnası dışında).
>
> **Yürütme:** CLAUDE.md "Çalışma düzeni" — lider Fable 5.2 (efor `high`) kod yazmaz; her paket ayrı bir Opus 5.5 alt
> oturumudur (`start_session`, `user_asked`, `fresh`, `wake_when_done`; `use_worktree` yok — aynı klasör, `dev` dalı).
> Aşama planı: `docs/superpowers/plans/2026-12-06-y5-tek-yonetici-veritabani-plani.md` (Y5-4b satırı, Global
> Constraints, K-Y5-7, K-Y5-11).

**Hedef:** pgTAP (veritabanı testleri) dosyalarındaki öğretmen / veli / muhasebe ÜYELİK fikstürleri (testin kendi
kurduğu örnek veri) ve o kimliklerle koşan iddialar kalkar. Rol dışı üyelik yalnız duman dosyasında
(`147_y5_yonetici_duman.sql`) kalır: orada "rol dışı üyelik hiçbir satır göremez, hiçbir işlevi çağıramaz" kanıtı
tek yerde durur. Kurucu (`owner`) ve yönetici (`admin`) fikstürleri, okullar arası yalıtım iddiaları ve yapı
iddiaları AYNEN kalır (K-Y5-7, K-Y5-11).

**Yönetici ekranında görünür fark:** YOK. Migration, tohum, uygulama kodu ve sunucu programı değişmez; yalnız test
dosyaları, bir belge notu ve iki lider aracı.

**Yaklaşım:** Tek evre, dört paralel paket. **P1** duman dosyasına (r) bloğunu ekler (9 iddia), içeriği tamamen
duman dosyasında karşılanan iki dosyayı siler ve belge notunu yazar. **P2 / P3 / P4** süpürmeyi dosya numarasına
göre üçe bölünmüş listelerde yapar (30 + 23 + 32 dosya). Koşu boyunca hiçbir paket `supabase test db` ya da
`db reset` koşmaz (aşağıda "eşzamanlılık" ölçümü); herkes yalnız kendi dosyalarını
`node .claude/araclar/pgtap-dosya-kos.js` ile koşar. Tam takım kabulünü koşu sonunda lider ölçer.

**Taban:** HEAD `6f626337` (`dev`). Yerel katalog (2026-12-07): public tablo **72** · politika **103** (+ storage
13) · işlev **178** · tohumda 1 hesap / 1 üyelik (`owner`). pgTAP **117 dosya / 5 313 iddia**
(`supabase/tests/database/` 116 + `supabase/tests/veli_portali.sql`). Son migration damgası `20261211100000`
(değişmez — bu koşuda migration yok). Yeni npm paketi YOK.

## Kanıt (lider ölçtü, 2026-12-07; iki lider aracı, `docker exec supabase_db_anaokulu psql`, `git grep`)

| Olgu | Ölçüm |
|---|---|
| Rol dışı üyelik fikstürü | `node .claude/araclar/pgtap-rol-envanter.js --ozet` → **191 satır / 88 dosya** (üyelik değeri biçimi: `('<okul>','<kullanıcı>','<rol>'`). Dağılım: süpürülecek 85 dosyada **179** · `44_muhasebe_rol` 3 · `144_g114_profil_uyelik_rls` 6 · duman dosyası 3 (kalır) |
| Rol dışı kimlikle koşan iddia | **443 iddia satırı / 82 dosya** (araç `set local role` / `request.jwt.claims` / `pg_temp.…jwt…('<kullanıcı>')` geçişlerini izler; kimliği çözülemeyen iddia **0**). Dağılım: süpürülecek dosyalarda **404** · `44` 4 · `144` 8 · duman dosyası 27 (kalır) |
| Öbür iddia (kurucu, yönetici, postgres, anon, service_role, üyeliksiz kimlik) | 4 695 satır; üyeliksiz kimlikli 29 (`07`=9, `09`=1, `69`=1, `80`=1, `111`=5, `122`=2, `140`=10) |
| Rol dışı iddiaların türü (`database/`, duman dosyası hariç 409) | `throws_ok` 213 · `results_eq` 73 · `is_empty` 68 · `is` 53 · `ok` 1 · `isnt_empty` 1. Hemen hepsi OLUMSUZ ("yetkisiz", "0 satır"). Rol dışı kimlikle çağrılan ayrı public işlev ≈ 98, okunan ayrı tablo ≈ 66 |
| Rol dışı OLUMLU iddia (rol dışı üye bir şey GÖRÜR) | yalnız: `45_locations` veli 2 kampüs görür · `70_g26_riza_sema` öğretmen ve veli 4 `legal_texts` satırı görür · `114_g67_organization_settings` öğretmen 1 ayar satırı görür · `144` kendi profili / kendi üyelik satırı. Hepsi aşağıdaki 7 açık politikanın sonucu |
| Duman dosyası bugün ne ölçüyor | `plan(220)`, (a) … (q). Rol dışı için: 29 / 30 tabloda 0 satır + `organization_members` ve `profiles`ta tam 1 (kendi) satır (veli, öğretmen, muhasebe ayrı ayrı), iki depolama kovası, **yalnız ≈ 8 işlev çağrısı**, `current_location_ids` öğretmen ve muhasebe için boş (veli için iddia YOK). Yani süpürülen 404 iddianın davranış karşılığı duman dosyasında bugün YOK (tablo 30 / 66, işlev 8 / 98) |
| Rol kapısı taşımayan politika (public + storage, 116 politikadan) | 105'i `role_can(` çağırır · 4'ü `'owner'` sabiti taşır · **7'si rol kapısız**: `public.legal_texts.legal_texts_select` · `public.locations.locations_select` · `public.organization_settings.organization_settings_uye_select` · `public.organizations.organizations_select` · `public.profiles.profiles_update_own` · `public.user_legal_acceptances.user_legal_acceptances_select_own` · `storage.objects.org_logos_select`. İfadesinde `'teacher'` / `'parent'` / `'accounting'` sabiti taşıyan politika **0** |
| `authenticated` rolünün çağırabildiği public işlev | 178'in **129**'u (anon 1). 106'sı `role_can(` çağırır · 6'sı `'owner'` sabiti taşır · **17'si ikisini de taşımaz** (yorumdan arındırılmış gövde): `cari_egitim_yili`, `check_guardian_invariants`, `create_default_alert_config`, `create_default_location`, `current_org_ids`, `current_role`, `devamsizlik_sayisi`, `ef_rol_baglami`, `egitim_yili`, `hukuki_onay_ver`, `on_class_soft_delete`, `protect_last_active_location`, `request_ip`, `set_location_id_default`, `set_updated_at`, `sync_class_membership_trg`, `yol_cocuk_org_uyumlu` (tetikleyici işlevleri, saf yardımcılar, kimlik çözücüleri, kendi hukuki onayı) |
| Yapısal sorgular ısırıyor mu (mutasyon deneyi; `begin … rollback`) | üyelik-yeter bir politika eklenince 7 → **8** · kapısız bir DEFINER işlev + `grant execute … to authenticated` eklenince 17 → **18** · geri alma sonrası 0 / 0. Aynı iki ekleme duman dosyasının (r) bloklu kopyasına konunca: `plan 229, ok 227, not ok 2` (221 politika listesi, 223 işlev listesi); koşu sonrası veritabanında iz 0 / 0 |
| (r) bloğu denemesi | Duman dosyasının scratchpad kopyasına F1'deki 9 iddia eklendi: `plan 229, ok 229, not ok 0, hata 0`. İlk denemede iki liste iddiası `could not determine which collation to use for string comparison` hatası verdi (`pg_policies` ve `pg_proc` ad kolonları `"C"` harmanlamalı); soldaki sütuna `::text collate "default"` yazınca geçti |
| Eşzamanlılık | Aynı anda iki `npx -y supabase@2.122.0 test db` koşusundan biri `TestDbEnablePgtapError … duplicate key value violates unique constraint "pg_extension_name_index"` ile kesildi: komut pgTAP uzantısını koşu başında kurar, sonunda düşürür. `pgtap-dosya-kos.js` uzantıyı her dosyanın kendi `begin … rollback` bloğunda kurar: `--hepsi` → `Dosya 117, geçen iddia 5313, kalan dosya 0 — SONUÇ: GEÇTİ`; aynı anda üç koşu da geçti; koşu sonrası veritabanında pgTAP uzantısı 0, okul 1, hesap 1 |
| Satır sonu | 59 pgTAP dosyası çalışma ağacında CRLF, depoda LF (`autocrlf`); karışık satır sonlu dosya 0. HEAD ile satır sonu karşılaştırması anlamsız — araç yalnız karışık satır sonunu işaretler |
| `44_muhasebe_rol.sql` | `plan(7)`: muhasebe rolü rol kısıtından geçer · tanımsız rol `'muhasebe'` → `23514` `organization_members_role_check` · `hasnt_function accounting_children_list` · 4 muhasebe olumsuzu. Öbür iddia 3, hepsi duman dosyasında karşılanır ya da (r)'ye taşınır. Adını anan: `45_locations`, `48_lokasyon_okuma`, `86_g34_roller` yorumları (P3 aralığı) ve tarihsel `spike/…/d3-pgtap.json` |
| `144_g114_profil_uyelik_rls.sql` | `plan(8)`; 8 iddianın 8'i rol dışı kimlikle (öbür iddia **0**): veli / öğretmen kendi profilini ve kendi üyelik satırını görür, başkasını görmez; başka okulun velisi görmez. Duman dosyası (e) / (h) / (i) "tam 1 (kendi) satır" ve (c) "B yöneticisi 32 tabloda 0" aynı şeyi ölçüyor. Adını anan: `teknik-mimari.md` 2 satır, değişmez migration yorumu, tarihsel spike dökümü |
| `supabase/tests/veli_portali.sql` | `plan(15)`; rol dışı üyelik 2, rol dışı iddia 7, öbür iddia 8 (`kvkk_requests` yapı / kısıt / yalıtım). Aşama planı "silinir" diyordu; 8 iddia yaşadığı için SİLİNMEZ, süpürülür |
| Özel durumlar | `15_saglamlastirma`: `'teacher'` sabiti durum kısıtını sınayan bir `throws_ok` eklemesinin içinde (rol dışı iddia 0) · yalnız fikstür taşıyan (rol dışı iddia 0): `15`, `17_kura_rpc`, `98_g41_akis_c`, `128`, `129`, `130` · `61` ve `62`: `role_can('<rol>', …)` iddiaları postgres kimliğiyle (üyelik gerekmez) · `123_g79`: başka okulun öğretmeni "bu okulda üyeliği yok" kimliği olarak kullanılıyor · `organization_members` güncelleyen 2 deyim (`08`, `09`) yalnız `status` değiştirir; `set role = '<rol dışı>'` deyimi 0 |
| Üyelik tablosu kısıtları | `(organization_id, user_id)` tekil; okul başına tek kurucu kısıtı YOK (bir okulda birden çok `owner` satırı yazılabilir); rol kısıtı beş değeri kabul eder (K-Y5-7 — değişmez) |
| pgTAP dosyalarını okuyan bekçi testleri (`apps/web/tests`) | `rol-kalinti-bekcisi` (izin listesinde `83_g30_dekont`, `86_g34_roller`, `128_g87_analytics_b`, `146_y4_sinif_ogretmen_personel` — yokluk iddiaları; bayat izin kırmızıdır) · `platform-kimlik-kalinti-bekcisi` (`15_saglamlastirma`, `43_role_can`) · `abonelik-kalinti-bekcisi` (taban ≥ 100 dosya) · `satir-atif-bekcisi`. Bugün dördü yeşil (170 test) |
| Belgeler | `teknik-mimari.md`: `144_g114_profil_uyelik_rls` 2 satır, `44_muhasebe_rol` 0; "Y5-4b" iki yerde "ayrı koşu" diye anılıyor. `README`, `docs/*.md`, `docs/runbooks`, `legal`, `emails`: eşleşme 0. `.github/workflows/saas-ci.yml` yalnız `veli_portali.sql` adını anıyor (dosya kalır) |

## Kullanıcı kararı (onayda seçilir)

- **K-Y5-14 — Silinen olumsuz iddiaların duman dosyasındaki karşılığı.** Aşama planı "silinen her negatif testin
  yerine duman dosyasında karşılığı gösterilir" diyor. Süpürülecek 404 iddia ≈ 98 işlevi ve ≈ 66 tabloyu ROL DIŞI
  kimlikle deniyor; duman dosyası bugün 30 tablo ve ≈ 8 işlev deniyor.
  - **(a) Önerilen — yapısal karşılık.** Duman dosyasına 9 iddia (F1): "rol kapısı taşımayan politikalar tam şu 7",
    "`authenticated`in çağırabildiği kapısız işlevler tam şu 17", "hiçbir politika rol dışı rol sabiti taşımaz" +
    küçük davranış boşlukları. Yeni bir politika ya da işlev rol kapısı olmadan eklenirse duman dosyası kırmızıya
    döner (mutasyon deneyiyle kanıtlı). Bedeli: "öğretmen `X` işlevini çağırınca `yetkisiz` alır" türü 400 küsur
    DAVRANIŞ iddiası kalkar; güvence "her kapı `role_can` çağırıyor ve `role_can` öğretmen / veli / muhasebe için
    hep `false` dönüyor" zincirine dayanır (`43_role_can.sql` ve `95_g40_grant_paritesi.sql` bunu ölçmeyi sürdürür).
  - **(b) Davranış karşılığı.** Duman dosyasına ≈ 98 işlev çağrısı ve ≈ 35 tablo için daha fikstür eklenir. Duman
    dosyası birkaç katına çıkar; en az bir `high` paket daha, büyük olasılıkla iki koşu.
  - **(c) Süpürme yapılmaz.** Fikstürler ve 412 iddia yerinde kalır; K-Y5-11'in pgTAP yarısı iptal olur. Sıfır iş
    ve en geniş davranış güvencesi (rol kısıtı beş rolü kabul etmeyi sürdürdüğü için fikstürler çalışır). Bedeli:
    test takımı artık var olmayan üç rolü anlatmayı sürdürür; rol dışı üyelik "yalnız duman dosyasında" hedefi
    tutmaz; ileride rol değerleri kısıttan çıkarılırsa 88 dosya o gün süpürülür.

  Kart (a)'ya göre yazıldı. (b) ya da (c) seçilirse kart yeniden yazılır ve yeniden onaya gelir.

## Aşama planında düzeltme (bu kartla onaya gelir)

1. **Paket düzeni:** Y5-4b tek evre, dört paralel pakettir (P1 duman + silme + belge; P2 / P3 / P4 süpürme).
2. **Veritabanı kullanımı:** koşu içinde `supabase test db` ve `db reset` koşulmaz (eşzamanlı koşu pgTAP uzantısı
   yüzünden kesiliyor); paketler `node .claude/araclar/pgtap-dosya-kos.js <dosyalar>` kullanır. Aşama planının
   "`test db` `Result: PASS`" ölçütünü koşu sonunda lider ölçer.
3. **Sayılar:** plandaki "`'teacher'` 86, `'parent'` 59, `'accounting'` 22 dosya" rol SABİTİ taşıyan dosya
   sayısıdır. Ölçülen iş: 191 rol dışı üyelik satırı / 88 dosya, 443 rol dışı kimlikli iddia satırı / 82 dosya.
4. **"Karşılık" kısıtının yorumu:** K-Y5-14 (a) — karşılık iddia iddia değil, yapısaldır (F1).
5. **`supabase/tests/veli_portali.sql` silinmez** (silme özetinden çıkar): 8 iddiası yaşıyor; süpürülür.
6. **İki dosya silinir:** `44_muhasebe_rol.sql` (planda vardı) ve `144_g114_profil_uyelik_rls.sql` (yeni; süpürme
   sonrası iddiası kalmıyor). pgTAP **117 → 115 dosya**.
7. **`admin` fikstürleri durur** (K-Y5-7 teyidi): süpürme yalnız `teacher` / `parent` / `accounting` üyeliğidir.
8. **Belgelenen olgu (bu koşuda DEĞİŞMEZ):** rol dışı etkin bir üye, kendi okulunun `organizations`, `locations`,
   `organization_settings`, `legal_texts` satırlarını, kendi profilini ve hukuki onaylarını, okul logosunu
   okuyabilir (7 açık politika). Uygulamaya yalnız kurucu ve yönetici girebildiği için bugün ulaşılamaz; daraltma
   istenirse ayrı karardır (Kapsam dışı bulgu 1).
9. **İki lider aracı** depoya girer: `.claude/araclar/pgtap-dosya-kos.js`, `.claude/araclar/pgtap-rol-envanter.js`.

## Lider kararları (onayda bağlayıcı; itiraz edilebilir)

- **F1 — Duman dosyası (r) bloğu, 9 iddia; `select plan(220);` → `select plan(229);`.** Blok dosyanın sonuna, (q)
  bloğundan sonra, `select * from finish();` satırından önce eklenir; başlık yorumundaki blok dökümüne (r) satırı ve
  plan satırına `Y5-4b: 220→229` notu yazılır. İddialar (sırayla; kimlikler dosyanın mevcut fikstürü: A okulu
  `14700000-0000-0000-0000-00000000000a`, B okulu `…-00000000000b`, A kurucusu `a1470000-…-000000000001`, veli
  `c1470000-…`, öğretmen `d1470000-…`, muhasebe `e1470000-…`; kimlik geçişi dosyadaki `pg_temp.y5_jwt` kalıbıyla):
  1. postgres · `results_eq`: `pg_policies` (`schemaname in ('public','storage')`) içinde
     `coalesce(qual,'') || coalesce(with_check,'')` ifadesi `role_can\(` ile DE `'owner'` sabitiyle DE eşleşmeyen
     politikalar (`schemaname.tablename.policyname`, sıralı) tam olarak Kanıt tablosundaki **7** politikadır.
  2. postgres · `is`: aynı ifadesi `'(teacher|parent|accounting)'` sabitiyle eşleşen politika sayısı **0**.
  3. postgres · `results_eq`: `public` şemasında `prokind = 'f'`, `has_function_privilege('authenticated', oid,
     'execute')` doğru ve `regexp_replace(pg_get_functiondef(oid), '--[^\n]*', '', 'g')` gövdesi `role_can\(` ile de
     `'owner'` ile de eşleşmeyen işlev adları (sıralı) tam olarak Kanıt tablosundaki **17** addır.
  4. postgres · `throws_ok`: `organization_members` tablosuna (B okulu, veli hesabı, rol `'muhasebe'`) eklemek
     `23514` verir (`44_muhasebe_rol.sql` dosyasından taşınan "tanımsız rol reddedilir" iddiası).
  5. veli · `is`: `current_location_ids(A)` **0** satır döner ((q) bloğunda eksik olan rol).
  6. veli · 7. öğretmen · 8. muhasebe · `is`: `v_dashboard_stats` üzerinden A okulunun
     `active_children + class_count + staff_count` toplamı, satır yoksa 0 sayılarak, **0**.
  9. A kurucusu · `cmp_ok`: aynı toplam **> 0** (6 … 8'in olumlu eşi; boş kümeyle geçmediklerinin kanıtı).
  Harmanlama tuzağı: 1 ve 3'te soldaki sütun `::text collate "default"` ile yazılır (Kanıt tablosu). Bu iddialar
  bugünkü durumu sabitlediği için "önce kırmızı" görülemez; yerine **mutasyon kanıtı** istenir (P1 Kabul 3).
- **F2 — İki dosya bütünüyle silinir:** `44_muhasebe_rol.sql` (3 öbür iddia: rol kısıtı olumlusu rol dışı üyeliği
  gerektirir → kalkar; tanımsız rol → F1 madde 4; `hasnt_function accounting_children_list` duman dosyası (m)
  bloğunda zaten var) ve `144_g114_profil_uyelik_rls.sql` (öbür iddia 0; içerik duman dosyası (c) / (e) / (h) /
  (i) bloklarında).
- **F3 — Süpürme kuralı (fikstür).** Rol dışı her `organization_members` değeri silinir (deyimde başka değer
  kalmıyorsa deyimin tamamı). O kullanıcının `auth.users` (ve varsa `profiles`) satırı YALNIZ kimliği dosyada başka
  hiçbir yerde geçmiyorsa silinir; geçiyorsa hesap üyeliksiz kalır ve raporda adıyla yazılır. Rol dışı üyeliğe
  bağlı başka fikstür (yalnız o iddialar için kurulmuş satırlar) öbür iddialar kullanmıyorsa silinir, kullanıyorsa
  kalır.
- **F4 — Süpürme kuralı (iddia).** Rol dışı kimlikle koşan her iddia, kimlik geçiş satırları (`set local role`,
  `set_config` / `pg_temp.…jwt…`, eşleşen `reset role`) ve yalnız o iddiayı anlatan yorumlarıyla birlikte silinir.
  Süpürme sonrası dosyada eski rol dışı kimlikle koşan iddia KALMAZ (araçta "üyeliksiz" sayısı artmaz).
- **F5 — Okullar arası yalıtım korunur.** Başka okulun rol dışı üyesiyle yazılmış bir yalıtım iddiası ("B okulunun
  velisi A'nın satırını görmez", "bu okulda üyeliği olmayan kullanıcı") ancak aynı dosyada aynı tabloyu / işlevi
  başka okulun kurucusu ya da yöneticisiyle ölçen bir eşi varsa silinir. Eşi yoksa üyeliğin rolü `owner` yapılır,
  iddia kalır, başlığı ve yorumu yeni role göre düzeltilir (`123_g79_yardimci_null` H2 bu türdendir).
- **F6 — Kurucu / yönetici / postgres iddiası rol dışı satırı SAYIYORSA** (üye sayısı, liste, toplam): beklenen
  değer yeni fikstüre göre düzeltilir; 0 = 0 karşılaştırmasına düşen iddia için fikstür kurucu / yönetici satırıyla
  yeniden kurulur. İkisi de olmuyorsa işçi silmeden ÖNCE durur ve lidere sorar.
- **F7 — Rol dışı OLUMLU iddia** yalnız Kanıt tablosundaki 7 açık politika ya da 17 kapısız işlev için beklenir;
  bunlar silinir ve raporda listelenir. Bu listenin DIŞINDA bir tablo ya da işlevde rol dışı olumlu iddia çıkarsa
  işçi DURUR ve lidere bildirir (gerçek erişim bulgusu olabilir).
- **F8 — Dokunulmayanlar.** `role_can('<rol>', …)` iddiaları (`43`, `61`, `62` ve benzeri; postgres kimliğiyle,
  üyelik gerektirmez) · yapı / yokluk iddiaları (`has_*`, `hasnt_*`, bekçi izin listesindeki `83`, `86`, `128`,
  `146`, `15` satırları) · `admin`, `anon`, `service_role` ve üyeliksiz kimlikli iddialar · `43_role_can.sql`,
  `95_g40_grant_paritesi.sql` ve paket listelerinde olmayan her dosya.
- **F9 — Kısıt sınayan rol sabiti.** Rol dışı sabit, üyelik rolünü DEĞİL başka bir kısıtı sınayan deyimin içindeyse
  (`15_saglamlastirma` durum kısıtı) sabit `'owner'` yapılır; beklenen hata kodu ve kısıt adı aynı kalır.
- **F10 — Biçim.** Değişen her dosyada `select plan(N);` satırının yorumuna `Y5-4b: önce→sonra — gerekçe` eklenir
  (sayı değişmese de: `N→N — yalnız fikstür`); başlık yorumundaki fikstür / iddia dökümü yeni duruma göre
  düzeltilir; iddia numara etiketleri YENİDEN NUMARALANMAZ (boşluk kalır); dosyanın satır sonu türü korunur,
  birleşik satır bırakılmaz; `skip` / `todo` YOK. P3, `45_locations`, `48_lokasyon_okuma` ve `86_g34_roller`
  yorumlarındaki `44_muhasebe_rol.sql` adını aynı satırda "(Y5-4b'de kalktı)" notuyla işaretler ya da atfı kaldırır.
- **F11 — Belge notu (P1).** `teknik-mimari.md` içinde "Y5-4b" anan iki yere (kampüs notu ve Y5 tarihçe satırları)
  mevcut kalıpla tarihli not eklenir: süpürme yapıldı, rol dışı üyelik yalnız duman dosyasında, pgTAP 117 → 115
  dosya, 7 açık politika ve 17 kapısız işlev duman dosyası (r) bloğunda kilitli. `144_g114_profil_uyelik_rls.sql`
  anan iki satıra aynı satırda "dosya Y5-4b'de kalktı; karşılığı `147_y5_yonetici_duman.sql`" işareti eklenir.
  Anlatım yeniden YAZILMAZ (tam yeniden yazım Y10, K-YW-49); §19 satırlarına dokunulmaz.
- **F12 — İstisna (CLAUDE.md, 2026-11-18).** Kabul komutunda adı geçen bir bekçi test dosyasında yalnız sayım /
  liste iddiası güncellenecekse yeniden onay gerekmez: lider izni verir, karta not düşer, özetle bildirir.

## Silme listesi (birebir; onayla birlikte silinir)

- **Dosya (2):** `supabase/tests/database/44_muhasebe_rol.sql` · `supabase/tests/database/144_g114_profil_uyelik_rls.sql`.
- **Fikstür:** 85 dosyada 179 rol dışı üyelik değeri ve F3 kapsamındaki hesap / bağlı fikstür satırları.
- **İddia:** 85 dosyada rol dışı kimlikle koşan 404 iddia satırı (F5 ile `owner`a çevrilenler hariç) + iki silinen
  dosyanın 15 iddiası. Kesin sayı raporlardaki `plan()` farklarının toplamıdır.
- Yeni dosya: yok (iki lider aracı ve bu kart dışında).

## Paketler arası arayüz (önceden sabit)

- **Veritabanı:** hiçbir paket `supabase test db`, `db reset`, `supabase stop / start` koşmaz ve veritabanına
  kalıcı yazmaz. Her paket yalnız kendi dosyalarını `node .claude/araclar/pgtap-dosya-kos.js <dosyalar>` ile koşar
  (aynı anda koşan dosyalar birbirini bekler, hata vermez). P1'in mutasyon denemesi scratchpad kopyasıyla ve aynı
  araçla yapılır.
- **Dosya sınırı:** `147_y5_yonetici_duman.sql`, silinen iki dosya ve `teknik-mimari.md` P1'in; aşağıdaki üç liste
  P2 / P3 / P4'ün. `43_role_can.sql`, `95_g40_grant_paritesi.sql`, listelerde olmayan pgTAP dosyaları,
  `supabase/migrations/**`, `supabase/seed.sql`, `apps/**`, `packages/**`, `.claude/**` hiçbir paketin değildir.
- **Bekçi testleri** bütün `supabase/tests` klasörünü okur: başka paketin yarım işinden kırmızı çıkarsa işçi o
  dosyaya dokunmaz, raporlar.
- **Her brief'e yazılır:** bu projede işçi alt oturumsun, takım lideri değilsin; kodu sen yazarsın · depo dosyası
  yalnız Edit aracıyla değişir (önce Read) — betikle toplu düzenleme, `git checkout` / `git restore` / `git stash`
  YOK · her Edit sonrası birleşik satır ve satır sonu denetimi · araç koşusu bitmeden tur kapatılmaz, rapor sonuçla
  aynı turda yazılır · psql'e gidecek metin Write ile dosyaya yazılır, heredoc kullanılmaz · commit, dal, push yok ·
  gizli değer hiçbir çıktıya yazılmaz · `graphify update` koşulmaz (lider koşar) · alt ajan / yeni oturum yok ·
  belirsizlikte tahmin yürütme, dur ve lidere sor.

## Paketler

### P1 — Duman (r) bloğu, iki dosya silme, belge notu · efor `high`

**Değişir:** `supabase/tests/database/147_y5_yonetici_duman.sql` (F1) · `teknik-mimari.md` (F11).

**Silinir:** `supabase/tests/database/44_muhasebe_rol.sql` · `supabase/tests/database/144_g114_profil_uyelik_rls.sql` (F2).

**Kabul:**
1. `node .claude/araclar/pgtap-dosya-kos.js supabase/tests/database/147_y5_yonetici_duman.sql` →
   `plan 229, ok 229, not ok 0, hata 0` ve `SONUÇ: GEÇTİ`.
2. `git diff supabase/tests/database/147_y5_yonetici_duman.sql` → silinen satır yalnız `select plan(220);` ve
   güncellenen yorum satırları; (a) … (q) bloklarının iddia satırları değişmez.
3. Mutasyon kanıtı (scratchpad; depo dosyasına dokunmadan): duman dosyasının kopyasında (r) bloğundan ÖNCE (i)
   `expenses` tablosuna yalnız üyeliğe bakan bir `select` politikası ve (ii) kapısız bir `security definer` işlev +
   `grant execute … to authenticated` eklenir; `node .claude/araclar/pgtap-dosya-kos.js <kopya>` → `KALDI`, `not ok`
   tam **2** (F1 madde 1 ve 3). Çıktı raporda. Ardından
   `select count(*) from pg_policies where policyname like 'y54b%'` ve aynı önekle `pg_proc` sayımı → **0 / 0**.
4. `ls supabase/tests/database/44_muhasebe_rol.sql supabase/tests/database/144_g114_profil_uyelik_rls.sql` → iki
   dosya da yok; `git status --short -- supabase/tests` içinde P1'e ait yalnız iki `D` ve bir `M` satırı.
5. Karşılık tablosu (raporda): silinen iki dosyanın 15 iddiasının her biri için duman dosyasındaki karşılık bloğu
   ve iddia başlığı ya da "rol dışı üyelik gerektirir — kalktı" gerekçesi.
6. `node .claude/araclar/tablo-tara.js teknik-mimari.md` → §19 dışı üç sayaç 0. `git diff --stat teknik-mimari.md`
   yalnız ekleme / aynı satırda işaret gösterir; silinen anlatım paragrafı yok. `grep -c "Y5-4b" teknik-mimari.md`
   → en az **4** (bugün 2).
7. `apps/web` içinde `npx tsc --noEmit` → çıkış 0;
   `npx vitest run tests/rol-kalinti-bekcisi.test.ts tests/platform-kimlik-kalinti-bekcisi.test.ts tests/abonelik-kalinti-bekcisi.test.ts tests/satir-atif-bekcisi.test.ts`
   → geçer (başka paketin dosyasından gelen kırmızı raporlanır, dokunulmaz).

### P2 — Süpürme, dosya 02 … 42 · efor `high`

**Değişir (tam liste, 30 dosya; `supabase/tests/database/`, hepsi `.sql`; parantez: `plan` · rol dışı üyelik · rol
dışı iddia):** `02_domain_core` (19 · 2 · 5) · `03_operations` (10 · 2 · 5) · `04_fees` (7 · 2 · 1) ·
`05_lottery` (28 · 2 · 2) · `08_staff_classes` (7 · 3 · 4) · `09_children` (40 · 2 · 5) · `10_attendance`
(25 · 3 · 3) · `11_daily_reports` (49 · 2 · 12) · `12_dashboard` (28 · 1 · 11) · `13_fee_rpc` (44 · 2 · 4) ·
`14_payments_overdue` (45 · 2 · 4) · `15_saglamlastirma` (19 · 1 · 0) · `17_kura_rpc` (24 · 1 · 0) ·
`18_kura_islem` (84 · 1 · 3) · `21_kura_tutanak` (7 · 1 · 1) · `22_consents` (103 · 2 · 3) · `28_media_items`
(34 · 3 · 8) · `29_events` (24 · 2 · 5) · `30_announcement_templates` (23 · 2 · 6) · `31_child_health_profiles`
(41 · 2 · 9) · `32_medication_logs` (33 · 2 · 7) · `34_child_documents` (55 · 2 · 10) · `35_absence_notices`
(56 · 3 · 8) · `36_child_contacts` (57 · 2 · 8) · `37_staff_members` (42 · 3 · 4) · `38_staff_leaves` (49 · 2 · 9) ·
`39_service_routes` (52 · 2 · 5) · `40_expenses` (60 · 2 · 7) · `41_communication_logs` (35 · 2 · 4) ·
`42_route_counts` (9 · 2 · 2). Toplam: **60** üyelik · **155** iddia · öbür iddia 954 · üyeliksiz 1.

### P3 — Süpürme, dosya 45 … 86 · efor `high`

**Değişir (tam liste, 23 dosya):** `45_locations` (23 · 6 · 6) · `46_lokasyon_izolasyon` (48 · 3 · 2) ·
`47_lokasyon_damga` (28 · 1 · 2) · `48_lokasyon_okuma` (19 · 1 · 1) · `50_nakil_rpc` (21 · 1 · 1) · `54_drivers`
(60 · 2 · 4) · `55_driver_rpc` (63 · 1 · 5) · `56_driver_rota` (52 · 2 · 2) · `57_vasi_veli` (54 · 2 · 2) ·
`59_class_memberships` (48 · 2 · 1) · `60_bulletins_sema` (100 · 6 · 32) · `61_bulletins_rpc` (107 · 3 · 12) ·
`62_uyari_sema` (130 · 3 · 9) · `64_uyari_rpc` (120 · 3 · 9) · `69_g26_maskeleme_log` (21 · 3 · 5) ·
`70_g26_riza_sema` (75 · 3 · 5) · `72_g26_saklama` (184 · 1 · 4) · `73_g26_haklar` (107 · 3 · 15) ·
`74_g26_erisim_logu` (114 · 3 · 5) · `80_g30_bildirim_sayaclari` (26 · 4 · 4) · `81_g30_gelir` (59 · 3 · 9) ·
`83_g30_dekont` (44 · 5 · 10) · `86_g34_roller` (13 · 3 · 7). Toplam: **64** üyelik · **152** iddia · öbür iddia
1 364 · üyeliksiz 2. Ek iş: F10'daki `44_muhasebe_rol.sql` yorum atıfları (`45`, `48`, `86`).

### P4 — Süpürme, dosya 96 … 146 ve `veli_portali.sql` · efor `high`

**Değişir (tam liste, 32 dosya):** `96_g41_sema_a` (54 · 1 · 2) · `96_g41_sema_b` (90 · 1 · 4) · `98_g41_akis_a`
(141 · 1 · 4) · `98_g41_akis_b` (143 · 1 · 3) · `98_g41_akis_c` (101 · 1 · 0) · `100_g45_evrak_katalog`
(32 · 2 · 3) · `101_g45_uyum` (12 · 2 · 2) · `104_g57_sql_borc_a` (8 · 2 · 1) · `105_g57_veli_silme` (16 · 2 · 2) ·
`108_g46_kayit_belgeleri` (37 · 2 · 6) · `112_g64_import_children` (37 · 1 · 1) · `113_g66_sube_dagitimi`
(41 · 1 · 3) · `114_g67_organization_settings` (20 · 1 · 2) · `115_g67_yil_devri` (81 · 1 · 2) · `116_g68_veliler`
(32 · 1 · 3) · `117_g69_veri_disa_aktarma` (66 · 1 · 2) · `123_g79_yardimci_null` (30 · 2 · 2) ·
`124_g85_import_staff` (18 · 1 · 1) · `125_g86_komut_arama` (21 · 2 · 4) · `127_g87_analytics_a` (29 · 1 · 2) ·
`128_g87_analytics_b` (9 · 1 · 0) · `129_g88_ice_aktarma_servis_aidat` (39 · 1 · 0) ·
`130_g88_taslak_paylasim_devir_borc` (5 · 2 · 0) · `131_g89_aidat_kalemler` (68 · 3 · 4) ·
`132_g89_uretilen_belgeler` (40 · 4 · 8) · `136_g99_finans_katalog` (115 · 3 · 6) · `137_g99_gelir_gider_kolonlar`
(83 · 2 · 4) · `142_g114_duyuru_hedef_rls` (7 · 3 · 6) · `143_g114_saglik_cikti_kaydi` (8 · 3 · 3) ·
`145_y4_gorusme_notlari` (47 · 3 · 9) · `146_y4_sinif_ogretmen_personel` (23 · 1 · 1) — hepsi
`supabase/tests/database/` altında — ve `supabase/tests/veli_portali.sql` (15 · 2 · 7). Toplam: **55** üyelik ·
**97** iddia · öbür iddia 1 380 · üyeliksiz 0. Dikkat: `142` (7 iddianın 6'sı) ve `143` (8'in 3'ü) süpürme sonrası
çok küçülür; iddiası kalmayan dosya çıkarsa işçi dosyayı SİLMEZ, durur ve lidere sorar.

### P2 / P3 / P4 ortak kabul (her paket kendi dosya listesiyle)

1. `node .claude/araclar/pgtap-dosya-kos.js <paketin bütün dosyaları>` → her dosya `GEÇTİ`, son satır
   `kalan dosya 0 — SONUÇ: GEÇTİ`.
2. `node .claude/araclar/pgtap-rol-envanter.js --karsilastir <paketin bütün dosyaları>` → çıkış kodu 0; `!` ile
   başlayan satır yok; her dosya satırında `rol dışı üyelik N→0` ve `rol dışı iddia N→0`; son satırda
   `uyarılı dosya 0`. (Araç `!` verir: öbür iddia AZALDIYSA, üyeliksiz kimlikli iddia ARTTIYSA, kimliği çözülemeyen
   iddia ya da karışık satır sonu varsa. F6'nın son cümlesindeki lider izni olmadan `!` kabul edilmez.)
3. `grep -nE "'[0-9a-f-]{36}'\s*,\s*'[0-9a-f-]{36}'\s*,\s*'(teacher|parent|accounting)'" <paketin bütün dosyaları>`
   → **0** satır.
4. `grep -LE "^select plan\([0-9]+\);.*Y5-4b" <paketin bütün dosyaları>` → boş çıktı (F10: her dosyanın plan
   satırında not var; bugün 117 dosyanın hepsinde plan satırı tek satırdır ve hiçbiri bu notu taşımaz).
5. `grep -nE "'(teacher|parent|accounting)'" <paketin bütün dosyaları>` çıktısında kalan her satır raporda F8 / F9
   türüyle gerekçelidir (`role_can` argümanı, kısıt sınaması, yorum).
6. `git diff -- supabase/tests | grep -cE "^\+.*\b(skip|todo)\("` → **0**.
7. Rapor tablosu, dosya başına: `plan` önce → sonra · silinen üyelik değeri · silinen iddia sayısı · F5 ile `owner`a
   çevrilen iddialar (başlığıyla) · F6 ile beklenen değeri değişen iddialar (önce → sonra) · F7 kapsamında silinen
   olumlular · üyeliksiz bırakılan hesaplar. Dosya başına `plan` düşüşü = silinen iddia sayısı (döngüyle üretilen
   iddialar ayrıca belirtilir).
8. `apps/web` içinde `npx tsc --noEmit` → çıkış 0;
   `npx vitest run tests/rol-kalinti-bekcisi.test.ts tests/platform-kimlik-kalinti-bekcisi.test.ts tests/abonelik-kalinti-bekcisi.test.ts tests/satir-atif-bekcisi.test.ts`
   → geçer (başka paketin dosyasından gelen kırmızı raporlanır, dokunulmaz).

## Review Focus (bu koşuya özgü)

1. **Yalıtım iddiası süpürmeyle birlikte gider** (başka okulun velisiyle yazılmış tek "okullar arası" iddia silinir,
   yerine eş kalmaz) → F5 + ortak kabul 2 (`öbür iddia` azalmaz) + rapor tablosundaki "`owner`a çevrilen" sütunu;
   lider `--iddialar` dökümünü HEAD ile karşılaştırır.
2. **İddia sahipsiz kimlikle kalır** (üyelik silinir, iddia durur; "yetkisiz" artık rol yüzünden değil üyelik
   yokluğundan gelir ve test yanlış şeyi kanıtlar) → F4 + ortak kabul 2 (`üyeliksiz` artmaz).
3. **Kurucu iddiası boş kümeyle geçer** (sayılan rol dışı satır silinince `0 = 0`) → F6 + rapor "beklenen değeri
   değişen" sütunu; lider beklenen değeri 0 olan her değişmiş iddiayı tek tek okur.
4. **Yapısal karşılık ısırmaz** (düzenli ifade gevşek yazılır; yeni kapısız politika ya da işlev fark edilmez) → P1
   Kabul 3 mutasyon kanıtı; lider mutasyonu kendisi yineler.
5. **Bekçi izin listesi bayatlar** (`83`, `86`, `128`, `146`, `15` içindeki yokluk iddiası yanlışlıkla silinir →
   bekçi kırmızı; ya da silinen dosya sayım tabanını düşürür) → F8 + dört bekçi testi her pakette ve lider
   kabulünde.

## Lider kabulü (koşu sonunda)

`git diff --name-only` paket dosya listelerine karşı ölçülür · her paketin kabul ölçütü tek tek yeniden koşulur ·
`node .claude/araclar/pgtap-rol-envanter.js --ozet` → `TOPLAM dosya 115`, `rol dışı üyelik 3 satır / 1 dosya`,
`kimliği çözülemeyen iddia 0`, `karışık satır sonlu dosya 0`, `ROL DIŞI TAŞIYAN (1): 147_y5_yonetici_duman` ·
`--karsilastir` (bütün takım) `uyarılı dosya 0` (izinli F6 durumları kartta adıyla) ·
`npx -y supabase@2.122.0 db reset` → `test db` → `Files=115`, `Result: PASS`, `Tests` = 5 313 − 15 + 9 − (P2 / P3 /
P4 raporlarındaki `plan` düşüşlerinin toplamı) · katalog sayımı değişmedi (72 / 103 / 13 / 178) ·
`git status --short` içinde `supabase/migrations`, `supabase/seed.sql`, `apps`, `packages` satırı yok · `apps/web`
içinde `npx tsc --noEmit`, tam `npx vitest run`, `npm run lint`, `npm run build`, `npm run check:bundle`,
`npm run check:headers` · e2e KOŞULMAZ (migration, tohum, uygulama ve sunucu programı değişmiyor) · P1 mutasyon
kanıtı yinelenir · `graphify update .` · CLAUDE.md damga satırı değişmez (migration yok) · Y5-4 kartına commit
kimliği `6f626337` · aşama planına dokuz düzeltme ve K-Y5-14 · hafıza · 5 satırlık özet · commit yalnız kullanıcı
onayıyla (push Y5 aşama kapanışında).

## Kapsam dışı bulgular

1. Rol dışı etkin üye 7 açık politika üzerinden kendi okulunun adını, kampüslerini, ayar satırını, hukuki metinleri
   ve logosunu okuyabilir (düzeltme 8). Bu koşu davranışı değiştirmez, yalnız listeyi duman dosyasında kilitler.
2. `teknik-mimari.md` içindeki "10 fonksiyonda `authenticated` doğrudan EXECUTE'u kilitlidir" listesi düşmüş
   işlevleri hâlâ sayıyor (Y5 belge yeniden yazımının işi; bu koşu yalnız `144` atfını işaretler).

## Koşu kaydı (lider)

- **2026-12-07 — kart yazıldı.** Ölçümler Kanıt tablosunda. İki lider aracı yazıldı ve sınandı
  (`pgtap-dosya-kos.js --hepsi` → 117 dosya / 5 313 / GEÇTİ; `pgtap-rol-envanter.js --karsilastir` temiz ağaçta
  `değişen dosya 0`, çıkış 0). İşçi oturumu açılmadı.
- **2026-12-07 — onay ve açılış.** Kullanıcı kartı, K-Y5-14 (a)'yı ve dokuz plan düzeltmesini onayladı ("Onay, (a)
  ile aç"). Lider kimliği `claude-fable-5-2`, efor `high` (`get_session`). Açılış tabanı: HEAD `6f626337`, `dev`,
  çalışma ağacında yalnız bu kart ve iki lider aracı; envanter 191 üyelik / 88 dosya, 443 iddia; veritabanı kabı
  çalışıyor. Dört işçi oturumu aynı anda açıldı (`start_session`, `user_asked`, `fresh`, `wake_when_done`); dördünde
  model `claude-opus-5-5`, efor `high` doğrulandı (`get_session`): P1 `y54b-p1`
  (`local_1c9a7e3a-b6ea-4187-9321-76a884be0f6d`) · P2 `y54b-p2` (`local_30dffc12-f828-49bf-ba41-693ccb8a02b1`) ·
  P3 `y54b-p3` (`local_1995a139-03a8-48ec-af77-8703a9c797b6`) · P4 `y54b-p4`
  (`local_b835a03d-1baf-4cec-9da0-c517776842f6`). Y5-4'ten açık `fetchMembers\b` kutusu bu onayda anılmadı; açık
  kaldı.
- **2026-12-07 — işçi sonuçları (dördü ilk turda bitti; geri gönderim 0).**
  - **P1:** `147_y5_yonetici_duman.sql` `plan(220)` → `plan(229)`, (r) bloğu 9 iddia (iki liste iddiasında sol kolon
    `::text collate "default"`); `44_muhasebe_rol.sql` ve `144_g114_profil_uyelik_rls.sql` silindi (144'ün 15
    iddiası için karşılık tablosu raporda: duman (c) / (e) / (h) / (i) / (m) / (r) ya da "rol dışı üyelik gerektirir
    — kalktı"); `teknik-mimari.md` 11 satır eklendi, 2 satır aynı yerde değişti.
  - **P2 (30 dosya, 02 … 42):** `plan` −154; 60 üyelik satırı, 155 rol dışı iddia kalktı. F5 dönüşümü 1:
    `08_staff_classes` (öbür okulun velisi → `owner`, sorgu okul süzgeci aldı).
  - **P3 (23 dosya, 45 … 86):** `plan` −140; 64 üyelik satırı kalktı; 152 rol dışı iddianın 140'ı silindi, 12'si
    kimlik değiştirdi (aşağıdaki karar 1).
  - **P4 (31 dosya, 96 … 146 ve `veli_portali.sql`):** `plan` −95; 55 üyelik satırı, 97 rol dışı iddia kalktı. F5
    dönüşümü 1: `123_g79_yardimci_null` (öğretmen → `owner`). `101_g45_uyum` 21 → 19, `142_g114_duyuru_hedef_rls`
    7 → 1, `veli_portali` 15 → 8.
  - Toplam `plan` farkı: −15 (silinen iki dosya) + 9 (duman) − 154 − 140 − 95 = **−395** (5 313 → 4 918).
- **2026-12-07 — lider kararları (işçilerin açık soruları; diff okunarak verildi).**
  1. `60_bulletins_sema` (95) … (100) ve (104) … (109): 12 "yazma kilidi … 42501" iddiası silinmedi, veli
     kimliğinden öbür okulun kurucusu kimliğine taşındı — **KABUL.** Dosyanın `'42501'` bekleyen tek 12 iddiası
     bunlardır ve kilit kimlikten bağımsız bir grant kilididir; silinseydi kolon kilidi ölçümsüz kalırdı.
  2. `98_g41_akis_b` #140 ve `98_g41_akis_c` #5 (artık üyeliği olmayan hesabın `actor_id`'siyle çağrı, beklenen
     `yetkisiz`; başlık "üyeliği olmayan" oldu) — **KALIR.** F8 kapsamı (üyeliksiz kimlik).
  3. `117_g69_veri_disa_aktarma` #61 (dışa aktarma öncesi denetim satırı sayısı 0) — **KALIR.** Aynı dosyadaki
     "aktarma sonrası sayı" iddiasının tabanıdır.
  4. `132_g89_uretilen_belgeler` birleşik `ok(...)` iddiasının öğretmen yarısı çıktı, kurucu yarısı kaldı —
     **KABUL** (F6).
  5. `08_staff_classes` "askıya alınan öğretmen" iddiası silindi — yeni iş açılmadı: askıya alınmış yönetici
     ölçümü `10`, `11`, `13`, `14`, `80` dosyalarında, askıya alma güncellemesi `09`'da yaşıyor.
  6. `30` (#14 başlığı) ve `37` ((42) `userId` artık üyeliksiz hesap) notları bilgi içindir; değişiklik istenmedi.
- **2026-12-07 — araç düzeltmesi (lider).** P4 bildirdi: `pgtap-rol-envanter.js` `101_g45_uyum.sql` içindeki bir
  YORUMDA geçen `select plan(12)` metnini plan satırı sanıyordu (kartın Kanıt tablosundaki 101 `plan` değeri bu
  yüzden 12 yazıldı; gerçek 21). Plan deseni satır başına çapalandı (`^\s*select\s+plan\(` + `m` bayrağı). Düzeltme
  sonrası `--karsilastir` toplamı −395 ve `test db` sayımıyla birebir.
- **2026-12-07 — lider kabulü (hepsi lider koşusu).**
  - Sahiplik: `git status --short` 87 `M` (85 süpürülen + duman dosyası + `teknik-mimari.md`), 2 `D` (44, 144),
    3 `??` (bu kart, iki lider aracı); paket listeleri dışında dosya yok; `supabase/migrations`, `supabase/seed.sql`,
    `apps`, `packages` satırı 0.
  - `pgtap-rol-envanter.js --ozet`: `TOPLAM dosya 115 · rol dışı üyelik 3 satır / 1 dosya · rol dışı kimlikli iddia
    31 / 1 dosya · öbür iddia 4712 · üyeliksiz kimlikli iddia 29 · kimliği çözülemeyen iddia 0 · karışık satır sonlu
    dosya 0`; `ROL DIŞI TAŞIYAN (1): 147_y5_yonetici_duman`.
  - `--karsilastir`: `değişen dosya 88 · plan -395 · rol dışı üyelik -188 · rol dışı iddia -412 · öbür iddia +17 ·
    üyeliksiz 0 · uyarılı dosya 0`, çıkış 0. (+17 öbür iddia dosya dosya: `60_bulletins_sema` +12 (karar 1), duman dosyası
    +5, `123_g79_yardimci_null` +2 ve `08_staff_classes` +1 (F5 dönüşümleri), silinen `44_muhasebe_rol` −3; başka
    dosyada öbür iddia sayısı değişmedi.)
  - `npx -y supabase@2.122.0 db reset` çıkış 0 → `test db`: `Files=115, Tests=4918`, `Result: PASS`.
  - Katalog (`db reset` sonrası): tablo 72 / politika 103 / storage politikası 13 / işlev 178; hesap 1, üyelik 1;
    pgTAP uzantısı 0.
  - Mutasyon (gerçek duman dosyasının scratchpad kopyası; kapısız bir politika ve kapısız bir DEFINER işlev
    eklenerek): `plan 229, ok 227, not ok 2` — kırılanlar 221 (politika listesi) ve 223 (işlev listesi); deneme
    izleri 0 / 0.
  - Ortak kabul (85 süpürülen dosya): K3 rol dışı üyelik araması 0 satır · K4 `plan` notu eksik dosya 0 · K6
    `skip` / `todo` 0 · K5 kalan rol sabitleri gerekçeli (`61` ve `62` içindeki `role_can('<rol>', …)` satırları;
    `37`, `83`, `86`, `101` içinde yorum) · `44_muhasebe_rol` anan üç dosyada "(Y5-4b'de kalktı)" işareti var.
  - `apps/web`: `npx tsc --noEmit` çıkış 0 · tam `npx vitest run` 398 dosya / 7 349 test, çıkış 0 · `npm run lint`
    çıkış 0 · `npm run build` çıkış 0 · `check:bundle` 249,42 KB / 296 KB · `check:headers` BAŞARILI.
  - e2e koşulmadı (migration, tohum, uygulama ve sunucu programı değişmedi). F12 izni kullanılmadı (bekçi test
    dosyası değişmedi).
  - Aşama planına dokuz düzeltme ve K-Y5-14 işlendi; Y5-4 kartına `6f626337` yazıldı.
- **İşçilerin kapsam dışı notları (düzeltilmedi; Y5 belge / test temizliğine girdi):** `teknik-mimari.md` §19'da
  önceden var olan 1 eksik tablo hücresi · `40`, `41`, `42`, `62`, `86`, `101` dosyalarında bayat tarihçe yorumları
  · `veli_portali.sql` içinde Y5-1'den kalan kullanılmayan iki hesap ve "Veli Yeni" kaydı · `127_g87_analytics_a`
  içinde önceden var olan üyeliksiz hesap.

## Onay

- [x] Kart (dört paket, F1 … F12, silme listesi) — kullanıcı onayı 2026-12-07
- [x] K-Y5-14 — silinen olumsuz iddiaların karşılığı: **(a) yapısal** — kullanıcı onayı 2026-12-07
- [x] Aşama planında düzeltme 1 … 9 — kullanıcı onayı 2026-12-07; aşama planı dosyasına koşu sonunda lider işler
- [x] (Y5-4'ten açık) P3 Kabul 6 desen düzeltmesi (`fetchMembers` → `fetchMembers\b`) — kullanıcı 2026-12-08: "Evet"; Y5-4 kartına işlendi
- [x] Commit — kullanıcı talimatı 2026-12-07 ("Çalışma ağacındaki değişiklikleri anlamlı bir mesajla commit edin");
  çalışma ağacının tamamı tek commit (bu kart ve iki lider aracı dahil)

**Commit.** Kullanıcı onayıyla 2026-12-07 (tek yerel commit; push Y5 aşama kapanışında). Commit kimliği `58cc1664`
(Y5-5 koşusunun sonunda 2026-12-08'de bu satıra yazıldı; Y5-4 kartına `6f626337` o commit'te yazılmıştı).
