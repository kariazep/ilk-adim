# G59 · Evrak Modülü Devirleri (Faz 4'ün G45 kalıntıları) — Uygulama Planı

> **Ajan çalışanlar için:** Bu plan `fable-opus-sonnet` iş akışıyla (CLAUDE.md Orkestrasyon)
> dalga dalga koşulur. Her dalga tek bir Workflow çağrısıdır: Opus böler → Sonnet-A ‖ Sonnet-B
> yazar → Opus denetler. Adımlar `- [ ]` kutucuklarıyla izlenir. SDD skill'inin kendi ajan
> dağıtımı KULLANILMAZ. Dalga C yalnız Fable'ın doğrulama turudur (kod yazılmaz).

**Amaç:** Yol haritası Faz 4'ün G59 yarısını (madde 4.1–4.5) kapatmak. Keşifte 4.1, 4.2, 4.3 ve
4.5'in üç alt kalemi G45 Faz 2/3'te ZATEN kapanmış çıktı (aşağıda kanıt tablosu). Bugün hâlâ açık
olan üç iş: **(4.4)** `get_document_compliance` performans ölçümü + ekran matrisine istemci
tarafı sayfalama · **(4.5)** `child_documents.is_submitted` kolonunun düşürülmesi ·
**(4.1'in 🔒 kalıntısı)** `/documents` ekranının iki temada görsel turu (Faz 2 tarayıcısız ortamda
koşmuştu; `teknik-mimari.md` §19 2026-09-04 satırı bunu açık bırakmıştı).

**G46 bu plana GİRMEZ.** Yol haritası "G46 brainstorming → spec → writing-plans ile başlar" der;
kart üç ürün kararı ister (şablon saklama yeri · PDF üretim yeri · aidat tablosu bağı). G59
kapanınca ayrı bir brainstorming oturumuyla açılır.

**Mimari:** Tek migration (`set_child_document` gövdesi `is_submitted`siz yeniden yazılır, kolon
düşürülür). RPC sözleşmesi DEĞİŞMEZ (`get_document_compliance` aynen; ölçüm eşiği sağlanırsa
sayfalama SQL'e taşınmaz — E19). İstemci sayfalaması `features/documents` içinde "birikimli
liste" kalıbıyla (repo emsali `erisim-kayitlari.tsx`) — yeni `ui/` bileşeni YOK, yeni bağımlılık
YOK, yeni RPC YOK, yeni Edge Function YOK.

**Teknoloji:** React 19 + TanStack Query + Radix/cva `components/ui/` · PostgreSQL/PL-pgSQL +
pgTAP · Vitest + Testing Library · Playwright MCP (yalnız Dalga C görsel tur).

**Spec:** `docs/superpowers/plans/2026-09-09-kalan-isler-yol-haritasi.md` §"Faz 4 — G59"
(görev tablosu 4.1–4.5) + `docs/superpowers/specs/2026-09-03-g45-evrak-takibi-design.md`
§6.1/§7/§12 + `docs/audit/45-evrak-takibi.md` §5/§9.5/§10.7 (devir listeleri).

## Küresel kısıtlar (spec + CLAUDE.md, her görev için örtük)

- Yeni migration damgası `20260910100000`'dan BÜYÜK. Bu planda ayrılan tek damga:
  `20260911100000` (Görev B1). Dizindeki EN BÜYÜK damga bugün `20260910100000_g58_child_view_kaldir.sql`.
- Fonksiyon yaratan/yeniden tanımlayan HER migration üçlü revoke yazar:
  `revoke all on function public.set_child_document(jsonb) from public, anon, authenticated;` +
  `grant execute … to authenticated, service_role;` (`20260903120000:173-174` BİREBİR).
- `create or replace function` imza DEĞİŞTİRMEZ (`set_child_document(p jsonb)` aynen kalır; OVERLOAD yasağı G43).
- **`NOT IN (select …)` YASAK** — `migration-not-in-guard.test.ts` `20260908100000`'dan sonraki her
  migration'ı tarar. `set_child_document` v2 gövdesinin `:132` satırı `not in (select
  public.current_teacher_child_ids())` içerir; yeni migration bunu `not exists` biçimine çevirmek
  ZORUNDADIR (G57 kalıbı `20260909100000_g57_log_data_export_not_exists.sql:56-62`).
- `driver_documents.is_submitted` (şoför belgeleri, G21) BU PLANIN KAPSAMI DIŞINDADIR — `55_driver_rpc.sql`,
  `20260813*_g21_*.sql`, `features/drivers/*`, `manage-driver-documents` DOKUNULMAZ.
- Arayüz metni yalnız katalogdan (`DOCUMENTS_METIN`); ham `<button>`/`<input>` yok; ham hex/`dark:` yok;
  `components/ui/` altına yeni bileşen açılmaz; rastgele ölçü (`w-[…px]`) yok.
- `get_document_compliance` / `get_guardian_documents` / `set_child_document` **sözleşmeleri**
  (jsonb anahtar adları, dönüş şekli) DEĞİŞMEZ. `file_path` roster RPC'sine EKLENMEZ (E16).
- Sayfalama yalnız EKRAN matrisini sınırlar: Excel/Yazdır/Kopyala/Toplu tebligat `filteredRows`'un
  TAMAMINI kullanmaya devam eder (K-G45-11/E34 seçim kümesi değişmez).
- Sonnet'ler `npm run build` KOŞMAZ; yalnız `tsc --noEmit`, hedefli `vitest run <dosya>`,
  `npx -y supabase@2.116.0 db reset` + `npx -y supabase@2.116.0 test db`. Docker kapalıysa
  `%LOCALAPPDATA%\Programs\DockerDesktop\Docker Desktop.exe` başlatılır, `supabase_db_anaokulu`
  hazır olana dek beklenir (G58 dersi).
- Commit yalnız Fable atar; tip `feat|fix|docs|test|refactor|chore`, gövde Türkçe, trailer
  `Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>`. Push YOK (aşama kapanışı). Her dalga
  TEMİZ çalışma ağacında başlar (başlangıç == bitiş ölçütü).

---

## Onay gereken kararlar (Fable önerisi kalın — kullanıcı onayı beklenir)

| # | Konu | Seçenekler | Öneri |
|---|---|---|---|
| D1 | 4.4 — matris sayfalamasının yolu | (a) **İstemci "birikimli liste":** ilk 50 satır, altta "N öğrenci daha göster" düğmesi, filtre/arama değişince 50'ye döner; URL parametresi YOK; RPC DEĞİŞMEZ · (b) RPC keyset sayfalama (migration + arama/durum/sınıf filtrelerinin SQL'e taşınması + `ozet`in ayrı sorguya çıkması) · (c) sanal kaydırma (`@tanstack/react-virtual`, yeni bağımlılık) | **(a)** — repo emsali (`erisim-kayitlari.tsx` "Daha eski kayıtlar"), yeni bağımlılık/RPC yok; yol haritası ölçütü "100×6 hücrede mount sayısı sınırı" doğrudan sağlanır (50 satır × N belge). (b) yalnız D2 eşiği AŞILIRSA gündeme gelir |
| D2 | 4.4 — SQL ölçüm eşiği (RPC'ye dokunma kararı) | 520 çocuk × 6 aktif belge (3120 hücre) ve × 9 belge (4680 hücre) fikstüründe `get_document_compliance` toplam süresi yerel Docker'da ≤ **300 ms** ve planda `external merge` sort YOK → **E19: RPC'ye sayfalama EKLENMEZ.** Eşik aşılırsa Fable `durum: yukseltildi` ile kullanıcıya döner, (b) için ayrı spec | **Eşik 300 ms** — bugünkü en büyük gerçek okul ölçeğinin 5 katı; Faz 1 KK6 "tek uyum CTE'si" kararı korunur |
| D3 | 4.5 — `is_submitted` | (a) **DÜŞÜR:** migration `set_child_document`i `is_submitted`siz yeniden tanımlar + kolonu düşürür; 5 pgTAP fikstürü + `seed.sql` + 34 assert'i senkronlanır · (b) koru (KK3'ü kalıcılaştır) | **(a)** — KK3 "bu turda" kararıydı; kolonu okuyan tek üretim yolu `set_child_document`in kendisi (grep kanıtı Faz 0); EF `finalize` upsert payload'ında zaten YOK |
| D4 | 4.1 — iki temada görsel tur | (a) **Fable, Playwright MCP ile yerel yığında** (`demo-mudur` girişi, `/documents`, 1280×900 + 375×812, açık+koyu; bulgular rapora) · (b) 🔒 kullanıcı kendisi turlar | **(a)**; yerel yığın/giriş sorun çıkarırsa (b)'ye düşülür ve rapora "🔒 açık" yazılır. Görsel kusur bulunursa DÜZELTME bu planda DEĞİL — ayrı karar (dosya listesi değişir → onay) |

---

## Faz 0 — Keşif çıktısı (Fable 2026-09-10 kendisi okudu; alt ajan YOK)

### Bayat çıkan kayıtlar (plana GİRMEZ)

| Yol haritası kalemi | Gerçek durum | Kanıt |
|---|---|---|
| 4.1 `/documents` dört durumlu hücre + "Onayla/Düzeltme iste" menüsü + katalog-kolonlu matris | **KOD KAPANMIŞ** (G45 Faz 2 Görev 5-8, 2026-09-04): hücre `bekleniyor⇄teslim_edildi` toggle + `EvrakHucreMenu` (Onayla / Onayı kaldır / Düzeltme iste / Görüntüle), kolonlar katalogdan, satır detayı, URL filtreleri, sıralama, `IlerlemeCubugu`. **AÇIK kalan yalnız görsel tur** (Faz 2 tarayıcısız koştu) → Dalga C | `evrak-matrisi.tsx:39-60, 380-558`, `evrak-hucre-menu.tsx`, `evrak-satir-detay.tsx`, `docs/audit/45` §9.1 "Üç ekran", `teknik-mimari.md:6744` "🔒 iki temada görsel tur ZORUNLU" |
| 4.2(a) `shift` filtresi kararı | **KARARLA KAPANMIŞ** (K-G45-9, 2026-09-04): vardiya filtresi KALICI kaldırıldı, yerine sınıf filtresi; `shift` RPC'ye eklenmedi | `api.ts:395-407`, spec §6.1 "Filtreler", §12 satırı "(b) vardiya filtresi Görev 5'te KALICI kaldırıldı" |
| 4.2(b) dosya görüntüleme için dar RPC/EF | **KAPANMIŞ** (E16, Faz 2 Görev 4): `fetchDocumentFilePath` tek satır + `acDocumentDosyasi` → `log_pii_view` → `signDocumentView`; roster RPC `file_path` taşımaz | `api.ts:480-528` |
| 4.2(c) tebliğ modalı iletişim sorgusunun RPC'ye taşınması | **KARARLA KAPANMIŞ** (E17): TAŞINMAZ — cila, kırık değil; `fetchDocumentGuardianContacts` RLS org-izole, `Promise.all` ile paralel | spec §0.2 E17, `api.ts:366-393` |
| 4.3 Toplu tebligat | **KAPANMIŞ** (G45 Faz 3 Görev 12, K-G45-11/E34): `EvrakOzet` "N öğrenci için toplu tebligat" düğmesi → sayfa-başına `TebligatYazisiPrint` + `logCommunication(... 'yazdirildi', ..., recipientCount=N)` TEK satır, arama terimi MASKELİ `targetSummary`. Yol haritasının `uretildi` kanal adı uygulamada `yazdirildi` (E34 kararı; enum değişmez) | `evrak-ozet.tsx:16-20, 138-153, 232-240, 289-311`, `documents.test.tsx:1137-1386` (10 test) |
| 4.5 `document_catalog_org_idx` kaldırma | **KAPANMIŞ** (Faz 2 Görev 11) | `20260904120000_g45_katalog_sinirlari.sql` |
| 4.5 `save_document_catalog` sınırlarının RPC'ye taşınması | **KAPANMIŞ** (Faz 2 Görev 11, `gecersiz_girdi` kapıları) | aynı migration |
| 4.5 `sign-view` `pii.viewed` audit'i | **KAPANMIŞ** (E15, İSTEMCİDEN yazılır — `acDocumentDosyasi` imzadan ÖNCE `log_pii_view('child_document','file_path')`). EF'teki "kapsam dışı" yorumu (`manage-child-documents/index.ts:600` civarı) BAYAT bir not, kusur değil; Dalga B Görev B2 yorumu günceller | `api.ts:511-528`, `20260904110000_g45_pii_evrak_gorunumu.sql` |
| 4.5 `get_pending_counts.eksik_evrak` teacher/parent mutasyon kilidi (G45 §5 #6) | **KAPANMIŞ** (Faz 2 Görev 11) — `101_g45_uyum.sql` assert 28-29 | spec §12 |

### İzinli API'ler ve emsal konumları (kopyalanacak kalıplar)

| Alan | API / kalıp | Kaynak (dosya:satır) |
|---|---|---|
| Uyum RPC'si | `get_document_compliance(p jsonb)` — `p.organization_id` (zorunlu), `p.location_id` (ops.); dönüş `{satirlar:[…], ozet:{toplam,eksiksiz,eksik,geciken,oran}}`; `security definer stable`; kapılar rol→abonelik; roster × aktif katalog `hucre` CTE'si (KK6 — `get_pending_counts` aynısını kopyalar) | `20260903140000_g45_uyum_duzeltme.sql:46-176` |
| Toggle RPC'si v2 (yeniden yazılacak gövde) | `set_child_document(p jsonb)` — `declare` `:47-57`, kapı sırası rol→abonelik→girdi→katalog→çocuk→lokasyon→teacher `:58-134`, `v_gonderildi := v_durum in ('teslim_edildi','onaylandi')` `:137`, upsert `:139-163`, audit `:166-168`, ACL `:173-174` | `20260903120000_g45_yardimci_ve_toggle.sql:41-174` |
| `not in` → `not exists` dönüşümü | `if not exists (select 1 from public.current_guardian_child_ids() as t(child_id) where t.child_id = p_child_id) then raise exception 'yetkisiz'; end if;` | `20260909100000_g57_log_data_export_not_exists.sql:56-62` |
| Kolon düşürme + rollback yorumu emsali | migration başında `-- GERİ ALMA (rollback):` bloğu, `alter table … drop column` | `20260903110000_g45_child_documents_v2.sql:1-40` (ekleme yönü; ters yazılır) |
| pgTAP `child_documents` yapı/RPC testleri | `plan(55)`; assert 6 `has_column(... 'is_submitted' ...)`, 17 `update … set is_submitted=false` (42501 bekler), 23 `select is_submitted, updated_by`, 29 `select is_submitted, file_path`, 44/46 `select is_submitted …` | `supabase/tests/database/34_child_documents.sql:76-79, 92, 173, 241-244, 296-300, 404-407, 428-431` |
| pgTAP fikstürleri (`is_submitted` kolonlu insert) | `44_muhasebe_rol.sql:128-130` · `72_g26_saklama.sql:421-422` · `101_g45_uyum.sql:200-202, 435-439` · `103_g45_faz3.sql:71-74` · `supabase/seed.sql:389-401` | listelenen satırlar |
| Ekran matrisinin satır döngüsü | `filteredRows.map((row) => <EvrakSatiri …/>)` `tbody` içinde; `listelenen(filtered,total)` rozeti | `evrak-matrisi.tsx:229-232, 249-262` |
| Birikimli liste emsali ("Daha eski kayıtlar") | yerel state + düğme, filtre değişince sıfırlama | `features/privacy/components/erisim-kayitlari.tsx:28-60, 121-131` |
| Filtre yardımcıları | `DocumentFilters`, `filtreleriOku/Yaz`, `sortDocumentRows`, `incelemeBekliyor` | `features/documents/filtreler.ts` |
| Metin kataloğu (matris) | `DOCUMENTS_METIN.tablo.{listelenen, hucreMenuEtiket, kayitBulunamadi}` | `features/documents/messages.ts:171-213` |
| Rota testi altyapısı | `satir(overrides)` fikstürü (9 slug `docsFixture()`), `renderPage(queryClient, initialPath)`, `mockedFetchDocumentMatrix.mockResolvedValue({satirlar, ozet})`, `ozetten(rows)` | `apps/web/tests/routes/documents.test.tsx:127-236` |
| Hücre menüsü erişilebilir adı | `hucreMenuEtiket(isim, kisaEtiket)` → `"${isim} — ${doc} — menü"` (mount sayımı için `getAllByRole('button', { name: /— menü$/ })`) | `messages.ts:198`, `evrak-hucre-menu.tsx:80-87` |
| Yerel psql | `docker exec -i supabase_db_anaokulu psql -U postgres -d postgres -v ON_ERROR_STOP=1` (proje `anaokulu`, `supabase/config.toml:5`) | `docs/audit/35-platform-panel-duman.md:12-13` |
| Tohum okul + kullanıcılar | org `90000000-9999-0000-0000-000000000000`; owner `demo-mudur@ornek.local` (`90000000-0000-0000-0000-000000000001`) / `DemoOkul2026!`; sınıflar `…0101` Papatya, `…0102` Lale; katalog tohumu 9 tür (6 aktif: 5 zorunlu + 1 koşullu; 3 pasif isteğe bağlı) | `supabase/seed.sql:4-27, 52-54`, `20260903100000_g45_evrak_katalog_sema.sql:105-128` |
| JWT taklidi (pgTAP kalıbı) | `set local role authenticated; select set_config('request.jwt.claims','{"sub":"<uuid>","role":"authenticated"}', true);` | `34_child_documents.sql:165-166` |
| EXPLAIN ölçüm emsali | plpgsql planlayıcıya OPAK — dıştan yalnız `Function Scan`; iç sorgu sabitlerle ayrıca `explain (analyze, buffers)` koşulur; "external merge YOK" ölçütü | `docs/audit/39-denetim-kullanim.md:189-200` |
| Görsel tur ortamı | `npm run dev` (apps/web) + yerel Supabase; tema sidebar "Temayı değiştir" düğmesiyle, `localStorage` kalıcı | `docs/audit/36-talep-merkezi.md:170-173` |

### Doğrulanmış gerçekler (planı şekillendirenler)

- `child_documents.is_submitted`i **okuyan tek üretim yolu** `set_child_document` v2'nin kendisidir
  (`:137-156`: durumdan türetip yazar). `get_document_compliance`, `get_guardian_documents`,
  `get_pending_counts`, G26 dışa aktarma/imha fonksiyonları, RLS policy'leri ve görünümler kolonu
  ADIYLA anmaz (`grep -rn is_submitted supabase/migrations` yalnız `20260805210000`, `20260808150000`,
  `20260812140000` [eski 4-parametreli sürümler — tarihî], `20260903110000` [backfill], `20260903120000`
  [v2] + G21 şoför dosyalarını döndürür). EF `finalize` upsert payload'ında kolon YOK (`index.ts:532-540`).
  Kolon-seviyesi grant YOK (`grep "grant .*(.*) on .*child_documents"` = 0).
- `set_child_document` v2 gövdesi `:132`'de `not in (select …)` taşır → yeni migration `not exists`
  yazmak zorunda (küresel kısıt). `v_gonderildi` değişkeni `teslim_tarihi`/`donem` hesabında hâlâ
  gerekli — SİLİNMEZ, yalnız `is_submitted` kolonuna yazımı kalkar.
- pgTAP `34` assert 6 `has_column` → `hasnt_column` olur (`plan(55)` AYNI kalır); 17/23/29/44/46
  `is_submitted` yerine `durum` okur (değer eşlemesi: `true`→`'teslim_edildi'`/`'onaylandi'`,
  `false`→`'bekleniyor'`). `44`, `72`, `101`, `103` ve `seed.sql` fikstür insert'lerinden kolon düşer;
  `101:435-439`'daki `on conflict … do update set is_submitted = excluded.is_submitted` parçası da düşer.
- `/documents` bugün `filteredRows`'un TAMAMINI `tbody`'ye basar; hücre başına `useMutation` +
  `useLocations` + `EvrakHucreMenu` (Radix `DropdownMenu` kökü + `Dialog` kökü + `useDosyaGoruntule`).
  520 çocuk × 6 belge = 3120 hücre → ~3120 mutation hook + 3120 Dialog kökü. Sayfalama YOK.
- `EvrakOzet` (Excel/Yazdır/Kopyala/Toplu tebligat) `filteredRows`'u rotadan AYRI prop olarak alır —
  matriste sayfalama yapılınca bu prop DEĞİŞMEZ (seçim kümesi E34 korunur).
- `filters` prop'u rotanın `effectiveFilters` memo'sudur; kimliği yalnız filtre/arama değerleri
  değişince yenilenir — ama URL yazımı (debounce sonrası `setSearchParams`) `searchParams` kimliğini
  yenileyip AYNI değerlerle yeni bir nesne üretebilir. Sıfırlama bu yüzden nesne kimliğine DEĞİL
  değer anahtarına (`search|docType|compliance|classId` birleşimi) bağlanır.
- `children.location_id` `set_location_default` BEFORE INSERT trigger'ıyla dolar
  (`20260812100000:145`) — perf fikstürü `location_id` vermeden çocuk ekleyebilir. `document_catalog`
  satırları org yaratılırken trigger'la doğar; tohum okulda 9 satır (6 aktif) hazır.
- `supabase test db` yalnız `supabase/tests/**` altını koşar; `supabase/perf/` altındaki ölçüm betiği
  pgTAP süitine GİRMEZ (Görev A1 kabulünde dosya sayısı 112 ile doğrulanır).

### Anti-pattern listesi (Opus denetimi bunları grep'ler)

Yeni migration'da `not\s+in\s*\(\s*select` · `set_child_document` imzasının değişmesi ya da
`drop function` · üçlü revoke/grant satırlarının eksikliği · `driver_documents`/`55_driver_rpc`/
`features/drivers` dokunuşu · `get_document_compliance` gövdesine `limit/offset/file_path/shift` ·
`EvrakOzet`e sayfalanmış dizi geçilmesi (`filtreliSatirlar` hâlâ TAM `filteredRows`) · yeni
`components/ui/` dosyası · yeni npm bağımlılığı · ham `<button|<input` · gömülü Türkçe literal ·
`w-[…px]` · `dark:` · `useSearchParams`a `sayfa` anahtarı (D1a URL taşımaz) · `tbody`'de
`filteredRows.map` (sayfalanmış dizi `gorunenSatirlar` olmalı) · `documents.test.tsx`'te
`SAYFA_BOYUTU`'nun elle `50` yazılması (sabitten import edilir).

---

## Dalga A — 4.4 Performans ölçümü + istemci sayfalaması (D1a, D2) — 1 Workflow koşusu

Sahiplik önerisi: Sonnet-A = A1 (`supabase/perf/g59_uyum_olcum.sql`, yalnız SQL + koşum kanıtı);
Sonnet-B = A2 (`filtreler.ts`, `evrak-matrisi.tsx`, `messages.ts`, `documents.test.tsx`). Dosya
kümeleri ayrık; A1 A2'ye arayüz VERMEZ (bağımsız).

### Görev A1 — `get_document_compliance` ölçüm betiği (520 çocuk fikstürü)

**Dosyalar:**
- Create: `supabase/perf/g59_uyum_olcum.sql` (yeni dizin; pgTAP süiti DIŞINDA)

**Arayüzler:** Yok (üretim koduna dokunulmaz). Çıktı: Sonnet raporunun `kanitlar` alanında
ham psql çıktısı (süreler + `EXPLAIN` özet satırları); Fable kapanış raporu §3'e taşır.

- [ ] **Adım 1: Betiği yaz** — TEK transaction, sonunda `rollback` (tohum verisi DEĞİŞMEZ).

```sql
-- supabase/perf/g59_uyum_olcum.sql — G59 Görev A1 (yol haritası Faz 4 madde 4.4).
-- get_document_compliance'ın 500+ çocukta ölçümü. pgTAP DEĞİLDİR; `supabase test db`
-- bu dizini koşmaz. Koşum (yerel yığın açıkken, PowerShell, repo kökünden):
--   Get-Content supabase/perf/g59_uyum_olcum.sql -Raw |
--     docker exec -i supabase_db_anaokulu psql -U postgres -d postgres -v ON_ERROR_STOP=1
-- Betik BEGIN … ROLLBACK arasındadır: fikstür kalıcı OLMAZ. `db reset` sonrası koşulur.
-- Eşik (plan D2): toplam süre ≤ 300 ms (6 aktif belge ve 9 belge senaryolarında), planda
-- "external merge" YOK → E19: RPC'ye sayfalama eklenmez.

\timing on
begin;

-- ── 1) Fikstür: tohum okuluna 520 çocuk (iki sınıfa dönüşümlü), location_id trigger'la dolar.
insert into public.children (organization_id, class_id, first_name, last_name, birth_date, gender, enrollment_date)
select '90000000-9999-0000-0000-000000000000',
       case when g % 2 = 0 then '90000000-9999-0000-0000-000000000101'::uuid
            else '90000000-9999-0000-0000-000000000102'::uuid end,
       'Perf' || g, 'Cocuk' || lpad(g::text, 3, '0'),
       date '2022-01-01' + (g % 365), case when g % 2 = 0 then 'female' else 'male' end,
       current_date - 400 - (g % 200)          -- yarısı 30 günlük son tarihi geçmiş (geciken dalı)
from generate_series(1, 520) g;

-- ── 2) Belge satırları: aktif türlerin ~%60'ı teslim_edildi/onaylandi (RPC'nin left join dalı dolu).
insert into public.child_documents (organization_id, child_id, doc_type, durum, updated_by)
select c.organization_id, c.id, dc.doc_type,
       case when (row_number() over (partition by c.id)) % 2 = 0 then 'onaylandi' else 'teslim_edildi' end,
       '90000000-0000-0000-0000-000000000001'
from public.children c
join public.document_catalog dc on dc.organization_id = c.organization_id and dc.aktif
where c.organization_id = '90000000-9999-0000-0000-000000000000' and c.first_name like 'Perf%'
  and (abs(hashtext(c.id::text || dc.doc_type)) % 10) < 6;   -- hashtext negatif dönebilir → abs

-- ── 3) Owner bağlamı (pgTAP kalıbı 34_child_documents.sql:165-166).
set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub":"90000000-0000-0000-0000-000000000001","role":"authenticated"}', true);

-- ── 4) Isınma + 3 ölçüm (6 aktif belge). Satır sayısı 523 beklenir (3 tohum + 520).
select jsonb_array_length(public.get_document_compliance(
  jsonb_build_object('organization_id','90000000-9999-0000-0000-000000000000'))->'satirlar') as satir;
select jsonb_array_length(public.get_document_compliance(
  jsonb_build_object('organization_id','90000000-9999-0000-0000-000000000000'))->'satirlar') as satir;
select jsonb_array_length(public.get_document_compliance(
  jsonb_build_object('organization_id','90000000-9999-0000-0000-000000000000'))->'satirlar') as satir;
select jsonb_array_length(public.get_document_compliance(
  jsonb_build_object('organization_id','90000000-9999-0000-0000-000000000000'))->'satirlar') as satir;

-- ── 5) Zil sayacı (KK6 — aynı CTE'nin kopyası) tek ölçüm.
select (public.get_pending_counts('90000000-9999-0000-0000-000000000000'))->>'eksik_evrak' as eksik_evrak;

-- ── 6) Dış plan (Function Scan toplam süresi).
explain (analyze, buffers, timing off)
select public.get_document_compliance(
  jsonb_build_object('organization_id','90000000-9999-0000-0000-000000000000'));

reset role;

-- ── 7) 9 belge senaryosu: pasif üç tür açılır, 4) tekrarlanır.
update public.document_catalog set aktif = true
 where organization_id = '90000000-9999-0000-0000-000000000000' and not aktif;
set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub":"90000000-0000-0000-0000-000000000001","role":"authenticated"}', true);
select jsonb_array_length(public.get_document_compliance(
  jsonb_build_object('organization_id','90000000-9999-0000-0000-000000000000'))->'satirlar') as satir;
select jsonb_array_length(public.get_document_compliance(
  jsonb_build_object('organization_id','90000000-9999-0000-0000-000000000000'))->'satirlar') as satir;
select jsonb_array_length(public.get_document_compliance(
  jsonb_build_object('organization_id','90000000-9999-0000-0000-000000000000'))->'satirlar') as satir;
reset role;

-- ── 8) İç sorgunun planı (fonksiyon OPAK — G39 emsali: sabitlerle çıplak koşum).
--    Gövde 20260903140000_g45_uyum_duzeltme.sql:83-159'dan BİREBİR; v_org sabit,
--    v_role 'owner', v_bugun current_date, v_yil aktif_egitim_yili().
explain (analyze, buffers, timing off)
with roster as (
  select c.id, c.first_name, c.last_name, c.class_id, c.enrollment_date,
         c.special_education, k.name as sinif, k.color as sinif_renk
  from public.children c
  left join public.classes k on k.id = c.class_id and k.deleted_at is null
  where c.organization_id = '90000000-9999-0000-0000-000000000000'
    and c.deleted_at is null and c.status in ('active','on_leave')
    and c.location_id in (select public.current_location_ids('90000000-9999-0000-0000-000000000000'))
),
hucre as (
  select r.id as child_id, dc.doc_type, dc.etiket, dc.kisa_etiket, dc.aciklama, dc.zorunluluk,
         dc.yenileme, dc.dosya_izinli, dc.sira,
         (dc.zorunluluk = 'zorunlu'
          or (dc.zorunluluk = 'kosullu' and dc.kosul = 'ozel_egitim' and r.special_education)) as gerekli,
         coalesce(cd.durum,'bekleniyor') as durum, cd.teslim_tarihi, cd.not_metni,
         cd.file_path is not null as dosya_var,
         (dc.yenileme = 'yillik' and cd.donem is not null and cd.donem < public.aktif_egitim_yili()) as yenilenmeli,
         coalesce(cd.son_tarih, r.enrollment_date + dc.son_tarih_gun) as son_tarih
  from roster r
  join public.document_catalog dc on dc.organization_id = '90000000-9999-0000-0000-000000000000' and dc.aktif
  left join public.child_documents cd
    on cd.organization_id = '90000000-9999-0000-0000-000000000000' and cd.child_id = r.id and cd.doc_type = dc.doc_type
),
hesap as (select h.*, (h.gerekli and (h.durum not in ('teslim_edildi','onaylandi') or h.yenilenmeli)) as eksik from hucre h),
hesap2 as (select h.*, (h.eksik and h.son_tarih < current_date) as geciken from hesap h)
select r.id, count(*) filter (where h.gerekli), count(*) filter (where h.eksik), count(*) filter (where h.geciken),
       jsonb_agg(jsonb_build_object('doc_type', h.doc_type, 'durum', h.durum) order by h.sira)
from roster r join hesap2 h on h.child_id = r.id
group by r.id, r.first_name, r.last_name
order by r.last_name, r.first_name;

rollback;
\timing off
```

(`current_location_ids` `auth.uid()` okur; adım 8 `reset role` sonrasında `request.jwt.claims`
transaction-yerel kaldığından hâlâ doludur — 523 satır beklenir. 0 satır dönerse Sonnet
`set_config` satırını adım 8'in ÖNÜNE tekrar koyar ve raporda belirtir.)

- [ ] **Adım 2: Koş** — `npx -y supabase@2.116.0 db reset` (temiz tohum) → yukarıdaki PowerShell
  boru hattı. Kanıt olarak raporda: (i) dört `satir` = 523 satırı ve `Time:` değerleri (ms),
  (ii) `eksik_evrak` değeri, (iii) adım 6 `Execution Time`, (iv) adım 7'nin üç `Time:` değeri,
  (v) adım 8 planından `Sort Method`, `child_documents` erişim düğümü (`Index Scan using
  child_documents_organization_id_child_id_doc_type_key` beklenir) ve `Execution Time`.

- [ ] **Adım 3: Karar satırı** — raporun `engeller`/özet alanına D2 eşiğine göre TEK cümle:
  "6 belge p50 = X ms, 9 belge p50 = Y ms, external merge YOK → E19 sağlandı" ya da "eşik AŞILDI".

**Kabul:** (1) `supabase/perf/g59_uyum_olcum.sql` var, `begin`/`rollback` sarmalı; (2) koşum
`ON_ERROR_STOP` ile hatasız bitti (rapor ham çıktı); (3) `db reset` sonrası `select count(*) from
children where first_name like 'Perf%'` = 0 (rollback kanıtı); (4) `npx -y supabase@2.116.0 test db`
dosya sayısı 112 (perf betiği süite sızmadı); (5) `git diff --name-only` yalnız bu dosya; (6) rapor
D2 karar cümlesini sayılarla taşır (Opus aynı betiği KENDİSİ yeniden koşar, ±%50 bandında doğrular).

### Görev A2 — Matriste "birikimli liste" (50 satır + "N öğrenci daha göster")

**Dosyalar:**
- Modify: `apps/web/src/features/documents/filtreler.ts` (sabit eklenir)
- Modify: `apps/web/src/features/documents/components/evrak-matrisi.tsx:1, 128-131, 229-232, 249-263`
- Modify: `apps/web/src/features/documents/messages.ts:171-213` (`tablo` altına 2 anahtar)
- Test: `apps/web/tests/routes/documents.test.tsx` (yeni `describe`, 4 test)

**Arayüzler:**
- Produces: `export const SAYFA_BOYUTU = 50;` (`filtreler.ts`) — test dosyası da BUNU import eder.
- `DOCUMENTS_METIN.tablo.gosterilen(gorunen: number, toplam: number): string` ve
  `DOCUMENTS_METIN.tablo.dahaFazla(n: number): string`.
- `EvrakMatrisiProps` DEĞİŞMEZ (rota dokunulmaz).

- [ ] **Adım 1: Kırmızı testler** — `documents.test.tsx` sonuna:

```tsx
import { SAYFA_BOYUTU } from '../../src/features/documents/filtreler';
// (import bloğuna; DOCUMENTS_METIN zaten import ediliyorsa tekrar edilmez)

describe('DocumentsPage — birikimli liste (G59 Görev A2, D1a)', () => {
  // jsdom bütçesi: 50 satır × 9 belge = 450 hücre (her biri Radix DropdownMenu +
  // Dialog kökü) 10 s testTimeout'u zorlar; 2 belge yeter — ölçüt "≤ SAYFA_BOYUTU ×
  // belge sayısı" oranıdır, mutlak sayı değil. Kolonlar rows[0].belgeler'den türer.
  const BELGELER = docsFixture().slice(0, 2);
  const BELGE_SAYISI = BELGELER.length;
  function buyukRoster(n: number): DocumentMatrixRow[] {
    return Array.from({ length: n }, (_, i) =>
      satir({ childId: `child-${i}`, ad: `Ad${String(i).padStart(3, '0')}`, soyad: 'Test', belgeler: BELGELER }),
    );
  }
  beforeEach(() => {
    const rows = buyukRoster(120);
    mockedFetchDocumentMatrix.mockResolvedValue({ satirlar: rows, ozet: ozetten(rows) });
  });

  it('ilk render en fazla SAYFA_BOYUTU satır ve SAYFA_BOYUTU×belge hücre menüsü mount eder', async () => {
    renderPage();
    await screen.findByText(DOCUMENTS_METIN.tablo.listelenen(120, 120));
    expect(screen.getAllByTestId('evrak-satir-isim')).toHaveLength(SAYFA_BOYUTU);
    const menuler = screen.getAllByRole('button', { name: /— menü$/ });
    expect(menuler).toHaveLength(SAYFA_BOYUTU * BELGE_SAYISI);
    expect(screen.getByText(DOCUMENTS_METIN.tablo.gosterilen(SAYFA_BOYUTU, 120))).toBeInTheDocument();
  });

  it('"daha göster" düğmesi kalan sayıyı taşır, tıklayınca 50 satır daha ekler ve sonda kaybolur', async () => {
    const user = userEvent.setup();
    renderPage();
    await screen.findByText(DOCUMENTS_METIN.tablo.listelenen(120, 120));
    await user.click(screen.getByRole('button', { name: DOCUMENTS_METIN.tablo.dahaFazla(SAYFA_BOYUTU) }));
    expect(screen.getAllByTestId('evrak-satir-isim')).toHaveLength(2 * SAYFA_BOYUTU);
    await user.click(screen.getByRole('button', { name: DOCUMENTS_METIN.tablo.dahaFazla(120 - 2 * SAYFA_BOYUTU) }));
    expect(screen.getAllByTestId('evrak-satir-isim')).toHaveLength(120);
    expect(screen.queryByRole('button', { name: /daha göster$/ })).toBeNull();
  });

  it('filtre değişince gösterim SAYFA_BOYUTU satıra geri döner', async () => {
    const user = userEvent.setup();
    renderPage();
    await screen.findByText(DOCUMENTS_METIN.tablo.listelenen(120, 120));
    await user.click(screen.getByRole('button', { name: DOCUMENTS_METIN.tablo.dahaFazla(SAYFA_BOYUTU) }));
    expect(screen.getAllByTestId('evrak-satir-isim')).toHaveLength(2 * SAYFA_BOYUTU);
    await user.type(screen.getByLabelText(DOCUMENTS_METIN.filtre.aramaEtiket), 'Ad');
    await waitFor(() => expect(screen.getAllByTestId('evrak-satir-isim')).toHaveLength(SAYFA_BOYUTU));
  });

  it('EvrakOzet toplu tebligat sayacı sayfalamadan ETKİLENMEZ (seçim kümesi tüm filtrelenmiş satırlar)', async () => {
    renderPage();
    await screen.findByText(DOCUMENTS_METIN.tablo.listelenen(120, 120));
    expect(screen.getByRole('button', { name: DOCUMENTS_METIN.ozet.topluTebligatButon(120) })).toBeInTheDocument();
  });
});
```

Koş: `cd apps/web && npx vitest run tests/routes/documents.test.tsx` → 4 yeni test FAIL
(`SAYFA_BOYUTU` yok / `gosterilen` yok / 120 satır render).

- [ ] **Adım 2: `filtreler.ts`** — dosya sonuna:

```ts
// G59 Görev A2 (yol haritası 4.4, karar D1a) — ekran matrisi "birikimli liste":
// ilk SAYFA_BOYUTU satır çizilir, "N öğrenci daha göster" her tıkta bir bu kadar
// ekler; filtre/arama değişince gösterim başa döner. YALNIZ ekran matrisini
// sınırlar — Excel/Yazdır/Kopyala/Toplu tebligat (evrak-ozet.tsx) hâlâ
// filtrelenmiş satırların TAMAMINI alır (E34 seçim kümesi değişmez).
export const SAYFA_BOYUTU = 50;
```

- [ ] **Adım 3: `messages.ts`** — `tablo` nesnesinde `listelenen` satırının hemen altına:

```ts
    // G59 Görev A2 (D1a) — birikimli liste alt şeridi.
    gosterilen: (gorunen: number, toplam: number) => `Gösterilen: ${gorunen} / ${toplam}`,
    dahaFazla: (n: number) => `${n} öğrenci daha göster`,
```

- [ ] **Adım 4: `evrak-matrisi.tsx`** —
  (a) `import { useState } from 'react';` → `import { useEffect, useState } from 'react';`;
  `import { SAYFA_BOYUTU } from '../filtreler';` eklenir.
  (b) `EvrakMatrisi` gövdesinde `siniflar` hesabından SONRA:

```tsx
  // G59 Görev A2 (D1a) — birikimli liste. Sıfırlama nesne kimliğine DEĞİL değer
  // anahtarına bağlı: rotanın URL yazımı (debounce sonrası setSearchParams) AYNI
  // değerlerle yeni bir `filters` nesnesi üretebilir; hücre toggle'ı ise `rows`u
  // değiştirir, `filters`ı değil — o durumda gösterim KORUNUR.
  const filtreAnahtari = `${filters.search}|${filters.docType ?? ''}|${filters.compliance}|${filters.classId ?? ''}`;
  const [gosterilen, setGosterilen] = useState(SAYFA_BOYUTU);
  useEffect(() => {
    setGosterilen(SAYFA_BOYUTU);
  }, [filtreAnahtari]);
  const gorunenSatirlar = filteredRows.slice(0, gosterilen);
  const kalan = filteredRows.length - gorunenSatirlar.length;
```

  (c) `tbody` döngüsü `filteredRows.map` → `gorunenSatirlar.map` (satır bileşeni ve prop'lar AYNEN).
  (d) `</table></div>` kapanışından hemen sonra, `filteredRows.length === 0` ternary'sinin
  `else` dalı İÇİNDE (tabloyu saran `overflow-x-auto` div'inin kardeşi olarak) — bu yüzden
  `else` dalı bir fragment'a (`<>…</>`) alınır:

```tsx
            {kalan > 0 ? (
              <div className="flex flex-col items-center gap-2 border-t border-natural-border-subtle p-4 sm:flex-row sm:justify-center sm:gap-4">
                <span className="text-caption text-natural-text-muted">
                  {DOCUMENTS_METIN.tablo.gosterilen(gorunenSatirlar.length, filteredRows.length)}
                </span>
                <Button
                  type="button"
                  variant="secondary"
                  size="md"
                  onClick={() => setGosterilen((mevcut) => mevcut + SAYFA_BOYUTU)}
                >
                  {DOCUMENTS_METIN.tablo.dahaFazla(Math.min(kalan, SAYFA_BOYUTU))}
                </Button>
              </div>
            ) : null}
```

- [ ] **Adım 5: Yeşil gör** — `npx vitest run tests/routes/documents.test.tsx` (tümü, mevcut
  ~90 test + 4) ve `npx vitest run tests/excel.test.tsx tests/print-alanlari.test.tsx`
  (EvrakOzet doğrudan render eden komşular) → yeşil; `npx tsc --noEmit` temiz.

**Kabul:** (1) 4 yeni test + dosyadaki mevcut testler yeşil; (2) `grep -n "filteredRows.map" evrak-matrisi.tsx`
= 0, `grep -n "gorunenSatirlar.map"` = 1; (3) `grep -rn "SAYFA_BOYUTU" apps/web/src` = 2 dosya
(`filtreler.ts` tanım, `evrak-matrisi.tsx` kullanım) ve testte elle `50` yazılmamış; (4) rota
(`routes/documents/index.tsx`) ve `evrak-ozet.tsx` diff'te YOK; (5) yeni metinler yalnız
`messages.ts`'te (`grep -n "daha göster" evrak-matrisi.tsx` = 0); (6) `tsc --noEmit` temiz.

---

## Dalga B — 4.5 `child_documents.is_submitted` düşürülür (D3a) — 1 Workflow koşusu

Sahiplik önerisi: Sonnet-A = B1 (migration + 5 pgTAP dosyası + `seed.sql`); Sonnet-B = B2
(yorum/doküman senkronu: EF yorumu, showcase metni, iki istemci yorumu, test adı,
`teknik-mimari.md` beş konum). Dosya kümeleri ayrık. Not: `documents.test.tsx` Dalga A'da
Sonnet-B'nin dosyasıydı; Dalga B ayrı koşudur, yeniden Sonnet-B'ye verilir (yalnız 1 satır).

### Görev B1 — Migration + pgTAP + tohum

**Dosyalar:**
- Create: `supabase/migrations/20260911100000_g59_is_submitted_dusurme.sql`
- Modify: `supabase/tests/database/34_child_documents.sql:76-79, 92, 173, 239-244, 282-300, 404-407, 428-431`
- Modify: `supabase/tests/database/44_muhasebe_rol.sql:128-130`
- Modify: `supabase/tests/database/72_g26_saklama.sql:421-422`
- Modify: `supabase/tests/database/101_g45_uyum.sql:200-202, 435-439`
- Modify: `supabase/tests/database/103_g45_faz3.sql:71-74`
- Modify: `supabase/seed.sql:389-401`

**Arayüzler:** `set_child_document(p jsonb)` imzası, jsonb anahtarları (`organization_id`,
`child_id`, `doc_type`, `durum`, `not_metni`, `teslim_tarihi`, `son_tarih`), hata kodları ve audit
diff'i (`{doc_type, durum}`) DEĞİŞMEZ. Yalnız kolon kaybolur.

- [ ] **Adım 1: pgTAP'ı önce kırmızıya çek** —
  `34:92` → `select hasnt_column('public','child_documents','is_submitted','is_submitted kolonu DÜŞÜRÜLDÜ (G59, KK3 kapandı)');` (numara 6, `plan(55)` aynı).
  `34:76-79` fikstür: kolon listesi `(id, organization_id, child_id, doc_type, durum, updated_by)`, üç satırda `true` → `'teslim_edildi'`.
  `34:173` → `$$update child_documents set durum = 'bekleniyor' where id = '34601000-0000-0000-0000-000000000001'$$` (42501 beklentisi aynı).
  `34:241-244` → `$$select durum, updated_by from child_documents …$$` / `$$values ('teslim_edildi', 'bbbbbb34-…'::uuid)$$`; açıklama "(durum/updated_by)".
  `34:296-300` → `$$select durum, file_path …$$` / `$$values ('bekleniyor', null::text)$$`; mesaj "durum bekleniyor'a döndü, file_path HİÇ dokunulmadı (NULL)"; `:282-285` yorumundaki `is_submitted=false` ifadeleri "durum='bekleniyor'" olur.
  `34:404-407` → `(select durum … )`, beklenen `'onaylandi'`, mesaj "onaylandi durumu satıra yazılır (is_submitted G59'da düşürüldü)"; `34:428-431` → `'bekleniyor'`, mesaj "UPDATE dalında durum bekleniyor'a döner". `:409-417` yorumundaki `is_submitted = excluded.is_submitted` ifadesi `durum = excluded.durum` olur.
  `44:128-130` → `(organization_id, child_id, doc_type, durum, updated_by)` … `'teslim_edildi'`.
  `72:421-422` → `(organization_id, child_id, doc_type, durum, file_path)` … `'teslim_edildi'`.
  `101:200-202` → `(organization_id, child_id, doc_type, durum)` … `'onaylandi'`; `101:435-439` → `(organization_id, child_id, doc_type, durum, donem)` … `'teslim_edildi','2020-2021'` ve `do update set durum = excluded.durum, donem = excluded.donem;`.
  `103:71-74` → `(organization_id, child_id, doc_type, durum, not_metni, file_path)`, `true` değeri düşer.
  `seed.sql:389-401` → kolon listesi `(id, organization_id, child_id, doc_type, durum, updated_by)`, üç `select`ten `true,` düşer.
  Koş: `npx -y supabase@2.116.0 db reset && npx -y supabase@2.116.0 test db` → 34 dosyasında assert 6 FAIL (kolon hâlâ var); diğerleri yeşil.

- [ ] **Adım 2: Migration**

```sql
-- 20260911100000_g59_is_submitted_dusurme.sql
-- G59 Görev B1 (yol haritası Faz 4 madde 4.5, kullanıcı kararı D3a):
-- child_documents.is_submitted DÜŞÜRÜLÜR. G45 KK3 kolonu "bu turda" senkron
-- tutmuştu (20260903110000:26, 20260903120000:136-137); bugün kolonu okuyan
-- tek üretim yolu set_child_document'in kendisiydi (grep kanıtı: G59 planı
-- Faz 0). EF manage-child-documents `finalize` payload'ında kolon zaten YOK.
-- driver_documents.is_submitted (G21) BU MIGRATION'IN DIŞINDADIR.
--
-- GERİ ALMA (rollback):
--   alter table public.child_documents add column is_submitted boolean not null default false;
--   update public.child_documents set is_submitted = (durum in ('teslim_edildi','onaylandi'));
--   -- ardından 20260903120000_g45_yardimci_ve_toggle.sql:41-174'teki gövdeyi
--   -- `create or replace function public.set_child_document(p jsonb)` ile AYNEN geri yükle.
--
-- Sıra: önce fonksiyon (kolonu anmayan gövde), sonra kolon — plpgsql geç
-- bağlıdır ama ters sıra bir an için "var olmayan kolona yazan" fonksiyon bırakır.

create or replace function public.set_child_document(p jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  -- 20260903120000:47-57 BİREBİR (v_gonderildi KALIR — teslim_tarihi/donem hesabı onu okur)
  …
begin
  -- 20260903120000:58-130 BİREBİR (cast-sarma, rol, abonelik, girdi, katalog, çocuk, lokasyon kapıları)
  …
  -- Rol-özel daraltma: teacher yalnız kendi sınıfı — G57 kalıbı (`not in (select …)` YASAK,
  -- migration-not-in-guard.test.ts): 20260909100000_g57_log_data_export_not_exists.sql:56-62.
  if v_role = 'teacher' and not exists (
    select 1 from public.current_teacher_child_ids() as t(child_id)
     where t.child_id = v_child
  ) then
    raise exception 'yetkisiz';
  end if;

  v_gonderildi := v_durum in ('teslim_edildi', 'onaylandi');

  insert into child_documents (
    organization_id, child_id, doc_type, durum,
    not_metni, teslim_tarihi, son_tarih, donem, updated_by,
    onaylayan, onay_tarihi
  )
  values (
    v_org, v_child, v_doc_type, v_durum,
    case when v_durum = 'duzeltme_istendi' then v_not else null end,
    case when v_gonderildi then coalesce(v_teslim, (now() at time zone 'Europe/Istanbul')::date) else null end,
    v_son,
    case when v_katalog.yenileme = 'yillik' and v_gonderildi then public.aktif_egitim_yili() else null end,
    auth.uid(),
    case when v_durum = 'onaylandi' then auth.uid() else null end,
    case when v_durum = 'onaylandi' then now() else null end
  )
  on conflict (organization_id, child_id, doc_type) do update set
    durum         = excluded.durum,
    not_metni     = excluded.not_metni,
    teslim_tarihi = excluded.teslim_tarihi,
    son_tarih     = coalesce(excluded.son_tarih, child_documents.son_tarih),
    donem         = coalesce(excluded.donem, child_documents.donem),
    updated_by    = excluded.updated_by,
    onaylayan     = excluded.onaylayan,
    onay_tarihi   = excluded.onay_tarihi;
    -- file_path'e HİÇ DOKUNULMAZ (Dalga 3 TASARIM KARARI 3 aynen).

  -- 20260903120000:165-168 BİREBİR (audit diff {doc_type, durum})
  …
end;
$$;

revoke all on function public.set_child_document(jsonb) from public, anon, authenticated;
grant execute on function public.set_child_document(jsonb) to authenticated, service_role;

alter table public.child_documents drop column is_submitted;
```

`…` ile işaretli bloklar `20260903120000_g45_yardimci_ve_toggle.sql`'den satır satır KOPYALANIR
(yalnız iki fark: `:132` `not exists`, `:139-163` `is_submitted`siz insert/upsert). `:94`'teki
`v_durum not in ('bekleniyor', …)` LİTERAL listedir, `(select` içermez — bekçiyi tetiklemez, AYNEN kalır.

- [ ] **Adım 3: Yeşil gör** — `npx -y supabase@2.116.0 db reset && npx -y supabase@2.116.0 test db`
  → 34 (55/55), 44, 72, 101 (29/29), 103 (10/10), 95 (grant paritesi) yeşil; 55_driver_rpc DOKUNULMADI
  ve yeşil. `cd apps/web && npx vitest run tests/migration-not-in-guard.test.ts` yeşil.

**Kabul:** (1) `grep -rn "is_submitted" supabase/tests/database/34_child_documents.sql
supabase/tests/database/44_muhasebe_rol.sql supabase/tests/database/72_g26_saklama.sql
supabase/tests/database/101_g45_uyum.sql supabase/tests/database/103_g45_faz3.sql supabase/seed.sql`
= yalnız yorum/mesaj satırları (`insert`/`select`/`update` gövdelerinde 0); (2) migration'da
`drop column is_submitted` 1, `not\s+in\s*\(\s*select` 0, `revoke all` 1, `grant execute` 1,
`drop function` 0; (3) `34` `plan(55)` değişmedi, assert 6 `hasnt_column`; (4) pgTAP tam süit
yeşil (dosya sayısı 112); (5) `git diff --name-only` yalnız listelenen 7 dosya; (6) G21 şoför
dosyaları diff'te YOK.

### Görev B2 — Yorum/doküman senkronu (`is_submitted` izleri)

**Dosyalar:**
- Modify: `supabase/functions/manage-child-documents/index.ts:529-531` (yalnız yorum)
- Modify: `apps/web/src/routes/dev/showcase/saglik-kayit-section.tsx:76-78, 103-106` (yorum + metin)
- Modify: `apps/web/src/features/documents/api.ts:411` (yorum), `apps/web/src/features/documents/components/evrak-matrisi.tsx:42` (yorum)
- Modify: `apps/web/tests/routes/documents.test.tsx:958, 978` (test adı + yorum)
- Modify: `teknik-mimari.md:3706-3712` (§7.2r KK3 paragrafı), `:3796`, `:4140` (RPC tablosu satırı), `:4939`, `:5005`

**Arayüzler:** Yok. Davranış değişikliği YOK (B2 diff'i yalnız yorum, JSX metni ve Markdown).

- [ ] **Adım 1: EF yorumu** — `:529-531` → "TASARIM KARARI (G12 devir notu AYNEN): file_path'i
  YAZAR, `durum`a HİÇ DOKUNMAZ — upsert payload'ında `durum` YOK, mevcut satırda değişmez; YENİ
  satırda tablo DEFAULT'u ('bekleniyor') uygulanır. (`is_submitted` G59'da düşürüldü.)"
  `deno check supabase/functions/manage-child-documents/index.ts` temiz.
- [ ] **Adım 2: Showcase** — `:78` yorum "(bu toggle yalnız `durum`un teslim_edildi/bekleniyor ikiliğini
  temsil eder)"; `:105` JSX `<code>is_submitted</code>'ı` → `<code>durum</code>'u` (cümle: "dosya
  yüklemek `durum`'u otomatik işaretlemez").
- [ ] **Adım 3: İstemci yorumları** — `api.ts:411` "`!isSubmitted`" ifadesi tarihî bağlamdır, cümleye
  "(eski istemci modeli; kolon G59'da düşürüldü)" eklenir; `evrak-matrisi.tsx:42` aynı ek.
- [ ] **Adım 4: Test adı** — `documents.test.tsx:958` `'dosya yüklemek durumu DEĞİŞTİRMEZ (setChildDocument çağrılmaz)'`;
  `:978` yorumu "durum DEĞİŞMEDİ — hücrenin erişilebilir adı hâlâ 'Bekleniyor'". `npx vitest run tests/routes/documents.test.tsx` yeşil.
- [ ] **Adım 5: teknik-mimari** — `:3706-3712` KK3 paragrafının sonuna: "**G59 (2026-09-11):** kolon
  `20260911100000_g59_is_submitted_dusurme.sql` ile DÜŞÜRÜLDÜ; `set_child_document` gövdesi
  `is_submitted`siz yeniden tanımlandı, teacher daraltması `not exists` biçimine çevrildi (G57 kuralı);
  `34` assert 6 `hasnt_column`." `:3796` liste maddesindeki "`is_submitted` senkronu [INSERT + UPDATE
  dalı ayrı ayrı]" → "`durum` yazımı [INSERT + UPDATE dalı ayrı ayrı]". `:4140` satırının sonuna
  " — **G59:** `is_submitted` düşürüldü (`20260911100000`)". `:4939` "`is_submitted`'ı otomatik
  işaretlemez" → "`durum`u otomatik değiştirmez". `:5005` "`is_submitted` kolonunun düşürülmesi" →
  "`is_submitted` kolonunun düşürülmesi (**G59'da KAPANDI**)". `:2132` (driver_documents) DOKUNULMAZ.

**Kabul:** (1) `grep -rn "is_submitted" apps/web/src supabase/functions/manage-child-documents`
= 0 (yorumlar dahil; tarihî anmalar "düşürüldü" ibaresiyle kalabilir — `grep -c` 0 hedefi
`is_submitted'ı`/`is_submitted'a` biçimleri için); (2) `grep -n "is_submitted" teknik-mimari.md`
yalnız `:2132` (driver) + "düşürüldü/KAPANDI" ibareli satırlar; (3) `deno check` temiz;
(4) `documents.test.tsx` yeşil; (5) `git diff --stat` — B2 dosyalarında JSX/TS mantık satırı
değişmedi (Opus: `git diff -U0 | grep "^[+-]" | grep -v "^[+-]\s*//" | grep -v "^[+-]{3}"` yalnız
showcase `<code>` satırı ve test `it(` satırı).

---

## Dalga C — 4.1 görsel tur (D4a) — Fable, Workflow YOK, kod YOK

Ön koşul: Dalga A+B commit'lenmiş, yerel yığın `db reset` sonrası açık, `cd apps/web && npm run dev`
arka planda. Playwright MCP ile:

1. `http://localhost:5173/login` → `demo-mudur@ornek.local` / `DemoOkul2026!` → `/documents`.
2. Tohum okulda 3 çocuk var; dört durumu görmek için matriste bir hücreyi `teslim_edildi`,
   menüden birini `onaylandi`, birini `duzeltme_istendi` yap (Elif'in 3 belgesi zaten `teslim_edildi`).
   Geciken hâl: `enrollment_date` tohumda bugün → geciken yok; rapora "geciken hücre 4.4 fikstüründe
   doğrulandı (danger tone, `AlertTriangle`)" notu, ek olarak psql ile TEK çocuğun
   `enrollment_date`'ini 90 gün geriye çekip ekranı yenile (`update children set enrollment_date =
   current_date - 90 where first_name = 'Can' and organization_id = '90000000-9999-…'`; tur sonunda
   `db reset`).
3. `browser_resize 1280×900` → ekran görüntüsü (açık); sidebar "Temayı değiştir" → ekran görüntüsü
   (koyu); `browser_resize 375×812` → iki tema. Görüntüler scratchpad'e (`59-documents-{acik,koyu}-{1280,375}.png`);
   hafıza dersi: `fullPage` KULLANILMAZ (animasyon artefaktı), `scrollTo` + viewport.
4. Kontrol listesi (spec §7): dört durum + gecikmiş hâl beş farklı simge/tone ile ayırt ediliyor mu ·
   belge başlıkları semantic tone ALMIYOR mu · koşulsuz boş hücre tire + sr-only · dokunma hedefleri
   ≥44px (`size-11`) · 375px'te tablo `overflow-x-auto` ile yatay kayıyor, sayfa gövdesi kaymıyor ·
   koyu temada `bekleniyor` nötr-gri vurgu dengesi (`teknik-mimari.md:6744` "ürün onayı bekliyor") ·
   yeni "N öğrenci daha göster" şeridi (fikstür 3 çocuk → görünmez; 4.4 vitest'i kanıt).
5. Bulgular kapanış raporu §4'e (kusur varsa "D4 devir — ayrı karar" olarak, DÜZELTİLMEZ).

**Kabul:** 4 ekran görüntüsü alındı ve rapora dosya adlarıyla işlendi; kontrol listesi 7 maddesi
tek tek evet/hayır; `bekleniyor` vurgu sorusu kullanıcıya SORULUR (ürün onayı). Yerel giriş
başarısız olursa rapora "🔒 D4b" yazılır, plan yine kapanır.

---

## Dalga D — Görsel tur kusurları C-1/C-2/C-3 (kullanıcı talebi 2026-09-10: "Görsel turda bulunan 3 kusuru kapat") — 1 Workflow koşusu

Kaynak: `docs/audit/59-evrak-devirleri.md` §4 bulgu tablosu. C-4 (1280'de `min-w-5xl` kart içi kaydırma)
ürün kararı gerektirir, bu dalgaya GİRMEZ. Sahiplik önerisi: Sonnet-A = D1 (`evrak-hucre-menu.tsx` +
`documents.test.tsx`); Sonnet-B = D2 (`evrak-matrisi.tsx` + `messages.ts`). Opus, D2'nin ürettiği
`data-testid` sözleşmesini ÖNCEDEN sabitler (aşağıda).

### Görev D1 — C-2: "Düzeltme iste" / "Görüntüle" sonrası hücre menüsü kapanır (+ C-1 bekçisi)

**Dosyalar:**
- Modify: `apps/web/src/features/documents/components/evrak-hucre-menu.tsx:55-57, 60-64, 66-74, 80, 107-121, 126, 145`
- Test: `apps/web/tests/routes/documents.test.tsx` (dört durumlu hücre describe'ına 2 test + mevcut "gerekçeyle gönderilince" testine 1 assert; birikimli liste describe'ına 1 C-1 bekçisi)

**Arayüzler:**
- Consumes (D2'den): tablo sarmalayıcısı `<div data-testid="evrak-matrisi-kaydirma" className="relative overflow-x-auto">`.
- `EvrakHucreMenuProps` DEĞİŞMEZ.

Bugünkü kusur: `DropdownMenuItem onSelect`'te `e.preventDefault()` Radix menüsünü AÇIK tutar (dialogun
odak/`pointer-events` yarışını önlemek için doğru), ama dialog kapanınca menü kapatılmaz — Gönder/Vazgeç
sonrası menü ekranda kalır (görsel turda iki kez yeniden üretildi). "Görüntüle" öğesi de aynı kalıpta:
dosya açıldıktan sonra menü açık kalır.

- [ ] **Adım 1: Kırmızı testler** — "dört durumlu hücre (G45 Faz 2 Görev 7)" describe'ına:

```tsx
  it('Düzeltme iste → Gönder sonrası hücre menüsü KAPANIR (G59 C-2)', async () => {
    const rows = dortDurumFixture();
    mockedFetchDocumentMatrix.mockResolvedValue({ satirlar: rows, ozet: ozetten(rows) });
    mockedSetChildDocument.mockReturnValue(new Promise<void>(() => {}));
    const user = userEvent.setup();
    renderPage();
    const menuAd = DOCUMENTS_METIN.tablo.hucreMenuEtiket('Ali Demir', 'Aşı Kartı');
    await user.click(await screen.findByRole('button', { name: menuAd }));
    await user.click(await screen.findByRole('menuitem', { name: DOCUMENTS_METIN.hucreMenu.duzeltmeIste }));
    const dialog = await screen.findByRole('dialog');
    await user.type(within(dialog).getByRole('textbox'), 'Tarih bölümü eksik');
    await user.click(within(dialog).getByRole('button', { name: DOCUMENTS_METIN.hucreMenu.gonder }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await waitFor(() => expect(screen.queryByRole('menu')).toBeNull());
    expect(screen.getByRole('button', { name: menuAd })).toHaveAttribute('aria-expanded', 'false');
  });

  it('Düzeltme iste → Vazgeç sonrası hücre menüsü KAPANIR ve durum yazılmaz (G59 C-2)', async () => {
    const rows = dortDurumFixture();
    mockedFetchDocumentMatrix.mockResolvedValue({ satirlar: rows, ozet: ozetten(rows) });
    const user = userEvent.setup();
    renderPage();
    const menuAd = DOCUMENTS_METIN.tablo.hucreMenuEtiket('Ali Demir', 'Aşı Kartı');
    await user.click(await screen.findByRole('button', { name: menuAd }));
    await user.click(await screen.findByRole('menuitem', { name: DOCUMENTS_METIN.hucreMenu.duzeltmeIste }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: DOCUMENTS_METIN.hucreMenu.vazgec }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await waitFor(() => expect(screen.queryByRole('menu')).toBeNull());
    expect(mockedSetChildDocument).not.toHaveBeenCalled();
  });
```

  Mevcut "Düzeltme iste gerekçeyle gönderilince duzeltme_istendi + notMetni yazılır" testine, `toHaveBeenCalledWith`
  bloğundan hemen SONRA: `await waitFor(() => expect(screen.queryByRole('menu')).toBeNull());`.
  "birikimli liste (G59 Görev A2, D1a)" describe'ına C-1 bekçisi:

```tsx
  it('tablo sarmalayıcısı konumlandırılmıştır — sr-only span kabın dışına taşımaz (G59 C-1)', async () => {
    renderPage();
    await screen.findByText(DOCUMENTS_METIN.tablo.listelenen(120, 120));
    const kaydirma = screen.getByTestId('evrak-matrisi-kaydirma');
    expect(kaydirma).toHaveClass('relative');
    expect(kaydirma).toHaveClass('overflow-x-auto');
  });
```

  (`jsdom` yerleşim ölçmez; C-1'in kök nedeni `position:absolute` `sr-only` span'ının containing block'unun
  kaydırma kabı OLMAMASIDIR — `relative` sınıfı bunu kurar; bekçi sınıfı denetler, tarayıcı doğrulaması
  Fable'ın kapanış turunda.) Koş: `cd apps/web && npx vitest run tests/routes/documents.test.tsx` → 3 yeni test
  + 1 assert KIRMIZI (menü açık kalıyor; `evrak-matrisi-kaydirma` yok — D2 aynı koşuda paralel yazar, Opus
  denetiminde ikisi birlikte yeşil olur).

- [ ] **Adım 2: `evrak-hucre-menu.tsx`** —
  (a) `:55` altına `const [menuAcik, setMenuAcik] = useState(false);`
  (b) `:80` `<DropdownMenu>` → `<DropdownMenu open={menuAcik} onOpenChange={setMenuAcik}>`.
  (c) Yeni yardımcı (dialog kapanışının TEK yolu):

```tsx
  // G59 C-2 — dialog hangi yoldan kapanırsa kapansın (Gönder, Vazgeç, Escape,
  // overlay) menü de kapanır. `onSelect`'teki preventDefault BİLİNÇLİ kalır:
  // Radix menüsü öğe seçiminde kapanıp odağı trigger'a döndürür, aynı tikte
  // açılan Dialog'un odak tuzağıyla yarışırdı; menüyü açık tutup dialog
  // kapanışında BİRLİKTE kapatmak bu yarışı ortadan kaldırır.
  function handleDialogOpenChange(acik: boolean) {
    setDuzeltmeOpen(acik);
    if (!acik) setMenuAcik(false);
  }
```

  (d) `:126` `<Dialog open={duzeltmeOpen} onOpenChange={setDuzeltmeOpen}>` → `onOpenChange={handleDialogOpenChange}`;
  `:73` `handleGonder` sonundaki `setDuzeltmeOpen(false);` → `handleDialogOpenChange(false);`; `:145` Vazgeç
  `onClick={() => setDuzeltmeOpen(false)}` → `onClick={() => handleDialogOpenChange(false)}`.
  (e) Görüntüle öğesi (`:113-121`): `void goruntule();` → `void goruntule().then(() => setMenuAcik(false));`
  (`goruntule` hatayı kendi içinde toast'lar, promise her durumda çözülür — `use-dosya-goruntule.ts`).
  Onayla / Onayı kaldır öğelerine DOKUNULMAZ (preventDefault yok, Radix zaten kapatır).

- [ ] **Adım 3: Yeşil gör** — `npx vitest run tests/routes/documents.test.tsx` (tümü) + `npx tsc --noEmit`.

**Kabul:** (1) 3 yeni test + 1 yeni assert yeşil, dosyanın tamamı yeşil (69 test); (2) `grep -c "onOpenChange={setDuzeltmeOpen}" evrak-hucre-menu.tsx` = 0, `grep -c "open={menuAcik}"` = 1, `grep -c "setDuzeltmeOpen(false)"` = 0 (tek kapanış yolu `handleDialogOpenChange`); (3) `EvrakHucreMenuProps` diff'te yok; (4) `tsc --noEmit` temiz; (5) `git diff --name-only` yalnız 2 dosya.

### Görev D2 — C-1 sarmalayıcı `relative` + C-3 etiket kasası

**Dosyalar:**
- Modify: `apps/web/src/features/documents/components/evrak-matrisi.tsx:254` (tek satır + yorum)
- Modify: `apps/web/src/features/documents/messages.ts:102-103` (tek satır + yorum)

**Arayüzler:** Produces: `<div data-testid="evrak-matrisi-kaydirma" className="relative overflow-x-auto">` (D1'in bekçisi bunu okur).

- [ ] **Adım 1:** `evrak-matrisi.tsx:254` `<div className="overflow-x-auto">` →
  `<div data-testid="evrak-matrisi-kaydirma" className="relative overflow-x-auto">`; üstüne JSX yorumu:
  `{/* G59 C-1 — koşulsuz boş hücrenin sr-only span'ı position:absolute'tur; kap konumlandırılmazsa containing block sayfa olur ve span 375 px'te gövdeyi yatay kaydırır (docs/audit/59 §4). */}`
- [ ] **Adım 2:** `messages.ts:103` `gecikenEtiket: 'Geciken belge',` → `gecikenEtiket: 'GECİKEN BELGE',`;
  `:102` yorumunun sonuna ` G59 C-3: kasa diğer üç kartla eşitlendi.` eklenir.
- [ ] **Adım 3:** `npx vitest run tests/routes/documents.test.tsx tests/design-guard.test.ts` — mevcut
  `getByText(DOCUMENTS_METIN.ozet.gecikenEtiket)` testi anahtardan okuduğu için yeşil kalır (D1'in yeni
  testleri D1 bitmeden kırmızı olabilir — Opus ikisini birlikte denetler); `tsc --noEmit` temiz.

**Kabul:** (1) `grep -n 'data-testid="evrak-matrisi-kaydirma"' evrak-matrisi.tsx` = 1 ve aynı satırda `relative overflow-x-auto`; (2) `grep -c "GECİKEN BELGE" messages.ts` = 1, `grep -c "'Geciken belge'"` = 0; (3) `git diff --stat` iki dosyada toplam ≤ 8 değişen satır; (4) design-guard yeşil; (5) `git diff --name-only` yalnız 2 dosya.

**Kapanış (Fable):** tarayıcıda 375 px'te `window.scrollX` maks 0 ve `documentElement.scrollWidth` = viewport
(C-1 gerçek doğrulaması) + Düzeltme iste → Gönder sonrası `[role="menu"]` yok; rapor §4 tablosu "KAPANDI" işareti.

---

## Son Faz — Doğrulama ve kapanış (Fable)

1. `git diff --name-only` sahiplik doğrulaması (Opus her dalgada; Fable toplu). Beklenen dosya
   kümesi: A1 (1) + A2 (4) + B1 (7) + B2 (6) = 18 dosya; rota, `evrak-ozet.tsx`, `components/ui/`,
   `features/drivers/*`, G21/G45 eski migration'ları diff'te YOK.
2. Tam kapı: `cd apps/web && npx tsc --noEmit && npm run lint && npm run test && npm run build && npm run check:bundle`;
   `npx -y supabase@2.116.0 db reset && npx -y supabase@2.116.0 test db` (beklenen: 112 dosya,
   34 hâlâ 55 assert, 101 hâlâ 29); `deno check supabase/functions/manage-child-documents/index.ts`.
3. Anti-pattern grep'leri (Faz 0 listesi): yeni migration'da `not in (select` 0 · `is_submitted`
   üretim kodunda 0 · `filteredRows.map` `evrak-matrisi.tsx`'te 0 · ham `<button|<input` bekçisi
   yeşil · `SAYFA_BOYUTU` testte elle yazılmamış · `driver_documents` diff'te yok.
4. Kapanış raporu `docs/audit/59-evrak-devirleri.md` (bayat tablosu [4.1/4.2/4.3/4.5 kanıtlarıyla],
   D1–D4 kararları, §3 ölçüm tablosu [A1 süreleri + EXPLAIN özeti + E19 kararı; vitest mount sayısı],
   §4 görsel tur bulguları, kapsam dışı bulgular); `teknik-mimari.md` §19 satırı (2026-09-11 G59) +
   §7.2r E19 notu; yol haritası dosyasında Faz 4 tablosuna "G59 KAPANDI — 4.1/4.2/4.3 bayat, 4.6 G46
   ayrı brainstorm" işareti; CLAUDE.md "bugün: `20260908100000`'den sonra" → `20260911100000`;
   hafıza `kalan-isler-yol-haritasi.md` güncellemesi.
5. Push YOK (aşama kapanışı politikası); `dev`'e toplu push kullanıcı talebiyle.
6. Sıradaki iş: **G46 brainstorming** (`superpowers:brainstorming` → spec `docs/superpowers/specs/
   2026-09-1x-g46-belge-uretimi-design.md` → writing-plans). Kart: `docs/gorev-kartlari/G46-belge-uretimi.md`.

---

## Öz-denetim (Fable, plan yazıldıktan sonra)

- **Spec kapsaması:** 4.1 → kod BAYAT (kanıt tablosu) + görsel tur Dalga C · 4.2 (a/b/c) → BAYAT
  (K-G45-9 / E16 / E17) · 4.3 → BAYAT (Faz 3 Görev 12) · 4.4 → A1 (ölçüm, D2) + A2 (sayfalama, D1a) ·
  4.5 → B1+B2 (`is_submitted`), idx/RPC-sınır/sign-view BAYAT · 4.6 → G46 ayrı brainstorm (plan dışı,
  yol haritası kuralı). Boşluk yok.
- **Yer tutucu taraması:** "TBD/TODO/uygun hata yönetimi" yok. B1 migration'daki `…` blokları
  kaynak satır aralığı verilen BİREBİR kopyalardır (G58 C1 `role_can` kalıbıyla aynı); A1 betiği tam
  yazıldı; A2 kodu ve dört testi tam.
- **Tip tutarlılığı:** `SAYFA_BOYUTU` (`filtreler.ts`) ↔ `evrak-matrisi.tsx` ↔ test import'u aynı ad;
  `DOCUMENTS_METIN.tablo.gosterilen(gorunen, toplam)` / `dahaFazla(n)` A2 kod ↔ test aynı imza;
  `set_child_document(p jsonb)` imzası B1'de değişmedi; `hasnt_column` pgTAP yerleşik fonksiyonu
  (`has_column` ile aynı 4 argüman).
- **Riskler:** (i) A1 adım 8'de `reset role` sonrası `auth.uid()` boş dönerse roster 0 satır — planda
  telafi yazılı (set_config tekrar). (ii) A2 `useEffect` sıfırlaması ilk mount'ta da koşar (50→50,
  zararsız). (iii) B1'de `create or replace` ACL'i korur ama üçlü revoke yine yazılır (§7 kuralı;
  95_g40 ölçer). (iv) `documents.test.tsx` iki dalgada da Sonnet-B'nin — Dalga B yalnız 1 satır
  değiştirir, çakışma yok (dalgalar ardışık). (v) Dalga C tohum okulda geciken hücre yok — psql ile
  tek satır geriye çekilir, tur sonunda `db reset` ile geri alınır.

---

## Dalga E — C-4 yapışkan Eylemler kolonu (kullanıcı kararı 2026-09-12) — 1 Workflow koşusu

Kaynak: `docs/audit/59-evrak-devirleri.md` §4 C-4 satırı + §7 devir maddesi. Bulgu: 1280 px'te kart içi
≈ 976 px (sidebar 256 + kap dolgusu 48), tablo tabanı `min-w-5xl` = 1024 px → ~48 px kart içi yatay
kaydırma; "Tebliğ Hazırla" düğmesi kesik görünür (sayfa kaymaz — C-1 kapalı).

**Karar (2026-09-12):** Fable dört seçenek sundu (a `min-w-4xl` tabanı · b yapışkan Eylemler kolonu ·
c ikon düğme + `min-w-4xl` · d olduğu gibi). Kullanıcı **b — yapışkan Eylemler kolonu**nu seçti; aynı gün
tasarım (sol kenar çizgisi + pseudo-element hover tonu dahil) ONAYLANDI. `min-w-5xl` KORUNUR: kart içi
yatay kaydırma 1280 px'te bilinçli davranıştır; Eylemler hücresi kaydırmadan bağımsız görünür kalır.
Sınıflandırma: bounded (mevcut tek bileşen + test dosyası). Sahiplik önerisi: Sonnet-A = E1
(`evrak-matrisi.tsx`); Sonnet-B = E2 (`documents.test.tsx`). Opus, aşağıdaki arayüz sözleşmesini ÖNCEDEN sabitler.

### Faz 0 — Doküman keşfi (Fable, 2026-09-12; alt ajan kullanılmadı — CLAUDE.md "Fable dosyaları kendisi okur")

İzinli kalıplar (yalnız bunlar kullanılır):

| Kalıp | Kaynak | Not |
|---|---|---|
| `sticky` + `right-0` | Tailwind docs `position.mdx`, `top-right-bottom-left.mdx` (context7 `/tailwindlabs/tailwindcss.com`) | "sticky element … acts as a position reference for absolutely positioned children" → td içindeki `before:absolute`/`after:absolute` için ek `relative` GEREKMEZ. Repoda İLK `sticky` kullanımı (grep 0). |
| `before:` / `after:` | Tailwind docs `hover-focus-and-other-states.mdx`: "Tailwind automatically includes `content: ''`" | Repoda İLK kullanım (grep 0). Docs gerçek elemanı çoğu durumda daha basit sayar ama pseudo-element'i "içerik DOM'da olmasın, seçilemesin" durumlarına ayırır — dekoratif ton/çizgi tam bu durum. |
| `group` / `group-hover:` | aynı doc; repo emsali `apps/web/src/features/parent-portal/components/galeri-karti.tsx:152` | `tr` → `group`; `td` → `group-hover:before:opacity-100` |
| `w-px`, `inset-y-0`, `inset-0`, `z-10`, `opacity-0/100`, `pointer-events-none` | Tailwind yerleşik; repo emsali `components/ui/separator.tsx:19` (`w-px`), `components/ui/dropdown-menu.tsx:57` (`h-px`) | design-guard `ARBITRARY_PX` (`\[[0-9]+px\]`) `w-px`'i YAKALAMAZ (köşeli parantez yok) — ham ölçü sayılmaz. |
| `bg-natural-surface-raised` · `bg-natural-cream` · `bg-natural-cream/30` · `bg-natural-border-subtle` | `components/ui/card.tsx:14` (Card zemini) · `evrak-matrisi.tsx:258` (thead zemini) · `:340` (satır hover) · `:255` (kap kenarı) | Token'lar; iki temada `.dark` override'la döner. |
| `cn` | `evrak-matrisi.tsx:23` zaten import | |
| `data-testid` + `toHaveClass` bekçi kalıbı | `apps/web/tests/routes/documents.test.tsx:1768-1774` (C-1 bekçisi) | jsdom yerleşim ölçmez; sınıf denetimi + Fable tarayıcı doğrulaması (D4 emsali). |

Anti-pattern listesi (YAPILMAZ):

- Yapışkan hücreye `border-l`: `border-collapse` tabloda hücre border'ı sticky hücreyle HAREKET ETMEZ
  (Chromium), çizgi eski yerinde kalır. Çizgi `::after` ile çizilir (pseudo-element hücrenin çocuğudur, birlikte kayar).
- `border-separate`'e geçiş: `tr border-b` yalnız collapse modunda çizilir; geçiş tüm `td`'lere border
  taşımayı gerektirir — kapsam dışı.
- `shadow-[…]`, `w-[1px]`, ham hex, `dark:` — design-guard kırmızı.
- Yeni metin/anahtar (`messages.ts`): görünür metin EKLENMİYOR; erişilebilir adlar aynen.
- `min-w-5xl` değişikliği; `evrak-matrisi-kaydirma` sarmalayıcısına dokunma (C-1 `relative overflow-x-auto` KALIR).
- Genişletilmiş detay satırı (`:390-396`, `colSpan`) sticky yapılmaz.
- `z-10` üstü z-index (Radix portalları `z-50`; topbar sticky değil — yarış yok).
- `EvrakHucre`, `EvrakSatirDetay`, `EvrakHucreMenu`, `TebligatModal`, `messages.ts`, `filtreler.ts` dosyalarına dokunma.
- Hover tonu için gerçek `<span>` overlay (50 satır × ekstra DOM) — pseudo-element seçildi; değiştirme.
- Yeni npm paketi, yeni bileşen dosyası, `components/ui/` değişikliği.

### Arayüz sözleşmesi (Opus bölerken ÖNCEDEN sabitler; E1 ÜRETİR, E2 TÜKETİR)

- Eylemler `<td>`: `data-testid="evrak-eylem-hucre"`; sınıfları `sticky right-0 z-10 bg-natural-surface-raised` içerir.
- Eylemler `<th>`: sınıfları `sticky right-0 z-10 bg-natural-cream` içerir; erişilebilir adı `DOCUMENTS_METIN.tablo.kolonEylemler` (rol `columnheader`).
- Veri `<tr>`: sınıfı `group` içerir.
- Erişilebilir adlar DEĞİŞMEZ: `tablo.kolonEylemler`, `tablo.tebligHazirla`, `tablo.eksiksizRozet`.

### Görev E1 — `evrak-matrisi.tsx` yapışkan Eylemler kolonu (Sonnet-A)

**Dosyalar:**
- Modify: `apps/web/src/features/documents/components/evrak-matrisi.tsx:106-107` (sabit ekleme), `:269` (th), `:340` (tr), `:379-387` (td). Satır sonu CRLF KORUNUR.

- [ ] **Adım 1: Sabitler** — `:107` `const SINIF_TUMU = '__tumu__';` satırının ALTINA:

```tsx
// G59 C-4 (Dalga E, kullanıcı kararı 2026-09-12) — Eylemler kolonu YAPIŞKAN.
// Tablo `min-w-5xl` tabanını KORUR: 1280 px'te kart içi yatay kaydırma bilinçli
// davranıştır; "Tebliğ Hazırla" / "Eksiksiz" kaydırmadan bağımsız görünür kalır.
// Sol kenar çizgisi border DEĞİL ::after: `border-collapse` tabloda hücre
// border'ı sticky hücreyle hareket etmez (Chromium), pseudo-element eder.
// Zemin OPAK olmalı (altından kayan hücreler görünmesin) — th/td kendi
// zeminini ekler (thead cream, gövde Card zemini). Hover tonu td'de ::before:
// satırın yarı saydam `hover:bg-natural-cream/30` tonu opak zemine bindirilir,
// içerik `relative` sarmalayıcıyla tonun ÜSTÜNDE kalır (docs/audit/59 §4 C-4).
const YAPISKAN_EYLEM_SINIFI =
  'sticky right-0 z-10 after:pointer-events-none after:absolute after:inset-y-0 after:left-0 after:w-px after:bg-natural-border-subtle';
const YAPISKAN_EYLEM_HOVER_SINIFI =
  'before:pointer-events-none before:absolute before:inset-0 before:bg-natural-cream/30 before:opacity-0 group-hover:before:opacity-100';
```

- [ ] **Adım 2: Başlık hücresi** — `:269` `<th className="px-4 py-3 text-center font-semibold">` →

```tsx
                    <th className={cn(YAPISKAN_EYLEM_SINIFI, 'bg-natural-cream px-4 py-3 text-center font-semibold')}>
                      {DOCUMENTS_METIN.tablo.kolonEylemler}
                    </th>
```

- [ ] **Adım 3: Satır** — `:340` `<tr className="border-b border-natural-border-subtle last:border-b-0 hover:bg-natural-cream/30">` →
  `<tr className="group border-b border-natural-border-subtle last:border-b-0 hover:bg-natural-cream/30">` (yalnız `group` öne eklenir).

- [ ] **Adım 4: Eylemler hücresi** — `:379-387` bloğu BİREBİR şu hâle gelir (Badge/Button JSX'i aynen taşınır):

```tsx
        <td
          data-testid="evrak-eylem-hucre"
          className={cn(YAPISKAN_EYLEM_SINIFI, YAPISKAN_EYLEM_HOVER_SINIFI, 'bg-natural-surface-raised px-4 py-3 text-center')}
        >
          <div className="relative">
            {compliant ? (
              <Badge tone="success">{DOCUMENTS_METIN.tablo.eksiksizRozet}</Badge>
            ) : (
              <Button type="button" variant="secondary" size="md" onClick={onTebligHazirla}>
                <Mail size={12} aria-hidden /> {DOCUMENTS_METIN.tablo.tebligHazirla}
              </Button>
            )}
          </div>
        </td>
```

- [ ] **Adım 5: Doğrula** — `cd apps/web && npx tsc --noEmit` ve
  `npx vitest run tests/routes/documents.test.tsx tests/design-guard.test.ts` (E2'nin 2 testi paralel
  yazılır; Opus denetiminde birlikte yeşil).

**Kabul E1:** (1) `grep -c "sticky right-0" evrak-matrisi.tsx` = 1 (yalnız sabit tanımı) ·
`grep -c "YAPISKAN_EYLEM_SINIFI"` = 3 (tanım + th + td) · `grep -c "YAPISKAN_EYLEM_HOVER_SINIFI"` = 2 ·
`grep -c 'data-testid="evrak-eylem-hucre"'` = 1 · `grep -c "min-w-5xl"` = 1 · `grep -c 'className="group border-b'` = 1 ·
`grep -c "border-l"` = 0; (2) `tsc --noEmit` temiz; (3) `design-guard.test.ts` yeşil; (4) `git diff --stat --
apps/web/src/features/documents/components/evrak-matrisi.tsx` tek dosya, `messages.ts` diff'te YOK; (5) CRLF
korunmuş (`git diff` dosyanın tamamını değişmiş göstermez).

### Görev E2 — `documents.test.tsx` C-4 bekçileri (Sonnet-B)

**Dosya:** `apps/web/tests/routes/documents.test.tsx` — "DocumentsPage — birikimli liste (G59 Görev A2, D1a)"
describe'ında (`:1713`), C-1 bekçisinden (`:1768-1774`) hemen SONRA ve describe kapanışından (`:1775`) ÖNCE
2 test. `screen`, `within` (`:11`), `SAYFA_BOYUTU`, `DOCUMENTS_METIN` zaten import'lu — yeni import YOK. Bu
describe'ın fikstürü 120 eksik-belgeli satır üretir (`buyukRoster`), yani her Eylemler hücresinde Tebliğ düğmesi vardır.

- [ ] **Adım 1: Kırmızı testler** —

```tsx
  it('Eylemler başlığı yapışkan — kaydırmada sağ kenarda kalır (G59 C-4)', async () => {
    renderPage();
    await screen.findByText(DOCUMENTS_METIN.tablo.listelenen(120, 120));
    const baslik = screen.getByRole('columnheader', { name: DOCUMENTS_METIN.tablo.kolonEylemler });
    expect(baslik).toHaveClass('sticky');
    expect(baslik).toHaveClass('right-0');
    expect(baslik).toHaveClass('bg-natural-cream');
  });

  it('Eylemler hücreleri yapışkan ve opak zeminli; satır hover tonu için tr `group` (G59 C-4)', async () => {
    renderPage();
    await screen.findByText(DOCUMENTS_METIN.tablo.listelenen(120, 120));
    const hucreler = screen.getAllByTestId('evrak-eylem-hucre');
    expect(hucreler).toHaveLength(SAYFA_BOYUTU);
    for (const hucre of hucreler) {
      expect(hucre).toHaveClass('sticky');
      expect(hucre).toHaveClass('right-0');
      expect(hucre).toHaveClass('bg-natural-surface-raised');
      expect(hucre.closest('tr')).toHaveClass('group');
    }
    // Tebliğ düğmesi yapışkan hücrenin İÇİNDE — hücreyle birlikte sağ kenarda kalır.
    expect(
      within(hucreler[0]).getByRole('button', { name: new RegExp(DOCUMENTS_METIN.tablo.tebligHazirla) }),
    ).toBeInTheDocument();
  });
```

  Koş: `cd apps/web && npx vitest run tests/routes/documents.test.tsx` → 2 test KIRMIZI (testid/sınıf henüz
  yok — E1 aynı koşuda paralel yazar; Opus denetiminde 66/66 yeşil).

**Kabul E2:** (1) dosyada `it(` sayısı 64 → 66, iki testin adı `(G59 C-4)` ile biter; (2) hücre sayısı
`SAYFA_BOYUTU` ile ölçülür (mutlak sayı yazılmaz); (3) başlık `columnheader` rolü + `DOCUMENTS_METIN.tablo.kolonEylemler`
ile sorgulanır — Türkçe literal YAZILMAZ; (4) `git diff --stat -- apps/web/tests/routes/documents.test.tsx` tek dosya;
(5) `tsc --noEmit` temiz; (6) CRLF korunmuş.

### Opus denetimi — Workflow `kabul[]` (kanıt: komut + çıktı özeti)

1. `cd apps/web && npx vitest run tests/routes/documents.test.tsx` → 66 test yeşil (2 yeni, adları `(G59 C-4)`).
2. `cd apps/web && npx vitest run tests/design-guard.test.ts` → yeşil.
3. `cd apps/web && npx tsc --noEmit` → çıktı boş.
4. `git diff --name-only` → YALNIZ `apps/web/src/features/documents/components/evrak-matrisi.tsx` ve
   `apps/web/tests/routes/documents.test.tsx`.
5. E1 grep ölçütleri (yukarıdaki 7 sayı) birebir.
6. `evrak-matrisi.tsx`'te `data-testid="evrak-matrisi-kaydirma" className="relative overflow-x-auto"` AYNEN duruyor;
   `min-w-5xl` yerinde; `messages.ts` değişmedi.

### Fable kapanışı (Faz 9 doğrulaması)

1. `cd apps/web && npm run build && npm run lint`.
2. **Tarayıcı doğrulaması** (Playwright MCP, yerel yığın — D4 emsali): Docker Desktop açık →
   `npx -y supabase@2.116.0 start` (gerekirse `db reset`) → `cd apps/web && npm run dev` (5173) →
   `demo-mudur@ornek.local` (seed şifresi `supabase/seed.sql:4`) → `/documents`. 1280×800 açık + koyu, ayrıca 375:

```js
const kap = document.querySelector('[data-testid="evrak-matrisi-kaydirma"]');
const hucre = kap.querySelector('[data-testid="evrak-eylem-hucre"]');
const olc = () => {
  const h = hucre.getBoundingClientRect(), k = kap.getBoundingClientRect();
  return { scrollLeft: kap.scrollLeft, tasma: kap.scrollWidth - kap.clientWidth,
           sagIcinde: h.right <= k.right + 0.5, solIcinde: h.left >= k.left - 0.5 };
};
const basta = olc(); kap.scrollLeft = kap.scrollWidth; const sonda = olc();
({ basta, sonda, sayfaTasma: document.documentElement.scrollWidth - window.innerWidth });
```

   Beklenen 1280: `tasma > 0` (≈48 px, `min-w-5xl` korunduğunun kanıtı), `basta.sagIcinde` ve `sonda.sagIcinde`
   true (Eylemler hücresi her iki uçta görünür), `sayfaTasma` = 0 (C-1 gerilemesi yok); th ile td sağ kenarı aynı x;
   satır hover'da yapışkan hücre tonu satırla aynı; sol kenar çizgisi görünür. 375: aynı `sagIcinde` doğru, sayfa kaymaz.
   Görüntüler scratchpad'e; rapora dosya adları.
3. Docs (Fable): `docs/audit/59-evrak-devirleri.md` §4 tablosuna "C-4 KAPANDI (Dalga E)" notu + §7 devir
   maddesi güncellenir; `teknik-mimari.md` §19 satırı (2026-09-12 — evrak matrisi Eylemler kolonu yapışkan,
   `min-w-5xl` korunur, gerekçe: kart içi kaydırma bilinçli, düğme hep görünür); yol haritası Faz 4 notu
   ("C-4 kapandı"); hafıza `kalan-isler-yol-haritasi.md`.
4. Commit'ler (`dev`, push YOK): `docs(g59): Dalga E planı — C-4 yapışkan Eylemler kolonu (kullanıcı kararı)` ·
   `fix(g59): evrak matrisinde Eylemler kolonu yapışkan — 1280 px'te "Tebliğ Hazırla" hep görünür (C-4)` ·
   `docs(g59): rapor §4/§7 C-4 KAPANDI, teknik-mimari §19, yol haritası Faz 4`.
5. Anti-pattern grep'leri (Faz 9 md.3: ham hex · `dark:` · ham `<button|<input` · gömülü Türkçe literal) +
   `grep -c "border-l" evrak-matrisi.tsx` = 0.

### Dalga E · E-1 düzeltmesi — sticky yalnız `md:` eşiğinde (kullanıcı kararı 2026-09-12) — 1 Workflow koşusu

**Bulgu (tarayıcı turu, `docs/audit/59` §4 Dalga E):** 375 px'te yapışkan Eylemler hücresi 197 px — 332 px'lik
kaydırma kabının %59'u; belge hücreleri kolonun altında kalıyor, görünür matris ~135 px. **Karar:** üç seçenek
(`md:` eşiği · olduğu gibi · telefonda ikon düğme) arasından kullanıcı **`md:` eşiğini** seçti: sticky yalnız
768 px ve üstünde (sidebar'ın `md:w-64` eşiğiyle aynı); telefonda tüm tablo eskisi gibi kayar, sayfa kaymaz
(C-1 `relative overflow-x-auto` KALIR). Dosya listesi ve sahiplik Dalga E ile AYNI (Sonnet-A `evrak-matrisi.tsx`,
Sonnet-B `documents.test.tsx`) — yalnız bölümleme içeriği değişir, Fable doğrudan koşturur.

İzinli kalıp: Tailwind responsive varyantı `md:` (repo emsali `app-shell.tsx:96` `md:w-64`); `md:sticky md:right-0
md:z-10` — position/inset/z-index eşiğe bağlanır; `::after` çizgisi, `::before` hover tonu ve opak zemin eşiksiz
kalır (telefonda zararsız: çizgi Eylemler kolonunu ayırır, hover yok, zemin kart zemininin aynısı).
Anti-pattern: `max-md:` ile sticky'yi "geri almak" (çift kural), `hidden md:table-cell`, yeni breakpoint tokenı,
`sm:` eşiği (640'ta kap ≈590 px, kolon %33 — kararlaştırılan eşik `md:`).

#### Görev E1b — `evrak-matrisi.tsx` (Sonnet-A)

- Modify `apps/web/src/features/documents/components/evrak-matrisi.tsx:109-119` (yorum + sabit). CRLF korunur.
- [ ] Adım 1 — `:118-119` sabitin değeri BİREBİR şu olur (yalnız üç utility `md:` alır, sıra korunur):

```tsx
const YAPISKAN_EYLEM_SINIFI =
  'md:sticky md:right-0 md:z-10 after:pointer-events-none after:absolute after:inset-y-0 after:left-0 after:w-px after:bg-natural-border-subtle';
```

- [ ] Adım 2 — `:117` `// içerik \`relative\` sarmalayıcıyla tonun ÜSTÜNDE kalır (docs/audit/59 §4 C-4).` satırının
  ALTINA iki yorum satırı:

```tsx
// E-1 (tarayıcı turu 2026-09-12): sticky yalnız `md:` (768 px+) — 375 px'te kolon
// kabın %59'unu kaplıyordu; telefonda tüm tablo kayar, sayfa kaymaz (C-1 kalır).
```

- [ ] Adım 3 — `cd apps/web && npx tsc --noEmit` + `npx vitest run tests/design-guard.test.ts`.

**Kabul E1b:** `grep -c "'md:sticky md:right-0 md:z-10 after:"` = 1 · `grep -c "'sticky right-0"` = 0 ·
`grep -c "YAPISKAN_EYLEM_SINIFI"` = 3 (değişmedi) · `grep -c "min-w-5xl"` = 2 (yorum + sınıf; değişmedi) ·
`grep -c "max-md:"` = 0 · th/td/tr satırlarına DOKUNULMADI (`git diff` yalnız :109-119 aralığı) · tsc temiz · design-guard yeşil.

#### Görev E2b — `documents.test.tsx` (Sonnet-B)

- Modify `apps/web/tests/routes/documents.test.tsx:1773-1791` (iki C-4 testi). CRLF korunur. Yeni import YOK.
- [ ] Adım 1 — `:1773` test adı → `'Eylemler başlığı md: eşiğinde yapışkan — telefonda tablo bütün kayar (G59 C-4/E-1)'`;
  `:1777-1778` → `expect(baslik).toHaveClass('md:sticky'); expect(baslik).toHaveClass('md:right-0');`
  (`bg-natural-cream` assert'i kalır); ek assert: `expect(baslik).not.toHaveClass('sticky');`
- [ ] Adım 2 — `:1782` test adı → `'Eylemler hücreleri md: eşiğinde yapışkan ve opak zeminli; tr \`group\` (G59 C-4/E-1)'`;
  `:1788-1789` → `expect(hucre).toHaveClass('md:sticky'); expect(hucre).toHaveClass('md:right-0');`
  (`bg-natural-surface-raised` ve `group` assert'leri kalır); döngü içine `expect(hucre).not.toHaveClass('sticky');`
- [ ] Adım 3 — `cd apps/web && npx vitest run tests/routes/documents.test.tsx` → 66/66.

**Kabul E2b:** `it(` sayısı 66 (değişmedi) · `grep -c "toHaveClass('md:sticky')"` = 2 · `grep -c "toHaveClass('sticky')"` = 0 ·
`grep -c "not.toHaveClass('sticky')"` = 2 · Türkçe literal yok (`DOCUMENTS_METIN` anahtarları) · tsc temiz.

**Opus denetimi:** documents.test.tsx 66/66 · design-guard yeşil · tsc boş · `git diff --name-only` yalnız 2 dosya ·
yukarıdaki grep sayıları birebir · `evrak-matrisi-kaydirma` sarmalayıcısı ve `min-w-5xl` aynen.

**Fable kapanışı:** build + lint · tarayıcı: 375 px'te `getComputedStyle(td).position` = `static`, tablo bütün kayar
(`hucre.left` kaydırmayla değişir), `windowScrollXMax` 0; 1280 px'te `position: sticky`, Dalga E ölçüleri aynen
(taşma 59, `sagIcinde` iki uçta) · rapor §4 E-1 KAPANDI + §7 · teknik-mimari §19 satırına E-1 sonucu · yol haritası ·
hafıza · commit `fix(g59): Eylemler kolonu yalnız md: eşiğinde yapışkan — telefonda tam-tablo kaydırması (E-1)`.

### Öz-denetim (Fable, plan yazıldıktan sonra)

- **Yer tutucu taraması:** "TBD/TODO" yok; E1/E2 kod blokları tam, satır referansları bugünkü dosyaya göre.
- **Tip/ad tutarlılığı:** `cn` mevcut import (`:23`); `data-testid` adı E1 ↔ E2 ↔ Fable betiği aynı
  (`evrak-eylem-hucre`); `SAYFA_BOYUTU`/`within` import'ları var (`:11`, `:66`).
- **Riskler:** (i) `before:`/`after:` repoda ilk — Tailwind v4.3 yerleşik, `content` otomatik (docs).
  (ii) Safari'de `position: sticky` `td` desteği Safari 16+ — hedef tarayıcı politikası değişmiyor.
  (iii) jsdom sınıfı ölçer, yerleşimi değil — tarayıcı doğrulaması Fable'da ZORUNLU adım. (iv) Hover tonu
  `::before` overlay'i içeriğin üstüne binmesin diye içerik `relative` `div`e alındı; `div` blok olduğundan
  td'nin `text-center`ını miras alır, Badge/Button ortalaması korunur. (v) `z-10` ile yapışkan hücre komşu
  hücrelerin odak halkasını (ring, box-shadow) kesebilir — kaydırma sırasında zaten kabın dışına çıkan
  içeriğe ait, kabul edilir.
