# 47 — lottery-applications Test Flake'i Kapanış Raporu

**Tarih:** 2026-09-05 · **Dal:** `dev` (dal politikası — feature dalı AÇILMADI; kod ve
doküman değişiklikleri aynı commit'te uygulanır).
**Görev kartı:** `docs/gorev-kartlari/G47-lottery-applications-flake.md`
**Öncül:** `docs/audit/45-evrak-takibi.md` §10.7 (flake → G47 devri, 2026-09-05 takip kararı)
**Kanıt kaynakları:** iki iş akışı defteri (journal.jsonl) — repo taraması + kütüphane/CI
gerçekleri (`wf_e6f295c0-0f9`) ve deney + üç bağımsız inceleme merceği + sentez
(`wf_2023f9f6-cf1`); ham ölçüm dosyaları `scratchpad/adimlar-test.json` ve
`scratchpad/baz-pinli-*.json` (Not: bu scratchpad yolları oturuma özgü geçici
artefaktlardır; kalıcı özet bu raporun tablolarında yaşar).

**Satır numarası notu (bu raporun tamamı için TEK KEZ):** aşağıda geçen `:834`/`:985`/
`:1038` ve "dosya 1052 satır" ifadeleri, üç `await`'i aşağı kaydıran timeout-ekleme
değişikliğinden ÖNCEKİ konumlardır. Değişiklik sonrası konumlar bu commit'ten itibaren
her düzenlemede kayar; kalıcı referans satır numarası değil test adıdır — aday kartı
aal2 testi "getEntryCard 'yetkisiz' ile reddederse aal2-özel UnauthorizedState gösterir
(jenerik 'veri yok' DEĞİL)", aile grubu testi "fetchFamilyGroup hata verirse hata durumu
gösterir; ekranda 'Kaydet' butonu hiç YOKTUR", sınıf talebi testi "fetchClassRequests
hata verirse hata durumu gösterir ('Henüz talep yok' DEĞİL)".

---

## 1. Özet

`apps/web/tests/routes/lottery-applications.test.tsx` dosyasındaki üç "hata verirse"
senaryosu (aday kartı aal2 UnauthorizedState, aile grubu hatası, sınıf talebi hatası)
çıplak (opsiyonsuz) `findByText` çağrısıyla, TanStack Query'nin bir kez yeniden deneyen
(`retry:1`) test istemcisine karşı yarışıyor. Kök neden mekanizması bu oturumda birincil
kaynaklardan (kütüphane kodu, satır numarasıyla) doğrulandı; kartın orijinal "kenar payı
sıfıra yakın" aritmetiği ise **yanlış** çıktı — gerçek pay ölçülen altı koşunun altısında
da **pozitif** (+14.8..+33.3 ms). Buna rağmen mekanizma gerçek: yarış, olay döngüsünün
retry'ın 1000 ms vadesini kapsayan **pay kadar tek bir duraklaması** (ölçülen bantta
~15-33 ms; tipik ~24 ms) ile kaybedilir — GC duraklaması veya paylaşımlı/yavaş bir
makinede (ör. CI'nın 2 vCPU'luk runner'ı) zamanlama sıçraması buna yeter.

**Karar (kullanıcı, 2026-09-05): Seçenek B.** Üç çıplak `await`'e (`:834`, `:985`, `:1038`)
`{ timeout: 3000 }` eklenir. Başka hiçbir şey değişmez — üretim kodu, dosyanın geri kalanı,
diğer testler dokunulmaz. Seçenek A (dosya-yerel `retry:false`) bu turda REDDEDİLDİ, ayrı
bir hız işi olarak kullanıcı isterse sonra açılabilir. Seçenek 3 (global `configure()`) ve
yeni tanımlanan Seçenek 4 (vitest test-bazlı retry) RET.

## 2. Kök neden

### 2.1 Mekanizma

- `createQueryClient()` → `retry: 1` (`apps/web/src/lib/query.ts:16`).
- TanStack Query-core'un **çalışma anında yüklenen build'i** `build/modern/retryer.js`
  (kartın işaret ettiği `build/legacy/retryer.cjs` DEĞİL — o da var ama koşan kod modern
  build'tir):
  - `shouldRetry` (`:89`): `failureCount < retry` → 1. red'de (`failureCount=0`) yeniden
    dener; 2. red'de (`failureCount=1`) `isError` olur. Yani hata durumu ancak **queryFn
    ikinci kez çağrıldıktan sonra** doğar.
  - `defaultRetryDelay(failureCount) = Math.min(1000 * 2**failureCount, 30000)` (`:7-9`) —
    ilk gecikme **tam 1000 ms**.
- `@testing-library/dom`'un `asyncUtilTimeout` varsayılanı da **1000 ms**
  (`dist/config.js:15`); zamanlayıcı `findBy*` **çağrı anında** senkron kurulur
  (`dist/wait-for.js:40`, `setTimeout(handleTimeout, timeout)`). `tests/setup.ts`'te bunu
  ezen bir `configure()` çağrısı YOK (tam dosya okundu).
- `within(dialog).findByText(...)` `within()`'in yalnız sorguyu kabaca `dialog` düğümüne
  bağladığı bir sarmalayıcıdır (`get-queries-for-element.js:19-25`); altında AYNI
  `waitFor`/`asyncUtilTimeout`'u kullanır.
- Üç kaynak dosyada da (`aday-karti.tsx:132-141`, `aile-grubu-dialog.tsx:65-75`,
  `sinif-talebi-dialog.tsx:60-79`) sorgu düzeyinde `retry`/`retryDelay`/`throwOnError`
  ayarlanmamış — üçü de `lib/query.ts:16`'daki `retry:1`'i miras alır.

### 2.2 Pay aritmetiği — DÜZELTME

Kartın orijinal ifadesi ("kenar payı sıfıra yakın") **yanlıştı**. Doğru hesap:

```
pay = 1000 ms (findBy zaman aşımı)
    − (call2 − t_findCall)   ["call2" = queryFn'in 2. çağrısı; "t_findCall" = findByText'in
                               çağrıldığı an; ölçülen 6 koşuda 965.70–984.17 ms]
    − ~1 ms                  (notifyManager'ın setTimeout(0,...) hop'u — bildirim
                               makro-görevi bu kadar gecikir)
```

Altı enstrümante koşuda (ham ölçüm `scratchpad/adimlar-test.json`, kayıtlar
`KENAR-PAYI-N0` run1-3 ve `KENAR-PAYI-N14` run1-3) delta (δ = call2 − t_findCall) ve
yukarıdaki formülle (1000 − δ − 1) hesaplanan gerçek pay:

| Koşu | δ (ms) | Pay = 1000 − δ − 1 (ms) |
|---|---|---|
| KENAR-PAYI-N0 run1 | 971.13 | +27.9 |
| KENAR-PAYI-N0 run2 | 984.17 | +14.8 |
| KENAR-PAYI-N0 run3 | 965.70 | +33.3 |
| KENAR-PAYI-N14 run1 | 976.85 | +22.2 |
| KENAR-PAYI-N14 run2 | 973.89 | +25.1 |
| KENAR-PAYI-N14 run3 | 979.93 | +19.1 |

→ pay **+14.8 … +33.3 ms**, **6/6 pozitif**. Eski formülün (render süresi düşülerek
hesaplanan) `marj_ms` alanı ham ölçüm dosyasının (`adimlar-test.json`) kendisinde altı
koşunun **BEŞİNDE NEGATİF** çıkıyordu (-3.55 / -18.40 / +17.96 / -7.72 / -6.11 /
-11.70 ms) — testler yine de **6/6 GEÇTİ**; eski formülün render süresini düşmesinin
neden YANLIŞ olduğunun en güçlü ampirik kanıtı budur. (Bir önceki oturumun sentez
defterinde [`wf_2023f9f6-cf1`] bu altı koşuya karşılık gelen 24.1/28.9/26.1/23.2/20.1/
15.8 ms'lik ayrı bir eşleme dolaşıyordu — altı değerin BEŞİ `1000 − δ` ile örtüşüyor
(fark bu raporun eklediği −1 ms'lik `notifyManager` hop terimi kadardır); yalnız
965.70'e karşılık gelen kalem UYUŞMUYOR (33.3 yerine 24.1) — bu da defterin +16..+29
ms'lik bandının neden gereğinden dar çıktığını açıklıyor. Birincil kaynak olarak
`adimlar-test.json` alındı ve yukarıdaki tablo ondan üretildi.) React render
süresi (16–34 ms) payı TÜKETMEZ, çünkü:

- `notifyManager.batch` bildirimi `setTimeout(cb, 0)` ile ayrı bir makro-göreve taşınır
  (`timeoutManager.js:62-64`);
- React'in `useSyncExternalStore` tetiklediği yeniden render `SyncLane`'de zaman
  dilimlemesiz çalışır (`react-dom-client.development.js:8260-8263`, `:977`);
- jsdom'un `MutationObserver` geri çağrısı bir **mikro-görev**dir
  (`jsdom/living/helpers/mutation-observers.js:125-134`, `Promise.resolve().then`) ve
  `checkCallback`→`onDone`→`clearTimeout(overallTimeoutTimer)` (`wait-for.js:98-107`)
  hep AYNI makro-görev içinde, timer'lar fazına hiç girmeden biter.

**Sonuç:** düşme koşulu "yavaş render" değil, olay döngüsünün `call1+1000` ile
`call1+1025` ms arasını kapsayan **pay kadar tek bir duraklamasıdır** (ölçülen bantta
~15-33 ms; tipik ~24 ms). Bu da 16
çekirdekli makinede CPU yükü eklemenin (aşağıya bkz. §3.1) neden yarışı ÜRETEMEDİĞİNİ
açıklar: yük hem `t_findCall`'ı hem retry'ın `sleep`'ini BİRLİKTE kaydırır, payı bozmaz.

### 2.3 Kartın eski hipotezi

Plan (`:945-947`) ve Görev 11 kapanış raporunun "sahte zamanlayıcı (`useFakeTimers`)"
hipotezi bu oturumda da YANLIŞLANDI: dosyada `useFakeTimers`/`setSystemTime` kullanan 0
eşleşme var; sorun sahte değil, gerçek zamanlama yarışı.

## 3. Ampirik ölçümler

### 3.1 Deney 1 — gerçekçi yük (16 çekirdekli yerel makine)

| Koşu grubu | Koşu sayısı | Yük | Sonuç |
|---|---|---|---|
| BAZ-YÜKSÜZ | 3 | N=0 hog | 33/33 PASS her koşuda (5 yavaş test 1127–1173 ms) |
| BAZ-YÜKLÜ N=14 | 10 | 14 hog process | 33/33 PASS (5 test 1121.85–1217.24 ms) |
| BAZ-YÜKLÜ N=15+`--maxWorkers=1` | 10 | 15 hog + tek worker | 33/33 PASS (5 test 1121.85–1288.24 ms) |
| Tam süit (`npm run test`, CI'daki gibi) | 1 | — | **5405/5405 PASS** |

Toplam 23 tek-dosya koşusu + 1 tam süit koşusu: **flake HİÇBİRİNDE üretilemedi.**

**Varyant ölçümleri** (N=14 hog, 10 koşu her biri):

| Varyant | Sonuç | 5 yavaş testin süre bandı |
|---|---|---|
| B (`{ timeout: 3000 }` ×3, timeout-öncesi `:834/:985/:1038` — bkz. üstteki satır numarası notu) | 10/10 PASS | **1136.70–1245.78 ms** (değişmedi — retry gecikmesi aynı, yalnız zaman aşımı payı büyüdü) |
| A (dosya-yerel `retry:false`) | 10/10 PASS | **109.65–262.28 ms** (~5 sn/dosya kazanç) |

**Varyant B çekincesi:** deney-1 özeti yamalı satırı `:836` olarak etiketledi (bu
değişiklikten önceki gerçek hedef `:834`'tü); geçici dosya bu oturumda silindiği için
yamanın diskte hangi satıra indiği artık doğrulanamıyor. Bu koşunun kanıtladığı şey
"hiçbir test kırılmıyor ve süreler değişmiyor"dur — satır etiketi DOĞRULANMAMIŞTIR.

**Kenar payı ölçümü** (6 enstrümante koşu, `fetchClassRequests` testi): ham ölçüm ve
düzeltilmiş pay hesabı için bkz. §2.2'deki tablo (δ = 965.70–984.17 ms → pay
+14.8..+33.3 ms, 6/6 pozitif) — burada tekrarlanmıyor.

### 3.2 Deney 2 — yapay tek-çekirdek pin (2 hog + TÜM vitest fork havuzu aynı çekirdekte)

5 koşu, koşu başına başarısız test sayısı: **12, 20, 21, 15, 2** (toplam 70; 5. koşuda 3
hedef satırın ÜÇÜ DE geçti — deney ajanının "5. koşu yarım kaldı" beyanı disk kanıtıyla
(`baz-pinli-5.json`, `numTotalTests=33, pass=31, fail=2`) çürütüldü, dosya TAMDIR).

**70 başarısızlığın dağılımı:**

| Kategori | Adet | Açıklama |
|---|---|---|
| Jenerik `STACK_TRACE_ERROR` (vitest varsayılan `testTimeout=5000 ms`) | **62** | `vite.config.ts`'nin `test` bloğunda o tarihte override YOK'tu — doğrulandı; süreler 5300–7200 ms (bazıları 8.1–18.9 sn); bu G47'nin mekanizması DEĞİL, ayırt edici değil |
| Gerçek `@testing-library/dom` 1000 ms zaman aşımı ("Unable to find…") | **8** | süreler 2153–10212 ms arası |
| — bunların hedef satırda olanı | **1** | `baz-pinli-2.json`, `:985` hedefi (fetchFamilyGroup), **2911 ms**, `"Unable to find an element with the text: Aile grubu yüklenemedi"` — 5000 ms testTimeout'un ALTINDA, G47'nin öngördüğü kırılma biçimiyle BİREBİR |

Hedef üç satırın (834/aal2, 985/aileGrubu, 1038/sinifTalebi) ilk 4 koşudaki başarısızlık
sayısı sırasıyla **4/4, 2/4, 4/4** — ama bu izole kanıt SAYILMAZ: aynı koşularda 9–18
ALAKASIZ test de (ör. "Elif Demir" 2564/3263 ms, "Eşleşen başvuru yok" 3207/6466 ms,
"Tekrar dene" 10212 ms) aynı sebeple düşüyor; hedef satırlar dosyadaki 50 `find*` çağrı
yerinin yalnız %6'sı, gerçek DTL zaman aşımlarının da yalnız %12,5'i — istatistiksel olarak
ayrışmıyor.

**Sonuç:** mekanizma teorik olarak birincil kaynaktan doğrulandı ve tek bir ampirik isabet
(`:985`, 2911 ms) tam olarak öngörülen biçimde gerçekleşti; ama temiz bir üretim/çürütme
testi yapılamadı — gerçekçi yükte (23 koşu) HİÇ, yapay aşırı açlıkta yalnız 1 kez.

## 4. Repo taraması

- Kalıp (reddeden `useQuery` mock + çıplak `findBy*` + `retry:1` taşıyan istemci)
  **YALNIZ bu dosyada, 3 satırda** yaşıyor (`:834`, `:985`, `:1038`).
- Dosyanın kendisi: **1052 satır**, toplam **50 `find*` çağrı yeri** (yorumlar hariç
  gerçek çağrı), bunların **4'ü** zaten `{ timeout }` taşıyor (`:362`/`:378` = 3000 ms,
  `:609`/`:666` = 2000 ms), **46'sı** çıplak.
- Repo genelinde hata-yolu beklemelerinde **66 dosyada 110 adet `{ timeout: 3000 }`**
  emsali var (toplam 74 dosyada 142 açık `timeout:` — bir kısmı 2000/başka değer); en az
  12 yerde kod yorumu açıkça "`createQueryClient` `retry:1` + üstel geri çekilme"
  gerekçesini yazıyor (örnek dosyalar: `admin-audit`, `admin-dashboard`, `sistem-karti`,
  `use-organization`, `media-api`, `auth-h1-sozlesmesi`).
- **Repo geneline `retry:false` UYGULANAMAZ** — iki test buna açıkça bağımlı:
  - `tests/routes/lottery-results.test.tsx:590-602` — `retry:1` zincirinin (ilk deneme +
    tek yeniden-deneme, ikisi de reddetmeli) davranışını kod yorumuyla belgeliyor;
    `retry:false` ile `:602`'deki `waitFor(...).not.toBeInTheDocument()` hiç sağlanmaz.
  - `tests/routes/children-list.test.tsx:866-884` — `toHaveBeenCalledTimes(3)` DOĞRUDAN
    retry sayısını iddia ediyor; `retry:false` ile toplam çağrı 2'ye düşer, iddia kırılır.
  - `tests/lib/query.test.ts:10` (`expect(defaults.queries?.retry).toBe(1)`) — ÜRETİM
    fabrikasının (`src/lib/query.ts`) `retry` değerini kilitleyen bekçi; Seçenek A yalnız
    TEST istemcisini değiştirdiği sürece bu bekçi etkilenmez.
- **Üretim kodunda sorgu-düzeyinde retry EZMESİ taşıyan 4 dosya** (8 satır; üçünde
  `retry:false`, `sistem-karti.tsx`'te açık `retry:1`) bulundu: `src/routes/kura.tsx`
  (`:135`, `:155`, `:590`, `:803`), `src/routes/kura-takip.tsx` (`:144`, `:281`),
  `src/routes/on-kayit/form.tsx` (`:58`) — bu üçü `retry:false`; ayrıca
  `src/features/platform-admin/components/sistem-karti.tsx:26` açık `retry:1` taşıyor.
  Bu dosyaların testlerindeki (`kura.test.tsx`, `kura-takip.test.tsx`,
  `on-kayit-form.test.tsx`, toplam 11 satır) benzer şekilli "reddeden mock + çıplak
  findBy" kalıpları **RİSKSİZDİR** çünkü üretim sorgusu zaten `retry` uygulamıyor —
  grep-tabanlı bir toplu düzeltme bunlara gereksiz `timeout` eklerdi; bilinçli olarak
  dışarıda bırakıldı.
- `tests/routes/admin-login.test.tsx:144` otomatik taramada G47 imzasına benziyor ama
  RİSKSİZ: `fetchIsPlatformAdmin` `useQuery`'den geçmiyor, doğrudan `try/catch` içinde
  çağrılıyor (`src/routes/auth/admin-login.tsx:105`) — TanStack retry devrede değil.

## 5. Seçenekler ve karar

| # | Seçenek | Karar | Gerekçe |
|---|---|---|---|
| B | 3 satıra `{ timeout: 3000 }` (`:834`, `:985`, `:1038`) | **KABUL** | Payı ~+24 ms'den ~+1024 ms'ye çıkarır (kanıtlanan tetikleyiciye — pay kadar tek bir duraklama, ölçülen bantta ~15-33 ms, tipik ~24 ms — karşı en kötü ölçümde ~68 kat marj); dosya-içi (`:362`/`:378`) ve repo-geneli emsalle birebir; hiçbir testi kırmaz, hiçbir iddiayı zayıflatmaz (10/10 yeşil); yayılım 3 satır — kartın "en düşük yayılım" ölçütünü karşılayan tek seçenek |
| A | Dosya-yerel `retry:false` | **UYGULANDI** (commit `ea0e157dab6177f4da60c11d9a89e14f69923cf8`) | Yarışı kökten siler + ~5 sn/dosya kazanç (ölçüldü: dosya 9193 ms → 4155 ms; beş hata-yolu testi 1148/1142/1143/1117/1148 ms → 117/128/132/126/173 ms); dosya artık üretim istemcisinin (`retry:1`) davranışını egzersiz etmez, ama üretim fabrikası ve bekçisi (`tests/lib/query.test.ts`) değişmedi; tutarlılık için `:276/:521/:541/:623`'teki 4 açık `createQueryClient()` çağrı yeri dosya-yerel `testQueryClient()`'a çevrildi (dördü de). Bu bir HIZ kararıydı, flake kararı değildi — bu turda kapsam dışı bırakılmıştı, 2026-09-05 takibinde kullanıcı kararıyla UYGULANDI |
| 3 | `tests/setup.ts`'te global `configure({ asyncUtilTimeout })` | **RET** | Hiçbir testi kırmaz ama en geniş yan etkiye sahip: 282 dosyadaki 2958 `find*` + 634 `waitFor` çağrısını kapsar, 74 dosyadaki 142 açık `timeout:`'u anlamsızlaştırır, gerçek asılmaların düşme süresini süit genelinde 3'e katlar (testTimeout 5000 sabit kaldığından art arda iki bekleme jenerik `STACK_TRACE_ERROR`'a döner — Deney 2'de tam bu görüldü) |
| 4 (YENİ, kartta yoktu) | Vitest test-bazlı retry (`it('ad', { retry: 1 }, fn)`) | **RET** | Teknik olarak çalışır (`beforeEach`/`afterEach` retry döngüsü İÇİNDE, `@vitest/runner/dist/chunk-artifact.js:2934/:2947/:2973` — hook-temiz) ama yarışı ÇÖZMEZ, ÖRTER: gerçek bir gerileme (ör. hata durumunun hiç render edilmemesi) ikinci denemede yeşile döner ve sahte-yeşil üretir (G45 serisinde 8 sahte-yeşil zaten yaşanmıştı); ayrıca kartın orijinal 3 seçenek listesinde yoktu, kullanıcı kararı gerektirirdi ve zaten reddedildi |

Seçenek B ile A birlikte de uygulanabilirdi (çakışmaz, ayrı hunk'lar) ama kullanıcı kararı
gereği bu turda YALNIZ B uygulanıyor; A ayrı bir talep bekliyor.

**Not (2026-09-05 takip — commit `ea0e157dab6177f4da60c11d9a89e14f69923cf8`):** A ayrıca
UYGULANDI (yukarıdaki tablo satırı güncellendi). Bu değişiklikle dosyadaki `retry` artık
test istemcisinde kapalı; bu yüzden `5143a76f` ile eklenen `{ timeout: 3000 }`
seçenekleri (aynı üç satır, B'nin uyguladığı hunk) artık ETKİN bir düzeltme değil,
savunmacı bir kalıntıdır — bilinçli olarak SÖKÜLMEDİ, dosyadaki yorum metni bunu
söyleyecek şekilde güncellendi.

## 6. Kapsam dışı bulgular

- `apps/web/vite.config.ts`'nin `test` bloğunda `testTimeout` override'ı YOK'tu
  (varsayılan 5000 ms). Deney 2'deki 70 başarısızlığın 62'si bu sınıra çarpıyor ve
  jenerik `STACK_TRACE_ERROR` arkasında gerçek hata mesajını gizliyor (teşhis kaybı). Bu
  G47'nin kapsamında değil, ayrı bir hijyen kartı adayı: `testTimeout`'u makul bir
  değere (ör. 8000-10000 ms) çekmek, yük altında teşhisi kolaylaştırırdı.
  **→ YAPILDI (commit `0de85c23c387a094cb560fae727132748dc7d21b`):** `testTimeout`
  artık açıkça 10 s.
- Orijinal G45 flake'inin hata METNİ hiçbir yerde kayıtlı değil (`docs/audit/45-evrak-
  takibi.md` yalnız olayın oluştuğunu kaydediyor) — hangi mekanizmanın patladığı asla
  doğrulanamayacak. Öneri: CI'da `vitest --reporter=json` çıktısını bir artifact olarak
  saklamak, gelecekteki flake'lerin kök nedenini birinci elden kanıtlanabilir kılardı.
  Bu değişiklik `.github/workflows/saas-ci.yml`'e dokunacağından bu kartın KAPSAMI DIŞI.
  **→ YAPILDI (commit `3a1ebad66fde590d758e3a550fb97e43928c6f17`):** CI'daki vitest adımı
  artık varsayılan raporcuya ek olarak JSON raporu üretiyor
  (`--outputFile.json=vitest-report.json`); adım BAŞARISIZ olursa
  `apps/web/vitest-report.json` `actions/upload-artifact@v4` ile 30 gün saklanıyor.
  Rapor dosyası aynı commit'te kök `.gitignore`'a eklendi (yerel koşuda da oluşabildiği
  için).
  **Bilinen sınır:** JSON rapor koşunun SONUNDA yazılır — iş `timeout-minutes: 30` ile
  İPTAL edilirse ya da worker çökerse dosya hiç oluşmaz ve `if-no-files-found: warn`
  bunu sessizce (kırmızıya düşürmeden) geçer; yani bu artifact DÜŞEN flake'i kurtarır,
  ASILIP KALAN'ı değil — bu bilinçli bir tercih, kusur değil.
- Seçenek A (dosya-yerel `retry:false`, ~5 sn/dosya kazanç) ayrı bir hız-iyileştirme
  commit'i adayı olarak kayda geçti; kullanıcı isterse bağımsız bir işte açılabilir.
  **→ YAPILDI (commit `ea0e157dab6177f4da60c11d9a89e14f69923cf8`):** dosya-yerel
  `testQueryClient()` (retry:false) uygulandı; ölçüm §5'teki A satırında.

## 7. Dersler

- **Hog process eklemek 16 çekirdekli bir makinede yarışı üretmez.** Hog'lar boş
  çekirdeklerde koştuğu için hedef worker gerçekte aç kalmıyor; yük hem `t_findCall`'ı
  hem retry'ın `sleep`'ini birlikte kaydırdığından pay bozulmuyor (23/23 PASS). Yarışı
  üretmek isteyen bir sonraki denemenin CPU sayısını değil, TEK bir worker'ın gerçek
  paylaşımını (ör. `--maxWorkers=1` + o tek çekirdeği pinlemek) hedeflemesi gerekir — ama
  bu da §3.2'nin gösterdiği gibi FARKLI bir mekanizma (vitest `testTimeout=5000`)
  tetikleyip gürültü üretebilir.
- **Tek çekirdeğe pinlemek `testTimeout` gürültüsü üretir, ayırt edici değildir.**
  `vite.config.ts`'te `testTimeout` override'ı olmadığı sürece, aşırı açlık altında
  koşu başına 12-21/33 test jenerik `STACK_TRACE_ERROR` ile düşer — bunların hedef
  satırlarla ilgisi yoktur, hedefi diğer 9-18 alakasız testten ayıramaz. Gelecekte bir
  yarış koşulunu izole etmek isteyen deney önce `testTimeout`'u makul şekilde artırmalı
  (ya da devre dışı bırakmalı) ki yalnız İLGİLİ zaman aşımı (`asyncUtilTimeout`) tetiklensin.
- **Write ile üretilen `.cmd` dosyaları LF-only satır sonu kullanıyor** — bu, `cmd.exe`'nin
  `cd /d "..."` satırını yanlış ayrıştırmasına (`/d`'yi ayrı komut sanıp cwd'yi bir üst
  dizinde bırakmasına) yol açtı; CRLF'ye çevrilince düzeldi. **Ders:** bu ortamda Windows
  batch dosyası üretilecekse satır sonu CRLF ZORUNLU, aksi halde "vi.mock hoisting" veya
  "failed to find current suite" gibi CPU pinlemeyle İLGİSİZ sahte hatalar üretir.
- **Deney ajanına verilecek `StructuredOutput` şeması küçük/dar tutulmalı.** Bu turda
  deney ajanı yönetici kesintisiyle (zaman aşımı) Adım 1'in ortasında durduruldu ve
  Adım 2-4 hiç koşulamadı; şema geniş olduğundan ajan yarım kalan veriyi bazı alanlarda
  YANLIŞ özetledi (ör. "5. koşu yarım kaldı" — disk kanıtıyla çürütüldü, dosya tamdı).
  Zaman sınırlı deneyler için adım sayısını azaltmak veya her adımdan sonra ayrı bir
  checkpoint yazdırmak, kesinti anında kaybı sınırlardı.
