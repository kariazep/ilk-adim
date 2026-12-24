# Y9-1 — Zamanlamaya bağlı testler

> **DURUM:** ONAYLI (kullanıcı onayı 2026-12-23: "a seçeneğini onaylıyorum"; **K-Y9-15 = (a)**). Koşu sürüyor.
> Aşama planı: `docs/superpowers/plans/2026-12-23-y9-gorunum-ve-saglamlastirma-plani.md` ("Koşular" tablosu, Y9-1 satırı;
> K-Y9-12). Yürütme: CLAUDE.md "Çalışma düzeni" — lider kartı ve denetimi yazar, kodu yalnız işçi oturumları yazar.

**Amaç:** `ci` koşusunu üç gönderimde üst üste ilk denemede düşüren iki test iddiası, bekleme süresine değil gözlenen
duruma bağlanır; aynı koşuda süre iddiası taşıyan iki test daha yük altında ölçülür. **Ürün kodu değişmez (K-Y9-12).**

## Kanıt (lider ölçümü, 2026-12-23, HEAD `5de4a61c`)

| # | Bulgu | Kanıt |
|---|---|---|
| 1 | Üç gönderimin üçünde `ci` ilk denemede kırmızı; düşen iddialar hep aynı iki yerde | `ci` 51090557509 (`1774cbfa`), 51247584661 (`f9faf810`), 51269776289 (`83a78963`): ilk denemelerin `masaustu` günlükleri (GitHub'dan indirildi). Ayrıntı aşağıdaki "Koşucudaki düşüşler" tablosunda |
| 2 | `yedek-yonetici` düşüşlerinin dördü de aynı kalıpta: elle yedek alınır, arada hiçbir yazma yokken hemen ardından `kapanistaGerekliMi()` `false` beklenir, `true` gelir | Günlüklerdeki iddia yerleri: "YG-3 — okuma ve yedek sonrası false; …" testinde iki ayrı `false` iddiası (tek satır yazılıp yedek alındıktan sonra; kurtarma anahtarı yenilenip yedek alındıktan sonra) ve "YG-3 — yedek sürerken yazılan satırdan sonra true" testinde ilk yedekten sonraki `false` iddiası (iki koşuda). İleti hep `expected true to be false` |
| 3 | Ürün "veri değişti mi" sorusunu veritabanının işlem numarasından yanıtlar; numarayı kimin harcadığına bakmaz | `src/cekirdek/yedek/yonetici.ts`: `izOku` (`pg_current_snapshot()` alt ve üst sınırı), `degistiMi` (numara son yedeğin izinden farklıysa "değişti"), `yedekIs` (işlem kaydının numarası yedek öncesi numaraya eşitse iz bir artar; arada biri numara harcadıysa artmaz) |
| 4 | **Numarayı PostgreSQL'in kendi bakım işi (autovacuum) harcıyor** — neden ölçüldü | Atılabilir kümede (ürünün `veritabaniniHazirla` işlevi + tohum) iki saniyede bir örnekleme: **A** — istemci hiç yazmazken 200 sn'de numara 1038 → 1062 (**24 numara**; bakım sayaçları +13 çözümleme, +12 süpürme) · **B** — tek bir toplu yazmadan sonra, istemci yazmazken 150 sn'de **2 numara** (bakım sayaçları +1, +1) · **C** — bakım kapalıyken (`autovacuum = off`) aynı toplu yazmadan sonra 150 sn'de **0 numara**. Küme ayarı: `autovacuum=on naptime=1min` (`postgres.ts` `kumeKur` bakım ayarı yazmaz) |
| 5 | Aynı kökten etkilenebilecek öbür iddialar | `tests/yedek-yonetici.test.ts` içinde `kapanistaGerekliMi()` için 10 `false` iddiası ve YG-4'ün "değişiklik yok" turları; pencere testinde `tests/e2e/yedek.spec.ts` YP-2 ("değişiklik yokken … kapanış ekranı çıkmaz"). YP-2 için kayıtlı düşüş yok |
| 6 | Oturum sonu testi, küme durumunu yardımcının yanıtından hemen sonra okuyor; yardımcı yanıtı en çok 4 sn tutar | `nobetci/ilkadim-nobetci.cs` `OturumSonu`: hızlı kapanış işaretini yazar, `postmaster.pid` kalkana dek bekler, 4 000 ms dolunca `sure-asildi` yazıp yine yanıt verir ("yardımcı oturum sonunu asla bekletmez" — Y7-6 kararı). Test (`arka uç açıkken oturum sonu sorusu: …`) yanıttan sonraki ilk satırda `kumeDurumu` okur ve `shut down` bekler. Koşucuda okunan `shutting down`: kapanış 4 sn'de bitmemiş, yardımcı süresi dolunca yanıt vermiş |
| 7 | Aynı "yanıttan hemen sonra oku" kalıbı yardımcının kendi testinde de var | `tests/nobetci-program.test.ts` "PostgreSQL pg_ctl ile açıkken soru gelince …" (ayrıca `sure-asildi` olmamasını ister). Üç kırmızı denemede de geçti (çıplak küme hızlı kapanır) |
| 8 | "YY-6, YG-7" süre iddiası (`birakilma` < 3 000 ms) Y8-7'den beri düşmedi | Y8-7 P3 ölçümü: yüksüz 2,5 – 507 ms. Üç kırmızı denemede geçti. Bugün yük altında 2 turda geçti (değer basılmadığı için pay ölçülmedi) |
| 9 | `kilit-yonetici` için Y8-7b'den (30 sn süre sınırı) sonra kayıtlı düşüş yok | Y8-8 … Y8-10 kartlarında düşüş kaydı yok; üç kırmızı denemede dosya geçti (127 – 156 sn, 50 test). Bugün yük altında 1 turda 50 / 50 (103 sn) |
| 10 | Yerelde düşüş, işlemci yüküyle üretilemedi | 16 mantıksal işlemcili bu bilgisayarda 16 iş parçacıklı yük: oturum sonu testi 3 / 3 geçti (136, 133, 166 sn; yüksüz ≈ 35 sn), `yedek-yonetici` 1 / 1 (187 sn), "YY-6, YG-7" 2 / 2 (140, 130 sn). 32 iş parçacıklı yük: oturum sonu testi hedef iddiaya varmadan kendi 240 sn sınırına takıldı ve geride iki çalışan küme bıraktı (lider durdurdu ve sildi) — bu yük kullanılmaz |
| 11 | Koşucu bu bilgisayardan çok daha dar | Günlüklerdeki `ORTAM … islemci=4`; birim testi adımı 1 428 – 1 653 sn; `yedek-yonetici` dosyası 130 – 195 sn |

**Koşucudaki düşüşler (ilk denemeler):**

| Koşu | `yedek-yonetici` | `arka-uc` | Düşen iddia |
|---|---|---|---|
| 51090557509 | 3 düştü (1 kök + 2 ardıl), dosya 195 sn | geçti (807 sn) | ilk YG-3 testinde kurtarma anahtarı yenilenip yedek alındıktan sonraki `false`; ardıl ikisi parolanın eski değerine dönememesinden (`hata: 'yanlis'`) |
| 51247584661 | 2 düştü, dosya 130 sn | 1 düştü (784 sn) | ilk YG-3 testinde tek satır yazılıp yedek alındıktan sonraki `false`; ikinci YG-3 testinde ilk yedekten sonraki `false`; oturum sonu testinde `expected 'shutting down' to be 'shut down'` |
| 51269776289 | 1 düştü, dosya 131 sn | geçti (745 sn) | ikinci YG-3 testinde ilk yedekten sonraki `false` |

**Çıkarımlar.** (1) YG-3 düşüşü bir test zamanlaması değil, ölçülmüş bir ürün davranışının teste yansımasıdır: yedek
sürerken ya da yedekle iddia arasında bakım işi bir işlem numarası harcarsa ürün "veri değişti" der. Bakım turu dakikada
birdir; dosya koşucuda 130 – 195 sn sürdüğü için pencere geniştir. (2) Oturum sonu düşüşü, yardımcının bilerek konmuş
4 saniyelik sınırının yavaş makinede aşılmasıdır; test bu sınırın içinde biteceğini varsayıyor. (3) İşlemci yükü yerelde
düşüşü üretmiyor; kırmızı kanıtı YG-3'te nedenin kendisi zorlanarak, oturum sonunda koşucu günlüğüyle verilir.

## Kullanıcı kararı

- **K-Y9-15 — "Veri değişmeden de yedek gerekli" davranışı ne olsun?** Bugün program, sen hiçbir şey değiştirmemiş olsan
  da, veritabanının kendi bakım işi araya girdiyse kapanışta "yedek alınıyor" ekranını gösterip fazladan bir yedek
  alabilir. Hata yönü zararsızdır (eksik değil fazla yedek), ama davranış kayıtlı değildi.
  (a) **Önerilen — Y9-1'de ürün değişmez.** Testler kendi atılabilir kümelerinde bakım işini kapatır; böylece "yazma
  yokken yedek gerekmez" kuralı kesin ölçülür. Ürün davranışı bu karta ve teknik mimarinin karar kaydına "bilinen davranış" diye yazılır;
  düzeltilip düzeltilmeyeceği Y9-2 kartı yazılırken seçenekleriyle yeniden sorulur.
  (b) Ürün şimdi düzeltilir (değişiklik izi bakım işinden etkilenmeyecek biçimde yeniden tasarlanır). K-Y9-12'den sapmadır:
  bu kart geri çekilir, ürün paketi ve sanal makine ölçümüyle yeniden yazılıp yeniden onaya gelir (en az bir koşu daha).
  (c) Bilinen davranış olarak kalıcı kabul edilir; Y9-2'de de sorulmaz. Testler (a)'daki gibi düzeltilir.
  **Karar (kullanıcı, 2026-12-23): (a).** Y9-2 kartı yazılırken ürün davranışı seçenekleriyle yeniden sorulur.

## Lider kararları (itiraz yoksa bağlayıcı)

- **K-Y9-16 — YG-3'ün çözümü test kümesindedir.** `tests/yedek-yonetici.test.ts` kendi kümesinde bakım işini kapatır
  (`alter system set autovacuum = off` + `select pg_reload_conf()`); ayar `postgresql.auto.conf` dosyasında durduğu için
  kümenin yeniden açılışında da sürer. Ürünün küme ayarına (`kumeKur`) dokunulmaz: üründe bakım işi açık kalmalıdır.
- **K-Y9-17 — Kırmızı kanıtının biçimi (plandan sapma).** Aşama planı "önce kırmızı: yük altında yinelemede düşüş
  görülür" der. Ölçüm (Kanıt 10) yükün yerelde düşüşü üretmediğini gösterdi. Bunun yerine: YG-3'te neden zorlanır (bakım
  işi geçici ölçüm satırıyla sıklaştırılır → test düşer); oturum sonunda kırmızı kanıtı koşucu günlüğüdür (Kanıt 1, 6) ve
  işçi yardımcının kapanış süresini yük altında ölçüp raporlar.
- **K-Y9-18 — Oturum sonu testi gözlenen duruma bekler.** Yanıttan sonra `postmaster.pid` kalkana dek beklenir (üst sınır
  60 sn; aşılırsa test düşer), sonra bugünkü iddialar aynen koşar. Yardımcının 4 saniyelik sınırı tasarımdır, değişmez.
- **K-Y9-19 — "YY-6, YG-7" ve `kilit-yonetici` önce ölçülür.** İkisi de bugün düşmüyor. Yük altında ölçülür; karar kuralı
  P2'dedir. Ölçüm temizse dosyalar değişmez ve "kapanmış" diye kayda geçer (K-Y9-9 emsali); değilse işçi durur.
- **K-Y9-20 — Yük ve tur sayıları.** Yük 16 iş parçacığı (bu bilgisayarın işlemci sayısı; süreleri yaklaşık 4 kat uzatır,
  koşucunun 2,75 katından ağırdır). İşçi kendi denetimi için 5 tur, lider kabul için 20 tur koşar (planın "en az 20 tur"
  ölçütü lider koşusudur). Araç: `.claude/araclar/yuk-altinda-yinele.mjs` (lider aracı; bu kartla birlikte yazıldı).
- **K-Y9-21 — Paketler sırayla koşar.** İkisi de aynı bilgisayarda süre ölçer; aynı anda koşarlarsa birbirlerinin
  ölçümünü bozarlar. P1 biter, lider raporunu okur, P2 açılır. İşçi oturumları ana klasörde (`dev`) açılır.
- **K-Y9-22 — `ci` kanıtı bu koşuda alınmaz.** Aşama içinde gönderim yok; "ilk denemede yeşil" ölçütü K-Y9-4'teki ara
  gönderimde (Y9-3 sonu) okunur ve bu karta eklenir.
- **K-Y9-23 — Kapsam.** `tests/nobetci-program.test.ts` (Kanıt 7) ve `tests/e2e/yedek.spec.ts` YP-2 (Kanıt 5) bu koşuda
  değişmez: ikisinin de kayıtlı düşüşü yok. "Kapsam dışı"na yazılır.

Sonraki karar numarası K-Y9-24.

## Bilgi (karar gerekmez)

Oturum sonu ölçümü bir ürün sınırını görünür kıldı: Windows oturumu kapanırken veritabanı 4 saniyede duramazsa yardımcı
yanıtını verir ve Windows kapanmayı sürdürür. Bu, Y7-6'da bilerek seçilmiş davranıştır (program oturum sonunu bekletmez).
Yarıda kesilen kapanıştan sonraki açılışta PostgreSQL kendi kaydını işleyerek açılır; onaylanmış işlem kaybolmaz. Gerçek
makinedeki süreyi sanal makine turunun oturum sonu senaryoları ölçer. Bu kart o sınırı değiştirmez.

## Ortak kurallar (her brief'e girer)

- Bu projede işçi alt oturumsun, takım lideri değilsin; kodu sen yazarsın. Yalnız paketinin dosyasına dokunursun; başka
  dosya gerekiyorsa ya da bir şey belirsizse durur, lidere sorarsın. Karar kuralı "DUR" diyorsa düzeltme yapmaz, raporlarsın.
- Depo dosyası yalnız Edit aracıyla değişir. Commit, dal değişikliği, push, `npm install`, `npm run build`, `npm run e2e`,
  tam `npx vitest run` yok. Alt ajan, iş akışı, yeni oturum yok. `.claude` altına yazılmaz (araç oradan yalnız koşulur).
- **Ürün kodu değişmez:** `apps/desktop/src`, `apps/web`, `packages`, `supabase` altında fark 0.
- İzinli komutlar (`apps/desktop` içinde, aynı anda TEK koşu): `npx vitest run tests/<dosya>` (gerekirse `-t "<başlık parçası>"`),
  yük aracı, `npm run typecheck`, `npm run lint`. Depo kökünden: satır atıf aracının üç kipi.
- Yük aracı yalnız `--yuk 16` ile koşulur; `--cikti` depo dışında, yalnız ASCII harfli geçici bir klasördür.
- Geçici ölçüm satırları (`console.log`, geçici `alter system`) rapora yazılır, dosyanın son hâlinde KALMAZ.
- Her yük koşusundan sonra geride süreç kalmadığı ölçülür (aşağıdaki "Süreç denetimi" komutu → `0`). `-t` süzgeçli koşular
  `%TEMP%` altında boş `ilkadim-*` klasörleri bırakır: işe başlamadan önce sayı ölçülür; iş bitince YALNIZ bu oturum
  sırasında oluşan `ilkadim-*` klasörleri silinir; önceki ve sonraki sayı rapora yazılır.
- Electron açılmaz. Docker ve Supabase komut satırı aracı kullanılmaz. Saat, ekran, disk şifrelemesi, sistem ayarı değişmez.
- Yoruma satır numarası yazılmaz (simge ya da test adı yazılır). Gizli değer hiçbir çıktıya yazılmaz.
- Graphify: `graphify-out/graph.json` varsa ilk aramadan önce `graphify query "<soru>"` koşulur; işçi `graphify update` koşmaz.
- Rapor: değişen dosyaların tam listesi + her kabul satırı için komut ve çıktı özeti + ölçüm değerleri + "Kapsam dışı bulgular".

**Ortak komutlar:**

```bash
# Yük altında yineleme (apps/desktop içinde; <N> ve hedef pakette yazılı)
node ../../.claude/araclar/yuk-altinda-yinele.mjs --tur <N> --yuk 16 --cikti <depo dışı ASCII klasör> -- <hedef>

# Süreç denetimi (beklenen çıktı: 0)
tasklist | grep -ci "postgres.exe\|postgrest.exe\|ilkadim-nobetci"

# Satır atıf (depo kökünden; üçünde de "isaretsiz":0)
node .claude/araclar/satir-atif-tara.js --ozet
node .claude/araclar/satir-atif-tara.js --basliklar --ozet
node .claude/araclar/satir-atif-tara.js --belgeler --ozet
```

## Paketler (sırayla: önce P1, sonra P2)

### P1 — Yedek yöneticisi testleri (Opus 5.6, efor `high`)

**Dosya:** `apps/desktop/tests/yedek-yonetici.test.ts` (tek dosya).

**İş.**

- [ ] 1. **Taban.** Dosyayı değiştirmeden bir kez koş: `npx vitest run tests/yedek-yonetici.test.ts` → `16 passed (16)`;
      süreyi kaydet.
- [ ] 2. **Kırmızı — neden zorlanır (YT-1).** Geçici ölçüm satırlarıyla `beforeAll` içinde, `pg` kurulduktan hemen sonra
      test kümesinde bakım işini sıklaştır (her komut ayrı `sql(...)` çağrısı):
      `alter system set autovacuum_naptime = '1s'` · `alter system set autovacuum_analyze_threshold = 0` ·
      `alter system set autovacuum_analyze_scale_factor = 0` · `alter system set autovacuum_vacuum_threshold = 0` ·
      `alter system set autovacuum_vacuum_scale_factor = 0` · `select pg_reload_conf()`.
      (`alter system` işlem bloğu içinde koşmaz ve süper kullanıcı ister; dosyanın `sql` yardımcısı buna uymuyorsa
      tahmin yürütme, dur ve lidere sor.)
      Sonra `npx vitest run tests/yedek-yonetici.test.ts -t "YG-3"` komutunu 3 kez koş. Beklenen: en az bir koşuda, bir
      YG-3 testinde, yedekten hemen sonraki `kapanistaGerekliMi()` iddiasında `expected true to be false`.
      **Karar kuralı:** üç koşu da yeşilse DUR — neden kanıtlanamadı; ölçümleri lidere raporla, düzeltme yapma.
- [ ] 3. **Düzeltme.** Ölçüm satırlarını kaldır. Kalıcı değişiklik `beforeAll` içinde, `pg` kurulduktan hemen sonra:
      `alter system set autovacuum = off`, `select pg_reload_conf()`, ardından ayarın yürürlüğe girdiği gözlenir
      (`show autovacuum` çıktısı `off` olana dek dosyanın `bekleKadar` yardımcısıyla beklenir). Üstüne kısa yorum: ürünün
      değişiklik izi işlem numarasıdır, bakım işi de numara harcar; bu dosya "yazma yokken yedek gerekmez" kuralını
      ölçer, bakım işinin etkisi K-Y9-15 kaydındadır.
- [ ] 4. **Yeniden açılış.** "YG-3 — durdur → aç sonrası kapanışta yedek gerekmez" testinde, arka uç yeniden açıldıktan
      sonra ve `kapanistaGerekliMi()` iddiasından önce tek iddia eklenir: `show autovacuum` → `off`.
- [ ] 5. Başka iddia, başlık ve yardımcı DEĞİŞMEZ. Test sayısı 16 kalır.
- [ ] 6. **Kararlılık (YT-4).** Yük aracı, 5 tur, hedef `tests/yedek-yonetici.test.ts` (tur başına ≈ 3 dk).

**Kabul.**

| # | Ölçüt | Komut → beklenen |
|---|---|---|
| YT-1 | Kırmızı (neden) | adım 2 → raporda üç koşunun sonucu, düşen testin adı ve iletisi |
| YT-2 | Ölçüm satırı kalmadı | `git diff -- apps/desktop/tests/yedek-yonetici.test.ts` içinde `autovacuum_naptime` ve `analyze_threshold` geçmez; fark yalnız adım 3 ve 4 |
| YT-3 | Dosyanın tamamı | `npx vitest run tests/yedek-yonetici.test.ts` → `16 passed (16)` |
| YT-4 | Yük altında | yük aracı 5 tur → son satır `YINELEME tur=5 dusen=0 yuk=16` (lider: 20 tur) |
| YT-5 | Kapılar | `npm run typecheck` 0 · `npm run lint` 0 · satır atıf üç kip `"isaretsiz":0` · süreç denetimi `0` |
| YT-6 | Sahiplik | `git status --porcelain` içinde işçinin değiştirdiği tek dosya bu dosyadır |

### P2 — Arka uç testleri ve ölçümler (Opus 5.6, efor `high`; P1 kabul edildikten sonra açılır)

**Dosya:** `apps/desktop/tests/arka-uc.test.ts` — kalıcı değişiklik YALNIZ "arka uç açıkken oturum sonu sorusu: küme temiz
durur (shut down); sonra durdur() hatasız biter ve yardımcı kalmaz" testinde. "YY-6, YG-7" testine yalnız geçici ölçüm
satırı girer. `apps/desktop/tests/kilit-yonetici.test.ts` yalnız koşulur, DEĞİŞMEZ.

**İş.**

- [ ] 1. **Oturum sonu ölçümü (AT-1).** Geçici ölçüm satırıyla, testte yanıt geldikten hemen sonra şu basılır: yardımcının
      günlüğündeki (`<kök>\gunluk\nobetci.log`) son `pid-kalkti ms=…` ya da `sure-asildi ms=…` satırı ve o anda okunan
      küme durumu (`OLCUM oturum-sonu olay=<ad> ms=<n> durum=<metin>`). Yük aracı, 5 tur, hedef
      `tests/arka-uc.test.ts -t "oturum sonu sorusu"` (tur başına ≈ 2,5 dk). Rapor: beş satır ve düşen tur varsa iletisi.
      Düşüş görülmezse devam edilir (kırmızı kanıtı koşucu günlüğüdür, K-Y9-17).
- [ ] 2. **"YY-6, YG-7" ölçümü (AT-3).** Geçici ölçüm satırıyla `birakilma` değeri basılır (`OLCUM birakilma ms=<n>`). Yük
      aracı, 5 tur, hedef `tests/arka-uc.test.ts -t "YY-6, YG-7"`. **Karar kuralı:** beş değerin en büyüğü < 1 500 ms ise
      test DEĞİŞMEZ (pay en az iki kat; rapora yazılır). ≥ 1 500 ms ise DUR: değerleri lidere raporla, testi değiştirme
      (yedeğin geç bırakılması ürün tarafını ilgilendirir — Y8-7 P3 bulgusu: iptal yalnız dosyalar arasında denetleniyor).
- [ ] 3. **`kilit-yonetici` ölçümü (AT-4).** Yük aracı, 5 tur, hedef `tests/kilit-yonetici.test.ts` (tur başına ≈ 2 dk).
      **Karar kuralı:** düşen 0 ise dosya değişmez. Düşüş varsa DUR: düşen testin adı, iletisi ve süresi lidere raporlanır.
- [ ] 4. **Düzeltme (oturum sonu).** Ölçüm satırlarını kaldır. Testte "yanıt sıfır değil" iddiasından sonra ve küme durumu
      okunmadan önce `postmaster.pid` dosyası kalkana dek beklenir: teste yerel küçük bir döngü, 100 ms aralık, üst sınır
      60 000 ms; sınır aşılırsa döngü anlaşılır bir hata fırlatır (test düşer; "hiç durmayan küme" yeşile dönmez). Sonraki
      iddialar (`shut down`, `postmaster.pid` yok, günlükte iki kapanış satırı, `durdur()` hatasız, yardımcı kalmaz, olay
      listesi) ve başlık DEĞİŞMEZ. Beklemenin üstüne kısa yorum: yardımcı yanıtı en çok 4 sn tutar (tasarım); yavaş
      makinede kapanış daha uzun sürebilir, test kapanışın bittiğini gözleyip öyle ölçer.
- [ ] 5. **Kararlılık (AT-2).** Yük aracı, 5 tur, hedef `tests/arka-uc.test.ts -t "oturum sonu sorusu"`.
- [ ] 6. **Dosyanın tamamı (AT-5).** Yüksüz: `npx vitest run tests/arka-uc.test.ts` → `61 passed (61)` (≈ 7 – 8 dk).

**Kabul.**

| # | Ölçüt | Komut → beklenen |
|---|---|---|
| AT-1 | Oturum sonu ölçümü | adım 1 → raporda beş `OLCUM oturum-sonu` satırı |
| AT-2 | Yük altında | yük aracı 5 tur → `YINELEME tur=5 dusen=0 yuk=16` (lider: 20 tur) |
| AT-3 | "YY-6, YG-7" ölçümü | raporda beş `OLCUM birakilma` değeri, en büyüğü ve karar kuralının sonucu |
| AT-4 | `kilit-yonetici` ölçümü | yük aracı 5 tur → `YINELEME tur=5 dusen=0 yuk=16` ya da düşüş raporu |
| AT-5 | Dosyanın tamamı | `npx vitest run tests/arka-uc.test.ts` → `61 passed (61)` |
| AT-6 | Ölçüm satırı kalmadı | `git diff -- apps/desktop/tests/arka-uc.test.ts` içinde `OLCUM` geçmez; fark yalnız oturum sonu testindeki bekleme ve yorumu |
| AT-7 | Kapılar | `npm run typecheck` 0 · `npm run lint` 0 · satır atıf üç kip `"isaretsiz":0` · süreç denetimi `0` |
| AT-8 | Sahiplik | P2'nin değiştirdiği tek dosya `tests/arka-uc.test.ts`; `tests/kilit-yonetici.test.ts` farkı 0 |

## Review Focus (lider denetimi)

1. **Bakımı kapatmak ürün davranışını gizlemesin.** K-Y9-15'in sonucu bu karta, aşama planına ve `teknik-mimari.md` §19'a
   yazılmış olmalı; testteki yorum davranışı adıyla anmalı.
2. **Ayar yeniden açılışta sürmeli.** "durdur → aç" testindeki `show autovacuum` iddiası gerçekten yeniden açılıştan
   SONRA koşmalı; yoksa sonraki `false` iddiası yine açıkta kalır.
3. **Bekleme sınırsız olmamalı.** Oturum sonu testindeki döngü 60 sn'de hata fırlatmalı; `shut down` iddiası döngüden
   sonra hâlâ koşmalı (bekleme iddianın yerine geçmemeli).
4. **Ölçüm satırı ve geçici ayar kalmamalı.** `git diff` yalnız kalıcı değişikliği göstermeli; `autovacuum_naptime`,
   `OLCUM`, `console.log` 0.
5. **Yük koşusu iz bırakmamalı.** Her koşudan sonra süreç denetimi `0`; `%TEMP%` altındaki `ilkadim-*` sayısı işe
   başlamadan önceki sayıya dönmeli.

## Lider adımları

1. Onaydan sonra kart ve lider aracı `dev`e alınır (bu kart çalışma ağacı oturumunda yazıldı; ayrıntı "Koşu kaydı").
   İşçi oturumları ana klasörde açılır: `start_session` (`model: "claude-opus-5-6"`, `effort: "high"`, `context: "fresh"`,
   `wake_when_done: true`); açılışın ardından `get_session` ile model ve efor doğrulanır.
2. P1 açılır → rapor okunur → `git diff` ve `git status --porcelain` ile sahiplik ölçülür → YT-1 … YT-6 lider tarafından
   ölçülür; YT-4 lider koşusu **20 tur** (≈ 65 dk).
3. P2 açılır → aynı denetim; AT-2 lider koşusu **20 tur** (≈ 50 dk). "DUR" raporu gelirse lider düzeltme yaptırmaz,
   ölçümü kanıtıyla kullanıcıya taşır.
4. Kapılar (işçiler boşta): `apps/desktop` içinde `npm run typecheck`, `npm run lint`, `npx vitest run` (beklenen 108
   dosya, 2 161 geçen + 1 atlanan, düşen 0), `node arac/pgtap-kos.ts` (116 / 4 957), `npm run duman`, `npm run e2e`
   (201) · `apps/web` içinde `npx tsc --noEmit`, `npx vitest run`, `npm run lint`, `npm run build` · depo kökünden satır
   atıf üç kip · `git diff --name-only -- apps/desktop/src apps/web packages supabase` → 0 satır.
5. `graphify update .` · koşu kaydı · aşama planında Y9-1 satırı ve K-Y9-15 … K-Y9-23 · K-Y9-15'in sonucuna göre
   `teknik-mimari.md` §19'a karar satırı (liderin süreç satırı) · hafıza · 5 satırlık özet → commit onayı.
   Gönderim yok (K-Y9-22).

## 🔒 Kullanıcı adımları

Yok. (Karar: K-Y9-15; onaylar: kart, commit.)

## Kapsam dışı (devir)

- `tests/nobetci-program.test.ts` "PostgreSQL pg_ctl ile açıkken soru gelince …": aynı "yanıttan hemen sonra oku" kalıbı
  ve bilerek süreye bağlı `sure-asildi` iddiası; kayıtlı düşüşü yok. Düşerse Y9-6'da ele alınır.
- `tests/e2e/yedek.spec.ts` YP-2: K-Y9-15'teki ürün davranışına açık; kayıtlı düşüşü yok. K-Y9-15 (a) ise Y9-2 kartında
  ürün kararıyla birlikte değerlendirilir.
- Değişiklik izinin yeniden tasarımı (K-Y9-15 (b)); yardımcının 4 saniyelik sınırı; yedek iptalinin dosya ortasında
  denetlenmesi (Y8-7 P3 bulgusu).
- Koşucuda birim testi adımının süresi (22 – 27 dk): hızlandırma bu kartta yok.

## Ölçülmeyenler

- Koşucuda "ilk denemede yeşil": gönderim olmadığı için bu koşuda ölçülmez (K-Y9-22).
- Oturum sonu düşüşünün yerelde yeniden üretimi: 16 iş parçacıklı yükte 3 turda üretilemedi; P2 adım 1 beş tur daha ölçer.
- Bakım işinin gerçek kullanımda ne sıklıkla fazladan kapanış yedeğine yol açtığı: ölçülmedi (K-Y9-15'in konusu).

## Koşu kaydı

- **2026-12-23 — kart yazıldı (lider).** Oturum bir çalışma ağacındaydı (dal `dev` değil, `node_modules` yok): kaynak
  buradan okundu; ölçümler ana klasörün ikilileri ve `node_modules`ı ile, depoya yazmadan, atılabilir kümelerde koşuldu.
  Ana klasörün `.claude/` dizinine çalışma ağacı oturumundan yazmak engelli olduğu için kart ve
  `.claude/araclar/yuk-altinda-yinele.mjs` çalışma ağacına yazıldı; `dev`e alınması kullanıcı onayına bağlıdır.
  Ölçümler: üç `ci` koşusunun ilk deneme günlükleri (Kanıt 1, 2, 11) · işlem numarası ölçümü, üç faz (Kanıt 4; betik
  oturumun geçici klasöründeydi, kalıcı değil) · yük altında ayar koşuları (Kanıt 8, 9, 10). 32 iş parçacıklı denemeden
  kalan iki küme `pg_ctl stop` ile durduruldu, geçici kökleri silindi; sonda `postgres.exe` / `postgrest.exe` /
  `ilkadim-nobetci.exe` 0.
- **2026-12-23 — onay (kullanıcı).** Kart K-Y9-15 = (a) ile onaylandı; kartın ve lider aracının tek commit olarak yerel
  `dev`e alınması da onaylandı (gönderim yok).
- **2026-12-23 — koşu ana klasöre taşındı (lider).** Kartı yazan oturum ve ardılı çalışma ağacında doğdu (telefondan
  açılan oturumu uygulama çalışma ağacına koyuyor); oradan ana klasör düzenlenemediği için P1 yürümedi (yalnız taban:
  `16 passed (16)`, 53 sn; dosya değişmedi). Koşu ana klasördeki lider oturumundan sürdü: kimlik `claude-fable-5-2` /
  `high`, HEAD `dbdbef9d`, çalışma ağacı temiz, kalan süreç 0, `%TEMP%` `ilkadim-*` 159. P1 işçisi ana klasörde açıldı
  (`claude-opus-5-6`, `high`; `get_session` ile doğrulandı). Kullanıcı isteğiyle artık oturumlar arşivlendi (üçü; çalışma
  ağacındaki üç lider oturumunu uygulama "canlı iş var" diyerek reddetti — kullanıcıya bırakıldı).
- **2026-12-23 — P1 durdu, YT-2 genişledi (kullanıcı onayı "Evet, ekle").** İşçi adım 1 – 5'i yazdı (bakım işinin
  kapatılması ve yeniden açılış iddiası; yüksüz `16 passed (16)`). YT-4'ün 5 turunda 2 düşüş (tur 2 ve 5; süreler 183,
  187, 202, 182, 187 sn): ikisinde de yalnız "YG-3 — yedek sürerken yazılan satırdan sonra true", testin son
  `kapanistaGerekliMi()` iddiasında `expected false to be true` (lider tur günlüklerini okudu). İşçi düzeltme yapmadı,
  durdu ve sordu. **Teşhis (lider, kaynaktan):** test `y.durum().suren !== null` olunca satır yazıyor; ürün `suren`i
  değişiklik izini okumadan ÖNCE dolduruyor (`yonetici.ts` `yedekIs`: `surerken('dokum', …)` → sonra `izOku()`; `al.ts`
  adım sırası `dokum` → `dosyalar`). Yük altında yazma iz okumasından önce bitiyor, satır yedeğin içine giriyor ve ürün
  doğru olarak "yedek gerekmez" diyor. Bakım işinden ayrı, ikinci bir test yarışıdır; ürün kusuru değildir. Koşucudaki
  düşüşlerle aynı iddia değildir (onlar ilk `false` iddiasındaydı). **Ek iş:** aynı testte bekleme koşulu
  `y.durum().suren === 'dosyalar'` olur (tek satır ve kısa yorumu); iddialar, başlıklar, yardımcılar ve ürün kodu
  değişmez. **YT-2'nin yeni hâli:** fark yalnız adım 3, adım 4 ve bu bekleme koşulu. Dosya listesi ve paket sayısı
  değişmedi. Sonraki karar numarası K-Y9-24 (değişmedi).
- **2026-12-23 — P1 işçi raporu ve lider ölçümü.** İşçi: bekleme koşulu değişti; yüksüz `16 passed (16)`; yük altında 5
  tur `YINELEME tur=5 dusen=0 yuk=16` (207, 194, 192, 191, 200 sn); YT-1 kırmızı kanıtı 3 / 3 (bakım işi sıklaştırılınca
  `expected true to be false`; süreler 33,5 / 33,5 / 34,4 sn — işçinin beyanı, lider yeniden üretmedi). Lider: sahiplik
  tek dosya (`tests/yedek-yonetici.test.ts`, +10 / −1), ürün farkı 0, ölçüm kalıntısı 0, test sayısı 16; fark üç yerde
  (bakım işinin kapatılması ve yorumu; "durdur → aç" testinde yeniden açılıştan sonra `show autovacuum` iddiası; bekleme
  koşulu ve yorumu); YT-3 `16 passed (16)` 48 sn; typecheck 0; lint 0; satır atıf üç kip `"isaretsiz":0`; süreç 0;
  `%TEMP%` `ilkadim-*` 159 (değişmedi).
- **2026-12-23 — YT-4 lider koşusu: 20 turda 2 düşüş (16:27 – 17:30).** `YINELEME tur=20 dusen=2 yuk=16`; 18 tur geçti
  (178 – 202 sn). Düşen iki tur hedef iddialarda DEĞİL: **tur 14** — `beforeAll` içinde arka uç açılırken
  `GocHatasi: migration uygulanamadı: 20260923220000_g85_import_staff.sql` (`goc.ts` `psqlBasarili`: `psql` çıkış kodu
  sıfır değil; 16 test atlandı, 152 sn) · **tur 20** — ilk YG-3 testinde ilk `y.al('elle')` sonucu
  `{ tamam: false, hata: 'bilinmeyen' }` (test 19,5 sn sürdü; öbür 15 test geçti). İkisi de PostgreSQL istemci aracının
  (psql, pg_dump) başarısız dönmesidir. Hedef iddialar (yedekten sonraki `false` iddiaları ve "yedek sürerken yazılan
  satır" iddiası) 20 turda da, işçinin son 5 turunda da düşmedi. **Olası neden (ölçülmedi):** istemci araçlarının
  bağlantı süre sınırı 15 sn'dir (`surec/postgres.ts`, `PGCONNECT_TIMEOUT`); 16 iş parçacıklı yükte bağlantı kurulamayıp
  sınır aşılmış olabilir — tur 20'deki 19,5 sn bu sınırla uyumludur; aracın hata çıktısı günlüğe yazılmadığı için
  kanıtlanamadı (testin geçici kökü silindi). Kalan süreç 0. **YT-4'ün "düşen 0" ölçütü karşılanmadı; karar kullanıcıda.**
- **2026-12-23 — karar (kullanıcı): "Önce nedeni ölç".** P1 kabulü ve P2 bekler. **Ek ölçüm işi (aynı P1 işçisi, aynı
  tek dosya; ürün kodu değişmez):** `tests/yedek-yonetici.test.ts` içine GEÇİCİ bir ölçüm testi yazılır: ürünün kendi
  istemci yolundan (`pg.psql`; bağlantı süre sınırı aynı) art arda çok sayıda küçük sorgu atılır; her çağrının süresi, çıkış
  kodu ve başarısız çağrının hata çıktısının ilk satırı kaydedilir. Yük altında (16) en çok 5 tur. Karar kuralı: başarısız
  çağrı yakalanırsa hata çıktısı nedeni adlandırır; yakalanmazsa en büyük süre ve dağılım raporlanır, deneme uzatılmaz.
  Ölçümden sonra dosyanın farkı ölçümden önceki farkla bayt bayt aynı olmalıdır (ÖT-3). Ölçütler: ÖT-1 turların özet
  satırları · ÖT-2 karar kuralının sonucu · ÖT-3 fark aynı · ÖT-4 süreç 0 ve `%TEMP%` `ilkadim-*` sayısı.
- **2026-12-23 — ek ölçümün sonucu.** Yüksüz 3 000 `psql` çağrısı: başarısız 0, en uzun 175 ms, ortanca 56 ms (işçinin
  beyanı). Yük altında (16) 5 tur, 15 000 çağrı (lider ölçüm dosyasını okudu): **1 başarısız** — `connection to server at
  "127.0.0.1" … failed: timeout expired`, çıkış kodu 2, 34 787 ms. Aynı turda iki çağrı daha 15 sn'yi aştı ama başarılı
  döndü (18 565 ve 15 161 ms). Öbür dört turda en uzun çağrı 807 – 4 784 ms; ortanca 91 – 252 ms. **Sonuç:** ağır yükte
  istemci aracının yerel bağlantısı seyrek olarak takılıp zaman aşımıyla düşebiliyor; genel bir yavaşlık değildir.
  **Kanıtlanmayanlar:** tur 14 ve tur 20'nin bu nedenle düştüğü (iki günlükte de `timeout expired` geçmiyor; belirtiler
  uyumlu, kanıt değil) · `pg_dump` yolu (yalnız `psql` ölçüldü) · takılmanın kök nedeni · 15 sn'lik ayara karşın çağrının
  neden 34,8 sn sürdüğü. Ölçüm testi kaldırıldı; dosyada ölçüm kalıntısı 0, test sayısı 16, ürün farkı 0, kalan süreç 0,
  `%TEMP%` `ilkadim-*` 159. **YT-4 kararı kullanıcıda.**
- **2026-12-23 — P1 KABUL EDİLDİ, sapmayla (kullanıcı: "Evet, sapmayla kabul").** YT-4'ün yeni hâli: yük altında 20 turda
  **hedef iddialarda düşüş 0** (karşılandı). Hedef dışı iki düşüş (tur 14, tur 20) kayıtlıdır; nedenleri kanıtlanmadı.
  **Aynı kural P2'nin yük koşularına da uygulanır (AT-2, AT-4):** hedef testte iddia düşüşü 0; hedef dışı düşüş
  günlüğünden okunur, iletisiyle raporlanır ve hedef sayılmaz; hangisi olduğu belirsizse işçi durur. **Y9-2 girdisi:** ağır
  yükte istemci aracının yerel bağlantısı seyrek olarak zaman aşımıyla düşebiliyor (`surec/postgres.ts`
  `PGCONNECT_TIMEOUT`); çok yavaş bilgisayarda yedek "bilinmeyen hata" ile, ilk kurulum ya da güncelleme migration
  adımında başarısız olabilir. Y9-2 kartı yazılırken seçenekleriyle sorulur (`pg_dump` yolu ve kök neden ölçülmedi).
- **2026-12-24 — koşu sürdü, P2 açıldı (lider).** Yeni lider oturumu ana klasörde: kimlik `claude-fable-5-2` / `high`,
  HEAD `dbdbef9d`, çalışma ağacında yalnız P1 dosyası ve bu kart, ürün farkı 0, kalan süreç 0, `%TEMP%` `ilkadim-*` 159.
  P2 işçisi ana klasörde açıldı (`claude-opus-5-6`, `high`; `get_session` ile doğrulandı). Brief'e P1'de alınan yük
  kuralı girdi (hedef testte iddia düşüşü 0; hedef dışı düşüş sınıflanır ve raporlanır).
- **2026-12-24 — P2 işçi raporu ve lider ölçümü.** İşçi: oturum sonu testine `postmaster.pid` kalkana dek bekleyen döngü
  ve yorumu eklendi (100 ms aralık; 60 sn'de `küme 60 saniyede durmadı (postmaster.pid duruyor)` hatası). "DUR" kuralı
  tetiklenmedi; 25 yük turunda düşen 0, hedef dışı düşüş de yok. **AT-1** (lider tur günlüklerinden okudu): yük altında
  kapanış 3 952, 1 685, 1 718, 2 857, 3 366 ms; beşinde de olay `pid-kalkti`, durum `shut down`; yüksüz tek koşuda
  1 536 ms (işçinin beyanı). En uzun değer yardımcının 4 000 ms sınırına 48 ms uzaktadır: koşucudaki düşüşün açıklamasıyla
  (Kanıt 1, 6) uyumludur. `sure-asildi` yerelde yine üretilemedi; yeni döngünün uzun beklediği bir durum yerelde
  görülmedi — düzeltmenin koşucudaki etkisi ara gönderimde okunur (K-Y9-22). İlk beş tur ölçüm satırı vermedi (vitest
  geçen testin `console.log` çıktısını gizledi); ölçüm `--reporter=default --silent=false` ile yeniden koşuldu (ek beş
  tur; ikisinde de düşen 0). **AT-3** (günlükten): `birakilma` 2,49 · 955,95 · 1,85 · 2,80 · 2,77 ms; en büyüğü
  < 1 500 ms → "YY-6, YG-7" testi DEĞİŞMEDİ (K-Y9-19: kapanmış). **AT-4** (günlükten): `kilit-yonetici` 5 turda düşen 0,
  her turda 50 / 50 (103 – 113 sn) → dosya DEĞİŞMEDİ (K-Y9-19: kapanmış). **AT-2** işçi: `YINELEME tur=5 dusen=0 yuk=16`
  (56 – 71 sn). **AT-5** işçi: `61 passed (61)`, 825 sn (kartın öngörüsü 7 – 8 dk idi; neden ölçülmedi). Lider: sahiplik
  tek dosya (`tests/arka-uc.test.ts`, +7 / −0), `tests/kilit-yonetici.test.ts` farkı 0, ürün farkı 0, `OLCUM` ve
  `console.log` kalıntısı 0; bekleme hiçbir iddianın yerine geçmiyor (`shut down` iddiası döngüden sonra koşuyor, sonraki
  iddialar yardımcının hangi olayla döndüğüne bağlı değil); typecheck 0; lint 0; satır atıf üç kip `"isaretsiz":0`;
  süreç 0; `%TEMP%` `ilkadim-*` 159 (işçi kendi oluşturduğu 210 boş klasörü sildi).
- **2026-12-24 — AT-2 lider koşusu: 20 turda düşen 0 (20:38 – 21:02).** `YINELEME tur=20 dusen=0 yuk=16`; turlar
  53 – 111 sn. Hedef dışı düşüş de çıkmadı. Sonda kalan süreç 0. **P2 KABUL EDİLDİ.**
- **2026-12-24 — tam kapılar yeşil (lider; işçiler boşta, 21:02 – 22:11).** `apps/web`: `npx tsc --noEmit` 0 ·
  `npm run lint` 0 · `npx vitest run` 412 dosya / 7 524 test geçti (117 sn) · `npm run build` 0. `apps/desktop`:
  `npm run typecheck` 0 · `npm run lint` 0 · `npx vitest run` **108 dosya / 2 162 test geçti, atlanan 0, düşen 0**
  (1 187,5 sn) · `npm run pgtap-kur` `PGTAP_KUR_OK dosya=2 surum=1.3.3` · gömülü pgTAP
  `PGTAP dosya=116 kirilan=0 toplam=4957 gecen=4957 basarisiz=0 veriDegisti=0` · `npm run duman`
  `DUMAN_OK electron=45.7.0` · `npm run e2e` **201 geçti** (43,8 dk). AT-5 lider tarafında bu tam koşuda ölçüldü
  (`tests/arka-uc.test.ts` dosyasının tamamı yeşil). Ürün farkı 0 satır
  (`git diff --name-only -- apps/desktop/src apps/web packages supabase`); çalışma ağacında yalnız iki test dosyası ve bu
  kart; sonda kalan süreç 0; `%TEMP%` `ilkadim-*` 159 (lider koşularının bıraktığı 200 boş klasör silindi).
  `graphify update .` koşuldu.
  - **Sayım düzeltmesi (kart yazım hatası, lider).** "Lider adımları" 4'teki beklenen "2 161 geçen + 1 atlanan" GitHub
    koşucusunun biçimidir: koşucunun kod sayfası 1252 olduğundan Türkçe program yolu testi orada atlanır. Bu bilgisayarın
    kod sayfası 1254'tür (kayıt defterinden ölçüldü) ve koşullu iki test de koşar: yerelde doğru beklenen **2 162 geçen,
    atlanan 0**dır. Y8 tabanındaki "2 161", Y8-10 Evre C'nin eklediği son testten (commit `07e92f29`, bir test) önceki
    yerel koşunun sayımıdır. Bu koşuda test eklenmedi ve silinmedi (iki dosyanın farkında test tanımı satırı 0).
- **2026-12-24 — Y9-1 kapanış belgeleri yazıldı; commit onayı kullanıcıda.** Aşama planına Y9-1 paragrafı,
  `teknik-mimari.md` §19'a Y9-1 satırı (K-Y9-15'in "bilinen davranış" kaydı) ve hafıza yazıldı. Gönderim yok (K-Y9-22).
  **Açık kalanlar:** (1) `sure-asildi` yerelde üretilemedi; oturum sonu düzeltmesinin koşucudaki etkisi ara gönderimde
  okunur ve bu karta eklenir (K-Y9-4, K-Y9-22). (2) P1'in yük koşusundaki hedef dışı iki düşüşün (tur 14, tur 20) nedeni
  kanıtlanmadı. (3) İşçinin AT-5 koşusunun 825 sn sürmesinin nedeni ölçülmedi. **Y9-2 girdileri:** K-Y9-15'in ürün
  davranışı seçenekleriyle yeniden sorulur; ağır yükte istemci aracının yerel bağlantısının zaman aşımı
  (`PGCONNECT_TIMEOUT`) seçenekleriyle sorulur.
