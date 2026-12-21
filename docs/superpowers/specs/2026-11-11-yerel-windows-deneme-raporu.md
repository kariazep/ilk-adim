# Yerel Windows geçişi — teknik deneme raporu ve go/no-go (D1–D5b, 2026-11-09 → 2026-11-11)

**Yazan:** Fable (şef oturum). **Okur:** ürün sahibi (karar verir) ve sonraki planlama oturumları (tasarım belgesi bu rapordan beslenir).
**Konu:** `docs/superpowers/specs/2026-11-08-yerel-windows-arastirma/g-sentez-final.md` §2.5'teki 14 deneme kapısının (DK-1…DK-14) ölçülen sonuçları ve Mimari 1 (Electron + gömülü PostgreSQL 17.11 + PostgREST 16.5) için karar önerisi.
**Ölçüm kaynağı:** atılabilir deneme klasörü `spike/yerel-windows/` (README'si her koşunun sözleşmesi ve ölçüm kaydıdır; sayılar `spike/yerel-windows/olcum/*.json` dosyalarındadır). Bu rapor DEĞERLENDİRİR; README ÖLÇER. D5b'nin README sonuç kartı (K-YW-42, D5b-4 belge kartı) bu raporla eş zamanlı yazılmıştır; sayılar aynı JSON'lardan gelir.
**Tarihli belge:** o günün kaydıdır; sonradan düzeltilmez, yeni ölçüm yeni rapor ister.

---

## 0. Özet ve karar önerisi

**Karar önerisi: GO — Mimari 1 ile ürün aşamasına geçilsin.** 14 kapıdan 12'si ölçüldü ve eşiğini karşıladı; biri (DK-10) "davranış kayda geçer" eşiğini karşıladı ama bir **çekince** bıraktı (Akıllı Uygulama Denetimi zorlayıcı kipte imzasız kurucuyu engellemedi, nedeni ölçülmedi); biri (DK-14, Microsoft Store) kullanıcı kararı gereği koşulmadı. Hiçbir kapı "mimari çalışmaz" sonucu vermedi; belirsizlik mantıkta değil Windows operasyonundaydı ve ölçüldü.

Karar vermeden önce okunması gereken beş nokta:

1. **Her şey temiz bir Windows 11 sanal makinesinde gerçekten çalıştı** (Visual C++ çalışma zamanı kurulu olmadan, Türkçe karakterli kullanıcı adıyla): kur → ilk açılış (veritabanı sıfırdan kurulur, 267 migration) → ikinci açılış → uygulama içi güncelleme 0.1.0 → 0.1.1 (veri korundu) → kaldır. Altı senaryonun ölçümleri tamamlandı (ikinci gerçek koşu, ölçümler `94ea1f28`); beşinin son satırı `SENARYO_OK`, `sac` senaryosunun son satırı ölçümleri bittikten sonra koşucu süreci öldüğü için yazılamadı (§6 T9).
2. **Açılış ve bellek eşiğin içinde:** ikinci açılış uygulama içinde 1,8–2,2 sn; toplam bellek 612–683 MB (eşik < 1,2 GB). İlk açılış 39–50 sn sürer (tek seferlik: `initdb` + 267 migration); bu, üründe bir "ilk kurulum hazırlanıyor" ekranı ister.
3. **Yönetici izni:** makine başına kurulumda kurulum, güncelleme ve kaldırma üçü de UAC istemi gösterir ("Bilinmeyen yayıncı"); kullanıcı başına kurulumda HİÇ istem çıkmaz ve güncelleme sessizdir. Öneri: ürün kullanıcı başına kurulumla dağıtılsın (karar K-YW-43, §5).
4. **İmza çekincesi (DK-10):** sanal makinede Akıllı Uygulama Denetimi (SAC) kayıt değeriyle zorlayıcı kipe alındı, Windows "On" okudu, ama imzasız + "web'den geldi" işaretli kurucu engellenmedi. Araştırma raporu "On kipte imzasız ikili açılmaz" demişti; ölçüm tersini gösterdi, nedeni ölçülmedi. İmza kararı (K-YW-7 "imza alınmaz") okul bilgisayarının SAC durumu ölçülmeden KAPATILMAMALI (§4, §5).
5. **Kalıntılar ürün kararı ister:** kaldırma veri kökünü (`C:\ProgramData\IlkAdim`, ~80 MB) bilerek bırakır; güncelleme önbelleği (`%LOCALAPPDATA%\ilk-adim-deneme-updater`, 311 MB) kaldırmadan sonra kalır ve üründe temizlenmelidir.

Sonraki adım: K-YW-24 (tohum vadesi) ve K-YW-28 (pdf-yazici imza satırı) küçük kartları, ardından tasarım belgesi `docs/superpowers/specs/2026-11-08-yerel-windows-gecisi-design.md` (bu raporun §5'i girdi) → builder check → writing-plans.

---

## 1. Denemenin kapsamı ve yöntemi

- **Karar:** K-YW-19 (2026-11-09) — atılabilir klasör `spike/yerel-windows/` (kendi `package.json`u; `apps/web`, `packages`, `supabase`, `docs` dokunulmadı; ikililer `.bin/` altında gitignore). Onaylı paketler: Electron 45.2.3, electron-builder 26.18.1, electron-updater 6.8.12, theseus PostgreSQL 17.11.1 (win x64), PostgREST 16.5 (win x64), pgTAP 1.3.3 (yalnız test; yerel Supabase konteynerinden); sonradan onayla `@electric-sql/pglite` 0.5.15 (K-YW-21), `pdf-lib` 1.17.1 + `@pdf-lib/fontkit` 1.1.1 (K-YW-23).
- **Kadro ve süreç:** her koşu Fable'ın yazdığı kabul ölçütleriyle `fable-opus-sonnet` iş akışında (Opus böler ve denetler, iki Sonnet yazar); Fable kod yazmaz, ölçütleri yeniden ölçer, commit atar. Sanal makine durumunu değiştiren gerçek koşular Fable adımıdır (alt ajanın bu komutları izin sınıflandırıcısınca reddedilir).
- **Ortam:** geliştirme bilgisayarı (Windows 11 Pro for Workstations, 30,9 GB RAM) + Hyper-V sanal makinesi `IlkAdimDeneme` (Gen 2, 8 192 MB statik bellek, 4 işlemci, 64 GB disk, Secure Boot + vTPM, Windows 11 Pro 26H2 yapı 26300.9457 tr-TR, Türkçe karakterli yerel yönetici hesabı `Çağlar Şimşek`, VC++ çalışma zamanı YOK, SAC değerlendirme kipinde, Defender açık; `temiz` kontrol noktası 2026-11-10 14:58:14). Windows 10 ölçülmedi (K-YW-10: okul bilgisayarı Windows 11).
- **Veri:** üretim verisi taşınmadı (K-YW-2: canlı veri uydurmadır); ölçümler 267 migration + tohum verisiyle yapıldı.

### 1.1 Koşu dökümü

| Koşu | Tarih | İş akışı | Sonuç | Commit | Ölçülen kapılar |
|---|---|---|---|---|---|
| D1 bağımlılık koşusu | 2026-11-09 | `wf_60d84143-e40` (tek kart) | kabul, tur 0 | `2c1ea15d` | DK-1 ön koşulları (initdb, sıralama, ikililer) |
| D2 (A taklit + migration ‖ B köprüler) | 2026-11-09 | `wf_ae2e0945-80d` | kabul, tur 0 | `4f3f4450` | DK-1, DK-13 |
| D3 (A pgTAP ‖ B PostgREST + akışlar) | 2026-11-09 | `wf_f36b5533-717` | kabul, tur 0 | `422df022` | DK-2, DK-3 |
| D4a (A ACL + EF ‖ B Vite build Electron'da) | 2026-11-09 | `wf_0b3ea106-8b9` | yükseltildi tur 0 (ölçüt kusuru, K-YW-25) | `d9d4fcd9` | DK-2 (yeniden), DK-4, DK-5, DK-11 (ana makine) |
| D4b (A EF ölçütü + CORS ‖ B çökme + kırpma) | 2026-11-09 | `wf_a4c2b6d5-7b5` | kabul, tur 0 | `351a44db` | DK-9, DK-11 (yeniden) |
| D4c (PGlite + pdf-lib, bağımlılık koşusu) | 2026-11-09 | `wf_9c04bc84-b27` | yükseltildi tur 0 (eşik kusuru, K-YW-27) | `a65a97b4` | DK-12, DK-4 (document-pdf) |
| D5a (A sanal makine ‖ B kurulabilir uygulama) | 2026-11-09/10 | `wf_49bce2f7-e3e` + A′ `wf_2154962f-020` + A″ `wf_7384ec3d-402` + A‴ `wf_4aab69aa-92d` + `-Devam` `wf_4aea26fa-05a` + README `wf_c78f9efc-38f` | B kabul; A üç yükseltme (yanıt dosyası Türkçe karakter, vTPM şablon kilidi, kirli disk) → K-YW-29…32 ile kapandı | `4f7a3912` (B), `9cd54f60` (A) | sanal makine + paket (D5b ön koşulu) |
| D5b-0 koşum aracı | 2026-11-10 | `wf_189f8e04-7d1` | kabul, tur 0 | `34fe098b` | — (sözleşme + taklitli prova) |
| S1/S2 ilk gerçek koşu | 2026-11-10 | Fable adımı | DK-6 "aç" DLL'siz pakette DÜŞTÜ; SmartScreen görülemedi | `ffe61dc5` | DK-6 (olumsuz, tanı) |
| D5b-1 (VC++ DLL'leri + UAC/SmartScreen desenleri) | 2026-11-10 | `wf_4d168cef-5ec` | yükseltildi tur 0 (plan kusurları F1/F2) | `c001b56a` | — |
| D5b-2 (PostgREST DLL'i, konsol, ertelenmiş istem) | 2026-11-10 | `wf_b4e03869-ce1` | kabul, tur 0 | `aa738cf6` | — |
| Altı senaryo 1. gerçek koşusu | 2026-11-10 23:36 → 11-11 00:15 | Fable adımı (`deneme/d5b-hepsi.ps1`) | 5/6 SENARYO_OK; 7 araç boşluğu T1–T7 | `c56d11e2` | DK-6, DK-7, DK-8, DK-11 (DK-10 kısmen) |
| D5b-3 (araç boşlukları T1–T7) | 2026-11-11 | `wf_3668119b-0d8` | kabul, tur 0 | `a7f97e65` | — |
| Altı senaryo 2. gerçek koşusu | 2026-11-11 07:28 → 07:50 ve 15:38 → 15:43 | Fable adımı | **ölçümler 6/6 tam**; son satır `SENARYO_OK` 5/6, `sac` son satırı yazılamadı (koşucu öldü, T9) | `94ea1f28` | DK-6, DK-7, DK-8, DK-10, DK-11 |
| D5b-4 README sonuç kartı (belge) | 2026-11-11 | `wf_adc6efc5-39f` | koşuyor (bu rapor yazılırken) | — | — |

Yükseltmelerin hepsi Fable'ın plan ya da ölçüt kusuruydu (kodun yanlışlığı değil); her biri bir K-YW kararıyla kapandı. Kullanıcı kararları K-YW-19…42; D5b kararları (K-YW-33…42) README `## D5b` bölümündedir.

---

## 2. Kapı kapı sonuçlar

Eşikler g-sentez-final.md §2.5'ten alınmıştır. "Kaynak" sütunu README bölümünü ve ölçüm dosyasını verir.

| Kapı | Eşik (özet) | Ölçülen | Sonuç | Kaynak |
|---|---|---|---|---|
| DK-1 gömülü PostgreSQL + taklit katmanı + 267 migration | hatasız; süre ve disk ölçülür; Türkçe adlar üretimle aynı sırada | 267/267 migration + tohum hatasız (migration 30,5 sn, uçtan uca 40,4 sn), küme 75,8 MB; dev kataloğuyla parite birebir (90 tablo / 303 işlev / 270 politika / 184 tetikleyici / 10 cron işi; işlev gövdeleri 0 fark); 30 Türkçe adın sıralaması dev veritabanıyla eşit (ICU, `en-US`); `initdb` 4,3 sn | **GEÇTİ** | README D2-A; `olcum/d1.json`, `olcum/d2-veritabani.json` |
| DK-2 pgTAP gömülü veritabanına karşı | ≥ %95 geçer; kalanlar sınıflanır | 148 dosya, 0 kırık; 7 138 / 7 140 iddia (0,9997), 24,7 sn; kalan 2 iddia tohumdaki sabit vade tarihinden (ürün sorunu; K-YW-24 kartı) | **GEÇTİ** | README D4-A; `olcum/d3-pgtap.json` |
| DK-3 supabase-js → yerel ağ geçidi → PostgREST 16.5 | arayüz kodu değişmeden çalışır; `postgrest.exe` temiz makinede ek kurulum olmadan açılır | 7 bayrak (sunucu, anon, owner, yaz, rpc, servis, kullanici) 1; PostgREST hazırlık 354 ms; ağ geçidi gecikmesi p50 3,3 / p95 4,2 ms; asgari 3 DLL (`libpq`, `libssl-3-x64`, `libcrypto-3-x64`) + `vcruntime140.dll` uygulamanın yanında → temiz sanal makinede PostgREST 2,2–2,8 sn'de kalktı (altı senaryo) | **GEÇTİ** | README D3-B, D5b; `olcum/d3-api.json`, `olcum/d5b-*.json` |
| DK-4 sunucu programları (Edge Function) Node kabuğunda | kaynak kodda sıfır değişiklik | `health`, `manage-fees`, `manage-child-documents`, `document-pdf` Node 24'te koştu; `supabase/functions` değişmedi; storage taklidi olmadığı için belge zinciri storage çağrısına dek 200, sonra 404 (belgelenen ölçüm, K-YW-25) | **GEÇTİ** | README D4-A, D4c; `olcum/d4-ef.json` |
| DK-5 sabit yerel oturum | uygulama açılır; aktif okul tek satırdan çözülür | gerçek Vite build'i `app://ilkadim/` altında, sabit oturum belirteciyle ana panel açıldı; 5 ekran konsol hatası 0; `hooks/use-session.tsx`, `routes/guards.tsx`, `hooks/use-organization.tsx` değişmedi | **GEÇTİ** | README D4-B; `olcum/d4-masaustu.json` |
| DK-6 temiz Windows'ta kur → aç → güncelle → kaldır (VC++ yok) | yönetici izni istemez ya da tek seferlik izin net istenir; veri korunur; güvenlik duvarı istemi çıkmaz | Windows 11 temiz misafirde altı senaryo tamam. Makine başına: UAC 3 kez (kurulum, güncelleme, kaldırma; "Bilinmeyen yayıncı"). Kullanıcı başına: 0 istem. Güncelleme 0.1.0 → 0.1.1 ayrımsal indirme (155,4 MB dosya; blockmap), uygulama kendiliğinden yeniden açıldı, veri korundu (`PG_VERSION` zamanı aynı). Güvenlik duvarı: yeni kural 0, istem penceresi yok (PostgreSQL ve PostgREST yalnız 127.0.0.1). Windows 10 ölçülmedi (K-YW-10) | **GEÇTİ** (kullanıcı başına kurulumla "istemez"; makine başına ile "izin istenir" dalı) | README D5b; `olcum/d5b-temel.json`, `d5b-kullanici-basina.json` |
| DK-7 Türkçe karakterli kullanıcı adı | veritabanı kurulur ve açılır | `Çağlar Şimşek` hesabıyla altı senaryo; kullanıcı başına kurulumda ikili `C:\Users\Çağlar Şimşek\AppData\Local\Programs\ilk-adim-deneme` altında çalıştı; veri kökü ASCII `C:\ProgramData\IlkAdim` (K-YW-20); `initdb` Türkçe yolda düşer (D1 bulgusu) → ürün yolları ASCII | **GEÇTİ** | README D1 (Windows notları), D5b; `olcum/d5b-kullanici-basina.json` |
| DK-8 "yönetici olarak çalıştır" ve UAC kapalı | çalışır (`pg_ctl` yolu) ya da net uyarı | S3: Highest (yükseltilmiş) görevle ilk ve ikinci açılış panel; S4: `EnableLUA` = 0 + yeniden başlatma, yüksek bütünlükte kurulum istemsiz, iki açılış panel, kaldırma klasörü tamamen sildi | **GEÇTİ** | README D5b; `olcum/d5b-yonetici.json`, `d5b-uac-kapali.json` |
| DK-9 sert kapatma / elektrik kesintisi | sonraki açılışta kurtarır, veri kaybı yok | ayrı kümede `immediate` 322/323 ve `kill` 640/640 onaylı satır; ANA kümede `immediate` 358/358 (kurtarma 2,1 sn), `kill` 640/640 (1,4 sn); `amcheck` 1 132 ilişki temiz; PostgREST kendiliğinden yeniden bağlandı. Sanal makinede güncelleme sonrası 4 sürecin zorla öldürülmesinden sonra açılış 3,5 sn ve panel (altı senaryoda üç kez). Windows oturum kapatma senaryosu AYRICA ölçülmedi | **GEÇTİ** (oturum kapatma ürün aşamasında) | README D4b-B; `olcum/d4-cokme.json`, `d4-cokme-ana.json` |
| DK-10 Defender + SAC (zorlayıcı) + SmartScreen; DLL engeli; MOTW | davranış kayda geçer; imzalanacak dosya listesi çıkar | Defender tehdit/olay 0 (altı senaryo). SmartScreen: "web'den geldi" işaretli kurucuda uyarı çıktı (pencere `Window Dialog`), klavyeyle "Yine de çalıştır" ile geçildi, olay günlüğüne yazılmadı. SAC: 2 → 1 + yeniden başlatma, Windows `On` okudu; imzasız + MOTW'lu kurucu ENGELLENMEDİ (`engelGoruldu` false, kurulum tamam, CodeIntegrity'de engel olayı yok, yalnız ilke etkinleştirme 3116/3099/3084). Güncelleme indirmesi MOTW taşımıyor (`motwVar` false). Yüklenen DLL'ler için engel görülmedi. İmzalanacak dosya listesi §3.5'te | **KAYDA GEÇTİ — ÇEKİNCE** (SAC davranışının nedeni ölçülmedi) | README D5b; `olcum/d5b-sac.json`, `d5b-motw.json` |
| DK-11 açılış, bellek, kurulum boyutu | öneri: açılış < 15 sn, RAM < 1,2 GB | Sanal makine (8 GB): ikinci açılış uygulama içi 1,8–2,2 sn; ilk açılış 39–50 sn (initdb 4–10 sn + 267 migration 28–33 sn + PostgREST 2–3 sn); bellek ilk 612–648 MB, ikinci 657–683 MB (Electron ≈ 340–380 + PostgreSQL ≈ 230–260 + PostgREST ≈ 45); kurulum 527 MB / 1 799 dosya; kurucu 155,4 MB. Ana makine: ilk 32,7 sn, ikinci 1,4 sn | **GEÇTİ** (ilk açılış istisnası: tek seferlik, ilerleme ekranı gerekir) | README D5b, D5a-B; `olcum/d5b-*.json`, `olcum/d5-uygulama.json` |
| DK-12 PGlite karşılaştırması | Mimari 2 canlı kalır mı | PGlite 0.5.15 (= PostgreSQL 18.6, 32 bit WASM): 267/267 migration 1,3 sn, tohum 120 ms, parite ad ad eşit, RLS 6/6 eşit, pgTAP 7 135 / 7 140 (3 iddia fark: harmanlama `C` → Türkçe `I/ı` sıralaması farklı), soğuk açılış 1,1 sn, tek süreç RSS 353–373 MB. ÖLÇÜLMEDİ: PostgREST + PGlite (TCP dinlemez) | **CANLI, YEDEK YOL** (Türkçe sıralama ve TCP eksiği yüzünden birincil değil) | README D4c; `olcum/d4-pglite.json` |
| DK-13 tarayıcı ilkelleri köprüsü | yazdırma, indirme, kaydedilmemiş değişiklik, Sahne Modu doğru | 12/12 bayrak: `app://` şeması, localStorage, fetch, `document.title`, `printToPDF` A4 (595,9 × 842,9 pt; varsayılan Letter), `will-download` kayıt penceresi, dış bağlantı/yönlendirme, `safeStorage`, `visibilitychange`, `will-prevent-unload` (Türkçe onay) | **GEÇTİ** (ilkel düzeyinde; 13 yazdırma ekranı tek tek ürün aşamasında) | README D2-B, D4b-A; `olcum/d2-kopruler.json` |
| DK-14 Microsoft Store yolu | yol açılır ya da kapanır | KOŞULMADI: K-YW-6 (herkese açık GitHub deposundan dağıtım) Mağaza'yı seçmedi. DK-10 çekincesi Mağaza'yı (Microsoft imzalar) yeniden gündeme getirebilir | **KOŞULMADI** | — |

---

## 3. Ayrıntılı bulgular

### 3.1 Veritabanı katmanı (DK-1, DK-2)

- Supabase'in yerel taklidi (roller, `auth`/`storage`/`realtime` şemaları ve nesne ACL'leri, `pg_cron` saf SQL taklidi, pgcrypto `extensions` şemasında, pgTAP) 267 migration'ı ve tohumu değiştirmeden koşturdu; dev kataloğuyla fark 0. Bu, iş kurallarının yaşadığı SQL katmanının yerelde birebir çalıştığının kanıtıdır.
- pgTAP 7 138 / 7 140: kalan 2 iddia tohumdaki sabit vade tarihinden (`2026-11-05`) düşer; bu web ürününün CI'ında da kırmızıdır ve K-YW-24 kartı (göreli tarih) ile kapanır.
- Türkçe sıralama: gömülü ICU 78 ile dev (ICU 77) aynı sırayı verdi. Üretim (Supabase prod) yerel ayarı ölçülmedi; K-YW-2 (veri göçü yok) ile gereksizleşti.
- Kırpma: theseus paketi 124,5 MB / 2 805 dosya → asgari 66,6 MB (%53,5; Python/Tcl, geliştirme başlıkları, istemci araçları kırpıldı); asgari paket `initdb`/`start`/sorgu/pgcrypto/pgTAP/`pg_dump`/`stop` ile doğrulandı.

### 3.2 API, Edge Function ve oturum (DK-3, DK-4, DK-5)

- PostgREST 16.5 127.0.0.1'de, `authenticator` rolü ve sabit yerel JWT gizli anahtarıyla; ağ geçidi (`arac/gecit.mjs`) Kong'un yerini aldı (apikey denetimi, `/rest/v1`, `/auth/v1/user`, `/functions/v1`, CORS). Gecikme bedeli ~0,3 ms. 54403 ağ geçidinde seyrek 502 görüldü, kök neden açık; canlı tutma kapatılınca Electron koşularında 0'a indi.
- Dört Edge Function Node 24'te kaynak değişmeden koştu (`Deno.serve` ve `Deno.env.get` kabuğu, `npm:` çözümleme kancası). Storage API taklidi yok: belge ve PDF akışları storage'a kadar doğru, orada 404 (ürün aşamasında yerel storage taklidi ya da dosya sistemi).
- Gerçek Vite build'i Electron'da panel ve 5 ekran; CORS iki yolla da çözüldü (ağ geçidinde CORS ve Electron `protocol.handle('http')` köprüsü).

### 3.3 Masaüstü köprüleri (DK-13)

12 köprü bayrağı yeşil. Ürün için not: Electron'da `beforeunload` onay penceresi çıkmaz, kapanış sessizce iptal olur; `will-prevent-unload` ile Türkçe onay gerekir (ölçüldü). `printToPDF` varsayılanı Letter; A4 açıkça verilir.

### 3.4 Kurulum, güncelleme, kaldırma (DK-6, DK-7, DK-8; D5b)

Altı senaryo, ikinci gerçek koşu (`94ea1f28`; süreler `olcum/d5b-<senaryo>.json`):

| Senaryo | Toplam | Kurulum | İlk açılış (uygulama içi) | İkinci | Güncelleme | Kaldırma | UAC |
|---|---|---|---|---|---|---|---|
| S1 temel (makine başına) | 323 sn | 36,2 sn | 47,8 sn (initdb 7,3 + migration 32,4 + PostgREST 2,5); 612 MB | 1,9 sn | 93,1 sn (indirme 11,1 sn; yeniden açılış 1,1 sn) | 22,3 sn | 3 (sol-enter, ilk denemede) |
| S2 motw (SmartScreen) | 352 sn | 69,2 sn (SmartScreen + UAC 2 deneme) | 48,3 sn; 626 MB | 2,2 sn | 91,4 sn | 21,7 sn | 3 |
| S3 yonetici (yükseltilmiş) | 191 sn | 36,3 sn | 45,9 sn; 620 MB | 1,8 sn | — | 20,4 sn | 2 |
| S4 uac-kapali | 201 sn | 26,7 sn (istemsiz) | 46,1 sn; 648 MB | 1,8 sn | — | 10,0 sn (klasör tamamen silindi) | 0 |
| S5 sac (SAC zorlayıcı, MOTW) | 191 sn | 32,2 sn | 39,2 sn; 623 MB | — | — | 20,3 sn | 2 |
| S6 kullanici-basina | 295 sn | 31,1 sn (istemsiz) | 50,4 sn (initdb 9,8 + migration 32,7); 630 MB | 1,8 sn | 82,4 sn (UAC yok; yeniden açılış 1,1 sn) | 10,1 sn (klasör silindi) | 0 |

Olgular:

- **Kurulum** (NSIS tek tık, imzasız): makine başına `C:\Program Files\IlkAdim` (1 799 dosya, 527 MB), kullanıcı başına `%LOCALAPPDATA%\Programs\ilk-adim-deneme` (klasör adı electron-builder'ın paket adından türer); iki kısayol ve kaldırıcı.
- **Güncelleme** (electron-updater, `generic` besleme): ayrımsal indirme (blockmap; 1. koşuda "784 KB (%1)" indirildi), makine başına kurulumda `elevate.exe` ile UAC, kurucu `--updated --force-run` ile çalışır ve uygulama kendiliğinden yeniden açılır (1,1 sn); veri korundu; sürüm 0.1.1. Kullanıcı başına kurulumda UAC yok. İndirilen dosya "web'den geldi" işareti taşımaz.
- **Kaldırma** (`/allusers /S` ya da `/currentuser /S`): kayıt 0, kısayol 0; yükseltilmiş kaldırıcı boş kurulum klasörü bırakır (çalışma dizini), UAC'siz koşularda klasör tamamen silinir; veri kökü kalır (`deleteAppDataOnUninstall` kapalı — istenen); updater önbelleği 311 MB kalır (bkz. §4).
- **UAC istemi:** Windows 11'de varsayılan düğme **Hayır**; Sol ok + Enter onaylar. SmartScreen "Yine de çalıştır" sonrası gelen istem "ayrıntılar açık" durumda gelir (iki koşuda tekrarlandı); onay Tab + Enter ister. Ertelenmiş (interim) istem, varsayılan terminal klasik konsola çevrilince iki koşuda da görülmedi.
- **Yönetici / UAC kapalı** (DK-8): PostgreSQL yükseltilmiş oturumda doğrudan başlamayı reddeder; uygulama `pg_ctl`/`initdb` yolunu kullandığından S3 ve S4'te panel açıldı.
- **Güvenlik duvarı:** hiçbir senaryoda istem ya da yeni kural yok (dinleme yalnız 127.0.0.1).
- **İlk koşu ile fark:** 1. koşuda (araç `aa738cf6`) güncelleme adımı her senaryoda aracın sürüm karşılaştırması yüzünden zaman aşımına düşüyordu, UAC "ayrıntılar açık" istemi 8 denemede yedek yola gidiyordu, OneDrive ilk oturum penceresi güncelleme kutusunu örtüyordu; D5b-3 (`a7f97e65`) yedi boşluğu araçta giderdi ve 2. koşuda altı senaryonun ölçümleri de tamamlandı (`sac` son satırsız, T9). Süre 667 → 323 sn (S1) ve 634 → 295 sn (S6) kısalması araç düzeltmesindendir, ürün değişmedi.

### 3.5 Güvenlik (DK-10) ve imzalanacak dosya listesi

Ölçülen davranış (sanal makine, Windows 11 26H2, Defender imza 1.437.1.0):

- **Defender:** tehdit 0, olay 0, engellenen dosya 0 (altı senaryo).
- **SmartScreen:** "web'den geldi" işaretli (ZoneId=3) kurucuda uyarı penceresi çıkar ("Daha fazla bilgi" → "Yine de çalıştır"); işaretsiz kopyada çıkmaz; SmartScreen olay günlüğüne yazmaz. Uyarıyı geçen tuş dizisi koşudan koşuya değişti (ilk odak sabit değil) — kullanıcı fareyle geçer, ürün sorunu değildir.
- **SAC (Akıllı Uygulama Denetimi):** temiz kurulum değerlendirme kipinde (kayıt 2). Kayıt 2 → 1 + yeniden başlatma sonrası Windows `SmartAppControlState` = `On` okudu (ikinci okumada, 8,6 sn). Bu kipte imzasız + MOTW'lu kurucu ENGELLENMEDİ: kurulum tamam, ilk açılış panel, CodeIntegrity günlüğünde yalnız önyükleme ilke etkinleştirme olayları (3116/3099/3084 — `VerifiedAndReputableDesktop`), engel olayı (3077/3033) yok, SmartScreen de görülmedi (SAC açıkken SmartScreen devre dışıdır). **Neden ölçülmedi.** Olası açıklamalar (ÇIKARIM, sınanmadı): kayıt değeriyle açılan SAC, temiz kurulumda değerlendirmeden geçip kendiliğinden "On" olan SAC ile aynı zorlamayı yapmıyor olabilir; ilke denetim (audit) kipinde etkinleşmiş olabilir (3099 olayının seçenek alanı okunmadı). Araştırma raporunun "SAC On ise imzasız sürüm hiç açılmaz" iddiası bu ölçümle ne doğrulandı ne çürütüldü.
- **DLL engeli:** yüklenen hiçbir DLL için engel görülmedi (PostgreSQL ve PostgREST tüm senaryolarda kalktı).
- **MOTW:** uygulama içi güncelleme indirmesi işaret taşımıyor (`motwVar` false; electron-updater kendi indirir).

İmzalanacak dosya listesi (paket `dist-kaynak` + Electron kökü; `.exe` ve `.dll` sayımı, 2026-11-11):

| Grup | Dosya | Not |
|---|---|---|
| `resources/kaynak/pg/bin` | 35 (12 exe + 23 dll) | `postgres.exe`, `initdb.exe`, `pg_ctl.exe`, `pg_dump.exe`, `pg_restore.exe`, `psql.exe`, `pg_amcheck.exe`, `pg_checksums.exe`, `pg_controldata.exe`, `pg_isready.exe`, `pg_resetwal.exe` + `libpq`, ICU 78 (5 dll), OpenSSL 3, libxml2/xslt, lz4, zstd, z, iconv, charset, ecpg, pgtypes, pkgconf, legacy; `vcruntime140.dll`, `vcruntime140_1.dll`, `msvcp140.dll` zaten Microsoft imzalı |
| `resources/kaynak/pg/lib` | 77 dll | PostgreSQL uzantı ve dil kitaplıkları (kırpılmış paket) |
| `resources/kaynak/postgrest` | 5 (1 exe + 4 dll) | `postgrest.exe`, `libpq`, `libssl-3-x64`, `libcrypto-3-x64`, `vcruntime140` (Microsoft imzalı) |
| Electron kökü | 7 (1 exe + 6 dll) | `IlkAdim.exe`, `IlkAdim_wer.dll`, `ffmpeg.dll`, `d3dcompiler_47.dll`, `dxcompiler.dll`, `vk_swiftshader.dll`, `vulkan-1.dll` |
| `resources` | 1 | `elevate.exe` (electron-updater yükseltme aracı) |
| Kurucu ve kaldırıcı | 2 + 1 | `IlkAdim-Kurulum-<sürüm>.exe` (makine başına 155 422 757 B) ya da `IlkAdim-Kurulum-KullaniciBasina-<sürüm>.exe` (155 415 079 B); NSIS'in ürettiği `Uninstall IlkAdim.exe` |

Toplam 125 çalıştırılabilir dosya + kurucu + kaldırıcı (kırpılmamış theseus paketinde 190'dı; kırpma 112'ye indirdi). Microsoft imzalı 4 VC++ DLL'i düşülünce 121. İmza alınırsa önce kurucu, `IlkAdim.exe`, `elevate.exe`, `postgres.exe`/`initdb.exe`/`pg_ctl.exe` ve `postgrest.exe` imzalanır; DLL'lerin imzalanıp imzalanmayacağı SAC kararına bağlıdır. electron-builder'ın hangi dosyaları kendiliğinden imzaladığı (varsayılanda yalnız `.exe`; DLL için ayrı seçenek) ürün aşamasında ölçülür.

### 3.6 Başarım (DK-11)

- **İlk açılış 39–50 sn** (sanal makine, 8 GB, 4 işlemci): `initdb` 4,2–9,8 sn, 267 migration 28–33 sn, PostgREST 2,2–2,8 sn, panel. Tek seferliktir; üründe (a) "ilk kurulum hazırlanıyor" ilerleme ekranı, (b) ya da tek "son durum" şema dosyasıyla migration süresinin kısaltılması (g-sentez §2.6 madde 7; ölçülmedi) seçenekleri vardır.
- **İkinci açılış 1,8–2,2 sn** (uygulama içi: PostgreSQL `pg_ctl start` + PostgREST + panel); ölçüm adımı süreç başlatma ve kapanışla 8–9 sn.
- **Bellek** 612–683 MB (WorkingSet toplamı; üst sınır). Geliştirme bilgisayarında 927–1 157 MB ölçülmüştü (yüklü oturum, ağ geçidi süreci dahil); sanal makine ölçümü ürüne daha yakındır.
- **Boyut:** kurulum 527 MB (Electron ≈ 200 MB, PostgreSQL kırpılmış ≈ 67 MB, web build + SQL + PostgREST + ICU); kurucu 155,4 MB; güncelleme indirmesi ayrımsal.

### 3.7 Dayanıklılık (DK-9)

Ayrı kümede ve gerçek ana kümede `immediate` (ani kapanış) ve `kill` (süreç öldürme) senaryolarında onaylı satır kaybı 0, kurtarma 1,4–2,1 sn, `amcheck` temiz; bayat `postmaster.pid` aşıldı; PostgREST kendiliğinden yeniden bağlandı. Sanal makinede güncelleme sonrası 4 sürecin zorla öldürülmesi (araç kısıtı, §6) ardından her seferinde panel açıldı. Ürün kuralı (araştırma F1 T07): düzgün kapanışta `pg_ctl stop -m fast`; `taskkill /f` ve `%TEMP%`'e parola dosyası kullanılmaz.

### 3.8 PGlite yedek yolu (DK-12)

PGlite SQL katmanında neredeyse birebir (267/267, parite, RLS, pgTAP 7 135 / 7 140) ve çok hızlı (migration 1,3 sn); ama harmanlama `C` (Türkçe `I/ı` sıralaması farklı; `pg_collation`'da `tr` yok), TCP dinlemez (PostgREST ile birlikte ölçülemedi), PostgreSQL 18 (dev 17), tek bağlantı. Sonuç: Mimari 2 canlı bir yedek yoldur; Mimari 1 Windows kapılarını geçtiği için birincil yol değişmez.

---

## 4. Çekinceler ve ölçülmeyenler

1. **SAC davranışı (DK-10):** yukarıda. Kapatılması için okul bilgisayarında ölçüm gerekir (g-sentez §7.3 olgu listesi: SAC durumu). Okul bilgisayarı SAC "Kapalı" ya da "Değerlendirme" kipindeyse imzasız dağıtım çalışır (ölçüldü); "On" ise davranış belirsizdir.
2. **Windows 10 ölçülmedi** (K-YW-10). DK-6 ve DK-11 yalnız Windows 11 26H2 için geçerlidir.
3. **Windows oturum kapatma / kapanış sırasında kapanma** (DK-9'un üçüncü maddesi) ölçülmedi; `immediate` ve `kill` senaryoları ölçüldü.
4. **Storage:** yerel storage taklidi yok; belge yükleme, imzalı görüntüleme ve PDF akışları storage çağrısına dek doğrulandı. Ürün tasarımı belge dosyalarının yerini (dosya sistemi + veritabanı kaydı) belirlemelidir.
5. **Realtime:** yerelde yok; uygulamanın realtime denemeleri 404 alır ve çalışmayı bozmaz (ürün tasarımı: realtime kaldırılır).
6. **Tek "son durum" şema dosyası** (267 migration yerine) ölçülmedi; ilk açılış süresini kısaltma adayıdır.
7. **Üretim yerel ayarı** ölçülmedi; K-YW-2 ile gereksiz.
8. **`postgrest.exe` ve PostgreSQL ikililerinin imzasızlığı** değişmedi (theseus, PostgREST); imza kararı bunları da kapsar.
9. **Deneme kodu üretim kalitesinde değildir** (K-YW-19: atılabilir); ölçümler mimariyi doğrular, kodu değil.

---

## 5. Ürün tasarımına girecek olgular ve istenen kararlar

Ölçümden türeyen, tasarım belgesine aynen girecek olgular:

- Yollar: program makine başına `C:\Program Files\IlkAdim` ya da kullanıcı başına `%LOCALAPPDATA%\Programs\<paket adı>`; veri kökü her durumda ASCII `C:\ProgramData\IlkAdim` (K-YW-20); `initdb` Türkçe yolda düşer.
- VC++ çalışma zamanı uygulamayla taşınır: `vcruntime140.dll`, `vcruntime140_1.dll`, `msvcp140.dll` PostgreSQL `bin` yanında, `vcruntime140.dll` PostgREST yanında (K-YW-37/39; kaynak Visual Studio Build Tools Redist 14.51, lisanslı dağıtım dosyaları).
- PostgreSQL `pg_ctl`/`initdb` ile başlatılır (yükseltilmiş oturum ve UAC kapalı durumda çalışır); yalnız 127.0.0.1 dinler; düzgün kapanış `pg_ctl stop -m fast`.
- Güncelleme: electron-updater `generic` besleme, ayrımsal indirme, kurulum sonrası kendiliğinden yeniden açılış (ürün davranışı olarak kabul; K-YW-41).
- Kaldırma veri kökünü bırakır (istenen); updater önbelleği üründe temizlenir.
- İlk açılış ekranı: ilerleme göstergesi (39–50 sn).
- Electron: `will-prevent-unload` Türkçe onay, `printToPDF` A4, `will-download` kayıt penceresi, `app://` şeması `standard` + `secure`.

Kararlar (K-YW numarası önerisi; cevap tasarım belgesinden önce gerekir):

| # | Soru | Seçenekler | Öneri |
|---|---|---|---|
| K-YW-43 | Kurulum türü | (a) kullanıcı başına (UAC yok, sessiz güncelleme; ikili kullanıcı profilinde) · (b) makine başına (üç UAC istemi; `Program Files`) | **(a)** — DK-6 eşiğini "izin istemez" dalıyla karşılar; okul bilgisayarında tek Windows hesabı varsa fark yok |
| K-YW-7′ | İmza (K-YW-7 yeniden) | (a) imzasız, okul bilgisayarında SAC durumu ölçülüp karar · (b) kod imzalama sertifikası (Certum ≈ €209 / SSL.com ≈ $180, Türkiye'den başvuru 🔒) · (c) Microsoft Store (DK-14 koşulur) | **(a)** şimdilik; SAC "On" ölçülürse (b) ya da (c) |
| K-YW-44 | Deneme klasörünün akıbeti (K-YW-19) | (a) silinir, ürün sıfırdan · (b) Y6 temeli: taklit SQL katmanı (`taklit/*.sql`), `pg-ortak`, paketleme (`paket-hazirla.mjs`), EF kabuğu, sanal makine araçları ürün deposuna taşınır; Electron uygulama iskeleti yeniden yazılır | **(b)** — ölçülmüş parçalar korunur, uygulama kodu ürün kalitesinde yeniden yazılır |
| K-YW-45 | İlk açılış süresi | (a) ilerleme ekranı ile 267 migration · (b) tek "son durum" şema dosyası (ölçüm gerekir) | **(a)** ilk sürümde; (b) sonraki sürüm adayı |
| K-17 / K-18 / K-12 | Açık sentez kararları (şifreleme biçimi, web dönemi belgeleri, internet gerektiren özellikler) | g-sentez §7.1 | Tasarım belgesinden önce |

Okul bilgisayarından öğrenilecek olgular (g-sentez §7.3; 🔒 kullanıcı): Windows sürümü (11 Home/Pro), hesap türü (Microsoft/yerel), kullanıcı adı, BitLocker, **SAC durumu** (Windows Güvenliği → Uygulama ve tarayıcı denetimi → Akıllı Uygulama Denetimi), S modu, tek hesap mı, RAM/disk, drand erişimi.

---

## 6. Araç notları, kalıntılar ve deneme ortamı

- **T8 (düşük):** güncelleme sonrası yeniden açılan uygulamanın nazik kapatılması PowerShell Direct oturumundan işlemez (`CloseMainWindow` pencereyi görmez) → araç 30 sn bekleyip 4 süreci zorla sonlandırır; ölçümü bozmadı (sonrası panel, veri korundu). Sonraki iş: etkileşimli oturumdan Alt+F4 ya da zorlamasız `taskkill`.
- **T9 (süreç, orta):** altı senaryoyu arka arkaya koşan Fable koşucusu Claude oturumuyla ölür; 2. koşuda `sac` senaryosu ölçümlerini bitirdikten sonra `temiz`e dönemedi, sanal makine 7,7 saat açık kaldı, elle geri alındı. Uzun koşular için oturumdan bağımsız başlatma ya da senaryo sonrası geri alma garantisi gerekir (ana makine kuralı gereği kullanıcı kararı).
- **Sanal makine:** `IlkAdimDeneme` `Off`, tek kontrol noktası `temiz`, DVD 1 (Windows ISO); ana makinede kalıcı yan etki yalnız vTPM için `UntrustedGuardian` + yerel sertifika deposu (silinmez). Deneme bittiğinde sanal makine ve ISO klasörü kullanıcı kararıyla silinir (`arac/vm/vm-sil.ps1 -Onay`; `-WhatIf` sınandı).
- **Ana makine:** deneme süreçleri kapalı, kurulum/updater klasörleri yok, portlar (54401–54403, 54480, 54481, 54490) kapalı; Supabase yerel yığını ve `apps/web` dokunulmadı.
- **Ölçüm kayıtları:** `spike/yerel-windows/olcum/*.json` (depoda), kareler ve günlükler `spike/yerel-windows/veri/vm/` (gitignore; 2. koşu 98 kare), 1. koşu kalıntıları `veri/vm/ekran/d5b-kosu1/`, `veri/vm/d5b-kosu1/`, `veri/vm/kosu1-gunlukler/`.
- **Maliyet (kayıtlı olanlar):** D1 0,95 M jeton / 81 dk; D2 1,5 M / 89 dk; D3 1,36 M / 70 dk; D4a 2,0 M / 98 dk; D4b 2,06 M / 111 dk; D4c 1,47 M / 94 dk; D5a-A′ 1,24 M / 81 dk; D5a README kartı 1,32 M / 70 dk; D5b-0 117 dk; D5b-1 98 dk; D5b-2 82 dk; D5b-3 104 dk; gerçek sanal makine koşuları toplam ≈ 2 sa 20 dk (kurulum 10 dk + 1. koşu 39 dk + 2. koşu 26 dk + tanı koşuları).

---

## 7. Sonraki adımlar (sırayla)

1. D5b-4 belge kartının (README sonuç kartı) kabulü ve commit'i; bu rapor ile birlikte `dev`'de yerel commit (push aşama kapanışında).
2. K-YW-24 kartı: `supabase/seed.sql` sabit vade → göreli tarih (pgTAP 2 iddia yeşil; web CI'sı da düzelir).
3. K-YW-28 kartı: `supabase/functions/_shared/pdf-yazici.ts` imza satırı ve bayat yorum.
4. §5 kararları (K-YW-43/44/45, K-YW-7′, K-17/K-18/K-12) ve okul bilgisayarı olguları.
5. Tasarım belgesi `docs/superpowers/specs/2026-11-08-yerel-windows-gecisi-design.md` + builder check → writing-plans → fable-opus-sonnet (Y0: canlı site ve bulut kapatma K-YW-14 ile başlar).
