# G45 — Kayıt Evrak Takibi ve Başvuru Sihirbazı — Tasarım

**Tarih:** 2026-09-03 · **Durum:** kullanıcı onaylı tasarım (8 karar + 6 bölüm onayı, brainstorming) ·
**Görev kodu:** G45 · **Öncülü:** Dalga 3 Görev 12-14 (`child_documents` + `/documents`, 2026-08-05) ·
G30 Faz 5/C (ön kayıt) · G41 Kura v2 (başvuru v2 alanları) · G44 (canlıda).
**Dayanak:** 2026-09-03 keşif workflow'u (10 ajan, ~2.8M token; ham raporlar
`scratchpad/g45-*.md`). **Master doküman:** `teknik-mimari.md` — bu spec onaylanınca
§7.2r + §9.3 + §11.1 + §16 + §19 oradan yazılır; çelişkide teknik-mimari.md kazanır.
**Plan:** `docs/superpowers/plans/2026-09-03-g45-faz1-veri-modeli.md` (writing-plans ile).

**Tetikleyici (kullanıcı, 2026-09-03):** "Başvurular ve ön kayıt kısımlarındaki öğrenci ekleme
sayfasını profesyonel bir biçimde baştan sona düzenlemeliyiz" + anaokulu ön kaydında velilerden
istenen altı belgenin (Acil Durumlarda Başvuru Formu · Okul Öncesi Veli Sözleşmesi · Öğrenci Bilgi
Formu · Çocuk Aşı Kartı · RAM Heyet Raporu · KVKK Açık Rıza Onayı) okul idaresine teslim edilip
edilmediğini izleyen, eksikte hatırlatan bir sistem.

---

## 0. Kararlar

### 0.1 Kullanıcı kararları (2026-09-03, bağlayıcı)

| # | Karar | Gerekçe |
|---|---|---|
| K-G45-1 | **Evrak takibi kesin kayıttan sonra başlar.** Mevcut `child_documents` genişletilir; `application_documents` gibi yeni bir aday-belge tablosu AÇILMAZ. Başvuru ve ön kayıt yüzeylerinde yalnız "kesin kayıtta şu belgeler istenecek" bilgilendirmesi yer alır. | Mevzuatla birebir: MEB Okul Öncesi Yönetmeliği md.11(5)(e) "**kesin kaydı yapılan** çocukların velilerine EK-1 doldurtularak EK-2 imzalanır". Sıfır yeni tablo, sıfır devir mantığı. |
| K-G45-2 | **Veli evrak listesini GÖRÜR ama YÜKLEYEMEZ.** Veli portalında salt-okunur "Evraklarım" yüzeyi: eksik listesi, son tarih, "neden isteniyor". Dosya yükleme yalnız personelde kalır. | Velinin ne getireceğini bilmesi hatırlatmanın yarısıdır; yükleme yüzeyi açmak yeni EF rol kapısı + RLS + pgTAP değişimi demektir ve bu turda gereksiz. |
| K-G45-3 | **Belge kataloğu org düzeyinde yönetilir.** Okul kendi belge setini düzenler: zorunlu / koşullu / isteğe bağlı, son tarih politikası, yıllık yenileme, sıralama, okul-özel belge ekleme. Varsayılan set K-G45-8'deki dokuz türdür. | Çok kiracılı üründe her okul farklı belge ister; bugünkü dört yerde elle senkron tutulan sabit slug listesi ikinci müşteride kod değişikliği gerektirirdi. |
| K-G45-4 | **Hatırlatma: son tarih + gecikme + uygulama içi.** Zil sayacı, dashboard kartı, veli portalı uyarısı, gecikme rozeti, personelin yazdırdığı tebligat yazısı. Otomatik zamanlı hatırlatma kuyruğu (cron) AÇILMAZ. | Gerçek gönderim kanalı (SMS/e-posta) hâlâ yok; kuyruk kimin onaylayıp hangi kanaldan göndereceği tanımlanmadan ölü katman olur. §19 sahte-gönderim yasağı. |
| K-G45-5 | **Öğrenci ekleme formu tam sayfa adımlı sihirbaza dönüşür.** Yeni rota `/lottery/applications/yeni` ve `/lottery/applications/:applicationId/duzenle`, dört adım, adım patikası, taslak koruma. Mevcut `ApplicationFormDialog` KALDIRILIR. | 652 satırlık form `max-w-md` dialogda ~20 alanı alt alta diziyor; mobilde kullanılamaz durumda. Adımlı akış hem doğrulama yükünü böler hem KVKK onaylarını görünür kılar. |
| K-G45-6 | **Tarama saklama isteğe bağlı, aşı kartı ve RAM raporunda açık rızaya bağlı.** Varsayılan "teslim alındı" işaretidir; dosya şart değildir. Katalogda `dosya_izinli` bu iki tür için varsayılan KAPALI. Rıza yoksa yükleme reddedilir. | KVKK md.4(2)(ç) veri minimizasyonu + md.6 özel nitelikli veri + Kurul 2018/10 tedbirleri. Islak imzalı evrak zaten okul dolabında; kopyasını sunucuda tutmak zorunlu değil. |
| K-G45-7 | **Dört durumlu belge yaşam döngüsü:** `bekleniyor` → `teslim_edildi` → `onaylandi` \| `duzeltme_istendi`. Muafiyet durumu AÇILMAZ; koşulluluk katalogdan otomatik gelir. | Evrakı teslim alan (sekreter) ile içeriği onaylayan (müdür) farklı kişi olabilir. Muafiyet elle işaretlenmek yerine `kosul` alanından türetilir — daha az insan hatası. |
| K-G45-8 | **Bugünkü üç ekstra tür (Anne Vesikalık, Baba Vesikalık, Teslim Alacak Kişi Beyanı) korunur, varsayılan pasif olur.** Katalogda `istege_bagli` + `aktif=false` doğar; okul isterse açar. Silme YOK. | Canlıdaki `child_documents` satırları ve pgTAP/seed fikstürleri bozulmaz; CLAUDE.md "dosya/kod bloğu silmeden önce sor" ve "DB enum değerlerini değiştirme" kuralları. |
| K-G45-9 | **(Faz 2, 2026-09-04) Kaybolan Grup/vardiya filtresinin YERİNE `/documents`'a sınıf filtresi gelir; vardiya RPC'ye eklenmez.** `DocumentFilters.classId` — `shift` bir daha gündeme gelmez. | Faz 1 R12(b)'nin devri: `get_document_compliance` `shift` hiç taşımıyordu. `classId` RPC dönüşünde ZATEN vardı — sınıf filtresi migration'sız/RPC değişmeden eklenebiliyordu; vardiyayı geri getirmek yeni bir kolon+migration gerektirirdi ve okulun günlük evrak takibinde birincil gruplama birimi zaten sınıftır. |
| K-G45-10 | **(Faz 2, 2026-09-04) Rıza kapsamadığı işlemeyi meşrulaştıramaz.** v2.0 sağlık rızası metni kan grubu/alerji/kronik hastalık/ilaç/diyet/acil protokolü sayıyordu, belge TARAMASINI hiç saymıyordu — ama Faz 1 Görev 9 aşı kartı/RAM raporu taramasının yüklenmesini AYNI rızaya bağlamıştı. v3.0 metni taramayı açıkça sayar VE (Görev 4B) rıza kapısı sürüm-duyarlı hâle gelir: eski (v2.0) rıza artık ne yeni yükleme ne mevcut dosyanın görüntülenmesini yetkilendirir. | KVKK md.6 özel nitelikli veri işleme yalnız açık rızanın KAPSADIĞI amaçla sınırlıdır; kapsam dışı bir rızayla işlemeye devam etmek dosyanın var olmasıyla meşrulaşmaz. Uygulama katmanı olmadan (yalnız yeni metin yayımlamak) K-G45-6'nın "rıza yoksa yükleme reddedilir" ilkesi eski rızalarda dişsiz kalırdı — Görev 2'nin incelemesinde bulundu, Görev 4B'yi açtı. |

### 0.2 Mimari kararlar (Fable; tasarım onayında kabul edildi)

| # | Karar | Gerekçe |
|---|---|---|
| E1 | Katalog anahtarı **`(organization_id, doc_type)` bileşik PK**; `child_documents` bu ikiliye **bileşik FK (`on delete restrict`)** ile bağlanır. `child_documents.doc_type` üzerindeki sabit 8-slug CHECK'i KALDIRILIR. | Slug listesinin dört yerde (tablo CHECK · `set_child_document` whitelist · EF `DOC_TYPE_SLUGS` · `@shared/documents`) elle senkron tutulması kalıcı hata kaynağıydı. FK tek doğruluk noktası kurar. `restrict` teslim kaydı olan bir türün silinmesini engeller. Bileşik FK'de `on delete set null` YASAK (G41 dersi: `organization_id`'yi de null'lamaya çalışır, 23502). |
| E2 | Katalog satırları **yeni org'da trigger ile doğar** (`create_default_document_catalog`), mevcut org'lara migration içinde backfill edilir. FK, backfill'den SONRA eklenir. | `org_default_prereg_retention` (G30) birebir emsali. FK'yi önce eklemek mevcut `child_documents` satırlarını yetim bırakırdı. |
| E3 | **Veli görünürlüğü RLS policy'siyle DEĞİL, `SECURITY DEFINER` okuma RPC'siyle** sağlanır (`get_guardian_documents`). `child_documents` üzerinde veli SELECT policy'si AÇILMAZ. | Üç kazanç: (1) `supabase/tests/database/34_child_documents.sql` assert 13 ("veli evrak matrisini HİÇ GÖRMEZ") **aynen geçer**, bilinçli bekçi değişimi gerekmez; (2) `file_path` veliye asla dönmez (RLS kolon bazlı daraltma yapamaz, kolon-grant daraltması personeli de etkilerdi); (3) katalog + durum + gecikme birleşimi tek sorguda gelir (veli portalı sorgu bütçesi, G30 K-P1). |
| E4 | **Uyum hesabı SQL'de tek yerde yaşar:** `get_document_compliance(p jsonb)` hem `/documents` ekranını hem zil sayacını besler; `get_pending_counts`'un `eksik_evrak` dalı aynı yardımcı ifadeyi kullanır. İstemcideki `missingDocs`/`isFullyCompliant`/`computeComplianceStats` hesapları RPC çıktısını okuyacak biçimde sadeleşir. | Bugünkü iki-sorgu + istemci-birleşim modeli katalog ve koşulluluk gelince üç sorguya çıkar ve "eksik" tanımı istemci ile zil sayacı arasında iki kez yazılırdı. İki tanım = kaçınılmaz sapma. |
| E5 | `set_child_document` imzası **`(p jsonb)`'ye taşınır** — `drop function public.set_child_document(uuid, uuid, text, boolean)` + `create function public.set_child_document(p jsonb)`. | Durum + not + teslim tarihi + dönem alanları geldi; `create or replace` ile parametre değiştirmek OVERLOAD üretir ve PostgREST 42725 verir (G43 dersi). Tek çağıran var (`features/documents/api.ts:165-178`). |
| E6 | **RAM koşulunun kaynağı yeni `children.special_education boolean not null default false` kolonudur.** `enroll_application` bunu `applications.special_education`'dan taşır; çocuk formunda da düzenlenebilir. | `children` tablosunda bugün hiçbir özel-eğitim bayrağı yok (doğrulandı). Alternatif kaynak `child_health_profiles.special_condition` serbest metindir ve sağlık rızası kapılıdır — koşul kaynağı olamaz. |
| E7 | **Yeni izin anahtarı AÇILMAZ.** Evrak yüzeyleri `documents.manage` (owner/admin/teacher), katalog ayarı `org.settings` (owner/admin) kullanır. | `PERMISSIONS` matrisi değişirse `tests/shared/permissions-bekci.test.ts` + `supabase/tests/database/43_role_can.sql` birlikte güncellenir; bu turda gereksiz yük. |
| E8 | Yeni tablonun **her iki kör-tarama bekçisi açıkça yazılır**: `mfa_aal2_kapisi` RESTRICTIVE policy (66_mfa assert #11) + `destek_yazma_bekci` statement trigger (90_g38 assert #53). Yeni policy'lerde **literal rol yazılmaz**, `public.role_can(...)` kullanılır (86_g34 assert #12 sayacı 22'de dondurulmuş). | G25/G38 DO-döngüleri yalnız kendilerinden önceki tabloları kapsadı. Literal rol yazan 23. policy bekçiyi kırar. |
| E9 | Aşı kartı / RAM raporu **dosya yükleme yolunda** `health_data` açık rızası aranır (EF `finalize` ve `request-upload`); yeni hata kodu **`riza_yok` → 403**. Teslim işareti (`durum` toggle) rıza kapısız kalır. | "Teslim alındı" işareti sağlık verisi değildir (Dalga 3 TASARIM KARARI 1 korunur); taranmış aşı kartı özel nitelikli sağlık verisidir (KVKK md.6). Kapı yalnız gerçekten PHI üreten yola konur. |
| E10 | Başvuru sihirbazı **yeni rota + lazy chunk**; `save_application` RPC'si ve `manage-lottery` EF sözleşmesi **DEĞİŞMEZ**. Sihirbaz mevcut `applicationV2Schema`'yı adım adım parçalayıp son adımda tek payload gönderir. | Kura v2'nin doğrulama zinciri (TK-G otomasyonları, konum×gerekçe superRefine) sunucuda kilitli; UI yeniden düzenlemesi sunucu sözleşmesine dokunmamalı. Entry bütçesi 260 KB (bugün 241.33). |
| E11 | Ön kayıt formunun ⑥ "Gerekli Belgeler" adımı **okulun gerçek kataloğuna bağlanır**: `get_prereg_form`'un sabit `jsonb_build_array(...)` altı slug'ı yerini katalogdan okunan aktif belge listesine bırakır. **Dosya yükleme EKLENMEZ** (K-C10=A aynen). `PREREG_DOCUMENT_SLUGS`/`PREREG_DOCUMENT_LABELS` sözlüğü KALDIRILIR. | Bugün veliye gösterilen liste (nüfus cüzdanı, ikametgah, sağlık raporu, fotoğraf, aşı kartı, doğum belgesi) okulun gerçekte istediği belgelerle ilgisiz — üçüncü ve yanlış bir sözlük. |
| E12 | Gecikme, tamamlanma yüzdesi ve "eksik" **hesaplanan değerlerdir**, kolon olarak saklanmaz. Son tarih `children.enrollment_date + katalog.son_tarih_gun` ile türetilir; `child_documents.son_tarih` yalnız okulun elle verdiği istisnayı taşır. | Saklanan "gecikmiş" bayrağı her gece güncellenmek zorunda kalır (cron) ve K-G45-4 ile çelişir. |
| E13 | **Belge etiketleri koddan veritabanına taşınır, slug sabiti tohum olarak kalır.** `DocumentTypeSlug` union tipi `string` aliasına açılır ve `DOCUMENT_TYPE_SLUGS` sabiti "varsayılan sistem türleri" anlamıyla korunur (`ram-heyet-raporu` eklenerek dokuz olur) — beş test dosyası onu fikstür olarak kullanmayı sürdürür. **Kaldırılanlar:** `DOCUMENT_TYPE_ETIKETLERI`, `DOCUMENT_TYPES` (`@shared/documents`) ve `DOCUMENT_META` / `belgeKisaEtiket` / `belgeAciklama` (`features/documents/messages.ts`) — bu değerler migration tohumuna taşınır **AMA birebir DEĞİL**: katalogdaki `etiket` (gösterimdeki TEK kaynak) spec §4.1 tablosundaki RESMÎ adlardır, koddaki eski kısa adlar değil; yalnız `kisa_etiket` koddaki `DOCUMENT_META` kısaltmalarından tohumlanır. `belgeToggleSchema` `z.enum(...)` yerine slug regex'i + durum enum'u doğrular; `DocumentEntryMap` `Record<string, …>` olur. | Katalog org düzeyinde dinamikleşince sabit **etiket** sözlüğü ikinci ve çelişkili bir doğruluk kaynağı olurdu: okul adı değiştirdiğinde ekran koddaki eski adı gösterirdi. Slug **listesi** ise çelişki üretmez (yalnız varsayılan tohum) ve `excel.test.tsx`, `resmi-yazi.test.tsx`, `print-alanlari.test.tsx`, `documents.test.tsx`, `shared/documents.test.ts` fikstürlerini ayakta tutar. Tip gevşemesinin bedeli `Record` tam-kapsama zorlamasının kaybıdır — dinamik katalogda zaten sağlanamaz. **Kaldırılan sözlükler K-G45-3 kabulüyle onaylanmış sayılır**; kullanıcı spec incelemesinde ayrıca teyit eder (CLAUDE.md "silmeden önce sor"). Mevcut `child_documents` satırları ve `doc_type` değerleri **değişmez**. **Düzeltme (kontrolör Ruling R4, Görev 11):** bu satırın önceki taslağı "mevcut sözlüklerden BİREBİR tohumlanır" diyordu — bu ifade YANLIŞTI ve uygulamada (Görev 1, `20260903100000_g45_evrak_katalog_sema.sql`) izlenmedi. Kullanıcının işi tanımlarken saydığı altı belge adı ("Acil Durumlarda Başvuru Formu" vb.) MEB yönetmeliğindeki karşılıklarıyla örtüşen RESMÎ adlardır ve koddaki eski kısa adlardan ("Acil Durum Formu" vb.) farklıdır; katalog bu resmî adlarla tohumlandı. Etkisi kozmetiktir — ekrandaki belge adları eskisinden farklı görünür, davranış/veri değişmez ve okul `/settings/evrak` ekranından (Faz 2) zaten değiştirebilir. |
| E14 | **(Faz 2, Görev 2) `upgrade_legal_texts_v3`'ün `photo` dalı YALNIZ aktif sürüm NULL iken (taze org) çalışır ve `'v2.0-2026-08'` ETİKETİYLE yazar** — metin değişmediğinden mevcut org'ların `photo` rızası v3.0'a bilerek TAŞINMAZ/bayatlatılmaz. | `create_organization_with_setup` hem v2 hem v3'ü AYNI transaction'da çağırsaydı `yayinlandi_at` (=`now()`, transaction damgası) EŞİT olur, "aktif sürüm" sıralaması `id desc` — yani RASTGELE uuid — ile çözülürdü; taze org'un aktif fotoğraf metni yazı-tura ile v2.0 çıkabilirdi. |
| E15 | **(Faz 2, Görev 4) `pii.viewed` denetim kaydı İSTEMCİDEN yazılır, EF'ten değil.** | G26'nın mevcut `child x guardian_phone` yolu ZATEN böyle çalışıyor (`log_pii_view` `authenticated`'a grant'lı) — emsal budur; EF'e ikinci bir denetim yazma yolu açmak gereksiz kod ikizi üretirdi. |
| E16 | **(Faz 2, Görev 4) Dosya görüntüleme DAR KAPSAMLI kaldı** — `get_document_compliance` `file_path` DÖNDÜRMEZ; yeni `fetchDocumentFilePath`/`acDocumentDosyasi` (`features/documents/api.ts`) tıklama anında TEK SATIR olarak `child_documents`ten çeker. | `file_path`'i roster-ölçekli bir RPC'ye eklemek PII'yi TÜM listeye yayardı (Faz 1 R12(b)'nin devri). Personelin `child_documents` üzerinde zaten RLS `select` yetkisi var (`documents.manage`); tek-satır sorgu bu yetkiyi aşmaz. |
| E17 | **(Faz 2, plan §"Bu fazda alınan kararlar":95) Tebligat modalının veli-iletişim ek sorgusu (`fetchDocumentGuardianContacts`) RPC'ye TAŞINMAZ.** | Faz 1'in R12(c) devri "tek gidiş-dönüş" cilasıydı, bir kırık değil. Sorgu bugün doğru çalışıyor ve RLS org-izole ediyor. Yanlışsa maliyeti: iki paralel sorgu bir yerine — ölçülen bir yavaşlık YOK. **Düzeltme notu (Görev 12, fix round 1):** bu karar planda ZATEN tanımlıydı ama Görev 12'nin ilk turu bunu belirsiz sanıp Görev 9B'nin konusuna (veli bayat-rıza yüzeyinin yeni RPC/migration gerektirmemesi) yanlışlıkla "E17" etiketi vererek dört kalıcı doküman konumuna hatalı kayıt girdi; kontrolörün incelemesinde yakalanıp düzeltildi — o karar şimdi **E18**'de (aşağıda). |
| E18 | **(Faz 2, Görev 9B) Veli portalının bayat-rıza yüzeyi YENİ RPC/migration GEREKTİRMEDİ.** `RizaOzeti` bileşeni `rizaDurumuHesapla`ya üçüncü bir `aktifSurum` parametresi ekleyip dördüncü bir durum (`bayat`) türetti; yazma yolu mevcut `grantOwnConsent`/`set_own_consent`. | `set_own_consent` (`20260819130000_g26_veli_riza.sql:192-201`) ZATEN sürüm-farkında: eski açık satırı AYNI transaction'da revoke edip yenisini yazıyor. Eksik olan yalnız İSTEMCİ tarafıydı (`VeliRiza` `text_version` taşımıyordu, `rizaDurumuHesapla` sürüm karşılaştırması yapmıyordu) — Görev 9B yalnız yüzeyi açtı. |

---

## 1. Amaç ve kapsam

**Amaç:** Okul, kayıt evrakının hangi çocukta eksik olduğunu tek bakışta görsün; veli ne getireceğini
ve ne zamana kadar getireceğini bilsin; başvuru kaydı dar bir dialogda değil, düzgün bir sihirbazda
alınsın.

**Kapsam İÇİ:**
- `document_catalog` tablosu + varsayılan set + yeni-org trigger'ı
- `child_documents` genişletmesi (durum, teslim/son tarih, not, dönem, onaylayan) + bileşik FK
- `children.special_education` kolonu ve kesin kayıtta taşınması
- Okuma RPC'leri (`get_document_compliance`, `get_guardian_documents`), yazma RPC'leri
  (`set_child_document` v2, `save_document_catalog`, `delete_document_catalog`)
- `get_pending_counts`'a `eksik_evrak` anahtarı (owner/admin + teacher + parent dalları)
- `manage-child-documents` EF'ine katalog `dosya_izinli` ve `health_data` rıza kapısı
- Ekranlar: `/documents` yenilenmesi · çocuk detayında "Evraklar" sekmesi · `/settings/evrak` ·
  veli portalında `evraklar` alt-rotası · dashboard kartı · zil satırı
- Başvuru sihirbazı (`/lottery/applications/yeni` ve `/duzenle`), eski dialogun kaldırılması
- Ön kayıt formunun belge adımının katalog'a bağlanması
- Yeni `ui/` bileşenleri: `IlerlemeCubugu`, `UyariKutusu` + `/dev/showcase` bölümü
- i18n, vitest, pgTAP, doküman güncellemeleri

**Kapsam DIŞI (gerekçeleriyle §12'de):** aday aşaması belge tablosu · veli dosya yükleme ·
kimliksiz ön kayıt formundan yükleme · SMS/e-posta gönderimi · zamanlı hatırlatma kuyruğu (cron) ·
dijital form → PDF üretimi (G46 önerisi) · e-imza · `browser-image-compression` standardı ·
aşı içeriğinin yapılandırılmış toplanması.

---

## 2. Mevcut durum (2026-09-03, `dev` = `fd75c77b`)

| Konu | Bugün | Kaynak |
|---|---|---|
| Evrak tablosu | `child_documents(organization_id, id, child_id, doc_type, is_submitted, file_path, updated_by, timestamps)`, `unique(org, child, doc_type)`; doc_type sabit 8-slug CHECK | `20260805210000_evrak_sema.sql:39-61` |
| Slug listesi | `anne-foto`, `baba-foto`, `ucuncu-kisi-teslim`, `asi-karti`, `veli-sozlesmesi`, `acil-durum-formu`, `ogrenci-bilgi-formu`, `kvkk-onayi` — **dört yerde elle senkron** | `packages/shared/src/documents.ts:20-29` · tablo CHECK `:43-46` · `set_child_document` `20260812140000:1974-1979` · EF `manage-child-documents/index.ts:105-114` |
| G45'in altı belgesiyle eşleşme | **Beşi mevcut**: acil-durum-formu, veli-sozlesmesi, ogrenci-bilgi-formu, asi-karti, kvkk-onayi. **RAM Heyet Raporu için slug YOK** | keşif raporu `cocuk-evrak` |
| Yazma yolları | (1) `set_child_document(p_org, p_child, p_doc_type, p_submitted)` → yalnız `is_submitted`; (2) `manage-child-documents` EF `finalize` → yalnız `file_path`. İkisi **bilinçli bağımsız** | `20260812140000:1941-2013` · `manage-child-documents/index.ts:404-414` |
| RLS | `child_documents_staff_select` (role_can org.admin) + `child_documents_teacher_select` (literal teacher + `current_teacher_child_ids()`); **veli policy YOK**, yazma policy YOK | `20260805210000:72-87` · `20260808120000:277-279` |
| Grant | `select` → authenticated, service_role; `insert, update` → yalnız service_role; `delete` grant YOK | `20260805210000:87` · `20260806100000:22` |
| Ekran | `/documents`: `EvrakOzet` (3 Stat + yazdır/kopyala/Excel) + `EvrakMatrisi` (öğrenci×8 optimistic toggle + satır-genişlet yükleme) + `TebligatModal` (resmî yazı, SMS "Yakında") | `routes/documents/index.tsx:46-192` · `features/documents/components/*` |
| Eksiklik kavramı | `missingDocs`/`isFullyCompliant`/`computeComplianceStats` istemcide; **her belge herkese zorunlu**; son tarih/gecikme/durum kavramı YOK | `features/documents/api.ts:187-220` |
| Çocuk detayı | Sekmeler: genel/veliler/devam/raporlar/aidat/notlar — **evrak sekmesi YOK** | `routes/children/detail.tsx:379-388` |
| Veli portalı | 10 alt-rota (`VELI_ALT_ROTALAR`); evrak yüzeyi YOK; veli `child_documents`'ı hiç göremez | `features/parent-portal/rotalar.ts:11-22` · pgTAP `34:120-128` |
| Zil sayacı | `get_pending_counts` owner/admin: mazeret, izin, uyari, geciken_fatura, bayat_riza, dekont, on_kayit, destek_yaniti, destek_yazma_onayi — **eksik_evrak YOK** | `20260828210000_g38_oturum_rpc.sql:648, 787-790` |
| Başvuru formu | `/lottery/applications` sayfasında `ApplicationFormDialog` (652 satır, `max-w-md`, ~20 alan, `key` ile remount) | `features/lottery/components/application-form-dialog.tsx` |
| Ön kayıt belge adımı | `get_prereg_form` sabit altı slug döner (`nufus_cuzdani_fotokopisi`…); yalnız bilgilendirme, dosya seçici yok (K-C10=A) | `20260826100000:391-394` · `packages/shared/src/prereg.ts:27-34` |
| Özel eğitim bayrağı | `applications.special_education` VAR; `children` tarafında **karşılığı YOK** (doğrulandı) | `20260829100000_g41_basvuru_sema.sql:74` |
| Migration damgası | Dizindeki en büyük: `20260901180000` | `supabase/migrations/` |

---

## 3. Mevzuat ve KVKK dayanağı

> Hukuki tavsiye değildir. G30'daki gibi hukukçu incelemesi önerisi geçerliliğini korur.

| Bulgu | Ürün kuralı |
|---|---|
| MEB Okul Öncesi Yönetmeliği md.11(5)(e): "Kesin kaydı yapılan çocukların velilerine **Acil Durumlarda Başvuru Formu EK-1** doldurtularak **Sözleşme EK-2** imzalanır." | K-G45-1: takip kesin kayıtta başlar. İki belge varsayılan `zorunlu`. |
| Özel Öğretim Kurumları Yönetmeliği md.51(1): özel okul öncesi kurumlar dengi resmî okulun yönetmeliğini uygular; md.53(1): sözleşme Bakanlıkça belirlenen standart formdur (OOKGM, 07.01.2025) | Veli Sözleşmesi türünün açıklaması "Bakanlıkça yayımlanan Öğrenci Kayıt Sözleşmesi'nin ıslak imzalı nüshası" olarak güncellenir. Şablon üretimi G46. |
| Özel Eğitim Hizmetleri Yönetmeliği md.7(2), md.40(1)(d): **Özel Eğitim Değerlendirme Kurulu Raporu** kaynaştırma kararı ve BEP için gerekir, veli talebine bağlıdır; kayıt önkoşulu değildir | K-G45-7 + E6: RAM raporu `kosullu` (`ozel_egitim`); işaretsiz çocukta satır **hiç görünmez**. Etiket "RAM Özel Eğitim Değerlendirme Kurulu Raporu". |
| AYM, Halime Sare Aysal (B. No 2013/1789, 11.11.2015): çiçek dışı aşılar için zorunlu aşının kanuni dayanağı yok | Aşı kartı eksikliği **hiçbir akışı bloklamaz**; katalogda okul isterse `zorunlu` yapabilir ama kayıt/başvuru engellenmez. UI'da "zorunlu" ifadesi bu tür için varsayılan olarak kullanılmaz. |
| KVKK md.6 (7499 s. Kanun ile değişik): sağlık verisi özel nitelikli; Kurul 2018/10: kriptografik saklama, erişim loglama, iki kademeli kimlik doğrulama | E9: aşı kartı ve RAM taraması için `health_data` açık rızası; her görüntüleme `pii.viewed` denetim kaydına; `documents` bucket zaten private + imzalı URL + AAL2 kapısı. |
| KVKK md.4(2)(ç) ölçülülük; Kurul 2025/2120 ilke kararı (kimlik fotokopisi yerine görerek doğrulama) | K-G45-6: varsayılan "teslim alındı" işaretidir; tarama opt-in. Aşı/RAM'de `dosya_izinli` varsayılan kapalı. |
| Kurul 2020/255 (eğitim kurumu, 50.000 TL): genel yönetmeliğe atıf spesifik aydınlatmayı kaldırmaz | Aydınlatma metnine "kayıt belgelerinin teslim takibi" amacı ve saklama süresi eklenir (§11). |
| MEB rehberlik Öğrenci Bilgi Formu yönergesi: "her eğitim öğretim yılı başında güncellenir" | Katalogda `yenileme='yillik'` seçeneği; Öğrenci Bilgi Formu ve Acil Durum Formu varsayılan yıllık. |
| Sektör (Brightwheel): durum makinesi + hatırlatma ritmi T+3/7/14/21, son tarihe D-7/D-3/D-1 | K-G45-7 dört durum; ritim K-G45-4 gereği otomatik değil, gecikme rozeti + personel tebligatı olarak karşılanır. |

---

## 4. Veri modeli

### 4.1 `document_catalog` — yeni tablo

```sql
create table public.document_catalog (
  organization_id uuid not null references public.organizations(id) on delete cascade,
  doc_type        text not null,
  etiket          text not null,              -- gösterimdeki TEK kaynak (E13)
  kisa_etiket     text not null,              -- matris kolon başlığı (dar)
  aciklama        text,
  zorunluluk      text not null default 'zorunlu',
  kosul           text,                       -- yalnız zorunluluk='kosullu' iken dolu
  yenileme        text not null default 'tek_seferlik',
  son_tarih_gun   integer not null default 30,
  dosya_izinli    boolean not null default true,
  sistem_turu     boolean not null default false,
  aktif           boolean not null default true,
  sira            integer not null default 0,
  updated_by      uuid references auth.users(id),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  primary key (organization_id, doc_type),
  constraint document_catalog_doc_type_check
    check (doc_type is not null and doc_type ~ '^[a-z0-9-]{3,40}$'),
  constraint document_catalog_zorunluluk_check
    check (zorunluluk is not null and zorunluluk in ('zorunlu', 'kosullu', 'istege_bagli')),
  constraint document_catalog_kosul_check
    check (
      (zorunluluk = 'kosullu' and kosul is not null and kosul in ('ozel_egitim'))
      or (zorunluluk <> 'kosullu' and kosul is null)
    ),
  constraint document_catalog_yenileme_check
    check (yenileme is not null and yenileme in ('tek_seferlik', 'yillik')),
  constraint document_catalog_son_tarih_check
    check (son_tarih_gun >= 0 and son_tarih_gun <= 365),
  constraint document_catalog_etiket_check
    check (length(btrim(etiket)) between 2 and 80),
  constraint document_catalog_kisa_etiket_check
    check (length(btrim(kisa_etiket)) between 2 and 20),
  constraint document_catalog_aciklama_check
    check (aciklama is null or length(aciklama) <= 300)
);

create index document_catalog_org_idx on public.document_catalog (organization_id);
create trigger set_updated_at before update on public.document_catalog
  for each row execute function public.set_updated_at();
```

**CHECK'lerde `is not null and ... in (...)` kalıbı zorunludur** — G41 dersi: `col in ('a','b')`
NULL'da ihlal saymaz.

**Varsayılan set** (yeni org trigger'ı ve backfill aynı listeyi yazar; etiketler migration'da
tohumlanır, sonrasında okul değiştirebilir):

| `doc_type` | `etiket` | `kisa_etiket` | `zorunluluk` | `kosul` | `yenileme` | `son_tarih_gun` | `dosya_izinli` | `aktif` | `sira` |
|---|---|---|---|---|---|---|---|---|---|
| `acil-durum-formu` | Acil Durumlarda Başvuru Formu | Acil Form | zorunlu | — | yillik | 30 | true | true | 10 |
| `veli-sozlesmesi` | Okul Öncesi Veli Sözleşmesi | Sözleşme | zorunlu | — | yillik | 30 | true | true | 20 |
| `ogrenci-bilgi-formu` | Öğrenci Bilgi Formu | Öğr. Formu | zorunlu | — | yillik | 30 | true | true | 30 |
| `asi-karti` | Çocuk Aşı Kartı | Aşı Kartı | zorunlu | — | tek_seferlik | 30 | **false** | true | 40 |
| `ram-heyet-raporu` | RAM Özel Eğitim Değerlendirme Kurulu Raporu | RAM Raporu | **kosullu** | `ozel_egitim` | tek_seferlik | 60 | **false** | true | 50 |
| `kvkk-onayi` | KVKK Açık Rıza Onayı | KVKK | zorunlu | — | tek_seferlik | 30 | true | true | 60 |
| `anne-foto` | Anne Vesikalık Fotoğrafı | Anne Foto | istege_bagli | — | tek_seferlik | 30 | true | **false** | 70 |
| `baba-foto` | Baba Vesikalık Fotoğrafı | Baba Foto | istege_bagli | — | tek_seferlik | 30 | true | **false** | 80 |
| `ucuncu-kisi-teslim` | Teslim Alacak Kişi Beyanı | 3. Kişi | istege_bagli | — | tek_seferlik | 30 | true | **false** | 90 |

Dokuzunun tamamı `sistem_turu = true` doğar (K-G45-8: silinemez, kapatılabilir). Etiket ve
`kisa_etiket` sütunları mevcut `DOCUMENT_TYPE_ETIKETLERI` ve `DOCUMENT_META` değerlerinden
tohumlanır — yani bugünkü ekran metinleri birebir korunur, yalnız kaynakları koddan veritabanına
taşınır.

**RLS ve grant:**

```sql
alter table public.document_catalog enable row level security;

create policy document_catalog_staff_select on public.document_catalog for select
  using (
    organization_id in (select public.current_org_ids())
    and public.role_can(coalesce(public.current_role(organization_id), ''), 'documents.manage')
  );

create policy mfa_aal2_kapisi on public.document_catalog as restrictive to authenticated
  using (
    coalesce((select auth.jwt() ->> 'aal'), 'aal1') = 'aal2'
    or not (select public.mfa_dogrulanmis_faktor_var())
  );

create trigger destek_yazma_bekci
  before insert or update or delete or truncate on public.document_catalog
  for each statement execute function public.destek_yazma_bekci();

revoke all on table public.document_catalog from public, anon, authenticated;
grant select on table public.document_catalog to authenticated;
```

Yazma yalnız DEFINER RPC üzerinden (`grant insert/update` verilmez; RPC'ler tabloya doğrudan yazar).
`documents.manage` teacher'ı da kapsar — öğretmen kataloğu **okur**, değiştiremez (yazma RPC'si
`org.settings` ister).

### 4.2 `child_documents` — genişletme

```sql
alter table public.child_documents
  add column durum          text not null default 'bekleniyor',
  add column teslim_tarihi  date,
  add column son_tarih      date,          -- yalnız okulun elle verdiği istisna
  add column not_metni      text,
  add column donem          text,          -- yillik belgelerde '2026-2027'
  add column onaylayan      uuid references auth.users(id),
  add column onay_tarihi    timestamptz;

alter table public.child_documents
  add constraint child_documents_durum_check
    check (durum is not null and durum in
      ('bekleniyor', 'teslim_edildi', 'onaylandi', 'duzeltme_istendi')),
  add constraint child_documents_not_check
    check (
      (durum = 'duzeltme_istendi' and not_metni is not null and length(btrim(not_metni)) > 0)
      or (durum <> 'duzeltme_istendi')
    ),
  add constraint child_documents_not_uzunluk_check
    check (not_metni is null or length(not_metni) <= 500),
  add constraint child_documents_donem_check
    check (donem is null or donem ~ '^\d{4}-\d{4}$');

-- E1: sabit slug CHECK'i kalkar, yerini katalog FK'si alır (backfill'den SONRA)
alter table public.child_documents drop constraint child_documents_doc_type_check;
alter table public.child_documents
  add constraint child_documents_catalog_fk
    foreign key (organization_id, doc_type)
    references public.document_catalog (organization_id, doc_type)
    on delete restrict;
```

**`is_submitted` korunur.** Yeni yazma yolu `durum` yazar ve aynı ifadede
`is_submitted := (durum in ('teslim_edildi', 'onaylandi'))` senkronunu tutar. Böylece EF `finalize`,
mevcut pgTAP assert'leri ve okuma yolları kırılmaz; kolon ileride ayrı bir işte düşürülebilir
(devir notu §12).

`unique(organization_id, child_id, doc_type)` **korunur** — yıllık yenilemede satır çoğaltılmaz,
`donem` alanı güncellenir ve durum `bekleniyor`a döner (dönem geçişi §5.3).

### 4.3 `children.special_education` — yeni kolon (E6)

```sql
alter table public.children
  add column special_education boolean not null default false;
```

Üç yazıcı: (1) `enroll_application` — `applications.special_education` değerini `children` INSERT'üne
ekler; (2) `upsert_child_with_guardians` — çocuk formundaki alan; (3) migration backfill'i:
`update children c set special_education = true from applications a
 where a.child_id = c.id and a.special_education` (kesin kayıtları geçmişe dönük işaretler).

### 4.4 RPC ve EF envanteri

| Ad | İmza | Tür | Kapılar | Not |
|---|---|---|---|---|
| `aktif_egitim_yili()` | `()` → `text` | `language sql stable`, saf yardımcı | — | §5.3. Yalnız DEFINER RPC'ler içinden çağrılır; `revoke` üçlüsüne **service_role de dâhil** (dar duruş, G40). Gerçek imza (Görev 11 teyidi): `20260903120000_g45_yardimci_ve_toggle.sql`. |
| `get_document_compliance` | `(p jsonb)` → `jsonb` | DEFINER, stable | `documents.manage` → abonelik | Roster (`active`/`on_leave`) × aktif katalog; teacher `current_teacher_child_ids()` ile daralır; kampüs süzgeci `p->>'location_id'`. Dönüş: `{satirlar: [...], ozet: {toplam, eksiksiz, eksik, geciken, oran}}`. **Sayfalama yok** — bugünkü `fetchChildDocuments` de tüm roster'ı çekiyor; 300 çocuk × 9 belge ≈ 2700 hücre tek jsonb'de gelir. Ölçüm plan görevinde yapılır; 500+ çocukta yavaşlarsa keyset sayfalama devir kartına yazılır. |
| `get_guardian_documents` | `(p jsonb)` → `jsonb` | DEFINER, stable | veli: `child_id in current_guardian_child_ids()` | E3. `file_path` **dönmez**; `dosyaVar: boolean` döner. Katalog etiketi + açıklama + son tarih + durum. |
| `set_child_document` | `(p jsonb)` → `void` | DEFINER | `documents.manage` → abonelik → katalog satırı var ve aktif → çocuk org+lokasyon → teacher daraltma | **E5: eski 4-parametreli imza DROP edilir.** `p`: `organization_id, child_id, doc_type, durum, not_metni?, teslim_tarihi?, son_tarih?`. `duzeltme_istendi` iken `not_metni` zorunlu. `is_submitted` senkronu. Audit `child_document.updated`, diff `{doc_type, durum}` (PII yok). |
| `save_document_catalog` | `(p jsonb)` → `jsonb` | DEFINER | `org.settings` → abonelik → girdi | Ekle/güncelle. Sistem türünde `doc_type` ve `sistem_turu` değiştirilemez; okul-özel türde `doc_type` slug'ı sunucuda `etiket`ten üretilir (`ozel-<n>` biçimi, çakışmada artırılır). Audit `document_catalog.updated`. |
| `delete_document_catalog` | `(p jsonb)` → `void` | DEFINER | `org.settings` → abonelik → `sistem_turu = false` → hiç `child_documents` satırı yok | Sistem türü silinemez (`gecersiz_durum`); kaydı olan tür silinemez (FK `restrict` ikinci savunma). Audit `document_catalog.updated` diff `{doc_type, silindi: true}`. |
| `get_pending_counts` | `(p_org uuid, p_location uuid)` → `jsonb` | DEFINER | mevcut | `create or replace`, **G38 gövdesi taban** (`20260828210000:648`). owner/admin ve teacher dallarına `eksik_evrak`; parent dalına `eksik_evrak` (kendi çocukları). İmza DEĞİŞMEZ. |
| `enroll_application` | `(p jsonb)` → `uuid` | DEFINER | mevcut | `create or replace`, G41 gövdesi taban (`20260829170000:817`). `children` INSERT'üne `special_education` eklenir. |
| `upsert_child_with_guardians` | mevcut | DEFINER | mevcut | `create or replace`, en güncel gövde taban. `special_education` payload alanı. |
| `get_prereg_form` | `(p_kod text)` → `jsonb` | DEFINER, service_role-only | mevcut | `create or replace`, G31 gövdesi taban (`20260826100000:323`). Sabit `belgeler` dizisi katalogdan okunan aktif + `zorunluluk <> 'istege_bagli'` listesine dönüşür: `[{doc_type, etiket, aciklama}]`. |
| `create_default_document_catalog` | trigger fn | — | — | Yeni org'da dokuz satır. `org_default_prereg_retention` emsali. |
| `manage-child-documents` (EF) | `request-upload` / `finalize` | — | mevcut + E9 | `scope='child-document'` yolunda: katalog satırı `aktif` ve `dosya_izinli` değilse `gecersiz_durum`; `doc_type in ('asi-karti','ram-heyet-raporu')` ise `consents` tablosunda o çocuk için geçerli `health_data` rızası yoksa **`riza_yok` → 403**. |

**ACL (G40, her fonksiyon migration'ında zorunlu):**
```sql
revoke all on function public.<ad>(<imza>) from public, anon, authenticated;
grant execute on function public.<ad>(<imza>) to authenticated;   -- service_role gerekiyorsa ayrıca
```

### 4.5 Hata kodları

| Kod | HTTP | Ne zaman |
|---|---|---|
| `yetkisiz` | 401 | rol kapısı, org/lokasyon korelasyonu, teacher daraltması |
| `gecersiz_girdi` | 400 | jsonb cast, alan sınırı, bilinmeyen durum/zorunluluk değeri, `duzeltme_istendi` + boş not |
| `gecersiz_durum` | 409 | katalogda olmayan/pasif `doc_type`, sistem türünü silme, kaydı olan türü silme, `dosya_izinli=false` iken yükleme |
| `bulunamadi` | 404 | çocuk/katalog satırı yok |
| `abonelik_yok` | 402 | abonelik `active`/`trialing` değil |
| `riza_yok` | **403 (YENİ)** | E9: aşı/RAM taraması yüklenirken `health_data` açık rızası yok |

`riza_yok` kodu `manage-child-documents/index.ts` `ERROR_STATUS` haritasına ve
`features/documents/messages.ts` `mapDocumentsError` zincirine eklenir. **Yeni kod mevcut kodların
alt dizesi olmamalı** (`includes` tabanlı eşleme kuralı).

---

## 5. Uyum hesabı (tek tanım — E4)

### 5.1 Bir belgenin bir çocuk için gerekli olması

```
gerekli(çocuk, katalog_satırı) :=
     katalog_satırı.aktif
 AND ( katalog_satırı.zorunluluk = 'zorunlu'
    OR (katalog_satırı.zorunluluk = 'kosullu'
        AND katalog_satırı.kosul = 'ozel_egitim'
        AND çocuk.special_education) )
```

`istege_bagli` satırlar listede **görünür** (personel isterse işaretler) ama eksik sayılmaz ve
tamamlanma paydasına girmez.

### 5.2 Durum ve gecikme

```
eksik(çocuk, belge)   := gerekli AND durum NOT IN ('teslim_edildi', 'onaylandi')
son_tarih(çocuk, blg) := coalesce(child_documents.son_tarih,
                                  children.enrollment_date + katalog.son_tarih_gun)
                         -- enrollment_date NOT NULL default current_date
                         -- (domain_core.sql:52) ⇒ hesap her zaman tanımlı
geciken(çocuk, belge) := eksik AND son_tarih < current_date   -- İstanbul günü
```

Tarih karşılaştırması `(now() at time zone 'Europe/Istanbul')::date` ile yapılır (repo kuralı).

`duzeltme_istendi` **eksik sayılır** (belge geri istenmiştir) ve rozeti `warning`'dir; gecikmişse
`danger`'a döner.

### 5.3 Yıllık yenileme ve eğitim-öğretim yılı

`yenileme='yillik'` olan bir belge, **eğitim-öğretim yılı** değiştiğinde yeniden beklenir.

⚠ Bu dönem, kura dönemiyle **aynı değildir**. `defaultApplicationPeriod()`
(`features/lottery/api.ts:1982-1985`) `${istanbulYear + 1}-${istanbulYear + 2}` döndürür — yani
*gelecek* eğitim yılının kura dönemidir. Evrak yenilemesi çocuğun *içinde bulunduğu* yılı ister.
Tek doğru kaynak, yeni bir SQL yardımcı fonksiyonudur:

```sql
create or replace function public.aktif_egitim_yili()
returns text language sql stable as $$
  select case
    when extract(month from (now() at time zone 'Europe/Istanbul')) >= 8
      then to_char((now() at time zone 'Europe/Istanbul'), 'YYYY') || '-' ||
           to_char((now() at time zone 'Europe/Istanbul') + interval '1 year', 'YYYY')
    else to_char((now() at time zone 'Europe/Istanbul') - interval '1 year', 'YYYY') || '-' ||
         to_char((now() at time zone 'Europe/Istanbul'), 'YYYY')
  end;
$$;
```

Eşik **1 Ağustos**'tur (MEB çalışma takviminin yıl başlangıcına en yakın sabit gün). **Düzeltme
(kontrolör Ruling KK4, Görev 11):** bu bölüm önceki taslakta fonksiyonu `immutable` olarak
işaretliyordu — yanlıştı, gerçek uygulama (`20260903120000_g45_yardimci_ve_toggle.sql`)
**`stable`**'dır ve öyle kalmalıdır: `now()` kullandığından `immutable` etiketi planlayıcının
sonucu yanlışlıkla önbelleğe almasına yol açardı. Fonksiyon `stable` olduğu için `set
search_path` **yazılmaz** (G43 dersi: SET yan tümceli SQL fonksiyonu inline edilemez, çağrıldığı
DEFINER RPC'lerin indeks kullanımını bozardı). **Düzeltme (final bütün-dal incelemesi, I3):** bu
paragraf önceki taslakta istemci tarafında da bir `aktifEgitimYili()` karşılığı ve iki uygulamanın
sınır günü paritesini kilitleyen bir test istiyordu — Faz 1 sonu itibarıyla `features/documents/`
katmanında bu değeri tüketen HİÇBİR kod yoktur (uyum/gecikme hesabı TAMAMEN sunucuda,
`get_document_compliance`/`get_guardian_documents` içinde yapılır — istemci yalnız dönen
`yenilenmeli`/`gerekli`/`eksik` bayraklarını okur). Kodsuz bir tüketici için parite fonksiyonu +
test yazmak YAGNI ihlalidir (bu spec'in R2/R12 kararlarındaki AYNI ilke). **Faz 2'de** katalog
ekranı veya çocuk detayı Evraklar sekmesi istemci tarafında "bu yıl mı yenilenecek" göstermek
isterse (ör. son-tarih sayacı, önizleme), `aktifEgitimYili()` VE parite testi O ZAMAN, gerçek bir
çağıran ortaya çıktığında eklenir.

Satır çoğaltılmaz: `get_document_compliance`, `child_documents.donem` güncel eğitim yılından küçükse
belgeyi `bekleniyor` sayar ve UI'da "Yenilenmesi gerekiyor" notu gösterir. Personel yeni teslimi
işaretlediğinde `set_child_document` `donem`'i güncel yıla çeker.

**Otomatik toplu iş yoktur** (K-G45-4) — dönem geçişi hesaplanan bir durumdur.

### 5.4 Tamamlanma oranı

```
oran := onaylandi_veya_teslim_edilmiş_gerekli_belge_sayısı / gerekli_belge_sayısı
```

Öğrenci başına ve okul geneli aynı formül. `computeComplianceStats`'ın bugünkü
"öğrenci × 8 sabit" paydası kalkar.

---

## 6. Yüzeyler

### 6.1 `/documents` — Evrak (yenilenir)

Rota, izin ve kabuk değişmez (`RequireNotAccounting`, sayfa içi parent/accounting yetkisiz,
`documents.manage`). Veri kaynağı `get_document_compliance` RPC'sine geçer.

**Üst şerit — özet.** Üç `Stat` korunur, dördüncüsü eklenir: Uyum oranı (`IlerlemeCubugu` ile) ·
Eksiksiz öğrenci (success) · Eksik evraklı öğrenci (danger) · **Geciken belge** (danger).
Yazdır / Kopyala / Excel araçları korunur; Excel'e `durum`, `son_tarih`, `gecikme_gun` kolonları
eklenir.

**Filtreler.** Bugünkü arama/belge türü/durum filtrelerine ek: "Yalnız gecikenler",
"İnceleme bekleyenler" + **sınıf filtresi** (K-G45-9 — kaybolan Grup/vardiya filtresinin
YERİNE; `classId` `get_document_compliance` dönüşünde zaten var, `shift` RPC'ye
eklenmez, vardiya KALICI olarak geri gelmez). **Filtre state'i `useSearchParams`'a
taşınır** (bugün `useState`) — zil ve dashboard bağlantılarının `?durum=eksik` ile derin
bağlanabilmesi için (§10.2 "yeni ekran" kuralı, `lottery/applications.tsx:60-64` emsali).

**Sıralama.** Varsayılan: geciken belgesi olanlar önce, sonra inceleme bekleyenler, sonra ad.

**Matris.** Kolonlar artık katalogdan gelir (aktif satırlar, `sira`'ya göre). Hücre bugünkü ikili
toggle yerine dört durumlu bir kontrole dönüşür: tıklama `bekleniyor ⇄ teslim_edildi` arasında
optimistic geçiş yapar (mevcut `onMutate`/rollback kalıbı korunur); sağ üst köşedeki küçük menü
"Onayla" / "Düzeltme iste" / "Dosya" eylemlerini taşır. Koşullu belge, koşulu sağlamayan çocukta
**boş hücre** olarak çizilir (tire) — "eksik" görüntüsü vermez.

Satır genişletildiğinde: belge başına son tarih, teslim tarihi, düzeltme notu, dosya widget'ı
(`dosya_izinli` false ise widget hiç render edilmez, yerinde açıklama).

**Tebligat.** `TebligatModal` korunur; metne gecikme bilgisi ve son tarih eklenir. Toplu tebligat:
seçili öğrenciler için tek yazdırma çıktısı.

### 6.2 Çocuk detayında "Evraklar" sekmesi (yeni)

`routes/children/detail.tsx` sekmelerine `evrak` eklenir (`enabled: sekme === 'evrak'` kalıbı ile
tembel sorgu). İçerik: tamamlanma çubuğu + belge satırları (durum rozeti, son tarih, teslim tarihi,
düzeltme notu, dosya varsa "Görüntüle"). Eksiksizse `MuhurRozet` ile "Evrak Dosyası Tamam" damgası.

Genel sekmesine tek satırlık özet: `Badge tone="danger"` "3 belge eksik" (yalnız `canManage`).

### 6.3 `/settings/evrak` — Belge Kataloğu (yeni)

`RequireNotAccounting` + `org.settings` (owner/admin). Ayarlar sekme çubuğuna eklenir.

Liste: sıralı katalog satırları. Her satır: etiket, zorunluluk seçici (`Select`), koşul
(yalnız `kosullu` iken görünür), yenileme (`Select`), son tarih günü (`Input` number),
"Tarama yüklenebilir" (`Switch`), aktiflik (`Switch`), sıra (yukarı/aşağı düğmeleri).
Sistem türlerinde etiket alanı düzenlenebilir ama boşaltılamaz; silme düğmesi yok.

"Belge Ekle" → `Dialog`: etiket (zorunlu), açıklama, zorunluluk, yenileme, son tarih günü,
tarama izni. Sunucu slug üretir.

Aşı kartı ve RAM satırlarında bilgi kutusu: "Tarama yüklenirse sağlık verisi açık rızası aranır."

### 6.4 Veli portalı — `evraklar` alt-rotası (yeni, salt-okunur)

`VELI_ALT_ROTALAR`'a `evraklar` eklenir (üç dokunuş: `features/parent-portal/rotalar.ts` ·
`router.tsx` `veliAltRotaElemanlari` · `nav-items.ts` `VELI_OGELERI`). Veri kaynağı
`get_guardian_documents` (E3).

İçerik: seçili çocuk için tamamlanma çubuğu + belge listesi. Her satır: etiket, "neden isteniyor"
açıklaması, durum rozeti, son tarih ("15 Eylül'e kadar" / "4 gün gecikti"). Teslim edilmişse yeşil
onay. Aşı kartı satırında bilgi notu: "Aşı kartınızı e-Nabız'dan PDF olarak indirebilir veya
QR kodunu okulda gösterebilirsiniz." (fotokopi istenmez).

Üstte tek cümlelik yönlendirme: "Eksik belgeleri okul idaresine elden teslim edebilirsiniz."
Yükleme yüzeyi yok (K-G45-2).

`/portal/parent` Bugün ekranında: eksik belge varsa `bugun-ozeti.tsx` eylem şeridine satır
(mevcut üç anahtarın yanına `eksik_evrak`).

### 6.5 Başvuru sihirbazı (K-G45-5)

Yeni rotalar `RequireNotAccounting` altında, lazy chunk:
`/lottery/applications/yeni` ve `/lottery/applications/:applicationId/duzenle`.
Sayfa kapıları `/lottery/applications` ile aynı (`lottery.manage` + `lottery` özelliği + dönem kilidi).

| Adım | Alanlar | Doğrulama |
|---|---|---|
| 1 · Çocuk | `childFirstName`, `childLastName`, `birthDate`, `gender`, **`specialEducation`** | `preregCocuk` sınırlarının başvuru karşılığı; doğum tarihi gelecekte olamaz, 10 yıldan eski olamaz |
| 2 · Veli | `guardianName`, `guardianPhone`, `guardianEmail` | mevcut `applicationSchema` alt kümesi |
| 3 · Kura ve Öncelik | `lotteryPosition` (RadioGroup), `positionReasonCode`, `positionNote`, `ageGroupKeyOverride`, `priorityFlags`, `preferredClassIds` | mevcut `superRefine` kuralları bu adımda çalışır (konum × gerekçe, `okul_karari`/`diger` not zorunlu, override yalnız `dogrudan`) |
| 4 · Onaylar ve Özet | üç hukuki metin + `consentKvkkAydinlatma`, `consentPhoto`, `consentHealthData`, `consentChannel`, `note` + **tüm adımların özeti** | `specialEducation` ⇒ `consentHealthData` zinciri burada kapanır; özet üzerinden herhangi bir adıma dönülebilir |

**Kurallar:**
- Host bir `useState` makinesi tutar, her adım kendi dar RHF formunu taşır (ön kayıt sihirbazı
  `sihirbaz-adimlari.tsx:247-322` kalıbı); ağ çağrısı **yalnız 4. adımın gönderiminde**.
- `AdimPatikasi` (`components/ui/adim-patikasi.tsx`) kullanılır; `features/onboarding` içindeki
  ikinci Stepper emsal alınmaz.
- Adım geçişinde ileri gitmek o adımın doğrulamasını gerektirir; geri gitmek serbest.
- **Taslak koruma:** §10.4 oto-taslak kuralı — 10 sn'de bir `localStorage`
  (`draft:{orgId}:{uid}:basvuru:{applicationId ?? 'yeni'}` — K-G45-17, 2026-09-05: uid
  orgId'den SONRA eklendi, paylaşılan okul bilgisayarında taslak başka kullanıcıya
  teklif edilmesin diye), dönüşte "Taslağı geri yükle?". Düzenleme modunda taslak
  yalnız kullanıcı bir alana dokunduktan sonra yazılır.
- `KaydedilmemisUyari` (mevcut bileşen) sayfadan ayrılışta devrede.
- Evrak **sorulmaz** (K-G45-1) — 4. adımın altında bilgi şeridi: "Kesin kayıtta şu belgeler
  istenecek: …" (katalogdan aktif zorunlu liste; `specialEducation` işaretliyse RAM de görünür).
- **Dönem kilitliyken sayfa `kura_kilitli` bilgilendirmesiyle listeye döner** (Görev 13
  düzeltmesi — bu satır önceki taslakta `gecersiz_durum` diyordu, bu YANLIŞTI: sunucu
  `save_application`'ın hem UPDATE hem CREATE dalında dönem kilitliyken `kura_kilitli`
  fırlatır — `20260829140000_g41_tanim_rpc.sql:1118` [update dalı] ve `:1136-1141`
  [create dalı]. `gecersiz_durum` yalnız `status <> 'pending'` iken atılır [`:1121-1123`];
  `mapLotteryError` ikisini AYRI metinlere eşler [`messages.ts:1165`/`:1168`]).
- `save_application` payload'ı **birebir bugünkü şekliyle** gönderilir (E10); `special_education`
  zaten v2 alanları arasında.
- Eski `ApplicationFormDialog` ve onu açan sayfa state'i silinir; liste sayfasındaki
  "Başvuru Ekle" / "Düzenle" düğmeleri `Link`'e dönüşür.

### 6.6 Ön kayıt formu — belge adımı (E11) — **KAPANDI (Faz 1, Görev 8/11, `097a4b0a`)**

> Bu bölüm Faz 1'de fiilen tamamlandı — `PREREG_DOCUMENT_SLUGS`/`PREREG_DOCUMENT_LABELS`
> sembolleri repoda artık YOK (grep sonucu sıfır), `get_prereg_form` katalogdan döner.
> Aşağıdaki metin tarihî kayıt olarak korunur; Faz 3 planına GİRMEDİ (Görev 13 düzeltmesi
> — plan bunu "spec düzeltmeleri" bölümünde üçüncü hata olarak işaretledi).

`get_prereg_form` artık katalogdan `[{doc_type, etiket, aciklama}]` döner; `BelgelerAdimi` bu listeyi
etiket + açıklama ile gösterir. `PREREG_DOCUMENT_SLUGS` / `PREREG_DOCUMENT_LABELS` ve
`tests/shared/prereg.test.ts:44-49`'daki altı-slug pini kaldırılır.

**Dosya seçici EKLENMEZ.** `tests/features/prereg-sihirbaz.test.tsx:49-51` (`input[type=file]` hiç
render edilmez) ve `tests/prereg-public-guard.test.ts` aynen geçerli kalır.

Metin: "Bu belgeleri şimdi yüklemenize gerek yok — kesin kayıt sırasında okul idaresine teslim
edeceksiniz."

### 6.7 Zil, dashboard ve menü

- **Zil:** `PendingCounts` arayüzüne `eksik_evrak?: number`;
  `notification-bell.tsx` satır listesine `{ anahtar: 'eksik_evrak', etiket: …, href: '/documents?durum=eksik' }`
  (personel) / veli dalında `veliAltRotaYolu('evraklar')`.
  `LAYOUT_METIN.bildirim.satir.eksikEvrak = 'Eksik evraklı öğrenciler'`.
- **Dashboard:** `DikkatGerektirenler` satır haritasına aynı anahtar
  (`DASHBOARD_METIN.dikkat.satir.eksikEvrak`). İki dosya elle senkron tutulur
  (`dikkat-href-senkron` testi ortak anahtarları ölçer).
- **Menü:** `EVRAK` öğesi (`/documents`) korunur. `/settings/evrak` ayarlar sekmesi olarak eklenir,
  ana menüye girmez. Veli ağacına `EVRAKLAR` öğesi eklenir.

---

## 7. Görsel tasarım (frontend-design)

**Tasarım fikri: "Evrak Dosyası".** Her çocuğun bir dosyası vardır; dosya tamamlandığında mühürlenir.
Bu, repoda zaten yaşayan **Mühürlü Defter** imza dilinin (MuhurRozet, `tabular-mono`, `yil-golge`)
doğal uzantısıdır — yeni bir görsel dil icat edilmez, mevcut sistemin kendi diline yaslanır.

**Renk ve durum eşlemesi** (Badge 5-tone, genişletilmez):

| Durum | Tone | Gerekçe |
|---|---|---|
| `bekleniyor` | `neutral` | henüz bir şey olmadı, alarm değil |
| `teslim_edildi` | `info` | alındı, incelenmedi |
| `onaylandi` | `success` | tamam |
| `duzeltme_istendi` | `warning` | eylem velide |
| geciken (herhangi eksik) | `danger` | tek gerçek alarm |

**Belge türünün adı asla semantic tone almaz** — kategori/kimlik etiketidir, `ROZET_BICIM` +
`accent-*` pill ile çizilir (§9.4). Zorunluluk seviyesi de kategoridir: `zorunlu` → `accent-blue`,
`kosullu` → `accent-purple`, `istege_bagli` → `accent-sky`.

**Tipografi ve ritim.** Mevcut beş ölçek (`text-caption/body/subtitle/title/display`) dışına
çıkılmaz; sayaçlar `tabular-mono`; boşluk ritmi `gap-6` bölüm / `gap-4` kart içi / `gap-2-3` satır;
yeni kodda `space-y-*` kullanılmaz.

**Sihirbazın ritmi.** Her adım tek bir sorunun cevabını ister ve nefes alan bir alanda durur:
adım başlığı (`text-title`, `font-display`) + tek cümlelik açıklama + alanlar tek kolonda,
`max-w-2xl` içinde. Kalabalık üçüncü adım (kura konumu) iki bölüme ayrılır: "Bu başvuru kuraya
nasıl girsin?" ve "Öncelik ve sınıf tercihi". Dördüncü adımın özeti, doldurulan bilgiyi okunur bir
künye olarak gösterir — form alanlarının tekrarı değil.

**Hareket.** Tek orkestre edilmiş an: adım geçişinde `AdimPatikasi`'nın nokta dolumu
(`--duration-kisa`, `--ease-toren`). Kart girişlerinde fade-slide **yoktur**. Dosya tamamlandığında
`MuhurRozet` bir kez `animate-muhur-bas` ile basılır — bu, ekranın hatırlanacak tek anıdır ve
gerisi sessiz kalır.

**Yeni `ui/` bileşenleri** (her biri: `forwardRef` + `cva`, dört durum, showcase bölümü, `tests/ui`
testi, iki temada kontrast ölçümü):

1. **`IlerlemeCubugu`** — `evrak-ozet.tsx:163-171`'deki el yazımı çubuğun bileşene çıkarılmış hâli.
   `role="progressbar"`, `aria-valuenow/min/max`, `tone` (`default|success|warning|danger`),
   `size` (`sm|md`). Dinamik genişlik `style={{width}}` ile (design-guard'ın `ARBITRARY_PX`
   kuralına takılmayan onaylı yol).
2. **`UyariKutusu`** — bugün üç ayrı yerde elle yazılan uyarı deseninin
   (`aday-karti.tsx:270`, `on-kayit/form.tsx:277`, `photo-section.tsx:97`) tek `cva`'sı.
   `tone` (`info|warning|danger|success`), `icon?`, `baslik?`, `children`.

**`DialogContent`'e `size` varyantı** eklenir (`md` varsayılan = `max-w-md`, `lg` = `max-w-2xl`) —
katalog "Belge Ekle" dialogu için. Ekranda `className` ile genişlik ezilmez (§9.4 md.4).

**Erişilebilirlik.** Matris hücresi `aria-pressed` yerine dört durumlu olduğu için
`aria-label="<Belge adı> — <durum>"` + menü; dokunma hedefleri ≥44px; koşulsuz boş hücre
`aria-hidden` değil, "Bu çocuk için istenmiyor" `sr-only` metniyle okunur.

---

## 8. Hatırlatma (K-G45-4)

Gerçek gönderim kanalı yok; **sahte gönderim yapılmaz** (§19). Beş kanal:

1. **Zil sayacı** — "Eksik evraklı öğrenciler: 7" → `/documents?durum=eksik`
2. **Dashboard kartı** — yöneticinin "Dikkat gerektirenler" listesinde satır
3. **Gecikme rozeti** — matris ve çocuk detayında `danger` + "N gün gecikti"
4. **Veli portalı** — `evraklar` alt-rotası + Bugün ekranında eylem satırı
5. **Tebligat yazısı** — mevcut `TebligatModal`; yazdır/kopyala; `communication_logs`'a
   `log_type='tebligat'` (mevcut CHECK değeri, yeni değer açılmaz)

Öğretmen kendi sınıfının eksiklerini görür (`documents.manage` + `current_teacher_child_ids()`).

**Otomatik zamanlı hatırlatma açılmaz.** SMS/e-posta geldiğinde (Netgsm/İYS ve Resend 🔒 kullanıcı
adımları) `scan_attendance_alerts` kalıbıyla bir kuyruk tablosu + `pg_cron` boş slotu eklenebilir —
devir notu §12.

---

## 9. Güvenlik ve KVKK

- **Yeni tablo:** RLS AÇIK, `mfa_aal2_kapisi` RESTRICTIVE, `destek_yazma_bekci` trigger, açık
  `revoke`/`grant`, izolasyon (negatif) pgTAP testi (E8).
- **`anon`'a hiçbir hak verilmez.** Ön kayıt formundaki belge listesi service_role EF'i üzerinden
  gelir (`public-prereg` → `get_prereg_form`).
- **Veli:** tabloyu doğrudan göremez (E3); RPC `file_path` döndürmez; `child_national_id` benzeri
  hiçbir hassas alan bu yüzeyde yok.
- **Özel nitelikli veri (E9):** aşı kartı ve RAM taraması `health_data` açık rızasına bağlı;
  varsayılan `dosya_izinli=false`; her `sign-view` çağrısı `pii.viewed` denetim kaydı üretir
  (`log_pii_view` kalıbı, entity_type `child_document`).
- **Denetim kaydı:** `child_document.updated` (mevcut, diff `{doc_type, durum}`),
  `document_catalog.updated` (yeni). Katalog `packages/shared/src/audit-actions.ts`'e eklenir —
  **kataloğa eklemeden migration'da literal yazılmaz** (vitest katalog testi migration literallerini
  tarar).
- **PII diff'te yok:** dosya adı, dosya yolu, veli adı/telefonu, düzeltme notunun içeriği diff'e
  yazılmaz.
- **İmha:** `children` silindiğinde `child_documents.file_path` zaten `purge_queue`'ya giriyor
  (G26). Katalog satırı org silinince cascade ile gider.
- **Aydınlatma metni:** `legal_texts`'teki `kvkk_aydinlatma` ve `health_data` metinlerine
  "kayıt belgelerinin teslim takibi" (kvkk_aydinlatma) ve aşı/RAM taraması (health_data)
  işleme amacı eklenir (yeni sürüm; `consents.text_version` otomatik ilerler). Hukukçu
  incelemesi önerisi korunur. **Faz 2'de yapıldı (`20260904100000`, Görev 2 — K-G45-10):**
  `upgrade_legal_texts_v3` iki metne de `v3.0-2026-09` satırı ekledi; ekleme kalıbı
  planlandığı gibi en güncel `legal_texts` migration'ından kopyalanıp sürüm etiketi bir
  artırıldı (G31 `upgrade_legal_texts_v2` emsali, `photo` metni E14 gereği değişmeden
  `v2.0-2026-08`de bırakıldı). Uygulama katmanı (rıza kapısının sürüm-duyarlı hâle
  gelmesi) Görev 4B'de tamamlandı — ayrıntı §0.1 K-G45-10, §0.2 E14. Hukuki tavsiye
  DEĞİLDİR, hukukçu incelemesi önerisi geçerliliğini korur.

---

## 10. Test ve kanıt

### 10.1 pgTAP

| Dosya | İçerik |
|---|---|
| `supabase/tests/database/34_child_documents.sql` | **Mevcut 31 assert'in tamamı geçmeye devam eder** (E3 sayesinde assert 13 dokunulmadan kalır). Yeni assert'ler: durum CHECK'i, `duzeltme_istendi` + boş not reddi, katalog FK'si (katalogda olmayan `doc_type` reddi), `is_submitted` senkronu, `set_child_document` v2 kapıları, koşullu belge sayımı. |
| `supabase/tests/database/100_g45_evrak_katalog.sql` (yeni) | `document_catalog` yapı/CHECK/RLS/grant, iki-org izolasyonu (A görür, B görmez), teacher okur–yazamaz, parent 0 satır, `mfa_aal2_kapisi` ve `destek_yazma_bekci` varlığı, yeni-org trigger'ı dokuz satır üretir, sistem türü silinemez, kaydı olan tür silinemez, `save_document_catalog` slug üretimi ve çakışma, audit diff'i. |
| `supabase/tests/database/101_g45_uyum.sql` (yeni) | `get_document_compliance`: koşullu belge yalnız `special_education` çocukta gerekli; `istege_bagli` paydaya girmez; gecikme İstanbul gününe göre; `aktif_egitim_yili()` sınır günleri (31 Temmuz / 1 Ağustos); teacher daraltması; kampüs süzgeci. `get_guardian_documents`: yalnız kendi çocuğu, `file_path` yok. `get_pending_counts.eksik_evrak` gerçek sayıyla birebir (dört rol dalı). |
| `supabase/tests/database/102_g45_hukuki_metin_v3.sql` (Faz 2, yeni) | `upgrade_legal_texts_v3` — v3.0-2026-09 satırı, `photo` dalının E14 guard'ı, geri-dolum. |
| `supabase/tests/database/103_g45_faz3.sql` (Faz 3, yeni, `plan(10)`) | `get_guardian_documents`'ın `not_metni` alanı (K-G45-12, assert 1-3) · özel eğitim rıza kapısının GEÇİŞ semantiği (K-G45-13, assert 4-10: `false/yok→true` rıza ister, `true→true`/`→false`/anahtar-yok MUAF, CREATE dalında `special_education=true` rızasız REDDEDİLİR). |

⚠ pgTAP numaraları `99_g41_public.sql`'e kadar dolu; yeni dosyalar üç haneli olur. `supabase test db`
dosyaları alfabetik sırayla koştuğu için `100_…` mevcut `34_…`'ten **önce** çalışır — her pgTAP
dosyası kendi fikstürünü kurup temizlediğinden bu sorun değildir, ancak plan görevinde tam süit
çalıştırılarak doğrulanır.

**Teyit (Görev 11, doğrulama koşusu):** dosya adları planlandığı gibi geldi —
`supabase/tests/database/100_g45_evrak_katalog.sql` (`plan(29)`, taban 18'den Görev 6 fix
turunda büyüdü) ve `101_g45_uyum.sql` (**`plan(21)`** — dosyanın kendi başlık yorumundan
teyitli büyüme zinciri: `plan(8)` Görev 4/R1 ilk gövde [yalnız uyum assert'leri 1-8] →
`plan(12)` Görev 4'ün İNCELEME düzeltmesi [boş-roster `oran:NULL` + pasif-tür filtresi için
dört yeni assert 4/5/10/11] → `plan(17)` Görev 5 [veli-yüzeyi assert'leri 13-17] →
`plan(21)` Görev 7 [zil sayacı `eksik_evrak` + `special_education` assert'leri 18-21];
**Görev 11'in önceki turdaki `plan(12)` iddiası YANLIŞTI** — R1 ruling'inin metnindeki `12`
rakamı doğrudan kopyalanmış, dosyanın GÜNCEL içeriği okunmamıştı, düzeltildi). Tam süit
sırasında iki-org izolasyon fikstürleri kendi kurup temizlediğinden `100_`/`101_`in `34_`'ten
önce çalışması bir sorun oluşturmadı (aşağıdaki teyit).

**Teyit (Görev 13, Faz 3 kapanışı — sayılar bir daha büyüdü, dosyadan doğrulandı):**
Faz 2'nin (`20260904120000`) eklediği assert'lerle `100_g45_evrak_katalog.sql`
**`plan(33)`**'e, `101_g45_uyum.sql` **`plan(29)`**'a çıktı; `34_child_documents.sql`
**`plan(55)`** (Faz 1/2 boyunca büyüyen mevcut sayı) —
(`grep -n "^select plan(" supabase/tests/database/{34_child_documents,100_g45_evrak_katalog,
101_g45_uyum}.sql` ile doğrulandı, 2026-09-05). **Yeni dosya `103_g45_faz3.sql`
(`plan(10)`)** — Görev 2 dosyayı `plan(3)` ile açtı (veli düzeltme notu, K-G45-12, üç
assert), Görev 3 ilk turda `plan(3)`→`plan(7)`'ye çıkardı (özel eğitim rıza kapısı,
K-G45-13, dört yeni assert 4-7), Görev 3'ün İKİNCİ düzeltme turu (rıza kapısının
YAZMAYA değil GEÇİŞE bağlanması + CREATE dalı kapısı) `plan(7)`→`plan(10)`'a çıkardı
(assert 8-10). Sıra `102_g45_hukuki_metin_v3.sql` (Faz 2) ile doludur, üç haneli
numaralandırma devam eder.
| `95_g40_grant_paritesi.sql` | Yeni tablo/fonksiyonlar için otomatik; `authenticated`'a yalnız `select` verildiği için #8/#10 sabit listeleri **değişmez** (doğrulanacak). |
| `66_mfa_aal_politika.sql`, `90_g38_destek_oturumu.sql`, `86_g34_roller.sql` | Kör-taramalar; yeni tablo E8 gereğini karşıladığı ve policy'ler `role_can` kullandığı için sayaç 22'de kalır. |

### 10.2 vitest

| Dosya | İçerik |
|---|---|
| `tests/routes/documents.test.tsx` | Dört durum, yeni özet kartları, filtrelerin URL'e yazılması, dört durumlu hücre + optimistic geri alma, koşullu belgenin boş hücresi, gecikme rozeti, tebligat. Bugünkü "8 sabit belge" fikstürü katalog fikstürüne çevrilir. |
| `tests/routes/settings-evrak.test.tsx` (yeni) | Katalog ekranı: dört durum, zorunluluk değişimi, sistem türünde silme düğmesinin bulunmaması, okul-özel tür ekleme, `org.settings` olmayan rolde yetkisiz. |
| `tests/routes/lottery-application-sihirbaz.test.tsx` (yeni) | Dört adım ileri/geri, adım doğrulaması, özet, tek `saveApplication` çağrısı ve payload'ın bugünküyle birebir olması, taslak geri yükleme, kilitli dönemde giriş. |
| `tests/routes/lottery-applications.test.tsx` | Dialog testleri kaldırılır; "Başvuru Ekle" artık `Link`. |
| `tests/routes/children-detail.test.tsx` | Evrak sekmesi (tembel sorgu), eksik rozeti. |
| `tests/routes/portal-parent-evraklar.test.tsx` (yeni) | Veli listesi, `file_path` alanının hiç gelmemesi, son tarih metinleri, yükleme kontrolünün bulunmaması. |
| `tests/features/documents-api.test.ts` | RPC sarmalayıcıları, `mapDocumentsError`'a `riza_yok`. |
| `tests/ui/ilerleme-cubugu.test.tsx`, `tests/ui/uyari-kutusu.test.tsx` (yeni) | Erişilebilirlik rolleri, tone varyantları. |
| `tests/shared/prereg.test.ts` | Altı-slug pini kaldırılır. |
| `tests/shared/documents.test.ts` | `DOCUMENT_TYPES` / etiket assert'leri kaldırılır; `DOCUMENT_TYPE_SLUGS` dokuz slug'a çıkar; `belgeToggleSchema` yeni şekliyle test edilir. |
| `tests/excel.test.tsx`, `tests/features/resmi-yazi.test.tsx`, `tests/print-alanlari.test.tsx` | E13: `DocumentEntryMap` artık `Record<string, …>`; fikstürler `DOCUMENT_TYPE_SLUGS` üzerinden kurulmaya devam eder, etiket beklentileri katalog fikstüründen gelir. |
| `tests/features/prereg-sihirbaz.test.tsx` | `input[type=file]` yokluğu **aynen korunur**; belge listesi artık prop'tan gelir. |
| Bekçiler | `design-guard`, `h1-parite-guard` (yeni rotalar `PageContainer title` ile), `kart-basligi-paritesi` (yeni `routes/lottery/*.tsx` dosyası eşiği **ölçülerek** güncellenir), `odak-halkasi`, `turkce-yerel`, `prereg-public-guard`, `veli-rota-senkron`, `nav-items-ozet`, `dikkat-href-senkron`, `appshell-lazy-guard`, `audit-actions` katalog testi, `tokens`/`kontrast` (yeni token yoksa dokunulmaz). |

### 10.3 Bütçe ve el ile duman

- Entry bundle ≤ 260 KB (bugün 241.33). Sihirbaz, katalog ekranı ve veli alt-rotası **lazy**.
  `npm run check:bundle` **her zaman `npm run build`'den sonra** koşar.
- El ile duman (🔒 kullanıcı, canlı sonrası): katalogda bir belgeyi pasife alıp matristen
  kaybolduğunu görmek · özel eğitim işaretli bir çocukta RAM satırının belirmesi · gecikmiş belge
  rozeti · veli hesabıyla `evraklar` sayfası · aşı kartı taraması yüklerken rıza yokken `riza_yok` ·
  sihirbazla başvuru oluşturma ve düzenleme · iki tema turu.

---

## 11. Doküman güncellemeleri (planda görev)

- `teknik-mimari.md` §7.2r (yeni): `document_catalog` + `child_documents` genişletmesi +
  `children.special_education`; §7.3 tablo listesi; §7.4 RPC/EF envanteri; §9.3 bileşen envanterine
  `IlerlemeCubugu`/`UyariKutusu` ve `DialogContent size`; §11.1 ekran envanteri (`/documents`
  güncellenir, `/settings/evrak` · veli `evraklar` · başvuru sihirbazı eklenir); §16 KVKK'ya evrak
  paragrafı; §19 karar kaydına K-G45-1..8 ve E1..E12.
- `packages/shared/src/audit-actions.ts`: `document_catalog.updated`.
- `docs/audit/45-evrak-takibi.md`: kapanış raporu.
- `CLAUDE.md`: yeni migration damgası notu (bu iş `20260901180000`'den sonrasını kullanır).
- `legal_texts` `kvkk_aydinlatma` yeni sürümü (§9).

---

## 12. Kapsam dışı ve devirler

| Konu | Neden dışarıda | Devir |
|---|---|---|
| Aday aşaması belge tablosu (`application_documents`) | K-G45-1; mevzuat kesin kayıt diyor | İhtiyaç doğarsa ayrı kart |
| Veli dosya yükleme | K-G45-2; EF rol kapısı + RLS + pgTAP üçlü değişim | G46+ |
| Kimliksiz ön kayıt formundan yükleme | K-C10=A kullanıcı kararı, anon storage yüzeyi G09 sınıfı risk | Açılacaksa ayrı spec |
| **Dijital form → PDF üretimi** (Acil Durum Formu EK-1, Öğrenci Bilgi Formu, OOKGM sözleşmesi) | G45'i iki katına çıkarır; altyapı hazır (`official-letter` dört tür üretiyor), veri hazır (veli iletişimleri, teslim yetkilileri G22, servis G21, sağlık beyanı) | **G46 önerisi** |
| SMS / e-posta hatırlatma | Netgsm/İYS ve Resend 🔒 kullanıcı adımları; sahte gönderim yasağı | Kanal gelince |
| Zamanlı hatırlatma kuyruğu (`pg_cron`) | K-G45-4; gönderim kanalı olmadan ölü katman | Kanal gelince, `scan_attendance_alerts` kalıbıyla |
| `is_submitted` kolonunun düşürülmesi | Bu turda senkron tutuluyor; düşürmek EF `finalize` ve pgTAP'ı etkiler | Ayrı temizlik kartı |
| `browser-image-compression` (§10.4a) | Paket kurulu değil; yeni bağımlılık gerekçe ister | Foto akışına dokunan iş |
| Aşı içeriğinin yapılandırılmış toplanması | Türkiye'de e-Nabız resmî kaynak; sağlık verisi hacmini gereksiz büyütür | Yapılmayacaklar listesi |
| `child.view` izninin ölü olması (F8) | Kapsam dışı bulgu | Rapora yazılır |
| `sihirbaz-adimlari.tsx:151-159` içindeki ham `<button>` | Kapsam dışı bulgu (design-guard neden yakalamıyor?) | Rapora yazılır |
| `teknik-mimari.md:3064,3121` `/on-kayit/:kod` yazımı gerçekle çelişiyor (`?kod=`) | Kapsam dışı bulgu | Rapora yazılır |
| **`legal_texts.kvkk_aydinlatma`/`health_data` yeni sürümü** (§9, brief Step 4) | Görev 11'in (Faz 1) kapsamı yalnız dokümantasyondu | **KAPANDI (`20260904100000_g45_hukuki_metin_v3.sql`, Faz 2 Görev 2, 2026-09-04)** — `upgrade_legal_texts_v3` v3.0-2026-09 satırını iki metne de ekledi (K-G45-10, E14) |
| **`PREREG_DOCUMENT_SLUGS`/`PREREG_DOCUMENT_LABELS` (`packages/shared/src/prereg.ts`) ve `sihirbaz-adimlari.tsx`'in belge adımı temizliği** (E11) | **KAPANDI (`097a4b0a`).** Görev 10 brief'i yalnız `documents.ts` ve `/documents` ekranını kapsıyordu; gerçek sorumlu ön-kayıt sihirbazıydı. Görev 8 `get_prereg_form`'un dönüşünü düz string dizisinden nesne dizisine (`[{doc_type,etiket,aciklama}]`) çevirmişti — istemci tarafı hâlâ eski `string[]` sözleşmesini bekliyordu ve ekran "Objects are not valid as a React child" ile ÇÖKÜYORDU (Görev 11'in İLK turdaki "istemci hâlâ eski listeyi gösteriyor" tespiti de YANLIŞTI — ekran eski liste göstermiyordu, tamamen bozuluyordu). Üç test mock'u (`on-kayit-form.test.tsx`, `prereg-sihirbaz.test.tsx`, `prereg-api.test.ts`) eski sözleşmeyle donmuş olduğundan süit bunu YAKALAMAMIŞTI — sahte yeşilin en pahalı biçimi. | Görev 11 incelemesinde (Ruling R13) bulunup AYNI GÜN düzeltildi: istemci tipi nesne sözleşmesine uyarlandı, ölü sabitler (`PREREG_DOCUMENT_LABELS`/`SLUGS`/`PreregDocumentSlug`) kaldırıldı, dört mock gerçek sözleşmeye çevrildi. |
| Üç UI yeteneği kaybı: dosya "Görüntüle" düğmesi · Grup/vardiya filtresi · veli-iletişim ek sorgusunun basitleşmesi (`/documents`, Görev 10, Ruling R12) | Kök neden RPC sözleşme tasarımı (`file_path`/`shift` roster-ölçekli RPC'de taşınmaz); Faz 1 push edilmiyor | **(a) ve (b) KAPANDI (Faz 2, 2026-09-04):** (a) dosya Görüntüle Görev 4'te dar kapsamlı yeni yolla (`fetchDocumentFilePath`/`acDocumentDosyasi`, E16) geri geldi; (b) vardiya filtresi Görev 5'te KALICI kaldırıldı, yerine sınıf filtresi geldi (K-G45-9 — ürün kararı verildi). **(c) KARARLA KAPANDI (§0.2 E17, Görev 13 düzeltmesi):** bu satırın önceki taslağı "(c) AÇIK kaldı … Faz 3'e devir" diyordu — bu, E17'nin kendisiyle ("veli-iletişim ek sorgusu RPC'ye TAŞINMAZ") ÇELİŞİYORDU. E17 daha yeni ve karar niteliğinde (plan `docs/superpowers/plans/2026-09-04-g45-faz2-personel-yuzeyleri.md:95`, `teknik-mimari.md:6550`); Faz 1'in R12(c) devri bir kırık değil "tek gidiş-dönüş" cilasıydı, sorgu bugün doğru çalışıyor ve RLS org-izole ediyor. Faz 3 bunu bir iş kalemi SAYMADI. |
| `get_document_compliance` performans ölçümü 500+ çocukta | Sayfalama yok (bugünkü `fetchChildDocuments` de tüm roster'ı çekiyor); bu turda ölçülmedi | **Faz 2'de de ölçülmedi** (Görev 7/10 aynı notu tekrarladı — çocuk detayı sekmesi de aynı roster'ı çekiyor; matriste sayfalama YOK, 100 çocuk × 6 belge = 600 menü+dialog kökü) — Faz 3'e devir, yavaşlarsa keyset sayfalama |
| `document_catalog_org_idx` gereksiz tek-kolon indeksi | Bileşik PK zaten soldan karşılıyor (Görev 1 minor, incelemede tespit edildi) | **KAPANDI (Faz 2 Görev 11, `20260904120000_g45_katalog_sinirlari.sql`)** — indeks düşürüldü |
| `get_pending_counts.eksik_evrak`'ın teacher/parent dallarının mutasyon-test edilmemiş olması | Üç blok bugün metin olarak aynı (kusur değil), yalnız owner/admin bloğu kilitli (Görev 7 minor) | **KAPANDI (Faz 2 Görev 11)** — `101_g45_uyum.sql` assert 28-29 teacher/parent dallarını mutasyonla kilitledi |
| `save_document_catalog`'da `son_tarih_gun`/`etiket`/`kisa_etiket` sınırlarının yalnız tablo CHECK'iyle korunması | Sınır dışı değerde ham `23514` sızabilir (Görev 6 minor, RPC seviyesi doğrulama yok) | **KAPANDI (Faz 2 Görev 11, `20260904120000_g45_katalog_sinirlari.sql`)** — üç RPC-seviyesi kapı eklendi, sınır dışı değer artık `gecersiz_girdi` |
| `sign-view`'de spec §9'un istediği `pii.viewed` audit kaydının olmaması | Görev 9 brief'i istemedi (Task 9 kapsam dışı bulgusu) | **KAPANDI (Faz 2 Görev 4, `20260904110000_g45_pii_evrak_gorunumu.sql`)** — `log_pii_view`'ın beşinci dalı (`child_document x file_path`, E15/E16) |

---

## 13. Sonraki adım

Kullanıcı bu spec'i onayladıktan sonra `superpowers:writing-plans` ile
`docs/superpowers/plans/2026-09-03-g45-faz1-veri-modeli.md` yazılır: görev kartları, dosya haritası,
her görevin doğrulama komutları, commit sırası. Uygulama üç fazda önerilir —
(1) veri modeli + RPC + bekçiler, (2) personel yüzeyleri + katalog ekranı, (3) sihirbaz + veli
yüzeyi + hatırlatma bağları.
