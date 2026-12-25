# Y9-1c — Windows kapanışında temiz duruş (ek kart; K-9 bulgusu)

> **DURUM: ONAYLI (2026-12-25; kullanıcı: "Hepsi (a), onaylıyorum" — K-Y9-36 … K-Y9-39 hepsinde (a); lider kararları
> K-Y9-40 … K-Y9-45 itirazsız).** Kullanıcı isteği 2026-12-25: "önce K-9 zayıflığını düzeltelim". Y9-1b kartının lider
> adımı 8 (yayım) bu kart kapanana dek bekler. Sonraki karar numarası K-Y9-47.

**Amaç:** bilgisayar kapatılırken veritabanının temiz kapanmasını bozan yarışı önce sanal makinede yeniden üretmek
(kırmızı görülür), sonra kapatmak; kalan riski ölçüp belgeye yazmak.

**Etki (bugün):** veri kaybı yok. Kapanış temiz bitmezse sonraki açılış PostgreSQL'in kurtarmasıyla ve yaklaşık 9
saniyede olur (sınır 5 saniye); kabul turunda K-9 seyrek düşer.

## Kanıt (lider ölçümü, 2026-12-25, HEAD `911be7e3`)

1. **Düşüş.** Tam kabul turunda (taslak 0.9.2 kurucusu) K-9'un "kapat" yarısı kaldı: `kapat-temiz-durus
   kumeDurumu="in production"`, `kapat-kurtarmasiz-acildi kurtarma=1`, `kapat-acilis-suresi-ms sureMs=8925`. Aynı gün
   yeniden koşuda geçti (kod ve kurucu aynı). Kayıt: Y9-1b kartının "Koşu kaydı".
2. **PostgreSQL günlüğü (düşen koşu, saatler UTC).** `06:07:38.956 received fast shutdown request` → `06:07:38.963
   aborting any active transactions` → `06:07:39.144` altı bağlantı `terminating connection due to administrator
   command` → `06:07:39.160 server process (PID 9904) was terminated by exception 0xC000026B` → `terminating any other
   active server processes` → `abnormal database system shutdown`. Sonraki açılış: `database system was not properly
   shut down; automatic recovery in progress`; "was interrupted" satırı ile bu satır arasında 3,6 saniye geçti
   (kurtarmanın maliyeti), yeniden oynatılan kayıt yaklaşık 1 kB.
3. **Geçen koşularla fark.** Geçen "kapat" yarısında altı bağlantı kesilir ve yedinci süreç yoktur; "aborting" ile
   bağlantıların kesilmesi arası 0 – 1 ms'dir. Düşen koşuda yedinci bir süreç (9904) vardır ve bu aralık 181 ms'dir.
4. **Yardımcı süreç işini yaptı.** `nobetci.log`: `soru` 06:07:38.941, `boru-yazildi ms=0`, `pid-kalkti ms=272`.
   Kaynak `apps/desktop/nobetci/ilkadim-nobetci.cs` (`OturumSonu`): Windows oturum sonunu sorduğunda PostgreSQL'e hızlı
   kapanış işaretini yollar ve `postmaster.pid` kalkana dek (en çok 4 sn) yanıtı tutar. Başka hiçbir sürece dokunmaz:
   o sırada PostgREST ve ana süreç çalışmaya ve bağlantı açmaya devam eder.
5. **Bağlantı açanlar.** PostgREST (`apps/desktop/src/cekirdek/surec/postgrest.ts`: `PGRST_DB_POOL` 10; süreç numarası
   `<çalışma dizini>\postgrest.pid` dosyasında) ve ana sürecin `psql` çağrıları (yedek yöneticisi ve zamanlayıcı 15
   dakikada bir, oturum sahibi sorgusu, dosya kaydı, göç). PostgreSQL her yeni bağlantı için yeni bir alt süreç başlatır.
6. **Geçmiş.** Belgelerde ve saklanan 39 PostgreSQL günlüğünde `0xC000026B` daha önce hiç geçmiyor; kapanış sırasında
   reddedilmiş bağlantı satırı (`the database system is shutting down`) da yok.
7. **Y9-1b ile ilişkisi yok.** 0.9.1 ile 0.9.2 arasında ürün kaynağında yalnız `erisim.ts` ve `depo.ts` değişti
   (güncelleme adresi). Aynı kapanış kodu yayımdaki 0.9.1'dedir.

## Kök neden

**Kanıtlanan zincir:** hızlı kapanış sürerken bir PostgreSQL alt süreci `0xC000026B` ile öldü; PostgreSQL olağan dışı
biten her alt süreci çökme sayar, öbür süreçleri sonlandırır ve kapanış denetim noktasını yazmadan çıkar.

**Liderin bilgisi (bu kartın Evre A'sında ölçülür):** `0xC000026B`, Windows'un "oturum kapanırken başlatılan süreç
açılamadı" kodudur. Yani oturum sonu başladıktan sonra başlayan her yeni PostgreSQL alt süreci böyle ölür; yeni alt
süreci de yeni bir bağlantı doğurur.

**Kanıtlanamayan:** 9904 numaralı sürecin bağlantısını kimin açtığı (PostgREST mi, ana sürecin `psql` çağrısı mı) ve
sürecin yardımcıya soru gelmeden önce mi sonra mı başladığı. Düşen koşunun günlüğü yeniden koşuda üzerine yazıldı,
PostgREST günlüğü toplanmamıştı. 181 ms'lik gecikme, sürecin kapanış işaretinden hemen önce başlamış olabileceğini
düşündürür (liderin yorumu).

**Sonuç:** kapanış süresince (0,15 – 1,3 sn) açılan her bağlantı temiz duruşu bozabilir. En çok bağlantı açan PostgREST'tir.

## Kullanıcı kararları (öneri hep (a))

- **K-Y9-36 — Yol.** (a) Önce yeniden üretme senaryosu (kırmızı görülür), sonra düzeltme: yardımcı süreç, PostgreSQL'e
  kapanış işaretini yollamadan önce PostgREST'i durdurur. (b) Yalnız yeniden üretme senaryosu; düzeltme kararı ölçümden
  sonra verilir. (c) Düzeltme yapılmaz; bulgu belgeye yazılır, 0.9.2 yayımlanır.
- **K-Y9-37 — Sürüm.** (a) Düzeltme 0.9.3 olur; taslak 0.9.2 yayımlanmadan silinir; Y9-1b'nin yayım ölçümü (lider
  adımları 8 ve 9) 0.9.3 ile yapılır. (b) 0.9.2 şimdi yayımlanır, düzeltme ardından 0.9.3 olarak çıkar.
- **K-Y9-38 — Kalan risk.** Düzeltme şu iki yolu kapatmaz: oturum sonu başladıktan sonra, yardımcıya soru gelmeden
  önceki birkaç milisaniyede açılan bağlantı; ana sürecin kendi seyrek `psql` çağrıları. İkisinde de sonuç veri kaybı
  değil, yavaş açılıştır. (a) Kabul edilir, belgeye yazılır; yeniden görülürse ayrı kart. (b) Kabul edilmez: bu kart
  kapandıktan sonra daha derin bir çözüm ayrı kartla araştırılır (veritabanı süreçlerinin oturum sonundan etkilenmeyecek
  biçimde başlatılması; deneysel).
- **K-Y9-39 — Taslak 0.9.2'yi kim siler** (K-Y9-37 (a) ise). (a) Sen silersin; adımları o gün tam yollarıyla yazarım.
  (b) Onayınla lider `gh` ile siler.
- **K-Y9-46 — Kırmızı ölçümden sonra yol (2026-12-25; kullanıcı: "Ölçütü sıkılaştırıp düzelt, onaylıyorum" — (a)).**
  İlk kırmızı ölçümde K-25 beş temiz duruş verdi, çökme kodu yalnız tur 1'de ve zararsız sonuçla görüldü ("Koşu kaydı").
  (a) K-25'te `tur<i>-cokme-kodu` bilgi olmaktan çıkar, ölçüt olur: "kapanışta hiçbir alt süreç `0xC000026B` ile
  ölmez". Düzeltme (P2) aynen yapılır; sürüm 0.9.3. Sınırı: K-9'daki düşüşün tekrarlanmayacağını kanıtlamaz, riski
  daraltır (K-Y9-38). (b) Düzeltmeden vazgeçilir. (c) Derin çözüm ayrı kartla araştırılır. Bu kararla aşağıdaki P1-3,
  K-Y9-43 ve lider adımı 4 çökme kodu ölçütüyle okunur.

## Lider kararları (itiraz yoksa bağlayıcı)

- **K-Y9-40 — Yeniden üretme senaryosu turun dışındadır.** Adı K-25; K-24 gibi yalnız adıyla koşar, `hepsi` 23 senaryo
  kalır (tur süresi değişmez).
- **K-Y9-41 — Paketler art arda koşar.** P2, P1'in senaryosu eski kurucuyla kırmızı görülmeden açılmaz. Kırmızı
  görülmezse lider durur ve sana döner (varsayım doğrulanmamıştır).
- **K-Y9-42 — Yardımcı yalnız `postgrest.exe` adlı süreci sonlandırır.** Dosyadaki numara başka bir programa aitse
  (numara yeniden kullanılmışsa) dokunmaz. Yardımcı yine ağa, kayıt defterine dokunmaz ve süreç başlatmaz.
- **K-Y9-43 — Kabul ölçütü sayıyla yazılır.** Düzeltmeden sonra K-25 on turda on temiz duruş verir; bir tur bile düşerse
  lider durur ve kanıtıyla sana döner. (K-Y9-46: on turda `cokme-kodu` da on kez geçer.)
- **K-Y9-44 — Düşen senaryonun kanıtı korunur.** K-25 her turun PostgreSQL ve yardımcı günlüğünü tur numarasıyla ayrı
  dosyaya yazar (Y9-1b dersi).
- **K-Y9-45 — İki işçi de Opus 5.6, efor `high`** (hata düzeltme ve sanal makine betiği; kenar durumu çok).

## Paketler

Dosyalar çakışmaz; P2, P1 kabulünden ve kırmızı ölçümden sonra açılır.

### P1 — Yeniden üretme senaryosu K-25 (işçi: Opus 5.6, efor `high`)

**Dosyalar:** `apps/desktop/arac/vm/vm-kabul.ps1`, `apps/desktop/arac/vm/misafir-senaryo.ps1` (yalnız gerekirse),
`apps/desktop/tests/vm-betik-bekcisi.test.ts`.

**İş:** `vm-kabul.ps1 -Senaryo K-25 [-Tur <n>]` (varsayılan 5; 1 … 20; başka değer makineye dokunmadan
`KABUL_HATA k25-parametreleri` ile durur). K-25 `hepsi` listesinde yoktur. Akış: kurulum ve ilk açılış bir kez; sonra
her turda program açık ve kilit açıkken etkileşimli oturumda bir istek yükü görevi başlar (PostgREST'e, kimliksiz,
veritabanına giden bir isteği en çok 50 ms arayla yineleyen döngü; PostgREST'in kapısı misafirde ölçülür, sabit
yazılmaz), yükün yanıt aldığı görülür, `shutdown.exe /s /t 0` tetiklenir, makine kapanınca yeniden başlatılır, program
açılmadan önce duruş okunur (`Durus-Oku`), sonra program açılır ve kurtarma okunur (`Kurtarmasiz-Oku`). Tur başına
ölçümler: `tur<i>-yuk-ulasti` (kapanıştan önce en az bir HTTP yanıtı), `tur<i>-temiz-durus`, `tur<i>-nobetci-kaydi`,
`tur<i>-kurtarmasiz-acildi`; bilgi olarak `tur<i>-cokme-kodu` (o turun PostgreSQL günlüğünde `0xC000026B` sayısı).
Her turun PostgreSQL günlüğü ve `nobetci.log` dosyası `K-25-tur<i>-pg.log` ve `K-25-tur<i>-nobetci.log` adıyla sonuç
klasörüne yazılır. Süre sınırı 60 dakika. Mevcut işlevler kullanılır (`Gorev-Kos`, `Kapanis-Tetikle`, `Durus-Oku`,
`Kurtarmasiz-Oku`, `Kilit-Ac`); sürücüye yeni ekran öğretilmez. Betiklerin üslubu korunur (ASCII, İngilizce açıklama).

| No | Kabul ölçütü | Komut ve beklenen |
|---|---|---|
| P1-1 | Bekçi | `apps/desktop` içinde `npx vitest run tests/vm-betik-bekcisi.test.ts` geçer. Yeni iddialar: K-25 `hepsi` listesinde yok; yalnız adıyla ve `-Tur` ile çağrılır; geçersiz `-Tur` makineye dokunmadan durur; süre sınırı 60 dakika; tur günlükleri tur numarasıyla yazılır. Yirmi üç senaryo iddiası değişmez. |
| P1-2 | Tür denetimi | `npm run typecheck` çıkış 0. |
| P1-3 | Kırmızı (lider, sanal makine, 0.9.2 kurucusuyla) | `vm-kabul.ps1 -Senaryo K-25 -Tur 5` → her turda `yuk-ulasti` geçer; en az bir turda `temiz-durus` kalır (`kumeDurumu="in production"`) ve o turun `K-25-tur<i>-pg.log` dosyasında `0xC000026B` geçer. Bitişte `durum=Off kontrolNoktalari=temiz`. **K-Y9-46 ile değişti:** kırmızı, en az bir turda `cokme-kodu` ölçütünün kalmasıdır (o turun günlüğünde `0xC000026B`); `temiz-durus` kalması aranmaz. |
| P1-4 | Çökme kodu ölçüttür (K-Y9-46) | `tur<i>-cokme-kodu` yalnız sayı 0 iken geçer; bekçi testinin sahte misafirli akışında çökme kodlu tur `kaldi`, kodsuz tur `gecti` verir. `npx vitest run tests/vm-betik-bekcisi.test.ts` geçer. |

### P2 — Düzeltme ve sürüm 0.9.3 (işçi: Opus 5.6, efor `high`; P1-3 kırmızı görüldükten sonra)

**Dosyalar:** `apps/desktop/nobetci/ilkadim-nobetci.cs`, `apps/desktop/src/cekirdek/surec/nobetci.ts`,
`apps/desktop/src/cekirdek/surec/postgrest.ts` (yalnız süreç numarası dosyasının yolunu tek yerden vermek için),
`apps/desktop/tests/nobetci-program.test.ts`, `apps/desktop/tests/surec-nobetci.test.ts`, `apps/desktop/src/ana/giris.ts`
(yalnız dosya başındaki kapanış açıklaması), `apps/desktop/package.json`, `apps/desktop/package-lock.json`,
`apps/desktop/surum-notlari.md`, `apps/desktop/README.md`, `teknik-mimari.md` (yalnız §21'de yardımcıyı ve
`nobetci.log` olaylarını anlatan yerler).

**Arayüz:** komut satırı `ilkadim-nobetci.exe <ustPid> <kumeDizini> <gunlukDosyasi> <postgrestPidDosyasi>`; argüman
sayısı dört değilse çıkış 2. Oturum sonu sorusunda, kapanış işaretinden ÖNCE: dosyadaki numara okunur; süreç canlıysa
ve adı `postgrest.exe` ise sonlandırılır ve çıkışı en çok 500 ms beklenir. Günlük olayları (biri yazılır):
`postgrest-durdu ms=<n>` · `postgrest-yok` (dosya ya da süreç yok) · `postgrest-baska` (numara başka programın) ·
`postgrest-hatasi kod=<n>`. Hiçbiri akışı durdurmaz; ardından bugünkü akış aynen sürer (`boru-yazildi` …
`pid-kalkti`). Sarmalayıcı (`nobetciBaslat`) dördüncü argümanı verir; yol PostgREST sarmalayıcısıyla aynı tanımdan gelir.

**Sıra:** önce testler yazılır ve kırmızı görülür, sonra kaynak değişir. Sürüm `npm version 0.9.3
--no-git-tag-version` ile yükseltilir (kilit dosyasını npm yazar; bağımlılık kurulmaz). Sürüm notuna tek satır eklenir.
İşçi `npm run nobetci-derle` koşabilir.

| No | Kabul ölçütü | Komut ve beklenen |
|---|---|---|
| P2-1 | Derleme | `npm run nobetci-derle` → son satır `NOBETCI_OK bayt=<n>`. |
| P2-2 | Yardımcı PostgREST'i önce durdurur | `npx vitest run tests/nobetci-program.test.ts` geçer. Yeni iddialar: soru geldiğinde `postgrest.exe` adlı sahte süreç en çok 1 sn içinde yok; günlükte sıra `soru` → `postgrest-durdu` → `boru-yazildi`. |
| P2-3 | Kenarlar | Aynı dosyada: numara başka adlı bir sürece aitse süreç yaşar ve `postgrest-baska` yazılır; dosya yoksa `postgrest-yok` yazılır ve kapanış işareti yine gider; argüman sayısı üçse çıkış 2. |
| P2-4 | Sarmalayıcı | `npx vitest run tests/surec-nobetci.test.ts` geçer; yardımcı dört argümanla başlar, dördüncüsü PostgREST'in yazdığı dosyanın yoludur. |
| P2-5 | Sürüm | `package.json` ve kilit dosyası 0.9.3; `npx vitest run tests/yayim-bekcisi.test.ts` geçer. |
| P2-6 | Tür ve biçim | `npm run typecheck` ve `npm run lint` çıkış 0. |
| P2-7 | Belgeler | `teknik-mimari.md` §21 ve `apps/desktop/README.md` yeni komut satırını, dört günlük olayını, K-25'i (turun dışında, yalnız adıyla) ve K-Y9-38'in kalan riskini yazar; depo kökünden `node .claude/araclar/satir-atif-tara.js --belgeler --ozet` işaretsiz 0. |

## Lider adımları (sıra bağlayıcı)

1. **P1 denetimi:** `git diff` okunur; P1-1, P1-2 lider eliyle ölçülür.
2. **Kırmızı ölçüm (P1-3):** sanal makine; yaklaşık 15 dakika; başlamadan haber verilir; boş bellek en az 11 GB
   (esnetilmez); 22:45 – 00:00 arasında başlatılmaz. Kırmızı görülmezse lider durur.
3. **P2 denetimi:** P2-1 … P2-7.
4. **Yeşil ölçüm (yerel 0.9.3 kurucusuyla):** `apps/web` içinde `npm run build`; `apps/desktop` içinde `npm run derle`,
   `npm run paket-hazirla`, `npm run paket` (kurucu bu bilgisayarda çalıştırılmaz). Sonra `-Senaryo K-25 -Tur 10`
   (yaklaşık 25 dakika). Beklenen: on turda `temiz-durus` on kez geçer, her turun yardımcı günlüğünde `postgrest-durdu`
   var, `cokme-kodu` toplamı 0. Ardından `-Senaryo K-9` geçer.
5. **Tam kapılar (işçiler boştayken, pencere testleri 23:00'ten önce):** `apps/web` — `npx tsc --noEmit`, `npm run lint`,
   `npx vitest run`, `npm run build`. `apps/desktop` — `npm run typecheck`, `npm run lint`, `npx vitest run`,
   `npm run e2e`, `npm run duman` (`ILKADIM_VERI` verilir). Sonra `graphify update .`.
6. **Commit** (onayınla, tek commit) → **`dev` gönderimi** (ayrı onayınla; önce `git log --format=%ae origin/dev..dev`
   okunur) → `ci` okunur.
7. **Taslak 0.9.2 silinir** (K-Y9-39) → **`deneme-0.9.3` etiketi** (ayrı onayınla) → `yayim` koşusu okunur; beklenen
   son satır `YAYIM_OK surum=0.9.3 taslak=true varlik=3`.
8. **Taslağın kurucusuyla tam kabul turu** (23 senaryo, yaklaşık 130 dakika, en az 11 GB) ve `-Senaryo K-25 -Tur 5`.
   Beklenen: hepsi geçer, `durum=Off kontrolNoktalari=temiz`.
9. **Y9-1b kartına dönülür:** lider adımları 8 … 11, sürüm 0.9.3 ile (yayım düğmesine yalnız sen basarsın).
10. **Kapanış belgeleri (lider):** `CLAUDE.md` (K-25'in turun dışında koştuğu; düşen senaryonun kanıtının yeniden
    koşudan önce kopyalanması), `teknik-mimari.md` §19 satırı, aşama planına ek kart satırı, bu kartın koşu kaydı, hafıza.
    Onayınla commit.

## Gözden geçirme odağı

1. Yardımcı yanlış süreci sonlandırmamalı: numara yeniden kullanılmışsa ad denetimi korur (P2-3).
2. Yardımcının yeni işi kapanışı geciktirmemeli: PostgREST beklemesi en çok 500 ms, toplam bekleme sınırı (4 sn) aynı.
3. Oturum sonu iptal edilirse program zaten kapanır (`giris.ts`); PostgREST'in erken durması yeni bir durum doğurmaz.
4. Program olağan yoldan kapanırken (çarpı, "Çıkış") yardımcı devreye girmez; o yol değişmez (K-1 … K-23 ölçer).
5. K-25'in yükü gerçekten veritabanına gitmeli: yük PostgREST'in yalnız kendi belleğinden yanıtladığı bir adrese
   giderse senaryo hiçbir şey ölçmez. P1-3'ün kırmızısı bunun kanıtıdır.

## Geri dönüş

Commit geri alınır (`git revert`); yardımcı üç argümanlı hâline döner. Yayımlanmış sürüm geri alınamaz: 0.9.3
yayımlandıktan sonra bir kusur çıkarsa düzeltme 0.9.4 olarak çıkar.

## Kapsam dışı

- Veritabanı süreçlerinin oturum sonundan etkilenmeyecek biçimde başlatılması (K-Y9-38 (b)).
- Ana sürecin `psql` çağrılarının kapanış anında durdurulması.
- K-9'un ölçütlerinin gevşetilmesi (önerilmez).
- Y9-2'nin öbür girdileri (K-Y9-15, bağlantı zaman aşımı).

## Koşu kaydı

- **2026-12-25 — kart yazıldı ve onaylandı.** Kanıt ve kök neden yukarıda. Kullanıcı: "Hepsi (a), onaylıyorum".
- **2026-12-25 — P1 lider denetimi: P1-1 ve P1-2 KABUL (lider adımı 1).** İşçi Opus 5.6, efor `high` (`get_session` ile
  doğrulandı). Değişen dosyalar yalnız `arac/vm/vm-kabul.ps1` ve `tests/vm-betik-bekcisi.test.ts`
  (`misafir-senaryo.ps1` değişmedi). Lider ölçümü: `npx vitest run tests/vm-betik-bekcisi.test.ts` 166 / 166 (beş yeni
  iddia; işçi önce kırmızı gördüğünü bildirdi: 5 düşen / 161 geçen), `npm run typecheck` çıkış 0, test dosyasında
  `eslint` çıkış 0, betikte ASCII dışı satır 0 ve CR 0. Okunan tasarım: yük, Windows'un kendi `curl.exe`sinin tek ve
  uzun ömürlü sürecidir (saniyede 40 istek; kimliksiz `GET /organizations` — PostgreSQL'in `42501` hak hatasıyla 401
  döner, yani her istek bir veritabanı bağlantısı ister); PostgREST'in kapısı misafirde ölçülür; her turun iki günlüğü
  program yeniden açılmadan önce `K-25-tur<i>-pg.log` ve `K-25-tur<i>-nobetci.log` adıyla iner. İşçinin kart dışı üç
  seçimi (lider kabul etti): tur başına ek ölçüm `tur<i>-kilit-panel` (K-9'daki gibi geçme koşulu); `Acilis-Kaydi`
  son 5 yerine son 50 açılış kaydını okur (beşten fazla açılışta yanlış düşerdi; öbür senaryolarda sonuç aynı);
  parametrenin iç adı `K25Tur`, `-Tur` takma adıdır (var olan işlevlerin yerel `$Tur` değişkeniyle çakışmasın).
  İşçinin belirttiği belirsizlik: yük süreci oturum sonunda PostgreSQL durmadan önce sonlandırılırsa yarış oluşmayabilir.
- **2026-12-25 — kırmızı ölçüm (lider adımı 2): beklenen kırmızı GÖRÜLMEDİ; lider durdu (K-Y9-41).** `vm-kabul.ps1
  -Senaryo K-25 -Tur 5`, 0.9.2 kurucusu, 12:33 – 12:43 (boş bellek 12,3 GB; önce ve sonra `durum=Off
  kontrolNoktalari=temiz`; hata günlüğü 0 bayt). Sonuç `KABUL senaryo=K-25 sonuc=gecti sureSn=565`: beş turun beşinde
  `temiz-durus` ve `kurtarmasiz-acildi` geçti. Yük her turda ulaştı (`yanit=54 … 57 sonKod=401`). Kanıt dosyaları
  `.bin/vm/kanit/k25-0.9.2-2026-12-25/` altına kopyalandı.
  - **Yeni bulgu — çökme kodu yeniden üretildi, ama sonucu bu kez zararsız oldu.** Tur 1'de (`cokme-kodu` 1; öbür
    turlarda 0): `09:36:15.976 received fast shutdown request` → yedi bağlantı kesildi → `09:36:16.004 checkpoint
    starting: shutdown immediate` → `09:36:16.256 server process (PID 5224) was terminated by exception 0xC000026B` →
    `terminating any other active server processes` → `09:36:17.051 checkpoint complete` → `abnormal database system
    shutdown` → `database system is shut down`. Küme `shut down` durumunda kaldı ve sonraki açılış kurtarmasız oldu.
    Yani: kapanış sürerken PostgREST'in açtığı yeni bağlantı gerçekten `0xC000026B` ile ölen bir alt süreç doğuruyor
    (varsayımın ilk yarısı ÖLÇÜLDÜ); ama bu, kapanış denetim noktası başladıktan sonra olursa denetim noktası yine
    tamamlanıyor. Tur 1'de denetim noktası 1,05 sn sürdü (kurulumdan sonraki ilk kapanış, 1 588 sayfa); öbür turlarda
    25 – 110 ms sürdü ve o aralığa istek denk gelmedi.
  - **K-9'daki düşüşle fark.** Orada alt süreç, bağlantılar kesilmeden ve denetim noktası başlamadan ÖNCE öldü
    (`aborting any active transactions` ile bağlantıların kesilmesi arasında); denetim noktası hiç başlamadı. O dar
    aralığa (olağan koşuda 10 – 20 ms) yeni bir bağlantının düşmesi gerekir. Sürekli ve sıralı yük bunu üretmez: PostgREST
    açık bağlantısını yeniden kullanır, yeni bağlantıyı ancak eskiler kesildikten sonra açar.
  - **Sonuçlar.** (1) K-25 bugünkü ölçütleriyle K-9'un düşüşünü yeniden üretmiyor. (2) Düzeltmenin (yardımcı önce
    PostgREST'i durdurur) kapatacağı yol ölçüldü: kapanış başladıktan sonra PostgREST'in açtığı bağlantılar. (3) Soru
    gelmeden önce açılmış bir bağlantının alt süreci (K-Y9-38'in ilk maddesi) bu düzeltmeyle kapanmaz ve K-9'daki
    düşüşün bu yoldan gelmiş olması olasıdır (liderin yorumu; 181 ms gözlemi). (4) Denetim noktası sürerken ölen alt
    süreçte PostgreSQL öbür süreçlere "sonlan" işaretini yollar; denetim noktasının bu koşuda tamamlanması güvence
    değildir (liderin bilgisi, ölçülmedi). Kabul ölçütü değişeceği için kullanıcıya dönüldü.
- **2026-12-25 — K-Y9-46 = (a) (kullanıcı: "Ölçütü sıkılaştırıp düzelt, onaylıyorum").** Çökme kodu ölçüt oldu (P1-4);
  P1-3 ve K-Y9-43 buna göre okunur. Paket aynı işçiye geri gönderildi (birinci geri gönderim; dosya listesi aynı:
  `vm-kabul.ps1`, `vm-betik-bekcisi.test.ts`). Sıra: P1-4 denetimi → kırmızı ölçümün yinelenmesi (0.9.2 kurucusuyla; en
  az bir turda `cokme-kodu` kalır) → P2.
- **2026-12-25 — P1-4 lider denetimi: KABUL.** Değişen dosyalar yine yalnız `vm-kabul.ps1` ve
  `vm-betik-bekcisi.test.ts`. `Senaryo-K25` içinde `tur<i>-cokme-kodu` artık `$cokme -eq 0` iken geçer (beklenen metin
  `0xC000026B sayisi 0`); açıklamalar yeni kurala göre. Lider ölçümü: bekçi 166 / 166, `npm run typecheck` çıkış 0,
  betikte ASCII dışı satır 0 ve CR 0. İşçi önce kırmızıyı bildirdi (1 düşen / 165 geçen: beklenen `tur1-cokme-kodu:
  kaldi`).
- **2026-12-25 — kırmızı ölçüm yinelendi: KIRMIZI GÖRÜLDÜ (lider adımı 2 kapandı; P1-3 karşılandı).** `vm-kabul.ps1
  -Senaryo K-25 -Tur 5`, 0.9.2 kurucusu, 13:40 – 13:49 (boş bellek 13,6 GB; önce ve sonra `durum=Off
  kontrolNoktalari=temiz`; hata günlüğü 0 bayt). Sonuç `KABUL senaryo=K-25 sonuc=kaldi sureSn=561`: `tur1-cokme-kodu`
  kaldı (ölçülen 1), öbür dört turda 0. Yük her turda ulaştı (`yanit=49 … 56 sonKod=401`); beş turda `temiz-durus` ve
  `kurtarmasiz-acildi` geçti. Tur 1 günlüğü: `10:42:48.760 received fast shutdown request` → `10:42:48.790 checkpoint
  starting: shutdown immediate` → `10:42:49.035 server process (PID 3328) was terminated by exception 0xC000026B` →
  `terminating any other active server processes` → `checkpoint complete` (toplam 1,0 sn) → `abnormal database system
  shutdown`. İki koşunun ikisinde de çökme kodu tur 1'de çıktı: kurulumdan sonraki ilk kapanışın denetim noktası
  yaklaşık 1 sn sürer (1 588 sayfa), yük o aralıkta yeni bağlantı açtırır. Kanıt
  `.bin/vm/kanit/k25-0.9.2-kirmizi2-2026-12-25/`. Sıradaki: P2 işçisi.
- **2026-12-25 — P2 işçisi açıldı** (kullanıcı: "Aç"; Opus 5.6, efor `high`). Brief kartın P2 bölümüyle aynı dosya
  listesini ve P2-1 … P2-7 ölçütlerini taşır.
- **2026-12-25 — P2 lider denetimi: P2-1 … P2-7 KABUL (lider adımı 3).** İşçi Opus 5.6, efor `high` (`get_session` ile
  doğrulandı). Değişen dosyalar kartın P2 listesiyle aynı (on bir dosya; `git diff --name-only`). Lider ölçümü:
  `npm run nobetci-derle` → `NOBETCI_OK bayt=10240`; `npx vitest run tests/nobetci-program.test.ts
  tests/surec-nobetci.test.ts tests/yayim-bekcisi.test.ts tests/surec-postgrest.test.ts` 4 dosya / 109 test geçti;
  `npm run typecheck` ve `npm run lint` çıkış 0; satır atıf aracı `isaretsiz: 0`; sürüm `0.9.3` (`package.json`,
  `package-lock.json`). Okunan tasarım: `PostgrestDurdur` süreç numarasını `postgrest.pid`den okur, tek tutamaçla adı
  denetler (`\postgrest.exe` ile bitmeli) ve sonlandırır, çıkışı en çok 500 ms bekler; her sonuç günlüğe yazılır ve
  PostgreSQL'e işaret her durumda yollanır; 4 sn'lik toplam sınır bu adımı da kapsar. Küme çalışmıyorsa PostgREST'e
  dokunulmaz (işçinin seçimi; testle sabit). Yol tek yerden gelir: `postgrest.ts` `postgrestPidDosyasi`. İşçi önce
  kırmızıyı bildirdi (eski yardımcıyla `nobetci-program` 8 düşen; argüman sayısı düzeltilince yalnız yeni sıra iddiası
  düşen). İşçinin notu: `boru-yazildi ms` ve `pid-kalkti ms` artık PostgREST adımını da içerir. `README.md`ye K-25
  senaryosunun tanımı da yazıldı (dosya P2 listesinde).
- **2026-12-25 — yeşil ölçüm, K-25 (lider adımı 4, ilk yarı): GEÇTİ.** Kurucu: `apps/web` `npm run build`, `apps/desktop`
  `npm run derle`, `npm run paket-hazirla`, `npm run paket` hepsi çıkış 0 → `.bin/paket/IlkAdim-Kurulum-0.9.3.exe`
  (159 918 841 bayt; bu bilgisayarda çalıştırılmadı). `vm-kabul.ps1 -Senaryo K-25 -Tur 10`, 14:11 – 14:28 (boş bellek
  15,9 GB; önce ve sonra `durum=Off kontrolNoktalari=temiz`; hata günlüğü 0 bayt): `KABUL senaryo=K-25 sonuc=gecti
  sureSn=974`, 60 ölçümün 60'ı geçti. On turda `temiz-durus` on kez (`kumeDurumu="shut down"`), `cokme-kodu` on kez 0,
  `kurtarmasiz-acildi` on kez (`kurtarma=0`; açılış 2,6 – 4,2 sn), yük on kez ulaştı (`yanit=54 … 58 sonKod=401`). Her
  turun `nobetci.log` kaydında `postgrest-durdu ms=7 … 17`, ardından `boru-yazildi ms=11 … 22` ve `pid-kalkti`
  (tur 1'de 1 228 ms: kurulumdan sonraki ilk kapanışın uzun denetim noktası — 0.9.2'de çökme kodunun çıktığı tur; öbür
  turlarda 78 – 154 ms). K-Y9-43 karşılandı. Kanıt `.bin/vm/kanit/k25-0.9.3-yesil-2026-12-25/`.
- **2026-12-25 — yeşil ölçüm, K-9 (lider adımı 4, ikinci yarı): KALDI — açılış süresinden; geçerli ölçüm yok, lider
  durdu.** `vm-kabul.ps1 -Senaryo K-9`, 0.9.3 kurucusu, 14:28 – 14:34: `KABUL senaryo=K-9 sonuc=kaldi sureSn=362`. On
  ölçümün dokuzu geçti; kalan `yeniden-acilis-suresi-ms` (`sureMs=7283`, sınır 5 000). Düzeltmenin hedefi iki yarıda da
  geçti: `temiz-durus` (`kumeDurumu="shut down"`), `nobetci-kaydi` (`postgrest-durdu` var), `kurtarmasiz-acildi`
  (`kurtarma=0`); `kapat-acilis-suresi-ms` 4 894 ile geçti. Yavaş açılışın dökümü (`K-9-ilkadim.log`, UTC):
  `arka-uc-basliyor` 11:32:41.742 → `nobetci-basladi` 11:32:42.787 (1 045 ms; öbür açılışta 216 ms) → `disk-sifreleme
  sureMs=3773` (öbür koşularda 1 500 – 2 000) → PostgreSQL 11:32:45.936'da başladı, 11:32:46.189'da hazır (kurtarmasız) →
  `arka-uc-hazir` 11:32:49.025. Yani yavaşlık veritabanı başlamadan önce, süreç başlatan adımlardadır; kapanış kodu bu
  yolda çalışmaz. **Olası neden (kanıt örtüşme düzeyinde):** aynı dakikalarda geliştirme bilgisayarında dört `java`
  süreci başladı (14:32:52, 14:33:21, 14:34:30, 14:35:39; toplam yaklaşık 4,9 GB) — süre ölçen senaryo yük altında
  koştu. Karşılaştırma: K-25'in yirmi bir açılışında (0.9.2 ve 0.9.3) kurulumdan sonraki açılışlar 2,6 – 4,2 sn; ilk
  tam turdaki K-9 `yeniden` açılışı 4 132 ms. Kanıt `.bin/vm/kanit/k9-0.9.3-kaldi-2026-12-25/`.
  - **Liderin hatası:** ikinci K-9 ölçümü, boş bellek okunup beklenmeden aynı komutta başlatıldı (14:36; boş bellek
    8,8 GB, kural 11 GB). Sanal makine hiç başlayamadı (`Sistemde … başlatmaya yetecek bellek yok`; `sureSn=15`); ölçüm
    değildir. Makine `durum=Off kontrolNoktalari=temiz`. Ders: bellek ölçümü ile başlatma ayrı komutlarda yapılır;
    değer okunmadan tur başlatılmaz.
  - Sıradaki: bilgisayar boşken (kullanıcı "hazır" deyince) K-9 yeniden ölçülür. Açık soru (Y9-2 girdisi olabilir):
    K-9'un 5 sn'lik açılış sınırı, yeniden başlatmadan hemen sonraki açılışta 4,1 – 4,9 sn ölçülüyor; pay dardır.
- **2026-12-25 — yeşil ölçüm, K-9 yeniden (lider adımı 4, ikinci yarı): GEÇTİ.** Kullanıcı "Sen kapat ve çalışmaya başla"
  dedi: lider boşta duran iki `java` sürecini (Gradle ve Kotlin derleme yardımcıları; derleme sürmüyordu, işlemci
  kullanımı 0) kapattı. Bellek ve yük AYRI komutlarda ölçüldü: boş bellek 14,0 GB, işlemci yükü yüzde 2 – 14, makine
  `durum=Off kontrolNoktalari=temiz`. `vm-kabul.ps1 -Senaryo K-9`, 0.9.3 kurucusu, 17:28 – 17:33:
  `KABUL senaryo=K-9 sonuc=gecti sureSn=285`, on ölçümün onu geçti. İki yarıda `temiz-durus` (`kumeDurumu="shut down"`),
  `nobetci-kaydi` (`postgrest-durdu ms=15` ve `ms=6`, ardından `boru-yazildi`, `pid-kalkti` 1 349 ms ve 193 ms),
  `kurtarmasiz-acildi` (`kurtarma=0`); açılış süreleri `yeniden` 3 771 ms, `kapat` 4 549 ms (sınır 5 000).
  PostgreSQL günlüğünde `0xC000026B` sayısı 0. Hata günlüğü 0 bayt; koşudan sonra makine `Off` / `temiz`. Kanıt
  `.bin/vm/kanit/k9-0.9.3-yesil-2026-12-25/`. Lider adımı 4 kapandı. Önceki düşüşün (7 283 ms) yük altında ölçüldüğü
  görüşü bu koşuyla güçlendi; açılış sınırının payı yine dardır (4 549 ms) — Y9-2 girdisi olarak durur.
- **2026-12-25 — tam kapılar (lider adımı 5): yeşil; pencere testlerinde bir zamanlamaya bağlı düşüş, yeniden ölçümde
  geçti.** İşçiler boşta, sırayla koşuldu (17:35 – 18:51). `apps/web`: `npx tsc --noEmit` 0, `npm run lint` 0,
  `npx vitest run` 412 dosya / 7 524 test, `npm run build` 0. `apps/desktop`: `npm run typecheck` 0, `npm run lint` 0,
  `npx vitest run` 108 dosya / 2 182 test (yerel taban artık budur), `npm run duman` `DUMAN_OK` (boş geçici
  `ILKADIM_VERI`). `npm run e2e` (17:56 – 18:38): 199 geçti, 1 düştü, 1 koşmadı. Düşen `GP-10` (geri yükleme sürerken
  oturum sonu: beş saniye içinde çıkış beklenir, çıkış gelmedi); koşmayan `GP-11` aynı dosyada sıradaki testtir.
  Teşhis: bu yol ana süreçtedir (`query-session-end` → `app.quit()`), yardımcı süreç bu testte tetiklenmez; P2'nin
  `src/ana/giris.ts` değişikliği yalnız yorumdur, `nobetci.ts` ve `postgrest.ts` değişikliği yalnız yol işlevidir
  (`git diff` ile okundu). Yeniden ölçüm: `GP-10` tek başına üç kez geçti (kapanış 94, 176, 95 ms); `GP-11` tek başına
  koşamaz (önceki testlerin veri köklerini kullanır — ayrı koşumdaki `Process failed to launch` ölçüm değildir);
  `tests/e2e/geri-yukleme.spec.ts` dosyasının tamamı yeniden koşuldu: 12 / 12 (`GP-10` kapanış 89 ms). Düşüşün nedeni
  bulunamadı (deneme verisi koşu sonunda silindiği için günlüğü yok); zamanlamaya bağlı sayılır ve Y9-2 girdisidir:
  `GP-10` düşerse veri kökü günlüğü saklanmalı. Pencere testlerinin 201'i de bu koşuda en az bir kez geçti; tek seferde
  201 / 201 ölçülmedi.
