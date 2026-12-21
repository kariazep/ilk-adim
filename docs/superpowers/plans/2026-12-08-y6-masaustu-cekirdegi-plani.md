# Y6 — Masaüstü çekirdeği: aşama planı

> **Yürütme:** CLAUDE.md "Çalışma düzeni" (2026-11-17). Takım lideri (Fable 5.2) plan, kart ve denetimi yazar; kodu yalnız
> `start_session` ile açılan Opus 5.5 işçi oturumları yazar (koşu başına en fazla 4 çakışmayan paket). Agent aracı ve iş
> akışı kullanılmaz. Bu belge AŞAMA düzeyindedir: koşu listesi, sıra, kapsam, kabul kapıları, paket onayları, silme listesi
> ve karar noktaları. Her koşunun PAKET KARTI (dosya listesi + arayüz imzaları + komut düzeyinde kabul ölçütü) o koşu
> başlarken yazılır, `docs/superpowers/plans/y6-kartlar/` altında kalıcı tutulur ve ayrıca onaya sunulur (K-Y4-4 emsali).
> **DURUM: ONAYLI 2026-12-08 — kullanıcı "Onaylıyorum": plan geneli + K-Y6-1 (a) yalnız Y6'nın kullandığı paketler ·
> K-Y6-2 (a) parola en az 8 karakter, başka kural yok · K-Y6-3 (a) boşta kilit varsayılan 10 dakika, Ayarlar'dan
> 5 / 10 / 15 / 30 — hepsi önerilen seçenek; lider kararları K-Y6-4 … K-Y6-13 itirazsız geçti. Bu kararlar bağlayıcıdır.**

**Goal:** Bugün tarayıcıda Docker'lı Supabase yığınına karşı çalışan uygulama, Windows'ta kendi penceresinde, kendi
gömülü veritabanıyla açılır: Electron kabuğu PostgreSQL 17 ve PostgREST'i kendisi başlatır ve kapatır, ilk açılışta
veritabanını kurar ve okulu tanımlatır, açılışta parola sorar, disk şifrelemesi kapalıysa sağlık ekranlarını kilitler.

**Architecture:** Mimari 1 "aynı motor, masaüstü gövde" (tasarım §6). SQL iş kuralları, RLS ve pgTAP değişmez; değişen
onları çalıştıran gövdedir. Sıra içeriden dışarıya gider: **önce ölç** (disk şifrelemesi okuma yolu) → paketler ve
iskelet → Electron'dan bağımsız veritabanı çekirdeği (taklit katmanı, süreç denetçisi, göç koşucusu, gömülü pgTAP) →
Electron ana süreci ve köprüler → ağ geçidi ve arayüz dikişi (ilk kez "panel pencerede açılır") → ilk açılış → kilit →
disk şifrelemesi kilidi → kurulabilir paket ve sanal makine kabul turu. Deneme klasörü (`spike/yerel-windows`) temeldir
(K-YW-44): ölçülmüş araçlar taşınır ve ürün kalitesine getirilir, uygulama iskeleti yeniden yazılır. **Tarayıcı kipi
(vite + Docker yığını) Y7 sonuna dek çalışmaya devam eder** (tasarım §11); masaüstü kipi onun yanına eklenir.

**Tech Stack:** Electron 45 (Chrome 156, Node 24) · electron-builder 26 (`v26` etiketi) · theseus PostgreSQL 17.12.0
(K-Y6-14, Y6-1; plan yazılırken 17.11.1'di; kırpılmış) · PostgREST 16.5 · pgTAP 1.3.3 (yalnız test) · TypeScript 6 + vitest 5 + ESLint 10 (web ile aynı sürümler) ·
Playwright `_electron` · Node `crypto` (scrypt) · Electron `safeStorage` (DPAPI, async) · React 19 + Tailwind v4
(ilk açılış ve kilit ekranları; `frontend-design` devrede) · Hyper-V sanal makinesi `IlkAdimDeneme` (kabul turu).

**Spec:** `docs/superpowers/specs/2026-11-08-yerel-windows-gecisi-design.md` §3 (K-YW-3, 13, 20, 43, 44, 45, 48, 54), §4
(teknik ve Windows kısıtları), §6 madde 1–5, 9, 10, 14 + "Deneme → ürün taşıma", §8, §9 madde 2–3, §14 Y6 satırı ·
yol haritası `docs/superpowers/plans/2026-11-11-yerel-windows-gecisi-ana-yol-haritasi.md` §2 Y6 + Y5 kapanış notu ("Y6
planı girdileri") + Review Focus 3 ve 4 · deneme raporu `docs/superpowers/specs/2026-11-11-yerel-windows-deneme-raporu.md`
(DK-1 … DK-13, T8, T9) · deneme klasörü `spike/yerel-windows/` (README'si ölçüm kaydıdır).

## Global Constraints

- **Anti-hedefler (tasarım §2) bağlayıcı:** iş kuralı arayüzde ya da Node tarafında yeniden yazılmaz · veritabanı ve API
  yalnız `127.0.0.1` dinler · sağlık verisi şifresiz diskte "uyarıyla" açık kalmaz · kullanıcı verisi kaybolmaz.
- **Yollar (K-YW-20):** veri kökü `C:\ProgramData\IlkAdim` (ASCII); `initdb` veri kökündeki ASCII `share` kopyasıyla
  (`-L`) koşar; `%APPDATA%` / `%LOCALAPPDATA%` altına veritabanı konmaz; program klasörü Türkçe karakter içerebilir.
- **Geliştirme kopyası ürüne dokunmaz (tasarım §4 Windows):** paketlenmemiş çalıştırma ve her test `ILKADIM_VERI`
  ortam değişkeniyle verilen ayrı kökte ve ayrı portlarda koşar; değişken yoksa başlamayı REDDEDER. Ürün portları
  PostgreSQL 54480, PostgREST 54481 (doluysa boş port seçilir). Docker yığını ile aynı anda çalışabilir.
- **Süreç kuralları (tasarım §4):** PostgreSQL `initdb` / `pg_ctl` ile başlar; düzgün kapanış `pg_ctl stop -m fast`;
  `taskkill /f` ve `%TEMP%` parola dosyası KULLANILMAZ. Electron komutlarında `ELECTRON_RUN_AS_NODE` temizlenir (hafıza
  `electron-run-as-node-tuzagi`); psql'e SQL yalnız standart girdiden verilir (hafıza `windows-acp-turkce-yol-tuzaklari`).
- **Çift kip:** her koşuda tarayıcı kipinin kapıları da yeşil kalır — `apps/web` içinde `tsc --noEmit`, tam vitest
  (398 dosya / 7 202 test), `npm run lint`, `npm run build` + `check:bundle` + `check:headers`; `apps/web` kaynağı
  değişen koşuda ilgili e2e. `hooks/use-session.tsx`, `routes/guards.tsx`, `hooks/use-organization.tsx` hedefi: değişmez
  (DK-5); değişmesi gerekiyorsa kartta gerekçesiyle yazılır.
- **Veritabanı:** migration BEKLENMİYOR (parola, kilit ayarı ve sırlar veritabanı dışında tutulur). Gerekirse damga
  `20261212100000`'den büyük, başta geri alma yorumu, fonksiyon yaratıyorsa G40 üçlü revoke. Duman dosyasındaki sayım
  kilidi (rol kapısı taşımayan 7 politika, kapısız 17 işlev — K-Y5-14) yeni nesneyle değişir; değişirse kartta gerekçeli.
- **Tek yönetici (K-Y5-7):** ilk açılış sihirbazı tek okul satırı + tek `owner` üyeliği yaratır; `admin` üyeliği yaratan
  yol yazılmaz. Arayüzde rol ya da izin soran kod yazılmaz (`rol-kalinti-bekcisi`).
- **Tasarım sistemi (teknik-mimari §9):** yeni ekranlar yalnız `components/ui/` ile; ham hex, rastgele ölçü, `dark:`
  öneki yok; üç durum (yükleniyor / boş / hata) + sağlık ekranlarında "kilitli"; arayüz metni i18n anahtarıyla — Electron
  ana sürecinin iletişim kutuları da ana süreç mesaj dosyasından okur (sabit metin yok). UI paketlerinde `frontend-design`.
- **Bağımlılıklar:** `apps/web` paketleri dondurulmuş kalır (K-YW-12). Yeni paketler yalnız aşağıdaki onay tablosundan,
  yalnız Y6-1'de (bağımlılık koşusu, K-G116-6: tek paket, o sırada başka oturum koşmaz). Tablo dışı paket = yeniden onay.
- **Gizli değerler** (veritabanı parolası, JWT gizlisi, apikey, uygulama parolası, kurtarma anahtarı) hiçbir çıktıya,
  günlüğe, ölçüm dosyasına ve teste yazılmaz; testler kendi ürettikleri atılabilir değerleri kullanır.
- **Gerçek okul verisi bu aşamada HİÇBİR yerde açılmaz** (K-YW-51); bütün ölçümler tohum ve test verisiyledir.
- **Sanal makine:** durumu değiştiren koşular liderin adımıdır; her senaryodan sonra `temiz` kontrol noktasına dönüş
  koşucunun kendi garantisidir (T9); uzun koşu Claude oturumundan bağımsız başlatılır.
- Yoruma satır numarası yazılmaz (G107); işçi kuralları CLAUDE.md "İşçi alt oturum" maddesidir; silinecek dosyalar
  kartta birebir listelenir (silme onayı = kart onayı).
- **Lider kabulü her koşuda:** `git diff --name-only` ↔ kart listesi · `apps/desktop` içinde `tsc --noEmit`, vitest,
  lint · yukarıdaki tarayıcı kapıları · kartın masaüstü ölçütleri (gömülü pgTAP, Electron e2e) · koşu sonunda
  `graphify update .`.

## Ölçülen olgular (2026-12-08, HEAD `15db6817`)

| Olgu | Değer | Kanıt |
|---|---|---|
| Lider oturumu | model `claude-fable-5-2`, efor `high` | `get_session` |
| Tabanlar (Y5 sonu) | vitest 398 / 7 202 · pgTAP 116 dosya / 4 952 iddia · e2e 30 spec 57 / 57 · tablo 72 · politika 103 (+ storage 13) · public işlev 178 · zamanlanmış iş 6 · sunucu programı 16 · migration 291 | Y5 kapanış kaydı; migration ve program sayısı `ls` |
| Ürün deposunda masaüstü kodu | YOK (`apps/` altında yalnız `web`; kökte `package.json` yok) | `ls` |
| Deneme klasörü | git'te 97 dosya; `arac/*.mjs` 23 dosya ≈ 11 400 satır, `uygulama/*.mjs` 8 dosya ≈ 1 500 satır, `electron/uygulama.mjs` 752 satır, `taklit/*.sql` 6 dosya ≈ 4 800 satır, `arac/vm/` 13 dosya | `git ls-files`, `wc -l` |
| Deneme paketli uygulamasında sunucu programları | ÇALIŞMIYORDU: ince ağ geçidi `/functions/v1`, `/storage/v1`, `/realtime/v1` için 404 döner; Node kabuğu yalnız araç olarak (düz Node 24) ölçüldü | `uygulama/gecit-ince.mjs` başlık yorumu |
| Deneme derlemesinde API adresi | Vite derlemesine GÖMÜLÜ (`http://127.0.0.1:54403`) — port doluysa değiştirilemez | `uygulama/yollar.mjs` |
| Arayüzün Supabase yüzeyi (`apps/web/src`) | `functions.invoke` 13 dosya / 70 satır, 14 program adı · `supabase.storage` 10 dosya / 15 satır · `supabase.auth.*` 4 dosya / 11 satır (`getSession`, `getUser`, `onAuthStateChange`, `signInWithPassword`, `signOut`, `updateUser`) · realtime (`.channel(`) **0** | `grep -rE` |
| Arayüzün tarayıcı ilkelleri | `window.print(` 8 dosya / 13 satır · `window.open(` 15 / 16 · `beforeunload` 4 / 8 · `localStorage` 19 / 47 · `navigator.clipboard` 1 | `grep -rE` |
| Ortam okuması | `lib/supabase.ts` `VITE_SUPABASE_URL` ve `VITE_SUPABASE_ANON_KEY` yoksa hata fırlatır; başka `VITE_` değişkeni yok | dosya |
| "Kilitli" çeşidi | bileşen hazır (`components/ui/unauthorized-state.tsx` `tur="kilitli"`); hiçbir ekrana bağlı değil (kullanan yalnız vitrin) | `grep -rl UnauthorizedState` |
| Sağlık kilidi adayları (ön sayım; kesin envanter Y6-7 kartında) | sağlık profili anan 14, ilaç anan 19, alerji anan 13, özel durum anan 4 kaynak dosya | `grep -rliE` |
| Sunucu programlarının dış ithalleri | yalnız üç paket: `@supabase/supabase-js@2.118.0` (20), `pdf-lib@^1.17.1` (3), `@pdf-lib/fontkit@^1.1.1` (1) | `grep "from 'npm:"` |
| drand | sunucuda `_shared/beacon.ts`, ortak pakette `lottery-beacon.ts` zaten var; `drand-client` paketi kullanılmıyor | `grep -rl drand` |
| npm sürümleri | `electron` son 45.6.1 (denemede ölçülen 45.2.3 de duruyor) · `electron-builder` `v26` etiketi 26.18.1 (`latest` 26.18.0, `next` 27 alfa) · `electron-updater` `v26` 6.8.12 · `@electron/fuses` 2.1.3 · `pdf-lib` 1.17.1 · `@pdf-lib/fontkit` 1.1.1 | `npm view` |
| İkililer | theseus PostgreSQL 17.11.1 ve PostgREST 16.5, SHA-256 özetleriyle `spike/yerel-windows/arac/surumler.json`da; indirilmiş kopyalar `spike/yerel-windows/.bin/` (git dışı) | dosya, `ls` |
| Y6-1'de kurulanlar (2026-12-08, `apps/desktop`) | on iki doğrudan paket, hepsi tam sürüm: `electron` 45.6.1 (Chrome 156.0.8078.129, Node 24.23.0) · `electron-builder` 26.18.1 · `@supabase/supabase-js` 2.118.0 · `pdf-lib` 1.17.1 · `@pdf-lib/fontkit` 1.1.1 · `typescript` 6.0.3 · `vitest` 5.0.5 · `eslint` 10.13.0 · `@eslint/js` 10.0.1 · `typescript-eslint` 8.72.1 · `@types/node` 24.19.2 · `@playwright/test` 1.64.1. Kilit dosyasında 437 paket girdisi (51'i isteğe bağlı); geçişli gelenler arasında `vite` 8.4.2 (`vitest` altında) ve `@electron/fuses` 1.8.0 (`app-builder-lib` altında) var. İkililer `apps/desktop/arac/surumler.json`da: theseus PostgreSQL 17.12.0 (49 403 508 bayt) ve PostgREST 16.5 (15 077 008 bayt); kopyalar `apps/desktop/.bin/` (git dışı). Electron arşivi 158 652 403 bayt, açılmış klasör 358 MB (`du -sm`); `.bin` toplam 457 MB. `npm audit` 19 bulgu (18 orta, 1 yüksek — geçişli `tar` 7.5.24, `electron-builder` zinciri; düzeltme Y7 bağımlılık koşusunda değerlendirilir). npm 11 `electron-winstaller` 5.4.0'ın kurulum betiğini çalıştırmadı (izin listesinde yok; Y6-8 kurucu koşusunun girdisi) | `npm ci`, `npm ls`, `npm run indir`, `npm audit --json`, `du -sm` (lider ölçtü) |
| Y6-2'de ölçülenler (2026-12-08, `apps/desktop`, ürün ikilisi 17.12) | 291 / 291 migration hatasız, tam göç testi 30,6 sn (tek başına) · parite gömülü ↔ Docker: tablolar 72, işlevler 178 (gövde farkı 0), politikalar 116, tetikleyiciler 81, zamanlanmış işler 6, varsayılan haklar 6, şema hakları 4, RLS 3, nesne hakları 84 — dokuz kümede fark 0 · bilinen farklar: üç uzantı yalnız Docker'da (`pg_stat_statements`, `supabase_vault`, `uuid-ossp`), 22 ayarın 8'i (`cron.database_name`, `extra_float_digits`, dört `lc_*`, `shared_preload_libraries`, `wal_level`), ICU sürümü 153.121 / 153.144 (yerel ayar ve iki sıralama eşit) · gömülü pgTAP 116 dosya / 4 952 iddia, başarısız 0, 45 – 46 sn · taklit üreticisi: `03` 287 ifade kalır / 14 atılır, `03b` 50 / 0 · PostgREST üzerinden okuma ve RPC 200, belirteçsiz 401 + `42501` · Docker'a yazılmadı (`291\|0\|1` önce = sonra) | `goc-tam.test.ts`, `arac/parite.ts`, `arac/pgtap-kos.ts`, `arac/taklit-uret.ts --denetle`, `api-duman.test.ts` (lider ölçtü) |
| Y6-3'te ölçülenler (2026-12-08, `apps/desktop`, Electron 45.6.1) | Arayüz `app://ilkadim/` altında açılır; denemedeki 12 köprü bayrağının 11'i gerçek giriş ekranında ürün testiyle ölçüldü (e2e 31 / 31) · **Y6-4'e devredenler:** "fetch" bayrağının olumlu yarısı (API'ye istek + CORS; içerik güvenlik kuralının ve oturum süzgecinin API kökeni listesi Y6-3'te BOŞ, Y6-4 ağ geçidinin kökenini verir) · K1: köprülerin gerçek veri ekranlarındaki turu · ikinci örneğin veri kökündeki Electron klasörüne yazıp yazmadığı (ölçülmedi) · sayfadan açılan ikinci pencere açan pencereyle birlikte kapanır (`outlivesOpener` kapalı; karar gerçek ekran turunda) · `surec-postgres` "bayat postmaster.pid (ölü süreç numarası)" testi paralel koşuda bir kez düştü (süreç numarasının yeniden verilmesi; test sağlamlaştırılacak) · **Y6-4 için bağlayıcı:** sigorta `runAsNode` KAPALI — sunucu programlarının kabuğu `ELECTRON_RUN_AS_NODE` ile çocuk süreç olarak başlatılamaz · **Y7'ye devredenler:** `visibility` bayrağı (Sahne Modu penceresiyle; küçültülmüş pencere Playwright altında `visible` bildirir) · K2: dosya saklama adresleri (`http://127.0.0.1…`) bugün engellenir · ekranların `pdfKaydet` köprüsüne bağlanması (köprü yazıldı ve sınandı, hiçbir ekrandan çağrılmıyor) · **Y6-8'e devreden:** paket çıktısında `default_app.asar` kalıyor (389 MB klasör; temizlik kurucu paketinde) · sigortalar gerçek `--dir` çıktısında okundu: yedisi onaylı değerde; paketli program bu makinede ÇALIŞTIRILMADI | `kabuk.spec.ts`, `kopruler.spec.ts`, `electron-fuses read` (lider ölçtü); kart "Koşu kaydı" |
| Y6-4'te ölçülenler (2026-12-10, `apps/desktop`) | Panel uygulama penceresinde gerçek veriyle açılıyor (tohumlu geliştirme kökü; masaüstü e2e 46 / 46, K-Y6-10 turu 29 ayrık adres — menüdeki 21 öğe Yardım Merkezi'ni ve Ayarlar kökünü içeriyor, 8 ayar sayfasıyla 29) · **G2:** 16 sunucu programı derleme anında JavaScript'e çevriliyor (`dist/ef`) ve ANA SÜREÇTE çalışıyor; `supabase/functions` değişmedi · **G4:** sırların üretimi ve saklanması (`<veriKoku>\sirlar.bin`, `safeStorage`) Y6-4'e çekildi; **Y6-5 P1'de kalanlar:** veri kökü izinleri (`icacls`), JWT gizlisinin veritabanı ayarından kaldırılması, `initdb` parola dosyasının yeri, "sırlar hiçbir dosyada düz metin değil" taraması · **G5:** şifreleme anahtarı `Local State` dosyasına gecikmeyle yazılıyor; anahtar diskte görülmeden kurulum başlamıyor, kurulmuş kökte çözülemeyen sır veriyi silmiyor (çıkış kodu 5) · **G9:** "Çıkış yap" ve parola değiştirme çalışmaz hâlde (Y6-6 P3) · **G11:** programlara yalnız üç değişken veriliyor; dışa giden istek (kura rastgelelik kaynağı) ölçülmedi (Y7) · kapanış ≈ 0,25 sn, süreç kalmıyor; ana süreç öldürülünce PostgreSQL yetim kalıyor, PostgREST ana süreçle ölüyor, sonraki açılış yetimi topluyor · ikinci örnek veri köküne dosya eklemiyor (Y6-3 devri kapandı) · oturumsuz okuma yetki hatası veriyor (`42501`) · **Devredenler:** bağlantıyla açılan ikinci pencere ana pencere kapanınca AÇIK kalıyor (G15 varsayımı tutmadı; Y7 kura kartı) · gerçek "yeni sekmede aç" bağlantısı ve dosya saklama istisnaları dosya / kura verisiyle ölçülmedi (Y7) · 16 programın beşi (`manage-child`, `manage-fees`, `create-organization`, `lottery-report`, `lottery-verify`) oturumu kendisi doğrulamıyor, yetki veritabanı çağrılarına kalıyor (Y7 sunucu programı koşusunun girdisi; sızıntı ölçülmedi) · ağ geçidinin 60 sn zaman aşımı testsiz · `dist/ef`in paketli programda yüklenmesi ve Windows oturumu kapanırken durdurma ölçülmedi (Y6-8 sanal makine turu) · ilk açılışta ≈ 30 – 45 sn pencere yok (Y6-5 P2 ilerleme ekranı) | `arka-uc.test.ts`, `panel.spec.ts`, `yasam-dongusu.spec.ts`, `electron-fuses read` (lider ölçtü); kart "Koşu kaydı" |
| Y6-5'te ölçülenler (2026-12-10, `apps/desktop` + `apps/web`) | Boş veri kökünden ilk açılış uçtan uca çalışıyor: pencere arka uçtan ÖNCE kapı sayfasıyla (`app://ilkadim/acilis.html`) açılıyor (ilerleme çubuğu ≈ 1,7 sn), ilk kurulum ≈ 41 – 44 sn, sihirbaz → panel ≈ 1,3 – 3 sn; yüzde yalnız artıyor · sihirbaz tek okulu ve tek `owner` üyeliğini ana süreçten kuruyor (tek kullanıcı satırı e-postasız, `full_name` "Yönetici"; `admin` 0); ikinci açılışta sihirbaz çıkmıyor · **K-Y6-15 = (a):** masaüstü kipinde hukuki onay sorgusu koşmuyor, metin değişmedi, kullanıcı adına onay satırı yazılmıyor (yerel lisans ekranı Y8, metin yeniden yazımı Y10) · **Güvenlik girdisi 1 kapandı:** `app.settings.jwt_secret` satırı ve `JWT_GIZLI` yer tutucusu kalktı; önce kırmızı ölçüm JWT gizlisini kümede iki dosyada düz metin buldu (veritabanı ayar tablosu dosyası + bir WAL dosyası), sonra üç sır 0 dosyada (1 709 dosya); 291 migration, parite ve gömülü pgTAP yeniden ölçüldü · **Güvenlik girdisi 2 kapandı:** açılışın ilk adımı veri kökünün sahibini ve izin listesini SDDL üzerinden okuyor; hedef biçim devralma kapalı + üç satır (geçerli kullanıcı, Administrators, SYSTEM); güvenilmeyen dolu kök, bağlantı (junction) olan kök ve klasör olmayan yol reddediliyor (çıkış kodu 6, köke hiçbir şey yazılmıyor); `initdb` parola dosyası kökün `calisma` klasöründe üç güvenilir satırla kalıyor · API kökeni listesi arka uç hazır olana dek boş; kapı sayfasının içerik güvenlik başlığında yerel adres yok · iki yeni köprü yalnız uygulama kökeninin ana çerçevesinden kabul ediliyor; girdiyi ana süreç yeniden doğruluyor · kurulum sürerken pencere kapatılınca kurulum iptal edilmiyor, süreç ≈ 40 sn'de çıkış 0 ile bitiyor, süreç kalmıyor · **Devredenler:** kapanışta süren sihirbaz gönderimi beklenmiyor (yarım kurulum sonraki açılışta aynı kullanıcı satırıyla tamamlanır) · açılış hata verirken pencere kapatılırsa çıkış kodu yarışı ölçülmedi · web derlemesinin (`acilis.html` dahil) pakete alınması Y6-8 P1 · yerleşik Administrator hesabı (`LA` takma adı) ve kısıtlı dil kipi (AppLocker / WDAC) ölçülmedi (Y6-8 sanal makine turu) · sistem sürücüsü dışındaki eski dolu geliştirme kökleri reddedilebilir · `tests/goc-kurtarma.test.ts`te bayat bir yorum, Y0 katalog dökümünde bayat `create_organization_with_setup` gövdesi · sihirbaz başlığı "Okulunu Kur" ile karşılama metni arasında hitap farkı (metin kararı kullanıcıda) | `veri-koku.test.ts`, `sir-taramasi.test.ts`, `ilk-kurulum.test.ts`, `ilk-acilis.spec.ts`, `electron-fuses read` (lider ölçtü); kart "Koşu kaydı" |
| Y6-6'da ölçülenler (2026-12-11, `apps/desktop` + `apps/web`) | Uygulama kilidi uçtan uca çalışıyor: ilk kurulumda sihirbazdan sonra parola belirleniyor ve kurtarma anahtarı BİR KEZ gösteriliyor (24 karakter; onaylanmadan kilit dosyası yazılmıyor); her açılışta ilk ekran kilit · parola özeti scrypt, kilit dosyası `<veriKoku>\kilit.json`, "parola kuruldu" işareti `sirlar.bin` içinde; kilit dosyası silinirse uygulama "kilit okunamadı" ekranında kalır, parola yeniden belirlenemez · kilitliyken ağ geçidi 401 `gecit-kilitli` döndürüyor ve köprü oturum vermiyor; kilitlenince oturum dönemi değişiyor, eski belirteç kilit açıldıktan sonra da geçmiyor (401 `gecit-yetkisiz`); ağ geçidi `/rest/v1` ve `/functions/v1` altında belirteci kendisi doğruluyor, okunamayan yetki başlığını reddediyor · 5. yanlışta 1 dk bekleme, yeniden açılışta sürüyor · kendiliğinden kilit: 10 dk boşta (5 / 10 / 15 / 30 seçilebilir), Windows kilidi, uyku, uykudan dönüş, saatin 1 dk'dan çok geri alınması; "Şimdi kilitle" üst menüde · kilitlenince pencere sormadan kapı sayfasına geçiyor, ikincil pencereler kapanıyor, kilit açılınca aynı sayfaya dönülüyor (**K-Y6-16 = (a)**) · Hesabım → "Uygulama kilidi": parola değiştirme ve boşta süresi · "Parolamı unuttum": kurtarma anahtarıyla yeni parola · Windows koruma deposu okunamazsa sırlar kurtarma anahtarıyla emanet kopyasından geri geliyor, veri aynı kalıyor (**K-Y6-17 = (a)**; tasarım §6 m.14'ten sapma, Y6-8 belge paketinde not düşülecek) · **K-Y6-18 = (a):** iki küçük Y5 işi Y7'ye · **K-Y6-19 = (a):** ekranda "parola" sözcüğü · kapı sayfasına veritabanı istemcisi girmiyor (parola alanı yerel, G21) · günlükte parola, anahtar, belirteç yok · sigortalar yedi değerde · **Devredenler:** gerçek Windows kilidi / uyku ve paketli programda kilit (Y6-8 sanal makine turu) · ikinci pencere ana pencere kapanınca açık kalıyor (Y7 kura kartı) · kilit aynı Windows hesabıyla dosya sistemine erişen becerili birine karşı koruma değil (kart K12; disk şifrelemesi Y6-7) | `kilit.spec.ts` (15 test), `arka-uc.test.ts`, `gecit.test.ts`, `kilit-*.test.ts`, lider izleme turu; kart "Koşu kaydı" |
| Y6-7'de ölçülenler (2026-12-11, `apps/desktop` + `apps/web`) | Disk şifrelemesi denetimi uçtan uca çalışıyor: ana süreç veri kökünün sürücüsünü açılışta, sonra kilitliyken 60 sn'de / açıkken 10 dk'da bir okuyor; bu bilgisayarda gerçek okuma `ham = 2`, 0,86 – 0,98 sn. Yalnız 1 "açık"; kapalı, şifreleniyor, çözülüyor, askıda, etkin değil ve okunamadı kilitli. Kilitliyken her ekranda uyarı şeridi + "Nasıl açılır?" rehberi; envanterin dokuz giriş yolu "kilitli" durumunu gösteriyor ve sağlık isteği HİÇ atılmıyor (uçtan uca testte pencerenin istekleri dinlenerek ölçüldü); ağ geçidi iki sağlık tablosunu, beş sağlık işlevini, tablo adını içeren her gömmeyi ve Öğrenci Bilgi Formu verisini 403 `gecit-saglik-kilitli` ile reddediyor, `document-pdf` bu form için üretemiyor; öbür ekranlar çalışıyor. Kip değişince (kapalı → okunamıyor → açık) veri yerinde. Katalog: sağlık tablolarına dokunan 7 işlev (5 kapıda, 2 gerekçeli istisna: tetikleyici `set_location_id_default`, dışarıdan çağrılamayan `upgrade_legal_texts_v2`); tablolarda 7 yabancı anahtar kısıtı, hepsinin adı tablo adını içeriyor; bağlı görünüm yok; sağlık işlevlerini çağıran başka işlev yok. Test kipi değişkeni `src` ağacında yalnız `cekirdek/disk-sifreleme/test-kipi.ts` içinde ve paketliyken ortam nesnesi hiç okunmuyor. Ölçülmeyen: paketli programda okuma ve test kapısının yokluğu, Windows Home "Cihaz şifrelemesi", `C:` dışı sürücü, gerçek donanım (Y6-8 sanal makine turu) | masaüstü `vitest` 56 dosya / 839 test · `npm run e2e` 83 / 83 (15,5 dk; `saglik-kilidi.spec.ts` 12 senaryo) · web `vitest` 409 dosya / 7 373 test · `check:bundle` 247,78 KB / 296 KB · sigortalar Y6-3'tekiyle aynı |
| Y6-8'de ölçülenler (2026-12-11, `apps/desktop`; paketli program yalnız sanal makinede çalıştırıldı) | Kullanıcı başına NSIS kurucu `IlkAdim-Kurulum-0.0.1.exe` 159,7 MB (`paket-hazirla`: 1 578 dosya, 142,5 MB, dış bağımlılık 0; `resources` = `app.asar` + `goc`, `postgresql`, `postgrest`, `taklit`, `web`; `elevate.exe` yok). Temiz sanal makinede (Windows 11, 1920x1080, disk şifrelemesi "etkin değil") sekiz senaryonun sekizi geçti, 49 ölçüm: kurulum 22,3 sn, çıkış 0, UAC istemi yok · ilk açılış (sihirbaz + parola) `arka-uc-hazir` 45 sn (291 migration, 16 program), dinleme yalnız `127.0.0.1`, güvenlik duvarı kuralı 0, veri kökü `C:\ProgramData\IlkAdim` · K-Y6-10 ekran turu paketli programda 29 adres beklenenle aynı, `konsol-hata` 0, `beklenmeyen-hata` 0 · kapat → `arka-uc-durdu`, `postmaster.pid` yok; ikinci açılış panele 12,7 sn (ürünün kendi saatiyle arka uç 1,6 sn), bellek 651 MB · zorla öldürme sonrası eski süreç 0, kilit / panel / veri yerinde · `--remote-debugging-port` ile program açılmadan çıkıyor, port dinlenmiyor, günlükte `yasak-anahtar` · standart (yönetici olmayan, Türkçe adlı) hesapta kurulum ve ilk açılış, UAC yok. **Windows oturum kapanışı (K-Y6-26):** oturum sonu başladıktan sonra yeni süreç ilklenemiyor (`pg_ctl` `0xC0000142`) ve Windows, 13 `postgres.exe` + `postgrest.exe` sürecini oturum sonu sorusundan en çok 215 ms sonra kendisi sonlandırıyor (250 ms'lik süreç çizelgesi; `pg.log`da kapanış satırı yok); veritabanı temiz durmuyor, sonraki açılış PostgreSQL kurtarmasıyla 7,2 – 8,5 sn, veri beş koşunun beşinde yerinde. Ürün oturum sonunda yalnız `oturum-sonu { olay, nedenler }` yazıp kapanıyor; temiz duruş Y7'ye devredildi. Ölçülmeyen: gerçek donanım, Windows Home "Cihaz şifrelemesi", `C:` dışı sürücü, disk şifrelemesi AÇIK makinede paketli program, bilgisayarı kapatma (yalnız oturum kapatma + yeniden başlatma ölçüldü) | masaüstü `vitest` 60 dosya / 921 test · `npm run e2e` 84 / 84 (20,0 dk) · gömülü pgTAP 116 dosya, 4 952 / 4 952 (%100) · web `vitest` 409 dosya / 7 373 test · `check:bundle` 247,78 KB / 296 KB · yerel yığın `test db` 4 952, web e2e 57 / 57 · sigortalar Y6-3'tekiyle aynı |
| Sanal makine | `IlkAdimDeneme` `Off`, 8 GB, kontrol noktası `temiz` (2026-11-10 14:58) | `Get-VM`, `Get-VMSnapshot` |
| Disk şifrelemesi, bu (ev / geliştirme) bilgisayar | yetkisiz oturumdan okundu: `System.Volume.BitLockerProtection` `C:` = 2, `E:` = 2 (Y6-0'da doğrulandı: 2 = tam çözülmüş, şifreleme yok; tam eşleme "Y6-0 sonucu" bölümünde) | `Shell.Application` `ExtendedProperty`, yönetici değil |
| Docker yığını | çalışıyor (10 kapsayıcı) — Y6 boyunca parite kaynağı ve tarayıcı kipi için açık kalır | `docker ps` |

Çıkarımlar: (1) realtime arayüzde zaten yok — Y7'deki "realtime sökümü" yalnız taklit SQL'i ve migration izleriyle
ilgilidir. (2) Sunucu programlarının paketli uygulama içinde çalıştırılması ÖLÇÜLMEDİ; Y6-4'ün ilk adımı ölçümdür.
(3) API adresi derlemeye gömülemez; arayüz adresi çalışma anında köprüden almalıdır (`lib/supabase.ts` dikişi).
(4) Geliştirme bilgisayarında disk şifrelemesi kapalı okunuyor: sağlık kilidi geliştirme ve testte hep devreye girer —
test kipi için ayrı bir yol gerekir (K-Y6-9).

## Y6-0 sonucu (2026-12-08) — disk şifrelemesi okuma yolu

Ölçüm belgesi: `docs/superpowers/specs/2026-12-08-y6-0-disk-sifreleme-olcumu.md` · ölçüm dosyası:
`spike/yerel-windows/olcum/y6-0-disk-sifreleme.json` · kart: `y6-kartlar/y6-0-disk-sifreleme-okuma-yolu.md` (Rev. 2).
Sanal makinede on bir adım, 30 okuma; karar kuralının (kart F8) beş koşulu da sağlandı. Y6-7 bu bölümü girdi alır.

- **Okuma yolu:** Windows kabuğunun `System.Volume.BitLockerProtection` özelliği — `Shell.Application` COM nesnesi,
  `NameSpace('<harf>:').Self.ExtendedProperty(...)`; veri kökünün bulunduğu sürücü için. Yönetici yetkisi istemez;
  dönen değer `Int32`. Yönetici isteyen WMI yolu KULLANILMAZ (yönetici olmayan oturumda reddi 5 sn bekletir).
- **Değer → durum (kapalı devre):** yalnız **1** "açık"tır. Öbür her şey "kilitli"dir: 2 (şifreleme yok), 3
  (şifreleniyor), 4 (çözülüyor), 5 (koruma askıda), 8 (şifreli ama koruma hiç açılmamış — yeni kurulmuş Windows 11'in
  hâli), 0 (okuyan hesap masaüstü oturumunun sahibi değil), ölçülmemiş başka sayı, boş değer, hata, zaman aşımı.
- **Kim okur:** masaüstü oturumunun sahibi olan hesabın süreci (Electron ana süreci). Standart kullanıcı kendi
  oturumunda doğru değeri okur; başka hesap adına çalışan süreç 0 okur ve eşleme "kilitli" verir.
- **Zaman aşımı önerisi:** ayrı `powershell.exe` süreciyle okuma 1,0–1,6 sn ölçüldü (kabuk okumasının kendisi
  25–102 ms); öneri 10 sn, aşılırsa "kilitli".
- **Askıdaki koruma "kilitli"dir (kullanıcı kararı 2026-12-08: "Evet, kilitlensin").** Bazı Windows ve aygıt
  yazılımı güncellemeleri korumayı bir yeniden başlatma boyunca askıya alır; o sürede sağlık ekranları kilitlenir ve
  bildirim "bilgisayarı yeniden başlatın" yönlendirmesini taşır (Y6-7 P2).
- **Ölçülemeyenler:** Windows Home "Cihaz şifrelemesi", `C:` dışındaki veri sürücüsü, gerçek donanım TPM'i ve PIN
  koruyucusu, okul bilgisayarının kendi durumu (🔒, Y8 öncesi).

## Karar noktaları (onayda bağlayıcı olur)

Kullanıcı kararı isteyenler (her birinde ilk seçenek önerilendir):

- **K-Y6-1 — Paket onayı ve kapsamı.** (a) **Yalnız Y6'nın kullandıkları** — aşağıdaki "Paket onayları" tablosu;
  güncelleme paketi (`electron-updater`) Y8'e, kura paketi (`drand-client`) Y7'ye kalır ve orada ihtiyaç ölçülerek
  yeniden sorulur (drand kodu bugün paketsiz çalışıyor); zamanlayıcı için paket önerilmiyor. Electron, denemede ölçülen
  45.2.3 yerine aynı ana sürümün koşu günündeki son yamasıyla (bugün 45.6.1) kurulur — güvenlik yamaları için. (b) Yol
  haritasındaki gibi hepsi Y6-1'de tek koşuda (kullanılmayan üç paket bir-iki aşama bekler).
- **K-Y6-2 — Uygulama parolası kuralı.** (a) En az 8 karakter, başka kural yok (uzunluk karmaşıklıktan daha çok korur;
  teknik olmayan kullanıcı için sade). (b) En az 6 karakter. (c) En az 8 karakter + harf ve rakam zorunlu.
- **K-Y6-3 — Boşta kendiliğinden kilit süresi.** (a) Varsayılan 10 dakika; Ayarlar'dan 5 / 10 / 15 / 30 dakika
  seçilebilir; "hiç kilitlenme" seçeneği YOK (K-YW-3). (b) Sabit 10 dakika, ayar yok.

Lider kararları (itiraz yoksa bağlayıcı):

- **K-Y6-4 — Plan biçimi:** bu belge aşama düzeyinde onaylanır; her koşunun kartı koşu başında yazılıp ayrıca onaylanır.
  Koşu sayısı 9'dur (yol haritası tahmini 7); önceki aşamalar tahminin 1,4–1,8 katı sürdü.
- **K-Y6-5 — Kod yeri:** masaüstü kodu yeni `apps/desktop/` paketinde yaşar (kendi `package.json` ve kilit dosyası;
  `apps/web` kilidi değişmez — K-YW-12). Yerleşim "Modül yerleşimi" bölümündedir. Web derlemesi `apps/web`de üretilir,
  masaüstü paketi onu kaynak olarak alır. Kökte `package.json` yine yok.
- **K-Y6-6 — İlk açılış ve kilit ekranları React'te:** ilerleme ekranı, ilk açılış sihirbazı, kilit ekranı ve disk
  şifrelemesi bildirimi `apps/web` içinde, tasarım sistemiyle ve i18n ile yazılır; yalnız masaüstü kipinde görünür.
  Ana süreçle konuşma tek köprü nesnesinden (`window.ilkadim`) geçer; köprü yoksa uygulama tarayıcı kipindedir.
- **K-Y6-7 — Kilit ağ geçidinde zorlanır:** kilitliyken ağ geçidi `/rest/v1`, `/functions/v1` ve `/auth/v1` isteklerinin
  hepsini reddeder; oturum belirtecini yalnız kilit açıldıktan sonra ana süreç üretir ve arayüze verir. Kilit yalnız
  ekranı örten bir katman DEĞİLDİR.
- **K-Y6-8 — Yanlış parola:** 5 yanlıştan sonra 1 dakika bekleme; sonraki her yanlışta süre iki katına çıkar, tavan 15
  dakika; doğru girişte sıfırlanır. Sayaç ve bekleme bitişi diske yazılır (uygulamayı yeniden başlatmak sıfırlamaz).
  Parola da kurtarma anahtarı da kaybolursa uygulama içinden açılış yolu YOKTUR (ekran bunu söyler); sıfırlama aracı
  Y6'da yazılmaz.
- **K-Y6-9 — Disk şifrelemesi denetiminde test kipi:** okuma sonucu yalnız PAKETLENMEMİŞ çalıştırmada bir ortam
  değişkeniyle zorlanabilir (açık / kapalı / okunamıyor) — geliştirme bilgisayarında şifreleme kapalı olduğu ve testlerin
  üç durumu da görmesi gerektiği için. Paketli sürümde bu yol yoktur (bekçi testiyle kilitlenir). "Okunamıyor" = kilitli
  (kapalı sayılır).
- **K-Y6-10 — "Tüm yönetici ekranları açılır" ölçütü:** yeni kurulmuş (sihirbazdan geçmiş, başka verisi olmayan) gömülü
  veritabanında menüdeki 21 öğe + Ayarlar'ın 8 sayfası + Yardım Merkezi tek tek açılır; her birinde sayfa başlığı
  görünür, hata durumu bileşeni çizilmez, konsolda hata yoktur. Dosya saklamaya (Y7) bağlı bilinen istisnalar Y6-4
  kartında adıyla listelenir; liste dışı hata = ret.
- **K-Y6-11 — Y6'da YAPILMAYANLAR:** dosya saklama (`/storage/v1` → yerel klasör), PDF programlarının dosyaya yazan
  kısımları, zamanlayıcı, kura drand ana süreçten ve Sahne Modu penceresi, giriş ekranının sökümü, tanılama paketi (Y7) ·
  güncelleme, yedek ve geri yükleme, lisans ekranı, kurucunun son hâli, CI'nin masaüstüne taşınması (Y8) · simge ve
  açılış görseli (Y9). Y6 kurucusu yalnız sanal makine kabul turunu koşturacak kadar asgari yapılır. Y6'da yalnız yerel
  döngülü günlük dosyası vardır.
- **K-Y6-12 — Sağlık kilidi kapsamı:** envanteri (ekran / sekme / alan / dışa aktarma / PDF / komut kutusu sonucu)
  lider Y6-7 kartıyla birlikte çıkarır ve kullanıcı onayına sunar (yol haritası §3 "Envanterler"). Kilit, menüyü
  gizlemekle yetinmez: doğrudan adres, çocuk dosyası sekmesi, dışa aktarma ve PDF yolları da kilitli durumu gösterir.
- **K-Y6-13 — Deneme klasörünün silinmesi:** taşıma Y6-8'de bitince silme önerisi kapanışta ayrıca sorulur (tasarım §6).
  Sanal makine ve ISO Y8 provasına dek kalır.
- **K-Y6-16 … K-Y6-19 (Y6-6 kartı; kullanıcı onayı 2026-12-10, dördünde de (a)):** **K-Y6-16** kilitlenince pencere
  kapı sayfasına geçer, kaydedilmemiş form girdisi kaybolur · **K-Y6-17** Windows koruma deposu okunamazsa sırlar
  kurtarma anahtarıyla şifrelenmiş emanet kopyasından geri alınır (yeniden üretilmez; tasarım §6 madde 14'ten sapma,
  Y6-8 belge paketinde not düşülür) · **K-Y6-18** iki küçük Y5 işi bu karta alınmaz (Y7) · **K-Y6-19** ekranda
  "parola" sözcüğü kullanılır.
- **K-Y6-20 … K-Y6-23 (Y6-7 kartı; kullanıcı onayı 2026-12-11, dördünde de (a)):** **K-Y6-20** sağlık kilidi
  envanteri (K-Y6-12'nin listesi) on satır: Sağlık ekranının iki sekmesi, öğrenci dosyasında Sağlık kartı ve "Notlar"
  sekmesi, öğrenci formunun sağlık bölümü, resmi yazıda sağlık formu, Öğrenci Bilgi Formu, okul veri paketinin sağlık
  seçeneği, öğrenci veri paketinin sağlık sayfaları; menü, hızlı eylem ve komut kutusu gizlenmez, kilitli ekrana
  varır. Kilit dışında: mazeret nedeni "Hastalık", Görüşme Notları, şoförün sağlık raporu tarihi, rıza kayıtları,
  işlem kayıtları, Acil Durum Listesi ve Formu, Veli Sözleşmesi · **K-Y6-21** Öğrenci Bilgi Formu kilitliyken hiç
  üretilmez (önizleme, yazdırma, PDF, toplu baskı) · **K-Y6-22** kura başvurusundaki "özel eğitim önceliği" kutusu
  kilit dışındadır · **K-Y6-23** uyarı, şifreleme açılana dek her ekranın üstünde duran kapatılamayan şerittir.
  Onaydan sonra iki değişiklik (aynı gün, kullanıcı onayıyla): ağ geçidi sağlık kapısı sağlık tablosunun adını
  İÇEREN her adı kilitler (PostgREST yabancı anahtar kısıtı adıyla gömme yolu); öğrenci veri paketi üreticisine
  "sağlığı atla" seçeneği eklendi. Evrak taramaları (aşı kartı, RAM raporu) Y7 dosya saklama kartına devredildi.
- **K-Y6-24 … K-Y6-26 (Y6-8 kartı; kullanıcı kararları 2026-12-11):** **K-Y6-24** (a) sanal makinede arayüz
  Windows'un erişilebilirlik arayüzüyle (UI Automation) sürülür; paketli program `--remote-debugging-` anahtarıyla
  açılmadan çıkar · **K-Y6-25** (a) hata düzeyindeki konsol iletileri yerel günlüğe METİNSİZ yazılır (`konsol-hata`:
  kaynak dosya adı + satır) · **K-Y6-26** Windows oturum kapanışında veritabanının temiz duruşu Y7'ye devredildi;
  Y6 kabulünde K-5 "oturum kapanır, süreç kalmaz, sonraki açılış kurtarmayla açılır, veri yerinde" olarak ölçülür
  (kök neden ve kanıt Y6-8 kartının koşu kaydında).

## Paket onayları (K-Y6-1 (a); hepsi `apps/desktop/package.json`, kurulum Y6-1'de)

| Paket | Sürüm | Tür | Neden |
|---|---|---|---|
| `electron` | 45.x son yaması (bugün 45.6.1) | geliştirme | Uygulamanın penceresi ve ana süreci (K-YW-19 onayı yalnız deneme klasörü içindi) |
| `electron-builder` | 26.18.1 (`v26` etiketi) | geliştirme | Kullanıcı başına kurucu — sanal makine kabul turu kurulumla başlar. 27 serisi imzasız güncellemeyi reddettiği için 26'da kalınır (tasarım §4) |
| `@electron/fuses` | 2.1.3 | geliştirme, KOŞULLU → **KURULMADI (ölçüm, Y6-1 kartı G3)** | Electron sigortaları (tasarım §6 madde 1). `electron-builder` 26.18.1'in kendi `electronFuses` ayarı yetiyor: deneme klasöründe `--dir` paketinde yedi sigorta çevrildi, `electron-fuses read` ile okundu. Paket doğrudan bağımlılık değildir (bekçi `apps/desktop/tests/paket-bekcisi.test.ts`); okuma aracı `electron-builder` ile geçişli gelir |
| `@supabase/supabase-js` | 2.118.0 | çalışma | Sunucu programlarının ithal ettiği sürüm; Node kabuğu `npm:` ithalini buna çözer |
| `pdf-lib`, `@pdf-lib/fontkit` | 1.17.1, 1.1.1 | çalışma | Sunucu programlarındaki PDF üretimi (aynı sürümler; Node'da Türkçe PDF denemede ölçüldü) |
| `typescript`, `vitest`, `eslint`, `@eslint/js`, `typescript-eslint`, `@types/node`, `@playwright/test` | `apps/web`deki sürümlerin aynısı | geliştirme | Yeni paket değil, ikinci kurulum yeri: masaüstü kodunun tip denetimi, testi, lint'i ve Electron uçtan uca testi |

İkililer (npm değil; `arac/surumler.json` SHA-256 özetleriyle indirilir, git'e girmez): theseus PostgreSQL 17.12.0
ve PostgREST 16.5. **K-Y6-14 (kullanıcı onayı 2026-12-08, seçenek (a)):** theseus 17.11.1 yerine 17.12.0 — Y6-1 kartı
daha yeni küçük sürümü ölçtü ve önerdi; Docker yığını 17.11'de kalır (parite Y6-2'de ölçülür). pgTAP 1.3.3 (yalnız
test) bir indirme DEĞİLDİR: dosyaları Docker kapsayıcısından kopyalanır (Y6-2 P4; Y6-1 ölçümü). Visual C++ çalışma
zamanı DLL'leri Y6-8 P1'de eklenir (lisans notu Y8).

## Modül yerleşimi (K-Y6-5; imzalar kartlarda kesinleşir)

```
apps/desktop/
  package.json · tsconfig.json · eslint.config.js · vitest.config.ts · electron-builder.yml
  src/ana/           Electron ana süreci: giriş, tek örnek, app:// şeması, CSP, pencere ve dış bağlantı kuralları,
                     köprüler (yazdır, PDF, indirme, kapatma onayı), yaşam döngüsü (açılış ve kapanış sırası)
  src/onyukleme/     preload: window.ilkadim köprüsü
  src/cekirdek/      Electron'dan BAĞIMSIZ Node modülleri (düz vitest ile sınanır):
    yollar           veri kökü, ikili yolları, portlar (ILKADIM_VERI kuralı)
    surec            PostgreSQL ve PostgREST denetçisi (initdb, pg_ctl, sağlık, kapanış)
    goc              göç koşucusu (taklit + migration + ilerleme olayları)
    gecit            yerel ağ geçidi (/rest/v1, /auth/v1, /functions/v1; apikey, CORS, kilit kapısı)
    ef-kabuk         sunucu programlarının Node kabuğu
    sirlar           sır üretimi, saklama arayüzü, kurtarma
    kilit            parola (scrypt), yanlış sayacı, kurtarma anahtarı, boşta sayaç
    disk-sifreleme   okuma yolu (Y6-0'ın seçtiği) ve durum
    gunluk           döngülü yerel günlük
  src/mesajlar/      ana süreç iletişim kutusu metinleri (i18n)
  taklit/            Supabase taklit SQL'i (roller, auth / storage şemaları, cron taklidi, ACL)
  arac/              indir + surumler.json, paket-hazirla, taklit-uret, parite, pgtap-al / pgtap-kos, vm/
  tests/             birim ve bütünleşik testler · e2e/ (Playwright _electron)
packages/shared/src/masaustu-kopru.ts   köprü sözleşmesinin tipleri (ana süreç, preload ve arayüz aynı tipi kullanır)
apps/web/src/lib/masaustu.ts            arayüzde köprü erişimi ve "masaüstü kipi mi" sorusu
apps/web/src/lib/supabase.ts            dikiş: masaüstünde adres ve anahtar köprüden, tarayıcıda ortam değişkeninden
apps/web/src/features/masaustu/         ilerleme, ilk açılış sihirbazı, kilit, disk şifrelemesi bildirimi ekranları
```

Koşular arası sözleşme (hangi koşu üretir → hangisi tüketir): `cekirdek/yollar` (Y6-2 → hepsi) · `cekirdek/surec` ve
`cekirdek/goc` (Y6-2 → Y6-4, Y6-5) · köprü sözleşmesi `masaustu-kopru.ts` (Y6-3 kurar; Y6-4 bağlantı, Y6-5 ilk kurulum,
Y6-6 kilit, Y6-7 disk şifrelemesi alanlarını ekler — her kart eklediği alanı imzasıyla yazar) · `cekirdek/gecit` (Y6-4 →
Y6-6 kilit kapısı) · `cekirdek/sirlar` (Y6-5 → Y6-6 kurtarma).

## Review Focus

1. **Kapanış ve yarım kurulum** (yol haritası Review Focus 4): pencere kapatma, Windows oturum kapatma / yeniden
   başlatma, süreç öldürme ve ilk kurulumun ortasında kesilme → sonraki açılışta panel açılır, onaylı satır kaybı 0,
   `amcheck` temiz; yarım kalmış ilk kurulum ya baştan kurulur ya kaldığı yerden sürer, yarım şemayla panel AÇILMAZ.
   Test: Y6-2 (kesilmiş `initdb` ve kesilmiş göç), Y6-4 (kapanış sırası), Y6-8 (sanal makinede etkileşimli oturumdan, T8).
2. **Disk şifrelemesi yanlış okunur ya da kilit delinir** (yol haritası Review Focus 3): açık / kapalı / okunamıyor +
   ara değerler (şifreleniyor, askıda) + standart kullanıcı; "okunamıyor" kilitlidir. Kilit her giriş yolunda çalışır
   (menü, doğrudan adres, çocuk dosyası sekmesi, komut kutusu, dışa aktarma, PDF, veri paketi). Test: Y6-0, Y6-7.
3. **Kilit atlatılır:** kilitliyken ağ geçidi veri döndürmez; yeniden başlatma yanlış sayacını sıfırlamaz; sistem saati
   geri alınınca bekleme kısalmaz; boşta, Windows kilidi ve uykudan dönüşte kilitlenir; kilit ekranı açıkken önceki
   ekranın verisi pencerede kalmaz; parola değişince eskisi geçmez; kurtarma anahtarı yolu çalışır. Test: Y6-6.
4. **Ortam çakışması:** port dolu, ikinci örnek, bayat `postmaster.pid`, Docker yığını açıkken çalışma, `ILKADIM_VERI`
   verilmeden paketlenmemiş çalıştırma (reddedilir), Türkçe karakterli program yolu ve kullanıcı adı. Test: Y6-2, Y6-4,
   Y6-8.
5. **Sahte yeşil ve çift kip gerilemesi:** gömülü pgTAP koşucusu kırık dosyayı atlayıp yeşil sayar → koşucu dosya ve
   iddia sayısını Docker koşusuyla (116 / 4 952) birebir karşılaştırır. Dikiş tarayıcı kipini bozar ya da tarayıcıya
   özgü çağrı (`window.print`, `window.open`, `beforeunload`, indirme) pencerede sessizce çalışmaz → her koşuda tarayıcı
   kapıları + Y6-3'te köprü envanteri ve her köprü için gerçek bir ekranda Electron testi.

---

## Koşular (sıra bağlayıcı; her biri tek commit)

Paket sütunu taslaktır (dosya listesi, imzalar ve efor kartta kesinleşir). "VM" = sanal makine adımı (lider koşar).

| Koşu | İş | Paket taslağı | Kabul özeti (kartta komut + beklenen çıktı olur) |
|---|---|---|---|
| **Y6-0 Disk şifrelemesi okuma yolu ölçümü** ✅ 2026-12-08 (sonuç: "Y6-0 sonucu" bölümü; kart Rev. 2 adımları on bire, oturumları iki ayağa çıkardı) | Yol haritasının "ilk görevi". Yetkisiz okuma adayı `System.Volume.BitLockerProtection` sanal makinede üç bilinen durumda (BitLocker açık / kapalı / okunamıyor) ve standart kullanıcıyla ölçülür; ara değerler (şifreleniyor, askıda) kayda geçer. Ürün kodu YOK: bir sonda betiği + sanal makine senaryosu + ölçüm kaydı. Sonuç: okuma yolu kararı ve değer → durum eşlemesi (Y6-7'nin girdisi). Aday çalışmazsa "doğrulanamadı = kilitli" yolu ve seçenekler kullanıcıya taşınır | P1 sonda + senaryo betiği (`medium`) · VM | ölçüm dosyasında üç durumun ham değeri; sonda yönetici olmayan oturumda çıkış 0; sanal makine `temiz`e dönmüş; karar plana işlenmiş |
| **Y6-1 Paketler ve iskelet** (bağımlılık koşusu, tek paket) ✅ 2026-12-08 (kart `y6-kartlar/y6-1-paketler-ve-iskelet.md`; on dokuz ölçüt ilk gönderimde geçti; masaüstü vitest 3 dosya / 31 test, web vitest 398 / 7 205; `@electron/fuses` kurulmadı; theseus 17.12.0) | `apps/desktop/` paketi: onay tablosundaki paketler, `tsconfig`, lint, vitest düzeni; `arac/indir` + `surumler.json` (ikililer özet denetimiyle); boş pencere açan en küçük ana süreç; `@electron/fuses` gerekliliği ölçümü; `.gitignore`; `apps/web` bekçilerinin yeni klasörü görmesi (satır-atıf, Firebase, bulut izleri) | P1 tek paket (`medium`) | `npm ci` temiz · `tsc --noEmit` 0 · lint 0 · vitest yeşil · ikili özetleri eşleşir · Electron duman koşusu pencere açıp 0 ile çıkar · `apps/web` kilidi değişmemiş · tarayıcı kapıları |
| **Y6-2 Veritabanı çekirdeği** ✅ 2026-12-08 (kart `y6-kartlar/y6-2-veritabani-cekirdegi.md`; paketleme kartta kesinleşti: dört paket, üç evre — P1 taklit + üretici ∥ P2 yollar + süreç denetçisi → P3 göç koşucusu → P4 parite + gömülü pgTAP + API dumanı; Evre A'da iki geri gönderim, G16 ve G17; 291 / 291 migration 17.12 ile, parite farkı 0, gömülü pgTAP 116 dosya / 4 952 iddia (%100); masaüstü vitest 16 dosya / 186 test, web vitest 398 / 7 205) | Electron'suz, düz Node: taklit SQL'i güncel kataloğa göre yeniden üretilir; `cekirdek/yollar`, `surec` (PostgreSQL + PostgREST: `initdb -L`, `pg_ctl`, port seçimi, sağlık, sıralı kapanış), `goc` (taklit + 291 migration + ilerleme olayları; kesilmiş kurulumdan toparlanma); parite aracı (gömülü ↔ Docker kataloğu); gömülü pgTAP koşucusu | P1 taklit + üretici + parite (`high`) · P2 yollar + süreç denetçisi (`high`) · P3 göç koşucusu (`high`) → P4 gömülü pgTAP koşucusu + ölçüm (Evre B, `medium`) | 291 / 291 migration hatasız · parite farkı 0 (tablo, işlev + gövde, politika, tetikleyici, zamanlanmış iş, hak) · gömülü pgTAP ≥ %95, hedef 116 dosya / 4 952 iddia; kalanlar sınıflanmış · Review Focus 1 ve 4 testleri · dinleme yalnız `127.0.0.1` · PostgREST üzerinden bir okuma ve bir RPC |
| **Y6-3 Electron ana süreci ve köprüler** ✅ 2026-12-08 (kart `y6-kartlar/y6-3-electron-ana-sureci-ve-kopruler.md`; paketleme kartta kesinleşti: dört paket, üç evre — P1 kurallar ve temel modüller ∥ P2 sözleşme + preload + paketleme ayarı + test altyapısı + bekçiler → P3 kabuk → P4 köprüler; geri gönderim yok; `apps/web` değişmedi, `lib/masaustu.ts` Y6-4'e kaldı; masaüstü vitest 25 dosya / 399 test, e2e 31 / 31, web vitest 398 / 7 205; devirler "Y6-3'te ölçülenler" satırında) | Tek örnek kilidi; `app://ilkadim/` şeması (yenilemede `index.html`); içerik güvenlik kuralı; pencere kuralları (en az 1 024 px), dış bağlantı ve yeni pencere kuralı; köprüler: kapatma onayı (`will-prevent-unload`, Türkçe), indirme kayıt penceresi, yazdırma ve `printToPDF` A4, `safeStorage` async sarmalayıcı; preload + köprü sözleşmesi; ana süreç mesaj dosyası; yerel günlük; sigortalar; Playwright `_electron` altyapısı. Arayüzdeki tarayıcı ilkellerinin envanteri (yazdırma 8, yeni pencere 15, kapatma uyarısı 4 dosya) ve gereken en az değişiklik | P1 kabuk: giriş, tek örnek, şema, CSP, pencere (`high`) · P2 köprüler + preload + sözleşme (`high`) · P3 mesaj dosyası + günlük + sigortalar + test altyapısı (`medium`) · P4 arayüz envanteri ve uyarlaması (`medium`) | denemedeki 12 köprü bayrağı ürün kodunda yeşil · web derlemesi `app://` altında açılır (veri bağlantısı henüz yok) · paketlenmiş kipte geliştirici araçları ve uzak içerik kapalı · her köprü gerçek bir ekranda sınanmış · tarayıcı kapıları |
| **Y6-4 Ağ geçidi, oturum, dikiş** ✅ 2026-12-10 (kart `y6-kartlar/y6-4-ag-gecidi-oturum-dikis.md`; paketleme kartta kesinleşti: dört paket, iki evre — P1 ağ geçidi + oturum + port sahibi ∥ P2 program derleyicisi + kabuk + sırlar ∥ P3 köprü dikişi → P4 arka uç + yaşam döngüsü + uçtan uca; üç geri gönderim, hepsi ilk gönderimde kapandı; koşu içi üç kabul ölçütü düzeltmesi kartta; masaüstü vitest 35 dosya / 528 test, e2e 46 / 46, web vitest 399 / 7 218, pgTAP 116 / 4 952, web e2e 30 spec 57 / 57; devirler "Y6-4'te ölçülenler" satırında) | ÖNCE ölçüm: sunucu programları Electron'un Node'unda nasıl çalışır (TypeScript kaynak + `npm:` ithali). Sonra: `cekirdek/gecit` (`/rest/v1`, `/auth/v1` sabit oturum, apikey, CORS, canlı tutma kapalı); `ef-kabuk` (`/functions/v1`; 16 program kaynak değişmeden; programların `console.error` çıktısı gizli değerler ayıklanarak yerel günlüğe bağlanır); `lib/supabase.ts` dikişi + `lib/masaustu.ts`; oturumun ana süreçten gelmesi; yaşam döngüsü (açılış sırası: veritabanı → PostgREST → ağ geçidi → pencere; kapanış ve oturum kapatma sırası); web derlemesinin masaüstü kaynağına alınması. Bu koşunun sonunda panel pencerede gerçek veriyle açılır (tohumlu geliştirme kökünde) | P1 ağ geçidi (`high`) · P2 sunucu programı kabuğu (`high`) · P3 dikiş + oturum + arayüz (`high`) → P4 yaşam döngüsü + derleme hattı + uçtan uca (Evre B, `high`) | Electron testi: panel + K-Y6-10 ekran turu (tohumlu kökte) · `supabase/functions` değişmemiş · bilinen dosya saklama istisnaları listeli · kapanıştan sonra süreç kalmaz, sonraki açılış temiz · tarayıcı kapıları + tam e2e 30 spec |
| **Y6-5 İlk açılış** ✅ 2026-12-10 (kart `y6-kartlar/y6-5-ilk-acilis.md`; paketleme kartta kesinleşti: dört paket, iki evre — P1 güvenlik (veri kökü izinleri, JWT ayarının sökümü, sır taraması) ∥ P2 arka uç (ilk kurulum, ilerleme, yenilenen oturum) ∥ P3 kapı sayfası + sihirbaz + köprü sözleşmesi → P4 ana süreç + uçtan uca; K-Y6-15 = (a) masaüstünde hukuki onay kapısı atlanır; bir geri gönderim, ilk seferde kapandı; masaüstü vitest 39 dosya / 608 test, e2e 56 / 56, web vitest 401 / 7 241, pgTAP 116 / 4 952, web e2e 30 spec 57 / 57; devirler "Y6-5'te ölçülenler" satırında) | İlerleme ekranı (K-YW-45: veritabanı kuruluyor, adım ve yüzde); sırların üretimi ve saklanması (veritabanı parolası, JWT gizlisi, apikey → `safeStorage`); veri kökü izinleri (`icacls`: kuran kullanıcı + Administrators); ilk açılış sihirbazı: okul, eğitim yılı, sınıflar → tek okul + tek `owner` üyeliği (bugünkü kurulum akışının yerel karşılığı; tek kullanıcı satırı ana süreçten yaratılır) | P1 sırlar + izinler (`high`) · P2 ilerleme ekranı + köprü (`medium`, `frontend-design`) · P3 sihirbaz + yerel kurulum yolu (`high`, `frontend-design`) | boş veri kökünden: ilerleme → sihirbaz → panel · veritabanında okul 1, üyelik 1 (`owner`), `admin` 0 · ikinci açılışta sihirbaz çıkmaz · sırlar hiçbir dosyada düz metin değil · K-Y6-10 ekran turu yeni kurulmuş kökte · üç durum + iki tema tarayıcı turu |
| **Y6-6 Uygulama kilidi ve sırların kurtarılması** ✅ 2026-12-11 (kart `y6-kartlar/y6-6-uygulama-kilidi.md`; paketleme kartta kesinleşti: dört paket, iki evre — P1 kilit çekirdeği + emanet ∥ P2 ağ geçidi kapısı + oturum dönemi ∥ P3 ekranlar + Ayarlar + köprü sözleşmesi → P4 arka uç + ana süreç + köprüler + uçtan uca; K-Y6-16 … K-Y6-19 hepsinde (a); iki geri gönderim (P2, P4), ikisi de ilk seferde kapandı; masaüstü vitest 49 dosya / 747 test, e2e 71 / 71, web vitest 406 / 7 309, pgTAP 116 / 4 952, web e2e 30 spec 57 / 57; devirler "Y6-6'da ölçülenler" satırında) | Parola belirleme (sihirbazın son adımı) + bir kez gösterilen kurtarma anahtarı; açılışta kilit ekranı; K-Y6-7 ağ geçidi kapısı; K-Y6-8 yanlış sayacı; boşta kilit (K-Y6-3), Windows kilitlenince ve uykudan dönünce kilit; "Şimdi kilitle"; parola değiştirme ve boşta süresi (Ayarlar); kurtarma anahtarıyla parola yenileme; DPAPI deposu okunamazsa sırların kurtarma anahtarıyla yeniden üretilmesi (tasarım §6 madde 14) | P1 `cekirdek/kilit` + sayaç (`high`) · P2 ağ geçidi kapısı + oturum belirteci + ana süreç olayları (`high`) · P3 kilit, parola ve kurtarma ekranları + Ayarlar (`high`, `frontend-design`) · P4 sırların kurtarılması (`high`) | Review Focus 3'ün her satırı testle · kilitliyken ağ geçidine doğrudan istek veri döndürmez · parola özeti scrypt, düz metin yok · kurtarma anahtarı ikinci kez gösterilemez · DPAPI bozulmuş kökte kurtarma akışı panel açar |
| **Y6-7 Disk şifrelemesi denetimi ve "kilitli" durum** ✅ 2026-12-11 (kart `y6-kartlar/y6-7-disk-sifreleme-kilidi.md`; üç paket, iki evre — P1 okuma çekirdeği + ağ geçidi sağlık kapısı ∥ P2 arayüz; sonra P3 arka uç + ana süreç + köprü + uçtan uca) | Okuma yolu (Y6-0 kararı) açılışta ve belirli aralıkla; durum köprüden arayüze; açılış bildirimi + "nasıl açılır" rehber metni; K-Y6-12 envanterindeki ekran, sekme, alan, dışa aktarma, PDF ve komut kutusu sonuçlarına "kilitli" durumu; K-Y6-9 test kipi + paketli sürümde yokluğunun bekçisi | P1 `cekirdek/disk-sifreleme` + köprü + test kipi (`high`) · P2 bildirim + sağlık ekranları (`high`, `frontend-design`) · P3 dışa aktarma, PDF, veri paketi, komut kutusu (`high`) | üç durumda Electron testi: kapalı ve okunamıyor → envanterdeki her giriş yolu kilitli, öbür ekranlar çalışır; açık → hepsi açık · Review Focus 2 · üç durum + "kilitli" tarayıcı turu (iki tema) · CLAUDE.md "kilitli" cümlesi güncellenir |
| **Y6-8 Paket, sanal makine kabul turu, kapanış** ✅ 2026-12-11 (kart `y6-kartlar/y6-8-paket-vm-kabul-kapanis.md`; üç paket, iki evre — P1 paketleme + kurucu + başlatma sertleştirmesi ∥ P2 sanal makine araçları + sürücü + sekiz senaryo; sonra P3 belgeler; yedi sanal makine koşusu, kararlar K-Y6-24 … K-Y6-26) | `paket-hazirla` (kırpma, DLL'ler, kaynak toplama) ve asgari kullanıcı başına kurucu; `arac/vm/` taşınır, koşucu `temiz`e dönüşü garanti eder (T9); senaryolar: kur → ilk açılış (sihirbaz + parola) → kapat → ikinci açılış (kilit) → Windows oturumunu kapat / yeniden başlat → açılış (T8, DK-9); Türkçe kullanıcı adlı hesap; süreç öldürme sonrası kurtarma; `teknik-mimari.md` (§2, §3, §8 ve yeni masaüstü bölümü), README kurulum notu, bekçiler; deneme klasöründen taşınmayanların dökümü | P1 paketleme + kurucu (`high`) · P2 sanal makine araçları ve senaryolar (`high`) · P3 belgeler + bekçiler (`medium`) · VM | tasarım §14 Y6 kapısı: temiz sanal makinede kur → aç → kapat (oturum kapatma dahil) · Türkçe kullanıcı adında kullanıcı başına kurulum + ilk açılış, UAC istemi 0 · K-Y6-10 ekran turu paketli uygulamada · gömülü pgTAP ≥ %95 · dinleme yalnız `127.0.0.1`, güvenlik duvarı istemi yok · veri kökü ASCII · ikinci açılış < 15 sn, bellek < 1,2 GB |

**Paralellik notu:** Y6-2 ile Y6-3 birbirinden bağımsızdır (dosyaları çakışmaz); yine de ayrı koşulardır, çünkü ikisi de
dört paket taşır ve liderin denetim yükü koşu başına sınırlı tutulur.

**Y6 kapanışı (lider):** CLAUDE.md tek commit — "GEÇİŞ" bloğu Y6 satırı, npm işlerinin koştuğu yerler (`apps/web` +
`apps/desktop`), işçi brief'indeki tip denetimi ve test komutları, "Tasarım sistemi"ndeki "ekranlara Y6'da bağlanır"
cümlesi, `ILKADIM_VERI` ve `ELECTRON_RUN_AS_NODE` kuralları; `teknik-mimari.md` §1 Y6 ✅ + §19 satırı; yol haritası §1 /
§2 / §6 ve Y7 planı girdileri; hafıza; kullanıcı onayıyla `dev`'e toplu push.

## Güvenlik girdileri (Y6-2 commit'inin otomatik güvenlik taraması, 2026-12-08; lider koda karşı ölçtü)

Üç bulgu da gerçek bir sertleştirmedir; hiçbiri Y6-2 sonunda sömürülebilir değildir (ürün kökü, gerçek sır ve ağ geçidi
henüz yok; kümeler tek kullanımlık test köklerinde, atılabilir sırlarla kurulur). Her biri sahibi olan koşunun kartına
ZORUNLU ölçüt olarak girer; o kart bu maddeyi karşılamadan onaya sunulmaz.

1. **JWT gizlisi kümede veritabanı ayarı olarak durmasın (→ Y6-5 P1, sırlar) — KAPANDI 2026-12-10 (Y6-5).**
   `taklit/01-semalar.sql`
   `alter database postgres set app.settings.jwt_secret = …` yazar. Ölçüm: `supabase/migrations`, `supabase/functions`,
   `supabase/tests`, `supabase/seed.sql`, `apps/web/src` ve `packages` içinde `app.settings.` okuyan satır 0. Özel
   ayar, SQL çalıştırabilen her rolün okuyabildiği katalogdadır. Kartta: satır ve `JWT_GIZLI` yer tutucusu kaldırılır
   (PostgREST gizliyi ortam değişkeninden alır); 291 migration, parite ve gömülü pgTAP yeniden ölçülür.
2. **Veri kökü izinleri ve önceden yaratılmış klasör (→ Y6-5 P1) — KAPANDI 2026-12-10 (Y6-5).** `C:\ProgramData` altında her yerel kullanıcı
   klasör yaratabilir. Kartta: kök, devralma kapalı ve açık izin listesiyle (kuran kullanıcı + Administrators + SYSTEM)
   yaratılır; klasör ZATEN varsa sahibi ve izin listesi güvenilir değilse uygulama kökü kullanmayı REDDEDER; `initdb`
   parola dosyası yalnız geçerli kullanıcının okuyabildiği yerde yaratılır.
3. **PostgREST portunun sahibi doğrulanır (→ Y6-4 P1, ağ geçidi).** Denetçi boş portu seçer, sonra PostgREST'i o
   porta bağlar ve `GET /` 200 görünce kabul eder; araya giren yerel bir süreç portu kaparsa 200'ü o verebilir ve ağ
   geçidi belirteçleri ona yollardı. Bugün azaltan: çocuk süreç erken çıkarsa döngü hata verir. Kartta: 200'den sonra
   çocuğun hâlâ yaşadığı VE dinleyen soketin çocuğun süreç numarasına ait olduğu doğrulanır; doğrulanmazsa başlatma
   hata verir. PostgreSQL portu için aynı denetim `postmaster.pid` üzerinden yapılır.

## Silme listesi (her biri ilgili kartın onayında birebir gösterilir)

- Y6 içinde ürün kodundan silinen dosya BEKLENMİYOR (giriş ekranı, `VITE_` ortam okuması ve Docker düzeni çift kip için
  kalır).
- `spike/yerel-windows/` (git'te 97 dosya + git dışı `.bin/`, `veri/`, `node_modules/`, `dist-*`) — Y6-8'de taşıma
  dökümüyle birlikte kapanışta AYRICA sorulur (K-Y6-13). Sanal makine ve ISO silinmez (Y8).

## 🔒 Kullanıcı adımları ve bildirimler

- **Ev (geliştirme) bilgisayarının disk şifrelemesi:** yetkisiz okuma `C:` ve `E:` için 2 döndürdü (kapalı). Bu,
  Y6 geliştirmesini engellemez (K-Y6-9). K-YW-51 gereği acil durum kipi provasından (Y8) önce açılması gerekir; kayıtlı
  hatırlatma "Y8 öncesi BitLocker" geçerlidir. Doğrulama: Ayarlar → Gizlilik ve güvenlik → Cihaz şifrelemesi ya da
  Denetim Masası → BitLocker Sürücü Şifrelemesi.
- **Sanal makine koşuları** (Y6-0 ve Y6-8) geliştirme bilgisayarında Hyper-V'yi 10–40 dakika meşgul eder; başlamadan
  önce haber verilir.
- Y6'da yeni hesap, anahtar ya da dış hizmet YOK.

## Y7'ye ve sonrasına bırakılanlar (bu planın bilerek dışında tuttukları)

Y7: dosya saklamanın yerel karşılığı ve ona bağlı ekran istisnaları (K-Y6-10 listesi) · PDF programlarının dosya
yazan yolları · zamanlayıcı ve altı gece işi · kura (drand ana süreçten, Sahne Modu penceresi) · giriş ekranının
sökümü ve tarayıcı kipinin kapanması · tanılama paketi (teknik-mimari'deki "Y6'da" notu yol haritasına göre Y7'dir;
Y6-8 belge paketinde düzeltilir) · taklit SQL'indeki realtime parçası · mazeret belgesi yolu (K-Y5-20) · Y6-4'ten:
oturumu kendisi doğrulamayan beş sunucu programı, bağlantıyla açılan ikinci pencerenin ana pencereden uzun yaşaması,
programların ana süreci tıkaması ve dışa giden istekleri · Y6-8'den: Windows oturum kapanışında veritabanının temiz
duruşu (K-Y6-26; aday yollar ve hazır ölçüm aracı Y6-8 kartında), `README.en.md` Status paragrafı, `docs/README.md`
belge haritası, `teknik-mimari.md` §0 madde 3, eşzamanlı koşuda bir kez düşen `tests/surec-postgrest.test.ts` testi.
Y8: sanal makine kurulum araçlarının ve güncelleme denemesi sunucusunun deneme klasöründen taşınması (Y6-8 kartı
"Deneme klasörünün dökümü") · güncelleme,
yedek / geri yükleme, kurucunun son hâli ve lisans ekranı, CI'nin masaüstüne taşınması, Docker / CLI pini kararı, VC++
lisans notu. Y9: simge, açılış görseli, pencere çubuğu.

Y5 kapanış notundaki "küçük işler"den Y6'ya düşen yok; "Okul müdürü" ayar araması çapası ve "Yetkili İmza" hizası
Ayarlar'a dokunan ilk karta (Y6-6 P3) aday olarak yazılır, kartta kullanıcıya sorulur.

## Kapanış kaydı (2026-12-11)

Y6 bu planın dokuz koşusuyla kapandı (yol haritasının yedi adayına Y6-0 ölçüm koşusu ve ilk açılış / uygulama kilidi
ayrımı eklenmişti). Commit'ler:
plan + Y6-0 `51f0748a` · Y6-1 `ffa99b1f` · Y6-2 `1f9edec4` · Y6-3 `4c652330` · Y6-4 `c901b4c3` · Y6-5 `b8d2183f` ·
Y6-6 `e19662a7` · Y6-7 `fb25f5ae` · Y6-8 `8e38613f` · CLAUDE.md kural değişikliği `2703f736`. Kabul kapısı (tasarım §14
Y6) Y6-8 kartının "Kapanış kapıları" bölümünde ölçüldü; tek açık kalem K-Y6-26'dır (Windows oturum kapanışında
veritabanının temiz duruşu, Y7). `teknik-mimari.md` §1 ve §19, yol haritası §1 / §2 / §6 aynı gün güncellendi. Push ve
deneme klasörünün silinmesi (K-Y6-13) kullanıcı onayına bağlıdır.
