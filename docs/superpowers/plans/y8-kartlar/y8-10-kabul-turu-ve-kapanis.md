# Y8-10 — Kabul turu ve Y8 kapanışı

> **DURUM:** ONAYLANDI 2026-12-22 — kullanıcı kartı beş kararda (a) seçenekleriyle onayladı ("Onaylıyorum"). K-Y8-45 (a),
> K-Y8-46 (a), K-Y8-47 (a), K-Y8-48 (a), K-Y8-49 (a) bağlayıcıdır. Dışa dönük her adım (commit, gönderim, etiket, indirme,
> dağıtım deposuna yazım) yine ayrı onay ister.

**Goal:** Y8'de yazılan her şey (kurucu, yedek, geri yükleme, güncelleme, kaldırma, disk şifrelemesi kilidi) gerçek kurucuyla
sanal makinede baştan sona ölçülür; güncelleme bir kez gerçek GitHub adresinden kanıtlanır; rehberlerin adımları gerçek
pencerede sınanır; Y8 kapanır.

**Architecture:** Ürün kodu değişmez. Değişen yalnız araçlardır: deneme kurucuları üreten yeni araç (`apps/desktop/arac`),
sanal makine betikleri ve adım dosyaları (`apps/desktop/arac/vm`), onların bekçi testleri. İş üç evrede yürür: Evre A yeni
senaryoların ilk yarısı ve deneme kurucuları, Evre B kalan senaryolar, Evre C aday sürüm, tam tur, gerçek adresten güncelleme,
ev provası ve kapanış belgeleri. Sanal makineyi yalnız lider koşar; işçi betiği yazar, lider ölçer, kalan senaryo aynı oturuma
geri gider.

**Tech Stack:** PowerShell 5.1 (Hyper-V, UI Automation), TypeScript (Node 24 tür silme), electron-builder, vitest, `gh`.

**Spec:** `docs/superpowers/plans/2026-12-16-y8-dagitim-ve-veri-guvenligi-plani.md` (Y8-10 satırı, "Y8-10 sanal makine
senaryoları", "Y8 kapanışı", Review Focus 3 ve 5, "Silme listesi", "🔒 Kullanıcı adımları" 4 ve 5, K-Y8-4, K-Y8-12, K-Y8-13) ·
tasarım `docs/superpowers/specs/2026-11-08-yerel-windows-gecisi-design.md` (teslim kapısı, madde 1, 3, 4, 5) · önceki
kartların "Y8-10'a devir" maddeleri (Y8-2 … Y8-9).

## Global Constraints

Aşama planının "Global Constraints" bölümü aynen geçerlidir. Bu karta özgü olanlar:

- **Paketlenmiş program ve kurucu bu bilgisayarda çalıştırılmaz.** Tek istisna K-Y8-4 (a) ev provasıdır: kullanıcı yapar,
  Claude oturumu kapalıyken. Lider ve işçi kurucuyu yalnız üretir (`npm run paket …`), açmaz.
- **Disk şifrelemesi komutu yalnız misafirin içinde koşar.** BitLocker'ı açan komut yalnız `misafir-senaryo.ps1` içinde ve
  `misafir-degil` korumasının ARKASINDA yazılır; ana makinede koşan hiçbir betikte (`vm-kabul.ps1`, `vm-kur.ps1`,
  `vm-ortak.ps1`, `vm-durum.ps1`, `vm-geri-al.ps1`) geçmez. Bekçi iddiasıyla kilitlenir.
- **Sanal makine koşusu liderin adımıdır:** bağımsız süreçte başlatılır, önce kullanıcıya haber verilir, boş bellek en az
  11 GB ölçülür, bitince `durum=Off kontrolNoktalari=temiz` doğrulanır; 22:45 – 00:00 arasında başlatılmaz; pencere testleriyle
  aynı anda koşulmaz. İşçi sanal makineyi, `npm run paket …` komutlarını ve tam `vitest`i KOŞMAZ.
- **Gerçek okul verisi hiçbir yerde açılmaz (K-YW-51).** Bütün ölçüm ve provalar uydurma veriyledir.
- **Depo herkese açıktır.** Karta, koşu kaydına, betiğe ve commit mesajına gizli değer, kişisel adres, gerçek kişi bilgisi
  girmez. Uygulama parolası yalnız adım dosyalarında yaşar (her koşuda üretilir), hiçbir çıktıya yazılmaz.
- **Dışa dönük her adım ayrı onay ister:** commit, `dev`e gönderim, `deneme-…` etiketi, CI kurucusunun indirilmesi, dağıtım
  deposuna yazım. "Publish release" düğmesine yalnız kullanıcı basar. `main` açılmaz.
- **Ürün kusuru bu kartta düzeltilmez.** Senaryo bir ürün kusuru bulursa lider durur, kanıtıyla kullanıcıya taşır; düzeltme
  ayrı kartla ve ayrı onayla yapılır. Senaryonun ya da aracın kendi hatası aynı işçiye geri gider (en çok iki geri gönderim).
- Yeni npm paketi ve `supabase/migrations/` altına yeni dosya YOK. Deneme migration'ları ürünün migration klasörüne girmez.
  Yoruma ve canlı belgeye satır numarası yazılmaz; karar adları tireli yazılır (`L-3`).

## Kanıt (lider ölçümleri, 2026-12-22)

| Olgu | Kaynak |
|---|---|
| Sürüm `0.9.0`; dağıtım deposunda taslak `v0.9.0` duruyor, programdan görünmez | `apps/desktop/package.json`; Y8-8 koşu kaydı |
| CI'nın 0.9.0 kurucusu yerelde duruyor: `.bin\paket\IlkAdim-Kurulum-0.9.0.exe` (159 916 142 bayt, 2026-12-21) | `ls .bin/paket` |
| Kabul turu 17 senaryo; senaryo sınırı 25 dakika, `hepsi` sınırı 180 dakika; ölçülen tam tur 83 – 85 dakika | `vm-kabul.ps1` `$SenaryoSiniriSn`, `$HepsiSiniriSn`; Y8-6 koşu kaydı |
| Her senaryo `temiz` kontrol noktasına dönerek başlar; bitişte kontrol noktası listesi denetlenir | `vm-kabul.ps1` (`Restore-VMSnapshot`, `Get-VMSnapshot`) |
| Sürücüde 20 işlem türü var; dosya seçme penceresi (`dosya-ac`, `dosya-kaydet`) zaten sürülüyor | `misafir-surucu.ps1` |
| Misafirden ana makineye dosya `dosya-oku` ile alınır, en çok 16 MiB; ana makineden misafire `Copy-VMFile` | `vm-kabul.ps1` `Ikili-Indir`, `$IkiliSiniriBayt` |
| Misafir betiği misafir olmayan makinede durur (`misafir-degil`) | `misafir-senaryo.ps1` `Misafir-Engeli-Hesapla` |
| Sanal makine Windows 11 Pro, 2. nesil, vTPM ve Secure Boot açık; hiçbir betikte BitLocker komutu yok | `vm-kur.ps1`, `autounattend.sablon.xml`; `grep -i bitlocker` boş |
| Disk durumu `System.Volume.BitLockerProtection` değerinden okunur: yalnız 1 "açık"; 3 (şifreleniyor) kilitlidir | `src/cekirdek/disk-sifreleme/esle.ts` |
| Her migration ayrı işlemde uygulanır; kurulu kümede bekleyen varsa ilkinden önce yedek alınır | `src/cekirdek/goc.ts` `veritabaniniHazirla`, `gocOncesi` |
| Veritabanında kayıtlı olup klasörde dosyası olmayan sürüm `GocHatasi` verir (program veriden eski) | `goc.ts` `bekleyenleriHesapla` |
| Göç hatası hata ekranında `veritabani` nedenidir; bu nedende "Yedekten geri yükle" sunulur | `ana/kurallar/acilis-hatasi.ts`, `ana/kurallar/geri-yukleme.ts` |
| Yedek başlığındaki göç sürümü programınkinden yeniyse yedek `surum-yeni` diye reddedilir | `yedek/geri-yukle.ts` |
| Kurucuya migration'lar `.bin/kaynak/goc` klasöründen girer | `electron-builder.yml` `extraResources` |
| `paket-sonraki.ts` yalnız yama sayısını bir artırır; ek migration seçeneği yok | `arac/paket-sonraki.ts` |
| Güncelleme sayfası: "Denetle", "Program güncel.", "Yeni sürüm hazır: …", "Güncelle ve yeniden başlat" | `apps/web/src/features/masaustu/messages.ts` |
| Kaldırıcının sorusu: "Okul verileri de silinsin mi?" | `apps/desktop/kurucu/installer.nsh` |
| `spike/yerel-windows/`: git'te 100 dosya, diskte 3,5 GB; adı altı kaynak yorumunda, `teknik-mimari.md`de ve `tests/vm-betik-bekcisi.test.ts`te geçiyor | `git ls-files spike`, `du -sh`, `grep` |
| K-5 açılış süresi altı ölçümde 3750 – 5834 ms; sınır 5000 ms (K-Y7-40), bir ölçüm sınırı aştı | Y8-6 koşu kaydı |
| CI'da gömülü pgTAP beklenen değeri 116 dosya, 4957 iddia | `.github/workflows/saas-ci.yml` |

**Ölçülmeyenler (bu kartın senaryoları ölçecek):** kurucunun eski sürümü yeni sürümün üstüne kurup kurmadığı · BitLocker'ın
misafirde açılma süresi · ikinci (geçici) kontrol noktasının sanal makinedeki davranışı · gerçek adresten indirme ve kurulum
süresi · göç hatasının günlükteki kayıt adı · güncelleme öncesi yedeğin iki kez alındığı durumda listenin görünüşü.

## Kullanıcı kararları (onayla birlikte seçilir)

- **K-Y8-45 — Gerçek adresten güncelleme hangi sürümle kanıtlanır?**
  - **(a) öneri:** sürüm `0.9.1`e yükseltilir; `deneme-0.9.1` etiketiyle yayım hattı taslak `v0.9.1` üretir. Kullanıcı önce
    `v0.9.0`ı, sonra `v0.9.1`i yayımlar. Sanal makinede CI'nın 0.9.0 kurucusu kurulur: önce "Program güncel." görülür, ikinci
    yayımdan sonra program 0.9.1'i kendisi bulur, indirir ve kurar. İki kurucu da yayım hattından gelir.
  - (b) yalnız `v0.9.0` yayımlanır; yerelde daha eski sürüm numaralı bir kurucu üretilip ondan güncellenir. Tek yayım yeter
    ama eski kurucu hattan gelmez ve 0.9.x sürüm kuralı (K-Y8-13) dışına çıkılır.
- **K-Y8-46 — K-5 açılış süresi sınırı (5000 ms).**
  - **(a) öneri:** sınır değişmez. Tam turda K-5 YALNIZ bu ölçütten kalırsa K-5 tek başına bir kez yinelenir; iki ölçüm de
    koşu kaydına yazılır, yineleme geçerse tur geçmiş sayılır. Sınırın kendisi Y10'da, biriken ölçümlerle yeniden konuşulur.
  - (b) sınır şimdi 6000 ms olur.
- **K-Y8-47 — `spike/yerel-windows/` silinsin mi?** (K-Y6-13; git'te 100 dosya, diskte 3,5 GB.)
  - **(a) öneri:** evet; tam tur geçtikten sonra, Evre C'de. Klasör eski özel deponun geçmişinde (`ozel-arsiv`) durur.
  - (b) hayır, kalsın.
- **K-Y8-48 — Dağıtım deposuna kısa bir tanıtım (README) eklensin mi?**
  - **(a) öneri:** evet; ne olduğu ve kurulum rehberinin adresi, beş – altı satır. Metni lider hazırlar, gönderimden önce
    metin ayrıca onaya sunulur.
  - (b) eklenmez.
- **K-Y8-49 — Yayımlanan iki deneme sürümü tur bittikten sonra ne olur?**
  - **(a) öneri:** yayında kalır (sürüm notu "Deneme sürümü … okullara dağıtılmaz" der). Y10'da 1.0.0'a gerçek adresten
    güncelleme bu sürümlerden sınanabilir.
  - (b) tur bitince kullanıcı ikisini de GitHub arayüzünden yeniden taslağa çevirir.

**Önceden verilmiş karar (yinelenmez):** K-Y8-4 (a) — ev bilgisayarı provası Y8 sonunda, uydurma veriyle, bir kez, yazılı
rehberle; kullanıcı yapar, Claude kapalıyken; sonunda veriler de silinerek kaldırılır.

## Lider kararları

- **L-1 — Yeni senaryolar K-18 … K-23 `hepsi` turuna girer; K-24 (gerçek adres) girmez.** K-24 dış duruma (yayımlanmış
  sürüm) bağlıdır; yalnız adıyla çağrılır.
- **L-2 — Aşama planındaki yedi senaryodan ikisi yeniden yazılmaz:** "eski → yeni güncelleme" K-17'dir, "iki kaldırma türü"
  K-15 ve K-16'dır. Review Focus 3 (elektrik kesintisi) senaryo olarak eklenir (K-23).
- **L-3 — Deneme migration'ları `apps/desktop/arac/deneme-goc/` altında yaşar,** damgaları `9999…` ile başlar, ürünün
  migration klasörüne ve `npm run paket` çıktısına hiçbir yoldan girmez. Deneme aracı `.bin/kaynak` altına YAZMAZ.
- **L-4 — K-21 geçici ikinci kontrol noktası kullanır (`okul-gecici`).** "Okul bilgisayarı" durumunun gerçekten korunması
  için. Kontrol noktası senaryonun `finally` bloğunda silinir; her koşu başında kalıntısı varsa silinir; bitiş denetimi
  (`kontrolNoktalari=temiz`) değişmez.
- **L-5 — Senaryo süre sınırı senaryoya göre verilir:** varsayılan 25 dakika; K-21 için 40, K-22 için 45 dakika. `hepsi`
  sınırı 300 dakika olur.
- **L-6 — Sürüm `npm version 0.9.1 --no-git-tag-version` ile yükseltilir** (K-Y8-45 (a) ise; `package.json` ve kilit
  dosyasındaki iki sürüm satırını npm yazar; bağımlılık koşusu değildir).
- **L-7 — Rehber sınaması senaryoların kendisidir.** K-19, K-20 ve K-21'in adım dosyaları ilgili rehberin adım sırasını
  izler; lider koşu kaydına "rehber adımı ↔ senaryo adımı" tablosunu yazar. Kaynağı olmayan üç Windows / GitHub adımı (sürüm
  sayfasındaki dosya listesi, dosyanın Özellikler penceresi, Yüklü uygulamalar yolu) ev provasında kullanıcının gözüyle sınanır.
- **L-8 — Kapsam dışı devirler Y9 girdisi olur** ("Kapsam dışı" bölümü); bu kartta düzeltilmez.

## Sapmalar (aşama planından)

1. `hepsi` turu 17'den 23 senaryoya çıkar; süre sınırı 180'den 300 dakikaya (L-5). CLAUDE.md'deki "on yedi senaryo, yaklaşık
   85 dakika" cümlesi kapanışta ölçülen değerle yeniden yazılır.
2. "Tek kontrol noktası" kuralı K-21'in içinde geçici olarak iki olur (L-4); koşu dışında değişmez.
3. Kapanış belgelerinden `teknik-mimari.md` §1, §12, §21 ve `apps/desktop/README.md` işçi paketidir (P4); CLAUDE.md,
   `teknik-mimari.md` §19, aşama planı, yol haritası ve hafıza liderindir.

## Arayüzler (paketler arası; ÖNCEDEN sabit)

**A1 — Deneme kurucuları (P1 üretir; P2 ve P3 tüketir).** `apps/desktop` içinde:

```
npm run paket-goclu   ->  .bin/paket-goclu/IlkAdim-Kurulum-<a.b.(c+3)>.exe   son satır: PAKET_DENEME_OK tur=goclu surum=<s> ekGoc=3
npm run paket-bozuk   ->  .bin/paket-bozuk/IlkAdim-Kurulum-<a.b.(c+2)>.exe   son satır: PAKET_DENEME_OK tur=bozuk surum=<s> ekGoc=2
npm run paket-yavas   ->  .bin/paket-yavas/IlkAdim-Kurulum-<a.b.(c+1)>.exe   son satır: PAKET_DENEME_OK tur=yavas surum=<s> ekGoc=1
```

`a.b.c` `apps/desktop/package.json` sürümüdür. Üç komut da `npm run paket-hazirla` çıktısını (`.bin/kaynak`) okur, ona yazmaz.

**A2 — Deneme migration'ları (`apps/desktop/arac/deneme-goc/`; P1 yazar).**

| Dosya | İçerik | Hangi kurucuda |
|---|---|---|
| `99990101000001_deneme_bir.sql` | bir deneme tablosu kurar (RLS açık, hak verilmez) ve bir satır yazar | goclu, bozuk |
| `99990101000002_deneme_iki.sql` | ilk tabloya sütun ekler | goclu |
| `99990101000003_deneme_uc.sql` | ikinci tabloyu kurar ve `public.children` (öğrenci tablosu) satır sayısını ona yazar (göç mevcut veriyi görür) | goclu |
| `99990101000004_deneme_bozuk.sql` | `deneme-goc: bilerek hata` iletisiyle hata fırlatır | bozuk |
| `99990101000005_deneme_yavas.sql` | `pg_sleep(60)` bekler, sonra üçüncü tabloyu kurar | yavas |

Günlükten ölçülen değer: güncellemeden sonraki ilk açılışta `arka-uc-hazir` kaydında `kurulum=mevcut` ve `uygulanan` goclu
için 3, yavas için 1; sonraki açılışta 0.

**A3 — Sürüm hesabı.** `arac/paket-kurallari.ts`: `denemeSurumu(surum: string, tur: 'goclu' | 'bozuk' | 'yavas'): string`
(yama sayısına sırasıyla 3, 2, 1 ekler; geçersiz sürümde `sonrakiSurum` ile aynı hatayı verir). `vm-kabul.ps1` aynı hesabı
PowerShell'de yapar; eksik kurucuda ön koşul `onkosul goclu-kurucu-yok` / `bozuk-kurucu-yok` / `yavas-kurucu-yok` ile durur.

**A4 — K-24 çağrısı (P3 yazar; lider koşar).**

```
vm-kabul.ps1 -Senaryo K-24 -TabanKurucu <kurucu yolu> -HedefSurum <a.b.c>
```

`HedefSurum` taban kurucunun sürümüyle aynıysa beklenen "Program güncel."; büyükse beklenen o sürüme güncellemedir.

## Ortak kurallar (her işçi paketi)

- Brief'in ilk cümlesi: "Bu projede işçi alt oturumsun, takım lideri değilsin; kodu sen yazarsın."
- Yalnız paketin dosya listesine dokunulur; başka dosya gerekiyorsa durup lidere sorulur. Depo dosyaları yalnız Edit
  aracıyla değişir (yeni dosya Write ile). Commit, dal, push yok; alt ajan, iş akışı, yeni oturum yok.
- Kod sorusunda ilk arama `graphify query "<soru>"`; `graphify update` koşulmaz (lider koşar).
- Sanal makine, `npm run paket …`, `npm install`, `npm run build`, tam `vitest` ve pencere testleri koşulmaz. Bitince
  `apps/desktop` içinde `npm run typecheck`, `npm run lint` ve paketin hedefli `npx vitest run <dosyalar>` komutu koşulur.
- Mevcut on yedi senaryonun ölçütleri ve adım dosyaları DEĞİŞMEZ (devir düzeltmeleri dışında); yeni senaryolar var olan
  yardımcıları kullanır (`Kur`, `Ilk-Acilis`, `Surucu-Kos`, `Olc`, `Klasor-Ozeti`, `Guncelleme-Olcutu`, `Ikili-Indir` …).
- Sürücü pencereyi UI Automation ile sürer; klavye ve fare benzetimi eklenmez.
- Adım dosyasına yazılan her düğme ve ekran adı kaynaktaki metinle aynen yazılır; rehberin anlattığı akışta rehberin
  adım sırası izlenir. Rehberle ürün çelişirse işçi senaryoyu ÜRÜNE göre yazar ve çelişkiyi raporlar.
- Rapor: değişen dosyaların tam listesi; her kabul ölçütü için komut ve çıktı özeti; "Kapsam dışı bulgular".

## Evre A

### P1 — Deneme kurucuları ve sürüm (efor: high)

**İş:** A1 – A3 arayüzlerini kurar. Yeni araç `arac/paket-deneme.ts` (`--tur goclu|bozuk|yavas`): `.bin/kaynak/goc`
klasörünü `.bin/kaynak-deneme/<tur>/goc` altına kopyalar, o türün deneme migration'larını ekler ve electron-builder'ı sürüm,
çıktı klasörü ve bu göç klasörüyle koşar (türetilmiş ayar; `electron-builder.yml` değişmez). Saf kurallar
`paket-kurallari.ts` içindedir ve birim testlidir. K-Y8-45 (a) ise sürüm L-6 komutuyla `0.9.1` olur ve sürüm notuna şu bölüm
BİREBİR eklenir (0.9.0 bölümünün üstüne):

```markdown
## 0.9.1

Deneme sürümü. Güncelleme denemesi için hazırlandı; okullara dağıtılmaz.
```

**Dosyalar:** `apps/desktop/arac/paket-deneme.ts` (yeni) · `apps/desktop/arac/paket-kurallari.ts` ·
`apps/desktop/arac/deneme-goc/` altında A2'deki beş dosya (yeni) · `apps/desktop/tests/paket-deneme.test.ts` (yeni) ·
`apps/desktop/tests/paket-kurallari.test.ts` · `apps/desktop/package.json` (üç betik satırı, sürüm) ·
`apps/desktop/package-lock.json` (yalnız npm yazar) · `apps/desktop/surum-notlari.md`.

**Kabul ölçütleri:**

| No | Komut (`apps/desktop` içinde) | Beklenen |
|---|---|---|
| K1-1 | `npx vitest run tests/paket-deneme.test.ts tests/paket-kurallari.test.ts tests/paket-yerlesim-bekcisi.test.ts tests/paket-bekcisi.test.ts` | hepsi geçer |
| K1-2 | `npm run typecheck` ve `npm run lint` | 0 hata |
| K1-3 | `ls arac/deneme-goc` | tam olarak A2'deki beş dosya |
| K1-4 | aşağıdaki sürüm komutu | `0.9.1` ve `2` ve `1` |
| K1-5 | `git status --short supabase/migrations apps/desktop/electron-builder.yml apps/desktop/arac/paket-sonraki.ts` | boş |
| K1-6 | testte: `denemeSurumu('0.9.1','goclu')` `0.9.4`, `'bozuk'` `0.9.3`, `'yavas'` `0.9.2`; geçersiz sürüm hata verir; her türün migration listesi A2 ile aynı; hiçbir türün hedef yolu `.bin/kaynak/` ile başlamaz | iddialar testte adıyla durur |
| K1-7 (lider) | `npm run paket-hazirla`, sonra üç `npm run paket-…` | üç `PAKET_DENEME_OK` satırı A1'deki gibi; ardından `ls .bin/kaynak/goc` içinde `9999` ile başlayan dosya yok |

```bash
node -p "require('./package.json').version"; grep -c '"version": "0.9.1"' package-lock.json; grep -c '^## 0.9.1' surum-notlari.md
```

### P2 — Senaryolar K-18, K-19, K-20 ve devir düzeltmeleri (efor: high)

**İş:** Üç yeni senaryo, adım dosyaları ve bekçi iddiaları; L-5'in süre sınırları; iki devir düzeltmesi.

- **K-18 — Sürüm atlayan, migration'lı güncelleme (Review Focus 5).** Kur → ilk açılış → öğrenci ve dosya kur → kapat →
  `goclu` kurucuyla güncelle (K-17'nin güncelleme yolu) → aç. Ölçütler: açılış sürümü `a.b.(c+3)` · güncelleme öncesi yedek
  alındı (günlükte `goc-yedegi`, diskte dosya) · `arka-uc-hazir` `kurulum=mevcut uygulanan=3` · veri ve dosya özeti
  güncelleme öncesiyle aynı (`Guncelleme-Olcutu`) · öğrenci denetimi geçer · kapat / aç sonrası `uygulanan=0`.
- **K-19 — Bozuk migration ve dönüş (K-Y8-12; rehber "Bozuk güncellemeden dönüş").** Kur → veri → kapat → `bozuk` kurucuyla
  güncelle → aç. Ölçütler, rehberin sırasıyla: hata ekranı açılır ("İLK ADIM açılamadı", metinde "önceki sürümü" geçen
  satır, "Yedekten geri yükle" düğmesi) · program kapatılıp bir kez daha açılınca aynı ekran gelir · "Tanılama dosyası
  kaydet" dosya üretir · taban kurucu yeniden kurulur (kurulum 0 ile biter) · açılışta yine hata ekranı gelir (veri
  programdan yeni) · "Yedekten geri yükle" → listede "Güncellemeden önce alındı" yazan en eski yedek seçilir → "Devam" →
  parola → geri yükleme biter · program açılır, veri ve dosya özeti güncelleme öncesiyle aynı, `uygulanan=0`. Listede
  daha yeni tarihli "Güncellemeden önce alındı" yedeği varsa onun seçilince reddedildiği (program sürümü yetmez) ayrıca
  ölçülür ve kaydedilir.
- **K-20 — Yedek → temiz makine → "Elimde yedek var" (teslim kapısı 4).** Kur → veri → yedek klasörü seç → "Şimdi yedekle" →
  yedek dosyası ana makineye alınır (`Ikili-Indir`, özet karşılaştırmalı) → `temiz`e dönülür → dosya misafire konur → kur →
  ilk açılışta "Elimde yedek var" → "Başka dosya seç" (dosya penceresi `dosya-ac`) → parola → "Yedeği aç" → "Kur" → "Devam"
  → parolayla açılır. Ölçütler: yedek dosyası 16 MiB'den küçük ve özeti iki uçta aynı · dosya seçilince sihirbaz ayrı bir
  "Devam" istemeden parola ekranına geçer · kurulumdan sonra öğrenci denetimi ve dosya özeti ilk makineyle aynı · kurulum
  kimliği ilk makineninkinden farklı · yedek klasörü adımı sorulur.
- **Devir düzeltmeleri:** sürücünün `kapat` işlemi bekleme süresini adımın `sureSn` değerinden alır (verilmemişse 60);
  kapanış yedeği beklenen adımlarda 180 verilir · `vm-kabul.ps1` yorumundaki ekran turu sayısı `tur.json` adım sayısıyla
  aynı yazılır.

**Dosyalar:** `apps/desktop/arac/vm/vm-kabul.ps1` · `apps/desktop/arac/vm/misafir-senaryo.ps1` ·
`apps/desktop/arac/vm/misafir-surucu.ps1` · `apps/desktop/arac/vm/adim-uret.ts` ·
`apps/desktop/tests/vm-betik-bekcisi.test.ts` · `apps/desktop/tests/vm-adim-uret.test.ts`.

**Kabul ölçütleri:**

| No | Komut (`apps/desktop` içinde) | Beklenen |
|---|---|---|
| K2-1 | `npx vitest run tests/vm-betik-bekcisi.test.ts tests/vm-adim-uret.test.ts` | hepsi geçer |
| K2-2 | `npm run typecheck` ve `npm run lint` | 0 hata |
| K2-3 | bekçide yeni iddialar: senaryo listesi K-1 … K-20 sırayla · `hepsi` sınırı 300 dakika · süre sınırı tablosu (varsayılan 25) · K-18, K-19, K-20'nin ölçüt adları · üç ön koşul adı (A3) · `kapat` beklemesi `sureSn`den | iddialar testte adıyla durur |
| K2-4 | aşağıdaki ayrıştırma komutu (PowerShell) | `AYRISTIRMA hata=0` |
| K2-5 | `git diff --stat` | yalnız paketin altı dosyası |
| K2-6 (lider) | `vm-kabul.ps1 -Senaryo K-18`, `K-19`, `K-20` (ayrı ayrı) | üçünde de `KABUL senaryo=<ad> sonuc=gecti`; bitişte `durum=Off kontrolNoktalari=temiz` |
| K2-7 (lider) | `vm-kabul.ps1 -Senaryo K-4` | `sonuc=gecti` (`kapat` değişikliği eski senaryoyu bozmadı) |

```powershell
$h = 0; foreach ($d in 'vm-kabul.ps1','misafir-senaryo.ps1','misafir-surucu.ps1') { $e = $null; [void][System.Management.Automation.Language.Parser]::ParseFile((Resolve-Path "arac\vm\$d"), [ref]$null, [ref]$e); $h += @($e).Count }; "AYRISTIRMA hata=$h"
```

## Evre B (P2 kabul edildikten sonra; aynı dosyalar)

### P3 — Senaryolar K-21, K-22, K-23, K-24 (efor: high)

- **K-21 — Acil durum zincirinin iki yönü (rehber "Acil durum provası").** Okul: kur → veri → yedek klasörü → "Şimdi
  yedekle" → yedek ana makineye alınır → sanal makine kapatılır, `okul-gecici` kontrol noktası alınır. Ev: `temiz`e dönülür →
  kur → "Elimde yedek var" ile okul yedeği açılır → bir öğrenci eklenir → "Yedek al ve bu kopyayı kapat" → "Yedek al ve
  kapat" → "Bu kopya kapatıldı" ekranı → ev yedeği ana makineye alınır → program yeniden açılınca kapalı kopya ekranı gelir.
  Okul: `okul-gecici`ye dönülür → ev yedeği misafire konur → "Ayarlar" → "Yedekleme" → "Yedekten geri yükle" → "Başka dosya
  seç" → parola → geri yükleme. Ölçütler: ev kopyası kapandıktan sonra kullanılamaz · okulda geri yüklemeden önce güvenlik
  yedeği alınır · okul verisi = ilk veri + evde eklenen öğrenci · `finally` sonunda kontrol noktaları yalnız `temiz`.
- **K-22 — Disk şifrelemesi açık makine (teslim kapısı 5).** Misafirde BitLocker açılır (TPM koruyucusu, yalnız kullanılan
  alan; komut `misafir-degil` korumasının arkasında), `C:` tam şifrelenip koruma açılana dek beklenir → kur → ilk açılış →
  sağlık bilgisi gösteren sayfalar gezilir. Ölçütler: Windows değeri 1 okunur · günlükte disk durumu `acik` · gezilen sağlık
  sayfalarının hiçbirinde "kilitli" durumu çizilmez · sağlık kaydı girilip okunur. Şifreleme süresi koşu kaydına yazılır.
- **K-23 — İşlem ortasında elektrik kesintisi (Review Focus 3).** İki bacak; ikisinde de sanal makine `Stop-VM -TurnOff` ile
  kesilir, yeniden başlatılır, program açılır. (i) Güncelleme: `yavas` kurucuyla güncelle → açılışta göç `pg_sleep`
  içindeyken kes. Beklenen: sonraki açılış tam açılır, `uygulanan=1`, veri özeti aynı. (ii) Geri yükleme: Ayarlar'dan geri
  yükleme başlar başlamaz kes. Beklenen: program ya eski ya yeni veriyle TAM açılır (hangisi olduğu kaydedilir), ikisinin
  karışımı olmaz, veri kökünde yarım klasör kalmaz, hata ekranı gelirse "Önceki verilere dön" çalışır.
- **K-24 — Gerçek adresten güncelleme (A4; `hepsi` dışında).** `TabanKurucu` kurulur → ilk açılış → veri → internet açık →
  "Ayarlar" → güncelleme sayfası → "Denetle". `HedefSurum` tabanla aynıysa "Program güncel." beklenir. Büyükse: "Yeni sürüm
  hazır: <HedefSurum>" → "Güncelle ve yeniden başlat" → onay → program kapanır, kurulur, yeniden açılır. Ölçütler: açılış
  sürümü `HedefSurum` · günlükte `guncelleme-kurulum` adımları `tamam` · veri ve dosya özeti aynı · ikinci "Denetle"
  "Program güncel." der · program izinli adresler dışına istek atmaz (günlükte reddedilen güncelleme isteği yok).

**Dosyalar:** P2 ile aynı altı dosya + `apps/desktop/arac/vm/vm-durum.ps1` (yalnız gerekiyorsa: geçici kontrol noktasının
kalıntı bildirimi).

**Kabul ölçütleri:**

| No | Komut (`apps/desktop` içinde) | Beklenen |
|---|---|---|
| K3-1 | `npx vitest run tests/vm-betik-bekcisi.test.ts tests/vm-adim-uret.test.ts` | hepsi geçer |
| K3-2 | `npm run typecheck`, `npm run lint`, K2-4'ün ayrıştırma komutu | 0 hata; `AYRISTIRMA hata=0` |
| K3-3 | bekçide yeni iddialar: `hepsi` listesi K-1 … K-23, K-24 listede yok ama adıyla çağrılabilir · `okul-gecici` yalnız K-21'de, `finally` içinde ve koşu başında silinir · BitLocker'ı açan komut yalnız `misafir-senaryo.ps1`de ve misafir korumasından sonra; ana makine betiklerinde yok · K-21 … K-24'ün ölçüt adları · K-21 sınırı 40, K-22 sınırı 45 dakika | iddialar testte adıyla durur |
| K3-4 | aşağıdaki arama | `0` |
| K3-5 (lider) | `vm-kabul.ps1 -Senaryo K-21`, `K-22`, `K-23` (ayrı ayrı) | üçünde de `sonuc=gecti`; her birinin bitişinde `durum=Off kontrolNoktalari=temiz` |

```bash
grep -l -i "Enable-BitLocker\|manage-bde" arac/vm/vm-kabul.ps1 arac/vm/vm-kur.ps1 arac/vm/vm-ortak.ps1 arac/vm/vm-durum.ps1 arac/vm/vm-geri-al.ps1 | wc -l
```

## Evre C — aday sürüm, tam tur, gerçek adres, kapanış

### Lider ve kullanıcı adımları (sırayla; her dışa dönük adım ayrı onay)

1. **Tam kapılar (lider):** `apps/web` — `npx tsc --noEmit`, `npm run lint`, `npx vitest run`, `npm run build`;
   `apps/desktop` — `npm run typecheck`, `npm run lint`, `npx vitest run`, `npm run e2e`, `npm run duman`, gömülü pgTAP
   (`--beklenen-dosya 116 --beklenen-iddia 4957`), `npm run ui:tara`, `npm run ui:dugme`. Hepsi yeşil.
2. **Evre A + B commit'i** (onay) → **`dev`e gönderim** (onay; önce `git log --format=%ae origin/dev..dev` okunur) → `ci`
   koşusu yeşil.
3. **`deneme-0.9.1` etiketi** (onay) → `yayim` koşusu yeşil → dağıtım deposunda taslak `v0.9.1`.
4. **CI kurucusunun indirilmesi** (onay: dosya adı, boyut, kaynak) → `.bin\paket\IlkAdim-Kurulum-0.9.1.exe`; özeti taslaktaki
   dosyanın özetiyle aynı. Aynı commit'ten `paket-sonraki`, `paket-goclu`, `paket-bozuk`, `paket-yavas` üretilir.
5. **Tam tur** (haber verilir; yaklaşık 3,5 saat): `vm-kabul.ps1 -Senaryo hepsi` → 23 senaryoda `sonuc=gecti` (K-Y8-46 (a)
   yineleme kuralı geçerli). Senaryo süreleri ve K-5 açılış süresi koşu kaydına yazılır.
6. **🔒 Kullanıcı: `v0.9.0` "Publish release"** → lider: `K-24 -TabanKurucu …0.9.0.exe -HedefSurum 0.9.0` → "Program güncel."
7. **🔒 Kullanıcı: `v0.9.1` "Publish release"** → lider: `K-24 -TabanKurucu …0.9.0.exe -HedefSurum 0.9.1` → `sonuc=gecti`.
8. **🔒 Kullanıcı: ev provası** (Ek B; yaklaşık 40 dakika; Claude kapalı). Dönüşte lider yalnız okuyarak doğrular:
   `C:\ProgramData\IlkAdim` ve kurulum klasörü yok.
9. **KVKK karşılığı (lider):** `docs/runbooks/kvkk-2018-10-karsilik.md` satırlarından disk şifrelemesi kilidi ve işlem kaydı
   ile ilgili olanlar bu turun ölçümleriyle eşlenir (senaryo ve ölçüt adı); bilinen eksikler Y9 girdisi olarak yazılır.
10. **P4** (aşağıda) → lider denetimi → **K-Y8-48 (a) ise** dağıtım deposu tanıtım metni (metin onayı, sonra gönderim).
11. **Y8 kapanışı (lider):** CLAUDE.md tek commit ("Süreç: push/deploy" bölümünün yayım hattına göre yeniden yazımı, kabul
    turu cümlesi, bu kartın kuralları); `teknik-mimari.md` §19; aşama planı; yol haritası §1 / §2 / §6 ve Y9 girdileri;
    hafıza; `graphify update .`; kapanış commit'i (onay) → `dev`e gönderim (onay) → `ci` koşusu okunur.

### P4 — Kapanış belgeleri ve deneme klasörünün silinmesi (efor: medium)

**İş:** `apps/desktop/README.md`: yeni araçlar (A1), 23 + 1 senaryonun ölçütleri, ölçülen süreler · `teknik-mimari.md` §1
(Y8 ✅), §12 ve §21 (yeni senaryolar, deneme kurucuları, ölçülen değerler) · rehberlerde turun bulduğu adım düzeltmeleri
(liderin koşu kaydındaki listeden; olay planına dokunulmaz) · K-Y8-47 (a) ise `spike/yerel-windows/` silinir (`git rm -r`,
ardından diskte kalan izlenmeyen dosyalar; bu pakette açık izinlidir) ve bekçideki atıf güncellenir. Kaynak yorumlarındaki
"denemeden taşındı" notlarına dokunulmaz.

**Dosyalar:** `apps/desktop/README.md` · `teknik-mimari.md` (§19 dışı) · `docs/runbooks/` altında liderin listelediği
rehberler (`ihlal-olay-plani.md` hariç) · `spike/yerel-windows/` (silme) · `apps/desktop/tests/vm-betik-bekcisi.test.ts`
(yalnız deneme klasörü atfı).

**Kabul ölçütleri:**

| No | Komut (depo kökünde) | Beklenen |
|---|---|---|
| K4-1 | `git ls-files spike` satır sayısı ve `test -d spike/yerel-windows` | `0` ve klasör yok (K-Y8-47 (a) ise) |
| K4-2 | `node .claude/araclar/rehber-etiket-denetle.mjs` | son satır `ETIKET_DENETIM bulunmayan=0` |
| K4-3 | `node .claude/araclar/satir-atif-tara.js --belgeler --ozet` | `"isaretsiz":0` |
| K4-4 | `apps/web` içinde `npx vitest run tests/acik-depo-bekcisi.test.ts tests/yerel-anlatim-bekcisi.test.ts tests/satir-atif-bekcisi.test.ts`; `apps/desktop` içinde `npx vitest run tests/vm-betik-bekcisi.test.ts` | hepsi geçer |
| K4-5 | `git diff docs/runbooks/ihlal-olay-plani.md` | boş |
| K4-6 | README'de K-18 … K-24 başlıklarının her biri | var (`grep -c` 7) |

## Review Focus

1. **Deneme migration'ı ürüne sızar.** Deneme aracı `.bin/kaynak` altına yazarsa sonraki `npm run paket` bozuk kurucu
   üretir. → K1-6, K1-7.
2. **BitLocker komutu ana makinede koşar.** Bu bilgisayarın diskini şifreler. → K3-3, K3-4; komut misafir korumasının
   arkasında.
3. **Geçici kontrol noktası kalır.** Sonraki koşular yanlış durumdan başlar, disk büyür. → K3-3; her koşu sonunda
   `kontrolNoktalari=temiz` ölçümü.
4. **Bozuk güncellemeden dönüşte yanlış yedek seçilir.** Güncelleme öncesi yedek iki kez alınmışsa yenisi eski programda
   açılmaz. → K-19'un "en eski yedek" ve "reddedilen yedek" ölçütleri; rehber cümlesi ölçüme göre düzeltilir (P4).
5. **Deneme sürümü yanlış sırayla yayımlanır.** Önce `v0.9.1` yayımlanırsa "Program güncel." kanıtı alınamaz. → Evre C
   adım 6 ve 7'nin sırası; her yayımdan önce lider hangi sürümün yayımlanacağını adıyla söyler.

## Kapsam dışı (Y9 girdisi olarak yazılır)

İşlem kaydının kapsamadığı işlemler · 24 saati geçen kura taslağı · `features/privacy/messages.ts` yedek süresi metni ve
kapalı kopya ekranındaki kaldırma sorusunun adı · `teknik-mimari.md` §8.7'nin eski geri yükleme paragrafı · yedek sürerken
`durdur()` süresi (3 saniye sınırı) · `tests/kilit-yonetici.test.ts` ve `tests/arka-uc.test.ts` seyrek düşmeleri ·
`npm audit` iki orta bulgu (`semver`) · İngilizce kod sayfalı Windows'ta Türkçe harfli program yolu · kaldırıcının kopyasız
yolu ve "Veriler silinemedi" iletisi · `vm-oturum-olcum.ps1` ölçüm dosyası · bozuk migration ilk sırada olduğunda (veri
değişmeden) eski sürümün doğrudan açılması · okul bilgisayarında kurulum (teslim) · BitLocker'ın ev ve okul bilgisayarında
açılması (🔒) · **elektrik kesintisine karşı sağlamlaştırma (kullanıcı kararı 2026-12-23: Y9 girdisi; K-23'ün iki ürün
bulgusu, ayrıntı koşu kaydında):** (1) güncelleme kurulumundan sonraki ilk dakikada kesinti olursa arayüz dosyaları sıfır
baytla kalır ve program iletisiz boş pencereyle açılır — kurucunun dosyaları diske boşaltması, açılışta program dosyası
denetimi ve "programı yeniden kurun" iletisi, rehber satırı; (2) yedek ayarı dosyası (`yedek.json`) kesintide bozulabilir
ve program seçilmiş yedek klasörünü unutur — nedenin ölçülmesi ve ayarın kesintiye dayanıklı yazılması · kabul turunda
şifrelemesi kapalı makinede sağlık sayfalarının "kilitli" çizildiğini ölçen ölçüt (bugün yalnız pencere testinde;
KVKK 3a, adım 9).

## Ek B — Ev provası (kullanıcı; Claude kapalıyken)

Kılavuz: `docs/runbooks/kurulum.md` ve `docs/runbooks/acil-durum-provasi.md`. Uydurma kayıtlarla yapılır. Her satırın yanına
"oldu" ya da gördüğünüz farkı yazın; dönüşte lider kayda geçirir.

1. Sürümler sayfasında kurulum dosyası görünüyor mu; rehberdeki ad ile aynı mı?
2. Dosyayı indirin. Rehberdeki Özellikler penceresi adımı ekrandakiyle aynı mı?
3. Kurun. Windows uyarısı ve kurulum, rehberdeki sırayla mı ilerledi?
4. Programı açın, uydurma okul bilgileriyle ilk kurulumu bitirin, parola belirleyin, kurtarma anahtarını not alın.
5. Sağlık bilgisi sayfalarında "kilitli" durumu göründü mü? (Disk şifrelemesi açıksa görünmemesi, kapalıysa görünmesi
   beklenir; 2026-12-22 ölçümünde bu bilgisayarın `C:` sürücüsü açık okundu.)
6. İki uydurma öğrenci girin. "Ayarlar" → "Yedekleme" → bir klasör seçin → "Şimdi yedekle". Dosya klasörde mi?
7. Programı Windows'un Yüklü uygulamalar sayfasından kaldırın; "Okul verileri de silinsin mi?" sorusuna **Evet** deyin.
   Rehberdeki yol ekrandakiyle aynı mı?
8. Yeniden kurun. İlk açılışta "Elimde yedek var" → "Başka dosya seç" → 6. adımdaki dosya → parola → kurulum.
9. İki öğrenci yerinde mi? Bir üçüncüsünü ekleyin.
10. "Ayarlar" → "Yedekleme" → "Yedek al ve bu kopyayı kapat". "Bu kopya kapatıldı" ekranı geldi mi?
11. Programı yeniden açın: kapalı kopya ekranı mı geliyor?
12. Programı yeniden kaldırın; aynı soruya **Evet** deyin. Yedek klasöründeki deneme dosyalarını silin.

## Koşu kaydı

- **2026-12-22 — Evre A açıldı.** P1 (`y8-10-p1`) ve P2 (`y8-10-p2`) işçi oturumları açıldı; ikisi de `claude-opus-5-6`,
  efor `high` (`get_session` ile doğrulandı).
- **2026-12-22 — Kart düzeltmesi (lider hatası, P1 buldu).** A2 tablosunda öğrenci tablosunun adı `public.students`
  yazılmıştı; böyle bir tablo yok. Lider ölçümü: `grep -rlwi students supabase/migrations` 0 dosya; öğrenci tablosu
  `20260727221226_domain_core.sql` içinde `create table children` ile kurulur, `drop table` yok. A2 `public.children`
  olarak düzeltildi. Dosya listesi, kabul ölçütleri ve paket sayısı değişmedi. Ders: karta yazılan tablo adı da katalogdan
  ya da migration'dan doğrulanır.
- **2026-12-22 — P1 ve P2 raporları geldi; lider denetimi (sanal makine öncesi).**
  - **Sahiplik:** `git status --short` 11 değişen + 3 yeni yol; hepsi P1 ve P2'nin dosya listelerinde (P1: `paket-deneme.ts`,
    `paket-kurallari.ts`, `deneme-goc/` beş dosya, iki test, `package.json`, `package-lock.json` 2 + 2 satır,
    `surum-notlari.md`; P2: altı dosya). Ürün kodu (`apps/desktop/src`, `apps/web`, `supabase/`) değişmedi.
  - **K1-1 + K2-1:** altı test dosyası birlikte 6 dosya / 280 test geçti. **K1-2, K2-2:** `npm run typecheck` çıkış 0,
    `npm run lint` çıkış 0. **K1-3:** beş dosya. **K1-4:** `0.9.1`, `2`, `1`. **K1-5:** boş. **K2-4:** `AYRISTIRMA hata=0`.
    Ana makine betiklerinde BitLocker komutu araması `0`. Yeni dosyalarda CR 0. `apps/web` bekçileri (açık depo, satır
    atıf, yerel anlatım, bulut) 4 dosya / 148 test geçti.
  - **Okuma:** deneme aracı `.bin/kaynak` altına yazmıyor (`denemeYollari` `.bin/kaynak-deneme/<tur>`); türetilmiş ayarın tek
    farkı göç klasörü satırı, satır tam bir kez geçmezse araç `ayar-goc-satiri` ile duruyor. Adım dosyalarındaki her metin
    `messages.ts`ten okunuyor (koda yazılmış düğme adı yok).
  - **P2'nin karttan sapmaları (ürüne göre; kabul edildi):** (1) kurucu elle çalıştırılınca göç öncesi yedeğin listedeki
    adı "Yeni sürüm açılmadan önce alındı"dır (`geriYukleme.nedenler.goc`); "Güncellemeden önce alındı" yedeğini yalnız
    program içi güncelleme alır. K-19 bu yüzden ilk adı seçer. (2) Aynı bilgisayarda alınmış yedekte sihirbaz parola sormaz;
    kartın K-19 akışındaki "parola" adımı yanlıştı (rehber doğru: "Yedek bu bilgisayarın geçerli anahtarıyla açılıyorsa bu
    ekran çıkmaz"). (3) İkinci açılışta göç öncesi yedek yeniden alınmıyor (`goc-yedegi` `durum=var`); "reddedilen yedek"
    denemesi bu yolda oluşmadığı için yazılmadı (Review Focus 4'ün bu bacağı K-24 sonrası yeniden değerlendirilir).
  - **Rehber düzeltmesi adayı (P4):** `yedek-ve-geri-yukleme.md` "Bozuk güncellemeden dönüş" 5. adımı yalnız
    "Güncellemeden önce alındı" adını anıyor; yeni sürüm kurulum dosyasıyla elle kurulduysa listede yalnız
    "Yeni sürüm açılmadan önce alındı" vardır. İki ad da yazılmalı.
  - **Tam masaüstü testleri (lider):** `npx vitest run` 108 dosya / 2139 test geçti (1038 sn).
  - **K1-7 (lider) GEÇTİ:** `apps/web` `npm run build` çıkış 0 → `npm run derle` çıkış 0 → `npm run paket-hazirla`
    `PAKET_OK dosya=1579 mb=142.6 disBagimlilik=0` → `npm run paket` (taban, `.bin\paket\IlkAdim-Kurulum-0.9.1.exe`) →
    `PAKET_SONRAKI_OK surum=0.9.2` → `PAKET_DENEME_OK tur=goclu surum=0.9.4 ekGoc=3` · `PAKET_DENEME_OK tur=bozuk surum=0.9.3
    ekGoc=2` · `PAKET_DENEME_OK tur=yavas surum=0.9.2 ekGoc=1`. Ardından `.bin/kaynak/goc` 293 dosya, `9999` ile başlayan 0;
    taban paketinin `resources/goc` klasöründe `9999` ile başlayan 0; üç deneme paketinde A2'deki listeler birebir.
  - **CI kurucusunun korunması:** CI'nın 0.9.0 kurucusu `.bin\paket-ci\IlkAdim-Kurulum-0.9.0.exe` olarak kopyalandı (K-24'ün
    tabanı; özeti Evre C'de taslaktaki dosyayla karşılaştırılacak). Bu turdaki 0.9.1 kurucuları YERELDE üretildi; Evre C'de
    CI'nınkiyle değiştirilecek.
  - **Bu bilgisayarın disk değeri (yalnız okuma):** `System.Volume.BitLockerProtection` `C:` için `1` (açık). Ek B'nin 5.
    adımı buna göre yansız yazıldı; hatırlatma kaydındaki "ev bilgisayarı BitLocker 🔒" maddesi kullanıcıya sorulacak.
  - **Küçük bulgu (aynı dosyaların sahibi P3'ün brief'ine yazılacak):** `adim-uret.ts` içinde
    `lisans: lisansAdimlari(kurucu)` satırının boşluğu silinmiş (`lisans:lisansAdimlari`); paketin işi değil, geri alınacak.
- **2026-12-22 — K2-6 ve K2-7 (lider, sanal makine) GEÇTİ; ilk koşuda, geri gönderim yok.** Kullanıcı onayı "Evet, başlat".
  Koşu 13:09 – 13:32 (bağımsız süreç; başlangıçta boş bellek 11,6 GB); kurucular bu turun YEREL üretimi (taban 0.9.1).
  - `KABUL senaryo=K-18 sonuc=gecti sureSn=344` — 17 / 17 ölçüt. `guncelleme` `kod=0 ileti=0 surum=0.9.4` ·
    `goc-uygulandi` `kurulum=mevcut uygulanan=3` · `goc-yedegi` `gunluk=alindi dosya=1` · `dosyalar-ayni`
    `dosya=2/2 ozetAyni=True` · `goc-kalmadi` `uygulanan=0`.
  - `KABUL senaryo=K-19 sonuc=gecti sureSn=440` — 26 / 26 ölçüt. Hata ekranı üç kez göründü (bozuk sürüm, yeniden açılış,
    taban sürüm) · `taban-kurulum-kodu` `0` ve `taban-surumu` `0.9.1`: **kurucu eski sürümü yeni sürümün üstüne kuruyor**
    (Kanıt bölümündeki "ölçülmeyen" kapandı) · `donus-yedegi` `gunluk=alindi,var goc=1 guncelleme=0`: ikinci açılışta yedek
    yeniden alınmadı · geri yüklemeden sonra `kayit-yerinde` ve `dosyalar-ayni` geçti, `uygulanan=0` ·
    `tanilama-dosyasi` kişi bilgisi taraması temiz.
  - `KABUL senaryo=K-20 sonuc=gecti sureSn=412` — 17 / 17 ölçüt. `yedek-boyutu` `bayt=1638847` · `yedek-ozeti-ayni`
    `dosya=1 ayni=True` · `parola-ekrani-devamsiz` geçti (dosya seçilince ayrı "Devam" yok) ·
    `kurulum-kimligi-farkli` `ilk=True ikinci=True farkli=True` · `yedek-klasoru-soruldu` geçti.
  - `KABUL senaryo=K-4 sonuc=gecti sureSn=188` (`kapat` düzeltmesi eski senaryoyu bozmadı).
  - Her koşunun sonunda ve en sonda `VM_DURUM … durum=Off kontrolNoktalari=temiz`.
  - **Rehber ↔ senaryo (L-7), ilk bölüm:** `acil-durum-provasi.md` "Ev bilgisayarında" 2 – 6. adımlar K-20'nin
    `elimde-yedek`, `elimde-yedek-kur`, `elimde-yedek-kilit` adım dosyalarıyla aynı sırada geçti ("Elimde yedek var" →
    "Başka dosya seç" → parola, "Yedeği aç" → "Kur" → "Devam" → kilit → yedek klasörü sorusu). `yedek-ve-geri-yukleme.md`
    "Bozuk güncellemeden dönüş" 1 – 3. ve 5. adımlar K-19 ile geçti; 5. adımdaki yedek adı yukarıdaki düzeltme adayıdır.
    4. adım (eski sürümün doğrudan açılması) bu senaryoda oluşmaz (kapsam dışı).
  - **Sürücü pencere testleri (lider):** `npm run e2e -- surucu` 5 / 5 geçti (12,0 dakika; `surucu.spec.ts`,
    `surucu-y7.spec.ts`); koşu sonunda `electron.exe` / `postgres.exe` / `postgrest.exe` süreci 0.
  - **Evre A KABUL EDİLDİ (P1 ve P2; K1-1 … K1-7, K2-1 … K2-7).** Koşulmayanlar: tam pencere testleri, gömülü pgTAP, duman,
    `ui:tara`, `ui:dugme`, `apps/web` tam testleri (ürün kodu değişmedi; hepsi Evre C adım 1'de koşulur).
- **2026-12-22 — Evre A commit'i:** `a45c1989` (19 dosya; kullanıcı onayı "Evet, commit at"; yalnız yerel).
- **2026-12-22 — Evre B: P3 açıldı ve raporladı** (`y8-10-p3`, `claude-opus-5-6`, efor `high`, doğrulandı). Lider denetimi
  (sanal makine öncesi):
  - **Sahiplik:** `git status --short` beş dosya (`vm-kabul.ps1`, `misafir-senaryo.ps1`, `adim-uret.ts`, iki test dosyası);
    hepsi paket listesinde. `misafir-surucu.ps1` ve `vm-durum.ps1` değişmedi. +1406 / −30 satır.
  - **K3-1 … K3-4 (lider ölçtü):** iki test dosyası 239 / 239 · `npm run typecheck` çıkış 0 · `npm run lint` çıkış 0 ·
    `AYRISTIRMA hata=0` · ana makine betiklerinde şifreleme komutu araması `0` · yeni satırlarda CR 0 · `apps/web` bekçileri
    (açık depo, satır atıf, yerel anlatım, bulut) 148 / 148.
  - **Güvenlik sınırları (lider okudu):** şifrelemeyi açan komut depoda TEK yerde, `misafir-senaryo.ps1` `Komut-DiskSifrele`
    içinde; işlevin ilk iki satırı `Misafir-Engeli` korumasıdır (engel doluysa komuta ulaşılmaz). `okul-gecici` yalnız
    `Gecici-Nokta-Al` ile alınır (K-21), yalnız `Gecici-Nokta-Sil` ile silinir: `Senaryo-Kos`un `finally` bloğunda (`K-21`
    için) ve her koşunun başında; silmeden önce `temiz`e dönülür, açık makineye dokunulmaz, `temiz` hiçbir yerde silinmez.
    K-22'de kurulum diski makine kapalıyken çıkarılır; `temiz`e dönüş geri takar.
  - **Karttan sapma (kabul edildi; lider hatası):** kart K-21'in okul bacağına "Başka dosya seç → parola" yazmıştı. Üründe ve
    rehberde (`acil-durum-provasi.md` "Okula dönüş" 3. adım) ev yedeği listede "Kopya kapatılırken alındı" adıyla durur ve
    parola sorulmaz. Senaryo ürüne ve rehbere göre yazıldı.
  - **P3'ün sanal makine notları:** K-23 sınırı (25 dakika) dar olabilir (tahmin 18 – 22 dakika) · K-23 (ii)'de geri yükleme
    kesintiden önce biterse `kesinti-geri-yukleme-icinde` düşer (ürün kusuru değil, kesinti geç kalmıştır) · K-24'te "Denetle"
    programın kendi denetimiyle çakışırsa `denetim-sonucu-guncel` düşebilir.
  - **Kapsam dışı bulgular (P4'e ve kapanışa):** `apps/desktop/README.md` hâlâ K-1 … K-17 ve 180 dakika yazıyor; `CLAUDE.md`
    kabul turunu "on yedi senaryo, yaklaşık 85 dakika" diye anlatıyor (tam turda ölçülüp kapanışta güncellenecek).
  - **Koşulmayanlar:** K3-5 (sanal makine), tam `vitest`, pencere testleri.
- **2026-12-22 — K3-5 ilk koşu (lider, sanal makine): K-21 ve K-23 GEÇTİ, K-22 KALDI.** Kullanıcı onayı "Evet, başlat".
  Bellek 10,8 GB ölçülünce koşu başlatılmadı; kullanıcı onayıyla ("Evet, arşivle") işi bitmiş beş işçi oturumu arşivlendi,
  boş bellek 12,3 GB oldu. Koşu 15:32 – 16:18 (bağımsız süreç; kurucular yerel üretim). Lider hatası: ilk başlatmada senaryo
  adları başlatıcıya tek dize olarak gitti, koşu `KABUL_HATA bilinmeyen-senaryo` ile sanal makineye dokunmadan durdu;
  başlatıcı düzeltilip yeniden başlatıldı.
  - `KABUL senaryo=K-21 sonuc=gecti sureSn=606` — 31 / 31 ölçüt. `ev-kopya-kullanilamaz` `kopyaKapali=+1 arkaUcBasliyor=+0`
    · `guvenlik-yedegi-once` `once=0 sonra=1 sira=yedek,yukleme` · `geri-yukleme-tamam` `1` · `okulda-iki-ogrenci` geçti ·
    `dosyalar-ayni` `dosya=2/2 ozetAyni=True` · günlükte `gecici kontrol noktasi silindi: okul-gecici`.
  - `KABUL senaryo=K-23 sonuc=gecti sureSn=554` — 26 / 26 ölçüt. (i) `kesinti-goc-icinde` `hazir=1/1` · `goc-uygulandi`
    `kurulum=mevcut uygulanan=1` · `goc-sonrasi-dosyalar-ayni` `dosya=2/2 ozetAyni=True`. (ii) `kesinti-geri-yukleme-icinde`
    `0` · `kesinti-sonrasi-acildi` `dogrudan` (hata ekranı gelmedi) · `veri-karismadi` `durum=eski ikiOgrenci=True
    eskiDosyalar=True` (program kesintiden önceki veriyle TAM açıldı) · `yarim-klasor-yok` `artik=` boş.
  - `KABUL senaryo=K-22 sonuc=kaldi sureSn=1556` — tek ölçüt: `disk-sifrelendi`
    `birim=FullyEncrypted koruma=Off yuzde=100 sureSn=1511 hata=`. Şifreleme komutu hata vermedi, birim tam şifreli, ama
    koruma 1500 saniyede açılmadı; kurulum ve sağlık adımlarına gelinmedi. Ürün kusuru değil (program hiç açılmadı): senaryonun
    misafir adımı eksik. P3'e geri gönderildi (1. geri gönderim).
  - Her koşunun sonunda ve en sonda `VM_DURUM … durum=Off kontrolNoktalari=temiz`.
- **2026-12-22 — P3 geri gönderim 1'in raporu ve lider denetimi (sanal makine öncesi).**
  - **Neden (P3; dayanak Y6-0 kartının "Misafirde taban durum" ölçümü ve Microsoft belgeleri):** `temiz` makinede Windows
    diski kurulumda kendiliğinden şifrelemiş, anahtarı açıkta bırakmış (`FullyEncrypted`, koruma `Off`, koruyucu yok).
    `Enable-BitLocker` böyle birimde korumayı açmaz; koruyucu eklenip koruma ayrıca açılmalıdır. İkinci koşunun `once=` alanı
    bunu kesinleştirecek.
  - **Düzeltme:** `disk-sifrele` önce durumu okur; birim tam şifreliyse yalnız TPM koruyucusu ekler, şifresizse şifrelemeyi
    başlatır. Yeni `disk-korumasi-ac` komutu birim tam şifreliyken korumayı açar. `disk-sifrelendi` ölçütü komuttan önceki ve
    sonraki durumu, koruyucu türlerini ve tam şifreleme süresini taşır; reddedilen komutta ya da koruma 120 saniyede açılmazsa
    bekleme biter.
  - **Lider ölçtü:** `git status --short` P3'ün beş dosyası ve kart · iki test dosyası 241 / 241 · `npm run typecheck` 0 ·
    `npm run lint` 0 · `AYRISTIRMA hata=0` · CR 0 · `apps/web` açık depo ve satır atıf bekçileri 129 / 129.
  - **Güvenlik sınırı (lider okudu):** durumu değiştiren üç komut (`Enable-BitLocker`, `Add-BitLockerKeyProtector`,
    `Resume-BitLocker`) depoda yalnız `misafir-senaryo.ps1` içinde; üç işlevin de (`Komut-DiskSifrele`,
    `Komut-DiskKorumasiAc`, `Komut-DiskSifrelemeDurumu`) ilk iki deyimi `Misafir-Engeli` korumasıdır. `apps/desktop/arac`,
    `apps/desktop/src` ve `.claude/araclar` altında başka hiçbir dosyada `…-BitLocker…`, `manage-bde` ya da
    `Win32_EncryptableVolume` geçmiyor. Koruyucuların yalnız tür adları çıktıya yazılır.
- **2026-12-22 — K-22 ikinci koşu (lider, sanal makine) GEÇTİ.** Kullanıcı onayı "Evet, başlat"; 16:27 – 16:31, boş bellek
  12,3 GB.
  - `KABUL senaryo=K-22 sonuc=gecti sureSn=225` — 9 / 9 ölçüt.
  - `disk-sifrelendi`: `birim=FullyEncrypted koruma=On yuzde=100 koruyucu=Tpm sureSn=7 tamSn=0 once=FullyEncrypted/Off/100/yok
    islem=koruyucu-ekle sonra=FullyEncrypted/Off/100/Tpm acma=tamam`. Neden kesinleşti: `temiz` makinede birim önceden tam
    şifreli, koruma kapalı, koruyucu yok. **Şifreleme süresi: 0 saniye** (birim zaten şifreliydi); korumanın açılması 7 saniye.
  - `windows-degeri` `1` · `saglik-gir` geçti (sağlık kaydı girildi) · `saglik-sayfalari-kilitsiz` 17 adım geçti (Sağlık
    sayfasının iki sekmesi ve öğrenci sayfası; hiçbirinde "kilitli" durumu çizilmedi) · `gunluk-disk-durumu` `acik/1`.
  - Bitişte `VM_DURUM … durum=Off kontrolNoktalari=temiz`.
  - **Evre B KABUL EDİLDİ (P3; K3-1 … K3-5; bir geri gönderim).** K-24 sanal makinede henüz koşulmadı (Evre C adım 7 – 8:
    iki sürüm yayımlandıktan sonra). K-21 ve K-23, K-22 düzeltmesinden önceki betikle koşuldu (P3 o iki senaryoya dokunmadı;
    tam turda yeniden koşacak).
  - **Rehber ↔ senaryo (L-7), ikinci bölüm:** `acil-durum-provasi.md` "Ev bilgisayarında" 1 – 8. adımlar ve "Okula dönüş"
    adımları K-21 ile aynı sırada geçti (yedekten kurulum → yedek klasörü → kayıt ekleme → "Yedek al ve bu kopyayı kapat" →
    kapalı kopya ekranı → okulda "Kopya kapatılırken alındı" yedeğinin geri yüklenmesi). Teslim kapısı 5'in "disk şifrelemesi
    açıkken sağlık sayfaları açılır" yarısı K-22 ile, "kapalıyken kilitlenir" yarısı mevcut senaryolarla ölçülüyor.
  - **Evre B commit'i:** `941a4069` (6 dosya; yalnız yerel).
- **Evre C adım 1 — tam kapılar (lider; 2026-12-22, 16:32 – 17:44; `941a4069` üzerinde, çalışma ağacı temiz):** on üç adımın
  hepsi çıkış kodu `0`; sayılar günlüklerden okundu.
  - `apps/web`: `npx tsc --noEmit` 0 (çıktı boş) · `npm run lint` 0 · `npx vitest run` **412 dosya / 7524 test geçti**
    (90,8 sn) · `npm run build` 0.
  - `apps/desktop`: `npm run typecheck` 0 · `npm run lint` 0 · `npx vitest run` **108 dosya / 2161 test geçti** (1040,7 sn;
    `GOC_TAM migration=293/293`, `SIR_TARAMASI taranan=1707`) · `npm run e2e` **201 / 201 geçti** (41,3 dk; kararsız ya da
    atlanan test yok) · `npm run duman` `DUMAN_OK electron=45.7.0` · `npm run pgtap-kur` `PGTAP_KUR_OK dosya=2 surum=1.3.3` ·
    gömülü pgTAP `PGTAP dosya=116 kirilan=0 toplam=4957 gecen=4957 basarisiz=0 veriDegisti=0` · `npm run ui:tara` 2 / 2
    (3,4 dk; 106 ölçüm) · `npm run ui:dugme` 1 / 1 (5,7 dk; ölü kontrol 0, beklenmeyen ağ ve konsol hatası 0).
  - Koşu sonunda kalan `electron` / `postgres` / `postgrest` süreci 0; çalışma ağacı temiz.
  - Not: Y8-10'da `apps/web`, `packages` ve `supabase` altında değişen dosya yok (`git diff --name-only 2ea77da9..HEAD` bu üç
    klasörde 0 satır); `ui:dugme` raporunun not bölümleri (duyuru ekranında altı sekmenin tıklanamaması, üç "bulunamadı"
    tıklaması, bir etkisiz tıklama) bu kartın değişikliğinden gelmez — kapsam dışı bulgu olarak kullanıcıya bildirildi.
- **Evre C adım 2 – 3 — commit ve gönderim (2026-12-22; kullanıcı: "Evet, commit ve gönder"):** kapı kaydı commit `1774cbfa`
  (öncesinde `acik-depo-bekcisi` 8 / 8); `git log --format=%ae origin/dev..dev` üç commit'te de GitHub'ın gizli adresi;
  `git push origin dev` → `2ea77da9..1774cbfa`; gönderim sonrası yerel `dev` = `origin/dev`, çalışma ağacı temiz.
- **Evre C adım 4 — `ci` koşusu 51090557509 (`1774cbfa`): KIRMIZI.** `web` işi yeşil (8,5 dk). `masaustu` işi kırmızı
  (29 dk): tür denetimi, lint, gömülü pgTAP ve duman adımları yeşil; "Birim testleri" adımı `1 failed | 107 passed (108)`.
  - Düşen dosya `tests/yedek-yonetici.test.ts`, üç test. Kök düşüş tektir: "YG-3 — okuma ve yedek sonrası false; tek satır
    yazılınca true; parola ya da kurtarma anahtarı değişince true" testinde, kurtarma anahtarı yenilendikten ve elle yedek
    alındıktan sonraki `kapanistaGerekliMi()` iddiası `false` beklerken `true` aldı. Öbür ikisi ardıl düşüştür: test, parolayı
    eski değerine döndüren satıra varmadan kesildiği için sonraki iki testte kilit açma `hata: 'yanlis'` verdi
    (`kalanDeneme` 4, sonra 3).
  - Bu kartla ilgisi: Y8-10 `apps/desktop/src` altında dosya değiştirmedi (`git diff --name-only 2ea77da9..HEAD --
    apps/desktop/src` 0 satır) ve bu test dosyasına dokunmadı (değişen dört test dosyası `paket-deneme`, `paket-kurallari`,
    `vm-adim-uret`, `vm-betik-bekcisi`). Aynı test aynı kaynakla yerelde bugün iki tam koşuda geçti (2139 ve 2161 test) ve
    önceki iki `ci` koşusunda (50890336090, 51010776716) yeşildi.
  - Kaynaktan ölçülen düzenek: `yedekYoneticisi` değişikliği veritabanının işlem numarasından okur (`izOku`:
    `pg_current_snapshot()` alt ve üst sınırı; `degistiMi`: numara son yedeğin izinden farklıysa "değişti"). Kümenin ayar
    dosyasına `autovacuum` yazılmıyor (`postgres.ts` `kumeKur` yalnız beş satır ekler), yani PostgreSQL'in kendi bakım işi
    açıktır. **Varsayım (kanıtlanmadı):** yedek ile iddia arasına düşen bir bakım işlemi (otomatik `analyze`) işlem numarası
    harcadı ve iddia `true` döndü; koşucunun yavaşlığı (dosya 195 sn sürdü) pencereyi büyütür. Koşucunun PostgreSQL günlüğü
    elde olmadığı için doğrudan kanıt yok.
  - Sonuç: düşüş bu kartın değişikliğinden gelmiyor; zamanlamaya bağlı bir test iddiası (ve üründe aynı düzeneğin
    "değişiklik yokken kapanışta bir yedek daha alma" yan etkisi) kapsam dışı bulgudur. Lider düzeltme yapmadı; karar
    kullanıcıya taşındı.
  - **Yeniden koşu (kullanıcı: "Evet, yeniden koştur"; `gh run rerun --failed`, 2. deneme): YEŞİL.** `masaustu` işi 25,5 dk;
    birim testleri `108 passed (108)`, `tests/yedek-yonetici.test.ts` 16 / 16 (dosya 82 sn; ilk denemede 195 sn), düşen YG-3
    testi geçti; gömülü pgTAP `dosya=116 … toplam=4957 gecen=4957 basarisiz=0`; `DUMAN_OK`. Kaynak iki denemede aynıdır
    (`1774cbfa`): düşüş zamanlamaya bağlıdır. Koşu GitHub'da yeşil görünür (2. deneme); ilk denemenin kırmızı kaydı durur.
    Testin sağlamlaştırılması bu kartta yapılmadı — ayrı küçük paket, ayrı onay (kapsam dışı bulgu).
- **Evre C adım 3 — `deneme-0.9.1` etiketi (2026-12-22; kullanıcı: "Evet, etiketi at"):** `ci` kaydı yerel commit `bb820781`
  (gönderilmedi; yalnız `.md`). Etiket öncesi ölçüm: `origin/dev`de sürüm `0.9.1`, uzakta yalnız `deneme-0.9.0`, dağıtım
  deposunda yalnız taslak `v0.9.0`. Hafif etiket `deneme-0.9.1` → `1774cbfa`; yalnız etiket gönderildi
  (`git push origin refs/tags/deneme-0.9.1`).
  - **`yayim` koşusu 51111609745: YEŞİL (ilk deneme; 4,5 dk).** `derleme` 2,2 dk (`YAYIM_DENETIM_OK surum=0.9.1 tur=deneme`),
    `taslak` 2,2 dk (`YAYIM_OK surum=0.9.1 taslak=true varlik=3`).
  - Dağıtım deposunda **taslak `v0.9.1`** ("İLK ADIM 0.9.1"; ön sürüm değil), üç varlık: `IlkAdim-Kurulum-0.9.1.exe`
    159 914 034 bayt, `IlkAdim-Kurulum-0.9.1.exe.blockmap` 165 412 bayt, `latest.yml` 347 bayt. Kurucunun SHA-256 özeti
    günlükteki `YAYIM_OZET` satırı ile taslaktaki varlıkta aynıdır (`2c2e5664…7ef2b040`).
  - Taslak dışarıdan görünmüyor: kimliksiz istekte `releases/tags/v0.9.1` ve `releases/latest` uçları `404`. Taslak `v0.9.0`
    yerinde duruyor.
- **Evre C adım 4 — CI kurucusu ve deneme kurucuları (2026-12-22; kullanıcı: "Evet, indir"):**
  - Aynı kaynaktan (`1774cbfa`; çalışma ağacında yalnız bu kart değişik) yeniden üretim, 19:43 – 19:46, yedi adımın hepsi
    çıkış `0`: `derle` → `paket-hazirla` `PAKET_OK dosya=1579 mb=142.6 disBagimlilik=0` (`LISANS_UYARI lisans-beyani-yok
    buffers@0.1.1`) → `paket` → `PAKET_SONRAKI_OK surum=0.9.2` → `PAKET_DENEME_OK tur=goclu surum=0.9.4 ekGoc=3` ·
    `tur=bozuk surum=0.9.3 ekGoc=2` · `tur=yavas surum=0.9.2 ekGoc=1`.
  - CI kurucusu `gh release download v0.9.1` ile boş bir geçici klasöre indirildi: `IlkAdim-Kurulum-0.9.1.exe`
    159 914 034 bayt; SHA-256 taslaktaki varlığın özetiyle aynı (`2c2e5664…7ef2b040`), SHA-512 `latest.yml` içindeki
    değerle aynı. Dosya `.bin\paket\IlkAdim-Kurulum-0.9.1.exe` üzerine kopyalandı (yerel derleme 159 918 031 bayttı);
    kopyanın özeti yeniden ölçüldü, aynı. Hiçbir kurucu bu bilgisayarda çalıştırılmadı.
- **Evre C adım 5 — tam tur (2026-12-22, 19:50 – 22:00; kullanıcı: "Evet, arşivle ve başlat"): 22 senaryo geçti, K-23 KALDI.**
  - Öncesi: `y8-10-p3` işçi oturumu arşivlendi; boş bellek 11,49 GB; makine `durum=Off kontrolNoktalari=temiz`; kalan süreç 0.
    Taban kurucu CI'nın `0.9.1` dosyası, deneme kurucuları aynı kaynaktan.
  - Son satır: `KABUL senaryo=hepsi sonuc=kaldi sureSn=7802`. Sonrası: `VM_DURUM … durum=Off kontrolNoktalari=temiz`, geçici
    kontrol noktası kalmadı, kalan süreç 0.
  - Senaryo süreleri (sn; sonuç dosyalarından): K-1 85 · K-2 153 · K-3 272 · K-4 184 · K-5 259 · K-6 182 · K-7 185 · K-8 185 ·
    K-9 272 · K-10 288 · K-11 1048 · K-12 619 · K-13 376 · K-14 103 · K-15 335 · K-16 256 · K-17 302 · K-18 296 · K-19 395 ·
    K-20 402 · K-21 597 · K-22 222 — hepsi `gecti`. K-23 787, `kaldi`.
  - K-5 açılış süresi: `acilis-suresi-ms` = `sureMs=4896` (sınır 5000; geçti, pay 104 ms).
  - **K-23'ün düşüşü.** Birinci yarı (güncelleme göçünün ortasında elektrik kesintisi): `ogrenci-kur`, `dosya-yukle`,
    `guncelleme-cikis-kodu` (0), `goc-yedegi-alindi`, `kesinti-goc-icinde` (`hazir=1/1`), `goc-sonrasi-acildi` (`hazir`),
    `goc-uygulandi` (`kurulum=mevcut uygulanan=1`), `yeni-surum` ve `goc-sonrasi-dosyalar-ayni` (`dosya=2/2 ozetAyni=True`)
    geçti. Kalan ilk ölçüm `goc-sonrasi-kilit`: `SURUCU_HATA adim=1 islem=bekle neden=bulunamadi` ("İLK ADIM kilitli" başlığı
    300 saniyede gelmedi). Sonraki altı kalış (`goc-sonrasi-kayit`, `yedek-al`, `ikinci-ogrenci-kur`, `dosya-sil`,
    `iki-veri-farkli`, `geri-yukleme-basladi`) aynı nedene bağlı ardıl düşüştür; senaryonun ikinci yarısı (geri yüklemenin
    ortasında kesinti) hiç koşmadı.
  - Kanıt: ekran görüntüsünde (`K-23.png`) program penceresi açık, içi boş beyaz. Program günlüğünde kesintiden sonraki
    açılışın 0,5 saniye sonrasında tek hata kaydı var: `konsol-hata`, kaynak `circle-alert-DkjbMirr.js`, satır 1 (ileti
    metni günlüğe yazılmaz). Aynı günlükte arka uç sağlıklı: `goc-yedegi durum=var`, `arka-uc-hazir kurulum=mevcut
    uygulanan=1`, günlük yedek alındı. PostgreSQL günlüğü kesintiden sonra kendiliğinden kurtarma yapıp açıldı. Güncellemeden
    sonraki ilk açılışta (kesintiden önce) `konsol-hata` kaydı yok; öbür 22 senaryonun günlüklerinde de yok.
  - Okuma (lider; kanıtlanmadı — makine `temiz` noktasına döndüğü için misafirdeki dosyalar ölçülemedi): arayüz dosyaları
    kurulum klasöründe `resources\web` altında ayrı dosyalardır ve `app://` şemasından diskten okunur. Kurucu 21:51:03'te
    bitti, elektrik yaklaşık 47 saniye sonra kesildi; Windows'un henüz diske yazmadığı bir arayüz parçası (bu dosya ya da
    ithal ettiği parça) kesintide bozuldu, kapı sayfasının modülleri yüklenemedi, pencere boş kaldı. Betiğin kendi notu bu
    riski tanıyor ("kesintiden önceki 15 saniye Windows'un yeni program dosyalarını diske yazması içindir"); bu koşuda 15
    saniye yetmedi. Aynı senaryo 16:17'de tek başına geçmişti.
  - Okul verisi açısından: göç uygulandı, kayıtlar ve dosyalar yerinde. Açık kalan iki soru: (1) K-23 betiği kesintiden
    önce misafirin diskini açıkça boşaltmalı mı (senaryonun konusu göç ve geri yükleme; kurucunun yazdığı dosyalar değil);
    (2) program dosyası bozulduğunda programın boş pencereyle kalması ürün kusuru sayılıp ayrı kartla mı sağlamlaştırılmalı
    (açılışta kendi dosyalarını denetleme ve "programı yeniden kurun" iletisi). Kart kuralı gereği lider durdu; düzeltme
    yapılmadı, karar kullanıcıda.
- **K-23 yinelemesi (2026-12-22, 22:06 – 22:19; kullanıcı: "Evet, yinele"; hiçbir şey değiştirilmeden, tek başına): yine
  KALDI, aynı yerde.** `KABUL senaryo=K-23 sonuc=kaldi sureSn=787`; sonrası `VM_DURUM … durum=Off kontrolNoktalari=temiz`,
  kalan süreç 0. Kalan ölçümler ilk koşudakiyle aynı yedi ölçüm; ilk kalış yine `goc-sonrasi-kilit`. Ekran görüntüsü yine
  boş beyaz pencere. Program günlüğünde kesintiden sonraki açılışın 0,5 saniye sonrasında yine tek `konsol-hata`, yine
  kaynak `circle-alert-DkjbMirr.js`, satır 1. Arka uç yine sağlıklı (`arka-uc-hazir kurulum=mevcut uygulanan=1`).
  - Bu koşuda kesintinin dosya bozduğu doğrudan görüldü: program günlüğünde 651 boş bayt var (kesintiden hemen önce yazılan
    satırların yeri), açılışta `yedek-ayari-bozuk` uyarısı yazıldı ve göç yedeği yeniden alındı (`goc-yedegi durum=alindi`;
    ilk koşuda `durum=var` idi). Üçü de kesintiden en çok 20 saniye önce yazılmış dosyalardır; program üçünü de sorunsuz
    karşıladı.
  - Sonuç: düşüş tek seferlik bir zamanlama kazası değil; bugünkü kurucularla iki koşuda iki kez, aynı dosyada yinelendi
    (16:17'deki geçen koşu önceki derlemenin kurucularıylaydı). Arayüz dosyasının kesintide bozulduğu okuması güçlendi ama
    hâlâ dolaylı: kurulum klasöründeki dosyalar kesintiden önce ve sonra ölçülmedi. Düşen ilk koşunun kanıt dosyaları
    liderin geçici klasöründe saklı.
- **Ek paket P5 — K-23 teşhis ölçümü (2026-12-22; kullanıcı: "Evet, teşhis ekle"; işçi `y8-10-p5`, Opus 5.6, efor `high`).**
  Dosyalar: `apps/desktop/arac/vm/vm-kabul.ps1` (yeni saf işlev `Program-Dosyalari-Olcutu`; `Senaryo-K23`ün birinci
  yarısında kurulum klasörünün `resources\web` özeti kesintiden önce — var olan 15 saniyelik beklemenin içinde, kesinti anı
  kaymadan — ve makine açıldıktan sonra alınır; yeni ölçüm `kesinti-sonrasi-program-dosyalari`, beklenen `ozet ayni`) ve
  `apps/desktop/tests/vm-betik-bekcisi.test.ts` (yalnız K-23 akış listesine iki özet adımı ve yeni ölçümün adı). Lider
  ölçümü: fark yalnız bu iki dosyada (44 + 5 satır); bekçi testi 161 / 161; betikte ayrıştırma hatası 0; ASCII dışı bayt 0.
  Ürün koduna dokunulmadı; çare eklenmedi.
- **Teşhis ölçümlü K-23 (22:27 – 22:39): okuma KANITLANDI.** `KABUL senaryo=K-23 sonuc=kaldi sureSn=751`; sonrası
  `VM_DURUM … durum=Off kontrolNoktalari=temiz`, kalan süreç 0.
  - `kesinti-sonrasi-program-dosyalari` = `dosya=288/288 ozetAyni=False ozetSn=2.6 farkli=288`; listelenen on dosyanın
    hepsinde boyut aynı, `sifir=evet` (`acilis.html` 3838 bayt dahil). Yani kesintiden sonra arayüz klasöründeki 288 dosyanın
    288'i yerinde ve doğru boyutta, ama içleri sıfır bayt. Kesintiden önceki özet 2,6 saniye sürdü; kesinti anı kaymadı.
  - Bu koşuda kurucunun bitişi (22:31:04) ile kesinti (22:31:22 dolayı) arası yaklaşık 20 saniyeydi ve dosyaların tamamı
    boştu; önceki iki koşuda ara yaklaşık 50 saniyeydi ve kapı sayfası yüklenebilmiş, tek bir parça bozuk kalmıştı. Windows
    kurucunun yazdığı dosyaları diske gecikmeli yazıyor; `web` klasörü kurucunun en son yazdığı klasördür (ek kaynakların
    sırası: `goc`, `nobetci`, `postgresql`, `postgrest`, `taklit`, `web`).
  - Arka uç bu koşuda da sağlıklı: göç uygulandı, kayıtlar ve dosyalar yerinde (`goc-uygulandi`, `yeni-surum`,
    `goc-sonrasi-dosyalar-ayni` geçti). Kalan öbür yedi ölçüm boş pencerenin ardıl düşüşüdür.
  - **Bulgu (ürün; Y8-10'da düzeltilmez):** güncellemenin kurulmasından sonraki ilk bir dakika içinde elektrik kesilirse
    programın arayüz dosyaları boş kalabilir; program hiçbir ileti göstermeden boş pencereyle açılır. Okul verisi etkilenmez;
    çare programı yeniden kurmaktır. Olası sağlamlaştırmalar (ayrı kart, ayrı onay): kurucunun yazdığı dosyaları kurulum
    sonunda diske boşaltması; programın açılışta kendi dosyalarını denetleyip "programı yeniden kurun" iletisi göstermesi;
    rehbere bir satır.
- **P5 ek iş — kesintiden önce kurulum klasörünü diske yazdırma (2026-12-22; kullanıcı: "Evet, ekle ve koştur"; aynı işçi).**
  `vm-kabul.ps1`e yeni işlev `Kurulum-Dosyalarini-Yazdir` (misafirde yalnız kurulum klasörünün dosyalarını yazma erişimiyle
  açıp arabelleğini diske boşaltır; bütün birim boşaltılmaz, veri köküne dokunulmaz; açılamayan dosya sayılır ve atlanır) ve
  yeni ölçüm `kurulum-dosyalari-diske-yazildi`; bekçi testinde yalnız K-23 akış listesi. Lider ölçümü: fark yine yalnız iki
  dosyada; bekçi testi 161 / 161; ayrıştırma hatası 0; ASCII dışı bayt 0.
- **K-23, diske yazdırmayla (22:47 – 22:59): birinci yarı GEÇTİ, ikinci yarıda yeni düşüş.**
  `KABUL senaryo=K-23 sonuc=kaldi sureSn=695`; sonrası `VM_DURUM … durum=Off kontrolNoktalari=temiz`, kalan süreç 0.
  - Birinci yarı (göç ortasında kesinti) baştan sona geçti: `kurulum-dosyalari-diske-yazildi` =
    `dosya=1656 yazilan=1630 acilamayan=26 sureSn=2.1`; `kesinti-sonrasi-program-dosyalari` =
    `dosya=288/288 ozetAyni=True ozetSn=3.1`; pencere açıldı, kilit açıldı, göç uygulandı, kayıt ve dosyalar yerinde.
  - İkinci yarı (geri yüklemenin ortasında kesinti) ilk kez koştu. Geçenler: `yedek-al`, `ikinci-ogrenci-kur`, `dosya-sil`,
    `iki-veri-farkli`, `geri-yukleme-basladi`, `kesinti-geri-yukleme-icinde`, `kesinti-sonrasi-acildi` (`dogrudan`),
    `yarim-klasor-yok`, `uac-istemi`. Kalanlar: `kesinti-sonrasi-kilit` (`SURUCU_HATA adim=5 islem=bekle neden=bulunamadi`:
    parola yazıldı, "Kilidi aç" basıldı, "Genel Durum" başlığı gelmedi) ve ona bağlı `veri-karismadi`
    (`durum=karisik ikiOgrenci=False tekOgrenci=False eskiDosyalar=True yeniDosyalar=False`: iki öğrenci denetimi de
    "Öğrenciler" bağlantısını bulamadığı için koşamadı; dosyalar geri yüklemeden hemen önceki hâlinde).
  - Neden (kaynaktan okundu): program günlüğünde kesintiden sonraki açılışta `yedek-ayari-bozuk` uyarısı var, ardından
    `kilit-acildi`. `apps/desktop/src/cekirdek/yedek/ayar.ts` `ayarOku` bozuk ayarı boş ayar sayar; boş ayarda
    `klasorSorulacakMi()` doğrudur ve açılış durumu (`apps/desktop/src/ana/giris.ts`) kilit açılınca uygulamaya değil
    "Yedekler nereye kopyalansın?" sorusuna gider. Sürücünün adım dosyası bu ekranı beklemiyor. Program tasarlandığı gibi
    davrandı; okul verisinde bozulma görülmedi (PostgreSQL günlüğü: küme geri yükleme için 19:55:24'te temiz kapanmış,
    kesintiden sonra kurtarmasız açılmış; günlük yedek alınmış, dosya sayısı 1). Veritabanının hangi hâlde açıldığı bu koşuda
    ölçülemedi.
  - **İkinci bulgu (ürün; Y8-10'da düzeltilmez):** yedek ayarı dosyası (`yedek.json`: seçilen yedek klasörü, son yedek
    bilgisi) kesintiden sonra dört koşunun üçünde bozuk okundu — `ayarYaz` geçici dosyaya yazıp diske indirdikten sonra
    yeniden adlandırdığı hâlde. Sonuç: program seçilmiş yedek klasörünü unutur ve yeniden sorar; kullanıcı fark etmeden
    "Şimdilik geç" derse kopyalar durur. Nedeni ölçülmedi. Birinci bulguyla aynı sağlamlaştırma kartının konusu.
- **P5 ikinci ek iş — kesintiden sonra yedek klasörü sorusu (2026-12-22; kullanıcı: "Evet, uyarla ve koştur", dosya listesi
  genişleyince "Evet, ekle"; aynı işçi).** Dosyalar: `apps/desktop/arac/vm/vm-kabul.ps1` (yeni `Kesinti-Kilidi-Ac`,
  `Soru-Durumu`, `Yedek-Sorusu-Olcutu`; K-23'ün kesinti sonrası iki kilit açılışı), `apps/desktop/arac/vm/adim-uret.ts` (üç
  yeni adım dosyası: `kilit-acilir.json`, `yedek-sorusu.json`, `panel-bekle.json`; metinler uygulamanın sabitlerinden),
  `apps/desktop/tests/vm-adim-uret.test.ts`, `apps/desktop/tests/vm-betik-bekcisi.test.ts`. `surucu.spec.ts` değişmedi. Yeni
  ölçümler `goc-sonrasi-yedek-sorusu` ve `kesinti-sonrasi-yedek-sorusu`: soru geldiyse o açılışta `yedek-ayari-bozuk` kaydı
  olmalı, gelmediyse olmamalı. Öbür senaryoların `kilit-panel.json` adımı değişmedi. Lider ölçümü: fark yalnız bu dört
  dosyada (177 ekleme, 10 çıkarma); iki bekçi testi 242 / 242; `npm run typecheck` 0; `npm run lint` 0; ayrıştırma hatası 0;
  ASCII dışı bayt 0.
- **K-23 (23:14 – 23:24): GEÇTİ.** `KABUL senaryo=K-23 sonuc=gecti sureSn=590`; 30 ölçümün 30'u geçti; sonrası
  `VM_DURUM … durum=Off kontrolNoktalari=temiz`, kalan süreç 0.
  - Birinci yarı: `kurulum-dosyalari-diske-yazildi` = `dosya=1656 yazilan=1631 acilamayan=25 sureSn=2.5`;
    `kesinti-sonrasi-program-dosyalari` = `dosya=288/288 ozetAyni=True`; `goc-sonrasi-yedek-sorusu` =
    `soruldu=evet bozukKayit=1` (yedek ayarı bu kesintide de bozuldu, program klasörü yeniden sordu, betik geçti);
    `goc-uygulandi`, `goc-sonrasi-kayit`, `goc-sonrasi-dosyalar-ayni` geçti.
  - İkinci yarı: `kesinti-geri-yukleme-icinde` = 0, `kesinti-sonrasi-acildi` = `dogrudan`, `kesinti-sonrasi-yedek-sorusu` =
    `soruldu=hayir bozukKayit=0`, `veri-karismadi` =
    `durum=eski ikiOgrenci=True tekOgrenci=False eskiDosyalar=True yeniDosyalar=False` (program geri yüklemeden hemen önceki
    veriyle, bütün olarak açıldı), `yarim-klasor-yok` = `artik=` (boş).
  - Bugünkü kurucularla K-23: beş koşu; ilk üçü betiğin ölçmediği iki yan etki yüzünden kaldı (program dosyalarının
    gecikmeli yazımı, yedek ayarının bozulması), dördüncüsü birincisi giderilince ikinciye takıldı, beşincisi geçti. İki yan
    etki de ürün bulgusu olarak yukarıda kayıtlıdır.
  - Adım üreticisi değiştiği için sürücü pencere testleri de koşuldu (23:25 – 23:37, sanal makine kapalıyken):
    `npx playwright test surucu` → `5 passed (11.9m)`, çıkış 0; kalan süreç 0.
  - Açık: (1) "tam turda 22 senaryo + K-23 tek başına" sonucunun adım 5'in ölçütü ("23 senaryoda `sonuc=gecti`") yerine
    sayılıp sayılmayacağı kullanıcı kararıdır; (2) iki ürün bulgusu için sağlamlaştırma kartının zamanı.
- **Yerel commit `07e92f29` (2026-12-22; kullanıcı: "Evet, commit at"):** P5'in dört dosyası ve kartın kayıtları. Öncesinde
  `acik-depo-bekcisi` 8 / 8; yazar ve gönderen adresi GitHub'ın gizli adresi. Gönderilmedi.
- **Sapma — adım 5'in ölçütü (kullanıcı kararı 2026-12-22: "Evet, say"):** "tek turda 23 senaryoda `sonuc=gecti`" yerine
  "tam turda 22 senaryo (19:50 – 22:00) + betik uyarlandıktan sonra K-23 tek başına (23:14 – 23:24)" sayıldı. Dayanak: betik
  yalnız `Senaryo-K23`te ve onun yardımcılarında değişti; öbür senaryoların akış listeleri bekçi testinde aynı kaldı
  (242 / 242). **Adım 5 KAPANDI.** `spike/yerel-windows/` klasörünün silinme koşulu (K-Y8-47 (a): tam tur geçince) bu
  kararla sağlanmış sayılır; silme P4'tedir.
- **Adım 6 — `v0.9.0` yayımı ve K-24 (hedef 0.9.0), 2026-12-23.** Kullanıcı `v0.9.0` taslağını yayımladı ("Yayımladım,
  başlat"). Lider doğrulaması (kimliksiz istek): dağıtım deposunun son sürümü `v0.9.0`, taslak değil; varlıklar
  `IlkAdim-Kurulum-0.9.0.exe`, `.blockmap`, `latest.yml`; `v0.9.1` hâlâ taslak. K-24 (00:05 – 00:09; öncesinde makine
  `Off` / `temiz`, kalan süreç 0, boş bellek 12,3 GB): `-TabanKurucu .bin\paket-ci\IlkAdim-Kurulum-0.9.0.exe -HedefSurum 0.9.0`
  → `KABUL senaryo=K-24 sonuc=gecti sureSn=236`; 11 ölçümün 11'i geçti: `ag-acik` = `acik=1 kapali=0`, `acilis-surumu` =
  `0.9.0`, `denetle-guncel` = `SURUCU_OK adim=4`, `denetim-sonucu-guncel` = `once=0 sonra=1`, `reddedilen-istek-yok` = 0,
  `dosyalar-ayni` = `dosya=2/2 ozetAyni=True`. Program günlüğü: `guncelleme-denetim` `kendiliginden` → `guncel`, `elle` →
  `guncel`. Sonrası `VM_DURUM … durum=Off kontrolNoktalari=temiz`, kalan süreç 0. Sırada: kullanıcı `v0.9.1` taslağını
  yayımlar → K-24 `-HedefSurum 0.9.1` (program gerçek adresten 0.9.1'i indirip kurmalı).
- **Adım 6 (devam) — `v0.9.1` yayımı ve K-24 (hedef 0.9.1), 2026-12-23.** Kullanıcı `v0.9.1` taslağını yayımladı
  ("Yayımladım, başlat"). Lider doğrulaması (kimliksiz istek): son sürüm `v0.9.1`, taslak değil; varlıklar
  `IlkAdim-Kurulum-0.9.1.exe`, `.blockmap`, `latest.yml`. K-24 (00:12 – 00:18; öncesinde makine `Off` / `temiz`, kalan
  süreç 0, boş bellek 12,9 GB): `-TabanKurucu .bin\paket-ci\IlkAdim-Kurulum-0.9.0.exe -HedefSurum 0.9.1` →
  `KABUL senaryo=K-24 sonuc=gecti sureSn=350`; 18 ölçümün 18'i geçti: `guncelleme-kur` = `SURUCU_OK adim=7`,
  `kendiliginden-acildi` = `acildi`, `guncelleme-kurulum-adimlari` = `yedek=tamam durdurma=tamam kurucu=tamam`,
  `guncelleme-yedegi` = `once=0 sonra=1`, `kurtarmasiz-acildi` = `kurtarma=0 … kurulum=mevcut sureMs=13615`,
  `kayit-yerinde` = `SURUCU_OK adim=2`, `acilis-surumu` = `0.9.1`, `denetim-sonucu-guncel` = `once=0 sonra=1`,
  `reddedilen-istek-yok` = 0, `dosyalar-ayni` = `dosya=2/2 ozetAyni=True`, `uac-istemi` = `False`. Program günlüğü:
  denetim `yeni` (0.9.1) → indirme 40 sn'de `tamam` → güncelleme yedeği → `yedek` / `durdurma` / `kurucu` adımları `tamam`
  → yeniden açılış → elle denetim `guncel`. Sonrası `VM_DURUM … durum=Off kontrolNoktalari=temiz`, kalan süreç 0.
  **Gerçek adresten güncelleme kanıtı tamam; K-24'ün iki yönü geçti. Adım 6 ve 7 KAPANDI.** Sırada: ev provası (Ek B;
  kullanıcı yapar, Claude kapalıyken).
- **Kullanıcı kararı (2026-12-23):** K-23'ün iki ürün bulgusu için sağlamlaştırma Y8'de yapılmaz; Y9 girdisi olarak
  yazıldı ("Kapsam dışı" bölümü).
- **Yerel commit `f9faf810` ve gönderim (2026-12-23; kullanıcı: "Evet, commit at", "Evet, gönder").** Öncesinde
  `acik-depo-bekcisi` ve `satir-atif-bekcisi` 129 / 129; `git log --format=%ae origin/dev..dev` üç commit'te de GitHub'ın
  gizli adresi. Gönderim: `1774cbfa..f9faf810 dev -> dev` (üç commit: `bb820781`, `07e92f29`, `f9faf810`; beş dosya —
  `adim-uret.ts`, `vm-kabul.ps1`, `vm-adim-uret.test.ts`, `vm-betik-bekcisi.test.ts`, bu kart; ürün kodunda fark 0 dosya).
- **`ci` koşusu 51247584661, ilk deneme: KIRMIZI.** `web` işi yeşil. `masaustu` işinde tür denetimi, lint, gömülü pgTAP ve
  duman yeşil; "Birim testleri" adımı kırmızı: 108 dosyanın 106'sı, 2162 testin 2158'i geçti, 3 düştü (1 atlandı).
  - `tests/yedek-yonetici.test.ts` — `YG-3 — okuma ve yedek sonrası false; …` ve `YG-3 — yedek sürerken yazılan satırdan
    sonra true`: `expected true to be false`. İlki, önceki gönderimin ilk denemesinde düşen testle aynıdır.
  - `tests/arka-uc.test.ts` — `arka uç açıkken oturum sonu sorusu: küme temiz durur (shut down); …`:
    `expected 'shutting down' to be 'shut down'` (küme durumu, kapanış bitmeden okundu). Bu dosyanın seyrek düşmesi
    "Kapsam dışı" listesinde kayıtlıdır.
  - Teşhis: üç düşüş de zamanlamaya bağlı iddialardadır. Bu gönderim iki test dosyasına da ürün koduna da dokunmadı;
    gönderimin değiştirdiği iki test dosyası geçti (`vm-betik-bekcisi` 161, `vm-adim-uret` 81). Adım bu koşuda 27 dk 34 sn
    sürdü (önceki gönderimde kırmızı deneme 24 dk 15 sn, yeşil deneme 22 dk 9 sn): koşucu yavaşladıkça düşüş artıyor.
    Yerelde aynı testler tam kapı koşusunda geçmişti (108 dosya / 2161 test).
  - Kapsam dışı bulgu (Y9 girdisi adayı): YG-3 iddialarının ve `arka-uc` oturum sonu iddiasının zamanlamadan bağımsız
    yazılması; iki gönderimin ikisinde de ilk deneme bu yüzden kırmızı bitti.
- **`ci` koşusu 51247584661, ikinci deneme: YEŞİL (kullanıcı: "Evet, yeniden koştur"; yalnız düşen iş, kod değişmeden).**
  `masaustu` işinin bütün adımları `success`: tür denetimi, lint, birim testleri (23 dk 39 sn), gömülü pgTAP, duman; `web`
  işi ilk denemeden yeşil. Koşu sonucu `success`. `origin/dev` = `f9faf810`.
- **Adım 8 — ev provası (2026-12-23; kullanıcı, Claude kapalıyken).** Kullanıcı bildirimi: "Prova yapıldı ve tüm adımlar
  oldu" (Ek B'nin on iki adımı; fark bildirilmedi, rehber düzeltmesi çıkmadı). Lider doğrulaması (yalnız okuma):
  `C:\ProgramData\IlkAdim` yok; kurulum klasörü (`%LOCALAPPDATA%\Programs\IlkAdim`) yok; çalışan `IlkAdim` / `postgres` /
  `postgrest` süreci 0; Windows kaldırma kaydı 0; Başlat menüsü ve masaüstü kısayolu 0. Yedek klasöründeki deneme
  dosyalarının silindiği kullanıcı beyanıdır (klasör lidere bildirilmedi, ölçülmedi). **Adım 8 KAPANDI.**
- **Adım 9 — KVKK karşılığı (lider, 2026-12-23).** `docs/runbooks/kvkk-2018-10-karsilik.md` satırlarının bu turdaki ölçümü:
  - **3a (şifreli saklama; şifreleme açık değilse sağlık bilgisi kilitlenir).** Şifreleme AÇIK yön: K-22 — `disk-sifrelendi`
    (`birim=FullyEncrypted koruma=On yuzde=100 koruyucu=Tpm`), `saglik-gir` (`SURUCU_OK adim=10`),
    `saglik-sayfalari-kilitsiz` (`SURUCU_OK adim=17`; gezilen hiçbir sayfada kilitli başlığı yok), `gunluk-disk-durumu`
    (`acik/1`). Şifreleme KAPALI yön (kilitli durumu) sanal makine turunun ölçütü DEĞİLDİR; karşılığı pencere testidir
    (`apps/desktop/tests/e2e/saglik-kilidi.spec.ts`, 13 test; tam kapı koşusunda 201 / 201 içinde). Ev provasının 5. adımı
    (kullanıcı): "oldu". Yedek dosyasının şifreli oluşu: K-20 (yedekten temiz makineye kurulum, parola ve kurtarma anahtarı
    yolu) geçti.
  - **3c (işlem kaydı).** K-13 — `imha-onay` (`SURUCU_OK adim=6`) ve `imha-onay-kaydi` (`1`; onaylanan imha işlem kaydına
    düşer). Satırın değiştirilemezliği gömülü pgTAP'tedir (`74_g26_erisim_logu.sql`; tam kapıda 116 dosya / 4957 iddia).
    K-10 — `tanilama-kisi-bilgisi` (`bilgisayar=yok kullanici=yok okul=yok ogrenci=yok`): tanılama dosyası kişi bilgisi
    taşımaz.
  - **Bilinen eksikler (Y9 girdisi; tablonun açık maddeleriyle aynı):** işlem kaydı her işlemi kapsamaz ve kişiyi ayırt
    etmez (açık madde 4 ve 10; "Kapsam dışı" listesinde vardı) · okul bilgisayarında BitLocker açılmadı (açık madde 9; 🔒) ·
    şifrelemesi kapalı sanal makinede "kilitli" durumunu ölçen kabul turu ölçütü yok ("Kapsam dışı" listesine eklendi).
  **Adım 9 KAPANDI.**
- **Adım 10 — P4 (2026-12-23; işçi `y8-10-p4`, Opus 5.6, efor `medium`; açılışta model ve efor doğrulandı).**
  - Yapılan: `apps/desktop/README.md` (deneme kurucuları, `vm-kabul.ps1` satırı, K-18 … K-24 ölçütleri, ölçülen süreler,
    yayım bölümü) · `teknik-mimari.md` (§0 "Bugünkü durum", §1 Y1 notu ve Y8 ✅, §12.5, §21.9 sürüm, §21.10, yeni §21.22
    "Y8 kabul turu: K-18 … K-24 ve deneme kurucuları" ve "Bilinen sınır" paragrafı; §19'a dokunulmadı) ·
    `docs/runbooks/yedek-ve-geri-yukleme.md` "Bozuk güncellemeden dönüş" 5. adım (iki yedek adı; kaynaktaki metinle aynı) ·
    `apps/desktop/tests/vm-betik-bekcisi.test.ts` (`DENEME_VM` kalktı; iki VB-1 testi sabit SHA-256 özeti ve dokuz sabit
    değerle karşılaştırır — lider kararı; öbür iddialar aynı) · `spike/yerel-windows/` silindi (K-Y8-47 (a): izlenen 100
    dosya `git rm`, izlenmeyen yaklaşık 3,5 GB diskten; işçi silmeden önce şablonun iki kopyasının özetinin aynı olduğunu,
    dokuz sabitin aynı olduğunu ve klasörü kullanan süreç bulunmadığını ölçtü).
  - İki ek iş (aynı işçi, aynı iki dosya; dosya listesi değişmedi): işçinin kapsam dışı bulgularından belge olanlar —
    §0 tarihi ve aşama durumu, §21.9 sürümü (0.9.1), README yayım bölümü, ekran turu adres sayısı (doğrusu 31:
    `tur-beklenen.json` 31 kayıt, `TUR_ADRES_SAYISI = 31`; §21.10'da üç yer ve README K-12 düzeltildi), §0'da internet
    cümlesi ("kura rastgeleliği ve programın güncellemesi").
  - Lider ölçümü (son hâlde): `git status --short` yalnız dört paket dosyası, 100 `spike/` silmesi ve bu kart · K4-1 `0` ve
    klasör yok · K4-2 `ETIKET_DENETIM bulunmayan=0` · K4-3 `"isaretsiz":0` · K4-4 web bekçileri (dört dosya) 148 / 148,
    `vm-betik-bekcisi` 161 / 161 (`ci-bekcisi` ve `yayim-bekcisi` ile 289 / 289) · K4-5 boş · K4-6 `6 5 2 4 3 5 4` ·
    `npm run typecheck` 0 · `npm run lint` 0 · `git diff --check` temiz · `teknik-mimari.md` farkının §19 aralığındaki
    parça sayısı 0 · sabit özet dosyanın özetiyle aynı · README'deki süre sınırları (25 dk; K-21 40, K-22 45; `hepsi` 300)
    ve üç komut kaynakla aynı. **P4 KABUL EDİLDİ.**
  - Kapanışa kalanlar (lider): `CLAUDE.md` hâlâ "on yedi senaryo, yaklaşık 85 dakika" ve `v0.9.0` taslağı diyor (adım 11).
  - Yerel commit `d1410bf7` (kullanıcı: "Evet, commit at"; 105 dosya: dört paket dosyası, kart, 100 silme).
- **Adım 10 (devam) — dağıtım deposu tanıtım metni (K-Y8-48 (a); 2026-12-23).** Öncesi: dağıtım deposunda tek dal `main`,
  tek dosya 18 baytlık `README.md` (yalnız deponun adı). Lider sekiz satırlık taslağı sundu (ne olduğu, indirme, kurulum
  rehberi ve kaynak kod bağlantıları, "0.9.x sürümleri deneme sürümüdür; okullara dağıtılmaz"); kullanıcı: "Evet, gönder".
  Gönderim GitHub'ın içerik ucuyla tek commit: `ba7323be` (yazar ve gönderen adresi GitHub'ın gizli adresi). Doğrulama:
  depodaki metin taslakla bayt bayt aynı; üç bağlantı açılıyor; sürümler değişmedi (son sürüm `v0.9.1`, taslak değil);
  dağıtım deposunda iş akışı yok. Not: son cümle teslimde (1.0.0) güncellenir — Y10 girdisi. **Adım 10 KAPANDI.**
- **Adım 11 — Y8 kapanışı (lider, 2026-12-23).** Yazılanlar:
  - `CLAUDE.md`: kural değişikliği takvimine Y8-10 maddesi (yirmi üç senaryo, gerçek adresten güncelleme, deneme
    klasörünün silinmesi, "kabul turunda bulunan ürün kusuru aynı kartta düzeltilmez", "sürücüye yeni ekran öğreten iş adım
    üreticisini de dosya listesine alır") · masaüstü maddesinde deneme kurucuları, yirmi üç senaryo / yaklaşık 130 dakika /
    300 dakika sınırı ve K-24'ün çağrısı · "Süreç: push/deploy" bölümü yayım hattına göre yeniden yazıldı (MVP / Netlify
    anlatımı ve "prod'a migration" cümlesi kalktı; dal politikasında `main` teslimde açılır; yayım hattının adımları; etiket,
    yayım ve dağıtım deposuna yazım onaya bağlı; kırmızı `ci` koşusu yalnız teşhisten sonra, onayla ve bir kez yeniden
    koşturulur) · "Hesap/altyapı durumu"nda iki deneme sürümünün yayımda oluşu, dağıtım deposu tanıtımı ve `ci`nin
    zamanlamaya bağlı düşüşü.
  - `teknik-mimari.md` §19: 2026-12-23 Y8-10 / Y8 kapanış satırı.
  - Aşama planı (`2026-12-16-y8-dagitim-ve-veri-guvenligi-plani.md`): "KAPANDI 2026-12-23" notu, Y8-10 kararları, Y9'a
    devralınan girdilere işaret.
  - Yol haritası: §1 Y8 satırı (gerçek 12 koşu, ✅), §2 "Y9 — Görünüm" altında Y8'den devralınan girdiler, §6 Y8 satırı.
  - Y9 girdilerine lider eklemesi (kullanıcıya bildirildi): zamanlamaya bağlı testlerin sağlamlaştırılması (YG-3 ve
    `arka-uc` oturum sonu) ve `ui:dugme` bulguları.
  - Hafıza konu dosyası ve indeks satırı; `graphify update .`.
- **Kapanış commit'i ve gönderimi (2026-12-23).** Kapanış commit'i `83a78963` (kullanıcı: "Evet, commit at"). Gönderim
  `f9faf810..83a78963  dev -> dev` (kullanıcı: "Evet, gönder"; iki commit: `d1410bf7`, `83a78963`; ikisi de GitHub'ın gizli
  adresiyle, uzak dalda yeni commit yoktu). `ci` koşusu 51269776289, ilk deneme: `web` yeşil, `masaustu` KIRMIZI — "Birim
  testleri" adımında 1 düşüş (107 dosya geçti, 2160 test geçti): `tests/yedek-yonetici.test.ts` YG-3 "yedek sürerken yazılan
  satırdan sonra true", `expected true to be false` (ilk `kapanistaGerekliMi()` iddiası). Teşhis: önceki iki gönderimde de
  görülen zamanlamaya bağlı düşüşle aynı test ve aynı iddia; gönderimin `apps` altında dokunduğu iki dosya
  (`apps/desktop/README.md`, `tests/vm-betik-bekcisi.test.ts`) bu testle ilgisiz ve bekçi testi geçti; ürün kodu değişmedi.
  Y9 girdisi (zamanlamaya bağlı testlerin sağlamlaştırılması) bu düşüşü kapsar. Kullanıcı onayıyla ("Evet, yeniden koştur")
  yalnız düşen iş bir kez yeniden koşturuldu: ikinci deneme YEŞİL (`masaustu` 23 dk 21 sn; "Birim testleri" adımı 20 dk 52
  sn; `web` ilk denemede yeşildi, yeniden koşmadı). Koşunun sonucu `success`. **Adım 11 ve Y8-10 KAPANDI; Y8 KAPANDI
  (2026-12-23).** Bu kayıt kapanış gönderiminden sonra yazıldı; ayrı bir belge commit'iyle girer.
