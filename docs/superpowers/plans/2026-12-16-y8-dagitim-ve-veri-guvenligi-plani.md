# Y8 — Dağıtım ve veri güvenliği: aşama planı

> **Yürütme:** CLAUDE.md "Çalışma düzeni" (2026-11-17). Takım lideri (Fable 5.2) plan, kart ve denetimi yazar; kodu yalnız
> `start_session` ile açılan Opus 5.5 işçi oturumları yazar (koşu başına en fazla 4 çakışmayan paket). Agent aracı ve iş
> akışı kullanılmaz. Bu belge AŞAMA düzeyindedir: koşu listesi, sıra, kapsam, kabul kapıları, paket onayları, silme listesi
> ve karar noktaları. Her koşunun PAKET KARTI (dosya listesi + arayüz imzaları + komut düzeyinde kabul ölçütü) o koşu
> başlarken yazılır, `docs/superpowers/plans/y8-kartlar/` altında kalıcı tutulur ve ayrıca onaya sunulur (K-Y7-4 emsali).
> **DURUM: ONAYLI 2026-12-16 — kullanıcı "Onaylıyorum, hepsinde (a)":** plan geneli + K-Y8-1 (a) parola ya da kurtarma
> anahtarı · K-Y8-2 (a) bilgisayarda 7 günlük, Drive'da 3 günlük + 4 haftalık · K-Y8-3 (a) Docker ve Supabase komut satırı
> aracı bırakılır · K-Y8-4 (a) ev provası Y8 sonunda, uydurma veriyle, bir kez · K-Y8-5 (a) Y8-7 ve Y8-8 sonunda ara push (her
> birinde ayrı onay) · paket onayları (`electron-updater` 6.8.12, pgTAP 1.3.3 dosyaları). Lider kararları K-Y8-6 … K-Y8-18
> itirazsız geçti. Bu kararlar bağlayıcıdır.
> **KAPANDI 2026-12-23:** on iki koşu (Y8-1 … Y8-10, Y8-7b, Y8-8b); kararlar K-Y8-1 … K-Y8-49; kapanış kaydı
> `teknik-mimari.md` §19 2026-12-23 satırı ve yol haritası §6.

**Goal:** Y7 sonunda sanal makinede çalışan program, okula verilebilecek bir ürüne döner: veri her gün şifreli tek dosyaya
yedeklenir ve o dosyadan geri gelir, program kendini veri kaybetmeden günceller, kurucu ve yayım hattı son hâlini alır,
KVKK denetim listesi yazılır ve işletilir.

**Architecture:** Sıra "önce veriyi koru, sonra dağıt"tır: güncelleme, göç ve imha yedeğe dayandığı için yedek önce gelir.
**Koru (Y8-1 … Y8-4):** eski dosya sızıntısının kapanması ve açılış hata ekranı → yedek çekirdeği (ölçümle başlar) →
yedeğin günlük kullanımı → geri yükleme sihirbazı. **Dağıt (Y8-5 … Y8-8):** güncelleme → kurucu ve kaldırma → CI'nin
masaüstüne taşınması → yayım hattı. **Kapat (Y8-9, Y8-10):** KVKK belgeleri ve rehberler → sanal makine kabul turu. Veri
tek yönde akar: `pg_dump` çıktısı ve `dosyalar` klasörü diske şifresiz yazılmadan şifreli kapsayıcıya girer. Geri yükleme
her zaman arka uç kapalıyken, yan klasöre kurulup yer değiştirerek yapılır.

**Tech Stack:** Y7'deki yığın aynen (Electron 45.7.0, PostgreSQL 17.12 theseus, PostgREST 16.5, TypeScript 6, vitest 5,
Playwright `_electron`). Yeni çalışma zamanı paketi: `electron-updater` 6.8.12 (onay ister, aşağıda). Şifreleme Node
`crypto` (AES-256-GCM, scrypt) ve Electron `safeStorage` (DPAPI) ile; yedek için yeni paket yok. NSIS (electron-builder
26.18.1), GitHub Actions Windows koşucusu, Hyper-V sanal makinesi `IlkAdimDeneme`.

**Spec:** `docs/superpowers/specs/2026-11-08-yerel-windows-gecisi-design.md` §3 (K-YW-5, 6, 9, 15, 43, 48, 51, 52, 53, 54),
§4, §6 madde 11 – 13, §8, §9, §12, §14 Y8 satırı ve teslim kapısı · yol haritası
`docs/superpowers/plans/2026-11-11-yerel-windows-gecisi-ana-yol-haritasi.md` §1, §2 Y8 + Y6 / Y7 kapanış notlarındaki "Y8
planı girdileri" + §4 Y8 silme özeti · Y7 aşama planı `2026-12-11-y7-yerel-karsiliklar-plani.md` "Y8'e ve sonrasına
bırakılanlar" · `teknik-mimari.md` §21.

## Global Constraints

- **Anti-hedefler (tasarım §2) bağlayıcı:** kullanıcı verisi kaybolmaz · sağlık verisi şifresiz diskte açık kalmaz · yedek
  dosyası anahtarını taşımaz · iş kuralı arayüzde ya da Node tarafında yeniden yazılmaz · yalnız `127.0.0.1` dinlenir.
- **Şifresiz ara dosya yok:** veritabanı dökümü ve dosyalar yedek sırasında diske açık yazılmaz; geri yüklemede açılan
  içerik yalnız veri kökünün içine yazılır.
- **Veri kökü (K-YW-20):** paketli programda `C:\ProgramData\IlkAdim`; yollar ASCII. Yedek hedef klasörü kullanıcının
  seçtiği yerdir, Türkçe karakter ve boşluk taşıyabilir.
- **Geliştirme kopyası ürüne dokunmaz:** Electron yalnız `node arac/electron-kos.ts` ile ve her koşuda `ILKADIM_VERI`
  ile açılır; paketli program ve kurucu geliştirme bilgisayarında ASLA çalıştırılmaz (tek olası istisna K-Y8-4);
  `C:\ProgramData\IlkAdim` altına bu bilgisayarda hiçbir şey yazılmaz; disk şifrelemesi durumunu değiştiren komut yalnız
  sanal makinenin İÇİNDE koşulur.
- **İnternet:** program yalnız kura için iki drand adresine ve güncelleme için GitHub'a çıkar. İkisi de yokken program
  sessizce ve eksiksiz çalışır. İzin listesi `apps/web/tests/bulut-bekcisi.test.ts` içindedir.
- **Kurucu:** kullanıcı başına, yönetici izni istemez (K-YW-43), imzasız (SmartScreen rehberi yazılır).
- **Veritabanı:** migration yalnız kartta gerekçesiyle; damga `20261214100000`'den büyük; başta geri alma yorumu; G40 üçlü
  revoke; işlev gövdeleri katalogdan alınır. Her migration'dan sonra gömülü pgTAP yeniden ölçülür.
- **Sağlık kilidi, tek yönetici, tasarım sistemi, i18n** kuralları aynen: yeni ekranlar yalnız `components/ui/` ile,
  yükleniyor / boş / hata durumlarıyla; metinler mesaj dosyasından; arayüz paketinde `frontend-design` devrede; arayüz işinde
  `npm run ui:tara` ve `npm run ui:dugme`.
- **Bağımlılıklar** dondurulmuş kalır (K-YW-12); yeni paket yalnız "Paket onayları"ndaki ve yalnız tek paketli evrede.
- **Gizli değerler** (parola, kurtarma anahtarı, yedek anahtarı, jeton) hiçbir çıktıya, günlüğe, teste, tanılama dosyasına,
  yedek başlığına ve brief'e yazılmaz.
- **Gerçek okul verisi bu aşamada HİÇBİR yerde açılmaz** (K-YW-51); bütün ölçüm ve provalar uydurma veriyledir.
- **`main`'e birleştirme ve push YOK**; force push ve `--no-verify` yok; CI deneme-yanılmayla düzeltilmez.
- **Sanal makine** koşuları liderin adımıdır: bağımsız süreçte başlar, önce kullanıcıya haber verilir ve boş bellek ölçülür
  (≥ 11 GB), bitince `durum=Off kontrolNoktalari=temiz` doğrulanır.
- Yoruma satır numarası yazılmaz (G107); işçi kuralları CLAUDE.md "İşçi alt oturum" maddesidir; silinecek dosyalar kartta
  birebir listelenir (silme onayı = kart onayı).
- **Lider kabulü her koşuda:** `git diff --name-only` ↔ kart listesi · `apps/desktop` içinde `npm run typecheck`,
  `npm run lint`, `npx vitest run`, `npm run e2e`, `npm run duman`, `node arac/pgtap-kos.ts` (iki `--beklenen` bayrağıyla) ·
  `apps/web` içinde `npx tsc --noEmit`, `npx vitest run`, `npm run lint`, `npm run build` · kartın kendi ölçütleri · koşu
  sonunda `graphify update .`.

## Ölçülen olgular (2026-12-16, HEAD `bd96ba11`, çalışma ağacı temiz)

| Olgu | Değer | Kanıt |
|---|---|---|
| Son kabul tabanı (Y7) | masaüstü vitest 78 dosya / 1 288, e2e 166 (≈ 34 dk), pgTAP 116 / 4 957, web vitest 394 / 7 230, migration 293, kurucu 159,5 MB, sanal makine 13 / 13 (≈ 70 dk) | Y7-10 kartı "Koşu kaydı" |
| Yedek araçları pakette | `pg_dump`, `pg_restore` VAR; `pg_upgrade`, `pg_basebackup` YOK | `apps/desktop/arac/paket-kurallari.ts` |
| Göç öncesi yedek | YOK: bekleyen migration açılışta doğrudan uygulanır; veritabanı programdan yeniyse `GocHatasi` verilir, hiçbir şey uygulanmaz | `src/cekirdek/goc.ts` `veritabaniniHazirla` |
| Kilit dosyası | parola özeti (scrypt N 65 536) + üç veritabanı sırrının kurtarma anahtarıyla şifreli emaneti; kurtarma anahtarı 120 bit, bir kez gösterilir, **yenileme işlevi yok**; parola 8 – 128 karakter | `src/cekirdek/kilit/` |
| Saklanan dosyalar | 8 kova; üst sınırlar 2 – 10 MB; arayüz fotoğrafı küçültmez, olduğu gibi saklar | `src/cekirdek/dosyalar/depo.ts`; `*_MAX_BYTES` sabitleri; `apps/web/src` içinde küçültme kodu 0 |
| Eskisi diskte kalan dosyalar | öğrenci evrakı, sürücü belgesi, sürücü fotoğrafı ("Değiştir"de eski yol silinmez); okul logosu (tür değişince `logo.png` → `logo.jpg`). Öğrenci fotoğrafı ve veli belgesi DOĞRU siler | `manage-child-documents`, `manage-driver-documents`, `uploadOrganizationLogo`; doğru örnek `manage-guardian-documents` `oldPath` |
| Açılış hatası | Windows hata kutusu, ardından çıkış; tanılama dosyası alınamaz | `src/ana/giris.ts` `dialog.showErrorBox` |
| `electron-updater` | 6.8.12, electron-builder 26 serisinin eşi (npm etiketi `v26`); 27 serisi hâlâ alfa | `npm view` 2026-12-16 |
| Deneme bulguları (Y1) | güncelleme kurucusu `--updated --force-run` ile koşar, program kendiliğinden açılır; `app-update.yml` asar dışındadır — sanal makinede yerel sunucuya çevrilebilir, üründe test kancası gerekmez; indirme önbelleği 311 MB kalıntı bırakır | deneme raporu; `spike/yerel-windows/arac/vm/` |
| CI | `ci` yalnız web ve veritabanı (Ubuntu + Docker), son koşu ≈ 15 dk; `saas-deploy.yml` GitHub'dan devre dışı; depoda gizli değer ve değişken 0; dağıtım deposu yok | `gh run list`, `gh workflow list`, `gh secret list` |
| Actions kotası | Free hesapta ayda **12 $** karşılığı; Ubuntu 0,006 $/dk (2 000 dk), Windows 0,010 $/dk (1 200 dk); aşılırsa ödeme yöntemi yoksa iş koşmaz | `github/docs` deposu, "GitHub Actions billing" ve "Product usage included" |
| Windows koşucusu | Windows Server 2025; Visual C++ çalışma zamanı 14.52 (bu bilgisayardaki 14.51.36231'den farklı) ve etiketler Visual Studio 2027'ye geçiyor → sabit klasör yolu orada YOK | `actions/runner-images` README ve 15373 numaralı konu; `arac/paket-hazirla.ts` `VCREDIST_DIZINI` |
| Docker'a bağlı masaüstü araçları | `parite.ts`, `taklit-uret.ts`, `pgtap-al.ts` (pgTAP dosyalarını kapsayıcıdan kopyalar), `docker.ts`; `pgtap-kos.ts` Docker istemez | `apps/desktop/arac` |
| Eski belgeler | `docs/runbooks/restore.md` ve `legal/incident.md` bulut dönemini anlatır (Supabase paneli, Netlify) | dosyaların kendisi |
| Paket denetimi | masaüstünde 13 bulgu (1 yüksek, kritik 0), hepsi `electron-builder` zinciri, ürüne girmez | `npm audit` |

**Çıkarımlar:** (1) Güncelleme, göç ve imha yedek ister; yedek çekirdeği bunlardan önce yazılır. (2) Yedek program
kilitliyken de alınabilmelidir (gece, kapanış, göç öncesi); o anda parola elde yoktur — anahtar düzeni K-Y8-6'yı gerektirir.
(3) Fotoğraflar küçültülmediği için yedeği dosyalar büyütür; saklama sayısı Google Drive'ın ücretsiz alanına (15 GB) sığmalıdır.
(4) Teslimden önce `main`'e birleştirme olmadığı için yayım hattı elle başlatılamaz (GitHub bunu yalnız varsayılan daldaki
dosyaya izin verir); `dev` üzerinde etiketle denenir.

## Karar noktaları (onayda bağlayıcı olur)

Kullanıcı kararı isteyenler (her birinde ilk seçenek önerilendir):

- **K-Y8-1 — Yedek dosyasını başka bilgisayarda ne açar?** (a) **Uygulama parolası YA DA kurtarma anahtarı** (onaylı
  tasarımdaki yol): kâğıt kaybolsa da parolayı bilen açar. Bedeli: Google hesabı ele geçerse dosyayı alan kişi parolayı
  bilgisayarında sınırsız deneyebilir; 8 karakterlik basit bir parola bunu kaldırmaz. Önlem: yedekte parola denemesi çok
  daha yavaş bir hesapla korunur ve yedek ekranı uzun parola önerir. (b) Yalnız kurtarma anahtarı: tahmin edilemez;
  ama kâğıt kaybolur ve okul bilgisayarı bozulursa veri geri GELMEZ.
- **K-Y8-2 — Kaç yedek saklansın?** (a) **Bilgisayarda son 7 günlük; Google Drive klasöründe son 3 günlük + 4 haftalık;**
  güncelleme, göç, imha ve geri yükleme öncesi alınanlardan son 3'ü yalnız bilgisayarda. Drive'da en çok 7 dosya durur,
  silinen bir kayıt yedeklerden en geç 5 haftada çıkar (bilgisayardaki işlem öncesi yedekler 5 haftayı geçince silinir).
  (b) Tasarımın ilk önerisi: Drive'da 7 günlük + 4 haftalık (en çok 11 dosya) — ücretsiz 15 GB daha erken dolar.
- **K-Y8-3 — Docker ve Supabase komut satırı aracı bırakılsın mı?** Bunlar bulut döneminin yerel taklididir. (a)
  **Bırakılır:** veritabanı testleri yalnız programın kendi PostgreSQL'inde koşar (aynı 116 dosya / 4 957 iddia orada da
  geçiyor); CI kısalır, Docker Desktop açma adımı biter. Gömülü ile Docker karşılaştırması son kez koşulup kayda
  geçer. Sunucu programlarının tür denetimi (`deno check`) CI'da kalır. (b) Kalır: ikinci bir veritabanıyla
  karşılaştırma sürer; Docker bakımı, sürüm pini ve CI süresi de sürer.
- **K-Y8-4 — Ev bilgisayarında acil durum provası ne zaman?** Tasarım bunu ister, ama ev bilgisayarı geliştirme
  bilgisayarıdır ve programın orada çalıştırılması bugün yasaktır. (a) **Y8 sonunda, uydurma veriyle, bir kez:** kuruluma
  ve provaya yazılı rehberle SEN yaparsın, Claude kapalıyken; kural yalnız bu prova için gevşer, sonunda "Verileri de sil" ile
  kaldırılır. (b) Y10 pilotuna bırakılır; Y8'de yalnız sanal makinede prova edilir.
- **K-Y8-5 — Aşama ortasında push izni.** CI ve yayım hattı ancak GitHub'da denenebilir; kural push'u aşama sonuna bırakır.
  (a) **Y8-7 ve Y8-8 sonunda birer ara push** (`dev`) ve yayım hattı için `deneme-*` adlı etiketler; her push'tan
  önce yine açık onayın istenir. (b) Hepsi Y8-10'da: hata çıkarsa aşama kapanışı CI onarımına döner.

Lider kararları (itiraz yoksa bağlayıcı):

- **K-Y8-6 — Anahtar düzeni.** Kurulumda rastgele bir yedek anahtarı üretilir; Windows'un kendi korumasıyla (DPAPI) bu
  bilgisayarda saklanır. Parolayla ve kurtarma anahtarıyla kilitli iki kopyası `kilit.json` içinde durur ve her yedeğin
  başlığına yazılır; her yedek ayrıca kendi rastgele veri anahtarını taşır. Sonuç: program kilitliyken de yedek alınır;
  parola değişse de eski yedek o günkü parolayla ya da kurtarma anahtarıyla açılır. `kilit.json` sürümü 2 olur; sahada
  kurulum olmadığı için sürüm 1'den geçiş kodu yazılmaz. Ayarlar'a "Kurtarma anahtarını yenile" eklenir; bu işlem yedek
  anahtarını da YENİLER (yoksa eski kâğıdı ve eski bir yedeği bulan, yeni yedekleri de açardı). Parola değişikliği tek
  başına yedek anahtarını değiştirmez; parola başkasının eline geçtiyse ekran kurtarma anahtarını da yenilemeyi önerir.
- **K-Y8-7 — Yedek biçimi önce ölçülür.** Y8-2'nin ilk evresi `pg_dump` → boş küme → `pg_restore` yolunu ölçer: satır
  sayıları ve katalog birebir, gömülü pgTAP yeşil, süre ve boyut (bugünkü veri + 2 GB uydurma dosya). Tutmazsa lider
  durur ve seçenekleri (küme klasörünün kapalıyken kopyası) kanıtıyla getirir. Geçerse biçim: tek dosya, parçalı
  AES-256-GCM, sıra ve bitiş denetimli; yarım ya da oynanmış dosya hiçbir şey yazılmadan reddedilir.
- **K-Y8-8 — Geri yükleme tek yoldan yürür.** Arka uç kapalıyken, kapı sayfasında: yeni veri yan klasöre kurulur,
  doğrulanır, yeniden adlandırmayla yer değiştirir; eski veri ilk başarılı açılışa dek durur. Çalışan veritabanının
  üstüne yüklemede önce güvenlik yedeği zorunludur; veritabanı açılmıyorsa eski klasör silinmez, kenara alınır. Daha
  yeni sürümün yedeği anlaşılır hatayla reddedilir; eski sürümünki yüklenir ve bekleyen migration'lar uygulanır.
- **K-Y8-9 — Ne zaman yedek alınır:** program kapanırken (veri değiştiyse; ilerleme ve "Yedeklemeden kapat" düğmesiyle),
  açıkken günde bir, elle, ve dört işlemden önce zorunlu: güncelleme, bekleyen migration, imha onayı, yerinde geri
  yükleme. Zorunlu yedek alınamazsa işlem BAŞLAMAZ. Windows oturumu kapanırken yedek alınmaz (Windows süre vermez);
  kaçırılan yedek sonraki açılışta telafi edilir. Migration öncesi yedek, kurucuyu elle çalıştıran kullanıcıyı da korur.
- **K-Y8-10 — `pg_upgrade` yazılmaz (onaylı tasarımdan SAPMA).** Tasarım §6 madde 12 ana sürüm yükseltmesi için bu
  aracı anar; pakette yoktur ve PostgreSQL 17'nin desteği 2029'a dek sürer. Ana sürüm değişirse yol, güncelleme öncesi yedekten geri yüklemedir (K-Y8-8 zaten bunu
  yapar). Y8'de yalnız küme sürümü uyuşmazlığı anlaşılır hata ve günlük olayı olur.
- **K-Y8-11 — Güncelleme davranışı.** Açılışta ve günde bir sessiz denetim; yeni sürüm arka planda iner; kurulum YALNIZ
  "Güncelle ve yeniden başlat" ile (çıkışta kendiliğinden kurulmaz). Sıra: sürüm notları → zorunlu yedek → arka ucun
  temiz duruşu → kurucu (tasarım §9 indirmeyi yedekten sonra yazar; önce indirmek bekleme süresini kısaltır, veriyi etkilemez). Tören oynarken ve geri yükleme sürerken düğme kapalıdır. İnternet yoksa bildirim çıkmaz.
- **K-Y8-12 — Bozuk güncellemeden dönüş:** migration tek işlemdir ve hata verirse veri eski hâlinde kalır; açılış hata
  ekranı "önceki sürümü kur + işlem öncesi yedekten geri yükle" yolunu anlatır ve tanılama dosyası verir. Kendiliğinden eski
  sürüme dönüş yazılmaz.
- **K-Y8-13 — Sürüm numarası** tek yerde durur: `apps/desktop/package.json`. Y8 denemeleri 0.9.x, teslim 1.0.0 (Y10).
- **K-Y8-14 — Kaldırma:** olağan kaldırma veriyi bırakır ve nerede kaldığını söyler; indirme önbelleğini siler. "Verileri de
  sil" ayrı ve ikinci kez onaylanan seçenektir; güncellemede ve sessiz kipte ASLA çalışmaz; yedeklere hiç dokunmaz.
- **K-Y8-15 — Yayım hattı (K-YW-52):** `yayim.yml`, `main`'e push'ta ve `deneme-*` etiketinde koşar; ikilileri sabit adres +
  SHA-256 ile indirir, paketler ve ayrı herkese açık depoda TASLAK sürüm açar. Yetki yalnız o depoya "Contents: write"
  verilmiş dar bir jetondur. Yayımlama düğmesine yalnız kullanıcı basar.
- **K-Y8-16 — Visual C++ dosyaları:** sabit klasör yolu kalkar; araç kurulu Visual Studio'nun "Redist" klasörünü bulur,
  14.51'den eskiyi reddeder, bulduğu sürümü çıktıya ve lisans notuna yazar.
- **K-Y8-17 — CI maliyeti:** web kapıları Ubuntu'da (ucuz), masaüstü kapıları Windows'ta koşar. Tek push'un hedef bedeli en
  çok 1,20 $ (ayda 10 tam koşu). Ölçüm aşarsa lider "hangi e2e CI'da koşsun" sorusunu süreleriyle getirir.
- **K-Y8-18 — Y8'de YAPILMAYANLAR:** simge, kurucu görselleri, açılış görseli, erişilebilirlik (Y9) · aydınlatma ve rıza
  metinlerinin yeniden yazımı, belgelerin tam yeniden yazımı, `main`'e birleştirme, 1.0.0 (Y10) · kod imzalama · fark
  yedeği (yalnız değişeni yedekleme) · fotoğraf küçültme (ölçüm gerektiriyorsa kullanıcıya sorulur).

Koşu kartlarında alınan kullanıcı kararları: **Y8-10 kapandı (2026-12-23), K-Y8-45 … K-Y8-49 (hepsinde (a))** — K-Y8-45:
gerçek adresten güncelleme yayımlanmış iki sürümle kanıtlandı (sürüm 0.9.1; kullanıcı önce `v0.9.0`ı, sonra `v0.9.1`i yayımladı;
K-24 iki yönde geçti). K-Y8-46: K-5'in 5000 ms açılış sınırı değişmedi (turda 4896 ms). K-Y8-47: `spike/yerel-windows/` silindi.
K-Y8-48: dağıtım deposuna kısa tanıtım yazıldı. K-Y8-49: iki deneme sürümü yayında kalır. Kabul turu 17'den 23 senaryoya çıktı
(K-18 … K-23; K-24 turun dışında); tam turda 22 senaryo geçti, K-23 betik uyarlandıktan sonra tek başına geçti ve kullanıcı
kararıyla tur tamamlanmış sayıldı (sapma). K-23'ün iki ürün bulgusu (elektrik kesintisinde arayüz dosyaları ve yedek ayarı)
kullanıcı kararıyla Y9 girdisidir. Ev provası yapıldı (K-Y8-4 (a)); kart `y8-kartlar/y8-10-kabul-turu-ve-kapanis.md`; sonraki
karar numarası K-Y8-50. **K-Y8-33 (a)** (Y8-8, 2026-12-21) — ilk deneme sürümünün notu: "Deneme sürümü.
Kurulum ve güncelleme denemeleri için hazırlandı; okullara dağıtılmaz." Y8-8 kartında dört sapma onaylandı (iki paket; hat testleri
yeniden koşmaz ve önbellek kullanmaz; dağıtım deposundaki sürüm adı `v<sürüm>`; sanal makinede yalnız K-1, betik değişmez); kart
`y8-kartlar/y8-8-yayim-hatti.md`. **Y8-8 kapandı (2026-12-22):** yeni depoda `deneme-0.9.0` etiketiyle yayım koşusu yeşil,
dağıtım deposunda taslak `v0.9.0` (üç varlık), hattın sekiz ölçümü geçti (sanal makinede K-1 dahil); taslak Y8-10'a dek durur.
**K-Y8-34 … K-Y8-41** (Y8-8b ek kartı, 2026-12-21 / 22) — lisans PolyForm Noncommercial 1.0.0, kaynak geçmişsiz olarak herkese açık
`kariazep/ilk-adim` deposuna taşındı, eski depo arşivlendi, dış katkıcıların iş akışı koşusu onay ister, yerel `main` silindi; kart
`y8-kartlar/y8-8b-herkese-acik-depo.md`. **Y8-9 kapandı (2026-12-22), K-Y8-42 … K-Y8-44 (hepsinde (a))** — `docs/runbooks/` altında
altı rehber yazıldı (2018/10 karşılık tablosu 19 madde, ihlal olay planı, yıllık güvenlik kontrolü ve güncelleme takvimi, yedek ve
geri yükleme, acil durum provası, kurulum); `legal/incident.md` ve `docs/runbooks/restore.md` silindi. K-Y8-42: SmartScreen yalnız
kurulum rehberinde anlatılır, Yardım Merkezi'ne konu eklenmedi (aşama planındaki "P2 Yardım konuları" paketi bu yüzden yok).
K-Y8-43: olay planının metni kartın Ek A'sıdır; her değişikliği kullanıcı onayı ister. K-Y8-44: açık maddeler kullanıcı kabulüyle
on maddedir (karşılık tablosunun sonunda; işlem kaydının her işlemi kapsamadığı ve 24 saati geçen kura taslağı dahil). Rehberlerin
gerçek kurulumda sınanması Y8-10'dadır; kart `y8-kartlar/y8-9-kvkk-denetim-listesi-ve-rehberler.md`; sonraki karar numarası
K-Y8-45. **K-Y8-31 (a)** (Y8-7b, 2026-12-21) — pencere testleri (`npm run e2e`) CI'da koşmaz
(koşucu ≈ 2,75 kat yavaş; tam iş ≈ 190 dk ≈ 1,9 $ kestirildi, hedef 1,20 $); lider her koşu sonunda yerelde koşar; K-Y8-30 askıda.
**K-Y8-32 (a)** (Y8-7b) — veri kökü izin denetimi oturumdaki kullanıcıyı Windows'un SDDL'de yazdığı biçimde tanır (yerleşik Yönetici
hesabı `LA`); kart `y8-kartlar/y8-7b-ci-ilk-kosu-duzeltmeleri.md`. **K-Y8-29 (a)** (Y8-7, 2026-12-21) — yedi koşunun dördünde düşen yedek testi
(`arka-uc.test.ts` "YY-6, YG-7") Y8-7'de üçüncü paket olarak düzeltilir; ürün kodu değişmez. **K-Y8-30 (a)** (Y8-7) — CI'da düşen
pencere testi yalnız CI'da ve bir kez yeniden denenir; ikinci denemede geçen test "flaky" diye sayılır ve kayda yazılır. Y8-7 kartında
dokuz dosyalık silme listesi ve beş sapma onaylandı (iş akışı dosyasının adı değişmez; pgTAP için üç dosya; eylemlerin commit özetiyle
sabitlenmesi Y8-8'e; `yedek-parite.ts` kalır). **K-Y8-26 (a)** (Y8-6, 2026-12-18) — "Verileri de sil" veri kökündeki `yedekler`
klasörünü bırakır; son ileti yerini söyler. **K-Y8-27 (a)** (Y8-6) — denemedeki iki yerel güncelleme sunucusu aracı taşınmaz (yedi
araçtan beşi taşınır); güncelleme sanal makinede bir sonraki sürüm numaralı ikinci kurucuyla denenir. **K-Y8-28 (a)** (Y8-6) — lisans
metninde hazırlayanın adı yazmaz. Y8-6 kartında lisans metni ve altı kaldırma iletisi onaylandı; "Verileri de sil"den sonra veri
kökünde yalnız `yedekler` kalır; program açıkken kaldırma reddedilir (dört sapma onaylandı). **K-Y8-23 (a)** (Y8-5, 2026-12-18) — dağıtım deposu `kariazep/ilk-adim-kurulum`.
**K-Y8-24 (a)** (Y8-5) — güncelleme paketsiz çalıştırmada kapalıdır; test için `ILKADIM_GUNCELLEME_ADRESI` yalnız paketsiz çalıştırmada ve yalnız
`127.0.0.1` adresiyle okunur, kurucu orada hiç başlatılmaz. **K-Y8-25 (a)** (Y8-5) — "Yedekten kur" yolunda başka kurulum uyarısının
yalnız ilk cümlesi gösterilir. Y8-5 kartı dört paketlidir; açılış durumuna `guncelleniyor`, hata nedenine `kume-surumu` eklenir; indirilen
dosya veri kökünün dışındadır; kartta sanal makine adımı yoktur (dört sapma onaylandı). **K-Y8-21 (a)** (Y8-4, 2026-12-17) — kapatılan kopya yalnız "Yedekten geri yükle" ile yeniden
açılır. **K-Y8-22 (a)** (Y8-4) — açılmadığı için kenara alınan eski veri 30 gün sonra silinir. Y8-4 kartı dört paketlidir ve açılış
durumuna beş aşama ekler (sapma onaylandı). **K-Y8-20 (b)** (Y8-3, 2026-12-17) — yedek klasörü seçilmezse 30 günde bir
hatırlatılır. **K-Y8-19 (a)** (Y8-1, 2026-12-17) — veri klasörü güvenilmez, program
dosyaları eksik ve beklenmeyen hata Windows hata kutusunda kalır; arka ucun öbür açılış hataları ekrana taşınır.

## Paket onayları

| Paket | Yer | Neden | Koşu |
|---|---|---|---|
| `electron-updater` 6.8.12 | `apps/desktop`, çalışma zamanı | Yeni sürümü bulma, indirme, özet doğrulama ve kurucuyu başlatma (K-YW-6). Kendi yazmamız aynı işi denetimsiz tekrarlar | Y8-5, Evre A (tek paket; o sırada başka oturum koşmaz) |
| pgTAP 1.3.3 uzantı dosyaları (npm paketi DEĞİL; iki metin dosyası) | `apps/desktop` test klasörü; ürün paketine girmez | Bugün Docker kapsayıcısından kopyalanıyor; Docker bırakılınca ve CI'da kaynak gerekir | Y8-7 (yalnız K-Y8-3 (a) ise) |

## Modül yerleşimi (imzalar kartlarda kesinleşir)

```
apps/desktop/src/cekirdek/
  yedek/anahtar.ts      yedek anahtarı: üretim, DPAPI, iki sarım, sarımdan açma (Y8-2)
  yedek/kapsayici.ts    tek dosya biçimi: başlık, parçalı AES-256-GCM yazıcı ve okuyucu (Y8-2)
  yedek/al.ts           pg_dump + dosyalar → kapsayıcı; geçici ad, geri okuyup doğrulama, atomik ad (Y8-2)
  yedek/geri-yukle.ts   kapsayıcı → yan klasör → doğrulama → yer değiştirme; yarım kalanın kurtarılması (Y8-2, Y8-4)
  yedek/saklama.ts      hangi dosya silinir: saf işlev (Y8-3)
  yedek/zamanlama.ts    kapanış, günlük, telafi, işlem öncesi (Y8-3)
  guncelleme/           denetim, indirme, "yedekle → durdur → kur" sırası (Y8-5)
apps/desktop/src/ana/kopruler/   yedek.ts, geri-yukleme.ts, guncelleme.ts
apps/desktop/kurucu/             installer.nsh, lisans.txt (Y8-6)
apps/web/src/features/masaustu/  hata ekranı, geri yükleme sihirbazı (kapı sayfası); yedek ve güncelleme bildirimleri
apps/web/src/routes/settings/    Ayarlar'da "Yedekleme" ve "Güncelleme" sayfaları (grup kartta; yeni grup açılmaz)
.github/workflows/               ci (web + masaüstü), yayim.yml
```

**Koşular arası sözleşme** (kart adı değiştirebilir, anlamı değiştiremez):

- `yedekAl({ neden, hedefler, ilerleme })` → `{ tamam: true, dosya, bayt }` ya da `{ tamam: false, hata }`; hata
  fırlatmaz. `neden`: `gunluk | kapanis | elle | guncelleme | goc | imha | geri-yukleme | kopya-kapat`. Y8-3, Y8-4,
  Y8-5 yalnız bunu çağırır.
- `yedekBasligiOku(yol)` → anahtarsız okunan bilgiler: biçim sürümü, program sürümü, son migration, tarih, kurulum kimliği,
  boyut. Okul adı ve kişisel veri başlıkta YOKTUR.
- `geriYukle({ dosya, anahtar, ilerleme })` yalnız arka uç kapalıyken çağrılır; `anahtar`: parola, kurtarma anahtarı ya da
  "bu bilgisayarın anahtarı".
- Açılış durumuna iki aşama eklenir: `hata` (Y8-1) ve `geri-yukleniyor` (Y8-4).

## Review Focus

Tasarımın andığı ama hiçbir görevin kendiliğinden sınamayacağı, kullanıcıyı en olası yakacak beş durum. Her biri yazılı
olduğu kartın ZORUNLU testidir.

1. **Yedek "alındı" görünür ama açılmaz ya da Drive'da yoktur** (Drive kapalı, klasör taşınmış, disk dolu, dosya
   eşitlenirken kilitli). Beklenen: yazılan dosya geri okunup doğrulanmadan "alındı" denmez; hedef yoksa yerel yedek yine
   alınır; son başarılı Drive yedeği 3 günü geçince panelde uyarı çıkar. → Y8-3
2. **Yanlış dosyayı, eski yedeği ya da iki kopyadan geride kalanı geri yüklemek:** okulda yedekten SONRA girilen kayıtlar
   silinir. Beklenen: sihirbaz yedeğin tarihini ve bu bilgisayardaki son değişikliği yan yana gösterir, kaybolacak
   süreyi söyler, önce güvenlik yedeği alır. → Y8-4
3. **Geri yükleme ya da güncelleme ortasında elektrik kesilir.** Beklenen: sonraki açılış ya eski ya yeni veriyle
   TAM açılır; ikisinin karışımı olmaz; yarım klasör kendiliğinden temizlenir. → Y8-2 (çekirdek), Y8-4, Y8-5
4. **Parola da kurtarma anahtarı da hatırlanmıyor ya da yanlış yazılıyor.** Beklenen: "anahtar yanlış" ile "dosya bozuk"
   ayrı iki ileti; büyük / küçük harf, boşluk ve tire farkı kurtarma anahtarında sorun çıkarmaz; kurtarma olanağı
   yoksa bu açıkça söylenir. → Y8-2, Y8-4
5. **Uzun süre açılmamış bilgisayar:** birkaç sürüm atlanarak güncellenir ve onlarca migration birikmiştir. Beklenen:
   ara sürüm gerekmez, göç öncesi yedek alınır, ilerleme görünür, veri korunur. → Y8-5, Y8-10

## Koşular (sıra bağlayıcı; her biri tek commit)

Paket sütunu taslaktır (dosya listesi, imzalar ve efor kartta kesinleşir). "VM" = sanal makine adımı (lider koşar).

| Koşu | İş | Paket taslağı | Kabul özeti (kartta komut + beklenen çıktı olur) |
|---|---|---|---|
| **Y8-1 Dosya sızıntısı ve açılış hata ekranı** | "Değiştir"de eski dosyanın silinmesi (öğrenci evrakı, sürücü belgesi, sürücü fotoğrafı, tür değişince logo); Windows hata kutusu yerine kapı sayfasında hata ekranı + "Tanılama dosyası kaydet" (K-Y7-31); tanılamada gece işi adının `[çıkarıldı]` görünmesi; kura tutanağında "Tören Kanıtları" / "İmzalar" başlığının sayfa sonunda tek kalması | P1 dosya programları + logo (high) · P2 hata aşaması, köprü ve ekran (high) · P3 tanılama + tutanak (medium) | Dört yol için önce KIRMIZI test: değiştirmeden sonra diskte yalnız yeni dosya; kayıt başarısızsa eski dosya DURUR · bozuk kümeyle e2e: hata ekranı açılır, tanılama kaydedilir, kapat çalışır · tutanak testi başlığı içeriğiyle aynı sayfada bulur |
| **Y8-2 Yedek çekirdeği** | **Evre A (lider onayı olmadan B başlamaz):** K-Y8-7 ölçümü. **Evre B:** yedek anahtarı ve `kilit.json` 2, kapsayıcı, yedek alma, geri yükleme çekirdeği; yedek sürerken dosya silmenin bekletilmesi | Evre A: P1 ölçüm (high) · Evre B: P2 anahtar + kilit (high), P3 kapsayıcı (high), P4 al / geri yükle (high) | Ölçüm: satır sayısı farkı 0, katalog farkı 0, geri yüklenen kümede pgTAP 116 / 4 957 · gidiş-dönüş: veri + dosyalar birebir · bir baytı değişen, kesilen, sırası bozulan dosya reddedilir ve hedefe hiçbir şey yazılmaz · yanlış anahtar ve bozuk dosya ayrı hata · yedek sırasında veri kökünde ve geçici klasörde şifresiz döküm 0 · yer değiştirmenin her adımında öldürülen süreçten sonra açılış tam |
| **Y8-3 Yedeğin günlük kullanımı** | Zamanlama (K-Y8-9), saklama (K-Y8-2), hedef klasör seçimi (ilk kurulum adımı + Ayarlar), "Şimdi yedekle", son yedek bilgisi ve uyarı, kapanış ekranı, imha ve migration öncesi zorunlu yedek (K-Y7-8), "Kurtarma anahtarını yenile", işlem kaydına yedek olayları | P1 zamanlama + saklama + zorunlu yedek (high) · P2 ana süreç, kapanış, köprü (high) · P3 ekranlar (medium, `frontend-design`) | Saklama işlevi tablo testiyle · yedek alınamayınca imha ve göç KOŞMAZ, hiçbir kayıt değişmez · Review Focus 1 senaryoları · e2e: klasör seç, yedekle, kapanışta ilerleme, "Yedeklemeden kapat" sonrası telafi · kilitliyken günlük yedek alınır |
| **Y8-4 Geri yükleme sihirbazı** | Üç kip: ilk açılışta "Yedekten kur" · Ayarlar'dan ve hata ekranından "Yedekten geri yükle" · acil durum ("Yedek al ve bu kopyayı kapat", sırayı anlatan ekran); geri yüklenen kopya yedek klasörü açıkça seçilmeden klasöre yazmaz | P1 ana süreç ve aşamalar (high) · P2 köprü + çekirdek tamamlama (high) · P3 sihirbaz ekranları (high, `frontend-design`) | e2e, uydurma veriyle: A kopyası → yedek → boş kökte kur → değişiklik → kopyayı kapat → A'ya geri yükle → değişiklik ve dosyalar A'da · kapatılan kopya düzenlemeye açılmaz · Review Focus 2, 3, 4 · geri yüklenen kopyada parola ve kurtarma anahtarı çalışır |
| **Y8-5 Güncelleme** | Evre A: `electron-updater` kurulumu. Evre B: denetim, indirme, sürüm notları, "Güncelle ve yeniden başlat", zorunlu yedek, temiz duruş; Ayarlar'da sürüm ve "Denetle"; GitHub adreslerinin izin listesi; küme ana sürümü uyuşmazlığı (K-Y8-10) | Evre A: P1 (medium, yalnız koşar) · Evre B: P2 çekirdek + ana süreç (high), P3 ekran + bildirim (medium) | Yerel sahte beslemeyle: yeni sürüm bulunur, özet tutmayınca reddedilir, yedek başarısızsa kurucu BAŞLAMAZ, çıkışta kendiliğinden kurulmaz · internetsiz e2e aynen yeşil · `npm audit` kritik 0 |
| **Y8-6 Kurucu ve kaldırma** | Lisans ekranı (metni lider kartta taslak verir, KULLANICI onaylar), üçüncü taraf ve Visual C++ lisans notu, K-Y8-14 kaldırma düzeni, önbellek temizliği, sürüm numarası (K-Y8-13), Visual C++ araması (K-Y8-16); deneme klasöründeki yedi aracın `apps/desktop/arac/vm/`e taşınması, sanal makine betiğinin sürümden bağımsızlaşması ve güncelleme senaryosu altyapısı | P1 kurucu + paket araçları (high) · P2 sanal makine araçları (high) | VM: kurulumda lisans ekranı, UAC 0 · kaldır → veri durur, önbellek 0 bayt · "Verileri de sil" → veri kökü yok, yedek klasörü aynen · güncelleme ve sessiz kaldırma veriye dokunmaz · paket bekçileri yeşil |
| **Y8-7 CI masaüstüne, Docker kararı** | K-Y8-3 ve K-Y8-17: web işi (Ubuntu), masaüstü işi (Windows: typecheck, lint, vitest, gömülü pgTAP, e2e, duman); Docker araçlarının ve `saas-deploy.yml`in kaldırılması; bekçi tabanları; `VITE_*` kalıntıları; liderin `.claude/araclar` araçlarını gömülü kümeye çevirmesi | P1 iş akışı + bekçiler (high) · P2 Docker'dan ayrılma (high) | Yerel: pgTAP Docker KAPALI iken 116 / 4 957 (+ Y8'de eklenen) · son parite `PARITE_OK` kaydı · ara push (K-Y8-5) sonrası `ci` yeşil, süre ve bedel karta yazılır · `.github/workflows` içinde `supabase` CLI ve `docker` 0 |
| **Y8-8 Yayım hattı** | `yayim.yml` (K-Y8-15): indirme + SHA-256, `nobetci-derle`, `paket-hazirla`, paketleme, taslak sürüm; sürüm notu kaynağı; yayımlama rehberi | P1 hat + bekçi (high) | `deneme-0.9.0` etiketiyle taslak sürüm: kurucu, blockmap, `latest.yml` · taslaktaki özet = kurucunun özeti · jeton günlükte görünmez · aynı sürüm ikinci kez üstüne yazmaz · taslak, programdan görünmez · VM: CI'nın kurucusu K-1 senaryosundan geçer |
| **Y8-9 KVKK denetim listesi ve rehberler** | `docs/runbooks/`: ihlal olay planı (72 saat; `legal/incident.md` yerine), yedek ve geri yükleme (`restore.md` yerine), yıllık güvenlik kontrolü, güncelleme takvimi (Electron, PostgreSQL, Visual C++), acil durum provası; 2018/10 maddelerinin kanıtlı karşılık tablosu (24 saati geçen kura taslağı ve yedekte kalma süresi dahil); Yardım Merkezi'nde yedek, geri yükleme, güncelleme, SmartScreen konuları | P1 belgeler (medium) · P2 Yardım konuları (medium) | Her 2018/10 maddesinde karşılık + kanıt ya da "kullanıcı kabul etti" · olay planında Supabase / Netlify 0 · `yerel-anlatim-bekcisi` yeşil · olay planı metnini kullanıcı onaylar |
| **Y8-10 Kabul turu ve kapanış** | Aşağıdaki VM senaryoları + K-1 … K-13 yeniden; bulunan kusurların düzeltmesi (kartı ayrıca onaylanır); gerçek GitHub adresinden bir güncelleme; K-Y8-4 (a) ise ev provası; belgeler ve kural değişiklikleri | Düzeltme paketleri gerekirse (high) | VM `hepsi` geçti · teslim kapısının 1, 3, 4 ve 5. maddeleri sanal makine tarafında kanıtlı |

**Y8-10 sanal makine senaryoları (K-13'ten sonra numaralanır):** eski → yeni güncelleme, veri ve dosya birebir ·
birkaç sürüm atlayan güncelleme, migration'lı (Review Focus 5) · migration'ı bilerek hata veren sürüm → hata ekranı →
eski sürüm + yedekten dönüş · yedek → temiz makine → "Yedekten kur" · acil durum zincirinin iki yönü · iki kaldırma türü ·
disk şifrelemesi AÇIK makinede kur → aç → sağlık ekranları açık (şifreleme yalnız sanal makinenin içinde açılır).

**Paralellik notu:** Y8-6 ve Y8-9 öbür koşulardan büyük ölçüde bağımsızdır; yine de sıralı koşulur (liderin denetim yükü,
tek sanal makine). Y8-5'in Evre A'sı bağımlılık koşusudur, yalnız koşar.

**Y8 kapanışı (lider):** CLAUDE.md tek commit — "Süreç: push/deploy" bölümünün yayım hattına göre yeniden yazımı, internet
cümlesi (drand + GitHub), CI ve Docker / CLI maddeleri, "işlev gövdeleri katalogdan" maddesinin kaynağı, masaüstü bekçileri;
`teknik-mimari.md` §1 Y8 ✅, §12, §19, §21; yol haritası §1 / §2 / §6 ve Y9 girdileri; hafıza; kullanıcı onayıyla `dev`'e
toplu push ve `ci` koşusunun okunması. K-Y8-3 (a) uygulandığı an (Y8-7) CLAUDE.md'nin Docker'ı zorunlu kılan maddeleri aynı
gün ayrı commit'le düzeltilir; kapanış beklenmez.

## Güvenlik girdileri (ilgili kartın ZORUNLU ölçütü)

1. **Yedek dosyası bütün okulun verisidir (→ Y8-2).** Başlıkta kişisel veri, parola özeti ve açık anahtar yoktur; parola
   sarımının scrypt maliyeti bu bilgisayarda en az 0,5 saniye ölçülür; kurtarma anahtarı yenilendikten sonra eski anahtar yeni
   yedeği AÇMAZ; aynı veri iki kez yedeklenince iki dosya farklıdır.
2. **Geri yüklenen dosya güvenilmez girdidir (→ Y8-2).** Kimlik doğrulaması geçmeden içeriği işlenmez; içindeki ad diskte
   yol olarak kullanılmaz (kova ve kimlik kalıbına uymayan girdi dosyanın tamamını reddettirir); bildirilen boyuta
   güvenilmez.
3. **Güncelleme kanalı programın en güçlü yetkisidir (→ Y8-5, Y8-8).** Yalnız HTTPS ve sabit depo adresi; özet zorunlu;
   eski sürüme düşürme kapalı. Kurucu imzasız olduğundan güven GitHub hesabına dayanır: iki adımlı giriş açılmadan ilk
   sürüm yayımlanmaz (🔒).
4. **Yayım jetonu (→ Y8-8)** yalnız dağıtım deposuna ve süreli verilir; değerini kullanıcı GitHub'a kendisi yazar, Claude
   görmez. Çekme isteğinden (PR) koşan işe verilmez; kullanılan Actions eylemleri tam commit özetiyle sabitlenir.
5. **"Verileri de sil" geri alınamaz (→ Y8-6).** Silinecek yol sabit veri köküdür; başka yere yönlendiren klasör bağlantısı
   izlenmez; açık programda çalışmaz.

## Silme listesi (her biri ilgili kartın onayında birebir gösterilir)

- **Y8-7:** `.github/workflows/saas-deploy.yml`. K-Y8-3 (a) ise ayrıca: `supabase/config.toml`; `apps/desktop/arac/`
  içinden `parite.ts`, `docker.ts`, `pgtap-al.ts`, `taklit-uret.ts` ve iki testi (`parite.test.ts`, `taklit-uret.test.ts`);
  üretilen `taklit/03-auth-storage.sql` elle bakılan kaynak olur. Kartta "çağıran var mı" taraması ölçüttür.
- **Y8-9:** `legal/incident.md` ve `docs/runbooks/restore.md` (yeni belgeler yerlerini alır).
- **Y8-10 (K-Y6-13; ayrıca sorulur):** `spike/yerel-windows/` — git'te 100 dosya, diskte ≈ 3 GB; yedi araç Y8-6'da
  taşındıktan ve taşınan araçlarla VM turu geçtikten sonra.
- **Y8'de SİLİNMEYENLER:** `supabase/functions`, `supabase/migrations`, `supabase/tests`, `supabase/seed.sql` · sanal makine
  ve ISO (Y10).

## 🔒 Kullanıcı adımları ve bildirimler

Her birinin tıklama tıklama rehberi ilgili kartta verilir.

1. **Y8-8'den önce — GitHub:** hesapta iki adımlı giriş açık mı bakılır; yalnız kurulum dosyalarını tutacak boş, HERKESE
   AÇIK depo açılır (önerilen ad `ilk-adim-kurulum`; kod ve veri girmez); yalnız o depoya yetkili jeton üretilip
   projenin GitHub gizli değerlerine yazılır. Jetonu sohbete yapıştırma.
2. **Y8-6 ve Y8-9:** lisans ekranı metni ile olay planı metninin onayı.
3. **Y8-7, Y8-8:** ara push onayları (K-Y8-5 (a) ise).
4. **Y8-10:** deneme sürümünde "Publish release" düğmesi (gerçek adresten güncelleme kanıtı için; kullanan okul yoktur) ve
   K-Y8-4 (a) ise ev bilgisayarı provası (yaklaşık yarım saat, Claude kapalı).
5. **Bekleyen eski adım — BitLocker (disk şifrelemesi):** okul bilgisayarında Y10 pilotundan, ev bilgisayarında gerçek
   verinin ilk açılışından önce açılmış olmalıdır (K-YW-48, K-YW-51). Ev provasında sağlık ekranlarının açılması da buna
   bağlıdır; kapalıysa prova "kilitli" durumu gösterir, engellenmez.
6. **Google Drive:** okul bilgisayarında Google Drive masaüstü programının kurulu olması Y10'dan önce gerekir; Y8 testleri
   sıradan bir klasörle yapılır.
7. **Sanal makine koşuları** (Y8-6, Y8-8, Y8-10) öncesi haber verilir; tam tur 70 dakikadan uzun sürer.

## Y9'a ve sonrasına bırakılanlar

Y9: simge ve kurucu görselleri (yol haritası simgeyi Y8-1 ve Y9'da anıyordu; tek yeri Y9'dur), açılış görseli, pencere
çubuğu, erişilebilirlik kalemleri. Y10: gerçek donanımda ve gerçek Google Drive klasörüyle yedek, okul bilgisayarında
kurulum, gerçek salonda tören denemesi, hukuki metinler, belgelerin tam yeniden yazımı, `main`'e birleştirme ve 1.0.0.
Teslimden sonra: kod imzalama, electron-builder 27, aralık dışı paket yükseltmeleri (K-Y7-3 (a)).

**Y8-10'dan devralınan girdiler (2026-12-23):** elektrik kesintisine karşı sağlamlaştırma (K-23'ün iki ürün bulgusu),
kabul turu ve test sağlamlaştırmaları, ürün ve belge kalemleri. Liste yol haritasının "Y9 — Görünüm" bölümündedir
(`2026-11-11-yerel-windows-gecisi-ana-yol-haritasi.md` §2); Y9 planı yazılırken süzülür.
