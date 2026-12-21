# 45 — Kayıt Evrak Takibi — Faz 1 (Veri Modeli) Kapanış Raporu

**Tarih:** 2026-09-03 (Faz 1'in kod serisi HEAD `624fc585`'te dondu; bu görev — Görev 11 —
doküman senkronu, kod/migration'a DOKUNMADI. Görev 11'in İNCELEMESİ sırasında ayrı bir gerçek
kırık bulunup `097a4b0a` ile düzeltildi — §2/§5'te işlendi; bu fix round o düzeltmeyi ve
Görev 11'in kendi iki inceleme bulgusunu dokümanlara yansıtır).
**Dal:** `dev` (dal politikası — feature dalı AÇILMADI; her görev kendi commit'i, push YOK).
**Spec:** `docs/superpowers/specs/2026-09-03-g45-evrak-takibi-design.md` (8 kullanıcı kararı +
6 bölüm onayı, brainstorming; 2026-09-03 kontrolör düzeltmeleriyle bu raporla birlikte
güncellendi — bkz. §3).
**Plan:** `docs/superpowers/plans/2026-09-03-g45-faz1-veri-modeli.md` — Faz 1 (Görev 1-11).
**SDD ilerleme kaydı (ana kaynak):**
`.superpowers/sdd/2026-09-03-g45-faz1-veri-modeli/progress.md` (12 ruling, tam gerekçeler;
yerel SDD defteri / oturum artefaktı — repoya dahil değildir [`.gitignore:14`, G33
standardı], artık diskte yok; içerik bu raporda kalıcı olarak durur).
**Kapsam:** yalnız Faz 1 — veri modeli + RPC + bekçiler. Faz 2 (personel yüzeyleri + katalog
ekranı) ve Faz 3 (sihirbaz + veli yüzeyi + hatırlatma bağları) AYRI iştir, bu raporun kapsamı
dışındadır.

---

## 1. Kapsam özeti

Bugün dört yerde elle senkron tutulan sabit sekiz-belge-slug listesini (tablo CHECK'i,
`set_child_document` whitelist'i, `manage-child-documents` EF kopyası, `@shared/documents`
sabiti) okul-düzeyinde yönetilebilir bir katalog tablosuna indiren veri modeli. Kapsam:

- `document_catalog` tablosu + dokuz varsayılan tür + yeni-org trigger'ı + backfill (Görev 1)
- `child_documents` dört durumlu yaşam döngüsü (`bekleniyor→teslim_edildi→onaylandi|
  duzeltme_istendi`) + katalog'a bileşik FK + `children.special_education` (Görev 2)
- `aktif_egitim_yili()` yardımcısı + `set_child_document` v2 (imza `(p jsonb)`'ye taşındı) (Görev 3)
- `get_document_compliance(p jsonb)` — uyum hesabının tek SQL tanımı (Görev 4 + düzeltme)
- `get_guardian_documents(p jsonb)` — velinin salt-okunur evrak yüzeyi (Görev 5)
- `save_document_catalog`/`delete_document_catalog` — katalog yazma RPC'leri (Görev 6 + düzeltme)
- `get_pending_counts.eksik_evrak` + `enroll_application`/`upsert_child_with_guardians`
  `special_education` taşıması (Görev 7)
- `get_prereg_form` katalog bağı (Görev 8)
- `manage-child-documents` EF katalog kapısı + sağlık rızası kapısı (`riza_yok`, 403) (Görev 9)
- TypeScript katmanı (E13) + `/documents` ekranının yeni RPC sözleşmesine uyarlanması (Görev 10)
- Bu görev (Görev 11): doküman senkronu + Faz 1 kapanış raporu

---

## 2. Teslim

**10 migration** (`20260903100000` → `20260903190000`, iki sırası kaydırıldı — §3 R10/R11):

| Migration | Görev | İçerik |
|---|---|---|
| `20260903100000_g45_evrak_katalog_sema.sql` | 1 | `document_catalog` tablosu, dokuz satırlık varsayılan set, `create_default_document_catalog[_for]` trigger fn'leri, backfill, RLS+grant |
| `20260903110000_g45_child_documents_v2.sql` | 2 | `child_documents` yedi yeni kolon + CHECK'ler, sabit-slug CHECK → katalog FK, `children.special_education` |
| `20260903120000_g45_yardimci_ve_toggle.sql` | 3 | `aktif_egitim_yili()` (`stable`), `set_child_document(p jsonb)` (eski 4-param imza DROP) |
| `20260903130000_g45_uyum_rpc.sql` | 4 | `get_document_compliance(p jsonb)` ilk gövde |
| `20260903140000_g45_uyum_duzeltme.sql` | 4 fix | `oran:NULL` kaçağı + pasif-tür sızıntısı kilidi düzeltmesi |
| `20260903150000_g45_veli_okuma_rpc.sql` | 5 | `get_guardian_documents(p jsonb)` |
| `20260903160000_g45_katalog_rpc.sql` | 6 | `save_document_catalog`/`delete_document_catalog` ilk gövde |
| `20260903170000_g45_katalog_rpc_duzeltme.sql` | 6 fix | Uydurma-slug açığı + eksik abonelik kapısı düzeltmesi |
| `20260903180000_g45_sayac_ve_kayit.sql` | 7 | `get_pending_counts.eksik_evrak`, `enroll_application`/`upsert_child_with_guardians` `special_education` |
| `20260903190000_g45_prereg_katalog.sql` | 8 | `get_prereg_form` katalogdan belge döndürür |

**Fonksiyon envanteri:** 6 yeni/imza-değişen fonksiyon (`get_document_compliance`,
`get_guardian_documents`, `set_child_document` v2, `save_document_catalog`,
`delete_document_catalog`, `aktif_egitim_yili`) + `create_default_document_catalog[_for]`
(trigger fn) + 3 `create or replace` (`get_pending_counts`, `enroll_application`,
`upsert_child_with_guardians`, `get_prereg_form`) + 1 EF sertleştirmesi (`manage-child-documents`,
Görev 9 — migration YOK, Deno kodu). Tam DDL/imza/kapı detayı `teknik-mimari.md` §7.2r
(yeni bölüm) ve §7.4 (RPC/EF envanterine altı satır eklendi).

**Frontend:** `apps/web/src/features/documents/api.ts`/`messages.ts` E13 sözleşmesine
uyarlandı (Görev 10); `routes/documents/index.tsx` + `features/documents/components/
{evrak-ozet,evrak-matrisi}.tsx` veri kaynağı `get_document_compliance` RPC'sine geçti;
`packages/shared/src/documents.ts` `DOCUMENT_TYPE_SLUGS` dokuz slug'a çıktı, etiket
sözlükleri (`DOCUMENT_TYPE_ETIKETLERI`, `DOCUMENT_META`) migration tohumuna taşınarak
KALDIRILDI (Faz 1 kararı, kullanıcı spec incelemesinde teyit etti).

**Ek düzeltme commit'i — `097a4b0a`** (Görev 11'in incelemesinde bulunan gerçek kırığın
düzeltmesi, aynı gün, ayrı commit): Görev 8 `get_prereg_form`'un dönüşünü nesne dizisine
çevirmişti ama `apps/web/src/features/prereg/api.ts` ve `sihirbaz-adimlari.tsx`
güncellenmemişti — ön kayıt sihirbazının Gerekli Belgeler adımı React'i çökertiyordu.
Ayrıntı ve ders §5'te.

---

## 3. Kontrolörün 12 ruling'i — özet ve doküman etkisi

Tam gerekçeler `.superpowers/sdd/2026-09-03-g45-faz1-veri-modeli/progress.md`'de (yerel SDD
defteri — repoya dahil değildir, artık diskte yok; içerik burada kalıcı). Bu rapor yalnız
özetler ve yanlışsa maliyetini taşır.

| # | Ne | Neden | Yanlışsa maliyeti | Spec/doküman etkisi |
|---|---|---|---|---|
| R1 | Görev 4'ün pgTAP dosyası `plan(8)` ile açılır (yalnız `get_document_compliance` assert'leri), veli assert'leri (9-12) Görev 5'te eklenir | Planın "her görev kendi testleriyle yeşil kapanır" kuralı; G4'ün "beklenen ara kırmızı" talimatı buna aykırıydı | Test dosyası iki kez düzenlenir (zaten planlanmıştı), kayıp yok | — |
| R2 | `/documents` ekranı yeni RPC sözleşmesine **doğrudan** uyarlanır, geçici adaptör YAZILMAZ; görsel yeniden tasarım Faz 2'de kalır | "İnce adaptör" talimatı kodsuz boşluktu; adaptör yazmak da uyarlamak kadar iş ama Faz 2'de silinecek ölü kod üretirdi | Faz 2 ekranı bir kez daha düzenlerken dokunur | teknik-mimari.md §11.1'e işlendi |
| R3 | Görev 1'in pgTAP fikstürüne `subscriptions` satırı baştan eklenir | Görev 6'nın RPC'leri abonelik kapısından geçiyor; fikstürü ait olduğu dosyada bir kez kurmak iki görevi de basitleştirir | Yok, fazladan bir fikstür satırı | — |
| R4 | Katalogdaki varsayılan etiketler spec §4.1'in RESMÎ adlarıdır, koddaki eski kısa adlar DEĞİL; spec E13'ün "BİREBİR tohumlanır" ifadesi YANLIŞTI | Kullanıcının saydığı altı belge adı MEB yönetmeliği karşılıklarıyla örtüşen resmî adlardı | Ekrandaki belge adları eskisinden farklı görünür; okul `/settings/evrak`'tan (Faz 2) değiştirebilir | **Spec E13 + §4.1 üstü metin Görev 11'de düzeltildi**; migration'ın kendi yorum satırı (`20260903100000:90-93`) hâlâ eski ifadeyi taşıyor — bu görev migration'a dokunmuyor, kozmetik takip commit'ine devredildi |
| R5 | Backfill'in `do $$` bloğu hiçbir assert'le sınanmıyordu (migration-öncesi org yaratmak yerel pgTAP'ta mümkün değil) — Görev 2'ye "katalogsuz org yok" invaryant assert'i eklendi | Backfill eksik olsaydı Görev 2'nin bileşik FK'si migration sırasında 23503 ile GÜRÜLTÜLÜ düşerdi (sessiz bozulma değil) | Prod deploy'unda migration düşer ve geri alınır, veri kaybı yok | — |
| R6 | `34_child_documents.sql` assert 8'in beklenen SQLSTATE'i `23514`→`23503` (CHECK'ten FK'ye geçiş) | E1 sabit slug CHECK'ini kaldırıp katalog FK'si koydu; korunan davranış aynı, mekanizma değişti | Yok, assert aynı davranışı farklı hata koduyla ölçer | — |
| R7 | Brief'in "tablo-geneli `is_submitted ⇔ durum` invaryant assert'i" (assert 38) KALDIRILDI | `is_submitted` KK3 gereği GEÇİCİ uyumluluk kolonu; senkron yalnız RPC yazma yolunda kurulur, `seed.sql`/pgTAP fikstürleri tabloya DOĞRUDAN insert ederek RPC'yi bypass eder — tablo-geneli iddia yapısal olarak yanlış | RPC yolundaki senkron kopukluğu Görev 3'ün assert'ine kalır; doğrudan yazan tek yer fikstürler, risk düşük | teknik-mimari.md §7.2r'ye işlendi |
| R8 | `supabase/seed.sql`'deki iki `child_documents` insert'ine `durum` kolonu eklendi | Görev 4'ün uyum hesabı `durum`'a bakacak; seed tutarsız kalırsa yerel geliştirmede her belge "eksik" görünür | Seed'de bir kolon fazla, geri alması tek satır | — |
| R9 | `apps/web/src/features/audit/etiketler.ts`'e eksik `document_catalog.updated` etiketi Görev 5'e ÖN ADIM olarak, ayrı commit'le eklendi (Görev 10'a bırakılmadı) | `npm run build` Görev 1'den beri KIRMIZIYDI (TS2741, `Record<AuditAction,string>` tam kapsama zorluyor) — hata Görev 10'a kadar birikirse kimin ürettiği belirsizleşirdi | Bir fazladan commit | — |
| R10 | Görev 4'ün düzeltmesi Görev 6'ya ayrılmış `20260903140000` damgasını kullandı; Görev 5-8'in damgaları kaydırıldı | CLAUDE.md "yeni damga dizindeki en büyük damgadan büyük olmalı" kuralı; öngörülen damga dizindeki en büyükten küçük kalıp `db push`ta sessizce ATLANIRDI | Yok, damgalar yalnız sıralama taşır | Spec §10.1 pgTAP dosya adları Görev 11'de teyit edildi |
| R11 | Görev 6'nın düzeltmesi `20260903170000` damgasını kullandı; Görev 7-8'in damgaları yeniden kaydırıldı | R10 ile aynı gerekçe — her düzeltme migration'ı bir damga tüketiyor | Yok | — |
| R12 | Görev 10'un üç işlev kaybı (dosya Görüntüle düğmesi, Grup/vardiya filtresi, veli-iletişim ek sorgusu) **Faz 2'ye devredildi**, bu turda düzeltilmedi | Kök neden kontrolörün Görev 4 RPC sözleşme tasarımı (`file_path`/`shift` roster-ölçekli RPC'de taşınmaz), uygulayıcı hatası değil; Faz 1 PUSH EDİLMİYOR, eksikler canlıya gitmiyor | `/documents` Faz 1-2 arasında dosya görüntüleme ve vardiya filtresi olmadan çalışır; yerel geliştirme dışında kimse görmez | teknik-mimari.md §7.2r/§11.1'e ve bu raporun §5'ine işlendi |

Ayrıca **KK4** (brief Step 3, spec-bağlayıcı düzeltme): `aktif_egitim_yili()` **`stable`**
olarak yazıldı — spec'in önceki taslağı `immutable` diyordu, `now()` kullandığından yanlıştı.
Görev 11'de spec §5.3 ve §4.4 düzeltildi.

---

## 4. Ölçümler (2026-09-03, bu görevde bizzat koşuldu)

```
$ npx -y supabase@2.116.0 db reset
... (194 migration, seed.sql, "Reset local database.")

$ npx -y supabase@2.116.0 test db
All tests successful.
Files=105, Tests=5333, 10 wallclock secs
Result: PASS

$ npm run lint
> eslint . && eslint ../../packages/shared
(çıktı YOK — temiz)

$ npm run build
✓ built in 697ms
(yalnız rolldown'ın standart "500 kB üstü chunk" uyarısı — analytics/exceljs/supabase
 chunk'ları, mevcut ve ilgisiz)

$ npm run test
Test Files  273 passed (273)
     Tests  5127 passed (5127)
  Duration  76.10s

$ npm run check:bundle
Toplam (ilk yükleme) : 241.57 KB
Bütçe                : 260.00 KB
[check-bundle-budget] BAŞARILI
```

Görev talimatındaki "son ölçümler" notuyla (pgTAP 105/5333, vitest 5127, bundle
241.57/260) BİREBİR eşleşiyor — bu görev yalnız doküman dosyalarına dokunduğundan
(kod/migration'a DOKUNULMADI) sayılarda regresyon beklenmiyordu ve doğrulandı.

**Güncelleme (fix round, aynı gün) — prereg düzeltmesi (`097a4b0a`) SONRASI yeniden koşuldu:**

```
$ npm run lint       → temiz (çıktı yok)
$ npm run build       → ✓ built in 696ms (aynı standart chunk uyarısı, ilgisiz)
$ npm run test
  Test Files  273 passed (273)
       Tests  5126 passed (5126)
   Duration  77.73s
$ npm run check:bundle → 241.57 KB / 260.00 KB — BAŞARILI
$ npx -y supabase@2.116.0 test db → Files=105, Tests=5333, Result: PASS
```

vitest **5127 → 5126** (−1): `097a4b0a` ölü sabitleri (`PREREG_DOCUMENT_LABELS`,
`PREREG_DOCUMENT_SLUGS`, `PreregDocumentSlug`) ve onlara bağlı bir fikstür-testi kaldırdı,
net biri eksildi (dört test dosyası güncellendi ama toplam assert sayısı bir azaldı). pgTAP
DEĞİŞMEDİ (migration'a dokunulmadı) — 105/5333 aynı kaldı. Bundle DEĞİŞMEDİ (241.57/260).

---

## 5. Faz 2/3'e devirler

1. **R12'nin üç işlev kaybı** (`/documents` ekranı, Görev 10):
   - (a) `get_document_compliance`'a `shift` eklenmesi YA DA vardiya filtresinin kalıcı
     kaldırılması — ürün kararı gerekir.
   - (b) Dosya görüntüleme için **dar kapsamlı** yeni RPC/EF aksiyonu — `file_path`
     roster-ölçekli `get_document_compliance`'a EKLENMEMELİ (incelemeci önerisi; PII
     genişletmesi tüm roster'a yayılırdı).
   - (c) Tebliğ modalının veli-iletişim ek sorgusunun RPC'ye taşınması (tek round-trip).
2. **`/documents` ekranının görsel yeniden tasarımı** — dört durumlu hücre kontrolü
   (şu an iki durumlu toggle `bekleniyor⇄teslim_edildi`), "Onayla"/"Düzeltme iste" menüsü,
   katalog-kolonlu matris görseli (spec §6.1, §7 — Mühürlü Defter dili).
3. **`is_submitted` kolonunun düşürülmesi** — ayrı temizlik kartı; bugün senkron RPC yazma
   yolunda tutuluyor (KK3), EF `finalize` ve mevcut pgTAP'ı etkiler.
4. **`get_document_compliance` performans ölçümü** — 500+ çocuklu bir org'da tekrarlanmalı;
   bugün sayfalama yok (mevcut `fetchChildDocuments` de tüm roster'ı çekiyordu, davranış
   yeni değil, ama ölçüm hiç yapılmadı).
5. **`document_catalog_org_idx` gereksiz indeksi** — bileşik `(organization_id, doc_type)`
   PK zaten soldan karşılıyor (Görev 1 minor, incelemede tespit edildi, kaldırılmadı).
6. **`get_pending_counts.eksik_evrak`'ın teacher/parent dallarının mutasyon-test
   edilmemiş olması** — üç blok bugün metin olarak aynı (kusur değil, gelecekteki
   tek-blok regresyonuna karşı kapsam zayıf; Görev 7 minor).
7. **`save_document_catalog`'da `son_tarih_gun`/`etiket`/`kisa_etiket` sınırlarının
   RPC'de değil yalnız tablo CHECK'iyle korunması** — sınır dışı değerde ham `23514`
   sızabilir (Görev 6 minor); Faz 2'de RPC seviyesine taşınabilir.
8. **`sign-view`'de `pii.viewed` audit kaydının olmaması** — spec §9 bunu istiyor, Görev 9
   brief'i istemediği için uygulanmadı (Task 9 kapsam dışı bulgusu).
9. **`legal_texts.kvkk_aydinlatma` yeni sürümü** (brief Step 4, spec §9) — bir migration
   gerektirir, bu görev (Görev 11) yalnız dokümantasyon kapsamlı olduğundan
   **UYGULANMADI**. Taslak metin ve ekleme kalıbı (en güncel `legal_texts` migration'ından
   kopyalanıp sürüm etiketi bir artırılır — G31 `upgrade_legal_texts_v2` emsali) spec §9'da
   hazır bekliyor; hukuki tavsiye DEĞİLDİR, hukukçu incelemesi önerisi geçerliliğini korur.

### Ön kayıt sunucu-istemci sözleşme kırığı — BULUNDU ve KAPANDI (Görev 11 incelemesi, aynı gün)

**Bu bölüm bir "Faz 3 devri" olarak yazılmıştı — o çerçeve YANLIŞTI, düzeltildi.** İlk turda
şöyle yazılmıştı: "istemci hâlâ eski sabit altı-slug listesini gösteriyor". Görev 11'in
kontrolör incelemesi bunun yanlış olduğunu buldu: `PREREG_DOCUMENT_SLUGS` render yolunda
**hiç kullanılmıyordu** (ölü sabit) — asıl sorun `get_prereg_form`'un Görev 8'de (E11,
`20260903190000_g45_prereg_katalog.sql`) nesne dizisi (`[{doc_type,etiket,aciklama}]`)
döndürmeye başlamasına karşılık istemcinin hâlâ `string[]` beklemesiydi. Sonuç: ekran eski
listeyi GÖSTERMİYORDU, **React "Objects are not valid as a React child" hatasıyla
ÇÖKÜYORDU** — sessiz eski-veri gösterimi değil, sert bir çökme.

**Neden süit bunu yakalamadı — bu turun asıl dersi:** üç test mock'u Görev 8'den beri eski
`string[]` sözleşmesiyle DONMUŞTU; RPC'nin gerçek dönüş şekli değiştiği hâlde mock'lar
değişmediği için testler "yeşil" kaldı ve gerçek entegrasyonda oluşan çökme hiçbir zaman
teste yansımadı. **Bu, sahte yeşilin en pahalı biçimidir** — bir birim testinin kendisi
yanlış değildir, ama mock'un temsil ettiği sözleşme ile gerçek sözleşme AYRIŞTIĞINDA test
hem yeşil kalır hem de anlamını yitirir. Mutasyon testi bunu somut olarak gösterdi: düzeltme
geçici olarak geri alındığında (istemci eski `string[]` varsayımına döndürüldü) **yedi test**
"Objects are not valid as a React child" ile KIRMIZI düştü — yani süit doğru mock'lansaydı bu
regresyonu ANINDA yakalardı.

**Düzeltme (`097a4b0a`, Görev 11'in aynı gün içindeki ayrı bir commit'i):**
`apps/web/src/features/prereg/api.ts`'e `PreregBelge` tipi eklendi, `getPreregForm`
snake_case (`doc_type`) → camelCase (`docType`) çeviriyor; `sihirbaz-adimlari.tsx`'in
`BelgelerAdimi`'ı artık etiket/açıklamayı VERİDEN gösteriyor (statik metin DEĞİL); ölü
sabitler (`PREREG_DOCUMENT_LABELS` — `messages.ts`, `PREREG_DOCUMENT_SLUGS`/
`PreregDocumentSlug` — `@shared/prereg`) KALDIRILDI; dört test dosyası gerçek nesne
sözleşmesine çevrildi, ikisine gerçek etiket metninin ekranda göründüğünü doğrulayan yeni
assert eklendi (önceki testler yalnız sayı/varlık kontrolü yapıyordu, bu sınıf hatayı
YAKALAMAZDI).

**Faz 1'in dersi (gelecekteki her Faz için bağlayıcı):** bir RPC'nin dönüş şekli
değiştiğinde, o RPC'yi mock'layan **TÜM** testler AYNI commit'te güncellenmelidir; aksi
hâlde süit yeşil kalırken gerçek ekran çöker. Bu tür kırıkları yakalamak için mock
fikstürlerinin sunucu sözleşmesiyle senkron kaldığını doğrulayan bir disiplin (ör. entegrasyon
testi ya da RPC dönüş tipini paylaşan bir kaynak) Faz 2/3'te değerlendirilebilir.

---

## 6. Kapsam dışı bulgular (Faz 1 boyunca toplanan, DÜZELTİLMEDİ)

CLAUDE.md kuralı gereği görev kartlarının KAPSAM'ı dışındaki hiçbir şey bu seride
düzeltilmedi; üç bulgu keşif/inceleme sırasında not edildi:

1. **Ölü `child.view` izni** — kullanılmıyor gibi görünüyor (F8, keşif bulgusu).
2. **`sihirbaz-adimlari.tsx:151-159`'daki ham `<button>`** — design-guard'ın bunu neden
   yakalamadığı ayrıca incelenmeli (`apps/web/src/features/prereg/components/sihirbaz-
   adimlari.tsx`, seçili beyanları temizleyen küçük "x" düğmesi).
3. **`teknik-mimari.md:3064,3121`'deki `/on-kayit/:kod` yazımı gerçekle çelişiyor** —
   gerçek rota `/on-kayit` + `/on-kayit/form` (`apps/web/src/routes/router.tsx:638-639`),
   kod query-param (`?kod=`) kullanıyor, path-param (`/on-kayit/:kod`) DEĞİL. Doküman iki
   yerde (`prereg_settings.prereg_code` yorumu ve `prereg_settings.is_open` ürün kararı
   paragrafı) bu eski/yanlış yazımı taşıyor. **Bu görev kapsamında düzeltilmedi** — bu
   görevin kapsamı yalnız §7.3/§7.4/§11.1/§19'du, §7.2n'deki bu satırlara dokunmak ayrı bir
   küçük düzeltme kartı gerektirir.

---

## 7. Öz-inceleme

**Doğrulanan tutarlılıklar:**
- §7.2r'deki DDL'ler gerçek migration dosyalarından (`20260903100000`/`110000`) satır satır
  karşılaştırılarak yazıldı — yalnız CHECK gövdeleri kısaltıldı (yorum ile işaretli).
- §7.4'e eklenen altı satırın her biri gerçek migration dosya adı taşıyor; imzalar ve
  `create or replace` mi yoksa `DROP+CREATE` mi olduğu migration başlıklarından teyit edildi
  (`set_child_document` DROP+CREATE, diğerleri create-or-replace).
- §11.1'deki `/documents` paragrafı `routes/documents/index.tsx` ve `evrak-matrisi.tsx`
  dosyalarının GERÇEK içeriğinden (Görev 10'un başlık yorumları dahil) doğrulandı — iki
  durumlu toggle korunduğu, Görüntüle düğmesinin kalktığı, `shift` filtresinin kalktığı
  satır numaralarıyla teyit edildi.
- Spec §5.3/§4.4 düzeltmeleri gerçek migration (`20260903120000:15-17`) ile karşılaştırıldı:
  `language sql stable` doğrulandı.
- pgTAP dosya adları `ls` ile doğrulandı (`100_g45_evrak_katalog.sql`, `101_g45_uyum.sql`,
  spec'in öngördüğü adlarla BİREBİR eşleşiyor) — **ama `plan(N)` sayıları ilk turda `ls`ten
  DEĞİL, R1 ruling metninden kopyalanmıştı, dosya içeriği okunmamıştı; bu hata incelemede
  yakalandı ve düzeltildi (§8).** Fix round'da her iki dosyanın `select plan(N)` satırı
  doğrudan `grep` ile okunup teyit edildi: `100_g45_evrak_katalog.sql` → `plan(29)` (doğruydu),
  `101_g45_uyum.sql` → **`plan(21)`** (ilk turdaki `plan(12)` iddiası YANLIŞTI).
- Ölçümler tahmin EDİLMEDİ — beş komut da bu görev sırasında bizzat koşuldu (§4), fix round'da
  prereg düzeltmesi sonrası TEKRAR koşuldu.

**Bilinçli sınır (raporlandı, düzeltilmedi):**
- `20260903100000_g45_evrak_katalog_sema.sql:90-93`'teki migration yorumu hâlâ "etiketler
  koddaki mevcut sözlüklerden BİREBİR tohumlanır" diyor — R4'ün düzelttiği yalnız spec
  E13 ve teknik-mimari.md'dir; bu görevin kapsamı ("kod ve migration'a DOKUNMA") migration
  yorumunu KAPSAMIYOR. Kozmetik bir tutarsızlık (davranışı etkilemez, sayı/veri değişmez)
  ama gelecekte migration'ı okuyan biri yanıltılabilir — küçük bir takip commit'i önerilir.
- `teknik-mimari.md:3064,3121`'deki `/on-kayit/:kod` yazım hatası bu görevin resmî
  kapsamında (§7.3/§7.4/§11.1/§19) DEĞİLDİ, düzeltilmedi (§6'da rapor edildi, kendi başına
  ayrı bir küçük düzeltme kartı gerektirir — §7.2n'ye dokunmak bu görevin dosya listesinde
  yoktu).
- Brief Step 4 (`legal_texts` aydınlatma metni) bilerek UYGULANMADI — görev talimatı
  (orkestratör) migration gerektiren bu adımı açıkça hariç tuttu; spec §9 ve §12'ye devir
  notu yazıldı (§5 madde 9).

**Kalan endişe (fix round'dan sonra):** yok — ilk turun tek "kalan endişe"si (Faz 3'ün
PREREG_DOCUMENT_SLUGS devrini atlamaması) konusuzlaştı, çünkü o devrin dayandığı teşhis
YANLIŞTI ve gerçek kırık zaten aynı gün kapandı (§8). Fix round'un kendi öz-inceleme notu
§8'in sonunda.

---

## 8. Fix round — kontrolör incelemesi (aynı gün) ve düzeltmeler

Bu raporun ilk turu (Görev 11) kontrolör (Opus) tarafından incelendi: 2 Important + 1 Minor.
Biri gerçek bir kod kırığını ortaya çıkardı ve o kırık incelemeyle EŞ ZAMANLI ayrı bir
commit'le (`097a4b0a`) kapandı. Üçü de aşağıda ele alındı.

### Important #1 — `101_g45_uyum.sql`'in `plan(N)`'i yanlış raporlanmıştı

**Hata:** İlk turda spec §10.1'e "`101_g45_uyum.sql` (`plan(12)`, R1 ruling'iyle Görev 5'te
8'den büyüdü); `ls` ile doğrulandı" yazılmıştı. **İki ayrı hata iç içeydi:** (1) gerçek sayı
`plan(21)`'dir, `12` R1 ruling metninden KOPYALANMIŞ, dosyanın GÜNCEL içeriği hiç
okunmamıştı; (2) "`ls` ile doğrulandı" iddiası da yanıltıcıydı — `ls` yalnız dosya ADINI
gösterir, `plan(N)`'i göstermez; dosya adı gerçekten `ls`le doğrulanmıştı ama `plan(N)`
sayısı DEĞİL.

**Düzeltme:** `grep -n "select plan(" supabase/tests/database/101_g45_uyum.sql` doğrudan
koşuldu → `plan(21)`. Dosyanın kendi başlık yorumu (`101_g45_uyum.sql:1-34`) büyüme
zincirini AÇIKÇA anlatıyordu, oradan teyit edildi:
- `plan(8)` — Görev 4/R1 ilk gövde (yalnız `get_document_compliance` assert'leri 1-8;
  veli assert'leri bilerek dışarıda bırakıldı, kırmızı test riski yaratmamak için).
- `plan(8)→plan(12)` — **Görev 4'ün KENDİ inceleme düzeltmesi** (boş-roster `oran:NULL`
  Critical'i + pasif-tür filtresi Important'ı için DÖRT yeni assert: 4, 5, 10, 11).
  İlk turdaki "12'ye Görev 5 çıkardı" iddiası da bu adımı YANLIŞ göreve atfediyordu.
- `plan(12)→plan(17)` — Görev 5 (veli-yüzeyi assert'leri 13-17, brief'in planladığı
  dörde ek bir "ayırt edici" assert ile beş).
- `plan(17)→plan(21)` — Görev 7 (zil sayacı `eksik_evrak` + `special_education`
  assert'leri 18-21).

`docs/superpowers/specs/2026-09-03-g45-evrak-takibi-design.md` §10.1 ve bu raporun §3/§7'si
bu zincirle güncellendi (bkz. spec dosyasının kendi diff'i).

**Ders:** "dosyanın var olduğunu/adının doğru olduğunu" doğrulamakla "dosyanın İÇERİĞİNİN
iddia edilen sayıyla eşleştiğini" doğrulamak FARKLI şeylerdir; ikincisi için dosyayı
doğrudan okumak (ya da `grep`lemek) gerekir — bir SDD ilerleme kaydındaki (`progress.md`)
bir ara-durum sayısını (R1'in "12" rakamı gibi) nihai duruma sızdırmadan önce dosyanın
GÜNCEL hâli kontrol edilmeli.

### Important #2 — Faz 3 devir notu yanlış teşhis taşıyordu; asıl kırık ayrıca bulunup kapandı

İlk turun devir notu "istemci hâlâ eski sabit altı-slug listesini gösteriyor" diyordu.
Kontrolörün incelemesi bunun yanlış olduğunu gösterdi: `PREREG_DOCUMENT_SLUGS` render
yolunda hiç KULLANILMIYORDU (ölü sabit) — gerçek sorun `get_prereg_form`'un (Görev 8) nesne
dizisi döndürmesine karşılık istemcinin `string[]` beklemesiydi; ekran eski liste
göstermiyordu, **çöküyordu** ("Objects are not valid as a React child"). Bu kırık, inceleme
sırasında `097a4b0a` ile AYRI bir commit'te kapatıldı (özet ve ders §5'in yeniden yazılan
alt-başlığında; kaynak commit mesajı ve değişen dosyalar orada). `teknik-mimari.md`
§7.4/§19 ve bu raporun §2/§5/§7'si buna göre güncellendi.

**Ders (§5'te de tekrarlanan, burada kısa):** mock'lanan bir RPC'nin dönüş şekli
değiştiğinde mock'ları AYNI commit'te güncellememek, testleri yeşil tutarken gerçek ekranı
çökertebilir — sahte yeşilin en pahalı biçimi.

### Minor — üç bare `(§12)` referansı belirsizdi

`teknik-mimari.md` §7.2r içinde üç yerde (ve §7.3 eklentisinde bir yerde daha, toplam dört)
bare `(§12)` vardı — bunlar spec dosyasının §12'sine ("Kapsam dışı ve devirler") işaret
ediyordu ama `teknik-mimari.md`'nin KENDİ §12'si tamamen alakasız ("Git Akışı ve CI/CD").
Aynı bölümde başka bir yerde `spec §0.1` kalıbı doğru kullanılmıştı — tutarsızdı. Dördü de
`(spec §12)` olarak düzeltildi.

### Doğrulama (fix round sonrası, tam süit — bizzat koşuldu)

```
npm run lint        → temiz
npm run build         → ✓ built in 696ms
npm run test           → Test Files 273 passed (273); Tests 5126 passed (5126)
npm run check:bundle    → 241.57 KB / 260.00 KB — BAŞARILI
npx -y supabase@2.116.0 test db → Files=105, Tests=5333, Result: PASS
```

### Değişen dosyalar (fix round)

- `teknik-mimari.md` (§7.2r üç bare-§12 düzeltmesi, §7.3 eklentisi bir bare-§12 düzeltmesi,
  §7.4 `get_prereg_form` satırı yeniden yazıldı, §19 G45 satırının Faz-3 cümlesi yeniden
  yazıldı)
- `docs/superpowers/specs/2026-09-03-g45-evrak-takibi-design.md` (§10.1 `plan(21)` düzeltmesi
  + büyüme zinciri)
- `docs/audit/45-evrak-takibi.md` (bu dosya — §2, §4, §5, §7 güncellendi, bu §8 eklendi)
- `.superpowers/sdd/2026-09-03-g45-faz1-veri-modeli/gorev-11-report.md` (Step 3 düzeltmesi +
  fix round eki; yerel SDD defteri — repoya dahil değildir, gitignored, artık diskte yok)

### Öz-inceleme (fix round)

İki Important'ın ikisi de kaynağında doğrulandı (dosya içeriği `grep`/`git show` ile
okunarak, ikinci bir varsayım katmanı eklenmeden). Minor'ın dört örneği `grep -n "(§12)"`
ile TAM taranarak bulundu — kontrolörün "üç yerde" dediği sayı benim taramamda dört çıktı
(§7.3 eklentisindeki bir örnek daha), hepsi düzeltildi (eksik bırakmamak için kontrolörün
saydığından fazlasını taradım). Ölçümler yine tahmin edilmedi, bizzat koşuldu.

---

## 9. Faz 2 — Personel Yüzeyleri (kapanış)

**Tarih:** 2026-09-04. **Dal:** `dev` (dal politikası — feature dalı AÇILMADI; her görev
kendi commit'i, push YOK). **Spec:**
`docs/superpowers/specs/2026-09-03-g45-evrak-takibi-design.md` (bu görevde §0.1/§0.2'ye
K-G45-9/10 + E14-E18 eklendi; §6.1/§9/§12 senkronlandı). **Plan:**
`docs/superpowers/plans/2026-09-04-g45-faz2-personel-yuzeyleri.md`. **SDD ilerleme kaydı
(ana kaynak):** `.superpowers/sdd/2026-09-04-g45-faz2-personel-yuzeyleri/progress.md`
(altı ön uçuş ruling'i P0-P5 + ondokuz görev-içi ruling; yerel SDD defteri — repoya dahil
değildir, artık diskte yok; içerik bu raporda kalıcı olarak durur). **Kapsam:** yalnız Faz 2 —
personel yüzeyleri (matris yeniden tasarımı, katalog ekranı, çocuk detayı sekmesi),
hukuki metin v3.0 ve rıza kapısının sürüm-duyarlı hâle gelmesi, Faz 1'in küçük
borçlarının çoğu. Faz 3 (sihirbaz + veli evrak yüzeyi genişlemesi + toplu tebligat)
AYRI iştir, bu bölümün kapsamı dışındadır.

### 9.1 Teslim listesi

**Üç migration, 27 commit (`eefe6f8c..ddb556d9`, Görev 1'in react-hooks bekçisinden
Görev 12'nin son düzeltme turuna kadar; `git log --oneline eefe6f8c..ddb556d9`).
M-8 düzeltmesi (final bütün-dal incelemesi) — eski aralık (`f2efdfc7..f855209e`,
22 commit) Görev 1'i (`eefe6f8c`) dışarıda bırakıyordu ve gömülü `HEAD` örneği
merge sonrası yanıltıcı olurdu; ikisi de sabitlendi. Bu bölümün bulgularını kapatan
final düzeltme dalgası KENDİ tek commit'i olduğundan (bir commit kendi hash'ini
önceden bilemez) bu aralığın dışındadır — dahil edildiğinde toplam 28'dir:**

| Migration | Görev | İçerik |
|---|---|---|
| `20260904100000_g45_hukuki_metin_v3.sql` | 2 | `upgrade_legal_texts_v3(uuid,uuid)` — `kvkk_aydinlatma`/`health_data` için v3.0-2026-09 satırı |
| `20260904110000_g45_pii_evrak_gorunumu.sql` | 4 | `log_pii_view`'a beşinci dal (`child_document x file_path`) |
| `20260904120000_g45_katalog_sinirlari.sql` | 11 | `save_document_catalog` RPC sınır kapıları + `document_catalog_org_idx` düşürüldü |

**İki yeni `ui/` bileşeni + bir dialog genişlemesi (Görev 3):** `IlerlemeCubugu`
(`ilerleme-cubugu.tsx`) · `UyariKutusu` (`uyari-kutusu.tsx`) · `DialogContent`'e
`size?: 'md'|'lg'` prop'u.

**Üç ekran + veli rıza yüzeyi:**
1. `/documents` — dört durumlu matris kontrolü, URL filtreleri (sınıf filtresi dahil),
   sıralama, satır detayı, dosya Görüntüle (Görev 5-8).
2. `/settings/evrak` — Belge Kataloğu (YENİ, Görev 9).
3. Çocuk detayında "Evraklar" sekmesi (YENİ, Görev 10).
4. Veli portalında (`/portal/parent/onaylar`, `RizaOzeti`) bayat-rıza yüzeyi (YENİ,
   Görev 9B) — ayrı ekran DEĞİL, mevcut ekrana eklenen dördüncü durum.

**On dört görev, kaç commit:** brief "on iki görev" varsayıyordu (Görev 1-11 + 12'nin
kendisi eksi Görev 1 zaten kapalıydı = plan görev kartı sayısı on bir + kapanış = on
iki). Plana **SONRADAN iki görev eklendi**, gerçek toplam **on dört**: 1 · 2 · 3 · 4 ·
**4B** · 5 · 6 · 7 · 8 · 9 · **9B** · 10 · 11 · 12 (bu görev). Görev 1
(`react-hooks/exhaustive-deps` kuralının kurulması) plan yazımından ÖNCE, kullanıcının
açık talebiyle kapandı (`eefe6f8c`) — SDD dizininde kendi brief/report dosyası yok, yalnız
`progress.md`'de kayıtlı.

**Görev 4B ve 9B'nin açılış zinciri (NEDEN eklendiler):**

- **Görev 4B** (`health_data` rıza kapısı sürüm-duyarlı), Görev 2'nin incelemesinde
  açıldı: kontrolörün diff-dışı bulgusu, `manage-child-documents`in `riza_yok` kapısının
  `consents`i YALNIZ `revoked_at is null` ile okuduğunu, `text_version`'ı aktif hukuki
  metin sürümüyle HİÇ KIYASLAMADIĞINI ortaya çıkardı. Sonuç: Görev 2'nin yayımladığı
  v3.0 metni TEK BAŞINA, v2.0 kapsamında verilmiş eski bir rızanın aşı/RAM taramasını
  yetkilendirmesini ENGELLEMİYORDU — K-G45-10'un uygulama katmanı dişsiz kalıyordu. Bu
  bir PLAN KUSURUDUR (plan "yeni sürüm yayımlamak yeter" varsaydı, yetmiyordu); bugün
  acil değildi (`dosya_izinli` varsayılanı `false`) ama Görev 9 okullara taramayı açma
  imkânı verdiği AN gerçek hâle gelecekti — bu yüzden Faz 2 İÇİNDE kapatıldı,
  devredilmedi (progress.md Task 2 Ruling, ⚠#1).
- **Görev 9B** (veli bayat rıza görünür), Görev 9'un DOĞRULAMA adımında açıldı: veli
  portalının `RizaOzeti` bileşeni "bayat rıza" kavramını hiç tanımıyordu —
  `rizaDurumuHesapla` yalnız `revokedAt===null`e bakıyor, rıza eski metin sürümüne ait
  olsa bile rozet "Verildi" (yeşil) kalıyordu ve tek aksiyon "Geri Çek"ti. Zincir: Görev
  2 v3.0 yayımladı → tüm rızalar bayatladı → Görev 4B kapıyı sürüm-duyarlı yaptı →
  Görev 9 okullara taramayı AÇTI → okul `riza_bayat` alıyor, veli portalda "Verildi ✓"
  görüp yapacak bir şey bulamıyor (bugünkü tek çıkış "Geri Çek→Onay Ver", iki adımlı,
  arada rızasız bir an bırakıyor). Bu, Faz 3'ün veli yüzeyi fazı OLMASINA RAĞMEN Faz
  2'ye ait sayıldı: tehlikeyi Faz 2 yarattı ve Faz 2 tek başına prod'a çıkarsa boşluk
  canlı olurdu (progress.md Task 9 Ruling). Altyapı hazırdı (`fetchLegalTexts`/
  `aktifLegalText` veliye zaten açıktı, `grantOwnConsent`/`set_own_consent` zaten
  sürüm-farkındaydı) — yeni RPC GEREKMEDİ (**E18** — ilk turda bu karara yanlışlıkla
  "E17" etiketi verilmişti; gerçek E17 planda ZATEN tanımlıydı —
  `docs/superpowers/plans/2026-09-04-g45-faz2-personel-yuzeyleri.md:95`: tebligat
  modalının veli-iletişim ek sorgusu RPC'ye TAŞINMAZ, Faz 1 R12(c) devri bir kırık
  değildi; bu karar spec `docs/superpowers/specs/2026-09-03-g45-evrak-takibi-
  design.md`'nin §0.2 mimari kararlar tablosunda kendi doğru tanımına döndürüldü,
  Görev 9B'ninki E18'e taşındı).

### 9.2 Ölçümler (2026-09-04, bu görevde bizzat koşuldu)

```
$ npm run lint
> eslint . && eslint ../../packages/shared
(çıktı YOK — temiz)

$ npm run build
✓ built in 690ms
(yalnız rolldown'ın standart "500 kB üstü chunk" uyarısı — analytics/exceljs/supabase
 chunk'ları, mevcut ve ilgisiz)

$ npm run test
 Test Files  276 passed (276)
      Tests  5228 passed (5228)
  Duration  77.37s
(bu turda hiçbir flake YOK — Görev 9/11 raporlarının kaydettiği tek seferlik
 lottery-applications.test.tsx flake'i bu koşuda görülmedi)

$ npm run check:bundle
Toplam (ilk yükleme) : 241.49 KB
Bütçe                : 260.00 KB
[check-bundle-budget] BAŞARILI

$ npx -y supabase@2.116.0 db reset
... (26 G45 migration'ı dahil tüm migration'lar + seed.sql, "Reset local database.")

$ npx -y supabase@2.116.0 test db
All tests successful.
Files=106, Tests=5368, 10 wallclock secs
Result: PASS
```

Görev 11'in son raporundaki sayılarla (pgTAP 106/5368, vitest 276/5228, bundle
241.49/260) BİREBİR eşleşiyor — Görev 12 kod/migration'a dokunmadığından
regresyon beklenmiyordu ve doğrulandı.

### 9.3 Kontrolörün ruling'leri

Tam gerekçeler `.superpowers/sdd/2026-09-04-g45-faz2-personel-yuzeyleri/progress.md`'de
(yerel SDD defteri — repoya dahil değildir, artık diskte yok; içerik burada kalıcı).
Bu liste EKSİKSİZDİR — dosyadaki her `Ruling:` satırı (19) ve ön uçuş taramasının altı
ruling'i (P0-P5), toplam **25**.

**Ön uçuş ruling'leri (plan onaylanmadan önce, dosya/görev çiftleri taranarak verildi):**

| # | Ne | Gerekçe | Yanlışsa maliyeti |
|---|---|---|---|
| P0 | Worktree AÇILMIYOR, iş doğrudan `dev`'de yürür | CLAUDE.md'nin kalıcı dal politikası (2026-08-20) yalnız `dev`/`main`'in yaşamasını, feature dalı AÇILMAMASINI şart koşuyor | Yarım kalmış görev `dev`'i kirletebilir; azaltıcı: her görev kendi commit'i, push YOK, `git reset` ile geri alınabilir |
| P1 | Görev 7, Görev 6'ya da bağlıdır (`gecikme.ts`) | G7'nin "N gün gecikti" rozeti G6'nın kurduğu `gecikme.ts`'ten okuyor; planın bağımlılık listesi bunu göstermiyordu | Yok — yürütme sırası zaten 6→7'ydi, bu yalnız bir belgeleme eksiğiydi |
| P2 | Görev 7, Görev 5'in `evrak-matrisi.tsx` değişikliklerini (filtre şeridi, sınıf seçici, `data-testid`) KORUR | İki görev AYNI dosyaya dokunuyor | G5'in testleri kırmızı düşer, fix loop'ta yakalanır — sessiz kayıp yok |
| P3 | Görev 7'nin mutasyonu `documentKeys.all(orgId)` önekini invalidate eder, yalnız `matrix`i değil | G10'un çocuk detayı `documentKeys.compliance` okuyor; yalnız `matrix` invalidate edilirse personel bir belgeyi onayladıktan sonra çocuk detayında ESKİ sayı görür | Mount edilmemiş bir sorgunun gereksiz işaretlenmesi — ölçülebilir maliyet yok |
| P4 | Görev 6'nın Excel "son tarih" kolonu `null`'ı `belirtilmemis` metnine eşler | `enYakinSonTarih` `string \| null` döner | Excel hücresinde "null" dizesi görünürdü — kozmetik, tek satırlık düzeltme |
| P5 | Görev 2 ve 11'deki "gövdeyi birebir kopyala" talimatı KORUNUR | Kopyalanan şey mantık DEĞİL: G2'de değiştirilemez hukuki metin satırı, G11'de `create or replace` fonksiyon gövdesi — ikisi de dilin/veri modelinin dayattığı kopyalama, tembellik değil | Yok — inceleyici yine de bayrak kaldırırsa fix loop'ta adjudicate edilir |

**Görev-içi ruling'ler (yürütme sırasında):**

| # | Görev | Ne | Gerekçe | Yanlışsa maliyeti |
|---|---|---|---|---|
| 1 | 2 | Brief'in "G31'in ACL'ini AYNEN tekrar bas" talimatı YANLIŞTI — uygulayıcının sapması (`anon`'u çıkarması) KABUL EDİLDİ | G31'in ACL'i (2026-08-26) G40'ın (2026-08-28) `anon` EXECUTE toptan-revoke'undan ÖNCEydi; harfiyen kopyalama G40'ın sertleştirmesini SESSİZCE geri alırdı | Yok — sapma sertleştirmeyi KORUDU; tersi bir güvenlik gerilemesi olurdu |
| 2 | 2 | Brief'in üç dosyalık kapsamına `79_g29_varsayilan_hukuki_metinler.sql` EKLENMESİ kabul edildi | Aynı kök neden (`create_organization_with_setup` artık v3 çağırıyor) 85 ile birlikte 79'un assert #26'sını da kırıyordu; diff GÜÇLENDİRME oldu, zayıflatma değil | Kapsam dışı bir test dosyası değişti; geri alması tek `git checkout` |
| 3 | 2 | ⚠#1 (inceleyicinin diff-dışı bulgusu) GERÇEK ve YÜK TAŞIYOR bulundu — **Görev 4B açıldı** | `manage-child-documents`in `riza_yok` kapısı `text_version`'ı hiç kıyaslamıyordu; v3.0 yayımlamak TEK BAŞINA eski rızayı geçersiz KILMIYORDU (K-G45-10'un uygulama dişi eksik) | Kapı sürüm-duyarlı olunca veliler yeniden onay verene kadar okul tarama YÜKLEYEMEZ — K-G45-10'un doğrudan ve amaçlanan sonucu, kullanıcıya bildirildi |
| 4 | 2 | ⚠#2 `seed.sql` Görev 4B'nin kapsamına alındı | `seed.sql` hâlâ `upgrade_legal_texts_v2` çağırıyordu, demo `consents` satırları sabit `'v2.0-2026-08'` yazıyordu — Görev 4B kapıyı sürüm-duyarlı yapınca yerel geliştirmede tarama yüklemesi kafa karıştırıcı biçimde bloklanırdı | Seed'de üç sabit + bir fonksiyon adı; geri alması tek commit |
| 5 | 3 | `dialog.tsx`'te `print:hidden`in cva tabanı DIŞINDA JSX literali olarak bırakılması KABUL EDİLDİ | Brief "tüm taban dizeyi cva'ya taşı" diyordu; harfiyen uygulanınca kapsam dışı `design-guard.test.ts`'in regex taraması kırmızı düşüyordu — çalışma zamanı çıktısı BİREBİR aynı | Yok — davranış değişmedi, yalnız kaynak metindeki konum farklı |
| 6 | 4 | Brief'in SQL taslağı BAYAT bir `log_pii_view` gövdesini taban alıyordu — uygulayıcının sapması (güncel dört-dallı gövdeyi taban alması) KABUL EDİLDİ | Brief `20260822110000`'i (üç dal) taban gösteriyordu; gerçek güncel gövde `20260825150000`'de dördüncü bir dal (`prereg_submission`) kazanmıştı — harfiyen uygulansa o dal SESSİZCE SİLİNİRDİ, tam süit (`84_g30_on_kayit.sql`) bunu yakaladı | Yok — sapma bir regresyonu ÖNLEDİ |
| 7 | 4 | **Kalan görevlere taşınacak KURAL:** "kopyala" talimatı taşıyan her dispatch'e artık "brief'in adını verdiği dosya kaynak olarak GÜVENİLMEZ, `grep -ln` ile TÜM tanımları bul, EN BÜYÜK damgalıyı taban al" uyarısı eklenecek | Bu, planın "bayat kaynak" kusurunun İKİNCİ örneği (ilki G31 ACL'i) | Yok — ek bir doğrulama adımı |
| 8 | 4B | Uygulayıcı BRİEF'İN KENDİ MUTASYON TESTİNİN sahte-yeşil olduğunu buldu ve kapsam içi test dosyasını genişletti — KABUL EDİLDİ | Brief'in Mutasyon 1'i yalnız `err()` literal taraması yapıyordu; `saglikRizasiDurumu` sabit `'gecerli'` dönse bile 19/19 PASS kalıyordu (ampirik gösterildi) | Yok — davranış değişmedi, yalnız test kapsamı genişledi |
| 9 | 4B | **Görev 9'a TAŞINACAK BAĞIMLILIK:** bu EF yayına girdiği an prod'daki TÜM eski `health_data` rızaları `'bayat'` olur; hem yükleme hem mevcut dosyanın GÖRÜNTÜLENMESİ org genelinde kapanır — görüntülemenin de kapanması BİLİNÇLİ kabul | Kapsamı olmayan bir rızayla özel nitelikli veriyi işlemeye devam etmek ihlaldir; dosyanın var olması onu meşrulaştırmaz | Bir okul geçmişte yüklediği taramayı veli yeniden onay verene kadar göremez — kullanıcıya bildirilecek (bkz. §9.6) |
| 10 | 5 | İncelemenin Radix/mutasyon endişesine yanıtı KABUL EDİLDİ — uygulayıcının yeniden tasarladığı mutasyon testi GÜÇLENDİRME'ydi, zayıflatma değil | Brief'in orijinal testi zaten-varsayılan bir değere tıklıyordu, `filtreleriYaz` hiç tetiklenmiyordu — mutasyon altında da yeşil kalırdı (sahte-yeşil #4, bkz. §9.4) | Yok — yeni test daha sıkı |
| 11 | 6 | Brief'in önerdiği `istanbulBugun()` gövdesi (`toLocaleDateString('en-CA',…)`) `turkce-yerel-guard`ı KIRIYORDU — uygulayıcının sapması (`Intl.DateTimeFormat(…).formatToParts(…)` kalıbı) KABUL EDİLDİ | Repo'nun yerleşik güvenli kalıbı (drivers/bulletins/reminders emsali) kullanıldı | Yok — sapma bir bekçi ihlalini önledi |
| 12 | 7 | Brief'in Mutasyon 2'si (`eksik: !tamamlandi`→`eksik: false`) SAHTE-YEŞİLDİ — uygulayıcı ampirik olarak buldu ve testi güçlendirdi (sorgu önbelleğini doğrudan okuyarak) | `eksik` hiçbir erişilebilir ada yansımadığından DOM tabanlı assert onu göremiyordu | Yok — test güçlendi |
| 13 | 7 | **Hücre tıklama durum makinesi DEĞİŞTİ** (kontrolör kararı) | Eskiden `durum!=='bekleniyor'` her durumda tıklama `bekleniyor` yazıyordu — onaylanmış bir belge YANLIŞ TIKLAMAYLA onaysızlaşıyordu; yeni makine `onaylandi`yı tıklamaya kapattı (menüden "Onayı kaldır" gerekir) | Personel onayı kaldırmak için bir ek tıklama (menü) yapar — brief'i daraltma DEĞİL, tanımsız iki durumu güvenli tarafa kapatma |
| 14 | 7 | Uygulayıcının "kampüs segmenti atlanıyor" endişesi TEMELSİZ bulundu — devir kalemi AÇILMADI | `documentKeys.matrix(orgId)` 4 elemanlı, aktif anahtar 5 elemanlı; `invalidateQueries` varsayılanı önek eşleşmesi (`exact:true` yok) — her kampüs durumunda doğru sorguyu hedefliyor | — |
| 15 | 8 | Kontrolörün `etiket` vs `kisaEtiket` endişesi TEMELSİZ çıktı | Üretim kodu `d.etiket` (tam etiket) kullanıyor, yazdırma raporuyla tutarlı; test dizesindeki fark paylaşılan `belgeFixture`nin `etiket`/`kisaEtiket`i eşitlemesinden geliyordu, alan-seçim hatası DEĞİL | — |
| 16 | 9 | Görev 9'un doğrulama adımı GERÇEK bir çıkmaz buldu — **Görev 9B açıldı** | Ayrıntı §9.1'de ("Görev 4B ve 9B'nin açılış zinciri") | Veli portalında bir rozet + bir düğme fazladan; geri alması tek commit |
| 17 | 10 | Brief'in İKİ öncülü YANLIŞTI, uygulayıcının ampirik çürütmesi KABUL EDİLDİ: (1) "teacher'da `documents.manage` yok" — gerçekte owner/admin/teacher'ın ÜÇÜ de sahip; (2) "mount-gate ternary sorguyu erteliyor" — gerçek koruma Radix `TabsContent`in Presence/unmount davranışı | Sayfanın `yetkisiz` kapısını geçen herkes zaten `documents.manage`e sahip (bugün ölü ama savunmacı dal); ternary iddiası mutasyonla çürütülüp kod yorumu düzeltildi | Yok — ikisi de belgeleme düzeltmesi |
| 18 | 11 | Brief'in `101_g45_uyum.sql` için verdiği `plan(21)` YANLIŞTI (gerçekte `plan(27)`); uygulayıcı yeni assert'leri 28-29 olarak ekledi, mevcut numaraları KAYDIRMADI. Brief'in `etiket=''` taslağı da reddedildi (boş dize zaten mevcut NULL-tuzağına takılıyordu, gerçek kırmızı sınamazdı) | İki ayrı bayat/zayıf varsayım aynı görevde yakalandı | Yok — ikisi de testi GÜÇLENDİRDİ |
| 19 | 11 | Uygulayıcı KENDİ ilk fikstürünün YANLIŞ NEDENLE kırmızı düştüğünü ampirik buldu (mevcut sınıfı yeniden kullanınca önceki bir assert'in enjekte ettiği 5. çocuğu sessizce topluyormuş) — tamamen izole sınıf/çocuklarla yeniden kuruldu | İnceleyici izolasyonu mekanizma düzeyinde (trigger zinciri, `current_teacher_child_ids()` sınıf daraltması) doğruladı | — |

### 9.4 Planın kusurları — ders

Bu fazda planın (kontrolörün yazdığı görev brief'lerinin) **dokuz kusuru** uygulama
sırasında ampirik olarak yakalandı. Hiçbiri prod'a sızmadı — hepsi TDD/mutasyon/tam-süit
disiplini içinde, kod commit edilmeden önce düzeltildi. Sırayla:

1. **Bayat ACL kaynağı** (Görev 2) — brief G31'in (2026-08-26) ACL bloğunu taban
   gösterdi; G40 (2026-08-28) bu ACL'i zaten sertleştirmişti. Harfiyen kopyalama bir
   güvenlik gerilemesi olurdu.
2. **Bayat `log_pii_view` gövdesi** (Görev 4) — brief üç-dallı (2026-08-22) tanımı taban
   gösterdi; güncel gövde dört-dallı (2026-08-25) idi. Harfiyen kopyalama
   `prereg_submission` dalını sessizce silerdi.
3-4. **İki sahte-yeşil mutasyon önerisi** (Görev 4B'nin `saglikRizasiDurumu` testi;
   Görev 5'in `filtreleriYaz` testi) — ikisi de yalnız kaynak-metin/varsayılan-değer
   taraması yapıyordu, gerçek mantık değişikliğini YAKALAMIYORDU.
5. **Üçüncü sahte-yeşil mutasyon önerisi** (Görev 7'nin `eksik:!tamamlandi→false`
   testi) — `eksik` hiçbir erişilebilir ada yansımadığından DOM tabanlı assert kör
   kalıyordu.
6. **Dördüncü sahte-yeşil (vacuous) assert** (Görev 2'nin ilk fix turunda bulunan
   assert 11) — org Y102'ye panel satırı ekliyordu ama `upgrade_legal_texts_v3`'ü hiç
   ÇAĞIRMIYORDU; guard tamamen silinse bile assert geçerdi.
7. **Yanlış `turkce-yerel` kalıbı** (Görev 6) — brief'in önerdiği `toLocaleDateString`
   tabanlı `istanbulBugun()` repo'nun kendi `turkce-yerel-guard` bekçisini kırardı.
8. **Yanlış izin öncülü** (Görev 10) — brief "teacher'da `documents.manage` yok" diyordu;
   gerçekte owner/admin/teacher'ın üçü de sahip.
9. **Yanlış tembel-yükleme atfı** (Görev 10) — brief mount-gate ternary'nin KENDİSİNİN
   sorguyu ertelediğini varsayıyordu; gerçek koruma Radix `TabsContent`in Presence
   mekanizmasıydı.

(Bu dokuza ek olarak, Görev 10'un fix turunda uygulayıcının KENDİ ilk taslağındaki
"documents ile aynı sorgu anahtarını paylaşıyor" iddiası da yanlış çıktı — `matrix`
ile `compliance` farklı anahtarlar; §9.3 madde 17'de işlendi. Görev 8'de brief'in
"KESİN imza" listesindeki `formatEvrakTarihi(tarih?: string)` de yanlıştı — gerçek
imza zaten `formatEvrakTarihi(date: Date = new Date())` idi, kod doğru sarıyordu, bu
yalnız brief'in kendi dokümantasyon hatasıydı. Görev 11'in `plan(21)` iddiası §9.3
madde 18'de işlendi.)

**Ders:** bir plan ne kadar dikkatli yazılırsa yazılsın, gerçek kodla temas edene kadar
varsayımlarının bir kısmı yanlış kalır — kaynak dosyanın GÜNCEL olduğu, bir testin
GERÇEKTEN sınadığı, bir imzanın BİREBİR eşleştiği hiçbiri "makul görünüyor" ile
doğrulanamaz. Bu yüzden CLAUDE.md'nin iki kuralı bu fazda defalarca kanıtlandı: (1)
her "kopyala" talimatı KAYNAK DOĞRULAMASIYLA (`grep -ln "function public.<ad>"` ile
TÜM tanımları bulup en büyük damgalıyı taban almak) birlikte verilmeli; (2) her
mutasyon önerisi AMPİRİK SINAMAYLA (mutasyonu gerçekten uygulayıp testin GERÇEKTEN
kırmızı düştüğünü görmeden "bu test yeter" denmemeli) birlikte verilmeli — Görev 2/4B/5/7
dördü de tam bu disiplinle yakalandı, hiçbiri "muhtemelen doğrudur" varsayımıyla
bırakılmadı.

### 9.5 Devirler (Faz 3 ve ayrı kartlar)

**Bu fazda bilerek YAPILMAYANLAR (brief'in açık kararı):**
- **Toplu tebligat** — Görev 8'de bilerek yapılmadı; tebligat metni son tarih/gecikme
  bilgisi kazandı ama seçili öğrenciler için TEK yazdırma çıktısı üretme özelliği YOK.
- **`react-hooks/exhaustive-deps`** — Görev 1 ölçümü: 22 dosyada 30 uyarı üretiyor,
  kural kapsam gereği AÇILMADI; sayı `eslint.config.js` yorumunda kayıtlı.
- **`get_document_compliance` performansı 500+ çocukta ölçülmedi** — çocuk detayı
  sekmesi de AYNI roster'ı çekiyor (compliance sorgusu); matriste sayfalama YOK (100
  çocuk × 6 belge = 600 menü+dialog kökü mount ediliyor, Görev 7/10'un ikisi de
  bağımsız işaretledi).
- **`is_submitted` kolonunun düşürülmesi** — ayrı temizlik kartı (Faz 1'den miras, KK3
  gereği hâlâ RPC yazma yolunda senkron tutuluyor).
- **`children.special_education` rıza kapısı sorusu** — planın "kapsam dışı" notu,
  bu fazda kod dokunulmadı.
- **`sihirbaz-adimlari.tsx:151-159`'daki ham `<button>`** — Faz 1 devri, hâlâ AÇIK
  (`apps/web/src/features/prereg/components/sihirbaz-adimlari.tsx`, seçili beyanları
  temizleyen küçük "x" düğmesi).
- **`teknik-mimari.md:3064,3121`'deki `/on-kayit/:kod` yazımı** — Faz 1 devri, hâlâ
  AÇIK (gerçek rota `/on-kayit`+`/on-kayit/form`, query-param `?kod=` kullanır,
  path-param DEĞİL; bu görevin kapsamı §7.2r/§7.4/§9.3/§11.1/§16/§19'du, §7.2n'ye
  dokunmak ayrı bir küçük düzeltme kartı gerektirir).
- **`lottery-applications.test.tsx` flake'i** — Görev 9 VE Görev 11'de İKİ KEZ
  görüldü (izole koşuda hep yeşil); bu görevin (12) tam süit koşusunda HİÇ görülmedi.
  Artık tek seferlik değil, izlenmeye devam edilmeli.

**Görev bazlı `minor (deferred)` envanteri (progress.md'den, TAM liste):**

- **Görev 2:** `85:35`/`79:26`'da iki iddia tek `ok()`'te birleşti — kırmızı düşerse
  hangi yarının bozulduğu çıktıdan okunmuyor (`plan(N)` sabit tutma kısıtı) ·
  `102:143-147`'deki `icerik ilike '%RAM%'` deseni zayıf (herhangi bir "…ram…" alt
  dizgesi geçer; bugün sahte-yeşil DEĞİL, dördü de literal `RAM`).
- **Görev 4:** `documents-api.test.ts:659-677`/`:722-740`/`:288-300`'de mock fabrikası
  byte-byte üç kez çoğaltılmış · `34_child_documents.sql:486,510,517` ham `set local
  request.jwt.claims` kullanıyor (dosyanın geri kalanı `select set_config(...)`).
- **Görev 4B:** `evrak-riza-kapisi.test.ts:206-213`'teki yeni assert davranışa değil
  daha keskin bir kaynak-metin taramasına bağlı (repo kalıbı, kusur değil) — kalan
  sınır: ternary'nin ÜSTÜNE erken bir `return 'gecerli';` eklenirse test yine yeşil
  kalır.
- **Görev 5:** `evrak-matrisi.tsx:80-90`'daki `siniflar` türetmesi IIFE olarak yazılmış
  (dosyanın `buildFiltreOzeti` gibi isimli-fonksiyon kalıbıyla tutarsız, işlevsel sorun
  yok — kontrolör "dokunma" dedi, bilinçli atlandı).
- **Görev 6:** `messages.ts:18-23` `BELGE_DURUM_ETIKETLERI` ile `:223`
  `DOCUMENTS_METIN.durumEtiketi` aynı nesneye iki ad veriyor, hangisi kanonik yalnız
  yorumda (bugün üçüncü tüketici yok) · Excel kolon başlıklarının tam görüntü metni
  ("Belge Durumu" vb.) spec'te alan adı olarak geçiyordu, uygulayıcı seçimi.
- **Görev 7:** `badge.tsx`'ten `TONE_CLASSES` export edilmemesi — `evrak-matrisi.tsx:
  401-407` token çiftlerini elle tekrar ediyor · hücre başına bir `DropdownMenu` + bir
  `Dialog` kökü, sayfalama YOK (yukarıda ana devir listesinde) · durum→simge testleri
  `lucide-react`in ürettiği CSS sınıf adlarına bağlı (paket `^1.27.0` caret aralığında,
  minör güncellemede sessizce kırılabilir).
- **Görev 8:** satır scoping (`closest('tr')`) brief'in önerisinden farklı bir yol —
  `evrak-matrisi.tsx`'in satır DOM yapısı değişirse iki test kırılabilir; öğrenci-özel
  tebligat düğmesi erişilebilir adı eklenmesi gelecekte değerlendirilebilir.
- **Görev 9:** dialog alanlarından `required` işareti kaldırılmış (üretim kodu brief'in
  tam-eşleşme test literaline uydurulmuş, doğru yön tersiydi) · satır `Switch`'leri
  `ref`/`onBlur` geçirmiyor (`evrak-katalog-listesi.tsx:399-404,413-418`) —
  doğrulama hatasında odak switch'e ulaşmaz · sıra takası/`kosullu`→Koşul alanının
  belirmesi/boş katalog dalı test edilmiyor · `degisiklikVarMi()` TRIM ÖNCESİ ham
  değeri kıyaslıyor (yalnız "sahte yazma" riski, gerçek değişikliğin yutulması hiçbir
  alanda mümkün değil) · `setValue`lardan `shouldDirty/shouldTouch` kaldırıldığı için
  eşzamanlı satır düzenlemesinde Select/Switch anlık eski değere dönebilir (kozmetik,
  kendi kendini düzeltiyor) · yeni tür eklerken `sira` istemci tarafında hesaplanıyor,
  eşzamanlı iki ekleme (nadir, owner/admin-only ekran) aynı sirayı üretebilir.
- **Görev 9B:** `riza-ozeti.tsx:145-147`'de bayat açıklaması ile rozet arasında
  programatik bağ yok (`aria-live`/`aria-describedby`); ilişki yalnız görsel yakınlıkla
  kuruluyor.
- **Görev 10:** tembel-yükleme koruması Radix'in `forceMount`suz varsayılanında yaşıyor
  (uygulama kodu kendisi garanti etmiyor, risk düşük) · `DOCUMENTS_METIN.cocuk.
  sekmeBasligi` diğer beş sekme etiketinin (`CHILDREN_METIN.detay.sekmeler`) yanında
  değil (dosya-kapsam disiplini gereği doğru ama tutarsız yer) · `canManageDocuments`
  guard'ı bugün hiçbir gerçek rolde `false` üretmiyor (ölü ama savunmacı dal,
  health.manage/absence.resolve ile aynı aile).
- **Görev 11:** `btrim()` (SQL, yalnız boşluk) ile zod `.trim()` (JS, tüm whitespace)
  arasında kırpma farkı — yalnız tab/newline içeren bir etiket istemcide reddedilirken
  RPC'de geçebilir (Faz 1'den miras, bu görevin kapsamı dışı).

### 9.6 🔒 Kullanıcı adımları

- **İki temada görsel tur ZORUNLU.** Görev 7, 9 ve 10'un uygulayıcılarının ortamında
  tarayıcı YOKTU; görsel doğrulama HİÇ yapılmadı, yalnız kod düzeyinde (token
  kullanımı, simge+ton ikiliği, sr-only metni, 44px dokunma hedefleri) telafi edildi.
  Bakılacaklar:
  - `/documents` matrisinde dört durumun (bekleniyor/teslim_edildi/onaylandi/
    duzeltme_istendi + geciken üst-önceliği) ayırt edilebilirliği.
  - `/settings/evrak` kart yoğunluğu (satır başına çok sayıda kontrol).
  - Çocuk detayı Evraklar sekmesi + mühür rozeti (`MuhurRozet`, eksiksiz belge).
  - Koyu tema kontrastı (yeni token kombinasyonu YOK ama yeni yerleşim VAR).
- **ÜRÜN SORUSU (kullanıcı onayı gerekli):** `bekleniyor` durumu artık nötr gri (eski
  kırmızı çarpı gitti) — "eksik ama gecikmemiş" belge matriste düşük vurguya iniyor;
  yalnız GECİKMİŞ olanlar kırmızı kalıyor. Kullanıcı bu vurgu dengesini onaylamalı
  (Görev 7'nin kontrolör kararıyla bilerek DEĞİŞTİRİLMEDİ, ürün onayı bekliyor).
- **Yayın uyarısı:** v3.0 hukuki metin sürümü prod'a çıktığında TÜM velilerin sağlık
  ve aydınlatma rızası AYNI ANDA "bayat" işaretlenir ve veli portalında yeniden onay
  istenir. Ayrıca bir okul GEÇMİŞTE aşı/RAM taraması yüklediyse, veli güncel metni
  onaylayana kadar okul o taramayı GÖRÜNTÜLEYEMEZ (yalnız yeni yükleme değil, mevcut
  dosyayı açma da kapanır) — bu K-G45-10'un bilinçli ve amaçlanan sonucudur.
  Canlıya çıkış anını okulların personeline önceden haber vermek önerilir.
  Migration Bölüm 2'de mevcut TÜM org'lara geri-dolum uygular (G31 Bölüm 2 kalıbı,
  `for r in select id from organizations loop … upgrade_legal_texts_v3(r.id, v_owner)`,
  `20260904100000_g45_hukuki_metin_v3.sql:242-262`) — ayrı bir elle adım GEREKMEZ,
  yalnız deploy sırasında migration'ın koştuğu doğrulanmalı. (`create_organization_
  with_setup` yolundaki çağrı ayrıca TAZE org'lar içindir, Bölüm 2'nin geri-dolumunun
  YERİNE geçmez.)
  - **📈 Ölçülebilir gözlem alanı:** yayından sonraki ilk günlerde `riza_bayat` 403
    sayısının/support taleplerinin izlenmesi (okul personeli velilere "güncel metni
    onaylayın" demeyi UNUTURSA bu sessizce YIĞILIR).
- **Spec §10.3'ün el ile duman listesi:** katalogda bir belgeyi pasife alıp matristen
  kaybolduğunu görmek · özel eğitim işaretli bir çocukta RAM satırının belirmesi ·
  gecikmiş belge rozeti · veli hesabıyla `evraklar` sayfası (Faz 3'te genişleyecek,
  bugün yalnız Bugün-ekranı KVKK/onaylar kartı) · aşı kartı taraması yüklerken rıza
  yokken `riza_yok` VE rıza bayatken `riza_bayat` · sihirbazla başvuru oluşturma ve
  düzenleme (Faz 3) · iki tema turu.

---

## 10. G45 Faz 3 — Başvuru Sihirbazı, Veli Evrak Yüzeyi, Hatırlatma Bağları (kapanış)

**Tarih:** 2026-09-05. **Dal:** `dev` (dal politikası — feature dalı AÇILMADI; her görev
kendi commit'i, push YOK). **Spec:**
`docs/superpowers/specs/2026-09-03-g45-evrak-takibi-design.md` (bu görevde DÖRT
doğrulanmış hata düzeltildi — §10.1'i bkz.). **Plan:**
`docs/superpowers/plans/2026-09-04-g45-faz3-sihirbaz-veli-hatirlatma.md`. **SDD ilerleme
kaydı (ana kaynak):**
`.superpowers/sdd/2026-09-04-g45-faz3-sihirbaz-veli-hatirlatma/progress.md` (7 ön uçuş
ruling'i P0-P6 + 26 görev-içi ruling [23 Faz 3 görev döngüsünden + 3 final bütün-dal
incelemesinden], toplam **36** [27-29. satırlar 2026-09-05 takip incelemesinde eklendi —
bkz. §10.4]; yerel SDD defteri — repoya dahil değildir
[`.gitignore:14`, G33 standardı], 2026-09-05'te silindi [K-G45-18] — içerik BU BÖLÜMDE
[§10.4] kalıcı olarak durur, kayıp yok). **Kapsam:** yalnız Faz 3 — başvuru
sihirbazı, veli evrak yüzeyi genişlemesi, hatırlatma bağları (zil/dashboard/menü), toplu
tebligat. Bu görev (13) kod/migration'a DOKUNMADI, yalnız doküman senkronu yaptı.

### 10.1 Spec'in dört hatası — düzeltildi, her biri dosyadan doğrulandı

1. **`kura_kilitli` ≠ `gecersiz_durum` (spec §6.5).** Spec'in önceki taslağı "dönem
   kilitliyken sayfa `gecersiz_durum` bilgilendirmesiyle listeye döner" diyordu — bu
   YANLIŞTI. Kanıt: `supabase/migrations/20260829140000_g41_tanim_rpc.sql` — `save_application`
   hem UPDATE dalında (`:1118`) hem CREATE dalında (`:1136-1141`) dönem kilitliyken
   `kura_kilitli` fırlatır; `gecersiz_durum` yalnız `status <> 'pending'` iken atılır
   (`:1121-1123`). Sihirbaz zaten doğru koddu (Görev 8'in dispatch'i bu düzeltmeyi
   BAŞTAN taşımıştı); yalnız spec metni bu görevde düzeltildi.
2. **§12 ↔ E17 çelişkisi.** Spec §12'nin "tebligat modalının veli-iletişim ek sorgusu
   (c) AÇIK kaldı — Faz 3'e devir" satırı, §0.2'nin **E17** kararıyla ("RPC'ye
   TAŞINMAZ") çelişiyordu. E17 daha yeni ve karar niteliğinde (plan
   `2026-09-04-g45-faz2-personel-yuzeyleri.md:95`, `teknik-mimari.md:6550`) — §12
   satırı E17'ye uyacak şekilde düzeltildi, Faz 3 bunu iş kalemi SAYMADI.
3. **§6.6 (ön kayıt belge adımı) zaten Faz 1'de KAPANDI.** `PREREG_DOCUMENT_SLUGS`/
   `PREREG_DOCUMENT_LABELS` grep'i SIFIR sonuç verdi (`097a4b0a`, Faz 1 Görev 11) — bölüm
   "KAPANDI" olarak işaretlendi, tarihî kayıt olarak korundu.
4. **`plan(N)` sayıları bayattı.** Gerçek (dosyadan `grep -n "^select plan("` ile
   doğrulandı): `100_g45_evrak_katalog.sql` → `plan(33)`, `101_g45_uyum.sql` →
   `plan(29)`, `34_child_documents.sql` → `plan(55)`. Yeni `103_g45_faz3.sql` →
   `plan(10)` (Görev 2 `plan(3)` ile açtı → Görev 3 ilk turu `plan(7)`'ye → Görev 3'ün
   ikinci düzeltme turu `plan(10)`'a çıkardı).

### 10.2 Teslim — 20 commit (Görev 13'ün brief'i "18" diyordu, YANLIŞTI — bkz. §10.5)

`git log --oneline eac201de^..c9afcb78` — 20 commit, `eac201de`den `c9afcb78`e:

| Görev | Commit(ler) | Ne getirdi |
|---|---|---|
| 1 | `eac201de` | `PendingCounts.eksik_evrak` istemci tipine eklendi (sunucuda Faz 1'den beri vardı). |
| 2 | `53736a85` | `get_guardian_documents`'a `not_metni` — veli düzeltme notunu görüyor (K-G45-12). |
| 3 | `0534a79d` → `8ec19354` → `3c570bbe` (3 commit) | `children.special_education` çocuk formundan düzenlenebilir; sağlık rızası kapısı **GEÇİŞE** bağlı (K-G45-13) — iki düzeltme turu (Critical: CREATE dalı kapısı yoktu; Important: kapı geçmiş rızasız kayıtları düzenlenemez kılıyordu). |
| 4 | `383fa1b4` | Ortak `BelgeKarti` bileşeni (E26) — üç ekranın tek kaynağı. |
| 5 | `7031d62e` | Velinin salt-okunur evrak sayfası (`/portal/parent/evraklar`, menü etiketi "Belgelerim"). |
| 6 | `3ef6205f` | Hatırlatma bağları: zil, dashboard, veli eylem şeridi (`eksik_evrak`, dört rol dalı). |
| 7 | `ecacc682` | `applicationV2Schema` shared'a taşındı + `fetchApplication` (E19/E20). |
| 8 | `bdb96155` → `fde96faa` (2 commit) | Sihirbaz iskeleti + adım 1-2 (Çocuk, Veli); düzeltme: adım 1'de yazıp ayrılan kullanıcı artık uyarılıyor (`kirli` sinyali). |
| 9 | `7d12e518` → `002d5314` → `7a553f44` (3 commit) | Sihirbaz adım 3 (Kura ve Öncelik, 14 kural — Kural E dahil); iki düzeltme turu (Görev 10 kaskad kopukluğu + otomatik-temizliğin kendi getirdiği gerileme daraltıldı). |
| 10 | `331c2477` → `1a0e6198` (2 commit) | Sihirbaz adım 4 (Onaylar/Özet) + oto-taslak; düzeltme: rıza değerleri (KVKK/foto/sağlık) düzenleme modunda host'a hiç yazılmıyordu (Critical, kapandı). |
| 11 | `3e91940b` → `c9afcb78` (2 commit) | Eski `ApplicationFormDialog` (597 satır) SİLİNDİ, liste sihirbaza bağlandı; kilit kapısı org geneline çekildi; düzeltme: kampüs-kapsamı gerilemesi (yanlış "Aday Kartı" görünürlüğü) + iki bekçisiz alan (KVKK rıza hidrasyonu) kapandı. |
| 12 | `c2e4b6af` → `47378701` (2 commit) | Toplu tebligat (K-G45-11, E34); düzeltme: filtre özetindeki serbest arama teriminin `communication_logs`'a kişi-adı sızdırma riski kapandı. |
| 13 | (bu görev) | Doküman senkronu + kapanış raporu — kod/migration'a DOKUNMADI. |
| final | `ce9ab4d1` | **Final bütün-dal incelemesi: 4 Important + 5 Minor, Critical YOK; tek dalgada kapatıldı.** Important #1 (kayıt sonrası detay önbelleği geçersizlenmiyor — TEK GERÇEK HATA/GERİLEME, kök-invalidate'e çekildi) · #2 (`toWizardValues`'ın beş alanı bekçisiz — ON İKİNCİ sahte-yeşil) · #3 (E1'in host kablosu bekçisiz — ON ÜÇÜNCÜ sahte-yeşil) · #4 (oto-taslak anahtarı §10.4 standardına çekildi) · Minor #5 (Düzenle linki `?period=` taşımıyordu) · #6 (taslak çıkışta silinir) · #7 (beş bayat yorum) · #8 (yanlış eslint iddiası) · #9 (ölü parametreler — silinmez, kullanıcı onayı bekliyor). |
| final-fix-2 | `08444c12` | Minor #6'nın TAM kapanışı: temizlik mantığı `lib/oto-taslak.ts`:`tumTaslaklariSil()`'e taşındı (YAPRAK modül) — artık `features/auth/api.ts`'in `signOut()`'u (sıradan personelin HER çıkışı) VE `hooks/use-organization.tsx`'in destek oturumu kapanışı İKİSİ DE buradan tüketir; önceki hal yalnız destek oturumunda siliniyordu (§10.7). |

### 10.3 Ölçümler (2026-09-05, final bütün-dal inceleme düzeltmesinden SONRA yeniden koşuldu)

İlk teslim (Görev 13, düzeltme ÖNCESİ):

```
$ cd apps/web && npx tsc --noEmit
(çıktı YOK — temiz, exit 0)

$ cd apps/web && npm run lint
> eslint . && eslint ../../packages/shared
(çıktı YOK — temiz)

$ cd apps/web && npx vitest run
 Test Files  281 passed (281)
      Tests  5398 passed (5398)
   Start at  00:05:44
   Duration  93.10s

$ cd apps/web && npm run build && npm run check:bundle
✓ built in 694ms
(yalnız rolldown'ın standart "500 kB üstü chunk" uyarısı — analytics/exceljs/supabase,
 mevcut ve ilgisiz)
  Toplam (ilk yükleme) : 241.78 KB
  Bütçe                : 260.00 KB
[check-bundle-budget] BAŞARILI

$ npx -y supabase@2.116.0 db reset   (proje kökünden)
... (13 G45 migration'ı dahil tüm migration'lar + seed.sql uygulandı, son iki satır
 Faz 3'ün kendi migration'ları: 20260905100000_g45_veli_duzeltme_notu.sql,
 20260905110000_g45_ozel_egitim_riza_kapisi.sql)
{"target":"local","version":"","message":"Reset local database."}

$ npx -y supabase@2.116.0 test db
All tests successful.
Files=107, Tests=5378, 31 wallclock secs
Result: PASS
```

**Final bütün-dal incelemesi (4 Important + 5 Minor, Critical YOK) düzeltme dalgası
SONRASI** (4 yeni vitest testi eklendi — Important #1/#2/#3'ün bekçileri +
Minor #6'nın çıkış-temizliği bekçisi; kod/migration'a HİÇBİR SQL dokunmadı, pgTAP
sayısı DEĞİŞMEDİ):

```
$ cd apps/web && npx tsc --noEmit
(çıktı YOK — temiz, exit 0)

$ cd apps/web && npm run lint
> eslint . && eslint ../../packages/shared
(çıktı YOK — temiz)

$ cd apps/web && npx vitest run
 Test Files  281 passed (281)
      Tests  5402 passed (5402)
   Duration  79.43s

$ cd apps/web && npm run build && npm run check:bundle
✓ built in 767ms
  Toplam (ilk yükleme) : 241.86 KB
  Bütçe                : 260.00 KB
[check-bundle-budget] BAŞARILI

$ npx -y supabase@2.116.0 test db   (proje kökünden — migration DOKUNULMADI, DB reset gerekmedi)
All tests successful.
Files=107, Tests=5378, 11 wallclock secs
Result: PASS
```

vitest 5398→5402 (+4, dört yeni bekçi) · bundle 241.78→241.86 KB (yorum satırları,
davranış DEĞİŞMEDİ) · pgTAP AYNI (107/5378 — kod/migration'a dokunulmadı).

**`final-fix-2` (`08444c12`, Minor #6'nın tam kapanışı) SONRASI** (bizzat koşuldu,
2026-09-05 — HEAD gerçeği):

```
$ cd apps/web && npx tsc --noEmit
(çıktı YOK — temiz, exit 0)

$ cd apps/web && npm run lint
> eslint . && eslint ../../packages/shared
(çıktı YOK — temiz)

$ cd apps/web && npx vitest run
 Test Files  282 passed (282)
      Tests  5404 passed (5404)
   Duration  81.84s

$ cd apps/web && npm run build && npm run check:bundle
✓ built in 851ms
  Toplam (ilk yükleme) : 242.01 KB
  Bütçe                : 260.00 KB
[check-bundle-budget] BAŞARILI
```

vitest 5402→5404 (+2, `signOut()` çıkış-temizliği bekçisi) · bundle 241.86→242.01 KB ·
pgTAP AYNI (107/5378 — fix-2 yalnız `lib/oto-taslak.ts`/`features/auth/api.ts`'e
dokundu, migration YOK).

### 10.4 Kontrolörün TÜM ruling'leri (36 — 7 ön uçuş + 29 görev-içi/takip satırı, `progress.md`'den EKSİKSİZ)

**Ön uçuş ruling'leri (plan onaylanmadan önce, dosya/görev çiftleri taranarak verildi):**

| # | Ne | Gerekçe | Yanlışsa maliyeti |
|---|---|---|---|
| P0 | Worktree AÇILMIYOR, iş doğrudan `dev`'de yürür | CLAUDE.md'nin kalıcı dal politikası (2026-08-20) | Yarım kalmış görev `dev`'i kirletebilir; azaltıcı: her görev kendi commit'i, push YOK |
| P1 | `nav-items.ts`'in veli `EVRAKLAR` öğesi **Görev 5'e** aittir, Görev 6 yalnız DOĞRULAR | Plan iki yerde de anıyor; sahiplik slug+rota+menü+metin birlikte doğduğu için Görev 5'te | Çift ekleme derleme hatası verir ya da menüde iki öğe görünür — gürültülü, sessiz değil |
| P2 | Görev 4 ve Görev 9'un kod bloğu eksikliği KABUL EDİLDİ | İkisinin de kaynağı UYGULAMA SIRASINDA AYAKTA (Görev 4 iki mevcut karttan türetiyor, Görev 9 `ApplicationFormDialog`'un JSX'inden okuyor — silme Görev 11'de); tahmin edilmiş kod bloğu ayakta duran gerçek kaynaktan DAHA KÖTÜ olurdu | Uygulayıcı kaynağı bulamazsa BLOCKED döner, kontrolör yol gösterir |
| P3 | Görev 11'in silme işlemi KONTROLÖR ONAYI YETMEZ, KULLANICIYA sorulacak | CLAUDE.md "dosya/kod bloğu silmeden önce sor"; 652 satırlık (brief'in iddiası — gerçek 597) bir dosya siliniyor | Yok — bir bekleme turu |
| P4 | Planın DÖRT spec düzeltmesi (`kura_kilitli`, E17, §6.6 kapandı, `plan(N)`) BAĞLAYICIDIR | Keşifte KODA BAKILARAK doğrulandı | Uygulayıcı spec'e uyup yanlış hata kodu bekler, testi yanlış yazar |
| P5 | Faz 2'nin "bayat kaynak" kuralı ("kopyala" talimatı taşıyan HER dispatch'e `grep -ln` ile TÜM tanımları bul, EN BÜYÜK damgalıyı taban al, `diff` ile kanıtla) Faz 3'te de yürürlükte | Faz 2'de bu kalıp İKİ KEZ gerçek hasara yol açacaktı | Yok — ek doğrulama adımı |
| P6 | Faz 2'nin "mutasyon önerisi sahte-yeşil olabilir" dersi Faz 3'te de yürürlükte | Faz 2'de planın önerdiği mutasyonlardan bir kısmı sahte-yeşil çıkmıştı (bu sayının GERÇEK değeri §10.6'da düzeltildi — P6'nın kendi "BEŞİ" iddiası bu görevde YANLIŞ bulundu, §10.5) | Yok |

**Görev-içi ruling'ler (29 satır — 23'ü Faz 3 görev döngüsünden [23 satır: biri P3'ün
kapanışı; Görev 8'in iki ruling'i tek satırda birleşik], 3'ü final bütün-dal
incelemesinden, 3'ü 2026-09-05 takip incelemesinden [27. satır bu bölümün kendi
"EKSİKSİZ" iddiasını tamamlayan meta ruling; 28. satır tam süitin yakaladığı ikinci
`use-session` mock eksiği; 29. satır K-G45-17 anahtar biçimi ruling'i]):**

| # | Görev | Ne | Gerekçe | Yanlışsa maliyeti |
|---|---|---|---|---|
| 1 | 2 | Brief'in `select plan(6);` talimatı YANLIŞTI — görev ÜÇ assert yazıyor, `plan(3)` uygulandı (Planın **BİRİNCİ** kusuru) | pgTAP eksik iddiada zaten düşerdi | Yok |
| 2 | 2 | Taban migration seçimi (`20260903200000`, `20260903150000` DEĞİL) KABUL EDİLDİ, inceleyici bağımsız doğruladı | Eski taban seçilseydi I1 düzeltmesinin çocuk-statü filtresi (`status in ('active','on_leave')`) KAYBOLURDU — mezun/ayrılmış çocuğun evrakı veliye açılırdı | Yok — sapma bir yetki gerilemesini önledi |
| 3 | 3 | Brief'in assert numaraları (7-10, `plan(6)`→`plan(10)`) YANLIŞTI — doğrusu `plan(3)`→`plan(7)`, assert 4-7 (Planın **İKİNCİ** kusuru, aynı kök `plan(N)` aritmetiği) | Görev 2 dosyayı `plan(3)` ile açmıştı | Yok |
| 4 | 3 | **PLAN KUSURU** — Görev 3'ün "Files" listesi EKSİKTİ, kapsam `packages/shared/src/children.ts` + `apps/web/src/features/children/api.ts`'e GENİŞLETİLDİ | `upsertChild`'ın `child:{}` nesnesi 7 sabit anahtar taşıyor, passthrough YOK; plandaki dosya listesiyle alan RPC'ye ULAŞAMAZDI — Faz 1'in C1 Critical'ının (kaydedildi sanılan ama kaybolan alan) birebir tekrarı olurdu | Yok — sapma bir Critical sınıfı hatayı önledi |
| 5 | 3 | Kapı "YAZMAYA" değil "GEÇİŞE" bağlanır: `false/yok→true` rıza ister, `true→true`/`→false`/anahtar-yok MUAF, CREATE+true REDDEDİLİR | Kullanıcı kararı "işaretlemek için rıza gerekir"; mevcut işareti KORUMAK yeni bir işleme kararı değildir — yazma kapısı ilgisiz bir alan düzenlemesini (telefon, sınıf) bloklayıp veriyi düzeltilemez kılardı | Geçmişte rızasız işaretlenmiş kayıt rızasız kalır (yeni işaretleme yapılamaz) — alternatifi (yazma kapısı) gerçek kayıtları kilitliyordu |
| 6 | 3 | Kontrolörün verdiği kaynak referansı (`20260903180000:297-299`) YANLIŞTI — gerçek `enroll_application` INSERT'i `:613-621` (Planın/kontrolörün **ÜÇÜNCÜ** kusuru) | Uygulayıcı kendi grep'iyle yakalayıp üç yerde düzeltti | Yok |
| 7 | 3 | Minor#3 talimatı kontrolörün KENDİ geçiş-kapısı kararıyla ÇELİŞİYORDU; uygulayıcının sapması (ham SQL arrange adımı) KABUL EDİLDİ | İnceleyici pgTAP `throws_ok` savepoint davranışını izleyip sızıntı olmadığını doğruladı | Yok — iki assert de gerçek senaryoyu ölçüyor |
| 8 | 4 | Uygulayıcının DÖRT sapması HAKLI bulundu: (a) brief "her durum bir SİMGE alır" diyordu — kaynak kartlarda simge HİÇ YOKTU, icat EDİLMEDİ (Planın **DÖRDÜNCÜ** kusuru); (b) brief "`sonTarih:null` iken satır hiç çizilmez" diyordu — kaynağın gerçek davranışı satırı koşulsuz çizip fallback metin göstermek (Planın **BEŞİNCİ** kusuru); (c) `BelgeKarti` dış sarmalayıcı ÇİZMEZ (iki kaynağın sarmalayıcısı farklı); (d) kontrolörün önerdiği çapraz-mutasyon YANLIŞTI (`documents.test.tsx` `evrak-matrisi.tsx` hücresini ölçüyor, kartı değil) | İnceleyici diff'in bağlam satırlarından bağımsız doğruladı | Yok — dördü de kaynağın gerçeğine uydu |
| 9 | 6 | `features/parent-portal/messages.ts` kapsam genişletmesi KABUL EDİLDİ | Hardcoded string yasağı gereği zorunluydu, repo'nun "her feature kendi metin kopyasını tutar" desenine uygun (emsal `dashboard/messages.ts`) | Yok |
| 10 | 7 | Brief'in "bilinen kurallar" listesi EKSİKTİ — şemada **14 kural** var, **Kural E** (`positionReasonCode==='ozel_egitim'` ⇒ SE + rıza) listede YOKTU (Planın **ALTINCI** kusuru) | Adım 1'i zorunlu kılmak bunu ortaya çıkardı; olmasaydı Görev 9 kuralı hiç bilmeden yazılır, Görev 11'de sessizce kaybolurdu | Yok |
| 11 | 8 | `kirli` yalnız `onNext`'te doğduğu için adım 1'de yazıp ayrılan kullanıcı UYARISIZ veri kaybediyordu — DÜZELTİLDİ (adım kendi `isDirty`'sini host'a bildirir) | `/settings/school` emsali aynı senaryoda uyarır; dört adımlık form kayıp maliyetini büyütür | Bir prop + bir efekt fazladan; davranış riski yok |
| 12 | 8 | Dialogun üç senkron efektinden İKİSİ `specialEducation`'a (adım 1) YAZIYOR — **KOD DEĞİŞMEZ** ama Görev 10'a BAĞLAYICI koşul taşındı: gönderim öncesi host'ta tam `applicationV2Schema.safeParse` koşulacak, E3 kuralı adım GEÇİŞİNE değil `consentHealthData` DEĞERİNE bağlanacak | Dar adım şemaları `superRefine` çapraz kurallarını taşımıyor | İstemci uyarısı olmadan sunucunun CHECK'inden ham hata |
| 13 | 8 | Sihirbazın kilit sorgusu `locationId` taşımıyor — SİHİRBAZ DOĞRU TARAF, RPC'nin `kura_kilitli` kontrolü org geneli; Görev 11'e liste sayfasının da org geneline çekilmesi notu düşüldü | `20260829140000_g41_tanim_rpc.sql:1115-1118` `location_id` yüklemi yok | Çok kampüslü okulda liste "Başvuru Ekle"yi etkin gösterir, sihirbaz anında geri atar — kafa karıştırıcı ama veri riski yok |
| 14 | 9 | E2 (konum→gerekçe temizliği) SAPMASI ONAYLANDI — brief "host'ta" diyordu, gerçekte adım bileşeninde KALDI | Host `onNext`'ten önce adım 3 değerlerini GÖREMİYOR; `form.handleSubmit` zod'u önce koşuyor, bayat gizli alanı düşürüyor; `form.reset`/`key` E21'in TERSİNE giderdi | Adım 3 mantığı iki yere bölünür — kaskad yardımcısı riski kapatıyor |
| 15 | 9 | E2 kaskadı KOPUK, Görev 10 çarpışması GERÇEK — `konumDegisimTemizligi` saf yardımcısı çıkarıldı (adım 3 efekti VE Görev 10 host E3'ü aynı kaynağı çağırır) + `handleSubmit(onValid,onInvalid)` ile render edilmeyen alana düşen hata görünür kılındı | Adım 3 unmount olunca kaskad kopuyor, kullanıcı adım 3'e dönünce İleri sessizce ölüyordu (C1 düşüyor, hata görünmez) | Kullanıcı düzeltemeyeceği bir duvara toslar |
| 16 | 9 | "Bayat DB satırı" gerekçesi DÜZELTİLDİ — böyle bir yol YOK, CHECK'ler (`20260829100000:91,120`) tutarsız şekli DB'de imkânsız kılıyor | Durum yalnız Görev 10'un E3'ü üzerinden (istemci durumu) düşülüyor | Yok |
| 17 | 9 | `positionNote` boş bırakılınca RHF `''` yazması KAPSAM DIŞI bırakıldı (Görev 9 gerilemesi değil, dialogda da AYNI) | Görev 10'a normalizasyon notu taşındı | Yok |
| 18 | 9 | Otomatik temizlik (`onInvalid`) DARALTILDI, geri alınmadı — `gizliReason`/`gizliOverride` ayrı bayraklar, yalnız gizli VE hatalı alan temizlenir | `konumDegisimTemizligi` "konum DEĞİŞİRSE" sorusunu yanıtlar, `onInvalid`'de konum değişmedi; iki niyet aynı fonksiyona binince fazla temizlik doğmuştu (görünür `yas_disi` gerekçesi siliniyordu) | Kullanıcı gizli alanı düzeltemeyip kilitli kalır — yeni bekçi testi bunu tutar |
| 19 | 10 | `note` ADIM 3'E EKLENİR — sessiz veri kaybı YOK ama İŞLEV KAYBI var, Görev 11 dialogu silince `applications.note` erişilemez olurdu | Dialogun sıralaması `priorityFlags→note→(ayrı blok) Kura Konumu`; adım 3 zaten Bölüm 2'nin ardında | Yanlış adımda bir Textarea durur |
| 20 | 11 | Öksüz i18n anahtarları (`messages.ts:187` `aciklamaKapali`, `:223` `seKilitliOzelEgitim`) SİLİNMEZ | CLAUDE.md "silmeden önce sor" — Faz 3 kapanışında kullanıcıya sorulacak (§10.7) | Yok |
| 21 | 11 | Commit amend EDİLMEZ — gövde "652 satır" diyor, dosya 597'ydi (brief'ten kopya); düzeltme kapanış raporunda yapılır | Amend tarihsel kaydı bozar | Yok |
| 22 | 12 | KVKK — `targetSummary`'den SERBEST ARAMA TERİMİ ÇIKARILIR, filtre özeti KALIR | `filterDocumentRows` aramayı çocuk/veli adı üzerinden eşliyor, `communication_logs.target_summary`'ye kişi adı APPEND-ONLY yazılıyordu — tek kişisel-veri taşıyıcısı | Denetim izinde arama terimi görünmez — kişisel veri sızıntısından ucuz |
| 23 | (P3 kapanışı, Görev 11) | ✅ KULLANICI ONAYI ALINDI (2026-09-04) — "Sil, onaylıyorum"; `application-form-dialog.tsx` silindi, sevk Görev 12'nin commit'i düştükten SONRA (iki uygulayıcı asla paralel commit atmaz) | P3'ün gerektirdiği onay kapısı | — |
| 24 | (final bütün-dal incelemesi) | Oto-taslak anahtarı **KOD DOKÜMANA UYDURULUR** — `draft:${orgId}:basvuru:${applicationId ?? 'yeni'}` (§10.4 standardı) | §10.4 tek doğru kaynakta ilan edilmiş standart; üç doküman (teknik-mimari.md/plan/spec) zaten o biçimi yazıyordu; hiçbir şey yayınlanmadığından (push yok) öksüz kalacak taslak YOKTU | Yok — yalnız test sabitleri değişti |
| 25 | (final bütün-dal incelemesi) | Taslak **KULLANICI ÇIKIŞINDA/org değişiminde de SİLİNİR** (`lib/oto-taslak.ts`'in `tumTaslaklariSil()`'i `draft:` önekli TÜM anahtarları tarar, başka anahtarlara dokunmaz; hem `features/auth/api.ts`'in `signOut()`'u [her çıkış, final-fix-2] hem `hooks/use-organization.tsx`'in destek oturumu kapanışı buradan tüketir) | Taslak KVKK md.6 (`specialEducation`) dahil kişisel alanlar taşıyor ve yalnız kayıt/vazgeç/24 sa TTL'de siliniyordu — paylaşılan bir okul bilgisayarında personel A çıkıp B girince B'ye A'nın taslağı teklif ediliyordu; emsal `giris-rolleri.ts:157` (`silHatirlananEposta`) | Kullanıcı çıkış yapınca taslağını kaybeder — kayıt uyarısı zaten var, kabul edilebilir |
| 26 | (final bütün-dal incelemesi) | Ölü `fetchPeriodLockStatus`'un `locationId?` ve `lotteryKeys.lock`'un `kampus?` parametreleri **SİLİNMEZ**, yalnız açıklayıcı yorum düşülür | Sıfır çağıranlı (Görev 11'in org-geneli kararı gereği) ama silme kullanıcı onayı gerektirir (CLAUDE.md "kod bloğu silmeden önce sor") | Yok — bekleyen bir kullanıcı sorusu |
| 27 | (takip kararları, 2026-09-05) | Bu bölümün (§10.4) "EKSİKSİZ" iddiası `progress.md:684`'teki meta ruling'i (kalıntılar TEK docs commit'inde kapatılır — davranış değişmiyor, `teknik-mimari.md` "tek doğru kaynak" kendi kapanış raporuyla çelişmeden bırakılamaz, Faz 2 dersi) tabloda EKSİK bırakıyordu | Eleştirmen (K-G45-15..18 takip incelemesi) yakaladı | Yok — yalnız sayaç düzeltmesi (33→34), davranış etkisi YOK |
| 28 | (takip kararları, 2026-09-05) | K1 (K-G45-17) commit'i `ee50cbcc` yalnız `lottery-application-sihirbaz.test.tsx`'e `use-session` mock'u eklemişti; `tests/features/hukuki-metin.test.tsx`'in §D bloğu da (E35) AYNI `BasvuruSihirbaziPage`'i mount ettiğinden tam süit koşulunca kırmızı çıktı — mock oraya da eklendi (commit `1195cb28`) | Yalnız iki dosyanın brief'te anılması ("80 test kırılır" uyarısı) `BasvuruSihirbazi`'ı mount eden ÜÇÜNCÜ bir dosyayı (E35'in kendisi) örtük bıraktı; tam süit (`npx vitest run`, dosya-filtresiz) koşulmasaydı bu kırık gözden kaçardı | Yok — süit koşulmadan commit YOKTU zaten, davranış etkisi YOK |
| 29 | (takip kararları, 2026-09-05) | **K-G45-17 anahtar biçimi ruling'i** (`progress.md:703-706`) bu tabloda satır ALMAMIŞTI: `draft:{orgId}:{uid}:{ekran}:{anahtar}` — `draft:{orgId}` başı korunur (kiracı-önce ilkesi; `lib/oto-taslak.ts` prefiks sözleşmesi bozulmaz), uid orgId'den SONRA gelir; ÜRÜN GENELİ standart değişikliğidir (§10.4) — yarın günlük rapor da böyle doğar, gerekçe her form için AYNI (paylaşılan bilgisayar, kişisel veri) | Üç mercekli inceleme (Minor 6) yakaladı — §10.4'ün kendi "EKSİKSİZ" iddiası bu satır eksikken de tutarsızdı | Eski biçimdeki taslaklar erişilemez olur ama ilk `signOut` prefiks süpürmesi temizler — kabul edilmiş, yanlışsa maliyeti bir kez taslak kaybı |

### 10.5 Planın kusurları — ampirik yakalananlar (numaralı seri BİRİNCİ-ALTINCI, ek iki numarasız)

Bu fazda planın (kontrolörün yazdığı görev brief'lerinin) **altı numaralı kusuru** + **iki
numarasız ama gerçek kusur** ampirik olarak yakalandı — hiçbiri prod'a sızmadı:

1. **BİRİNCİ** (Görev 2) — brief `select plan(6);` diyordu, gerçek görev üç assert yazıyordu.
2. **İKİNCİ** (Görev 3) — brief assert numaralarını (7-10) ve `plan(6)→plan(10)`'u yanlış
   veriyordu; doğrusu `plan(3)→plan(7)`, assert 4-7 (aynı kök: Görev 2'nin `plan(3)`
   ile açtığını hesaba katmamak).
3. **ÜÇÜNCÜ** (Görev 3, kontrolörün kendi kusuru) — verilen kaynak referansı
   (`20260903180000:297-299`) yanlıştı, gerçek `enroll_application` INSERT'i `:613-621`'de.
4-5. **DÖRDÜNCÜ ve BEŞİNCİ** (Görev 4) — brief kaynak kartlarda OLMAYAN bir simge kuralı
   icat etmişti ("her durum bir simge alır") ve `sonTarih:null` durumunda satırın
   gizleneceğini (hiç çizilmeyeceğini) iddia etmişti; kaynağın gerçek davranışı ikisi de
   DEĞİLDİ.
6. **ALTINCI** (Görev 7) — brief'in "bilinen kurallar" listesi 14 kuraldan birini
   (Kural E, `ozel_egitim` gerekçe kodu ⇒ SE+rıza) atlıyordu.

**Ek, numarasız ama gerçek:**
- (Görev 9) Brief E2'nin (konum→gerekçe temizliği) host'ta yazılmasını söylüyordu — bu
  YANLIŞTI, host `onNext`'ten önce adım 3 değerlerini göremediğinden E2 adım
  bileşiminde kalmak ZORUNDAYDI (§10.4 madde 14).
- **(Görev 13, bu görev) Bu kapanış raporunun kendi brief'i "18 commit" diyordu —
  YANLIŞTI, gerçek sayı `git log --oneline eac201de^..c9afcb78` ile doğrulanan
  **20**'dir** (§10.2). Faz 2'nin "sayı ilerleme kaydından kopyalanıp dosya
  okunmadan yazıldı" hatasının tam bir tekrarı olurdu — bu görev SAYMADAN yazmadı.
- **(Görev 13, bu görev) Brief'in "Faz 2'de beş sahte-yeşil" iddiası (P6, ledger
  satır 106) da YANLIŞ bulundu** — `docs/audit/45-evrak-takibi.md` §9.4'ün kendi
  itemize listesi (madde 3-4, 5, 6 = Görev 4B/5/7/2, DÖRT adet) ve kapanış paragrafının
  "Görev 2/4B/5/7 dördü de" ifadesi Faz 2'nin **DÖRT** sahte-yeşil ürettiğini kanıtlıyor
  — düzeltme §10.6'da.

### 10.6 Sahte-yeşil sayacı

Bu fazda ampirik yakalanan sahte-yeşil testler ledger'da numaralı (ALTINCI…ON ÜÇÜNCÜ) —
bu numaralar G45'in **tüm serisi boyunca kümülatif**: Faz 1 bir tane (Görev 11'in
`get_prereg_form` mock-donması bulgusu, ayrı ordinal verilmemiş ama "sahte yeşilin en
pahalı biçimi" olarak kayıtlı, §2/§5), **Faz 2 DÖRT tane** (§9.4 madde 3-4/5/6 — Görev
4B/5/7/2; brief'in ön uçuş notundaki "BEŞ" iddiası bu görevde YANLIŞ bulundu, §10.5),
**Faz 3 SEKİZ tane** (aşağıda, altısı görev döngüsünde + final bütün-dal incelemesinde
İKİ DAHA — Important #2/#3) — seri toplamı **13**.

Faz 3'ün sekizi (ilk altısı görev döngüsünde, son ikisi final bütün-dal incelemesinde):

1. **(#6, Görev 3)** Uygulayıcının KENDİ ilk mutasyon testi mock sınırının ARKASINDAKİ
   katmanı hedefliyordu (yanlış katman ölçülüyordu); uygulayıcı kendisi buldu, doğru
   katmana taşıdı.
2. **(#7, Görev 9)** İnceleyicinin bağımsız beş mutasyon koşumu sırasında, brief'in
   atladığı GERÇEK bir sahte-yeşil daha bulundu (aynı fix turunda kapandı).
3. **(#8, Görev 10)** "Payload BİREBİR aynı" testi `objectContaining` kullanıyordu ve
   `note`/`gender`/`guardianEmail` listede YOKTU — üçünü bozunca 69/69 test YEŞİL kaldı.
4. **(#9, Görev 10)** Adım 4'ün `onKirliDegisti` efekti TAMAMEN kaldırılınca 69/69 test
   YEŞİL kaldı (Görev 8 Bulgu 1'in adım 4 için yeniden açılmış hâli).
5. **(#10, ONUNCU, Görev 12)** `targetSummary` iddiasının tek testi filtre UYGULAMADAN
   koşuyordu (beklenen değer `filtreOzeti.yok` fallback'i); özeti tamamen görmezden
   gelen mutasyonda 281 dosya/5400 test YEŞİL kaldı.
6. **(#11, ON BİRİNCİ, Görev 11)** Düzenleme modunda KVKK rıza hidrasyonu (`routes/
   lottery/basvuru-sihirbazi.tsx:69-72`) TAMAMEN bekçisiz kalmıştı — silinen test #6
   tek bekçiydi, iddia edilen karşılıklar yetmiyordu; üç satır sabite bağlanınca 281
   dosya/5396 test TAMAMI YEŞİL kaldı. Senaryo: personel bir başvuruyu yalnız telefon
   düzeltmek için açıp kaydediyor → kâğıt formla alınmış rızalar sessizce siliniyordu.
   Bu üç satırın hidrasyonu bağlanınca (`consentKvkkAydinlatma`/`consentPhoto`/
   `consentChannel`) TOPLAM 20 alanın YALNIZ ÜÇÜ bağlanmış oldu — kalan ON YEDİ alan
   (`toWizardValues`'ın geri kalanı) bu turda DENETLENMEMİŞTİ; final inceleme bunların
   BEŞİNİ daha (aşağıda #7) bekçisiz buldu.
7. **(#12, ON İKİNCİ, final bütün-dal incelemesi)** `toWizardValues`'ın BEŞ alanı
   (`positionNote`/`ageGroupKeyOverride`/`specialEducation`/`preferredClassIds`/
   `gender`) bekçisiz kalmıştı — beşi aynı anda sabite çevrilince 282/5399 test YEŞİL
   kaldı. Senaryo: RAM raporlu bir çocuğun başvurusu yalnız telefon için açılıp
   kaydedilince `specialEducation` sessizce false'a dönüyordu — RAM belgesi hiç
   istenmiyordu.
8. **(#13, ON ÜÇÜNCÜ, final bütün-dal incelemesi)** E1'in (`applyKuraOncelikE1`) HOST
   KABLOSU bekçisizdi — saf fonksiyon test ediliyordu, `setDeger((onceki) =>
   applyKuraOncelikE1(onceki, values))` bağlantısının KENDİSİ değil; kablo kesilince
   282/5399 test YEŞİL kaldı (E3'ün kablosu üç testle korunuyordu, E1 aynı özeni
   almamıştı).

### 10.7 Kapsam dışı / devirler

- `positionNote` boş bırakılınca RHF `''` yazıyor (`null` değil), İKİ TARAFTA da vardı
  (dialogda da AYNIydı) — gerileme DEĞİL, DB'ye `''` gidebiliyor.
- Taslak yalnız host'un ONAYLANMIŞ (`onNext` ile biriken) verisini yazar, aktif adımın
  canlı tuşları taslağa girmez (Minor, `beforeunload`/`KaydedilmemisUyari` hafifletici).
- `RouterProvider` altında mock-içi `expect()` yutulması (`window.print` mock'unun
  React Router hata sınırınca yutulması) — `documents.test.tsx` ve
  `print-alanlari.test.tsx`'in KAPSAM DIŞI testlerinde hâlâ var (Görev 12 KENDİ
  testlerinde bunu yan-kanal değişkenleriyle kapattı, kapsam dışı testler dokunulmadı).
- Adım 3'ün `onBack`'i `applyKuraOncelikE1` uygulamıyor — zararsız, adım 4'e tek giriş
  `onNext` olduğundan gönderime E1'siz durum ulaşmıyor.
- Payload testinde `gender: undefined` beklentisi vitest'in gevşek nesne eşitliği
  yüzünden anahtarın tamamen düşmesini YAKALAMAZ (değer zaten `undefined`, ürün farkı
  yok).
- Öksüz iki i18n anahtarı — `messages.ts:187` `aciklamaKapali` ve `:223`
  `seKilitliOzelEgitim` (E22'nin artığı) — **KAPANDI K-G45-15** (2026-09-05 takip kararı,
  commit `51fc27e4`); grep kanıtlı sıfır tüketici, üçüncü satır (sihirbaz yorumu) da
  düzeltildi (§10.4 madde 20'nin bekleyen kararı ARTIK kapalı).
- Görev 11 commit gövdesi "652 satır" diyor, dosya 597'ydi (brief'ten kopya) — bu
  raporda düzeltildi (§10.2, §10.5).
- **Flake → G47 görev kartına taşındı (2026-09-05 takip kararı):**
  `tests/routes/lottery-applications.test.tsx` — hem `sinifTalebi.bos` (Görev 12; kendi
  notu: "Faz 2'den beri ikinci kez") hem Aile Grubu dialogu (Görev 11'in soğuk
  koşumunda, bu commit'in HİÇ dokunmadığı describe) yük altında birer kez düştü; temiz
  ağaçta/tam süitte hep yeşil. Faz 2'de de İKİ KEZ görülmüştü (Görev 9/Görev 11, §9.5) —
  artık tek seferlik değil. Kök neden bu takip incelemesinde zamanlama aritmetiğiyle
  doğrulandı (`createQueryClient` `retry:1` + TanStack ilk retry gecikmesi 1000 ms +
  RTL `asyncUtilTimeout` varsayılanı da 1000 ms, ezen `configure()` yok) — eski
  `useFakeTimers` hipotezi (plan) YANLIŞLANDI. Kullanıcı kararı: test dosyasına bu
  seride DOKUNULMADI, ayrı iş olarak `docs/gorev-kartlari/G47-lottery-applications-
  flake.md` açıldı.
- **G47 KAPANDI (2026-09-05, ayrı oturum):** yukarıdaki kök-neden çıkarımı ölçümle
  incelendi — yarış GERÇEK ama "kenar payı sıfıra yakın" aritmetiği YANLIŞ çıktı (gerçek
  pay 6/6 koşuda pozitif, +14.8..+33.3 ms; düşme koşulu pay kadar tek bir olay-döngüsü
  duraklamasıdır [ölçülen bantta ~15-33 ms; tipik ~24 ms]). Kullanıcı kararı Seçenek B: üç çıplak `await`'e (satır numaraları
  timeout-ekleme değişikliği ÖNCESİ `:834`/`:985`/`:1038`; sonraki konumlar her
  düzenlemede kayar, kalıcı referans test adıdır — "getEntryCard 'yetkisiz'…",
  "fetchFamilyGroup hata verirse…", "fetchClassRequests hata verirse…")
  `{ timeout: 3000 }` eklenir, kod ve doküman değişiklikleri aynı commit'te. Tam ölçüm ve
  gerekçe `docs/audit/47-lottery-applications-flake.md`'de, karar `docs/gorev-kartlari/G47-
  lottery-applications-flake.md`'de, `teknik-mimari.md` §19 (2026-09-05, G47 satırı).
  **Takip kalemleri de kapandı (2026-09-05, ayrı oturum):** Seçenek A (dosya-yerel
  `retry:false`, commit `ea0e157dab6177f4da60c11d9a89e14f69923cf8`), `vite.config.ts`
  `testTimeout` 10 s (commit `0de85c23c387a094cb560fae727132748dc7d21b`) ve CI vitest JSON
  raporu/artifact (commit `3a1ebad66fde590d758e3a550fb97e43928c6f17`) — ayrıntı
  `docs/gorev-kartlari/G47-lottery-applications-flake.md` "Takip" bölümü ve
  `docs/audit/47-lottery-applications-flake.md` §5/§6.
- Bundle: `check:bundle` gzip ilk yükleme 241.78/260 YEŞİL; ham entry 315.73 kB (bu bir
  sorun DEĞİL, 260 bütçesi gzip'tir — Görev 10 incelemesinin "315 kB > 260" uyarısı
  YANLIŞ OKUMAYDI, Görev 11'de düzeltildi).
- `activeLotteryQuery` HÂLÂ kampüs kapsamlı ama `locked` artık org geneli — aynı sayfada
  iki farklı kapsam yaşıyor (bilinçli, RPC öyle).
- `btrim()` (SQL, yalnız boşluk) ile zod `.trim()` (JS, tüm whitespace) arasındaki
  kırpma farkı Faz 1'den miras, bu fazın kapsamı dışı.
- **(final bütün-dal incelemesi)** BEŞ bayat yorum düzeltildi — hepsi silinen
  `application-form-dialog.tsx`'i (Görev 11) hâlâ AYAKTAYMIŞ ya da başka bir dosyayı
  yanlış tarif ediyordu: `features/privacy/components/hukuki-metin-modal.tsx:14-15` ve
  `features/privacy/messages.ts:180` (envanter üç çağıran değil BEŞ — child-form.tsx +
  health-card.tsx + lottery/sihirbaz-adimlari.tsx + parent-portal/riza-ozeti.tsx +
  hukuki-metin-duzenleyici.tsx, `grep`le doğrulandı) · `features/lottery/api.ts:461`
  (çapraz-alan kuralı artık `packages/shared/src/lottery.ts`'in `refinePositionRules`'ında)
  · `routes/router.tsx:133-135` (dialog silindi, her iki rota artık listeden linkli) ·
  `features/parent-portal/rotalar.ts:3` ("10 çocuk rotası" → 11, `evraklar` eklendi).
- **(final bütün-dal incelemesi)** Ölü `fetchPeriodLockStatus`'un `locationId?` ve
  `lotteryKeys.lock`'un `kampus?` parametreleri (Görev 11'in org-geneli kararı gereği
  sıfır çağıranlı) o an SİLİNMEDİ — yalnız açıklayıcı yorum düşülmüştü; **KAPANDI K-G45-16**
  (2026-09-05 takip kararı, commit `0ab6fed8`) — kullanıcı onayı alındı, ikisi de silindi,
  üç bağlı test bloğu da kaldırıldı (§10.8).
- **(final bütün-dal incelemesi, Important #1'in gerileme MEKANİZMASI)** Eski
  `ApplicationFormDialog` başvuru verisini HER ZAMAN liste satırından (`applicationsAll`
  önbelleği) alıyordu — ayrı bir "tek başvuru" sorgusu YOKTU, bu yüzden bir önbellek
  önek-uyuşmazlığı MÜMKÜN DEĞİLDİ. Görev 8'in ayrı `fetchApplication` detay sorgusu +
  Görev 11'in linkleri (dialog yerine tam sayfa rota) bu yolu İLK KEZ açtı — hiçbir
  görev-içi inceleme bunu göremezdi, yalnız bütün-dal (uçtan uca) bir inceleme
  yakalayabilirdi.
- **(final bütün-dal incelemesi, Minor #6 — final-fix-2 ile TAMAMLANDI)** İlk turda
  oto-taslak YALNIZ destek oturumu (platform admin'in sanal üyeliği) kapanışında
  siliniyordu (`use-organization.tsx`) — sıradan personelin GERÇEK çıkışı
  (`features/auth/api.ts`:`signOut()`) bu temizliği HİÇ TETİKLEMİYORDU: paylaşılan bir
  okul bilgisayarında personel A çıkıp B girince B'ye A'nın taslağı hâlâ teklif
  ediliyordu. final-fix-2 (kontrolör kararı) mantığı `lib/oto-taslak.ts`:
  `tumTaslaklariSil()`'e taşıdı (YAPRAK modül, `features/` ithal etmez) — artık HER
  `signOut()` çağrısında VE destek oturumu kapanışında koşulsuz çalışır. Tarayıcıda 24
  saat boyunca (rıza DIŞINDA) duran kişisel alanlar: çocuğun adı/soyadı/doğum
  tarihi/cinsiyeti, velinin adı/telefonu/e-postası, kura notu (`positionNote`/`note`),
  `specialEducation` (KVKK md.6 özel nitelikli veri), öncelik bayrakları, sınıf
  tercihleri. Anahtara `auth.uid()` eklenmesi (§10.4 biçimini bozar) 🔒 kullanıcı sorusu
  olarak kalır (§10.8).
- Final yeniden inceleme: merge-hazır EVET; üç doküman kalıntısı + bir bekçi boşluğu bu
  commit'te kapatıldı.

### 10.8 🔒 Kullanıcı adımları

- **İki temada görsel tur — Faz 2'den DEVREDEN borçla birlikte, main'e çıkış ÖN
  KOŞULU.** Birikmiş liste: `/documents` (Faz 2) · `/settings/evrak` (Faz 2) · çocuk
  detayı Evraklar sekmesi (Faz 2) · **sihirbazın dört adımı** (yeni + düzenleme,
  Görev 7/9/10 tarayıcısız ortamda çalıştı, hiç görülmedi) · **veli evrak sayfası**
  (`/portal/parent/evraklar`, "Belgelerim") · **veli "Bugün" şeridinin dördüncü kartlı
  ızgarası** · **`/documents` toplu tebligat düğmesi + yazdırma çıktısı**.
- **v3.0 hukuki metin yayın uyarısı** (Faz 2'den devam) — tüm velilerin sağlık/aydınlatma
  rızası aynı anda "bayat" işaretlenecek, geçmiş tarama görüntülenemeyecek.
- **Spec §10.3'ün el ile duman listesi** (genişledi) — katalogda bir belgeyi pasife alıp
  matristen kaybolduğunu görmek · özel eğitim işaretli çocukta RAM satırının belirmesi ·
  gecikmiş belge rozeti · veli hesabıyla `evraklar` sayfası (ARTIK TAM YÜZEY) · aşı
  kartı taraması yüklerken `riza_yok`/`riza_bayat` · **sihirbazla başvuru oluşturma ve
  düzenleme** · **toplu tebligat düğmesi** · iki tema turu.
- **Öksüz iki i18n anahtarının silinip silinmeyeceği** — `messages.ts:187`
  `aciklamaKapali` ve `:223` `seKilitliOzelEgitim` (E22'nin artığı). **KAPANDI K-G45-15**
  (2026-09-05 takip kararı — "sil"; commit `51fc27e4`).
- **(final bütün-dal incelemesi) Ölü iki parametrenin silinip silinmeyeceği** —
  `fetchPeriodLockStatus`'un `locationId?` ve `lotteryKeys.lock`'un `kampus?` — Görev
  11'in org-geneli kararı gereği sıfır çağıranlı. **KAPANDI K-G45-16** (2026-09-05
  takip kararı — "sil"; commit `0ab6fed8`) — silinen kod için satır numarası ARTIK
  YAZILMAZ (bu satırın ÖNCEKİ sürümü "gerçek satır" diye `api.ts:408`/`:105-108`
  yazmıştı; bunlar SİLME ÖNCESİ [`9a6de9c5`] konumlardı, kendisi de bayattı —
  kontrolör kararı Important 2, seri hatanın ÜÇÜNCÜ tekrarı). Üç bağlı
  test bloğu da kaldırıldı.
- **(final bütün-dal incelemesi) Oto-taslak anahtarına `auth.uid()` eklenip
  eklenmeyeceği** — o an `draft:{orgId}:basvuru:{applicationId ?? 'yeni'}` §10.4
  standardını AYNEN izliyordu; kullanıcı bazlı ayrım eklemek standardın biçimini
  DEĞİŞTİRİR. **KAPANDI K-G45-17** (2026-09-05 takip kararı — standart BİLİNÇLİ
  değişti: `draft:{orgId}:{uid}:{ekran}:{anahtar}`, uid orgId'den SONRA ekran'dan ÖNCE;
  gerekçe paylaşılan okul bilgisayarında kişisel veri KVKK md.6 sızıntısı; commit
  `ee50cbcc`, `teknik-mimari.md` §10.4 AYNI commit'te güncellendi).
- **`bekleniyor` nötr-gri ürün sorusu** (Faz 2'den devam) — **K-G45-14 ile ZATEN
  KAPANMIŞTI** (Faz 3 planlama onayı, `bekleniyor` nötr gri KALIYOR — yalnız GECİKMİŞ
  kırmızı); bu madde burada "hâlâ yanıtlanmadı" diye YANLIŞ taşınmıştı (kendisiyle
  çelişen bayat kayıt, `teknik-mimari.md:6644`'te de aynı hataya rastlandı ve orada da
  düzeltildi) — kullanıcı 2026-09-05 takibinde kararı YENİDEN TEYİT ETTİ, kalıcıdır.
