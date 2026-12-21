# Y6-4 — Ağ geçidi, oturum, dikiş (paket kartı)

> **DURUM: ONAYLI 2026-12-09 — kullanıcı "Onay, başlat":** kart geneli · dört paket ve iki evre · lider kararları
> G1 … G16 itirazsız (aşama planından sapan dördü başlıkta işaretli: G1, G2, G4, G12). Bu kararlar bağlayıcıdır.
>
> **KOŞU BİTTİ 2026-12-10:** dört paket kabul edildi (üç geri gönderim, hepsi ilk gönderimde kapandı), kapanış
> kapıları yeşil; koşu içi üç kabul ölçütü düzeltmesi, ölçümler ve kapı değerleri sondaki "Koşu kaydı" bölümünde.
>
> **Yürütme:** CLAUDE.md "Çalışma düzeni" — lider Fable 5.2 (efor `high`) kod yazmaz; her paket ayrı bir Opus 5.5 alt
> oturumudur (`start_session`, `user_asked`, `fresh`, `wake_when_done`; `use_worktree` yok — aynı klasör, `dev` dalı).
> Aşama planı: `docs/superpowers/plans/2026-12-08-y6-masaustu-cekirdegi-plani.md` (Y6-4 satırı, K-Y6-7, K-Y6-10,
> K-Y6-11, "Y6-3'te ölçülenler", "Güvenlik girdileri" madde 3). Bağımlılık koşusu DEĞİLDİR: yeni npm paketi ve ağdan
> indirme YOK.

**Hedef:** Bu koşunun sonunda uygulama penceresinde panel gerçek veriyle açılır. Uygulama açılırken gömülü
veritabanını, PostgREST'i ("PostgREST": veritabanını arayüzün konuştuğu adreslere çeviren hazır program) ve kendi
yazdığımız **ağ geçidini** ("ağ geçidi": arayüzden gelen her isteği karşılayıp doğru yere ileten, yalnız bu
bilgisayarın içinden erişilebilen küçük sunucu) başlatır; kapanırken hepsini sırayla durdurur. Arayüz parola sormaz:
oturumu, veritabanındaki tek yönetici adına ana süreç üretir ve köprüden verir. Bulutta çalışan 16 sunucu programı
(`supabase/functions`) kaynağı DEĞİŞMEDEN uygulamanın içinde çalışır. Arayüzdeki değişiklik tek dikiştir:
`lib/supabase.ts` köprü varsa yerel ağ geçidine, yoksa bugünkü gibi ortam değişkenindeki adrese bağlanır.

**Yaklaşım:** Denemedeki (`spike/yerel-windows`) ağ geçidi ve program kabuğu ürün kalitesinde YENİDEN yazılır
(tasarım K-YW-44). Karar veren her parça Electron'dan bağımsızdır ve düz vitest ile sınanır; Electron'a dokunan kod
yalnız bu parçaları açılış ve kapanış olaylarına bağlar, Playwright `_electron` ile sınanır. İki evre: **Evre A** P1
(ağ geçidi, oturum, port sahibi) ∥ P2 (sunucu programı derleyicisi ve kabuğu, sırlar, yollar) ∥ P3 (dikiş: köprü
sözleşmesi, preload, arayüz) → **Evre B** P4 (arka ucun birleştirilmesi, yaşam döngüsü, uçtan uca). Evre A'dan sonra
lider denetler ve web derlemesini tazeler; Evre B ancak üç paket kabul edilince açılır.

**Taban:** HEAD `4c652330` (`dev`, origin'in 5 commit önünde), çalışma ağacı temiz. `apps/desktop` vitest 25 dosya /
399 test, e2e 31 / 31 · `apps/web` vitest 398 dosya / 7 205 test, e2e 30 spec 57 / 57 · pgTAP 116 dosya / 4 952 iddia
(bu koşuda `supabase/` DEĞİŞMEZ; pgTAP yeniden koşulmaz). Migration YOK. Node 24.18.0, Electron 45.6.1 (kendi Node'u
24.23.0), supabase-js 2.118.0 (web ve masaüstünde aynı). Docker bugün KAPALI: kapanış kapısındaki web e2e için lider
Docker Desktop'ı başlatır.

## Kanıt (lider ölçtü, 2026-12-09; ölçüm betikleri atılabilir, depoya girmedi, çıktıları silindi)

| Olgu | Ölçüm |
|---|---|
| Sunucu programlarının kaynağı | `supabase/functions`: 16 program klasörü + `_shared` (11 dosya), 37 `.ts`. Çalışma anında Deno'dan yalnız `Deno.serve(…)` ve `Deno.env.get(…)` kullanılıyor (`SUPABASE_URL` 30, `SUPABASE_SERVICE_ROLE_KEY` 22, `SUPABASE_ANON_KEY` 15, `BEACON_MODE` 3, `CORS_EK_ORIGIN` 1 okuma). İthaller: `npm:@supabase/supabase-js@2.118.0` (20 yer), `npm:pdf-lib@^1.17.1` (3, biri dinamik), `npm:@pdf-lib/fontkit@^1.1.1` (1, dinamik); `jsr:` ve `http(s):` ithali 0. Üç paket `apps/desktop/package.json` bağımlılıklarında aynı sürümle kurulu |
| Derleme anında çeviri | `typescript` 6.0.3 `ts.transpileModule` (modül ESNext, hedef ES2023, `verbatimModuleSyntax`) 37 dosyayı 268 ms'de çevirdi, tanı 0. `npm:` belirteci 20 yerde çıplak pakete adına, göreli `.ts` ithali 74 yerde `.js`e çevrildi; çıktıda `npm:` ya da `.ts` ithali kalmadı. Çıktı `apps/desktop` altında durunca çıplak adlar `apps/desktop/node_modules`tan çözülüyor |
| Düz Node 24.18.0 | 16 program aynı süreçte 527 ms'de yüklendi; her biri `Deno.serve`i tam bir kez çağırdı. `OPTIONS` → 200; `Authorization` başlıksız `POST` → 401 (15 program), `lottery-verify` → 400 |
| Electron 45.6.1 ana süreci | süreç içi yükleme 16 / 16, 142 ms, aynı durum kodları · `utilityProcess.fork` 16 / 16, 173 ms · `worker_threads` 16 / 16, 140 ms. Üç yol da çalışıyor; seçim G2 |
| Sigorta `runAsNode` | KAPALI (Y6-3 G13): kabuk `ELECTRON_RUN_AS_NODE` ile çocuk süreç olarak başlatılamaz |
| Programların dışa isteği | `_shared/beacon.ts` kura rastgelelik kaynağına (`api.drand.sh`, `drand.cloudflare.com`) ve `_shared/magic-bytes.ts` imzalı dosya adresine `fetch` yapıyor. `BEACON_MODE` tanımsızken gerçek ağa çıkılır (yalnız tam olarak `test` değeri sahte imza üretir). Ana süreçteki `fetch`, pencerenin istek süzgecinden GEÇMEZ |
| Port sahibi | `netstat -ano -p TCP` 26 ms; `127.0.0.1:<port>` dinleme satırının son sütunu dinleyen sürecin numarası (kendi sürecimizle eşleşti). Durum sözcüğü (`LISTENING`) Windows diline göre değişir; ayrıştırma ona dayanmamalı |
| Oturumun köprüden verilmesi | supabase-js 2.118.0: `auth.storage` olarak verilen eşzamansız depo (`getItem` oturum JSON'unu döndürür; `storageKey: 'ilkadim-oturum'`, `detectSessionInUrl: false`) ile `getSession()` oturumu döndürüyor; olaylar `SIGNED_IN` + `INITIAL_SESSION`; ağ isteği 0, depoya yazma 0. Web ve masaüstü kopyasında aynı |
| Eşzamanlı köprü çağrısı | kum havuzlu preload'da `ipcRenderer.sendSync` değer döndürüyor |
| Şifreleme anahtarının diske yazılması (**yeni**) | Boş `userData` klasöründe `safeStorage.encryptStringAsync` 49 baytlık `v10…` verisi üretir; o anda `Local State` dosyası YOKTUR. Hemen `app.exit(0)` çağrılırsa dosya hiç yazılmaz ve aynı klasörle sonraki açılışta veri ÇÖZÜLEMEZ ("Error while decrypting the ciphertext…"). `app.quit()` ile ya da 3 sn bekleyip çıkınca `Local State` yazılır (490 bayt; `os_crypt.encrypted_key` 380 karakter) ve sonraki açılışta çözülür |
| Kökün kopyalanması (**yeni**) | `Local State`i yazılmış `userData` klasörü aynı Windows kullanıcısıyla başka yola kopyalanınca şifreli dosya kopyada da çözülüyor; boş klasörde çözülmüyor |
| Arayüzün `supabase.auth` kullanımı | `getSession` + `onAuthStateChange` (`hooks/use-session.tsx`), `getUser` (3 yer), `signInWithPassword`, `signOut` (3 yer: üst çubuk "Çıkış yap", `no-organization`, `hukuki-onay`), `updateUser`. Oturum kullanıcısından yalnız `session.user.id` ve `session.user.email` okunuyor |
| Arayüzün program çağrıları | `functions.invoke` 14 program adına 59 çağrı (16 programdan `manage-driver-documents` ve `manage-finance-documents` arayüzden çağrılmıyor; en çok `manage-lottery` 18). `manage-child` denetim sırası: `POST` dışı yöntem 405 → JSON olmayan gövde 400 → `Authorization` başlığı yok 401 → oturum doğrulaması → `action` alanı geçersiz 400 `gecersiz_girdi`. Gövde `{}` iken: başlıksız 401, geçerli oturumla 400 |
| Programların oturum doğrulaması | 11 programda `userClient.auth.getUser()` → `GET /auth/v1/user` isteği `SUPABASE_URL` adresine gider (ağ geçidine geri döner) |
| Tohum (`supabase/seed.sql`) | tek `auth.users` satırı ve tek `organization_members` satırı (`role = 'owner'`) |
| Kurulum yolu | `veritabaniniHazirla`: kurulum işareti varsa `mevcut`; işaret yok ama küme klasörü doluysa `yarimdan` (küme silinip baştan kurulur). Tam göç 30,6 sn (Y6-2). Sır üreten ürün kodu YOK (`vt-sirlari.ts` yalnız doğrular ve maskeler; testler sırları kendisi üretiyor) |
| Portlar | `Yollar.portlar` TERCİHTİR; `bosPortSec` doluysa başka port seçer. Ağ geçidinin adresi bu yüzden çalışma anında belli olur |
| Menü ve hata bileşeni | `nav-items.ts` 21 öğe. `role="alert"` dört bileşende var (`error-state`, `form-field`, `date-picker`, `uyari-kutusu`); hata durumunu tek başına bu rol ayırt ETMEZ |
| Mevcut e2e yardımcıları | `uygulamayiAc` kapanışı 4 sn bekler, sonra süreci öldürür; `ikinciOrnegiBaslat` çıkış kodu döndürür |
| Rastlantısal düşen test | `tests/surec-postgres.test.ts` "bayat postmaster.pid (ölü süreç numarası)": `cmd /c exit` çocuğunun numarasını "ölü" sayıyor; numara paralel koşan başka bir PostgreSQL'e yeniden verilince `durum()` `calisiyor` dönüyor |

## Lider kararları (onayda bağlayıcı; itiraz edilebilir)

- **G1 — Paketlerin içeriği plandaki taslaktan farklı (sapma).** Taslak: P1 ağ geçidi · P2 kabuk · P3 dikiş + oturum
  + arayüz → P4 yaşam döngüsü + derleme hattı + uçtan uca. Kart aynı dört paketi korur ama oturum mantığı P1'e
  (ağ geçidiyle aynı dosya kümesi), sırlar ve yollar P2'ye geçer; P3 yalnız köprü sözleşmesi, preload ve arayüz
  dikişidir (efor `medium`).
- **G2 — Sunucu programları derleme anında JavaScript'e çevrilir ve ANA SÜREÇTE çalışır (sapma: plan "ölçüm"
  diyordu; ölçüldü).** `arac/ef-derle.ts` `supabase/functions` ağacını `dist/ef` altına çevirir; çalışma anında
  yükleyici kancası, tip ayıklama ya da ayrı süreç YOKTUR. Gerekçe: üç yol da çalışıyor (Kanıt); süreç içi yol en
  sadesi, düz vitest ürünün AYNI yolunu sınar, paketli kipte ek risk taşımaz. Kabuğun arayüzü `(ad, Request) →
  Response` olduğu için ileride ayrı sürece taşınabilir. Ölçülmeyen: uzun PDF üretiminin ana süreci tıkayıp
  tıkamadığı (Y7, PDF programları dosyaya yazmaya başladığında).
- **G3 — `supabase/functions` DEĞİŞMEZ.** Derleyici kaynağı yalnız okur. Derleyici şunlarda HATA verir: çeviri
  tanısı · `jsr:` ya da `http(s):` ithali · çıktıda kalan `npm:` ya da `.ts` ithali · belirteçteki sürüm
  (`^` / `~` atılarak) `apps/desktop/package.json` bağımlılığındaki sürümle eşit değil.
- **G4 — Sırların üretimi ve saklanması Y6-4'e çekilir (sapma: plan Y6-5 P1 diyordu).** Gerekçe: sır saklanmadan
  aynı kök ikinci kez AÇILAMAZ ve "kapanıştan sonra sonraki açılış temiz" ölçütü ölçülemez; düz metin geliştirme
  dosyası ürün koduna test kapısı olurdu. Y6-4: `cekirdek/sirlar.ts` — üç sır üretilir, `GuvenliDepo` (Y6-3 A5) ile
  şifrelenip `<veriKoku>\sirlar.bin` dosyasına yazılır. **Y6-5 P1'de KALIR:** veri kökü izinleri (`icacls`), JWT
  gizlisinin veritabanı ayarından kaldırılması, `initdb` parola dosyasının yeri, "sırlar hiçbir dosyada düz metin
  değil" taraması (güvenlik girdileri 1 ve 2). Kurtarma anahtarı Y6-6.
- **G5 — Şifreleme anahtarı diske yazılmadan kurulum başlamaz (Kanıt).** Yeni sır dosyası yazıldıktan sonra
  `Local State` içinde `os_crypt.encrypted_key` görülene dek beklenir (100 ms aralık, en çok 10 sn); görülmezse sır
  dosyası silinir ve açılış hata verir — küme henüz kurulmamıştır. Sır dosyası çözülemiyorsa: kurulum işareti YOKSA
  sırlar yeniden üretilir (yarım küme zaten silinir); işaret VARSA açılış `SirHatasi` ile durur (veri korunur).
- **G6 — Oturum:** açılışta veritabanından `role = 'owner'` üyeliğinin kullanıcısı okunur. 0 satır → oturum yoktur,
  arayüz bugünkü giriş ekranını gösterir (Y6-5 sihirbazı bunun yerine geçer). 1'den çok satır → açılış hatası.
  Erişim belirteci 3 600 sn ömürlüdür; yenileme belirteci açılışta bir kez üretilir ve çalışma boyunca DEĞİŞMEZ
  (iki pencere aynı belirteci taşır; döndürme birini düşürürdü). Belirteçler diske YAZILMAZ: arayüz oturumu
  bellekte tutar ve köprüden ister; `localStorage`ta oturum anahtarı oluşmaz.
- **G7 — Ağ geçidi kimi kabul eder:** yalnız `127.0.0.1`de dinler · `Host` başlığı kendi adresi değilse 403
  (alan adı yeniden bağlama saldırısı) · `Origin` başlığı varsa ve `app://ilkadim` değilse 403 · `apikey` o
  açılışta üretilen anon ya da servis anahtarına zaman-sabit karşılaştırmayla eşit değilse 401 · servis anahtarı
  `Origin` taşıyan (pencereden gelen) istekte KABUL EDİLMEZ. Kilit kapısı (K-Y6-7) Y6-6'da eklenir.
- **G8 — Yollar:** `/rest/v1/*` → PostgREST · `/auth/v1/user`, `/auth/v1/token?grant_type=refresh_token`,
  `/auth/v1/logout` yerelde yanıtlanır, öbür `/auth/v1` yolları 404 · `/functions/v1/<ad>` → kabuk ·
  `/storage/v1/*` → 404 (dosya saklama Y7, K-Y6-11). İstek başına erişim günlüğü YOKTUR; yalnız 5xx ve üst akış
  hataları yazılır.
- **G9 — "Çıkış yap" ve parola değiştirme bu koşuda DEĞİŞMEZ.** "Çıkış yap" `/auth/v1/logout`a gider (204 döner),
  arayüz giriş ekranına düşer; sayfa yenilenince panel geri gelir. Parola değiştirme 404 alır. İkisi de Y6-6 P3'te
  "Şimdi kilitle" ve yerel parola ile değişir. Bilinen kalemdir; bu koşuda hata sayılmaz.
- **G10 — Programların günlüğü:** kabuk, bir program çalışırken yazılan `console.*` satırlarını yerel günlüğe
  `ef-cikti` olayıyla aktarır. Aktarmadan önce sırlar, `eyJ…` biçimli belirteçler, e-posta adresleri ve 11 haneli
  sayılar `***` olur; satır 1 000 karaktere kesilir (Y6-3 G14: günlük kişisel veri ve sır taşımaz).
- **G11 — Programların ortamı:** yalnız `SUPABASE_URL` (ağ geçidi adresi), `SUPABASE_ANON_KEY`,
  `SUPABASE_SERVICE_ROLE_KEY` verilir. `BEACON_MODE` ve `CORS_EK_ORIGIN` VERİLMEZ: kura çekilişi Y7'dir (K-Y6-11);
  ekran turu çekiliş BAŞLATMAZ. Ana süreçten dışa giden isteklerin kurala bağlanması Y7 kura kartının işidir.
- **G12 — Tohum yalnız paketsiz kipte ve `--tohum` argümanıyla uygulanır (sapma: Y6-3 G6 "ürün ortamdan yalnız
  `ILKADIM_VERI` okur" kuralına ek).** Gerekçe: plan bu koşunun sonunu "tohumlu geliştirme kökünde panel" diye
  tanımlıyor; sihirbaz Y6-5'te. Karar saf işlevdedir; paketli kipte argüman YOK SAYILIR ve bu testle kilitlenir.
  Yeni ortam değişkeni eklenmez.
- **G13 — Kapanış:** `before-quit` ilk çağrıda durdurulur, arka uç kapatılır (ağ geçidi → PostgREST →
  PostgreSQL; en çok 20 sn), sonra uygulama `app.quit()` ile DÜZGÜN kapanır (`app.exit` tarayıcı deposunu diske
  yazmadan çıkar — Kanıt). Beklenmeyen hatada (Y6-3 G12) önce arka uç durdurulmaya çalışılır, sonra 1 koduyla
  çıkılır. Windows oturumu kapanırken (`session-end`) durdurma başlatılır ama sonucu beklenemez; bu yolun ölçümü
  Y6-8 sanal makine turundadır.
- **G14 — Derleme hattı bu koşuda bir SIRADIR, yeni betik değildir:** `apps/web` `npm run build` → `apps/desktop`
  `npm run derle` (ana süreç + sunucu programları) → `npm run e2e`. Test altyapısı bayat web derlemesini reddeder
  (`apps/web/dist`, `apps/web/src` altındaki en yeni dosyadan eskiyse açık mesajla düşer). Derlemenin paketli
  kaynağa (`resources\web`) kopyalanması Y6-8 P1'dir.
- **G15 — Sayfadan açılan ikinci pencere açanla birlikte kapanmaya devam eder (`outlivesOpener` varsayılanı).**
  Yeni pencerede açılan uygulama içi sayfalar hukuki metinler ve kura sayfalarıdır; form taşımazlar. P4 davranışı
  gerçek ekranda ölçüp rapora yazar; ölçüm form taşıyan bir sayfa gösterirse karar kullanıcıya döner.
- **G16 — K-Y6-10 dosya saklama istisnaları: beklenen liste BOŞ.** Tohumda dosya satırı 1 tanedir ve açılışta dosya
  adresi isteyen liste yoktur. Ağ geçidi `/storage/v1` isteğini günlüğe `depolama-desteklenmiyor` olayıyla yazar;
  tur bu olayı görürse işçi DÜZELTMEZ, ekranı ve isteğin türünü raporlar. Listeye ekleme kullanıcı onayı ister.

## Arayüzler (paketler arası sözleşme; imzalar bağlayıcı)

**A1 — `src/cekirdek/yollar.ts` (P2 değiştirir):** `Yollar` arayüzüne iki alan eklenir; başka alan değişmez
(`portlar` nesnesine DOKUNULMAZ — P1'in testleri onu elle kuruyor).

```ts
sirDosyasi: string; // path.join(veriKoku, 'sirlar.bin')
gecitPortu: number; // TERCİH; paketsiz 54492, paketli 54482
```

**A2 — `src/cekirdek/sirlar.ts` (P2):**

```ts
export type SirHataTuru = 'depo-yok' | 'eksik' | 'cozulemedi' | 'kalici-degil';
export class SirHatasi extends Error { readonly tur: SirHataTuru }
export function sirlariYukleVeyaUret(girdi: {
  dosya: string;                  // yollar.sirDosyasi
  depo: GuvenliDepo;              // src/ana/guvenli-depo.ts (yalnız tip ithali)
  kurulumTamamMi: boolean;        // kurulum işareti var mı
  anahtarKaliciMi: () => boolean; // şifreleme anahtarı diske yazıldı mı (G5)
  bekle?: (ms: number) => Promise<void>;
}): Promise<{ sirlar: VeritabaniSirlari; yeniUretildi: boolean }>;
```

- Depo kullanılamıyorsa `depo-yok`.
- Dosya var, çözülüyor ve içerik geçerliyse (`sirlariDogrula`) döner; `yenidenSifrele` gelirse yeniden şifrelenip
  yazılır.
- Dosya yok / çözülemiyor / bozuk: `kurulumTamamMi` ise `eksik` ya da `cozulemedi`; değilse yeni sır üretilir.
- Üretim: `crypto.randomBytes`, alfabe `[A-Za-z0-9_-]`; `postgresParolasi` 32, `authenticatorParolasi` 32,
  `jwtGizlisi` 48 karakter. İçerik `{ "s": 1, … }` JSON'udur; şifrelenir, `<dosya>.tmp`ye yazılır, `rename` edilir.
  Sonra `anahtarKaliciMi()` 100 ms aralıkla en çok 10 sn yoklanır; olmazsa dosya silinir ve `kalici-degil`.
- Hata mesajı ve günlük sır, şifreli veri ya da dosya içeriği TAŞIMAZ.

**A3 — `arac/ef-derle.ts` (P2):**

```ts
export interface EfDerlemeSonucu { dosyaSayisi: number; programlar: string[] }
export function efDerle(girdi: {
  kaynakDizini: string;                  // <depo>\supabase\functions
  hedefDizini: string;                   // apps\desktop\dist\ef
  bagimliliklar: Record<string, string>; // apps/desktop/package.json "dependencies"
}): EfDerlemeSonucu;
```

Hedef önce silinir. `.ts` dışındaki dosyalar ve `*.test.ts` atlanır. Çıktı düzeni: `<hedef>\<program>\index.js`,
`<hedef>\_shared\*.js`. Kurallar G3. Doğrudan çalıştırılınca (`node arac/ef-derle.ts`) stdout
`EF_DERLE dosya=<n> program=<n>`, hata durumunda stderr'de dosya adı + neden ve çıkış 1. `package.json`:
`"derle": "tsc -p tsconfig.derleme.json && node arac/ef-derle.ts"`.

**A4 — `src/cekirdek/ef-kabuk.ts` (P2):**

```ts
export interface EfKabugu {
  readonly adlar: readonly string[];
  cagir(ad: string, istek: Request): Promise<Response>; // bilinmeyen ad hata fırlatır
}
export function efKabuguKur(girdi: {
  efDizini: string;
  ortam: Readonly<Record<string, string>>;
  gunluk: Gunluk;
  gizliler: readonly string[]; // günlüğe aktarılırken *** olacak değerler
}): Promise<EfKabugu>;
```

- Programlar: `efDizini` altında adı `_` ile başlamayan ve `index.js` taşıyan klasörler; 0 ise hata.
- `globalThis.Deno` yalnız iki üye taşır: `env.get(ad)` (`ortam`dan; yoksa `undefined`) ve `serve(isleyici)`.
- Programlar sırayla ithal edilir (dosya adresine her kurulumda değişen bir sorgu eklenir ki aynı süreçte ikinci
  kurulum modül önbelleğine takılmasın). Bir program `serve`i hiç çağırmazsa ya da birden çok çağırırsa hata (adıyla).
- `cagir` işleyiciyi `AsyncLocalStorage` bağlamında koşturur. İşleyici fırlatırsa ya da `Response` döndürmezse:
  günlük `ef-hata` (program, hata adı) + `500` `{"error":"bilinmeyen"}`.
- `console.error / warn / log / info / debug` bağlam İÇİNDEYKEN `gunluk.uyari('ef-cikti', { program, duzey, satir })`a
  gider (G10 maskelemesiyle); bağlam dışında özgün davranış sürer.

**A5 — `src/cekirdek/gecit/` (P1):**

```ts
// jwt.ts
export function jwtImzala(yuk: Record<string, unknown>, gizli: string): string; // HS256
export function jwtDogrula(belirtec: string, gizli: string, simdi?: () => number):
  { gecerli: true; yuk: Record<string, unknown> } | { gecerli: false }; // imza, alg, exp
export function anahtarlariUret(girdi: { jwtGizlisi: string; simdi?: () => number }): { anon: string; servis: string };

// oturum.ts
export interface OturumKullanicisi { id: string; eposta: string; olusturulma: string }
export interface Oturum {
  access_token: string; refresh_token: string; token_type: 'bearer';
  expires_in: number; expires_at: number;
  user: { id: string; aud: 'authenticated'; role: 'authenticated'; email: string;
          app_metadata: Record<string, unknown>; user_metadata: Record<string, unknown>; created_at: string };
}
export interface OturumYoneticisi {
  oturumAl(): Oturum | null;                         // sahip yoksa null; kalan ömür 5 dk'dan azsa yeni erişim belirteci
  yenile(yenilemeBelirteci: string): Oturum | null;  // belirteç tutmuyorsa null
  kullaniciyiDogrula(erisimBelirteci: string): Oturum['user'] | null;
}
export function oturumYoneticisi(girdi: {
  kullanici: OturumKullanicisi | null; jwtGizlisi: string;
  simdi?: () => number; rastgele?: (bayt: number) => Buffer;
}): OturumYoneticisi;
export function sahibiOku(psql: PostgresDenetcisi['psql']): Promise<OturumKullanicisi | null>; // 1'den çok satır → hata

// cors.ts
export function corsBasliklari(girdi: { izinliKoken: string; istenenBasliklar: string | undefined }): Record<string, string>;

// gecit.ts
export interface Gecit { readonly adres: string; readonly port: number; kapat(): Promise<void> }
export function gecidiBaslat(girdi: {
  tercihPort: number;      // doluysa işletim sisteminin verdiği porta düşer
  izinliKoken: string;     // 'app://ilkadim'
  postgrestPortu: number;
  anahtarlar: { anon: string; servis: string };
  oturum: OturumYoneticisi;
  efCagir: (ad: string, istek: Request) => Promise<Response | null>; // null: böyle program yok
  gunluk: Gunluk;
}): Promise<Gecit>;
```

- **Belirteçler:** anon `{ role: 'anon', iss: 'ilkadim', iat, exp: iat + 10 yıl }`; servis aynı, `role:
  'service_role'`. Erişim belirteci: `iss`, `aud: 'authenticated'`, `role: 'authenticated'`, `sub`, `email`, `iat`,
  `exp` (iat + 3 600), `aal: 'aal1'`, `session_id`, `app_metadata: { provider: 'email' }`, `user_metadata: {}`.
- **`sahibiOku`:** `public.organization_members` (`role = 'owner'`) ile `auth.users` birleşimini TEK satır JSON
  olarak okur (`json_agg`); `psql` hata verirse fırlatır.
- **İstek sırası (bağlayıcı):** (1) `Host` `127.0.0.1:<port>` değilse 403 · (2) `Origin` var ve `izinliKoken`
  değilse 403, CORS başlığı YAZILMAZ · (3) `OPTIONS` → 204 + CORS (`apikey` istemez) · (4) `apikey` denetimi (G7)
  → 401 · (5) yönlendirme.
- **`/rest/v1/…`:** önek soyulur, sorgu korunur. İstekten `host`, `origin`, `apikey` ve bağlantıya özgü başlıklar
  (`connection`, `keep-alive`, `proxy-*`, `transfer-encoding`, `upgrade`, `te`, `trailer`) düşer; `Authorization`
  aynen geçer, yoksa `Bearer <anon>` eklenir. Yanıttan `access-control-*` ve bağlantıya özgü başlıklar düşer; gövde
  akıtılır. Üst akışa bağlantıda canlı tutma KAPALIDIR.
- **`/auth/v1`:** `GET /user` → 200 kullanıcı ya da 401 · `POST /token?grant_type=refresh_token` (gövde
  `{ refresh_token }`) → 200 oturum ya da 400 · `POST /logout` → 204 · gerisi 404.
- **`/functions/v1/<ad>`:** ad `^[a-z0-9-]+$`; gövde en çok 10 MB tamponlanır; `efCagir` `null` ise 404; yanıtın
  `access-control-*` başlıkları düşer.
- **`/storage/v1/…`:** 404 + günlük `depolama-desteklenmiyor` (çalışma başına bir kez; yol günlüğe YAZILMAZ).
- **Hatalar:** gövde `{ "code": "<kod>", "message": "<kod>" }`; kodlar `gecit-yasak`, `gecit-yetkisiz`,
  `gecit-desteklenmiyor`, `gecit-bulunamadi`, `gecit-buyuk-govde` (25 MB üstü, 413), `gecit-ust-akis` (502),
  `gecit-zaman-asimi` (60 sn, 504). Kullanıcıya gösterilecek metin DEĞİLDİR. Üst akışa bağlanılamazsa gövdesiz
  `GET` / `HEAD` bir kez yinelenir. 5xx ve üst akış hatası günlüğe `gecit-hata` (yol öneki + durum) olarak düşer.
- **CORS (kökeni eşleşen her yanıtta):** `Access-Control-Allow-Origin: app://ilkadim` · `Vary: Origin` ·
  `Access-Control-Allow-Methods: GET, POST, PATCH, PUT, DELETE, HEAD, OPTIONS` · `Access-Control-Allow-Headers`:
  isteğin `access-control-request-headers` değeri, yoksa `authorization, apikey, content-type, x-client-info,
  prefer, range, accept-profile, content-profile` · `Access-Control-Expose-Headers: content-range,
  preference-applied, content-profile, location` · `Access-Control-Max-Age: 600` ·
  `Access-Control-Allow-Private-Network: true`.
- `kapat()` yeni bağlantı almaz, açık bağlantıları 2 sn sonra keser; yinelenebilir.

**A6 — Port sahibi (P1; güvenlik girdisi 3):** `src/cekirdek/surec/ortak.ts`

```ts
export function dinleyenSurec(port: number): Promise<number | null>; // 127.0.0.1:<port> ya da 0.0.0.0:<port> dinleyen süreç
```

`netstat -ano -p TCP` çıktısı `ansiCoz` ile okunur; dinleme satırı durum sözcüğüyle DEĞİL, uzak adresin `0.0.0.0:0`
olmasıyla tanınır. `postgrestDenetcisi` ve `postgresDenetcisi` girdilerine isteğe bağlı `dinleyenSurec?: typeof
dinleyenSurec` eklenir (yalnız sınamada sahtesi verilir).

- PostgREST: `GET /` 200'den sonra çocuk yaşıyor VE `dinleyenSurec(port)` çocuğun süreç numarası olmalı; değilse
  çocuk durdurulur ve `SurecHatasi`.
- PostgreSQL: başlatmadan sonra `dinleyenSurec(port)`, `postmaster.pid` dosyasının ilk satırındaki numara olmalı;
  değilse sunucu durdurulur ve `SurecHatasi`. (Ölçüm farklı bir numara gösterirse işçi DURUR ve lidere sorar.)

**A7 — Köprü sözleşmesi (P3):**

```ts
// packages/shared/src/masaustu-kopru.d.ts — eklenenler
export interface MasaustuBaglantisi { adres: string; anonAnahtar: string }
export interface MasaustuOturumu { /* A5 Oturum ile AYNI alanlar */ }
export interface IlkadimKoprusu {
  readonly surum: string;
  readonly baglanti: MasaustuBaglantisi | null;
  oturumAl(): Promise<MasaustuOturumu | null>;
  pdfKaydet(istek: PdfKaydetIstegi): Promise<KaydetSonucu>;
}

// apps/desktop/src/ana/kopru-kanallari.ts
export const KANALLAR = {
  pdfKaydet: 'ilkadim:pdf-kaydet',
  baglanti: 'ilkadim:baglanti',   // eşzamanlı (sendSync)
  oturumAl: 'ilkadim:oturum-al',  // invoke
} as const;

// apps/desktop/src/ana/kopruler/baglanti.ts
export function baglantiKoprusunuBagla(baglam: {
  gunluk: Gunluk;
  baglanti: MasaustuBaglantisi;
  oturumAl: () => MasaustuOturumu | null;
}): void;
```

- Preload `baglanti` değerini yüklenirken `ipcRenderer.sendSync` ile alır; anahtar komut satırına KONMAZ.
- Ana süreç her iki kanalda göndereni `gonderenUygunMu` ile denetler: uygun değilse `baglanti` için `null`,
  `oturumAl` için `null` döner ve günlüğe `reddedildi` düşer. Belirteç ve anahtar günlüğe yazılmaz.

**A8 — Arayüz dikişi (P3):**

```ts
// apps/web/src/lib/masaustu.ts
export function masaustuKoprusu(): IlkadimKoprusu | null; // window.ilkadim ?? null
export function masaustuMu(): boolean;
export function masaustuOturumDeposu(kopru: IlkadimKoprusu): {
  getItem(anahtar: string): Promise<string | null>;
  setItem(anahtar: string, deger: string): Promise<void>;
  removeItem(anahtar: string): Promise<void>;
};
export const OTURUM_ANAHTARI = 'ilkadim-oturum';
```

- Depo bellektedir. `getItem(OTURUM_ANAHTARI)`: bellekte değer varsa onu; yoksa `kopru.oturumAl()` — `null` ise
  `null`, değilse JSON metni (belleğe de konur). Başka anahtarlar yalnız bellekte tutulur. `removeItem` belleği siler
  (sonraki `getItem` köprüye yeniden sorar — G9).
- `lib/supabase.ts`: köprü VARSA `createClient(baglanti.adres, baglanti.anonAnahtar, { auth: { storage,
  storageKey: OTURUM_ANAHTARI, detectSessionInUrl: false } })`; köprü var ama `baglanti` `null` ise hata fırlatır;
  köprü YOKSA bugünkü ortam değişkeni yolu satırı satırına korunur. `use-session.tsx`, `guards.tsx` ve başka hiçbir
  arayüz dosyası DEĞİŞMEZ.

**A9 — Arka uç (P4):** `src/cekirdek/arka-uc.ts` (Electron ithal ETMEZ)

```ts
export interface ArkaUc {
  readonly baglanti: { adres: string; anonAnahtar: string };
  readonly kurulum: GocSonucu['kurulum'];
  oturumAl(): Oturum | null;
  durdur(): Promise<void>; // ağ geçidi → PostgREST → PostgreSQL; yinelenebilir, hata fırlatmaz
}
export function arkaUcuBaslat(girdi: {
  yollar: Yollar; depo: GuvenliDepo; anahtarKaliciMi: () => boolean; gunluk: Gunluk;
  efDizini: string; izinliKoken: string;
  tohumDosyasi?: string; ilerleme?: (olay: GocOlayi) => void;
}): Promise<ArkaUc>;
```

Sıra: sırlar (A2) → `veritabaniniHazirla` → PostgREST → `sahibiOku` → ağ geçidi (`efCagir` kabuğu sonradan bağlayan
kapanıştır) → kabuk (`SUPABASE_URL` ağ geçidi adresi). Herhangi bir adım hata verirse o ana dek başlatılanlar TERS
sırayla durdurulur ve hata yeniden fırlatılır. Günlük olayları: `arka-uc-basliyor`, `arka-uc-hazir` (kurulum,
uygulanan migration, program sayısı, süre), `oturum-yok`, `arka-uc-durdu` (süre), `arka-uc-hatasi`.

**A10 — Açılış kuralları (P4; saf):** `src/ana/kurallar/baslatma.ts`

```ts
export function tohumKarari(girdi: { paketli: boolean; argumanlar: readonly string[]; depoKoku: string;
  dosyaVarMi: (yol: string) => boolean }): string | null; // yalnız paketsiz + '--tohum' + dosya varsa <depo>\supabase\seed.sql
export function yerelDurumdaAnahtarVarMi(metin: string | null): boolean; // Local State JSON'unda os_crypt.encrypted_key
```

**A11 — Test altyapısı (P4 değiştirir):** `tests/e2e/yardimci/uygulama.ts`

```ts
export function uygulamayiAc(secenek?: { sablon?: 'bos' | 'tohumlu'; veriKoku?: string; argumanlar?: string[] }): Promise<AcikUygulama>;
export function kosVeBekle(veriKoku: string, argumanlar: string[]): Promise<{ cikisKodu: number | null; stderr: string }>;
```

- `playwright.config.ts` `globalSetup` iki şablon kök kurar (`os.tmpdir()` altında): `bos` (tohumsuz; sahip yok →
  giriş ekranı) ve `tohumlu` (`--tohum`). Her biri uygulama gerçekten açılıp ilk sayfa yüklendikten sonra DÜZGÜN
  kapatılarak üretilir; `globalTeardown` siler. Önbellek YOKTUR (her koşuda yeniden kurulur).
- `uygulamayiAc`: `veriKoku` verilmemişse şablon (varsayılan `bos`) yeni bir geçici köke kopyalanır (uygulama
  kapalıyken; `Local State` ve `sirlar.bin` birlikte gelir — Kanıt). Kapanma süresi 4 sn'den 30 sn'ye çıkar.
- `globalSetup` bayat web derlemesini reddeder (G14) ve `dist/ef` altında 16 program yoksa düşer.
- **İlk adım ölçümü (P4):** kopyalanan kökte PostgreSQL kümesi açılıyor mu. Açılmıyorsa işçi DURUR ve lidere sorar.

## Ortak kurallar (her brief'e birebir girer)

- Bu projede işçi alt oturumsun, takım lideri değilsin; kodu sen yazarsın. Yalnız paketinin dosya listesine dokun;
  başka dosya gerekiyorsa ya da kart belirsizse tahmin yürütme — dur ve lidere sor.
- Depo dosyalarını yalnız Edit / Write aracıyla değiştir; scratchpad serbest. Depo dosyası için Bash heredoc ile
  taslak YAZMA, `sed -i` KULLANMA. Commit, dal değişimi, push, `npm install`, `supabase db reset`,
  `electron-builder` ve `graphify update` KOŞMA. `apps/web` içinde `npm run build` yalnız brief açıkça izin
  veriyorsa koşulur. Alt ajan ya da yeni oturum başlatma.
- `apps/desktop` kuralları (Y6-1 kartı G1): TypeScript, göreli ithaller `.ts` uzantısıyla; `enum`, `namespace`,
  kurucu parametre özelliği yok; yeni npm paketi yok (12 paket kilitli). Electron yalnız `node arac/electron-kos.ts`
  ya da test yardımcısıyla açılır; paketlenmiş `IlkAdim.exe` ASLA çalıştırılmaz.
- `supabase/` ve `spike/` ağaçları yalnız OKUNUR.
- Önce test: her davranış için test önce KIRMIZI görülür, sonra geçirilir; raporda kırmızı çıktının özeti yer alır.
- Arayüzde ya da iletişim kutusunda görünen her metin `ANA_MESAJLAR`dan (arayüzde i18n anahtarından) gelir. Yoruma
  satır numarası yazılmaz (simge adı yazılır).
- Gizlilik kuralı ÜRÜNÜN günlük dosyası ve hata mesajları içindir: sır, belirteç, anahtar, e-posta adresi ve dosya
  adı oraya yazılmaz. Senin raporun eksiksiz olur; yalnız sır ve belirteç DEĞERLERİNİ rapora da yazma (adını yaz).
- Başlattığın her süreci kapat; koşu sonunda `tasklist` ile `electron.exe`, `postgres.exe` ve `postgrest.exe`
  kalmadığını göster (başka bir paketin o an koşan testine ait süreçleri öldürme; süreç numarasıyla ayırt et).
- Bitince `apps/desktop` içinde `npm run typecheck`, `npm run lint` ve hedefli `npx vitest run <dosya>` koş. `tsc`
  başka paketin yarım işinden hata verirse o dosyaya dokunma, raporla.
- Rapor: değişen dosyaların tam listesi · kabul tablosundaki her satır için komut + çıktı özeti · kırmızı görülen
  testler · karttan sapma (varsa, gerekçesiyle) · kapsam dışı bulgular.

## P1 — Ağ geçidi, oturum, port sahibi (Opus 5.5, efor `high`; Evre A)

**Dosyalar (tam liste):**

| Dosya | Durum | İçerik |
|---|---|---|
| `apps/desktop/src/cekirdek/gecit/jwt.ts` · `oturum.ts` · `cors.ts` · `gecit.ts` | yeni | A5 |
| `apps/desktop/tests/gecit-jwt.test.ts` · `gecit-oturum.test.ts` · `gecit-cors.test.ts` · `gecit.test.ts` · `gecit-istemci.test.ts` | yeni | A5 |
| `apps/desktop/src/cekirdek/surec/ortak.ts` · `postgrest.ts` · `postgres.ts` | değişir | A6 |
| `apps/desktop/tests/surec-ortak.test.ts` · `surec-postgrest.test.ts` · `surec-postgres.test.ts` | değişir | A6 + rastlantısal testin sağlamlaştırılması |

`gecit.test.ts` üst akış olarak testin açtığı sahte bir HTTP sunucusunu kullanır (gerçek PostgREST gerekmez).
`gecit-istemci.test.ts` gerçek supabase-js istemcisini ağ geçidine bağlar (yine sahte üst akışla).

**Kabul ölçütleri** (komutlar `apps/desktop` içinde):

| # | Komut | Beklenen |
|---|---|---|
| 1 | `npx vitest run tests/gecit-jwt.test.ts` | geçer; ayrı testler: imzala → doğrula gidiş-dönüşü · başka gizliyle imza reddi · süresi geçmiş belirteç reddi · `alg: none` ve `alg: HS512` başlıklı belirteç reddi · üç parçalı olmayan / bozuk base64 girdi reddi (hata fırlatmadan) · `anahtarlariUret` iki farklı belirteç verir, rolleri `anon` ve `service_role` |
| 2 | `npx vitest run tests/gecit-oturum.test.ts` | geçer; kullanıcı `null` iken `oturumAl()` `null` · erişim belirtecinin iddiaları A5'teki listeyle birebir, `exp − iat` 3 600 · kalan ömür 5 dk'nın altına inince `oturumAl()` yeni erişim belirteci verir, yenileme belirteci AYNI kalır · `yenile` doğru belirteçle oturum, yanlış belirteçle `null` · `kullaniciyiDogrula` süresi geçmiş ve anon belirteçte `null` · `sahibiOku` sahte `psql` ile: 0 satır `null`, 1 satır kullanıcı, 2 satır hata, `psql` hatası hata |
| 3 | `npx vitest run tests/gecit-cors.test.ts` | geçer; A5'teki yedi başlık birebir; istenen başlık listesi verilince aynen yansır |
| 4 | `npx vitest run tests/gecit.test.ts` | geçer; her satır ayrı test: yanlış `Host` 403 · yabancı `Origin` 403 ve yanıtta `access-control-allow-origin` YOK · `OPTIONS` 204 + CORS (`apikey`siz) · `apikey`siz ve yanlış `apikey` 401 · servis anahtarı `Origin` ile 401, `Origin`siz 200 · `/rest/v1/x?select=a` üst akışa `/x?select=a` olarak gider, `apikey` ve `origin` başlıkları üst akışa ULAŞMAZ, `Authorization` aynen ulaşır (yoksa `Bearer <anon>`) · üst akışın `access-control-allow-origin: *` başlığı yanıtta `app://ilkadim` olur · `content-range` başlığı yanıta geçer · `/auth/v1/user` geçerli belirteçle 200, bozukla 401 · yenileme 200 / 400 · `/auth/v1/logout` 204 · `/auth/v1/signup` 404 · `/functions/v1/a-b` `efCagir`e `Request` olarak ulaşır (yöntem, gövde, `Authorization`), `null` dönünce 404, `Büyük_AD` 404 · `/storage/v1/object/x` 404 ve günlükte `depolama-desteklenmiyor` TEK satır (iki istekte de), yol günlükte YOK · `/baska` 404 · 25 MB üstü gövde 413 · kapalı üst akış 502 ve günlükte `gecit-hata` · başarılı istekte günlüğe satır DÜŞMEZ · `kapat()` sonrası port kapalı, ikinci `kapat()` hata vermez · tercih edilen port doluyken başka portta açılır |
| 5 | `npx vitest run tests/gecit-istemci.test.ts` | geçer; supabase-js istemcisi (özel bellek deposu + `oturumAl()` çıktısı) ile: `auth.getSession()` oturumu verir · `auth.getUser()` kullanıcıyı verir · `from('x').select('*', { count: 'exact' })` sahte üst akışın verdiği sayıyı okur · `functions.invoke('a')` kabuk taklidinin yanıtını alır · `auth.refreshSession()` yeni erişim belirteci getirir |
| 6 | `npx vitest run tests/surec-ortak.test.ts` | geçer; `dinleyenSurec`: testin açtığı dinleyicide `process.pid`, kullanılmayan portta `null`; ayrıştırıcı durum sözcüğü Türkçe (`DİNLENİYOR`) olan örnek çıktıyla da doğru süreç numarasını verir |
| 7 | `npx vitest run tests/surec-postgrest.test.ts tests/surec-postgres.test.ts` | geçer; yeni testler: sahte `dinleyenSurec` başka numara dönünce `baslat` `SurecHatasi` verir ve çocuk süreç KALMAZ (PostgREST ve PostgreSQL için ayrı ayrı); gerçek `dinleyenSurec` ile mevcut bütün testler yeşil |
| 8 | "bayat postmaster.pid (ölü süreç numarası)" testi | artık çıkmış bir çocuğun numarasının boş kalacağına DAYANMAZ (ör. Windows'ta süreç numarası olamayacak bir sayı kullanır); `npx vitest run tests/surec-postgres.test.ts` art arda 5 koşuda ve tam `npx vitest run` art arda 3 koşuda yeşil |
| 9 | `grep -rn "from 'electron'" src/cekirdek/gecit src/cekirdek/surec` | çıktı yok |
| 10 | `npm run typecheck` · `npm run lint` · `npx vitest run tests/ana-bekcisi.test.ts` | 0 hata · 0 hata · geçer (başka paketin yarım dosyasından gelen hata ayrı raporlanır) |

## P2 — Sunucu programı derleyicisi ve kabuğu, sırlar, yollar (Opus 5.5, efor `high`; Evre A)

**Dosyalar (tam liste):**

| Dosya | Durum | İçerik |
|---|---|---|
| `apps/desktop/src/cekirdek/yollar.ts` · `apps/desktop/tests/yollar.test.ts` | değişir | A1 |
| `apps/desktop/src/cekirdek/sirlar.ts` · `apps/desktop/tests/sirlar.test.ts` | yeni | A2 |
| `apps/desktop/arac/ef-derle.ts` · `apps/desktop/tests/ef-derle.test.ts` | yeni | A3 |
| `apps/desktop/src/cekirdek/ef-kabuk.ts` · `apps/desktop/tests/ef-kabuk.test.ts` | yeni | A4 |
| `apps/desktop/tests/fikstur/ef/` (küçük örnek programlar; işçi adlandırır) | yeni | derleyici ve kabuk testlerinin girdisi |
| `apps/desktop/package.json` | değişir | YALNIZ `derle` betiği (A3); bağımlılıklar ve öbür betikler değişmez |

Gerçek 16 programı yükleyen test, çıktıyı `apps/desktop/.bin/ef-test-<rastgele>/` altına derler (git dışı; çıplak
paket adları ancak `apps/desktop` altında çözülür) ve sonunda siler.

**Kabul ölçütleri** (komutlar `apps/desktop` içinde):

| # | Komut | Beklenen |
|---|---|---|
| 1 | `npx vitest run tests/yollar.test.ts` | geçer; `sirDosyasi` `<veriKoku>\sirlar.bin` ile biter; `gecitPortu` paketsiz 54492, paketli 54482; `portlar` nesnesi ve eski testlerin hiçbiri değişmedi |
| 2 | `npx vitest run tests/sirlar.test.ts` | geçer; sahte depo ile ayrı testler: dosya yok + kurulum yok → üretir (`yeniUretildi: true`), üç sır `sirlariDogrula`dan geçer, dosya diskte açık metni İÇERMEZ · ikinci çağrı aynı sırları `yeniUretildi: false` ile verir · `anahtarKaliciMi` hep `false` → `kalici-degil` ve dosya SİLİNMİŞ · iki yoklamadan sonra `true` → başarı · dosya bozuk + kurulum yok → yeniden üretir · dosya bozuk + kurulum var → `cozulemedi` · dosya yok + kurulum var → `eksik` · depo kullanılamıyor → `depo-yok` · `yenidenSifrele: true` → dosya yeniden yazılır · geçici dosya (`.tmp`) hiçbir yolda geride kalmaz · fırlatılan hiçbir mesaj sır değeri içermez |
| 3 | `npx vitest run tests/ef-derle.test.ts` | geçer; örnek ağaçla ayrı testler: `npm:paket@1.2.3` → `paket`, `npm:@a/b@^1.0.0/alt` → `@a/b/alt`, göreli `./x.ts` ve `../_shared/y.ts` → `.js`, dinamik `import('npm:…')` de çevrilir · `*.test.ts` ve `.ts` olmayan dosya atlanır · hedefteki eski dosya silinir · hata testleri: `jsr:` ithali, `https:` ithali, sürümü `bagimliliklar`la uyuşmayan belirteç, bağımlılıklarda hiç olmayan paket — her biri dosya adını içeren hata |
| 4 | `npm run derle` | 0 hata; stdout `EF_DERLE dosya=37 program=16`; `dist/ef/manage-child/index.js` ve `dist/ef/_shared/` var; `grep -rlE "from 'npm:\|\\.ts'" dist/ef` çıktı vermez |
| 5 | `npx vitest run tests/ef-kabuk.test.ts` | geçer; örnek programlarla ayrı testler: `adlar` klasör adlarıdır, `_shared` listede yok · `Deno.env.get` verilen ortamı okur, olmayan ad `undefined` · `serve` çağırmayan program hata · iki kez çağıran program hata · fırlatan işleyici → 500 `{"error":"bilinmeyen"}` ve günlükte `ef-hata` · `Response` dışı dönüş → 500 · bağlam içi `console.error` günlüğe `ef-cikti` olarak düşer; satırdaki sır, `eyJ…` belirteci, e-posta ve 11 haneli sayı `***` olur; 1 000 karakterde kesilir · bağlam DIŞINDAKİ `console.error` günlüğe düşmez · eşzamanlı iki çağrının satırları doğru program adını taşır · aynı süreçte ikinci `efKabuguKur` yeniden yükler |
| 6 | aynı dosyada gerçek programlar | `supabase/functions` derlenip yüklenir: `adlar.length` 16; her programa `OPTIONS` 200; `Authorization` başlıksız, gövdesi `{}` olan `POST` 15 programda 401, `lottery-verify`de 400; test ağa ÇIKMAZ (programlara verilen `SUPABASE_URL` kapalı bir yerel porttur) |
| 7 | `git status --short ../../supabase` | çıktı yok |
| 8 | `grep -rn "from 'electron'" src/cekirdek/sirlar.ts src/cekirdek/ef-kabuk.ts arac/ef-derle.ts \| grep -v "import type"` | çıktı yok |
| 9 | `npm run typecheck` · `npm run lint` · `npx vitest run tests/paket-bekcisi.test.ts tests/ana-bekcisi.test.ts` | 0 hata · 0 hata · geçer |
| 10 | `git status --short package-lock.json` | çıktı yok |

## P3 — Dikiş: köprü sözleşmesi, preload, arayüz (Opus 5.5, efor `medium`; Evre A)

**Dosyalar (tam liste):**

| Dosya | Durum | İçerik |
|---|---|---|
| `packages/shared/src/masaustu-kopru.d.ts` | değişir | A7 |
| `apps/desktop/src/ana/kopru-kanallari.ts` · `apps/desktop/src/onyukleme/onyukleme.cts` | değişir | A7 |
| `apps/desktop/src/ana/kopruler/baglanti.ts` | yeni | A7 |
| `apps/web/src/lib/masaustu.ts` · `apps/web/tests/lib/masaustu.test.ts` | yeni | A8 |
| `apps/web/src/lib/supabase.ts` · `apps/web/tests/lib/supabase.test.ts` | değişir | A8 |

`src/ana/kopruler/bagla.ts` ve `src/ana/giris.ts` bu paketin DEĞİLDİR (P4 bağlar). Arayüzde görünen metin
eklenmez; `frontend-design` becerisi bu pakette gerekmez (bileşen ve ekran değişmiyor).

**Kabul ölçütleri:**

| # | Komut | Beklenen |
|---|---|---|
| 1 | `apps/web`: `npx vitest run tests/lib/masaustu.test.ts` | geçer; `window.ilkadim` yokken `masaustuKoprusu()` `null`, `masaustuMu()` `false` · depo: ilk `getItem(OTURUM_ANAHTARI)` köprüye BİR kez sorar ve JSON metni döner; ikinci çağrı köprüye sormaz · köprü `null` dönerse `null` · `setItem` sonrası `getItem` yazılanı verir · `removeItem` sonrası `getItem` köprüye yeniden sorar · başka anahtar köprüye HİÇ sormaz · depo `localStorage`a ve `sessionStorage`a yazmaz (casusla ölçülür) |
| 2 | `apps/web`: `npx vitest run tests/lib/supabase.test.ts` | geçer; eski 3 test duruyor; yeni testler: köprü varken `createClient` köprünün adresi ve anon anahtarıyla, `auth.storageKey` `ilkadim-oturum`, `auth.detectSessionInUrl` `false` ve özel depoyla çağrılır; ortam değişkenleri TANIMSIZKEN de hata fırlatmaz · köprü var ama `baglanti` `null` → hata · köprü yokken davranış eski testlerdekiyle aynı |
| 3 | `apps/web`: `npx tsc --noEmit` · `npm run lint` | 0 hata · 0 hata |
| 4 | `apps/web`: `npx vitest run tests/satir-atif-bekcisi.test.ts tests/rol-kalinti-bekcisi.test.ts tests/firebase-guard.test.ts` | geçer |
| 5 | `apps/desktop`: `npm run derle` sonrası `grep -c "require(" dist/onyukleme/onyukleme.cjs` | `1` |
| 6 | `apps/desktop`: `npx vitest run tests/ana-bekcisi.test.ts` | geçer (B4: preload'daki kanal dizeleri `KANALLAR` ile aynı küme — üç kanal) |
| 7 | preload ve `baglantiKoprusunuBagla`nın scratchpad'deki küçük bir Electron betiğiyle sınanması (depoya girmez; `userData` scratchpad'e ayarlanır) | kum havuzlu pencerede `window.ilkadim.baglanti` betiğin verdiği nesneye eşit · `await window.ilkadim.oturumAl()` betiğin verdiği nesneye eşit · sayfada `require` ve `process` tanımsız · `ipcRenderer` sayfaya açılmamış · uygun olmayan gönderende (`data:` sayfası) `baglanti` `null`; betik ve çıktısı raporda |
| 8 | `apps/desktop`: `npm run typecheck` · `npm run lint` | 0 hata (başka paketin yarım dosyasından gelen hata ayrı raporlanır) |
| 9 | `git diff --stat -- apps/web/src` | yalnız `lib/masaustu.ts` (yeni) ve `lib/supabase.ts` |
| 10 | `tasklist //FI "IMAGENAME eq electron.exe"` | bu paketin açtığı süreç yok |

## P4 — Arka uç, yaşam döngüsü, uçtan uca (Opus 5.5, efor `high`; Evre B)

Bu pakette `apps/web` içinde `npm run build` koşmaya İZİN VARDIR (yalnız `dist` bayatsa; `apps/web/src` değişmez).
Evre A'nın dosyaları yalnız OKUNUR; onlarda değişiklik gerekiyorsa dur ve lidere sor.

**Dosyalar (tam liste):**

| Dosya | Durum | İçerik |
|---|---|---|
| `apps/desktop/src/cekirdek/arka-uc.ts` · `apps/desktop/tests/arka-uc.test.ts` | yeni | A9 |
| `apps/desktop/src/ana/kurallar/baslatma.ts` · `apps/desktop/tests/kural-baslatma.test.ts` | yeni | A10 |
| `apps/desktop/src/mesajlar/ana.ts` · `apps/desktop/tests/mesajlar.test.ts` | değişir | aşağıdaki üç metin |
| `apps/desktop/src/ana/kopruler/bagla.ts` | değişir | `kopruleriBagla({ gunluk, baglanti, oturumAl })` — `baglantiKoprusunuBagla` çağrısı eklenir |
| `apps/desktop/src/ana/giris.ts` | değişir | açılış ve kapanış sırası (aşağıda) |
| `apps/desktop/playwright.config.ts` · `apps/desktop/tests/e2e/yardimci/uygulama.ts` | değişir | A11 |
| `apps/desktop/tests/e2e/yardimci/sablon.ts` | yeni | A11 (`globalSetup` / `globalTeardown`) |
| `apps/desktop/tests/e2e/kabuk.spec.ts` | değişir | içerik güvenliği testi ağ geçidi kökeniyle; gerisi `bos` şablonla aynen |
| `apps/desktop/tests/e2e/altyapi.spec.ts` · `kopruler.spec.ts` | değişir | YALNIZ yeni yardımcı imzasının gerektirdiği satırlar |
| `apps/desktop/tests/e2e/panel.spec.ts` · `yasam-dongusu.spec.ts` | yeni | kabul satırları |

**`ANA_MESAJLAR.hata` altına eklenen metinler (birebir):**

```ts
arkaUc: 'Veritabanı başlatılamadı. Bilgisayarı yeniden başlatıp uygulamayı tekrar açın.',
sirlar: 'Uygulamanın güvenlik anahtarları okunamadı. Uygulama bu bilgisayarda başka bir Windows kullanıcısıyla kurulmuş olabilir.',
veriKokuKullanimda: 'İLK ADIM zaten çalışıyor ya da düzgün kapanmadı. Birkaç saniye bekleyip yeniden deneyin.',
```

**`giris.ts` (bağlayıcı; Y6-3'teki 1 – 5. adımlar ve tek örnek kilidi DEĞİŞMEZ, kilit arka uçtan ÖNCE alınır):**

1. `ready` sonrası `baslangicDenetimi` (Y6-3). Sonra arka uç: `guvenliDepoOlustur(safeStorage)`,
   `anahtarKaliciMi: () => yerelDurumdaAnahtarVarMi(<userData>\Local State içeriği)`, `efDizini`:
   `path.join(DERLEME_DIZINI, '..', 'ef')`, `izinliKoken: UYGULAMA_KOKENI`, `tohumDosyasi: tohumKarari(…) ?? undefined`.
2. Arka uç hata verirse: günlük `arka-uc-hatasi`; `--duman` ise stderr `DUMAN_ARKA_UC_HATASI`, değilse Türkçe kutu
   (`SirHatasi` → `hata.sirlar`, `VeriKokuKullanimdaHatasi` → `hata.veriKokuKullanimda`, gerisi `hata.arkaUc`;
   başlık `hata.baslik`); çıkış kodu 5.
3. Oturum kuralları ve şema işleyicisi `apiKokenleri: [arkaUc.baglanti.adres]` ile kurulur (bugünkü boş liste
   kalkar); `kopruleriBagla({ gunluk, baglanti: arkaUc.baglanti, oturumAl: () => arkaUc.oturumAl() })`; ana pencere.
4. Kapanış G13: `before-quit` → bir kez `preventDefault()` + `arkaUc.durdur()` (20 sn sınırı; aşılırsa günlük) →
   `app.quit()`. Beklenmeyen hata yolunda `durdur()` (10 sn sınırı) → `app.exit(1)`. `session-end` → `durdur()`
   başlatılır, beklenmez.
5. `--duman`: süre sınırı 300 000 ms; `DUMAN_OK` yazıldıktan sonra uygulama `app.quit()` ile (arka uç durarak) kapanır.

**Kabul ölçütleri** (komutlar `apps/desktop` içinde):

| # | Komut / test | Beklenen |
|---|---|---|
| 1 | `npx vitest run tests/kural-baslatma.test.ts tests/mesajlar.test.ts` | geçer; `tohumKarari`: paketsiz + `--tohum` + dosya var → `…\supabase\seed.sql`; paketli + `--tohum` → `null`; argüman yok → `null`; dosya yok → `null` · `yerelDurumdaAnahtarVarMi`: `null`, bozuk JSON, `os_crypt` yok, boş anahtar → `false`; dolu anahtar → `true` · üç yeni metin birebir |
| 2 | `npx vitest run tests/arka-uc.test.ts` | geçer (geçici kök, sahte güvenli depo, gerçek ikililer, tohum `supabase/seed.sql`): `kurulum` `yeni`; `oturumAl()` oturum verir · supabase-js istemcisi ağ geçidi üzerinden tohumdaki okul satırını okur (`organizations` 1 satır); oturumsuz (yalnız anon anahtarlı) okuma satır DÖNDÜRMEZ (hata ya da 0 satır; hangisi olduğu raporda) · `functions.invoke('manage-child', { body: {} })` durumu 400 (`gecersiz_girdi` — oturum doğrulaması geçti); aynı gövdeyle uydurma bir belirteç 401, `Authorization`sız ham istek 401; olmayan program 404 · `durdur()` sonrası: ağ geçidi, PostgREST ve PostgreSQL portları kapalı, `postmaster.pid` yok; ikinci `durdur()` hata vermez · aynı kökle ikinci `arkaUcuBaslat` `kurulum: 'mevcut'` ve AYNI kullanıcı · tohumsuz kökte `oturumAl()` `null`, günlükte `oturum-yok` · PostgREST ikilisi eksik bir `Yollar` ile başlatma hata verir ve PostgreSQL KALMAZ · günlük dosyasında `eyJ` ve tohumdaki e-posta adresi geçmez |
| 3 | `npm run e2e -- tests/e2e/altyapi.spec.ts tests/e2e/kabuk.spec.ts tests/e2e/kopruler.spec.ts` | 31 / 31; `kabuk` içerik güvenliği testi başlığı `icerikGuvenligiBasligi({ apiKokenleri: [<ağ geçidi adresi>] })` ile BİREBİR karşılaştırır |
| 4 | `panel.spec.ts` — oturum | `tohumlu` şablonla açılış adresi `/login` DEĞİL; panel başlığı görünür · `localStorage` ve `sessionStorage`ta `ilkadim-oturum` anahtarı, `sb-` ile başlayan anahtar ve `eyJ` içeren değer YOK · `await window.ilkadim.oturumAl()` nesnesi `user.id` taşır |
| 5 | `panel.spec.ts` — veri | Öğrenciler ekranında tohumdan en az 1 satır ve toplam sayı görünür (sayım başlığı ağ geçidinden geçiyor) |
| 6 | `panel.spec.ts` — ağ ("fetch" köprü bayrağının olumlu yarısı) | sayfadan `fetch('<adres>/rest/v1/', { headers: { apikey } })` 200 ve yanıt okunabilir · `apikey`siz 401 · `fetch('http://127.0.0.1:1/')` reddedilir · `window.ilkadim.oturumAl()` yenileme belirteciyle `POST /auth/v1/token?grant_type=refresh_token` 200 |
| 7 | `panel.spec.ts` — sunucu programı | sayfadan oturum belirteciyle `POST <adres>/functions/v1/manage-child` (gövde `{}`): durum 400 · aynı gövdeyle `Authorization`sız 401 · `/functions/v1/olmayan-program` 404 |
| 8 | `panel.spec.ts` — K-Y6-10 turu | menüdeki 21 öğe + Ayarlar'ın 8 sayfası + Yardım Merkezi = 30 adres (liste `nav-items.ts` ve ayar rotalarından okunup teste yazılır; sayı 30 değilse test düşer). Her adreste: sayfa başlığı görünür · hata durumu bileşeni (`components/ui/error-state.tsx`; `role="alert"` tek başına yetmez — Kanıt) çizilmemiş · konsol hatası 0, sayfa hatası 0. Tur sonunda günlükte `gecit-hata` 0 ve `depolama-desteklenmiyor` 0 (G16). Tur kura çekilişi BAŞLATMAZ (G11) |
| 9 | `panel.spec.ts` — köprüler gerçek ekranda (Y6-3 K1) | (a) bir liste ekranında dışa aktarma → kayıt penceresi taklidi → dosya oluşur ve boş değil · (b) bir formda alan değiştirilip pencere kapatılır → kapatma onayı kutusu (seçim 0 → pencere açık) · (c) gerçek bir "yeni sekmede aç" bağlantısı ikinci uygulama penceresini açar; o pencerede de oturum VAR (`/login` değil) · (d) bir yazdırma düğmesi `window.print`i bir kez çağırır (çağrı sayfa betiğinde taklit edilir; gerçek yazdırma penceresi AÇILMAZ). Hangi ekranların kullanıldığı raporda; uygun ekran bulunamazsa lidere sorulur |
| 10 | `panel.spec.ts` — ikinci pencere (G15) | ikinci pencere açıkken ana pencere kapatılınca ne olduğu ÖLÇÜLÜR ve rapora yazılır (kabul: ölçüm yapıldı; davranış değiştirilmez) |
| 11 | `yasam-dongusu.spec.ts` — kapanış | uygulama pencere kapatılarak kapanır: 30 sn içinde süreç biter · kökte `postmaster.pid` yok · `calisma\postgrest.pid` yok ya da gösterdiği süreç ölü · o kökün PostgreSQL ve PostgREST süreç numaraları `tasklist`te yok · günlükte `arka-uc-durdu` |
| 12 | `yasam-dongusu.spec.ts` — yeniden açılış | AYNI kökle ikinci açılışta panel açılır; günlükte `arka-uc-hazir` satırı `kurulum: 'mevcut'`; açılıştan önce yazılan `localStorage` değeri duruyor |
| 13 | `yasam-dongusu.spec.ts` — çökme sonrası | çalışan uygulamanın YALNIZ ana süreci öldürülür (çocuklar yetim kalır) → aynı kökle yeniden açılışta panel açılır; kökte tek PostgreSQL kümesi çalışır; kapanışta süreç kalmaz |
| 14 | `yasam-dongusu.spec.ts` — ikinci örnek | uygulama açıkken `ikinciOrnegiBaslat` çıkış kodu 0, pencere sayısı 1, ikinci bir PostgreSQL başlamaz · ikinci başlatmadan önce ve sonra `<veriKoku>\electron` altındaki dosya ADLARI karşılaştırılır; eklenen ad varsa rapora yazılır (Y6-3'ten devreden ölçüm) |
| 15 | `yasam-dongusu.spec.ts` — sır hataları | `bos` şablon kopyasında `sirlar.bin` bozulur → `kosVeBekle(kök, ['--duman'])` çıkış kodu 5, stderr `DUMAN_ARKA_UC_HATASI`, süreç kalmaz, küme klasörü DURUYOR · kurulum işareti de silinmiş kopyada aynı komut `DUMAN_OK` ile biter (sırlar yeniden üretilir, küme baştan kurulur) |
| 16 | günlük temizliği (her iki yeni spec'in sonunda) | günlük dosyasında `eyJ`, `@`, `ilkadim-e2e-` ve tohumdaki öğrenci adlarından biri geçmez |
| 17 | `ILKADIM_VERI=<boş ASCII klasör> npm run duman` | `DUMAN_OK …`, çıkış 0; ardından o kökte `postmaster.pid` yok |
| 18 | `npm run typecheck` · `npm run lint` · `npx vitest run tests/ana-bekcisi.test.ts` | 0 hata · 0 hata · geçer (bekçi kuralı yeni koda takılırsa bekçi DEĞİŞTİRİLMEZ; lidere sorulur) |
| 19 | `npm run e2e` | bütün spec dosyaları yeşil; toplam süre ve test sayısı raporda |
| 20 | `tasklist` | `electron.exe`, `postgres.exe`, `postgrest.exe` yok · `C:\ProgramData\IlkAdim` yok · `%APPDATA%\Electron` yok |

## Köprü bayrakları ve devirlerin kapanışı

| Devir | Nerede kapanır |
|---|---|
| "fetch" bayrağının olumlu yarısı (Y6-3 G9) | P4 6 |
| K1: köprülerin gerçek veri ekranlarındaki turu | P4 9 |
| İkinci örnek Electron klasörüne yazıyor mu | P4 14 (ölçüm + rapor) |
| `outlivesOpener` kararı | G15 + P4 10 |
| `surec-postgres` rastlantısal testi | P1 8 |
| Güvenlik girdisi 3 (port sahibi) | P1 6, 7 |
| `runAsNode` kapalı → kabuk çocuk süreç olamaz | G2 (süreç içi) |

## Review Focus (bu koşunun en olası beş kırılma noktası; her birinin testi sahibi pakette)

1. **Yetim süreç ve kapanış sırası** (aşama planı Review Focus 1): pencere kapatma, hata, ana sürecin öldürülmesi ve
   ikinci örnek yollarının hiçbirinde PostgreSQL / PostgREST geride kalmaz ya da sonraki açılış onu kurtarır; yarıda
   kalan başlatma başlattıklarını geri durdurur. Test: P4 2, 11 … 14, 17.
2. **Şifreleme anahtarı diske yazılmadan çıkış** (Kanıt): ilk açılışta sırlar üretildikten hemen sonra süreç ölürse
   kök kalıcı olarak kilitlenmemeli; kurulmuş kökte çözülemeyen sır veriyi SİLMEMELİ. Test: P2 2, P4 15.
3. **Ağ geçidinin kandırılması:** yabancı `Origin`, sahte `Host`, eksik ya da tahmin edilmiş `apikey`, pencereden
   gelen servis anahtarı, portu kapan yabancı süreç. Test: P1 4, 6, 7.
4. **Belirtecin sızması:** oturum belirteci ve anahtarlar `localStorage`a, günlüğe, komut satırına ya da hata
   mesajına düşmez; program çıktıları günlüğe maskelenerek girer. Test: P2 5, P3 1, P4 2, 4, 16.
5. **Sahte yeşil:** bayat web derlemesi ya da bayat `dist/ef` ile koşan test (G14, A11) · mevcut 31 testin arka uç
   başlamadan geçmesi (hepsi `bos` şablonla gerçek arka uçla açılır) · K-Y6-10 turunda sayının sessizce azalması
   (30 iddiası). Test: P4 3, 8, 19.

## Lider adımları

1. **Evre A:** P1, P2 ve P3 oturumları açılır (model ve efor `get_session` ile doğrulanır). Bitince lider: `git diff
   --name-only` ile sahiplik (üç dosya listesi çakışmıyor) · üç kabul tablosunu tek tek koşar · `apps/desktop`:
   `npm run typecheck`, `npm run lint`, `npx vitest run` (art arda 3 koşu — P1 8) · `apps/web`: `npx tsc --noEmit`,
   `npm run lint`, `npx vitest run` · `git status --short supabase` boş.
2. **Evre B öncesi:** lider `apps/web` içinde `npm run build` koşar (dikişli taze `dist`); `apps/desktop` içinde
   `npm run derle` → `EF_DERLE dosya=37 program=16`.
3. **Evre B:** P4 oturumu açılır. Bitince lider P4 kabul tablosunu koşar; `panel.spec.ts` turundaki 30 adresi
   `nav-items.ts` ve ayar rotalarıyla kendisi karşılaştırır.
4. **Kapanış kapıları (lider koşar):** `apps/desktop`: `npm run typecheck` · `npm run lint` · `npx vitest run`
   (dosya ve test sayısı kayda) · `npm run e2e` · `npm run duman`. Sigortalar: `npx --no-install electron-builder
   --dir -c electron-builder.yml` → `electron-fuses read` yedi değer Y6-3'tekiyle aynı; paket içinde `dist/ef` var
   (asar listesi); program ÇALIŞTIRILMAZ, çıktı silinir. `apps/web`: `npx tsc --noEmit` · `npx vitest run` ·
   `npm run build` · `npm run lint` · `npm run check:bundle` · **tam e2e 30 spec** (lider Docker Desktop'ı
   başlatır; sıra `db reset` → `test db` → e2e; gerekirse edge runtime yeniden başlatılır). Depo: satır atıf
   aracı `--ozet` ve `--belgeler --ozet` işaretsiz 0 · `git status` yalnız bu kartın dosyaları · `git status
   --short supabase spike` boş · `tasklist` temiz · `C:\ProgramData\IlkAdim` YOK · `graphify update .`.
5. **Kayıt:** kartın "Koşu kaydı" · aşama planı Y6-4 satırı ✅ + "Y6-4'te ölçülenler" (G2 süreç içi kabuk, G4
   sırların Y6-4'e çekilmesi ve Y6-5 P1'de kalanlar, G5 anahtarın diske yazılma koşulu, G9 "Çıkış yap", G11 dışa
   istek, ölçülmeyenler) · hafıza. Sonra 5 satırlık özet; commit yalnız kullanıcının açık onayıyla.

Aynı paket iki geri gönderimde kabul ölçütünü karşılamazsa lider durur ve durumu kanıtıyla kullanıcıya taşır.

## Koşu sonunda bilinçli olarak açık kalanlar

- İlk açılışta veritabanı kurulurken (≈ 30 – 45 sn) pencere YOKTUR; ilerleme ekranı Y6-5 P2.
- Tohumsuz (gerçek) kökte giriş ekranı görünür ve giriş YAPILAMAZ; ilk açılış sihirbazı Y6-5 P3.
- "Çıkış yap" ve parola değiştirme çalışmaz hâlde kalır (G9); Y6-6 P3.
- Programların ana süreci tıkaması (uzun PDF) ve dışa giden istekleri (kura rastgelelik kaynağı) ölçülmez; Y7.
- `dist/ef`in paketli programda (asar içinden) yüklenmesi ve Windows oturumu kapanırken durdurma bu makinede
  ölçülemez; Y6-8 sanal makine turu.
- Web derlemesi geliştirme ortamının `VITE_` değerlerini taşımaya devam eder (köprü varken okunmaz); masaüstüne özel
  derleme kipi giriş ekranının sökümüyle birlikte Y7.
- Koşu sonunda eklenenler (2026-12-10): bağlantıyla açılan ikinci pencere ana pencere kapanınca açık kalır (G15
  ölçümü; Y7 kura kartı) · gerçek "yeni sekmede aç" bağlantısı sınanmadı (kura ekranları; Y7) · dosya saklama
  istisnaları dosya taşıyan veriyle ölçülmedi (G16; Y7) · 16 sunucu programının beşi oturumu kendisi doğrulamıyor
  (Y7 sunucu programı koşusunun girdisi) · ağ geçidinin 60 sn zaman aşımı testsiz (Evre A).

## YAPILMAYANLAR

- `supabase/`, `spike/` ve `.claude/` değişmez. `apps/web/src` altında yalnız `lib/masaustu.ts` ve
  `lib/supabase.ts`; ekran, bileşen, kanca, i18n ve rota DEĞİŞMEZ.
- Dosya saklama (`/storage/v1` → yerel klasör), PDF programlarının dosyaya yazan kısımları, zamanlayıcı, kura
  çekilişi ve rastgelelik kaynağı, Sahne Modu penceresi, giriş ekranının sökümü, tanılama paketi (Y7, K-Y6-11).
- İlerleme ekranı, sihirbaz, veri kökü izinleri (`icacls`), JWT gizlisinin veritabanı ayarından kaldırılması, `initdb`
  parola dosyası (Y6-5) · kilit, ağ geçidinin kilit kapısı, kurtarma anahtarı, "Şimdi kilitle" (Y6-6) · disk
  şifrelemesi (Y6-7).
- Kurucu, ek kaynaklar (`web`, `taklit`, `goc`, ikililer), imzalama, güncelleme (Y6-8 / Y8).
- Yeni npm paketi, `package-lock.json` değişikliği, CI değişikliği, belge (`teknik-mimari.md`, `README.md`,
  `CLAUDE.md`), migration, pgTAP.
- `tests/ana-bekcisi.test.ts` ve `tests/sigorta-bekcisi.test.ts` kurallarının gevşetilmesi.

## Koşu kaydı

### Evre A — P1, P2, P3 (2026-12-09; lider kabul etti)

Üç Opus 5.5 oturumu aynı klasörde paralel çalıştı (`y6-4-p1-gecit` `high`, `y6-4-p2-kabuk-sirlar` `high`,
`y6-4-p3-dikis` `medium`; model ve efor `get_session` ile doğrulandı).

**Lider ölçümü (işçi raporundan bağımsız):**

- Sahiplik: 14 değişen + 27 yeni dosyanın hepsi üç paketin listesinde; `git status --short supabase spike` ve iki
  `package-lock.json` boş; `apps/desktop/package.json` farkı yalnız `derle` betiği.
- `apps/desktop`: `npm run typecheck` 0 hata · `npm run lint` 0 hata · `npx vitest run` art arda 3 koşu, üçünde de
  33 dosya / 507 test yeşil (Y6-3 sonu 25 / 399) · `npm run derle` → `EF_DERLE dosya=37 program=16`; `dist/ef`
  altında 16 program + `_shared` (11 dosya), `npm:` ya da `.ts` ithali yok; preload çıktısında tek `require(`.
- `apps/web`: `npx tsc --noEmit` 0 hata · `npm run lint` 0 hata · `npx vitest run` 399 dosya / 7 218 test yeşil
  (Y6-3 sonu 398 / 7 205) · `git diff --stat -- apps/web/src` yalnız `lib/supabase.ts` (+ yeni `lib/masaustu.ts`).
- P3 kabul 7: işçinin köprü sınama betiğini lider de koştu; dokuz denetim geçti (uygulama kökeninde `baglanti` ve
  `oturumAl()` verilen nesneye eşit; `data:` sayfasında ikisi de `null`; sayfada `require`, `process`,
  `ipcRenderer` yok; günlükte yalnız iki `reddedildi` satırı).
- Koşu sonunda `postgres.exe`, `postgrest.exe`, `electron.exe` yok; `%APPDATA%\Electron` yok.

**Geri gönderimler (ikisi de ilk gönderimde kapandı):**

- P2: satır atıf bekçisi iki ihlal verdi — `ef-kabuk.ts` yorumu ve `ef-kabuk.test.ts` başlığındaki "satır 1 000"
  ifadesi atıf sayıldı. İfade yeniden yazıldı; araç iki modda işaretsiz 0, bekçi 117 / 117.
- P1: karta ek olarak koyduğu "Origin taşıyan istekte `Bearer <servis>` reddi" tam metin eşitliğine dayanıyordu
  (küçük harfli şema ya da iki boşlukla atlanabiliyordu). Ayrıştırma tek yardımcıya (`tasiyiciBelirtec`) alındı,
  iki test durumu eklendi.

**Karttan sapmalar ve işçi kararları (lider kabul etti):**

- P1: `ortak.ts`e saf ayrıştırıcı `dinleyenSureciAyristir` eklendi (kabul 6'nın Türkçe örnek çıktısı böyle
  sınanıyor) · desteklenmeyen `/auth/v1` yolu ve `/storage/v1` → `gecit-desteklenmiyor`, bilinmeyen yol ve
  bulunamayan program → `gecit-bulunamadi`; yenileme hatası 400 `gecit-yetkisiz`; `efCagir` fırlatırsa 502 ·
  program çağrısında gövde sınırı 10 MB (413) · 60 sn zaman aşımı (504) testsiz kaldı.
- P1 ölçümü (A6): PostgreSQL'de `netstat`ın gösterdiği süreç numarası `postmaster.pid`deki numarayla, PostgREST'te
  çocuğun numarasıyla aynı. Bayat pid testi artık Windows'ta süreç numarası olamayacak bir sayı kullanıyor.
- P2: derleyici yorumları atıyor (`removeComments`; kaynak yorumlarındaki `index.ts'te` kalıbı kabul 4 denetimini
  düşürüyordu) · sürümsüz `npm:` belirteci hata · derleyici testinin girdi ağaçları depoda değil, test içinde geçici
  klasörde (`npm:` ithalli `.ts` fikstürü `tsc --noEmit`i düşürürdü) · `sirlariYukleVeyaUret` dosya okuma / yazma
  hatasında `SirHatasi` değil düz `Error` fırlatır (P4'te `hata.arkaUc`a düşer) · kabuk aynı süreçte ikinci kurulumda
  yalnız program `index.js`lerini yeniden yükler, `_shared` modülleri önbellekte kalır (ürün tek kurulum yapar).
- P3: `lib/supabase.ts`te ortam değişkeni yolu `webIstemcisi()` işlevine taşındı (satırlar aynı, girinti değişti);
  köprü varken ortam değişkeni denetimi hiç çalışmıyor.

**Evre B öncesi (lider):** `apps/web` `npm run build` taze; `apps/desktop` `npm run derle` →
`EF_DERLE dosya=37 program=16`.

### Evre B — koşu içi kabul ölçütü düzeltmeleri (2026-12-10)

P4 işçisi kartın üç iddiasının ölçümle uyuşmadığını bildirdi; lider üçünü de kaynaktan doğruladı.

- **P4 2 ve 7 — uydurma belirteç (kullanıcı onayı 2026-12-10):** kart `manage-child`ın uydurma belirteçle 401
  döneceğini yazmıştı; program gövdesi `{}` olan istekte oturumu doğrulamıyor (`auth.getUser` çağırmıyor),
  `Authorization` başlığı varsa `action` denetimine geçip 400 dönüyor. Kanıt bölümündeki denetim sırası hatalıydı.
  Düzeltme: uydurma belirteç → 401 ve aynı gövdeyle geçerli oturum → 401 DEĞİL iddiaları `auth.getUser` çağıran
  `manage-media`ya taşındı; `manage-child` için geçerli oturumla 400, `Authorization`sız 401 ve olmayan program 404
  iddiaları kaldı. `supabase/functions` değişmedi.
- **P4 8 — K-Y6-10 sayısı (lider; sayım iddiası istisnası):** `nav-items.ts`teki 21 öğe Yardım Merkezi'ni ve
  Ayarlar kökünü zaten içeriyor; ayrık adres sayısı 30 değil 29 (21 + 8 ayar sayfası). Testin beklediği sayı 29.
- **P4 9 (c) — ikinci pencere (kullanıcı onayı 2026-12-10):** panelde gerçek "yeni sekmede aç" bağlantısı yalnız
  kura ekranlarında; tohumda kura yok ve G11 çekilişi yasaklıyor. Test, Öğrenciler ekranına eklediği bağlantıyla
  ikinci pencereyi açıp oturumun var olduğunu ölçer; gerçek kura bağlantısı Y7'deki kura koşusuna kalır.

### Evre B — P4 (2026-12-10; lider kabul etti)

Tek Opus 5.5 oturumu (`y6-4-p4-arka-uc`, `high`; model ve efor `get_session` ile doğrulandı). İşçi ilk adım
ölçümünü (A11) olumlu buldu: tohumlu kök kuruldu (`yeni`, 291 migration, ≈ 32 sn), durduruldu, kopyalandı (≈ 0,6 sn);
kopyada `veritabaniniHazirla` `mevcut`, uygulanan 0, ≈ 0,5 sn.

**Lider ölçümü (işçi raporundan bağımsız; kabul tablosunun 20 satırı):**

- Sahiplik: P4 yalnız kendi listesindeki 15 dosyaya dokundu (`kopruler.spec.ts` değişmedi — yeni yardımcı imzası
  gerektirmedi); Evre A dosyaları, `apps/web/src`, `supabase/`, bekçi testleri ve kilit dosyaları değişmedi.
- `npm run typecheck` 0 · `npm run lint` 0 · `npx vitest run` 35 dosya / 528 test (Evre A sonu 33 / 507).
- `npm run e2e` 46 / 46 (altyapı 5 + kabuk 14 + köprüler 12 + panel 11 + yaşam döngüsü 4; 5,7 – 5,9 dk, iki şablon
  kökün kurulumu dahil). Y6-3'ün 31 testi `bos` şablonla gerçek arka uçla açılıyor.
- Boş ASCII kökte `npm run duman`: `DUMAN_OK`, çıkış 0, 44 sn (ilk kurulum dahil); kökte `postmaster.pid` yok;
  günlükte beş satır (`acilis`, `arka-uc-basliyor`, `oturum-yok`, `arka-uc-hazir`, `arka-uc-durdu`), belirteç ve
  e-posta işareti yok.
- K-Y6-10 turu: 29 adres `nav-items.ts` (21) ve `ayar-rotalari.ts` (8) ile birebir; her adreste son yol istenen
  adresle aynı (yönlenen yok, 29 ayrık sayfa), başlık görünür, hata durumu 0, konsol hatası 0, sayfa hatası 0;
  günlükte `gecit-hata` 0 ve `depolama-desteklenmiyor` 0. Dosya saklamaya bağlı bilinen istisna ÇIKMADI (tohumda
  dosya yok; G16'nın ölçümü dosya taşıyan veriyle Y7'de yinelenir).
- Köprüler gerçek ekranda (P4 9): dışa aktarma Öğrenciler → "CSV dosyası" · kapatma onayı Ayarlar → Hesabım formu ·
  ikinci pencere Öğrenciler ekranına eklenen bağlantı (onaylı sapma) · yazdırma Öğrenciler → "PDF raporu".
- Sır hatası (P4 15): bozuk `sirlar.bin` → çıkış 5 + `DUMAN_ARKA_UC_HATASI`, küme klasörü ve kurulum işareti
  duruyor, günlükte `arka-uc-hatasi` yalnız hata adı ve türüyle; işaret de silinince `DUMAN_OK`, kurulum `yarimdan`.
- Koşu sonunda `electron.exe`, `postgres.exe`, `postgrest.exe` yok; `C:\ProgramData\IlkAdim`, `%APPDATA%\Electron`
  ve `%TEMP%\ilkadim-*` yok.

**Ölçüm satırları (davranış değiştirilmedi):**

- Oturumsuz (yalnız anon anahtarlı) okuma: 0 satır değil, yetki hatası (`42501`).
- `manage-media` `sign-view`: uydurma belirteç 401, aynı gövdeyle geçerli oturum 200. `manage-child` uydurma
  belirteçte 400 (iddia değil, ölçüm).
- Kapanış (P4 11): ana pencere kapatılınca süreç ≈ 245 ms'de bitiyor (sınır 30 sn).
- Çökme (P4 13): ana süreç öldürülünce PostgreSQL yetim kalıyor, PostgREST ana süreçle birlikte ölüyor; aynı kökle
  yeniden açılış yetimi topluyor, kökte tek küme çalışıyor (G6).
- İkinci örnek (P4 14; Y6-3'ten devreden ölçüm): çıkış 0, pencere 1, ikinci PostgreSQL yok; `<veriKoku>\electron`
  altında eklenen ya da silinen dosya adı YOK.
- İkinci pencere (P4 10, G15): ikinci pencere açıkken ana pencere kapatılınca uygulama KAPANMIYOR; ikinci pencere ve
  arka uç çalışmaya devam ediyor (`arka-uc-durdu` yok). Karar açık kalanlar listesinde.

**Geri gönderim (bir; ilk gönderimde kapandı):** K-Y6-10 turu her adreste yalnız "başlık görünür, yol `/login`
değil" ölçüyordu; adres sessizce başka sayfaya yönlenirse test yeşil kalırdı (Review Focus 5). Tur artık son yolu
ölçüyor: istenen adresle aynı olmalı (bilinçli yönlendirme için adı konmuş eşleme — bugün boş), son yollar ayrık
olmalı; `TUR_OLCUM` satırı adres, son yol ve başlığı yazıyor. İşçi iddianın yakaladığını `/fees/receipts` (→
`/fees`) denemesiyle kırmızı görerek gösterdi.

**İşçi kararları (lider kabul etti):**

- `arka-uc-hatasi` satırını yalnız `arka-uc.ts` yazar; ayrıntı hata adı, türü, adımı ve çıkış koduyla sınırlıdır
  (mesaj ve yığın yol ya da kişisel değer taşıyabileceği için yazılmaz).
- Arka uç kurulurken kapanış istenirse pencere açılmaz, kurulum bitince arka uç durdurulur; duman zaman aşımı ve
  yükleme hatası da arka ucu durdurarak çıkar.
- e2e: test süresi 60 → 120 sn; `globalSetup` bayat web derlemesini ve eksik `dist/ef`i reddeder, iki şablon kökü
  her koşuda yeniden kurar; "kapanmayı reddeden süreç" testi 4 sn yerine 30 sn sınırını ölçer (kapanış bütçesi
  arka uç yüzünden büyüdü); `kosVeBekle` stdout'u da döndürür.
- Çökme testinde ana sürecin numarası `uygulama.process().pid`den DEĞİL ana süreçten (`process.pid`) okunur:
  Playwright'ın tuttuğu süreç Windows'ta bir ara süreçtir.

**İşçinin kapsam dışı bulgusu:** `supabase/functions/manage-child/index.ts` oturumu kendisi doğrulamıyor
(`auth.getUser` çağrısı yok). Lider saydı: 16 programın 11'i `getUser` çağırıyor; çağırmayan beşi `manage-child`,
`manage-fees`, `create-organization`, `lottery-report`, `lottery-verify`. Bu programlarda yetki, isteğin
belirteciyle çalışan veritabanı çağrılarına (RLS ve işlevler) kalıyor; sızıntı ÖLÇÜLMEDİ. Tutarsızlık Y7'deki sunucu
programı koşusuna girdi olarak aşama planına yazıldı.

### Kapanış kapıları (2026-12-10; lider koştu)

| Kapı | Sonuç |
|---|---|
| `apps/desktop` `npm run typecheck` · `npm run lint` | 0 hata · 0 hata |
| `apps/desktop` `npx vitest run` | 35 dosya / 528 test (Y6-3 sonu 25 / 399) |
| `apps/desktop` `npm run e2e` (taze web derlemesiyle) | 46 / 46, 5,7 dk (Y6-3 sonu 31 / 31) |
| `apps/desktop` `npm run duman` (boş kök) | `DUMAN_OK`, çıkış 0, 44 sn |
| Sigortalar (`electron-builder --dir` → `electron-fuses read`; program ÇALIŞTIRILMADI, `.bin/paket` silindi) | yedi değer Y6-3'tekiyle aynı (`RunAsNode` kapalı · `EnableCookieEncryption` açık · `EnableNodeOptionsEnvironmentVariable` kapalı · `EnableNodeCliInspectArguments` kapalı · `EnableEmbeddedAsarIntegrityValidation` açık · `OnlyLoadAppFromAsar` açık · `GrantFileProtocolExtraPrivileges` kapalı) |
| Paket içeriği (`asar list`) | `dist/ef` altında 16 program + `_shared`; `seed.sql`, `sirlar.bin` ve `.env` adı YOK |
| `apps/web` `npx tsc --noEmit` · `npm run lint` | 0 hata · 0 hata |
| `apps/web` `npx vitest run` | 399 dosya / 7 218 test |
| `apps/web` `npm run build` · `npm run check:bundle` | 0 · ilk yükleme 249,72 KB (bütçe 296 KB) |
| `supabase db reset` → `supabase test db` (CLI 2.122.0) | 116 dosya / 4 952 iddia, PASS |
| `apps/web` tam e2e | 30 spec, 57 / 57, 3,3 dk |
| Satır atıf aracı `--ozet` · `--basliklar --ozet` · `--belgeler --ozet` | işaretsiz 0, dosyasız 0 (kod 218 · başlık 5 · belge 8 908) |
| `git status --short supabase spike` · kilit dosyaları | boş · değişmedi |
| `tasklist` · `C:\ProgramData\IlkAdim` · `%APPDATA%\Electron` · `%TEMP%\ilkadim-*` | süreç yok · yok · yok · yok |
| `graphify update .` | koşuldu |

**G15 ölçümünün sonucu:** kartın varsayımı ("ikinci pencere açanla birlikte kapanır") bağlantıyla
(`target="_blank"`) açılan pencere için TUTMADI: ana pencere kapatılınca ikinci pencere ve arka uç çalışmaya devam
ediyor; uygulama son pencere kapanınca kapanıyor ve arka uç o zaman duruyor (yetim süreç yok). Bugün yeni pencere
açan bağlantılar yalnız kura ekranlarında ve hukuki metinlerde olduğu için karar değiştirilmedi; Y7 kura kartında
(Sahne Modu penceresi) yeniden ele alınır.

**Koşu içi olgu (ortam; ürünle ilgisiz):** Docker Desktop, Claude masaüstü uygulamasının PowerShell aracından
başlatılınca açılış hatasına düşüyor (uygulamanın sanal `%LOCALAPPDATA%` görünümü; "initializing Secrets Engine …
The file cannot be accessed by the system"). Terminal panelinden başlatılınca sorunsuz kalkıyor. Hafıza kaydı:
`docker-desktop-yolu`.
