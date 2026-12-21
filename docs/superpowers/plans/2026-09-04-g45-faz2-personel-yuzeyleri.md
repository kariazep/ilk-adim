# G45 Faz 2 — Personel Yüzeyleri ve Belge Kataloğu — Uygulama Planı

> **Ajan uygulayıcılar için:** ZORUNLU ALT BECERİ: bu planı görev görev uygulamak için
> `superpowers:subagent-driven-development` (önerilen) ya da `superpowers:executing-plans`
> kullanın. Adımlar takip için checkbox (`- [ ]`) sözdizimi taşır.

**Amaç:** Faz 1'de kurulan evrak veri katmanını (katalog + dört durumlu belge modeli + altı RPC)
okul personelinin gerçekten kullanabileceği üç yüzeye dönüştürmek: yenilenmiş `/documents` ekranı,
yeni `/settings/evrak` belge kataloğu ekranı ve çocuk detayındaki "Evraklar" sekmesi.

**Mimari:** Yeni tablo YOKTUR; Faz 2 ağırlıkla frontend'dir. Üç migration vardır ve hepsi dar
kapsamlıdır: hukuki metin v3.0 (Görev 2), `log_pii_view` beyaz listesinin genişletilmesi
(Görev 4), `save_document_catalog` sınır doğrulaması + gereksiz indeksin düşürülmesi (Görev 11).
Veri kaynağı Faz 1'in RPC'leridir ve **dönüş sözleşmeleri DEĞİŞMEZ**. `/documents` ekranı üç
göreve bölünür (veri katmanı → özet şeridi → matris) ki her biri kendi testleriyle yeşil kapansın.

**Teknoloji:** React 19 · Vite · Tailwind v4 (@theme token) · TanStack Query v5 · react-router v8 ·
Radix + cva (`components/ui/`) · Zod (`@shared/*`) · Supabase (Postgres/RLS/Edge Functions) ·
vitest + Testing Library · pgTAP.

**Spec:** `docs/superpowers/specs/2026-09-03-g45-evrak-takibi-design.md`
(bağlayıcı — özellikle §6.1, §6.2, §6.3, §7, §9, §10).
**Faz 1 kapanış raporu:** `docs/audit/45-evrak-takibi.md` (devir listesi §5).

---

## Global Kısıtlar

Her görevin gereksinimleri bu bölümü ÖRTÜK olarak içerir.

### Süreç
- Dal **yalnız `dev`** — feature dalı AÇILMAZ. Her görev kendi commit'iyle kapanır.
  **PUSH YOK** (kullanıcı açıkça istemedikçe); `main`'e ASLA dokunulmaz.
- Commit tipi SABİT liste: `feat|fix|docs|test|refactor|chore`. Gövde Türkçe.
  Trailer ZORUNLU: `Co-Authored-By: Claude Opus 5 (1M context) <noreply@anthropic.com>`.
- `--no-verify` ve force push YASAK. Yeni npm paketi Görev 1 dışında EKLENMEZ.
- Dosya veya kod bloğu silmeden önce görev kartında açık izin olmalı.

### Veritabanı
- Yeni migration damgası dizindeki EN BÜYÜK damgadan büyük olmalı. Faz 1'in ucu
  `20260903200000`. **Faz 2 damgaları `20260904100000`'den başlar**; her görev kendi damgasını
  görev kartında yazıldığı gibi kullanır.
- Her migration dosyasının BAŞINA yorum olarak **geri alma (rollback) SQL'i** yazılır.
- **G40 grant modeli:** fonksiyon yaratan ya da `create or replace` eden HER migration
  `revoke all on function public.<ad>(<imza>) from public, anon, authenticated;` üçlüsünü
  yazmak ZORUNDADIR. `create or replace` ACL'yi değiştirmez, ama üçlü yine de basılır
  (zararsız; `95_g40_grant_paritesi.sql` bekçisinin duruşu).
- Policy'de **literal rol YASAK** — `public.role_can(coalesce(public.current_role(...), ''), '<anahtar>')`.
  `86_g34_roller.sql` literal sayacı 22'de sabittir.
- DB enum/CHECK değerleri DEĞİŞTİRİLMEZ; kullanıcıya gösterilecek etiket ayrı eşlemeden gelir.
- Yerel Supabase komutları **sürüme pinli**: `npx -y supabase@2.116.0 …`.

### Kod ve tasarım
- Arayüzde görünen hiçbir metin koda gömülmez — tümü ilgili `messages.ts` üzerinden.
- Ham `<button>`/`<input>`/`<select>` YASAK — yalnız `components/ui/`.
- Ham hex renk, rastgele ölçü (`w-[347px]`), `dark:` öneki YASAK. Dinamik genişlik
  `style={{ width }}` ile verilir (design-guard'ın onayladığı yol).
- `Badge` 5 tone ile sınırlıdır ve GENİŞLETİLMEZ. **Kategori/kimlik etiketi asla semantic
  tone almaz** — `ROZET_BICIM` + `accent-*` pill kullanılır.
- Tipografi yalnız beş ölçek: `text-caption/body/subtitle/title/display`. Sayaçlar `tabular-mono`.
  Boşluk ritmi: bölüm `gap-6`, kart içi `gap-4`, satır `gap-2`/`gap-3`. Yeni kodda `space-y-*` YOK.
- Her ekranda **dört durum**: yükleniyor / boş / hata / yetkisiz.
- Yeni rotalar `lazy` chunk olur; `PageContainer title` ile tek `<h1>` taşır (h1-parite bekçisi).

### Test ve kanıt
- Her görev **TDD** ile ilerler: önce kırmızı test, sonra minimum uygulama, sonra yeşil.
- **Faz 1'in bağlayıcı dersi:** bir RPC'nin ya da bir fonksiyonun dönüş şekli değişirse, onu
  mock'layan **TÜM** testler AYNI commit'te güncellenir. Aksi hâlde süit yeşil kalırken gerçek
  ekran çöker (Faz 1 `get_prereg_form` olayı).
- **Mutasyon testi zorunludur:** yeni yazılan her assert için kodu geçici olarak boz, assert'in
  KIRMIZI düştüğünü gör, geri al. Rapora komutu ve çıktısını yaz. "Testi yazdım ve geçti" tek
  başına kanıt DEĞİLDİR.
- Görev bitiminde koşulacak tam set (çıktıları rapora yapıştırılır):
  ```
  npm run lint
  npm run build
  npm run test
  npm run check:bundle
  npx -y supabase@2.116.0 test db
  ```
  (`npm run *` komutları `apps/web` içinde koşar — kökte package.json YOKTUR.)
- Bundle bütçesi **≤ 260 KB**; Faz 1 kapanışı 241.57 KB. `check:bundle` DAİMA `build`'den sonra.

---

## Bu fazda alınan kararlar

| # | Karar | Gerekçe | Yanlışsa maliyeti |
|---|---|---|---|
| **K-G45-9** | Kaybolan "Grup" (sabah/öğle vardiya) filtresinin yerine **sınıf filtresi** gelir. `get_document_compliance`'a `shift` EKLENMEZ. | Veri (`classId`/`sinif`) zaten RPC dönüşünde var — migration gerekmez. Personel günlük işi sınıf üzerinden düşünür; vardiya zaten sınıfın bir özelliğidir. **Kullanıcı kararı, 2026-09-04.** | Vardiyaya göre süzmek isteyen okul sınıf sınıf seçer. Geri dönüş bir migration + bir filtre. |
| **K-G45-10** | `kvkk_aydinlatma` ve `health_data` metinlerinin **v3.0-2026-09** sürümü yayımlanır. | Aşı kartı / RAM raporu **taraması** health_data açık rızasına bağlı (Faz 1 E9), ama velinin onayladığı v2.0 metni yalnız "kan grubu, alerji, ilaç, diyet" sayıyor — taramayı KAPSAMIYOR. Rıza, kapsamadığı bir işlemeyi meşrulaştıramaz. **Kullanıcı kararı, 2026-09-04.** | Sürüm artınca tüm velilerin sağlık ve aydınlatma rızası "bayat" işaretlenir, yeniden onay istenir — bilinçli kabul edilen bedel. |
| **E14** | `upgrade_legal_texts_v3` **üç tipi de** ele alır; `photo` dalı YALNIZ aktif sürüm `null` iken (taze org) ve **`v2.0-2026-08` etiketiyle** satır ekler. | Fonksiyon iki tiple sınırlı kalsaydı `create_organization_with_setup` hem v2'yi hem v3'ü çağırırdı; ikisi AYNI transaction'da koştuğu için `yayinlandi_at` (= `now()`, transaction damgası) EŞİT olur ve "aktif sürüm" sıralaması `id desc` ile — yani **rastgele uuid** ile — çözülürdü. Taze org'un aktif metni yazı-tura ile v2.0 çıkabilirdi. | Yanlış çözümde taze org'lar eski aydınlatma metnini aktif gösterir; hata sessizdir, yalnız DB'de görülür. |
| **E15** | `pii.viewed` denetim kaydı **istemciden** `log_pii_view` ile yazılır, EF'ten değil. | G26'nın mevcut `child.guardian_phone` yolu ZATEN böyle çalışıyor (`grant execute … to authenticated`) — emsal budur. EF'ten yazmak `auth.uid()`/`current_role` zincirini service_role bağlamında yeniden kurmayı gerektirirdi. | Personel istemci çağrısını atlayarak kaydı düşürebilir — mevcut G26 yüzeyiyle AYNI risk, yeni bir açık DEĞİL. |
| **E16** | Dosya "Görüntüle" için **yeni RPC/EF aksiyonu YAZILMAZ**; tıklama anında `child_documents` üzerinden dar bir istemci sorgusu (tek satır, `file_path`) koşulur, ardından mevcut `signDocumentView(path)` çağrılır. | `file_path`'i roster ölçekli `get_document_compliance`'a eklemek PII'yi TÜM listeye yayardı (Faz 1 incelemecisinin itirazı). Personel `child_documents` üzerinde zaten `select` yetkisine sahip (RLS `child_documents_staff_select`). | Dosyası olan her belge için bir ek gidiş-dönüş — tıklama başına bir sorgu, ölçülebilir maliyet değil. |
| **E17** | Tebligat modalının veli-iletişim ek sorgusu (`fetchDocumentGuardianContacts`) RPC'ye TAŞINMAZ. | Faz 1'in R12(c) devri "tek gidiş-dönüş" cilasıydı, bir kırık değil. Sorgu bugün doğru çalışıyor ve RLS org-izole ediyor. | İki paralel sorgu bir yerine. Ölçülen bir yavaşlık YOK. |

**Kapsam dışı bırakılan, rapora yazılacak bulgu:** `children.special_education` bugün açık rıza
kapısı OLMADAN saklanıyor (Faz 1 Görev 2/7). Bu alan bir özel eğitim ihtiyacı beyanıdır ve KVKK
m.6 kapsamında özel nitelikli sayılabilir. Görev 2 aydınlatma metnine bu alanı AÇIKÇA yazar
(şeffaflık), ama **hukuki sebebini değiştirmez** — rıza kapısı eklemek ayrı bir karttır ve
kullanıcı kararı gerektirir.

---

## Dosya haritası

### Yeni dosyalar

| Dosya | Sorumluluk |
|---|---|
| `supabase/migrations/20260904100000_g45_hukuki_metin_v3.sql` | `upgrade_legal_texts_v3` + `create_organization_with_setup` yeniden tanımı + geri-dolum |
| `supabase/migrations/20260904110000_g45_pii_evrak_gorunumu.sql` | `log_pii_view` beyaz listesine `child_document x file_path` |
| `supabase/migrations/20260904120000_g45_katalog_sinirlari.sql` | `save_document_catalog` RPC-içi sınır doğrulaması + `document_catalog_org_idx` düşürülmesi |
| `supabase/tests/database/102_g45_hukuki_metin_v3.sql` | v3.0: geri-dolum, taze org, idempotans, panelden yayımlamış org'a dokunmama |
| `apps/web/src/components/ui/ilerleme-cubugu.tsx` | `IlerlemeCubugu` — `role="progressbar"`, `tone`, `size` |
| `apps/web/src/components/ui/uyari-kutusu.tsx` | `UyariKutusu` — `tone`, `icon`, `baslik`, `children` |
| `apps/web/src/features/documents/filtreler.ts` | URL ↔ filtre state dönüşümü + sıralama |
| `apps/web/src/features/documents/gecikme.ts` | İstanbul günü + gecikme gün sayısı (tek kaynak; Excel, tebligat ve matris buradan okur) |
| `apps/web/src/features/documents/components/evrak-hucre-menu.tsx` | Matris hücresinin dört durumlu menüsü |
| `apps/web/src/features/documents/components/evrak-satir-detay.tsx` | Satır genişletildiğinde belge başına ayrıntı |
| `apps/web/src/features/documents/components/cocuk-evrak-karti.tsx` | Çocuk detayı "Evraklar" sekmesinin gövdesi |
| `apps/web/src/features/settings/components/evrak-katalog-listesi.tsx` | `/settings/evrak` liste gövdesi |
| `apps/web/src/features/settings/components/evrak-katalog-dialog.tsx` | "Belge Ekle" dialogu |
| `apps/web/src/routes/settings/evrak.tsx` | `/settings/evrak` rotası (lazy) |
| `apps/web/tests/ui/ilerleme-cubugu.test.tsx` | Erişilebilirlik rolleri + tone varyantları |
| `apps/web/tests/ui/uyari-kutusu.test.tsx` | Erişilebilirlik + tone varyantları |
| `apps/web/tests/routes/settings-evrak.test.tsx` | Katalog ekranı: dört durum + düzenleme + ekleme + yetkisiz |

### Değişen dosyalar

| Dosya | Değişiklik |
|---|---|
| `apps/web/package.json` | `eslint-plugin-react-hooks` devDependency (Görev 1) |
| `apps/web/eslint.config.js` | react-hooks kural bloğu (Görev 1) |
| `apps/web/src/components/ui/dialog.tsx` | `DialogContent` `size` varyantı (`md`/`lg`) |
| `apps/web/src/routes/documents/index.tsx` | URL filtreleri, sınıf filtresi, sıralama, dördüncü Stat |
| `apps/web/src/features/documents/api.ts` | Sınıf filtresi, sıralama, `fetchDocumentFilePath`, `logDocumentFileView` |
| `apps/web/src/features/documents/messages.ts` | Yeni metin anahtarları (her görev kendi anahtarlarını ekler) |
| `apps/web/src/features/documents/components/evrak-ozet.tsx` | Dördüncü Stat + `IlerlemeCubugu` + Excel kolonları |
| `apps/web/src/features/documents/components/evrak-matrisi.tsx` | Dört durumlu hücre + menü + satır detayı + boş hücre |
| `apps/web/src/features/documents/components/tebligat-modal.tsx` | Gecikme ve son tarih bilgisi |
| `apps/web/src/features/settings/components/settings-tabs.tsx` | "Evrak" sekmesi |
| `apps/web/src/features/settings/ayar-dizini.ts` | `/settings/evrak` kayıtları |
| `apps/web/src/features/settings/messages.ts` | Katalog ekranı metinleri |
| `apps/web/src/routes/router.tsx` | `/settings/evrak` lazy rota |
| `apps/web/src/routes/children/detail.tsx` | "Evraklar" sekmesi + Genel sekmesine eksik rozeti |
| `apps/web/src/routes/dev/showcase.tsx` | İki yeni bileşenin bölümü |
| `apps/web/tests/routes/documents.test.tsx` | Yeni filtreler, dört durumlu hücre, sıralama, boş hücre |
| `apps/web/tests/routes/children-detail.test.tsx` | Evraklar sekmesi (tembel sorgu) |
| `apps/web/tests/features/documents-api.test.ts` | Yeni sarmalayıcılar |
| `supabase/tests/database/85_g31_hukuki_metin_v2.sql` | Taze-org kurulum yolunun v3.0'a kayması |
| `supabase/tests/database/100_g45_evrak_katalog.sql` | RPC-içi sınır doğrulaması assert'leri |
| `supabase/tests/database/101_g45_uyum.sql` | `eksik_evrak` teacher/parent dalları |
| `teknik-mimari.md` | §7.2r, §7.4, §9.3, §11.1, §16, §19 |
| `docs/audit/45-evrak-takibi.md` | Faz 2 kapanış bölümü |

### Görev sırası ve bağımlılıklar

```
Görev  1  eslint-plugin-react-hooks           (bağımsız — ÖNCE, sonraki her görevi korur)
Görev  2  hukuki metin v3.0                    (bağımsız)
Görev  3  IlerlemeCubugu + UyariKutusu + Dialog size   (5, 6, 9, 10 bunları tüketir)
Görev  4  dosya görüntüleme + pii.viewed        (7 ve 10 bunu tüketir)
Görev 4B  health_data rıza kapısı sürüm-duyarlı  (2'nin incelemesinde açıldı; 9'dan ÖNCE)
Görev  5  /documents veri katmanı (URL + sınıf + sıralama)
Görev  6  /documents özet şeridi                (3 ve 5'e bağlı)
Görev  7  /documents dört durumlu matris        (3, 4, 5'e bağlı)
Görev  8  tebligat modalı                       (5'e bağlı)
Görev  9  /settings/evrak katalog ekranı        (3'e bağlı)
Görev 9B  veli portalında bayat rıza görünür    (9'un doğrulamasında açıldı; 2+4B+9'un
          birlikte yarattığı çıkmazı kapatır)
Görev 10  çocuk detayı Evraklar sekmesi         (3, 4'e bağlı)
Görev 11  küçük borçlar (migration + assert)    (9'a bağlı)
Görev 12  doküman senkronu + kapanış raporu     (hepsine bağlı — SON)
```

---

## Görev 1: `eslint-plugin-react-hooks` kurulumu

**Neden bu görev var:** Faz 1'in son bulgusu `evrak-matrisi.tsx`'te koşullu bir `useMutation`
hook'uydu. Lint bunu YAKALAYAMADI çünkü `eslint-plugin-react-hooks` bu repoda kurulu değil.
Faz 2 boyunca çok sayıda yeni bileşen ve hook yazılacak — bekçi ÖNCE kurulmalı.

**Files:**
- Modify: `apps/web/package.json`
- Modify: `apps/web/eslint.config.js`

**Interfaces:**
- Consumes: yok (fazın ilk görevi).
- Produces: `npm run lint` artık `react-hooks/rules-of-hooks` ihlallerinde KIRMIZI düşer.
  Sonraki her görev bu bekçiyle korunur.

- [ ] **Adım 1: Paketi kur**

`apps/web` içinde:

```bash
npm install --save-dev eslint-plugin-react-hooks@7.1.1
```

Sürüm SABİTLENİR (`^` YOK) — bu repoda ESLint 10 kullanılıyor ve 7.1.1 peer aralığı
`^10.0.0`'ı kapsıyor. `package.json`'da `devDependencies` altına düştüğünü doğrula.

- [ ] **Adım 2: Kırmızı kanıt — bekçi olmadan hatanın görünmediğini göster**

Önce ihlali geri getir (geçici): `apps/web/src/features/documents/components/evrak-matrisi.tsx`
içindeki `if (!belge.gerekli) { … }` erken dönüşünü `const mutation = useMutation(…)`
satırının ÜSTÜNE taşı. Sonra:

```bash
npm run lint
```

Beklenen: **çıktı YOK** (bugünkü hâl — kural olmadığı için ihlal görünmez).
Bu adım, kuralın gerçekten yeni bir şey yakaladığını kanıtlar. İhlali HENÜZ geri alma.

- [ ] **Adım 3: Kuralı `eslint.config.js`'e ekle**

Dosyanın başına import ekle:

```js
import reactHooks from 'eslint-plugin-react-hooks';
```

`files: ['src/**/*.{ts,tsx}']` bloğunun HEMEN ARDINA yeni bir blok ekle (mevcut bloğa
karıştırma — o blok `no-restricted-globals`/`no-console` kurallarının evi):

```js
  {
    // G45 Faz 2 Görev 1 — react-hooks bekçisi. Faz 1'in son bulgusu
    // (evrak-matrisi.tsx'te useMutation'dan ÖNCE duran koşullu erken dönüş)
    // lint'ten geçmişti: bu kural kurulu DEĞİLDİ. Kural artık kurulu.
    //
    // KAPSAM BİLİNÇLİ OLARAK DAR: eslint-plugin-react-hooks v7'nin
    // `recommended-latest` ön ayarı React Compiler kurallarını da açar
    // (set-state-in-effect, immutability vb.) — bunlar bu kod tabanında
    // yüzlerce uyarı üretir ve HİÇBİRİ Faz 1'in gerçek hatası değildir.
    // Yalnız gerçek hatayı yakalayan kural açılır.
    files: ['src/**/*.{ts,tsx}'],
    plugins: { 'react-hooks': reactHooks },
    rules: {
      'react-hooks/rules-of-hooks': 'error',
    },
  },
```

- [ ] **Adım 4: Kuralın ihlali YAKALADIĞINI doğrula (mutasyon kanıtı)**

Adım 2'deki geçici ihlal HÂLÂ yerinde iken:

```bash
npm run lint
```

Beklenen: `evrak-matrisi.tsx` satırında
`React Hook "useMutation" is called conditionally` benzeri bir **error** ve sıfırdan farklı
çıkış kodu. Bu çıktıyı rapora AYNEN yapıştır.

- [ ] **Adım 5: Geçici ihlali geri al ve temizliği doğrula**

`git checkout -- src/features/documents/components/evrak-matrisi.tsx` ile ihlali geri al
(bu dosya bu görevde DEĞİŞMEZ). Sonra:

```bash
npm run lint
```

Beklenen: **çıktı YOK**. Eğer repoda başka bir `rules-of-hooks` ihlali çıkarsa:
- İhlal gerçekse **bu görevde düzelt** (koşullu hook gerçek bir hatadır, ertelenmez).
- Düzeltmelerin her biri rapora ayrı ayrı yazılır (dosya:satır + ne yapıldı).

- [ ] **Adım 6: `exhaustive-deps` ölçümü ve kararı**

Kuralı geçici olarak ekleyip ölç:

```bash
npx eslint src --rule '{"react-hooks/exhaustive-deps":"warn"}' --format compact 2>&1 | tail -5
```

Karar kuralı (uygulayıcı bu kuralı UYGULAR, yeniden yorumlamaz):
- Uyarı sayısı **0 ise** → `'react-hooks/exhaustive-deps': 'error'` satırını Adım 3'teki bloğa
  kalıcı olarak ekle.
- Uyarı sayısı **0'dan büyükse** → kuralı EKLEME. Bunun yerine Adım 3'teki bloğun yorumuna
  şu satırı ekle: `// exhaustive-deps AÇILMADI: ölçümde N uyarı çıktı (2026-09-04);` —
  `N`'i gerçek sayıyla doldur. Sayıyı ve ilk beş dosyayı rapora yaz; bu Faz 2 kapanış
  raporunun "devir" listesine girecek.

Gerekçe: bu repoda `npm run lint` çıktısının BOŞ olması bir kültür kuralıdır. Var olan
uyarıları görev kapsamı dışında düzeltmek CLAUDE.md'nin "kapsam dışını DÜZELTME" kuralını çiğner.

- [ ] **Adım 7: Tam süit**

```bash
npm run lint && npm run build && npm run test && npm run check:bundle
```

pgTAP bu görevde DEĞİŞMEZ, yine de bir kez koş: `npx -y supabase@2.116.0 test db`.

- [ ] **Adım 8: Commit**

```bash
git add apps/web/package.json apps/web/package-lock.json apps/web/eslint.config.js
git commit -m "chore(lint): G45 Faz 2 Görev 1 — react-hooks bekçisi kuruldu

Faz 1'in son bulgusu (koşullu useMutation) lint'ten geçmişti; kural kurulu
değildi. eslint-plugin-react-hooks@7.1.1 eklendi, yalnız rules-of-hooks
açıldı. React Compiler ön ayarı bilinçli olarak açılmadı.

Co-Authored-By: Claude Opus 5 (1M context) <noreply@anthropic.com>"
```

---

## Görev 2: Hukuki metin v3.0 — aşı kartı ve RAM taraması rıza kapsamına giriyor

**Neden bu görev var:** Faz 1 Görev 9, `asi-karti` ve `ram-heyet-raporu` **taramalarının**
yüklenmesini velinin `health_data` açık rızasına bağladı (`riza_yok`, 403). Ama velinin
onayladığı v2.0 metni yalnız "kan grubu, alerji, kronik hastalık, ilaç, diyet, acil durum
protokolü" sayıyor — **belge taraması bu listede YOK**. Bir rıza, kapsamadığı bir işlemeyi
meşrulaştıramaz. Görev 9'un `/settings/evrak` ekranı okullara `dosya_izinli`'yi açma imkânı
verdiği anda bu boşluk gerçek hâle gelir; bu yüzden metin ONDAN ÖNCE düzeltilir.

**Files:**
- Create: `supabase/migrations/20260904100000_g45_hukuki_metin_v3.sql`
- Create: `supabase/tests/database/102_g45_hukuki_metin_v3.sql`
- Modify: `supabase/tests/database/85_g31_hukuki_metin_v2.sql`

**Interfaces:**
- Consumes: `public.upgrade_legal_texts_v2(uuid, uuid)` (G31, `20260826100000`) — emsal iskelet.
- Produces: `public.upgrade_legal_texts_v3(uuid, uuid) returns int` — DEFINER, `search_path=public`,
  `service_role`'e execute; `create_organization_with_setup` artık bunu çağırır.

**⚠ Hukuki çerçeve (migration başına AYNEN yazılacak):** bu metinler mevzuat aktarımına dayalı
en iyi çaba ürünüdür, **hukuki tavsiye DEĞİLDİR** — yayın öncesi hukukçu incelemesi önerilir.
Metin **mevcut işleyişi** anlatır, olması umulanı değil.

- [ ] **Adım 1: Emsali oku**

`supabase/migrations/20260826100000_g31_hukuki_metin_v2.sql` dosyasını BAŞTAN SONA oku.
Yeni migration onun iskeletini birebir izler: Bölüm 1 yardımcı fonksiyon, Bölüm 2 geri-dolum
döngüsü, Bölüm 3 `create_organization_with_setup` yeniden tanımı, Bölüm 4 ACL.
G31'in `photo` metnini (v2.0-2026-08) buradan **birebir kopyalayacaksın** — E14 gereği.

- [ ] **Adım 2: Kırmızı test — `102_g45_hukuki_metin_v3.sql`**

Yeni dosya, `85_g31_hukuki_metin_v2.sql`'in fikstür kalıbını izler (iki org, biri
`create_organization_with_setup` ile taze kurulur). `select plan(14);` ile açılır.

Assert listesi (numaralar dosyada yorumla işaretlenir):

1. `has_function('public','upgrade_legal_texts_v3', array['uuid','uuid'], …)`
2. `prosecdef = true` (SECURITY DEFINER)
3. `proconfig` `search_path=public` içerir
4. `has_function_privilege('anon', …, 'EXECUTE')` = `false`
5. `has_function_privilege('authenticated', …, 'EXECUTE')` = `false`
6. `has_function_privilege('service_role', …, 'EXECUTE')` = `true`
7. Geri-dolum: v2.0 taşıyan mevcut org'da çağrıldıktan sonra
   `kvkk_aydinlatma` için `surum='v3.0-2026-09'` satırı 1 tanedir
8. Aynı org'da `health_data` için de v3.0 satırı 1 tanedir
9. Aynı org'da **`photo` için v3.0 satırı YOKTUR** (E14 — photo dalı yalnız `null` iken yazar)
10. İkinci çağrı idempotanttır: fonksiyon `0` döner ve satır sayısı DEĞİŞMEZ
11. Panelden kendi metnini yayımlamış org (aktif sürüm `v9.9-okul`) ATLANIR — v3.0 satırı doğmaz
12. Taze org (`create_organization_with_setup`): `kvkk_aydinlatma` aktif sürümü `v3.0-2026-09`
    ("aktif" = `order by yayinlandi_at desc, id desc limit 1`)
13. Taze org: `photo` satırı VARDIR ve sürümü `v2.0-2026-08`'dir
14. v3.0 `health_data` metni `'RAM'` ve `'aşı kartı'` dizgelerini İÇERİR
    (`icerik ilike '%RAM%'` ve `icerik ilike '%aşı kartı%'`)

Koş:

```bash
npx -y supabase@2.116.0 db reset && npx -y supabase@2.116.0 test db
```

Beklenen: `102_g45_hukuki_metin_v3.sql` KIRMIZI — ilk assert
`function upgrade_legal_texts_v3(uuid, uuid) does not exist` ile düşer.

- [ ] **Adım 3: Migration — Bölüm 1 (fonksiyon iskeleti ve guard'lar)**

`supabase/migrations/20260904100000_g45_hukuki_metin_v3.sql`:

```sql
-- G45 Faz 2 Görev 2 — Hukuki metin paketi v3.0-2026-09: aydınlatma
-- (kvkk_aydinlatma) + sağlık rızası (health_data) için YENİ sürüm satırı.
--
-- NEDEN: Faz 1 Görev 9 (20260903100000 katalog + manage-child-documents EF)
-- `asi-karti` ve `ram-heyet-raporu` TARAMALARININ yüklenmesini health_data
-- açık rızasına bağladı (`riza_yok`, 403). v2.0 rıza metni yalnız kan grubu/
-- alerji/kronik hastalık/ilaç/diyet/acil protokol sayıyor — BELGE TARAMASI
-- o listede YOK. Rıza kapsamadığı işlemeyi meşrulaştıramaz (K-G45-10,
-- kullanıcı kararı 2026-09-04).
--
-- ⚠ ÇERÇEVE: bu metinler mevzuat aktarımına dayalı EN İYİ ÇABA ürünüdür,
-- HUKUKİ TAVSİYE DEĞİLDİR — yayın öncesi hukukçu incelemesi ÖNERİLİR.
-- Metin MEVCUT İŞLEYİŞİ anlatır, olması umulanı DEĞİL.
--
-- E14 (plan kararı) — photo dalı BU fonksiyonda da vardır ama YALNIZ aktif
-- sürüm NULL iken (taze org) ve 'v2.0-2026-08' ETİKETİYLE yazar. Gerekçe:
-- create_organization_with_setup hem v2 hem v3 çağırsaydı ikisi AYNI
-- transaction'da koşar, yayinlandi_at (= now(), transaction damgası) EŞİT
-- olur ve "aktif sürüm" sıralaması `id desc` — yani RASTGELE uuid — ile
-- çözülürdü; taze org'un aktif metni yazı-tura ile v2.0 çıkabilirdi.
-- Mevcut org'un photo rızası BİLEREK bayatlatılmaz (metni değişmedi).
--
-- GERİ ALMA (ters sırada):
--   -- create_organization_with_setup: 20260826100000_g31_hukuki_metin_v2.sql
--   -- Bölüm 4'teki ÖNCEKİ gövde (upgrade_legal_texts_v2 çağrılı)
--   -- `create or replace` ile geri yüklenir; ACL AYNI kalır.
--   delete from legal_texts where surum = 'v3.0-2026-09';
--   drop function if exists public.upgrade_legal_texts_v3(uuid, uuid);
--   -- supabase/tests/database/102_g45_hukuki_metin_v3.sql silinir.
--   -- supabase/tests/database/85_g31_hukuki_metin_v2.sql'in taze-org
--   -- assert'leri v2.0'a geri alınır.

-- ════════════════════════════════════════════════════════════════════
-- Bölüm 1 — yardımcı fonksiyon (tek doğru kaynak).
-- ════════════════════════════════════════════════════════════════════
create or replace function public.upgrade_legal_texts_v3(p_org uuid, p_created_by uuid)
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  v_eklenen int := 0;
  v_delta int;
  v_aktif_surum text;
begin
  if p_org is null or p_created_by is null then
    return 0;
  end if;
```

- [ ] **Adım 4: Migration — `kvkk_aydinlatma` v3.0 metni**

Aynı fonksiyonun içine devam. Metin, G31'in v2.0 metninin **tamamıdır**; yalnız iki bölümü
değişmiştir (aşağıda ⟪⟫ ile işaretli cümleler YENİ; kalan her satır v2.0'dan BİREBİR
kopyalanır — kopyalarken hiçbir kelimeyi değiştirme):

```sql
  -- kvkk_aydinlatma ──────────────────────────────────────────────────
  select lt.surum into v_aktif_surum
    from legal_texts lt
   where lt.organization_id = p_org and lt.consent_type = 'kvkk_aydinlatma'
   order by lt.yayinlandi_at desc, lt.id desc
   limit 1;

  insert into legal_texts (organization_id, consent_type, surum, icerik, created_by)
  select p_org, 'kvkk_aydinlatma', 'v3.0-2026-09', $metin$…$metin$, p_created_by
  where (v_aktif_surum is null or v_aktif_surum in ('v1.0-2026-08', 'v2.0-2026-08'))
    and not exists (
      select 1 from legal_texts
       where organization_id = p_org and consent_type = 'kvkk_aydinlatma' and surum = 'v3.0-2026-09'
    );
  get diagnostics v_delta = row_count;
  v_eklenen := v_eklenen + v_delta;
```

**Metin nasıl üretilir (adım adım — serbest yazım YOK):**

1. `sed -n '/kvkk_aydinlatma., .v2.0-2026-08./,/^  where (v_aktif_surum/p' supabase/migrations/20260826100000_g31_hukuki_metin_v2.sql`
   ile v2.0 metnini ekrana dök (yaklaşık 40 satır, `$metin$` ile `$metin$` arası).
2. Bu metni yeni migration'a **karakteri karakterine** kopyala.
3. Kopyanın İÇİNDE yalnız aşağıdaki iki bölümü değiştir. Başka HİÇBİR satıra dokunma —
   kelime düzeltmesi, yazım düzeltmesi, kısaltma YAPMA.
4. Doğrula: iki metni geçici dosyalara yazıp `diff` al. **Yalnız aşağıda listelenen satırlar
   farklı çıkmalıdır.** Fazladan fark varsa kopyalama hatalıdır — düzelt ve diff'i tekrarla.
   `diff` çıktısını rapora yapıştır.

**Değişiklik 1 — `KAYIT VE KABUL` bölümü.** Bu bölümün dört satırı şöyle olur:

```
Hangi veriler: Çocuğunuzun adı, soyadı, doğum tarihi, cinsiyeti, T.C. kimlik numarası (yalnız istenirse, opsiyoneldir), sınıf/şube bilgisi, kayıt durumu; sizin ve varsa diğer velilerin/vasilerin adı, soyadı, telefonu, e-postası, yakınlık dereceniz; acil durumda ulaşılacak kişilerin adı, yakınlığı, telefonu ve teslim alma yetkisi; kayıt evrakının tür bazında teslim durumu, teslim tarihi, son teslim tarihi ve varsa okul idaresinin düzeltme notu; çocuğunuzun özel eğitim ihtiyacı bulunup bulunmadığı beyanı (yalnız RAM raporunun istenip istenmeyeceğini belirlemek için).
Toplama yöntemi: Kayıt formu, görüşme ve okula teslim edilen belgeler yoluyla, otomatik olmayan yolla. Okulunuz tercih ederse, teslim ettiğiniz belgelerin taranmış bir kopyası da saklanabilir; hangi belgelerde bunun yapılacağını okul belirler ve aşı kartı ile RAM raporu için ayrıca açık rızanız aranır (aşağıdaki "Sağlık Bilgileri" bölümüne bakınız).
Amaç: Kaydınızın yapılması, sınıf atamasının gerçekleştirilmesi, acil durumlarda hızlı iletişim kurulması, kayıt evrakının takibi ve eksik evrakın size hatırlatılması.
Hukuki sebep: KVKK m.5/2-(c) sözleşmenin kurulması/ifasıyla doğrudan ilgili olması (okul-veli kayıt ilişkisi) ve m.5/2-(ç) hukuki yükümlülük (eğitim mevzuatının kayıt/evrak gereklilikleri).
```

**Değişiklik 2 — `SAĞLIK BİLGİLERİ (ÖZEL NİTELİKLİ VERİ)` bölümü.** İlk iki satır şöyle olur
(kalan satırlar — Amaç / Hukuki sebep / Kimlerle paylaşılır / Erişim kaydı — v2.0'dan BİREBİR):

```
Hangi veriler: Kan grubu, alerjiler, kronik hastalıklar, düzenli kullanılan ilaçlar, diyet notu, acil durum protokolü, verilen ilaç kayıtları; ayrıca — yalnız okulunuz bu seçeneği açtıysa ve siz açık rıza verdiyseniz — çocuğunuzun aşı kartının ve varsa RAM (Rehberlik ve Araştırma Merkezi) özel eğitim değerlendirme kurulu raporunun taranmış kopyası ile bu belgelerin içerdiği bilgiler.
Toplama yöntemi: Sizin doldurduğunuz form veya personelle görüşme yoluyla, otomatik olmayan yolla — YALNIZCA ayrıca vereceğiniz açık rıza ile. Aşı kartı ve RAM raporunun taranmış kopyası, yalnız açık rıza verdiyseniz saklanır; rıza vermezseniz belgeyi okula elden teslim etmeniz yeterlidir ve sistemde yalnızca "teslim edildi" işareti tutulur.
```

- [ ] **Adım 5: Migration — `health_data` v3.0 metni**

```sql
  -- health_data ──────────────────────────────────────────────────────
  select lt.surum into v_aktif_surum
    from legal_texts lt
   where lt.organization_id = p_org and lt.consent_type = 'health_data'
   order by lt.yayinlandi_at desc, lt.id desc
   limit 1;

  insert into legal_texts (organization_id, consent_type, surum, icerik, created_by)
  select p_org, 'health_data', 'v3.0-2026-09', $metin$Açık Rıza Beyanı — Sağlık Verisi

Aşağıdaki kişisel sağlık verilerimin işlenmesine, KVKK m.6/3-(a) uyarınca açık rızamla onay veriyorum:
- Kan grubu
- Alerjiler
- Kronik hastalıklar
- Düzenli kullanılan ilaçlar
- Diyet/beslenme notu
- Acil durum protokolü ve notu
- Çocuğumun aşı kartının taranmış kopyası ve bu belgenin içerdiği aşı bilgileri
- Varsa RAM (Rehberlik ve Araştırma Merkezi) özel eğitim değerlendirme kurulu raporunun taranmış kopyası ve bu raporun içerdiği değerlendirme bilgileri

Amaç: Çocuğumun okuldaki sağlığının ve güvenliğinin sağlanması — acil durumda doğru müdahale edilmesi, beslenme planının uyarlanması, ilgili öğretmen/personelin bilgilendirilmesi; aşı kartı ve RAM raporu bakımından ayrıca kayıt evrakının eksiksiz olduğunun belgelenmesi ve mevzuatın gerektirdiği hâllerde ibraz edilebilmesi.

Belgelerin taranması zorunlu değildir: Aşı kartını ve RAM raporunu okula elden teslim etmeniz yeterlidir. Bu rızayı vermezseniz belgenin taranmış kopyası sisteme YÜKLENEMEZ ve saklanmaz; sistemde yalnızca belgenin "teslim edildi" işareti tutulur. Bu işaretin kendisi bir sağlık verisi değildir ve rızaya bağlı değildir.

Kimlerle paylaşılır: Bu veriler yalnızca çocuğumun öğretmeni ve ilgili okul personeli ile paylaşılır; hiçbir üçüncü tarafla paylaşılmaz.

Rıza vermezsem: Yukarıdaki sağlık alanları boş kalır, okul tarafından toplanmaz; aşı kartı ve RAM raporunun taranmış kopyası saklanmaz. Bu durumda okulun acil durumdaki müdahale imkânının kısıtlanabileceğini biliyorum.

Geri alma hakkım: Bu rızamı istediğim zaman, ileriye dönük olarak, uygulamadaki gizlilik ekranından veya okul idaresine yazılı başvuruda bulunarak geri çekebilirim. Geri çekme, geri çekme tarihinden önceki işlemlerin hukuka uygunluğunu etkilemez.$metin$, p_created_by
  where (v_aktif_surum is null or v_aktif_surum in ('v1.0-2026-08', 'v2.0-2026-08'))
    and not exists (
      select 1 from legal_texts
       where organization_id = p_org and consent_type = 'health_data' and surum = 'v3.0-2026-09'
    );
  get diagnostics v_delta = row_count;
  v_eklenen := v_eklenen + v_delta;
```

- [ ] **Adım 6: Migration — `photo` dalı (E14) ve fonksiyonun kapanışı**

```sql
  -- photo — E14: metin DEĞİŞMEDİ, bu yüzden mevcut org'un rızası BAYATLATILMAZ.
  -- Bu dal YALNIZ aktif sürüm NULL iken (taze org, create_organization_with_
  -- setup yolu) çalışır ve G31'in 'v2.0-2026-08' ETİKETİNİ kullanır —
  -- böylece taze org ile mevcut org AYNI sürüm etiketinde buluşur.
  select lt.surum into v_aktif_surum
    from legal_texts lt
   where lt.organization_id = p_org and lt.consent_type = 'photo'
   order by lt.yayinlandi_at desc, lt.id desc
   limit 1;

  insert into legal_texts (organization_id, consent_type, surum, icerik, created_by)
  select p_org, 'photo', 'v2.0-2026-08', $metin$…$metin$, p_created_by
  where v_aktif_surum is null
    and not exists (
      select 1 from legal_texts
       where organization_id = p_org and consent_type = 'photo' and surum = 'v2.0-2026-08'
    );
  get diagnostics v_delta = row_count;
  v_eklenen := v_eklenen + v_delta;

  return v_eklenen;
end;
$$;
```

`photo` metni için de Adım 4'ün dört adımlı kopyalama yordamı geçerlidir — kaynak
`20260826100000_g31_hukuki_metin_v2.sql`'deki `'photo', 'v2.0-2026-08'` insert'inin
`$metin$…$metin$` gövdesidir ve **hiçbir kelimesi değişmez**. `diff` ile doğrula: fark
SIFIR olmalıdır (photo metni bu fazda içerik olarak DEĞİŞMİYOR, yalnız taze org'a
tohumlanma yolu değişiyor).

```sql

-- G40 grant modeli — üçlü revoke ZORUNLU; service_role KAPSANMAZ (çağıran
-- create_organization_with_setup DEFINER'dır, ayrıca backfill service_role
-- ile koşar). Emsal: 20260826100000_g31_hukuki_metin_v2.sql.
revoke all on function public.upgrade_legal_texts_v3(uuid, uuid)
  from public, anon, authenticated;
grant execute on function public.upgrade_legal_texts_v3(uuid, uuid) to service_role;
```

- [ ] **Adım 7: Migration — Bölüm 2 geri-dolum + Bölüm 3 kurulum fonksiyonu**

Geri-dolum döngüsü `20260826100000_g31_hukuki_metin_v2.sql`'in Bölüm 2'siyle AYNI kalıptır:
her org için o org'un ilk owner'ını bulup `upgrade_legal_texts_v3(org, owner)` çağırır.
O dosyadaki döngüyü OKU ve BİREBİR uyarla (yalnız fonksiyon adı değişir).

Bölüm 3: `create_organization_with_setup` `create or replace` ile yeniden tanımlanır.
Gövde `20260826100000`'dekiyle **BİREBİR AYNI**, TEK fark
`perform upgrade_legal_texts_v2(...)` → `perform upgrade_legal_texts_v3(...)`.
ACL satırları (G31'in Bölüm 4'ü) AYNEN tekrar basılır.

- [ ] **Adım 8: `85_g31_hukuki_metin_v2.sql`'i güncelle**

`create_organization_with_setup` artık v3'ü çağırdığından, o dosyanın **taze org kurulum
yolunu** ölçen assert'leri kayar. Dosyayı oku, yalnız şu iki sınıfı düzelt:
- Taze org'da `surum='v2.0-2026-08'` satır sayısını `3` bekleyen assert → artık `1`
  (yalnız `photo`).
- Taze org'da aktif `kvkk_aydinlatma` sürümünü `v2.0-2026-08` bekleyen assert → `v3.0-2026-09`.

`upgrade_legal_texts_v2`'yi DOĞRUDAN çağıran assert'lere DOKUNMA — o fonksiyon düşürülmedi,
davranışı DEĞİŞMEDİ, testleri geçerliliğini korur. Değiştirdiğin her assert'in yanına
`-- G45 Faz 2 Görev 2: create_organization_with_setup artık v3 çağırıyor` yorumunu düş.

- [ ] **Adım 9: Yeşil koşu**

```bash
npx -y supabase@2.116.0 db reset && npx -y supabase@2.116.0 test db
```

Beklenen: `Result: PASS`, dosya sayısı 105 → **106**, test sayısı 5343 → **5357**
(102 dosyasının 14 assert'i; 85'te sayı DEĞİŞMEZ, yalnız beklentiler kayar).
Gerçek sayılar farklıysa raporda AÇIKLA — tahmin etme, koştuğun çıktıyı yapıştır.

- [ ] **Adım 10: Mutasyon kanıtı**

`upgrade_legal_texts_v3` içindeki `health_data` guard'ını geçici olarak
`where false and (…)` yap, `db reset` + `test db` koş. Assert 8 ve 14 KIRMIZI düşmeli.
Geri al ve yeniden yeşile al. Komut ve çıktıyı rapora yaz.

- [ ] **Adım 11: Commit**

```bash
git add supabase/migrations/20260904100000_g45_hukuki_metin_v3.sql \
        supabase/tests/database/102_g45_hukuki_metin_v3.sql \
        supabase/tests/database/85_g31_hukuki_metin_v2.sql
git commit -m "feat(evrak): G45 Faz 2 Görev 2 — hukuki metin v3.0, aşı/RAM taraması rıza kapsamına girdi

Faz 1 aşı kartı ve RAM raporu taramasını health_data açık rızasına bağlamıştı;
velinin onayladığı v2.0 metni belge taramasını KAPSAMIYORDU. kvkk_aydinlatma
ve health_data v3.0-2026-09 sürümü yayımlandı (K-G45-10). photo metni
değişmediği için o rıza bilerek bayatlatılmadı (E14).

Co-Authored-By: Claude Opus 5 (1M context) <noreply@anthropic.com>"
```

---

## Görev 3: `IlerlemeCubugu`, `UyariKutusu` ve `DialogContent size`

**Files:**
- Create: `apps/web/src/components/ui/ilerleme-cubugu.tsx`
- Create: `apps/web/src/components/ui/uyari-kutusu.tsx`
- Create: `apps/web/tests/ui/ilerleme-cubugu.test.tsx`
- Create: `apps/web/tests/ui/uyari-kutusu.test.tsx`
- Modify: `apps/web/src/components/ui/dialog.tsx`
- Modify: `apps/web/src/routes/dev/showcase.tsx`

**Interfaces:**
- Consumes: `cn` (`src/lib/cn.ts`), `cva` (`class-variance-authority`), mevcut `ui/` kalıbı.
- Produces:
  - `IlerlemeCubugu({ deger, enBuyuk?, tone?, size?, etiket?, className? })` —
    `deger: number`, `enBuyuk: number = 100`, `tone: 'default'|'success'|'warning'|'danger'`,
    `size: 'sm'|'md'`, `etiket: string` (erişilebilir ad; `aria-label`).
  - `UyariKutusu({ tone, icon?, baslik?, children, className? })` —
    `tone: 'info'|'warning'|'danger'|'success'`.
  - `DialogContent` yeni `size?: 'md'|'lg'` prop'u (varsayılan `md`, bugünkü `max-w-md`).

- [ ] **Adım 1: Mevcut kalıbı oku**

`apps/web/src/components/ui/stat.tsx` ve `apps/web/src/components/ui/badge.tsx` dosyalarını oku —
yeni iki bileşen bu kalıbı izler: `cva` varyantları + `forwardRef` + `cn` birleştirmesi +
dosya başında ne olduğunu anlatan Türkçe yorum. Renkler yalnız token: `semantic-success`,
`semantic-warning`, `semantic-danger`, `natural-*`. Ham hex YASAK.

- [ ] **Adım 2: Kırmızı test — `tests/ui/ilerleme-cubugu.test.tsx`**

```tsx
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { IlerlemeCubugu } from '../../src/components/ui/ilerleme-cubugu';

describe('IlerlemeCubugu', () => {
  it('progressbar rolü ve aria değerlerini taşır', () => {
    render(<IlerlemeCubugu deger={42} etiket="Evrak uyumu" />);
    const cubuk = screen.getByRole('progressbar', { name: 'Evrak uyumu' });
    expect(cubuk).toHaveAttribute('aria-valuenow', '42');
    expect(cubuk).toHaveAttribute('aria-valuemin', '0');
    expect(cubuk).toHaveAttribute('aria-valuemax', '100');
  });

  it('enBuyuk verildiğinde aria-valuemax onu yansıtır', () => {
    render(<IlerlemeCubugu deger={3} enBuyuk={9} etiket="Belgeler" />);
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuemax', '9');
  });

  it('sınır dışı değerleri kırpar', () => {
    render(<IlerlemeCubugu deger={-5} etiket="Alt sınır" />);
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '0');
  });

  it('tone dolgu sınıfını değiştirir', () => {
    const { container } = render(<IlerlemeCubugu deger={50} tone="danger" etiket="Gecikme" />);
    const dolgu = container.querySelector('[data-testid="ilerleme-dolgu"]');
    expect(dolgu?.className).toContain('bg-semantic-danger');
  });
});
```

- [ ] **Adım 3: Testin kırmızı düştüğünü doğrula**

```bash
npm run test -- tests/ui/ilerleme-cubugu.test.tsx
```

Beklenen: `Failed to resolve import "../../src/components/ui/ilerleme-cubugu"`.

- [ ] **Adım 4: `IlerlemeCubugu` uygulaması**

```tsx
import { forwardRef } from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '../../lib/cn';

// components/ui/ilerleme-cubugu.tsx — G45 Faz 2 (spec §7). evrak-ozet.tsx'te
// el yazımı duran ilerleme çubuğunun bileşene çıkarılmış hâli. Dinamik
// genişlik `style={{ width }}` ile verilir: design-guard'ın ARBITRARY_PX
// kuralı Tailwind sınıfını (`w-[42%]`) yasaklar, satır içi stil onaylı yoldur.
const dolguBicim = cva('h-full rounded-full transition-all', {
  variants: {
    tone: {
      default: 'bg-natural-sage',
      success: 'bg-semantic-success',
      warning: 'bg-semantic-warning',
      danger: 'bg-semantic-danger',
    },
  },
  defaultVariants: { tone: 'default' },
});

const kanalBicim = cva('w-full overflow-hidden rounded-full bg-natural-border-subtle', {
  variants: { size: { sm: 'h-1.5', md: 'h-2' } },
  defaultVariants: { size: 'md' },
});

export interface IlerlemeCubuguProps
  extends VariantProps<typeof dolguBicim>,
    VariantProps<typeof kanalBicim> {
  deger: number;
  enBuyuk?: number;
  etiket: string;
  className?: string;
}

export const IlerlemeCubugu = forwardRef<HTMLDivElement, IlerlemeCubuguProps>(
  ({ deger, enBuyuk = 100, tone, size, etiket, className }, ref) => {
    const ustSinir = enBuyuk > 0 ? enBuyuk : 100;
    const kirpilmis = Math.min(Math.max(deger, 0), ustSinir);
    const yuzde = (kirpilmis / ustSinir) * 100;

    return (
      <div
        ref={ref}
        role="progressbar"
        aria-label={etiket}
        aria-valuenow={kirpilmis}
        aria-valuemin={0}
        aria-valuemax={ustSinir}
        className={cn(kanalBicim({ size }), className)}
      >
        <div data-testid="ilerleme-dolgu" className={dolguBicim({ tone })} style={{ width: `${yuzde}%` }} />
      </div>
    );
  },
);
IlerlemeCubugu.displayName = 'IlerlemeCubugu';
```

- [ ] **Adım 5: Kırmızı test — `tests/ui/uyari-kutusu.test.tsx`**

```tsx
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { UyariKutusu } from '../../src/components/ui/uyari-kutusu';

describe('UyariKutusu', () => {
  it('başlık ve içeriği gösterir', () => {
    render(<UyariKutusu tone="warning" baslik="Dikkat">Aşı kartı eksik.</UyariKutusu>);
    expect(screen.getByText('Dikkat')).toBeInTheDocument();
    expect(screen.getByText('Aşı kartı eksik.')).toBeInTheDocument();
  });

  it('danger tone için role="alert" taşır', () => {
    render(<UyariKutusu tone="danger">Belge süresi doldu.</UyariKutusu>);
    expect(screen.getByRole('alert')).toHaveTextContent('Belge süresi doldu.');
  });

  it('info tone için role="alert" TAŞIMAZ (durum bildirimi, alarm değil)', () => {
    render(<UyariKutusu tone="info">Bilgilendirme.</UyariKutusu>);
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('tone kutu sınıfını değiştirir', () => {
    const { container } = render(<UyariKutusu tone="success">Tamam.</UyariKutusu>);
    expect(container.firstElementChild?.className).toContain('bg-semantic-success-bg');
  });
});
```

- [ ] **Adım 6: `UyariKutusu` uygulaması**

```tsx
import { forwardRef, type ReactNode } from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '../../lib/cn';

// components/ui/uyari-kutusu.tsx — G45 Faz 2 (spec §7). Bugün üç ayrı yerde
// elle yazılan uyarı deseninin (lottery/components/aday-karti.tsx,
// routes/on-kayit/form.tsx, features/media/components/photo-section.tsx)
// tek cva'sı. `danger` tonu role="alert" alır — ekran okuyucu için gerçek
// alarm yalnız budur; info/success/warning sessiz kalır.
const kutuBicim = cva('flex gap-3 rounded-xl border p-3 text-caption', {
  variants: {
    tone: {
      info: 'border-natural-border-subtle bg-natural-cream text-natural-text-secondary',
      success: 'border-semantic-success/30 bg-semantic-success-bg text-semantic-success',
      warning: 'border-semantic-warning/30 bg-semantic-warning-bg text-semantic-warning',
      danger: 'border-semantic-danger/30 bg-semantic-danger-bg text-semantic-danger',
    },
  },
  defaultVariants: { tone: 'info' },
});

export interface UyariKutusuProps extends VariantProps<typeof kutuBicim> {
  icon?: ReactNode;
  baslik?: string;
  children: ReactNode;
  className?: string;
}

export const UyariKutusu = forwardRef<HTMLDivElement, UyariKutusuProps>(
  ({ tone, icon, baslik, children, className }, ref) => (
    <div ref={ref} role={tone === 'danger' ? 'alert' : undefined} className={cn(kutuBicim({ tone }), className)}>
      {icon ? <span aria-hidden className="mt-0.5 shrink-0">{icon}</span> : null}
      <div className="flex flex-col gap-1">
        {baslik ? <span className="font-semibold">{baslik}</span> : null}
        <div>{children}</div>
      </div>
    </div>
  ),
);
UyariKutusu.displayName = 'UyariKutusu';
```

- [ ] **Adım 7: `DialogContent size` varyantı**

`apps/web/src/components/ui/dialog.tsx` içindeki `DialogContent`'i oku. Bugün genişlik, uzun bir
sabit sınıf dizesinin içindeki `max-w-md` ile veriliyor. Yordam:

1. O sınıf dizesinden **yalnız `max-w-md` parçasını çıkar**; geri kalan dizeyi olduğu gibi
   `cva`'nın taban argümanı yap.
2. Varyantı ekle:

```tsx
const icerikBicim = cva(TABAN_SINIF_DIZESI, {
  variants: { size: { md: 'max-w-md', lg: 'max-w-2xl' } },
  defaultVariants: { size: 'md' },
});
```

3. `DialogContentProps`'a `size?: 'md' | 'lg'` ekle; `className` birleştirmesi
   `cn(icerikBicim({ size }), className)` olur.

**Varsayılan davranış BİREBİR korunur** — `size` verilmeyen her mevcut çağrı `max-w-md` almaya
devam eder. Kanıt: `tests/ui/overlay.test.tsx` DEĞİŞTİRİLMEDEN yeşil kalmalıdır. Kırmızı düşerse
taban dizeden yanlış parça çıkarılmıştır; testi değiştirerek DEĞİL, dizeyi düzelterek çöz.

- [ ] **Adım 8: Showcase bölümleri**

`apps/web/src/routes/dev/showcase.tsx`'e iki bölüm ekle (mevcut bölüm kalıbını izle):
- `IlerlemeCubugu`: dört tone × iki size, `deger` 0 / 42 / 100 örnekleriyle.
- `UyariKutusu`: dört tone, biri `icon` ve `baslik` ile.
- `DialogContent size="lg"` örneği mevcut dialog bölümüne eklenir.

`tests/ui/showcase.test.tsx` bölüm sayısı ya da başlık listesi ölçüyorsa AYNI commit'te güncelle.

- [ ] **Adım 9: Yeşil koşu + mutasyon kanıtı**

```bash
npm run test -- tests/ui/ilerleme-cubugu.test.tsx tests/ui/uyari-kutusu.test.tsx tests/ui/showcase.test.tsx tests/ui/overlay.test.tsx
```

Mutasyon: `IlerlemeCubugu`'nun `Math.min(Math.max(deger, 0), ustSinir)` kırpmasını geçici olarak
`deger` yap → "sınır dışı değerleri kırpar" testi KIRMIZI düşmeli. `UyariKutusu`'nun
`tone === 'danger'` koşulunu `tone === 'info'` yap → iki test KIRMIZI düşmeli. İkisini de geri al.

- [ ] **Adım 10: Tam süit ve commit**

```bash
npm run lint && npm run build && npm run test && npm run check:bundle
git add apps/web/src/components/ui/ilerleme-cubugu.tsx apps/web/src/components/ui/uyari-kutusu.tsx \
        apps/web/src/components/ui/dialog.tsx apps/web/src/routes/dev/showcase.tsx \
        apps/web/tests/ui/
git commit -m "feat(ui): G45 Faz 2 Görev 3 — IlerlemeCubugu, UyariKutusu ve DialogContent size

spec §7'nin istediği iki yeni ui bileşeni (dört durum, forwardRef+cva,
showcase bölümü, iki temada token-tabanlı renk) ve katalog dialogu için
DialogContent'e md/lg size varyantı. Mevcut dialog çağrıları BİREBİR aynı
genişlikte kalır.

Co-Authored-By: Claude Opus 5 (1M context) <noreply@anthropic.com>"
```

---

## Görev 4: Dosya görüntüleme geri geliyor + `pii.viewed` denetim kaydı

**Neden bu görev var:** Faz 1'in R12(b) devri. `get_document_compliance` yalnız
`dosyaVar: boolean` döndürüyor, gerçek `file_path` HİÇ dönmüyor (bilinçli — PII'yi tüm roster'a
yaymamak için). Sonuç: `/documents` ekranında dosya "Görüntüle" düğmesi Faz 1'de KALDIRILDI.
Ayrıca spec §9 her `sign-view` çağrısı için `pii.viewed` denetim kaydı istiyordu; Faz 1'de
uygulanmadı.

**Files:**
- Create: `supabase/migrations/20260904110000_g45_pii_evrak_gorunumu.sql`
- Modify: `apps/web/src/features/documents/api.ts`
- Modify: `apps/web/src/features/documents/messages.ts`
- Modify: `apps/web/tests/features/documents-api.test.ts`
- Modify: `supabase/tests/database/34_child_documents.sql`

**Interfaces:**
- Consumes: `signDocumentView(path)` (mevcut, `api.ts`), `log_pii_view(uuid, text, uuid, text)`.
- Produces:
  - `fetchDocumentFilePath(orgId: string, childId: string, docType: string): Promise<{ id: string; filePath: string | null } | null>`
    (dış `null` = satır yok; `filePath: null` = satır var ama dosya yüklenmemiş — iki hâl AYRI)
  - `acDocumentDosyasi(orgId: string, childId: string, docType: string): Promise<string>` —
    dosya yolunu bulur, `pii.viewed` kaydını yazar, imzalı URL döner. Görev 7 ve Görev 10 bunu
    çağırır. Dosya yoksa `Error('bulunamadi')` fırlatır.

- [ ] **Adım 1: Kırmızı pgTAP — `log_pii_view` yeni girdiyi kabul etmeli**

`supabase/tests/database/34_child_documents.sql` dosyasını oku (bugün `plan(50)`).
`plan(50)` → `plan(54)` yap ve dosyanın SONUNA dört assert ekle:

51. owner rolüyle `log_pii_view(org, 'child_document', <var olan child_documents.id>, 'file_path')`
    hata VERMEZ (`lives_ok`)
52. Aynı çağrıdan sonra `audit_log`'da `action='pii.viewed' and entity_type='child_document'`
    satırı 1 tanedir
53. `p_field='bilinmeyen'` ile çağrı `gecersiz_girdi` ile düşer (`throws_ok`)
54. Öğretmen rolüyle KENDİ sınıfı DIŞINDAKİ bir çocuğun belgesi için çağrı `yetkisiz` ile düşer

Koş: `npx -y supabase@2.116.0 db reset && npx -y supabase@2.116.0 test db`.
Beklenen: assert 51 `gecersiz_girdi` ile KIRMIZI (beyaz listede `child_document` yok).

- [ ] **Adım 2: Migration — `log_pii_view` genişletmesi**

`supabase/migrations/20260904110000_g45_pii_evrak_gorunumu.sql`:

```sql
-- G45 Faz 2 Görev 4 — log_pii_view beyaz listesine `child_document x file_path`.
--
-- NEDEN: spec §9 her belge dosyası görüntülemesi için `pii.viewed` denetim
-- kaydı istiyor (entity_type `child_document`). Faz 1 Görev 9'un brief'i
-- bunu istemediği için uygulanmamıştı (Faz 1 devir listesi md.8).
--
-- E15 (plan kararı): kayıt İSTEMCİDEN yazılır, EF'ten değil. G26'nın mevcut
-- `child x guardian_phone` yolu ZATEN böyle çalışıyor (log_pii_view
-- authenticated'a grant'lıdır) — emsal budur.
--
-- GERİ ALMA:
--   -- log_pii_view: 20260822110000_g26_erisim_log_okuma.sql:237-294'teki
--   -- ÖNCEKİ gövde `create or replace` ile geri yüklenir; ACL AYNI kalır.
--   -- supabase/tests/database/34_child_documents.sql plan(54) → plan(50),
--   -- son dört assert silinir.

create or replace function public.log_pii_view(p_org uuid, p_entity_type text, p_entity_id uuid, p_field text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text := coalesce(public.current_role(p_org), '');
  v_ip inet;
begin
  -- Kapalı girdi listesi — entity_type × field eşleşmesi KESİN.
  if not (
    (p_entity_type = 'child' and p_field in ('guardian_phone', 'guardian_email'))
    or (p_entity_type = 'staff_member' and p_field in ('phone', 'email'))
    or (p_entity_type = 'child_document' and p_field = 'file_path')
  ) then
    raise exception 'gecersiz_girdi';
  end if;

  -- Rol kapısı.
  if p_entity_type = 'child' then
    if not (public.role_can(v_role, 'org.staff') or public.role_can(v_role, 'children.finance')) then
      raise exception 'yetkisiz';
    end if;
  elsif p_entity_type = 'child_document' then
    -- Evrak dosyasını görüntüleyebilen = evrakı yönetebilen (documents.manage);
    -- veli bu izni HİÇ taşımaz (E3 — veli evrak dosyasını göremez).
    if not public.role_can(v_role, 'documents.manage') then
      raise exception 'yetkisiz';
    end if;
  else
    if not public.role_can(v_role, 'staff.manage') then
      raise exception 'yetkisiz';
    end if;
  end if;

  -- Satır guard'ı (org korelasyonu + rol-özel daraltma).
  if p_entity_type = 'child' then
    if not exists (
      select 1 from children c
      where c.id = p_entity_id and c.organization_id = p_org and c.deleted_at is null
    ) then
      raise exception 'yetkisiz';
    end if;
  elsif p_entity_type = 'child_document' then
    -- Öğretmen YALNIZ kendi sınıfının çocuğunun belgesini görüntüleyebilir —
    -- current_teacher_child_ids() daraltması org korelasyonundan SONRA gelir
    -- (manage-child-documents EF'inin authorize() kalıbıyla AYNI ilke).
    if not exists (
      select 1
        from child_documents cd
        join children c on c.id = cd.child_id
       where cd.id = p_entity_id
         and cd.organization_id = p_org
         and c.organization_id = p_org
         and c.deleted_at is null
         and (
           public.role_can(v_role, 'org.manage')
           or c.id in (select public.current_teacher_child_ids())
         )
    ) then
      raise exception 'yetkisiz';
    end if;
  else
    if not exists (
      select 1 from staff_members s
      where s.id = p_entity_id and s.organization_id = p_org
    ) then
      raise exception 'yetkisiz';
    end if;
  end if;

  v_ip := public.request_ip();

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff, ip)
  values (p_org, auth.uid(), 'pii.viewed', p_entity_type, p_entity_id,
          jsonb_build_object('entity_type', p_entity_type, 'field', p_field), v_ip);
end;
$$;

-- G40 — üçlü revoke + mevcut grant'ın AYNEN yeniden basılması
-- (20260822110000:296-299 ile BİREBİR).
revoke all on function public.log_pii_view(uuid, text, uuid, text) from public, anon, authenticated;
grant execute on function public.log_pii_view(uuid, text, uuid, text) to authenticated, service_role;
```

**⚠ Uygulayıcıya not:** `current_teacher_child_ids()` ve `role_can(…, 'org.manage')` adlarını
migration yazmadan ÖNCE doğrula (`grep -rn "current_teacher_child_ids" supabase/migrations/ | head`
ve `packages/shared/src/permissions.ts`). İzin anahtarı bu repoda farklı adlanıyorsa GERÇEK
adı kullan; uydurma. `documents.manage` anahtarının varlığını da aynı şekilde doğrula.

- [ ] **Adım 3: pgTAP yeşil**

```bash
npx -y supabase@2.116.0 db reset && npx -y supabase@2.116.0 test db
```

Beklenen: `34_child_documents.sql` 54/54 PASS, tam süit PASS.

- [ ] **Adım 4: Kırmızı vitest — `fetchDocumentFilePath` ve `acDocumentDosyasi`**

`apps/web/tests/features/documents-api.test.ts`'e ekle (mevcut mock kalıbını izle):

```ts
it('acDocumentDosyasi: yolu bulur, pii.viewed yazar, imzalı url döner', async () => {
  // supabase mock'u: child_documents select -> { id: 'cd-1', file_path: 'org/children/c1/asi-karti/x.pdf' }
  // rpc('log_pii_view') -> { error: null }
  // functions.invoke('manage-child-documents', {action:'sign-view'}) -> { data: { url: 'https://imzali' } }
  const url = await acDocumentDosyasi('org-1', 'c1', 'asi-karti');
  expect(url).toBe('https://imzali');
  expect(rpcSpy).toHaveBeenCalledWith('log_pii_view', {
    p_org: 'org-1',
    p_entity_type: 'child_document',
    p_entity_id: 'cd-1',
    p_field: 'file_path',
  });
});

it('acDocumentDosyasi: dosya yoksa bulunamadi fırlatır ve imza istemez', async () => {
  // child_documents select -> { id: 'cd-1', file_path: null }
  await expect(acDocumentDosyasi('org-1', 'c1', 'asi-karti')).rejects.toThrow('bulunamadi');
  expect(invokeSpy).not.toHaveBeenCalled();
});
```

Koş: `npm run test -- tests/features/documents-api.test.ts` → KIRMIZI (fonksiyon yok).

- [ ] **Adım 5: `api.ts` uygulaması**

`apps/web/src/features/documents/api.ts`'in "Dosya yükleme akışı" bölümünün ARDINA ekle:

```ts
// ── Dosya görüntüleme (E16) — dar kapsamlı, tıklama anında ────────────────
// get_document_compliance `file_path` DÖNDÜRMEZ (roster ölçekli bir RPC'ye
// PII eklemek tüm listeye yayardı). Personelin `child_documents` üzerinde
// zaten `select` yetkisi var (RLS child_documents_staff_select) — yol TEK
// SATIR olarak, yalnız kullanıcı "Görüntüle"ye bastığında çekilir.

export async function fetchDocumentFilePath(
  orgId: string,
  childId: string,
  docType: string,
): Promise<{ id: string; filePath: string | null } | null> {
  const { data, error } = await supabase
    .from('child_documents')
    .select('id,file_path')
    .eq('organization_id', orgId)
    .eq('child_id', childId)
    .eq('doc_type', docType)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return null;
  const row = data as { id: string; file_path: string | null };
  return { id: row.id, filePath: row.file_path };
}

// spec §9 — her dosya görüntülemesi bir `pii.viewed` denetim kaydı üretir.
// Kayıt imzalı URL'den ÖNCE yazılır: imza başarısız olsa bile "görüntülemeye
// teşebbüs edildi" izi kalır, tersi sırada iz kaybolurdu.
export async function acDocumentDosyasi(orgId: string, childId: string, docType: string): Promise<string> {
  const kayit = await fetchDocumentFilePath(orgId, childId, docType);
  if (!kayit || !kayit.filePath) throw new Error('bulunamadi');
  const { error } = await supabase.rpc('log_pii_view', {
    p_org: orgId,
    p_entity_type: 'child_document',
    p_entity_id: kayit.id,
    p_field: 'file_path',
  });
  if (error) throw new Error(error.message);
  return signDocumentView(kayit.filePath);
}
```

- [ ] **Adım 6: Hata mesajı**

`apps/web/src/features/documents/messages.ts` içindeki `hatalar` sözlüğüne `bulunamadi` anahtarı
ekle (yoksa): `bulunamadi: 'Bu belgenin yüklenmiş bir dosyası yok.'`. `mapDocumentsError`'ın
bu kodu doğru eşlediğini bir testle doğrula.

- [ ] **Adım 7: Yeşil + mutasyon**

```bash
npm run test -- tests/features/documents-api.test.ts
```

Mutasyon: `acDocumentDosyasi` içindeki `log_pii_view` çağrısını geçici olarak kaldır →
ilk test KIRMIZI düşmeli. Geri al.

- [ ] **Adım 8: Tam süit ve commit**

```bash
npm run lint && npm run build && npm run test && npm run check:bundle
npx -y supabase@2.116.0 test db
git add supabase/migrations/20260904110000_g45_pii_evrak_gorunumu.sql \
        supabase/tests/database/34_child_documents.sql \
        apps/web/src/features/documents/api.ts apps/web/src/features/documents/messages.ts \
        apps/web/tests/features/documents-api.test.ts
git commit -m "feat(evrak): G45 Faz 2 Görev 4 — dosya görüntüleme geri geldi, pii.viewed kaydıyla

Faz 1'in R12(b) devri: file_path roster ölçekli RPC'ye EKLENMEDİ; yol
tıklama anında tek satır olarak çekiliyor (E16). spec §9'un istediği
pii.viewed denetim kaydı log_pii_view beyaz listesine child_document x
file_path olarak eklendi; öğretmen yalnız kendi sınıfının belgesini açabilir.

Co-Authored-By: Claude Opus 5 (1M context) <noreply@anthropic.com>"
```

---

## Görev 4B: `health_data` rıza kapısı sürüm-duyarlı hâle gelir

**Bu görev plana SONRADAN eklendi (2026-09-04, kontrolör ruling'i).** Görev 2'nin incelemesi
diff dışında gerçek bir boşluk buldu: `manage-child-documents` EF'inin `riza_yok` kapısı
`consents` tablosunu YALNIZ `revoked_at is null` ile okuyor, `text_version`'ı aktif hukuki
metin sürümüyle KIYASLAMIYOR. Yani Görev 2'nin yayımladığı v3.0 sürümü, v2.0 kapsamında
verilmiş eski bir rızanın aşı/RAM taramasını yetkilendirmesini **engellemiyor** — K-G45-10
kararının uygulama katmanındaki dişi eksik.

Bugün acil değil (`asi-karti`/`ram-heyet-raporu` için `dosya_izinli` varsayılanı `false`), ama
Görev 9 okullara bu anahtarı açma imkânı verdiği anda gerçek hâle gelir. Bu yüzden Faz 2
içinde kapanır, devredilmez.

**Files:**
- Modify: `supabase/functions/manage-child-documents/index.ts`
- Modify: `supabase/seed.sql`
- Modify: `apps/web/src/features/documents/messages.ts`
- Modify: `apps/web/tests/functions/evrak-riza-kapisi.test.ts`

**Interfaces:**
- Consumes: `legal_texts` (org + `consent_type` + aktif sürüm =
  `order by yayinlandi_at desc, id desc limit 1`), `consents.text_version`.
- Produces: yeni hata kodu **`riza_bayat` → 403**. `riza_yok` (403) AYNEN kalır ve anlamı
  daralır: "hiç rıza yok". `riza_bayat`: "rıza var ama eski sürüme ait".

**⚠ Neden iki ayrı kod:** personelin ekranda göreceği eylem farklı. `riza_yok` → veliden ilk
kez rıza istenecek. `riza_bayat` → veli zaten rıza vermiş ama metin değişmiş, güncel metni
onaylaması gerekiyor. Tek koda indirgemek personeli yanlış eyleme yönlendirir.

- [ ] **Adım 1: Mevcut kapıyı ve testini oku**

`supabase/functions/manage-child-documents/index.ts` içinde `RIZA_GEREKEN_TURLER` geçen ÜÇ
gövdeyi bul (`handleRequestUpload`, `handleFinalize`, `handleSignView`). Üçü de aynı
`consents` sorgusunu **kopyalayarak** taşıyor.

`apps/web/tests/functions/evrak-riza-kapisi.test.ts`'i oku: bu dosya EF **kaynak metnini**
okuyup düzenli ifadelerle iddia ediyor (`kaynak` değişkeni). Yeni testler AYNI kalıbı izler.

- [ ] **Adım 2: Kırmızı testler**

`evrak-riza-kapisi.test.ts`'e yeni bir `describe` ekle:

```ts
describe('G45 Faz 2 Görev 4B — rıza kapısı sürüm-duyarlı', () => {
  it('riza_bayat hata kodu 403 ile eşlenir', () => {
    expect(kaynak).toMatch(/riza_bayat:\s*403/);
  });

  it('rıza sorgusu text_version kolonunu OKUR', () => {
    expect(kaynak).toMatch(/select\([^)]*text_version/);
  });

  it('aktif hukuki metin sürümü legal_texts üzerinden yayinlandi_at DESC ile bulunur', () => {
    expect(kaynak).toContain("from('legal_texts')");
    expect(kaynak).toMatch(/order\(\s*'yayinlandi_at'[\s\S]{0,80}ascending:\s*false/);
  });

  it('rıza kontrolü TEK bir yardımcıda toplanmıştır (üç gövdede kopyalanmaz)', () => {
    const tanim = kaynak.match(/async function saglikRizasiDurumu\b/g) ?? [];
    const cagri = kaynak.match(/await saglikRizasiDurumu\(/g) ?? [];
    expect(tanim).toHaveLength(1);
    expect(cagri).toHaveLength(3);
  });

  it('eski sürümlü rıza riza_bayat, hiç rıza yoksa riza_yok üretir', () => {
    expect(kaynak).toMatch(/err\('riza_bayat'\)/);
    expect(kaynak).toMatch(/err\('riza_yok'\)/);
  });
});
```

Koş: `npm run test -- tests/functions/evrak-riza-kapisi.test.ts` → KIRMIZI.

- [ ] **Adım 3: EF — tek yardımcıya topla**

Üç gövdedeki kopyalanmış `consents` sorgusunu **tek** bir yardımcıya çıkar. Kopyalamayı
sürdürmek Faz 1'in KK6 dersine aykırıdır ve üç yerde ayrışma riski taşır:

```ts
// G45 Faz 2 Görev 4B — sağlık rızası kapısı ARTIK SÜRÜM-DUYARLI.
// Önceki hâli yalnız `revoked_at is null` bakıyordu; bu, hukuki metnin yeni
// bir sürümü yayımlandığında ESKİ sürüm kapsamında verilmiş bir rızanın yeni
// kapsamı (aşı kartı / RAM raporu taraması, v3.0-2026-09) yetkilendirmesine
// izin veriyordu. Rıza, kapsamadığı bir işlemeyi meşrulaştıramaz.
//
// Üç çağrı yeri (request-upload / finalize / sign-view) AYNI yardımcıyı
// çağırır — sorgu kopyalanmaz.
type RizaDurumu = 'gecerli' | 'yok' | 'bayat';

async function saglikRizasiDurumu(
  serviceClient: SupabaseClient,
  organizationId: string,
  childId: string,
): Promise<RizaDurumu> {
  // Kanonik kaynak `consents` — durum YALNIZ `revoked_at is null`ten okunur
  // (`granted` revoke'da DEĞİŞMEZ, repo kuralı).
  const { data: riza } = await serviceClient
    .from('consents')
    .select('id,text_version')
    .eq('organization_id', organizationId)
    .eq('subject_type', 'child')
    .eq('subject_id', childId)
    .eq('consent_type', 'health_data')
    .is('revoked_at', null)
    .maybeSingle();
  if (!riza) return 'yok';

  // Aktif sürüm = legal_texts'in en son yayımlanan satırı (save_legal_text ve
  // upgrade_legal_texts_vN İLE AYNI mekanizma — ayrı bir "aktif" bayrağı YOK).
  const { data: metin } = await serviceClient
    .from('legal_texts')
    .select('surum')
    .eq('organization_id', organizationId)
    .eq('consent_type', 'health_data')
    .order('yayinlandi_at', { ascending: false })
    .order('id', { ascending: false })
    .limit(1)
    .maybeSingle();

  // Okul hiç metin yayımlamamışsa (legal_texts boş) sürüm karşılaştırması
  // yapılamaz — mevcut rıza GEÇERLİ sayılır. Kapıyı burada kapatmak, metni
  // olmayan bir okulda çalışan bir akışı sebepsiz kırardı.
  if (!metin) return 'gecerli';

  return riza.text_version === metin.surum ? 'gecerli' : 'bayat';
}
```

Üç çağrı yeri şu kalıba döner:

```ts
    if (RIZA_GEREKEN_TURLER.has(docType)) {
      const durum = await saglikRizasiDurumu(serviceClient, organizationId, childId);
      if (durum === 'yok') return err('riza_yok');
      if (durum === 'bayat') return err('riza_bayat');
    }
```

`ERROR_STATUS` haritasına `riza_bayat: 403` ekle (`riza_yok`'un HEMEN yanına).

**⚠ Kapı sırası KORUNUR:** mevcut testler kapının `authorize`'dan SONRA, storage çağrısından
ÖNCE olduğunu ölçüyor (`evrak-riza-kapisi.test.ts` "sıra:" testleri). Yardımcıya çıkarırken
çağrının bu sıradaki yerini DEĞİŞTİRME — o testler yeşil kalmalı.

- [ ] **Adım 4: İstemci mesajı**

`apps/web/src/features/documents/messages.ts` içindeki `hatalar` sözlüğüne ekle:

```ts
  riza_bayat: 'Velinin sağlık verisi onayı güncel metne ait değil. Veli, güncel açık rıza metnini onaylamadan bu belgenin taraması yüklenemez.',
```

`mapDocumentsError`'ın bu kodu doğru eşlediğini `tests/features/documents-api.test.ts`'e bir
assert ekleyerek doğrula.

- [ ] **Adım 5: `seed.sql`**

Yerel demo verisi bugün v2.0'da donmuş: `seed.sql:622` hâlâ `upgrade_legal_texts_v2` çağırıyor
ve demo `consents` satırları (`seed.sql:171`, `:180`, `:287`) `text_version`'ı SABİT
`'v2.0-2026-08'` yazıyor. Adım 3'ten sonra bu, yerel geliştirmede demo çocuğun aşı/RAM
yüklemesini `riza_bayat` ile bloklardı — geliştirici için kafa karıştırıcı bir sahte hata.

- `seed.sql:622` → `upgrade_legal_texts_v3` çağırır.
- `seed.sql:180` (`kvkk_aydinlatma`) ve `:287` (`health_data`) → `'v3.0-2026-09'`.
- `seed.sql:171` (`photo`) → **`'v2.0-2026-08'` KALIR** (E14: photo metni değişmedi).

Satır numaraları değişmiş olabilir — `grep -n "v2.0-2026-08\|upgrade_legal_texts" supabase/seed.sql`
ile gerçek yerleri bul. Dosyanın bu satırları açıklayan yorumlarını da güncelle.

- [ ] **Adım 6: Yeşil + mutasyon kanıtı**

```bash
npm run test -- tests/functions/evrak-riza-kapisi.test.ts tests/features/documents-api.test.ts
npx -y supabase@2.116.0 db reset && npx -y supabase@2.116.0 test db
```

Mutasyon (ikisi de ayrı, her biri geri alınarak):
1. `saglikRizasiDurumu`'nun son satırını `return 'gecerli';` yap → "eski sürümlü rıza
   riza_bayat üretir" testi KIRMIZI düşmeli.
2. Üç çağrı yerinden birini eski kopyalanmış sorguya geri döndür → "TEK yardımcıda toplanmıştır"
   testi KIRMIZI düşmeli.

- [ ] **Adım 7: Tam süit ve commit**

```bash
npm run lint && npm run build && npm run test && npm run check:bundle
git add supabase/functions/manage-child-documents/index.ts supabase/seed.sql \
        apps/web/src/features/documents/messages.ts apps/web/tests/
git commit -m "fix(evrak): G45 Faz 2 Görev 4B — sağlık rızası kapısı sürüm-duyarlı oldu

Kapı yalnız 'rıza var mı' bakıyordu; hukuki metnin yeni sürümü yayımlandığında
eski kapsamda verilmiş bir rıza, yeni kapsamı (aşı kartı ve RAM raporu
taraması) yetkilendirmeye devam ediyordu. Artık consents.text_version aktif
legal_texts sürümüyle karşılaştırılıyor; eski sürüm riza_bayat (403) döner.
Üç gövdedeki kopyalanmış sorgu tek yardımcıya toplandı. Yerel demo verisi
v3.0'a taşındı (photo E14 gereği v2.0'da kalır).

Co-Authored-By: Claude Opus 5 (1M context) <noreply@anthropic.com>"
```

---

## Görev 5: `/documents` veri katmanı — URL filtreleri, sınıf filtresi, sıralama

**Files:**
- Create: `apps/web/src/features/documents/filtreler.ts`
- Modify: `apps/web/src/features/documents/api.ts`
- Modify: `apps/web/src/routes/documents/index.tsx`
- Modify: `apps/web/src/features/documents/components/evrak-matrisi.tsx` (filtre şeridi + `data-testid`)
- Modify: `apps/web/src/features/documents/messages.ts`
- Modify: `apps/web/tests/routes/documents.test.tsx`

**Interfaces:**
- Consumes: `DocumentMatrixRow`, `DocumentFilters`, `filterDocumentRows` (Faz 1, `api.ts`).
- Produces:
  - `DocumentFilters` genişler: `{ search: string; docType: string | null; compliance: DocumentComplianceFilter; classId: string | null }`
  - `DocumentComplianceFilter` genişler: `'tumu' | 'tam' | 'eksik' | 'geciken' | 'inceleme'`
  - `sortDocumentRows(rows: DocumentMatrixRow[]): DocumentMatrixRow[]`
  - `filtreleriOku(params: URLSearchParams): DocumentFilters`
  - `filtreleriYaz(filters: DocumentFilters): Record<string, string>` — varsayılan değerler
    URL'e YAZILMAZ (temiz adres).

- [ ] **Adım 1: Kırmızı test — sıralama ve yeni filtreler**

`apps/web/tests/routes/documents.test.tsx`'e yeni bir `describe` ekle. Fikstür: üç çocuk —
`Zeynep` (gecikmesi var), `Ali` (inceleme bekliyor: bir belge `teslim_edildi`), `Bora` (eksiksiz).

```tsx
it('gecikmesi olan öğrenci listenin başında, sonra inceleme bekleyen, sonra ad sırası', async () => {
  render(<DocumentsPage />, { wrapper });
  const satirlar = await screen.findAllByTestId('evrak-satir-isim');
  expect(satirlar.map((s) => s.textContent)).toEqual(['Zeynep Kaya', 'Ali Demir', 'Bora Ak']);
});

it('sınıf filtresi seçilince URL güncellenir ve liste daralır', async () => {
  render(<DocumentsPage />, { wrapper });
  await user.click(screen.getByLabelText('Sınıf'));
  await user.click(screen.getByRole('option', { name: 'Papatya' }));
  expect(window.location.search).toContain('sinif=cls-1');
  expect(screen.queryByText('Bora Ak')).toBeNull();
});

it('adres çubuğundaki ?durum=geciken filtresi açılışta uygulanır', async () => {
  // wrapper initialEntries={['/documents?durum=geciken']}
  render(<DocumentsPage />, { wrapper });
  expect(await screen.findByText('Zeynep Kaya')).toBeInTheDocument();
  expect(screen.queryByText('Bora Ak')).toBeNull();
});

it('varsayılan filtreler URL kirletmez', async () => {
  render(<DocumentsPage />, { wrapper });
  await user.click(screen.getByLabelText('Durum'));
  await user.click(screen.getByRole('option', { name: 'Tümü' }));
  expect(window.location.search).toBe('');
});
```

**⚠ Faz 1 dersi:** bu dosyanın mevcut fikstürü `get_document_compliance` dönüşünü mock'luyor.
Sözleşme bu görevde DEĞİŞMİYOR — mock'a dokunma; yalnız yeni satırlar/sınıflar ekle.

- [ ] **Adım 2: Testlerin kırmızı düştüğünü doğrula**

```bash
npm run test -- tests/routes/documents.test.tsx
```

- [ ] **Adım 3: `filtreler.ts`**

```ts
import type { DocumentFilters, DocumentComplianceFilter, DocumentMatrixRow } from './api';

// features/documents/filtreler.ts — G45 Faz 2 (spec §6.1). Filtre state'i
// useState'ten useSearchParams'a taşındı: zil ve dashboard `?durum=eksik` ile
// derin bağlanabilsin. Emsal: routes/lottery/applications.tsx:60-64.
//
// Varsayılan değerler URL'e YAZILMAZ — adres çubuğu temiz kalır ve "hiç
// filtre yok" ile "her filtre varsayılanda" AYNI adrese düşer.

const DURUMLAR: DocumentComplianceFilter[] = ['tumu', 'tam', 'eksik', 'geciken', 'inceleme'];

export const VARSAYILAN_FILTRELER: DocumentFilters = {
  search: '',
  docType: null,
  compliance: 'tumu',
  classId: null,
};

export function filtreleriOku(params: URLSearchParams): DocumentFilters {
  const durumHam = params.get('durum');
  const durum = DURUMLAR.find((d) => d === durumHam) ?? 'tumu';
  return {
    search: params.get('q') ?? '',
    docType: params.get('belge'),
    compliance: durum,
    classId: params.get('sinif'),
  };
}

export function filtreleriYaz(filters: DocumentFilters): Record<string, string> {
  const cikti: Record<string, string> = {};
  if (filters.search.trim() !== '') cikti.q = filters.search.trim();
  if (filters.docType) cikti.belge = filters.docType;
  if (filters.compliance !== 'tumu') cikti.durum = filters.compliance;
  if (filters.classId) cikti.sinif = filters.classId;
  return cikti;
}

// Sıralama (spec §6.1): gecikeni olan önce, sonra inceleme bekleyen, sonra ad.
// Türkçe harf sırası için localeCompare('tr') — turkce-yerel bekçisi bu
// çağrının 'tr' etiketiyle yapılmasını ZORUNLU kılar.
export function sortDocumentRows(rows: DocumentMatrixRow[]): DocumentMatrixRow[] {
  const oncelik = (row: DocumentMatrixRow): number => {
    if (row.gecikenSayisi > 0) return 0;
    if (row.belgeler.some((b) => b.gerekli && b.durum === 'teslim_edildi')) return 1;
    return 2;
  };
  return [...rows].sort((a, b) => {
    const fark = oncelik(a) - oncelik(b);
    if (fark !== 0) return fark;
    return `${a.ad} ${a.soyad}`.localeCompare(`${b.ad} ${b.soyad}`, 'tr');
  });
}
```

- [ ] **Adım 4: `api.ts` — filtre tipini ve `filterDocumentRows`'u genişlet**

```ts
export type DocumentComplianceFilter = 'tumu' | 'tam' | 'eksik' | 'geciken' | 'inceleme';

export interface DocumentFilters {
  search: string;
  docType: string | null;
  compliance: DocumentComplianceFilter;
  // K-G45-9 (kullanıcı kararı 2026-09-04) — kaybolan vardiya filtresinin
  // YERİNE sınıf filtresi. `classId` get_document_compliance dönüşünde ZATEN
  // var; `shift` RPC'ye EKLENMEDİ (migration gerekmedi).
  classId: string | null;
}

export function filterDocumentRows(rows: DocumentMatrixRow[], filters: DocumentFilters): DocumentMatrixRow[] {
  const q = filters.search.trim().toLowerCase();
  return rows.filter((row) => {
    const fullName = `${row.ad} ${row.soyad}`.toLowerCase();
    const matchesSearch = q === '' || fullName.includes(q) || (row.guardianName ?? '').toLowerCase().includes(q);
    const matchesDoc = !filters.docType || row.belgeler.some((b) => b.docType === filters.docType && b.eksik);
    const matchesClass = !filters.classId || row.classId === filters.classId;
    const compliant = row.eksikSayisi === 0;
    const incelemeBekliyor = row.belgeler.some((b) => b.gerekli && b.durum === 'teslim_edildi');
    const matchesCompliance =
      filters.compliance === 'tumu' ||
      (filters.compliance === 'tam' && compliant) ||
      (filters.compliance === 'eksik' && !compliant) ||
      (filters.compliance === 'geciken' && row.gecikenSayisi > 0) ||
      (filters.compliance === 'inceleme' && incelemeBekliyor);
    return matchesSearch && matchesDoc && matchesClass && matchesCompliance;
  });
}
```

- [ ] **Adım 5: `routes/documents/index.tsx` — state'i URL'e taşı**

`useState` üçlüsünü kaldır (`search`, `docType`, `compliance`) ve yerine:

```tsx
  const [searchParams, setSearchParams] = useSearchParams();
  const filters = useMemo(() => filtreleriOku(searchParams), [searchParams]);
  const setFilters = useCallback(
    (sonraki: DocumentFilters) => setSearchParams(filtreleriYaz(sonraki), { replace: true }),
    [setSearchParams],
  );
```

`filteredRows` artık sıralamayı da uygular:

```tsx
  const filteredRows = useMemo(() => sortDocumentRows(filterDocumentRows(rows, filters)), [rows, filters]);
```

`EvrakMatrisi`'ne bugünkü altı ayrı prop yerine tek `filters` + `onFiltersChange` geçir.
`buildFiltreOzeti`'ye sınıf parçasını ekle (sınıf adı `rows` içindeki ilk eşleşen satırın
`sinif` alanından bulunur — `docType` parçasının izlediği AYNI "bulunamazsa özetten çık" ilkesi).

**Hook sırası uyarısı:** tüm `useMemo`/`useCallback` çağrıları erken dönüş dallarından
(`yetkisiz`, `isPending`, `isError`) ÖNCE, koşulsuz durmalıdır. Görev 1'in `rules-of-hooks`
kuralı artık bunu zorluyor — `npm run lint` bu kuralı sessizce geçerse bir şey yanlıştır.

- [ ] **Adım 6a: Sıralama testinin tutunacağı işaret**

`evrak-matrisi.tsx`'teki `EvrakSatiri`'nin öğrenci adını taşıyan `<span>`'ine
`data-testid="evrak-satir-isim"` ekle. Bu, sıralama testinin satır SIRASINI okuyabilmesi için
gereklidir (bugün ad bir `<span>` içinde ama işaretsizdir, `findAllByText` sırayı garanti etmez).
Başka hiçbir sınıf/yapı değişmez.

- [ ] **Adım 6b: Sınıf filtresi seçicisi**

`EvrakMatrisi`'nin filtre şeridine üçüncü bir `Select` ekle. Seçenekler `rows`'tan türetilir
(benzersiz `classId`/`sinif` çiftleri, `sinif` adına göre `localeCompare('tr')` sıralı) +
başta "Tüm sınıflar". Metin anahtarları `DOCUMENTS_METIN.filtre`'ye eklenir:
`sinifEtiket: 'Sınıf'`, `sinifTumu: 'Tüm sınıflar'`.
Durum seçicisine iki yeni seçenek: `durumGeciken: 'Yalnız gecikenler'`,
`durumInceleme: 'İnceleme bekleyenler'`.

- [ ] **Adım 7: Yeşil + mutasyon**

```bash
npm run test -- tests/routes/documents.test.tsx
```

Mutasyon: `sortDocumentRows`'un `oncelik` fonksiyonunda `if (row.gecikenSayisi > 0) return 0;`
satırını sil → sıralama testi KIRMIZI düşmeli. `filtreleriYaz`'daki
`if (filters.compliance !== 'tumu')` koşulunu kaldır → "varsayılan filtreler URL kirletmez"
testi KIRMIZI düşmeli. İkisini de geri al.

- [ ] **Adım 8: Tam süit ve commit**

```bash
npm run lint && npm run build && npm run test && npm run check:bundle
git add apps/web/src/features/documents/ apps/web/src/routes/documents/index.tsx apps/web/tests/routes/documents.test.tsx
git commit -m "feat(evrak): G45 Faz 2 Görev 5 — /documents filtreleri URL'e taşındı, sınıf filtresi geldi

Filtre state'i useSearchParams'a taşındı (zil ve dashboard ?durum=eksik ile
derin bağlanabilsin). Kaybolan vardiya filtresinin yerine sınıf filtresi
(K-G45-9); shift RPC'ye eklenmedi. Sıralama: gecikeni olan önce, sonra
inceleme bekleyen, sonra ad. İki yeni durum süzgeci.

Co-Authored-By: Claude Opus 5 (1M context) <noreply@anthropic.com>"
```

---

## Görev 6: `/documents` özet şeridi — dördüncü Stat, `IlerlemeCubugu`, Excel kolonları

**Files:**
- Create: `apps/web/src/features/documents/gecikme.ts`
- Modify: `apps/web/src/features/documents/components/evrak-ozet.tsx`
- Modify: `apps/web/src/features/documents/messages.ts`
- Modify: `apps/web/tests/routes/documents.test.tsx`
- Modify: `apps/web/tests/excel.test.tsx` (kolon beklentileri değişirse)

**Interfaces:**
- Consumes: `IlerlemeCubugu` (Görev 3), `DocumentComplianceOzet.geciken` (Faz 1, zaten dönüyor).
- Produces: değişiklik yok — bileşen prop'ları AYNI kalır.

- [ ] **Adım 1: Kırmızı test**

`tests/routes/documents.test.tsx`'e ekle:

```tsx
it('özet şeridinde dört kart vardır ve geciken sayısı gösterilir', async () => {
  render(<DocumentsPage />, { wrapper });
  expect(await screen.findByText('Geciken belge')).toBeInTheDocument();
  expect(screen.getByTestId('evrak-ozet-geciken')).toHaveTextContent('2');
});

it('uyum oranı progressbar olarak okunur', async () => {
  render(<DocumentsPage />, { wrapper });
  const cubuk = await screen.findByRole('progressbar', { name: 'Evrak uyum oranı' });
  expect(cubuk).toHaveAttribute('aria-valuenow', '67');
});
```

- [ ] **Adım 2: `evrak-ozet.tsx` — grid ve dördüncü kart**

`md:grid-cols-3` → `md:grid-cols-4`. Elle yazılan çubuğu `IlerlemeCubugu` ile değiştir:

```tsx
<IlerlemeCubugu deger={oranYuzde} tone={oranYuzde >= 90 ? 'success' : oranYuzde >= 60 ? 'default' : 'warning'} etiket={O.oranAriaEtiket} />
```

Dördüncü kart, mevcut `Stat` kalıbıyla:

```tsx
<Stat
  data-testid="evrak-ozet-geciken"
  label={O.gecikenEtiket}
  value={ozet.geciken}
  hint={O.gecikenAciklama}
  tone="danger"
/>
```

`Stat` `data-testid` prop'unu geçirmiyorsa testte `getByText` ile ölç — `Stat`'ın imzasını
DEĞİŞTİRME (kapsam dışı).

Yeni metin anahtarları (`DOCUMENTS_METIN.ozet`):
`gecikenEtiket: 'Geciken belge'`, `gecikenAciklama: 'Son teslim tarihi geçmiş belgeler'`,
`oranAriaEtiket: 'Evrak uyum oranı'`.

- [ ] **Adım 3: Excel kolonları**

`EXCEL_KOLONLARI` dizisine üç kolon ekle (spec §6.1):

```ts
  {
    baslik: DOCUMENTS_METIN.excelRapor.kolonDurum,
    tip: 'metin',
    deger: (s) => s.eksikler.map((d) => DOCUMENTS_METIN.durumEtiketi[d.durum]).join(', '),
  },
  {
    baslik: DOCUMENTS_METIN.excelRapor.kolonSonTarih,
    tip: 'metin',
    deger: (s) => enYakinSonTarih(s.eksikler),
  },
  {
    baslik: DOCUMENTS_METIN.excelRapor.kolonGecikmeGun,
    tip: 'sayi',
    deger: (s) => enBuyukGecikmeGun(s.eksikler),
  },
```

İki yardımcı **yeni bir dosyada** tanımlanır: `apps/web/src/features/documents/gecikme.ts`.
(Görev 8 aynı formülü tebligat metninde kullanacak; formülü iki yere kopyalamak Faz 1'in KK6
dersine aykırıdır — tek kaynak baştan kurulur.)

```ts
import type { DocumentBelgeHucresi } from './api';

// features/documents/gecikme.ts — G45 Faz 2. Gecikme gün sayısı SQL'de
// HESAPLANMIYOR: get_document_compliance yalnız `geciken: boolean` döndürür
// (son tarih ile bugünü karşılaştırıp bayrağı üretir). Gün sayısı gösterim
// katmanının işidir ve TEK yerde durur — Excel çıktısı (Görev 6), tebligat
// metni (Görev 8) ve matris rozeti (Görev 7) buradan okur.

// Bugünün İstanbul takvim gününü gece yarısına sabitlenmiş olarak döner.
// `Europe/Istanbul` etiketi turkce-yerel bekçisinin gösterim-yolu kuralına
// tabidir; `en-CA` biçimi ISO (YYYY-MM-DD) ürettiği için ayrıştırma güvenlidir.
export function istanbulBugun(): Date {
  const isoGun = new Date().toLocaleDateString('en-CA', { timeZone: 'Europe/Istanbul' });
  return new Date(`${isoGun}T00:00:00Z`);
}

export function gecikmeGunSayisi(sonTarih: string, bugun: Date = istanbulBugun()): number {
  const fark = bugun.getTime() - new Date(`${sonTarih}T00:00:00Z`).getTime();
  return Math.max(0, Math.floor(fark / 86_400_000));
}

// Bir öğrencinin eksik belgeleri arasından EN YAKIN son tarihi seçer — rapor
// satırı öğrenci başınadır, belge başına DEĞİL; "en acil olan" en yakın olandır.
export function enYakinSonTarih(eksikler: DocumentBelgeHucresi[]): string | null {
  const tarihler = eksikler.map((d) => d.sonTarih).filter((t): t is string => t !== null).sort();
  return tarihler[0] ?? null;
}

export function enBuyukGecikmeGun(eksikler: DocumentBelgeHucresi[]): number {
  const bugun = istanbulBugun();
  return eksikler.reduce((enBuyuk, d) => {
    if (!d.geciken || !d.sonTarih) return enBuyuk;
    return Math.max(enBuyuk, gecikmeGunSayisi(d.sonTarih, bugun));
  }, 0);
}
```

**Doğrulama adımı:** `grep -rn "Europe/Istanbul" apps/web/src` ile repoda zaten bir İstanbul
günü yardımcısı olup olmadığına bak. VARSA yukarıdaki `istanbulBugun`'ü YAZMA — mevcut olanı
import et (ikinci bir zaman kaynağı yaratmak `turkce-yerel` bekçisinin ve Faz 1'in tek-kaynak
ilkesinin ihlalidir). Ne bulduğunu rapora yaz.

`formatEvrakTarihi` bugün argümansız çalışıyorsa opsiyonel bir tarih argümanı ekle
(varsayılan bugün — mevcut çağrılar BOZULMAZ); Excel kolonunda
`enYakinSonTarih(...)` null dönerse `DOCUMENTS_METIN.raporYazdir.belirtilmemis` basılır.
`DOCUMENTS_METIN.durumEtiketi` yeni bir `Record<DocumentDurum, string>` haritasıdır ve bu
görevde eklenir: `bekleniyor: 'Bekleniyor'`, `teslim_edildi: 'Teslim edildi'`,
`onaylandi: 'Onaylandı'`, `duzeltme_istendi: 'Düzeltme istendi'`.

- [ ] **Adım 4: Yeşil + mutasyon**

```bash
npm run test -- tests/routes/documents.test.tsx tests/excel.test.tsx
```

Mutasyon: `enBuyukGecikmeGun` içindeki `if (!d.geciken || !d.sonTarih) return enBuyuk;` satırını
`if (!d.sonTarih) return enBuyuk;` yap → gecikmeyen belgeler de sayılır, ilgili assert
KIRMIZI düşmeli. Geri al.

- [ ] **Adım 5: Tam süit ve commit**

```bash
npm run lint && npm run build && npm run test && npm run check:bundle
git add apps/web/src/features/documents/ apps/web/tests/
git commit -m "feat(evrak): G45 Faz 2 Görev 6 — özet şeridine geciken kartı ve IlerlemeCubugu

Dördüncü Stat (geciken belge) eklendi; el yazımı ilerleme çubuğu
IlerlemeCubugu bileşenine devredildi (artık progressbar olarak okunuyor).
Excel çıktısına durum, son tarih ve gecikme günü kolonları eklendi.

Co-Authored-By: Claude Opus 5 (1M context) <noreply@anthropic.com>"
```

---

## Görev 7: `/documents` dört durumlu matris

Bu fazın en büyük görevi. Hücre bugün ikili bir toggle; dört durumlu bir kontrole dönüşür.

**Files:**
- Create: `apps/web/src/features/documents/components/evrak-hucre-menu.tsx`
- Create: `apps/web/src/features/documents/components/evrak-satir-detay.tsx`
- Modify: `apps/web/src/features/documents/components/evrak-matrisi.tsx`
- Modify: `apps/web/src/features/documents/messages.ts`
- Modify: `apps/web/tests/routes/documents.test.tsx`

**Interfaces:**
- Consumes: `setChildDocument(orgId, childId, { docType, durum, notMetni? })` (Faz 1),
  `acDocumentDosyasi` (Görev 4), `UyariKutusu` (Görev 3), `belgeDurumSchema` (`@shared/documents`).
- Produces: `EvrakHucreMenu`, `EvrakSatirDetay` — yalnız bu feature içinde tüketilir.

**Durum → görünüm eşlemesi (spec §7, Badge 5 tone, GENİŞLETİLMEZ):**

| Durum | Tone | Simge |
|---|---|---|
| `bekleniyor` | `neutral` | `Circle` |
| `teslim_edildi` | `info` | `Check` |
| `onaylandi` | `success` | `CheckCheck` |
| `duzeltme_istendi` | `warning` | `RotateCcw` |
| gecikmiş (herhangi eksik) | `danger` | `AlertTriangle` |

`gerekli === false` hücre: nötr, tire, toggle YOK, `sr-only` metin
"Bu çocuk için istenmiyor" (spec §7 erişilebilirlik maddesi).

- [ ] **Adım 1: Kırmızı testler**

`tests/routes/documents.test.tsx`'e yeni `describe('dört durumlu hücre')`:

```tsx
it('hücreye tıklamak bekleniyor ⇄ teslim_edildi arasında geçer (optimistic)', async () => {
  render(<DocumentsPage />, { wrapper });
  const hucre = await screen.findByRole('button', { name: /Ali Demir — Aşı Kartı/ });
  await user.click(hucre);
  expect(await screen.findByRole('button', { name: /Ali Demir — Aşı Kartı — Teslim edildi/ })).toBeInTheDocument();
});

it('hücre menüsünden Onayla durumu onaylandi yapar', async () => {
  render(<DocumentsPage />, { wrapper });
  await user.click(await screen.findByRole('button', { name: /Ali Demir — Aşı Kartı — menü/ }));
  await user.click(screen.getByRole('menuitem', { name: 'Onayla' }));
  expect(setChildDocumentSpy).toHaveBeenCalledWith('org-1', 'c-ali', {
    docType: 'asi-karti',
    durum: 'onaylandi',
  });
});

it('Düzeltme iste gerekçe olmadan gönderilemez', async () => {
  render(<DocumentsPage />, { wrapper });
  await user.click(await screen.findByRole('button', { name: /Ali Demir — Aşı Kartı — menü/ }));
  await user.click(screen.getByRole('menuitem', { name: 'Düzeltme iste' }));
  await user.click(screen.getByRole('button', { name: 'Gönder' }));
  expect(await screen.findByText('Düzeltme istenirken gerekçe yazılmalıdır')).toBeInTheDocument();
  expect(setChildDocumentSpy).not.toHaveBeenCalled();
});

it('koşulu sağlamayan çocukta hücre boştur ve tıklanamaz', async () => {
  render(<DocumentsPage />, { wrapper });
  // Bora özel eğitim İŞARETLİ DEĞİL → RAM Raporu hücresi nötr
  expect(screen.queryByRole('button', { name: /Bora Ak — RAM Raporu/ })).toBeNull();
  expect(screen.getByText('Bu çocuk için istenmiyor')).toBeInTheDocument();
});

it('gecikmiş belge danger rozetiyle ve gün sayısıyla gösterilir', async () => {
  render(<DocumentsPage />, { wrapper });
  const hucre = await screen.findByRole('button', { name: /Zeynep Kaya — Sözleşme/ });
  expect(hucre).toHaveAccessibleName(expect.stringContaining('4 gün gecikti'));
});

it('satır genişletilince belge başına son tarih ve düzeltme notu görünür', async () => {
  render(<DocumentsPage />, { wrapper });
  await user.click(await screen.findByRole('button', { name: /Ali Demir satırını aç/ }));
  expect(await screen.findByText('Fotoğraf okunmuyor, yeniden gönderin')).toBeInTheDocument();
});

it('dosya izinli olmayan belgede yükleme widget bileşeni hiç render edilmez', async () => {
  render(<DocumentsPage />, { wrapper });
  await user.click(await screen.findByRole('button', { name: /Ali Demir satırını aç/ }));
  expect(screen.queryByTestId('evrak-widget-asi-karti')).toBeNull();
  expect(screen.getByText('Bu belge için tarama yüklenemiyor.')).toBeInTheDocument();
});
```

Fikstürü bu senaryolara göre genişlet: `Ali` bir belgede `duzeltme_istendi` + `notMetni` taşır,
`asi-karti` için `dosyaIzinli: false`; `Zeynep`'in `veli-sozlesmesi` belgesi `geciken: true`
ve `sonTarih` bugünden 4 gün önce; `Bora` için `ram-heyet-raporu` `gerekli: false`.

- [ ] **Adım 2: Kırmızı doğrulama**

```bash
npm run test -- tests/routes/documents.test.tsx
```

- [ ] **Adım 3: `evrak-hucre-menu.tsx`**

`components/ui/dropdown-menu.tsx` kullanılır (ham `<button>` YASAK). Menü öğeleri:
- **Onayla** — yalnız `durum === 'teslim_edildi'` iken etkin
- **Düzeltme iste** — bir `Dialog` açar (`Textarea` + gerekçe zorunlu, `belgeDurumSchema`'nın
  `refine`'ı ile doğrulanır — istemci mesajı ile sunucu mesajı AYNI kaynaktan gelir)
- **Dosya** — `belge.dosyaVar` ise "Görüntüle" (`acDocumentDosyasi` → `window.open`),
  `belge.dosyaIzinli` false ise öğe HİÇ render edilmez

Menü tetikleyicisinin erişilebilir adı: `${isim} — ${belge.kisaEtiket} — menü`.

- [ ] **Adım 4: `EvrakHucre`'yi dört duruma taşı**

`evrak-matrisi.tsx` içindeki `EvrakHucre`:

```tsx
function EvrakHucre({ row, orgId, belge, disabled, isim }: EvrakHucreProps) {
  // ⚠ HOOK SIRASI: tüm hook'lar KOŞULSUZ. `gerekli` erken dönüşü
  // hook'lardan SONRA durur (Faz 1'in son bulgusu — bkz. Görev 1'in
  // rules-of-hooks bekçisi). Bu sırayı DEĞİŞTİRME.
  const queryClient = useQueryClient();
  const { activeLocationId } = useLocations();
  const queryKey = documentKeys.matrix(orgId, kampusAnahtari(activeLocationId));
  const mutation = useMutation<void, Error, BelgeDurumInput, ToggleContext>({ /* … */ });

  if (!belge.gerekli) {
    return (
      <td className="px-1 py-3 text-center">
        <span className="mx-auto flex size-7 items-center justify-center text-natural-text-muted" aria-hidden>—</span>
        <span className="sr-only">{DOCUMENTS_METIN.tablo.gerekliDegilSrOnly}</span>
      </td>
    );
  }
  /* … dört durumlu gövde … */
}
```

`onMutate` optimistic güncellemesi artık `durum`'u DOĞRUDAN yazar ve `eksik`/`geciken`
bayraklarını da tutarlı tutar:

```tsx
    onMutate: async (girdi) => {
      await queryClient.cancelQueries({ queryKey });
      const previous = queryClient.getQueryData<DocumentMatrix>(queryKey);
      const tamamlandi = girdi.durum === 'teslim_edildi' || girdi.durum === 'onaylandi';
      queryClient.setQueryData<DocumentMatrix>(queryKey, (mevcut) =>
        mevcut
          ? {
              ...mevcut,
              satirlar: mevcut.satirlar.map((satir) =>
                satir.childId === row.childId
                  ? {
                      ...satir,
                      belgeler: satir.belgeler.map((b) =>
                        b.docType === belge.docType
                          ? { ...b, durum: girdi.durum, notMetni: girdi.notMetni ?? null,
                              eksik: !tamamlandi, geciken: !tamamlandi && b.geciken }
                          : b,
                      ),
                    }
                  : satir,
              ),
            }
          : mevcut,
      );
      return { previous };
    },
```

**⚠ `yenilenmeli` bayrağına DOKUNMA:** optimistic güncellemede hesaplanamaz (yıllık yenileme
kuralı SQL'de `aktif_egitim_yili()` ile belirlenir). `onSettled`'ın invalidate'i gerçek değeri
geri getirir.

- [ ] **Adım 5: `evrak-satir-detay.tsx`**

Genişletilmiş satırın gövdesi. Belge başına bir kart:
- Kısa etiket (accent pill — **semantic tone ALMAZ**, kategori etiketidir)
- Durum rozeti (yukarıdaki eşleme)
- Son tarih · teslim tarihi (varsa)
- `duzeltme_istendi` ise `UyariKutusu tone="warning"` içinde `notMetni`
- `dosyaIzinli` ise mevcut `EvrakYuklemeWidget` + "Görüntüle" düğmesi (Görev 4'ün
  `acDocumentDosyasi`'ı); `dosyaIzinli` false ise widget YERİNE tek satır açıklama
  (`DOCUMENTS_METIN.yukleme.dosyaIzinliDegil`)
- `gerekli === false` belge bu listede HİÇ görünmez (satır detayı kolon hizasına bağlı değil)

- [ ] **Adım 6: Yeşil + mutasyon**

```bash
npm run test -- tests/routes/documents.test.tsx
```

Mutasyon (üçü de ayrı ayrı, her biri geri alınarak):
1. `if (!belge.gerekli)` erken dönüşünü kaldır → "koşulu sağlamayan çocukta hücre boştur" KIRMIZI.
2. `onMutate`'teki `eksik: !tamamlandi` → `eksik: false` → optimistic testlerden biri KIRMIZI.
3. Düzeltme dialogundaki `belgeDurumSchema` doğrulamasını kaldır → "gerekçe olmadan gönderilemez"
   KIRMIZI.

- [ ] **Adım 7: Görsel doğrulama (elle, iki tema)**

`npm run dev` ile `/documents`'ı aç. Kontrol listesi:
- Dört durum da matriste ayırt edilebiliyor mu (yalnız renkle değil, simgeyle de)?
- Nötr hücre "eksik" gibi görünmüyor, değil mi?
- Dokunma hedefleri ≥44px mi?
- Koyu temada kontrast yeterli mi?
Bulguları rapora yaz; düzeltmeyi bu görevde yap.

- [ ] **Adım 8: Tam süit ve commit**

```bash
npm run lint && npm run build && npm run test && npm run check:bundle
git add apps/web/src/features/documents/ apps/web/tests/routes/documents.test.tsx
git commit -m "feat(evrak): G45 Faz 2 Görev 7 — matris dört durumlu kontrole geçti

Hücre artık bekleniyor/teslim_edildi/onaylandi/duzeltme_istendi dördünü
gösteriyor; tıklama ilk ikisi arasında geçiyor, menü Onayla ve gerekçeli
Düzeltme iste eylemlerini taşıyor. Koşulu sağlamayan çocukta hücre nötr
(sr-only açıklamayla). Satır genişletmesi belge başına son tarih, teslim
tarihi, düzeltme notu ve dosya eylemlerini gösteriyor.

Co-Authored-By: Claude Opus 5 (1M context) <noreply@anthropic.com>"
```

---

## Görev 8: Tebligat modalı — gecikme ve son tarih

**Files:**
- Modify: `apps/web/src/features/documents/components/tebligat-modal.tsx`
- Modify: `apps/web/src/features/documents/messages.ts`
- Modify: `apps/web/tests/routes/documents.test.tsx`

**Interfaces:**
- Consumes: `missingDocs(row)` (Faz 1), `DocumentBelgeHucresi.sonTarih/geciken`.
- Produces: değişiklik yok.

- [ ] **Adım 1: Kırmızı test**

```tsx
it('tebligat metni eksik belgenin son tarihini ve gecikmesini taşır', async () => {
  render(<DocumentsPage />, { wrapper });
  await user.click(await screen.findByRole('button', { name: /Zeynep Kaya için tebligat/ }));
  const metin = await screen.findByTestId('tebligat-metin');
  expect(metin).toHaveTextContent('Okul Öncesi Veli Sözleşmesi');
  expect(metin).toHaveTextContent('son teslim tarihi');
  expect(metin).toHaveTextContent('4 gün gecikti');
});

it('gecikmesi olmayan belgede gecikme cümlesi YAZILMAZ', async () => {
  render(<DocumentsPage />, { wrapper });
  await user.click(await screen.findByRole('button', { name: /Ali Demir için tebligat/ }));
  expect(await screen.findByTestId('tebligat-metin')).not.toHaveTextContent('gecikti');
});
```

- [ ] **Adım 2: `tebligat-modal.tsx`**

Belge listesi bugün yalnız etiket basıyor. Her satır şu biçime geçer:

```
- {etiket} — son teslim tarihi: {tarih}{geciken ? ` (${gun} gün gecikti)` : ''}
```

Son tarihi olmayan belge için tarih cümlesi HİÇ YAZILMAZ (boş parantez ya da
"belirtilmemiş" basma — cümle kısalır). Metin anahtarları `DOCUMENTS_METIN.modal`'a eklenir.
Gecikme günü **Görev 6'da kurulan** `features/documents/gecikme.ts`'ten
`gecikmeGunSayisi(belge.sonTarih)` ile okunur — formülü BURAYA KOPYALAMA
(Faz 1'in KK6 dersi: kopyalanan formül er geç ayrışır).

**Toplu tebligat (spec §6.1) bu görevde YAPILMAZ** — seçim kutuları matris tasarımını
değiştirir ve Görev 7'yi yeniden açardı. Faz 2 kapanış raporuna devir olarak yazılır.

- [ ] **Adım 3: Yeşil + mutasyon + commit**

```bash
npm run test -- tests/routes/documents.test.tsx
npm run lint && npm run build && npm run test && npm run check:bundle
git add apps/web/src/features/documents/ apps/web/tests/routes/documents.test.tsx
git commit -m "feat(evrak): G45 Faz 2 Görev 8 — tebligat metnine son tarih ve gecikme bilgisi

Tebligat yazısındaki eksik belge listesi artık son teslim tarihini ve varsa
gecikme gün sayısını taşıyor. Gecikme formülü tek yere (features/documents/
gecikme.ts) çıkarıldı; özet şeridi de oradan okuyor.

Co-Authored-By: Claude Opus 5 (1M context) <noreply@anthropic.com>"
```

---

## Görev 9: `/settings/evrak` — Belge Kataloğu ekranı

**Files:**
- Create: `apps/web/src/routes/settings/evrak.tsx`
- Create: `apps/web/src/features/settings/components/evrak-katalog-listesi.tsx`
- Create: `apps/web/src/features/settings/components/evrak-katalog-dialog.tsx`
- Create: `apps/web/tests/routes/settings-evrak.test.tsx`
- Modify: `apps/web/src/routes/router.tsx`
- Modify: `apps/web/src/features/settings/components/settings-tabs.tsx`
- Modify: `apps/web/src/features/settings/ayar-dizini.ts`
- Modify: `apps/web/src/features/settings/messages.ts`

**Interfaces:**
- Consumes: `fetchDocumentCatalog(orgId)`, `saveDocumentCatalog(orgId, input)`,
  `deleteDocumentCatalog(orgId, docType)`, `documentKeys.catalog(orgId)` (hepsi Faz 1),
  `katalogSchema`/`KatalogInput` (`@shared/documents`), `DialogContent size="lg"` (Görev 3),
  `UyariKutusu` (Görev 3).
- Produces: yeni rota `/settings/evrak`.

**Kapı:** `org.settings` (owner/admin). `RequireNotAccounting` grubu içinde,
`/settings/prereg`'in HEMEN ARDINDA kaydedilir.

- [ ] **Adım 1: Emsal ekranı oku**

`apps/web/src/routes/settings/prereg.tsx` ve `apps/web/tests/routes/settings-prereg.test.tsx`
dosyalarını oku. Yeni ekran bu kalıbı izler: `PageContainer` + `SettingsTabs` + dört durum +
`usePermission` kapısı + `useQuery`/`useMutation` + `toast`.

- [ ] **Adım 2: Kırmızı test — `tests/routes/settings-evrak.test.tsx`**

```tsx
describe('/settings/evrak', () => {
  it('yükleniyor durumunu gösterir', async () => { /* Skeleton */ });
  it('hata durumunda tekrar dene sunar', async () => { /* EmptyState + refetch */ });
  it('org.settings izni olmayan rolde yetkisiz durumu gösterir', async () => {
    // teacher rolü → UnauthorizedState
  });

  it('katalog satırlarını sıraya göre listeler', async () => {
    render(<EvrakSettingsPage />, { wrapper });
    const satirlar = await screen.findAllByTestId('katalog-satir-etiket');
    expect(satirlar[0]).toHaveTextContent('Acil Durumlarda Başvuru Formu');
  });

  it('zorunluluk değiştirilince save_document_catalog çağrılır', async () => {
    render(<EvrakSettingsPage />, { wrapper });
    await user.click(await screen.findByLabelText('Acil Durumlarda Başvuru Formu — zorunluluk'));
    await user.click(screen.getByRole('option', { name: 'İsteğe bağlı' }));
    expect(saveSpy).toHaveBeenCalledWith('org-1', expect.objectContaining({
      docType: 'acil-durum-formu',
      zorunluluk: 'istege_bagli',
    }));
  });

  it('sistem türünde Sil düğmesi YOKTUR', async () => {
    render(<EvrakSettingsPage />, { wrapper });
    expect(screen.queryByRole('button', { name: 'Acil Durumlarda Başvuru Formu — sil' })).toBeNull();
  });

  it('okul-özel türde Sil düğmesi VARDIR', async () => {
    // fikstürde sistemTuru:false bir satır
    expect(await screen.findByRole('button', { name: 'Servis Taahhüdü — sil' })).toBeInTheDocument();
  });

  it('Belge Ekle dialogu sunucudan slug ister (docType göndermez)', async () => {
    render(<EvrakSettingsPage />, { wrapper });
    await user.click(await screen.findByRole('button', { name: 'Belge Ekle' }));
    await user.type(screen.getByLabelText('Belge adı'), 'Servis Taahhüdü');
    await user.type(screen.getByLabelText('Kısa ad'), 'Servis');
    await user.click(screen.getByRole('button', { name: 'Kaydet' }));
    expect(saveSpy).toHaveBeenCalledWith('org-1', expect.not.objectContaining({ docType: expect.anything() }));
  });

  it('aşı kartı ve RAM satırlarında sağlık rızası bilgi kutusu görünür', async () => {
    render(<EvrakSettingsPage />, { wrapper });
    expect(await screen.findAllByText(/sağlık verisi açık rızası aranır/)).toHaveLength(2);
  });

  it('etiket boşaltılamaz', async () => {
    render(<EvrakSettingsPage />, { wrapper });
    const alan = await screen.findByLabelText('Acil Durumlarda Başvuru Formu — belge adı');
    await user.clear(alan);
    await user.tab();
    expect(await screen.findByText('Belge adı en az 2 karakter olmalı')).toBeInTheDocument();
    expect(saveSpy).not.toHaveBeenCalled();
  });
});
```

- [ ] **Adım 3: Kırmızı doğrulama**

```bash
npm run test -- tests/routes/settings-evrak.test.tsx
```

- [ ] **Adım 4: Rota ve kabuk**

`routes/settings/evrak.tsx`, dört durumlu iskelet:

```tsx
export default function EvrakSettingsPage() {
  const { organization } = useOrganization();
  const { can } = usePermission();
  const orgId = organization?.organizationId;
  const yetkili = can('org.settings');

  const query = useQuery({
    queryKey: documentKeys.catalog(orgId ?? 'yok'),
    queryFn: () => fetchDocumentCatalog(orgId as string),
    enabled: yetkili && Boolean(orgId),
  });
  /* yetkisiz → UnauthorizedState; isPending → Skeleton; isError → EmptyState + refetch;
     data → SettingsTabs + EvrakKatalogListesi */
}
```

`router.tsx`: `const EvrakSettingsPage = lazy(() => import('./settings/evrak'));` +
`{ path: '/settings/evrak', element: suspended(<EvrakSettingsPage />) }`, `/settings/prereg`'in
HEMEN ARDINA, AYNI guard grubuna.

`settings-tabs.tsx`: `org.settings` dalına `{ to: '/settings/evrak', label: SETTINGS_METIN.sekmeler.evrak }`
— Ön Kayıt'tan SONRA, Profilim'den ÖNCE. Bu dosyanın "ölü sekme kalmaz" sözleşmesi geçerli.

`ayar-dizini.ts`: en az üç arama kaydı ekle (belge kataloğu, zorunluluk, tarama izni),
mevcut kayıt biçimini BİREBİR izleyerek.

- [ ] **Adım 5: `evrak-katalog-listesi.tsx`**

Her satır bir `Card`. İçerik:
- **Etiket** — `Input`, `onBlur`'da kaydeder; boşaltılamaz (`katalogSchema` doğrulaması)
- **Kısa ad** — `Input` (matris kolon başlığı; ≤20 karakter)
- **Zorunluluk** — `Select` (`zorunlu`/`kosullu`/`istege_bagli`), `accent-*` pill ile gösterilir
- **Koşul** — yalnız `zorunluluk === 'kosullu'` iken görünür; tek seçenek "Özel eğitim ihtiyacı"
- **Yenileme** — `Select` (`tek_seferlik`/`yillik`)
- **Son teslim günü** — `Input type="number"` (0–365), yardım metni:
  "Kayıt tarihinden itibaren kaç gün içinde teslim edilmeli"
- **Tarama yüklenebilir** — `Switch`
- **Aktif** — `Switch`
- **Sıra** — yukarı/aşağı `Button`'ları (iki satırın `sira` değerini takas eder, iki
  `saveDocumentCatalog` çağrısı; ikincisi başarısız olursa ilkini geri alma girişimi YAPILMAZ —
  hata `toast` ile bildirilir ve `invalidateQueries` gerçek sırayı geri getirir)
- **Sil** — YALNIZ `sistemTuru === false` iken; `ConfirmDialog` ile

`asi-karti` ve `ram-heyet-raporu` satırlarında `UyariKutusu tone="info"`:
"Tarama yüklenirse sağlık verisi açık rızası aranır."

**⚠ Sistem türü kilidi:** `sistemTuru === true` satırlarda `docType` DEĞİŞTİRİLEMEZ ve silme
düğmesi HİÇ render edilmez — sunucu zaten reddeder (`sistem_turu` kapısı), ama ölü düğme
göstermek kullanıcıyı yanıltır.

- [ ] **Adım 6: `evrak-katalog-dialog.tsx`**

`Dialog` + `DialogContent size="lg"` (Görev 3). Alanlar: etiket (zorunlu), kısa ad (zorunlu),
açıklama, zorunluluk, yenileme, son teslim günü, tarama izni. `react-hook-form` +
`zodResolver(katalogSchema)`.

**`docType` GÖNDERİLMEZ** — slug'ı sunucu üretir (Faz 1 Görev 6'nın inceleme düzeltmesi:
istemci uydurma slug göndererek katalog dışı tür yaratamaz). Bu, testte
`expect.not.objectContaining({ docType })` ile kilitlenir.

- [ ] **Adım 7: Yeşil + mutasyon**

```bash
npm run test -- tests/routes/settings-evrak.test.tsx
```

Mutasyon: `sistemTuru` kontrolünü kaldır → "sistem türünde Sil düğmesi YOKTUR" KIRMIZI.
Dialogda `docType` alanını payload'a ekle → slug testi KIRMIZI. İkisini de geri al.

- [ ] **Adım 8: Bekçiler ve bundle**

Bu görev yeni bir rota ekliyor — şu bekçiler etkilenebilir:
- `h1-parite-guard` — `PageContainer title` ile tek `<h1>`
- `design-guard` — ham `<button>`/`<input>` yok, ham hex yok
- `appshell-lazy-guard` — rota `lazy` olmalı
- `kart-basligi-paritesi` — yeni `routes/settings/*.tsx` dosyası eşiği ÖLÇÜLEREK güncellenir
  (tahminle DEĞİL: bekçiyi çalıştır, gerçek sayıyı yaz)
- `nav-items-ozet` — `/settings/evrak` ana menüye GİRMEZ; bekçi bunu ölçüyorsa dokunma

```bash
npm run build && npm run check:bundle
```

Yeni chunk lazy olduğundan entry bundle ARTMAMALI. Arttıysa import zincirini incele
(muhtemelen bir statik import kaçmıştır) ve düzelt.

- [ ] **Adım 9: Commit**

```bash
git add apps/web/src/routes/settings/evrak.tsx apps/web/src/features/settings/ \
        apps/web/src/routes/router.tsx apps/web/tests/routes/settings-evrak.test.tsx
git commit -m "feat(evrak): G45 Faz 2 Görev 9 — /settings/evrak belge kataloğu ekranı

Okul artık belge listesini kendisi yönetiyor: zorunluluk, koşul, yenileme
sıklığı, son teslim günü, tarama izni, aktiflik ve sıra. Sistem türleri
silinemez, adları değiştirilebilir. Yeni tür eklerken slug'ı sunucu üretir.
Aşı kartı ve RAM satırlarında sağlık rızası bilgi kutusu.

Co-Authored-By: Claude Opus 5 (1M context) <noreply@anthropic.com>"
```

---

## Görev 9B: Veli portalında bayat rıza görünür olur

**Bu görev plana SONRADAN eklendi (2026-09-04, kontrolör ruling'i).** Görev 9'un dispatch'inde
istenen doğrulama gerçek bir boşluk buldu: veli portalındaki rıza özeti (`riza-ozeti.tsx`)
"bayat rıza" kavramını HİÇ tanımıyor. `rizaDurumuHesapla` yalnız `revokedAt === null` bakıyor;
rıza eski bir hukuki metin sürümüne ait olsa bile rozet **"Verildi" (yeşil)** görünüyor ve tek
aksiyon **"Geri Çek"**.

Bu, Faz 2'nin kendi açtığı bir çıkmaz:
- Görev 2 `health_data` metninin v3.0 sürümünü yayımladı → tüm mevcut rızalar bayatladı.
- Görev 4B kapıyı sürüm-duyarlı yaptı → bayat rızayla aşı/RAM taraması yüklenemiyor (`riza_bayat`).
- Görev 9 okullara `dosyaIzinli`'yi açma imkânı verdi → okul tarama açıyor, `riza_bayat`
  alıyor, veliye haber veriyor.
- **Veli portalı açıyor, "Verildi ✓" görüyor, yapacak bir şey bulamıyor.**

Bugün tek çıkış yolu "Geri Çek → Onay Ver" — iki adımlı, sezgiye aykırı ("neden verdiğimi
geri çekeyim?") ve arada rızasız bir an bırakıyor. Bu görev tek adımlık doğru yolu açıyor.

**Files:**
- Modify: `apps/web/src/features/parent-portal/api.ts`
- Modify: `apps/web/src/features/parent-portal/components/riza-ozeti.tsx`
- Modify: `apps/web/src/features/parent-portal/messages.ts`
- Modify: `apps/web/tests/routes/portal-parent.test.tsx` (ya da rıza özetini kapsayan
  gerçek test dosyası — `grep -rl "RizaOzeti\|rizaDurumuHesapla" apps/web/tests` ile bul)

**Interfaces:**
- Consumes: `fetchLegalTexts(orgId)` ve `aktifLegalText(...)` (`features/privacy/api.ts` —
  veli portalı bunları `hukuki-metin-modal` üzerinden ZATEN kullanıyor, yani RLS veliye
  `legal_texts` okumasına izin veriyor); `grantOwnConsent` (mevcut).
- Produces: `rizaDurumuHesapla` dönüşü `'verildi' | 'bayat' | 'geri_cekildi' | 'kayit_yok'`
  değerlerini alır (bugün üç, dördüncü ekleniyor).

**⚠ Kritik: `grantOwnConsent` zaten doğru davranıyor.** `20260819110000_g26_riza_rpc.sql:214-222`
— sürüm farklıysa eski satır AYNI transaction'da revoke edilip yenisi yazılıyor. Yani yeni bir
RPC YAZILMAZ; yalnız yüzey açılır.

- [ ] **Adım 1: Gerçek durumu doğrula**

Şunları OKU ve raporuna yaz:
- `apps/web/src/features/parent-portal/api.ts` — `VeliRiza` arayüzü ve `fetchVeliRizalar`
  sorgusu (bugün `text_version` SEÇİLMİYOR).
- `apps/web/src/features/parent-portal/components/riza-ozeti.tsx` — `rizaDurumuHesapla`,
  `RIZA_DURUM_TONE`, aksiyon düğmeleri.
- `apps/web/src/features/privacy/api.ts` — `fetchLegalTexts` ve `aktifLegalText` imzaları.
- `rizaDurumuHesapla`'nın BAŞKA tüketicisi var mı? (`grep -rn "rizaDurumuHesapla" apps/web/src`)
  Dönüş tipini genişletmek onları etkiler — hepsini listele.

- [ ] **Adım 2: Kırmızı testler**

```tsx
it('rıza güncel metne aitse "Verildi" rozeti çıkar', async () => {
  // fikstür: consent.textVersion === aktif legal_texts sürümü
  expect(await screen.findByText('Verildi')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Güncel metni onayla' })).toBeNull();
});

it('rıza eski sürüme aitse "Güncellenmeli" rozeti ve tek adımlık onay düğmesi çıkar', async () => {
  // fikstür: consent.textVersion = 'v2.0-2026-08', aktif = 'v3.0-2026-09'
  expect(await screen.findByText('Güncellenmeli')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Güncel metni onayla' })).toBeInTheDocument();
});

it('"Güncel metni onayla" grantOwnConsent çağırır ve geri çekme onayı İSTEMEZ', async () => {
  await user.click(await screen.findByRole('button', { name: 'Güncel metni onayla' }));
  expect(grantSpy).toHaveBeenCalledWith(expect.objectContaining({ consentType: 'health_data' }));
  expect(screen.queryByRole('alertdialog')).toBeNull();
});

it('hiç hukuki metin yayımlanmamışsa rıza "Verildi" kalır (bayat SAYILMAZ)', async () => {
  // fikstür: legal_texts boş
  expect(await screen.findByText('Verildi')).toBeInTheDocument();
  expect(screen.queryByText('Güncellenmeli')).toBeNull();
});
```

Koş: `npm run test -- <bulduğun test dosyası>` → KIRMIZI.

- [ ] **Adım 3: `VeliRiza`'ya `textVersion` ekle**

`fetchVeliRizalar`'ın `select`'ine `text_version` ekle, `VeliRiza` arayüzüne
`textVersion: string` ekle, `VeliRizaQueryRow`'a `text_version: string` ekle, eşlemeye
`textVersion: row.text_version` ekle. Başka hiçbir şeyi değiştirme.

- [ ] **Adım 4: `rizaDurumuHesapla`'yı genişlet**

```ts
// G45 Faz 2 Görev 9B — dördüncü durum: 'bayat'. Rıza VERİLMİŞ ama okulun
// yayımladığı GÜNCEL hukuki metin sürümüne ait DEĞİL. Görev 4B'nin sürüm-
// duyarlı kapısı (manage-child-documents `riza_bayat`) bu rızayla aşı/RAM
// taraması yüklenmesini reddediyor; veli bunu görebilmeli ve tek adımda
// düzeltebilmeli.
//
// aktifSurum null ise (okul hiç metin yayımlamamış) karşılaştırma YAPILMAZ —
// mevcut rıza 'verildi' kalır. Bu, EF'in `saglikRizasiDurumu` yardımcısındaki
// AYNI kural (metni olmayan okul kırılmaz).
export function rizaDurumuHesapla(
  rizalar: VeliRiza[],
  type: ConsentType,
  aktifSurum: string | null,
): RizaDurumu {
  const guncel = rizalar.find((r) => r.consentType === type);
  if (!guncel) return { durum: 'kayit_yok', kanal: null };
  if (guncel.revokedAt !== null) return { durum: 'geri_cekildi', kanal: null };
  if (aktifSurum !== null && guncel.textVersion !== aktifSurum) {
    return { durum: 'bayat', kanal: guncel.channel };
  }
  return { durum: 'verildi', kanal: guncel.channel };
}
```

`RIZA_DURUM_TONE` haritasına `bayat: 'warning'` ekle (Badge 5 tone içinde, GENİŞLETME YOK).

**⚠ Adım 1'de bulduğun diğer tüketicileri de güncelle** — imza değişiyor.

- [ ] **Adım 5: Aksiyon düğmesi**

`bayat` durumunda:
- Rozet: `Badge tone="warning"` + `PARENT_PORTAL_METIN.kvkk.durumBayat` = **"Güncellenmeli"**
- Açıklama satırı: `PARENT_PORTAL_METIN.kvkk.bayatAciklama` =
  **"Onayınız metnin eski bir sürümüne ait. Güncel metni onaylayana kadar bu izne bağlı
  işlemler yapılamaz."**
- Düğme: `PARENT_PORTAL_METIN.kvkk.guncelMetniOnayla` = **"Güncel metni onayla"** →
  `grantOwnConsent` (mevcut `rizaMutation` yolundan geçer)
- **`ConfirmDialog` AÇILMAZ** — bu bir onay verme eylemidir, geri çekme değil.
  CLAUDE.md'nin "tek-tık YASAK" kuralı YIKICI eylemler içindir; mevcut "Onay Ver" düğmesi de
  tek tık çalışıyor (`riza-ozeti.tsx` dosya başı yorumu) — AYNI kalıbı izle.
- "Geri Çek" düğmesi `bayat` durumunda da GÖRÜNÜR kalır (veli rızasını tümden çekebilmeli).

Hukuki metin linki (`HukukiMetinModal`) `bayat` durumunda da açılabilmeli — veli onaylamadan
önce yeni metni okuyabilmeli.

- [ ] **Adım 6: Aktif sürümü çek**

`RizaOzeti` bileşeni `fetchLegalTexts(orgId)` sorgusunu ekler (`privacyKeys.legalTexts(orgId)`
anahtarıyla — `hukuki-metin-modal.tsx:45` ile AYNI anahtar, önbellek paylaşılır) ve her
`ConsentType` için `aktifLegalText(...)`'in sürümünü çıkarır.

**Hook sırası:** yeni `useQuery` erken dönüşlerden ÖNCE, koşulsuz. Sorgu hata verirse ya da
yüklenmemişse `aktifSurum = null` geçilir — yani ekran BOZULMAZ, yalnız bayat uyarısı
gösterilmez (fail-safe: yanlışlıkla "Güncellenmeli" demek, sessizce yanlış "Verildi" demekten
daha az zararlı olurdu ama veriyi beklemeden alarm vermek de yanıltıcıdır; veri gelene kadar
mevcut davranış korunur).

- [ ] **Adım 7: Yeşil + mutasyon kanıtı**

```bash
npm run test -- <test dosyası>
npm run lint && npm run build && npm run test && npm run check:bundle
```

Mutasyon (ikisi de ayrı, geri alınarak):
1. `guncel.textVersion !== aktifSurum` koşulunu `false` yap → "eski sürüme aitse Güncellenmeli"
   testi KIRMIZI düşsün.
2. `aktifSurum !== null` korumasını kaldır → "hiç metin yayımlanmamışsa Verildi kalır" testi
   KIRMIZI düşsün.
**Her mutasyonun gerçekten kırmızı düştüğünü AMPİRİK olarak gör.**

- [ ] **Adım 8: Commit**

```bash
git add apps/web/src/features/parent-portal/ apps/web/tests/
git commit -m "feat(evrak): G45 Faz 2 Görev 9B — veli bayat rızasını görüyor ve tek adımda onaylıyor

Görev 2 hukuki metnin v3.0 sürümünü yayımladı, Görev 4B kapıyı sürüm-duyarlı
yaptı, Görev 9 okullara tarama yüklemeyi açtı — ama veli portalı bayat rıza
kavramını hiç tanımıyordu: rozet 'Verildi' kalıyor, tek aksiyon 'Geri Çek'.
Okul taramayı açtığında veli çıkmaza giriyordu.

Rıza artık dördüncü bir durum taşıyor: 'Güncellenmeli'. Tek tıkla güncel metin
onaylanıyor (grantOwnConsent eski satırı aynı transaction'da revoke ediyor).
Hiç metin yayımlamamış okulda davranış değişmiyor.

Co-Authored-By: Claude Opus 5 (1M context) <noreply@anthropic.com>"
```

---

## Görev 10: Çocuk detayında "Evraklar" sekmesi

**Files:**
- Create: `apps/web/src/features/documents/components/cocuk-evrak-karti.tsx`
- Modify: `apps/web/src/routes/children/detail.tsx`
- Modify: `apps/web/src/features/documents/messages.ts`
- Modify: `apps/web/tests/routes/children-detail.test.tsx`

**Interfaces:**
- Consumes: `fetchDocumentCompliance(orgId)` (Faz 1) — **tek çocuk için ayrı bir RPC YOKTUR**;
  bu sekme roster'ı çeker ve `childId` ile süzer. Sorgu `documentKeys.compliance(orgId)`
  anahtarını paylaştığı için `/documents` ekranından gelen kullanıcıda ÖNBELLEKTEN gelir.
  `IlerlemeCubugu`, `MuhurRozet`, `UyariKutusu`, `acDocumentDosyasi`.
- Produces: `CocukEvrakKarti({ orgId, childId, canManage })`.

- [ ] **Adım 1: Kırmızı test**

`tests/routes/children-detail.test.tsx`'e ekle:

```tsx
it('Evraklar sekmesi seçilene kadar evrak sorgusu ATILMAZ', async () => {
  render(<ChildDetailPage />, { wrapper });
  await screen.findByText('Genel');
  expect(complianceSpy).not.toHaveBeenCalled();
  await user.click(screen.getByRole('tab', { name: 'Evraklar' }));
  await waitFor(() => expect(complianceSpy).toHaveBeenCalledTimes(1));
});

it('eksiksiz çocukta mühür rozeti basılır', async () => {
  render(<ChildDetailPage />, { wrapper });
  await user.click(screen.getByRole('tab', { name: 'Evraklar' }));
  expect(await screen.findByText('Evrak Dosyası Tamam')).toBeInTheDocument();
});

it('Genel sekmesinde eksik belge rozeti görünür', async () => {
  render(<ChildDetailPage />, { wrapper });
  expect(await screen.findByText('3 belge eksik')).toBeInTheDocument();
});

it('canManage olmayan rolde eksik rozeti GÖRÜNMEZ', async () => {
  // teacher fikstürü, documents.manage yok
  render(<ChildDetailPage />, { wrapper });
  expect(screen.queryByText(/belge eksik/)).toBeNull();
});
```

- [ ] **Adım 2: `cocuk-evrak-karti.tsx`**

```tsx
// features/documents/components/cocuk-evrak-karti.tsx — G45 Faz 2 (spec §6.2).
// Tek çocuk için AYRI bir RPC yazılmadı: get_document_compliance zaten org
// roster'ını döndürüyor ve /documents ekranıyla AYNI sorgu anahtarını
// (documentKeys.compliance) paylaşıyor — kullanıcı listeden detaya geçtiğinde
// veri önbellekten gelir, ikinci bir gidiş-dönüş olmaz. 500+ çocuklu bir
// org'da bu tercih yeniden ölçülmelidir (Faz 2 devir listesi).
export function CocukEvrakKarti({ orgId, childId, canManage }: CocukEvrakKartiProps) {
  const query = useQuery({
    queryKey: documentKeys.compliance(orgId),
    queryFn: () => fetchDocumentCompliance(orgId),
    enabled: Boolean(orgId),
  });
  const satir = query.data?.satirlar.find((s) => s.childId === childId) ?? null;
  /* dört durum: isPending → Skeleton; isError → EmptyState; satır yok → EmptyState;
     satır var → IlerlemeCubugu + belge satırları */
}
```

Belge satırı: etiket (accent pill) · durum rozeti · son tarih · teslim tarihi ·
`duzeltme_istendi` ise `UyariKutusu` içinde not · `dosyaVar && canManage` ise "Görüntüle"
(`acDocumentDosyasi`). `gerekli === false` belgeler listelenmez.
`eksikSayisi === 0` ise en üstte `MuhurRozet` (`animate-muhur-bas`) ile
`DOCUMENTS_METIN.cocuk.muhurMetni` = "Evrak Dosyası Tamam".

**Yazma yüzeyi YOK** — durum değiştirme `/documents` ekranında kalır. Bu sekme okuma yüzeyidir;
iki yerde iki farklı yazma yolu tutmak Faz 1'in KK6 dersine aykırıdır.

- [ ] **Adım 3: `detail.tsx` bağlantısı**

`TabsList`'e yeni `TabsTrigger value="evrak"` ekle (Aidat'tan SONRA, Notlar'dan ÖNCE).
`TabsContent value="evrak"` içinde `CocukEvrakKarti` — `enabled: sekme === 'evrak'` kalıbı
bileşenin KENDİ `useQuery`'sinde değil, `detail.tsx`'te sekme koşuluyla mount edilerek sağlanır
(`{sekme === 'evrak' ? <CocukEvrakKarti … /> : null}`) — dosyanın mevcut "Devam"/"Günlük
Raporlar" sekmelerinin izlediği kalıba UYUMLU olanı seç ve gerekçeyi yoruma yaz.

Genel sekmesine tek satırlık özet (`canManage` ise): `Badge tone="danger"` içinde
`DOCUMENTS_METIN.cocuk.eksikRozet(n)` = "3 belge eksik". Bu rozet için ayrı bir sorgu AÇMA —
`documentKeys.compliance` sorgusu Genel sekmesinde de tetiklenmeli mi, yoksa rozet yalnız
Evraklar sekmesi ziyaret edilmişse mi görünmeli? **Karar: Genel sekmesinde de çekilir**
(`enabled: canManage && Boolean(orgId)`), çünkü rozet bir hatırlatmadır ve sekmeye girmeyen
kullanıcıya ulaşması gerekir. Bu, sayfa açılışına bir sorgu ekler; ölçümü rapora yaz.

- [ ] **Adım 4: Yeşil + mutasyon + tam süit + commit**

```bash
npm run test -- tests/routes/children-detail.test.tsx
npm run lint && npm run build && npm run test && npm run check:bundle
```

Mutasyon: `canManage` kontrolünü kaldır → "canManage olmayan rolde rozet GÖRÜNMEZ" KIRMIZI.

```bash
git add apps/web/src/features/documents/ apps/web/src/routes/children/detail.tsx apps/web/tests/routes/children-detail.test.tsx
git commit -m "feat(evrak): G45 Faz 2 Görev 10 — çocuk detayında Evraklar sekmesi

Çocuğun evrak dosyası tek ekranda: tamamlanma çubuğu, belge başına durum,
son tarih, teslim tarihi, düzeltme notu ve dosya görüntüleme. Eksiksizse
mühür rozeti basılır. Genel sekmesine eksik belge rozeti eklendi (yalnız
evrak yönetebilen roller). Yazma yüzeyi bilerek /documents'ta bırakıldı.

Co-Authored-By: Claude Opus 5 (1M context) <noreply@anthropic.com>"
```

---

## Görev 11: Faz 1'in küçük borçları

Faz 1 kapanış raporunun §5'inde "Faz 2'de yapılabilir" diye bırakılan üç kalem.

**Files:**
- Create: `supabase/migrations/20260904120000_g45_katalog_sinirlari.sql`
- Modify: `supabase/tests/database/100_g45_evrak_katalog.sql`
- Modify: `supabase/tests/database/101_g45_uyum.sql`

**Interfaces:**
- Consumes: `save_document_catalog(p jsonb)` (Faz 1, `20260903160000` + `20260903170000`).
- Produces: aynı imza, aynı dönüş şekli — **sözleşme DEĞİŞMEZ**, yalnız hatalı girdide
  ham `23514` yerine `gecersiz_girdi` döner.

- [ ] **Adım 1: Kırmızı pgTAP**

`supabase/tests/database/100_g45_evrak_katalog.sql` (bugün `plan(29)`) → `plan(33)`.
Dört yeni assert:

30. `son_tarih_gun = 400` ile `save_document_catalog` → `gecersiz_girdi` (bugün ham `23514`)
31. `etiket = ''` ile → `gecersiz_girdi`
32. `kisa_etiket` 30 karakterle → `gecersiz_girdi`
33. `document_catalog_org_idx` indeksi ARTIK YOKTUR
    (`hasnt_index('public','document_catalog','document_catalog_org_idx', …)`)

`supabase/tests/database/101_g45_uyum.sql` (bugün `plan(21)`) → `plan(23)`.
İki yeni assert (Faz 1 devir md.6 — teacher/parent dalları mutasyon-test edilmemişti):

22. Öğretmen rolüyle `get_pending_counts`'un `eksik_evrak`'ı YALNIZ kendi sınıfının
    çocuklarını sayar (owner'ın gördüğü sayıdan KÜÇÜK, elle hesaplanan değere EŞİT)
23. Veli rolüyle `eksik_evrak` YALNIZ kendi çocuğunu sayar

```bash
npx -y supabase@2.116.0 db reset && npx -y supabase@2.116.0 test db
```

Beklenen: 30–33 ve 22–23 KIRMIZI.

- [ ] **Adım 2: Migration**

```sql
-- G45 Faz 2 Görev 11 — save_document_catalog sınır doğrulaması + gereksiz
-- indeksin düşürülmesi. Faz 1 kapanış raporu §5 md.5 ve md.7.
--
-- (1) Sınır dışı `son_tarih_gun`/`etiket`/`kisa_etiket` bugün YALNIZ tablo
--     CHECK'ine takılıyor ve istemciye ham `23514` sızıyor. RPC'nin kendi
--     kapısı `gecersiz_girdi` üretir — mapDocumentsError bunu zaten Türkçe
--     bir mesaja çeviriyor.
-- (2) `document_catalog_org_idx` gereksiz: bileşik PK (organization_id,
--     doc_type) zaten SOLDAN karşılıyor.
--
-- GERİ ALMA:
--   create index document_catalog_org_idx on public.document_catalog (organization_id);
--   -- save_document_catalog: 20260903170000_g45_katalog_rpc_duzeltme.sql'deki
--   -- ÖNCEKİ gövde `create or replace` ile geri yüklenir.
--   -- 100_g45_evrak_katalog.sql plan(33) → plan(29); 101_g45_uyum.sql plan(23) → plan(21).

drop index if exists public.document_catalog_org_idx;

create or replace function public.save_document_catalog(p jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
…
$$;

revoke all on function public.save_document_catalog(jsonb) from public, anon, authenticated;
grant execute on function public.save_document_catalog(jsonb) to authenticated;
```

**Gövde nasıl üretilir:** `20260903170000_g45_katalog_rpc_duzeltme.sql`'deki
`save_document_catalog` gövdesini BİREBİR kopyala; yalnız mevcut girdi doğrulama bloğunun
SONUNA (abonelik/rol kapılarından SONRA, `insert`/`update` dalından ÖNCE) şu üç kapıyı ekle.
Değişken adları o dosyadaki gerçek adlarla eşleşmelidir — aşağıdakiler bir taslaktır,
kopyalamadan önce gerçek adları `grep` ile doğrula:

```sql
  if v_son_tarih_gun is null or v_son_tarih_gun < 0 or v_son_tarih_gun > 365 then
    raise exception 'gecersiz_girdi';
  end if;
  if v_etiket is null or char_length(btrim(v_etiket)) not between 2 and 80 then
    raise exception 'gecersiz_girdi';
  end if;
  if v_kisa_etiket is null or char_length(btrim(v_kisa_etiket)) not between 2 and 20 then
    raise exception 'gecersiz_girdi';
  end if;
```

Gövdenin geri kalanını `diff` ile doğrula: eski ve yeni gövde arasındaki TEK fark bu üç blok
olmalıdır. `diff` çıktısını rapora yapıştır.

**⚠ Sınır değerleri `katalogSchema` (`packages/shared/src/documents.ts`) ve tablo CHECK'i ile
BİREBİR aynı olmalıdır.** Üç kaynağı yan yana koy ve doğrula; ayrışıyorlarsa DUR ve raporla —
üçüncü bir doğruluk kaynağı yaratmak Faz 1'in E13 dersine aykırıdır.

- [ ] **Adım 3: Yeşil + mutasyon + commit**

```bash
npx -y supabase@2.116.0 db reset && npx -y supabase@2.116.0 test db
npm run lint && npm run build && npm run test && npm run check:bundle
```

Mutasyon: `son_tarih_gun` kapısını kaldır → assert 30 KIRMIZI. Geri al.

```bash
git add supabase/migrations/20260904120000_g45_katalog_sinirlari.sql supabase/tests/database/
git commit -m "fix(evrak): G45 Faz 2 Görev 11 — katalog sınırları RPC seviyesine taşındı

Sınır dışı son_tarih_gun/etiket/kisa_etiket artık ham 23514 yerine
gecersiz_girdi ile reddediliyor. Gereksiz document_catalog_org_idx
düşürüldü (bileşik PK soldan karşılıyor). eksik_evrak sayacının öğretmen
ve veli dalları artık assert'le kilitli.

Co-Authored-By: Claude Opus 5 (1M context) <noreply@anthropic.com>"
```

---

## Görev 12: Doküman senkronu ve Faz 2 kapanış raporu

**Files:**
- Modify: `teknik-mimari.md`
- Modify: `docs/audit/45-evrak-takibi.md`
- Modify: `docs/superpowers/specs/2026-09-03-g45-evrak-takibi-design.md`

**Interfaces:**
- Consumes: Görev 1–11'in commit'leri ve raporları.
- Produces: yok (yalnız doküman).

**⚠ Bu görev KOD ve MIGRATION'a DOKUNMAZ.** Bir kırık bulursan DÜZELTME — raporun
"kapsam dışı bulgular" bölümüne yaz ve kontrolöre bildir. (Faz 1'de bu kural bir gerçek kırığı
ortaya çıkardı ve AYRI bir commit'le kapatıldı; aynı yol izlenir.)

- [ ] **Adım 1: `teknik-mimari.md`**

- §7.2r — `log_pii_view`'ın yeni `child_document` dalı; `upgrade_legal_texts_v3`
- §7.4 — RPC envanterine `upgrade_legal_texts_v3` satırı; `log_pii_view` satırı güncellenir;
  `manage-child-documents` EF satırına `riza_bayat` eklenir
- §9.3 — bileşen envanterine `IlerlemeCubugu`, `UyariKutusu`, `DialogContent size`
- §11.1 — `/documents` paragrafı YENİDEN yazılır (dört durumlu hücre, URL filtreleri, sınıf
  filtresi, sıralama); `/settings/evrak` ve çocuk detayı "Evraklar" sekmesi EKLENİR
- §16 — KVKK bölümüne v3.0 metin sürümü, `pii.viewed / child_document` paragrafı ve
  Görev 4B'nin sürüm-duyarlı rıza kapısı (`riza_bayat`, 403)
- §19 — karar kaydına K-G45-9, K-G45-10, E14, E15, E16, E17

**Kural:** her DDL/imza iddiası GERÇEK dosyadan (`grep`/`sed`) doğrulanarak yazılır.
Faz 1'in Important #1 dersi: "dosya adının doğru olduğunu" doğrulamak, "içeriğin iddia edilen
sayıyla eşleştiğini" doğrulamak DEĞİLDİR.

- [ ] **Adım 2: `docs/audit/45-evrak-takibi.md` — Faz 2 bölümü**

Yeni `## 9. Faz 2 — Personel Yüzeyleri (kapanış)` bölümü:
- Teslim listesi (üç migration, iki ui bileşeni, üç ekran, kaç commit; Görev 4B'nin
  plana sonradan eklendiği ve NEDEN eklendiği açıkça yazılır)
- Ölçümler — **bizzat koşulan** beş komutun çıktısı (tahmin YOK)
- Kontrolörün bu fazda verdiği ruling'ler (tam gerekçe + yanlışsa maliyeti)
- Faz 3'e devirler:
  - Toplu tebligat (Görev 8'de bilerek yapılmadı)
  - `exhaustive-deps` ölçüm sonucu (Görev 1 Adım 6)
  - `get_document_compliance` performansı 500+ çocukta ölçülmedi;
    çocuk detayı sekmesi de aynı roster'ı çekiyor
  - `is_submitted` kolonunun düşürülmesi (ayrı temizlik kartı)
  - `children.special_education` rıza kapısı sorusu (bu planın "kapsam dışı" notu)
  - `sihirbaz-adimlari.tsx:151-159` ham `<button>` (Faz 1 devri, hâlâ açık)
  - `teknik-mimari.md:3064,3121` `/on-kayit/:kod` yazım hatası (Faz 1 devri, hâlâ açık)
- 🔒 Kullanıcı adımları: canlıya çıkıldığında koşulacak el ile duman listesi (spec §10.3)
  + v3.0 metin sürümünün velilere yeniden onay göstereceği uyarısı

- [ ] **Adım 3: Spec senkronu**

`docs/superpowers/specs/2026-09-03-g45-evrak-takibi-design.md`:
- §6.1'e sınıf filtresi (K-G45-9) işlenir; vardiya filtresi metinden ÇIKARILIR
- §9'un "Faz 2'ye devredildi" paragrafı "Faz 2'de yapıldı (`20260904100000`)" olarak güncellenir
- §12'nin ilgili satırları KAPANDI olarak işaretlenir

- [ ] **Adım 4: Son doğrulama ve commit**

```bash
npm run lint && npm run build && npm run test && npm run check:bundle
npx -y supabase@2.116.0 db reset && npx -y supabase@2.116.0 test db
git status --short   # temiz olmalı (commit öncesi yalnız doküman dosyaları)
```

```bash
git add teknik-mimari.md docs/audit/45-evrak-takibi.md docs/superpowers/specs/
git commit -m "docs(evrak): G45 Faz 2 — teknik mimari senkronu ve faz kapanış raporu

teknik-mimari.md §7.2r/§7.4/§9.3/§11.1/§16/§19 Faz 2'nin getirdiği üç ekran,
iki ui bileşeni ve üç migration ile hizalandı. Kapanış raporuna Faz 2 bölümü,
ölçümler, ruling'ler ve Faz 3 devirleri eklendi.

Co-Authored-By: Claude Opus 5 (1M context) <noreply@anthropic.com>"
```

---

## Faz 2 kapanış ölçütleri

Faz 2 şu koşulların HEPSİ sağlandığında kapanır:

1. On dört görevin (1, 2, 3, 4, 4B, 5-9, 9B, 10-12) tamamı DONE, her biri kendi commit'inde.
2. `npx -y supabase@2.116.0 test db` → `Result: PASS`, dosya sayısı ≥ 106.
3. `npm run test` → tüm dosyalar PASS, `skip` YOK.
4. `npm run lint` → çıktı BOŞ.
5. `npm run build` → yalnız bilinen rolldown chunk uyarısı.
6. `npm run check:bundle` → ≤ 260 KB.
7. Bütün-dal final incelemesi (fresh reviewer, tüm Faz 2 diff'i) temiz.
8. `git status` temiz; **PUSH YAPILMADI**.
9. Kapanış raporu §9 yazılı ve ölçümler bizzat koşulmuş.

Faz 3 planı (sihirbaz + veli yüzeyi + hatırlatma bağları) bu koşullar sağlandıktan SONRA,
Faz 2'nin gerçek yüzeyleri görülerek yazılır.
