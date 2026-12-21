## G47 · lottery-applications testinde yük altı flake (iki test + en riskli üçüncü aday)

**TİP:** Uygulama · **Bağımlılık:** G45 (evrak takibi/kura Faz 3) ·
**Oturum:** 2 · **Durum:** KAPANDI (2026-09-05 — kullanıcı kararı Seçenek B)

## Karar ve sonuç (2026-09-05)

**Satır numarası notu (bu kartın tamamı için TEK KEZ):** aşağıda geçen `:834`/`:985`/
`:1038` ve "1052 satır" ifadeleri, üç `await`'i aşağı kaydıran timeout-ekleme
değişikliğinden ÖNCEKİ konumlardır. Değişiklik sonrası konumlar bu commit'ten itibaren
her düzenlemede kayar; kalıcı referans satır numarası değil test adıdır — aday kartı
aal2 testi "getEntryCard 'yetkisiz' ile reddederse aal2-özel UnauthorizedState gösterir
(jenerik 'veri yok' DEĞİL)", aile grubu testi "fetchFamilyGroup hata verirse hata durumu
gösterir; ekranda 'Kaydet' butonu hiç YOKTUR", sınıf talebi testi "fetchClassRequests
hata verirse hata durumu gösterir ('Henüz talep yok' DEĞİL)".

**Karar: Seçenek B.** `apps/web/tests/routes/lottery-applications.test.tsx`'teki üç çıplak
`await` (`:834` aday kartı aal2 UnauthorizedState, `:985` aile grubu hatası, `:1038` sınıf
talebi hatası) `{ timeout: 3000 }` alıyor. Başka hiçbir şey değişmiyor — üretim kodu YOK,
dosyanın geri kalanı YOK, retry davranışı YOK. Seçenek A (dosya-yerel `retry:false`) bu
turda REDDEDİLDİ, isteğe bağlı ayrı bir hız işi olarak kayda geçti (BU İFADE 2026-09-05
TAKİBİNDE GEÇERSİZ KILINDI — silinmedi, bkz. aşağıdaki "Takip" bölümü: Seçenek A da
UYGULANDI); Seçenek 3 (global `configure()`) ve yeni tanımlanan Seçenek 4 (vitest
test-bazlı retry) RET.

Kök neden bu oturumda ölçümle doğrulandı: yarış GERÇEK (retry:1 + defaultRetryDelay tam
1000 ms ↔ RTL asyncUtilTimeout 1000 ms) ama kartın "kenar payı sıfıra yakın" aritmetiği
YANLIŞTI — gerçek pay 6/6 enstrümante koşuda POZİTİF (+14.8..+33.3 ms; ham ölçüm ve
formül `docs/audit/47-lottery-applications-flake.md` §2.2'de); düşme koşulu
render yavaşlığı değil, olay döngüsünün retry vadesini kapsayan pay kadar tek bir
duraklamasıdır (ölçülen bantta ~15-33 ms; tipik ~24 ms). Gerçekçi yükte (23 koşu + 1
tam süit) flake HİÇ üretilemedi; yapay tek-çekirdek pininde 70 başarısızlıktan yalnız
1'i hedef satırda ve öngörülen biçimde gerçekleşti (`:985`, 2911 ms). Tam ayrıntı,
ölçüm tabloları ve seçenek gerekçeleri
`docs/audit/47-lottery-applications-flake.md`'de.

Kod değişikliği (3 hunk, dosya-yerel, aynı gün) bu doküman senkron değişikliğiyle aynı
commit'te uygulanır — bu kart hem kararı hem düzeltilmiş analizi kapatır.

### Neden

G45 Faz 3 kapanış incelemesinde `apps/web/tests/routes/lottery-applications.test.tsx`
dosyasında yük altında (paralel worker'larda) birer kez düşen iki test tespit edildi.
Kullanıcı kararı: test dosyasına bu takip serisinde DOKUNULMASIN, ayrı bir iş olarak
bu kartla açılsın.

Kök neden zamanlama aritmetiğiyle doğrulandı (bu oturumda ampirik kanıtlandı, aşağıya
bkz.): "hata verirse" senaryolarını doğrulayan testlerin kenar payı SIFIRA yakın; yük
altında (CI ya da paralel vitest worker) bu pay taşıyor.

### Kapsam

- Dosya: `apps/web/tests/routes/lottery-applications.test.tsx`. Yük altında birer kez
  düşen iki test:
  - Sınıf Talepleri dialogu — `fetchClassRequests hata verirse hata durumu gösterir
    ("Henüz talep yok" DEĞİL)` (`:1025-1040`, kritik await `:1038` —
    `within(dialog).findByText(LOTTERY_METIN.sinifTalebi.hataBaslik)`).
  - Aile Grubu dialogu — `fetchFamilyGroup hata verirse hata durumu gösterir;
    ekranda "Kaydet" butonu hiç YOKTUR` (`:970-987`, kritik await `:985`).
  - Üçüncü aday (henüz düşerken yakalanmadı ama AYNI mekanizmaya tabi, en yavaş ölçülen):
    `getEntryCard 'yetkisiz' ile reddederse aal2-özel UnauthorizedState gösterir`
    (`:820-836`) — önceki bir ölçümde 1191 ms sürmüştü (en riskli aday).
- Mekanizma (bu oturumda kod okunarak + kaynak dosyalar açılarak doğrulandı):
  - `createQueryClient()` → `retry: 1` (`apps/web/src/lib/query.ts:16`).
  - TanStack Query'nin `defaultRetryDelay`'i: `Math.min(1000 * 2**failureCount, 30000)`
    (`node_modules/@tanstack/query-core/build/legacy/retryer.cjs:34`) — İLK yeniden
    denemede (`failureCount=0`) TAM 1000 ms.
  - `@testing-library/dom`'un `asyncUtilTimeout` varsayılanı da 1000 ms
    (`@testing-library/dom/dist/config.js:15`); bu projede onu ezen bir `configure()`
    çağrısı YOK (`tests/setup.ts` ve tüm `tests/`+`src/` grep'lendi, sıfır eşleşme).
  - Sonuç: sorgu 1 kez retry ediyor → yaklaşık 1000 ms'lik bir bekleme oluşuyor →
    `findBy*`'ın kendi 1000 ms varsayılan zaman aşımıyla neredeyse aynı ana denk geliyor
    → kenar payı sıfıra yakın → paralel worker yükünde (CPU zaman paylaşımı testin
    gerçek saat süresini uzatır) timeout.
- Eski hipotez (plan `:945-947` ve Görev 11 kapanış raporu) bu oturumda YANLIŞLANDI:
  dosyada `useFakeTimers`/`setSystemTime` KULLANAN 0 eşleşme — sahte zaman sorunu değil,
  gerçek zamanlama yarışı.
- Emsal düzeltme AYNI dosyada zaten var: `:362` ve `:378` satırları
  `{ timeout: 3000 }` kullanıyor (aynı "tekrar dene" senaryosu, retry sonrası buton).
  Dosyada toplam ~50 (yorumlar dahil `findBy*`/`findAllBy*` eşleşmesi 52, ikisi
  `timeout:3000`'li; G47 başında yeniden ölçülecek) çıplak (opsiyonsuz) `find*`
  çağrısı var.

### Çözüm seçenekleri (nihai karar bu kart açıldığında verilecek)

1. Test `QueryClient`'ında `retry: false` (yalnız test ortamında; üretim davranışı
   değişmez).
2. Yalnız "hata verirse" senaryolarına `{ timeout: 3000 }` eklemek (`:362`/`:378`
   emsaliyle AYNI kalıp — en düşük yayılım alanlı seçenek).
3. `tests/setup.ts`'te global `configure({ asyncUtilTimeout: … })` — proje geneline
   yayılır, başka dosyalardaki gizli aynı-payı testleri de etkiler (kapsam daha geniş,
   yan etkisi ölçülmedi).

### Bağlayıcı sınırlar

- Test dosyasına bu takip serisinde (K-G45-15..18) DOKUNULMADI — kullanıcı kararıyla
  ayrı iş olarak açıldı; G47 başlamadan önce yukarıdaki üç seçenekten biri kullanıcıyla
  netleştirilir.
- Kanıt eksiği: gerçek CI/paralel-yük çıktısı bu oturumda YENİDEN üretilmedi (yalnız kod
  okuma + zamanlama aritmetiği ile çıkarım yapıldı, retry formülü ve asyncUtilTimeout
  değerleri kaynak dosyadan doğrulandı). `.github/workflows/saas-ci.yml`'deki vitest
  çalıştırma bayrakları (`--pool`/`--maxWorkers` vb.) bu oturumda İNCELENMEDİ — G47
  başlarken önce onlar okunmalı (paralellik derecesi kenar payını doğrudan etkiler).

### Düzeltmeler (2026-09-05 inceleme)

Aşağıdaki 12 madde bu oturumda (deney + üç bağımsız inceleme merceği + sentez) yakalandı.
Kart yazıldığı andaki metin YUKARIDA duruyor — hiçbiri silinmedi, hepsi burada DÜZELTİLDİ
olarak işaretleniyor (tam ayrıntı ve kanıt satırları `docs/audit/47-lottery-applications-
flake.md`'de):

1. **SATIR NUMARASI DÜZELTİLDİ:** Kapsam bölümündeki "Üçüncü aday ... (`:820-836`)" YANLIŞ
   uçluydu → doğrusu `:817-843`, kritik `await` `:834`'te. `:836` senkron
   `expect(within(dialog).getByRole('link', ...))`dir, `await` İÇERMEZ. (Diğer ikisi zaten
   doğruydu: `:985` ve `:1038`.)
2. **SAYIM DÜZELTİLDİ:** "toplam ~50 ... 52 eşleşme, ikisi timeout:3000'li" ifadesi
   YANLIŞTI → doğrusu: **50** `find*` çağrı YERİ, bunların **4'ü** timeout taşıyor
   (`:362`=3000, `:378`=3000, `:609`=2000, `:666`=2000), **46'sı** çıplak. Dosya **1052**
   satır.
3. **KAYNAK YOLU DÜZELTİLDİ:** "`retryer.cjs:34` (legacy build)" — bu dosya var ama
   ÇALIŞMA ANINDA KULLANILAN build DEĞİL. Gerçek kaynak: modern build
   `node_modules/@tanstack/query-core/build/modern/retryer.js:7-9`
   (`defaultRetryDelay = min(1000*2^n, 30000)`) ve `:89-94` (`retry:1` → hata durumu
   ancak İKİNCİ redde, `queryFn` 2 kez çağrılır).
4. **KENAR PAYI ARİTMETİĞİ DÜZELTİLDİ:** "kenar payı SIFIRA yakın" ifadesi YANLIŞTI.
   Gerçek pay = 1000 − (call2 − t_findCall ≈ 966-984 ms) − 1 ms (`notifyManager`'ın
   `setTimeout(0)` hop'u) = **+14.8..+33.3 ms** (δ→pay: 971.13→27.9, 984.17→14.8,
   965.70→33.3, 976.85→22.2, 973.89→25.1, 979.93→19.1; ham veri
   `scratchpad/adimlar-test.json`, ayrıntı `docs/audit/47-lottery-applications-flake.md`
   §2.2), 6/6 enstrümante koşuda POZİTİF. React render
   süresi (16-34 ms) payı TÜKETMEZ (`setTimeout(0)` hop'u + `useSyncExternalStore`
   SyncLane render + jsdom `MutationObserver` mikro-görevi hepsi AYNI makro-görevde
   biter). Gerçek düşme koşulu: olay döngüsünün `call1+1000` ile `call1+1025` ms arasını
   kapsayan **pay kadar TEK bir duraklamasıdır** (ölçülen bantta ~15-33 ms; tipik ~24 ms;
   GC/zamanlama sıçraması) — "yavaş render" değil.
5. **"Kanıt eksiği" bölümü GÜNCELLENDİ:** `.github/workflows/saas-ci.yml` bu oturumda
   OKUNDU — `:16` `ubuntu-latest`, `:47` düz `npm run test`, `--pool`/`--maxWorkers`/
   `VITEST_MAX_WORKERS` bayrağı YOK. Vitest 4.1.10 varsayılanları: `pool=forks`,
   `isolate=true`, `maxWorkers = max(availableParallelism()-1, 1)` (run modunda). Private
   repo varsayımıyla (2 vCPU, yalnız CLAUDE.md beyanı — GitHub API'den doğrulanamadı)
   CI'da `maxWorkers=1`, yani **CI'DA DOSYA PARALELLİĞİ YOK**.
6. **HİPOTEZ DÜZELTİLDİ:** Kartın örtük "CI paralel worker yükü" gerekçesi CI için
   GEÇERSİZ (madde 5'e göre). CI riski paralellik değil, 2 vCPU'luk yavaş makinede pay
   kadar tek bir olay-döngüsü duraklamasıdır (ölçülen bantta ~15-33 ms; tipik ~24 ms).
7. **EKSİK SEÇENEK EKLENDİ:** "Çözüm seçenekleri"ne 4. madde: vitest test-bazlı retry
   (`it('ad', { retry: 1 }, fn)`, `@vitest/runner/dist/chunk-artifact.js:2934`; varsayılan
   0; `beforeEach`/`afterEach` döngü içinde, hook-temiz). **REDDEDİLDİ:** yarışı çözmez,
   örter — gerçek gerileme 2. denemede yeşile döner (G45'te 8 sahte-yeşil zaten
   yaşanmıştı).
8. **SEÇENEK 1 SINIRLANDIRILDI:** "test `QueryClient`'ında `retry:false`" YALNIZ
   DOSYA-YEREL güvenlidir. Repo geneline uygulanırsa 2 test kırılır:
   `tests/routes/lottery-results.test.tsx:590-602` ve
   `tests/routes/children-list.test.tsx:866-884` (`toHaveBeenCalledTimes(3)`); üretim
   fabrikası `tests/lib/query.test.ts:10` ile kilitli. Ayrıca dosyada `:276/:521/:541/
   :623`'te renderPage'e AÇIKÇA `createQueryClient()` geçiliyor — yalnız varsayılan
   parametreyi değiştirmek yarım düzeltme olurdu (dördü de bir yerel fabrikaya
   çevrilmeli).
9. **SEÇENEK 2 GÜÇLENDİRİLDİ (emsal sayıları):** dosya-içi `:362`/`:378` (3000) ve
   `:609`/`:666` (2000); repo genelinde **66 dosyada 110 adet** hata-yolu
   `{ timeout: 3000 }`; toplam **74 dosyada 142** açık `timeout:`. Hiçbir testi kırmaz
   (deney: 10/10 yeşil).
10. **SEÇENEK 3 YAN ETKİSİ ÖLÇÜLDÜ** (kart "ölçülmedi" diyordu): global
    `configure({ asyncUtilTimeout })` **282 dosyadaki 2958 `find*` + 634 `waitFor`**
    çağrısını kapsar; hiçbir testi kırmaz ama 74 dosyadaki 142 açık `timeout:`'u
    anlamsızlaştırır ve gerçek asılmaların düşme süresini 3'e katlar.
11. **AMPİRİK DURUM KAYDA GEÇTİ:** 23 tek-dosya koşusu (yüksüz 3, N=14 hog 10, N=15 hog +
    `--maxWorkers=1` 10) 33/33, tam süit 1 koşu 5405/5405 → **gerçekçi yükte flake
    ÜRETİLEMEDİ**. Tek doğrudan isabet yapay tek-çekirdek pininde:
    `baz-pinli-2.json`, `:985` hedefi, 2911 ms, `"Unable to find an element with the
    text: Aile grubu yüklenemedi"` (5000 ms testTimeout'un ALTINDA → gerçek DTL zaman
    aşımı).
12. **GÜRÜLTÜ UYARISI EKLENDİ:** `apps/web/vite.config.ts`'nin `test` bloğunda
    `testTimeout` override'ı YOK → varsayılan 5000 ms. Yapay tek-çekirdek pininde 70
    başarısızlığın **62'si** bu sınırdır (jenerik `STACK_TRACE_ERROR`), yalnız **8'i**
    gerçek DTL zaman aşımı ve bunların yalnız **1'i** hedef satırda — aşırı açlıkla
    yapılan üretim denemeleri AYIRT EDİCİ DEĞİLDİR. → (B) ile KAPANDI (commit
    `0de85c23c387a094cb560fae727132748dc7d21b`), bkz. aşağıdaki Takip bölümü.

### Takip (2026-09-05 — kullanıcı kararı: açık kalemlerin tamamı)

Kullanıcı kararı: yukarıdaki karar bölümünde "isteğe bağlı, ayrı iş" olarak bırakılan
Seçenek A ile §6'nın (rapor) "kapsam dışı" saydığı iki kalem, AYNI oturumda kapatıldı.
Üçü de dosya-yerel/kapsamı-dar değişikliklerdir; üretim kodu ve `saas-deploy.yml`
dokunulmadı.

- **(A) Seçenek A UYGULANDI** — `apps/web/tests/routes/lottery-applications.test.tsx`
  içine dosya-yerel `testQueryClient()` eklendi (`retry:false`, diğer varsayılanlar
  üretim fabrikasıyla — `staleTime:30_000`, `refetchOnWindowFocus:false` — AYNI);
  `renderPage`'in varsayılan parametresi ve dört açık `createQueryClient()` çağrı yeri
  buna çevrildi, `createQueryClient` importu kaldırıldı. Üretim fabrikası
  (`src/lib/query.ts`) ve bekçisi (`tests/lib/query.test.ts`) DEĞİŞMEDİ.
  Commit `ea0e157dab6177f4da60c11d9a89e14f69923cf8`.
  **Ölçüm:** dosya toplam süresi 9193 ms → 4155 ms (inceleyen ölçümü); beş hata-yolu
  testi 1148/1142/1143/1117/1148 ms → 117/128/132/126/173 ms. `5143a76f`'in bu dosyadaki
  `{ timeout: 3000 }` seçenekleri
  (aynı üç satır) artık ETKİN düzeltme değil, savunmacı kalıntıdır — bilinçli olarak
  SÖKÜLMEDİ, yorum metni buna göre güncellendi.
- **(B) `vite.config.ts` `testTimeout` açıkça 10 s** — rapor §6'daki "ayrı bir hijyen
  kartı adayı" bu commit'le kapandı. Gerekçe: varsayılan 5000 ms süitin en yavaş testine
  (~4,1 sn, `children-form.test.tsx` vasi mahkeme fieldset) yalnız ~1 sn pay bırakıyordu
  ve aşırı CPU açlığında gerçek hatayı jenerik `STACK_TRACE_ERROR` arkasında gizliyordu
  (G47 deney 2: 70 başarısızlığın 62'si). Commit
  `0de85c23c387a094cb560fae727132748dc7d21b`.
- **(C) CI vitest JSON raporu, yalnız başarısızlıkta 30 gün artifact** — rapor §6'daki
  "bu kartın KAPSAMI DIŞI" ifadesi bu commit'le kapandı. CI'daki vitest adımı artık
  varsayılan + JSON raporcuyla birlikte koşuyor; adım başarısız olursa
  `apps/web/vitest-report.json` `actions/upload-artifact@v4` ile 30 gün saklanıyor.
  Bilinen sınır: rapor koşunun SONUNDA yazılır, iptal edilen ya da çöken bir koşuda
  dosya hiç oluşmaz (`if-no-files-found: warn` bunu sessizce geçer) — bu artifact düşen
  flake'i kurtarır, asılıp kalanı değil. Commit
  `3a1ebad66fde590d758e3a550fb97e43928c6f17`.

Tam ayrıntı, gate sonuçları ve üç inceleme turu `docs/audit/47-lottery-applications-
flake.md` §5/§6'da.

### Önce oku

- `apps/web/tests/routes/lottery-applications.test.tsx` (ilgili satırlar yukarıda)
- `apps/web/src/lib/query.ts:16` (`retry: 1`)
- `.github/workflows/saas-ci.yml` (vitest çalıştırma bayrakları — henüz incelenmedi)
