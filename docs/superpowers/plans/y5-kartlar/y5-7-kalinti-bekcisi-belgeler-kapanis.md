# Y5-7 — Kalıntı bekçisi, süpürme, belgeler, kapanış (paket kartı)

> **DURUM: KAPANDI 2026-12-08 — dört paket kabul edildi (geri gönderim 1: P1'e tek karakterlik biçim düzeltmesi); tek
> yerel commit (kullanıcı onayı "Onay, commit et"). "Y5 kapanışı" adımları ayrı onaylarla yapılır.** Lider kabulü
> "Koşu kaydı"ndadır. Onay kaydı: kullanıcı kartı önerilen seçimlerle onayladı
> ("Onay, başlat") — **K-Y5-19 (a)** (veritabanı işlev gövdelerindeki yorumlar bu koşuda değişmez; liste belgeye
> yazılır) ve **K-Y5-20 (a)** (mazeret belgesi yolu Y7 planına girdi olur). Onay; bu kartı, "Aşama
> planında düzeltme" başlığındaki dokuz maddeyi, K-Y5-19 ve K-Y5-20 seçimlerini ve "Silme listesi"ni birlikte kapsar.
> Onaydan sonra dosya listesi, kabul ölçütü ya da paket sayısı değişecekse onay yeniden alınır (F12, F13 ve 2026-11-18
> sayım istisnası dışında).
>
> **Yürütme:** CLAUDE.md "Çalışma düzeni" — lider Fable 5.2 (efor `high`) kod yazmaz; her paket ayrı bir Opus 5.5 alt
> oturumudur (`start_session`, `user_asked`, `fresh`, `wake_when_done`; `use_worktree` yok — aynı klasör, `dev` dalı).
> Aşama planı: `docs/superpowers/plans/2026-12-06-y5-tek-yonetici-veritabani-plani.md` (Y5-7 satırı, "Y5 kapanışı"
> paragrafı, Global Constraints). Emsal kartlar: `y4-kartlar/y4-11a-…` (bekçi + yorum süpürmesi; F7 yorum kuralı ve
> "Lider kusurları"), `y4-kartlar/y4-11b-…` (belgelerde yama; aşama kapanışı adımları).

**Hedef:** Y5'in altı sökümünden (Y5-1 … Y5-6) geriye kalan izler kapanır ve geri sızmaları kalıcı denetime bağlanır:
(1) rol kalıntı bekçisi Y5'te silinen adları ve rol dışı rol sabitlerini ölçer; (2) çağıranı kalmamış kod silinir;
(3) artık var olmayan nesneleri varmış gibi anlatan yorumlar düzelir; (4) `teknik-mimari.md` ve README'ler Y5 sonu
durumunu söyler. Koşu commit'inden sonra Y5 aşaması kapanır (ayrı onaylarla: kural commit'i, toplu push).

**Yönetici ekranında görünür fark:** YOK. Bu koşu ekran, metin ya da veritabanı davranışı değiştirmez. Silinen kod
ölüdür: sunucu `mfa_gerekli` hatasını artık hiç üretmiyor, `createdBy` alanını hiçbir ekran okumuyor.

**Yaklaşım:** Dört paket, TEK evre, dördü paralel. P1 ölü kod sökümü + bekçi (önce kırmızı) ‖ P2 kaynak tarafı (yorum
süpürmesi + ölü `createdBy` okumaları) ‖ P3 test tarafı (yorum süpürmesi + ölü sahteler) ‖ P4 belgeler. Paketler
birbirinin dosyasına dokunmaz. Migration YOK; `db reset`, `test db`, `npm run build` ve e2e'yi hiçbir paket koşmaz —
lider koşar.

**Taban:** HEAD `f1c16929` (`dev`; origin'in 10 commit önünde). Çalışma ağacında yalnız lider dosyaları: bu kart ve
iki araç (`.claude/araclar/yorum-kalinti-tara.js` `--y5` bayrağı, yeni `.claude/araclar/yorum-disi-fark.mjs`). Yerel
katalog (2026-12-08): public tablo **72** · politika **103** (+ storage 13) · işlev **178** · görünüm 2 · üyelik
`owner` 1 · pgTAP 116 dosya / 4 952 iddia · vitest 399 dosya / 7 199 test · e2e 30 spec 57 / 57 · sunucu programı 16.
Son migration damgası `20261212100000` (DEĞİŞMEZ). Yeni npm paketi YOK.

## Kanıt (lider ölçtü, 2026-12-08; `docker exec supabase_db_anaokulu psql`, `git grep`, scratchpad sayım betikleri)

| Olgu | Ölçüm |
|---|---|
| Lider oturumu | model `claude-fable-5-2`, efor `high` (`get_session`) |
| Bekçi bugün | `apps/web/tests/rol-kalinti-bekcisi.test.ts`: 65 desen, izin listesi 12, "yaşayan adlar" 24 (dördü Y5'te silindi: `role === 'teacher'`, `role === 'accounting'`, `from('invitations')`, `accounting_children_list`); 11 kapsam (`supabase/migrations` taranmaz) |
| 40 yeni desenle tarama (F1 listesi; bekçinin kendi yardımcısı `kalinti-tarama.ts` ile, yorum dışı) | **33 dosya / 124 satır**: P1'in sökeceği 13 dosya (F3 … F5) + izin listesine girecek 20 dosya (F2). Başka dosya yok |
| Y5-6'nın sildiği adlar | `yazdiran`, `resolvedByName`, `kararVeren`, `fetchUretenAdlari`, `uretenAd`, `resolveMudurAdi` yorum dışı **0**; `fetchProfileNames` yalnız 5 yorumda |
| Rol dışı rol sabiti (yorum dışı) | `'teacher'` 19 satır / 8 dosya · `'parent'` 13 / 8 · `'accounting'` 18 / 8 — hepsi şu 8 dosyada: `packages/shared/src/roles.ts`, `supabase/functions/_shared/rol-mantik.ts`, `tests/functions/rol-mantik.test.ts`, `tests/shared-alias.test.ts`, pgTAP `43`, `61`, `62`, `147` |
| Rol CHECK kısıtı | `organization_members_role_check` beş değerle duruyor (aşama planı Global Constraints: daraltılmaz) |
| `mfa_gerekli` | katalogda bu hatayı yükselten işlev **0**; `supabase/functions` içinde 0 satır; istemcide eşleme 4 kaynak satırı (`data-export/messages.ts` 2, `guardians/disa-aktarim.ts` 1, `guardians/messages.ts` 1) + 4 test dosyası |
| `ROL_KUMELERI` | `adminler` 18 satır / 8 dosya · `personel` 12 / 4 · `adminlerVeMuhasebe` 2 / 2 (`manage-finance-documents/index.ts`, `roller-bekci.test.ts`); üç küme de `['owner', 'admin']` |
| `_shared/hukuki-surum.ts` | sunucu programı ithal etmiyor (tek kullanıcısı `accept-invite` Y4-9c'de silindi); okuyan iki test: `tests/functions/hukuki-surum.test.ts`, `tests/legal-sql-paritesi.test.ts`; adını yalnız yorumda anan 6 dosya |
| `createdBy` | `apps/web/src` içinde `.createdBy` OKUYAN **0**; tanım + eşleme 5 `api.ts` (announcements, bulletins, calendar, communication, documents) + vitrin fikstürü; test fikstürü 15 dosya |
| Yorum taraması (`node .claude/araclar/yorum-kalinti-tara.js --siki --y5 --ozet`) | toplam 265 · işaretli 199 · **işaretsiz 66 satır / 41 dosya** (`apps/web/src` 15 / 13 · `apps/web/tests` 2 / 2 · `packages/shared/src` 2 / 2 · `supabase/functions` 1 / 1 · `supabase/tests` 46 / 23). `--y5` bayraksız sonuç değişmedi (gevşek 0; sıkı 1) |
| Katalog gövde yorumları | 178 işlevin 138'i yorum taşıyor; rol dönemini ya da düşen bir adı anlatan yorum **18 işlevde ≈ 30 satır**: `cancel_invoice`, `create_staff_leave`, `get_child_health_summary`, `get_org_health_consent_status`, `get_org_health_roster`, `get_org_route_child_counts`, `import_staff`, `record_kvkk_request`, `resolve_absence_notice`, `resolve_child_contact`, `resolve_staff_leave`, `save_attendance`, `save_daily_bulletin`, `save_daily_reports`, `save_expense`, `save_health_profile`, `save_income`, `submit_payment_receipt`. Kod satırında rol dışı sabit ya da düşen ad **0**. Bu 18'den en az ikisi (`cancel_invoice`, `get_org_route_child_counts`) alt sorgulu `not in` taşıyor — yeni migration'a olduğu gibi taşınamaz (`migration-not-in-guard`) |
| Mazeret belgesi yolu | `absence_notices.document_path` kolonu duruyor, dolu satır 0; `create_absence_notice` `p_document_path` alıyor; mazeret kaydı penceresi belge göndermiyor; `bekleyen-mazeretler.tsx` belge bağlantısını yalnız kolon doluysa çiziyor (ulaşılamaz dal) |
| Sabit rollü politikalar | `role_can` yerine `'owner'` / `'admin'` sabitiyle yazılmış 4 politika: `bulletin_child_notes_staff_select`, `bulletin_photos_staff_select`, `class_memberships_staff_select`, `daily_bulletins_staff_select` (`86_g34_roller` (12) "dondurulmuş borç" sayıyor; davranış doğru) |
| Test yardımcıları | `membership(` / `orgValue(` çağrısı 961 satır / 87 test dosyası |
| Belgeler | `teknik-mimari.md` 8 787 satır: §4 "Çok Kiracılılık" (4.1 … 4.6), §5 "Üyelik, Roller ve Yetkiler" (5.1 … 5.5), §7 "Veri Modeli". `README.md` 325 satır, `README.en.md` 332 satır; "Roller ve yetkiler" bölümü hâlâ "Bu hesap türü artık kullanılmıyor" ekranını anlatıyor (Y5-5b'de kalktı); "Yol haritası ve durum" Y4 sonunda kalmış |
| Yeni araç sınaması | `yorum-disi-fark.mjs`: temiz ağaçta `ayni` · yalnız yorum değişince `ayni` · bir kod satırı eklenince `FARK` (deneme dosyası geri yüklendi) |

## Kullanıcı kararları (onayda seçilir)

- **K-Y5-19 — Veritabanı işlevlerinin İÇİNDEKİ bayat yorumlar.** 18 işlevin gövdesinde öğretmen / veli / muhasebe
  dönemini anlatan ≈ 30 yorum satırı var. Bunlar kaynak dosyada değil veritabanındadır; düzeltmek için 18 işlevi
  yeniden yaratan bir migration (veritabanı değişiklik dosyası) gerekir. Kod satırları doğru; yalnız açıklamalar eski.
  - **(a) Önerilen — bu koşuda dokunulmaz.** İşlev listesi `teknik-mimari.md`ye "bilinen bayat gövde yorumları" notu
    olarak yazılır (P4); her işlev, bir sonraki gerçek değişikliğinde temizlenir (Y5-6 F6 ve Y4-11a F9 emsali).
    Gerekçe: 18 güvenlik işlevini yalnız açıklama için yeniden yaratmak davranış kazancı vermez; en az ikisi yeni
    dosyaya olduğu gibi taşınamıyor (kod satırı da değişmek zorunda kalır). Yöneticinin göreceği hiçbir fark yok.
  - (b) Ayrı küçük koşu **Y5-7b**: tek migration, yalnız yorum; kabul ölçütü "yorumdan arındırılmış gövde öncekiyle
    birebir aynı". Aşama 10 → 11 koşu; tam pgTAP + e2e yeniden koşulur.
- **K-Y5-20 — Mazeret belgesi yolu (Y5-2 devri).** Veli portalı kalkınca mazerete belge ekleyen tek yol da kalktı;
  kolon, işlev parametresi ve "belgeyi gör" bağlantısı duruyor ama hiçbir kayıtta belge yok ve yenisi eklenemiyor.
  - **(a) Önerilen — Y5'te dokunulmaz, Y7 planına girdi yazılır.** Bu bir süpürme değil küçük bir özellik sökümüdür
    (kolon + işlev imzası + ekran dalı + depolama yolu); kendi kartını ister.
  - (b) Şimdi sökülür: ayrı koşu (migration + ekran); (a)'daki Y5-7b ile birleştirilebilir.

## Aşama planında düzeltme (bu kartla onaya gelir)

1. **Paket sayısı 3 → 4.** Plan "P1 bekçi · P2 yorum ve ölü okuma · P3 belgeler" diyordu. Süpürme, dosya
   çakışmasın diye kaynak (P2) ve test (P3) olarak ikiye ayrıldı; belgeler P4 oldu.
2. **Ölü kod sökümü bekçi paketine (P1) alındı.** Bekçinin yeni desenleri ancak söküm bitince yeşile döner; ikisi
   tek pakette olursa "önce kırmızı → söküm → yeşil" döngüsü tek işçide kapanır.
3. **"Yaşayan gövdelerdeki bayat yorumlar" kaynak dosyalarla sınırlandı** — veritabanı işlev gövdeleri K-Y5-19'a
   bağlı ((a) ise bu koşuda değişmez).
4. **Migration yok.** Katalog 72 / 103 / 13 / 178 / 2 ve pgTAP 116 dosya / 4 952 iddia DEĞİŞMEZ; son damga
   `20261212100000` kalır; CLAUDE.md damga satırı değişmez.
5. **`_shared/hukuki-surum.ts` silinir** (planda yalnız adı geçiyordu): sunucuda kullanıcısı yok. Testi de silinir;
   vitest 399 → **398** dosya. SQL ↔ istemci sürüm deseni paritesi `legal-sql-paritesi.test.ts`te ölçülmeye devam eder.
6. **Rol kümeleri birleştirilmez; yalnız bayat ad düzelir:** `ROL_KUMELERI.adminlerVeMuhasebe` → `aidatYonetimi`
   (içerik aynı). `adminler` ve `personel` durur (veritabanındaki `org.admin` / `org.staff` anahtarlarının aynası).
   K-Y5-17'nin "üç anahtar" kararı değişmez.
7. **Bilerek bırakılanlar (gerekçeli):** `ROLES` / `ROLLER` beş rolle kalır (veritabanı CHECK kısıtının aynası;
   kısıt daraltılmaz) · test yardımcılarındaki rol parametresi (`membership(role)`, `orgValue(role)`; 87 dosya, 961
   satır — ürün kodu değil, davranış kazancı yok) · dört sabit rollü `*_staff_select` politikası (davranış doğru;
   `role_can`e çevirmek migration ister) · sunucu hata kodu çevirisi `yetkisiz` (yaşıyor).
8. **Belgelerde yama, yeniden yazım değil** (Y4-11b F1 emsali; tam yeniden yazım Y10, K-YW-49). `teknik-mimari.md`
   §1 ve §19, yol haritası ve CLAUDE.md liderin kapanış adımlarıdır (bu kartın "Y5 kapanışı" başlığı).
9. **e2e spec dosyası değişmez;** tam e2e yine koşulur (sunucu programı ve sorgu seçimleri değiştiği için).

## Lider kararları (onayda bağlayıcı; itiraz edilebilir)

- **F1 — Bekçiye eklenen 40 desen (65 → 105).** Bekçinin mevcut sözleşmesiyle: büyük / küçük harf duyarsız, `g`
  bayrağı yok, her desenin söküm öncesi kaynaktan alınmış gerçekçi bir örnek satırı var (`git show <söküm
  commit'i>^:<dosya>`; örnek uydurulmaz). Yorumlar muaf kalır.

  ```text
  Y5-1  accept_invitation · _staff_invitation · _parent_invitation · get_invitation_preview · \binvitations\b ·
        invitationsStepSchema · invited_by · set_member_status · change_member_role · mfa_dogrulanmis_faktor_var ·
        mfa_?gerekli · member\.invite\b
  Y5-2  current_guardian_child_ids · guardian_sees_class_on · create_kvkk_request · get_child_route_info ·
        current_org_yonetim_ids
  Y5-3  current_teacher_(class|child)_ids · accounting_children_list · _kendi_select · adminlerVeMuhasebe
  Y5-4  user_locations · assign_default_location · user_can_access_location · org_member_default_location ·
        \bmanager_id\b · kampus-personel-atama · KampusPersonelAtama
  Y5-6  yazd[ıi]ran · resolvedByName · kararVeren · fetchUretenAdlari · uretenAd · resolveMudurAdi ·
        fetchProfileNames
  Rol   ['"`]teacher['"`] · ['"`]parent['"`] · ['"`]accounting['"`]
  Y5-7  hukukiSurumGecerliMi · _shared/hukuki-surum
  ```

  "Yaşayan adlar" listesi 24 → **32**: silinen dördü çıkar (`role === 'teacher'`, `role === 'accounting'`,
  `from('invitations')`, `accounting_children_list`); on ikisi eklenir — `current_location_ids`,
  `g41_actor_location_ids`, `current_org_ids`, `'owner'`, `'admin'`, `given_by_name`, `received_by_name`,
  `principal_name`, `'platform.invitations_viewed'`, `'member.invited'`, `ROL_KUMELERI.aidatYonetimi`,
  `class_teachers`. Biri yakalanırsa desen daraltılır (liste kısaltılmaz). Başlık yorumu ve `describe` adı Y5'i
  anlatacak biçimde güncellenir; "Y5'e bırakılan yaşayan rol kodu" paragrafı kalkar.
- **F2 — İzin listesi 12 → 32 (20 yeni girdi; her biri yol + gerekçe, her biri en az bir gerçek eşleşme taşır).**
  - Rol listesi, CHECK aynası (4): `packages/shared/src/roles.ts` · `supabase/functions/_shared/rol-mantik.ts` ·
    `apps/web/tests/shared-alias.test.ts` · `apps/web/tests/functions/rol-mantik.test.ts`
  - Olumsuz iddia, vitest (4): `apps/web/tests/features/guardians-api.test.ts` ·
    `apps/web/tests/features/onboarding-api.test.ts` · `apps/web/tests/features/summaries-api.test.ts` ·
    `apps/web/tests/routes/children-detail.test.tsx`
  - Yokluk / ret iddiası, pgTAP (12; `supabase/tests/database/`): `07_onboarding.sql` · `43_role_can.sql` ·
    `45_locations.sql` · `46_lokasyon_izolasyon.sql` · `48_lokasyon_okuma.sql` · `50_nakil_rpc.sql` ·
    `61_bulletins_rpc.sql` · `62_uyari_sema.sql` · `68_g26_erisim_grant.sql` · `95_g40_grant_paritesi.sql` ·
    `123_g79_yardimci_null.sql` · `147_y5_yonetici_duman.sql`

  Tarama başka bir dosya gösterirse işçi listeye EKLEMEZ: DURUR ve sorar (Kanıt ölçümü 33 dosyadır; fazlası ya P2 /
  P3'ün yarım işidir ya da kartın ölçmediği bir kalıntıdır).
- **F3 — Ölü `mfa_gerekli` eşlemesi silinir.** `DATA_EXPORT_METIN.hatalar.mfa_gerekli` ve onu hata haritasına
  bağlayan satır · `guardians/disa-aktarim.ts` içindeki `mfa_gerekli` dalı · `GUARDIANS_METIN.disaAktar.hatalar.
  mfaGerekli`. Bu üçünü sınayan testler silinir (gerekçesiyle raporlanır). `telefon-listesi-modal.test.tsx` ve
  `disa-aktar-menusu.test.tsx` kodu yalnız "herhangi bir sunucu hatası" olarak kullanıyor: dize anlamsız bir örnek
  koda (`'ornek_hata'`) çevrilir, iddia değişmez. Aynı dosyadaki `data-export/messages.ts` `received_by` kolon
  başlığı: tüketicisi ölçülür; yoksa silinir, varsa raporlanır.
- **F4 — `adminlerVeMuhasebe` → `aidatYonetimi`.** Üç dosyada ad değişir (`_shared/roller.ts`,
  `manage-finance-documents/index.ts`, `roller-bekci.test.ts`); küme içeriği, öbür iki küme ve `permissions.ts`
  DEĞİŞMEZ. `roller.ts` başlık yorumu bugünkü durumu anlatır.
- **F5 — `hukuki-surum.ts` silinir.** `legal-sql-paritesi.test.ts` SQL desenini istemci aynasıyla
  (`features/legal/surumler.ts` `HUKUKI_SURUM_DESENI`) karşılaştırmaya devam eder; iki TypeScript kopyasını
  birbiriyle karşılaştıran tek iddia silinir (kopya tek kaldı). Dosyanın adını anan 6 dosyada yalnız yorum düzelir
  (atıf yaşayan emsale — `_shared/rol-mantik.ts` — çevrilir ya da cümle çıkar).
- **F6 — Yorum kuralı (Y4-11a F7; iki yol, işaret oyunu yok).** Silinen bir adı ya da rol dönemini anlatan yorum
  (a) bugün yanlışsa DÜZELTİLİR — yaşayan karşılığı yazılır ya da cümle çıkarılır; (b) doğru bir tarihçeyse aynı
  yorumda açık bir işaret taşır ("kalktı / kaldırıldı / silindi / düştü (Y5-N)"). Yalnız aracı susturmak için işaret
  sözcüğü eklenmez; lider örnekleyerek okur. Yoruma satır numarası yazılmaz (G107). Yorumu düzeltirken kod satırı,
  iddia ve davranış DEĞİŞMEZ. "Veli" ve "öğretmen" yaşayan alan kavramlarıdır (veli KAYDI, öğretmen PERSONEL kaydı);
  bayat olan veli / öğretmen / muhasebe HESABI, portalı, rolü ve onlara özgü erişim anlatımıdır.
- **F7 — Ölü `createdBy` okumaları (P2).** Beş `api.ts` dosyasında `createdBy` alanı, eşleme satırı ve — başka
  okuyanı yoksa — seçim metnindeki `created_by` kolonu çıkar; vitrin fikstürü ve 15 test fikstürü uyarlanır. Silmeden
  önce işçi tüketiciyi yeniden ölçer (`\.createdBy\b`, yapı bozma, `Pick<…>`); tüketici çıkarsa DURUR. `created_by`
  kolonunu süzgeç ya da yazma için kullanan sorgu DEĞİŞMEZ. Veritabanı kolonları ve okul veri paketi değişmez.
- **F8 — Ölü test sahteleri (P3).** Aday: `useProfile` sahtesi (`attendance-excuses`, `meeting-notes`,
  `transport-soforler`), `use-session` sahtesi (`leave`, `gallery`, `galeri-klasore-kaydet`). Kural: sahtelenen
  modülü sayfa ya da bileşen (dolaylı ithal dahil) artık kullanmıyorsa sahte silinir; kullanıyorsa kalır. Karar dosya
  dosya raporlanır. Test sayısı değişmez.
- **F9 — pgTAP'te yalnız yorum ve bayat iddia AÇIKLAMASI değişir.** `plan(…)` satırı, iddia sayısı, fikstür ve
  beklenen değer değişmez (`Tests=4952`). Açıklama metni değişen tek dosya adayı `38_staff_leaves.sql` (üç iddia
  adındaki "köprülü" sözcüğü); başka dosyada açıklama değişecekse raporda gösterilir.
- **F10 — Belgeler (P4), yama kuralı.** `teknik-mimari.md` §4, §5 ve §7'nin başına birer **"Y5 sonu durumu"**
  özeti gelir (dosyadaki mevcut "Y4 sonu durumu" notlarının kalıbıyla: `> **Y5 sonu durumu (2026-12-08, Y5-7):** …`;
  §5'teki Y4 notu yerinde kalır, Y5 notu onun üstüne gelir); alt bölümlerde hâlâ canlı
  anlatım gibi duran veli / öğretmen / muhasebe / davet / kampüs–hesap eşlemesi paragrafları "KALDIRILDI (Y5-N)"
  notu alır. Anlatım silinmez, yeniden yazılmaz. Sayılar yalnız bu kartın Kanıt tablosundan ve aşama planından
  alınır: tablo 72 · politika 103 + storage 13 · işlev 178 · görünüm 2 · `role_can` 28 anahtar (yalnız `owner` /
  `admin`) · rol kapısı taşımayan politika 7, `authenticated`in çağırabildiği kapısız işlev 17 (duman dosyası (r)
  bloğu) · arayüzde izin katmanı yok, `permissions.ts` üç anahtar · üç yeni ad kolonu. K-Y5-19 (a) ise §7 özetine
  18 işlevlik "bilinen bayat gövde yorumları" listesi yazılır. `hukuki-surum.ts` ve `adminlerVeMuhasebe` adını anan
  canlı satırlar F4 / F5'e göre not alır. §1, §19 ve §13 DEĞİŞMEZ (lider).
  README'ler: "Roller ve yetkiler" (kapalı hesap ekranı cümlesi çıkar; tek hesap türü anlatılır), "Yol haritası ve
  durum" ("tek yönetici veritabanı aşamasının (Y5) kod işleri tamamlandı; sırada masaüstü çekirdeği (Y6)") ve bu
  iki bölümün dışında rol dönemini bugün gibi anlatan cümleler. `README.en.md` aynı değişikliklerin çevirisidir;
  iki dosyada da başlık eklenmez, silinmez.
- **F11 — Bu koşuda DOKUNULMAZ:** `supabase/migrations/**` · veritabanı (şema, işlev gövdesi, politika) · rol CHECK
  kısıtı · `ROLES` / `ROLLER` · `ROL_KUMELERI.adminler` ve `.personel` · `packages/shared/src/permissions.ts` kod
  satırları · test yardımcılarının rol parametresi · sunucu hata çevirisi (`includes('yetkisiz')`, `hatalar.
  yetkisiz`) · mazeret belgesi yolu (K-Y5-20) · `apps/web/e2e/**` kod satırları · giriş ekranı, `/kura/:kod` töreni,
  hazır şablon metinler (Y7) · hukuki metinler (K-YW-53) · tasarım token'ları · ekranda görünen her metin.
- **F12 — Liste dışı dosyada YALNIZ yorum (önceden onaylı istisna; Y4-11a ikinci tur dersi).** P2 kendi kökünde
  (`apps/web/src/**`, `packages/shared/src/**`, `supabase/functions/**`), P3 kendi kökünde (`apps/web/tests/**`,
  `apps/web/e2e/**`, `apps/web/scripts/**`, `supabase/tests/**`, `supabase/seed.sql`), listede olmayan bir dosyada
  F6'ya göre bayat bir yorum görürse yalnız o yorumu düzeltir ve raporda dosyayı, eski ve yeni metni yazar. Başka
  paketin listesindeki dosyaya DOKUNMAZ, raporlar. Bu istisnayla kod satırı değişemez (`yorum-disi-fark` ölçer).
- **F13 — Liste dışı test dosyası (önceden onaylı istisna, Y5-1 F8 kalıbı):** bir paket kendi sildiği ya da adını
  değiştirdiği şeyi sınayan, listede olmayan bir test dosyasıyla karşılaşırsa durmaz; yalnız o iddiayı / fikstür
  alanını uyarlar ya da siler ve raporda dosyayı, değişikliği, gerekçeyi yazar. Dosya başka paketin listesindeyse
  DOKUNMAZ, raporlar. Liste dışı kaynak (yorum dışı), sunucu programı ya da belge için kural değişmez: DUR ve sor.
  Sayım bekçilerinde 2026-11-18 istisnası geçerlidir (yalnız sayı + bir tarihçe cümlesi, lider izniyle).

## Silme listesi (birebir; onayla birlikte silinir)

- **Dosya (2):** `supabase/functions/_shared/hukuki-surum.ts` · `apps/web/tests/functions/hukuki-surum.test.ts`.
- **Kod blokları:** `mfa_gerekli` eşlemesi ve iki mesaj anahtarı (F3) · `ROL_KUMELERI.adminlerVeMuhasebe` adı (F4;
  yeni adla yaşar) · beş `api.ts` dosyasında `createdBy` alanı ve eşlemesi (F7) · tüketicisi kalmamış test sahteleri
  (F8) · tüketicisi yoksa `data-export/messages.ts` `received_by` başlığı ve `features/bulletins/messages.ts`
  içindeki `veli` metin bloğu (ölçülür; tüketici varsa kalır, raporlanır) · bunları sınayan test iddiaları.
- **Veritabanı:** yok. **Yeni dosya:** yok (lider araçları ve bu kart dışında).

## Paketler arası arayüz (önceden sabit)

- **Ad:** `ROL_KUMELERI.aidatYonetimi` (P1 yazar; P4 belgede bu adı kullanır). Başka ortak ad yok.
- **Dosya sınırı:** P1 yalnız kendi listesi · `apps/web/src/**`, `packages/shared/src/**`, `supabase/functions/**`
  içinde P1 listesi dışındaki her dosya P2'nin · `apps/web/tests/**`, `apps/web/e2e/**`, `apps/web/scripts/**`,
  `supabase/tests/**`, `supabase/seed.sql` içinde P1 ve P2 listeleri dışındaki her dosya P3'ün · `teknik-mimari.md`,
  `README.md`, `README.en.md` P4'ün.
- **Veritabanı sahipliği:** `db reset` ve `test db` kimsenin değil (lider). pgTAP dosyasını tek tek koşan
  `node .claude/araclar/pgtap-dosya-kos.js <dosyalar>` YALNIZ P3. Yerel veritabanı taze tohumdadır.
- **Ara durumda beklenen kırmızı:** yok. P1'in bekçisi P2 / P3'ün işine bağlı değildir (yorumlar muaf, P2 / P3 kod
  eşleşmesi eklemez). Başka paketin yarım işinden gelen `tsc` / vitest hatası raporlanır, dokunulmaz.
- **Her brief'e yazılır:** "bu projede işçi alt oturumsun, takım lideri değilsin; kodu sen yazarsın" · depo dosyası
  yalnız Edit aracıyla değişir — betikle toplu düzenleme, `git checkout` / `git restore` / `git stash` YOK · Edit
  sonrası birleşik satır denetimi (CRLF dosyada iki deyim tek satırda kalmasın) · arka planda koşan test bitmeden tur
  kapatılmaz, rapor sonuçla aynı turda yazılır · commit, dal, push yok · `npm run build`, `npm install`, `db reset`,
  `test db`, e2e yok · gizli değer hiçbir çıktıya yazılmaz · `graphify update` koşulmaz (lider koşar); kod sorusunda
  önce `graphify query` · yoruma satır numarası yazılmaz (G107) · ekranda görünen metin DEĞİŞMEZ · F6 yorum kuralı
  birebir · rapor: ölçülebilir her iddia için komut + çıktı özeti ve değişen dosyaların tam listesi.

## Paketler

### P1 — Ölü kod sökümü ve rol kalıntı bekçisi · efor `high` · 21 dosya

**Değişir:** `apps/web/tests/rol-kalinti-bekcisi.test.ts` (F1, F2).

- F3 (7): `apps/web/src/features/data-export/messages.ts` · `apps/web/src/features/guardians/disa-aktarim.ts` ·
  `apps/web/src/features/guardians/messages.ts` · `apps/web/tests/features/data-export-api.test.ts` ·
  `apps/web/tests/features/guardians/disa-aktarim.test.ts` ·
  `apps/web/tests/features/classes/telefon-listesi-modal.test.tsx` · `apps/web/tests/ui/disa-aktar-menusu.test.tsx`
- F4 (3): `supabase/functions/_shared/roller.ts` · `supabase/functions/manage-finance-documents/index.ts` ·
  `apps/web/tests/shared/roller-bekci.test.ts`
- F5 — silinir (2): `supabase/functions/_shared/hukuki-surum.ts` · `apps/web/tests/functions/hukuki-surum.test.ts` ·
  değişir (1): `apps/web/tests/legal-sql-paritesi.test.ts` · yalnız yorum (6):
  `apps/web/src/features/legal/surumler.ts` · `supabase/functions/document-pdf/metin.ts` · `…/document-pdf/sekil.ts`
  · `…/document-pdf/sozlesme-metin.ts` · `apps/web/tests/functions/document-pdf-metin-paritesi.test.ts` ·
  `apps/web/tests/shared/yas-grubu.test.ts`
- Sayım (1, yalnız gerekirse): `apps/web/tests/satir-atif-bekcisi.test.ts` ("en az 1052 `.ts` / `.tsx`" tabanı; iki
  dosya silinince altına inerse 2026-11-18 istisnasıyla yalnız sayı + bir tarihçe cümlesi).

**Sıra (bağlayıcı):** (1) bekçiye 40 desen, örnekleri ve yeni "yaşayan adlar" listesi yazılır; izin listesine
DOKUNULMAZ → (2) bekçi koşulur, KIRMIZI görülür; ihlal veren dosya kümesi Kanıt'taki 33 dosyayla karşılaştırılır →
(3) F3, F4, F5 sökümü → (4) izin listesine 20 girdi → (5) yeşil → (6) üç mutasyon.

**Kabul (`apps/web` içinde, aksi yazılmadıkça):**
1. Kırmızı kanıtı: adım (2)'de `npx vitest run tests/rol-kalinti-bekcisi.test.ts` başarısız; "kalıntı" iddiasının
   ihlal verdiği dosya kümesi tam 33 dosya (13 söküm + 20 izin adayı). Fazla ya da eksik dosya varsa DUR ve sor.
2. `npx vitest run tests/rol-kalinti-bekcisi.test.ts` → geçer; `DESENLER` 105, izin listesi 32, "yaşayan adlar" 32
   (üç `toHaveLength` iddiası bu sayılarla). Her yeni desenin örneği gerçek söküm öncesi satırdır (raporda desen →
   kaynak commit + dosya tablosu).
3. Mutasyon kanıtı (üçü de Edit ile eklenir, ölçülür, Edit ile geri alınır): `apps/web/src` altında bir dosyaya
   `export const deneme = 'user_locations';` · izin listesinde OLMAYAN bir pgTAP dosyasına
   (`supabase/tests/database/12_dashboard.sql`) `select 'accounting_children_list';` · `supabase/functions` altında
   bir dosyaya `const deneme = 'teacher';`. Her birinde bekçi tam **1** ihlalle kırmızı; geri alındıktan sonra
   `git status --short` bu üç dosyayı göstermez.
4. `git grep -nE "mfa_?gerekli" -i -- apps/web/src apps/web/tests packages supabase/functions` → yalnız bekçi
   dosyası.
5. `git grep -n "adminlerVeMuhasebe" -- apps packages supabase` → yalnız bekçi dosyası ·
   `git grep -n "aidatYonetimi" -- supabase/functions apps/web/tests` → tam 3 dosya (bekçi hariç).
6. `git grep -nE "hukuki-surum|hukukiSurumGecerliMi|HUKUKI_SURUM_TAVAN" -- apps packages supabase` → yalnız bekçi
   dosyası. `git status --short` iki dosyayı `D` gösterir.
7. Depo kökünde `node .claude/araclar/yorum-disi-fark.mjs <F5'in altı "yalnız yorum" dosyası>` → `dosya 6 · ayni 6
   · FARK 0`.
8. `npx vitest run tests/rol-kalinti-bekcisi.test.ts tests/legal-sql-paritesi.test.ts tests/shared/roller-bekci.test.ts
   tests/shared/permissions-bekci.test.ts tests/features/data-export-api.test.ts
   tests/features/guardians/disa-aktarim.test.ts tests/features/classes/telefon-listesi-modal.test.tsx
   tests/ui/disa-aktar-menusu.test.tsx tests/functions/document-pdf-metin-paritesi.test.ts tests/shared/yas-grubu.test.ts
   tests/features/legal-modal.test.tsx tests/satir-atif-bekcisi.test.ts tests/e2e-import-zinciri-bekcisi.test.ts
   tests/types-node-kapsam-bekcisi.test.ts tests/ef-cors-guard.test.ts` → hepsi geçer.
9. `npx tsc --noEmit` → çıkış 0 · `npm run lint` → hata 0 · tam `npx vitest run` (arka planda; çıkış kodu dosyaya)
   → P1 dosyalarından gelen kırmızı 0; dosya sayısı 398.
10. Depo kökünde `npx -y deno@2.9.6 check supabase/functions/manage-finance-documents/index.ts
    supabase/functions/document-pdf/index.ts` → çıkış 0 (`PIPESTATUS[0]`).
11. Raporda: silinen her test ve gerekçesi · `received_by` başlığı kararı (ölçüm çıktısıyla) · izin listesindeki 20
    girdinin gerekçe metinleri · `legal-sql-paritesi.test.ts`te önce / sonra iddia sayısı.

### P2 — Kaynak tarafı: yorum süpürmesi ve ölü `createdBy` okumaları · efor `medium` · 53 dosya

**Yalnız yorum — araç listesi (15):** `apps/web/src/features/` altında `absence/api.ts`, `attendance/api.ts`,
`children/api.ts`, `children/messages.ts`, `classes/api.ts`, `drivers/api.ts`, `finance/api.ts`, `health/api.ts`,
`leave/api.ts`, `lottery/api.ts`, `media/api.ts`, `reminders/messages.ts`, `staff-members/api.ts` ·
`packages/shared/src/audit-actions.ts`, `packages/shared/src/leave.ts`.

**Yalnız yorum — önceki kartların envanteri (18; her kalem raporda tek tek yanıtlanır: düzeltildi / zaten yok /
bayat değil + gerekçe):** `apps/web/src/components/layout/nav-items.ts` ("`navAgaciSec` onlara boş ağaç döner") ·
`features/announcements/api.ts` (rol dönemi anlatımı) · `features/announcements/components/sablon-kutuphanesi.tsx` ·
`features/bulletins/messages.ts` (`veli` metin bloğu — F8 kuralıyla ölçülür; bu dosyada kod satırı yalnız o blok
tüketicisizse değişir) · `features/dashboard/components/dikkat-gerektirenler.tsx` · `features/data-export/api.ts`
("hesabı olmayan personel") · `features/finance/components/kalem-katalog-sheet.tsx` ("rota zaten kapılı") ·
`features/medication/api.ts` · `features/medication/components/ilac-kayitlari.tsx` · `features/notifications/api.ts`
· `features/privacy/components/hukuki-metin-modal.tsx` (rol listesi) · `features/settings/messages.ts` ("Profilim:
tüm roller erişir") · `features/summaries/api.ts` · `routes/dashboard.tsx` (öğretmen kartı, "tüm roller") ·
`routes/settings/kayit/kvkk.tsx` ("owner+admin (org.privacy, G55)") · `packages/shared/src/permissions.ts`
(`user_locations` yorumu) · `supabase/functions/manage-attendance-alerts/index.ts` ·
`supabase/functions/manage-bulletin-photos/index.ts` ("Kapı 1: rol → sınıf-sahipliği", `daily_bulletins` erişim
yorumu).

**`createdBy` (F7) — kaynak (5; `announcements/api.ts` yukarıda sayıldı):** `features/bulletins/api.ts` ·
`features/calendar/api.ts` · `features/communication/api.ts` · `features/documents/api.ts` ·
`routes/dev/showcase/kayit-formu-section.tsx`.

**`createdBy` (F7) — vitest (15; `apps/web/tests/` altında):** `features/announcements-api.test.ts` ·
`features/bulletins-api.test.ts` · `features/bulletins/bulten-cikti.test.tsx` ·
`features/calendar-disa-aktarim.test.ts` · `features/communication-api.test.ts` · `features/documents-api.test.ts` ·
`features/duyuru-yazdir-onizleme.test.tsx` · `features/reminders/gecmis-tablosu-kart.test.tsx` ·
`features/uretilen-belgeler.test.tsx` · `routes/announcements-index.test.tsx` · `routes/announcements-new.test.tsx` ·
`routes/calendar.test.tsx` · `routes/daily-flow.test.tsx` · `routes/dashboard.test.tsx` ·
`routes/reminders-manual.test.tsx`.

**Kabul (`apps/web` içinde, aksi yazılmadıkça):**
1. Depo kökünde `node .claude/araclar/yorum-kalinti-tara.js --siki --y5 --liste | grep -cE
   "^(apps/web/src|packages/shared/src)/"` → **0** (bugün 17). `supabase/functions` altındaki tek satır P1'in
   sildiği dosyadadır.
2. Depo kökünde `node .claude/araclar/yorum-disi-fark.mjs --degisen apps/web/src packages/shared supabase/functions`
   → P2'nin dosyalarından `FARK` verenler yalnız şunlar olabilir: `createdBy` kaynak dosyaları (5 +
   `announcements/api.ts`) ve — blok silindiyse — `features/bulletins/messages.ts`. Öbür 31 dosya `ayni`. (Çıktıda
   P1'in dosyaları da görünür; sahipliği lider ölçer.)
3. `git grep -nE "\bcreatedBy\b" -- apps/web/src apps/web/tests packages` → **0** satır.
4. `npx tsc --noEmit` → çıkış 0 · `npm run lint` → hata 0.
5. `npx vitest run` ile 15 `createdBy` test dosyası + `tests/satir-atif-bekcisi.test.ts
   tests/rol-kalinti-bekcisi.test.ts tests/design-guard.test.ts tests/turkce-yerel-guard.test.ts` → hepsi geçer
   (`rol-kalinti-bekcisi` P1'in yarım işinden kırmızıysa raporlanır). Tam `npx vitest run` (arka planda) → P2
   dosyalarından gelen kırmızı 0. Test SAYISI değişmez (silinen test olursa gerekçesiyle raporda).
6. Depo kökünde `npx -y deno@2.9.6 check supabase/functions/manage-attendance-alerts/index.ts
   supabase/functions/manage-bulletin-photos/index.ts` → çıkış 0.
7. Raporda: değişen her yorum için dosya + eski → yeni metin (tablo) · envanterdeki 18 kalemin yanıtı · her
   `api.ts` için seçim metninden `created_by` çıktı mı kaldı mı (gerekçesiyle) · F12 ile dokunulan liste dışı
   dosyalar · düzeltilmeyen kapsam dışı bulgular (örnek: kullanılmıyor olabilecek `before` parametresi).

### P3 — Test tarafı: yorum süpürmesi ve ölü sahteler · efor `medium` · 41 dosya · pgTAP koşucusunun sahibi

**Yalnız yorum — araç listesi (25):** `apps/web/tests/features/children-api.test.ts` ·
`apps/web/tests/ui/sidebar.test.tsx` · `supabase/tests/veli_portali.sql` · `supabase/tests/database/` altında
`34_child_documents.sql`, `42_route_counts.sql`, `43_role_can.sql`, `45_locations.sql`, `46_lokasyon_izolasyon.sql`,
`50_nakil_rpc.sql`, `52_kampus_parametre.sql`, `54_drivers.sql`, `60_bulletins_sema.sql`, `62_uyari_sema.sql`,
`68_g26_erisim_grant.sql`, `73_g26_haklar.sql`, `80_g30_bildirim_sayaclari.sql`, `81_g30_gelir.sql`,
`83_g30_dekont.sql`, `86_g34_roller.sql`, `111_g61_hukuki_onay.sql`, `117_g69_veri_disa_aktarma.sql`,
`123_g79_yardimci_null.sql`, `125_g86_komut_arama.sql`, `129_g88_ice_aktarma_servis_aidat.sql`,
`147_y5_yonetici_duman.sql`.

**Önceki kartların envanteri (10; her kalem raporda tek tek yanıtlanır):** `apps/web/tests/ui/layout.test.tsx` (rol
dönemi yorumu) · `apps/web/tests/nav-items-ozet.test.ts` (başlık yorumunda `class.manage`) ·
`apps/web/tests/features/yardim-icerik.test.ts` ("erişilebilen ayar sayfaları") · `supabase/tests/database/` altında
`37_staff_members.sql` (başlıkta `guardian.user_id`), `38_staff_leaves.sql` (üç iddia adında "köprülü" — F9),
`95_g40_grant_paritesi.sql` (C1 başlığı "dört public fonksiyonu", liste üç), `101_g45_uyum.sql`,
`132_g89_uretilen_belgeler.sql`, `142_g114_duyuru_hedef_rls.sql` (düşen yardımcıyı, tetikleyiciyi ya da
`class_teachers` hesap fikstürünü anan kurulum yorumları) · `supabase/seed.sql` ("Dalga 4 Görev 4" yorumundaki
`user_id`).

**Ölü sahte adayları (F8; 6):** `apps/web/tests/routes/attendance-excuses.test.tsx` · `…/routes/meeting-notes.test.tsx`
· `…/routes/transport-soforler.test.tsx` · `…/routes/leave.test.tsx` · `…/routes/gallery.test.tsx` ·
`apps/web/tests/features/media/galeri-klasore-kaydet.test.tsx`.

**Kabul:**
1. Depo kökünde `node .claude/araclar/yorum-kalinti-tara.js --siki --y5 --liste | grep -cE
   "^(apps/web/tests|apps/web/e2e|apps/web/scripts|supabase/tests|supabase/seed)"` → **0** (bugün 48).
2. Depo kökünde `node .claude/araclar/yorum-disi-fark.mjs --degisen apps/web/tests apps/web/e2e apps/web/scripts
   supabase/tests supabase/seed.sql` → P3'ün dosyalarından `FARK` verenler yalnız şunlar olabilir: altı ölü sahte
   adayı ve `38_staff_leaves.sql` (F9). Başka dosyada açıklama metni değiştiyse raporda gerekçesiyle.
3. `git diff -- supabase/tests | grep -cE "^[+-]\s*select plan\("` → **0** · `git diff -- supabase/tests | grep -cE
   "^\+.*\b(skip|todo)\("` → **0**.
4. Depo kökünde `node .claude/araclar/pgtap-dosya-kos.js <değişen her pgTAP dosyası>` → hepsi `ok`; dosya başına
   iddia sayısı öncekiyle aynı (önce / sonra tablosu raporda).
5. `apps/web` içinde `npx tsc --noEmit` → çıkış 0 · `npm run lint` → hata 0 · `npx vitest run` ile değişen her test
   dosyası + `tests/satir-atif-bekcisi.test.ts tests/legal-sql-paritesi.test.ts` → geçer; değişen dosyalarda test
   sayısı öncekiyle aynı. Tam `npx vitest run` (arka planda) → P3 dosyalarından gelen kırmızı 0.
6. Raporda: değişen her yorum için dosya + eski → yeni metin · 10 envanter kaleminin yanıtı · altı sahte adayının
   her biri için karar ve kanıtı (modülü ithal eden zincir ya da yokluğu) · F12 ile dokunulan liste dışı dosyalar.

### P4 — Belgeler · efor `medium` · 3 dosya

**Değişir:** `teknik-mimari.md` · `README.md` · `README.en.md` (F10).

**Kabul:**
1. `grep -cE "^> \*\*Y5 sonu durumu \(2026-12-08, Y5-7\):" teknik-mimari.md` → **3** (bugün 0; §4, §5, §7 başında
   birer tane; konumları raporda bölüm başlığıyla gösterilir).
2. `git diff --numstat teknik-mimari.md` → silinen satır sayısı yalnız yerinde not eklenen satırlar kadardır;
   silinen anlatım paragrafı yok (raporda silinen her satır ve gerekçesi). §1, §13 ve §19'da değişiklik **0**
   (`git diff -U0 teknik-mimari.md` parça başlıklarıyla kanıtlanır).
3. Özetlerdeki her sayı F10'daki değerle aynıdır (rapor tablosu: sayı → kartın satırı). K-Y5-19 (a) ise 18 işlev
   adı §7 özetinde birebir Kanıt tablosundaki listedir.
4. `node .claude/araclar/tablo-tara.js teknik-mimari.md` → §19 dışı üç sayaç 0 · `node
   .claude/araclar/satir-atif-tara.js --belgeler --ozet` → işaretsiz 0.
5. `apps/web` içinde `npx vitest run tests/satir-atif-bekcisi.test.ts
   tests/shared/audit-katalog-dokuman-paritesi.test.ts` → geçer.
6. README: `grep -c "artık kullanılmıyor" README.md` → **0** (bugün 2) · `grep -cE "^#{2,3} " README.md
   README.en.md` → öncekiyle aynı: `README.md:22`, `README.en.md:24` (başlık eklenmez, silinmez) ·
   `README.en.md`deki her değişiklik `README.md`deki bir değişikliğin karşılığıdır (rapor tablosu).
7. Raporda: `teknik-mimari.md`de "KALDIRILDI (Y5-N)" notu alan alt bölümlerin listesi · bayat bulunup DOKUNULMAYAN
   yerler (Y10'a) · README'lerde değişen cümleler (eski → yeni).

## Review Focus (bu koşuya özgü)

1. **Yorum süpürmesi kod değiştirir** (yorum silinirken komşu kod satırı gider ya da CRLF dosyada iki deyim
   birleşir) → `yorum-disi-fark.mjs` (P1 kabul 7, P2 kabul 2, P3 kabul 2) · brief'teki birleşik satır denetimi ·
   lider `git diff` okuması.
2. **Bekçi sahte yeşil verir** (geniş izin listesi, hiç eşleşmeyen desen) → her desenin gerçek örneği (öz-test) ·
   "bayat izin kırmızıdır" kuralı · üç mutasyon · kırmızı kümesinin 33 dosyayla birebir karşılaştırması.
3. **Bekçi yaşayan kodu yakalar** (`'parent'`, `manager_id`, `invitations` gibi kısa adlar) → 32 "yaşayan ad" ·
   tam vitest.
4. **Ölü sanılan kod canlıdır** (sunucu bir yerde `mfa_gerekli` döner; `createdBy` dolaylı okunur) → Kanıt:
   katalogda yükselten işlev 0, sunucu programlarında 0, `.createdBy` okuyan 0 · işçi silmeden önce yeniden ölçer ·
   `tsc` + tam vitest + tam e2e.
5. **pgTAP'te açıklama düzelirken iddia zayıflar** → `plan(` farkı 0, `Tests=4952`, `skip` / `todo` 0.
6. **Belgeye yanlış sayı ya da silinen anlatım girer** → P4 kabul 2 ve 3 · lider özetleri satır satır okur.
7. **Sunucu programı bozulur** (ad değişimi, silinen ortak modül) → `deno check` 16 program · edge runtime yeniden
   başlatılıp tam e2e (`aidat-belge`, `gelir-gider` dahil).

## Lider kabulü (koşu sonunda)

`git status --short` paket dosya listelerine karşı ölçülür (F12 / F13 ile dokunulanlar raporlarla eşlenir) · her
paketin kabul ölçütü tek tek yeniden koşulur · `node .claude/araclar/yorum-kalinti-tara.js --siki --y5 --ozet` →
işaretsiz **0** · `node .claude/araclar/yorum-disi-fark.mjs --degisen` çıktısı beklenen `FARK` listesiyle eşlenir ·
`apps/web` içinde `npx tsc --noEmit`, tam `npx vitest run` (398 dosya; test sayısı 7 199 → sonra, fark dosya dosya
gerekçeli), `npm run lint`, `npm run build`, `npm run check:bundle`, `npm run check:headers` · depo kökünde 16 sunucu
programı için `npx -y deno@2.9.6 check` · `npx -y supabase@2.122.0 db reset` → `test db` (`Result: PASS`,
`Files=116`, `Tests=4952`) · katalog sayımı 72 / 103 / 13 / 178 / 2 (değişmedi) · `docker restart
supabase_edge_runtime_anaokulu` → `db reset` → tam e2e (30 spec, 57 test) · `satir-atif-bekcisi` üç mod 0 ·
`graphify update .` · Y5-6 kartının commit satırına `f1c16929` · aşama planına dokuz düzeltme + K-Y5-19 + K-Y5-20 +
"Y5-7 sonrası taban" cümlesi · `teknik-mimari.md` §19'a Y5-7 satırı (P4 bittikten sonra) · 5 satırlık özet · commit
yalnız kullanıcı onayıyla. `ui:tara` ve tarayıcı turu KOŞULMAZ: ekran değişmiyor; ekran regresyonunu tam e2e ölçer
(kullanıcı isterse eklenir).

## Y5 kapanışı (lider; koşu commit'inden SONRA — her adım ayrıca onayla)

1. **Son-gövde taraması (aşama planı Review Focus 3):** katalogda `invitations`, `user_locations`,
   `current_teacher_`, `current_guardian_child_ids`, `guardian_sees_class_on`, `mfa_dogrulanmis` anan işlev ve
   politika sayısı 0 (komut + çıktı kapanış kaydına).
2. **CLAUDE.md — tek commit (kural değişikliği; metin onaya sunulur):** "Tek okul" (tek `owner` üyeliği gerçekleşti;
   öğretmen / veli / muhasebe üyelikleri kalktı, rol CHECK kısıtı beş değerle durur) · "Tasarım sistemi" ("mevcut
   sayfa içi yetkisiz dalları Y5'te kalkar" → kalktı) · "Bu Projeye Özel" kullanıcı rolü satırı · GEÇİŞ bloğundaki
   kural takvimi satırı.
3. **`teknik-mimari.md`** §1 Y5 ✅ + §19 kapanış satırı · **yol haritası** §1 / §2 / §6 ve "Y6 planı girdileri"
   notu (devirler: aşağıdaki liste) · **aşama planı** kapanış kaydı · **hafıza**.
4. **`dev`'e toplu push — yalnız açık onayla** (Y5'in 11 koşu commit'i + kapanış commit'leri). Push'tan sonra `ci`
   koşusu izlenir; kırmızıysa deneme-yanılma yapılmaz, kanıtıyla kullanıcıya taşınır.
5. Y6 aşama planı ayrı oturumda, `writing-plans` ile yazılır ve ayrıca onaylanır.

**Sonraki aşamalara devir (kapanış notuna yazılır):** K-Y5-19 (a) ise 18 işlevin gövde yorumları · K-Y5-20 (a) ise
mazeret belgesi yolu (Y7) · dört sabit rollü `*_staff_select` politikası · test yardımcılarının rol parametresi ·
`ROLES` / `ROLLER` ve rol CHECK kısıtı (beş değer) · "Okul müdürü" alanının ayar aramasında çapası yok (Y5-6 bulgusu;
küçük arayüz işi) · resmî yazı önizlemesinde müdür adı boşken "Yetkili İmza" hizası (Y5-6 gözlemi) · "kilitli"
durumunun sağlık ekranlarına bağlanması (Y6).

## Koşu kaydı (lider)

- **2026-12-08 — kart yazıldı.** Lider kimliği `claude-fable-5-2`, efor `high` (`get_session`). Taban HEAD
  `f1c16929`; katalog 72 / 103 / 13 / 178 / 2; yerel veritabanı taze tohumda (üyelik `owner` 1). Ölçümler salt
  okunurdur (katalog sorguları, `git grep`, scratchpad sayım betikleri); veritabanı ve ürün kodu değişmedi. İki lider
  aracı yazıldı ve sınandı (`yorum-kalinti-tara.js --y5`, `yorum-disi-fark.mjs`); commit'e koşuyla birlikte girer.
  Onay bekleniyor; onaydan önce alt oturum açılmaz.
- **2026-12-08 — onay ve dağıtım.** Kullanıcı: "Onay, başlat" (K-Y5-19 (a), K-Y5-20 (a)). Kart denetimi: paket
  listeleri depoda tekil çözüldü (P1 21 · P2 53 · P3 41 · P4 3 = 118 dosya), paketler arası çakışma 0. Dağıtımdan
  önce `git status --short` yalnız lider dosyalarını gösterdi (bu kart + iki araç); HEAD `f1c16929`. Dört alt oturum
  açıldı (`start_session`, `user_asked`, `fresh`, `wake_when_done`; `use_worktree` verilmedi) ve `get_session` ile
  doğrulandı: `y57-p1-bekci` `claude-opus-5-5` / `high` · `y57-p2-kaynak`, `y57-p3-test`, `y57-p4-belge`
  `claude-opus-5-5` / `medium`. Lider `claude-fable-5-2` / `high`.
- **2026-12-08 — P4 sorusu, lider yanıtı (kart kusuru).** Kart `README.en.md`yi "aynı değişikliklerin çevirisi"
  saymıştı; dosya gerçekte web dönemi metnidir (Y4-11b yalnız başına "güncel değil … Y10" uyarısı koymuştu; "Parent
  portal", "Teachers' Room", beş rollü tablo duruyor). Lider bunu kart yazarken ölçmedi. Karar: yalnız karşılığı olan
  üç yer değişir (rol bölümünün ilk paragrafı + "aşağıdaki tablolar web dönemini anlatır" notu, "Permissions are
  enforced…" cümlesi, "Status" satırı); tablolar, iki portal bölümü, rozet ve başlıklar Y10'a kalır. Dosya listesi,
  paket sayısı ve kabul ölçütü 6 değişmedi (her `en` değişikliği bir `README.md` değişikliğinin karşılığı; tek not
  cümlesi raporda işaretlenir) — yeniden onay gerekmedi, kullanıcıya adım özetinde bildirilir.
- **2026-12-08 — P1 sorusu, sayım izni (kart kusuru).** `_shared/hukuki-surum.ts` silinince `supabase/functions`
  dosya sayısı 38 → 37 oldu; iki sayım bekçisi kırmızıya döndü: `abonelik-kalinti-bekcisi.test.ts` (`taban: 38`) ve
  `sentry-import-bekcisi.test.ts` (`toBeGreaterThanOrEqual(38)`). Kart yalnız `satir-atif-bekcisi` tabanını
  öngörmüştü; bu ikisini ölçmedi. Lider izni verdi (F13 + 2026-11-18 sayım istisnası): her dosyada yalnız sayı
  38 → 37 ve bir tarihçe cümlesi. Dosyalar hiçbir paketin listesinde değil; P1 listesi 21 → 23 dosya.
- **2026-12-08 — P2 ve P4 raporları, lider ön ölçümü (P1 / P3 tam vitest'i sürerken; ağır koşu yok).**
  `yorum-kalinti-tara.js --siki --y5 --ozet` → işaretsiz **0** (toplam 256, işaretli 256) · `yorum-disi-fark.mjs
  --degisen apps/web/src packages/shared supabase/functions` → `dosya 47 · ayni 35 · FARK 11 · silindi 1`; `FARK`
  verenler beklenen küme (P2: beş `api.ts` + vitrin; P1: `data-export/messages.ts`, `guardians/disa-aktarim.ts`,
  `guardians/messages.ts`, `_shared/roller.ts`, `manage-finance-documents/index.ts`) · `\bcreatedBy\b` 0 satır ·
  `teknik-mimari.md` +81 / −7, "Y5 sonu durumu" 3, bütün parçalar §4, §5, §7 içinde (§1, §13, §19 değişmedi) ·
  `README.md` +5 / −5, `README.en.md` +3 / −3, başlık 22 / 24 · satır sonları değişmedi. `createdBy` sökümü ve P4
  metni lider tarafından satır satır okundu. P2: F12 ile bir liste dışı dosya (`features/reminders/api.ts`, yalnız
  yorum); `bulletins/messages.ts` `veli` bloğu KALDI (dört okuyanı var); envanterde `kvkk.tsx` bayat değil,
  `permissions.ts` yorumu zaten yok. P2 dosya sayısı 52 (liste 53; `permissions.ts` değişmedi).
- **2026-12-08 — P1 ve P3 raporları; lider kabulü (hepsi lider tarafından koşuldu).**
  - **Sahiplik:** `git status --short` 117 satır = lider 3 (bu kart + iki araç) + 114 paket dosyası: P1 22 (20 liste +
    2 sayım izni; ikisi silinen dosya) · P2 52 (51 liste + F12 `features/reminders/api.ts`) · P3 37 · P4 3. Sahipsiz
    dosya 0. Listede olup değişmeyen 7 dosya raporlarla eşleşti: `satir-atif-bekcisi.test.ts` (taban düşmedi),
    `kvkk.tsx` (bayat değil), `permissions.ts` (yorum zaten yok), `132_g89_uretilen_belgeler.sql` (bayat değil),
    `leave.test.tsx`, `gallery.test.tsx`, `galeri-klasore-kaydet.test.tsx` (sahte kalır: `use-organization` →
    `use-session` ithal zinciri var).
  - **P1:** bekçi `DESENLER` 105 · izin listesi 32 · "yaşayan adlar" 32; `mfa_?gerekli`, `adminlerVeMuhasebe` ve
    `hukuki-surum` aramaları yalnız bekçi dosyasını döndürdü; `aidatYonetimi` bekçi dışında 3 dosya; F5'in altı
    dosyası `dosya 6 · ayni 6 · FARK 0`. Kırmızı kanıtı (işçi): 124 satır / 33 dosya, fazla 0, eksik 0.
    **Mutasyon (lider):** `guardians/messages.ts`, `_shared/roller.ts` ve `12_dashboard.sql` dosyalarına birer satır
    eklendi → bekçi "3 yorum-dışı eşleşen satır, 3 dosya" ile kırmızı; satırlar geri alındı (`git hash-object` üç
    dosyada önceki değerle aynı), bekçi 41 / 41 yeşil. `data-export/messages.ts` ölü `received_by` başlığı silindi.
    Geri gönderim (1): `legal-sql-paritesi.test.ts` içinde virgülden sonra düşen boşluk — düzeltildi, 8 / 8.
  - **P3:** `yorum-disi-fark.mjs --degisen` (test tarafı) → `dosya 64 · ayni 36 · FARK 27 · silindi 1`; `FARK` verenler
    P1'in 9, P2'nin 15 ve P3'ün 3 dosyası (üç `useProfile` sahtesi silindi); pgTAP dosyalarının hepsi `ayni`. `plan(`
    farkı 0, `skip` / `todo` 0. `38_staff_leaves.sql`deki "köprülü" iddia adları Y5-4b'de zaten silinmişti (kart
    kusuru: ölçülmeden yazıldı); `95` C1 listesi bugün iki işlev (kart "üç" demişti).
  - **Ortak ölçümler:** `yorum-kalinti-tara.js --siki --y5 --ozet` işaretsiz **0** · `npx tsc --noEmit` çıkış 0 ·
    `npm run lint` çıkış 0 · tam `npx vitest run` **398 dosya / 7 202 test**, çıkış 0 (7 199 → 7 202: bekçi +20,
    silinen `hukuki-surum.test.ts` −14, `guardians/disa-aktarim.test.ts` −2, `legal-sql-paritesi.test.ts` −1) ·
    `deno check` 16 program çıkış 0 · `npm run build` çıkış 0, `check:bundle` 249,41 KB ≤ 296 KB, `check:headers`
    başarılı · `db reset` → `test db` **`Files=116, Tests=4952`, `Result: PASS`** · katalog 72 / 103 / 13 / 178 / 2,
    üyelik `owner:1` (değişmedi) · `docker restart supabase_edge_runtime_anaokulu` → `db reset` → tam e2e
    **57 passed** (30 spec) · `satir-atif-tara.js` üç kip işaretsiz 0 · `tablo-tara.js` üç belgede fazla / eksik
    hücre 0 · `graphify update .` koşuldu.
  - **Lider belge işleri:** `teknik-mimari.md` §19'a Y5-7 satırı · aşama planına K-Y5-19, K-Y5-20, dokuz düzeltme ve
    "Y5-7 sonrası taban" · Y5-6 kartının commit satırına `f1c16929`.
  - **Kapsam dışı bulgular (dokunulmadı; Y5 kapanış notuna ve Y6 / Y7 planı girdilerine):**
    `children/messages.ts` `zaten_bagli` ve `davet_zaten_var` eşlemelerini üreten sunucu yolu yok (testi duruyor) ·
    `fetchAnnouncements` `before` parametresini kimse geçirmiyor · `absenceKeys.mine` yalnız geçersizleniyor ·
    `bulletins/messages.ts` `veli` bloğunda okunmayan üç anahtar · `kvkk.tsx`te abonelik dönemi anlatımı (Y2) ·
    `data-export/paketler.ts`te `received_by` anan yorum · `veliHataMetni` yalnız sarmalayıcı kaldı; hata metninin
    dışa aktarma tanımına bağlandığını ölçen test silindi (tek iddiayla geri eklenebilir) · `leave` ve `gallery`
    testlerinde `use-session` sahtesine çalışma anında ulaşılmıyor · `veli_portali.sql`de kullanılmayan iki fikstür
    kullanıcısı · `README.en.md` baştan sona web dönemi metni (Y10).
  - **Lider kusurları (karta ölçmeden yazılanlar):** `README.en.md` çeviri sanıldı · iki sayım bekçisinin
    `supabase/functions` tabanı öngörülmedi · "köprülü" iddia adları ve `95` listesi eski karttan kopyalandı · `veli`
    metin bloğu ve altı sahtenin üçü tüketicili çıktı. Ders: silme ve "bayat" adayları karta yazılmadan önce tüketici
    ölçümüyle doğrulanır; dosya silen koşuda dizin sayım bekçileri (`taban`, `toBeGreaterThanOrEqual`) önceden aranır.
- **2026-12-08 — commit.** Kullanıcı: "Onay, commit et" — tek yerel commit (koşunun 114 dosyası, iki lider aracı, bu
  kart, aşama planı ve Y5-6 kartı): **`5ab96e9d`** (119 dosya). Push Y5 aşama kapanışında, ayrı onayla.
- **2026-12-08 — Y5 kapanışı.** Kullanıcı: "Kapanışa başla". Adım 1 son-gövde taraması koşuldu (salt okunur, HEAD
  `5ab96e9d`): düşen on iki adı yorum dışında anan işlev 0, politika 0, tetikleyici 0; düşen tablo ve kolon 0; üyelik
  `owner` 1; `role_can` rol dışı role anahtar açmıyor; adları yalnız yorumda anan dört işlev K-Y5-19 listesinde. Komut
  ve tam çıktı aşama planının kapanış kaydındadır. Adım 2 ve 3 metinleri yazıldı: CLAUDE.md (dört yer),
  `teknik-mimari.md` §1 + §19 kapanış satırı, yol haritası §1 / §2 / §6, aşama planı kapanış kaydı. Düzeltme: adım 4'teki
  "11 koşu commit'i" on koşu commit'i + Y4 push kaydı `da844411`dir. Commit'ler ve push ayrı onayla.

## Onay

- [x] Paket kartı (dört paket, tek evre; F1 … F13 — F2 izin listesi, F12 ve F13 önceden onaylı istisnalar dahil)
- [x] Silme listesi (iki dosya + ölü kod blokları)
- [x] Aşama planında dokuz düzeltme
- [x] K-Y5-19 — (a) seçildi: veritabanı işlev gövdelerindeki yorumlar bu koşuda değişmez
- [x] K-Y5-20 — (a) seçildi: mazeret belgesi yolu Y7 planına girdi olur
- [x] (koşu sonunda) commit — onaylandı 2026-12-08 ("Onay, commit et")
- [x] (kapanışta) CLAUDE.md kural commit'i ve kapanış belgeleri commit'i — onaylandı 2026-12-08 (metin gösterildi;
  kullanıcı commit düğmesiyle onayladı)
- [x] (kapanışta) `dev`'e toplu push — onaylandı 2026-12-08 ("Onay, push et"); `b86ecfa2..09ccbd9d`, `ci` yeşil
