# 33 · Repo Hijyeni ve Doküman Onarımı (G33) — Kapanış Raporu

**Tarih:** 2026-08-24
**Dal:** `dev` (dal politikası — feature dalı açılmadı; her paket kendi commit'i)
**Plan:** `docs/plans/33-repo-hijyen.md` (ONAYLANDI 2026-08-21; K1–K6 kullanıcı kararları)
**Seri ucu:** `1492450` · Seri tabanı: `97974da` (plan commit'i)
**Süreç:** üç katmanlı orkestrasyon (Fable plan/rapor · Opus görev kartı + paket incelemesi ·
Sonnet kod). Her paket ayrı Opus incelemesinden **0 KRİTİK / 0 ÖNEMLİ** ile geçti.

> Bu rapordaki her sayı, yanında yazan komutla bu oturumda yeniden üretilmiştir. Kaynağı
> gösterilemeyen hiçbir değer yazılmamıştır.

---

## 1 · Özet

G33, ürün davranışını değil **repo hijyenini** hedefleyen bir bakım serisidir. Amaç üç
başlıkta toplanır: (a) yaşayan dokümanların (özellikle tek doğru kaynak olan
`teknik-mimari.md`'nin) bugünkü kodla hizalanması, (b) kökte ve `apps/web` içinde biriken
ölü dosya/kod/metin artıklarının temizlenmesi, (c) kapanmış işlerin kayıtlarının şerh ve
kapanış raporlarıyla tamamlanması.

**Keşif (2026-08-21):** 7 boyut × (1 keşif ajanı + 1 şüpheci doğrulayıcı) = **14 Opus ajanı**,
737 araç çağrısı. Toplam **117 bulgu** üretildi; şüpheci tur **109'unu doğruladı, 8'ini
çürüttü**. Çürütülen 8 bulgu plana "Yapılmayacaklar" olarak gerekçeleriyle yazıldı (§6) —
yani seri, kendi keşfinin %7'sini bilerek uygulamadı.

Neden gerekliydi: keşif, "canlıda açık KRİTİK delik" diyen bir güvenlik raporunun (`27-
guvenlik-kritik.md`) aslında 2026-08-18'de prod'da kapanmış olduğunu, `teknik-mimari.md`
§10 ağacının hâlâ 2026-08-04'te sökülen `src/` ve `server.ts`'i listelediğini, dört ekran
metninin ölü katalog anahtarı olarak beklediğini ve iki Edge Function'ın aynı 550 KB'lık
font modülünü iki ayrı kopya olarak taşıdığını gösterdi. Bunların hiçbiri kullanıcıyı o gün
etkilemiyordu; hepsi bir sonraki oturumu yanlış yönlendirecek türden kayıt hatalarıydı.

**Ağaç etkisi:** `git diff --shortstat 97974da HEAD` → **138 dosya, +1594 / −1700**.
Uygulanmış migration dosyası, prod şeması ve `.superpowers/` dizini **hiç değişmedi**;
prod'a hiçbir şey uygulanmadı.

---

## 2 · Paket dökümü

| Paket | Commit | Diffstat | Konu |
|---|---|---|---|
| P-1 | — (git dışı) | — | Disk artıkları |
| P-2 | `f473d3b` | 36 dosya, +142 / −93 | Arşiv taşımaları (K2 + K3) |
| P-3 | `d472d9e` | 17 dosya, +576 / −141 | Yaşayan doküman onarımı |
| P-4 | `c26341b` | 44 dosya, +203 / −1011 | apps/web + shared ölü kod (K4 + K5) |
| P-5 | `416b965` | 10 dosya, +65 / −391 | supabase tekilleştirme + seed (K6) |
| P-6 | `433852f` | 36 dosya, +185 / −66 | Tarihsel doküman şerhleri |
| P-7 | `1492450` | 2 dosya, +425 | Eksik kapanış raporları |
| P-8 | bu commit | 2 dosya | Kapanış raporu + plan durum satırı |

### P-1 · Disk temizliği (K1) — commit yok

Beşi de `.gitignore` kapsamındaydı; `git status` değişmedi. Silindi: kök `dist/`,
`firestore-debug.log`, kök `node_modules/` (**733 MB**, öksüz — kökte `package.json` yok),
kök `test-results/`, `.playwright-mcp/`. Teyit (`[ -e <yol> ]`, bu oturum): beşi de **yok**.
Korunması kararlaştırılanlar yerinde: `.superpowers/`, `apps/web/dist`, `supabase/.temp`.

### P-2 · Arşiv taşımaları — `f473d3b`

- **7 belge `git mv` ile `docs/arsiv/eski-uygulama/` altına:** POSITIONING, PRELAUNCH_AUDIT,
  PRODUCT_UX_AUDIT, ROADMAP, ROLE_GRANULARITY, SECURITY_AUDIT + `docs/STYLE_GUIDE.md`.
  Her birinin başına "⛔ ARŞİV" şeridi; ROADMAP durum satırı "Aktif" → "ARŞİV". Gövdeler
  değişmedi. Altısı birbirine göreli atıf verdiğinden birlikte taşındı — bağlar bozulmadı.
- **`design_handoff_tema_v2/` → `docs/arsiv/design-handoff-tema-v2/`** (12 dosya; prototip
  `Anaokulu Uygulama v2.dc.html`, `support.js`, `TOKENS.css` ve 6 logo varlığı dahil).
  `CLAUDE_CODE_PROMPT.md` silindi (tek kullanımlık istem).
- Atıflar yeni yollara çevrildi: `teknik-mimari.md`, `apps/web/src/styles/app.css` (yorum
  satırları), `tokens.test.ts`, `kontrast.test.ts`, showcase token bölümü, iki SDD planı.
  Şerit eklenmesiyle kayan iki satır-numarası atfı (STYLE_GUIDE 215-217, SECURITY_AUDIT
  44-47) dosyadan yeniden ölçülerek düzeltildi.
- `docs/audit/.gitkeep` silindi (dizin dolu — bugün 41 rapor). Yeni: `docs/README.md` (dizin
  haritası), `docs/superpowers/README.md` (Aşama 0-16 arşiv başlığı), `docs/arsiv/README.md`
  (eski yol → yeni yol eşleme tablosu).

**Sonuç (bu oturum, `ls -1 *.md`):** kökte yalnız `CLAUDE.md`, `README.md`,
`teknik-mimari.md` kaldı. `docs/arsiv/` altında 19 dosya (`find docs/arsiv -type f`).
Kök `design_handoff_tema_v2` yoluna atıf yapan tek yer, planın kendi metnidir.

### P-3 · Yaşayan doküman onarımı — `d472d9e`

`teknik-mimari.md` +493 satır değişti. Doğrulanan başlıca kalemler (grep, bu oturum):
§0 CLAUDE.md eşlemesi · §1 aşama tablosuna Durum sütunu · §6.4 yol
`packages/shared/src/features.ts` · eksik `## 7. Veri Modeli` üst başlığı geri kondu ·
§7.2b `lotteries.planned_date` + §7.2n G30 Faz 5'in dört tablosu · §7.4'e Faz 5 RPC'leri,
`manage-payment-receipts` / `public-prereg` EF'leri, G31 `upgrade_legal_texts_v2` ·
§8.3 Turnstile'ın gerçek kapsamı · §9.3 envanteri (FileTrigger/UnauthorizedState/RadioGroup/
MaskeliDeger; SekmeCubugu ui-atomu ↔ feature ikizi ayrımı) · §10.1 ağacından sökülen `src/`
ve `server.ts` çıktı, `emails/` `legal/` `docs/arsiv/` girdi · §11.1'e eksik 11 rota + veli
alt-rotaları · §12 dal politikasına çekildi · §14 altına **G11-G33 özet tablosu**.

Çevre dokümanlar: `CLAUDE.md`'ye migration damga kuralı (yeni damga dizindeki en büyükten
büyük olmalı — `20260826100000`'den sonra) + Actions kotası + Domain/Resend durumu;
`README.md` başlığı "İLK ADIM PORTAL — Okul Yönetim Sistemi" ve Yapı tablosu; `docs/runbooks/
restore.md` EF secret listesi **3 → 12** (her biri "yoksa ne bozulur" notuyla) ve VITE
değişkenleri 2 → 5; `docs/route-redirects.md`; `emails/*.html` marka 12 satır + sürüm etiketi
`v2.0-2026-08`; `legal/kvkk-basvuru.md`'nin üç ölü atfı `legal_texts` v2.0'a; `legal/
incident.md` marka ×4; workflow yorumları ("kök package.json dondurulmuş" → "kökte yok");
`apps/web/netlify.toml`'a "bu blok prod'da uygulanmaz, tek kaynak `public/_redirects`" şerhi;
Aşama 0 kontrol listesi madde bazlı durumlandırıldı (**madde 5 GEÇERSİZ** — dal politikası)
+ "AÇIK KALEMLER" bölümü açıldı.

### P-4 · apps/web + packages/shared ölü kod — `c26341b`

Serinin tek **davranış dokunuşu olan** paketi; dokunuşlar kullanıcı onaylı K4/K5 kapsamıyla
sınırlı kaldı. −1011 satırla serinin en büyük silmesi.

1. **K4 — üç ölü tasarım bileşeni silindi:** `ui/data-table.tsx`, `ui/pagination.tsx`,
   `ui/child-card.tsx` + testleri + showcase bölümleri. Hiçbir ürün ekranı tüketmiyordu.
   Birlikte `@tanstack/react-table` (prod bağımlılığı) ve `js-yaml` (dev) kaldırıldı —
   `package.json`'da ikisi de yok (grep, bu oturum). `@tanstack/react-query` yerinde.
2. **Ölü export'lar:** `signReceiptViewVeli`, `DropdownMenuGroup`, `SheetClose` — üçü de
   `apps/web/src/` altında artık geçmiyor.
3. **Eksik istemci kapısı kapandı:** `uploadAbsenceDocumentFile` ve `uploadChildDocumentFile`
   artık dosya boyutunu da reddediyor (10 MB, `gecersiz_girdi`) — `drivers/api.ts` kalıbı.
   `ABSENCE_DOCUMENT_MAX_BYTES` / `DOCUMENT_MAX_BYTES` sabitleri ilk kez tüketiliyor;
   iki yeni test ağ turu yapılmadığını kanıtlıyor.
4. **K5 BAĞLA (5 anahtar → 5 ekran):** `dekont.beyanIpucu` → dekont-yükle · `meb.hepsiAktarildi`
   → MEB paneli boş-durumu · `compose.noDataWarning` → gelişim sekmesi · `form.kendiKaydiEtiketi`
   → izin formu (buradaki **hardcoded-string ihlali** kapandı) · `sablon.yerTutucuIpucu` →
   şablon kütüphanesi. Beşi de bugün hem `messages.ts`'te hem ilgili `.tsx`'te geçiyor
   (grep, bu oturum); her biri kendi rota testiyle.
5. **K5 SİL (13 anahtar):** children ×3, bulletins ×3, lottery ×2, reports ×2, fees ×1,
   health ×1, staff ×1 — gerekçe yorumlarıyla birlikte.
6. `@shared/medication`'ın `ilacKaydiSchema`'sı ilaç sekmesine `zodResolver` olarak bağlandı
   (silinmedi — migration yorumları ona atıf yapıyor); görünen hata metni yerinde, davranış
   değişmedi. `@shared/mask` başlığına "bugün ekran tüketicisi yok — G26 KVKK altyapısı" şerhi.
7. **`packages/shared` ilk kez lint kapsamına girdi:** kendi `eslint.config.js`'i apps/web
   yapılandırmasını yeniden dışa veriyor; lint script'i bugün
   `eslint . && eslint ../../packages/shared` (42 kaynak dosya ilk kez tarandı).
8. `children-form.test.tsx` yük altında kırılgan testine `{ timeout: 15_000 }`.

### P-5 · supabase tekilleştirme + seed (K6) — `416b965`

- **Inter fontu tek kaynağa:** `inter-base64.ts` (550 KB) ve `Inter-OFL.txt`, `lottery-report`
  ile `manage-attendance-alerts` altındaki ikişer kopyadan çıkarılıp `functions/_shared/`
  altına alındı; iki `index.ts` bugün `from '../_shared/inter-base64.ts'` diyor (grep).
  `lottery-report/Inter-Regular.ttf` (412 KB) silindi — base64 gövdesinden bayt-bayt
  yeniden üretilebilirliği doğrulanmış (411640 bayt, md5 `4145168e52304666dee7c976559aa0e4`),
  yeniden üretim komutu modül başlığına yazılmıştır. SIL Open Font License yükümlülüğü için
  OFL metni `_shared` altında **kaldı**. Bayat yorumlar gerçeğe göre düzeltildi.
- **seed.sql (yalnız yerel `db reset` etkiler):** 233 satırlık gömülü `v0-taslak` hukuki metin
  bloğu, G31'in `select public.upgrade_legal_texts_v2(<org>, <aktör>)` çağrısıyla değişti;
  içindeki iki ölü atıf (`legal/acik-riza.md`, `ACTIVE_TEXT_VERSION` — ikisi de repoda yok)
  temizlendi. Üç `consents` satırının `text_version`'ı `v1.0-2026-09` → **`v2.0-2026-08`**
  (grep: dosyada `v1.0-2026-09` ve `v0-taslak` artık yalnız açıklayıcı yorumda geçiyor).
  `consents` insert'leri `legal_texts`'ten önce koştuğu için alt sorgu kullanılmadı.
- `config.toml`'a e-posta şablonu `content_path` değerlerinin **depo köküne göreli** olduğu
  uyarısı (iki denetimde `supabase start` bu yüzden patlamıştı). Kök `.gitignore`'daki
  `supabase/.temp/` + `supabase/.branches/` tekrar satırları kaldırıldı — `supabase/.gitignore`
  zaten kapsıyor, `git check-ignore` ile teyit edildi.

### P-6 · Tarihsel doküman şerhleri — `433852f`

Şerh biçimi sabit: başlığın altına tek `> **KAPANIŞ/REVİZYON ŞERHİ <tarih>:**` bloğu;
**gövdeler değişmedi**.

- **`27-guvenlik-kritik.md` (yüksek öncelikli):** "prod'da açık" durumu kapandı — düzeltmeler
  2026-08-18'de G29 ile canlıya çıktı (PR #97 → #98, `main=e23707b`). `09-guvenlik-denetimi.md`
  bayatlık şerhi. `08-kvkk-envanteri.md`: bayatlık şerhi + **46 ölü migration adı** bugünkü
  damgalara çevrildi (`20260804194630`→`20260805101000`, `20260804220414`→`20260805102000`,
  `20260805060341`→`20260805103000`, `20260805061642`→`20260805104000`); satır numaraları
  ve dosya içerikleri aynı. `25-iki-asamali-dogrulama` (audit + plan) G32 şerhi.
  `26-maskeleme` başlık tarihi commit tarihiyle hizalandı (08-18 → 08-17).
- `docs/plans/30-tema-v2.md` ve `29-toplu-entegrasyon-push.md` durum satırları KAPANDI + PR
  zinciri; `docs/audit/30-tema-v2.md`'ye "PR #103/#105 ile canlıda"; `30-merge-gunu-duman.md`
  ile çelişki giderildi (ad korundu, H1'e "(G30 kodu, G31 turunda)" notu); 15/18/19/29
  planlarına "`git checkout -b` adımları dal politikasıyla yürürlükten kalktı" şerhi (11
  komut satırı tarihsel kayıt olarak **duruyor**); `00-INDEX.md` durum bloğu;
  `G00-calisma-kurallari.md`'nin "her görev için ayrı branch aç" satırı CLAUDE.md'ye hizalandı;
  muhasebe serisi 4 belgeye "G03/G04 kart numaralarıyla İLGİSİZ" notu.
- **`.superpowers/` atıfları:** yanlarına "yerel SDD defteri / oturum artefaktı — repoya dahil
  değildir" ibaresi. Üç KVKK raporundaki (`26-erisim-logu`, `26-haklar`, `26-saklama`) "TEK
  gereksinim kaynağı" iddiası "oturum artefaktı; izlenen kaynak `docs/gorev-kartlari/
  G26-kvkk-duzeltmeleri.md`" olarak düzeltildi — grep bugün `docs/` altında bu iddiadan
  **hiç** bulmuyor (yalnız planın tarif satırı hariç).
- `git mv docs/audit/30-kvkk-metin-hammadde.md → 31-kvkk-metin-hammadde.md` + H1 (G31).

### P-7 · Eksik kapanış raporları — `1492450`

- **`docs/audit/29-toplu-entegrasyon-push.md`** (235 satır) — G11-G28 zincirinin dev'e ve
  oradan main'e taşınması: PR #97 (`984a210`) → #98 (`e23707b`) → #99 (`10e5468`); entegrasyon
  merge'ü `f162886`; çözüm reçetesi bekçi komutlarının boş çıktısıyla kanıtlandı.
- **`docs/audit/32-mfa-istege-bagli.md`** (190 satır) — G32; 4 commit `c6f3633`..`1ef2c10`,
  15 dosya, +290/−775; migration SIFIR kanıtı; PR #107 → #108 → #109.

Not: yazım sırasında planın P-7 tarifiyle repo arasında **üç uyuşmazlık** bulundu ve rapor
plana değil repoya göre yazıldı — (a) G29'un dersi "squash sonrası çakışma" değil, merge-base
kaynaklı sessiz çift-migration/diriliş tuzağıdır; (b) PR #97 squash değil **merge commit**
olarak kapandı; (c) G32'nin test etkisi kaynaksız "20" değil, git ile sayılan **12 statik test
bloğu**dur (3689 → 3677). Bu, planın kendisinin de denetlenebilir olduğunu gösteren istenen
davranıştır.

---

## 3 · Kapılar

### Baseline (2026-08-21, plan §Baseline)

| Kapı | Değer |
|---|---|
| typecheck | 0 hata |
| lint | 0 (yalnız `apps/web`) |
| vitest | 4010 / 4010 |
| build | ✓ |
| giriş yükü (gzip) | 227.78 KB / 260 KB |

### Nihai koşu (2026-08-24, bu inceleme — `cd apps/web && npm run typecheck && npm run lint && npx vitest run && npm run build && npm run check:bundle`)

```
> @anaokulu/web@0.0.1 typecheck
> tsc --noEmit
=== TYPECHECK EXIT: 0 ===

> @anaokulu/web@0.0.1 lint
> eslint . && eslint ../../packages/shared
=== LINT EXIT: 0 ===

 RUN  v4.1.10 E:/Proje/Kayıt/apps/web
 Test Files  221 passed (221)
      Tests  3994 passed (3994)
   Duration  89.21s
=== VITEST EXIT: 0 ===

✓ built in 2.52s
=== BUILD EXIT: 0 ===

=== Bundle Boyut Bütçesi (ilk yükleme JS: entry + modulepreload) ===
  Toplam (ilk yükleme) : 227.68 KB
  Bütçe                : 260.00 KB
[check-bundle-budget] BAŞARILI: ilk yükleme JS toplam gzip boyutu (227.68 KB) bütçe içinde (<= 260.00 KB).
=== BUNDLE EXIT: 0 ===
```

### Değişimin aritmetiği

| Kapı | Baseline | Son | Fark ve gerekçe |
|---|---|---|---|
| typecheck | 0 | **0** | — |
| lint | 0 | **0** | kapsam **büyüdü**: `packages/shared`'ın 42 dosyası ilk kez tarandı (P-4.9) |
| vitest | 4010 | **3994** | −23 (K4 ile silinen bileşenlerin testleri) +7 (K5 rota testleri ×5 + boyut kapısı testleri ×2) = **−16** |
| giriş yükü | 227.78 KB | **227.68 KB** | −0.10 KB; bütçeye boşluk **32.32 KB** |

Ayrıca: `apps/web` prod bağımlılıklarından 1 paket (`@tanstack/react-table`), dev
bağımlılıklarından 1 paket (`js-yaml`) düştü; repodan 412 KB'lık ikiz font dosyası ve
550 KB'lık ikinci base64 kopyası kalktı.

**Temizlik teyidi (bu oturum):** `git status --short` → **boş**.
`ls -1 *.md` → yalnız `CLAUDE.md`, `README.md`, `teknik-mimari.md`.

---

## 4 · Devredilen KÜÇÜK bulgular (bilinçli olarak kapatılmadı)

Hiçbiri kullanıcıyı etkilemez; hiçbiri bir kapıyı düşürmez. Bir sonraki uygun turda ele alınmak
üzere kayda geçirilmiştir.

| # | Yer | Bulgu |
|---|---|---|
| 1 | `apps/web/src/routes/dev/showcase/group3-section.tsx:115` | Yorum hâlâ "DataTable'ın render ettiği ALAN"dan söz ediyor — bileşen P-4'te silindi; dört-durum vitrini iskelet + boş-durumla korundu, yorum bayat kaldı |
| 2 | `apps/web/tests/setup.ts:14` | ResizeObserver polyfill gerekçesinde "Tabs/Popover/Tooltip/**DataTable**" sayımı — DataTable artık yok; polyfill'in kendisi hâlâ gerekli |
| 3 | `apps/web/src/features/reports/messages.ts:150` | Yarım kalmış yorum cümlesi (teknik-mimari §11.2 #14 toast'ı) |
| 4 | `apps/web/src/features/parent-portal/components/dekont-yukle.tsx:183` | `dekont.beyanIpucu` yardım metni **fatura başına** yeniden render ediliyor; tek seferlik gösterim daha temiz olurdu |
| 5 | `.../teacher-portal/components/ilac-sekmesi.tsx` | `zodResolver` bağlandıktan sonra RHF `reValidateMode` ile hata-temizleme zamanlaması notu — davranış bozulmadı, ince ayar açık |
| 6 | `supabase/functions/manage-attendance-alerts/index.ts:16` | Çapraz atıftaki satır numarası, `_shared` taşınmasından sonra kaymış; ayrıca dosya LF satır sonuyla duruyor |
| 7 | `docs/arsiv/` altındaki SDD planları | Tarihsel komut yollarının şerh yerine **yeniden yazılmış** olduğu birkaç nokta — "tarihsel kayıt aynen korunur" ilkesiyle tam örtüşmüyor; tartışmaya açık |
| 8 | `docs/superpowers/README.md` | Dosya sayıları (checklists 1 / plans 27 / specs 14) **elle** yazılmış — bugün doğru (`ls | wc -l` ile teyit), ama bir dosya eklenince sessizce bayatlar |
| 9 | `docs/audit/29-toplu-entegrasyon-push.md` | saas-ci yorum aralığı ve satır sayılarında küçük sapmalar |
| 10 | `.github/workflows/saas-ci.yml:22` | **Serinin kendi ürettiği bayatlık:** yorum "4010 vitest testi (plan Baseline)" diyor; P-3'ten *sonra* koşan P-4 sayıyı 3994'e indirdi. Metin kendini "2026-08-21 ölçümü / Baseline" diye etiketlediği için yanlış değil, ama bugünkü ağaçla 16 test uyuşmuyor |

---

## 5 · AÇIK doğrulama kalemleri

> **GÜNCELLEME 2026-08-24 — ÜÇ KALEM DE KAPANDI:**
> **(a)** Docker açıldı; `supabase start` (ilk denemede 54324 portunda geçici Docker-proxy
> çakışması, ikinci denemede temiz) → `db reset` (142 migration + seed) → **pgTAP 85 dosya /
> 3768 test PASS** (7 sn). DB'den kanıt: demo org `legal_texts` üç tipte `v2.0-2026-08`
> (RPC çalıştı), `consents.text_version` tek tip `v2.0-2026-08` — beklenen davranış birebir.
> **(b)** `.superpowers/` → `e:\Proje\_arsiv\superpowers-yedek-2026-08-24` (914/914 dosya,
> 71 MB, sayım doğrulandı). **(c)** Netlify "base directory" boş — kullanıcı teyit etti.
> Not: G30'dan kalma `anaokulu_g30test` Docker stack'i hâlâ ayakta (55321-55327; ana stack'le
> çakışmaz) — gerekirse `npx supabase stop --project-id anaokulu_g30test` ile kapatılabilir.

Aşağıdaki üç kalem P-8 kapanışı anında **açıktı**; sessizce atlanmadıkları için listelenmişti.

- **(a) P-5'in seed/DB değişikliği yerel stack'te KOŞULMADI.** Paketin planlanan kapısı
  (`supabase db reset` + `supabase test db`) çalıştırılamadı — Docker daemon o sırada kapalıydı.
  Değişiklik yalnız `supabase/seed.sql`'i etkiler (migration ve pgTAP dosyalarına dokunulmadı,
  prod'a hiçbir şey uygulanmadı), dolayısıyla risk **yerel demo verisiyle sınırlıdır**; yine de
  ilk fırsatta koşulmalıdır:
  ```
  npx supabase start && npx supabase db reset && npx supabase test db
  ```
  Beklenen: `upgrade_legal_texts_v2` üç tip için `v2.0-2026-08` satırı ekler; 85 pgTAP dosyası
  yeşil kalır (22_consents ve 18_kura_islem seed org'una bağlı değil — keşifte doğrulandı).
  Ayrıca `supabase start` **depo kökünden** koşulmalıdır (P-5'te `config.toml`'a yazılan uyarı).
  🔒 kullanıcı / sonraki oturum.
- **(b) `.superpowers/` dizininin repo dışına yedeklenmesi.** 71 MB'lık bu ağaç git'te
  **yoktur** (`git ls-files .superpowers` → 0), ama repodaki **75 izlenen dosya** ona kanıt
  atfı yapıyor. Silinmesi geri alınamaz kanıt kaybıdır. 🔒 kullanıcı adımı.
- **(c) Netlify "base directory" alanının boş olduğunun teyidi.** 🔒 kullanıcı adımı
  (panel → Site configuration → Build & deploy).

---

## 6 · Yapılmayan işler (çürütülen 8 bulgu)

Keşif turunun ürettiği, şüpheci turun çürüttüğü bulgular — planın "Yapılmayacaklar" bölümü
aynen uygulandı; sekizinin de bugünkü durumu teyit edildi (§ üstteki `[ -e ]` / `ls` / `grep`
kontrolleri).

| # | Bulgu | Neden yapılmadı |
|---|---|---|
| 1 | `.superpowers/` silinsin/taşınsın | 75 izlenen dosya kanıt atfı yapıyor ve git'te kopyası yok — yalnız repo dışı yedek önerildi |
| 2 | `supabase/tests/veli_portali.sql` `database/` altına taşınsın | Sayımlar onu zaten içeriyor, `08-kvkk-envanteri` satır numarasıyla atıf yapıyor; getiri kozmetik |
| 3 | `docs/plans/G14-rol-bazli-giris-plan.md` yeniden adlandırılsın | Kapanış raporuyla arasındaki bağ kırılırdı |
| 4 | `supabase/functions/.env.example` eklensin | 14 env anahtarının sözleşmesi zaten izlenen spec'te; kısmi örnek yeni bir "yarım doğru kaynak" üretirdi |
| 5 | Prototip `Anaokulu Uygulama v2.dc.html` + `support.js` silinsin | TOKENS.css/app.css'in köken atfı; arşivde kalması pack boyutunu zaten değiştirmiyor |
| 6 | `design_handoff/assets/logo` silinsin | Kullanıcının marka varlığı olabilir — arşivde korundu (6 dosya) |
| 7 | Planlardan `git checkout -b` satırları silinsin | Tarihsel kayıt; şerh yeterli (11 satır duruyor) |
| 8 | 337 boş onay kutusu geriye dönük işaretlensin | Kör düzenleme olurdu; durum satırı yeterli |

---

## 7 · Dersler

1. **Şerh metinleri kapı beklentilerini bozabiliyor — paket sırası önemlidir.** P-3, workflow
   yorumuna "4010 vitest testi" yazdı; P-4 sayıyı 3994'e indirdi. Sayı bir doküman satırında
   dondurulacaksa ya **ölçüm tarihiyle** etiketlenmeli (burada yapıldı, o yüzden yanlış
   sayılmıyor) ya da sayıyı değiştirecek paketten **sonra** yazılmalıdır. Aynı sınıftan ikinci
   örnek: P-2'nin eklediği arşiv şeridi, iki belgedeki satır-numarası atfını kaydırdı —
   kaydığı fark edildi ve dosyadan yeniden ölçüldü. **Kural: satır-numarası veya sayaç içeren
   her atıf, aynı commit'te yeniden ölçülmelidir.**
2. **Yük altında vitest timeout'u kod hatası değildir.** Baseline'da tam süitte 5 sn'ye takılan
   test izole koşuda 2/2 yeşildi; çözüm testin kendisine `{ timeout: 15_000 }` vermek oldu
   (P-4.10). Tam süit sonucunu tek bir yavaş beklemeye dayandırmamak gerekiyor.
3. **Planın kendisi de denetlenebilir bir kaynaktır.** P-7 yazılırken plandaki üç iddia
   (squash vs merge commit, dersin adı, "20 test") repoyla çeliştiği için **plana değil repoya**
   göre yazıldı. Kapanış raporu, kaynağı gösterilemeyen hiçbir sayıyı taşımamalıdır.
4. **Ölü kod temizliği bağımlılık temizliğidir.** Üç bileşenin silinmesi, ürün ekranı hiç
   kullanmadığı hâlde `package.json`'da duran bir **prod** bağımlılığını (`@tanstack/react-table`)
   düşürdü. Bileşen envanteri (§9.3) ile `package.json` birlikte denetlenmelidir.
5. **Tekrarlanan büyük ikili varlıklarda "yeniden üretilebilirlik" kanıtı silmeyi güvenli
   kılar.** 412 KB'lık TTF, base64 gövdesinden bayt-bayt üretildiği (bayt sayısı + md5) kanıtlanıp
   üretim komutu modül başlığına yazıldıktan **sonra** silindi.
6. **Encoding bozulması dersi (hafızada kayıtlı, tekrar teyit):** Türkçe karakter taşıyan
   doküman düzenlemelerinde dosya UTF-8 olarak yazılmalı; PowerShell'de `Set-Content`
   varsayılan ANSI kod sayfasını kullanır.

---

## 8 · Sonuç ve push durumu

G33'ün **8 paketinin tamamı kapandı.** Yedi commit (`97974da` plan + P-2..P-7) her biri ayrı
Opus incelemesinden 0 KRİTİK / 0 ÖNEMLİ ile geçti; bu nihai inceleme, plandaki her paketin ana
maddesini commit'lerde karşılığıyla doğruladı ve **eksik madde bulmadı**. Kapıların tamamı
yeşil (typecheck 0 · lint 0 · vitest 3994/3994 · build ✓ · giriş yükü 227.68/260 KB), çalışma
ağacı temiz.

Repo bugün: kökte üç doküman, arşiv `docs/arsiv/` altında toplanmış, `docs/audit/` 41 raporla
(G29 ve G32 dahil) tam, `teknik-mimari.md` G33'e kadarki gerçeğe hizalı, `apps/web` bir prod
bağımlılığı hafiflemiş ve `packages/shared` ilk kez lint kapsamında.

**Push durumu:** seri **yalnız yerel `dev`'dedir**. `origin/dev` bugün `02d63cd`'de duruyor;
bu yedi commit henüz gönderilmedi (`git rev-list --count origin/dev..HEAD` → 7). Toplu push
politikası gereği gönderim **kullanıcı kararındadır** — kullanıcı "push et" demeden `dev`'e
push, `main`'e merge veya deploy yapılmaz. G33 doküman ve ölü kod bakımıdır; prod davranışını
değiştirmez, dolayısıyla `main`'e taşınması için ayrı bir aciliyet yoktur.
