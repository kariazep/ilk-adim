# D — Masaüstü teknolojisi araştırması (web)

> **Tarih:** 2026-11-08 (UTC) · **Depo:** `E:/Proje/Kayıt`, dal `dev`, **HEAD `d6b4f2c3a5d6fac8e48987dcdad5ca64b2764d6e`** (`git rev-parse HEAD`)
>
> **Yalnız araştırma — depo salt-okunur kaldı.** Depoda hiçbir dosya değiştirilmedi ya da oluşturulmadı; `npm install` / build / `db reset` / vitest / tsc koşulmadı. Kullanılan komutlar: `git grep`, `git ls-files`, `sed`, `grep` (depo okuma); `npm view`; `curl -sL` (yalnız okuma); WebSearch / WebFetch. İndirilen hiçbir şey çalıştırılmadı. Ham kaynak kopyaları rapor klasörünün DIŞINDA durur: `C:/Users/omrko/AppData/Local/Temp/claude/af73dd9badc5e586/e100b697-b721-4e56-a8cb-d048b06ab241/scratchpad/ham-d/`.
>
> **Erişim tarihi:** her kaynak 2026-11-08 (UTC). Son birkaç sorgu yerel saatle (UTC+3) gece yarısını aşıp 2026-11-09'a düştü; tarih farkı sonuçları etkilemez.

**Okuma kılavuzu.** `[S12]` = §14'teki kaynak numarası. **ÖLÇÜLDÜ** = sayının yanında komutu yazılı. **TAHMİN** = ölçülmemiş çıkarım. **DOĞRULANMALI** = kanıt eksik ya da çelişkili; kısa bir deneme (PoC = "proof of concept", küçük kanıt denemesi) ya da kullanıcı kararı gerekir. Tüm DOĞRULANMALI maddeleri §13'te toplanmıştır. Hedef okur: yazılımcı olmayan ürün sahibi + sonraki planlama turunun teknik ajanları; bu yüzden teknik terimler ilk geçtikleri yerde bir cümleyle açıklanır, ayrıca §0.5'te sözlük vardır.

---

## §0 Tek bakışta

### 0.1 Sonuç (8 madde)

1. **Masaüstü kabuğu: Electron.** Electron, uygulamanın içine Chromium (tarayıcı motoru) ve Node.js (sunucu tarafında JavaScript çalıştıran ortam) gömer. Mevcut React ekranları değişmeden açılır; Node tarafında yazılacak "ana süreç" veritabanı programlarını başlatır, zamanlanmış işleri çalıştırır, yedek alır, güncellemeyi yönetir. Tauri 2 (Rust tabanlı, sistemin WebView2'sini kullanan daha küçük kabuk) bu iş için ya Rust bilgisi ya da ek bir Node/Deno yan süreci ister; Postgres de pakete girince Tauri'nin boyut avantajı büyük ölçüde erir. [S1–S5, S26–S29, S36]
2. **Veritabanı: gömülü GERÇEK PostgreSQL 17 + PostgREST 16.5 yan süreci.** PostgREST, PostgreSQL'i `supabase-js` kütüphanesinin konuştuğu REST arayüzüne çeviren küçük bir programdır. Gerekçe (ÖLÇÜLDÜ, komutlar Ek A'da): 267 migration, 369 `create policy`, 718 `security definer`, 932 `auth.uid()`, 242 `.from(` + 166 `.rpc(` istemci çağrısı; üretim PostgreSQL 17 (`supabase/config.toml` → `[db] major_version = 17`). Bunları değiştirmeden çalıştırmanın olgun tek yolu gerçek PostgreSQL + gerçek PostgREST'tir. [S57–S59, S75]
3. **PGlite (PostgreSQL'in WebAssembly derlemesi) birincil seçilmemeli.** Tek bağlantı; sürüm 0.5.15 (1.0 öncesi); README rozeti "alpha"; motor PG 18.6 (üretim 17); `pg_cron` yok; 2026'da NodeFS bozulma ve uzun çalışma hataları bildirilmiş; tinbase ölçümüne göre ≈575–650 MB bellek (ikincil). Yedek seçenek / PoC olarak kalsın. [S49–S52, S60]
4. **Güncelleme: `electron-updater` 6.x + NSIS kurucusu + yalnız yayın dosyalarını tutan AYRI herkese açık GitHub deposu.** Özel depo, her kullanıcının bilgisayarında bir jeton (`GH_TOKEN`) ister; yapımcılar bunu "çok özel durumlar için" diye işaretliyor. NSIS'te fark-indirme (blockmap) var; yerleşik geri alma yok → "güncellemeden önce otomatik yedek" zorunlu. electron-builder 27 (şu an alfa) imzasız Windows uygulamasında güncellemeyi reddedecek → 26.x'te kalın. [S38–S44, S47]
5. **Kod imzalama: Microsoft Artifact Signing (eski adı Trusted Signing) Türkiye'de KULLANILAMIYOR.** Microsoft Learn'e göre kurumlar için ABD, Kanada, AB, Birleşik Krallık, Avustralya, Yeni Zelanda, Japonya, Güney Kore, Singapur, İsviçre, Norveç, İsrail; bireyler için yalnız ABD/Kanada. Seçenekler: OV sertifika (SSL.com eSigner yıllık $180; Certum "€209'dan"; Sectigo ≈$219–226 — son ikisi ikincil) ya da imzasız. İmzasızsa SmartScreen "Windows protected your PC" + "Run anyway" gösterir; Windows 11 Smart App Control (akıllı uygulama denetimi) zorlayıcı kipteyse itibarı olmayan imzasız dosyaları — `postgres.exe` ve `postgrest.exe` dahil — tümüyle engeller. Tek okullu kurulumda SmartScreen itibarı birikmez (Microsoft: "birkaç hafta ve yüzlerce temiz kurulum"). [S20–S24, S64–S66]
6. **Veri koruma:** PostgreSQL ve PGlite'ta diskte şifreleme (TDE) yok → BitLocker / Cihaz Şifrelemesi + uygulama kilidi (PIN, boşta kilit) + şifreli yedek (`age` ya da AES-256); anahtarlar Windows DPAPI ile (Electron `safeStorage`). KVKK Kurul Kararı 2019/10: ihlal bildirimi, öğrenilmesinden itibaren en geç 72 saat. [S8, S25, S67]
7. **Türkiye'ye özgü iki tuzak:** (a) Windows kullanıcı adında/yolunda ç, ğ, ı, ö, ş, ü bulunması — PostgreSQL araçlarının (initdb) Windows'ta bazı ASCII-dışı yollarda hata verdiği posta listesi kayıtlarında var; ikili/veri/geçici dizinleri ASCII-yola almak ya da PoC ile doğrulamak gerekir. (b) Sıralama ve büyük-küçük harf: `initdb` yerel ayarı (ICU `tr-TR`) kararı, mevcut `ilike` çözümüyle birlikte test edilmeli. [S53, S77, S75]
8. **Sonraki adım:** §0.3'teki 8 maddelik PoC kapısı ve §0.4'teki kullanıcı soruları.

### 0.2 Karşılaştırma tablosu (4 seçenek × 12 ölçüt)

| Ölçüt | **A) Electron + gömülü PostgreSQL 17 + PostgREST (ÖNERİLEN)** | B) Electron + PGlite | C) Tauri 2 + PostgreSQL/PostgREST yan süreçleri | D) Hazır genç paketler (tinbase, Oliphaunt) |
|---|---|---|---|---|
| Olgunluk (kanıt) | Electron ★123,8 bin; PostgREST ★27,7 bin, PG onlarca yıllık; birleşimi (paketleme) bize ait iş | PGlite 0.5.15, "alpha" rozeti, 167 açık issue, 2026'da Electron/WAL/uzun-çalışma hataları [S49–S52] | Tauri ★112,6 bin; Rust gerektirir; DB tarafı A ile aynı | tinbase: "Alpha — not production-ready", 4 aylık; Oliphaunt 0.3.1 [S60, S63] |
| Mevcut koda uyum | PG 17 = üretim ana sürümü; migration/RLS/RPC aynen; supabase-js aynen (gerçek PostgREST) | PG 18; `pg_cron` yok; PostgREST yok (taklit gerekir) | A ile aynı DB; EF mantığı Rust'a ya da Node/Deno yan sürecine | Kısmi: REST ≈%85, Auth ≈%80 (MFA yok) [S60] |
| Windows 10/11, ARM | Win 10+; Electron arm64 var; PG arm64 (theseus) var; PostgREST yalnız x64 → Win11 ARM'da emülasyon | Aynı WASM tüm mimarilerde | WebView2 gerekir; PostgREST/PG durumu A ile aynı | Oliphaunt Windows: yalnız x64 paketi görünüyor |
| Kurulum boyutu | TAHMİN ≈125–160 MB (Electron NSIS ≈70–90 + PG ≈40–46 + PostgREST ≈14) | TAHMİN ≈85–110 MB | TAHMİN ≈70–160 MB (alt uç: EF Rust'a yazılırsa; üst uç: Node/Deno yan süreci) | — |
| Bellek | Ölçülmedi (DOĞRULANMALI); native PG boşta ≈59 MB (tinbase, macOS, ikincil) | ≈575–650 MB WASM yığını, küçülmüyor (tinbase, ikincil) | Ölçülmedi | native ≈49–66 MB, PGlite ≈610–640 MB (tinbase) |
| Çökme / kapanış dayanıklılığı | WAL (yazma günlüğü) + `pg_ctl stop -m fast`; kütüphanenin Windows `stop()` kodu zorla öldürür → kendi durdurma kodu şart | NodeFS: bozuk WAL ile açılamama raporları (#884, PR #994 birleşmedi), veri dizini kilidi yok (PR #892) | A ile aynı | — |
| Zamanlanmış işler (`pg_cron` yerine) | Uygulama içi zamanlayıcı (10 iş), açılışta telafi | Aynı | Aynı | tinbase `cron.*` API'si hazır (UTC) |
| Yedek aracı | `pg_dump`/`pg_restore` (theseus paketinde var, zonky npm paketinde YOK) | `pglite-tools` pgDump (WASM) + `dumpDataDir()` | A ile aynı | tinbase `db export` (native) |
| Tek tık güncelleme | `electron-updater` (fark-indirme, NSIS) | Aynı | Tauri updater (imza zorunlu, tam paket) | — |
| Bakım yükü (sahip yazılımcı değil, kod yazan ajanlar TypeScript biliyor) | Tek dil (TS); 3 süreç yönetimi | Tek süreç ama sık kırılan sürümler | Rust + TS; WebView2 sürüm farkları | Bağımlılık riski yüksek |
| En büyük riskler | Yan süreç ikililerinin imzası (Smart App Control), "yönetici olarak çalıştır" ve ASCII-dışı yol sorunları, boyut | Kararlılık, bellek, PG 18 farkı, PostgREST boşluğu | Rust becerisi, EF portu, WebView2 eksik makineler | Alfa kalite |
| Karar | **Birincil** | Yedek / PoC | İkincil (yalnız EF Rust'a yazılacaksa) | İzlemede |

### 0.3 Gerekçeli öneri ve PoC kapıları

**Öneri: A.** Gerekçe tek cümlede: ürünün veri katmanı Supabase'in Postgres + RLS + RPC + PostgREST sözleşmesine dayanıyor; bu sözleşmeyi bozmadan yerelleştirmenin en az riskli yolu aynı bileşenleri (gerçek PostgreSQL, gerçek PostgREST) yerel süreç olarak çalıştırmaktır; kabuk olarak Electron, yan süreçleri ve EF mantığını tek dilde (TypeScript) yönetmeyi sağlar.

**Karar kapıları (her biri kısa PoC; hepsi geçmeden mimari kesinleşmez):**

| # | Kapı | Geçme ölçütü |
|---|---|---|
| K1 | Migration'lar boş PG 17.11'de (Supabase kabuk şemaları — `auth`, `storage`, roller — taklit edilerek) hatasız uygulanır | 267 migration geçer; pgTAP'ın seçilmiş alt kümesi geçer |
| K2 | PostgREST 16.5 + statik JWT ile mevcut `supabase-js` çağrıları çalışır | Örnek ekran seti (çocuk listesi, aidat, kura) aynen çalışır |
| K3 | Temiz Windows 10 22H2 ve Windows 11 sanal makinesinde kurulum → ilk açılış → güncelleme → kaldırma | Yönetici izni istemez; veri korunur |
| K4 | Ç-ğ-ı-ö-ş-ü içeren kullanıcı adıyla (ör. `Çağlar Şımşek`) kurulum | `initdb` ve `postgres` başlar (aksi halde ASCII yol stratejisi) |
| K5 | "Yönetici olarak çalıştır" ile açılış | Ya çalışır (pg_ctl yolu) ya da net uyarı + yeniden başlatma |
| K6 | Sert kapatma / elektrik kesintisi / Windows oturum kapatma | Sonraki açılışta çökme-kurtarma başarılı; veri kaybı yok |
| K7 | Defender + Smart App Control (zorlayıcı kip) + SmartScreen davranışı | İmzalı/imzasız senaryo kayda geçer |
| K8 | Bellek ve açılış süresi ölçümü (Windows 10, 8 GB RAM) | Açılış < 15 sn, toplam RAM < 1,2 GB (ölçüt kullanıcıyla netleşir) |

### 0.4 Kullanıcıya sorulacaklar (bu araştırmadan doğanlar)

- **Q-D1 İmza sertifikası:** Türkiye'de Artifact Signing yok; OV sertifika alınsın mı (yaklaşık $180–230/yıl + kimlik doğrulama süreci, anahtar donanımda/bulutta) yoksa ilk sürümler imzasız mı çıksın (SmartScreen/Smart App Control uyarıları kabul)?
- **Q-D2 Güncelleme yeri:** Yalnız kurulum dosyalarını tutan ayrı **herkese açık** bir GitHub deposu kabul mü (kaynak kod özel kalır, yükleyiciyi herkes indirebilir)? Alternatif: Cloudflare R2 + kendi alan adı.
- **Q-D3 Yapay zekâ yardımı:** Korunsun mu? Korunacaksa her okulun kendi Google anahtarını girmesi mi (soru metni Google'a gider; KVKK aydınlatması), yoksa özellik kaldırılsın mı? (Yardım Merkezi'nin statik konu bölümü internetsiz çalışır.)
- **Q-D4 Kura çevrimdışı:** İnternet yoksa mevcut "salon" yöntemi (fiziksel çekilişle girilen 6 haneli sayı) yeterli mi?
- **Q-D5 Windows ARM:** Windows 11 ARM bilgisayarlar hedef mi? (PostgREST için resmi ARM64 ikilisi yok.)
- **Q-D6 Yedek hedefi:** OneDrive/Google Drive klasörüne şifreli kopya istenir mi (veri yurt dışı sunucuya gider; KVKK md.9 değerlendirmesi) yoksa yalnız USB/harici disk mi?
- **Q-D7 Uygulama kilidi:** PIN yeterli mi, Windows Hello de istenir mi? (Hazır Electron/Tauri eklentisi bulunamadı.)
- **Q-D8 Hata izleme:** Sentry kalsın mı (varsayılan kapalı, onayla açılır) yoksa yalnız yerel günlük mü?
- **Q-D9 Kurulum türü:** Kullanıcı-başına kurulum (yönetici izni istemez, `%LOCALAPPDATA%`) onaylanır mı?
- **Q-D10 En eski Windows:** Windows 10 22H2 (Microsoft desteği 14 Ekim 2025'te bitti) hâlâ hedef mi, yoksa yalnız Windows 11 mi?

### 0.5 Sözlük (kısa)

- **Electron:** Uygulamanın içine Chromium ve Node.js koyan masaüstü çerçevesi. **Chromium:** Chrome'un açık kaynak tarayıcı motoru. **Node.js:** Tarayıcı dışında JavaScript çalıştıran ortam.
- **Tauri:** Rust ile yazılmış, tarayıcı motoru olarak Windows'un WebView2'sini kullanan daha küçük çerçeve. **WebView2:** Microsoft Edge tabanlı, uygulamalara gömülen web görüntüleyici; "Evergreen" = Windows tarafından kendiliğinden güncellenen kopya; "bootstrapper" = onu indirip kuran ≈2 MB'lık küçük kurucu.
- **Yan süreç (sidecar):** Ana uygulamanın yanında ayrı çalışan yardımcı program (ör. `postgres.exe`).
- **PostgreSQL:** Gerçek veritabanı sunucusu. **PGlite:** Aynısının WebAssembly (tarayıcı/Node içinde çalışan taşınabilir kod) derlemesi. **PostgREST:** Veritabanını REST adreslerine çeviren program. **RLS:** Satır düzeyi güvenlik politikaları. **RPC:** Veritabanında tanımlı, istemciden çağrılan fonksiyon. **WAL:** Veritabanının yazma günlüğü (çökmeden sonra kurtarma için). **TDE:** Diskte saydam şifreleme. **`pg_cron`:** PostgreSQL içinde zamanlanmış iş çalıştıran eklenti.
- **NSIS / MSI / MSIX:** Windows kurulum paketi biçimleri (NSIS: Electron'un varsayılanı, .exe kurucu; MSI: kurumsal toplu dağıtım; MSIX: Mağaza/modern paket).
- **SmartScreen:** Windows'un indirilen dosyaları itibarına göre uyaran filtresi. **Smart App Control (SAC):** Windows 11'de imzasız/itibarsız uygulamaları baştan engelleyebilen koruma. **OV / EV:** Kod imzalama sertifikasının doğrulama düzeyleri (kurum / genişletilmiş). **Zaman damgası:** İmzanın sertifika süresi dolduktan sonra da geçerli kalmasını sağlayan ek imza.
- **DPAPI:** Windows'un kullanıcı hesabına bağlı şifreleme servisi. **BitLocker:** Windows disk şifrelemesi. **`age`:** Basit dosya şifreleme biçimi.
- **CSPRNG:** Şifreleme düzeyinde rastgele sayı üreteci. **commit-reveal:** Önce sonucun özetini (hash) ilan edip sonra tohumu açıklama yöntemi. **drand:** Birçok kurumun birlikte ürettiği, doğrulanabilir halka açık rastgelelik işareti.

---

## §1 Electron ve Tauri v2 (2026 durumu)

### 1.1 Güncel sürümler (ÖLÇÜLDÜ — `npm view <paket> version time --json`, Ek A)

| Bileşen | Sürüm | Yayın tarihi | Not |
|---|---|---|---|
| electron | **45.2.3** | 2026-11-04 | Chromium 156.0.8078.80, Node 24.22.2, V8 15.6 (`curl -sL https://electronjs.org/headers/index.json`) [S4]; destekli hatlar 45 / 44 (44.10.2, Chromium 152) / 43 (43.8.7, Chromium 150) [S2]; 46.0.0-alpha.7 çıktı |
| electron-builder | 26.18.0 | 2026-10-20 | `next` etiketi 27.0.0-alpha.14 |
| electron-updater | 6.8.11 | 2026-10-20 | `next` etiketi 7.0.0-alpha.13 |
| @electron-forge/cli | 8.0.1 | 2026-09-29 | |
| electron-vite | 6.0.0 | 2026-10-14 | eş bağımlılık: `vite ^6 \|\| ^7 \|\| ^8` (projede Vite ^8.3.5) |
| @tauri-apps/cli / api | 2.12.4 | 2026-10-21 / 2026-10-14 | `next` = 3.0.0-alpha (Tauri 3 alfada) |
| @tauri-apps/plugin-updater | 2.14.1 | 2026-10-28 | |
| GitHub ★ / açık issue | electron 123,8 bin / 783; tauri 112,6 bin / 1 511; electron-builder 14,7 bin / 61 | | `curl -sL https://api.github.com/repos/<repo>` [S46] |

### 1.2 Windows destek matrisi

| Hedef | Electron 45 | Tauri 2.12 |
|---|---|---|
| Windows 10 (x64) | Evet — README: "Windows 10 and up" [S1] | Evet — WebView2, Windows 10 1803+ ile birlikte gelir [S26] |
| Windows 11 x64 | Evet | Evet |
| Windows 11 ARM64 | Evet (arm64 paketi var: 149,0 MB zip, ÖLÇÜLDÜ [S5]) | Evet (`aarch64-pc-windows-msvc`; NSIS kurucusu x86 emülasyonda, uygulama yerli ARM64) [S27] |
| Windows 10 ARM64 | **DOĞRULANMALI:** Electron README "Windows 10 and up" diyor; Chrome sayfası ARM için "Windows 11 and up" diyor [S1, S15] | **DOĞRULANMALI** |
| Windows 7 / 8 / 8.1 | **Hayır** — Electron 23'ten beri Windows 10+ şart [S3] | Belge "Windows 7 and later" ve özel bölüm içerir [S26, S27]; ama güncel WebView2 sürümlerinin Win 7/8 sınırı doğrulanmadı → hedeflenmez |
| 32-bit Windows | **Hayır** — Electron 44+ yalnız 64-bit yayımlanıyor [S3] | i686 hedefi var (updater platform anahtarları) [S28] |
| Windows Server / LTSC / S-modu | **DOĞRULANMALI** | **DOĞRULANMALI** |

Windows 10 durumu: Home/Pro 22H2'nin desteği **14 Ekim 2025'te bitti** [S18]. Microsoft Edge ve WebView2 Runtime Windows 10 22H2'de **en az Ekim 2028'e** kadar güncelleme almaya devam edecek [S16]. Chrome sistem gereksinimleri Intel için "Windows 10 ve üstü", ARM için "Windows 11 ve üstü"; Windows 10 için bitiş tarihi yazmıyor [S15]. Sonuç: Chromium (Electron) ve WebView2 (Tauri) tarafında Windows 10 22H2 bu süre boyunca sorun çıkarmaz; asıl risk işletim sisteminin kendi güvenlik yamalarıdır (tüketici ESU bitişi 13 Ekim 2026, ikincil kaynak, DOĞRULANMALI [S74]) — KVKK açısından Windows 11 tercih edilmeli.

### 1.3 WebView2 gereksinimi ve Evergreen bootstrapper (yalnız Tauri'yi ilgilendirir)

- Electron kendi Chromium'unu taşır; WebView2'ye ihtiyaç duymaz.
- Tauri belgesi: kurucu varsayılan olarak `downloadBootstrapper` kullanır (0 MB ek boyut, **internet gerekir**); seçenekler: `embedBootstrapper` ≈1,8 MB (internet gerekir), `offlineInstaller` ≈127 MB (internetsiz), `fixedRuntime` ≈180 MB, `skip` [S27, S31]. Microsoft: Evergreen Runtime Windows 11'in parçasıdır; "Windows 10 cihazların büyük çoğunluğunda yüklüdür, az sayıda cihazda yoktur"; bootstrapper ≈2 MB; "Standalone" kurucu çevrimdışı içindir; Fixed Version paketi **250 MB'tan büyük** ve Windows 10'da (v120+) `icacls` izinleri gerektirir [S17].
- Bu proje için: okul bilgisayarında internet olmayabilir → Tauri'de `offlineInstaller` (+127 MB) seçilirse boyut avantajı kayboluyor.

### 1.4 Kurulum boyutu ve bellek

- **ÖLÇÜLDÜ:** Electron v45.2.3 Windows hazır paketleri: `electron-v45.2.3-win32-x64.zip` **150,9 MB**, `…win32-arm64.zip` **149,0 MB** (`curl -sL https://api.github.com/repos/electron/electron/releases/tags/v45.2.3`) [S5]. NSIS sıkıştırmasıyla kurulum dosyası bunun kabaca yarısı kadar olur (TAHMİN ≈70–90 MB; DOĞRULANMALI).
- Tauri: belgeler çok küçük ikili vurgular [S37]; bağımsız ölçüm yalnız ikincil: Hopp blogu, **macOS, tek çalıştırma**: Tauri 8,6 MiB / Electron 244 MiB; altı pencerede bellek ≈172 MB / ≈409 MB; yazar "tuz ile alın" diyor [S73]. **Windows ölçümü bulunamadı → DOĞRULANMALI.**
- Bu projede fark daralır: PostgreSQL Windows paketi 46,5 MB (theseus x64 zip) [S55], PostgREST 14,4 MB [S59], Tauri'de EF mantığı için Node/Deno yan süreci (tinbase'in Bun ile derlenmiş tek ikilisi ≈58 MB, ölçek örneği [S60]). TAHMİN: Tauri'nin ≈100 MB'lık teorik avantajı toplamda ≈%20–40'a iner.

### 1.5 Güvenlik modeli

- **Electron:** 20 maddelik resmî kontrol listesi: yalnız güvenli içerik yükle, bağlam yalıtımını (`contextIsolation`) aç, süreç kum havuzunu (sandbox) aç, CSP tanımla, gezinmeyi/yeni pencereyi sınırla, `shell.openExternal`'ı güvenilmeyen URL ile kullanma, IPC gönderenini doğrula, **madde 18: `file://` yerine özel protokol kullan**, madde 19: "fuse"ları ayarla (ör. `runAsNode` kapat) [S6, S13]. Ek yük: Chromium uygulamayla birlikte gelir → her Chromium güvenlik yaması için yeni uygulama sürümü gerekir; Electron desteği "son 3 kararlı hat" ve 8 haftalık sürüm temposu [S2]; Edge 152'den beri 2 haftalık ana sürüm temposuna geçti [S16]. Uygulama yalnız yerel içerik yüklediği için uzaktan kod saldırı yüzeyi küçüktür, ama güncelleme disiplini şart.
- **Tauri:** Güven sınırı Rust çekirdek ↔ WebView arasındadır; WebView yalnız tanımlı IPC üzerinden ve "capabilities" (yetki dosyaları) izin verdiği komutlara erişir; CSP ayrıca tanımlanır [S30]. WebView2 güvenlik yamalarını Windows/Edge güncellemesi getirir → uygulama sahibinin yama yükü daha azdır.
- **Sonuç:** İkisi de yeterince güvenli; Tauri'nin bakım avantajı gerçek, Electron'un avantajı kendi dilimizde (TS) yazılabilmesi.

### 1.6 Node erişimi ve yan süreç yönetimi

- Electron ana süreci tam Node 24 API'sidir: `child_process` (postgres/postgrest başlatma), `net` (boş port bulma), `fs`, `crypto`, zamanlayıcı kütüphaneleri (ör. `croner` 11.0.0, MIT [S45]).
- **EF mantığının taşınabilirliği (ÖLÇÜLDÜ):** `git ls-files 'supabase/functions/**/*.ts' | wc -l` → **70 TS dosyası, ≈20 232 satır** (`… | xargs cat | wc -l`). Deno'ya özgü kullanım yalnız `Deno.env` (132 kez), `Deno.serve` (47) ve `Deno.readFile` (3) (`git grep -h -o -E "\bDeno\.[a-zA-Z]+"`); `npm:` içe aktarma 40 satır (supabase-js 32, pdf-lib 5, fontkit 2, exceljs 1). Yani EF'ler büyük ölçüde Web standardı `Request/Response` yazan işlevler: ince bir Node bağdaştırıcısıyla ana süreçte çalıştırılabilir görünüyor (DOĞRULANMALI — PoC).
- **Tauri:** ana süreç Rust'tır. EF mantığı için seçenekler: (a) Rust'a yeniden yazım (büyük iş), (b) `externalBin` ile Node/Deno ikilisi yan süreç olarak gömmek (belge: hedef üçlüsü soneki `-$TARGET_TRIPLE` zorunlu) [S29], (c) mantığı WebView içine taşımak (sır/dosya erişimi gerekenler için uygun değil). Tauri'nin `plugin-sql` eklentisi yalnız **istemcidir** (sqlx; SQLite/MySQL/PostgreSQL'e bağlanır), PostgreSQL sunucusunu gömmez [S36].

### 1.7 React + Vite SPA'sını (tek sayfalı uygulamayı) taşıma kolaylığı

- İkisinde de Vite çıktısı (`dist`) olduğu gibi kullanılır; kalan iş ana süreç/kabuk kodudur. Electron için `electron-vite` 6.0.0 (Vite 8 destekli) ya da Forge 8 Vite eklentisi [S45]. Tuzaklar §12'de.
- BrowserRouter: Tauri kaynak kodunda varlık bulunamazsa `index.html`'e düşme **doğrulandı** (`crates/tauri/src/manager/mod.rs`: `{path}` → `{path}.html` → `{path}/index.html` → `index.html`) [S33]. Electron'da bunu kendi `protocol.handle` kodumuzla yazmak gerekir.

### 1.8 Ağır yerel veritabanı için hangisi uygun?

- Electron: Node `child_process` ile gerçek PostgreSQL + PostgREST başlatmak doğrudan; ayrıca `@oliphaunt/ts` gibi Electron'u destekleyen gömülü PostgreSQL SDK'ları var [S63].
- Tauri: Rust tarafında `postgresql_embedded` 0.22.0 kutusu (5,8 milyon indirme; varsayılan kaynak theseus-rs ikilileri; "bundled" özelliği) ya da `externalBin` yan süreçleri [S56, S29]. Evil Martians: Tauri yan süreçleri çoğunlukla kısa görevler içindir, uzun ömürlü süreç istemek sınırdır (ikincil, DOĞRULANMALI) [S74].
- **Karar:** Electron (§0.1 madde 1).

---

## §2 PGlite (`@electric-sql/pglite`)

### 2.1 Güncel durum

- **Sürüm:** 0.5.15 (2026-11-03, Apache-2.0); `pglite-tools` 0.4.15; `pglite-socket` 0.2.18 (`npm view … version time license --json`, ÖLÇÜLDÜ) [S45]. GitHub: ★16 249, 167 açık issue, oluşturulma 2024-02-19, son push 2026-11-04 (`curl -sL https://api.github.com/repos/electric-sql/pglite`) [S46].
- **Motor:** değişiklik günlüğü "0.5.9: upgrade to PostgreSQL 18.6" der [S51]. Üretim Supabase PostgreSQL **17**'dir (`supabase/config.toml` → `[db]` → `major_version = 17`, `grep -n major_version supabase/config.toml`). Büyük sürüm farkı → migration'lar PG 18'de ayrıca denenmeli (DOĞRULANMALI).
- **Olgunluk beyanı:** README'deki rozet "status: alpha"; "Limitations: PGlite is single user/connection."; dosya sistemi belgesi "VFS'ler aktif geliştirme altında" der [S49].

### 2.2 Node / Electron'da dosya kalıcılığı

- Node'da `new PGlite('./yol/pgdata')` ya da `dataDir` ile **NodeFS** kullanılır (Node, Bun, Deno'da çalışır; tarayıcıda çalışmaz). Tarayıcıda IndexedDB (`idb://`) ya da OPFS vardır [S49].
- Electron'da doğru yer **ana süreç** (Node) olmalı; renderer'da (tarayıcı tarafı) IndexedDB kullanılırsa veri Chromium profil klasöründe kalır ve "tarayıcı verisini temizle" gibi eylemlerden etkilenir — önerilmez. `dumpDataDir()` ham veri dizinini `tar.gz` olarak verir; yalnız PGlite'a geri yüklenebilir, "diğer Postgres sürümleriyle uyumsuz olabilir" uyarısı vardır [S49].

### 2.3 Desteklenen eklentiler (katalog: `docs/extensions/extensions.data.ts`, 48 kayıt — `grep -c "^    name:"`) [S50]

| Grup | Kayıtlar |
|---|---|
| `postgres/contrib` (33) | amcheck, auto_explain, bloom, btree_gin, btree_gist, citext, cube, dict_int, dict_xsyn, earthdistance, file_fdw, fuzzystrmatch, hstore, intarray, isn, lo, ltree, pageinspect, pg_buffercache, pg_freespacemap, pg_surgery, pg_trgm, pg_visibility, pg_walinspect, pg_stat_statements, seg, tablefunc, tcn, tsm_system_rows, tsm_system_time, unaccent, uuid-ossp, **pgcrypto** |
| Harici (14) | pgvector, pgtap, pg_uuidv7, pg_ivm, pg_hashids, Apache AGE, PostGIS, pg_textsearch, pgmq, pg_partman, pgaudit, pg_repack, hypopg, plpgsql_check |
| PGlite eklentisi (1) | `live` (canlı sorgu) |

- **`pg_cron` YOK** (katalogda `cron` kelimesi yalnız "acronym" içinde geçer — `grep -n -i cron pglite-ext-data.ts`); `pg_net`, `pgsodium`/vault, `pg_graphql`, `pgjwt` da yok.
- Projenin ihtiyacı (ÖLÇÜLDÜ, Ek A): yalnız **pgcrypto** (`digest(` 36, `gen_random_bytes` 28 kullanım) ve **pg_cron** (9 migration'da `create extension if not exists pg_cron`, 10 `cron.schedule` işi: `anonimize-lottery-applications`, `cleanup-idempotency-keys`, `cleanup-rate-limits`, `expire-support-sessions`, `mark-overdue-invoices`, `purge-audit-log`, `purge-departed-children`, `purge-prereg-submissions`, `scan-attendance-alerts`, `scan-trial-notifications`). `gen_random_uuid` (101) PostgreSQL çekirdeğindedir. → PGlite'ta pgcrypto tamam, zamanlanmış işler uygulama zamanlayıcısına taşınmak zorunda (gömülü gerçek PostgreSQL'de de aynı: `pg_cron` ne zonky ne theseus paketinde var).

### 2.4 Bağlantı modeli

- Tek kullanıcı / tek bağlantı. `pglite-socket` (PostgreSQL tel protokolü sunucusu) bir **çoklayıcı** (multiplexer) ile çok bağlantıya izin verir ama belge "tüm kullanım durumlarının çalışması garanti değil", "SSL desteklenmez" der [S49]. Açık PR #1054 (2026-07-15) "Worker destekli postmaster ile çok oturum" ve açık PR #977 (havuzlu `postgres.js` istemcileri için genişletilmiş-sorgu yalıtımı) çok bağlantı desteğinin henüz olgunlaşmadığını gösterir [S52]. `pg` (node-postgres) için `createPgConfig()` 0.5.13'ten beri var [S49, S51].
- PostgREST havuz açar ve hazırlanmış ifadeler kullanır → PGlite'ın çoklayıcısı üzerinden çalışması **doğrulanmadı** (DOĞRULANMALI; yalnız PoC ile).

### 2.5 Yedek

- `@electric-sql/pglite-tools` → `pgDump({ pg })`: pg_dump'ın WASM derlemesi; çıktıyı `--inserts` biçiminde üretir, `-j 1` zorlar; aynı tek bağlantıda çalıştığı için çalıştırıldıktan sonra `DEALLOCATE ALL` yapar (açık hazırlanmış ifadeleri bozar) [S49]. Geri yükleme: dökümü `pg.exec()` ile yeni örneğe vermek; arama yolunu (`search_path`) elle ayarlamak gerekir. `dumpDataDir()` ham yedektir (bkz. 2.2).

### 2.6 Electron / ASAR / Windows bilinen sorunlar (GitHub issue/PR kayıtları; `curl -sL "https://api.github.com/search/issues?q=repo:electric-sql/pglite+<anahtar>"`) [S52]

| Kayıt | Durum | Ne anlatıyor | Bu projeye etkisi |
|---|---|---|---|
| #813, PR #951, PR #1033 | #813: açılış 2025-10-11, kapanış 2026-06-19; PR #951 **birleşti 2026-06-19**; PR #1033 **birleşti 2026-07-02** | Paket Electron'da "Node değil" sanılıyordu (`IN_NODE` denetimi); renderer hariç tutuldu, ana süreç `process.type` ile Node olarak tanınır oldu | Electron desteği ancak 2026-06/07'de düzeltildi → sürüm sabitleme (bu tarihten sonraki sürümler) şart |
| #769 | açık (açılış 2025-08-20) | `db.listen()` Electron Node işçi iş parçacığında kalıcı takılıyor | LISTEN/NOTIFY işçide kullanılmaz |
| #398 | açık (açılış 2024-10-18) | `PGliteWorker` + Electron | Worker kipi önerilmez |
| #770 | kapalı (açılış 2025-08-22, kapanış 2025-09-24) | Windows 11 + Electron 37.3'te başlatırken ≈21 terminal penceresi açılıyor, ana süreç bloklanıyor | Windows'ta ilk açılış testi şart |
| #884 | açık (açılış 2026-02-01) | Rastgele `RuntimeError: Aborted()` | Kararlılık belirsizliği |
| PR #994 | açılış 2026-05-19, **birleştirilmeden kapandı 2026-05-25** | NodeFS veri dizini, bozuk WAL/checkpoint yüzünden açılamıyor; "launchd SIGTERM–kapanış denetim noktası yarışı WAL'ı yırtıyor" tartışması | Kirli kapanışta veri dizini açılmayabilir |
| PR #892 | açık (açılış 2026-02-16) | NodeFS'te veri dizini kilidi yok → çok süreçli bozulma | `app.requestSingleInstanceLock()` zorunlu |
| #1115 | açılış 2026-10-01, kapanış 2026-10-13 | 0.5.8'de her hatalı ifade yığın bütçesinden kalıcı pay yiyor; ≈1 800 hatadan sonra tüm ifadeler "stack depth limit exceeded" veriyor, örnek yeniden açılana dek | Düzeltmeli sürüm + yeniden başlatma nöbetçisi |
| #965 | açılış 2026-04-07, kapanış 2026-04-09 | 0.4.3'te ≈651 453 satırda durma | Düzeltildi |

- **ASAR** (Electron'un uygulama dosyalarını tek arşivde toplaması): PGlite+ASAR için belgelenmiş sorun **bulunamadı** (DOĞRULANMALI). İlke olarak veri dizini ASAR dışında (`%LOCALAPPDATA%`) olmalı; WASM/veri dosyaları için `asarUnpack` denenmeli.

### 2.7 Boyut ve bellek

- README: "yalnız 3 MB gzip" [S49]. tinbase'in kendi ölçümü (Apple Silicon Mac, ikincil): PGlite WASM yığını boşta ≈575–650 MB, yük altında küçülmüyor; aynı iş yükünde native PG ≈59–100 MB [S60]. 0.5.15 "initdb bellek kullanımını azalttı" der [S51] (etkisi ölçülmedi). Windows'ta ölçüm **DOĞRULANMALI**.

### 2.8 Üretim olgunluğu — hüküm

0.x sürüm, "alpha" rozeti, tek bağlantı, 2026'da bildirilmiş veri-dizini açılamama ve uzun çalışma hataları, PG 18/17 farkı, `pg_cron` yok, resmî PostgREST katmanı yok → "sorunsuz ve stabil" hedefi için **birincil olmamalı**. Artıları: tek süreç, port/güvenlik duvarı/antivirüs/yönetici sorunu yok, Unicode yol sorunu yok (Node dosya API'si), tüm mimarilerde aynı (ARM dahil). Bu yüzden **PoC'de yedek seçenek** olarak tutulur.

---

## §3 Gömülü gerçek PostgreSQL ve PostgREST

### 3.1 Paket seçenekleri

| Seçenek | Sürüm / tarih | Windows | Boyut | Yetenek notları |
|---|---|---|---|---|
| `embedded-postgres` (leinelissen, MIT) + `@embedded-postgres/windows-x64` (zonky ikilileri, Apache-2.0) [S53, S54] | 18.6.0-beta.19 (2026-10-30); sürüm matrisi 14.24 / 15.19 / 16.15 / **17.11** / 18.6; 17 hattında son 17.11.0-beta.19 (`npm view @embedded-postgres/windows-x64 versions --json`) | **Yalnız x64** (README matrisi; `@embedded-postgres/windows-arm64` yok) | Açılmış **109 432 868 bayt (≈104 MB), 1 502 dosya** (`npm view … dist.unpackedSize dist.fileCount`); dökümde bin/ 72,5 MB, share/ 24,7 MB, lib/ 7,1 MB (jsdelivr dosya listesi) | Yalnız `postgres.exe`, `initdb.exe`, **`pg_ctl.exe`**; **`pg_dump` / `pg_restore` / `psql` / `pg_basebackup` YOK** (yalnız `.mo` dil dosyaları var). Uzantılar: pgcrypto, pg_trgm, unaccent, uuid-ossp, plpgsql, citext… (`pg_cron` yok) |
| `theseus-rs/postgresql-binaries` [S55] | 18.6.1 (2026-10-18); 17.0.3 … 17.4.1 de var (17.x'in en yeni yaması DOĞRULANMALI) | **x64 ve ARM64** (`x86_64-pc-windows-msvc.zip` **46,5 MB**, `aarch64-pc-windows-msvc.zip` **45,3 MB**) | ≈46 MB (sıkıştırılmış) | Tam araç seti: `pg_dump`, `pg_dumpall`, `pg_restore`, `psql`, `pg_basebackup`, `pg_ctl`, `initdb`, `pg_upgrade`… Uzantılar: pgcrypto, pg_trgm, unaccent, citext, dblink…; **uuid-ossp yok**, `pg_cron` yok. ICU/lz4/zstd/openssl açık; SBOM + provenance dosyaları yayımlıyor |
| `postgresql_embedded` (Rust, theseus-rs) [S56] | 0.22.0 (2026-10-21), 5,8 milyon indirme | Windows dahil | "bundled" özelliği ile derleme sırasında arşivi ikiliye gömer; varsayılan kaynak theseus-rs, alternatif zonky | Tauri/Rust tarafı için doğal seçim |
| Oliphaunt (`@oliphaunt/ts` 0.3.1, 2026-10-08; MIT; ★110) [S63] | Gömülü **yerli** PostgreSQL 18; Electron/Node SDK'sı; "yerel sunucu modu" bağımsız oturumları destekler; fiziksel yedek/geri yükleme | Windows için yalnız `win32-x64-msvc` npm paketi görünüyor | — | 1.0 öncesi → **izlemede** |

### 3.2 `embedded-postgres` kütüphanesinin davranışı (kaynak: `packages/embedded-postgres/src/index.ts`) [S53]

- `initialise()`: süper kullanıcı parolasını **düz metin dosyaya** yazar: `path.resolve(tmpdir(), 'pg-password-<id>')` → `initdb --pwfile=…` (Windows'ta `tmpdir()` = `C:\Users\<kullanıcı>\AppData\Local\Temp`). Bu, §3.5'teki ASCII-dışı kullanıcı adı sorununa doğrudan çarpar.
- `start()`: `postgres -D <dir> -p <port>` komutunu **doğrudan `spawn` eder** (`pg_ctl` kullanmaz) → §3.4'teki yönetici kısıtına çarpar.
- `stop()`: Windows'ta **`taskkill /pid <pid> /f /t`** (zorla sonlandır) çalıştırır; diğer sistemlerde `SIGINT`. Yani Windows'ta temiz kapanış (`pg_ctl stop -m fast`) YAPILMAZ → sonraki açılışta çökme-kurtarma. Kendi durdurma kodumuzu yazmalıyız (`pg_ctl.exe` pakette var). PostgreSQL belgesi: `fast` kip varsayılandır; `immediate` kip "temiz kapanış yapmaz, sonraki başlatmada çökme-kurtarma döngüsüne yol açar" [S58].
- Ek: npm "postinstall" betiği simge bağlantıları yeniden üretir (README); betik çalıştırmayı kapatan ortamlarda `autoRehydrateSymlinks: true` gerekir [S53]. Bu projedeki paketleme hattı npm betik politikasına duyarlı olabilir (hafızadaki dersler: npm 12 betikleri engeller) → DOĞRULANMALI.

### 3.3 Dizin ve ikili yerleşimi

- İkililer ASAR dışında olmalı (`extraResources`/`asarUnpack`); `postgres.exe` bir arşivin içinden çalıştırılamaz.
- Veri dizini: `%LOCALAPPDATA%\<UygulamaAdı>\pgdata` (kullanıcıya özel; OneDrive "Bilinen klasör taşıma" Masaüstü/Belgeler/Resimler'i eşitler, `AppData`'yı varsayılan olarak eşitlemez — DOĞRULANMALI). Electron'un varsayılan `userData` klasörü `%APPDATA%` (**Roaming**) altındadır [S10]; kurumsal ağlarda dolaşan profile giren büyük bir veritabanı oturum açma/kapamada eşitlenebilir → `app.setPath('userData', …)` ile `%LOCALAPPDATA%`'ya taşınmalı. Ancak bkz. §3.5 (ASCII yol).

### 3.4 Yönetici (Administrator) hesabıyla çalışma kısıtı — DOĞRULANDI (PostgreSQL kaynak kodu)

- `src/backend/main/main.c` → `check_root()`: `WIN32` dalında `if (pgwin32_is_admin())` ise "**Execution of PostgreSQL by a user with administrative permissions is not permitted**" yazıp çıkış 1 ile durur [S57]. Yani `postgres.exe` yükseltilmiş ("Yönetici olarak çalıştır") bir süreçten **doğrudan** başlatılırsa reddeder.
- `src/bin/pg_ctl/pg_ctl.c` → `start_postmaster()` Windows dalı `CreateRestrictedProcess(...)` ile yönetici SID'lerini ve ayrıcalıkları düşürülmüş "kısıtlı jeton"la başlatır; `src/bin/initdb/initdb.c` → `get_restricted_token()` kendini kısıtlı jetonla yeniden çalıştırır [S57]. Dolayısıyla `pg_ctl start` yolu yükseltilmiş süreçten de çalışır (kaynaktan çıkarım; fiilen denenmedi → DOĞRULANMALI).
- Ek uyarı: `pg_ctl.exe`'yi **Windows hizmeti** içinden çağırmak PostgreSQL hata raporu #18459'da "error code 6" ile başarısız olmuş (raporlayan, Go dilindeki benzer bir gömülü-Postgres paketini kullanan program; bu npm paketi değil) [S77] → uygulamayı hizmet olarak çalıştırmayın.
- **Çözümler (öneri sırası):** (1) Uygulamayı yönetici olarak çalıştırmamak: NSIS kullanıcı-başına kurulum + `asInvoker` manifest (Electron varsayılanı); (2) başlatmak için `pg_ctl.exe start -w -D … -o "-p PORT -c listen_addresses=127.0.0.1"` kullanmak; (3) yükseltilmiş açılış algılanırsa kullanıcıya "normal kullanıcı olarak açın" demek ya da kendini de-elevate ederek yeniden başlatmak; (4) hizmet olarak çalıştırmamak.

### 3.5 Türkçe karakterli Windows kullanıcı adı / yol sorunu (Türkiye'ye özgü, YÜKSEK risk)

- Kanıt 1 — pgsql-hackers, 2025-03-11 (EDB): kullanıcı profil yolu (`%TEMP%`) ASCII-dışı karakter içerdiğinde `initdb.exe --pwfile=<temp>` "could not open file … No such file or directory" hatası veriyor; geçici çözüm: kullanıcı temp yerine sistem temp'i [S77]. Çözüm/commit tartışılmamış.
- Kanıt 2 — pgsql-bugs, 2025-02-04 (Tom Lane): veri dizini yolu, veritabanı için seçilen kodlamada geçerli olmalı; "tamamen ASCII bir yol seçin ya da `initdb -E`'yi dosya sistemi kodlamasına uydurun"; hata sayılmıyor [S77]. Ayrıca BUG #16926 (2021): `initdb` ikilisinin kendi yolundaki bazı ASCII-dışı karakterlerde Windows'ta başarısız [S77].
- Kanıt 3 — `embedded-postgres` bu dosyayı tam da `tmpdir()` içine yazıyor (§3.2).
- Sonuç: Türkçe karakterli kullanıcı adı (ör. `C:\Users\Çağlar`) çok yaygındır. **Önlem:** (a) ikililer, veri dizini ve geçici dosyalar için **ASCII-only** bir kök seçmek (ör. `C:\IlkAdimPortal\` — varsayılan olarak "Authenticated Users" C:\ kökünde klasör oluşturabilir, DOĞRULANMALI — ve `icacls` ile yalnız mevcut kullanıcıya izin vermek) ya da 8.3 kısa ad kullanmak; (b) alt süreçlere `TEMP`/`TMP` olarak ASCII yol vermek; (c) `--pwfile` yerine `--auth=scram-sha-256` + parolayı sonradan `ALTER ROLE` ile ayarlamak; (d) K4 PoC kapısı. Bu sorun PGlite'ta yoktur (Node dosya API'si Unicode'u işler) — B seçeneğinin gerçek artısı.

### 3.6 Port, güvenlik duvarı, yerel erişim

- 5432 kullanmayın; boş port bulun (`net.createServer().listen(0, '127.0.0.1')`), yalnız **127.0.0.1**'e bağlayın (`listen_addresses='127.0.0.1'`), PostgREST için ayrı boş port (PostgREST `server-port=0` kendi seçer) [S59]. Windows'ta Unix soketi olmadığından TCP şart.
- Windows Güvenlik Duvarı'nın yalnız loopback dinleyen `postgres.exe` için istem gösterip göstermeyeceği belgelerde **bulunamadı** (DOĞRULANMALI; K3'te izlenir). Antivirüs yanlış-pozitifi için de belgelenmiş vaka bulunamadı (DOĞRULANMALI).
- Yerel TCP portu aynı bilgisayardaki diğer süreçlere açıktır: PostgreSQL için rastgele üretilmiş parola ile `scram-sha-256` kimlik doğrulaması, PostgREST için `db-anon-role` tanımsız (anonim erişim kapalı) ve JWT şartı; JWT sırrı ve parola DPAPI (`safeStorage`) ile saklanmalı [S8, S59].
- **Tek örnek:** `app.requestSingleInstanceLock()` [S10]; PostgreSQL kendi `postmaster.pid` kilidini de kullanır.

### 3.7 İmza ve Smart App Control (yan süreç ikilileri)

- Smart App Control imza denetimini yalnız internetten inenlere değil **tüm yürütülebilir dosyalara** uygular [S20]; zorlayıcı kipte tanınmayan imzasız ikililer çalışmaz [S21]. Zonky/theseus ikililerinin ve PostgREST ikilisinin imzalı olup olmadığı **doğrulanmadı** → kendi sertifikamızla yeniden imzalamak gerekebilir (electron-builder `win.signExts`/`signDlls` benzeri seçenekler, DOĞRULANMALI) → §6 ile birleşir.

### 3.8 Başlangıç süresi

- Windows ölçümü yok. tinbase README'si native motorun macOS'ta ≈2 sn'de açıldığını söyler [S60]; Windows Defender gerçek zamanlı taraması `initdb` (≈1 500 dosya yazar) ve ilk açılışı yavaşlatabilir (TAHMİN) → K8'de ölçülmeli.

### 3.9 PostgREST 16.5 (yan süreç olarak) [S59]

- **Sürüm / boyut (ÖLÇÜLDÜ, `curl -sL https://api.github.com/repos/PostgREST/postgrest/releases/latest`):** v16.5, 2026-10-20, MIT, ★27 742; `postgrest-v16.5-windows-x86-64.zip` **14,4 MB**. **Windows ARM64 ikilisi yok** (yalnız freebsd, linux x64/aarch64, macOS x64/aarch64, windows x64). Win11 ARM'da x64 ikili emülasyonla çalışır; **Windows 10 ARM yalnız x86 emüle eder, x64'ü çalıştırmaz** [S19].
- **PostgreSQL ≥ 14** destekli; sürüm notu: "`Prefer: timezone` doğrulaması… PG 18.6, 17.11, 16.15, 15.19, 14.24'ten düşük sürümler için CVE-2026-14669 hafifletmesi" → **17.11 ve üstünü** kullanın [S59, S76].
- **Yapılandırma (belgeden):** `db-uri`, `db-schemas` (varsayılan `public`), `db-anon-role` (tanımsızsa anonim erişim kapalı), `jwt-secret` (**≥ 32 karakter**), `server-host` (varsayılan `!4`), `server-port` (0 = kendi seçer), `db-pool` (10), `db-tx-end`, `db-pre-request`, `jwt-role-claim-key` (`$.role`), `server-cors-allowed-origins`, `log-level`. Windows kurulumunda ek bağımlılık gerekmez (zip açılır).
- **`/rest/v1` ön eki yoktur** (Supabase'de bunu ağ geçidi ekler): PostgREST yapılandırmasında yol öneki ayarı yok (yalnız OpenAPI için `openapi-server-proxy-uri`). Çözüm: `supabase-js` istemcisinin tek oluşturulduğu yerde (`apps/web/src/lib/supabase.ts` → `export const supabase = createClient(url, anonKey)`) özel `global.fetch` ile `…/rest/v1/x` → `http://127.0.0.1:<port>/x` yazmak, ya da Electron'da özel protokol/`webRequest` yönlendirmesi. tinbase README'sinde aynı `global.fetch` yöntemi gösteriliyor [S60].
- **Statik JWT / tek rol:** Başlangıçta rastgele `jwt-secret` üretilir, `role=authenticated` + `sub=<yerel yönetici UUID>` (+ gerekirse `aal`, `email_verified`) talepli, uzun ömürlü bir JWT imzalanıp istemciye verilir → `auth.uid()` (932 kullanım) ve `auth.jwt()` (113) çalışır. Tek yönetici rolü, veritabanında tek rol (`authenticated`) olarak modellenebilir; RLS politikaları (369) yerinde kalır ya da yönetici için sadeleştirilir (karar sonraki planlama turunda).
- **Gerekli "Supabase kabuğu":** Migration'lar `auth` ve `storage` şemalarına bağımlı: `references auth.users` 69, `storage.objects` 97 kez geçiyor (Ek A) → `auth.users`, `auth.uid()/jwt()/role()`, `storage.buckets/objects`, roller (`anon`, `authenticated`, `service_role`, `authenticator`…) yerelde taklit edilmeli (K1). Bu, B/C raporlarının konusu ile kesişir.

### 3.10 Açık kaynak masaüstü örnekleri

- Postgres'i Electron/Tauri uygulamasına gömen **adlandırılabilir, üretim düzeyi açık kaynak örnek DOĞRULANAMADI.** En yakın kanıtlar: tinbase (kendi native motoru macOS/Linux'ta; **Windows'ta varsayılan PGlite**) [S60], Oliphaunt [S63], `postgresql_embedded` [S56], Dolt'un yazısı ("Electron'un Node ana süreci sunucuyu doğrudan barındırabilir, yan süreç paketleme işi azalır" — ikincil) ve Evil Martians yazısı (Tauri yan süreçleri) [S74].

### 3.11 Sonuç

Gerçek PostgreSQL 17.11 + PostgREST 16.5 teknik olarak en yüksek uyumu verir; ama (i) ASCII-dışı yol, (ii) yönetici/pg_ctl, (iii) zorla sonlandırma, (iv) yan süreç imzası/Smart App Control, (v) `pg_dump` aracının zonky paketinde olmaması gibi **paketleme borçları** vardır. Öneri: ikili kaynağı olarak **theseus-rs** (tam araç seti + ARM64 + SBOM) ya da zonky + ayrıca pg_dump araçları; durdurma ve başlatma kodunu `pg_ctl` ile kendimiz yazmak.

---

## §4 PostgREST uyumlu JS kütüphaneleri ve yerel Supabase taklitleri

| Aday | Durum (ÖLÇÜLDÜ) | Lisans | Hüküm |
|---|---|---|---|
| **subZero** (`@subzerocloud/*`) | `npm view @subzerocloud/rest-web / nodejs / rest / subzero` → hepsi **E404**; `subzero.cloud` ve `docs.subzero.cloud` alan adları çözümlenmiyor (`curl`: "Could not resolve host", WebFetch: ENOTFOUND); GitHub org'da çekirdek depo yok (son itme 2023-12, yalnız `ra-data-postgrest`) [S62] | Arama özeti: derlenmiş sürüm LGPLv3, ticari lisans "henüz yok" (ikincil) | **Fiilen kullanılamaz / terk edilmiş görünüyor.** Hiç dikkate alınmasın. |
| **tinbase** 0.22.2 | ★359, 32 fork, oluşturma 2026-07-05, son push 2026-11-03; README: "**Alpha — not production-ready yet**" [S60] | MIT | REST ≈%85 (select içi agregalar, tam spread embed, `.csv()` yok), Auth ≈%80 (**MFA yok**), Storage, Realtime, Edge Functions ≈%70 (`npm:`/`jsr:` içe aktarma paketlenmeli), `cron.*` (pg_cron API'si, UTC), `net.*`; migration'daki desteklenmeyen `CREATE EXTENSION` satırlarını atlar; **Windows'ta varsayılan motor PGlite (≈575–650 MB)**. Ürün bağımlılığı yapılmaz; **mimari referans ve migration kuru-çalıştırma aracı** olarak değerli |
| **Oliphaunt** `@oliphaunt/ts` 0.3.1 | ★110, MIT, son push 2026-10-27 [S63] | MIT | Gömülü yerli PG 18; PostgREST sağlamaz; izlemede |
| nano-supabase 0.1.0 | GitHub deposu **arşivlenmiş**, ★7, son push 2026-07-03 [S61] | MIT (npm) | Terk |
| supabase-lite (burggraf) 1.3.11 | ★5, son push 2025-09-22, lisans "NOASSERTION"; tarayıcı içi PG [S61] | MIT (npm) | Terk / dormant |
| pglite-server 0.1.5 | PGlite için tel protokolü sunucusu (kamilogorek) [S61] | MIT | PostgREST'i PGlite'a bağlama denemesi için olası yardımcı (DOĞRULANMALI) |
| `pg-gateway` 0.3.0-beta.4 | Son değişiklik 2024-12-23 [S61] | MIT | Terk |
| **PostgREST'in kendisi** v16.5 | ★27,7 bin, MIT, 2026-11-08'de push [S59] | MIT | **Tek güvenilir "uyumlu katman"** |

- `postgrest-js`'in özel `fetch` kabul etmesi (tinbase'in süreç-içi örneği) mimari olarak doğrulanmış bir yöntemdir; ama güvenilir üretim karşılığı yalnız gerçek PostgREST + gerçek PostgreSQL'dir. PGlite yolunu seçmek, PostgREST'i `pglite-socket` çoklayıcısı üzerinden çalıştırmayı (doğrulanmadı) ya da tinbase benzeri bir katmanı kendimiz sürdürmeyi gerektirir.

---

## §5 Otomatik güncelleme

### 5.1 `electron-updater` (6.8.11) — Electron tarafı

- **Hedefler:** Windows'ta yalnız **NSIS** otomatik güncellenir; Squirrel.Windows desteklenmez; MSI `electron-updater` ile güncellenmez ("Auto-update: Not supported") [S38, S41].
- **Sağlayıcılar:** GitHub Releases, Amazon S3, DigitalOcean Spaces, Cloudflare R2, Keygen ve "generic" (herhangi bir HTTPS dizini) [S38]. Güncelleme isteklerinin tamamı HTTPS olmak zorunda (v27 belgesi) [S38].
- **Fark-indirme (differential):** NSIS için `.blockmap` yayımlanır; yalnız değişen bloklar indirilir; `differentialPackage` varsayılan **true**, istemci tarafında `disableDifferentialDownload` ile kapatılır [S38, S40, S44].
- **Özel (private) GitHub deposu — kısıt (belge alıntısı):** "You can use a private repository for updates … by setting the `GH_TOKEN` environment variable (**on user machine**) and `private` option … Private GitHub provider only for very special cases — not intended and not suitable for all users." Jeton `app-update.yml` içine konursa uygulamayı alan herkes düz metin okur; koda gömülü jeton da aynı kolaylıkla çıkarılır [S38]. → **Dağıtıma uygun değil.**
- **Seçenekler (sıralı öneri):**

| # | Barındırma | Artı | Eksi / not |
|---|---|---|---|
| 1 | **Yalnız yayın dosyalarını tutan AYRI herkese açık GitHub deposu** (kaynak kod ayrı ve özel kalır) | Ücretsiz; sınır: yayın başına 1 000 dosya, dosya başına < 2 GiB, toplam boyut ve bant genişliği sınırsız [S47]; `electron-builder --publish` doğrudan yükler; jeton gerekmez | Kurulum dosyasını herkes indirebilir (lisans/EULA kararı, Q-D2); GitHub hesabı ele geçirilirse sahte güncelleme riski → 2FA şart |
| 2 | "generic" sağlayıcı + **Cloudflare R2** (kendi alan adıyla) | Ücretsiz katman: 10 GB-ay depolama, 1 M Class A + 10 M Class B işlem/ay; internete çıkış ücretsiz [S48] | Hesap, alan adı ve CORS/SSL kurulumu gerekir; `r2.dev` adreslerinin üretim uygunluğu DOĞRULANMALI |
| 3 | GitHub Pages | Ücretsiz statik barındırma | Yayımlanan site ≤ 1 GB, **yumuşak** bant genişliği sınırı 100 GB/ay, dağıtım zaman aşımı 10 dk; GitHub sınır aşımında alternatif olarak "releases" özelliğini önerir [S79] → kurucu dosyaları için GitHub Releases daha uygun |
| 4 | Cloudflare Pages | Ücretsiz statik barındırma | **Tek dosya en çok 25 MiB** (belge büyük dosyalar için R2 önerir) [S78] → kurucu (>25 MiB) için **uygun değil**; yalnız küçük `latest.yml` için kullanılabilir |
| 5 | Özel depo + `GH_TOKEN` | — | Önerilmez (yukarıdaki alıntı) |

- **"Güncelle" düğmesi vs sessiz güncelleme:** `autoUpdater.autoDownload` varsayılan **true**; `false` yapılıp `update-available` olayında kullanıcıya "Güncelle" düğmesi gösterilir, `download-progress` ile ilerleme çubuğu çizilir, `update-downloaded` sonrası `quitAndInstall()` çağrılır [S44, S38]. v27'de `autoInstallOnAppQuit` kalktı, yerine `autoInstallEvent` ("onQuit" / "onNextLaunch" / "manual") geliyor [S44].
- **Sürüm notları:** `UpdateInfo.releaseNotes` (string; `updater.fullChangelog=true` ise liste) — GitHub sağlayıcıda yayın gövdesinden gelir [S44].
- **Kademeli dağıtım:** `latest.yml` içindeki `stagingPercentage` alanı (electron-builder bunu kendisi yazmaz; elle eklenir) [S38].
- **Geri alma (rollback):** Yerleşik yok. `allowDowngrade` varsayılan **false** ve yalnız sürüm "kanalı" (ön-sürüm bileşeni) farklıysa dikkate alınır (beta → kararlı için) [S44]. Pratik geri alma = eski kurucu + **güncelleme öncesi alınmış yedekten geri yükleme** (şema göçü ileri yönlüdür).
- **İmza ve güvenlik (önemli):** electron-updater 6'da NSIS güncellemesi, `app-update.yml` içinde `publisherName` yoksa **doğrulanmadan kurulur** ("it used to install it unverified"); electron-updater 7 / electron-builder 27 (şu an **alfa**) `publisherName` yoksa güncellemeyi **reddeder** (`win.verifyUpdateCodeSignature: false` tek istisna) ve yayınlarken **Ed25519 (modern bir dijital imza algoritması) ile imzalı güncelleme manifesti** üretmeyi zorunlu kılar [S39, S43]. → İmzasız dağıtım yapılacaksa 26.x'te kalınmalı; kararlı v27 geldiğinde göç planı yapılmalı. İmzasız/Ed25519'suz düzende güncelleme kanalının güvenliği yalnız HTTPS + manifestteki sha512 özetine (dosyanın parmak izi) dayanır (GitHub hesabı = güven kökü).
- **Kurulum türü etkisi:** Kullanıcı-başına NSIS güncellemesi UAC (Windows'un yönetici onayı penceresi) istemez; per-machine NSIS güncellemesi `elevate.exe` ile UAC ister ve "otomatik" kurulumdan çıkar [S38].

### 5.2 Tauri updater eklentisi (`@tauri-apps/plugin-updater` 2.14.1) [S28]

- **Minisign (küçük bir imza aracı) tabanlı imza ZORUNLU ve kapatılamaz:** `tauri signer generate` ile anahtar çifti; genel anahtar `tauri.conf.json`'a (dosya yolu olamaz), özel anahtar derleme ortamına (`TAURI_SIGNING_PRIVATE_KEY`; `.env` çalışmaz). "**Özel anahtarı kaybederseniz kurulu uygulamalara yeni güncelleme yayınlayamazsınız.**"
- `bundle.createUpdaterArtifacts: true`; Windows'ta `myapp-setup.exe(.sig)` ve `myapp.msi(.sig)` üretilir. Uç noktalar HTTPS zorunlu; statik `latest.json` (zorunlu alanlar: `version`, `platforms.<os-arch>.url`, `.signature`; isteğe bağlı `notes`, `pub_date`) — örnek uç nokta `https://github.com/<kullanıcı>/<depo>/releases/latest/download/latest.json` (yalnız **herkese açık** depoda anonim erişilir); `tauri-action` bu JSON'u üretir. Dinamik sunucu kipi de var (CrabNebula bulutu dahil).
- Windows `installMode`: `passive` (varsayılan; ilerleme çubuğu), `basicUi`, `quiet` (yalnız kullanıcı-başına kurulumda çalışır). Windows kurulumdan önce uygulamayı **otomatik kapatır**. Düşürme (downgrade) için `version_comparator` geçersiz kılınabilir [S28].
- Fark-indirme (delta) belgede **anlatılmıyor** → tam kurucu iner (DOĞRULANMALI). Sürüm notu: `update.body` ile gösterilir.

### 5.3 Öneri akışı (taslak)

1. Açılışta (kullanıcı onaylıysa) ve "Güncellemeleri denetle" düğmesiyle sürüm sorgusu (internet yoksa sessiz).
2. Güncelleme varsa: sürüm notları + **"Güncelle ve yeniden başlat"** düğmesi.
3. Tıklanınca: **otomatik şifreli yedek** → indir (ilerleme) → `quitAndInstall()` (PostgreSQL/PostgREST önce `pg_ctl stop -m fast`).
4. Yeni sürüm açılışta şema sürümünü denetler → ileri göç; başarısız olursa "yedekten geri dön" sihirbazı.

---

## §6 Windows kod imzalama (2026)

### 6.1 Azure Artifact Signing (eski adı Trusted Signing)

- **Ad değişikliği:** Microsoft Learn: "Artifact Signing (formerly Trusted Signing)" [S20]; araç/CLI adı `artifact-signing` [S22].
- **Uygunluk (Microsoft Learn Quickstart, güncelleme 2026-10-08, alıntı):** "Public Trust certificates are available to organizations in **the United States, Canada, the European Union, the United Kingdom, Australia, New Zealand, Japan, South Korea, Singapore, Switzerland, Norway, and Israel**. **Individual developers must be located in the United States or Canada.** These geographic restrictions do not apply to Private Trust certificates." [S22]. **Türkiye ne kurum ne birey listesinde yoktur** → Public Trust (SmartScreen/Smart App Control'ün güvendiği tür) Türkiye'den alınamaz. Private Trust herkese açık güven zincirine bağlı değildir, işe yaramaz. (Portal ülke listesi yine de DOĞRULANMALI.)
- **Diğer koşullar (SSS, güncelleme 2026-10-27):** ücretsiz/deneme/sponsorlu Azure aboneliğinde çalışmaz; EV sertifika **vermez** ve vermeyi planlamaz; uyumluluk FIPS 140-3 Seviye 3 (ABD'nin şifreleme modülü güvenlik standardı); sertifikayı sahibine hiç vermez, imza anında hizmette kalır [S23].
- **Fiyat:** SmartScreen sayfasında "Starts at $9.99/month" [S20]; fiyat sayfasında Basic 5 000 imza/ay (1 profil), Premium 100 000 imza/ay (10 profil) yazıyor ama dolar tutarları sayfada yüklenmedi ("$-") [S24] → güncel tutar DOĞRULANMALI. **Türkiye'de kullanılamadığı için bu seçenek ELENİR.**
- Entegrasyon (referans): electron-builder 26'da Azure imza seçeneği; 27'de `win.sign.type: "azure"` (beta), `signtool /dlib` yolu [S39, S42]. Tauri'de `signCommand` + `artifact-signing-cli` [S32].

### 6.2 OV / EV sertifikalar (Türkiye için gerçekçi yol)

| Kaynak | Fiyat | Not |
|---|---|---|
| **SSL.com eSigner** (bulut HSM = anahtarı dışarı vermeyen güvenlik modülü) [S64] | IV/OV, 1 kimlik: aylık plan 20 imza = $20; **yıllık plan 240 imza = $180** (≈$15/ay); fazladan imza $1,00; EV: yıllık 120 imza = $900 | IV = bireysel doğrulama; Türkiye'den başvurunun kabulü DOĞRULANMALI |
| **Certum** "Standard Code Signing in the Cloud" (SimplySign) [S65] | "**€209'dan**" (brüt); 2 ve 3 yıllık ürünler; bulut anahtar deposu (FIPS 140-2 L3), ayda 5 000 imza sınırı; "doğal kişi" seçeneği var | Polonya CA'sı; Türkiye'den doğrulama süreci DOĞRULANMALI |
| Sectigo OV | ≈$219–226/yıl (satıcılar) [S66] | İkincil |
| DigiCert OV | ≈$380–439/yıl [S66] | İkincil |
| EV (Sectigo / DigiCert) | ≈$290–500 / ≈$519–644 [S66] | **EV artık SmartScreen'i atlatmaz** [S20] → yalnız kurumsal alım şartıysa |

- **Kural değişiklikleri:** 1 Haziran 2023'ten beri OV/IV kod imzalama anahtarı FIPS donanımında/bulut HSM'de olmalı (PFX dışa aktarılamaz); **2026-02-27/03-01'den beri sertifika ömrü en çok ≈458–460 gün** (SSL.com 458, Certum 459) → yıllık yenileme, çok yıllık paketler yeniden düzenlemeyle sürer [S64, S65, S66]. **Zaman damgası** (timestamp) şart: sertifika dolsa da eski imzalar geçerli kalır.
- **İmza sayısı bütçesi (TAHMİN):** electron-builder her `.exe` (ve isteğe bağlı `.dll`) dosyasını ayrı imzalar; varsayılan çift hash (`sha1`+`sha256`) imza sayısını ikiye katlar → `signingHashAlgorithms: ["sha256"]` yapın [S42]. Sürüm başına ≈8–12 dosya (uygulama, kurucu, kaldırıcı, `postgres.exe`, `pg_ctl.exe`, `initdb.exe`, `postgrest.exe`…) × yılda ≈12 sürüm ≈ 100–150 imza → 240'lık plana sığar.

### 6.3 SmartScreen itibarı ve Smart App Control

- **SmartScreen iki sinyale bakar:** yayıncı itibarı (imza) ve dosya özeti (hash) itibarı. İmzasız dosyada **her yeni sürüm sıfır itibarla başlar**; imzalıda itibar aynı yayıncı kimliğiyle sürüm sürüm taşınır [S20].
- **İtibar nasıl oluşur:** "birkaç hafta ve geniş kitleden yüzlerce temiz kurulum"; elle gönderme mekanizması yok [S20]. → **Tek okullu (birkaç kurulumluk) dağıtımda itibar fiilen birikmez**; imzalı olsa bile ilk indirmelerde uyarı görülebilir, ancak "bilinmeyen yayıncı" yerine doğrulanmış yayıncı adı görünür [S20].
- **EV/OV:** "EV certificates no longer bypass SmartScreen." [S20] (Tauri belgesi de aynısını söyler [S32]).
- **Smart App Control (Windows 11):** değerlendirme (evaluation) ya da zorlayıcı (enforcement) kipte olabilir; zorlayıcı kipte (S21'den serbest çeviri) Microsoft'un uygulama zekâsı tarafından tanınmayan ya da güvenilir bir sertifikayla imzalanmamış uygulamalar çalıştırılamaz; kontrol yalnız internetten inenlere değil **tüm yürütülebilirlere** uygulanır; uygulama başına istisna yoktur, tek çare özelliği kapatmaktır [S20, S21, S32]. Güvenilir kök programındaki bir CA'nın sertifikasıyla imzalı dosyalar izinlidir [S21].

### 6.4 İmzasız kurulumda kullanıcı tam olarak ne görür?

| Durum | Kullanıcının gördüğü |
|---|---|
| İmzasız kurucuyu tarayıcıdan indirip çalıştırma | SmartScreen: "**Windows protected your PC**" → "More info" → "**Run anyway**" düğmesi; "Unknown publisher" (birebir Türkçe ifade ve sürüm farkları DOĞRULANMALI). Kurumsal ilke devam etmeyi tümüyle kapatabilir [S20] |
| Windows 11, Smart App Control zorlayıcı kipte | Kurucu ya da sonradan `postgres.exe`/`postgrest.exe` gibi tanınmayan imzasız ikililer **çalışmaz**; "Run anyway" yok [S20, S21, S32] |
| Kullanıcı-başına NSIS (varsayılan) | UAC (yönetici onayı) penceresi çıkmaz; per-machine olsaydı sarı "Unknown publisher" UAC penceresi çıkardı (DOĞRULANMALI) |
| Uygulama içi güncelleme | İndirme Node üzerinden olduğundan tarayıcı "internetten indirildi" işareti (Mark of the Web) taşımaz → SmartScreen sorgusu beklenmez (DOĞRULANMALI); Smart App Control yine uygular |
| İmzalı (OV) kurulum, düşük itibar | Uyarı çıkabilir ama "Doğrulanmış yayıncı: <ad>" yazar [S20] |

### 6.5 Entegrasyon notları

- **electron-builder 26:** `win.sign` / `signtool` (PFX ya da Windows depo), HSM için `/csp` `/kc`; PKCS#11 ve Azure yolu v27'de beta [S42, S39]. OV bulut imzalama (eSigner/SimplySign) yerel `signtool` + sağlayıcı CSP/aracıyla yapılır (sağlayıcı belgelerine bakılmalı).
- **Tauri:** `certificateThumbprint` yöntemi "1 Haziran 2023 öncesi OV sertifikalar" içindir; sonrası için `bundle > windows > signCommand` (özel komut) [S32].
- **Öneri (aşamalı):** (1) Geliştirme/beta: imzasız + yazılı kurulum rehberi (SmartScreen adımları); (2) Pilot okul öncesi: OV sertifika al (Q-D1); yan süreç ikililerini de imzala; (3) Zamanla itibar için aynı yayıncı kimliğini koru.

---

## §7 Kurulum paketleri

### 7.1 NSIS / MSI / MSIX / portable karşılaştırması (electron-builder 26) [S41]

| Biçim | Yönetici izni | Otomatik güncelleme | Ne zaman | Bu proje için |
|---|---|---|---|---|
| **NSIS** (`.exe` kurucu) | İsteğe bağlı (kullanıcı-başına kipte gerekmez) | **electron-updater** | Tüketici/okul masaüstü | **Seçilen** |
| MSI | Evet | `electron-updater` ile **desteklenmez** | Kurumsal toplu dağıtım (GPO/Intune) | Gerekirse ayrıca (okul BT yönetimi isterse) |
| MSIX / AppX | Mağaza yönetir | Yalnız Mağaza | Microsoft Store, MDM, Windows 10S/SE | electron-builder'da MSIX hedefi **beta**; yazma isteği sanallaştırılır (veri dizini yerleşimi için DOĞRULANMALI) |
| Portable (`.exe`, kurulumsuz) | Hayır | Elle | USB | Veritabanı çıkarılabilir ortamda tehlikeli |

### 7.2 NSIS varsayılanları (electron-builder `nsisOptions.ts`, @default yorumları) [S40]

`oneClick` **true**; `perMachine` **false** (yani kullanıcı-başına, yönetici izni olmadan; kurulum yolunun `%LOCALAPPDATA%\Programs\…` olması electron-builder'ın bilinen davranışıdır ama bu oturumda belgeden doğrulanmadı → DOĞRULANMALI); `allowToChangeInstallationDirectory` false; `deleteAppDataOnUninstall` **false** (kaldırınca veri korunur); `differentialPackage` true; `createDesktopShortcut` true; `runAfterFinish` true. Kullanıcı-başına NSIS'in güncelleme sırasında UAC istememesi bir artıdır (bkz. §5.1).

### 7.3 Kullanıcı-başına vs makine-başına

- Kullanıcı-başına: yönetici izni yok, güncelleme sessiz, okul BT'sinden bağımsız. Eksi: bilgisayarı birden çok Windows kullanıcısı paylaşıyorsa her kullanıcı için ayrı kurulum/veri.
- Makine-başına: `Program Files`, UAC, güncellemede UAC. Bu projede gerekmez (tek bilgisayar, tek kullanıcı, Q-D9).
- Tauri NSIS `installMode`: `currentUser` (varsayılan), `perMachine`, `both` [S31]; WiX `.msi` yalnız Windows'ta üretilir [S27].

### 7.4 Veri dizini

| Seçenek | Konum | Not |
|---|---|---|
| Electron `userData` varsayılanı | `%APPDATA%\<ad>` (**Roaming**) [S10] | Büyük DB için uygun değil (dolaşan profil eşitlemesi) |
| **Önerilen** | `%LOCALAPPDATA%\<ad>\` (yerel, dolaşmaz) | Ancak ASCII-dışı kullanıcı adı sorunu için §3.5 → ASCII kök gerekebilir |
| Belgelerim / Masaüstü | — | OneDrive "Bilinen klasör taşıma" eşitleyebilir → canlı veritabanı için YASAK; yalnız dışa aktarma/yedek hedefi |
| Tauri | `appLocalDataDir` (= `$LOCALAPPDATA/<identifier>`); WebView profili `%LOCALAPPDATA%\<identifier>\EBWebView` ("Windows ve Linux'ta webview'ların varsayılan veri dizini") [S31] | `useHttpsScheme` değişirse IndexedDB/localStorage konumu değişir [S31] |

### 7.5 Windows 11 ARM

Electron arm64 paketi vardır (149,0 MB zip, ÖLÇÜLDÜ [S5]); electron-builder 27'de `arch: "all"` x64 + arm64'e genişler [S39]. Tauri ARM64 hedefini destekler, NSIS kurucusu x86 emülasyonda çalışır [S27]. Veritabanı tarafı: theseus-rs ARM64 PostgreSQL var [S55]; **PostgREST ARM64 yok** (x64, yalnız Win11 ARM Prism emülasyonuyla) [S19, S59]; PGlite mimariden bağımsızdır. Q-D5 ile karar.

---

## §8 Yerel veri koruma, yedekleme ve KVKK

### 8.1 Diskte şifreleme seçenekleri

- **PostgreSQL / PGlite'ta saydam şifreleme (TDE) yok.** Çekirdek PostgreSQL'de TDE bulunmadığı EDB ve PostgreSQL wiki sayfalarında yazılı; Percona `pg_tde` değiştirilmiş sunucu yapısı gerektirir; PostgreSQL 19'da çekirdek TDE olup olmadığı bu araştırmada **doğrulanmadı** (DOĞRULANMALI) [S74]. PGlite'ta da yok (belgelerde seçenek yok).
- **Windows düzeyi:** **BitLocker** yalnız Windows Pro / Enterprise / Pro Education-SE / Education'da açılabilir; **Cihaz Şifrelemesi** (BitLocker tabanlı basit sürüm) "tüm Windows sürümlerinde" vardır ama cihaz ön koşulları gerekir (Windows 11 24H2'den itibaren DMA ve HSTI/Modern Standby önkoşulları kalktı); alan/etki alanına bağlı olmayan cihazda kurtarma anahtarı için **Microsoft hesabı** gerekir; "yalnız yerel hesap" varsa veri şifreli olsa bile cihaz **korumasız** kalır (anahtar açık duruyor) [S25]. EFS (dosya şifreleme) yalnız Pro ve üstü (bilgi; bu oturumda doğrulanmadı → DOĞRULANMALI).
- **Uygulama düzeyi:** `pgcrypto` ile seçili alanların şifrelenmesi (sağlık notu, T.C. kimlik no): arama/sıralama/indeks yeteneği kaybolur; yalnız çok hassas birkaç alan için düşünülmeli. Tüm veritabanını uygulama düzeyinde şifrelemek (ör. SQLCipher) SQLite'a geçişi gerektirir → reddedilir.
- **Kuvvetli öneri:** BitLocker/Cihaz Şifrelemesi (kurulum sihirbazında durum denetimi + uyarı) + şifreli yedek + uygulama kilidi.

### 8.2 Anahtar saklama

Electron `safeStorage`: Windows'ta DPAPI; "aynı kullanıcı oturumundaki başka uygulamalara karşı korumaz, diğer kullanıcılara karşı korur". **Senkron API (`encryptString` vb.) Electron 46'da kaldırılıyor** → `encryptStringAsync` / `decryptStringAsync` kullanın (veri uyumlu) [S8]. Tauri'de Stronghold eklentisi var; Windows Kimlik Bilgisi Yöneticisi `keyring` kütüphaneleriyle de kullanılabilir (DOĞRULANMALI).

### 8.3 Yedekleme yaklaşımları

| Konu | Öneri |
|---|---|
| Biçim | `pg_dump -Fc` (özel biçim, geri yüklemesi seçilebilir) + `files/` klasörü (belge/fotoğraf) → **tek şifreli arşiv** (`.ilkbak`). `pg_dump`/`pg_restore` zonky paketinde yok → theseus paketi ya da ayrıca eklenmeli [S54, S55] |
| Şifreleme | `age` (parola kipi; scrypt = parola türetme işlevi) JavaScript uygulaması `age-encryption` 0.3.1 (BSD-3, 2026-08-28) [S45] ya da Node `crypto` ile AES-256-GCM + scrypt; ya da 7-Zip AES-256. Kurtarma kodu (24 karakter) bir kez gösterilip yazdırılır; parola/kurtarma kodu kaybı = veri kaybı (Q-D6 ile birlikte kullanıcıya açık uyarı) |
| Zamanlama | Uygulama içi zamanlayıcı (`croner` 11.0.0, MIT [S45]); açılışta, kapanışta ve günlük; son N yedeği tut; **PC kapalıyken kaçırılan işi açılışta telafi et** (pg_cron'un yerini alan 10 işin ortak politikası) |
| Hedefler | Yerel klasör + harici disk/USB. **OneDrive / Google Drive klasörüne kopya**: veri yurt dışı sunucuya gider (KVKK md.9 aktarım değerlendirmesi); yalnız şifreli ve anahtar kullanıcıda ise riski azalır; Q-D6 |
| Geri yükleme sihirbazı | Dosya seç → parola → bütünlük doğrulama (`pg_restore --list`) → mevcut veriyi `eski_<tarih>` klasörüne taşı → geri yükle → şema sürümü ≤ uygulama sürümü denetimi → açılış testi |
| Güncelleme öncesi | Zorunlu otomatik yedek (§5.3) |

### 8.4 Oturum kilidi ve Windows Hello

- Electron: `powerMonitor` olayları `lock-screen` / `unlock-screen` (Windows, macOS) ve `getSystemIdleTime()` / `getSystemIdleState()` ile boşta kilit uygulanabilir [S12]; Windows oturumu kapatma/yeniden başlatmada pencere olayları `query-session-end` (ertelenebilir) ve `session-end` (geri dönüşü yok) gelir → bu olaylarda `pg_ctl stop -m fast` çağrılmalı [S11].
- **Windows Hello:** `UserConsentVerifier` yalnız "kullanıcı orada mı" doğrulamasıdır, veri koruması sağlamaz (Raymond Chen, Microsoft DevBlogs, ikincil [S74]); Electron/Tauri için hazır, bakımı yapılan bir Windows Hello eklentisi **bulunamadı** (DOĞRULANMALI). Öneri: önce **PIN/parola** (scrypt/argon2 hash'li) + boşta kilit; Windows Hello sonraki aşama (Q-D7).

### 8.5 KVKK açısından tek bilgisayar için pratik önlemler

- **Veri ihlali bildirimi:** Kişisel Verileri Koruma Kurulu'nun 24.01.2019 tarihli **2019/10 sayılı kararı** m.12/5'teki "en kısa sürede"yi **72 saat** olarak yorumlar; süre ihlalin öğrenilmesinden başlar; haklı gecikme gerekçelendirilir [S67]. Bilgisayar çalınır/kaybolursa, BitLocker açık ve parola güçlü ise "açıkça ele geçirilmedi" savı güçlenir (hukuki yorum → uzmana danışılmalı).
- **Özel nitelikli veri:** Sağlık bilgisi özel nitelikli kişisel veridir; Kurul'un 31.01.2018 tarihli **2018/10** sayılı kararı ek önlemler sayar (içeriği bu oturumda doğrudan okunamadı → DOĞRULANMALI [S68]).
- **Pratik liste:** Windows hesabı parolalı + otomatik ekran kilidi; BitLocker/Cihaz Şifrelemesi açık; uygulama PIN'i ve boşta kilit; yerel denetim günlüğü (kim, ne zaman); saklama/imha süreleri (bugün `pg_cron` işleri `purge-*`, `anonimize-*` → uygulama zamanlayıcısı); yedekler şifreli; paylaşılan bilgisayarda kullanılmaz; kullanıcı kaldırırken "verileri de sil" seçeneği (`deleteAppDataOnUninstall` varsayılanı false [S40]); aydınlatma metninde internet kullanan isteğe bağlı özellikler (güncelleme denetimi, yapay zekâ, hata izleme) açıkça yazılır (§11).

---

## §9 Yazdırma ve PDF

### 9.1 Bugünkü durum (ÖLÇÜLDÜ, depo)

- PDF'ler **sunucuda** üretiliyor: `supabase/functions/_shared/pdf-yazici.ts` → `pdfYaziciYukle()` (tembel yüklenen `npm:pdf-lib@^1.17.1` + `npm:@pdf-lib/fontkit@^1.1.1` + `inter-base64.ts` — gömülü Inter yazı tipi, dosya başlığında "551 KB" yazar). Tüketiciler: `lottery-report` (kura tutanağı) ve `document-pdf` EF'leri. `npm:` içe aktarma sayımı: pdf-lib 5, fontkit 2, exceljs 1 (`git grep -h -o -E "npm:[@a-z0-9/_.-]+" -- supabase/functions | sort | uniq -c`).
- `pdf-lib` son sürümü **1.17.1, 2021-11-06** (bakımsız; `npm view pdf-lib version time`); depo yorumu: "kura tutanağı PDF'i (pdf-lib) webp gömemiyor" (`apps/web/src/features/settings/api.ts`). Bakımlı çatal: `@cantoo/pdf-lib` **2.11.1** (2026-09-15, MIT). Diğer: pdfmake 0.3.14 (2026-11-08), jspdf 4.2.1 (2026-03-17), @react-pdf/renderer 4.9.0 (2026-08-27) [S45].
- İstemci tarafı: `window.print()` **12 yerde** kullanılıyor, `URL.createObjectURL` 6 ve `.download =` 5 yerde (Excel/CSV dışa aktarma) (`git grep -h -o -E …`, Ek A).

### 9.2 Electron [S9]

- `webContents.printToPDF(options)` → `Promise<Buffer>`; Chromium'un `Page.printToPDF` özelliğini kullanır. Seçenekler: `landscape`, `displayHeaderFooter`, `printBackground`, `scale`, `pageSize`, `margins`, `pageRanges`, `headerTemplate`/`footerTemplate` (sayfa numarası, tarih, başlık), `preferCSSPageSize`, deneysel `generateTaggedPDF` (erişilebilir PDF) ve `generateDocumentOutline`. **Tuzak: `pageSize` varsayılanı `Letter`'dır → Türkiye için açıkça `'A4'` verilmeli**; `@page` CSS kuralı varsa `landscape` yok sayılır.
- `webContents.print({ silent, printBackground, deviceName, pageSize, margins, landscape, scaleFactor, pageRanges, usePrinterDefaultPageSize })`: `silent: true` + boş `deviceName` → sistemin varsayılan yazıcısı; `deviceName` "arkadaş dostu" ad değil **sistem adı** olmalı. `contents.getPrintersAsync()` yazıcı listesini verir → uygulama içinde yazıcı seçici yapılabilir.
- Artıları: Türkçe karakterler, yazı tipleri, ekrandaki CSS ile aynı görünüm; mevcut `window.print()` akışları değişmeden çalışır; kura tutanağı gibi belgeler HTML/CSS ile üretilebilir.

### 9.3 Tauri [S34, S35]

- `@tauri-apps/api` 2.12.4 tip tanımlarında (`webview.d.ts`, `webviewWindow.d.ts`, `window.d.ts`) **yazdırma/PDF yöntemi yok** (`grep -i "print\|pdf"` sonuçsuz). Rust `Webview` yapısında `print` yöntemi vardır (docs.rs) → sistem yazdırma penceresini açar. "PDF'i program yoluyla üret" (#12284, açık) ve "yazdırma API'si" (#4917, açık) istekleri duruyor; "sessiz yazdırma" (#5330) kapalı. WebView2'nin kendi `PrintToPdf` işlevine `with_webview` + Rust ile erişmek gerekir (DOĞRULANMALI).

### 9.4 Öneri

- **Electron'da iki yol birlikte denensin (PoC):** (a) HTML/CSS rapor + `printToPDF({ pageSize: 'A4', printBackground: true })` (listeler, makbuz, rapor kartları); (b) kura tutanağı gibi düzeni sabit belgeler için mevcut `pdf-yazici` mantığını Node ana sürecinde aynen kullanmak (`pdf-lib` → `@cantoo/pdf-lib` geçişi, webp/logo sorunu ve Inter yazı tipi gömme testiyle). Seçim ölçütü: A4 çıktı + Türkçe karakter + logo + dosya boyutu + yazılım bakım yükü.
- Yazıcı seçimi: `getPrintersAsync()` listesi + "sistem yazdırma penceresi" (silent=false) ikilisi; sessiz yazdırma yalnız fiş/etiket türü belgeler için.

---

## §10 drand (rastgelelik işareti) — masaüstünden erişim ve çevrimdışı yedek

### 10.1 Bugünkü kullanım (ÖLÇÜLDÜ, depo)

- `packages/shared/src/lottery-beacon.ts` → `DRAND_CHAIN_HASH = '52db9ba7…e971'` (quicknet), `drandRoundUrl(round)` → `https://api.drand.sh/v2/chains/{hash}/rounds/{round}`.
- `supabase/functions/_shared/beacon.ts` → `beaconRelayUrls(round)`: **iki relay HER ZAMAN paralel**: `https://api.drand.sh/v2/chains/{hash}/rounds/{round}` + `https://drand.cloudflare.com/{hash}/public/{round}`; tek relay kabul edilmez; imza/tur/`randomness` çapraz kontrolü (`randomness == sha256(signature)`); hata sınıfları `timeout`, `dns`, `http_4xx`, `http_5xx`, `gecersiz_yanit`, `imza_farki`, `round_farki`, `randomness_farki`; sonuç `beacon_erisilemedi` / `beacon_tutarsiz`. Relay başına zaman aşımı 5 000 ms.
- `supabase/functions/manage-lottery/index.ts` → `SALON_ESIK_MS = 10 * 60 * 1000`: beacon 10 dakikadan uzun erişilemezse **"salon" kipi** devreye girer (6 haneli sayı + yöntem; `beacon_mode: 'drand' | 'salon'`). Yani çevrimdışı/erişilemez durum için **ürün zaten bir yedek yönteme sahip**.

### 10.2 Canlı ölçüm (bu makine, Türk Telekom DNS, 2026-11-08) [S69]

| İstek (yalnız GET) | Sonuç |
|---|---|
| `https://api.drand.sh/v2/chains` | 200, 1,37 sn; 3 zincir: `04f1e906…`, `52db9ba7…` (quicknet), `8990e7a9…` |
| `…/v2/chains/52db9ba7…/info` | 200, 0,87 sn: `period: 3`, `genesis_time: 1692803367`, `scheme: "bls-unchained-g1-rfc9380"`, `beacon_id: "quicknet"`, `public_key` (192 onaltılık karakter) |
| `…/v2/chains/52db9ba7…/rounds/latest` | 200, 0,92 sn: `round: 33789365`, `signature` (96 onaltılık karakter) |
| `https://drand.cloudflare.com/52db9ba7…/public/latest` | 200, 0,34 sn: aynı tur/imza + `randomness` |
| `https://api2.drand.sh/…/public/latest`, `https://api3.drand.sh/…` | 200 (0,81 sn / 1,21 sn) |

### 10.3 Masaüstü uygulamadan erişim

- Salt HTTPS GET; kimlik/anahtar gerekmez. En güvenli yol Electron **ana süreci** (Node `fetch`) üzerinden çağırmaktır; renderer'dan doğrudan `fetch` için relayların CORS başlıkları gerekir (bu oturumda başlıklar ölçülmedi → DOĞRULANMALI). En az iki relay + 5 sn zaman aşımı mevcut EF mantığıyla aynen taşınabilir (bu kod Web-standardıdır: `fetch`, `crypto.subtle`, `AbortController`; `beacon.ts` başlığı "DENO'SUZ SAF TS").
- **Yerel BLS doğrulaması (iyileştirme):** `drand-client` 1.4.2 (Apache-2.0 OR MIT, 2025-05-19; `@noble/curves` bağımlı) imza doğrulamasını yapar; `chainVerificationParams: { chainHash, publicKey }` ile zincir sabitlenir; `FastestNodeClient` birden çok URL ile en hızlıyı seçer [S70]. Mevcut EF yalnız relay çapraz-kontrolü yapar, imza matematiğini doğrulamaz → masaüstünde kötü niyetli tek relay riskini bu kütüphane kapatır (DOĞRULANMALI: sürüm uyumu, paket boyutu).
- Okul ağı güvenlik duvarı/proxy `api.drand.sh` ve `drand.cloudflare.com`'u engelleyebilir → "salon" kipi zaten çözümdür.

### 10.4 Çevrimdışı yedek yaklaşım: yerel CSPRNG + commit-reveal

- **CSPRNG** (şifreleme düzeyinde rastgele sayı üreteci): Node `crypto.randomBytes` işletim sisteminin üretecini kullanır (Windows'ta BCryptGenRandom; bu oturumda Node belgesinden doğrulanmadı → DOĞRULANMALI).
- **commit-reveal:** Tören öncesi `C = SHA-256(yerel_gizli ‖ kurallar_özeti ‖ başvuru_listesi_özeti)` ilan edilir (veliye PDF/çıktı); tören sonrası `yerel_gizli` açıklanır; herkes `C`yi ve (açık algoritma `packages/shared/src/lottery-shuffle.ts` ile) sonucu yeniden hesaplar. Başvuru taahhüdü (`name_commitment`, `lottery-commitment.ts`) zaten var.
- **Sınır:** Tek taraf (okul) hem sırrı seçer hem çekilişi yapar → drand'ın "dış bağımsız kaynak" güvencesi kaybolur. Bu yüzden çevrimdışıyken önerilen birleşim: `tohum = SHA-256(salon_sayısı ‖ yerel_rastgele ‖ taahhüt)`, tutanağa **"çevrimdışı/yerel" etiketi** basılır; "salon" yöntemi (zar/torba gibi görünür fiziksel çekiliş, şahitli) bağımsızlık sağlayan yoldur. Karar Q-D4.
- Çevrimiçiyken "gelecek tur ön-taahhüdü" (hangi drand turunun kullanılacağını önceden ilan etme) yerel uygulamada da sürdürülebilir.

---

## §11 Çevrimdışı-birincil uygulamada isteğe bağlı internet özellikleri

### 11.1 Gemini / Gemma API'sini masaüstünden çağırmak — anahtar güvenliği

- **Bugün (ÖLÇÜLDÜ):** İki EF Google modelini sunucu anahtarıyla çağırıyor: `supabase/functions/_shared/model-mantik.ts` → `VARSAYILAN_MODEL = 'gemma-4-26b-a4b-it'`, uç nokta `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`; `_shared/model.ts` anahtarı `Deno.env.get('GEMINI_API_KEY')` ile okur; tüketiciler `ai-assistant` (sohbet + `development-report`: çocuğun adı + toplu istatistik gönderir, `gizle.ts` redaksiyonu) ve `help-center` (`konular` aksiyonu model çağırmaz, bilgi tabanından okur; `sor` aksiyonu modele sorar; soru/yanıt metni hiçbir yere yazılmaz).
- **Google belgesi** (aistudio.google.com/docs/api-key): "**Never expose keys client-side in production.**"; "Keys compiled in client-side code can be extracted by users."; çözüm: "run a backend proxy server"; kısıtlar IP / web sitesi / uygulama bazlıdır; "The Gemini API rejects requests from unrestricted standard keys." [S71]. → Masaüstü uygulamasına **ortak bir anahtar gömülemez** (IP kısıtı da kullanıcıların IP'si değiştiği için olanaksız).
- **Seçenekler:**

| # | Seçenek | Artı | Eksi |
|---|---|---|---|
| A | **Kullanıcının kendi anahtarı** (Ayarlar → "Yapay zekâ yardımı (isteğe bağlı)"; anahtar `safeStorage`/DPAPI ile) | Sunucu gerekmez; maliyet kullanıcıda | Teknik olmayan kullanıcı için zahmetli (AI Studio hesabı, kota); soru metni Google'a gider (KVKK aydınlatması) |
| B | Bizim barındırdığımız ince vekil sunucu | Anahtar gizli | "Web barındırma kalkıyor" kararıyla çelişir; sürekli işletme yükü |
| C | **Yerel model** (Gemma 4) | Veri makineden çıkmaz | Google'ın belgesine göre yalnız ağırlıklar için Q4_0 bellek: E2B 2,9 GB, E4B 4,5 GB, 12B 6,7 GB, **26B A4B 14,4 GB**, 31B 17,5 GB (+%20 yükleme payı, bağlam belleği hariç) [S72] → projede kullanılan 26B A4B tipik okul bilgisayarına fazla ağır; E2B/E4B mümkün ama kalite/hız DOĞRULANMALI; çalışma zamanı `node-llama-cpp` 3.22.3 (MIT) ya da Ollama; GB'larca indirme |
| D | **Özelliği kaldır / statik yardımla sınırla** | En sade, tam çevrimdışı | Yapay zekâ sohbeti kaybolur; Yardım Merkezi'nin `konular` bölümü zaten modelsiz çalışır |

- **Öneri:** Varsayılan KAPALI; açma ekranında net rıza ("Sorularınız Google'a gönderilir; çocuk adı gibi kişisel veri göndermeyin / otomatik gizleme uygulanır"); `development-report` türü (çocuk adı + istatistik) yerel masaüstünde varsayılan olarak devre dışı bırakılabilir (Q-D3).

### 11.2 Güncelleme denetimi ve diğer isteğe bağlı ağ özellikleri

- Güncelleme denetimi yalnız sürüm bilgisi + işletim sistemi/User-Agent gönderir; kullanıcı onayıyla ve "şimdi denetle" düğmesiyle çalışmalı, çevrimdışıysa sessiz geçmeli (§5.3). Bu davranış aydınlatma metnine yazılmalıdır.
- **Hata izleme:** Projede `@sentry/react` ~11.8.0 var (`apps/web/package.json`); `import.meta.env.VITE_SENTRY_DSN` 1 yerde. Yerel çocuk verisi uygulamasında hata raporları kişisel veri sızdırabilir → **varsayılan kapalı, açıkça onayla**; `@sentry/electron` 8.3.0 mevcut [S45]. Ya da yalnız yerel günlük (kullanıcı destek için dosyayı elle gönderir).
- **Turnstile (Cloudflare CAPTCHA):** `VITE_TURNSTILE_SITE_KEY` 6 yerde kullanılıyor (web formları) → internetsiz uygulamada anlamsız, kaldırılacak iş kalemi (B/C raporlarının konusu).

### 11.3 İyi uygulamalar (kontrol listesi)

1. Çekirdek özellikler hiçbir ağ çağrısı olmadan çalışır. 2. Ağ isteyen her özellik ekranda "internet gerekir" diye işaretlenir. 3. Kısa zaman aşımı, otomatik yeniden deneme yok (ya da sınırlı üstel geri çekilme), hata iletisi jargonsuz. 4. Kullanıcı onayı olmadan dışarı veri çıkmaz; her çağrının hangi veriyi gönderdiği Ayarlar'da listelenir. 5. Veri azaltma: kişisel veri göndermeyen istemler; mevcut redaksiyon (`packages/shared/src/redaksiyon.ts`) yeniden kullanılır. 6. Anahtar/parola DPAPI ile saklanır, günlüğe yazılmaz. 7. Bağlantı durumu göstergesi ve "çevrimdışı mod" bildirimi. 8. Ağ ayarlarına saygı (sistem vekili/proxy).

---

## §12 React 19 + Vite 8 + React Router 8 ile Electron / Tauri uyumu ve tuzaklar

### 12.1 Sürümler ve uyum (ÖLÇÜLDÜ)

Projede: `react ^19.3.1`, `react-router ^8.5.1`, `vite ^8.3.5`, `@supabase/supabase-js ^2.118.0` (`sed -n 1,140p apps/web/package.json`); güncel: react 19.3.1, react-router 8.5.1, vite 8.3.6, @vitejs/plugin-react 6.2.1, supabase-js 2.119.0 [S45]. Electron 45'in gömülü Chromium 156'sı ve Node 24.22.2'si projenin Node 24 (`@types/node ^24.19.2`) ve modern tarayıcı hedefiyle uyumludur; `electron-vite` 6.0.0 Vite 8'i eş bağımlılık olarak destekler [S4, S45]. Vite/React/RR tarafında Electron'a özgü bilinen bir kırıcı sorun **bulunamadı**; asıl tuzaklar yönlendirme, protokol ve veri katmanındadır.

### 12.2 Yönlendirici: hash mi, özel protokol mü, `file://` mi?

- Projede tek yerde `createBrowserRouter` var: `apps/web/src/routes/router.tsx` → `export function createAppRouter()` (RouterProvider `main.tsx`'te). Testler `createMemoryRouter` kullanıyor.
- electron-vite sorun giderme: "Electron tarayıcı geçmişini yönetmez… yalnız **hash tabanlı** yönlendirici üretimde düzgün çalışır → `HashRouter` kullanın" (`loadFile` ile) [S14]. Ancak Electron güvenlik listesi madde 18: "**`file://` yerine özel protokol kullanın**" (file:// daha çok ayrıcalıklıdır ve XSS durumunda her dosyaya erişim verir) [S6].
- **Üç seçenek:**

| # | Yol | Artı | Eksi |
|---|---|---|---|
| 1 | Özel şema `app://ilkadim` + `protocol.handle` ile dosya sun, **dosya yoksa `index.html`'e düş** | `createBrowserRouter` olduğu gibi kalır; güvenlik listesine uygun; WASM/fetch sorunsuz | Küçük bir protokol işleyicisi yazılır |
| 2 | `protocol.registerSource` (deneysel) | Ana süreç meşgulken bile hızlı; asar içinden akış | Dosya yoksa `net::ERR_FILE_NOT_FOUND` → **SPA geri düşmesi yok**, derin bağlantıda yenileme bozulur |
| 3 | `createHashRouter` + `loadFile` | En basit | URL'ler `#/…`; kodda `window.location.pathname/search` kullanımları bozulabilir (`window.location.*` toplam 18 kullanım: origin 7, reload 3, çıplak 3, hash 2, search 1, pathname 1, assign 1 — ÖLÇÜLDÜ, Ek A) |

- **Öneri: 1.** Özel şemayı `protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true } }])` ile kaydedin: **`standard` olmayan şemalarda localStorage / sessionStorage / IndexedDB / çerezler kapalıdır**, göreli URL'ler çözülmez [S7]. Şema + host adı **bir kez seçilip sonsuza dek sabit** kalmalı: origin değişirse tarayıcı depolaması (localStorage vb.) kaybolur (Tauri belgesi de `useHttpsScheme` değişiminde aynısını söyler [S31]).
- **Tauri:** Windows'ta özel protokol varsayılan olarak `http://tauri.localhost` (`useHttpsScheme: false`); Tauri varlıkta bulunamazsa `index.html`'e düştüğü için `createBrowserRouter` çalışır [S31, S33]. "https şemasında karışık içerikle http uç noktalara fetch edilemez" uyarısı: yerel PostgREST'e `http://127.0.0.1` çağrılırsa şema seçimi etkiler [S31].

### 12.3 Tuzak listesi

| # | Tuzak | Çözüm / not |
|---|---|---|
| 1 | `file://`'de WASM/Worker `fetch` edilemez | Mevcut kodda Worker/WASM kullanan dosya **0** (`git grep -l -E "new Worker\(\|WebAssembly"`). PGlite renderer'da çalıştırılırsa gündeme gelir → ana süreçte çalıştırın; özel protokol + `supportFetchAPI` |
| 2 | CORS (tarayıcının farklı adresler arası istek izni kuralı): renderer `app://ilkadim` → PostgREST `http://127.0.0.1:<port>` farklı "origin" (şema+adres+port üçlüsü) | PostgREST `server-cors-allowed-origins` ile `app://ilkadim` izni ya da tüm çağrıları ana süreçteki `protocol.handle` vekilinden geçirmek (tek origin, port gizli) |
| 3 | CSP: Netlify `_headers` dosyası (`apps/web/public/_headers`) geçersiz | Electron'da `session.webRequest.onHeadersReceived` ya da `<meta http-equiv>`; `connect-src` yalnız yerel uç nokta + (isteğe bağlı) Google/drand/GitHub; Supabase alan adları kalkar |
| 4 | `lib/supabase.ts` ortam değişkeni yoksa hata atıyor (`VITE_SUPABASE_URL`/`ANON_KEY`) | Yerel sabitlerle değiştirilecek tek yer: `createClient(url, anonKey)`; `global.fetch` yönlendirmesi de burada |
| 5 | Dış bağlantılar / pencere açma | `shell.openExternal` yalnız izinli URL listesi; `setWindowOpenHandler` ile yeni pencereleri engelle [S6 md.14–15] |
| 6 | Google ile giriş / e-posta bağlantısı yönlendirmeleri (`signInWithOAuth` 1, `redirectTo` 6, `emailRedirectTo` 4) | Web'e özgü; yerel uygulamada kaldırılır (B/C raporları) |
| 7 | Dışa aktarma (Excel/CSV/PDF): `createObjectURL` 6 + `.download =` 5 | Electron'da `will-download` olayı ile "Farklı kaydet" davranışı doğrulanmalı (DOĞRULANMALI); Tauri'de indirme için ek eklenti/komut gerekir |
| 8 | `window.print()` (12 kullanım) | Electron'da çalışır (Chromium yazdırma penceresi); Tauri/WebView2'de davranış DOĞRULANMALI |
| 9 | Turnstile / Sentry / `VITE_DEPLOY_SHA` | Web'e özgü; kaldır ya da onaylı hale getir (§11.2) |
| 10 | Playwright e2e (30 spec) Chromium'da çalışıyor | Electron için `_electron` desteği deneme gerektirir (DOĞRULANMALI); WebView2'de ayrı doğrulama gerekir |
| 11 | Kod bölme (G117 `rolldownOptions.output.codeSplitting`) | Masaüstünde zararsız, gereksiz; yerel diskte ön yükleme ucuz |
| 12 | Yazı tipleri | `@fontsource-variable/*` paket içinde → CDN yok (iyi) |
| 13 | Electron `safeStorage` senkron API'si 46'da kalkıyor | Async API'yi baştan kullanın [S8] |
| 14 | `window.location.origin` ile üretilen bağlantılar (7 kullanım) | Özel şemada `app://ilkadim` olur; dış e-posta/davet bağlantısı mantığı yerel uygulamada anlamsız (B/C raporları) |

---

## §13 Açık riskler ve DOĞRULANMALI listesi

Önem: Y = yüksek, O = orta, D = düşük. "Kapı" = §0.3'teki PoC kapısı ya da karar sorusu.

| ID | Risk / doğrulanmamış konu | Önem | Nasıl doğrulanır |
|---|---|---|---|
| R-01 | Yan süreç ikilileri (`postgres.exe`, `pg_ctl.exe`, `initdb.exe`, `postgrest.exe`) imzasız olabilir; Smart App Control zorlayıcı kipte tüm yürütülebilirleri denetler | Y | K7; ikililerin imza durumunu `signtool verify` ile bakmak; kendi sertifikamızla yeniden imzalama |
| R-02 | Türkiye'de Artifact Signing yok; OV sertifika için Türkiye'den kimlik/kurum doğrulamasının kabulü (SSL.com IV, Certum "doğal kişi") belirsiz | Y | CA'lara ön başvuru görüşmesi; Q-D1 |
| R-03 | Türkçe karakterli kullanıcı adı/yol: `initdb --pwfile`, ikili yolu, veri dizini (kodlama) hataları; `embedded-postgres` parola dosyasını `%TEMP%` altına yazıyor | Y | K4; ASCII-kök stratejisi; PG 17.11/18.6'da hata hâlâ var mı |
| R-04 | "Yönetici olarak çalıştır" → `postgres.exe` doğrudan başlatılırsa reddeder (kaynak kodu doğrulandı, fiili deneme yok) | O | K5; `pg_ctl start` yolu |
| R-05 | `embedded-postgres.stop()` Windows'ta `taskkill /f /t` kullanıyor → kirli kapanış, çökme-kurtarma | O | K6; kendi `pg_ctl stop -m fast` |
| R-06 | Windows oturum kapatma/yeniden başlatmada temiz kapanış süresi (`session-end` sonrası geri dönüş yok) | O | K6 |
| R-07 | PostgreSQL ana sürümü: üretim 17, PGlite 18.6, paketler 17.11/18.6; migration'ların PG 18'de davranışı | O | K1; 17.11 ve üstü (CVE-2026-14669 hafifletmesi) |
| R-08 | `pg_cron` yok → 10 işin uygulama zamanlayıcısına taşınması; bilgisayar kapalıyken kaçırılan işler | O | Telafi (catch-up) mantığı testi |
| R-09 | `auth`/`storage`/`extensions` şemaları ve roller yerelde taklit edilmeli (`auth.uid()` 932, `references auth.users` 69, `storage.objects` 97) | Y | K1 |
| R-10 | PostgREST `/rest/v1` öneki yok; statik JWT; yerel TCP portu başka süreçlere açık; CORS | O | K2 + güvenlik incelemesi |
| R-11 | Antivirüs/EDR yanlış-pozitifi ve güvenlik duvarı istemi (belgelenmiş vaka bulunamadı) | O | K3, K7 |
| R-12 | Windows ARM: PostgREST ARM64 yok; Windows 10 ARM x64 emüle etmez; Win10 ARM'da Electron/Chrome desteği çelişkili | D–O | Q-D5 |
| R-13 | ASAR/`extraResources` düzeni; ikililerin arşiv dışında olması | D | K3 |
| R-14 | Electron güvenlik güncelleme disiplini (son 3 kararlı hat; Chromium hızlı tempo) | O | Süreç: her Electron kararlı sürümünde yükseltme takvimi |
| R-15 | electron-builder 27 (alfa): imzasız Windows uygulamasında güncellemeyi reddeder + Ed25519 manifest zorunlu | O | 26.x'te kal; v27 kararlı olunca göç planı |
| R-16 | GitHub hesabı güncelleme güven kökü (imzasız/Ed25519'suz) | O | 2FA, imzalama, (v27) imzalı manifest |
| R-17 | Güncellemeyle gelen şema göçü ileri yönlü; geri alma yok | Y | Güncelleme öncesi otomatik yedek + geri yükleme sihirbazı testi |
| R-18 | Yedek parolası/kurtarma kodu kaybı = veri kaybı | Y | Kullanıcı arayüzü + yazılı uyarı + kurtarma kodu |
| R-19 | OneDrive/Google Drive yedek kopyası: yurt dışı aktarım (KVKK md.9) | O | Q-D6; hukuki görüş |
| R-20 | PGlite seçilirse: #884, PR #994 (birleşmedi), PR #892, #1115; ≈575–650 MB bellek; PG 18 | Y (yalnız B için) | K1–K8'i PGlite ile tekrar |
| R-21 | Sıralama / büyük-küçük harf: `initdb` ICU `tr-TR` kararı; üretim collation'ı ölçülmedi; `ilike` varyant çözümü (`packages/shared/src/turkish-search.ts`) ile uyum | O | Üretimde `show lc_collate`; K1/K2 testleri |
| R-22 | Windows'ta açılış süresi ve bellek ölçülmedi | O | K8 |
| R-23 | Tauri seçilirse: `useHttpsScheme` değişimi IndexedDB/localStorage konumunu değiştirir | D | Baştan sabitle |
| R-24 | `safeStorage` senkron API'si Electron 46'da kalkıyor | D | Async API'yi baştan kullan |
| R-25 | WebView2 eksik Windows 10 makineler; çevrimdışı kurulum (yalnız Tauri) | O | Tauri seçilirse `offlineInstaller` |
| R-26 | `pdf-lib` bakımsız (2021) ve webp gömemiyor | O | `@cantoo/pdf-lib` / `printToPDF` PoC (§9.4) |
| R-27 | Yapay zekâ özelliği: anahtar güvenliği ve KVKK (soru metni Google'a gider) | O | Q-D3 |
| R-28 | Windows Server / LTSC / S-modu desteği doğrulanmadı | D | Gerekirse sanal makine |
| R-29 | drand erişimi okul ağında engellenebilir | D | "Salon" kipi (zaten var) |
| R-30 | Windows 10'un işletim sistemi desteği 14 Ekim 2025'te bitti; tüketici ESU 13 Ekim 2026 (ikincil) | O | Q-D10; Windows 11 öner |
| R-31 | Windows Hello için hazır, bakımlı Electron/Tauri eklentisi bulunamadı | D | Önce PIN (Q-D7) |
| R-32 | `embedded-postgres` "postinstall" simge bağlantı betiği; npm betik politikası | D–O | Paketleme hattı denemesi |
| R-33 | SmartScreen itibarı tek okul kurulumunda birikmez; imzalı olsa da uyarı olasılığı | O | Kurulum rehberi; K7 |
| R-34 | Windows Güvenlik Duvarı'nın loopback'e bağlı `postgres.exe` için istem gösterip göstermediği | D–O | K3 |
| R-35 | Aynı bilgisayarda birden çok Windows kullanıcısı: kullanıcı-başına veri/port çakışması | D | Boş port + `%LOCALAPPDATA%` |
| R-36 | `will-download` ile dışa aktarma davranışı, `window.print()` (12 yer) ve Playwright `_electron` desteği | D | Küçük PoC |
| R-37 | MSIX'in veri dizini sanallaştırması; MSIX seçilirse | D | Seçilmiyor; gerekirse ayrı doğrulama |
| R-38 | R2'nin `r2.dev` genel adresinin üretim uygunluğu doğrulanmadı (Pages seçenekleri §5.1'de elendi) | D | Q-D2 sonrası |
| R-39 | `electron-builder` NSIS varsayılanlarının 26.18'deki birebir karşılığı (kaynak master/27-öncesi) | D | 26.18 kaynağında `nsisOptions.ts` kontrolü |
| R-40 | Tauri seçilirse: fark-indirme olmaması, `print`/PDF API boşluğu, WebView2 davranış farkları | O | Yalnız C seçeneği için |

---

## §14 Kaynak listesi (79 numaralı girdi; erişim 2026-11-08 UTC, aksi yazılmadıkça)

**Birincil = üreticinin kendi belgesi/kodu/kaydı; İkincil = haber, blog, arama özeti.**

**Electron ve Chromium**
- **S1** Electron README, platform desteği — https://raw.githubusercontent.com/electron/electron/main/README.md
- **S2** Electron sürüm temposu ve destek politikası — https://raw.githubusercontent.com/electron/electron/main/docs/tutorial/electron-timelines.md
- **S3** Electron kırıcı değişiklikler (ia32, Win 7/8 kaldırma) — https://raw.githubusercontent.com/electron/electron/main/docs/breaking-changes.md
- **S4** Electron sürüm dizini (Chromium/Node/V8) — https://electronjs.org/headers/index.json
- **S5** Electron v45.2.3 yayın dosyaları — https://api.github.com/repos/electron/electron/releases/tags/v45.2.3
- **S6** Electron güvenlik kontrol listesi — https://raw.githubusercontent.com/electron/electron/main/docs/tutorial/security.md
- **S7** Electron `protocol` API — https://raw.githubusercontent.com/electron/electron/main/docs/api/protocol.md
- **S8** Electron `safeStorage` — https://raw.githubusercontent.com/electron/electron/main/docs/api/safe-storage.md
- **S9** Electron `webContents` (print, printToPDF) — https://raw.githubusercontent.com/electron/electron/main/docs/api/web-contents.md ; https://raw.githubusercontent.com/electron/electron/main/docs/api/structures/print-to-pdf-options.md
- **S10** Electron `app` (yollar, tek örnek kilidi) — https://raw.githubusercontent.com/electron/electron/main/docs/api/app.md
- **S11** Electron `BaseWindow` (`session-end`) — https://raw.githubusercontent.com/electron/electron/main/docs/api/base-window.md
- **S12** Electron `powerMonitor` — https://raw.githubusercontent.com/electron/electron/main/docs/api/power-monitor.md
- **S13** Electron fuse'ları — https://raw.githubusercontent.com/electron/electron/main/docs/tutorial/fuses.md
- **S14** electron-vite sorun giderme — https://electron-vite.org/guide/troubleshooting

**Microsoft ve Google**
- **S15** Chrome sistem gereksinimleri — https://support.google.com/chrome/answer/95346
- **S16** Microsoft Edge yaşam döngüsü (WebView2 Win10 → Ekim 2028; 152'den itibaren 2 haftalık tempo) — https://learn.microsoft.com/en-us/deployedge/microsoft-edge-support-lifecycle
- **S17** WebView2 dağıtımı — https://learn.microsoft.com/en-us/microsoft-edge/webview2/concepts/distribution
- **S18** Windows 10 Home/Pro yaşam döngüsü — https://learn.microsoft.com/en-us/lifecycle/products/windows-10-home-and-pro
- **S19** Arm'da x86/x64 emülasyonu — https://learn.microsoft.com/en-us/windows/arm/apps-on-arm-x86-emulation
- **S20** SmartScreen itibarı — https://learn.microsoft.com/en-us/windows/apps/package-and-deploy/smartscreen-reputation
- **S21** Smart App Control — https://learn.microsoft.com/en-us/windows/apps/develop/smart-app-control/overview
- **S22** Artifact Signing hızlı başlangıç (ülke listesi) — https://learn.microsoft.com/en-us/azure/artifact-signing/quickstart
- **S23** Artifact Signing SSS — https://learn.microsoft.com/en-us/azure/artifact-signing/faq
- **S24** Artifact Signing fiyat sayfası (tutarlar yüklenmedi) — https://azure.microsoft.com/en-us/pricing/details/artifact-signing/
- **S25** BitLocker genel bakış — https://learn.microsoft.com/en-us/windows/security/operating-system-security/data-protection/bitlocker/

**Tauri**
- **S26** Ön koşullar — https://raw.githubusercontent.com/tauri-apps/tauri-docs/v2/src/content/docs/start/prerequisites.mdx
- **S27** Windows yükleyici — https://raw.githubusercontent.com/tauri-apps/tauri-docs/v2/src/content/docs/distribute/windows-installer.mdx
- **S28** Updater eklentisi — https://raw.githubusercontent.com/tauri-apps/tauri-docs/v2/src/content/docs/plugin/updater.mdx
- **S29** Yan süreç (sidecar) — https://raw.githubusercontent.com/tauri-apps/tauri-docs/v2/src/content/docs/develop/sidecar.mdx
- **S30** Güvenlik genel bakış — https://raw.githubusercontent.com/tauri-apps/tauri-docs/v2/src/content/docs/security/index.mdx
- **S31** Yapılandırma başvurusu (`useHttpsScheme`, `webviewInstallMode`, `installMode`) — https://v2.tauri.app/reference/config/
- **S32** Windows imzalama — https://v2.tauri.app/distribute/sign/windows/
- **S33** Tauri kaynak kodu, `index.html` geri düşmesi — https://raw.githubusercontent.com/tauri-apps/tauri/dev/crates/tauri/src/manager/mod.rs
- **S34** `@tauri-apps/api` 2.12.4 tip tanımları (yazdırma yok) — https://cdn.jsdelivr.net/npm/@tauri-apps/api@2.12.4/webview.d.ts (+ `webviewWindow.d.ts`, `window.d.ts`); Rust `Webview::print` — https://docs.rs/tauri/latest/tauri/webview/struct.Webview.html
- **S35** Tauri yazdırma/PDF issue'ları (#4917, #12284, #5330, #5612) — https://api.github.com/search/issues?q=repo:tauri-apps/tauri+window.print
- **S36** Tauri SQL eklentisi (istemci) — https://raw.githubusercontent.com/tauri-apps/tauri-docs/v2/src/content/docs/plugin/sql.mdx
- **S37** Tauri uygulama boyutu — https://raw.githubusercontent.com/tauri-apps/tauri-docs/v2/src/content/docs/concept/size.mdx

**electron-builder / electron-updater**
- **S38** Otomatik güncelleme belgesi — https://raw.githubusercontent.com/electron-userland/electron-builder/master/website/docs/features/auto-update.md
- **S39** v27 yenilikleri — https://raw.githubusercontent.com/electron-userland/electron-builder/master/website/docs/migration/whats-new-v27.md
- **S40** NSIS seçenekleri (kaynak) — https://raw.githubusercontent.com/electron-userland/electron-builder/master/packages/app-builder-lib/src/targets/win/nsis/nsisOptions.ts
- **S41** Hedef kılavuzu, MSI, MSIX — https://raw.githubusercontent.com/electron-userland/electron-builder/master/website/docs/targets.md ; …/msi.md ; …/msix.md
- **S42** Windows kod imzalama — https://raw.githubusercontent.com/electron-userland/electron-builder/master/website/docs/features/code-signing/code-signing-win.md
- **S43** İmzalı güncelleme manifestleri — https://raw.githubusercontent.com/electron-userland/electron-builder/master/website/docs/features/signed-update-manifests.md
- **S44** `AppUpdater.ts` ve `UpdateInfo` — https://raw.githubusercontent.com/electron-userland/electron-builder/master/packages/electron-updater/src/AppUpdater.ts ; …/packages/builder-util-runtime/src/updateInfo.ts
- **S45** npm kayıt ölçümleri (`npm view …`), ham çıktı `ham-d/npm-surumler-2026-11-08.txt` — https://registry.npmjs.org
- **S46** GitHub depo istatistikleri — https://api.github.com/repos/electron/electron ; …/tauri-apps/tauri ; …/electron-userland/electron-builder ; …/electric-sql/pglite ; …/PostgREST/postgrest ; …/tinbase/tinbase ; …/leinelissen/embedded-postgres ; …/zonkyio/embedded-postgres-binaries ; …/f0rr0/oliphaunt ; …/burggraf/supabase-lite ; …/filipecabaco/nano-supabase
- **S47** GitHub sürüm limitleri — https://docs.github.com/en/repositories/releasing-projects-on-github/about-releases
- **S48** Cloudflare R2 fiyatları — https://developers.cloudflare.com/r2/pricing/

**PostgreSQL, PGlite, PostgREST ve yerel Supabase taklitleri**
- **S49** PGlite README ve belgeler — https://raw.githubusercontent.com/electric-sql/pglite/main/README.md ; …/docs/docs/filesystems.md ; …/docs/docs/pglite-socket.md ; …/docs/docs/pglite-tools.md ; …/docs/docs/api.md ; …/docs/docs/about.md
- **S50** PGlite eklenti kataloğu — https://raw.githubusercontent.com/electric-sql/pglite/main/docs/extensions/extensions.data.ts
- **S51** PGlite değişiklik günlüğü — https://raw.githubusercontent.com/electric-sql/pglite/main/packages/pglite/CHANGELOG.md
- **S52** PGlite issue/PR kayıtları (#398, #769, #770, #813, #884, #892, #951, #965, #977, #994, #1033, #1054, #1115) — https://github.com/electric-sql/pglite/issues/<no> (API: https://api.github.com/repos/electric-sql/pglite/issues/<no>)
- **S53** embedded-postgres README ve `index.ts` — https://raw.githubusercontent.com/leinelissen/embedded-postgres/main/README.md ; …/packages/embedded-postgres/src/index.ts
- **S54** `@embedded-postgres/windows-x64@18.6.0-beta.19` dosya dökümü — https://data.jsdelivr.com/v1/packages/npm/@embedded-postgres/windows-x64@18.6.0-beta.19?structure=flat
- **S55** theseus-rs/postgresql-binaries 18.6.1 yayını ve dosya manifesti — https://github.com/theseus-rs/postgresql-binaries/releases/tag/18.6.1 ; https://github.com/theseus-rs/postgresql-binaries/releases/download/18.6.1/postgresql-18.6.1-x86_64-pc-windows-msvc.zip.manifest.json
- **S56** `postgresql_embedded` Rust kutusu — https://crates.io/api/v1/crates/postgresql_embedded ; https://raw.githubusercontent.com/theseus-rs/postgresql-embedded/main/README.md
- **S57** PostgreSQL kaynak kodu: `src/backend/main/main.c` (`check_root`), `src/bin/pg_ctl/pg_ctl.c` (`start_postmaster`, `CreateRestrictedProcess`), `src/bin/initdb/initdb.c` (`get_restricted_token`), `src/common/restricted_token.c` — https://raw.githubusercontent.com/postgres/postgres/master/src/backend/main/main.c (ve diğerleri aynı kökte)
- **S58** `pg_ctl` belgesi (durdurma kipleri) — https://www.postgresql.org/docs/18/app-pg-ctl.html
- **S59** PostgREST v16.5 yayını ve belgeler — https://api.github.com/repos/PostgREST/postgrest/releases/latest ; https://docs.postgrest.org/en/stable/explanations/install.html ; https://docs.postgrest.org/en/stable/references/configuration.html
- **S60** tinbase README ve depo — https://raw.githubusercontent.com/tinbase/tinbase/main/README.md ; https://api.github.com/repos/tinbase/tinbase
- **S61** nano-supabase, supabase-lite, pglite-server, pg-gateway (npm + GitHub) — `npm view <paket>` ; https://github.com/burggraf/supabase-lite ; https://github.com/filipecabaco/nano-supabase
- **S62** subZero kanıtları — `npm view @subzerocloud/rest-web` (E404) ; `curl https://subzero.cloud` (çözümlenemedi) ; https://api.github.com/orgs/subzerocloud/repos
- **S63** Oliphaunt — https://raw.githubusercontent.com/f0rr0/oliphaunt/main/README.md ; …/src/docs/content/reference/capabilities.mdx ; …/extensions.mdx
- **S64** SSL.com eSigner fiyatları — https://www.ssl.com/guide/esigner-pricing-for-code-signing/
- **S65** Certum bulut kod imzalama — https://shop.certum.eu/standard-code-signing-in-the-cloud.html
- **S66** (İkincil) OV/EV fiyat karşılaştırmaları — https://sslinsights.com/digicert-vs-sectigo-code-signing/ ; https://sslinsights.com/sectigo-code-signing-certificate-guide/ ; https://codenote.net/en/posts/ov-ev-code-signing-certificate-pricing-japan-2026/
- **S67** KVKK Kurul Kararı 2019/10 duyurusu — https://www.kvkk.gov.tr/Icerik/5362/Veri-Ihlali-Bildirimi
- **S68** KVKK Kişisel Veri Güvenliği Rehberi (TÜRMOB kopyası; PDF metni okunamadı) — https://www.turmob.org.tr/arsiv/mbs/resmigazete/-veri_guvenligi_rehberi.pdf
- **S69** drand canlı API — https://api.drand.sh/v2/chains ; …/v2/chains/52db9ba70e0cc0f6eaf7803dd07447a1f5477735fd3f661792ba94600c84e971/info ; …/rounds/latest ; https://drand.cloudflare.com/52db9ba70e0cc0f6eaf7803dd07447a1f5477735fd3f661792ba94600c84e971/public/latest
- **S70** drand-client README — https://cdn.jsdelivr.net/npm/drand-client@1.4.2/README.md
- **S71** Google Gemini API anahtarı güvenliği — https://aistudio.google.com/docs/api-key (https://ai.google.dev/gemini-api/docs/api-key buraya 301 yönlendirir)
- **S72** Gemma 4 bellek tablosu — https://ai.google.dev/gemma/docs/core
- **S73** (İkincil) Hopp: Tauri vs Electron ölçümü (macOS) — https://dev.to/gethopp/tauri-vs-electron-performance-bundle-size-and-the-real-trade-offs-1el4
- **S74** (İkincil) Arama sonuçları ve haberler: Windows 10 tüketici ESU 13 Ekim 2026 — https://windowslatest.com/2025/07/04/google-chrome-will-check-windows-11-eligibility-on-your-pc-for-windows-10-eol ; Edge/WebView2 Windows 10 desteği haberleri — https://www.thurrott.com/cloud/324473/microsoft-edge-on-windows-10-to-be-supported-until-october-2028 ; Windows Hello `UserConsentVerifier` yalnız mevcudiyet doğrular (Raymond Chen) — https://devblogs.microsoft.com/oldnewthing/20240924-00/?p=110308 ; PostgreSQL TDE — https://www.enterprisedb.com/blog/everything-need-know-postgres-data-encryption ve https://wiki.postgresql.org/wiki/Transparent_Data_Encryption ve https://www.percona.com/blog/what-is-perconas-transparent-data-encryption-extension-for-postgresql-pg_tde/ ; Tauri sidecar/Evil Martians — https://evilmartians.com/chronicles/making-desktop-apps-with-revved-up-potential-rust-tauri-sidecar ; Dolt — https://dolthub.com/blog/2025-11-13-electron-vs-tauri
- **S75** Depo kanıtları (komutlar Ek A'da) — `E:/Proje/Kayıt`, HEAD `d6b4f2c3…`
- **S76** (Açılmadı) PostgreSQL güvenlik duyurusu CVE-2026-14669 — https://www.postgresql.org/support/security/CVE-2026-14669/ (PostgREST v16.5 sürüm notunda anılıyor)
- **S77** PostgreSQL posta listesi kayıtları (ASCII-dışı yol; hizmet içinden pg_ctl): https://hackorum.dev/topics/51222 (2025-03-11, `initdb --pwfile`) ; https://postgresql.org/message-id/642665.1738684548%40sss.pgh.pa.us (2025-02-04, Tom Lane) ; https://postgresql.org/message-id/16926-e4ef345545d185ab%40postgresql.org (BUG #16926, 2021) ; https://www.postgresql.org/message-id/18459-ae3443805592f4bc@postgresql.org (BUG #18459, `pg_ctl` hizmet içinden)
- **S78** Cloudflare Pages sınırları (tek dosya 25 MiB) — https://developers.cloudflare.com/pages/platform/limits/
- **S79** GitHub Pages sınırları (1 GB site, 100 GB/ay yumuşak bant genişliği) — https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits

---

## Ek A — Ölçüm komutları ve sonuçları

**A.1 Depo (`cd "e:/Proje/Kayıt"`)**

| Ölçüt | Komut | Sonuç |
|---|---|---|
| HEAD | `git rev-parse HEAD` | `d6b4f2c3a5d6fac8e48987dcdad5ca64b2764d6e` |
| Migration dosyası | `git ls-files supabase/migrations \| wc -l` | 267 |
| pgTAP dosyası | `git ls-files supabase/tests/database \| wc -l` | 148 |
| Edge Function klasörü | `ls supabase/functions \| grep -v '^_' \| wc -l` | 26 |
| EF TS dosyası / satır | `git ls-files 'supabase/functions/**/*.ts' \| wc -l` ; `… \| xargs cat \| wc -l` | 70 / 20 232 |
| Deno API kullanımı | `git grep -h -o -E "\bDeno\.[a-zA-Z]+" -- supabase/functions \| sort \| uniq -c` | `Deno.env` 132, `Deno.serve` 47, `Deno.readFile` 3 |
| `npm:` içe aktarma | `git grep -h -E "from 'npm:\|import\('npm:\|from \"npm:" -- supabase/functions \| wc -l` | 40 (supabase-js@2.118.0: 32, pdf-lib: 5, fontkit: 2, exceljs: 1) |
| PG ana sürümü | `grep -n major_version supabase/config.toml` | `42:major_version = 17` |
| `create extension` | `git grep -n -i -E "create extension" -- supabase/migrations` | `pg_cron` 9 migration, `pgcrypto` 1 |
| `cron.schedule` işleri | `git grep -h -E "select cron\.schedule" -- supabase/migrations \| wc -l` | 10 |
| `digest(` / `gen_random_bytes` / `gen_random_uuid` | `git grep -h -i -o -E "<kalıp>" -- supabase/migrations \| wc -l` | 36 / 28 / 101 |
| `auth.uid()` / `auth.jwt()` | aynı kalıp, `-- supabase/migrations` | 932 / 113 |
| `references auth.users` / `storage.objects` | aynı | 69 / 97 |
| `security definer` / `create policy` | aynı | 718 / 369 |
| uuid-ossp, unaccent, pg_trgm, citext, pgjwt, vault | aynı | 0 kullanım |
| supabase-js yüzeyi (`apps/web/src`, test hariç) | `git grep -h -o -E "<kalıp>" -- 'apps/web/src' ':!*.test.*' \| wc -l` | `.from(` 242 · `.rpc(` 166 · `functions.invoke(` 96 · `storage.from(` 14 · `.auth.` 41 · `.channel(` 2 · `createSignedUrl` 8 · `getPublicUrl` 2 |
| Tek istemci | `sed -n 1,20p apps/web/src/lib/supabase.ts` | `export const supabase = createClient(url, anonKey);` |
| Yönlendirici | `git grep -n -E "createBrowserRouter" -- apps/web/src` | `routes/router.tsx` → `createAppRouter()` |
| `window.location.*` | `git grep -h -o -E "window\.location(\.[a-zA-Z]+)?" -- 'apps/web/src' ':!*.test.*'` | 18 (origin 7, reload 3, çıplak 3, hash 2, search 1, pathname 1, assign 1) |
| OAuth / yönlendirme | aynı | `signInWithOAuth` 1, `redirectTo` 6, `emailRedirectTo` 4 |
| `window.print()` / `createObjectURL` / `.download =` | aynı | 12 / 6 / 5 |
| `import.meta.env.*` | aynı | `DEV` 7, `VITE_TURNSTILE_SITE_KEY` 6, `VITE_SUPABASE_URL` 5, `VITE_SUPABASE_ANON_KEY` 5, `VITE_DEPLOY_SHA` 2, `VITE_SENTRY_DSN` 1, `VITE_GOOGLE_GIRIS` 1 |
| Worker / WASM kullanan dosya | `git grep -l -E "new Worker\(\|WebAssembly" -- 'apps/web/src' ':!*.test.*' \| wc -l` | 0 |
| Model / anahtar | `git grep -n -i -E "gemma\|generativelanguage\|GEMINI_API_KEY" -- supabase/functions` | `VARSAYILAN_MODEL = 'gemma-4-26b-a4b-it'`; `Deno.env.get('GEMINI_API_KEY')` |
| drand | `git grep -n -i drand -- supabase/functions packages/shared apps/web/src` | `DRAND_CHAIN_HASH`, `drandRoundUrl`, `beaconRelayUrls`, `SALON_ESIK_MS = 10 * 60 * 1000` |

**A.2 Paket sürümleri (`npm view <paket> version time license --json`; ham çıktı `ham-d/npm-surumler-2026-11-08.txt`)**

electron 45.2.3 (2026-11-04) · electron-builder 26.18.0 (2026-10-20; `next` 27.0.0-alpha.14) · electron-updater 6.8.11 (2026-10-20; `next` 7.0.0-alpha.13) · @electron-forge/cli 8.0.1 · electron-vite 6.0.0 · @electron/windows-sign 2.1.0 · @tauri-apps/cli 2.12.4 (2026-10-21) · @tauri-apps/plugin-updater 2.14.1 · @electric-sql/pglite 0.5.15 (2026-11-03) · @electric-sql/pglite-tools 0.4.15 · @electric-sql/pglite-socket 0.2.18 · embedded-postgres 18.6.0-beta.19 (2026-10-30) · @embedded-postgres/windows-x64 18.6.0-beta.19 (17 hattı: 17.11.0-beta.19) · tinbase 0.22.2 · @oliphaunt/ts 0.3.1 · supabase-lite 1.3.11 (2025-08-31) · nano-supabase 0.1.0 · @supabase/supabase-js 2.119.0 · vite 8.3.6 · react 19.3.1 · react-router 8.5.1 · @vitejs/plugin-react 6.2.1 · drand-client 1.4.2 (2025-05-19) · node-llama-cpp 3.22.3 · age-encryption 0.3.1 · croner 11.0.0 · @cantoo/pdf-lib 2.11.1 · pdf-lib 1.17.1 (2021-11-06) · @sentry/electron 8.3.0 · @subzerocloud/* (hepsi E404).

**A.3 Diğer dış ölçümler**

| Ölçüt | Komut | Sonuç |
|---|---|---|
| Chromium/Node sürümleri | `curl -sL https://electronjs.org/headers/index.json` + sürüm süzme | 45.2.3: Chromium 156.0.8078.80, Node 24.22.2; 44.10.2: 152.0.7977.169; 43.8.7: 150.0.7871.250 |
| Electron Windows paketi | `curl -sL https://api.github.com/repos/electron/electron/releases/tags/v45.2.3` | x64 zip 150,9 MB; arm64 zip 149,0 MB |
| PostgREST Windows | `curl -sL https://api.github.com/repos/PostgREST/postgrest/releases/latest` | v16.5; windows-x86-64.zip 14,4 MB; ARM64 yok |
| zonky Windows paketi | `npm view @embedded-postgres/windows-x64@18.6.0-beta.19 dist.unpackedSize dist.fileCount` | 109 432 868 bayt; 1 502 dosya; `curl -sL "https://data.jsdelivr.com/v1/packages/npm/@embedded-postgres/windows-x64@18.6.0-beta.19?structure=flat"` → bin 72,5 MB, share 24,7 MB, lib 7,1 MB; `pg_dump`/`psql` yok |
| theseus Windows | `curl -sL https://api.github.com/repos/theseus-rs/postgresql-binaries/releases/latest` | 18.6.1: x64 zip 46,5 MB, ARM64 zip 45,3 MB; manifest → `pg_dump.exe`, `pg_restore.exe`, `psql.exe`, `pg_basebackup.exe`, `pg_ctl.exe` var |
| PGlite eklentileri | `grep -c "^    name:" extensions.data.ts` | 48; `pg_cron` yok |
| drand | Bkz. §10.2 | quicknet: `period 3`, `genesis_time 1692803367` |
| subZero | `curl -s -o /dev/null -w '%{errormsg}' https://subzero.cloud/` | `Could not resolve host` |

**A.4 Ham kaynak dosyaları:** `C:/Users/omrko/AppData/Local/Temp/claude/af73dd9badc5e586/e100b697-b721-4e56-a8cb-d048b06ab241/scratchpad/ham-d/` (rapor klasörü dışı; depo dışı).

*— Rapor sonu. Bu klasörde yazılan tek dosya budur (ham kaynak kopyaları `ham-d/` altındadır); depo salt-okunur kaldı. —*

